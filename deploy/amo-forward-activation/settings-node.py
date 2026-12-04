#!/usr/bin/python3 -I
"""One-file expanded-liquidity settings switch for the API unit.

Writes only its own systemd drop-in: the declaration pins and the write gate.
It never changes source, database, the worker unit or any other setting. The
declaration read itself is proved afterwards from the API's own status.
"""
import datetime, fcntl, hashlib, json, os, re, shlex, stat, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
DROPIN = Path('/etc/systemd/system/proofofwork-api.service.d/zzzzzzzz-work-amo-expanded-liquidity.conf')
API = 'proofofwork-api.service'
PINS = 'WORK_AMO_EXPANDED_LIQUIDITY_DECLARATION'
SWITCH = 'WORK_AMO_EXPANDED_LIQUIDITY_WRITES_ENABLED'
PREFIX = 'WORK_AMO_EXPANDED_LIQUIDITY_'
FORMAT = 'proof-of-work-amo-forward-settings-request-v1'
OPERATIONS = ('set-declaration', 'enable-writes', 'disable-writes', 'clear')
ORDER = ('txid', 'blockHeight', 'blockHash', 'blockTransactionIndex', 'protocolVout', 'recordOrdinal',
    'registryPaymentVout', 'firstEligibleBlockOffset', 'firstEligibleTransactionIndex')
SHA = re.compile(r'[0-9a-f]{64}\Z')
# The retired wrapped carrier needs a replay, never a forward activation.
RETIRED_TXID = '57eb549372f2318bfc3ade62c62e9e1092cd42702e9ffb5e2733659acc241f33'

def require(value, message):
    if not value: raise ValueError(message)

def sha(raw): return hashlib.sha256(raw).hexdigest()

def exact_pins(value):
    require(isinstance(value, dict) and set(value) == set(ORDER), 'Wrong declaration pin fields')
    require(all(isinstance(value[key], str) and SHA.fullmatch(value[key]) for key in ('txid', 'blockHash')),
        'Invalid declaration hash')
    require(all(type(value[key]) is int and 0 <= value[key] <= 2147483647
        for key in ORDER if key not in ('txid', 'blockHash')), 'Invalid declaration position')
    require(value['txid'] != RETIRED_TXID and value['recordOrdinal'] == 0 and value['blockHeight'] >= 1
        and value['blockTransactionIndex'] >= 1 and value['protocolVout'] != value['registryPaymentVout']
        and value['firstEligibleBlockOffset'] >= 2, 'Invalid forward declaration boundary')
    return {key: value[key] for key in ORDER}

def render(pins, enabled):
    require(type(enabled) is bool, 'Non-boolean switch')
    text = json.dumps(exact_pins(pins), separators=(',', ':'))
    # Single quotes carry the JSON double quotes through systemd unchanged.
    require(not re.search(r"['\\%$\s]", text), 'Unsafe declaration text')
    return ("[Service]\nEnvironment='%s=%s'\nEnvironment=%s=%s\n" % (PINS, text, SWITCH, '1' if enabled else '0')).encode()

def parse(raw):
    """Accept only bytes this controller renders; anything else is foreign."""
    matched = re.fullmatch(rb"\[Service\]\nEnvironment='" + PINS.encode() + rb"=(\{[^'\n]+\})'\nEnvironment="
        + SWITCH.encode() + rb"=([01])\n", raw)
    require(matched, 'Refuse foreign or changed drop-in')
    state = {'pins': exact_pins(json.loads(matched.group(1))), 'enabled': matched.group(2) == b'1'}
    require(render(state['pins'], state['enabled']) == raw, 'Noncanonical owned drop-in')
    return state

def expected_environment(state):
    if state is None: return {}
    return {PINS: json.dumps(state['pins'], separators=(',', ':')), SWITCH: '1' if state['enabled'] else '0'}

