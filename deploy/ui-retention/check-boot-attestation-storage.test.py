import ast,base64,copy,hashlib,importlib.util,json,sys,types,unittest
from pathlib import Path
from unittest.mock import patch
SOURCE=Path(__file__).resolve().parents[1]/'audit30/ui-storage.py'
spec=importlib.util.spec_from_file_location('boot_storage_draft',SOURCE);S=importlib.util.module_from_spec(spec);spec.loader.exec_module(S)
D=S._boot_completion_native_digest

def fixture():
 p=copy.deepcopy(S.BOOT_EXECUTION_COMPLETION_ATTESTATION);n=p['native'];refs=n['refs']
 names=list(n['sourcePins'])+['synthetic/source-'+str(i)+'.py' for i in range(27)]
 files={k:{'bytes':len(k.encode()),'sha256':hashlib.sha256(k.encode()).hexdigest()} for k in names}
 package={'schema':'pow-ui-retention-package-v1','sourceCommit':n['sourceCommit'],'sourceTree':n['sourceTree'],'files':files}
 n['sourcePins']={k:files[k] for k in n['sourcePins']}
 rows=[dict(path=r['path'],device=r['dev'],exists=True,mode=r['mode'],uid=r['uid'],gid=r['gid']) for r in p['logs']]
 guards={'heldIdentityModel':'pow-ui-held-census-rotating-logs-v2','heldCensus':rows};context={'guards':guards}
 config={'package':{'path':str(Path(refs['package']['path']).parent),'sha256':'pending'},'sourceCommit':n['sourceCommit'],'sourceTree':n['sourceTree']}
 payload={'manifest':package,'config':config,'configSha256':'pending','files':{k:dict(v,base64=base64.b64encode(k.encode()).decode()) for k,v in files.items()}}
 plan={'schema':'pow-ui-retention-upgrade-plan-v1','request':{'mode':'completed-cycle','monthlyLogRotation':{}},'payload':payload,'before':{'completedReview':{'context':copy.deepcopy(context),'preSwitchGuards':copy.deepcopy(guards)}}}
 template={'revision':349,'status':'complete','pending':None,'activePhase':None,'lastUpgrade':{'intentSha256':None},'completedContext':copy.deepcopy(context)}
 intent={'schema':'pow-ui-retention-upgrade-intent-v1','disposition':'completed-cycle-preserved','freshPreparationRequired':False,'plan':plan,'stateTemplate':template}
 done={'schema':'pow-ui-retention-upgrade-completed-v1','stateRevision':349,'ok':True,'retentionComplete':True,'publicationHealthy':True,'freshPreparationRequired':False,'preservedCompletedCycleId':n['cycle'],'completionVerification':{'fullCompletionVerified':True,'monthlyLogRotation':{},'context':copy.deepcopy(context)}}
 verified={'schema':'pow-ui-retention-upgrade-status-verified-v1','ok':True,'preservedCompletedCycleId':n['cycle']}
 worker={'unit':n['unit'],'invocationId':n['invocationId'],'mainPid':n['mainPid'],'workerSha256':n['workerSha256'],'sourceCommit':n['sourceCommit'],'sourceTree':n['sourceTree'],'ok':True,'nativeNormalStatusCompleted':True,'configurationAndStateUpgraded':True,'ownedCommandChildrenRemaining':0}
 terminal={'Id':n['unit'],'InvocationID':n['invocationId'],'ExecMainPID':str(n['mainPid']),'MainPID':'0','ExecMainCode':'1','ExecMainStatus':'0','Result':'success'}
 capture={'schema':'amo-ui-native-monthly-upgrade-executed-v1','host':'77.42.91.106','nativePlan':{},'worker':worker,'capture':{'owner':{'unit':n['unit'],'invocationId':n['invocationId'],'mainPid':n['mainPid']},'terminalShow':'\n'.join(k+'='+v for k,v in terminal.items()),'transportReturnCode':0,'stderrBytes':0,'stop':{'returnCode':0},'cgroupAfterStop':{'kind':'absent'}}}
 for k in ('publicationAuthority','amoCutoverAuthority','retirementAuthority'):worker[k]=capture[k]=False
 docs=dict(package=package,intent=intent,completed=done,verified=verified,capture=capture)
 rebind(p,docs);return p,docs

