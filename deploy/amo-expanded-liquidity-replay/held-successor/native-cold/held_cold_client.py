"""Fixed separate cold interpreter: no hot/cold module namespace mixing."""
import json,os,selectors,subprocess,time
from pathlib import Path
import held_child
from held_cold_binding import COLD

def need(ok,reason):
    if not ok:raise ValueError(reason)

def read_selection(plan,scope,guard,deadline):
    need(guard() is True and 0<deadline-time.monotonic()<=2700,'Actual hot owner fence required')
    doc=guard.document
    need(doc['child']['kind']=='hot' and doc['config']['nativeRoot']==COLD['nativeRoot'] and
         doc['config']['sourceManifestSha256']==COLD['sourceBinding']['sourceManifestSha256'] and
         doc['preparation']['replay']==plan['replay'] and doc['preparation']['coldLineage']==plan['coldLineage'],
         'Cold readback differs from the actual current hot preparation')
    caller=Path(COLD['nativeRoot'])/('held-rehearsal-'+doc['owner']['supervisorInvocationId'])/('held-calibration-hot-'+doc['child']['planSha256']+'.json')
    raw,_=held_child.protected(caller);pin=held_child.sha(raw)
    need(raw==held_child.canonical(doc),'Actual hot caller capsule changed')
    held_child.protected(COLD['entry'],COLD['entrySha256'],private=False,limit=256*1024)
    argv=['/usr/bin/python3','-I','-B',COLD['entry'],'held-selection',COLD['inventorySha256'],str(caller),pin]
    tail=plan['heldCold']
    if tail is not None:
        need(type(tail) is dict and set(tail)=={'requestSha256','capsulePath','capsuleSha256'},'Exact held cold completion selector required')
        argv.extend(tail[k] for k in ('requestSha256','capsulePath','capsuleSha256'))
    child=None;out=bytearray();end=min(deadline,time.monotonic()+840)
    try:
        child=subprocess.Popen(argv,cwd='/',env={'PATH':'/usr/bin:/bin','LC_ALL':'C','TZ':'UTC'},stdin=subprocess.DEVNULL,
                               stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,close_fds=True)
        with selectors.DefaultSelector() as sel:
            sel.register(child.stdout,selectors.EVENT_READ)
            while True:
                need(time.monotonic()<end and guard() is True,'Held cold readback deadline or original owner withdrew')
                if not sel.select(min(.5,max(.001,end-time.monotonic()))):continue
                block=os.read(child.stdout.fileno(),65536)
                if not block:break
                out.extend(block);need(len(out)<=256*1024,'Held cold selection byte ceiling')
        need(child.wait(timeout=max(.001,end-time.monotonic()))==0 and out.endswith(b'\n') and out.count(b'\n')==1,'Actual cold readback failed')
        value=json.loads(out,object_pairs_hook=held_child.pairs)
        need(value['format']=='pow-amo-current-held-cold-selection-v1' and value['sourceBinding']==COLD['sourceBinding'] and
             value['tip']==scope['tip'] and value['qualificationSha256']==scope['qualificationSha256'] and
             value['qualifierInvocationId']==scope['qualifierInvocationId'] and value['replay']==plan['replay'] and
             value['coldLineage']==plan['coldLineage'] and value['publicationAuthority'] is False and
             value['freshTailRequired']==(tail is not None) and value['measuredWhileHeld']==(tail is not None) and
             value['physicalEvidenceVerified'] is True and (value['heldTail'] is None)==(tail is None) and
             (tail is None or value['requestSha256']==tail['requestSha256'] and value['capsuleSha256']==tail['capsuleSha256']),
             'Cold completed selection differs from actual held qualifier and pinned source')
        need(guard() is True and time.monotonic()<end,'Held cold readback consumed hot interval')
        return value
    finally:
        if child is not None:
            if child.poll() is None:child.kill()
            child.wait()
