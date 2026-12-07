#!/usr/bin/python3 -I
"""Publish one verified archive of the node's current runtime; delete nothing.

The daily release check needs a retained archive whose provenance records the
live runtime's exact fingerprint. Scoped rollouts normally publish one; this
tool does only that step for a runtime whose source acceptance is already
current. It reuses the reviewed source verifier, dependency check and archive
controller already installed on the node, refuses when an archive already
covers the runtime, and never retires an older archive or touches the runtime.
"""
import datetime
import fcntl
import hashlib
import json
import os
from pathlib import Path
import re
import stat
import subprocess
import sys

ROOT = Path('/opt/proofofwork-api')
BASE = Path('/data/proofofwork-release-backups')
MANAGED = BASE / 'managed'
LOCK = Path('/run/proofofwork-audit29-ops.lock')
TEMPLATE = BASE / 'restart-readiness-archive-controller-20261022.py'
TEMPLATE_SHA = 'd4c1e87e47e369104603c457a1ab6ceb90443488ad6d2b92c7246b29e563d04e'
VERIFIER = Path('/usr/local/sbin/proofofwork-node-overlay-source-health')
VERIFIER_SHA = 'e93bdaebcdf8af0a13c04e00bc5ca5cefadf3662ae08ecf6e55888008ebba4ea'
DEPENDENCY = '/usr/local/sbin/proofofwork-node-dependency-custody-health'
RELEASE_HEALTH = '/usr/local/sbin/proofofwork-node-release-health'
OWNER_UID = 0
MAX_RUNTIME_BYTES = 8 * 1024**3
MIN_FREE_BYTES = 4 * 1024**3


def need(ok, message):
    if not ok:
        raise ValueError(message)


def sha(raw):
    return hashlib.sha256(raw).hexdigest()


def identity(info):
    return (info.st_dev, info.st_ino, info.st_mode, info.st_uid, info.st_gid,
            info.st_nlink, info.st_size, info.st_mtime_ns, info.st_ctime_ns)


def read(path, expected=None):
    info = path.lstat()
    need(path.resolve(strict=True) == path and stat.S_ISREG(info.st_mode) and info.st_uid == OWNER_UID and
         not info.st_mode & 0o7022 and info.st_nlink == 1 and info.st_size <= 32 * 1024**2, 'Unsafe file: ' + str(path))
    with os.fdopen(os.open(path, os.O_RDONLY | os.O_NOFOLLOW), 'rb') as stream:
        need(identity(os.fstat(stream.fileno())) == identity(info), 'Changed on open')
        raw = stream.read()
    need(identity(path.lstat()) == identity(info), 'Changed after read')
    need(expected is None or sha(raw) == expected, 'Reviewed tool differs: ' + str(path))
    return raw


def file_sha(path):
    digest = hashlib.sha256()
    with os.fdopen(os.open(path, os.O_RDONLY | os.O_NOFOLLOW), 'rb') as stream:
        while chunk := stream.read(1024**2):
            digest.update(chunk)
    return digest.hexdigest()


def save(path, raw):
    with os.fdopen(os.open(path, os.O_CREAT | os.O_EXCL | os.O_WRONLY | os.O_NOFOLLOW, 0o600), 'wb') as stream:
        stream.write(raw); stream.flush(); os.fsync(stream.fileno())


def sync_dir(path):
    fd = os.open(path, os.O_DIRECTORY)
    try:
        os.fsync(fd)
    finally:
        os.close(fd)


def load(path, digest, name):
    namespace = {'__name__': name, '__file__': str(path)}
    exec(compile(read(path, digest), str(path), 'exec'), namespace)
    return namespace


def source_verified():
    result = load(VERIFIER, VERIFIER_SHA, 'reviewed_source_verifier')['verify']()
    need(result.get('ok') is True, 'Source acceptance is not current')
    return result


def dependencies_verified():
    done = subprocess.run(['/usr/bin/python3', '-I', '-B', DEPENDENCY], capture_output=True, text=True,
                          check=True, timeout=30)
    need(json.loads(done.stdout)['ok'] is True, 'Dependency custody failed')


def release_health():
    done = subprocess.run([RELEASE_HEALTH], capture_output=True, text=True, timeout=120)
    return {'exitCode': done.returncode, 'output': (done.stdout + done.stderr)[-1500:]}


def commit_time():
    return subprocess.check_output(['git', '-c', f'safe.directory={ROOT}', '-C', str(ROOT),
                                    'show', '-s', '--format=%cI', 'HEAD'], text=True, timeout=30).strip()


def write_archive(archive):
    with archive.open('xb') as stream:
        archive.chmod(0o600)
        subprocess.run(['tar', '--format=pax', '--acls', '--xattrs', '--numeric-owner', '--hard-dereference',
                        '-czf', '-', '-C', str(ROOT.parent), ROOT.name], stdout=stream, check=True, timeout=600)
        stream.flush(); os.fsync(stream.fileno())


