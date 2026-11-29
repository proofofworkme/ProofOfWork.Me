import test from "node:test";
import assert from "node:assert/strict";
import {MAX_AMO_REPLAY_BLOCKS,MAX_AMO_NATIVE_BYTES,MAX_AMO_RAW_BYTES,MAX_AMO_QUALIFICATION_BYTES,validAmoReplaySpan,validAmoQualificationSize} from "../limits.mjs";
test("only the explicitly approved count is widened",()=>{
 assert.equal(MAX_AMO_REPLAY_BLOCKS,896);
 for (const n of [767,768,769,896]) assert.equal(validAmoReplaySpan(n),true);
 for (const n of [0,-1,896.5,897,Infinity]) assert.equal(validAmoReplaySpan(n),false);
 assert.equal(MAX_AMO_NATIVE_BYTES,48*1024**3);
 assert.equal(MAX_AMO_RAW_BYTES,4*1024**3);
 assert.equal(MAX_AMO_QUALIFICATION_BYTES,128*1024**2);
 assert.equal(validAmoQualificationSize(MAX_AMO_QUALIFICATION_BYTES+1),false);
});
