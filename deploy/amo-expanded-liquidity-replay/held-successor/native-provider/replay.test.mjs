import test from 'node:test';
import {createHash} from 'node:crypto';
const sha256=b=>createHash('sha256').update(b).digest('hex');
import assert from 'node:assert/strict';
import {validateBinding,validatePlan,validateContinuationPlan,validateTimingPlan,preparationResult,terminalMessage,checkTerminals,selectSlice,stageTimingInput,canonical,NODE,progressMessage,refusalDiagnostic,closeOwnedSessions} from './replay.mjs';
import {AMO_REPLAY_POLICY as policy} from '../../limits.mjs';
const h=n=>n.toString(16).padStart(64,'0'), id=n=>n.toString(16).padStart(32,'0');
const source={sourceCommit:'b'.repeat(40),sourceTree:'c'.repeat(40),baselineCommit:'2084747c3f8c2a9928b0698254641b312edf1d1d',
 sourceManifestSha256:h(1),dependencySha256:h(2),baselineSourceSha256:h(3),candidateSourceSha256:h(4)};
const binding={format:'pow-amo-current-native-provider-v1',sourceBinding:source,releaseId:'bbbbbbbbbbbb-20261201T120000Z',
 nativeRoot:'/var/lib/proofofwork/amo-standby/native-replay-bbbbbbbb-20261201',bootId:id(1),entrySha256:h(5),publicationAuthority:false,
 prefix:{entrySha256:'e98d341b20aad2e1a3ec7012b3548fe866201edbb1c9913d4ebc5fce972f96f4',authoritySha256:'72aa1d2e274504f315a5aa60695b90ec0c642e3f9d101597581c81a3d3760193',
 invocationId:id(2),planSha256:h(6),resultSha256:h(7),qualificationSha256:h(8)}};
const plan={format:'pow-amo-current-replay-plan-v1',bindingSha256:h(10),tip:{height:978285,hash:h(1056)},publicationAuthority:false};
function q(){return {format:'work-amo-private-native-preparation-v2',qualified:false,calibrationOnly:true,publicationAuthority:false,sourceBinding:source,anchorEvidence:{height:977229,hash:h(0)},
 selected:{...plan.tip},nativeRows:Array.from({length:1056},(_,i)=>({height:977230+i,hash:h(i+1)})),databaseIdentity:{databaseName:'fixture'}};}
