import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {registerHooks} from "node:module";
import {spawnSync} from "node:child_process";
import {pathToFileURL} from "node:url";
import {isDeepStrictEqual} from "node:util";
import {resolve} from "node:path";
import {digest,renderOperations} from "./render.mjs";
import {originalQ5} from "./q5-continuation.mjs";
import {operationalVerifierFiles,admittedContinuationChanges} from "../../preflight.mjs";
import {verifyPrefixSourceBridge} from "../../prefix-source-bridge.mjs";

const inputs=process.env.AMO_HELD_REVIEW_INPUTS, stage=new URL("../../",import.meta.url);
const H=(x,n=64)=>x.repeat(n);
const options={skip:!inputs && "retained operational inputs required"};
function context(){
  const file=name=>readFileSync(resolve(inputs,name));
  const prior=file("native-amo-replay-source-manifest-eb1c7b45.json"), old=JSON.parse(prior);
  assert.equal(digest(prior),originalQ5.sourceManifestSha256);
  // Compute the actual verifier-file delta from the real historical manifest and
  // the current local candidate. This synthetic next manifest has no source or release authority.
  const next={...old,sourceCommit:H("a",40),sourceTree:H("b",40),dependencySha256:H("c"),verifier:{...old.verifier}};
  for(const k of new Set([...Object.keys(next.verifier),...["qualification-segments.mjs","publication-input.mjs","limits.json","resource-policy.mjs","replay_policy.py",...operationalVerifierFiles].map(n=>"deploy/amo-expanded-liquidity-replay/"+n),"server/work-amo-v8-worker-readiness.mjs"]))
    next.verifier[k]=digest(readFileSync(new URL(k,new URL("../../",stage))));
  const bytes=Buffer.from(JSON.stringify(next));
  function binding(m,raw){
    const pin=k=>digest(JSON.stringify(Object.entries(m.files).map(([name,row])=>[name,row[k]])));
    return {sourceCommit:m.sourceCommit,sourceTree:m.sourceTree,baselineCommit:m.baselineCommit,sourceManifestSha256:digest(raw),
      baselineSourceSha256:pin("active"),candidateSourceSha256:pin("composed"),dependencySha256:m.dependencySha256};
  }
  const current=binding(next,bytes), releaseId=next.sourceCommit.slice(0,12)+"-20261201T120000Z";
  const plan={releaseId,sourceBinding:current,custodyNormalizerSha256:H("9")};
  const outputs=renderOperations(inputs,plan);
  const terminal=JSON.parse(file("eb1c7b45-fresh-qualification-q5-terminal.local.json"));
  assert.deepEqual(terminal,{qualified:true,receiptSha256:originalQ5.qualificationSha256,blocks:796,
    tip:{height:originalQ5.height,hash:originalQ5.hash}});
  return {outputs,plan,prior,old,next,bytes,current,terminal,prefix:{
    sourceBinding:binding(old,prior),qualified:true,format:"work-amo-expanded-liquidity-replay-qualification-v3",
    tip:terminal.tip,blocks:Array(796)
  }};
}


