"""Select the verifier by independently authenticated native producer identity.

The original immutable fixed-to-moving inventory is read on demand by its exact digest.
Current and historical evidence retain their own lab and producer authority.
"""
import builtins
from types import ModuleType
from pathlib import Path
import hashlib

_HIST_NATIVE=Path('/var/lib/proofofwork/amo-standby/native-replay-eb1c7b45-20261129/private-moving-suffix-tools-v1')
_HIST_RUNTIME='0582c25a74d93fea6138e0c78aee4e2f2421899c351a5bfaaf11bb8e2e38d13e'
_HIST_PRODUCERS={'wal_suffix':'ae071bb7b47870321750bb757ac5ff4d40c13ce2f7ee99e791b51bb8c25a0bd1',
                 'hot_suffix':'d82fbbe0d4d7cbf72bd0d4836771c6e5a77a178afff6d80bf5913972abf38fe4'}

def select_native_reader(kind, authority, current, *, read_protected):
    if kind not in _HIST_PRODUCERS:
        raise ValueError('Unknown native producer role')
    lab,producer,_,_,_=authority.job()
    if producer!=_HIST_PRODUCERS[kind]:
        path=Path(current.__file__)
        if (path.name!=kind+'.py' or lab.get('sourceManifestSha256')!=current.SOURCE or
                hashlib.sha256(read_protected(path,256*1024)).hexdigest()!=producer):
            raise ValueError('Wrong current native measurement source or producer')
        return current
    if lab.get('sourceManifestSha256')!='4425fc647e6dd46804262d23d16f8fbd188a7eed4fd9d49768279cd38f7f5cd0':
        raise ValueError('Original producer belongs to another measured source')
    inventory=read_protected(_HIST_NATIVE/'RUNTIME.sha256',8192)
    if hashlib.sha256(inventory).hexdigest()!=_HIST_RUNTIME:
        raise ValueError('Historical native inventory differs')
    # hot_seed.verify_seed imports the paired hot_suffix. Keep both original modules
    # private to this inspection; never replace process-wide modules or their bindings.
    pins={kind:producer}
    if kind=='hot_suffix':
        pins['hot_seed']='cd45a6c4f064d5c47660d5edfd758881e34511be3dfc295e7d79ebbc27977014'
    modules={name:ModuleType('original_'+name) for name in pins}
    def original_import(name,globals=None,locals=None,fromlist=(),level=0):
        if level==0 and name in modules:
            return modules[name]
        return builtins.__import__(name,globals,locals,fromlist,level)
    for name,pin in pins.items():
        path=_HIST_NATIVE/(name+'.py')
        if inventory.splitlines().count((pin+'  '+path.name).encode())!=1:
            raise ValueError('Original native reader missing from reviewed inventory')
        contents=read_protected(path,256*1024)
        if hashlib.sha256(contents).hexdigest()!=pin:
            raise ValueError('Original native reader bytes differ')
        module=modules[name]
        module.__file__=str(path)
        module.__dict__['__builtins__']=dict(vars(builtins),__import__=original_import)
        exec(compile(contents,str(path),'exec'),module.__dict__)
    return modules[kind]
