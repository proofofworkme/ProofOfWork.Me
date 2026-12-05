#!/usr/bin/env python3
"""Authenticate one failed Pay preparation recovery edge. No mutations.

The original failed intent is never relabelled completed. This proof seals only
its reconciliation to a prepared, still-incomplete cycle. It does not authorize
or report deletion, publication, activation, or later ordinary completion.
"""
import base64
import hashlib
import json
from pathlib import Path
import re

BASE = '/var/backups/proofofwork-ui/cleanup-evidence'
RELEASE = 'c22e585baa9d-20261116T013245Z'
JOURNAL = BASE + '/ui-lifecycle-failed-prepare-' + RELEASE
CYCLE = 'repair-' + RELEASE
CONFIG_PATH = '/etc/proofofwork-retention/ui-lifecycle.json'
STATE_PATH = '/var/lib/proofofwork-ui-retention/state.json'
PIN = {
    'release': RELEASE,
    'state': '16b67d705aa79b47c9c2691c0aea76aae395f8c8d5a56cb93db287e8ebb7d912',
    'config': '26a4bfaecd1351807e8e81dd3822de67f21aaf5435b0f1e46c7024ff02d0fa36',
    'priorState': 'fdc77f4911b21a76977a06b6fa84f0bc14f142aab0b6f7365d25d45a771b557e',
    'phaseIntent': {
        'path': BASE + '/ui-lifecycle-release-' + RELEASE + '-intent.json',
        'sha256': 'aeeb0af9d57b6ef3e588d38fd88f349e8fa848c25522d1f32c3bebd5a03d4a52'},
    'httpsReceipt': {
        'path': BASE + '/ui-lifecycle-release-' + RELEASE + '-https.json',
        'sha256': '2e210b58dc3b5aa9164965ecf0db177dee7aba3d093667529bd51bf22b1c76be'},
    'admission': {
        'path': BASE + '/audit30-policy-admission-release-' + RELEASE + '.json',
        'sha256': '3dd556e8b8de9a71495349413dc086f6b9f3d3edbff755daff654ede6d983ccf'},
    'index': {
        'path': BASE + '/audit30-policy-admission-index-release-' + RELEASE + '.json',
        'sha256': 'cbf1cd495bda62b881d2cd2a2d886f5e8ded5bf28d93e61ad6293b0226f7b40c'},
    'pair': {'current': RELEASE, 'previous': 'd5075ab88cdc-20261115T185350Z'},
    'manifest': 'f986be47dbfd0a5fc2e3ffb44f2afdaf05c5db6312b1e10304f56883127cb800',
    'outgoing': [
        '/var/backups/proofofwork-ui/releases/proofofwork-ui-release-a2a7be66bf49-20261115T031513Z.tgz',
        '/var/backups/proofofwork-ui/releases/proofofwork-ui-release-a2a7be66bf49-20261115T031513Z.tgz.provenance',
        '/var/backups/proofofwork-ui/releases/proofofwork-ui-release-a2a7be66bf49-20261115T031513Z.tgz.sha256',
        '/var/backups/proofofwork-ui/rollback-roots/proofofwork-www-pre-d5075ab88cdc-20261115T185350Z']}


def first_case():
    # Read at call time: the pins are module constants that fixtures rebind.
    return {'pin': PIN, 'journal': JOURNAL, 'cycle': CYCLE, 'key': 'lastFailedPreparationRepair',
            'prepareRevision': 284}

