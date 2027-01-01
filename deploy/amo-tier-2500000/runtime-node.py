#!/usr/bin/python3 -I
"""This tier's runtime files on the node: all at once, one at a time later, or back out again.

  plan --commit COMMIT [--repair FILE]           reads the runtime, writes one plan folder to review
  install PLAN --sha256 HASH --tools HASH        all files of the plan, or none
  restore RECEIPT --tools HASH                   only while the listing check still names two faces
  restart-summary --tools HASH                   the summary builder, onto the files now installed
  check [--wait SECONDS]                         read-only

README.md has the order, the limits and what each step proves.
"""
import argparse, json, os, re, shutil, stat, subprocess, sys, tempfile, time, types
from pathlib import Path, PurePosixPath

HERE = Path(__file__).resolve().parent
CHECKOUT = HERE.parents[1]

def load(name):
    """A sibling's exact source bytes, never a cached copy of them."""
    module = types.ModuleType(name); module.__file__ = str(HERE/name)
    exec(compile((HERE/name).read_bytes(), module.__file__, 'exec'), module.__dict__)
    return module

T = load('tier.py')
TOOLS = ('tier.py', 'runtime-node.py', 'link-check.mjs')
PLAN = 'proof-of-work-amo-tier-2500000-plan-v1'
HOLD = Path('/run/proofofwork-search-release.hold')
ENTRIES = ('server/proof-api.mjs', 'scripts/run-proof-indexer-worker.mjs', 'scripts/backfill-proof-indexer.mjs')
SEARCH = ('scripts/backfill-proof-search.mjs',)
IMPORT = re.compile(r'''(?:\b(?:import|export)\s+[^;]*?\bfrom\s*|\bimport\s*\(?\s*)['"](\.[^'"]+)['"]''')
GIT = {**T.ENV, 'GIT_CONFIG_NOSYSTEM': '1', 'GIT_CONFIG_GLOBAL': '/dev/null', 'GIT_OPTIONAL_LOCKS': '0',
    'HOME': '/nonexistent'}


def git(*args):
    return subprocess.run(['/usr/bin/git', '-c', 'safe.directory='+str(CHECKOUT), '-c', 'core.fsmonitor=false',
        '-C', str(CHECKOUT), *args], capture_output=True, timeout=120, env=GIT)

def committed(commit, name):
    """One file of a commit, or None when that commit has no such file."""
    listed = git('ls-tree', '-z', commit, '--', name)
    T.require(listed.returncode == 0, 'This checkout does not hold commit '+commit)
    if not listed.stdout: return None
    shown = git('cat-file', 'blob', commit+':'+name)
    T.require(shown.returncode == 0, 'Cannot read '+name+' from '+commit)
    return shown.stdout

def loaded(entries, read):
    """Every module these files reach through their imports, with its bytes."""
    found, todo = {}, list(entries)
    while todo:
        name = todo.pop()
        if name in found: continue
        found[name] = read(name)
        for relative in IMPORT.findall(found[name].decode()) if name.endswith(('.mjs', '.js')) else ():
            parts = list(PurePosixPath(name).parent.parts)
            for part in relative.split('/'):
                if part == '..': T.require(parts, 'An import leaves the runtime: '+name); parts.pop()
                elif part not in ('', '.'): parts.append(part)
            if parts and parts[-1].endswith(('.mjs', '.js', '.json')): todo.append('/'.join(parts))
    return found

def merge(name, present, base, release):
    """The installed bytes with exactly the change from base to release added."""
    with tempfile.TemporaryDirectory(dir=T.STATE) as folder:
        sides = [Path(folder)/side for side in ('installed', 'base', 'release')]
        for path, raw in zip(sides, (present, base, release)): T.write(path, raw)
        done = subprocess.run(['/usr/bin/git', 'merge-file', '-p', *map(str, sides)],
            capture_output=True, timeout=120, env=GIT)
    T.require(done.returncode == 0, 'The release does not merge cleanly into the installed '+name)
    return done.stdout

