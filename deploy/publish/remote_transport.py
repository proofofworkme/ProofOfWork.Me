"""Receive an exact UI release, retain its input, and stage without old-artifact deletion.

Runs only in its dedicated root systemd cgroup after the release operator dispatches.
No publication, service/config changes, pruning, or historical path changes occur.
"""
import ctypes
import errno
import base64
import fcntl
import hashlib
import json
import os
from pathlib import Path
import re
import resource
import selectors
import signal
import stat
import subprocess
import sys
import time
import zlib

BASE = Path('/var/tmp/proofofwork-deploy')
EVIDENCE = Path('/var/backups/proofofwork-ui/transport-evidence')
ARCHIVES = Path('/var/backups/proofofwork-ui/releases')
SURFACES = 'activity boost browser code computer desktop dns growth id inception infinity jobs landing marketplace nft publish search token wallet work'.split()
PAGES_SURFACES = [*SURFACES, 'pages']
PERMISSION_SURFACES = [*PAGES_SURFACES, 'permission']
PAY_SURFACES = [*PERMISSION_SURFACES, 'pay']
LIQUIDITY_SURFACES = [*PAY_SURFACES, 'liquidity']
ENV = {'PATH': '/usr/sbin:/usr/bin:/sbin:/bin', 'LC_ALL': 'C', 'GIT_OPTIONAL_LOCKS': '0'}
EVIDENCE_RESERVE = 32*1024**2
TOTAL_LOG_CEILING = 16*1024**2
RECEIVE_TIMEOUT_SECONDS = 2700
STAGE_TIMEOUT_SECONDS = 1800
TRANSPORT_RUNTIME_SECONDS = 7800
SOURCE_LOCK_WAIT_SECONDS = 600
captured_log_bytes = 0


def identity(s):
    return (s.st_dev, s.st_ino, s.st_mode, s.st_uid, s.st_gid, s.st_nlink,
            s.st_size, s.st_mtime_ns, s.st_ctime_ns)


def acquire_transport_lock(path, descriptor, original_identity, wait_seconds=0):
    """Wait on the original lock inode before admitting any source bytes."""
    deadline = time.monotonic() + wait_seconds
    while True:
        if identity(os.fstat(descriptor)) != original_identity or identity(path.lstat()) != original_identity:
            raise ValueError('Deployment lock changed before acquisition')
        try:
            fcntl.flock(descriptor, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError as error:
            remaining = deadline - time.monotonic()
            if error.errno not in (errno.EAGAIN, errno.EWOULDBLOCK) or remaining <= 0:
                raise
            time.sleep(min(0.25, remaining))
            if time.monotonic() >= deadline:
                raise
        else:
            if identity(path.lstat()) != original_identity or identity(os.fstat(descriptor)) != original_identity:
                raise ValueError('Deployment lock changed during acquisition')
            return


def bound(path, expected, maximum=2*1024**2):
    path = Path(path); before = path.lstat()
    assert path.resolve() == path and stat.S_ISREG(before.st_mode)
    assert before.st_uid == before.st_gid == 0 and before.st_nlink == 1
    assert not before.st_mode & 0o7022 and before.st_size <= maximum
    with os.fdopen(os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NOATIME), 'rb') as source:
        assert identity(os.fstat(source.fileno())) == identity(before)
        raw = source.read(maximum + 1)
        assert identity(os.fstat(source.fileno())) == identity(before)
    assert identity(path.lstat()) == identity(before) and len(raw) == before.st_size
    assert re.fullmatch('[0-9a-f]{64}', expected) and hashlib.sha256(raw).hexdigest() == expected
    return raw


def bounded_record(path, maximum=65536):
    """Read a newly generated record only after finite identity/type admission."""
    path = Path(path); before = path.lstat()
    assert path.resolve() == path and stat.S_ISREG(before.st_mode)
    assert before.st_uid == before.st_gid == 0 and before.st_nlink == 1
    assert not before.st_mode & 0o7022 and before.st_size <= maximum
    with os.fdopen(os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NOATIME), 'rb') as source:
        assert identity(os.fstat(source.fileno())) == identity(before)
        raw = source.read(maximum + 1)
        assert identity(os.fstat(source.fileno())) == identity(before)
    assert identity(path.lstat()) == identity(before) and len(raw) == before.st_size
    return raw, hashlib.sha256(raw).hexdigest()

def directory(path, create=False):
    path = Path(path)
    if create and not os.path.lexists(path):
        path.mkdir(mode=0o700)
    s = path.lstat()
    assert path.resolve() == path and stat.S_ISDIR(s.st_mode)
    assert s.st_uid == s.st_gid == 0 and not s.st_mode & 0o7022
    assert s.st_dev == BASE.stat().st_dev
    return path


def validate_evidence_ancestors(release, *, require_release=False, mountinfo=Path('/proc/self/mountinfo')):
    """Admit the exact evidence pool before mkdir, rename or extraction."""
    assert re.fullmatch('[0-9a-f]{12}-[0-9]{8}T[0-9]{6}Z', release)
    release_root = EVIDENCE / release
    ancestors = (EVIDENCE.parent.parent, EVIDENCE.parent, EVIDENCE, release_root)
    device = BASE.stat().st_dev
    for index, path in enumerate(ancestors):
        if not os.path.lexists(path):
            assert index >= 2 and not require_release, 'Required evidence ancestor missing'
            assert path.resolve() == path
            continue
        details = path.lstat()
        assert path.resolve() == path and stat.S_ISDIR(details.st_mode)
        assert details.st_uid == details.st_gid == 0 and not details.st_mode & 0o7022
        assert details.st_dev == device, 'Evidence ancestor crosses the UI filesystem'
    details = mountinfo.lstat()
    assert stat.S_ISREG(details.st_mode) and not stat.S_ISLNK(details.st_mode)
    with mountinfo.open(encoding='utf-8') as stream:
        for line in stream:
            fields = line.split(); assert len(fields) >= 5
            mounted = Path(fields[4].replace('\\040', ' ').replace('\\011', '\t')
                           .replace('\\012', '\n').replace('\\134', '\\')).resolve()
            assert mounted not in ancestors and mounted != release_root and release_root not in mounted.parents, 'Mounted evidence ancestor or nested release path'
    return release_root


def sync(path):
    fd = os.open(path, os.O_RDONLY | os.O_NOFOLLOW)
    try:
        os.fsync(fd)
    finally:
        os.close(fd)


def durable_json(path, data):
    with path.open('x') as output:
        json.dump(data, output, indent=2); output.write('\n')
        output.flush(); os.fsync(output.fileno())
    sync(path.parent)


def rename_new(source, target):
    assert not os.path.lexists(target) and source.stat().st_dev == target.parent.stat().st_dev
    libc = ctypes.CDLL(None, use_errno=True)
    fn = libc.renameat2
    fn.argtypes = [ctypes.c_int, ctypes.c_char_p, ctypes.c_int, ctypes.c_char_p, ctypes.c_uint]
    fn.restype = ctypes.c_int
    before = (source.stat().st_dev, source.stat().st_ino)
    if fn(-100, os.fsencode(source), -100, os.fsencode(target), 1):
        raise OSError(ctypes.get_errno(), 'Non-replacing evidence rename failed')
    assert not os.path.lexists(source) and (target.stat().st_dev, target.stat().st_ino) == before
    sync(source.parent); sync(target.parent)


def archive_workspace(release, attempt):
    """Reserve only this new release's archive work in the archive budget."""
    assert re.fullmatch('[0-9a-f]{12}-[0-9]{8}T[0-9]{6}Z', release)
    assert re.fullmatch('[a-z0-9][a-z0-9-]{0,30}', attempt)
    directory(ARCHIVES)
    workspace = ARCHIVES / ('.proofofwork-ui-archive-' + release + '-' + attempt)
    # Exclusive creation refuses files, directories and dangling symlinks;
    # failed work is retained and never reused by a later attempt.
    workspace.mkdir(mode=0o700)
    directory(workspace)
    sync(ARCHIVES)
    return workspace


