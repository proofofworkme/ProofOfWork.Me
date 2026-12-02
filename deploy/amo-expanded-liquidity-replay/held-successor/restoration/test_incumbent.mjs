/** Tests the rendered original serializable read-only Native/Core incumbent gate. */
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {spawnSync} from "node:child_process";
import {readFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {stableJson} from "../../storage.mjs";
import {nativeTransitionStorageContractSql as storageSql} from "../../../../server/db/native-transition-storage.mjs";
const args=process.argv.slice(2);
if(args.length!==1) throw Error("Pass frozen operational evidence directory");
const r=spawnSync("python3",["-B","-c","import sys;from render import render_incumbent;print(render_incumbent(sys.argv[1],3))",args[0]],
 {cwd:fileURLToPath(new URL("./",import.meta.url)),encoding:"utf8"});
assert.equal(r.status,0,r.stderr);
const {readIncumbentEvidence}=await import("data:text/javascript;base64,"+Buffer.from(r.stdout).toString("base64"));
const catalog=JSON.parse(readFileSync(new URL("../../../work-batch-replay/catalog-after.json",import.meta.url)));
const hash=n=>createHash("sha256").update(String(n)).digest("hex"), anchor=977229;
async function observe(height,prefixHeight,alter){
 const sql=[],core=[];
 const client={async connect(){},async end(){},async query(q,param){
   sql.push(q);
   if(q.startsWith("SELECT system_identifier"))return {rows:[{system_id:"7652445986754609384"}]};
   if(q==="SELECT "+storageSql()+" AS catalog") return {rows:[{catalog}]};
   if(q.startsWith("WITH tip AS")){
    const [p,max]=param;
    assert.equal(max,p===null?978573:p+3);
    for(const s of ["canonical:fault","frame_parent=previous_block_hash","prior_hash=previous_block_hash",
       "native_hash=archived_hash","jsonb_send(to_jsonb(m))"])assert.ok(q.includes(s));
    const row={tip:{height,hash:hash(height)},rows:height-anchor+1,pointerDigestSha256:hash("pointer"+height),
      prefix:p===null?null:{height:p,hash:hash(p),rows:p-anchor+1,pointerDigestSha256:hash("pointer"+p)},
      tail:p===null?[]:Array.from({length:Math.max(0,height-p)},(_,i)=>({height:p+i+1,hash:hash(p+i+1),parent:hash(p+i)})),
      allUnambiguous:true,supersessionsAbsent:true,nativePublishers:0};
    if(alter==="order")row.tail.reverse();
    if(alter==="gap")row.tail.pop();
    if(alter==="archive")row.allUnambiguous=false;
    if(alter==="parent")row.tail[1].parent=hash("changed");
    return {rows:[{incumbent:row}]};
   }
   assert.ok(["BEGIN ISOLATION LEVEL SERIALIZABLE READ ONLY DEFERRABLE","SET LOCAL statement_timeout='12s'","SET LOCAL lock_timeout='1s'","ROLLBACK"].includes(q));
 }};
 const v=await readIncumbentEvidence({client,storageSql,stableJson,prefixHeight,deadline(){},
   readCoreHash:async n=>{core.push(n);return alter==="reorg"&&n===height-1?hash("other"):hash(n)}});
 assert.equal(sql.at(-1),"ROLLBACK");assert.equal(v.publicationAuthority,false);return v;
}
assert.equal((await observe(978573,null)).rows,1345);
await assert.rejects(observe(978574,null));
assert.equal((await observe(978576,978573)).rows,1348);
await assert.rejects(observe(978577,978573));
await assert.rejects(observe(978574,978574));
for(const bad of ["order","gap","archive","parent","reorg"])await assert.rejects(observe(978576,978573,bad));
console.log("PASS target and prewriter separately bounded original Native/Core read, five canonical negatives");