# Second exact repair: the 9b202c66062b preparation stopped at the native
# reference scan after its admission. It has its own marker; the first repair's
# markers and evidence are never rewritten.
SECOND_RELEASE = '9b202c66062b-20261204T223002Z'
SECOND_PIN = {
    'release': SECOND_RELEASE,
    'state': 'de46faba2317187be0ff5fd1053098d68a00e26ac4dc41dbed8725c70417c2f8',
    'config': 'ece949098055e778c12613a7bbb4818e87db9c77102753a726f259a4d8d2268f',
    'priorState': 'e23e106f415b0781e88e5bedc0d021eea7e1fa808d293ed186d51c8947ebbcdb',
    'phaseIntent': {
        'path': BASE + '/ui-lifecycle-release-' + SECOND_RELEASE + '-intent.json',
        'sha256': '60dd709bf7c8328bfd2289b714286eb15b150b8fca9f9c42546874de9382fec8'},
    'httpsReceipt': {
        'path': BASE + '/ui-lifecycle-release-' + SECOND_RELEASE + '-https.json',
        'sha256': '9bfb36d95cf589677049b9283b5d5b73482d8104201266dcab87246e3b68ba13'},
    'admission': {
        'path': BASE + '/audit30-policy-admission-release-' + SECOND_RELEASE + '.json',
        'sha256': '8d7122853fc18a6abd3ab604c33ad620817ece16ebbcc6a8d9ca91e8f5b39afe'},
    'index': {
        'path': BASE + '/audit30-policy-admission-index-release-' + SECOND_RELEASE + '.json',
        'sha256': '594b65f7380b5c0fdf12c0922c1c2d544ab7c36fb67148eabe1b30ec999ecd9b'},
    'pair': {'current': SECOND_RELEASE, 'previous': '2084747c3f8c-20261118T181547Z'},
    'manifest': '803c2afa4e362302f8f6a84a25955a7ab2f13d6aee45f23bca4fb4a20d8e4c39',
    'outgoing': [
        '/var/backups/proofofwork-ui/releases/proofofwork-ui-release-9f18a0ce7032-20261118T004519Z.tgz',
        '/var/backups/proofofwork-ui/releases/proofofwork-ui-release-9f18a0ce7032-20261118T004519Z.tgz.provenance',
        '/var/backups/proofofwork-ui/releases/proofofwork-ui-release-9f18a0ce7032-20261118T004519Z.tgz.sha256',
        '/var/backups/proofofwork-ui/rollback-roots/proofofwork-www-pre-2084747c3f8c-20261118T181547Z']}
SECOND_JOURNAL = BASE + '/ui-lifecycle-failed-prepare-' + SECOND_RELEASE
SECOND_CYCLE = 'repair-' + SECOND_RELEASE
SECOND_KEY = 'secondFailedPreparationRepair'


def second_case():
    return {'pin': SECOND_PIN, 'journal': SECOND_JOURNAL, 'cycle': SECOND_CYCLE, 'key': SECOND_KEY,
            'prepareRevision': 351}


def encoded(value):
    return (json.dumps(value, sort_keys=True, separators=(',', ':')) + '\n').encode()


def sha(raw):
    return hashlib.sha256(raw).hexdigest()


def require(ok, message):
    if not ok:
        raise ValueError(message)


def unique(pairs):
    result = {}
    for key, value in pairs:
        require(key not in result, 'Duplicate repair JSON key')
        result[key] = value
    return result


def canonical_read(reader, path, expected=None):
    value, digest = reader(path, expected)
    # The strict reader hashes original bytes before parsing. Historical native
    # publication JSON is pretty-printed; storage plans omit LF. Reserializing
    # either would falsely reject genuine immutable evidence.
    require(isinstance(value, dict) and isinstance(digest, str)
            and re.fullmatch('[0-9a-f]{64}', digest)
            and (expected is None or digest == expected), 'Repair evidence digest differs')
    return value, digest


def bound(reader, binding):
    require(isinstance(binding, dict) and set(binding) == {'path', 'sha256'}
            and isinstance(binding['path'], str) and isinstance(binding['sha256'], str)
            and re.fullmatch('[0-9a-f]{64}', binding['sha256']), 'Repair evidence binding differs')
    return canonical_read(reader, binding['path'], binding['sha256'])[0]


def must_be_absent(reader, path):
    try:
        reader(path)
    except FileNotFoundError:
        return
    raise ValueError('Original failed preparation acquired a fabricated result')


def pending_token(config_sha, ordinary_plan, context, case=None):
    case = case or first_case()
    return sha(encoded({'originalIntent': case['pin']['phaseIntent'], 'ordinaryPlan': ordinary_plan,
                        'configSha256': config_sha, 'cycleId': case['cycle'], 'context': context}))


