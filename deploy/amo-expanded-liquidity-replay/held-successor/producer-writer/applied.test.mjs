import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { isBuiltin, registerHooks } from "node:module";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { test } from "node:test";
import { digest, renderOperations } from "./render.mjs";
import { encodeHeldEvidence } from "./held-wire.mjs";
import { openOriginal } from "../restoration/original-pointers.mjs";
import { encodeSegmentedQualification, isSegmentedRows } from "../../qualification-segments.mjs";

const evidenceDir=process.env.AMO_HELD_REVIEW_INPUTS;
const stage=new URL("../../",import.meta.url);
const H=x=>x.repeat(64);
function sourceOf(file) { return readFileSync(file,"utf8"); }
function one(s,a,b) { assert.equal(s.split(a).length,2,a); return s.replace(a,b); }
function setup() {
  const ops=renderOperations(evidenceDir);
  const evidence=pathToFileURL(resolve(evidenceDir)+"/");
  const fixture=new URL("amo-held-qualification-partner/held-qualification.test.mjs",evidence);
  let f=sourceOf(fixture);
  assert.equal(digest(f),"21de8c40490b9edd61e10e376c33aac08377e1ac6e7286f07e3e13774dd5dd99");
  // Reuse the original dual-engine fixture including both read-only snapshots.
  // Its archive and relational projections operate on synthetic native rows.
  f=f.slice(0,f.indexOf('test("held two-block'));
  f=one(f,'import { source } from "./fixture-loader.mjs";','const source=new URL('+JSON.stringify(stage.href)+');');
  f=one(f,'function fixture(fault = "") {','export function fixture(fault = "") {');
  f=one(f,"paired: true, blockCount: 2","paired: false, blockCount: 797, occupiedHeights: new Set([977230,977231])");
  f=one(f,'sourceCommit: "eb1c','baselineCommit: "a".repeat(40), sourceCommit: "eb1c');
  f=one(f,'databaseName: "fixture", systemIdentifier: "17"','databaseName: "proof_indexer", systemIdentifier: "7652445986754609384"');
  const writer=new URL("amo-held-writer-partner/held-writer-entry.mjs",evidence);
  const guard=new URL("publish.mjs",stage);
  const sourceMap=new Map([[fixture.href,f]]);
  for(const [name,body] of Object.entries(ops)) {
    const url=(name==="qualify.mjs" || name==="preflight.mjs") ? new URL(name,stage) :
      name.endsWith("/held-guarded-publish.mjs") ? guard : new URL(name,evidence);
    sourceMap.set(url.href,body);
  }
  const wires=new Map();
  const nativePorts={
    "held-writer-host.mjs":'export const openWriterInputs=(...a)=>globalThis.hostTest.inputs(...a);',
    "preflight.mjs":'export const readDatabaseIdentity=async(r,peer)=>{return peer(await globalThis.hostTest.db());};'+
      'export const readPeerDatabaseIdentity=async(p,d)=>{return d;};export const readIndexTip=()=>globalThis.hostTest.tip();'+
      'export const replayEvidence=()=>globalThis.hostTest.evidence();',
    "publish-cli.mjs":'export {checkRawQualification} from '+JSON.stringify(new URL("publish-cli.mjs",stage).href)+
      ';export const publicationPeerClient=(...a)=>globalThis.hostTest.peer(...a);',
    "offlock/custody.mjs":'export const openStageCustody=a=>globalThis.hostTest.custody(a);',
  };
  for(const [key,body] of Object.entries(nativePorts)) wires.set(key,"data:text/javascript,"+encodeURIComponent(body));
  const loader=registerHooks({
    resolve(spec,ctx,next) {
      const remote="/deploy/amo-expanded-liquidity-replay/";
      const local=spec.includes(remote) && spec.startsWith("/opt/") ? spec.slice(spec.indexOf(remote)+remote.length) : spec;
      if(ctx.parentURL===writer.href) {
        const port=wires.get(local.replace(/^\.\//u,""));
        if(port) return {url:port,shortCircuit:true};
      }
      if(local!==spec) return next(new URL(local,stage).href,ctx);
      try { return next(spec,ctx); }
      catch(e) {
        if(e.code!=="ERR_MODULE_NOT_FOUND"||isBuiltin(spec)||/^[./]|^[a-z]+:/iu.test(spec)||
           !process.env.AMO_REVIEW_NODE_DEPS) throw e;
        return next(spec,{...ctx,parentURL:pathToFileURL(resolve(process.env.AMO_REVIEW_NODE_DEPS,"package.json")).href});
      }
    },
    load(url,ctx,next){
      return sourceMap.has(url)?{format:"module",source:sourceMap.get(url),shortCircuit:true}:next(url,ctx);
    },
  });
  return {fixture,writer,guard,evidence,loader,guardSource:ops["amo-held-writer-partner/held-guarded-publish.mjs"]};
}

test("original held producer and writer admit exact segmented rows with an independent original pointer readback",{
  skip:!evidenceDir && "set AMO_HELD_REVIEW_INPUTS to the retained, authenticated operational inputs",
}, async () => {
  const h=setup();
  try {
    const [{fixture},{runHeldRollbackWriter},guard,{verifyHeldWriterPermitBytes},{controlledUnits}] =
      await Promise.all([import(h.fixture.href),import(h.writer.href),import(h.guard.href),
        import(new URL("amo-held-writer-permit.mjs",h.evidence)),import(new URL("amo-prove-stationary-index.mjs",h.evidence))]);
    const t=fixture(), q=await t.run();
    assert.equal(q.blocks.length,797);
    assert.ok(isSegmentedRows(q.blocks));
    assert.ok(q.blocks[1].protocolCounts.protocolRecordCount>0);
    assert.ok(t.reads.includes("closing:archive:"+q.tip.height));
    const engine=await import(new URL("qualify.mjs",stage));
    const measured=await engine.measureExpandedLiquidityReplay({...t.f.options,
      readTip:()=>assert.fail("historical sizing used live tip equality"),
      readHistoricalBoundary:async()=>({selected:q.tip,publicationAuthority:false})});
    assert.equal(measured.format,"work-amo-historical-sizing-replay-v1");
    assert.equal(measured.qualified,false);assert.equal(measured.publicationAuthority,false);
    assert.equal(measured.counters[0],797);assert.ok(!Object.hasOwn(measured,"blocks"));
    await assert.rejects(engine.replayHeldExpandedLiquidityRange({...t.f.options,readTip:undefined,
      readHistoricalBoundary:async()=>({})},{assertHeld:async()=>{},checkDeadline(){}}),/distinct held boundary/);
    const legacy=encodeHeldEvidence(q,q.holdSha256);
    assert.ok(legacy.equals(Buffer.from(JSON.stringify(q)+"\n")));
    const wire=encodeSegmentedQualification(q), sha=digest(wire);
    // Execute the capacity child's actual bounded loader block in memory. Its
    // official reader must accept both legitimate wire encodings without ever
    // granting the stock qualification type access to the rollback-only path.
    const capacity=sourceOf(new URL("../native-admission/held-capacity-entry.mjs",import.meta.url));
    const begin=capacity.indexOf(" const readerSource=protectedBytes(PROFILE.helpers.reader.path"),end=capacity.indexOf(" const q=readHeldRollbackEvidence(raw",begin);
    assert.ok(begin>0&&end>begin);
    const runLoader=Object.getPrototypeOf(async function(){}).constructor("PROFILE","protectedBytes","pathToFileURL","registerHooks","need",capacity.slice(begin,end)+"return readHeldRollbackEvidence;");
    const readerPath=resolve(evidenceDir,"amo-held-writer-partner/held-guarded-publish.mjs"),readerBytes=Buffer.from(h.guardSource),readerPin=digest(readerBytes);
    const loadReader=pin=>runLoader({replayRoot:stage.pathname.replace(/\/$/u,""),helpers:{reader:{path:readerPath,sha256:pin}}},(file,expected)=>{
      assert.equal(file,readerPath);if(digest(readerBytes)!==expected)throw Error("actual reader source pin differs");return readerBytes;
    },pathToFileURL,registerHooks,(ok,why)=>{if(!ok)throw Error(why);});
    await assert.rejects(loadReader(H("0")),/source pin/);
    const capacityReader=await loadReader(readerPin);
    for(const raw of [legacy,wire]){
      const opened=capacityReader(raw,digest(raw),q.holdSha256);assert.equal(opened.blocks.length,797);assert.deepEqual(opened.tip,q.tip);
      assert.throws(()=>capacityReader(raw,H("0"),q.holdSha256),/digest/);
    }
    const stockWire=encodeSegmentedQualification({...q,format:"work-amo-expanded-liquidity-replay-qualification-v3",qualified:true});
    assert.throws(()=>capacityReader(stockWire,digest(stockWire),q.holdSha256),/exact held rollback evidence/);
    const restored=openOriginal(wire,{qualificationSha256:sha,holdSha256:q.holdSha256,attempt:q.attempt,tip:q.tip},
      q.sourceBinding,guard.readHeldRollbackEvidence);
    assert.equal(restored.projection.pointers.length,798);
    assert.deepEqual(restored.projection.pointers.at(-1),[q.tip.hash,q.blocks.at(-1).currentMainRowSha256,q.blocks.at(-1).oldNativeSha256]);
    assert.throws(()=>openOriginal(wire,{qualificationSha256:sha,holdSha256:H("a"),attempt:q.attempt,tip:q.tip},
      q.sourceBinding,guard.readHeldRollbackEvidence),/held rollback evidence/u);
    assert.throws(()=>guard.readQualification(wire,sha),/segmented stock qualification header|authority/u);
    assert.throws(()=>guard.readHeldRollbackEvidence(wire,H("0"),q.holdSha256),/digest/u);
    const mixed=encodeSegmentedQualification({...q,checkpointVerified:true});
    assert.throws(()=>guard.readHeldRollbackEvidence(mixed,digest(mixed),q.holdSha256),/held qualification header/u);
    const cross=encodeSegmentedQualification({...q,format:"work-amo-expanded-liquidity-replay-qualification-v3",qualified:true});
    assert.throws(()=>guard.readQualification(cross,digest(cross)),/stock qualification header|authority/u);

    const inv="8".repeat(32), request=H("b"), txBudgetMs=4500000, now=Date.now();
    const {sourceCommit,sourceTree,sourceManifestSha256}=q.sourceBinding;
    const permit={format:"work-amo-held-rollback-writer-permit-v1",mode:"rehearse-only",
      releaseId:"eb1c7b45063c-20261129T002239Z",sourceCommit,sourceTree,sourceManifestSha256,
      publicationAuthority:false,holdSha256:q.holdSha256,qualificationSha256:sha,
      custodySha256:H("1"),capacitySha256:H("2"),authorizationSha256:H("3"),supervisorSha256:H("4"),
      supervisorInvocationId:inv,ownerApprovalMessageId:"Sentinel_"+"8".repeat(32),tip:q.tip,txBudgetMs,
      restoreBudgetMs:900000,notBeforeMs:now-1000,notAfterMs:now+txBudgetMs+60000,restorationByMs:now+txBudgetMs+960000};
    const permitBytes=Buffer.from(JSON.stringify(permit)+"\n"), expected={...permit,sha256:digest(permitBytes)};
    const socket="fixture-local-peer", statements=[], db=q.databaseIdentity;
    let withdrawn=false, claimed=0, peers=0, checks=0, snapshots=0;
    const row=value=>({rows:[value]});
    const canon=async height=>t.f.hashes.get(height)??H("9");
    async function rpc(method,args) {
      if(method==="getblockhash") return canon(args[0]);
      assert.equal(method,"getblockchaininfo");
      return {chain:"main",initialblockdownload:false,headers:q.finalCore.height,blocks:q.finalCore.height,bestblockhash:q.finalCore.hash};
    }
    globalThis.hostTest={
      inputs(i,r) {
        assert.equal(i,inv);assert.equal(r,request);
        return {attempt:q.attempt,readQualification:()=>wire,
          readPermit:()=>{checks++;return verifyHeldWriterPermitBytes(withdrawn?Buffer.from("withdrawn"):permitBytes,expected,Date.now());},
          checkTarget:v=>assert.deepEqual(v.databaseIdentity,db), verifyQualifierTerminal:v=>assert.equal(v.rollbackOnly,true),
          custody:()=>({}), claim:()=>{claimed++;}, readSession:()=>({connectionParameters:{port:db.port},async connect(){},
            async query(sql){assert.equal(sql,"SHOW transaction_read_only");return row({transaction_read_only:"on"});},async end(){}}),
          socketIdentity:()=>socket,rpc,readback:()=>({readHold:()=>({markerSha256:q.holdSha256,heldReceiptMatches:true,
            releaseId:permit.releaseId,incumbentRetained:true}),readUnits:()=>controlledUnits.map(unit=>({
              unit,loadState:"loaded",activeState:"inactive",jobPending:false,activeChild:false}))}),
          verifySource:binding=>{assert.deepEqual(binding,q.sourceBinding);return true;}
        };
      },
      custody:({source})=>({publicationAuthority:false,frames:q.blocks.length,tip:q.tip,async preflight(v){
        assert.ok(isSegmentedRows(v.blocks));assert.equal(source.qualificationSha256,sha);return true;
      }}),
      db:()=>db,tip:()=>q.tip,evidence:()=>({...t.f.options,readCanonicalHash:canon}),
      peer(name,port) {
        peers++;assert.equal(name,db.databaseName);assert.equal(port,db.port);
        return {on(){},async connect(){},async end(){},async query(sql){
          if(sql.startsWith("SELECT session_user")) return row({peer:true,db:name});
          if(sql.startsWith("BEGIN ISOLATION")) {statements.push("BEGIN");return {};}
          if(sql==="ROLLBACK") {statements.push(sql);return {};}
          assert.notEqual(sql,"COMMIT");
          if(sql.includes("pg_control_system() AS")||sql.includes("FROM pg_control_system()")) {
            snapshots++;return row({...db,databaseName:"different-incumbent"});
          }
          if(sql.startsWith("SET LOCAL") || sql.includes("pg_catalog.set_config") ||
             sql.includes("pg_advisory_xact_lock") || sql.startsWith("LOCK TABLE"))return {};
          assert.fail("Unrecognized fixture query");
        }};
      }
    };
    // Full writer entry, real protected permit validator, original stationary-index and
    // guarded executor. A conflicting native DB identity triggers an acknowledged rollback.
    await assert.rejects(runHeldRollbackWriter(inv,request),e=>e.name==="RehearsalRolledBackError"&&/wrong database identity/u.test(e.message));
    assert.deepEqual(statements,["BEGIN","ROLLBACK"]);
    assert.deepEqual([claimed,peers,snapshots],[1,1,1]);
    assert.ok(checks>5);
    withdrawn=true;
    await assert.rejects(runHeldRollbackWriter(inv,request),/permit digest/u);
    assert.deepEqual([claimed,peers,snapshots],[1,1,1]);
    assert.deepEqual(statements,["BEGIN","ROLLBACK"]);
  } finally {delete globalThis.hostTest;h.loader.deregister();}
});
