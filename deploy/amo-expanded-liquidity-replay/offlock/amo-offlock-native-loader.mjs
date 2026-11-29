/** Private byte/manifest adapter. No database, filesystem, or publication authority. */
import {createHash} from "node:crypto";
import {gunzipSync} from "node:zlib";
const CHUNK=64*1024, LIMIT=128*1024**2;
const sha=x=>createHash("sha256").update(x).digest("hex");
const hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/u.test(x);
function need(ok,msg){if(!ok)throw Error("detached native loader: "+msg);}
export function verifyChunks({compressed,source,frameReceipt,qualifiedBlock,capability}){
  // Authorization here identifies intended validated inputs only; it explicitly
  // cannot authorize a database transaction, custody change, or publication.
  need(source?.detachedReadOnly===true && capability?.publicationAuthority===false &&
    hex(source.qualificationSha256) && source.qualificationSha256===frameReceipt?.qualificationSha256 &&
    source.sourceManifestSha256===frameReceipt.sourceManifestSha256 && hex(source.sourceManifestSha256) &&
    source.databaseIdentitySha256===frameReceipt.databaseIdentitySha256 && hex(source.databaseIdentitySha256),
    "qualification/source/custody metadata differs");
  need(qualifiedBlock?.height===frameReceipt.height && qualifiedBlock.hash===frameReceipt.blockHash &&
    qualifiedBlock.newNativeSha256===frameReceipt.nativeSha256 && hex(frameReceipt.nativeSha256) &&
    qualifiedBlock.newNativeBytes===frameReceipt.nativeBytes && Number.isSafeInteger(frameReceipt.nativeBytes) &&
    frameReceipt.nativeBytes>=2 && frameReceipt.nativeBytes<=LIMIT,"exact qualified row differs");
  need(Buffer.isBuffer(compressed)&&compressed.length>0&&compressed.length<=LIMIT+1024**2&&
    compressed.length===frameReceipt.compressedBytes&&hex(frameReceipt.compressedSha256)&&
    sha(compressed)===frameReceipt.compressedSha256,"sealed compressed bytes differ");
  const wire=gunzipSync(compressed,{maxOutputLength:frameReceipt.nativeBytes});
  need(wire.length===frameReceipt.nativeBytes&&wire[0]===1&&sha(wire)===frameReceipt.nativeSha256,
    "authentic PG16 JSONB wire frame required");
  // Never leave mutable chunk views sharing bytes after admission.
  const digests=[];
  for(let i=0;i<wire.length;i+=CHUNK)digests.push(sha(wire.subarray(i,i+CHUNK)));
  const manifest=Object.freeze({model:"audit31-native-jsonb-chunks-v1",sha256:frameReceipt.nativeSha256,
    bytes:wire.length,parts:Object.freeze(digests)});
  function * chunks(){
    for(let i=0,j=0;i<wire.length;i+=CHUNK,j++){
      const data=Buffer.from(wire.subarray(i,i+CHUNK));
      need(sha(data)===digests[j],"chunk data changed after validation");
      yield {ordinal:j,sha256:digests[j],data};
    }
  }
  return {manifest,chunks,publicationAuthority:false};
}
