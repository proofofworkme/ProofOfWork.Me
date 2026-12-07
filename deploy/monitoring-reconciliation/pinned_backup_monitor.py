#!/usr/bin/python3 -I
"""Node retention monitor successor: one owner-kept pinned logical backup.

The October 24 policy expects an empty pin file and exactly one routine
logical backup. The owner decided on 2026-12-06 to keep the restore-tested
`proof_indexer-20261112T133611Z.dumpset` pinned beside the newest routine
backup. This wrapper runs the previously installed monitor unchanged and
replaces its logical-backup verdict only when that monitor failed on exactly
the pin-file hash and every check below passes for this one named pin.

It reads only. It never edits the pin file, a backup, a timer or a hold, and
it does not claim that this health run restored or re-hashed a full dump.
"""
import argparse
import contextlib
import datetime
import hashlib
import io
import json
import os
import pathlib
import pwd
import re
import stat
import subprocess
import sys

PREVIOUS_PATH = '/var/lib/proofofwork-monitoring-reconciliation/20261206-pinned-backup/checker-before.py'
PREVIOUS_SHA256 = '611014bfd4d72a00daf1ba6f5dc9483295a494b7698f000f4f6556b0472ee8a9'
POLICY_PATH = '/etc/proofofwork-retention/latest-only-20261024/policy.json'
POLICY_SHA256 = '15070ba9ba11d78a8f3e17e7850a022ea2f99c5ca79d83bb0edef193f0d5b0b5'
PIN_FILE = '/etc/proofofwork-postgres-logical-backup.pins'
PIN_NAME = 'proof_indexer-20261112T133611Z.dumpset'
PIN_SUMS_SHA256 = '8e571568abf96d265885940fc14fb1815c4fd6595c0f3d1ded6f51b88a06b8ad'
TOOL_PATH = '/usr/local/sbin/proofofwork-postgres-logical-backup'
TOOL_SHA256 = '4e5252ed8fcc8ce4ec863d6e027d429f146348f30be23d4eb5fe77cfd013a754'
BACKUP_ROOT = '/data/proofofwork-postgres-backups/logical'
PG_RESTORE = '/usr/lib/postgresql/16/bin/pg_restore'
OWNER_UID = 0
ISSUE = 'pinned-logical-restore-backup-not-protected'
POLICY_NAME = 'owner-pinned-plus-latest-complete'
# The only predecessor verdict this wrapper may replace.
EXPECTED_FAILURE = {'ok': False, 'policy': 'latest-complete-only',
                    'reason': 'Evidence hash mismatch', 'errorClass': 'ValueError',
                    'latestScheduledBackupFullRestoreClaimed': False}
SET_NAME = re.compile(r'proof_indexer-[0-9]{8}T[0-9]{6}Z\.dumpset\Z')
PARTIAL_NAME = re.compile(r'\.proof_indexer-[0-9]{8}T[0-9]{6}Z\.dumpset\.tmp\Z')
SCRATCH_NAME = re.compile(r'\.proof_indexer-[0-9]{8}T[0-9]{6}Z\.dumpset\.(candidate|retention)\.[A-Za-z0-9]{6}\Z')
LOCK_NAME = '.proofofwork-postgres-logical-backup.lock'
MEMBERS = ('SHA256SUMS', 'globals.sql', 'proof_indexer.dump')


def need(condition, message):
    if not condition:
        raise ValueError(message)


def no_duplicates(pairs):
    out = {}
    for key, value in pairs:
        need(key not in out, 'Duplicate JSON key')
        out[key] = value
    return out


def identity(info):
    return (info.st_dev, info.st_ino, info.st_mode, info.st_uid, info.st_gid,
            info.st_nlink, info.st_size, info.st_mtime_ns, info.st_ctime_ns)


def safe_bytes(name, expected, maximum=2 * 1024**2):
    """Read canonical root-owned bytes; refuse links, mutation or hash drift."""
    path = pathlib.Path(name)
    need(path.is_absolute() and str(path) == str(name) and path.resolve() == path,
         'Noncanonical evidence path')
    before = path.lstat()
    need(stat.S_ISREG(before.st_mode) and before.st_uid == OWNER_UID and
         before.st_nlink == 1 and not before.st_mode & 0o7022 and before.st_size <= maximum,
         'Unsafe evidence file')
    fd = os.open(path, os.O_RDONLY | os.O_NOFOLLOW)
    with os.fdopen(fd, 'rb') as stream:
        need(identity(os.fstat(stream.fileno())) == identity(before), 'Evidence open changed')
        data = stream.read(maximum + 1)
    need(len(data) <= maximum and identity(path.lstat()) == identity(before), 'Evidence changed')
    need(hashlib.sha256(data).hexdigest() == expected, 'Evidence hash mismatch')
    return data