def input_paths(plan):
    """Only exact native receiver paths; scratch mode cannot resume old work."""
    release = plan['releaseId']
    assert re.fullmatch('[0-9a-f]{12}-[0-9]{8}T[0-9]{6}Z', release)
    storage = plan['inputStorage']
    assert storage in ('release-evidence-v1', 'deploy-scratch-v1')
    if storage == 'deploy-scratch-v1':
        assert not any(k in plan for k in ('resumeSurfaces', 'preservedStageResume', 'preservedCapacityResume'))
        parent = BASE
    else:
        parent = EVIDENCE / release
    source = parent / ('proofofwork-ui-source-' + release)
    surfaces = parent / ('proofofwork-ui-surfaces-' + release) / 'surfaces'
    assert plan['preservedSourceCheckout'] == str(source)
    assert plan['preservedSurfacesRoot'] == str(surfaces)
    return parent, source, surfaces


def admit_fresh_scratch_inputs(plan):
    assert plan['inputStorage'] == 'deploy-scratch-v1'
    parent, source, surfaces = input_paths(plan)
    directory(parent)
    # lexists also rejects dangling links and a previous failed namespace.
    assert not os.path.lexists(source), 'Scratch source namespace already occupied'
    assert not os.path.lexists(surfaces.parent), 'Scratch surface namespace already occupied'


def planned_helper(record):
    if set(record) == {'sha256', 'compressedSource'}:
        packed = base64.b64decode(record['compressedSource'], validate=True)
        inflater = zlib.decompressobj()
        raw = inflater.decompress(packed, 65537)
        assert inflater.eof and not inflater.unused_data and not inflater.unconsumed_tail
    else:
        assert set(record) == {'sha256', 'source'}
        raw = record['source'].encode()
    assert 0 < len(raw) <= 65536 and hashlib.sha256(raw).hexdigest() == record['sha256']
    return raw.decode()


def payload_fingerprint(root):
    rows = []
    for path in [root, *sorted(root.rglob('*'))]:
        s = path.lstat()
        assert path.resolve() == path and s.st_dev == root.stat().st_dev
        assert s.st_uid == s.st_gid == 0 and not s.st_mode & 0o7022
        assert stat.S_ISREG(s.st_mode) or stat.S_ISDIR(s.st_mode)
        kind = 'directory' if stat.S_ISDIR(s.st_mode) else 'file'
        sha = None
        if kind == 'file':
            assert s.st_nlink == 1
            with os.fdopen(os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NOATIME), 'rb') as source:
                assert identity(os.fstat(source.fileno())) == identity(s)
                sha = hashlib.file_digest(source, 'sha256').hexdigest()
                assert identity(os.fstat(source.fileno())) == identity(s)
            assert identity(path.lstat()) == identity(s)
        rows.append([path.relative_to(root).as_posix(), kind, stat.S_IMODE(s.st_mode),
                     s.st_uid, s.st_gid, s.st_size if kind == 'file' else 0, sha])
    return {'sha256': hashlib.sha256(json.dumps(rows, separators=(',', ':')).encode()).hexdigest(),
            'entries': len(rows), 'regularBytes': sum(row[5] for row in rows)}



def modeled_managed_archive_upper(model, plan_upper, surfaces):
    """Admit only a source-bound closed model within the absolute plan ceiling."""
    upper = model['modeledManagedArchiveUpperBoundBytes']
    closed = model['modeledManagedArchive']
    assert type(plan_upper) is int and type(upper) is int and 0 < upper <= plan_upper
    assert closed['model'] == 'closed-managed-archive-tar-gzip-v1'
    assert closed['hardDereference'] is True and closed['archiveUpperBoundBytes'] == upper
    names = closed['managedSurfaces']
    assert isinstance(names, list) and len(names) == len(set(names)) == len(surfaces) and set(names) == set(surfaces)
    assert type(closed['logicalBytes']) is int and 0 <= closed['logicalBytes'] <= upper
    assert type(closed['entries']) is int and closed['entries'] >= 1 + 2*len(surfaces)
    assert type(closed['regularFiles']) is int and len(surfaces) <= closed['regularFiles'] < closed['entries']
    return upper


def run(argv, name, *, source=None, length=0, extra=None, timeout=600, file_limit=2*1024**3):
    global captured_log_bytes
    def limits():
        resource.setrlimit(resource.RLIMIT_FSIZE, (file_limit, file_limit))
    with (out / name).open('xb') as log:
        child = subprocess.Popen(argv, env={**env, **(extra or {})}, cwd='/',
            stdin=subprocess.PIPE if source is not None else subprocess.DEVNULL,
            stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
            pass_fds=(lock_fd,), start_new_session=True, preexec_fn=limits)
        # Poll also supports regular-file fixture inputs. The live source and
        # child pipes must never block outside the same finite deadline.
        selector = selectors.PollSelector()
        deadline = time.monotonic() + timeout; count = 0
        source_fd = None; source_blocking = None; pending = b''; remaining = length
        try:
            selector.register(child.stdout, selectors.EVENT_READ, 'output')
            if source is not None:
                assert type(length) is int and length > 0
                source_fd = source.fileno(); source_blocking = os.get_blocking(source_fd)
                os.set_blocking(source_fd, False); os.set_blocking(child.stdin.fileno(), False)
                selector.register(source_fd, selectors.EVENT_READ, 'source')
            while selector.get_map():
                left = deadline - time.monotonic()
                assert left > 0, 'Child deadline exceeded'
                for key, _ in selector.select(timeout=min(0.5, left)):
                    if key.data == 'source':
                        try: data = os.read(source_fd, min(65536, remaining) if remaining else 1)
                        except BlockingIOError: continue
                        if not remaining:
                            assert data == b'', 'Extra transport bytes'
                            selector.unregister(source_fd); continue
                        assert data, 'Truncated input'
                        pending = data; remaining -= len(data)
                        selector.unregister(source_fd)
                        selector.register(child.stdin, selectors.EVENT_WRITE, 'input')
                    elif key.data == 'input':
                        try: written = os.write(child.stdin.fileno(), pending)
                        except BlockingIOError: continue
                        assert written > 0, 'Child input write failed'
                        pending = pending[written:]
                        if not pending:
                            selector.unregister(child.stdin)
                            if not remaining: child.stdin.close()
                            # After the last byte, require upstream EOF under
                            # this deadline too, rather than block after run().
                            selector.register(source_fd, selectors.EVENT_READ, 'source')
                    else:
                        data = os.read(key.fileobj.fileno(), 65536)
                        if not data:
                            selector.unregister(key.fileobj); continue
                        count += len(data); captured_log_bytes += len(data)
                        assert count <= 4*1024**2 and captured_log_bytes <= TOTAL_LOG_CEILING, 'Child log bound exceeded'
                        log.write(data)
            assert time.monotonic() < deadline, 'Child deadline exceeded'
            assert child.wait(timeout=max(0.001, deadline-time.monotonic())) == 0, name
        finally:
            if child.poll() is None:
                os.killpg(child.pid, signal.SIGKILL); child.wait(timeout=15)
            if child.stdin and not child.stdin.closed: child.stdin.close()
            if source_blocking is not None: os.set_blocking(source_fd, source_blocking)
            selector.close(); child.stdout.close()
            log.flush(); os.fsync(log.fileno())


def capacity(command, path, amount, phase, inodes=10000):
    name = phase + '-' + command + '.json'
    run(['/usr/bin/python3', '-I', '-B', helpers['capacity']['path'], command,
         '--path', str(path), '--additional-bytes', str(amount),
         '--additional-inodes', str(inodes), '--phase', 'recovery-' + phase], name, timeout=90)
    return json.loads((out / name).read_bytes())


