/** VPS-only fixed historical sizing; no writer, qualification file or release permit. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {execFile,execFileSync,spawn} from 'node:child_process';
import {isBuiltin,createRequire} from 'node:module';
import {hostname,loadavg} from 'node:os';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {promisify,isDeepStrictEqual as equal} from 'node:util';
import {exactWorkAmoV8WorkerLastSuccessReadiness} from '../../server/work-amo-v8-worker-readiness.mjs';
const exec=promisify(execFile),sha=b=>createHash('sha256').update(b).digest('hex');
const G=1024**3,M=1024**2,env={PATH:'/usr/local/bin:/usr/bin:/bin',LC_ALL:'C',TZ:'UTC'};
const workspace='/data/amo-implementation-tests-20261201-xm9w4mzq',root=workspace+'/source';
const legacy='/opt/proofofwork-api-stage-e60f04e4980d-20261129T232248Z';
const area='/var/lib/proofofwork/amo-standby/native-replay-e60f04e4-20261129';
const manifestSha='cb2b5a85c0ae7cb331d102c583d9602275e4ebf82285b35e38ba586f136509e3';
const entry=area+'/private-moving-replay-split-e60-v2/replay-split.e60.mjs';
const authoritySha='72aa1d2e274504f315a5aa60695b90ec0c642e3f9d101597581c81a3d3760193';
const node='/opt/node-v24.18.0-linux-x64/bin/node',nodeSha='41a74efb34cbde5c7632cdac0cf8bd1a14d0b8d73dc1e82755014d9a9ce70f5c';
const originSha='36a1fca8af9973f8b37630ddee16059a73aaccb5b7678d0a785220441de299e6';
const prefixSha='2915e8fffa4179d23853c50e980e9f06f5f08bdcb6143f22151eec099af7de7a';
const invocation='8c5e1dbf266e44c5a9da3f414d68eb84';
const resultSha='9ad1657a2ad1d53f70cd179d0d9681bec98e8b48c22d1291a076c94cb00c00e2';
const planSha='7a6176f62725bbf6863d48e182a2121a7758d94912469d1e908a88bac6202671';
const filename='deploy/amo-expanded-liquidity-replay/sizing-native.mjs';
const entries=[filename,'deploy/amo-expanded-liquidity-replay/sizing.mjs','deploy/amo-expanded-liquidity-replay/sizing-session.mjs','deploy/amo-expanded-liquidity-replay/preflight.mjs'];
const hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/u.test(x);
function bytes(file,max,privateFile=false){
 assert(fs.realpathSync(file)===file,'noncanonical sizing input');
 const fd=fs.openSync(file,fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW|fs.constants.O_NONBLOCK);
 try{const before=fs.fstatSync(fd,{bigint:true});assert(before.isFile()&&before.size<=BigInt(max));
  if(privateFile)assert(before.uid===0n&&before.gid===0n&&before.nlink===1n&&(before.mode&511n)===384n,'protected input ownership');
  const out=fs.readFileSync(fd),after=fs.lstatSync(file,{bigint:true});
  assert(BigInt(out.length)===before.size&&before.ino===after.ino&&before.dev===after.dev&&before.ctimeNs===after.ctimeNs,'input changed');return out;
 }finally{fs.closeSync(fd);}
}
const specifiers=new Map();
function staticImports(raw){
 const digest=sha(raw);if(!specifiers.has(digest)){
  const code="const fs=require('node:fs'),vm=require('node:vm');process.stdout.write(JSON.stringify(new vm.SourceTextModule(fs.readFileSync(0,'utf8')).dependencySpecifiers));";
  const out=execFileSync(node,['--experimental-vm-modules','-e',code],{input:raw,env,encoding:'utf8',timeout:10000,maxBuffer:65536,stdio:['pipe','pipe','pipe']});
  specifiers.set(digest,JSON.parse(out));
 }return specifiers.get(digest);
}
// Static first-party closure plus bytes of installed transitive package dependencies.
// This is a measurement pin, separately reviewed from the retained engine manifest.
export function captureSizingClosure(sourceRoot,manifestPin){
 assert(hash(manifestPin));const raw=bytes(path.dirname(sourceRoot)+'/candidate-source-manifest.json',M);
 assert(sha(raw)===manifestPin,'candidate manifest changed');const manifest=JSON.parse(raw);
 assert(Array.isArray(manifest)&&manifest.length<=128);
 for(const item of manifest){assert(typeof item.path==='string'&&!item.path.startsWith('/')&&!item.path.split('/').includes('..')&&hash(item.sha256));
  const b=bytes(path.join(sourceRoot,item.path),4*M);assert(b.length===item.bytes&&sha(b)===item.sha256,'candidate snapshot changed');}
 const files=new Map(),packages=new Map(),pending=[...entries],dependencies=[];
 while(pending.length){const name=pending.pop();if(files.has(name))continue;
  assert(files.size<256&&!name.startsWith('..')&&!path.isAbsolute(name));
  const file=path.join(sourceRoot,name),b=bytes(file,4*M);files.set(name,sha(b));if(name.endsWith('.json'))continue;
  for(const specifier of staticImports(b)){
   if(isBuiltin(specifier))continue;
   if(specifier.startsWith('.')){assert(!/[%?#\\]/u.test(specifier)&&/\.(?:mjs|json)$/u.test(specifier));pending.push(path.normalize(path.join(path.dirname(name),specifier)));}
   else dependencies.push([file,specifier]);
  }
 }
 for(const name of ['package.json','package-lock.json'])files.set(name,sha(bytes(path.join(sourceRoot,name),8*M)));
 let total=0,count=0;
 while(dependencies.length){const [from,name]=dependencies.pop();assert(/^(?:@[a-z0-9._-]+\/)?[a-z0-9._-]+$/iu.test(name));
  const search=createRequire(from).resolve.paths(name);assert(Array.isArray(search));
  const found=search.map(base=>path.join(base,name)).find(dir=>fs.existsSync(path.join(dir,'package.json')));
  assert(found,'installed dependency unavailable');const directory=fs.realpathSync(found);if(packages.has(directory))continue;
  const pkg=JSON.parse(bytes(path.join(directory,'package.json'),M));assert(pkg.name===name,'dependency root differs');
  const record={name,root:directory,files:[]};packages.set(directory,record);
  const walk=(dir,prefix='')=>{for(const leaf of fs.readdirSync(dir).sort()){
   if(leaf==='node_modules')continue;const full=path.join(dir,leaf),s=fs.lstatSync(full),relative=prefix+leaf;
   assert(!s.isSymbolicLink(),'dependency symlink differs');if(s.isDirectory())walk(full,relative+'/');
   else{assert(s.isFile()&&++count<=4096);const b=bytes(full,16*M);total+=b.length;assert(total<=96*M);record.files.push([relative,sha(b)]);}
  }};walk(directory);
  for(const name of Object.keys(pkg.dependencies??{}))dependencies.push([path.join(directory,'package.json'),name]);
 }
 const proof={manifestSha256:manifestPin,files:[...files].sort(),dependencies:[...packages.values()].sort((a,b)=>a.root.localeCompare(b.root)),nodeSha256:nodeSha};
 return {sha256:sha(JSON.stringify(proof)),firstPartyFiles:files.size,dependencyPackages:packages.size,dependencyBytes:total};
}
const units=['proofofwork-api.service','proofofwork-indexer-worker.service','bitcoind.service','electrs.service','postgresql@16-main.service'];
function services(){return units.map(unit=>{
 const raw=execFileSync('/usr/bin/systemctl',['show','--property=ActiveState,MainPID,InvocationID',unit],{env,encoding:'utf8',timeout:5000,maxBuffer:4096});
 const row=Object.fromEntries(raw.trim().split('\n').map(line=>line.split('=')));
 assert(row.ActiveState==='active'&&/^[1-9][0-9]*$/u.test(row.MainPID)&&/^[a-f0-9]{32}$/u.test(row.InvocationID),'production service changed');return [unit,row];
});}
function resources(){
 const volume=p=>{const s=fs.statfsSync(p,{bigint:true});return {available:Number(s.bavail*s.bsize),total:Number(s.blocks*s.bsize)};};
 const data=volume('/data'),wal=volume('/var/lib/postgresql/16/main/pg_wal');
 assert(data.available>Math.ceil(data.total/10)+24*G&&wal.available>22*G+768*M,'sizing reserve floor reached');
 const memory=fs.readFileSync('/proc/meminfo','utf8').match(/^MemAvailable:\s+(\d+) kB$/mu);
 assert(memory&&Number(memory[1])*1024>=16*G&&loadavg()[0]<24,'host pressure outside sizing bound');
 return {dataAvailable:data.available,walAvailable:wal.available,memoryAvailable:Number(memory[1])*1024,load1:loadavg()[0]};
}
// /health/live availability is separate from exact-tip worker/summary readiness.
// Only clean canonical transitions may wait within the documented 600s ceiling.
// A two-block summary gap additionally requires an independently checked Core
// ancestor at a stable tip. No transition is readiness; failures, pressure and
// service changes never receive this grace (infrastructure policy).
const healthFailures=new WeakMap(),healthTransports=new WeakMap();
const deferredPhases=['pending-stage-preflight','exact-core-tip-read','confirmed-relational-replay-audit','confirmed-index-tip-lag','pending-relational-replay-audit','pending-confirmed-tip-lag'];
function hasTwoBlockSummaryGap(v){
 const c=v?.checks,w=c?.worker,i=c?.index,n=c?.node,s=i?.summarySnapshot;
 return v?.ok===false&&v.available===true&&c?.database?.ok===true&&n?.ok===true&&
  w?.phase==='running'&&w.ok===false&&w.proofReady===false&&w.error===''&&w.consecutiveFailures===0&&
  i?.ok===false&&i.checkpointCanonical===true&&Number.isSafeInteger(n.tipHeight)&&i.indexedThroughBlock===n.tipHeight&&i.lagBlocks===0&&i.aheadBlocks===0&&
  hash(n.bestBlockHash)&&i.checkpointHash===n.bestBlockHash&&
  s?.eligible===true&&s.ok===false&&hash(s.blockHash)&&s.blockHash!==n.bestBlockHash&&
  Number.isSafeInteger(s.indexedThroughBlock)&&s.indexedThroughBlock>0&&s.indexedThroughBlock===n.tipHeight-2;
}
export function classifySizingHealth(v,{workerAdvance,summaryChain,nowMs=Date.now()}={}){
 const c=v?.checks,i=c?.index,w=c?.worker,n=c?.node,s=i?.summarySnapshot;
 const deferred=w?.phase==='canonical-tip-deferred',idle=w?.phase==='idle'&&v?.ok===false;
 if(idle){
  const d=workerAdvance,m=d?.worker,at=Date.parse(d?.observedAt),updated=Date.parse(d?.updatedAt),success=Date.parse(m?.lastSuccessAt);
  assert(d?.database==='proof_indexer'&&d.role==='postgres'&&d.readOnly==='on'&&d.tempFileLimit==='0'&&
   m?.network==='livenet'&&m.state==='idle'&&m.ok===true&&(m.error===undefined||m.error==='')&&w.error===''&&m.consecutiveFailures===0&&
   m.lastSuccessAt===w.lastSuccessAt&&Number.isFinite(success)&&success<=updated&&updated<=at&&at-success<=w.maxAgeMs&&
   Number.isFinite(nowMs)&&Number.isFinite(at)&&at<=nowMs+1000&&nowMs-at<=60000&&
   n?.tipHeight===i?.indexedThroughBlock+1&&hash(n.bestBlockHash)&&n.bestBlockHash!==i.checkpointHash&&
   s?.ok===true&&s.indexedThroughBlock===i.indexedThroughBlock&&s.blockHash===i.checkpointHash&&
   w.ok===false&&w.proofReady===false&&i.ok===false&&w.proofSource==='idle-confirmed-replay',
   'idle prior checkpoint witness differs');
  const prior=exactWorkAmoV8WorkerLastSuccessReadiness({network:'livenet',worker:m},{network:'livenet',tipHash:i.checkpointHash,tipHeight:i.indexedThroughBlock});
  assert(prior.ready===true&&prior.pendingReady===true&&prior.failureActive===false&&prior.proofSource==='idle-confirmed-replay','idle prior replay proof differs');
 }else if(deferred){
  const d=workerAdvance,m=d?.worker,a=m?.coreTipAdvance,b=a?.before,t=a?.after;
  const at=Date.parse(d?.observedAt),updated=Date.parse(d?.updatedAt),start=Date.parse(m?.deferredAt),next=Date.parse(m?.nextRetryAt);
  assert(d?.database==='proof_indexer'&&d.role==='postgres'&&d.readOnly==='on'&&d.tempFileLimit==='0'&&
   m?.network==='livenet'&&m.state===w.phase&&m.ok===false&&m.retrying===true&&m.consecutiveFailures===0&&
   m.lastSuccessAt===w.lastSuccessAt&&Number.isFinite(Date.parse(m.lastSuccessAt))&&Date.parse(m.lastSuccessAt)<=start&&m.error===w.error&&a?.retainedPriorTip===true&&deferredPhases.includes(a.phase)&&
   Number.isSafeInteger(b?.height)&&b.height>0&&Number.isSafeInteger(t?.height)&&t.height===b.height+1&&
   hash(b.blockHash)&&hash(t.blockHash)&&b.blockHash!==t.blockHash&&
   b.height===i?.indexedThroughBlock&&b.blockHash===i.checkpointHash&&t.height===n?.tipHeight&&t.blockHash===n.bestBlockHash&&
   m.error===`Proof index worker deferred after Core advanced from ${b.height}:${b.blockHash} to ${t.height}:${t.blockHash}.`&&
   Number.isSafeInteger(m.retryDelayMs)&&m.retryDelayMs>=1000&&m.retryDelayMs<=300000&&
   Number.isFinite(nowMs)&&Number.isFinite(at)&&at<=nowMs+1000&&nowMs-at<=60000&&
   Number.isFinite(start)&&start<=updated&&updated<=at&&at-start>=0&&at-start<=w.maxAgeMs&&next-start===m.retryDelayMs&&
   v.ok===false&&w.ok===false&&w.proofReady===false&&i.ok===false,
   'canonical tip deferral witness differs');
 }else assert(workerAdvance===undefined,'unexpected canonical tip deferral witness');
 assert(v?.available===true&&c?.database?.ok===true&&n?.ok===true&&i?.available===true&&i?.complete===true&&
  i?.checkpointCanonical===true&&i?.canonicalState?.ok===true&&i.canonicalState.fault?.active!==true&&
  i.canonicalState.rebuild?.active===false&&i.canonicalState.rebuild.status==='complete'&&
  (deferred||w?.error==='')&&w.consecutiveFailures===0&&w.containment?.active===false&&
  Number.isFinite(w.ageMs)&&w.ageMs>=0&&Number.isSafeInteger(w.maxAgeMs)&&w.maxAgeMs>0&&w.maxAgeMs<=600000&&w.ageMs<=w.maxAgeMs&&w.pendingEvents?.ok===true&&w.pendingEvents.status?.ok===true,
  'production health fault or unavailable state');
 const twoBlock=hasTwoBlockSummaryGap(v);
 if(twoBlock)assert(summaryChain?.summaryHeight===s.indexedThroughBlock&&summaryChain.summaryHash===s.blockHash&&
  summaryChain.openingTipHash===n.bestBlockHash&&summaryChain.closingTipHash===n.bestBlockHash,
  'two-block summary chain witness differs');
 else assert(summaryChain===undefined,'unexpected two-block summary chain witness');
 if(v.ok===true&&w.ok===true&&i.ok===true)return 'ready';
 const lag=n.tipHeight-i.indexedThroughBlock,snapshotLag=i.indexedThroughBlock-s?.indexedThroughBlock;
 assert((deferred||idle||['running','starting','canonical-phase-complete'].includes(w.phase))&&
  Number.isSafeInteger(lag)&&lag>=0&&lag<=1&&i.lagBlocks===lag&&i.aheadBlocks===0&&
  hash(i.checkpointHash)&&i.checkpointHash===i.canonicalCheckpointHash&&
  s?.eligible===true&&hash(s.blockHash)&&Number.isSafeInteger(snapshotLag)&&snapshotLag>=0&&snapshotLag<=(twoBlock?2:1)&&
  (w.proofReady===false||lag===1||s.ok===false),'health state is not a bounded normal block transition');
 return 'transition';
}
export function sizingHealthFailure(error){
 const last=healthFailures.get(error),w=last?.payload?.checks?.worker,i=last?.payload?.checks?.index,n=last?.payload?.checks?.node;
 const message=typeof error?.message==='string'?error.message:'';
 const reason=['production health fault or unavailable state','health state is not a bounded normal block transition','canonical tip deferral witness differs','unexpected canonical tip deferral witness','two-block summary chain witness differs','unexpected two-block summary chain witness','idle prior checkpoint witness differs','idle prior replay proof differs','normal block transition exceeded documented 600s'].find(x=>message===x)||
  (message.startsWith('independent local health probe refused')?'health transport refused':'health observer failed');
 const scalar=x=>typeof x==='boolean'||(Number.isFinite(x)&&Math.abs(x)<=Number.MAX_SAFE_INTEGER)?x:null;
 return {format:'pow-amo-sizing-health-refusal-v1',ready:false,reason,
  errorName:['Error','AssertionError','SyntaxError','TypeError','RangeError'].includes(error?.name)?error.name:'Error',
  errorCode:['ERR_ASSERTION','ETIMEDOUT','ENOBUFS','ERR_CHILD_PROCESS_STDIO_MAXBUFFER'].includes(error?.code)?error.code:null,
  transport:healthTransports.get(error)??null,
  lastObservation:last?{probeElapsedMs:scalar(last.probeElapsedMs),available:scalar(last.payload?.available),ready:scalar(last.payload?.ok),
   phase:['running','starting','idle','canonical-phase-complete','canonical-tip-deferred','failed'].includes(w?.phase)?w.phase:'other',
   workerErrorPresent:typeof w?.error==='string'&&w.error.length>0,failures:scalar(w?.consecutiveFailures),ageMs:scalar(w?.ageMs),maxAgeMs:scalar(w?.maxAgeMs),
   proofReady:scalar(w?.proofReady),containment:scalar(w?.containment?.active),pending:scalar(w?.pendingEvents?.ok),pendingStatus:scalar(w?.pendingEvents?.status?.ok),
   indexedHeight:scalar(i?.indexedThroughBlock),nodeHeight:scalar(n?.tipHeight),lag:scalar(i?.lagBlocks),canonical:scalar(i?.checkpointCanonical),
   summaryEligible:scalar(i?.summarySnapshot?.eligible),summaryHeight:scalar(i?.summarySnapshot?.indexedThroughBlock),
   summaryHashValid:hash(i?.summarySnapshot?.blockHash),summaryOk:scalar(i?.summarySnapshot?.ok),summaryChainPresent:last.summaryChain!==undefined,
   ahead:scalar(i?.aheadBlocks),canonicalFault:scalar(i?.canonicalState?.fault?.active),rebuild:scalar(i?.canonicalState?.rebuild?.active),witnessPresent:last.workerAdvance!==undefined}:null,
  publicationAuthority:false};
}
export async function awaitSizingHealth(read,{now=()=>performance.now(),sleep=ms=>new Promise(r=>setTimeout(r,ms))}={}){
 const deadline=now()+600000;let value;
 try{for(;;){assert(now()<deadline,'normal block transition exceeded documented 600s');value=await read(deadline);
  assert(now()<deadline,'normal block transition exceeded documented 600s');
  if(classifySizingHealth(value.payload,{workerAdvance:value.workerAdvance,summaryChain:value.summaryChain})==='ready')return value;
  await sleep(Math.min(2000,Math.max(1,deadline-now())));
 }}catch(error){if(error&&typeof error==='object')healthFailures.set(error,value);throw error;}
}
// Only this fixed scalar projection is read. PostgreSQL enforces read-only,
// zero-spill, statement and idle bounds; a concurrent worker change is a refusal.
export const SIZING_WORKER_ADVANCE_SQL=`WITH actual AS (
 SELECT value,updated_at FROM proof_indexer.meta WHERE key='worker:lastRun'
), selected AS (
 SELECT updated_at,(SELECT jsonb_object_agg(key,value) FROM jsonb_each(actual.value)
 WHERE key IN ('network','state','ok','error','consecutiveFailures','coreTipAdvance','deferredAt','nextRetryAt','retryDelayMs','retrying','lastSuccessAt')) ||
 CASE WHEN value->>'state'='idle' THEN jsonb_build_object(
  'noProgress',jsonb_build_object('active',value#>'{noProgress,active}'),
  'workPrecisionRecoveryError',value->'workPrecisionRecoveryError',
  'workPrecision',jsonb_build_object('era',value#>'{workPrecision,era}',
   'readinessRecoveryRequired',value#>'{workPrecision,readinessRecoveryRequired}','readinessError',value#>'{workPrecision,readinessError}',
   'replay',(SELECT jsonb_object_agg(key,CASE WHEN key='confirmed' AND jsonb_typeof(value)='object' THEN jsonb_build_object('ready',value->'ready','replayRequired',value->'replayRequired','tipHeight',value->'tipHeight','tipHash',value->'tipHash') ELSE value END) FROM jsonb_each(actual.value#>'{workPrecision,replay}')
    WHERE key IN ('era','ready','replayRequired','tipHeight','tipHash','mempoolCount','mempoolSha256','pendingMembershipCount','pendingMembershipSha256','pendingProjectionSha256','confirmed'))),
  'lastSuccess',jsonb_build_object('finishedAt',value#>'{lastSuccess,finishedAt}',
   'workPrecision',jsonb_build_object('era',value#>'{lastSuccess,workPrecision,era}',
    'replay',(SELECT jsonb_object_agg(key,CASE WHEN key='confirmed' AND jsonb_typeof(value)='object' THEN jsonb_build_object('ready',value->'ready','replayRequired',value->'replayRequired','tipHeight',value->'tipHeight','tipHash',value->'tipHash') ELSE value END) FROM jsonb_each(actual.value#>'{lastSuccess,workPrecision,replay}')
     WHERE key IN ('era','ready','replayRequired','tipHeight','tipHash','mempoolCount','mempoolSha256','pendingMembershipCount','pendingMembershipSha256','pendingProjectionSha256','confirmed')))))
 ELSE '{}'::jsonb END AS worker FROM actual
) SELECT jsonb_build_object('database',current_database(),'role',current_user,
 'readOnly',current_setting('transaction_read_only'),'tempFileLimit',current_setting('temp_file_limit'),
 'observedAt',clock_timestamp(),'updatedAt',updated_at,'worker',worker)::text
 FROM selected WHERE octet_length(worker::text)<=4096;`;
// The fixed health transport runs outside the replay event loop. Its own
// monotonic socket deadline and external process deadline remain independently
// bounded even while the caller is decoding a large native frame.
const healthProbe = `import json,sys,time,urllib.request,urllib.error,subprocess,re
class NoRedirect(urllib.request.HTTPRedirectHandler):
 def redirect_request(self,*args,**kwargs): raise ValueError('health redirect refused')
started=time.monotonic()
active_witness=None
try:
 opener=urllib.request.build_opener(NoRedirect)
 def observe(fresh=False):
  remaining=int(sys.argv[1])/1000-(time.monotonic()-started)
  if remaining<=3: raise ValueError('health observation has no reserve')
  url='http://127.0.0.1:8081/health' if fresh else 'http://127.0.0.1:8081/health/live'
  try: response=opener.open(url,timeout=remaining)
  except urllib.error.HTTPError as error:
   if not fresh or error.code!=503: raise
   response=error
  with response:
   if response.status!=200 and not (fresh and response.status==503): raise ValueError('health status differs')
   raw=response.read(65537)
   if not 0<len(raw)<=65536: raise ValueError('health byte ceiling')
   value=json.loads(raw)
   if response.status==503 and (value.get('ok') is not False or value.get('ready') is not False): raise ValueError('health unavailable status differs')
   return value
 def needs_witness(value):
  checks=value.get('checks',{});worker=checks.get('worker',{});node=checks.get('node',{}).get('tipHeight');indexed=checks.get('index',{}).get('indexedThroughBlock')
  return worker.get('phase')=='canonical-tip-deferred' or (worker.get('phase')=='idle' and worker.get('error')=='' and value.get('ok') is False and type(node) is int and type(indexed) is int and node==indexed+1)
 def summary_gap(value):
  checks=value.get('checks',{});i=checks.get('index',{});w=checks.get('worker',{});n=checks.get('node',{});s=i.get('summarySnapshot',{})
  tip=n.get('tipHeight');height=s.get('indexedThroughBlock')
  return (value.get('ok') is False and value.get('available') is True and checks.get('database',{}).get('ok') is True and
   n.get('ok') is True and w.get('phase')=='running' and w.get('ok') is False and w.get('proofReady') is False and
   w.get('error')=='' and type(w.get('consecutiveFailures')) is int and w.get('consecutiveFailures')==0 and
   i.get('ok') is False and i.get('checkpointCanonical') is True and type(tip) is int and tip<=9007199254740991 and i.get('indexedThroughBlock')==tip and
   i.get('lagBlocks')==0 and i.get('aheadBlocks')==0 and i.get('checkpointHash')==n.get('bestBlockHash') and
   s.get('eligible') is True and s.get('ok') is False and s.get('blockHash')!=n.get('bestBlockHash') and
   type(height) is int and 0<height<=9007199254740991 and height==tip-2 and
   all(isinstance(x,str) and re.fullmatch('[0-9a-f]{64}',x) for x in (s.get('blockHash'),n.get('bestBlockHash'))))
 def core_hash(method,*args):
  global active_witness
  active_witness='summary'
  remaining=int(sys.argv[1])/1000-(time.monotonic()-started)
  if remaining<=3: raise ValueError('summary chain has no health reserve')
  row=subprocess.run(['/usr/local/bin/bitcoin-cli','-conf=/etc/bitcoin/bitcoin.conf','-rpcclienttimeout=2',method,*args],
   stdin=subprocess.DEVNULL,stdout=subprocess.PIPE,stderr=subprocess.PIPE,timeout=3,check=False)
  if row.returncode!=0 or row.stderr or not re.fullmatch(b'[0-9a-f]{64}\\n?',row.stdout): raise ValueError('summary chain query refused')
  return row.stdout.decode('ascii').strip()
 payload=observe()
 if needs_witness(payload) or summary_gap(payload): payload=observe(True)
 result={'payload':payload}
 if needs_witness(payload):
  remaining=int(sys.argv[1])/1000-(time.monotonic()-started)
  if remaining<=3: raise ValueError('worker metadata has no health reserve')
  args=['/usr/sbin/runuser','-u','postgres','--','/usr/bin/env','-i','PATH=/usr/bin:/bin','LC_ALL=C','TZ=UTC','PGCONNECT_TIMEOUT=2','PGOPTIONS=-c search_path=pg_catalog -c default_transaction_read_only=on -c temp_file_limit=0 -c statement_timeout=1000 -c lock_timeout=500 -c idle_session_timeout=2000','/usr/bin/psql','-X','-w','-qAt','-v','ON_ERROR_STOP=1','-v','VERBOSITY=sqlstate','-h','/var/run/postgresql','-p','5432','-d','proof_indexer','-c',${JSON.stringify(SIZING_WORKER_ADVANCE_SQL)}]
  row=subprocess.run(args,stdin=subprocess.DEVNULL,stdout=subprocess.PIPE,stderr=subprocess.PIPE,timeout=3,check=False)
  if row.returncode!=0 or not 0<len(row.stdout)<=8192 or row.stderr: raise ValueError('worker metadata query refused')
  result['workerAdvance']=json.loads(row.stdout)
 elif summary_gap(payload):
  height=payload['checks']['index']['summarySnapshot']['indexedThroughBlock']
  opening=core_hash('getbestblockhash')
  ancestor=core_hash('getblockhash',str(height))
  closing=core_hash('getbestblockhash')
  result['summaryChain']={'summaryHeight':height,'summaryHash':ancestor,'openingTipHash':opening,'closingTipHash':closing}
 elapsed=int((time.monotonic()-started)*1000)
 if elapsed>int(sys.argv[1]): raise ValueError('health elapsed deadline')
 result['probeElapsedMs']=elapsed
 print(json.dumps(result,separators=(',',':')))
except Exception as error:
 kind=type(error).__name__
 names=['TimeoutError','TimeoutExpired','HTTPError','URLError','JSONDecodeError','ValueError','OSError']
 reasons=['health observation has no reserve','health status differs','health byte ceiling','health unavailable status differs','worker metadata has no health reserve','worker metadata query refused','health elapsed deadline','summary chain has no health reserve','summary chain query refused']
 reason=str(error) if kind=='ValueError' and str(error) in reasons else 'transport error'
 if isinstance(error,subprocess.TimeoutExpired): reason='bounded witness subprocess timeout' if active_witness=='summary' else 'worker metadata timeout'
 elif isinstance(error,TimeoutError) or (isinstance(error,urllib.error.URLError) and isinstance(error.reason,TimeoutError)): reason='HTTP timeout'
 elif isinstance(error,urllib.error.HTTPError): reason='HTTP status'
 elif isinstance(error,json.JSONDecodeError): reason='invalid JSON'
 print(json.dumps({'format':'pow-amo-health-transport-refusal-v1','errorType':kind if kind in names else 'Error','reason':reason,'httpStatus':error.code if isinstance(error,urllib.error.HTTPError) else None},separators=(',',':')),file=sys.stderr)
 sys.exit(1)
`;
export function sizingHealthProbeSpec(remaining){
 assert(Number.isFinite(remaining)&&remaining>5000&&remaining<=600000,'local health probe has no bounded time reserve');
 const socketMs=Math.floor(Math.min(60000,remaining-5000));
 return {argv:['--kill-after=1s',((socketMs+4000)/1000).toFixed(3)+'s','/usr/bin/python3','-I','-B','-c',healthProbe,String(socketMs)],
  socketMs,maxBuffer:131072};
}
export function collectSizingHealthProcess(child,{guard=()=>{},limit=131072,interval=2000,kill=signal=>process.kill(-child.pid,signal)}={}){
 return new Promise((resolve,reject)=>{
  const out=[],err=[];let length=0,error,killer,timer;const started=performance.now();
  const cancel=reason=>{if(error)return;error=reason;try{kill('SIGTERM');}catch(e){if(e.code!=='ESRCH')error=e;}
   killer=setTimeout(()=>{try{kill('SIGKILL');}catch(e){if(e.code!=='ESRCH')error=e;}},1000);};
  child.stdout.on('data',chunk=>{length+=chunk.length;if(length>limit)cancel(new Error('independent local health byte ceiling'));else out.push(chunk);});
  child.stderr.on('data',chunk=>{if(err.reduce((n,b)=>n+b.length,0)<1024)err.push(chunk.subarray(0,1024));});
  child.on('error',e=>{error??=e;});
  child.on('close',(code,signal)=>{clearInterval(timer);clearTimeout(killer);
   if(error)reject(error);else if(code!==0)reject(Object.assign(new Error('health child failed'),{code,signal,stderr:Buffer.concat(err).toString()}));
   else resolve({stdout:Buffer.concat(out).toString(),parentElapsedMs:Math.floor(performance.now()-started)});
  });
  const check=()=>{try{guard();}catch(e){cancel(e);}};timer=setInterval(check,interval);check();
 });
}
async function executeSizingHealthProbe(_file,argv,opts){
 const child=spawn('/usr/bin/timeout',argv,{env,cwd:'/',stdio:['ignore','pipe','pipe'],detached:true});
 return collectSizingHealthProcess(child,{guard:opts.guard,limit:opts.maxBuffer});
}
export async function readSizingHealthProbe(remaining,{run=executeSizingHealthProbe,guard=()=>{}}={}){
 const spec=sizingHealthProbeSpec(remaining);let stdout;
 const startedAtMs=Date.now();
 try{({stdout}=await run('/usr/bin/timeout',spec.argv,{env,encoding:'utf8',maxBuffer:spec.maxBuffer,guard}));}
 catch(error){
  let child;try{if(typeof error.stderr==='string'&&Buffer.byteLength(error.stderr)<=1024)child=JSON.parse(error.stderr);}catch{}
  const kinds=['TimeoutError','TimeoutExpired','HTTPError','URLError','JSONDecodeError','ValueError','OSError','Error'];
  const reasons=['health observation has no reserve','health status differs','health byte ceiling','health unavailable status differs','worker metadata has no health reserve','worker metadata query refused','health elapsed deadline','worker metadata timeout','bounded witness subprocess timeout','summary chain has no health reserve','summary chain query refused','HTTP timeout','HTTP status','invalid JSON','transport error'];
  const valid=child?.format==='pow-amo-health-transport-refusal-v1'&&kinds.includes(child.errorType)&&reasons.includes(child.reason);
  const refused=new Error('independent local health probe refused');
  healthTransports.set(refused,{elapsedMs:Math.max(0,Date.now()-startedAtMs),exitCode:Number.isSafeInteger(error.code)&&error.code>=0&&error.code<=255?error.code:null,
   signal:['SIGTERM','SIGKILL','SIGABRT','SIGSEGV'].includes(error.signal)?error.signal:null,
   timedOut:error.code===124||error.code==='ETIMEDOUT'||(valid&&['worker metadata timeout','bounded witness subprocess timeout','HTTP timeout'].includes(child.reason)),
   errorType:valid?child.errorType:'Error',reason:valid?child.reason:'transport error',
   httpStatus:valid&&Number.isSafeInteger(child.httpStatus)&&child.httpStatus>=100&&child.httpStatus<=599?child.httpStatus:null});
  throw refused;
 }
 assert(Buffer.byteLength(stdout)<=spec.maxBuffer,'unbounded independent health output');
 const value=JSON.parse(stdout);
 const keys=value&&Object.keys(value).sort().join(',');
 assert(value&&(keys==='payload,probeElapsedMs'||(keys==='payload,probeElapsedMs,summaryChain'&&hasTwoBlockSummaryGap(value.payload)&&
  value.summaryChain&&Object.keys(value.summaryChain).sort().join(',')==='closingTipHash,openingTipHash,summaryHash,summaryHeight'&&
  [value.summaryChain.closingTipHash,value.summaryChain.openingTipHash,value.summaryChain.summaryHash].every(hash)&&
  Number.isSafeInteger(value.summaryChain.summaryHeight))||(keys==='payload,probeElapsedMs,workerAdvance'&&['canonical-tip-deferred','idle'].includes(value.payload?.checks?.worker?.phase)))&&Number.isSafeInteger(value.probeElapsedMs)&&
  value.probeElapsedMs>=0&&value.probeElapsedMs<=spec.socketMs,'independent local health probe deadline differs');
 return value;
}
async function health(expected){
 const value=await awaitSizingHealth(async deadline=>{
  const observed=resources(),identities=services();if(expected)assert(equal(identities,expected),'production service identity changed');
  const remaining=Math.floor(deadline-performance.now());assert(remaining>0,'normal block transition exceeded documented 600s');
  const probe=await readSizingHealthProbe(remaining,{guard:()=>{resources();const current=services();assert(equal(current,identities),'production service identity changed during health probe');}});
  if(probe.probeElapsedMs>=6000)console.log(JSON.stringify({kind:'sizing-health-probe',at:new Date().toISOString(),elapsedMilliseconds:probe.probeElapsedMs,publicationAuthority:false}));
  return {identities,resources:observed,...probe};
 });
 return {identities:value.identities,resources:value.resources};
}
export function sizingRpcSpec(method,args){
 assert(Array.isArray(args));
 if(method==='getblockchaininfo')assert(args.length===0);
 else if(method==='getblockhash')assert(args.length===1&&Number.isSafeInteger(args[0])&&args[0]>=977229&&args[0]<=978700);
 else if(method==='getblock')assert(args.length===2&&hash(args[0])&&[0,1].includes(args[1]));
 else if(method==='getrawtransaction')assert((args.length===2||args.length===3&&args[1]===true&&hash(args[2]))&&hash(args[0])&&typeof args[1]==='boolean');
 else assert.fail('RPC outside fixed sizing read catalog');
 return {argv:['--kill-after=2s','30s','bitcoin-cli','-conf=/etc/bitcoin/bitcoin.conf',method,...args.map(String)],
  json:method==='getblockchaininfo'||method==='getblock'&&args[1]===1||method==='getrawtransaction'&&args[1]===true,
  maxBuffer:method==='getblock'?9000000:8*M};
}
export function decodeSizingRpcResult(spec,stdout){const raw=stdout.trim();return spec.json?JSON.parse(raw):raw;}
async function rpc(method,args){
 const spec=sizingRpcSpec(method,args);
 const {stdout}=await exec('/usr/bin/timeout',spec.argv,{env,encoding:'utf8',timeout:33000,maxBuffer:spec.maxBuffer,killSignal:'SIGKILL'});
 return decodeSizingRpcResult(spec,stdout);
}
async function readback(){
 const {stdout}=await exec(node,[entry,'readback',authoritySha,invocation,planSha,resultSha],
  {env:{PATH:'/usr/bin:/bin',LC_ALL:'C',TZ:'UTC'},encoding:'utf8',timeout:300000,maxBuffer:65536,killSignal:'SIGKILL'});
 return JSON.parse(stdout);
}
export async function main(){
 const runStarted=performance.now();
 const [mode,pin,closurePin,heightText,blockHash]=process.argv.slice(2);assert(['inspect','check','measure'].includes(mode)&&hash(pin));
 assert(process.getuid()===0&&process.getgid()===0&&hostname().split('.')[0]==='pow-bitcoin-01');
 assert(fs.realpathSync(process.execPath)===node&&fileURLToPath(import.meta.url)===root+'/'+filename);
 assert(process.execArgv.length===0,'preserved engine verifier requires an unmodified Node environment');
 assert(sha(bytes(node,256*M))===nodeSha);const closure=captureSizingClosure(root,pin);
 if(mode==='inspect'){assert(process.argv.length===4);return {mode,...closure,publicationAuthority:false};}
 assert(hash(closurePin)&&closure.sha256===closurePin,'independently reviewed sizing closure required');
 if(mode==='check')assert(process.argv.length===5);else assert(process.argv.length===7&&/^[0-9]{6}$/u.test(heightText)&&hash(blockHash));
 const initial=await health(),verifiedReadback=await readback();
 const old=await import(pathToFileURL(legacy+'/deploy/amo-expanded-liquidity-replay/preflight.mjs').href);
 const sources=await old.openSources(area+'/review-pending-source-manifest.json',manifestSha);
 const {measureHistoricalSizing,authenticateSizingPrefix}=await import('./sizing.mjs');
 const {openSizingSessions}=await import('./sizing-session.mjs');
 const {readIndexTip,readDatabaseIdentity,SUFFIX_CENSUS_SQL}=await import('./preflight.mjs');
 // This small existing provenance input is provisioned and verified VPS-only;
 // no historical payload is embedded in, emitted by, or copied with this source.
 const origin=bytes(workspace+'/sizing-origin.json',65536,true);assert(sha(origin)===originSha);
 const prefix={prefixBytes:bytes(area+'/e60-replay-split-state/runs/'+invocation+'/qualification.bin',128*M,true),prefixSha256:prefixSha,
  originBytes:origin,originSha256:originSha,authoritySha256:authoritySha};
 const authenticated=authenticateSizingPrefix({...prefix,readback:verifiedReadback});
 assert(equal(authenticated.qualification.sourceBinding,sources.binding),'retained engine source differs');
 const sessions=await openSizingSessions();let closing,abortReason,timer,healthTask,healthPending=false;
 const cancel=()=>closing??=sessions.cancel(abortReason??new Error('sizing owner cancelled'));
 const abort=reason=>{if(!abortReason){abortReason=reason;console.error(JSON.stringify({kind:'sizing-first-cancellation',at:new Date().toISOString(),elapsedMilliseconds:Math.floor(performance.now()-runStarted),reason:reason.message.slice(0,400),sourceManifestSha256:pin,sizingSourceSha256:closurePin,publicationAuthority:false}));}void cancel().catch(()=>{});};
 const signal=()=>abort(new Error('operator cancelled sizing'));process.on('SIGTERM',signal);process.on('SIGINT',signal);
 const check=()=>{if(abortReason)throw abortReason;};
 try{
  const openingDeadline=performance.now()+60000;let index;
  const openingTimer=setTimeout(()=>abort(new Error('opening Core/index alignment exceeded 60s')),60000);
  try{for(let attempt=0;attempt<20;attempt++){
   check();assert(performance.now()<openingDeadline,'opening Core/index alignment exceeded 60s');
   const opening=await rpc('getblockchaininfo',[]),observed=await readIndexTip(sessions.client),last=await rpc('getblockchaininfo',[]);
   check();assert(performance.now()<openingDeadline,'opening Core/index alignment exceeded 60s');
   assert(opening.chain==='main'&&opening.initialblockdownload===false&&last.blocks===last.headers,'Core readiness changed');
   if(opening.blocks===observed.height&&last.blocks===observed.height&&opening.bestblockhash===observed.hash&&last.bestblockhash===observed.hash){index=observed;break;}
   await new Promise(resolve=>setTimeout(resolve,2000));
  }}finally{clearTimeout(openingTimer);}
  assert(index,'opening Core/index not aligned within bounded samples');
  const identity=await readDatabaseIdentity(sessions.client,sessions.readPeer);assert(equal(identity,authenticated.qualification.databaseIdentity),'historical DB identity differs');
  const selected=mode==='check'?index:{height:Number(heightText),hash:blockHash};
  assert(selected.height>authenticated.qualification.tip.height&&selected.height<=index.height&&index.height-selected.height<=256);
  assert(await rpc('getblockhash',[selected.height])===selected.hash,'selected historical hash differs');
  if(mode==='check'){
   const census=(await sessions.client.query(SUFFIX_CENSUS_SQL,[977229,selected.height])).rows[0];
   await health(initial.identities);return {mode,selected,closure,sourceBinding:sources.binding,databaseIdentity:identity,prefixCounters:authenticated.counters,census,resources:initial.resources,publicationAuthority:false,nativeFramesRead:0};
  }
  timer=setInterval(()=>{if(healthPending)return;healthPending=true;healthTask=health(initial.identities).catch(abort).finally(()=>{healthPending=false;});},15000);timer.unref();
  const verify=async()=>{check();await health(initial.identities);return captureSizingClosure(root,pin).sha256;};
  const out=await measureHistoricalSizing({...sessions,rpc:async(...args)=>{check();return rpc(...args);},sources,selected,prefix,
   readPrefixReadback:readback,sizingSource:{sha256:closurePin,verify},onProgress:row=>{check();console.log(JSON.stringify({kind:'sizing-progress',...row}));}});
  clearInterval(timer);await healthTask;check();await health(initial.identities);check();return out;
 }catch(error){throw abortReason??error;}finally{
  clearInterval(timer);const closed=await(closing??=sessions.close());
  process.removeListener('SIGTERM',signal);process.removeListener('SIGINT',signal);
  console.log(JSON.stringify({kind:'sizing-owned-closure',...closed,publicationAuthority:false}));
 }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main().then(out=>console.log(JSON.stringify(out))).catch(error=>{
 console.error(JSON.stringify({kind:'sizing-refused',reason:error.message,publicationAuthority:false}));process.exitCode=1;
});
