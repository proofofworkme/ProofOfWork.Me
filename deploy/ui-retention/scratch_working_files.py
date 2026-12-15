#!/usr/bin/env python3
"""Remove verified duplicate working files from two superseded UI staging inputs.

The scope is fixed in this file: the source checkouts and surface bundles of two
releases that are neither live nor rollback. Folders, each checkout's .git data,
receipt-named files and every sibling receipt stay. `inventory` and `check` only
read. `apply` removes, and only after every check below passes under the
deployment lock.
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
import tarfile
import time
import types

SCRATCH = pathlib.Path('/var/tmp/proofofwork-deploy')
BACKUPS = pathlib.Path('/var/backups/proofofwork-ui')
CONFIG = pathlib.Path('/etc/proofofwork-retention/ui-lifecycle.json')
STATE = pathlib.Path('/var/lib/proofofwork-ui-retention/state.json')
LOCK = pathlib.Path('/run/proofofwork-ui/deploy.lock')
CONFIG_SHA = '8ce8ab0eb218d062f06a9bc85e117f9cf72334f4e64b0582308b4fe023658cab'
HOST_ADDRESS = '77.42.91.106'
EXPECTED_PAIR = {'current': '0b5182fbb954-20261212T022750Z', 'previous': 'a2f7de9792d6-20261211T202413Z'}
EVIDENCE_NAME = 'ui-scratch-working-files-20261215-two-releases-v1'
DEPENDENCY = {'sha256': '76749e0eaf3fea00ad548c013ae187990bdc2ce66eaa2d012a361d36afa0c1d2',
              'entryCount': 6615, 'regularBytes': 165362787}
# Each release: the stream receipts written when its inputs were received, the
# managed archive recorded in its manifest, and the exact content of both trees.
RELEASES = {
    'dfc6a98a4de6-20261211T041635Z': {
        'commit': 'dfc6a98a4de6bdcd4b8b52156ddbfcd0cc754704', 'tree': '823f9f5833a5a4ec6bc77cff524fd021d26b3672',
        'manifestRoot': 'proofofwork-www-pre-a2f7de9792d6-20261211T202413Z',
        'managedArchiveSha256': '65280f7f7f3fad9f599fee856df3bccdd38208cdc98406b51b04008f3994a56d',
        'source': {'archiveSha256': '19fcead7a7261b75f27bb7f338a86d10328d0c0693a20032a56d2aacf5093b49',
                   'compressedBytes': 158666242, 'inode': 798773, 'mode': 0o700,
                   'entries': 10317,
                   'contentSha256': '6c713e2c4a0742f11b5a982ef41afd252e63b14f30c3af1189098f47848c7f81'},
        'surfaces': {'archiveSha256': 'd1a02611678c6f91358eebc4ad008e0ba0bd682d9d6f4b9700dea3056dca0826',
                     'compressedBytes': 331327294, 'inode': 797413, 'mode': 0o755,
                     'entries': 2508,
                     'contentSha256': 'f811daa98a8a777372fb8a6a50ad98621de7fe24cc25a8e44e8461a5a55a5517'},
    },
    'bffb1db58e8a-20261210T095302Z': {
        'commit': 'bffb1db58e8a8caa4e9bab1fe78272b1ec4ef7a2', 'tree': '40a5f20d40b240664c169d230e6fad5737b47f73',
        'manifestRoot': 'proofofwork-www-pre-dfc6a98a4de6-20261211T041635Z',
        'managedArchiveSha256': '2d67c930f7534f43c09fbfe0402219bafd2ec1456a46d823f1f0fe25b8241425',
        'source': {'archiveSha256': '09c2e404f229c6dd4477955a387b453da00f983baa364c243a61e18889e94945',
                   'compressedBytes': 158184715, 'inode': 548135, 'mode': 0o700,
                   'entries': 10317,
                   'contentSha256': 'b9db40bc75c013142bf8c7e219259f6b77678b44b62f91dd0047ac10496e13a1'},
        'surfaces': {'archiveSha256': '48e733082ee536234a69b85a44444f54464b0caf810ec3d591d5bd03dcd96d07',
                     'compressedBytes': 331333741, 'inode': 511585, 'mode': 0o755,
                     'entries': 2508,
                     'contentSha256': '8b071f14efa13f8d87db0e4ba470eee87f0f52bdcc39d0a763317ba4b894a860'},
    },
}
KINDS = ('source', 'surfaces')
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


def target_path(context, release, kind):
    return context.scratch / ('proofofwork-ui-%s-%s' % (kind, release))


def tree_inventory(root_fd, kind, full=True):
    """Every entry below the root, read through directory descriptors only."""
    entries = {}
    root_dev = os.fstat(root_fd).st_dev
    owner = os.geteuid()

    def visit(fd, prefix):
        for name in sorted(os.listdir(fd)):
            if kind == 'source' and not prefix and name == '.git':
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
                require(kind == 'surfaces' or details.st_nlink == 1,
                        'File has an additional hard link: ' + relative)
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


def internal_links(entries):
    """Hard links are allowed only between names inside the same bundle."""
    names = collections.Counter(identity[:2] for kind, identity, _ in entries.values() if kind == 'f')
    for path, (kind, identity, _) in entries.items():
        require(kind != 'f' or names[identity[:2]] == identity[5], 'File is linked outside its bundle: ' + path)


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


def stream_receipt(context, release, kind):
    return context.scratch / ('audit5-stream-%s-%s.json' % (kind, release))


def sibling_receipts(context, release):
    """Every receipt and plan beside the two trees; none of them may change."""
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


def release_manifest(context, release, pin):
    raw = secure_read(context.backups / 'rollback-roots' / pin['manifestRoot'] / '.proofofwork-ui-release', 65536)
    fields = dict(line.split('=', 1) for line in raw.decode().splitlines() if '=' in line)
    require(fields.get('release_id') == release and fields.get('commit') == pin['commit']
            and fields.get('source_tree') == pin['tree']
            and fields.get('archive_sha256') == pin['managedArchiveSha256']
            and fields.get('archive_payload_model') == 'surfaces-v1'
            and fields.get('source_dependency_model') == 'node-modules-recursive-v1'
            and fields.get('source_dependency_sha256') == DEPENDENCY['sha256']
            and fields.get('source_dependency_entry_count') == str(DEPENDENCY['entryCount'])
            and fields.get('source_dependency_bytes') == str(DEPENDENCY['regularBytes']),
            'Retained manifest differs for ' + release)
    return fields


def managed_archive_files(context, release, pin):
    """SHA-256 of every regular member of the retained managed release archive."""
    path = context.backups / 'releases' / ('proofofwork-ui-release-' + release + '.tgz')
    details = path.lstat()
    require(path.resolve(strict=True) == path and stat.S_ISREG(details.st_mode)
            and details.st_uid == os.geteuid() and not details.st_mode & 0o7022, 'Unsafe managed archive')
    members = {}
    with os.fdopen(os.open(path, READ_FLAGS), 'rb') as stream:
        require(hashlib.file_digest(stream, 'sha256').hexdigest() == pin['managedArchiveSha256'],
                'Managed archive digest differs for ' + release)
        stream.seek(0)
        with tarfile.open(fileobj=stream, mode='r|gz') as archive:
            for member in archive:
                require(len(members) < 4 * ENTRY_LIMIT and not member.name.startswith('/')
                        and '..' not in member.name.split('/'), 'Unexpected managed archive member')
                if member.isfile():
                    members[member.name.rstrip('/')] = (hashlib.file_digest(archive.extractfile(member), 'sha256')
                                                        .hexdigest(), member.size, member.mode & 0o7777)
        require(stable(os.fstat(stream.fileno())) == stable(details), 'Managed archive changed while reading')
    return members


def qualify(context, release, kind, fd, members, runtime, derive):
    """All content checks for one tree; returns its inventory record."""
    pin = RELEASES[release]
    scope = pin[kind]
    path = target_path(context, release, kind)
    initial = ident(os.fstat(fd))
    require(initial[0] == context.scratch.stat().st_dev and stat.S_IMODE(initial[2]) == scope['mode']
            and initial[3] == os.geteuid() and stable(path.lstat()) == stable(initial)
            and (derive or context.pin_inodes is False or initial[1] == scope['inode']),
            'Selected root identity changed: ' + path.name)
    receipt = json.loads(secure_read(stream_receipt(context, release, kind)))
    require(receipt.get('status') == 'verified' and receipt.get('kind') == kind
            and receipt.get('releaseId') == release and receipt.get('extractedRoot') == str(path)
            and receipt.get('archiveSha256') == scope['archiveSha256']
            and receipt.get('compressedBytes') == scope['compressedBytes'],
            'Stream receipt disagrees for ' + path.name)
    record = {'root': str(path), 'rootIdentity': initial}
    if kind == 'source':
        record['git'] = git_guard(path)
        head, tree = git_identity(path)
        require(record['git']['HEAD'] == head == pin['commit'] and tree == pin['tree'],
                'Checkout commit or tree differs for ' + release)
        if runtime is not None:
            dependency = runtime.S.dependency_fingerprint(runtime.S.snapshot(path, links=True))
            require({key: dependency[key] for key in DEPENDENCY} == DEPENDENCY,
                    'Installed dependencies differ from release provenance for ' + release)
    entries = tree_inventory(fd, kind)
    if kind == 'surfaces':
        internal_links(entries)
        for name, (entry, identity, digest) in entries.items():
            require(entry != 's', 'Surface bundle holds a symbolic link: ' + name)
            require(entry != 'f' or members.get(name) == (digest, identity[6], stat.S_IMODE(identity[2])),
                    'Surface file differs from the managed archive: ' + name)
    content = canonical(entries)
    require(derive or (len(entries) == scope['entries'] and content == scope['contentSha256']),
            'Tree content differs from its reviewed pin: ' + path.name)
    require(stable(os.fstat(fd)) == stable(initial) and stable(path.lstat()) == stable(initial),
            'Selected root changed during inventory: ' + path.name)
    selected = sorted(name for name, value in entries.items() if value[0] != 'd' and not preserve(name))
    inodes = {entries[name][1][:2]: entries[name][1][7] * 512 for name in selected}
    record.update(entries=entries, selected=selected, entryCount=len(entries), contentSha256=content,
                  keptFiles=sum(value[0] != 'd' and preserve(name) for name, value in entries.items()),
                  selectedAllocatedBytes=sum(inodes.values()))
    return record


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


def remove_selected(root_fd, record, kind):
    entries, removed = record['entries'], 0
    by_parent = collections.defaultdict(list)
    for path in record['selected']:
        parent, _, name = path.rpartition('/')
        by_parent[parent].append((name, path))
    seen = collections.Counter()
    for parent, names in by_parent.items():
        fd = open_directory(root_fd, parent, entries)
        try:
            for name, path in names:
                entry, identity, _ = entries[path]
                require(name != '.git' and not preserve(path) and entry in ('f', 's'), 'Refusing protected path')
                details = ident(os.stat(name, dir_fd=fd, follow_symlinks=False))
                # Earlier unlinks of the same inode lower its link count and move its change time.
                expected = identity[:5] + (identity[5] - seen[identity[:2]],) + identity[6:8]
                require(details[:8] == expected and details[9] == identity[9]
                        and (seen[identity[:2]] or details[10] == identity[10]),
                        'Verified unlink identity changed: ' + path)
                os.unlink(name, dir_fd=fd)
                seen[identity[:2]] += 1
                removed += 1
            os.fsync(fd)
        finally:
            os.close(fd)
    remaining = tree_inventory(root_fd, kind, full=False)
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
    return types.SimpleNamespace(scratch=SCRATCH, backups=BACKUPS, config=CONFIG, state=STATE, pin_inodes=True,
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
    targets = [(release, kind) for release in RELEASES for kind in KINDS]
    roots = {target: target_path(context, *target) for target in targets}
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
            release_manifest(context, release, pin)
            members = managed_archive_files(context, release, pin)
            receipts = sibling_receipts(context, release)
            for kind in KINDS:
                fd = root_fds[release, kind] = os.open(roots[release, kind], DIR_FLAGS)
                record = qualify(context, release, kind, fd, members, runtime, derive)
                record['receipts'] = receipts
                records[release, kind] = record
                emit('tree-qualified', release=release, kind=kind, inode=record['rootIdentity'][1],
                     entries=record['entryCount'], contentSha256=record['contentSha256'],
                     selectedFiles=len(record['selected']), keptFiles=record['keptFiles'],
                     allocatedBytes=record['selectedAllocatedBytes'])
        total = sum(record['selectedAllocatedBytes'] for record in records.values())
        if mode != 'apply':
            emit('complete', mode=mode, removedFiles=0, wouldFreeBytes=total, headroom=headroom_before,
                 pair=before['pair'] if before else None)
            return {'ok': True, 'mode': mode, 'wouldFreeBytes': total,
                    'pins': {'%s %s' % target: [record['rootIdentity'][1], record['entryCount'], record['contentSha256']]
                             for target, record in records.items()}}
        require(secure_read(context.config, 65536) == config_before and secure_read(context.state) == state_before,
                'Lifecycle state changed during qualification')
        manifest = {'schema': 'pow-ui-scratch-working-file-retirement-metadata-v2', 'recordedAt': utc(),
                    'scope': 'Two superseded releases: source checkouts except .git and receipt paths, and surface '
                             'bundle files. Directories stay.',
                    'identityFields': IDENTITY_FIELDS, 'entryFields': ['kind', 'identity', 'sha256OrSymlinkTarget'],
                    'protectedPair': before, 'headroomBefore': headroom_before, 'referenceCheck': references,
                    'trees': {'%s %s' % target: record for target, record in records.items()}}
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
        for target, record in records.items():
            release, kind = target
            label = '%s-%s' % target
            runtime.S.require_execution_lock(lock, runtime.layout, binding)
            require(stable(os.fstat(root_fds[target])) == stable(record['rootIdentity'])
                    and stable(roots[target].lstat()) == stable(record['rootIdentity']),
                    'Selected root changed before removal: ' + label)
            write_receipt(evidence_fd, label + '-started.json', encoded({
                'at': utc(), 'release': release, 'kind': kind, 'files': len(record['selected']),
                'metadataSha256': manifest_sha}) + b'\n')
            progress[label] = 0
            progress[label] = remove_selected(root_fds[target], record, kind)
            require((kind != 'source' or git_guard(roots[target]) == record['git'])
                    and sibling_receipts(context, release) == record['receipts'],
                    'Git data or a retained receipt changed: ' + label)
            write_receipt(evidence_fd, label + '-completed.json', encoded({
                'at': utc(), 'release': release, 'kind': kind, 'removedFiles': progress[label],
                'allocatedBytes': record['selectedAllocatedBytes'], 'receiptsVerified': True}) + b'\n')
            emit('working-files-retired', release=release, kind=kind, removed=progress[label],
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