const args={binding,bindingSha:h(10),plan,planSha:h(11),invocationId:id(3),qualificationSha256:h(12)};
test('current source binding rejects missing fields, inherited producer identity and unpinned history',()=>{
 assert.equal(validateBinding(binding),binding);
 for(const mutate of [x=>delete x.sourceBinding.dependencySha256,x=>x.sourceBinding.sourceTree='d'.repeat(39),x=>x.sourceBinding.baselineSourceSha256=x.sourceBinding.candidateSourceSha256,
  x=>x.releaseId='e60f04e4980d-20261201T120000Z',x=>x.nativeRoot+='/../foreign',x=>x.bootId=id(0),x=>x.prefix.entrySha256=h(99),x=>x.prefix.authoritySha256=h(98),x=>x.publicationAuthority=true]){
  const value=structuredClone(binding);mutate(value);assert.throws(()=>validateBinding(value));
 }
});
test('plan binds finite policy and independent exact source control',()=>{
 assert.equal(validatePlan(plan,binding,h(10),policy),plan);
 for(const mutate of [x=>x.tip.height=977229,x=>x.tip.height=978382,x=>x.tip.height=978285.5,x=>x.bindingSha256=h(99),x=>x.publicationAuthority=true,x=>x.extra=true]){
  const value=structuredClone(plan);mutate(value);assert.throws(()=>validatePlan(value,binding,h(10),policy));
 }
});
test('only distinct full private preparation enters calibration; public qualification remains separate',()=>{
 assert.equal(preparationResult(q(),args).publicationAuthority,false);
 for(const mutate of [x=>x.qualified=true,x=>delete x.qualified,x=>x.format='work-amo-expanded-liquidity-replay-qualification-v3',x=>x.selected.height=978284,x=>x.blocks=[],x=>x.tip=plan.tip,x=>x.calibrationOnly=false,
  x=>x.sourceBinding={...source,sourceCommit:'d'.repeat(40)}]){const value=q();mutate(value);assert.throws(()=>preparationResult(value,args));}
});
function journal(){
 const result=preparationResult(q(),args), unit='proofofwork-amo-native-replay-bbbbbbbb.service',argv=[NODE,'/exact/entry','prepare','/exact/binding',h(10),h(11)];
 const common={_UID:'0',_BOOT_ID:id(1)};
 const app={...common,__CURSOR:'app',__MONOTONIC_TIMESTAMP:'100',_PID:'99',_SYSTEMD_UNIT:unit,_SYSTEMD_INVOCATION_ID:id(3),_EXE:NODE,
  _CMDLINE:argv.join(' '),_TRANSPORT:'stdout',MESSAGE:JSON.stringify(terminalMessage(result,h(13)))};
 const manager={...common,__CURSOR:'pid1',__MONOTONIC_TIMESTAMP:'101',_PID:'1',UNIT:unit,INVOCATION_ID:id(3),MESSAGE_ID:'7ad2d189f7e94e70a38c781354912448',
  MESSAGE:unit+': Deactivated successfully.'};
 const start={...app,__CURSOR:'start',__MONOTONIC_TIMESTAMP:'10',MESSAGE:JSON.stringify({phase:'amo-current-native-preparation-start',bindingSha256:h(10),planSha256:h(11),invocationId:id(3),qualified:false,publicationAuthority:false})};
 return {app,manager,scope:{start,bootId:id(1),invocationId:id(3),unit,argv,message:terminalMessage(result,h(13))}};
}
test('completed native receipt requires actual executable argv and later successful PID1 termination',()=>{
 const good=journal();assert.equal(checkTerminals(good.app,good.manager,good.scope).invocationId,id(3));
 for(const mutate of [x=>x.app._EXE='/usr/bin/node',x=>x.app._CMDLINE+=' --fake',x=>x.app._SYSTEMD_INVOCATION_ID=id(4),x=>x.app._UID='1',
  x=>x.app._TRANSPORT='journal',x=>x.manager._PID='99',x=>x.manager.__MONOTONIC_TIMESTAMP='99',x=>x.manager.MESSAGE_ID='d9b373ed55a64feb8242e02dbe79a49c',
  x=>x.manager.UNIT_RESULT='exit-code',x=>x.manager._BOOT_ID=id(4),x=>x.manager.__CURSOR='app',x=>x.scope.start._PID='98',x=>x.scope.start.__MONOTONIC_TIMESTAMP='100']){
  const value=journal();mutate(value);assert.throws(()=>checkTerminals(value.app,value.manager,value.scope));
 }
});
test('cold slices preserve exact full replay provenance and never extend beyond sixteen rows',()=>{
 const run={preparation:q(),result:preparationResult(q(),args),resultSha256:h(13),replayTerminal:{actual:true}};
 const slice=selectSlice(run,978269,978285,policy);assert.equal(slice.blocks.length,16);assert.equal(slice.replaySha256,h(13));assert.equal(slice.publicationAuthority,false);
 assert.deepEqual(slice.completedTip,plan.tip);assert.equal(slice.qualificationSha256,h(12));
 for(const range of [[978268,978285],[978285,978286],[977228,977230],[978285,978285],[978284.5,978285]])assert.throws(()=>selectSlice(run,...range,policy));
 const corrupt=structuredClone(run);corrupt.preparation.nativeRows[1050].height--;assert.throws(()=>selectSlice(corrupt,978269,978285,policy));
});

