/** Current fixed-stop private preparation and authenticated readback. No qualification, writer or physical-admission authority. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {hostname} from 'node:os';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {isDeepStrictEqual as equal,parseEnv} from 'node:util';
import {fileURLToPath,pathToFileURL} from 'node:url';
export const NODE='/opt/node-v24.18.0-linux-x64/bin/node';
export const NODE_SHA='41a74efb34cbde5c7632cdac0cf8bd1a14d0b8d73dc1e82755014d9a9ce70f5c';
export const HISTORICAL_ROOT='/var/lib/proofofwork/amo-standby/native-replay-e60f04e4-20261129';
export const HISTORICAL_ENTRY=HISTORICAL_ROOT+'/private-moving-replay-split-e60-v2/replay-split.e60.mjs';
const SOURCE_KEYS=['sourceCommit','sourceTree','baselineCommit','sourceManifestSha256','dependencySha256','baselineSourceSha256','candidateSourceSha256'];
const SUCCESS='7ad2d189f7e94e70a38c781354912448',FAILURE='d9b373ed55a64feb8242e02dbe79a49c';
const RELATIVE='deploy/amo-expanded-liquidity-replay/held-successor/native-provider/replay.mjs';
const ENV={PATH:'/usr/bin:/bin',LC_ALL:'C',TZ:'UTC'};
export const sha=b=>createHash('sha256').update(b).digest('hex');
export const pin=x=>typeof x==='string'&&/^[0-9a-f]{64}$/u.test(x);
const invocation=x=>typeof x==='string'&&/^[0-9a-f]{32}$/u.test(x)&&!/^0+$/u.test(x);
const keys=(o,list)=>o&&typeof o==='object'&&!Array.isArray(o)&&equal(Object.keys(o).sort(),[...list].sort());
const keyOrder=(a,b)=>{const x=Array.from(a,c=>c.codePointAt(0)),y=Array.from(b,c=>c.codePointAt(0));for(let i=0;i<Math.min(x.length,y.length);++i)if(x[i]!==y[i])return x[i]-y[i];return x.length-y.length;};
export const canonical=x=>Buffer.from(JSON.stringify(x,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort(keyOrder).map(k=>[k,v[k]])):v).replace(/[\u007f-\uffff]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'))+'\n');
function decode(raw){const value=JSON.parse(raw);assert(raw.equals(canonical(value)),'noncanonical or duplicate control fields');return value;}
// Diagnostic records contain only fixed scalar counters and source locations.
// Error messages, SQL, configuration and arbitrary error fields never enter them.
export function progressMessage(value,{bindingSha256,planSha256,invocationId}){
 const fields=['phase','selectedHeight','verifiedThrough','replayHeight','physicalVerifiedFrames','physicalVerificationBytes','decodedReadBytes','elapsedMilliseconds','publicationAuthority'];
 assert(keys(value,fields)&&value.publicationAuthority===false&&pin(bindingSha256)&&pin(planSha256)&&invocation(invocationId));
 assert(['replay','prefix','prefix-start','prefix-complete','window','window-start','window-complete','generation-capture','complete','prefix-recovery-start','prefix-recovery','prefix-recovery-complete','suffix-replay-start','suffix-replay'].includes(value.phase));
 for(const name of fields.filter(n=>!['phase','publicationAuthority','replayHeight'].includes(n)))assert(Number.isSafeInteger(value[name])&&value[name]>=0);
 assert(value.replayHeight===null||Number.isSafeInteger(value.replayHeight)&&value.replayHeight>=977229&&value.replayHeight<=value.selectedHeight);
 assert(value.selectedHeight>977229&&value.selectedHeight<=979277&&value.verifiedThrough>=977229&&value.verifiedThrough<=value.selectedHeight&&value.elapsedMilliseconds<=21600000);
 return {phase:'amo-current-native-preparation-progress',progressPhase:value.phase,selectedHeight:value.selectedHeight,verifiedThrough:value.verifiedThrough,replayHeight:value.replayHeight,
  physicalVerifiedFrames:value.physicalVerifiedFrames,physicalVerificationBytes:value.physicalVerificationBytes,decodedReadBytes:value.decodedReadBytes,
  elapsedMilliseconds:value.elapsedMilliseconds,bindingSha256,planSha256,invocationId,publicationAuthority:false};
}
const failureSources=new WeakMap();
const safeCode=code=>typeof code==='string'&&/^(?:E(?:PIPE|IO|ACCES|PERM|NOENT|EXIST|INVAL|CONNRESET|CONNREFUSED|TIMEDOUT|CHILD|AGAIN|NOTFOUND)|ERR_[A-Z_]{1,48}|UND_ERR_(?:SOCKET|CONNECT_TIMEOUT|HEADERS_TIMEOUT|BODY_TIMEOUT|ABORTED|CLOSED|DESTROYED)|[0-9A-Z]{5})$/u.test(code)?code:null;
const safeName=e=>['Error','AssertionError','TypeError','RangeError','SyntaxError','AbortError','TimeoutError','ReferenceError'].includes(e?.name)?e.name:'Error';
const operationName=/^(?:prefix-(?:canonical|native-read|parent-read|raw-read|raw-verify|payload|projection|closing|boundary|terminal)|replay-seal|suffix-(?:canonical|native-read|native-seal|parent-read|raw-read|raw-verify|baseline|declaration|candidate|materialization|relations|projection|native-digest|row|window|boundary))$/u;
// Operational callers pass only the manifest whose bytes and loaded source closure
// open() already authenticated. Keep absolute roots private, never in journals.
export function bindFailureDiagnostics(error,manifestBytes,binding,operation=null){
 assert(error&&typeof error==='object'&&Buffer.isBuffer(manifestBytes)&&manifestBytes.length<=2*1024**2&&sha(manifestBytes)===binding.sourceManifestSha256);
 const m=JSON.parse(manifestBytes);assert(m.sourceCommit===binding.sourceCommit&&m.sourceTree===binding.sourceTree);
 const roots=[['baseline',m.baselineRoot,'activeLoaded','active'],['candidate',m.candidateRoot,'composedLoaded','composed']].map(([role,root,loaded,pinKey])=>{
  assert(typeof root==='string'&&path.isAbsolute(root)&&path.normalize(root)===root&&root!=='/');
  const members=new Set(Object.entries(m.files).filter(([name,v])=>v[loaded]===true&&pin(v[pinKey])&&/^[a-zA-Z0-9_./-]+$/u.test(name)&&!name.startsWith('/')&&!name.split('/').includes('..')).map(([name])=>name));
  assert(members.size>0);return {role,root:root+'/',members};
 });
 assert(roots[0].root!==roots[1].root);
 assert(operation===null||keys(operation,['operation','height'])&&operationName.test(operation.operation)&&Number.isSafeInteger(operation.height)&&operation.height>=977229&&operation.height<=979277);
 failureSources.set(error,{roots,operation:operation&&{...operation}});
}
export function refusalDiagnostic(error,phase='amo-current-native-refused'){
 assert(['amo-current-native-refused','amo-current-native-cleanup-refused'].includes(phase));
 const source=error&&typeof error==='object'?failureSources.get(error):undefined;
 const root=fileURLToPath(new URL('../../../../',import.meta.url)),locations=[],causes=[],seen=new Set([error]);
 let current=error;
 for(let depth=0;depth<3;depth++){
  if(depth)causes.push({errorName:safeName(current),errorCode:safeCode(current?.code)});
  for(const line of String(current?.stack??'').slice(0,32768).split('\n').slice(1,33)){
   if(!/^\s+at /u.test(line)||locations.length>=8)continue;
   for(const entry of [{root,role:null},...(source?.roots??[])]){
    const start=line.indexOf(entry.root);if(start<0||!/[ (](?:file:\/\/)?$/u.test(line.slice(0,start)))continue;
    const match=/^([a-zA-Z0-9_./-]+):([1-9][0-9]{0,6}):([1-9][0-9]{0,6})(?:\)|$)/u.exec(line.slice(start+entry.root.length));
    if(!match||match[1].split('/').includes('..')||(entry.role?!entry.members.has(match[1]):!match[1].startsWith('deploy/')&&!match[1].startsWith('server/')))continue;
    const item={...(entry.role?{sourceRole:entry.role}:{}),file:match[1],line:Number(match[2]),column:Number(match[3])};
    if(!locations.some(value=>equal(value,item)))locations.push(item);break;
   }
  }
  const next=current&&typeof current==='object'?Object.getOwnPropertyDescriptor(current,'cause')?.value:undefined;
  if(!next||typeof next!=='object'||seen.has(next))break;seen.add(next);current=next;
 }
 return {phase,errorName:safeName(error),errorCode:safeCode(error?.code),causes,operation:source?.operation??null,locations,publicationAuthority:false};
}
function retainFailure(error,c){
 try{bindFailureDiagnostics(error,c.manifestBytes,c.binding.sourceBinding,c.native.replayFailureContext(error));}catch{/* Diagnostics cannot replace the original refusal. */}
}
const reportRefusal=value=>process.stderr.write(canonical(value));
export async function closeOwnedSessions(sessions,originalFailed,report=reportRefusal){
 try{await sessions.close();}catch(error){if(!originalFailed)throw error;try{report(refusalDiagnostic(error,'amo-current-native-cleanup-refused'));}catch{}}
}

