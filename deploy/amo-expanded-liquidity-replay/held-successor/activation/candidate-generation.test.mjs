import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {verifyCandidateChunkRows,verifyCandidatePrewrite,verifyCandidateGeneration,CANDIDATE_TRANSACTION_SQL,CANDIDATE_CHUNKS_SQL,CANDIDATE_FRAME_SQL,CANDIDATE_HOT_SQL} from './candidate-generation.mjs';
import {CHUNK_CATALOG_SQL} from './physical-capacity-sql.mjs';
import {GENERATION_ROWS_SQL} from '../../physical-generation.mjs';
import {GOVERNED_RELATIONAL_BINDINGS_SQL} from '../../relations.mjs';
import {canonical} from '../native-provider/replay.mjs';
const h=x=>createHash('sha256').update(String(x)).digest('hex'),sha=b=>createHash('sha256').update(b).digest('hex');
const catalog={tableoid:'123',relfilenode:'124',xidEpoch:'1',catalogSha256:h('catalog'),storageContractSha256:h('contract')};
const tx={transactionXmin:'101',transactionEpoch:'1'},old={tableoid:'123',xmin:'101',ctid:'(8,1)',bytes:2};
test('new candidate chunks need actual writer xid and epoch; old chunks retain full tuple identity even on colliding xmin',()=>{
 const row={hash:h('chunk'),bytes:2,actual_bytes:2,tableoid:'123',xmin:'101',ctid:'(9,1)'};
 verifyCandidateChunkRows([row],[[row.hash,2,null]],catalog,tx);
 assert.throws(()=>verifyCandidateChunkRows([{...row,xmin:'102'}],[[row.hash,2,null]],catalog,tx),/actual source-bound/);
 assert.throws(()=>verifyCandidateChunkRows([row],[[row.hash,2,null]],catalog,{...tx,transactionEpoch:'0'}),/actual source-bound/);
 assert.throws(()=>verifyCandidateChunkRows([row],[[row.hash,2,old]],catalog,tx),/previously hashed/);
 verifyCandidateChunkRows([{...row,ctid:old.ctid}],[[row.hash,2,old]],catalog,tx);
});
function fixture(){
 const sourceBinding={sourceCommit:'a'.repeat(40),sourceManifestSha256:h('source')},databaseIdentity={systemIdentifier:'123',postmasterStartedUs:'1'};
 const rows=Array.from({length:128},(_,i)=>({height:977230+i,hash:h(i),oldNativeSha256:h('old'+i),newNativeSha256:h('new'+i),oldNativeBytes:2,newNativeBytes:2,
  currentMainRowSha256:h('main'+i),replacementFields:{expandedLiquidity:true},relationalBindings:{recordCount:0},oldEventSetCommitment:{sha256:h('oe'+i)},newEventSetCommitment:{sha256:h('ne'+i)}}));
 const anchor={height:977229,hash:h('anchor'),oldNativeSha256:h('oldanchor'),currentMainRowSha256:h('mainanchor')};
 const proofRows=rows.map((r,i)=>({...r,chunks:[[h('chunk'+i),2]],existingVersions:[null]}));
 const genRows=[anchor,...rows].map(r=>({height:r.height,hash:r.hash,mainSha256:r.currentMainRowSha256,nativeSha256:r.oldNativeSha256,nativeBytes:2,parts:1,
  manifestSha256:h('manifest'+r.height),generationSha256:h('generation'),archiveGenerationSha256:h('archive'),mainGenerationSha256:h('main'),canonicalGenerationSha256:h('canonical'),chunksGenerationSha256:h('chunks')}));
 const digest=createHash('sha256');for(const r of proofRows)digest.update(canonical(r));
 const generation={format:'work-amo-physical-generation-v1',sourceBinding,databaseIdentity,anchor:{height:anchor.height,hash:anchor.hash},selected:{height:rows.at(-1).height,hash:rows.at(-1).hash},
  frames:128,storageContractSha256:h('storage'),catalogSha256:h('oldcatalog'),rows:genRows,rowsSha256:sha(canonical(genRows).subarray(0,-1)),publicationAuthority:false,fullPhysicalVerificationRequired:true};
 const q={format:'work-amo-production-qualification-v1',qualified:true,publicationAuthority:false,sourceBinding,databaseIdentity,anchor,blocks:rows,tip:generation.selected,holdSha256:h('hold'),declaration:{txid:h('txid')},physicalGeneration:generation};
 const proof={header:{chunkCatalog:catalog},rows:proofRows,publicationAuthority:false};
 const transaction={format:'pow-amo-production-transaction-v1',sourceBinding,databaseIdentity,backendStartedUs:'2',qualificationSha256:h('q'),holdSha256:q.holdSha256,
  transactionId:String((1n<<32n)+101n),...tx,prewrite:{orderedChunkRowsSha256:digest.digest('hex'),chunkCatalog:catalog,prewriteAbsentChunks:128,prewriteChunkKeys:128},publicationAuthority:false,commitProved:false};
 let foreign=false,absent=false;
 const client={async query(sql,args){
  if(sql===CANDIDATE_TRANSACTION_SQL)return {rows:[{current_xid:null,horizon:String((1n<<32n)+102n),status:'committed'}]};
  if(sql===CHUNK_CATALOG_SQL)return {rows:[{tableoid:catalog.tableoid,relfilenode:catalog.relfilenode,xid_epoch:catalog.xidEpoch,catalog_sha256:catalog.catalogSha256,storage_contract_sha256:catalog.storageContractSha256,contract_valid:true}]};
  if(sql===CANDIDATE_CHUNKS_SQL)return {rows:JSON.parse(args[0]).map(([hash,bytes])=>({hash,bytes,tableoid:absent?null:'123',xmin:absent?null:foreign?'102':'101',ctid:absent?null:'(1,1)',actual_bytes:absent?null:bytes}))};
  if(sql===GENERATION_ROWS_SQL)return {rows:JSON.parse(args[0]).map(([height,hash])=>{const r=genRows[height-anchor.height];return {height,hash,native_sha:r.nativeSha256,native_bytes:'2',manifest_sha:r.manifestSha256,parts:1,present:1,
   archive_generation_sha:r.archiveGenerationSha256,canonical_generation_sha:r.canonicalGenerationSha256,chunks_generation_sha:r.chunksGenerationSha256,main_sha:r.mainSha256,main_generation_sha:r.mainGenerationSha256};})};
  if(sql===CANDIDATE_FRAME_SQL)return {rows:[{provenance:true,pointers:true}]};
  if(sql===GOVERNED_RELATIONAL_BINDINGS_SQL)return {rows:[{recordCount:0}]};
  if(sql===CANDIDATE_HOT_SQL)return {rows:rows.filter(r=>r.height%128>=args[0]&&r.height%128<=args[1]).sort((a,b)=>a.height%128-b.height%128).map(r=>({slot:r.height%128,height:r.height,hash:r.hash,native_bytes:'2',xmin:'101',verified:true}))};
  throw Error('unexpected fixed SQL');
 }};
 return {q,proof,transaction,client,foreign(){foreign=true;},absent(v){absent=v;},args:{client,qualification:q,qualificationSha256:h('q'),manifestSha256:h('manifest'),proof,transaction,checkDeadline(){},verifyOwner:async()=>true}};
}
test('locked pre-write observation refuses formerly missing keys that appeared',async()=>{
 const f=fixture();await assert.rejects(verifyCandidatePrewrite(f.client,f.proof),/previously missing/);
 f.absent(true);const actual=await verifyCandidatePrewrite(f.client,f.proof);assert.equal(actual.prewriteAbsentChunks,128);assert.equal(actual.orderedChunkRowsSha256,f.transaction.prewrite.orderedChunkRowsSha256);
});
test('fresh candidate reconciliation uses physical proof after an interrupted reply, never a committed flag',async()=>{
 const f=fixture();const result=await verifyCandidateGeneration(f.args);assert.equal(result.hotFrames,128);assert.equal(result.frames,128);assert.equal(f.transaction.commitProved,false);
 await assert.rejects(verifyCandidateGeneration({...f.args,transaction:undefined}),/authenticated real producer/);
 await assert.rejects(verifyCandidateGeneration({...f.args,transaction:{...f.transaction,prewrite:{...f.transaction.prewrite,orderedChunkRowsSha256:h('forged')}}}),/pre-write absence/);
 f.foreign();await assert.rejects(verifyCandidateGeneration(f.args),/actual source-bound/);
});
