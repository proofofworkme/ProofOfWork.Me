/** Bounded parser for independently authenticated corrected-wire census pieces. */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {isDeepStrictEqual as equal} from 'node:util';
import {AMO_REPLAY_POLICY as policy} from '../../resource-policy.mjs';
import {canonical} from '../native-provider/replay.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex'),pin=x=>typeof x==='string'&&/^[a-f0-9]{64}$/u.test(x);
const exact=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&equal(Object.keys(x).sort(),k.split(' ').sort());
const int=(v,a,b)=>Number.isSafeInteger(v)&&v>=a&&v<=b,M=1024**2;
export function validateCensusRow(r){
 assert(exact(r,'height hash rowSha256 oldNativeSha256 newNativeSha256 newNativeBytes packedPreviewBytes chunks existingVersions spool')&&
  int(r.height,policy.anchorHeight+1,policy.anchorHeight+policy.maxReplayBlocks)&&['hash','rowSha256','oldNativeSha256','newNativeSha256'].every(k=>pin(r[k]))&&
  r.oldNativeSha256!==r.newNativeSha256&&int(r.newNativeBytes,2,policy.maxNativeFrameBytes)&&int(r.packedPreviewBytes,1,policy.maxNativeFrameBytes+M)&&
  Array.isArray(r.chunks)&&r.chunks.length===Math.ceil(r.newNativeBytes/65536)&&Array.isArray(r.existingVersions)&&r.existingVersions.length===r.chunks.length,'corrected chunk row shape differs');
 for(const [i,part]of r.chunks.entries()){
  const size=Math.min(65536,r.newNativeBytes-i*65536),v=r.existingVersions[i];
  assert(Array.isArray(part)&&part.length===2&&pin(part[0])&&part[1]===size,'ordered corrected chunk membership differs');
  assert(v===null||(exact(v,'tableoid xmin ctid bytes')&&['tableoid','xmin'].every(k=>typeof v[k]==='string'&&/^[1-9][0-9]{0,19}$/u.test(v[k]))&&
   typeof v.ctid==='string'&&/^\([0-9]{1,10},[1-9][0-9]{0,5}\)$/u.test(v.ctid)&&v.bytes===size),'verified existing chunk tuple differs');
 }
 const s=r.spool;
 assert(exact(s,'file segment sha256 bytes device inode allocatedBytes mtimeNs ctimeNs')&&s.file===r.height+'-'+r.hash+'.jsonb.gz'&&pin(s.sha256)&&
  /^detached-spool-release-[a-f0-9]{12}-segment-[0-9]{3,4}-[0-9]{8}$/u.test(s.segment)&&s.bytes===r.packedPreviewBytes&&
  int(s.allocatedBytes,1,policy.maxNativeFrameBytes+M)&&['device','inode','mtimeNs','ctimeNs'].every(k=>typeof s[k]==='string'&&/^[1-9][0-9]{0,20}$/u.test(s[k])),
  'actual protected corrected spool identity differs');return r;
}
export function readCensusRows(h,readPiece){
 const continued=h?.format==='pow-amo-corrected-chunk-census-v2';
 const common='format preparedRoot allocatedPayloadBytes sourceBinding replay selected physicalGenerationSha256 chunkCatalog frames newNativeBytes packedPreviewBytes chunks existingChunkVerificationBytes rowsSha256 encodedBytes decodedBytes pieces sourceReadWork publicationAuthority';
 assert(exact(h,common+(continued?' continuation payloadNamespaces pieceRuns':''))&&
  (continued||h.format==='pow-amo-corrected-chunk-census-v1')&&h.publicationAuthority===false&&int(h.frames,1,policy.maxReplayBlocks)&&
  h.selected?.height===policy.anchorHeight+h.frames&&pin(h.selected.hash)&&pin(h.physicalGenerationSha256)&&pin(h.rowsSha256)&&
  int(h.newNativeBytes,2,policy.maxNativeBytes)&&int(h.encodedBytes,1,128*M)&&int(h.decodedBytes,1,192*M)&&Array.isArray(h.pieces)&&h.pieces.length>0&&h.pieces.length<=policy.maxReplayBlocks,
  'bounded authenticated census header differs');
 let namespaces=[{first:policy.anchorHeight+1,last:h.selected.height,qualificationSha256:h.replay?.qualificationSha256}];
 if(continued){
  const v=h.continuation,p=v?.previous,r=v?.priorChunkVersionsRechecked;
  assert(exact(v,'previous before previousReplay previousRowsSha256 previousFrames previousNewNativeBytes priorChunkVersionsRechecked depth')&&
   exact(p,'runtimeSha256 invocationId planSha256 resultSha256')&&/^[a-f0-9]{32}$/u.test(p.invocationId)&&['runtimeSha256','planSha256','resultSha256'].every(k=>pin(p[k]))&&
   int(v.previousFrames,1,policy.maxReplayBlocks)&&int(h.frames-v.previousFrames,1,16)&&v.before?.height===policy.anchorHeight+v.previousFrames&&pin(v.before.hash)&&
   pin(v.previousRowsSha256)&&int(v.previousNewNativeBytes,2,policy.maxNativeBytes)&&int(v.depth,1,policy.maxReplayBlocks)&&
   exact(r,'uniqueChunks rows')&&int(r.uniqueChunks,1,2_000_000)&&r.rows===v.previousFrames&&Array.isArray(h.pieceRuns)&&h.pieceRuns.length===h.pieces.length&&
   h.pieceRuns.every(x=>typeof x==='string'&&/^[a-f0-9]{32}$/u.test(x)),'actual continued census lineage differs');
  namespaces=h.payloadNamespaces;
 }
 assert(Array.isArray(namespaces)&&namespaces.length>0&&namespaces.length<=policy.maxReplayBlocks,'bounded payload namespace history required');
 let last=policy.anchorHeight;
 for(const n of namespaces){assert(exact(n,'first last qualificationSha256')&&n.first===last+1&&int(n.last,n.first,h.selected.height)&&pin(n.qualificationSha256),'payload namespace coverage differs');last=n.last;}
 assert(last===h.selected.height,'incomplete original payload namespace coverage');
 const c=h.chunkCatalog;
 assert(exact(c,'tableoid relfilenode xidEpoch catalogSha256 storageContractSha256')&&['tableoid','relfilenode'].every(k=>typeof c[k]==='string'&&/^[1-9][0-9]{0,19}$/u.test(c[k]))&&
  typeof c.xidEpoch==='string'&&/^[0-9]{1,10}$/u.test(c.xidEpoch)&&pin(c.catalogSha256)&&pin(c.storageContractSha256),'exact chunk catalog incarnation required');
 const out=[],seen=new Map(),digest=createHash('sha256');let total=0,packed=0,chunks=0,existing=0,enc=0,dec=0,allocated=0;
 for(const [pieceIndex,p]of h.pieces.entries()){
  assert(exact(p,'sha256 encodedBytes decodedBytes first last frames')&&pin(p.sha256)&&int(p.encodedBytes,1,16*M)&&int(p.decodedBytes,1,16*M)&&
   p.first===policy.anchorHeight+out.length+1&&int(p.frames,1,policy.maxReplayBlocks)&&p.last===p.first+p.frames-1,'segmented census order differs');
  const raw=readPiece(p.sha256,continued?h.pieceRuns[pieceIndex]:null);assert(Buffer.isBuffer(raw)&&raw.length===p.encodedBytes&&sha(raw)===p.sha256,'census piece bytes differ');
  const decoded=gunzipSync(raw,{maxOutputLength:p.decodedBytes+1,info:true});
  assert(decoded.buffer.length===p.decodedBytes&&decoded.engine.bytesWritten===raw.length,'census gzip boundary differs');
  const values=JSON.parse(decoded.buffer.toString('utf8'));assert(Array.isArray(values)&&values.length===p.frames&&canonical(values).equals(decoded.buffer),'census duplicate fields or canonical bytes differ');
  enc+=raw.length;dec+=decoded.buffer.length;assert(enc<=128*M&&dec<=192*M,'complete census envelope exceeded');
  for(const value of values){
   const r=validateCensusRow(value);assert(r.height===policy.anchorHeight+out.length+1,'missing or repeated census row');
   const namespace=namespaces.find(n=>n.first<=r.height&&r.height<=n.last);assert(r.spool.segment.startsWith('detached-spool-release-'+namespace.qualificationSha256.slice(0,12)+'-segment-'),'payload moved from its genuine original namespace');
   out.push(r);total+=r.newNativeBytes;packed+=r.packedPreviewBytes;chunks+=r.chunks.length;allocated+=r.spool.allocatedBytes;digest.update(canonical(r));
   assert(out.length<=h.frames&&total<=policy.maxNativeBytes&&allocated<=policy.maxAllocatedStageBytes,'complete census finite resource bounds exceeded');
   for(const [i,part]of r.chunks.entries()){
    const v=[part[1],r.existingVersions[i]];
    if(seen.has(part[0]))assert(equal(seen.get(part[0]),v),'repeated chunk proof differs');
    else{seen.set(part[0],v);if(v[1]!==null)existing+=part[1];}
   }
  }
 }
 assert(equal([out.length,total,packed,chunks,existing,enc,dec,out.at(-1)?.hash,digest.digest('hex'),allocated],
  [h.frames,h.newNativeBytes,h.packedPreviewBytes,h.chunks,h.existingChunkVerificationBytes,h.encodedBytes,h.decodedBytes,h.selected.hash,h.rowsSha256,h.allocatedPayloadBytes]),'complete corrected census footer differs');
 const r=h.sourceReadWork;
 assert(r?.format===(continued?'pow-amo-corrected-native-chunk-source-readwork-v2':'pow-amo-corrected-native-chunk-source-readwork-v1')&&
  r.nativePreparationFormat==='work-amo-private-native-preparation-v2'&&r.publicationAuthority===false&&
  equal(r.sourceBinding,h.sourceBinding)&&equal(r.replay,h.replay)&&equal(r.selected,h.selected)&&r.generationHotFrames===256&&
  int(r.generationHotNativeBytes,1,256*policy.maxNativeFrameBytes)&&r.openingGeneration?.physicalGenerationSha256===h.physicalGenerationSha256&&
  r.closingGeneration?.physicalGenerationSha256===h.physicalGenerationSha256,'actual completed source pass differs');
 if(continued){const v=h.continuation;assert(equal(r.previousReplay,v.previousReplay)&&equal(r.before,v.before)&&
   r.fullFrames===out.length&&r.suffixFrames===out.length-v.previousFrames&&r.newNativeBytes===total-v.previousNewNativeBytes&&
   int(r.oldNativeBytes,1,16*policy.maxNativeFrameBytes)&&int(r.newNativeBytes,1,16*policy.maxNativeFrameBytes),
   'continued source work cannot claim a repeated full wire pass');
 }else assert(r.frames===out.length&&r.newNativeBytes===total&&int(r.oldNativeBytes,1,policy.maxNativeBytes-1),'complete original source pass differs');
 return out;
}
