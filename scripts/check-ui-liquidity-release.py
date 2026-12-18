#!/usr/bin/env python3
"""Exercise additive V6 -> V7 publication and refusal using isolated fixtures."""
from pathlib import Path
import shutil
import sys
import unittest

sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parents[1]
namespace = {'__name__': 'liquidity_fixture_helpers', '__file__': str(ROOT / 'scripts/check-ui-permission-release.py')}
exec(compile(Path(namespace['__file__']).read_bytes(), namespace['__file__'], 'exec'), namespace)
PermissionRelease = namespace['PermissionRelease']
stage, builder, write, module = (namespace[name] for name in ('stage', 'builder', 'write', 'module'))
retention = namespace['retention']
retained_root = namespace['retained_root']
installer = module('liquidity_ui_installer', ROOT / 'deploy/search/install-ui.py')
closed = module('liquidity_closed_input_tests', ROOT / 'deploy/publish/check-closed-input.test.py')
storage = module('liquidity_retention_storage', ROOT / 'deploy/audit30/ui-storage.py')
smoke = module('liquidity_https_smoke', ROOT / 'deploy/publish/https_smoke.py')
transport_source = (ROOT / 'deploy/publish/remote_transport.py').read_text()
release_source = (ROOT / 'deploy/publish/release.py').read_text()


