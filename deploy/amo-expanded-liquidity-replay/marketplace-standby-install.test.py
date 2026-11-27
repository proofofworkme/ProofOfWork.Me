"""Test the native package verifier and exclusive inert installer in a fixture."""
import importlib.util
import json
import os
from pathlib import Path
import subprocess
import tempfile
import unittest

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("installer", HERE / "marketplace-standby-install.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)


class Install(unittest.TestCase):
    def setUp(self):
        work = tempfile.TemporaryDirectory()
        self.addCleanup(work.cleanup)
        self.root = Path(work.name).resolve()
        self.stage = self.root / "stage"
        self.stage.mkdir(mode=0o700)
        for name in m.FILES:
            (self.stage / name).write_bytes((HERE / name).read_bytes())
        entries = [{"name": name, "bytes": len((self.stage / name).read_bytes()),
                    "sha256": m.sha((self.stage / name).read_bytes())} for name in m.FILES]
        self.receipt = {"model":"amo-standby-runtime-package-v1","commit":"a"*40,"tree":"b"*40,"entries":entries}
        raw = (json.dumps(self.receipt)+"\n").encode()
        (self.stage / "manifest.json").write_bytes(raw)
        for item in self.stage.iterdir():
            item.chmod(0o600)
        self.pin = m.sha(raw)
        self.prefix = self.root / "root"
        self.prefix.mkdir()
        for path in m.layout(self.prefix).values():
            path.parent.mkdir(parents=True, exist_ok=True)
        for item in (self.prefix,*self.prefix.rglob("*")):
            item.chmod(0o755)

    def test_scope_matches_js_and_payload_is_exact(self):
        raw = subprocess.check_output(["node","--input-type=module","-e",
          "import {FILES} from './marketplace-standby-package.mjs'; console.log(JSON.stringify(FILES));"],cwd=HERE)
        self.assertEqual(json.loads(raw),list(m.FILES))
        receipt, payload = m.inspect_stage(self.stage,self.pin,os.geteuid())
        self.assertEqual(receipt,self.receipt)
        self.assertEqual(payload[m.BOOT],(HERE/m.BOOT).read_bytes())

    def test_installation_has_persistent_lock_but_no_boot_enable_and_no_copy(self):
        receipt, payload = m.inspect_stage(self.stage,self.pin,os.geteuid())
        result = m.install_inert(self.prefix,receipt,payload,os.geteuid())
        paths = m.layout(self.prefix)
        self.assertIs(result["bootUnitEnabled"],False)
        self.assertIs(result["copyStarted"],False)
        self.assertTrue((paths["state"]/"plan.lock").is_file())
        self.assertEqual((paths["state"]/"plan.lock").stat().st_mode & 0o777,0o600)
        self.assertEqual(list(paths["state"].joinpath("runs").iterdir()),[])
        self.assertEqual(paths["boot"].read_bytes(),payload[m.BOOT])
        self.assertFalse((self.prefix/"etc/systemd/system/multi-user.target.wants").exists())
        with self.assertRaisesRegex(ValueError,"do not overwrite"):
            m.install_inert(self.prefix,receipt,payload,os.geteuid())

    def test_tamper_excess_files_and_symlinks_fail_before_writes(self):
        altered = self.stage / m.FILES[0]
        correct = altered.read_bytes()
        altered.write_bytes(b"x"*len(correct))
        with self.assertRaisesRegex(ValueError,"hash differs"):
            m.inspect_stage(self.stage,self.pin,os.geteuid())
        altered.write_bytes(correct)
        extra = self.stage/"extra"
        extra.touch()
        with self.assertRaisesRegex(ValueError,"scope"):
            m.inspect_stage(self.stage,self.pin,os.geteuid())
        extra.unlink()
        altered.unlink()
        altered.symlink_to(HERE/m.FILES[0])
        with self.assertRaisesRegex(ValueError,"stage path"):
            m.inspect_stage(self.stage,self.pin,os.geteuid())
        self.assertTrue(all(not p.exists() for p in m.layout(self.prefix).values()))


if __name__ == "__main__":
    unittest.main()
