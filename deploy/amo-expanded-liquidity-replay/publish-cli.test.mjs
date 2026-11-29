import "./publication-input.test.mjs";
import { encodeSegmentedQualification } from "./qualification-segments.mjs";
import assert from "node:assert/strict";
import test from "node:test";
import { createHash } from "node:crypto";
import { mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { checkRawQualification, readPublicationControls, main as publicationMain, maintenanceAuthorization, parsePublicationArgs, readDrainedCanonicalPrefix } from "./publish-cli.mjs";
import { APPROVED_MAINTENANCE_PUBLICATION_BUDGET_MS, publishExpandedLiquidityReplay, rehearsalWindow } from "./publish.mjs";
import { encodeAmoQualification, MAX_AMO_QUALIFICATION_BYTES, validAmoQualificationSize } from "./limits.mjs";
import { RESOURCE_LIMITS } from "../work-batch-replay/preflight.mjs";
import { qualifyExpandedLiquidityReplay } from "./qualify.mjs";
import { scenario } from "./fixtures/replay.mjs";

test("publication CLI requires an explicit mode, evidence digests, and the current Search hold for publication", () => {
  const source = "a".repeat(64), qualification = "b".repeat(64), hold = "c".repeat(64);
  const args = ["/private/source",source,"/private/qualification",qualification,"/private/receipt"];
  assert.equal(parsePublicationArgs(["publish",...args,hold]).holdSha,hold);
  for (const mode of ["rehearse","verify"]) assert.equal(parsePublicationArgs([mode,...args]).mode,mode);
  assert.equal(parsePublicationArgs(["rehearse-locked",...args]).locked,true);
  assert.equal(parsePublicationArgs(["rehearse-locked",...args]).mode,"rehearse");
  assert.equal(parsePublicationArgs(["publish-locked",...args,hold]).mode,"publish");
  assert.equal(parsePublicationArgs(["publish-locked",...args,hold]).locked,true);
  assert.equal(parsePublicationArgs(["verify-drained",...args,hold]).drainedVerify,true);
  assert.equal(parsePublicationArgs(["verify-drained",...args,hold]).mode,"verify");
  for (const invalid of [[...args],["publish",...args],["verify",...args,hold],
    ["rehearse-locked",...args,hold],["publish-locked",...args],["verify-drained",...args],
    ["publish",...args,"bad"],["rehearse","relative",...args.slice(1)]]) {
    assert.throws(()=>parsePublicationArgs(invalid),/Use MODE/u);
  }
});

test("only explicit drained modes admit an exact, time-limited maintenance authorization", async () => {
  const sourceSha="a".repeat(64), qualificationSha="b".repeat(64), holdSha="c".repeat(64);
  const args=["/private/source",sourceSha,"/private/q",qualificationSha,"/private/intent"];
  const tail=[holdSha,"/var/lib/proofofwork/amo-standby/example/bounded-maintenance-rehearse.json","d".repeat(64)];
  assert.equal(parsePublicationArgs(["rehearse-maintenance-locked",...args,...tail]).locked,true);
  assert.equal(parsePublicationArgs(["publish-maintenance-locked",...args,...tail]).mode,"publish");
  for (const invalid of [["verify-drained",...args,...tail], ["rehearse-maintenance-locked",...args,...tail.slice(0,2)],
    ["publish-maintenance-locked",...args,holdSha,"relative","d".repeat(64)],
    ["publish-maintenance-locked",...args,"invalid",...tail.slice(1)]]) {
    assert.throws(()=>parsePublicationArgs(invalid), /Use MODE/u);
  }
  const auth=parsePublicationArgs(["rehearse-maintenance-locked",...args,...tail]);
  const q={sourceBinding:{sourceCommit:"a".repeat(40),sourceTree:"b".repeat(40)},databaseIdentity:{systemIdentifier:"1"}};
  const plan={format:"pow-amo-bounded-maintenance-v1",mode:"rehearse",sourceCommit:q.sourceBinding.sourceCommit,
    sourceTree:q.sourceBinding.sourceTree,sourceManifestSha256:sourceSha,qualificationSha256:qualificationSha,
    searchHoldSha256:holdSha,databaseSystemIdentifier:q.databaseIdentity.systemIdentifier,budgetMs:4_500_000,
    notBeforeMs:90,notAfterMs:4_500_100,ownerApprovalMessageId:"Sentinel_"+"f".repeat(32)};
  assert.equal(maintenanceAuthorization(plan,auth,q,100),APPROVED_MAINTENANCE_PUBLICATION_BUDGET_MS);
  for (const invalid of [{budgetMs:4_501_000},{notBeforeMs:101},{notAfterMs:4_500_099},{sourceTree:"0".repeat(40)},
    {ownerApprovalMessageId:"assumed"},{searchHoldSha256:"0".repeat(64)},{databaseSystemIdentifier:"2"},{mode:"publish"},{extra:true}]) {
    assert.throws(()=>maintenanceAuthorization({...plan,...invalid},auth,q,100),/Exact current maintenance authorization/u);
  }
  let ms=0; const argsSeen=[];
  const w=rehearsalWindow({query:async(_sql,v)=>argsSeen.push(v)},()=>ms,APPROVED_MAINTENANCE_PUBLICATION_BUDGET_MS);
  await w.arm();
  ms=4_499_999;
  await w.arm();
  assert.deepEqual(argsSeen,[["4500000ms"],["1ms"]]);
  ms++;
  await assert.rejects(w.arm(),/deadline exceeded/u);
});

test("AMO qualification uses compact UTF-8 without changing the generic WORK cap", () => {
  const sample = { blocks: [{ description: "proof ✨" }], databaseIdentity: { id: "local" } };
  assert.deepEqual(encodeAmoQualification(sample), Buffer.from(JSON.stringify(sample) + "\n"));
  assert.equal(RESOURCE_LIMITS.maxQualificationReceiptBytes, 32 * 1024 ** 2);
  assert.equal(MAX_AMO_QUALIFICATION_BYTES, 128 * 1024 ** 2);
  for (const size of [1, RESOURCE_LIMITS.maxQualificationReceiptBytes + 1, MAX_AMO_QUALIFICATION_BYTES])
    assert.equal(validAmoQualificationSize(size), true);
  for (const size of [0, MAX_AMO_QUALIFICATION_BYTES + 1, 1.5, NaN])
    assert.equal(validAmoQualificationSize(size), false);
});

test("a >32 MiB AMO receipt reaches the existing byte-pinned schema gates without touching the database", async () => {
  const dir = realpathSync(mkdtempSync(path.join(tmpdir(), "amo-qualification-size-")));
  try {
    // The large original report is not fabricated as valid evidence. A known
    // invalid schema lets both readers prove ingress without a live session.
    const raw = encodeAmoQualification({ replacementWitness: "a".repeat(33 * 1024 ** 2) });
    const digest = createHash("sha256").update(raw).digest("hex");
    const file = path.join(dir, "qualification.json");
    const intent = path.join(dir, "intent.json");
    const manifest = path.join(dir, "manifest.json");
    writeFileSync(file,raw,{mode:0o600,flag:"wx"});
    await assert.rejects(publicationMain(["rehearse",manifest,digest,file,digest,intent]),
      /governed v2 qualification required/u);
    await assert.rejects(publishExpandedLiquidityReplay({mode:"verify",qualificationBytes:raw,qualificationSha256:digest}),
      /governed v2 qualification required/u);
    await assert.rejects(publicationMain(["verify",manifest,digest,file,"0".repeat(64),intent]),
      /Pinned file changed/u);
  } finally { rmSync(dir,{recursive:true,force:true}); }
});

test("publication fence checks declared transaction, prevout and exact serialized bytes of every qualified block", async () => {
  const {options} = scenario();
  const q = await qualifyExpandedLiquidityReplay(options);
  await checkRawQualification(q,options);
  const changedBlock = q.blocks.at(-1);
  await assert.rejects(checkRawQualification(q,{...options,readRawBlock:async hash =>
    hash === changedBlock.hash ? "00".repeat(changedBlock.rawBlockBytes) : options.readRawBlock(hash)}), /block bytes differ/u);
  const lostPrevout = {...await options.readDeclarationEvidence(),prevoutTransactionHex:"00"};
  await assert.rejects(checkRawQualification(q,{...options,readDeclarationEvidence:async()=>lostPrevout}));
});


test("raw evidence reads remain bounded to two blocks and both finish before a rejection", async () => {
  const {options} = scenario();
  const q = await qualifyExpandedLiquidityReplay(options);
  const blocks = [...q.blocks, ...q.blocks, ...q.blocks];
  let started = 0, active = 0, high = 0, corrupt = false;
  const readRawBlock = async hash => {
    const i = ++started;
    high = Math.max(high, ++active);
    await new Promise(resolve => setImmediate(resolve));
    active--;
    return corrupt && i === 1 ? "00" : options.readRawBlock(hash);
  };
  const check = () => checkRawQualification({...q,blocks}, {...options,readRawBlock});
  await check();
  assert.equal(started, 6);
  assert.equal(high, 2);
  corrupt = true;
  started = 0;
  await assert.rejects(check(), /block bytes differ/u);
  assert.equal(started, 2);
  assert.equal(active, 0);
});

test("rehearsal budgets every statement and idle period against one monotonic deadline", async () => {
  let clock = 10;
  const queries = [];
  const backend = {query:async (sql, params) => { queries.push([sql,params]); }};
  const w = rehearsalWindow(backend, () => clock);
  await w.client.query("first");
  clock += 1_199_995;
  await w.client.query("second");
  assert.deepEqual(queries.filter(([sql]) => sql.includes("set_config")).map(([,params]) => params), [["1200000ms"],["5ms"]]);
  assert.match(queries[0][0], /idle_in_transaction_session_timeout/u);
  clock += 5;
  await assert.rejects(w.client.query("third"), /deadline exceeded/u);
  assert.equal(queries.length, 4);
});

test("a drained publication binds the original indexed checkpoint despite Core descendants",async()=>{
  const index={height:977915,hash:"a".repeat(64)},head={height:977918,hash:"b".repeat(64)};
  const checks=[];
  const args={
    verifyDrained:()=>{checks.push("hold");},
    readIndexTip:async()=>{checks.push("index");return index;},
    readCoreTip:async()=>{checks.push("core");return head;},
    readCanonicalHash:async height=>{assert.equal(height,index.height);return index.hash;},
  };
  assert.deepEqual(await readDrainedCanonicalPrefix(index,args),head);
  assert.deepEqual(checks,["hold","index","core"]);
  await assert.rejects(readDrainedCanonicalPrefix(index,{...args,verifyDrained:()=>{throw Error("Search hold required");}}),/Search hold/);
  await assert.rejects(readDrainedCanonicalPrefix(index,{...args,readIndexTip:async()=>head}),/checkpoint differs/);
  await assert.rejects(readDrainedCanonicalPrefix(index,{...args,readCanonicalHash:async()=>head.hash}),/prefix changed/);
});

test("CLI retains only declaration, source, endpoint, tip and raw-block commitments after authenticating the whole wire",async()=>{
  const {options}=scenario({occupied:true});
  const q={...await qualifyExpandedLiquidityReplay(options),databaseIdentity:{databaseName:"local",port:5432,
    unixSocketDirectories:"/var/run/postgresql",postmasterStartedUs:"1",systemIdentifier:"1"}};
  for(const wire of [Buffer.from(JSON.stringify(q)),encodeSegmentedQualification(q)]){
    const digest=createHash("sha256").update(wire).digest("hex");
    const controls=readPublicationControls(wire,digest);
    assert.deepEqual(Object.keys(controls).sort(),["blocks","databaseIdentity","declaration","sourceBinding","tip"]);
    assert.deepEqual(controls.blocks,q.blocks.map(({hash,rawBlockBytes,rawBlockSha256})=>({hash,rawBlockBytes,rawBlockSha256})));
    await checkRawQualification(controls,options);
    assert.throws(()=>readPublicationControls(wire,"f".repeat(64)),/digest or size differs/u);
  }
});
