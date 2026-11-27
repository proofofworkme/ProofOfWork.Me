"""Run the unchanged Marketplace gate inside a separately attested AMO shadow lease.

After MODE RELEASE COMMIT TREE REVIEWED_ROLE SHA256, supply OPEN SHA256 for
probe, or OPEN SHA256 OBSERVATION SHA256 CLOSE SHA256 for verify. The supervisor
owns the shadow and creates protected receipts without replacement. Its open and
close must measure the full composed API and installed dependencies, the effective
read-only service controls and canonical Bitcoin/index checkpoints independently.
The probe consumes this authority. It cannot launch or attest a new shadow itself.
"""
import hashlib
import http.client
import json
import os
from pathlib import Path
import pwd
import re
import socket
import stat
import subprocess
import sys
import time

ROOT = Path(__file__).resolve().parents[2]
NODE = Path('/opt/node-v24.18.0-linux-x64/bin/node')
BASE = 'http://127.0.0.1:18081'
CHECKER = 'scripts/check-marketplace-regressions.mjs'
FETCH_FENCE = 'deploy/amo-expanded-liquidity-replay/marketplace-shadow-fetch.mjs'
PROBE = 'deploy/amo-expanded-liquidity-replay/marketplace-shadow.py'
CHECKER_FILES = (CHECKER, FETCH_FENCE, PROBE, 'scripts/marketplace-work-amo-v6-estimates.mjs',
                 'scripts/ledger-audit-snapshot.mjs', 'scripts/participant-transfer-regression.mjs',
                 'scripts/complete-token-history-pages.mjs', 'scripts/marketplace-canonical-convergence.mjs',
                 'server/work-units.mjs', 'WORK_MARKET_V1_REFUNDS_959061.json', 'package.json')
COVERAGE = {'growthSummary', 'inceptionSummary', 'infinitySummary', 'logSummary',
            'marketplaceSummary', 'tokenSummary', 'workFloor', 'workSummary'}
ENV = {'PATH': '/usr/bin:/bin', 'LC_ALL': 'C', 'GIT_OPTIONAL_LOCKS':'0',
       'GIT_CONFIG_NOSYSTEM':'1', 'GIT_CONFIG_GLOBAL':'/dev/null', 'GIT_NO_LAZY_FETCH':'1'}
PINS = ('runtimeSourceSha256', 'runtimeDependenciesSha256', 'nodeSha256', 'checkerClosureSha256',
        'shadowLauncherSha256', 'shadowEntrypointSha256', 'databaseRolePolicySha256', 'coreRpcPolicySha256')
ROLE = ('release', 'commit', 'tree', 'stage', 'endpoint', 'unit', 'invocation', 'pid', 'socketInode', *PINS)
CONTROLS = {'database':'proof_indexer', 'transactionReadOnly':True, 'defaultTransactionReadOnly':True,
            'databaseRoleHasNoWrites':True, 'isolatedCache':True, 'readOnlyCore':True, 'publicProxy':False, 'backgroundWritersDisabled':True}

def require(ok, reason):
    if not ok:
        raise ValueError(reason)

def sha(raw):
    return hashlib.sha256(raw).hexdigest()

def is_hash(value, length=64):
    return isinstance(value, str) and re.fullmatch('[a-f0-9]{'+str(length)+'}',value) is not None

def read_bound(path, limit):
    require(path.is_absolute() and path.resolve(strict=True)==path, 'Noncanonical file')
    fd=os.open(path,os.O_RDONLY|os.O_NOFOLLOW|os.O_NONBLOCK)
    with os.fdopen(fd,'rb') as f:
        a=os.fstat(fd)
        require(stat.S_ISREG(a.st_mode) and 0<a.st_size<=limit, 'Invalid file size or type')
        raw=f.read(limit+1)
        b=path.lstat()
        require((a.st_dev,a.st_ino,a.st_ctime_ns,a.st_size)==(b.st_dev,b.st_ino,b.st_ctime_ns,len(raw)), 'File changed')
    return raw