// Run the actual rendered main, pinned-loader selection and original Q5 journal
// decoder. Only privileged filesystem/ELF, the unavailable original Q5 bytes,
// the manager journal and ES module resolution are fixture boundaries.
async function exerciseSourceOnly(c,pf,setFault) {
  const n=c.outputs["amo-held-native-qualifier-entry-v2.mjs"];
  const collector=c.outputs["amo-held-qualification-partner/held-qualification.mjs"];
  let program=n.slice(n.indexOf("async function withPinnedQualifier("),n.indexOf("main().catch("));
  program=program.replaceAll("import(pathToFileURL(","importFixture(pathToFileURL(");
  const unit="proofofwork-amo-native-replay-eb1c7b45-q5.service", inv=originalQ5.invocation;
  const runtime="/opt/node-v24.18.0-linux-x64/bin/node", priorFile="/var/lib/proofofwork/amo-standby/native-replay-eb1c7b45-20261129/qualification-5.json";
  const S="/opt/proofofwork-api-stage-"+c.plan.releaseId+"/deploy/amo-expanded-liquidity-replay", B="/protected/private-qualifier";
  const pins=key=>Function("return ("+n.split("const "+key+"=")[1].split("\n};")[0]+"\n});")();
  const stockPins=pins("stockPins"), privatePins=pins("privatePins");
  const need=(value,msg)=>assert.ok(value,msg);
  let bad="", output=[], seen=[], loader;
  const stockPrefix=Buffer.from("mock of the unavailable original protected Q5 fd");
  function pinned(file,sha,limit) {
    seen.push(file);
    if(file===runtime) {assert.equal(sha,"41a74efb34cbde5c7632cdac0cf8bd1a14d0b8d73dc1e82755014d9a9ce70f5c");return;}
    if(file===priorFile) {
      assert.equal(sha,originalQ5.qualificationSha256);assert.equal(limit,128*1024**2);
      if(bad==="changed-q5")throw Error("changed Q5");return stockPrefix;
    }
    let bytes;
    if(file.startsWith(S+"/")) bytes=readFileSync(new URL(file.slice(S.length+1),stage));
    else {assert.ok(file.startsWith(B+"/"));bytes=Buffer.from(c.outputs[file.slice(B.length+1)]);}
    assert.equal(digest(bytes),sha);return bytes;
  }
  const proof=collector.slice(collector.indexOf("function verifiedQ5("),collector.indexOf("// Evidence expiry"));
  const start=collector.indexOf("export async function observeOriginalQ5Source");
  const src=proof+"\n"+collector.slice(start).replace("export async function","async function")+"\nreturn observeOriginalQ5Source;";
  const exec=(bin,args)=>{
    assert.equal(bin,"/usr/bin/journalctl");
    assert.ok(args.includes("_SYSTEMD_UNIT="+unit)&&args.includes("_SYSTEMD_INVOCATION_ID="+inv));
    return JSON.stringify({_UID:"0",_SYSTEMD_UNIT:unit,_SYSTEMD_INVOCATION_ID:bad==="journal"?"0".repeat(32):inv,
      MESSAGE:JSON.stringify(c.terminal)})+"\n";
  };
  const observe=Function("execFileSync","q5Sha","q5Unit","q5Invocation","requireEvidence","equal",src)(
    exec,originalQ5.qualificationSha256,unit,inv,need,isDeepStrictEqual);
  const guardedImports=async url=>{
    const checked=loader.load(url,{},()=>assert.fail("unsealed source"));
    assert.ok(checked.shortCircuit===true&&checked.source.length>0);
    if(url.endsWith("/preflight.mjs"))return {verifyHeldQ5Source:pf.verifyHeldQ5Source};
    if(url.endsWith("/held-qualification.mjs"))return {observeOriginalQ5Source:observe};
    if(url.endsWith("/publish.mjs"))return {readQualification:(raw,sha)=>{
      assert.equal(raw,stockPrefix);assert.equal(sha,originalQ5.qualificationSha256);return c.prefix;
    }};
    assert.ok(url.endsWith("/qualify.mjs"));return {};
  };
  const drive=Function("process","fs","execFileSync","pinned","need","H","stockPins","privatePins","S","B",
    "registerHooks","pathToFileURL","importFixture",program+"\nreturn main();");
  const nonce=H("7"),scope=H("8");
  const proc={getuid:()=>0,getgid:()=>0,execPath:runtime,execArgv:[],
    argv:[runtime,"qualifier","verify-q5-source-only",nonce,scope],env:{HOME:"/root",LC_ALL:"C",PATH:"/usr/bin:/bin"},
    stdout:{write:s=>output.push(s)}};
  const run=()=>drive(proc,{realpathSync:path=>{assert.equal(path,"/proc/self/exe");return runtime;}},
    (bin,args)=>{assert.equal(bin,"/usr/bin/hostname");assert.deepEqual(args,["-s"]);return "pow-bitcoin-01\n";},
    pinned,need,/^[a-f0-9]{64}$/u,stockPins,privatePins,S,B,
    hooks=>{loader=hooks;return {deregister(){loader=undefined;}};},pathToFileURL,guardedImports);
  await run();
  assert.equal(output.length,1);assert.ok(seen.includes(priorFile)&&seen.includes(runtime));
  assert.deepEqual(JSON.parse(output[0]),{format:"pow-amo-verified-q5-source-v1",priorSource:c.prefix.sourceBinding,
    currentSource:c.current,q5Sha256:originalQ5.qualificationSha256,scopeSha256:scope,nonce});
  for(const changed of ["changed-q5","journal","dependencies"]) {
    bad=changed;setFault(changed);await assert.rejects(run());assert.equal(output.length,1);
  }
  setFault("");bad="";proc.env.PGHOST="unexpected";await assert.rejects(run(),/read-only source observer/);
  delete proc.env.PGHOST;proc.argv.push("extra");await assert.rejects(run(),/read-only source observer/);
  assert.equal(output.length,1);
}

