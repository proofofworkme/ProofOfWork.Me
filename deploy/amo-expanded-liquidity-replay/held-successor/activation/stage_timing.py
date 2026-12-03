"""Actual metadata-only stage timing under the read-only native timing producer.

Payloads remain in their original completed inodes. Only distinct timing records
are created under the approved isolated scratch namespace; none are writer seals.
"""
import hashlib,json,os,re,stat,subprocess,sys,time,types
from pathlib import Path
BASE=Path('/data/amo-implementation-tests-20261201-xm9w4mzq')
NODE=Path('/opt/node-v24.18.0-linux-x64/bin/node')
NODE_SHA='41a74efb34cbde5c7632cdac0cf8bd1a14d0b8d73dc1e82755014d9a9ce70f5c'
REL='deploy/amo-expanded-liquidity-replay/held-successor/native-provider/replay.mjs'
ENV={'PATH':'/usr/bin:/bin','LC_ALL':'C','TZ':'UTC'}
def need(ok,why):
    if not ok:raise ValueError(why)
def sha(raw):return hashlib.sha256(raw).hexdigest()
def canonical(v):return (json.dumps(v,sort_keys=True,separators=(',',':'),ensure_ascii=True,allow_nan=False)+'\n').encode('ascii')
def pin(v,n=64):return type(v) is str and re.fullmatch('[a-f0-9]{'+str(n)+'}',v) is not None

def protected(path,pin_value,limit,group=0):
    path=Path(path);need(path.is_absolute() and path.resolve(strict=True)==path and pin(pin_value),'Exact protected timing source required')
    for parent in path.parents:
        s=parent.lstat();need(parent.resolve(strict=True)==parent and stat.S_ISDIR(s.st_mode) and s.st_uid==0 and not s.st_mode&0o022,'Timing ancestor changed')
    with os.fdopen(os.open(path,os.O_RDONLY|os.O_NOFOLLOW|os.O_NONBLOCK|os.O_CLOEXEC|os.O_NOATIME),'rb') as f:
        s=os.fstat(f.fileno());need(stat.S_ISREG(s.st_mode) and s.st_uid==0 and s.st_gid==group and s.st_nlink==1 and not s.st_mode&0o022 and 0<s.st_size<=limit,'Timing source custody differs')
        raw=f.read(s.st_size+1);need(len(raw)==s.st_size and s==os.fstat(f.fileno())==path.lstat() and sha(raw)==pin_value,'Timing source bytes changed');return raw

def run_json(argv,limit,timeout):
    raw=subprocess.run(argv,check=True,stdout=subprocess.PIPE,stderr=subprocess.PIPE,timeout=timeout,env=ENV,cwd='/').stdout
    need(0<len(raw)<=limit,'Timing reader output exceeded bound');return json.loads(raw)