export function validateBinding(b){
 assert(keys(b,['format','sourceBinding','releaseId','nativeRoot','bootId','entrySha256','prefix','publicationAuthority'])&&
  b.format==='pow-amo-current-native-provider-v1'&&b.publicationAuthority===false,'wrong current provider binding');
 const s=b.sourceBinding;
 assert(keys(s,SOURCE_KEYS)&&SOURCE_KEYS.every(k=>typeof s[k]==='string'&&new RegExp('^[a-f0-9]{'+(k.endsWith('Commit')||k==='sourceTree'?40:64)+'}$','u').test(s[k]))&&
  s.baselineCommit==='2084747c3f8c2a9928b0698254641b312edf1d1d'&&s.baselineSourceSha256!==s.candidateSourceSha256,'exact current seven-field source required');
 assert(new RegExp('^'+s.sourceCommit.slice(0,12)+'-[0-9]{8}T[0-9]{6}Z$','u').test(b.releaseId)&&
  b.nativeRoot==='/var/lib/proofofwork/amo-standby/native-replay-'+s.sourceCommit.slice(0,8)+'-'+b.releaseId.split('-')[1].slice(0,8)&&
  invocation(b.bootId)&&pin(b.entrySha256),'current runtime scope differs');
 const p=b.prefix;
 assert(keys(p,['entrySha256','authoritySha256','invocationId','planSha256','resultSha256','qualificationSha256'])&&invocation(p.invocationId)&&
  p.entrySha256==='e98d341b20aad2e1a3ec7012b3548fe866201edbb1c9913d4ebc5fce972f96f4'&&
  p.authoritySha256==='72aa1d2e274504f315a5aa60695b90ec0c642e3f9d101597581c81a3d3760193'&&
  Object.entries(p).every(([k,v])=>k==='invocationId'||pin(v)),'exact retained prefix invocation and independent pins required');
 return b;
}
export const FULL_ORIGIN_PLAN='pow-amo-current-full-origin-plan-v1';
export function validatePlan(p,b,bindingSha,policy){
 validateBinding(b);
 assert(keys(p,['format','bindingSha256','tip','publicationAuthority'])&&['pow-amo-current-replay-plan-v1',FULL_ORIGIN_PLAN].includes(p.format)&&
  pin(bindingSha)&&p.bindingSha256===bindingSha&&p.publicationAuthority===false&&keys(p.tip,['height','hash'])&&pin(p.tip.hash)&&
  Number.isSafeInteger(p.tip.height)&&p.tip.height>policy.anchorHeight&&p.tip.height<=policy.anchorHeight+policy.maxReplayBlocks,'wrong bounded full replay plan');
 return p;
}
// This route is selected only by the separately pinned plan. Never retry a
// refused historical prefix as a fresh origin or accept caller-supplied caches.
export async function prepareInitialNative(plan,options,native,nativePrefixReader){
 assert(['pow-amo-current-replay-plan-v1',FULL_ORIGIN_PLAN].includes(plan.format),'initial preparation plan differs');
 assert(['prefix','readPrefixReadback','nativePrefixReader','nativePreparationReader','prefixReceipt','nativePreparationPrefix','verifyNativePreparation']
  .every(k=>!Object.hasOwn(options,k)),'initial preparation cannot receive a caller prefix');
 assert(typeof nativePrefixReader==='function','authenticated historical reader required');
 return native.prepareHistoricalNativeReplay(plan.format===FULL_ORIGIN_PLAN?options:{...options,nativePrefixReader});
}
export function validateContinuationPlan(p,b,bindingSha,policy){
 validateBinding(b);
 assert(keys(p,['format','bindingSha256','tip','previous','publicationAuthority'])&&p.format==='pow-amo-current-private-continuation-plan-v1'&&
  p.bindingSha256===bindingSha&&pin(bindingSha)&&p.publicationAuthority===false&&keys(p.tip,['height','hash'])&&pin(p.tip.hash)&&
  Number.isSafeInteger(p.tip.height)&&p.tip.height>policy.anchorHeight&&p.tip.height<=policy.anchorHeight+policy.maxReplayBlocks&&
  keys(p.previous,['invocationId','planSha256','resultSha256','qualificationSha256'])&&invocation(p.previous.invocationId)&&
  ['planSha256','resultSha256','qualificationSha256'].every(k=>pin(p.previous[k])),'exact distinct bounded private continuation plan required');return p;
}
const stable=s=>[s.dev,s.ino,s.mode,s.uid,s.gid,s.nlink,s.size,s.ctimeNs,s.mtimeNs];
function parents(name){for(let p=path.dirname(name);;p=path.dirname(p)){const s=fs.lstatSync(p);assert(s.isDirectory()&&s.uid===0&&!(s.mode&0o022)&&fs.realpathSync(p)===p,'unprotected native source parent');if(p==='/')break;}}
export function protectedBytes(name,expected,max,privateFile=false){
 assert(path.isAbsolute(name)&&path.normalize(name)===name&&pin(expected),'exact absolute path and independent digest required');parents(name);
 const fd=fs.openSync(name,fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW|fs.constants.O_NONBLOCK|fs.constants.O_NOATIME);
 try{const before=fs.fstatSync(fd,{bigint:true});
  assert(before.isFile()&&before.uid===0n&&before.nlink===1n&&!(before.mode&0o022n)&&before.size>0n&&before.size<=BigInt(max)&&
   (!privateFile||(before.gid===0n&&(before.mode&0o7777n)===0o600n)),'native file custody differs');
  const raw=fs.readFileSync(fd);assert(sha(raw)===expected&&raw.length===Number(before.size)&&equal(stable(before),stable(fs.fstatSync(fd,{bigint:true})))&&
   equal(stable(before),stable(fs.lstatSync(name,{bigint:true}))),'native file bytes or identity changed');return raw;
 }finally{fs.closeSync(fd);}
}
function readUnpinnedControl(name,max){parents(name);const s=fs.lstatSync(name);assert(s.isFile()&&s.uid===0&&s.gid===0&&s.nlink===1&&(s.mode&0o7777)===0o600&&s.size>0&&s.size<=max,'unprotected control');
 const raw=fs.readFileSync(name);return protectedBytes(name,sha(raw),max,true);}