def _verify_case(case, state, read_json, *, verify_seal=True):
    """Validate one pinned repair's permanent marker, also after later package upgrades.

read_json must be the caller's strict owner/type/link/bounded SHA reader. Missing
or malformed evidence fails; only an absent marker returns None.
"""
    pin, journal, cycle, base = case['pin'], case['journal'], case['cycle'], case['prepareRevision']
    release = pin['release']
    marker = state.get(case['key'])
    if marker is None:
        return None
    require(isinstance(marker, dict) and set(marker) == {'intentPath', 'intentSha256', 'completionPath'}
            and marker['intentPath'] == journal + '/intent.json'
            and marker['completionPath'] == journal + '/repaired.json', 'Repair marker namespace differs')
    intent, intent_sha = canonical_read(read_json, marker['intentPath'], marker['intentSha256'])
    done, done_sha = canonical_read(read_json, marker['completionPath'])
    require(intent.get('schema') == 'pow-ui-failed-prepare-repair-intent-v1'
            and intent.get('authority') == pin, 'Repair intent authority differs')
    plan = intent['plan']
    require(plan.get('schema') == 'pow-ui-failed-prepare-repair-plan-v1'
            and plan.get('authority') == pin, 'Repair plan authority differs')
    prior_state, _ = canonical_read(read_json, journal + '/prior-state.json', pin['state'])
    prior_config, _ = canonical_read(read_json, journal + '/prior-config.json', pin['config'])
    phase = bound(read_json, pin['phaseIntent'])
    require(phase.get('schema') == 'pow-ui-retention-phase-intent-v1'
            and phase.get('operation') == 'prepare-cycle'
            and phase.get('operationId') == 'release-' + release
            and phase.get('configSha256') == pin['config']
            and phase.get('priorStateSha256') == pin['priorState'], 'Original preparation intent differs')
    raw = base64.b64decode(phase['priorStateBase64'], validate=True)
    require(sha(raw) == pin['priorState'], 'Original pre-prepare state differs')
    before_prepare = json.loads(raw, object_pairs_hook=unique)
    require(before_prepare.get('schema') == 'pow-ui-retention-lifecycle-state-v1'
            and before_prepare.get('configSha256') == pin['config']
            and before_prepare.get('revision') == base and type(before_prepare['revision']) is int
            and before_prepare.get('pending') is None and not before_prepare.get('activePhase'),
            'Original preparation had pending work')
    expected_failed = dict(before_prepare, revision=base + 1, status='retention-incomplete',
        activePhase={'operation': 'prepare-cycle', 'operationId': 'release-' + release,
                     'intent': pin['phaseIntent']})
    require(prior_state == expected_failed, 'Failed state is not exact original begin transformation')
    before = plan['before']; context = before['context']
    require(before.get('stateSha256') == pin['state']
            and ('state' not in before or before['state'] == prior_state)
            and before.get('index') == pin['index']
            and before.get('httpsReceipt') == pin['httpsReceipt']
            and context == phase['context'] and context['pair'] == pin['pair']
            and context['manifests']['current'] == pin['manifest'], 'Repair context differs')
    request = phase['request']
    require(request.get('expectedStateSha256') == pin['priorState']
            and request.get('expectedPair') == pin['pair']
            and request.get('operationId') == phase['operationId'], 'Original publication request differs')
    https = bound(read_json, pin['httpsReceipt'])
    https_raw = base64.b64decode(request['httpsReceipt']['base64'], validate=True)
    require(sha(https_raw) == request['httpsReceipt']['sha256'] == pin['httpsReceipt']['sha256']
            and json.loads(https_raw, object_pairs_hook=unique) == https
            and https.get('ok') is True and https.get('releaseId') == release
            and https.get('manifestSha256') == pin['manifest'], 'Original HTTPS proof differs')
    publication = before['publication']; terminal = bound(read_json, publication)
    requested_publication = request['publicationReceipt']
    require(publication['path'] == requested_publication['path']
            and ('sha256' not in requested_publication or publication['sha256'] == requested_publication['sha256'])
            and ('value' not in requested_publication or terminal == requested_publication['value'])
            and terminal.get('releaseId') == release and terminal.get('exitCode') == 0
            and terminal.get('failure') is None, 'Original publication proof differs')
    original_index = bound(read_json, before_prepare['index'])
    index = bound(read_json, pin['index']); admission = bound(read_json, pin['admission'])
    require(index == dict(original_index, admissions=[*original_index['admissions'], pin['admission']])
            and admission.get('retainedPair') == pin['pair'], 'Original partial admission differs')
    ordinary = bound(read_json, plan['ordinaryPlan'])
    require(plan['ordinaryPlan']['path'] == journal + '/ordinary-plan.json'
            and ('ordinaryPlanValue' not in plan or plan['ordinaryPlanValue'] == ordinary)
            and ordinary.get('kind') == 'future-retention' and ordinary.get('moves') == []
            and sorted(row['path'] for row in ordinary['delete']) == pin['outgoing']
            and sorted(row['path'] for row in ordinary['policyScope']['eligible']) == pin['outgoing']
            and ordinary['policyScope']['admissionIndex'] == pin['index']
            and ordinary['safeguards'] == context['guards']
            and ordinary.get('citationReview'), 'Recovered ordinary plan differs')
    rule = ordinary['privateStageRetention']; forecast = rule['forecast']
    require(rule['publicationReceiptSha256'] == publication['sha256']
            and rule['releasePlanSha256'] == terminal['planSha256']
            and forecast == terminal['privateStageRetention']
            and forecast['releaseId'] == release and forecast['wouldRetire'] == pin['outgoing']
            and forecast['stateSha256'] == pin['priorState']
            and forecast['index'] == before_prepare['index']
            and forecast['previousPair']['current'] == pin['pair']['previous'],
            'Original private publication forecast differs')
    native_path = str(Path(publication['path']).parent.parent / (
        'recovery-plan-' + release + '-' + terminal['attempt'] + '.json'))
    native, _ = canonical_read(read_json, native_path, terminal['planSha256'])
    require(native.get('releaseId') == release and native.get('privateStageRetention') == forecast
            and native.get('retentionLifecycle', {}).get('config', {}).get('sha256') == pin['config'],
            'Original native publication plan differs')
    payload = plan['payload']; config = payload['config']; config_sha = payload['configSha256']
    require(sha(encoded(config)) == config_sha and config_sha != pin['config'], 'Successor config differs')
    mutable = {'approval', 'controller', 'package', 'sourceCommit', 'sourceTree'}
    require(set(config) == set(prior_config) and all(config[k] == prior_config[k]
            for k in prior_config if k not in mutable)
            and config['statePath'] == STATE_PATH
            and config['approval']['sha256'] == prior_config['approval']['sha256']
            and config['package']['path'] == BASE + '/ui-lifecycle-tools-' + config['package']['sha256']
            and config['controller']['path'] == config['package']['path'] + '/deploy/ui-retention/lifecycle_remote.py'
            and config['approval']['path'] == config['package']['path'] + '/audits/2026-10-16-ui-retention-repair-approval.json'
            and re.fullmatch('[0-9a-f]{40}', config['sourceCommit'])
            and re.fullmatch('[0-9a-f]{40}', config['sourceTree']), 'Successor config expands authority')
    pending = {'cycleId': cycle, 'token': pending_token(config_sha, plan['ordinaryPlan'], context, case),
        'stage': 'prepared', 'context': context, 'ordinaryPlan': plan['ordinaryPlan'],
        'httpsReceipt': pin['httpsReceipt'], 'publicationReceipt': publication, 'index': pin['index']}
    base_marker = {k: marker[k] for k in ('intentPath', 'completionPath')}
    expected_template = dict(prior_state, configSha256=config_sha, revision=base + 3,
        status='retention-incomplete', pending=pending, activePhase=None, index=pin['index'],
        lastUpgrade={}, **{case['key']: base_marker})
    template = intent['stateTemplate']
    require(template == expected_template and intent['stateTemplateSha256'] == sha(encoded(template)),
            'Repair prepared-state template differs')
    prepared = dict(template, **{case['key']: marker})
    require(done.get('schema') == 'pow-ui-failed-prepare-repaired-v1' and done.get('ok') is True
            and done.get('prepared') is True and done.get('retentionComplete') is False
            and done.get('deletionPerformed') is False and done.get('publicationPerformed') is False
            and done.get('originalPhaseEvidencePreserved') is True
            and done.get('intent') == {'path': marker['intentPath'], 'sha256': intent_sha}
            and done.get('config') == {'path': CONFIG_PATH, 'sha256': config_sha}
            and done.get('state') == {'path': STATE_PATH, 'sha256': sha(encoded(prepared))}
            and done.get('stateRevision') == base + 3, 'Repair terminal proof differs')
    require(type(state.get('revision')) is int and state['revision'] >= base + 3
            and state.get('lastPayloadRetirement') == prior_state.get('lastPayloadRetirement'),
            'Repair descendant state or retirement proof differs')
    if state['revision'] == base + 3:
        require(state == prepared, 'Initial repaired state differs')
    for suffix in ('-ordinary-plan.json', '-completed.json'):
        must_be_absent(read_json, BASE + '/ui-lifecycle-release-' + release + suffix)
    repair_binding = {'path': marker['completionPath'], 'sha256': done_sha}
    # Only the exact initial current-config state may use the installer's
    # internal post-switch window. Descendants/ancestors always require a seal.
    verify_seal = verify_seal or state.get('configSha256') != config_sha or state['revision'] != base + 3
    if verify_seal:
        verified, _ = canonical_read(read_json, journal + '/verified.json')
        require(verified == {'schema': 'pow-ui-failed-prepare-repair-verified-v1',
            'repairReceipt': repair_binding, 'config': done['config'], 'state': done['state'],
            'contextSha256': sha(encoded(context)), 'prepared': True, 'retentionComplete': False},
            'Repair post-switch prepared verification differs')
    return {'priorState': prior_state, 'priorConfig': prior_config, 'priorConfigSha256': pin['config'],
        'sealedPhaseIntent': pin['phaseIntent'], 'preparedState': prepared,
        'repairBinding': repair_binding, 'config': config, 'configSha256': config_sha,
        'context': context, 'ordinaryPlan': ordinary, 'plan': plan}



