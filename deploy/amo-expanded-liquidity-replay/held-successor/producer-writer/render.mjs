import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { AMO_REPLAY_POLICY, MAX_AMO_REPLAY_BLOCKS } from "../../limits.mjs";
const lastHeight=AMO_REPLAY_POLICY.anchorHeight+MAX_AMO_REPLAY_BLOCKS;

// A local, side-effect-free review compiler. It reads only the named original files.
// The caller separately authenticates and installs an exact release-bound package.
const root = new URL("../../", import.meta.url);
const producer = "amo-held-qualification-partner/held-qualification.mjs";
const guarded = "amo-held-writer-partner/held-guarded-publish.mjs";
const entry = "amo-held-writer-partner/held-writer-entry.mjs";
const host = "amo-held-writer-partner/held-writer-host.mjs";
const main = "amo-held-writer-partner/held-writer-main-v2.mjs";
const native = "amo-held-native-qualifier-entry-v2.mjs";
const original = {
  [producer]: "c16a610517a2c7bad4e19c2ec8fe38f8112341fffb7b9746adf22c241e1bad27",
  [guarded]: "07e18cc3a9a179d65dedbe669b14750f72c9ed106dadb18b97da0e4f10e4ab14",
  [entry]: "bd56bcc86d183f8d0e0bd2613cf061dda4e6243e3ca1987e7f959f37f0189765",
  [host]: "f73f69e2a41d9741d51b7e3393f17d8a1a3e50912b1b86d637e80bf78d7e51bd",
  [main]: "428731255a9c22e0882fb07cde3caeaffa774dde3f25feb9b5d0371105af4e05",
  [native]: "30faa6812fa8eca0e7acdbb578d909fa0c6026ffe637c0c321b4a6ad22bbf1d6",
  "amo-held-supervisor-lock.mjs":"6316565b37c6d5c2fa3106c5350266ee544d4a0f5acb8853045995d85e616f3f",
  "amo-held-node-readback.mjs":"e1b331c1a58a87e294493f860fb1f04c4320a058050e7e989a9cafbf7e55d372",
  "amo-held-writer-request.py":"e122fe458f01f8151478fe1efe9e9a4852f3761df5462950ea118cc183bd5fef",
  "amo-held-qualification-partner/held-range.patch":"9b389346cab6535905bd36816a64e4b9735fa8689269cd7c823dd3be730bd750",
  "amo-prove-stationary-index.mjs":"32f4be01b778faf7758b70d8ef7c1983babc194a409492e6e08f0517b693c38d",
  "amo-held-writer-permit.mjs":"9061f3038349dd1e5c040439eba83e8f767577e649a1a8fdfd53d1b86e72a23b",
  "amo-read-held-qualifier-terminal.mjs":"04c9c8302a46c511915b12db6ec952105702d74e6a6d9ca292988b4290f45f62",
  "amo-held-supervisor-qualifier-v2.py":"cf16aaf89fc88c112ff7604d755c452a8e87298c909d54b688338061ec371370",
  "amo-held-writer-arm.py":"cf1d97ce735873d56cd8ac2065232f80b979d50a7078c6ea2d6dbcd488d011be",
  "amo-held-writer-terminal.py":"c95fde248b817ae0a39e0a641fb5a8da206ce03a21297464171dcbcd044a03ac",
  "amo-held-writer-child-v2.py":"1d4ab7893f384913dc93b8105498d3282c48df54ada60c8af7124fa5cb48a64e",
  "amo-normalize-held-spool-evidence.mjs":"0c77532e9e0698a3503ab5ef5646c022c14c646a1e11ee225afec840a2122d2c",
};
export const digest = data => createHash("sha256").update(data).digest("hex");
function once(text, before, after) {
  const at = text.indexOf(before);
  if (!before || at < 0 || text.indexOf(before, at + 1) !== -1)
    throw Error("Missing or ambiguous reviewed source anchor: " + before.slice(0,80));
  return text.slice(0, at) + after + text.slice(at + before.length);
}
function between(text, first, last) {
  const begin = text.indexOf(first), end = text.indexOf(last, begin + first.length);
  if (begin < 0 || end < 0 || text.indexOf(first,begin+1) >= 0 || text.indexOf(last,end+1) >= 0)
    throw Error("Ambiguous reviewed function boundary: " + first);
  return text.slice(begin, end);
}
const reviewLock=JSON.parse(readFileSync(new URL("./reviewed-stock.json",import.meta.url),"utf8"));
function stock(name) {
  const bytes=readFileSync(new URL(name,root));
  if (digest(bytes)!==reviewLock[name]) throw Error("Reviewed successor source SHA-256 differs: "+name);
  return bytes.toString("utf8");
}

