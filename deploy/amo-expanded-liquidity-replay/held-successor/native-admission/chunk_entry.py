"""Source-bound prehold native chunk/spool producer and independent completed reader.

No qualification, stage seal, database write, maintenance hold or publication
permission is created here. The concrete renderer binds one reviewed cold source
closure and one approved VPS prepared root. Failed output is never deleted.
"""
import ast,hashlib,importlib.util,json,os,re,selectors,socket,stat,subprocess,sys,time
from pathlib import Path
SUCCESS='7ad2d189f7e94e70a38c781354912448'
FAILURE='d9b373ed55a64feb8242e02dbe79a49c'
MAX_FRAMES=2048
MAX_HELD_TAIL_FRAMES=16
# A continuation preserves every prior payload and adds at least one height.
# Even a fresh namespace for every height uses at most one directory per frame;
# the compiled held-tail port can additionally authenticate at most 16 payloads.
MAX_PAYLOAD_DIRECTORIES=MAX_FRAMES+MAX_HELD_TAIL_FRAMES
MAX_ALLOCATED=48*1024**3
ENV={'PATH':'/usr/bin:/bin','LC_ALL':'C','TZ':'UTC'}

def need(ok,why):
    if not ok:raise ValueError(why)
def sha(raw):return hashlib.sha256(raw).hexdigest()
def canonical(x):return (json.dumps(x,sort_keys=True,separators=(',',':'),ensure_ascii=True,allow_nan=False)+'\n').encode()
def pin(x):return type(x) is str and re.fullmatch('[a-f0-9]{64}',x) is not None
def inv(x):return type(x) is str and re.fullmatch('[a-f0-9]{32}',x) is not None and int(x,16)>0
def need_dir(path):
    path=Path(path);need(path.is_absolute() and path.resolve()==path,'Exact native directory required')
    for p in (path,*path.parents):
        s=p.lstat();need(stat.S_ISDIR(s.st_mode) and s.st_uid==0 and not s.st_mode&0o022,'Unprotected native directory')
    return path

def stable(s):return (s.st_dev,s.st_ino,s.st_mode,s.st_uid,s.st_gid,s.st_nlink,s.st_size,s.st_mtime_ns,s.st_ctime_ns)
def protected(path,key,limit,private=True):
    need(pin(key),'Independent native byte digest required');path=Path(path);need_dir(path.parent)
    fd=os.open(path,os.O_RDONLY|os.O_NOFOLLOW|os.O_NONBLOCK|os.O_NOATIME)
    try:
        s=os.fstat(fd);need(stat.S_ISREG(s.st_mode) and s.st_uid==s.st_gid==0 and s.st_nlink==1 and
             not s.st_mode&0o022 and 0<s.st_size<=limit and (not private or stat.S_IMODE(s.st_mode)==0o600),'Wrong native file custody')
        raw=os.read(fd,limit+1);need(len(raw)==s.st_size and sha(raw)==key and stable(s)==stable(os.fstat(fd))==stable(path.lstat()),'Native source or receipt changed')
        return raw
    finally:os.close(fd)
def control(path,limit):
    path=Path(path);need_dir(path.parent);s=path.lstat();need(0<s.st_size<=limit,'Control envelope differs')
    raw=path.read_bytes();raw=protected(path,sha(raw),limit);value=json.loads(raw)
    need(canonical(value)==raw,'Noncanonical or repeated control fields');return value

def inventory(root,key):
    root=need_dir(root);raw=protected(root/'RUNTIME.sha256',key,65536)
    rows={}
    for line in raw.decode('ascii').splitlines():
        need(re.fullmatch('[a-f0-9]{64}  [a-zA-Z0-9_.-]+\\.py',line) is not None,'Wrong bounded source inventory')
        digest,name=line.split('  ');need(name not in rows and len(rows)<128,'Repeated or unbounded source inventory');rows[name]=digest
        protected(root/name,digest,2*1024**2)
    need(raw==''.join(v+'  '+k+'\n' for k,v in sorted(rows.items())).encode() and rows,'Inventory is not canonical')
    return rows

def load(name,path):
    spec=importlib.util.spec_from_file_location(name,path);module=importlib.util.module_from_spec(spec);sys.modules[name]=module;spec.loader.exec_module(module);return module

