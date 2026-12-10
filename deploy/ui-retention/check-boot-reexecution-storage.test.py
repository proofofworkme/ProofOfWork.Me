import copy
import hashlib
import importlib.util
import json
import unittest
from contextlib import contextmanager
from pathlib import Path
from unittest.mock import patch


SOURCE = Path(__file__).resolve().parents[1] / "audit30/ui-storage.py"
SPEC = importlib.util.spec_from_file_location("boot_reexecution_storage_test", SOURCE)
S = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(S)

CLEARED = (
    "{ path=/usr/bin/savelog ; argv[]=/usr/bin/savelog -m640 -q -p -n -c 5 /var/log/dmesg ;"
    " ignore_errors=yes ; start_time=[n/a] ; stop_time=[n/a] ; pid=0 ; code=(null) ; status=0/0 }"
)


def snapshot():
    execution = S.BOOT_REEXECUTION_EXECUTION
    return {
        "boot": execution["bootId"] + "\n",
        "settings": {
            "LoadState": "loaded",
            "FragmentPath": "/usr/lib/systemd/system/dmesg.service",
            "DropInPaths": "",
            "NeedDaemonReload": "no",
            "Result": "success",
            "ExecMainStatus": "0",
            "ExecStartPre": CLEARED,
            "InvocationID": execution["invocationId"],
            "ExecMainStartTimestampMonotonic": execution["mainStartMonotonic"],
        },
        "interval": [execution["startedUs"] * 1000, execution["endedUs"] * 1000],
        "logs": copy.deepcopy(S.BOOT_REEXECUTION_LOGS),
        "controls": dict(S.BOOT_LOG_PINS),
    }


def journal_rows():
    execution = S.BOOT_REEXECUTION_EXECUTION
    return [
        {
            "_BOOT_ID": execution["bootId"].replace("-", ""),
            "_PID": "1",
            "_UID": "0",
            "UNIT": execution["unit"],
            "INVOCATION_ID": execution["invocationId"],
            "MESSAGE_ID": f"{sequence:032x}",
            "__REALTIME_TIMESTAMP": str(execution["startedUs"] + sequence),
            "__MONOTONIC_TIMESTAMP": str(int(execution["mainStartMonotonic"]) + sequence),
        }
        for sequence in range(3)
    ]


@contextmanager
def pinned_fixture_journal():
    rows = journal_rows()
    journal_sha = hashlib.sha256(S.encoded(rows) + b"\n").hexdigest()
    fixture_pin = {
        "predecessor": S.BOOT_REEXECUTION_PREDECESSOR,
        "execution": S.BOOT_REEXECUTION_EXECUTION,
        "logs": S.BOOT_REEXECUTION_LOGS,
        "native": S.BOOT_REEXECUTION_NATIVE,
        "controller": S.BOOT_REEXECUTION_CONTROLLER,
        "journalSha256": journal_sha,
        "ordinary": S.BOOT_REEXECUTION_ORDINARY,
        "terminalService": S.BOOT_REEXECUTION_TERMINAL_SERVICE,
    }
    descriptor = dict(S.BOOT_REEXECUTION_DESCRIPTOR, attestationSha256=S.digest(fixture_pin))
    with patch.object(S, "BOOT_REEXECUTION_JOURNAL_SHA", journal_sha), \
         patch.object(S, "BOOT_REEXECUTION_DESCRIPTOR", descriptor):
        yield rows


