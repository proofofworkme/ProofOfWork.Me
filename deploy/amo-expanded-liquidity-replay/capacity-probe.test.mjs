import test from "node:test";
import assert from "node:assert/strict";
import {censusSql,summarizeCapacity,observeCapacity} from "./capacity-probe.mjs";
const hash="a".repeat(64);
function observed(){return {opening:{height:978285,hash},closing:{height:978285,hash},headers:{database:"proof_indexer",sessionUser:"postgres",currentUser:"postgres",readOnly:"on",tempFileLimit:"0",tip:{height:978285,hash},expected:1056,observed:1056,distinctHeights:1056,validRows:1056,nativeBytes:54060359134,maxFrameBytes:81879306},volumes:{data:{path:"/data",totalBytes:2000000000000,availableBytes:223489511424,freeInodes:1000000},wal:{path:"/var/lib/postgresql/16/main/pg_wal",totalBytes:100000000000,availableBytes:38437490688,freeInodes:100000}},observedAt:"2026-12-01T06:07:36Z"};}
test("real-sized census separates header observations from unmeasured proposed capacity and authority",()=>{
 const result=summarizeCapacity(observed());assert.equal(result.frames,1056);assert.equal(result.headers.nativeBytes,54060359134);
 assert.equal(result.logical.proposedNativeBytes,null);assert.equal(result.logical.proposedMeasured,false);
 assert.equal(result.physicalCapacityVerified,false);assert.equal(result.publicationAuthority,false);assert.equal(result.headerCensusOnly,true);
});
test("stale, partial, privileged-role-disguised and uncontained sessions cannot establish a census",()=>{
 for(const mutate of [x=>x.closing.height++,x=>x.headers.tip.hash="b".repeat(64),x=>x.headers.observed--,
 x=>x.headers.distinctHeights--,x=>x.headers.validRows--,x=>x.headers.readOnly="off",x=>x.headers.tempFileLimit="1GB",
 x=>x.headers.currentUser="proof_indexer",x=>x.headers.nativeBytes=Number.MAX_SAFE_INTEGER+1,x=>x.volumes.data.availableBytes=-1]){
 const data=observed();mutate(data);assert.throws(()=>summarizeCapacity(data));}
});
test("fixed read-only SQL contains only validated scalar interpolation and explicitly zero temp space",()=>{
 const sql=censusSql(observed().opening);assert.match(sql,/REPEATABLE READ READ ONLY/);assert.match(sql,/SET LOCAL temp_file_limit='0'/);
 assert.match(sql,/SET LOCAL statement_timeout='4s'/);assert.match(sql,/ROLLBACK;$/);
 for(const tip of [{height:978285,hash:"'; DROP TABLE blocks; --"},{height:978285.5,hash},{height:9999999,hash}])assert.throws(()=>censusSql(tip));
});
test("a moving Core tip refuses after the bounded database and filesystem observations",async()=>{
 let reads=0,headers=0;const x=observed();await assert.rejects(observeCapacity({readCore:()=>({...x.opening,height:x.opening.height+reads++}),
 readHeaders:()=>{headers++;return x.headers;},readVolumes:()=>x.volumes,now:()=>x.observedAt}),/checkpoint changed/);
 assert.equal(reads,2);assert.equal(headers,1);
});