def next_state(operation, current, pins):
    require(operation in OPERATIONS, 'Unknown operation')
    if operation == 'set-declaration':
        require(current is None, 'Declaration is already set; clear it first')
        return {'pins': exact_pins(pins), 'enabled': False}
    require(pins is None, 'Pins belong only to set-declaration')
    require(current is not None, 'No owned declaration drop-in')
    if operation == 'clear':
        require(current['enabled'] is False, 'Disable writes before clearing')
        return None
    require(current['enabled'] is (operation == 'disable-writes'), 'Write gate already in that state')
    return {'pins': current['pins'], 'enabled': operation == 'enable-writes'}

def read_current(h):
    raw = h['safe_read'](DROPIN, 65536, absent=True)
    if raw is None: return None, None
    info = DROPIN.lstat()
    require((info.st_uid, info.st_gid, stat.S_IMODE(info.st_mode), info.st_nlink) == (0, 0, 0o644, 1),
        'Unsafe drop-in owner or mode')
    return parse(raw), sha(raw)

def foreign_fence(h):
    """No other unit source may define these two settings."""
    properties = {key: h['ctl']('show', API, '--value', '-p', key)
        for key in ('FragmentPath', 'DropInPaths', 'EnvironmentFiles', 'PassEnvironment', 'UnsetEnvironment')}
    require(PREFIX not in properties['PassEnvironment'] + properties['UnsetEnvironment'],
        'Foreign inherited expanded-liquidity setting')
    manager = h['ctl']('show-environment')
    require(PREFIX not in manager, 'Foreign manager expanded-liquidity setting')
    names = [properties['FragmentPath'], *shlex.split(properties['DropInPaths']),
        *re.findall(r'(/[^\s]+) \(ignore_errors=(?:yes|no)\)', properties['EnvironmentFiles'])]
    pins = {}
    for name in names:
        if name == str(DROPIN): continue
        require(name.startswith('/'), 'Unsupported systemd source')
        raw = h['safe_read'](Path(name), 1024*1024, absent=True)
        require(raw is None or PREFIX.encode() not in raw, 'Foreign expanded-liquidity setting: '+name)
        pins[name] = sha(raw) if raw is not None else None
    return pins

def process_environment(pid):
    require(isinstance(pid, str) and pid.isdigit() and int(pid) > 0, 'Invalid runtime PID')
    with open('/proc/'+pid+'/environ', 'rb') as stream: raw = stream.read(1024*1024+1)
    require(len(raw) <= 1024*1024, 'Oversized runtime environment')
    values = dict(item.decode('utf-8').split('=', 1) for item in raw.split(b'\0') if b'=' in item)
    # Only these two public values ever leave the process environment.
    return {key: value for key, value in values.items() if key.startswith(PREFIX)}

def require_effective(h, state):
    row = h['states']((API,))[API]
    require(row['ActiveState'] == 'active', 'API is not active')
    require(process_environment(row['MainPID']) == expected_environment(state), 'Effective API settings differ')

def publish(h, state):
    parent = DROPIN.parent
    info = parent.lstat()
    require(parent.resolve(strict=True) == parent and stat.S_ISDIR(info.st_mode) and info.st_uid == 0
        and not info.st_mode & 0o022, 'Unsafe drop-in directory')
    if state is None:
        DROPIN.unlink(); h['sync'](parent); return
    temp = parent/('.amo-forward-settings-'+os.urandom(12).hex())
    fd = os.open(temp, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o644)
    try:
        with os.fdopen(fd, 'wb') as stream:
            os.fchown(stream.fileno(), 0, 0); os.fchmod(stream.fileno(), 0o644)
            stream.write(render(state['pins'], state['enabled'])); stream.flush(); os.fsync(stream.fileno())
        os.replace(temp, DROPIN)
    finally:
        if os.path.lexists(temp): temp.unlink()
    h['sync'](parent)

