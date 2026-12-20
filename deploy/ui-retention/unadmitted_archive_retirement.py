#!/usr/bin/env python3
"""Remove eleven UI release archives that were staged but never published.

The scope is fixed in this file. Each archive was received on the UI host, has
a checksum file beside it, and was never admitted to the retention lifecycle:
it has no provenance file, no admission record and no rollback root. Two of
the releases failed at the publish step and nine never reached it. Because the
lifecycle only retires admitted releases, these archives would otherwise stay
for good.

Only the eleven `.tgz` files are removed. Each checksum file, the transfer
record under `transport-evidence`, the empty workspace folders and everything
in deploy scratch stay. `inventory` and `check` only read. `apply` removes,
and only after every check below passes under the deployment lock. This is a
one-time owner-approved retirement, never ordinary release pruning.
"""

import collections
import datetime
import fcntl
import gzip
import hashlib
import importlib.util
import json
import os
import pathlib
import re
import stat
import subprocess
import sys
import time
import types

BACKUPS = pathlib.Path('/var/backups/proofofwork-ui')
CONFIG = pathlib.Path('/etc/proofofwork-retention/ui-lifecycle.json')
STATE = pathlib.Path('/var/lib/proofofwork-ui-retention/state.json')
CONFIG_SHA = 'ceea8c1a6d5abb03bad95f8223323a6c5150e68235602cd9b378ea59939258a3'
HOST_ADDRESS = '77.42.91.106'
EXPECTED_PAIR = {'current': '6975e2c9e105-20261220T041546Z', 'previous': 'f130a5bf7ce2-20261218T212737Z'}
EVIDENCE_NAME = 'unadmitted-archive-retirement-20261220-v1'
ARCHIVE_MODE = 0o644
# Each release: its commit and tree on GitHub main, the exact archive read on
# the host on 2026-12-20 (size, inode, SHA-256), and the SHA-256 of the
# transfer record that names the same release, commit and tree.
ARCHIVES = {
    '1a7aebed17db-20261009T190202Z': {
        'commit': '1a7aebed17db8374b02a1b38b3470d1c26f83df0', 'tree': '5c925c73656f0490f0c6c5682e3e3a6661122027',
        'bytes': 278484370, 'inode': 1286024,
        'sha256': '597e37e186f20133f744cb349b4b5c5846f6f64f0ad00096914cce41fd03d6a6',
        'receiptSha256': '4d4526d8288f64db7dd650a94e9f351e40dfaff8ccd26239217dfc1bd4171cc3'},
    '3cfc794a6d9d-20261014T025158Z': {
        'commit': '3cfc794a6d9d3a8cf9e3a287aebc6108a0f3271f', 'tree': 'bd416f5276ca8338ef0da5e24a75cc8e1d7668b6',
        'bytes': 314265788, 'inode': 1023469,
        'sha256': '1cf62c178b0766a23561463c813c0a7b1809ce834d07bace4520617088cc8b1e',
        'receiptSha256': '472b9d010dddc7552b3feaf1fa556e09e62d272a57314d7b56dcb9d89b47306f'},
    '56da86069b00-20261123T214728Z': {
        'commit': '56da86069b0064a52ddc2880c2b3f00e3a651fd1', 'tree': '25b9f4bcbcb980803efddc53766788c8d4c9daaf',
        'bytes': 340432289, 'inode': 537085,
        'sha256': 'a0cf8f0aa4bf606d0db0389a6b13d1619a1196faadc342021b84393f1b335040',
        'receiptSha256': '7b6ea2442736b7ef7f9f056663171122eb917864b1d1c9ff94c2336ab1ca70c4'},
    '31d335e99ad8-20261124T032904Z': {
        'commit': '31d335e99ad8ffb4f22fa8a2aa18482919122ebb', 'tree': '2e6335642d6a4051a3581295ff81f6c0f0e1dd09',
        'bytes': 340429258, 'inode': 543068,
        'sha256': 'e806d5c37e090810395a1fdf7ce08f2b058df43a1af129f077b841c20b0aaa72',
        'receiptSha256': 'c3ccbf62d5a2abb7ca5729ac37ca5e317d2448ad04c0a3173b133611ac46c7bc'},
    '5058d1b7f1be-20261124T130342Z': {
        'commit': '5058d1b7f1be8331d88d61ad93c15c4019775d9f', 'tree': '9b9b961e59732eb32d660715929a8d3046f10be5',
        'bytes': 340427744, 'inode': 939804,
        'sha256': '331b17d3c527fc5b3166a42d221aa5a2b8cafa3e67bf6789d5fd5f71fd7d9816',
        'receiptSha256': 'c6b56c09ac6dfbd73ad010454b2f8c74244571c69106f2e938e3c4abdb1a5334'},
    '5b9d16a6bd01-20261128T002402Z': {
        'commit': '5b9d16a6bd015c7a27980336172a8afccdb1a01b', 'tree': '124e99c0c5813cb3c5892932db54bd4ad305a8a5',
        'bytes': 340426202, 'inode': 940678,
        'sha256': '16c03c92c73e9504b0d39308a8b2e11b1793c38933ca4290c4b0b15619d9d59a',
        'receiptSha256': '4b7e90d14b24b86d85abcff34206c91e7eb620bdbb5a2e5917e655a9cfbdb3bc'},
    '11c8fbd994b7-20261128T043308Z': {
        'commit': '11c8fbd994b7b43965b68d84e691d954b19491cd', 'tree': '9d4f140d365bb6cdb6b62c9fd16d9e51044fbfaa',
        'bytes': 340424783, 'inode': 941327,
        'sha256': 'dc2e385bb35682298a8ccb132ff5658d9c02598e441c0996b9e9a4758a6e03bc',
        'receiptSha256': '2b532cbc500397dc0d4fda3cade0c03a6237b572018faa9d7bb97edcccb3a6ca'},
    'af40a18e41fd-20261128T094351Z': {
        'commit': 'af40a18e41fd19484242e2b8d828e50dec40917c', 'tree': 'f7098dcbf1ee42b9bde67d2346edc35af0cf573b',
        'bytes': 340423642, 'inode': 942050,
        'sha256': '66b27fa146fa5d87af782ca920ed8097da3501b79b44e33f40196ce47d0ddfdf',
        'receiptSha256': '1b249e8b94472dab3f603fa295249a154a732758fda1b5c0260fd59ac7126469'},
    'eb1c7b45063c-20261129T002239Z': {
        'commit': 'eb1c7b45063c190b37bed1fe72f9768ad034f281', 'tree': 'd77abaad8dd7558b6a66c9b8151859c1fe4dc16e',
        'bytes': 340429483, 'inode': 942743,
        'sha256': '6328cc2941f455a56615475043cdda363adfa66b5d6a3beac64c963575613aaf',
        'receiptSha256': 'b2e40089a9bd29c98be3f6d96db55f9afe7c112363efa2fcb8c0bfe78325f25c'},
    'e60f04e4980d-20261129T232248Z': {
        'commit': 'e60f04e4980de402e0b234e15716c01554ae3ec4', 'tree': 'ea004d1e05d95b7aa242847b898cf022724d0202',
        'bytes': 340428529, 'inode': 940023,
        'sha256': '9eb7ad09655081fedf0965ad03cf1a79c107718edddeaf1e651de4de6ecf11e4',
        'receiptSha256': '68d881d56f94dd6041bc557c73759d85f945137cf56a8a457bffce49d44b59e0'},
    'da08691a1275-20261211T180418Z': {
        'commit': 'da08691a1275ee8f3a27edb0db440b880e978f1e', 'tree': '929a12b6c6ea1e43e0eb95f108dc402a2d274a30',
        'bytes': 340551184, 'inode': 513998,
        'sha256': '3745eaae36dac42b5ab10ce8bdd1cc956df9d5d2c079bb1ed920c8eb30e2e3d1',
        'receiptSha256': '383232010ab6663be52c7fae17f2018242e9dfa46c30bbc66483a57964207a1d'},
}
READ_FLAGS = os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK
DIR_FLAGS = READ_FLAGS | os.O_DIRECTORY
METADATA_LIMIT = 1024 * 1024
IDENTITY_FIELDS = ('st_dev', 'st_ino', 'st_mode', 'st_uid', 'st_gid', 'st_nlink', 'st_size',
                   'st_blocks', 'st_atime_ns', 'st_mtime_ns', 'st_ctime_ns', 'st_rdev')