def unique_object(pairs):
    value={}
    for key,item in pairs:
        require(key not in value,'Duplicate evidence field')
        value[key]=item
    return value

def evidence(name, pin):
    path=Path(name)
    raw=read_bound(path,131072)
    require(is_hash(pin) and sha(raw)==pin, 'Evidence digest differs')
    # Evidence is captured by the root supervisor, never accepted from the API account.
    require(all(not x.lstat().st_uid and not x.lstat().st_mode & 0o022 for x in [path,*path.parents])
            and path.lstat().st_nlink==1,'Unprotected evidence path')
    return json.loads(raw,object_pairs_hook=unique_object)

def approved_role(plan, witnesses, expected):
    require(set(plan)=={'model','release','commit','tree',*PINS} and
            plan['model']=='amo-marketplace-reviewed-role-v1' and
            tuple(plan[k] for k in ('release','commit','tree'))==expected and
            all(is_hash(plan[k]) for k in PINS), 'Invalid reviewed source/dependency authority')
    require(all(all(w.get(k)==plan[k] for k in PINS) for w in witnesses),
            'Observed runtime or checker differs from reviewed authority')

def validate_witness(witness, expected, phase):
    release,commit,tree=expected
    require(is_hash(commit,40) and is_hash(tree,40) and re.fullmatch(commit[:12]+r'-[0-9]{8}T[0-9]{6}Z',release),
            'Invalid artifact identity')
    require(witness['model']=='amo-marketplace-shadow-witness-v1' and witness['phase']==phase
            and tuple(witness[k] for k in ('release','commit','tree'))==expected, 'Wrong witness or candidate')
    require(witness['host']=='pow-bitcoin-01' and witness['principal']=='powadmin' and witness['endpoint']==BASE
            and witness['stage']=='/opt/proofofwork-api-stage-'+release
            and witness['unit']=='proofofwork-amo-marketplace-shadow-'+release+'.service', 'Wrong service role or endpoint')
    require(set(witness['controls'])==set(CONTROLS) and all(type(witness['controls'][k]) is type(v) and witness['controls'][k]==v for k,v in CONTROLS.items()) and all(is_hash(witness[k]) for k in PINS)
            and is_hash(witness['invocation'],32) and type(witness['pid']) is int and witness['pid']>1
            and type(witness['socketInode']) is int and witness['socketInode']>0,'Incomplete shadow attestation')
    h=witness['checkpoint']
    require(type(h['height']) is int and h['height']>=977230 and is_hash(h['hash']) and
            is_hash(h['snapshot'],24) and type(witness['timeNs']) is int,'Invalid canonical checkpoint')

def listener_owned(rows, fds, inode):
    listeners=[r.split() for r in rows.splitlines()[1:] if r.split()[3]=='0A' and r.split()[1].endswith(':46A1')]
    return len(listeners)==1 and listeners[0][1]=='0100007F:46A1' and listeners[0][9]==str(inode) and 'socket:['+str(inode)+']' in fds

def private_listener_binding(w):
    args=['/usr/bin/systemctl','show',w['unit'],'--property=ActiveState,MainPID,InvocationID']
    fields=dict(v.split('=',1) for v in subprocess.check_output(args,env=ENV,text=True,timeout=10).splitlines())
    require(fields=={'ActiveState':'active','MainPID':str(w['pid']),'InvocationID':w['invocation']},'Shadow service identity changed')
    proc=Path('/proc')/str(w['pid'])
    require((proc/'ns/net').stat().st_ino==Path('/proc/self/ns/net').stat().st_ino, 'Shadow network namespace differs')
    require(proc.stat().st_uid==os.geteuid() and (proc/'exe').resolve()==NODE and (proc/'cwd').resolve()==Path(w['stage']), 'Shadow process differs')
    require(any(line.endswith('/'+w['unit']) for line in (proc/'cgroup').read_text().splitlines()), 'Unexpected process cgroup')
    # The historical protected launcher execs exact entry bytes after dropping privileges.
    # Hash the bytes in place. Never read the process environment or print its argv.
    cmd=(proc/'cmdline').read_bytes().split(b'\0')
    require(len(cmd)==5 and cmd[:3]==[os.fsencode(NODE),b'--input-type=module',b'--eval']
            and cmd[-1]==b'' and sha(cmd[3])==w['shadowEntrypointSha256'], 'Unexpected live shadow entrypoint')
    proc_status=dict(line.split(':',1) for line in (proc/'status').read_text().splitlines() if ':' in line)
    require(proc_status['NoNewPrivs'].strip()=='1' and int(proc_status['CapEff'].strip(),16)==0 and
            set(proc_status['Groups'].split())<={str(os.getegid())},'Unexpected shadow privileges')
    # Check both families: another listener, including a wildcard, makes the endpoint ambiguous.
    rows=(proc/'net/tcp').read_text()+(proc/'net/tcp6').read_text().partition('\n')[2]
    links=set()
    for fd in (proc/'fd').iterdir():
        try: links.add(os.readlink(fd))
        except FileNotFoundError: pass
    require(listener_owned(rows,links,w['socketInode']), 'Shadow does not exclusively own the private listener')

