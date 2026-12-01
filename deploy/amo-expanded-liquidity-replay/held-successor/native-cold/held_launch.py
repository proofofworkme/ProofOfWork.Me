"""One exact owner-dispatched held cold job, with bounded observed PID1 completion."""
import os,re,stat,subprocess,time
from pathlib import Path
import held_context as context,held_plan as plan_codec,held_custody as custody,held_launcher as launcher,held_wal_suffix as wal
from candidate_profile import N
need=plan_codec.need
ENV={'PATH':'/usr/bin:/bin','LC_ALL':'C','TZ':'UTC'}

def command(argv,timeout=5):
    result=subprocess.run(argv,cwd='/',env=ENV,stdin=subprocess.DEVNULL,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,timeout=timeout,check=True)
    need(len(result.stdout)<=65536,'Cold owner control output exceeded bound');return result.stdout.decode()
def manager(unit):
    return dict(line.split('=',1) for line in command(['/usr/bin/systemctl','show',unit,'--property=LoadState,ActiveState,InvocationID,MainPID,Result,ExecMainStatus']).strip().splitlines())
def secure(path):
    path=Path(path)
    for directory in (path,*path.parents):
        st=directory.lstat();need(directory.resolve(strict=True)==directory and stat.S_ISDIR(st.st_mode) and st.st_uid==0 and not st.st_mode&0o022,'Cold request directory custody changed')
def save_request(plan,key):
    path=Path(N)/'private-current-held-cold-requests-v1';secure(path.parent)
    if not path.exists():path.mkdir(mode=0o700)
    secure(path)
    raw=custody.encode(plan);fd=os.open(path/(key+'.json'),os.O_CREAT|os.O_EXCL|os.O_WRONLY|os.O_NOFOLLOW,0o600)
    try:
        with os.fdopen(os.dup(fd),'wb') as out:out.write(raw);out.flush();os.fsync(out.fileno())
    finally:os.close(fd)
    fd=os.open(path,os.O_RDONLY|os.O_DIRECTORY|os.O_NOFOLLOW)
    try:os.fsync(fd)
    finally:os.close(fd)

def launch(plan,inventory_sha,scope,preparation,verify_owner):
    plan_codec.validate(plan,inventory_sha);need(verify_owner() is True,'Actual cold owner withdrew before dispatch')
    key=custody.sha(custody.encode(plan));issued=context.begin_owner(plan,key,scope,preparation,verify_owner)
    save_request(plan,key);launcher._precheck(plan);context.guard();unit=launcher.scope(plan)[2]
    props=('Type=exec','RuntimeMaxSec=840','TimeoutStopSec=60','KillMode=mixed','MemoryMax=3G','MemorySwapMax=0','CPUQuota=200%',
           'Nice=10','IOWeight=30','TasksMax=64','PrivateTmp=yes','IPAddressDeny=any','IPAddressAllow=127.0.0.1/32',
           'IPAddressAllow=::1/128','UMask=0077','LimitCORE=0')
    args=['/usr/bin/systemd-run','--no-block','--unit='+unit,*['--property='+v for v in props],*context.argv(plan,key)]
    command(args,15);end=int(issued['document']['endMonotonicNs'])/1e9;invocation=None
    try:
        while time.monotonic()<end:
            need(verify_owner() is True,'Actual cold owner withdrew while waiting');row=manager(unit)
            if row.get('LoadState')=='not-found':
                need(invocation is not None,'Cold unit disappeared before actual invocation capture');break
            current=row.get('InvocationID');need(re.fullmatch('[a-f0-9]{32}',current or '') and int(current,16)>0,'Actual cold invocation absent')
            need(invocation is None or invocation==current,'Cold unit invocation changed');invocation=current
            if row.get('ActiveState') in ('inactive','failed'):break
            time.sleep(.5)
        else:raise TimeoutError('Cold child exhausted complete work and stop budget')
        authority=custody.reopen_authority(key,inventory_sha)
        need(authority.proof['invocationId']==invocation and authority.proof['planSha256']==key and verify_owner() is True,
             'Actual cold successful terminal differs from dispatched invocation')
        return {'requestSha256':key,'capsulePath':issued['path'],'capsuleSha256':issued['sha256'],
                'invocationId':invocation,'unit':unit,'measuredWhileHeld':True,'publicationAuthority':False}
    except BaseException:
        row=manager(unit)
        if row.get('InvocationID')==invocation and invocation is not None and row.get('ActiveState') not in ('inactive','failed'):
            command(['/usr/bin/systemctl','stop',unit],65)
        raise