// Apply the old private boundary over the same candidate qualifier and preflight
// used by stock. Preserve the new stock row builder and every dual-engine check.
function heldEngine(source, patch) {
  let held = between(patch, "+export async function replayHeldExpandedLiquidityRange(options, boundary)", "+async function replayRange({")
    .split("\n").filter(line => line.startsWith("+")).map(line => line.slice(1)).join("\n");
  held = once(held, "return replayRange(options, boundary);", "return replayExpandedLiquidity(options, null, false, true, boundary);");
  held = once(held, 'options.readTip === undefined && options.refreshTip === undefined,',
    'options.readTip === undefined && options.refreshTip === undefined && options.readHistoricalBoundary === undefined,');
  let s = once(source, "export async function qualifyExpandedLiquidityReplay(options) {", held+"\nexport async function qualifyExpandedLiquidityReplay(options) {");
  s = once(s, "  prefixReceipt, verifyPrefix, verifyPrefixSource, verifyWindow,\n  nativePreparationPrefix, verifyNativePreparation,\n}, historicalBoundary, privatePreparation = false, nativePreparationAllowed = false) {",
    "  prefixReceipt, verifyPrefix, verifyPrefixSource, verifyWindow,\n  nativePreparationPrefix, verifyNativePreparation,\n}, historicalBoundary, privatePreparation = false, nativePreparationAllowed = false, held) {");
  s = once(s, "    requireEvidence(performance.now() <= deadline,",
    "    if (held) held.checkDeadline();\n    requireEvidence(performance.now() <= deadline,");
  s = once(s, '  else requireEvidence(equal(await readTip(), target), "initial Core/index tip differs");',
    '  else if (held) { checkDeadline(); await held.assertHeld(target); }\n  else requireEvidence(equal(await readTip(), target), "initial Core/index tip differs");');
  s = once(s, "      const latest = await readTip();",
    "      if (held) { await held.assertHeld(target); checkDeadline(); return target; }\n      const latest = await readTip();");
  // Keep public stock, counters-only sizing, and distinct private preparation returns intact.
  // Only the distinct held adapter receives replay rows without qualification authority.
  return once(s, '  return { format: "work-amo-expanded-liquidity-replay-qualification-v3", qualified: true, declaration, anchor, tip: target,',
    '  return { ...(held ? {} : { format: "work-amo-expanded-liquidity-replay-qualification-v3", qualified: true }), declaration, anchor, tip: target,');
}
function heldPreflight(source, patch) {
  const lines = between(patch,"+// Caller owns a distinct", "\n }\n \n export function plannedTip")
    .split("\n").map(line => line.slice(1));
  return once(source, "export function plannedTip(", lines.join("\n") + "\n}\n\nexport function plannedTip(");
}
function heldPublisher(source, prior) {
  let s = once(source, "export function readQualification(bytes, expected) {", "function readExactReceiptBytes(bytes, expected) {");
  s = once(s, "  if (segmented) {\n    const stockFields", "  return {q,segmented};\n}\n\nexport function readQualification(bytes,expected) {\n  const {q,segmented}=readExactReceiptBytes(bytes,expected);\n  if (segmented) {\n    const stockFields");
  let validator = between(prior, "// Distinct reader only.", "function validateReplayShape(q, sparse) {");
  validator = once(validator,"  const q = readExactReceiptBytes(bytes, expected);",
    '  const {q,segmented} = readExactReceiptBytes(bytes,expected);\n'+
    '  if (segmented) {\n'+
    '    const fields = ["declaration","anchor","tip","sourceBinding","blocks","format","qualified","rollbackOnly","publishAdmission","publicationAuthority","holdSha256","attempt","initialCore","finalCore","databaseIdentity","priorQualificationSha256"];\n'+
    '    requireEvidence(Object.keys(q).every(k => fields.includes(k)), "unexpected segmented held qualification header");\n  }');
  s = once(s, "  requireEvidence(equal(q.declaration, declaration)", "  return validateReplayShape(q,sparse);\n}\n\n"+validator+
    "function validateReplayShape(q, sparse) {\n  requireEvidence(equal(q.declaration, declaration)");
  const start = "export async function publishExpandedLiquidityReplay(";
  const end = "  if (databaseIdentity) requireEvidence(";
  return once(s, between(s,start,end), between(prior,start,end));
}


