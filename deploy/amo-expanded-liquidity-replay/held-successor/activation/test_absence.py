import runpy
from pathlib import Path
import unittest
M=runpy.run_path(str(Path(__file__).with_name('writer_absence.py')))
class Absence(unittest.TestCase):
    def test_actual_manager_schema_requires_terminal_without_main_pid(self):
        unit='proofofwork-amo-production-publish-aaaaaaaa-amo-250k-fixture.service'
        row={'Id':unit,'LoadState':'loaded','ActiveState':'inactive','SubState':'dead','InvocationID':'a'*32,'MainPID':'0','ControlGroup':''}
        raw=lambda value:'\n'.join(k+'='+v for k,v in value.items())
        self.assertEqual(M['parse_manager'](raw(row),unit),row)
        for mutation in ({'MainPID':'123'},{'ActiveState':'active'},{'ControlGroup':'/unrelated'},{'SubState':'running'}):
            with self.assertRaises(ValueError):M['parse_manager'](raw({**row,**mutation}),unit)
    def test_wrapper_or_surviving_cgroup_is_a_writer(self):
        kw={'entry':'/private/publish-entry.mjs','unit':'writer.service','folder':'/scope/owner'}
        self.assertTrue(M['is_writer'](['/usr/bin/timeout','60','/private/publish-entry.mjs'],'',**kw))
        self.assertTrue(M['is_writer']([], '0::/system.slice/writer.service/child',**kw))
        self.assertTrue(M['is_writer'](['/scope/owner/production-writer-request.json'],'',**kw))
        self.assertFalse(M['is_writer'](['/private/reconcile-entry.mjs'],'0::/system.slice/observer.service',**kw))
if __name__=='__main__':unittest.main()
