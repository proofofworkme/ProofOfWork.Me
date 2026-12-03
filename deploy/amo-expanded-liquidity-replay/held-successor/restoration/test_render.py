"""Disposable in-memory mocks of the original held supervisor. No system or PG calls."""
from hashlib import sha256
import json
import os
import stat
from pathlib import Path
import sys
import time
import types
import unittest
from unittest.mock import patch

import render
import pointer_readback as pp

if len(sys.argv)<2:raise SystemExit('Use: python3 -B test_render.py FROZEN_EVIDENCE_DIRECTORY')
E=Path(sys.argv.pop(1))
h=lambda b:sha256(b.encode() if isinstance(b,str) else b).hexdigest()
def raw(v):return (json.dumps(v,separators=(',',':'))+'\n').encode()
SOURCE={**{x:h(x)[:40] for x in ('sourceCommit','sourceTree','baselineCommit')},
        **{x:h(x) for x in ('sourceManifestSha256','dependencySha256','baselineSourceSha256','candidateSourceSha256')}}
SOURCE['baselineCommit']='2084747c3f8c2a9928b0698254641b312edf1d1d'

def compiled(code):
    m=types.ModuleType('fixture')
    exec(compile(code,'<sealed fixture>','exec'),m.__dict__)
    return m

class Tests(unittest.TestCase):
    def setUp(self):
        self.m=m=compiled(render.render_gate(E,SOURCE,3))
        self.tip={'height':979277,'hash':h('2048')}
        self.hold=h('hold')
        self.rows=[[pp.ANCHOR_HASH if i==0 else h(str(i)),h('main'+str(i)),h('archive'+str(i))] for i in range(2049)]
        self.base={'tip':self.tip,'rows':2049,'pointerDigestSha256':h('\n'.join('|'.join([str(977229+i),*r]) for i,r in enumerate(self.rows))),
          'catalogDigestSha256':m.CATALOG,'databaseSystemIdentifier':m.DB,'allUnambiguous':True,'supersessionsAbsent':True,
          'nativePublishers':0}
        self.auth={'tip':self.tip,'publicationAuthority':False,'holdSha256':self.hold,'qualificationSha256':h(b'opaque original packed bytes')}
        self.inv='7'*32
        self.owner=('1'*32,'501','831',97)
        self.docs={}
        self.changed=''
        self.gate=m.RecoveryGate(self.inv,'amo-250k-fixture',h('supervisor'),read_incumbent=lambda:self.base,
           run_postwriter=self.post,check_held=lambda:self.hold)
        self.gate._owner=lambda:self.owner
        self.gate._marks=lambda:{}
        self.patches=[patch.object(m.os.path,'lexists',return_value=False),patch.object(m,'read_record',side_effect=self.read),
          patch.object(m,'digest_protected',side_effect=self.packed)]
        for p in self.patches:p.start();self.addCleanup(p.stop)
    def read(self,scope,name,size=65536):
        self.assertNotEqual(name,self.m.QUAL,'Python must not decode the full held file')
        buf=self.docs[name];self.assertLessEqual(len(buf),size)
        return buf,(name,'identity')
    def packed(self,scope,name,limit,key):
        self.assertEqual(name,self.m.QUAL)
        return (h('tampered') if self.changed=='file' else self.auth['qualificationSha256']),(name,'identity')
    def post(self):
        req={'format':'pow-amo-held-postwriter-request-v1','mode':'rehearse-only','attempt':self.gate.attempt,
          'publicationAuthority':False,'tip':self.tip,'bootId':self.owner[0],'supervisorPid':self.owner[1],
          'supervisorStartTicks':self.owner[2],'endMonotonicNs':str(time.monotonic_ns()+15_000_000_000),
          'supervisorInvocationId':self.inv,'holdSha256':self.hold,'qualificationSha256':self.auth['qualificationSha256']}
        projection={'format':'amo-verified-held-original-pointers-v1','sourceBinding':SOURCE.copy(),
          'databaseSystemIdentifier':self.m.DB,'tip':self.tip,'attempt':req['attempt'],'holdSha256':self.hold,
          'qualificationSha256':req['qualificationSha256'],'pointers':self.rows}
        if self.changed=='source':projection['sourceBinding']['dependencySha256']=h('changed')
        if self.changed=='gap':projection['pointers']=self.rows[:-1]
        if self.changed=='order':projection['pointers']=self.rows[:1]+list(reversed(self.rows[1:-1]))+self.rows[-1:]
        if self.changed=='pointer':projection['pointers'][700][1]=h('changed')
        if self.changed=='anchor':projection['pointers'][0][0]=h('changed')
        self.docs[self.m.REQUEST]=raw(req)
        proof={'format':'pow-amo-held-no-native-commit-v1','requestSha256':h(self.docs[self.m.REQUEST]),
          'supervisorInvocationId':self.inv,'qualificationSha256':req['qualificationSha256'],'holdSha256':self.hold,
          'completeHeldTip':self.tip,'checkedUnchangedPointers':2049,'baselineCatalogSha256':self.m.CATALOG,
          'nativeSupersessionsAbsent':True,'exclusivePublisherAbsent':True,'noNativeCommitObserved':True,
          'publicationAuthority':False,'originalPointers':projection}
        if self.changed=='missing':del proof['originalPointers']
        self.docs[self.m.RESULT]=raw(proof)
        self.assertLess(len(self.docs[self.m.RESULT]),pp.MAX_PROOF_BYTES)
        return {'independentNoCommitObserved':True,'publicationAuthority':False,'proofSha256':h(self.docs[self.m.RESULT])}

    def verify(self,armed=True):
        return self.gate.verify({'intentSha256':h('intent'),'publicationAuthority':False},
          {'tip':self.tip,'holdSha256':self.hold,'publicationAuthority':False}, self.auth,armed,self.base)
    def test_pointer_digest_in_genuine_gate(self):
        self.assertTrue(self.verify()['independentNoCommitObserved'])
        self.assertEqual(set(self.gate.files),{self.m.QUAL,self.m.RESULT,self.m.REQUEST})
    def test_drift_fails_before_restoration(self):
        for bad in ('source','gap','order','pointer','anchor','file','missing'):
            with self.subTest(bad=bad):
                self.gate.used=False;self.changed=bad
                with self.assertRaises(ValueError):self.verify()
    def test_distinct_pre_writer_bound(self):
        def observation(ahead):
            tip={'height':self.tip['height']+ahead,'hash':h('head')}
            return {**self.base,'tip':tip,'rows':2049+ahead,'prefix':{**self.tip,'rows':2049,'pointerDigestSha256':self.base['pointerDigestSha256']}}
        self.gate.read_incumbent=lambda:observation(3)
        self.assertTrue(self.verify(False)['writerPermitAbsent'])
        self.gate.used=False;self.gate.read_incumbent=lambda:observation(4)
        with self.assertRaisesRegex(ValueError,'indexed tip'):self.verify(False)
        self.gate.used=False;self.base=observation(1)
        with self.assertRaisesRegex(ValueError,'indexed tip'):self.verify()
        with self.assertRaises(ValueError):render.render_gate(E,SOURCE,17)
    def test_streaming_exact_packed_file_readback(self):
        fd=os.memfd_create('anonymous-held-evidence-fixture')
        self.addCleanup(os.close,fd)
        raw_bytes=b'POWAMOQS'+b'opaque-segment'*10000
        os.write(fd,raw_bytes)
        original=os.fstat(fd)
        # Anonymous FD has no named link; model the protected root pathname's metadata only.
        def snapshot(ino):
            return types.SimpleNamespace(st_mode=stat.S_IFREG|0o600,st_uid=0,st_gid=0,st_nlink=1,
               st_size=original.st_size,st_dev=original.st_dev,st_ino=ino,st_ctime_ns=0,st_mtime_ns=0)
        class PathProbe:
            def __truediv__(self,key):return self
            def lstat(self):return snapshot(original.st_ino)
        probe=PathProbe()
        def opened(path,flags):
            self.assertTrue(flags&os.O_NOFOLLOW);os.lseek(fd,0,os.SEEK_SET);return os.dup(fd)
        with patch.object(pp.os,'open',side_effect=opened),patch.object(pp.os,'fstat',return_value=snapshot(original.st_ino)):
            self.assertEqual(pp.digest_protected(probe,'held-rollback-evidence.json',128*1024**2,self.m.key)[0],h(raw_bytes))
            with patch.object(probe,'lstat',side_effect=[snapshot(original.st_ino),snapshot(original.st_ino+1)]):
                with self.assertRaisesRegex(ValueError,'changed during read'):pp.digest_protected(probe,'q',128*1024**2,self.m.key)
            with self.assertRaises(ValueError):pp.digest_protected(probe,'q',1,self.m.key)

    def test_original_pointer_control_bound_is_exact_in_actual_generated_parent(self):
        self.assertEqual(pp.MAX_PROOF_BYTES,448 * 1024)
        code=render.render_parent(E,h('entry'))
        import ast
        tree=ast.parse(code)
        call=next(n for n in ast.walk(tree) if isinstance(n,ast.Call) and len(n.args)>1 and
                  isinstance(n.args[1],ast.Constant) and n.args[1].value=='Wrong held no-commit proof custody')
        check=compile(ast.Expression(call.args[0]),'<actual-parent-proof-custody>','eval')
        for size,allowed in ((274728,True),(pp.MAX_PROOF_BYTES,True),(pp.MAX_PROOF_BYTES+1,False)):
            x=types.SimpleNamespace(st_mode=stat.S_IFREG|0o600,st_uid=0,st_gid=0,st_nlink=1,st_size=size)
            self.assertEqual(eval(check,{'stat':stat,'x':x}),allowed)
        self.assertIn('b=f.read('+str(pp.MAX_PROOF_BYTES+1)+')',code)

    def test_original_and_mismatched_candidate_refuse(self):
        old={**SOURCE,'sourceCommit':'eb1c7b45063c190b37bed1fe72f9768ad034f281'}
        with self.assertRaisesRegex(ValueError,'distinct'):render.render_gate(E,old,2)
        with self.assertRaisesRegex(ValueError,'Original context drift'):render.sub('x','missing','')
    def test_complete_rendered_names_and_source_pins(self):
        stock={k:render.sha((render.HERE.parent.parent/k).read_bytes()) for k in ('preflight.mjs','publish-cli.mjs','storage.mjs','../../server/db/native-transition-storage.mjs',
          'publish.mjs','qualification-segments.mjs','publication-input.mjs','limits.mjs','resource-policy.mjs','limits.json','records.mjs','relations.mjs',
          'offlock/custody.mjs','offlock/session-adoption.mjs','offlock/detached-cli-plan.mjs','extension.sql','publish.sql','offlock/adopt-native-chunks.sql')}
        release=SOURCE['sourceCommit'][:12]+'-20261129T010101Z'
        private={k:render.sha(v) for k,v in render.render_private(E,release).items()}
        guarded=h(render.derived_guarded(E))
        files=render.render_entries(E,SOURCE,release,stock,private,guarded,3,baseline_sha256=h('fresh baseline'))
        with self.assertRaisesRegex(ValueError,'guarded reader differs'):render.render_entries(E,SOURCE,release,stock,private,h('wrong'),3,baseline_sha256=h('fresh baseline'))
        # Verify three shared native helper bytes against the producer's independent, release-bound compilation.
        plan={'releaseId':release,'sourceBinding':SOURCE,'custodyNormalizerSha256':h('fixture-only custody')}
        command=('import {renderOperations,digest} from "../producer-writer/render.mjs";'
          'const o=renderOperations(process.argv[1],JSON.parse(process.argv[2]));'
          'console.log(JSON.stringify(Object.fromEntries(["amo-held-node-readback.mjs","amo-held-supervisor-lock.mjs",'
          '"amo-prove-stationary-index.mjs"].map(k=>[k,digest(o[k])]))))')
        out=render.subprocess.check_output(['node','--input-type=module','-e',command,str(E.resolve()),json.dumps(plan)],
                                           cwd=render.HERE,env={'PATH':'/usr/bin:/bin','LC_ALL':'C'},timeout=12)
        for name,digest in json.loads(out).items():self.assertEqual(h(files[name]),digest,name)
        self.assertIn('need(output.length<='+str(pp.MAX_PROOF_BYTES)+',',files['amo-held-postwriter-entry-2048.mjs'])
        pairs=[('amo-held-postwriter-supervisor-2048.py','amo-held-postwriter-entry-2048.mjs'),
          ('amo-held-postwriter-entry-2048.mjs','amo-held-postwriter-readback-2048.mjs'),
          ('amo-held-supervisor-incumbent-2048.py','amo-held-incumbent-entry-2048.mjs'),
          ('amo-held-incumbent-entry-2048.mjs','amo-held-incumbent-reader-2048.mjs'),
          ('drain_restore_2048.py','restoration_proof_2048.py')]
        for parent,child in pairs:self.assertIn(h(files[child]),files[parent])
        self.assertIn(release,files["amo-held-node-readback.mjs"])
        self.assertIn(release,files["amo-prove-stationary-index.mjs"])
        self.assertIn(release,files["drain_restore_2048.py"])
        self.assertIn(h(files['stock_io_2048.py']),files['drain_restore_2048.py'])
        self.assertIn(h('fresh baseline'),files['stock_io_2048.py'])
        for code in files.values():
            self.assertNotIn(render.OLD_UNIT,code)
            self.assertNotIn(render.OLD_NAMESPACE,code)
        expected_unit='proofofwork-amo-held-rehearsal-'+release[:8]+'.service'
        for name in ('amo-held-supervisor-lock.mjs','amo-held-postwriter-host-fence.mjs','stock_io_2048.py',
          'restoration_proof_2048.py','amo-held-postwriter-entry-2048.mjs','amo-held-supervisor-incumbent-2048.py'):
            self.assertIn(expected_unit,files[name],name)
        with self.assertRaises(ValueError):render.render_entries(E,SOURCE,release,stock,private,guarded,3,baseline_sha256='')
        with self.assertRaises(ValueError):render.render_private(E,'eb1c7b45aaaa-20261130T000000Z')
        for name,code in files.items():
            if name.endswith('.py'):compile(code,name,'exec')
        m=compiled(files['amo-held-supervisor-incumbent-2048.py'])
        def terminal(n,prefix):
            t={**self.base,'tip':{'height':977229+n,'hash':h('x')},'rows':n+1,'phase':'held-incumbent-read-only-observed',
                'mode':'held','invocation':self.inv,'publicationAuthority':False,
                'prefix':None if prefix is None else {'height':prefix,'rows':prefix-977228,'hash':h('p'),'pointerDigestSha256':h('d')}}
            return m.verify_terminal(raw(t),0,self.inv,prefix)
        for n in (896,897,902,2048):self.assertEqual(terminal(n,None)['rows'],n+1)
        with self.assertRaises(ValueError):terminal(2049,None)
        self.assertEqual(terminal(2051,979277)['rows'],2052)
        with self.assertRaises(ValueError):terminal(2052,979277)
        with self.assertRaises(ValueError):render.render_entries(E,SOURCE,release,{},private,h('guarded'),3,baseline_sha256=h('fresh baseline'))

if __name__=='__main__':unittest.main()
