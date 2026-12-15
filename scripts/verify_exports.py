"""Check three fresh browser exports and negative controls with the pinned external reviewer."""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import tempfile


def run(checker, source, verdict, reason=None):
    result = subprocess.run([sys.executable, '-I', '-B', str(checker), str(source)],
                            capture_output=True, text=True, timeout=15)
    review = json.loads(result.stdout)
    if (review.get('verdict') != verdict or result.returncode != {'PASS': 0, 'HOLD': 1, 'INCOMPLETE': 2}[verdict]
            or review.get('inputSha256') != hashlib.sha256(source.read_bytes()).hexdigest()):
        raise SystemExit(f'{source.name} expected {verdict}, got {review}')
    if verdict == 'PASS':
        if (review.get('room'), review.get('durationMinutes'), review.get('expectedOre')) != ('Cedar', 120, 54000):
            raise SystemExit(f'{source.name} did not verify the two-hour Cedar tariff')
    elif not any(message.startswith(reason) and (verdict != 'HOLD' or 'expected 54000' in message)
                 for message in review['reasons']):
        raise SystemExit(f'{source.name} returned {verdict} for an unexpected reason: {review["reasons"]}')
    print(source.name, verdict, review['inputSha256'], review['reasons'][0])


def check_booking(checker, source, tmp, width):
    run(checker, source, 'PASS')
    original = source.read_text(encoding='utf-8')

    def control(name, doc, verdict, reason):
        changed = tmp / f'{name}-{width}.json'
        changed.write_text(json.dumps(doc), encoding='utf-8')
        run(checker, changed, verdict, reason)

    # Three matching billing numbers still contradict the saved booking.
    doc = json.loads(original)
    for field in ('approvedOre', 'registerOre', 'invoiceOre'):
        doc['billing'][field] = 33000
    control('wrong-price', doc, 'HOLD', 'billing.approvedOre')

    # Now even the quote, booking and exported room price agree with the error.
    # The reviewer has its own Cedar tariff and must reject the quote itself.
    doc['quote']['amountOre'] = doc['booking']['amountOre'] = 33000
    cedar, = (room for room in doc['rooms'] if room['id'] == 'cedar')
    cedar.update(hourlyOre=16500, amountOre=33000)
    for event in doc['events']:
        if event['type'] in ('quote_created', 'quote_revised'):
            event['detail'] = event['detail'].replace('NOK 540', 'NOK 330')
    control('copied-tariff', doc, 'HOLD', 'quote.amountOre')

    # Start again with correct prices. A CLOSED flag cannot establish sign-off.
    doc = json.loads(original)
    if doc['events'].pop()['type'] != 'case_closed':
        raise SystemExit(f'{source.name} lacks a final closure event')
    control('missing-signoff', doc, 'INCOMPLETE', 'History does not yet establish')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('checker', type=Path)
    parser.add_argument('--example', action='store_true', help='Use the recorded Cedar case instead of new CI exports')
    args = parser.parse_args()
    checker = args.checker
    if hashlib.sha256(checker.read_bytes()).hexdigest() != 'fb33948fc923c8ccbe69c405ba2f99944ff8f02c0216e178e019f3f9f3c9dc0d':
        raise SystemExit('Unexpected verifier revision')
    with tempfile.TemporaryDirectory() as tmp:
        for width in (390,) if args.example else (320, 390, 1440):
            if args.example:
                source = Path('workspace/evidence/acceptance/cedar.json')
                if hashlib.sha256(source.read_bytes()).hexdigest() != 'dc1d137a142f4725cd87a57b5a24437f06d080c8338a2c656ffdd3d72c6408ae':
                    raise SystemExit('Recorded export changed')
            else:
                source, = Path('test-results/guided-demo').rglob(f'case-{width}.json')
            check_booking(checker, source, Path(tmp), width)
