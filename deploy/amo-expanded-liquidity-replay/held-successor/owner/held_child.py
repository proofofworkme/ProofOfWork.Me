"""Authenticate a private calibration child of the existing held owner.

This library neither acquires coordination locks nor changes services. A capsule
is issued once by the live owner in its protected invocation directory. Children
independently reopen the owner, kernel locks, hold and phase before using it.
Physical receipt consumers must separately reopen qualification and replay rows.
"""
import hashlib
import json
import os
from pathlib import Path
import re
import stat
import subprocess
import time

FORMAT = 'pow-amo-held-calibration-child-v1'
HOLD = Path('/run/proofofwork-search-release.hold')
OPS = Path('/run/proofofwork-audit29-ops.lock')
BACKUP = Path('/data/proofofwork-postgres-backups/logical/.proofofwork-postgres-logical-backup.lock')
STOP = ('proofofwork-api-wg.socket', 'proofofwork-api-wg.service',
        'proofofwork-indexer-worker.service', 'proofofwork-api.service',
        'proofofwork-search-index.service', 'proofofwork-search-index.timer')
KEEP = ('bitcoind.service', 'postgresql@16-main.service', 'electrs.service')
WRITER_MARKS = ('rollback-writer-permit.json', 'held-writer-request.json',
                'held-writer-child.json', 'held-writer-ack.json', 'held-writer-attempted.json')
OWNER = ('attempt', 'supervisorInvocationId', 'supervisorPid', 'supervisorStartTicks', 'supervisorSha256', 'bootId')
CONFIG = {'nativeRoot', 'releaseId', 'sourceManifestSha256', 'ownerUnit', 'ownerEntry'}
CHILD = {'kind', 'unit', 'entry', 'entrySha256', 'planSha256', 'workSeconds', 'stopSeconds'}


def need(ok, reason):
    if not ok:
        raise ValueError(reason)


def pin(value, length=64):
    return type(value) is str and re.fullmatch('[a-f0-9]{'+str(length)+'}', value) is not None


def canonical(value):
    return (json.dumps(value, sort_keys=True, separators=(',', ':'), ensure_ascii=True, allow_nan=False)+'\n').encode()


def sha(raw):
    return hashlib.sha256(raw).hexdigest()


def pairs(rows):
    out = {}
    for key, value in rows:
        need(key not in out, 'Duplicate held child key')
        out[key] = value
    return out


def stamp(s):
    return [s.st_dev, s.st_ino, s.st_ctime_ns, s.st_size, s.st_mode, s.st_uid, s.st_gid]


def parents(path):
    need(path.is_absolute() and str(path) == str(Path(os.path.normpath(path))), 'Noncanonical held child path')
    for p in path.parents:
        s = p.lstat()
        need(p.resolve(strict=True) == p and stat.S_ISDIR(s.st_mode) and s.st_uid == s.st_gid == 0
             and not s.st_mode & 0o022, 'Held child parent custody changed')


def protected(path, digest=None, *, private=True, limit=65536):
    path = Path(path)
    parents(path)
    with os.fdopen(os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK | os.O_NOATIME | os.O_CLOEXEC), 'rb') as f:
        s = os.fstat(f.fileno())
        need(stat.S_ISREG(s.st_mode) and s.st_uid == s.st_gid == 0 and s.st_nlink == 1
             and stat.S_IMODE(s.st_mode) in ((0o600,) if private else (0o600, 0o644))
             and 0 < s.st_size <= limit, 'Held child file custody changed')
        raw = f.read(limit + 1)
        need(s == os.fstat(f.fileno()) == path.lstat() and len(raw) == s.st_size
             and (digest is None or pin(digest) and sha(raw) == digest), 'Held child file changed')
    return raw, stamp(s)


def document(path, digest=None):
    raw, identity = protected(path, digest)
    value = json.loads(raw, object_pairs_hook=pairs)
    need(raw == canonical(value), 'Held child document is not canonical')
    return value, identity


