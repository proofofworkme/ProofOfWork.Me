import ast,base64,copy,hashlib,json,sys,tempfile,types,unittest
from pathlib import Path
from unittest.mock import patch
ROOT=Path(__file__).resolve().parents[2]
def load(name,leaf):
 p=ROOT/'deploy/ui-retention'/leaf;m=types.ModuleType(name);m.__file__=str(ROOT/'deploy/ui-retention'/leaf);sys.modules[name]=m
 exec(compile(p.read_bytes(),m.__file__,'exec'),m.__dict__);return m
I=load('boot_bridge_installer','install_lifecycle.py');C=load('boot_bridge_controller','lifecycle_remote.py')
SIMPLE={'schema':'pow-ui-boot-execution-completion-attestation-v1','attestationSha256':'a'*64}
CLAIM={**SIMPLE,'basis':'indirect-source-bound-native-completion','rawExecStartPreRecovered':False}
ALLOWED={'deploy/audit30/ui-storage.py','deploy/audit30/ui-release-policy.py','deploy/ui-retention/lifecycle_remote.py','deploy/ui-retention/install_lifecycle.py','deploy/ui-retention/retirement_receipt.py'}
PIN={'config':'c'*64,'state':'s'*64,'package':'p'*64}
class CandidateVerifier(unittest.TestCase):
 def setUp(self):
  self.events=[];names=ALLOWED|{'deploy/ui-retention/amo_341_recovery.py','deploy/ui-retention/recovery_exchange.py','deploy/ui-retention/failed_prepare_repair.py'}
  self.manifest={'files':{n:{'sha256':'1'*64,'bytes':1} for n in names},'sourceCommit':'1'*40,'sourceTree':'2'*40}
  files={n:{**r,'base64':base64.b64encode(b'x').decode()} for n,r in self.manifest['files'].items()}
  new={n:dict(r,sha256='2'*64) if n in ALLOWED else dict(r) for n,r in self.manifest['files'].items()}
  self.payload={'files':files,'manifest':{'files':new},'config':{'retentionPolicy':I.VPS_POLICY}}
  self.cfg={'retentionPolicy':I.VPS_POLICY,'package':{'path':'/fixed/old','sha256':PIN['package']},'sourceCommit':'1'*40,'sourceTree':'2'*40,'payloadRetirement':{'real':'binding'}}
  self.state={'revision':349,'configSha256':PIN['config']};self.state_sha=PIN['state']
  self.old=types.SimpleNamespace(config=self.cfg,config_sha=PIN['config'],state=lambda:(self.state,self.state_sha),C=object(),layout=types.SimpleNamespace(prefix=Path('/')),lock_fd=17)
  self.storage=types.SimpleNamespace(BOOT_EXECUTION_COMPLETION_DESCRIPTOR=SIMPLE,protected_pair=lambda *a:None,verify_boot_execution_completion=self.attest)
  self.retirement=types.SimpleNamespace(SEALED_349=PIN,load_verified_retirement=lambda *a:types.SimpleNamespace(proof='unchanged'))
  self.controller=types.SimpleNamespace(Runtime=lambda config,config_sha,S,P,cu,**kw:types.SimpleNamespace(config=config,config_sha=config_sha,S=S,P=P,C=cu,**kw))
  self.policy=types.SimpleNamespace()
  self.bindings=[]
 def attest(self,p):self.events.append(('attest',p));return copy.deepcopy(CLAIM)
 def module(self,p,name,relative,bindings=None):
  self.bindings.append((relative,bindings));return {'deploy/ui-retention/lifecycle_remote.py':self.controller,'deploy/audit30/ui-storage.py':self.storage,'deploy/ui-retention/retirement_receipt.py':self.retirement,'deploy/audit30/ui-release-policy.py':self.policy}[relative]
 def run_case(self,descriptor=None):
  with patch.object(I,'validate_payload',side_effect=lambda p:self.events.append(('validate',p))),patch.object(I,'read_bound',return_value=json.dumps(self.manifest).encode()),patch.object(I,'verifier_module',side_effect=self.module),patch.object(I,'monthly_companion_loader',return_value=(lambda *a:object(),{'auth':'exact'})):
   return I.boot_execution_completion_verifier(self.payload,self.old,SIMPLE if descriptor is None else descriptor)
 def test_coherent_modules_same_lock_and_actual_claim(self):
  r=self.run_case();self.assertIs(r.S,self.storage);self.assertIs(r.P,self.policy);self.assertEqual(r.lock_fd,17);self.assertEqual(r.boot_execution_completion,CLAIM)
  self.assertEqual(self.events[-1],('attest',Path('/')))
  b=next(b for p,b in self.bindings if p.endswith('ui-release-policy.py'));self.assertIs(b['_BOUND_STORAGE'],self.storage);self.assertIs(b['_BOUND_RETIREMENT'],self.retirement)
 def test_wrong_descriptor_refuses_before_attestation(self):
  for d in ({},dict(SIMPLE,attestationSha256='b'*64),dict(SIMPLE,extra=True)):
   with self.subTest(d=d),self.assertRaises(ValueError):self.run_case(d)
  self.assertFalse(any(e[0]=='attest' for e in self.events))
 def test_exact_predecessor(self):
  for target,key,value in [(self.cfg,'sourceTree','3'*40),(self.state,'revision',350),(self.state,'configSha256','x'*64),(self.cfg['package'],'sha256','q'*64)]:
   old=target[key];target[key]=value
   with self.subTest(key=key),self.assertRaises(ValueError):self.run_case()
   target[key]=old
  self.state_sha='x'*64
  with self.assertRaises(ValueError):self.run_case()
 def test_scope_and_policy_refusals(self):
  n='deploy/ui-retention/failed_prepare_repair.py';self.payload['manifest']['files'][n]['sha256']='9'*64
  with self.assertRaises(ValueError):self.run_case()
  self.payload['manifest']['files'][n]['sha256']='1'*64
  self.payload['config']['retentionPolicy']={}
  with self.assertRaises(ValueError):self.run_case()
 def test_native_attestation_failure_propagates(self):
  self.storage.verify_boot_execution_completion=lambda _:(_ for _ in ()).throw(ValueError('actual native mismatch'))
  with self.assertRaisesRegex(ValueError,'actual native mismatch'):self.run_case()
