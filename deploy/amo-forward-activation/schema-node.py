#!/usr/bin/python3 -I
"""Widen (or restore) the one V8 listing-terms check for the 250,000-proof face.

Runs the exact reviewed block from server/sql/proof-indexer-v1.sql, nothing
else from that file. The installed runtime must already accept both forms:
the previous runtime treats the widened check as an unready schema.

  check   read-only report
  apply   25000 only -> 25000 and 250000
  revert  back to 25000 only; refused while any 250000 row exists
"""
import hashlib, json, os, re, subprocess, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
SQL = HERE.parents[1]/'server/sql/proof-indexer-v1.sql'
RUNTIME = Path('/opt/proofofwork-api')
JUDGE = 'server/work-precision-v2-schema.mjs'
BLOCK = re.compile(r'DO \$expanded_work_face\$\n.*?\n\$expanded_work_face\$;\n', re.S)
BLOCK_SHA256 = '7c94c10422f070e31759d1f08d0a7d7c3988f635010138d1eb98834ce33596d9'
TABLE = 'proof_indexer.work_amo_v8_listing_terms'
NAME = 'work_amo_v8_terms_values'
NARROW = '(unit_face_proofs = 25000)'
WIDE = '(unit_face_proofs = ANY (ARRAY[25000, 250000]))'
DEFINITION = ("SELECT pg_get_constraintdef(oid) FROM pg_constraint WHERE conrelid = '%s'::regclass "
    "AND conname = '%s' AND convalidated" % (TABLE, NAME))
REVERT = '''DO $restore_work_face$
DECLARE
  previous_check text;
BEGIN
  LOCK TABLE %(table)s IN ACCESS EXCLUSIVE MODE;
  IF EXISTS (SELECT 1 FROM %(table)s WHERE unit_face_proofs <> 25000) THEN
    RAISE EXCEPTION 'expanded face rows exist';
  END IF;
  SELECT pg_get_constraintdef(oid) INTO STRICT previous_check
    FROM pg_constraint
    WHERE conrelid = '%(table)s'::regclass AND conname = '%(name)s';
  IF position('%(wide)s' in previous_check) = 0 THEN
    RAISE EXCEPTION 'expanded face check is not installed';
  END IF;
  EXECUTE 'ALTER TABLE %(table)s DROP CONSTRAINT %(name)s, ADD CONSTRAINT %(name)s '
    || replace(previous_check, '%(wide)s', '%(narrow)s');
END;
$restore_work_face$;
''' % {'table': TABLE, 'name': NAME, 'wide': WIDE, 'narrow': NARROW}

def require(value, message):
    if not value: raise ValueError(message)

def reviewed_block():
    found = BLOCK.findall(SQL.read_text(encoding='utf-8'))
    require(len(found) == 1 and hashlib.sha256(found[0].encode()).hexdigest() == BLOCK_SHA256,
        'Schema block differs from the reviewed bytes')
    return found[0]

def psql(sql, write=False):
    options = '-c lock_timeout=5000 -c statement_timeout=60000'
    if not write: options += ' -c default_transaction_read_only=on'
    result = subprocess.run(['/usr/sbin/runuser', '-u', 'postgres', '--', '/usr/bin/env', '-i',
        'PATH=/usr/bin:/bin', 'PGOPTIONS='+options, '/usr/bin/psql', '-X', '-w', '-qAt', '-v', 'ON_ERROR_STOP=1',
        '--single-transaction', '-h', '/var/run/postgresql', '-d', 'proof_indexer', '-f', '-'],
        input=sql.encode(), capture_output=True, timeout=90)
    require(result.returncode == 0, 'Database refused: '+result.stderr[-500:].decode('utf-8', errors='replace'))
    return result.stdout.decode('utf-8').strip()

def face(definition):
    wide, narrow = WIDE in definition, NARROW in definition
    require(wide != narrow, 'Unrecognized listing-terms check')
    return 'expanded' if wide else 'original'

def runtime_accepts(definition, node):
    """Ask the installed runtime's own predicate; False means the API would call the schema unready."""
    source = (RUNTIME/JUDGE).read_text(encoding='utf-8')
    require('workAmoExpandedLiquiditySchemaReady' in source,
        'Installed runtime predates the expanded face; release the runtime first')
    script = ("const m=await import(%s);const d=JSON.parse(process.argv[1]);"
        "process.stdout.write(JSON.stringify(m.workAmoExpandedLiquiditySchemaReady(d)))") % json.dumps(str(RUNTIME/JUDGE))
    result = subprocess.run([node, '--input-type=module', '-e', script, json.dumps(definition)],
        capture_output=True, timeout=30, cwd=str(RUNTIME), env={'PATH': '/usr/bin:/bin'})
    require(result.returncode == 0, 'Runtime schema predicate unavailable')
    return json.loads(result.stdout) is True

def report(node):
    definition = psql(DEFINITION+';')
    rows = psql("SELECT unit_face_proofs, count(*) FROM %s GROUP BY 1 ORDER BY 1;" % TABLE)
    state = face(definition)
    return {'face': state, 'definitionSha256': hashlib.sha256(definition.encode()).hexdigest(),
        'rowsByFace': dict(line.split('|') for line in rows.splitlines() if line),
        'runtimeAcceptsExpanded': runtime_accepts(definition, node) if state == 'expanded' else None,
        'blockSha256': hashlib.sha256(reviewed_block().encode()).hexdigest()}

def run(operation, node):
    require(operation in ('check', 'apply', 'revert'), 'Unknown operation')
    before = report(node)
    if operation == 'check': return {'operation': operation, 'before': before, 'changed': False}
    if operation == 'apply':
        require(before['face'] == 'original', 'Expanded face check is already installed')
        runtime_accepts(WIDE, node)  # refuses when the installed runtime predates the release
        psql(reviewed_block(), write=True)
        after = report(node)
        if after['face'] != 'expanded' or after['runtimeAcceptsExpanded'] is not True:
            psql(REVERT, write=True)
            raise ValueError('Installed check is not the form the runtime accepts; restored the original')
    else:
        require(before['face'] == 'expanded', 'Original check is already installed')
        psql(REVERT, write=True)
        after = report(node)
        require(after['face'] == 'original', 'Original check was not restored')
    require(after['rowsByFace'] == before['rowsByFace'], 'Listing rows changed during the schema step')
    return {'operation': operation, 'before': before, 'after': after, 'changed': True}

def main():
    require(os.geteuid() == 0 and sys.flags.isolated and len(sys.argv) == 3 and
        sys.argv[2].startswith('/opt/node-') and sys.argv[2].endswith('/bin/node'),
        'usage (root, python3 -I): schema-node.py check|apply|revert /opt/node-<version>/bin/node')
    print(json.dumps(run(sys.argv[1], sys.argv[2]), sort_keys=True), flush=True)

if __name__ == '__main__': main()
