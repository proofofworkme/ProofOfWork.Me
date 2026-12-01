"""Exact local readiness/gate contract tests, without HTTP or service effects."""
import copy
from pathlib import Path
import runpy
import unittest
from unittest.mock import patch
from types import SimpleNamespace
M=runpy.run_path(str(Path(__file__).with_name('runtime_ports.py')))
H='a'*64


def fixture():
    health={'ready':True,'available':True,'tipHeight':978300,'checks':{'node':{'bestBlockHash':H},
        'index':{'summarySnapshot':{'ok':True,'blockHash':H,'snapshotId':'snapshot','coverageByKey':{str(i):978300 for i in range(8)}}}}}
    common={'indexedThroughBlock':978300,'indexedThroughBlockHash':H,'derivedFromSnapshotId':'snapshot'}
    v8={'protocolReady':True,'writeAdmission':True,'listingWritesEnabled':True,'settlementWritesEnabled':True,
        'tipHeight':978300,'tipHash':H,'pendingWitnessReady':True,'workerReadiness':{'ready':True},
        'expandedLiquidity':{'tipHeight':978300,'tipHash':H,'listingWritesEnabled':False,'replayReady':True,'schemaReady':True}}
    summaries={k:copy.deepcopy(common) for k in ('marketplace','work','growth','log','token')}
    for k in ('marketplace','work'):summaries[k]['workAmoV8']=copy.deepcopy(v8)
    return health,summaries,copy.deepcopy(health),{'height':978295,'hash':'b'*64}