def validate(doc, config, kind, plan_sha256):
    fields = {'format', 'config', 'owner', 'authorizationSha256', 'holdSha256', 'holdIdentity',
              'tip', 'qualificationSha256', 'qualifierInvocationId', 'phaseSha256', 'phaseEndMonotonicNs',
              'restorationByMs', 'issuedAtMs', 'issuedAtMonotonicNs', 'endMonotonicNs', 'child',
              'preparation', 'measuredWhileHeld', 'publicationAuthority'}
    need(type(doc) is dict and set(doc) == fields and doc['format'] == FORMAT
         and doc['config'] == config and type(config) is dict and set(config) == CONFIG,
         'Exact current held child config required')
    need(pin(config['sourceManifestSha256']) and re.fullmatch('[a-f0-9]{12}-[0-9]{8}T[0-9]{6}Z', config['releaseId'])
         and re.fullmatch(r'proofofwork-amo-held-rehearsal-[a-f0-9]{8}\.service', config['ownerUnit'])
         and config['nativeRoot'].startswith('/var/lib/proofofwork/amo-standby/native-replay-')
         and config['ownerEntry'] == config['nativeRoot']+'/private-current-owner-v1/owner_entry.py',
         'Held child current namespace differs')
    owner, child = doc['owner'], doc['child']
    need(type(owner) is dict and set(owner) == set(OWNER)
         and re.fullmatch('amo-250k-[a-z0-9-]{1,16}', owner['attempt'])
         and all(pin(owner[k], 32) for k in ('supervisorInvocationId', 'bootId'))
         and pin(owner['supervisorSha256'])
         and all(type(owner[k]) is str and re.fullmatch('[1-9][0-9]*', owner[k]) for k in ('supervisorPid', 'supervisorStartTicks')),
         'Exact held owner identity required')
    need(type(child) is dict and set(child) == CHILD and kind in ('cold', 'hot') and child['kind'] == kind
         and pin(plan_sha256) and child['planSha256'] == plan_sha256 and pin(child['entrySha256'])
         and re.fullmatch(r'proofofwork-amo-[a-z0-9-]+\.service', child['unit'])
         and child['unit'] != config['ownerUnit'] and child['entry'].startswith(config['nativeRoot']+'/')
         and Path(child['entry']).name in ('disk_entry.py', 'held_entry.py') and '..' not in Path(child['entry']).parts
         and type(child['workSeconds']) is int and child['workSeconds'] > 0
         and type(child['stopSeconds']) is int and child['stopSeconds'] >= 60
         and child['workSeconds']+child['stopSeconds'] <= (900 if kind == 'cold' else 1800),
         'Held child work and clean-stop budget differ')
    need(all(pin(doc[k]) for k in ('authorizationSha256', 'holdSha256', 'qualificationSha256', 'phaseSha256'))
         and pin(doc['qualifierInvocationId'], 32) and doc['qualifierInvocationId'] != owner['supervisorInvocationId']
         and type(doc['tip']) is dict and set(doc['tip']) == {'height', 'hash'}
         and type(doc['tip']['height']) is int and 977230 <= doc['tip']['height'] <= 978573 and pin(doc['tip']['hash'])
         and type(doc['holdIdentity']) is list and len(doc['holdIdentity']) == 7
         and all(type(v) is int and v >= 0 for v in doc['holdIdentity'])
         and doc['measuredWhileHeld'] is True and doc['publicationAuthority'] is False,
         'Held qualification, hold or authority scope differs')
    for k in ('issuedAtMonotonicNs', 'endMonotonicNs', 'phaseEndMonotonicNs'):
        need(type(doc[k]) is str and re.fullmatch('[1-9][0-9]*', doc[k]), 'Invalid held monotonic deadline')
    start, end, phase = (int(doc[k]) for k in ('issuedAtMonotonicNs', 'endMonotonicNs', 'phaseEndMonotonicNs'))
    need(start < end <= phase and end-start == (child['workSeconds']+child['stopSeconds'])*1_000_000_000
         and all(type(doc[k]) is int and doc[k] > 0 for k in ('issuedAtMs', 'restorationByMs')),
         'Held child must reserve its complete work and stop interval')
    prep = doc['preparation']
    need(type(prep) is dict and set(prep) == {'replay', 'coldLineage', 'sourceInventories'}
         and type(prep['replay']) is dict and set(prep['replay']) == {'invocationId', 'planSha256', 'resultSha256', 'qualificationSha256'}
         and pin(prep['replay']['invocationId'], 32) and all(pin(v) for k, v in prep['replay'].items() if k != 'invocationId')
         and type(prep['coldLineage']) is dict and set(prep['coldLineage']) == {'requestSha256', 'selectionSha256'}
         and all(pin(v) for v in prep['coldLineage'].values()) and type(prep['sourceInventories']) is dict
         and 1 <= len(prep['sourceInventories']) <= 16
         and all(re.fullmatch('[a-z][a-z0-9-]{0,48}', k) and pin(v) for k, v in prep['sourceInventories'].items()),
         'Held child original preparation references differ')
    return doc


