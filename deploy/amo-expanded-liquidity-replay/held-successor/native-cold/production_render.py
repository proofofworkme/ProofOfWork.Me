"""Separate genuine production cold modules over the already rendered exact held kernel.

Private and rollback source retain their own formats. Only production modules
read POWAMOPA, retain same-pass tail wires, and attach production owner capsules.
"""
import ast,re,runpy
from pathlib import Path
HERE=Path(__file__).resolve().parent
R=runpy.run_path(str(HERE/'held_render.py'))
need,replace,sha,inventory=(R[k] for k in ('need','replace','sha','inventory'))
RENAMES={k:'production_'+k[5:] for k in ('held_child','held_context','held_plan','held_custody','held_launcher','held_worker','held_peer',
    'held_wal_suffix','held_source_adapter','held_selection','held_launch','held_entry')}
RENAMES['held_source']='production_source'
def typed(code):
    for old,new in RENAMES.items():code=re.sub(r'(?<![A-Za-z0-9_])'+old+r'(?![A-Za-z0-9_])',new,code)
    for old,new in (
        ('COLD_HELD_CONFIG','COLD_PRODUCTION_CONFIG'),('HELD_RUNTIME','PRODUCTION_RUNTIME'),('HELD_WAL_PRODUCER','PRODUCTION_WAL_PRODUCER'),
        ('private-current-held-cold','private-current-production-cold'),('pow-amo-current-held-cold','pow-amo-current-production-cold'),
        ('pow-amo-held-measured-canonical-suffix-wal-v1','pow-amo-production-measured-canonical-suffix-wal-v1'),
        ('amo-held-','amo-production-'),("'held-rehearsal-'","'production-owner-'")):
        code=code.replace(old,new)
    return code

