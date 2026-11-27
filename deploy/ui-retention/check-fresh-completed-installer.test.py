#!/usr/bin/env python3
"""Offline 5058 predecessor and completed-cycle admission tests on disposable storage."""
import base64
import importlib.util
import json
import os
import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch


ROOT = Path(__file__).resolve().parents[2]
PREDECESSOR = '5058d1b7f1be8331d88d61ad93c15c4019775d9f'
BASE = 'ace27010a8e44886c0c22cf9fe5c98509d28f1bb'
INSTALLER = 'deploy/publish/amo_stage_installer.py'


def load_installer():
    source = ROOT/'deploy/ui-retention/install_lifecycle.py'
    spec = importlib.util.spec_from_file_location('fresh_completed_installer', source)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def blob(commit, relative):
    return subprocess.check_output(['git', '--no-optional-locks', '-C', str(ROOT), 'show', commit+':'+relative])


def write(path, raw, mode=0o600):
    path.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    path.write_bytes(raw)
    path.chmod(mode)


class PreviousGrant(unittest.TestCase):
    """Use the archived installer's actual state machine and original helper bytes."""

    def setUp(self):
        self.m = load_installer()
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.stage = self.m.SOURCE_PRIOR_STAGE
        self.assertEqual(self.stage['commit'], PREDECESSOR)
        inputs = self.root/'tmp'/('proofofwork-amo-installer-'+self.stage['releaseId']+'-initial')
        inputs.mkdir(mode=0o700, parents=True)
        self.inputs = inputs
        raw = blob(PREDECESSOR, INSTALLER)
        self.assertEqual(self.m.sha(raw), self.stage['installerSha256'])
        path = inputs/'amo_stage_installer.py'
        write(path, raw)
        self.native = {'__name__': 'historical_5058_install', '__file__': str(path)}
        exec(compile(raw, str(path), 'exec'), self.native)
        self.payload = {k: blob(PREDECESSOR, name) for k, name in self.native['SOURCE'].items()}
        self.binaries = {k: self.root/name.relative_to('/') for k, name in self.native['BINARY'].items()}
        for k, name in self.native['SOURCE'].items():
            original = blob(BASE, name)
            self.assertEqual(self.m.sha(original), self.native['PREVIOUS'][k])
            write(self.binaries[k], original, 0o755)
        self.store = self.root/self.native['STORE'].relative_to('/')
        self.store.parent.mkdir(parents=True, mode=0o700)
        self.store.parent.chmod(0o700)
        approval = {k: self.stage[k] for k in ('releaseId', 'commit', 'tree')}
        approval.update(schema='pow-ui-amo-direct-stage-approval-v1', publicationAttempt='initial',
                        buildReceiptSha256='1'*64, sourceSha256='2'*64, surfacesSha256='3'*64,
                        inventorySha256='4'*64, pair=self.native['PAIR'],
                        helperHashes={k:self.m.sha(v) for k,v in self.payload.items()})
        for key, name in [('configSha256', self.m.CONFIG), ('stateSha256', self.m.STATE)]:
            data = self.m.encoded({'synthetic': key})
            write(self.root/name.lstrip('/'), data)
            approval[key] = self.m.sha(data)
        approval_raw = self.m.encoded(approval)
        pin = self.m.sha(approval_raw)
        self.journal = self.store/pin
        frame = {'approvalSha256': pin, 'helpers': {k:base64.b64encode(v).decode() for k,v in self.payload.items()}}
        write(inputs/'amo-approval.json', approval_raw)
        write(inputs/'amo-helper-frame.json', self.m.encoded(frame))
        self.approval = approval
        self.request = dict(mode='completed-cycle', priorStageApprovalSha256=pin,
                            configSha256=approval['configSha256'], stateSha256=approval['stateSha256'])
        # Local inodes and protected-file bytes produce different grant and journal hashes.
        self.stage.update(approvalSha256=pin, frameSha256=self.m.sha(self.m.encoded(frame)))

    def act(self, action, stop=None):
        def checkpoint(step):
            if step == stop: raise InterruptedError(step)
        return self.native['operate'](action, self.store, self.binaries, self.approval, self.payload,
                                      lambda: None, lambda: None, checkpoint)

    def check(self):
        return self.m.prior_stage_reversal(self.root, self.request)

    def prepare(self):
        result = self.act('prepare')
        self.stage['intentSha256'] = result['intentSha256']
        prefix = {'approvalSha256': self.request['priorStageApprovalSha256'], 'intentSha256': result['intentSha256']}
        qualification = self.m.sha(self.m.encoded(dict(prefix, schema='pow-ui-amo-stage-qualified-v1')))
        for key, name in [('installedSha256', 'installed'), ('rolledBackSha256', 'rolled-back')]:
            self.stage[key] = self.m.sha(self.m.encoded(dict(prefix, schema='pow-ui-amo-stage-'+name+'-v1',
                                                            qualificationSha256=qualification)))

    def test_only_verified_reversal_and_original_helper_inodes_admit(self):
        self.prepare()
        with self.assertRaises(ValueError): self.check()
        with self.assertRaises(InterruptedError): self.act('apply', 'exchange-stager-after')
        with self.assertRaises(ValueError): self.check()
        self.act('apply')
        with self.assertRaises(ValueError): self.check()
        self.act('rollback')
        prior = self.check()
        self.assertIs(prior['active'], False)
        self.assertIs(prior['rollbackComplete'], True)
        self.assertEqual(prior['positions'], {k: 'before' for k in self.binaries})
        for field in ('intentSha256', 'approvalSha256', 'installedSha256', 'rolledBackSha256'):
            self.assertEqual(prior[field], self.stage[field])
        self.assertEqual(self.check(), prior)
        for key in ('intentSha256', 'frameSha256', 'installedSha256', 'rolledBackSha256'):
            with self.subTest(key=key), patch.dict(self.stage, {key:'e'*64}), self.assertRaises(ValueError):
                self.check()
        helper = self.binaries['publisher']
        other = helper.with_name('other-publisher')
        write(other, helper.read_bytes(), 0o755)
        os.replace(other, helper)
        with self.assertRaises(ValueError): self.check()

    def test_without_real_activation_reversal_has_no_installed_seal(self):
        self.prepare()
        self.act('rollback')
        self.assertFalse((self.journal/'installed.json').exists())
        with self.assertRaises((ValueError, FileNotFoundError)): self.check()


    def test_completed_upgrade_requires_exact_partial_custody_and_terminal(self):
        self.prepare()
        self.act('apply')
        self.act('rollback')
        custody_fixture(self.m, self.root)
        before = {'priorStageReversal': self.check(), 'sourcePartialStage': self.m.source_partial_stage(self.root)}
        manifest = self.m.encoded({'files':{self.m.CATCHUP_SCRATCH_SCOPE:{'sha256':self.m.CATCHUP_SCRATCH_SHA}}})
        pkg = self.root/'old-package/package.json'
        write(pkg, manifest)
        old = {'package': {'path':'/old-package','sha256':self.m.sha(manifest)}}
        scope_path = ROOT/self.m.SOURCE_SCRATCH_SCOPE
        self.assertEqual(self.m.sha(scope_path.read_bytes()), self.m.SOURCE_SCRATCH_SHA)
        scope = json.loads(scope_path.read_bytes())
        scope['preBridge'].update(configSha256=self.request['configSha256'], stateSha256=self.request['stateSha256'],
                                  packageManifestSha256=old['package']['sha256'])
        scope_raw = self.m.encoded(scope)
        scope_pin = self.m.sha(scope_raw)
        payload = {'manifest': {'files':{self.m.SOURCE_SCRATCH_SCOPE:{'sha256':scope_pin}}},
                   'files': {self.m.SOURCE_SCRATCH_SCOPE:{'base64':base64.b64encode(scope_raw).decode()}}}
        with patch.object(self.m, 'SOURCE_SCRATCH_SHA', scope_pin):
            self.m.require_stage_reversal(payload, old, self.request, before, self.root)
            for side, changes in [('priorStageReversal', {'active':True}), ('priorStageReversal', {'phase':'apply'}),
                    ('priorStageReversal', {'positions':{'stager':'after','publisher':'before'}}),
                    ('sourcePartialStage', {'sourceAbsent':False}), ('sourcePartialStage', {'publicationAbsent':False}),
                    ('sourcePartialStage', {'managedArchiveSha256':'f'*64})] + [
                    ('priorStageReversal', {k:'f'*64}) for k in ('approvalSha256','intentSha256','installedSha256','rolledBackSha256')]:
                with self.subTest(side=side, changes=changes), patch.dict(before[side], changes), self.assertRaises(ValueError):
                    self.m.require_stage_reversal(payload, old, self.request, before, self.root)
            for changes in [{'mode':'publication-preserved'}, {'priorStageApprovalSha256':'f'*64},
                            {'stateSha256':'f'*64}, {'configSha256':'f'*64}]:
                with self.subTest(request=changes), patch.dict(self.request, changes), self.assertRaises(ValueError):
                    self.m.require_stage_reversal(payload, old, self.request, before, self.root)


