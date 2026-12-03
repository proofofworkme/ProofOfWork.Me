"""Synthetic identities exercise actual digest-pinned predecessor functions and candidate component renderers."""
import hashlib
import importlib.util
import json
from pathlib import Path
import sys
import unittest

HERE=Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location("owner_local_review",HERE/"local_review.py")
review=importlib.util.module_from_spec(spec);spec.loader.exec_module(review)
c=review.core
E=Path(sys.argv.pop(1)).resolve(strict=True) if len(sys.argv)>1 and not sys.argv[1].startswith("-") else None

def source_fixture(dependency_override=None):
    # Exercise identical engine/dependency inputs using the exact original evidence manifest. The new
    # verifier/commit/tree are local fixtures and are never accepted as an actual staged release.
    original=(E/"native-amo-replay-source-manifest-eb1c7b45.json").read_bytes()
    c.exact_pin(original,c.OLD_SOURCE,2*1024**2)
    original=json.loads(original)
    files=original["files"]
    stock={k:c.sha((review.STOCK/k).read_bytes()) for k in ("preflight.mjs","publish.mjs","storage.mjs","qualification-segments.mjs","resource-policy.mjs","limits.json")}
    manifest={"format":"work-amo-expanded-liquidity-replay-sources-v1","sourceCommit":"a"*40,"sourceTree":"b"*40,
        "baselineCommit":c.BASELINE,"dependencySha256":dependency_override or original["dependencySha256"],"activeRoot":"/opt/proofofwork-api",
        "baselineRoot":"/opt/test-original","candidateRoot":"/opt/test-candidate","files":files,
        "verifier":{"deploy/amo-expanded-liquidity-replay/"+k:v for k,v in stock.items()}}
    raw=(json.dumps(manifest,indent=2)+"\n").encode()
    source={k:manifest[k] for k in ("sourceCommit","sourceTree","baselineCommit","dependencySha256")}
    source["sourceManifestSha256"]=c.sha(raw)
    for dest,field in (("baselineSourceSha256","active"),("candidateSourceSha256","composed")):
        source[dest]=c.sha(json.dumps([[k,v[field]] for k,v in files.items()],separators=(",",":")).encode())
    return source,raw

