"""Current full-replay hot plan. No source/physical truth comes from its selectors."""
import json
import re
from pathlib import Path
from current_binding import BINDING

SOURCE = BINDING['sourceBinding']['sourceManifestSha256']
RUNTIME = '@KERNEL_SHA256@'
BOOT = BINDING['bootId']
LAST = BINDING['maxClosingHeight']
FIXED = {'height':978104,'hash':'00000000000000000001614164dcb9a897851a3000571d07c10590a5ff88051d'}
HOT_WORK_SECONDS = 1680
HOT_STOP_SECONDS = 60
HOT_RUN_SECONDS = HOT_WORK_SECONDS + HOT_STOP_SECONDS
HOT_SYSTEMD_STOP_SECONDS = 60
FIELDS = {'format','kind','attempt','publicationAuthority','tip','replaySha256','sourceManifestSha256',
          'runtimeSha256','launcherSha256','replay','coldLineage'}

def need(ok, reason):
    if not ok: raise ValueError(reason)

def pin(value):
    return type(value) is str and re.fullmatch(r'[a-f0-9]{64}', value) is not None

def validate(plan, launcher_pin):
    need(type(plan) is dict and set(plan)==FIELDS and pin(launcher_pin) and plan['launcherSha256']==launcher_pin and
         plan['sourceManifestSha256']==SOURCE and plan['runtimeSha256']==RUNTIME and plan['publicationAuthority'] is False and
         plan['format']=='pow-amo-current-hot-plan-v1' and plan['kind']=='hot' and type(plan['attempt']) is str and
         re.fullmatch(r'[a-z0-9][a-z0-9-]{0,47}', plan['attempt']), 'Wrong exact current hot calibration plan')
    tip, replay, cold = plan['tip'], plan['replay'], plan['coldLineage']
    need(type(tip) is dict and set(tip)=={'height','hash'} and type(tip['height']) is int and FIXED['height']<tip['height']<=LAST and pin(tip['hash']), 'Current hot tip outside finite range')
    need(type(replay) is dict and set(replay)=={'invocationId','planSha256','resultSha256','qualificationSha256'} and
         type(replay['invocationId']) is str and re.fullmatch(r'[a-f0-9]{32}', replay['invocationId']) and int(replay['invocationId'],16)>0 and
         all(pin(replay[k]) for k in ('planSha256','resultSha256','qualificationSha256')) and
         len({replay[k] for k in ('planSha256','resultSha256','qualificationSha256')})==3 and plan['replaySha256']==replay['resultSha256'],
         'Current full replay origin differs')
    need(type(cold) is dict and set(cold)=={'requestSha256','selectionSha256'} and all(pin(v) for v in cold.values()), 'Current complete cold lineage required')
    socket='/data/amo-private-hot-suffix-'+BINDING['sourceBinding']['sourceCommit'][:8]+'-'+plan['attempt']+'/socket/.s.PGSQL.65535'
    need(len(socket.encode())<108, 'Current private Unix socket path is too long')
    return plan

def read_request(key, launcher_pin, *, read):
    need(pin(key), 'Current hot request digest required')
    path=Path(BINDING['nativeRoot'])/'private-current-hot-requests-v1'/(key+'.json')
    # Reuse the original protected reader and verify the fixed request parent.
    for parent in (path.parent, *path.parent.parents):
        s=parent.lstat()
        need(parent.resolve(strict=True)==parent and parent.is_dir() and s.st_uid==s.st_gid==0 and not s.st_mode&0o022,
             'Current hot request parent custody changed')
    raw=read(path,65536)
    import hashlib
    need(hashlib.sha256(raw).hexdigest()==key, 'Current hot request bytes changed')
    def pairs(items):
        value=dict(items)
        need(len(value)==len(items), 'Duplicate current hot request field')
        return value
    plan=json.loads(raw,object_pairs_hook=pairs)
    need(raw==(json.dumps(plan,sort_keys=True,separators=(',',':'),ensure_ascii=True,allow_nan=False)+'\n').encode(), 'Noncanonical current hot request')
    return validate(plan,launcher_pin)
