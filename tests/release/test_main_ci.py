import importlib.util
from pathlib import Path
import unittest


SCRIPT = Path(__file__).resolve().parents[2] / "scripts/verify-main-ci.py"
SPEC = importlib.util.spec_from_file_location("main_ci", SCRIPT)
main_ci = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(main_ci)


class MainQualification(unittest.TestCase):
    def setUp(self):
        self.source = "a" * 40
        self.repository = "owner/flight"
        self.run = {
            "id": 12, "run_attempt": 1, "head_sha": self.source, "head_branch": "main",
            "event": "push", "path": ".github/workflows/ci.yml",
            "repository": {"full_name": self.repository},
            "head_repository": {"full_name": self.repository},
            "status": "completed", "conclusion": "success", "html_url": "https://example.test/run/12",
        }

    def verify(self, *runs):
        return main_ci.verify({"workflow_runs": list(runs)}, self.source, self.repository)

    def test_push_and_explicit_main_dispatch_qualify_the_same_source(self):
        for event in ("push", "workflow_dispatch"):
            with self.subTest(event=event):
                result = self.verify({**self.run, "event": event})
                self.assertEqual(result["head_sha"], self.source)
                self.assertEqual(result["event"], event)

    def test_other_sources_branches_workflows_and_repositories_are_rejected(self):
        for field, value in (
            ("head_sha", "b" * 40), ("head_branch", "candidate"), ("event", "pull_request"),
            ("event", "workflow_run"), ("path", ".github/workflows/other.yml"),
            ("repository", {"full_name": "other/flight"}),
            ("head_repository", {"full_name": "fork/flight"}),
        ):
            with self.subTest(field=field, value=value):
                with self.assertRaisesRegex(ValueError, "No CI"):
                    self.verify({**self.run, field: value})

    def test_newer_failed_or_unfinished_run_cannot_fall_back_to_old_success(self):
        for status, conclusion in (
            ("completed", "failure"), ("completed", "cancelled"),
            ("in_progress", None), ("queued", None),
        ):
            with self.subTest(status=status, conclusion=conclusion):
                latest = {**self.run, "id": 13, "status": status, "conclusion": conclusion}
                with self.assertRaisesRegex(ValueError, "latest CI"):
                    self.verify(latest, self.run)

    def test_failed_rerun_cannot_fall_back_to_first_attempt(self):
        rerun = {**self.run, "run_attempt": 2, "conclusion": "failure"}
        with self.assertRaisesRegex(ValueError, "latest CI"):
            self.verify(self.run, rerun)

    def test_unrelated_newer_run_does_not_replace_exact_source_evidence(self):
        unrelated = {**self.run, "id": 13, "head_sha": "b" * 40, "conclusion": "failure"}
        self.assertEqual(self.verify(unrelated, self.run)["id"], 12)

    def test_missing_runs_and_abbreviated_sha_fail_closed(self):
        with self.assertRaisesRegex(ValueError, "No CI"):
            self.verify()
        self.source = "a" * 7
        with self.assertRaisesRegex(ValueError, "complete source SHA"):
            self.verify(self.run)


if __name__ == "__main__":
    unittest.main()