// The deployed RPC configuration has its own fixed custody contract. It is not
// a private receipt or caller-selected control, and never emits its bytes/pin.
export function readRpcConfiguration(){
 assert(arguments.length===0,'RPC configuration path is fixed');
 const name='/etc/proofofwork-api/bitcoin-rpc.env',max=1024**2;
 const parentState=()=>{const out=[];for(let p=path.dirname(name);;p=path.dirname(p)){
  const s=fs.lstatSync(p,{bigint:true});
  assert(s.isDirectory()&&s.uid===0n&&!(s.mode&0o022n)&&fs.realpathSync(p)===p,'unprotected RPC configuration parent');
  out.push([p,stable(s)]);if(p==='/')return out;
 }};
 const beforeParents=parentState();
 const fd=fs.openSync(name,fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW|fs.constants.O_NONBLOCK|fs.constants.O_NOATIME);
 try{
  const before=fs.fstatSync(fd,{bigint:true}),mode=before.mode&0o7777n;
  assert(before.isFile()&&before.uid===0n&&before.gid===0n&&before.nlink===1n&&
   (mode===0o600n||mode===0o640n)&&before.size>0n&&before.size<=BigInt(max),'RPC configuration custody differs');
  const read=()=>{const raw=Buffer.alloc(Number(before.size)),extra=Buffer.alloc(1);let offset=0;
   while(offset<raw.length){const count=fs.readSync(fd,raw,offset,raw.length-offset,offset);assert(count>0,'RPC configuration read was short');offset+=count;}
   assert(fs.readSync(fd,extra,0,1,raw.length)===0,'RPC configuration grew during read');return raw;
  };
  const raw=read();assert(raw.equals(read()),'RPC configuration bytes changed');
  assert(equal(stable(before),stable(fs.fstatSync(fd,{bigint:true})))&&
   equal(stable(before),stable(fs.lstatSync(name,{bigint:true})))&&equal(beforeParents,parentState()),'RPC configuration identity changed');
  return raw;
 }finally{fs.closeSync(fd);}
}
function directory(name){parents(name+'/member');const s=fs.lstatSync(name);assert(s.uid===0&&s.gid===0&&(s.mode&0o7777)===0o700,'private native directory required');}
function command(bin,args,max=1024**2){return execFileSync(bin,args,{encoding:'utf8',timeout:45000,maxBuffer:max,env:ENV,cwd:'/',stdio:['ignore','pipe','pipe']});}
function oneJournal(terms){const rows=command('/usr/bin/journalctl',['--quiet','--no-pager','--all','-o','json','-n','2','_UID=0',...terms],256*1024).trim().split('\n').map(x=>JSON.parse(x));assert.equal(rows.length,1,'ambiguous native terminal');return rows[0];}
export function checkTerminals(app,manager,{bootId,invocationId,unit,argv,message,start}){
 const sane=r=>r?._UID==='0'&&r._BOOT_ID===bootId&&invocation(bootId)&&typeof r.__CURSOR==='string'&&r.__CURSOR.length>0&&r.__CURSOR.length<=1024&&/^[1-9][0-9]{0,15}$/u.test(r.__MONOTONIC_TIMESTAMP)&&Number.isSafeInteger(Number(r.__MONOTONIC_TIMESTAMP));
 const startMessage={phase:message.phase==='amo-current-preparation-timing-complete'?'amo-current-preparation-timing-start':'amo-current-native-preparation-start',bindingSha256:message.bindingSha256,planSha256:message.planSha256,invocationId,qualified:false,publicationAuthority:false};
 assert(sane(start)&&start._PID===app._PID&&start._SYSTEMD_UNIT===unit&&start._SYSTEMD_INVOCATION_ID===invocationId&&start._EXE===NODE&&
  start._CMDLINE===argv.join(' ')&&start._TRANSPORT==='stdout'&&equal(JSON.parse(start.MESSAGE),startMessage)&&
  start.__CURSOR!==app.__CURSOR&&start.__CURSOR!==manager.__CURSOR&&Number(start.__MONOTONIC_TIMESTAMP)<Number(app.__MONOTONIC_TIMESTAMP),'native preparation start evidence differs');
 assert(sane(app)&&sane(manager)&&app.__CURSOR!==manager.__CURSOR&&app._PID!=='1'&&/^[1-9][0-9]*$/u.test(app._PID)&&app._SYSTEMD_UNIT===unit&&
  app._SYSTEMD_INVOCATION_ID===invocationId&&app._EXE===NODE&&app._CMDLINE===argv.join(' ')&&app._TRANSPORT==='stdout'&&equal(JSON.parse(app.MESSAGE),message)&&
  manager._PID==='1'&&manager.UNIT===unit&&manager.INVOCATION_ID===invocationId&&manager.MESSAGE_ID===SUCCESS&&manager.MESSAGE===unit+': Deactivated successfully.'&&
  (!Object.hasOwn(manager,'UNIT_RESULT')||manager.UNIT_RESULT==='success')&&Number(app.__MONOTONIC_TIMESTAMP)<Number(manager.__MONOTONIC_TIMESTAMP),
 'native terminal executable, argv, source invocation, success or ordering differs');
 return {bootId,invocationId,firstMonotonicUs:Number(start.__MONOTONIC_TIMESTAMP),terminalMonotonicUs:Number(manager.__MONOTONIC_TIMESTAMP),
  applicationSha256:sha(canonical([start,app])),managerSha256:sha(canonical(manager))};
}
function terminalRows(unit,inv,boot,needle){const terms=['_BOOT_ID='+boot];return {
 app:oneJournal([...terms,'_SYSTEMD_UNIT='+unit,'_SYSTEMD_INVOCATION_ID='+inv,'--grep='+needle]),
 manager:oneJournal([...terms,'_PID=1','UNIT='+unit,'INVOCATION_ID='+inv,'MESSAGE_ID='+SUCCESS,'MESSAGE_ID='+FAILURE])};}
