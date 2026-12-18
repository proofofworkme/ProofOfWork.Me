#!/usr/bin/env python3
"""Plan/install one exact committed private UI lifecycle package.

The install is creation-only. Existing helpers, packages, holds, monitor bytes
and timers are fenced and preserved. A partial installation is never retried.
"""
import argparse
import base64
import contextlib
import fcntl
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import re
import stat
import subprocess
import sys
import types

ROOT = Path(__file__).resolve().parents[2]
UI_HOST = False
SSH = ['ssh', '-i', '/home/sixer/.ssh/proofofwork_me_ed25519', '-o', 'BatchMode=yes',
       '-o', 'IdentitiesOnly=yes', '-o', 'StrictHostKeyChecking=yes', '-o', 'ConnectTimeout=10',
       'root@77.42.91.106']
CONFIG = '/etc/proofofwork-retention/ui-lifecycle.json'
STATE = '/var/lib/proofofwork-ui-retention/state.json'
CUSTODY = '/home/sixer/ProofOfWork.Me.release-custody-ui-retention'
VPS_POLICY = {'model': 'vps-current-and-one-prior-v1', 'localBackups': False,
              'independentOffHostRecovery': False, 'authorizedAt': '2026-10-24'}
COMPLETED_ACCESS_TIME_PATHS = ['/etc/proofofwork-retention/' + name for name in (
    'audit28-held-review.json', 'audit29-approved-cleanup.json',
    'audit29-completed-retirements.json', 'ui-lifecycle.json')]
EVIDENCE = '/var/backups/proofofwork-ui/cleanup-evidence'
APPROVAL = 'df166edb2d9817dd4f8af24819880b6bf08b396b6aa483adaa141415fc709379'
SIX_GIB_FILES = (
    'audits/2026-10-16-ui-retention-repair-approval.json',
    'audits/2026-10-16-ui-retention-repair-proposal.json',
    'deploy/audit30/ui-storage.py',
    'deploy/audit30/ui-release-policy.py',
    'deploy/proofofwork-ui-verified-retention.py',
    'deploy/ui-retention/custody.py',
    'deploy/ui-retention/inventory.py',
    'deploy/ui-retention/removal.py',
    'deploy/ui-retention/lifecycle_remote.py',
    'deploy/ui-retention/install_lifecycle.py',
    'deploy/ui-retention/lifecycle.py',
    'deploy/ui-retention/retirement_receipt.py',
    'deploy/ui-retention/retirement_transition.py',
    'deploy/ui-retention/retirement_controller.py',
    'deploy/ui-retention/failed_prepare_repair.py',
    'deploy/ui-retention/failed_prepare_review.py',
    'deploy/ui-retention/reconcile_failed_prepare.py',
    'deploy/ui-retention/transport_retirement.py',
    'deploy/ui-retention/scratch_successor.py',
    'deploy/ui-scratch-capacity/successor_installer.py',
    'deploy/ui-stream-tools/installer.py',
    'audits/2026-11-18-ui-scratch-capacity-approval.json',
    'deploy/proofofwork-ui-capacity.py',
)
SEVEN_GIB_FILES = (*SIX_GIB_FILES, 'deploy/ui-retention/amo_scratch_successor.py',
                   'audits/2026-11-24-amo-ui-scratch-capacity-scope.json')
CATCHUP_SCRATCH_SCOPE = 'audits/2026-11-24-amo-catchup-ui-scratch-capacity-scope.json'
CATCHUP_FILES = (*SEVEN_GIB_FILES, CATCHUP_SCRATCH_SCOPE)
RECOVERY_FILES = tuple('deploy/ui-retention/' + name for name in (
    'amo_341_recovery.py', 'recovery_exchange.py', 'reconcile_completed_341.py'))
RECOVERED_FILES = (*CATCHUP_FILES, *RECOVERY_FILES)
SOURCE_SCRATCH_SCOPE = 'audits/2026-11-24-amo-source-ui-scratch-capacity-scope.json'
FILES = (*RECOVERED_FILES, SOURCE_SCRATCH_SCOPE)
# Frozen predecessor scope for authenticated native package upgrades.
PRE_SIX_GIB_FILES = ('audits/2026-10-16-ui-retention-repair-approval.json', 'audits/2026-10-16-ui-retention-repair-proposal.json', 'deploy/audit30/ui-storage.py', 'deploy/audit30/ui-release-policy.py', 'deploy/proofofwork-ui-verified-retention.py', 'deploy/ui-retention/custody.py', 'deploy/ui-retention/inventory.py', 'deploy/ui-retention/removal.py', 'deploy/ui-retention/lifecycle_remote.py', 'deploy/ui-retention/install_lifecycle.py', 'deploy/ui-retention/lifecycle.py', 'deploy/ui-retention/retirement_receipt.py', 'deploy/ui-retention/retirement_transition.py', 'deploy/ui-retention/retirement_controller.py', 'deploy/ui-retention/failed_prepare_repair.py', 'deploy/ui-retention/failed_prepare_review.py', 'deploy/ui-retention/reconcile_failed_prepare.py', 'deploy/ui-retention/transport_retirement.py')

SHA = re.compile(r'[0-9a-f]{64}\Z')
MAX_EVIDENCE = 64 * 1024**2
ROTATION_CONFIG_PINS = {
    '/etc/logrotate.d/rsyslog': 'b33b9a6126dfec23ec966cb43d18fbd90d053acc683f67d3c76aa49c0b1afc3b',
    '/etc/logrotate.d/ufw': '03dedaa1de48c9b708363ef4ac2ebeb35b20e47ce1f8a5d650f1335a5f37a5d1',
}


def require(ok, message):
    if not ok:
        raise ValueError(message)


def encoded(value):
    return (json.dumps(value, sort_keys=True, separators=(',', ':')) + '\n').encode()


def sha(raw):
    return hashlib.sha256(raw).hexdigest()


def safe(path, directory=False):
    path = Path(path)
    info = path.lstat()
    require(path.resolve() == path and info.st_uid == os.geteuid() and not info.st_mode & 0o7022
            and (stat.S_ISDIR(info.st_mode) if directory else stat.S_ISREG(info.st_mode)),
            'Unsafe installation path: ' + str(path))
    return info


def file_record(path):
    path = Path(path)
    before = safe(path)
    require(before.st_size <= 2 * 1024**2 and before.st_nlink == 1, 'Oversized or linked guard file')
    fd = os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NOATIME)
    try:
        require(os.fstat(fd) == before, 'Guard file identity changed: ' + str(path))
        with os.fdopen(fd, 'rb', closefd=False) as stream:
            raw = stream.read(2 * 1024**2 + 1)
        require(len(raw) == before.st_size and os.fstat(fd) == before and path.lstat() == before,
                'Guard file changed: ' + str(path))
    finally:
        os.close(fd)
    return dict(sha256=sha(raw), bytes=len(raw), mode=stat.S_IMODE(before.st_mode),
                uid=before.st_uid, gid=before.st_gid, inode=before.st_ino,
                device=before.st_dev, mtimeNs=before.st_mtime_ns, ctimeNs=before.st_ctime_ns)


def guard_inventory(prefix=Path('/')):
    def at(path):
        return prefix / path.lstrip('/')
    names = set(at('/usr/local/sbin').glob('proofofwork-ui-*'))
    names.add(at('/usr/local/sbin/proofofwork-retention-protection'))
    names.update(at('/etc/proofofwork-retention').glob('*'))
    names.discard(at(CONFIG))
    files = {str(path): file_record(path) for path in sorted(names) if path.is_file() and not path.is_symlink()}
    require(str(at('/usr/local/sbin/proofofwork-ui-capacity')) in files, 'Installed capacity guard missing')
    units = {}
    for pattern in ('proofofwork-ui-*', 'proofofwork-retention-protection*'):
        for path in sorted(at('/etc/systemd/system').glob(pattern)):
            info = path.lstat()
            require(info.st_uid == os.geteuid(), 'Foreign systemd owner')
            if path.is_symlink():
                units[str(path)] = dict(target=os.readlink(path), inode=info.st_ino,
                                        device=info.st_dev, uid=info.st_uid, gid=info.st_gid,
                                        mtimeNs=info.st_mtime_ns, ctimeNs=info.st_ctime_ns)
            elif path.is_file():
                units[str(path)] = file_record(path)
            else:
                require(path.is_dir(), 'Unexpected systemd entry')
                for child in sorted(path.iterdir()):
                    units[str(child)] = file_record(child)
    for name in ('proofofwork-ui-release-prune.timer', 'proofofwork-ui-storage-prune.timer'):
        require(units.get(str(at('/etc/systemd/system') / name), {}).get('target') == '/dev/null',
                'Broad prune timer mask differs')
    manifest = at('/var/www/.proofofwork-ui-release')
    fields = dict(line.split('=', 1) for line in manifest.read_text().splitlines())
    require(re.fullmatch(r'[0-9a-f]{12}-[0-9]{8}T[0-9]{6}Z', fields.get('release_id', '')),
            'Malformed current release ID')
    prior = at('/var/backups/proofofwork-ui/rollback-roots') / ('proofofwork-www-pre-' + fields['release_id']) / '.proofofwork-ui-release'
    return {'files': files, 'units': units, 'currentManifest': file_record(manifest),
            'previousManifest': file_record(prior), 'releaseId': fields['release_id'],
            'existingPackages': sorted(p.name for p in at(EVIDENCE).glob('*tools-*') if p.is_dir()),
            'configAbsent': not os.path.lexists(at(CONFIG)), 'stateAbsent': not os.path.lexists(at(STATE))}


def sync(path):
    fd = os.open(path, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW)
    try:
        os.fsync(fd)
    finally:
        os.close(fd)


def save(path, raw):
    safe(path.parent, True)
    fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o600)
    with os.fdopen(fd, 'wb') as stream:
        stream.write(raw)
        stream.flush()
        os.fsync(stream.fileno())
    sync(path.parent)


def committed_payload(root=ROOT):
    def git(*args):
        return subprocess.check_output(['git', '-C', str(root), *args])
    require(not git('status', '--porcelain', '--untracked-files=no'), 'Commit reviewed tracked changes before packaging')
    commit = git('rev-parse', 'HEAD').decode().strip()
    tree = git('rev-parse', 'HEAD^{tree}').decode().strip()
    files = {}
    for path in FILES:
        raw = git('show', commit + ':' + path)
        require(raw == (root / path).read_bytes(), 'Package file differs from committed source: ' + path)
        files[path] = {'base64': base64.b64encode(raw).decode(), 'sha256': sha(raw), 'bytes': len(raw)}
    require(files[FILES[0]]['sha256'] == APPROVAL, 'Repair approval bytes differ')
    manifest = {'schema': 'pow-ui-retention-package-v1', 'sourceCommit': commit, 'sourceTree': tree,
                'files': {p: {'sha256': v['sha256'], 'bytes': v['bytes']} for p, v in files.items()}}
    package_sha = sha(encoded(manifest))
    package = EVIDENCE + '/ui-lifecycle-tools-' + package_sha
    config = {'schema': 'pow-ui-retention-lifecycle-config-v1', 'scopeApprovalSha256': APPROVAL,
              'sourceCommit': commit, 'sourceTree': tree, 'package': {'path': package, 'sha256': package_sha},
              'controller': {'path': package + '/deploy/ui-retention/lifecycle_remote.py',
                             'sha256': files['deploy/ui-retention/lifecycle_remote.py']['sha256']},
              'approval': {'path': package + '/' + FILES[0], 'sha256': APPROVAL},
              'statePath': STATE, 'offHostCustodyRoot': None, 'retentionPolicy': VPS_POLICY}
    return {'manifest': manifest, 'files': files, 'config': config, 'configSha256': sha(encoded(config))}


def validate_payload(payload, *, allow_legacy=False):
    manifest = payload['manifest']
    scope = set(FILES)
    prior = set(PRE_SIX_GIB_FILES)
    previous = prior - {'deploy/ui-retention/transport_retirement.py'}
    legacy = previous - {'deploy/ui-retention/failed_prepare_repair.py',
                      'deploy/ui-retention/failed_prepare_review.py',
                      'deploy/ui-retention/reconcile_failed_prepare.py'}
    require(set(payload['files']) == set(manifest['files'])
            and (set(payload['files']) == scope or allow_legacy and set(payload['files']) in (legacy, previous, prior, set(SIX_GIB_FILES), set(SEVEN_GIB_FILES), set(CATCHUP_FILES), set(RECOVERED_FILES))),
            'Expanded package file scope')
    require(manifest['schema'] == 'pow-ui-retention-package-v1'
            and re.fullmatch('[0-9a-f]{40}', manifest['sourceCommit'])
            and re.fullmatch('[0-9a-f]{40}', manifest['sourceTree']), 'Invalid package source identity')
    for relative, value in payload['files'].items():
        raw = base64.b64decode(value['base64'], validate=True)
        require(len(raw) <= 2 * 1024**2 and len(raw) == value['bytes']
                and sha(raw) == value['sha256'] and manifest['files'][relative] ==
                {'sha256': value['sha256'], 'bytes': value['bytes']}, 'Package file binding differs')
    config = payload['config']
    package_sha = sha(encoded(manifest))
    package = EVIDENCE + '/ui-lifecycle-tools-' + package_sha
    expected = {'schema': 'pow-ui-retention-lifecycle-config-v1', 'scopeApprovalSha256': APPROVAL,
                'sourceCommit': manifest['sourceCommit'], 'sourceTree': manifest['sourceTree'],
                'package': {'path': package, 'sha256': package_sha},
                'controller': {'path': package + '/deploy/ui-retention/lifecycle_remote.py',
                               'sha256': manifest['files']['deploy/ui-retention/lifecycle_remote.py']['sha256']},
                'approval': {'path': package + '/' + FILES[0], 'sha256': APPROVAL},
                'statePath': STATE, 'offHostCustodyRoot': CUSTODY}
    # Read/authenticate legacy packages during a sealed completion-preserving
    # upgrade. Every newly committed payload selects the explicit VPS policy.
    if 'retentionPolicy' in config:
        expected.update(offHostCustodyRoot=None, retentionPolicy=VPS_POLICY)
    if 'payloadRetirement' in config:
        retirement = config['payloadRetirement']
        require(isinstance(retirement, dict) and set(retirement) == {
            'mode', 'proposalSha256', 'receipt', 'priorConfigSha256', 'sourceIndex', 'policyCodeSha256'}
            and retirement['mode'] == 'complete' and SHA.fullmatch(retirement['policyCodeSha256']),
            'Only completed authenticated retirement can be preserved')
        expected['payloadRetirement'] = retirement
        anchor = config.get('payloadRetirementSourceConfig')
        if anchor is not None:
            require(set(anchor) == {'path', 'sha256'} and SHA.fullmatch(anchor['sha256'])
                    and anchor['path'] == EVIDENCE + '/older-backup-retirement-6fd05dc1e04e/successor-config.json',
                    'Retirement source config anchor differs')
            expected['payloadRetirementSourceConfig'] = anchor
        else:
            require(retirement['policyCodeSha256'] == package_sha,
                    'Changed retirement package requires authenticated source config')
    require(config == expected and sha(encoded(config)) == payload['configSha256']
            and payload['files'][FILES[0]]['sha256'] == APPROVAL, 'Expanded or unbound lifecycle configuration')


