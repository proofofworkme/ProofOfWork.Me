"""Mocked refusals plus actual committed Git/source admission; no source or checkout writes."""
import hashlib
import copy
import json
import os
import subprocess
import types
from functools import lru_cache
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


ROOT=p.resolve().parents[4]

def real_git(*args):
    return subprocess.check_output(["/usr/bin/git", "--no-optional-locks", "--no-replace-objects", "-C", str(ROOT), *args],
                                   stdin=subprocess.DEVNULL, timeout=15)


@lru_cache(maxsize=None)
def blob(ref, name):
    return real_git("show", ref+":"+name)


@lru_cache(maxsize=1)
def maintenance_fixture():
    # Reconstruct the exact committed native manifest from its actual writer roster.
    name="deploy/ui-retention/install_lifecycle.py"
    raw=blob(m.MAINTENANCE_COMMIT,name)
    assert h(raw)=="0c3ec651a2bd5e406d07c3f37b0bcc7a069b22bbc5be1902476b0e95af2f7416"
    writer=types.ModuleType("authentic_maintenance_manifest_writer");writer.__file__=str(ROOT/name)
    exec(compile(raw,str(ROOT/name),"exec"),writer.__dict__)
    files={name:blob(m.MAINTENANCE_COMMIT,name) for name in writer.FILES}
    package={"schema":"pow-ui-retention-package-v1", "sourceCommit":m.MAINTENANCE_COMMIT,
             "sourceTree":m.MAINTENANCE_TREE,
             "files":{name:{"bytes":len(raw),"sha256":h(raw)} for name,raw in files.items()}}
    assert h((json.dumps(package,sort_keys=True,separators=(",",":"))+"\n").encode())==m.MAINTENANCE_PACKAGE_SHA
    for name in m.MAINTENANCE_FILES:files[name]=blob(m.MAINTENANCE_COMMIT,name)
    old_names=set(real_git("ls-tree","-r","--name-only",m.ANCESTOR).decode().splitlines())
    prior={name:blob(m.ANCESTOR,name) for name in m.MAINTENANCE_FILES if name in old_names}
    return package,files,prior


