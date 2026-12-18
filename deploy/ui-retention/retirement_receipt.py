#!/usr/bin/env python3
"""Exact older-payload retirement journal. NOT a production deletion adapter.

Only four pinned payloads are representable. This module never unlinks payloads,
changes policy, executes commands, or treats absence as authorization. Deployment
must separately authenticate approval, lock/revalidate full census/link closure,
preserve sidecars and audit evidence, and install the successor policy verifier.
"""
import fcntl
import hashlib
import importlib.util
from types import ModuleType
import json
import os
from pathlib import Path
import re
import stat
import base64

# Publication-preserving tooling edges leave admission and completion to the
# native lifecycle. The prior publication and release records stay immutable.
PUBLICATION_UPGRADE = {
    'config': '7d03f9aebd4b4af32844b16644e00da90e4d1241e0fc4ee28a0a8e48079cc910',
    'state': 'e5e51655c12761857aabc62c329c53451976ad83fc32f22de74a0c4cefc9a844',
    'revision': 315,
    'live': '9f18a0ce7032-20261118T004519Z',
    'previous': 'a4d2d88cd0b0-20261117T045327Z',
    'third': '1996225ce530-20261116T190348Z',
    'publicationSha256': 'c6b08ed6b7218dcf227150beec34c72fd387ca1be79650f79cb107b237a62116',
    'httpsSha256': 'd543bba962d5ec3997aadd468c44e66625f992f9c89fe8fc75d407a202a1c5e4',
}

WALLET_PUBLICATION_UPGRADE = {
    'config': '44b2898703b3aa6bd22607894ceba066dd0706ab2bd16954d9c55b5dc12334b4',
    'state': 'e1c218fa4ca2d833cb8709e181afd923a860e5766b11ff67dd07c3f679bc6fa2',
    'revision': 415,
    'live': 'a2f7de9792d6-20261211T202413Z',
    'previous': 'dfc6a98a4de6-20261211T041635Z',
    'third': 'bffb1db58e8a-20261210T095302Z',
    'attempt': 'initial',
    'planSha256': '3df873ecfc6366747ceec06ccac510bde2da2e1b9d92add51466fccdfdca70bb',
    'publicationSha256': '4cb4c5fd1cbadc5915f2cacb8f5020ad92a285016fa4438b6ee3310b46daebfc',
    'httpsSha256': '5fbe6f9a46986a633224bd5b67aadfb3c5af06ebf459ff8d1d0207ebc836457a',
    'liveManifestSha256': '1f1b6f5169e8b75b3f166fbe880425af5a699b7d3d2f335f5e55fce88804e0e3',
    'index': {
        'path': '/var/backups/proofofwork-ui/cleanup-evidence/audit30-policy-admission-index-ordinary-dfc6a98a4de6-20261211T041635Z.json',
        'sha256': '2ac4f1b43d047ff6e9c29815d48f0ea192b2c58eceb36c1816a235202725dab0',
    },
}


def publication_upgrade_pin(config_sha, state_sha):
    return next((pin for pin in (PUBLICATION_UPGRADE, WALLET_PUBLICATION_UPGRADE)
                 if pin['config'] == config_sha and pin['state'] == state_sha), None)


def verify_wallet_publication_rule(rule):
    pin = WALLET_PUBLICATION_UPGRADE
    require(isinstance(rule, dict), 'Missing original WORK floor publication rule')
    forecast = rule['forecast']
    older_archive = BASE + '/releases/proofofwork-ui-release-' + pin['third'] + '.tgz'
    historical_paths = sorted([older_archive + suffix for suffix in ('', '.sha256', '.provenance')]
                              + [BASE + '/rollback-roots/proofofwork-www-pre-' + pin['previous']])
    require(rule['releasePlanSha256'] == pin['planSha256']
            and rule['publicationReceiptSha256'] == pin['publicationSha256']
            and forecast.get('model') == 'private-stage-reviewed-retirement-v1'
            and forecast.get('releaseId') == pin['live']
            and forecast.get('index') == pin['index'] and forecast.get('stateSha256') == pin['state']
            and forecast.get('previousPair') == {'current': pin['previous'], 'previous': pin['third']}
            and forecast.get('wouldRetire') == historical_paths,
            'Original WORK floor retirement forecast differs')


# One ordinary child of the independently accepted 343 controller. These are
# immutable predecessor receipts, never an assertion that a new stage exists.
RECOVERED_343 = {
    'config': '56d4dbf221383824e6ffd24b5c896bb9e4da610206e0fc914bd94e9e05d45f38',
    'state': '9b89ce25058822350eab59a06ae71674ce2e951457162f7c3a5b09c779a96d90',
    'package': '704c15dbcaf4a4657ed34abf643f2b062ba9085b46c5ffc213604305ec2814e9',
    'intent.json': '47b09f4d90840911c13238123d91e174b701c731f0faaecfec50cb4cbe13077f',
    'completed.json': 'c2e8f79c65d42de88538f06c824b37e86df04fec3564e654e05772279877a5f3',
    'verified.json': '11dc59ce06e13d70b49e12c38df036982bff57cc0efca0dc6aaa415776b81662',
    'exchange/accepted.json': '0e2e3b3a91b6043c43496f99ead261923ec813fa34da7089365109869390efb2',
    'grant': '37817b8806f97eee66342a9d67aa5cb404c8b63c563e7c2ae5ea13b6b1f0db04',
    'grantIntent': 'b0b5baf00f9933db9e9fc74c70b564e821d344304b27eb18fc8122136193a8a0',
}
# Only a narrowly scoped tooling successor of the native sealed 345 may
# retain the same recovery lineage. Older or unrelated prefixes stay closed.
SEALED_345 = {
    'config': 'f74573764ef86a7f45af7c5c612ae931db9ac3b27ed70b3701fae0c4154ec28b',
    'state': '7780af3fabeaff30bac8f46c05e70597fa8f018cdc0dca204eda0fa9f373d8ed',
    'package': 'a30852669da16355361873497951d7dda400bca3bd3c9def8a5d4f721721e69a',
    'intent.json': '84099db01adae4522565bdd9fe9fc0958878387906b71a65871715ae9705454c',
    'completed.json': '1e9fa8b3e5ad4a878e0f212472dc3520238926cbc1cc0d3d7dcd38dae65eae3e',
    'verified.json': '3ceedaec916aff81f9a397d528470e3700cce92021f236d529b9b3cfbed896a2',
}
SEALED_345_SUCCESSOR_FILES = {
    'deploy/ui-retention/retirement_receipt.py', 'deploy/ui-retention/lifecycle_remote.py',
}

# One explicit monthly-log-model edge over the intact native sealed347.
# The descriptor binds a read-only observation; it never grants deletion.
SEALED_347 = {
    'config':'384afe7c570c5f709d17e9104b46b3f9da7d60c10e13155a88816b29ed3a4091',
    'state':'a87105254b01475b96b4636a39cd2d5305a59e154a3abb5a84bc75f728dbf725',
    'package':'49afc295f1e4c4383e949baea94d6fb18fec82a47c2547bb364738574838f4f1',
    'intent.json':'15a6a688d903b60be4d82c4f757a70945fb7d4f2898c033f95154a151ecb4bd3',
    'completed.json':'ea747237cec33671dc92605d16948f04f9ff6833dff600cd9107d72ee85f46f8',
    'verified.json':'d75df469db406b04a9742bac48c961fc720b19f4d473d471256555ecac9f8ad1',
}
MONTHLY_LOG_ROTATION = {
    'model':'pow-ui-held-census-rotating-logs-v3',
    'observationSha256':'a9bbffb734ef787e3c2b88d83566f87e172afda4fe422a6896e58defbc0a9871',
}
SEALED_347_SUCCESSOR_FILES = {
    'deploy/audit30/ui-storage.py', 'deploy/ui-retention/lifecycle_remote.py',
    'deploy/audit30/ui-release-policy.py',
    'deploy/ui-retention/install_lifecycle.py', 'deploy/ui-retention/retirement_receipt.py',
}

# One exact native 349 successor authenticates an indirect, source-bound boot
# execution completion. It does not reconstruct raw ExecStartPre or grant deletion.
SEALED_349 = {'config': '3e27170cbe33e633a710a3e2a55e2f42b3b8c9dcefcd570d5061a7e4a3cd746e',
 'state': 'd5ef680b8799ed83ec911e708ef6dd86850191211b22e27857f4a4d01b40504f',
 'package': 'c037e7509f8829e87ac1bd5e479286aead109fb663ed5818783960575f082815',
 'intent.json': '1db72270e6f674acc1f181ea9c822d3e33045f59e4ebb3e1e8ab9666c5e73d63',
 'completed.json': 'b6575ccca52a7a871f9a3407dd14e798e5c4e38c3af89bd0ffb8f4e940365bd4',
 'verified.json': 'e979a6ae4a99bb74a3d25959a4516dbf93b03afdf9ef5920b3acb402197f3e04',
 'context': 'abc86fbb4fa32af95a156ee996a6384d0bdc3e38cd7b1d4c88854a44465f0565',
 'cycle': 'release-2084747c3f8c-20261118T181547Z'}
BOOT_EXECUTION_COMPLETION = {'attestationSha256': 'f2db5d1ddbd666e0efc02d5ed67cdbc3a8badf3405732669077e0c69a603d90e',
 'schema': 'pow-ui-boot-execution-completion-attestation-v1'}
BOOT_EXECUTION_COMPLETION_CLAIM = {'attestationSha256': 'f2db5d1ddbd666e0efc02d5ed67cdbc3a8badf3405732669077e0c69a603d90e',
 'schema': 'pow-ui-boot-execution-completion-attestation-v1',
 'basis': 'indirect-source-bound-native-completion',
 'rawExecStartPreRecovered': False,
 'execution': {'bootId': '59af04dd-cdb3-47ed-9a82-988bd86ffc48',
               'endedUs': 1796106597894256,
               'invocationId': '4f9dd61f414b462ca065cc9dc1cf7ef9',
               'mainStartMonotonic': '2386238981163',
               'startedUs': 1796106591485644,
               'unit': 'dmesg.service'},
 'nativeCompletion': {'path': '/var/backups/proofofwork-ui/cleanup-evidence/ui-lifecycle-upgrade-c037e7509f8829e87ac1bd5e479286aead109fb663ed5818783960575f082815/completed.json',
                      'sha256': 'b6575ccca52a7a871f9a3407dd14e798e5c4e38c3af89bd0ffb8f4e940365bd4'},
 'nativeStatusSeal': {'path': '/var/backups/proofofwork-ui/cleanup-evidence/ui-lifecycle-upgrade-c037e7509f8829e87ac1bd5e479286aead109fb663ed5818783960575f082815/verified.json',
                      'sha256': 'e979a6ae4a99bb74a3d25959a4516dbf93b03afdf9ef5920b3acb402197f3e04'}}