def process_binding(w):
    private_listener_binding(w)
    # A manifest cannot prove the actual process opened a restricted DB pool or
    # inherited the reviewed Core role. The protected entry emits this line only
    # after measuring its own DB session/privileges and Core method policy.
    marker=('amo_marketplace_shadow readonly_capabilities=verified databasePolicySha256='+w['databaseRolePolicySha256']+
            ' coreRpcPolicySha256='+w['coreRpcPolicySha256'])
    journal=['/usr/bin/journalctl','--boot','--no-pager','--quiet','-n','1','--output=cat',
             '_SYSTEMD_UNIT='+w['unit'],'_SYSTEMD_INVOCATION_ID='+w['invocation'],'_PID='+str(w['pid']),'MESSAGE='+marker]
    require(subprocess.check_output(journal,env=ENV,timeout=10)==(marker+'\n').encode(),
            'No actual read-only capability proof from shadow invocation')

def checker_binding(w):
    args=['/usr/bin/git','--no-replace-objects','-C',str(ROOT)]
    def git(*words):
        return subprocess.check_output(args+list(words),env=ENV,timeout=30)
    require(git('rev-parse','HEAD','HEAD^{tree}').decode().splitlines()==[w['commit'],w['tree']], 'Checker checkout differs')
    require(not git('status','--porcelain','--untracked-files=all'), 'Checker checkout is dirty')
    hashes={}
    for name in CHECKER_FILES:
        raw=read_bound(ROOT/name,16*1024**2)
        require(raw==git('show',w['commit']+':'+name), 'Checker or fixture differs')
        hashes[name]=sha(raw)
    require(sha(json.dumps(hashes,sort_keys=True,separators=(',',':')).encode())==w['checkerClosureSha256']
            and sha(read_bound(NODE,256*1024**2))==w['nodeSha256'], 'Checker dependency or Node differs')

def read_json(path, maximum):
    conn=http.client.HTTPConnection('127.0.0.1',18081,timeout=90)
    try:
        conn.request('GET',path)
        response=conn.getresponse()
        require(response.status==200, 'Shadow GET refused '+path+' HTTP '+str(response.status))
        raw=response.read(maximum+1)
        require(len(raw)<=maximum, 'Shadow response exceeds bound')
        return json.loads(raw,object_pairs_hook=unique_object)
    finally: conn.close()

