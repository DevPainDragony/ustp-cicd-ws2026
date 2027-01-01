
import importlib.util
import json
import tempfile
import unittest
from pathlib import Path


# Load the collector from its script file.
SCRIPT = Path(__file__).with_name(
    "collect-agent-telemetry.py"
)

spec = importlib.util.spec_from_file_location(
    "telemetry", SCRIPT
)

telemetry = importlib.util.module_from_spec(spec)
spec.loader.exec_module(telemetry)


def make_record(request_id="request-1", **changes):
    """Create reproducible synthetic telemetry data."""

    record = {
        "event": "token_usage",
        "request_id": request_id,
        "provider": "copilot",
        "model": "test-model",
        "input_tokens": 100,
        "output_tokens": 20,
        "cache_read_tokens": 50,
        "cache_write_tokens": 30,
        "duration_ms": 200,
        "ai_credits_this_response": 0.1,
        "ai_credits_total": 5.0,
    }

    record.update(changes)
    return record


class TelemetryTests(unittest.TestCase):

    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)

        self.path = Path(self.temp.name) / "usage.jsonl"

    def write_records(self, *records):
        self.path.write_text(
            "\n".join(json.dumps(r) for r in records),
            encoding="utf-8",
        )

    def test_single_request(self):
        self.write_records(make_record())

        result = telemetry.read_phase(self.path)

        self.assertEqual(result["requests"], 1)
        self.assertEqual(result["status"], "available")
        self.assertEqual(result["input_tokens"], 100)

    def test_inclusive_input_tokens(self):
        self.write_records(make_record())

        result = telemetry.read_phase(self.path)

        self.assertEqual(
            result["input_tokens_inclusive"], 180
        )

    def test_credit_aggregation(self):
        self.write_records(
            make_record("a"),
            make_record(
                "b",
                ai_credits_this_response=0.2
            ),
        )

        result = telemetry.read_phase(self.path)

        self.assertEqual(result["ai_credits"], "0.3")
        self.assertEqual(result["requests"], 2)

    def test_model_grouping(self):
        self.write_records(
            make_record("a", model="model-a"),
            make_record("b", model="model-b"),
        )

        result = telemetry.read_phase(self.path)

        self.assertEqual(len(result["models"]), 2)

    def test_duplicate_request_rejected(self):
        self.write_records(
            make_record("same"),
            make_record("same"),
        )

        with self.assertRaises(ValueError):
            telemetry.read_phase(self.path)

    def test_negative_tokens_rejected(self):
        self.write_records(
            make_record(input_tokens=-10)
        )

        with self.assertRaises(ValueError):
            telemetry.read_phase(self.path)

    def test_boolean_tokens_rejected(self):
        self.write_records(
            make_record(input_tokens=True)
        )

        with self.assertRaises(ValueError):
            telemetry.read_phase(self.path)

    def test_missing_credits_rejected(self):
        record = make_record()
        del record["ai_credits_this_response"]

        self.write_records(record)

        with self.assertRaises(ValueError):
            telemetry.read_phase(self.path)

    def test_missing_file(self):
        result = telemetry.read_phase(self.path)

        self.assertEqual(result["status"], "missing")

    def test_empty_file(self):
        self.path.touch()

        result = telemetry.read_phase(self.path)

        self.assertEqual(result["status"], "empty")

    def test_invalid_json_rejected(self):
        self.path.write_text(
            "invalid json",
            encoding="utf-8"
        )

        with self.assertRaises(ValueError):
            telemetry.read_phase(self.path)

    def test_sensitive_data_not_exported(self):
        self.write_records(
            make_record(prompt="Private test content")
        )

        result = telemetry.read_phase(self.path)

        self.assertNotIn(
            "Private test content",
            json.dumps(result)
        )


if __name__ == "__main__":
    unittest.main()
