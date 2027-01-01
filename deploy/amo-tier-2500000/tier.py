#!/usr/bin/python3 -I
"""Shared parts of the node tools for the 2,500,000-proof listing size. Not a command.

Holds the reviewed file list, the checked reads, the one run that stops the API
and worker, switches files and starts them again (or puts everything back), its
receipts, and the reads of the services, the database and Bitcoin Core.
"""
import contextlib, datetime, fcntl, hashlib, http.client, json, os, re, shlex, signal, stat, subprocess, sys, time
from decimal import Decimal
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = Path('/opt/proofofwork-api')
STATE = Path('/data/proofofwork-release-backups/amo-tier-2500000')
ACCEPTED = Path('/etc/proofofwork-retention/node-source-overlays.json')
LOCK = Path('/run/proofofwork-audit29-ops.lock')
API, WORKER, BUILDER = ('proofofwork-api.service', 'proofofwork-indexer-worker.service',
    'proofofwork-api-summary-build.service')
GATEWAY = ('proofofwork-api-wg.socket', 'proofofwork-api-wg.service')
AUTHORITY = ('bitcoind.service', 'electrs.service', 'postgresql@16-main.service')
DROPIN = Path('/etc/systemd/system')/(API+'.d')/'zzzzzzzzz-work-amo-tier-2500000.conf'
OWNER, GROUP = 0, 0
ENV = {'PATH': '/usr/sbin:/usr/bin:/sbin:/bin', 'LC_ALL': 'C'}
FORMAT = 'proof-of-work-amo-tier-2500000-receipt-v1'

# The commit on main with every fix that was installed before this tier.
BASE = 'b6d6969c495a70a98e2f38ffe94ebbfabf74e803'
# The commit before the first of those fixes. Each one was installed by itself, and a merge based on BASE leaves a
# missing one out without a word. So `plan` compares the runtime with everything that lies between the two.
EARLIER = '815d6f4992f6f63c68c98b9406fdecf226417d03'
# Every file of this change that the API, the worker or the summary builder
# loads. Shared modules come before the files that import them, so a run that
# is cut short never leaves a new entry file on top of old modules.
FILES = (
    'src/shared/protocol/workAmoExpandedLiquidity.mjs',
    'server/work-amo-expanded-liquidity-v2.mjs',
    'server/token-listing-lifecycle.mjs',
    'server/amo-browse-snapshot.mjs',
    'server/work-amo-v8.mjs',
    'server/work-precision-v2-schema.mjs',
    'server/work-amo-v5-raw.mjs',
    'server/db/proof-index-reader.mjs',
    'scripts/backfill-proof-indexer.mjs',
    'server/proof-api.mjs',
)

FACE = 2500000
TERMS = 'proof_indexer.work_amo_v8_listing_terms'
CHECK = 'work_amo_v8_terms_values'
TWO_FACES = '(unit_face_proofs = ANY (ARRAY[25000, 250000]))'
THREE_FACES = '(unit_face_proofs = ANY (ARRAY[25000, 250000, 2500000]))'

PREFIX = 'WORK_AMO_TIER_2500000_'
PINS, SWITCH = PREFIX+'DECLARATION', PREFIX+'WRITES_ENABLED'
PIN_KEYS = ('txid', 'blockHeight', 'blockHash', 'blockTransactionIndex', 'protocolVout', 'recordOrdinal',
    'registryPaymentVout', 'firstEligibleBlockOffset', 'firstEligibleTransactionIndex')
LIVE_250K = '7437212cec947b0fc8d611f4ac79cb95be65179a6463c73ad15c9c6686daa47b'
RETIRED_250K = '57eb549372f2318bfc3ade62c62e9e1092cd42702e9ffb5e2733659acc241f33'
BUILD_ROUTE = '/api/v1/internal/canonical-summary'
SHA = re.compile(r'[0-9a-f]{64}\Z')
START_SECONDS, SETTLE_SECONDS = 180, 10
# The parts of /health/live, apart from the index, and its one fault that passes by itself.
PARTS, CATCHING_UP = ('node', 'backend', 'addressIndex', 'electrum', 'disk'), 'catching up'
CLOSED = 'site entrance closed'
FREE_BYTES = 1024**3


def require(value, message):
    if not value: raise ValueError(message)

def sha(raw): return hashlib.sha256(raw).hexdigest()