def _verify_original_marker(state, read_json, *, verify_seal=True):
    return _verify_case(first_case(), state, read_json, verify_seal=verify_seal)


# One exact installed-but-unsealed prepared repair; never a general upgrade.
READER_JOURNAL = BASE + '/ui-lifecycle-prepared-reader-repair-' + RELEASE
READER_PRIOR = {
    'state': '91416a72234c708aa071003a4aa41242e499322adb4b6d4e92d91cecf7d24f87',
    'config': '09c19bbaa5d4811c363fdc8fb98fd82a1b09ac0627d912a8c0bab6841405fc67',
    'intent': '34f9a50a8f7a3adde9e0d6d5dd26cfaec0c405982e1685529f4a2c1c1753383c',
    'repaired': 'a4c7446409edf5eea953129cbed266d3c1f2bc8c468ec09de7100f45621a179a',
    'ordinaryPlan': '4dcc3cb25fee4d7215dd163201939090cd1729ef9480ebfea8265b521ff7d391',
    'package': '59d67bc40ea87239b8027912c65aa4b23e5e73ec7c6f4641218d37d9c0a30388'}
READER_CHANGED_FILES = {
    'deploy/ui-retention/failed_prepare_repair.py',
    'deploy/ui-retention/retirement_receipt.py',
    'deploy/ui-retention/reconcile_failed_prepare.py'}