def require(condition, message):
    if not condition:
        raise RuntimeError(message)


def utc():
    return datetime.datetime.now(datetime.timezone.utc).isoformat()


def encoded(value):
    return json.dumps(value, ensure_ascii=True, sort_keys=True, separators=(',', ':')).encode()


def emit(event, **values):
    print(encoded({'event': event, **values}).decode(), flush=True)


def ident(details):
    return tuple(getattr(details, key) for key in IDENTITY_FIELDS)


def stable(value):
    """An identity without the access time, which reading may advance."""
    value = ident(value) if isinstance(value, os.stat_result) else tuple(value)
    return value[:8] + value[9:]


def secure_read(path, maximum=2 * 1024**2):
    details = path.lstat()
    require(path.resolve(strict=True) == path and stat.S_ISREG(details.st_mode)
            and details.st_uid == os.geteuid() and details.st_nlink == 1
            and not details.st_mode & 0o7022 and 0 < details.st_size <= maximum,
            'Unsafe authority file: ' + str(path))
    with os.fdopen(os.open(path, READ_FLAGS), 'rb') as stream:
        require(stable(os.fstat(stream.fileno())) == stable(details), 'Changed at open: ' + str(path))
        data = stream.read(maximum + 1)
        require(len(data) == details.st_size and stable(path.lstat()) == stable(details),
                'Changed authority file: ' + str(path))
    return data


