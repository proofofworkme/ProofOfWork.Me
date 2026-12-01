"""Pure private-package import regressions; no local source fixtures are written."""
import pathlib,runpy,sys,types,unittest
HERE=pathlib.Path(__file__).resolve().parent
loader=runpy.run_path(str(HERE.parent/'native-admission/package_loader.py'))

class TestPrivateBundle(unittest.TestCase):
    def package(self,value):
        p=loader['Package'].__new__(loader['Package']);p.root=pathlib.Path('/exact/current-admission');p.modules={};p.retained={};p.retained_root=None
        p.source={'bundle_binding.py':('VALUE='+repr(value)+'\n').encode(),
            'helpers.py':b'from bundle_binding import VALUE\ndef current():return VALUE\n',
            'bundle.py':b'import helpers\nfrom bundle_binding import VALUE\ndef value():return helpers.current(),VALUE\n'}
        return p
    def test_exact_bundle_imports_ignore_generic_global_cache(self):
        foreign=types.ModuleType('bundle_binding');foreign.VALUE='foreign';previous=sys.modules.get('bundle_binding')
        sys.modules['bundle_binding']=foreign
        try:
            a=self.package('a');b=self.package('b')
            self.assertEqual(a.module('bundle').value(),('a','a'))
            self.assertEqual(b.module('bundle').value(),('b','b'))
            self.assertIs(sys.modules['bundle_binding'],foreign)
            self.assertIsNot(a.module('bundle_binding'),b.module('bundle_binding'))
        finally:
            if previous is None:sys.modules.pop('bundle_binding',None)
            else:sys.modules['bundle_binding']=previous
    def test_relative_or_unknown_local_source_is_not_resolved_from_disk(self):
        p=self.package('a');p.source['relative.py']=b'from . import bundle_binding\n'
        with self.assertRaisesRegex(ValueError,'Relative imports'):p.module('relative')
        with self.assertRaisesRegex(ValueError,'historical bootstrap'):p.module('unknown')

if __name__=='__main__':unittest.main()