SEALED_349_SUCCESSOR_FILES = frozenset(SEALED_347_SUCCESSOR_FILES)

SOURCE_PARTIAL_STAGE = {
    'releaseId': '5058d1b7f1be-20261124T130342Z',
    'planSha256': '4788f5a9740d3f51f6775c26afcef983efae1a225757972248d54140c03f6e56',
    'surfaceTerminalSha256': '33e17c19ca9025bb4cdca9e7807ed8d07635c40cea9bf5d52098d0b842abf059',
    'managedArchiveSha256': '331b17d3c527fc5b3166a42d221aa5a2b8cafa3e67bf6789d5fd5f71fd7d9816',
    'sourceAbsent': True, 'publicationAbsent': True,
}
SOURCE_SCRATCH_SCOPE = 'audits/2026-11-24-amo-source-ui-scratch-capacity-scope.json'
SOURCE_SCRATCH_APPROVAL = 'c0c4ed4f3a00187260d5577d7257b67091566f89e0d5fa83ba10b1d6e1fd2d23'


def verify_343_child(plan, config, prior_config, prior_state, reader):
    """Authorize the sole ordinary 345 edge over an accepted 343 and closed 5058 grant."""
    pin = RECOVERED_343
    require(plan['request'] == {'mode': 'completed-cycle', 'configSha256': pin['config'],
            'stateSha256': pin['state'], 'priorStageApprovalSha256': pin['grant']}
            and digest(encoded(prior_config)) == pin['config'] and digest(encoded(prior_state)) == pin['state']
            and prior_state['revision'] == 343 and prior_state['configSha256'] == pin['config']
            and prior_config['package']['sha256'] == pin['package'],
            'Expected the direct package successor of the exact recovered 343')
    evidence = Path(BASE) / 'cleanup-evidence'
    parent_journal = evidence / ('ui-lifecycle-upgrade-' + pin['package'])
    for name in ('intent.json', 'completed.json', 'verified.json', 'exchange/accepted.json'):
        reader(parent_journal / name, pin[name])
    grant_dir = Path('/var/lib/proofofwork-ui-amo-stage') / pin['grant']
    prefix = {'approvalSha256': pin['grant'], 'intentSha256': pin['grantIntent']}
    reader(grant_dir / 'approval.json', pin['grant'])
    reader(grant_dir / 'intent.json', pin['grantIntent'])
    qualified = digest(encoded(dict(schema='pow-ui-amo-stage-qualified-v1', **prefix)))
    reader(grant_dir / 'qualified.json', qualified)
    pins = {}
    for phase in ('installed', 'reversing', 'rolled-back'):
        terminal = dict(schema='pow-ui-amo-stage-' + phase + '-v1', qualificationSha256=qualified, **prefix)
        pins[phase] = digest(encoded(terminal))
        reader(grant_dir / (phase + '.json'), pins[phase])
    require(plan['before'].get('priorStageReversal') == dict(prefix, phase='status', active=False,
            rollbackComplete=True, positions={'stager': 'before', 'publisher': 'before'},
            installedSha256=pins['installed'], rolledBackSha256=pins['rolled-back']),
            'Recovered 343 child lacks exact 5058 stage reversal')
    require(encoded(plan['before'].get('sourcePartialStage')) == encoded(SOURCE_PARTIAL_STAGE),
            'Recovered 343 child lacks the reviewed 5058 partial-stage disposition')
    manifest = plan['payload']['manifest']
    package = digest(encoded(manifest))
    directory = evidence / ('ui-lifecycle-tools-' + package)
    mutable = {'sourceCommit', 'sourceTree', 'package', 'approval', 'controller'}
    require(set(config) == set(prior_config) and all(config[k] == prior_config[k] for k in config.keys()-mutable)
            and set(manifest) == {'schema', 'sourceCommit', 'sourceTree', 'files'}
            and manifest['schema'] == 'pow-ui-retention-package-v1'
            and all(manifest[k] == config[k] != prior_config[k] and re.fullmatch(r'[0-9a-f]{40}', config[k])
                    for k in ('sourceCommit', 'sourceTree'))
            and config['package'] == {'path': str(directory), 'sha256': package}
            and reader(directory / 'package.json', package) == encoded(manifest),
            'Recovered 343 child package or policy differs')
    old = Path(prior_config['package']['path'])
    old_files = _json(reader(old / 'package.json', pin['package']))['files']
    files = manifest['files']
    allowed = {'deploy/ui-retention/' + name for name in
               ('install_lifecycle.py', 'lifecycle_remote.py', 'retirement_receipt.py', 'amo_scratch_successor.py')}
    allowed.add('deploy/ui-scratch-capacity/successor_installer.py')
    capacity = 'deploy/proofofwork-ui-capacity.py'
    scope = _json(reader(directory / SOURCE_SCRATCH_SCOPE, SOURCE_SCRATCH_APPROVAL))
    require(scope['target']['source'] == capacity
            and old_files[capacity]['sha256'] == scope['target']['beforeSha256']
            and files[capacity]['sha256'] == scope['target']['afterSha256'],
            'Recovered 343 child native scratch guard differs')
    allowed.add(capacity)
    require(SOURCE_SCRATCH_SCOPE not in old_files and set(files) == set(old_files) | {SOURCE_SCRATCH_SCOPE}
            and files[SOURCE_SCRATCH_SCOPE]['sha256'] == SOURCE_SCRATCH_APPROVAL
            and all(files[name] == descriptor for name, descriptor in old_files.items() if name not in allowed),
            'Recovered 343 child package file scope differs')
    for key in ('approval', 'controller'):
        relative = Path(prior_config[key]['path']).relative_to(old)
        require(config[key] == {'path': str(directory / relative), 'sha256': files[str(relative)]['sha256']},
                'Recovered 343 child controller or approval differs')
    for name, descriptor in files.items():
        require(set(descriptor) == {'sha256', 'bytes'} and type(descriptor['bytes']) is int
                and len(reader(directory / name, descriptor['sha256'])) == descriptor['bytes'],
                'Recovered 343 child package bytes differ')

def verify_345_child(plan, config, prior_config, prior_state, reader, lexists):
    pin = SEALED_345
    require(plan['request'] == {'mode':'completed-cycle','configSha256':pin['config'],
                                'stateSha256':pin['state']}
            and digest(encoded(prior_config)) == pin['config']
            and digest(encoded(prior_state)) == pin['state']
            and prior_state['revision'] == 345 and prior_state['configSha256'] == pin['config']
            and prior_config['package']['sha256'] == pin['package'],
            'Expected a tooling successor of the exact sealed 345')
    evidence = Path(BASE) / 'cleanup-evidence'
    parent_journal = evidence / ('ui-lifecycle-upgrade-' + pin['package'])
    require(not lexists(parent_journal / 'verification-failed.json'),
            'Sealed 345 parent has a failed native status')
    for name in ('intent.json','completed.json','verified.json'):
        reader(parent_journal / name, pin[name])
    payload = plan['payload']
    manifest = payload['manifest']
    package_sha = digest(encoded(manifest))
    directory = evidence / ('ui-lifecycle-tools-' + package_sha)
    mutable = {'sourceCommit','sourceTree','package','approval','controller'}
    require(set(config) == set(prior_config)
            and all(config[k] == prior_config[k] for k in config.keys() - mutable)
            and set(manifest) == {'schema','sourceCommit','sourceTree','files'}
            and manifest['schema'] == 'pow-ui-retention-package-v1'
            and all(manifest[k] == config[k] != prior_config[k] and re.fullmatch(r'[0-9a-f]{40}', config[k])
                    for k in ('sourceCommit','sourceTree'))
            and payload['config'] == config and payload['configSha256'] == digest(encoded(config))
            and config['package'] == {'path':str(directory),'sha256':package_sha}
            and reader(directory / 'package.json', package_sha) == encoded(manifest),
            'Sealed 345 successor package or policy differs')
    require(not lexists(evidence / ('ui-lifecycle-upgrade-' + package_sha) / 'verification-failed.json'),
            'Sealed 345 successor has a failed native status')
    old = Path(prior_config['package']['path'])
    old_files = _json(reader(old / 'package.json', pin['package']))['files']
    files = manifest['files']
    require(set(files) == set(old_files)
            and {name for name in files if files[name] != old_files[name]} == SEALED_345_SUCCESSOR_FILES,
            'Sealed 345 successor package file scope differs')
    for key in ('approval','controller'):
        relative = str(Path(prior_config[key]['path']).relative_to(old))
        require(config[key] == {'path':str(directory/relative),'sha256':files[relative]['sha256']},
                'Sealed 345 successor controller or approval differs')
    for name, descriptor in files.items():
        require(set(descriptor) == {'sha256','bytes'} and type(descriptor['bytes']) is int
                and len(reader(directory/name, descriptor['sha256'])) == descriptor['bytes'],
                'Sealed 345 successor package bytes differ')



def verify_347_child(plan, config, prior_config, prior_state, reader, lexists):
    pin = SEALED_347
    request = plan['request']
    require(type(request) is dict and set(request) == {'mode','configSha256','stateSha256',
                'monthlyLogRotation','verificationPayload'}
            and {k:request[k] for k in ('mode','configSha256','stateSha256','monthlyLogRotation')} == {
                'mode':'completed-cycle','configSha256':pin['config'],'stateSha256':pin['state'],
                'monthlyLogRotation':MONTHLY_LOG_ROTATION}
            and digest(encoded(prior_config)) == pin['config']
            and digest(encoded(prior_state)) == pin['state']
            and prior_state['revision'] == 347 and prior_state['configSha256'] == pin['config']
            and prior_config['package']['sha256'] == pin['package'],
            'Expected a tooling successor of the exact sealed 347')
    evidence = Path(BASE) / 'cleanup-evidence'
    parent_journal = evidence / ('ui-lifecycle-upgrade-' + pin['package'])
    require(not lexists(parent_journal / 'verification-failed.json'),
            'Sealed 347 parent has a failed native status')
    for name in ('intent.json','completed.json','verified.json'):
        reader(parent_journal / name, pin[name])
    payload = plan['payload']
    verification = request['verificationPayload']
    require(type(verification) is dict and set(verification) == {'manifest','files','config','configSha256'}
            and verification['manifest'] == payload['manifest'] and verification['files'] == payload['files']
            and verification['configSha256'] == digest(encoded(verification['config']))
            and verification['config'] == {k:v for k,v in config.items()
                    if k not in ('payloadRetirement','payloadRetirementSourceConfig')},
            'Monthly readonly verification source differs from installed payload')
    manifest = payload['manifest']
    package_sha = digest(encoded(manifest))
    directory = evidence / ('ui-lifecycle-tools-' + package_sha)
    mutable = {'sourceCommit','sourceTree','package','approval','controller'}
    require(set(config) == set(prior_config)
            and all(config[k] == prior_config[k] for k in config.keys() - mutable)
            and set(manifest) == {'schema','sourceCommit','sourceTree','files'}
            and manifest['schema'] == 'pow-ui-retention-package-v1'
            and all(manifest[k] == config[k] != prior_config[k] and re.fullmatch(r'[0-9a-f]{40}', config[k])
                    for k in ('sourceCommit','sourceTree'))
            and payload['config'] == config and payload['configSha256'] == digest(encoded(config))
            and config['package'] == {'path':str(directory),'sha256':package_sha}
            and reader(directory / 'package.json', package_sha) == encoded(manifest),
            'Sealed 347 successor package or policy differs')
    require(not lexists(evidence / ('ui-lifecycle-upgrade-' + package_sha) / 'verification-failed.json'),
            'Sealed 347 successor has a failed native status')
    old = Path(prior_config['package']['path'])
    old_files = _json(reader(old / 'package.json', pin['package']))['files']
    files = manifest['files']
    require(set(files) == set(old_files)
            and {name for name in files if files[name] != old_files[name]} == SEALED_347_SUCCESSOR_FILES,
            'Sealed 347 successor package file scope differs')
    for key in ('approval','controller'):
        relative = str(Path(prior_config[key]['path']).relative_to(old))
        require(config[key] == {'path':str(directory/relative),'sha256':files[relative]['sha256']},
                'Sealed 347 successor controller or approval differs')
    require(set(payload['files']) == set(files), 'Monthly source transport file roster differs')
    for name, descriptor in files.items():
        transported = payload['files'][name]
        raw = reader(directory/name, descriptor['sha256'])
        require(set(descriptor) == {'sha256','bytes'} and type(descriptor['bytes']) is int
                and len(raw) == descriptor['bytes']
                and set(transported) == {'sha256','bytes','base64'}
                and {k:transported[k] for k in ('sha256','bytes')} == descriptor
                and base64.b64decode(transported['base64'], validate=True) == raw,
                'Sealed 347 successor package bytes differ')


