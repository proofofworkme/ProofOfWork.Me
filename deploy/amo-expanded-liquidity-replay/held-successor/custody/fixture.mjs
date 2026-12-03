/** Optional exact original-sealer fixture, geometry driven by the real segmented wire and stock writer. */
import assert from "node:assert/strict";
import fs from "node:fs";
import {registerHooks} from "node:module";
import {pathToFileURL,fileURLToPath} from "node:url";
import {createHash} from "node:crypto";

const {overlay,fixture,codec,stock,release,source}=JSON.parse(fs.readFileSync(0,"utf8"));
const fix=pathToFileURL(fixture).href;
const predecessor=fs.readFileSync(fixture,"utf8");
assert.equal(createHash("sha256").update(predecessor).digest("hex"),"bb194a0c70fe02e8de29877ceae2c99aa1041bdb07b1b1af939fb1098842fdd5");
globalThis.rangeSource=url=>overlay[fileURLToPath(url)]??fs.readFileSync(new URL(url),"utf8");
globalThis.sharedCodec=await import(pathToFileURL(codec).href);
function once(s,a,b) {assert.equal(s.split(a).length,2,a);return s.replace(a,()=>b);}
// The pinned historical test body is reused as a synthetic fixture. Its old checkout
// observer is replaced with this explicit candidate source path; no historical checkout
// copy or current operational source authority is supplied by the fixture.
const historicalCheckout=String.raw`const stock=fs.readFileSync(new URL("../amo-offlock-successor-worktree",import.meta.url),"utf8").trim();
assert.equal(execFileSync("git",["--no-optional-locks","-C",stock,"rev-parse","HEAD"],{encoding:"utf8"}).trim(),
  "eb1c7b45063c190b37bed1fe72f9768ad034f281");`;
let test=once(predecessor,historicalCheckout,"const stock="+JSON.stringify(stock)+";");
for(const [a,b] of [
 ['i<797','i<2048'],['assert.equal(r.frames,797)','assert.equal(r.frames,2048)'],
 ['assert.equal(r.suffixFrames,55)','assert.equal(r.suffixFrames,1306)'],
 ['const heldBytes=encode(q)','const heldBytes=globalThis.sharedCodec.encodeSegmentedQualification(q)'],
 ['const s=fs.readFileSync(new URL(url),"utf8")','const s=globalThis.rangeSource(url)'],
 ['{root:fixtureRoot,stableJson,held:()=>heldBytes','{root:fixtureRoot,stableJson,decodeHeld:globalThis.sharedCodec.decodeSegmentedQualification,isSegmentedRows:globalThis.sharedCodec.isSegmentedRows,held:()=>heldBytes'],
 ['const stage=pathToFileURL(stock+"/deploy/amo-expanded-liquidity-replay/").href;', 'const stage='+JSON.stringify(pathToFileURL(stock+"/").href)+';'],
 ['const options=writer.custody(q,current);', 'const decoded=globalThis.sharedCodec.decodeSegmentedQualification(heldBytes); const options=writer.custody(decoded,current); assert.equal(groups.length,82); assert.deepEqual(groups.map(g=>Object.keys(g.seals).length),[...Array(81).fill(16),10]); assert.ok(groups.at(-1).segment.includes("-segment-2038-"));'],
 ['await custody.preflight(q)','await custody.preflight(decoded)'],
 ['for(const b of blocks) {','for(const b of decoded.blocks) {'],
 ['stockFrames:797','stockFrames:2048'],['terminalSegments:4','terminalSegments:82'],
])test=once(test,a,b);
test=test.replaceAll('eb1c7b45063c-20261129T002239Z',release)
  .replaceAll('proofofwork-amo-held-rehearsal-eb1c7b45.service','proofofwork-amo-held-rehearsal-'+source.sourceCommit.slice(0,8)+'.service')
  .replaceAll('4425fc647e6dd46804262d23d16f8fbd188a7eed4fd9d49768279cd38f7f5cd0',source.sourceManifestSha256)
  .replace('sourceBinding:{sourceManifestSha256:heldM,sourceCommit:"eb1c7b45063c190b37bed1fe72f9768ad034f281",\n    sourceTree:"d77abaad8dd7558b6a66c9b8151859c1fe4dc16e"}','sourceBinding:'+JSON.stringify(source))
  .replaceAll('offset+"-20261129"', 'offset+"-'+release.slice(13,21)+'"');
registerHooks({load(url,c,next){
  if(url===fix)return {format:"module",shortCircuit:true,source:test};
  if(url.startsWith("file:")&&!url.includes("?")&&Object.hasOwn(overlay,fileURLToPath(url)))
    return {format:"module",shortCircuit:true,source:globalThis.rangeSource(url)};
  return next(url,c);
}});
await import(fix);