export function preparationResult(preparation,{binding:b,bindingSha,plan,planSha,invocationId,qualificationSha256}){
 assert(preparation?.format==='work-amo-private-native-preparation-v2'&&preparation.qualified===false&&preparation.publicationAuthority===false&&
  preparation.calibrationOnly===true&&!Object.hasOwn(preparation,'blocks')&&!Object.hasOwn(preparation,'tip')&&
  equal(preparation.sourceBinding,b.sourceBinding)&&equal(preparation.selected,plan.tip)&&Array.isArray(preparation.nativeRows)&&
  invocation(invocationId)&&pin(qualificationSha256),'current private preparation scope differs');
 if(plan.format===FULL_ORIGIN_PLAN)assert(preparation.prefix===null&&Array.isArray(preparation.counters)&&preparation.counters.length===4&&
  preparation.counters.every(n=>Number.isSafeInteger(n)&&n>=0)&&equal(preparation.suffix,preparation.counters),'fresh origin result contains inherited prefix or partial counters');
 else if(plan.format==='pow-amo-current-replay-plan-v1')assert(preparation.prefix?.qualificationSha256===b.prefix.qualificationSha256&&
  preparation.prefix.tip.height<preparation.selected.height,'historical result lacks its authenticated qualification origin');
 else assert(plan.format==='pow-amo-current-private-continuation-plan-v1','unknown preparation result plan');
 if(plan.format==='pow-amo-current-private-continuation-plan-v1')assert(preparation.prefix?.kind==='private-native-generation'&&
  preparation.prefix.preparationSha256===plan.previous.qualificationSha256&&preparation.prefix.resultSha256===plan.previous.resultSha256&&
  preparation.prefix.tip.height<preparation.selected.height&&preparation.selected.height-preparation.prefix.tip.height<=16&&invocationId!==plan.previous.invocationId,
  'continuation result lacks its authentic distinct private origin');
 return {format:'pow-amo-current-native-preparation-result-v1',bindingSha256:bindingSha,planSha256:planSha,invocationId,qualificationSha256,
  sourceBinding:preparation.sourceBinding,releaseId:b.releaseId,tip:preparation.selected,frames:preparation.nativeRows.length,
  databaseIdentity:preparation.databaseIdentity,qualified:false,calibrationOnly:true,publicationAuthority:false};
}
export function terminalMessage(result,resultSha){return {phase:'amo-current-native-preparation-complete',qualified:false,calibrationOnly:true,
 tip:result.tip,blocks:result.frames,receiptSha256:result.qualificationSha256,resultSha256:resultSha,bindingSha256:result.bindingSha256,
 planSha256:result.planSha256,invocationId:result.invocationId,publicationAuthority:false};}

function state(b){return {root:b.nativeRoot+'/private-current-provider-v1',stage:'/opt/proofofwork-api-stage-'+b.releaseId,
 manifest:b.nativeRoot+'/review-pending-source-manifest.json',unit:'proofofwork-amo-native-preparation-'+b.sourceBinding.sourceCommit.slice(0,8)+'.service'};}
