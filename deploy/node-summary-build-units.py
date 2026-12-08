#!/usr/bin/python3 -I
"""Install, switch to and roll back the canonical summary-build process.

Every step is planned read-only first; `apply` reads the reviewed plan on
stdin, derives it again and acts only when both are identical.

    plan build-service | worker-switch | observation-health | rollback
    apply

build-service       installs proofofwork-api-summary-build.service with links
                    to every drop-in of the public API plus the role drop-in,
                    checks the resulting environment, then starts it. The
                    public API and the worker are not touched.
worker-switch       installs the worker drop-in and restarts only the worker.
observation-health  replaces the installed observation health script with this
                    checkout's bytes and keeps the previous bytes beside it.
rollback            removes the worker drop-in, restarts the worker, then
                    stops and disables the build process. Its files stay.

A step that fails removes what it created and returns the unit it touched to
its earlier configuration. No source file, database or setting is changed.
"""
import datetime
import hashlib
import http.client
import json
import os
from pathlib import Path
import pwd
import shlex
import stat
import subprocess
import sys
import time

HERE = Path(__file__).resolve().parent
SYSTEMD = Path('/etc/systemd/system')
RUNTIME = Path('/opt/proofofwork-api')
HEALTH = Path('/usr/local/sbin/proofofwork-api-observation-health')
CACHE = Path('/data/proofofwork-api-summary-build-cache')
API, BUILD, WORKER = 'proofofwork-api.service', 'proofofwork-api-summary-build.service', 'proofofwork-indexer-worker.service'
ROLE_NAME, WORKER_NAME = 'zzzzzzzzzzzz-summary-build-role.conf', '60-summary-build.conf'
PORT, BASE = 8082, 'http://127.0.0.1:8082'
BUILD_PATH = '/api/v1/internal/canonical-summary'
ROLE_ENVIRONMENT = {'POW_API_ROLE': 'summary-build', 'HOST': '127.0.0.1', 'PORT': str(PORT),
                    'POW_API_CACHE_DIR': str(CACHE)}
SOURCES = {'unit': 'proofofwork-api-summary-build.service', 'role': 'proofofwork-api-summary-build-role.conf',
           'worker': 'proofofwork-indexer-worker-summary-build.conf', 'health': 'proofofwork-api-observation-health.py'}
ACTIONS = ('build-service', 'worker-switch', 'observation-health', 'rollback')
FORMAT = 'pow-node-summary-build-units-plan-v1'
OWNER_UID = 0
START_WAIT_SECONDS = 180
RESTART_WAIT_SECONDS = 60


def require(condition, message):
    if not condition:
        raise ValueError(message)


def sha(raw):
    return hashlib.sha256(raw).hexdigest()


def read_owned(path, limit=1024**2):
    """A regular single-link file that only the owner can write."""
    info = path.lstat()
    require(stat.S_ISREG(info.st_mode) and info.st_nlink == 1 and info.st_uid == OWNER_UID and
            not info.st_mode & 0o022 and info.st_size <= limit, 'Unsafe file: ' + path.name)
    return path.read_bytes()


def source(key):
    return (HERE / SOURCES[key]).read_bytes()


def systemctl(*args):
    done = subprocess.run(['/usr/bin/systemctl', *args], capture_output=True, text=True, timeout=300)
    require(done.returncode == 0, 'systemctl ' + args[0] + ' failed')
    return done.stdout


def systemctl_quiet(*args):
    """Best effort during cleanup, where the first failure is the one to report."""
    try:
        systemctl(*args)
    except (ValueError, OSError, subprocess.SubprocessError):
        pass


def unit_state(unit):
    done = subprocess.run(['/usr/bin/systemctl', 'show', unit, '-p', 'ActiveState', '-p', 'UnitFileState',
                           '-p', 'MainPID', '-p', 'LoadState'], capture_output=True, text=True, timeout=60)
    return dict(line.split('=', 1) for line in done.stdout.splitlines() if '=' in line)


def environment(unit, names):
    """Only the named values of the unit's effective environment; nothing else is returned."""
    values = {}
    for item in shlex.split(systemctl('show', unit, '-p', 'Environment').partition('=')[2]):
        name, _, value = item.partition('=')
        if name in names:
            values[name] = value
    return values


def probe(path):
    connection = http.client.HTTPConnection('127.0.0.1', PORT, timeout=10)
    try:
        connection.request('GET', path)
        response = connection.getresponse(); response.read(65536)
        return response.status
    except OSError:
        return None
    finally:
        connection.close()


def runtime_owner():
    row = pwd.getpwnam('powadmin')
    return row.pw_uid, row.pw_gid


def durable(path, data, mode=0o644):
    fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, mode)
    with os.fdopen(fd, 'wb') as stream:
        stream.write(data); stream.flush(); os.fchmod(stream.fileno(), mode); os.fsync(stream.fileno())


