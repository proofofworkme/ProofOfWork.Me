import test from "node:test";
import assert from "node:assert/strict";
import {MAX_AMO_REPLAY_BLOCKS,MAX_AMO_NATIVE_BYTES,MAX_AMO_RAW_BYTES,MAX_AMO_ALLOCATED_STAGE_BYTES,MAX_AMO_QUALIFICATION_BYTES,validAmoReplaySpan,validAmoQualificationSize} from "../limits.mjs";
test("anchored count and transport byte ceilings remain independent",()=>{
 assert.equal(MAX_AMO_REPLAY_BLOCKS,2048);
 for (const n of [767,768,769,896,897,902,903,1024,1025,1152,1153,1202,1344,1362,2048]) assert.equal(validAmoReplaySpan(n),true);
 for (const n of [0,-1,896.5,2049,Infinity]) assert.equal(validAmoReplaySpan(n),false);
 assert.equal(MAX_AMO_NATIVE_BYTES,128*1024**3);
 assert.equal(MAX_AMO_ALLOCATED_STAGE_BYTES,48*1024**3);
 assert.equal(MAX_AMO_RAW_BYTES,4*1024**3);
 assert.equal(MAX_AMO_QUALIFICATION_BYTES,128*1024**2);
 assert.equal(validAmoQualificationSize(MAX_AMO_QUALIFICATION_BYTES+1),false);
});
