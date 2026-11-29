import importlib.util
import pathlib
import tempfile
import unittest
from unittest.mock import patch
from types import SimpleNamespace
p=pathlib.Path(__file__).resolve().with_name('amo-offlock-frame-spool.py')
s=importlib.util.spec_from_file_location('amo_spool',p)
m=importlib.util.module_from_spec(s);s.loader.exec_module(m)
class Fixture(unittest.TestCase):
    def setUp(self):
        self.dir=tempfile.TemporaryDirectory(prefix='amo-spool-synthetic-')
        self.root=pathlib.Path(self.dir.name)
        self.raw=b'\x01'+(b'{"fixture":"no production rows"}'*65536)
        self.meta={'releaseId':'012345678abc-20261128T224000Z','height':977230,'blockHash':'a'*64,
            'nativeSha256':m.digest(self.raw),'nativeBytes':len(self.raw),'qualificationSha256':'b'*64,
            'databaseIdentitySha256':'c'*64,'sourceManifestSha256':'d'*64}
    def tearDown(self):self.dir.cleanup()
    def seal(self,**kw):return m.spool_frame(self.root,self.meta,**kw)
    def test_exact_roundtrip_resume_no_overwrite(self):
        staged=self.seal(raw=self.raw)
        reopened=self.seal()
        self.assertEqual(staged,reopened)
        self.assertFalse(staged['publicationAuthority'])
        self.assertGreater(staged['allocatedBytes'],0)
        self.assertLess(staged['compressedBytes'],staged['nativeBytes'])
        with self.assertRaisesRegex(ValueError,'unqualified'):self.seal(raw=self.raw[:-1]+b'-')
        self.assertEqual(self.seal(),staged)
    def test_interrupted_after_data_uses_independent_existing_hash(self):
        original=m.atomic_create
        def controlled(fd,name,raw):
            if name.endswith('.seal.json'):raise RuntimeError('synthetic simulated stop')
            return original(fd,name,raw)
        with patch.object(m,'atomic_create',controlled):
            with self.assertRaisesRegex(RuntimeError,'simulated stop'):self.seal(raw=self.raw)
        self.assertEqual(len(list(self.root.iterdir())),1)
        self.assertEqual(self.seal()['nativeSha256'],self.meta['nativeSha256'])
        self.assertEqual(len(list(self.root.iterdir())),2)
    def test_reject_corrupt_missing_or_unowned_frame_without_silently_recreating(self):
        self.seal(raw=self.raw)
        f=next(self.root.glob('*.gz'))
        good=f.read_bytes()
        f.write_bytes(good[:-2])
        with self.assertRaisesRegex(ValueError,'digest or length'):self.seal()
        f.unlink()
        with self.assertRaisesRegex(ValueError,'Receipt without'):self.seal(raw=self.raw)
        f.symlink_to('/etc/hosts')
        with self.assertRaises(OSError):self.seal()
    def test_floor_and_overhead_are_hard_bounds(self):
        with patch.object(m.os,'fstatvfs',return_value=SimpleNamespace(f_blocks=10000,f_frsize=4096,f_bavail=1,f_favail=129)):
            with self.assertRaisesRegex(ValueError,'Insufficient'):self.seal(raw=self.raw)
        self.assertEqual(list(self.root.iterdir()),[])
        with self.assertRaisesRegex(ValueError,'incremental reserve'):self.seal(raw=self.raw,additional_reservation=0)
    def test_receipt_cannot_be_rebound_to_another_qualification(self):
        self.seal(raw=self.raw)
        with self.assertRaisesRegex(ValueError,'altered frame receipt'):
            m.spool_frame(self.root,{**self.meta,'qualificationSha256':'e'*64})
if __name__=='__main__':unittest.main()