def preserve_retirement(payload, before):
    """Carry historical retirement authority into one reviewed package upgrade."""
    old_config = json.loads(base64.b64decode(before['configBase64']))
    binding = old_config.get('payloadRetirement')
    if binding is None:
        require(old_config.get('payloadRetirementSourceConfig') is None,
                'Unbound retirement source config')
        require(payload['config'].get('payloadRetirement') is None
                and payload['config'].get('payloadRetirementSourceConfig') is None,
                'Upgrade cannot introduce retirement authority')
        return payload
    review = before.get('completedReview', before.get('publicationReview', {}))
    require((review.get('fullCompletionVerified') is True or review.get('publicationPreserved') is True)
            and review.get('verifiedRetiredPayloads', {}).get('receipt') == binding['receipt'],
            'Retirement upgrade requires fully verified completed context')
    value = json.loads(json.dumps(payload))
    value['config']['payloadRetirement'] = binding
    value['config']['payloadRetirementSourceConfig'] = old_config.get('payloadRetirementSourceConfig') or {
        'path': EVIDENCE + '/older-backup-retirement-6fd05dc1e04e/successor-config.json',
        'sha256': sha(base64.b64decode(before['configBase64']))}
    value['configSha256'] = sha(encoded(value['config']))
    validate_payload(value)
    return value


def read_bound(path, expected=None):
    path = Path(path)
    before = safe(path)
    require(before.st_nlink == 1 and before.st_size <= MAX_EVIDENCE, 'Unsafe bound evidence size/links')
    fd = os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NOATIME)
    try:
        require(os.fstat(fd) == before, 'Bound evidence identity changed')
        with os.fdopen(fd, 'rb', closefd=False) as stream:
            raw = stream.read(MAX_EVIDENCE + 1)
        require(len(raw) <= MAX_EVIDENCE and os.fstat(fd) == before and path.lstat() == before,
                'Bound evidence changed')
    finally:
        os.close(fd)
    require(expected is None or SHA.fullmatch(expected) and sha(raw) == expected, 'Bound evidence SHA differs')
    return raw


def evidence_inventory(directory):
    safe(directory, True)
    paths = sorted(directory.iterdir())
    require(len(paths) <= 100000, 'Evidence enumeration exceeds bound')
    out = {}
    for path in paths:
        info = path.lstat()
        require(info.st_uid == os.geteuid() and not info.st_mode & 0o7022
                and (stat.S_ISREG(info.st_mode) or stat.S_ISDIR(info.st_mode)), 'Unsafe evidence entry')
        out[path.name] = {k: getattr(info, 'st_' + k) for k in
                         ('mode', 'uid', 'gid', 'ino', 'dev', 'nlink', 'size', 'mtime_ns', 'ctime_ns')}
    return out


@contextlib.contextmanager
def deploy_lock(prefix):
    path = prefix / 'run/proofofwork-ui/deploy.lock'
    before = safe(path)
    require(before.st_nlink == 1, 'Linked deployment lock')
    fd = os.open(path, os.O_RDONLY | os.O_NOFOLLOW)
    try:
        require(os.fstat(fd) == before, 'Deployment lock changed')
        fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
        yield
    finally:
        os.close(fd)


def existing_runtime(config_sha, prefix=Path('/')):
    # Authenticate every installed package byte before importing its verifier.
    raw = read_bound(prefix / CONFIG.lstrip('/'), config_sha)
    config = json.loads(raw)
    package = prefix / config['package']['path'].lstrip('/')
    manifest_raw = read_bound(package / 'package.json', config['package']['sha256'])
    manifest = json.loads(manifest_raw)
    require(set(manifest['files']) in (set(FILES), set(RECOVERED_FILES), set(CATCHUP_FILES), set(SEVEN_GIB_FILES), set(SIX_GIB_FILES), set(PRE_SIX_GIB_FILES), set(PRE_SIX_GIB_FILES) - {'deploy/ui-retention/transport_retirement.py'}, set(PRE_SIX_GIB_FILES) - {'deploy/ui-retention/transport_retirement.py', 'deploy/ui-retention/failed_prepare_repair.py',
                          'deploy/ui-retention/failed_prepare_review.py',
                          'deploy/ui-retention/reconcile_failed_prepare.py'}),
            'Installed package scope differs')
    files = {}
    for relative, value in manifest['files'].items():
        data = read_bound(package / relative, value['sha256'])
        require(len(data) == value['bytes'], 'Installed file size differs')
        files[relative] = dict(value, base64=base64.b64encode(data).decode())
    validate_payload({'manifest': manifest, 'files': files, 'config': config, 'configSha256': config_sha}, allow_legacy=True)
    spec = importlib.util.spec_from_file_location('upgrade_old_lifecycle', package / 'deploy/ui-retention/lifecycle_remote.py')
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    config, digest, package = module.validate_config(CONFIG, config_sha)
    storage = module.load_module('upgrade_old_storage', package / 'deploy/audit30/ui-storage.py')
    retirement_module = module.load_module('upgrade_old_retirement', package / 'deploy/ui-retention/retirement_receipt.py')
    policy = module.load_module('upgrade_old_policy', package / 'deploy/audit30/ui-release-policy.py',
                                _BOUND_STORAGE=storage, _BOUND_RETIREMENT=retirement_module)
    custody = module.load_module('upgrade_old_custody', package / 'deploy/ui-retention/custody.py')
    custody.load_helpers()
    retirement = None
    if config.get('payloadRetirement') is not None:
        retirement = retirement_module.load_verified_retirement(config['payloadRetirement'], storage.Layout(),
                        lambda layout: storage.protected_pair(layout, {}))
    return module.Runtime(config, digest, storage, policy, custody,
                          **({'retirement': retirement} if retirement is not None else {}))


def local_interruption(binding):
    raw = read_bound(binding['path'], binding['sha256'])
    proof = json.loads(raw)
    require(proof.get('schema') == 'pow-ui-retention-readonly-interruption-v1'
            and proof.get('offHostCustodyRootAbsent') is True
            and proof.get('ordinaryCustodyProofAbsent') is True
            and proof.get('ordinaryAppliedReceiptAbsent') is True
            and proof.get('localEvidenceDirectoryEntries') == ['prepared.json'], 'Interruption proof scope differs')
    stopped = proof['localOrchestrator']
    require(type(stopped['pid']) is int and stopped['pid'] > 1 and stopped['signal'] == 'SIGINT'
            and stopped['exitCode'] == 130 and not os.path.lexists('/proc/' + str(stopped['pid'])),
            'Interrupted orchestrator is not proven stopped')
    prepared_path = Path(proof['prepared']['path'])
    safe(prepared_path.parent, True)
    require(prepared_path.name == 'prepared.json'
            and sorted(p.name for p in prepared_path.parent.iterdir()) == ['prepared.json'],
            'Local custody or subsequent phase evidence exists')
    prepared_raw = read_bound(prepared_path, proof['prepared']['sha256'])
    prepared = json.loads(prepared_raw)
    require(all(prepared[k] == proof['prepared'][k] for k in ('receipt', 'stateSha256', 'cycleId')),
            'Interruption does not bind exact prepared cycle')
    require(not os.path.lexists(CUSTODY), 'Custody export root already exists; explicit reconciliation required')
    read_bound(proof['log']['path'], proof['log']['sha256'])
    return {'binding': binding, 'base64': base64.b64encode(raw).decode(),
            'prepared': {k: prepared[k] for k in ('receipt', 'intent', 'stateSha256', 'cycleId', 'pendingToken')}}


def prepared_guard_reconciliation(before, current, layout):
    """Classify only obsolete prepared evidence; never authorize execution."""
    require(set(before) == set(current)
            and all(encoded(before[key]) == encoded(current[key]) for key in before if key != 'heldCensus'),
            'Prepared upgrade changed hold/mask/missing/non-census guards')
    left = before['heldCensus']; right = current['heldCensus']
    require(len(left) == len(right) and [r['path'] for r in left] == [r['path'] for r in right]
            and len({r['path'] for r in left}) == len(left), 'Prepared upgrade changed held-path scope/order')
    permitted = {str(layout.prefix / ('var/log/' + family + suffix))
                 for family in ('auth.log', 'kern.log', 'syslog', 'ufw.log')
                 for suffix in ('', '.1', *('.' + str(n) + '.gz' for n in range(2, 49)))}
    changes = []
    for old, now in zip(left, right):
        if encoded(old) == encoded(now):
            continue
        require(old['path'] in permitted and old.get('exists') is True and now.get('exists') is True
                and set(old) == set(now) == {'path', 'exists', 'device', 'inode', 'mode', 'uid', 'gid'}
                and stat.S_ISREG(old['mode']) and stat.S_ISREG(now['mode'])
                and encoded({k: v for k, v in old.items() if k != 'inode'}) == encoded({k: v for k, v in now.items() if k != 'inode'})
                and type(old['inode']) is int and old['inode'] > 0
                and type(now['inode']) is int and now['inode'] > 0,
                'Prepared upgrade drift exceeds fixed regular-log inode rotation')
        changes.append({'path': old['path'], 'expected': old, 'actual': now})
    return {'schema': 'pow-ui-prepared-guard-supersession-v1',
            'oldGuardsSha256': sha(encoded(before)), 'currentGuardsSha256': sha(encoded(current)),
            'differences': changes, 'ordinaryExecutionAuthorized': False,
            'qualification': 'Only the abandoned prepared cycle is superseded; its original plan remains immutable.'}


def verify_prepared_bytes_for_supersession(storage, plan, layout, current_guards):
    """Full old-controller byte proofs without constructing an executable plan.

    The old plan's unrelated log census may be obsolete. All artifact, source,
    provenance, reference and capacity bindings remain exact. This verifier has
    no execution path and returns no modified plan or reusable execution guard.
    """
    storage.validate_plan(plan, layout, 'future-retention', APPROVAL)
    require(not plan['moves'] and 'reconciliation' not in plan, 'Expanded prepared supersession scope')
    storage.compare_guards(layout, current_guards, [])
    require(storage.hash_read(layout.capacity, 1024**2)[0] == plan['capacityHelperSha256'],
            'Prepared capacity helper changed')
    require(storage.hash_read(Path(storage.__file__).resolve(), 1024**2)[0] == plan['controllerSha256'],
            'Prepared controller binding changed')
    protected = plan['protected']; cache = {}
    paths = [row['path'] for row in plan['delete']]
    admitted = storage.load_citation_review(plan.get('citationReview'), layout, protected,
                                            plan['kind'], paths, APPROVAL)
    storage.references(paths, layout.refs + [Path(row['path']) for row in protected['sources']], reviewed_files=admitted)
    for key in ('current', 'previous'):
        expected = protected[key]
        actual = storage.release_proof(Path(expected['path']), layout, cache)
        require(actual['fields'] == expected['fields'], 'Prepared protected release provenance changed')
        storage.match_snapshot(actual['snapshot'], expected['snapshot'])
        retained = cache[str(layout.archives / expected['fields']['archive_name'])]
        archived = next((row for row in plan['archives'] if row['path'] == retained['path']), None)
        require(archived is not None, 'Prepared retained archive binding absent')
        storage.match_snapshot(retained['snapshot'], archived['snapshot'])
        require([row['path'] for row in retained['sidecars']] == [row['path'] for row in archived['sidecars']],
                'Prepared retained archive sidecar scope changed')
        for actual_sidecar, expected_sidecar in zip(retained['sidecars'], archived['sidecars']):
            storage.match_snapshot(actual_sidecar, expected_sidecar)
    for row in protected['sources']:
        storage.match_snapshot(storage.snapshot(Path(row['path']), links=True), row['snapshot'])
    for row in plan['delete']:
        storage.match_snapshot(storage.snapshot(Path(row['path'])), row['snapshot'])
        if row['kind'] == 'rollback-root':
            actual = storage.release_proof(Path(row['path']), layout, cache)
            require(actual['fields'] == row['release']['fields'], 'Prepared candidate provenance changed')
    for row in plan['archives']:
        storage.match_snapshot(storage.snapshot(Path(row['path'])), row['snapshot'])
        for sidecar in row['sidecars']:
            storage.match_snapshot(storage.snapshot(Path(sidecar['path'])), sidecar)
    storage.compare_guards(layout, current_guards, [])


def prepared_review(runtime, request):
    state, state_sha = runtime.state()
    require(state_sha == request['stateSha256'], 'Prepared state changed after interruption')
    require(state and state.get('status') == 'retention-incomplete' and not state.get('activePhase')
            and state.get('pending', {}).get('stage') == 'prepared'
            and not runtime.unfinished_intents(), 'Only a sealed prepared-before-custody cycle can be upgraded')
    pending = state['pending']
    expected = request['interruption']['prepared']
    require(pending['cycleId'] == expected['cycleId'] and pending['token'] == expected['pendingToken']
            and state['lastIntent'] == expected['intent'] and pending['index'] == state['index'],
            'Interrupted cycle identity changed')
    prefix = runtime.layout.evidence / ('ui-lifecycle-' + pending['cycleId'])
    require(expected['intent']['path'] == str(prefix) + '-intent.json'
            and expected['receipt']['path'] == str(prefix) + '-completed.json', 'Prepared receipt namespace differs')
    intent = json.loads(read_bound(expected['intent']['path'], expected['intent']['sha256']))
    receipt = json.loads(read_bound(expected['receipt']['path'], expected['receipt']['sha256']))
    require(intent['operation'] == 'prepare-cycle' and intent['operationId'] == pending['cycleId']
            and intent['configSha256'] == runtime.config_sha and receipt['intent'] == expected['intent']
            and receipt['ok'] is True and receipt['publicationHealthy'] is True
            and receipt['stateSha256'] == state_sha and receipt['stateRevision'] == state['revision']
            and receipt['cycleId'] == pending['cycleId'] and receipt['pendingToken'] == pending['token']
            and receipt['index'] == state['index'], 'Sealed preparation does not authenticate current state')
    plan = json.loads(read_bound(pending['ordinaryPlan']['path'], pending['ordinaryPlan']['sha256']))
    require(receipt['ordinaryPlan'] == dict(pending['ordinaryPlan'], value=plan)
            and runtime.S.digest(plan) == pending['ordinaryPlan']['sha256']
            and plan['policyScope']['admissionIndex'] == state['index'], 'Prepared ordinary plan differs')
    require(plan['safeguards'] == pending['context']['guards'] == intent['context']['guards'],
            'Sealed prepared guard bindings differ')
    if 'heldIdentityModel' in plan['safeguards']:
        require(hasattr(runtime.S, 'guard_model'), 'Prepared guard model is unsupported by its installed controller')
        guards, _ = runtime.S.safeguards(runtime.layout, model=runtime.S.guard_model(plan['safeguards']))
    else:
        guards, _ = runtime.S.safeguards(runtime.layout)
    guard_reconciliation = prepared_guard_reconciliation(plan['safeguards'], guards, runtime.layout)
    if guard_reconciliation['differences']:
        # Configured rotation is pinned independently of the permitted inode
        # drift. These files and all log data remain outside the upgrade scope.
        configs = [{'path': str(runtime.layout.prefix / path.lstrip('/')), 'sha256': digest}
                   for path, digest in ROTATION_CONFIG_PINS.items()]
        require(len(configs) == 2, 'Unexpected configured log rotation scope')
        for binding in configs:
            read_bound(binding['path'], binding['sha256'])
        guard_reconciliation['rotationConfigFiles'] = configs
        verify_prepared_bytes_for_supersession(runtime.S, plan, runtime.layout, guards)
    else:
        runtime.S.verify_plan(plan, runtime.layout)
    runtime.P.load_index(state['index']['path'], state['index']['sha256'], runtime.layout, APPROVAL)
    pair = plan['protected']
    context = {'pair': runtime.P.pair_ids(pair), 'guards': guards,
               'manifests': {k: runtime.S.hash_read(Path(pair[k]['path']) / '.proofofwork-ui-release')[0]
                             for k in ('current', 'previous')}}
    require(pending['context'] == intent['context']
            and {k: v for k, v in context.items() if k != 'guards'} ==
                {k: v for k, v in pending['context'].items() if k != 'guards'}, 'Prepared protected pair changed')
    runtime.S.compare_guards(runtime.layout, guards, [])
    https = json.loads(read_bound(pending['httpsReceipt']['path'], pending['httpsReceipt']['sha256']))
    runtime.verify_publication(https, pending['publicationReceipt'], pair, context)
    interrupted = json.loads(base64.b64decode(request['interruption']['base64'], validate=True))
    remote_pid = interrupted['remoteReadOnlyQualifier']['pid']
    require(type(remote_pid) is int and remote_pid > 1 and not os.path.lexists('/proc/' + str(remote_pid)),
            'Interrupted remote qualifier still exists')
    prepared_time = Path(expected['receipt']['path']).stat().st_mtime_ns
    for path in runtime.layout.evidence.iterdir():
        if path.name.startswith(('bounded-retention-', 'ui-retention-custody-', 'audit30-future-retention-')):
            require(path.lstat().st_mtime_ns < prepared_time, 'Post-preparation custody/retirement evidence exists')
    return {'state': state, 'stateSha256': state_sha, 'context': context,
            'phase': {k: pending[k] for k in ('cycleId', 'token', 'ordinaryPlan', 'httpsReceipt', 'publicationReceipt')},
            'prepareIntent': expected['intent'], 'prepareReceipt': expected['receipt'],
            'ordinarySnapshotsVerified': True, 'noRetirementStarted': True,
            'guardReconciliation': guard_reconciliation}


