
import argparse
import json
from datetime import datetime, timezone
from decimal import Decimal
from pathlib import Path


# GitHub AI Credits are valued at 0.01 USD each.
USD_PER_CREDIT = Decimal("0.01")


def to_usd(credits):
    """Convert AI Credits into their USD equivalent."""
    return str(credits * USD_PER_CREDIT)


def phase_credits(phase):
    """Keep missing telemetry separate from zero consumption."""
    status = phase["status"]

    if status in ("missing", "empty"):
        return None

    if status != "available":
        raise ValueError("Unknown telemetry status")

    credits = Decimal(phase["ai_credits"])

    if not credits.is_finite() or credits < 0:
        raise ValueError("Invalid AI credits")

    return credits

def estimate_usd(credits):
    """Round derived cost estimates to eight decimal places."""
    return format(
        (credits * USD_PER_CREDIT).quantize(
            Decimal("0.00000001")
        ),
        "f",
    )

def load_reports(directory):
    """Load reports and prevent duplicate run accounting."""
    reports = {}

    for path in sorted(directory.rglob("report.json")):
        report = json.loads(path.read_text(encoding="utf-8"))

        if report["schema_version"] != 1:
            raise ValueError("Unsupported report schema")

        key = (report["run_id"], report["run_attempt"])

        if key in reports and reports[key] != report:
            raise ValueError("Conflicting duplicate reports")

        reports[key] = report

    return list(reports.values())


def analyze(reports):
    """Calculate historical AI inference costs."""
    runs = []
    months = {}
    models = {}
    complete_costs = []

    for report in reports:
        timestamp = datetime.fromisoformat(
            report["started_at"]
        )

        if timestamp.tzinfo is None:
            raise ValueError("Missing timezone")

        timestamp = timestamp.astimezone(timezone.utc)
        month = timestamp.strftime("%Y-%m")

        agent = phase_credits(report["agent"])
        detection = phase_credits(report["detection"])

        # Partial data must not be interpreted as a full run cost.
        complete = agent is not None and detection is not None

        known = sum(
            (value for value in (agent, detection)
             if value is not None),
            Decimal("0"),
        )

        if complete:
            complete_costs.append(known)

        runs.append({
            "run_id": report["run_id"],
            "run_attempt": report["run_attempt"],
            "date": timestamp.date().isoformat(),
            "complete_telemetry": complete,
            "known_ai_credits": str(known),
            "known_cost_usd": to_usd(known),
            "total_cost_usd": to_usd(known) if complete else None,
        })

        monthly = months.setdefault(month, {
            "runs": 0,
            "complete_runs": 0,
            "credits": Decimal("0"),
        })

        monthly["runs"] += 1
        monthly["complete_runs"] += int(complete)
        monthly["credits"] += known

        # Preserve the model and phase breakdown.
        for phase in ("agent", "detection"):
            data = report[phase]

            if data["status"] != "available":
                continue

            for model in data["models"]:
                key = (
                    phase,
                    model["provider"],
                    model["model"],
                )

                models[key] = models.get(
                    key, Decimal("0")
                ) + Decimal(model["ai_credits"])

    # Calculate the average only from complete reports.
    average = (
        sum(complete_costs, Decimal("0"))
        / len(complete_costs)
        if complete_costs else None
    )

    total = sum(
        (month["credits"] for month in months.values()),
        Decimal("0"),
    )

    return {
        "schema_version": 1,
        "reports": len(reports),
        "complete_reports": len(complete_costs),
        "known_total_cost_usd": to_usd(total),
        "average_complete_run_usd": (
            estimate_usd(average)
            if average is not None else None
        ),
        "min_complete_run_usd": (
            to_usd(min(complete_costs))
            if complete_costs else None
        ),
        "max_complete_run_usd": (
            to_usd(max(complete_costs))
            if complete_costs else None
        ),
        "forecast_30_runs_usd": (
            estimate_usd(average * 30)
            if average is not None else None
        ),

        "monthly": [
            {
                "month": month,
                "runs": data["runs"],
                "complete_runs": data["complete_runs"],
                "known_cost_usd": to_usd(data["credits"]),
            }
            for month, data in sorted(months.items())
        ],
        "models": [
            {
                "phase": phase,
                "provider": provider,
                "model": model,
                "cost_usd": to_usd(credits),
            }
            for (phase, provider, model), credits
            in sorted(models.items())
        ],
        "runs": sorted(
            runs,
            key=lambda run: (
                run["date"],
                run["run_id"],
                run["run_attempt"],
            ),
        ),
    }


def main():
    parser = argparse.ArgumentParser()

    parser.add_argument("--input-dir", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)

    args = parser.parse_args()
    reports = load_reports(args.input_dir)

    if not reports:
        parser.error("No telemetry reports found")

    result = analyze(reports)

    args.output.parent.mkdir(parents=True, exist_ok=True)

    args.output.write_text(
        json.dumps(result, indent=2) + "\n",
        encoding="utf-8",
    )

    print(f"Cost analysis written to: {args.output}")


if __name__ == "__main__":
    main()
