"""Held AMO runtime installation through the pinned scoped deployment kernel.

The original controller's atomic install, source-overwrite, dependency-closure
and metadata checks are retained. This adapter neither acquires the parent's
operations lock nor stops/starts units. It is invoked by an authenticated owner
only, under a live hold and before its separately authorized native COMMIT.
"""
import ast
import base64
import ctypes
import hashlib
import json
import os
from pathlib import Path
import re
import stat
import subprocess
import types

SCOPED_SOURCE_SHA256 = '91b297647783207634b9795b367211c970a57170c1ef77694160d48236d1c6cd'
LIVE = Path('/opt/proofofwork-api')
NODE = Path('/opt/node-v24.18.0-linux-x64/bin/node')
NODE_SHA256 = '41a74efb34cbde5c7632cdac0cf8bd1a14d0b8d73dc1e82755014d9a9ce70f5c'
PATHS = frozenset({
 'declarations/work-amo-expanded-liquidity.txt', 'scripts/backfill-proof-indexer.mjs',
 'server/amo-browse-snapshot.mjs', 'server/db/expanded-batch-parent.mjs',
 'server/db/native-transition-storage.mjs', 'server/db/permission-supersession.mjs',
 'server/db/proof-index-reader.mjs', 'server/db/work-batch-reader.mjs',
 'server/db/work-mail-batch-reader.mjs', 'server/proof-api.mjs',
 'server/sql/proof-indexer-v1.sql', 'server/token-listing-lifecycle.mjs',
 'server/work-amo-expanded-liquidity.mjs', 'server/work-amo-v5-raw.mjs',
 'server/work-amo-v8.mjs', 'server/work-precision-v2-schema.mjs',
 'src/shared/protocol/workAmoBookFace.mjs', 'src/shared/protocol/workAmoExpandedLiquidity.mjs'})
SOURCE_FIELDS = {'sourceCommit','sourceTree','baselineCommit','sourceManifestSha256',
                 'dependencySha256','baselineSourceSha256','candidateSourceSha256'}
MAX_SOURCE_BYTES = 4*1024**2
MAX_TOTAL_SOURCE_BYTES = 8*1024**2
MAX_PLAN_BYTES = 12*1024**2
METADATA_OWNERS = frozenset({(0,0),(0,986),(1000,1000)})
DECLARATION = 'declarations/work-amo-expanded-liquidity.txt'


def need(ok, reason):
    if not ok:raise ValueError(reason)


def sha(raw):return hashlib.sha256(raw).hexdigest()


def pin(value, size=64):return type(value) is str and re.fullmatch('[a-f0-9]{'+str(size)+'}',value) is not None


def canonical(value):return (json.dumps(value,sort_keys=True,separators=(',',':'),allow_nan=False)+'\n').encode()


def validate_plan(plan, source, release):
    fields={'format','releaseId','sourceBinding','baselineHead','nodeSha256',
            'controllerSha256','dependencies','sourceMetadata','sources','publicationAuthority'}
    version=plan.get('format') if type(plan) is dict else None
    need(type(plan) is dict and version in ('pow-amo-held-publication-runtime-plan-v1','pow-amo-held-publication-runtime-plan-v2')
         and set(plan)==fields|({'sourceDirectories'} if version.endswith('-v2') else set())
         and len(canonical(plan))<=MAX_PLAN_BYTES and plan['releaseId']==release
         and plan['sourceBinding']==source and type(source) is dict and set(source)==SOURCE_FIELDS
         and all(pin(v,40 if k in ('sourceCommit','sourceTree','baselineCommit') else 64) for k,v in source.items())
         and release.startswith(source['sourceCommit'][:12]+'-') and pin(plan['baselineHead'],40)
         and plan['controllerSha256']==SCOPED_SOURCE_SHA256 and plan['nodeSha256']==NODE_SHA256
         and plan['publicationAuthority'] is False,'Exact reviewed runtime plan required')
    rows=plan['sources'];metadata=plan['sourceMetadata'];dependencies=plan['dependencies']
    need(type(rows) is list and len(rows)==len(PATHS) and {r.get('path') for r in rows}==PATHS
         and type(metadata) is dict and set(metadata)==PATHS,'Exact AMO runtime source set required')
    candidates={}
    for row in rows:
        need(type(row) is dict and set(row)=={'path','before','after','candidateSha256','base64'}
             and (row['before'] is None or pin(row['before'])) and pin(row['after']) and pin(row['candidateSha256'])
             and type(row['base64']) is str,'Runtime source row differs')
        raw=base64.b64decode(row['base64'],validate=True)
        need(0<len(raw)<=MAX_SOURCE_BYTES and sha(raw)==row['after'],'Runtime source content differs')
        raw.decode('utf-8');candidates[row['path']]=raw
        meta=metadata[row['path']]
        need(type(meta) is dict and set(meta)=={'uid','gid','mode'} and all(type(v) is int and v>=0 for v in meta.values())
             and meta['mode'] in (0o600,0o640,0o644) and (meta['uid'],meta['gid']) in METADATA_OWNERS,
             'Runtime source metadata differs')
    need(sum(map(len,candidates.values()))<=MAX_TOTAL_SOURCE_BYTES,'AMO source delta exceeds measured source allowance')
    if version.endswith('-v2'):validate_directories(plan['sourceDirectories'],rows)
    need(type(dependencies) is dict and 1<=len(dependencies)<=2000
         and {'package.json','package-lock.json'}<=dependencies.keys()
         and all(type(k) is str and pin(v) for k,v in dependencies.items()),'Complete reviewed runtime dependencies required')
    return candidates