def backup_members(directory, postgres_uid, device):
    """Check small metadata only; the backup controller hashes full dump bytes."""
    info = directory.lstat()
    need(directory.resolve() == directory and not directory.is_symlink() and
         stat.S_ISDIR(info.st_mode) and info.st_uid == postgres_uid and
         stat.S_IMODE(info.st_mode) == 0o700 and info.st_dev == device,
         'Unsafe complete backup directory')
    need(sorted(p.name for p in directory.iterdir()) == sorted(MEMBERS),
         'Complete backup member inventory differs')
    total = 0
    for name in MEMBERS:
        member = directory / name
        facts = member.lstat()
        need(stat.S_ISREG(facts.st_mode) and not member.is_symlink() and
             member.resolve() == member and facts.st_uid == postgres_uid and
             stat.S_IMODE(facts.st_mode) == 0o600 and facts.st_nlink == 1 and
             facts.st_dev == device and facts.st_size > 0,
             'Unsafe complete backup member')
        total += facts.st_size
    sums = directory / 'SHA256SUMS'
    need(sums.stat().st_size <= 4096, 'Oversized checksum manifest')
    raw = sums.read_bytes()
    names = []
    for row in raw.decode('ascii').splitlines():
        match = re.fullmatch(r'[0-9a-f]{64}  (proof_indexer\.dump|globals\.sql)', row)
        need(match is not None, 'Invalid checksum manifest')
        names.append(match.group(1))
    need(sorted(names) == ['globals.sql', 'proof_indexer.dump'],
         'Checksum manifest closure differs')
    return total, hashlib.sha256(raw).hexdigest()


def unit_state(unit, *properties):
    arguments = ['systemctl', 'show', unit]
    for name in properties:
        arguments += ['-p', name]
    done = subprocess.run(arguments, capture_output=True, text=True, timeout=5, check=True)
    return dict(line.split('=', 1) for line in done.stdout.splitlines() if '=' in line)


def catalog_readable(dump):
    subprocess.run([PG_RESTORE, '--list', str(dump)], stdout=subprocess.DEVNULL,
                   stderr=subprocess.DEVNULL, timeout=5, check=True)


def postgres_uid():
    return pwd.getpwnam('postgres').pw_uid


def now():
    return datetime.datetime.now(datetime.timezone.utc)