def validate_resume(plan):
    """Recognize one exact failed admission; no broad retry or namespace reuse."""
    resume = plan['resumeSurfaces']; release = plan['releaseId']
    failed_root = BASE / ('recovery-transport-' + release + '-surfaces-stage')
    assert resume['failedEvidence'] == str(failed_root)
    directory(failed_root)
    original = json.loads(bound(resume['failedPlanPath'], resume['failedPlanSha256'], 65536))
    assert resume['failedPlanPath'] == str(BASE / ('recovery-plan-' + release + '-' + original['publicationAttempt'] + '.json'))
    assert original['publicationAttempt'] != plan['publicationAttempt']
    for key in ('releaseId', 'commit', 'tree', 'source', 'surfaces', 'oldLiveManifestSha256', 'oldFullRootTreeSha256', 'retainedRoots'):
        assert original[key] == plan[key]
    expected = {'intent.json', 'receive-admission.log', 'receiver.log', 'stage-model.json', 'stage-check-scratch.json'}
    assert set(resume['failedRecords']) == expected
    records = {}
    for name, pin in resume['failedRecords'].items():
        raw = bound(failed_root / name, pin['sha256'], 65536)
        assert len(raw) == pin['bytes']; records[name] = raw
    assert not os.path.lexists(failed_root / 'stager.log') and not os.path.lexists(failed_root / 'receipt.json')
    intent = json.loads(records['intent.json'])
    assert intent['planSha256'] == resume['failedPlanSha256'] and intent['phase'] == 'surfaces-stage'
    failure = records['stage-check-scratch.json'].decode()
    prefix = 'UI deployment scratch review required '
    assert failure.startswith(prefix)
    admission = json.loads(failure[len(prefix):])
    assert admission['maximumBytes'] == 5*1024**3 and admission['cleanupApproved'] is False
    assert admission['phase'] == 'recovery-stage' and admission['path'] == str(BASE)
    assert admission['allocatedBytes'] + admission['additionalBytes'] > admission['maximumBytes']
    receipt_path = BASE / ('audit5-stream-surfaces-' + release + '.json')
    assert resume['receiverReceiptPath'] == str(receipt_path)
    receipt = json.loads(bound(receipt_path, resume['receiverReceiptSha256'], 65536))
    assert json.loads(records['receiver.log']) == receipt
    return receipt


def validate_preserved_stage(plan):
    """Recognize only an already preserved input and exact full-copy refusal."""
    resume = plan['preservedStageResume']; release = plan['releaseId']
    original = json.loads(bound(resume['failedPlanPath'], resume['failedPlanSha256'], 65536))
    assert resume['failedPlanPath'] == str(BASE / ('recovery-plan-' + release + '-' + original['publicationAttempt'] + '.json'))
    assert original['publicationAttempt'] != plan['publicationAttempt']
    assert original['inputStorage'] == 'release-evidence-v1'
    assert 'preservedStageResume' not in original
    initial = 'resumeSurfaces' not in original
    if initial: assert original['publicationAttempt'] == 'initial'
    else: assert original['resumeSurfaces']
    failed_phase = 'surfaces-stage' if initial else 'surfaces-stage-resume'
    for key in ('releaseId', 'commit', 'tree', 'source', 'surfaces', 'surfacesPayloadFingerprint',
                'preservedSurfacesRoot', 'preservedSourceCheckout', 'oldLiveManifestSha256', 'oldFullRootTreeSha256', 'retainedRoots'):
        assert original[key] == plan[key]
    failed = BASE / ('recovery-transport-' + release + '-' + failed_phase + '-' + original['publicationAttempt'])
    assert resume['failedEvidence'] == str(failed); directory(failed)
    names = {'intent.json', 'input-evidence-check.json', 'stage-model.json', 'stage-check-scratch.json', 'stage-check.json', 'stager.log'}
    if initial: names |= {'receive-admission.log', 'receiver.log'}
    assert set(resume['failedRecords']) == names
    records = {}
    for name, pin in resume['failedRecords'].items():
        raw = bound(failed / name, pin['sha256'], 65536)
        assert len(raw) == pin['bytes']; records[name] = raw
    assert {path.name for path in failed.iterdir()} == names
    intent = json.loads(records['intent.json'])
    assert intent['planSha256'] == resume['failedPlanSha256'] and intent['phase'] == failed_phase
    prefix = 'UI deployment scratch review required '
    refusal = records['stager.log'].decode(); assert refusal.startswith(prefix)
    refusal = json.loads(refusal[len(prefix):])
    assert refusal == resume['fullCopyRefusal']
    assert refusal['phase'] == 'stage-private-root' and refusal['path'] == str(BASE)
    assert refusal['maximumBytes'] == 5*1024**3 and refusal['cleanupApproved'] is False
    assert refusal['allocatedBytes'] + refusal['additionalBytes'] > refusal['maximumBytes']
    assert json.loads(records['stage-check-scratch.json'])['status'] == 'sufficient'
    assert json.loads(records['stage-check.json'])['status'] == 'sufficient'
    assert json.loads(records['stage-model.json'])['inputStabilityVerified'] is True
    assert resume['candidateStorage'] == 'release-evidence-v1'
    private = EVIDENCE / release / ('.proofofwork-ui-stage-' + release + '.' + plan['publicationAttempt'])
    assert resume['privateCandidateParent'] == str(private) and not os.path.lexists(private)
    validate_evidence_ancestors(release, require_release=True)
    incoming_path = EVIDENCE / release / 'incoming-receipt.json'
    assert resume['incomingReceiptPath'] == str(incoming_path)
    raw = bound(incoming_path, resume['incomingReceiptSha256'], 65536)
    assert len(raw) == resume['incomingReceiptBytes']
    incoming = json.loads(raw)
    assert incoming['format'] == 'proof-of-work-ui-incoming-evidence-v1'
    assert incoming['releaseId'] == release and incoming['commit'] == plan['commit'] and incoming['tree'] == plan['tree']
    assert incoming['planSha256'] == resume['failedPlanSha256']
    assert incoming['payloadFingerprint'] == plan['surfacesPayloadFingerprint']
    assert incoming['preservedPath'] == str(Path(plan['preservedSurfacesRoot']).parent)
    assert incoming['movePreservedInodes'] is True and incoming['historicalDeletion'] is False
    if initial:
        receiver_path = BASE / ('audit5-stream-surfaces-' + release + '.json')
        assert resume['receiverReceiptPath'] == str(receiver_path)
        receiver = json.loads(bound(receiver_path, resume['receiverReceiptSha256'], 65536))
        assert receiver == json.loads(records['receiver.log']) == incoming['receiverReceipt']
        assert receiver['status'] == 'verified' and receiver['kind'] == 'surfaces'
        assert receiver['releaseId'] == release
        assert receiver['archiveSha256'] == plan['surfaces']['sha256']
        assert receiver['compressedBytes'] == plan['surfaces']['compressedBytes']
        assert receiver['entries'] == plan['surfacesPayloadFingerprint']['entries']
        assert receiver['logicalBytes'] == plan['surfacesPayloadFingerprint']['regularBytes']
        assert receiver['extractedRoot'] == str(BASE / ('proofofwork-ui-surfaces-' + release))
    else:
        assert incoming['receiverReceipt'] == validate_resume(original)
    assert not os.path.lexists(BASE / ('proofofwork-ui-surfaces-' + release))
    assert not list((EVIDENCE / release).glob('.proofofwork-ui-stage-*'))
    return incoming

