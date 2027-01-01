
import argparse
import json
import re
from datetime import datetime
from decimal import Decimal
from pathlib import Path


def load_json(path):
    # Also support UTF-8 files exported from PowerShell.
    return json.loads(
        path.read_text(encoding="utf-8-sig")
    )


def percentage(part, total):
    return round(part / total * 100, 2) if total else None


def get_execution(pr):
    """Extract GitHub Agentic Workflow execution metadata."""

    # Only consider pull requests from our automation bot.
    if pr["author"]["login"] not in (
        "app/github-actions",
        "github-actions[bot]",
    ):
        return None

    match = re.search(
        r"<!--\s*gh-aw-execution:\s*(\{.*?\})\s*-->",
        pr.get("body") or "",
    )

    if not match:
        return None

    try:
        metadata = json.loads(match.group(1))

        if metadata["aw_workflow_id"] != "daily-game-developer":
            return None

        if metadata["repository"] != (
            "DevPainDragony/ustp-cicd-ws2026"
        ):
            return None

        return (
            int(metadata["run_id"]),
            int(metadata["run_attempt"]),
        )

    except (ValueError, KeyError, TypeError):
        return None


def analyze(runs, prs, costs):
    """Evaluate agent reliability and delivery efficiency."""

    # Only compare completed workflow runs.
    completed = {
        run["databaseId"]: run
        for run in runs
        if run["status"] == "completed"
    }

    successful = sum(
        run["conclusion"] == "success"
        for run in completed.values()
    )

    merged = [
        pr for pr in prs
        if pr["state"] == "MERGED"
    ]

    linked_prs = []
    productive_runs = set()
    merged_runs = set()
    merge_times = []

    for pr in prs:
        execution = get_execution(pr)

        if execution is None:
            continue

        run_id, attempt = execution

        if run_id not in completed:
            continue

        productive_runs.add(run_id)

        linked_prs.append({
            "number": pr["number"],
            "title": pr["title"],
            "state": pr["state"],
            "run_id": run_id,
            "run_attempt": attempt,
            "created_at": pr["createdAt"],
            "merged_at": pr.get("mergedAt"),
        })

        if pr["state"] == "MERGED":
            merged_runs.add(run_id)

            if pr.get("mergedAt"):
                created = datetime.fromisoformat(pr["createdAt"])
                merged_at = datetime.fromisoformat(pr["mergedAt"])

                hours = (
                    merged_at - created
                ).total_seconds() / 3600

                merge_times.append(hours)

    # Match exact run IDs and execution attempts.
    cost_lookup = {
        (run["run_id"], run["run_attempt"]): run
        for run in costs["runs"]
    }

    covered_merged_prs = set()
    charged_executions = set()
    merged_cost = Decimal("0")

    for pr in linked_prs:
        if pr["state"] != "MERGED":
            continue

        key = (pr["run_id"], pr["run_attempt"])
        cost = cost_lookup.get(key)

        if not cost or not cost["complete_telemetry"]:
            continue

        covered_merged_prs.add(pr["number"])

        if key not in charged_executions:
            merged_cost += Decimal(cost["total_cost_usd"])
            charged_executions.add(key)

    # Separately track observed spend without an attributed PR.
    no_pr_cost = sum(
        (
            Decimal(cost["known_cost_usd"])
            for cost in costs["runs"]
            if cost["run_id"] in completed
            and cost["run_id"] not in productive_runs
        ),
        Decimal("0"),
    )

    covered_runs = {
        run["run_id"]
        for run in costs["runs"]
        if run["run_id"] in completed
        and run["complete_telemetry"]
    }

    return {
        "schema_version": 1,
        "completed_runs": len(completed),
        "successful_runs": successful,
        "workflow_success_rate": percentage(
            successful, len(completed)
        ),
        "total_pull_requests": len(prs),
        "merged_pull_requests": len(merged),
        "merge_rate": percentage(len(merged), len(prs)),
        "linked_pull_requests": len(linked_prs),
        "runs_with_linked_pr": len(productive_runs),
        "runs_without_linked_pr": (
            len(completed) - len(productive_runs)
        ),
        "feature_delivery_rate": percentage(
            len(productive_runs), len(completed)
        ),
        "merged_delivery_rate": percentage(
            len(merged_runs), len(completed)
        ),
        "average_time_to_merge_hours": (
            round(sum(merge_times) / len(merge_times), 2)
            if merge_times else None
        ),
        "runs_with_complete_cost_data": len(covered_runs),
        "cost_data_coverage_percent": percentage(
            len(covered_runs), len(completed)
        ),
        "merged_prs_with_cost_data": len(covered_merged_prs),
        "cost_per_covered_merged_pr_usd": (
            str(merged_cost / len(covered_merged_prs))
            if covered_merged_prs else None
        ),
        "known_cost_without_linked_pr_usd": str(no_pr_cost),
        "features": sorted(
            linked_prs,
            key=lambda pr: pr["created_at"],
            reverse=True,
        ),
    }


def main():
    parser = argparse.ArgumentParser()

    parser.add_argument("--runs", type=Path, required=True)
    parser.add_argument("--prs", type=Path, required=True)
    parser.add_argument("--costs", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)

    args = parser.parse_args()

    result = analyze(
        load_json(args.runs),
        load_json(args.prs),
        load_json(args.costs),
    )

    args.output.parent.mkdir(parents=True, exist_ok=True)

    args.output.write_text(
        json.dumps(result, indent=2) + "\n",
        encoding="utf-8",
    )

    print(f"Efficiency report written to: {args.output}")


if __name__ == "__main__":
    main()