class MonthlyReview(unittest.TestCase):
    def setUp(self):
        package,files,prior=maintenance_fixture();self.package=copy.deepcopy(package)
        self.files=dict(files);self.prior=dict(prior);self.anchor=dict(files)
        self.path=m.PREFIX+"limits.json";self.files[self.path]=b"new";self.prior[self.path]=b"old"
        self.source={"sourceCommit":"1"*40,"sourceTree":"2"*40};self.dirty=False;self.tree=m.MAINTENANCE_TREE;self.unrelated=False
        self.changed=sorted([*m.MAINTENANCE_FILES,self.path]);self.review=self.make_review()
        self.manifest={"verifier":{self.path:h(self.files[self.path])}}
    def make_review(self):
        return {"format":"pow-amo-reviewed-source-delta-v2","ancestorCommit":m.ANCESTOR,"ancestorTree":m.ANCESTOR_TREE,
                "maintenancePackage":self.package,"changes":{name:{"oldSha256":h(self.prior[name]) if name in self.prior else None,
                "newSha256":h(self.files[name]) if name in self.files else None} for name in self.changed}}
    def git(self,*args):
        if args==("rev-parse","HEAD","HEAD^{tree}"):return (self.source["sourceCommit"]+"\n"+self.source["sourceTree"]+"\n").encode()
        if args[0]=="status":return b" M dirty" if self.dirty else b""
        if args==("rev-parse",m.ANCESTOR+"^{tree}"):return m.ANCESTOR_TREE.encode()
        if args==("rev-parse",m.MAINTENANCE_COMMIT+"^{tree}"):return self.tree.encode()
        if args[0]=="merge-base":
            if self.unrelated:raise ValueError("maintenance is not ancestor")
            return b""
        if args[0]=="diff":return ("\0".join(self.changed)+"\0").encode()
        if args[0]=="ls-tree":
            files=self.prior if args[2]==m.ANCESTOR else self.files
            return args[-1].encode() if args[-1] in files else b""
        if args[0]=="show":
            ref,name=args[1].split(":",1);files=self.prior if ref==m.ANCESTOR else self.anchor if ref==m.MAINTENANCE_COMMIT else self.files
            if name not in files:raise ValueError("Git source absent")
            return files[name]
        raise AssertionError(args)
    def verify(self):return m.verify_checkout(self.git,self.source,self.manifest,self.review)
    def test_exact_ten_paths_and_all_thirty_package_files(self):self.assertTrue(self.verify())
    def test_changed_exception_even_with_recomputed_review_refuses(self):
        for name in sorted(m.MAINTENANCE_FILES):
            with self.subTest(name=name):
                original=self.files[name];self.files[name]+=b"foreign";self.review=self.make_review()
                with self.assertRaisesRegex(ValueError,"maintenance.*source changed"):self.verify()
                self.files[name]=original
    def test_nonexception_package_member_change_refuses(self):
        name=next(n for n in self.package["files"] if n not in m.MAINTENANCE_FILES)
        self.files[name]+=b"foreign"
        with self.assertRaisesRegex(ValueError,"package source changed"):self.verify()
    def test_missing_or_extra_exception_and_arbitrary_runtime_refuse(self):
        for name in ("deploy/ui-retention/unreviewed.py","server/proof-api.mjs"):
            self.files[name]=b"new";self.changed.append(name);self.review=self.make_review()
            with self.subTest(name=name),self.assertRaisesRegex(ValueError,"exception roster"):self.verify()
            self.changed.remove(name);del self.files[name]
        self.changed.remove(next(iter(m.MAINTENANCE_FILES)));self.review=self.make_review()
        with self.assertRaisesRegex(ValueError,"exception roster"):self.verify()
    def test_deleted_exception_or_amo_file_refuses(self):
        name=next(iter(m.MAINTENANCE_FILES));del self.files[name];self.review=self.make_review()
        with self.assertRaisesRegex(ValueError,"source absent"):self.verify()
        self.files[name]=self.anchor[name];del self.files[self.path];self.review=self.make_review()
        with self.assertRaisesRegex(ValueError,"deletion"):self.verify()
    def test_wrong_package_source_tree_or_roster_refuses(self):
        for key,value in (("sourceCommit","f"*40),("sourceTree","f"*40),("files",{}),("schema","foreign")):
            self.review=self.make_review();self.review["maintenancePackage"]=dict(self.package,**{key:value})
            with self.subTest(key=key),self.assertRaisesRegex(ValueError,"package required"):self.verify()
    def test_wrong_anchor_or_unrelated_history_refuses(self):
        self.tree="f"*40
        with self.assertRaisesRegex(ValueError,"source tree"):self.verify()
        self.tree=m.MAINTENANCE_TREE;self.unrelated=True
        with self.assertRaisesRegex(ValueError,"not ancestor"):self.verify()
    def test_dirty_complete_delta_old_new_and_manifest_checks_remain(self):
        self.dirty=True
        with self.assertRaisesRegex(ValueError,"Clean exact"):self.verify()
        self.dirty=False;self.changed.append(m.PREFIX+"unreviewed.py")
        with self.assertRaisesRegex(ValueError,"exact candidate"):self.verify()
        self.changed.pop();self.review["changes"][self.path]["oldSha256"]="f"*64
        with self.assertRaisesRegex(ValueError,"source bytes"):self.verify()
        self.review=self.make_review();self.manifest["verifier"][self.path]="f"*64
        with self.assertRaisesRegex(ValueError,"source closure"):self.verify()
    def test_v1_cannot_admit_maintenance_or_new_field(self):
        self.review["format"]="pow-amo-reviewed-source-delta-v1"
        with self.assertRaisesRegex(ValueError,"Explicit original"):self.verify()
        del self.review["maintenancePackage"]
        with self.assertRaisesRegex(ValueError,"outside"):self.verify()