def outer_capacity_refusal(records, plan):
    """Recognize only a sufficient scratch guard followed by root-space refusal."""
    model = records['stage-model.json']; scratch = records['stage-check-scratch.json']
    assert model['inputStabilityVerified'] is True
    assert model['installedStagerSha256'] == plan['installedStagerSha256']
    closed = model['modeledManagedArchive']
    assert closed['model'] == 'closed-managed-archive-tar-gzip-v1' and closed['hardDereference'] is True
    assert closed['archiveUpperBoundBytes'] == model['modeledManagedArchiveUpperBoundBytes']
    assert 0 < closed['archiveUpperBoundBytes'] <= plan['stageArchiveUpperBoundBytes']
    assert len(closed['managedSurfaces']) == len(set(closed['managedSurfaces'])) == 22
    assert set(closed['managedSurfaces']) == set(plan['managedSurfaces'])
    assert scratch['status'] == 'sufficient' and scratch['phase'] == 'recovery-stage'
    assert scratch['path'] == '/var/tmp/proofofwork-deploy' and scratch['cleanupApproved'] is False
    assert scratch['maximumBytes'] == 5*1024**3
    assert scratch['additionalBytes'] == model['peakAdditionalBytes'] + 32*1024**2
    assert scratch['allocatedBytes'] + scratch['additionalBytes'] <= scratch['maximumBytes']
    prefix = 'UI capacity refused '; raw = records['stage-check.json']
    assert isinstance(raw, str) and raw.startswith(prefix)
    refusal = json.loads(raw[len(prefix):])
    assert set(refusal) == {'availableBytes', 'availableInodes', 'path', 'phase', 'requiredBytes', 'requiredInodes'}
    assert all(type(refusal[key]) is int and refusal[key] >= 0 for key in
               ('availableBytes', 'availableInodes', 'requiredBytes', 'requiredInodes'))
    assert refusal['path'] == '/' and refusal['phase'] == 'recovery-stage'
    assert refusal['availableBytes'] < refusal['requiredBytes']
    assert refusal['availableInodes'] >= refusal['requiredInodes'] == 10128
    assert refusal['requiredBytes'] == 10*1024**3 + 64*1024**2 + scratch['additionalBytes'] + closed['archiveUpperBoundBytes']
    return refusal


def unused_capacity_namespaces(plan):
    """Check every future namespace before creating this attempt's evidence."""
    release = plan['releaseId']; attempt = plan['publicationAttempt']
    archive = ARCHIVES / ('proofofwork-ui-release-' + release + '.tgz')
    pool = EVIDENCE / release
    for path in (BASE / ('proofofwork-www-stage-' + release), Path(plan['preservedSourceCheckout']),
                 BASE / ('proofofwork-ui-surfaces-' + release), archive,
                 Path(str(archive) + '.sha256'), Path(str(archive) + '.provenance'),
                 BASE / ('recovery-transport-' + release + '-preserved-capacity-resume-' + attempt),
                 BASE / ('recovery-transport-' + release + '-source-' + attempt),
                 BASE / ('recovery-publish-' + release + '-' + attempt),
                 pool / 'archive-base', pool / (archive.name + '.incoming'), pool / 'archive.sha256.incoming',
                 pool / ('audit5-stream-source-' + release + '.json'), pool / ('.audit5-stream-source-' + release)):
        assert not os.path.lexists(path), 'Capacity resume namespace occupied: ' + str(path)
    assert not list((EVIDENCE / release).glob('.proofofwork-ui-stage-*'))
    assert not list(BASE.glob('.proofofwork-ui-stage-' + release + '.*'))
    for unit in ('proofofwork-recovery-ui-transport-' + release + '-source-' + attempt + '.service',
                 'proofofwork-recovery-release-' + release + '-ui-' + attempt + '.service'):
        fields = dict(line.split('=', 1) for line in subprocess.check_output([
            '/usr/bin/systemctl', 'show', unit, '-p', 'LoadState', '-p', 'ActiveState', '-p', 'MainPID'],
            env=ENV, text=True, timeout=10).splitlines())
        assert fields == {'LoadState': 'not-found', 'ActiveState': 'inactive', 'MainPID': '0'}, 'Capacity resume unit occupied'


def validate_capacity_resume(plan):
    """Verify one preserved-input outer refusal under the continuous parent lock."""
    resume = plan['preservedCapacityResume']; release = plan['releaseId']
    assert set(resume) == {'failedPlanPath', 'failedPlanSha256', 'failedEvidence', 'failedRecords', 'failedUnit',
        'receiverReceiptPath', 'receiverReceiptSha256', 'incomingReceiptPath', 'incomingReceiptSha256',
        'incomingReceiptBytes', 'filesystemRefusal'}
    assert not any(key in plan for key in ('resumeSurfaces', 'preservedStageResume'))
    original = json.loads(bound(resume['failedPlanPath'], resume['failedPlanSha256'], 65536))
    assert resume['failedPlanPath'] == str(BASE / ('recovery-plan-' + release + '-initial.json'))
    assert original['publicationAttempt'] == 'initial' and plan['publicationAttempt'] != 'initial'
    assert original['releaseFormat'] == plan['releaseFormat'] == 'proofofwork-ui-release-v5'
    assert original['inputStorage'] == plan['inputStorage'] == 'release-evidence-v1'
    assert not any(key in original for key in ('resumeSurfaces', 'preservedStageResume', 'preservedCapacityResume'))
    for key in ('releaseId', 'commit', 'tree', 'source', 'surfaces', 'surfacesPayloadFingerprint',
                'preservedSurfacesRoot', 'preservedSourceCheckout', 'oldLiveManifestSha256', 'oldFullRootTreeSha256',
                'retainedRoots', 'managedSurfaces', 'admissions', 'sourceAllocatedBytes', 'stageArchiveUpperBoundBytes',
                'publicationHelpers', 'helperSha256', 'installedStagerSha256', 'phaseCapacity'):
        assert original[key] == plan[key]
    failed = BASE / ('recovery-transport-' + release + '-surfaces-stage-initial')
    assert resume['failedEvidence'] == str(failed); directory(failed)
    names = {'intent.json', 'receive-admission.log', 'receiver.log', 'input-evidence-check.json',
             'stage-model.json', 'stage-check-scratch.json', 'stage-check.json'}
    assert set(resume['failedRecords']) == names and {path.name for path in failed.iterdir()} == names
    records = {}
    for name, pin in resume['failedRecords'].items():
        raw = bound(failed / name, pin['sha256'], 65536)
        assert len(raw) == pin['bytes']
        records[name] = raw.decode() if name == 'stage-check.json' else json.loads(raw)
    intent = records['intent.json']
    assert intent['planSha256'] == resume['failedPlanSha256'] and intent['phase'] == 'surfaces-stage'
    assert intent['releaseId'] == release and intent['commit'] == plan['commit'] and intent['tree'] == plan['tree']
    assert intent['historicalDeletion'] is False and intent['retentionDeferred'] is True
    assert outer_capacity_refusal(records, original) == resume['filesystemRefusal']
    unit = resume['failedUnit']
    assert set(unit) == {'name', 'LoadState', 'ActiveState', 'SubState', 'MainPID', 'InvocationID', 'Result'}
    assert unit['name'] == 'proofofwork-recovery-ui-transport-' + release + '-surfaces-stage-initial.service'
    assert unit['LoadState'] == 'loaded' and unit['ActiveState'] == unit['SubState'] == 'failed'
    assert unit['MainPID'] == '0' and unit['Result'] == 'exit-code' and re.fullmatch('[0-9a-f]{32}', unit['InvocationID'])
    fields = dict(line.split('=', 1) for line in subprocess.check_output([
        '/usr/bin/systemctl', 'show', unit['name'], '-p', 'LoadState', '-p', 'ActiveState', '-p', 'SubState',
        '-p', 'MainPID', '-p', 'InvocationID', '-p', 'Result'], env=ENV, text=True, timeout=10).splitlines())
    assert fields == {key: value for key, value in unit.items() if key != 'name'}, 'Original failed unit changed'
    receiver_path = BASE / ('audit5-stream-surfaces-' + release + '.json')
    assert resume['receiverReceiptPath'] == str(receiver_path)
    receiver = json.loads(bound(receiver_path, resume['receiverReceiptSha256'], 65536))
    assert receiver == records['receiver.log'] and receiver['status'] == 'verified' and receiver['kind'] == 'surfaces'
    assert receiver['releaseId'] == release and receiver['archiveSha256'] == plan['surfaces']['sha256']
    assert receiver['compressedBytes'] == plan['surfaces']['compressedBytes']
    assert receiver['entries'] == plan['surfacesPayloadFingerprint']['entries'] and receiver['logicalBytes'] == plan['surfacesPayloadFingerprint']['regularBytes']
    assert receiver['extractedRoot'] == str(BASE / ('proofofwork-ui-surfaces-' + release))
    validate_evidence_ancestors(release, require_release=True)
    incoming_path = EVIDENCE / release / 'incoming-receipt.json'
    assert resume['incomingReceiptPath'] == str(incoming_path)
    raw = bound(incoming_path, resume['incomingReceiptSha256'], 65536); assert len(raw) == resume['incomingReceiptBytes']
    incoming = json.loads(raw)
    assert incoming['format'] == 'proof-of-work-ui-incoming-evidence-v1'
    assert incoming['releaseId'] == release and incoming['commit'] == plan['commit'] and incoming['tree'] == plan['tree']
    assert incoming['planSha256'] == resume['failedPlanSha256'] and incoming['receiverReceipt'] == receiver
    assert incoming['payloadFingerprint'] == plan['surfacesPayloadFingerprint']
    assert incoming['preservedPath'] == str(Path(plan['preservedSurfacesRoot']).parent)
    assert incoming['movePreservedInodes'] is True and incoming['historicalDeletion'] is False
    unused_capacity_namespaces(plan)
    directory(incoming['preservedPath'])
    assert payload_fingerprint(Path(incoming['preservedPath'])) == plan['surfacesPayloadFingerprint']
    return incoming


