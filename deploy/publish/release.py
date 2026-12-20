#!/usr/bin/env python3
"""Exact UI frontend release preparation and launch, including Publish and Search.

Subcommands do exactly the named phase. Plans and local logs are creation-only.
Transport/publish retain the installed capacity gates and all rollback roots.
"""
import argparse
import ast
import base64
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import re
import shlex
import stat
import subprocess
import sys
import tarfile
import types
import zlib
from pathlib import PurePosixPath

ROOT = Path(__file__).resolve().parent
REPO = ROOT.parents[1]
UI_HOST = False
# Both compact uploads run a full locked lifecycle status (up to 2400s, the
# bound in ui-retention/lifecycle.py) and two capacity checks (60s each)
# before writing at most 64 KiB.
CONTROL_UPLOAD_TIMEOUT_SECONDS = 2700
# The locked preflight also walks the prior graph, fingerprints retained roots,
# and runs provenance and capacity checks (180s each): the same 900s beyond
# one status read that it had when a read was bounded at 600s.
PREFLIGHT_TIMEOUT_SECONDS = 3300
SSH = ['ssh', '-i', '/home/sixer/.ssh/proofofwork_me_ed25519',
       '-o', 'BatchMode=yes', '-o', 'IdentitiesOnly=yes', '-o', 'StrictHostKeyChecking=yes',
       '-o', 'ConnectTimeout=10', 'root@77.42.91.106']
AMO_DIRECT_BASE_COMMIT = 'ace27010a8e44886c0c22cf9fe5c98509d28f1bb'
HEX40 = re.compile('[0-9a-f]{40}')
HEX64 = re.compile('[0-9a-f]{64}')
RELEASE = re.compile('[0-9a-f]{12}-[0-9]{8}T[0-9]{6}Z')
SURFACES = 'activity boost browser code computer desktop dns growth id inception infinity jobs landing marketplace nft publish search token wallet work'.split()
PAGES_SURFACES = [*SURFACES, 'pages']
PERMISSION_SURFACES = [*PAGES_SURFACES, 'permission']
PAY_SURFACES = [*PERMISSION_SURFACES, 'pay']
LIQUIDITY_SURFACES = [*PAY_SURFACES, 'liquidity']
DEPLOYMENT_ONLY_PATHS = frozenset({
    'deploy/proofofwork-ui-release-stage.py',
    'deploy/proofofwork-ui-release-provenance.sh',
    'deploy/proofofwork-ui-release-publish.sh',
    'deploy/publish/release.py', 'deploy/publish/remote_transport.py',
    'deploy/publish/transport_preserve.py', 'deploy/publish/publish.py',
    'deploy/publish/check-ui-release.test.py', 'deploy/publish/phase_capacity.py',
    'scripts/check-ui-stage-dedup.py',
    'scripts/check-ui-preserved-paths.py',
    'OP_RETURN_INFRASTRUCTURE.md', 'repository-hygiene.json',
})


def artifact_tooling_binding(commit, tree):
    """A later tooling commit may reuse artifacts only for this exact repair scope."""
    head = subprocess.check_output(['git', '-C', str(REPO), 'rev-parse', 'HEAD'], text=True).strip()
    head_tree = subprocess.check_output(['git', '-C', str(REPO), 'rev-parse', 'HEAD^{tree}'], text=True).strip()
    artifact_tree = subprocess.check_output(['git', '-C', str(REPO), 'rev-parse', commit + '^{tree}'], text=True).strip()
    assert artifact_tree == tree, 'Artifact tree differs from its commit'
    subprocess.check_output(['git', '-C', str(REPO), 'merge-base', '--is-ancestor', commit, head])
    changed = subprocess.check_output(['git', '-C', str(REPO), 'diff', '--name-only', '--no-renames',
                                       commit, head, '--'], text=True).splitlines()
    assert set(changed) <= DEPLOYMENT_ONLY_PATHS, 'Artifact reuse includes changes outside deployment-only repair'
    assert not subprocess.check_output(['git', '-C', str(REPO), 'status', '--porcelain', '--untracked-files=all'])
    return {'toolingCommit': head, 'toolingTree': head_tree, 'deploymentOnlyChanges': changed}


def bundle_payload_fingerprint(path, release, surfaces=SURFACES, inventory=None):
    """Independently bind extracted bytes/modes to the already SHA-pinned local tar."""
    prefix = 'proofofwork-ui-surfaces-' + release
    rows, seen, total = [], set(), 0
    with tarfile.open(path, 'r:gz') as archive:
        for member in archive:
            name = member.name.rstrip('/')
            relative = PurePosixPath(name)
            assert name and name == relative.as_posix() and not relative.is_absolute()
            assert relative.parts[0] == prefix and '..' not in relative.parts and '\\' not in name
            assert all(ord(c) >= 32 and ord(c) != 127 for c in name)
            assert name not in seen and not member.issparse() and member.size >= 0
            assert member.isdir() or member.isfile()
            assert not member.mode & 0o7022 and member.size <= 96*1024**2
            seen.add(name); total += member.size
            assert len(seen) <= 30000 and total <= 512*1024**2
            digest_value = None
            if member.isfile():
                with archive.extractfile(member) as source:
                    digest_value = hashlib.file_digest(source, 'sha256').hexdigest()
            else:
                assert member.size == 0
            rel = relative.relative_to(prefix).as_posix()
            rows.append([rel, 'directory' if member.isdir() else 'file', member.mode,
                         0, 0, member.size if member.isfile() else 0, digest_value])
    by_path = {row[0]: row for row in rows}
    assert by_path.get('.', [None, None])[1] == 'directory'
    assert by_path.get('surfaces', [None, None])[1] == 'directory'
    assert {row[0].split('/')[1] for row in rows if row[0].startswith('surfaces/')} == set(surfaces)
    assert all(row[0] in ('.', 'surfaces') or row[0].startswith('surfaces/') for row in rows)
    for row in rows:
        if row[0] != '.':
            assert by_path[PurePosixPath(row[0]).parent.as_posix()][1] == 'directory'
    rows.sort(key=lambda row: (row[0] != '.', PurePosixPath(row[0]).parts))
    raw = json.dumps(rows, separators=(',', ':')).encode()
    if inventory is not None:
        compressed = zlib.compress(raw, 9)
        if len(compressed) > 65536 or len(raw) > 4*1024**2:
            raise ValueError('Candidate inventory exceeds bounded release metadata transport')
        inventory.extend(compressed)
    return {'sha256': hashlib.sha256(raw).hexdigest(),
            'entries': len(rows), 'regularBytes': sum(row[5] for row in rows)}


def surface_resume_binding(args, current):
    original, original_sha, _ = load_plan(args.resume_plan)
    assert original.get('releaseFormat', 'proofofwork-ui-release-v3') == current.get('releaseFormat', 'proofofwork-ui-release-v3')
    evidence = json.loads(Path(args.resume_evidence).read_bytes())
    inventory = json.loads(Path(args.resume_inventory).read_bytes())
    assert original['publicationAttempt'] != current['publicationAttempt'], 'Resume requires a fresh attempt'
    for key in ('releaseId', 'commit', 'tree', 'source', 'surfaces', 'oldLiveManifestSha256', 'oldFullRootTreeSha256', 'retainedRoots'):
        assert original[key] == current[key], 'Resume changes the received artifact binding'
    failed_root = '/var/tmp/proofofwork-deploy/recovery-transport-' + current['releaseId'] + '-surfaces-stage'
    assert evidence['evidence'] == failed_root
    receipt = inventory['surfaceReceiverReceipt']
    assert receipt['status'] == 'verified' and receipt['kind'] == 'surfaces'
    assert receipt['releaseId'] == current['releaseId']
    assert receipt['archiveSha256'] == current['surfaces']['sha256']
    assert receipt['compressedBytes'] == current['surfaces']['compressedBytes']
    assert receipt['entries'] == current['surfacesPayloadFingerprint']['entries']
    assert receipt['logicalBytes'] == current['surfacesPayloadFingerprint']['regularBytes']
    assert inventory['stageExists'] is False and inventory['sourceExists'] is False
    records = evidence['records']
    assert records['intent.json']['value']['planSha256'] == original_sha
    failure = records['stage-check-scratch.json']['value']
    assert failure.startswith('UI deployment scratch review required ')
    refusal = json.loads(failure[len('UI deployment scratch review required '):])
    assert refusal['maximumBytes'] == 5*1024**3 and refusal['cleanupApproved'] is False
    assert refusal['phase'] == 'recovery-stage'
    assert 'stager.log' not in records and 'receipt.json' not in records
    pins = {name: {'sha256': records[name]['sha256'], 'bytes': records[name]['bytes']}
            for name in ('intent.json', 'receive-admission.log', 'receiver.log',
                         'stage-model.json', 'stage-check-scratch.json')}
    for pin in pins.values(): assert HEX64.fullmatch(pin['sha256']) and 0 < pin['bytes'] <= 65536
    assert HEX64.fullmatch(inventory['receiverReceiptSha256'])
    return {'failedPlanPath': remote_plan(original), 'failedPlanSha256': original_sha,
            'failedEvidence': failed_root, 'failedRecords': pins,
            'receiverReceiptPath': '/var/tmp/proofofwork-deploy/audit5-stream-surfaces-' + current['releaseId'] + '.json',
            'receiverReceiptSha256': inventory['receiverReceiptSha256']}