def render(held_files,*,production_source_files,production_child_bytes,prepared_root,private_invocation):
    files=dict(held_files);given=files.pop('RUNTIME.sha256');need(inventory(files)==given and 'held_entry.py' in files,'Complete original current held package required')
    need(set(production_source_files)=={'production_source.py','production_wire.py','production_source_binding.py'} and
         all(type(raw) is bytes and 0<len(raw)<=256*1024 for raw in production_source_files.values()),'Actual genuine production reader closure required')
    need(type(production_child_bytes) is bytes and b"FORMAT = 'pow-amo-production-calibration-child-v1'" in production_child_bytes and
         b"'production_entry.py'" in production_child_bytes,'Actual separately compiled production owner child witness required')
    profile={};exec(compile(files['candidate_profile.py'],'<cold-production-profile>','exec'),{'__builtins__':{}},profile)
    need(re.fullmatch('[a-f0-9]{32}',private_invocation) and int(private_invocation,16)>0 and
         prepared_root=='/data/amo-implementation-tests-20261201-xm9w4mzq/prepared-stage-'+profile['SOURCE']['sourceCommit'][:12]+'-'+private_invocation,
         'Exact approved original native preparation spool root required')
    files.update(production_source_files);files['production_child.py']=production_child_bytes
    for old,new in RENAMES.items():
        if old in ('held_source','held_child','held_entry'):continue
        files[new+'.py']=typed(files[old+'.py'].decode()).encode()
    files['production_tail.py']=(HERE/'production_tail.py').read_bytes()
    files['production_readback.py']=(HERE/'production_readback.py').read_bytes()
    files['tail_codec.py']=(HERE.parent/'native-admission/chunk_census.py').read_bytes()
    original=(HERE.parent/'native-admission/chunk_entry.py').read_text();lines=original.splitlines(keepends=True)
    names={'need','sha','pin','need_dir','stable','protected','fsync_dir','save','spool_stat'}
    selected=[n for n in ast.parse(original).body if isinstance(n,ast.FunctionDef) and n.name in names]
    need(len(selected)==len(names),'Actual protected spool helper closure changed')
    files['tail_files.py']=('import hashlib,os,re,stat\nfrom pathlib import Path\n'+''.join(''.join(lines[n.lineno-1:n.end_lineno])+'\n' for n in selected)).encode()
    source=files['production_source_adapter.py'].decode()
    source=source.replace('class Source:', 'from chunk_source import PreparedChunkSource\nimport production_tail\nclass Source(PreparedChunkSource):')
    source=replace(source,'        self.canonical()\n    def canonical', '        self.canonical()\n        self._current_wire=None;self._chunks_observed=False;self.tail=None\n        self.tail_sha=None\n    def canonical')
    source=replace(source,'        return self.canonical()','        self.canonical();self.tail_sha=self.tail.finish();return True')
    source+="""
    def retain(self,row,wire):
        if self.tail is None:self.tail=production_tail.Tail(self)
        self._current_wire=wire;self._chunks_observed=False
        try:self.tail.consume(row,wire)
        finally:self._current_wire=None
    def close(self):
        if self.tail is not None:self.tail.close()
"""
    files['production_source_adapter.py']=source.encode()
    worker=files['production_worker.py'].decode()
    worker=replace(worker,"        return out","        native.retain(row,out[1])\n        return out")
    worker=replace(worker,'    receipt=session.persist_receipt(doc)',"    disk_plan.need(disk_plan.pin(native.tail_sha),'Actual retained production tail is missing')\n    doc['tailCensusSha256']=native.tail_sha\n    receipt=session.persist_receipt(doc)")
    files['production_worker.py']=worker.encode()
    wal=files['production_wal_suffix.py'].decode()
    wal=replace(wal,"return {**authority.held,'generatedWalBytes':","need(pin(r.get('tailCensusSha256')),'Actual production tail census binding missing')\n    return {**authority.held,'tailCensusSha256':r['tailCensusSha256'],'generatedWalBytes':")
    files['production_wal_suffix.py']=wal.encode();wal_pin=sha(files['production_wal_suffix.py'])
    config={**profile['COLD_HELD_CONFIG'],'ownerUnit':'proofofwork-amo-production-owner-'+profile['SOURCE']['sourceCommit'][:8]+'.service',
        'ownerEntry':profile['N']+'/private-production-v1/owner_entry.py'}
    kernel=sha(inventory({k:v for k,v in files.items() if k.startswith('production_') or k.startswith('tail_')} )+
               repr((config,prepared_root,private_invocation)).encode())
    files['candidate_profile.py']+=('PRODUCTION_RUNTIME='+repr(kernel)+'\nPRODUCTION_WAL_PRODUCER='+repr(wal_pin)+
        '\nCOLD_PRODUCTION_CONFIG='+repr(config)+'\nPRODUCTION_PREPARED_ROOT='+repr(prepared_root)+'\nPRODUCTION_PRIVATE_INVOCATION='+repr(private_invocation)+'\n').encode()
    files['production_custody.py']=files['production_custody.py'].replace(profile['HELD_RUNTIME'].encode(),kernel.encode()).replace(profile['HELD_WAL_PRODUCER'].encode(),wal_pin.encode())
    custody=files['production_custody.py'].decode();custody=replace(custody,"and doc['rowsSha256']==claim['scopeSha256']", "and pin(doc.get('tailCensusSha256')) and doc['rowsSha256']==claim['scopeSha256']")
    files['production_custody.py']=custody.encode()
    selection=files['production_selection.py'].decode()
    selection=replace(selection,"        tail={'before':p['before']", "        import production_tail\n        descriptor,tail_rows=production_tail.read(p,key,measured['tailCensusSha256'],measured,guard,deadline)\n        need(all(r['rowSha256']==digest(canonical(original)) and r['newNativeSha256']==original['newNativeSha256'] and r['newNativeBytes']==original['newNativeBytes'] for r,original in zip(tail_rows,rows,strict=True)),'Retained tail rows differ from genuine production qualification')\n        tail={'before':p['before']")
    selection=replace(selection,"'freshTailRequired':bool(delta)","'tailCensus':descriptor if delta else None,'freshTailRequired':bool(delta)")
    files['production_selection.py']=selection.encode()
    # Keep one exact complete bootstrap inventory for private, rehearsal and
    # separately typed production entries. Generic private branches are unchanged.
    old=files['held_entry.py'].decode();nodes=ast.parse(old).body;main=next(n for n in nodes if isinstance(n,ast.FunctionDef) and n.name=='main')
    prefix=''.join(old.splitlines(keepends=True)[:main.lineno-1])
    prefix=replace(prefix,"PACKAGE/'held_entry.py'","PACKAGE/'production_entry.py'")
    body=typed((HERE/'held_entry.py').read_text())
    body=replace(body,'    pin,key,path,cap_pin=argv',"    pin,key,path,cap_pin=argv")
    body=replace(body,"    need(type(argv) is list", "    if type(argv) is list and argv and argv[0]=='production-selection':\n        need(len(argv) in (4,7),'Exact production selection caller required');bootstrap(argv[1])\n        import production_selection\n        print(json.dumps(production_selection.run(argv[2:],argv[1]),sort_keys=True,separators=(',',':')));return\n    if type(argv) is list and argv and argv[0]=='inspect-tail':\n        need(len(argv)==6,'Exact completed production tail selectors required');bootstrap(argv[1])\n        import production_readback\n        print(json.dumps(production_readback.inspect_tail(*argv[1:]),sort_keys=True,separators=(',',':')));return\n    need(type(argv) is list")
    body=replace(body,'        production_worker.execute(plan,lab,native,ticket,physical_guard,end,production_custody.emit_event)', '        try:production_worker.execute(plan,lab,native,ticket,physical_guard,end,production_custody.emit_event)\n        finally:native.close()')
    body=replace(body,'    production_launcher.supervise(plan,key,pin,before_provision=before,worker=measure,on_stopped=stopped)',
        '    try:production_launcher.supervise(plan,key,pin,before_provision=before,worker=measure,on_stopped=stopped)\n    finally:\n        if native is not None:native.close()')
    files['production_entry.py']=(prefix+body).encode()
    members=sorted(files)
    for name in ('disk_entry.py','held_entry.py','production_entry.py'):
        code=files[name].decode();start=code.index('MEMBERS=frozenset(');end=code.index('\nHEX =',start)
        files[name]=(code[:start]+'MEMBERS=frozenset('+repr(members)+')'+code[end:]).encode()
    for name,raw in files.items():
        need(len(raw)<=256*1024,'Production cold source member exceeds bound')
        if name.endswith('.py'):ast.parse(raw,filename=name)
    files['RUNTIME.sha256']=inventory(files);return files

def client_files(rendered,*,source,native_root):
    originals=R['client_files'](rendered,source=source,native_root=native_root)
    binding={};exec(compile(originals['held_cold_binding.py'],'<actual-production-cold-client>','exec'),{'__builtins__':{}},binding)
    value={**binding['COLD'],'entry':native_root+'/private-current-cold-v1/production_entry.py','entrySha256':sha(rendered['production_entry.py'])}
    return {'production_cold_client.py':typed(originals['held_cold_client.py'].decode()).replace('held_cold_binding','production_cold_binding').replace("'held-selection'","'production-selection'").encode(),
            'production_cold_binding.py':('COLD='+repr(value)+'\n').encode()}