def covered(runtime_sha):
    """Names of retained archives whose provenance already records this runtime."""
    names = []
    for sidecar in sorted(MANAGED.glob('proofofwork-node-release-*.tgz.provenance')):
        fields = dict(line.split('=', 1) for line in read(sidecar).decode().splitlines() if '=' in line)
        if fields.get('runtime_sha256') == runtime_sha:
            names.append(sidecar.name[:-len('.provenance')])
    return names


def publish(stamp):
    need(re.fullmatch(r'[0-9]{8}T[0-9]{6}Z', stamp), 'Invalid stamp')
    lock_info = LOCK.lstat()
    need(stat.S_ISREG(lock_info.st_mode) and lock_info.st_uid == OWNER_UID and not lock_info.st_mode & 0o7022,
         'Unsafe operations lock')
    with os.fdopen(os.open(LOCK, os.O_RDONLY | os.O_NOFOLLOW), 'rb') as locked:
        fcntl.flock(locked, fcntl.LOCK_EX | fcntl.LOCK_NB)
        managed = MANAGED.stat()
        need(MANAGED.resolve(strict=True) == MANAGED and managed.st_uid == OWNER_UID and not managed.st_mode & 0o7022,
             'Unsafe managed directory')
        free = os.statvfs(MANAGED)
        need(free.f_bavail * free.f_frsize > MIN_FREE_BYTES + MAX_RUNTIME_BYTES, 'Insufficient headroom')
        source = source_verified(); dependencies_verified()
        template = load(TEMPLATE, TEMPLATE_SHA, 'reviewed_archive_controller')
        before = template['live_model']()
        count, total, runtime_sha = before.split('\t')
        need(0 < int(total) < MAX_RUNTIME_BYTES and int(count) > 0 and re.fullmatch('[0-9a-f]{64}', runtime_sha),
             'Unbounded runtime')
        need(not covered(runtime_sha), 'A retained archive already covers this runtime')
        name = 'proofofwork-node-release-' + source['baselineHead'][:12] + '-accepted-overlays-' + stamp + '.tgz'
        final = MANAGED / name
        need(not any(os.path.lexists(str(final) + suffix) for suffix in ('', '.sha256', '.provenance')),
             'Archive destination exists')
        custody = BASE / ('runtime-archive-' + source['baselineHead'][:12] + '-' + stamp)
        custody.mkdir(mode=0o700)
        archive, created = custody / name, []
        try:
            write_archive(archive)
            need(template['archive_model'](archive) == before and template['live_model']() == before,
                 'Archive and runtime differ')
            need(source_verified() == source, 'Source acceptance changed during archive')
            digest = file_sha(archive)
            fields = {'format': 'proof-of-work-node-release-provenance-v2', 'archive': name,
                      'archive_sha256': digest, 'archive_bytes': archive.stat().st_size,
                      'commit': source['baselineHead'], 'tree': source['baselineTree'],
                      'runtime_entry_count': count, 'runtime_bytes': total, 'runtime_sha256': runtime_sha,
                      'commit_time': commit_time(),
                      'recorded_at': datetime.datetime.now(datetime.timezone.utc).isoformat()}
            for suffix, raw in (('.sha256', (digest + '  ' + name + '\n').encode()),
                                ('.provenance', ''.join(f'{k}={v}\n' for k, v in fields.items()).encode())):
                save(Path(str(final) + suffix), raw); created.append(Path(str(final) + suffix))
            os.rename(archive, final); sync_dir(MANAGED)
        except BaseException:
            for path in [archive, *created]:
                if os.path.lexists(path):
                    os.unlink(path)
            custody.rmdir()
            raise
        health = release_health()
        result = {'ok': health['exitCode'] == 0, 'archive': str(final), 'archiveBytes': fields['archive_bytes'],
                  'archiveSha256': digest, 'runtimeSha256': runtime_sha, 'runtimeEntryCount': int(count),
                  'runtimeBytes': int(total), 'baselineHead': source['baselineHead'],
                  'overlayCount': source.get('overlayCount'), 'acceptedListSha256': source.get('manifestSha256'),
                  'receipt': str(custody / 'completion.json'), 'releaseHealth': health,
                  'olderArchivesRetired': [], 'runtimeSourceModified': False, 'localBackupCreated': False,
                  'completedAt': datetime.datetime.now(datetime.timezone.utc).isoformat()}
        save(custody / 'completion.json', (json.dumps(result, indent=2, sort_keys=True) + '\n').encode())
        sync_dir(custody)
        return result


def main(argv):
    try:
        need(argv == ['--publish-current-runtime'], 'usage: --publish-current-runtime')
        need(os.geteuid() == OWNER_UID and sys.flags.isolated, 'Isolated root required')
        result = publish(datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%dT%H%M%SZ'))
        print(json.dumps(result))
        return 0 if result['ok'] else 1
    except Exception as error:
        print(json.dumps({'ok': False, 'errorClass': type(error).__name__, 'error': str(error)}))
        return 2


if __name__ == '__main__':
    raise SystemExit(main(sys.argv[1:]))
