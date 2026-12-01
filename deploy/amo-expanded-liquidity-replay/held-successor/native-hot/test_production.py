"""Run the real paired SQL fixtures against the distinct production source profile."""
import sys,types,unittest
from pathlib import Path
HERE=Path(__file__).resolve().parent
if len(sys.argv)!=2:raise ValueError('Pass exact retained historical inputs')
raw=(HERE/'test_held.py').read_text()
raw=raw.replace("HERE/'held_render.py'","HERE/'production_render.py'")
for a,b in (
 ('pow-amo-held-suffix-hot-pair-v1','pow-amo-production-suffix-hot-pair-v1'),
 ('pow-amo-current-held-hot-plan-v1','pow-amo-current-production-hot-plan-v1'),
 ('/held-rehearsal-','/production-owner-')):raw=raw.replace(a,b)
raw=raw.replace(".replace(b'amo-private-',b'amo-held-')",".replace(b'amo-private-',b'amo-held-').replace(b'proofofwork-amo-held-hot-suffix-',b'proofofwork-amo-production-hot-suffix-')")
module=types.ModuleType('actual_production_hot_fixtures');module.__file__=str(HERE/'test_held.py')
exec(compile(raw,module.__file__,'exec'),vars(module))
if __name__=='__main__':unittest.main(module=module)