def upgrade_inventory(request, prefix=Path('/')):
    with deploy_lock(prefix):
        return upgrade_inventory_locked(request, prefix)


def successor_capacity(payload, runtime):
    """The new package must have room to verify the state its own install creates."""
    if getattr(runtime, 'retirement', None) is None:
        return None
    def source(name):
        return base64.b64decode(payload['files']['deploy/ui-retention/' + name]['base64'], validate=True)
    rules = verifier_module(payload, 'capacity_retirement', 'deploy/ui-retention/retirement_receipt.py', {
        '_BOUND_AMO_341_SOURCE': source('amo_341_recovery.py'),
        '_BOUND_AMO_341_EXCHANGE_SOURCE': source('recovery_exchange.py'),
        '_BOUND_FAILED_PREPARE_REPAIR': verifier_module(payload, 'capacity_failed_prepare_repair',
                                                        'deploy/ui-retention/failed_prepare_repair.py')})
    context = rules.load_verified_retirement(runtime.config['payloadRetirement'], runtime.layout,
                                             lambda layout: runtime.S.protected_pair(layout, {}))
    require(context.proof == runtime.retirement.proof, 'New package changed authenticated retirement proof')
    state, _ = runtime.state()
    return context.verify_successor_capacity(state, runtime.config_sha, runtime.config)


def upgrade_capacity(value, prefix=Path('/')):
    """Read-only: would the reviewed package verify its own installed state?"""
    require(set(value) == {'configSha256', 'payload'}, 'Expanded capacity request')
    validate_payload(value['payload'])
    with deploy_lock(prefix):
        return successor_capacity(value['payload'], existing_runtime(value['configSha256'], prefix))


def publication_review(runtime, request):
    """Qualify an exact published state while preserving its predecessor."""
    payload = request['verificationPayload']; validate_payload(payload)
    rules = verifier_module(payload, 'publication_upgrade_rules', 'deploy/ui-retention/retirement_receipt.py')
    pin = rules.publication_upgrade_pin(request['configSha256'], request['stateSha256'])
    require(set(request) == {'mode', 'configSha256', 'stateSha256', 'publication', 'https', 'verificationPayload'}
            and request['mode'] == 'publication-preserved' and pin is not None,
            'Publication-preserving request differs')
    state, state_sha = runtime.state()
    require(state_sha == pin['state'] and not runtime.unfinished_intents(),
            'Publication-preserving source state changed')
    pair, context = runtime.current()
    require(context['pair'] == {'current': pin['live'], 'previous': pin['previous']},
            'Publication-preserving live pair differs')
    evidence = {}
    for key in ('publication', 'https'):
        row = request[key]
        require(set(row) == {'path', 'sha256', 'base64'} and row['sha256'] == pin[key + 'Sha256'],
                'Publication evidence binding differs')
        raw = read_bound(row['path'], row['sha256'])
        require(raw == base64.b64decode(row['base64'], validate=True), 'Publication evidence bytes differ')
        evidence[key] = json.loads(raw)
    publication = runtime.verify_publication(evidence['https'],
        {k: request['publication'][k] for k in ('path', 'sha256')}, pair, context)
    if pin == rules.WALLET_PUBLICATION_UPGRADE:
        rules.verify_wallet_publication_rule(runtime.private_stage_rule(publication))
    require(runtime.retirement is not None, 'Historical retirement proof is required')
    runtime.load_index(state['index']['path'], state['index']['sha256'])
    runtime.retirement.verify_payloads(runtime.layout)
    third = runtime.S.release_proof(runtime.layout.roots / ('proofofwork-www-pre-' + pin['previous']), runtime.layout, {})
    require(third['fields']['release_id'] == pin['third'], 'Third retained release differs')
    roots = {pair[k]['fields']['release_id']: pair[k] for k in ('current', 'previous')}
    roots[pin['third']] = third
    proof = {'authority': pin, 'retentionComplete': False, 'deletionPerformed': False,
             'publicationPerformed': False, 'publication': request['publication'], 'https': request['https'],
             'context': context, 'preservedRoots': roots}
    rules.publication_upgrade_proof(proof, state, runtime.config)
    return {'state': state, 'stateSha256': state_sha, 'context': context,
            'publicationPreserved': True, 'publicationVerification': proof,
            'verifiedRetiredPayloads': runtime.retirement.proof}


def completed_review(runtime, request):
    """Authenticate a completed cycle without replacing any of its proofs."""
    state, state_sha = runtime.state()
    require(state_sha == request['stateSha256'], 'Completed state changed after review')
    require(state and state.get('status') == 'complete' and not state.get('pending')
            and not state.get('activePhase') and not runtime.unfinished_intents(),
            'Only a sealed completed cycle can use a completion-preserving upgrade')
    status = runtime.status({'requireComplete': True})
    require(status['stateSha256'] == state_sha and status['context'] == state['completedContext'],
            'Completed context changed')
    return completed_phase_evidence(runtime, state, state_sha, status)


def completed_phase_evidence(runtime, state, state_sha, status):
    """Authenticate the original completed phase against the already reviewed context."""
    checkpoint, checkpoint_sha = state, state_sha
    # Repeated compatible upgrades retain the original completed phase bytes.
    for _ in range(16):
        upgrade = checkpoint.get('lastUpgrade', {})
        if upgrade.get('preservedCompletedCycleId') != state['lastCompleted']['cycleId']:
            break
        prior_path = Path(upgrade['intentPath']).parent / 'prior-state.json'
        prior = json.loads(read_bound(prior_path, upgrade['priorStateSha256']))
        require(all(prior[k] == state[k] for k in ('index', 'completedContext', 'lastCompleted', 'lastIntent'))
                and prior['status'] == 'complete' and not prior.get('pending') and not prior.get('activePhase'),
                'Prior completed upgrade chain differs')
        checkpoint, checkpoint_sha = prior, upgrade['priorStateSha256']
    else:
        raise ValueError('Completed upgrade chain exceeds bound')
    retired = status.get('verifiedRetiredPayloads')
    if retired:
        # Retirement is its own sealed state transition. The original completion
        # remains immutable and predates its config/index/revision patch.
        binding = checkpoint.get('lastPayloadRetirement')
        require(binding and runtime.retirement is not None, 'Missing retirement checkpoint')
        transition = json.loads(read_bound(binding['path'], binding['sha256']))
        prior = json.loads(read_bound(transition['priorState']['path'], transition['priorState']['sha256']))
        origin = dict(prior, **transition['statePatch'], lastPayloadRetirement=binding)
        if checkpoint == origin:
            require(transition['terminalReceipt'] == retired['receipt']
                    and checkpoint_sha == sha(encoded(origin)), 'Retirement checkpoint authority differs')
            return {'state': state, 'stateSha256': state_sha, 'context': status['context'],
                    'completionIntent': binding, 'completionReceipt': retired['receipt'],
                    'lastCompleted': state['lastCompleted'], 'fullCompletionVerified': True,
                    'verifiedRetiredPayloads': retired, 'retirementCheckpoint': binding}
    # A storage adoption is an explicit new terminal proof, not the missing
    # original apply completion. Its sealed state is a valid upgrade checkpoint.
    adoption = runtime.storage_adoption(checkpoint) if hasattr(runtime, 'storage_adoption') else None
    if adoption and checkpoint == adoption['state']:
        return {'state': state, 'stateSha256': state_sha, 'context': status['context'],
                'completionIntent': adoption['intent'], 'completionReceipt': adoption['receipt'],
                'lastCompleted': state['lastCompleted'], 'fullCompletionVerified': True,
                'storageCompletionAdopted': True}
    intent_binding = checkpoint['lastIntent']
    intent = json.loads(read_bound(intent_binding['path'], intent_binding['sha256']))
    path = Path(intent_binding['path'])
    require(path.parent == runtime.layout.evidence and path.name.endswith('-intent.json')
            and intent['operation'] == ('complete-vps-cycle' if state['lastCompleted'].get('retentionPolicy') == VPS_POLICY else 'complete-cycle')
            and intent['configSha256'] == checkpoint['configSha256'],
            'Completed phase intent differs')
    receipt_path = path.with_name(path.name.removesuffix('-intent.json') + '-completed.json')
    receipt_raw = read_bound(receipt_path); receipt = json.loads(receipt_raw)
    require(receipt.get('ok') is True and receipt.get('retentionComplete') is True
            and receipt['intent'] == intent_binding and receipt['stateSha256'] == checkpoint_sha
            and receipt['stateRevision'] == checkpoint['revision'] and receipt['index'] == state['index']
            and receipt['cycleId'] == state['lastCompleted']['cycleId'], 'Completed terminal receipt differs')
    return {'state': state, 'stateSha256': state_sha, 'context': status['context'],
            'completionIntent': intent_binding,
            'completionReceipt': {'path': str(receipt_path), 'sha256': sha(receipt_raw)},
            'lastCompleted': state['lastCompleted'], 'fullCompletionVerified': True,
            **({'verifiedRetiredPayloads': retired} if retired else {}),
            **({'bootLogRotation': status['verifiedBootLogRotation']} if 'verifiedBootLogRotation' in status else {}),
            **({'monthlyLogRotation': status['verifiedMonthlyLogRotation']} if 'verifiedMonthlyLogRotation' in status else {}),
            **({'preservedFallback': status['verifiedPreservedFallback']} if 'verifiedBootLogRotation' in status
               and status.get('verifiedPreservedFallback') is not None else {}),
            **({'accessTimeReconciliation': status['verifiedAccessTimeReconciliation']}
               if getattr(runtime, 'completion_access_time_reconciliation', None) is not None else {}),
            **({'historicalBulkPreservation': status['verifiedHistoricalBulkPreservation']}
               if getattr(runtime, 'completion_historical_bulk_preservation', None) is not None else {})}


def verifier_module(payload, name, relative, bindings=None):
    value = types.ModuleType(name)
    value.__file__ = '/bound/' + relative
    if bindings:
        value.__dict__.update(bindings)
    sys.modules[name] = value
    exec(compile(base64.b64decode(payload['files'][relative]['base64'], validate=True),
                 value.__file__, 'exec'), value.__dict__)
    return value


def boot_rotation_verifier(payload, old_runtime):
    validate_payload(payload)
    require(payload['config'].get('retentionPolicy') == VPS_POLICY and old_runtime.config.get('retentionPolicy') == VPS_POLICY,
            'Boot rotation requires VPS-only policy')
    package = Path(old_runtime.config['package']['path'])
    manifest = json.loads(read_bound(package / 'package.json', old_runtime.config['package']['sha256']))
    changed = {'deploy/audit30/ui-storage.py', 'deploy/audit30/ui-release-policy.py',
               'deploy/ui-retention/lifecycle_remote.py', 'deploy/ui-retention/install_lifecycle.py',
               'deploy/ui-retention/lifecycle.py'}
    for name, file in manifest['files'].items():
        require(name in changed or payload['files'][name]['sha256'] == file['sha256'],
                'Boot-log verifier cannot replace other retention dependencies')
    storage = verifier_module(payload, 'boot_rotation_storage', 'deploy/audit30/ui-storage.py')
    policy = verifier_module(payload, 'boot_rotation_policy', 'deploy/audit30/ui-release-policy.py',
                             {'_BOUND_STORAGE': storage})
    controller = verifier_module(payload, 'boot_rotation_controller', 'deploy/ui-retention/lifecycle_remote.py')
    pin = controller.BOOT_ROTATION_COMPLETION
    require(old_runtime.config_sha == pin['config'] and old_runtime.state()[1] == pin['state'],
            'Boot-log verifier only admits the reviewed complete state')
    return controller.Runtime(old_runtime.config, old_runtime.config_sha, storage, policy,
                              old_runtime.C, layout=old_runtime.layout)



def monthly_companion_loader(package,manifest,changed):
    """Only unchanged, authenticated installed siblings resolve for readonly code."""
    observed={}
    def load(name,path,**bindings):
        path=Path(path)
        try:relative=str(path.relative_to('/bound'))
        except ValueError:
            try:relative=str(path.relative_to(package))
            except ValueError:raise ValueError('Monthly verifier helper escapes authenticated package')
        require(relative in manifest['files'] and relative not in changed,
                'Monthly readonly verifier cannot substitute a changed companion')
        pin=manifest['files'][relative];actual=package/relative
        raw=read_bound(actual,pin['sha256'])
        require(len(raw)==pin['bytes'],'Monthly companion size differs')
        module=types.ModuleType(name);module.__file__=str(actual)
        module.__dict__.update(bindings);sys.modules[name]=module
        exec(compile(raw,str(actual),'exec'),module.__dict__)
        read_bound(actual,pin['sha256'])
        observed[relative]=dict(pin)
        return module
    return load,observed