def source_receiver_code(receiver_path, receiver_sha, evidence_root):
    """Invoke the unmodified pinned receiver function in its exact release pool."""
    receiver = bound(receiver_path, receiver_sha)
    return "__name__ = '_pinned_preserved_source_receiver'\n" + receiver.decode() + "\n" + (
        "assert os.geteuid() == os.getegid() == 0\n"
        "mode, release, length, expected, parent = sys.argv[1:]\n"
        "assert mode == 'source' and RELEASE.fullmatch(release)\n"
        "assert parent == '/var/backups/proofofwork-ui/transport-evidence/' + release\n"
        "print(json.dumps(receive(mode, release, int(length), expected, sys.stdin.buffer, Path(parent), "
        "Path('/run/proofofwork-ui/deploy.lock'))))\n")


assert sys.flags.isolated and os.geteuid() == os.getegid() == 0
os.umask(0o077); resource.setrlimit(resource.RLIMIT_CORE, (0, 0))
plan_path, plan_sha, phase, *options = sys.argv[1:]
if options not in ([], ['--source-ready']):
    raise ValueError('Unknown release transport option')
source_ready = bool(options)
assert phase in ('surfaces-stage', 'surfaces-stage-resume', 'preserved-stage-resume', 'preserved-capacity-resume', 'source')
p = json.loads(bound(plan_path, plan_sha, 65536)); release = p['releaseId']
release_format = p.get('releaseFormat', 'proofofwork-ui-release-v3')
if source_ready and (sys.flags.optimize or not sys.dont_write_bytecode or phase != 'source'
        or release_format != 'proofofwork-ui-release-v6' or 'amoDirectStage' not in p):
    raise ValueError('Source readiness requires an isolated direct AMO source receiver')
assert release_format in ('proofofwork-ui-release-v3', 'proofofwork-ui-release-v4', 'proofofwork-ui-release-v5', 'proofofwork-ui-release-v6', 'proofofwork-ui-release-v7')
if 'managedSurfaces' in p:
    expected_surfaces = LIQUIDITY_SURFACES if release_format == 'proofofwork-ui-release-v7' else PAY_SURFACES if release_format == 'proofofwork-ui-release-v6' else PERMISSION_SURFACES if release_format == 'proofofwork-ui-release-v5' else PAGES_SURFACES if release_format == 'proofofwork-ui-release-v4' else SURFACES
    assert set(p['managedSurfaces']) == set(expected_surfaces) and len(p['managedSurfaces']) == len(expected_surfaces)
if release_format == 'proofofwork-ui-release-v7':
    assert set(p['managedSurfaces']) == set(LIQUIDITY_SURFACES) and len(p['managedSurfaces']) == 24
    SURFACES = LIQUIDITY_SURFACES
elif release_format == 'proofofwork-ui-release-v6':
    assert set(p['managedSurfaces']) == set(PAY_SURFACES) and len(p['managedSurfaces']) == 23
    SURFACES = PAY_SURFACES
elif release_format == 'proofofwork-ui-release-v5':
    assert set(p['managedSurfaces']) == set(PERMISSION_SURFACES) and len(p['managedSurfaces']) == 22
    SURFACES = PERMISSION_SURFACES
elif release_format == 'proofofwork-ui-release-v4':
    assert set(p['managedSurfaces']) == set(PAGES_SURFACES) and len(p['managedSurfaces']) == 21
    SURFACES = PAGES_SURFACES
assert re.fullmatch('[0-9a-f]{12}-[0-9]{8}T[0-9]{6}Z', release)
assert release.startswith(p['commit'][:12] + '-')
assert p['frontendOnly'] is True and p['retentionDeferred'] is True
evidence_root = EVIDENCE / release
input_parent, source_checkout, surfaces_root = input_paths(p)
scratch_inputs = p['inputStorage'] == 'deploy-scratch-v1'
assert not scratch_inputs or phase in ('surfaces-stage', 'source')
assert re.fullmatch('[a-z0-9][a-z0-9-]{0,30}', p['publicationAttempt'])
assert plan_path == str(BASE / ('recovery-plan-' + release + '-' + p['publicationAttempt'] + '.json'))
unit = 'proofofwork-recovery-ui-transport-' + release + '-' + phase + '-' + p['publicationAttempt'] + '.service'
fields = dict(line.split('=', 1) for line in subprocess.check_output([
    '/usr/bin/systemctl', 'show', unit, '-p', 'ActiveState', '-p', 'MainPID',
    '-p', 'KillMode', '-p', 'RuntimeMaxUSec', '-p', 'ControlGroup'], env=ENV, text=True, timeout=10).splitlines())
assert fields['ActiveState'] == 'active' and fields['MainPID'] == str(os.getpid())
expected_runtime = f'{TRANSPORT_RUNTIME_SECONDS // 3600}h {TRANSPORT_RUNTIME_SECONDS % 3600 // 60}min'
assert fields['KillMode'] == 'control-group' and fields['RuntimeMaxUSec'] == expected_runtime
assert fields['ControlGroup'].endswith('/' + unit)
assert any(line.endswith(':' + fields['ControlGroup']) for line in Path('/proc/self/cgroup').read_text().splitlines())
lock = Path('/run/proofofwork-ui/deploy.lock'); before = lock.lstat()
assert lock.resolve() == lock and stat.S_ISREG(before.st_mode)
assert before.st_uid == before.st_gid == 0 and before.st_nlink == 1 and not before.st_mode & 0o7022
lock_fd = os.open(lock, os.O_RDONLY | os.O_NOFOLLOW)
assert identity(os.fstat(lock_fd)) == identity(before) and identity(lock.lstat()) == identity(before)
if source_ready:
    acquire_transport_lock(lock, lock_fd, identity(before), SOURCE_LOCK_WAIT_SECONDS)
