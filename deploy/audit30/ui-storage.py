#!/usr/bin/python3 -I
"""Audit30 exact UI retirement and byte-preserving source relocation.

Default operations only return plans/proofs. Apply requires an exact plan hash
and the separately recorded user scope approval hash. Never changes holds,
prune masks, thresholds, protocol data, source bytes or historical evidence.
"""
import argparse
import base64
import collections
import contextlib
import ctypes
import datetime
import errno
import fcntl
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import signal
import stat
import struct
import subprocess
import sys
import tarfile
import time
import weakref

SURFACES = 'activity boost browser computer desktop dns growth id inception infinity landing marketplace nft token wallet work'.split()
V3_SURFACES = frozenset('activity boost browser code computer desktop dns growth id inception infinity jobs landing marketplace nft publish search token wallet work'.split())
PRE_JOBS_SURFACES = V3_SURFACES - {'jobs'}
V3_SURFACE_FAMILIES = {V3_SURFACES, PRE_JOBS_SURFACES, PRE_JOBS_SURFACES - {'code'}, PRE_JOBS_SURFACES - {'code', 'search'},
                       PRE_JOBS_SURFACES - {'code', 'search', 'publish'}, PRE_JOBS_SURFACES - {'code', 'search', 'publish', 'dns'},
                       PRE_JOBS_SURFACES - {'code', 'search', 'publish', 'dns', 'boost'}}
V4_SURFACES = V3_SURFACES | {'pages'}
V5_SURFACES = V4_SURFACES | {'permission'}
V6_SURFACES = V5_SURFACES | {'pay'}
ROOT_IDS = '04927c291bf4-20261001T150448Z 527e4cbaa66f-20261001T062733Z 53b5b428e864-20261001T201028Z 835e30258d23-20261002T052338Z d2636f6fb3c5-20261002T023421Z d4d888757a1c-20261002T013828Z dbfa88b95819-20261001T134456Z df4d56da93ce-20261002T042258Z ed838d5c8691-20261001T210406Z f81ae55bf4b0-20261002T031600Z'.split()
ARCHIVE_IDS = '04927c291bf4-20261001T150448Z 527e4cbaa66f-20261001T062733Z 53b5b428e864-20261001T201028Z 9d46289661d5-20261001T023414Z d2636f6fb3c5-20261002T023421Z d4d888757a1c-20261002T013828Z dbfa88b95819-20261001T134456Z df4d56da93ce-20261002T042258Z ed838d5c8691-20261001T210406Z f81ae55bf4b0-20261002T031600Z'.split()
SOURCE_IDS = 'ed838d5c8691-20261001T210406Z d2636f6fb3c5-20261002T023421Z f81ae55bf4b0-20261002T031600Z'.split()
HELD_SHA = 'c3bd35740d7fcc135839274c8228e38f7a45c23e33567743e0d77151b32451d9'
HOLD_SHA = 'e9aca6e22b1dc36b714ed663051f8bc20d9479efa4173474e0b6b771958ca6a4'
APPROVAL_SHA = 'd99a40236b49b1735c794fb853c4f7f4f0724da8e3f83fab75c7464e0e8ee373'
REPAIR_APPROVAL_SHA = 'df166edb2d9817dd4f8af24819880b6bf08b396b6aa483adaa141415fc709379'
REPAIR_PROPOSAL_SHA = '051e67cbf011b43f7521c978776eb8c3acf13cb3316c091776c0af381becdb4c'
SCOPE_SHA = 'f0027078971b7521fb2411e15bd8931b110a0f1815ea7e04bdaed3b5d4bdfdd0'
RELEASE_ID = re.compile(r'[0-9a-f]{12}-[0-9]{8}T[0-9]{6}Z\Z')
SHA = re.compile(r'[0-9a-f]{64}\Z')
MAX_JSON = 64 * 1024**2
# This is one reviewed continuation of the exact Audit30 run, never a generic
# dynamic-log exception or an automatic recovery from absent paths.
RECONCILIATION_PINS = dict(reviewManifest='3d09b077148cf471c1b9581e091a676ad7d4b25e799ba50b11561247b7f1f04b',originalPlan='17fd46d15d836d485e96fe0e25abf9bae0505cfee4d64728a895fd50b0e7e8b7',originalIntent='e2a6afa6f7da36ce4e9c5c7797409e5911d99bdcd5f448a2843e513d3a892df2',failedReceipt='4575ad6fee8475822c4db7db31da7843b26abd1053f052027ec4dc4cfcdf12a9',originalController='038a2315c4ba5d10e27335a69c400f6c09ec3c2b50b0f64fefb1f5f09d6a06c2',rotationEvidence='0550a89409c6176febf514278ee0ae70710e0b4b5788d2962e077dfe799b3bb9')
ROTATION_CONFIG_PINS={'/etc/logrotate.d/rsyslog':'b33b9a6126dfec23ec966cb43d18fbd90d053acc683f67d3c76aa49c0b1afc3b','/etc/logrotate.d/ufw':'03dedaa1de48c9b708363ef4ac2ebeb35b20e47ce1f8a5d650f1335a5f37a5d1'}
LEGACY_ROTATING_LOG_GUARD_MODEL='pow-ui-held-census-rotating-logs-v1'
ROTATING_LOG_GUARD_MODEL='pow-ui-held-census-rotating-logs-v2'
BOOT_LOG_PINS = {
    '/usr/lib/systemd/system/dmesg.service': '9a9364d95eef682c52aa385851924ef5695625d7e93c7ee97f377e62e8133673',
    '/usr/bin/savelog': '6a0f55fea1a81f1930c86f534fb5570785b2f12f3da49709e76c3148a89e0197',
}
BOOT_LOG_GID = 4  # Ubuntu's adm group.
# Contemporaneous strict-host-key SSH observation of this one UI boot. The
# capture hash is the original stdout, including the successful pre-command,
# four inode/ctime/mtime records and boot ID. The separate digest is the two
# complete PID 1 journal records in chronological order, encoded() plus LF.
HISTORICAL_BOOT_LOG = {
    'boot': '59af04dd-cdb3-47ed-9a82-988bd86ffc48',
    'startedUs': 1793720369673372, 'endedUs': 1793720373071480,
    'mainStartMonotonic': '15419109',
    'captureSha256': '0209d13946b5cacefd87da232d0a70cb1ebe65d4b7eb23ec0767e7e4063108d4',
    'journalSha256': '9002ac13618f3155bb21cf62e4726e8cece5bbe8743525473354072a753c1fcc',
    'recordedPre': ('{ path=/usr/bin/savelog ; argv[]=/usr/bin/savelog -m640 -q -p -n -c 5 /var/log/dmesg ; '
                    'ignore_errors=yes ; start_time=[Tue 2026-11-03 15:39:29 UTC] ; '
                    'stop_time=[Tue 2026-11-03 15:39:32 UTC] ; pid=831 ; code=exited ; status=0 }'),
}
# Approved 2026-11-10 evidence migration: this sealed completion was verified
# while the original journal still existed. It is an attestation, not a copy
# or reconstruction of the expired records. All live capture guards still run.
EXPIRED_BOOT_JOURNAL = {
    'boot': '59af04dd-cdb3-47ed-9a82-988bd86ffc48',
    'invocation': 'a5e161a4c6ad4449856e7c083059e569',
    'captureSha256': '0209d13946b5cacefd87da232d0a70cb1ebe65d4b7eb23ec0767e7e4063108d4',
    'journalSha256': '9002ac13618f3155bb21cf62e4726e8cece5bbe8743525473354072a753c1fcc',
    'config': '6db5fcb205939aaf026441fec4e42466bc6a979d676c6440fd2ed163493f4949',
    'state': 'db5a3e1c063fdde3d46a57c8408fb8327c1b7459787347191db519f7304f8a6a',
    'context': 'd913fdbff5322fe0b9815d50faec409d5ba073151008db74b35bd76838dbb288',
    'cycle': 'release-d4eeffaf28f1-20261109T160000Z',
    'base': '/var/backups/proofofwork-ui/cleanup-evidence/ui-lifecycle-complete-d4eeffaf28f1-20261109T160000Z',
    'intent': 'a5afe34eb440316fb43e6402075c8b3d34a299b4a1744ea755bd339e4048d966',
    'receipt': 'f5884d764525b82ba38d3d436e26332640bb1b2c37341684560a13c5ed9538c9',
}

# This attests source-bound completed checks indirectly; no discarded raw
# pre-command field is reconstructed. Historical native records stay immutable.
BOOT_EXECUTION_COMPLETION_ATTESTATION = {'basis': 'indirect-source-bound-native-completion', 'execution': {'bootId': '59af04dd-cdb3-47ed-9a82-988bd86ffc48', 'endedUs': 1796106597894256, 'invocationId': '4f9dd61f414b462ca065cc9dc1cf7ef9', 'mainStartMonotonic': '2386238981163', 'startedUs': 1796106591485644, 'unit': 'dmesg.service'}, 'logs': [{'ctimeNs': 1796106597892148871, 'dev': 2049, 'gid': 4, 'ino': 130158, 'mode': 33184, 'mtimeNs': 1796106597892148871, 'nlink': 1, 'path': '/var/log/dmesg', 'size': 6840807, 'uid': 0, 'xattrs': []}, {'ctimeNs': 1796106596542165328, 'dev': 2049, 'gid': 4, 'ino': 129900, 'mode': 33184, 'mtimeNs': 1793720373069000000, 'nlink': 1, 'path': '/var/log/dmesg.0', 'size': 61289, 'uid': 0, 'xattrs': []}, {'ctimeNs': 1796106596535165414, 'dev': 2049, 'gid': 4, 'ino': 129806, 'mode': 33184, 'mtimeNs': 1793714903762838865, 'nlink': 1, 'path': '/var/log/dmesg.1.gz', 'size': 17903, 'uid': 0, 'xattrs': []}, {'ctimeNs': 1796106596524165548, 'dev': 2049, 'gid': 4, 'ino': 141743, 'mode': 33184, 'mtimeNs': 1790146096192392537, 'nlink': 1, 'path': '/var/log/dmesg.2.gz', 'size': 688839, 'uid': 0, 'xattrs': []}], 'native': {'configSha256': '3e27170cbe33e633a710a3e2a55e2f42b3b8c9dcefcd570d5061a7e4a3cd746e', 'contextSha256': 'abc86fbb4fa32af95a156ee996a6384d0bdc3e38cd7b1d4c88854a44465f0565', 'cycle': 'release-2084747c3f8c-20261118T181547Z', 'invocationId': '79bff0c2009e4bff81c821c36dfb87d7', 'journal': [{'INVOCATION_ID': '79bff0c2009e4bff81c821c36dfb87d7', 'MESSAGE': 'Starting amo-ui-monthly-upgrade-apply-cdae91b3-20261202.service - AMO native monthly upgrade baaf05795c8e70c1bc6f8243c3080e04c9644178ad0ff93a83619155254efbc4...', 'MESSAGE_ID': '7d4958e842da4a758f6c1cdc7b36dcc5', 'UNIT': 'amo-ui-monthly-upgrade-apply-cdae91b3-20261202.service', '_BOOT_ID': '59af04ddcdb347ed9a82988bd86ffc48', '_PID': '1', '_UID': '0', '__MONOTONIC_TIMESTAMP': '2515488509948', '__REALTIME_TIMESTAMP': '1796235846080163'}, {'INVOCATION_ID': '79bff0c2009e4bff81c821c36dfb87d7', 'JOB_RESULT': 'done', 'MESSAGE': 'Started amo-ui-monthly-upgrade-apply-cdae91b3-20261202.service - AMO native monthly upgrade baaf05795c8e70c1bc6f8243c3080e04c9644178ad0ff93a83619155254efbc4.', 'MESSAGE_ID': '39f53479d3a045ac8e11786248231fbf', 'UNIT': 'amo-ui-monthly-upgrade-apply-cdae91b3-20261202.service', '_BOOT_ID': '59af04ddcdb347ed9a82988bd86ffc48', '_PID': '1', '_UID': '0', '__MONOTONIC_TIMESTAMP': '2515544267693', '__REALTIME_TIMESTAMP': '1796235901837909'}, {'INVOCATION_ID': '79bff0c2009e4bff81c821c36dfb87d7', 'MESSAGE': 'amo-ui-monthly-upgrade-apply-cdae91b3-20261202.service: Deactivated successfully.', 'MESSAGE_ID': '7ad2d189f7e94e70a38c781354912448', 'UNIT': 'amo-ui-monthly-upgrade-apply-cdae91b3-20261202.service', '_BOOT_ID': '59af04ddcdb347ed9a82988bd86ffc48', '_PID': '1', '_UID': '0', '__MONOTONIC_TIMESTAMP': '2519977367962', '__REALTIME_TIMESTAMP': '1796240334938177'}, {'INVOCATION_ID': '79bff0c2009e4bff81c821c36dfb87d7', 'JOB_RESULT': 'done', 'MESSAGE': 'Stopped amo-ui-monthly-upgrade-apply-cdae91b3-20261202.service - AMO native monthly upgrade baaf05795c8e70c1bc6f8243c3080e04c9644178ad0ff93a83619155254efbc4.', 'MESSAGE_ID': '9d1aaa27d60140bd96365438aad20286', 'UNIT': 'amo-ui-monthly-upgrade-apply-cdae91b3-20261202.service', '_BOOT_ID': '59af04ddcdb347ed9a82988bd86ffc48', '_PID': '1', '_UID': '0', '__MONOTONIC_TIMESTAMP': '2519977370524', '__REALTIME_TIMESTAMP': '1796240334940740'}, {'INVOCATION_ID': '79bff0c2009e4bff81c821c36dfb87d7', 'MESSAGE': 'amo-ui-monthly-upgrade-apply-cdae91b3-20261202.service: Consumed 33min 7.960s CPU time, 2.0G memory peak, 0B memory swap peak.', 'MESSAGE_ID': 'ae8f7b866b0347b9af31fe1c80b127c0', 'UNIT': 'amo-ui-monthly-upgrade-apply-cdae91b3-20261202.service', '_BOOT_ID': '59af04ddcdb347ed9a82988bd86ffc48', '_PID': '1', '_UID': '0', '__MONOTONIC_TIMESTAMP': '2519977370752', '__REALTIME_TIMESTAMP': '1796240334940968'}], 'mainPid': 817144, 'planSha256': '41ce19256b3688eee00cc6ec021577e9f183829e70a64f34780c246665c6c46f', 'refs': {'capture': {'bytes': 414436, 'path': '/var/backups/proofofwork-ui/cleanup-evidence/amo-ui-monthly-upgrade-plan-cdae91b3-20261202/data/upgrade-execution-observation.json', 'sha256': '56a31d645f0c3b4bfbb93724598c5565614e491cc4efdcc977259e9aa08e95fc'}, 'completed': {'bytes': 41023, 'path': '/var/backups/proofofwork-ui/cleanup-evidence/ui-lifecycle-upgrade-c037e7509f8829e87ac1bd5e479286aead109fb663ed5818783960575f082815/completed.json', 'sha256': 'b6575ccca52a7a871f9a3407dd14e798e5c4e38c3af89bd0ffb8f4e940365bd4'}, 'intent': {'bytes': 3173067, 'path': '/var/backups/proofofwork-ui/cleanup-evidence/ui-lifecycle-upgrade-c037e7509f8829e87ac1bd5e479286aead109fb663ed5818783960575f082815/intent.json', 'sha256': '1db72270e6f674acc1f181ea9c822d3e33045f59e4ebb3e1e8ab9666c5e73d63'}, 'package': {'bytes': 4277, 'path': '/var/backups/proofofwork-ui/cleanup-evidence/ui-lifecycle-tools-c037e7509f8829e87ac1bd5e479286aead109fb663ed5818783960575f082815/package.json', 'sha256': 'c037e7509f8829e87ac1bd5e479286aead109fb663ed5818783960575f082815'}, 'verified': {'bytes': 749, 'path': '/var/backups/proofofwork-ui/cleanup-evidence/ui-lifecycle-upgrade-c037e7509f8829e87ac1bd5e479286aead109fb663ed5818783960575f082815/verified.json', 'sha256': 'e979a6ae4a99bb74a3d25959a4516dbf93b03afdf9ef5920b3acb402197f3e04'}}, 'sourceCommit': 'cdae91b3fbdf4c32966fa4c5049fac549418166b', 'sourcePins': {'deploy/audit30/ui-storage.py': {'bytes': 118530, 'sha256': 'd21d1af409153790c03fe1b87a653713e4e094d2cd74e3f9dfa51bf163a70737'}, 'deploy/ui-retention/install_lifecycle.py': {'bytes': 113810, 'sha256': '0c3ec651a2bd5e406d07c3f37b0bcc7a069b22bbc5be1902476b0e95af2f7416'}, 'deploy/ui-retention/lifecycle_remote.py': {'bytes': 125397, 'sha256': 'a22c3c60afd4f87547fe19483c9d4370706f35c6e12aea1dae79a3df19d980d2'}}, 'sourceTree': '103e49fd7566efdeeade7179f3a313c28d738a23', 'stateSha256': 'd5ef680b8799ed83ec911e708ef6dd86850191211b22e27857f4a4d01b40504f', 'unit': 'amo-ui-monthly-upgrade-apply-cdae91b3-20261202.service', 'workerSha256': '586345bf06e4b6daba8318382fd5a1e0713747ae7135dde0d7b65eca1da9bbb2'}, 'rawExecStartPreRecovered': False, 'schema': 'pow-ui-boot-execution-completion-attestation-v1'}
BOOT_EXECUTION_COMPLETION_DESCRIPTOR = {'attestationSha256': 'f2db5d1ddbd666e0efc02d5ed67cdbc3a8badf3405732669077e0c69a603d90e', 'schema': 'pow-ui-boot-execution-completion-attestation-v1'}

# The 12 December dmesg execution, checked live by the completed 416c2c1e
# retention cycle before a later systemd reload cleared its pre-command fields.
# Only the newest execution in this boot can match, so this pin replaces the
# 8 December one; that package and its receipts stay sealed on the host.
BOOT_REEXECUTION_PREDECESSOR = {'configSha256': '47be43e0a6473664321b85c7b7d87f688d9b3d8b5ec432237dcd161f2487225d',
 'cycleId': 'release-416c2c1e5d99-20261215T221008Z',
 'packageSha256': 'bd7104a11f87babf4a946c78370180f64feab4dc76d4e4e1cb2fc62d68f16f76',
 'revision': 440,
 'stateSha256': '4ab5f2a550961a6d2a92c747b8db93fe1818013c8c733a77f6ad535f47381f14'}
BOOT_REEXECUTION_EXECUTION = {'bootId': '59af04dd-cdb3-47ed-9a82-988bd86ffc48',
 'endedUs': 1797056791589033,
 'invocationId': 'a3e98c31c6ee43d78fcee4d1a3d6c1a9',
 'mainStartMonotonic': '3336432236138',
 'startedUs': 1797056784504129,
 'unit': 'dmesg.service'}
BOOT_REEXECUTION_LOGS = [{'ctimeNs': 1797056791586717088,
  'dev': 2049,
  'gid': 4,
  'ino': 128455,
  'mode': 33184,
  'mtimeNs': 1797056791586717088,
  'nlink': 1,
  'path': '/var/log/dmesg',
  'size': 6885576,
  'uid': 0,
  'xattrs': []},
 {'ctimeNs': 1797056789796739747,
  'dev': 2049,
  'gid': 4,
  'ino': 130158,
  'mode': 33184,
  'mtimeNs': 1796764377142161945,
  'nlink': 1,
  'path': '/var/log/dmesg.0',
  'size': 7126189,
  'uid': 0,
  'xattrs': []},
 {'ctimeNs': 1797056789790739823,
  'dev': 2049,
  'gid': 4,
  'ino': 128286,
  'mode': 33184,
  'mtimeNs': 1796451528761289948,
  'nlink': 1,
  'path': '/var/log/dmesg.1.gz',
  'size': 697177,
  'uid': 0,
  'xattrs': []},
 {'ctimeNs': 1797056789529743127,
  'dev': 2049,
  'gid': 4,
  'ino': 141740,
  'mode': 33184,
  'mtimeNs': 1796106597892148871,
  'nlink': 1,
  'path': '/var/log/dmesg.2.gz',
  'size': 741007,
  'uid': 0,
  'xattrs': []}]
BOOT_REEXECUTION_NATIVE = {'completion': ('ui-lifecycle-complete-416c2c1e5d99-20261215T221008Z-completed.json',
                6790,
                'fd09a89c8739ae043211e77afc0ba7020430049bb156a91016607345ff64ed2b'),
 'intent': ('ui-lifecycle-complete-416c2c1e5d99-20261215T221008Z-intent.json',
            141923,
            '123fb47b41f86c1a2984ce2eb557f3048d4c89c883c311703f3b123032a2f69d'),
 'upgrade': ('ui-lifecycle-upgrade-bd7104a11f87babf4a946c78370180f64feab4dc76d4e4e1cb2fc62d68f16f76/completed.json',
             45369,
             '5bad8f1023590757d9c523f0e18100451708315b37162f1f70a0043dd12e1a4e'),
 'verified': ('ui-lifecycle-upgrade-bd7104a11f87babf4a946c78370180f64feab4dc76d4e4e1cb2fc62d68f16f76/verified.json',
              749,
              '9c7868c41c3b39ecd0b5696b51fa6b8559be1244df7ea72d30143b2b355a14ad')}