class FixtureReview(unittest.TestCase):
    git=MonthlyReview.git
    verify=MonthlyReview.verify
    def setUp(self):
        MonthlyReview.setUp(self)
        for name,pin in m.FIXTURE_CORRECTIONS.items():
            self.anchor[name]=blob(m.MAINTENANCE_COMMIT,name)
            self.prior[name]=blob(m.ANCESTOR,name)
            self.files[name]=(ROOT/name).read_bytes()
            self.assertEqual({"oldSha256":h(self.anchor[name]),"newSha256":h(self.files[name])},pin)
            self.changed.append(name)
        self.review=self.make_review()
    def make_review(self):
        review=MonthlyReview.make_review(self)
        review.update(format="pow-amo-reviewed-source-delta-v3",fixtureCorrections=copy.deepcopy(m.FIXTURE_CORRECTIONS))
        return review
    def test_exact_two_corrections_preserve_frozen_thirty_and_ten(self):self.assertTrue(self.verify())
    def test_changed_correction_even_with_recomputed_delta_refuses(self):
        for name in m.FIXTURE_CORRECTIONS:
            before=self.files[name];self.files[name]+=b"foreign";self.review=self.make_review()
            with self.subTest(name=name),self.assertRaisesRegex(ValueError,"fixture source changed"):self.verify()
            self.files[name]=before
    def test_missing_extra_and_runtime_path_refuse(self):
        for name in ("deploy/publish/unreviewed.test.py","server/proof-api.mjs"):
            self.files[name]=b"foreign";self.changed.append(name);self.review=self.make_review()
            with self.subTest(name=name),self.assertRaisesRegex(ValueError,"exception roster"):self.verify()
            self.changed.remove(name);del self.files[name]
        self.changed.remove(next(iter(m.FIXTURE_CORRECTIONS)));self.review=self.make_review()
        with self.assertRaisesRegex(ValueError,"exception roster"):self.verify()
    def test_descriptor_and_historical_fixture_bytes_are_exact(self):
        for descriptor in ({},dict(m.FIXTURE_CORRECTIONS,foreign={}),
            {name:dict(pin,newSha256="f"*64) for name,pin in m.FIXTURE_CORRECTIONS.items()}):
            self.review["fixtureCorrections"]=descriptor
            with self.assertRaisesRegex(ValueError,"fixture corrections required"):self.verify()
        self.review=self.make_review();self.anchor[next(iter(m.FIXTURE_CORRECTIONS))]+=b"foreign"
        with self.assertRaisesRegex(ValueError,"fixture source changed"):self.verify()
    def test_legacy_v1_v2_do_not_gain_correction_authority(self):
        for version in (1,2):
            self.review=self.make_review();self.review["format"]="pow-amo-reviewed-source-delta-v"+str(version)
            with self.subTest(version=version),self.assertRaisesRegex(ValueError,"Explicit original"):self.verify()
            del self.review["fixtureCorrections"]
            if version==1:del self.review["maintenancePackage"]
            with self.subTest(version=version),self.assertRaisesRegex(ValueError,"outside|exception roster"):self.verify()
    def test_dirty_manifest_and_changed_maintenance_still_refuse(self):
        self.dirty=True
        with self.assertRaisesRegex(ValueError,"Clean exact"):self.verify()
        self.dirty=False;self.manifest["verifier"][self.path]="f"*64
        with self.assertRaisesRegex(ValueError,"source closure"):self.verify()
        self.manifest["verifier"][self.path]=h(self.files[self.path])
        self.files[next(iter(self.package["files"]))]+=b"foreign"
        with self.assertRaisesRegex(ValueError,"maintenance.*source changed"):self.verify()


class SelectionVersions(unittest.TestCase):
    def test_exact_outer_versions_never_fall_back(self):
        base={"sourceBinding":{},"releaseId":"test","advance":0,"baselineSha256":"a"*64,"componentInventories":{}}
        v4=dict(base,format="pow-amo-held-owner-package-review-selection-v4")
        self.assertIsNone(m.selection_source_review(v4))
        for outer,inner in ((5,1),(6,2),(7,3)):
            doc=dict(base,format="pow-amo-held-owner-package-review-selection-v"+str(outer),sourceReview={"format":"pow-amo-reviewed-source-delta-v"+str(inner)})
            self.assertIs(m.selection_source_review(doc),doc["sourceReview"])
            for wrong in (None,{}, {"format":"pow-amo-reviewed-source-delta-v"+str(inner%3+1)}):
                with self.assertRaisesRegex(ValueError,"selection"):m.selection_source_review(dict(doc,sourceReview=wrong))
        with self.assertRaisesRegex(ValueError,"selection"):m.selection_source_review(dict(v4,sourceReview={}))
        with self.assertRaisesRegex(ValueError,"selection"):m.selection_source_review(dict(base,format="unknown"))


