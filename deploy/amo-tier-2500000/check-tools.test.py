#!/usr/bin/python3 -I
"""Fixture tests for the 2,500,000-proof node tools. No service, database, node or network is contacted.

The tools run whole, against one pretend machine in a temporary folder. Only what
they would start on the node is answered here; git and Node are the real ones."""
import contextlib, datetime, errno, fcntl, io, json, os, shlex, shutil, signal, subprocess, sys, tempfile, threading, time
import types, unittest
from pathlib import Path
from unittest.mock import patch

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[1]
OLD = REPO/'deploy/amo-forward-activation'
NODE = shutil.which('node')
RUN = subprocess.run

def load(path):
    module = types.ModuleType(path.stem); module.__file__ = str(path)
    exec(compile(path.read_bytes(), str(path), 'exec'), module.__dict__)
    return module

R, C, S, P = (load(HERE/name) for name in ('runtime-node.py', 'schema-node.py', 'settings-node.py', 'report-node.py'))
T = C.T = S.T = P.T = R.T
OVERLAY = load(REPO/'deploy/node-overlay-refresh.py')

# The check as PostgreSQL 16.15 printed it after each upgrade block of server/sql/proof-indexer-v1.sql.
TAIL = (" AND ((unit_amount_subatoms)::text ~ '^[1-9][0-9]*$'::text) AND (unit_amount_subatoms <= "
    "'210000000000000000000000'::numeric) AND (unit_price_sats = unit_face_proofs) AND (unit_minimum_price_sats > 0) "
    "AND (unit_minimum_price_sats <= unit_price_sats) AND ((listing_network_value_before_q8)::text ~ "
    "'^[1-9][0-9]*$'::text) AND ((listing_bond_contribution_q8)::text ~ '^[1-9][0-9]*$'::text) AND "
    "((listing_network_value_after_q8)::text ~ '^[1-9][0-9]*$'::text) AND (listing_network_value_after_q8 = "
    "(listing_network_value_before_q8 + listing_bond_contribution_q8)) AND (unit_amount_subatoms = "
    "trunc((((((unit_face_proofs)::numeric * (21000000)::numeric) * ('10000000000000000'::bigint)::numeric) * "
    "(100000000)::numeric) / listing_network_value_before_q8))) AND ((unit_minimum_price_sats)::numeric = "
    "ceil(((unit_amount_subatoms * listing_network_value_before_q8) / (((21000000)::numeric * "
    "('10000000000000000'::bigint)::numeric) * (100000000)::numeric))))))")
ONE = 'CHECK (((unit_face_proofs = 25000)'+TAIL
TWO = 'CHECK (((unit_face_proofs = ANY (ARRAY[25000, 250000]))'+TAIL
THREE = 'CHECK (((unit_face_proofs = ANY (ARRAY[25000, 250000, 2500000]))'+TAIL
PRINTED = {ONE: '7bbad419da0aacef179b978ddd03f9c5e5a269f8e1c8e3230ff6d689fc498ecc',
    TWO: '85f8ec2ddfb69cbe3ecb14f791d017ca6099891493d58bbd22f531bbffcbad71',
    THREE: '2a812eab8ebe59d166e2cc8427030ee9138a1ccb99663b445afb71aabdc26a02'}

SHARED, NEW, READER, INDEXER, SERVER = FILES = ('src/shared/protocol/workAmoExpandedLiquidity.mjs',
    'server/work-amo-expanded-liquidity-v2.mjs', 'server/db/proof-index-reader.mjs',
    'scripts/backfill-proof-indexer.mjs', 'server/proof-api.mjs')
OTHER, SEARCH, ADDED = 'server/other.mjs', 'scripts/backfill-proof-search.mjs', 'server/added.mjs'
SPACE = ''.join('// line %d\n' % n for n in range(8))
BASE = {'package.json': '{"type":"module"}\n', SHARED: 'export const FACES = [25000, 250000];\n',
    OTHER: 'export { other } from "./added.mjs";\n', ADDED: 'export const other = 1;\n',
    'scripts/run-proof-indexer-worker.mjs': 'export const worker = 1;\n',
    SEARCH: 'import { other } from "../server/other.mjs";\nexport const search = other;\n',
    READER: 'import { FACES } from "../../src/shared/protocol/workAmoExpandedLiquidity.mjs";\n'
        'export const read = FACES;\n'+SPACE+'export const tail = "base";\n',
    INDEXER: 'import { FACES } from "../src/shared/protocol/workAmoExpandedLiquidity.mjs";\n'
        'export const index = FACES;\n'+SPACE+'export const tail = "base";\n',
    SERVER: 'import { read } from "./db/proof-index-reader.mjs";\nimport { other } from "./other.mjs";\n'
        'export const api = [read, other];\n'+SPACE+'export const tail = "base";\n'}
# The commit before two fixes: one in a file of this tier, one in another file, with a module of its own.
EARLIER = {**{name: text for name, text in BASE.items() if name != ADDED}, OTHER: 'export const other = 1;\n',
    INDEXER: BASE[INDEXER].replace('// line 4\n', '// line 4, before the fix\n')}
TIER = 'import { model } from "%s/work-amo-expanded-liquidity-v2.mjs";\nexport const tier = model;\n'
RELEASE = {**BASE, SHARED: 'export const FACES = [25000, 250000, 2500000];\n',
    NEW: 'import { FACES } from "../src/shared/protocol/workAmoExpandedLiquidity.mjs";\nexport const model = FACES[2];\n',
    **{name: TIER % way + BASE[name] for name, way in ((READER, '..'), (INDEXER, '../server'), (SERVER, '.'))}}
# The node's own changes to three files, which no commit has.
RUNTIME = {name: text.replace('tail = "base"', 'tail = "production"') for name, text in BASE.items()}

PINS = {'txid': 'ab'*32, 'blockHeight': 980000, 'blockHash': 'cd'*32, 'blockTransactionIndex': 7, 'protocolVout': 1,
    'recordOrdinal': 0, 'registryPaymentVout': 0, 'firstEligibleBlockOffset': 144, 'firstEligibleTransactionIndex': 0}
FIRST = 980144
V2 = 'work-amo-expanded-liquidity-v2-'

# The API's own health function on made-up inputs: its status and body at the tip, behind it, and with one part down.
HEALTH = '''const { default: vm } = await import("node:vm"), text = fs.readFileSync(new URL("server/proof-api.mjs", R), "utf8");
const own = name => { const from = text.indexOf(name); return text.slice(from, text.indexOf("\\n}\\n", from) + 3); };
const hash = height => height.toString(16).padStart(64, "0"), count = { count: 5 }, answers = [];
for (const { tip, indexed, complete, down } of I) {
  const ok = name => async () => ({ ok: name !== down });
  const context = vm.createContext({ setTimeout, clearTimeout, AbortSignal, HEALTH_CHECK_TIMEOUT_MS: 9000, PROOF_INDEX_REQUIRED: true,
    PERSISTED_CACHE_DIR: "cache", MEMPOOL_BASE_MAINNET: "", PROOF_INDEX_HEALTH_MAX_AGE_MS: 1,
    proofIndexOperationalStatusPayload: async () => { if (down === "database") throw new Error(down); return { worker: {},
      indexedThroughBlock: indexed, readModels: { confirmedIds: count, confirmedTransfers: down === "models" ? {} : count },
      scan: { complete, tipHeight: tip, blockHash: hash(down === "checkpoint" ? 1 : indexed) } }; },
    proofIndexCanonicalStateMetaPayload: async () => ({ fault: { active: down === "fault" }, rebuild: {} }),
    canonicalRebuildTrustState: () => "complete", exactCoreNodeAuthority: () => down === "node" ? null : {},
    bitcoinRpc: async (method, [height]) => ({ ok: true, result: method === "getblockhash" ? hash(height)
      : { blocks: tip, bestblockhash: hash(tip) } }),
    fetchJson: async () => { if (down === "backend") throw new Error(down); return {}; },
    addressIndexHealthPayload: ok("addressIndex"), filesystemHealthPayload: ok("disk"), boundedHealthElectrumPayload: ok("electrum"),
    proofIndexWorkerExactTipReadiness: () => ({ ready: indexed === tip }), summarySnapshotCoversCanonicalReadModels: () => true });
  const body = await vm.runInContext(own("function promiseOutcomeWithin(") + own("async function loadHealthPayload()") + "loadHealthPayload()", context);
  answers.push([body.available ? 200 : 503, body]);
}
console.log(JSON.stringify(answers));'''

def fill(root, tree):
    for name, text in tree.items():
        path = root/name; path.parent.mkdir(parents=True, exist_ok=True); path.write_text(text); path.chmod(0o644)

def git(root, *args):
    who = {key+suffix: 'fixture' for key in ('GIT_AUTHOR_', 'GIT_COMMITTER_') for suffix in ('NAME', 'EMAIL')}
    done = RUN(['git', '-C', str(root), *args], capture_output=True, text=True, env={'PATH': os.environ['PATH'],
        'HOME': str(root), 'GIT_CONFIG_NOSYSTEM': '1', 'GIT_CONFIG_GLOBAL': '/dev/null', **who})
    if done.returncode: raise AssertionError(done.stderr)
    return done.stdout.strip()

def commit(root, tree):
    fill(root, tree); git(root, 'add', '-A'); git(root, 'commit', '-q', '--allow-empty', '-m', 'fixture')
    return git(root, 'rev-parse', 'HEAD')


class Off(BaseException):
    """A power cut: nothing after it runs, not even the put-back."""

def off(*args, **options): raise Off