def checkpoint(health, summary):
    ix=health['checks']['index']; node=health['checks']['node']; s=ix['summarySnapshot']
    h=node['tipHeight']; bh=node['bestBlockHash']; generation=s['snapshotId']
    require(health['ready'] is True and all(node.get(k,True) is True for k in ('ok','synced')) and ix['ok'] is True and s['ok'] is True and ix['checkpointCanonical'] is True and
            ix['aheadBlocks']==ix['lagBlocks']==0 and type(h) is int and h==health['tipHeight']==ix['indexedThroughBlock']==s['indexedThroughBlock']
            and is_hash(bh) and bh==ix['checkpointHash']==s['blockHash'] and is_hash(generation,24)
            and set(s['coverageByKey'])==COVERAGE and all(x==h for x in s['coverageByKey'].values()), 'Shadow Core/index mismatch')
    if summary is not None:
        r=summary['registry']; p=summary['provenance']
        require(h==summary['indexedThroughBlock']==r['indexedThroughBlock']==p['tipHeight'] and
                bh==summary['indexedThroughBlockHash']==r['indexedThroughBlockHash']==p['tipHash'] and
                p['ready'] is True and p['coherent'] is True and p['served']=='exact-tip' and
                generation==(summary.get('derivedFromSnapshotId') or summary['snapshotId']), 'Registry/Core checkpoint mismatch')
    return {'height':h,'hash':bh,'snapshot':generation}

def observe_checkpoint():
    opening=checkpoint(read_json('/health',1024**2),None)
    summary=read_json('/api/v1/marketplace-summary?network=livenet&fresh=1',24*1024**2)
    closing=checkpoint(read_json('/health',1024**2),summary)
    require(opening==closing,'Checkpoint changed during bracket')
    return closing

def run_native():
    argv=[str(NODE),'--import',(ROOT/FETCH_FENCE).as_uri(),str(ROOT/CHECKER),'--full']
    env={**ENV,'POW_API_BASE':BASE,'MARKETPLACE_REGRESSION_MODE':'full','NODE_DISABLE_COMPILE_CACHE':'1'}
    result=subprocess.run(argv,env=env,cwd=ROOT,stdin=subprocess.DEVNULL,capture_output=True,timeout=3600)
    marker='Marketplace full regression checks passed for '+BASE+': delist, fresh summaries, sealed listings, sales, wallet, and Log close status.'
    return {'exit':result.returncode,'successMarker':marker.encode() in result.stdout.splitlines(),
            'stdoutSha256':sha(result.stdout),'stderrSha256':sha(result.stderr)}

def sample(w,expected,open_sha,check_role,check_data,native,now=time.time_ns):
    validate_witness(w,expected,'open')
    began=now()
    require(0<=began-w['timeNs']<=120*10**9,'Stale opening lease')
    check_role(w)
    opening=check_data()
    require(opening==w['checkpoint'],'Independent opening checkpoint differs')
    result=native()
    # A native failure remains independently reportable even if a later bracket is unavailable.
    closing=check_data() if result['exit']==0 and result['successMarker'] else None
    check_role(w)
    return {'model':'amo-marketplace-shadow-observation-v1','openingSha256':open_sha,'role':{k:w[k] for k in ROLE},
            'startedNs':began,'endedNs':now(),'opening':opening,'closing':closing,'native':result}

def qualify(opened,open_sha,observation,observation_sha,closed,expected,now=time.time_ns):
    validate_witness(opened,expected,'open')
    validate_witness(closed,expected,'close')
    role={k:opened[k] for k in ROLE}
    require(observation['model']=='amo-marketplace-shadow-observation-v1' and observation['openingSha256']==open_sha
            and closed['openingSha256']==open_sha and closed['observationSha256']==observation_sha,'Receipt chain mismatch')
    require(role==observation['role']=={k:closed[k] for k in ROLE},'Source, dependencies or service changed')
    t0=observation['startedNs'];t1=observation['endedNs']
    require(0<=t0-opened['timeNs']<=120*10**9 and 0<=t1-t0<=3700*10**9 and
            0<=closed['timeNs']-t1<=120*10**9 and 0<=now()-closed['timeNs']<=120*10**9,
            'Out-of-order or stale measurements')
    result=observation['native']
    require(type(result['exit']) is int and result['exit']==0 and result['successMarker'] is True and
            is_hash(result['stdoutSha256']) and is_hash(result['stderrSha256']), 'Full native check failed')
    require(observation['opening']==opened['checkpoint'] and observation['closing']==closed['checkpoint'], 'Independent checkpoint differs')
    a,b=opened['checkpoint'],closed['checkpoint']
    require(b['height']>=a['height'] and (b['height']!=a['height'] or b['hash']==a['hash'])
            and closed['openingBlockCanonicalHash']==a['hash'], 'Opening block no longer canonical')
    return {'model':'amo-marketplace-shadow-qualification-v1','nativeFullPassed':True,'release':expected[0],
            'openingSha256':open_sha,'observationSha256':observation_sha,'opening':a,'closing':b,
            'nativeEndedNs':t1,'closedNs':closed['timeNs']}

