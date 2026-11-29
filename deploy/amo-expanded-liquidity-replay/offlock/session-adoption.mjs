/**
 * Private native writer-fence adapter. The supplied transaction must already
 * have the stock controller's writer locks and exact source/tip admission.
 * No access to live sessions, shell, files or transport is acquired here.
 */
import {isDeepStrictEqual as equal} from "node:util";
import {verifyChunks} from "./amo-offlock-native-loader.mjs";
import {validAmoReplaySpan} from "../limits.mjs";
const BATCH=64; // At most 4 MiB of native chunk bytes in a bound statement.
const NO_AUTH=Object.freeze({publicationAuthority:false});
const ADD_CHUNKS=`INSERT INTO proof_indexer.work_transition_chunks_v1(hash,data)
 SELECT DISTINCT ON (v.hash) v.hash,v.data FROM unnest($1::bytea[],$2::bytea[]) v(hash,data)
 ORDER BY v.hash ON CONFLICT DO NOTHING`;
const CHECK_CHUNKS=`SELECT count(*)::int AS matched
 FROM unnest($1::bytea[],$2::bytea[]) v(hash,data)
 JOIN proof_indexer.work_transition_chunks_v1 c ON c.hash=v.hash AND c.data=v.data`;
const ATTACH_FRAME=`INSERT INTO pg_temp.prepared_native_rows(h,block,frame) VALUES($1,$2,$3::jsonb)`;
function need(ok,message){ if(!ok)throw new Error("AMO detached writer staging: "+message);}
async function putBatch(client,entries){
 const pins=entries.map(x=>Buffer.from(x.sha256,"hex"));
 const data=entries.map(x=>x.data);
 await client.query(ADD_CHUNKS,[pins,data]);
 const r=await client.query(CHECK_CHUNKS,[pins,data]);
 need(r.rows?.length===1&&r.rows[0].matched===entries.length,"new or conflicting chunk differs");
}
/**
 * `readFrame` must resolve files from a protected vetted custody plan. The
 * original write transaction decides whether to roll back; this helper can
 * never commit, unlock or enable writers.
 */
export async function importDetachedChunks({client,qualified,source,readFrame,guard,expectedExistingManifestCount=0}){
 need(typeof client?.query==="function"&&typeof readFrame==="function"&&typeof guard==="function"&&
   Array.isArray(qualified?.blocks)&&validAmoReplaySpan(qualified.blocks.length)&&
   equal(qualified.tip,{height:qualified.blocks.at(-1)?.height,hash:qualified.blocks.at(-1)?.hash})&&
   expectedExistingManifestCount===0,"exact reviewed stage required");
 need(await guard(qualified.tip)===true,"writer/custody authority absent");
 await client.query("CREATE TEMP TABLE prepared_native_rows(h int PRIMARY KEY,block text NOT NULL,frame jsonb NOT NULL) ON COMMIT DROP");
 const reports=[];
 for(const block of qualified.blocks){
   need(await guard(qualified.tip)===true,"writer/custody authority changed");
   const {compressed,frameReceipt,frameSource=source}=await readFrame(block);
   need(frameSource.databaseIdentitySha256===source.databaseIdentitySha256,"foreign database frame source");
   const transformed=verifyChunks({compressed,frameReceipt,source:frameSource,qualifiedBlock:block,capability:NO_AUTH});
   let sub=[];
   for(const entry of transformed.chunks()){
     sub.push(entry);
     if(sub.length===BATCH){await putBatch(client,sub);sub=[];}
   }
   if(sub.length)await putBatch(client,sub);
   await client.query(ATTACH_FRAME,[block.height,block.hash,JSON.stringify(transformed.manifest)]);
   reports.push({height:block.height,hash:block.hash,wireBytes:transformed.manifest.bytes,parts:transformed.manifest.parts.length});
 }
 need(await guard(qualified.tip)===true,"closing writer/custody authority changed");
 return {complete:true,frames:reports.length,tip:qualified.tip,publicationAuthority:false};
}