class Inventory(unittest.TestCase):
 def setUp(self):
  self.temp=tempfile.TemporaryDirectory();self.addCleanup(self.temp.cleanup);self.prefix=Path(self.temp.name)
  self.request={'mode':'completed-cycle','configSha256':'c','stateSha256':'s','verificationPayload':{},'bootExecutionCompletion':SIMPLE}
  self.events=[];self.n=0
  def attest(_):self.n+=1;return CLAIM if self.n==1 else dict(CLAIM,changed=True)
  self.runtime=types.SimpleNamespace(layout=types.SimpleNamespace(prefix=self.prefix),boot_execution_completion=CLAIM,S=types.SimpleNamespace(verify_boot_execution_completion=lambda _:copy.deepcopy(CLAIM),safeguards=lambda *a,**k:({'guards':'same'},None),MONTHLY_ROTATING_LOG_GUARD_MODEL='v3'))
 def run_case(self):
  with patch.object(I,'existing_runtime',return_value=object()),patch.object(I,'boot_execution_completion_verifier',side_effect=lambda *a:(self.events.append('candidate') or self.runtime)),patch.object(I,'completed_review',side_effect=lambda *a:(self.events.append('full review') or {'monthlyLogRotation':{'original':'proof'}})),patch.object(I,'guard_inventory',return_value={}),patch.object(I,'read_bound',return_value=b'{}'),patch.object(I,'evidence_inventory',return_value={}):
   return I.upgrade_inventory_locked(self.request,self.prefix)
 def test_candidate_before_full_review_and_retained_claim(self):
  r=self.run_case();self.assertEqual(self.events,['candidate','full review']);self.assertEqual(r['completedReview']['bootExecutionCompletion'],CLAIM);self.assertEqual(r['completedReview']['monthlyLogRotation'],{'original':'proof'});self.assertEqual(r['completedReview']['preSwitchGuards'],{'guards':'same'})
 def test_mixed_or_expanded_request_refuses(self):
  for key,value in [('monthlyLogRotation',{}),('priorStageApprovalSha256','a'*64),('extra',True)]:
   self.request[key]=value
   with self.subTest(key=key),self.assertRaises(ValueError):self.run_case()
   del self.request[key]
  self.request['mode']='completed-expired-boot-journal'
  with self.assertRaises(ValueError):self.run_case()
 def test_closing_attestation_changed_refuses(self):
  self.runtime.S.verify_boot_execution_completion=lambda _:dict(CLAIM,changed=True)
  with self.assertRaisesRegex(ValueError,'changed during inventory'):self.run_case()