STANDBY_NO_PASSFILE=Path('/.proofofwork-amo-standby-no-passfile')


def standby_psql_connection(directory, port, role, database):
    # libpq warns on /dev/null; prove an absent root-level path instead.
    try:
        STANDBY_NO_PASSFILE.lstat()
    except FileNotFoundError:
        pass
    else:
        raise ValueError('No-password passfile path unexpectedly exists')
    require(re.fullmatch(r'/[a-zA-Z0-9_./-]+',str(directory)) is not None
            and type(port) is int and 1024<=port<=65535
            and re.fullmatch(r'[a-z_][a-z_0-9]{0,62}',role) is not None
            and database in ('postgres','proof_indexer'),'Invalid fixed standby connection')
    return (f'host={directory} port={port} user={role} dbname={database} connect_timeout=5 '
            f'passfile={STANDBY_NO_PASSFILE} '
            "options='-c default_transaction_read_only=on -c statement_timeout=5000 -c search_path=pg_catalog,pg_temp'")


def physical_standby_route(plan, boundary):
    # The candidate is never allowed to select this socket or supply these pins.
    require(plan['model']=='amo-physical-standby-route-v1' and
            re.fullmatch(r'[a-f0-9]{12}-[0-9]{8}T[0-9]{6}Z',plan['release']) and
            re.fullmatch(r'[a-f0-9]{12}_[a-f0-9]{16}',plan['run']) and
            plan['run'][:12]==plan['release'][:12] and boundary['run']==plan['run'] and
            re.fullmatch(r'[a-z_][a-z_0-9]{0,62}',plan['probeRole']) and
            (plan['probeRole']!='postgres' or (plan.get('probeOsUser')=='powadmin' and
                os.geteuid()==pwd.getpwnam('powadmin').pw_uid)) and
            type(plan['port']) is int and 1024<=plan['port']<=65535 and plan['port']!=5432,
            'Invalid standby route plan')
    directory=Path('/run/proofofwork-amo-standby-'+plan['run'].replace('_','-'))
    postgres_uid=pwd.getpwnam('postgres').pw_uid
    owner=directory.lstat()
    require(directory.resolve(strict=True)==directory and stat.S_ISDIR(owner.st_mode) and
            owner.st_uid==postgres_uid and stat.S_IMODE(owner.st_mode)==0o750 and
            all(not x.lstat().st_uid and not x.lstat().st_mode & 0o022 for x in directory.parents),
            'Unprotected standby socket directory')
    endpoint=directory/('.s.PGSQL.'+str(plan['port']))
    before=endpoint.lstat()
    require(stat.S_ISSOCK(before.st_mode) and before.st_uid==postgres_uid
            and before.st_ino==boundary['standbySocketInode'], 'Standby socket differs')
    sql="""SELECT pg_catalog.json_build_object(
        'database',pg_catalog.current_database(),'sessionRole',session_user,'effectiveRole',current_user,
        'unixSocket',pg_catalog.inet_server_addr() IS NULL,'recovery',pg_catalog.pg_is_in_recovery(),
        'paused',pg_catalog.pg_is_wal_replay_paused(),
        'replayLsn',pg_catalog.pg_last_wal_replay_lsn()::text,
        'systemId',(SELECT system_identifier::text FROM pg_catalog.pg_control_system()),
        'receivedTimeline',(SELECT received_tli FROM pg_catalog.pg_stat_wal_receiver),
        'receiverStatus',(SELECT status FROM pg_catalog.pg_stat_wal_receiver),
        'transactionReadOnly',pg_catalog.current_setting('transaction_read_only')='on'
    )"""
    argv=['/usr/bin/psql','-X','-w','-A','-t','-q','-v','ON_ERROR_STOP=1','-d',
          standby_psql_connection(directory,plan['port'],plan['probeRole'],'proof_indexer'),'-c',sql]
    result=subprocess.run(argv,cwd='/',env={**ENV,'HOME':str(STANDBY_NO_PASSFILE),'PGPASSFILE':str(STANDBY_NO_PASSFILE)},
        stdin=subprocess.DEVNULL,capture_output=True,timeout=12,check=True)
    after=endpoint.lstat()
    require((before.st_dev,before.st_ino,before.st_ctime_ns)==(after.st_dev,after.st_ino,after.st_ctime_ns)
            and len(result.stdout)<=4096 and not result.stderr, 'Standby route changed or SQL evidence unavailable')
    row=json.loads(result.stdout,object_pairs_hook=unique_object)
    require(row['database']=='proof_indexer' and row['effectiveRole']==row['sessionRole']==plan['probeRole']
            and row['unixSocket'] is True and row['recovery'] is True and row['paused'] is False
            and row['transactionReadOnly'] is True and row['systemId']==plan['systemId']
            and type(row['receivedTimeline']) is int and row['receivedTimeline']==plan['timeline']
            and row['receiverStatus']=='streaming', 'Standby SQL identity or recovery mismatch')
    def lsn(value):
        require(isinstance(value,str) and re.fullmatch(r'[0-9A-F]{1,8}/[0-9A-F]{1,8}',value),'Invalid standby WAL LSN')
        hi,lo=value.split('/')
        return (int(hi,16)<<32)|int(lo,16)
    require(0<lsn(boundary['primaryCheckpointLsn'])<=lsn(row['replayLsn']), 'Standby has not replayed checkpoint')
    return row