const oldRelease="eb1c7b45063c-20261129T002239Z", oldCommit="eb1c7b45063c190b37bed1fe72f9768ad034f281";
const oldTree="d77abaad8dd7558b6a66c9b8151859c1fe4dc16e", oldManifest="4425fc647e6dd46804262d23d16f8fbd188a7eed4fd9d49768279cd38f7f5cd0";
const oldRoot="/var/lib/proofofwork/amo-standby/native-replay-eb1c7b45-20261129";
const historicalStage="/opt/proofofwork-api-stage-"+oldRelease;
const historicalNormalizer="5c4e81da1bccfbcfbd8effba1f89a3051bcf45ed7c6a7fd9f0590f8884f6777b";
function checkedReview(review) {
  if(review===undefined) return undefined;
  const {releaseId,sourceBinding:s,custodyNormalizerSha256}=review;
  const sha=(x,n)=>typeof x==="string" && x.length===n && /^[a-f0-9]+$/u.test(x);
  const fields=["sourceCommit","sourceTree","baselineCommit","sourceManifestSha256","baselineSourceSha256","candidateSourceSha256","dependencySha256"];
  if (!s || Object.keys(s).length!==fields.length || !fields.every((k,i)=>sha(s[k],i<3?40:64)) ||
      s.baselineCommit!=="2084747c3f8c2a9928b0698254641b312edf1d1d" ||
      s.sourceCommit.startsWith("eb1c7b45") || s.sourceTree===oldTree || s.sourceManifestSha256===oldManifest ||
      s.baselineSourceSha256===s.candidateSourceSha256 || !sha(custodyNormalizerSha256,64) ||
      custodyNormalizerSha256===historicalNormalizer || !/^[a-f0-9]{12}-[0-9]{8}T[0-9]{6}Z$/u.test(releaseId) ||
      releaseId.slice(0,12)!==s.sourceCommit.slice(0,12))
    throw Error("Independently reviewed successor release, full source binding and custody pins required");
  const {preparedRoot,privateReplayInvocationId}=review;
  if(preparedRoot!==undefined||privateReplayInvocationId!==undefined){
    if(!/^[a-f0-9]{32}$/u.test(privateReplayInvocationId)||/^0+$/u.test(privateReplayInvocationId)||
      preparedRoot!=="/data/amo-implementation-tests-20261201-xm9w4mzq/prepared-stage-"+s.sourceCommit.slice(0,12)+"-"+privateReplayInvocationId)
      throw Error("Independently reviewed exact current preparation root required");
  }
  return {releaseId,sourceBinding:s,custodyNormalizerSha256,preparedRoot,privateReplayInvocationId};
}
function bindCurrent(text,plan) {
  if(!plan) return text;
  const {releaseId,sourceBinding:s}=plan, short=s.sourceCommit.slice(0,8), day=releaseId.slice(13,21);
  return text.replaceAll(oldRoot,oldRoot.replace("eb1c7b45-20261129",short+"-"+day))
    .replaceAll(oldRelease,releaseId).replaceAll(oldCommit,s.sourceCommit).replaceAll(oldTree,s.sourceTree)
    .replaceAll(oldManifest,s.sourceManifestSha256).replaceAll("held-qualifier-eb1c7b45.service","held-qualifier-"+short+".service")
    .replaceAll("held-rehearsal-eb1c7b45.service","held-rehearsal-"+short+".service");
}
// No live caller supplies ports, paths or trusted journal values. The native collector
// has re-read and authenticated the original Q5 file before verifying its unique journal.
function bridgePreflight(s,currentManifestPath) {
  const bridge="held-successor/producer-writer/q5-continuation.mjs";
  return once(s,'import fs from "node:fs";','import fs from "node:fs";\nimport {verifyOriginalQ5Source} from "./'+bridge+'";')+
    '\nexport async function verifyHeldQ5Source(prefix,current,journal) {\n'+
    '  const manifestPath='+JSON.stringify(currentManifestPath)+';\n'+
    '  return verifyOriginalQ5Source(prefix,current,journal,{\n'+
    '    currentSource:b=>verifySourceBinding(manifestPath,b.sourceManifestSha256,b,"active"),\n'+
    '    readPriorManifest:()=>rootPinned('+JSON.stringify(oldRoot+"/review-pending-source-manifest.json")+',2*1024**2,"'+oldManifest+'"),\n'+
    '    readCurrentManifest:b=>rootPinned(manifestPath,2*1024**2,b.sourceManifestSha256),\n'+
    '    verifyContinuation:bound=>verifyContinuedQualificationSource({...bound,priorVerifierRoot:'+JSON.stringify(historicalStage)+',reopenDependencies:true}),\n'+
    '  });\n}\n';
}
function bridgeCollector(text) {
  let s=once(text,'  return q;\n}\n\n// Evidence expiry',
    '  return {q,historicalSuccess:terminal,observedInvocation:rows[0]._SYSTEMD_INVOCATION_ID};\n}\n\n// Evidence expiry');
  s=once(s,"  const q = readQualification(bytes, q5Sha);","  const q = readQualification(bytes, q5Sha);\n  return readQ5Journal(q);\n}\nfunction readQ5Journal(q) {");
  s=once(s,'  const prefixReceipt = verifiedQ5(q5Bytes, readQualification);\n  if (prefixReceipt) requireEvidence(equal(prefixReceipt.sourceBinding, binding), "Q5 source differs");',
    '  const original = verifiedQ5(q5Bytes, readQualification), prefixReceipt = original?.q;\n'+
    '  const changed = prefixReceipt && !equal(prefixReceipt.sourceBinding,binding);\n'+
    '  const verifyPrefixSource = async (prefix,current) => {\n'+
    '    requireEvidence(changed && equal(current,binding) && equal(prefix.sourceBinding,prefixReceipt.sourceBinding) &&\n'+
    '      typeof preflight.verifyHeldQ5Source==="function", "Q5 continuation is unbound");\n'+
    '    checkDeadline();\n'+
    '    const ok = await preflight.verifyHeldQ5Source(prefix,current,readQ5Journal(prefixReceipt));\n'+
    '    checkDeadline(); return ok===true;\n  };');
  s=once(s,'...replay, tip: target, sources, prefixReceipt,','...replay, tip: target, sources, prefixReceipt, verifyPrefixSource,');
  return once(s,'    const finalCore = await witness(client);',
    '    if (changed) requireEvidence(await verifyPrefixSource(prefixReceipt,binding), "closing Q5 continuation differs");\n    const finalCore = await witness(client);');
}