def controller(raw, rows):
    need(type(raw) is bytes and sha(raw)==SCOPED_SOURCE_SHA256,'Scoped controller source changed')
    # Only source-policy constants change in this derived kernel. The existing
    # install/fence/metadata functions remain byte-for-byte original source.
    tree=ast.parse(raw)
    new={r['path'] for r in rows if r['before'] is None}
    lines=raw.decode().splitlines(keepends=True)
    changes=[]
    for name,value in (('NEW','frozenset('+repr(new)+')'),('ALLOWED',repr(PATHS))):
        found=[n for n in tree.body if isinstance(n,ast.Assign) and len(n.targets)==1 and isinstance(n.targets[0],ast.Name) and n.targets[0].id==name]
        need(len(found)==1,'Scoped source-policy anchor differs')
        n=found[0];changes.append((n.lineno-1,n.end_lineno,name+' = '+value+'\n'))
    for start,end,text in sorted(changes,reverse=True):lines[start:end]=[text]
    mod=types.ModuleType('amo_held_publication_scoped_runtime')
    exec(compile(''.join(lines),'<pinned-scoped-AMO-runtime>','exec'),vars(mod))
    return mod


def cleanup_source_temps(root,kernel,rows,metadata,stamp):
    """Remove only this proved no-commit attempt's exact source temporaries.

    Atomic creation briefly uses two hardlinks. An interruption between link and
    unlink is recoverable only when both names identify the same expected new
    helper inode. Unknown content, ownership or links are preserved and refused.
    """
    for row in rows:
        target=root/row['path']
        for kind,wanted in (('candidate',row['after']),('rollback',row['before'])):
            temporary=target.with_name(target.name+'.amo-browse-'+kind+'-'+stamp)
            if not os.path.lexists(temporary):continue
            need(wanted is not None,'Unexpected temporary for an absent original helper')
            st=temporary.lstat();meta=metadata[row['path']]
            need(temporary.resolve(strict=True)==temporary and stat.S_ISREG(st.st_mode) and (st.st_uid,st.st_gid) in ((0,0),(0,meta['gid']),(meta['uid'],meta['gid'])) and stat.S_IMODE(st.st_mode) in (0o600,meta['mode'])
                 and 0<st.st_size<=MAX_SOURCE_BYTES,'Unattributable runtime temporary metadata')
            shared=(st.st_nlink==2 and kind=='candidate' and row['before'] is None and
                    target.exists() and os.path.samestat(st,target.lstat()))
            need(st.st_nlink==1 or shared,'Unattributable runtime temporary links')
            with os.fdopen(os.open(temporary,os.O_RDONLY|os.O_NOFOLLOW|os.O_NONBLOCK|os.O_NOATIME),'rb') as stream:
                need(st==os.fstat(stream.fileno()),'Runtime temporary changed before recovery')
                raw=stream.read(MAX_SOURCE_BYTES+1)
                need(len(raw)==st.st_size and sha(raw)==wanted and st==os.fstat(stream.fileno())==temporary.lstat(),
                     'Runtime temporary content differs from exact approved source')
            temporary.unlink();kernel.sync(target.parent)
            if shared:need(target.lstat().st_nlink==1,'New helper still has unknown links')


