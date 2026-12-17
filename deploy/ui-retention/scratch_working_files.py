#!/usr/bin/env python3
"""Remove verified working files from six superseded UI source checkouts.

The scope is fixed in this file: the staging source checkouts of six releases
that are neither live nor rollback. Folders, each checkout's .git data,
receipt-named files and every sibling receipt stay. `inventory` and `check` only
read. `apply` removes, and only after every check below passes under the
deployment lock. An earlier version cleared two other releases on 2026-12-15.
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
CONFIG_SHA = '427c7343dbbe1fbd8cfcfde73d20505d851752e2c65ab10a759ee6ace08fcfe4'
HOST_ADDRESS = '77.42.91.106'
EXPECTED_PAIR = {'current': '416c2c1e5d99-20261215T221008Z', 'previous': '0b5182fbb954-20261212T022750Z'}
EVIDENCE_NAME = 'ui-scratch-working-files-20261217-six-checkouts-v1'
NOVEMBER = {'sha256': 'ba7c4907f6af316c52cf079efe85785beecb07ba6b5d337b2119a6685c25fe81',
            'entryCount': 6102, 'regularBytes': 160920686}
CURRENT = {'sha256': '76749e0eaf3fea00ad548c013ae187990bdc2ce66eaa2d012a361d36afa0c1d2',
           'entryCount': 6615, 'regularBytes': 165362787}
# Each release: the sealed admission record of the later release that names it,
# the stream receipt written when its checkout was received, and the exact
# content of the checkout. Their managed archives are already retired.
RELEASES = {
    'c3969c39c2b2-20261101T051206Z': {
        'commit': 'c3969c39c2b2f0d8dc927c868dfd52b977ce0a34', 'tree': 'a719c6b8729c1df25fdcc0ed9f94faa6ff7b2758',
        'record': 'audit30-policy-admission-release-54088ca155bc-20261103T032112Z.json',
        'recordSha256': '910b4232f582eb0ac4c23411d38cbf3b90d3c095d4ad60cb06d4f1cddf08d8f3',
        'dependency': NOVEMBER, 'archiveSha256': '76df8014d1b11662589516961c8da067c9c935305802c23065dadad9c4bfcdbb',
        'compressedBytes': 150020109, 'inode': 554225, 'mode': 0o700, 'entries': 9060,
        'contentSha256': '0aa038661ab8f258df608b21606d74b58c1e82ce328b4cabee7d27367999c491'},
    '1042efea2aa1-20261112T074918Z': {
        'commit': '1042efea2aa141383f5b400d27cc7d3bc3f3d9a1', 'tree': '2e32f602d04d282eca53604caea79d0c62e6a452',
        'record': 'audit30-policy-admission-release-e2669bc1fd32-20261112T163804Z.json',
        'recordSha256': '14599bc9f168376980959d1d82e653ff935c01ca404198933da8d275f239dedf',
        'dependency': NOVEMBER, 'archiveSha256': 'fdc47dd39766b7b79aa7211c13028736c64eeb2f9683f54e8a6a5411c35a16ed',
        'compressedBytes': 147487032, 'inode': 555418, 'mode': 0o700, 'entries': 9212,
        'contentSha256': '403ca693d28f860b5445fc807ce8307e38f71ce05ce39a9466bce92de4236cfe'},
    'c22e585baa9d-20261116T013245Z': {
        'commit': 'c22e585baa9ddb60aa3ce38a8a117d04a4815fe1', 'tree': '39e9cb661e4c1cbd07ed8c5ff8f2b95ff00e749a',
        'record': 'audit30-policy-admission-release-1996225ce530-20261116T190348Z.json',
        'recordSha256': '1271b4bb6110f76a0be15d29dbec6d363e2f00e41c08c8323ad7c9e3e6011bc2',
        'dependency': CURRENT, 'archiveSha256': 'be2a0cc099cd43f88af5d6bc216a10572dc338eba8cff5708cde6149c242a64a',
        'compressedBytes': 147157957, 'inode': 538504, 'mode': 0o700, 'entries': 9899,
        'contentSha256': '8816fd4d9e075de488202886bfb63f91ad85c23e62942ba04c72a744ab903eaf'},
    '2084747c3f8c-20261118T181547Z': {
        'commit': '2084747c3f8c2a9928b0698254641b312edf1d1d', 'tree': 'cc5119d6a09c12aa642c901a0183feea40532f34',
        'record': 'audit30-policy-admission-release-9b202c66062b-20261204T223002Z.json',
        'recordSha256': '8d7122853fc18a6abd3ab604c33ad620817ece16ebbcc6a8d9ca91e8f5b39afe',
        'dependency': CURRENT, 'archiveSha256': '87383d620e79b8cf7da73c816d96e8e46d24318d776a4957d86dc3e0c4ebeb7d',
        'compressedBytes': 147630852, 'inode': 514100, 'mode': 0o700, 'entries': 9946,
        'contentSha256': '296500993e1b72f9f8cda7b0fc055c411375593795e9c1346cbedf5650008aac'},
    '9b202c66062b-20261204T223002Z': {
        'commit': '9b202c66062b29138cdc96033176298af2b1a888', 'tree': '895ba4de7dd951d35ea4b5b403f64f1ad8ac1648',
        'record': 'audit30-policy-admission-release-11996fcd6b07-20261206T010816Z.json',
        'recordSha256': '350d0131f61c5658b80accab0d4651466c43f0a0fd912fcc9876d922b6c1ef37',
        'dependency': CURRENT, 'archiveSha256': '701a3be79d0057f849eafa7ef57bed64af27484d2d74c32d1b8fe1520ba314d0',
        'compressedBytes': 163617136, 'inode': 528579, 'mode': 0o700, 'entries': 10293,
        'contentSha256': '7d049982cfa77947b811260f2fc965c31b9b55bb8ca5d5dd99dd7103802ad880'},
    'a2f7de9792d6-20261211T202413Z': {
        'commit': 'a2f7de9792d68671fe8e1ff137443441e0cd96c3', 'tree': 'e0581c7bc6230a478d817c89f16047e928b57046',
        'record': 'audit30-policy-admission-release-0b5182fbb954-20261212T022750Z.json',
        'recordSha256': '86146a2904a4f736c2fe44ec17deafc814c85bb3d2322b01c1535ac72a83a983',
        'dependency': CURRENT, 'archiveSha256': 'c76f6d206b1d1e7bf01d5f0cd154d41c19cd79186f893938d76f249baa49b0f4',
        'compressedBytes': 160535312, 'inode': 543019, 'mode': 0o700, 'entries': 10320,
        'contentSha256': 'a7f47a0abd90939a279e07f2c92760305c7b9c6d8a846f8986b4121f35cc1822'},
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
                    'scope': 'Source checkouts of six superseded releases, except .git and receipt paths. '
                             'Directories stay.',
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
