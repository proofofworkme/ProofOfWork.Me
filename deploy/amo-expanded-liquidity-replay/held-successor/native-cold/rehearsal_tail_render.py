"""Hardwired rollback-only same-wire tail retention over current held cold source.

Apply after any production namespace compilation. Production physical modules are
preserved; only the shared complete bootstrap member list changes with new files.
"""
import ast,re,runpy
from pathlib import Path
HERE=Path(__file__).resolve().parent
R=runpy.run_path(str(HERE/'held_render.py'))
need,replace,sha,inventory=(R[k] for k in ('need','replace','sha','inventory'))

def render(rendered,*,prepared_root,private_invocation):
    files=dict(rendered);given=files.pop('RUNTIME.sha256')
    need(inventory(files)==given and 'held_entry.py' in files and 'held_tail.py' not in files,'Exact current held source required once')
    profile={};exec(compile(files['candidate_profile.py'],'<held-tail-profile>','exec'),{'__builtins__':{}},profile)
    need(re.fullmatch('[a-f0-9]{32}',private_invocation) and int(private_invocation,16)>0 and
         prepared_root=='/data/amo-implementation-tests-20261201-xm9w4mzq/prepared-stage-'+profile['SOURCE']['sourceCommit'][:12]+'-'+private_invocation,
         'Exact approved original native preparation spool root required')
    tail=(HERE/'production_tail.py').read_text()
    for a,b in (('production_context','held_context'),('production_custody','held_custody'),('PRODUCTION_PREPARED_ROOT','HELD_PREPARED_ROOT'),
        ('PRODUCTION_PRIVATE_INVOCATION','HELD_PRIVATE_INVOCATION'),('production-owner-','held-rehearsal-'),('production-cold-tail-','held-cold-tail-'),
        ('production-prepared-census.json','held-prepared-census.json'),
        ('pow-amo-production-tail-census-v1','pow-amo-held-tail-census-v1'),('production','rollback'),('Production','Rollback')):
        tail=tail.replace(a,b)
    tail=tail.replace("'publicationAuthority':False}","'rollbackOnly':True,'qualified':False,'publicationAuthority':False}")
    files['held_tail.py']=tail.encode();files['held_tail_readback.py']=(HERE/'held_tail_readback.py').read_bytes()
    files['held_tail_inspect.py']=(HERE/'held_tail_inspect.py').read_bytes()
    files.update(runpy.run_path(str(HERE.parent/'activation/size_witness_render.py'))['render_size_witness']())
    files['tail_codec.py']=(HERE.parent/'native-admission/chunk_census.py').read_bytes()
    original=(HERE.parent/'native-admission/chunk_entry.py').read_text();lines=original.splitlines(keepends=True)
    names={'need','sha','pin','need_dir','stable','protected','fsync_dir','save','spool_stat'}
    selected=[n for n in ast.parse(original).body if isinstance(n,ast.FunctionDef) and n.name in names]
    need(len(selected)==len(names),'Actual protected spool helper closure changed')
    helper=('import hashlib,os,re,stat\nfrom pathlib import Path\n'+''.join(''.join(lines[n.lineno-1:n.end_lineno])+'\n' for n in selected)).encode()
    need('tail_files.py' not in files or files['tail_files.py']==helper,'Production and rollback protected spool primitives differ')
    files['tail_files.py']=helper
    source=files['held_source_adapter.py'].decode()
    source=replace(source,'class Source:', 'from chunk_source import PreparedChunkSource\nimport held_tail\nclass Source(PreparedChunkSource):')
    source=replace(source,'        self.canonical()\n    def canonical','        self.canonical()\n        self._current_wire=None;self._chunks_observed=False;self.tail=None;self.tail_sha=None\n    def canonical')
    source=replace(source,'        return self.canonical()','        self.canonical();self.tail_sha=self.tail.finish();return True')
    source+='''
    def retain(self,row,wire):
        if self.tail is None:self.tail=held_tail.Tail(self)
        self._current_wire=wire;self._chunks_observed=False
        try:self.tail.consume(row,wire)
        finally:self._current_wire=None
    def close(self):
        if self.tail is not None:self.tail.close()
'''
    files['held_source_adapter.py']=source.encode()
    worker=replace(files['held_worker.py'].decode(),'        return out','        native.retain(row,out[1])\n        return out')
    worker=replace(worker,'    receipt=session.persist_receipt(doc)',"    disk_plan.need(disk_plan.pin(native.tail_sha),'Actual retained rollback tail is missing')\n    doc['tailCensusSha256']=native.tail_sha\n    receipt=session.persist_receipt(doc)")
    files['held_worker.py']=worker.encode()
    wal=replace(files['held_wal_suffix.py'].decode(),"return {**authority.held,'generatedWalBytes':", "need(pin(r.get('tailCensusSha256')),'Actual rollback tail census binding missing')\n    return {**authority.held,'tailCensusSha256':r['tailCensusSha256'],'generatedWalBytes':")
    files['held_wal_suffix.py']=wal.encode();wal_pin=sha(files['held_wal_suffix.py'])
    custody=files['held_custody.py'].decode()
    custody=replace(custody,"and doc['rowsSha256']==claim['scopeSha256']","and pin(doc.get('tailCensusSha256')) and doc['rowsSha256']==claim['scopeSha256']")
    files['held_custody.py']=custody.encode()
    selection=files['held_selection.py'].decode()
    selection=replace(selection,"        tail={'before':p['before']", "        import held_tail\n        descriptor,tail_rows=held_tail.read(p,key,measured['tailCensusSha256'],measured,guard,deadline)\n        need(all(r['rowSha256']==digest(canonical(original)) and r['newNativeSha256']==original['newNativeSha256'] and r['newNativeBytes']==original['newNativeBytes'] for r,original in zip(tail_rows,rows,strict=True)),'Retained rollback rows differ from genuine held qualification')\n        tail={'before':p['before']")
    selection=replace(selection,"'freshTailRequired':bool(delta)","'tailCensus':descriptor if delta else None,'freshTailRequired':bool(delta)")
    files['held_selection.py']=selection.encode()
    launch=files['held_launch.py'].decode()
    launch=replace(launch,"        return {'requestSha256':key", "        import held_tail_readback\n        completion=held_tail_readback.persist(plan,key,inventory_sha,scope,issued,invocation,unit,authority)\n        return {**completion,'requestSha256':key")
    files['held_launch.py']=launch.encode()
    entry=files['held_entry.py'].decode()
    entry=replace(entry,'def main(argv):',"def main(argv):\n    if type(argv) is list and argv and argv[0]=='inspect-size':\n        need(len(argv)==3,'Exact current size inspection required');bootstrap(argv[1])\n        import held_tail_inspect\n        print(json.dumps(held_tail_inspect.inspect_size(*argv[1:]),sort_keys=True,separators=(',',':')));return\n    if type(argv) is list and argv and argv[0]=='inspect-tail':\n        need(len(argv)==6,'Exact completed held tail inspection required');bootstrap(argv[1])\n        import held_tail_inspect\n        print(json.dumps(held_tail_inspect.inspect_tail(*argv[1:]),sort_keys=True,separators=(',',':')));return")
    entry=replace(entry,'        held_worker.execute(plan,lab,native,ticket,physical_guard,end,held_custody.emit_event)',
        '        try:held_worker.execute(plan,lab,native,ticket,physical_guard,end,held_custody.emit_event)\n        finally:native.close()')
    entry=replace(entry,'    held_launcher.supervise(plan,key,pin,before_provision=before,worker=measure,on_stopped=stopped)',
        '    try:held_launcher.supervise(plan,key,pin,before_provision=before,worker=measure,on_stopped=stopped)\n    finally:\n        if native is not None:native.close()')
    files['held_entry.py']=entry.encode()
    kernel=sha(inventory({k:v for k,v in files.items() if k.startswith('held_') or k.startswith('tail_')})+repr((prepared_root,private_invocation)).encode())
    files['candidate_profile.py']+=('HELD_RUNTIME='+repr(kernel)+'\nHELD_WAL_PRODUCER='+repr(wal_pin)+
        '\nHELD_PREPARED_ROOT='+repr(prepared_root)+'\nHELD_PRIVATE_INVOCATION='+repr(private_invocation)+'\n').encode()
    files['held_custody.py']=files['held_custody.py'].replace(profile['HELD_RUNTIME'].encode(),kernel.encode()).replace(profile['HELD_WAL_PRODUCER'].encode(),wal_pin.encode())
    members=sorted(files)
    for name in ('disk_entry.py','held_entry.py','production_entry.py'):
        if name not in files:continue
        code=files[name].decode();start=code.index('MEMBERS=frozenset(');end=code.index('\nHEX =',start)
        files[name]=(code[:start]+'MEMBERS=frozenset('+repr(members)+')'+code[end:]).encode()
    for name,raw in files.items():
        need(len(raw)<=256*1024,'Rollback cold source member exceeds bound')
        if name.endswith('.py'):ast.parse(raw,filename=name)
    files['RUNTIME.sha256']=inventory(files);return files
