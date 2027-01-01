import importlib.util
import json
import unittest
from decimal import Decimal
from pathlib import Path


# Load the analyzer from its hyphenated filename.
SCRIPT = Path(__file__).with_name(
    "analyze-agent-efficiency.py"
)

spec = importlib.util.spec_from_file_location(
    "efficiency", SCRIPT
)

efficiency = importlib.util.module_from_spec(spec)
spec.loader.exec_module(efficiency)


class EfficiencyTests(unittest.TestCase):

    # Generate deterministic test data.
    # No GitHub API calls or credentials are required.

    def make_run(self, run_id=100, conclusion="success"):
        return {
            "databaseId": run_id,
            "status": "completed",
            "conclusion": conclusion,
        }

    def make_pr(
        self,
        number=1,
        run_id=100,
        attempt=1,
        state="MERGED",
    ):
        metadata = {
            "repository": "DevPainDragony/ustp-cicd-ws2026",
            "aw_workflow_id": "daily-game-developer",
            "run_id": str(run_id),
            "run_attempt": str(attempt),
        }

        return {
            "number": number,
            "title": "[Daily Game Dev] Test feature",
            "state": state,
            "author": {"login": "app/github-actions"},
            "createdAt": "2027-01-01T10:00:00Z",
            "mergedAt": (
                "2027-01-01T12:00:00Z"
                if state == "MERGED"
                else None
            ),
            "body": (
                "<!-- gh-aw-execution: "
                + json.dumps(metadata)
                + " -->"
            ),
        }

    def make_cost(
        self,
        run_id=100,
        attempt=1,
        amount="0.30",
        complete=True,
    ):
        return {
            "run_id": run_id,
            "run_attempt": attempt,
            "complete_telemetry": complete,
            "known_cost_usd": amount,
            "total_cost_usd": amount if complete else None,
        }

    def analyze(self, runs=None, prs=None, costs=None):
        return efficiency.analyze(
            runs or [],
            prs or [],
            {"runs": costs or []},
        )

    # Verify successful and failed workflow executions.
    def test_workflow_success_rate(self):
        result = self.analyze(
            runs=[
                self.make_run(100),
                self.make_run(101, "failure"),
            ]
        )

        self.assertEqual(result["completed_runs"], 2)
        self.assertEqual(result["successful_runs"], 1)
        self.assertEqual(result["workflow_success_rate"], 50.0)

    # Empty datasets must not produce misleading percentages.
    def test_empty_dataset(self):
        result = self.analyze()

        self.assertEqual(result["completed_runs"], 0)
        self.assertIsNone(result["workflow_success_rate"])
        self.assertIsNone(result["feature_delivery_rate"])
        self.assertIsNone(result["merge_rate"])
        self.assertIsNone(
            result["cost_per_covered_merged_pr_usd"]
        )

    # Only runs with linked pull requests count as productive.
    def test_feature_delivery_rate(self):
        result = self.analyze(
            runs=[
                self.make_run(100),
                self.make_run(101),
            ],
            prs=[self.make_pr()],
        )

        self.assertEqual(result["runs_with_linked_pr"], 1)
        self.assertEqual(result["runs_without_linked_pr"], 1)
        self.assertEqual(result["feature_delivery_rate"], 50.0)

    # Open pull requests must not count as merged features.
    def test_merge_rate(self):
        result = self.analyze(
            runs=[
                self.make_run(100),
                self.make_run(101),
            ],
            prs=[
                self.make_pr(1, 100),
                self.make_pr(2, 101, state="OPEN"),
            ],
        )

        self.assertEqual(result["merged_pull_requests"], 1)
        self.assertEqual(result["merge_rate"], 50.0)
        self.assertEqual(result["merged_delivery_rate"], 50.0)

    # Invalid execution metadata must not link a PR to a run.
    def test_invalid_metadata(self):
        pr = self.make_pr()
        pr["body"] = "<!-- gh-aw-execution: {invalid} -->"

        result = self.analyze(
            runs=[self.make_run()],
            prs=[pr],
        )

        self.assertEqual(result["linked_pull_requests"], 0)

    # A PR cannot be attributed to an unknown execution.
    def test_unknown_run(self):
        result = self.analyze(
            runs=[self.make_run(100)],
            prs=[self.make_pr(run_id=999)],
        )

        self.assertEqual(result["linked_pull_requests"], 0)

    # Time to merge must be calculated in hours.
    def test_time_to_merge(self):
        result = self.analyze(
            runs=[self.make_run()],
            prs=[self.make_pr()],
        )

        self.assertEqual(
            result["average_time_to_merge_hours"], 2.0
        )

    # Complete telemetry allows a cost-per-feature calculation.
    def test_cost_per_feature(self):
        result = self.analyze(
            runs=[self.make_run()],
            prs=[self.make_pr()],
            costs=[self.make_cost(amount="0.33417003")],
        )

        self.assertEqual(
            result["merged_prs_with_cost_data"], 1
        )

        self.assertEqual(
            Decimal(result["cost_per_covered_merged_pr_usd"]),
            Decimal("0.33417003"),
        )

    # Partial telemetry must not be presented as complete costs.
    def test_incomplete_telemetry(self):
        result = self.analyze(
            runs=[self.make_run()],
            prs=[self.make_pr()],
            costs=[self.make_cost(complete=False)],
        )

        self.assertEqual(
            result["cost_data_coverage_percent"], 0.0
        )

        self.assertIsNone(
            result["cost_per_covered_merged_pr_usd"]
        )

    # Multiple PRs from one execution must not duplicate costs.
    def test_duplicate_execution_cost(self):
        result = self.analyze(
            runs=[self.make_run()],
            prs=[
                self.make_pr(number=1),
                self.make_pr(number=2),
            ],
            costs=[self.make_cost(amount="0.30")],
        )

        self.assertEqual(result["runs_with_linked_pr"], 1)
        self.assertEqual(
            result["merged_prs_with_cost_data"], 2
        )

        self.assertEqual(
            Decimal(result["cost_per_covered_merged_pr_usd"]),
            Decimal("0.15"),
        )


if __name__ == "__main__":
    unittest.main()