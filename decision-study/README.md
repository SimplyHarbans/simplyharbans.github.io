# Reproduce the invoice checks

The [release study](./index.html) runs two checks on one fictional booking. The TypeScript checker compares the invoice with the booking. The Python checker also verifies the approved price. When both records show NOK 330 for a room approved at NOK 540, only the Python checker rejects the booking.

Run the three scenarios from the repository root with Python 3.11+ and Node 24.

```sh
python3 -B -m unittest discover -s decision-study -v
```

The tests verify the SHA-256 digest of [Timbre.zip](../Timbre.zip), extract only the source manifest and the five inputs listed in [record.py](./record.py) to a temporary directory, and verify their Git blob hashes. They run both checkers on the original booking, an invoice NOK 0.01 too high and two records that still show the original price. The rendered page must match the checked-in HTML exactly. No network access is needed.

To use an existing trusted extraction, pass the directory containing `SOURCES.json`.

```sh
python3 -B decision-study/test_record.py unpacked/Timbre
python3 -B decision-study/record.py unpacked/Timbre --check
```