def installed_bytes(name): return T.safe_read(T.ROOT/name)

def lacking():
    """Loaded files without everything that the commits from EARLIER to BASE changed in them.

    A file that is not there counts as empty. The rest of the plan says so if no fix touches it."""
    def installed(name): return T.safe_read(T.ROOT/name, absent=True) or b''
    changed = git('diff', '--name-only', '--no-renames', '-z', T.EARLIER, T.BASE, '--')
    T.require(changed.returncode == 0, 'This checkout does not hold commit '+T.EARLIER)
    lacks = []
    for name in sorted(set(changed.stdout.decode().split('\0')) & set(loaded(ENTRIES, installed))):
        present, earlier, base = installed(name), committed(T.EARLIER, name), committed(T.BASE, name)
        try: held = present == base or None not in (earlier, base) and merge(name, present, earlier, base) == present
        except ValueError: held = False
        if not held: lacks.append(name)
    return lacks

def rehearse(folder, files):
    """Syntax-check these files and link the whole runtime with them in place, without running any of it.

    Returns every module of that runtime. Nothing outside `folder` is written."""
    tree = loaded(ENTRIES, lambda name: files[name] if name in files else installed_bytes(name))
    T.require(not set(files) & set(loaded(SEARCH, lambda name: tree.get(name) or installed_bytes(name))),
        'The Search process loads one of these files and no step here restarts it')
    for name, raw in tree.items(): T.keep(folder, 'tree', name, raw)
    checks = [['--check', str(folder/'tree'/name)] for name in files if name in tree]
    checks.append(['--experimental-vm-modules', '--no-warnings', str(HERE/'link-check.mjs'), str(folder/'tree'),
        *ENTRIES])
    for arguments in checks:
        done = subprocess.run([T.node(), *arguments], capture_output=True, timeout=180, env=T.ENV)
        T.require(done.returncode == 0,
            'The composed runtime fails its check: '+done.stderr[-1500:].decode(errors='replace'))
    shutil.rmtree(folder/'tree')
    return tree

def plan(commit, repair=None):
    """Capture what is installed and work out the exact bytes this release leaves there."""
    T.require(re.fullmatch('[0-9a-f]{40}', commit), 'Give the full 40-character commit')
    T.require(git('merge-base', '--is-ancestor', T.BASE, commit).returncode == 0,
        'This commit does not follow the installed base')
    info = T.STATE.parent.lstat()
    T.require(stat.S_ISDIR(info.st_mode) and info.st_uid == T.OWNER and not info.st_mode & 0o022,
        'Unsafe release folder')
    T.require(not T.open_run(), str(T.open_run())+', so no plan was made')
    files, active = T.installed()
    if repair:
        T.require(repair in T.FILES, 'Not a file of this tier: '+repair)
        T.require(active, 'This tier is not installed, so there is nothing to repair')
    else:
        T.require(not active, 'This tier is already installed; replace one file at a time with --repair')
        T.require_unset()
    T.private(T.STATE)
    lacks = [] if repair else lacking()
    T.require(not lacks, 'The runtime does not hold an earlier fix as this release has it: '+', '.join(lacks))
    rows, result, present = [], {}, {}
    for name in (repair,) if repair else T.FILES:
        raw = present[name] = T.safe_read(T.ROOT/name, absent=True)
        origin = (files.get(name) or {}).get('commit')  # of the installed copy; none: the base
        base, release = committed(origin or T.BASE, name), committed(commit, name)
        T.require(release is not None, 'The commit has no '+name)
        T.require(raw is not None or base is None, 'The runtime has no '+name)
        T.require(raw is None or base is not None or raw == release, 'The runtime already has another '+name)
        how = 'new' if raw is None else 'exact' if raw in (base, release) else 'merged'
        result[name] = merge(name, raw, base, release) if how == 'merged' else release
        rows.append({'path': name, 'how': how, 'before': None if raw is None else T.sha(raw),
            'after': T.sha(result[name]), 'commit': commit, 'previousCommit': origin,
            'owner': T.owner(T.ROOT/('server/proof-api.mjs' if raw is None else name))})
    T.require(any(row['before'] != row['after'] for row in rows), 'The runtime already has these bytes')
    folder = T.private(T.STATE/'plans'/(T.stamp()+'-'+commit[:12]))
    try:
        tree = rehearse(folder, result)
        if not repair:
            changed = git('diff', '--name-only', '--no-renames', '-z', T.BASE, commit, '--').stdout.decode().split('\0')
            different = sorted((set(changed) & set(tree)) ^ set(T.FILES))
            T.require(not different, 'The reviewed file list does not match this commit: '+', '.join(different))
        captured = {row['path']: row['before'] for row in rows}
        for name in {**loaded(ENTRIES, installed_bytes), **tree}:
            if name not in captured: captured[name] = T.sha(installed_bytes(name))
        for name in result:
            if present[name] is not None: T.keep(folder, 'before', name, present[name])
            T.keep(folder, 'after', name, result[name])
        raw = (json.dumps({'format': PLAN, 'commit': commit, 'base': T.BASE, 'repair': repair, 'rows': rows,
            'captured': captured, 'node': T.node(), 'modules': len(tree)}, indent=1, sort_keys=True)+'\n').encode()
        T.write(folder/'plan.json', raw); T.sync(folder)
    except BaseException:
        shutil.rmtree(folder); raise
    return {'ok': True, 'plan': str(folder/'plan.json'), 'sha256': T.sha(raw), 'tools': T.tools(*TOOLS),
        'commit': commit, 'repair': repair, 'capturedFiles': len(captured), 'linkedModules': len(tree),
        'files': [{key: row[key] for key in ('path', 'how', 'before', 'after')} for row in rows]}