def flock_owner(records, identity, pid, access):
    """A shared backup lock can have other readers, but no exclusive owner."""
    wanted = (os.major(identity[0]), os.minor(identity[0]), identity[1])
    found = []
    for line in records.splitlines():
        row = line.split()
        if len(row) != 8 or row[1:3] != ['FLOCK', 'ADVISORY'] or row[6:] != ['0', 'EOF']:
            continue
        parts = row[5].split(':')
        if len(parts) != 3:
            continue
        if (int(parts[0], 16), int(parts[1], 16), int(parts[2])) == wanted:
            found.append((row[3], row[4]))
    need(found == [('WRITE', pid)] if access == 'WRITE' else
         ('READ', pid) in found and all(mode == 'READ' for mode, _ in found), 'Original owner kernel lock is absent')


def lock_identity(path, *, backup=False):
    if backup:
        need(path == BACKUP and path.resolve(strict=True) == path, 'Original backup coordination path changed')
    else:
        parents(path)
    fd = os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK | os.O_NOATIME | os.O_CLOEXEC)
    try:
        s = os.fstat(fd)
        need(s == path.lstat() and stat.S_ISREG(s.st_mode) and s.st_nlink == 1 and stat.S_IMODE(s.st_mode) == 0o600
             and ((s.st_dev, s.st_ino, s.st_uid, s.st_gid) == (64514, 7471419, 108, 112) if backup else s.st_uid == s.st_gid == 0),
             'Original owner coordination inode changed')
        return stamp(s)
    finally:
        os.close(fd)


def manager(units):
    names = ('Id', 'ActiveState', 'SubState', 'MainPID', 'InvocationID', 'ControlGroup')
    raw = subprocess.run(['/usr/bin/systemctl', 'show', *units, '--property='+','.join(names)],
                         check=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=4,
                         env={'PATH':'/usr/bin:/bin', 'LC_ALL':'C', 'TZ':'UTC'}).stdout
    need(0 < len(raw) <= 16384, 'Unbounded held child PID 1 readback')
    out = {}
    for block in raw.decode('utf-8').strip().split('\n\n'):
        row = dict(line.split('=', 1) for line in block.splitlines())
        unit = row.get('Id', '')
        expected = set(names) - ({'MainPID', 'ControlGroup'} if unit.endswith('.timer') else {'MainPID'} if unit.endswith('.socket') else set())
        need(set(row) == expected and unit in units and unit not in out, 'Incomplete held child PID 1 readback')
        out[unit] = row
    need(set(out) == set(units), 'Held child PID 1 unit set differs')
    return out


def process(pid, unit, entry, digest, plan=None):
    proc = Path('/proc')/pid
    before = (proc/'stat').read_text().rpartition(')')[2].split()
    status = (proc/'status').read_text()
    need(before[0] not in ('Z', 'X') and re.search(r'^Uid:\s+0\s+0\s+0\s+0$', status, re.M)
         and re.search(r'^Gid:\s+0\s+0\s+0\s+0$', status, re.M)
         and (proc/'cgroup').read_text().strip() == '0::/system.slice/'+unit
         and os.path.samefile(proc/'exe', '/usr/bin/python3'), 'Held process principal or cgroup changed')
    argv = (proc/'cmdline').read_bytes().split(b'\0')
    need(argv[-1] == b'' and argv[:4] == [b'/usr/bin/python3', b'-I', b'-B', entry.encode()]
         and (plan is None or plan.encode() in argv[4:]), 'Held process executable or selected plan differs')
    protected(entry, digest, private=False, limit=2*1024**2)
    after = (proc/'stat').read_text().rpartition(')')[2].split()
    need(before[19] == after[19] and after[0] not in ('Z', 'X'), 'Held process birth changed')
    return before[19]


