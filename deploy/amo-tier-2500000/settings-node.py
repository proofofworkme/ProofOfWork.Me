#!/usr/bin/python3 -I
"""This tier's two settings on the public API: the declaration pins and the List switch.

  show                                               read-only
  pins --txid TXID                                   read-only; derives and verifies the pins of a confirmed declaration
  set-declaration --pins JSON --tools HASH           List stays closed
  enable-writes --tools HASH                         once a sealed block carries the declaration
  disable-writes --tools HASH
  clear [--tier-has-started] --tools HASH            the flag is for recovery only

They live in one systemd drop-in that belongs to this tool. Only the public API
reads them: the worker asks the API to verify each block, and the summary builder
serves no route that reaches them, so neither gets a copy.
"""
import argparse, json, sys, types
from pathlib import Path

HERE = Path(__file__).resolve().parent

def load(name):
    """A sibling's exact source bytes, never a cached copy of them."""
    module = types.ModuleType(name); module.__file__ = str(HERE/name)
    exec(compile((HERE/name).read_bytes(), module.__file__, 'exec'), module.__dict__)
    return module

T = load('tier.py')
TOOLS = ('tier.py', 'settings-node.py')
# The one text the owner approves. A valid declaration with another delay is not it.
APPROVED = HERE.parents[1]/'declarations/work-amo-expanded-liquidity-v2.txt'
# About six hours: time for a failed restart, a one-file repair and the go / no-go report.
MARGIN = 36
CONFIRM_SECONDS = 600
VERIFY = '''
const d = await import(R+"server/work-amo-expanded-liquidity-v2.mjs");
const c = await import(R+"server/canonical-op-return.mjs");
const { WORK_AMO_LISTING_REGISTRY_SCRIPT } = await import(R+"src/shared/protocol/workAmoExpandedLiquidity.mjs");
const { transaction, block, index, approved } = I;
let protocolVout, terms, registryPaymentVout;
for (const [vout, output] of transaction.vout.entries()) {
  const text = c.canonicalProtocolCandidateFromOutput(output)?.text ?? "";
  const number = key => Number(text.match(new RegExp(`^${key}=([0-9]+)$`, "mu"))?.[1]);
  const found = { firstEligibleBlockOffset: number("firstEligibleBlockOffset"),
    firstEligibleTransactionIndex: number("firstEligibleTransactionIndex") };
  if (text === approved && text === d.expandedLiquidityV2DeclarationRecord(found)) { protocolVout = vout; terms = found; }
  if (output.scriptpubkey === WORK_AMO_LISTING_REGISTRY_SCRIPT && output.value >= 546) registryPaymentVout = vout;
}
const position = { txid: transaction.txid, blockHeight: block.height, blockHash: block.hash };
console.log(JSON.stringify(d.verifyExpandedLiquidityV2Declaration(
  { ...position, ...terms, blockTransactionIndex: index, protocolVout, recordOrdinal: 0, registryPaymentVout },
  { transaction, canonicalBlock: block, canonicalHash: block.hash, indexedPosition: { ...position, blockIndex: index } })));
'''


def declaration(txid):
    """Pins and confirmations of one declaration, from Bitcoin Core and the installed runtime's own verifier."""
    raw = T.core('getrawtransaction', txid, 1)
    T.require(raw.get('blockhash') and raw.get('confirmations', 0) > 0, 'This transaction is not confirmed')
    block = T.core('getblock', raw['blockhash'], 1)
    T.require(T.core('getblockhash', block['height']) == block['hash'], 'Its block is not in the active chain')
    spent = raw['vin'][0]; parent = T.core('getrawtransaction', spent['txid'], 1)
    authority = parent['vout'][spent['vout']]['scriptPubKey']['hex']
    transaction = {'txid': txid, 'vin': [{'prevout': {'scriptpubkey': authority}}],
        'status': {'confirmed': True, 'block_height': block['height'], 'block_hash': block['hash']},
        'vout': [{'scriptpubkey': out['scriptPubKey']['hex'], 'value': int(out['value']*100000000)} for out in raw['vout']]}
    found = T.ask(VERIFY, {'transaction': transaction, 'index': block['tx'].index(txid),
        'block': {key: block[key] for key in ('height', 'hash', 'tx')}, 'approved': APPROVED.read_text()})
    T.require(found, 'The installed runtime does not accept this transaction as the approved declaration of this tier')
    return T.exact_pins({key: found[key] for key in T.PIN_KEYS}), raw['confirmations']

def reported(pins):
    """This tier's status in the API, once the API itself has read and verified exactly these pins."""
    status = (T.tiers() or {}).get('expandedLiquidityV2') or {}
    return status if {key: (status.get('declaration') or {}).get(key) for key in T.PIN_KEYS} == pins else None

def ready():
    """What every step forward needs: this tier's code in every process, an open site and the wider check in place."""
    problems = T.current_code()['problems']
    T.require(not problems, 'The node is not ready for this step: '+'; '.join(problems))
    found = T.database()
    T.require(found['faces'] == 3, 'The listing check does not name 2,500,000 yet: run schema-node.py apply first')
    return found