def archive_name(release):
    return 'proofofwork-ui-release-' + release + '.tgz'


def kept_files(context, release):
    """The checksum file and transfer record of one release; both stay."""
    archives = context.backups / 'releases'
    return (archives / (archive_name(release) + '.sha256'),
            context.backups / 'transport-evidence' / release / 'incoming-receipt.json')


def kept_identity(context, release):
    return {str(path): [hashlib.sha256(secure_read(path, 65536)).hexdigest(), list(stable(path.lstat()))]
            for path in kept_files(context, release)}


def qualify(context, archives_fd, release, pin):
    """All content checks for one archive; returns its record and an open descriptor."""
    name = archive_name(release)
    archives = context.backups / 'releases'
    details = os.stat(name, dir_fd=archives_fd, follow_symlinks=False)
    require(stat.S_ISREG(details.st_mode) and stat.S_IMODE(details.st_mode) == ARCHIVE_MODE
            and details.st_uid == os.geteuid() and details.st_nlink == 1
            and details.st_dev == os.fstat(archives_fd).st_dev
            and details.st_size == pin['bytes'] and details.st_ino == pin['inode'],
            'Archive identity differs from its reviewed pin: ' + name)
    fd = os.open(name, READ_FLAGS, dir_fd=archives_fd)
    try:
        require(stable(os.fstat(fd)) == stable(details), 'Archive changed at open: ' + name)
        with os.fdopen(os.dup(fd), 'rb') as stream:
            digest = hashlib.file_digest(stream, 'sha256').hexdigest()
        require(stable(os.fstat(fd)) == stable(details), 'Archive changed while reading: ' + name)
        require(digest == pin['sha256'], 'Archive content differs from its reviewed pin: ' + name)
        sidecar, receipt = kept_files(context, release)
        require(secure_read(sidecar, 4096) == (digest + '  ' + name + '\n').encode(),
                'Checksum file disagrees for ' + name)
        require(not os.path.lexists(archives / (name + '.provenance')),
                'Archive has a provenance file and may be an admitted release: ' + name)
        raw = secure_read(receipt, 65536)
        require(hashlib.sha256(raw).hexdigest() == pin['receiptSha256'], 'Transfer record differs for ' + release)
        record = json.loads(raw)
        require(record.get('releaseId') == release and record.get('commit') == pin['commit']
                and record.get('tree') == pin['tree'] and release.startswith(pin['commit'][:12] + '-'),
                'Transfer record names another release, commit or tree: ' + release)
        return fd, {'path': str(archives / name), 'identity': ident(details), 'sha256': digest,
                    'commit': pin['commit'], 'tree': pin['tree'], 'allocatedBytes': details.st_blocks * 512,
                    'kept': kept_identity(context, release)}
    except BaseException:
        os.close(fd)
        raise