def preserved_stage_binding(args, current):
    """Resume only the exact preserved-input full-copy scratch refusal."""
    original, original_sha, _ = load_plan(args.preserved_plan)
    assert original.get('releaseFormat', 'proofofwork-ui-release-v3') == current.get('releaseFormat', 'proofofwork-ui-release-v3')
    evidence = json.loads(Path(args.preserved_evidence).read_bytes())
    incoming = json.loads(Path(args.preserved_incoming_receipt).read_bytes())
    inventory = json.loads(Path(args.preserved_inventory).read_bytes())
    assert original['publicationAttempt'] != current['publicationAttempt'], 'Preserved stage requires a fresh attempt'
    assert original['inputStorage'] == 'release-evidence-v1'
    assert 'preservedStageResume' not in original
    initial = 'resumeSurfaces' not in original
    if initial: assert original['publicationAttempt'] == 'initial'
    else: assert original['resumeSurfaces']
    failed_phase = 'surfaces-stage' if initial else 'surfaces-stage-resume'
    for key in ('releaseId', 'commit', 'tree', 'source', 'surfaces', 'surfacesPayloadFingerprint',
                'preservedSurfacesRoot', 'preservedSourceCheckout', 'oldLiveManifestSha256', 'oldFullRootTreeSha256', 'retainedRoots'):
        assert original[key] == current[key], 'Preserved stage changes the artifact binding'
    failed_root = '/var/tmp/proofofwork-deploy/recovery-transport-' + current['releaseId'] + '-' + failed_phase + '-' + original['publicationAttempt']
    assert evidence['evidence'] == failed_root
    assert evidence['stageExists'] is False and evidence['sourceExists'] is False and evidence['privateStages'] == []
    assert evidence['preservedInputExists'] is True
    assert inventory['stageExists'] is False and inventory['sourceExists'] is False and inventory['privateStages'] == []
    assert inventory['allLiveAndRetainedRootsUnchanged'] is True
    assert inventory['live']['manifestSha256'] == current['oldLiveManifestSha256']
    assert inventory['live']['treeSha256'] == current['oldFullRootTreeSha256']
    assert inventory['retained'] == current['retainedRoots']
    names = {'intent.json', 'input-evidence-check.json', 'stage-model.json', 'stage-check-scratch.json', 'stage-check.json', 'stager.log'}
    if initial: names |= {'receive-admission.log', 'receiver.log'}
    records = evidence['records']; assert set(records) == names
    assert records['intent.json']['value']['planSha256'] == original_sha
    assert records['intent.json']['value']['phase'] == failed_phase
    refusal_raw = records['stager.log']['value']; prefix = 'UI deployment scratch review required '
    assert refusal_raw.startswith(prefix)
    refusal = json.loads(refusal_raw[len(prefix):])
    assert refusal['phase'] == 'stage-private-root' and refusal['path'] == '/var/tmp/proofofwork-deploy'
    assert refusal['maximumBytes'] == 5*1024**3 and refusal['cleanupApproved'] is False
    assert refusal['allocatedBytes'] + refusal['additionalBytes'] > refusal['maximumBytes']
    assert records['stage-check-scratch.json']['value']['status'] == 'sufficient'
    assert records['stage-check.json']['value']['status'] == 'sufficient'
    assert records['stage-model.json']['value']['inputStabilityVerified'] is True
    pins = {name: {'sha256': records[name]['sha256'], 'bytes': records[name]['bytes']} for name in names}
    for name, pin in pins.items():
        assert HEX64.fullmatch(pin['sha256']) and 0 < pin['bytes'] <= 65536
        raw = records[name]['value'].encode() if isinstance(records[name]['value'], str) else None
        if raw is not None: assert hashlib.sha256(raw).hexdigest() == pin['sha256'] and len(raw) == pin['bytes']
    receipt_path = '/var/backups/proofofwork-ui/transport-evidence/' + current['releaseId'] + '/incoming-receipt.json'
    assert incoming['path'] == receipt_path and HEX64.fullmatch(incoming['sha256']) and 0 < incoming['bytes'] <= 65536
    value = incoming['value']
    assert value['format'] == 'proof-of-work-ui-incoming-evidence-v1'
    assert value['releaseId'] == current['releaseId'] and value['commit'] == current['commit'] and value['tree'] == current['tree']
    assert value['planSha256'] == original_sha and value['payloadFingerprint'] == current['surfacesPayloadFingerprint']
    assert value['preservedPath'] == str(Path(current['preservedSurfacesRoot']).parent)
    assert value['movePreservedInodes'] is True and value['historicalDeletion'] is False
    receiver_binding = {}
    if initial:
        receiver = inventory['surfaceReceiverReceipt']
        assert receiver == records['receiver.log']['value'] == value['receiverReceipt']
        assert receiver['status'] == 'verified' and receiver['kind'] == 'surfaces'
        assert receiver['releaseId'] == current['releaseId']
        assert receiver['archiveSha256'] == current['surfaces']['sha256']
        assert receiver['compressedBytes'] == current['surfaces']['compressedBytes']
        assert receiver['entries'] == current['surfacesPayloadFingerprint']['entries']
        assert receiver['logicalBytes'] == current['surfacesPayloadFingerprint']['regularBytes']
        assert receiver['extractedRoot'] == '/var/tmp/proofofwork-deploy/proofofwork-ui-surfaces-' + current['releaseId']
        assert HEX64.fullmatch(inventory['receiverReceiptSha256'])
        receiver_binding = {
            'receiverReceiptPath': '/var/tmp/proofofwork-deploy/audit5-stream-surfaces-' + current['releaseId'] + '.json',
            'receiverReceiptSha256': inventory['receiverReceiptSha256']}
    return {'failedPlanPath': remote_plan(original), 'failedPlanSha256': original_sha,
            'failedEvidence': failed_root, 'failedRecords': pins, **receiver_binding,
            'incomingReceiptPath': receipt_path, 'incomingReceiptSha256': incoming['sha256'],
            'incomingReceiptBytes': incoming['bytes'], 'fullCopyRefusal': refusal,
            'candidateStorage': 'release-evidence-v1',
            'privateCandidateParent': '/var/backups/proofofwork-ui/transport-evidence/' + current['releaseId'] +
                '/.proofofwork-ui-stage-' + current['releaseId'] + '.' + current['publicationAttempt']}

def outer_capacity_refusal(records, plan):
    """Recognize only a sufficient scratch guard followed by root-space refusal."""
    model = records['stage-model.json']; scratch = records['stage-check-scratch.json']
    assert model['inputStabilityVerified'] is True
    assert model['installedStagerSha256'] == plan['installedStagerSha256']
    closed = model['modeledManagedArchive']
    assert closed['model'] == 'closed-managed-archive-tar-gzip-v1' and closed['hardDereference'] is True
    assert closed['archiveUpperBoundBytes'] == model['modeledManagedArchiveUpperBoundBytes']
    assert 0 < closed['archiveUpperBoundBytes'] <= plan['stageArchiveUpperBoundBytes']
    assert len(closed['managedSurfaces']) == len(set(closed['managedSurfaces'])) == 22
    assert set(closed['managedSurfaces']) == set(plan['managedSurfaces'])
    assert scratch['status'] == 'sufficient' and scratch['phase'] == 'recovery-stage'
    assert scratch['path'] == '/var/tmp/proofofwork-deploy' and scratch['cleanupApproved'] is False
    assert scratch['maximumBytes'] == 5*1024**3
    assert scratch['additionalBytes'] == model['peakAdditionalBytes'] + 32*1024**2
    assert scratch['allocatedBytes'] + scratch['additionalBytes'] <= scratch['maximumBytes']
    prefix = 'UI capacity refused '; raw = records['stage-check.json']
    assert isinstance(raw, str) and raw.startswith(prefix)
    refusal = json.loads(raw[len(prefix):])
    assert set(refusal) == {'availableBytes', 'availableInodes', 'path', 'phase', 'requiredBytes', 'requiredInodes'}
    assert all(type(refusal[key]) is int and refusal[key] >= 0 for key in
               ('availableBytes', 'availableInodes', 'requiredBytes', 'requiredInodes'))
    assert refusal['path'] == '/' and refusal['phase'] == 'recovery-stage'
    assert refusal['availableBytes'] < refusal['requiredBytes']
    assert refusal['availableInodes'] >= refusal['requiredInodes'] == 10128
    assert refusal['requiredBytes'] == 10*1024**3 + 64*1024**2 + scratch['additionalBytes'] + closed['archiveUpperBoundBytes']
    return refusal