def rebind(p,d):
 n=p['native'];refs=n['refs'];plan=d['intent']['plan'];payload=plan['payload'];config=payload['config'];template=d['intent']['stateTemplate']
 refs['package']['sha256']=D(d['package']);config['package']['sha256']=refs['package']['sha256']
 n['configSha256']=payload['configSha256']=D(config);n['planSha256']=D(plan)
 d['intent']['stateTemplateSha256']=D(template);refs['intent']['sha256']=D(d['intent'])
 n['stateSha256']=D(dict(template,lastUpgrade=dict(template['lastUpgrade'],intentSha256=refs['intent']['sha256'])))
 cr={'path':'/etc/proofofwork-retention/ui-lifecycle.json','sha256':n['configSha256']};sr={'path':'/var/lib/proofofwork-ui-retention/state.json','sha256':n['stateSha256']}
 ref=lambda k:{x:refs[k][x] for x in ('path','sha256')}
 d['completed'].update(intent=ref('intent'),config=cr,state=sr)
 refs['completed']['sha256']=D(d['completed']);n['contextSha256']=D(d['completed']['completionVerification']['context'])
 d['verified'].update(config=cr,state=sr,upgradeReceipt=ref('completed'),contextSha256=n['contextSha256']);refs['verified']['sha256']=D(d['verified'])
 d['capture']['nativePlan']['sha256']=n['planSha256'];d['capture']['worker']['nativeRecords']=dict(config=cr,state=sr,**{k:ref(k) for k in ('intent','completed','verified')});refs['capture']['sha256']=D(d['capture'])
 for k,v in d.items():refs[k]['bytes']=len(S.encoded(v)+b'\n')

def snapshot():
 p=S.BOOT_EXECUTION_COMPLETION_ATTESTATION;e=p['execution']
 pre='{ path=/usr/bin/savelog ; argv[]=/usr/bin/savelog -m640 -q -p -n -c 5 /var/log/dmesg ; ignore_errors=yes ; start_time=[n/a] ; stop_time=[n/a] ; pid=0 ; code=(null) ; status=0/0 }'
 return {'boot':e['bootId']+'\n','settings':dict(LoadState='loaded',FragmentPath='/usr/lib/systemd/system/dmesg.service',DropInPaths='',NeedDaemonReload='no',Result='success',ExecMainStatus='0',ExecStartPre=pre,InvocationID=e['invocationId'],ExecMainStartTimestampMonotonic=e['mainStartMonotonic']),'interval':[e['startedUs']*1000,e['endedUs']*1000],'logs':copy.deepcopy(p['logs']),'controls':dict(S.BOOT_LOG_PINS)}