def validate_directories(directories,rows):
    need(type(directories) is dict and set(directories)=={'declarations'},'Exact declaration directory required')
    spec=directories['declarations']
    need(type(spec) is dict and set(spec)=={'before','after'},'Directory source contract differs')
    after=spec['after'];before=spec['before']
    need(type(after) is dict and set(after)=={'uid','gid','mode'} and all(type(v) is int for v in after.values())
         and (after['uid'],after['gid']) in METADATA_OWNERS and after['mode'] in (0o750,0o755),
         'Directory metadata differs')
    row=next((r for r in rows if r['path']==DECLARATION),None)
    need(row is not None,'Declaration source is missing')
    if before is None:
        need(after=={'uid':0,'gid':0,'mode':0o755} and row['before'] is None,
             'New declaration directory must be empty and independently held')
    else:
        need(type(before) is dict and set(before)=={'device','inode','uid','gid','mode'} and
             all(type(v) is int and v>=0 for v in before.values()) and 0<before['device']<=2**53-1 and 0<before['inode']<=2**53-1 and
             {k:before[k] for k in after}==after,'Existing declaration directory identity differs')
    return spec


def directory_identity(path):
    st=path.lstat()
    need(path.resolve(strict=True)==path and stat.S_ISDIR(st.st_mode) and not st.st_mode&0o7022,
         'Unprotected declaration directory')
    return dict(device=st.st_dev,inode=st.st_ino,uid=st.st_uid,gid=st.st_gid,mode=stat.S_IMODE(st.st_mode))


def move_directory_no_replace(source,target):
    # Linux provides the no-overwrite guarantee that plain rename lacks for directories.
    libc=ctypes.CDLL(None,use_errno=True)
    rename=libc.renameat2
    rename.argtypes=(ctypes.c_int,ctypes.c_char_p,ctypes.c_int,ctypes.c_char_p,ctypes.c_uint)
    rename.restype=ctypes.c_int
    if rename(-100,os.fsencode(source),-100,os.fsencode(target),1)!=0:
        error=ctypes.get_errno();raise OSError(error,os.strerror(error),str(target))