def tools(*names):
    """One hash over the tool files a command runs: a prepared command stops when any of them has changed."""
    return sha(''.join(name+' '+sha((HERE/name).read_bytes())+'\n' for name in names).encode())

def stamp(): return datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%dT%H%M%S%fZ')


# Files

def identity(info):
    return tuple(getattr(info, key) for key in ('st_dev', 'st_ino', 'st_mode', 'st_uid', 'st_gid', 'st_nlink',
        'st_size', 'st_mtime_ns', 'st_ctime_ns'))

def safe_read(path, limit=32*1024**2, absent=False):
    """One regular, single-link file that nobody else can write, unchanged while it was read."""
    require(path.is_absolute() and path.parent.resolve(strict=True) == path.parent, 'Unexpected folder: '+str(path))
    if absent and not os.path.lexists(path): return None
    info = path.lstat()
    require(stat.S_ISREG(info.st_mode) and info.st_nlink == 1 and not info.st_mode & 0o7022 and info.st_size <= limit,
        'Unsafe file: '+str(path))
    with os.fdopen(os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK), 'rb') as stream:
        require(identity(os.fstat(stream.fileno())) == identity(info), 'File changed: '+str(path))
        raw = stream.read(limit+1)
    require(identity(path.lstat()) == identity(info) and len(raw) == info.st_size, 'File changed: '+str(path))
    return raw

def write(path, raw, owner=None):
    """Create one new file, on disk before this returns."""
    with os.fdopen(os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o600), 'wb') as stream:
        if owner: os.fchown(stream.fileno(), owner[0], owner[1]); os.fchmod(stream.fileno(), owner[2])
        stream.write(raw); stream.flush(); os.fsync(stream.fileno())

def sync(folder):
    fd = os.open(folder, os.O_RDONLY | os.O_DIRECTORY)
    try: os.fsync(fd)
    finally: os.close(fd)

def private(folder):
    folder.mkdir(mode=0o700, parents=True, exist_ok=True)
    return folder

def keep(folder, side, path, raw):
    """Keep the bytes from before or after a change beside its receipt."""
    copy = folder/side/path.lstrip('/')
    private(copy.parent); write(copy, raw)

def target(path):
    """A runtime file by its repository path, or this tier's own settings file. Nothing else can be written."""
    if path == str(DROPIN): return DROPIN
    require(path in FILES, 'Not a file of this tier: '+path)
    return ROOT/path

def digest(path):
    raw = safe_read(target(path), absent=True)
    return None if raw is None else sha(raw)

def owner(path):
    info = path.lstat()
    return [info.st_uid, info.st_gid, stat.S_IMODE(info.st_mode)]


# Stop signals

asked = []  # the stop signals that have come in since the running change last looked

@contextlib.contextmanager
def on_stop(handler):
    """What a stop signal does meanwhile."""
    previous = {kind: signal.signal(kind, handler) for kind in (signal.SIGTERM, signal.SIGHUP, signal.SIGINT)}
    asked.clear()
    try: yield
    finally:
        for kind, old in previous.items(): signal.signal(kind, old)
        asked.clear()

def go_on():
    """Every step looks here first. A signal only leaves its mark: Python's own waits can swallow an exception from one."""
    require(not asked, 'Stopped by signal '+', '.join(map(str, asked)))


# Services

def ctl(*args, timeout=30):
    go_on()
    done = subprocess.run(['/usr/bin/systemctl', *args], capture_output=True, text=True, timeout=timeout, env=ENV)
    require(done.returncode == 0, 'systemctl '+' '.join(args[:2])+' failed: '+done.stderr.strip()[-300:])
    return done.stdout.strip()

def unit(name):
    shown = ctl('show', name, *('--property='+key for key in ('ActiveState', 'MainPID', 'NRestarts', 'WorkingDirectory',
        'UnitFileState', 'ExecMainStartTimestampMonotonic')))
    return dict(line.split('=', 1) for line in shown.splitlines())

def running(name):
    state = unit(name)
    require(state.get('ActiveState') == 'active' and state.get('WorkingDirectory') == str(ROOT)
        and int(state.get('MainPID') or 0) > 0, name+' is not running from the runtime')
    return state

def authority():
    return {name: [state.get('ActiveState'), state.get('MainPID')] for name, state in
        ((name, unit(name)) for name in AUTHORITY)}

