"""Candidate-only codec tests, plus optional execution against byte-pinned original operational sources."""
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import time
import types
import unittest

HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE))
import historical_measurement
import held_wire
import render

STOCK=HERE.parent.parent
CODEC=STOCK/'qualification-segments.mjs'
CODEC_PIN=render.digest(CODEC.read_bytes())
NODE=shutil.which('node')
E=Path(os.environ['AMO_CUSTODY_EVIDENCE']).resolve() if 'AMO_CUSTODY_EVIDENCE' in os.environ else None

def sha(data):
    return hashlib.sha256(data).hexdigest()

SOURCE={k:sha(k.encode())[:40 if k in ('sourceCommit','sourceTree','baselineCommit') else 64] for k in ('sourceCommit','sourceTree','baselineCommit','baselineSourceSha256','candidateSourceSha256','sourceManifestSha256','dependencySha256')}
SOURCE.update({k:render.MEASURED_SOURCE[k] for k in render.ENGINE_KEYS})
RELEASE=SOURCE['sourceCommit'][:12]+'-20261130T000000Z'
PROFILE={'source':SOURCE,'release':RELEASE,'stock_pins':{n:sha((STOCK/n).read_bytes()) for n in render.STOCK_FILES}}

class Wire(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cmd="""import {encodeSegmentedQualification as encode} from './qualification-segments.mjs';
        import {createHash} from 'node:crypto';
        const hash=i=>createHash('sha256').update(String(i)).digest('hex');
        const blocks=Array.from({length:2048},(_,i)=>({height:977230+i,hash:hash(i+1),previousBlockHash:hash(i),
          future:{amount:'100000000000000000000',nonAscii:'\\u2603',i},replacementFields:i===0?{large:'q'.repeat(8192)}:{},
          relationalBindings:{}}));
        process.stdout.write(encode({format:'work-amo-held-rollback-evidence-v1',anchor:{height:977229,hash:hash(0)},
          tip:{height:979277,hash:hash(2048)},blocks,futureHeader:'p'.repeat(1024**2),rollbackOnly:true,qualified:false,publishAdmission:false,publicationAuthority:false}));"""
        cls.raw=subprocess.check_output([NODE,'--input-type=module','-e',cmd],cwd=STOCK)

    def decode(self, raw, pin=None, source=CODEC_PIN, deadline=None, policy_source=None, policy_bytes=None):
        return held_wire.read_held(raw,pin or sha(raw),json.loads,node=NODE,codec=CODEC,
                                   codec_sha256=source,policy_source_sha256=policy_source or sha((STOCK/'resource-policy.mjs').read_bytes()),policy_bytes_sha256=policy_bytes or sha((STOCK/'limits.json').read_bytes()),deadline=deadline or time.monotonic()+30)

    def test_all_rows_exact_and_scoped(self):
        q=self.decode(self.raw)
        rows=q['blocks']
        self.assertIsInstance(rows,held_wire.Rows)
        self.assertEqual(len(rows),2048)
        self.assertEqual(q['futureHeader'],'p'*(1024**2))
        self.assertGreater(int.from_bytes(self.raw[9:13],'big'),1024**2)
        self.assertLessEqual(int.from_bytes(self.raw[9:13],'big'),held_wire.MAX_HEADER_BYTES)
        self.assertGreater(rows.logical_bytes,len(self.raw))
        self.assertEqual(rows[0]['replacementFields'],{'large':'q'*8192})
        for i,b in enumerate(rows):
            self.assertEqual((b['height'],b['hash'],b['previousBlockHash']),(977230+i,sha(str(i+1).encode()),sha(str(i).encode())))
            self.assertEqual(b['future'],{'amount':'100000000000000000000','nonAscii':'\u2603','i':i})
        self.assertIsInstance(rows[-128:],held_wire.Rows)
        with self.assertRaises(IndexError):
            rows[2048]
        self.assertEqual(json.loads(json.dumps(rows[1142])),q['blocks'][1142])
        rows[1142]['future']['amount']='changed'
        self.assertNotEqual(rows[1142]['future']['amount'],'changed')
        self.assertFalse(q['publicationAuthority'])

    def test_policy_dependency_pins(self):
        for kwargs in ({'policy_source':'0'*64},{'policy_bytes':'f'*64}):
            with self.subTest(**kwargs),self.assertRaises(ValueError):
                self.decode(self.raw,**kwargs)

    def test_wrong_pins_wire_trailing_deadline_legacy(self):
        self.assertEqual(self.decode(b'{"verified":false}'),{'verified':False})
        for raw,pin,source,d in [(self.raw,'0'*64,CODEC_PIN,None),(self.raw,None,'f'*64,None),
                                 (self.raw+b'x',None,CODEC_PIN,None),(self.raw[:-1],None,CODEC_PIN,None),
                                 (self.raw,None,CODEC_PIN,time.monotonic()-1)]:
            with self.subTest(size=len(raw),source=source[:8]),self.assertRaises(ValueError):
                self.decode(raw,pin,source,d)

@unittest.skipUnless(E is not None,'Set AMO_CUSTODY_EVIDENCE to the retained originals for independent byte-pinned field tests')
class Custody(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.edits=render.render(E,CODEC,CODEC_PIN,**PROFILE)

    def module(self, name, **env):
        obj=types.ModuleType('original_fixture')
        obj.__file__=str(E/name)
        obj.__dict__.update(env)
        exec(compile(self.edits[name][1],obj.__file__,'exec'),obj.__dict__)
        return obj

    def test_physical_worker_seals_all_groups_and_reopens_2038(self):
        n='amo-held-suffix-producer-partner/segment_worker.py'
        with tempfile.TemporaryDirectory(prefix='amo-implementation-custody-worker-') as temp:
            root=Path(temp)
            for rel,pin in {'amo-offlock-frame-spool.py':'3c6c55ae34a33a020f44cc4a9356366b98d208576bcca5380861d176c62a72f5',
                    'amo-held-suffix-producer-partner/private_scratch.py':'01780cc5836a54387931a744d2d0c230960d865f614df27334beba8aea956696'}.items():
                dest=root/rel;dest.parent.mkdir(parents=True,exist_ok=True);dest.write_text(self.edits[rel][1] if rel in self.edits else render.read_pinned(E/rel,pin))
            native='amo-held-exact-native-wire.py';(root/native).write_text(self.edits[native][1])
            w=types.ModuleType('stock_worker');w.__file__=str(root/n)
            exec(compile(self.edits[n][1],w.__file__,'exec'),w.__dict__)
            spool=root/'spool';spool.mkdir(mode=0o700)
            (spool/'detached-segment-driver.lock').touch(mode=0o600)
            wire=lambda h: bytes([1])+str(h).encode()
            hsh=lambda h:sha(str(h).encode())
            rows=[dict(height=h,hash=hsh(h),previousBlockHash=hsh(h-1),oldNativeBytes=64,newNativeBytes=len(wire(h)),
                oldNativeSha256=hsh(-h),newNativeSha256=sha(wire(h)),currentMainRowSha256=hsh(h+900000))
                for h in range(977972,979278)]
            pins=dict(supervisorInvocationId='a'*32,qualifierInvocationId='b'*32,stageInvocation='a'*32,bootId='c'*32,
                holdSha256='1'*64,qualificationSha256='2'*64,databaseIdentitySha256='3'*64,stageUnit=w.SUPERVISOR,
                sourceManifestSha256=w.MANIFEST,tip={'height':979277,'hash':rows[-1]['hash']})
            reads=[]
            def source(row,*,check_guard):
                self.assertTrue(check_guard(row));reads.append(row['height']);return wire(row['height'])
            lengths=[]
            for start in range(0,len(rows),16):
                part=rows[start:start+16];out=w.stage_segment(spool,pins,742+start,part,lambda r:True,source)
                self.assertEqual(list(out['seals']),[str(r['height']) for r in part]);lengths.append(len(part))
            self.assertEqual(lengths,[16]*81+[10])
            self.assertEqual(reads,list(range(977972,979278)))
            self.assertEqual(out,w.stage_segment(spool,pins,2038,part,lambda r:True,lambda *a,**k:self.fail('unexpected reread')))
            with self.assertRaisesRegex(ValueError,'Wrong held segment interval'):
                w.validate(pins|{'tip':pins['tip']|{'height':979278}},2038,part)

    def test_actual_closure_and_stock_reader(self):
        js={str(E/n):new for n,(old,new) in self.edits.items() if n.endswith('.mjs')}
        spec={'overlay':js,'fixture':str(E/'amo-held-custody-closure-partner/closure.test.mjs'),'codec':str(CODEC),'stock':str(STOCK),'release':RELEASE,'source':SOURCE}
        with tempfile.TemporaryDirectory(prefix='amo-custody-fixture-') as tmp:
            rr=subprocess.run([NODE,'--test-reporter=tap',str(HERE/'fixture.mjs')],input=json.dumps(spec),text=True,capture_output=True,
                timeout=120,env={'PATH':'/usr/bin:/bin','LC_ALL':'C','TMPDIR':tmp})
            self.assertEqual(rr.returncode,0,rr.stdout+rr.stderr)
            self.assertIn('"stockFrames":2048',rr.stdout)
            self.assertIn('# pass 2',rr.stdout)

    def test_historical_native_measurement_uses_original_source_and_all_row_fields(self):
        from copy import deepcopy
        frame=self.module('amo-held-wal-capacity-partner/frame_link.py')
        receipt={'sourceBinding':dict(render.MEASURED_SOURCE),'tip':frame.expected_tip('q1'),
                 'anchor':{'height':977229},'declaration':{},'databaseIdentity':{},'qualified':True,
                 'format':'work-amo-expanded-liquidity-replay-qualification-v3'}
        count,closing=frame.ENDS['q1']
        receipt['blocks']=[{'height':977230+i,'hash':closing if i==count-1 else sha(str(i).encode()),
                            'future':{'payload':i}} for i in range(count)]
        q={**receipt,'sourceBinding':SOURCE}
        digests=[frame.digest(row) for row in receipt['blocks']]
        frame.check_replay('q1',receipt,q,digests)
        for k in render.ENGINE_KEYS:
            with self.assertRaisesRegex(ValueError,'historical replay envelope'):
                frame.check_replay('q1',receipt,q|{'sourceBinding':SOURCE|{k:'a'*len(SOURCE[k])}},digests)
        with self.assertRaisesRegex(ValueError,'historical replay envelope'):
            frame.check_replay('q1',receipt|{'sourceBinding':dict(SOURCE)},q,digests)
        altered=deepcopy(receipt);altered['blocks'][703]['future']['payload']+=1
        with self.assertRaisesRegex(ValueError,'Measured and held blocks differ'):
            frame.check_replay('q1',altered,q,digests)
        private=self.module('amo-held-wal-suffix-partner/suffix_provenance.py')
        self.assertEqual(private.SOURCE,render.MEASURED_SOURCE)
        from unittest.mock import patch
        with patch.dict(sys.modules,{'stock':types.SimpleNamespace(frame=frame)}):
            self.assertTrue(private.same_measured_source(private.SOURCE,SOURCE))

    def test_original_wal_reader_requires_original_runtime(self):
        h=historical_measurement
        kind='wal_suffix'
        lab={'sourceManifestSha256':render.OLD_MANIFEST}
        authority=types.SimpleNamespace(job=lambda:(lab,h._HIST_PRODUCERS[kind],'receipt','journal','manager'))
        current=object()
        root=h._HIST_NATIVE if os.uname().nodename.split('.')[0]=='pow-bitcoin-01' else E/'amo-held-wal-suffix-partner'
        actual=root/'wal_suffix.py'
        for raw in (b'changed inventory',):
            with self.assertRaisesRegex(ValueError,'inventory'):
                h.select_native_reader(kind,authority,current,read_protected=lambda *ignored:raw)
        with self.assertRaisesRegex(ValueError,'reader bytes'):
            h.select_native_reader(kind,authority,current,read_protected=lambda path,limit:
                (root/path.name).read_bytes() if path.name=='RUNTIME.sha256' else b'changed')
        self.assertEqual(sha(actual.read_bytes()),h._HIST_PRODUCERS[kind])
        sys.path.insert(0,str(root))
        try:
            def retained(path,limit):
                self.assertEqual(path.parent,h._HIST_NATIVE)
                content=(root/path.name).read_bytes(); self.assertLessEqual(len(content),limit)
                return content
            old=h.select_native_reader(kind,authority,current,read_protected=retained)
            self.assertEqual(old.__file__,str(h._HIST_NATIVE/'wal_suffix.py'))
            self.assertEqual((old.START,old.LAST),(978104,978125))
            hot=types.SimpleNamespace(job=lambda:(lab,h._HIST_PRODUCERS['hot_suffix'],'receipt','journal','manager'))
            pair=h.select_native_reader('hot_suffix',hot,current,read_protected=retained)
            seed=pair.__dict__['__builtins__']['__import__']('hot_seed')
            self.assertIs(seed.h,pair)
            self.assertEqual(pair.SOURCE,render.OLD_MANIFEST)
        finally: sys.path.remove(str(root))
        lab['sourceManifestSha256']=SOURCE['sourceManifestSha256']
        with self.assertRaisesRegex(ValueError,'another measured source'):
            h.select_native_reader(kind,authority,current,read_protected=lambda *a:self.fail('unexpected read'))
        review=self.edits['amo-held-wal-suffix-partner/wal_suffix.py'][1].encode()
        current=types.SimpleNamespace(__file__='/fixture/current/wal_suffix.py',SOURCE=SOURCE['sourceManifestSha256'])
        def reviewed(path,limit):
            self.assertEqual(path,Path(current.__file__));self.assertLessEqual(len(review),limit);return review
        fresh=types.SimpleNamespace(job=lambda:(lab,sha(review),'receipt','journal','manager'))
        self.assertIs(h.select_native_reader(kind,fresh,current,read_protected=reviewed),current)
        unknown=types.SimpleNamespace(job=lambda:(lab,'0'*64,'receipt','journal','manager'))
        with self.assertRaisesRegex(ValueError,'current native measurement source'):
            h.select_native_reader(kind,unknown,current,read_protected=reviewed)

    def test_distinct_absolute_dependencies_require_live_scoped_normalized_proof(self):
        from unittest.mock import patch
        prior=render.MEASURED_SOURCE
        # Real, distinct path digest of the earlier 736b source; this fixture supplies no live authority.
        old_manifest=E/'native-amo-replay-source-manifest-736b2c75.json'
        other=render.read_pinned(old_manifest,'8562b6d20b2dbbec546d5737f04344c531cdeaaf9de435c68a4af1572b39718d')
        relocated=SOURCE|{'dependencySha256':json.loads(other)['dependencySha256']}
        profile=PROFILE|{'source':relocated}
        contents=render.render(E,CODEC,CODEC_PIN,**profile)['amo-held-wal-capacity-partner/frame_link.py'][1]
        frame=types.ModuleType('relocated_frame')
        exec(compile(contents,'<relocated checked frame>','exec'),vars(frame))
        self.assertTrue(frame.measured_engine_scope(prior,relocated))
        self.assertFalse(frame.same_measured_source(prior,relocated))
        scope=sha(b'fixture receipt');end=time.monotonic()+30;seen=[]
        expected=dict(format='pow-amo-verified-q5-source-v1',priorSource=prior,currentSource=relocated,
                      q5Sha256=frame._Q5,scopeSha256=scope)
        def simulated_native(scope_received,nonce,deadline):
            self.assertEqual((scope_received,deadline),(scope,end));seen.append(nonce)
            return json.dumps(expected|{'nonce':nonce}).encode()
        with patch.object(frame,'_native_q5',simulated_native),frame.with_verified_q5_source(end,scope):
            self.assertTrue(frame.same_measured_source(prior,relocated))
            self.assertFalse(frame.same_measured_source(prior,relocated|{'dependencySha256':sha(b'changed')}))
            with self.assertRaisesRegex(ValueError,'exact bounded'):
                with frame.with_verified_q5_source(end,scope): self.fail('nested context')
        self.assertEqual(len(seen),1);self.assertFalse(frame.same_measured_source(prior,relocated))
        # A different actual content observation makes the stock checker exit nonzero.
        with patch.object(frame,'_native_q5',side_effect=subprocess.CalledProcessError(78,['fixture'])):
            with self.assertRaisesRegex(ValueError,'unavailable'):
                with frame.with_verified_q5_source(end,scope): self.fail('unavailable evidence')
        for edit in ({'scopeSha256':'1'*64},{'nonce':'f'*64},{'currentSource':prior},
                     {'q5Sha256':'a'*64},{'priorSource':prior|{'dependencySha256':'9'*64}}):
            def wrong(sc,nonce,deadline):
                return json.dumps(expected|{'nonce':nonce}|edit).encode()
            with patch.object(frame,'_native_q5',wrong),self.assertRaisesRegex(ValueError,'another source'):
                with frame.with_verified_q5_source(end,scope): self.fail('mismatched evidence')
        with self.assertRaisesRegex(ValueError,'exact bounded'):
            with frame.with_verified_q5_source(time.monotonic()-1,scope): self.fail('expired scope')

    def test_predecessor_and_stale_stage_refuse(self):
        for patch in ({'release':render.OLD_RELEASE},{'source':SOURCE|{'sourceTree':render.OLD_TREE}},
                      {'stock_pins':PROFILE['stock_pins']|{'preflight.mjs':'0'*64}}):
            with self.assertRaises(ValueError): render.render(E,CODEC,CODEC_PIN,**(PROFILE|patch))
        p=self.edits['amo-held-wal-suffix-partner/physical_scope.py'][1]
        self.assertIn('/opt/proofofwork-api-stage-'+RELEASE,p)
        self.assertNotIn('/opt/proofofwork-api-stage-'+render.OLD_RELEASE,p)
        self.assertIn('736b2c75',self.edits['amo-held-custody-closure-partner/held-host.mjs'][1])

    def test_exact_reservations_and_physical_floors(self):
        d=self.module('amo-private-pre-admission-review-partner/review_spool.py')
        fs=types.SimpleNamespace(f_bsize=4096,f_frsize=4096,f_blocks=1<<28,f_bavail=1<<26,f_favail=10000)
        rows=[(h,4096,4096 if h<=d.LAST_PRIVATE else None) for h in range(d.FIRST,979278)]
        dry=d.forecast_stage(rows,5*d.GIB,fs)
        self.assertEqual(dry['forecastSegmentCount'],82)
        with self.assertRaisesRegex(ValueError,'moving suffix'): d.forecast_stage(rows+[(979278,2096,None)],5*d.GIB,fs)
        with self.assertRaisesRegex(ValueError,'6 GiB'): d.forecast_stage(rows,6*d.GIB,fs)
        noisy=list(rows);noisy[-26:-10]=[(h,d.FRAME_MAX,None) for h,_,_ in noisy[-26:-10]]
        with self.assertRaisesRegex(ValueError,'144 MiB'):d.forecast_stage(noisy,5*d.GIB,fs)
        fs.f_favail=130
        with self.assertRaisesRegex(ValueError,'reserve or inode floor'):d.forecast_stage(rows,5*d.GIB,fs)
        p=self.module('amo-held-stage-owner-v3-partner/precheck.py')
        high={k:2**50 for k in ('stageDataBytes','transactionDataBytes','walBytes','walInodes','stageInodes','transactionDataInodes')}
        entry=types.SimpleNamespace(headroom=lambda *_:dict(high))
        inp=dict(frames=2048,spool=dry|{'retainedSpoolBytes':5*d.GIB},dataReservationUpperBoundBytes=6*d.GIB,
                 requiredDataInodes=16384,requiredWalInodes=256)
        for dev in (p.DATA_DEVICE,p.WAL_DEVICE):
            r=p.reserve(entry,inp,2048,{},dev)
            self.assertEqual(r['ownerControlInodes'],114);self.assertEqual(r['ownerControlDevice'],dev)
            self.assertEqual(r['ownerControlBytes'],128*1024**2+1024**2+4*256*1024+114*65536+2*65536+458752)
            self.assertGreater(r['additionalStageEnvelopeBytes'],d.GIB)
            for bad in (inp|{'frames':2049},inp|{'spool':inp['spool']|{'forecastSegmentCount':17}}):
                with self.assertRaisesRegex(ValueError,'Charged spool'):p.reserve(entry,bad,2048,{},dev)
        with self.assertRaisesRegex(ValueError,'headroom exhausted'):
            p.reserve(types.SimpleNamespace(headroom=lambda *_:{k:0 for k in high}),inp,2048,{},p.WAL_DEVICE)
        self.assertIn('384*model.M + 4*model.G',self.edits['amo-private-pre-admission-review-partner/dry_readback.py'][1])
        import ast
        source=self.edits['amo-held-wal-suffix-partner/wal_suffix.py'][1]
        check=next(n for n in ast.walk(ast.parse(source)) if isinstance(n,ast.Call) and n.args and
                   any(isinstance(x,ast.Constant) and x.value=='Private measurement reserve unavailable' for x in n.args))
        predicate=compile(ast.Expression(check.args[0]),'<original memory and independent disk guards>','eval')
        fs.f_favail=10000
        vals={'mem':{1:16*(1<<20)},'fs':fs,'root':types.SimpleNamespace(f_bavail=22*(1<<18),f_frsize=4096),'G':1<<30}
        self.assertTrue(eval(predicate,{},vals))
        self.assertFalse(eval(predicate,{},vals|{'mem':{1:16*(1<<20)-1}}))
        self.assertFalse(eval(predicate,{},vals|{'root':types.SimpleNamespace(f_bavail=22*(1<<18)-1,f_frsize=4096)}))
        pressure=self.module('amo-held-wal-capacity-partner/produce_held_capacity.py')
        with self.assertRaisesRegex(ValueError,'deadline elapsed'):
            pressure.pressure_scope({},lambda:self.fail('Expired window requested physical evidence'),time.monotonic()-1)
        for name,(_,new) in self.edits.items():
            if name.endswith('.py'): compile(new,name,'exec')

if __name__=='__main__': unittest.main()