function sourceOnlyMode(n, plan) {
  const start=" const authenticated=new Map();";
  const stop="  const result=await mod.qualifyHeldNode(";
  const originalLoad=between(n,start,stop);
  const finish=" }finally{loader.deregister();}\n}\nmain().catch";
  // Both routes share the same protected loader, Q5 fd/digest check and stock parser.
  n=once(n,originalLoad," return withPinnedQualifier(async ({pf,q,pub,mod,q5})=>{\n");
  n=once(n,finish," });\n}\nmain().catch");
  const common = "async function withPinnedQualifier(consume) {\n"+originalLoad+
    " return await consume({pf,q,pub,mod,q5});\n }finally{loader.deregister();}\n}\n";
  const dry = [
    "async function verifyQ5SourceOnly(nonce,scopeSha256){",
    ' const node="/opt/node-v24.18.0-linux-x64/bin/node";',
    ' need(process.argv.length===5&&H.test(nonce)&&H.test(scopeSha256)&&process.getuid()===0&&process.getgid()===0&&',
    '   process.execPath===node&&process.execArgv.length===0&&fs.realpathSync("/proc/self/exe")===node&&',
    '   Object.keys(process.env).sort().join(",")==="HOME,LC_ALL,PATH"&&process.env.HOME==="/root"&&',
    '   process.env.LC_ALL==="C"&&process.env.PATH==="/usr/bin:/bin"&&',
    '   execFileSync("/usr/bin/hostname",["-s"],{encoding:"utf8",timeout:3000}).trim()==="pow-bitcoin-01",',
    '   "exact read-only source observer required");',
    ' pinned(node,"41a74efb34cbde5c7632cdac0cf8bd1a14d0b8d73dc1e82755014d9a9ce70f5c",256*1024**2);',
    ' return withPinnedQualifier(async ({pf,pub,mod,q5})=>{',
    '   const proof=await mod.observeOriginalQ5Source(q5,pub.readQualification,pf.verifyHeldQ5Source,'+
        JSON.stringify(plan.sourceBinding)+');',
    '   process.stdout.write(JSON.stringify({format:"pow-amo-verified-q5-source-v1",...proof,scopeSha256,nonce})+"\\n");',
    ' });',
    '}',
    '',
  ].join("\n");
  return once(n,"async function main(){",common+dry+
    'async function main(){\n if(process.argv[2]==="verify-q5-source-only") return verifyQ5SourceOnly(...process.argv.slice(3));');
}

