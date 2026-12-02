import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {parseAmoReplayPolicy} from "./resource-policy.mjs";
const raw=readFileSync(new URL("./limits.json",import.meta.url),"utf8");
function python(bytes){
 const path=fileURLToPath(new URL("./replay_policy.py",import.meta.url));
 const p=spawnSync("python3",["-IB","-c",'import runpy,sys,json,base64; m=runpy.run_path(sys.argv[1]); print(json.dumps(m["read_policy"](base64.b64decode(sys.argv[2]))))',path,Buffer.from(bytes).toString("base64")],{encoding:"utf8",timeout:5000});
 return p.status===0?JSON.parse(p.stdout):null;
}
test("JS and Python admit exactly the same source-bound finite policy",()=>{
 assert.deepEqual(python(raw),parseAmoReplayPolicy(raw));
 const old=JSON.parse(raw);
 const bad=[raw.trim(),raw.replace('"model":','"model":"duplicate", "model":'),
  JSON.stringify({...old,unknown:1},null,2)+"\n"];
 for(const [key,value] of [["maxReplayBlocks",1345],["maxContinuationBlocks",32],["maxNativeBytes",0],
  ["maxAllocatedStageBytes",56*1024**3],["maxQualificationBytes",256*1024**2],["maxRawBytes",true]])
  bad.push(JSON.stringify({...old,[key]:value},null,2)+"\n");
 for(const bytes of bad){assert.throws(()=>parseAmoReplayPolicy(bytes));assert.equal(python(bytes),null);}
});

 test("copied Python runtimes retain the shared finite policy and continuation directory bounds",()=>{
 for(const name of ["native-admission/test_chunk_entry.py","native-cold/test_production_tail.py"]){
 const path=fileURLToPath(new URL("./held-successor/"+name,import.meta.url));
 const p=spawnSync("python3",["-IB",path],{encoding:"utf8",timeout:10000});
 assert.equal(p.status,0,p.stderr||p.error?.message);
 }
 });