def apply(h, request, journal):
    operation = request['operation']
    current, current_sha = read_current(h)
    require(current_sha == request.get('expectedCurrentSha256'), 'Current drop-in differs from the reviewed state')
    target = next_state(operation, current, request.get('pins'))
    sources = foreign_fence(h)
    require_effective(h, current)
    services, gateway = h['states'](h['UNITS']), h['gateway_states']()
    require(all(row['ActiveState'] == 'active' for row in services.values()), 'Runtime services unavailable')
    gateway_pins = {'active': {unit: row['ActiveState'] for unit, row in gateway.items()},
        'unitFileStates': {unit: row['UnitFileState'] for unit, row in gateway.items()}}
    authority = h['states'](h['AUTHORITY'])
    receipt = {'format': 'proof-of-work-amo-forward-settings-receipt-v1', 'operation': operation,
        'startedAt': datetime.datetime.now(datetime.timezone.utc).isoformat(),
        'before': {'state': current, 'sha256': current_sha}, 'target': target,
        'servicesBefore': services, 'complete': False, 'restoredPrevious': False}
    journal(receipt)
    drained = False
    try:
        drained = True
        h['drain_apps']()
        require(foreign_fence(h) == sources and h['states'](h['AUTHORITY']) == authority, 'Unrelated state changed')
        publish(h, target); receipt['published'] = True; journal(receipt)
        h['ctl']('daemon-reload')
        h['restore_apps'](gateway_pins)
        require_effective(h, target)
        _, receipt['afterSha256'] = read_current(h)
        receipt['servicesAfter'] = h['states'](h['UNITS'])
        receipt['complete'] = True; journal(receipt)
        return receipt
    except BaseException as error:
        receipt['errorClass'] = type(error).__name__
        try:
            if drained:
                h['drain_apps']()
                if receipt.get('published') and (current is not None or os.path.lexists(DROPIN)):
                    publish(h, current)
                h['ctl']('daemon-reload')
                h['restore_apps'](gateway_pins)
                require_effective(h, current)
                receipt['restoredPrevious'] = True
        except BaseException as recovery_error:
            receipt['recoveryIncomplete'] = True; receipt['recoveryErrorClass'] = type(recovery_error).__name__
        journal(receipt); raise

def load_helper(request):
    raw = (HERE/'scoped-node.py').read_bytes()
    require(sha(raw) == request.get('helperSha256') and
        sha(Path(__file__).read_bytes()) == request.get('controllerSha256'), 'Reviewed controller source changed')
    namespace = {'__name__': '_amo_forward_settings_helper'}
    exec(compile(raw, 'scoped-node.py', 'exec'), namespace)
    return namespace

def private_journal(path):
    require(path.is_absolute() and path.parent.resolve(strict=True) == path.parent and not os.path.lexists(path)
        and path.parent.stat().st_uid == 0 and stat.S_IMODE(path.parent.stat().st_mode) == 0o700,
        'Private new receipt path required')
    def write(value):
        temp = path.parent/('.receipt-'+os.urandom(12).hex())
        fd = os.open(temp, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o600)
        with os.fdopen(fd, 'wb') as stream:
            stream.write((json.dumps(value, sort_keys=True)+'\n').encode()); stream.flush(); os.fsync(stream.fileno())
        os.replace(temp, path)
    return write

def main():
    require(os.geteuid() == 0 and sys.flags.isolated and len(sys.argv) == 1,
        'Use root isolated Python with the reviewed request on stdin')
    os.umask(0o077)
    raw = sys.stdin.buffer.read(65537)
    require(len(raw) <= 65536, 'Oversized settings request')
    request = json.loads(raw)
    require(isinstance(request, dict) and request.get('format') == FORMAT and
        set(request) <= {'format', 'operation', 'pins', 'expectedCurrentSha256', 'helperSha256',
            'controllerSha256', 'receiptPath'}, 'Wrong settings request')
    h = load_helper(request)
    journal = private_journal(Path(request['receiptPath']))
    lock = h['LOCK']; info = lock.lstat()
    require(lock.resolve(strict=True) == lock and stat.S_ISREG(info.st_mode)
        and (info.st_uid, info.st_gid, stat.S_IMODE(info.st_mode), info.st_nlink) == (0, 0, 0o600, 1),
        'Unsafe operations lock')
    fd = os.open(lock, os.O_RDONLY | os.O_NOFOLLOW)
    try:
        fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
        print(json.dumps(apply(h, request, journal), sort_keys=True), flush=True)
    finally: os.close(fd)

if __name__ == '__main__': main()