class Transitions(unittest.TestCase):
 def fixture(self,boot=True):
  common={'index':{'fixed':1},'completedContext':{'fixed':2},'lastCompleted':{'cycleId':'cycle'},'lastIntent':{'fixed':3},'status':'complete','pending':None,'activePhase':None}
  states=[dict(copy.deepcopy(common),configSha256='end')];docs={};events=[]
  cfgs=[{'source':'347'},{'source':'349'},{'source':'351'}]
  predecessors=['345','347']+(['349'] if boot else [])
  pins={k:{'config':'cfg'+k} for k in ['345','347','349']}
  for i,k in enumerate(predecessors):
   cfg=cfgs[i];prefix='/edge'+k
   prior=states[-1];u={'preservedCompletedCycleId':'cycle','intentPath':prefix+'/intent','intentSha256':'i'+k,'completionPath':prefix+'/done','priorStateSha256':'s'+k,'priorConfigSha256':pins[k]['config']}
   state=dict(copy.deepcopy(common),lastUpgrade=u,configSha256=C.sha(C.encoded(cfg)));states.append(state)
   intent={'disposition':'completed-cycle-preserved','plan':{'payload':{'config':cfg}},'stateTemplate':{'exact':'template'}}
   done={'intent':{'path':u['intentPath'],'sha256':u['intentSha256']},'preservedCompletedCycleId':'cycle','priorState':{'path':prefix+'/prior-state'},'priorConfig':{'path':prefix+'/prior-config'},'completionVerification':{'bootExecutionCompletion':copy.deepcopy(CLAIM)}}
   docs[u['intentPath']]=(intent,u['intentSha256']);docs[u['completionPath']]=(done,'d'+k);docs[done['priorState']['path']]=(prior,'s'+k);docs[done['priorConfig']['path']]=({'old':k},pins[k]['config'])
  def verify(k):
   def call(plan,cfg,*args):events.append((k,cfg));self.assertEqual(cfg,plan['payload']['config'])
   return call
  retirement=types.SimpleNamespace(**{'SEALED_'+k:v for k,v in pins.items()},verify_349_child=verify('349'),verify_347_child=verify('347'),verify_345_child=verify('345'))
  runtime=object.__new__(C.Runtime);runtime.retirement=object();runtime.P=types.SimpleNamespace(retirement_module=lambda:retirement);runtime.S=types.SimpleNamespace(verify_boot_execution_completion=lambda _:copy.deepcopy(CLAIM));runtime.layout=types.SimpleNamespace(prefix=Path('/'));runtime.config=cfgs[-1] if boot else cfgs[-2];runtime.verify_upgrade=False;runtime.verify_status_seal=lambda *a,**k:None
  def read(path,pin=None):
   v,h=docs[str(path)];self.assertTrue(pin is None or h==pin);return copy.deepcopy(v),h
  return runtime,states[-1],read,events,docs
 def test_new_three_edges_use_intermediate_configs(self):
  r,s,read,events,_=self.fixture()
  with patch.object(C,'read_json',side_effect=read):out=r.completion_transitions(s)
  self.assertEqual([k for k,c in events],['349','347','345']);self.assertEqual(len(out),3)
 def test_historical_two_edges_unchanged(self):
  r,s,read,events,_=self.fixture(False)
  with patch.object(C,'read_json',side_effect=read):out=r.completion_transitions(s)
  self.assertEqual([k for k,c in events],['347','345']);self.assertEqual(len(out),2)
 def test_changed_sealed_claim_refuses(self):
  r,s,read,events,docs=self.fixture();docs['/edge349/done'][0]['completionVerification']['bootExecutionCompletion']=dict(CLAIM,rawExecStartPreRecovered=True)
  with patch.object(C,'read_json',side_effect=read),self.assertRaisesRegex(ValueError,'attestation differs'):r.completion_transitions(s)
 def test_type_confusion_and_duplicate_monthly_origin_refuse(self):
  for mutate in (lambda d:d['bootExecutionCompletion'].update(rawExecStartPreRecovered=0),lambda d:d.update(monthlyLogRotation={'duplicate':True})):
   r,s,read,events,docs=self.fixture();mutate(docs['/edge349/done'][0]['completionVerification'])
   with patch.object(C,'read_json',side_effect=read),self.assertRaisesRegex(ValueError,'attestation differs'):r.completion_transitions(s)
 def test_foreign_intermediate_config_refuses(self):
  r,s,read,events,docs=self.fixture();docs['/edge347/intent'][0]['plan']['payload']['config']={'foreign':True}
  with patch.object(C,'read_json',side_effect=read),self.assertRaisesRegex(ValueError,'Intermediate monthly'):r.completion_transitions(s)