def preserved_capacity_binding(args, current):
    """Bind one seven-record initial outer-filesystem refusal; no general retry."""
    original, original_sha, _ = load_plan(args.capacity_plan)
    evidence = json.loads(Path(args.capacity_evidence).read_bytes())
    incoming = json.loads(Path(args.capacity_incoming_receipt).read_bytes())
    inventory = json.loads(Path(args.capacity_inventory).read_bytes())
    assert original['publicationAttempt'] == 'initial' and original['publicationAttempt'] != current['publicationAttempt']
    assert re.fullmatch('[a-z0-9][a-z0-9-]{0,30}', current['publicationAttempt']), 'Invalid fresh capacity attempt'
    assert original['releaseFormat'] == current['releaseFormat'] == 'proofofwork-ui-release-v5'
    assert original['inputStorage'] == current['inputStorage'] == 'release-evidence-v1'
    assert not any(key in original for key in ('resumeSurfaces', 'preservedStageResume', 'preservedCapacityResume'))
    for key in ('releaseId', 'commit', 'tree', 'source', 'surfaces', 'surfacesPayloadFingerprint',
                'preservedSurfacesRoot', 'preservedSourceCheckout', 'oldLiveManifestSha256', 'oldFullRootTreeSha256',
                'retainedRoots', 'managedSurfaces', 'admissions', 'sourceAllocatedBytes', 'stageArchiveUpperBoundBytes',
                'publicationHelpers', 'helperSha256', 'installedStagerSha256', 'phaseCapacity'):
        assert original[key] == current[key], 'Capacity resume changes an artifact or native gate binding: ' + key
    release = current['releaseId']
    failed_root = '/var/tmp/proofofwork-deploy/recovery-transport-' + release + '-surfaces-stage-initial'
    assert evidence['evidence'] == failed_root
    assert evidence['stageExists'] is False and evidence['sourceExists'] is False and evidence['privateStages'] == []
    assert evidence['preservedInputExists'] is True
    for key in ('stageExists', 'sourceExists', 'scratchPayloadExists', 'archiveExists', 'checksumExists', 'provenanceExists'):
        assert inventory[key] is False
    assert inventory['privateStages'] == [] and inventory['allLiveAndRetainedRootsUnchanged'] is True
    assert inventory['live']['manifestSha256'] == current['oldLiveManifestSha256']
    assert inventory['live']['treeSha256'] == current['oldFullRootTreeSha256'] and inventory['retained'] == current['retainedRoots']
    assert inventory['preservedInputFingerprint'] == current['surfacesPayloadFingerprint']
    assert set(inventory['freshNamespaces']) == {'transportEvidence', 'sourceEvidence', 'publishEvidence', 'transportUnit', 'sourceUnit', 'publishUnit'}
    assert all(value is True for value in inventory['freshNamespaces'].values())
    unit = evidence['failedUnit']; assert inventory['failedUnit'] == unit
    assert set(unit) == {'name', 'LoadState', 'ActiveState', 'SubState', 'MainPID', 'InvocationID', 'Result'}
    assert unit['name'] == 'proofofwork-recovery-ui-transport-' + release + '-surfaces-stage-initial.service'
    assert unit['LoadState'] == 'loaded' and unit['ActiveState'] == unit['SubState'] == 'failed'
    assert unit['MainPID'] == '0' and unit['Result'] == 'exit-code' and re.fullmatch('[0-9a-f]{32}', unit['InvocationID'])
    names = {'intent.json', 'receive-admission.log', 'receiver.log', 'input-evidence-check.json',
             'stage-model.json', 'stage-check-scratch.json', 'stage-check.json'}
    records = evidence['records']; assert set(records) == names
    values = {}
    for name, record in records.items():
        assert record['path'] == failed_root + '/' + name
        values[name] = capacity_record_value(record)
    intent = values['intent.json']
    assert intent['planSha256'] == original_sha and intent['phase'] == 'surfaces-stage'
    assert intent['releaseId'] == release and intent['commit'] == current['commit'] and intent['tree'] == current['tree']
    assert intent['historicalDeletion'] is False and intent['retentionDeferred'] is True
    refusal = outer_capacity_refusal(values, original)
    pins = {name: {'sha256': records[name]['sha256'], 'bytes': records[name]['bytes']} for name in names}
    for pin in pins.values(): assert HEX64.fullmatch(pin['sha256']) and 0 < pin['bytes'] <= 65536
    receiver_record = inventory['receiverReceipt']
    assert receiver_record['path'] == '/var/tmp/proofofwork-deploy/audit5-stream-surfaces-' + release + '.json'
    receiver = capacity_record_value(receiver_record)
    assert receiver == inventory['surfaceReceiverReceipt'] == values['receiver.log']
    assert receiver['status'] == 'verified' and receiver['kind'] == 'surfaces' and receiver['releaseId'] == release
    assert receiver['archiveSha256'] == current['surfaces']['sha256'] and receiver['compressedBytes'] == current['surfaces']['compressedBytes']
    assert receiver['entries'] == current['surfacesPayloadFingerprint']['entries'] and receiver['logicalBytes'] == current['surfacesPayloadFingerprint']['regularBytes']
    assert receiver['extractedRoot'] == '/var/tmp/proofofwork-deploy/proofofwork-ui-surfaces-' + release
    assert receiver_record['sha256'] == inventory['receiverReceiptSha256']
    receipt_path = '/var/backups/proofofwork-ui/transport-evidence/' + release + '/incoming-receipt.json'
    assert incoming['path'] == receipt_path and HEX64.fullmatch(incoming['sha256']) and 0 < incoming['bytes'] <= 65536
    value = capacity_record_value(incoming)
    assert value['format'] == 'proof-of-work-ui-incoming-evidence-v1'
    assert value['releaseId'] == release and value['commit'] == current['commit'] and value['tree'] == current['tree']
    assert value['planSha256'] == original_sha and value['payloadFingerprint'] == current['surfacesPayloadFingerprint']
    assert value['preservedPath'] == str(Path(current['preservedSurfacesRoot']).parent)
    assert value['movePreservedInodes'] is True and value['historicalDeletion'] is False and value['receiverReceipt'] == receiver
    return {'failedPlanPath': remote_plan(original), 'failedPlanSha256': original_sha,
            'failedEvidence': failed_root, 'failedRecords': pins, 'failedUnit': unit,
            'receiverReceiptPath': '/var/tmp/proofofwork-deploy/audit5-stream-surfaces-' + release + '.json',
            'receiverReceiptSha256': inventory['receiverReceiptSha256'],
            'incomingReceiptPath': receipt_path, 'incomingReceiptSha256': incoming['sha256'],
            'incomingReceiptBytes': incoming['bytes'], 'filesystemRefusal': refusal}


def capacity_record_value(record):
    """Bind exported decoded metadata to its exact bounded native record bytes."""
    assert HEX64.fullmatch(record['sha256']) and type(record['bytes']) is int and 0 < record['bytes'] <= 65536
    assert isinstance(record['base64'], str) and len(record['base64']) <= 87384
    raw = base64.b64decode(record['base64'], validate=True)
    assert len(raw) == record['bytes'] and hashlib.sha256(raw).hexdigest() == record['sha256']
    try: value = json.loads(raw)
    except json.JSONDecodeError: value = raw.decode('utf-8')
    assert value == record['value']
    return value