test('new provider canonical rows agree with Python ASCII Unicode and codepoint key ordering',()=>{
 const value={'😀':'é', '\ue000':'\u007f', 'a,b':2,a:1};
 assert.equal(canonical(value).toString(),'{'+'"a":1,"a,b":2,"\\ue000":"\\u007f","\\ud83d\\ude00":"\\u00e9"}'+'\n');
});

test('distinct continuation plans/results preserve exact private origin and refuse promotion or mixed input',()=>{
 const next={format:'pow-amo-current-private-continuation-plan-v1',bindingSha256:h(10),tip:plan.tip,previous:{invocationId:id(2),planSha256:h(20),resultSha256:h(21),qualificationSha256:h(22)},publicationAuthority:false};
 assert.equal(validateContinuationPlan(next,binding,h(10),policy),next);assert.throws(()=>validatePlan(next,binding,h(10),policy));
 const p=q();p.prefix={kind:'private-native-generation',tip:{height:next.tip.height-16,hash:h(100)},preparationSha256:h(22),resultSha256:h(21),counters:[1040,1,1,1]};
 assert.equal(preparationResult(p,{...args,plan:next}).qualified,false);
 for(const mutate of [x=>x.tip.height=978382,x=>x.previous.qualificationSha256='bad',x=>x.previous.mode='publish',x=>x.publicationAuthority=true]){
  const changed=structuredClone(next);mutate(changed);assert.throws(()=>validateContinuationPlan(changed,binding,h(10),policy));
 }
 for(const mutate of [x=>x.prefix.kind='qualification',x=>x.prefix.tip.height--,x=>x.prefix.preparationSha256=h(23),x=>x.prefix.resultSha256=h(24)]){
  const changed=structuredClone(p);mutate(changed);assert.throws(()=>preparationResult(changed,{...args,plan:next}));
 }
 assert.throws(()=>preparationResult(p,{...args,plan:next,invocationId:next.previous.invocationId}));
});

test('continued private producer terminals bind the actual continue command and prior proof selectors',()=>{
 const current=journal();current.scope.argv[2]='continue';current.app._CMDLINE=current.scope.argv.join(' ');current.scope.start._CMDLINE=current.app._CMDLINE;
 assert.equal(checkTerminals(current.app,current.manager,current.scope).invocationId,id(3));
 for(const mutate of [x=>x.app._CMDLINE=x.app._CMDLINE.replace(' continue ',' prepare '),
  x=>x.scope.start._CMDLINE=x.scope.start._CMDLINE.replace(' continue ',' prepare '),x=>x.manager.INVOCATION_ID=id(2),
  x=>x.scope.start._SYSTEMD_INVOCATION_ID=id(2),x=>x.scope.argv[5]=h(91)]){
  const changed=structuredClone(current);mutate(changed);assert.throws(()=>checkTerminals(changed.app,changed.manager,changed.scope));
 }
});

test('pre-maintenance timing plan binds two actual origins and independent corrected census without authority',()=>{
 const ref=n=>({invocationId:id(n),planSha256:h(n+1),resultSha256:h(n+2),qualificationSha256:h(n+3)});
 const p={format:'pow-amo-current-preparation-timing-plan-v1',bindingSha256:h(10),previous:ref(20),current:ref(30),
  census:{entrySha256:h(40),runtimeSha256:h(41),invocationId:id(42),planSha256:h(43),resultSha256:h(44)},publicationAuthority:false};
 assert.equal(validateTimingPlan(p,binding,h(10)),p);
 for(const mutate of [x=>x.publicationAuthority=true,x=>x.current.invocationId=x.previous.invocationId,x=>x.census.entrySha256='bad',
  x=>x.census.path='/caller/entry',x=>x.bindingSha256=h(99),x=>x.mode='publish']){const changed=structuredClone(p);mutate(changed);assert.throws(()=>validateTimingPlan(changed,binding,h(10)));}
});