def physical_standby_sample(plan, opened, plan_pin, open_pin):
    # Protected root receipt establishes process confinement. This separate SQL
    # probe measures recovery but cannot infer candidate routing from that alone.
    expected=tuple(plan[k] for k in ('release','commit','tree'))
    require(opened['model']=='amo-physical-standby-opening-v1' and opened['planSha256']==plan_pin
            and tuple(opened[k] for k in ('release','commit','tree'))==expected
            and opened['stage']=='/opt/proofofwork-api-stage-'+expected[0]
            and opened['unit']=='proofofwork-amo-marketplace-shadow-'+expected[0]+'.service'
            and opened['endpoint']==BASE
            and is_hash(opened['invocation'],32) and type(opened['pid']) is int and opened['pid']>1
            and type(opened['socketInode']) is int and opened['socketInode']>0
            and all(is_hash(opened[k]) and opened[k]==plan[k] for k in PINS if k!='databaseRolePolicySha256')
            and all(opened[k] is True for k in ('primaryQueryRouteAbsent','primaryCredentialAbsent',
               'promotionUnavailable','candidatePrivilegesConfined'))
            and 0<=time.time_ns()-opened['timeNs']<=120*10**9,'Missing fresh protected standby authority')
    started=time.time_ns()
    route=physical_standby_route(plan,opened)
    checker_binding(opened)
    private_listener_binding(opened)
    before=observe_checkpoint()
    require(before==opened['checkpoint'],'Opening canonical checkpoint differs')
    native=run_native()
    require(native['exit']==0 and native['successMarker'] is True,'Full Marketplace check failed')
    after=observe_checkpoint()
    ending_route=physical_standby_route(plan,opened)
    private_listener_binding(opened)
    require(after['height']>=before['height'] and (after['height']!=before['height'] or after==before),
            'Canonical checkpoint moved backwards')
    return {'model':'amo-physical-standby-provisional-v1','planSha256':plan_pin,'openingSha256':open_pin,
            'startedNs':started,'endedNs':time.time_ns(),'opening':before,'closing':after,'native':native,
            'openingRoute':route,'closingRoute':ending_route,'publicationEligible':False}