function boot(){return fs.readFileSync('/proc/sys/kernel/random/boot_id','utf8').trim().replaceAll('-','');}
async function open(bindingPath,bindingSha,completedOnly=false){
 const raw=protectedBytes(bindingPath,bindingSha,65536,true),binding=validateBinding(decode(raw)),s=state(binding);
 assert(bindingPath===s.root+'/binding.json'&&process.getuid()===0&&process.getgid()===0&&hostname().split('.')[0]==='pow-bitcoin-01'&&
  process.execPath===NODE&&fs.realpathSync('/proc/self/exe')===NODE&&process.execArgv.length===0&&
  !Object.entries(process.env).some(([k,v])=>/^(?:NODE_OPTIONS|NODE_PATH|GIT_.*|LD_.*)$/u.test(k)&&v)&&boot()===binding.bootId,'native provider host, boot or executable differs');
 assert(fileURLToPath(import.meta.url)===s.stage+'/'+RELATIVE&&fs.realpathSync(process.argv[1])===s.stage+'/'+RELATIVE,'current staged entry required');
 protectedBytes(NODE,NODE_SHA,256*1024**2);protectedBytes(s.stage+'/'+RELATIVE,binding.entrySha256,256*1024);
 const manifestBytes=protectedBytes(s.manifest,binding.sourceBinding.sourceManifestSha256,2*1024**2,true),manifest=JSON.parse(manifestBytes);
 assert(manifest.sourceCommit===binding.sourceBinding.sourceCommit&&manifest.sourceTree===binding.sourceBinding.sourceTree&&manifest.verifier?.[RELATIVE]===binding.entrySha256,'provider absent from exact committed source closure');
 for(const [name,digest]of Object.entries(manifest.verifier)){assert(/^[a-zA-Z0-9_./-]+$/u.test(name)&&!name.startsWith('/')&&!name.split('/').includes('..')&&pin(digest));protectedBytes(s.stage+'/'+name,digest,4*1024**2);}
 const pf=await import(pathToFileURL(s.stage+'/deploy/amo-expanded-liquidity-replay/preflight.mjs'));
 const pub=await import(pathToFileURL(s.stage+'/deploy/amo-expanded-liquidity-replay/publish.mjs'));
 const {AMO_REPLAY_POLICY:policy}=await import(pathToFileURL(s.stage+'/deploy/amo-expanded-liquidity-replay/limits.mjs'));
 const native=await import(pathToFileURL(s.stage+'/deploy/amo-expanded-liquidity-replay/native-preparation.mjs'));
 let sources;
 if(completedOnly){
  const readBinding=()=>{
   let active=false;try{active=pf.verifySourceBinding(s.manifest,binding.sourceBinding.sourceManifestSha256,binding.sourceBinding,'active');}catch{}
   assert(active||pf.verifySourceBinding(s.manifest,binding.sourceBinding.sourceManifestSha256,binding.sourceBinding,'composed'),'completed source is neither exact original nor composed runtime');
   return binding.sourceBinding;
  };
  sources={binding:readBinding(),readBinding};
 }else sources=await pf.openSources(s.manifest,binding.sourceBinding.sourceManifestSha256);
 assert(equal(sources.binding,binding.sourceBinding),'actual source closure differs from native binding');
 const check=()=>{assert.equal(boot(),binding.bootId);protectedBytes(bindingPath,bindingSha,65536,true);assert(equal(sources.readBinding(),binding.sourceBinding));};
 check();return {binding,bindingSha,s,manifestBytes,pf,pub,native,policy,sources,check,bindingPath};
}
async function prefix(context){
 const {binding:b,pub,pf,manifestBytes}=context,p=b.prefix;
 protectedBytes(HISTORICAL_ENTRY,p.entrySha256,1024**2,true);
 const report=JSON.parse(command(NODE,[HISTORICAL_ENTRY,'readback',p.authoritySha256,p.invocationId,p.planSha256,p.resultSha256],2*1024**2));
 const r=report.result;
 assert(report.format==='pow-amo-private-split-terminal-readback-v2'&&report.publicationAuthority===false&&report.receiptSha256===p.resultSha256&&
  r?.invocationId===p.invocationId&&r.planSha256===p.planSha256&&r.qualificationSha256===p.qualificationSha256&&r.authoritySha256===p.authoritySha256&&
  r.sourceBinding?.sourceCommit==='e60f04e4980de402e0b234e15716c01554ae3ec4'&&r.releaseId==='e60f04e4980d-20261129T232248Z','retained replay readback differs');
 const prefixBytes=protectedBytes(HISTORICAL_ROOT+'/e60-replay-split-state/runs/'+p.invocationId+'/qualification.bin',p.qualificationSha256,128*1024**2,true);
 const q=pub.readQualification(prefixBytes,p.qualificationSha256);
 assert(equal(q.tip,r.tip)&&equal(q.sourceBinding,r.sourceBinding)&&equal(q.databaseIdentity,r.databaseIdentity)&&q.blocks.length===r.frames,'retained prefix bytes differ');
 const priorManifestBytes=protectedBytes(HISTORICAL_ROOT+'/review-pending-source-manifest.json',q.sourceBinding.sourceManifestSha256,2*1024**2,true);
 const app=oneJournal(['_BOOT_ID='+report.replayTerminal.bootId,'_SYSTEMD_UNIT=proofofwork-amo-private-replay-split-e60.service','_SYSTEMD_INVOCATION_ID='+p.invocationId,'--grep=e60-private-split-complete']);
 assert.equal(sha(canonical(app)),report.replayTerminal.applicationSha256,'retained application evidence differs');
 const historicalSuccess=JSON.parse(app.MESSAGE);
 const verifyPrefixSource=async(receipt,currentBinding)=>{
  assert(equal(receipt.sourceBinding,q.sourceBinding)&&equal(currentBinding,b.sourceBinding));
  return pf.verifyContinuedQualificationSource({priorVerifierRoot:'/opt/proofofwork-api-stage-e60f04e4980d-20261129T232248Z',reopenDependencies:true,
   priorBinding:q.sourceBinding,currentBinding,priorManifestBytes,currentManifestBytes:manifestBytes,qualificationSha256:p.qualificationSha256,
   historicalSuccess,observedInvocation:app._SYSTEMD_INVOCATION_ID,expectedInvocation:p.invocationId});
 };
 await verifyPrefixSource(q,b.sourceBinding);context.check();return {prefixBytes,prefixSha256:p.qualificationSha256,verifyPrefixSource};
}
function readPlan(c,key){assert(pin(key));const p=decode(protectedBytes(c.s.root+'/requests/'+key+'.json',key,65536,true));return (p.format==='pow-amo-current-private-continuation-plan-v1'?validateContinuationPlan:validatePlan)(p,c.binding,c.bindingSha,c.policy);}
function save(name,bytes){directory(path.dirname(name));const fd=fs.openSync(name,fs.constants.O_WRONLY|fs.constants.O_CREAT|fs.constants.O_EXCL|fs.constants.O_NOFOLLOW,0o600);
 try{fs.writeFileSync(fd,bytes);fs.fsyncSync(fd);}finally{fs.closeSync(fd);}const d=fs.openSync(path.dirname(name),fs.constants.O_RDONLY|fs.constants.O_DIRECTORY);try{fs.fsyncSync(d);}finally{fs.closeSync(d);}
 protectedBytes(name,sha(bytes),bytes.length,true);return sha(bytes);}
async function prepare(c,planSha){return produce(c,planSha,false);}
async function continuePreparation(c,planSha){return produce(c,planSha,true);}
async function produce(c,planSha,continuation){
 const plan=readPlan(c,planSha),inv=process.env.INVOCATION_ID;assert(invocation(inv),'native systemd invocation required');
 assert(continuation===(plan.format==='pow-amo-current-private-continuation-plan-v1'),'separate private preparation action required');
 assert(command('/usr/bin/systemctl',['show',c.s.unit,'--value','-p','InvocationID'],4096).trim()===inv,'native unit invocation differs');
 process.stdout.write(canonical({phase:'amo-current-native-preparation-start',bindingSha256:c.bindingSha,planSha256:planSha,invocationId:inv,qualified:false,publicationAuthority:false}));
 const {openQualificationSessions}=await import(pathToFileURL(c.s.stage+'/deploy/amo-expanded-liquidity-replay/held-successor/native-provider/sessions.mjs'));
 const configuration=readRpcConfiguration(),rpc=c.pf.coreRpc(parseEnv(configuration.toString()));
 const sessions=await openQualificationSessions();let preparation,failed=false;
 try{
  const options={...sessions,rpc,sources:c.sources,selected:plan.tip,
   onProgress:value=>process.stdout.write(canonical(progressMessage(value,{bindingSha256:c.bindingSha,planSha256:planSha,invocationId:inv}))),
   preparationSource:{sha256:c.binding.sourceBinding.sourceManifestSha256,verify:()=>{c.check();return c.binding.sourceBinding.sourceManifestSha256;}}};
  if(continuation){
   const previous=plan.previous;assert(previous.invocationId!==inv,'private continuation cannot consume its own running invocation');
   async function prior(){
    const run=await readback(c,previous.invocationId,previous.planSha256,previous.resultSha256);
    assert(run.result.qualificationSha256===previous.qualificationSha256&&run.preparation.format==='work-amo-private-native-preparation-v2'&&
     equal(run.preparation.sourceBinding,c.binding.sourceBinding)&&run.preparation.selected.height<plan.tip.height&&plan.tip.height-run.preparation.selected.height<=c.policy.maxContinuationBlocks,
     'actual completed prior generation does not bound continuation');return run;
   }
   options.nativePreparationReader=async()=>{
    const run=await prior(),preparationBytes=protectedBytes(c.s.root+'/runs/'+previous.invocationId+'/preparation.bin',previous.qualificationSha256,c.policy.maxQualificationBytes,true);
    return {preparationBytes,preparationSha256:previous.qualificationSha256,resultSha256:previous.resultSha256,
     async verify(p,binding){const current=await prior();return equal(binding,c.binding.sourceBinding)&&equal(p.sourceBinding,binding)&&
      equal(current.result,run.result)&&equal(current.replayTerminal,run.replayTerminal)&&equal(p.selected,current.preparation.selected);}};
   };
   preparation=await c.native.continueHistoricalNativeReplay(options);
  }else preparation=await prepareInitialNative(plan,options,c.native,()=>prefix(c));
 }
 catch(error){failed=true;retainFailure(error,c);throw error;}finally{await closeOwnedSessions(sessions,failed);}
 c.check();const output=c.s.root+'/runs/'+inv;directory(c.s.root+'/runs');fs.mkdirSync(output,{mode:0o700});
 const qualificationSha256=save(output+'/preparation.bin',c.native.encodeNativePreparation(preparation));
 const receipt=preparationResult(preparation,{binding:c.binding,bindingSha:c.bindingSha,plan,planSha,invocationId:inv,qualificationSha256});
 const receiptSha=save(output+'/result.json',canonical(receipt));c.check();return terminalMessage(receipt,receiptSha);
}