class LiquidityRelease(unittest.TestCase):
    setUp, tearDown = PermissionRelease.setUp, PermissionRelease.tearDown
    run_command, populate, archive, record, stage = (getattr(PermissionRelease, name) for name in
        ('run_command', 'populate', 'archive', 'record', 'stage'))
    publish_args, manifest_fields = PermissionRelease.publish_args, PermissionRelease.manifest_fields

    def test_exact_additive_families_and_preserved_limits(self):
        self.assertEqual(len(stage.PAY_SURFACES), 23)
        self.assertEqual(len(stage.LIQUIDITY_SURFACES), 24)
        self.assertEqual(set(stage.LIQUIDITY_SURFACES), set(stage.PAY_SURFACES) | {'liquidity'})
        self.assertEqual(set(builder.LIQUIDITY_SURFACES) | {'nft'}, set(stage.LIQUIDITY_SURFACES))
        self.assertEqual(builder.LIQUIDITY_SURFACES['liquidity'], ('liquidity', 'VITE_LIQUIDITY_ONLY'))
        self.assertEqual(set(storage.V7_SURFACES), set(stage.LIQUIDITY_SURFACES))
        self.assertEqual(set(retention.LIQUIDITY_SURFACES), set(stage.LIQUIDITY_SURFACES))
        self.assertEqual(set(smoke.LIQUIDITY_HOSTS) - set(smoke.PAY_HOSTS), {'liquidity'})
        self.assertEqual(smoke.LIQUIDITY_HOSTS['liquidity'], 'liquidity.proofofwork.me')
        for source in (transport_source, release_source):
            self.assertIn("LIQUIDITY_SURFACES = [*PAY_SURFACES, 'liquidity']", source)
        # A new family gets its own finite bounds; every older family keeps its own.
        dependencies, parser = stage.prior_asset_parser(stage.LIQUIDITY_SURFACES)
        self.assertEqual((dependencies, parser.keywords), (
            stage.V7_MAXIMUM_DEPENDENCIES,
            {'edge_limit': stage.V7_MAXIMUM_REFERENCE_EDGES,
             'candidate_limit': stage.V7_MAXIMUM_REFERENCE_CANDIDATES}))
        self.assertGreater(stage.V7_MAXIMUM_DEPENDENCIES, stage.V6_MAXIMUM_DEPENDENCIES)
        self.assertGreater(stage.V7_MAXIMUM_REFERENCE_EDGES, stage.V6_MAXIMUM_REFERENCE_EDGES)
        self.assertGreater(stage.V7_MAXIMUM_REFERENCE_CANDIDATES, stage.V6_MAXIMUM_REFERENCE_CANDIDATES)
        self.assertEqual(stage.prior_asset_parser(stage.PAY_SURFACES)[0], 1856)
        self.assertEqual(stage.prior_asset_parser(stage.PERMISSION_SURFACES)[0], 1664)
        self.assertEqual(stage.prior_asset_parser(stage.PAGES_SURFACES)[0], 1600)
        # The publisher's embedded parser must carry the same three V7 bounds.
        publisher = (ROOT / 'deploy/proofofwork-ui-release-publish.sh').read_text()
        for name, value in (('maximum_dependencies', stage.V7_MAXIMUM_DEPENDENCIES),
                            ('maximum_reference_edges', stage.V7_MAXIMUM_REFERENCE_EDGES),
                            ('maximum_reference_candidates', stage.V7_MAXIMUM_REFERENCE_CANDIDATES)):
            self.assertIn('        %s = %d\n' % (name, value), publisher)

    def test_v7_publication_rollback_and_no_product_downgrade(self):
        self.populate(self.www, stage.PAY_SURFACES, managed=True)
        write(self.www / 'operator-evidence/keep.txt', 'preserve exact evidence\n')
        baseline = self.archive(self.www, stage.PAY_SURFACES, self.baseline_id)
        self.record(self.baseline_id, baseline)
        self.run_command([self.provenance, 'verify'])
        before = stage.tree_fingerprint(self.www)
        candidate, _ = self.stage(self.release_id, stage.LIQUIDITY_SURFACES)
        self.assertEqual(stage.tree_fingerprint(self.www), before)
        for surface in stage.PAY_SURFACES:
            self.assertEqual((candidate / ('proofofwork-' + surface) / 'assets/old.js').read_bytes(),
                             (self.www / ('proofofwork-' + surface) / 'assets/old.js').read_bytes())
        self.assertFalse((candidate / 'proofofwork-liquidity/assets/old.js').exists())
        archive = self.archive(candidate, stage.LIQUIDITY_SURFACES, self.release_id)
        args = self.publish_args(self.release_id, archive)
        self.run_command(args, {'POW_UI_PUBLISH_TEST_FAIL_AFTER_SWAP': '1'}, success=False)
        self.assertEqual(stage.tree_fingerprint(self.www), before)
        self.run_command(args)
        self.run_command([self.provenance, 'verify'])
        fields = self.manifest_fields()
        self.assertEqual(fields['format'], 'proofofwork-ui-release-v7')
        self.assertEqual({key.split('.')[1] for key in fields if key.startswith('surface.')},
                         set(stage.LIQUIDITY_SURFACES))
        self.assertEqual(retention.verified_release(self.www, self.archives)['format'], 'proofofwork-ui-release-v7')
        rollback = self.rollbacks / ('proofofwork-www-pre-' + self.release_id)
        self.assertEqual(stage.tree_fingerprint(rollback), before)
        self.assertEqual(retention.verified_release(rollback, self.archives)['format'], 'proofofwork-ui-release-v6')
        _, refused = self.stage(self.commit[:12] + '-20261114T010003Z', stage.PAY_SURFACES, success=False)
        self.assertIn('drop a live Liquidity', refused.stderr)

        # Liquidity must also remain a usable prior family on the next release.
        # Exercise the real stager and publisher, retaining the exact classified
        # V6 recovery root while the V7 root becomes the new rollback.
        current = stage.tree_fingerprint(self.www)
        preserved = retained_root.fingerprint(rollback)
        classification = rollback.name + ':' + preserved['manifestSha256'] + ':' + preserved['treeSha256']
        future_id = self.commit[:12] + '-20261114T010004Z'
        future, _ = self.stage(future_id, stage.LIQUIDITY_SURFACES, tag='future')
        self.assertEqual(stage.tree_fingerprint(self.www), current)
        for surface in stage.LIQUIDITY_SURFACES:
            relative = Path('proofofwork-' + surface) / 'assets/new.js'
            self.assertEqual((future / relative).read_bytes(), (self.www / relative).read_bytes())
        future_archive = self.archive(future, stage.LIQUIDITY_SURFACES, future_id)
        self.run_command(self.publish_args(future_id, future_archive) +
                         ['--retain-rollback-root', classification])
        self.run_command([self.provenance, 'verify'])
        self.assertEqual(self.manifest_fields()['release_id'], future_id)
        self.assertEqual(retention.verified_release(self.www, self.archives)['format'], 'proofofwork-ui-release-v7')
        future_rollback = self.rollbacks / ('proofofwork-www-pre-' + future_id)
        self.assertEqual(stage.tree_fingerprint(future_rollback), current)
        self.assertEqual(retention.verified_release(future_rollback, self.archives)['format'],
                         'proofofwork-ui-release-v7')
        self.assertEqual(retained_root.fingerprint(rollback), preserved)

    def test_caddy_requires_exact_complete_liquidity_publication(self):
        fields = {'format': 'proofofwork-ui-release-v7', 'release_id': self.release_id,
                  'commit': self.commit, 'source_tree': 'b' * 40}
        for name in stage.LIQUIDITY_SURFACES:
            fields['surface.' + name + '.sha256'] = 'c' * 64
            fields['surface.' + name + '.file_count'] = '2'
        raw = lambda: ('\n'.join(key + '=' + value for key, value in fields.items()) + '\n').encode()
        plan = {'schema': 'proof-of-work-liquidity-ui-install-v1', 'releaseId': self.release_id,
                'commit': self.commit, 'tree': 'b' * 40}
        installer.check_published(raw(), plan)
        self.assertEqual(storage.declared_surfaces(fields), frozenset(stage.LIQUIDITY_SURFACES))
        del fields['surface.liquidity.sha256']
        with self.assertRaises(ValueError): installer.check_published(raw(), plan)
        with self.assertRaises(ValueError): storage.declared_surfaces(fields)
        fields['surface.liquidity.sha256'] = 'c' * 64
        fields['format'] = 'proofofwork-ui-release-v6'
        with self.assertRaises(ValueError): installer.check_published(raw(), plan)
        with self.assertRaises(ValueError): storage.declared_surfaces(fields)
        # A Pay plan cannot activate Caddy against the wider Liquidity publication.
        fields['format'] = 'proofofwork-ui-release-v7'
        with self.assertRaises(ValueError):
            installer.check_published(raw(), {**plan, 'schema': 'proof-of-work-pay-ui-install-v1'})

    def test_caddy_serves_the_liquidity_root_on_its_own_hostname(self):
        caddy = (ROOT / 'deploy/Caddyfile').read_text()
        self.assertIn('(common_liquidity_app) {\n\timport common_static_policy\n\thandle {\n'
                      '\t\troot * /var/www/proofofwork-liquidity\n\t\timport seo_static_routes\n\t}\n}\n', caddy)
        self.assertIn('\nliquidity.proofofwork.me {\n\timport common_liquidity_app\n}\n', caddy)
        self.assertIn('\nhttp://liquidity.proofofwork.me,\n', caddy)
        self.assertEqual(caddy.count('/var/www/proofofwork-liquidity'), 1)