def told(receipt):
    return {'ok': True, 'receipt': str(T.receipt_path(receipt)), 'operation': receipt['operation'],
        'files': receipt['sources'], 'apiFaults': receipt['apiFaults'], 'summaryBuilderNeedsRestart': True}

def install(path, pinned):
    with T.locked():
        T.recover()
        T.require(path.parent.parent == T.STATE/'plans', 'Not a plan of this tool')
        raw = T.safe_read(path); T.require(T.sha(raw) == pinned, 'The plan differs from the reviewed one')
        doc = json.loads(raw); repair = doc['repair']
        T.require(doc['format'] == PLAN and doc['base'] == T.BASE and doc['node'] == T.node(),
            'The plan was made for another runtime')
        T.require(T.installed()[1] == bool(repair), 'The tier was installed or restored since this plan was made')
        if not repair:
            T.require(not os.path.lexists(HOLD), 'Another release is in progress')
            T.require_unset()
            for name in (T.API, T.WORKER): T.running(name)
        state, sources = T.settings(), T.other_sources()

        def fence():
            for name, expected in doc['captured'].items():
                found = T.safe_read(T.ROOT/name, absent=True)
                T.require((None if found is None else T.sha(found)) == expected,
                    'Not the file that was captured, plan again: '+name)
            T.require(T.settings() == state and T.other_sources() == sources, 'A setting changed meanwhile')

        def verify(): T.require(T.effective() == T.environment(state), 'The API started with other settings')

        fence()
        return told(T.change('repair' if repair else 'install', doc['rows'], path.parent, fence, verify,
            commit=doc['commit'], planSha256=pinned))