def verify_349_child(plan, config, prior_config, prior_state, reader, lexists):
    pin = SEALED_349
    request = plan['request']
    require(type(request) is dict and set(request) == {'mode','configSha256','stateSha256',
                'bootExecutionCompletion','verificationPayload'}
            and {k:request[k] for k in ('mode','configSha256','stateSha256','bootExecutionCompletion')} == {
                'mode':'completed-cycle','configSha256':pin['config'],'stateSha256':pin['state'],
                'bootExecutionCompletion':BOOT_EXECUTION_COMPLETION}
            and digest(encoded(prior_config)) == pin['config']
            and digest(encoded(prior_state)) == pin['state']
            and prior_state['revision'] == 349 and prior_state['configSha256'] == pin['config']
            and prior_config['package']['sha256'] == pin['package']
            and digest(encoded(prior_state['completedContext'])) == pin['context']
            and prior_state['lastCompleted']['cycleId'] == pin['cycle'],
            'Expected a tooling successor of the exact sealed 349')
    evidence = Path(BASE) / 'cleanup-evidence'
    parent_journal = evidence / ('ui-lifecycle-upgrade-' + pin['package'])
    require(not lexists(parent_journal / 'verification-failed.json'),
            'Sealed 349 parent has a failed native status')
    for name in ('intent.json','completed.json','verified.json'):
        reader(parent_journal / name, pin[name])
    require(encoded(plan['before'].get('completedReview', {}).get('bootExecutionCompletion'))
            == encoded(BOOT_EXECUTION_COMPLETION_CLAIM),
            'Boot completion reviewed claim differs')
    payload = plan['payload']
    verification = request['verificationPayload']
    require(type(verification) is dict and set(verification) == {'manifest','files','config','configSha256'}
            and verification['manifest'] == payload['manifest'] and verification['files'] == payload['files']
            and verification['configSha256'] == digest(encoded(verification['config']))
            and verification['config'] == {k:v for k,v in config.items()
                    if k not in ('payloadRetirement','payloadRetirementSourceConfig')},
            'Boot completion readonly verification source differs from installed payload')
    manifest = payload['manifest']
    package_sha = digest(encoded(manifest))
    directory = evidence / ('ui-lifecycle-tools-' + package_sha)
    mutable = {'sourceCommit','sourceTree','package','approval','controller'}
    require(set(config) == set(prior_config)
            and all(config[k] == prior_config[k] for k in config.keys() - mutable)
            and set(manifest) == {'schema','sourceCommit','sourceTree','files'}
            and manifest['schema'] == 'pow-ui-retention-package-v1'
            and all(manifest[k] == config[k] != prior_config[k] and re.fullmatch(r'[0-9a-f]{40}', config[k])
                    for k in ('sourceCommit','sourceTree'))
            and payload['config'] == config and payload['configSha256'] == digest(encoded(config))
            and config['package'] == {'path':str(directory),'sha256':package_sha}
            and reader(directory / 'package.json', package_sha) == encoded(manifest),
            'Sealed 349 successor package or policy differs')
    require(not lexists(evidence / ('ui-lifecycle-upgrade-' + package_sha) / 'verification-failed.json'),
            'Sealed 349 successor has a failed native status')
    old = Path(prior_config['package']['path'])
    old_files = _json(reader(old / 'package.json', pin['package']))['files']
    files = manifest['files']
    require(set(files) == set(old_files)
            and {name for name in files if files[name] != old_files[name]} == SEALED_349_SUCCESSOR_FILES,
            'Sealed 349 successor package file scope differs')
    for key in ('approval','controller'):
        relative = str(Path(prior_config[key]['path']).relative_to(old))
        require(config[key] == {'path':str(directory/relative),'sha256':files[relative]['sha256']},
                'Sealed 349 successor controller or approval differs')
    require(set(payload['files']) == set(files), 'Boot completion source transport file roster differs')
    for name, descriptor in files.items():
        transported = payload['files'][name]
        raw = reader(directory/name, descriptor['sha256'])
        require(set(descriptor) == {'sha256','bytes'} and type(descriptor['bytes']) is int
                and len(raw) == descriptor['bytes']
                and set(transported) == {'sha256','bytes','base64'}
                and {k:transported[k] for k in ('sha256','bytes')} == descriptor
                and base64.b64decode(transported['base64'], validate=True) == raw,
                'Sealed 349 successor package bytes differ')


def publication_upgrade_proof(proof, prior_state, prior_config):
    """Authenticate actual pinned publication evidence, never a completion."""
    pin = publication_upgrade_pin(digest(encoded(prior_config)), digest(encoded(prior_state)))
    require(pin is not None and isinstance(proof, dict) and proof.get('authority') == pin
            and proof.get('retentionComplete') is False
            and proof.get('deletionPerformed') is False
            and proof.get('publicationPerformed') is False,
            'Publication-preserving proof authority differs')
    require(digest(encoded(prior_state)) == pin['state']
            and digest(encoded(prior_config)) == pin['config']
            and prior_state['revision'] == pin['revision']
            and prior_state['status'] == 'complete'
            and prior_state.get('pending') is None and prior_state.get('activePhase') is None
            and prior_state['completedContext']['pair'] == {
                'current': pin['previous'], 'previous': pin['third']},
            'Publication-preserving original state differs')
    values = {}
    for key in ('publication', 'https'):
        row = proof[key]
        raw = base64.b64decode(row['base64'], validate=True)
        require(len(raw) <= 2 * 1024**2 and digest(raw) == pin[key + 'Sha256'],
                'Pinned publication evidence differs')
        values[key] = _json(raw)
    terminal, https = values['publication'], values['https']
    require(terminal.get('releaseId') == pin['live'] and terminal.get('exitCode') == 0
            and terminal.get('failure') is None and https.get('ok') is True
            and https.get('releaseId') == pin['live']
            and proof['context']['pair'] == {'current': pin['live'], 'previous': pin['previous']}
            and set(proof['preservedRoots']) == {pin['live'], pin['previous'], pin['third']},
            'Publication proof omitted a protected release')
    if pin == WALLET_PUBLICATION_UPGRADE:
        receipt_path = '/var/tmp/proofofwork-deploy/recovery-publish-' + pin['live'] + '-' + pin['attempt'] + '/receipt.json'
        require(prior_state['index'] == pin['index']
                and proof['publication']['path'] == receipt_path
                and proof['https']['path'] == BASE + '/cleanup-evidence/ui-https-' + pin['live'] + '.json'
                and proof['publication']['sha256'] == pin['publicationSha256']
                and proof['https']['sha256'] == pin['httpsSha256']
                and terminal['attempt'] == pin['attempt']
                and https['manifestSha256'] == pin['liveManifestSha256'],
                'WORK floor publication evidence differs')
        verify_wallet_publication_rule({'releasePlanSha256': terminal['planSha256'],
                                        'publicationReceiptSha256': pin['publicationSha256'],
                                        'forecast': terminal['privateStageRetention']})
    roots = proof['preservedRoots']
    expected_paths = {pin['live']: '/var/www',
        pin['previous']: BASE + '/rollback-roots/proofofwork-www-pre-' + pin['live'],
        pin['third']: BASE + '/rollback-roots/proofofwork-www-pre-' + pin['previous']}
    expected_manifests = {pin['live']: https['manifestSha256'],
        pin['previous']: prior_state['completedContext']['manifests']['current'],
        pin['third']: prior_state['completedContext']['manifests']['previous']}
    if pin == WALLET_PUBLICATION_UPGRADE:
        require(proof['context']['manifests'] == {
                    'current': expected_manifests[pin['live']], 'previous': expected_manifests[pin['previous']]},
                'WORK floor publication manifest pair differs')
    for release, path in expected_paths.items():
        row = roots[release]
        require(row['path'] == path and row['fields']['release_id'] == release
                and row['manifestSha256'] == expected_manifests[release]
                and row['snapshot']['path'] == path,
                'Publication-preserving root identity differs')
    return proof


