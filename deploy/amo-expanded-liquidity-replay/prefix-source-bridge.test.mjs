import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import test from 'node:test';
import {verifyPrefixSourceBridge} from './prefix-source-bridge.mjs';
const h = v=>v.repeat(64), r=v=>v.repeat(40), inv='8'.repeat(32);
const d = bytes=>createHash('sha256').update(bytes).digest('hex');
const make = (commit,tree,v,overrides={})=>{
  const m={format:'work-amo-expanded-liquidity-replay-sources-v1',
    activeRoot:'/opt/proofofwork-api', baselineCommit:r('f'),sourceCommit:commit,sourceTree:tree,
    dependencySha256:h('9'),files:{'server/engine.mjs':{active:h('1'),composed:h('2')}},
    verifier:{'deploy/qualify.mjs':h(v),'server/engine.mjs':h('4')},...overrides};
  const bytes=Buffer.from(JSON.stringify(m));
  return {bytes,binding:{sourceManifestSha256:d(bytes),sourceCommit:commit,sourceTree:tree,baselineCommit:m.baselineCommit,
    baselineSourceSha256:d(JSON.stringify(Object.entries(m.files).map(([k,v])=>[k,v.active]))),
    candidateSourceSha256:d(JSON.stringify(Object.entries(m.files).map(([k,v])=>[k,v.composed]))),
    dependencySha256:m.dependencySha256}};
};
const fixture=(newOverrides={})=>{
  const old=make(r('a'),r('b'),'5'), next=make(r('c'),r('d'),'6',newOverrides);
  return {priorBinding:old.binding,currentBinding:next.binding,priorManifestBytes:old.bytes,currentManifestBytes:next.bytes,
    qualificationSha256:h('7'),historicalSuccess:{receiptSha256:h('7'),qualified:true},
    observedInvocation:inv,expectedInvocation:inv,reviewedVerifierChanges:['deploy/qualify.mjs'],
    checkDescendant:async (prior,successor)=>prior===r('a')&&successor===r('c')};
};
test('permits only the explicitly named helper changes across the same engine',async()=>{
  assert.equal(await verifyPrefixSourceBridge(fixture()),true);
});
for (const [name,options,error] of [
  ['changed inventory',fixture({files:{'server/engine.mjs':{active:h('1'),composed:h('3')}}}),/engine or dependency/],
  ['changed dependency',fixture({dependencySha256:h('0')}),/engine or dependency/],
  ['unapproved helper',fixture({verifier:{'deploy/qualify.mjs':h('6'),'server/engine.mjs':h('8')}}),/unexpected verifier/],
  ['not descendant',{...fixture(),checkDescendant:async()=>false},/verified descendant/],
  ['wrong invocation',{...fixture(),observedInvocation:'f'.repeat(32)},/does not attest/],
  ['no success journal',{...fixture(),historicalSuccess:{qualified:false,receiptSha256:h('7')}},/does not attest/],
  ['unbound historical manifest',{...fixture(),priorManifestBytes:Buffer.from('{}')},/manifest digest/],
]) test('refuses '+name,async()=>assert.rejects(verifyPrefixSourceBridge(options),error));

test("different absolute digests require separately verified runtime dependency equivalence",async()=>{
  const changed=fixture({dependencySha256:h('0')});
  await assert.rejects(verifyPrefixSourceBridge({...changed,verifyDependencyEquivalence:async()=>false}),/dependency closure changed/);
  let called=0;
  assert.equal(await verifyPrefixSourceBridge({...changed,verifyDependencyEquivalence:async (a,b)=>{
    called++;
    return a.dependencySha256===h('9') && b.dependencySha256===h('0');
  }}),true);
  assert.equal(called,1);
});