def monthly_rotation_verifier(payload,old_runtime,descriptor):
    """Read-only candidate admission against one exact complete predecessor."""
    validate_payload(payload)
    recovery_bindings={
        '_BOUND_AMO_341_SOURCE':base64.b64decode(payload['files']['deploy/ui-retention/amo_341_recovery.py']['base64'],validate=True),
        '_BOUND_AMO_341_EXCHANGE_SOURCE':base64.b64decode(payload['files']['deploy/ui-retention/recovery_exchange.py']['base64'],validate=True)}
    controller=verifier_module(payload,'monthly_controller','deploy/ui-retention/lifecycle_remote.py',recovery_bindings)
    storage=verifier_module(payload,'monthly_storage','deploy/audit30/ui-storage.py')
    pin=controller.MONTHLY_ROTATION_COMPLETION
    require(descriptor=={'model':storage.MONTHLY_ROTATING_LOG_GUARD_MODEL,
                         'observationSha256':pin['observation']}
            and old_runtime.config_sha==pin['config'] and old_runtime.state()[1]==pin['state']
            and old_runtime.config['package']['sha256']==pin['package'],
            'Monthly verifier requires exact sealed 347')
    old=json.loads(read_bound(Path(old_runtime.config['package']['path'])/'package.json',pin['package']))
    allowed={'deploy/audit30/ui-storage.py','deploy/audit30/ui-release-policy.py','deploy/ui-retention/lifecycle_remote.py',
             'deploy/ui-retention/install_lifecycle.py','deploy/ui-retention/retirement_receipt.py'}
    require(set(payload['files'])==set(old['files'])
            and {name for name in old['files'] if payload['manifest']['files'][name]!=old['files'][name]}==allowed,
            'Monthly verifier changed unrelated package bytes')
    controller.load_module,companions=monthly_companion_loader(Path(old_runtime.config['package']['path']),old,allowed)
    retirement_module=verifier_module(payload,'monthly_retirement','deploy/ui-retention/retirement_receipt.py',{
        **recovery_bindings,
        '_BOUND_FAILED_PREPARE_REPAIR':controller.load_module('monthly_failed_prepare_repair',
            Path('/bound/deploy/ui-retention/failed_prepare_repair.py'))})
    policy=verifier_module(payload,'monthly_policy','deploy/audit30/ui-release-policy.py',
        {'_BOUND_STORAGE':storage,'_BOUND_RETIREMENT':retirement_module})
    retirement=retirement_module.load_verified_retirement(old_runtime.config.get('payloadRetirement'),
        old_runtime.layout,lambda layout:storage.protected_pair(layout,{}))
    runtime=controller.Runtime(old_runtime.config,old_runtime.config_sha,storage,policy,
             old_runtime.C,layout=old_runtime.layout,retirement=retirement)
    runtime.lock_fd=old_runtime.lock_fd
    runtime.monthly_companion_bindings=companions
    return runtime

def boot_execution_completion_verifier(payload, old_runtime, descriptor):
    """One exact sealed349 enters a source-bound indirect execution attestation."""
    validate_payload(payload)
    require(payload['config'].get('retentionPolicy') == VPS_POLICY
            and old_runtime.config.get('retentionPolicy') == VPS_POLICY,
            'Boot completion requires the unchanged VPS policy')
    recovery_bindings={
        '_BOUND_AMO_341_SOURCE':base64.b64decode(payload['files']['deploy/ui-retention/amo_341_recovery.py']['base64'],validate=True),
        '_BOUND_AMO_341_EXCHANGE_SOURCE':base64.b64decode(payload['files']['deploy/ui-retention/recovery_exchange.py']['base64'],validate=True)}
    controller=verifier_module(payload,'boot_completion_controller','deploy/ui-retention/lifecycle_remote.py',recovery_bindings)
    storage=verifier_module(payload,'boot_completion_storage','deploy/audit30/ui-storage.py')
    require(descriptor == storage.BOOT_EXECUTION_COMPLETION_DESCRIPTOR,
            'Boot completion descriptor differs')
    package=Path(old_runtime.config['package']['path'])
    old=json.loads(read_bound(package/'package.json',old_runtime.config['package']['sha256']))
    allowed={'deploy/audit30/ui-storage.py','deploy/audit30/ui-release-policy.py','deploy/ui-retention/lifecycle_remote.py',
             'deploy/ui-retention/install_lifecycle.py','deploy/ui-retention/retirement_receipt.py'}
    require(set(payload['files'])==set(old['files'])
            and {name for name in old['files'] if payload['manifest']['files'][name]!=old['files'][name]}==allowed,
            'Boot completion verifier changed unrelated package bytes')
    controller.load_module,companions=monthly_companion_loader(package,old,allowed)
    retirement_module=verifier_module(payload,'boot_completion_retirement','deploy/ui-retention/retirement_receipt.py',{
        **recovery_bindings,
        '_BOUND_FAILED_PREPARE_REPAIR':controller.load_module('boot_completion_failed_prepare_repair',
            Path('/bound/deploy/ui-retention/failed_prepare_repair.py'))})
    pin=retirement_module.SEALED_349
    state,state_sha=old_runtime.state()
    require(old_runtime.config_sha==pin['config'] and state_sha==pin['state']
            and state['revision']==349 and state['configSha256']==pin['config']
            and old_runtime.config['package']['sha256']==pin['package']
            and all(old_runtime.config[k]==old[k] for k in ('sourceCommit','sourceTree')),
            'Boot completion verifier requires exact sealed349')
    policy=verifier_module(payload,'boot_completion_policy','deploy/audit30/ui-release-policy.py',
        {'_BOUND_STORAGE':storage,'_BOUND_RETIREMENT':retirement_module})
    retirement=retirement_module.load_verified_retirement(old_runtime.config.get('payloadRetirement'),
        old_runtime.layout,lambda layout:storage.protected_pair(layout,{}))
    runtime=controller.Runtime(old_runtime.config,old_runtime.config_sha,storage,policy,
             old_runtime.C,layout=old_runtime.layout,retirement=retirement)
    runtime.lock_fd=old_runtime.lock_fd
    runtime.boot_completion_companion_bindings=companions
    runtime.boot_execution_completion=storage.verify_boot_execution_completion(old_runtime.layout.prefix)
    return runtime


def boot_reexecution_verifier(payload, old_runtime, descriptor):
    """Verify one later boot-log execution for the exact completed predecessor."""
    validate_payload(payload)
    require(payload['config'].get('retentionPolicy') == VPS_POLICY
            and old_runtime.config.get('retentionPolicy') == VPS_POLICY
            and old_runtime.retirement is not None,
            'Boot re-execution requires the unchanged VPS retention authority')
    package = old_runtime.config['package']
    installed = json.loads(read_bound(Path(package['path']) / 'package.json', package['sha256']))
    required = {'deploy/audit30/ui-storage.py', 'deploy/audit30/ui-release-policy.py'}
    candidate = payload['manifest']['files']
    changed = {name for name in candidate if candidate[name] != installed['files'].get(name)}
    require(set(candidate) == set(installed['files'])
            and required <= changed <= required | {'deploy/ui-retention/install_lifecycle.py'},
            'Boot re-execution verifier changed unrelated package bytes')
    storage = verifier_module(payload, 'boot_reexecution_storage', 'deploy/audit30/ui-storage.py')
    require(encoded(descriptor) == encoded(storage.BOOT_REEXECUTION_DESCRIPTOR),
            'Boot re-execution descriptor differs')
    pin = storage.BOOT_REEXECUTION_PREDECESSOR
    state, state_sha = old_runtime.state()
    require(old_runtime.config_sha == state['configSha256'] == pin['configSha256']
            and state_sha == pin['stateSha256'] and package['sha256'] == pin['packageSha256']
            and state['revision'] == pin['revision'] and state.get('status') == 'complete'
            and not state.get('pending') and not state.get('activePhase')
            and state['lastCompleted']['cycleId'] == pin['cycleId']
            and all(old_runtime.config[k] == installed[k] for k in ('sourceCommit', 'sourceTree')),
            'Boot re-execution requires the exact sealed predecessor')
    policy = verifier_module(payload, 'boot_reexecution_policy', 'deploy/audit30/ui-release-policy.py',
                             {'_BOUND_STORAGE': storage, '_BOUND_RETIREMENT': old_runtime.P.retirement_module()})
    runtime = type(old_runtime)(old_runtime.config, old_runtime.config_sha, storage, policy, old_runtime.C,
                                layout=old_runtime.layout, retirement=old_runtime.retirement)
    runtime.lock_fd = old_runtime.lock_fd
    runtime.boot_reexecution = storage.verify_boot_reexecution(runtime.layout.prefix)
    return runtime


def expired_journal_verifier(payload, old_runtime):
    """Admit only the approved completed state using committed new proof code."""
    validate_payload(payload)
    require(payload['config'].get('retentionPolicy') == VPS_POLICY
            and old_runtime.config.get('retentionPolicy') == VPS_POLICY, 'Journal migration requires VPS-only policy')
    package = Path(old_runtime.config['package']['path'])
    manifest = json.loads(read_bound(package / 'package.json', old_runtime.config['package']['sha256']))
    for name, file in manifest['files'].items():
        require(name in {'deploy/audit30/ui-storage.py', 'deploy/audit30/ui-release-policy.py',
                         'deploy/ui-retention/install_lifecycle.py'}
                or payload['files'][name]['sha256'] == file['sha256'],
                'Journal migration cannot replace other retention dependencies')
    storage = verifier_module(payload, 'expired_journal_storage', 'deploy/audit30/ui-storage.py')
    pin = storage.EXPIRED_BOOT_JOURNAL
    require(old_runtime.config_sha == pin['config'] and old_runtime.state()[1] == pin['state'],
            'Journal migration only admits the reviewed complete state')
    policy = verifier_module(payload, 'expired_journal_policy', 'deploy/audit30/ui-release-policy.py',
                             {'_BOUND_STORAGE': storage})
    controller = verifier_module(payload, 'expired_journal_controller', 'deploy/ui-retention/lifecycle_remote.py')
    return controller.Runtime(old_runtime.config, old_runtime.config_sha, storage, policy,
                              old_runtime.C, layout=old_runtime.layout)


def repair_verifier_runtime(payload, old_runtime, access_time_reconciliation=None, historical_bulk_preservation=None):
    """Use only reviewed new verifier bytes; never patch the installed module."""
    validate_payload(payload)
    if historical_bulk_preservation is not None:
        require(payload['config'].get('retentionPolicy') == VPS_POLICY
                and payload['config'].get('offHostCustodyRoot') is None,
                'Historical bulk preservation requires committed VPS-only policy')
    package = Path(old_runtime.config['package']['path'])
    manifest = json.loads(read_bound(package / 'package.json', old_runtime.config['package']['sha256']))
    for relative in old_runtime.C.SOURCES.values():
        require(payload['files'][relative]['sha256'] == manifest['files'][relative]['sha256'],
                'Config-transition repair cannot replace custody dependencies')
    custody = verifier_module(payload, 'repair_new_custody', 'deploy/ui-retention/custody.py',
                     {name: getattr(old_runtime.C, name) for name in old_runtime.C.SOURCES})
    coordinator = verifier_module(payload, 'repair_new_coordinator', 'deploy/ui-retention/lifecycle_remote.py')
    require(hasattr(coordinator.Runtime, 'completion_transitions'), 'Reviewed coordinator lacks explicit transition verification')
    return coordinator.Runtime(old_runtime.config, old_runtime.config_sha, old_runtime.S, old_runtime.P, custody,
                               layout=old_runtime.layout,
                               completion_access_time_reconciliation=access_time_reconciliation,
                               completion_historical_bulk_preservation=historical_bulk_preservation)


def local_guard_refusal(binding, payload):
    path = Path(binding['path']); raw = read_bound(path, binding['sha256'])
    require(ROOT in path.parents, 'Guard refusal must be committed repository evidence')
    relative = str(path.relative_to(ROOT))
    require(relative.startswith('audits/') and relative.endswith('.json'), 'Unexpected guard refusal path')
    committed = subprocess.check_output(['git', '-C', str(ROOT), 'show', payload['manifest']['sourceCommit'] + ':' + relative])
    require(committed == raw, 'Guard refusal differs from committed source')
    value = json.loads(raw)
    guard_refusal_shape(value)
    if value['schema'] == 'pow-ui-custody-completed-config-guard-refusal-v1':
        for bound in (value['completedCycle']['local'], value['completedUpgrade']['plan'], value['completedUpgrade']['result'],
                      value['failure']['log'], value['failure']['emptyOutput'], value['guardObservation'], value['stateObservation']):
            read_bound(bound['path'], bound['sha256'])
    return {'binding': binding, 'base64': base64.b64encode(raw).decode()}


def guard_refusal_shape(value):
    historical = value.get('schema') == 'pow-ui-custody-completed-config-guard-refusal-v1'
    compact = value.get('schema') == 'pow-ui-custody-completed-holds-guard-refusal-v1'
    require((historical or compact) and value.get('scopeApprovalSha256') == APPROVAL
            and value.get('retirementReplayAllowed') is False
            and value['guardDifference']['onlyChangedPaths'] == ([CONFIG] if historical else COMPLETED_ACCESS_TIME_PATHS)
            and value['guardDifference']['otherHoldRowsUnchanged'] is True
            and value['guardDifference']['timersUnchanged'] is True, 'Expanded config guard refusal')
    if compact:
        proof = value.get('accessTimeReconciliation', {})
        require(proof.get('schema') == 'pow-ui-completed-holds-access-time-v1'
                and proof.get('rows') == value['guardDifference'].get('rows')
                and isinstance(proof.get('rows'), list) and len(proof['rows']) == 4
                and all(isinstance(row, dict) and set(row) == {'before', 'current'}
                        and all(isinstance(row[key], dict) and row[key].get('path') == path
                                for key in ('before', 'current'))
                        for path, row in zip(COMPLETED_ACCESS_TIME_PATHS, proof['rows'])),
                'Expanded compact hold access-time refusal')


def validate_guard_refusal(request, runtime):
    bound = request['guardRefusal']; raw = base64.b64decode(bound['base64'], validate=True)
    require(len(raw) <= 1024**2 and sha(raw) == bound['binding']['sha256'], 'Guard refusal SHA differs')
    value = json.loads(raw); state, state_sha = runtime.state()
    guard_refusal_shape(value)
    require(value['config']['path'] == CONFIG and value['config']['sha256'] == runtime.config_sha == request['configSha256']
            and value['state']['path'] == STATE and value['state']['sha256'] == state_sha == request['stateSha256']
            and value['state']['revision'] == state['revision'] and value['state']['status'] == state['status'] == 'complete'
            and value['installedSourceCommit'] == runtime.config['sourceCommit']
            and value['qualifiedPlan']['sha256'] == state['lastCompleted']['custodyPlan']['sha256']
            and value['completedCycle']['cycleId'] == state['lastCompleted']['cycleId'],
            'Guard refusal does not bind existing completion')
    read_bound(value['completedCycle']['receipt']['path'], value['completedCycle']['receipt']['sha256'])
    require(value['completedUpgrade']['receipt']['path'] == state['lastUpgrade']['completionPath'],
            'Guard refusal upgrade receipt differs')
    read_bound(value['completedUpgrade']['receipt']['path'], value['completedUpgrade']['receipt']['sha256'])
    access_time = value.get('accessTimeReconciliation')
    if access_time is not None:
        historical = value['schema'] == 'pow-ui-custody-completed-config-guard-refusal-v1'
        require(access_time.get('schema') == ('pow-ui-completed-config-access-time-v1' if historical else 'pow-ui-completed-holds-access-time-v1')
                and access_time.get('configSha256') == runtime.config_sha
                and access_time.get('stateSha256') == state_sha
                and access_time.get('cycleId') == state['lastCompleted']['cycleId']
                and access_time.get('planSha256') == state['lastCompleted']['custodyPlan']['sha256']
                and access_time.get('resultSha256') == state['lastCompleted']['custodyResult']['sha256']
                and (not historical or (access_time.get('before') == value['guardDifference'].get('oldLifecycleConfig')
                                        and access_time.get('current') == value['guardDifference'].get('currentLifecycleConfig'))),
                'Access-time refusal does not bind the exact completed evidence')
    bulk = value.get('historicalBulkPreservation')
    if bulk is not None:
        require(value['schema'] == 'pow-ui-custody-completed-holds-guard-refusal-v1'
                and bulk.get('schema') == 'pow-ui-completed-historical-bulk-preservation-v1'
                and bulk.get('path') == '/var/backups/proofofwork-ui/transport-evidence/historical-archives-boost-20261002T013023Z'
                and bulk.get('configSha256') == runtime.config_sha and bulk.get('stateSha256') == state_sha
                and bulk.get('cycleId') == state['lastCompleted']['cycleId']
                and bulk.get('planSha256') == state['lastCompleted']['custodyPlan']['sha256']
                and bulk.get('resultSha256') == state['lastCompleted']['custodyResult']['sha256'],
                'Historical bulk refusal does not bind the exact completed evidence')
    return access_time


