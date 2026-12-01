"""One genuine <=16-row cold job, independently pinned to a full private preparation."""
import re
from candidate_profile import SOURCE,REPLAY_RUNTIME,BOOT,LAST
RUNTIME=REPLAY_RUNTIME
FORMAT='pow-amo-current-cold-wal-plan-v1'
FIELDS={'format','kind','attempt','publicationAuthority','sourceManifestSha256','runtimeSha256','launcherSha256',
        'before','tip','replaySha256','qualificationSha256','replayPlanSha256','replayInvocationId',
        'segmentIndex','priorPlans','selectionSha256','completedTip'}
def need(ok,message):
    if not ok:raise ValueError(message)
def pin(value):
    return type(value) is str and re.fullmatch('[a-f0-9]{64}',value) is not None
def point(value):
    return type(value) is dict and set(value)=={'height','hash'} and type(value['height']) is int and 978104<=value['height']<=LAST and pin(value['hash'])
def validate(p,launcher):
    need(type(p) is dict and set(p)==FIELDS and p['format']==FORMAT and p['publicationAuthority'] is False and p['kind']=='wal' and
         p['sourceManifestSha256']==SOURCE['sourceManifestSha256'] and p['runtimeSha256']==RUNTIME and pin(launcher) and p['launcherSha256']==launcher,
         'Wrong current cold plan, source or runtime')
    need(type(p['attempt']) is str and re.fullmatch('[a-z0-9][a-z0-9-]{0,47}',p['attempt']) and
         type(p['replayInvocationId']) is str and re.fullmatch('[a-f0-9]{32}',p['replayInvocationId']) and int(p['replayInvocationId'],16)>0 and
         point(p['before']) and point(p['tip']) and p['before']['hash']!=p['tip']['hash'] and 1<=p['tip']['height']-p['before']['height']<=16 and
         all(pin(p[k]) for k in ('replayPlanSha256','qualificationSha256','replaySha256')) and
         len({p[k] for k in ('replayPlanSha256','qualificationSha256','replaySha256')})==3,'Current private preparation or segment bounds differ')
    from disk_split import validate_plan
    return validate_plan(p)