class Witness:
    def __init__(self, doc, *, child=False):
        self.doc, self.child = doc, child
        self.identities = None
        self.manager_identity = None
        self.last_deep = None

    def __call__(self):
        d, owner, config = self.doc, self.doc['owner'], self.doc['config']
        need(os.getuid() == os.geteuid() == os.getgid() == os.getegid() == 0
             and os.uname().nodename.split('.')[0] == 'pow-bitcoin-01', 'Held child requires the original Node root process')
        now, wall = time.monotonic_ns(), time.time_ns()//1_000_000
        need(int(d['issuedAtMonotonicNs']) <= now < int(d['endMonotonicNs']) <= int(d['phaseEndMonotonicNs'])
             and wall < d['restorationByMs'] and abs((wall-d['issuedAtMs'])-(now-int(d['issuedAtMonotonicNs']))/1_000_000) <= 2000,
             'Held child phase, stop reserve or clock expired')
        need(Path('/proc/sys/kernel/random/boot_id').read_text().strip().replace('-', '') == owner['bootId'], 'Held child boot changed')
        root = Path(config['nativeRoot'])
        scope = root/('held-rehearsal-'+owner['supervisorInvocationId'])
        parents(scope/'unused')
        s = scope.lstat()
        need(stat.S_IMODE(s.st_mode) == 0o700, 'Held owner scope is not private')
        identities = {'scope':stamp(s)}
        _, identities['hold'] = protected(HOLD, d['holdSha256'])
        need(identities['hold'] == d['holdIdentity'], 'Original held marker inode changed')
        approval, identities['approval'] = document(root/('owner-window-'+owner['attempt']+'.json'), d['authorizationSha256'])
        need(approval['format'] == 'pow-amo-held-owner-window-v2' and approval['releaseId'] == config['releaseId']
             and approval['sourceManifestSha256'] == config['sourceManifestSha256']
             and approval['supervisorSha256'] == owner['supervisorSha256'] and approval['attempt'] == owner['attempt']
             and approval['notBeforeMs'] <= d['issuedAtMs'] < wall+1 <= approval['notAfterMs']
             and d['restorationByMs'] <= approval['notAfterMs'] and 0 < approval['maxPlannedUnavailableMs'] <= 10800000
             and approval['databaseBudgetMs'] == 4500000 and approval['rehearsalOnly'] is True
             and approval['publicationAuthority'] is False, 'Original held owner approval differs')
        consumed, identities['consumed'] = document(root/('owner-window-consumed-'+owner['attempt']+'.json'))
        need(consumed == {'authorizationSha256':d['authorizationSha256'], 'attempt':owner['attempt'],
                         'invocation':owner['supervisorInvocationId'], 'planSha256':approval['phasePlanSha256'], 'publicationAuthority':False},
             'Original single-use owner window differs')
        phase, identities['phase'] = document(scope/'held-phase-calibrate.json', d['phaseSha256'])
        need(phase['phase'] == 'calibrate' and phase['publicationAuthority'] is False
             and str(phase['phaseDeadlineMonoMs']*1_000_000) == d['phaseEndMonotonicNs']
             and 0 < phase['phaseMaxMs'] <= 2760000 and phase['futureReserveMs'] >= 4530000+900000,
             'Original held calibration phase or future reserves differ')
        need(not any(os.path.lexists(scope/name) for name in WRITER_MARKS), 'Writer material exists during calibration')
        records = Path('/proc/locks').read_text()
        for label, path, mode in (('ops', OPS, 'WRITE'), ('supervisor', scope/'supervisor.lock', 'WRITE'), ('backup', BACKUP, 'READ')):
            identities[label] = lock_identity(path, backup=label == 'backup')
            flock_owner(records, identities[label], owner['supervisorPid'], mode)
        # Directory ctime/size can change when this owner appends new immutable
        # receipts. Its device/inode and protected mode must remain identical.
        identities['scope'] = [identities['scope'][i] for i in (0, 1, 4, 5, 6)]
        need(self.identities is None or identities == self.identities, 'Held owner custody identity changed')
        self.identities = identities
        need(process(owner['supervisorPid'], config['ownerUnit'], config['ownerEntry'], owner['supervisorSha256']) == owner['supervisorStartTicks'],
             'Original owner process start differs')
        if self.child:
            need(Path('/proc/self/cgroup').read_text().strip() == '0::/system.slice/'+d['child']['unit'], 'Not the authorized calibration cgroup')
        if self.last_deep is None or now-self.last_deep >= 30_000_000_000:
            units = [config['ownerUnit'], *STOP, *KEEP]+([d['child']['unit']] if self.child else [])
            rows = manager(units)
            o = rows[config['ownerUnit']]
            need(o['ActiveState'] == 'active' and o['SubState'] == 'running' and o['MainPID'] == owner['supervisorPid']
                 and o['InvocationID'] == owner['supervisorInvocationId'] and o['ControlGroup'] == '/system.slice/'+config['ownerUnit'],
                 'PID 1 no longer owns the original supervisor')
            need(all(rows[u]['ActiveState'] == 'inactive' and rows[u].get('MainPID', '0') == '0' for u in STOP)
                 and all(rows[u]['ActiveState'] == 'active' and re.fullmatch('[1-9][0-9]*', rows[u]['MainPID']) for u in KEEP),
                 'Held production service set changed')
            stable = {u:rows[u] for u in [config['ownerUnit'], *KEEP]}
            if self.child:
                c = rows[d['child']['unit']]
                need(c['ActiveState'] == 'active' and c['SubState'] == 'running' and pin(c['InvocationID'], 32)
                     and os.environ.get('INVOCATION_ID') == c['InvocationID'] and c['ControlGroup'] == '/system.slice/'+d['child']['unit']
                     and c['MainPID'] in (str(os.getpid()), str(os.getppid())), 'Calibration is not the actual service main PID or its direct worker')
                stable['child'] = {**c, 'start':process(c['MainPID'], d['child']['unit'], d['child']['entry'], d['child']['entrySha256'], d['child']['planSha256'])}
            need(self.manager_identity is None or stable == self.manager_identity, 'Held owner or calibration service invocation changed')
            self.manager_identity, self.last_deep = stable, now
        return True