class Owner(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        if E is None:raise ValueError("Pass local historical evidence folder")
        cls.source,cls.manifest=source_fixture();cls.release="a"*12+"-20261201T000000Z"
        cls.args=dict(source=cls.source,source_manifest=cls.manifest,release=cls.release)
        cls.parts,cls.members=review.prepare(E,**cls.args,advance=1,baseline_sha256=c.sha(b"fixture independently retained baseline"))
        cls.pins={k:c.sha(c.inventory(v)) for k,v in cls.parts.items()}
        cls.basis=c.build(E,**cls.args,parts=cls.parts,reviewed_parts=cls.pins,stage_members=cls.members)
    def test_reviewed_component_set_and_stage(self):
        info=json.loads(self.basis["owner-review-v4.json"])
        self.assertEqual(info["sourceBinding"],self.source)
        self.assertEqual(info["componentInventories"],self.pins)
        self.assertEqual(info["scope"]["nativeRoot"],"/var/lib/proofofwork/amo-standby/native-replay-aaaaaaaa-20261201")
        self.assertEqual(len(info["stageSources"]),28)  # supervisor + stage main + 7 + 13 + 6 unique dependencies
        self.assertIsNone(info["runEntry"]);self.assertFalse(info["publicationAuthority"])
        self.assertEqual(info["historical742InventorySha256"],c.HISTORICAL)
        self.assertEqual(info["historicalQ5Sha256"],c.Q5)
    def test_only_exact_source_bound_policy_json_enters_stage_roster(self):
        text='const stockPins={\n"limits.json":"'+'a'*64+'"\n};'
        self.assertEqual(c.roster(text,"stockPins"),{"limits.json":"a"*64})
        for name in ("other.json","sub/limits.json"):
            with self.assertRaisesRegex(ValueError,"Invalid stage roster"):
                c.roster(text.replace("limits.json",name),"stockPins")
        with self.assertRaisesRegex(ValueError,"Invalid stage roster"):
            c.roster(text.replace("stockPins","localPins"),"localPins")
        manifest=json.loads(self.manifest)
        del manifest["verifier"]["deploy/amo-expanded-liquidity-replay/limits.json"]
        with self.assertRaisesRegex(ValueError,"candidate manifest"):
            c.verify_stage(E,c.scope(self.release,self.source["sourceCommit"]),self.parts,self.members,manifest)
    def test_wrong_source_old_epoch_or_changed_reviewed_child(self):
        for update in ({"sourceCommit":c.OLD_COMMIT},{"sourceTree":c.OLD_TREE},{"sourceManifestSha256":c.OLD_SOURCE},
                       {"candidateSourceSha256":"a"*64},{"dependencySha256":"e"*64}):
            with self.assertRaises(ValueError):c.checked_source(self.manifest,{**self.source,**update},self.release)
        for group,key in (("custody",c.PREFIX+"stage-main-v3.mjs"),("producer","amo-held-native-qualifier-entry-v2.mjs"),
                          ("restoration","amo-held-postwriter-entry-2048.mjs")):
            parts={k:dict(v) for k,v in self.parts.items()};parts[group][key]+=b"\n"
            with self.assertRaises(ValueError):c.build(E,**self.args,parts=parts,reviewed_parts=self.pins,stage_members=self.members)
        members=dict(self.members);name=next(iter(members));members[name]+=b"x"
        with self.assertRaises(ValueError):c.build(E,**self.args,parts=self.parts,reviewed_parts=self.pins,stage_members=members)
    def test_v3_owner_recognizes_only_new_source_approval_and_valid_original_phase_reserve(self):
        package=self.basis
        psha=c.sha(c.canonical({k:c.sha(v) for k,v in sorted(package.items())}))
        # Inputs are strictly disposable and never written to the host or a receipt path.
        attempt="amo-250k-fixture"
        supervisor=c.sha(b"future independently observed owner binary")
        mark="Sentinel_"+"e"*32;now=10_000_000;total=8_000_000
        allocations={"drain":10000,"qualify":300000,"stage":300000,"size":120000,"transaction":4530000,"restore":900000}
        phase={"format":"pow-amo-held-phase-plan-v1","releaseId":self.release,"sourceManifestSha256":self.source["sourceManifestSha256"],
               "allocationsMs":allocations,"publicationAuthority":False}
        plan=c.canonical(phase);plan_sha=c.sha(plan)
        owner={"format":"pow-amo-held-owner-window-v2","releaseId":self.release,"sourceManifestSha256":self.source["sourceManifestSha256"],
               "supervisorSha256":supervisor,"phasePlanSha256":plan_sha,"attempt":attempt,"ownerApprovalMessageId":mark,
               "notBeforeMs":now-1,"notAfterMs":now+total+100,"maxPlannedUnavailableMs":total,"databaseBudgetMs":4500000,
               "rehearsalOnly":True,"publicationAuthority":False}
        def run(p,o,**extra):
            raw=c.canonical(p);win=c.canonical(o)
            args=dict(reviewed_package=psha,plan=raw,plan_sha=c.sha(raw),window=win,window_sha=c.sha(win),
                      supervisor_sha=supervisor,attempt=attempt,now_ms=now,selected_boot="d"*32,observed_boot="d"*32,
                      selected_invocation="f"*32,observed_invocation="f"*32,approval_message=mark)
            return c.review_window(E,package,**{**args,**extra})
        self.assertIsNone(run(phase,owner)["runEntry"])
        for p,o,delta in ((phase,{**owner,"sourceManifestSha256":c.OLD_SOURCE},{}),
                          ({**phase,"releaseId":c.OLD_RELEASE},owner,{}),
                          (phase,owner,{"observed_boot":"2"*32}),(phase,owner,{"observed_invocation":"2"*32}),
                          (phase,owner,{"approval_message":"Sentinel_"+"2"*32}),(phase,owner,{"attempt":"amo-250k-other"}),
                          (phase,owner,{"supervisor_sha":c.OLD["entry"][1]}),(phase,owner,{"now_ms":now+total}),
                          ({**phase,"allocationsMs":{**allocations,"restore":899999}},owner,{})):
            with self.assertRaises(ValueError):run(p,o,**delta)


    def test_current_selection_and_retained_measurement(self):
        psha=c.sha(c.canonical({k:c.sha(v) for k,v in sorted(self.basis.items())}))
        frame={}
        exec(self.basis["owner-historical-frame-link-v4.py"],frame)
        self.assertNotEqual(frame["_MEASURED"],self.source)
        count=frame["ENDS"]["873"][0]
        counts=dict.fromkeys(("protocolRecordCount","rawProtocolCandidateCount","transactionCount","eventCount"),0)
        rows=[{"height":977230+i,"hash":c.sha(str(i).encode()),"protocolCounts":counts} for i in range(count,count+2)]
        rows[-1]["hash"]=frame["expected_tip"]("875")["hash"]
        receipt={"blocks":rows,"sourceBinding":frame["_MEASURED"],"tip":frame["expected_tip"]("875"),
                 "anchor":{"height":977229},"declaration":{},"databaseIdentity":{},
                 "qualified":False,"checkpointVerified":True,"publishAdmission":False,"publicationAuthority":False,
                 "sourceManifestSha256":c.OLD_SOURCE,"format":"work-amo-private-empty-tail-sizing-v1",
                 "priorPrivateFrames":count,"priorPrivateTip":frame["expected_tip"]("873"),"priorPrivateReceiptSha256":frame["KNOWN_RAW"]["873"]}
        held={**receipt,"sourceBinding":self.source}
        hashes=[None]*count+[frame["digest"](r) for r in rows]
        frame["check_replay"]("875",receipt,held,hashes)
        with self.assertRaisesRegex(ValueError,"Measured and held blocks differ"):
            frame["check_replay"]("875",receipt,held,[*hashes[:-1],"5"*64])
        env={};exec(self.basis["owner-dry-selector-v4.py"],env)
        first={"invocationId":env["DS105B_INV"],"planSha256":env["DS105B"],"receiptSha256":"3"*64}
        hot={"invocationId":"c"*32,"planSha256":"4"*64,"receiptSha256":"5"*64}
        req={"format":"pow-amo-private-pre-admission-request-v1","releaseId":self.release,
             "sourceManifestSha256":self.source["sourceManifestSha256"],"tip":{"height":979277,"hash":"d"*64},
             "lineage":{"wal":[first],"hot":hot}}
        def inspect(r,pkg=self.basis):
            raw=c.canonical(r)
            return c.review_selection(E,pkg,raw,c.sha(raw),reviewed_package=psha)
        self.assertFalse(inspect(req)["physicalEvidenceVerified"])
        for reject in ({**req,"sourceManifestSha256":c.OLD_SOURCE},
                       {**req,"tip":{**req["tip"],"height":979278}},{**req,"lineage":{"wal":[first],"hot":first}}):
            with self.assertRaises(ValueError):inspect(reject)
        with self.assertRaisesRegex(ValueError,"Owner package changed"):
            inspect(req,{**self.basis,"owner-historical-frame-link-v4.py":b"pass"})
        # Validate the exact predecessor plan on its valid original source control. Change only the
        # source identity before observing the native plan refusal, within its original frame range.
        disk={}
        exec(c.original(E,"disk_plan"),disk)
        rows=["978105","9"*32,"a"*64,"b"*64]
        plan=disk["make"]("hot","fixture",req["tip"]["hash"],rows,"c"*64)
        self.assertEqual(disk["validate"](plan,"c"*64),plan)
        raw=c.canonical({**plan,"sourceManifestSha256":self.source["sourceManifestSha256"]})
        gap=c.probe_original_disk_origin(E,raw,c.sha(raw),release=self.release,source=self.source,launcher_sha="c"*64)
        self.assertTrue(gap["planSourceMismatch"])
        self.assertFalse(gap["candidateArgvAccepted"])
        self.assertFalse(gap["actualInvocationVerified"])
        mixed=c.canonical({**json.loads(raw),"runtimeSha256":"2"*64})
        with self.assertRaisesRegex(ValueError,"Wrong bounded disk calibration plan"):
            c.probe_original_disk_origin(E,mixed,c.sha(mixed),release=self.release,source=self.source,launcher_sha="c"*64)

    def test_different_absolute_dependency_resolution_needs_native_custody(self):
        prior=(E/"native-amo-replay-source-manifest-736b2c75.json").read_bytes()
        c.exact_pin(prior,"8562b6d20b2dbbec546d5737f04344c531cdeaaf9de435c68a4af1572b39718d",2*1024**2)
        prior=json.loads(prior)
        self.assertNotEqual(prior["dependencySha256"],self.source["dependencySha256"])
        self.assertEqual(prior["files"],json.loads(self.manifest)["files"])
        # A deliberately distinct historical path digest in a disposable NEW source envelope verifies
        # review-only handling. It supplies neither a real candidate nor a normalized dependency proof.
        source,manifest=source_fixture(dependency_override=prior["dependencySha256"])
        parts,members=review.prepare(E,source=source,source_manifest=manifest,release=self.release,advance=1,
                                      baseline_sha256=c.sha(b"fixture independently retained baseline"))
        pack=c.build(E,source=source,release=self.release,source_manifest=manifest,parts=parts,
               reviewed_parts={k:c.sha(c.inventory(v)) for k,v in parts.items()},stage_members=members)
        env={};exec(pack["owner-dry-selector-v4.py"],env)
        first={"invocationId":env["DS105B_INV"],"planSha256":env["DS105B"],"receiptSha256":"3"*64}
        hot={"invocationId":"c"*32,"planSha256":"4"*64,"receiptSha256":"5"*64}
        raw=c.canonical({"format":"pow-amo-private-pre-admission-request-v1","releaseId":self.release,
            "sourceManifestSha256":source["sourceManifestSha256"],"tip":{"height":978165,"hash":"d"*64},
            "lineage":{"wal":[first],"hot":hot}})
        psha=c.sha(c.canonical({k:c.sha(v) for k,v in sorted(pack.items())}))
        selected=c.review_selection(E,pack,raw,c.sha(raw),reviewed_package=psha)
        self.assertFalse(selected["nativeDependencyEquivalenceVerified"])
        self.assertFalse(selected["physicalEvidenceVerified"])
        frame={};exec(pack["owner-historical-frame-link-v4.py"],frame)
        self.assertFalse(frame["same_measured_source"](frame["_MEASURED"],source))

    def test_real_predecessor_provider_refusals_before_native_reads(self):
        request=c.canonical({"format":"pow-amo-private-pre-admission-request-v1","releaseId":self.release,
             "sourceManifestSha256":self.source["sourceManifestSha256"],"tip":{"height":978119,"hash":"2"*64},"lineage":{}})
        result=c.probe_original_provider(E,request,c.sha(request),candidate_source=self.source,candidate_release=self.release,
               candidate_runtime_sha=c.sha(b"fixture prospective mixed provider bytes"))
        self.assertEqual(result["readRequestRefusal"],"Wrong release request")
        self.assertEqual(result["mixedOwnerRefusal"],"Missing reviewed owner input digests")
        self.assertEqual(result["historicalFrameRefusal"],"Different historical replay envelope: 875")
        self.assertFalse(result["physicalEvidenceVerified"])

if __name__=="__main__":unittest.main()