def verify_reader_successor(state, read_json, *, verify_seal=True):
    """Authenticate exact R2 prepared proof plus a sealed reader-only successor.

    The original unsealed repair is validated only against its immutable pinned
    state287, never by relaxing a descendant's seal requirement. The new seal
    certifies the R3 installed prepared state, not successful R2 verification.
    """
    marker = state.get('lastPreparedReaderRepair')
    if marker is None:
        return None
    require(isinstance(marker, dict) and set(marker) == {'intentPath','intentSha256','completionPath'}
            and marker['intentPath'] == READER_JOURNAL + '/intent.json'
            and marker['completionPath'] == READER_JOURNAL + '/installed.json',
            'Prepared reader successor namespace differs')
    intent, intent_sha = canonical_read(read_json, marker['intentPath'], marker['intentSha256'])
    require(intent.get('schema') == 'pow-ui-prepared-reader-repair-intent-v1'
            and intent.get('authority') == READER_PRIOR, 'Prepared reader authority differs')
    prior, _ = canonical_read(read_json, READER_JOURNAL + '/prior-state.json', READER_PRIOR['state'])
    prior_config, _ = canonical_read(read_json, READER_JOURNAL + '/prior-config.json', READER_PRIOR['config'])
    require(prior.get('revision') == 287 and type(prior['revision']) is int
            and prior.get('configSha256') == READER_PRIOR['config']
            and prior.get('lastPreparedReaderRepair') is None
            and prior.get('activePhase') is None and prior['pending']['stage'] == 'prepared',
            'Prepared reader origin differs')
    require(prior['lastFailedPreparationRepair']['intentSha256'] == READER_PRIOR['intent'],
            'Prepared reader original intent differs')
    canonical_read(read_json, JOURNAL + '/repaired.json', READER_PRIOR['repaired'])
    must_be_absent(read_json, JOURNAL + '/verified.json')
    original = _verify_original_marker(prior, read_json, verify_seal=False)
    require(original is not None and original['config'] == prior_config
            and original['configSha256'] == READER_PRIOR['config']
            and original['preparedState'] == prior
            and prior['pending']['ordinaryPlan']['sha256'] == READER_PRIOR['ordinaryPlan']
            and prior_config['package']['sha256'] == READER_PRIOR['package'],
            'Prepared reader origin is not authentic installed R2')
    payload = intent['payload']; config = payload['config']; config_sha = payload['configSha256']
    require(sha(encoded(config)) == config_sha and config_sha != READER_PRIOR['config'],
            'Prepared reader successor config differs')
    mutable = {'approval','controller','package','sourceCommit','sourceTree'}
    require(set(config) == set(prior_config)
            and all(config[k] == prior_config[k] for k in config if k not in mutable)
            and config['approval']['sha256'] == prior_config['approval']['sha256']
            and config['package']['path'] == BASE + '/ui-lifecycle-tools-' + config['package']['sha256']
            and config['controller']['path'] == config['package']['path'] + '/deploy/ui-retention/lifecycle_remote.py'
            and config['approval']['path'] == config['package']['path'] + '/audits/2026-10-16-ui-retention-repair-approval.json',
            'Prepared reader successor expands authority')
    old_manifest, _ = canonical_read(read_json, prior_config['package']['path'] + '/package.json', READER_PRIOR['package'])
    manifest = payload['manifest']
    require(sha(encoded(manifest)) == config['package']['sha256']
            and manifest['sourceCommit'] == config['sourceCommit']
            and manifest['sourceTree'] == config['sourceTree']
            and re.fullmatch('[0-9a-f]{40}', config['sourceCommit'])
            and re.fullmatch('[0-9a-f]{40}', config['sourceTree'])
            and set(manifest['files']) == set(old_manifest['files']) == set(payload['files']),
            'Prepared reader package closure differs')
    for relative, record in payload['files'].items():
        raw = base64.b64decode(record['base64'], validate=True)
        require(record['sha256'] == sha(raw) and record['bytes'] == len(raw)
                and manifest['files'][relative] == {'bytes':len(raw),'sha256':sha(raw)}
                and (relative in READER_CHANGED_FILES
                     or manifest['files'][relative] == old_manifest['files'][relative]),
                'Prepared reader package changes unrelated source')
    require(intent.get('reconcilerSha256') == payload['files']['deploy/ui-retention/reconcile_failed_prepare.py']['sha256']
            and isinstance(intent.get('reviewedPlanSha256'),str)
            and re.fullmatch('[0-9a-f]{64}',intent['reviewedPlanSha256']),
            'Prepared reader operator source binding differs')
    canonical_read(read_json, config['package']['path'] + '/package.json', config['package']['sha256'])
    require(intent['ordinaryPlan'] == prior['pending']['ordinaryPlan']
            and intent['context'] == original['context'], 'Prepared reader scope differs')
    base_marker = {k: marker[k] for k in ('intentPath','completionPath')}
    template = dict(prior, configSha256=config_sha, revision=288, lastPreparedReaderRepair=base_marker)
    require(intent['stateTemplate'] == template and intent['stateTemplateSha256'] == sha(encoded(template)),
            'Prepared reader state transformation differs')
    prepared = dict(template, lastPreparedReaderRepair=marker)
    done, done_sha = canonical_read(read_json, marker['completionPath'])
    require(done == {'schema':'pow-ui-prepared-reader-repair-installed-v1','ok':True,
        'intent':{'path':marker['intentPath'],'sha256':intent_sha},
        'priorState':{'path':READER_JOURNAL+'/prior-state.json','sha256':READER_PRIOR['state']},
        'priorConfig':{'path':READER_JOURNAL+'/prior-config.json','sha256':READER_PRIOR['config']},
        'config':{'path':CONFIG_PATH,'sha256':config_sha},
        'state':{'path':STATE_PATH,'sha256':sha(encoded(prepared))},'stateRevision':288,
        'prepared':True,'retentionComplete':False,'deletionPerformed':False,'publicationPerformed':False,
        'originalRepairEvidencePreserved':True}, 'Prepared reader installed receipt differs')
    require(type(state.get('revision')) is int and state['revision'] >= 288
            and state.get('lastFailedPreparationRepair') == prior['lastFailedPreparationRepair']
            and state.get('lastPayloadRetirement') == prior.get('lastPayloadRetirement'),
            'Prepared reader descendant history differs')
    if state['revision'] == 288:
        require(state == prepared, 'Initial prepared reader state differs')
    verify_seal = verify_seal or state.get('configSha256') != config_sha or state['revision'] != 288
    if verify_seal:
        verified, _ = canonical_read(read_json, READER_JOURNAL + '/verified.json')
        require(verified == {'schema':'pow-ui-prepared-reader-repair-verified-v1',
            'installedReceipt':{'path':marker['completionPath'],'sha256':done_sha},
            'config':done['config'],'state':done['state'],
            'contextSha256':sha(encoded(original['context'])),
            'prepared':True,'retentionComplete':False}, 'Prepared reader post-switch seal differs')
    # Both edges authenticated; original failure anchor stays unchanged.
    return dict(original, config=config, configSha256=config_sha, preparedState=prepared,
                readerSuccessor={'intent':intent,'installed':done,'originalPreparedState':prior})

def verify_marker(state, read_json, *, verify_seal=True):
    if state.get('lastPreparedReaderRepair') is not None:
        return verify_reader_successor(state, read_json, verify_seal=verify_seal)
    return _verify_original_marker(state, read_json, verify_seal=verify_seal)

def _edge(proof, state, config_sha, config):
    if proof is None:
        return None
    if config_sha != proof['configSha256']:
        # A later independently sealed package edge must descend to this config;
        # the marker alone cannot authenticate that later edge.
        return None
    require(config == proof['config'] and state.get('configSha256') == config_sha,
            'Repair edge config differs')
    return proof


def verify_edge(state, config_sha, config, read_json, *, verify_seal=True):
    return _edge(verify_marker(state, read_json, verify_seal=verify_seal), state, config_sha, config)


def verify_second_marker(state, read_json, *, verify_seal=True):
    return _verify_case(second_case(), state, read_json, verify_seal=verify_seal)


def verify_second_edge(state, config_sha, config, read_json, *, verify_seal=True):
    return _edge(verify_second_marker(state, read_json, verify_seal=verify_seal), state, config_sha, config)
