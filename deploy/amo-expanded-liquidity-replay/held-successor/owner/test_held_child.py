"""Pure adversarial checks for the separate held calibration authority type."""
import copy
import os
from pathlib import Path
import runpy
import unittest
m = runpy.run_path(str(Path(__file__).with_name('held_child.py')))
H = 'a'*64
I = 'b'*32
CONFIG = {'nativeRoot':'/var/lib/proofofwork/amo-standby/native-replay-aaaaaaaa-20261201',
          'releaseId':'aaaaaaaaaaaa-20261201T080000Z', 'sourceManifestSha256':H,
          'ownerUnit':'proofofwork-amo-held-rehearsal-aaaaaaaa.service'}
CONFIG['ownerEntry'] = CONFIG['nativeRoot']+'/private-current-owner-v1/owner_entry.py'

def fixture():
    return {'format':m['FORMAT'], 'config':copy.deepcopy(CONFIG),
            'owner':{'attempt':'amo-250k-fixture', 'supervisorInvocationId':I, 'supervisorPid':'100',
                     'supervisorStartTicks':'200', 'supervisorSha256':H, 'bootId':'c'*32},
            'authorizationSha256':H, 'holdSha256':H, 'holdIdentity':[64512, 42, 1, 8, 0o100600, 0, 0],
            'tip':{'height':978300, 'hash':H}, 'qualificationSha256':H, 'qualifierInvocationId':'d'*32,
            'phaseSha256':H, 'phaseEndMonotonicNs':'3000000000000', 'restorationByMs':11000000,
            'issuedAtMs':1000, 'issuedAtMonotonicNs':'1000000000', 'endMonotonicNs':'901000000000',
            'child':{'kind':'cold', 'unit':'proofofwork-amo-current-cold-fixture.service',
                     'entry':CONFIG['nativeRoot']+'/private-current-cold-v1/held_entry.py',
                     'entrySha256':H, 'planSha256':H, 'workSeconds':840, 'stopSeconds':60},
            'preparation':{'replay':{'invocationId':I, 'planSha256':H, 'resultSha256':H, 'qualificationSha256':H},
                           'coldLineage':{'requestSha256':H, 'selectionSha256':H}, 'sourceInventories':{'cold':H}},
            'measuredWhileHeld':True, 'publicationAuthority':False}

class HeldChildTests(unittest.TestCase):
    def check(self, value):
        return m['validate'](value, CONFIG, 'cold', H)

    def test_distinct_scope_and_full_stop_reserve(self):
        self.assertIs(self.check(v := fixture()), v)
        for key, value in [('publicationAuthority', True), ('measuredWhileHeld', False),
                           ('format', 'pow-amo-private-cold-v1'), ('endMonotonicNs', '900000000000'),
                           ('phaseEndMonotonicNs', '900000000000'), ('qualificationSha256', 'bad'),
                           ('qualifierInvocationId', I), ('issuedAtMs', True)]:
            with self.subTest(key=key):
                v=fixture(); v[key]=value
                with self.assertRaises(ValueError): self.check(v)

    def test_rejects_foreign_child_or_resource_expansion(self):
        for key, value in [('kind','hot'), ('unit',CONFIG['ownerUnit']), ('entry','/tmp/held_entry.py'),
                           ('entry',CONFIG['nativeRoot']+'/../held_entry.py'), ('planSha256','b'*64),
                           ('workSeconds',841), ('stopSeconds',59), ('workSeconds',True)]:
            with self.subTest(key=key):
                v=fixture(); v['child'][key]=value
                with self.assertRaises(ValueError): self.check(v)

    def test_original_evidence_references_cannot_be_omitted_or_relabelled(self):
        for field in ('replay', 'coldLineage', 'sourceInventories'):
            v=fixture(); del v['preparation'][field]
            with self.assertRaises(ValueError): self.check(v)
        v=fixture(); v['preparation']['replay']['publicationAuthority']=True
        with self.assertRaises(ValueError): self.check(v)
        v=fixture(); v['owner']['supervisorPid']='0'
        with self.assertRaises(ValueError): self.check(v)
        v=fixture(); v['tip']['height']=979278
        with self.assertRaises(ValueError): self.check(v)

    def test_kernel_lock_requires_original_pid_and_exact_inode(self):
        identity=[os.makedev(253,2),42,0,0,0,0,0]
        line='1: FLOCK  ADVISORY  WRITE 100 fd:02:42 0 EOF\n'
        m['flock_owner'](line,identity,'100','WRITE')
        for changed in (line.replace('100','101'), line.replace(':42',':43'), line.replace('WRITE','READ'),
                        line.replace('FLOCK','POSIX'), line+line):
            with self.assertRaises(ValueError): m['flock_owner'](changed,identity,'100','WRITE')
        shared=line.replace('WRITE','READ')
        m['flock_owner'](shared+shared.replace('100','101'),identity,'100','READ')
        with self.assertRaises(ValueError): m['flock_owner'](shared+line.replace('100','101'),identity,'100','READ')

    def test_duplicate_keys_and_authority_fields_refuse(self):
        with self.assertRaises(ValueError): m['pairs']([('pin',1),('pin',2)])
        v=fixture(); v['extraAuthority']=True
        with self.assertRaises(ValueError): self.check(v)

if __name__=='__main__': unittest.main()