else:
    fcntl.flock(lock_fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
installed_admission(*plan_gate(p), lock_fd)
env = {**ENV, 'POW_UI_DEPLOY_LOCK_FD': str(lock_fd)}
directory(BASE); directory(ARCHIVES)
if scratch_inputs and phase == 'surfaces-stage':
    # Refuse occupied namespaces (including dangling links) before receiving
    # any payload. Existing releases and failed attempts are never overwritten.
    admit_fresh_scratch_inputs(p)
helpers = p['publicationHelpers']
phase_capacity_source = planned_helper(p['phaseCapacity'])
private_staging = 'inputCompactor' in p
direct = 'amoDirectStage' in p
request = p.get('closedArchive', {}).get('request', {})
if (direct != ('amoDirectStage' in request) or direct != ('amoDirectScope' in request)
        or direct != ('amoDirectCapacity' in p.get('closedArchive', {})) or (direct and not private_staging)):
    raise ValueError('Incomplete AMO direct-stage transport context')
if private_staging:
    assert scratch_inputs
    assert phase in ('surfaces-stage', 'source') and not any(k in p for k in ('resumeSurfaces','preservedStageResume','preservedCapacityResume'))
    private_limits = p['closedArchive']['privateStaging']
    assert p['inputCompactor']['sha256'] == p['closedArchive']['request']['inputCompactorSha256'] == p['wrapperSourceSha256']['input_compaction.py']
    compactor = {'__name__': '_release_input_compaction'}
    exec(compile(planned_helper(p['inputCompactor']), 'input_compaction.py', 'exec'), compactor)

    def compact_receipt(private_root, *, check_only, journal_sha256=None):
        value = compactor['compact'](private_root, p['surfacesPayloadFingerprint'], check_only=check_only, journal_sha256=journal_sha256)
        value.pop('aliasesCreated')
        assert value['chargedBytes'] + value['originalTimes']['bytes'] <= private_limits['compactInputUpperBytes']
        return value

    def completed_private_stage():
        stager = verifier['locked_installed_stager'](helpers['stager']['sha256'], lock_fd)
        return verifier['private_stage_receipt'](stage, stager, private_limits['finalCandidateUpperBytes'])

    verifier = {'__name__': '_private_stage_verifier'}
    exec(compile(phase_capacity_source, 'phase_capacity.py', 'exec'), verifier)
    if direct:
        direct_stager = verifier['locked_installed_stager'](helpers['stager']['sha256'], lock_fd)
        grant = direct_stager.verify_active(p['amoDirectStage'])
        direct_stager.require_direct_approval(grant, direct_stager.direct_plan_fields(p))
for record in helpers.values(): bound(record['path'], record['sha256'])
tools = BASE / 'audit29-tools'
for key, filename in [('controller', 'release.py'), ('receiver', 'stream-ui-bundle.py'),
                      ('phase-capacity', 'ui-capacity.py')]:
    bound(tools / filename, p['helperSha256'][key])
namespace = {'__name__': '_recovery_transport_live_binding'}
exec(compile(bound(helpers['retained']['path'], helpers['retained']['sha256']),
             helpers['retained']['path'], 'exec'), namespace)
live = namespace['fingerprint'](Path('/var/www'))
assert live['manifestSha256'] == p['oldLiveManifestSha256'] and live['treeSha256'] == p['oldFullRootTreeSha256']
retained = sorted(Path('/var/backups/proofofwork-ui/rollback-roots').glob('proofofwork-www-pre-*'))
assert [str(path) for path in retained] == [record['root'] for record in p['retainedRoots']]
for path, record in zip(retained, p['retainedRoots']):
    value = namespace['fingerprint'](path)
    assert value['manifestSha256'] == record['manifestSha256'] and value['treeSha256'] == record['treeSha256']
if direct and phase == 'source':
    fresh = verifier['recheck_closed_input'](request, helpers, live, lock_fd)
    if fresh != p['closedArchive'] or namespace['fingerprint'](Path('/var/www')) != live:
        raise ValueError('Direct-stage evidence changed before source transfer')
if phase == 'surfaces-stage':
    lifecycle = p['retentionLifecycle']
    assert lifecycle['config']['path'] == '/etc/proofofwork-retention/ui-lifecycle.json'
    assert lifecycle['state']['path'] == '/var/lib/proofofwork-ui-retention/state.json'
    for key in ('config', 'controller', 'state'):
        bound(lifecycle[key]['path'], lifecycle[key]['sha256'])
    # Re-measure under this continuously held lock before the receiver reads
    # its first byte. A successful old preflight is never a space reservation.
    sequence_source = p['sequenceCapacity']['source'].encode()
    assert len(sequence_source) <= 16384
    assert hashlib.sha256(sequence_source).hexdigest() == p['sequenceCapacity']['sha256']
    assert p['wrapperSourceSha256']['sequence_capacity.py'] == p['sequenceCapacity']['sha256']
    sequence_ns = {'__name__': '_transport_whole_sequence'}
    exec(compile(sequence_source, 'sequence_capacity.py', 'exec'), sequence_ns)
    native_ns = {'__name__': '_transport_native_capacity'}
    exec(compile(bound(helpers['capacity']['path'], helpers['capacity']['sha256']),
                 helpers['capacity']['path'], 'exec'), native_ns)
    import types
    fresh_census = sequence_ns['capture'](types.SimpleNamespace(**native_ns))
    if 'closedArchive' in p:
        phase_ns = {'__name__': '_closed_release_readmission'}
        exec(compile(phase_capacity_source, 'phase_capacity.py', 'exec'), phase_ns)
        fresh = phase_ns['recheck_closed_input'](p['closedArchive']['request'], helpers, live, lock_fd)
        assert fresh == p['closedArchive'], 'Closed archive inputs changed before transport'
        assert namespace['fingerprint'](Path('/var/www')) == live, 'Live bytes changed during closure verification'
    required = sequence_ns['requirements'](p, fresh_census)
    assert required == p['wholeSequenceAdmission']['requirements'], 'Whole-release allocation model changed'
    whole_sequence_admission = sequence_ns['admit'](required, fresh_census)
capacity_incoming = validate_capacity_resume(p) if phase == 'preserved-capacity-resume' else None
out = BASE / ('recovery-transport-' + release + '-' + phase + '-' + p['publicationAttempt'])
assert not os.path.lexists(out)
# Existing installed capacity checks run before this bounded receipt directory.
for command in ('check-scratch', 'check'):
    subprocess.run(['/usr/bin/python3', '-I', '-B', helpers['capacity']['path'], command,
        '--path', str(BASE), '--additional-bytes', str(EVIDENCE_RESERVE),
        '--additional-inodes', '32', '--phase', 'recovery-transport-evidence'],
        env=env, pass_fds=(lock_fd,), stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, timeout=90, check=True)
out.mkdir(mode=0o700); sync(BASE)
durable_json(out / 'intent.json', {'releaseId': release, 'commit': p['commit'], 'tree': p['tree'],
    'phase': phase, 'planSha256': plan_sha, 'continuousParentLock': True,
    'historicalDeletion': False, 'retentionDeferred': True})
if phase == 'surfaces-stage':
    durable_json(out / 'whole-sequence-admission.json', whole_sequence_admission)
kind = 'source' if phase == 'source' else 'surfaces'
allocation = p['admissions'][kind + '-receive']
archive = ARCHIVES / ('proofofwork-ui-release-' + release + '.tgz')
stage = BASE / ('proofofwork-www-stage-' + release)
part = p[kind]
if phase == 'source':
    if private_staging:
        earlier = BASE / ('recovery-transport-' + release + '-surfaces-stage-' + p['publicationAttempt'])
        earlier_raw, earlier_sha = bounded_record(earlier / 'receipt.json')
        earlier_stage = json.loads(earlier_raw)
        current_input = compact_receipt(surfaces_root.parent, check_only=True, journal_sha256=earlier_stage['compactInput']['originalTimes']['sha256'])
        verifier['verify_private_predecessor'](p, plan_sha, earlier_stage, current_input, completed_private_stage())
    checksum = Path(str(archive) + '.sha256').read_text().split()
    assert len(checksum) == 2 and checksum[1] == archive.name
    bound(archive, checksum[0], 2*1024**3)
    validate_evidence_ancestors(release, require_release=True)
    directory(EVIDENCE.parent); directory(EVIDENCE); directory(evidence_root)
    capacity('check-scratch', BASE, (allocation['bytes'] if scratch_inputs else 0) + EVIDENCE_RESERVE,
             'source-evidence', inodes=allocation['inodes'] if scratch_inputs else 32)
    capacity('check', input_parent, allocation['bytes'] + EVIDENCE_RESERVE, 'source-receive', inodes=allocation['inodes'])
    if scratch_inputs:
        receiver = ['/usr/bin/python3', '-I', '-B', str(tools / 'stream-ui-bundle.py'), kind, release,
                    str(part['compressedBytes']), part['sha256']]
    else:
        receiver_code = source_receiver_code(tools / 'stream-ui-bundle.py', p['helperSha256']['receiver'], evidence_root)
        receiver = ['/usr/bin/python3', '-I', '-B', '-c', receiver_code, kind, release,
                    str(part['compressedBytes']), part['sha256'], str(evidence_root)]
    if direct and source_ready:
        source_outputs = (source_checkout, input_parent / ('.audit5-stream-source-' + release),
                          input_parent / ('audit5-stream-source-' + release + '.json'))
        if any(os.path.lexists(path) for path in source_outputs):
            raise ValueError('Source intake namespace already occupied')
        print(f"POW_SOURCE_READY {plan_sha} {part['sha256']}", flush=True)
    run(receiver, 'receiver.log',
         source=sys.stdin.buffer, length=part['compressedBytes'], timeout=RECEIVE_TIMEOUT_SECONDS)
elif phase == 'surfaces-stage':
    assert not any(key in p for key in ('resumeSurfaces', 'preservedStageResume', 'preservedCapacityResume'))
    run(['/usr/bin/python3', '-I', '-B', str(tools / 'release.py'), 'admit-ui',
        '--release-id', release, '--lock-fd', str(lock_fd), '--admission-id', 'recovery-' + kind + '-receive-' + p['publicationAttempt'],
        '--additional-bytes', str(allocation['bytes']), '--additional-inodes', str(allocation['inodes']),
        '--helper-sha', 'capacity=' + helpers['capacity']['sha256']], 'receive-admission.log', timeout=120)
    run(['/usr/bin/python3', '-I', '-B', str(tools / 'stream-ui-bundle.py'), kind, release,
         str(part['compressedBytes']), part['sha256']], 'receiver.log',
         source=sys.stdin.buffer, length=part['compressedBytes'], timeout=RECEIVE_TIMEOUT_SECONDS)
assert sys.stdin.buffer.read(1) == b'', 'Extra transport bytes'
if phase != 'source':
    if phase in ('preserved-stage-resume', 'preserved-capacity-resume'):
        assert 'resumeSurfaces' not in p
        incoming = capacity_incoming if phase == 'preserved-capacity-resume' else validate_preserved_stage(p)
        preserved = Path(incoming['preservedPath']); directory(preserved)
        input_before = payload_fingerprint(preserved)
        assert input_before == p['surfacesPayloadFingerprint']
        receipt = incoming['receiverReceipt']
    else:
        payload = BASE / ('proofofwork-ui-surfaces-' + release)
        receipt = validate_resume(p) if phase == 'surfaces-stage-resume' else json.loads((BASE / ('audit5-stream-surfaces-' + release + '.json')).read_bytes())
        assert receipt['status'] == 'verified' and receipt['archiveSha256'] == part['sha256']
        assert receipt['compressedBytes'] == part['compressedBytes'] and receipt['releaseId'] == release
        assert receipt['kind'] == 'surfaces' and receipt['extractedRoot'] == str(payload)
        assert not os.path.lexists(stage)
        for target in (archive, Path(str(archive)+'.sha256'), Path(str(archive)+'.provenance')):
            assert not os.path.lexists(target)
        input_before = payload_fingerprint(payload)
        assert input_before == p['surfacesPayloadFingerprint'], 'Received surface bytes differ from pinned local archive'
        assert receipt['entries'] == input_before['entries'] and receipt['logicalBytes'] == input_before['regularBytes']
        validate_evidence_ancestors(release)
        capacity('check', ARCHIVES, 65536, 'input-evidence', inodes=16)
        directory(EVIDENCE.parent); directory(EVIDENCE, create=True)
        assert not os.path.lexists(evidence_root)
        evidence_root.mkdir(mode=0o700); sync(EVIDENCE)
        validate_evidence_ancestors(release, require_release=True)
        preserved = payload if scratch_inputs else evidence_root / payload.name
        durable_json(evidence_root / 'incoming-intent.json', {'releaseId': release, 'planSha256': plan_sha,
            'oldPath': str(payload), 'preservedPath': str(preserved), 'payloadFingerprint': input_before,
            'historicalDeletion': False})
        if not scratch_inputs:
            rename_new(payload, preserved)
        assert payload_fingerprint(preserved) == input_before
        if private_staging:
            assert receipt['status'] == 'verified' and receipt['releaseId'] == release
            assert receipt['archiveSha256'] == part['sha256'] and receipt['compressedBytes'] == part['compressedBytes']
        compact_input = compact_receipt(preserved, check_only=False) if private_staging else None
        durable_json(evidence_root / 'incoming-receipt.json', {'format': 'proof-of-work-ui-incoming-evidence-v1',
            'releaseId': release, 'commit': p['commit'], 'tree': p['tree'], 'planSha256': plan_sha,
            'receiverReceipt': receipt, 'preservedPath': str(preserved), 'payloadFingerprint': input_before,
            'inputStorage': p['inputStorage'], 'movePreservedInodes': not scratch_inputs,
            **({'compactInput': compact_input} if private_staging else {}),
            'historicalDeletion': False, 'allPriorEvidencePreserved': True})
    assert receipt['status'] == 'verified' and receipt['archiveSha256'] == part['sha256']
    assert receipt['compressedBytes'] == part['compressedBytes'] and receipt['releaseId'] == release
    assert receipt['entries'] == input_before['entries'] and receipt['logicalBytes'] == input_before['regularBytes']
    assert not os.path.lexists(stage)
    for target in (archive, Path(str(archive)+'.sha256'), Path(str(archive)+'.provenance')):
        assert not os.path.lexists(target)
    model_args = [str(evidence_root)] if phase == 'preserved-stage-resume' else []
    if private_staging:
        model_args = ['--amo-direct-input' if direct else '--private-input']
    run(['/usr/bin/python3', '-I', '-B', '-c', phase_capacity_source, 'stage', str(preserved / 'surfaces'), helpers['stager']['sha256'], *model_args], 'stage-model.json')
    model = json.loads((out / 'stage-model.json').read_bytes())
    assert model['inputStabilityVerified'] is True and model['installedStagerSha256'] == helpers['stager']['sha256']
    stage_archive_upper = modeled_managed_archive_upper(model, p['stageArchiveUpperBoundBytes'], SURFACES)
    if 'closedArchive' in p:
        evidence = p['closedArchive']
        assert model['modeledManagedArchive'] == evidence['archive']
        assert model['priorDependenciesSha256'] == evidence['priorDependenciesSha256']
        assert model['compatibilityCounters'] == evidence['dependencyCounters']
        if direct and (model['amoDirectCapacity'] != evidence['amoDirectCapacity']
                       or model['privateStaging'] != evidence['privateStaging']):
            raise ValueError('Direct stage model differs from the closed release')
    # The release archive lives outside scratch. Charge it only to actual disk.
    if phase == 'preserved-stage-resume':
        # No private candidate enters scratch until the installed stager has
        # measured its actual completed inodes and admitted that exact amount.
        capacity('check-scratch', BASE, EVIDENCE_RESERVE, 'stage-evidence', inodes=32)
        full_copy = model['canonicalFullLogicalCopyBound']
        assert full_copy['allocationPath'] == str(evidence_root)
        capacity('check', evidence_root, max(full_copy['additionalBytes'], model['peakAdditionalBytes']) +
                 stage_archive_upper + EVIDENCE_RESERVE, 'stage-evidence')
        stager_args = ['--preserved-build-attempt', p['publicationAttempt'],
                       '--preserved-input-receipt-sha256', p['preservedStageResume']['incomingReceiptSha256']]
    else:
        capacity('check-scratch', BASE, model['peakAdditionalBytes'] + EVIDENCE_RESERVE, 'stage')
        if private_staging:
            admitted = p['wholeSequenceAdmission']['requirements']['charges']['candidateCopy']
            assert model['peakAdditionalBytes'] <= admitted, 'Stage peak exceeds admitted full-copy bound'
        capacity('check', BASE, model['peakAdditionalBytes'] + (0 if private_staging else stage_archive_upper) + EVIDENCE_RESERVE, 'stage')
        stager_args = ['--direct-plan-sha256', plan_sha, '--direct-attempt', p['publicationAttempt']] if direct else []
    run([helpers['stager']['path'], '--release-id', release, '--surfaces-root', str(preserved / 'surfaces'),
         '--stage-root', str(stage), '--deduplicate-managed-files', *stager_args], 'stager.log', timeout=STAGE_TIMEOUT_SECONDS)
    if phase == 'preserved-stage-resume':
        recovery_parent = Path(p['preservedStageResume']['privateCandidateParent'])
        directory(recovery_parent); assert not os.path.lexists(recovery_parent / 'candidate')
        allocation_path = recovery_parent / 'completed-candidate-allocation.json'
        allocation_raw, allocation_sha = bounded_record(allocation_path)
        measured = json.loads(allocation_raw)
        assert measured['model'] == 'completed-candidate-unique-inodes-v1'
        assert measured['releaseId'] == release and measured['attempt'] == p['publicationAttempt']
        assert measured['incomingReceiptSha256'] == p['preservedStageResume']['incomingReceiptSha256']
        assert measured['stageRoot'] == str(stage) and measured['candidate'] == str(recovery_parent / 'candidate')
        assert measured['historicalDeletion'] is False
        durable_json(out / 'completed-candidate-allocation.json', {**measured, 'measurementSha256': allocation_sha})
    if private_staging:
        assert compact_receipt(preserved, check_only=True, journal_sha256=compact_input['originalTimes']['sha256']) == compact_input
        measured = completed_private_stage()
        durable_json(out / 'private-stage-allocation.json', measured)
    else:
        assert payload_fingerprint(preserved) == input_before
    run(['/usr/bin/python3', '-I', '-B', '-c', phase_capacity_source, 'managed', str(stage)], 'managed-model.json')
    managed = json.loads((out / 'managed-model.json').read_bytes())
    upper = managed['archiveUpperBoundBytes']
    assert type(upper) is int and 0 < upper <= stage_archive_upper <= p['stageArchiveUpperBoundBytes']
    capacity('check', ARCHIVES, upper + 65536, 'archive', inodes=16)
    for target in (archive, Path(str(archive)+'.sha256'), Path(str(archive)+'.provenance')):
        assert not os.path.lexists(target)
    archive_work = archive_workspace(release, p['publicationAttempt'])
    archive_base = evidence_root / 'archive-base'
    archive_base.mkdir(mode=0o700); (archive_base / 'surfaces').mkdir(mode=0o755)
    temporary = archive_work / ('proofofwork-ui-release-' + release + '.tgz.incoming')
    run(['/usr/bin/tar', '--sort=name', '--create', '--gzip', '--hard-dereference',
        '--file', str(temporary), '--transform=s|^proofofwork-|surfaces/|',
        '--directory', str(archive_base), 'surfaces', '--directory', str(stage),
        *['proofofwork-' + name for name in SURFACES]], 'archive.log', timeout=600)
    assert temporary.stat().st_size <= upper
    temporary.chmod(0o644)
    with temporary.open('rb') as source:
        archive_sha = hashlib.file_digest(source, 'sha256').hexdigest()
    checksum_temporary = archive_work / 'archive.sha256.incoming'
    with checksum_temporary.open('x') as output:
        output.write(archive_sha + '  ' + archive.name + '\n'); output.flush(); os.fsync(output.fileno())
    checksum_temporary.chmod(0o644); sync(temporary)
    rename_new(checksum_temporary, Path(str(archive)+'.sha256'))
    rename_new(temporary, archive)
    capacity('check-scratch', BASE, (p['admissions']['source-receive']['bytes'] if scratch_inputs else 0) + EVIDENCE_RESERVE,
             'next-source', inodes=p['admissions']['source-receive']['inodes'] if scratch_inputs else 32)
    capacity('check', input_parent, p['admissions']['source-receive']['bytes'] + EVIDENCE_RESERVE, 'next-source',
             inodes=p['admissions']['source-receive']['inodes'])
    durable_json(out / 'receipt.json', {'ok': True, 'releaseId': release, 'phase': phase,
        'managedArchive': str(archive), 'archiveSha256': archive_sha, 'preservedInput': str(preserved),
        'archiveWorkspace': str(archive_work),
        'inputFingerprint': input_before, 'stageModel': model, 'planSha256': plan_sha,
        **({'commit': p['commit'], 'tree': p['tree'], 'compactInput': compact_input,
            'privateStageAllocation': measured} if private_staging else {}),
        'candidateStorage': 'release-evidence-v1' if phase == 'preserved-stage-resume' else 'deploy-scratch',
        'completedCandidateAllocation': measured if phase == 'preserved-stage-resume' else None, 'productionPublished': False,
        'historicalDeletion': False})
else:
    source = Path(p['preservedSourceCheckout'])
    source_receipt_path = input_parent / ('audit5-stream-source-' + release + '.json')
    source_receipt = json.loads(source_receipt_path.read_bytes())
    assert source_receipt['status'] == 'verified' and source_receipt['kind'] == 'source'
    assert source_receipt['releaseId'] == release and source_receipt['extractedRoot'] == str(source)
    assert source_receipt['compressedBytes'] == p['source']['compressedBytes']
    assert source_receipt['archiveSha256'] == p['source']['sha256']
    for ref, expected in [('HEAD', p['commit']), ('HEAD^{tree}', p['tree'])]:
        run(['/usr/bin/git', '-C', str(source), 'rev-parse', ref], 'git-' + ('commit' if ref == 'HEAD' else 'tree') + '.txt', timeout=30)
        assert (out / ('git-' + ('commit' if ref == 'HEAD' else 'tree') + '.txt')).read_text().strip() == expected
    assert subprocess.run(['/usr/bin/git', '-C', str(source), 'symbolic-ref', '-q', 'HEAD'], env=env,
                          stdout=subprocess.DEVNULL, timeout=30).returncode == 1
    run(['/usr/bin/git', '-C', str(source), 'status', '--porcelain', '--untracked-files=all'], 'git-status.txt', timeout=60)
    assert not (out / 'git-status.txt').read_bytes()
    run([helpers['provenance']['path'], 'verify-candidate', '--release-id', release,
         '--commit', p['commit'], '--source-checkout', str(source), '--archive', str(archive)],
        'candidate-provenance.log', extra={'POW_UI_WWW_ROOT': str(stage), 'POW_UI_STAGED_ROOT': '1'}, timeout=600)
    durable_json(out / 'receipt.json', {'ok': True, 'releaseId': release, 'phase': phase,
        'commit': p['commit'], 'tree': p['tree'], 'detachedSourceClean': True,
        **({'planSha256': plan_sha, 'verifiedStageReceiptSha256': earlier_sha} if private_staging else {}),
        'sourceCheckout': str(source), 'receiverReceipt': source_receipt,
        'receiverReceiptSha256': hashlib.sha256(source_receipt_path.read_bytes()).hexdigest(),
        'candidateProvenanceVerified': True, 'productionPublished': False, 'historicalDeletion': False})
assert namespace['fingerprint'](Path('/var/www')) == live
for path, record in zip(retained, p['retainedRoots']):
    value = namespace['fingerprint'](path)
    assert value['manifestSha256'] == record['manifestSha256'] and value['treeSha256'] == record['treeSha256']
print(json.dumps({'ok': True, 'releaseId': release, 'phase': phase, 'evidence': str(out),
                  'productionPublished': False, 'historicalDeletion': False}))
