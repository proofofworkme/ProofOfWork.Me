import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {register} from "node:module";
import {scenario} from "./fixtures/replay.mjs";
import {qualifyExpandedLiquidityReplay} from "./qualify.mjs";
import {publishExpandedLiquidityReplay,readQualification} from "./publish.mjs";
import {encodeSegmentedQualification,isSegmentedRows} from "./qualification-segments.mjs";
import {applyPublicationRows,publicationSqlForRows,stagePublicationInput} from "./publication-input.mjs";
import {GOVERNED_RELATIONAL_BINDINGS_SQL} from "./relations.mjs";
import {nativeFunctionDefinitions,sha256,stableJson} from "./storage.mjs";

const local = name=>readFileSync(new URL(name,import.meta.url),"utf8");
const standard = local("./publish.sql");
const detached = local("./offlock/adopt-native-chunks.sql");
const postCatalog = {fixture:"complete expanded schema"};
const baseline = JSON.parse(local("../work-batch-replay/catalog-after.json"));
async function replayFixture() {
  const f=scenario({occupied:true,blockCount:3});
  const qualification=await qualifyExpandedLiquidityReplay(f.options);
  const db={databaseName:"publisher_mock",port:5432,unixSocketDirectories:"/var/run/postgresql",
    postmasterStartedUs:"1000",systemIdentifier:"123456"};
  return {f,q:structuredClone({...qualification,databaseIdentity:db})};
}

test("stock file SHA and economic witnesses must validate before opening a transaction",async()=>{
  const {q}=await replayFixture();
  const wire=encodeSegmentedQualification(q);
  let effects=0;
  const connected={query:async()=>{effects++;throw Error("unexpected database call");}};
  const attempt=(bytes,pin)=>publishExpandedLiquidityReplay({qualificationBytes:bytes,qualificationSha256:pin,mode:"rehearse",
    client:connected,readTip:async()=>{effects++;throw Error("unexpected chain read");}});
  assert.ok(isSegmentedRows(readQualification(wire,sha256(wire)).blocks));
  await assert.rejects(attempt(wire,"0".repeat(64)),/digest or size/u);
  const damaged=wire.subarray(0,-1);
  await assert.rejects(attempt(damaged,sha256(damaged)));
  const altered=structuredClone(q);
  altered.blocks[1].replacementFields.replayRecords.reverse();
  const invalid=encodeSegmentedQualification(altered);
  await assert.rejects(attempt(invalid,sha256(invalid)),/unexpected economic|event-set/u);
  for (const extra of [{rollbackOnly:true},{holdSha256:"1".repeat(64)},{publishAdmission:false},
    {publicationAuthority:false},{privateObservation:{historicalPrivateOnly:true}},{checkpointVerified:true}]) {
    const crossed=encodeSegmentedQualification({...q,...extra});
    // Even a supplied SHA matching this different file cannot change its authority type.
    await assert.rejects(attempt(crossed,sha256(crossed)),/segmented stock qualification header|authority/u);
  }
  assert.equal(effects,0);
});