def digest(path):
    with Path(path).open('rb') as source:
        return hashlib.file_digest(source, 'sha256').hexdigest()

def create(path, raw):
    path = Path(path)
    if not path.is_absolute() or path.resolve() != path or not str(path).startswith('/tmp/'):
        raise ValueError('Local release evidence must use a canonical /tmp path')
    with path.open('xb') as output:
        output.write(raw); output.flush(); os.fsync(output.fileno())

def remote(argv, *, data=None, stdin=None, stdout=None, timeout=1200):
    command = argv if UI_HOST else SSH + [shlex.join(argv)]
    return subprocess.run(command, input=data, stdin=stdin,
                          stdout=stdout, stderr=subprocess.STDOUT,
                          timeout=timeout, check=True)

def load_plan(path):
    path = Path(path).resolve(strict=True)
    raw = path.read_bytes()
    if len(raw) > 65536: raise ValueError('Plan exceeds 64 KiB')
    p = json.loads(raw)
    assert p['schema'] == 'proof-of-work-audit29-ui-transport-plan-v1'
    assert RELEASE.fullmatch(p['releaseId']) and HEX40.fullmatch(p['commit']) and HEX40.fullmatch(p['tree'])
    assert p['releaseId'].startswith(p['commit'][:12] + '-')
    assert re.fullmatch('[a-z0-9][a-z0-9-]{0,30}', p['publicationAttempt'])
    release_format = p.get('releaseFormat', 'proofofwork-ui-release-v3')
    assert release_format in ('proofofwork-ui-release-v3', 'proofofwork-ui-release-v4', 'proofofwork-ui-release-v5', 'proofofwork-ui-release-v6', 'proofofwork-ui-release-v7')
    if release_format in ('proofofwork-ui-release-v4', 'proofofwork-ui-release-v5', 'proofofwork-ui-release-v6', 'proofofwork-ui-release-v7') or 'managedSurfaces' in p:
        surfaces = LIQUIDITY_SURFACES if release_format == 'proofofwork-ui-release-v7' else PAY_SURFACES if release_format == 'proofofwork-ui-release-v6' else PERMISSION_SURFACES if release_format == 'proofofwork-ui-release-v5' else PAGES_SURFACES if release_format == 'proofofwork-ui-release-v4' else SURFACES
        assert set(p['managedSurfaces']) == set(surfaces) and len(p['managedSurfaces']) == len(surfaces)
    return p, hashlib.sha256(raw).hexdigest(), raw

def closed_input(build, *, private_staging=False):
    """Build a bounded, metadata-only proof from the actual pinned surface archive."""
    surfaces = (LIQUIDITY_SURFACES if build.get('releaseFormat') == 'proofofwork-ui-release-v7' else
                PAY_SURFACES if build.get('releaseFormat') == 'proofofwork-ui-release-v6' else PERMISSION_SURFACES)
    if (build.get('releaseFormat') not in ('proofofwork-ui-release-v5', 'proofofwork-ui-release-v6', 'proofofwork-ui-release-v7') or
            sorted(build['surfaces']) != sorted(surfaces) or
            not RELEASE.fullmatch(build['releaseId']) or not HEX40.fullmatch(build['commit']) or
            not HEX40.fullmatch(build['tree']) or not build['releaseId'].startswith(build['commit'][:12]+'-')):
        raise ValueError('Closed archive input requires an exact full V5, V6 or V7 build')
    proof = {}
    for key, path in {'publisher': 'deploy/proofofwork-ui-release-publish.sh',
                      'provenance': 'deploy/proofofwork-ui-release-provenance.sh',
                      'stager': 'deploy/proofofwork-ui-release-stage.py'}.items():
        raw = subprocess.check_output(['git', '-C', str(REPO), 'show', build['commit'] + ':' + path])
        if key != 'stager' and b'pow-ui-stream-archive-verification-v1' not in raw:
            raise ValueError('Release commit lacks paired streaming archive verification')
        proof[key] = hashlib.sha256(raw).hexdigest()
    bundle = build['bundles']['surfaces']; path = Path(bundle['path'])
    if path.is_symlink() or not path.is_file() or digest(path) != bundle['sha256'] or path.stat().st_size != bundle['bytes']:
        raise ValueError('Candidate surface archive differs from build receipt')
    packed = bytearray()
    value = bundle_payload_fingerprint(path, build['releaseId'], surfaces, packed)
    compact = {}
    if private_staging:
        helper = subprocess.check_output(['git', '-C', str(REPO), 'show', build['commit'] + ':deploy/publish/input_compaction.py'])
        compact['inputCompactorSha256'] = hashlib.sha256(helper).hexdigest()
    return {'model': 'proof-ui-closed-input-v1', **compact, 'releaseId': build['releaseId'], 'commit': build['commit'],
            'tree': build['tree'], 'surfacesSha256': bundle['sha256'], 'payloadFingerprint': value,
            'inventorySha256': hashlib.sha256(packed).hexdigest(), 'helperHashes': proof,
            'phaseSourceSha256': hashlib.sha256(subprocess.check_output(
                ['git', '-C', str(REPO), 'show', build['commit'] + ':deploy/publish/phase_capacity.py'])).hexdigest()}, bytes(packed)


def bind_direct_request(request, build, receipt_sha, approval, attempt):
    if (not HEX64.fullmatch(approval) or not re.fullmatch('[a-z0-9][a-z0-9-]{0,30}', attempt)
            or 'inputCompactorSha256' not in request or build['releaseFormat'] != 'proofofwork-ui-release-v6'
            or build['commit'] == AMO_DIRECT_BASE_COMMIT):
        raise ValueError('Direct construction requires a pinned private AMO successor and attempt')
    subprocess.run(['git', '-C', str(REPO), 'merge-base', '--is-ancestor', AMO_DIRECT_BASE_COMMIT, build['commit']], check=True)
    request['amoDirectStage'] = True
    request['amoDirectScope'] = {'approvalSha256': approval, 'attempt': attempt,
                                 'sourceSha256': build['bundles']['source']['sha256'],
                                 'buildReceiptSha256': receipt_sha}


def direct_request_plan(request, lifecycle, helpers):
    scope = request['amoDirectScope']
    return {'amoDirectStage': {'model': 'amo-direct-stage-v1', 'approvalSha256': scope['approvalSha256']},
            'releaseFormat': 'proofofwork-ui-release-v6', 'inputStorage': 'deploy-scratch-v1',
            'releaseId': request['releaseId'], 'publicationAttempt': scope['attempt'],
            'commit': request['commit'], 'tree': request['tree'], 'buildReceiptSha256': scope['buildReceiptSha256'],
            'source': {'sha256': scope['sourceSha256']}, 'surfaces': {'sha256': request['surfacesSha256']},
            'closedArchive': {'request': request}, 'retentionLifecycle': lifecycle, 'publicationHelpers': helpers}


def prepare_closed_input(args):
    raw = Path(args.build_receipt).read_bytes()
    build = json.loads(raw)
    request, packed = closed_input(build, private_staging=getattr(args, 'private_staging', False))
    approval = getattr(args, 'amo_direct_approval_sha256', None)
    if approval is not None:
        bind_direct_request(request, build, hashlib.sha256(raw).hexdigest(), approval, args.attempt)
    create(args.output + '.zlib', packed)
    create(args.output, (json.dumps(request, indent=2) + '\n').encode())
    print(json.dumps({'request': args.output, 'inventorySha256': request['inventorySha256'], 'inventoryBytes': len(packed)}))


def admission_source(expected=None):
    path = ROOT / 'publication_admission.py'
    if path.resolve(strict=True) != path or path.is_symlink() or path.stat().st_size > 16384:
        raise ValueError('Invalid reviewed publication admission file')
    source = path.read_bytes()
    reviewed = subprocess.check_output(['git', '-C', str(REPO), 'show',
                                        'HEAD:deploy/publish/publication_admission.py'],
                                       env={**os.environ, 'GIT_NO_LAZY_FETCH':'1', 'GIT_OPTIONAL_LOCKS':'0'})
    if source != reviewed or (expected is not None and hashlib.sha256(source).hexdigest() != expected):
        raise ValueError('Publication admission source differs from its reviewed commit or plan')
    return source


def admission_tools(source):
    namespace = {}
    exec(compile(source, 'publication_admission.py', 'exec'), namespace)
    return namespace


