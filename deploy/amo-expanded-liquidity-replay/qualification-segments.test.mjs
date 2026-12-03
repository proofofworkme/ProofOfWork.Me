import test from "node:test";
import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { deflateRawSync } from "node:zlib";
import {
  createQualificationRows, appendQualificationRow, sealQualificationRows, isSegmentedRows, MAX_QUALIFICATION_HEADER_BYTES,
  encodePrivateNativePreparation, decodePrivateNativePreparation,
  encodeCompatibleQualification, encodeSegmentedQualification, decodeSegmentedQualification, isSegmentedQualification,
} from "./qualification-segments.mjs";

const MiB=1024**2, stock="work-amo-expanded-liquidity-replay-qualification-v3", held="work-amo-held-rollback-evidence-v1";
const digest=b=>createHash("sha256").update(b).digest();
const hash=i=>digest(String(i)).toString("hex");
const anchor={height:977229,hash:hash(977229)}, db={systemIdentifier:"123",databaseName:"fixture"};
function row(i, fields={}) { return {height:anchor.height+i,hash:hash(anchor.height+i),previousBlockHash:hash(anchor.height+i-1),...fields}; }
function q(blocks,fmt=stock) {
  return {format:fmt,qualified:fmt===stock,anchor,sourceBinding:{sourceCommit:"1".repeat(40),sourceManifestSha256:hash("source")},
    blocks,tip:{height:anchor.height+blocks.length,hash:hash(anchor.height+blocks.length)},
    databaseIdentity:db,...(fmt===held?{rollbackOnly:true,publicationAuthority:false,holdSha256:hash("hold")}:{})};
}
const failDecode=bytes=>assert.throws(()=>decodeSegmentedQualification(bytes));
const rootOffset=45;
function meta(bytes) {
  const length=bytes.readUInt32BE(9);
  return {object:JSON.parse(bytes.subarray(rootOffset,rootOffset+length)),end:rootOffset+length};
}
function headerWith(bytes,update) {
  const {object,end}=meta(bytes);update(object);
  const replacement=Buffer.from(JSON.stringify(object)),head=Buffer.from(bytes.subarray(0,rootOffset));
  head.writeUInt32BE(replacement.length,9);digest(replacement).copy(head,13);
  return Buffer.concat([head,replacement,bytes.subarray(end)]);
}
function substituteRow(original, raw, packed=deflateRawSync(raw)){
  const {end}=meta(original),header=Buffer.alloc(40);
  header.writeUInt32BE(raw.length);digest(raw).copy(header,4);header.writeUInt32BE(packed.length,36);
  return Buffer.concat([original.subarray(0,end),header,packed]);
}
test("legacy bytes, opaque stock/held headers and ordered lazy Array semantics survive mutation",()=>{
  for(const fmt of [stock,held]){
    const blocks=createQualificationRows(),mutable=row(1,{unicode:"Ω\u0001✨",replacementFields:{w:"old"}});
    appendQualificationRow(blocks,mutable);mutable.replacementFields.w="edited";appendQualificationRow(blocks,row(2));
    assert.ok(Array.isArray(blocks)&&isSegmentedRows(blocks));assert.equal(blocks[0].replacementFields.w,"old");
    assert.deepEqual(structuredClone(blocks),[row(1,{unicode:"Ω\u0001✨",replacementFields:{w:"old"}}),row(2)]);
    const basis=q(blocks,fmt),legacy=Buffer.from(JSON.stringify(basis)+"\n");
    assert.deepEqual(encodeCompatibleQualification(basis),legacy);
    const wire=encodeSegmentedQualification(basis);assert.ok(isSegmentedQualification(wire));
    const sealed=decodeSegmentedQualification(wire),saved=Buffer.from(wire);wire.fill(0);
    assert.ok(Object.isFrozen(sealed.blocks));assert.ok(Array.isArray(sealed.blocks));assert.ok(isSegmentedRows(sealed.blocks));
    assert.deepEqual(Object.keys(sealed),Object.keys(basis));assert.deepEqual(Object.entries(sealed.blocks),Object.entries(blocks));
    assert.deepEqual(encodeCompatibleQualification(sealed),legacy);assert.deepEqual(encodeSegmentedQualification(sealed),saved);
    sealed.blocks.at(0).replacementFields.w="mutated";
    assert.deepEqual(sealed.blocks[0],blocks[0]);
    assert.throws(()=>{sealed.blocks[0]={};});assert.throws(()=>appendQualificationRow(sealed.blocks,row(3)));
    assert.deepEqual(sealed.blocks.map(x=>x.hash),blocks.map(x=>x.hash));assert.deepEqual([...sealed.blocks.entries()].map(x=>x[0]),[0,1]);
    sealQualificationRows(blocks);assert.throws(()=>appendQualificationRow(blocks,row(3)));
  }
  const changed=createQualificationRows();appendQualificationRow(changed,row(1));changed.push(row(2));
  assert.throws(()=>appendQualificationRow(changed,row(3)),/externally changed/);
  assert.throws(()=>encodeSegmentedQualification(q(changed)),/externally changed/);
});
test("valid wire cannot confer authority by a format label and rejects malformed count, metadata, order, hashes and trailing data",()=>{
  const bytes=encodeSegmentedQualification(q([row(1),row(2)]));
  assert.doesNotThrow(()=>decodeSegmentedQualification(encodeSegmentedQualification({...q([row(1)]),qualified:false})));
  assert.throws(()=>encodeSegmentedQualification(q([row(1)],"unrecognized")),/unsupported/);
  for(const k of [0,8,13]) {const tampered=Buffer.from(bytes);tampered[k]^=1;failDecode(tampered);}
  for(const o of [m=>{m.count=0;},m=>{m.count=2049;},m=>{m.count--;},m=>{m.logical++;},m=>{m.logical=192*MiB+1;},
    m=>{m.at=99;},m=>{m.header.format="invented";},m=>{m.header.anchor.hash=hash("wrong");},m=>{m.header.tip.height++;},
    m=>{m.unexpected=1;}])failDecode(headerWith(bytes,o));
  failDecode(bytes.subarray(0,bytes.length-1));failDecode(Buffer.concat([bytes,Buffer.from([0])]));
  const {end}=meta(bytes),next=end+40+bytes.readUInt32BE(end+36);
  failDecode(Buffer.concat([bytes.subarray(0,end),bytes.subarray(next),bytes.subarray(end,next)]));
  for(const n of [0,128*MiB+1]){const bad=Buffer.from(bytes);bad.writeUInt32BE(n,end);failDecode(bad);}
  for(const n of [0,16*MiB+65537]){const bad=Buffer.from(bytes);bad.writeUInt32BE(n,end+36);failDecode(bad);}
  const bad=Buffer.from(bytes);bad[end+4]^=1;failDecode(bad);
  assert.throws(()=>encodeSegmentedQualification(q([row(1),row(3)])),/discontinuous/);
  assert.throws(()=>encodeSegmentedQualification(q([row(1),{...row(2),previousBlockHash:hash("fork")}])),/discontinuous/);
  assert.throws(()=>encodeSegmentedQualification({...q([row(1)]),tip:row(2)}),/closing/);
  assert.throws(()=>appendQualificationRow(createQualificationRows(),[]),/type/);
  failDecode("POWAMOQS");failDecode(new Uint8Array(new SharedArrayBuffer(16)));
});
test("strict row encoding, deflate expansion bomb, excess compressed input and split-row reorder refuse",()=>{
  const basis=encodeSegmentedQualification(q([row(1)])), raw=Buffer.from(JSON.stringify(row(1)));
  for(const invalid of [Buffer.from(" "+raw.toString()),Buffer.from(raw.toString().replace(/^{/,'{"height":9,')),
     Buffer.from(raw.toString().replace('"height":977230','"height":9.77230e5'))]){
    failDecode(substituteRow(basis,invalid));
  }
  const payload=Buffer.from(JSON.stringify(row(1,{text:"xxxxxxxx"})));
  payload[payload.indexOf("xxxxxxxx")]=0xff;failDecode(substituteRow(basis,payload));
  const extra=Buffer.concat([deflateRawSync(raw),Buffer.from([0])]);
  failDecode(substituteRow(basis,raw,extra));
  failDecode(substituteRow(basis,raw,deflateRawSync(Buffer.alloc(2*MiB))));
  const value=row(1,{text:"☆".repeat(Math.ceil((16*MiB+5000)/3))});
  const blocks=createQualificationRows();appendQualificationRow(blocks,value);
  const wire=encodeSegmentedQualification(q(blocks)),{end}=meta(wire);
  assert.ok(wire.readUInt32BE(end)>16*MiB);
  const next=end+40+wire.readUInt32BE(end+36);
  const slices=[wire.subarray(end+36,next),wire.subarray(next)];
  failDecode(Buffer.concat([wire.subarray(0,end+36),...slices.reverse()]));
  const recovered=decodeSegmentedQualification(wire);assert.equal(recovered.blocks[0].text,value.text);
  assert.deepEqual(encodeCompatibleQualification(recovered),Buffer.from(JSON.stringify(q(blocks))+"\n"));
});
test("real 134597454-row-byte logical sequence uses compact wire, exact per-frame hashes and 2048 slots",()=>{
  // Shared fixture strings keep the supplied generation data small; the codec processes the actual UTF-8 of each row.
  const blocks=createQualificationRows(),goal=134597454,count=2048;
  const overhead=Array.from({length:count},(_,i)=>Buffer.byteLength(JSON.stringify(row(i+1,{text:""})))+1).reduce((s,v)=>s+v,0);
  const payload=goal-overhead,unit=Math.floor(payload/count),text="z".repeat(unit),one=text+"z";
  const expected=createHash("sha256");let bytes=0;
  for(let i=0;i<count;i++){
    const b=row(i+1,{text:i<payload%count?one:text}),line=JSON.stringify(b)+"\n";
    expected.update(line);bytes+=Buffer.byteLength(line);appendQualificationRow(blocks,b);
  }
  assert.equal(bytes,goal);assert.throws(()=>appendQualificationRow(blocks,row(2049)),/row count/);
  const wire=encodeCompatibleQualification(q(blocks));assert.ok(isSegmentedQualification(wire));assert.ok(wire.length<128*MiB);
  const decoded=decodeSegmentedQualification(wire),actual=createHash("sha256");
  for(const b of decoded.blocks)actual.update(JSON.stringify(b)+"\n");
  assert.deepEqual(expected.digest(),actual.digest());assert.equal(decoded.blocks.at(-1).height,979277);
});
test("logical and wire budget refusals occur during accumulation; no oversized file is written",()=>{
  const blocks=createQualificationRows(),text="c".repeat(8*MiB);
  for(let i=1;i<=23;i++)appendQualificationRow(blocks,row(i,{text}));
  assert.throws(()=>appendQualificationRow(blocks,row(24,{text})),/logical/);
  assert.equal(blocks.length,23);
  const highEntropy=createQualificationRows(), uncompressible=randomBytes(3*MiB).toString("base64");
  let refused=false;
  for(let i=1;i<=47;i++) {
    try { appendQualificationRow(highEntropy,row(i,{uncompressible})); }
    catch(error){assert.match(error.message,/wire/);refused=true;break;}
  }
  assert.ok(refused);assert.ok(highEntropy.length*4*MiB<192*MiB);
  const oversize=new Uint8Array(128*MiB+1);oversize.set(Buffer.from("POWAMOQS"));failDecode(oversize);
});

test("legacy output exactly at 128 MiB stays byte-compatible and one more byte selects bounded segmented wire",()=>{
  const count=128, initial=Array.from({length:count},(_,i)=>row(i+1,{text:""}));
  const skeleton={...q(initial),label:""};
  const emptySize=Buffer.byteLength(JSON.stringify(skeleton))+1, extra=128*MiB-emptySize;
  const text="b".repeat(Math.floor(extra/count)), plus=text+"b";
  const rows=createQualificationRows();
  for(let i=0;i<count;i++)appendQualificationRow(rows,{...initial[i],text:i<extra%count?plus:text});
  const result={...q(rows),label:""};
  const original=encodeCompatibleQualification(result);
  assert.equal(original.length,128*MiB);assert.equal(original[0],123);assert.equal(original.at(-1),10);
  const strict=encodeCompatibleQualification(result,{strictWireLimit:true});
  assert.ok(isSegmentedQualification(strict));assert.equal(meta(strict).object.logical,128*MiB);
  const above=encodeCompatibleQualification({...result,label:"x"});
  assert.ok(isSegmentedQualification(above));assert.equal(meta(above).object.logical,128*MiB+1);
  const legacyHeader={...q([row(1)]),extra:"h".repeat(MAX_QUALIFICATION_HEADER_BYTES)};
  assert.deepEqual(encodeCompatibleQualification(legacyHeader),Buffer.from(JSON.stringify(legacyHeader)+"\n"));
  assert.throws(()=>encodeSegmentedQualification(legacyHeader),/header/);
});

test("bounded encoder counts JSON escaping, surrogate pairs, omitted fields and nested repeated objects before oversized output",()=>{
  const shared={exact:"A\u0000\b\t\n\f\r\\\"\ud800💬\udc00",other:17};
  const nested={a:shared,b:shared,list:[null,true,false,undefined,NaN,Infinity,-0,1e20,shared],optional:undefined};
  const input=q([row(1,{nested})]);assert.deepEqual(encodeCompatibleQualification(input),Buffer.from(JSON.stringify(input)+"\n"));
  const large={...row(1),text:"\u0000".repeat(23*MiB)};
  Object.defineProperty(large,"after",{enumerable:true,get(){assert.fail("oversized escaped string reached the next property");}});
  const rows=createQualificationRows();assert.throws(()=>appendQualificationRow(rows,large),/byte budget/);assert.equal(rows.length,0);
});


test("2049 physical witnesses roundtrip in private and held headers with a strict 2 MiB ceiling",()=>{
  assert.equal(MAX_QUALIFICATION_HEADER_BYTES,2 * 1024 ** 2);
  const blocks=Array.from({length:2048},(_,i)=>row(i+1));
  const witnesses=Array.from({length:2049},(_,i)=>({height:anchor.height+i,hash:hash(anchor.height+i),
    mainSha256:hash("main"),nativeSha256:hash("native"),nativeBytes:134217728,manifestSha256:hash("manifest"),parts:2048,
    generationSha256:hash("generation"),archiveGenerationSha256:hash("archive"),mainGenerationSha256:hash("main-generation"),
    canonicalGenerationSha256:hash("canonical"),chunksGenerationSha256:hash("chunks")}));
  assert.equal(Buffer.byteLength(JSON.stringify(witnesses)),1702720);
  const physicalGeneration={format:"work-amo-physical-generation-v1",sourceBinding:q(blocks).sourceBinding,databaseIdentity:db,
    anchor,selected:q(blocks).tip,frames:2048,storageContractSha256:hash("storage"),catalogSha256:hash("catalog"),
    rows:witnesses,rowsSha256:hash(JSON.stringify(witnesses)),publicationAuthority:false,fullPhysicalVerificationRequired:true};
  const heldInput={...q(blocks,held),physicalGeneration};
  const privateInput={format:"work-amo-private-native-preparation-v2",qualified:false,calibrationOnly:true,publicationAuthority:false,
    anchorEvidence:anchor,selected:q(blocks).tip,sourceBinding:q(blocks).sourceBinding,databaseIdentity:db,nativeRows:blocks,physicalGeneration};
  for(const [input,encode,decode,field] of [[heldInput,encodeSegmentedQualification,decodeSegmentedQualification,"blocks"],
    [privateInput,encodePrivateNativePreparation,decodePrivateNativePreparation,"nativeRows"]]){
    const wire=encode(input);assert.ok(wire.readUInt32BE(9)>MiB&&wire.readUInt32BE(9)<=MAX_QUALIFICATION_HEADER_BYTES);
    const read=decode(wire);assert.deepEqual(read.physicalGeneration,physicalGeneration);assert.deepEqual([...read[field]],blocks);
  }
  const padded={...q([row(1)]),padding:""};
  const skeleton=encodeSegmentedQualification(padded),available=MAX_QUALIFICATION_HEADER_BYTES-skeleton.readUInt32BE(9);
  const logical=meta(skeleton).object.logical;
  // Padding also increases the decimal digit count of the authenticated logical length.
  padded.padding="x".repeat(available-(String(logical+available).length-String(logical).length));
  const accepted=encodeSegmentedQualification(padded);assert.equal(accepted.readUInt32BE(9),MAX_QUALIFICATION_HEADER_BYTES);
  assert.deepEqual(decodeSegmentedQualification(accepted),padded);
  assert.throws(()=>encodeSegmentedQualification({...padded,padding:padded.padding+"x"}),/header/);
  const refused=Buffer.from(accepted);refused.writeUInt32BE(MAX_QUALIFICATION_HEADER_BYTES+1,9);
  assert.throws(()=>decodeSegmentedQualification(refused),/metadata length/);
});
