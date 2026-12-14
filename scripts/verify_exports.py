"""Check three fresh browser exports and negative controls with the pinned external reviewer."""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import tempfile


def run(checker, source, verdict):
    result = subprocess.run([sys.executable, '-I', '-B', str(checker), str(source)],
                            capture_output=True, text=True, timeout=15)
    review = json.loads(result.stdout)
    if (review.get('verdict') != verdict or result.returncode != {'PASS': 0, 'HOLD': 1}[verdict]
            or review.get('inputSha256') != hashlib.sha256(source.read_bytes()).hexdigest()):
        raise SystemExit(f'{source.name} expected {verdict}, got {review}')
    print(source.name, verdict, review['inputSha256'])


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
            run(checker, source, 'PASS')
            doc = json.loads(source.read_text())
            for field in ['approvedOre', 'registerOre', 'invoiceOre']:
                doc['billing'][field] = 33000
            changed = Path(tmp) / f'wrong-price-{width}.json'
            changed.write_text(json.dumps(doc))
            run(checker, changed, 'HOLD')