def pinned_backup_state():
    """Every October 24 backup check, with exactly one named pin allowed."""
    try:
        safe_bytes(POLICY_PATH, POLICY_SHA256)
        safe_bytes(PIN_FILE, hashlib.sha256((PIN_NAME + '\n').encode()).hexdigest(), maximum=4096)
        need(stat.S_IMODE(pathlib.Path(PIN_FILE).stat().st_mode) == 0o644, 'Pin policy mode differs')
        safe_bytes(TOOL_PATH, TOOL_SHA256)
        root = pathlib.Path(BACKUP_ROOT)
        root_info = root.lstat()
        owner = postgres_uid()
        need(root.resolve() == root and not root.is_symlink() and
             stat.S_ISDIR(root_info.st_mode) and root_info.st_uid == owner and
             not root_info.st_mode & 0o7022, 'Unsafe logical backup root')
        timer = unit_state('proofofwork-postgres-logical-backup.timer', 'ActiveState', 'UnitFileState')
        need(timer.get('ActiveState') == 'active' and timer.get('UnitFileState') == 'enabled',
             'Daily logical backup timer is not enabled and active')
        running = unit_state('proofofwork-postgres-logical-backup.service',
                             'ActiveState').get('ActiveState') == 'activating'
        routine, partials, pinned = [], [], None
        for entry in root.iterdir():
            if entry.name == PIN_NAME:
                pinned = entry
            elif SET_NAME.match(entry.name):
                routine.append(entry)
            elif PARTIAL_NAME.match(entry.name):
                partials.append(entry.name)
            elif running and SCRATCH_NAME.match(entry.name):
                need(entry.is_file() and not entry.is_symlink(), 'Unsafe backup inventory scratch')
            elif entry.name != LOCK_NAME:
                raise ValueError('Unexpected logical backup root member')
        need(pinned is not None, 'Pinned backup is missing')
        routine.sort(key=lambda entry: entry.name)
        need(len(routine) == 1 or (running and len(routine) == 2),
             'Expected one routine backup beside the pin outside active publication')
        need(not partials or (running and len(partials) == 1), 'Incomplete backup requires review')
        pinned_bytes, pinned_sums = backup_members(pinned, owner, root_info.st_dev)
        need(pinned_sums == PIN_SUMS_SHA256, 'Pinned backup checksum manifest differs')
        newest = routine[-1]
        need(newest.name > PIN_NAME, 'Routine backup is older than the pin')
        total, _ = backup_members(newest, owner, root_info.st_dev)
        created = datetime.datetime.strptime(
            newest.name, 'proof_indexer-%Y%m%dT%H%M%SZ.dumpset').replace(tzinfo=datetime.timezone.utc)
        age = (now() - created).total_seconds()
        need(-300 <= age <= 48 * 3600, 'Latest completed backup is stale or future-dated')
        catalog_readable(newest / 'proof_indexer.dump')
        catalog_readable(pinned / 'proof_indexer.dump')
        return {'ok': True, 'policy': POLICY_NAME, 'basePolicySha256': POLICY_SHA256,
                'ownerDecisionDate': '2026-12-06', 'fixedBackupPins': [PIN_NAME],
                'pinnedBackup': str(pinned), 'pinnedBackupBytes': pinned_bytes,
                'pinnedBackupChecksumManifestSha256': pinned_sums,
                'routineBackupCount': len(routine), 'latestBackup': str(newest),
                'latestBackupBytes': total, 'dailyBackupTimerEnabled': True,
                'backupPublicationInProgress': running, 'restoreCatalogsReadable': True,
                'memberMetadataAndManifestVerified': True,
                'fullDumpHashesCheckedByThisHealthRun': False,
                'pinnedBackupFullRestoreClaimedByThisHealthRun': False,
                'latestScheduledBackupFullRestoreClaimed': False}
    except (OSError, ValueError, KeyError, TypeError, UnicodeError, subprocess.SubprocessError) as error:
        return {'ok': False, 'policy': POLICY_NAME, 'reason': str(error),
                'errorClass': type(error).__name__,
                'latestScheduledBackupFullRestoreClaimed': False}


def amend(result, state):
    """Replace only the exact pin-file failure; pass every other result through."""
    need(isinstance(result, dict) and result.get('role') == 'node' and
         isinstance(result.get('ok'), bool), 'Predecessor result schema changed')
    issues = result.get('issues')
    need(isinstance(issues, list) and all(isinstance(x, str) for x in issues) and
         len(issues) == len(set(issues)) and result['ok'] is (not issues), 'Malformed predecessor issues')
    if result.get('logicalBackupRetention') != EXPECTED_FAILURE:
        return result
    need(ISSUE in issues, 'Predecessor backup failure is not reported as an issue')
    out = dict(result)
    out['logicalBackupRetention'] = state() if callable(state) else state
    need(isinstance(out['logicalBackupRetention'].get('ok'), bool), 'Malformed successor state')
    if out['logicalBackupRetention']['ok']:
        out['issues'] = [x for x in issues if x != ISSUE]
    out['ok'] = not out['issues']
    return out


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--role', required=True, choices=['node'])
    parser.parse_args()
    try:
        need(os.geteuid() == OWNER_UID and sys.flags.isolated, 'Isolated root required')
        previous = safe_bytes(PREVIOUS_PATH, PREVIOUS_SHA256)
        namespace = {'__name__': 'retained_retention_monitor', '__file__': PREVIOUS_PATH}
        exec(compile(previous, PREVIOUS_PATH, 'exec'), namespace)
        output = io.StringIO()
        with contextlib.redirect_stdout(output):
            code = namespace['main']()
        result = json.loads(output.getvalue(), object_pairs_hook=no_duplicates)
        need(code == (0 if result.get('ok') else 1), 'Predecessor exit mismatch')
        result = amend(result, pinned_backup_state)
        need(safe_bytes(PREVIOUS_PATH, PREVIOUS_SHA256) == previous, 'Predecessor changed during check')
        print(json.dumps(result))
        return 0 if result['ok'] else 1
    except Exception as error:
        print(json.dumps({'role': 'node', 'ok': False,
                          'issues': ['pinned-backup-monitor-evidence-invalid'], 'error': str(error)}))
        return 1


if __name__ == '__main__':
    raise SystemExit(main())
