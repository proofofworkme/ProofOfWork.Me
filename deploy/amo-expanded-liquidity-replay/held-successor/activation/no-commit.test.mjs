import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {observeOriginalProductionGeneration as observe} from "./no-commit.mjs";
const h="a".repeat(64),sha=x=>createHash("sha256").update(x).digest("hex");
function fixture(){
 const rows=Array.from({length:798},(_,i)=>({height:977229+i,hash:i.toString(16).padStart(64,"0"),
  previousBlockHash:(i-1).toString(16).padStart(64,"0"),currentMainRowSha256:h,oldNativeSha256:h}));
 const q={format:"work-amo-production-qualification-v1",qualified:true,publicationAuthority:false,
  sourceBinding:{current:h},ownerAuthoritySha256:h,holdSha256:h,attempt:"amo-250k-fixture",tip:{height:978026,hash:rows.at(-1).hash},
  anchor:rows[0],blocks:rows.slice(1),databaseIdentity:{systemIdentifier:"7652445986754609384",databaseName:"proof_indexer",port:5432}};
 const raw=Buffer.from("fresh production qualification"),state={matched:798,publishers:0,supersessions:null,closed:0,fences:0,change:false};
 const fence={holdSha256:h,supervisorInvocationId:"b".repeat(32),exclusiveSupervisor:true,writerProcessesAbsent:true,controlledUnitsDrained:true};
 const args={qualificationBytes:raw,qualificationSha256:sha(raw),readProductionQualification:()=>q,
  request:{...q,supervisorInvocationId:fence.supervisorInvocationId},profile:{sourceBinding:q.sourceBinding,anchorHeight:977229,lastHeight:979277},
  readDrainFence:async()=>{state.fences++;return {...fence,...(state.change&&state.fences>1?{writerProcessesAbsent:false}:{})};},
  client:{async query(sql){if(sql.startsWith("SELECT catalog"))return {rows:[{catalog:{original:true},supersessions:state.supersessions}]};
   if(sql.startsWith("WITH p"))return {rows:[{matched:state.matched}]};
   if(sql.includes("pg_stat_activity"))return {rows:[{publishers:state.publishers}]};return {rows:[]};}},
  readDatabaseIdentity:async()=>q.databaseIdentity,readIndexTip:async()=>q.tip,readActualMainnetHash:async()=>q.tip.hash,
  storageSql:()=>"catalog",catalogPin:sha(JSON.stringify({original:true})),stableJson:JSON.stringify,supersessions:"proof_indexer.supersessions",
  openSession:async()=>{},closeSession:async()=>{state.closed++;}};
 return {q,state,fence,args};
}
test("fresh original generation and independent terminal fence prove no commit",async()=>{
 const f=fixture(),proof=await observe(f.args);
 assert.equal(proof.outcome,"not-committed");assert.equal(proof.checkedUnchangedPointers,798);assert.equal(f.state.closed,1);
 assert.equal(proof.pointerDigestSha256,sha([f.q.anchor,...f.q.blocks].map(r=>[r.height,r.hash,h,h].join("|")).join("\n")));
});
test("catalog, pointer or active database writer differences never infer rollback",async()=>{
 for(const mutation of [{matched:797},{publishers:1},{supersessions:"proof_indexer.supersessions"}]){
  const f=fixture();Object.assign(f.state,mutation);await assert.rejects(observe(f.args));assert.equal(f.state.closed,1);
 }
});
test("retained process absence must hold both before and after the independent session",async()=>{
 const f=fixture();f.fence.writerProcessesAbsent=false;await assert.rejects(observe(f.args));assert.equal(f.state.closed,0);
 const g=fixture();g.state.change=true;await assert.rejects(observe(g.args));assert.equal(g.state.closed,1);
});
test("rollback rehearsal evidence cannot authorize production recovery",async()=>{
 const f=fixture();f.q.format="work-amo-held-rollback-evidence-v1";f.q.qualified=false;
 await assert.rejects(observe(f.args));assert.equal(f.state.closed,0);
});
test("qualification bytes and original ancestry must remain exact",async()=>{
 const f=fixture();f.args.qualificationBytes=Buffer.from("different");await assert.rejects(observe(f.args));
 const g=fixture();g.q.blocks[4].previousBlockHash=h;await assert.rejects(observe(g.args));assert.equal(g.state.closed,0);
});