test("successor held Q5 continuation uses original native-success identity, fresh manifests, stock diff, checked dependencies and Git ancestry",options,async()=>{
  const c=context(), journal={historicalSuccess:c.terminal,observedInvocation:originalQ5.invocation};
  const compiled=c.outputs["preflight.mjs"];
  const target=new URL("preflight.mjs?held-bridge-fixture",stage);
  // Replace only the actual root-file/checkout/installed-source observers. Keep
  // the real production Q5 verifier, the stock bridge and official change allowlist.
  const mock=(body,anchor,plus)=>{
    assert.equal(body.split(anchor).length,2,anchor);return body.replace(anchor,anchor+plus);
  };
  let code=mock(compiled,"function rootPinned(file,size,sha256) {","\n return globalThis.heldBridgeTest.root(file,size,sha256);");
  code=mock(code,"function readPinnedPastDependencies(m,repo) {","\n return globalThis.heldBridgeTest.dependencies(m,repo);");
  code=mock(code,"export function verifySourceBinding(file, expectedSha, expectedBinding, phase) {",
    "\n return globalThis.heldBridgeTest.active(file,expectedSha,expectedBinding,phase);");
  code=code.replace('const git = (...args) => execFileSync(', 'const git = (...args) => globalThis.heldBridgeTest ? globalThis.heldBridgeTest.git(...args) : execFileSync(');
  const loader=registerHooks({load(url,ctx,next){return url===target.href?{format:"module",source:code,shortCircuit:true}:next(url,ctx);}});
  const oldBase="/var/lib/proofofwork/amo-standby/native-replay-eb1c7b45-20261129", newBase=oldBase.replace("eb1c7b45-20261129","aaaaaaaa-20261201");
  let fault="", roots=[], deps=[], ancestry=[];
  globalThis.heldBridgeTest={
    root(file,max,sha){
      roots.push(file);
      assert.equal(max,2*1024**2);
      if(file===oldBase+"/review-pending-source-manifest.json"){
        assert.equal(sha,digest(c.prior));return fault==="old-manifest"?Buffer.from("{}"):c.prior;
      }
      assert.equal(file,newBase+"/review-pending-source-manifest.json");
      assert.equal(sha,digest(c.bytes));return fault==="new-manifest"?Buffer.from("{}"):c.bytes;
    },
    active(file,sha,b,phase){
      assert.equal(file,newBase+"/review-pending-source-manifest.json");assert.equal(phase,"active");
      return sha===digest(c.bytes)&&fault!=="active"&&b.sourceCommit===c.current.sourceCommit;
    },
    dependencies(m,repo){
      deps.push(repo);
      if(m.sourceCommit===originalQ5.sourceCommit) {assert.equal(repo,"/opt/proofofwork-api-stage-eb1c7b45063c-20261129T002239Z");return H("d");}
      return fault==="dependencies"?H("e"):H("d");
    },
    git(...args){ancestry.push(args);assert.deepEqual(args,["merge-base","--is-ancestor",originalQ5.sourceCommit,c.current.sourceCommit]);
      if(fault==="ancestry") throw Error("not descendant");},
  };
  try{
    const pf=await import(target.href);
    const check=(prefix=c.prefix,current=c.current,event=journal)=>pf.verifyHeldQ5Source(prefix,current,event);
    assert.equal(await check(),true);
    assert.equal(roots.length,2);assert.equal(deps.length,2);assert.equal(ancestry.length,1);
    for(const removed of [false,true]) {
      const changed=structuredClone(c.next);
      if(removed)delete changed.verifier["deploy/amo-expanded-liquidity-replay/preflight.mjs"];
      else changed.verifier["deploy/amo-expanded-liquidity-replay/unreviewed-fixture-only.mjs"]=H("7");
      const bytes=Buffer.from(JSON.stringify(changed));
      await assert.rejects(verifyPrefixSourceBridge({priorBinding:c.prefix.sourceBinding,
        currentBinding:{...c.current,sourceManifestSha256:digest(bytes)},priorManifestBytes:c.prior,currentManifestBytes:bytes,
        qualificationSha256:originalQ5.qualificationSha256,historicalSuccess:c.terminal,
        observedInvocation:originalQ5.invocation,expectedInvocation:originalQ5.invocation,
        reviewedVerifierChanges:admittedContinuationChanges(originalQ5.sourceCommit),
        verifyDependencyEquivalence:async()=>true,checkDescendant:async()=>true}),/unexpected verifier helper changes/);
    }
    for(const [failure,msg] of [["old-manifest",/manifest bytes/],["new-manifest",/manifest bytes/],
      ["active",/installed source/],["dependencies",/engine or dependency/],["ancestry",/not descendant/]]) {
      fault=failure;await assert.rejects(check(),msg);
    }
    fault="";
    await assert.rejects(check(c.prefix,c.current,{...journal,observedInvocation:H("0",32)}),/native success disagrees/);
    await assert.rejects(check(c.prefix,c.current,{...journal,historicalSuccess:{...c.terminal,receiptSha256:H("7")}}),/native success disagrees/);
    await assert.rejects(check({...c.prefix,sourceBinding:c.current}),/original source/);
    await exerciseSourceOnly(c,pf,value=>{fault=value;});
    assert.match(c.outputs["amo-held-native-qualifier-entry-v2.mjs"],/native-replay-eb1c7b45-20261129\/qualification-5.json/);
    assert.match(c.outputs["amo-held-native-qualifier-entry-v2.mjs"],/native-replay-aaaaaaaa-20261201/);
    assert.match(c.outputs["amo-held-qualification-partner/held-qualification.mjs"],/verifyPrefixSource:|prefixReceipt, verifyPrefixSource,/);
    assert.match(c.outputs["amo-held-qualification-partner/held-qualification.mjs"],/await verifyPrefixSource\(prefixReceipt,binding\)/);
    assert.throws(()=>renderOperations(inputs,{...c.plan,releaseId:"eb1c7b45063c-20261201T120000Z"}),/reviewed successor/);
  }finally{delete globalThis.heldBridgeTest;loader.deregister();}
});

