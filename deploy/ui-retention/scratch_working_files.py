#!/usr/bin/env python3
"""Remove verified working files from four superseded UI source checkouts.

The scope is fixed in this file: the staging source checkouts of releases
416c2c1e5d99, f130a5bf7ce2, 6975e2c9e105 and 835bd2326e2c, which are neither
live nor rollback. Folders, each checkout's .git data, receipt-named files and
every sibling receipt stay. `inventory` and `check` only read. `apply` removes,
and only after every check below passes under the deployment lock. Earlier
versions cleared two other releases on 2026-12-15, six more checkouts on
2026-12-17 and one on 2026-12-19.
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

SCRATCH = pathlib.Path('/var/tmp/proofofwork-deploy')
BACKUPS = pathlib.Path('/var/backups/proofofwork-ui')
CONFIG = pathlib.Path('/etc/proofofwork-retention/ui-lifecycle.json')
STATE = pathlib.Path('/var/lib/proofofwork-ui-retention/state.json')
LOCK = pathlib.Path('/run/proofofwork-ui/deploy.lock')
CONFIG_SHA = '072ae711a9e8fb62802cf4ca1a294ac1534f6c892bc82c7f206d2feadc330b22'
HOST_ADDRESS = '77.42.91.106'
EXPECTED_PAIR = {'current': '71967d1811bb-20261228T114944Z', 'previous': '0b476bf0869e-20261226T214953Z'}
EVIDENCE_NAME = 'ui-scratch-working-files-20261229-four-checkouts-v1'
CURRENT = {'sha256': '76749e0eaf3fea00ad548c013ae187990bdc2ce66eaa2d012a361d36afa0c1d2',
           'entryCount': 6615, 'regularBytes': 165362787}
# Per release: the sealed admission record of the later release that names it,
# the stream receipt written when its checkout was received, and the exact
# content of the checkout. Their managed archives were retired by the ordinary
# rotations, the last one on 2026-12-29. `entries` and `contentSha256` come from
# the read-only host `inventory` of 2026-12-29.
RELEASES = {
    '416c2c1e5d99-20261215T221008Z': {
        'commit': '416c2c1e5d9911914815e4af827ecc23a31ef8c7', 'tree': 'a2f09aa3bc3964ba9da1f2b7a1bfde8b30e3b9c6',
        'record': 'audit30-policy-admission-release-f130a5bf7ce2-20261218T212737Z.json',
        'recordSha256': '2b6c3aa85b21ba083a1b639a523d2f97a2dd684713b1203559699d122d6d4c56',
        'dependency': CURRENT, 'archiveSha256': '5f6136f6369fb09354bc693aa5a46d7028c66f80d1ff35069144412957b1009d',
        'compressedBytes': 154883199, 'inode': 549294, 'mode': 0o700, 'entries': 10325,
        'contentSha256': '6a9878d56baa691cf92ba518665cf1c23733238f226b5708b93a43da06c5411a'},
    'f130a5bf7ce2-20261218T212737Z': {
        'commit': 'f130a5bf7ce2005240d51ff77cddd407bc7e8594', 'tree': 'b3a03689f6ead6175da79c272491303834570337',
        'record': 'audit30-policy-admission-release-6975e2c9e105-20261220T041546Z.json',
        'recordSha256': '461908e7dcf447f2b6266202d1ccd40366b7b3906e07780baa06e7fdca244239',
        'dependency': CURRENT, 'archiveSha256': 'c5d1571b782f4f187af84bf5fc35dd0e8ed5bb2d2659eb7fb3594e57eb1512e1',
        'compressedBytes': 154938860, 'inode': 518155, 'mode': 0o700, 'entries': 10338,
        'contentSha256': '892ecc85f657156a64b18786635c8f0104b7a2a39e6a502cefab9c55974a95d3'},
    '6975e2c9e105-20261220T041546Z': {
        'commit': '6975e2c9e105e12c1e8e14f4e854f59efc8114cb', 'tree': '9aee7c5e69acd5a897e5280de9f37ad766042173',
        'record': 'audit30-policy-admission-release-835bd2326e2c-20261222T202214Z.json',
        'recordSha256': 'ed30b89fe1ea110ba2d7a970eb357d414f91570c5a32b72a71e2533b7ea9ddec',
        'dependency': CURRENT, 'archiveSha256': '3a2b7759aeeb8ca8866ca07296b7184543b72c9e3f70552c63bd555ccc68a2d0',
        'compressedBytes': 154883246, 'inode': 675291, 'mode': 0o700, 'entries': 10359,
        'contentSha256': 'fdb36fd5b1cdc17b4440734fc65a516855d2b4702c690f406605c6f7400c9921'},
    '835bd2326e2c-20261222T202214Z': {
        'commit': '835bd2326e2cae0efcfcbcaa4468a3a4086ed116', 'tree': '15194837a7034aceb8d677a64e36d17cd69ee729',
        'record': 'audit30-policy-admission-release-0b476bf0869e-20261226T214953Z.json',
        'recordSha256': 'a4c260e81ce8542a82a5b3fd68e19aae84c7673fbbe08334dc54fbdbfc350432',
        'dependency': CURRENT, 'archiveSha256': '30fa8fdf76169478d0e1050554903052471e30cc809c63a55939209c2ef7ebe0',
        'compressedBytes': 154883800, 'inode': 640045, 'mode': 0o700, 'entries': 10365,
        'contentSha256': '4f3695f352412eea2ec1785b3b5a15527fc6c54d0d67e5dda2b08f55faa30595'},
}
READ_FLAGS = os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK
DIR_FLAGS = READ_FLAGS | os.O_DIRECTORY
METADATA_LIMIT = 16 * 1024 * 1024
ENTRY_LIMIT = 11000
IDENTITY_FIELDS = ('st_dev', 'st_ino', 'st_mode', 'st_uid', 'st_gid', 'st_nlink', 'st_size',
                   'st_blocks', 'st_atime_ns', 'st_mtime_ns', 'st_ctime_ns', 'st_rdev')
GIT_ENV = {'PATH': '/usr/bin:/bin', 'LC_ALL': 'C', 'GIT_OPTIONAL_LOCKS': '0',
           'GIT_CONFIG_NOSYSTEM': '1', 'GIT_CONFIG_GLOBAL': '/dev/null'}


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


def preserve(relative):
    return any('receipt' in part.lower() for part in relative.split('/'))


def target_path(context, release):
    return context.scratch / ('proofofwork-ui-source-' + release)


def tree_inventory(root_fd, full=True):
    """Every entry below the root, read through directory descriptors only."""
    entries = {}
    root_dev = os.fstat(root_fd).st_dev
    owner = os.geteuid()

    def visit(fd, prefix):
        for name in sorted(os.listdir(fd)):
            if not prefix and name == '.git':
                continue
            require(name not in ('.', '..') and '/' not in name
                    and not any(ord(c) < 32 or ord(c) == 127 for c in name), 'Unsafe working tree entry')
            relative = prefix + '/' + name if prefix else name
            details = os.stat(name, dir_fd=fd, follow_symlinks=False)
            require(details.st_uid == owner and details.st_dev == root_dev and len(entries) < ENTRY_LIMIT,
                    'Working tree scope or ownership differs at ' + relative)
            if stat.S_ISDIR(details.st_mode):
                child = os.open(name, DIR_FLAGS, dir_fd=fd)
                try:
                    require(stable(os.fstat(child)) == stable(details), 'Directory changed at ' + relative)
                    entries[relative] = ('d', ident(details), None)
                    visit(child, relative)
                    require(stable(os.fstat(child)) == stable(details),
                            'Directory changed during inventory: ' + relative)
                finally:
                    os.close(child)
            elif stat.S_ISREG(details.st_mode):
                require(details.st_nlink == 1, 'File has an additional hard link: ' + relative)
                digest = None
                if full:
                    with os.fdopen(os.open(name, READ_FLAGS, dir_fd=fd), 'rb') as stream:
                        require(stable(os.fstat(stream.fileno())) == stable(details), 'File changed at ' + relative)
                        digest = hashlib.file_digest(stream, 'sha256').hexdigest()
                        require(stable(os.fstat(stream.fileno())) == stable(details),
                                'File changed while reading ' + relative)
                entries[relative] = ('f', ident(details), digest)
            elif stat.S_ISLNK(details.st_mode):
                require(details.st_nlink == 1, 'Symbolic link has multiple directory entries')
                entries[relative] = ('s', ident(details), os.readlink(name, dir_fd=fd) if full else None)
            else:
                raise RuntimeError('Unsupported entry type: ' + relative)

    visit(root_fd, '')
    return entries


def canonical(entries):
    digest = hashlib.sha256()
    for path, (kind, identity, evidence) in sorted(entries.items()):
        value = [path, kind, stat.S_IMODE(identity[2]), identity[6] if kind == 'f' else None, evidence]
        digest.update(json.dumps(value, ensure_ascii=True, separators=(',', ':')).encode() + b'\n')
    return digest.hexdigest()


def git_guard(root):
    """The identity of every file of the retained Git data."""
    path = root / '.git'
    require(path.resolve(strict=True) == path and path.is_dir(), 'Git directory differs')
    info = {}
    for directory, dirs, files in os.walk(path, followlinks=False):
        for name in dirs + files:
            item = pathlib.Path(directory) / name
            details = item.lstat()
            require((stat.S_ISREG(details.st_mode) or stat.S_ISDIR(details.st_mode))
                    and details.st_uid == os.geteuid() and len(info) < 8192, 'Unexpected Git metadata entry')
            info[item.relative_to(path).as_posix()] = stable(details)
    return {'entries': len(info), 'metadataSha256': hashlib.sha256(encoded(info)).hexdigest(),
            'HEAD': secure_read(path / 'HEAD', 1024).decode().strip()}


def git_identity(root):
    """HEAD, its tree, and proof that the tracked files equal that tree."""
    git = ['/usr/bin/git', '--no-optional-locks', '-c', 'safe.directory=' + str(root), '-c', 'core.fsmonitor=false',
           '-c', 'core.hooksPath=/dev/null', '-C', str(root)]
    head, tree = subprocess.check_output(git + ['rev-parse', 'HEAD', 'HEAD^{tree}'], env=GIT_ENV, text=True,
                                         timeout=30).split()
    flags = subprocess.check_output(git + ['ls-files', '-v', '-z'], env=GIT_ENV, timeout=30).split(b'\0')
    require(not any(row and not row.startswith(b'H ') for row in flags), 'Checkout has skipped or assumed files')
    status = subprocess.check_output(git + ['status', '--porcelain', '--untracked-files=all', '--ignored'],
                                     env=GIT_ENV, text=True, timeout=60).splitlines()
    require(all(line.startswith('!! node_modules/') for line in status),
            'Checkout differs from its commit outside node_modules')
    return head, tree


def sibling_receipts(context, release):
    """Every receipt and plan beside the checkout; none of them may change."""
    names = []
    for item in sorted(context.scratch.glob('*' + release + '*')):
        if item.is_symlink() or item.name.startswith('proofofwork-ui-') and item.is_dir():
            continue
        if item.is_file():
            names.append(item)
        elif item.is_dir():
            names.extend(sorted(item.glob('*receipt*.json')))
    return {str(path): [hashlib.sha256(secure_read(path)).hexdigest(), list(stable(path.lstat()))]
            for path in names}


def release_record(context, release, pin):
    """The commit, tree and dependencies sealed when the release was last admitted."""
    raw = secure_read(context.backups / 'cleanup-evidence' / pin['record'])
    require(hashlib.sha256(raw).hexdigest() == pin['recordSha256'], 'Admission record differs for ' + release)
    found = [root['fields'] for root in json.loads(raw)['roots'] if root['fields'].get('release_id') == release]
    require(len(found) == 1, 'Admission record does not name exactly one ' + release)
    fields, dependency = found[0], pin['dependency']
    require(fields.get('commit') == pin['commit'] and fields.get('source_tree') == pin['tree']
            and fields.get('source_dependency_model') == 'node-modules-recursive-v1'
            and fields.get('source_dependency_sha256') == dependency['sha256']
            and fields.get('source_dependency_entry_count') == str(dependency['entryCount'])
            and fields.get('source_dependency_bytes') == str(dependency['regularBytes']),
            'Recorded provenance differs for ' + release)


def qualify(context, release, fd, runtime, derive):
    """All content checks for one checkout; returns its inventory record."""
    pin = RELEASES[release]
    path = target_path(context, release)
    initial = ident(os.fstat(fd))
    require(initial[0] == context.scratch.stat().st_dev and stat.S_IMODE(initial[2]) == pin['mode']
            and initial[3] == os.geteuid() and stable(path.lstat()) == stable(initial)
            and (derive or initial[1] == pin['inode']), 'Selected root identity changed: ' + path.name)
    receipt = json.loads(secure_read(context.scratch / ('audit5-stream-source-%s.json' % release)))
    require(receipt.get('status') == 'verified' and receipt.get('kind') == 'source'
            and receipt.get('releaseId') == release and receipt.get('extractedRoot') == str(path)
            and receipt.get('archiveSha256') == pin['archiveSha256']
            and receipt.get('compressedBytes') == pin['compressedBytes'],
            'Stream receipt disagrees for ' + path.name)
    git = git_guard(path)
    head, tree = git_identity(path)
    require(git['HEAD'] == head == pin['commit'] and tree == pin['tree'],
            'Checkout commit or tree differs for ' + release)
    if runtime is not None:
        dependency = runtime.S.dependency_fingerprint(runtime.S.snapshot(path, links=True))
        require({key: dependency[key] for key in pin['dependency']} == pin['dependency'],
                'Installed dependencies differ from release provenance for ' + release)
    entries = tree_inventory(fd)
    content = canonical(entries)
    require(derive or (len(entries) == pin['entries'] and content == pin['contentSha256']),
            'Tree content differs from its reviewed pin: ' + path.name)
    require(stable(os.fstat(fd)) == stable(initial) and stable(path.lstat()) == stable(initial),
            'Selected root changed during inventory: ' + path.name)
    selected = sorted(name for name, value in entries.items() if value[0] != 'd' and not preserve(name))
    return {'root': str(path), 'rootIdentity': initial, 'git': git, 'entries': entries, 'selected': selected,
            'entryCount': len(entries), 'contentSha256': content,
            'keptFiles': sum(value[0] != 'd' and preserve(name) for name, value in entries.items()),
            'selectedAllocatedBytes': sum(entries[name][1][7] * 512 for name in selected)}


def open_directory(root_fd, relative, entries):
    fd = os.dup(root_fd)
    try:
        walked = []
        for component in relative.split('/') if relative else []:
            walked.append(component)
            expected = entries['/'.join(walked)]
            require(expected[0] == 'd', 'Unqualified working directory at ' + '/'.join(walked))
            child = os.open(component, DIR_FLAGS, dir_fd=fd)
            os.close(fd)
            fd = child
            require(ident(os.fstat(fd))[:6] == expected[1][:6], 'Working directory changed at ' + '/'.join(walked))
        return fd
    except BaseException:
        os.close(fd)
        raise


def remove_selected(root_fd, record):
    entries, removed = record['entries'], 0
    by_parent = collections.defaultdict(list)
    for path in record['selected']:
        parent, _, name = path.rpartition('/')
        by_parent[parent].append((name, path))
    for parent, names in by_parent.items():
        fd = open_directory(root_fd, parent, entries)
        try:
            for name, path in names:
                entry, identity, _ = entries[path]
                require(name != '.git' and not preserve(path) and entry in ('f', 's'), 'Refusing protected path')
                details = ident(os.stat(name, dir_fd=fd, follow_symlinks=False))
                require(stable(details) == stable(identity), 'Verified unlink identity changed: ' + path)
                os.unlink(name, dir_fd=fd)
                removed += 1
            os.fsync(fd)
        finally:
            os.close(fd)
    remaining = tree_inventory(root_fd, full=False)
    require(set(remaining) == set(entries) - set(record['selected']), 'Unexpected membership after removal')
    for path, (entry, identity, _) in remaining.items():
        old = entries[path]
        require(entry == old[0] and (identity[:6] == old[1][:6] if entry == 'd' else stable(identity) == stable(old[1])),
                'Preserved entry changed: ' + path)
    return removed


def scan_references(paths):
    """No process, unit, configuration file or web-root link may name a target."""
    needles = [os.fsencode(str(path)) for path in paths]
    counts = collections.Counter()

    def guard(data, label):
        require(not any(needle in data for needle in needles), 'Live reference to a selected tree in ' + label)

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
    spec = importlib.util.spec_from_file_location('ui_scratch_installed_controller', package / relative)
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
    space = os.statvfs(context.scratch)
    used = subprocess.check_output(['/usr/bin/du', '-x', '-s', '-B1', str(context.scratch)], text=True, timeout=60)
    return {'rootFreeBytes': space.f_bavail * space.f_frsize, 'freeInodes': space.f_favail,
            'scratchAllocatedBytes': int(used.split()[0])}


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
    return types.SimpleNamespace(scratch=SCRATCH, backups=BACKUPS, config=CONFIG, state=STATE,
                                 runtime=install_runtime, require_host=require_host,
                                 scan_references=scan_references, lock_wait_seconds=180)


def run(mode, context):
    require(mode in ('inventory', 'check', 'apply'), 'Unknown mode')
    derive = mode == 'inventory'
    context.require_host()
    os.umask(0o077)
    cleanup = context.backups / 'cleanup-evidence'
    require(context.scratch.resolve(strict=True) == context.scratch and cleanup.resolve(strict=True) == cleanup,
            'Scratch or evidence directory alias')
    evidence = cleanup / EVIDENCE_NAME
    require(mode != 'apply' or not os.path.lexists(evidence), 'Scoped evidence already exists; reconcile, do not rerun')
    roots = {release: target_path(context, release) for release in RELEASES}
    require(not any(release in EXPECTED_PAIR.values() for release in RELEASES), 'Live or rollback release is in scope')
    runtime = lock = binding = before = None
    root_fds, evidence_fd, intent_written, progress = {}, None, False, {}
    try:
        if not derive:
            runtime = context.runtime(context)
            lock = acquire(runtime, context.lock_wait_seconds)
            binding = runtime.S.require_execution_lock(lock, runtime.layout)
            emit('deploy-lock-held', at=utc())
            before = protected_pair(context, runtime, lock, binding)
            _, review = runtime.S.safeguards(runtime.layout, model=before['guardModel'])
            runtime.S.held_boundary([str(path) for path in roots.values()], review, runtime.layout)
            references = context.scan_references(list(roots.values()))
            config_before, state_before = secure_read(context.config, 65536), secure_read(context.state)
        headroom_before = measure(context)
        records = {}
        for release, pin in RELEASES.items():
            release_record(context, release, pin)
            fd = root_fds[release] = os.open(roots[release], DIR_FLAGS)
            record = records[release] = qualify(context, release, fd, runtime, derive)
            record['receipts'] = sibling_receipts(context, release)
            emit('tree-qualified', release=release, inode=record['rootIdentity'][1],
                 entries=record['entryCount'], contentSha256=record['contentSha256'],
                 selectedFiles=len(record['selected']), keptFiles=record['keptFiles'],
                 allocatedBytes=record['selectedAllocatedBytes'])
        total = sum(record['selectedAllocatedBytes'] for record in records.values())
        if mode != 'apply':
            emit('complete', mode=mode, removedFiles=0, wouldFreeBytes=total, headroom=headroom_before,
                 pair=before['pair'] if before else None)
            return {'ok': True, 'mode': mode, 'wouldFreeBytes': total,
                    'pins': {release: [record['rootIdentity'][1], record['entryCount'], record['contentSha256']]
                             for release, record in records.items()}}
        require(secure_read(context.config, 65536) == config_before and secure_read(context.state) == state_before,
                'Lifecycle state changed during qualification')
        manifest = {'schema': 'pow-ui-scratch-working-file-retirement-metadata-v3', 'recordedAt': utc(),
                    'scope': 'Source checkouts of superseded releases %s, except .git and receipt paths. '
                             'Directories stay.' % ', '.join(sorted(RELEASES)),
                    'identityFields': IDENTITY_FIELDS, 'entryFields': ['kind', 'identity', 'sha256OrSymlinkTarget'],
                    'protectedPair': before, 'headroomBefore': headroom_before, 'referenceCheck': references,
                    'trees': records}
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
            'at': utc(), 'manifestSha256': manifest_sha, 'targets': [str(path) for path in roots.values()],
            'preserveGit': True, 'preserveReceipts': True, 'preserveDirectories': True,
            'originalInodesAndCtimeRestorable': False, 'protectedPair': before['pair']}) + b'\n')
        intent_written = True
        emit('metadata-and-intent-sealed', receipt=str(evidence), metadataSha256=manifest_sha, intentSha256=intent_sha)
        for release, record in records.items():
            runtime.S.require_execution_lock(lock, runtime.layout, binding)
            require(stable(os.fstat(root_fds[release])) == stable(record['rootIdentity'])
                    and stable(roots[release].lstat()) == stable(record['rootIdentity']),
                    'Selected root changed before removal: ' + release)
            write_receipt(evidence_fd, release + '-started.json', encoded({
                'at': utc(), 'release': release, 'files': len(record['selected']),
                'metadataSha256': manifest_sha}) + b'\n')
            progress[release] = 0
            progress[release] = remove_selected(root_fds[release], record)
            require(git_guard(roots[release]) == record['git']
                    and sibling_receipts(context, release) == record['receipts'],
                    'Git data or a retained receipt changed: ' + release)
            write_receipt(evidence_fd, release + '-completed.json', encoded({
                'at': utc(), 'release': release, 'removedFiles': progress[release],
                'allocatedBytes': record['selectedAllocatedBytes'], 'receiptsVerified': True}) + b'\n')
            emit('working-files-retired', release=release, removed=progress[release],
                 allocatedBytes=record['selectedAllocatedBytes'])
        require(secure_read(context.config, 65536) == config_before and secure_read(context.state) == state_before,
                'Lifecycle config or state changed during removal')
        after = protected_pair(context, runtime, lock, binding)
        require(after == before, 'Live or rollback proof differs after cleanup')
        result = {'ok': True, 'at': utc(), 'mode': mode, 'metadataSha256': manifest_sha, 'intentSha256': intent_sha,
                  'removedFiles': progress, 'workingFileAllocatedBytes': total, 'headroomBefore': headroom_before,
                  'headroomAfter': measure(context), 'verifiedPair': after['pair'],
                  'rollbackVerification': 'installed-native-current-and-previous-archive-root-source-provenance',
                  'gitDirectoriesAndReceiptsPreserved': True, 'metadataPath': str(evidence / 'ui-metadata.json.gz')}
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
        if evidence_fd is not None:
            os.close(evidence_fd)
        for fd in root_fds.values():
            os.close(fd)
        if lock is not None:
            fcntl.flock(lock, fcntl.LOCK_UN)
            os.close(lock)


def main():
    require(len(sys.argv) == 2 and sys.argv[1] in ('inventory', 'check', 'apply'),
            'usage: scratch_working_files.py inventory|check|apply')
    run(sys.argv[1], default_context())


if __name__ == '__main__':
    main()