def completed_package_review(payload, package, old_runtime, review):
    """New code must independently accept the preserved completion before CAS."""
    spec = importlib.util.spec_from_file_location('upgrade_new_lifecycle', package / 'deploy/ui-retention/lifecycle_remote.py')
    module = importlib.util.module_from_spec(spec); spec.loader.exec_module(module)
    storage = module.load_module('upgrade_new_storage', package / 'deploy/audit30/ui-storage.py')
    retirement_module = module.load_module('upgrade_new_retirement', package / 'deploy/ui-retention/retirement_receipt.py')
    policy = module.load_module('upgrade_new_policy', package / 'deploy/audit30/ui-release-policy.py',
                                _BOUND_STORAGE=storage, _BOUND_RETIREMENT=retirement_module)
    custody = module.load_module('upgrade_new_custody', package / 'deploy/ui-retention/custody.py'); custody.load_helpers()
    retirement = None
    if payload['config'].get('payloadRetirement') is not None:
        retirement_module.source_config(payload['config'])
        retirement = retirement_module.load_verified_retirement(payload['config']['payloadRetirement'], old_runtime.layout,
                        lambda layout: storage.protected_pair(layout, {}))
        require(retirement.proof == review.get('verifiedRetiredPayloads') == old_runtime.retirement.proof,
                'New package changed authenticated retirement proof')
    runtime = module.Runtime(payload['config'], payload['configSha256'], storage, policy, custody,
                             layout=old_runtime.layout, **({'retirement': retirement} if retirement is not None else {}))
    _, context = runtime.current(**({'guard_model':storage.ROTATING_LOG_GUARD_MODEL} if 'bootLogRotation' in review else {}))
    state = review['state']; index = state['index']
    scope = runtime.policy_scope(index)
    require(not scope['eligible'], 'New package finds eligible ordinary assets')
    extra = scope.get('preservedRelease1042')
    if extra is not None:
        old_scope = old_runtime.policy_scope(index)
        prior_extra = old_scope.get('preservedRelease1042')
        require(old_scope.get('preservedFallback') == scope.get('preservedFallback'),
                'Additive hold changed existing fallback proof')
        if prior_extra is None:
            require(context['pair'] == {'current':storage.PRESERVED_1042_INTRODUCER,
                                      'previous':storage.PRESERVED_1042_PREDECESSOR}
                    and not old_scope['eligible'] and not scope['eligible'],
                    '1042 hold may only be introduced at exact completed e266/1042 pair')
            # It was protected by the old verified current/prior pair already.
            # No formerly eligible or absent object can be revived by migration.
            paths = set(extra['snapshotSha256'])
            pair, _ = old_runtime.current()
            cache = {}
            old_runtime.S.release_proof(Path(storage.preserved_1042_paths(runtime.layout)[0]),
                                       runtime.layout, cache)
            policy.verify_1042_hold(extra, runtime.layout, pair, cache)
        else:
            require(prior_extra == extra, 'Upgrade removed or changed existing 1042 hold')
    elif old_runtime.policy_scope(index).get('preservedRelease1042') is not None:
        raise ValueError('Upgrade cannot remove the exact 1042 hold')
    boot_proofs = {'preservedRelease1042':extra} if extra is not None else {}
    if retirement is not None:
        require(scope.get('verifiedRetiredPayloads') == retirement.proof,
                'New package lost retirement-aware index authority')
        boot_proofs['verifiedRetiredPayloads'] = retirement.proof
    if 'bootReexecution' in review:
        attestation = storage.verify_boot_reexecution(runtime.layout.prefix)
        require(encoded(attestation) == encoded(review['bootReexecution']),
                'Boot re-execution changed before activation')
        boot_proofs['bootReexecution'] = attestation
    if 'journalEvidenceMigration' in review:
        attestation = storage.verify_expired_boot_journal(storage.EXPIRED_BOOT_JOURNAL['invocation'])
        require(attestation == review['journalEvidenceMigration'], 'Journal migration attestation changed')
        boot_proofs['journalEvidenceMigration'] = attestation
    if 'bootExecutionCompletion' in review:
        attestation=storage.verify_boot_execution_completion(runtime.layout.prefix)
        require(encoded(attestation)==encoded(review['bootExecutionCompletion']),'Boot completion changed before activation')
        original=module.Runtime(old_runtime.config,old_runtime.config_sha,storage,policy,custody,
                                layout=old_runtime.layout,retirement=retirement)
        original.lock_fd=old_runtime.lock_fd
        require(encoded(original.completed_monthly_rotation(state,review['stateSha256'],context))==encoded(review.get('monthlyLogRotation'))
                and review.get('monthlyLogRotation') is not None,
                'Boot completion changed the preserved monthly projection')
        boot_proofs['bootExecutionCompletion']=attestation
    elif 'bootLogRotation' in review:
        original = module.Runtime(old_runtime.config, old_runtime.config_sha, storage, policy, custody, layout=old_runtime.layout)
        require(original.completed_boot_rotation(state, review['stateSha256'], context) == review['bootLogRotation'],
                'Reviewed boot-log transition changed before package activation')
        require(scope.get('preservedFallback') == review.get('preservedFallback'),
                'Reviewed fallback witness changed before package activation')
        boot_proofs['bootLogRotation'] = review['bootLogRotation']
        if scope.get('preservedFallback') is not None:
            boot_proofs['preservedFallback'] = scope['preservedFallback']
    elif 'monthlyLogRotation' in review:
        original=module.Runtime(old_runtime.config,old_runtime.config_sha,storage,old_runtime.P,
                                old_runtime.C,layout=old_runtime.layout,retirement=old_runtime.retirement)
        original.lock_fd=old_runtime.lock_fd
        require(original.completed_monthly_rotation(state,review['stateSha256'],context)==review['monthlyLogRotation'],
                'Monthly transition changed before activation')
        boot_proofs['monthlyLogRotation']=review['monthlyLogRotation']
    else:
        require(context == review['context'], 'New package changes completed protected context')
    if state['lastCompleted'].get('retentionPolicy') == VPS_POLICY:
        verification = runtime.verify_vps_completion(state, context)
        storage.compare_guards(runtime.layout, context['guards'], [])
        return {'context': review['context'], 'index': index, 'lastCompleted': state['lastCompleted'],
                **boot_proofs,
                'vpsVerification': verification, 'fullCompletionVerified': True}
    plan_binding = state['lastCompleted']['custodyPlan']; result_binding = state['lastCompleted']['custodyResult']
    plan = json.loads(read_bound(plan_binding['path'], plan_binding['sha256']))
    result = json.loads(read_bound(result_binding['path'], result_binding['sha256']))
    expected_lifecycle = (old_runtime.completion_lifecycle(state, index)
                          if hasattr(old_runtime, 'completion_lifecycle') else old_runtime.lifecycle(index))
    require(plan['lifecycle'] == expected_lifecycle, 'Preserved custody authority differs')
    # Approval content is identical, but its immutable package path changes.
    # The preserved plan intentionally retains its original approval binding.
    transitions = runtime.completion_transitions(state)
    access_time = review.get('accessTimeReconciliation')
    bulk = review.get('historicalBulkPreservation')
    verified = custody.verify_final_result(plan, plan_binding['sha256'], result, result_binding['sha256'],
                                **({'config_transitions': transitions} if transitions else {}),
                                **({'config_access_time_reconciliation': access_time} if access_time is not None else {}),
                                **({'historical_bulk_preservation': bulk} if bulk is not None else {}))
    storage.compare_guards(runtime.layout, context['guards'], [])
    return {'context': context, 'index': index, 'lastCompleted': state['lastCompleted'],
            'custodyLifecycle': plan['lifecycle'],
            'verifiedConfigTransitions': transitions,
            'fullCompletionVerified': True,
            **({'verifiedAccessTimeReconciliation': verified['verifiedAccessTimeReconciliation']}
               if access_time is not None else {}),
            **({'verifiedHistoricalBulkPreservation': verified['verifiedHistoricalBulkPreservation']}
               if bulk is not None else {})}


PRIOR_AMO_RELEASE = '56da86069b00-20261123T214728Z'
PRIOR_AMO_INSTALLER = '2247f8f6a25c53d541e859cc6108e33a0a480eb6ad931000a35d91fca67ddb46'
AMO_SCRATCH_SCOPE = 'audits/2026-11-24-amo-ui-scratch-capacity-scope.json'
AMO_SCRATCH_SHA = '512d190246031cbaa5ff8ceec32955ddfa742a4c893e0777d03f6af0967459a8'
CATCHUP_SCRATCH_SHA = '2bde67832b5a80106d226c49081e89c3637ac7b8a21959706392a237f00c379f'
CATCHUP_PRIOR_STAGE = {
    'releaseId': '31d335e99ad8-20261124T032904Z',
    'commit': '31d335e99ad8ffb4f22fa8a2aa18482919122ebb',
    'tree': '2e6335642d6a4051a3581295ff81f6c0f0e1dd09',
    'installerSha256': '6a6ff97923e4fe1dc9ce6c4dbc6d1dc1971aa23a4fd9ef7aa399362b33b34cce',
    'approvalSha256': 'f08f5eb9450915470ebcd06c5030c562bcc8bdd0e190637e96f3f8fde717e16f',
    'frameSha256': '1a7bcd74eedd73014b248d3591beee2831750de11e15937953e9797a496d98c4',
    'intentSha256': '52f64c3b783e3246c14fd1b91872a0f6291c85478615402c9673aafe8952d814',
}


SOURCE_SCRATCH_SHA = 'c0c4ed4f3a00187260d5577d7257b67091566f89e0d5fa83ba10b1d6e1fd2d23'
SOURCE_PRIOR_STAGE = {
    'releaseId': '5058d1b7f1be-20261124T130342Z',
    'commit': '5058d1b7f1be8331d88d61ad93c15c4019775d9f',
    'tree': '9b9b961e59732eb32d660715929a8d3046f10be5',
    'installerSha256': 'e0aedaf9b0a26dce815e0e3611c482f915c76118946cc034dac23db11b337a6e',
    'approvalSha256': '37817b8806f97eee66342a9d67aa5cb404c8b63c563e7c2ae5ea13b6b1f0db04',
    'frameSha256': '6ea55a82c1745c4f40392e85e8bb91f53acdd1b1ee8692cfddc857b813394a3c',
    'intentSha256': 'b0b5baf00f9933db9e9fc74c70b564e821d344304b27eb18fc8122136193a8a0',
    'installedSha256': '8c127ae891fee6838c36fcc77312619a58c5d29e0a1aa8f970e8db410ae5923b',
    'rolledBackSha256': '809a66275696e1022ef8f821f31edb31ccaa71ebab5f7641d119e081714aa73f',
}
SOURCE_SURFACE_STREAM_SHA = '6296a606dbed278584bda07a754684488e3004ce5e4126b72485a56a4f70d477'
SOURCE_PARTIAL_STAGE = {
    'releaseId': SOURCE_PRIOR_STAGE['releaseId'],
    'planSha256': '4788f5a9740d3f51f6775c26afcef983efae1a225757972248d54140c03f6e56',
    'surfaceTerminalSha256': '33e17c19ca9025bb4cdca9e7807ed8d07635c40cea9bf5d52098d0b842abf059',
    'managedArchiveSha256': '331b17d3c527fc5b3166a42d221aa5a2b8cafa3e67bf6789d5fd5f71fd7d9816',
    'sourceAbsent': True, 'publicationAbsent': True,
}


def source_partial_stage(prefix):
    """Bind the retained surface stage and the empty source/publication names under the deploy lock."""
    prior = SOURCE_PARTIAL_STAGE
    rid = prior['releaseId']
    base = prefix / 'var/tmp/proofofwork-deploy'
    archive = prefix / 'var/backups/proofofwork-ui/releases' / ('proofofwork-ui-release-' + rid + '.tgz')
    plan = json.loads(read_bound(base / ('recovery-plan-' + rid + '-initial.json'), prior['planSha256']))
    stage = base / ('proofofwork-www-stage-' + rid)
    surface = json.loads(read_bound(base / ('recovery-transport-' + rid + '-surfaces-stage-initial') /
                                    'receipt.json', prior['surfaceTerminalSha256']))
    require(all(plan[k] == surface[k] == SOURCE_PRIOR_STAGE[k] for k in ('releaseId', 'commit', 'tree'))
            and plan['publicationAttempt'] == 'initial' and plan['amoDirectStage']['approvalSha256'] == SOURCE_PRIOR_STAGE['approvalSha256']
            and surface['ok'] is True and surface['productionPublished'] is False and surface['historicalDeletion'] is False
            and surface['phase'] == 'surfaces-stage' and surface['planSha256'] == prior['planSha256']
            and surface['archiveSha256'] == prior['managedArchiveSha256']
            and surface['managedArchive'] == '/' + str(archive.relative_to(prefix)), '5058 partial stage evidence differs')
    safe(stage, True)
    archive_stat = safe(archive)
    require(archive_stat.st_nlink == 1 and 0 < archive_stat.st_size <= plan['stageArchiveUpperBoundBytes']
            and read_bound(Path(str(archive) + '.sha256')).decode('ascii').split() == [surface['archiveSha256'], archive.name],
            '5058 retained archive or sidecar differs')
    # The historical sidecar alone does not prove present archive bytes. Bound the
    # stream by the sealed plan and retain the descriptor and named inode at both ends.
    with os.fdopen(os.open(archive, os.O_RDONLY | os.O_NOATIME | os.O_NOFOLLOW | os.O_NONBLOCK), 'rb') as source:
        require(os.fstat(source.fileno()) == archive_stat, '5058 archive changed on open')
        digest = hashlib.sha256()
        remaining = archive_stat.st_size
        while remaining:
            chunk = source.read(min(1024**2, remaining))
            require(chunk, 'Truncated 5058 archive')
            digest.update(chunk)
            remaining -= len(chunk)
        require(not source.read(1) and os.fstat(source.fileno()) == archive_stat == archive.lstat()
                and digest.hexdigest() == prior['managedArchiveSha256'], '5058 archive contents changed')
    stream = json.loads(read_bound(base / ('audit5-stream-surfaces-' + rid + '.json'), SOURCE_SURFACE_STREAM_SHA))
    require(stream['status'] == 'verified' and stream['releaseId'] == rid and stream['kind'] == 'surfaces'
            and stream['archiveSha256'] == plan['surfaces']['sha256']
            and stream['compressedBytes'] == plan['surfaces']['compressedBytes'], '5058 surface stream differs')
    preserved = base / ('proofofwork-ui-surfaces-' + rid)
    safe(preserved, True)
    require(surface['preservedInput'] == stream['extractedRoot'] == '/' + str(preserved.relative_to(prefix)),
            '5058 surface input differs')
    alternate = prefix / 'var/backups/proofofwork-ui/transport-evidence' / rid
    source_names = ('proofofwork-ui-source-' + rid, 'audit5-stream-source-' + rid + '.json', '.audit5-stream-source-' + rid)
    missing = [root / name for root in (base, alternate) for name in source_names]
    missing.extend((stage / '.proofofwork-ui-release', Path(str(archive) + '.provenance'),
                    base / ('recovery-transport-' + rid + '-source-initial'), base / ('amo-source-recovery-' + rid + '-r1'),
                    base / ('recovery-publish-' + rid + '-initial')))
    require(not any(os.path.lexists(path) for path in missing), '5058 source or publication disposition changed')
    return dict(prior)