def binding(root):
    tree=ast.parse((root/'census_binding.py').read_bytes());need(len(tree.body)==1 and isinstance(tree.body[0],ast.Assign) and
         len(tree.body[0].targets)==1 and isinstance(tree.body[0].targets[0],ast.Name) and tree.body[0].targets[0].id=='BINDING','Literal census profile required')
    b=ast.literal_eval(tree.body[0].value)
    fields={'format','sourceBinding','releaseId','nativeRoot','preparedRoot','bootId','coldDirectory','coldInventorySha256','pythonSha256'}
    need(type(b) is dict and set(b)==fields and b['format']=='pow-amo-chunk-census-profile-v1' and inv(b['bootId']) and
         pin(b['coldInventorySha256']) and pin(b['pythonSha256']) and
         root==Path(b['nativeRoot'])/'private-current-chunk-census-v1' and
         b['coldDirectory']==b['nativeRoot']+'/private-current-cold-v1' and type(b['preparedRoot']) is str and
         b['preparedRoot'].startswith('/data/') and str(Path(b['preparedRoot']))==b['preparedRoot'] and '..' not in Path(b['preparedRoot']).parts,
         'Wrong exact source-bound census profile')
    return b

def command(argv,limit=256*1024):
    p=subprocess.Popen(argv,stdin=subprocess.DEVNULL,stdout=subprocess.PIPE,stderr=subprocess.PIPE,env=ENV,cwd='/')
    selector=selectors.DefaultSelector();out=bytearray();err=bytearray();end=time.monotonic()+45
    try:
        for stream in (p.stdout,p.stderr):os.set_blocking(stream.fileno(),False);selector.register(stream,selectors.EVENT_READ)
        while selector.get_map():
            need(time.monotonic()<end,'Native command deadline expired')
            for key,_ in selector.select(min(0.1,max(0,end-time.monotonic()))):
                data=os.read(key.fileobj.fileno(),65536)
                if not data:selector.unregister(key.fileobj);continue
                buf=out if key.fileobj is p.stdout else err;buf.extend(data)
                need(len(out)<=limit and len(err)<=65536,'Native command output bound exceeded')
        need(p.wait(timeout=max(.01,end-time.monotonic()))==0,'Native command refused')
        return bytes(out)
    finally:
        selector.close()
        if p.poll() is None:p.kill()
        p.wait(timeout=5);p.stdout.close();p.stderr.close()
def boot():return Path('/proc/sys/kernel/random/boot_id').read_text().strip().replace('-','')
def check_host(b):
    need(os.getuid()==os.getgid()==0 and socket.gethostname().split('.')[0]=='pow-bitcoin-01' and boot()==b['bootId'] and
         sys.flags.isolated and sys.dont_write_bytecode and os.path.samefile('/proc/self/exe','/usr/bin/python3') and
         not any(v and (k.startswith('LD_') or k.startswith('PYTHON')) for k,v in os.environ.items()),'Wrong native census process identity')
    exe=Path('/usr/bin/python3').resolve();protected(exe,b['pythonSha256'],64*1024**2,False)

def opened(runtime_sha):
    root=Path(__file__).resolve().parent;files=inventory(root,runtime_sha);need({'chunk_entry.py','chunk_census.py','census_binding.py'}<=set(files),'Census executable closure incomplete')
    b=binding(root);check_host(b);cold=Path(b['coldDirectory']);cold_files=inventory(cold,b['coldInventorySha256'])
    need({'chunk_source.py','chunk_observer.py','current_source_wire.py'}<=set(cold_files),'Actual corrected wire and chunk observer source closure required')
    codec=load('current_chunk_census',root/'chunk_census.py')
    return root,b,codec

def selector(value):
    return type(value) is dict and set(value)=={'runtimeSha256','invocationId','planSha256','resultSha256'} and inv(value['invocationId']) and all(pin(v) for k,v in value.items() if k!='invocationId')
def validate_plan(p,b):
    base={'format','sourceBinding','preparedRoot','replay','selected','publicationAuthority'}
    continued=p.get('format')=='pow-amo-chunk-census-continuation-plan-v1'
    need(type(p) is dict and set(p)==(base|{'previous','rehearsals'} if continued else base) and
         p['format'] in ('pow-amo-chunk-census-plan-v1','pow-amo-chunk-census-continuation-plan-v1') and
         p['sourceBinding']==b['sourceBinding'] and p['preparedRoot']==b['preparedRoot'] and
         p['publicationAuthority'] is False and type(p['replay']) is dict and
         set(p['replay'])=={'invocationId','planSha256','resultSha256','qualificationSha256'} and inv(p['replay']['invocationId']) and
         all(pin(v) for k,v in p['replay'].items() if k!='invocationId') and type(p['selected']) is dict and set(p['selected'])=={'height','hash'} and
         type(p['selected']['height']) is int and 977229<p['selected']['height']<=979277 and pin(p['selected']['hash']),
         'Wrong exact completed-preparation census request')
    if continued:
        need(selector(p['previous']) and type(p['rehearsals']) is list and len(p['rehearsals'])<=4 and
             all(type(v) is dict and set(v)=={'requestSha256','census'} and pin(v['requestSha256']) and selector(v['census']) for v in p['rehearsals']) and
             len({v['requestSha256'] for v in p['rehearsals']})==len(p['rehearsals']), 'Exact previous census and genuine rehearsal selectors required')
    return p

