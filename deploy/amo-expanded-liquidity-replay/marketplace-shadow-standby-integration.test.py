"""Exercise the local protected-standby control flow, not production authority."""
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch
import importlib.util
import json
import stat
import unittest

spec=importlib.util.spec_from_file_location('shadow',Path(__file__).with_name('marketplace-shadow.py'))
s=importlib.util.module_from_spec(spec)
spec.loader.exec_module(s)
R='aaaaaaaaaaaa-20261124T130000Z'
RUN='aaaaaaaaaaaa_0123456789abcdef'
PLAN={'model':'amo-physical-standby-route-v1','release':R,'run':RUN,'commit':'a'*40,'tree':'b'*40,
      'probeRole':'local_reader','port':15431,'systemId':'999','timeline':3,
      **{k:'c'*64 for k in s.PINS if k!='databaseRolePolicySha256'}}
CP={'height':977240,'hash':'d'*64,'snapshot':'e'*24}
OPEN={**PLAN,'model':'amo-physical-standby-opening-v1','planSha256':'a'*64,'timeNs':100,
      'stage':'/opt/proofofwork-api-stage-'+R,'unit':'proofofwork-amo-marketplace-shadow-'+R+'.service',
      'invocation':'b'*32,'endpoint':s.BASE,'pid':222,'socketInode':321,'standbySocketInode':444,
      'primaryQueryRouteAbsent':True,'primaryCredentialAbsent':True,
      'promotionUnavailable':True,'candidatePrivilegesConfined':True,
      'primaryCheckpointLsn':'1/0','checkpoint':CP}
ROW={'database':'proof_indexer','effectiveRole':'local_reader','sessionRole':'local_reader',
     'unixSocket':True,'recovery':True,'paused':False,'transactionReadOnly':True,'systemId':'999',
     'receivedTimeline':3,'receiverStatus':'streaming','replayLsn':'1/1'}

class Integration(unittest.TestCase):
    def test_sql_dispatch_is_confined_and_refuses_primary(self):
        def inode(path):
            if path==s.STANDBY_NO_PASSFILE:
                raise FileNotFoundError
            sock=path.name.startswith('.s.PGSQL.')
            service_dir=path.name=='proofofwork-amo-standby-'+RUN.replace('_','-')
            return SimpleNamespace(st_mode=stat.S_IFSOCK|0o770 if sock else stat.S_IFDIR|(0o750 if service_dir else 0o755),
                st_uid=901 if sock or service_dir else 0,st_ino=444,st_dev=1,st_ctime_ns=23)
        with patch.object(Path,'resolve',lambda path,strict: path), patch.object(Path,'lstat',inode),             patch.object(s.pwd,'getpwnam',return_value=SimpleNamespace(pw_uid=901)),             patch.object(s.subprocess,'run') as run:
            run.return_value=SimpleNamespace(stdout=json.dumps(ROW).encode(),stderr=b'')
            self.assertEqual(s.physical_standby_route(PLAN,OPEN),ROW)
            cmd=run.call_args.args[0]
            connection=cmd[cmd.index('-d')+1]
            self.assertIn('host=/run/proofofwork-amo-standby-'+RUN.replace('_','-')+' port=15431 user=local_reader dbname=proof_indexer ',connection)
            self.assertIn('passfile='+str(s.STANDBY_NO_PASSFILE),connection)
            self.assertIn('default_transaction_read_only=on',connection)
            self.assertEqual(run.call_args.kwargs['env']['PGPASSFILE'],str(s.STANDBY_NO_PASSFILE))
            self.assertNotIn('PGHOST',run.call_args.kwargs['env'])
            with self.assertRaisesRegex(ValueError,'Invalid standby route'):
                s.physical_standby_route({**PLAN,'port':5432},OPEN)
            with self.assertRaisesRegex(ValueError,'Invalid standby route'):
                s.physical_standby_route(PLAN,{**OPEN,'run':'aaaaaaaaaaaa_0000000000000000'})
            run.return_value.stdout=json.dumps({**ROW,'recovery':False}).encode()
            with self.assertRaisesRegex(ValueError,'identity or recovery'):
                s.physical_standby_route(PLAN,OPEN)

    def test_appearing_passfile_refuses_explicit_connection(self):
        with patch.object(Path,'lstat',return_value=object()):
            with self.assertRaisesRegex(ValueError,'unexpectedly exists'):
                s.standby_psql_connection('/run/postgresql',5432,'postgres','postgres')

    def test_full_run_and_protected_close_remain_provisional(self):
        with patch.object(s.time,'time_ns',return_value=105),             patch.object(s,'physical_standby_route',return_value=ROW) as route,             patch.object(s,'checker_binding'), patch.object(s,'private_listener_binding') as role,             patch.object(s,'observe_checkpoint',return_value=CP),             patch.object(s,'run_native',return_value={'exit':0,'successMarker':True}) as native:
            observed=s.physical_standby_sample(PLAN,OPEN,'a'*64,'b'*64)
            native.assert_called_once_with()
            self.assertEqual(route.call_count,2)
            self.assertEqual(role.call_count,2)
            self.assertIs(observed['publicationEligible'],False)
            closed={**OPEN,'model':'amo-physical-standby-closing-v1','openingSha256':'b'*64,
                'observationSha256':'c'*64,'recoveryContinuityVerified':True,'openingCanonicalHash':CP['hash'],
                'timeNs':105}
            args=(OPEN,observed,closed,'a'*64,'b'*64,'c'*64)
            self.assertIs(s.verify_physical_standby_close(*args)['publicationEligible'],False)
            for key,replacement in [('invocation','e'*32),('primaryCredentialAbsent',False),
                    ('openingCanonicalHash','f'*64),('observationSha256','d'*64)]:
                with self.assertRaisesRegex(ValueError,'closing evidence'):
                    s.verify_physical_standby_close(OPEN,observed,{**closed,key:replacement},*args[-3:])

if __name__=='__main__':
    unittest.main()
