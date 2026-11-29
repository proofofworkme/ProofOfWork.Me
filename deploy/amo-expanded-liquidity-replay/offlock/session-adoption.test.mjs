import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {gzipSync} from "node:zlib";
import {importDetachedChunks} from "./session-adoption.mjs";
const sha=b=>createHash("sha256").update(b).digest("hex");
function fx(){
 const raw=Buffer.concat([Buffer.from([1]),Buffer.from('{"fixture":"'+ "B".repeat(4_350_000)+'"}')]);
 const compressed=gzipSync(raw);
 const source={detachedReadOnly:true,qualificationSha256:sha("Q"),sourceManifestSha256:sha("S"),databaseIdentitySha256:sha("D")};
 const block={height:977230,hash:sha("B"),newNativeBytes:raw.length,newNativeSha256:sha(raw)};
 const frameReceipt={...source,height:block.height,blockHash:block.hash,nativeBytes:raw.length,nativeSha256:sha(raw),compressedBytes:compressed.length,compressedSha256:sha(compressed)};
 const calls=[];
 const client={query:async (sql,args)=>{calls.push({sql,args});return {rows:[{matched:args?.[0]?.length}]};}};
 return {raw,calls,client,qualified:{tip:{height:block.height,hash:block.hash},blocks:[block]},source,
  guard:async()=>true,readFrame:async()=>({compressed,frameReceipt})};
}
test("chunks are installed in bounded batches without commit or new writer authority",async()=>{
 const f=fx();
 const r=await importDetachedChunks(f);
 const insert=f.calls.filter(x=>x.sql.includes('INSERT INTO proof_indexer.work_transition_chunks_v1'));
 assert.deepEqual(insert.map(x=>x.args[0].length),[64,3]);
 assert.deepEqual(Buffer.concat(insert.flatMap(x=>x.args[1])),f.raw);
 assert.equal(r.frames,1);assert.equal(r.publicationAuthority,false);
 assert.ok(!f.calls.some(x=>/^COMMIT|^ROLLBACK|^LOCK/u.test(x.sql)));
});
test("writer grant and exact collision are checked, no later frame recorded",async()=>{
 const wrong=fx();wrong.guard=async()=>false;
 await assert.rejects(importDetachedChunks(wrong),/authority absent/);
 assert.equal(wrong.calls.length,0);
 const f=fx(), base=f.client.query;
 f.client.query=async (q,a)=>{const r=await base(q,a);return q.startsWith("SELECT count")?{rows:[{matched:0}]}:r;};
 await assert.rejects(importDetachedChunks(f),/conflicting chunk/);
 assert.ok(!f.calls.some(x=>x.sql.startsWith("INSERT INTO pg_temp")));
});