class FinalFences(unittest.TestCase):
 def test_preswitch_candidate_only_for_explicit_new_or_old_journal_branch(self):
  tree=ast.parse((ROOT/'deploy/ui-retention/install_lifecycle.py').read_text());fn=next(n for n in tree.body if isinstance(n,ast.FunctionDef) and n.name=='upgrade_remote')
  assignment=next(n for n in ast.walk(fn) if isinstance(n,ast.Assign) and any(isinstance(t,ast.Name) and t.id=='guard_storage' for t in n.targets));expr=compile(ast.Expression(assignment.value),'<actual-preswitch-selection>','eval')
  old=object();new=object()
  for req,want in [({'mode':'completed-cycle'},old),({'mode':'completed-cycle','bootExecutionCompletion':SIMPLE},new),({'mode':'completed-expired-boot-journal'},new)]:
   self.assertIs(eval(expr,{'plan':{'request':req},'payload':{},'old_runtime':types.SimpleNamespace(S=old),'verifier_module':lambda *a:new}),want)
 def test_exact349_factory_precedes_active_state_and_staged_reopen_keeps_authentication(self):
  tree=ast.parse((ROOT/'deploy/ui-retention/install_lifecycle.py').read_text());fn=next(n for n in tree.body if isinstance(n,ast.FunctionDef) and n.name=='upgrade_remote')
  nodes=list(ast.walk(fn));init=next(n for n in nodes if isinstance(n,ast.Assign) and any(isinstance(t,ast.Name) and t.id=='boot_completion_runtime' for t in n.targets))
  bind=next(n for n in nodes if isinstance(n,ast.If) and "boot_completion_runtime = boot_execution_completion_verifier" in ast.unparse(n) and ast.unparse(n.test)=="'bootExecutionCompletion' in plan['request']")
  stage=next(n for n in nodes if isinstance(n,ast.If) and ast.unparse(n.test)=='completed_mode' and any(isinstance(x,ast.Assign) and any(isinstance(t,ast.Name) and t.id=='completion_verification' for t in x.targets) for x in n.body))
  events=[];state={'revision':349};bound=object()
  def existing(*a):events.append(('authenticate old source',state['revision']));return object()
  def verifier(*a):self.assertEqual(state['revision'],349);events.append(('bind exact349',349));return bound
  def complete(payload,package,runtime,review):self.assertIs(runtime,bound);events.append(('staged verification',state['revision']));return {'actual':'claim'}
  ns={'payload':{},'plan':{'request':{'configSha256':'pin','bootExecutionCompletion':SIMPLE}},'prefix':Path('/'),'existing_runtime':existing,'boot_execution_completion_verifier':verifier,'boot_reexecution_runtime':None,'completed_mode':True,'completed_package_review':complete,'package':Path('/new'),'review':{}}
  exec(compile(ast.Module(body=[init,bind],type_ignores=[]),'<actual-pre-effect-349-binding>','exec'),ns)
  state['revision']=350
  exec(compile(ast.Module(body=[stage],type_ignores=[]),'<actual-staged-package-boundary>','exec'),ns)
  self.assertEqual(events,[('authenticate old source',349),('bind exact349',349),('authenticate old source',350),('staged verification',350)])
 def test_completed_branch_keeps_typed_claim_without_duplicate_monthly_origin(self):
  tree=ast.parse((ROOT/'deploy/ui-retention/install_lifecycle.py').read_text());fn=next(n for n in tree.body if isinstance(n,ast.FunctionDef) and n.name=='completed_package_review')
  branch=next(n for n in ast.walk(fn) if isinstance(n,ast.If) and ast.unparse(n.test)=="'bootExecutionCompletion' in review")
  code=compile(ast.Module(body=[branch],type_ignores=[]),'<actual-completion-branch>','exec');monthly={'fixed':'monthly'}
  for bad in [False,True]:
   ns={'storage':types.SimpleNamespace(verify_boot_execution_completion=lambda _:dict(CLAIM,**({'bad':True} if bad else {}))), 'runtime':types.SimpleNamespace(layout=types.SimpleNamespace(prefix=Path('/'))),'review':{'bootExecutionCompletion':CLAIM,'monthlyLogRotation':monthly,'stateSha256':'s'},'module':types.SimpleNamespace(Runtime=lambda *a,**k:types.SimpleNamespace(completed_monthly_rotation=lambda *a:monthly)),'old_runtime':types.SimpleNamespace(config={},config_sha='c',layout=None,lock_fd=17),'policy':None,'custody':None,'retirement':None,'state':{},'context':{},'require':I.require,'encoded':I.encoded,'boot_proofs':{}}
   if bad:
    with self.assertRaisesRegex(ValueError,'changed before activation'):exec(code,ns)
   else:exec(code,ns);self.assertEqual(ns['boot_proofs'],{'bootExecutionCompletion':CLAIM})