def issue(scope, *, config, child, preparation, verify_owner):
    need(verify_owner() is True and scope['publicationAuthority'] is False and scope['supervisorPid'] == str(os.getpid()),
         'Only the authenticated live owner may issue a held calibration child')
    folder = Path(config['nativeRoot'])/('held-rehearsal-'+scope['supervisorInvocationId'])
    phase_raw, _ = protected(folder/'held-phase-calibrate.json')
    _, hold_identity = protected(HOLD, scope['holdSha256'])
    mono, wall = time.monotonic_ns(), time.time_ns()//1_000_000
    doc = {'format':FORMAT, 'config':config, 'owner':{k:scope[k] for k in OWNER},
           **{k:scope[k] for k in ('authorizationSha256', 'holdSha256', 'tip', 'qualificationSha256', 'qualifierInvocationId', 'restorationByMs')},
           'holdIdentity':hold_identity, 'phaseSha256':sha(phase_raw), 'phaseEndMonotonicNs':scope['endMonotonicNs'],
           'issuedAtMs':wall, 'issuedAtMonotonicNs':str(mono),
           'endMonotonicNs':str(mono+(child['workSeconds']+child['stopSeconds'])*1_000_000_000),
           'child':child, 'preparation':preparation, 'measuredWhileHeld':True, 'publicationAuthority':False}
    validate(doc, config, child['kind'], child['planSha256'])
    witness = Witness(doc)
    need(witness() is True and verify_owner() is True, 'Owner withdrew before child issuance')
    raw = canonical(doc)
    need(len(raw) <= 65536, 'Unbounded held child capsule')
    path = folder/('held-calibration-'+child['kind']+'-'+child['planSha256']+'.json')
    fd = os.open(folder, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW | os.O_CLOEXEC)
    try:
        need(os.fstat(fd) == folder.lstat(), 'Owner scope replaced before child issuance')
        with os.fdopen(os.open(path.name, os.O_CREAT | os.O_EXCL | os.O_WRONLY | os.O_NOFOLLOW | os.O_CLOEXEC, 0o600, dir_fd=fd), 'wb') as out:
            out.write(raw)
            out.flush()
            os.fsync(out.fileno())
        os.fsync(fd)
    finally:
        os.close(fd)
    need(witness() is True and verify_owner() is True, 'Owner withdrew after child issuance')
    return {'path':str(path), 'sha256':sha(raw), 'document':json.loads(raw)}


def attach(path, digest, *, config, kind, plan_sha256):
    value, original = document(Path(path), digest)
    validate(value, config, kind, plan_sha256)
    expected = Path(config['nativeRoot'])/('held-rehearsal-'+value['owner']['supervisorInvocationId'])/('held-calibration-'+kind+'-'+plan_sha256+'.json')
    need(Path(path) == expected, 'Held calibration capsule is outside its original owner scope')
    witness = Witness(value, child=True)
    def guard():
        current, identity = document(expected, digest)
        need(current == value and identity == original, 'Held child capsule was replaced')
        return witness()
    guard()
    guard.document = value
    return guard