class ActualGit(unittest.TestCase):
    def test_fixed_cdae_package_reopens_real_git_objects(self):
        package,_,_=maintenance_fixture()
        source={"sourceCommit":m.MAINTENANCE_COMMIT,"sourceTree":m.MAINTENANCE_TREE}
        self.assertEqual(m.verify_maintenance_package(real_git,source,package),m.MAINTENANCE_FILES)
    def check_real_delta(self, git, head, tree, corrections=False, boot=False):
        changed=real_git("diff","--name-only","-z",m.ANCESTOR,head).decode().split("\0")[:-1]
        old=set(real_git("ls-tree","-r","--name-only",m.ANCESTOR).decode().splitlines())
        package,_,_=maintenance_fixture()
        review={"format":"pow-amo-reviewed-source-delta-v2","ancestorCommit":m.ANCESTOR,"ancestorTree":m.ANCESTOR_TREE,
                "maintenancePackage":package,"changes":{name:{"oldSha256":h(blob(m.ANCESTOR,name)) if name in old else None,
                "newSha256":h(blob(head,name))} for name in changed}}
        if corrections:review.update(format="pow-amo-reviewed-source-delta-v3",fixtureCorrections=m.FIXTURE_CORRECTIONS)
        if boot:review.update(format="pow-amo-reviewed-source-delta-v4",bootGuardPackage=boot_package_fixture())
        self.assertLess(len((json.dumps(review,sort_keys=True,separators=(",",":"))+"\n").encode()),60*1024)
        self.assertEqual({n for n in changed if n not in m.OTHER and not n.startswith(m.PREFIX)},m.MAINTENANCE_FILES | (frozenset(m.FIXTURE_CORRECTIONS) if corrections else frozenset()) | (m.BOOT_TEST_FILES if boot else frozenset()))
        source={"sourceCommit":head,"sourceTree":tree}
        # This tests source admission, not an installed native manifest.
        manifest={"verifier":{str(p.relative_to(ROOT)):h(blob(head,str(p.relative_to(ROOT))))}}
        self.assertTrue(m.verify_checkout(git,source,manifest,review))
    def test_pinned_cdae_complete_actual_git_delta(self):
        # Only the checkout position is a fixture; every tree/blob/delta is real.
        # Default CI must not restrict future unrelated releases to AMO's scope.
        def pinned_git(*args):
            if args==("rev-parse","HEAD","HEAD^{tree}"):
                return (m.MAINTENANCE_COMMIT+"\n"+m.MAINTENANCE_TREE+"\n").encode()
            if args==("status","--porcelain","--untracked-files=all"):return b""
            return real_git(*args)
        self.check_real_delta(pinned_git,m.MAINTENANCE_COMMIT,m.MAINTENANCE_TREE)
    if os.environ.get("AMO_REQUIRE_CLEAN_CHECKOUT")=="1":
        def test_explicit_current_candidate_clean_git_admission(self):
            head,tree=real_git("rev-parse","HEAD","HEAD^{tree}").decode().splitlines()
            self.assertFalse(real_git("status","--porcelain","--untracked-files=all"),
                             "Post-commit actual Git acceptance requires a clean checkout")
            self.check_real_delta(real_git,head,tree,corrections=True,boot=m.BOOT_PACKAGE_AUTHORITY is not None)

