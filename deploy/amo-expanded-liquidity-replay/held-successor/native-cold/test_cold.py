"""VPS-only pure current cold composition tests; no native calls or evidence authority."""
import ast
import hashlib
import json
import runpy
import sys
import types
import unittest
from pathlib import Path
HERE=Path(__file__).resolve().parent
RETAINED=Path('/var/lib/proofofwork/amo-standby/native-replay-e60f04e4-20261129/private-disk-e60-split-v2')
renderer=runpy.run_path(str(HERE/'render.py'))

def fixture():
    source={'sourceCommit':'c'*40,'sourceTree':'d'*40,'baselineCommit':'2084747c3f8c2a9928b0698254641b312edf1d1d',
            'baselineSourceSha256':'e'*64,'candidateSourceSha256':'f'*64,'dependencySha256':'9'*64}
    relative='deploy/amo-expanded-liquidity-replay/held-successor/native-provider/replay.mjs'
    manifest=renderer['canonical']({'sourceCommit':source['sourceCommit'],'sourceTree':source['sourceTree'],'verifier':{relative:'8'*64}})
    source['sourceManifestSha256']=renderer['sha'](manifest)
    release='c'*12+'-20261201T070000Z';boot='2427bc349e43459ebbeb93663786db66'
    binding={'format':'pow-amo-current-native-provider-v1','sourceBinding':source,'releaseId':release,'nativeRoot':'/var/lib/proofofwork/amo-standby/native-replay-cccccccc-20261201',
             'bootId':boot,'entrySha256':'8'*64,'prefix':{'entrySha256':'1'*64,'authoritySha256':'2'*64,'invocationId':'1'*32,'planSha256':'3'*64,'resultSha256':'4'*64,'qualificationSha256':'5'*64},'publicationAuthority':False}
    return dict(source=source,release_id=release,manifest_bytes=manifest,boot_id=boot,provider_binding_bytes=renderer['canonical'](binding))

