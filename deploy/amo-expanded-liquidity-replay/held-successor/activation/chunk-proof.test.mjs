import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {canonical} from '../native-provider/replay.mjs';
import {readCensusRows} from './chunk-proof.mjs';
const h=b=>createHash('sha256').update(b).digest('hex');
function fixture(){
 const r={height:977230,hash:'a'.repeat(64),rowSha256:'b'.repeat(64),oldNativeSha256:'c'.repeat(64),newNativeSha256:'d'.repeat(64),newNativeBytes:2,
  packedPreviewBytes:22,chunks:[['e'.repeat(64),2]],existingVersions:[null],spool:{file:'977230-'+('a'.repeat(64))+'.jsonb.gz',segment:'detached-spool-release-111111111111-segment-000-20261201',
   sha256:'f'.repeat(64),bytes:22,device:'64514',inode:'123',allocatedBytes:4096,mtimeNs:'1',ctimeNs:'1'}};
 const raw=canonical([r]),piece=gzipSync(raw),sourceBinding={sourceManifestSha256:'1'.repeat(64)},replay={invocationId:'2'.repeat(32),planSha256:'6'.repeat(64),resultSha256:'7'.repeat(64),qualificationSha256:'1'.repeat(64)},selected={height:r.height,hash:r.hash};
 const header={format:'pow-amo-corrected-chunk-census-v1',preparedRoot:'/data/fixture',allocatedPayloadBytes:4096,sourceBinding,replay,selected,physicalGenerationSha256:'3'.repeat(64),
  chunkCatalog:{tableoid:'123',relfilenode:'124',xidEpoch:'0',catalogSha256:'4'.repeat(64),storageContractSha256:'5'.repeat(64)},frames:1,newNativeBytes:2,packedPreviewBytes:22,chunks:1,
  existingChunkVerificationBytes:0,rowsSha256:h(canonical(r)),encodedBytes:piece.length,decodedBytes:raw.length,pieces:[{sha256:h(piece),encodedBytes:piece.length,decodedBytes:raw.length,first:977230,last:977230,frames:1}],
  sourceReadWork:{format:'pow-amo-corrected-native-chunk-source-readwork-v1',nativePreparationFormat:'work-amo-private-native-preparation-v2',sourceBinding,replay,selected,frames:1,oldNativeBytes:2,newNativeBytes:2,generationHotFrames:256,generationHotNativeBytes:256,
   openingGeneration:{physicalGenerationSha256:'3'.repeat(64)},closingGeneration:{physicalGenerationSha256:'3'.repeat(64)},publicationAuthority:false},publicationAuthority:false};
 return {r,header,piece};
}
test('bounded census parser preserves source-produced rows and rejects altered pieces/footer/source',()=>{
 const f=fixture();assert.deepEqual(readCensusRows(f.header,()=>f.piece),[f.r]);
 for(const change of [h=>h.rowsSha256='0'.repeat(64),h=>h.frames=2,h=>h.pieces[0].first++,h=>h.sourceReadWork.closingGeneration.physicalGenerationSha256='0'.repeat(64),h=>h.chunkCatalog.extra=true]){
  const altered=structuredClone(f.header);change(altered);assert.throws(()=>readCensusRows(altered,()=>f.piece));
 }
 const damaged=Buffer.from(f.piece);damaged[15]^=1;assert.throws(()=>readCensusRows(f.header,()=>damaged),/piece bytes/);
});

test('continued census retains original pieces/namespaces and counts only genuine suffix wire work',()=>{
 const f=fixture(),r={...structuredClone(f.r),height:977231,hash:'9'.repeat(64)};
 r.spool.file=r.height+'-'+r.hash+'.jsonb.gz';r.spool.segment=r.spool.segment.replace('111111111111','888888888888');r.spool.inode='124';
 const raw=canonical([r]),piece=gzipSync(raw),header=structuredClone(f.header),prior=structuredClone(f.header);
 Object.assign(header,{format:'pow-amo-corrected-chunk-census-v2',frames:2,newNativeBytes:4,packedPreviewBytes:44,chunks:2,allocatedPayloadBytes:8192,
  selected:{height:r.height,hash:r.hash},rowsSha256:h(Buffer.concat([canonical(f.r),canonical(r)])),
  encodedBytes:f.piece.length+piece.length,decodedBytes:canonical([f.r]).length+raw.length,replay:{...prior.replay,invocationId:'3'.repeat(32),qualificationSha256:'8'.repeat(64)},
  continuation:{previous:{runtimeSha256:'4'.repeat(64),invocationId:'5'.repeat(32),planSha256:'6'.repeat(64),resultSha256:'7'.repeat(64)},
   before:prior.selected,previousReplay:prior.replay,previousRowsSha256:prior.rowsSha256,previousFrames:1,previousNewNativeBytes:2,priorChunkVersionsRechecked:{rows:1,uniqueChunks:1},depth:1},
  payloadNamespaces:[{first:977230,last:977230,qualificationSha256:'1'.repeat(64)},{first:977231,last:977231,qualificationSha256:'8'.repeat(64)}],pieceRuns:['5'.repeat(32),'6'.repeat(32)]});
 header.pieces.push({sha256:h(piece),encodedBytes:piece.length,decodedBytes:raw.length,first:r.height,last:r.height,frames:1});
 header.sourceReadWork={...prior.sourceReadWork,format:'pow-amo-corrected-native-chunk-source-readwork-v2',replay:header.replay,selected:header.selected,
  before:prior.selected,previousReplay:prior.replay,suffixFrames:1,fullFrames:2};delete header.sourceReadWork.frames;
 const origins=[],read=(key,origin)=>{origins.push(origin);return key===h(f.piece)?f.piece:piece;};
 assert.deepEqual(readCensusRows(header,read),[f.r,r]);assert.deepEqual(origins,header.pieceRuns);
 for(const change of [v=>v.sourceReadWork.newNativeBytes=4,v=>v.payloadNamespaces[0].last++,v=>v.continuation.priorChunkVersionsRechecked.rows=2,v=>v.pieceRuns[0]='../escape']){
  const bad=structuredClone(header);change(bad);assert.throws(()=>readCensusRows(bad,read));
 }
});
