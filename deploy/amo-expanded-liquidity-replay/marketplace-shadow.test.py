"""Local contract rehearsal; all shadow/chain witnesses are fixtures, never production evidence."""
from copy import deepcopy
from pathlib import Path
import hashlib
import importlib.util
import json
import os
import shutil
import subprocess
import unittest
from unittest.mock import patch
from urllib.parse import quote

spec=importlib.util.spec_from_file_location('shadow',Path(__file__).with_name('marketplace-shadow.py'))
s=importlib.util.module_from_spec(spec)
spec.loader.exec_module(s)
NOW=200*10**9
EXPECTED=('abcdefabcdef-20261124T180000Z','abcdefabcdef'+'a'*28,'b'*40)
CP={'height':977393,'hash':'1'*64,'snapshot':'2'*24}
OPEN_SHA='3'*64
OBS_SHA='4'*64
MARKER='Marketplace full regression checks passed for '+s.BASE+': delist, fresh summaries, sealed listings, sales, wallet, and Log close status.'
def witness():
    rid,commit,tree=EXPECTED
    return {'model':'amo-marketplace-shadow-witness-v1','phase':'open','release':rid,'commit':commit,'tree':tree,
            'host':'pow-bitcoin-01','endpoint':s.BASE,'stage':'/opt/proofofwork-api-stage-'+rid,'principal':'powadmin',
            'unit':'proofofwork-amo-marketplace-shadow-'+rid+'.service','pid':123,'socketInode':456,'invocation':'5'*32,
            'controls':dict(s.CONTROLS),'timeNs':NOW,'checkpoint':dict(CP),**{k:'6'*64 for k in s.PINS}}

def evidence_ends():
    opened=witness()
    calls=[]
    result={'exit':0,'successMarker':True,'stdoutSha256':'7'*64,'stderrSha256':s.sha(b'')}
    obs=s.sample(opened,EXPECTED,OPEN_SHA,lambda w:calls.append('role'),lambda:dict(CP),lambda:(calls.append('native') or result),lambda:NOW)
    assert calls==['role','native','role']
    closed={**deepcopy(opened),'phase':'close','timeNs':NOW+1,'openingSha256':OPEN_SHA,
            'observationSha256':OBS_SHA,'openingBlockCanonicalHash':CP['hash']}
    return opened,obs,closed

