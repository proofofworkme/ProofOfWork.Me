#!/usr/bin/python3 -I
"""Fixture tests for the single-use 9b202c66062b completion driver; nothing contacts a host."""
import copy, importlib.util, json, tempfile, unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location('complete_published_9b202c66', ROOT/'complete_published_9b202c66.py')
D = importlib.util.module_from_spec(spec); spec.loader.exec_module(D)

CONTROLLER = {'path': '/var/backups/proofofwork-ui/cleanup-evidence/ui-lifecycle-tools-'+D.PACKAGE+
              '/deploy/ui-retention/lifecycle_remote.py', 'sha256': '2'*64}
CONFIG = {'path': '/etc/proofofwork-retention/ui-lifecycle.json', 'sha256': D.CONFIG}
PAIR = {'current': D.RELEASE, 'previous': D.PREVIOUS}


def release_plan():
    return {'releaseId': D.RELEASE, 'commit': '9b202c66062b29138cdc96033176298af2b1a888', 'tree': '8'*40,
            'publicationAttempt': 'forward-1', 'closedArchive': {'privateStaging': {'model': 'private-release-stage-v1'}},
            'privateStageRetention': {'model': 'private-stage-reviewed-retirement-v1', 'releaseId': D.RELEASE,
                'previousPair': {'current': D.PREVIOUS, 'previous': '9f18a0ce7032-20261118T004519Z'},
                'stateSha256': D.STATE, 'wouldRetire': list(D.RETIRE)},
            'retentionLifecycle': {'config': dict(CONFIG), 'controller': dict(CONTROLLER),
                'pair': {'current': D.PREVIOUS, 'previous': '9f18a0ce7032-20261118T004519Z'},
                'state': {'path': '/var/lib/proofofwork-ui-retention/state.json', 'sha256': D.STATE}}}


class Host:
    """Stands in for the UI host behind lifecycle.discover and lifecycle.call."""
    def __init__(self, L, plan_sha):
        self.L, self.plan_sha, self.calls = L, plan_sha, []
        self.config, self.controller, self.package = dict(CONFIG), dict(CONTROLLER), D.PACKAGE
        self.files = {path: {'sha256': L.sha((L.ROOT/path).read_bytes())} for path in L.LOCAL_SOURCES}
    def discover(self):
        return {'config': self.config, 'controller': self.controller, 'packageManifest': {'files': self.files},
                'value': {'retentionPolicy': self.L.VPS_POLICY, 'offHostCustodyRoot': None,
                          'package': {'sha256': self.package}}}
    def call(self, binding, operation, frame):
        self.calls.append((operation, binding, frame))
        if operation == 'prepare-cycle':
            return {'stateSha256': 'a'*64, 'cycleId': frame['operationId'], 'pendingToken': 'b'*64,
                    'lifecycleBinding': {'approval': {'sha256': self.L.APPROVAL_SHA}},
                    'ordinaryPlan': {'path': '/evidence/plan.json', 'sha256': 'c'*64},
                    'privateStageReviewedRetirement': {'ordinaryPlanSha256': 'c'*64,
                        'releasePlanSha256': self.plan_sha, 'delete': 4, 'moves': 0, 'eligible': 4}}
        if operation == 'apply-vps-retention': return {'stateSha256': 'd'*64}
        if operation == 'complete-vps-cycle': return {'retentionComplete': True, 'pair': frame['expectedPair']}
        raise AssertionError('Unexpected controller operation: '+operation)


class DriverTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(); self.addCleanup(self.temp.cleanup)
        self.base = Path(self.temp.name)
        self.L = D.load_lifecycle()
        self.install(release_plan())

    def install(self, plan):
        self.plan = plan
        self.plan_path = self.base/'release-plan.json'; self.plan_path.write_text(json.dumps(plan))
        self.log = self.base/'publish.log'
        self.log.write_text('starting\n'+json.dumps({'releaseId': plan['releaseId'], 'commit': plan['commit'],
            'tree': plan['tree'], 'exitCode': 0, 'failure': None})+'\n')
        self.https = self.base/'https.json'; self.https.write_text('{"ok":true}')
        self.host = Host(self.L, self.L.sha(self.plan_path.read_bytes()))
        self.L.discover, self.L.call = self.host.discover, self.host.call

    def run_driver(self):
        return D.complete(self.L, self.plan_path, self.log, self.https, self.base/'retention')

    def test_runs_the_three_ordinary_steps_without_a_status_read(self):
        final = self.run_driver()
        self.assertTrue(final['retentionComplete'])
        self.assertEqual([row[0] for row in self.host.calls],
            ['prepare-cycle', 'apply-vps-retention', 'complete-vps-cycle'])
        prepare, apply, done = (row[2] for row in self.host.calls)
        self.assertEqual((prepare['expectedStateSha256'], prepare['expectedPair']), (D.STATE, PAIR))
        self.assertEqual(prepare['operationId'], 'release-'+D.RELEASE)
        self.assertEqual((apply['expectedStateSha256'], done['expectedStateSha256']), ('a'*64, 'd'*64))
        self.assertTrue(all(row[1] == {'config': CONFIG, 'controller': CONTROLLER} and
            row[2]['expectedPair'] == PAIR for row in self.host.calls))
        self.assertEqual(sorted(path.name for path in (self.base/'retention').iterdir()),
            ['completed.json', 'ordinary-applied.json', 'prepared.json'])

    def test_refuses_any_other_admitted_plan_before_contacting_the_host(self):
        changes = [lambda p: p.update(releaseId='9b202c66062b-20261204T223003Z'),
                   lambda p: p['privateStageRetention'].update(stateSha256='0'*64),
                   lambda p: p['privateStageRetention'].update(wouldRetire=D.RETIRE[:3]),
                   lambda p: p['privateStageRetention'].update(wouldRetire=[*D.RETIRE, '/var/www']),
                   lambda p: p['privateStageRetention']['previousPair'].update(current='9f18a0ce7032-20261118T004519Z'),
                   lambda p: p['retentionLifecycle']['config'].update(sha256='0'*64),
                   lambda p: p['retentionLifecycle']['controller'].update(path=CONTROLLER['path'].replace(D.PACKAGE, '0'*64)),
                   lambda p: p.pop('privateStageRetention'), lambda p: p.pop('retentionLifecycle')]
        for change in changes:
            plan = release_plan(); change(plan); self.install(plan)
            self.L.discover = lambda: self.fail('Host contacted for an unadmitted plan')
            with self.assertRaises(ValueError): self.run_driver()
            self.assertEqual(self.host.calls, [])

    def test_refuses_a_changed_installed_lifecycle_before_any_step(self):
        for field, value in (('config', dict(CONFIG, sha256='0'*64)), ('controller', dict(CONTROLLER, sha256='0'*64)),
                ('package', '0'*64)):
            self.install(release_plan()); setattr(self.host, field, value)
            with self.assertRaises(ValueError): self.run_driver()
            self.assertEqual(self.host.calls, [])

    def test_refuses_local_sources_that_differ_from_the_installed_package(self):
        self.host.files[self.L.LOCAL_SOURCES[0]] = {'sha256': '0'*64}
        with self.assertRaises(ValueError): self.run_driver()
        self.assertEqual(self.host.calls, [])

    def test_controller_refusal_stops_before_retirement(self):
        def refuse(binding, operation, frame):
            self.host.calls.append((operation, binding, frame)); raise RuntimeError('Stale expected state SHA')
        self.L.call = refuse
        with self.assertRaises(RuntimeError): self.run_driver()
        self.assertEqual([row[0] for row in self.host.calls], ['prepare-cycle'])


if __name__ == '__main__': unittest.main()