# Included only for an explicitly selected post-build approval. The ordinary
# publication guard supplies pinned_file and holds the existing deployment lock.
DIRECT_METADATA_GATE = """
def verify_direct_metadata(plan):
    import types
    import sys
    location = '/usr/local/sbin/proofofwork-ui-release-stage'
    code = pinned_file(location, plan['publicationHelpers']['stager']['sha256'], 1024**2)
    module = types.ModuleType('_bound_direct_stage')
    module.__file__ = location
    sys.modules[module.__name__] = module
    exec(compile(code, location, 'exec'), module.__dict__)
    grant = module.verify_active(plan['amoDirectStage'])
    module.require_direct_approval(grant, module.direct_plan_fields(plan))
    return grant
"""


def direct_metadata_guard(plan):
    context = {key: plan[key] for key in ('releaseId', 'commit', 'tree', 'publicationAttempt', 'amoDirectStage',
                                          'buildReceiptSha256', 'source', 'surfaces', 'inputStorage', 'releaseFormat')}
    context['closedArchive'] = {'request': plan['closedArchive']['request']}
    context['retentionLifecycle'] = {k: plan['retentionLifecycle'][k] for k in ('config', 'state', 'pair')}
    context['publicationHelpers'] = {k: plan['publicationHelpers'][k] for k in ('publisher', 'stager')}
    return DIRECT_METADATA_GATE + '\nDIRECT_METADATA_PLAN=' + repr(context) + '\n'


def preflight(args):
    closed = getattr(args, 'closed_request', None)
    existing = getattr(args, 'existing_inventory', False)
    if existing and not closed:
        raise ValueError('Existing inventory requires an exact closed input request')
    request = json.loads(Path(closed).read_bytes()) if closed else {}
    if 'inputCompactorSha256' in request:
        lifecycle = lifecycle_module().status(require_complete=True, prospective_release=request['releaseId'])
        forecast = lifecycle['privateStageRetention']
        if not admission_tools(admission_source())['reviewed_forecast'](forecast):
            raise ValueError('Private staging would retire previously admitted data before completing the publication: ' +
                             json.dumps(forecast['wouldRetire']))
    else:
        lifecycle = lifecycle_module().status(require_complete=True)
    private = 'inputCompactorSha256' in request
    guard = admission_source()
    direct_gate = ''
    if ('amoDirectStage' in request) != ('amoDirectScope' in request):
        raise ValueError('Incomplete AMO direct-stage request')
    if 'amoDirectStage' in request:
        if not private or request['amoDirectStage'] is not True:
            raise ValueError('Direct construction requires a private closed request')
        prospective = direct_request_plan(request, lifecycle['binding'], {
            key: {'sha256': request['helperHashes'][key]} for key in ('stager', 'publisher')})
        direct_gate = direct_metadata_guard(prospective)
    # Refuse an ordinary request even before the small inventory upload.
    hold = admission_tools(guard)['require_obligation'](lifecycle, private, request.get('releaseId'))
    gate = [lifecycle['binding'], request.get('releaseId'), private, forecast if private else None]
    script = (ROOT / 'preflight.py').read_bytes(); ast.parse(script)
    sequence = (ROOT / 'sequence_capacity.py').read_bytes(); ast.parse(sequence)
    script = ('import base64\nSEQUENCE_SOURCE=base64.b64decode(' +
              repr(base64.b64encode(sequence).decode()) + ')\n').encode() + script
    script = guard + ('\nPREFLIGHT_GATE=' + repr(gate) + '\n' + direct_gate).encode() + script
    if closed:
        if not RELEASE.fullmatch(request['releaseId']) or not HEX64.fullmatch(request['inventorySha256']):
            raise ValueError('Invalid closed input request identity')
        if not HEX40.fullmatch(request['commit']) or not request['releaseId'].startswith(request['commit'][:12]+'-'):
            raise ValueError('Invalid closed preflight commit')
        for name in ('phase_capacity.py', 'sequence_capacity.py', 'preflight.py', 'publication_admission.py'):
            reviewed = subprocess.check_output(['git','-C',str(REPO),'show',request['commit']+':deploy/publish/'+name])
            if reviewed != (ROOT/name).read_bytes():
                raise ValueError('Closed preflight source differs from the release commit: '+name)
        packed = Path(str(closed) + '.zlib').read_bytes()
        if not 0 < len(packed) <= 65536 or hashlib.sha256(packed).hexdigest() != request['inventorySha256']:
            raise ValueError('Closed input request does not match inventory')
        target = '/var/tmp/proofofwork-deploy/recovery-control-' + request['releaseId'] + '-inventory-' + request['inventorySha256'] + '.zlib'
        remote(['/usr/bin/python3', '-I', '-B', '-c', guard.decode() + '\n' + direct_gate + (EXISTING_INVENTORY if existing else UPLOAD), request['inventorySha256'], target, json.dumps(gate)], data=packed,
               timeout=CONTROL_UPLOAD_TIMEOUT_SECONDS)
        phase = (ROOT / 'phase_capacity.py').read_bytes()
        script = ('import base64\nPHASE_SOURCE=base64.b64decode(' + repr(base64.b64encode(phase).decode()) +
                  ')\nCLOSED_REQUEST=' + repr(request) + '\n').encode() + script
    result = remote(['/usr/bin/python3', '-I', '-B', '-'], data=script,
                    stdout=subprocess.PIPE, timeout=PREFLIGHT_TIMEOUT_SECONDS)
    p = json.loads(result.stdout)
    assert all(item['exitCode'] == 0 for item in p['checks'])
    assert p['retentionDeferred'] is True
    assert lifecycle['pair']['current'] == p['activeManifest']['release_id']
    if (p['verifiedPreservedFallback'] != hold or p['retentionIndex'] != lifecycle['index']
            or p.get('verifiedPreFallbackIndex') != lifecycle.get('verifiedPreFallbackIndex')
            or p.get('verifiedPreservedRelease1042') != lifecycle.get('verifiedPreservedRelease1042')
            or any(p.get(key) != lifecycle.get(key)
                   for key in admission_tools(guard)['RETIREMENT_FIELDS'])):
        raise ValueError('Verified retention obligation changed during preflight')
    p['retentionLifecycle'] = lifecycle['binding']
    if 'inputCompactorSha256' in request:
        p['privateStageRetention'] = forecast
    create(args.output, (json.dumps(p, indent=2)+'\n').encode())
    print(json.dumps({'status': 'preflight-recorded', 'output': args.output,
                      'sha256': digest(args.output), 'activeManifest': p['activeManifest'],
                      'rollbackRoots': len(p['retained'])}))


def lifecycle_module():
    path = ROOT.parent/'ui-retention/lifecycle.py'
    spec = importlib.util.spec_from_file_location('ui_lifecycle', path)
    module = importlib.util.module_from_spec(spec); spec.loader.exec_module(module)
    module.UI_HOST = UI_HOST
    return module

def committed_wrapper_sources():
    """Bind local orchestration bytes to the exact release source tree."""
    names = ('build.py', 'release.py', 'preflight.py', 'remote_transport.py', 'transport_preserve.py',
             'publish.py', 'collect_verify.py', 'https_smoke.py', 'phase_capacity.py', 'sequence_capacity.py',
             'publication_admission.py')
    result = {}
    for name in names:
        path = ROOT / name
        assert path.is_file() and not path.is_symlink() and path.resolve() == path
        code = path.read_bytes()
        ast.parse(code)
        expected = subprocess.check_output(['git', '-C', str(REPO), 'show',
                                            'HEAD:deploy/publish/' + name])
        assert code == expected, 'Release wrapper differs from committed source: ' + name
        result[name] = hashlib.sha256(code).hexdigest()
    return result