class Documents(unittest.TestCase):
 def test_valid_synthetic_native_chain(self):p,d=fixture();S._validate_boot_completion_documents(p,d)
 def check_refusal(self,mutate,pattern=None):
  p,d=fixture();mutate(p,d);rebind(p,d)
  with self.assertRaisesRegex((ValueError,KeyError),pattern or '.'):S._validate_boot_completion_documents(p,d)
 def test_does_not_reconstruct_raw_pre(self):self.check_refusal(lambda p,d:p.update(rawExecStartPreRecovered=True),'attestation type')
 def test_wrong_basis(self):self.check_refusal(lambda p,d:p.update(basis='raw-observation'),'attestation type')
 def test_missing_extra_or_duplicate_held_boot_path(self):
  for change in (lambda rows:rows.pop(),lambda rows:rows.append(dict(rows[0])),lambda rows:rows[0].update(path='/var/log/other')):
   self.check_refusal(lambda p,d:change(d['completed']['completionVerification']['context']['guards']['heldCensus']),'four strict')
 def test_every_scope_must_include_four(self):
  for get in (lambda d:d['intent']['plan']['before']['completedReview']['context']['guards'],lambda d:d['intent']['plan']['before']['completedReview']['preSwitchGuards'],lambda d:d['intent']['stateTemplate']['completedContext']['guards']):
   self.check_refusal(lambda p,d:get(d)['heldCensus'].pop(),'four strict')
 def test_model_changed(self):self.check_refusal(lambda p,d:d['completed']['completionVerification']['context']['guards'].update(heldIdentityModel='v1'),'four strict')
 def test_not_full_native_completion(self):
  for k in ('ok','retentionComplete','publicationHealthy'):
   self.check_refusal(lambda p,d:d['completed'].update({k:False}),'receipt')
  self.check_refusal(lambda p,d:d['completed']['completionVerification'].update(fullCompletionVerified=False),'full status')
 def test_exact30_frozen_sources(self):
  self.check_refusal(lambda p,d:d['package']['files'].pop('synthetic/source-0.py'),'frozen source')
  self.check_refusal(lambda p,d:d['package']['files']['deploy/audit30/ui-storage.py'].update(sha256='0'*64),'transported source')
  self.check_refusal(lambda p,d:d['intent']['plan']['payload']['files']['synthetic/source-0.py'].update(base64='AA=='),'transported source')
 def test_state_and_mode(self):
  self.check_refusal(lambda p,d:d['intent']['stateTemplate'].update(revision=350),'state template')
  self.check_refusal(lambda p,d:d['intent']['plan']['request'].update(mode='new-cycle'),'native plan')
 def test_failed_or_partial_worker(self):
  for k,v in [('ok',False),('nativeNormalStatusCompleted',False),('configurationAndStateUpgraded',False),('ownedCommandChildrenRemaining',1),('workerSha256','0'*64)]:
   self.check_refusal(lambda p,d:d['capture']['worker'].update({k:v}),'worker did not finish')
 def test_native_terminal_and_closure(self):
  for old,new in [('ExecMainStatus=0','ExecMainStatus=78'),('ExecMainCode=1','ExecMainCode=2'),('MainPID=0','MainPID=99'),('Result=success','Result=exit-code')]:
   self.check_refusal(lambda p,d:d['capture']['capture'].update(terminalShow=d['capture']['capture']['terminalShow'].replace(old,new)),'native terminal')
  self.check_refusal(lambda p,d:d['capture']['capture']['cgroupAfterStop'].update(kind='present'),'native terminal')
  self.check_refusal(lambda p,d:d['capture']['capture']['owner'].update(invocationId='0'*32),'native terminal')
 def test_journal_boot_time_and_authority(self):
  for k,v in [('_BOOT_ID','0'*32),('_PID','2'),('INVOCATION_ID','0'*32),('__REALTIME_TIMESTAMP','1'),('__MONOTONIC_TIMESTAMP','1')]:
   self.check_refusal(lambda p,d:p['native']['journal'][0].update({k:v}),'same boot')
 def test_scope_cannot_expand(self):self.check_refusal(lambda p,d:d['capture'].update(retirementAuthority=True),'scope')
 def test_successor_live_state_not_read(self):
  p,d=fixture();reads=[];sources=d['intent']['plan']['payload']['files'];refmap={v['path']:k for k,v in p['native']['refs'].items()};root=Path(p['native']['refs']['package']['path']).parent
  def read(path,*args):
   path=str(path);reads.append(path)
   if path in refmap:raw=S.encoded(d[refmap[path]])+b'\n'
   else:raw=base64.b64decode(sources[str(Path(path).relative_to(root))]['base64'])
   return hashlib.sha256(raw).hexdigest(),raw
  desc={'schema':p['schema'],'attestationSha256':S.digest(p)}
  with patch.object(S,'BOOT_EXECUTION_COMPLETION_ATTESTATION',p),patch.object(S,'BOOT_EXECUTION_COMPLETION_DESCRIPTOR',desc),patch.object(S,'hash_read',side_effect=read),patch.object(S.os.path,'lexists',return_value=False):
   claim=S._boot_completion_documents()
  self.assertEqual(len(reads),35);self.assertNotIn('/etc/proofofwork-retention/ui-lifecycle.json',reads);self.assertNotIn('/var/lib/proofofwork-ui-retention/state.json',reads)
  self.assertIs(claim['rawExecStartPreRecovered'],False)
 def test_failure_marker_refuses(self):
  p,d=fixture();root=Path(p['native']['refs']['package']['path']).parent;by={r['path']:S.encoded(d[k])+b'\n' for k,r in p['native']['refs'].items()}
  by.update({str(root/k):base64.b64decode(v['base64']) for k,v in d['intent']['plan']['payload']['files'].items()})
  with patch.object(S,'BOOT_EXECUTION_COMPLETION_ATTESTATION',p),patch.object(S,'BOOT_EXECUTION_COMPLETION_DESCRIPTOR',{'attestationSha256':S.digest(p)}),patch.object(S,'hash_read',side_effect=lambda path,*a:(hashlib.sha256(by[str(path)]).hexdigest(),by[str(path)])),patch.object(S.os.path,'lexists',return_value=True):
   with self.assertRaisesRegex(ValueError,'failure record'):S._boot_completion_documents()