def prior_stage_reversal(prefix, request):
    """Under the existing deploy lock, re-use the retained installer's read-only inode verifier."""
    digest = request['priorStageApprovalSha256']
    stages = {item['approvalSha256']: item for item in (CATCHUP_PRIOR_STAGE, SOURCE_PRIOR_STAGE)}
    stage = stages.get(digest) or {
        'releaseId': PRIOR_AMO_RELEASE, 'installerSha256': PRIOR_AMO_INSTALLER,
        'commit': '56da86069b0064a52ddc2880c2b3f00e3a651fd1', 'tree': '25b9f4bcbcb980803efddc53766788c8d4c9daaf',
    }
    directory = prefix / 'tmp' / ('proofofwork-amo-installer-' + stage['releaseId'] + '-initial')
    require(stat.S_IMODE(safe(directory, True).st_mode) == 0o700, 'Unsafe prior stage inputs')
    installer = directory / 'amo_stage_installer.py'
    raw = read_bound(installer, stage['installerSha256'])
    native = {'__name__': 'verified_prior_amo_installer', '__file__': str(installer)}
    exec(compile(raw, str(installer), 'exec'), native)
    approval = native['sealed_approval'](directory / 'amo-approval.json', digest)
    require(all(approval[k] == stage[k] for k in ('releaseId', 'commit', 'tree')) and approval['publicationAttempt'] == 'initial'
            and request['configSha256'] == approval['configSha256']
            and request['stateSha256'] == approval['stateSha256'], 'Wrong predecessor stage or lifecycle')
    frame_raw = native['readinfo'](directory / 'amo-helper-frame.json', 4 * native['MAX'], mode=0o600)[0]
    if 'frameSha256' in stage:
        require(sha(frame_raw) == stage['frameSha256'], 'Retained helper frame differs')
    frame = json.loads(frame_raw)
    require(frame_raw == native['encoded'](frame) and set(frame) == {'approvalSha256','helpers'}
            and frame['approvalSha256'] == digest and set(frame['helpers']) == set(native['SOURCE']),
            'Wrong prior stage frame')
    payloads = {k: base64.b64decode(v, validate=True) for k, v in frame['helpers'].items()}
    binaries = {k: prefix / path.relative_to('/') for k, path in native['BINARY'].items()}
    store = prefix / native['STORE'].relative_to('/')

    def protected():
        read_bound(prefix / CONFIG.lstrip('/'), approval['configSha256'])
        read_bound(prefix / STATE.lstrip('/'), approval['stateSha256'])

    status = native['operate']('status', store, binaries, approval, payloads, protected, None)
    require(status['rollbackComplete'] and not status['active'] and set(status['positions'].values()) == {'before'},
            'Prior stage grant requires terminal reversal and both original helpers')
    if 'intentSha256' in stage:
        require(status['intentSha256'] == stage['intentSha256'], 'Retained stage intent differs')
    # A reversal before installation cannot represent this previously active grant.
    return dict(status, installedSha256=sha(read_bound(store / digest / 'installed.json', stage.get('installedSha256'))),
                rolledBackSha256=sha(read_bound(store / digest / 'rolled-back.json', stage.get('rolledBackSha256'))))


def require_stage_reversal(payload, old_config, request, before, prefix):
    files = payload['manifest']['files']
    edges = ((AMO_SCRATCH_SCOPE, AMO_SCRATCH_SHA), (CATCHUP_SCRATCH_SCOPE, CATCHUP_SCRATCH_SHA),
             (SOURCE_SCRATCH_SCOPE, SOURCE_SCRATCH_SHA))
    if not any(scope in files for scope, _ in edges):
        return
    package = old_config['package']
    old_manifest = json.loads(read_bound(prefix / package['path'].lstrip('/') / 'package.json', package['sha256']))
    for scope, pin in edges:
        if scope not in files:
            continue
        require(files[scope]['sha256'] == pin, 'Unknown AMO capacity bridge scope')
        if scope in old_manifest['files']:
            require(old_manifest['files'][scope]['sha256'] == pin, 'Changed historical AMO capacity scope')
            continue
        baseline = json.loads(base64.b64decode(payload['files'][scope]['base64'], validate=True))['preBridge']
        proof = before.get('priorStageReversal', {})
        require(package['sha256'] == baseline['packageManifestSha256'] and request.get('mode') == 'completed-cycle'
                and request['configSha256'] == baseline['configSha256'] and request['stateSha256'] == baseline['stateSha256']
                and proof.get('rollbackComplete') is True,
                'AMO capacity bridge requires the exact baseline and verified predecessor stage reversal')
        if scope == SOURCE_SCRATCH_SCOPE:
            require(request.get('priorStageApprovalSha256') == SOURCE_PRIOR_STAGE['approvalSha256']
                    and all(proof.get(k) == SOURCE_PRIOR_STAGE[k] for k in
                            ('approvalSha256', 'intentSha256', 'installedSha256', 'rolledBackSha256'))
                    and proof.get('phase') == 'status' and proof.get('active') is False
                    and proof.get('positions') == {'stager': 'before', 'publisher': 'before'}
                    and before.get('sourcePartialStage') == SOURCE_PARTIAL_STAGE,
                    'AMO capacity bridge requires the exact 5058 partial stage and terminal grant reversal')
        if scope == CATCHUP_SCRATCH_SCOPE:
            require(request.get('priorStageApprovalSha256') == proof.get('approvalSha256') == CATCHUP_PRIOR_STAGE['approvalSha256']
                    and proof.get('intentSha256') == CATCHUP_PRIOR_STAGE['intentSha256'],
                    'AMO capacity bridge requires the exact 31d stage reversal')



def upgrade_inventory_locked(request, prefix):
    for path in (prefix / EVIDENCE.lstrip('/')).glob('ui-lifecycle-upgrade-*'):
        require(path.is_dir() and not path.is_symlink() and (path / 'completed.json').is_file(),
                'Unsealed upgrade requires explicit reconciliation')
    runtime = existing_runtime(request['configSha256'], prefix)
    if request.get('mode') == 'publication-preserved':
        review = publication_review(runtime, request)
        return {'guards': guard_inventory(prefix), 'publicationReview': review,
                'configBase64': base64.b64encode(read_bound(prefix / CONFIG.lstrip('/'), request['configSha256'])).decode(),
                'stateBase64': base64.b64encode(read_bound(prefix / STATE.lstrip('/'), request['stateSha256'])).decode(),
                'evidence': evidence_inventory(prefix / EVIDENCE.lstrip('/'))}
    if request.get('mode') in ('completed-cycle', 'completed-config-repair', 'completed-boot-log-rotation', 'completed-expired-boot-journal'):
        monthly = 'monthlyLogRotation' in request
        boot_completion = 'bootExecutionCompletion' in request
        boot_reexecution = 'bootReexecution' in request
        require(not boot_reexecution or (request['mode'] == 'completed-cycle' and not monthly
                and not boot_completion and 'priorStageApprovalSha256' not in request),
                'Choose one boot re-execution migration')
        require(not boot_completion or (request['mode']=='completed-cycle' and not monthly
                and 'priorStageApprovalSha256' not in request), 'Choose one boot completion migration')
        require(not monthly or request['mode']=='completed-cycle','Monthly migration requires completed-cycle mode')
        repair = request['mode'] == 'completed-config-repair'
        boot = request['mode'] == 'completed-boot-log-rotation'
        journal = request['mode'] == 'completed-expired-boot-journal'
        prior_reversal = {}
        if 'priorStageApprovalSha256' in request:
            require(request['mode'] == 'completed-cycle', 'Stage reversal requires completed-cycle mode')
            prior_reversal['priorStageReversal'] = prior_stage_reversal(prefix, request)
            if request['priorStageApprovalSha256'] == SOURCE_PRIOR_STAGE['approvalSha256']:
                prior_reversal['sourcePartialStage'] = source_partial_stage(prefix)
        require(set(request) == {'mode', 'configSha256', 'stateSha256'}
                | ({'priorStageApprovalSha256'} if prior_reversal else set()) | ({'verificationPayload', 'guardRefusal'} if repair
                else {'verificationPayload', 'bootReexecution'} if boot_reexecution
                else {'verificationPayload','bootExecutionCompletion'} if boot_completion
                else {'verificationPayload','monthlyLogRotation'} if monthly else {'verificationPayload'} if boot or journal else set()),
                'Expanded completed upgrade request')
        if repair:
            require(runtime.state()[0].get('lastUpgrade', {}).get('preservedCompletedCycleId'),
                    'Config repair requires a sealed completion-preserving upgrade')
            access_time = validate_guard_refusal(request, runtime)
            refusal = json.loads(base64.b64decode(request['guardRefusal']['base64'], validate=True))
            runtime = repair_verifier_runtime(request['verificationPayload'], runtime, access_time,
                                              refusal.get('historicalBulkPreservation'))
        if boot:
            runtime = boot_rotation_verifier(request['verificationPayload'], runtime)
        if journal:
            runtime = expired_journal_verifier(request['verificationPayload'], runtime)
        if monthly:
            runtime=monthly_rotation_verifier(request['verificationPayload'],runtime,request['monthlyLogRotation'])
        if boot_completion:
            runtime=boot_execution_completion_verifier(request['verificationPayload'],runtime,request['bootExecutionCompletion'])
        if boot_reexecution:
            runtime = boot_reexecution_verifier(request['verificationPayload'], runtime, request['bootReexecution'])
        config_raw = read_bound(prefix / CONFIG.lstrip('/'), request['configSha256'])
        state_raw = read_bound(prefix / STATE.lstrip('/'), request['stateSha256'])
        review = completed_review(runtime, request)
        if boot_completion:
            attestation=runtime.S.verify_boot_execution_completion(runtime.layout.prefix)
            require(encoded(attestation)==encoded(runtime.boot_execution_completion),'Boot completion changed during inventory')
            review['bootExecutionCompletion']=attestation
            review['preSwitchGuards'],_=runtime.S.safeguards(runtime.layout,model=runtime.S.MONTHLY_ROTATING_LOG_GUARD_MODEL)
        if boot_reexecution:
            attestation = runtime.S.verify_boot_reexecution(runtime.layout.prefix)
            require(encoded(attestation) == encoded(runtime.boot_reexecution),
                    'Boot re-execution changed during inventory')
            review['bootReexecution'] = attestation
        if journal:
            review['journalEvidenceMigration'] = runtime.S.verify_expired_boot_journal(runtime.S.EXPIRED_BOOT_JOURNAL['invocation'])
        if boot:
            require('bootLogRotation' in review, 'No authenticated boot-log transition')
        if monthly:
            require('monthlyLogRotation' in review,'No authenticated monthly transition')
            review['preSwitchGuards'],_=runtime.S.safeguards(runtime.layout,model=runtime.S.ROTATING_LOG_GUARD_MODEL)
        if 'bootLogRotation' in review:
            review['preSwitchGuards'], _ = runtime.S.safeguards(runtime.layout, model=runtime.S.LEGACY_ROTATING_LOG_GUARD_MODEL)
        return {**prior_reversal, 'guards': guard_inventory(prefix), 'completedReview': review,
                'configBase64': base64.b64encode(config_raw).decode(), 'stateBase64': base64.b64encode(state_raw).decode(),
                'evidence': evidence_inventory(prefix / EVIDENCE.lstrip('/'))}
    require('mode' not in request, 'Unknown upgrade mode')
    raw = base64.b64decode(request['interruption']['base64'], validate=True)
    require(sha(raw) == request['interruption']['binding']['sha256'], 'Interruption evidence SHA differs')
    interruption = json.loads(raw)
    require(interruption.get('schema') == 'pow-ui-retention-readonly-interruption-v1'
            and interruption.get('implementationCommit') == runtime.config['sourceCommit']
            and all(interruption['prepared'][key] == request['interruption']['prepared'][key]
                    for key in ('receipt', 'stateSha256', 'cycleId')),
            'Interrupted process/source/cycle binding differs')
    config_raw = read_bound(prefix / CONFIG.lstrip('/'), request['configSha256'])
    state_raw = read_bound(prefix / STATE.lstrip('/'), request['stateSha256'])
    return {'guards': guard_inventory(prefix), 'preparedReview': prepared_review(runtime, request),
            'configBase64': base64.b64encode(config_raw).decode(), 'stateBase64': base64.b64encode(state_raw).decode(),
            'evidence': evidence_inventory(prefix / EVIDENCE.lstrip('/'))}


def verify_publication_activated_upgrade(result, prefix=Path('/')):
    runtime = existing_runtime(result['config']['sha256'], prefix)
    runtime.verify_upgrade = True
    state, state_sha = runtime.state()
    require(state_sha == result['state']['sha256'] and state['revision'] == result['stateRevision'],
            'Activated publication-preserving state differs')
    status = runtime.status({})
    require(status['retentionComplete'] is False
            and status['pair'] == result['publicationVerification']['context']['pair'],
            'Publication-preserving upgrade changed live context or claimed completion')
    path = Path(state['lastUpgrade']['statusVerificationPath'])
    require(path == Path(result['intent']['path']).parent / 'verified.json'
            and not os.path.lexists(path), 'Publication-preserving verification already exists')
    receipt = {'path': str(Path(result['intent']['path']).parent / 'completed.json'), 'sha256': sha(encoded(result))}
    read_bound(receipt['path'], receipt['sha256'])
    verified = {'schema': 'pow-ui-publication-upgrade-status-verified-v1', 'ok': True,
                'config': result['config'], 'state': result['state'], 'upgradeReceipt': receipt,
                'preservedPublication': result['preservedPublication'], 'retentionComplete': False,
                'pair': status['pair']}
    save(path, encoded(verified))
    runtime.verify_upgrade = False
    normal = runtime.status({})
    require(normal['retentionComplete'] is False and normal['stateSha256'] == state_sha
            and normal['pair'] == status['pair'], 'Normal publication-preserving status differs')
    return {'path': str(path), 'sha256': sha(encoded(verified))}


