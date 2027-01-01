import argparse
import importlib.util
import io
import json
import re
import subprocess
import zipfile
from pathlib import Path
import math
from unittest.mock import patch

REPO = "DevPainDragony/ustp-cicd-ws2026"
SCRIPT_DIR = Path(__file__).parent

# Keep API requests and artifact downloads bounded.
RUN_LIMIT = 100
MAX_ARTIFACT_BYTES = 2 * 1024 * 1024

# Explicitly reviewed agent contribution.
# This PR was submitted by a human after a protected-file fallback.
REVIEWED_FEATURES = {
    48: 53159687084,
}


def load_module(name, filename):
    spec = importlib.util.spec_from_file_location(
        name, SCRIPT_DIR / filename
    )

    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)

    return module


def gh(*args):
    """Execute GitHub CLI without shell interpretation."""

    return subprocess.check_output(
        ["gh", *args],
        timeout=120,
    )


def gh_json(*args):
    return json.loads(gh(*args))


def workflow_runs(filename):
    """Return recent runs belonging to this repository."""

    result = gh_json(
        "api",
        f"repos/{REPO}/actions/workflows/{filename}/runs"
        f"?branch=main&per_page={RUN_LIMIT}",
    )

    return [
        run for run in result["workflow_runs"]
        if run["head_branch"] == "main"
        and (run.get("head_repository") or {}).get(
            "full_name"
        ) == REPO
        and run["status"] == "completed"
        and run["event"] in ("schedule", "workflow_dispatch",
                             "workflow_run", "push",)
    ]


def collect_runs():
    return [
        {
            "databaseId": run["id"],
            "status": run["status"],
            "conclusion": run["conclusion"],
        }
        for run in workflow_runs(
            "daily-game-developer.lock.yml"
        )
        if run["event"] in ("schedule", "workflow_dispatch")
    ]


def collect_pull_requests():
    return gh_json(
        "pr", "list",
        "--repo", REPO,
        "--state", "all",
        "--label", "agentic-game-improvement",
        "--limit", str(RUN_LIMIT),
        "--json",
        "number,title,state,createdAt,mergedAt,author,body",
    )


def read_report(archive, run_id, attempt):
    """Read only the expected JSON file, never extract the ZIP."""

    with zipfile.ZipFile(io.BytesIO(archive)) as source:

        if source.namelist().count("report.json") != 1:
            raise ValueError("Invalid telemetry archive")

        info = source.getinfo("report.json")

        if info.file_size > MAX_ARTIFACT_BYTES:
            raise ValueError("Telemetry report too large")

        report = json.loads(source.read(info))

    if report["schema_version"] != 1:
        raise ValueError("Unsupported telemetry schema")

    if (
        report["run_id"] != run_id
        or report["run_attempt"] != attempt
    ):
        raise ValueError("Telemetry identity mismatch")

    return report


def collect_telemetry(valid_runs):

    reports = {}

    # Only trust artifacts produced by our collector workflow.
    for run in workflow_runs("agent-telemetry.yml"):

        if run["conclusion"] != "success":
            continue
        if run["event"] not in ("workflow_run", "workflow_dispatch"):
            continue

        artifacts = gh_json(
            "api",
            f"repos/{REPO}/actions/runs/"
            f"{run['id']}/artifacts?per_page=100",
        )["artifacts"]

        for artifact in artifacts:

            if artifact["expired"]:
                continue

            if artifact["created_at"] < run["run_started_at"]:
                continue

            match = re.fullmatch(
                r"telemetry-(\d+)-(\d+)",
                artifact["name"],
            )

            if not match:
                continue

            run_id, attempt = map(int, match.groups())

            if run_id not in valid_runs:
                continue

            if artifact["size_in_bytes"] > MAX_ARTIFACT_BYTES:
                raise ValueError("Artifact too large")

            archive = gh(
                "api",
                f"repos/{REPO}/actions/artifacts/"
                f"{artifact['id']}/zip",
            )

            if len(archive) > MAX_ARTIFACT_BYTES:
                raise ValueError("Downloaded archive too large")

            report = read_report(archive, run_id, attempt)
            key = (run_id, attempt)

            if key in reports and reports[key] != report:
                raise ValueError("Conflicting telemetry reports")

            reports[key] = report


    return list(reports.values())


def collect_reviewed_features():

    features = []

    for number, run_id in REVIEWED_FEATURES.items():

        pr = gh_json(
            "pr", "view", str(number),
            "--repo", REPO,
            "--json",
            "number,title,state,createdAt,mergedAt,baseRefName",
        )

        if pr["state"] != "MERGED":
            continue

        if pr["baseRefName"] != "main":
            continue

        features.append({
            "number": pr["number"],
            "title": pr["title"],
            "state": pr["state"],
            "run_id": run_id,
            "created_at": pr["createdAt"],
            "merged_at": pr["mergedAt"],
            "source": "human-reviewed",
        })

    return features