class DeclarationDirectory:
    """One exact source parent, with an inode journal before its atomic live move."""
    def __init__(self,root,folder,spec,plan_sha256,stamp,kernel,guard):
        self.root,self.folder,self.spec=Path(root),Path(folder),spec
        self.target=self.root/'declarations';self.staged=self.folder/'declarations-staged'
        self.record=self.folder/'declarations-directory.json';self.abandoned=self.folder/'declarations-abandoned.json'
        self.plan_sha256,self.stamp,self.kernel,self.guard=plan_sha256,stamp,kernel,guard

    def journal(self):
        if not os.path.lexists(self.record):return None
        st=self.record.lstat()
        need((st.st_uid,st.st_gid,stat.S_IMODE(st.st_mode),st.st_nlink)==(0,0,0o600,1),'Directory journal custody differs')
        raw=self.kernel.safe_read(self.record,65536);value=json.loads(raw)
        need(raw==canonical(value) and set(value)=={'format','planSha256','identity'} and
             value['format']=='pow-amo-runtime-declaration-directory-v1' and value['planSha256']==self.plan_sha256,
             'Declaration directory journal differs')
        identity=value['identity']
        need(type(identity) is dict and set(identity)=={'device','inode','uid','gid','mode'} and
             all(type(v) is int and v>=0 for v in identity.values()) and 0<identity['device']<=2**53-1 and 0<identity['inode']<=2**53-1 and
             {k:identity[k] for k in self.spec['after']}==self.spec['after'],'Owned declaration directory metadata differs')
        return identity

    def contents(self,path,temporaries=False):
        allowed={'work-amo-expanded-liquidity.txt'}
        if temporaries:allowed|={'work-amo-expanded-liquidity.txt.amo-browse-'+v+'-'+self.stamp for v in ('candidate','rollback')}
        need(set(os.listdir(path))<=allowed,'Foreign declaration directory contents')

    def inspect(self,temporaries=False):
        before=self.spec['before']
        if before is not None:
            need(directory_identity(self.target)==before,'Original declaration directory was replaced')
            self.contents(self.target,temporaries);return True
        saved=self.journal()
        if os.path.lexists(self.target):
            need(saved is not None and directory_identity(self.target)==saved and not os.path.lexists(self.staged),
                 'Foreign declaration directory or changed owned inode')
            self.contents(self.target,temporaries);return True
        if os.path.lexists(self.staged):
            need(saved is not None and directory_identity(self.staged)==saved and not os.listdir(self.staged),
                 'Unowned or nonempty staged declaration directory')
        elif saved is not None:
            raw=self.kernel.safe_read(self.abandoned,65536)
            need(raw==canonical({'planSha256':self.plan_sha256,'identity':saved,'abandoned':True}),
                 'Owned declaration directory disappeared')
        return False

    def prepare(self):
        need(self.guard() is True,'Held directory owner withdrew')
        if self.spec['before'] is not None:self.inspect();return
        need(not self.inspect() and not os.path.lexists(self.record) and not os.path.lexists(self.abandoned)
             and not os.path.lexists(self.staged),'Declaration directory creation already attempted')
        need(self.folder.stat().st_dev==self.root.stat().st_dev,'Declaration directory move crosses filesystems')
        self.staged.mkdir(mode=0o755);os.chmod(self.staged,0o755)
        identity=directory_identity(self.staged)
        need({k:identity[k] for k in self.spec['after']}==self.spec['after'],'Staged declaration directory metadata differs')
        self.kernel.sync(self.staged);self.kernel.sync(self.folder)
        self.kernel.durable(self.record,canonical({'format':'pow-amo-runtime-declaration-directory-v1',
            'planSha256':self.plan_sha256,'identity':identity}));self.kernel.sync(self.folder)
        need(self.guard() is True,'Held directory owner withdrew before move')
        move_directory_no_replace(self.staged,self.target)
        self.kernel.sync(self.folder);self.kernel.sync(self.root)
        need(self.inspect(),'Owned declaration directory is absent after move')

    def recover(self):
        need(self.guard() is True,'Held directory recovery owner withdrew')
        present=self.inspect(temporaries=True)
        if not present and os.path.lexists(self.staged):
            identity=self.journal()
            raw=canonical({'planSha256':self.plan_sha256,'identity':identity,'abandoned':True})
            if os.path.lexists(self.abandoned):need(self.kernel.safe_read(self.abandoned,65536)==raw,'Directory recovery journal changed')
            else:self.kernel.durable(self.abandoned,raw)
            self.kernel.sync(self.folder);self.staged.rmdir();self.kernel.sync(self.folder)
        # The original file kernel retains newly created helpers on rollback.
        # Keep a moved, authenticated directory under the same exact policy.
        return present


