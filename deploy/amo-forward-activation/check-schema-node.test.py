#!/usr/bin/python3 -I
"""Fixture tests for the listing-terms schema step; no database is contacted."""
import importlib.util, unittest
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location('amo_forward_schema', ROOT/'schema-node.py')
S = importlib.util.module_from_spec(spec); spec.loader.exec_module(S)
ORIGINAL = "CHECK (((unit_face_proofs = 25000) AND ((unit_amount_subatoms)::text ~ '^[1-9][0-9]*$'::text)))"
EXPANDED = ORIGINAL.replace(S.NARROW, S.WIDE)

class Database:
    def __init__(self, definition=ORIGINAL, rows='25000|1517', wide_form=S.WIDE):
        self.definition, self.rows, self.wide_form, self.writes = definition, rows, wide_form, []
    def psql(self, sql, write=False):
        if not write:
            return self.definition if 'pg_get_constraintdef' in sql else self.rows
        self.writes.append(sql)
        if sql == S.REVERT:
            if any(not line.startswith('25000|') for line in self.rows.splitlines()): raise ValueError('Database refused: rows')
            self.definition = ORIGINAL
        else:
            self.definition = ORIGINAL.replace(S.NARROW, self.wide_form)
        return ''

class SchemaTests(unittest.TestCase):
    def use(self, database, accepts=True):
        for name, value in (('psql', database.psql), ('runtime_accepts', lambda definition, node: accepts)):
            patcher = patch.object(S, name, value); patcher.start(); self.addCleanup(patcher.stop)
        return database

    def test_reviewed_block_is_the_exact_candidate_bytes_and_only_touches_the_one_check(self):
        block = S.reviewed_block()
        self.assertIn("ALTER TABLE proof_indexer.work_amo_v8_listing_terms", block)
        self.assertEqual(block.count('ALTER TABLE'), 1); self.assertNotIn('DROP TABLE', block)
        self.assertIn("'(unit_face_proofs = 25000)'", block)

    def test_revert_block_refuses_expanded_rows_and_restores_the_scalar_predicate(self):
        self.assertIn("RAISE EXCEPTION 'expanded face rows exist'", S.REVERT)
        self.assertIn(S.WIDE, S.REVERT); self.assertIn(S.NARROW, S.REVERT)
        self.assertEqual(S.REVERT.count('ALTER TABLE'), 1); self.assertNotIn('%(', S.REVERT)

    def test_check_is_read_only(self):
        database = self.use(Database())
        result = S.run('check', '/opt/node-x/bin/node')
        self.assertEqual(result['before']['face'], 'original'); self.assertEqual(database.writes, [])
        self.assertEqual(result['before']['rowsByFace'], {'25000': '1517'})

    def test_apply_then_revert_round_trips_with_rows_unchanged(self):
        database = self.use(Database())
        applied = S.run('apply', '/opt/node-x/bin/node')
        self.assertEqual(applied['after']['face'], 'expanded'); self.assertEqual(database.writes, [S.reviewed_block()])
        with self.assertRaisesRegex(ValueError, 'already installed'): S.run('apply', '/opt/node-x/bin/node')
        reverted = S.run('revert', '/opt/node-x/bin/node')
        self.assertEqual(reverted['after']['face'], 'original'); self.assertEqual(database.definition, ORIGINAL)

    def test_apply_restores_the_original_when_the_runtime_rejects_the_installed_form(self):
        database = self.use(Database(), accepts=False)
        with self.assertRaisesRegex(ValueError, 'restored the original'): S.run('apply', '/opt/node-x/bin/node')
        self.assertEqual(database.definition, ORIGINAL); self.assertEqual(database.writes[-1], S.REVERT)

    def test_revert_is_refused_once_an_expanded_listing_exists(self):
        database = self.use(Database(definition=EXPANDED, rows='25000|1517\n250000|1'))
        with self.assertRaisesRegex(ValueError, 'Database refused'): S.run('revert', '/opt/node-x/bin/node')
        self.assertEqual(database.definition, EXPANDED)

    def test_unknown_check_text_stops_everything(self):
        self.use(Database(definition='CHECK ((unit_face_proofs > 0))'))
        with self.assertRaisesRegex(ValueError, 'Unrecognized'): S.run('apply', '/opt/node-x/bin/node')

    def test_runtime_predicate_agrees_with_the_expected_postgres_text(self):
        import json, subprocess
        judge = ROOT.parents[1]/S.JUDGE
        script = ("const m=await import(%s);process.stdout.write(JSON.stringify(Object.keys(m)"
            ".includes('workAmoExpandedLiquiditySchemaReady')))") % json.dumps(str(judge))
        result = subprocess.run(['node', '--input-type=module', '-e', script], capture_output=True, timeout=30)
        self.assertEqual(result.stdout, b'true')

if __name__ == '__main__': unittest.main()