def write_json(path, data):
    path.write_text(
        json.dumps(data, indent=2) + "\n",
        encoding="utf-8",
    )

BENCHMARK_NAMES = {
    "createBoard",
    "createPiece",
    "rotate",
    "getBestScoreNote",
}


def parse_benchmark_report(report):
    """Extract only the known numeric benchmark results."""

    if report.get("success") is not True:
        raise ValueError("Benchmark was not successful")

    results = {}

    for suite in report["testResults"]:

        for assertion in suite["assertionResults"]:

            if assertion["status"] != "passed":
                continue

            for benchmark in assertion.get("benchmarks", []):

                for task in benchmark["tasks"]:

                    name = task["name"]

                    if name not in BENCHMARK_NAMES:
                        continue

                    latency = task["latency"]
                    throughput = task["throughput"]

                    metrics = {
                        "operations_per_second": throughput["mean"],
                        "mean_ms": latency["mean"],
                        "p99_ms": latency["p99"],
                        "samples": latency["samplesCount"],
                    }

                    # Reject invalid or non-finite numeric values.
                    for value in metrics.values():
                        if (
                            type(value) not in (int, float)
                            or not math.isfinite(value)
                            or value <= 0
                        ):
                            raise ValueError(
                                "Invalid benchmark metric"
                            )

                    if name in results:
                        raise ValueError("Duplicate benchmark")

                    results[name] = metrics

    if set(results) != BENCHMARK_NAMES:
        raise ValueError("Missing benchmark results")

    return results


def collect_benchmarks():
    """Collect available benchmark artifacts from main."""

    history = []

    for run in workflow_runs("benchmark.yml"):

        if run["conclusion"] != "success":
            continue

        if run["event"] not in ("push", "workflow_dispatch"):
            continue

        artifacts = gh_json(
            "api",
            f"repos/{REPO}/actions/runs/"
            f"{run['id']}/artifacts?per_page=100",
        )["artifacts"]

        expected_name = f"benchmark-{run['head_sha']}"

        candidates = [
            artifact for artifact in artifacts
            if artifact["name"] == expected_name
            and not artifact["expired"]
            and artifact["created_at"] >= run["run_started_at"]
        ]

        if not candidates:
            continue

        if len(candidates) != 1:
            raise ValueError("Ambiguous benchmark artifacts")

        artifact = candidates[0]

        if artifact["size_in_bytes"] > MAX_ARTIFACT_BYTES:
            raise ValueError("Benchmark artifact too large")

        archive = gh(
            "api",
            f"repos/{REPO}/actions/artifacts/"
            f"{artifact['id']}/zip",
        )

        if len(archive) > MAX_ARTIFACT_BYTES:
            raise ValueError("Benchmark archive too large")

        # Read only results.json without extracting the archive.
        with zipfile.ZipFile(io.BytesIO(archive)) as source:

            if source.namelist().count("results.json") != 1:
                raise ValueError("Invalid benchmark archive")

            info = source.getinfo("results.json")

            if info.file_size > MAX_ARTIFACT_BYTES:
                raise ValueError("Benchmark JSON too large")

            report = json.loads(source.read(info))

        history.append({
            "run_id": run["id"],
            "commit": run["head_sha"],
            "date": run["run_started_at"],
            "benchmarks": parse_benchmark_report(report),
        })

    return {
        "schema_version": 1,
        "runs": sorted(
            history,
            key=lambda item: item["date"],
            reverse=True,
        ),
    }


def main():

    parser = argparse.ArgumentParser()

    parser.add_argument(
        "--output-dir",
        type=Path,
        required=True,
    )

    args = parser.parse_args()

    cost_analyzer = load_module(
        "cost_analyzer", "analyze-agent-costs.py"
    )

    efficiency_analyzer = load_module(
        "efficiency_analyzer",
        "analyze-agent-efficiency.py",
    )

    runs = collect_runs()
    prs = collect_pull_requests()

    valid_runs = {
        run["databaseId"] for run in runs
    }

    reports = collect_telemetry(valid_runs)

    # Reuse the existing tested analysis functions.
    costs = cost_analyzer.analyze(reports)

    efficiency = efficiency_analyzer.analyze(
        runs, prs, costs
    )

    # Keep manually reviewed features separate from bot metrics.
    efficiency["reviewed_features"] = (
        collect_reviewed_features()
    )

    args.output_dir.mkdir(
        parents=True, exist_ok=True
    )

    write_json(
        args.output_dir / "cost-analysis.json",
        costs,
    )

    write_json(
        args.output_dir / "efficiency-analysis.json",
        efficiency,
    )

    benchmarks = collect_benchmarks()

    write_json(
        args.output_dir / "benchmark-analysis.json",
        benchmarks,
    )

    print(f"Benchmark runs: {len(benchmarks['runs'])}")

    print(f"Workflow runs: {len(runs)}")
    print(f"Pull requests: {len(prs)}")
    print(f"Telemetry reports: {len(reports)}")
    print("Dashboard data generated successfully.")


if __name__ == "__main__":
    main()