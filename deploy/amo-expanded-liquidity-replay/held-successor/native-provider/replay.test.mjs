import test,{mock} from 'node:test';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
const sha256=b=>createHash('sha256').update(b).digest('hex');
import assert from 'node:assert/strict';
import {FULL_ORIGIN_PLAN,prepareInitialNative,validateBinding,validatePlan,validateContinuationPlan,validateTimingPlan,preparationResult,terminalMessage,checkTerminals,selectSlice,stageTimingInput,canonical,NODE,progressMessage,refusalDiagnostic,bindFailureDiagnostics,closeOwnedSessions,readRpcConfiguration,protectedBytes} from './replay.mjs';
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
 selected:{...plan.tip},prefix:{tip:{height:978192,hash:h(963)},qualificationSha256:binding.prefix.qualificationSha256},nativeRows:Array.from({length:1056},(_,i)=>({height:977230+i,hash:h(i+1)})),databaseIdentity:{databaseName:'fixture'}};}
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
 for(const mutate of [x=>x.tip.height=977229,x=>x.tip.height=978574,x=>x.tip.height=978285.5,x=>x.bindingSha256=h(99),x=>x.publicationAuthority=true,x=>x.extra=true]){
  const value=structuredClone(plan);mutate(value);assert.throws(()=>validatePlan(value,binding,h(10),policy));
 }
});
test('fresh-origin plan is explicit and cannot inherit or relabel a historical receipt',async()=>{
 const fresh={...plan,format:FULL_ORIGIN_PLAN};assert.equal(validatePlan(fresh,binding,h(10),policy),fresh);
 assert.throws(()=>validateContinuationPlan(fresh,binding,h(10),policy));
 const p={...q(),prefix:null,counters:[1056,4000,5000,6000],suffix:[1056,4000,5000,6000]};
 assert.equal(preparationResult(p,{...args,plan:fresh}).publicationAuthority,false);
 assert.throws(()=>preparationResult(p,args),/historical result/);
 assert.throws(()=>preparationResult(q(),{...args,plan:fresh}),/fresh origin/);
 for(const mutate of [v=>v.prefix=undefined,v=>v.suffix[1]--,v=>v.counters[0]=Infinity]){
  const bad=structuredClone(p);mutate(bad);assert.throws(()=>preparationResult(bad,{...args,plan:fresh}),/fresh origin/);
 }
 let calls=0,history=0;const options={current:true},reader=async()=>{history++;return {retained:true};};
 const native={prepareHistoricalNativeReplay:async supplied=>{calls++;assert.equal(supplied,options);return p;}};
 assert.equal(await prepareInitialNative(fresh,options,native,reader),p);assert.equal(calls,1);assert.equal(history,0);
 for(const key of ['prefix','readPrefixReadback','nativePrefixReader','nativePreparationReader','prefixReceipt','nativePreparationPrefix','verifyNativePreparation'])
  await assert.rejects(prepareInitialNative(fresh,{...options,[key]:undefined},native,reader),/caller prefix/);
 assert.equal(calls,1);assert.equal(history,0);
 const failure=new Error('historical database incarnation differs');
 await assert.rejects(prepareInitialNative(plan,options,{prepareHistoricalNativeReplay:async supplied=>{
  calls++;assert.equal(supplied.nativePrefixReader,reader);assert.equal(supplied.current,true);await supplied.nativePrefixReader();throw failure;
 }},reader),e=>e===failure);
 assert.equal(calls,2);assert.equal(history,1); // Exactly one legacy attempt; no fresh fallback.
});
test('fresh-origin dispatch reaches the full declaration replay without opening retained history',async()=>{
 const {scenario}=await import('../../fixtures/replay.mjs'),{prepareExpandedLiquidityNative}=await import('../../qualify.mjs');
 const f=scenario({blockCount:3,occupied:true}),fresh={...plan,format:FULL_ORIGIN_PLAN,tip:f.options.tip};
 let history=0,windows=[];
 const options={...f.options,readHistoricalBoundary:async()=>({selected:f.options.tip,publicationAuthority:false}),
  verifyWindow:async range=>{windows.push(range.blocks.length);return true;}};
 const result=await prepareInitialNative(fresh,options,{prepareHistoricalNativeReplay:prepareExpandedLiquidityNative},async()=>{history++;throw Error('history must not open');});
 assert.equal(history,0);assert.deepEqual(windows,[3]);assert.equal(result.nativeRows.length,3);
 assert.equal(result.nativeRows[0].height,result.anchorEvidence.height+1);assert.equal(result.counters[0],3);
 assert.equal(result.publicationAuthority,false);assert.equal(result.qualified,false);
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
 for(const mutate of [x=>x.tip.height=978574,x=>x.previous.qualificationSha256='bad',x=>x.previous.mode='publish',x=>x.publicationAuthority=true]){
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
 const value={phase:'prefix',selectedHeight:978320,verifiedThrough:978000,replayHeight:null,physicalVerifiedFrames:16,physicalVerificationBytes:1000,decodedReadBytes:2000,elapsedMilliseconds:100,publicationAuthority:false};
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

// Only the filesystem boundary is synthetic; exercise the actual fixed reader
// without creating files, opening credentials or issuing RPC/database requests.
function rpcFixture(options,run){
 const name='/etc/proofofwork-api/bitcoin-rpc.env',body=Buffer.from('fixture-only-no-live-credentials'),calls={opens:0,closes:0,reads:0,parents:0};
 const base={dev:1n,ino:10n,mode:0o100640n,uid:0n,gid:0n,nlink:1n,size:BigInt(body.length),ctimeNs:20n,mtimeNs:21n};
 const file={...base,...options.file};let fstats=0;
 const stat=(value,kind,big)=>({...Object.fromEntries(Object.entries(value).map(([k,v])=>[k,big?v:Number(v)])),isFile:()=>kind==='file',isDirectory:()=>kind==='directory'});
 const mocks=[
  mock.method(fs,'lstatSync',(p,o={})=>{
   if(p===name)return stat({...file,...options.pathSwap},options.kind??'file',o.bigint);
   assert(['/etc/proofofwork-api','/etc','/'].includes(p));calls.parents++;
   const changed=options.parentSwap&&calls.parents>3?{ino:99n}:{};
   return stat({...base,ino:p.length===1?1n:BigInt(p.length),size:4096n,mode:0o40750n,gid:1000n,...options.parent,...changed},options.parentKind??'directory',o.bigint);
  }),
  mock.method(fs,'realpathSync',p=>options.parentSymlink?p+'/elsewhere':p),
  mock.method(fs,'openSync',(p,flags)=>{assert.equal(p,name);assert.equal(flags,fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW|fs.constants.O_NONBLOCK|fs.constants.O_NOATIME);calls.opens++;
   if(options.symlink)throw Object.assign(new Error('symbolic link refused'),{code:'ELOOP'});return 71;}),
  mock.method(fs,'fstatSync',(fd,o)=>{assert.equal(fd,71);assert.equal(o.bigint,true);fstats++;
   return stat({...file,...(fstats>1?options.fdSwap:{})},options.kind??'file',true);}),
  mock.method(fs,'readSync',(fd,buffer,offset,length,position)=>{
   assert.equal(fd,71);assert(length<=1024**2);calls.reads++;
   if(options.readError)throw Object.assign(new Error('fixture read refused'),{code:'EIO'});
   if(position>=body.length){if(options.grew){buffer[offset]=1;return 1;}return 0;}
   if(options.short)return 0;
   const count=Math.min(length,body.length-position,options.partial?3:Infinity);body.copy(buffer,offset,position,position+count);
   if(options.changed&&calls.reads>2)buffer[offset]^=1;return count;
  }),
  mock.method(fs,'closeSync',fd=>{assert.equal(fd,71);calls.closes++;})
 ];
 try{return run(calls,body,name);}finally{for(const m of mocks)m.mock.restore();}
}
test('fixed RPC reader accepts only protected root configuration and closes its single descriptor',()=>{
 for(const mode of [0o100600n,0o100640n])rpcFixture({file:{mode},partial:true},(calls,body)=>{
  assert.deepEqual(readRpcConfiguration(),body);assert.equal(calls.opens,1);assert.equal(calls.closes,1);assert(calls.reads>4);
 });
 assert.throws(()=>readRpcConfiguration('/caller/config'),/path is fixed/);
});
test('fixed RPC reader refuses unsafe metadata, parent/path races and bounded read changes',()=>{
 const cases=[...[0o100644n,0o100660n,0o104600n].map(mode=>({file:{mode}})),
  {file:{uid:1000n}},{file:{gid:1000n}},{file:{nlink:2n}},{file:{size:0n}},{file:{size:1048577n}},
  {kind:'directory'},{symlink:true},{parent:{uid:1000n}},{parent:{mode:0o40770n}},
  {parentKind:'file'},{parentSymlink:true},{parentSwap:true},{pathSwap:{ino:99n}},
  {pathSwap:{mode:0o100600n}},{fdSwap:{ctimeNs:99n}},{short:true},{grew:true},{changed:true},{readError:true}];
 for(const options of cases)rpcFixture(options,calls=>{
  let refusal;try{readRpcConfiguration();}catch(error){refusal=error;}
  assert(refusal,'unsafe configuration was admitted');
  assert.equal(calls.opens,options.parent||options.parentKind||options.parentSymlink?0:1);
  assert.equal(calls.closes,calls.opens-(options.symlink?1:0));
  assert.equal(String(refusal).includes('fixture-only-no-live-credentials'),false);
 });
});
test('RPC mode exception does not relax private receipt custody',()=>{
 rpcFixture({},(calls,body,name)=>{
  assert.throws(()=>protectedBytes(name,sha256(body),1024**2,true),/native file custody differs/);
  assert.equal(calls.reads,0);assert.equal(calls.opens,1);assert.equal(calls.closes,1);
 });
});


test('authenticated retained engine frames and bounded transport causes survive without secrets',()=>{
 const root='/var/lib/proofofwork/amo-standby/native-replay-eb1c7b45-20261129';
 const manifest={sourceCommit:source.sourceCommit,sourceTree:source.sourceTree,baselineRoot:root+'/retained-baseline',candidateRoot:root+'/composed-candidate',
  files:{'server/work-amo-v5-raw.mjs':{activeLoaded:true,active:h(30),composedLoaded:true,composed:h(31)},'server/unloaded.mjs':{activeLoaded:false,active:h(32)}}};
 const bytes=canonical(manifest),binding={...source,sourceManifestSha256:sha256(bytes)};
 const cause=Object.assign(new Error('password=hidden'),{code:'UND_ERR_SOCKET'}),error=new TypeError('secret SQL',{cause});
 cause.stack='Error: hidden\n    at socket (node:internal/deps/undici/undici:1:2)';
 error.stack='TypeError: hidden\n    at imported ('+manifest.baselineRoot+'/server/work-amo-v5-raw.mjs:101:2)\n    at imported ('+manifest.candidateRoot+'/server/work-amo-v5-raw.mjs:102:3)\n    at foreign ('+manifest.baselineRoot+'/server/unloaded.mjs:2:3)';
 bindFailureDiagnostics(error,bytes,binding,{operation:'suffix-baseline',height:978205});
 error.stack+='\n    at foreign (/foreign'+manifest.baselineRoot+'/server/work-amo-v5-raw.mjs:4:5)';
 const d=refusalDiagnostic(error);assert.deepEqual(d.operation,{operation:'suffix-baseline',height:978205});
 assert.deepEqual(d.locations,[{sourceRole:'baseline',file:'server/work-amo-v5-raw.mjs',line:101,column:2},{sourceRole:'candidate',file:'server/work-amo-v5-raw.mjs',line:102,column:3}]);
 assert.deepEqual(d.causes,[{errorName:'Error',errorCode:'UND_ERR_SOCKET'}]);
 for(const word of ['password','hidden','secret','SQL',root,'unloaded'])assert(!JSON.stringify(d).includes(word));
 for(const change of [x=>x.sourceManifestSha256=h(99),x=>x.sourceCommit='a'.repeat(40)]){const bad={...binding};change(bad);assert.throws(()=>bindFailureDiagnostics(error,bytes,bad));}
 cause.cause=cause;assert.equal(refusalDiagnostic(error).causes.length,1);
 cause.code='secret';assert.equal(refusalDiagnostic(error).causes[0].errorCode,null);
 const value={phase:'suffix-replay',selectedHeight:978220,verifiedThrough:978204,replayHeight:978205,physicalVerifiedFrames:976,physicalVerificationBytes:1000,decodedReadBytes:2000,elapsedMilliseconds:100,publicationAuthority:false};
 const out=progressMessage(value,{bindingSha256:h(1),planSha256:h(2),invocationId:id(1)});
 assert.equal(out.verifiedThrough,978204);assert.equal(out.replayHeight,978205);
 assert.throws(()=>progressMessage({...value,replayHeight:978221},{bindingSha256:h(1),planSha256:h(2),invocationId:id(1)}));
});
