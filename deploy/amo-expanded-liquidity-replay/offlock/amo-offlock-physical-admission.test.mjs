import test from "node:test";
import assert from "node:assert/strict";
import {checkDetachedCapacity} from "./amo-offlock-physical-admission.mjs";
const g=1024**3,h="1".repeat(64);
const f=()=>({mode:"adopt",qualificationSha256:h,volume:{totalBytes:1700*g,availableBytes:222*g,freeInodes:10000},
 wal:{availableBytes:25*g,freeInodes:700},
 measurement:{allocatedStageBytes:17*g,stageAdditionalBytes:g,stageAdditionalInodes:30,qualificationSha256:h,physical:true},
 bounds:{destinationChunkBytes:37*g,hotCacheBytes:6*g,tempBytes:g,destinationInodes:20,expectedWalBytes:g,checkpointReserveBytes:4*g,qualificationSha256:h,conservative:true}});
test("actual free space already counts allocated stage bytes",()=>{
 const r=checkDetachedCapacity(f()); assert.equal(r.dataMargin,3*g);assert.equal(r.walMargin,2*g);
 assert.equal(r.publicationAuthority,false);
});
test("aggregate sample and another qualification cannot confer authority",()=>{
 const s=f();s.bounds.conservative=false;assert.throws(()=>checkDetachedCapacity(s),/samples/);
 const q=f();q.measurement.qualificationSha256="2".repeat(64);assert.throws(()=>checkDetachedCapacity(q),/qualification/);
});
test("preserve data and WAL floors, inodes and exact bounded overhead",()=>{
 const examples=[
 [x=>x.volume.availableBytes-=4*g,/data free-space/], [x=>x.wal.availableBytes=22*g,/WAL reserve/],
 [x=>x.volume.freeInodes=150,/inodes/],[x=>x.bounds.checkpointReserveBytes=0,/reserve/],
 [x=>x.bounds.destinationChunkBytes=Number.MAX_SAFE_INTEGER,/arithmetic overflow/],
 ];
 for(const [mut,err] of examples){const x=f();mut(x);assert.throws(()=>checkDetachedCapacity(x),err);}
});
test("a bounded preparation reservation is not adoption approval",()=>{
 const q=f();q.mode="prepare-segment";q.volume.availableBytes=182*g;
 assert.equal(checkDetachedCapacity(q).publicationAuthority,false);
 q.mode="adopt";assert.throws(()=>checkDetachedCapacity(q),/data free-space/);
});

test("larger logical replay never raises the physical stage reservation",()=>{
 const x=f();x.measurement.allocatedStageBytes=48*g;
 assert.equal(checkDetachedCapacity(x).publicationAuthority,false);
 x.measurement.allocatedStageBytes++;
 assert.throws(()=>checkDetachedCapacity(x),/stage exceeds native capacity envelope/);
});