def stop_apps():
    # The gateway socket goes first, or a visitor's request would start its proxy again.
    for name in (*GATEWAY, WORKER, API): ctl('stop', name, timeout=120)
    left = {name: unit(name) for name in (*GATEWAY, WORKER, API)}
    require(all(state.get('ActiveState') in ('inactive', 'failed') and state.get('MainPID', '0') == '0'
        for state in left.values()), 'The gateway, worker or API did not stop')

def start_apps():
    ctl('reset-failed', API, WORKER)  # a service that gave up earlier may be started again
    for name in (API, WORKER): ctl('start', name, timeout=120)

def open_gateway(before):
    for name in GATEWAY:
        if before[name] == 'active': ctl('start', name, timeout=60)

def entrance():
    """Nothing, or that no visitor can reach the API. Only the socket tells: its proxy may start with the first request."""
    return [] if unit(GATEWAY[0]).get('ActiveState') == 'active' else [CLOSED]

def get(port, path, limit=64*1024**2):
    """Status and body from a service on this machine; (None, b'') when nothing answers."""
    connection = http.client.HTTPConnection('127.0.0.1', port, timeout=60)
    try:
        connection.request('GET', path); response = connection.getresponse()
        return response.status, response.read(limit)
    except (OSError, http.client.HTTPException): return None, b''
    finally: connection.close()

def answer(port, path):
    try: return json.loads(get(port, path)[1])
    except ValueError: return {}

def wait(check, seconds, pause=2):
    deadline = time.monotonic()+seconds
    while True:
        go_on(); found = check()
        if found or time.monotonic() >= deadline: return found
        time.sleep(pause)

def faults():
    """What /health/live finds wrong, by name; nothing if it is healthy. An index that only still has to read the
    blocks it missed is 'catching up'. An answer without a report is one fault: its status, or 'no answer'."""
    status, body = get(8081, '/health/live')
    if status == 200: return []
    try:
        checks = json.loads(body)['checks']; index = checks['index']
        found = [part for part in PARTS if checks[part]['ok'] is not True]
        if index['available'] is not True: found.append(CATCHING_UP if index['complete'] is False
            and index['checkpointCanonical'] is True and index['canonicalState']['ok'] is True else 'index')
    except (ValueError, KeyError, TypeError): found = []
    return found or ['no answer' if status is None else 'status %d' % status]

def up(found=None):
    """Nothing is wrong with the API, or only that its index still has to read the blocks it missed."""
    return set(faults() if found is None else found) <= {CATCHING_UP}

def available(before):
    """Nothing is wrong now that was not wrong before the stop. If there was no report then, any answer will do."""
    require(all(unit(name).get('ActiveState') == 'active' and unit(name).get('NRestarts') == '0'
        for name in (API, WORKER)), 'The API or worker stopped again right after its start')
    found = faults()
    if not {*before} <= {*PARTS, 'index', CATCHING_UP}: return found != ['no answer']
    return {*found} <= {*before, CATCHING_UP}

def settled():
    """Neither process ends within the first seconds."""
    first = {name: running(name)['MainPID'] for name in (API, WORKER)}
    time.sleep(SETTLE_SECONDS)
    require({name: running(name)['MainPID'] for name in first} == first, 'The API or worker restarted right after its start')

def boot_id(): return Path('/proc/sys/kernel/random/boot_id').read_text().strip()

def node():
    """The Node that the API unit starts, whether or not the API is up."""
    found = re.findall(r'path=(/opt/node-[^/\s;]+/bin/node) ;', ctl('show', API, '--value', '--property=ExecStart'))
    require(len(found) == 1, 'The API unit does not name one Node')
    return found[0]

def ask(script, value=None):
    """What the installed runtime's own code answers. The script only computes: R is the runtime, I the input."""
    source = 'import fs from "node:fs";const R=%s,I=JSON.parse(fs.readFileSync(0,"utf8"));%s' % (
        json.dumps(ROOT.as_uri()+'/'), script)
    done = subprocess.run([node(), '--input-type=module', '-e', source], input=json.dumps(value).encode(),
        capture_output=True, timeout=60, cwd=str(ROOT), env=ENV)
    require(done.returncode == 0, 'The installed runtime cannot answer this: '+done.stderr[-400:].decode(errors='replace'))
    return json.loads(done.stdout)