def custody_fixture(module, root):
    """Build physical sealed inputs and receipts for only the retained surface phase."""
    prior = module.SOURCE_PRIOR_STAGE
    pins = module.SOURCE_PARTIAL_STAGE
    rid = prior['releaseId']
    base = root/'var/tmp/proofofwork-deploy'
    archived = root/'var/backups/proofofwork-ui/releases'/('proofofwork-ui-release-'+rid+'.tgz')
    stage = base/('proofofwork-www-stage-'+rid)
    received = base/('proofofwork-ui-surfaces-'+rid)
    for folder in (stage, received, received/'surfaces', root/'var/backups/proofofwork-ui/transport-evidence'/rid):
        folder.mkdir(parents=True, mode=0o700)
    surface_stream = base/('audit5-stream-surfaces-'+rid+'.json')
    archive_bytes = b'bounded fixture archive\n'
    archive_pin = module.sha(archive_bytes)
    sidecar = Path(str(archived)+'.sha256')
    write(archived, archive_bytes)
    write(sidecar, (archive_pin+'  '+archived.name+'\n').encode())
    identity = {k:prior[k] for k in ('releaseId','commit','tree')}
    stream = {'status':'verified','kind':'surfaces','releaseId':rid,'entries':29,'logicalBytes':999,
              'archiveSha256':'5'*64,'compressedBytes':258,'extractedRoot':'/'+str(received.relative_to(root))}
    plan = dict(identity, publicationAttempt='initial', stageArchiveUpperBoundBytes=len(archive_bytes),
                amoDirectStage={'model':'amo-direct-stage-v1','approvalSha256':prior['approvalSha256']},
                surfaces={'sha256':stream['archiveSha256'],'compressedBytes':stream['compressedBytes']},
                preservedSurfacesRoot='/'+str((received/'surfaces').relative_to(root)))
    planfile = base/('recovery-plan-'+rid+'-initial.json')
    plan_raw = module.encoded(plan)
    write(planfile, plan_raw)
    surface_file = base/('recovery-transport-'+rid+'-surfaces-stage-initial')/'receipt.json'
    surface = dict(identity, ok=True, phase='surfaces-stage', historicalDeletion=False, productionPublished=False,
                   planSha256=module.sha(plan_raw), archiveSha256=archive_pin, managedArchive='/'+str(archived.relative_to(root)),
                   preservedInput='/'+str(received.relative_to(root)))
    surface_raw = module.encoded(surface)
    write(surface_file, surface_raw)
    raw = module.encoded(stream)
    write(surface_stream, raw)
    pins.update(planSha256=module.sha(plan_raw), managedArchiveSha256=archive_pin,
                surfaceTerminalSha256=module.sha(surface_raw))
    module.SOURCE_SURFACE_STREAM_SHA = module.sha(raw)
    return {'base':base, 'archive':archived, 'sidecar':sidecar, 'stage':stage, 'received':received,
            'surface':surface_file, 'plan':planfile, 'surface-stream':surface_stream}