def require_unadmitted(context, releases):
    """No lifecycle authority may name a target: not the config, the state or the admission index."""
    index = context.backups / 'cleanup-evidence' / (
        'audit30-policy-admission-index-ordinary-%s.json' % EXPECTED_PAIR['current'])
    for path, limit in ((context.config, 65536), (context.state, 2 * 1024**2), (index, 2 * 1024**2)):
        raw = secure_read(path, limit)
        for release in releases:
            require(release.encode() not in raw and release[:12].encode() not in raw,
                    'Lifecycle authority names a selected release in ' + path.name)


def scan_references(paths):
    """No process, unit, configuration file or web-root link may name a target."""
    needles = [os.fsencode(str(path)) for path in paths]
    counts = collections.Counter()

    def guard(data, label):
        require(not any(needle in data for needle in needles), 'Live reference to a selected archive in ' + label)

    def proc_bytes(path):
        try:
            with path.open('rb') as stream:
                raw = stream.read(2 * 1024**2 + 1)
        except (FileNotFoundError, ProcessLookupError, PermissionError):
            return b''
        require(len(raw) <= 2 * 1024**2, 'Process reference scan size limit')
        return raw

    for proc in pathlib.Path('/proc').iterdir():
        if not proc.name.isdecimal():
            continue
        counts['processes'] += 1
        require(counts['processes'] <= 8192, 'Process count limit')
        for name in ('cmdline', 'maps', 'mountinfo'):
            if int(proc.name) == os.getpid() and name == 'cmdline':
                continue
            guard(proc_bytes(proc / name), str(proc / name))
        links = [proc / 'cwd', proc / 'root', proc / 'exe']
        try:
            links.extend((proc / 'fd').iterdir())
        except (FileNotFoundError, ProcessLookupError, PermissionError):
            pass
        for link in links:
            counts['processLinks'] += 1
            require(counts['processLinks'] <= 100000, 'Descriptor count limit')
            if proc.name == str(os.getpid()) and link.parent.name == 'fd':
                continue
            try:
                guard(os.fsencode(os.readlink(link)), str(link))
            except (FileNotFoundError, ProcessLookupError, PermissionError):
                pass
    listing = subprocess.check_output(['/usr/bin/systemctl', 'list-units', '--all', '--plain', '--no-legend',
                                       '--no-pager'], text=True, timeout=14)
    units = [line.split()[0] for line in listing.splitlines() if line.split()]
    require(len(units) <= 8192, 'Unit count limit')
    configs = set()
    for start in range(0, len(units), 100):
        raw = subprocess.check_output(['/usr/bin/systemctl', 'show', '--property=FragmentPath,DropInPaths', '--',
                                       *units[start:start + 100]], text=True, timeout=15)
        for line in raw.splitlines():
            configs.update(pathlib.Path(value) for value in line.partition('=')[2].split() if value.startswith('/'))
    for top in ('/etc/proofofwork-retention', '/etc/caddy', '/etc/systemd/system', '/etc/cron.d', '/etc/cron.daily',
                '/etc/cron.hourly', '/etc/cron.weekly', '/etc/cron.monthly', '/usr/local/bin', '/usr/local/sbin',
                '/var/spool/cron'):
        for directory, dirs, files in os.walk(top, followlinks=False):
            configs.update(pathlib.Path(directory) / name for name in files)
            for name in dirs:
                item = pathlib.Path(directory) / name
                if item.is_symlink():
                    guard(os.fsencode(str(item.resolve(strict=False))), str(item))
    for path in sorted(configs):
        try:
            real = path.resolve(strict=True)
            guard(os.fsencode(str(real)), str(path))
            details = real.lstat()
            if not stat.S_ISREG(details.st_mode) or re.search(r'\.(pem|key|env|crt)$|credential|shadow', real.name,
                                                               re.I):
                continue
            require(details.st_size <= 4 * 1024**2, 'Configuration reference scan size limit')
            with os.fdopen(os.open(real, READ_FLAGS), 'rb') as stream:
                raw = stream.read(4 * 1024**2 + 1)
        except FileNotFoundError:
            continue
        guard(raw, str(path))
        counts['configFiles'] += 1
        counts['configBytes'] += len(raw)
        require(counts['configBytes'] <= 128 * 1024**2, 'Aggregate reference scan limit')
    for directory, dirs, files in os.walk('/var/www', followlinks=False):
        for name in dirs + files:
            item = pathlib.Path(directory) / name
            if item.is_symlink():
                guard(os.fsencode(str(item.resolve(strict=False))), str(item))
    return dict(counts)


