#!/usr/bin/python3 -I
"""Read-only go / no-go report for the blocks before this tier's first eligible one.

  report-node.py [--wait SECONDS]

`go` is true, and the exit code 0, only while the tier has not started and every
check holds. A block that is still being indexed fails some of them for a few
minutes; --wait asks again until then. On no-go, clear the pins while the first
eligible block is still ahead.
"""
import argparse, json, sys, time, types
from pathlib import Path

HERE = Path(__file__).resolve().parent

def load(name):
    """A sibling's exact source bytes, never a cached copy of them."""
    module = types.ModuleType(name); module.__file__ = str(HERE/name)
    exec(compile((HERE/name).read_bytes(), module.__file__, 'exec'), module.__dict__)
    return module

T = load('tier.py')


def report():
    checks = []

    def ask(name, question):
        """One line of the report. A check that cannot be made counts as failed."""
        try: ok, seen = question()
        except Exception as error: ok, seen = False, type(error).__name__+': '+str(error)
        checks.append({'check': name, 'ok': ok is True, 'seen': seen})
        return seen if ok is True else None

    def configured():
        state = T.configured(); T.other_sources()
        return T.effective() == T.environment(state) and not state['enabled'], state

    def pinned():
        found = books.get('expandedLiquidityV2') or {}; declaration = found.get('declaration') or {}
        return bool(state) and {key: declaration.get(key) for key in T.PIN_KEYS} == state['pins'] and \
            found.get('reasonCode') == 'work-amo-expanded-liquidity-v2-before-boundary', found.get('reasonCode')

    def widened():
        found = T.database()
        return T.accepts(found['definition']) == [True, True, True], {'faces': found['faces'], 'rows': found['rows']}

    def code():
        found = T.current_code()
        return not found['problems'], found['problems'] or found['processes']

    def live():
        found = books.get('expandedLiquidity') or {}
        return found.get('replayReady') is True and found.get('schemaReady') is True and \
            (found.get('declaration') or {}).get('txid') == T.LIVE_250K, {key: found.get(key) for key in
                ('replayReady', 'schemaReady', 'listingWritesEnabled', 'reasonCode')}

    def indexed():
        health = T.answer(8081, '/health'); core = T.core('getblockchaininfo')
        return health.get('ready') is True and health.get('indexedThroughBlock') == core['blocks'] == core['headers'], \
            {'indexed': health.get('indexedThroughBlock'), 'blocks': core['blocks'], 'headers': core['headers']}

    def ahead():
        first = T.first_height(T.configured()['pins']); found = T.database(); blocks = first-T.tip()
        return blocks > 0 and found['sealed'] is None, {'firstEligibleBlock': first, 'blocksAhead': blocks,
            'started': found['sealed'] is not None, 'sealedHeight': found['sealedHeight']}

    books = T.tiers() or {}
    state = ask('settings file and running API agree, List closed', configured)
    ask('the API has read and verified the declaration', pinned)
    ask('the listing check names three faces and the runtime accepts it', widened)
    ask('API, worker and summary builder run the installed files, and visitors can reach the API', code)
    ask('the 250,000 book still replays', live)
    ask('the index is at the tip', indexed)
    ask('the first eligible block is still ahead', ahead)
    go = all(row['ok'] for row in checks)
    return {'ok': go, 'go': go, 'checks': checks, 'at': T.stamp()}

def run(argv):
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--wait', type=int, default=0, metavar='SECONDS')
    deadline = time.monotonic()+parser.parse_args(argv).wait
    while True:
        found = report()
        if found['go'] or time.monotonic() >= deadline: return found
        time.sleep(15)

if __name__ == '__main__': raise SystemExit(T.main(run, sys.argv[1:]))