def restore(path):
    """Put back what the install replaced. The files it added stay, named in the receipt: nothing loads them."""
    with T.locked():
        T.recover()
        files, active = T.installed()
        installs = [row for row in T.receipts() if row.get('installed') is True and row['operation'] == 'install']
        T.require(active and installs and path == T.receipt_path(installs[-1]),
            'Not the receipt of the install now in the runtime')
        T.require_unset()
        found = T.database()
        T.require(found['sealed'] is None, 'A sealed block carries this tier: only a forward repair is safe now')
        T.require(found['faces'] == 2, 'The listing check already names 2,500,000: run schema-node.py revert first')
        folder = T.private(T.STATE/'plans'/(T.stamp()+'-restore')); rows, result = [], {}
        for row in installs[-1]['rows'][::-1]:
            name = row['path']; raw = installed_bytes(name); new = row['before'] is None
            T.require(T.sha(raw) == files[name]['after'],
                'Another release changed this file since; undo that one first: '+name)
            back = raw if new else T.safe_read(Path(installs[-1]['custody'])/'before'/name)
            T.require(new or T.sha(back) == row['before'], 'Kept copy differs: '+name)
            T.keep(folder, 'before', name, raw); T.keep(folder, 'after', name, back)
            if back != raw: result[name] = back
            rows.append({'path': name, 'before': T.sha(raw), 'after': T.sha(back), 'owner': row['owner'],
                'commit': files[name]['commit'] if new else row['previousCommit']})
        rehearse(folder, result)
        sources = T.other_sources()

        def fence(): T.require(T.settings() is None and T.other_sources() == sources, 'A setting changed meanwhile')

        return told(T.change('restore', rows, folder, fence, lambda: None, restores=installs[-1]['id']))

def restart_summary():
    """Restart the builder and prove that the new process runs the installed files. Its first build needs a new block."""
    with T.locked():
        T.recover(); before = T.unit(T.BUILDER).get('MainPID')
        T.ctl('reset-failed', T.BUILDER); T.ctl('restart', T.BUILDER, timeout=180)
        T.require(T.wait(lambda: T.answer(8082, '/health').get('available') is True, T.START_SECONDS),
            'The summary builder does not answer, so the site can stay on an older block. '
            'Restore or repair the runtime, then restart it again')
        T.require(T.get(8082, '/api/v1/registry')[0] == 404, 'The process on the build port does not have the builder role')
        found = T.current_code()['processes'][T.BUILDER]
        T.require(found['startedAfterFiles'] and found['pid'] != before, 'The summary builder did not start anew')
        receipt = T.note('restart-summary', builder=found, bootId=T.boot_id())
    return {'ok': True, 'receipt': str(T.receipt_path(receipt)), 'builder': found}

def check(seconds=0):
    deadline = time.monotonic()+seconds
    while True:
        found = T.current_code()
        if not found['problems'] or time.monotonic() >= deadline: break
        time.sleep(10)
    status = T.tiers() or {}
    books = {face: {key: (status.get(name) or {}).get(key) for key in ('reasonCode', 'schemaReady', 'replayReady',
        'listingWritesEnabled')} for face, name in (('250000', 'expandedLiquidity'), ('2500000', 'expandedLiquidityV2'))}
    return {**found, 'ok': not found['problems'], 'tools': T.tools(*TOOLS), 'books': books}

def run(argv):
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    commands = parser.add_subparsers(dest='command', required=True)
    one = commands.add_parser('plan'); one.add_argument('--commit', required=True)
    one.add_argument('--repair', metavar='FILE')
    one = commands.add_parser('install'); one.add_argument('path', type=Path); one.add_argument('--sha256', required=True)
    one.add_argument('--tools', required=True)
    one = commands.add_parser('restore'); one.add_argument('path', type=Path); one.add_argument('--tools', required=True)
    commands.add_parser('restart-summary').add_argument('--tools', required=True)
    commands.add_parser('check').add_argument('--wait', type=int, default=0, metavar='SECONDS')
    args = parser.parse_args(argv)
    if args.command == 'plan': return plan(args.commit, args.repair)
    if args.command == 'check': return check(args.wait)
    T.require(args.tools == T.tools(*TOOLS), 'The tool files changed since this command was prepared')
    if args.command == 'install': return install(args.path, args.sha256)
    return restore(args.path) if args.command == 'restore' else restart_summary()

if __name__ == '__main__': raise SystemExit(T.main(run, sys.argv[1:]))
