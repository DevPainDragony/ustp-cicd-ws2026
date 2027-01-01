
import importlib.util
import json
import tempfile
import unittest
from decimal import Decimal
from pathlib import Path


SCRIPT = Path(__file__).with_name(
    "analyze-agent-costs.py"
)

spec = importlib.util.spec_from_file_location(
    "costs", SCRIPT
)

costs = importlib.util.module_from_spec(spec)
spec.loader.exec_module(costs)


def make_phase(credits):
    return {
        "status": "available",
        "ai_credits": credits,
        "models": [{
            "provider": "copilot",
            "model": "test-model",
            "ai_credits": credits,
        }],
    }


def make_report(run_id=1, attempt=1,
                date="2027-01-01T10:00:00Z"):
    return {
        "schema_version": 1,
        "run_id": run_id,
        "run_attempt": attempt,
        "started_at": date,
        "agent": make_phase("12.5"),
        "detection": make_phase("0.5"),
    }


class CostAnalysisTests(unittest.TestCase):

    def test_credit_conversion(self):
        result = costs.to_usd(Decimal("13.5"))

        self.assertEqual(
            Decimal(result), Decimal("0.135")
        )

    def test_total_cost(self):
        result = costs.analyze([make_report()])

        self.assertEqual(
            Decimal(result["known_total_cost_usd"]),
            Decimal("0.13"),
        )

    def test_forecast(self):
        result = costs.analyze([make_report()])

        self.assertEqual(
            Decimal(result["forecast_30_runs_usd"]),
            Decimal("3.9"),
        )

    def test_missing_phase(self):
        report = make_report()
        report["detection"] = {"status": "missing"}

        result = costs.analyze([report])

        self.assertEqual(result["complete_reports"], 0)
        self.assertIsNone(
            result["average_complete_run_usd"]
        )
        self.assertIsNone(
            result["runs"][0]["total_cost_usd"]
        )
        self.assertEqual(
            Decimal(result["known_total_cost_usd"]),
            Decimal("0.125"),
        )

    def test_negative_credits(self):
        with self.assertRaises(ValueError):
            costs.phase_credits(make_phase("-1"))

    def test_monthly_grouping(self):
        result = costs.analyze([
            make_report(1, date="2026-12-31T10:00:00Z"),
            make_report(2, date="2027-01-01T10:00:00Z"),
        ])

        self.assertEqual(len(result["monthly"]), 2)

    def test_model_breakdown(self):
        result = costs.analyze([make_report()])

        model_total = sum(
            Decimal(model["cost_usd"])
            for model in result["models"]
        )

        self.assertEqual(
            model_total,
            Decimal(result["known_total_cost_usd"]),
        )

    def test_deduplication(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)

            for name in ("first", "second"):
                path = root / name
                path.mkdir()
                (path / "report.json").write_text(
                    json.dumps(make_report()),
                    encoding="utf-8",
                )

            self.assertEqual(
                len(costs.load_reports(root)), 1
            )

    def test_conflicting_duplicates(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)

            for index in range(2):
                path = root / str(index)
                path.mkdir()

                report = make_report()
                report["agent"] = make_phase(
                    str(index + 1)
                )

                (path / "report.json").write_text(
                    json.dumps(report),
                    encoding="utf-8",
                )

            with self.assertRaises(ValueError):
                costs.load_reports(root)

    def test_distinct_attempts(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)

            for attempt in (1, 2):
                path = root / str(attempt)
                path.mkdir()

                (path / "report.json").write_text(
                    json.dumps(make_report(attempt=attempt)),
                    encoding="utf-8",
                )

            self.assertEqual(
                len(costs.load_reports(root)), 2
            )
    def test_min_max_cost(self):
        first = make_report(1)
        second = make_report(2)

        second["agent"] = make_phase("20.5")

        result = costs.analyze([first, second])

        self.assertEqual(
            Decimal(result["min_complete_run_usd"]),
            Decimal("0.13"),
        )

        self.assertEqual(
            Decimal(result["max_complete_run_usd"]),
            Decimal("0.21"),
        )


if __name__ == "__main__":
    unittest.main()
