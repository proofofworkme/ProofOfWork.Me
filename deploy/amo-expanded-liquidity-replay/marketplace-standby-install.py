"""Authenticate an exact standby package; install only a new inert layout.

Installation never creates a PostgreSQL slot, starts a service, changes a
user, or modifies an existing file. A partial install is handled explicitly;
nothing is overwritten, removed or rolled back automatically.
"""
import hashlib
import json
import os
from pathlib import Path
import re
import socket
import stat
import sys

FILES = (
    'marketplace-shadow-core-gateway.mjs', 'marketplace-shadow-core-relay.mjs',
    'marketplace-shadow-core-service.mjs', 'marketplace-shadow-core-unit.mjs',
    'marketplace-standby-budget.mjs', 'marketplace-standby-combined-poststop.mjs',
    'marketplace-standby-combined-watchdog.mjs', 'marketplace-standby-managed-hooks.mjs',
    'marketplace-standby-managed-host.mjs', 'marketplace-standby-managed-lock.mjs',
    'marketplace-standby-managed-plan.mjs', 'marketplace-standby-managed-reboot.mjs',
    'marketplace-standby-manager-launch.mjs', 'marketplace-standby-native-hooks.mjs',
    'marketplace-standby-node-service-spec.mjs', 'marketplace-standby-primary-observation.mjs',
    'marketplace-standby-reconcile.service', 'marketplace-standby-runtime.mjs',
    'marketplace-standby-slot-action.mjs', 'marketplace-standby-stop.mjs',
    'marketplace-standby-verified-copy.mjs', 'marketplace-standby-watchdog-host-step.mjs',
)
BOOT = 'marketplace-standby-reconcile.service'
SYSTEMD_BOOT = 'proofofwork-amo-standby-reconcile.service'
HEX = re.compile(r'[a-f0-9]{64}\Z')
OBJECT = re.compile(r'[a-f0-9]{40}\Z')


def require(ok, reason):
    if not ok:
        raise ValueError(reason)


def no_duplicate(pairs):
    val = {}
    for key, item in pairs:
        require(key not in val, 'Duplicate manifest field')
        val[key] = item
    return val


def sha(raw):
    return hashlib.sha256(raw).hexdigest()


def read(path, limit, owner):
    require(path.is_absolute() and path.resolve(strict=True) == path, 'Unexpected stage path')
    fd = os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)
    with os.fdopen(fd, 'rb') as src:
        before = os.fstat(src.fileno())
        require(stat.S_ISREG(before.st_mode) and before.st_nlink == 1
                and 0 < before.st_size <= limit and before.st_uid == owner
                and not before.st_mode & 0o022, 'Unprotected package file')
        raw = src.read(limit + 1)
        identity = lambda st: (st.st_dev, st.st_ino, st.st_mode, st.st_uid, st.st_nlink,
                               st.st_size, st.st_mtime_ns, st.st_ctime_ns)
        require(len(raw) == before.st_size and identity(before) == identity(os.fstat(src.fileno()))
                == identity(path.lstat()), 'Package file changed during verification')
    return raw


def inspect_stage(stage, pin, owner):
    info = stage.lstat()
    require(stage.is_absolute() and stage.resolve(strict=True) == stage
            and stat.S_ISDIR(info.st_mode) and info.st_uid == owner
            and stat.S_IMODE(info.st_mode) == 0o700 and HEX.fullmatch(pin),
            'Stage and receipt must be protected')
    names = sorted(p.name for p in stage.iterdir())
    require(names == sorted((*FILES, 'manifest.json')), 'Unexpected staged package scope')
    manifest_bytes = read(stage / 'manifest.json', 16384, owner)
    require(sha(manifest_bytes) == pin, 'Manifest digest differs')
    receipt = json.loads(manifest_bytes, object_pairs_hook=no_duplicate)
    require(set(receipt) == {'model', 'commit', 'tree', 'entries'}
            and receipt['model'] == 'amo-standby-runtime-package-v1'
            and OBJECT.fullmatch(receipt['commit']) and OBJECT.fullmatch(receipt['tree'])
            and [e['name'] for e in receipt['entries']] == list(FILES), 'Unexpected package receipt')
    payload = {}
    for record in receipt['entries']:
        require(set(record) == {'name', 'bytes', 'sha256'}
                and type(record['bytes']) is int and 0 < record['bytes'] <= 131072
                and HEX.fullmatch(record['sha256']), 'Invalid package file record')
        name = record['name']
        data = read(stage / name, record['bytes'], owner)
        require(len(data) == record['bytes'] and sha(data) == record['sha256'],
                'Package payload hash differs: ' + name)
        payload[name] = data
    require(sorted(p.name for p in stage.iterdir()) == names, 'Staged file scope changed')
    return receipt, payload


