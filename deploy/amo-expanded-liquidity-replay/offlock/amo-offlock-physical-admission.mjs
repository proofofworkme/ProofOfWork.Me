/** Pure capacity guard for detached preparation and fenced adoption. Not launch authority. */
import {MAX_AMO_ALLOCATED_STAGE_BYTES} from "../limits.mjs";
const G=1024**3, M=1024**2;
const sha=x=>typeof x==="string"&&/^[a-f0-9]{64}$/u.test(x);
const valid=x=>Number.isSafeInteger(x)&&x>=0;
function check(ok,msg){if(!ok)throw Error("detached physical admission: "+msg);}
function readNumbers(o,fields){
 check(o&&fields.every(k=>valid(o[k])), "missing or invalid measured capacity");
 return o;
}
function sum(...values){
 let n=0;
 for(const b of values){ check(valid(b)&&valid(n+b),"capacity arithmetic overflow"); n+=b; }
 return n;
}
export function checkDetachedCapacity({volume,wal,measurement,bounds,qualificationSha256,mode}){
 check(["prepare-segment","adopt"].includes(mode)&&sha(qualificationSha256),"exact operation and qualification required");
 readNumbers(volume,["totalBytes","availableBytes","freeInodes"]);
 readNumbers(wal,["availableBytes","freeInodes"]);
 check(volume.totalBytes>0&&volume.availableBytes<=volume.totalBytes,"invalid filesystem measurement");
 readNumbers(measurement,["allocatedStageBytes","stageAdditionalBytes","stageAdditionalInodes"]);
 readNumbers(bounds,["destinationChunkBytes","hotCacheBytes","tempBytes","destinationInodes","expectedWalBytes","checkpointReserveBytes"]);
 check(measurement.qualificationSha256===qualificationSha256&&bounds.qualificationSha256===qualificationSha256,
   "measurements are not bound to this qualification");
 check(measurement.physical===true&&bounds.conservative===true,"samples cannot authorize storage use");
 check(measurement.allocatedStageBytes<=MAX_AMO_ALLOCATED_STAGE_BYTES,"stage exceeds native capacity envelope");
 check(bounds.checkpointReserveBytes>=4*G&&bounds.tempBytes>=64*M,"unchanged reserve or scratch margin missing");
 // Available bytes already account for staged allocations. Reserving the existing
 // stage again would be incorrect; only additional transient/apply bytes go here.
 const floor=Math.ceil(volume.totalBytes/10), walFloor=22*G;
 const dataReservation=mode==="adopt" ? sum(bounds.destinationChunkBytes,bounds.hotCacheBytes,bounds.tempBytes,bounds.checkpointReserveBytes,measurement.stageAdditionalBytes)
   : sum(measurement.stageAdditionalBytes,bounds.tempBytes,bounds.checkpointReserveBytes);
 const inodeReservation=mode==="adopt" ? sum(measurement.stageAdditionalInodes,bounds.destinationInodes,128)
   : sum(measurement.stageAdditionalInodes,128);
 const requiredWal=sum(walFloor,bounds.expectedWalBytes);
 check(volume.availableBytes>=sum(floor,dataReservation),"existing data free-space floor would be crossed");
 check(volume.freeInodes>=inodeReservation,"insufficient data inodes");
 check(wal.availableBytes>=requiredWal&&wal.freeInodes>=128,"existing WAL reserve would be crossed");
 return {mode,dataReservation,dataMargin:volume.availableBytes-floor-dataReservation,
   walMargin:wal.availableBytes-requiredWal,existingStageAccountedByStatvfs:true,publicationAuthority:false};
}
