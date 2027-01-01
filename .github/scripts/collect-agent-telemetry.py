
import argparse
import json
import re
from decimal import Decimal
from pathlib import Path


# Only collect explicitly permitted numerical metrics.
TOKEN_FIELDS = (
    "input_tokens",
    "output_tokens",
    "cache_read_tokens",
    "cache_write_tokens",
    "duration_ms",
)


def validate_record(record):
    """Reject invalid or incomplete telemetry records."""

    if record.get("event") != "token_usage":
        raise ValueError("Unexpected telemetry event")

    for field in TOKEN_FIELDS:
        value = record.get(field)

        if type(value) is not int or value < 0:
            raise ValueError(f"Invalid numerical field: {field}")

    credits = record.get("ai_credits_this_response")

    if type(credits) not in (int, Decimal):
        raise ValueError("Missing or invalid AI credits")

    if not Decimal(credits).is_finite() or credits < 0:
        raise ValueError("Invalid AI credits")

    # Restrict exported model and provider names.
    for field in ("model", "provider"):
        value = record.get(field)

        if not isinstance(value, str) or not re.fullmatch(
            r"[A-Za-z0-9._:/-]{1,128}", value
        ):
            raise ValueError(f"Invalid metadata field: {field}")


def summarize(records):
    """Aggregate token consumption for a group of requests."""

    totals = {
        field: sum(record[field] for record in records)
        for field in TOKEN_FIELDS
    }

    # Cached tokens are reported separately in our source data.
    totals["input_tokens_inclusive"] = (
        totals["input_tokens"]
        + totals["cache_read_tokens"]
        + totals["cache_write_tokens"]
    )

    # Sum per-request credits, not cumulative credit values.
    credits = sum(
        (Decimal(r["ai_credits_this_response"]) for r in records),
        Decimal("0"),
    )

    totals["requests"] = len(records)

    # Preserve decimal precision when exporting JSON.
    totals["ai_credits"] = str(credits)

    return totals


def read_phase(path):
    """Read JSONL telemetry without exporting raw agent logs."""

    if not path.is_file():
        return {"status": "missing"}

    records = []
    seen_requests = set()

    with path.open(encoding="utf-8") as file:
        for line in file:
            if not line.strip():
                continue

            record = json.loads(line, parse_float=Decimal)
            validate_record(record)

            request_id = record.get("request_id")

            if not isinstance(request_id, str) or not request_id:
                raise ValueError("Missing request ID")

            # Prevent accidental double-counting.
            if request_id in seen_requests:
                raise ValueError("Duplicate request detected")

            seen_requests.add(request_id)
            records.append(record)

    if not records:
        return {"status": "empty"}

    # Group requests by provider and concrete model.
    groups = {}

    for record in records:
        key = (record["provider"], record["model"])
        groups.setdefault(key, []).append(record)

    models = [
        {
            "provider": provider,
            "model": model,
            **summarize(group),
        }
        for (provider, model), group in sorted(groups.items())
    ]

    return {
        "status": "available",
        **summarize(records),
        "models": models,
    }


def main():
    parser = argparse.ArgumentParser()

    parser.add_argument("--input-dir", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--run-id", type=int, required=True)
    parser.add_argument("--attempt", type=int, required=True)
    parser.add_argument("--started-at", default=None)
    parser.add_argument("--conclusion", default=None)

    args = parser.parse_args()

    if args.run_id <= 0 or args.attempt <= 0:
        parser.error("Run ID and attempt must be positive")

    # Keep development and security costs separate.
    report = {
        "schema_version": 1,
        "run_id": args.run_id,
        "run_attempt": args.attempt,
        "started_at": args.started_at,
        "conclusion": args.conclusion,
        "agent": read_phase(
            args.input_dir / "agent" / "token_usage.jsonl"
        ),
        "detection": read_phase(
            args.input_dir / "detection" / "token_usage.jsonl"
        ),
    }

    args.output.parent.mkdir(parents=True, exist_ok=True)

    with args.output.open("w", encoding="utf-8") as file:
        json.dump(report, file, indent=2)
        file.write("\n")

    print(f"Telemetry report written to: {args.output}")


if __name__ == "__main__":
    main()