class RuntimePorts(unittest.TestCase):
    def test_exact_five_reader_checkpoint_and_closed_new_book(self):
        self.assertEqual(M['readers_agree'](*fixture()),{'height':978300,'hash':H,'snapshotId':'snapshot'})
        for name in ('marketplace','work','growth','log','token'):
            args=fixture();args[1][name]['indexedThroughBlock']=978299
            with self.subTest(name=name):
                with self.assertRaises(ValueError):M['readers_agree'](*args)
    def test_old_book_missing_native_replay_or_open_new_admission_refuses(self):
        for key,value in (('listingWritesEnabled',True),('replayReady',False),('schemaReady',False)):
            args=fixture()
            for name in ('marketplace','work'):args[1][name]['workAmoV8']['expandedLiquidity'][key]=value
            with self.assertRaises(ValueError):M['readers_agree'](*args)
        args=fixture();args[1]['work']['workAmoV8']['listingWritesEnabled']=False
        with self.assertRaises(ValueError):M['readers_agree'](*args)
    def test_actual_systemd_multi_file_rows_and_empty_array_are_preserved(self):
        base='Id=fixture.service\nActiveState=active\nMainPID=12\nEnvironment=\nPassEnvironment=\nUnsetEnvironment=\n'
        self.assertEqual(M['unit_properties'](base,'fixture.service')['EnvironmentFiles'],'')
        value=M['unit_properties'](base+'EnvironmentFiles=/etc/a (ignore_errors=no)\nEnvironmentFiles=/etc/b (ignore_errors=yes)\n','fixture.service')
        self.assertEqual(value['EnvironmentFiles'],'/etc/a (ignore_errors=no) /etc/b (ignore_errors=yes)')
        with self.assertRaises(ValueError):M['unit_properties'](base+'MainPID=13\n','fixture.service')
    def test_real_environment_gate_value_is_unique_and_closed(self):
        for raw in (b'OTHER=example\0',b'WORK_AMO_EXPANDED_LIQUIDITY_WRITES_ENABLED=0\0'):
            self.assertTrue(M['gate_value'](raw))
        for value in (b'1',b'true',b'0\0WORK_AMO_EXPANDED_LIQUIDITY_WRITES_ENABLED=0'):
            with self.assertRaises(ValueError):M['gate_value'](b'WORK_AMO_EXPANDED_LIQUIDITY_WRITES_ENABLED='+value+b'\0')
    def test_environment_file_parser_cannot_silently_drop_unknown_provider(self):
        self.assertEqual(M['config_files']('/etc/api.env (ignore_errors=no) /etc/optional.env (ignore_errors=yes)'),
                         [('/etc/api.env','no'),('/etc/optional.env','yes')])
        self.assertEqual(M['config_files'](''),[])
        for bad in ('/etc/api.env','/etc/a (ignore_errors=no) unknown','/etc/a (ignore_errors=no) /etc/a (ignore_errors=yes)'):
            with self.assertRaises(ValueError):M['config_files'](bad)
    def test_checkpoint_requires_complete_matching_summary_coverage(self):
        for change in ('ready','coverage','closing'):
            args=fixture()
            if change=='ready':args[0]['ready']=False
            elif change=='coverage':args[0]['checks']['index']['summarySnapshot']['coverageByKey']['0']=978299
            else:args[2]['checks']['node']['bestBlockHash']='b'*64
            with self.assertRaises(ValueError):M['readers_agree'](*args)

    def test_local_response_cannot_exceed_absolute_or_byte_limit(self):
        fn=M['local_json'];now=[1.0]
        class Sock:
            def settimeout(self,n):assert 0<n<=60
        class Response:
            status=200
            def __init__(self):self.parts=[b'{"ready":true}',b'']
            def read1(self,n):return self.parts.pop(0)
            def close(self):pass
        class Connection:
            def __init__(self,*args,**kwargs):self.sock=Sock()
            def request(self,*args,**kwargs):pass
            def getresponse(self):return Response()
            def close(self):pass
        with patch.dict(fn.__globals__,{'http':SimpleNamespace(client=SimpleNamespace(HTTPConnection=Connection)),
                                       'time':SimpleNamespace(monotonic=lambda:now[0])}):
            self.assertEqual(fn('http://127.0.0.1:8081/health',end=2),{'ready':True})
            with self.assertRaises(ValueError):fn('http://127.0.0.1:8081/health',end=2,maximum=4)
            now[0]=3
            with self.assertRaises(ValueError):fn('http://127.0.0.1:8081/health',end=2)
    def test_partial_drain_before_source_install_uses_original_baseline_without_mutation(self):
        C=M['RuntimePorts'];p=C.__new__(C);seen=[]
        p.effects=SimpleNamespace(intent={'original':True});p.install_attempted=False;p.mode='held'
        p.recovery_deadline=lambda:seen.append('original-deadline')
        p.delta=SimpleNamespace(folder='/fixture/no-runtime-journal',source_fence=lambda phase:seen.append(phase) or True,
                                restore_after_no_commit=lambda _:self.fail('No source mutation was attempted'))
        with patch.dict(C.restore_original.__globals__,{'os':SimpleNamespace(path=SimpleNamespace(lexists=lambda _:False))}):
            self.assertTrue(p.restore_original({'independentNoCommitObserved':True},p.effects.intent,None))
        self.assertEqual(seen,['original-deadline','baseline'])
    def test_metadata_fence_keeps_full_periodic_and_closing_journal_audits(self):
        C=M['HeldFence'];f=C.__new__(C);now=[10.0];events=[]
        f.closed=False;f.audits=0;f.checks=0;f.last_full=10.0;f.files={};f.procs={}
        stock=SimpleNamespace(guard=lambda:events.append('kernel-owner'),baseline=lambda:events.append('config'))
        f.runtime=SimpleNamespace(phase='held',stock=stock,audit_drain=lambda:(events.append('journal') or C.STOP,None))
        f.owner_guard=lambda:True;f.deadline=lambda:100
        class EmptyGroup:
            def __truediv__(self,_):return self
            def read_text(self):raise FileNotFoundError()
            def exists(self):return False
        with patch.dict(C.check.__globals__,{'Path':lambda _:EmptyGroup(),'time':SimpleNamespace(monotonic=lambda:now[0])}):
            self.assertTrue(f.check());self.assertTrue(f.check());self.assertEqual(f.audits,0)
            now[0]=11.01;self.assertTrue(f.check());self.assertEqual(f.audits,1)
            result=f.close();self.assertTrue(result['originalHeldEvidenceClosed']);self.assertEqual(f.audits,2)
            with self.assertRaises(ValueError):f.check()
        self.assertGreaterEqual(events.count('kernel-owner'),5);self.assertEqual(events.count('journal'),2)
    def test_metadata_fence_refuses_changed_retained_process_before_cached_audit(self):
        C=M['HeldFence'];f=C.__new__(C)
        f.closed=False;f.checks=0;f.last_full=0;f.files={};f.procs={'core':('12','original')}
        f.runtime=SimpleNamespace(phase='held',stock=SimpleNamespace(guard=lambda:True))
        f.owner_guard=lambda:True;f.deadline=lambda:float('inf');f.start_ticks=lambda _:'changed'
        with self.assertRaisesRegex(ValueError,'Retained infrastructure'):f.check()
if __name__=='__main__':unittest.main()
