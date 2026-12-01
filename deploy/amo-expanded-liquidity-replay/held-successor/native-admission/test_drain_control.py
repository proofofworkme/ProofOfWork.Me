"""First-drain evidence does not invent successful elapsed time or bound."""
from pathlib import Path
import runpy
from types import SimpleNamespace
import unittest
from unittest.mock import patch
M=runpy.run_path(str(Path(__file__).with_name('drain_control.py')))
S={k:'a'*(40 if k in ('sourceCommit','sourceTree','baselineCommit') else 64) for k in
   ('sourceCommit','sourceTree','baselineCommit','sourceManifestSha256','baselineSourceSha256','candidateSourceSha256','dependencySha256')}
C={'runtime':b'self.forward_end = drain_budget[;self.stock.deadline = self.observer.deadline = end',
   'observer':b'timeout = min(timeout, self.deadline - time.monotonic());self._run([SYSTEMCTL, action, unit], 90, 4096)',
   'stock':b'timeout = min(timeout, deadline - time.monotonic());run(args, timeout=90, deadline=self.deadline)'}

class Drain(unittest.TestCase):
    def test_actual_observation_fields_are_rechecked_without_claiming_completion(self):
        change=[False]
        def command(args,end):
            unit=args[2];row={k:'' for k in M['FIELDS']}
            row.update(Id=unit,LoadState='loaded',NeedDaemonReload='no',
                ActiveState='inactive' if unit.endswith('search-index.service') else 'active',
                JobTimeoutUSec='infinity',JobRunningTimeoutUSec='infinity',TimeoutStopUSec='1min 30s')
            if change[0]:row['TimeoutStopUSec']='2min'
            return ''.join(k+'='+v+'\n' for k,v in row.items()).encode()
        args=dict(source_binding=S,controller_files=C,guard=lambda:True,deadline=10**12)
        with patch.dict(M['observe'].__globals__,{'command':command,'Path':lambda _:SimpleNamespace(read_text=lambda:'b'*32)}):
            doc=M['observe'](**args);self.assertFalse(doc['completionMeasured'])
            self.assertFalse(doc['controls']['successfulCompletionBounded']);self.assertNotIn('observedMs',doc)
            self.assertTrue(M['verify'](doc,**args));change[0]=True
            with self.assertRaises(ValueError):M['verify'](doc,**args)
    def test_different_controller_or_missing_source_scope_refuses(self):
        with self.assertRaises(ValueError):M['source_pins']({**C,'stock':b'no deadline clipping'})
        with self.assertRaises(ValueError):M['observe'](source_binding={},controller_files=C,guard=lambda:True,deadline=10**12)
if __name__=='__main__':unittest.main()
