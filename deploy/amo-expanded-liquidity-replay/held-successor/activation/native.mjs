/** Native production operations. CLI wrappers supply only protected lookup identifiers. */
import fs from "node:fs";
import {createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
import {isDeepStrictEqual as equal} from "node:util";
import {PROFILE} from "./profile.mjs";
import {protectedBytes,openProductionAuthority} from "./authority.mjs";
import {openQualificationOwner,openCapacityOwner,inspectProductionOwner} from "./owner-guard.mjs";
import {observeProductionQualifierTerminal} from "./terminal.mjs";
import {readProductionQualification,publishProductionQualified,verifyProductionPublication} from "./production-publish.mjs";
import {encodeSegmentedQualification,MAX_QUALIFICATION_HEADER_BYTES} from "./production-segments.mjs";
import {qualifyProductionNode} from "./production-collector.mjs";
import {openProductionNativePreparation} from "./production-prefix.mjs";
import {openProductionCustody} from "./production-custody.mjs";
import {heldNodeReadback} from "./amo-held-node-readback.mjs";
import {stationaryIndex} from "./amo-prove-stationary-index.mjs";
import * as pre from "../../preflight.mjs";
import * as qualifier from "../../qualify.mjs";
import {openQualificationSessions} from "../native-provider/sessions.mjs";
import {publicationPeerClient,checkRawQualification} from "../../publish-cli.mjs";
import {openStageCustody} from "../../offlock/custody.mjs";
import {stableJson,supersessions} from "../../storage.mjs";
import {nativeTransitionStorageContractSql,NATIVE_TRANSITION_STORAGE_BASELINE_SHA256} from "../../../../server/db/native-transition-storage.mjs";
import {observeOriginalProductionGeneration} from "./no-commit.mjs";
import {observeWriterAbsence} from "./absence.mjs";
import {openProductionCensus} from "./census-native.mjs";
import {measurePreparedCapacity} from "./physical-capacity.mjs";
const sha=b=>createHash("sha256").update(b).digest("hex");
const need=(ok,why)=>{if(!ok)throw Error("Production native operation: "+why);};
function put(folder,name,bytes){
 const fd=fs.openSync(folder+"/"+name,fs.constants.O_CREAT|fs.constants.O_EXCL|fs.constants.O_WRONLY|fs.constants.O_NOFOLLOW,0o600);
 try{fs.writeFileSync(fd,bytes);fs.fsyncSync(fd);}finally{fs.closeSync(fd);}
 const dir=fs.openSync(folder,fs.constants.O_DIRECTORY|fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW);try{fs.fsyncSync(dir);}finally{fs.closeSync(dir);}
}
export async function runProductionQualifier(ownerInvocationId,requestSha256,nodeRuntimeSha256){
 const owner=openQualificationOwner(ownerInvocationId,requestSha256),s=owner.scope;
 need(s.nodeRuntimeSha256===nodeRuntimeSha256,"exact rendered operation inventory differs");await owner.verify();
 put(owner.folder,"production-qualifier-child.json",Buffer.from(JSON.stringify({format:"pow-amo-production-qualifier-claim-v1",ownerInvocationId,
  qualifierInvocationId:process.env.INVOCATION_ID,requestSha256,publicationAuthority:false})+"\n"));
 const preparation=openProductionNativePreparation({scope:owner.flatScope,nativeRoot:PROFILE.nativeRoot,
  stage:PROFILE.stageRoot+"/deploy/amo-expanded-liquidity-replay",sourceBinding:PROFILE.sourceBinding,endMonotonicNs:s.endMonotonicNs});
 const result=await qualifyProductionNode({preflight:pre,qualifier,readQualification:()=>{throw Error("Legacy prefix cannot enter production");},env:process.env,
  sourceManifest:PROFILE.nativeRoot+"/review-pending-source-manifest.json",tip:s.tip,holdSha256:s.holdSha256,attempt:s.owner.attempt,
  endMonotonicNs:BigInt(s.endMonotonicNs),nativePreparation:preparation,openSessions:openQualificationSessions,
  ownerAuthoritySha256:s.ownerAuthoritySha256,verifyProductionOwner:owner.verify});
 await owner.verify();const bytes=encodeSegmentedQualification(result),receiptSha256=sha(bytes);
 readProductionQualification(bytes,receiptSha256);
 put(owner.folder,"production-qualification.bin",bytes);await owner.reopen();
 return {phase:"production-qualification-complete",format:result.format,qualified:true,publicationAuthority:false,
  ownerInvocationId,ownerAuthoritySha256:s.ownerAuthoritySha256,receiptSha256,holdSha256:s.holdSha256,tip:result.tip,frames:result.blocks.length};
}
function socketIdentity(port){
 need(port===5432,"wrong original database port");
 const uid=Number(execFileSync("/usr/bin/id",["-u","postgres"],{encoding:"utf8",timeout:4000,maxBuffer:4096}));
 const s=fs.lstatSync("/var/run/postgresql/.s.PGSQL."+port,{bigint:true});need(s.isSocket()&&s.uid===BigInt(uid),"actual PostgreSQL socket differs");
 return [s.dev,s.ino,s.uid,s.mode,s.ctimeNs];
}
async function execute(action,ownerInvocationId,permitSha256,requestSha256){
 const authority=openProductionAuthority({action,ownerInvocationId,permitSha256,requestSha256});await authority.verify();
 const p=authority.permit,folder=PROFILE.nativeRoot+"/production-owner-"+ownerInvocationId;
 const bytes=protectedBytes(folder+"/production-qualification.bin",p.qualificationSha256,128*1024**2,{privateFile:true});
 const q=readProductionQualification(bytes,p.qualificationSha256),terminal=observeProductionQualifierTerminal(p);
 const capacity=JSON.parse(protectedBytes(folder+"/production-capacity.json",p.capacitySha256,65536,{privateFile:true}));
 need(BigInt(capacity.observedAtMonotonicNs)>=BigInt(terminal.terminalMonotonicNs),"capacity predates the actual fresh qualification terminal");
 need(q.databaseIdentity.databaseName==="proof_indexer"&&q.databaseIdentity.systemIdentifier==="7652445986754609384"&&q.databaseIdentity.port===5432,"wrong actual production database");
 const capacityRequest=JSON.parse(protectedBytes(folder+"/production-capacity-request.json",undefined,65536,{privateFile:true}));
 need(capacityRequest.qualificationSha256===p.qualificationSha256&&capacityRequest.holdSha256===p.holdSha256&&capacityRequest.ownerAuthoritySha256===p.ownerAuthoritySha256,"original measured capacity selector differs");
 const candidateProof=await openProductionCensus({ownerInvocationId,qualification:q,qualificationSha256:p.qualificationSha256,tail:capacityRequest.tail,verifyOwner:authority.verify});
 const source={detachedReadOnly:true,qualificationSha256:p.qualificationSha256,sourceManifestSha256:PROFILE.sourceBinding.sourceManifestSha256,
  databaseIdentitySha256:sha(stableJson(q.databaseIdentity)+"\n")};
 const custody=openStageCustody({...openProductionCustody(q,source,p),manifestSha256:p.custodySha256,source});
 need(custody.publicationAuthority===false&&custody.frames===q.blocks.length&&equal(custody.tip,q.tip)&&await custody.preflight(q)===true,"production custody differs");
 const sessions=await openQualificationSessions(),read=sessions.client,rpc=pre.coreRpc(process.env);
 let peer,peerError;
 try{
  await read.connect();await sessions.freshClient.connect();
  const ro=await read.query("SHOW transaction_read_only");need(ro.rows[0]?.transaction_read_only==="on","restricted production reader must be read-only");
  const socket=socketIdentity(q.databaseIdentity.port);
  peer=publicationPeerClient(q.databaseIdentity.databaseName,q.databaseIdentity.port);
  peer.on("error",e=>{peerError=e;});await peer.connect();
  const who=await peer.query("SELECT session_user='postgres' AND current_user='postgres' AND inet_server_addr() IS NULL AS peer, current_database() AS db");
  need(who.rows.length===1&&who.rows[0].peer===true&&who.rows[0].db===q.databaseIdentity.databaseName,"actual local administrator peer required");
  const checkTime=()=>{if(peerError)throw peerError;need(Date.now()<(action==="publish"?p.notAfterMs:p.restorationByMs),"native production deadline expired");};
  async function verifyDB(){checkTime();const d=await pre.readDatabaseIdentity(read,api=>pre.readPeerDatabaseIdentity(peer,api));
   need(equal(d,q.databaseIdentity)&&equal(socketIdentity(q.databaseIdentity.port),socket),"actual production database/socket identity changed");}
  await verifyDB();const evidence=pre.replayEvidence({client:read,freshClient:sessions.freshClient,rpc});
  const readback=heldNodeReadback({holdSha256:p.holdSha256,attempt:p.owner.attempt});
  const witness=async()=>{await authority.verify();const v=await stationaryIndex({tip:q.tip,holdSha256:p.holdSha256,...readback,
   readIndexedTip:()=>pre.readIndexTip(read),coreRpc:rpc,deadline:checkTime});
   need(v.actualCore.height>=q.finalCore.height&&await evidence.readCanonicalHash(q.initialCore.height)===q.initialCore.hash&&
    await evidence.readCanonicalHash(q.finalCore.height)===q.finalCore.hash&&await evidence.readCanonicalHash(v.actualCore.height)===v.actualCore.hash,"actual production Core branch changed");return v;};
  const detachedPlan={kind:"detached-native-chunks-v1",source,async preflight(verified,mode){await authority.verify();need(mode===action,"production plan mode differs");return custody.preflight(verified);}};
  if(action==="publish")Object.assign(detachedPlan,{async guard(tip){need(equal(tip,q.tip),"detached production tip changed");await witness();return true;},
   async readFrame(block){await authority.verify();const frame=await custody.readFrame(block);await authority.verify();return frame;}});
  const args={client:peer,qualificationBytes:bytes,qualificationSha256:p.qualificationSha256,authority,candidateProof,databaseIdentity:q.databaseIdentity,
   detachedPlan,readTip:async()=>(await witness()).index,readCanonicalHash:evidence.readCanonicalHash,
   async verifySource(binding,time){await authority.verify();protectedBytes(folder+"/production-qualification.bin",p.qualificationSha256,128*1024**2,{privateFile:true});
    await verifyDB();await checkRawQualification(q,evidence,()=>{time();checkTime();});
    return pre.verifySourceBinding(PROFILE.nativeRoot+"/review-pending-source-manifest.json",PROFILE.sourceBinding.sourceManifestSha256,binding,"composed");}};
  if(action==="publish")Object.assign(args,{maintenanceBudgetMs:p.txBudgetMs,maintenanceDeadlineMs:p.notAfterMs,
   readLockedIndexTip:pre.readIndexTip,readLockedCoreTip:async()=>(await witness()).actualCore});
  const result=await(action==="publish"?publishProductionQualified(args):verifyProductionPublication(args));
  checkTime();await authority.reopen();
  return {...result,phase:action==="publish"?"production-writer-complete":"production-reconciliation-complete",ownerInvocationId,permitSha256,requestSha256};
 } finally {const closed=await Promise.allSettled([peer?.end(),sessions.close()]);for(const r of closed)if(r.status==="rejected")throw r.reason;}
}
export const runProductionWriter=(...args)=>execute("publish",...args);
export const runProductionReconciliation=(...args)=>execute("verify",...args);

export async function runProductionOriginal(ownerInvocationId,permitSha256,requestSha256){
 const authority=openProductionAuthority({action:"original",ownerInvocationId,permitSha256,requestSha256});await authority.verify();
 const p=authority.permit,folder=PROFILE.nativeRoot+"/production-owner-"+ownerInvocationId;
 const bytes=protectedBytes(folder+"/production-qualification.bin",p.qualificationSha256,128*1024**2,{privateFile:true});
 const q=readProductionQualification(bytes,p.qualificationSha256);observeProductionQualifierTerminal(p);
 const client=publicationPeerClient(q.databaseIdentity.databaseName,q.databaseIdentity.port),rpc=pre.coreRpc(process.env),socket=socketIdentity(q.databaseIdentity.port);
 let peerError;client.on("error",e=>{peerError=e;});
 const proof=await observeOriginalProductionGeneration({qualificationBytes:bytes,qualificationSha256:p.qualificationSha256,readProductionQualification,
  request:{ownerAuthoritySha256:p.ownerAuthoritySha256,holdSha256:p.holdSha256,attempt:p.owner.attempt,tip:p.tip,supervisorInvocationId:ownerInvocationId},profile:PROFILE,
  async readDrainFence(){if(peerError)throw peerError;need(equal(socketIdentity(q.databaseIdentity.port),socket),"original observer socket changed");return observeWriterAbsence(authority);},
  client,readDatabaseIdentity:c=>pre.readDatabaseIdentity(c,api=>pre.readPeerDatabaseIdentity(c,api)),readIndexTip:pre.readIndexTip,
  readActualMainnetHash:height=>rpc("getblockhash",[height]),storageSql:nativeTransitionStorageContractSql,catalogPin:NATIVE_TRANSITION_STORAGE_BASELINE_SHA256,
  stableJson,supersessions,async openSession(){await client.connect();const {rows}=await client.query("SELECT session_user='postgres' AND current_user='postgres' AND inet_server_addr() IS NULL AS peer, current_database() AS db");
   need(rows.length===1&&rows[0].peer===true&&rows[0].db===q.databaseIdentity.databaseName,"original observer is not actual local administrator");},closeSession:()=>client.end()});
 await authority.reopen();const result={...proof,requestSha256},raw=Buffer.from(stableJson(result)+"\n");
 put(folder,"production-original-generation.json",raw);await authority.verify();
 return {...result,phase:"production-original-generation-complete",proofSha256:sha(raw)};
}

export async function runProductionInspection(ownerInvocationId,qualificationSha256){
 const bytes=protectedBytes(PROFILE.nativeRoot+"/production-owner-"+ownerInvocationId+"/production-qualification.bin",qualificationSha256,128*1024**2,{privateFile:true});
 const q=readProductionQualification(bytes,qualificationSha256),scope=await inspectProductionOwner(ownerInvocationId,q,qualificationSha256);
 observeProductionQualifierTerminal(scope);
 const header=Object.fromEntries(Object.keys(q).filter(k=>k!=="blocks").map(k=>[k,q[k]]));
 const result={phase:"production-inspection-complete",format:"pow-amo-production-inspection-v1",filePin:qualificationSha256,count:q.blocks.length,header,publicationAuthority:false};
 need(Buffer.byteLength(JSON.stringify(result))+1<=MAX_QUALIFICATION_HEADER_BYTES+512,"production inspection exceeds fixed header budget");return result;
}

export async function runProductionCapacity(ownerInvocationId,requestSha256,nodeRuntimeSha256){
 const owner=openCapacityOwner(ownerInvocationId,requestSha256),s=owner.scope;
 need(s.nodeRuntimeSha256===nodeRuntimeSha256,"exact capacity source subset differs");await owner.verify();
 const bytes=protectedBytes(owner.folder+"/production-qualification.bin",s.qualificationSha256,128*1024**2,{privateFile:true});
 const q=readProductionQualification(bytes,s.qualificationSha256),original=await inspectProductionOwner(ownerInvocationId,q,s.qualificationSha256);
 observeProductionQualifierTerminal(original);
 need(equal(original.owner,s.owner)&&equal(q.tip,s.tip)&&q.holdSha256===s.holdSha256&&q.ownerAuthoritySha256===s.ownerAuthoritySha256,"capacity owner/q scope differs");
 const proof=await openProductionCensus({ownerInvocationId,qualification:q,qualificationSha256:s.qualificationSha256,tail:s.tail,verifyOwner:owner.verify});
 const sessions=await openQualificationSessions();let active=false;
 try{
  await sessions.client.connect();await sessions.freshClient.connect();
  need(equal(await pre.readDatabaseIdentity(sessions.client,sessions.readPeer),q.databaseIdentity),"capacity actual database identity differs");
  const rpc=pre.coreRpc(process.env);
  const verify=async()=>{await owner.verify();need(equal(await pre.readIndexTip(sessions.freshClient),q.tip),"capacity held index advanced");return true;};
  const branch=async()=>{await verify();for(const point of [q.tip,q.initialCore,q.finalCore])need(await rpc("getblockhash",[point.height])===point.hash,"capacity original Core branch changed");
   need(equal(await pre.readDatabaseIdentity(sessions.freshClient,sessions.readPeer),q.databaseIdentity),"capacity database identity changed");
   pre.verifySourceBinding(PROFILE.nativeRoot+"/review-pending-source-manifest.json",PROFILE.sourceBinding.sourceManifestSha256,q.sourceBinding,"active");};
  await branch();await sessions.client.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");active=true;
  const result=await measurePreparedCapacity({client:sessions.client,qualification:q,qualificationSha256:s.qualificationSha256,
   censusRows:proof.rows,censusHeader:proof.header,qualificationFileBytes:bytes.length,checkDeadline:owner.deadline,verifyOwner:verify});
  await sessions.client.query("ROLLBACK");active=false;await branch();await owner.reopen();
  const complete={...result,requestSha256,ownerInvocationId,capacityInvocationId:process.env.INVOCATION_ID},raw=Buffer.from(stableJson(complete)+"\n");
  put(owner.folder,"production-physical-census.json",raw);await owner.verify();
  return {phase:"production-capacity-census-complete",format:complete.format,proofSha256:sha(raw),requestSha256,ownerInvocationId,
   qualificationSha256:s.qualificationSha256,holdSha256:q.holdSha256,ownerAuthoritySha256:q.ownerAuthoritySha256,tip:q.tip,publicationAuthority:false};
 }finally{if(active)await sessions.client.query("ROLLBACK");await sessions.close();}
}