class CurrentCold(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.args=fixture();cls.files=renderer['render'](RETAINED,**cls.args)
    def setUp(self):
        self.saved={k:sys.modules.get(k) for k in ['candidate_profile','disk_plan','disk_split']}
        for name,file in [('candidate_profile','candidate_profile.py'),('disk_plan','disk_plan.py'),('disk_split','disk_split.py')]:
            m=types.ModuleType(name);sys.modules[name]=m;exec(compile(self.files[file],file,'exec'),m.__dict__)
        self.profile=sys.modules['candidate_profile'];self.plan=sys.modules['disk_plan'];self.split=sys.modules['disk_split']
    def tearDown(self):
        for name,prior in self.saved.items():
            if prior is None:sys.modules.pop(name,None)
            else:sys.modules[name]=prior
    def sample(self,end=978151):
        terminal={'format':'pow-amo-current-native-replay-readback-v1','result':{
            'format':'pow-amo-current-native-preparation-result-v1','bindingSha256':self.profile.PROVIDER_BINDING_SHA256,
            'planSha256':'2'*64,'invocationId':'1'*32,'qualificationSha256':'3'*64,'sourceBinding':self.args['source'],
            'releaseId':self.args['release_id'],'tip':{'height':end,'hash':'4'*64},'frames':end-977229,
            'databaseIdentity':{'fixtureOnly':True},'qualified':False,'calibrationOnly':True,'publicationAuthority':False},
            'resultSha256':None,'replayTerminal':{'fixtureOnly':True},'publicationAuthority':False}
        terminal['resultSha256']=self.split.digest(self.split.canonical(terminal['result']))
        _,selection=self.split.selection(terminal)
        p={'format':self.plan.FORMAT,'kind':'wal','attempt':'fixture-only','publicationAuthority':False,
           'sourceManifestSha256':self.args['source']['sourceManifestSha256'],'runtimeSha256':self.profile.REPLAY_RUNTIME,'launcherSha256':'6'*64,
           'before':dict(self.split.BASE),'tip':{'height':978134,'hash':'7'*64},'replaySha256':terminal['resultSha256'],
           'qualificationSha256':'3'*64,'replayPlanSha256':'2'*64,'replayInvocationId':'1'*32,'segmentIndex':0,'priorPlans':[],
           'selectionSha256':selection,'completedTip':terminal['result']['tip']}
        return p,terminal
    def test_physical_safety_functions_are_exact_original_code(self):
        self.assertEqual(renderer['inventory']({k:v for k,v in self.files.items() if k!='RUNTIME.sha256'}),self.files['RUNTIME.sha256'])
        for filename,names in [('disk_launcher.py',['reserve_now','physical_mount','idle','healthy','supervise']),
                               ('disk_custody.py',['_capacity','_physical','_worker_receipt']),('wal_suffix.py',['segment_scope'])]:
            old_text=(RETAINED/filename).read_text()
            if filename=='wal_suffix.py':old_text=old_text.replace('bounded(b[k],64*M)','bounded(b[k],128*M)').replace('1<=len(rows)<=21','1<=len(rows)<=16')
            old=ast.parse(old_text);new=ast.parse(self.files[filename])
            for name in names:
                before=next(n for n in old.body if isinstance(n,ast.FunctionDef) and n.name==name)
                after=next(n for n in new.body if isinstance(n,ast.FunctionDef) and n.name==name)
                self.assertEqual(ast.dump(before,include_attributes=False),ast.dump(after,include_attributes=False),filename+':'+name)
        self.assertEqual(self.files['original_canonical.py'],(RETAINED/'original_canonical.py').read_bytes())
        self.assertEqual(self.files['disk_source_peer.py'],(RETAINED/'disk_source_peer.py').read_bytes().replace(
            b'-c default_transaction_read_only=on -c search_path=pg_catalog',
            b'-c default_transaction_read_only=on -c temp_file_limit=0 -c work_mem=65536 -c max_parallel_workers_per_gather=0 -c search_path=pg_catalog').replace(b'import wal_suffix_wire as wire',b'import current_source_wire as wire'))
    def test_native_frame_policy_accepts_measured_over64MiB_and_refuses_over128MiB_without_payloads(self):
        text=self.files['wal_suffix.py'].decode();tree=ast.parse(text)
        names={'need','bounded','pin','digest','canonical','segment_scope'}
        body=[n for n in tree.body if isinstance(n,ast.FunctionDef) and n.name in names]
        ns={'hashlib':hashlib,'json':json,'re':__import__('re'),'M':1024**2,'START':978104,'LAST':self.profile.LAST,
            'HASH':__import__('re').compile('[a-f0-9]{64}\\Z'),'SOURCE':self.args['source']['sourceManifestSha256']}
        exec(compile(ast.Module(body=body,type_ignores=[]),'<fixture-metadata-only>','exec'),ns)
        before={'height':978294,'hash':'1'*64}
        row={'height':978295,'previousBlockHash':before['hash'],'hash':'2'*64,'currentMainRowSha256':'3'*64,
             'oldNativeSha256':'4'*64,'newNativeSha256':'5'*64,'rawBlockSha256':'6'*64,'oldNativeBytes':81879306,
             'newNativeBytes':128*1024**2,'relationalBindings':{},'replacementFields':{}}
        self.assertEqual(ns['segment_scope']([row],before,'7'*64)['wireBytes'],128*1024**2)
        for side in ('oldNativeBytes','newNativeBytes'):
            with self.assertRaises(ValueError):ns['segment_scope']([{**row,side:128*1024**2+1}],before,'7'*64)
        self.assertIn(b"'hot': 4*(128*M+32)+64, 'controls': 8*(160*M+128)+64",self.files['disk_peer.py'])
    def test_immutable_service_readable_stage_is_distinct_from_private_custody(self):
        text=self.files['disk_source.py'];node=next(n for n in ast.parse(text).body if isinstance(n,ast.FunctionDef) and n.name=='stage_dirs')
        ns={'stat':__import__('stat'),'disk_plan':self.plan}
        exec(compile(ast.Module(body=[node],type_ignores=[]),'<stage-metadata-only>','exec'),ns)
        path=Path('/opt/proofofwork-api-stage-e60f04e4980d-20261129T232248Z/deploy/amo-expanded-liquidity-replay')
        ns['stage_dirs'](path)
        self.assertEqual(path.stat().st_uid,0);self.assertFalse(path.stat().st_mode&0o022)
        self.assertIn(b'secure_dirs(binding.parent)',text)
    def test_complete_current_wire_prefix_keeps_exact_sql_and_refuses_outside_policy(self):
        raw=self.files['current_source_wire.py'];tree=ast.parse(raw)
        query=next(n for n in tree.body if isinstance(n,ast.FunctionDef) and n.name=='query')
        ns={'need':self.plan.need,'pin':self.plan.pin,'bounded':lambda v,n:type(v) is int and 0<v<=n,'M':1024**2,'LAST':self.profile.LAST,
            'canonical':lambda v:json.dumps(v,sort_keys=True,separators=(',',':')).encode()}
        exec(compile(ast.Module(body=[query],type_ignores=[]),'<exact-current-source-query>','exec'),ns)
        row={'height':977230,'hash':'1'*64,'oldNativeSha256':'2'*64,'newNativeSha256':'3'*64,'currentMainRowSha256':'4'*64,
             'oldNativeBytes':81879306,'newNativeBytes':128*1024**2,'replacementFields':{}}
        sql,args=ns['query'](row);self.assertEqual(args[2],977230);self.assertIn('SELECT old,new FROM wire',sql)
        for height in (977229,self.profile.LAST+1):
            with self.assertRaises(ValueError):ns['query']({**row,'height':height})
        original=Path('/var/lib/proofofwork/amo-standby/native-replay-eb1c7b45-20261129/private-moving-suffix-tools-v1/wal_suffix_wire.py').read_bytes()
        self.assertEqual(raw,original.replace(b"START+1-127<=row['height']",b"977230<=row['height']"))
    def test_current_binding_cannot_relabel_original_history(self):
        self.assertNotEqual(self.profile.SOURCE,self.split.HISTORICAL_SOURCE)
        self.assertEqual(self.split.HISTORICAL_SOURCE['sourceCommit'],'e60f04e4980de402e0b234e15716c01554ae3ec4')
        self.assertEqual(self.profile.PROVIDER_ENTRY,'/opt/proofofwork-api-stage-'+self.args['release_id']+'/deploy/amo-expanded-liquidity-replay/held-successor/native-provider/replay.mjs')
        self.assertIn(b'private-current-cold-v1',self.files['disk_entry.py'])
        for patch in [{'source':{**self.args['source'],'sourceManifestSha256':'0'*64}},
                      {'provider_binding_bytes':self.args['provider_binding_bytes'].replace(b'"publicationAuthority":false',b'"publicationAuthority":true')}]:
            with self.assertRaises(ValueError):renderer['render'](RETAINED,**{**self.args,**patch})
    def test_full_layout_remains_disjoint_with_short_final_job(self):
        p,t=self.sample();layout,_=self.split.selection(t)
        self.assertEqual(layout['ranges'],[{'segmentIndex':0,'beforeHeight':978118,'endHeight':978134},
             {'segmentIndex':1,'beforeHeight':978134,'endHeight':978150},{'segmentIndex':2,'beforeHeight':978150,'endHeight':978151}])
        self.plan.validate(p,p['launcherSha256'])
        for patch in [{'segmentIndex':1},{'tip':{'height':978135,'hash':'7'*64}},{'priorPlans':['5'*64]},
                      {'kind':'hot'},{'publicationAuthority':True}]:
            with self.assertRaises(ValueError):self.plan.validate({**p,**patch},p['launcherSha256'])
        _,t=self.sample(self.profile.LAST);self.assertEqual(len(self.split.selection(t)[0]['ranges']),17)
    def test_only_private_preparation_false_authority_terminal_is_accepted(self):
        p,t=self.sample();view={'databaseIdentity':{'fixtureOnly':True},'replayTerminal':t['replayTerminal']}
        self.assertTrue(self.split.terminal_matches(p,t,view))
        for patch in [{'qualified':True},{'calibrationOnly':False},{'publicationAuthority':True},
                      {'format':'pow-amo-current-native-replay-result-v1'},{'sourceBinding':self.split.HISTORICAL_SOURCE}]:
            changed={**t,'result':{**t['result'],**patch}}
            with self.assertRaises(ValueError):self.split.terminal_matches(p,changed,view)
    def test_current_cli_selection_has_closed_argument_and_custody_path(self):
        text=self.files['disk_entry.py'].decode();self.assertIn("if action=='selection':",text)
        self.assertIn("len(argv)==4 and all(HEX.fullmatch(v) for v in argv[1:])",text)
        self.assertIn("plan.validate(custody.read_plan(key),pin)",text)
        self.assertIn("disk_split.completed_selection(p,key,selected,source,custody,wal,now()+840)",text)
        self.assertIn(b"'qualified':False,'calibrationOnly':True",self.files['disk_source.py'])

if __name__=='__main__':unittest.main()