test("native writer arm, terminal and verifier agree through row 1344, reject row 1345 and retain exact restoration reserve",options,()=>{
  const c=context();
  const py=String.raw`import sys,json
v=json.loads(sys.argv[1])
def mod(name):
    ns={}; exec(compile(v[name],name,'exec'),ns); return ns
a=mod("amo-held-writer-arm.py"); t=mod("amo-held-writer-terminal.py")
h='1'*64; inv='a'*32; owner='Sentinel_'+'b'*32; now=1000; deadline=now+4500000
for n in [796,797,896,897,1024,1025,1152,1153,1202,1344,1345]:
    tip={'height':977229+n,'hash':h}; ok=797<=n<=1344
    try:
        permit=a["build_permit"](receipts=dict.fromkeys(a['PINS'],h),tip=tip,invocation=inv,
          owner_message_id=owner,now_ms=now,writer_not_after_ms=deadline,restoration_by_ms=deadline+900000)
    except ValueError: assert not ok
    else: assert ok and permit['publicationAuthority'] is False and permit['restoreBudgetMs']==900000
    ack=dict(format='work-amo-held-rollback-execution-v1',mode='rehearse',committed=False,publicationAuthority=False,
      tip=tip,blocks=n,supervisorInvocationId=inv,requestSha256=h,**dict.fromkeys(['permitSha256','qualificationSha256','custodySha256','holdSha256'],h))
    raw=json.dumps(ack,separators=(',',':')).encode()+b'\n'
    try: verified=t['read_ack'](raw,0,ack,h)
    except ValueError: assert not ok
    else: assert ok and verified['independentRollbackProofRequired'] and not verified['publicationAuthority']
print('eleven exact frame boundaries verified')`;
  const fixture=Object.fromEntries(["amo-held-writer-arm.py","amo-held-writer-terminal.py"].map(k=>[k,c.outputs[k]]));
  const run=spawnSync("/usr/bin/python3",["-IB","-c",py,JSON.stringify(fixture)],{stdio:["ignore","pipe","pipe"],timeout:10000,encoding:"utf8"});
  assert.equal(run.status,0,run.stderr);assert.match(run.stdout,/eleven exact frame boundaries/);
});