def verify_activated_upgrade(result, prefix=Path('/')):
    """Seal actual post-switch verification before normal callers may proceed."""
    runtime = existing_runtime(result['config']['sha256'], prefix)
    runtime.verify_upgrade = True
    state, state_sha = runtime.state()
    require(state_sha == result['state']['sha256'] and state['revision'] == result['stateRevision'],
            'Activated upgrade state differs')
    path = Path(state['lastUpgrade']['statusVerificationPath'])
    require(path == Path(result['intent']['path']).parent / 'verified.json' and not os.path.lexists(path),
            'Upgrade verification evidence already exists')
    status = runtime.status({'requireComplete': True})
    require(status['retentionComplete'] is True and status['stateSha256'] == state_sha,
            'Activated package did not verify completed retention')
    extra = result.get('completionVerification', {}).get('preservedRelease1042')
    require(status.get('verifiedPreservedRelease1042') == extra,
            'Activated package lost the exact 1042 hold')
    receipt = {'path': str(Path(result['intent']['path']).parent / 'completed.json'),
               'sha256': sha(encoded(result))}
    read_bound(receipt['path'], receipt['sha256'])
    verified = {'schema': 'pow-ui-retention-upgrade-status-verified-v1', 'ok': True,
                'config': result['config'], 'state': result['state'], 'upgradeReceipt': receipt,
                'preservedCompletedCycleId': result['preservedCompletedCycleId'],
                'contextSha256': sha(encoded(status['context']))}
    save(path, encoded(verified))
    runtime.verify_upgrade = False
    normal = runtime.status({'requireComplete': True})
    require(normal['retentionComplete'] is True and normal['stateSha256'] == state_sha,
            'Normal post-switch status did not pass')
    return {'path': str(path), 'sha256': sha(encoded(verified))}


def upgrade_remote(plan, prefix=Path('/')):
    require('amo341Recovery' not in plan['request'], 'Use the guarded AMO 341 recovery operation')
    require(os.geteuid() == 0 or prefix != Path('/'), 'Production upgrade requires root')
    require(plan.get('schema') == 'pow-ui-retention-upgrade-plan-v1'
            and plan.get('scopeApprovalSha256') == APPROVAL, 'Upgrade plan authority differs')
    os.umask(0o077)
    payload = plan['payload']; validate_payload(payload)
    def at(path): return prefix / path.lstrip('/')
    with deploy_lock(prefix):
        before = upgrade_inventory_locked(plan['request'], prefix)
        require(before == plan['before'], 'Upgrade config/state/guards/evidence changed after review')
        boot_completion_runtime=None
        boot_reexecution_runtime = None
        if 'bootExecutionCompletion' in plan['request']:
            boot_completion_runtime=boot_execution_completion_verifier(payload,
                existing_runtime(plan['request']['configSha256'],prefix),plan['request']['bootExecutionCompletion'])
        if 'bootReexecution' in plan['request']:
            boot_reexecution_runtime = boot_reexecution_verifier(payload,
                existing_runtime(plan['request']['configSha256'], prefix), plan['request']['bootReexecution'])
        if (plan['request'].get('mode') == 'publication-preserved'
                or {'monthlyLogRotation', 'bootExecutionCompletion', 'bootReexecution'} & plan['request'].keys()):
            require(all(plan['request']['verificationPayload'][k]==payload[k] for k in ('files','manifest')),'Evidence verifier source differs from install payload')
        require(preserve_retirement(payload, before) == payload,
                'Upgrade changed or stripped completed retirement authority')
        if payload['config'].get('payloadRetirement') is not None:
            require(plan['request'].get('mode') in ('completed-cycle', 'publication-preserved'),
                    'Retirement package upgrade requires exact completed-cycle mode')
        publication_mode = plan['request'].get('mode') == 'publication-preserved'
        completed_mode = plan['request'].get('mode') in ('completed-cycle', 'completed-config-repair', 'completed-boot-log-rotation', 'completed-expired-boot-journal')
        if plan['request'].get('mode') in ('completed-config-repair', 'completed-boot-log-rotation', 'completed-expired-boot-journal'):
            require(plan['request']['verificationPayload'] == payload, 'Repair verifier differs from install payload')
        review = before['publicationReview' if publication_mode else 'completedReview' if completed_mode else 'preparedReview']
        old_state = review['state']
        old_config = json.loads(base64.b64decode(before['configBase64']))
        require_stage_reversal(payload, old_config, plan['request'], before, prefix)
        require(old_config['package'] != payload['config']['package'], 'Upgrade requires a new immutable package')
        package = at(payload['config']['package']['path'])
        journal = at(EVIDENCE) / ('ui-lifecycle-upgrade-' + payload['config']['package']['sha256'])
        require(not os.path.lexists(package) and not os.path.lexists(journal), 'Prior upgrade/package requires explicit reconciliation')
        # Nothing is written if the new verifier could not accept one more package state.
        successor_capacity(payload, existing_runtime(plan['request']['configSha256'], prefix))
        planned = dict(old_state, configSha256=payload['configSha256'], revision=old_state['revision'] + 2,
                       status='complete' if completed_mode else 'retention-incomplete', pending=None, activePhase=None,
                       completedContext=old_state['completedContext'] if completed_mode or publication_mode else None,
                       lastUpgrade={'intentPath': str(journal / 'intent.json'),
                                    'completionPath': str(journal / 'completed.json'),
                                    'priorConfigSha256': plan['request']['configSha256'],
                                    'priorStateSha256': plan['request']['stateSha256'],
                                    'supersededCycleId': None if completed_mode or publication_mode else old_state['pending']['cycleId']})
        if publication_mode:
            planned['lastUpgrade']['preservedPublication'] = review['publicationVerification']['authority']['live']
            planned['lastUpgrade']['statusVerificationPath'] = str(journal / 'verified.json')
        if completed_mode:
            planned['lastUpgrade']['preservedCompletedCycleId'] = old_state['lastCompleted']['cycleId']
            planned['lastUpgrade']['statusVerificationPath'] = str(journal / 'verified.json')
        intent = {'schema': 'pow-ui-retention-upgrade-intent-v1', 'plan': plan,
                  'stateTemplate': planned, 'stateTemplateSha256': sha(encoded(planned)),
                  'disposition': 'publication-preserved' if publication_mode else 'completed-cycle-preserved' if completed_mode else 'prepared-before-custody-superseded',
                  'freshPreparationRequired': not completed_mode}
        if publication_mode:
            require(len(encoded(intent)) <= 16 * 1024**2,
                    'Publication-preserving intent exceeds independent reader bound')
        intent_sha = sha(encoded(intent))
        planned = dict(planned, lastUpgrade=dict(planned['lastUpgrade'], intentSha256=intent_sha))
        allocation = max(8 * 1024**2, len(encoded(intent)) * 2 + sum(v['bytes'] for v in payload['files'].values()) * 4)
        subprocess.run(['/usr/bin/python3', '-I', '-B', str(at('/usr/local/sbin/proofofwork-ui-capacity')),
                        'check', '--path', str(at(EVIDENCE)), '--additional-bytes', str(allocation),
                        '--additional-inodes', '128', '--phase', 'ui-lifecycle-upgrade'],
                       check=True, capture_output=True, timeout=60)
        journal.mkdir(mode=0o700); sync(journal.parent)
        save(journal / 'intent.json', encoded(intent))
        save(journal / 'prior-config.json', base64.b64decode(before['configBase64']))
        save(journal / 'prior-state.json', base64.b64decode(before['stateBase64']))
        active = dict(old_state, revision=old_state['revision'] + 1, status='retention-incomplete',
                      activePhase={'operation': 'upgrade', 'intent': {'path': str(journal / 'intent.json'),
                                                                   'sha256': intent_sha}})
        active_next = at(STATE).with_name('state-upgrade-' + payload['config']['package']['sha256'] + '-intent.next.json')
        save(active_next, encoded(active))
        read_bound(at(CONFIG), plan['request']['configSha256']); read_bound(at(STATE), plan['request']['stateSha256'])
        os.replace(active_next, at(STATE)); sync(at(STATE).parent)
        package.mkdir(mode=0o700); sync(package.parent)
        for relative, value in payload['files'].items():
            path = package / relative; path.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
            save(path, base64.b64decode(value['base64'], validate=True))
        save(package / 'package.json', encoded(payload['manifest']))
        for relative, value in payload['files'].items():
            read_bound(package / relative, value['sha256'])
        completion_verification = None
        if completed_mode:
            old_runtime = existing_runtime(plan['request']['configSha256'], prefix)
            if boot_completion_runtime is not None:
                # The exact349 runtime was bound before native active-state advancement.
                # existing_runtime above still freshly authenticates every old package byte.
                old_runtime=boot_completion_runtime
            if boot_reexecution_runtime is not None:
                old_runtime = boot_reexecution_runtime
            completion_verification = completed_package_review(payload, package, old_runtime, review)
        if publication_mode:
            # Never substitute a completion proof. Recheck all three actual roots
            # after package staging; none are ordinary retirement candidates here.
            old_runtime = existing_runtime(plan['request']['configSha256'], prefix)
            for row in review['publicationVerification']['preservedRoots'].values():
                require(old_runtime.S.release_proof(Path(row['path']), old_runtime.layout, {}) == row,
                        'Protected release changed during publication-preserving upgrade')
        after = guard_inventory(prefix)
        after['existingPackages'] = [p for p in after['existingPackages'] if p != package.name]
        require(after == before['guards'], 'Existing helpers/holds/timers/pair changed during upgrade')
        remaining = evidence_inventory(at(EVIDENCE))
        for name in (package.name, journal.name): remaining.pop(name)
        require(remaining == before['evidence'], 'Prior evidence changed during upgrade')
        read_bound(at(CONFIG), plan['request']['configSha256'])
        read_bound(at(STATE), sha(encoded(active)))
        state_next = at(STATE).with_name('state-upgrade-' + payload['config']['package']['sha256'] + '.next.json')
        config_next = at(CONFIG).with_name('ui-lifecycle-upgrade-' + payload['config']['package']['sha256'] + '.next.json')
        save(state_next, encoded(planned)); save(config_next, encoded(payload['config']))
        # There is no two-file atomic rename. Each intermediate state refuses:
        # old config/new state fail authority, and new config/new state require
        # the immutable terminal upgrade receipt before any lifecycle operation.
        read_bound(at(CONFIG), plan['request']['configSha256']); read_bound(at(STATE), sha(encoded(active)))
        if completed_mode:
            guard_storage = (verifier_module(payload, 'journal_preswitch_storage', 'deploy/audit30/ui-storage.py')
                             if plan['request'].get('mode') == 'completed-expired-boot-journal'
                             or 'bootExecutionCompletion' in plan['request'] else old_runtime.S)
            guard_storage.compare_guards(old_runtime.layout, review.get('preSwitchGuards', review['context']['guards']), [])
        os.replace(state_next, at(STATE)); sync(at(STATE).parent)
        os.replace(config_next, at(CONFIG)); sync(at(CONFIG).parent)
        result = {'schema': 'pow-ui-retention-upgrade-completed-v1', 'ok': True,
                  'intent': {'path': str(journal / 'intent.json'), 'sha256': intent_sha},
                  'config': {'path': CONFIG, 'sha256': payload['configSha256']},
                  'state': {'path': STATE, 'sha256': sha(encoded(planned))}, 'stateRevision': planned['revision'],
                  'priorConfig': {'path': str(journal / 'prior-config.json'), 'sha256': plan['request']['configSha256']},
                  'priorState': {'path': str(journal / 'prior-state.json'), 'sha256': plan['request']['stateSha256']},
                  'supersededCycleId': None if completed_mode or publication_mode else old_state['pending']['cycleId'], 'index': planned['index'],
                  'freshPreparationRequired': not completed_mode, 'retentionComplete': completed_mode, 'publicationHealthy': True,
                  'priorPackageAndPhaseEvidencePreserved': True, 'priorHelpersHoldsAndTimersPreserved': True}
        if completed_mode:
            result.update(preservedCompletedCycleId=old_state['lastCompleted']['cycleId'],
                          completionVerification=completion_verification)
        elif publication_mode:
            result.update(preservedPublication=planned['lastUpgrade']['preservedPublication'],
                          publicationVerification=review['publicationVerification'])
        else:
            result['preparedGuardReconciliation'] = review['guardReconciliation']
        save(journal / 'completed.json', encoded(result))
        verified = None
        if completed_mode or publication_mode:
            try:
                verified = verify_publication_activated_upgrade(result, prefix) if publication_mode else verify_activated_upgrade(result, prefix)
            except BaseException as error:
                save(journal / 'verification-failed.json', encoded({'error': str(error),
                     'manualReconciliationRequired': True, 'config': result['config'], 'state': result['state']}))
                raise
        out = dict(result, receipt={'path': str(journal / 'completed.json'), 'sha256': sha(encoded(result))})
        if verified: out['normalStatusVerification'] = verified
        return out


def install_remote(plan, prefix=Path('/')):
    require(os.geteuid() == 0 or prefix != Path('/'), 'Production installer requires root')
    require(plan.get('schema') == 'pow-ui-retention-install-plan-v1'
            and plan.get('scopeApprovalSha256') == APPROVAL, 'Install plan authority differs')
    os.umask(0o077)
    payload = plan['payload']
    validate_payload(payload)
    def at(path):
        return prefix / path.lstrip('/')
    lock = at('/run/proofofwork-ui/deploy.lock')
    before = safe(lock)
    require(before.st_nlink == 1, 'Linked deployment lock')
    fd = os.open(lock, os.O_RDONLY | os.O_NOFOLLOW)
    try:
        require(os.fstat(fd) == before, 'Deployment lock changed')
        fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
        require(guard_inventory(prefix) == plan['before'], 'Installation guard/pair changed after review')
        require(plan['before']['configAbsent'] and plan['before']['stateAbsent'],
                'Existing lifecycle requires explicit upgrade reconciliation')
        package = at(payload['config']['package']['path'])
        receipt = at(EVIDENCE) / ('ui-lifecycle-install-' + payload['config']['package']['sha256'])
        require(not os.path.lexists(package) and not os.path.lexists(receipt),
                'Prior package or install intent requires explicit reconciliation')
        allocation = max(8 * 1024**2, sum(v['bytes'] for v in payload['files'].values()) * 4)
        subprocess.run(['/usr/bin/python3', '-I', '-B', str(at('/usr/local/sbin/proofofwork-ui-capacity')),
                        'check', '--path', str(at(EVIDENCE)), '--additional-bytes', str(allocation),
                        '--additional-inodes', '128', '--phase', 'ui-lifecycle-install'],
                       check=True, capture_output=True, timeout=60)
        receipt.mkdir(mode=0o700)
        sync(receipt.parent)
        save(receipt / 'intent.json', encoded(plan))
        package.mkdir(mode=0o700)
        sync(package.parent)
        for relative, value in payload['files'].items():
            path = package / relative
            path.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
            save(path, base64.b64decode(value['base64'], validate=True))
        save(package / 'package.json', encoded(payload['manifest']))
        for relative, value in payload['files'].items():
            require(file_record(package / relative)['sha256'] == value['sha256'], 'Installed package differs')
        current = guard_inventory(prefix)
        current['existingPackages'] = [p for p in current['existingPackages'] if p != package.name]
        require(current == plan['before'], 'Existing helpers/holds/timers changed during installation')
        state_parent = at(STATE).parent
        if not state_parent.exists():
            state_parent.mkdir(mode=0o700)
            sync(state_parent.parent)
        safe(state_parent, True)
        save(at(CONFIG), encoded(payload['config']))
        result = {'ok': True, 'sourceCommit': payload['manifest']['sourceCommit'],
                  'sourceTree': payload['manifest']['sourceTree'], 'package': payload['config']['package'],
                  'config': {'path': CONFIG, 'sha256': payload['configSha256']},
                  'controller': payload['config']['controller'], 'priorHelpersHoldsAndTimersPreserved': True,
                  'bootstrapRequired': True, 'retentionComplete': False}
        save(receipt / 'completed.json', encoded(result))
        return dict(result, receipt={'path': str(receipt / 'completed.json'), 'sha256': sha(encoded(result))})
    finally:
        os.close(fd)