def install_runtime(context):
    """Load only the installed, hash-pinned retention controller."""
    config_raw = secure_read(context.config, 65536)
    require(hashlib.sha256(config_raw).hexdigest() == CONFIG_SHA, 'Installed configuration changed')
    config = json.loads(config_raw)
    package = pathlib.Path(config['package']['path'])
    require(package.parent == context.backups / 'cleanup-evidence'
            and package.name == 'ui-lifecycle-tools-' + config['package']['sha256'], 'Installed package path differs')
    package_raw = secure_read(package / 'package.json', 65536)
    require(hashlib.sha256(package_raw).hexdigest() == config['package']['sha256'], 'Installed package hash differs')
    relative = 'deploy/ui-retention/lifecycle_remote.py'
    raw = secure_read(package / relative)
    require(config['controller'] == {'path': str(package / relative), 'sha256': hashlib.sha256(raw).hexdigest()}
            and json.loads(package_raw)['files'][relative]['sha256'] == config['controller']['sha256'],
            'Installed controller hash differs')
    spec = importlib.util.spec_from_file_location('ui_archive_installed_controller', package / relative)
    module = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = module
    exec(compile(raw, str(package / relative), 'exec'), module.__dict__)
    return module.installed_runtime(str(context.config), CONFIG_SHA)


def require_host():
    require(os.getuid() == os.geteuid() == 0 and sys.flags.isolated and sys.dont_write_bytecode,
            'Requires isolated root Python on the UI host')
    addresses = json.loads(subprocess.check_output(['/usr/sbin/ip', '-j', '-4', 'address', 'show'], timeout=8))
    require(any(row.get('local') == HOST_ADDRESS for link in addresses for row in link.get('addr_info', [])),
            'Wrong host')


def measure(context):
    space = os.statvfs(context.backups)
    return {'rootFreeBytes': space.f_bavail * space.f_frsize, 'freeInodes': space.f_favail}


def protected_pair(context, runtime, lock, binding):
    """The installed verifier's proof of the live and rollback releases."""
    runtime.S.require_execution_lock(lock, runtime.layout, binding)
    runtime.require_no_pending_payload_retirement()
    raw = secure_read(context.state)
    state = json.loads(raw)
    recorded = state['completedContext']
    require(state['status'] == 'complete' and state['pending'] is None and state['activePhase'] is None
            and state['configSha256'] == CONFIG_SHA and state['lastCompleted']['retainedPair'] == EXPECTED_PAIR
            and not runtime.unfinished_intents(), 'Retention lifecycle is not in the expected completed state')
    # current() verifies each managed archive, on-disk root, source checkout and
    # recursive dependency fingerprint of the live and rollback releases.
    _, current = runtime.current(guard_model=recorded['guards'].get('heldIdentityModel'))
    require(current['pair'] == EXPECTED_PAIR and current['manifests'] == recorded['manifests'],
            'Live or rollback release differs from the completed cycle')
    runtime.S.require_execution_lock(lock, runtime.layout, binding)
    return {'pair': current['pair'], 'manifests': current['manifests'],
            'stateSha256': hashlib.sha256(raw).hexdigest(), 'guardModel': recorded['guards'].get('heldIdentityModel')}


def write_receipt(evidence_fd, name, data):
    fd = os.open(name, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o600, dir_fd=evidence_fd)
    with os.fdopen(fd, 'wb') as stream:
        stream.write(data)
        stream.flush()
        os.fsync(stream.fileno())
    os.fsync(evidence_fd)
    return hashlib.sha256(data).hexdigest()