async function readback(c,inv,planSha,resultSha){
 assert(invocation(inv)&&pin(planSha)&&pin(resultSha));const plan=readPlan(c,planSha),root=c.s.root+'/runs/'+inv;directory(root);
 assert(equal(fs.readdirSync(root).sort(),['preparation.bin','result.json']),'unsealed replay run');
 const result=decode(protectedBytes(root+'/result.json',resultSha,65536,true));
 const preparation=c.native.readNativePreparation(protectedBytes(root+'/preparation.bin',result.qualificationSha256,c.policy.maxQualificationBytes,true),result.qualificationSha256);
 assert(equal(result,preparationResult(preparation,{binding:c.binding,bindingSha:c.bindingSha,plan,planSha,invocationId:inv,qualificationSha256:result.qualificationSha256})),'reopened native result differs');
 const {app,manager}=terminalRows(c.s.unit,inv,c.binding.bootId,'amo-current-native-preparation-complete');
 const start=oneJournal(['_BOOT_ID='+c.binding.bootId,'_SYSTEMD_UNIT='+c.s.unit,'_SYSTEMD_INVOCATION_ID='+inv,'--grep=amo-current-native-preparation-start']);
 const replayTerminal=checkTerminals(app,manager,{start,bootId:c.binding.bootId,invocationId:inv,unit:c.s.unit,
  argv:[NODE,c.s.stage+'/'+RELATIVE,plan.format==='pow-amo-current-private-continuation-plan-v1'?'continue':'prepare',c.bindingPath,c.bindingSha,planSha],message:terminalMessage(result,resultSha)});
 c.check();return {preparation,result,resultSha256:resultSha,replayTerminal,publicationAuthority:false};
}
export function selectSlice(run,before,end,policy){
 const p=run.preparation;assert(Number.isSafeInteger(before)&&Number.isSafeInteger(end)&&before>=p.anchorEvidence.height&&end>before&&
  end-before<=policy.maxContinuationBlocks&&end<=p.selected.height,'cold source slice outside verified finite range');
 const position=h=>h===p.anchorEvidence.height?p.anchorEvidence:{height:h,hash:p.nativeRows[h-p.anchorEvidence.height-1].hash};
 const blocks=p.nativeRows.slice(before-p.anchorEvidence.height,end-p.anchorEvidence.height);assert(blocks.length===end-before&&blocks.every((r,i)=>r.height===before+i+1));
 return {format:'pow-amo-current-native-replay-slice-v1',nativePreparationFormat:p.format,qualified:false,calibrationOnly:true,
  sourceBinding:p.sourceBinding,databaseIdentity:p.databaseIdentity,before:position(before),tip:position(end),completedTip:p.selected,
  blocks,replaySha256:run.resultSha256,qualificationSha256:run.result.qualificationSha256,replayTerminal:run.replayTerminal,publicationAuthority:false};
}

export function prefixDigests(run){
 const p=run.preparation;
 return {format:'pow-amo-current-native-preparation-prefix-v1',nativePreparationFormat:p.format,qualified:false,calibrationOnly:true,
  sourceBinding:p.sourceBinding,databaseIdentity:p.databaseIdentity,selected:p.selected,prefix:p.prefix,frames:p.nativeRows.length,
  rowSha256:p.nativeRows.map(row=>sha(canonical(row))),result:run.result,resultSha256:run.resultSha256,
  replayTerminal:run.replayTerminal,publicationAuthority:false};
}

export function stageTimingInput(run){
 const p=run.preparation;
 return {format:'pow-amo-current-stage-timing-input-v1',sourceBinding:p.sourceBinding,selected:p.selected,
  preparationSha256:run.result.qualificationSha256,resultSha256:run.resultSha256,databaseIdentitySha256:sha(canonical(p.databaseIdentity)),
  replayTerminal:run.replayTerminal,rows:p.nativeRows.map(row=>({height:row.height,hash:row.hash,previousBlockHash:row.previousBlockHash,
   currentMainRowSha256:row.currentMainRowSha256,newNativeSha256:row.newNativeSha256,newNativeBytes:row.newNativeBytes,rowSha256:sha(canonical(row))})),
  qualified:false,publicationAuthority:false};
}

async function generation(c,run){
 const p=run.preparation;assert(p.format==='work-amo-private-native-preparation-v2'&&p.physicalGeneration,'new actual generation proof required');
 const {openQualificationSessions}=await import(pathToFileURL(c.s.stage+'/deploy/amo-expanded-liquidity-replay/held-successor/native-provider/sessions.mjs'));
 const {verifyGeneration,verifyGenerationHot}=await import(pathToFileURL(c.s.stage+'/deploy/amo-expanded-liquidity-replay/physical-generation.mjs'));
 const sessions=await openQualificationSessions(),deadline=performance.now()+840000;
 const checkDeadline=()=>assert(performance.now()<deadline,'bounded generation readback expired');
 let answer,failed=false;
 try{
  await sessions.client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
  try{
   const db=await c.pf.readDatabaseIdentity(sessions.client,sessions.readPeer);
   assert(equal(db,p.databaseIdentity),'generation database incarnation differs');
   await verifyGeneration(sessions.client,p.physicalGeneration,{rows:p.nativeRows,anchor:p.anchorEvidence,
    sourceBinding:c.binding.sourceBinding,databaseIdentity:db,checkDeadline});
   const hotReadWork=await verifyGenerationHot(sessions.client,checkDeadline);
   const observedIndex=await c.pf.readIndexTip(sessions.client);
   const config=readRpcConfiguration(),rpc=c.pf.coreRpc(parseEnv(config.toString()));
   const chain=await rpc('getblockchaininfo',[]),observedCore={height:chain.blocks,hash:chain.bestblockhash};
   assert(chain.chain==='main'&&chain.initialblockdownload===false&&Number.isSafeInteger(chain.blocks)&&
    observedIndex.height>=p.selected.height&&observedIndex.height-p.selected.height<=c.policy.maxContinuationBlocks&&
    chain.blocks>=observedIndex.height&&chain.blocks<=c.policy.anchorHeight+c.policy.maxReplayBlocks&&
    await rpc('getblockhash',[p.selected.height])===p.selected.hash&&await rpc('getblockhash',[observedIndex.height])===observedIndex.hash,
    'generation selected or observed canonical head differs');
   answer={format:'pow-amo-current-native-generation-readback-v1',sourceBinding:c.binding.sourceBinding,selected:p.selected,
    replay:{invocationId:run.result.invocationId,planSha256:run.result.planSha256,resultSha256:run.resultSha256,qualificationSha256:run.result.qualificationSha256},
    physicalGenerationSha256:sha(canonical(p.physicalGeneration)),hotReadWork,observedIndex,observedCore,generationVerified:true,publicationAuthority:false};
   checkDeadline();
  }finally{await sessions.client.query('ROLLBACK');}
 }catch(error){failed=true;retainFailure(error,c);throw error;}finally{await closeOwnedSessions(sessions,failed);}
 c.check();return answer;
}