class BootReview(unittest.TestCase):
    verify=FixtureReview.verify
    def setUp(self):
        FixtureReview.setUp(self)
        self.parent = dict(self.files)
        self.pkg_commit, self.pkg_tree = '3'*40, '4'*40
        self.repaired = dict(self.parent)
        for name in m.BOOT_PACKAGE_FILES:
            self.repaired[name] = b'exact reviewed boot repair: '+name.encode()
        for name in m.BOOT_TEST_FILES | {'OP_RETURN_INFRASTRUCTURE.md','release-impact.json'}:
            self.repaired[name] = b'exact reviewed test or documentation: '+name.encode()
        self.boot_package = {'schema':'pow-ui-retention-package-v1','sourceCommit':self.pkg_commit,
                'sourceTree':self.pkg_tree,'files':{name:{'bytes':len(self.repaired[name]),'sha256':h(self.repaired[name])}
                    for name in self.package['files']}}
        raw=(json.dumps(self.boot_package,sort_keys=True,separators=(',',':'))+'\n').encode()
        self.authority={'commit':self.pkg_commit,'tree':self.pkg_tree,'packageSha256':h(raw),'packageBytes':len(raw),
                'changes':{name:{'oldSha256':h(self.parent[name]) if name in self.parent else None,
                                'newSha256':h(self.repaired[name])} for name in m.BOOT_REPAIR_PATHS}}
        self.previous_authority=m.BOOT_PACKAGE_AUTHORITY;m.BOOT_PACKAGE_AUTHORITY=self.authority
        self.addCleanup(setattr,m,'BOOT_PACKAGE_AUTHORITY',self.previous_authority)
        self.files=dict(self.repaired)
        self.changed=sorted(set(self.changed)|m.BOOT_REPAIR_PATHS)
        self.pkg_changed=sorted(m.BOOT_REPAIR_PATHS)
        self.review=self.make_review()
    def make_review(self):
        review=FixtureReview.make_review(self)
        if hasattr(self,'boot_package'):
            review.update(format='pow-amo-reviewed-source-delta-v4',bootGuardPackage=self.boot_package)
        return review
    def git(self,*args):
        if args==('rev-parse',self.pkg_commit+'^{tree}'):return self.pkg_tree.encode()
        if args==('rev-parse',self.pkg_commit+'^@'):return m.BOOT_PACKAGE_PARENT.encode()
        if args==('rev-parse',m.BOOT_PACKAGE_PARENT+'^{tree}'):return m.BOOT_PACKAGE_PARENT_TREE.encode()
        if args==('diff','--name-only','-z',m.BOOT_PACKAGE_PARENT,self.pkg_commit):return ('\0'.join(self.pkg_changed)+'\0').encode()
        if args[0]=='show':
            ref,name=args[1].split(':',1)
            data=self.parent if ref==m.BOOT_PACKAGE_PARENT else self.repaired if ref==self.pkg_commit else self.anchor if ref==m.MAINTENANCE_COMMIT else None
            if data is not None:
                if name not in data:raise ValueError('Git source absent')
                return data[name]
        if args[0]=='ls-tree' and args[2] in (m.BOOT_PACKAGE_PARENT,self.pkg_commit):
            data=self.parent if args[2]==m.BOOT_PACKAGE_PARENT else self.repaired
            return args[-1].encode() if args[-1] in data else b''
        return FixtureReview.git(self,*args)
    def test_boot_exact_five_files_tests_full_delta_and_package(self):
        self.assertTrue(self.verify())
    def test_boot_unset_authority_never_admits(self):
        m.BOOT_PACKAGE_AUTHORITY=None
        with self.assertRaisesRegex(ValueError,'unset'):self.verify()
    def test_boot_manifest_digest_source_and_roster_refuse(self):
        for key,value in (('sourceCommit','f'*40),('sourceTree','f'*40),('files',{})):
            self.review=self.make_review();self.review['bootGuardPackage']=dict(self.boot_package,**{key:value})
            with self.subTest(key=key),self.assertRaisesRegex(ValueError,'boot package required'):self.verify()
    def test_boot_parent_tree_and_unrelated_commit_refuse(self):
        original=self.git
        for command,value in ((('rev-parse',self.pkg_commit+'^@'),b'f'*40),
                              (('rev-parse',self.pkg_commit+'^{tree}'),b'f'*40),
                              (('rev-parse',m.BOOT_PACKAGE_PARENT+'^{tree}'),b'f'*40)):
            def changed(*args):return value if args==command else original(*args)
            with self.subTest(command=command),self.assertRaisesRegex(ValueError,'ancestry differs'):
                m.verify_checkout(changed,self.source,self.manifest,self.review)
    def test_boot_extra_parent_change_even_with_updated_delta_refuses(self):
        self.pkg_changed.append('server/proof-api.mjs')
        with self.assertRaisesRegex(ValueError,'repair source scope'):self.verify()
    def test_boot_changed_parent_bytes_or_current_module_refuse(self):
        name=next(iter(m.BOOT_PACKAGE_FILES));prior=self.parent[name]
        self.parent[name]+=b'changed'
        with self.assertRaisesRegex(ValueError,'repair source bytes'):self.verify()
        self.parent[name]=prior;self.files[name]+=b'changed';self.review=self.make_review()
        with self.assertRaisesRegex(ValueError,'Frozen boot package'):self.verify()
    def test_boot_current_test_and_legacy_exception_are_pinned(self):
        for name in (next(iter(m.BOOT_TEST_FILES)),next(n for n in m.MAINTENANCE_FILES if n not in m.BOOT_PACKAGE_FILES)):
            raw=self.files[name];self.files[name]+=b'changed';self.review=self.make_review()
            with self.subTest(name=name),self.assertRaisesRegex(ValueError,'boot exception'):self.verify()
            self.files[name]=raw
    def test_boot_cdae_history_and_fixed_fixtures_remain_exact(self):
        name=next(iter(self.package['files']));raw=self.anchor[name];self.anchor[name]+=b'changed'
        with self.assertRaisesRegex(ValueError,'maintenance.*source changed'):self.verify()
        self.anchor[name]=raw;name=next(iter(m.FIXTURE_CORRECTIONS));self.files[name]+=b'changed';self.review=self.make_review()
        with self.assertRaisesRegex(ValueError,'fixture source changed'):self.verify()
    def test_boot_legacy_schema_does_not_gain_boot_authority(self):
        for version in (1,2,3):
            self.review=self.make_review();self.review['format']='pow-amo-reviewed-source-delta-v'+str(version)
            with self.subTest(version=version),self.assertRaisesRegex(ValueError,'Explicit original'):self.verify()
    def test_boot_wrong_outer_and_missing_selector_refuse(self):
        base={'sourceBinding':{},'releaseId':'test','advance':0,'baselineSha256':'a'*64,'componentInventories':{}}
        doc=dict(base,format='pow-amo-held-owner-package-review-selection-v8',sourceReview=self.review)
        self.assertIs(m.selection_source_review(doc),self.review)
        for version in (5,6,7):
            with self.assertRaisesRegex(ValueError,'selection'):
                m.selection_source_review(dict(doc,format='pow-amo-held-owner-package-review-selection-v'+str(version)))
        del self.review['bootGuardPackage']
        with self.assertRaisesRegex(ValueError,'Explicit original'):self.verify()
    # The inherited legacy cases intentionally test their own old package layout.
    # They remain in FixtureReview; this class only adds the boot-specific cases.


