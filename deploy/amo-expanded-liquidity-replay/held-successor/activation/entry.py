"""Template for the exact installed production owner. Rendering sets all pins."""
import hashlib
import importlib.abc
import importlib.util
import json
import os
from pathlib import Path
import re
import stat
import subprocess
import sys
from urllib.parse import parse_qsl, urlsplit

PROFILE = None
SIBLINGS = None
DEPENDENCIES = None
ROLES = None
EXTERNAL_MODULES = None
NODE_SHA256 = '41a74efb34cbde5c7632cdac0cf8bd1a14d0b8d73dc1e82755014d9a9ce70f5c'
NODE = Path('/opt/node-v24.18.0-linux-x64/bin/node')
ENV_KEYS = ('POW_INDEX_DATABASE_URL','BITCOIN_RPC_URL','BITCOIN_RPC_USER','BITCOIN_RPC_PASSWORD')


def need(ok, reason):
    if not ok:raise ValueError(reason)


def digest(raw):return hashlib.sha256(raw).hexdigest()


def canonical(doc):return (json.dumps(doc,sort_keys=True,separators=(',',':'),allow_nan=False)+'\n').encode()


def key(s):return (s.st_dev,s.st_ino,s.st_mode,s.st_uid,s.st_gid,s.st_nlink,s.st_size,s.st_mtime_ns,s.st_ctime_ns)


def protected(path,pin=None,maximum=2*1024**2,*,stage=False,executable=False):
    need(path.is_absolute() and '..' not in path.parts and path.resolve(strict=True)==path,'Noncanonical owner input')
    for parent in path.parents:
        st=parent.lstat()
        need(stat.S_ISDIR(st.st_mode) and st.st_uid==0 and not st.st_mode&0o022,'Unprotected owner ancestor')
    fd=os.open(path,os.O_RDONLY|os.O_NOFOLLOW|os.O_NOATIME|os.O_NONBLOCK|os.O_CLOEXEC)
    with os.fdopen(fd,'rb') as stream:
        st=os.fstat(fd)
        need(stat.S_ISREG(st.st_mode) and st.st_uid==0 and st.st_gid==(986 if stage else 0)
             and st.st_nlink==1 and not st.st_mode&0o022 and 0<st.st_size<=maximum
             and (stage or executable or stat.S_IMODE(st.st_mode)==0o600),'Wrong owner file custody')
        raw=stream.read(st.st_size+1)
        need(len(raw)==st.st_size and key(st)==key(os.fstat(fd))==key(path.lstat())
             and (pin is None or digest(raw)==pin),'Owner bytes or file identity changed')
    return raw


class SealedModules(importlib.abc.MetaPathFinder,importlib.abc.Loader):
    def __init__(self,sources):
        self.sources=sources
        need(not any(name in sys.modules for name in self.sources),'Production module cache was not empty')
    def find_spec(self,fullname,path=None,target=None):
        if fullname not in self.sources:return None
        return importlib.util.spec_from_loader(fullname,self,origin=str(self.sources[fullname][0]))
    def create_module(self,spec):return None
    def exec_module(self,module):
        path,raw=self.sources[module.__name__]
        module.__file__=str(path)
        exec(compile(raw,str(path),'exec'),vars(module))


def installed(owner_runtime_sha256):
    need(type(owner_runtime_sha256) is str and re.fullmatch('[a-f0-9]{64}',owner_runtime_sha256),'Exact owner package pin required')
    folder=Path(PROFILE['ownerEntry']).parent
    index=protected(folder/'RUNTIME.sha256',owner_runtime_sha256,65536)
    files={name:protected(folder/name,pin) for name,pin in SIBLINGS.items()}
    files['owner_entry.py']=protected(folder/'owner_entry.py')
    need(set(child.name for child in folder.iterdir())==set(files)|{'RUNTIME.sha256'},'Unexpected installed production member')
    need(index==''.join(digest(raw)+'  '+name+'\n' for name,raw in sorted(files.items())).encode(),
         'Production package inventory differs')
    native=Path(PROFILE['nativeRoot'])
    stage=Path('/opt/proofofwork-api-stage-'+PROFILE['releaseId'])
    dependencies={}
    for name,pin in DEPENDENCIES.items():
        path=Path(name)
        need(native in path.parents or stage in path.parents,'Foreign owner dependency')
        dependencies[name]=protected(path,pin,4*1024**2,stage=stage in path.parents)
    protected(NODE,NODE_SHA256,256*1024**2,executable=True)
    sources={name[:-3]:(folder/name,raw) for name,raw in files.items() if name.endswith('.py') and name!='owner_entry.py'}
    for name,path in EXTERNAL_MODULES.items():
        need(re.fullmatch('[a-z][a-z0-9_]*',name) and name not in sources and path in dependencies
             and Path(path).name==name+'.py','Ambiguous external production module')
        sources[name]=(Path(path),dependencies[path])
    need(set(ROLES.values())<=set(sources),'Production role is not in the authenticated module closure')
    finder=SealedModules(sources)
    sys.meta_path.insert(0,finder)
    modules={role:__import__(name) for role,name in ROLES.items()}
    host=modules['host']
    need(host.actual_script()==Path(PROFILE['ownerEntry']) and os.uname().nodename=='pow-bitcoin-01'
         and os.getuid()==os.geteuid()==os.getgid()==os.getegid()==0
         and sys.executable=='/usr/bin/python3' and sys.flags.isolated and sys.flags.dont_write_bytecode
         and os.path.samefile('/proc/self/exe','/usr/bin/python3')
         and host.read_proc('/proc/sys/kernel/random/boot_id',128).decode().strip().replace('-','')==PROFILE['bootId'],
         'Wrong actual production owner host, boot or interpreter')
    return modules,digest(files['owner_entry.py'])


