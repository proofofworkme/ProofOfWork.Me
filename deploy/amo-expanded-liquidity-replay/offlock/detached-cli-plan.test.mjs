import test from "node:test";
import assert from "node:assert/strict";
import {detachedCommandPlan} from "./detached-cli-plan.mjs";
import {parsePublicationArgs} from "../publish-cli.mjs";

const h=c=>c.repeat(64), commit="a".repeat(40), tree="b".repeat(40);
const a={mode:"rehearse",sourceSha:h("1"),qualificationSha:h("2"),holdSha:h("3")};
const q={sourceBinding:{sourceCommit:commit,sourceTree:tree,sourceManifestSha256:a.sourceSha}};
const old={qualificationSha256:h("7"),sourceManifestSha256:h("8"),invocationId:"9".repeat(32),
  slot:1,unit:"proofofwork-amo-native-replay-736b2c75.service",
  qualification:"/var/lib/proofofwork/amo-standby/native-replay-736b2c75-20261128/qualification-1.json"};
const x={format:"pow-amo-detached-command-plan-v1",mode:a.mode,sourceCommit:commit,sourceTree:tree,
  sourceManifestSha256:a.sourceSha,qualificationSha256:a.qualificationSha,searchHoldSha256:a.holdSha,
  stageRoot:"/data/proofofwork-release-backups/amo-expanded-736b2c7500dc-20261128T183004Z-scoped",
  stageManifestSha256:h("4"),authorizationEvidenceSha256:h("5"),notBeforeMs:100,notAfterMs:300,historical:old};

test("only an explicitly detached invocation can consume the extra custody flags",()=>{
 const base=["/source",a.sourceSha,"/qualification",a.qualificationSha,"/receipt",a.holdSha];
 const maintenance=["/maintenance",h("a")], custody=["/detached",h("b")];
 for(const mode of ["publish","rehearse"]){
  const args=[mode+"-detached-maintenance-locked",...base,...maintenance,...custody];
  const found=parsePublicationArgs(args);
  assert.equal(found.mode,mode);
  assert.equal(found.locked,true);
  assert.equal(found.detachedFile,custody[0]);
  assert.equal(found.detachedSha,custody[1]);
  for(const invalid of [args.slice(0,-1),[...args,"extra"],[...args.slice(0,-2),"/path/../detached",h("b")],
    [mode+"-maintenance-locked",...base,...maintenance,...custody],[mode+"-detached-locked",...base,...custody]])
   assert.throws(()=>parsePublicationArgs(invalid));
 }
 const verify=parsePublicationArgs(["verify-detached-drained",...base,...custody]);
 assert.equal(verify.mode,"verify");assert.equal(verify.drainedVerify,true);
 assert.equal(verify.maintenancePlan,undefined);assert.equal(verify.locked,undefined);
 assert.equal(parsePublicationArgs(["verify-drained",...base]).detachedFile,undefined);
 assert.throws(()=>parsePublicationArgs(["verify-detached-drained",...base,...maintenance,...custody]));
});

test("detached plan pins exact current mode, authority, range, source and historical custody",()=>{
 assert.deepEqual(detachedCommandPlan(x,a,q,150),x);
 assert.equal(detachedCommandPlan({...x,historical:null},a,q,150).historical,null);
 for(const patch of [{mode:"publish"},{sourceTree:"d".repeat(40)},{qualificationSha256:h("0")},
  {searchHoldSha256:h("0")},{stageRoot:x.stageRoot+"/../other"},{authorizationEvidenceSha256:"unverified"},
  {notBeforeMs:151},{notAfterMs:150},{notAfterMs:6*3600_000+101},{authority:true},
  {historical:{...old,unit:"unbound.service"}},{historical:{...old,slot:2}},
  {historical:{...old,qualification:old.qualification.replace("736b2c75","aaaaaaaa")}},
  {historical:{...old,qualificationSha256:a.qualificationSha}}]) {
  assert.throws(()=>detachedCommandPlan({...x,...patch},a,q,150),/detached command plan/u);
 }
});