test('stage timing projection authenticates full row hashes without exposing a qualification or writer seals',()=>{
 const preparation=q();preparation.nativeRows=preparation.nativeRows.map((r,i)=>({...r,previousBlockHash:h(i),currentMainRowSha256:h(2000+i),newNativeSha256:h(4000+i),newNativeBytes:100+i}));
 const out=stageTimingInput({preparation,result:{qualificationSha256:h(12)},resultSha256:h(13),replayTerminal:{actual:true}});
 assert.equal(out.format,'pow-amo-current-stage-timing-input-v1');assert.equal(out.qualified,false);assert.equal(out.publicationAuthority,false);
 assert.equal(out.rows.length,preparation.nativeRows.length);assert.equal(out.preparationSha256,h(12));assert.equal(out.blocks,undefined);
 assert.equal(out.rows[0].rowSha256,sha256(canonical(preparation.nativeRows[0])));
 assert.deepEqual(Object.keys(out.rows[0]).sort(),['currentMainRowSha256','hash','height','newNativeBytes','newNativeSha256','previousBlockHash','rowSha256']);
});


test('progress journals emit only fixed scalar counters and reject arbitrary payloads',()=>{
 const value={phase:'prefix',selectedHeight:978320,verifiedThrough:978000,physicalVerifiedFrames:16,physicalVerificationBytes:1000,decodedReadBytes:2000,elapsedMilliseconds:100,publicationAuthority:false};
 const scope={bindingSha256:h(10),planSha256:h(11),invocationId:id(3)},out=progressMessage(value,scope);
 assert.equal(out.progressPhase,'prefix');assert.equal(out.publicationAuthority,false);assert.equal(out.invocationId,id(3));
 for(const mutate of [x=>x.sql='secret SQL',x=>x.phase='secret',x=>x.decodedReadBytes=Infinity,x=>x.verifiedThrough=978321,x=>x.elapsedMilliseconds=21600001,x=>x.publicationAuthority=true]){
  const bad=structuredClone(value);mutate(bad);assert.throws(()=>progressMessage(bad,scope));
 }
});
test('refusal journals retain source locations while excluding error messages, paths and SQL',()=>{
 const error=Object.assign(new Error('password=secret SELECT private FROM data'),{code:'EPIPE'});
 error.stack='Error: password=secret\n    at reader ('+new URL('./replay.mjs',import.meta.url).href+':123:4)\n    at outside (/root/private/key:12:3)\n    at sql SELECT arbitrary';
 const out=refusalDiagnostic(error);assert.equal(out.errorName,'Error');assert.equal(out.errorCode,'EPIPE');
 assert.deepEqual(out.locations,[{file:'deploy/amo-expanded-liquidity-replay/held-successor/native-provider/replay.mjs',line:123,column:4}]);
 const serialized=JSON.stringify(out);for(const excluded of ['password','secret','SELECT','/root/','file://'])assert.equal(serialized.includes(excluded),false);
 assert.equal(refusalDiagnostic({name:'secret',code:'private password',stack:'secret'}).errorCode,null);
 assert.equal(refusalDiagnostic({name:'secret'}).errorName,'Error');
});
test('owned cleanup refusal preserves the original failure and remains observable',async()=>{
 const original=new TypeError('original private input'),cleanup=Object.assign(new Error('cleanup private SQL'),{code:'EPIPE'}),records=[];
 const sessions={close:async()=>{throw cleanup;}};
 await assert.rejects(async()=>{let failed=false;try{throw original;}catch(error){failed=true;throw error;}
  finally{await closeOwnedSessions(sessions,failed,value=>records.push(value));}},error=>error===original);
 assert.equal(records.length,1);assert.equal(records[0].phase,'amo-current-native-cleanup-refused');assert.equal(records[0].errorCode,'EPIPE');
 assert.equal(JSON.stringify(records).includes('private'),false);
 await assert.rejects(()=>closeOwnedSessions(sessions,false),error=>error===cleanup);
});