def runtime_environment(environ):
    need(all(type(environ.get(k)) is str and environ[k] for k in ENV_KEYS),'Missing original local runtime configuration')
    result={key:environ[key] for key in ENV_KEYS}
    db=urlsplit(result['POW_INDEX_DATABASE_URL']);rpc=urlsplit(result['BITCOIN_RPC_URL'])
    hosts=('localhost','127.0.0.1','::1')
    need(rpc.scheme in ('http','https') and rpc.hostname in hosts and rpc.username is rpc.password is None
         and rpc.path in ('','/') and not rpc.query and not rpc.fragment,'Nonlocal Core endpoint')
    need(db.scheme in ('postgres','postgresql') and db.path=='/proof_indexer' and not db.fragment
         and (db.port in (None,5432)) and ((db.hostname in hosts and not db.query) or
         (not db.hostname and parse_qsl(db.query,keep_blank_values=True)==[('host','/var/run/postgresql')])),
         'Wrong original index database endpoint')
    return result


def authenticate(host,invocation):
    initial=host.process(invocation)
    result=subprocess.run(('/usr/bin/systemctl','show',host.UNIT,'--property='+','.join(host.PROPS)),
        stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,check=True,timeout=4,
        env={'PATH':'/usr/bin:/bin','LC_ALL':'C','HOME':'/root'})
    need(len(result.stdout)<=16384,'Unbounded production PID 1 response')
    host.match_manager(result.stdout.decode(),invocation,initial[0])
    need(host.process(invocation)==initial,'Production owner changed during PID 1 readback')


def perform(argv):
    need(len(argv)==3 and argv[0] in ('verify','run') and all(re.fullmatch('[a-f0-9]{64}',v) for v in argv[1:]),
         'Expected fixed mode, package digest and protected request digest')
    mode,owner_runtime,request_sha=argv
    modules,self_sha=installed(owner_runtime)
    path=Path(PROFILE['nativeRoot'])/('production-owner-request-'+request_sha+'.json')
    raw=protected(path,request_sha,65536);request=json.loads(raw)
    need(raw==canonical(request),'Production request must be canonical')
    result={'format':'pow-amo-production-owner-source-verification-v1','ownerRuntimeSha256':owner_runtime,
            'supervisorSha256':self_sha,'sourceManifestSha256':PROFILE['sourceBinding']['sourceManifestSha256'],
            'requestSha256':request_sha,'publicationAuthority':False}
    if mode=='verify':return result
    inv=os.environ.get('INVOCATION_ID')
    authenticate(modules['host'],inv)
    env=runtime_environment(os.environ)
    bundle=modules['bundle'].open_production(runtime_env=env,modules=modules,invocation=inv,
        supervisor_sha=self_sha,owner_runtime_sha=owner_runtime,profile=PROFILE,request=request)
    return modules['owner'].run_owner(profile=PROFILE,request=request,modules=modules,bundle=bundle,
        invocation=inv,supervisor_sha=self_sha,plan_data=modules['phase_plan'].plan_data)


if __name__=='__main__':
    try:print(json.dumps(perform(sys.argv[1:]),sort_keys=True,separators=(',',':')))
    except (Exception,KeyboardInterrupt):
        print('Production owner refused or interrupted',file=sys.stderr)
        raise SystemExit(1)