BOOT_REEXECUTION_CONTROLLER = {'files': {'deploy/audit30/ui-storage.py': {'bytes': 158470,
                                            'sha256': '7cfaeb9911ef8cb8cf8099f29c1d1528086230d727bc4a9db4b2516c774d85b6'},
           'deploy/ui-retention/lifecycle_remote.py': {'bytes': 131151,
                                                       'sha256': 'a7865173491b73d2dda0c08e8bba7e89661267cf16c987ff2ffa1f06dabfa85a'}},
 'sourceCommit': '416c2c1e5d9911914815e4af827ecc23a31ef8c7',
 'sourceTree': 'a2f09aa3bc3964ba9da1f2b7a1bfde8b30e3b9c6'}
BOOT_REEXECUTION_JOURNAL = {'count': 3,
 'lastUs': 1797056791589552,
 'sha256': '1db5eea9be4c02a28b6d0e96b00fbd4310adaa96eb16794d368c08cea4d3eab8'}
BOOT_REEXECUTION_TERMINAL_SERVICE = {'invocationId': 'd4c4470ffdaf456c9bd5a8d175b2d6dc',
 'journal': {'count': 4,
             'lastUs': 1797395829112159,
             'sha256': 'e3f953cd152cea5f40ec2704fa1a1deac6af4dc4b83af8880c2350297243c69d'},
 'unit': 'proofofwork-ui-lifecycle-complete-416c2c1e5d99-20261215T221008Z.service'}
BOOT_REEXECUTION_ORDINARY = {'ordinaryPlan': ('ui-lifecycle-release-416c2c1e5d99-20261215T221008Z-ordinary-plan.json',
                  12328276,
                  '11b6528462d377dc77edfd3542f46408984807c5a7a3a863c192c8f14d79524e'),
 'ordinaryReceipt': ('audit30-future-retention-20261216T040453.155043Z-004-completed.json',
                     26632,
                     'f059e7403e3e14007691e6d9ae9ffcfede7f8170f954214a5c3077eb61b286fb')}
BOOT_REEXECUTION_DESCRIPTOR = {'attestationSha256': '7fcd90d1fcc87479ee0cf9df81d6f578ad16aab5924c91095aa9998a99b52d37',
 'schema': 'pow-ui-boot-reexecution-attestation-v2'}

def utc(): return datetime.datetime.now(datetime.timezone.utc).isoformat()
def encoded(value): return json.dumps(value, sort_keys=True, separators=(',', ':')).encode()
def digest(value): return hashlib.sha256(encoded(value)).hexdigest()
def unique_pairs(pairs):
    out = {}
    for k, v in pairs:
        if k in out: raise ValueError('Duplicate JSON key')
        out[k] = v
    return out

def identity(s):
    return (s.st_dev, s.st_ino, s.st_mode, s.st_uid, s.st_gid, s.st_size, s.st_mtime_ns, s.st_ctime_ns, s.st_nlink)

def safe(path, directory=None):
    path = Path(path); s = path.lstat()
    if not path.is_absolute() or path.resolve() != path or s.st_uid != os.geteuid() or s.st_mode & 0o7022:
        raise ValueError('Unsafe canonical path: ' + str(path))
    if directory is True and not stat.S_ISDIR(s.st_mode): raise ValueError('Expected real directory')
    if directory is False and not stat.S_ISREG(s.st_mode): raise ValueError('Expected regular file')
    return s

def hash_read(path, maximum=4*1024**3, retain=False):
    s = safe(path, False)
    if s.st_size > maximum: raise ValueError('Read size bound exceeded')
    fd = os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NOATIME)
    h = hashlib.sha256(); data = []
    try:
        if identity(os.fstat(fd)) != identity(s): raise ValueError('Opened file identity changed')
        count = 0
        while True:
            b = os.read(fd, 1024**2)
            if not b: break
            h.update(b); count += len(b)
            if count > maximum: raise ValueError('Read grew beyond bound')
            if retain: data.append(b)
        if identity(os.fstat(fd)) != identity(s) or identity(Path(path).lstat()) != identity(s):
            raise ValueError('File changed during read')
    finally: os.close(fd)
    return h.hexdigest(), b''.join(data) if retain else None

def read_json(path, expected=None):
    h, raw = hash_read(path, MAX_JSON, True)
    if expected and (not SHA.fullmatch(expected) or h != expected): raise ValueError('JSON receipt hash differs')
    return json.loads(raw, object_pairs_hook=unique_pairs), h

def attributes(path):
    # Include names and every value; do not discard ACLs, capabilities or labels.
    out = []
    for name in sorted(os.listxattr(path, follow_symlinks=False)):
        b = os.getxattr(path, name, follow_symlinks=False)
        if len(b) > 65536: raise ValueError('Attribute value bound exceeded')
        out.append([name, base64.b64encode(b).decode()])
    return out