export function renderOperations(evidenceDir, releaseReview) {
  const plan=checkedReview(releaseReview);
  const src = {};
  for (const [name,sha] of Object.entries(original)) {
    const bytes=readFileSync(resolve(evidenceDir,name));
    if (digest(bytes)!==sha) throw Error("Original held source SHA-256 differs: "+name);
    src[name]=bytes.toString("utf8");
  }
  const out={...src}, patch=src["amo-held-qualification-partner/held-range.patch"];
  delete out["amo-held-qualification-partner/held-range.patch"];
  out["qualify.mjs"]=heldEngine(stock("qualify.mjs"),patch);
  out["preflight.mjs"]=heldPreflight(stock("preflight.mjs"),patch);
  out["preflight.mjs"]=bridgePreflight(out["preflight.mjs"],bindCurrent(oldRoot,plan)+"/review-pending-source-manifest.json");
  out[guarded]=heldPublisher(stock("publish.mjs"),src[guarded]);
  out[producer]=once(src[producer],"result.blocks.slice(prefixReceipt.blocks.length)",
    "(function* () { for (let i = prefixReceipt.blocks.length; i < result.blocks.length; ++i) yield result.blocks[i]; })()");
  for (const name of ["amo-held-writer-arm.py","amo-held-writer-terminal.py","amo-prove-stationary-index.mjs","amo-held-writer-permit.mjs"]) {
    out[name]=once(src[name],"978125",String(lastHeight));
  }
  for (const name of ["amo-held-supervisor-qualifier-v2.py","amo-read-held-qualifier-terminal.mjs"]) {
    out[name]=once(src[name],"<=896","<="+MAX_AMO_REPLAY_BLOCKS);
  }
  // This input is owned by the custody renderer, which verifies the 742-frame inventory.
  const custodyNormalizer = plan?.custodyNormalizerSha256 ?? historicalNormalizer;
  delete out["amo-normalize-held-spool-evidence.mjs"];
  const wire="held-successor/producer-writer/held-wire.mjs";
  const deps=["qualification-segments.mjs","limits.mjs","resource-policy.mjs","limits.json","prefix-source-bridge.mjs","held-successor/producer-writer/q5-continuation.mjs","held-successor/producer-writer/native-prefix.mjs","held-successor/native-provider/replay.mjs","native-preparation.mjs","physical-generation.mjs","held-successor/native-provider/sessions.mjs","sizing-session.mjs",wire];
  for(const name of Object.keys(out)) if (!["qualify.mjs","preflight.mjs",guarded].includes(name)) out[name]=bindCurrent(out[name],plan);
  out[producer]=bridgeCollector(out[producer]);
  if(plan) out[producer]+='\nexport async function observeOriginalQ5Source(bytes,readQualification,verifySource,current) {\n'+
    ' const original=verifiedQ5(bytes,readQualification);\n'+
    ' requireEvidence(original && equal(current,'+JSON.stringify(plan.sourceBinding)+') &&\n'+
    '   await verifySource(original.q,current,original)===true,"Original Q5 source proof failed");\n'+
    ' return {priorSource:original.q.sourceBinding,currentSource:current,q5Sha256:q5Sha};\n}\n';
  if(plan) out[producer]=once(out[producer],"binding.sourceCommit === commit && binding.sourceTree === tree &&", "equal(binding,"+JSON.stringify(plan.sourceBinding)+") && binding.sourceCommit === commit && binding.sourceTree === tree &&");
  if(plan) {
    let c=out[producer];
    c=once(c,"observe, q5Bytes }) {","observe, q5Bytes, nativePreparation, readPeer, onPhysicalGeneration }) {");
    c=once(c,"preflight.readDatabaseIdentity(client)","preflight.readDatabaseIdentity(client,readPeer)");
    c=once(c,"preflight.readDatabaseIdentity(session)","preflight.readDatabaseIdentity(session,readPeer)");
    c=once(c,"const original = verifiedQ5(q5Bytes, readQualification), prefixReceipt = original?.q;",
      "const original = nativePreparation ? undefined : verifiedQ5(q5Bytes, readQualification), prefixReceipt = original?.q;\n  const nativePreparationPrefix = nativePreparation?.preparation;");
    c=once(c,"sources, prefixReceipt, verifyPrefixSource,","sources, prefixReceipt, verifyPrefixSource, nativePreparationPrefix,\n        verifyNativePreparation: async (prefix,current,deadline,phase) => {\n          requireEvidence(nativePreparation && await nativePreparation.verify(prefix,current,deadline,phase)===true, \"Current private preparation source differs\");\n          requireEvidence(equal(prefix.databaseIdentity,databaseIdentity), \"Private preparation database differs\");\n          if(phase===\"opening\") requireEvidence(await nativePreparation.verifyGeneration(client,prefix,current,databaseIdentity,deadline)===true, \"Actual physical generation changed\");\n          return true;\n        },");
    c=once(c,"const openingTail = prefixReceipt ?", "const openingTail = nativePreparationPrefix ? {anchor:result.anchor,blocks:(function*(){for(let i=nativePreparationPrefix.nativeRows.length;i<result.blocks.length;++i)yield result.blocks[i];})()} : prefixReceipt ?");
    c=once(c,"      await preflight.verifyOriginalRange(freshClient, range, checkDeadline);",
      '      if(nativePreparationPrefix) {\n'+
      '        requireEvidence(await nativePreparation.verify(nativePreparationPrefix,binding,checkDeadline,"closing")===true,"Closing private source changed");\n'+
      '        requireEvidence(await nativePreparation.verifyGeneration(freshClient,nativePreparationPrefix,binding,databaseIdentity,checkDeadline)===true,"Closing physical generation changed");\n'+
      '        await preflight.verifyOriginalRange(freshClient,{anchor:range.anchor,blocks:(function*(){for(let i=nativePreparationPrefix.nativeRows.length;i<range.blocks.length;++i)yield range.blocks[i];})()},checkDeadline);\n'+
      '      } else await preflight.verifyOriginalRange(freshClient, range, checkDeadline);');
    c=once(c,"endMonotonicNs, q5Bytes }) {","endMonotonicNs, q5Bytes, nativePreparation, openSessions, onPhysicalGeneration }) {");
    c=once(c,"  return collectHeldEvidence({ preflight, qualifier, readQualification, client: preflight.databaseClient(env),\n    freshClient: preflight.databaseClient(env),",
      '  requireEvidence(typeof openSessions==="function","Owned current read-only qualifier sessions required");\n'+
      '  const owned=await openSessions();\n  try { return await collectHeldEvidence({ preflight, qualifier, readQualification, client:owned.client,\n    freshClient:owned.freshClient,readPeer:owned.readPeer,');
    c=once(c,"checkDeadline, q5Bytes,", "checkDeadline, q5Bytes, nativePreparation, onPhysicalGeneration,");
    c=once(c,"observe: heldObserver({ tip: target, holdSha256, readback, rpc, checkDeadline }) });",
      "observe: heldObserver({ tip: target, holdSha256, readback, rpc, checkDeadline }) }); } finally { await owned.close(); }");
    c=once(c,'        "held declaration changed in independent snapshot");',
      '        "held declaration changed in independent snapshot");\n'+
      '      if(onPhysicalGeneration!==undefined) { requireEvidence(typeof onPhysicalGeneration==="function","Exact held generation sink required");\n'+
      '        onPhysicalGeneration(await preflight.captureGeneration(freshClient,{rows:range.blocks,anchor:range.anchor,sourceBinding:binding,databaseIdentity,checkDeadline})); }');
    out[producer]=c;
  }

  const replacePins=(source,pins)=>Object.entries(pins).reduce((s,[k,v])=>once(s,k,digest(v)),source);
  // The old host/permission/manifest identities remain visible. Never convert a
  // historical source receipt into a future build's identity or grant.
  let n=once(out[native]," const bytes=Buffer.from(JSON.stringify(result)+\"\\n\");",
    ' const {encodeHeldEvidence}=await import(pathToFileURL(S+"/'+wire+'").href);\n const bytes=encodeHeldEvidence(result,scope.holdSha256);');
  n=once(n,'pinned(N+"/qualification-5.json",','pinned('+JSON.stringify(oldRoot+"/qualification-5.json")+',');
  n=once(n,' for(const [f,d] of Object.entries(stockPins))pinned(S+"/"+f,d,2*1024**2);\n const authenticated=new Map();',
    ' const authenticated=new Map();\n for(const [f,d] of Object.entries(stockPins)) authenticated.set(pathToFileURL(S+"/"+f).href,pinned(S+"/"+f,d,2*1024**2));');
  // Independent byte pins precede either hook. Include codec dependencies and
  // loader-owned SQL helpers; the existing stage manifest covers transitive stock inputs.
  const extraPins=names=>names.map(k=>'  '+JSON.stringify(k)+':'+JSON.stringify(digest(stock(k)))+',').join("\n");
  n=once(n,"const stockPins={","const stockPins={\n"+extraPins([...deps,"publication-input.mjs"]));
  for(const f of ["qualify.mjs","preflight.mjs","publish.mjs"]) {
    const old=/^[ \t]*"[^"]+":"([a-f0-9]{64})"[, ]*$/u.exec(n.split("const privatePins=")[0].split("\n").find(x=>x.includes('"'+f+'":')))[1];
    n=once(n,old,digest(stock(f)));
  }
  const privateQualifier={"008cec91dbcfd47b8a4e2cce284af7abc9d867af59703c7f91446e7cca9e6bde":out["qualify.mjs"],
    "ba109c2eecb84a026ed16a75b5a186bd82ca2de2eff122da3baab3710440b1e8":out["preflight.mjs"],
    [original[producer]]:out[producer],[original["amo-held-node-readback.mjs"]]:out["amo-held-node-readback.mjs"],[original["amo-prove-stationary-index.mjs"]]:out["amo-prove-stationary-index.mjs"]};
  if(plan) {
    n=sourceOnlyMode(n,plan);
    n=once(n,'  const result=await mod.qualifyHeldNode(',
      '  const {openHeldNativePreparation}=await import(pathToFileURL(S+"/held-successor/producer-writer/native-prefix.mjs").href);\n'+
      '  const nativePreparation=openHeldNativePreparation({scope,nativeRoot:N,stage:S,sourceBinding:'+JSON.stringify(plan.sourceBinding)+',endMonotonicNs:end});\n'+
      '  const {openQualificationSessions}=await import(pathToFileURL(S+"/held-successor/native-provider/sessions.mjs").href);\n'+
      '  const result=await mod.qualifyHeldNode(');
    n=once(n,'endMonotonicNs:end,q5Bytes:q5','endMonotonicNs:end,nativePreparation,openSessions:openQualificationSessions,onPhysicalGeneration:proof=>{need(physicalGeneration===undefined,"Repeated held generation");physicalGeneration=proof;}');
    n=once(n,'  const result=await mod.qualifyHeldNode(','  let physicalGeneration;\n  const result=await mod.qualifyHeldNode(');
    n=once(n,'  console.log(JSON.stringify({phase:"held-readonly-rollback-evidence-complete",format:result.format,',
      '  const {canonical:canonicalGeneration}=await import(pathToFileURL(S+"/held-successor/native-provider/replay.mjs").href);\n'+
      '  need(physicalGeneration&&physicalGeneration.sourceBinding.sourceManifestSha256===scope.sourceManifestSha256,"New held generation producer missing");\n'+
      '  const generationBytes=canonicalGeneration({format:"pow-amo-held-original-generation-v1",sourceBinding:result.sourceBinding,holdSha256:scope.holdSha256,tip:result.tip,qualificationSha256:sha(bytes),qualifierInvocationId:childInv,supervisorInvocationId:inv,physicalGeneration,publicationAuthority:false});\n'+
      '  const generationFd=fs.openSync(scopeDir+"/held-original-generation.json",fs.constants.O_WRONLY|fs.constants.O_CREAT|fs.constants.O_EXCL|fs.constants.O_NOFOLLOW,0o600);\n'+
      '  try{fs.writeFileSync(generationFd,generationBytes);fs.fsyncSync(generationFd);}finally{fs.closeSync(generationFd); }\n'+
      '  const generationDir=fs.openSync(scopeDir,fs.constants.O_RDONLY|fs.constants.O_DIRECTORY|fs.constants.O_NOFOLLOW);try{fs.fsyncSync(generationDir);}finally{fs.closeSync(generationDir);}\n'+
      '  console.log(JSON.stringify({phase:"held-readonly-rollback-evidence-complete",generationSha256:sha(generationBytes),format:result.format,');
  }
  if(!plan) n=once(n,"async function main(){","async function main(){\n throw Error(\"Unbound review preview\");");
  out[native]=replacePins(n,privateQualifier);

  if(plan?.preparedRoot){
    const helper=readFileSync(new URL("./current-custody.mjs",import.meta.url),"utf8").replace('"../../limits.mjs"',JSON.stringify("/opt/proofofwork-api-stage-"+plan.releaseId+"/deploy/amo-expanded-liquidity-replay/limits.mjs"))
      .replace("'../../limits.mjs'",JSON.stringify("/opt/proofofwork-api-stage-"+plan.releaseId+"/deploy/amo-expanded-liquidity-replay/limits.mjs"));
    out["amo-held-current-custody.mjs"]=helper;
    let hostSource='import {openHeldCurrentCustody} from "../amo-held-current-custody.mjs";\n'+out[host];
    const begin=hostSource.indexOf('    custody(q, source) {'),end=hostSource.indexOf('\n  };\n}',begin);
    if(begin<0||end<0||hostSource.indexOf('    custody(q, source) {',begin+1)>=0)throw Error("Ambiguous current held custody host");
    hostSource=hostSource.slice(0,begin)+'    custody(q,source) { return openHeldCurrentCustody({q,source,request:req,pinned,profile:'+JSON.stringify({preparedRoot:plan.preparedRoot,sourceBinding:plan.sourceBinding,releaseId:plan.releaseId})+'}); }'+hostSource.slice(end);
    out[host]=hostSource;
  }

  let w=once(out[main],"const stockPins={","const stockPins={\n"+extraPins(["qualification-segments.mjs","resource-policy.mjs","limits.json","publication-input.mjs"]));
  if(plan?.preparedRoot)w=once(w,"const localPins={","const localPins={\n  "+JSON.stringify("../amo-held-current-custody.mjs")+":"+JSON.stringify(digest(out["amo-held-current-custody.mjs"]))+",\n");
  const stockPins=JSON.parse(between(src[main],"const stockPins=",";\nconst sha=").slice("const stockPins=".length));
  for(const [name,old] of Object.entries(stockPins)) w=once(w,old,digest(stock(name)));
  w=once(w,original["amo-normalize-held-spool-evidence.mjs"],custodyNormalizer);
  for(const name of [guarded,entry,host,"amo-held-node-readback.mjs","amo-held-supervisor-lock.mjs","amo-prove-stationary-index.mjs","amo-read-held-qualifier-terminal.mjs",
                      "amo-held-writer-permit.mjs"])
    w=once(w,original[name],digest(out[name]));
  if(!plan) w=once(w,"async function main() {","async function main() {\n  throw Error(\"Unbound review preview\");");
  out[main]=w;
  out["amo-held-writer-child-v2.py"]=once(out["amo-held-writer-child-v2.py"],original[main],digest(w));
  out["amo-held-supervisor-qualifier-v2.py"]=once(out["amo-held-supervisor-qualifier-v2.py"],original[native],digest(out[native]));
  return out;
}
