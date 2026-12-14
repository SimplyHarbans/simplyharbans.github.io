"""Check three fresh browser exports and negative controls with the pinned external reviewer."""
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
    checker = Path(sys.argv[1])
    if hashlib.sha256(checker.read_bytes()).hexdigest() != 'e2c397c05a0f23697de273e020899793ebfb49e9ff3933c2eae4f248b056f09b':
        raise SystemExit('Unexpected verifier revision')
    with tempfile.TemporaryDirectory() as tmp:
        for width in (320, 390, 1440):
            source, = Path('test-results/guided-demo').rglob(f'case-{width}.json')
            run(checker, source, 'PASS')
            doc = json.loads(source.read_text())
            for field in ['approvedOre', 'registerOre', 'invoiceOre']:
                doc['billing'][field] = 33000
            changed = Path(tmp) / f'wrong-price-{width}.json'
            changed.write_text(json.dumps(doc))
            run(checker, changed, 'HOLD')
