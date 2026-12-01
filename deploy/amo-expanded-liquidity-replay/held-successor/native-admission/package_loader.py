"""Load exact root-owned source packages without sharing generic module globals."""
import builtins,hashlib,os,re,stat
from pathlib import Path
from types import ModuleType

def need(ok,why):
    if not ok:raise ValueError(why)
def sha(raw):return hashlib.sha256(raw).hexdigest()
def protected(path,pin=None,limit=2*1024**2,private=True,group=0):
    path=Path(path)
    for parent in path.parents:
        s=parent.lstat();need(parent.resolve(strict=True)==parent and stat.S_ISDIR(s.st_mode) and s.st_uid==0 and not s.st_mode&0o022,'Source package parent custody differs')
    fd=os.open(path,os.O_RDONLY|os.O_NOFOLLOW|os.O_NONBLOCK|os.O_NOATIME)
    try:
        s=os.fstat(fd);need(stat.S_ISREG(s.st_mode) and s.st_uid==0 and s.st_gid==group and s.st_nlink==1 and not s.st_mode&0o022 and
            (not private or stat.S_IMODE(s.st_mode)==0o600) and 0<s.st_size<=limit,'Source package member custody differs')
        with os.fdopen(os.dup(fd),'rb') as stream:raw=stream.read(limit+1)
        need(len(raw)==s.st_size and s==os.fstat(fd)==path.lstat() and (pin is None or sha(raw)==pin),'Source package member changed');return raw
    finally:os.close(fd)

class Package:
    def __init__(self,root,inventory_sha256,*,output_directories=()):
        self.root=Path(root);self.inventory_sha256=inventory_sha256;self.modules={}
        need(output_directories in ((),('runs',),('requests','runs')),'Unknown native output namespace')
        self.output_directories=output_directories;self.retained={};self.retained_root=None
        raw=protected(self.root/'RUNTIME.sha256',inventory_sha256,65536)
        rows=raw.decode('ascii').splitlines();self.pins={}
        need(1<=len(rows)<=256 and raw.endswith(b'\n'),'Bounded source inventory required')
        for line in rows:
            m=re.fullmatch(r'([a-f0-9]{64})  ([a-zA-Z][a-zA-Z0-9_.-]{0,100}\.(?:py|mjs|json|sql))',line)
            need(m is not None and m[2] not in self.pins,'Ambiguous source inventory member');self.pins[m[2]]=m[1]
        need(list(self.pins)==sorted(self.pins),'Source inventory order differs')
        self.source={name:protected(self.root/name,pin) for name,pin in self.pins.items()}
        self.reopen()
    def reopen(self):
        actual=set(p.name for p in self.root.iterdir())
        need(actual-set(self.output_directories)==set(self.pins)|{'RUNTIME.sha256'},'Unreviewed source package member')
        for name in set(self.output_directories)&actual:
            path=self.root/name;s=path.lstat();need(path.resolve(strict=True)==path and stat.S_ISDIR(s.st_mode) and s.st_uid==s.st_gid==0 and stat.S_IMODE(s.st_mode)==0o700,'Native output namespace custody differs')
        need(protected(self.root/'RUNTIME.sha256',self.inventory_sha256,65536)==b''.join((pin+'  '+name+'\n').encode() for name,pin in self.pins.items()),'Source package inventory changed')
        for name,pin in self.pins.items():need(protected(self.root/name,pin)==self.source[name],'Source package bytes changed')
        if self.retained_root is not None:
            entry=self.module('disk_entry');entry.inspect_inventory(entry.ORIGINAL,entry.ORIGINAL_PIN,original=True)
            for name,raw in self.retained.items():need(protected(self.retained_root/name,sha(raw),256*1024)==raw,'Original retained source changed')
        return True
    def retained_sources(self):
        if self.retained_root is not None:return
        need('disk_entry.py' in self.source,'No independently reviewed historical bootstrap in this package')
        entry=self.module('disk_entry')
        need(str(entry.ORIGINAL)=='/var/lib/proofofwork/amo-standby/native-replay-eb1c7b45-20261129/private-moving-suffix-tools-v1' and
             entry.ORIGINAL_PIN=='0582c25a74d93fea6138e0c78aee4e2f2421899c351a5bfaaf11bb8e2e38d13e',
             'Unknown immutable historical source closure')
        entry.inspect_inventory(entry.ORIGINAL,entry.ORIGINAL_PIN,original=True)
        raw=protected(entry.ORIGINAL/'RUNTIME.sha256',entry.ORIGINAL_PIN,8192)
        members={line.split(b'  ')[1].decode():line.split(b'  ')[0].decode() for line in raw.splitlines()}
        need(len(members)==18 and {'stock.py','suffix_provenance.py','evidence_paths.py'}<=set(members),
             'Incomplete original moving-runtime import closure')
        self.retained={name:protected(entry.ORIGINAL/name,pin,256*1024) for name,pin in members.items()}
        self.retained_root=entry.ORIGINAL
    def module(self,name):
        need(re.fullmatch('[a-zA-Z][a-zA-Z0-9_]*',name or ''),'Unknown compiled source module')
        if name+'.py' not in self.source:
            self.retained_sources()
        need(name+'.py' in self.source or name+'.py' in self.retained,'Unknown compiled source module')
        if name in self.modules:return self.modules[name]
        own=name+'.py' in self.source
        raw=(self.source if own else self.retained)[name+'.py']
        module=ModuleType(name);module.__file__=str((self.root if own else self.retained_root)/(name+'.py'));module.__package__=''
        def scoped_import(imported,globals=None,locals=None,fromlist=(),level=0):
            need(level==0,'Relative imports are not permitted in standalone native package')
            if imported+'.py' in self.source or imported+'.py' in self.retained:return self.module(imported)
            if imported in ('stock','suffix_provenance','evidence_paths','runtime_binding','incremental_capacity','prepare_private'):
                self.retained_sources();return self.module(imported)
            return builtins.__import__(imported,globals,locals,fromlist,level)
        namespace=dict(vars(builtins));namespace['__import__']=scoped_import
        def scoped_exec(code,globals=None,locals=None,*,closure=None):
            need(globals is not None,'Pinned native dynamic execution requires explicit isolated module globals')
            globals.setdefault('__builtins__',namespace)
            if closure is None:return builtins.exec(code,globals,locals)
            return builtins.exec(code,globals,locals,closure=closure)
        namespace['exec']=scoped_exec;module.__dict__['__builtins__']=namespace
        self.modules[name]=module
        try:exec(compile(raw,module.__file__,'exec'),vars(module))
        except BaseException:del self.modules[name];raise
        return module