test("legacy SQL and manifest input bytes are unchanged, segmented SQL keeps both complete per-frame programs",async()=>{
  const {q}=await replayFixture();
  const raw=encodeSegmentedQualification(q);
  const decoded=readQualification(raw,sha256(raw));
  const calls=[];
  const transaction={query:async(...args)=>{calls.push(args);}};
  await stagePublicationInput(transaction,q,"qual","manifest");
  assert.equal(calls.length,2);
  assert.deepEqual(calls[1][1],[JSON.stringify(q),"qual","manifest"]);
  for(const original of [standard,detached]) {
    assert.equal(publicationSqlForRows(original,q.blocks),original);
    const effective=publicationSqlForRows(original,decoded.blocks);
    assert.match(effective,/CREATE FUNCTION pg_temp[.]apply_expanded_replay_row/u);
    assert.doesNotMatch(effective,/q->'blocks'|CREATE TEMP TABLE/u);
    const body=original.split("FROM jsonb_array_elements(q->'blocks') LOOP\n")[1].split("  END LOOP;\nEND $publish$;")[0];
    assert.ok(effective.includes(body),"stock per-frame body changed");
    assert.match(effective,/count\(DISTINCT block_height\) = request.block_count/u);
    assert.match(effective,/block_height=977229\+p_ordinal AND block_hash=b->>'previousBlockHash'/u);
    if(original===detached) assert.match(effective,/prepared_native_rows\)<>request.block_count/u);
  }
  calls.length=0;
  // Any attempt to serialize all q.blocks invokes this deliberately hostile toJSON.
  const envelope={...decoded,toJSON:()=>{throw Error("full qualification serialized");}};
  // Non-enumerable, just as a prototype serialization hook would be, so header remains stock.
  Object.defineProperty(envelope,"toJSON",{enumerable:false});
  await stagePublicationInput(transaction,envelope,"qual","manifest");
  const {blocks,...header}=q;
  assert.deepEqual(JSON.parse(calls[1][1][0]),header);
  assert.equal(calls[1][1][3],q.blocks.length);
  assert.equal(calls.length,2,"segmented staging must retain only the header");
  const effective=publicationSqlForRows(detached,decoded.blocks);
  const acknowledgements=[];
  const dispatch={query:async(sql,params)=>{
    if(params)acknowledgements.push(params);
    return {rows:params?[{applied:params[0]+(params[1]===null?0:1)}]:[]};
  }};
  await applyPublicationRows(dispatch,envelope,effective);
  assert.deepEqual(acknowledgements.slice(0,-1).map(([i,text])=>[i,JSON.parse(text)]),q.blocks.map((b,i)=>[i,b]));
  assert.deepEqual(acknowledgements.at(-1),[q.blocks.length,null]);
  for(const missing of [0,1,q.blocks.length]){
    const calls=[];
    const bad={query:async(sql,params)=>{
      calls.push(sql);
      if(params && params[0]===missing)return {rows:[{applied:-1}]};
      return dispatch.query(sql,params);
    }};
    await assert.rejects(applyPublicationRows(bad,envelope,effective),/acknowledgement differs/u);
    assert.ok(!calls.some(sql=>sql.startsWith("DROP FUNCTION")));
  }
});