export function validateTimingPlan(p,b,bindingSha){
 validateBinding(b);
 const selector=r=>keys(r,['invocationId','planSha256','resultSha256','qualificationSha256'])&&invocation(r.invocationId)&&
  ['planSha256','resultSha256','qualificationSha256'].every(k=>pin(r[k]));
 assert(keys(p,['format','bindingSha256','previous','current','census','publicationAuthority'])&&p.format==='pow-amo-current-preparation-timing-plan-v1'&&
  p.bindingSha256===bindingSha&&pin(bindingSha)&&p.publicationAuthority===false&&selector(p.previous)&&selector(p.current)&&
  p.previous.invocationId!==p.current.invocationId&&keys(p.census,['entrySha256','runtimeSha256','invocationId','planSha256','resultSha256'])&&
  invocation(p.census.invocationId)&&['entrySha256','runtimeSha256','planSha256','resultSha256'].every(k=>pin(p.census[k])),
  'exact nonauthorizing preparation timing plan required');return p;
}
function timingPlan(c,key){assert(pin(key));return validateTimingPlan(decode(protectedBytes(c.s.root+'/requests/'+key+'.json',key,65536,true)),c.binding,c.bindingSha);}
function timingMessage(result,key){return {phase:'amo-current-preparation-timing-complete',format:'work-amo-private-preparation-timing-v1',
 bindingSha256:result.bindingSha256,planSha256:result.planSha256,invocationId:result.invocationId,resultSha256:key,qualified:false,publicationAuthority:false};}