@contextlib.contextmanager
def locked():
    """One node operation at a time, shared with the other release tools."""
    # The file is gone after a boot. Whoever comes first makes it again.
    fd = os.open(LOCK, os.O_RDWR | os.O_CREAT | os.O_NOFOLLOW, 0o600)
    try:
        info = os.fstat(fd)
        require(LOCK.resolve(strict=True) == LOCK and stat.S_ISREG(info.st_mode) and info.st_nlink == 1
            and info.st_uid == OWNER and stat.S_IMODE(info.st_mode) == 0o600, 'Unsafe operations lock')
        try: fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError: raise ValueError('Another node operation is running; nothing was changed') from None
        yield
    finally: os.close(fd)

def busy():
    """Whether another command holds the lock, so that its open receipt is not an interrupted run."""
    try: fd = os.open(LOCK, os.O_RDONLY | os.O_NOFOLLOW)
    except FileNotFoundError: return False
    try: fcntl.flock(fd, fcntl.LOCK_SH | fcntl.LOCK_NB); return False
    except BlockingIOError: return True
    finally: os.close(fd)


# Receipts

def receipts():
    """Every receipt of this folder's tools, oldest first."""
    folder = STATE/'receipts'
    found = [json.loads(safe_read(path)) for path in sorted(folder.glob('*.json'))] if folder.is_dir() else []
    require(all(row.get('format') == FORMAT for row in found), 'Unknown receipt in '+str(folder))
    return found

def receipt_path(receipt): return STATE/'receipts'/(receipt['id']+'.json')

def save(receipt):
    path = receipt_path(receipt); temp = private(path.parent)/('.'+receipt['id'])
    if os.path.lexists(temp): temp.unlink()
    write(temp, (json.dumps(receipt, indent=1, sort_keys=True)+'\n').encode())
    os.replace(temp, path); sync(path.parent)

def record(receipt, done):
    """Save a receipt for what is already done, and say that it is done if the disk does not take it."""
    try: save(receipt)
    except OSError as error: raise ValueError(done+', but this cannot be recorded: '+str(error)) from error

def note(operation, **details):
    """A receipt for a step that switches no file."""
    receipt = {'format': FORMAT, 'id': stamp()+'-'+operation, 'operation': operation, 'phase': 'done', **details}
    record(receipt, operation+' is done')
    return receipt

def recorded(receipt):
    """Whether exactly this receipt is in place."""
    with contextlib.suppress(OSError, ValueError): return json.loads(safe_read(receipt_path(receipt))) == receipt
    return False

def unfinished(): return [row for row in receipts() if row['phase'] not in ('done', 'put-back')]

def open_run():
    """What there is to say about a run without an end, or None."""
    if not unfinished(): return None
    return 'Another node operation is running' if busy() else 'An interrupted run is still to be put back'

def installed():
    """What this folder's completed runs left in the runtime, by file, and whether the tier is in it."""
    files, active = {}, False
    for receipt in receipts():
        if receipt.get('installed') is not True or receipt.get('rolledBack') is not False: continue
        for row in receipt['sources']: files[row['path']] = {**row, 'receipt': receipt['id']}
        active = receipt['operation'] != 'restore'
    return files, active

def beside(receipt, row): return target(row['path']).with_name('.'+target(row['path']).name+'.amo-tier-'+receipt['id'])

def standing(receipt, row):
    """The hash now in a row's place: the one from before this run or the one after it. Anything else is refused."""
    if os.path.lexists(beside(receipt, row)): beside(receipt, row).unlink()
    found = digest(row['path'])
    require(found in (row['before'], row['after']), 'Unexpected bytes, nothing overwritten: '+row['path'])
    return found

def place(receipt, side):
    """Write every file beside its target first, then switch them all in one quick pass."""
    moves = []
    for row in receipt['rows'] if side == 'after' else receipt['rows'][::-1]:
        path, temp, current = target(row['path']), beside(receipt, row), standing(receipt, row)
        if current == row[side]: continue
        if row[side] is not None:
            raw = safe_read(Path(receipt['custody'])/side/row['path'].lstrip('/'))
            require(sha(raw) == row[side], 'Kept copy differs: '+row['path'])
            write(temp, raw, row['owner'])
        moves.append((path, temp, current, row[side]))
    for path, temp, current, wanted in moves:
        if wanted is None: path.unlink()
        # A new file is linked, not renamed, so it can never replace one that someone else just made.
        elif current is None: os.link(temp, path, follow_symlinks=False); temp.unlink()
        else: os.replace(temp, path)
    for folder in {path.parent for path, *_ in moves}: sync(folder)
    if any(row['path'] == str(DROPIN) for row in receipt['rows']): ctl('daemon-reload')
    require(all(digest(row['path']) == row[side] for row in receipt['rows']), 'Files differ after the switch')