def shared_drop_ins():
    """Names and one combined hash of the public API's drop-ins; contents never leave this function."""
    folder = SYSTEMD / (API + '.d')
    require(folder.resolve(strict=True) == folder and folder.stat().st_uid == OWNER_UID, 'Unsafe API drop-in folder')
    names = sorted(entry.name for entry in folder.iterdir() if entry.name.endswith('.conf'))
    require(names and all(name < ROLE_NAME for name in names), 'A shared drop-in would sort after the role drop-in')
    digest = sha(json.dumps([[name, sha(read_owned(folder / name))] for name in names]).encode())
    return names, digest


def runtime_supports_split():
    """The installed API and worker sources must already carry the split, or its settings mean nothing."""
    needed = ('server/summary-build-api-base.mjs', 'server/proof-api.mjs', 'scripts/backfill-proof-indexer.mjs')
    require(all((RUNTIME / name).is_file() for name in needed) and
            all(b'summary-build-api-base.mjs' in (RUNTIME / name).read_bytes() for name in needed[1:]),
            'Installed runtime does not carry the summary-build split yet')


def describe(action):
    require(action in ACTIONS, 'Unknown action')
    plan = {'format': FORMAT, 'action': action, 'toolSha256': sha(Path(__file__).read_bytes())}
    unit, folder = SYSTEMD / BUILD, SYSTEMD / (BUILD + '.d')
    worker = SYSTEMD / (WORKER + '.d') / WORKER_NAME
    if action == 'build-service':
        runtime_supports_split()
        require(not os.path.lexists(unit) and not os.path.lexists(folder), 'Build service is already installed')
        require(unit_state(API).get('ActiveState') == 'active', 'Public API is not active')
        require(probe('/health') is None, 'Something already answers on the build port')
        names, digest = shared_drop_ins()
        cache = None
        if os.path.lexists(CACHE):
            info = CACHE.lstat()
            require(stat.S_ISDIR(info.st_mode) and (info.st_uid, info.st_gid) == runtime_owner() and
                    stat.S_IMODE(info.st_mode) == 0o750, 'Unsafe build cache folder')
            cache = 'present'
        plan.update(unitSha256=sha(source('unit')), roleSha256=sha(source('role')), roleDropIn=ROLE_NAME,
                    sharedDropIns=names, sharedDropInsSha256=digest, cacheFolder=str(CACHE), cacheFolderNow=cache,
                    environment=ROLE_ENVIRONMENT)
    elif action == 'worker-switch':
        runtime_supports_split()
        require(not os.path.lexists(worker), 'Worker drop-in is already installed')
        require(unit_state(BUILD).get('ActiveState') == 'active' and probe('/health') == 200 and
                probe('/api/v1/registry') == 404, 'Build process is not serving its role')
        state = unit_state(WORKER)
        require(state.get('ActiveState') == 'active', 'Worker is not active')
        plan.update(workerDropIn=str(worker), workerDropInSha256=sha(source('worker')),
                    workerMainPid=state['MainPID'], buildBase=BASE)
    elif action == 'observation-health':
        before, after = sha(read_owned(HEALTH)), sha(source('health'))
        require(before != after, 'Observation health script is already current')
        plan.update(path=str(HEALTH), beforeSha256=before, afterSha256=after)
    else:
        present = os.path.lexists(worker)
        state = unit_state(BUILD)
        require(present or state.get('ActiveState') == 'active' or state.get('UnitFileState') == 'enabled',
                'Nothing to roll back')
        plan.update(workerDropInSha256=sha(read_owned(worker)) if present else None,
                    workerMainPid=unit_state(WORKER).get('MainPID'), buildActive=state.get('ActiveState'),
                    buildUnitFileState=state.get('UnitFileState'))
    return plan


def wait_for(check, seconds):
    deadline = time.monotonic() + seconds
    while True:
        if check():
            return True
        if time.monotonic() >= deadline:
            return False
        time.sleep(2)


