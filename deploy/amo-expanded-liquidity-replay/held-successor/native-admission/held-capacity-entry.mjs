/** Exact rollback-only capacity child. No writer, approval or mode selector. */
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {registerHooks} from 'node:module';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual as equal} from 'node:util';
import {PROFILE} from './profile.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex'),pin=x=>typeof x==='string'&&/^[a-f0-9]{64}$/u.test(x);
function need(ok,why){if(!ok)throw Error('Held capacity: '+why);}
function protectedBytes(file,digest,limit=2*1024**2){
 const gid=file.startsWith(PROFILE.stage+'/')?986:0;
 for(let dir=path.dirname(file);;dir=path.dirname(dir)){const s=fs.lstatSync(dir);need(s.isDirectory()&&s.uid===0&&!(s.mode&0o022)&&fs.realpathSync(dir)===dir,'source parent changed');if(dir==='/')break;}
 const fd=fs.openSync(file,fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW|fs.constants.O_NONBLOCK);
 try{const a=fs.fstatSync(fd,{bigint:true});need(a.isFile()&&a.uid===0n&&a.gid===BigInt(gid)&&a.nlink===1n&&!(a.mode&0o022n)&&a.size>0n&&a.size<=BigInt(limit),'protected file custody differs');
  const raw=fs.readFileSync(fd);const same=s=>['dev','ino','mode','uid','gid','nlink','size','mtimeNs','ctimeNs'].every(k=>s[k]===a[k]);
  need(raw.length===Number(a.size)&&same(fs.fstatSync(fd,{bigint:true}))&&same(fs.lstatSync(file,{bigint:true}))&&(!digest||sha(raw)===digest),'protected file changed');return raw;
 }finally{fs.closeSync(fd);}
}
function command(exe,args,limit=2*1024**2,timeout=60000){return execFileSync(exe,args,{cwd:'/',env:{PATH:'/usr/bin:/bin',HOME:'/root',LC_ALL:'C',TZ:'UTC',INVOCATION_ID:process.env.INVOCATION_ID},timeout,maxBuffer:limit,stdio:['ignore','pipe','pipe']});}
function oneJournal(...terms){const rows=command('/usr/bin/journalctl',['--quiet','--no-pager','--all','-o','json','-n','2','_UID=0',...terms],256*1024,12000).toString().trim().split('\n').filter(Boolean).map(JSON.parse);need(rows.length===1,'ambiguous actual qualifier journal');return rows[0];}
function lock(pathname,pid,mode){
 const st=fs.lstatSync(pathname,{bigint:true});need(st.isFile()&&st.nlink===1n&&!(st.mode&0o022n)&&fs.realpathSync(pathname)===pathname,'coordination lock custody differs');
 const major=(st.dev>>8n&4095n)|(st.dev>>32n&~4095n),minor=(st.dev&255n)|(st.dev>>12n&4294967040n);
 const matches=fs.readFileSync('/proc/locks','utf8').split('\n').map(v=>v.trim().split(/\s+/u)).filter(v=>{if(v.length!==8||v[1]!=='FLOCK'||v[2]!=='ADVISORY'||v[6]!=='0'||v[7]!=='EOF')return false;const p=v[5].split(':');return p.length===3&&BigInt('0x'+p[0])===major&&BigInt('0x'+p[1])===minor&&BigInt(p[2])===st.ino;});
 need(mode==='WRITE'?matches.length===1&&matches[0][3]===mode&&matches[0][4]===pid:matches.some(v=>v[3]==='READ'&&v[4]===pid)&&matches.every(v=>v[3]==='READ'),'actual owner coordination lock missing');
}
async function main(){
 const [inv,requestSha]=process.argv.slice(2),child=process.env.INVOCATION_ID;
 need(process.argv.length===4&&/^[a-f0-9]{32}$/u.test(inv??'')&&/^[a-f0-9]{32}$/u.test(child??'')&&inv!==child&&pin(requestSha)&&process.getuid()===0&&process.getgid()===0&&process.execPath===PROFILE.node&&process.execArgv.length===0&&fs.realpathSync('/proc/self/exe')===PROFILE.node,'actual native child identity required');
 need(command('/usr/bin/hostname',['-s'],128,3000).toString().trim()==='pow-bitcoin-01'&&fs.readFileSync('/proc/sys/kernel/random/boot_id','utf8').trim().replaceAll('-','')===PROFILE.bootId,'host or boot differs');
 protectedBytes(PROFILE.node,PROFILE.nodeSha256,256*1024**2);
 for(const [file,digest]of Object.entries(PROFILE.dependencies))protectedBytes(file,digest);
 const load=relative=>import(pathToFileURL(PROFILE.replayRoot+'/'+relative).href);
 const [{canonical},pf,{openQualificationSessions},{measureHeldPreparedCapacity},{readCensusRows,validateCensusRow}]=await Promise.all([
  load('held-successor/native-provider/replay.mjs'),load('preflight.mjs'),load('held-successor/native-provider/sessions.mjs'),load('held-successor/activation/physical-capacity.mjs'),load('held-successor/activation/chunk-proof.mjs')]);
 const helper=async name=>{const p=PROFILE.helpers[name];protectedBytes(p.path,p.sha256);return import(pathToFileURL(p.path).href);};
 const [{heldNodeReadback},{corroborateHeldSupervisorLock},{stationaryIndex},{verifyHeldQualifierJournal}]=await Promise.all(['readback','lock','stationary','terminal'].map(helper));
 const folder=PROFILE.nativeRoot+'/held-rehearsal-'+inv,requestBytes=protectedBytes(folder+'/held-capacity-request.json',requestSha,65536),r=JSON.parse(requestBytes);
 need(requestBytes.equals(canonical(r))&&r.format==='pow-amo-held-capacity-request-v1'&&r.publicationAuthority===false&&equal(r.sourceBinding,PROFILE.sourceBinding)&&r.releaseId===PROFILE.releaseId&&r.supervisorInvocationId===inv&&r.bootId===PROFILE.bootId&&pin(r.qualificationSha256)&&/^[a-f0-9]{32}$/u.test(r.qualifierInvocationId),'exact original owner capacity request differs');
 need(typeof r.sizeCapsulePath==='string'&&pin(r.sizeCapsuleSha256),'actual current size witness missing');
 const end=BigInt(r.endMonotonicNs),deadline=()=>need(process.hrtime.bigint()<end,'original capacity phase expired');
 need(end-process.hrtime.bigint()>0n&&end-process.hrtime.bigint()<=900n*1000000000n,'finite original phase required');
 const unit='proofofwork-amo-held-capacity-'+PROFILE.sourceBinding.sourceCommit.slice(0,8)+'-'+r.attempt+'.service';
 function owner(){deadline();need(fs.readFileSync('/proc/self/cgroup','utf8').trim()==='0::/system.slice/'+unit&&command('/usr/bin/systemctl',['show',unit,'--value','-p','InvocationID'],128,4000).toString().trim()===child,'actual capacity child changed');
  need(corroborateHeldSupervisorLock({invocationId:inv,pid:r.supervisorPid,startTicks:r.supervisorStartTicks})===true,'exact owner missing');
  lock('/run/proofofwork-audit29-ops.lock',r.supervisorPid,'WRITE');lock('/data/proofofwork-postgres-backups/logical/.proofofwork-postgres-logical-backup.lock',r.supervisorPid,'READ');
  need(!fs.existsSync(folder+'/rollback-writer-permit.json'),'writer already armed');
  const phase=JSON.parse(protectedBytes(folder+'/held-phase-size.json',undefined,65536));need(phase.phase==='size'&&phase.publicationAuthority===false&&String(BigInt(phase.phaseDeadlineMonoMs)*1000000n)===r.endMonotonicNs,'original owner size phase changed');return true;
 }
 owner();
 const sizeEntry=PROFILE.nativeRoot+'/private-current-cold-v1/held_entry.py';
 function sizeWitness(){
  protectedBytes(sizeEntry,PROFILE.cold.entrySha256);
  const v=JSON.parse(command('/usr/bin/python3',['-I','-B',sizeEntry,'inspect-size',PROFILE.cold.inventorySha256,inv],65536));
  const {sizeCapsulePath:ignoredPath,sizeCapsuleSha256:ignoredPin,...input}=r;
  need(v.format==='pow-amo-held-size-observer-readback-v1'&&v.ownerInvocationId===inv&&v.requestSha256===requestSha&&v.inputSha256===sha(canonical(input))&&
   v.capsuleSha256===r.sizeCapsuleSha256&&v.qualificationSha256===r.qualificationSha256&&v.holdSha256===r.holdSha256&&equal(v.tip,r.tip)&&v.publicationAuthority===false,
   'actual independently attached current size witness differs');return v;
 }
 const openingSize=sizeWitness();
 const unitQ=PROFILE.qualifierUnit,app=oneJournal('_BOOT_ID='+PROFILE.bootId,'_SYSTEMD_UNIT='+unitQ,'_SYSTEMD_INVOCATION_ID='+r.qualifierInvocationId,'--grep=held-readonly-rollback-evidence-complete'),manager=oneJournal('_BOOT_ID='+PROFILE.bootId,'_PID=1','UNIT='+unitQ,'INVOCATION_ID='+r.qualifierInvocationId,'MESSAGE_ID=7ad2d189f7e94e70a38c781354912448');
 const originalRequest=protectedBytes(folder+'/held-qualifier-request.json',undefined,65536),old=JSON.parse(originalRequest),claim=JSON.parse(protectedBytes(folder+'/held-qualifier-child.json',undefined,65536));
 need(['attempt','supervisorInvocationId','supervisorPid','supervisorStartTicks','supervisorSha256','bootId','holdSha256','authorizationSha256'].every(k=>old[k]===r[k])&&equal(old.tip,r.tip)&&claim.scopeSha256===sha(originalRequest)&&claim.invocationId===r.qualifierInvocationId&&claim.supervisorInvocationId===inv&&app._EXE===PROFILE.node&&app._CMDLINE===[PROFILE.node,PROFILE.qualifierEntry,inv,sha(originalRequest)].join(' '),'actual qualifier request/claim/executable differs');
 verifyHeldQualifierJournal({app:[app],manager:[manager],boot:PROFILE.bootId,inv:r.qualifierInvocationId,receiptSha256:r.qualificationSha256,holdSha256:r.holdSha256,tip:r.tip,count:r.tip.height-977229});
 const raw=protectedBytes(folder+'/held-rollback-evidence.json',r.qualificationSha256,128*1024**2);
 // Run the exact separately typed official reader at the original staged base.
 // Its top-level SQL reads and every relative dependency retain their real path;
 // only this one pinned module URL receives the independently reviewed source.
 const readerSource=protectedBytes(PROFILE.helpers.reader.path,PROFILE.helpers.reader.sha256);
 const readerUrl=pathToFileURL(PROFILE.replayRoot+'/publish.mjs').href+'?held-capacity-reader='+PROFILE.helpers.reader.sha256;
 const imports=new Set(['node:fs','node:util','./qualification-segments.mjs','./publication-input.mjs','./offlock/session-adoption.mjs','./limits.mjs',
  '../../server/db/native-transition-storage.mjs','../../server/work-amo-expanded-liquidity.mjs','./qualify.mjs','./relations.mjs','./records.mjs',
  '../work-batch-replay/preflight.mjs','../../server/work-amo-v5.mjs','./storage.mjs']);
 const hooks=registerHooks({resolve(specifier,context,next){if(context.parentURL===readerUrl)need(imports.has(specifier),'unreviewed official held reader dependency');return next(specifier,context);},
  load(url,context,next){return url===readerUrl?{format:'module',source:readerSource,shortCircuit:true}:next(url,context);}});
 let readHeldRollbackEvidence;try{({readHeldRollbackEvidence}=await import(readerUrl));}finally{hooks.deregister();}
 const q=readHeldRollbackEvidence(raw,r.qualificationSha256,r.holdSha256);
 need(q.format==='work-amo-held-rollback-evidence-v1'&&q.rollbackOnly===true&&q.qualified===false&&q.publishAdmission===false&&q.publicationAuthority===false&&equal(q.sourceBinding,PROFILE.sourceBinding)&&equal(q.tip,r.tip)&&q.holdSha256===r.holdSha256&&q.attempt===r.attempt,'genuine exact held wire differs');
 const terminal=JSON.parse(app.MESSAGE);need(pin(terminal.generationSha256),'new actual qualifier generation terminal required');
 const generationBytes=protectedBytes(folder+'/held-original-generation.json',terminal.generationSha256,2*1024**2),generation=JSON.parse(generationBytes);
 need(generationBytes.equals(canonical(generation))&&generation.format==='pow-amo-held-original-generation-v1'&&generation.publicationAuthority===false&&generation.qualificationSha256===r.qualificationSha256&&generation.qualifierInvocationId===r.qualifierInvocationId&&generation.supervisorInvocationId===inv&&generation.holdSha256===r.holdSha256&&equal(generation.tip,q.tip)&&equal(generation.sourceBinding,q.sourceBinding),'new completed generation sidecar provenance differs');
 const c=PROFILE.census,croot=PROFILE.nativeRoot+'/private-current-chunk-census-v1';protectedBytes(croot+'/chunk_entry.py',c.entrySha256);
 const opened=JSON.parse(command('/usr/bin/python3',['-I','-B',croot+'/chunk_entry.py','inspect-proof',c.runtimeSha256,c.invocationId,c.planSha256,c.resultSha256]));
 const header=opened.header;need(opened.format==='pow-amo-completed-chunk-census-readback-v1'&&opened.publicationAuthority===false&&opened.resultSha256===c.resultSha256&&opened.seedReplayInvocationId===PROFILE.privateReplayInvocationId&&header.preparedRoot===PROFILE.preparedRoot&&equal(header.sourceBinding,q.sourceBinding),'completed corrected-wire prefix differs');
 const rows=readCensusRows(header,(key,origin)=>protectedBytes(croot+'/runs/'+(origin??c.invocationId)+'/pieces/'+key+'.gz',key,16*1024**2));
 if(q.tip.height===header.selected.height)need(r.tail===null&&q.tip.hash===header.selected.hash,'unexpected zero-advance tail');
 else {
  need(r.tail&&q.tip.height-header.selected.height>0&&q.tip.height-header.selected.height<=16,'actual short held tail required');
  const entry=PROFILE.nativeRoot+'/private-current-cold-v1/held_entry.py';protectedBytes(entry,PROFILE.cold.entrySha256);
  const t=JSON.parse(command('/usr/bin/python3',['-I','-B',entry,'inspect-tail',PROFILE.cold.inventorySha256,r.tail.planSha256,r.tail.capsulePath,r.tail.capsuleSha256,inv]));
  need(t.format==='pow-amo-held-tail-census-v1'&&t.completed===true&&t.measuredWhileHeld===true&&t.publicationAuthority===false&&equal(t.sourceBinding,q.sourceBinding)&&equal(t.before,header.selected)&&equal(t.tip,q.tip)&&t.qualificationSha256===r.qualificationSha256&&t.holdSha256===r.holdSha256&&t.preparedRoot===PROFILE.preparedRoot&&equal(t.chunkCatalog,header.chunkCatalog),'genuine held physical tail differs');
  const part=t.piece,expected=folder+'/held-cold-tail-'+r.tail.planSha256+'.rows.json.gz';need(part.path===expected&&pin(part.sha256)&&part.decodedBytes>0&&part.decodedBytes<=16*1024**2,'bounded original held tail piece required');
  const {gunzipSync}=await import('node:zlib'),packed=protectedBytes(expected,part.sha256,16*1024**2),decoded=gunzipSync(packed,{maxOutputLength:part.decodedBytes+1,info:true});
  need(packed.length===part.encodedBytes&&decoded.buffer.length===part.decodedBytes&&decoded.engine.bytesWritten===packed.length,'tail compressed boundary differs');
  const values=JSON.parse(decoded.buffer),digest=createHash('sha256');need(Array.isArray(values)&&values.length===q.tip.height-header.selected.height&&canonical(values).equals(decoded.buffer),'tail row bytes differ');
  for(const v of values){validateCensusRow(v);need(v.height===977230+rows.length,'tail row gap');digest.update(canonical(v));rows.push(v);}need(digest.digest('hex')===t.rowsSha256,'tail row digest differs');
 }
 const sessions=await openQualificationSessions();let physical;
 try{
  const readback=heldNodeReadback({holdSha256:r.holdSha256,attempt:r.attempt}),rpc=pf.coreRpc(process.env);
  const verify=async()=>{owner();await stationaryIndex({tip:r.tip,holdSha256:r.holdSha256,readHold:readback.readHold,readUnits:readback.readUnits,readIndexedTip:()=>pf.readIndexTip(sessions.freshClient),coreRpc:rpc,deadline});owner();return true;};
  await verify();await pf.verifySourceBinding(PROFILE.sourceManifest,PROFILE.sourceBinding.sourceManifestSha256,PROFILE.sourceBinding,'active');
  await sessions.client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
  try{need(equal(await pf.readDatabaseIdentity(sessions.client,sessions.readPeer),q.databaseIdentity),'actual DB incarnation differs');
   physical=await measureHeldPreparedCapacity({client:sessions.client,qualification:q,qualificationSha256:r.qualificationSha256,physicalGeneration:generation.physicalGeneration,censusRows:rows,censusHeader:header,qualificationFileBytes:raw.length,checkDeadline:deadline,verifyHeldOwner:verify});
  }finally{await sessions.client.query('ROLLBACK');}
  await verify();
 }finally{await sessions.close();}
 need(equal(sizeWitness(),openingSize),'current size witness changed');owner();const bytes=canonical(physical),file=folder+'/held-physical-census.json';const fd=fs.openSync(file,fs.constants.O_WRONLY|fs.constants.O_CREAT|fs.constants.O_EXCL|fs.constants.O_NOFOLLOW,0o600);try{fs.writeFileSync(fd,bytes);fs.fsyncSync(fd);}finally{fs.closeSync(fd);}
 const dir=fs.openSync(folder,fs.constants.O_RDONLY|fs.constants.O_DIRECTORY|fs.constants.O_NOFOLLOW);try{fs.fsyncSync(dir);}finally{fs.closeSync(dir);}
 owner();process.stdout.write(JSON.stringify({phase:'held-capacity-census-complete',proofSha256:sha(bytes),qualificationSha256:r.qualificationSha256,holdSha256:r.holdSha256,tip:r.tip,publicationAuthority:false})+'\n');
}
main().catch(error=>{process.stderr.write(JSON.stringify({phase:'held-capacity-census-refused',reasonSha256:sha(String(error?.message??error)),publicationAuthority:false})+'\n');process.exitCode=1;});