// A recording peer does not have a native PostgreSQL catalog. Only its expected
// post-install catalog fixture identity is substituted in this test module.
async function recordingPublisher() {
  const moduleUrl=new URL("./publish.mjs?recording-peer",import.meta.url).href;
  const storage=new URL("../../server/db/native-transition-storage.mjs",import.meta.url).href;
  const src=`export {NATIVE_TRANSITION_STORAGE_BASELINE_SHA256,nativeTransitionStorageContractSql} from ${JSON.stringify(storage)};
    export const NATIVE_TRANSITION_STORAGE_EXPANDED_SHA256=${JSON.stringify(sha256(stableJson(postCatalog)))};`;
  const target="data:text/javascript;base64,"+Buffer.from(src).toString("base64");
  // module.register is available throughout the supported Node 20/22/24 matrix.
  const loader=`export async function resolve(name, ctx, next) {
    if (ctx.parentURL===${JSON.stringify(moduleUrl)} && name==="../../server/db/native-transition-storage.mjs")
      return {url:${JSON.stringify(target)},shortCircuit:true};
    return next(name,ctx);
  }`;
  register("data:text/javascript;base64,"+Buffer.from(loader).toString("base64"),import.meta.url);
  return (await import(moduleUrl)).publishExpandedLiquidityReplay;
}
test("segmented stock rehearsal sends every governed row to the recording peer in order and rolls back",async()=>{
  const {q,f}=await replayFixture();
  const wire=encodeSegmentedQualification(q), pin=sha256(wire);
  const records=[], rowParams=[];
  let expanded=false, statusQueries=0;
  const one=v=>({rows:[v]});
  const peer={query:async(sql,p=[])=>{
    records.push(sql);
    if(sql.includes(" AS catalog"))return one({catalog:expanded?postCatalog:baseline});
    if(sql.startsWith("SELECT to_regclass"))return one({name:null});
    if(sql.startsWith("SELECT current_database()"))return one(q.databaseIdentity);
    if(sql.includes(" AS seals,"))return one({healthy:true,blocks:q.tip.height,seals:q.tip.height});
    if(sql.includes(" AS main,"))return one({main:q.anchor.currentMainRowSha256,native:q.anchor.oldNativeSha256});
    if(sql.includes(' AS "protocolRecordCount"'))return one(q.blocks[p[0]-977230].protocolCounts);
    if(sql===GOVERNED_RELATIONAL_BINDINGS_SQL)return one(q.blocks[p[0]-977230].relationalBindings);
    if(sql.startsWith("WITH archived AS MATERIALIZED"))return one({original:f.rows.get(p[0]).decoded});
    if(nativeFunctionDefinitions.includes(sql)){expanded=true;return {rows:[]};}
    if(sql.startsWith("INSERT INTO pg_temp.expanded_replay_input")) {
      const header=JSON.parse(p[0]);assert.equal(Object.hasOwn(header,"blocks"),false);assert.equal(p[1],pin);
      assert.deepEqual(header.tip,q.tip);assert.equal(p[3],q.blocks.length);
    }
    if(sql.startsWith("SELECT pg_temp.apply_expanded_replay_row(")){
      assert.equal(p[0],rowParams.length,"ordered calls and mandatory completeness check");
      if(p[1]!==null){
        const b=JSON.parse(p[1]);
        assert.equal(b.height,q.anchor.height+rowParams.length+1);
        assert.equal(b.previousBlockHash,rowParams.at(-1)?.[1].hash??q.anchor.hash);
        rowParams.push([p[0],b]);
      } else assert.equal(rowParams.length,q.blocks.length);
      return one({applied:rowParams.length});
    }
    if(sql.startsWith("SELECT max(block_height) AS h"))return one({h:q.tip.height});
    if(sql.includes(" AS provenance,")){statusQueries++;return one({provenance:true,pointers:true,frames:true,hot:true});}
    return {rows:[]};
  }};
  const publish=await recordingPublisher();
  const result=await publish({mode:"rehearse",client:peer,qualificationBytes:wire,qualificationSha256:pin,
    readTip:f.options.readTip,readCanonicalHash:f.options.readCanonicalHash,verifySource:async s=>assert.deepEqual(s,q.sourceBinding)===undefined});
  assert.equal(result.committed,false);
  assert.equal(result.qualificationSha256,pin);
  const body=records.find(s=>s.startsWith("-- Per-block"));
  assert.equal(body,publicationSqlForRows(standard,readQualification(wire,pin).blocks));
  assert.deepEqual(rowParams,q.blocks.map((b,i)=>[i,b]));
  assert.equal(statusQueries,q.blocks.length);
  assert.ok(records.includes("DROP FUNCTION pg_temp.apply_expanded_replay_row(integer,jsonb)"));
  assert.ok(!records.some(sql=>sql.includes("qualified_replay_rows")));
  assert.equal(records.at(-1),"ROLLBACK");assert.ok(!records.includes("COMMIT"));
  assert.equal(result.manifestSha256,sha256(stableJson({
    format:"work-amo-expanded-liquidity-native-publication-v2",qualificationSha256:pin,
    extensionSha256:sha256(local("./extension.sql")),functionSqlSha256:sha256(nativeFunctionDefinitions.join("\n")),
    publicationSqlSha256:sha256(body),catalog:sha256(stableJson(postCatalog)),
  })));
});
