"""Exact current private preparation slice over the retained native read-only physical peer."""
import hashlib,os,selectors,stat,subprocess,time
from pathlib import Path
import disk_plan,disk_source_peer as peer,stock,wal_suffix,disk_split
from candidate_profile import SOURCE,PROVIDER_ENTRY,PROVIDER_BINDING,PROVIDER_BINDING_SHA256,REPLAY_ENTRY
from disk_entry import protected,secure_dirs
from original_canonical import chain_guard,native_rpc,native_snapshot,identity_ok,file_pin,NODE,NODE_PIN
MAX=16*1024**2
def stage_dirs(directory):
    """Accepted immutable stage source has a service-readable group (0750/0640).
    Root ownership, no writable group/other bits and exact hashes remain required.
    Private requests/capsules continue to require their original0700/0600 rules.
    """
    for path in (directory,*directory.parents):
        st=path.lstat()
        disk_plan.need(path==path.resolve(strict=True) and stat.S_ISDIR(st.st_mode) and st.st_uid==0 and not st.st_mode&0o022,
                       'Immutable staged source parent changed')
def read_command(argv,deadline):
    disk_plan.need(0<deadline-time.monotonic()<=900,'Expired or excessive readback deadline')
    env={'LC_ALL':'C','TZ':'UTC','PATH':'/usr/bin:/bin'}
    with subprocess.Popen(argv,cwd='/',env=env,stdin=subprocess.DEVNULL,stdout=subprocess.PIPE,
                          stderr=subprocess.DEVNULL,close_fds=True) as child:
        out=bytearray()
        try:
            with selectors.DefaultSelector() as sel:
                sel.register(child.stdout,selectors.EVENT_READ)
                while True:
                    left=deadline-time.monotonic()
                    disk_plan.need(left>0 and sel.select(left),'Candidate replay readback deadline')
                    chunk=os.read(child.stdout.fileno(),65536)
                    if not chunk:break
                    out.extend(chunk)
                    disk_plan.need(len(out)<=MAX,'Candidate slice exceeds byte ceiling')
            disk_plan.need(child.wait(timeout=max(.001,deadline-time.monotonic()))==0 and time.monotonic()<deadline
                and out.endswith(b'\n') and out.count(b'\n')==1,'Missing original replay verification')
            return stock.io.document(bytes(out))
        finally:
            if child.poll() is None:child.kill()
            child.wait()


def slice(plan,deadline):
    disk_plan.validate(plan,plan['launcherSha256'])
    script,binding=Path(PROVIDER_ENTRY),Path(PROVIDER_BINDING)
    stage_dirs(script.parent);secure_dirs(binding.parent)
    file_pin(NODE,NODE_PIN,256*1024**2)
    file_pin(script,REPLAY_ENTRY,256*1024)
    st=script.lstat()
    disk_plan.need(st.st_uid==0 and st.st_nlink==1 and not st.st_mode&0o022 and
        hashlib.sha256(protected(binding,65536)).hexdigest()==PROVIDER_BINDING_SHA256,'Current provider bytes differ')
    base=[str(NODE),str(script)]
    refs=[str(binding),PROVIDER_BINDING_SHA256,plan['replayInvocationId'],plan['replayPlanSha256'],plan['replaySha256']]
    terminal=read_command([*base,'readback',*refs],deadline)
    out=read_command([*base,'slice',*refs,str(plan['before']['height']),str(plan['tip']['height'])],deadline)
    want={'format':'pow-amo-current-native-replay-slice-v1','before':plan['before'],'tip':plan['tip'],
          'completedTip':plan['completedTip'],'sourceBinding':SOURCE,'publicationAuthority':False,
          'nativePreparationFormat':'work-amo-private-native-preparation-v2','qualified':False,'calibrationOnly':True,
          'qualificationSha256':plan['qualificationSha256'],'replaySha256':plan['replaySha256']}
    disk_plan.need(type(out) is dict and set(out)==set(want)|{'databaseIdentity','blocks','replayTerminal'} and
        all(stock.frame.eq(out[k],v) for k,v in want.items()) and identity_ok(out['databaseIdentity']),
        'Current preparation source, database, exact interval or digest differs')
    t=out['replayTerminal']
    disk_plan.need(type(t) is dict and set(t)=={'bootId','invocationId','firstMonotonicUs','terminalMonotonicUs','applicationSha256','managerSha256'} and
        t['invocationId']==plan['replayInvocationId'] and t['bootId']==disk_plan.BOOT and
        type(t['firstMonotonicUs']) is type(t['terminalMonotonicUs']) is int and 0<t['firstMonotonicUs']<t['terminalMonotonicUs'] and
        disk_plan.pin(t['applicationSha256']) and disk_plan.pin(t['managerSha256']),'Current native terminal/PID1 evidence differs')
    rows=out['blocks']
    disk_plan.need(type(rows) is list and len(rows)==plan['tip']['height']-plan['before']['height'] and
        rows[-1]['hash']==plan['tip']['hash'],'Current preparation block interval differs')
    wal_suffix.segment_scope(rows,plan['before'],plan['replaySha256'])
    disk_split.terminal_matches(plan,terminal,out)
    return out

class Source:
    def __init__(self,plan,deadline):
        self.plan,self.deadline=plan,deadline
        self.prepared=slice(plan,deadline)
        self.database_identity=self.prepared['databaseIdentity']
        self.rows={r['height']:r for r in self.prepared['blocks']}
        self.previous=None
        self.completed_previous=None
        self.canonical()
    def canonical(self):
        self.previous=chain_guard(self.plan['tip'],self.database_identity,
             lambda t:native_snapshot(self.deadline,t),lambda *a:native_rpc(self.deadline,*a),self.previous)
        if self.plan['completedTip']!=self.plan['tip']:
            self.completed_previous=chain_guard(self.plan['completedTip'],self.database_identity,
                lambda t:native_snapshot(self.deadline,t),lambda *a:native_rpc(self.deadline,*a),self.completed_previous)
        return True
    def finish(self):
        disk_plan.need(stock.frame.eq(self.prepared,slice(self.plan,self.deadline)),'Reopened native replay differs')
        return self.canonical()
    def open_source(self):
        disk_plan.need(self.previous is not None,'Missing true Core/index snapshot')
        return peer._Peer(self.rows,self.database_identity,self.deadline)