def run_amo_341(action, value):
    payload = value['payload']
    validate_payload(payload)
    proof, exchange, writer = (verifier_module(payload, 'sealed_341_' + Path(path).stem, path)
                               for path in RECOVERY_FILES)
    return writer.execute(types.SimpleNamespace(**globals()), proof, exchange, action, value)


def qualified_recovery_payload(args):
    payload = committed_payload()
    cfg = payload['config']
    require([args.commit, args.tree, args.package_sha256] ==
            [cfg['sourceCommit'], cfg['sourceTree'], cfg['package']['sha256']],
            'Reviewed recovery commit/tree/package differs from the clean checkout')
    parents = subprocess.check_output(['git', '-C', str(ROOT), 'rev-list', '--parents', '-n', '1', args.commit],
                                      text=True).split()
    require(parents == [args.commit, '133a4afe34ac4f9bc1636d50bdad1acbd876c645'],
            'Recovery must be a direct successor of the failed package release')
    require(payload['files']['deploy/ui-retention/install_lifecycle.py']['sha256'] == sha(Path(__file__).read_bytes()),
            'Invoking installer differs from the committed recovery dispatcher')
    return payload


def remote(operation, value=None):
    source = Path(__file__).read_text()
    # Only this reviewed committed module is executed. The request is decoded as
    # data; it is never interpolated as shell text or executable Python.
    code = source.rsplit("if __name__ == '__main__':", 1)[0]
    code += '\nvalue=json.loads(base64.b64decode(' + repr(base64.b64encode(encoded(value)).decode()) + '))\n'
    operations = {'inventory': 'guard_inventory()', 'install': 'install_remote(value)',
                  'upgrade-inventory': 'upgrade_inventory(value)', 'upgrade': 'upgrade_remote(value)',
                  'upgrade-capacity': 'upgrade_capacity(value)'}
    for action in ('plan', 'apply', 'status', 'reconcile'):
        operations['amo341-' + action] = "run_amo_341(" + repr(action) + ", value)"
    require(operation in operations, 'Unknown installer operation')
    code += 'result=' + operations[operation] + '\n'
    code += 'sys.stdout.buffer.write(encoded(result))\n'
    # __file__ is not meaningful in a streamed installer; ROOT is unused remotely.
    code = "__file__='/tmp/ui-lifecycle-installer/deploy/ui-retention/install_lifecycle.py'\n" + code
    timeout = 1800 if operation.startswith('upgrade') else 180
    if operation == 'upgrade' and value.get('request', {}).get('mode') in ('completed-cycle', 'completed-config-repair', 'completed-boot-log-rotation', 'completed-expired-boot-journal'):
        timeout = 3600
    if operation.startswith('amo341-'):
        timeout = 3600
    argv = ['/usr/bin/nice', '-n', '15', '/usr/bin/ionice', '-c', '3', '/usr/bin/python3', '-I', '-B', '-']
    command = argv if UI_HOST else [*SSH, 'nice -n 15 ionice -c 3 python3 -I -B -']
    result = subprocess.run(command, input=code.encode(),
                            capture_output=True, timeout=timeout)
    if result.returncode:
        sys.stderr.buffer.write(result.stderr)
        raise ValueError('Remote lifecycle ' + operation + ' refused')
    return json.loads(result.stdout)


def main():
    global UI_HOST
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--ui-host', action='store_true', help='Dispatch directly on the production UI VPS')
    sub = parser.add_subparsers(dest='operation', required=True)
    prepare = sub.add_parser('plan')
    prepare.add_argument('--output', type=Path, required=True)
    install = sub.add_parser('install')
    install.add_argument('--plan', type=Path, required=True)
    install.add_argument('--plan-sha256', required=True)
    upgrade_plan = sub.add_parser('plan-upgrade')
    upgrade_plan.add_argument('--interruption', type=Path, required=True)
    upgrade_plan.add_argument('--interruption-sha256', required=True)
    upgrade_plan.add_argument('--config-sha256', required=True)
    upgrade_plan.add_argument('--state-sha256', required=True)
    upgrade_plan.add_argument('--output', type=Path, required=True)
    completed_plan = sub.add_parser('plan-upgrade-complete')
    completed_plan.add_argument('--config-sha256', required=True)
    completed_plan.add_argument('--state-sha256', required=True)
    completed_plan.add_argument('--prior-stage-approval-sha256', help='Exact retained predecessor grant digest for the completed AMO capacity bridge')
    completed_plan.add_argument('--output', type=Path, required=True)
    completed_plan.add_argument('--reconcile-boot-logs', action='store_true')
    completed_plan.add_argument('--reconcile-monthly-logs', action='store_true')
    completed_plan.add_argument('--reconcile-boot-execution-completion', action='store_true')
    completed_plan.add_argument('--reconcile-boot-reexecution', action='store_true')
    completed_plan.add_argument('--reconcile-expired-boot-journal', action='store_true')
    publication_plan = sub.add_parser('plan-upgrade-publication-preserved')
    publication_plan.add_argument('--config-sha256', required=True)
    publication_plan.add_argument('--state-sha256', required=True)
    publication_plan.add_argument('--publication-evidence', type=Path, required=True,
                                  help='Compact JSON with actual publication and HTTPS path/SHA/base64 bindings')
    publication_plan.add_argument('--output', type=Path, required=True)
    repair_plan = sub.add_parser('plan-upgrade-config-repair')
    repair_plan.add_argument('--guard-refusal', type=Path, required=True)
    repair_plan.add_argument('--guard-refusal-sha256', required=True)
    repair_plan.add_argument('--config-sha256', required=True)
    repair_plan.add_argument('--state-sha256', required=True)
    repair_plan.add_argument('--output', type=Path, required=True)
    upgrade = sub.add_parser('upgrade')
    upgrade.add_argument('--plan', type=Path, required=True)
    upgrade.add_argument('--plan-sha256', required=True)
    for action in ('plan', 'apply', 'status', 'reconcile'):
        recover = sub.add_parser(action + '-amo-341-recovery')
        for pin in ('commit', 'tree', 'package-sha256'):
            recover.add_argument('--' + pin, required=True)
        if action != 'plan':
            recover.add_argument('--plan-sha256', required=True)
    args = parser.parse_args()
    if args.ui_host:
        payload = committed_payload()
        client = verifier_module(payload, 'ui_installer_host', 'deploy/ui-retention/lifecycle.py')
        client.require_ui_host(ROOT)
        UI_HOST = True
    if args.operation.endswith('-amo-341-recovery'):
        payload = qualified_recovery_payload(args)
        action = args.operation.split('-', 1)[0]
        frame = {'payload': payload}
        if action != 'plan':
            require(SHA.fullmatch(args.plan_sha256), 'Invalid recovery plan SHA')
            frame['planSha256'] = args.plan_sha256
        print(json.dumps(remote('amo341-' + action, frame)))
    elif args.operation == 'plan-upgrade-publication-preserved':
        payload = committed_payload()
        evidence = json.loads(read_bound(args.publication_evidence))
        require(set(evidence) == {'publication', 'https'}, 'Expanded publication evidence')
        request = dict(mode='publication-preserved', configSha256=args.config_sha256,
                       stateSha256=args.state_sha256, verificationPayload=payload, **evidence)
        before = remote('upgrade-inventory', request)
        payload = preserve_retirement(payload, before)
        capacity = remote('upgrade-capacity', {'configSha256': args.config_sha256, 'payload': payload})
        plan = {'schema': 'pow-ui-retention-upgrade-plan-v1', 'scopeApprovalSha256': APPROVAL,
                'payload': payload, 'request': request, 'before': before}
        output = args.output.absolute(); save(output, encoded(plan))
        print(json.dumps({'plan': str(output), 'sha256': sha(encoded(plan)), 'packageChain': capacity,
                          'retentionComplete': False, 'freshPreparationRequired': True,
                          'preservedPublication': before['publicationReview']['publicationVerification']['authority']['live']}))
    elif args.operation in ('plan-upgrade-complete', 'plan-upgrade-config-repair'):
        payload = committed_payload()
        require(SHA.fullmatch(args.config_sha256) and SHA.fullmatch(args.state_sha256), 'Invalid upgrade binding')
        request = {'mode': 'completed-cycle', 'configSha256': args.config_sha256, 'stateSha256': args.state_sha256}
        if getattr(args, 'prior_stage_approval_sha256', None):
            require(SHA.fullmatch(args.prior_stage_approval_sha256), 'Invalid prior stage approval SHA')
            request['priorStageApprovalSha256'] = args.prior_stage_approval_sha256
        if getattr(args,'reconcile_boot_execution_completion',False):
            require(not args.reconcile_boot_logs and not args.reconcile_expired_boot_journal
                    and not args.reconcile_monthly_logs and not args.prior_stage_approval_sha256,
                    'Choose one evidence migration')
            storage=verifier_module(payload,'boot_completion_plan_storage','deploy/audit30/ui-storage.py')
            request.update(bootExecutionCompletion=storage.BOOT_EXECUTION_COMPLETION_DESCRIPTOR,verificationPayload=payload)
        if getattr(args, 'reconcile_boot_reexecution', False):
            require(not args.reconcile_boot_execution_completion and not args.reconcile_boot_logs
                    and not args.reconcile_expired_boot_journal and not args.reconcile_monthly_logs
                    and not args.prior_stage_approval_sha256, 'Choose one evidence migration')
            storage = verifier_module(payload, 'boot_reexecution_plan_storage', 'deploy/audit30/ui-storage.py')
            request.update(bootReexecution=storage.BOOT_REEXECUTION_DESCRIPTOR, verificationPayload=payload)
        if getattr(args,'reconcile_monthly_logs',False):
            require(not args.reconcile_boot_logs and not args.reconcile_expired_boot_journal
                    and not args.prior_stage_approval_sha256,'Choose one evidence migration')
            module=verifier_module(payload,'monthly_plan_controller','deploy/ui-retention/lifecycle_remote.py')
            request.update(monthlyLogRotation={'model':'pow-ui-held-census-rotating-logs-v3',
                'observationSha256':module.MONTHLY_ROTATION_COMPLETION['observation']},verificationPayload=payload)
        if getattr(args, 'reconcile_boot_logs', False):
            request.update(mode='completed-boot-log-rotation', verificationPayload=payload)
        if getattr(args, 'reconcile_expired_boot_journal', False):
            require(not args.reconcile_boot_logs, 'Choose one evidence migration')
            request.update(mode='completed-expired-boot-journal', verificationPayload=payload)
        if args.operation == 'plan-upgrade-config-repair':
            refusal = local_guard_refusal({'path': str(args.guard_refusal.resolve()), 'sha256': args.guard_refusal_sha256}, payload)
            request.update(mode='completed-config-repair', verificationPayload=payload, guardRefusal=refusal)
        before = remote('upgrade-inventory', request)
        payload = preserve_retirement(payload, before)
        if payload['config'].get('payloadRetirement') is not None:
            require(request['mode'] == 'completed-cycle',
                    'Retirement package upgrade requires exact completed-cycle mode')
        capacity = remote('upgrade-capacity', {'configSha256': args.config_sha256, 'payload': payload})
        plan = {'schema': 'pow-ui-retention-upgrade-plan-v1', 'scopeApprovalSha256': APPROVAL,
                'payload': payload, 'request': request, 'before': before}
        output = args.output.absolute(); save(output, encoded(plan))
        print(json.dumps({'plan': str(output), 'sha256': sha(encoded(plan)), 'packageChain': capacity,
                          'config': {'path': CONFIG, 'sha256': payload['configSha256']},
                          'preservedCompletedCycleId': plan['before']['completedReview']['lastCompleted']['cycleId'],
                          'freshPreparationRequired': False}))
    elif args.operation == 'plan-upgrade':
        payload = committed_payload()
        interruption = local_interruption({'path': str(args.interruption.resolve()), 'sha256': args.interruption_sha256})
        require(interruption['prepared']['stateSha256'] == args.state_sha256, 'Requested interrupted state differs')
        request = {'configSha256': args.config_sha256, 'stateSha256': args.state_sha256, 'interruption': interruption}
        plan = {'schema': 'pow-ui-retention-upgrade-plan-v1', 'scopeApprovalSha256': APPROVAL,
                'payload': payload, 'request': request, 'before': remote('upgrade-inventory', request)}
        local_interruption(interruption['binding'])
        output = args.output.absolute()
        require(output.parent.resolve() == output.parent, 'Unsafe local upgrade plan parent')
        fd = os.open(output, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o600)
        with os.fdopen(fd, 'wb') as stream:
            stream.write(encoded(plan)); stream.flush(); os.fsync(stream.fileno())
        sync(output.parent)
        print(json.dumps({'plan': str(args.output), 'sha256': sha(encoded(plan)),
                          'config': {'path': CONFIG, 'sha256': payload['configSha256']},
                          'supersededCycleId': interruption['prepared']['cycleId'], 'freshPreparationRequired': True}))
    elif args.operation == 'upgrade':
        raw = read_bound(args.plan, args.plan_sha256); plan = json.loads(raw)
        require(plan.get('schema') == 'pow-ui-retention-upgrade-plan-v1'
                and plan.get('scopeApprovalSha256') == APPROVAL, 'Upgrade plan authority differs')
        require(preserve_retirement(committed_payload(), plan['before']) == plan['payload'],
                'Committed package or retirement authority changed after review')
        if plan['request'].get('mode') == 'completed-config-repair':
            require(local_guard_refusal(plan['request']['guardRefusal']['binding'], plan['payload']) == plan['request']['guardRefusal'],
                    'Guard refusal evidence changed after review')
        elif plan['request'].get('mode') not in ('completed-cycle', 'completed-boot-log-rotation', 'completed-expired-boot-journal', 'publication-preserved'):
            require(local_interruption(plan['request']['interruption']['binding']) == plan['request']['interruption'],
                    'Interrupted local custody context changed after review')
        print(json.dumps(remote('upgrade', plan)))
    elif args.operation == 'plan':
        payload = committed_payload()
        plan = {'schema': 'pow-ui-retention-install-plan-v1', 'scopeApprovalSha256': APPROVAL,
                'payload': payload, 'before': remote('inventory')}
        require(plan['before']['configAbsent'] and plan['before']['stateAbsent'], 'Existing lifecycle configuration')
        with args.output.open('xb') as stream:
            stream.write(encoded(plan))
        print(json.dumps({'plan': str(args.output), 'sha256': sha(encoded(plan)),
                          'config': {'path': CONFIG, 'sha256': payload['configSha256']}}))
    else:
        raw = args.plan.read_bytes()
        require(sha(raw) == args.plan_sha256, 'Reviewed install plan SHA differs')
        plan = json.loads(raw)
        require(plan.get('schema') == 'pow-ui-retention-install-plan-v1'
                and plan.get('scopeApprovalSha256') == APPROVAL, 'Install plan authority differs')
        require(committed_payload() == plan['payload'], 'Committed package changed after review')
        print(json.dumps(remote('install', plan)))


if __name__ == '__main__':
    main()