class BootReexecutionBridge(unittest.TestCase):
    descriptor = {'schema': 'pow-ui-boot-reexecution-attestation-v1', 'attestationSha256': 'a' * 64}
    claim = {**descriptor, 'rawExecStartPreRecovered': False}
    predecessor = {'configSha256': 'c' * 64, 'stateSha256': 'd' * 64, 'packageSha256': 'e' * 64,
                   'revision': 395, 'cycleId': 'release-d15ad994f8f7-20261208T221957Z'}

    class Runtime:
        def __init__(self, config, config_sha, storage, policy, custody, *, layout, retirement):
            self.config, self.config_sha = config, config_sha
            self.S, self.P, self.C = storage, policy, custody
            self.layout, self.retirement = layout, retirement

    def setUp(self):
        changed = {'deploy/audit30/ui-storage.py', 'deploy/audit30/ui-release-policy.py',
                   'deploy/ui-retention/install_lifecycle.py'}
        unchanged = 'deploy/ui-retention/retirement_receipt.py'
        record = {'sha256': '1' * 64, 'bytes': 1}
        self.installed = {'sourceCommit': '1' * 40, 'sourceTree': '2' * 40,
                          'files': {name: record.copy() for name in changed | {unchanged}}}
        next_files = {name: dict(row, sha256='2' * 64) if name in changed else row.copy()
                      for name, row in self.installed['files'].items()}
        self.payload = {'manifest': {'files': next_files}, 'config': {'retentionPolicy': I.VPS_POLICY}}
        config = {**self.payload['config'], 'sourceCommit': '1' * 40, 'sourceTree': '2' * 40,
                  'package': {'path': '/installed', 'sha256': self.predecessor['packageSha256']}}
        self.state = {'configSha256': self.predecessor['configSha256'], 'revision': 395, 'status': 'complete',
                      'lastCompleted': {'cycleId': self.predecessor['cycleId']}}
        self.layout = types.SimpleNamespace(prefix=Path('/'))
        self.old = self.Runtime(config, self.predecessor['configSha256'], object(),
                                types.SimpleNamespace(retirement_module=lambda: self.retirement_module),
                                object(), layout=self.layout, retirement=object())
        self.old.lock_fd = 17
        self.old.state = lambda: (self.state, self.predecessor['stateSha256'])
        self.retirement_module = object()
        self.policy = object()
        self.observations = []
        self.storage = types.SimpleNamespace(
            BOOT_REEXECUTION_DESCRIPTOR=self.descriptor, BOOT_REEXECUTION_PREDECESSOR=self.predecessor,
            verify_boot_reexecution=self.verify,
        )

    def verify(self, prefix):
        self.observations.append(prefix)
        return self.claim.copy()

    def module(self, payload, name, relative, bindings=None):
        if relative == 'deploy/audit30/ui-storage.py':
            self.assertIsNone(bindings)
            return self.storage
        self.assertEqual(relative, 'deploy/audit30/ui-release-policy.py')
        self.assertEqual(bindings, {'_BOUND_STORAGE': self.storage, '_BOUND_RETIREMENT': self.retirement_module})
        return self.policy

    def verify_candidate(self, descriptor=None):
        with patch.object(I, 'validate_payload'), \
             patch.object(I, 'read_bound', return_value=json.dumps(self.installed).encode()), \
             patch.object(I, 'verifier_module', side_effect=self.module):
            return I.boot_reexecution_verifier(self.payload, self.old,
                                               self.descriptor if descriptor is None else descriptor)

    def test_candidate_only_rebinds_storage_and_policy_on_same_retention_runtime(self):
        runtime = self.verify_candidate()
        self.assertIs(type(runtime), type(self.old))
        self.assertIs(runtime.S, self.storage)
        self.assertIs(runtime.P, self.policy)
        for field in ('config', 'C', 'layout', 'retirement'):
            self.assertIs(getattr(runtime, field), getattr(self.old, field))
        self.assertEqual(runtime.lock_fd, self.old.lock_fd)
        self.assertEqual(runtime.boot_reexecution, self.claim)
        self.assertEqual(self.observations, [Path('/')])

    def test_installer_change_is_optional_but_both_verifier_files_must_change(self):
        files = self.payload['manifest']['files']
        unchanged = {'sha256': '1' * 64, 'bytes': 1}
        files['deploy/ui-retention/install_lifecycle.py'] = unchanged.copy()
        self.assertEqual(self.verify_candidate().boot_reexecution, self.claim)
        for name in ('deploy/audit30/ui-storage.py', 'deploy/audit30/ui-release-policy.py'):
            with self.subTest(name=name), patch.dict(files, {name: unchanged.copy()}), \
                 self.assertRaisesRegex(ValueError, 'unrelated package bytes'):
                self.verify_candidate()

    def test_wrong_descriptor_exact_state_or_companion_change_refuses_before_live_attestation(self):
        with self.assertRaisesRegex(ValueError, 'descriptor differs'):
            self.verify_candidate(dict(self.descriptor, future=True))
        self.state['revision'] += 1
        with self.assertRaisesRegex(ValueError, 'exact sealed predecessor'):
            self.verify_candidate()
        self.state['revision'] -= 1
        companion = 'deploy/ui-retention/retirement_receipt.py'
        self.payload['manifest']['files'][companion]['sha256'] = '3' * 64
        with self.assertRaisesRegex(ValueError, 'unrelated package bytes'):
            self.verify_candidate()
        self.assertEqual(self.observations, [])

    def test_inventory_requires_matching_attestation_after_normal_completion_review(self):
        request = {'mode': 'completed-cycle', 'configSha256': self.predecessor['configSha256'],
                   'stateSha256': self.predecessor['stateSha256'], 'bootReexecution': self.descriptor,
                   'verificationPayload': self.payload}
        runtime = self.verify_candidate()
        with patch.object(I, 'existing_runtime', return_value=self.old), \
             patch.object(I, 'boot_reexecution_verifier', return_value=runtime) as verifier, \
             patch.object(I, 'completed_review', return_value={'normalStatus': True}) as normal, \
             patch.object(I, 'read_bound', return_value=b'{}'), \
             patch.object(I, 'guard_inventory', return_value={}), \
             patch.object(I, 'evidence_inventory', return_value={}):
            result = I.upgrade_inventory_locked(request, Path('/no-production-surface'))
            verifier.assert_called_once_with(self.payload, self.old, self.descriptor)
            normal.assert_called_once_with(runtime, request)
            self.assertEqual(result['completedReview'], {'normalStatus': True, 'bootReexecution': self.claim})
            for extra in ('bootExecutionCompletion', 'monthlyLogRotation', 'priorStageApprovalSha256'):
                with self.subTest(extra=extra), self.assertRaisesRegex(ValueError, 'one boot re-execution'):
                    I.upgrade_inventory_locked(dict(request, **{extra: True}), Path('/no-production-surface'))
            with patch.object(self.storage, 'verify_boot_reexecution', return_value=dict(self.claim, drift=True)):
                with self.assertRaisesRegex(ValueError, 'changed during inventory'):
                    I.upgrade_inventory_locked(request, Path('/no-production-surface'))

    def test_reexecution_rebinds_before_active_state_and_rechecks_before_activation(self):
        tree = ast.parse((ROOT / 'deploy/ui-retention/install_lifecycle.py').read_text())
        upgrade = next(node for node in tree.body
                       if isinstance(node, ast.FunctionDef) and node.name == 'upgrade_remote')
        nodes = list(ast.walk(upgrade))
        bind = next(node for node in nodes if isinstance(node, ast.If)
                    and ast.unparse(node.test) == "'bootReexecution' in plan['request']")
        stage = next(node for node in nodes if isinstance(node, ast.If) and ast.unparse(node.test) == 'completed_mode'
                     and any(isinstance(item, ast.Assign) and ast.unparse(item.targets[0]) == 'completion_verification'
                             for item in node.body))
        events = []
        runtime = object()
        def existing(*_args):
            events.append(('installed', self.state['revision']))
            return self.old
        def verify(*_args):
            events.append(('verified', self.state['revision']))
            return runtime
        def complete(_payload, _package, old, _review):
            self.assertIs(old, runtime)
            events.append(('staged', self.state['revision']))
        namespace = {'payload': self.payload, 'plan': {'request': {'configSha256': self.old.config_sha,
                     'bootReexecution': self.descriptor}}, 'prefix': Path('/'), 'existing_runtime': existing,
                     'boot_reexecution_verifier': verify, 'boot_completion_runtime': None, 'completed_mode': True,
                     'completed_package_review': complete, 'package': Path('/new'), 'review': {}}
        exec(compile(ast.Module(body=[bind], type_ignores=[]), '<boot-reexecution-bind>', 'exec'), namespace)
        self.state['revision'] += 1
        exec(compile(ast.Module(body=[stage], type_ignores=[]), '<boot-reexecution-stage>', 'exec'), namespace)
        self.assertEqual(events, [('installed', 395), ('verified', 395), ('installed', 396), ('staged', 396)])
        review = next(node for node in tree.body if isinstance(node, ast.FunctionDef)
                      and node.name == 'completed_package_review')
        check = next(node for node in ast.walk(review) if isinstance(node, ast.If)
                     and ast.unparse(node.test) == "'bootReexecution' in review")
        namespace = {'storage': self.storage, 'runtime': self.old, 'review': {'bootReexecution': self.claim},
                     'encoded': I.encoded, 'require': I.require, 'boot_proofs': {}}
        verify_stage = compile(ast.Module(body=[check], type_ignores=[]), '<boot-reexecution-activation-fence>', 'exec')
        exec(verify_stage, namespace)
        self.assertEqual(namespace['boot_proofs'], {'bootReexecution': self.claim})
        with patch.object(self.storage, 'verify_boot_reexecution', return_value=dict(self.claim, drift=True)):
            with self.assertRaisesRegex(ValueError, 'changed before activation'):
                exec(verify_stage, namespace)


if __name__=='__main__':unittest.main(verbosity=2)
