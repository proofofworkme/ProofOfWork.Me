"""Pure mocked Git/source-bound admission tests; no checkout, files or process mutation."""
import hashlib
import importlib.util
from pathlib import Path
import unittest
p=Path(__file__).with_name("checkout_review.py")
s=importlib.util.spec_from_file_location("checkout_review",p);m=importlib.util.module_from_spec(s);s.loader.exec_module(m)
h=lambda b:hashlib.sha256(b).hexdigest()
class Tests(unittest.TestCase):
    def setUp(self):
        self.source={"sourceCommit":"1"*40,"sourceTree":"2"*40}
        self.path=m.PREFIX+"limits.json";self.old=b"original";self.new=b"candidate"
        self.review={"format":"pow-amo-reviewed-source-delta-v1","ancestorCommit":m.ANCESTOR,"ancestorTree":m.ANCESTOR_TREE,
          "changes":{self.path:{"oldSha256":h(self.old),"newSha256":h(self.new)}}}
        self.manifest={"verifier":{self.path:h(self.new)}};self.dirty=False;self.unrelated=False;self.tree=m.ANCESTOR_TREE;self.head=dict(self.source);self.changed=[self.path]
    def git(self,*args):
        if args==("rev-parse","HEAD","HEAD^{tree}"):return (self.head["sourceCommit"]+"\n"+self.head["sourceTree"]+"\n").encode()
        if args[0]=="status":return b" M changed" if self.dirty else b""
        if args==("rev-parse",m.ANCESTOR+"^{tree}"):return self.tree.encode()
        if args==("rev-parse","HEAD^@"):return b"3"*40
        if args[0]=="merge-base":
            if self.unrelated:raise ValueError("not ancestor")
            return b""
        if args[0]=="diff":return ("\0".join(self.changed)+"\0").encode()
        if args[0]=="ls-tree":return self.path.encode()
        if args[0]=="show":return self.old if args[1].startswith(m.ANCESTOR+":") else self.new
        raise AssertionError(args)
    def verify(self):return m.verify_checkout(self.git,self.source,self.manifest,self.review)
    def test_exact_reviewed_descendant(self):self.assertTrue(self.verify())
    def test_current_commit_and_tree_are_exact(self):
        for key in self.head:
            self.head=dict(self.source);self.head[key]="e"*40
            with self.subTest(key=key),self.assertRaisesRegex(ValueError,"Clean exact"):self.verify()
    def test_unreviewed_descendant_change(self):
        self.changed.append(m.PREFIX+"unreviewed.mjs")
        with self.assertRaisesRegex(ValueError,"exact candidate"):self.verify()
    def test_dirty_and_wrong_tree(self):
        self.dirty=True
        with self.assertRaisesRegex(ValueError,"Clean exact"):self.verify()
        self.dirty=False;self.tree="f"*40
        with self.assertRaisesRegex(ValueError,"ancestor tree"):self.verify()
    def test_unrelated_ancestor_and_legacy(self):
        self.unrelated=True
        with self.assertRaisesRegex(ValueError,"not ancestor"):self.verify()
        self.unrelated=False
        with self.assertRaisesRegex(ValueError,"direct successor"):m.verify_checkout(self.git,self.source,self.manifest)
    def test_exact_delta_and_source_closure(self):
        self.review["changes"][self.path]["oldSha256"]=h(b"wrong")
        with self.assertRaisesRegex(ValueError,"source bytes"):self.verify()
        self.review["changes"][self.path]["oldSha256"]=h(self.old);self.manifest["verifier"][self.path]=h(b"wrong")
        with self.assertRaisesRegex(ValueError,"source closure"):self.verify()
    def test_unreviewed_runtime_path(self):
        self.review["changes"]={"server/proof-api.mjs":self.review["changes"].pop(self.path)};self.path="server/proof-api.mjs";self.changed=[self.path]
        with self.assertRaisesRegex(ValueError,"outside"):self.verify()
if __name__=="__main__":unittest.main()
