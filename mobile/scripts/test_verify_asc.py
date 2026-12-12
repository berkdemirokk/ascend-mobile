import unittest
from unittest.mock import Mock

import verify_asc


def response(*builds):
    data, included = [], []
    for number, version, state, expired in builds:
        pre_id = f"version-{version}"
        included.append({"type": "preReleaseVersions", "id": pre_id,
                         "attributes": {"version": version}})
        data.append({"id": f"build-{number}-{version}", "attributes": {
            "version": number, "processingState": state, "expired": expired,
        }, "relationships": {"preReleaseVersion": {"data": {
            "type": "preReleaseVersions", "id": pre_id,
        }}}})
    return 200, {"included": included, "data": data}


class SubmittedBuildTests(unittest.TestCase):
    def check(self, responses, attempts=3):
        self.get = Mock(side_effect=responses)
        self.sleep = Mock()
        return verify_asc.wait_for_submitted_build(
            "test-token", "1.0.46", "135", attempts=attempts,
            fetch=self.get, sleep=self.sleep)

    def test_waits_for_visibility_then_processing_without_accepting_wrong_build(self):
        found = self.check([
            response(("135", "1.0.45", "VALID", False)),
            response(("135", "1.0.46", "PROCESSING", False), ("134", "1.0.46", "VALID", False)),
            response(("135", "1.0.46", "VALID", False)),
        ])
        self.assertEqual(found["id"], "build-135-1.0.46")
        self.assertEqual(self.sleep.call_count, 2)

    def test_already_valid_never_waits(self):
        self.check([response(("135", "1.0.46", "VALID", False))])
        self.sleep.assert_not_called()

    def test_wait_is_bounded_and_stays_failure(self):
        with self.assertRaisesRegex(RuntimeError, "not visible"):
            self.check([response()] * 3)
        self.assertEqual(self.get.call_count, 3)
        self.assertEqual(self.sleep.call_count, 2)

    def test_processing_timeout_does_not_pass(self):
        with self.assertRaisesRegex(RuntimeError, "still processing"):
            self.check([response(("135", "1.0.46", "PROCESSING", False))], attempts=1)
        self.sleep.assert_not_called()

    def test_failed_invalid_or_expired_never_waits(self):
        for state, expired in [("FAILED", False), ("INVALID", False), ("VALID", True)]:
            with self.subTest(state=state, expired=expired):
                with self.assertRaisesRegex(RuntimeError, "not a valid, unexpired"):
                    self.check([response(("135", "1.0.46", state, expired))])
                self.sleep.assert_not_called()

    def test_api_error_never_retried_or_mislabeled(self):
        with self.assertRaisesRegex(RuntimeError, "HTTP 403"):
            self.check([(403, {})])
        self.sleep.assert_not_called()


if __name__ == "__main__":
    unittest.main()
