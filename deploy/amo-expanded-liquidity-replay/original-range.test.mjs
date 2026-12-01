import test from "node:test";
import assert from "node:assert/strict";
import {verifyOriginalRange,HEADER,physicalFrame} from "./preflight.mjs";
import {MAX_AMO_REPLAY_BLOCKS} from "./limits.mjs";
const anchor={height:977229,hash:"a".repeat(64),currentMainRowSha256:"b".repeat(64),oldNativeSha256:"c".repeat(64)};
function fixture(fault=false){const observed=[],client={async query(sql,args){
 if(sql===HEADER)return {rows:[{current_main_row_sha256:anchor.currentMainRowSha256,native_sha256:anchor.oldNativeSha256,native_bytes:"12",payload:{__powNativeStorage:{sha256:anchor.oldNativeSha256}}}]};
 assert.equal(sql,physicalFrame);observed.push(args[0]);return {rows:[{verified:!(fault&&args[0]===anchor.height+1)}]};
 }};return {client,observed};}
test("physical verifier consumes lazy tail rows and anchor instead of silently skipping them",async()=>{
 const {client,observed}=fixture(),row={...anchor,height:anchor.height+1,oldNativeBytes:12};
 await verifyOriginalRange(client,{anchor,blocks:(function*(){yield row;})()});
 assert.deepEqual(observed,[anchor.height,row.height]);
 await assert.rejects(verifyOriginalRange(fixture(true).client,{anchor,blocks:(function*(){yield row;})()}),/physical frame changed/);
 await assert.rejects(verifyOriginalRange(client,{anchor,blocks:{length:0}}),/bounded original native range/);
});
test("unbounded iterables stop at the finite physical verification frame ceiling",async()=>{
 const {client,observed}=fixture();
 await assert.rejects(verifyOriginalRange(client,{anchor,blocks:(function*(){while(true)yield anchor;})()}),/exceeds frame bound/);
 assert.equal(observed.length,MAX_AMO_REPLAY_BLOCKS+1);
});