def sync_directory(path):
    fd = os.open(path, os.O_DIRECTORY | os.O_RDONLY | os.O_NOFOLLOW)
    try:
        os.fsync(fd)
    finally:
        os.close(fd)


def directory(path, mode, owner):
    path.mkdir(mode=mode)
    path.chmod(mode)
    info = path.lstat()
    require(info.st_uid == owner and path.resolve(strict=True) == path, 'Install directory owner differs')
    sync_directory(path)
    sync_directory(path.parent)


def write_exact(path, value, mode, owner):
    fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, mode)
    with os.fdopen(fd, 'wb') as dest:
        require(os.fstat(dest.fileno()).st_uid == owner, 'Install file owner differs')
        dest.write(value)
        dest.flush()
        os.fchmod(dest.fileno(), mode)
        os.fsync(dest.fileno())
    sync_directory(path.parent)


def layout(prefix):
    return dict(package=prefix/'usr/local/libexec/proofofwork-amo-standby',
                plans=prefix/'etc/proofofwork/amo-standby',
                state=prefix/'var/lib/proofofwork/amo-standby',
                data=prefix/'data/proofofwork-amo-standby',
                boot=prefix/'etc/systemd/system'/SYSTEMD_BOOT)


def install_inert(prefix, receipt, payload, owner):
    paths = layout(prefix)
    parents = {p.parent for p in paths.values()}
    for parent in parents:
        for item in (parent, *[p for p in parent.parents if p != prefix.parent and p.is_relative_to(prefix)]):
            info = item.lstat()
            require(item.resolve(strict=True) == item and stat.S_ISDIR(info.st_mode)
                    and info.st_uid == owner and not info.st_mode & 0o022,
                    'Protect or provision the native install parent first')
    require(all(not os.path.lexists(path) for path in paths.values()),
            'Native standby layout already exists; reconcile, do not overwrite')
    for name, mode in [('package', 0o755), ('plans', 0o700), ('state', 0o755), ('data', 0o755)]:
        directory(paths[name], mode, owner)
    for name, mode in [('runs', 0o700), ('runconf', 0o755)]:
        directory(paths['state']/name, mode, owner)
    write_exact(paths['state']/'plan.lock', b'', 0o600, owner)
    for name in FILES:
        if name != BOOT:
            write_exact(paths['package']/name, payload[name], 0o644, owner)
    write_exact(paths['boot'], payload[BOOT], 0o644, owner)
    result = {'model': 'amo-standby-inert-install-v1', 'commit': receipt['commit'], 'tree': receipt['tree'],
              'bootUnitSha256': sha(payload[BOOT]), 'bootUnitEnabled': False, 'copyStarted': False}
    write_exact(paths['state']/'installed.json', (json.dumps(result, sort_keys=True)+'\n').encode(), 0o600, owner)
    return result


def main(args):
    require(sys.flags.isolated and sys.dont_write_bytecode and len(args) == 3,
            'Use native isolated Python with an exact package path and digest')
    action, name, want = args
    require(action in ('verify', 'install-inert'), 'Unsupported standby installer action')
    owner = os.geteuid()
    if action == 'install-inert':
        require(owner == os.getegid() == 0 and socket.gethostname() == 'pow-bitcoin-01'
                and re.fullmatch(r'/var/tmp/proofofwork-amo-bootstrap\.[a-f0-9]{16}', name),
                'Inert installation requires root and the protected Node staging scope')
    receipt, payload = inspect_stage(Path(name), want, owner)
    if action == 'verify':
        return {'verified': True, 'commit': receipt['commit'], 'tree': receipt['tree'],
                'bootUnitSha256': sha(payload[BOOT]), 'copyStarted': False}
    os.umask(0o077)
    return install_inert(Path('/'), receipt, payload, owner)


if __name__ == '__main__':
    try:
        print(json.dumps(main(sys.argv[1:]), sort_keys=True))
    except (ValueError, OSError, TypeError, KeyError) as error:
        print(f'Standby package refused: {error}', file=sys.stderr)
        sys.exit(2)
