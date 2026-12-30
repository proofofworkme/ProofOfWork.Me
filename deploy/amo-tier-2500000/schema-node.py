#!/usr/bin/python3 -I
"""Widen the one listing check from two faces to three, or narrow it again.

  check                    read-only
  apply --tools HASH       25,000 and 250,000 -> also 2,500,000
  revert --tools HASH      back to two faces; refused while any 2,500,000 row exists

`apply` runs the exact reviewed block of server/sql/proof-indexer-v1.sql and
nothing else of that file. The runtime before this tier calls the wider check an
unready schema and stops every WORK write, so all three processes have to run
the new code first.
"""
import argparse, json, re, sys, types
from pathlib import Path

HERE = Path(__file__).resolve().parent

def load(name):
    """A sibling's exact source bytes, never a cached copy of them."""
    module = types.ModuleType(name); module.__file__ = str(HERE/name)
    exec(compile((HERE/name).read_bytes(), module.__file__, 'exec'), module.__dict__)
    return module

T = load('tier.py')
TOOLS = ('tier.py', 'schema-node.py')
SQL = HERE.parents[1]/'server/sql/proof-indexer-v1.sql'
BLOCK = re.compile(r'DO \$tier_2500000_work_face\$\n.*?\n\$tier_2500000_work_face\$;\n', re.S)
BLOCK_SHA256 = '00666074fe98b7d5604698ed0b788a974a7de939753161621f4a5bb6ab8096b9'
NAMES = {'terms': T.TERMS, 'check': T.CHECK, 'face': T.FACE, 'two': T.TWO_FACES, 'three': T.THREE_FACES}
REVERT = '''DO $restore_two_faces$
DECLARE
  previous_check text;
BEGIN
  LOCK TABLE %(terms)s IN ACCESS EXCLUSIVE MODE;
  IF EXISTS (SELECT 1 FROM %(terms)s WHERE unit_face_proofs = %(face)s) THEN
    RAISE EXCEPTION 'a 2,500,000 row exists';
  END IF;
  SELECT pg_get_constraintdef(oid) INTO STRICT previous_check
    FROM pg_constraint
    WHERE conrelid = '%(terms)s'::regclass AND conname = '%(check)s';
  IF position('%(three)s' in previous_check) = 0 THEN
    RAISE EXCEPTION 'the three-face check is not installed';
  END IF;
  EXECUTE 'ALTER TABLE %(terms)s DROP CONSTRAINT %(check)s, ADD CONSTRAINT %(check)s '
    || replace(previous_check, '%(three)s', '%(two)s');
END;
$restore_two_faces$;
''' % NAMES
# Runs in the same transaction, so a check that reads otherwise is never committed.
EXACTLY = '''DO $exactly$
BEGIN
  IF (SELECT pg_get_constraintdef(oid) FROM pg_constraint
      WHERE conrelid = '%(terms)s'::regclass AND conname = '%(check)s' AND convalidated)
    IS DISTINCT FROM $wanted$%(wanted)s$wanted$ THEN
    RAISE EXCEPTION 'the new check does not read as expected';
  END IF;
END;
$exactly$;
'''


def reviewed_block():
    found = BLOCK.findall(SQL.read_text(encoding='utf-8'))
    T.require(len(found) == 1 and T.sha(found[0].encode()) == BLOCK_SHA256,
        'The schema block differs from the reviewed bytes')
    return found[0]

def widened(definition): return definition.replace(T.TWO_FACES, T.THREE_FACES)

def commit(statement, wanted):
    """Run one statement and keep it only if PostgreSQL then prints exactly this check."""
    T.sql(statement+EXACTLY % {**NAMES, 'wanted': wanted}, write=True)
    after = T.database()
    T.require(after['definition'] == wanted, 'The check does not read as expected')
    return after

def summary(found):
    return {'faces': found['faces'], 'rows': found['rows'], 'definitionSha256': T.sha(found['definition'].encode()),
        'sealed': found['sealed'] is not None, 'sealedHeight': found['sealedHeight']}

def check():
    found = T.database(); code = T.current_code()
    try: answers = T.accepts(widened(found['definition']))
    except ValueError: answers = None
    return {'ok': True, 'tools': T.tools(*TOOLS), **summary(found), 'blockSha256': T.sha(reviewed_block().encode()),
        'runtimeAcceptsThreeFaces': answers == [True, True, True], 'problems': code['problems']}

def apply():
    with T.locked():
        T.recover(); block = reviewed_block(); before = T.database()
        T.require(before['faces'] == 2, 'The check already names three faces')
        code = T.current_code()
        T.require(not code['problems'], 'The node is not ready for this step: '+'; '.join(code['problems']))
        wanted = widened(before['definition'])
        T.require(T.accepts(wanted) == [True, True, True], 'The installed runtime would call the wider check unready')
        after = commit(block, wanted)
        receipt = T.note('schema-apply', before=summary(before), after=summary(after), blockSha256=BLOCK_SHA256,
            processes=code['processes'])
    return {'ok': True, 'receipt': str(T.receipt_path(receipt)), **summary(after)}

def revert():
    with T.locked():
        T.recover(); before = T.database()
        T.require(before['faces'] == 3, 'The check already names two faces')
        T.require(before['sealed'] is None, 'A sealed block carries this tier: the check has to stay')
        T.require(str(T.FACE) not in before['rows'], 'A 2,500,000 row exists: the check has to stay')
        T.require_unset()
        after = commit(REVERT, before['definition'].replace(T.THREE_FACES, T.TWO_FACES))
        receipt = T.note('schema-revert', before=summary(before), after=summary(after))
    return {'ok': True, 'receipt': str(T.receipt_path(receipt)), **summary(after)}

def run(argv):
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    commands = parser.add_subparsers(dest='command', required=True)
    commands.add_parser('check')
    for name in ('apply', 'revert'): commands.add_parser(name).add_argument('--tools', required=True)
    args = parser.parse_args(argv)
    if args.command == 'check': return check()
    T.require(args.tools == T.tools(*TOOLS), 'The tool files changed since this command was prepared')
    return apply() if args.command == 'apply' else revert()

if __name__ == '__main__': raise SystemExit(T.main(run, sys.argv[1:]))