class RuntimeDelta:
    """The native owner pins the plan/source and supplies its real held fence."""
    def __init__(self, *, plan, source_manifest, source, release, scope, scoped_source, guard, verify_admission_closed, plan_sha256):
        self.plan,self.source,self.release=plan,source,release
        self.bytes=validate_plan(plan,source,release)
        need(type(source_manifest) is bytes and sha(source_manifest)==source['sourceManifestSha256'], 'Runtime native source manifest changed')
        manifest=json.loads(source_manifest)
        need(manifest['sourceCommit']==source['sourceCommit'] and manifest['sourceTree']==source['sourceTree']
             and manifest['activeRoot']==str(LIVE),'Runtime and native replay source identity differ')
        self.manifest=manifest
        for row in plan['sources']:
            bound=manifest['files'].get(row['path'])
            if bound is not None and bound['composedLoaded']:
                need(row['after']==bound['composed'] and row['before']==bound['active'], 'Runtime changes the native qualified composition')
        self.kernel=controller(scoped_source,plan['sources'])
        for name in plan['dependencies']:
            if name!='declarations/work-amo-expanded-liquidity.txt':self.kernel.source_path(name)
        self.scope=Path(scope)
        need(re.fullmatch('production-owner-[a-f0-9]{32}',self.scope.name)
             and self.scope.parent==Path('/var/lib/proofofwork/amo-standby/native-replay-'+source['sourceCommit'][:8]+'-'+release.split('-')[1][:8]),
             'Runtime delta is outside the exact production owner')
        self.folder=self.scope/'runtime-source-delta'
        self.guard=guard
        self.verify_admission_closed=verify_admission_closed
        need(callable(guard) and callable(verify_admission_closed) and pin(plan_sha256) and sha(canonical(plan))==plan_sha256,
             'Independently approved runtime plan and closed-admission observer required')
        self.plan_sha256=plan_sha256
        self.installed=False
        self.declaration_directory=(DeclarationDirectory(LIVE,self.folder,plan['sourceDirectories']['declarations'],
            plan_sha256,self.scope.name,self.kernel,self.fence_owner) if 'sourceDirectories' in plan else None)
        self._metadata={k:tuple(v[n] for n in ('uid','gid','mode')) for k,v in plan['sourceMetadata'].items()}

    def fence_owner(self):
        need(os.getuid()==os.geteuid()==os.getgid()==os.getegid()==0 and os.uname().nodename.split('.')[0]=='pow-bitcoin-01'
             and self.guard() is True and self.verify_admission_closed() is True,'Original held production owner or closed admission withdrew')
        for parent in (self.scope,*self.scope.parents):
            s=parent.lstat()
            need(parent.resolve(strict=True)==parent and stat.S_ISDIR(s.st_mode) and s.st_uid==s.st_gid==0
                 and not s.st_mode&0o022 and (parent!=self.scope or stat.S_IMODE(s.st_mode)==0o700),'Runtime owner custody changed')
        return True

    def read_original(self,row):
        if row['path']==DECLARATION and row['before'] is None and self.declaration_directory is not None:
            if not self.declaration_directory.inspect():return None
        return self.kernel.safe_read(LIVE/row['path'],MAX_SOURCE_BYTES,absent=row['before'] is None)

    def source_fence(self, phase):
        return self._source_fence(phase,False)

    def _source_fence(self,phase,pristine_directory):
        self.fence_owner()
        env={'PATH':'/usr/bin:/bin','LC_ALL':'C','GIT_OPTIONAL_LOCKS':'0','GIT_NO_REPLACE_OBJECTS':'1'}
        actual=subprocess.check_output(['/usr/bin/git','-c','safe.directory='+str(LIVE),'-C',str(LIVE),'rev-parse','HEAD'],env=env,timeout=5).decode().strip()
        need(actual==self.plan['baselineHead'],'Live Git provenance changed; never reset runtime overlays')
        stage=Path('/opt/proofofwork-api-stage-'+self.release)
        selected=subprocess.check_output(['/usr/bin/git','-c','safe.directory='+str(stage),'-C',str(stage),'rev-parse','HEAD','HEAD^{tree}'],env=env,timeout=5).decode().splitlines()
        need(selected==[self.source['sourceCommit'],self.source['sourceTree']],'Current committed runtime stage changed')
        for row in self.plan['sources']:
            need(sha(self.kernel.safe_read(stage/row['path']))==row['candidateSha256'],'Current committed runtime file changed')
        if pristine_directory and self.declaration_directory is not None:
            need(phase=='baseline','Unsealed directory recovery requires the exact original baseline')
            directory=self.declaration_directory
            if directory.spec['before'] is None:
                need(not os.path.lexists(directory.target),'Live declaration parent changed before a sealed source intent')
                directory_present=False
            else:
                need(directory_identity(directory.target)==directory.spec['before'],'Original declaration directory changed')
                directory.contents(directory.target);directory_present=True
        else:directory_present=True if self.declaration_directory is None else self.declaration_directory.inspect()
        if phase in ('baseline','rollback'):
            fenced=self.plan if directory_present else {**self.plan,'sources':[r for r in self.plan['sources'] if r['path']!=DECLARATION]}
            self.kernel.fence(LIVE,fenced,self.bytes,phase)
        else:
            need(phase=='installed','Unknown runtime phase')
            for row in self.plan['sources']:need(sha(self.kernel.safe_read(LIVE/row['path']))==row['after'],'Installed runtime source differs')
            for path,digest in self.plan['dependencies'].items():
                if path not in PATHS:need(sha(self.kernel.safe_read(LIVE/path))==digest,'Unrelated runtime overlay changed')
            need(self.kernel.dependency_closure(LIVE)<=self.plan['dependencies'].keys()|PATHS,'Installed runtime dependency is not bound')
        self.kernel.metadata_fence(LIVE,self.plan['sourceMetadata'],phase)
        self.fence_owner()
        return True

    def install(self):
        self.source_fence('baseline')
        need(not os.path.lexists(self.folder),'Runtime source attempt already exists')
        self.folder.mkdir(mode=0o700);self.kernel.sync(self.scope)
        self.kernel.durable(self.folder/'plan.json',canonical(self.plan))
        total=0
        for index,row in enumerate(self.plan['sources']):
            before=self.read_original(row)
            need((sha(before) if before is not None else None)==row['before'],'Original runtime source changed before preservation')
            if before is not None:
                total+=len(before);need(total<=MAX_TOTAL_SOURCE_BYTES,'Original source delta exceeds measured source allowance')
                self.kernel.durable(self.folder/f'before-{index}.mjs',before)
            self.kernel.durable(self.folder/f'candidate-{index}.mjs',self.bytes[row['path']])
        self.kernel.sync(self.folder)
        need(sha(self.kernel.safe_read(NODE,256*1024**2))==NODE_SHA256,'Runtime Node executable changed')
        for index,row in enumerate(self.plan['sources']):
            if row['path'].endswith('.mjs'):
                subprocess.run([str(NODE),'--check',str(self.folder/f'candidate-{index}.mjs')],check=True,capture_output=True,
                               timeout=20,env={'PATH':'/usr/bin:/bin','LC_ALL':'C'})
        self.source_fence('baseline')
        if self.declaration_directory is not None:self.declaration_directory.prepare()
        self.kernel.durable(self.folder/'install-intent.json',canonical({'planSha256':self.plan_sha256,'publicationAuthority':False}))
        self.kernel.sync(self.folder)
        self.kernel.install(LIVE,self.folder,self.plan['sources'],self._metadata,True,self.scope.name)
        self.source_fence('installed')
        result={'format':'pow-amo-held-publication-runtime-result-v1','installed':True,'sourceManifestSha256':self.source['sourceManifestSha256'],
                'runtimePlanSha256':self.plan_sha256,'sourceCommit':self.source['sourceCommit'],'baselineHead':self.plan['baselineHead'],
                'servicesStillHeld':True,'newListAdmissionClosed':True,'publicationAuthority':False}
        raw=canonical(result);self.kernel.durable(self.folder/'installed.json',raw);self.kernel.sync(self.folder)
        self.installed=True
        return {**result,'runtimeReceiptSha256':sha(raw)}

    def restore_after_no_commit(self, proof):
        need(type(proof) is dict and proof.get('independentNoCommitObserved') is True
             and proof.get('originalRuntimeSafeToRestore') is True and pin(proof.get('proofSha256'))
             and proof.get('publicationAuthority') is False,'Independent original-generation proof is required before source rollback')
        self.fence_owner()
        if not os.path.lexists(self.folder):return self.source_fence('baseline')
        need(self.folder.resolve(strict=True)==self.folder and self.folder.stat().st_uid==self.folder.stat().st_gid==0
             and stat.S_IMODE(self.folder.stat().st_mode)==0o700,'Runtime source journal custody changed')
        if not os.path.lexists(self.folder/'plan.json'):
            need(not os.path.lexists(self.folder/'install-intent.json') and not os.path.lexists(self.folder/'installed.json'),
                 'Unsealed runtime attempt claims a live source effect')
            # A crash after creating private scratch is not source-install evidence.
            # Preserve it without adopting/deleting it; only independently proved
            # exact original live bytes, metadata and dependencies permit return.
            return self._source_fence('baseline',True)
        need(self.kernel.safe_read(self.folder/'plan.json',MAX_PLAN_BYTES)==canonical(self.plan),'Runtime source journal does not match approval')
        intent=os.path.lexists(self.folder/'install-intent.json')
        if not intent and self.declaration_directory is not None and self.declaration_directory.journal() is None:
            need(not os.path.lexists(self.folder/'installed.json'),'Unsealed source attempt claims installation')
            return self._source_fence('baseline',True)
        if self.declaration_directory is not None:self.declaration_directory.recover()
        if intent:
            need(self.kernel.safe_read(self.folder/'install-intent.json')==canonical({'planSha256':self.plan_sha256,'publicationAuthority':False}),
                 'Runtime install intent changed')
            for index,row in enumerate(self.plan['sources']):
                need(sha(self.kernel.safe_read(self.folder/f'candidate-{index}.mjs'))==row['after'],'Preserved candidate source changed')
                if row['before'] is not None:need(sha(self.kernel.safe_read(self.folder/f'before-{index}.mjs'))==row['before'],'Preserved original source changed')
            cleanup_source_temps(LIVE,self.kernel,self.plan['sources'],self.plan['sourceMetadata'],self.scope.name)
            self.kernel.install(LIVE,self.folder,self.plan['sources'],self._metadata,False,self.scope.name)
        return self.source_fence('rollback')