class MarketplaceShadow(unittest.TestCase):
    def test_pass_requires_independent_completion(self):
        opened,obs,closed=evidence_ends()
        self.assertNotIn('nativeFullPassed',obs)
        self.assertTrue(s.qualify(opened,OPEN_SHA,obs,OBS_SHA,closed,EXPECTED,lambda:NOW+2)['nativeFullPassed'])
        advanced={**CP,'height':977394,'hash':'8'*64,'snapshot':'9'*24}
        obs['closing']=closed['checkpoint']=advanced
        self.assertTrue(s.qualify(opened,OPEN_SHA,obs,OBS_SHA,closed,EXPECTED,lambda:NOW+2)['nativeFullPassed'])

    def test_opening_fails_before_native(self):
        for k,v in [('commit','a'*40),('tree','c'*40),('endpoint','http://127.0.0.1:8081'),
                    ('stage','/opt/proofofwork-api'),('runtimeDependenciesSha256',None),
                    ('timeNs',NOW-121*10**9),('principal','root'),('unit','proofofwork-api.service'),
                    ('controls',{**s.CONTROLS,'transactionReadOnly':False}),('controls',{**s.CONTROLS,'transactionReadOnly':1})]:
            with self.subTest(key=k):
                w=witness();w[k]=v
                with self.assertRaises(ValueError):
                    s.sample(w,EXPECTED,OPEN_SHA,lambda _:None,lambda:dict(CP),lambda:self.fail('native must not start'),lambda:NOW)
        with self.assertRaisesRegex(ValueError,'Independent opening checkpoint'):
            s.sample(witness(),EXPECTED,OPEN_SHA,lambda _:None,lambda:{**CP,'hash':'8'*64},lambda:self.fail('native must not start'),lambda:NOW)

    def test_reject_drift_or_missing_proof(self):
        for target,k,v in [('closed',k,'a'*64) for k in s.PINS]+[
                ('closed','invocation','9'*32),('closed','pid',124),('closed','socketInode',457),
                ('closed','observationSha256','0'*64),('closed','openingSha256','0'*64),
                ('closed','openingBlockCanonicalHash','0'*64),('closed','timeNs',NOW+121*10**9),
                ('obs','closing',{**CP,'hash':'0'*64}),('obs','openingSha256','0'*64),
                ('obs','native',{'exit':1,'successMarker':True}),('obs','native',{'exit':0,'successMarker':False})]:
            with self.subTest(target=target,key=k):
                opened,obs,closed=evidence_ends()
                (obs if target=='obs' else closed)[k]=v
                with self.assertRaises(ValueError):s.qualify(opened,OPEN_SHA,obs,OBS_SHA,closed,EXPECTED,lambda:NOW+2)

    def test_matching_wrong_measurements_still_refuse_against_independent_authority(self):
        opened,obs,closed=evidence_ends()
        plan={'model':'amo-marketplace-reviewed-role-v1',**{k:opened[k] for k in ('release','commit','tree',*s.PINS)}}
        s.approved_role(plan,[opened,closed],EXPECTED)
        for key in s.PINS:
            before,after=dict(opened),dict(closed)
            before[key]=after[key]='f'*64
            with self.subTest(key=key),self.assertRaisesRegex(ValueError,'reviewed authority'):
                s.approved_role(plan,[before,after],EXPECTED)

    def test_real_native_failure_is_retained(self):
        calls=[]
        obs=s.sample(witness(),EXPECTED,OPEN_SHA,lambda _:None,lambda:(calls.append('bracket') or CP),
                     lambda:{'exit':1,'successMarker':False},lambda:NOW)
        self.assertEqual(calls,['bracket'])
        self.assertEqual(obs['native']['exit'],1)
        self.assertIsNone(obs['closing'])

    def test_old_close_and_ambiguous_input_refuse(self):
        opened,obs,closed=evidence_ends()
        with self.assertRaisesRegex(ValueError,'stale'):
            s.qualify(opened,OPEN_SHA,obs,OBS_SHA,closed,EXPECTED,lambda:NOW+190*10**9)
        with self.assertRaisesRegex(ValueError,'Duplicate'):
            json.loads('{"ok":false,"ok":true}',object_pairs_hook=s.unique_object)

    def test_exclusive_socket(self):
        def row(addr,inode):
            return f'0: {addr}:46A1 00000000:0000 0A 0 0 0 0 0 {inode}\n'
        rows='header\n'+row('0100007F',456)
        self.assertTrue(s.listener_owned(rows,{'socket:[456]'},456))
        for bad in [rows+row('00000000',789),rows+row('0'*32,777),rows.replace('0100007F','00000000')]:
            self.assertFalse(s.listener_owned(bad,{'socket:[456]'},456))
        self.assertFalse(s.listener_owned(rows,{'socket:[111]'},456))

    def test_checkpoints_cover_registry_and_all_components(self):
        height=CP['height'];block=CP['hash'];gen=CP['snapshot']
        n={'tipHeight':height,'bestBlockHash':block}
        ss={'ok':True,'indexedThroughBlock':height,'blockHash':block,'snapshotId':gen,'coverageByKey':dict.fromkeys(s.COVERAGE,height)}
        ix={'ok':True,'checkpointCanonical':True,'lagBlocks':0,'aheadBlocks':0,'indexedThroughBlock':height,'checkpointHash':block,'summarySnapshot':ss}
        h={'ready':True,'tipHeight':height,'checks':{'node':n,'index':ix}}
        root={'indexedThroughBlock':height,'indexedThroughBlockHash':block,'snapshotId':gen}
        body={**root,'registry':dict(root),'provenance':{'tipHeight':height,'tipHash':block,'ready':True,'coherent':True,'served':'exact-tip'}}
        self.assertEqual(s.checkpoint(h,body),CP)
        body['registry']['indexedThroughBlock']-=1
        with self.assertRaisesRegex(ValueError,'Registry/Core'):s.checkpoint(h,body)
        ss['coverageByKey'].pop('workFloor')
        with self.assertRaisesRegex(ValueError,'Core/index'):s.checkpoint(h,None)

    def test_native_vector_is_closed(self):
        def fake(argv,**kw):
            self.assertEqual(argv,[str(s.NODE),'--import',(s.ROOT/s.FETCH_FENCE).as_uri(),str(s.ROOT/s.CHECKER),'--full'])
            self.assertEqual(kw['cwd'],s.ROOT);self.assertEqual(kw['env']['POW_API_BASE'],s.BASE)
            self.assertEqual(kw['env']['MARKETPLACE_REGRESSION_MODE'],'full')
            self.assertNotIn('NODE_OPTIONS',kw['env'])
            return subprocess.CompletedProcess(argv,0,(MARKER+'\n').encode(),b'')
        with patch.object(s.subprocess,'run',fake):result=s.run_native()
        self.assertEqual(result['stdoutSha256'],hashlib.sha256((MARKER+'\n').encode()).hexdigest())
        self.assertTrue(result['successMarker'])

    def test_real_full_checker_refuses_without_network(self):
        node=shutil.which('node')
        self.assertIsNotNone(node)
        fake='globalThis.fetch=async (u,o)=>{if(u.origin!=="'+s.BASE+'" || o.redirect!=="error" || o.method!=="GET")throw Error("wrong request");return new Response("{}",{status:418})};'
        args=[node,'--import','data:text/javascript,'+quote(fake,safe=''),'--import',(s.ROOT/s.FETCH_FENCE).as_uri(),str(s.ROOT/s.CHECKER),'--full']
        result=subprocess.run(args,cwd=s.ROOT,env={'PATH':'/usr/bin:/bin','POW_API_BASE':s.BASE},capture_output=True,timeout=20)
        self.assertNotEqual(result.returncode,0)
        self.assertIn(b'GET   [full] /api/v1/ids/carbonz',result.stdout)
        self.assertIn(b'HTTP 418',result.stderr)
        self.assertNotIn(MARKER.encode(),result.stdout)

    def test_fetch_rejects_other_origins_methods_and_redirect_settings(self):
        test='''
        import assert from 'node:assert/strict';
        const seen=[];globalThis.fetch=async (u,o)=>{seen.push([u.href,o.method,o.redirect]);return {}};
        await import(process.argv[1]);
        const ok=new URL('http://127.0.0.1:18081/api/v1/token');
        for(const u of ['http://127.0.0.1:8081/api/v1/token','https://amo.proofofwork.me/api/v1/token',
                        'http://127.0.0.1:18081/admin','http://x@127.0.0.1:18081/api/v1/token'])assert.throws(()=>fetch(new URL(u)));
        for(const o of [{method:'POST'},{redirect:'follow'},{headers:{}}])assert.throws(()=>fetch(ok,o));
        await fetch(ok,{signal:AbortSignal.timeout(30)});
        assert.deepEqual(seen,[[ok.href,'GET','error']]);
        '''
        subprocess.run([shutil.which('node'),'--input-type=module','-e',test,(s.ROOT/s.FETCH_FENCE).as_uri()],
                       check=True,env={'PATH':'/usr/bin:/bin'},timeout=10)

if __name__=='__main__':unittest.main()