def measure_stage(*,kernel,codec,profile,opened,input_rows,metadata_root,guard,reopen):
    """Exact inode checks and durable metadata primitives from prepared_stage."""
    started=time.monotonic_ns();h=opened['header'];root=Path(h['preparedRoot']);target=Path(metadata_root)
    root_stat=kernel.protected_dir(root);need(root_stat.st_dev==64514 and guard() is True,'Actual data filesystem observer required')
    need(target.parent==BASE and target.name=='stage-timing-'+profile['sourceBinding']['sourceCommit'][:12]+'-'+profile['invocationId'],
         'Measurement metadata namespace differs')
    kernel.protected_dir(BASE);target.mkdir(mode=0o700);kernel.protected_dir(target,root_stat.st_dev)
    source={'format':'pow-amo-stage-timing-source-v1','sourceBinding':profile['sourceBinding'],'preparationSha256':profile['current']['qualificationSha256'],
            'databaseIdentitySha256':profile['databaseIdentitySha256'],'publicationAuthority':False}
    need(type(input_rows) is list and len(input_rows)==h['frames'] and profile['sourceBinding']==h['sourceBinding'] and profile['current']==h['replay'],
         'Actual source-bound current timing rows differ')
    def rows():return codec.read_rows(h,profile['read_piece'])
    records=[];wire=allocated=0
    for row,record in zip(input_rows,rows(),strict=True):
        need(guard() is True,'Timing observer withdrew')
        need(row['height']==record['height'] and row['hash']==record['hash'] and row['rowSha256']==record['rowSha256'] and
             row['newNativeSha256']==record['newNativeSha256'] and row['newNativeBytes']==record['newNativeBytes'] and
             pin(row['currentMainRowSha256']) and pin(row['previousBlockHash']),'Real native projection/census differs')
        spool=record['spool'];folder=root/spool['segment'];kernel.protected_dir(folder,root_stat.st_dev)
        payload=folder/spool['file'];kernel.file_identity(payload,spool,root_stat.st_dev)
        metadata={'format':'pow-amo-timing-compressed-frame-v1','releaseId':profile['releaseId'],'source':source,'height':row['height'],'blockHash':row['hash'],
          'nativeSha256':row['newNativeSha256'],'nativeBytes':row['newNativeBytes'],'compressedSha256':spool['sha256'],'compressedBytes':spool['bytes'],
          'allocatedBytes':spool['allocatedBytes'],'publicationAuthority':False}
        file=target/(str(row['height'])+'-'+row['hash']+'.timing.json')
        key=kernel.write_exact(file,metadata,limit=8192,guard=guard)
        kernel.file_identity(payload,spool,root_stat.st_dev)
        records.append({'height':row['height'],'hash':row['hash'],'recordSha256':key,'file':file.name,'spool':spool})
        wire+=row['newNativeBytes'];allocated+=file.lstat().st_blocks*512
        need(wire<=128*1024**3 and allocated<=2048*8192,'Timing native/metadata bound exceeded')
    manifest={'format':'pow-amo-stage-timing-manifest-v1','source':source,'selected':h['selected'],'frames':records,'publicationAuthority':False}
    manifest_sha=kernel.write_exact(target/'timing-manifest.json',manifest,limit=2*1024**2,guard=guard)
    # Fresh reader has only protected manifest and independently reopened producers.
    again=reopen();need(again['header']==h and again['terminal']==opened['terminal'] and again['resultSha256']==opened['resultSha256'],'Timing producer changed')
    fresh=kernel.read_exact(target/'timing-manifest.json',manifest_sha,2*1024**2,root_stat.st_dev)
    need(fresh==manifest and set(p.name for p in target.iterdir())=={'timing-manifest.json'}|{r['file'] for r in records},'Timing metadata namespace differs')
    for projected,saved in zip(input_rows,fresh['frames'],strict=True):
        need(guard() is True,'Timing close observer withdrew');spool=saved['spool'];payload=root/spool['segment']/spool['file']
        kernel.protected_dir(payload.parent,root_stat.st_dev);kernel.file_identity(payload,spool,root_stat.st_dev)
        actual=kernel.read_exact(target/saved['file'],saved['recordSha256'],8192,root_stat.st_dev)
        need(actual=={'format':'pow-amo-timing-compressed-frame-v1','releaseId':profile['releaseId'],'source':source,'height':projected['height'],'blockHash':projected['hash'],
          'nativeSha256':projected['newNativeSha256'],'nativeBytes':projected['newNativeBytes'],'compressedSha256':spool['sha256'],'compressedBytes':spool['bytes'],
          'allocatedBytes':spool['allocatedBytes'],'publicationAuthority':False},'Independent timing metadata close differs')
        kernel.file_identity(payload,spool,root_stat.st_dev)
    need(guard() is True,'Timing source changed at close')
    return {'format':'work-amo-private-stage-timing-v1','sourceBinding':profile['sourceBinding'],'selected':h['selected'],'preparationSha256':profile['current']['qualificationSha256'],
      'censusResultSha256':opened['resultSha256'],'censusTerminal':opened['terminal'],'frames':len(records),'nativeWireBytes':wire,'metadataAllocatedBytes':allocated,
      'metadataRoot':str(target),'preparedRoot':str(root),'manifestSha256':manifest_sha,'observedMs':max(1,(time.monotonic_ns()-started+999999)//1000000),
      'independentMetadataCloseVerified':True,'payloadInodesPreserved':True,'qualified':False,'heldServices':False,'publicationAuthority':False}

def main(args):
    need(len(args)==4,'Exact parent timing lookup required');binding_path,binding_sha,plan_sha,inv=args
    need(pin(binding_sha) and pin(plan_sha) and pin(inv,32) and int(inv,16)>0 and os.getuid()==os.getgid()==0 and
         sys.flags.isolated and sys.flags.dont_write_bytecode and os.uname().nodename.split('.')[0]=='pow-bitcoin-01','Actual isolated native timing worker required')
    raw=protected(binding_path,binding_sha,65536);b=json.loads(raw);need(raw==canonical(b),'Noncanonical provider binding')
    native=Path(b['nativeRoot']);stage=Path('/opt/proofofwork-api-stage-'+b['releaseId']);provider=stage/REL
    need(Path(binding_path)==native/'private-current-provider-v1/binding.json' and b['publicationAuthority'] is False,'Wrong fixed timing provider')
    plan=json.loads(protected(native/'private-current-provider-v1/requests'/ (plan_sha+'.json'),plan_sha,65536))
    need(plan['format']=='pow-amo-current-preparation-timing-plan-v1' and plan['bindingSha256']==binding_sha and plan['publicationAuthority'] is False,'Wrong private timing plan')
    manifest_raw=protected(native/'review-pending-source-manifest.json',b['sourceBinding']['sourceManifestSha256'],2*1024**2);manifest=json.loads(manifest_raw)
    need(manifest['sourceCommit']==b['sourceBinding']['sourceCommit'] and manifest['sourceTree']==b['sourceBinding']['sourceTree'],'Wrong exact timing source manifest')
    source_stamps={}
    def source(relative):
        path=stage/relative;raw=protected(path,manifest['verifier'][relative],2*1024**2,986);source_stamps[path]=path.lstat();return raw
    own='deploy/amo-expanded-liquidity-replay/held-successor/activation/stage_timing.py'
    need(Path(__file__).resolve()==stage/own,'Actual staged timing helper required');source(own);protected(NODE,NODE_SHA,256*1024**2)
    need(sha(source(REL))==b['entrySha256'],'Timing provider source differs')
    def module(name,relative):
        mod=types.ModuleType(name);mod.__file__=str(stage/relative);exec(compile(source(relative),mod.__file__,'exec'),vars(mod));return mod
    kernel=module('exact_prepared_stage','deploy/amo-expanded-liquidity-replay/held-successor/activation/prepared_stage.py')
    codec=module('exact_chunk_census','deploy/amo-expanded-liquidity-replay/held-successor/native-admission/chunk_census.py')
    parent=str(os.getppid());unit='proofofwork-amo-preparation-timing-'+b['sourceBinding']['sourceCommit'][:8]+'.service';started=time.monotonic();birth=None
    def guard():
        nonlocal birth
        need(time.monotonic()-started<900 and not Path('/run/proofofwork-search-release.hold').exists(),'Timing stop/hold bound crossed')
        rows=subprocess.run(['/usr/bin/systemctl','show',unit,'--property=MainPID,InvocationID,ActiveState,SubState,ControlGroup'],check=True,stdout=subprocess.PIPE,stderr=subprocess.PIPE,timeout=4,env=ENV).stdout.decode().splitlines()
        actual=dict(line.split('=',1) for line in rows)
        need(actual=={'MainPID':parent,'InvocationID':inv,'ActiveState':'active','SubState':'running','ControlGroup':'/system.slice/'+unit},'Actual timing parent PID1 changed')
        need(Path('/proc/'+parent+'/exe').resolve()==NODE and Path('/proc/'+parent+'/cmdline').read_bytes().split(b'\0')==
          [os.fsencode(v) for v in (str(NODE),str(provider),'timing',binding_path,binding_sha,plan_sha)]+[b''] and
          Path('/proc/self/cgroup').read_text().strip()=='0::/system.slice/'+unit,'Actual timing parent command or cgroup differs')
        current=Path('/proc/'+parent+'/stat').read_text().rsplit(')',1)[1].split()[19];need(birth is None or birth==current,'Timing parent birth changed');birth=current
        need(all(p.lstat()==s for p,s in source_stamps.items()),'Timing source inode changed');return True
    guard();current=plan['current'];c=plan['census'];croot=native/'private-current-chunk-census-v1'
    def open_census():
        guard();protected(croot/'chunk_entry.py',c['entrySha256'],2*1024**2)
        result=run_json(['/usr/bin/python3','-I','-B',str(croot/'chunk_entry.py'),'inspect-proof',c['runtimeSha256'],c['invocationId'],c['planSha256'],c['resultSha256']],2*1024**2,60)
        need(result['format']=='pow-amo-completed-chunk-census-readback-v1' and result['resultSha256']==c['resultSha256'] and result['publicationAuthority'] is False and
          result['wholePreparedTreeVerified'] is False and result['header']['replay']==current and result['header']['sourceBinding']==b['sourceBinding'],'Actual census timing source differs');return result
    opened=open_census();projected=run_json([str(NODE),str(provider),'stage-input',binding_path,binding_sha,current['invocationId'],current['planSha256'],current['resultSha256']],2*1024**2,60)
    need(projected['format']=='pow-amo-current-stage-timing-input-v1' and projected['sourceBinding']==b['sourceBinding'] and projected['selected']==opened['header']['selected'] and
      projected['preparationSha256']==current['qualificationSha256'] and projected['resultSha256']==current['resultSha256'] and projected['publicationAuthority'] is False,'Actual private preparation timing projection differs')
    h=opened['header'];origins={p['sha256']:(h['pieceRuns'][i] if h['format'].endswith('-v2') else c['invocationId']) for i,p in enumerate(h['pieces'])}
    profile={'sourceBinding':b['sourceBinding'],'releaseId':b['releaseId'],'invocationId':inv,'current':current,'databaseIdentitySha256':projected['databaseIdentitySha256'],
      'read_piece':lambda key:protected(croot/'runs'/origins[key]/'pieces'/(key+'.gz'),key,16*1024**2)}
    need(opened['header']['preparedRoot']==str(BASE/('prepared-stage-'+b['sourceBinding']['sourceCommit'][:12]+'-'+opened['seedReplayInvocationId'])),'Timing prepared root differs')
    result=measure_stage(kernel=kernel,codec=codec,profile=profile,opened=opened,input_rows=projected['rows'],metadata_root=BASE/('stage-timing-'+b['sourceBinding']['sourceCommit'][:12]+'-'+inv),guard=guard,reopen=open_census)
    final=run_json([str(NODE),str(provider),'stage-input',binding_path,binding_sha,current['invocationId'],current['planSha256'],current['resultSha256']],2*1024**2,60)
    need(final==projected and guard() is True,'Preparation changed during actual timing stage')
    result['observedMs']=max(1,int((time.monotonic()-started)*1000+1));return result

def inspect_metadata(args):
    need(len(args)==4,'Exact completed timing metadata lookup required');binding_path,binding_sha,inv,result_sha=args
    need(pin(binding_sha) and pin(result_sha) and pin(inv,32) and os.getuid()==os.getgid()==0,'Native completed timing lookup required')
    b=json.loads(protected(binding_path,binding_sha,65536));native=Path(b['nativeRoot']);stage=Path('/opt/proofofwork-api-stage-'+b['releaseId'])
    need(Path(binding_path)==native/'private-current-provider-v1/binding.json','Completed timing binding path differs')
    manifest=json.loads(protected(native/'review-pending-source-manifest.json',b['sourceBinding']['sourceManifestSha256'],2*1024**2))
    own='deploy/amo-expanded-liquidity-replay/held-successor/activation/stage_timing.py';need(Path(__file__).resolve()==stage/own,'Wrong completed metadata inspector')
    protected(stage/own,manifest['verifier'][own],2*1024**2,986)
    relative='deploy/amo-expanded-liquidity-replay/held-successor/activation/prepared_stage.py';raw=protected(stage/relative,manifest['verifier'][relative],2*1024**2,986)
    kernel=types.ModuleType('exact_prepared_stage');exec(compile(raw,str(stage/relative),'exec'),vars(kernel))
    result=json.loads(protected(native/'private-current-provider-v1/timing-runs'/inv/'timing.json',result_sha,2*1024**2));t=result['stage']
    need(result['format']=='work-amo-private-preparation-timing-v1' and result['invocationId']==inv and result['bindingSha256']==binding_sha and
      result['sourceBinding']==b['sourceBinding'] and result['publicationAuthority'] is False and t['format']=='work-amo-private-stage-timing-v1' and
      t['sourceBinding']==b['sourceBinding'] and t['publicationAuthority'] is False and t['heldServices'] is False,'Completed stage timing result differs')
    target=BASE/('stage-timing-'+b['sourceBinding']['sourceCommit'][:12]+'-'+inv);need(str(target)==t['metadataRoot'],'Completed metadata namespace differs')
    device=kernel.protected_dir(target).st_dev;need(device==64514,'Timing metadata moved from data filesystem')
    m=kernel.read_exact(target/'timing-manifest.json',t['manifestSha256'],2*1024**2,device)
    need(m['format']=='pow-amo-stage-timing-manifest-v1' and m['source']['sourceBinding']==b['sourceBinding'] and m['source']['preparationSha256']==t['preparationSha256'] and
      m['selected']==t['selected'] and len(m['frames'])==t['frames'] and m['publicationAuthority'] is False and
      set(p.name for p in target.iterdir())=={'timing-manifest.json'}|{r['file'] for r in m['frames']},'Independent timing manifest differs')
    prepared=Path(t['preparedRoot']);kernel.protected_dir(prepared,device)
    for r in m['frames']:
        need(r['file']==str(r['height'])+'-'+r['hash']+'.timing.json','Unbounded completed timing filename')
        d=kernel.read_exact(target/r['file'],r['recordSha256'],8192,device);spool=r['spool']
        need(d['format']=='pow-amo-timing-compressed-frame-v1' and d['source']==m['source'] and d['height']==r['height'] and d['blockHash']==r['hash'] and d['publicationAuthority'] is False,
          'Completed timing record differs')
        need(re.fullmatch('detached-spool-release-[a-f0-9]{12}-segment-[0-9]{3,4}-[0-9]{8}',spool['segment']) and
          spool['file']==str(r['height'])+'-'+r['hash']+'.jsonb.gz','Unbounded completed payload path')
        kernel.protected_dir(prepared/spool['segment'],device);kernel.file_identity(prepared/spool['segment']/spool['file'],spool,device)
    return {'format':'pow-amo-completed-stage-timing-metadata-v1','manifestSha256':t['manifestSha256'],'frames':t['frames'],'publicationAuthority':False}

if __name__=='__main__':
    try:print(canonical(inspect_metadata(sys.argv[2:]) if sys.argv[1:2]==['inspect'] else main(sys.argv[1:])).decode('ascii'),end='')
    except BaseException:print('Private metadata timing refused; no publication authority.',file=sys.stderr);raise SystemExit(78)