def boot_package_fixture():
    authority=m.BOOT_PACKAGE_AUTHORITY
    assert authority is not None, "Real approved boot package commit required"
    maintenance,_,_=maintenance_fixture()
    files={name:blob(authority['commit'],name) for name in maintenance['files']}
    result={'schema':'pow-ui-retention-package-v1','sourceCommit':authority['commit'],'sourceTree':authority['tree'],
            'files':{name:{'bytes':len(raw),'sha256':h(raw)} for name,raw in files.items()}}
    raw=(json.dumps(result,sort_keys=True,separators=(',',':'))+'\n').encode()
    assert len(raw)==authority['packageBytes'] and h(raw)==authority['packageSha256']
    return result


class ActualBootGit(unittest.TestCase):
    # Future fixed authority is inserted only after its package commit exists.
    # No default test requires arbitrary future HEAD changes to remain AMO-only.
    if getattr(m,'BOOT_PACKAGE_AUTHORITY',None) is not None:
        def test_pinned_boot_package_and_complete_actual_git_delta(self):
            authority=m.BOOT_PACKAGE_AUTHORITY
            def fixed_git(*args):
                if args==('rev-parse','HEAD','HEAD^{tree}'):
                    return (authority['commit']+'\n'+authority['tree']+'\n').encode()
                if args==('status','--porcelain','--untracked-files=all'):return b''
                return real_git(*args)
            ActualGit.check_real_delta(self,fixed_git,authority['commit'],authority['tree'],corrections=True,boot=True)


if __name__=="__main__":unittest.main()