def make_plan(args):
    input_storage = getattr(args, 'input_storage', 'release-evidence-v1')
    assert input_storage in ('release-evidence-v1', 'deploy-scratch-v1'), 'Unknown release input storage'
    build_raw = Path(args.build_receipt).read_bytes()
    b = json.loads(build_raw)
    p = json.loads(Path(args.preflight).read_bytes())
    request = p.get('closedArchive', {}).get('request', {})
    if (('amoDirectStage' in request) != ('amoDirectScope' in request)
            or ('amoDirectStage' in request) != ('amoDirectApproval' in p)):
        raise ValueError('Incomplete direct-stage preflight or unexpected installation proof')
    if 'verifiedPreservedFallback' not in p:
        raise ValueError('A fresh preflight with verified preservation evidence is required')
    admission = admission_tools(admission_source())
    observation = {**p, 'binding': p['retentionLifecycle'], 'index': p.get('retentionIndex')}
    private = 'inputCompactorSha256' in request
    admission['require_obligation'](observation, private, b.get('releaseId'))
    if ('privateStageRetention' in p) != private:
        raise ValueError('Private preflight requires its exact retention forecast')
    if 'privateStageRetention' in p:
        admission['check_observation'](observation, True, p['privateStageRetention'],
                                       release=b.get('releaseId'), compare=True)
    release_format = b.get('releaseFormat', 'proofofwork-ui-release-v3')
    assert release_format in ('proofofwork-ui-release-v3', 'proofofwork-ui-release-v4', 'proofofwork-ui-release-v5', 'proofofwork-ui-release-v6', 'proofofwork-ui-release-v7')
    surfaces = LIQUIDITY_SURFACES if release_format == 'proofofwork-ui-release-v7' else PAY_SURFACES if release_format == 'proofofwork-ui-release-v6' else PERMISSION_SURFACES if release_format == 'proofofwork-ui-release-v5' else PAGES_SURFACES if release_format == 'proofofwork-ui-release-v4' else SURFACES
    if release_format in ('proofofwork-ui-release-v4', 'proofofwork-ui-release-v5', 'proofofwork-ui-release-v6', 'proofofwork-ui-release-v7') or 'surfaces' in b:
        assert set(b['surfaces']) == set(surfaces) and len(b['surfaces']) == len(surfaces)
    assert HEX40.fullmatch(b['commit']) and HEX40.fullmatch(b['tree']) and RELEASE.fullmatch(b['releaseId'])
    assert b['releaseId'].startswith(b['commit'][:12] + '-') and p['retentionDeferred'] is True
    assert all(item['exitCode'] == 0 for item in p['checks'])
    tooling_binding = artifact_tooling_binding(b['commit'], b['tree'])
    wrapper_sources = committed_wrapper_sources()
    retention_sources = {}
    for name in lifecycle_module().LOCAL_SOURCES:
        raw = (REPO/name).read_bytes()
        assert raw == subprocess.check_output(['git', '-C', str(REPO), 'show', 'HEAD:'+name]), 'Retention source is uncommitted: '+name
        retention_sources[name] = hashlib.sha256(raw).hexdigest()
    assert 0 < b['sourceAllocatedBytes'] <= 1024**3
    assert len(p['retained']) <= 16
    pub = ROOT / 'publish.py'; ast.parse(pub.read_bytes())
    c = {'schema': 'proof-of-work-audit29-ui-transport-plan-v1', 'releaseId': b['releaseId'],
         'releaseFormat': release_format, 'managedSurfaces': list(surfaces),
         'commit': b['commit'], 'tree': b['tree'], 'sourceAllocatedBytes': b['sourceAllocatedBytes'],
         'admissions': {}, 'helperSha256': {k: p['helpers'][k]['sha256'] for k in
             ['controller', 'receiver', 'stage-shell', 'phase-capacity', 'capacity', 'retained']},
         'oldLiveManifestSha256': p['live']['manifestSha256'],
         'oldFullRootTreeSha256': p['live']['treeSha256'],
         'installedStagerSha256': p['helpers']['stager']['sha256'], 'stageInodes': 10000,
         'retainedRoots': p['retained'], 'controllerUsage': 'reviewed installed admit-ui only',
         'publicationHelpers': {k: p['helpers'][k] for k in ['retained', 'capacity', 'publisher', 'stager', 'provenance']},
         'publicationWrapperSha256': digest(pub), 'publicationAttempt': args.attempt,
         'transportHelper': p['helpers']['transport'],
         'localBundles': {k: v['path'] for k, v in b['bundles'].items()},
         'wrapperSourceSha256': wrapper_sources,
         'preflightSha256': digest(args.preflight), 'buildReceiptSha256': digest(args.build_receipt),
         'preservingTransportSha256': digest(ROOT / 'remote_transport.py'),
         'httpsSmokeSha256': digest(ROOT / 'https_smoke.py'),
         'phaseCapacity': {'sha256': digest(ROOT / 'phase_capacity.py'),
                           'source': (ROOT / 'phase_capacity.py').read_text()},
         'retentionDeferred': True, 'frontendOnly': True,
         'retentionLifecycle': p['retentionLifecycle'],
         **{key: p[key] for key in admission['RETIREMENT_FIELDS'] if key in p},
         'retentionLocalSources': retention_sources,
         **tooling_binding,
         'inputStorage': input_storage,
         'preservedSourceCheckout': '/var/backups/proofofwork-ui/transport-evidence/' + b['releaseId'] + '/proofofwork-ui-source-' + b['releaseId'],
         'preservedSurfacesRoot': '/var/backups/proofofwork-ui/transport-evidence/' + b['releaseId'] + '/proofofwork-ui-surfaces-' + b['releaseId'] + '/surfaces'}
    if input_storage == 'deploy-scratch-v1':
        c['preservedSourceCheckout'] = '/var/tmp/proofofwork-deploy/proofofwork-ui-source-' + b['releaseId']
        c['preservedSurfacesRoot'] = '/var/tmp/proofofwork-deploy/proofofwork-ui-surfaces-' + b['releaseId'] + '/surfaces'
    logical = {}; entries = {}
    for kind, record in b['bundles'].items():
        assert kind in ('source', 'surfaces')
        path = Path(record['path']); assert path.is_file() and not path.is_symlink()
        assert path.stat().st_size == record['bytes'] and digest(path) == record['sha256']
        with tarfile.open(path, 'r:gz') as archive: members = archive.getmembers()
        logical[kind] = sum(v.size for v in members); entries[kind] = len(members)
        rounded = sum((v.size+4095)//4096*4096 if v.isfile() else 4096 for v in members)
        if kind == 'surfaces':
            assert all(v.isdir() or v.isfile() for v in members)
            expected = 'proofofwork-ui-surfaces-' + b['releaseId'] + '/surfaces/'
            roots = {v.name[len(expected):].split('/')[0] for v in members if v.name.startswith(expected)}
            assert roots == set(surfaces)
        c[kind] = {'compressedBytes': record['bytes'], 'sha256': record['sha256']}
        if kind == 'surfaces':
            c['surfacesPayloadFingerprint'] = bundle_payload_fingerprint(path, b['releaseId'], surfaces)
        inode_budget = max(15000 if kind == 'source' else 4000,
                           len(members) + (256 if kind == 'source' else 128))
        assert inode_budget <= 100000
        c['admissions'][kind+'-receive'] = {'bytes': rounded + len(members)*4096 + 16*1024**2,
                                         'inodes': inode_budget}
    assert set(logical) == {'source', 'surfaces'}
    resume_args = [getattr(args, name, None) for name in ('resume_plan', 'resume_evidence', 'resume_inventory')]
    assert all(resume_args) or not any(resume_args), 'Resume requires plan, failed evidence and inventory'
    preserved_args = [getattr(args, name, None) for name in ('preserved_plan', 'preserved_evidence', 'preserved_incoming_receipt', 'preserved_inventory')]
    assert all(preserved_args) or not any(preserved_args), 'Preserved stage requires plan, refusal, incoming receipt and inventory'
    capacity_args = [getattr(args, name, None) for name in ('capacity_plan', 'capacity_evidence', 'capacity_incoming_receipt', 'capacity_inventory')]
    assert all(capacity_args) or not any(capacity_args), 'Capacity resume requires plan, refusal, incoming receipt and inventory'
    assert sum(bool(any(values)) for values in (resume_args, preserved_args, capacity_args)) <= 1, 'Choose one explicit resume phase'
    assert input_storage == 'release-evidence-v1' or not any((*resume_args, *preserved_args, *capacity_args)), 'Scratch inputs require a fresh release, never refusal reconciliation'
    old = p['oldManaged']
    c['stageArchiveUpperBoundBytes'] = old['logicalBytes'] + logical['surfaces'] + (old['entries']+entries['surfaces'])*2048 + 32*1024**2
    if all(resume_args): c['resumeSurfaces'] = surface_resume_binding(args, c)
    if all(preserved_args): c['preservedStageResume'] = preserved_stage_binding(args, c)
    if all(capacity_args): c['preservedCapacityResume'] = preserved_capacity_binding(args, c)
    c['allocationDerivation'] = {'oldManaged': old, 'newLogicalBytes': logical, 'newEntries': entries,
        'receiveMetadataBytesPerEntry': 4096, 'receiveFixedMarginBytes': 16*1024**2,
        'archiveFixedMarginBytes': 32*1024**2, 'archivePaddingBytesPerEntry': 2048}
    if 'closedArchive' in p:
        if any((*resume_args, *preserved_args, *capacity_args)) or input_storage != 'deploy-scratch-v1':
            raise ValueError('Closed archive evidence requires a fresh scratch-input release')
        evidence = p['closedArchive']
        compact = 'inputCompactorSha256' in evidence['request']
        request, _ = closed_input(b, private_staging=compact) if compact else closed_input(b)
        if 'amoDirectApproval' in p:
            direct = evidence['request']['amoDirectScope']
            build_sha = hashlib.sha256(build_raw).hexdigest()
            bind_direct_request(request, b, build_sha, direct['approvalSha256'], args.attempt)
            c['amoDirectStage'] = {'model': 'amo-direct-stage-v1', 'approvalSha256': direct['approvalSha256']}
            c['buildReceiptSha256'] = build_sha
            stager_file = REPO / 'deploy/proofofwork-ui-release-stage.py'
            code = stager_file.read_bytes()
            if hashlib.sha256(code).hexdigest() != request['helperHashes']['stager']:
                raise ValueError('Local direct stager differs from the artifact')
            stager = types.ModuleType('_amo_plan_stager')
            stager.__file__ = str(stager_file)
            sys.modules[stager.__name__] = stager
            exec(compile(code, str(stager_file), 'exec'), stager.__dict__)
            grant = p['amoDirectApproval']
            grant_sha = hashlib.sha256((json.dumps(grant, sort_keys=True, separators=(',', ':')) + '\n').encode()).hexdigest()
            if grant_sha != direct['approvalSha256']:
                raise ValueError('Direct-stage approval digest differs from the build request')
            stager.require_direct_approval(grant, stager.direct_plan_fields({**c, 'closedArchive': evidence}))
        if evidence['request'] != request or c['surfacesPayloadFingerprint'] != request['payloadFingerprint']:
            raise ValueError('Closed archive evidence differs from this exact build')
        if compact:
            # Keep the 64 KiB plan limit. Both sources are independently bound
            # to committed bytes, and decompression limits are enforced on the VPS.
            for key, name in [('phaseCapacity', 'phase_capacity.py'), ('inputCompactor', 'input_compaction.py')]:
                code = subprocess.check_output(['git', '-C', str(REPO), 'show', b['commit'] + ':deploy/publish/' + name])
                if code != (ROOT/name).read_bytes() or not 0 < len(code) <= 65536:
                    raise ValueError('Unbound private stage helper: ' + name)
                c[key] = {'sha256': hashlib.sha256(code).hexdigest(),
                          'compressedSource': base64.b64encode(zlib.compress(code, 9)).decode()}
                c['wrapperSourceSha256'][name] = c[key]['sha256']
            if (c['phaseCapacity']['sha256'] != request['phaseSourceSha256'] or
                    c['inputCompactor']['sha256'] != request['inputCompactorSha256'] or
                    evidence['privateStaging']['model'] != 'private-release-stage-v1'):
                raise ValueError('Private stage evidence differs from the committed helpers')
        c['closedArchive'] = evidence
        if compact:
            rule=p.get('privateStageRetention')
            if (not admission_tools(admission_source())['reviewed_forecast'](rule) or rule.get('releaseId')!=c['releaseId']
                    or rule.get('previousPair')!=p['retentionLifecycle']['pair']
                    or rule.get('stateSha256')!=p['retentionLifecycle']['state']['sha256']):
                raise ValueError('Private staging requires a release-specific empty retirement forecast')
            c['privateStageRetention']=rule
        census_bound = c['stageArchiveUpperBoundBytes']
        c['stageArchiveUpperBoundBytes'] = evidence['archive']['archiveUpperBoundBytes']
        if not 0 < c['stageArchiveUpperBoundBytes'] <= census_bound:
            raise ValueError('Closed archive bound exceeds old and new full archive envelope')
    sequence_source = (ROOT / 'sequence_capacity.py').read_bytes()
    namespace = {'__name__': '_whole_release_capacity'}
    exec(compile(sequence_source, 'sequence_capacity.py', 'exec'), namespace)
    sequence = types.SimpleNamespace(**namespace)
    c['sequenceCapacity'] = {'source': sequence_source.decode(),
                             'sha256': hashlib.sha256(sequence_source).hexdigest()}
    if any(k in c for k in ('resumeSurfaces', 'preservedStageResume', 'preservedCapacityResume')):
        # Preserve the existing exact historical refusal reconciliation route.
        # A resumed phase is never represented as a new whole-release admission.
        c['wholeSequenceAdmission'] = {'ok': False, 'historicalReconciliation': True,
                                       'phaseCapacityGuardsRequired': True}
    else:
        c['wholeSequenceAdmission'] = sequence.admit(
            sequence.requirements(c, p['wholeSequenceCensus']), p['wholeSequenceCensus'])
    raw = (json.dumps(c, indent=2)+'\n').encode()
    if len(raw) > 65536:
        # Keep the original helper encodings and control size limit for legacy plans.
        raw = (json.dumps(c, separators=(',', ':'))+'\n').encode()
    phase = c['phaseCapacity']
    if len(raw) > 65536 and 'source' in phase and not c['wholeSequenceAdmission'].get('historicalReconciliation'):
        # A fresh plan can use the receiver's existing hash-checked zlib encoding.
        # Preserve the exact phase record agreed by historical resume checks.
        phase_source = phase['source'].encode()
        if not 0 < len(phase_source) <= 65536 or hashlib.sha256(phase_source).hexdigest() != phase['sha256']:
            raise ValueError('Unbound phase source in large fresh plan')
        c['phaseCapacity'] = {'sha256': phase['sha256'],
                              'compressedSource': base64.b64encode(zlib.compress(phase_source, 9)).decode()}
        raw = (json.dumps(c, separators=(',', ':'))+'\n').encode()
    if len(raw) > 65536:
        raise ValueError('Release plan exceeds the 64 KiB control limit')
    create(args.output, raw)
    print(json.dumps({'status': 'plan-created', 'output': args.output, 'sha256': digest(args.output),
                      'releaseId': c['releaseId'], 'commit': c['commit'], 'tree': c['tree'],
                      'retainedRoots': len(c['retainedRoots']), 'admissions': c['admissions'],
                      'archiveUpperBoundBytes': c['stageArchiveUpperBoundBytes']}))

EXISTING_INVENTORY = r'''
import fcntl,hashlib,os,pathlib,re,stat,subprocess,sys
INVENTORY_PARENT = pathlib.Path('/var/tmp/proofofwork-deploy')
def inventory_identity(s):
 return tuple(getattr(s,k) for k in ('st_dev','st_ino','st_mode','st_uid','st_gid','st_nlink','st_size','st_atime_ns','st_mtime_ns','st_ctime_ns','st_blocks'))
def verify_existing_inventory(target,expected_sha,expected_raw):
 assert re.fullmatch('[0-9a-f]{64}',expected_sha) and 0<len(expected_raw)<=65536
 assert hashlib.sha256(expected_raw).hexdigest()==expected_sha
 p=pathlib.Path(target); parent=p.parent; ps=parent.lstat()
 parent_identity=tuple(getattr(ps,k) for k in ('st_dev','st_ino','st_mode','st_uid','st_gid'))
 assert parent==INVENTORY_PARENT and parent.resolve(strict=True)==parent
 assert stat.S_ISDIR(ps.st_mode) and ps.st_uid==ps.st_gid==0 and stat.S_IMODE(ps.st_mode)==0o700
 assert re.fullmatch('recovery-control-[0-9a-f]{12}-[0-9]{8}T[0-9]{6}Z-inventory-'+expected_sha+r'\.zlib',p.name)
 before=p.lstat(); identity=inventory_identity(before)
 assert p.resolve(strict=True)==p and stat.S_ISREG(before.st_mode)
 assert before.st_uid==before.st_gid==0 and before.st_nlink==1 and stat.S_IMODE(before.st_mode)==0o600
 assert before.st_size==len(expected_raw)
 fd=os.open(p,os.O_RDONLY|os.O_NOFOLLOW|os.O_NOATIME)
 with os.fdopen(fd,'rb') as stream:
  assert inventory_identity(os.fstat(stream.fileno()))==identity
  actual=stream.read(65537)
  assert inventory_identity(os.fstat(stream.fileno()))==identity
 assert inventory_identity(p.lstat())==identity and p.resolve(strict=True)==p
 after_parent=parent.lstat()
 assert tuple(getattr(after_parent,k) for k in ('st_dev','st_ino','st_mode','st_uid','st_gid'))==parent_identity
 assert parent.resolve(strict=True)==parent
 assert actual==expected_raw and hashlib.sha256(actual).hexdigest()==expected_sha
 return {'path':str(p),'sha256':expected_sha,'bytes':len(actual),'identity':identity,'readOnly':True}
sha,target,gate=sys.argv[1:]
lock='/run/proofofwork-ui/deploy.lock'; info=os.lstat(lock)
assert stat.S_ISREG(info.st_mode) and info.st_uid==info.st_gid==0 and info.st_nlink==1 and not info.st_mode & 0o7022
fd=os.open(lock,os.O_RDONLY|os.O_NOFOLLOW); assert os.fstat(fd).st_ino==info.st_ino
fcntl.flock(fd,fcntl.LOCK_EX|fcntl.LOCK_NB)
installed_admission(*json.loads(gate),fd)
if 'DIRECT_METADATA_PLAN' in globals(): verify_direct_metadata(DIRECT_METADATA_PLAN)
raw=sys.stdin.buffer.read(65537)
assert 0<len(raw)<=65536 and hashlib.sha256(raw).hexdigest()==sha
env={'PATH':'/usr/sbin:/usr/bin:/sbin:/bin','LC_ALL':'C','POW_UI_DEPLOY_LOCK_FD':str(fd)}
for kind in ['check-scratch','check']:
 subprocess.run(['/usr/bin/python3','-I','-B','/usr/local/sbin/proofofwork-ui-capacity',kind,'--path','/var/tmp/proofofwork-deploy','--additional-bytes','65536','--additional-inodes','4','--phase','recovery-plan-install'],env=env,pass_fds=(fd,),timeout=60,check=True,stdout=subprocess.DEVNULL)
print(json.dumps({'inventoryReused':verify_existing_inventory(target,sha,raw)}))
'''


UPLOAD = r'''
import fcntl,hashlib,os,pathlib,stat,subprocess,sys
sha,target,gate=sys.argv[1:]
lock='/run/proofofwork-ui/deploy.lock'; info=os.lstat(lock)
assert stat.S_ISREG(info.st_mode) and info.st_uid==info.st_gid==0 and info.st_nlink==1 and not info.st_mode & 0o7022
fd=os.open(lock,os.O_RDONLY|os.O_NOFOLLOW); assert os.fstat(fd).st_ino==info.st_ino
fcntl.flock(fd,fcntl.LOCK_EX|fcntl.LOCK_NB)
installed_admission(*json.loads(gate),fd)
if 'DIRECT_METADATA_PLAN' in globals(): verify_direct_metadata(DIRECT_METADATA_PLAN)
raw=sys.stdin.buffer.read(65537)
assert len(raw)<=65536 and hashlib.sha256(raw).hexdigest()==sha
env={'PATH':'/usr/sbin:/usr/bin:/sbin:/bin','LC_ALL':'C','POW_UI_DEPLOY_LOCK_FD':str(fd)}
for kind in ['check-scratch','check']:
 subprocess.run(['/usr/bin/python3','-I','-B','/usr/local/sbin/proofofwork-ui-capacity',kind,'--path','/var/tmp/proofofwork-deploy','--additional-bytes','65536','--additional-inodes','4','--phase','recovery-plan-install'],env=env,pass_fds=(fd,),timeout=60,check=True,stdout=subprocess.DEVNULL)
p=pathlib.Path(target); assert p.parent.resolve()==p.parent and p.parent.stat().st_uid==0 and (p.parent.stat().st_mode & 0o777)==0o700
os.umask(0o077)
with p.open('xb') as f: f.write(raw);f.flush();os.fsync(f.fileno())
pfd=os.open(p.parent,os.O_RDONLY|os.O_DIRECTORY);os.fsync(pfd);os.close(pfd)
print('plan_installed sha256='+sha+' path='+str(p))
'''

def remote_plan(p):
    return '/var/tmp/proofofwork-deploy/recovery-plan-' + p['releaseId'] + '-' + p['publicationAttempt'] + '.json'

def upload_plan(args):
    p, sha, raw = load_plan(args.plan)
    guard = admission_source(p['wrapperSourceSha256']['publication_admission.py'])
    gate = admission_tools(guard)['plan_gate'](p)
    remote(['/usr/bin/python3', '-I', '-B', '-c', guard.decode() + '\n' + (direct_metadata_guard(p) if 'amoDirectStage' in p else '') + UPLOAD, sha, remote_plan(p),
            json.dumps(gate)], data=raw, timeout=CONTROL_UPLOAD_TIMEOUT_SECONDS)

def transport(args):
    # This former Python entry point predates the preserving UI receiver and
    # cannot authenticate its protected publication policy.
    raise ValueError('Legacy audit29 transport is retired. Use deploy/publish/transport_preserve.py')


def publish(args):
    p, sha, _ = load_plan(args.plan)
    script = (ROOT / 'publish.py').read_bytes(); ast.parse(script)
    assert hashlib.sha256(script).hexdigest() == p['publicationWrapperSha256']
    script = admission_source(p['wrapperSourceSha256']['publication_admission.py']) + b'\n' + script
    argv = ['systemd-run', '--unit=proofofwork-recovery-release-'+p['releaseId']+'-ui-'+p['publicationAttempt'],
        '--service-type=exec', '--wait', '--pipe', '--property=User=root', '--property=Group=root',
        '--property=KillMode=control-group', '--property=RuntimeMaxSec=70min', '--property=TimeoutStopSec=30s',
        '--property=MemoryMax=4G', '--property=MemorySwapMax=0', '--property=TasksMax=128', '--property=UMask=0077',
        '/usr/bin/python3', '-I', '-B', '-', remote_plan(p), sha, p['commit'], p['tree'], p['publicationAttempt']]
    with Path(args.log).open('xb') as log:
        remote(argv, data=script, stdout=log, timeout=4500)

def main():
    global REPO, UI_HOST
    os.umask(0o077)
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--ui-host', action='store_true', help='Run preflight/upload/publish directly on the UI VPS')
    parser.add_argument('--repo', type=Path, default=REPO, help='Exact clean committed release checkout')
    sub = parser.add_subparsers(dest='command', required=True)
    p = sub.add_parser('prepare-closed-input'); p.add_argument('build_receipt'); p.add_argument('output'); p.add_argument('--private-staging', action='store_true'); p.add_argument('--amo-direct-approval-sha256'); p.add_argument('--attempt', default='initial'); p.set_defaults(fn=prepare_closed_input)
    p = sub.add_parser('preflight'); p.add_argument('output'); p.add_argument('--closed-request'); p.add_argument('--existing-inventory', action='store_true', help='Read-verify the exact previously uploaded immutable inventory; never overwrite it'); p.set_defaults(fn=preflight)
    p = sub.add_parser('make-plan'); p.add_argument('build_receipt'); p.add_argument('preflight'); p.add_argument('output'); p.add_argument('--attempt', default='initial')
    p.add_argument('--input-storage', choices=('release-evidence-v1', 'deploy-scratch-v1'), default='release-evidence-v1')
    p.add_argument('--resume-plan'); p.add_argument('--resume-evidence'); p.add_argument('--resume-inventory'); p.add_argument('--preserved-plan'); p.add_argument('--preserved-evidence'); p.add_argument('--preserved-incoming-receipt'); p.add_argument('--preserved-inventory'); p.set_defaults(fn=make_plan)
    p.add_argument('--capacity-plan'); p.add_argument('--capacity-evidence'); p.add_argument('--capacity-incoming-receipt'); p.add_argument('--capacity-inventory')
    p = sub.add_parser('upload-plan'); p.add_argument('plan'); p.set_defaults(fn=upload_plan)
    p = sub.add_parser('publish'); p.add_argument('plan'); p.add_argument('log'); p.set_defaults(fn=publish)
    args = parser.parse_args()
    REPO = args.repo.resolve(strict=True)
    if args.ui_host:
        if args.command not in ('preflight', 'upload-plan', 'publish') or REPO != ROOT.parents[1]:
            raise ValueError('UI-native admission requires its committed UI checkout and control phase')
        lifecycle_module().require_ui_host(REPO)
        UI_HOST = True
    args.fn(args)

if __name__ == '__main__': main()