class LiquidityClosedInput(unittest.TestCase):
    def setUp(self):
        closed.ClosedInputTests.setUpClass()
        self.fixture = closed.ClosedInputTests()
        self.fixture.setUp()
        self.addCleanup(self.fixture.doCleanups)

    def test_closed_v6_to_v7_budget_agrees_with_actual_staging(self):
        fixture = self.fixture
        incoming = fixture.incoming / 'surfaces'
        # The shared fixture is a V5 pair; make both sides the live V6 family first.
        shutil.copytree(incoming / 'permission', incoming / 'pay')
        shutil.copytree(fixture.live / 'proofofwork-permission', fixture.live / 'proofofwork-pay')
        shutil.copytree(incoming / 'permission', incoming / 'liquidity')
        fixture.names = sorted(fixture.phase.LIQUIDITY_SURFACES)
        fixture.pack()
        evidence = fixture.assess()
        self.assertEqual(evidence['dependencyCounters']['dependencies'], 2 * 23)
        budget = fixture.phase.stage_budget(incoming, fixture.live, fixture.stager,
                                           owner=closed.os.getuid())
        self.assertEqual(evidence['archive'], budget['modeledManagedArchive'])
        self.assertEqual(evidence['priorDependenciesSha256'], budget['priorDependenciesSha256'])
        shutil.copytree(fixture.live / 'proofofwork-permission', fixture.live / 'proofofwork-liquidity')
        self.assertEqual(fixture.assess()['dependencyCounters']['dependencies'], 2 * 24)
        shutil.rmtree(incoming / 'liquidity')
        fixture.names = sorted(fixture.phase.PAY_SURFACES)
        fixture.pack()
        with self.assertRaisesRegex(ValueError, 'without downgrade'): fixture.assess()


del PermissionRelease  # The imported fixture is not a second test suite.

if __name__ == '__main__': unittest.main()
