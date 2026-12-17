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
    journal = {"count": len(rows), "lastUs": int(rows[-1]["__REALTIME_TIMESTAMP"]),
               "sha256": hashlib.sha256(S.encoded(rows) + b"\n").hexdigest()}
    fixture_pin = {
        "predecessor": S.BOOT_REEXECUTION_PREDECESSOR,
        "execution": S.BOOT_REEXECUTION_EXECUTION,
        "logs": S.BOOT_REEXECUTION_LOGS,
        "native": S.BOOT_REEXECUTION_NATIVE,
        "controller": S.BOOT_REEXECUTION_CONTROLLER,
        "journal": journal,
        "ordinary": S.BOOT_REEXECUTION_ORDINARY,
        "terminalService": S.BOOT_REEXECUTION_TERMINAL_SERVICE,
    }
    descriptor = dict(S.BOOT_REEXECUTION_DESCRIPTOR, attestationSha256=S.digest(fixture_pin))
    with patch.object(S, "BOOT_REEXECUTION_JOURNAL", journal), \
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
             patch.object(S, "_boot_reexecution_oldest_record", return_value=int(rows[0]["__REALTIME_TIMESTAMP"])), \
             patch.object(S, "_boot_reexecution_native_evidence") as native:
            cases = ([], rows[:-1], [dict(rows[0], _UID="1000"), *rows[1:]], list(reversed(rows)))
            for changed in cases:
                with self.subTest(rows=changed), \
                     patch.object(S, "_boot_reexecution_journal", return_value=changed), \
                     self.assertRaisesRegex(ValueError, "PID1 journal differs"):
                    S.verify_boot_reexecution()

        native.assert_not_called()

    def test_absent_records_pass_only_after_the_whole_journal_moved_past_them(self):
        for pin in (S.BOOT_REEXECUTION_JOURNAL, S.BOOT_REEXECUTION_TERMINAL_SERVICE["journal"]):
            with patch.object(S, "_boot_reexecution_oldest_record", return_value=pin["lastUs"] + 1):
                S._boot_reexecution_journal_matches([], pin, "journal differs")
                # Retention never excuses a partial or changed set of records.
                with self.assertRaisesRegex(ValueError, "journal differs"):
                    S._boot_reexecution_journal_matches(journal_rows()[:1], pin, "journal differs")
            for oldest in (pin["lastUs"], pin["lastUs"] - 1):
                with self.subTest(oldest=oldest), \
                     patch.object(S, "_boot_reexecution_oldest_record", return_value=oldest), \
                     self.assertRaisesRegex(ValueError, "journal differs"):
                    S._boot_reexecution_journal_matches([], pin, "journal differs")

    def test_expired_journal_still_needs_the_native_evidence(self):
        with pinned_fixture_journal() as rows, \
             patch.object(S, "_boot_completion_execution_snapshot", return_value=snapshot()), \
             patch.object(S, "_boot_reexecution_journal", return_value=[]), \
             patch.object(S, "_boot_reexecution_oldest_record", return_value=int(rows[-1]["__REALTIME_TIMESTAMP"]) + 1), \
             patch.object(S, "_boot_reexecution_native_evidence", side_effect=[None, ValueError("native receipt differs")]):
            self.assertIs(S.verify_boot_reexecution()["rawExecStartPreRecovered"], False)
            with self.assertRaisesRegex(ValueError, "native receipt differs"):
                S.verify_boot_reexecution()

    def test_journal_horizon_reads_one_pid1_record_of_this_boot_or_refuses(self):
        boot = S.BOOT_REEXECUTION_EXECUTION["bootId"].replace("-", "")
        row = {"_PID": "1", "_UID": "0", "_BOOT_ID": boot, "__REALTIME_TIMESTAMP": "12345"}
        with patch.object(S.subprocess, "check_output", return_value=json.dumps(row).encode()) as command:
            self.assertEqual(S._boot_reexecution_oldest_record(), 12345)
        argv = command.call_args.args[0]
        self.assertEqual(argv[argv.index("-n") + 1], "+1")
        for filter_arg in ("_PID=1", "_UID=0", "_BOOT_ID=" + boot):
            self.assertIn(filter_arg, argv)
        for raw in (b"", json.dumps(dict(row, _PID="2")).encode(), json.dumps(dict(row, _BOOT_ID="0" * 32)).encode()):
            with self.subTest(raw=raw), patch.object(S.subprocess, "check_output", return_value=raw), \
                 self.assertRaisesRegex(ValueError, "horizon is unreadable"):
                S._boot_reexecution_oldest_record()

    def test_pins_are_the_12_december_run_and_its_descriptor(self):
        self.assertEqual(S.BOOT_REEXECUTION_EXECUTION["invocationId"], "a3e98c31c6ee43d78fcee4d1a3d6c1a9")
        self.assertEqual(S.BOOT_REEXECUTION_PREDECESSOR["cycleId"], "release-416c2c1e5d99-20261215T221008Z")
        self.assertEqual([row["path"] for row in S.BOOT_REEXECUTION_LOGS],
                         ["/var/log/dmesg", "/var/log/dmesg.0", "/var/log/dmesg.1.gz", "/var/log/dmesg.2.gz"])
        pin = {"predecessor": S.BOOT_REEXECUTION_PREDECESSOR, "execution": S.BOOT_REEXECUTION_EXECUTION,
               "logs": S.BOOT_REEXECUTION_LOGS, "native": S.BOOT_REEXECUTION_NATIVE,
               "controller": S.BOOT_REEXECUTION_CONTROLLER, "journal": S.BOOT_REEXECUTION_JOURNAL,
               "ordinary": S.BOOT_REEXECUTION_ORDINARY, "terminalService": S.BOOT_REEXECUTION_TERMINAL_SERVICE}
        self.assertEqual(S.digest(pin), S.BOOT_REEXECUTION_DESCRIPTOR["attestationSha256"])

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