class SnapshotClock:
    """One Linux clock-step detector for the process doing a locked verification."""
    def __init__(self):
        libc = ctypes.CDLL(None, use_errno=True)
        self.fd = libc.timerfd_create(time.CLOCK_REALTIME, os.O_NONBLOCK | os.O_CLOEXEC)
        if self.fd < 0:
            raise OSError(ctypes.get_errno(), 'Cannot establish snapshot clock fence')
        # Linux amd64 itimerspec: interval and absolute expiration, each a timespec.
        # An armed realtime timer reports ECANCELED even for a backward step that
        # is corrected again before the next observation.
        expiry = (ctypes.c_long * 4)(0, 0, time.time_ns() // 10**9 + 86400, 0)
        if libc.timerfd_settime(self.fd, 1 | 2, ctypes.byref(expiry), None) < 0:
            error = ctypes.get_errno()
            os.close(self.fd)
            raise OSError(error, 'Cannot arm snapshot clock fence')
        self.pid = os.getpid()
        self.invalid = False
        self.close = weakref.finalize(self, os.close, self.fd)

    def check(self):
        if not self.invalid:
            try:
                os.read(self.fd, 8)
            except BlockingIOError:
                return
            except OSError as error:
                if error.errno != errno.ECANCELED:
                    raise
            self.invalid = True
        raise ValueError('Snapshot realtime clock changed or verification timer expired')


_snapshot_clock = None


def snapshot_clock():
    global _snapshot_clock
    if _snapshot_clock is None or _snapshot_clock.pid != os.getpid():
        if _snapshot_clock is not None:
            _snapshot_clock.close()
        _snapshot_clock = SnapshotClock()
    _snapshot_clock.check()
    return _snapshot_clock


def close_ctime_interval(latest, deadline):
    # Linux's local ext4 inode clock can stay on one coarse tick through several
    # writes. A later whole CLOCK_REALTIME_COARSE second is conservative for the
    # supported local filesystem, even for one-second inode precision. No
    # process-local byte proof is minted from an open ctime interval.
    if latest > time.time_ns():
        raise ValueError('Snapshot ctime is in the future')
    boundary = (latest // 10**9 + 1) * 10**9
    while True:
        if time.monotonic() >= deadline:
            raise ValueError('Snapshot clock fence exceeded the verification deadline')
        remaining = (boundary - time.clock_gettime_ns(5)) / 10**9
        if remaining <= 0:
            return
        budget = deadline - time.monotonic()
        if remaining >= budget:
            raise ValueError('Snapshot clock fence exceeds the verification deadline')
        time.sleep(min(budget, remaining + 0.001))


def directory_names(path):
    fd = os.open(path, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW | os.O_NOATIME)
    try:
        with os.scandir(fd) as entries:
            return sorted((entry.name for entry in entries), key=os.fsencode)
    finally:
        os.close(fd)


class VerifiedSnapshot(dict):
    """The clock proof is process-local. Only the original v1 fields serialize."""


def _snapshot(path, links, deadline_seconds, verified=None, removed=None):
    path = Path(path); root = safe(path); entries = []; fence = []
    clock = snapshot_clock()
    directories, reads = [], []
    prior = {r['path']:r for r in verified['entries']} if verified is not None else None
    deadline = time.monotonic() + deadline_seconds; regular = 0
    def unchanged(r):
        if prior is None:return
        before=prior.get(r['path'])
        if before is None:raise ValueError('Snapshot guard found an added entry: '+r['path'])
        match_snapshot(dict(entries=[r]),dict(entries=[before]),removed)
    def walk(p, rel):
        nonlocal regular
        if time.monotonic() > deadline or len(entries) >= 250000: raise ValueError('Snapshot bound exceeded')
        s = p.lstat()
        if s.st_dev != root.st_dev or s.st_uid != os.geteuid(): raise ValueError('Foreign owner or nested filesystem')
        if not stat.S_ISLNK(s.st_mode) and s.st_mode & 0o7022: raise ValueError('Unsafe entry mode')
        r = dict(path=rel, mode=stat.S_IMODE(s.st_mode), uid=s.st_uid, gid=s.st_gid,
                 device=s.st_dev, inode=s.st_ino, size=s.st_size, mtimeNs=s.st_mtime_ns,
                 ctimeNs=s.st_ctime_ns, links=s.st_nlink, xattrs=attributes(p))
        if stat.S_ISDIR(s.st_mode):
            r['kind'] = 'directory'; unchanged(r); entries.append(r)
            names = directory_names(p)
            directories.append((p, names))
            for n in names:
                if '\\' in n or any(ord(c)<32 or ord(c)==127 for c in n): raise ValueError('Unsafe entry name')
                walk(p/n, n if rel=='.' else rel+'/'+n)
        elif stat.S_ISREG(s.st_mode):
            regular += s.st_size
            if regular > 4*1024**3: raise ValueError('Snapshot byte bound exceeded')
            r['kind']='file'
            before=prior.get(rel) if prior is not None else None
            if prior is not None:
                if before is None:raise ValueError('Snapshot guard found an added entry: '+rel)
                r['sha256']=before.get('sha256');unchanged(r)
            # A known unlink may change a shared protected inode's ctime. Its
            # bytes must be read again; old removal credit never excuses a later
            # ctime change once this fresh snapshot becomes the next baseline.
            if before is None or (r['ctimeNs'],r['links'])!=(before['ctimeNs'],before['links']):
                reads.append((p,r))
            unchanged(r);entries.append(r)
        elif links and stat.S_ISLNK(s.st_mode):
            target = os.readlink(p)
            try:
                resolved = p.resolve(strict=True)
            except (OSError, RuntimeError) as error:
                raise ValueError('Absolute, dangling or escaping source link') from error
            if not target or os.path.isabs(target) or not resolved.is_relative_to(path):
                raise ValueError('Absolute, dangling or escaping source link')
            r.update(kind='symlink', target=target); unchanged(r); entries.append(r)
        else: raise ValueError('Unsupported entry or forbidden symlink')
        if identity(p.lstat()) != identity(s): raise ValueError('Entry changed during snapshot')
        fence.append((p, identity(s), r['xattrs']))
    walk(path, '.')
    close_ctime_interval(max(row['ctimeNs'] for row in entries), deadline)
    clock.check()
    for p, row in reads:
        if time.monotonic() >= deadline:
            raise ValueError('Snapshot bound exceeded')
        row['sha256'] = hash_read(p)[0]
        unchanged(row)
    for p, names in directories:
        if directory_names(p) != names:
            raise ValueError('Snapshot directory entry fence changed')
    for p, expected, attrs in fence:
        if identity(p.lstat()) != expected or attributes(p) != attrs: raise ValueError('Snapshot fence changed')
    clock.check()
    if time.monotonic() >= deadline:
        raise ValueError('Snapshot bound exceeded')
    if prior is not None and len(entries)!=len(prior):raise ValueError('Snapshot guard entry set changed')
    result = VerifiedSnapshot(path=str(path), model='audit30-whole-bytes-inode-xattrs-v1',
                              entries=entries, sha256=digest(entries), regularBytes=regular)
    result.clock = clock
    return result

def snapshot(path, links=False, deadline_seconds=120):
    """Complete bytes, types, modes, owners, links/xattrs and inode identities."""
    return _snapshot(path,links,deadline_seconds)

def guard_snapshot(path, verified_snapshot, removed=None, previous_removed=None, links=False, deadline_seconds=120):
    """Reuse fresh byte proofs only within one continuously locked operation.

    The caller supplies a fully verified snapshot from this operation (or the
    preceding guard result), never a historical receipt or cross-call cache.
    Every entry, identity, xattr and link target is walked and fenced again.
    Only the operation's new, exact unlink deltas may change shared inodes;
    affected files are rehashed before accepting that metadata transition.
    """
    if (verified_snapshot.get('path')!=str(Path(path)) or verified_snapshot.get('model')!='audit30-whole-bytes-inode-xattrs-v1'
            or digest(verified_snapshot['entries'])!=verified_snapshot.get('sha256')
            or len({r['path'] for r in verified_snapshot['entries']})!=len(verified_snapshot['entries'])):
        raise ValueError('Invalid transaction-local snapshot guard baseline')
    removed=removed or {};previous_removed=previous_removed or {};delta={}
    for key in removed.keys()|previous_removed.keys():
        current=removed.get(key,0);previous=previous_removed.get(key,0)
        if not isinstance(current,int) or not isinstance(previous,int) or current<previous or previous<0:
            raise ValueError('Snapshot guard removal counter regressed')
        if current!=previous:delta[key]=current-previous
    if getattr(verified_snapshot, 'clock', None) is not snapshot_clock():
        observed = snapshot(path, links, deadline_seconds)
        match_snapshot(observed, verified_snapshot, delta)
        return observed
    return _snapshot(path,links,deadline_seconds,verified_snapshot,delta)

def match_snapshot(actual, expected, removed=None, relocation=False):
    removed = removed or {}; a = actual['entries']; b = expected['entries']
    if len(a) != len(b): raise ValueError('Snapshot entry count changed')
    for current, before in zip(a, b):
        if {k:v for k,v in current.items() if k not in ('ctimeNs','links')} != {k:v for k,v in before.items() if k not in ('ctimeNs','links')}:
            raise ValueError('Snapshot bytes, metadata or inode changed: '+before['path'])
        unlink_count = removed.get((before['device'], before['inode']), 0) if before['kind']=='file' else 0
        if current['links'] != before['links']-unlink_count: raise ValueError('Unexplained hardlink count change')
        if current['ctimeNs'] != before['ctimeNs'] and not (unlink_count or relocation and before['path']=='.'):
            raise ValueError('Unexplained ctime change')

class Layout:
    def __init__(self, prefix=Path('/')):
        self.prefix = Path(prefix)
        def at(p): return self.prefix/p.lstrip('/')
        self.live=at('/var/www'); self.base=at('/var/backups/proofofwork-ui')
        self.roots=self.base/'rollback-roots'; self.archives=self.base/'releases'
        self.scratch=at('/var/tmp/proofofwork-deploy'); self.evidence=self.base/'cleanup-evidence'
        self.target=self.base/'transport-evidence'/'audit30-preserved-sources'
        self.lock=at('/run/proofofwork-ui/deploy.lock'); self.held=at('/etc/proofofwork-retention/audit28-held-review.json')
        self.hold=at('/etc/proofofwork-retention/audit28.hold'); self.units=at('/etc/systemd/system')
        self.capacity=at('/usr/local/sbin/proofofwork-ui-capacity')
        self.refs=[at(p) for p in ('/etc','/usr/local/sbin','/usr/local/bin','/var/spool/cron','/var/www')]
    def exact(self):
        out=[dict(path=str(self.roots/('proofofwork-www-pre-'+rid)), kind='rollback-root') for rid in ROOT_IDS]
        for rid in ARCHIVE_IDS:
            p=self.archives/('proofofwork-ui-release-'+rid+'.tgz')
            out.extend(dict(path=str(q),kind=k) for q,k in ((p,'managed-release-archive'),(Path(str(p)+'.sha256'),'archive-sidecar'),(Path(str(p)+'.provenance'),'archive-sidecar')))
        return out
    def moves(self):
        return [dict(source=str(self.scratch/('proofofwork-ui-source-'+rid)), target=str(self.target/('proofofwork-ui-source-'+rid))) for rid in SOURCE_IDS]

def declared_surfaces(fields):
    families = {'proofofwork-ui-release-v3': V3_SURFACE_FAMILIES,
                'proofofwork-ui-release-v4': {V4_SURFACES}, 'proofofwork-ui-release-v5': {V5_SURFACES},
                'proofofwork-ui-release-v6': {V6_SURFACES}}
    hashes = {k.split('.')[1] for k in fields if re.fullmatch(r'surface\.[a-z]+\.sha256', k)}
    counts = {k.split('.')[1] for k in fields if re.fullmatch(r'surface\.[a-z]+\.file_count', k)}
    expected = {'surface.' + name + suffix for name in hashes for suffix in ('.sha256', '.file_count')}
    if (fields.get('format') not in families or frozenset(hashes) not in families[fields['format']]
            or hashes != counts or {k for k in fields if k.startswith('surface.')} != expected):
        raise ValueError('Incomplete or undeclared release surface coverage')
    for name in hashes:
        if not SHA.fullmatch(fields['surface.' + name + '.sha256']) or not re.fullmatch(r'[1-9][0-9]*', fields['surface.' + name + '.file_count']):
            raise ValueError('Malformed release surface fingerprint/count')
    return frozenset(hashes)

def manifest_fields(b):
    out={}
    for line in b.decode().splitlines():
        k, sep, v=line.partition('=')
        if not sep or k in out: raise ValueError('Malformed release manifest')
        out[k]=v
    if not RELEASE_ID.fullmatch(out.get('release_id','')):
        raise ValueError('Unsupported ordinary release manifest')
    if not re.fullmatch('[0-9a-f]{40}',out.get('commit','')) or not re.fullmatch('[0-9a-f]{40}',out.get('source_tree','')) or not out['commit'].startswith(out['release_id'].split('-')[0]):raise ValueError('Release commit/tree identity differs')
    declared_surfaces(out)
    return out

def manifest(root):
    h, b = hash_read(Path(root)/'.proofofwork-ui-release', 65536, True)
    return manifest_fields(b),h,b

def verify_surface_rows(rows, fields):
    surfaces = declared_surfaces(fields)
    top = {r['path'].split('/')[0] for r in rows}
    if any('proofofwork-' + name in top for name in V6_SURFACES - surfaces):
        raise ValueError('Undeclared release surface directory')
    directories = {r['path'] for r in rows if r['kind'] == 'directory'}
    if not {'proofofwork-' + name for name in surfaces} <= directories:
        raise ValueError('Missing real release surface directory')
    for surface in sorted(surfaces):
        part=[r for r in rows if r['path'].startswith('proofofwork-'+surface+'/') and r['kind']=='file']
        h=hashlib.sha256()
        for r in sorted(part,key=lambda r:os.fsencode(r['path'])):
            rel=r['path'].split('/',1)[1]
            h.update(rel.encode()+b'\0'+format(r['mode'],'o').encode()+b'\0'+r['sha256'].encode()+b'\n')
        if h.hexdigest()!=fields['surface.'+surface+'.sha256'] or len(part)!=int(fields['surface.'+surface+'.file_count']):
            raise ValueError('Surface content/count differs: '+surface)

def archive_proof(path, fields, manifest_bytes):
    surfaces = declared_surfaces(fields)
    path=Path(path); safe(path,False); fp=snapshot(path); expected='proofofwork-ui-release-'+fields['release_id']+'.tgz'
    if path.name!=expected or fp['entries'][0]['sha256']!=fields['archive_sha256']: raise ValueError('Archive checksum/name differs')
    _, checksum=hash_read(Path(str(path)+'.sha256'),65536,True)
    if checksum.decode().split()!=[fields['archive_sha256'],expected]: raise ValueError('Archive checksum sidecar differs')
    _, provenance=hash_read(Path(str(path)+'.provenance'),65536,True)
    if provenance!=manifest_bytes: raise ValueError('Archive provenance differs from root manifest')
    # A checksum alone does not establish complete format-specific surface coverage.
    fd=os.open(path,os.O_RDONLY|os.O_NOFOLLOW|os.O_NOATIME); before=identity(path.lstat()); rows=[]; seen=set(); total=0; deadline=time.monotonic()+120
    with os.fdopen(fd,'rb') as stream,tarfile.open(fileobj=stream,mode='r|gz') as archive:
        for m in archive:
            if time.monotonic()>deadline or len(seen)>25000: raise ValueError('Archive entry/time bound')
            name=m.name.rstrip('/')
            if name in seen or name.startswith('/') or any(z in ('','..','.') for z in name.split('/')): raise ValueError('Unsafe/duplicate archive member')
            seen.add(name)
            if name=='surfaces':
                # The canonical publisher uses a private temporary wrapper (0700).
                # Only its rendered child directories must be world-readable 0755.
                if not m.isdir() or m.mode not in (0o700,0o755) or m.uid!=os.geteuid() or m.gid!=os.getegid(): raise ValueError('Unsafe surfaces archive root')
                continue
            parts=name.split('/')
            if len(parts)<2 or parts[0]!='surfaces' or parts[1] not in surfaces: raise ValueError('Unexpected archive member')
            if m.uid!=os.geteuid():raise ValueError('Archive member has foreign ownership')
            r=dict(path='proofofwork-'+parts[1]+('/'+'/'.join(parts[2:]) if len(parts)>2 else ''),mode=m.mode,uid=m.uid,gid=m.gid)
            if m.isdir():
                if m.mode!=0o755:raise ValueError('Unsafe archive directory mode')
                r['kind']='directory'
            elif m.isfile():
                total+=m.size
                if total>2*1024**3 or m.mode & 0o7022: raise ValueError('Unsafe/oversize archive payload')
                f=archive.extractfile(m); h=hashlib.sha256()
                for chunk in iter(lambda:f.read(1024**2),b''):h.update(chunk)
                r.update(kind='file',sha256=h.hexdigest())
            else: raise ValueError('Linked or special archive member')
            rows.append(r)
    if before!=identity(path.lstat()): raise ValueError('Archive changed during verification')
    if 'surfaces' not in seen or {r['path'] for r in rows if r['kind']=='directory' and '/' not in r['path']}!={'proofofwork-'+s for s in surfaces}: raise ValueError('Archive lacks surface directories')
    verify_surface_rows(rows,fields)
    rows.sort(key=lambda r:os.fsencode(r['path']))
    names={r['path'] for r in rows if r['kind']=='directory'}
    for r in rows:
        parent=Path(r['path']).parent.as_posix()
        if parent!='.' and parent not in names:raise ValueError('Archive file lacks a real parent directory')
    return dict(path=str(path),snapshot=fp,sidecars=[snapshot(Path(str(path)+s)) for s in ('.sha256','.provenance')],payloadSha256=digest(rows),payloadRows=rows,payloadBytes=total)

def standalone_archive_proof(path):
    _, raw = hash_read(Path(str(path)+'.provenance'),65536,True)
    return archive_proof(Path(path),manifest_fields(raw),raw)

def release_proof(root, layout, archive_cache):
    fields,mh,mb=manifest(root); fp=snapshot(root); verify_surface_rows(fp['entries'],fields)
    managed_names = {'proofofwork-' + name for name in declared_surfaces(fields)}
    name=fields.get('archive_name','')
    if name!='proofofwork-ui-release-'+fields['release_id']+'.tgz': raise ValueError('Manifest archive name differs')
    p=layout.archives/name
    if str(p) not in archive_cache: archive_cache[str(p)]=archive_proof(p,fields,mb)
    elif archive_cache[str(p)]['snapshot']['entries'][0]['sha256']!=fields['archive_sha256']: raise ValueError('Conflicting archive binding')
    managed=[{k:r[k] for k in ('path','kind','mode','uid','gid','sha256') if k in r} for r in fp['entries'] if r['path'].split('/')[0] in managed_names]
    managed.sort(key=lambda r:os.fsencode(r['path']))
    if managed!=archive_cache[str(p)]['payloadRows']:raise ValueError('Archive directory/file inventory differs from verified root')
    passthrough=[r for r in fp['entries'] if r['path']!='.' and r['path']!='.proofofwork-ui-release' and r['path'].split('/')[0] not in managed_names]
    logical=[{k:r[k] for k in ('path','kind','mode','uid','gid','xattrs','sha256') if k in r} for r in passthrough]
    return dict(path=str(root),fields=fields,manifestSha256=mh,snapshot=fp,passthroughSha256=digest(logical))

def held_boundary(paths, review, layout):
    allowed={str(layout.roots),str(layout.archives)}; records=[]
    for p in paths:
        for row in review['retain']:
            if row.get('role')!='ui': continue
            q=row['path'] if layout.prefix==Path('/') else str(layout.prefix/row['path'].lstrip('/'))
            if p==q or q.startswith(p+'/'): raise ValueError('Individually held candidate or descendant')
            if p.startswith(q+'/'):
                if q not in allowed or row.get('retentionClass')!='managed-ui-recovery-container' or row.get('decision')!='retain':
                    raise ValueError('Unapproved held ancestor')
                records.append(dict(candidate=p,ancestor=q,releaseGate=row['releaseGate']))
    return records


# v1/v2 remain exact historical models. v3 adds only two configured families.
MONTHLY_ROTATING_LOG_GUARD_MODEL='pow-ui-held-census-rotating-logs-v3'
MONTHLY_ROTATION_CONFIG_PINS={
 '/etc/logrotate.conf':'fc0877189d2feacbfca441dfa4ddeffaebbd074635c48fbf1c70672e62954fe9',
 '/etc/logrotate.d/btmp':'7f64bae051c1727236f9dabe11526f1d1aad26aa53c1d0b8425efee746f5fbe8',
 '/etc/logrotate.d/dpkg':'e4103352545278e47a88b2ca2f2d3681ca474d400d8057ba6ac4f18d71c32042',
 '/usr/lib/systemd/system/logrotate.service':'cc5c35e740bce405c1177903f675e8beb471c2fba394732eaf8100e4e9a5e0fb',
 '/usr/lib/systemd/system/logrotate.timer':'42f723dc5d90247a5fda11a3358d1a67eccceed856192b2264aa222d6aa240f4',
 '/etc/systemd/system/logrotate.timer.d/override.conf':'d2a59ef36a8419f60d914e4a0870d0d592c5cdf5f0d4236bb572f675d18b1965',
}

MONTHLY_CONTROL_FILES={'/etc/logrotate.conf': {'bytes': 586, 'mode': 420, 'uid': 0, 'gid': 0, 'sha256': 'fc0877189d2feacbfca441dfa4ddeffaebbd074635c48fbf1c70672e62954fe9'}, '/etc/logrotate.d/alternatives': {'bytes': 120, 'mode': 420, 'uid': 0, 'gid': 0, 'sha256': 'edd383958ce315a642cdfa6aa3fbe2779aa5c674b305fe910449b90cee594c58'}, '/etc/logrotate.d/apport': {'bytes': 126, 'mode': 420, 'uid': 0, 'gid': 0, 'sha256': 'f6427b0070782079f0048da7c9f06c66462655cde350d35ed1bc044085c583be'}, '/etc/logrotate.d/apt': {'bytes': 173, 'mode': 420, 'uid': 0, 'gid': 0, 'sha256': 'fcc2510172fd914ca22762c4b2dc43d36152e65becf8e84abec59f7652da5e3f'}, '/etc/logrotate.d/bootlog': {'bytes': 91, 'mode': 420, 'uid': 0, 'gid': 0, 'sha256': 'f8384c13504a01676cedb4aeea4e0ac9c1eec8000a5dedc74e524c25c4c656ec'}, '/etc/logrotate.d/btmp': {'bytes': 130, 'mode': 420, 'uid': 0, 'gid': 0, 'sha256': '7f64bae051c1727236f9dabe11526f1d1aad26aa53c1d0b8425efee746f5fbe8'}, '/etc/logrotate.d/cloud-init': {'bytes': 144, 'mode': 420, 'uid': 0, 'gid': 0, 'sha256': '3c7a69b73e00ac06bba19a793ddc4de167df1efe4f621171642a49932ac795c7'}, '/etc/logrotate.d/dpkg': {'bytes': 112, 'mode': 420, 'uid': 0, 'gid': 0, 'sha256': 'e4103352545278e47a88b2ca2f2d3681ca474d400d8057ba6ac4f18d71c32042'}, '/etc/logrotate.d/rsyslog': {'bytes': 389, 'mode': 420, 'uid': 0, 'gid': 0, 'sha256': 'b33b9a6126dfec23ec966cb43d18fbd90d053acc683f67d3c76aa49c0b1afc3b'}, '/etc/logrotate.d/ubuntu-pro-client': {'bytes': 270, 'mode': 420, 'uid': 0, 'gid': 0, 'sha256': '5ca2c3c909eb3a9088c3f2dc3349b964745049f00655d8047c67b59de2981a7b'}, '/etc/logrotate.d/ufw': {'bytes': 198, 'mode': 420, 'uid': 0, 'gid': 0, 'sha256': '03dedaa1de48c9b708363ef4ac2ebeb35b20e47ce1f8a5d650f1335a5f37a5d1'}, '/etc/logrotate.d/unattended-upgrades': {'bytes': 235, 'mode': 420, 'uid': 0, 'gid': 0, 'sha256': '63dcd38508a5e6fe84e9e5a98bb4fd3275e0ae929a30e735de5e3a3ecb783290'}, '/etc/logrotate.d/wtmp': {'bytes': 145, 'mode': 420, 'uid': 0, 'gid': 0, 'sha256': '81eec3d3e01e4263ffc6aab6aeee74f3b260f1df4c692525312608f7a60db048'}, '/etc/systemd/system/logrotate.timer.d/override.conf': {'bytes': 95, 'mode': 420, 'uid': 0, 'gid': 0, 'sha256': 'd2a59ef36a8419f60d914e4a0870d0d592c5cdf5f0d4236bb572f675d18b1965'}, '/usr/lib/systemd/system/logrotate.service': {'bytes': 870, 'mode': 420, 'uid': 0, 'gid': 0, 'sha256': 'cc5c35e740bce405c1177903f675e8beb471c2fba394732eaf8100e4e9a5e0fb'}, '/usr/lib/systemd/system/logrotate.timer': {'bytes': 191, 'mode': 420, 'uid': 0, 'gid': 0, 'sha256': '42f723dc5d90247a5fda11a3358d1a67eccceed856192b2264aa222d6aa240f4'}}
MONTHLY_LOADED_UNITS={'logrotate.service': {'DropInPaths': '', 'FragmentPath': '/usr/lib/systemd/system/logrotate.service', 'LoadState': 'loaded', 'NeedDaemonReload': 'no'}, 'logrotate.timer': {'DropInPaths': '/etc/systemd/system/logrotate.timer.d/override.conf', 'FragmentPath': '/usr/lib/systemd/system/logrotate.timer', 'LoadState': 'loaded', 'NeedDaemonReload': 'no'}}
MONTHLY_CONTROL_DIRECTORY={"mode":0o755,"uid":0,"gid":0}

def verify_monthly_controls(layout):
    """Authenticate the entire included configuration and loaded drop-in scope."""
    directory=layout.prefix/'etc/logrotate.d'
    expected=sorted(Path(p).name for p in MONTHLY_CONTROL_FILES if Path(p).parent==Path('/etc/logrotate.d'))
    before=directory.lstat()
    if (directory.resolve()!=directory or before.st_mode!=stat.S_IFDIR|MONTHLY_CONTROL_DIRECTORY['mode']
            or before.st_uid!=MONTHLY_CONTROL_DIRECTORY['uid'] or before.st_gid!=MONTHLY_CONTROL_DIRECTORY['gid']
            or directory_names(directory)!=expected):
        raise ValueError('Monthly rotation config inventory differs')
    for path,pin in MONTHLY_CONTROL_FILES.items():
        p=layout.prefix/path.lstrip('/');s=p.lstat()
        if (s.st_mode!=stat.S_IFREG|pin['mode'] or s.st_uid!=pin['uid']
                or s.st_gid!=pin['gid'] or s.st_nlink!=1 or s.st_size!=pin['bytes']
                or hash_read(p,65536)[0]!=pin['sha256']):
            raise ValueError('Monthly rotation control differs')
    if directory_names(directory)!=expected or identity(directory.lstat())!=identity(before):
        raise ValueError('Monthly rotation controls changed during inspection')
    for unit,expected_fields in MONTHLY_LOADED_UNITS.items():
        raw=subprocess.check_output(['/usr/bin/systemctl','show',unit,
             *('--property='+key for key in expected_fields)],timeout=10)
        if len(raw)>4096:raise ValueError('Monthly unit metadata exceeds bound')
        pairs=[line.split('=',1) for line in raw.decode().splitlines()]
        if (any(len(pair)!=2 for pair in pairs) or len({pair[0] for pair in pairs})!=len(pairs)
                or dict(pairs)!=expected_fields):
            raise ValueError('Monthly loaded unit or drop-in scope differs')

def monthly_log_paths(layout):
    return {str(layout.prefix/'var/log'/name) for name in
            ('btmp','btmp.1','dpkg.log','dpkg.log.1',
             *('dpkg.log.'+str(n)+'.gz' for n in range(2,13)))}

def monthly_log_observations(layout):
    """Inspect finite names and metadata only. Never read mutable log payloads."""
    base=layout.prefix/'var/log'
    before=base.lstat()
    if base.resolve()!=base or not stat.S_ISDIR(before.st_mode):
        raise ValueError('Unsafe monthly log parent')
    names=directory_names(base)
    if len(names)>4096: raise ValueError('Monthly log directory exceeds bound')
    family=[n for n in names if n=='btmp' or n.startswith('btmp.')
            or n=='dpkg.log' or n.startswith('dpkg.log.')]
    allowed=monthly_log_paths(layout)
    if any(str(base/n) not in allowed for n in family):
        raise ValueError('Unconfigured monthly log slot')
    result=[]
    for name in family:
        p=base/name;s=p.lstat()
        mode,gid=(0o660,43) if name.startswith('btmp') else (0o644,0)
        if (p.resolve()!=p or s.st_mode!=stat.S_IFREG|mode or s.st_uid!=0
                or s.st_gid!=gid or s.st_dev!=before.st_dev or s.st_nlink!=1):
            raise ValueError('Unsafe configured monthly log')
        result.append(dict(path=str(p),exists=True,device=s.st_dev,inode=s.st_ino,
                           mode=s.st_mode,uid=s.st_uid,gid=s.st_gid))
    if directory_names(base)!=names or identity(base.lstat())!=identity(before):
        raise ValueError('Monthly log slots changed during inspection')
    for row in result:
        s=Path(row['path']).lstat()
        if s.st_nlink!=1 or [s.st_dev,s.st_ino,s.st_mode,s.st_uid,s.st_gid]!=[
                row[k] for k in ('device','inode','mode','uid','gid')]:
            raise ValueError('Monthly log identity changed during inspection')
    return result

def monthly_guard_projection(guards, layout):
    """Pure v2→v3 identity projection; no authority or file eligibility added."""
    if guard_model(guards)!=ROTATING_LOG_GUARD_MODEL:
        raise ValueError('Monthly migration requires the exact v2 guard model')
    rows=guards['heldCensus']; permitted=monthly_log_paths(layout)
    if len({row['path'] for row in rows})!=len(rows):
        raise ValueError('Duplicate held census path')
    census=[]
    for original in rows:
        row=dict(original)
        if row['path'] in permitted:
            mode,gid=(0o660,43) if Path(row['path']).name.startswith('btmp') else (0o644,0)
            if (set(row)!={'path','exists','device','inode','mode','uid','gid'}
                    or row['exists'] is not True or row['mode']!=stat.S_IFREG|mode
                    or row['uid']!=0 or row['gid']!=gid or type(row['inode']) is not int
                    or row['inode']<=0 or type(row['device']) is not int or row['device']<=0):
                raise ValueError('Monthly held identity differs')
            del row['inode']
        census.append(row)
    additions=[dict(path=str(layout.prefix/p.lstrip('/')),sha256=h)
               for p,h in MONTHLY_ROTATION_CONFIG_PINS.items()]
    return dict(guards,heldIdentityModel=MONTHLY_ROTATING_LOG_GUARD_MODEL,
                rotationConfigs=guards['rotationConfigs']+additions,heldCensus=census,
                monthlyControlInventory=MONTHLY_CONTROL_FILES,monthlyLoadedUnits=MONTHLY_LOADED_UNITS,
                monthlyControlDirectory=MONTHLY_CONTROL_DIRECTORY)

def guard_model(guards):
    if 'heldIdentityModel' not in guards:return None
    if guards['heldIdentityModel'] not in (LEGACY_ROTATING_LOG_GUARD_MODEL, ROTATING_LOG_GUARD_MODEL, MONTHLY_ROTATING_LOG_GUARD_MODEL):
        raise ValueError('Unsupported held identity model')
    return guards['heldIdentityModel']

def rotating_log_paths(layout):
    return {str(layout.prefix/('var/log/'+family+suffix))
            for family in ('auth.log','kern.log','syslog','ufw.log')
            for suffix in ('','.1',*('.'+str(n)+'.gz' for n in range(2,49)))}

def boot_log_paths(layout):
    # Only the four individually held paths rotated by the Ubuntu boot service.
    return {str(layout.prefix/'var/log'/name) for name in ('dmesg', 'dmesg.0', 'dmesg.1.gz', 'dmesg.2.gz')}

def verify_expired_boot_journal(invocation):
    pin = EXPIRED_BOOT_JOURNAL
    if (invocation != pin['invocation'] or any(HISTORICAL_BOOT_LOG[key] != pin[key]
            for key in ('boot', 'captureSha256', 'journalSha256'))):
        raise ValueError('Unrecognized expired boot journal authority')
    intent_path = pin['base']+'-intent.json'
    intent, _ = read_json(intent_path, pin['intent'])
    receipt, _ = read_json(pin['base']+'-completed.json', pin['receipt'])
    if (intent.get('operation') != 'complete-vps-cycle' or intent.get('configSha256') != pin['config']
            or digest(intent.get('context')) != pin['context'] or receipt.get('ok') is not True
            or receipt.get('retentionComplete') is not True or receipt.get('publicationHealthy') is not True
            or receipt.get('cycleId') != pin['cycle'] or receipt.get('stateSha256') != pin['state']
            or receipt.get('intent') != {'path': intent_path, 'sha256': pin['intent']}):
        raise ValueError('Expired boot journal completion attestation differs')
    return {'schema': 'pow-ui-expired-boot-journal-attestation-v1',
            'bootId': pin['boot'], 'invocationId': invocation,
            'completionReceiptSha256': pin['receipt'], 'completionIntentSha256': pin['intent'],
            'originalJournalSha256': pin['journalSha256']}

def _boot_completion_native_digest(value):
    return hashlib.sha256(encoded(value)+b'\n').hexdigest()


def _boot_completion_require(ok, message):
    if not ok: raise ValueError(message)


def boot_execution_completion_claim():
    pin=BOOT_EXECUTION_COMPLETION_ATTESTATION; native=pin['native']
    return dict(BOOT_EXECUTION_COMPLETION_DESCRIPTOR, basis=pin['basis'],
                rawExecStartPreRecovered=False, execution=dict(pin['execution']),
                nativeCompletion={k:native['refs']['completed'][k] for k in ('path','sha256')},
                nativeStatusSeal={k:native['refs']['verified'][k] for k in ('path','sha256')})


def _validate_boot_completion_documents(pin, documents):
    """Typed indirect attestation; never reconstruct a discarded ExecStartPre."""
    check=_boot_completion_require; n=pin['native']; e=pin['execution']; refs=n['refs']
    check(pin['schema']=='pow-ui-boot-execution-completion-attestation-v1'
          and pin['basis']=='indirect-source-bound-native-completion'
          and pin['rawExecStartPreRecovered'] is False, 'Boot completion attestation type differs')
    check(set(documents)=={'package','intent','completed','verified','capture'},
          'Boot completion native document roster differs')
    package,intent,completed,verified,capture=(documents[k] for k in ('package','intent','completed','verified','capture'))
    for name,value in documents.items():
        check(_boot_completion_native_digest(value)==refs[name]['sha256'], 'Boot completion native bytes differ')
    check(package['schema']=='pow-ui-retention-package-v1' and len(package['files'])==30
          and package['sourceCommit']==n['sourceCommit'] and package['sourceTree']==n['sourceTree']
          and all(package['files'].get(k)==v for k,v in n['sourcePins'].items()),
          'Boot completion frozen source semantics differ')
    plan=intent['plan']; payload=plan['payload']; config=payload['config']; template=intent['stateTemplate']
    check(intent['schema']=='pow-ui-retention-upgrade-intent-v1'
          and intent['disposition']=='completed-cycle-preserved' and intent['freshPreparationRequired'] is False
          and plan['schema']=='pow-ui-retention-upgrade-plan-v1'
          and _boot_completion_native_digest(plan)==n['planSha256']
          and plan['request']['mode']=='completed-cycle'
          and 'monthlyLogRotation' in plan['request'], 'Boot completion native plan differs')
    check(payload['manifest']==package and payload['configSha256']==n['configSha256']
          and _boot_completion_native_digest(config)==n['configSha256']
          and config['package']=={'path':str(Path(refs['package']['path']).parent),'sha256':refs['package']['sha256']}
          and config['sourceCommit']==n['sourceCommit'] and config['sourceTree']==n['sourceTree'],
          'Boot completion installed payload differs')
    check(set(payload['files'])==set(package['files']), 'Boot completion source roster differs')
    for name,descriptor in package['files'].items():
        row=payload['files'][name]; raw=base64.b64decode(row['base64'],validate=True)
        check(set(row)=={'base64','bytes','sha256'} and {k:row[k] for k in ('bytes','sha256')}==descriptor
              and len(raw)==descriptor['bytes'] and hashlib.sha256(raw).hexdigest()==descriptor['sha256'],
              'Boot completion transported source differs')
    check(_boot_completion_native_digest(template)==intent['stateTemplateSha256']
          and template['revision']==349 and template['status']=='complete' and template['pending'] is None
          and template['activePhase'] is None, 'Boot completion native state template differs')
    state=dict(template,lastUpgrade=dict(template['lastUpgrade'],intentSha256=refs['intent']['sha256']))
    check(_boot_completion_native_digest(state)==n['stateSha256'], 'Boot completion sealed state differs')
    reference=lambda key:{k:refs[key][k] for k in ('path','sha256')}
    config_ref={'path':'/etc/proofofwork-retention/ui-lifecycle.json','sha256':n['configSha256']}
    state_ref={'path':'/var/lib/proofofwork-ui-retention/state.json','sha256':n['stateSha256']}
    check(completed['schema']=='pow-ui-retention-upgrade-completed-v1'
          and completed['intent']==reference('intent') and completed['config']==config_ref
          and completed['state']==state_ref and completed['stateRevision']==349
          and completed['ok'] is True and completed['retentionComplete'] is True
          and completed['publicationHealthy'] is True and completed['freshPreparationRequired'] is False
          and completed['preservedCompletedCycleId']==n['cycle'], 'Boot completion receipt differs')
    review=completed['completionVerification']; context=review['context']
    check(review['fullCompletionVerified'] is True and 'monthlyLogRotation' in review
          and _boot_completion_native_digest(context)==n['contextSha256'],
          'Boot completion full status context differs')
    expected_rows=[dict(path=r['path'],device=r['dev'],exists=True,mode=r['mode'],uid=r['uid'],gid=r['gid']) for r in pin['logs']]
    paths={r['path'] for r in expected_rows}
    for guards in (context['guards'],plan['before']['completedReview']['context']['guards'],
                   plan['before']['completedReview']['preSwitchGuards'],template['completedContext']['guards']):
        rows=[r for r in guards['heldCensus'] if r.get('path') in paths]
        check(guards['heldIdentityModel']=='pow-ui-held-census-rotating-logs-v2'
              and sorted(rows,key=lambda r:r['path'])==sorted(expected_rows,key=lambda r:r['path']),
              'Boot completion did not hold all four strict boot paths')
    check(verified=={'schema':'pow-ui-retention-upgrade-status-verified-v1','ok':True,
          'config':config_ref,'state':state_ref,'upgradeReceipt':reference('completed'),
          'preservedCompletedCycleId':n['cycle'],'contextSha256':n['contextSha256']},
          'Boot completion native status seal differs')
    w=capture['worker']; c=capture['capture']
    check(capture['schema']=='amo-ui-native-monthly-upgrade-executed-v1' and capture['host']=='77.42.91.106'
          and capture['nativePlan']['sha256']==n['planSha256']
          and w['workerSha256']==n['workerSha256'] and w['sourceCommit']==n['sourceCommit']
          and w['sourceTree']==n['sourceTree'] and w['ok'] is True
          and w['nativeNormalStatusCompleted'] is True and w['configurationAndStateUpgraded'] is True
          and w['ownedCommandChildrenRemaining']==0,
          'Boot completion actual native worker did not finish')
    check(w['nativeRecords']==dict(config=config_ref,state=state_ref,
          **{k:reference(k) for k in ('intent','completed','verified')}),
          'Boot completion capture is not the sealed native records')
    rows=[x.split('=',1) for x in c['terminalShow'].splitlines()]
    check(all(len(x)==2 for x in rows) and len({x[0] for x in rows})==len(rows), 'Malformed boot completion native terminal')
    terminal=dict(rows)
    check(w['unit']==n['unit'] and w['invocationId']==n['invocationId'] and w['mainPid']==n['mainPid']
          and c['owner']['unit']==n['unit'] and c['owner']['invocationId']==n['invocationId']
          and c['owner']['mainPid']==n['mainPid']
          and terminal['Id']==n['unit'] and terminal['InvocationID']==n['invocationId']
          and terminal['ExecMainPID']==str(n['mainPid']) and terminal['MainPID']=='0'
          and terminal['ExecMainCode']=='1' and terminal['ExecMainStatus']=='0' and terminal['Result']=='success'
          and c['transportReturnCode']==0 and c['stderrBytes']==0
          and c['stop']['returnCode']==0 and c['cgroupAfterStop']['kind']=='absent',
          'Boot completion actual native terminal or closure differs')
    check(all(capture[k] is False and w[k] is False for k in
          ('publicationAuthority','amoCutoverAuthority','retirementAuthority')), 'Boot completion scope differs')
    journal=n['journal']; check(len(journal)==5, 'Boot completion retained journal projection differs')
    check(all(r['_BOOT_ID']==e['bootId'].replace('-','') and r['_PID']=='1' and r['_UID']=='0'
          and r['UNIT']==n['unit'] and r['INVOCATION_ID']==n['invocationId']
          and int(r['__REALTIME_TIMESTAMP'])>e['endedUs']
          and int(r['__MONOTONIC_TIMESTAMP'])>int(e['mainStartMonotonic']) for r in journal),
          'Boot completion does not postdate this execution in the same boot')
    check(sum(r.get('MESSAGE_ID')=='7ad2d189f7e94e70a38c781354912448' for r in journal)==1
          and any(r.get('JOB_RESULT')=='done' and r.get('MESSAGE_ID')=='39f53479d3a045ac8e11786248231fbf' for r in journal),
          'Boot completion native successful PID1 events missing')


def _boot_completion_documents():
    pin=BOOT_EXECUTION_COMPLETION_ATTESTATION
    _boot_completion_require(digest(pin)==BOOT_EXECUTION_COMPLETION_DESCRIPTOR['attestationSha256'],
                             'Boot completion typed descriptor differs')
    documents={}
    for name,ref in pin['native']['refs'].items():
        h,raw=hash_read(ref['path'],4*1024**2,True)
        _boot_completion_require(h==ref['sha256'] and len(raw)==ref['bytes'], 'Boot completion protected record differs')
        documents[name]=json.loads(raw,object_pairs_hook=unique_pairs)
    _validate_boot_completion_documents(pin,documents)
    root=Path(pin['native']['refs']['package']['path']).parent
    for name,row in documents['package']['files'].items():
        _boot_completion_require(not Path(name).is_absolute() and '..' not in Path(name).parts,
                                 'Unsafe boot completion source member')
        h,raw=hash_read(root/name,2*1024**2,True)
        _boot_completion_require(h==row['sha256'] and len(raw)==row['bytes'], 'Boot completion frozen source changed')
    journal=Path(pin['native']['refs']['completed']['path']).parent
    _boot_completion_require(not os.path.lexists(journal/'verification-failed.json'),
                             'Boot completion has a native failure record')
    return boot_execution_completion_claim()


def _boot_completion_execution_snapshot():
    fields=('LoadState','FragmentPath','DropInPaths','NeedDaemonReload','Result','ExecMainStatus',
            'ExecMainStartTimestampMonotonic','ExecStartPre','InvocationID')
    output=subprocess.check_output(['/usr/bin/systemctl','show','dmesg.service',
        '--property='+','.join(fields)],text=True,timeout=10)
    rows=[line.split('=',1) for line in output.splitlines()]
    _boot_completion_require(all(len(r)==2 for r in rows) and len({r[0] for r in rows})==len(rows),
                             'Boot completion unit fields differ')
    settings=dict(rows)
    _boot_completion_require(set(settings)==set(fields),'Boot completion unit field roster differs')
    times=subprocess.check_output(['/usr/bin/busctl','--system','get-property','org.freedesktop.systemd1',
        '/org/freedesktop/systemd1/unit/dmesg_2eservice','org.freedesktop.systemd1.Unit',
        'InactiveExitTimestamp','InactiveEnterTimestamp'],text=True,timeout=10).splitlines()
    _boot_completion_require(len(times)==2 and all(re.fullmatch(r't [1-9][0-9]*',r) for r in times),
                             'Boot completion execution timestamps differ')
    logs=[]
    for row in BOOT_EXECUTION_COMPLETION_ATTESTATION['logs']:
        p=Path(row['path']);s=p.lstat()
        _boot_completion_require(p.resolve()==p,'Boot completion log path is not canonical')
        logs.append(dict(path=str(p),dev=s.st_dev,ino=s.st_ino,mode=s.st_mode,uid=s.st_uid,gid=s.st_gid,
            nlink=s.st_nlink,size=s.st_size,mtimeNs=s.st_mtime_ns,ctimeNs=s.st_ctime_ns,xattrs=attributes(p)))
    return dict(boot=Path('/proc/sys/kernel/random/boot_id').read_text(),settings=settings,
                interval=[int(r.split()[1])*1000 for r in times],logs=logs,
                controls={p:hash_read(p,65536)[0] for p in BOOT_LOG_PINS})


def _validate_boot_completion_execution(prefix,snapshot):
    pin=BOOT_EXECUTION_COMPLETION_ATTESTATION;e=pin['execution']
    pre='{ path=/usr/bin/savelog ; argv[]=/usr/bin/savelog -m640 -q -p -n -c 5 /var/log/dmesg ; ignore_errors=yes ; start_time=[n/a] ; stop_time=[n/a] ; pid=0 ; code=(null) ; status=0/0 }'
    expected=dict(LoadState='loaded',FragmentPath='/usr/lib/systemd/system/dmesg.service',DropInPaths='',
        NeedDaemonReload='no',Result='success',ExecMainStatus='0',ExecStartPre=pre,
        InvocationID=e['invocationId'],ExecMainStartTimestampMonotonic=e['mainStartMonotonic'])
    started,ended=e['startedUs']*1000,e['endedUs']*1000
    _boot_completion_require(prefix==Path('/') and snapshot['boot']==e['bootId']+'\n'
        and snapshot['settings']==expected and snapshot['interval']==[started,ended],
        'Unrecognized historical Ubuntu boot log interval')
    _boot_completion_require(snapshot['controls']==BOOT_LOG_PINS,'Boot completion rotation control changed')
    _boot_completion_require(encoded(snapshot['logs'])==encoded(pin['logs'])
        and all(stat.S_ISREG(r['mode']) and started<=r['ctimeNs']<=ended and r['mtimeNs']<=ended for r in snapshot['logs']),
        'Boot completion held log identity or execution interval changed')


def _verify_completed_boot_log(prefix,settings,cleared,started,ended):
    opening=_boot_completion_execution_snapshot();_validate_boot_completion_execution(prefix,opening)
    _boot_completion_require(all(opening['settings'].get(k)==v for k,v in settings.items())
        and settings.get('ExecStartPre')==cleared and opening['interval']==[started,ended],
        'Boot completion execution changed before evidence verification')
    claim=_boot_completion_documents()
    closing=_boot_completion_execution_snapshot();_validate_boot_completion_execution(prefix,closing)
    _boot_completion_require(encoded(closing)==encoded(opening),'Boot completion execution changed during evidence verification')
    return claim


def verify_boot_execution_completion(prefix=Path('/')):
    """Revalidate one typed completion attestation under the caller's real lock."""
    # The existing v2 guard authenticates all authority fields and invokes the
    # typed fallback only for this exact discarded-pre-command execution.
    interval=verify_boot_log_unit(prefix)
    current=_boot_completion_execution_snapshot();_validate_boot_completion_execution(prefix,current)
    _boot_completion_require(interval==(current['interval'][0],current['interval'][1]+999),
                             'Boot completion interval changed after verification')
    return boot_execution_completion_claim()



def _boot_reexecution_snapshot_matches(prefix, snapshot):
    e = BOOT_REEXECUTION_EXECUTION
    started, ended = e['startedUs'] * 1000, e['endedUs'] * 1000
    expected = {
        'LoadState': 'loaded', 'FragmentPath': '/usr/lib/systemd/system/dmesg.service',
        'DropInPaths': '', 'NeedDaemonReload': 'no', 'Result': 'success', 'ExecMainStatus': '0',
        'ExecStartPre': '{ path=/usr/bin/savelog ; argv[]=/usr/bin/savelog -m640 -q -p -n -c 5 /var/log/dmesg ; '
                        'ignore_errors=yes ; start_time=[n/a] ; stop_time=[n/a] ; pid=0 ; code=(null) ; status=0/0 }',
        'InvocationID': e['invocationId'], 'ExecMainStartTimestampMonotonic': e['mainStartMonotonic'],
    }
    _boot_completion_require(prefix == Path('/') and snapshot['boot'] == e['bootId'] + '\n'
        and snapshot['settings'] == expected and snapshot['interval'] == [started, ended],
        'Boot re-execution interval or service authority changed')
    _boot_completion_require(snapshot['controls'] == BOOT_LOG_PINS and snapshot['logs'] == BOOT_REEXECUTION_LOGS
        and all(started <= row['ctimeNs'] <= ended and row['mtimeNs'] <= ended for row in snapshot['logs']),
        'Boot re-execution held files or rotation controls changed')


def _boot_reexecution_service_journal(unit, invocation, *, message=False):
    fields = ('MESSAGE_ID', 'JOB_RESULT', 'UNIT', '_PID', '_UID', '_BOOT_ID', 'INVOCATION_ID',
              '__REALTIME_TIMESTAMP', '__MONOTONIC_TIMESTAMP')
    if message:
        fields += ('MESSAGE',)
    boot = BOOT_REEXECUTION_EXECUTION['bootId'].replace('-', '')
    raw = subprocess.check_output(['/usr/bin/journalctl', '--quiet', '--no-pager', '-n', '5', '-o', 'json',
           '--output-fields=' + ','.join(fields), '_PID=1', '_UID=0', 'UNIT=' + unit,
           '_BOOT_ID=' + boot, 'INVOCATION_ID=' + invocation], timeout=10)
    return [{k: row[k] for k in fields if k in row}
            for row in (json.loads(line, object_pairs_hook=unique_pairs) for line in raw.splitlines())]


def _boot_reexecution_oldest_record():
    """Time of the oldest PID 1 record the journal still keeps for this boot."""
    boot = BOOT_REEXECUTION_EXECUTION['bootId'].replace('-', '')
    raw = subprocess.check_output(['/usr/bin/journalctl', '--quiet', '--no-pager', '-n', '+1', '-o', 'json',
           '--output-fields=_PID,_UID,_BOOT_ID', '_PID=1', '_UID=0', '_BOOT_ID=' + boot], timeout=10)
    rows = [json.loads(line, object_pairs_hook=unique_pairs) for line in raw.splitlines()]
    _boot_completion_require(len(rows) == 1 and rows[0]['_PID'] == '1' and rows[0]['_UID'] == '0'
        and rows[0]['_BOOT_ID'] == boot and re.fullmatch('[1-9][0-9]*', rows[0]['__REALTIME_TIMESTAMP']),
        'Boot re-execution journal horizon is unreadable')
    return int(rows[0]['__REALTIME_TIMESTAMP'])


def _boot_reexecution_journal_matches(rows, pin, message):
    """Accept the exact pinned records, or none once seven-day retention passed them."""
    if rows:
        ok = (len(rows) == pin['count']
              and hashlib.sha256(encoded(rows) + b'\n').hexdigest() == pin['sha256'])
    else:
        ok = _boot_reexecution_oldest_record() > pin['lastUs']
    _boot_completion_require(ok, message)


def _boot_reexecution_journal():
    e = BOOT_REEXECUTION_EXECUTION
    return _boot_reexecution_service_journal(e['unit'], e['invocationId'])


def _boot_reexecution_native_evidence():
    predecessor = BOOT_REEXECUTION_PREDECESSOR
    root = Path('/var/backups/proofofwork-ui/cleanup-evidence')
    pins = BOOT_REEXECUTION_NATIVE
    documents = {}
    for name, (relative, size, expected) in pins.items():
        actual, raw = hash_read(root / relative, size, True)
        _boot_completion_require(actual == expected and len(raw) == size,
                                 'Boot re-execution native receipt differs')
        documents[name] = json.loads(raw, object_pairs_hook=unique_pairs)

    package = root / ('ui-lifecycle-tools-' + predecessor['packageSha256'])
    manifest, _ = read_json(package / 'package.json', predecessor['packageSha256'])
    _boot_completion_require(all(manifest[key] == BOOT_REEXECUTION_CONTROLLER[key]
                                 for key in ('sourceCommit', 'sourceTree')),
                             'Boot re-execution verifier source identity differs')
    for name, pin in BOOT_REEXECUTION_CONTROLLER['files'].items():
        actual, _ = hash_read(package / name, pin['bytes'])
        _boot_completion_require(manifest['files'][name] == pin and actual == pin['sha256'],
                                 'Boot re-execution original verifier differs')

    upgrade, verified = documents['upgrade'], documents['verified']
    intent, completion = documents['intent'], documents['completion']
    config = {'path': '/etc/proofofwork-retention/ui-lifecycle.json', 'sha256': predecessor['configSha256']}
    upgrade_binding = {'path': str(root / pins['upgrade'][0]), 'sha256': pins['upgrade'][2]}
    intent_binding = {'path': str(root / pins['intent'][0]), 'sha256': pins['intent'][2]}
    _boot_completion_require(upgrade['schema'] == 'pow-ui-retention-upgrade-completed-v1'
        and verified['schema'] == 'pow-ui-retention-upgrade-status-verified-v1'
        and upgrade['ok'] is True and upgrade['retentionComplete'] is True and verified['ok'] is True
        and verified['config'] == upgrade['config'] == config and verified['state'] == upgrade['state']
        and verified['upgradeReceipt'] == upgrade_binding, 'Boot re-execution installed verifier seal differs')

    guard = intent['context']['guards']
    logs_by_path = {row['path']: row for row in BOOT_REEXECUTION_LOGS}
    held = [row for row in guard['heldCensus'] if row['path'] in logs_by_path]
    expected_held = [dict(path=row['path'], exists=True, device=row['dev'], mode=row['mode'], uid=row['uid'], gid=row['gid'])
                     for row in BOOT_REEXECUTION_LOGS]
    captured = datetime.datetime.fromisoformat(intent['atUtc'])
    ended = datetime.datetime.fromtimestamp(BOOT_REEXECUTION_EXECUTION['endedUs'] / 1_000_000, datetime.timezone.utc)
    _boot_completion_require(intent['operation'] == 'complete-vps-cycle' and intent['configSha256'] == config['sha256']
        and captured > ended and guard['heldIdentityModel'] == MONTHLY_ROTATING_LOG_GUARD_MODEL
        and sorted(held, key=lambda row: row['path']) == expected_held
        and completion['intent'] == intent_binding and completion['ok'] is True
        and completion['retentionComplete'] is True and completion['publicationHealthy'] is True
        and completion['cycleId'] == predecessor['cycleId'] and completion['stateRevision'] == predecessor['revision']
        and completion['stateSha256'] == predecessor['stateSha256']
        and completion['pair'] == intent['context']['pair'], 'Boot re-execution completed retention cycle differs')


    service = BOOT_REEXECUTION_TERMINAL_SERVICE
    journal = _boot_reexecution_service_journal(service['unit'], service['invocationId'], message=True)
    _boot_reexecution_journal_matches(journal, service['journal'],
                                      'Boot re-execution native completion PID1 journal differs')

    prior_raw = base64.b64decode(intent['priorStateBase64'], validate=True)
    prior = json.loads(prior_raw, object_pairs_hook=unique_pairs)
    pending = prior['pending']
    _boot_completion_require(hashlib.sha256(prior_raw).hexdigest() == intent['priorStateSha256']
        == intent['request']['expectedStateSha256'] and prior['revision'] + 2 == predecessor['revision']
        and prior['activePhase'] is None and pending['stage'] == 'ordinary-complete'
        and pending['cycleId'] == predecessor['cycleId']
        and prior['configSha256'] == config['sha256']
        and intent['request']['expectedPair'] == completion['pair']
        and completion['index'] == prior['index'], 'Boot re-execution completion predecessor differs')
    for name, (relative, size, expected) in BOOT_REEXECUTION_ORDINARY.items():
        path = root / relative
        actual, _ = hash_read(path, size)
        _boot_completion_require(pending[name] == {'path': str(path), 'sha256': expected}
            and actual == expected, 'Boot re-execution native ordinary proof differs')
    last_completed = {key: pending[key] for key in ('cycleId', 'retentionPolicy', 'ordinaryPlan', 'ordinaryReceipt')}
    last_completed['retainedPair'] = completion['pair']
    reconstructed = dict(prior, revision=predecessor['revision'], status='complete',
                         pending=None, activePhase=None, completedContext=intent['context'],
                         lastIntent=intent_binding, lastCompleted=last_completed)
    _boot_completion_require(hashlib.sha256(encoded(reconstructed) + b'\n').hexdigest() == predecessor['stateSha256'],
                             'Boot re-execution reconstructed terminal state differs')


def verify_boot_reexecution(prefix=Path('/')):
    """Verify the exact newer execution through its sealed native completion."""
    pin = dict(predecessor=BOOT_REEXECUTION_PREDECESSOR, execution=BOOT_REEXECUTION_EXECUTION,
               logs=BOOT_REEXECUTION_LOGS, native=BOOT_REEXECUTION_NATIVE,
               controller=BOOT_REEXECUTION_CONTROLLER, journal=BOOT_REEXECUTION_JOURNAL,
               ordinary=BOOT_REEXECUTION_ORDINARY, terminalService=BOOT_REEXECUTION_TERMINAL_SERVICE)
    _boot_completion_require(digest(pin) == BOOT_REEXECUTION_DESCRIPTOR['attestationSha256'],
                             'Boot re-execution typed descriptor differs')
    opening = _boot_completion_execution_snapshot()
    _boot_reexecution_snapshot_matches(prefix, opening)
    _boot_reexecution_journal_matches(_boot_reexecution_journal(), BOOT_REEXECUTION_JOURNAL,
                                      'Boot re-execution PID1 journal differs')
    # The sealed original verifier could validate this interval only through
    # its direct pre-command check. Its older cleared-command pins differ.
    _boot_reexecution_native_evidence()
    closing = _boot_completion_execution_snapshot()
    _boot_reexecution_snapshot_matches(prefix, closing)
    _boot_completion_require(closing == opening, 'Boot re-execution changed while verifying receipts')
    return dict(BOOT_REEXECUTION_DESCRIPTOR, basis='sealed-native-retention-completion',
                rawExecStartPreRecovered=False, execution=BOOT_REEXECUTION_EXECUTION,
                predecessor=BOOT_REEXECUTION_PREDECESSOR)


def verify_historical_boot_log(prefix, settings, cleared, started, ended):
    later = BOOT_REEXECUTION_EXECUTION
    if (started == later['startedUs'] * 1000 and ended == later['endedUs'] * 1000
            and settings.get('InvocationID') == later['invocationId']):
        return verify_boot_reexecution(prefix)
    pin = HISTORICAL_BOOT_LOG
    boot = Path('/proc/sys/kernel/random/boot_id').read_text()
    if (prefix != Path('/') or boot != pin['boot']+'\n' or started != pin['startedUs']*1000
            or ended != pin['endedUs']*1000
            or settings['ExecMainStartTimestampMonotonic'] != pin['mainStartMonotonic']):
        return _verify_completed_boot_log(prefix, settings, cleared, started, ended)

    # A successful main unit cannot attest the ignored pre-command. Compare
    # today's observations to the original successful SSH capture, using only
    # its recorded pre-command for the single field systemd has discarded.
    env = dict(os.environ, LC_ALL='C', TZ='UTC')
    fields = ('ExecMainStartTimestamp', 'ExecMainExitTimestamp', 'ExecStartPre',
              'StateChangeTimestamp', 'InactiveExitTimestamp', 'ActiveEnterTimestamp')
    now = subprocess.check_output(['/usr/bin/systemctl', 'show', 'dmesg.service',
                                  *('--property='+key for key in fields)], text=True, timeout=10, env=env)
    line = 'ExecStartPre='+cleared+'\n'
    if now.splitlines(keepends=True).count(line) != 1:
        raise ValueError('Historical Ubuntu boot log pre-command changed during verification')
    identities = subprocess.check_output(['/usr/bin/stat', '-c', '%n %i %z %y', '--',
            *('/var/log/'+name for name in ('dmesg','dmesg.0','dmesg.1.gz','dmesg.2.gz'))],
            text=True, timeout=10, env=env)
    original = now.replace(line, 'ExecStartPre='+pin['recordedPre']+'\n') + identities + boot
    if hashlib.sha256(original.encode()).hexdigest() != pin['captureSha256']:
        raise ValueError('Historical Ubuntu boot log observation differs')

    journal = subprocess.check_output(['/usr/bin/journalctl', '--quiet', '--no-pager', '-b',
            pin['boot'].replace('-', ''), '-u', 'dmesg.service', '-n', '3', '-o', 'json'],
            text=True, timeout=10, env=env)
    rows = [json.loads(row, object_pairs_hook=unique_pairs) for row in journal.splitlines()]
    invocation = settings.get('InvocationID', '')
    if not rows:
        verify_expired_boot_journal(invocation)
        return
    if (len(rows) != 2 or not re.fullmatch('[0-9a-f]{32}', invocation)
            or any(row.get('INVOCATION_ID') != invocation or row.get('_PID') != '1'
                   or row.get('_UID') != '0' or row.get('UNIT') != 'dmesg.service' for row in rows)
            or hashlib.sha256(encoded(rows)+b'\n').hexdigest() != pin['journalSha256']):
        raise ValueError('Historical Ubuntu boot log journal differs')

def verify_boot_log_unit(prefix=Path('/')):
    fields = ('LoadState', 'FragmentPath', 'DropInPaths', 'NeedDaemonReload', 'Result', 'ExecMainStatus',
              'ExecMainStartTimestampMonotonic', 'ExecStartPre', 'InvocationID')
    output = subprocess.check_output(['/usr/bin/systemctl', 'show', 'dmesg.service',
                                      *('--property='+key for key in fields)], text=True, timeout=10)
    settings = dict(row.split('=', 1) for row in output.splitlines())
    args = '/usr/bin/savelog -m640 -q -p -n -c 5 /var/log/dmesg'
    authority = '{ path=/usr/bin/savelog ; argv[]='+args+' ; ignore_errors=yes ; '
    cleared = authority+'start_time=[n/a] ; stop_time=[n/a] ; pid=0 ; code=(null) ; status=0/0 }'
    pre = settings.get('ExecStartPre', '')
    live_success = re.fullmatch(re.escape(authority)+r'[^{}]*code=exited ; status=0 \}', pre)
    if (settings.get('LoadState') != 'loaded' or settings.get('FragmentPath') != '/usr/lib/systemd/system/dmesg.service'
            or settings.get('DropInPaths') != '' or settings.get('NeedDaemonReload') != 'no'
            or settings.get('Result') != 'success' or settings.get('ExecMainStatus') != '0'
            or not settings.get('ExecMainStartTimestampMonotonic', '').isdigit()
            or int(settings['ExecMainStartTimestampMonotonic']) <= 0
            or (not live_success and pre != cleared)):
        raise ValueError('Ubuntu boot log rotation authority or execution differs')
    # systemctl's text format drops sub-second precision. D-Bus returns the
    # unit's realtime interval in microseconds, including its final chmod.
    times = subprocess.check_output(['/usr/bin/busctl', '--system', 'get-property', 'org.freedesktop.systemd1',
        '/org/freedesktop/systemd1/unit/dmesg_2eservice', 'org.freedesktop.systemd1.Unit',
        'InactiveExitTimestamp', 'InactiveEnterTimestamp'], text=True, timeout=10).splitlines()
    if len(times)!=2 or any(not re.fullmatch(r't [1-9][0-9]*', row) for row in times):
        raise ValueError('Missing Ubuntu boot log execution timestamps')
    started, ended = (int(row.split()[1])*1000 for row in times)
    if not 0 < ended-started <= 120*10**9:
        raise ValueError('Unexpected Ubuntu boot log execution interval')
    if pre == cleared:
        verify_historical_boot_log(prefix, settings, cleared, started, ended)
    return started, ended+999

def modeled_guards(layout,guards,model):
    """Normalize only the approved unrelated log identities, never artifact proof."""
    if model is None:return guards
    if model == MONTHLY_ROTATING_LOG_GUARD_MODEL:
        old=modeled_guards(layout,guards,ROTATING_LOG_GUARD_MODEL)
        verify_monthly_controls(layout)
        for path,pin in MONTHLY_ROTATION_CONFIG_PINS.items():
            if hash_read(layout.prefix/path.lstrip('/'),65536)[0]!=pin:
                raise ValueError('Pinned monthly log rotation configuration changed')
        observed={row['path']:row for row in monthly_log_observations(layout)}
        for row in guards['heldCensus']:
            if row['path'] in monthly_log_paths(layout) and observed.get(row['path'])!=row:
                raise ValueError('Configured held monthly log is absent or changed')
        return monthly_guard_projection(old,layout)
    guard_model(dict(heldIdentityModel=model))
    configs=[]
    boot = boot_log_paths(layout) if model == ROTATING_LOG_GUARD_MODEL else set()
    held_boot = boot.intersection(row['path'] for row in guards['heldCensus'])
    pins = dict(ROTATION_CONFIG_PINS)
    if held_boot:
        if held_boot != boot:
            raise ValueError('Boot log hold scope differs')
        started, ended = verify_boot_log_unit(layout.prefix)
        pins.update(BOOT_LOG_PINS)
    for path,expected in pins.items():
        p=layout.prefix/path.lstrip('/')
        if hash_read(p,65536)[0]!=expected:raise ValueError('Pinned hourly log rotation configuration changed')
        configs.append(dict(path=str(p),sha256=expected))
    permitted=rotating_log_paths(layout)|held_boot;census=[]
    for original in guards['heldCensus']:
        row=dict(original)
        if row['path'] in permitted:
            if row.get('exists') is not True or not stat.S_ISREG(row.get('mode',0)):
                raise ValueError('Configured held rotating log is absent or not regular')
            if row['path'] in held_boot:
                p=Path(row['path'])
                s=p.lstat()
                if (p.resolve()!=p or s.st_nlink!=1 or s.st_mode!=(stat.S_IFREG|0o640)
                        or s.st_uid!=os.geteuid() or s.st_gid!=BOOT_LOG_GID or s.st_dev!=p.parent.lstat().st_dev
                        or [s.st_dev,s.st_ino,s.st_mode,s.st_uid,s.st_gid]!=[row[k] for k in ('device','inode','mode','uid','gid')]):
                    raise ValueError('Unsafe held Ubuntu boot log')
                if not started <= s.st_ctime_ns <= ended:
                    raise ValueError('Held Ubuntu boot log changed outside verified rotation')
            row.pop('inode')
        census.append(row)
    return dict(guards,heldIdentityModel=model,rotationConfigs=configs,heldCensus=census)

def safeguards(layout,model=None):
    review,h=read_json(layout.held,HELD_SHA); hold=hash_read(layout.hold,65536)[0]
    if hold!=HOLD_SHA: raise ValueError('Generic hold changed')
    masks=[]
    for name in ('proofofwork-ui-release-prune.timer','proofofwork-ui-storage-prune.timer'):
        p=layout.units/name; s=p.lstat()
        if not stat.S_ISLNK(s.st_mode) or s.st_uid!=os.geteuid() or os.readlink(p)!='/dev/null': raise ValueError('Persistent prune mask changed')
        masks.append(dict(path=str(p),device=s.st_dev,inode=s.st_ino,target='/dev/null'))
    census=[]
    for r in review['retain']:
        if r.get('role')!='ui':continue
        p=Path(r['path']) if layout.prefix==Path('/') else layout.prefix/r['path'].lstrip('/')
        row=dict(path=str(p),exists=os.path.lexists(p))
        if row['exists']:
            s=p.lstat();row.update(device=s.st_dev,inode=s.st_ino,mode=s.st_mode,uid=s.st_uid,gid=s.st_gid)
        census.append(row)
    guards=dict(heldSha256=h,holdSha256=hold,masks=masks,heldCensus=census,missingHeldPaths=[r['path'] for r in census if not r['exists']])
    return modeled_guards(layout,guards,model),review

def rotating_log_observations(layout,expected):
    """Descriptive inodes stay outside comparable guards and never grant deletion."""
    model=guard_model(expected)
    if model is None:return []
    raw,_=safeguards(layout)
    if modeled_guards(layout,raw,model)!=expected:raise ValueError('Held log observation guard changed')
    permitted=rotating_log_paths(layout) | (boot_log_paths(layout) if model in (ROTATING_LOG_GUARD_MODEL,MONTHLY_ROTATING_LOG_GUARD_MODEL) else set()) | (monthly_log_paths(layout) if model==MONTHLY_ROTATING_LOG_GUARD_MODEL else set())
    return [row for row in raw['heldCensus'] if row['path'] in permitted]

def path_occurrences(raw,paths):
    out=[]
    for target in paths:
        token=os.fsencode(target);start=0
        while True:
            offset=raw.find(token,start)
            if offset<0:break
            out.append((target,offset));start=offset+1
    return sorted(out)

def references(paths, roots, proc=Path('/proc'), byte_limit=1024**3, reviewed_files=None):
    """Bounded live pointer search; a limit/error refuses instead of implying absence."""
    if not isinstance(byte_limit,int) or byte_limit<1:raise ValueError('Invalid reference byte bound')
    paths=[str(p) for p in paths]; matches=[]; historical=[]; entries=0; bytes_read=0; per_root=[];reviewed_files=reviewed_files or {}
    pattern=re.compile(b'|'.join(re.escape(os.fsencode(p)) for p in paths)) if paths else None
    document_pattern=re.compile(b'|'.join(re.escape(os.fsencode(p)) for p in reviewed_files)) if reviewed_files else None
    def row(root):
        value=dict(root=str(root),exists=os.path.lexists(root),entries=0,bytesRead=0,regularFilesRead=0,pointerLinksChecked=0,skippedLargeFiles=0,skippedPayloadDirectories=0,skippedSpecialEntries=0)
        per_root.append(value);return value
    def count_entry(stats):
        nonlocal entries
        entries+=1;stats['entries']+=1
        if entries>100000:raise ValueError('Reference scan entry bound: limit=100000 consumed='+str(entries)+' root='+stats['root'])
    def read_bounded(p,stats,expected=None):
        nonlocal bytes_read
        fd=os.open(p,os.O_RDONLY|os.O_NOFOLLOW|os.O_NOATIME)
        with os.fdopen(fd,'rb') as f:
            if expected is not None and identity(os.fstat(f.fileno()))!=identity(expected):raise ValueError('Reference file identity changed')
            raw=f.read(1024**2+1)
            if expected is not None and (identity(os.fstat(f.fileno()))!=identity(expected) or identity(p.lstat())!=identity(expected)):raise ValueError('Reference file changed during scan')
        if len(raw)>1024**2:raise ValueError('Reference per-file byte bound exceeded')
        bytes_read+=len(raw);stats['bytesRead']+=len(raw);stats['regularFilesRead']+=1
        if bytes_read>byte_limit:raise ValueError('Reference scan byte bound: limit='+str(byte_limit)+' consumed='+str(bytes_read)+' root='+stats['root'])
        return raw
    def target(value, source):
        if any(value==p or value.startswith(p+'/') for p in paths): matches.append(dict(reference=str(source),kind='path-pointer'))
        # A live/configuration alias can make an otherwise historical document
        # operational. A process root '/' is not an alias to a source checkout.
        if any(value==p or value.startswith(p+'/') or (value==r['sourcePath'] or value.startswith(r['sourcePath']+'/')) and p.startswith(value+'/') for p,r in reviewed_files.items()):matches.append(dict(reference=str(source),kind='active-reviewed-document-pointer'))
    def contents(raw,source,scan_root=None):
        admitted=reviewed_files.get(str(source));qualified_location=admitted and scan_root==admitted['sourcePath']
        if not qualified_location and document_pattern is not None and document_pattern.search(raw):matches.append(dict(reference=str(source),kind='active-reviewed-document-content-pointer'))
        if pattern is None or not pattern.search(raw):return
        # A reviewed source document is never an exception for process/config/
        # operator/live-root data, nor for any symlink pointer to that document.
        if qualified_location:
            if hashlib.sha256(raw).hexdigest()!=admitted['sha256'] or len(raw)!=admitted['bytes']:raise ValueError('Reviewed citation document changed during scan')
            observed=path_occurrences(raw,paths);allowed={(r['target'],r['byteOffset']):r for r in admitted['citations']}
            if any(r not in allowed for r in observed):raise ValueError('Unreviewed historical citation occurrence')
            historical.append(dict(reference=str(source),kind='qualified-historical-citation',sha256=admitted['sha256'],sourceHead=admitted['sourceHead'],sourceTree=admitted['sourceTree'],citations=[allowed[r] for r in observed]))
        else:matches.append(dict(reference=str(source),kind='content-pointer'))
    proc_stats=row(proc)
    for p in proc.glob('[0-9]*'):
        if p.name==str(os.getpid()):continue
        for q in [p/'cwd',p/'root',p/'exe',*list((p/'fd').glob('*'))]:
            count_entry(proc_stats)
            try:
                value=os.readlink(q).removesuffix(' (deleted)');proc_stats['pointerLinksChecked']+=1;target(value,q)
                if reviewed_files:
                    resolved=str(q.resolve(strict=False)).removesuffix(' (deleted)')
                    if resolved!=value:target(resolved,q)
            except (FileNotFoundError,ProcessLookupError):continue
            except PermissionError:raise ValueError('Cannot inspect a live process pointer')
        for name in ('cmdline','maps','mountinfo'):
            count_entry(proc_stats)
            try:raw=read_bounded(p/name,proc_stats)
            except (FileNotFoundError,ProcessLookupError):continue
            except PermissionError:raise ValueError('Cannot inspect live process mapping')
            contents(raw,p/name)
    def walk(p,stats):
        count_entry(stats)
        s=p.lstat()
        if stat.S_ISLNK(s.st_mode):
            stats['pointerLinksChecked']+=1;raw_target=os.path.normpath(os.path.join(str(p.parent),os.readlink(p)));target(raw_target,p)
            # Keep the default/raw dangling-retirement checks, and additionally
            # resolve complete alias chains only when document qualification exists.
            if reviewed_files:
                resolved=str(p.resolve(strict=False))
                if resolved!=raw_target:target(resolved,p)
            return
        if stat.S_ISDIR(s.st_mode):
            if p.name in ('node_modules','objects'):stats['skippedPayloadDirectories']+=1;return
            for n in sorted(os.listdir(p)):walk(p/n,stats)
        elif stat.S_ISREG(s.st_mode):
            if s.st_size>1024**2:stats['skippedLargeFiles']+=1;return  # Existing textual-scan scope; reported explicitly.
            contents(read_bounded(p,stats,s),p,stats['root'])
        else:stats['skippedSpecialEntries']+=1
    for root in roots:
        stats=row(root)
        if stats['exists']:walk(root,stats)
    if matches:raise ValueError('Active/configuration/inbound references: '+json.dumps(matches))
    return dict(matches=[],qualifiedHistoricalMatches=historical,entries=entries,bytesRead=bytes_read,roots=[str(p) for p in roots],perRoot=per_root,byteLimit=byte_limit,entryLimit=100000,perFileByteLimit=1024**2,excludedSelfPid=os.getpid(),contentLookup='one compiled escaped-literal bytes regex; same substring semantics',qualification='Process pointers/mappings/mounts and enumerated configuration/operator/symlink roots; regular files above 1 MiB and object/dependency payloads are outside textual scan. Only explicit hash-bound committed protected-source citations may qualify; all other matches refuse. Git pointer files are checked separately. All reads are bounded; limits and unresolved read errors refuse.')

def source_pointers(path):
    safe(path,True); safe(path/'.git',True)
    for name in ('objects/info/alternates','objects/info/http-alternates','info/grafts','shallow','commondir','worktrees'):
        if os.path.lexists(path/'.git'/name):raise ValueError('Source has external/shallow/worktree pointer: '+name)
    if any((path/'.git'/'objects'/'pack').glob('*.promisor')):raise ValueError('Source has external promisor objects')
    git=['/usr/bin/git','-c','safe.directory='+str(path),'-c','core.fsmonitor=false','-c','core.hooksPath=/dev/null','-c','core.trustctime=true','-c','core.ignoreStat=false','-C',str(path)]
    env={'PATH':'/usr/bin:/bin','GIT_OPTIONAL_LOCKS':'0','GIT_CONFIG_NOSYSTEM':'1','GIT_CONFIG_GLOBAL':'/dev/null','GIT_CONFIG_SYSTEM':'/dev/null'}
    config=subprocess.run(git+['config','--local','--name-only','--get-regexp',r'^(include\.|includeif\.|filter\.|diff\..*\.(command|textconv)$|core\.(worktree|fsmonitor|hookspath|sshcommand|gitproxy)$|extensions\.(worktreeconfig|partialclone)$|remote\..*\.(promisor|partialclonefilter)$)'],env=env,text=True,capture_output=True,timeout=30)
    if config.returncode not in (0,1) or config.stdout:raise ValueError('Source has absolute/include/fsmonitor configuration pointer')
    pointers=subprocess.check_output(git+['rev-parse','--path-format=absolute','--show-toplevel','--absolute-git-dir','--git-common-dir'],env=env,text=True,timeout=30).splitlines()
    if pointers!=[str(path),str(path/'.git'),str(path/'.git')]:raise ValueError('Git workingtree/common directory is external')
    flags=subprocess.check_output(git+['ls-files','-v','-z'],env=env,timeout=30).split(b'\0')
    if any(row and not row.startswith(b'H ') for row in flags):raise ValueError('Skip-worktree, assumed-clean or unresolved index flags')
    identity_out=subprocess.check_output(git+['rev-parse','HEAD','HEAD^{tree}'],env=env,text=True,timeout=30).splitlines()
    status=subprocess.check_output(git+['status','--porcelain','--untracked-files=all','--ignored'],env=env,text=True,timeout=30).splitlines()
    if not all(l=='!! node_modules/' or l.startswith('!! node_modules/') for l in status):raise ValueError('Source has non-runtime local changes')
    return dict(head=identity_out[0],tree=identity_out[1],ignoredNodeModulesLines=len(status),statusSha256=digest(status))

def approval(path, expected, operation):
    value,h=read_json(path,expected)
    if h == REPAIR_APPROVAL_SHA:
        limits = dict(backupBudgetBytes=18*1024**3,transportBudgetBytes=9*1024**3,scratchBudgetBytes=5*1024**3,
                      rootReserveBytes=10*1024**3,growthReserveBytes=64*1024**2,inodeReserve=128)
        if (value.get('schema')!='pow-ui-retention-repair-approval-v1' or value.get('host')!='77.42.91.106'
                or value.get('proposal',{}).get('sha256')!=REPAIR_PROPOSAL_SHA or value.get('limits')!=limits
                or operation not in ('future-retention','admit-release','admit-migration','migration-review')):
            raise ValueError('Missing exact retention repair approval')
        return value,h
    if (h!=APPROVAL_SHA or value.get('schema')!='proof-of-work-audit30-human-first-batch-approval-v1'
            or value.get('scopeFileSha256')!=SCOPE_SHA or value.get('approvedItems')!=[1,2,3]
            or value.get('userStatement')!='Approve batch 1-3 as scoped.'
            or operation not in ('cleanup','preserve-sources','inverse-preservation','future-retention','admit-bootstrap','admit-release')):
        raise ValueError('Missing exact user scope approval')
    return value,h

def source_locations(layout, release_id):
    if not RELEASE_ID.fullmatch(release_id):raise ValueError('Invalid retained source release ID')
    name = 'proofofwork-ui-source-' + release_id
    return (layout.scratch/name, layout.base/'transport-evidence'/release_id/name)

def protected_pair(layout, cache):
    current=release_proof(layout.live,layout,cache)
    previous=release_proof(layout.roots/('proofofwork-www-pre-'+current['fields']['release_id']),layout,cache)
    sources=[]
    for r in (current,previous):
        candidates = [p for p in source_locations(layout, r['fields']['release_id']) if os.path.lexists(p)]
        if len(candidates) != 1:raise ValueError('Missing or ambiguous retained source dependency')
        p=candidates[0]; meta=source_pointers(p)
        if meta['head']!=r['fields']['commit'] or meta['tree']!=r['fields']['source_tree']:raise ValueError('Retained source differs from release')
        fp=snapshot(p,links=True);dependency=dependency_fingerprint(fp)
        fields=r['fields']
        if (fields.get('source_dependency_model')!='node-modules-recursive-v1' or fields.get('source_dependency_sha256')!=dependency['sha256']
                or fields.get('source_dependency_entry_count')!=str(dependency['entryCount']) or fields.get('source_dependency_bytes')!=str(dependency['regularBytes'])):
            raise ValueError('Retained runtime dependencies differ from release provenance')
        sources.append(dict(path=str(p),git=meta,snapshot=fp,dependencyFingerprint=dependency))
    return dict(current=current,previous=previous,sources=sources)

def dependency_fingerprint(fp):
    """Same node-modules-recursive-v1 byte model as installed UI provenance."""
    h=hashlib.sha256();count=total=0
    for r in fp['entries']:
        path=r['path']
        if path!='node_modules' and not path.startswith('node_modules/'):continue
        relative='.' if path=='node_modules' else path[len('node_modules/'):]
        evidence=bytes.fromhex(r['sha256']) if r['kind']=='file' else os.fsencode(r['target']) if r['kind']=='symlink' else b''
        for value in (os.fsencode(relative),r['kind'].encode(),format(r['mode'],'04o').encode(),str(r['uid']).encode(),str(r['gid']).encode(),evidence):
            h.update(struct.pack('>Q',len(value))+value)
        count+=1;total+=r['size'] if r['kind']=='file' else 0
    if count<2 or not total:raise ValueError('Empty runtime dependency tree')
    return dict(model='node-modules-recursive-v1',entryCount=count,regularBytes=total,sha256=h.hexdigest())

def git_document_blob(source,relative,head):
    env={'PATH':'/usr/bin:/bin','GIT_OPTIONAL_LOCKS':'0','GIT_CONFIG_NOSYSTEM':'1','GIT_CONFIG_GLOBAL':'/dev/null','GIT_CONFIG_SYSTEM':'/dev/null'}
    out=subprocess.check_output(['/usr/bin/git','-c','safe.directory='+str(source),'-c','core.fsmonitor=false','-c','core.hooksPath=/dev/null','-C',str(source),'ls-tree','-z','--full-tree',head,'--',relative],env=env,timeout=30).split(b'\0')
    if len(out)!=2 or out[1]:raise ValueError('Reviewed document does not have one committed Git blob')
    metadata,separator,name=out[0].partition(b'\t');parts=metadata.split()
    if not separator or name!=os.fsencode(relative) or len(parts)!=3 or parts[:2]!=[b'100644',b'blob'] or not re.fullmatch(b'[0-9a-f]{40}',parts[2]):raise ValueError('Reviewed citation is not a regular committed document')
    return parts[2].decode()

def release_impact_reason_mask(raw):
    """Qualify only prose in exact, canonical release-impact review reasons.

    Other fields drive checks and are never historical-citation exceptions.
    Canonical ASCII JSON lets equal encoded-length spaces preserve byte offsets,
    including escaped quotes and Unicode. No alternate/escaped path spelling or
    duplicate/unknown field can turn an operational pointer into prose.
    """
    value=json.loads(raw,object_pairs_hook=unique_pairs)
    strings=lambda v:isinstance(v,list) and all(isinstance(x,str) for x in v)
    if (not isinstance(value,dict) or set(value)!= {'format','upgrade','liveCheck','ciTests','reviews'}
            or value['format']!='pow-upgrade-impact-v1'
            or not all(isinstance(value[k],str) and value[k] for k in ('upgrade','liveCheck'))
            or not strings(value['ciTests']) or not isinstance(value['reviews'],list)
            or not 1<=len(value['reviews'])<=64):
        raise ValueError('Release impact citation document shape differs')
    if raw!=(json.dumps(value,indent=2)+'\n').encode():
        raise ValueError('Release impact citation document is not canonical JSON')
    for row in value['reviews']:
        if (not isinstance(row,dict) or set(row)!= {'targets','disposition','reason','evidence'}
                or not strings(row['targets']) or not row['targets']
                or row['disposition'] not in ('affected','compatible')
                or not isinstance(row['reason'],str) or not row['reason']
                or not strings(row['evidence'])):
            raise ValueError('Release impact citation review shape differs')
        row['reason']=' '*(len(json.dumps(row['reason']))-2)
    masked=(json.dumps(value,indent=2)+'\n').encode()
    if len(masked)!=len(raw):raise ValueError('Release impact citation byte offsets differ')
    return masked

def load_citation_review(binding,layout,protected,kind,candidates,approval_sha):
    if binding is None:return {}
    if kind not in ('cleanup','future-retention'):raise ValueError('Citation review cannot qualify source-preservation references')
    path=Path(binding['path'])
    if path.parent!=layout.evidence or not path.name.startswith('audit30-citation-review-') or path.suffix!='.json':raise ValueError('Citation review outside durable Audit30 evidence')
    value,h=read_json(path,binding['sha256'])
    expected_sources=[dict(path=r['path'],head=r['git']['head'],tree=r['git']['tree']) for r in protected['sources']]
    if value.get('schema')!='pow-audit30-historical-citation-review-v1' or value.get('host')!='77.42.91.106' or value.get('scopeApprovalSha256')!=approval_sha or value.get('operationKind')!=kind or value.get('candidatePaths')!=candidates or value.get('protectedSources')!=expected_sources:raise ValueError('Citation review scope/source/approval binding differs')
    evidence=value.get('reviewEvidence',[])
    if not evidence or len(evidence)>8 or len({r['path'] for r in evidence})!=len(evidence):raise ValueError('Citation semantic-review evidence missing/duplicated')
    for r in evidence:
        p=Path(r['path'])
        if p.parent!=layout.evidence or not p.name.startswith('audit30-') or p==path or hash_read(p,MAX_JSON)[0]!=r['sha256']:raise ValueError('Citation semantic-review evidence binding differs')
    sources={r['path']:r for r in expected_sources}
    for r in expected_sources:
        actual=source_pointers(Path(r['path']))
        if actual['head']!=r['head'] or actual['tree']!=r['tree']:raise ValueError('Reviewed protected source HEAD/tree changed')
    files=value.get('files',[])
    if not files or len(files)>64:raise ValueError('Citation review must enumerate bounded exact documents')
    out={}
    for r in files:
        source=sources.get(r.get('sourcePath'));relative=r.get('relativePath','');parts=relative.split('/')
        allowed=relative in ('OP_RETURN_INFRASTRUCTURE.md','release-impact.json') or len(parts)==2 and parts[0]=='audits' and re.fullmatch(r'[A-Za-z0-9._-]+\.(md|json)',parts[1])
        if source is None or not allowed:raise ValueError('Citation review file is not an allowed protected-source document')
        p=Path(source['path'])/relative
        if str(p) in out:raise ValueError('Duplicate reviewed citation document')
        sha,raw=hash_read(p,1024**2,True)
        blob=hashlib.sha1(b'blob '+str(len(raw)).encode()+b'\0'+raw).hexdigest()
        if sha!=r.get('sha256') or type(r.get('bytes')) is not int or len(raw)!=r['bytes'] or blob!=r.get('gitBlobSha1') or git_document_blob(Path(source['path']),relative,source['head'])!=blob:raise ValueError('Reviewed document bytes/Git blob differ')
        citations=r.get('citations',[])
        if not citations or len(citations)>1024:raise ValueError('Exact historical citation occurrences required')
        observed=path_occurrences(raw,candidates);declared=[]
        prose_mask=release_impact_reason_mask(raw) if relative=='release-impact.json' else None
        for c in citations:
            target=c.get('target');offset=c.get('byteOffset')
            if target not in candidates or type(offset) is not int or offset<0 or c.get('classification')!='historical-release-evidence':raise ValueError('Unreviewed citation target/offset/classification')
            start=raw.rfind(b'\n',0,offset)+1;end=raw.find(b'\n',offset);end=len(raw) if end<0 else end+1
            if raw[offset:offset+len(os.fsencode(target))]!=os.fsencode(target) or c.get('line')!=raw.count(b'\n',0,offset)+1 or c.get('lineSha256')!=hashlib.sha256(raw[start:end]).hexdigest():raise ValueError('Citation occurrence/context differs')
            if prose_mask is not None and prose_mask[offset:offset+len(os.fsencode(target))]!=b' '*len(os.fsencode(target)):
                raise ValueError('Release impact citation is outside a reviewed reason')
            declared.append((target,offset))
        if len(set(declared))!=len(declared) or sorted(declared)!=observed:raise ValueError('Citation review does not cover every exact occurrence')
        out[str(p)]=dict(r,sourceHead=source['head'],sourceTree=source['tree'])
    return out

def cleanup_prerequisite(path, expected, layout, approval_sha):
    value,h=read_json(path,expected)
    if value.get('schema')!='pow-audit30-ui-storage-progress-v1' or value.get('status')!='completed':raise ValueError('Completed Audit30 cleanup receipt required')
    intent,_=read_json(Path(value['intentPath']),value['intentSha256']);plan=intent.get('plan',{})
    validate_plan(plan,layout,'cleanup',approval_sha)
    if intent.get('planSha256')!=value.get('planSha256'):raise ValueError('Cleanup intent/result binding differs')
    wanted={r['path'] for r in layout.exact()}; rows=value.get('completed',[])
    if value.get('holdsAndMasksUnchanged') is not True or len(rows)!=40 or any(r.get('path')!=p['path'] or r.get('outcome')!='retired' or r.get('snapshotSha256')!=p['snapshot']['sha256'] for r,p in zip(rows,plan['delete'])):raise ValueError('Incomplete, reordered or unfenced cleanup progress cannot admit preservation')
    if any(os.path.lexists(p) for p in wanted):raise ValueError('A completed cleanup candidate reappeared')
    return dict(path=str(path),sha256=h,planSha256=value['planSha256'])

def reconciliation_state(layout,binding,approval_sha):
    if binding.get('sha256')!=RECONCILIATION_PINS['reviewManifest']:raise ValueError('Reconciliation review version pin differs')
    path=Path(binding['path'])
    if path.parent!=layout.evidence or not path.name.startswith('audit30-cleanup-reconciliation-review-') or path.suffix!='.json':raise ValueError('Reconciliation review outside durable evidence')
    review,_=read_json(path,binding['sha256'])
    if review.get('schema')!='pow-audit30-cleanup-reconciliation-review-v1' or review.get('host')!='77.42.91.106' or review.get('scopeApprovalSha256')!=approval_sha or review.get('classification')!='configured-logrotate-inode-replacement':raise ValueError('Wrong reconciliation authority')
    values={}
    for key in ('originalPlan','originalIntent','failedReceipt','originalController'):
        row=review.get(key,{})
        if set(row)!= {'path','sha256'} or row['sha256']!=RECONCILIATION_PINS[key]:raise ValueError('Reconciliation original version pin differs')
        p=Path(row['path'])
        if key=='originalController':
            if not p.is_relative_to(layout.evidence) or p.name!='ui-storage.py':raise ValueError('Original controller outside immutable private package')
            if hash_read(p,1024**2)[0]!=row['sha256']:raise ValueError('Original controller bytes differ')
        else:
            if p.parent!=layout.evidence or not p.name.startswith('audit30-'):raise ValueError('Original receipt outside durable evidence')
            values[key]=read_json(p,row['sha256'])[0]
    original=values['originalPlan'];intent=values['originalIntent'];failed=values['failedReceipt']
    validate_plan(original,layout,'cleanup',approval_sha)
    if 'reconciliation' in original or original['controllerSha256']!=RECONCILIATION_PINS['originalController'] or intent.get('schema')!='pow-audit30-ui-storage-intent-v1' or intent.get('status')!='approved-intent' or intent.get('plan')!=original or intent.get('planSha256')!=RECONCILIATION_PINS['originalPlan']:raise ValueError('Original intent/plan binding differs')
    prefix=failed.get('completed',[])
    if failed.get('schema')!='pow-audit30-ui-storage-progress-v1' or failed.get('status')!='failed' or failed.get('planSha256')!=RECONCILIATION_PINS['originalPlan'] or failed.get('intentPath')!=review['originalIntent']['path'] or failed.get('intentSha256')!=RECONCILIATION_PINS['originalIntent'] or failed.get('phase')!='immediate-before-retirement' or failed.get('currentPath')!=original['delete'][38]['path'] or failed.get('holdsAndMasksUnchanged') is not False or failed.get('missingHeldPaths')!=original['safeguards']['missingHeldPaths'] or len(prefix)!=38:raise ValueError('Original failed prefix authority differs')
    removed=collections.Counter()
    for completed,row in zip(prefix,original['delete']):
        if completed.get('path')!=row['path'] or completed.get('outcome')!='retired' or completed.get('snapshotSha256')!=row['snapshot']['sha256'] or not isinstance(completed.get('atUtc'),str) or os.path.lexists(row['path']):raise ValueError('Retired original prefix is unproven or reappeared')
        for entry in row['snapshot']['entries']:
            if entry['kind']=='file':removed[(entry['device'],entry['inode'])]+=1
    before=original['safeguards'];after=review.get('afterGuards',{})
    if set(after)!=set(before) or any(after[k]!=before[k] for k in before if k!='heldCensus') or len(after['heldCensus'])!=len(before['heldCensus']):raise ValueError('Hold/mask/missing/non-census reconciliation expansion')
    differences=[]
    for left,right in zip(before['heldCensus'],after['heldCensus']):
        if left==right:continue
        if not left.get('exists') or not right.get('exists') or {k:v for k,v in left.items() if k!='inode'}!={k:v for k,v in right.items() if k!='inode'} or type(right.get('inode')) is not int or right['inode']<=0:raise ValueError('Reconciliation is not an inode-only present-log rotation')
        differences.append(dict(guard='heldCensus',path=left['path'],expected=left,actual=right))
    def at(p):return str(layout.prefix/p.lstrip('/'))
    families=['auth.log','kern.log','syslog','ufw.log'];wanted={at('/var/log/'+family+suffix) for family in families for suffix in ['','.1',*['.'+str(n)+'.gz' for n in range(2,49)]]}
    if len(differences)!=196 or {r['path'] for r in differences}!=wanted or review.get('approvedDifference')!=differences:raise ValueError('Reconciliation must be exactly the reviewed 196/four-family delta')
    old={r['path']:r for r in before['heldCensus']};new={r['path']:r for r in after['heldCensus']}
    for family in families:
        base=at('/var/log/'+family)
        if old[base]['inode']!=new[base+'.1']['inode'] or any(old[base+'.'+str(n)+'.gz']['inode']!=new[base+'.'+str(n+1)+'.gz']['inode'] for n in range(2,48)):raise ValueError('Rotation inode chain differs')
    evidence=review.get('rotationEvidence',[])
    if len(evidence)!=1 or set(evidence[0])!= {'path','sha256'} or evidence[0]['sha256']!=RECONCILIATION_PINS['rotationEvidence']:raise ValueError('Configured rotation evidence pin differs')
    ep=Path(evidence[0]['path'])
    if ep.parent!=layout.evidence or not ep.name.startswith('audit30-') or ep==path or hash_read(ep,MAX_JSON)[0]!=evidence[0]['sha256']:raise ValueError('Configured rotation evidence bytes differ')
    configs=[dict(path=at(p),sha256=h) for p,h in ROTATION_CONFIG_PINS.items()]
    if review.get('rotationConfigFiles')!=configs or any(hash_read(Path(r['path']),1024**2)[0]!=r['sha256'] for r in configs):raise ValueError('Configured rotation authority changed')
    compare_guards(layout,after,[])
    return original,failed,review,removed

def create_reconciliation_plan(layout,approval_sha,binding):
    original,failed,review,removed=reconciliation_state(layout,binding,approval_sha)
    plan=json.loads(encoded(original));plan.update(atUtc=utc(),safeguards=review['afterGuards'],controllerSha256=hash_read(Path(__file__).resolve(),1024**2)[0],reconciliation=binding)
    verify_plan(plan,layout,removed,full=False)
    for row in plan['delete'][38:]:match_snapshot(snapshot(Path(row['path'])),row['snapshot'],removed)
    capacity(layout,'audit30-reconciliation-plan')
    admitted=load_citation_review(plan.get('citationReview'),layout,plan['protected'],'cleanup',[r['path'] for r in plan['delete']],approval_sha)
    plan['references']=references([r['path'] for r in plan['delete'][38:]],layout.refs+[Path(r['path']) for r in plan['protected']['sources']],reviewed_files=admitted)
    plan['limits']='Explicit reviewed original38-prefix reconciliation; only original two remaining sidecars may retire. Exact old/new log inode census and pinned configured rotation evidence are retained. No automatic resume, dynamic guard exemption, generic hold/mask or capacity change.'
    return plan

def create_plan(layout, kind, approval_sha, policy_scope=None, prerequisite=None, inverse_receipt=None,citation_review=None):
    model=MONTHLY_ROTATING_LOG_GUARD_MODEL if kind=='future-retention' and approval_sha==REPAIR_APPROVAL_SHA else None
    cache={}; protected=protected_pair(layout,cache); guards,review=safeguards(layout,model=model)
    plan=dict(schema='pow-audit30-exact-ui-storage-plan-v1',kind=kind,host='77.42.91.106',atUtc=utc(),scopeApprovalSha256=approval_sha,safeguards=guards,protected=protected,delete=[],moves=[],policyScope=policy_scope,capacityHelperSha256=hash_read(layout.capacity,1024**2)[0],controllerSha256=hash_read(Path(__file__).resolve(),1024**2)[0])
    if model is not None:plan['heldLogObservations']=rotating_log_observations(layout,guards)
    if kind in ('cleanup','future-retention'):
        rows=layout.exact() if kind=='cleanup' else policy_scope['eligible']
        keep={protected[k]['path'] for k in ('current','previous')}|{r['path'] for r in protected['sources']}|{str(layout.archives/protected[k]['fields']['archive_name'])+s for k in ('current','previous') for s in ('','.sha256','.provenance')}
        if any(r['path'] in keep for r in rows):raise ValueError('Cleanup includes retained current/prior dependency')
        plan['heldBoundaries']=held_boundary([r['path'] for r in rows],review,layout)
        passed={protected[k]['passthroughSha256'] for k in ('current','previous')}
        for row in rows:
            p=Path(row['path']); r=dict(row)
            if row['kind']=='rollback-root':
                proof=release_proof(p,layout,cache)
                if proof['passthroughSha256'] not in passed:raise ValueError('Unique non-release rollback content')
                r['release']=proof; r['snapshot']=proof['snapshot']
            else:r['snapshot']=snapshot(p)
            plan['delete'].append(r)
        for row in rows:
            if row['kind']!='managed-release-archive':continue
            p=Path(row['path'])
            if str(p) not in cache:
                admitted = next((r for r in (policy_scope or {}).get('qualifiedArchiveProofs',[]) if r['path']==str(p)),None)
                if kind!='future-retention' or approval_sha!=REPAIR_APPROVAL_SHA or admitted is None:
                    raise ValueError('No verified retained/candidate root proves archive recovery equivalence')
                actual = standalone_archive_proof(p)
                if actual != admitted:raise ValueError('Qualified standalone archive changed')
                cache[str(p)] = actual
    elif kind in ('preserve-sources','inverse-preservation'):
        if kind=='preserve-sources':
            if not prerequisite:raise ValueError('Completed exact cleanup prerequisite required')
            plan['cleanupPrerequisite']=cleanup_prerequisite(Path(prerequisite['path']),prerequisite['sha256'],layout,approval_sha)
        else:
            if not inverse_receipt:raise ValueError('Preservation receipt required for inverse plan')
            value,h=read_json(Path(inverse_receipt['path']),inverse_receipt['sha256'])
            if value.get('schema')!='pow-audit30-ui-storage-progress-v1' or value.get('status') not in ('partial','failed','completed'):raise ValueError('Invalid preservation receipt')
            intent,_=read_json(Path(value['intentPath']),value['intentSha256']);original=intent['plan']
            validate_plan(original,layout,'preserve-sources',approval_sha)
            if intent['planSha256']!=value['planSha256']:raise ValueError('Inverse intent/result binding differs')
            plan['inverseReceipt']=dict(path=inverse_receipt['path'],sha256=h)
        keep={r['path'] for r in protected['sources']}
        mappings=layout.moves() if kind=='preserve-sources' else [dict(source=r['target'],target=r['source']) for r in layout.moves()]
        for row in mappings:
            p=Path(row['source']); q=Path(row['target'])
            if kind=='inverse-preservation' and not os.path.lexists(p):
                if not os.path.lexists(q):raise ValueError('Inverse mapping has neither source nor target')
                continue  # A partial preservation may leave later originals untouched.
            if str(p) in keep or os.path.lexists(q):raise ValueError('Protected source or existing preservation target')
            held_boundary([str(p),str(q)],review,layout)
            # Internal relative symlinks remain valid after a whole-directory rename.
            meta=source_pointers(p)
            if not meta['head'].startswith(p.name.split('-')[3]):raise ValueError('Source commit/name differs')
            fp=snapshot(p,links=True)
            if kind=='inverse-preservation':
                before=next(r['snapshot'] for r in original['moves'] if r['target']==str(p));match_snapshot(fp,before,relocation=True)
            plan['moves'].append(dict(row,git=meta,snapshot=fp,allocatedBytes=int(subprocess.check_output(['/usr/bin/du','-x','-s','-B1',str(p)],timeout=30).split()[0])))
    else:raise ValueError('Unsupported operation')
    paths=[r['path'] for r in plan['delete']]+[r['source'] for r in plan['moves']]
    plan['citationReview']=citation_review
    admitted=load_citation_review(citation_review,layout,protected,kind,[r['path'] for r in plan['delete']],approval_sha)
    plan['references']=references(paths,layout.refs+[Path(r['path']) for r in protected['sources']],reviewed_files=admitted)
    plan['archives']=list(cache.values())
    plan['limits']='Exact snapshots and bounded pointer scan; unresolved held absences remain reported, never exempted. Existing capacities/hold/masks must stay unchanged.'
    return plan

# These four objects were the verified rollback release on November 3. The
# paths stay reserved after the active current/prior pair advances.
PRESERVED_FALLBACK_PREDECESSOR = 'c3969c39c2b2-20261101T051206Z'
PRESERVED_FALLBACK_INTRODUCER = '54088ca155bc-20261103T032112Z'

def preserved_fallback_paths(layout):
    root = layout.roots / ('proofofwork-www-pre-' + PRESERVED_FALLBACK_INTRODUCER)
    archive = layout.archives / ('proofofwork-ui-release-' + PRESERVED_FALLBACK_PREDECESSOR + '.tgz')
    return [str(root), *(str(archive) + suffix for suffix in ('', '.sha256', '.provenance'))]


# Exact additive in-place hold. No expiry, release operation, or authority to
# retire any later pair. Existing fallback remains a separate obligation.
PRESERVED_1042_PREDECESSOR = '1042efea2aa1-20261112T074918Z'
PRESERVED_1042_INTRODUCER = 'e2669bc1fd32-20261112T163804Z'

def preserved_1042_paths(layout):
    root = layout.roots / ('proofofwork-www-pre-' + PRESERVED_1042_INTRODUCER)
    archive = layout.archives / ('proofofwork-ui-release-' + PRESERVED_1042_PREDECESSOR + '.tgz')
    return [str(root), *(str(archive) + suffix for suffix in ('', '.sha256', '.provenance'))]


RETIRED_PAIR = {'current': '064b6991ae2a-20261114T020148Z',
                'previous': 'e2669bc1fd32-20261112T163804Z'}
# Ordinary rotations are separate from the immutable historical retirement pair.
# Adding one exact predecessor pair grants no authority to later pairs.
REVIEWED_RETIRED_PAIRS = (
    (RETIRED_PAIR['current'], RETIRED_PAIR['previous']),
    ('a2a7be66bf49-20261115T031513Z', '064b6991ae2a-20261114T020148Z'),
    ('d5075ab88cdc-20261115T185350Z', 'a2a7be66bf49-20261115T031513Z'),
    # Proposed successor scope: live installation/rotation awaits explicit owner approval.
    ('c22e585baa9d-20261116T013245Z', 'd5075ab88cdc-20261115T185350Z'),
    # Exact R3/C successor forecast only; no installation or deletion authority.
    ('1996225ce530-20261116T190348Z', 'c22e585baa9d-20261116T013245Z'),
    # Exact a4d2/R3 successor forecast only; no installation or deletion authority.
    ('a4d2d88cd0b0-20261117T045327Z', '1996225ce530-20261116T190348Z'),
    # Exact Boost successor forecast; installation is not deletion authority.
    ('9f18a0ce7032-20261118T004519Z', 'a4d2d88cd0b0-20261117T045327Z'),
    # Expanded Liquidity publication forecast for this predecessor pair only.
    ('2084747c3f8c-20261118T181547Z', '9f18a0ce7032-20261118T004519Z'),
    # Larger List row fix publication forecast for this predecessor pair only.
    ('9b202c66062b-20261204T223002Z', '2084747c3f8c-20261118T181547Z'),
    # Summary build split publication forecast for this predecessor pair only.
    ('11996fcd6b07-20261206T010816Z', '9b202c66062b-20261204T223002Z'),
    # Pending-rejection logging publication forecast for this predecessor pair only.
    ('c85ec47a20f8-20261207T144725Z', '11996fcd6b07-20261206T010816Z'),
    # Display read and Growth axis publication forecast for this predecessor pair only.
    ('5eb858da501b-20261208T004545Z', 'c85ec47a20f8-20261207T144725Z'),
    ('d15ad994f8f7-20261208T221957Z', '5eb858da501b-20261208T004545Z'),
    ('bffb1db58e8a-20261210T095302Z', 'd15ad994f8f7-20261208T221957Z'),
    ('dfc6a98a4de6-20261211T041635Z', 'bffb1db58e8a-20261210T095302Z'),
    ('0b5182fbb954-20261212T022750Z', 'a2f7de9792d6-20261211T202413Z'),
)
RETIREMENT_BASE = '/var/backups/proofofwork-ui'
RETIREMENT_EVIDENCE = RETIREMENT_BASE + '/cleanup-evidence/older-backup-retirement-6fd05dc1e04e'


def retired_payload_proof(proof):
    """Check the exact historical scope; installed Runtime authenticates its bytes."""
    if not isinstance(proof, dict):
        return False
    paths = [RETIREMENT_BASE + '/' + path for path in (
        'releases/proofofwork-ui-release-1042efea2aa1-20261112T074918Z.tgz',
        'rollback-roots/proofofwork-www-pre-e2669bc1fd32-20261112T163804Z',
        'releases/proofofwork-ui-release-c3969c39c2b2-20261101T051206Z.tgz',
        'rollback-roots/proofofwork-www-pre-54088ca155bc-20261103T032112Z')]
    receipt = proof.get('receipt')
    return (set(proof) == {'model', 'proposalSha256', 'receipt', 'receiptSha256',
                          'journalHeadSha256', 'policyCodeSha256', 'retiredPayloadPaths',
                          'retirementRetainedPair', 'sourceIndex', 'recoveryVerification'}
            and proof['model'] == 'intentionally-retired-payloads-retained-evidence-v1'
            and proof['proposalSha256'] == '6fd05dc1e04e6fbcab293683c5a0d10d184ff0bd83039a66d7f2c7ec53161004'
            and proof['retiredPayloadPaths'] == paths and proof['retirementRetainedPair'] == RETIRED_PAIR
            and proof['sourceIndex'] == {
                'path': RETIREMENT_BASE + '/cleanup-evidence/audit30-policy-admission-index-ordinary-064b6991ae2a-20261114T020148Z.json',
                'sha256': '5a7b025d95cd55a2b40f2a69b0189b74d75484ff237bac327f920a6b2a231c54'}
            and proof['recoveryVerification'] == 'isolated-static-only'
            and isinstance(receipt, dict) and set(receipt) == {'path', 'sha256'}
            and receipt['path'] == RETIREMENT_EVIDENCE + '/completed.json'
            and receipt['sha256'] == proof['receiptSha256']
            and all(isinstance(proof[k], str) and re.fullmatch('[a-f0-9]{64}', proof[k])
                    for k in ('receiptSha256', 'journalHeadSha256', 'policyCodeSha256')))


def reviewed_forecast(rule):
    if not isinstance(rule, dict):
        return False
    if rule.get('model') == 'private-stage-zero-retirement-v1':
        return rule.get('wouldRetire') == []
    if 'verifiedRetiredPayloads' in rule:
        pair = rule.get('previousPair')
        approved = next(({'current': current, 'previous': previous}
                         for current, previous in REVIEWED_RETIRED_PAIRS
                         if pair == {'current': current, 'previous': previous}), None)
        if approved is None:
            return False
        archive = RETIREMENT_BASE + '/releases/proofofwork-ui-release-' + approved['previous'] + '.tgz'
        paths = sorted([archive + suffix for suffix in ('', '.sha256', '.provenance')] +
                       [RETIREMENT_BASE + '/rollback-roots/proofofwork-www-pre-' + approved['current']])
        return (rule.get('model') == 'private-stage-reviewed-retirement-v1'
                and rule.get('wouldRetire') == paths
                and retired_payload_proof(rule['verifiedRetiredPayloads'])
                and rule.get('preservedFallback') is None and rule.get('preservedRelease1042') is None)
    # Exact user-reviewed transitions only; never infer authority for the next pair.
    pair = rule.get('previousPair')
    approved = (
        ('69c31f4e1dcd-20261109T051556Z', '54088ca155bc-20261103T032112Z'),
        ('d4eeffaf28f1-20261109T160000Z', '69c31f4e1dcd-20261109T051556Z'),
        ('d9fa69d9e1e4-20261110T210615Z', 'd4eeffaf28f1-20261109T160000Z'),
        ('037f8db7edcc-20261111T182211Z', 'd9fa69d9e1e4-20261110T210615Z'),
        ('7eaad7ffc096-20261112T014141Z', '037f8db7edcc-20261111T182211Z'),
        ('1042efea2aa1-20261112T074918Z', '7eaad7ffc096-20261112T014141Z'),
    )
    match = next(((current, previous) for current, previous in approved
                  if pair == {'current': current, 'previous': previous}), None)
    if match is None:
        return False
    outgoing, predecessor = match
    archive = '/var/backups/proofofwork-ui/releases/proofofwork-ui-release-' + predecessor + '.tgz'
    paths = sorted([archive, archive + '.sha256', archive + '.provenance',
                    '/var/backups/proofofwork-ui/rollback-roots/proofofwork-www-pre-' + outgoing])
    hold = rule.get('preservedFallback') or {}
    return (rule.get('model') == 'private-stage-reviewed-retirement-v1'
            and rule.get('previousPair') == {'current': outgoing, 'previous': predecessor}
            and rule.get('wouldRetire') == paths and bool(hold.get('snapshotSha256'))
            and set(paths).isdisjoint(hold['snapshotSha256']))


WALLET_PRESERVATION_RELEASE = 'a2f7de9792d6-20261211T202413Z'
WALLET_PRESERVATION_PRIOR = 'dfc6a98a4de6-20261211T041635Z'
WALLET_PRESERVATION_OLDER = 'bffb1db58e8a-20261210T095302Z'
WALLET_PRESERVATION_ADMISSIONS = {
    WALLET_PRESERVATION_OLDER: 'b146a7949dccbb600205acc3e915699879be416a6be902fe69356f1ce08ecb20',
    WALLET_PRESERVATION_PRIOR: 'c4b2d74b177f124e78001301e00315e0dab8c72fdb541ec79f0b0a1e66ef9262',
}


def wallet_preservation_group(layout, release, successor):
    archive = str(layout.archives / ('proofofwork-ui-release-' + release + '.tgz'))
    return {archive + suffix for suffix in ('', '.sha256', '.provenance')} | {
        str(layout.roots / ('proofofwork-www-pre-' + successor)),
    }


def wallet_preservation_paths(layout):
    return (wallet_preservation_group(layout, WALLET_PRESERVATION_OLDER, WALLET_PRESERVATION_PRIOR) |
            wallet_preservation_group(layout, WALLET_PRESERVATION_PRIOR, WALLET_PRESERVATION_RELEASE))


def wallet_retirement_paths(plan, layout):
    """Bind an exact zero-action completion to the authentic original forecast."""
    scope = plan.get('policyScope') or {}
    hold = (scope.get('historicalPayloadHolds') or {}).get('walletPublicationPreservation')
    reconciled = 'walletPublicationPreservation' in plan
    if hold is not None or reconciled:
        if not isinstance(hold, dict) or set(hold) != {'model', 'introducedBy', 'admissions', 'snapshotSha256'}:
            raise ValueError('Missing exact Wallet publication hold')
        admissions, snapshots = hold['admissions'], hold['snapshotSha256']
        if (hold['model'] != 'wallet-publication-preservation-v1'
                or hold['introducedBy'] != WALLET_PRESERVATION_RELEASE
                or not isinstance(admissions, dict)
                or set(admissions) != set(WALLET_PRESERVATION_ADMISSIONS) | {WALLET_PRESERVATION_RELEASE}
                or any(admissions[k] != v for k, v in WALLET_PRESERVATION_ADMISSIONS.items())
                or not isinstance(admissions[WALLET_PRESERVATION_RELEASE], str)
                or not SHA.fullmatch(admissions[WALLET_PRESERVATION_RELEASE])
                or not isinstance(snapshots, dict) or set(snapshots) != wallet_preservation_paths(layout)
                or not all(isinstance(value, str) and SHA.fullmatch(value) for value in snapshots.values())):
            raise ValueError('Wallet publication hold scope differs')
    binding = plan.get('privateStageRetention', {})
    rule = binding.get('forecast', {})
    if not reconciled:
        return rule.get('wouldRetire')
    protected = plan['protected']
    pair = {key: protected[key]['fields']['release_id'] for key in ('current', 'previous')}
    if (plan.get('kind') != 'future-retention'
            or plan['walletPublicationPreservation'] != hold
            or pair != {'current': WALLET_PRESERVATION_RELEASE, 'previous': WALLET_PRESERVATION_PRIOR}
            or binding.get('releasePlanSha256') != '3df873ecfc6366747ceec06ccac510bde2da2e1b9d92add51466fccdfdca70bb'
            or binding.get('publicationReceiptSha256') != '4cb4c5fd1cbadc5915f2cacb8f5020ad92a285016fa4438b6ee3310b46daebfc'
            or rule.get('index') != {
                'path': str(layout.evidence / ('audit30-policy-admission-index-ordinary-' + WALLET_PRESERVATION_PRIOR + '.json')),
                'sha256': '2ac4f1b43d047ff6e9c29815d48f0ea192b2c58eceb36c1816a235202725dab0',
            }
            or rule.get('stateSha256') != 'e1c218fa4ca2d833cb8709e181afd923a860e5766b11ff67dd07c3f679bc6fa2'
            or rule.get('releaseId') != WALLET_PRESERVATION_RELEASE
            or rule.get('previousPair') != {'current': WALLET_PRESERVATION_PRIOR, 'previous': WALLET_PRESERVATION_OLDER}
            or rule.get('model') != 'private-stage-reviewed-retirement-v1'
            or rule.get('wouldRetire') != sorted(wallet_preservation_group(
                layout, WALLET_PRESERVATION_OLDER, WALLET_PRESERVATION_PRIOR))
            or not reviewed_forecast(rule) or plan['delete'] != [] or plan['moves'] != []
            or scope.get('eligible') != []):
        raise ValueError('Wallet preservation reconciliation differs from the exact zero-action scope')
    return []


def validate_plan(plan,layout,kind,approval_sha):
    if plan.get('schema')!='pow-audit30-exact-ui-storage-plan-v1' or plan.get('host')!='77.42.91.106' or plan.get('kind')!=kind or plan.get('scopeApprovalSha256')!=approval_sha:raise ValueError('Wrong or forged operation plan')
    if guard_model(plan['safeguards']) is not None and (kind!='future-retention' or approval_sha!=REPAIR_APPROVAL_SHA):
        raise ValueError('Rotating log guard requires approved repair scope')
    protected=plan['protected'];current=protected['current'];previous=protected['previous']
    if current['path']!=str(layout.live) or previous['path']!=str(layout.roots/('proofofwork-www-pre-'+current['fields']['release_id'])) or current['fields']['release_id']==previous['fields']['release_id']:raise ValueError('Protected live/immediate-prior paths differ')
    if len(protected['sources']) != 2 or any(Path(source['path']) not in source_locations(layout, release['fields']['release_id']) for source,release in zip(protected['sources'],(current,previous))):
        raise ValueError('Protected source dependency paths differ')
    for r in [current,previous,*protected['sources']]:
        if r['snapshot']['path']!=r['path'] or digest(r['snapshot']['entries'])!=r['snapshot']['sha256']:raise ValueError('Malformed protected snapshot')
    if kind=='cleanup':
        observed=[{k:r[k] for k in ('path','kind')} for r in plan['delete']]
        if observed!=layout.exact() or plan['moves']:raise ValueError('Expanded, reordered or partial 40-path scope')
        if 'reconciliation' in plan:
            binding=plan['reconciliation']
            if not isinstance(binding,dict) or set(binding)!= {'path','sha256'} or not SHA.fullmatch(binding['sha256']):raise ValueError('Invalid explicit reconciliation binding')
    elif kind=='preserve-sources':
        if [{k:r[k] for k in ('source','target')} for r in plan['moves']]!=layout.moves() or plan['delete']:raise ValueError('Expanded/partial preservation scope')
    elif kind=='inverse-preservation':
        permitted=[dict(source=r['target'],target=r['source']) for r in layout.moves()]
        observed=[{k:r[k] for k in ('source','target')} for r in plan['moves']]
        if plan['delete'] or not observed or len({r['source'] for r in observed})!=len(observed) or any(r not in permitted for r in observed):raise ValueError('Expanded inverse preservation scope')
    elif kind=='future-retention':
        if plan['delete']!=[] and [{k:r[k] for k in ('path','kind')} for r in plan['delete']]!=plan['policyScope']['eligible']:raise ValueError('Future admission scope differs')
        if plan['moves']:raise ValueError('Future policy cannot relocate sources')
    else:raise ValueError('Unsupported plan kind')
    held = [Path(p) for p in preserved_fallback_paths(layout) + preserved_1042_paths(layout)]
    held.extend(Path(p) for p in wallet_preservation_paths(layout))
    retirement_paths = wallet_retirement_paths(plan, layout)
    targets = [Path(r['path']) for r in plan['delete']]
    targets.extend(Path(r[k]) for r in plan['moves'] for k in ('source','target'))
    if any(p == h or p in h.parents or h in p.parents for p in targets for h in held):
        raise ValueError('Storage action intersects the preserved fallback')
    if (kind == 'future-retention' and (plan['policyScope'] or {}).get('preservedFallback') and
            (targets or plan['policyScope']['eligible'])):
        rule = plan.get('privateStageRetention', {}).get('forecast', {})
        if (not reviewed_forecast(rule) or plan['moves']
                or sorted(str(p) for p in targets) != rule['wouldRetire']
                or rule.get('releaseId') != current['fields']['release_id']
                or rule['previousPair']['current'] != previous['fields']['release_id']
                or rule['preservedFallback'] != plan['policyScope']['preservedFallback']):
            raise ValueError('Preserved fallback lifecycle permits only reviewed retirement')
    if kind == 'future-retention' and (plan['policyScope'] or {}).get('verifiedRetiredPayloads') is not None:
        scope = plan['policyScope']
        rule = plan.get('privateStageRetention', {}).get('forecast', {})
        if (not reviewed_forecast(rule) or not retired_payload_proof(scope['verifiedRetiredPayloads'])
                or rule.get('verifiedRetiredPayloads') != scope['verifiedRetiredPayloads']
                or scope.get('preservedFallback') is not None or scope.get('preservedRelease1042') is not None
                or sorted(str(p) for p in targets) != retirement_paths or plan['moves']
                or rule.get('releaseId') != current['fields']['release_id']
                or rule.get('previousPair', {}).get('current') != previous['fields']['release_id']):
            raise ValueError('Retired-payload lifecycle permits only its exact reviewed ordinary retirement')
    if len({r['path'] for r in plan['delete']})!=len(plan['delete']):raise ValueError('Duplicate deletion path')
    citation=plan.get('citationReview')
    if citation is not None and (kind not in ('cleanup','future-retention') or not isinstance(citation,dict) or set(citation)!= {'path','sha256'} or not SHA.fullmatch(citation['sha256'])):raise ValueError('Invalid citation-review plan binding')
    for row in plan['delete']+plan['moves']:
        fp=row['snapshot']
        if fp['path']!=row.get('path',row.get('source')) or digest(fp['entries'])!=fp['sha256']:raise ValueError('Malformed candidate snapshot')


def sync_dir(path):
    fd=os.open(path,os.O_RDONLY|os.O_DIRECTORY|os.O_NOFOLLOW)
    try:os.fsync(fd)
    finally:os.close(fd)

def durable(path,value):
    safe(path.parent,True)
    fd=os.open(path,os.O_WRONLY|os.O_CREAT|os.O_EXCL|os.O_NOFOLLOW,0o600)
    with os.fdopen(fd,'wb') as f:f.write(encoded(value)+b'\n');f.flush();os.fsync(f.fileno())
    sync_dir(path.parent)

def rename_no_replace(source,target):
    """Linux atomic rename; never degrade to a check followed by overwriting rename."""
    libc=ctypes.CDLL(None,use_errno=True)
    if not hasattr(libc,'renameat2'):raise ValueError('Atomic no-replace rename unavailable')
    function=libc.renameat2;function.argtypes=[ctypes.c_int,ctypes.c_char_p,ctypes.c_int,ctypes.c_char_p,ctypes.c_uint];function.restype=ctypes.c_int
    left=os.open(source.parent,os.O_RDONLY|os.O_DIRECTORY|os.O_NOFOLLOW);right=os.open(target.parent,os.O_RDONLY|os.O_DIRECTORY|os.O_NOFOLLOW)
    try:
        if os.fstat(left).st_dev!=os.fstat(right).st_dev:raise ValueError('Cross-filesystem rename refused')
        if function(left,os.fsencode(source.name),right,os.fsencode(target.name),1)!=0:
            code=ctypes.get_errno();raise OSError(code,os.strerror(code))
        os.fsync(left);os.fsync(right)
    finally:os.close(left);os.close(right)

def capacity(layout,phase,additional_bytes=8*1024**2,scratch_bytes=0,retirement=False):
    # Preserve installed reserve/scratch/inode protections; no prospective recovery credit.
    safe(layout.capacity,False)
    if retirement:
        if phase!='audit30-retirement-evidence' or scratch_bytes or additional_bytes<=0:
            raise ValueError('Ordinary retirement evidence requires its exact phase and positive bound')
        if additional_bytes<=32*1024**2:
            subprocess.run(['/usr/bin/python3','-I','-B',str(layout.capacity),'check-retirement','--path',str(layout.evidence)],check=True,timeout=60,capture_output=True)
        else:
            # Large complete proofs use normal fixed-budget admission, charged
            # to the evidence pool. They never expand the retirement exception.
            subprocess.run(['/usr/bin/python3','-I','-B',str(layout.capacity),'check','--path',str(layout.evidence),'--additional-bytes',str(additional_bytes),'--additional-inodes','128','--phase',phase],check=True,timeout=60,capture_output=True)
            subprocess.run(['/usr/bin/python3','-I','-B',str(layout.capacity),'check-scratch','--path',str(layout.scratch),'--additional-bytes','0','--phase',phase],check=True,timeout=60,capture_output=True)
        return
    subprocess.run(['/usr/bin/python3','-I','-B',str(layout.capacity),'check','--path',str(layout.scratch),'--additional-bytes',str(additional_bytes),'--additional-inodes','256','--phase',phase],check=True,timeout=60,capture_output=True)
    subprocess.run(['/usr/bin/python3','-I','-B',str(layout.capacity),'check-scratch','--path',str(layout.scratch),'--additional-bytes',str(scratch_bytes),'--phase',phase],check=True,timeout=60,capture_output=True)

def compare_guards(layout,expected,paths):
    actual,_=safeguards(layout,model=guard_model(expected))
    # Held parents survive; expected metadata intentionally omits directory timestamps/counts.
    if actual!=expected:raise ValueError('Hold bytes, masks or held-path census changed')

def resources(layout):
    v=os.statvfs(layout.scratch)
    allocated=int(subprocess.check_output(['/usr/bin/du','-x','-s','-B1',str(layout.scratch)],timeout=120).split()[0])
    return dict(atUtc=utc(),availableRootBytes=v.f_bavail*v.f_frsize,availableInodes=v.f_favail,scratchAllocatedBytes=allocated,scratchMaximumBytes=5*1024**3,scratchHeadroomBytes=5*1024**3-allocated,qualification='Observed filesystem endpoints include concurrent background writes and new durable evidence; retirement recovery is not the sum of hardlinked apparent sizes. Preservation reclassifies allocation and does not free root bytes.')

def require_execution_lock(lock_fd,layout,expected=None):
    """Observe an already-held Linux flock; never acquire or repair a lock gap."""
    if not isinstance(lock_fd,int) or isinstance(lock_fd,bool) or lock_fd<0:raise ValueError('Explicit live deployment lock descriptor required')
    opened=os.fstat(lock_fd);named=safe(layout.lock,False)
    binding=dict(fd=lock_fd,identity=identity(opened))
    if opened.st_nlink!=1 or identity(opened)!=identity(named) or expected is not None and binding!=expected:
        raise ValueError('Deployment lock descriptor or pathname changed')
    with open('/proc/self/fdinfo/'+str(lock_fd)) as stream:raw=stream.read(16385)
    if len(raw)>16384:raise ValueError('Deployment lock descriptor evidence bound exceeded')
    locks=[line.split() for line in raw.splitlines() if line.startswith('lock:')]
    key=(os.major(opened.st_dev),os.minor(opened.st_dev),opened.st_ino)
    if len(locks)!=1 or len(locks[0])!=9 or locks[0][2:6]!=['FLOCK','ADVISORY','WRITE',str(os.getpid())] or locks[0][7:]!=['0','EOF']:
        raise ValueError('Deployment lock is not continuously held by this process')
    device=locks[0][6].split(':')
    if len(device)!=3 or (int(device[0],16),int(device[1],16),int(device[2]))!=key:
        raise ValueError('Deployment lock inode evidence differs')
    return binding

def verify_plan(plan,layout,removed=None,full=True,_protected_guard=None):
    removed=removed or {}
    if _protected_guard is not None:
        require_execution_lock(_protected_guard['lock']['fd'],layout,_protected_guard['lock'])
    if 'reconciliation' in plan:
        original,failed,review,reconstructed=reconciliation_state(layout,plan['reconciliation'],plan['scopeApprovalSha256'])
        if plan['kind']!='cleanup' or any(plan[k]!=original[k] for k in ('delete','moves','protected','archives','heldBoundaries','citationReview','capacityHelperSha256','policyScope')) or plan['safeguards']!=review['afterGuards']:raise ValueError('Reconciliation expanded or rewrote original proof/scope')
        if not removed:removed=reconstructed
        if full:
            for row in plan['delete'][38:]:match_snapshot(snapshot(Path(row['path'])),row['snapshot'],removed)
        full=False  # Original retired prefix is proven by its exact immutable intent/result.
    compare_guards(layout,plan['safeguards'],[])
    if hash_read(layout.capacity,1024**2)[0]!=plan['capacityHelperSha256']:raise ValueError('Installed capacity helper changed')
    if hash_read(Path(__file__).resolve(),1024**2)[0]!=plan['controllerSha256']:raise ValueError('Controller version changed since exact plan')
    if plan['kind']=='preserve-sources':cleanup_prerequisite(Path(plan['cleanupPrerequisite']['path']),plan['cleanupPrerequisite']['sha256'],layout,plan['scopeApprovalSha256'])
    paths=[r['path'] for r in plan['delete'] if os.path.lexists(r['path'])]+[r['source'] for r in plan['moves'] if os.path.lexists(r['source'])]
    admitted=load_citation_review(plan.get('citationReview'),layout,plan['protected'],plan['kind'],[r['path'] for r in plan['delete']],plan['scopeApprovalSha256'])
    references(paths,layout.refs+[Path(r['path']) for r in plan['protected']['sources']],reviewed_files=admitted)
    protected=plan['protected']; cache={}; guarded=[]
    if _protected_guard is not None:
        if (full or _protected_guard['plan'] is not plan or plan['kind']!='future-retention'
                or plan['scopeApprovalSha256']!=REPAIR_APPROVAL_SHA or plan['moves'] or 'reconciliation' in plan):
            raise ValueError('Transaction-local proof reuse is limited to ordinary retirement')
        for row in _protected_guard['snapshots']:
            observed=guard_snapshot(row['snapshot']['path'],row['snapshot'],removed,
                                    _protected_guard['removed'],links=row['links'])
            guarded.append(dict(snapshot=observed,links=row['links']))
    else:
        for k in ('current','previous'):
            expected=protected[k]; actual=release_proof(Path(expected['path']),layout,cache)
            if actual['fields']!=expected['fields']:raise ValueError('Current/prior release changed')
            match_snapshot(actual['snapshot'],expected['snapshot'],removed)
            guarded.append(dict(snapshot=actual['snapshot'],links=False))
            retained_archive=cache[str(layout.archives/expected['fields']['archive_name'])]
            archived=next((r for r in plan['archives'] if r['path']==retained_archive['path']),None)
            if archived is None:raise ValueError('Retained archive snapshot absent from frozen plan')
            match_snapshot(retained_archive['snapshot'],archived['snapshot'],removed)
            guarded.append(dict(snapshot=retained_archive['snapshot'],links=False))
            if [r['path'] for r in retained_archive['sidecars']]!=[r['path'] for r in archived['sidecars']]:raise ValueError('Retained archive sidecar scope differs')
            for observed,frozen in zip(retained_archive['sidecars'],archived['sidecars']):
                match_snapshot(observed,frozen,removed);guarded.append(dict(snapshot=observed,links=False))
        for r in protected['sources']:
            observed=snapshot(Path(r['path']),links=True);match_snapshot(observed,r['snapshot'],removed)
            guarded.append(dict(snapshot=observed,links=True))
    if full:
        for r in plan['delete']:
            match_snapshot(snapshot(Path(r['path'])),r['snapshot'],removed)
            if r['kind']=='rollback-root':
                proof=release_proof(Path(r['path']),layout,cache)
                if proof['fields']!=r['release']['fields']:raise ValueError('Candidate provenance changed')
        for r in plan['moves']:
            source_pointers(Path(r['source']));match_snapshot(snapshot(Path(r['source']),links=True),r['snapshot'])
        for r in plan['archives']:
            match_snapshot(snapshot(Path(r['path'])),r['snapshot'],removed)
            for s in r['sidecars']:match_snapshot(snapshot(Path(s['path'])),s,removed)
    result=dict(plan=plan,snapshots=guarded,removed=dict(removed))
    if _protected_guard is not None:
        result['lock']=require_execution_lock(_protected_guard['lock']['fd'],layout,_protected_guard['lock'])
    return result

@contextlib.contextmanager
def graceful_termination():
    previous={}
    def interrupted(number,frame):raise InterruptedError('Graceful termination signal '+str(number))
    for number in (signal.SIGTERM,signal.SIGHUP,signal.SIGINT):
        previous[number]=signal.signal(number,interrupted)
    try:yield
    finally:
        for number,handler in previous.items():signal.signal(number,handler)

def execute(plan,plan_sha,layout,apply=False,*,lock_fd=None):
    if not apply:return execute_impl(plan,plan_sha,layout,False)
    with graceful_termination():return execute_impl(plan,plan_sha,layout,True,lock_fd=lock_fd)

def execute_impl(plan,plan_sha,layout,apply=False,*,lock_fd=None):
    reuse_protected=(apply and lock_fd is not None and plan['kind']=='future-retention'
                     and plan['scopeApprovalSha256']==REPAIR_APPROVAL_SHA and not plan['moves'] and 'reconciliation' not in plan)
    execution_lock=require_execution_lock(lock_fd,layout) if reuse_protected else None
    protected_guard=verify_plan(plan,layout)
    if reuse_protected:protected_guard['lock']=require_execution_lock(lock_fd,layout,execution_lock)
    if not apply:return dict(status='verified',planSha256=plan_sha,productionMutation=False,missingHeldPaths=plan['safeguards']['missingHeldPaths'])
    if not shutil.rmtree.avoids_symlink_attacks:raise ValueError('Descriptor-based rmtree unavailable')
    evidence_bound=max(8*1024**2,len(encoded(plan))*(4+2*len(plan['moves']))+len(plan['delete'])*4096)
    safe(layout.evidence,True)
    if plan['kind']=='future-retention' and plan['scopeApprovalSha256']==REPAIR_APPROVAL_SHA and not plan['moves']:
        if len(plan['delete'])+3>128:raise ValueError('Ordinary retirement exceeds the fixed 128-inode receipt envelope')
        capacity(layout,'audit30-retirement-evidence',evidence_bound,retirement=True)
    else:capacity(layout,'audit30-evidence',evidence_bound)
    completed=[]; removed=collections.Counter()
    # The caller owns the explicit lock for this entire call. Only that live
    # descriptor enables reuse of the fresh initial proofs; absent a descriptor,
    # preserve full per-object verification. No guard is serialized or resumed.
    if 'reconciliation' in plan:
        _,failed,_,removed=reconciliation_state(layout,plan['reconciliation'],plan['scopeApprovalSha256']);completed=list(failed['completed'])
    stamp=datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%dT%H%M%S.%fZ');prefix=layout.evidence/('audit30-'+plan['kind']+'-'+stamp)
    before_capacity=resources(layout)
    intent=Path(str(prefix)+'-intent.json');phase='before-action';current=None
    def progress(status,error=None):
        p=Path(str(prefix)+'-'+str(len(completed)).zfill(3)+'-'+status+'.json')
        descriptive={}
        try:
            actual,_=safeguards(layout,model=guard_model(plan['safeguards']));guards_unchanged=actual==plan['safeguards'];missing=actual['missingHeldPaths']
            if guard_model(plan['safeguards']) is not None:descriptive['heldLogObservations']=rotating_log_observations(layout,actual)
        except (OSError,ValueError):guards_unchanged=False;missing=None
        if status=='completed' and not guards_unchanged:raise ValueError('Completion guard fence changed')
        after_capacity=resources(layout) if status in ('completed','failed') else None
        durable(p,dict(schema='pow-audit30-ui-storage-progress-v1',status=status,atUtc=utc(),planSha256=plan_sha,intentPath=str(intent),intentSha256=hash_read(intent,MAX_JSON)[0],completed=completed,currentPath=current,phase=phase,errorClass=error,missingHeldPaths=missing,holdsAndMasksUnchanged=guards_unchanged,guardBaselinePlanSha256=plan_sha,guardBaseline='fresh-explicitly-reconciled-plan' if 'reconciliation' in plan else 'original-plan',reconciliation=plan.get('reconciliation'),beforeCapacity=before_capacity,afterCapacity=after_capacity,observedAvailableRootBytesChange=after_capacity['availableRootBytes']-before_capacity['availableRootBytes'] if after_capacity else None,**descriptive))
        return p
    try:
        durable(intent,dict(schema='pow-audit30-ui-storage-intent-v1',plan=plan,planSha256=plan_sha,atUtc=utc(),status='approved-intent',beforeCapacity=before_capacity))
        for r in plan['delete'][len(completed):]:
            current=r['path'];phase='immediate-before-retirement'
            protected_guard=verify_plan(plan,layout,removed,full=False,
                                        _protected_guard=protected_guard if reuse_protected else None)
            before=snapshot(Path(current));match_snapshot(before,r['snapshot'],removed);references([current],layout.refs)
            if reuse_protected:require_execution_lock(lock_fd,layout,execution_lock)
            parent=Path(current).parent;fd=os.open(parent,os.O_RDONLY|os.O_DIRECTORY|os.O_NOFOLLOW)
            try:
                expected=before['entries'][0];opened=os.stat(Path(current).name,dir_fd=fd,follow_symlinks=False)
                if (opened.st_dev,opened.st_ino)!=(expected['device'],expected['inode']):raise ValueError('Immediate deletion inode changed')
                phase='retirement'
                if r['kind']=='rollback-root':shutil.rmtree(Path(current).name,dir_fd=fd)
                else:os.unlink(Path(current).name,dir_fd=fd)
                os.fsync(fd)
            finally:os.close(fd)
            for entry in before['entries']:
                if entry['kind']=='file':removed[(entry['device'],entry['inode'])]+=1
            result=dict(path=current,outcome='retired',snapshotSha256=before['sha256'],atUtc=utc())
            if plan['kind']=='future-retention' and plan['scopeApprovalSha256']==REPAIR_APPROVAL_SHA:
                # Earlier verified removals may reduce a later root's shared-file
                # link counts/ctime. Keep both the frozen proof and observed state.
                result.update(snapshotSha256=r['snapshot']['sha256'],observedSnapshotSha256=before['sha256'])
            completed.append(result);progress('partial')
        if plan['moves']:
            capacity(layout,'audit30-source-preservation',scratch_bytes=sum(r['allocatedBytes'] for r in plan['moves']) if plan['kind']=='inverse-preservation' else 0)
            if plan['kind']=='preserve-sources':
                safe(layout.target.parent,True)
                if os.path.lexists(layout.target):safe(layout.target,True)
                else:layout.target.mkdir(mode=0o700);sync_dir(layout.target.parent)
            for r in plan['moves']:
                current=r['source'];phase='immediate-before-preservation';verify_plan(plan,layout,full=False)
                p=Path(current);q=Path(r['target']);source_pointers(p);before=snapshot(p,links=True);match_snapshot(before,r['snapshot']);references([p,q],layout.refs+[Path(x['path']) for x in plan['protected']['sources']])
                if os.path.lexists(q) or safe(p.parent,True).st_dev!=safe(q.parent,True).st_dev:raise ValueError('Target exists or cross-filesystem preservation')
                phase='atomic-preservation';rename_no_replace(p,q)
                after=snapshot(q,links=True);match_snapshot(after,before,relocation=True)
                completed.append(dict(source=str(p),target=str(q),outcome='preserved',beforeSnapshot=before,afterSnapshot=after,inverse=dict(source=str(q),target=str(p)),expectedChanges='root pathname/ctime and both parent directory metadata',rootDiskBytesRecovered=0,atUtc=utc()));progress('partial')
        phase='final-verification'
        if reuse_protected:require_execution_lock(lock_fd,layout,execution_lock)
        verify_plan(plan,layout,removed,full=False)
        if reuse_protected:require_execution_lock(lock_fd,layout,execution_lock)
        if any(os.path.lexists(r['path']) for r in plan['delete']):raise ValueError('Retired path remains')
        for r in plan['moves']:
            if os.path.lexists(r['source']):raise ValueError('Preserved original path remains')
            match_snapshot(snapshot(Path(r['target']),links=True),r['snapshot'],relocation=True)
        out=progress('completed');return dict(status='completed',receiptPath=str(out),receiptSha256=hash_read(out,MAX_JSON)[0],planSha256=plan_sha,completedCount=len(completed),optInPolicyApplied=plan['kind']=='future-retention',ordinaryPruneTimersActivated=False)
    except BaseException as e:
        progress('failed',type(e).__name__);raise


def lock(layout):
    s=safe(layout.lock,False)
    if s.st_nlink!=1:raise ValueError('Lock has multiple links')
    fd=os.open(layout.lock,os.O_RDONLY|os.O_NOFOLLOW)
    if identity(os.fstat(fd))!=identity(s):raise ValueError('Lock identity changed')
    try:fcntl.flock(fd,fcntl.LOCK_EX|fcntl.LOCK_NB)
    except BaseException:os.close(fd);raise
    return fd

def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('command',choices=['plan-cleanup','plan-reconcile','plan-preservation','plan-inverse','verify','apply'])
    p.add_argument('--approval',type=Path,required=True);p.add_argument('--approval-sha256',required=True);p.add_argument('--plan',type=Path);p.add_argument('--plan-sha256')
    p.add_argument('--cleanup-receipt',type=Path);p.add_argument('--cleanup-receipt-sha256');p.add_argument('--preservation-receipt',type=Path);p.add_argument('--preservation-receipt-sha256')
    p.add_argument('--citation-review',type=Path);p.add_argument('--citation-review-sha256')
    p.add_argument('--reconciliation-review',type=Path);p.add_argument('--reconciliation-review-sha256')
    a=p.parse_args()
    if os.geteuid()!=0:raise ValueError('Production controller requires root')
    layout=Layout();fd=lock(layout);os.nice(15)
    try:
        if bool(a.citation_review)!=bool(a.citation_review_sha256) or a.citation_review and a.command!='plan-cleanup':raise ValueError('Citation path/SHA pair is admitted only by a cleanup plan')
        if bool(a.reconciliation_review)!=bool(a.reconciliation_review_sha256) or a.reconciliation_review and a.command!='plan-reconcile':raise ValueError('Reconciliation path/SHA pair is admitted only by explicit reconciliation planning')
        if a.command=='plan-reconcile':
            approval(a.approval,a.approval_sha256,'cleanup')
            if not a.reconciliation_review:raise ValueError('Explicit hash-bound reconciliation review required')
            plan=create_reconciliation_plan(layout,a.approval_sha256,dict(path=str(a.reconciliation_review),sha256=a.reconciliation_review_sha256));print(json.dumps(plan,sort_keys=True));return
        if a.command.startswith('plan-'):
            kind={'plan-cleanup':'cleanup','plan-preservation':'preserve-sources','plan-inverse':'inverse-preservation'}[a.command];approval(a.approval,a.approval_sha256,kind)
            prerequisite=dict(path=str(a.cleanup_receipt),sha256=a.cleanup_receipt_sha256) if a.cleanup_receipt and a.cleanup_receipt_sha256 else None
            inverse=dict(path=str(a.preservation_receipt),sha256=a.preservation_receipt_sha256) if a.preservation_receipt and a.preservation_receipt_sha256 else None
            citation=dict(path=str(a.citation_review),sha256=a.citation_review_sha256) if a.citation_review else None
            plan=create_plan(layout,kind,a.approval_sha256,prerequisite=prerequisite,inverse_receipt=inverse,citation_review=citation);print(json.dumps(plan,sort_keys=True));return
        if not a.plan or not a.plan_sha256:raise ValueError('Exact reviewed plan path and SHA required')
        plan,h=read_json(a.plan,a.plan_sha256)
        if plan.get('kind')=='future-retention':raise ValueError('Future plans require the per-release admission policy controller')
        approval(a.approval,a.approval_sha256,plan.get('kind'));validate_plan(plan,layout,plan.get('kind'),a.approval_sha256)
        print(json.dumps(execute(plan,h,layout,a.command=='apply'),sort_keys=True))
    finally:os.close(fd)

if __name__=='__main__':
    try:main()
    except (OSError,ValueError,subprocess.SubprocessError,tarfile.TarError) as error:
        print(json.dumps(dict(status='refused',errorClass=type(error).__name__,error=str(error))),file=sys.stderr);raise SystemExit(1)
