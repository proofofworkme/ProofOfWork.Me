"""One genuinely held <=16-row tail, separate from all private preparation plans."""
import re
from candidate_profile import SOURCE,BOOT,LAST,HELD_RUNTIME
RUNTIME=HELD_RUNTIME
FORMAT='pow-amo-current-held-cold-plan-v1'
FIELDS={'format','kind','attempt','publicationAuthority','sourceManifestSha256','runtimeSha256','launcherSha256',
        'before','tip','replaySha256','replay','coldLineage','held'}
def need(ok,message):
    if not ok:raise ValueError(message)
def pin(value,n=64):return type(value) is str and re.fullmatch('[a-f0-9]{'+str(n)+'}',value) is not None
def point(value):return type(value) is dict and set(value)=={'height','hash'} and type(value['height']) is int and 978119<=value['height']<=LAST and pin(value['hash'])
def validate(p,launcher):
    need(type(p) is dict and set(p)==FIELDS and p['format']==FORMAT and p['kind']=='wal' and p['publicationAuthority'] is False and
         p['sourceManifestSha256']==SOURCE['sourceManifestSha256'] and p['runtimeSha256']==RUNTIME and pin(launcher) and
         p['launcherSha256']==launcher,'Exact current held cold plan required')
    need(type(p['attempt']) is str and re.fullmatch('[a-z0-9][a-z0-9-]{0,47}',p['attempt']) and
         point(p['before']) and point(p['tip']) and 1<=p['tip']['height']-p['before']['height']<=16 and p['tip']['hash']!=p['before']['hash'],
         'Held cold must measure only the actual new short tail')
    replay,cold,held=p['replay'],p['coldLineage'],p['held']
    need(type(replay) is dict and set(replay)=={'invocationId','planSha256','resultSha256','qualificationSha256'} and
         pin(replay['invocationId'],32) and all(pin(v) for k,v in replay.items() if k!='invocationId') and
         type(cold) is dict and set(cold)=={'requestSha256','selectionSha256'} and all(pin(v) for v in cold.values()),
         'Original private preparation and cold lineage differ')
    need(type(held) is dict and set(held)=={'supervisorInvocationId','qualifierInvocationId','qualificationSha256','holdSha256','authorizationSha256'} and
         all(pin(held[k],32) and int(held[k],16)>0 for k in ('supervisorInvocationId','qualifierInvocationId')) and
         held['supervisorInvocationId']!=held['qualifierInvocationId'] and
         all(pin(held[k]) for k in ('qualificationSha256','holdSha256','authorizationSha256')) and p['replaySha256']==held['qualificationSha256'],
         'Fresh held qualifier and parent identity required')
    return p