class Execution(unittest.TestCase):
 def test_exact_snapshot(self):S._validate_boot_completion_execution(Path('/'),snapshot())
 def test_every_unit_field_and_boot_interval(self):
  for k in snapshot()['settings']:
   x=snapshot();x['settings'][k]+='x'
   with self.subTest(k=k),self.assertRaises(ValueError):S._validate_boot_completion_execution(Path('/'),x)
  for change in (lambda x:x.update(boot='other'),lambda x:x['interval'].__setitem__(0,1),lambda x:x['interval'].__setitem__(1,1)):
   x=snapshot();change(x)
   with self.assertRaises(ValueError):S._validate_boot_completion_execution(Path('/'),x)
 def test_every_log_metadata_field(self):
  for k in snapshot()['logs'][0]:
   x=snapshot();v=x['logs'][0][k];x['logs'][0][k]=v+'x' if isinstance(v,str) else ([['user.test','00']] if isinstance(v,list) else v+1)
   with self.subTest(k=k),self.assertRaises(ValueError):S._validate_boot_completion_execution(Path('/'),x)
 def test_control_and_prefix(self):
  x=snapshot();x['controls'][next(iter(x['controls']))]='0'*64
  with self.assertRaises(ValueError):S._validate_boot_completion_execution(Path('/'),x)
  with self.assertRaises(ValueError):S._validate_boot_completion_execution(Path('/other'),snapshot())
 def test_current_identity_closes_after_native_evidence(self):
  before=snapshot();after=copy.deepcopy(before);after['settings']['InvocationID']='0'*32;events=[]
  def observe():events.append('observe');return before if len(events)==1 else after
  with patch.object(S,'_boot_completion_execution_snapshot',side_effect=observe),patch.object(S,'_boot_completion_documents',side_effect=lambda:(events.append('native') or {})):
   with self.assertRaises(ValueError):S._verify_completed_boot_log(Path('/'),before['settings'],before['settings']['ExecStartPre'],*before['interval'])
  self.assertEqual(events,['observe','native','observe'])
 def test_success_closes_unchanged_execution(self):
  x=snapshot();want=S.boot_execution_completion_claim()
  with patch.object(S,'_boot_completion_execution_snapshot',return_value=x) as snap,patch.object(S,'_boot_completion_documents',return_value=want) as docs:
   self.assertEqual(S._verify_completed_boot_log(Path('/'),x['settings'],x['settings']['ExecStartPre'],*x['interval']),want)
  self.assertEqual(snap.call_count,2);docs.assert_called_once()
 def test_public_api_rejects_changed_postcheck_interval(self):
  x=snapshot()
  with patch.object(S,'verify_boot_log_unit',return_value=(x['interval'][0],x['interval'][1]+1000)),patch.object(S,'_boot_completion_execution_snapshot',return_value=x):
   with self.assertRaisesRegex(ValueError,'interval changed'):S.verify_boot_execution_completion()
 def test_original_historical_raw_observation_branch_still_runs(self):
  pin=copy.deepcopy(S.HISTORICAL_BOOT_LOG);boot=pin['boot']+'\n';cleared=snapshot()['settings']['ExecStartPre']
  now='ExecStartPre='+cleared+'\nOther=unchanged\n';identities='four original inode/ctime/mtime rows\n'
  original=now.replace('ExecStartPre='+cleared+'\n','ExecStartPre='+pin['recordedPre']+'\n')+identities+boot
  pin['captureSha256']=hashlib.sha256(original.encode()).hexdigest()
  settings={'ExecMainStartTimestampMonotonic':pin['mainStartMonotonic'],'InvocationID':'a'*32}
  with patch.object(S,'HISTORICAL_BOOT_LOG',pin),patch.object(S.Path,'read_text',return_value=boot),patch.object(S.subprocess,'check_output',side_effect=[now,identities,'']),patch.object(S,'verify_expired_boot_journal') as expired,patch.object(S,'_verify_completed_boot_log',side_effect=AssertionError('new branch must remain unused')):
   S.verify_historical_boot_log(Path('/'),settings,cleared,pin['startedUs']*1000,pin['endedUs']*1000)
  expired.assert_called_once_with('a'*32)

if __name__=='__main__':unittest.main()