class PartialCustody(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.m = load_installer()
        self.paths = custody_fixture(self.m, self.root)

    def check(self):
        return self.m.source_partial_stage(self.root)

    def test_sealed_partial_stage_and_exact_byte_bounds(self):
        self.assertEqual(self.check(), self.m.SOURCE_PARTIAL_STAGE)
        for key in ('plan','surface','surface-stream','archive','sidecar'):
            p = self.paths[key]
            original = p.read_bytes()
            with self.subTest(file=key):
                # Equal size, same inode and still within every permitted bound.
                p.write_bytes(bytes([original[0] ^ 1]) + original[1:])
                with self.assertRaises(ValueError): self.check()
                p.write_bytes(original)
        p = self.paths['archive']
        original = p.read_bytes()
        for raw in (b'', original+b'x'):
            with self.subTest(size=len(raw)):
                p.write_bytes(raw)
                with self.assertRaises(ValueError): self.check()
        p.write_bytes(original)
        other = p.with_suffix('.link')
        os.link(p, other)
        with self.assertRaises(ValueError): self.check()
        other.unlink()
        self.assertEqual(self.check(), self.m.SOURCE_PARTIAL_STAGE)

    def test_occupied_source_recovery_and_publication_names_refuse(self):
        rid = self.m.SOURCE_PRIOR_STAGE['releaseId']
        base = self.paths['base']
        archive = self.paths['archive']
        alternate = self.root/'var/backups/proofofwork-ui/transport-evidence'/rid
        names = [self.paths['stage']/'.proofofwork-ui-release', Path(str(archive)+'.provenance'),
                 base/('recovery-transport-'+rid+'-source-initial'), base/('recovery-publish-'+rid+'-initial'),
                 base/('amo-source-recovery-'+rid+'-r1')]
        for parent in (base, alternate):
            names.extend([parent/('proofofwork-ui-source-'+rid), parent/('audit5-stream-source-'+rid+'.json'),
                          parent/('.audit5-stream-source-'+rid)])
        for name in names:
            with self.subTest(path=name.relative_to(self.root)):
                name.symlink_to('unoccupied-target')
                try:
                    with self.assertRaises(ValueError): self.check()
                finally:
                    name.unlink()
        self.assertEqual(self.check(), self.m.SOURCE_PARTIAL_STAGE)

    def test_rehashed_mislabelled_surface_receipt_and_unsafe_stage_refuse(self):
        surface = self.paths['surface']
        raw = surface.read_bytes()
        for fields in ({'commit':'f'*40}, {'phase':'source'}, {'planSha256':'f'*64}, {'ok':1},
                       {'historicalDeletion':True}, {'productionPublished':0}, {'managedArchive':'/other'}):
            amended = self.m.encoded(dict(json.loads(raw), **fields))
            with self.subTest(fields=fields), patch.dict(self.m.SOURCE_PARTIAL_STAGE,
                    surfaceTerminalSha256=self.m.sha(amended)):
                write(surface, amended)
                with self.assertRaises(ValueError): self.check()
        write(surface, raw)
        stage = self.paths['stage']
        saved = stage.with_suffix('.saved')
        stage.rename(saved)
        stage.symlink_to(saved, target_is_directory=True)
        with self.assertRaises(ValueError): self.check()


if __name__ == '__main__':
    unittest.main(verbosity=2)