def verify_physical_standby_close(opened, observation, closed, plan_pin, open_pin, observation_pin):
    require(observation['model']=='amo-physical-standby-provisional-v1'
            and closed['model']=='amo-physical-standby-closing-v1'
            and observation['planSha256']==opened['planSha256']==closed['planSha256']==plan_pin
            and observation['openingSha256']==closed['openingSha256']==open_pin
            and closed['observationSha256']==observation_pin
            and all(closed[k]==opened[k] for k in ('release','commit','tree','run','unit','pid','invocation','socketInode','standbySocketInode'))
            and all(closed[k] is True for k in ('primaryQueryRouteAbsent','primaryCredentialAbsent',
               'promotionUnavailable','candidatePrivilegesConfined','recoveryContinuityVerified'))
            and observation['opening']==opened['checkpoint'] and observation['closing']==closed['checkpoint']
            and closed['openingCanonicalHash']==opened['checkpoint']['hash']
            and observation['native']['exit']==0 and observation['native']['successMarker'] is True
            and observation['publicationEligible'] is False
            and 0<=observation['startedNs']-opened['timeNs']<=120*10**9
            and 0<=observation['endedNs']-observation['startedNs']<=3700*10**9
            and 0<=closed['timeNs']-observation['endedNs']<=120*10**9
            and 0<=time.time_ns()-closed['timeNs']<=120*10**9,
            'Protected standby closing evidence rejected')
    return {'model':'amo-physical-standby-reviewed-observation-v1','publicationEligible':False,
            'openingSha256':open_pin,'observationSha256':observation_pin}


def main():
    require(socket.gethostname()=='pow-bitcoin-01' and os.geteuid()==pwd.getpwnam('powadmin').pw_uid and
            sys.flags.isolated and sys.dont_write_bytecode and not sys.flags.optimize, 'Wrong host, principal or interpreter')
    mode,release,commit,tree,*args=sys.argv[1:]
    expected=(release,commit,tree)
    if mode=='verify-standby':
        require(len(args)==8,'Invalid standby verification invocation')
        plan=evidence(*args[:2])
        opened=evidence(*args[2:4])
        observation=evidence(*args[4:6])
        closed=evidence(*args[6:8])
        require(tuple(plan[k] for k in ('release','commit','tree'))==expected
                and tuple(opened[k] for k in ('release','commit','tree'))==expected,'Standby candidate differs')
        physical_standby_route(plan,closed)
        print(json.dumps(verify_physical_standby_close(opened,observation,closed,args[1],args[3],args[5]),sort_keys=True))
        return 0
    if mode=='probe-standby':
        require(len(args)==4,'Invalid standby invocation')
        plan=evidence(*args[:2])
        opened=evidence(*args[2:4])
        require(tuple(plan[k] for k in ('release','commit','tree'))==expected,'Standby candidate differs')
        print(json.dumps(physical_standby_sample(plan,opened,args[1],args[3]),sort_keys=True))
        return 0
    require((mode=='probe' and len(args)==4) or (mode=='verify' and len(args)==8),'Invalid invocation')
    plan=evidence(*args[:2])
    w=evidence(*args[2:4])
    approved_role(plan,[w],expected)
    if mode=='probe':
        def role(v):
            checker_binding(v)
            process_binding(v)
        value=sample(w,expected,args[3],role,observe_checkpoint,run_native)
        value['reviewedRoleSha256']=args[1]
    else:
        observation=evidence(*args[4:6])
        closed=evidence(*args[6:8])
        approved_role(plan,[closed],expected)
        require(observation.get('reviewedRoleSha256')==args[1],'Observation belongs to different reviewed role')
        value=qualify(w,args[3],observation,args[5],closed,expected)
        value.update(reviewedRoleSha256=args[1],closingSha256=args[7])
    print(json.dumps(value,sort_keys=True))
    return 1 if mode=='probe' and not (value['native']['exit']==0 and value['native']['successMarker']) else 0

if __name__=='__main__':
    try:sys.exit(main())
    except (KeyError,TypeError,OSError,ValueError,subprocess.SubprocessError) as error:
        print(json.dumps({'ok':False,'errorType':type(error).__name__,'reason':str(error) if type(error) is ValueError else 'shadow evidence unavailable'}))
        sys.exit(2)