def verify_publication_upgrade_edge(state, config_sha, config, reader, *, verify_seal=True):
    """Read an exact non-completing edge without changing completed-edge rules."""
    upgrade = state.get('lastUpgrade', {})
    pin = next((pin for pin in (PUBLICATION_UPGRADE, WALLET_PUBLICATION_UPGRADE)
                if upgrade.get('preservedPublication') == pin['live']), None)
    if pin is None:
        return None
    directory = Path(BASE + '/cleanup-evidence') / ('ui-lifecycle-upgrade-' + config['package']['sha256'])
    require(upgrade.get('intentPath') == str(directory / 'intent.json')
            and upgrade.get('completionPath') == str(directory / 'completed.json')
            and upgrade.get('statusVerificationPath') == str(directory / 'verified.json')
            and upgrade.get('supersededCycleId') is None,
            'Publication upgrade namespace differs')
    intent_raw = reader(upgrade['intentPath'], upgrade['intentSha256'])
    intent = _json(intent_raw); done_raw = reader(upgrade['completionPath'], None); done = _json(done_raw)
    prior_config_raw = reader(str(directory / 'prior-config.json'), pin['config'])
    prior_state_raw = reader(str(directory / 'prior-state.json'), pin['state'])
    prior_config, prior_state = _json(prior_config_raw), _json(prior_state_raw)
    proof = publication_upgrade_proof(done['publicationVerification'], prior_state, prior_config)
    plan = intent['plan']; template = intent['stateTemplate']
    expected = dict(prior_state, configSha256=config_sha, revision=prior_state['revision'] + 2,
                    status='retention-incomplete', pending=None, activePhase=None,
                    lastUpgrade=template['lastUpgrade'])
    reconstructed = dict(template, lastUpgrade=dict(template['lastUpgrade'], intentSha256=upgrade['intentSha256']))
    mutable = {'approval', 'controller', 'package', 'sourceCommit', 'sourceTree'}
    require(set(config) == set(prior_config) and all(config[k] == prior_config[k]
            for k in prior_config if k not in mutable)
            and intent.get('schema') == 'pow-ui-retention-upgrade-intent-v1'
            and plan.get('schema') == 'pow-ui-retention-upgrade-plan-v1'
            and plan.get('scopeApprovalSha256') == config['scopeApprovalSha256']
            and {k: v for k, v in plan['request'].items() if k != 'verificationPayload'} == {'mode': 'publication-preserved',
                'configSha256': pin['config'], 'stateSha256': pin['state'],
                'publication': proof['publication'], 'https': proof['https']}
            and plan['request']['verificationPayload']['files'] == plan['payload']['files']
            and plan['request']['verificationPayload']['manifest'] == plan['payload']['manifest']
            and plan['payload']['config'] == config and plan['payload']['configSha256'] == config_sha
            and intent.get('disposition') == 'publication-preserved'
            and intent.get('freshPreparationRequired') is True
            and template == expected and reconstructed['lastUpgrade'] == upgrade
            and intent['stateTemplateSha256'] == digest(encoded(template))
            and done.get('schema') == 'pow-ui-retention-upgrade-completed-v1' and done.get('ok') is True
            and done.get('retentionComplete') is False and done.get('freshPreparationRequired') is True
            and done.get('preservedPublication') == pin['live']
            and done.get('supersededCycleId') is None
            and done['intent'] == {'path': upgrade['intentPath'], 'sha256': upgrade['intentSha256']}
            and done['config'] == {'path': '/etc/proofofwork-retention/ui-lifecycle.json', 'sha256': config_sha}
            and upgrade.get('priorConfigSha256') == pin['config']
            and upgrade.get('priorStateSha256') == pin['state']
            and done.get('priorConfig') == {'path': str(directory / 'prior-config.json'), 'sha256': pin['config']}
            and done.get('priorState') == {'path': str(directory / 'prior-state.json'), 'sha256': pin['state']}
            and done['state'] == {'path': config['statePath'], 'sha256': digest(encoded(reconstructed))}
            and done['stateRevision'] == template['revision'] <= state['revision']
            and done['index'] == prior_state['index'],
            'Publication-preserving upgrade edge differs')
    if state['revision'] == template['revision']:
        require(state == reconstructed, 'Publication-preserving initial state differs')
    if verify_seal:
        seal = _json(reader(upgrade['statusVerificationPath'], None))
        require(seal == {'schema': 'pow-ui-publication-upgrade-status-verified-v1', 'ok': True,
            'config': done['config'], 'state': done['state'],
            'upgradeReceipt': {'path': upgrade['completionPath'], 'sha256': digest(done_raw)},
            'preservedPublication': pin['live'], 'retentionComplete': False,
            'pair': proof['context']['pair']}, 'Publication-preserving status seal differs')
    return {'priorConfig': prior_config, 'priorConfigSha256': pin['config'],
            'priorState': prior_state, 'proof': proof}

PROPOSAL_SHA = '6fd05dc1e04e6fbcab293683c5a0d10d184ff0bd83039a66d7f2c7ec53161004'
INVENTORY_SHA = 'dcf09bd3ec9453230ece39ce67ccf9f39716388ad26bc609ad09d1fe5c308107'
RESTORE_SHA = 'd83a52bef8bb3bca179e970a41d2300a9b7e1f688e53ac27342e2a8273766278'
PAIR = {'current': '064b6991ae2a-20261114T020148Z',
        'previous': 'e2669bc1fd32-20261112T163804Z'}
BASE = '/var/backups/proofofwork-ui'
PATHS = (
    BASE + '/releases/proofofwork-ui-release-1042efea2aa1-20261112T074918Z.tgz',
    BASE + '/rollback-roots/proofofwork-www-pre-e2669bc1fd32-20261112T163804Z',
    BASE + '/releases/proofofwork-ui-release-c3969c39c2b2-20261101T051206Z.tgz',
    BASE + '/rollback-roots/proofofwork-www-pre-54088ca155bc-20261103T032112Z',
)
SHA = re.compile(r'[0-9a-f]{64}\Z')
MAX_RECORD = 256 * 1024

def require(condition, message):
    if not condition:
        raise ValueError(message)

def digest(raw):
    return hashlib.sha256(raw).hexdigest()

def encoded(value):
    return (json.dumps(value, sort_keys=True, separators=(',', ':')) + '\n').encode()

def hash_value(value):
    require(isinstance(value, str) and SHA.fullmatch(value), 'Invalid evidence digest')
    return value

def authenticate_proposal(proposal, inventory, restore):
    """Bind exact reviewed bytes, including restore limitations, not loose fields."""
    require(digest(proposal) == PROPOSAL_SHA, 'Proposal bytes differ')
    require(digest(inventory) == INVENTORY_SHA, 'Inventory bytes differ')
    require(digest(restore) == RESTORE_SHA, 'Restore receipt bytes differ')
    p, i, r = (json.loads(raw) for raw in (proposal, inventory, restore))
    require(p['status'] == 'PROPOSAL_ONLY_NOT_AUTHORIZED_FOR_EXECUTION', 'Wrong proposal')
    require(tuple(x['path'] for x in p['selected']) == PATHS, 'Removal scope differs')
    require(p['pair'] == i['pair'] == PAIR, 'Retained pair differs')
    require(p['inventorySha256'] == INVENTORY_SHA, 'Inventory binding differs')
    require(p['rehearsalReceipt']['sha256'] == RESTORE_SHA, 'Restore binding differs')
    require(p['allHistoricalEntriesHaveRetainedEquivalent']
            and i['allHistoricalEntriesHaveRetainedEquivalent']
            and p['historicalUnequalCount'] == 0, 'Historical evidence is not preserved')
    require(r['uiInventoryBeforeAfterEqual'] and r['staticReferencePass']
            and r['restoredEntries'] == 2839
            and r['scope'].startswith('isolated static archive restoration; NOT production'),
            'Static recovery evidence differs')
    return p

def validate_chain(records):
    """Pure fail-closed state machine; an intent without a result is unresolved."""
    require(isinstance(records, list) and records, 'Missing journal')
    previous = None
    state = 'new'
    index = 0
    approval = None
    for sequence, record in enumerate(records):
        require(set(record) == {'sequence', 'previousSha256', 'event', 'data'},
                'Unexpected journal fields')
        require(type(record['sequence']) is int and record['sequence'] == sequence
                and record['previousSha256'] == previous, 'Journal chain differs')
        event, data = record['event'], record['data']
        if state == 'new':
            require(event == 'prepared' and set(data) == {
                'proposalSha256', 'inventorySha256', 'restoreSha256', 'approvalSha256',
                'preflightSha256', 'pair'}, 'Missing exact preparation')
            require(data['proposalSha256'] == PROPOSAL_SHA
                    and data['inventorySha256'] == INVENTORY_SHA
                    and data['restoreSha256'] == RESTORE_SHA
                    and data['pair'] == PAIR, 'Preparation authority differs')
            approval = hash_value(data['approvalSha256'])
            hash_value(data['preflightSha256'])
            state = 'ready'
        elif state == 'ready' and index < len(PATHS):
            require(event == 'action-started' and set(data) == {
                'path', 'index', 'freshFenceSha256', 'frozenInventorySha256'}, 'Missing action intent')
            require(type(data['index']) is int and data['index'] == index
                    and data['path'] == PATHS[index], 'Action scope/order differs')
            hash_value(data['freshFenceSha256'])
            hash_value(data['frozenInventorySha256'])
            state = 'uncertain'
        elif state == 'uncertain':
            require(event == 'action-reconciled' and set(data) == {
                'path', 'index', 'absenceProofSha256', 'preservationProofSha256'},
                'Uncertain action must reconcile; never retry automatically')
            require(type(data['index']) is int and data['index'] == index
                    and data['path'] == PATHS[index], 'Reconciliation scope differs')
            hash_value(data['absenceProofSha256'])
            hash_value(data['preservationProofSha256'])
            index += 1
            state = 'ready'
        elif state == 'ready' and index == len(PATHS):
            require(event == 'completed' and set(data) == {
                'finalFenceSha256', 'retainedPairProofSha256', 'sidecarsProofSha256',
                'historicalEvidenceProofSha256', 'successorPolicyCodeSha256'},
                'Missing final retained/evidence verification')
            for value in data.values():
                hash_value(value)
            state = 'complete'
        else:
            raise ValueError('Journal already completed')
        previous = digest(encoded(record))
    return {'status': state, 'nextIndex': index, 'lastSha256': previous,
            'approvalSha256': approval}

