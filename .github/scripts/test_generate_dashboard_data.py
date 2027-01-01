import importlib.util
import io
import json
import unittest
import zipfile
from pathlib import Path
from unittest.mock import patch

SCRIPT = Path(__file__).with_name(
    "generate-dashboard-data.py"
)

spec = importlib.util.spec_from_file_location(
    "dashboard", SCRIPT
)

dashboard = importlib.util.module_from_spec(spec)
spec.loader.exec_module(dashboard)


class DashboardTests(unittest.TestCase):

    def make_report(self):
        return {
            "success": True,
            "testResults": [{
                "assertionResults": [{
                    "status": "passed",
                    "benchmarks": [{
                        "tasks": [
                            {
                                "name": name,
                                "latency": {
                                    "mean": 0.001,
                                    "p99": 0.002,
                                    "samplesCount": 1000,
                                },
                                "throughput": {
                                    "mean": 1000000,
                                },
                            }
                            for name in sorted(
                                dashboard.BENCHMARK_NAMES
                            )
                        ],
                    }],
                }],
            }],
        }
    def test_push_workflow_included(self):
        run = {
            "head_branch": "main",
            "head_repository": {
                "full_name": dashboard.REPO
            },
            "status": "completed",
            "event": "push",
        }

        with patch.object(
            dashboard,
            "gh_json",
            return_value={"workflow_runs": [run]},
        ):
            result = dashboard.workflow_runs("benchmark.yml")

        self.assertEqual(result, [run])

    def make_archive(self, report, filename="report.json"):
        buffer = io.BytesIO()

        with zipfile.ZipFile(buffer, "w") as archive:
            archive.writestr(
                filename,
                json.dumps(report),
            )

        return buffer.getvalue()

    def tasks(self, report):
        return (
            report["testResults"][0]
            ["assertionResults"][0]
            ["benchmarks"][0]["tasks"]
        )

    # Verify correct extraction of benchmark metrics.
    def test_valid_benchmark(self):
        result = dashboard.parse_benchmark_report(
            self.make_report()
        )

        self.assertEqual(len(result), 4)

        self.assertEqual(
            result["createBoard"]["operations_per_second"],
            1000000,
        )

        self.assertEqual(
            result["createBoard"]["p99_ms"], 0.002
        )

    # Failed benchmarks must not become performance data.
    def test_failed_benchmark(self):
        report = self.make_report()
        report["success"] = False

        with self.assertRaises(ValueError):
            dashboard.parse_benchmark_report(report)

    # Incomplete benchmark datasets must be rejected.
    def test_missing_benchmark(self):
        report = self.make_report()
        self.tasks(report).pop()

        with self.assertRaises(ValueError):
            dashboard.parse_benchmark_report(report)

    # The same operation must not appear twice.
    def test_duplicate_benchmark(self):
        report = self.make_report()
        self.tasks(report).append(
            self.tasks(report)[0]
        )

        with self.assertRaises(ValueError):
            dashboard.parse_benchmark_report(report)

    # Non-finite values must not enter the dashboard.
    def test_invalid_metric(self):
        report = self.make_report()

        self.tasks(report)[0]["latency"]["mean"] = float("nan")

        with self.assertRaises(ValueError):
            dashboard.parse_benchmark_report(report)

    # Boolean values are not valid performance measurements.
    def test_boolean_metric(self):
        report = self.make_report()

        self.tasks(report)[0]["latency"]["mean"] = True

        with self.assertRaises(ValueError):
            dashboard.parse_benchmark_report(report)

    # Verify matching telemetry identity.
    def test_valid_telemetry_archive(self):
        report = {
            "schema_version": 1,
            "run_id": 100,
            "run_attempt": 1,
        }

        result = dashboard.read_report(
            self.make_archive(report), 100, 1
        )

        self.assertEqual(result, report)

    # Another execution's telemetry must not be attributed.
    def test_telemetry_identity_mismatch(self):
        archive = self.make_archive({
            "schema_version": 1,
            "run_id": 999,
            "run_attempt": 1,
        })

        with self.assertRaises(ValueError):
            dashboard.read_report(archive, 100, 1)

    # Arbitrary ZIP filenames must not be read as telemetry.
    def test_unexpected_archive_content(self):
        archive = self.make_archive(
            {},
            filename="unexpected.json",
        )

        with self.assertRaises(ValueError):
            dashboard.read_report(archive, 100, 1)


if __name__ == "__main__":
    unittest.main()