def switch(operation, state, still=lambda: None, verify=lambda: None, **details):
    """Write or remove the settings file and restart the API and worker on it.

    `still` asks again, once nothing can index a block any more, what the command relied on."""
    sides = {'before': T.safe_read(T.DROPIN, absent=True), 'after': None if state is None else T.render(state)}
    folder = T.private(T.STATE/'plans'/(T.stamp()+'-'+operation))
    for side, raw in sides.items():
        if raw is not None: T.keep(folder, side, str(T.DROPIN), raw)
    row = {'path': str(T.DROPIN), 'owner': [T.OWNER, T.GROUP, 0o644],
        **{side: None if raw is None else T.sha(raw) for side, raw in sides.items()}}
    sources = T.other_sources()

    def fence(): T.require(T.other_sources() == sources, 'Another setting changed meanwhile'); still()

    def check():
        T.require(T.effective() == T.environment(state), 'The API did not start with exactly these settings')
        verify()

    receipt = T.change(operation, [row], folder, fence, check, **details)
    return {'ok': True, 'receipt': str(T.receipt_path(receipt)), 'operation': operation, 'configured': state,
        'apiFaults': receipt['apiFaults']}

def set_declaration(pins):
    pins = T.exact_pins(pins)
    with T.locked():
        T.recover(); T.require_unset(); found = ready()
        derived, confirmations = declaration(pins['txid'])
        T.require(derived == pins, 'These are not the pins of that transaction')
        first = T.first_height(pins); ahead = first-T.tip()
        # After a start the same declaration may be set again: the sealed blocks already name it.
        T.require(found['sealed'] == pins or (found['sealed'] is None and ahead >= MARGIN),
            'The first eligible block %d is %d blocks away and %d are needed. '
            'Leave the pins unset and sign a new declaration' % (first, ahead, MARGIN))

        def verify():
            T.require(T.wait(lambda: reported(pins), CONFIRM_SECONDS, 5), 'The API did not confirm this declaration')

        result = switch('set-declaration', {'pins': pins, 'enabled': False}, verify=verify, firstEligibleBlock=first)
    return {**result, 'confirmations': confirmations, 'firstEligibleBlock': first, 'blocksAhead': ahead}

def enable_writes():
    with T.locked():
        T.recover(); state = T.configured()
        T.require(not state['enabled'], 'List is already open')
        T.require(ready()['sealed'] == state['pins'], 'The tier has not started: no sealed block carries this declaration')
        status = T.wait(lambda: reported(state['pins']), T.START_SECONDS, 5) or {}
        T.require(status.get('replayReady') is True and status.get('schemaReady') is True,
            'The API does not report the tier as ready: '+str(status.get('reasonCode') or 'no answer'))
        return switch('enable-writes', {**state, 'enabled': True})

def disable_writes():
    with T.locked():
        T.recover(); state = T.configured()
        T.require(state['enabled'], 'List is already closed')
        return switch('disable-writes', {**state, 'enabled': False})

def clear(started):
    with T.locked():
        T.recover(); state = T.configured(); first = T.first_height(state['pins'])
        T.require(not state['enabled'], 'Close List first with disable-writes')

        def not_started():
            if started: return
            found = T.database()
            T.require(found['sealed'] is None,
                'The tier has started. A replay across block %d reads these pins again, so they stay' % first)
            T.require(T.tip() < first or (found['sealedHeight'] or 0) >= first-1,
                'Blocks before %d are still being indexed, so it cannot be told whether the tier has started' % first)

        not_started()
        return switch('clear', None, still=not_started)

def show():
    state, found, height = T.settings(), T.database(), T.tip()
    first = T.first_height(state['pins']) if state else None
    return {'ok': True, 'tools': T.tools(*TOOLS), 'configured': state, 'faces': found['faces'],
        'apiRunsWithIt': T.effective() == T.environment(state), 'apiFaults': T.faults()+T.entrance(), 'sealed': found['sealed'],
        'sealedHeight': found['sealedHeight'], 'tip': height, 'firstEligibleBlock': first,
        'blocksAhead': first and first-height}

def pins(txid):
    T.require(T.SHA.match(txid), 'Give the 64-character transaction id')
    found, confirmations = declaration(txid); first = T.first_height(found)
    return {'ok': True, 'tools': T.tools(*TOOLS), 'pins': found, 'confirmations': confirmations,
        'firstEligibleBlock': first, 'blocksAhead': first-T.tip(), 'blocksNeeded': MARGIN}

def run(argv):
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    commands = parser.add_subparsers(dest='command', required=True)
    commands.add_parser('show'); commands.add_parser('pins').add_argument('--txid', required=True)
    changing = {name: commands.add_parser(name) for name in ('set-declaration', 'enable-writes', 'disable-writes', 'clear')}
    for one in changing.values(): one.add_argument('--tools', required=True)
    changing['set-declaration'].add_argument('--pins', type=json.loads, required=True)
    changing['clear'].add_argument('--tier-has-started', action='store_true')
    args = parser.parse_args(argv)
    if args.command == 'show': return show()
    if args.command == 'pins': return pins(args.txid)
    T.require(args.tools == T.tools(*TOOLS), 'The tool files changed since this command was prepared')
    if args.command == 'set-declaration': return set_declaration(args.pins)
    if args.command == 'clear': return clear(args.tier_has_started)
    return enable_writes() if args.command == 'enable-writes' else disable_writes()

if __name__ == '__main__': raise SystemExit(T.main(run, sys.argv[1:]))