class Journal:
    """Append-only evidence store under a caller-created private directory.

    No production policy changes or deletion are exposed. Each action intent is
    durable before the external adapter may act. After uncertain outcome only
    independently authenticated reconciliation may append the result.
    """
    def __init__(self, directory):
        self.path = Path(directory)
        info = self.path.lstat()
        require(self.path.resolve(strict=True) == self.path
                and stat.S_ISDIR(info.st_mode) and info.st_uid == os.geteuid()
                and not info.st_mode & 0o077, 'Unsafe journal directory')
        self.fd = os.open(self.path, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW)
        self.identity = (info.st_dev, info.st_ino, info.st_uid, info.st_gid, info.st_mode)
        try:
            self._fence()
            fcntl.flock(self.fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
            self._fence()
        except BaseException:
            os.close(self.fd)
            raise

    def _fence(self):
        require(self.fd is not None and self.path.resolve(strict=True) == self.path,
                'Journal path no longer canonical')
        for info in (self.path.lstat(), os.fstat(self.fd)):
            require((info.st_dev, info.st_ino, info.st_uid, info.st_gid, info.st_mode)
                    == self.identity, 'Journal directory identity changed')

    def close(self):
        if self.fd is not None:
            os.close(self.fd)
            self.fd = None

    def __enter__(self):
        return self

    def __exit__(self, *unused):
        self.close()

    def read(self):
        self._fence()
        names = sorted(os.listdir(self.fd))
        require(names == ['%04d.json' % i for i in range(len(names))],
                'Unknown/gapped journal entries')
        records = []
        for name in names:
            fd = os.open(name, os.O_RDONLY | os.O_NOFOLLOW | os.O_NOATIME, dir_fd=self.fd)
            try:
                info = os.fstat(fd)
                require(stat.S_ISREG(info.st_mode) and info.st_uid == os.geteuid()
                        and info.st_nlink == 1 and not info.st_mode & 0o077
                        and 0 < info.st_size <= MAX_RECORD, 'Unsafe journal record')
                with os.fdopen(os.dup(fd), 'rb') as stream:
                    raw = stream.read(MAX_RECORD + 1)
                require(len(raw) == info.st_size and os.fstat(fd) == info,
                        'Journal record changed')
            finally:
                os.close(fd)
            record = json.loads(raw)
            require(encoded(record) == raw, 'Noncanonical journal record')
            records.append(record)
        if records:
            validate_chain(records)
        self._fence()
        return records

    def append(self, event, data):
        prior = self.read()
        record = {'sequence': len(prior),
                  'previousSha256': digest(encoded(prior[-1])) if prior else None,
                  'event': event, 'data': data}
        validate_chain([*prior, record])
        raw = encoded(record)
        require(len(raw) <= MAX_RECORD, 'Oversized journal record')
        name = '%04d.json' % len(prior)
        self._fence()
        fd = os.open(name, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW,
                     0o600, dir_fd=self.fd)
        try:
            with os.fdopen(os.dup(fd), 'wb') as stream:
                stream.write(raw)
                stream.flush()
                os.fsync(stream.fileno())
        finally:
            os.close(fd)
        os.fsync(self.fd)
        self._fence()
        require(self.read() == [*prior, record], 'Durable journal verification failed')
        return digest(raw)

def verify_retired_payload_receipt(records, expected_head, expected_approval,
                                   verify_evidence):
    """Future policy adapter must pin head/approval in trusted successor config.

    verify_evidence must independently authenticate EVERY evidence hash against
    retained artifacts and fresh filesystem state. No default accepts hashes or
    absence. This function does not infer authorization from a proposal.
    """
    hash_value(expected_head)
    hash_value(expected_approval)
    result = validate_chain(records)
    require(result['status'] == 'complete' and result['lastSha256'] == expected_head
            and result['approvalSha256'] == expected_approval,
            'Untrusted/incomplete retirement receipt')
    require(callable(verify_evidence), 'Independent evidence verifier required')
    require(verify_evidence(records) is True, 'Retirement evidence verification failed')
    return {'model': 'intentionally-retired-payloads-retained-evidence-v1',
            'proposalSha256': PROPOSAL_SHA, 'receiptSha256': expected_head,
            'retiredPayloadPaths': list(PATHS), 'verifiedRetainedPair': PAIR.copy(),
            'recoveryVerification': 'isolated-static-only'}

# Successor reader contract. The production installer owns the config trust root.
# Configuration references this exact fixed terminal location, never an arbitrary
# URL/path supplied by application clients.
EVIDENCE_DIR = BASE + '/cleanup-evidence/older-backup-retirement-6fd05dc1e04e'
TERMINAL_PATH = EVIDENCE_DIR + '/completed.json'
SOURCE_INDEX = {'path': BASE + '/cleanup-evidence/audit30-policy-admission-index-ordinary-064b6991ae2a-20261114T020148Z.json',
                'sha256': '5a7b025d95cd55a2b40f2a69b0189b74d75484ff237bac327f920a6b2a231c54'}
PRIOR_CONFIG_SHA = '58660f364d39f2cd0a5b94e2cb8e33b496e7686e2473c622dc9ec6e268f42798'
TOKEN = object()

AMO_341_PROOF_SOURCE_SHA = '51b071171cf923d8d7b3c43a76748aaca31837af79a67a6ae805006d7548b942'


# Package states a normal walk may visit ahead of the pinned 343 recovery. The
# installer refuses in its read-only plan when a new package would not fit.
PACKAGE_CHAIN_LIMIT = 64
ORIGIN_DIRECT_LIMIT = 16


def amo_341_recovery_module():
    path = Path(__file__).with_name('amo_341_recovery.py')
    raw = globals().get('_BOUND_AMO_341_SOURCE')
    if raw is None:
        raw = read_bound(path, AMO_341_PROOF_SOURCE_SHA)
    require(isinstance(raw, bytes) and digest(raw) == AMO_341_PROOF_SOURCE_SHA,
            'AMO 341 recovery verifier source differs')
    module = ModuleType('amo_341_recovery')
    module.__file__ = str(path)
    module._BOUND_AMO_341_EXCHANGE_SOURCE = globals().get('_BOUND_AMO_341_EXCHANGE_SOURCE')
    exec(compile(raw, str(path), 'exec'), module.__dict__)
    return module


def source_config(config):
    """Authenticate the original retirement config without relabeling its policy."""
    binding = config.get('payloadRetirement')
    anchor = config.get('payloadRetirementSourceConfig')
    if anchor is None:
        require(binding is None or binding.get('policyCodeSha256') == config['package']['sha256'],
                'Retirement policy identity differs from original package')
        return None
    require(isinstance(binding, dict) and binding.get('mode') == 'complete'
            and isinstance(anchor, dict) and set(anchor) == {'path', 'sha256'}
            and anchor['path'] == EVIDENCE_DIR + '/successor-config.json',
            'Retirement source config anchor differs')
    original = _json(read_bound(anchor['path'], anchor['sha256']))
    require(original.get('payloadRetirement') == binding
            and original.get('payloadRetirementSourceConfig') is None
            and original['package']['sha256'] == binding['policyCodeSha256'],
            'Original retirement config authority differs')
    transition = _json(read_raw_bound(EVIDENCE_DIR + '/transition-completed.json'))
    require(transition.get('schema') == 'pow-exact-payload-retirement-state-transition-v1'
            and transition.get('successorConfigSha256') == anchor['sha256']
            and transition.get('terminalReceipt') == binding['receipt'],
            'Retirement source config transition differs')
    return anchor

def _json(raw):
    def pairs(items):
        out = {}
        for key, value in items:
            require(key not in out, 'Duplicate JSON key')
            out[key] = value
        return out
    return json.loads(raw, object_pairs_hook=pairs)

def read_raw_bound(path, limit=16*1024**2):
    """Canonical, root-owned non-writable evidence; stable descriptor and path."""
    p = Path(path)
    require(p.is_absolute() and p.resolve(strict=True) == p, 'Unsafe evidence path')
    for parent in (p.parent, *p.parents):
        s = parent.lstat()
        require(stat.S_ISDIR(s.st_mode) and s.st_uid == 0
                and not s.st_mode & 0o022, 'Unsafe evidence ancestor')
    before = p.lstat()
    require(stat.S_ISREG(before.st_mode) and before.st_uid == before.st_gid == 0
            and before.st_nlink == 1 and not before.st_mode & 0o022
            and 0 < before.st_size <= limit, 'Unsafe evidence metadata')
    fd = os.open(p, os.O_RDONLY | os.O_NOFOLLOW | os.O_NOATIME)
    try:
        require(os.fstat(fd) == before, 'Evidence changed on open')
        with os.fdopen(os.dup(fd), 'rb') as stream:
            raw = stream.read(limit + 1)
        require(os.fstat(fd) == before and p.lstat() == before
                and len(raw) == before.st_size, 'Evidence changed during read')
    finally:
        os.close(fd)
    return raw

def read_bound(path, expected, limit=16*1024**2):
    raw = read_raw_bound(path, limit)
    require(digest(raw) == hash_value(expected), 'Evidence bytes differ')
    return raw


# Exact original publication evidence for the one C failed-preparation repair.
# The publisher uses a root-private anchor under the root-owned sticky /var/tmp.
# No other path, digest, size, ancestor exception, or unbound read is admitted.
_REPAIR_PUBLICATION_ROOT = Path('/var/tmp/proofofwork-deploy')
_REPAIR_STICKY_PARENT = Path('/var/tmp')
_REPAIR_PUBLICATION_FILES = {
    '/var/tmp/proofofwork-deploy/recovery-publish-c22e585baa9d-20261116T013245Z-pay-c1/receipt.json':
        ('abea00973596077de663de98435abb222945eadaa5a8b10c40c9a03a2616baf2', 3239),
    '/var/tmp/proofofwork-deploy/recovery-plan-c22e585baa9d-20261116T013245Z-pay-c1.json':
        ('71e747d17b9f56d03f1a9e9b05305cf26053e41cf610ecba8f5b7bd1d3687d60', 50534),
    '/var/tmp/proofofwork-deploy/recovery-publish-9b202c66062b-20261204T223002Z-forward-1/receipt.json':
        ('2995b268232b2614e71af5bd1e61e9a93086b3b57345b2785313b67751e4349f', 3245),
    '/var/tmp/proofofwork-deploy/recovery-plan-9b202c66062b-20261204T223002Z-forward-1.json':
        ('d9f136c83a5bf255d87b939be2d76baf907cf026cd0df4c00c428530732a343a', 55702),
}

def read_repair_publication_bound(path, expected):
    p = Path(path)
    record = _REPAIR_PUBLICATION_FILES.get(str(p))
    require(record is not None and expected == record[0],
            'Unreviewed repair publication evidence')
    require(p.is_absolute() and p.resolve(strict=True) == p
            and _REPAIR_PUBLICATION_ROOT in p.parents,
            'Unsafe repair publication path')
    def ancestors():
        result = []
        for parent in p.parents:
            s = parent.lstat()
            require(stat.S_ISDIR(s.st_mode) and s.st_uid == s.st_gid == 0,
                    'Unsafe repair publication ancestor owner/type')
            mode = stat.S_IMODE(s.st_mode)
            if parent == _REPAIR_STICKY_PARENT:
                require(mode == 0o1777, 'Repair publication sticky ancestor differs')
            elif parent == _REPAIR_PUBLICATION_ROOT or _REPAIR_PUBLICATION_ROOT in parent.parents:
                require(mode == 0o700, 'Repair publication private ancestor differs')
            else:
                require(not s.st_mode & 0o022, 'Unsafe repair publication ancestor mode')
            result.append((str(parent), s.st_dev, s.st_ino, s.st_uid, s.st_gid, s.st_mode))
        return result
    original_ancestors = ancestors()
    before = p.lstat()
    require(stat.S_ISREG(before.st_mode) and before.st_uid == before.st_gid == 0
            and before.st_nlink == 1 and stat.S_IMODE(before.st_mode) == 0o600
            and before.st_size == record[1], 'Unsafe repair publication metadata')
    fd = os.open(p, os.O_RDONLY | os.O_NOFOLLOW | os.O_NOATIME)
    try:
        require(os.fstat(fd) == before, 'Repair publication changed on open')
        with os.fdopen(os.dup(fd), 'rb') as stream:
            raw = stream.read(record[1] + 1)
        require(os.fstat(fd) == before and p.lstat() == before
                and p.resolve(strict=True) == p
                and ancestors() == original_ancestors
                and len(raw) == record[1], 'Repair publication changed during read')
    finally:
        os.close(fd)
    require(digest(raw) == expected, 'Repair publication bytes differ')
    return raw

def require_verified_retirement(value):
    require(type(value) is VerifiedRetirement and value._token is TOKEN,
            'Authenticated retirement context required')
    return value

class VerifiedRetirement:
    """Authenticated terminal proof, not an optional-holds flag.

    Fresh protected pair verification is delegated to the already installed
    stock verifier. Historical admission parsing remains in the stock policy.
    """
    def __init__(self, token, binding, receipt, proposal, inventory, source,
                 layout, independent_snapshot_verifier):
        require(token is TOKEN, 'Retirement context cannot be constructed externally')
        self._token = token
        self._binding = _json(encoded(binding))
        self._receipt = _json(encoded(receipt))
        self._proposal = proposal
        self._inventory = inventory
        self._source = source
        self._layout = layout
        self._verify_pair = independent_snapshot_verifier
        self._authorized_pair = PAIR.copy()
        self._verified_pair = None

    @property
    def source_index(self):
        return SOURCE_INDEX.copy()

    @property
    def source_admissions(self):
        return _json(encoded(self._source['admissions']))

    @property
    def source_retirements(self):
        return _json(encoded(self._source.get('completedRetirements', [])))

    @property
    def source_pair(self):
        return PAIR.copy()

    def is_retired(self, path):
        return str(path) in PATHS

    def verify_lineage(self, index, admissions):
        require(index.get('admissions', [])[:len(self.source_admissions)]
                == self.source_admissions, 'Retirement source admission prefix changed')
        require(index.get('completedRetirements', [])[:len(self.source_retirements)]
                == self.source_retirements, 'Historical retirement prefix changed')
        require(len(admissions) == len(index['admissions'])
                and admissions[len(self.source_admissions)-1]['retainedPair'] == PAIR,
                'Retirement source pair changed')
        pair = PAIR.copy()
        for admission in admissions[len(self.source_admissions):]:
            next_pair = admission['retainedPair']
            require(next_pair['previous'] == pair['current']
                    and next_pair['current'] not in pair.values(),
                    'Retirement descendant lineage broken')
            pair = dict(next_pair)
        self._authorized_pair = pair
        self._verified_pair = None

    def _historical(self):
        verify_historical_equivalents(self._layout, self._inventory)

    def verify_payloads(self, layout):
        require(str(layout.live) == '/var/www'
                and str(layout.evidence) == BASE + '/cleanup-evidence',
                'Retirement layout differs')
        require(read_bound(TERMINAL_PATH, self._binding['receipt']['sha256'])
                == encoded(self._receipt), 'Terminal receipt representation changed')
        for path in PATHS:
            require(not os.path.lexists(path), 'Retired payload reappeared')
        for row in self._proposal['sidecarsKeep']:
            read_bound(row['path'], row['sha256'], 65536)
        self._historical()

    def verify_scope(self, layout, pair=None):
        self.verify_payloads(layout)
        require(callable(self._verify_pair), 'Stock pair verifier required')
        fresh = self._verify_pair(layout)
        if pair is not None:
            require(pair == fresh, 'Protected pair changed during verification')
        identities = {key: fresh[key]['fields']['release_id']
                      for key in ('current', 'previous')}
        require(identities == self._authorized_pair, 'Fresh pair lacks descendant admission')
        self._verified_pair = identities
        return self.proof

    @property
    def proof(self):
        return {'model': 'intentionally-retired-payloads-retained-evidence-v1',
                'proposalSha256': PROPOSAL_SHA,
                'receipt': dict(self._binding['receipt']),
                'receiptSha256': self._binding['receipt']['sha256'],
                'journalHeadSha256': self._receipt['journalHeadSha256'],
                'policyCodeSha256': self._binding['policyCodeSha256'],
                'retiredPayloadPaths': list(PATHS),
                'retirementRetainedPair': PAIR.copy(),
                'sourceIndex': SOURCE_INDEX.copy(),
                'recoveryVerification': 'isolated-static-only'}

    def verify_package_upgrades(self, state, config_sha, config, origin_sha, *, verify_current_seal=True):
        """Follow sealed config upgrades independently of later ordinary cycles."""
        return self._package_ancestry(state, config_sha, config, origin_sha, verify_current_seal)

    def verify_successor_capacity(self, state, config_sha, config):
        """Refuse before any switch when one more package state could not be verified."""
        anchor = source_config(config)
        measure = {'limit': ORIGIN_DIRECT_LIMIT, 'used': 1}
        if anchor is not None:
            self._package_ancestry(state, config_sha, config, anchor['sha256'], True, reserved=1, measure=measure)
        return dict(measure, remaining=measure['limit'] - measure['used'])

    def verify_failed_amo_341(self, state, config):
        """Read the fixed failed chain for prospective review; this never issues normal status."""
        recovery = amo_341_recovery_module()
        evidence = recovery.verify_failed_evidence(config, state, read_bound, os.path.lexists)
        self._package_ancestry(state, evidence['configSha256'], config, evidence['originConfigSha256'],
                               True, recovery)
        return dict(evidence, historicalWalkSha256=recovery.AUTHORITY['historySha256'],
                    visitedConfigurations=recovery.AUTHORITY['historicalStates'])

    def verify_prospective_amo_341(self, state, config):
        """Qualify the projected 343 chain before inode allocation, without live authority."""
        return self._recovery_candidate_state(state, config, False, 'prospective')

    def verify_prospective_343_child(self, state, config):
        """Pre-switch verification defers only the new 345 native status seal."""
        require(state['revision'] == 345 and state['lastUpgrade']['priorConfigSha256'] == RECOVERED_343['config']
                and state['lastUpgrade']['priorStateSha256'] == RECOVERED_343['state']
                and state['configSha256'] == digest(encoded(config)), 'Expected exact completed 343 successor')
        return self.verify_lifecycle_state(state, state['configSha256'], config=config, verify_current_seal=False)

    def _recovery_candidate_state(self, state, config, require_current_seal, mode):
        recovery = amo_341_recovery_module()
        require(mode in ('prospective', 'checking', 'provisional') and type(require_current_seal) is bool
                and state['revision'] == 343 and state['lastUpgrade'].get('priorConfigSha256') == recovery.AUTHORITY['configSha256']
                and state['lastUpgrade'].get('priorStateSha256') == recovery.AUTHORITY['stateSha256']
                and state['configSha256'] == digest(encoded(config)), 'Expected exact 343 recovery state')
        upgrade = state['lastUpgrade']
        intent = _json(read_bound(upgrade['intentPath'], upgrade['intentSha256']))
        require(intent['plan']['request'] == recovery.request()
                and config['payloadRetirementSourceConfig']['sha256'] == recovery.AUTHORITY['originConfigSha256']
                and state['configSha256'] != recovery.AUTHORITY['originConfigSha256'],
                'Unbound candidate recovery verification')
        return self._lifecycle_state(state, state['configSha256'], config, require_current_seal, mode)

    def _package_ancestry(self, state, config_sha, config, origin_sha, verify_current_seal,
                          historical=None, mode=None, reserved=0, measure=None):
        anchor = source_config(config)
        require(reserved in (0, 1) and (not reserved or historical is None and mode is None),
                'Unknown package chain reservation')
        require(anchor is not None and anchor['sha256'] == origin_sha,
                'Retirement package upgrade lacks original config anchor')
        seen = set()
        historical_rows = []
        authorized_child = False
        authorized_successor = False
        authorized_monthly = False
        authorized_boot = False
        # PACKAGE_CHAIN_LIMIT bounds the configs ahead of the pinned 343 recovery.
        # A walk that reaches the origin without it keeps the first bound of 16.
        direct = historical is None
        limit = PACKAGE_CHAIN_LIMIT - reserved if direct else historical.AUTHORITY['historicalStates']
        full = ('Retirement package upgrade chain has no room for another package' if reserved
                else 'Retirement package upgrade chain exceeds bound')
        lineage_origin = 0
        def repair_module():
            repair = globals().get('_BOUND_FAILED_PREPARE_REPAIR')
            if repair is None:
                repair_path = Path(__file__).with_name('failed_prepare_repair.py')
                spec = importlib.util.spec_from_file_location('retirement_failed_prepare_repair', repair_path)
                repair = importlib.util.module_from_spec(spec); spec.loader.exec_module(repair)
            return repair
        def repair_read(path, expected=None):
            raw = (read_repair_publication_bound(path, expected)
                   if str(path) in _REPAIR_PUBLICATION_FILES else
                   read_bound(path, expected) if expected is not None else read_raw_bound(path))
            return _json(raw), digest(raw)
        while len(seen) < limit:
            # position decides whether a seal is mandatory. depth is the place in
            # the pinned package lineage, which restarts below the second repair.
            position = len(seen)
            depth = position - lineage_origin
            require(config_sha not in seen and digest(encoded(config)) == config_sha
                    and config.get('payloadRetirement') == self._binding,
                    'Retirement package config chain differs')
            seen.add(config_sha)
            if historical is not None:
                historical_rows.append([config_sha, digest(encoded(state)), state['revision'], config['package']['sha256']])
            if config_sha == origin_sha:
                require(not direct or len(seen) <= ORIGIN_DIRECT_LIMIT - reserved, full)
                if measure is not None and direct:
                    measure.update(limit=ORIGIN_DIRECT_LIMIT, used=len(seen))
                if historical is not None:
                    historical.check_history(historical_rows)
                require(config.get('payloadRetirementSourceConfig') is None,
                        'Original retirement config acquired an upgrade marker')
                self.verify_lifecycle_state(state, config_sha, config=config)
                return
            require(source_config(config) == anchor,
                    'Retirement package chain changed original anchor')
            publication = verify_publication_upgrade_edge(state, config_sha, config,
                lambda path, expected: read_bound(path, expected) if expected is not None else read_raw_bound(path),
                verify_seal=bool(position) or verify_current_seal)
            if publication is not None:
                config, config_sha, state = publication['priorConfig'], publication['priorConfigSha256'], publication['priorState']
                continue
            if state.get('secondFailedPreparationRepair') is not None and not lineage_origin:
                edge = repair_module().verify_second_edge(state, config_sha, config, repair_read,
                                                          verify_seal=bool(position) or verify_current_seal)
                if edge is not None:
                    # The stranded predecessor is the completed package lineage head.
                    require(historical is None and mode is None, 'Second repair inside a recovery walk')
                    config, config_sha, state = edge['priorConfig'], edge['priorConfigSha256'], edge['priorState']
                    lineage_origin = len(seen)
                    continue
            if state.get('lastFailedPreparationRepair') is not None:
                edge = repair_module().verify_edge(state, config_sha, config, repair_read,
                                                   verify_seal=bool(position) or verify_current_seal)
                if edge is not None:
                    config, config_sha, state = edge['priorConfig'], edge['priorConfigSha256'], edge['priorState']
                    continue
            upgrade = state.get('lastUpgrade', {})
            directory = Path(BASE + '/cleanup-evidence') / ('ui-lifecycle-upgrade-' + config['package']['sha256'])
            require(upgrade.get('intentPath') == str(directory / 'intent.json')
                    and upgrade.get('completionPath') == str(directory / 'completed.json')
                    and upgrade.get('statusVerificationPath') == str(directory / 'verified.json')
                    and upgrade.get('preservedCompletedCycleId')
                    and upgrade.get('supersededCycleId') is None,
                    'Retirement package upgrade namespace or completion differs')
            intent = _json(read_bound(upgrade['intentPath'], upgrade['intentSha256']))
            done_raw = read_raw_bound(upgrade['completionPath']); done = _json(done_raw)
            prior_config_binding = {'path': str(directory / 'prior-config.json'),
                                    'sha256': upgrade['priorConfigSha256']}
            prior_state_binding = {'path': str(directory / 'prior-state.json'),
                                   'sha256': upgrade['priorStateSha256']}
            prior_config_raw = read_bound(prior_config_binding['path'], prior_config_binding['sha256'])
            prior_state_raw = read_bound(prior_state_binding['path'], prior_state_binding['sha256'])
            prior_config, prior_state = _json(prior_config_raw), _json(prior_state_raw)
            template = intent['stateTemplate']
            reconciled = dict(template, lastUpgrade=dict(template['lastUpgrade'],
                              intentSha256=upgrade['intentSha256']))
            expected = dict(prior_state, configSha256=config_sha, revision=prior_state['revision'] + 2,
                            status='complete', pending=None, activePhase=None,
                            completedContext=prior_state['completedContext'],
                            lastUpgrade=template['lastUpgrade'])
            proof = done.get('completionVerification', {})
            require(intent.get('schema') == 'pow-ui-retention-upgrade-intent-v1'
                    and intent.get('disposition') == 'completed-cycle-preserved'
                    and intent.get('freshPreparationRequired') is False
                    and intent['plan'].get('schema') == 'pow-ui-retention-upgrade-plan-v1'
                    and intent['plan'].get('scopeApprovalSha256') == config['scopeApprovalSha256']
                    and intent['plan']['request'].get('mode') == 'completed-cycle'
                    and intent['plan']['payload']['config'] == config
                    and intent['plan']['payload']['configSha256'] == config_sha
                    and intent['plan']['request']['configSha256'] == prior_config_binding['sha256']
                    and intent['plan']['request']['stateSha256'] == prior_state_binding['sha256']
                    and template == expected and reconciled['lastUpgrade'] == upgrade
                    and template['lastPayloadRetirement'] == state['lastPayloadRetirement']
                    and template['lastCompleted']['cycleId'] == upgrade['preservedCompletedCycleId']
                    and prior_state['status'] == 'complete' and prior_state.get('pending') is None
                    and prior_state.get('activePhase') is None
                    and prior_state['configSha256'] == prior_config_binding['sha256']
                    and intent['stateTemplateSha256'] == digest(encoded(template))
                    and done.get('schema') == 'pow-ui-retention-upgrade-completed-v1'
                    and done.get('ok') is True and done.get('retentionComplete') is True
                    and done.get('freshPreparationRequired') is False
                    and done.get('preservedCompletedCycleId') == upgrade['preservedCompletedCycleId']
                    and done.get('supersededCycleId') is None
                    and done['config'] == {'path': '/etc/proofofwork-retention/ui-lifecycle.json', 'sha256': config_sha}
                    and done['intent'] == {'path': upgrade['intentPath'], 'sha256': upgrade['intentSha256']}
                    and done['priorConfig'] == prior_config_binding and done['priorState'] == prior_state_binding
                    and done['state'] == {'path': config['statePath'], 'sha256': digest(encoded(reconciled))}
                    and done['stateRevision'] == template['revision'] <= state['revision']
                    and proof.get('fullCompletionVerified') is True
                    and proof.get('verifiedRetiredPayloads') == self.proof
                    and proof.get('index') == template['index']
                    and proof.get('context') == template['completedContext']
                    and proof.get('lastCompleted') == template['lastCompleted'],
                    'Retirement package upgrade edge is not authenticated')
            if state['revision'] == template['revision']:
                require(state == reconciled, 'Initial retirement package successor state differs')
            # The only unsealed ancestor is the pinned failed 341 at the start
            # of this authenticated repair's exact historical suffix.
            failed_341 = historical is not None and len(historical_rows) == 1
            if (position or verify_current_seal) and not failed_341:
                verified = _json(read_raw_bound(upgrade['statusVerificationPath']))
                require(verified == {'schema': 'pow-ui-retention-upgrade-status-verified-v1', 'ok': True,
                    'config': done['config'], 'state': done['state'],
                    'upgradeReceipt': {'path': upgrade['completionPath'], 'sha256': digest(done_raw)},
                    'preservedCompletedCycleId': upgrade['preservedCompletedCycleId'],
                    'contextSha256': digest(encoded(template['completedContext']))},
                    'Ancestor retirement package upgrade lacks exact status seal')
            is_recovery = 'amo341Recovery' in intent['plan']['request']
            if mode is not None and depth == 0:
                require(is_recovery, 'Recovery candidate lacks the exact repair request')
            if depth == 0 and not is_recovery and prior_config_binding['sha256'] == SEALED_349['config']:
                verify_349_child(intent['plan'], config, prior_config, prior_state, read_bound, os.path.lexists)
                require(encoded(proof.get('bootExecutionCompletion')) == encoded(BOOT_EXECUTION_COMPLETION_CLAIM)
                        and 'monthlyLogRotation' not in proof,
                        'Boot completion native claim differs')
                authorized_boot = True
            lineage_depth = depth - int(authorized_boot)
            if lineage_depth == 0 and not is_recovery and prior_config_binding['sha256'] == SEALED_347['config']:
                verify_347_child(intent['plan'], config, prior_config, prior_state, read_bound, os.path.lexists)
                authorized_monthly = True
            if lineage_depth == int(authorized_monthly) and not is_recovery and prior_config_binding['sha256'] == SEALED_345['config']:
                verify_345_child(intent['plan'], config, prior_config, prior_state, read_bound, os.path.lexists)
                authorized_successor = True
            if (lineage_depth == 0 or lineage_depth == 1 and authorized_successor or
                    lineage_depth == 2 and authorized_successor and authorized_monthly) and not is_recovery and prior_config_binding['sha256'] == RECOVERED_343['config']:
                verify_343_child(intent['plan'], config, prior_config, prior_state, read_bound)
                require(not os.path.lexists(directory / 'verification-failed.json'),
                        'Recovered 343 child has a failed native status')
                authorized_child = True
            if is_recovery:
                require(historical is None and (lineage_depth == 0 or authorized_child and
                        (lineage_depth == 1 or lineage_depth == 2 and authorized_successor or
                         lineage_depth == 3 and authorized_successor and authorized_monthly)),
                        'AMO recovery must be the direct package successor or its exact reviewed ancestor')
                historical = amo_341_recovery_module()
                historical.verify_edge(intent['plan'], config, prior_config, prior_state, read_bound, os.path.lexists)
                if position or mode != 'prospective':
                    def read_evidence(path, pin=None):
                        return read_bound(path, pin) if pin is not None else read_raw_bound(path)
                    historical.verify_exchange(config, done, read_evidence, checking=not position and mode == 'checking',
                                               provisional=not position and mode == 'provisional',
                                               require_current_seal=bool(position) or verify_current_seal, lexists=os.path.lexists)
                limit = position + 1 + historical.AUTHORITY['historicalStates']
                direct = False
                if measure is not None:
                    measure.update(limit=PACKAGE_CHAIN_LIMIT, used=position + 1)
            config, config_sha, state = prior_config, prior_config_binding['sha256'], prior_state
        raise ValueError(full)

    def verify_lifecycle_state(self, state, config_sha, *, config=None, verify_current_seal=True):
        """Authenticate the append-only transition; never rewrite old upgrade proof."""
        return self._lifecycle_state(state, config_sha, config, verify_current_seal, None)

    def _lifecycle_state(self, state, config_sha, config, verify_current_seal, mode):
        binding = state.get('lastPayloadRetirement')
        expected_path = EVIDENCE_DIR + '/transition-completed.json'
        require(isinstance(binding, dict) and set(binding) == {'path', 'sha256'}
                and binding['path'] == expected_path, 'Missing lifecycle retirement transition')
        transition = _json(read_bound(expected_path, binding['sha256']))
        require(set(transition) == {'schema', 'priorState', 'priorConfig',
            'successorConfigSha256', 'terminalReceipt', 'successorIndex',
            'statePatch', 'preservedLastUpgrade'},
            'Lifecycle retirement transition fields differ')
        origin_sha = transition['successorConfigSha256']
        if origin_sha != config_sha:
            require(config is not None, 'Retirement config changed without authenticated package chain')
            if mode is None:
                self.verify_package_upgrades(state, config_sha, config, origin_sha, verify_current_seal=verify_current_seal)
            else:
                self._package_ancestry(state, config_sha, config, origin_sha, verify_current_seal, mode=mode)
        require(transition['schema'] == 'pow-exact-payload-retirement-state-transition-v1'
                and transition['terminalReceipt'] == self._binding['receipt'],
                'Lifecycle retirement transition authority differs')
        require(transition['priorState'] == {
            'path': EVIDENCE_DIR + '/prior-state.json',
            'sha256': self._proposal['stateSha256']}
            and transition['priorConfig'] == {
            'path': EVIDENCE_DIR + '/prior-config.json', 'sha256': PRIOR_CONFIG_SHA},
            'Prior lifecycle evidence differs')
        prior = _json(read_bound(transition['priorState']['path'],
                                 transition['priorState']['sha256']))
        read_bound(transition['priorConfig']['path'], PRIOR_CONFIG_SHA)
        patch = transition['statePatch']
        require(set(patch) == {'configSha256', 'index', 'revision',
            'lastUpgrade', 'completedContext'}, 'Expanded lifecycle state patch')
        require(patch['configSha256'] == origin_sha and patch['lastUpgrade'] == {}
                and patch['index'] == transition['successorIndex']
                and type(patch['revision']) is int and patch['revision'] == prior['revision'] + 2
                and patch['completedContext'] == prior['completedContext']
                and transition['preservedLastUpgrade'] == prior.get('lastUpgrade', {}),
                'Lifecycle state patch changed historical authority')
        target = patch['index']
        require(set(target) == {'path', 'sha256'} and target['path'] ==
            BASE + '/cleanup-evidence/audit30-policy-admission-index-payload-retirement-6fd05dc1e04e.json',
            'Initial successor index path differs')
        initial_index = _json(read_bound(target['path'], target['sha256']))
        require(initial_index.get('payloadRetirement') == self.proof
                and initial_index['admissions'] == self.source_admissions
                and initial_index.get('completedRetirements', []) == self.source_retirements,
                'Initial successor index changed historical admissions')
        expected = dict(prior, **patch, lastPayloadRetirement=dict(binding))
        if state.get('revision') == patch['revision']:
            require(state == expected, 'Initial successor state differs from exact patch')
        else:
            require(type(state.get('revision')) is int and state['revision'] > patch['revision']
                    and state.get('lastPayloadRetirement') == binding,
                    'Lifecycle state regressed or lost transition')
            # Existing runtime validation authenticates later intents/upgrades and
            # state evolution; policy_scope authenticates every descendant index.
            current_index = state.get('index')
            require(isinstance(current_index, dict)
                    and Path(current_index.get('path', '')).parent == Path(BASE + '/cleanup-evidence'),
                    'Descendant lifecycle index outside authority')
            raw = _json(read_bound(current_index['path'], current_index['sha256']))
            require(raw.get('payloadRetirement') == self.proof
                    and raw.get('admissions', [])[:len(self.source_admissions)]
                    == self.source_admissions
                    and raw.get('completedRetirements', [])[:len(self.source_retirements)]
                    == self.source_retirements, 'Descendant lifecycle lineage lost')
        return {'transition': transition, 'binding': dict(binding), 'state': expected,
                'configSha256': origin_sha}

    @property
    def verified_current_pair(self):
        require(self._verified_pair is not None, 'Fresh retirement scope not verified')
        return dict(self._verified_pair)

def load_verified_retirement(binding, layout, independent_snapshot_verifier):
    if binding is None:
        return None
    require(isinstance(binding, dict) and binding.get('mode') == 'complete',
            'Retirement pending/incomplete; publication blocked')
    require(set(binding) == {'mode', 'proposalSha256', 'receipt', 'priorConfigSha256',
                             'sourceIndex', 'policyCodeSha256'},
            'Retirement binding fields differ')
    require(binding['proposalSha256'] == PROPOSAL_SHA
            and binding['priorConfigSha256'] == PRIOR_CONFIG_SHA
            and binding['sourceIndex'] == SOURCE_INDEX
            and set(binding['receipt']) == {'path', 'sha256'}
            and binding['receipt']['path'] == TERMINAL_PATH,
            'Retirement authority differs')
    hash_value(binding['policyCodeSha256'])
    receipt_raw = read_bound(TERMINAL_PATH, binding['receipt']['sha256'])
    receipt = _json(receipt_raw)
    require(encoded(receipt) == receipt_raw, 'Noncanonical terminal receipt')
    require(set(receipt) == {'schema', 'proposalSha256', 'inventorySha256', 'restoreSha256',
        'approvalSha256', 'journal', 'journalHeadSha256', 'retiredPayloadPaths',
        'retirementRetainedPair', 'sourceIndex', 'preservedSidecars',
        'preservedHistoricalEvidenceSha256', 'priorConfigSha256', 'policyCodeSha256'},
        'Terminal receipt fields differ')
    require(receipt['schema'] == 'pow-exact-payload-retirement-completed-v1'
            and receipt['proposalSha256'] == PROPOSAL_SHA
            and receipt['inventorySha256'] == INVENTORY_SHA
            and receipt['restoreSha256'] == RESTORE_SHA
            and receipt['retiredPayloadPaths'] == list(PATHS)
            and receipt['retirementRetainedPair'] == PAIR
            and receipt['sourceIndex'] == SOURCE_INDEX
            and receipt['priorConfigSha256'] == PRIOR_CONFIG_SHA
            and receipt['policyCodeSha256'] == binding['policyCodeSha256'],
            'Terminal receipt scope differs')
    authenticate_owner_approval(read_bound(EVIDENCE_DIR + '/owner-approval.json',
                                          receipt['approvalSha256']), receipt['approvalSha256'])
    journal = receipt['journal']
    state = validate_chain(journal)
    require(state['status'] == 'complete'
            and state['lastSha256'] == receipt['journalHeadSha256']
            and state['approvalSha256'] == receipt['approvalSha256'],
            'Terminal journal incomplete/untrusted')
    final = journal[-1]['data']
    require(final['successorPolicyCodeSha256'] == binding['policyCodeSha256'],
            'Installed successor code binding differs')
    for key, name in (('finalFenceSha256', 'final-fence.json'),
                      ('retainedPairProofSha256', 'retained-pair-proof.json'),
                      ('sidecarsProofSha256', 'sidecars-proof.json'),
                      ('historicalEvidenceProofSha256', 'historical-evidence-proof.json')):
        read_bound(EVIDENCE_DIR + '/' + name, final[key])
    retained_proof = _json(read_bound(EVIDENCE_DIR + '/retained-pair-proof.json',
                                      final['retainedPairProofSha256']))
    for key, name, digest_key in (
            ('fullProtectedPairEvidence', 'initial-protected-pair.json', 'fullProtectedPairSha256'),
            ('fullArchiveProofsEvidence', 'initial-archive-proofs.json', 'fullArchiveProofsSha256')):
        witness = retained_proof[key]
        require(witness == {'path': EVIDENCE_DIR + '/' + name,
                            'sha256': retained_proof[digest_key]},
                'Protected metadata witness binding differs')
        read_bound(witness['path'], witness['sha256'])
    require(receipt['preservedHistoricalEvidenceSha256']
            == final['historicalEvidenceProofSha256'], 'Historical evidence binding differs')
    p = read_bound(EVIDENCE_DIR + '/proposal.json', PROPOSAL_SHA)
    i = read_bound(EVIDENCE_DIR + '/inventory.json', INVENTORY_SHA)
    r = read_bound(EVIDENCE_DIR + '/static-restore.json', RESTORE_SHA)
    proposal = authenticate_proposal(p, i, r)
    for record in journal:
        data = record['data']
        if record['event'] == 'prepared':
            read_bound(EVIDENCE_DIR + '/guard-initial-0.json', data['preflightSha256'])
        elif record['event'] == 'action-started':
            index = data['index']
            guard = _json(read_bound(EVIDENCE_DIR + '/guard-admit-%d.json' % index,
                                     data['freshFenceSha256']))
            require(guard['proposalSha256'] == PROPOSAL_SHA
                    and guard['approvalSha256'] == receipt['approvalSha256']
                    and guard['retainedPair'] == PAIR and guard['actionIndex'] == index
                    and guard['phase'] == 'admit', 'Action guard scope differs')
            read_bound(EVIDENCE_DIR + '/action-%d-inventory.json' % index,
                       data['frozenInventorySha256'])
        elif record['event'] == 'action-reconciled':
            index = data['index']
            candidates = [EVIDENCE_DIR + '/action-%d-%s.json' % (index, suffix)
                          for suffix in ('absence', 'reconciled-absence')]
            matches = []
            for candidate in candidates:
                try:
                    raw = read_raw_bound(candidate, 65536)
                except FileNotFoundError:
                    continue
                if digest(raw) == data['absenceProofSha256']:
                    matches.append(_json(raw))
            require(len(matches) == 1, 'Missing/ambiguous action reconciliation evidence')
            evidence = matches[0]
            require(evidence['path'] == PATHS[index] and evidence['index'] == index
                    and evidence['absent'] is True
                    and evidence['guardSha256'] == data['preservationProofSha256'],
                    'Action reconciliation scope differs')
            phase = 'reconcile' if 'reconciliation' in evidence else 'after'
            read_bound(EVIDENCE_DIR + '/guard-%s-%d.json' % (phase, index),
                       data['preservationProofSha256'])
            read_bound(EVIDENCE_DIR + '/action-%d-removal.jsonl' % index,
                       evidence['perEntryJournalSha256'])
    sidecars = [{'path': x['path'], 'sha256': x['sha256']}
                for x in proposal['sidecarsKeep']]
    require(receipt['preservedSidecars'] == sidecars, 'Sidecars scope differs')
    source = _json(read_bound(SOURCE_INDEX['path'], SOURCE_INDEX['sha256']))
    return VerifiedRetirement(TOKEN, binding, receipt, proposal, _json(i),
                              source, layout, independent_snapshot_verifier)

def verify_historical_equivalents(layout, inventory):
    by_source = {r['path']: r for tree in inventory['inventories']
                 for r in tree['records']}
    for proof in inventory['historicalEquivalentCopies']:
        require(proof['equal'] is True, 'Historical copy not qualified')
        source = proof['source']
        roots = [p for p in PATHS if '/rollback-roots/' in p
                 and source.startswith(p + '/')]
        require(len(roots) == 1, 'Historical source outside exact roots')
        relative = Path(source).relative_to(roots[0])
        target = Path(layout.live) / relative
        require(target.resolve(strict=True) == target, 'Historical alias changed')
        row = by_source[source]
        s = target.lstat()
        require(stat.S_IMODE(s.st_mode) == row['mode']
                and s.st_uid == row['uid'] and s.st_gid == row['gid'],
                'Historical equivalent metadata changed')
        if row['type'] == 'file':
            require(stat.S_ISREG(s.st_mode) and s.st_size == row['size'],
                    'Historical equivalent type/size changed')
            fd = os.open(target, os.O_RDONLY | os.O_NOFOLLOW | os.O_NOATIME)
            try:
                require(os.fstat(fd) == s, 'Historical equivalent replaced')
                h = hashlib.sha256()
                while True:
                    data = os.read(fd, 1024**2)
                    if not data:
                        break
                    h.update(data)
                require(h.hexdigest() == row['sha256']
                        and os.fstat(fd) == s and target.lstat() == s,
                        'Historical equivalent content changed')
            finally:
                os.close(fd)
        else:
            require(row['type'] == 'dir' and stat.S_ISDIR(s.st_mode),
                    'Unsupported historical equivalent object')


def authenticate_owner_approval(raw, expected_sha):
    require(digest(raw) == hash_value(expected_sha), 'Owner approval hash differs')
    approval = _json(raw)
    require(set(approval) == {'schema', 'proposalSha256', 'retiredPayloadPaths',
        'retainedPair', 'permanent', 'sourceMessageId', 'approvedAtUtc'},
        'Owner approval fields differ')
    require(approval['schema'] == 'pow-owner-exact-payload-retirement-approval-v1'
            and approval['proposalSha256'] == PROPOSAL_SHA
            and approval['retiredPayloadPaths'] == list(PATHS)
            and approval['retainedPair'] == PAIR and approval['permanent'] is True
            and isinstance(approval['sourceMessageId'], str) and approval['sourceMessageId']
            and isinstance(approval['approvedAtUtc'], str) and approval['approvedAtUtc'],
            'Owner approval scope differs')
    return approval