class Pretend:
    """One machine: systemd, the journal, the API's answers, PostgreSQL and Bitcoin Core."""
    def __init__(self, folder):
        self.folder, self.calls, self.pid = folder, [], 100
        self.hook = lambda args: None    # may raise or change something before a systemctl call
        self.crash = lambda name: False  # whether a service ends right after its start
        self.live = self.ready = self.confirms = self.replays = True
        self.health = {}                 # the body of /health/live
        self.definition, self.printed, self.locked = TWO, None, False
        self.rows, self.sealed, self.height, self.tip = {'25000': 40, '250000': 9}, None, 980010, 980010
        self.builds, self.journal, self.loaded, self.environment = {}, None, {}, {}
        self.units = {name: {'WorkingDirectory': str(folder/'runtime'), 'UnitFileState': 'enabled'}
            for name in (T.API, T.WORKER, T.BUILDER, *T.GATEWAY, *T.AUTHORITY)}
        for name in self.units: self.begin(name)
        self.calls.clear()

    def begin(self, name):
        self.calls.append('start '+name); self.pid += 1
        if name == T.API: self.environment = dict(self.loaded)
        self.units[name].update(ActiveState='active', MainPID=str(self.pid), NRestarts='1' if self.crash(name) else '0',
            ExecMainStartTimestampMonotonic=str(time.monotonic_ns()//1000))

    def reload(self):
        """Every drop-in's settings, as the next start of the API gets them."""
        self.calls.append('daemon-reload'); self.loaded = {}
        for path in sorted(T.DROPIN.parent.glob('*.conf')):
            for line in path.read_text().splitlines()[1:]:
                name, value = shlex.split(line.partition('=')[2])[0].split('=', 1); self.loaded[name] = value

    def systemctl(self, *args):
        self.hook(args); verb, name = args[0], next((arg for arg in args[1:] if not arg.startswith('-')), None)
        if verb == 'show-environment': return 'LANG=C'
        if verb == 'daemon-reload': self.reload()
        if verb == 'restart' or verb == 'start' and self.units[name]['ActiveState'] != 'active': self.begin(name)
        if verb == 'stop':
            self.calls.append('stop '+name); self.units[name].update(ActiveState='inactive', MainPID='0')
        if verb != 'show': return ''
        keys = [arg.partition('=')[2] for arg in args if arg.startswith('--property=')]
        keys += [args[at+1] for at, arg in enumerate(args) if arg == '-p']
        node = '/opt/node-v24.18.0-linux-x64/bin/node'
        values = {**self.units[name], 'ExecStart': '{ path=%s ; argv[]=%s x ; }' % (node, node),
            'FragmentPath': str(self.folder/'api.service'), 'PassEnvironment': '', 'UnsetEnvironment': '',
            'DropInPaths': ' '.join(map(str, sorted(T.DROPIN.parent.glob('*.conf')))),
            'EnvironmentFiles': str(self.folder/'api.env')+' (ignore_errors=no)'}
        if '--value' in args: return values[keys[0]]
        # A socket unit has no process of its own.
        return '\n'.join(key+'='+values[key] for key in keys if key != 'MainPID' or not name.endswith('.socket'))

    def run(self, args, **options):
        """Answer what the tools would start on the node; run git and Node for real."""
        code, out, error = 0, '', ''
        if args[0] == '/usr/bin/systemctl': out = self.systemctl(*args[1:])
        elif args[0] == '/usr/bin/journalctl':
            self.asked = args; line = {'event': 'http-response-observation', 'route': T.BUILD_ROUTE, 'status': 200}
            built = [json.dumps(line)]*self.builds.get(args[-1].partition('=')[2], 0)
            out = '\n'.join(built if self.journal is None else self.journal)
        elif 'bitcoin' in args[:3]: out = self.core(*args[args.index('-rpcclienttimeout=30')+1:])
        elif 'postgres' in args[:3]:
            text = options['input'].decode()
            if any('default_transaction_read_only=on' in arg for arg in args): out = self.read(text)
            else: error = self.alter(text); code = 3 if error else 0
        else: return RUN([NODE, *args[1:]] if args[0] == T.node() else args, **options)
        if options.get('check') and code: raise subprocess.CalledProcessError(code, args)
        both = (out, error) if options.get('text') else (out.encode(), error.encode())
        return subprocess.CompletedProcess(args, code, *both)

    def read(self, text):
        assert text == T.DATABASE
        return json.dumps({'definition': self.definition, 'rows': self.rows,
            'newest': {'height': self.height, 'tier': self.sealed}})

    def alter(self, text):
        """One reviewed statement and the exact-text check behind it, kept or discarded together."""
        if self.locked: return 'psql:<stdin>:21: ERROR:  55P03: canceling statement due to lock timeout\n'
        statement, wanted = (C.REVERT, TWO) if text.startswith(C.REVERT) else (C.reviewed_block(), THREE)
        assert text == statement+C.EXACTLY % {**C.NAMES, 'wanted': wanted} and self.definition != wanted
        if (self.printed or wanted) != wanted: return 'ERROR:  P0001: the new check does not read as expected\n'
        self.calls.append('alter'); self.definition = wanted
        return ''

    def core(self, method, *params):
        sent = json.loads((self.folder/'transaction.json').read_text())
        if method == 'getblockhash': return PINS['blockHash'] if params == (str(PINS['blockHeight']),) else 'ee'*32
        if method == 'getblockchaininfo': found = {'blocks': self.tip, 'headers': self.tip, 'initialblockdownload': False}
        elif method == 'getblock': found = {'height': PINS['blockHeight'], 'hash': PINS['blockHash'],
            'tx': ['%064x' % n for n in range(7)]+[PINS['txid']]}
        else: found = sent if params[0] == PINS['txid'] else {'vout': [{}, {'scriptPubKey': {'hex': sent['authority']}}]}
        return json.dumps(found)

    def get(self, port, path):
        if self.units[T.API if port == 8081 else T.BUILDER]['ActiveState'] != 'active': return None, b''
        now = datetime.datetime.now(datetime.timezone.utc).isoformat().replace('+00:00', 'Z')
        if path == '/health/live': return 200 if self.live else 503, json.dumps(self.health).encode()
        if path == '/health':
            return 200 if self.ready else 503, json.dumps({'available': True, 'ready': self.ready,
                'indexedThroughBlock': self.height, 'checks': {'worker': {'lastSuccessAt': now}}}).encode()
        return (404, b'{}') if port == 8082 else (200, json.dumps({'workAmoV8': self.status()}).encode())

    def status(self):
        blank = {'declaration': None, 'schemaReady': False, 'replayReady': False, 'listingWritesEnabled': False}
        tier, setting = {**blank, 'reasonCode': V2+'declaration-unavailable'}, self.environment.get(T.PINS)
        if setting and self.confirms:
            pins = json.loads(setting); started = self.sealed == pins
            tier = {**blank, 'declaration': {**pins, 'model': 'work-amo-expanded-liquidity-v2'}, 'replayReady': started,
                'schemaReady': started, 'reasonCode': V2+('writes-paused' if started else 'before-boundary')}
        return {'expandedLiquidityV2': tier, 'expandedLiquidity': {**blank, 'declaration': {'txid': T.LIVE_250K},
            'schemaReady': True, 'replayReady': self.replays, 'listingWritesEnabled': True, 'reasonCode': ''}}


ANSWERS = {}  # what this repository's modules said, so each question starts Node only once

class ToolTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        store = tempfile.TemporaryDirectory(); cls.addClassCleanup(store.cleanup)
        cls.template = Path(store.name).resolve()/'checkout'; cls.template.mkdir(); git(cls.template, 'init', '-q')
        cls.earlier, cls.base, cls.release = (commit(cls.template, files) for files in (EARLIER, BASE, RELEASE))

    def setUp(self):
        temp = tempfile.TemporaryDirectory(); self.addCleanup(temp.cleanup); folder = Path(temp.name).resolve()
        self.folder, self.root, self.checkout = folder, folder/'runtime', folder/'checkout'
        shutil.copytree(self.template, self.checkout); fill(self.root, RUNTIME); self.original = self.files()
        (folder/'backups').mkdir(mode=0o755); (folder/'lock').touch(mode=0o600); (folder/'api.d').mkdir()
        fill(folder, {'api.service': '[Service]\nExecStart=x\n', 'api.env': 'SOMETHING=1\n'})
        self.accept({}); self.declare()
        for module, values in {T: {'ROOT': self.root, 'STATE': folder/'backups/amo-tier-2500000', 'LOCK': folder/'lock',
                'ACCEPTED': folder/'accepted.json', 'DROPIN': folder/'api.d'/T.DROPIN.name, 'OWNER': os.getuid(),
                'GROUP': os.getgid(), 'EARLIER': self.earlier, 'BASE': self.base, 'FILES': FILES, 'SETTLE_SECONDS': 0, 'START_SECONDS': 0,
                'FREE_BYTES': 0},
                R: {'CHECKOUT': self.checkout, 'HOLD': folder/'hold'}, S: {'CONFIRM_SECONDS': 0}}.items():
            for name, value in values.items(): self.patch(module, name, value)
        self.node, ask = Pretend(folder), T.ask

        def ask_repository(script, value=None):
            """The fixture runtime has no real modules; this repository has the ones to be installed."""
            question = script+json.dumps(value)
            if question not in ANSWERS:
                with patch.object(T, 'ROOT', REPO): ANSWERS[question] = ask(script, value)
            return ANSWERS[question]

        self.patch(T, 'ask', ask_repository); self.patch(T, 'get', self.node.get)
        self.patch(T, 'process_environment', lambda pid: self.seen(T.PREFIX))
        self.patch(subprocess, 'run', self.node.run)

    def patch(self, target, name, value):
        one = patch.object(target, name, value); one.start(); self.addCleanup(one.stop)

    def seen(self, prefix):
        return {name: value for name, value in self.node.environment.items() if name.startswith(prefix)}

    def files(self):
        return {str(path.relative_to(self.root)): path.read_bytes() for path in self.root.rglob('*') if path.is_file()}

    def text(self, name): return (self.root/name).read_text()

    def accept(self, files):
        rows = [{'path': name, 'sha256': value} for name, value in files.items()]
        fill(self.folder, {'accepted.json': json.dumps({'overlays': rows})})

    def declare(self, **changes):
        """The confirmed declaration as Bitcoin Core returns it."""
        text = changes.pop('text', S.APPROVED.read_bytes())
        scripts = ('76a914373fb7e4166289b3e09a82ac74c4d2c4dccdaa0288ac',
            (b'\x6a\x4d'+len(text).to_bytes(2, 'little')+text).hex(), '0014'+'11'*20)
        self.outputs = [{'value': value, 'scriptPubKey': {'hex': script}}
            for value, script in zip((0.00000546, 0, 0.5), scripts)]
        fill(self.folder, {'transaction.json': json.dumps({'txid': PINS['txid'], 'blockhash': PINS['blockHash'],
            'confirmations': 6, 'vin': [{'txid': 'aa'*32, 'vout': 1}], 'vout': self.outputs,
            'authority': '76a91499b91dd27a616a71c0a1e9db6a86ceb8cff284c588ac', **changes})})

    def refuses(self, words, call, *args, touched=False):
        """Refused with these words, the runtime as it was and, unless said otherwise, nothing even stopped."""
        files, calls = self.files(), len(self.node.calls)
        with self.assertRaisesRegex(ValueError, words): call(*args)
        self.assertEqual(self.files(), files)
        if not touched: self.assertEqual(self.node.calls[calls:], [])

    def command(self, module, *argv):
        """Exit code and printed object of one whole command."""
        with contextlib.redirect_stdout(io.StringIO()) as printed: code = T.main(module.run, list(map(str, argv)))
        return code, json.loads(printed.getvalue())

    def states(self): return {state['ActiveState'] for state in self.node.units.values()}

    def cut(self, call, *args, at=(T, 'settled')):
        """A run that a power cut ends at this point. The lock file does not survive it."""
        with patch.object(*at, off), patch.object(T, 'put_back', off): self.assertRaises(Off, call, *args)
        T.LOCK.unlink()

    def boot(self):
        """The machine starts again by itself, with the files as they are."""
        self.node.reload()
        for name in self.node.units: self.node.begin(name)
        self.build(); self.node.calls.clear()

    def install(self, ready):
        return self.command(R, 'install', ready[0], '--sha256', ready[1], '--tools', T.tools(*R.TOOLS))

    def restart_summary(self): return self.command(R, 'restart-summary', '--tools', T.tools(*R.TOOLS))

    def prepared(self, commit=None, repair=None):
        found = R.plan(commit or self.release, repair)
        return Path(found['plan']), found['sha256']

    def build(self): self.node.builds[self.node.units[T.BUILDER]['MainPID']] = 1

    def at(self, stage):
        """Take the pretend machine to one step of the runbook."""
        for step in ('installed', 'built', 'widened', 'pinned', 'started', 'open'):
            if step == 'installed': self.receipt = Path(R.install(*self.prepared())['receipt'])
            if step == 'built': R.restart_summary(); self.build()
            if step == 'widened': C.apply()
            if step == 'pinned': S.set_declaration(PINS)
            if step == 'started': self.node.sealed, self.node.height, self.node.tip = PINS, FIRST, FIRST
            if step == 'open': S.enable_writes()
            if step == stage: break
        self.node.calls.clear()


class RuntimeTests(ToolTest):
    def test_plan_says_how_each_file_is_made_and_changes_nothing(self):
        found = R.plan(self.release); folder = Path(found['plan']).parent
        self.assertEqual({row['path']: row['how'] for row in found['files']},
            {SHARED: 'exact', NEW: 'new', READER: 'merged', INDEXER: 'merged', SERVER: 'merged'})
        self.assertEqual((self.files(), self.node.calls), (self.original, []))
        self.assertEqual(sorted(path.name for path in folder.iterdir()), ['after', 'before', 'plan.json'])
        self.assertEqual(folder.stat().st_mode & 0o777, 0o700)
        merged = (folder/'after'/SERVER).read_text()
        self.assertIn('tail = "production"', merged); self.assertIn('export const tier = model', merged)

    def test_the_commands_install_check_and_restore(self):
        code, plan = self.command(R, 'plan', '--commit', self.release); self.assertEqual(code, 0)
        code, told = self.command(R, 'install', plan['plan'], '--sha256', plan['sha256'], '--tools', plan['tools'])
        self.assertEqual((code, told['operation'], told['summaryBuilderNeedsRestart']), (0, 'install', True))
        self.assertEqual({name for name, raw in self.files().items() if raw != self.original.get(name)}, set(FILES))
        self.assertEqual(self.node.calls, ['stop '+name for name in (*T.GATEWAY, T.WORKER, T.API)]
            +['start '+name for name in (T.API, T.WORKER, *T.GATEWAY)])
        self.assertEqual({(self.root/name).stat().st_mode & 0o777 for name in FILES}, {0o644})
        self.assertEqual(self.command(R, 'check')[0], 1)
        self.assertEqual(self.command(R, 'restart-summary', '--tools', plan['tools'])[0], 0)
        self.build(); self.assertEqual(self.command(R, 'check')[0], 0)
        self.assertEqual(self.command(R, 'restore', told['receipt'], '--tools', plan['tools'])[0], 0)
        self.assertEqual({name: self.files()[name] for name in self.original}, self.original)

    def test_the_overlay_refresh_accepts_the_receipt_of_every_change(self):
        def accepted(told, names):
            path = Path(told['receipt']); receipt = json.loads(path.read_text())
            self.assertEqual((receipt['installed'], receipt['rolledBack'], receipt['phase']), (True, False, 'done'))
            self.assertTrue(all({'path', 'before', 'after'} <= set(row) for row in receipt['sources']))
            self.assertEqual(OVERLAY.receipt_pins(receipt), {name: T.sha(self.files()[name]) for name in names})
            with patch.object(OVERLAY, 'EVIDENCE', self.folder/'backups'):
                self.assertEqual(OVERLAY.evidence_for(path, None), ([path], None))
        first = R.install(*self.prepared()); accepted(first, FILES)
        fixed = commit(self.checkout, {SHARED: RELEASE[SHARED]+'// fixed\n'})
        accepted(R.install(*self.prepared(fixed, SHARED)), [SHARED])
        accepted(R.restore(Path(first['receipt'])), FILES)
        self.assertEqual({name: self.files()[name] for name in self.original}, self.original, 'a repair is undone as well')

    def test_check_waits_for_every_process_and_its_first_work(self):
        self.assertIn('This tier has never been installed', R.check()['problems']); R.install(*self.prepared())
        self.assertEqual(R.check()['problems'], [T.BUILDER+' has not started since the files changed'])
        R.restart_summary()
        self.assertEqual(R.check()['problems'], ['The summary builder has not finished a build since it started'])
        self.build(); found = R.check()
        self.assertEqual((found['ok'], found['problems'], found['books']['250000']['replayReady']), (True, [], True))
        self.assertEqual(found['books']['2500000']['reasonCode'], V2+'declaration-unavailable')
        old = {'checks': {'worker': {'lastSuccessAt': '2026-01-01T00:00:00Z'}}}
        with patch.object(T, 'answer', lambda port, path: old):
            self.assertEqual(R.check()['problems'], ['The worker has not finished a cycle since it started'])

    def test_only_a_live_build_of_the_running_builder_counts(self):
        line = {'event': 'http-response-observation', 'route': T.BUILD_ROUTE, 'status': 200}
        others = ({'status': 503}, {'route': '/health'}, {'summaryClass': {'mode': 'stored-exact'}})
        self.node.journal = ['Listening', 'broken '+json.dumps(line), *(json.dumps({**line, **other}) for other in others)]
        self.assertEqual(T.builds('7', time.time()), 0)
        self.node.journal += [json.dumps({**line, 'summaryClass': {'mode': 'live-build'}}), json.dumps(line)]
        self.assertEqual(T.builds('7', time.time()), 2)
        self.assertEqual(self.node.asked[-2:], ['_SYSTEMD_UNIT='+T.BUILDER, '_PID=7'])

    def test_plan_refuses_a_release_that_cannot_be_installed_as_reviewed(self):
        cases = (('does not merge cleanly', {SERVER: RELEASE[SERVER].replace('tail = "base"', 'tail = "tier"')}),
            ('fails its check', {SERVER: 'export const = 1;\n'+RELEASE[SERVER]}),
            ('fails its check', {SERVER: 'import { missing } from "./other.mjs";\n'+RELEASE[SERVER]}),
            ('does not match this commit: '+OTHER, {OTHER: 'export const other = 2;\n'}))
        for words, change in cases:
            with self.subTest(words): self.refuses(words, R.plan, commit(self.checkout, {**RELEASE, **change}))
        fill(self.root, {SEARCH: 'import "../server/proof-api.mjs";\n'})
        self.refuses('Search process loads', R.plan, self.release)
        self.assertEqual(list((T.STATE/'plans').iterdir()), [], 'no half-made plan stays')
        self.refuses('full 40-character', R.plan, self.release[:12])
        git(self.checkout, 'checkout', '-q', '--orphan', 'elsewhere')
        self.refuses('does not follow the installed base', R.plan, commit(self.checkout, RELEASE))

    def test_plan_refuses_a_runtime_that_lacks_an_earlier_fix(self):
        lacks = 'does not hold an earlier fix as this release has it: '
        # Merging would leave the first one out unnoticed, and nothing else in a plan looks at the other two.
        for name, text in ((INDEXER, RUNTIME[INDEXER].replace('// line 4\n', '// line 4, before the fix\n')),
                (INDEXER, RUNTIME[INDEXER].replace('// line 4\n', '// line 4, another fix\n')),
                (OTHER, EARLIER[OTHER]), (ADDED, 'export const other = 0;\n')):
            with self.subTest(text):
                fill(self.root, {name: text}); self.refuses(lacks+name+'$', R.plan, self.release)
                fill(self.root, {name: RUNTIME[name]})
        (self.root/ADDED).unlink(); self.refuses(lacks+ADDED+'$', R.plan, self.release)
        self.patch(T, 'EARLIER', '0'*40); self.refuses('does not hold commit 0', R.plan, self.release)

    def test_plan_refuses_a_runtime_with_a_foreign_added_file_or_a_missing_one(self):
        fill(self.root, {NEW: 'export const model = 0;\n'}); self.refuses('already has another', R.plan, self.release)
        (self.root/NEW).unlink(); (self.root/SHARED).unlink(); self.refuses('The runtime has no', R.plan, self.release)

    def test_plan_and_install_refuse_while_a_declaration_is_configured_anywhere(self):
        ready = self.prepared()
        def both(words):
            self.refuses(words, R.plan, self.release); self.refuses(words, R.install, *ready)
        fill(T.DROPIN.parent, {T.DROPIN.name: T.render({'pins': PINS, 'enabled': False}).decode()})
        both('is configured; clear it first'); T.DROPIN.unlink()
        for name, usual in (('api.env', 'SOMETHING=1\n'), ('api.d/50-other.conf', '[Service]\n')):
            fill(self.folder, {name: T.PINS+'={}\n'}); both('already set in .*'+name); fill(self.folder, {name: usual})
        self.node.environment = {T.PINS: '{}'}; both('still runs with settings'); self.node.environment = {}
        self.assertTrue(R.install(*ready)['ok'])

    def test_install_refuses_anything_but_the_reviewed_plan_on_the_captured_runtime(self):
        path, pinned = ready = self.prepared(); self.refuses('differs from the reviewed', R.install, path, '0'*64)
        for name in (SERVER, OTHER):
            fill(self.root, {name: RUNTIME[name]+'// changed\n'})
            self.refuses('Not the file that was captured, plan again: '+name, R.install, *ready)
            fill(self.root, {name: RUNTIME[name]})
        fill(self.root, {NEW: '// foreign\n'}); self.refuses('Not the file that was captured', R.install, *ready)
        (self.root/NEW).unlink(); (self.folder/'hold').touch(); self.refuses('Another release', R.install, *ready)
        (self.folder/'hold').unlink()
        with patch.dict(self.node.units[T.WORKER], ActiveState='failed'):
            self.refuses('is not running', R.install, *ready)
        with open(T.LOCK) as held:
            fcntl.flock(held, fcntl.LOCK_EX); self.refuses('Another node operation', R.install, *ready)
        kept = path.parent/'after'/SERVER; raw = kept.read_bytes(); kept.write_bytes(raw+b'//\n')
        self.refuses('Kept copy differs', R.install, *ready, touched=True); kept.write_bytes(raw)
        self.assertTrue(R.install(*ready)['ok']); self.refuses('installed or restored since', R.install, *ready)
        self.refuses('already installed', R.plan, self.release); self.refuses('Not a file of this tier', T.target, OTHER)

    def test_a_command_prepared_for_other_tool_bytes_stops(self):
        for module, *argv in ((R, 'restart-summary'), (C, 'apply'), (C, 'revert'), (S, 'enable-writes'), (S, 'clear')):
            self.refuses('tool files changed', module.run, [*argv, '--tools', '0'*64])

    def test_a_failed_start_puts_everything_back_and_the_same_plan_installs_afterwards(self):
        ready, new = self.prepared(), lambda: 'tier' in self.text(SERVER)
        def refuse_start(args):
            if args[:2] == ('start', T.WORKER) and new(): raise ValueError('start failed')
        faults = (('stopped again right after its start', self.node, 'crash', lambda name: name == T.API and new()),
            ('restarted right after its start', time, 'sleep', lambda seconds: self.node.begin(T.API)),
            ('start failed', self.node, 'hook', refuse_start),
            (r'did not become healthy \(status 503\).* not healthy yet \(status 503\)', self.node, 'live', False))
        for words, target, name, value in faults:
            with self.subTest(words):
                with patch.object(target, name, value): self.refuses(words, R.install, *ready, touched=True)
                self.assertEqual(self.states(), {'active'}); last = T.receipts()[-1]
                self.assertEqual((last['installed'], last['rolledBack'], last['phase']), (False, True, 'put-back'))
                self.assertEqual(last['apiFaults'], ['status 503'] if name == 'live' else [])
                with self.assertRaisesRegex(ValueError, 'did not complete'): OVERLAY.receipt_pins(last)
        self.assertEqual(T.unfinished(), []); code, told = self.install(ready)
        self.assertEqual((code, 'putBackFirst' in told), (0, False))

    def test_a_restarted_authority_or_a_changed_file_puts_everything_back(self):
        ready = self.prepared()
        def core_restarts(args):
            if args[:2] == ('start', T.WORKER): self.node.units[T.AUTHORITY[0]]['MainPID'] = '9'
        self.node.hook = core_restarts; self.refuses('restarted meanwhile', R.install, *ready, touched=True)
        def another_change(args):
            if args[:2] == ('stop', T.API): fill(self.root, {OTHER: 'export const other = 3;\n'})
        self.node.hook = another_change
        with self.assertRaisesRegex(ValueError, 'Not the file that was captured'): R.install(*ready)
        self.assertEqual(self.text(SERVER), RUNTIME[SERVER])

    def test_an_install_cut_off_anywhere_is_put_back_by_the_next_run_which_can_then_complete(self):
        ready, replace, unlink, moved = self.prepared(), os.replace, Path.unlink, []
        def second_switch(old, new):
            moved.append(Path(new).is_relative_to(self.root))
            return off() if sum(moved) == 2 else replace(old, new)
        def leftover(path, **options): return off() if '.amo-tier-' in path.name else unlink(path, **options)
        for target, name, value in ((T, 'stop_apps', off), (T, 'place', off), (os, 'replace', second_switch),
                (Path, 'unlink', leftover), (T, 'start_apps', off), (T, 'settled', off)):
            def cut():
                moved.clear()
                with patch.object(target, name, value), patch.object(T, 'put_back', off):
                    self.assertRaises(Off, R.install, *ready)
                T.LOCK.unlink()
            with self.subTest(name):
                cut(); self.assertIn('An interrupted run is still to be put back', T.current_code()['problems'])
                self.refuses('interrupted run is still to be put back, so no plan', R.plan, self.release)
                code, told = self.install((ready[0], '0'*64))
                self.assertEqual((code, self.files(), T.unfinished()), (1, self.original, []), 'put back before anything else')
                self.assertEqual((len(told['putBackFirst']), told['error']), (1, 'The plan differs from the reviewed one'))
                cut(); code, told = self.install(ready); self.assertEqual((code, len(told['putBackFirst'])), (0, 1))
                self.assertEqual((set(self.files()), T.LOCK.stat().st_mode & 0o777), ({*self.original, NEW}, 0o600))
                R.restore(Path(told['receipt'])); shutil.rmtree(T.STATE/'receipts'); (self.root/NEW).unlink()

    def test_a_stop_signal_puts_everything_back_whatever_the_tool_is_waiting_for(self):
        ready, before = self.prepared(), {kind: signal.getsignal(kind) for kind in (signal.SIGTERM, signal.SIGHUP, signal.SIGINT)}
        # The last read of an authority service is the last step of all; its first one comes before anything is stopped.
        for kind, step, turn in ((signal.SIGTERM, ('stop', T.WORKER), 1), (signal.SIGHUP, ('start', T.API), 1),
                (signal.SIGINT, ('show', T.AUTHORITY[-1]), 2)):
            seen = []
            def signalled(args):
                """The signal comes while a real child process runs, as systemctl does."""
                if args[:2] != step or seen.append(args) or len(seen) != turn: return
                threading.Timer(.1, os.kill, (os.getpid(), kind)).start(); RUN(['/usr/bin/sleep', '.3'], timeout=9)
            with self.subTest(step=step):
                self.node.hook = signalled
                self.refuses('Stopped by signal %d.*are back;' % kind, R.install, *ready, touched=True)
                self.assertEqual((self.states(), {one: signal.getsignal(one) for one in before}), ({'active'}, before))
                self.assertEqual('changedMonotonicUsec' in T.receipts()[-1], step != ('stop', T.WORKER), 'it stops at the next step')

    def test_a_stop_signal_ends_a_long_wait_for_an_answer(self):
        self.at('widened'); self.node.confirms, pauses, nap = False, [], time.sleep
        def pause(seconds):
            """Python waits for a slow child process with the same sleep, at most .05 seconds at a time."""
            if seconds < 1: return nap(seconds)
            pauses.append(seconds); os.kill(os.getpid(), signal.SIGTERM)
        with patch.object(S, 'CONFIRM_SECONDS', 60), patch.object(time, 'sleep', pause):
            self.refuses('Stopped by signal 15.*are back;', S.set_declaration, PINS, touched=True)
        self.assertEqual((pauses, T.DROPIN.exists()), ([5], False))

    def test_a_put_back_is_not_cut_short_by_a_stop_signal(self):
        arrived, ready = [], self.prepared(); before = signal.signal(signal.SIGHUP, lambda *_: arrived.append(1))
        self.addCleanup(signal.signal, signal.SIGHUP, before); self.cut(R.install, *ready)
        self.node.hook = lambda args: args[0] in ('stop', 'start') and os.kill(os.getpid(), signal.SIGHUP)
        code, told = self.restart_summary()
        self.assertEqual((code, len(told['putBackFirst']), self.files(), arrived), (0, 1, self.original, []))

    def test_a_put_back_whose_api_stays_silent_is_no_success_and_is_not_repeated(self):
        self.cut(R.install, *self.prepared()); self.node.live = False; code, told = self.restart_summary()
        self.assertRegex(told['error'], r'interrupted run is back, but the API is not healthy yet \(status 503\)')
        self.assertEqual((code, len(told['putBackFirst']), 'stillToPutBack' in told), (1, 1, False))
        self.node.live = True; code, told = self.restart_summary(); self.assertEqual((code, 'putBackFirst' in told), (0, False))

    def test_a_put_back_whose_worker_ends_at_once_is_still_open(self):
        self.cut(R.install, *self.prepared()); begin = self.node.begin
        def dies(name): begin(name); name == T.WORKER and self.node.units[name].update(ActiveState='activating', MainPID='0')
        with patch.object(self.node, 'begin', dies): code, told = self.restart_summary()
        self.assertEqual((code, told['error']), (1, T.WORKER+' is not running from the runtime'))
        self.assertEqual((len(told['stillToPutBack']), told['services'][T.WORKER]), (1, 'activating'))
        code, told = self.restart_summary(); self.assertEqual((code, len(told['putBackFirst']), self.states()), (0, 1, {'active'}))

    def test_a_put_back_waits_for_an_api_that_needs_a_while(self):
        self.cut(R.install, *self.prepared()); self.node.live, pauses = False, []
        def pause(seconds): pauses.append(seconds); self.node.live = len(pauses) == 3
        with patch.object(T, 'START_SECONDS', 60), patch.object(time, 'sleep', pause): code, told = self.restart_summary()
        self.assertEqual((code, len(told['putBackFirst']), pauses), (0, 1, [2, 2, 2]))

    def test_a_full_disk_never_leaves_the_services_down(self):
        ready, write = self.prepared(), T.write
        with patch.object(T, 'FREE_BYTES', 2**80): self.refuses('Less than 1 GiB is free; nothing was changed', R.install, *ready)
        for fit in (1, 2, 3):  # the last one is the save that would call the run done
            saved = []; self.restart_summary()
            def full(path, raw, owner=None):
                if path.parent.name == 'receipts' and (saved.append(path) or len(saved) > fit):
                    raise OSError(errno.ENOSPC, 'No space left on device')
                write(path, raw, owner)
            with patch.object(T, 'write', full): code, told = self.install(ready)
            self.assertRegex(told['error'], 'are back, but this cannot be recorded: .*No space left')
            self.assertEqual((code, len(told['stillToPutBack']), self.files(), self.states()), (1, 1, self.original, {'active'}))
        code, told = self.install(ready); self.assertEqual((code, len(told['putBackFirst'])), (0, 1))

    def test_a_last_receipt_that_is_already_in_place_lets_the_change_stand(self):
        ready, sync = self.prepared(), T.sync
        def fails(folder):
            if folder.name == 'receipts' and T.receipts()[-1]['phase'] == 'done': raise OSError(errno.EROFS, 'Read-only file system')
            sync(folder)
        with patch.object(T, 'sync', fails): code, told = self.install(ready)
        self.assertEqual((code, T.installed()[1], self.text(SERVER) != RUNTIME[SERVER], self.states()), (0, True, True, {'active'}))
        self.assertTrue(R.restore(Path(told['receipt']))['ok'], 'the receipt and the runtime agree')

    def test_the_kept_copies_and_their_folders_are_on_disk_before_anything_stops(self):
        path, pinned = self.prepared(); plan, synced, sync = path.parent, set(), T.sync
        def noted(folder): sync(folder); self.node.calls or synced.add(folder)
        with patch.object(T, 'sync', noted): R.install(path, pinned)
        self.assertLessEqual({T.STATE, plan.parent, plan, *(one for one in plan.rglob('*') if one.is_dir())}, synced)

    def test_a_run_still_at_work_is_not_called_interrupted(self):
        self.cut(R.install, *self.prepared()); T.LOCK.touch(mode=0o600)
        with open(T.LOCK) as held:
            fcntl.flock(held, fcntl.LOCK_EX); code, told = self.restart_summary()
            self.assertEqual((code, told), (1, {'ok': False, 'errorClass': 'ValueError',
                'error': 'Another node operation is running; nothing was changed'}))
            self.assertIn('Another node operation is running', R.check()['problems'])
            self.refuses('Another node operation is running, so no plan', R.plan, self.release)
        self.assertIn('An interrupted run is still to be put back', R.check()['problems'])

    def test_the_lock_has_to_be_a_private_file_of_its_own(self):
        T.LOCK.chmod(0o644); self.refuses('Unsafe operations lock', R.restart_summary); T.LOCK.unlink()
        (self.folder/'elsewhere').touch(mode=0o600); T.LOCK.symlink_to(self.folder/'elsewhere')
        self.assertRaises(OSError, R.restart_summary)

    def test_an_index_that_is_catching_up_is_no_failed_start_but_anything_else_is(self):
        parts = ('node', 'database', 'backend', 'addressIndex', 'electrum', 'disk', 'checkpoint', 'fault')
        behind = {'tip': FIRST+20, 'indexed': FIRST, 'complete': False}
        with patch.object(T, 'ROOT', REPO):
            found = T.ask(HEALTH, [{**behind, 'indexed': FIRST+20, 'complete': True}, {**behind, 'complete': True}, behind,
                *({**behind, 'down': part} for part in parts), {**behind, 'complete': True, 'down': 'models'}])
        def faults(answer):
            with patch.object(T, 'get', lambda port, path: answer): return T.faults()
        self.assertEqual([status for status, body in found], [200, 200]+[503]*10)
        named = [faults((status, json.dumps(body).encode())) for status, body in found]
        self.assertEqual(named, [[], [], ['catching up'], ['node', 'catching up'], ['index'], ['backend', 'catching up'],
            ['addressIndex', 'catching up'], ['electrum', 'catching up'], ['disk', 'catching up']]+[['index']]*3)
        self.assertEqual([T.up(one) for one in named], [True]*3+[False]*9)
        fine = json.dumps(found[0][1]).encode(); answers = ((None, b''), (503, b''), (503, b'{}'), (503, b'[]'), (503, fine), (404, b'{}'))
        self.assertEqual([faults(answer) for answer in answers], [['no answer'], *[['status 503']]*4, ['status 404']])
        self.at('installed'); self.node.live, self.node.health = False, found[2][1]
        self.assertTrue(R.restore(self.receipt)['ok'], 'a runtime that is only behind counts as started')

    def test_closing_list_clearing_and_a_repair_work_beside_another_fault_but_cause_none(self):
        """Something else makes the API unhealthy. What these three change is still kept, and the answer says so."""
        self.at('open'); restart_worker = ('start', T.WORKER)
        fixed = commit(self.checkout, {**RELEASE, NEW: RELEASE[NEW]+'// fixed\n'})
        steps = ((S.disable_writes, ()), (S.clear, (True,)), (lambda: R.install(*self.prepared(fixed, NEW)), ()))
        for call, args in steps:
            before, settings = self.files(), T.settings()
            def breaks(args):
                if args[:2] == restart_worker: self.node.live = False
            with patch.object(self.node, 'hook', breaks):
                self.refuses('did not become healthy.*are back, but the API is not healthy yet', call, *args, touched=True)
            self.assertEqual((self.files(), T.settings()), (before, settings), 'it was healthy before, so the change is suspect')
            told = call(*args); self.assertEqual((told['ok'], told['apiFaults']), (True, ['status 503'])); self.node.live = True
            self.assertEqual(T.receipts()[-1]['phase'], 'done')
        self.assertEqual((T.settings(), self.text(NEW)), (None, RELEASE[NEW]+'// fixed\n'))

    def test_beside_another_fault_a_change_may_add_none(self):
        behind, mute = 'catching up', ['no answer']
        for before, good, bad in (([], ([], [behind]), (['electrum'], ['index'], ['status 500'], mute)),
                (['electrum'], ([], [behind], ['electrum'], ['electrum', behind]), (['disk'], ['electrum', 'index'], ['status 500'], mute)),
                (['index'], ([], [behind], ['index']), (['disk'], ['status 500'])), ([behind], ([], [behind]), (['disk'], ['status 500'])),
                (['status 500'], ([], ['disk'], ['status 500'], ['status 404']), (mute,)), (mute, ([], ['disk'], ['status 500']), (mute,))):
            for after in (*good, *bad):
                with patch.object(T, 'faults', lambda: after): self.assertIs(T.available(before), after in good, (before, after))
        self.at('open'); after = ['status 500']  # and it counts what was wrong before the stop
        with patch.object(T, 'faults', lambda: after if 'stop '+T.API in self.node.calls else ['electrum']):
            self.refuses(r'did not become healthy \(status 500\)', S.disable_writes, touched=True)
            self.node.calls.clear(); after = ['electrum']; self.assertEqual(S.disable_writes()['apiFaults'], ['electrum'])

    def test_an_api_that_does_not_even_answer_is_never_good_enough(self):
        self.at('open'); self.node.live, get = False, self.node.get
        with patch.object(T, 'get', lambda port, path: (None, b'') if path == '/health/live' else get(port, path)):
            self.refuses(r'did not become healthy \(no answer\)', S.disable_writes, touched=True)

    def test_a_put_back_overwrites_no_foreign_bytes_stays_open_and_says_what_is_down(self):
        path, pinned = self.prepared()
        def meddle(args):
            if args[:2] == ('start', T.API): fill(self.root, {READER: '// foreign\n'}); raise ValueError('start failed')
        self.node.hook = meddle
        for _ in range(2):
            code, told = self.command(R, 'install', path, '--sha256', pinned, '--tools', T.tools(*R.TOOLS))
            self.assertEqual((code, told['error']), (1, 'Unexpected bytes, nothing overwritten: '+READER))
            self.assertEqual((len(told['stillToPutBack']), told['services'][T.API]), (1, 'inactive'))
            self.assertEqual((self.text(READER), T.receipts()[-1]['recoveryIncomplete']), ('// foreign\n', True))

    def test_foreign_bytes_do_not_take_healthy_services_down(self):
        self.cut(R.install, *self.prepared(), at=(T, 'stop_apps')); self.boot()
        fill(self.root, {READER: '// another release\n'}); code, told = self.restart_summary()
        self.assertEqual((code, told['error']), (1, 'Unexpected bytes, nothing overwritten: '+READER))
        self.assertEqual((self.states(), self.node.calls), ({'active'}, []))

    def test_install_and_restore_can_alternate(self):
        for turn in range(3):
            new = RELEASE[NEW]+'// turn %d\n' % turn; kept = self.files().get(NEW, new.encode())
            told = R.install(*self.prepared(commit(self.checkout, {**RELEASE, NEW: new})))
            self.assertEqual(self.text(NEW), new); R.restore(Path(told['receipt']))
            self.assertEqual(self.files(), {**self.original, NEW: kept}, 'an added file stays, unused')
            self.assertIn('This tier has been restored to the previous runtime', R.check()['problems'])
            self.refuses('Not the receipt', R.restore, Path(told['receipt'])); self.assertTrue(R.restart_summary()['ok'])

    def test_a_failed_restore_leaves_the_tier_installed(self):
        self.at('installed'); self.node.crash = lambda name: name == T.API and 'tier' not in self.text(SERVER)
        self.refuses('stopped again', R.restore, self.receipt, touched=True); self.assertTrue(T.installed()[1])

    def test_restore_refuses_once_the_check_is_widened_the_pins_are_set_or_a_block_is_sealed(self):
        self.at('built'); restore = lambda: R.restore(self.receipt)
        self.refuses('Not the receipt', R.restore, self.receipt.with_name('other.json'))
        C.apply(); self.refuses('already names 2,500,000', restore)
        for definition in (THREE, TWO):
            with patch.multiple(self.node, sealed=PINS, definition=definition): self.refuses('only a forward repair', restore)
        S.set_declaration(PINS); self.refuses('clear it first', restore); S.clear(False); C.revert()
        now = self.text(READER); fill(self.root, {READER: now+'// later release\n'})
        self.refuses('Another release changed this file since', restore); fill(self.root, {READER: now})
        self.node.units[T.API].update(ActiveState='failed', MainPID='0')
        self.assertTrue(restore()['ok'], 'a runtime that no longer starts can be restored')

    def test_repair_replaces_one_file_after_activation_and_keeps_settings_and_overlay(self):
        self.refuses('nothing to repair', R.plan, self.release, SERVER); self.at('open')
        fixed = commit(self.checkout, {**RELEASE, SHARED: RELEASE[SHARED]+'// fixed\n',
            SERVER: RELEASE[SERVER].replace('tier = model', 'tier = [model]')})
        for name, how in ((SERVER, 'merged'), (SHARED, 'exact')):
            before = self.files(); found = R.plan(fixed, name)
            self.assertEqual([(row['path'], row['how']) for row in found['files']], [(name, how)])
            R.install(Path(found['plan']), found['sha256'])
            self.assertEqual({key for key, raw in self.files().items() if raw != before.get(key)}, {name})
            self.assertEqual(self.node.environment[T.SWITCH], '1')
        self.assertIn('tail = "production"', self.text(SERVER)); self.assertIn('tier = [model]', self.text(SERVER))
        self.assertEqual(R.check()['problems'], [T.BUILDER+' has not started since the files changed'])
        self.refuses('already has these bytes', R.plan, fixed, SHARED)
        self.refuses('Not a file of this tier', R.plan, fixed, OTHER)
        ready = self.prepared(commit(self.checkout, {SERVER: 'export const broken = 1;\n'+RELEASE[SERVER]}), SERVER)
        self.node.crash = lambda name: name == T.API and 'broken' in self.text(SERVER)
        self.refuses('stopped again', R.install, *ready, touched=True)

    def test_repair_starts_services_that_were_already_down(self):
        self.at('installed'); ready = self.prepared(commit(self.checkout, {NEW: RELEASE[NEW]+'// fixed\n'}), NEW)
        given_up = {T.API, T.WORKER}
        for name in given_up: self.node.units[name].update(ActiveState='failed', MainPID='0')
        def start_limit(args):
            if args[0] == 'reset-failed': given_up.difference_update(args)
            if args[0] == 'start' and args[1] in given_up: raise ValueError('start request repeated too quickly')
        self.node.hook = start_limit; self.assertTrue(R.install(*ready)['ok'])
        self.assertEqual({self.node.units[name]['ActiveState'] for name in (T.API, T.WORKER)}, {'active'})

    def test_a_later_release_of_one_file_counts_only_with_its_exact_accepted_bytes(self):
        self.at('installed'); later = self.text(SERVER)+'// later release\n'; other = ['Not the installed bytes: '+SERVER]
        def now(text, accepted):
            fill(self.root, {SERVER: text}); self.accept({SERVER: T.sha(accepted.encode())})
            self.node.begin(T.API); self.node.begin(T.WORKER); R.restart_summary(); self.build()
            return T.current_code()
        self.assertEqual(now(later, 'other bytes')['problems'], other); found = now(later, later)
        self.assertEqual((found['problems'], found['files'][SERVER]), ([], 'replaced by an accepted release'))
        self.assertEqual(now(RUNTIME[SERVER], RUNTIME[SERVER])['problems'], other, 'the bytes from before never count')

    def test_restarting_the_builder_proves_a_new_process_with_the_builder_role(self):
        self.at('installed'); told = R.restart_summary(); answers = self.node.get
        self.assertEqual((told['builder']['startedAfterFiles'], self.node.calls), (True, ['start '+T.BUILDER]))
        for answer, words in (((None, b''), 'Restore or repair'),
                ((200, b'{"available":true}'), 'does not have the builder role')):
            with patch.object(T, 'get', lambda port, path: answer if port == 8082 else answers(port, path)):
                self.refuses(words, R.restart_summary, touched=True)


class SchemaTests(ToolTest):
    def test_the_check_texts_the_runtime_accepts_and_the_reviewed_block(self):
        for text, expected in PRINTED.items(): self.assertEqual(T.sha((text+'\n').encode()), expected)
        self.assertEqual((C.widened(TWO), C.widened(ONE)), (THREE, ONE))
        self.assertEqual([T.accepts(text) for text in (ONE, TWO, THREE)],
            [[True, False, False], [True, True, False], [True, True, True]])
        self.assertIn("'(unit_face_proofs IN (25000, 250000, 2500000))'", C.reviewed_block())
        changed = C.SQL.read_text().replace('(25000, 250000, 2500000))', '(25000, 2500000))')
        fill(self.folder, {'changed.sql': changed})
        with patch.object(C, 'SQL', self.folder/'changed.sql'):
            self.refuses('differs from the reviewed', C.reviewed_block)

    def test_apply_and_revert_change_the_check_and_nothing_else(self):
        self.at('built'); files, rows, tools = self.files(), dict(self.node.rows), T.tools(*C.TOOLS)
        code, found = self.command(C, 'check')
        self.assertEqual((code, found['faces'], found['runtimeAcceptsThreeFaces'], found['problems']), (0, 2, True, []))
        self.assertEqual(self.command(C, 'apply', '--tools', tools)[1]['faces'], 3)
        self.refuses('already names three', C.apply)
        self.assertEqual(self.command(C, 'revert', '--tools', tools)[1]['faces'], 2)
        self.refuses('already names two', C.revert)
        self.assertEqual((self.node.rows, self.files(), self.node.calls), (rows, files, ['alter', 'alter']))
        self.assertEqual([row['operation'] for row in T.receipts()[-2:]], ['schema-apply', 'schema-revert'])

    def test_apply_refuses_until_every_process_runs_the_new_code(self):
        self.refuses('never been installed', C.apply); self.at('installed')
        self.refuses(T.BUILDER+' has not started', C.apply); R.restart_summary()
        self.refuses('has not finished a build', C.apply); self.build()
        for name in (T.API, T.WORKER):
            with patch.dict(self.node.units[name], ExecMainStartTimestampMonotonic='5'):
                self.refuses(name+' has not started', C.apply)
        self.assertEqual(self.node.definition, TWO); self.assertTrue(C.apply()['ok'])

    def test_apply_refuses_a_runtime_that_would_call_the_wider_check_unready(self):
        self.at('built')
        for answer in ([False, True, True], [True, False, True], [True, True, False]):
            with patch.object(T, 'accepts', lambda text: answer):
                self.refuses('would call the wider check unready', C.apply)

    def test_a_check_that_would_read_differently_is_never_kept(self):
        self.at('built'); self.node.printed = THREE.replace('250000,', '250001,')
        self.refuses('does not read as expected', C.apply); self.assertEqual(self.node.definition, TWO)

    def test_a_lock_timeout_changes_nothing_and_says_to_try_again(self):
        self.at('built'); words = 'Nothing was changed; try again'
        with patch.object(self.node, 'locked', True): self.refuses(words, C.apply)
        C.apply()
        with patch.object(self.node, 'locked', True): self.refuses(words, C.revert)
        self.assertEqual((self.node.definition, T.receipts()[-1]['operation']), (THREE, 'schema-apply'))

    def test_revert_refuses_rows_of_the_face_a_started_tier_and_configured_pins(self):
        self.at('widened')
        with patch.dict(self.node.rows, {'2500000': 1}): self.refuses('2,500,000 row exists', C.revert)
        with patch.object(self.node, 'sealed', PINS): self.refuses('has to stay', C.revert)
        S.set_declaration(PINS); self.refuses('clear it first', C.revert); S.clear(False)
        self.assertTrue(C.revert()['ok'])

    def test_a_change_that_cannot_be_recorded_is_still_called_done(self):
        self.at('built'); write = T.write
        def full(path, raw, owner=None):
            if path.parent.name == 'receipts': raise OSError(errno.ENOSPC, 'No space left on device')
            write(path, raw, owner)
        for verb, printed, again in (('apply', THREE, 'already names three faces'), ('revert', TWO, 'already names two faces')):
            with patch.object(T, 'write', full): code, told = self.command(C, verb, '--tools', T.tools(*C.TOOLS))
            self.assertRegex(told['error'], '^schema-%s is done, but this cannot be recorded: .*No space left' % verb)
            self.assertEqual((code, self.node.definition, 'stillToPutBack' in told), (1, printed, False))
            self.refuses(again, getattr(C, verb))

    def test_every_statement_has_short_limits_and_a_read_cannot_write(self):
        seen = []
        def record(args, **options): seen.append(' '.join(args)); return subprocess.CompletedProcess(args, 0, b'{}', b'')
        with patch.object(subprocess, 'run', record): T.sql('SELECT 1'); T.sql('SELECT 1', write=True)
        for line in seen: self.assertRegex(line, 'lock_timeout=5000 -c statement_timeout=60000.* --single-transaction ')
        self.assertEqual(['default_transaction_read_only=on' in line for line in seen], [True, False])


class SettingsTests(ToolTest):
    def test_the_whole_order_from_pins_to_an_open_list_and_back(self):
        self.at('widened'); tools = ('--tools', T.tools(*S.TOOLS))
        code, told = self.command(S, 'set-declaration', '--pins', json.dumps(PINS), *tools)
        self.assertEqual((code, told['firstEligibleBlock'], told['blocksAhead'], told['confirmations']), (0, FIRST, 134, 6))
        self.assertEqual(self.node.environment, {T.PINS: json.dumps(PINS, separators=(',', ':')), T.SWITCH: '0'})
        self.assertLess(self.node.calls.index('daemon-reload'), self.node.calls.index('start '+T.API))
        self.refuses('clear it first', S.set_declaration, PINS); self.refuses('already closed', S.disable_writes)
        self.refuses('has not started', S.enable_writes)
        self.node.sealed, self.node.height, self.node.tip = PINS, FIRST, FIRST
        self.assertEqual((self.command(S, 'enable-writes', *tools)[0], self.node.environment[T.SWITCH]), (0, '1'))
        self.refuses('already open', S.enable_writes); self.refuses('Close List first', S.clear, True)
        self.assertEqual((self.command(S, 'disable-writes', *tools)[0], self.node.environment[T.SWITCH]), (0, '0'))
        self.assertIn('The tier has started', self.command(S, 'clear', *tools)[1]['error'])
        self.assertTrue(T.DROPIN.exists())
        self.assertEqual(self.command(S, 'clear', '--tier-has-started', *tools)[0], 0)
        self.assertEqual((T.DROPIN.exists(), self.node.environment), (False, {}))
        self.assertTrue(S.set_declaration(PINS)['ok'], 'a started tier takes its own declaration again at any distance')

    def test_the_settings_file_holds_only_the_two_names_and_survives_systemd_quoting(self):
        raw = T.render({'pins': PINS, 'enabled': False}).decode()
        values = dict(shlex.split(line.partition('=')[2])[0].split('=', 1) for line in raw.splitlines()[1:])
        self.assertEqual(set(values), {'WORK_AMO_TIER_2500000_DECLARATION', 'WORK_AMO_TIER_2500000_WRITES_ENABLED'})
        self.assertEqual((json.loads(values[T.PINS]), values[T.SWITCH]), (PINS, '0'))
        for wrong in (raw+'Environment=X=1\n', raw.replace('=0\n', '=2\n'), raw.replace(',"', ', "'), '[Service]\n'):
            fill(T.DROPIN.parent, {T.DROPIN.name: wrong}); self.refuses('not written by this tool', T.settings)
        fill(T.DROPIN.parent, {T.DROPIN.name: raw}); T.DROPIN.chmod(0o600)
        self.refuses('not written by this tool', T.settings)

    def test_only_this_tiers_names_are_ever_read_from_a_process(self):
        values = {T.PINS: '{}', T.SWITCH: '0', 'WORK_AMO_EXPANDED_LIQUIDITY_WRITES_ENABLED': '1', 'SECRET': 'x'}
        with subprocess.Popen(['/usr/bin/sleep', '60'], env=values) as process:
            try: found = load(HERE/'tier.py').process_environment(str(process.pid))
            finally: process.kill()
        self.assertEqual(found, {T.PINS: '{}', T.SWITCH: '0'})

    def test_pins_come_from_the_transaction_and_the_installed_verifier(self):
        code, found = self.command(S, 'pins', '--txid', PINS['txid'])
        self.assertEqual((code, found['pins'], found['firstEligibleBlock'], found['blocksNeeded']), (0, PINS, FIRST, 36))
        for words, change in (('not confirmed', {'blockhash': None}), ('does not accept', {'vout': self.outputs[1:]}),
                ('does not accept', {'authority': '00'}), ('does not accept', {'vout': self.outputs[:1]})):
            with self.subTest(change=list(change)):
                self.declare(**change); self.refuses(words, S.pins, PINS['txid'])
        # A whole, valid record of this tier, but with a delay nobody approved.
        later = S.APPROVED.read_bytes().replace(b'\nfirstEligibleBlockOffset=144\n', b'\nfirstEligibleBlockOffset=145\n')
        self.declare(text=later); self.refuses('does not accept .* as the approved declaration', S.pins, PINS['txid'])
        with patch.object(S, 'APPROVED', self.folder/'other.txt'):
            S.APPROVED.write_bytes(later); self.assertEqual(S.pins(PINS['txid'])['firstEligibleBlock'], FIRST+1)
        self.declare(); core = self.node.core
        def moved(method, *params): return 'ff'*32 if method == 'getblockhash' else core(method, *params)
        with patch.object(self.node, 'core', moved): self.refuses('not in the active chain', S.pins, PINS['txid'])

    def test_set_declaration_refuses_wrong_pins_and_a_first_block_that_is_too_close(self):
        self.at('widened')
        for words, change in (('not the pins of that transaction', {'protocolVout': 2}), ('Wrong declaration pin', {'x': 1}),
                ('Malformed', {'blockHash': 'zz'}), ('cannot belong', {'firstEligibleBlockOffset': 1}),
                ('is a 250,000-proof declaration', {'txid': T.LIVE_250K})):
            self.refuses(words, S.set_declaration, {**PINS, **change})
        for tip, ahead in ((FIRST-35, 35), (FIRST+1, -1)):
            self.node.tip = tip
            self.refuses('980144 is %d blocks away and 36 are needed' % ahead, S.set_declaration, PINS)
        self.node.tip = FIRST-36
        with patch.object(self.node, 'sealed', {**PINS, 'txid': 'ef'*32}): self.refuses('needed', S.set_declaration, PINS)
        self.assertTrue(S.set_declaration(PINS)['ok'])

    def test_set_declaration_refuses_before_the_new_code_or_the_wider_check(self):
        self.refuses('never been installed', S.set_declaration, PINS); self.at('built')
        self.refuses('does not name 2,500,000 yet', S.set_declaration, PINS); C.apply(); (self.root/SERVER).touch()
        self.refuses('has not started since the files changed', S.set_declaration, PINS)

    def test_a_closed_site_entrance_stays_closed_but_is_named_and_stops_every_step_forward(self):
        words, fault = 'No visitor can reach the API: '+T.GATEWAY[0]+' is not active', ['site entrance closed']
        @contextlib.contextmanager
        def closed(state='inactive'):
            for name in T.GATEWAY: self.node.units[name].update(ActiveState=state, MainPID='0')
            yield
            self.assertEqual({self.node.units[name]['ActiveState'] for name in T.GATEWAY} & {'active'}, set())
            for name in T.GATEWAY: self.node.begin(name)
        self.at('built')
        for state in ('inactive', 'failed'):
            with closed(state): self.assertEqual(R.check()['problems'], [words]); self.refuses(words, C.apply)
        C.apply(); self.assertEqual((R.check()['problems'], S.show()['apiFaults']), ([], []))
        with closed(): self.refuses(words, S.set_declaration, PINS); self.assertEqual(S.show()['apiFaults'], fault)
        S.set_declaration(PINS); self.node.sealed, self.node.height, self.node.tip = PINS, FIRST, FIRST
        with closed(): self.refuses(words, S.enable_writes)
        S.enable_writes()
        with closed():  # the way back stays open
            with patch.object(self.node, 'crash', lambda name: name == T.API and self.node.environment[T.SWITCH] == '0'):
                self.refuses(r'are back, but the API is not healthy yet \(site entrance closed\)', S.disable_writes, touched=True)
            self.assertEqual(S.disable_writes()['apiFaults'], fault); self.assertEqual(S.clear(True)['apiFaults'], fault)
        self.assertEqual(S.set_declaration(PINS)['apiFaults'], [])

    def test_a_declaration_the_api_does_not_confirm_is_taken_out_again(self):
        self.at('widened'); self.node.confirms = False
        self.refuses('did not confirm this declaration.*are back', S.set_declaration, PINS, touched=True)
        self.assertEqual((T.DROPIN.exists(), self.node.environment, T.unfinished()), (False, {}, []))

    def test_a_failed_or_interrupted_switch_returns_the_previous_settings(self):
        self.at('started'); before = T.DROPIN.read_bytes()
        crash = lambda name: name == T.API and self.node.environment.get(T.SWITCH) == '1'
        with patch.object(self.node, 'crash', crash): self.refuses('stopped again.*are back', S.enable_writes, touched=True)
        with patch.object(self.node, 'reload', lambda: None):
            self.refuses('did not start with exactly these settings.*are back', S.enable_writes, touched=True)
        self.assertEqual((T.DROPIN.read_bytes(), self.node.environment[T.SWITCH]), (before, '0')); S.enable_writes()
        self.cut(S.disable_writes, at=(T, 'start_apps'))
        code, told = self.command(S, 'disable-writes', '--tools', T.tools(*S.TOOLS))
        self.assertEqual((code, len(told['putBackFirst']), self.node.environment[T.SWITCH]), (0, 1, '0'))

    def test_an_interrupted_run_takes_its_pins_out_again_unless_the_tier_has_started_with_them(self):
        self.at('widened'); enable = lambda: self.command(S, 'enable-writes', '--tools', T.tools(*S.TOOLS))
        self.cut(S.set_declaration, PINS); self.boot(); code, told = enable()
        self.assertEqual((code, told['error'], len(told['putBackFirst'])), (1, 'No declaration of this tier is configured', 1))
        self.cut(S.set_declaration, PINS); self.boot()
        self.node.sealed, self.node.height, self.node.tip = PINS, FIRST+20, FIRST+20; code, told = enable()
        self.assertEqual((code, len(told['keptFirst']), 'putBackFirst' in told), (0, 1, False))
        self.assertEqual((T.unfinished(), self.node.environment[T.SWITCH]), ([], '1'))

    def test_a_started_tier_that_keeps_its_pins_also_gets_its_services_back(self):
        """The run is killed without a reboot, so only the next command can start what it had stopped."""
        self.at('started'); S.clear(True); ctl, pinned = T.ctl, json.dumps(PINS, separators=(',', ':'))
        def unread(*args, **options): return off() if args[0] == 'daemon-reload' else ctl(*args, **options)
        def by_hand(): self.node.begin(T.API)
        def signalled(args): args[0] in ('stop', 'start') and os.kill(os.getpid(), signal.SIGHUP)
        arrived = []; self.addCleanup(signal.signal, signal.SIGHUP, signal.signal(signal.SIGHUP, lambda *_: arrived.append(1)))
        for name, value, meanwhile in (('ctl', unread, None), ('ctl', unread, by_hand), ('start_apps', off, None),
                ('open_gateway', off, None), ('settled', off, None)):
            with self.subTest(name, meanwhile=meanwhile):
                with patch.object(T, name, value), patch.object(T, 'put_back', off): self.assertRaises(Off, S.set_declaration, PINS)
                if meanwhile: meanwhile(); self.assertEqual(self.node.environment, {}, 'started without the pins')
                with patch.object(self.node, 'hook', signalled): code, told = self.restart_summary()
                self.assertEqual((code, len(told['keptFirst']), self.states(), T.unfinished()), (0, 1, {'active'}, []))
                self.assertEqual(arrived, [], 'a stop signal does not cut this short')
                self.assertEqual(self.node.environment[T.PINS], pinned); self.build(); S.clear(True)
        with patch.object(T, 'start_apps', off), patch.object(T, 'put_back', off): self.assertRaises(Off, S.set_declaration, PINS)
        self.node.live = False; code, told = self.restart_summary(); self.assertEqual((code, len(told['keptFirst'])), (1, 1))
        self.assertRegex(told['error'], r'The pins of the interrupted run stay, but the API is not healthy yet \(status 503\)')
        self.node.live = True; code, told = self.restart_summary(); self.assertEqual((code, 'keptFirst' in told), (0, False))

    def test_enable_needs_the_sealed_tier_a_ready_answer_and_the_wider_check(self):
        self.at('started')
        for words, change in (('has not started', {'sealed': {**PINS, 'txid': 'ef'*32}}), ('has not started', {'sealed': None}),
                ('does not report the tier as ready', {'confirms': False}), ('does not name 2,500,000', {'definition': TWO})):
            with patch.multiple(self.node, **change): self.refuses(words, S.enable_writes)
        self.assertTrue(S.enable_writes()['ok'])

    def test_clear_refuses_a_started_tier_and_what_cannot_be_told(self):
        self.at('pinned'); self.node.tip, self.node.height = FIRST, FIRST-2
        self.refuses('cannot be told whether the tier has started', S.clear, False); self.node.height = FIRST-1
        def seals_meanwhile(args):
            if args[:2] == ('stop', T.GATEWAY[0]): self.node.sealed, self.node.height = PINS, FIRST
        with patch.object(self.node, 'hook', seals_meanwhile):
            self.refuses('The tier has started.*are back', S.clear, False, touched=True)
        self.assertTrue(T.DROPIN.exists()); self.node.sealed, self.node.height = None, FIRST-1
        self.assertTrue(S.clear(False)['ok'], 'a first eligible block that cannot be sealed may go on without the tier')
        self.refuses('No declaration of this tier', S.clear, False)

    def test_the_250000_pause_switch_works_beside_this_settings_file(self):
        self.at('open'); switch, helper = load(OLD/'settings-node.py'), load(OLD/'scoped-node.py')
        live = T.DROPIN.with_name(switch.DROPIN.name); mine = T.DROPIN.read_bytes()
        def write(h, state): fill(live.parent, {live.name: switch.render(state['pins'], state['enabled']).decode()})
        def read(h=None): return switch.parse(live.read_bytes()), switch.sha(live.read_bytes())
        write(None, {'pins': {**PINS, 'txid': T.LIVE_250K, 'firstEligibleBlockOffset': 36}, 'enabled': True})
        self.node.reload(); self.node.begin(T.API)
        request = {'operation': 'disable-writes', 'expectedCurrentSha256': read()[1]}
        # As in that switch's own tests, only its two root-owned file steps are replaced.
        with patch.multiple(switch, DROPIN=live, read_current=read, publish=write,
                process_environment=lambda pid: self.seen(switch.PREFIX)), patch.object(helper, 'ROOT', self.root):
            told = switch.apply(vars(helper), request, lambda receipt: None)
        self.assertEqual((told['complete'], self.node.environment[switch.SWITCH]), (True, '0'))
        self.assertEqual((T.DROPIN.read_bytes(), self.node.environment[T.SWITCH]), (mine, '1'), 'this tier stays open')
        paused = live.read_bytes(); self.assertTrue(S.disable_writes()['ok'])
        self.assertEqual((live.read_bytes(), self.node.environment[T.SWITCH]), (paused, '0'), 'and closes on its own')


class ReportTests(ToolTest):
    def failed(self):
        before = self.files(), list(self.node.calls), T.receipts(); code, found = self.command(P)
        self.assertEqual((self.files(), self.node.calls, T.receipts()), before, 'the report changes nothing')
        failed = [row['check'] for row in found['checks'] if not row['ok']]
        self.assertEqual((found['go'], code), (not failed, 1 if failed else 0))
        return failed

    def test_go_only_while_every_check_holds_before_the_first_eligible_block(self):
        self.assertEqual(len(self.failed()), 5); self.at('widened'); self.assertEqual(len(self.failed()), 3)
        S.set_declaration(PINS); self.node.tip = self.node.height = FIRST-3; self.assertEqual(self.failed(), [])
        for words, change in (('read and verified', {'confirms': False}), ('names three faces', {'definition': TWO}),
                ('run the installed files', {'builds': {}}), ('250,000 book', {'replays': False}),
                ('at the tip', {'ready': False}), ('still ahead', {'tip': FIRST, 'height': FIRST}),
                ('still ahead', {'sealed': PINS})):
            with self.subTest(words, **change), patch.multiple(self.node, **change):
                self.assertIn(words, ' '.join(self.failed()))
        for change in ({'reasonCode': V2+'readiness-unavailable'}, {'declaration': {**PINS, 'protocolVout': 2}}):
            status = self.node.status(); status['expandedLiquidityV2'].update(change)
            with patch.object(self.node, 'status', lambda: status): self.assertIn('read and verified', ' '.join(self.failed()))
        with patch.dict(self.node.units[T.GATEWAY[0]], ActiveState='inactive'): self.assertIn('visitors can reach', ' '.join(self.failed()))
        with patch.object(self.node, 'core', lambda *args: '['): self.assertTrue(self.failed(), 'no answer is never a go')
        self.assertEqual(self.failed(), [])
        fill(T.DROPIN.parent, {T.DROPIN.name: T.render({'pins': PINS, 'enabled': True}).decode()})
        self.node.reload(); self.node.begin(T.API); self.assertIn('List closed', ' '.join(self.failed()))


class RepositoryTests(unittest.TestCase):
    """The reviewed list and copies against this repository."""
    def test_the_file_list_is_every_loaded_file_this_change_touches(self):
        if RUN(['git', '-C', str(REPO), 'cat-file', '-e', T.BASE+'^{commit}'], capture_output=True).returncode:
            self.skipTest('no history here')
        listed = str((HERE/'tier.py').relative_to(REPO)); names = ('diff', '--name-only', '--no-renames', T.BASE)
        # Uncommitted work is judged as it lies here, later history by the first commit that has all of this change.
        if git(REPO, 'status', '--porcelain', '--', listed, *T.FILES):
            added = git(REPO, 'ls-files', '--others', '--exclude-standard')
            changed = (git(REPO, *names, '--')+'\n'+added).splitlines(); read = lambda name: (REPO/name).read_bytes()
        else:
            since = git(REPO, 'log', '-1', '--format=%H', '--', listed); read = lambda name: R.committed(whole, name)
            for whole in (since, *git(REPO, 'rev-list', '--reverse', since+'..HEAD').splitlines()):
                changed = git(REPO, *names, whole, '--').splitlines()
                if set(T.FILES) <= set(changed): break
        self.assertEqual(sorted(set(changed) & set(R.loaded(R.ENTRIES, read))), sorted(T.FILES))
        self.assertFalse(set(R.loaded(R.SEARCH, read)) & set(T.FILES), 'the Search process needs no restart')
        for at, name in enumerate(T.FILES):
            self.assertFalse(set(T.FILES[at+1:]) & set(R.loaded([name], read)), name+' stands before a file it imports')

    def test_only_the_api_reads_the_two_settings_and_the_worker_never_loads_it(self):
        read = lambda name: (REPO/name).read_bytes(); everything = R.loaded(R.ENTRIES, read)
        for setting in (T.PINS, T.SWITCH):
            self.assertEqual([name for name, raw in everything.items() if setting.encode() in raw], ['server/proof-api.mjs'])
        self.assertNotIn('server/proof-api.mjs', R.loaded(R.ENTRIES[1:], read))

    def test_the_link_check_is_the_reviewed_copy_and_the_drop_in_sorts_between_its_neighbours(self):
        self.assertEqual((HERE/'link-check.mjs').read_bytes(), (OLD/'link-check.mjs').read_bytes())
        self.assertLess(load(OLD/'settings-node.py').DROPIN.name, T.DROPIN.name)
        self.assertLess(T.DROPIN.name, load(REPO/'deploy/node-summary-build-units.py').ROLE_NAME)

    def test_waiting_ends_with_the_answer_or_the_limit(self):
        clock, asked = [0.0], []
        def sleep(seconds): clock[0] += seconds
        with patch.object(time, 'monotonic', lambda: clock[0]), patch.object(time, 'sleep', sleep):
            self.assertTrue(T.wait(lambda: asked.append(1) or len(asked) == 3, 100, 5)); self.assertEqual(clock[0], 10)
            self.assertFalse(T.wait(lambda: False, 20, 5)); self.assertEqual(clock[0], 30)

    def test_the_commands_refuse_anyone_but_isolated_root(self):
        if os.getuid() == 0: self.skipTest('running as root')
        for name, *arguments in (('runtime-node.py', 'check'), ('schema-node.py', 'check'), ('settings-node.py', 'show'),
                ('report-node.py',)):
            done = RUN([sys.executable, '-I', '-B', str(HERE/name), *arguments], capture_output=True, text=True)
            self.assertEqual((done.returncode, json.loads(done.stdout)['error']),
                (1, 'Run as root with /usr/bin/python3 -I -B'))


if __name__ == '__main__': unittest.main()