def acquire(runtime, wait_seconds):
    """The deployment lock is taken without blocking; a short bounded wait covers the provenance timer."""
    deadline = time.monotonic() + wait_seconds
    while True:
        try:
            return runtime.S.lock(runtime.layout)
        except BlockingIOError:
            require(time.monotonic() < deadline, 'Deployment lock is held; no file was changed')
            time.sleep(2)


def default_context():
    return types.SimpleNamespace(backups=BACKUPS, config=CONFIG, state=STATE, runtime=install_runtime,
                                 require_host=require_host, scan_references=scan_references, lock_wait_seconds=180)


def run(mode, context):
    require(mode in ('inventory', 'check', 'apply'), 'Unknown mode')
    context.require_host()
    os.umask(0o077)
    cleanup, archives = context.backups / 'cleanup-evidence', context.backups / 'releases'
    require(archives.resolve(strict=True) == archives and cleanup.resolve(strict=True) == cleanup,
            'Archive or evidence directory alias')
    evidence = cleanup / EVIDENCE_NAME
    require(mode != 'apply' or not os.path.lexists(evidence), 'Scoped evidence already exists; reconcile, do not rerun')
    require(not any(release in EXPECTED_PAIR.values() for release in ARCHIVES), 'Live or rollback release is in scope')
    paths = {release: archives / archive_name(release) for release in ARCHIVES}
    runtime = lock = binding = before = boundary = references = None
    fds, archives_fd, evidence_fd, intent_written, progress = {}, None, None, False, {}
    try:
        if mode != 'inventory':
            runtime = context.runtime(context)
            lock = acquire(runtime, context.lock_wait_seconds)
            binding = runtime.S.require_execution_lock(lock, runtime.layout)
            emit('deploy-lock-held', at=utc())
            before = protected_pair(context, runtime, lock, binding)
            _, review = runtime.S.safeguards(runtime.layout, model=before['guardModel'])
            # The archive folder is a held container; an archive inside it may be a
            # candidate, and no archive may be held by name.
            boundary = runtime.S.held_boundary([str(path) for path in paths.values()], review, runtime.layout)
            require_unadmitted(context, ARCHIVES)
            references = context.scan_references(list(paths.values()))
            config_before, state_before = secure_read(context.config, 65536), secure_read(context.state)
        headroom_before = measure(context)
        archives_fd = os.open(archives, DIR_FLAGS)
        folder = stable(os.fstat(archives_fd))
        members = sorted(os.listdir(archives_fd))
        records = {}
        for release, pin in ARCHIVES.items():
            fds[release], records[release] = qualify(context, archives_fd, release, pin)
            emit('archive-qualified', release=release, inode=records[release]['identity'][1],
                 sha256=records[release]['sha256'], allocatedBytes=records[release]['allocatedBytes'])
        total = sum(record['allocatedBytes'] for record in records.values())
        if mode != 'apply':
            emit('complete', mode=mode, removedFiles=0, wouldFreeBytes=total, headroom=headroom_before,
                 pair=before['pair'] if before else None)
            return {'ok': True, 'mode': mode, 'wouldFreeBytes': total, 'archives': len(records)}
        require(secure_read(context.config, 65536) == config_before and secure_read(context.state) == state_before,
                'Lifecycle state changed during qualification')
        manifest = {'schema': 'pow-ui-unadmitted-archive-retirement-metadata-v1', 'recordedAt': utc(),
                    'scope': 'Eleven release archives that were staged and never published. Checksum files, '
                             'transfer records, workspace folders and deploy scratch stay.',
                    'identityFields': IDENTITY_FIELDS, 'protectedPair': before, 'headroomBefore': headroom_before,
                    'heldBoundary': boundary, 'referenceCheck': references, 'folderMembers': members,
                    'archives': records}
        payload = gzip.compress(encoded(manifest), compresslevel=5, mtime=0)
        space = os.statvfs(cleanup)
        require(len(payload) <= METADATA_LIMIT and space.f_bavail * space.f_frsize > len(payload) + 64 * 1024**2,
                'Evidence capacity limit')
        parent_fd = os.open(cleanup, DIR_FLAGS)
        try:
            os.mkdir(EVIDENCE_NAME, 0o700, dir_fd=parent_fd)
            os.fsync(parent_fd)
            evidence_fd = os.open(EVIDENCE_NAME, DIR_FLAGS, dir_fd=parent_fd)
        finally:
            os.close(parent_fd)
        manifest_sha = write_receipt(evidence_fd, 'ui-metadata.json.gz', payload)
        intent_sha = write_receipt(evidence_fd, 'intent.json', encoded({
            'at': utc(), 'manifestSha256': manifest_sha, 'targets': [str(path) for path in paths.values()],
            'preserveChecksumFiles': True, 'preserveTransferRecords': True,
            'byteIdenticalRestorable': False, 'protectedPair': before['pair']}) + b'\n')
        intent_written = True
        emit('metadata-and-intent-sealed', receipt=str(evidence), metadataSha256=manifest_sha, intentSha256=intent_sha)
        for release, record in records.items():
            name = archive_name(release)
            runtime.S.require_execution_lock(lock, runtime.layout, binding)
            require(stable(os.fstat(fds[release])) == stable(record['identity'])
                    and stable(os.stat(name, dir_fd=archives_fd, follow_symlinks=False)) == stable(record['identity']),
                    'Archive changed before removal: ' + release)
            write_receipt(evidence_fd, release + '-started.json', encoded({
                'at': utc(), 'release': release, 'sha256': record['sha256'], 'metadataSha256': manifest_sha}) + b'\n')
            progress[release] = 'started'
            os.unlink(name, dir_fd=archives_fd)
            os.fsync(archives_fd)
            # The open descriptor is the file that was verified; no name may still reach it.
            require(os.fstat(fds[release]).st_nlink == 0 and not os.path.lexists(paths[release]),
                    'Removed name was not the verified archive: ' + release)
            require(kept_identity(context, release) == record['kept'],
                    'A retained checksum file or transfer record changed: ' + release)
            write_receipt(evidence_fd, release + '-completed.json', encoded({
                'at': utc(), 'release': release, 'allocatedBytes': record['allocatedBytes'],
                'keptFilesVerified': True}) + b'\n')
            progress[release] = 'removed'
            emit('archive-retired', release=release, allocatedBytes=record['allocatedBytes'])
        require(sorted(os.listdir(archives_fd)) == sorted(set(members) - {archive_name(r) for r in ARCHIVES})
                and stable(os.fstat(archives_fd))[:6] == folder[:6],
                'Unexpected archive folder membership after removal')
        require(secure_read(context.config, 65536) == config_before and secure_read(context.state) == state_before,
                'Lifecycle config or state changed during removal')
        after = protected_pair(context, runtime, lock, binding)
        require(after == before, 'Live or rollback proof differs after retirement')
        for fd in fds.values():
            os.close(fd)
        fds.clear()
        result = {'ok': True, 'at': utc(), 'mode': mode, 'metadataSha256': manifest_sha, 'intentSha256': intent_sha,
                  'removedArchives': len(progress), 'archiveAllocatedBytes': total, 'headroomBefore': headroom_before,
                  'headroomAfter': measure(context), 'verifiedPair': after['pair'],
                  'rollbackVerification': 'installed-native-current-and-previous-archive-root-source-provenance',
                  'checksumFilesAndTransferRecordsPreserved': True,
                  'metadataPath': str(evidence / 'ui-metadata.json.gz')}
        result['receiptSha256'] = write_receipt(evidence_fd, 'completed.json', encoded(result) + b'\n')
        emit('complete', **result)
        return result
    except BaseException as error:
        if intent_written:
            try:
                write_receipt(evidence_fd, 'interrupted.json', encoded({
                    'at': utc(), 'progress': progress, 'reasonType': type(error).__name__,
                    'detail': str(error)[:2000]}) + b'\n')
            except OSError:
                pass
        raise
    finally:
        for fd in (*fds.values(), archives_fd, evidence_fd):
            if fd is not None:
                os.close(fd)
        if lock is not None:
            fcntl.flock(lock, fcntl.LOCK_UN)
            os.close(lock)


def main():
    require(len(sys.argv) == 2 and sys.argv[1] in ('inventory', 'check', 'apply'),
            'usage: unadmitted_archive_retirement.py inventory|check|apply')
    run(sys.argv[1], default_context())


if __name__ == '__main__':
    main()
