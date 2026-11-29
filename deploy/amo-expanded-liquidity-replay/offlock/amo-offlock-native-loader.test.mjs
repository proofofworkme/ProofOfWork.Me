import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {gzipSync} from "node:zlib";
import { verifyChunks } from "./amo-offlock-native-loader.mjs";
const sha=x=>createHash("sha256").update(x).digest("hex");
function scenario(wire=Buffer.concat([Buffer.from([1]),Buffer.from(JSON.stringify({fixture:"test".repeat(65000)}))])){
  const compressed=gzipSync(wire), source={detachedReadOnly:true,qualificationSha256:sha("q"),sourceManifestSha256:sha("s"),databaseIdentitySha256:sha("db")};
  const frameReceipt={...source,height:977230,blockHash:sha("hash"),nativeSha256:sha(wire),nativeBytes:wire.length,
    compressedBytes:compressed.length,compressedSha256:sha(compressed)};
  return {wire,compressed,source,frameReceipt,qualifiedBlock:{height:977230,hash:frameReceipt.blockHash,newNativeSha256:frameReceipt.nativeSha256,newNativeBytes:wire.length},
    capability:{publicationAuthority:false}};
}
test("stock envelope roundtrip, exact ordered partial tail and no mutable alias",()=>{
 const s=scenario(),out=verifyChunks(s), parts=[...out.chunks()];
 assert.deepEqual(Buffer.concat(parts.map(p=>p.data)),s.wire);
 assert.deepEqual(parts.map(p=>p.sha256),out.manifest.parts);
 assert.equal(parts.at(-1).data.length,s.wire.length%65536);
 assert.equal(sha(s.wire),out.manifest.sha256);
 parts[0].data[0]=0;
 assert.equal([...out.chunks()][0].data[0],1);
 assert.equal(out.publicationAuthority,false);
});
test("refuse altered compressed bytes, wrong root identity and release claims",()=>{
 for(const [mut,re] of [
  [x=>x.compressed[1]^=1,/compressed bytes/],
  [x=>x.source.databaseIdentitySha256=sha("another"),/custody/],
  [x=>x.qualifiedBlock.hash=sha("reorg"),/qualified row/],
  [x=>x.capability.publicationAuthority=true,/custody/],
 ]){const x=scenario();mut(x);assert.throws(()=>verifyChunks(x),re);}
 assert.throws(()=>verifyChunks(scenario(Buffer.from([2,55,55]))),/wire frame/);
});
