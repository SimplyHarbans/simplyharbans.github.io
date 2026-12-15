"""Check synthetic reconciliation exports for consistency, without authenticating them."""

import json
import re
import sys


EXPORT_KEYS = {"schema", "statement", "ledger", "decision", "findings"}
ROW_KEYS = {"id", "ref", "currency", "minor"}
TOKEN = re.compile(r"[A-Z0-9-]{1,32}")


def unique_object(pairs):
    obj = {}
    for key, value in pairs:
        if key in obj:
            raise ValueError("duplicate JSON key")
        obj[key] = value
    return obj


def reject_constant(value):
    # Python's JSON decoder otherwise accepts NaN and infinities.
    raise ValueError("invalid JSON number")


def group_rows(rows, side):
    minimum = 1 if side == "statement" else 0
    if not isinstance(rows, list) or not minimum <= len(rows) <= 200:
        raise ValueError(f"invalid {side} array")

    by_id = {}
    for index, row in enumerate(rows):
        if not isinstance(row, dict) or row.keys() != ROW_KEYS:
            raise ValueError(f"invalid {side}[{index}] fields")
        for key in ("id", "ref"):
            if not isinstance(row[key], str) or not TOKEN.fullmatch(row[key]):
                raise ValueError(f"invalid {side}[{index}].{key}")
        if row["currency"] not in ("NOK", "EUR", "USD"):
            raise ValueError(f"invalid {side}[{index}].currency")
        minor = row["minor"]
        if type(minor) is not int or not 1 <= minor <= 1_000_000_000:
            raise ValueError(f"invalid {side}[{index}].minor")

        # Validate even replays before comparing rows (True == 1 == 1.0).
        row_id = row["id"]
        if row_id in by_id and by_id[row_id] != row:
            raise ValueError(f"conflicting {side} id")
        by_id[row_id] = row

    groups = {}
    for row in by_id.values():
        groups.setdefault(row["ref"], []).append(row)
    return groups


def classify(statement, ledger):
    if len(statement) > 1 or len(ledger) > 1:
        return "DUPLICATE"
    if not statement:
        return "UNEXPECTED"
    if not ledger:
        return "MISSING"
    if statement[0]["currency"] != ledger[0]["currency"]:
        return "CURRENCY"
    if statement[0]["minor"] != ledger[0]["minor"]:
        return "AMOUNT"
    return "MATCH"


def verify(stream):
    """Return the recomputed decision on agreement, or raise ValueError."""
    data = json.load(stream, object_pairs_hook=unique_object, parse_constant=reject_constant)
    if not isinstance(data, dict) or data.keys() != EXPORT_KEYS:
        raise ValueError("invalid export fields")
    if data["schema"] != "clearing-desk/v1":
        raise ValueError("invalid schema")

    statement = group_rows(data["statement"], "statement")
    ledger = group_rows(data["ledger"], "ledger")
    findings = []
    for ref in sorted(statement.keys() | ledger.keys()):
        code = classify(statement.get(ref, []), ledger.get(ref, []))
        findings.append({"ref": ref, "code": code})
    decision = "READY" if all(item["code"] == "MATCH" for item in findings) else "HOLD"

    # Exact comparison also checks finding keys, order and multiplicity.
    if data["findings"] != findings:
        raise ValueError("findings disagree")
    if data["decision"] != decision:
        raise ValueError("decision disagrees")
    return decision


def main():
    if len(sys.argv) != 2:
        print("Usage: python3 banking/verify.py path.json", file=sys.stderr)
        return 2
    try:
        with open(sys.argv[1], encoding="utf-8") as stream:
            decision = verify(stream)
    except (OSError, ValueError, RecursionError) as error:
        print(f"INVALID: {error}", file=sys.stderr)
        return 1
    print(f"OK: {decision}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