class BootReexecutionStorage(unittest.TestCase):
    def test_exact_boot_snapshot_and_production_prefix(self):
        S._boot_reexecution_snapshot_matches(Path("/"), snapshot())
        with self.assertRaises(ValueError):
            S._boot_reexecution_snapshot_matches(Path("/other-host"), snapshot())

    def test_substituted_boot_or_unit_state_refuses(self):
        for field in snapshot()["settings"]:
            changed = snapshot()
            changed["settings"][field] += " changed"
            with self.subTest(field=field), self.assertRaises(ValueError):
                S._boot_reexecution_snapshot_matches(Path("/"), changed)

        for field, value in (("boot", "other-boot\n"), ("interval", [1, 1000]), ("controls", {})):
            with self.subTest(field=field), self.assertRaises(ValueError):
                S._boot_reexecution_snapshot_matches(Path("/"), dict(snapshot(), **{field: value}))

    def test_missing_or_substituted_held_log_refuses(self):
        changed = snapshot()
        changed["logs"].pop()
        with self.assertRaises(ValueError):
            S._boot_reexecution_snapshot_matches(Path("/"), changed)

        for field in ("dev", "ino", "mode", "uid", "gid", "nlink", "size", "ctimeNs", "mtimeNs"):
            changed = snapshot()
            changed["logs"][0][field] += 1
            with self.subTest(field=field), self.assertRaises(ValueError):
                S._boot_reexecution_snapshot_matches(Path("/"), changed)

    def test_reads_only_matching_pid1_records_and_projects_the_pinned_fields(self):
        rows = journal_rows()
        stdout = b"\n".join(json.dumps(dict(row, __CURSOR="ignored")).encode() for row in rows)
        with patch.object(S.subprocess, "check_output", return_value=stdout) as command:
            self.assertEqual(S._boot_reexecution_journal(), rows)

        argv = command.call_args.args[0]
        execution = S.BOOT_REEXECUTION_EXECUTION
        for filter_arg in (
            "_PID=1", "_UID=0", "UNIT=" + execution["unit"],
            "_BOOT_ID=" + execution["bootId"].replace("-", ""),
            "INVOCATION_ID=" + execution["invocationId"],
        ):
            self.assertIn(filter_arg, argv)

    def test_verification_authenticates_evidence_and_closes_snapshot(self):
        with pinned_fixture_journal() as rows, \
             patch.object(S, "_boot_completion_execution_snapshot", side_effect=[snapshot(), snapshot()]) as observe, \
             patch.object(S, "_boot_reexecution_journal", return_value=rows), \
             patch.object(S, "_boot_reexecution_native_evidence") as native:
            claim = S.verify_boot_reexecution()

        self.assertEqual(observe.call_count, 2)
        native.assert_called_once_with()
        self.assertIs(claim["rawExecStartPreRecovered"], False)
        self.assertEqual(claim["execution"], S.BOOT_REEXECUTION_EXECUTION)
        self.assertEqual(claim["predecessor"], S.BOOT_REEXECUTION_PREDECESSOR)

    def test_missing_or_substituted_journal_refuses_before_native_evidence(self):
        with pinned_fixture_journal() as rows, \
             patch.object(S, "_boot_completion_execution_snapshot", return_value=snapshot()), \
             patch.object(S, "_boot_reexecution_native_evidence") as native:
            cases = ([], rows[:-1], [dict(rows[0], _UID="1000"), *rows[1:]], list(reversed(rows)))
            for changed in cases:
                with self.subTest(rows=changed), \
                     patch.object(S, "_boot_reexecution_journal", return_value=changed), \
                     self.assertRaisesRegex(ValueError, "PID1 journal differs"):
                    S.verify_boot_reexecution()

        native.assert_not_called()

    def test_native_guard_refuses_missing_or_substituted_receipts(self):
        with patch.object(S, "hash_read", side_effect=FileNotFoundError("missing native receipt")), \
             self.assertRaises(FileNotFoundError):
            S._boot_reexecution_native_evidence()

        with patch.object(S, "hash_read", return_value=("0" * 64, b"{}")), \
             self.assertRaisesRegex(ValueError, "native receipt differs"):
            S._boot_reexecution_native_evidence()

    def test_changed_snapshot_refuses_after_evidence_read(self):
        closing = snapshot()
        closing["logs"][0]["ino"] += 1
        with pinned_fixture_journal() as rows, \
             patch.object(S, "_boot_completion_execution_snapshot", side_effect=[snapshot(), closing]), \
             patch.object(S, "_boot_reexecution_journal", return_value=rows), \
             patch.object(S, "_boot_reexecution_native_evidence") as native, \
             self.assertRaisesRegex(ValueError, "held files or rotation controls changed"):
            S.verify_boot_reexecution()

        native.assert_called_once_with()

    def test_earlier_completed_boot_still_uses_its_own_fallback(self):
        prior = S.BOOT_EXECUTION_COMPLETION_ATTESTATION["execution"]
        settings = {
            "ExecMainStartTimestampMonotonic": prior["mainStartMonotonic"],
            "InvocationID": prior["invocationId"],
        }
        with patch.object(S.Path, "read_text", return_value=prior["bootId"] + "\n"), \
             patch.object(S, "_verify_completed_boot_log") as historical, \
             patch.object(S, "verify_boot_reexecution", side_effect=AssertionError("later boot proof used for earlier execution")):
            S.verify_historical_boot_log(
                Path("/"), settings, CLEARED, prior["startedUs"] * 1000, prior["endedUs"] * 1000
            )
        historical.assert_called_once_with(
            Path("/"), settings, CLEARED, prior["startedUs"] * 1000, prior["endedUs"] * 1000
        )


if __name__ == "__main__":
    unittest.main()