def serve_again(receipt):
    """Start the API and worker, open the gateway as it was before this run, and note what is wrong with the API then."""
    start_apps(); open_gateway(receipt['gateway'])
    for name, state in receipt['servicesBefore'].items():
        if state == 'active': running(name)
    wait(up, START_SECONDS); receipt['apiFaults'] = faults()+entrance()

def unwell(receipt):
    return '' if up(receipt['apiFaults']) else ', but the API is not healthy yet (%s)' % ', '.join(receipt['apiFaults'])

def put_back(receipt):
    """Return to the bytes and services from before this run. No stop signal can cut this short."""
    with on_stop(signal.SIG_IGN):
        receipt['recoveryIncomplete'] = True
        # A full disk must not keep the services down. The receipt on it is open either way.
        with contextlib.suppress(OSError): save(receipt)
        for row in receipt['rows']: standing(receipt, row)  # refuse before anything is stopped
        stop_apps(); place(receipt, 'before'); serve_again(receipt)
        del receipt['recoveryIncomplete']
        receipt.update(phase='put-back', rolledBack=True)
        record(receipt, 'The previous files, settings and services are back')

def started_with(receipt):
    """Whether sealed blocks already name the pins that this interrupted run was setting. Then they have to stay."""
    return receipt['operation'] == 'set-declaration' and all(standing(receipt, row) == row['after']
        for row in receipt['rows']) and database()['sealed'] == configured()['pins']

def keep_pins(receipt):
    """Finish that run: the services that it stopped start with its pins."""
    with on_stop(signal.SIG_IGN):
        ctl('daemon-reload')  # the run may have ended before its own
        if effective() != environment(configured()): stop_apps()
        serve_again(receipt)
        receipt.update(phase='done', completedAt=stamp(), keptBecauseStarted=True)
        record(receipt, 'The pins of the interrupted run stay and the services run with them')

recovered = {}  # what this command did about interrupted runs before its own work

def recover():
    """Finish what an interrupted run left, so every command can simply be run again."""
    for receipt in unfinished()[::-1]:
        if started_with(receipt): finish, name, said = keep_pins, 'keptFirst', 'The pins of the interrupted run stay'
        else: finish, name, said = put_back, 'putBackFirst', 'The state from before the interrupted run is back'
        finish(receipt); recovered.setdefault(name, []).append(receipt['id'])
        require(not unwell(receipt), said+unwell(receipt))