def read_plan(root,b,key):
    raw=protected(root/'requests'/str(key+'.json'),key,65536);p=json.loads(raw)
    need(canonical(p)==raw,'Noncanonical census plan');return validate_plan(p,b)

def segment(row,p,b):
    index=row['height']-977230;offset=(index//16)*16 if index<736 else 736 if index<742 else 742+((index-742)//16)*16
    return 'detached-spool-release-'+p['replay']['qualificationSha256'][:12]+'-segment-'+str(offset).zfill(3)+'-'+b['releaseId'][13:21]
def fsync_dir(path):
    fd=os.open(path,os.O_RDONLY|os.O_DIRECTORY|os.O_NOFOLLOW)
    try:os.fsync(fd)
    finally:os.close(fd)
def save(path,raw):
    path=Path(path);need_dir(path.parent);fd=os.open(path,os.O_WRONLY|os.O_CREAT|os.O_EXCL|os.O_NOFOLLOW,0o600)
    try:
        view=memoryview(raw)
        while view:
            n=os.write(fd,view);need(n>0,'Short protected spool write');view=view[n:]
        os.fsync(fd);s=os.fstat(fd)
    finally:os.close(fd)
    fsync_dir(path.parent);need(stable(s)==stable(path.lstat()),'Fresh file identity changed');return s

def spool_stat(path):
    path=Path(path);need_dir(path.parent);s=path.lstat();need(stat.S_ISREG(s.st_mode) and s.st_uid==s.st_gid==0 and
         stat.S_IMODE(s.st_mode)==0o600 and s.st_nlink==1 and s.st_size>0,'Wrong prepared spool inode custody')
    return {'bytes':s.st_size,'device':str(s.st_dev),'inode':str(s.st_ino),'allocatedBytes':s.st_blocks*512,
            'mtimeNs':str(s.st_mtime_ns),'ctimeNs':str(s.st_ctime_ns)}
def verify_spool(row,p,b,namespace=None):
    q=row['spool'];p=p if namespace is None else {'replay':{'qualificationSha256':namespace}}
    need(q['segment']==segment(row,p,b) and q['file']==str(row['height'])+'-'+row['hash']+'.jsonb.gz','Prepared file namespace differs')
    actual=spool_stat(Path(b['preparedRoot'])/q['segment']/q['file'])
    need(all(q[k]==v for k,v in actual.items()),'Completed verified payload inode/version changed');return True

def allocation(root,allowed):
    total=0;seen=set();root=need_dir(root)
    expected_dirs={str(Path(name).parent) for name in allowed if str(Path(name).parent)!='.'}
    need(len(expected_dirs)<=MAX_PAYLOAD_DIRECTORIES,'Prepared payload namespace count exceeds finite frame/tail policy')
    for current,dirs,files in os.walk(root,followlinks=False):
        path=Path(current);need_dir(path);s=path.lstat();total+=s.st_blocks*512
        for name in dirs:
            need(str((path/name).relative_to(root)) in expected_dirs,'Unreviewed directory inside prepared spool')
            need_dir(path/name)
        for name in files:
            rel=str((path/name).relative_to(root));need(rel in allowed,'Unreviewed file inside prepared spool')
            st=spool_stat(path/name);total+=st['allocatedBytes'];seen.add(rel)
        need(total<=MAX_ALLOCATED and len(seen)<=6*MAX_PAYLOAD_DIRECTORIES+10 and len(dirs)<=MAX_PAYLOAD_DIRECTORIES,'Actual prepared tree allocation exceeds finite physical policy')
    need(seen==set(allowed),'Prepared spool file census is incomplete');return total

def unit(b):return 'proofofwork-amo-native-chunk-census-'+b['sourceBinding']['sourceCommit'][:8]+'.service'
def active_guard(root,b,runtime_sha,invocation,deadline):
    need(inv(invocation) and time.monotonic()<deadline and boot()==b['bootId'],'Actual native census interval expired')
    need(command(['/usr/bin/systemctl','show',unit(b),'--value','-p','InvocationID']).decode().strip()==invocation,'Actual census unit invocation changed')
    raw=Path('/proc/self/cgroup').read_text().strip();need(raw.startswith('0::/') and raw.endswith('/'+unit(b)),'Census is outside its own cgroup')
    cgroup=Path('/sys/fs/cgroup')/raw[4:];quota,period=(cgroup/'cpu.max').read_text().strip().split()
    need(quota.isdecimal() and period.isdecimal() and 0<int(quota)<=int(period) and
         (cgroup/'memory.max').read_text().strip()=='2147483648' and (cgroup/'pids.max').read_text().strip()=='64',
         'Actual census CPU, memory or task bound differs')
    inventory(root,runtime_sha);return True

def read_prior_rehearsals(root,b,selectors,deadline,guard,cold_package):
    """Only genuine completed owner/rollback/restore evidence permits old controls."""
    if not selectors:return {'qualifications':[],'tails':[]}
    for name in ('completed_held_binding','held_wire','completed_held_wire','completed_rehearsal'):
        need((root/(name+'.py')).is_file(),'Compiled completed rehearsal reader is missing');load(name,root/(name+'.py'))
    reader=sys.modules['completed_rehearsal'].RehearsalReader(profile=b,wire=sys.modules['completed_held_wire'].read,guard=guard,tail_readback=cold_package.module('held_tail_readback').read_completed)
    found=[];tails=[]
    for row in selectors:
        v=row['census'];prefix=open_completed(v['runtimeSha256'],v['invocationId'],v['planSha256'],v['resultSha256'],inspect_proof_only=True)
        result=reader.read_rehearsal(row['requestSha256'],deadline,b['sourceBinding'],prefix)
        need(result['rollbackAcknowledged'] is True and result['runtimeRestored'] is True and result['sourceAndPrefixVerified'] is True and
             result['publicationAuthority'] is False and pin(result['qualificationSha256']), 'Genuine completed rehearsal restoration required')
        found.append(result['qualificationSha256'])
        if reader.completed_tail is not None:tails.append(reader.completed_tail)
    need(len(set(found))==len(found),'Repeated successful rehearsal qualification');return {'qualifications':found,'tails':tails}

def produce(runtime_sha,plan_sha,*,continued=False):
    root,b,codec=opened(runtime_sha);p=read_plan(root,b,plan_sha);invocation=os.environ.get('INVOCATION_ID');deadline=time.monotonic()+21600
    need(continued==(p['format']=='pow-amo-chunk-census-continuation-plan-v1'),'Wrong hardwired census producer entry')
    guard=lambda:active_guard(root,b,runtime_sha,invocation,deadline);guard()
    need(command(['/usr/bin/systemctl','show',unit(b),'--value','-p','RuntimeMaxUSec']).decode().strip()=='6h 2min','Actual PID1 census termination bound differs')
    start={'phase':'amo-current-chunk-census-start','runtimeSha256':runtime_sha,'planSha256':plan_sha,'invocationId':invocation,'publicationAuthority':False}
    print(canonical(start).decode(),end='',flush=True)
    out=root/'runs'/invocation;need_dir(out.parent);out.mkdir(mode=0o700);(out/'pieces').mkdir(mode=0o700)
    target=Path(b['preparedRoot']);need_dir(target.parent)
    if not continued:target.mkdir(mode=0o700)
    # Import the actual cold package through its exact scoped retained-source
    # bootstrap; generic Python module names never enter the global search path.
    package_loader=load('census_package_loader',root/'package_loader.py')
    cold_package=package_loader.Package(b['coldDirectory'],b['coldInventorySha256'])
    source_module=cold_package.module('chunk_source');observer_module=cold_package.module('chunk_observer')
    prior=None;prior_q=[];allowed=set();retained={};new_namespaces=[]
    if continued:
        old=p['previous'];need(old['runtimeSha256']==runtime_sha and old['invocationId']!=invocation,'Continuation must preserve the same reviewed source runtime')
        prior=open_completed(old['runtimeSha256'],old['invocationId'],old['planSha256'],old['resultSha256'],inspect_proof_only=True)
        rehearsals=read_prior_rehearsals(root,b,p['rehearsals'],deadline,guard,cold_package);prior_q=rehearsals['qualifications']
        old_names={row['spool']['segment']+'/'+row['spool']['file'] for row in prior['rows']}
        extra=[]
        for tail in rehearsals['tails']:
            need(tail['preparedRoot']==b['preparedRoot'] and tail['sourceBinding']==b['sourceBinding'] and pin(tail['payloadNamespaceSha256']), 'Genuine old tail belongs to another spool/source')
            for row in tail['rows']:
                name=row['spool']['segment']+'/'+row['spool']['file']
                if name in old_names:continue
                need(prior['selected']['height']<row['height']<=p['selected']['height'] and row['height'] not in retained,
                     'Old completed tail has an extra, repeated or unselected payload')
                retained[row['height']]=(row,tail['payloadNamespaceSha256']);extra.append(name)
        prior=open_completed(old['runtimeSha256'],old['invocationId'],old['planSha256'],old['resultSha256'],additional_payloads=extra,verified_prior_qualifications=prior_q)
        need(1<=p['selected']['height']-prior['selected']['height']<=16,'Only a real finite census tail may be appended')
        # Full independent whole-tree readback above has already authenticated
        # every existing file; append only the new source-derived payload names.
        allowed={str((Path(current)/name).relative_to(target)) for current,_,files in os.walk(target) for name in files}
        source=source_module.PreparedChunkContinuationSource(p['replay'],prior['header']['replay'],prior['selected'],deadline,guard)
    else:source=source_module.PreparedChunkSource(p['replay'],deadline,guard)
    need(source.selected==p['selected'] and source.prefix['sourceBinding']==b['sourceBinding'],'Actual preparation selection differs')
    observer=observer_module.Observer(source,deadline,guard);new_payloads=[]
    def write_piece(key,raw):guard();save(out/'pieces'/(key+'.gz'),raw)
    def write_frame(row,packed):
        guard();namespace=p['replay']['qualificationSha256'];reuse=retained.get(row['height'])
        if reuse:
            record,namespace=reuse
            need(record['rowSha256']==sha(canonical(row)) and record['newNativeSha256']==row['newNativeSha256'] and
                 record['spool']['sha256']==sha(packed) and record['spool']['bytes']==len(packed),
                 'Actual newly verified wire differs from genuine retained rehearsal payload')
            verify_spool(record,p,b,namespace);spool=record['spool'];new_payloads.append(spool['segment']+'/'+spool['file'])
            allocation(target,allowed)
        else:
            spool=None
        if new_namespaces and new_namespaces[-1]['qualificationSha256']==namespace:
            need(new_namespaces[-1]['last']+1==row['height'],'Reused namespace sequence has a gap');new_namespaces[-1]['last']=row['height']
        else:new_namespaces.append({'first':row['height'],'last':row['height'],'qualificationSha256':namespace})
        if spool is not None:return dict(spool)
        directory=target/segment(row,p,b)
        if not directory.exists():directory.mkdir(mode=0o700);fsync_dir(target)
        need_dir(directory);file=str(row['height'])+'-'+row['hash']+'.jsonb.gz';v=os.statvfs(directory)
        need(v.f_bavail*v.f_frsize>=len(packed)+4*1024**3 and v.f_favail>=4096,'Actual prepared filesystem reserve exhausted')
        save(directory/file,packed);name=str((directory/file).relative_to(target));allowed.add(name);new_payloads.append(name);allocation(target,allowed)
        return {'file':file,'segment':directory.name,'sha256':sha(packed),**spool_stat(directory/file)}
    builder=codec.Builder(write_piece,observer.observe,write_frame)
    try:
        if continued:
            rechecked=observer.reaffirm_completed(prior['rows'],prior['header']['chunkCatalog'])
            codec.seed_completed(builder,prior['header'],prior['rows'])
        readwork=source.consume(builder.consume)
        if continued:
            need(observer.reaffirm_completed(prior['rows'],prior['header']['chunkCatalog'])==rechecked,'Prior chunk version census changed during actual suffix pass')
            old=p['previous'];reopened=open_completed(old['runtimeSha256'],old['invocationId'],old['planSha256'],old['resultSha256'],
                additional_payloads=new_payloads,verified_prior_qualifications=prior_q)
            need(reopened['header']==prior['header'] and reopened['terminal']==prior['terminal'],'Original producer evidence changed during append')
        catalog=observer.finish()
        header=codec.finish_continuation(builder,prior['header'],p['previous'],readwork,catalog,invocation,rechecked,new_namespaces) if continued else builder.finish(readwork,catalog,b['preparedRoot'])
    finally:observer.close()
    guard();total=allocation(target,allowed);need(total+2*MAX_FRAMES*8192+4*1024**2<=MAX_ALLOCATED,'Completed physical spool allocation exceeds48GiB')
    raw=canonical(header);need(len(raw)<=1024**2,'Completed census header bound exceeded');result_sha=sha(raw);save(out/'result.json',raw)
    origins=header.get('pieceRuns',[invocation]*len(header['pieces']));pieces={part['sha256']:origin for part,origin in zip(header['pieces'],origins)}
    namespaces=codec.payload_namespaces(header)
    for row in codec.read_rows(header,lambda k:protected(root/'runs'/pieces[k]/'pieces'/(k+'.gz'),k,16*1024**2)):
        q=next(v['qualificationSha256'] for v in namespaces if v['first']<=row['height']<=v['last']);verify_spool(row,p,b,q)
    guard();return {'phase':'amo-current-chunk-census-complete','runtimeSha256':runtime_sha,'planSha256':plan_sha,
         'invocationId':invocation,'resultSha256':result_sha,'frames':header['frames'],'allocatedTreeBytes':total,'publicationAuthority':False}

def one_journal(terms):
    raw=command(['/usr/bin/journalctl','--quiet','--no-pager','--all','-o','json','-n','2','_UID=0',*terms]);need(len(raw)<=256*1024,'Native journal bound exceeded')
    rows=[json.loads(s) for s in raw.splitlines()];need(len(rows)==1,'Missing or ambiguous actual producer journal');return rows[0]
def terminal(root,b,runtime_sha,invocation,plan_sha,result_sha,header,action='produce'):
    terms=['_BOOT_ID='+b['bootId'],'_SYSTEMD_UNIT='+unit(b),'_SYSTEMD_INVOCATION_ID='+invocation]
    start=one_journal([*terms,'--grep=amo-current-chunk-census-start']);end=one_journal([*terms,'--grep=amo-current-chunk-census-complete'])
    manager=one_journal(['_BOOT_ID='+b['bootId'],'_PID=1','UNIT='+unit(b),'INVOCATION_ID='+invocation,'MESSAGE_ID='+SUCCESS,'MESSAGE_ID='+FAILURE])
    argv='/usr/bin/python3 -I -B '+str(root/'chunk_entry.py')+' '+action+' '+runtime_sha+' '+plan_sha
    for r in (start,end):
        need(r.get('_UID')=='0' and r.get('_PID') not in (None,'1') and r.get('_EXE')==str(Path('/usr/bin/python3').resolve()) and
             r.get('_CMDLINE')==argv and r.get('_TRANSPORT')=='stdout' and r.get('_SYSTEMD_UNIT')==unit(b) and
             r.get('_SYSTEMD_INVOCATION_ID')==invocation and r.get('_BOOT_ID')==b['bootId'],'Actual census app principal/argv differs')
    sm={'phase':'amo-current-chunk-census-start','runtimeSha256':runtime_sha,'planSha256':plan_sha,'invocationId':invocation,'publicationAuthority':False}
    em=json.loads(end['MESSAGE'])
    need(json.loads(start['MESSAGE'])==sm and type(em) is dict and set(em)=={'phase','runtimeSha256','planSha256','invocationId','resultSha256','frames','allocatedTreeBytes','publicationAuthority'} and
         em=={**sm,'phase':'amo-current-chunk-census-complete','resultSha256':result_sha,'frames':header['frames'],'allocatedTreeBytes':em['allocatedTreeBytes']} and
         type(em['allocatedTreeBytes']) is int and header['allocatedPayloadBytes']<=em['allocatedTreeBytes']<=MAX_ALLOCATED and
         start['_PID']==end['_PID'] and manager.get('MESSAGE_ID')==SUCCESS and manager.get('MESSAGE')==unit(b)+': Deactivated successfully.' and
         manager.get('_UID')=='0' and manager.get('_PID')=='1' and manager.get('UNIT')==unit(b) and manager.get('INVOCATION_ID')==invocation and
         manager.get('_BOOT_ID')==b['bootId'] and manager.get('UNIT_RESULT','success')=='success','Native census successful completion differs')
    stamps=[int(r['__MONOTONIC_TIMESTAMP']) for r in (start,end,manager)]
    need(0<stamps[0]<stamps[1]<stamps[2] and stamps[1]-stamps[0]<=21600*1000000 and stamps[2]-stamps[0]<=21720*1000000 and
         len({r['__CURSOR'] for r in (start,end,manager)})==3,'Native census actual time/order exceeds finite interval')
    return {'bootId':b['bootId'],'invocationId':invocation,'firstMonotonicUs':stamps[0],'terminalMonotonicUs':stamps[2],
         'applicationSha256':sha(canonical([start,end])),'managerSha256':sha(canonical(manager))}

def open_chain(root,b,codec,runtime_sha,invocation,plan_sha,result_sha):
    """Reopen each real producer; old rows/pieces remain under original identities."""
    chain=[];seen=set();budget=0;current={'runtimeSha256':runtime_sha,'invocationId':invocation,'planSha256':plan_sha,'resultSha256':result_sha}
    while True:
        need(selector(current) and current['runtimeSha256']==runtime_sha and current['invocationId'] not in seen and len(chain)<MAX_FRAMES,
             'Repeated, foreign-source or unbounded completed census ancestry')
        seen.add(current['invocationId']);p=read_plan(root,b,current['planSha256']);out=root/'runs'/current['invocationId']
        raw=protected(out/'result.json',current['resultSha256'],1024**2);budget+=len(raw);need(budget<=128*1024**2,'Completed census ancestry exceeds bounded metadata')
        h=json.loads(raw);need(canonical(h)==raw and h['sourceBinding']==b['sourceBinding'] and h['preparedRoot']==b['preparedRoot'] and
             h['replay']==p['replay'] and h['selected']==p['selected'],'Completed census source/root/preparation differs')
        continued=p['format']=='pow-amo-chunk-census-continuation-plan-v1'
        need(h['format']==(codec.CONTINUATION_FORMAT if continued else codec.FORMAT),'Census producer plan cannot relabel completed evidence')
        proof=terminal(root,b,runtime_sha,current['invocationId'],current['planSha256'],current['resultSha256'],h,'continue' if continued else 'produce')
        runs=h['pieceRuns'] if continued else [current['invocationId']]*len(h['pieces'])
        need(len(runs)==len(h['pieces']) and set(x.name for x in out.iterdir())=={'pieces','result.json'} and
             set(x.name for x in (out/'pieces').iterdir())=={v['sha256']+'.gz' for v,origin in zip(h['pieces'],runs) if origin==current['invocationId']},
             'Unsealed native census evidence directory or original piece origin differs')
        chain.append({'selector':current,'plan':p,'header':h,'terminal':proof})
        if not continued:break
        need(h['continuation']['previous']==p['previous'],'Actual continuation plan and prior terminal selector differ')
        current=p['previous']
    chain.reverse()
    for index,row in enumerate(chain[1:],1):
        old=chain[index-1];h=row['header'];previous=old['header'];c=h['continuation'];count=len(previous['pieces'])
        old_runs=previous.get('pieceRuns',[old['selector']['invocationId']]*count)
        need(c['previous']==old['selector'] and c['depth']==index and c['before']==previous['selected'] and
             c['previousReplay']==previous['replay'] and c['previousRowsSha256']==previous['rowsSha256'] and
             c['previousFrames']==previous['frames'] and c['previousNewNativeBytes']==previous['newNativeBytes'] and
             h['chunkCatalog']==previous['chunkCatalog'] and h['pieces'][:count]==previous['pieces'] and
             h['pieceRuns'][:count]==old_runs and h['pieceRuns'][count:]==[row['selector']['invocationId']]*(len(h['pieces'])-count) and
             codec.payload_namespaces(h)[:len(codec.payload_namespaces(previous))]==codec.payload_namespaces(previous) and
             codec.payload_namespaces(h)[len(codec.payload_namespaces(previous))]['first']==previous['selected']['height']+1 and
             old['terminal']['terminalMonotonicUs']<row['terminal']['firstMonotonicUs'],
             'Continuation changed original pieces, namespaces, source catalog or actual producer chronology')
    return chain

def open_completed(runtime_sha,invocation,plan_sha,result_sha,*,additional_payloads=(),current_qualification_sha256=None,verified_prior_qualifications=(),inspect_proof_only=False):
    root,b,codec=opened(runtime_sha);need(inv(invocation) and pin(plan_sha) and pin(result_sha),'Exact completed native census refs required')
    chain=open_chain(root,b,codec,runtime_sha,invocation,plan_sha,result_sha);last=chain[-1];h,p,proof=last['header'],last['plan'],last['terminal']
    namespaces=codec.payload_namespaces(h);origins=h.get('pieceRuns',[invocation]*len(h['pieces']))
    piece_origins={part['sha256']:origin for part,origin in zip(h['pieces'],origins)}
    need(len(piece_origins)==len(h['pieces']),'Repeated census piece identity')
    def namespace_for(height):
        found=[v['qualificationSha256'] for v in namespaces if v['first']<=height<=v['last']]
        need(len(found)==1,'Missing authenticated payload namespace');return found[0]
    def iterator():
        digest=hashlib.sha256();boundaries={row['header']['selected']['height']:row['header']['rowsSha256'] for row in chain}
        for row in codec.read_rows(h,lambda k:protected(root/'runs'/piece_origins[k]/'pieces'/(k+'.gz'),k,16*1024**2)):
            verify_spool(row,p,b,namespace_for(row['height']));digest.update(canonical(row))
            if row['height'] in boundaries:need(digest.hexdigest()==boundaries[row['height']],'Original completed row digest changed during continuation')
            yield row
        inventory(root,runtime_sha);inventory(Path(b['coldDirectory']),b['coldInventorySha256']);check_host(b)
    # A caller can add only actual separately authenticated held-tail payload
    # names through its compiled source port, never via this module's CLI. The
    # current owner supplies the exact q digest before any seal/control is allowed.
    allowed=set()
    for row in iterator():allowed.add(row['spool']['segment']+'/'+row['spool']['file'])
    need(type(additional_payloads) in (list,tuple) and len(additional_payloads)<=MAX_HELD_TAIL_FRAMES,'Bounded actual held tail names required')
    for name in additional_payloads:
        need(type(name) is str and re.fullmatch(r'detached-spool-release-[a-f0-9]{12}-segment-[0-9]{3,4}-[0-9]{8}/[0-9]{6}-[a-f0-9]{64}\.jsonb\.gz',name),
             'Unexpected additional held payload name')
        allowed.add(name)
    need(type(verified_prior_qualifications) in (list,tuple) and len(verified_prior_qualifications)<=4 and
         len(set(verified_prior_qualifications))==len(verified_prior_qualifications) and all(pin(v) for v in verified_prior_qualifications),
         'Exact independently reopened prior successful rehearsal qualification set required')
    qualifications=list(verified_prior_qualifications)
    if current_qualification_sha256 is not None:
        need(pin(current_qualification_sha256),'Actual current qualification digest required')
        qualifications.append(current_qualification_sha256)
    for qsha in qualifications:
        for name in list(allowed):
            if not name.endswith('.jsonb.gz'):continue
            seal=name[:-len('.jsonb.gz')]+'.'+qsha+'.seal.json'
            if (Path(b['preparedRoot'])/seal).exists():allowed.add(seal)
        for stem in ('verified-detached-custody-','verified-detached-custody-evidence-'):
            name=stem+qsha+'.json'
            if (Path(b['preparedRoot'])/name).exists():allowed.add(name)
    need(type(inspect_proof_only) is bool,'Explicit proof inspection scope required')
    total=None if inspect_proof_only else allocation(Path(b['preparedRoot']),allowed)
    class Rows:
        def __init__(self):self.it=iterator();self.index=-1;self.current=None
        def __len__(self):return h['frames']
        def __getitem__(self,index):
            need(type(index) is int and index in (self.index,self.index+1) and 0<=index<len(self),'Census rows must be consumed sequentially')
            if index==self.index+1:
                self.current=next(self.it);self.index=index
                if self.index==len(self)-1:
                    try:next(self.it);need(False,'Unexpected excess census row')
                    except StopIteration:pass
            return self.current
        def __iter__(self):return iterator()
    return {'completed':True,'preparedRoot':b['preparedRoot'],'sourceBinding':b['sourceBinding'],'header':h,'rows':Rows(),
        'terminal':proof,'resultSha256':result_sha,'censusSha256':result_sha,'terminalEvidenceSha256':sha(canonical(proof)),
        'physicalGenerationSha256':h['physicalGenerationSha256'],'selected':h['selected'],
        'payloadNamespaceSha256':namespaces[0]['qualificationSha256'],'namespace_for':namespace_for,
        'seedReplayInvocationId':chain[0]['header']['replay']['invocationId'],'wholePreparedTreeVerified':not inspect_proof_only,'allocatedTreeBytes':total,'plan':p,'publicationAuthority':False}

def main(args):
    need(len(args) in (3,5) and args[0] in ('produce','continue','readback','inspect-proof'),'Exact native census command required')
    if args[0] in ('produce','continue'):
        need(len(args)==3,'Wrong producer arguments');return produce(args[1],args[2],continued=args[0]=='continue')
    need(len(args)==5,'Wrong completed-reader arguments');r=open_completed(*args[1:],inspect_proof_only=args[0]=='inspect-proof');count=sum(1 for _ in r['rows'])
    return {'format':'pow-amo-completed-chunk-census-readback-v1','header':r['header'],'terminal':r['terminal'],
            'resultSha256':r['resultSha256'],'seedReplayInvocationId':r['seedReplayInvocationId'],'frames':count,'wholePreparedTreeVerified':r['wholePreparedTreeVerified'],'publicationAuthority':False}
if __name__=='__main__':print(canonical(main(sys.argv[1:])).decode(),end='',flush=True)