async function preparationTiming(c,planSha){
 let timingStarted;
 const plan=timingPlan(c,planSha),inv=process.env.INVOCATION_ID,unit='proofofwork-amo-preparation-timing-'+c.binding.sourceBinding.sourceCommit.slice(0,8)+'.service';
 assert(invocation(inv)&&![plan.previous.invocationId,plan.current.invocationId,plan.census.invocationId].includes(inv)&&
  command('/usr/bin/systemctl',['show',unit,'--value','-p','InvocationID'],4096).trim()===inv,'actual distinct timing producer invocation required');
 const guard=async()=>{c.check();assert(!fs.existsSync('/run/proofofwork-search-release.hold'),'timing must run before maintenance hold');return true;};
 await guard();process.stdout.write(canonical({phase:'amo-current-preparation-timing-start',bindingSha256:c.bindingSha,planSha256:planSha,invocationId:inv,qualified:false,publicationAuthority:false}));timingStarted=performance.now();
 const {measurePreparationTiming}=await import(pathToFileURL(c.s.stage+'/deploy/amo-expanded-liquidity-replay/preparation-timing.mjs'));
 const {readCensusRows}=await import(pathToFileURL(c.s.stage+'/deploy/amo-expanded-liquidity-replay/held-successor/activation/chunk-proof.mjs'));
 const {openQualificationSessions}=await import(pathToFileURL(c.s.stage+'/deploy/amo-expanded-liquidity-replay/held-successor/native-provider/sessions.mjs'));
 function reader(ref){return async()=>{
  const opened=await readback(c,ref.invocationId,ref.planSha256,ref.resultSha256);assert(opened.result.qualificationSha256===ref.qualificationSha256,'timing preparation selector differs');
  return {preparationBytes:protectedBytes(c.s.root+'/runs/'+ref.invocationId+'/preparation.bin',ref.qualificationSha256,c.policy.maxQualificationBytes,true),
   preparationSha256:ref.qualificationSha256,resultSha256:ref.resultSha256,async verify(p,binding){
    const again=await readback(c,ref.invocationId,ref.planSha256,ref.resultSha256);
    return equal(binding,c.binding.sourceBinding)&&equal(p.sourceBinding,binding)&&equal(again.result,opened.result)&&equal(again.replayTerminal,opened.replayTerminal);}};
 };}
 const censusReader=async(p)=>{
  await guard();const pin=plan.census,root=c.binding.nativeRoot+'/private-current-chunk-census-v1',entry=root+'/chunk_entry.py';
  protectedBytes(entry,pin.entrySha256,2*1024**2);
  const opened=JSON.parse(execFileSync('/usr/bin/python3',['-I','-B',entry,'inspect-proof',pin.runtimeSha256,pin.invocationId,pin.planSha256,pin.resultSha256],
   {encoding:'utf8',timeout:60000,maxBuffer:2*1024**2,cwd:'/',env:ENV}));
  assert(opened?.format==='pow-amo-completed-chunk-census-readback-v1'&&opened.publicationAuthority===false&&opened.wholePreparedTreeVerified===false&&
   opened.resultSha256===pin.resultSha256&&equal(opened.header?.replay,plan.current)&&equal(opened.header.sourceBinding,p.sourceBinding)&&equal(opened.header.selected,p.selected),
   'actual timing corrected-wire producer differs');
  const rows=readCensusRows(opened.header,(key,origin)=>protectedBytes(root+'/runs/'+(origin??pin.invocationId)+'/pieces/'+key+'.gz',key,16*1024**2,true));
  await guard();return {rows,header:opened.header,terminal:opened.terminal,resultSha256:opened.resultSha256,publicationAuthority:false};
 };
 const sessions=await openQualificationSessions();let result,failed=false;
 try{result=await measurePreparationTiming({...sessions,rpc:c.pf.coreRpc(parseEnv(readRpcConfiguration().toString())),
  sources:c.sources,preparationSource:{sha256:c.binding.sourceBinding.sourceManifestSha256,verify:async()=>{await guard();return c.binding.sourceBinding.sourceManifestSha256;}},
  previousReader:reader(plan.previous),currentReader:reader(plan.current),censusReader,verifyObserver:guard});}
 catch(error){failed=true;retainFailure(error,c);throw error;}finally{await closeOwnedSessions(sessions,failed);}
 await guard();const stageRelative='deploy/amo-expanded-liquidity-replay/held-successor/activation/stage_timing.py',stageEntry=c.s.stage+'/'+stageRelative;
 const manifest=JSON.parse(c.manifestBytes);protectedBytes(stageEntry,manifest.verifier[stageRelative],2*1024**2);
 const stageStarted=performance.now(),stage=JSON.parse(execFileSync('/usr/bin/python3',['-I','-B',stageEntry,c.bindingPath,c.bindingSha,planSha,inv],
  {encoding:'utf8',timeout:905000,maxBuffer:2*1024**2,cwd:'/',env:{...ENV,INVOCATION_ID:inv}}));
 assert(stage.format==='work-amo-private-stage-timing-v1'&&stage.publicationAuthority===false&&stage.qualified===false&&stage.heldServices===false&&
  equal(stage.sourceBinding,c.binding.sourceBinding)&&equal(stage.selected,result.selected)&&stage.preparationSha256===plan.current.qualificationSha256&&
  stage.censusResultSha256===plan.census.resultSha256&&stage.frames===result.selected.height-c.policy.anchorHeight&&stage.independentMetadataCloseVerified===true&&stage.payloadInodesPreserved===true,
  'actual independent stage timing differs');
 await guard();const report={...result,stage,observations:{...result.observations,stage:{observedMs:Math.max(1,Math.ceil(performance.now()-stageStarted))}},
  elapsedMs:Math.max(1,Math.ceil(performance.now()-timingStarted)),bindingSha256:c.bindingSha,planSha256:planSha,invocationId:inv},dir=c.s.root+'/timing-runs';
 if(!fs.existsSync(dir))fs.mkdirSync(dir,{mode:0o700});directory(dir);fs.mkdirSync(dir+'/'+inv,{mode:0o700});
 const key=save(dir+'/'+inv+'/timing.json',canonical(report));await guard();return timingMessage(report,key);
}
async function timingReadback(c,inv,planSha,key){
 assert(invocation(inv)&&pin(planSha)&&pin(key));const plan=timingPlan(c,planSha),dir=c.s.root+'/timing-runs/'+inv;directory(dir);
 assert(equal(fs.readdirSync(dir),['timing.json']),'unsealed timing producer');
 const result=decode(protectedBytes(dir+'/timing.json',key,2*1024**2,true));
 assert(result.format==='work-amo-private-preparation-timing-v1'&&result.qualified===false&&result.publicationAuthority===false&&result.heldServices===false&&
  result.maintenanceReady===false&&result.physicalCapacityVerified===false&&result.bindingSha256===c.bindingSha&&result.planSha256===planSha&&result.invocationId===inv&&
  equal(result.sourceBinding,c.binding.sourceBinding)&&result.previous.preparationSha256===plan.previous.qualificationSha256&&result.previous.resultSha256===plan.previous.resultSha256&&
  result.current.preparationSha256===plan.current.qualificationSha256&&result.current.resultSha256===plan.current.resultSha256&&result.census.resultSha256===plan.census.resultSha256,
  'actual private timing result differs');
 const unit='proofofwork-amo-preparation-timing-'+c.binding.sourceBinding.sourceCommit.slice(0,8)+'.service';
 const {app,manager}=terminalRows(unit,inv,c.binding.bootId,'amo-current-preparation-timing-complete');
 const start=oneJournal(['_BOOT_ID='+c.binding.bootId,'_SYSTEMD_UNIT='+unit,'_SYSTEMD_INVOCATION_ID='+inv,'--grep=amo-current-preparation-timing-start']);
 const terminal=checkTerminals(app,manager,{start,bootId:c.binding.bootId,invocationId:inv,unit,
  argv:[NODE,c.s.stage+'/'+RELATIVE,'timing',c.bindingPath,c.bindingSha,planSha],message:timingMessage(result,key)});
 assert(result.elapsedMs>0&&result.elapsedMs<=(terminal.terminalMonotonicUs-terminal.firstMonotonicUs)/1000+1,'timing claims exceed actual producer lifetime');
 const stageRelative='deploy/amo-expanded-liquidity-replay/held-successor/activation/stage_timing.py',entry=c.s.stage+'/'+stageRelative;
 protectedBytes(entry,JSON.parse(c.manifestBytes).verifier[stageRelative],2*1024**2);
 const stageReadback=JSON.parse(execFileSync('/usr/bin/python3',['-I','-B',entry,'inspect',c.bindingPath,c.bindingSha,inv,key],
  {encoding:'utf8',timeout:60000,maxBuffer:65536,cwd:'/',env:ENV}));
 assert(stageReadback.format==='pow-amo-completed-stage-timing-metadata-v1'&&stageReadback.manifestSha256===result.stage.manifestSha256&&
  stageReadback.frames===result.stage.frames&&stageReadback.publicationAuthority===false,'independent stage timing metadata changed');
 c.check();return {format:'pow-amo-completed-preparation-timing-v1',result,resultSha256:key,terminal,stageReadback,publicationAuthority:false};
}

export async function main(args){
 const [action,bindingPath,bindingSha,...rest]=args;assert(['prepare','continue','timing','timing-readback','stage-input','readback','slice','full','prefix','generation','source'].includes(action)&&pin(bindingSha),'current provider command required');
 const c=await open(bindingPath,bindingSha,['readback','slice','full','prefix','stage-input','timing-readback'].includes(action));
 if(action==='timing'){assert.equal(rest.length,1);return preparationTiming(c,rest[0]);}
 if(action==='timing-readback'){assert.equal(rest.length,3);return timingReadback(c,...rest);}
 if(action==='source'){assert.equal(rest.length,0);c.check();return {format:'pow-amo-current-source-readback-v1',sourceBinding:c.binding.sourceBinding,publicationAuthority:false};}
 if(action==='prepare'||action==='continue'){assert.equal(rest.length,1);return action==='prepare'?prepare(c,rest[0]):continuePreparation(c,rest[0]);}
 assert.equal(rest.length,action==='slice'?5:3);const run=await readback(c,...rest.slice(0,3));
 if(action==='slice')return selectSlice(run,Number(rest[3]),Number(rest[4]),c.policy);
 if(action==='full')return {format:'pow-amo-current-native-replay-full-v1',...run};
 if(action==='prefix')return prefixDigests(run);
 if(action==='stage-input')return stageTimingInput(run);
 if(action==='generation')return generation(c,run);
 const {preparation,...report}=run;return {format:'pow-amo-current-native-replay-readback-v1',...report};
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url){
 try{process.stdout.write(canonical(await main(process.argv.slice(2))));}catch(error){reportRefusal(refusalDiagnostic(error));process.exitCode=78;}
}