def install_build_service(plan):
    unit, folder, shared = SYSTEMD / BUILD, SYSTEMD / (BUILD + '.d'), SYSTEMD / (API + '.d')
    made_cache = False
    try:
        folder.mkdir(mode=0o755)
        for name in plan['sharedDropIns']:
            os.symlink(shared / name, folder / name)
        durable(folder / ROLE_NAME, source('role'))
        durable(unit, source('unit'))
        if plan['cacheFolderNow'] is None:
            CACHE.mkdir(mode=0o750); made_cache = True
            os.chown(CACHE, *runtime_owner()); os.chmod(CACHE, 0o750)
        systemctl('daemon-reload')
        require(environment(BUILD, set(ROLE_ENVIRONMENT)) == ROLE_ENVIRONMENT,
                'Build process would not start with its own role, port and cache folder')
        public = environment(API, {'POW_API_ROLE', 'POW_API_CACHE_DIR'})
        require('POW_API_ROLE' not in public and public.get('POW_API_CACHE_DIR') not in (None, str(CACHE)),
                'Public API environment is not as expected')
        systemctl('start', BUILD)
        require(wait_for(lambda: probe('/health') == 200, START_WAIT_SECONDS), 'Build process did not become healthy')
        require(probe('/api/v1/registry') == 404, 'Build process serves more than its role')
        require(unit_state(BUILD).get('ActiveState') == 'active', 'Build process is not active')
        systemctl('enable', BUILD)
    except BaseException:
        systemctl_quiet('disable', '--now', BUILD)
        if os.path.lexists(unit):
            unit.unlink()
        if folder.is_dir() and not folder.is_symlink():
            for entry in folder.iterdir():
                entry.unlink()
            folder.rmdir()
        if made_cache and CACHE.is_dir() and not any(CACHE.iterdir()):
            CACHE.rmdir()
        systemctl_quiet('daemon-reload')
        raise
    return {'build': unit_state(BUILD), 'healthStatus': 200, 'otherRouteStatus': 404,
            'environment': environment(BUILD, set(ROLE_ENVIRONMENT))}


def switch_worker(plan):
    path = Path(plan['workerDropIn'])
    try:
        durable(path, source('worker'))
        systemctl('daemon-reload')
        require(environment(WORKER, {'POW_SUMMARY_BUILD_API_BASE'}) == {'POW_SUMMARY_BUILD_API_BASE': BASE},
                'Worker would not use the build process')
        systemctl('restart', WORKER)
        require(wait_for(lambda: unit_state(WORKER).get('ActiveState') == 'active', RESTART_WAIT_SECONDS) and
                unit_state(WORKER).get('MainPID') not in (None, '0', plan['workerMainPid']), 'Worker did not restart')
    except BaseException:
        if os.path.lexists(path):
            path.unlink()
        systemctl_quiet('daemon-reload')
        systemctl_quiet('restart', WORKER)
        raise
    return {'worker': unit_state(WORKER), 'buildHealthStatus': probe('/health')}


def replace_health(plan, stamp):
    info = HEALTH.lstat()
    kept = HEALTH.with_name(HEALTH.name + '.before-' + stamp)
    temp = HEALTH.with_name('.' + HEALTH.name + '.candidate-' + stamp)
    try:
        durable(kept, read_owned(HEALTH), 0o600)
        durable(temp, source('health'), stat.S_IMODE(info.st_mode))
        os.chown(temp, info.st_uid, info.st_gid)
        os.replace(temp, HEALTH)
    finally:
        if os.path.lexists(temp):
            temp.unlink()
    require(sha(read_owned(HEALTH)) == plan['afterSha256'], 'Installed health script differs')
    return {'previousKeptAt': str(kept)}


def roll_back(plan):
    worker = SYSTEMD / (WORKER + '.d') / WORKER_NAME
    if plan['workerDropInSha256'] is not None:
        worker.unlink()
        systemctl('daemon-reload')
        require('POW_SUMMARY_BUILD_API_BASE' not in environment(WORKER, {'POW_SUMMARY_BUILD_API_BASE'}),
                'Worker still points at the build process')
        systemctl('restart', WORKER)
        require(wait_for(lambda: unit_state(WORKER).get('ActiveState') == 'active', RESTART_WAIT_SECONDS), 'Worker did not restart')
    systemctl('disable', '--now', BUILD)
    return {'worker': unit_state(WORKER), 'build': unit_state(BUILD)}


def apply(plan, stamp):
    require(isinstance(plan, dict) and plan.get('format') == FORMAT and plan.get('action') in ACTIONS,
            'Wrong plan')
    require(describe(plan['action']) == plan, 'State or sources changed since the plan was reviewed')
    action = plan['action']
    result = (install_build_service(plan) if action == 'build-service' else
              switch_worker(plan) if action == 'worker-switch' else
              replace_health(plan, stamp) if action == 'observation-health' else roll_back(plan))
    return {'ok': True, 'action': action, 'planSha256': sha(json.dumps(plan, sort_keys=True).encode()), **result}


def main(argv):
    try:
        require(os.geteuid() == OWNER_UID and sys.flags.isolated, 'Isolated root required')
        if len(argv) == 2 and argv[0] == 'plan':
            print(json.dumps(describe(argv[1]), indent=1, sort_keys=True))
        elif argv == ['apply']:
            stamp = datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%dT%H%M%SZ')
            print(json.dumps(apply(json.loads(sys.stdin.buffer.read(1024**2)), stamp), sort_keys=True))
        else:
            raise ValueError('usage: plan ' + ' | '.join(ACTIONS) + ' ; apply')
        return 0
    except Exception as error:
        print(json.dumps({'ok': False, 'errorClass': type(error).__name__, 'error': str(error)}))
        return 2


if __name__ == '__main__':
    raise SystemExit(main(sys.argv[1:]))