def change(operation, rows, custody, fence, verify, **details):
    """Stop the API and worker, switch the rows, start and verify. Any failure or stop signal puts everything back.

    Each row is a path with its hash before and after (None: no file) and its owner. `custody` holds the bytes."""
    receipt = {'format': FORMAT, 'id': stamp()+'-'+operation, 'operation': operation, 'phase': 'stopping',
        'custody': str(custody), 'rows': rows, 'gateway': {name: unit(name).get('ActiveState') for name in GATEWAY},
        'servicesBefore': {name: unit(name).get('ActiveState') for name in (API, WORKER)},
        'authority': authority(), 'bootId': boot_id(), **details}
    runtime = any(row['path'] in FILES for row in rows)
    if runtime: receipt.update(installed=False, rolledBack=False)
    # A repair, closing List and clearing the pins must also work while the API is unhealthy for another reason.
    before = faults() if operation in ('repair', 'disable-writes', 'clear') else []
    for folder in (STATE, ROOT):
        disk = os.statvfs(folder)
        require(disk.f_bavail*disk.f_frsize >= FREE_BYTES, 'Less than 1 GiB is free; nothing was changed: '+str(folder))
    # The kept copies have to survive a power cut, and so do the folders that name them.
    for folder in (STATE, custody.parent, custody, *(one for one in custody.rglob('*') if one.is_dir())): sync(folder)
    with on_stop(lambda number, frame: asked.append(number)):
        save(receipt)
        try:
            stop_apps(); fence()
            require(all(digest(row['path']) == row['before'] for row in rows), 'A file changed while the services stopped')
            receipt['phase'] = 'switching'; save(receipt)
            place(receipt, 'after')
            receipt.update(phase='starting', changedMonotonicUsec=time.monotonic_ns()//1000); save(receipt)
            start_apps()
            if not wait(lambda: available(before), START_SECONDS):
                raise ValueError('The API did not become healthy (%s)' % ', '.join(faults()))
            open_gateway(receipt['gateway']); settled(); verify(); left = faults()+entrance()
            require(authority() == receipt['authority'], 'Bitcoin Core, electrs or PostgreSQL restarted meanwhile')
            go_on()  # from here on a stop signal comes too late
            finished = {**receipt, 'phase': 'done', 'completedAt': stamp(), 'apiFaults': left}
            if runtime:
                finished.update(installed=True,
                    sources=[{key: row[key] for key in ('path', 'before', 'after', 'commit')} for row in rows])
            try: save(finished)
            except OSError:
                if not recorded(finished): raise  # only when it is not in place; else the change stands
        except BaseException as error:
            receipt['error'] = type(error).__name__+': '+str(error)[:500]
            put_back(receipt)
            raise ValueError('%s. The previous files, settings and services are back%s; receipt %s' % (error,
                unwell(receipt), receipt_path(receipt))) from error
    return finished


# What runs now

def builds(pid, started):
    """Canonical summary builds this exact builder process has answered with 200 in the last six hours."""
    since = max(int(started), int(time.time())-6*3600)
    lines = subprocess.run(['/usr/bin/journalctl', '-q', '--no-pager', '-o', 'cat', '--since=@%d' % since,
        '_SYSTEMD_UNIT='+BUILDER, '_PID='+pid], capture_output=True, timeout=120, env=ENV).stdout.decode(errors='replace')
    found = 0
    for line in lines.splitlines():
        if '"http-response-observation"' not in line: continue
        try: row = json.loads(line)
        except ValueError: continue
        found += (row.get('event') == 'http-response-observation' and row.get('route') == BUILD_ROUTE
            and row.get('status') == 200 and (row.get('summaryClass') or {}).get('mode') != 'stored-exact')
    return found

def current_code():
    """Whether the installed files are this tier's, every process started after they changed and has done its work, and
    visitors can reach the API.

    A file that another reviewed release replaced since counts when the node's accepted list names its exact bytes."""
    (files, active), problems = installed(), []
    report = {'installed': active, 'files': {}, 'processes': {}}
    if open_run(): problems.append(open_run())
    if not files: problems.append('This tier has never been installed')
    elif not active: problems.append('This tier has been restored to the previous runtime')
    accepted = safe_read(ACCEPTED, absent=True)
    accepted = {row['path']: row['sha256'] for row in json.loads(accepted)['overlays']} if accepted else {}
    changed = 0
    for path, row in files.items():
        now = digest(path); changed = max(changed, target(path).lstat().st_ctime_ns if now else 0)
        same = 'installed' if now == row['after'] else 'replaced by an accepted release' if (
            now is not None and now == accepted.get(path) and now != row['before']) else 'different'
        report['files'][path] = same
        if same == 'different': problems.append('Not the installed bytes: '+path)
    switched = max((row['changedMonotonicUsec'] for row in receipts()
        if row.get('installed') is True and row['bootId'] == boot_id()), default=0)
    clock = time.time_ns()-time.monotonic_ns()
    health = answer(8081, '/health')
    for name in (API, WORKER, BUILDER):
        state = unit(name); began = int(state.get('ExecMainStartTimestampMonotonic') or 0)
        fresh = state.get('ActiveState') == 'active' and began > switched and began*1000+clock > changed
        report['processes'][name] = {'pid': state.get('MainPID'), 'startedAfterFiles': fresh}
        if not fresh: problems.append(name+' has not started since the files changed'); continue
        began = (began*1000+clock)/1e9
        if name == WORKER:
            last = str(((health.get('checks') or {}).get('worker') or {}).get('lastSuccessAt') or '')
            done = bool(last) and datetime.datetime.fromisoformat(last.replace('Z', '+00:00')).timestamp() > began
            report['processes'][name]['finishedACycle'] = done
            if not done: problems.append('The worker has not finished a cycle since it started')
        if name == BUILDER:
            report['processes'][name]['builds'] = found = builds(state['MainPID'], began)
            if not found: problems.append('The summary builder has not finished a build since it started')
    if entrance(): problems.append('No visitor can reach the API: '+GATEWAY[0]+' is not active')
    return {**report, 'problems': problems}

def tiers():
    """Both larger books as the public API reports them, or None while it has no verified answer."""
    status = answer(8081, '/api/v1/work-summary?network=livenet&fresh=1&compact=1').get('workAmoV8')
    return status if isinstance(status, dict) and 'expandedLiquidityV2' in status else None


# Database and Bitcoin Core

def sql(text, write=False):
    options = '-c lock_timeout=5000 -c statement_timeout=60000'+('' if write else ' -c default_transaction_read_only=on')
    done = subprocess.run(['/usr/sbin/runuser', '-u', 'postgres', '--', '/usr/bin/env', '-i', 'PATH=/usr/bin:/bin',
        'PGOPTIONS='+options, '/usr/bin/psql', '-X', '-w', '-qAt', '-v', 'ON_ERROR_STOP=1', '-v', 'VERBOSITY=verbose',
        '--single-transaction', '-h', '/var/run/postgresql', '-d', 'proof_indexer', '-f', '-'],
        input=text.encode(), capture_output=True, timeout=90)
    if done.returncode:
        error = done.stderr.decode(errors='replace')
        require('55P03' not in error, 'Another session holds the table. Nothing was changed; try again in a few minutes')
        raise ValueError('PostgreSQL did not do this; look at the state before trying again: '+error.strip()[-500:])
    return done.stdout.decode().strip()

DATABASE = """SELECT json_build_object(
  'definition', (SELECT pg_get_constraintdef(oid) FROM pg_constraint
    WHERE conrelid = '%(terms)s'::regclass AND conname = '%(check)s' AND convalidated),
  'rows', (SELECT coalesce(json_object_agg(face, found), '{}') FROM (SELECT unit_face_proofs AS face, count(*) AS found
    FROM %(terms)s GROUP BY 1) faces),
  'newest', (SELECT json_build_object('height', block_height, 'tier', payload->'expandedLiquidityV2')
    FROM proof_indexer.work_amo_block_transitions WHERE network = 'livenet' ORDER BY block_height DESC LIMIT 1));
""" % {'terms': TERMS, 'check': CHECK}

def database():
    """The listing check and its faces, the rows per face, and the tier declaration in the newest sealed block.

    A tier that has started is carried by every block after it, so the newest one is enough."""
    found = json.loads(sql(DATABASE)); definition = found['definition'] or ''; newest = found['newest'] or {}
    faces = [name for name, text in ((2, TWO_FACES), (3, THREE_FACES)) if text in definition]
    require(len(faces) == 1, 'Unrecognised listing check')
    sealed = newest.get('tier')
    return {'definition': definition, 'faces': faces[0], 'rows': found['rows'], 'sealedHeight': newest.get('height'),
        'sealed': None if sealed is None else {key: sealed.get(key) for key in PIN_KEYS}}

def accepts(definition):
    """The installed runtime's own base check, 250,000 gate and 2,500,000 gate for one check text."""
    return ask('const m=await import(R+"server/work-precision-v2-schema.mjs");console.log(JSON.stringify(['
        'm.workPrecisionV2ConstraintAudit({v8Values:I}).v8ValuesReady,m.workAmoExpandedLiquiditySchemaReady(I),'
        'm.workAmoExpandedLiquidityV2SchemaReady(I)]))', definition)

def core(method, *params):
    done = subprocess.run(['/usr/sbin/runuser', '-u', 'bitcoin', '--', '/usr/local/bin/bitcoin-cli',
        '-conf=/etc/bitcoin/bitcoin.conf', '-rpcclienttimeout=30', method, *map(str, params)],
        capture_output=True, timeout=60, env=ENV)
    require(done.returncode == 0, 'Bitcoin Core '+method+' failed: '+done.stderr[-300:].decode(errors='replace').strip())
    text = done.stdout.decode().strip()
    return text if method == 'getblockhash' else json.loads(text, parse_float=Decimal)

def tip():
    """The highest block Bitcoin Core knows of, once it has caught up."""
    info = core('getblockchaininfo')
    require(info['initialblockdownload'] is False, 'Bitcoin Core is still catching up')
    return max(info['blocks'], info['headers'])


# Settings

def first_height(pins): return pins['blockHeight']+pins['firstEligibleBlockOffset']

def exact_pins(value):
    require(isinstance(value, dict) and set(value) == set(PIN_KEYS), 'Wrong declaration pin fields')
    require(all(isinstance(value[key], str) and SHA.match(value[key]) for key in ('txid', 'blockHash'))
        and all(type(value[key]) is int and 0 <= value[key] <= 2147483647
            for key in PIN_KEYS if key not in ('txid', 'blockHash')), 'Malformed declaration pins')
    require(value['blockHeight'] >= 1 and value['blockTransactionIndex'] >= 1 and value['recordOrdinal'] == 0
        and value['protocolVout'] != value['registryPaymentVout'] and value['firstEligibleBlockOffset'] >= 2,
        'These pins cannot belong to a declaration')
    require(value['txid'] not in (LIVE_250K, RETIRED_250K), 'This is a 250,000-proof declaration')
    return {key: value[key] for key in PIN_KEYS}

def environment(state):
    if state is None: return {}
    return {PINS: json.dumps(state['pins'], separators=(',', ':')), SWITCH: '1' if state['enabled'] else '0'}

def render(state):
    values = environment({'pins': exact_pins(state['pins']), 'enabled': state['enabled']})
    # Single quotes carry the JSON through systemd unchanged.
    return ("[Service]\nEnvironment='%s=%s'\nEnvironment=%s=%s\n" % (PINS, values[PINS], SWITCH, values[SWITCH])).encode()

def settings():
    """This tier's settings file, or None. Only bytes that render() writes are accepted."""
    raw = safe_read(DROPIN, absent=True)
    if raw is None: return None
    found = re.fullmatch(rb"\[Service\]\nEnvironment='"+PINS.encode()+rb"=(\{[^'\\%$\s]+\})'\nEnvironment="
        +SWITCH.encode()+rb"=([01])\n", raw)
    state = found and {'pins': exact_pins(json.loads(found.group(1))), 'enabled': found.group(2) == b'1'}
    require(state and render(state) == raw and owner(DROPIN) == [OWNER, GROUP, 0o644],
        'Settings file was not written by this tool')
    return state

def configured():
    state = settings()
    require(state, 'No declaration of this tier is configured')
    return state

def other_sources():
    """Hash everything else that sets the API's environment; refuse when any of it names this tier."""
    shown = {key: ctl('show', API, '--value', '--property='+key) for key in ('FragmentPath', 'DropInPaths',
        'EnvironmentFiles', 'PassEnvironment', 'UnsetEnvironment')}
    require(PREFIX not in shown['PassEnvironment']+shown['UnsetEnvironment']+ctl('show-environment'),
        'This tier is already set through the service manager')
    found = {}
    for name in [shown['FragmentPath'], *shlex.split(shown['DropInPaths']),
            *re.findall(r'(/\S+) \(ignore_errors=(?:yes|no)\)', shown['EnvironmentFiles'])]:
        if name == str(DROPIN): continue
        raw = safe_read(Path(name), absent=True)
        require(raw is None or PREFIX.encode() not in raw, 'This tier is already set in '+name)
        found[name] = raw and sha(raw)
    return found

def process_environment(pid):
    raw = Path('/proc/'+pid+'/environ').read_bytes()
    # Only this tier's two public values ever leave the process environment.
    return dict(item.decode().split('=', 1) for item in raw.split(b'\0') if item.startswith(PREFIX.encode()))

def effective():
    """This tier's settings inside the running API; None while it is down."""
    pid = unit(API).get('MainPID') or '0'
    return None if pid == '0' else process_environment(pid)

def require_unset():
    require(settings() is None, 'The declaration of this tier is configured; clear it first')
    other_sources()
    require(not effective(), 'The API still runs with settings of this tier')


def main(run, argv):
    """Print one JSON object; exit 0 only when the command did what it says."""
    recovered.clear()
    try:
        require(os.geteuid() == OWNER and sys.flags.isolated, 'Run as root with /usr/bin/python3 -I -B')
        os.umask(0o077); result = {**run(argv), **recovered}
    except Exception as error:
        result = {'ok': False, 'error': str(error), 'errorClass': type(error).__name__, **recovered}
        with contextlib.suppress(Exception):
            left = [] if busy() else [str(receipt_path(row)) for row in unfinished()]
            if left: result.update(stillToPutBack=left, services={name: unit(name).get('ActiveState')
                for name in (API, WORKER, BUILDER, *GATEWAY)})
    print(json.dumps(result, sort_keys=True), flush=True)
    return 0 if result.get('ok') else 1
