"""Render separate production lock/clock controls from exact original kernels."""
import ast
import hashlib
import json
from pathlib import Path
import runpy
import types

HERE=Path(__file__).resolve().parent
PARENT=HERE.parent/'owner'
base=runpy.run_path(str(PARENT/'native_render.py'))
phases=runpy.run_path(str(PARENT/'phases.py'))
OLD_N=base['OLD_N']
OLD_UNIT='proofofwork-amo-held-rehearsal-eb1c7b45.service'


def need(ok,reason):
    if not ok:raise ValueError(reason)


def sha(raw):return hashlib.sha256(raw).hexdigest()


def replace(code,before,after):
    need(code.count(before)==1,'Production control source anchor differs: '+before[:60])
    return code.replace(before,after)


def render_controls(evidence,*,profile):
    fields={'releaseId','sourceBinding','nativeRoot','ownerUnit','ownerEntry','bootId'}
    need(type(profile) is dict and set(profile)==fields,'Exact production owner control profile required')
    source=profile['sourceBinding'];release=profile['releaseId']
    need(release.startswith(source['sourceCommit'][:12]+'-')
         and profile['nativeRoot']=='/var/lib/proofofwork/amo-standby/native-replay-'+source['sourceCommit'][:8]+'-'+release.split('-')[1][:8]
         and profile['ownerUnit']=='proofofwork-amo-production-owner-'+source['sourceCommit'][:8]+'.service'
         and profile['ownerEntry']==profile['nativeRoot']+'/private-production-v1/owner_entry.py',
         'Production owner namespace or current release differs')
    original=types.ModuleType('original_production_control_roster')
    exec(compile(base['original'](evidence,'entry'),'<original-owner-roster>','exec'),vars(original))
    out={}
    for role in ('clock','driver','locks','backup'):
        path,pin=original.ROSTER[role]
        raw=(Path(evidence)/path.name).read_bytes()
        need(sha(raw)==pin,'Original production control kernel changed')
        text=raw.decode()
        if role in ('clock','driver'):text=phases['adapt'](role,text)
        text=text.replace(OLD_N,profile['nativeRoot']).replace(base['OLD_RELEASE'],release).replace(base['OLD_SOURCE'],source['sourceManifestSha256'])
        text=text.replace(OLD_UNIT,profile['ownerUnit']).replace("'held-rehearsal-'", "'production-owner-'")
        if role=='driver':
            text=base['function'](text,'validate_owner',
                "def validate_owner(doc,pin,*,attempt,supervisor_sha,plan_sha,now_ms,phases):\n"
                "    from production_owner import validate_window\n"
                "    return validate_window(doc,pin,profile="+repr(profile)+",attempt=attempt,supervisor_sha=supervisor_sha,\n"
                "                           plan_sha=plan_sha,now_ms=now_ms,phases=phases)\n")
            text=replace(text,"    def budget(self,phase):", """    def budget(self,phase):
        if phase=='restore':
            require(self.current is None or self.current['phase']!='restore','Restoration interval already entered')
            observed=self.make_clock(self.wall(),self.ticks())
            remaining=self.plan.restore_only(observed)
            work=min(self.plan.allocations[-1][1],remaining['remainingMs'])
            require(work>0,'Original absolute restoration deadline elapsed')
            row={'phase':'restore','phaseMaxMs':work,'futureReserveMs':0,
                 'phaseDeadlineMonoMs':observed.monotonic_ms+work,
                 'reserveBreached':remaining['reserveBreached'],'publicationAuthority':False}
            self.write('held-phase-restore.json',row)
            self.current=row
            return row
""")
        if role=='locks':
            text=text.replace("'owner-window-'", "'production-owner-window-'").replace("'owner-window-consumed-'", "'production-owner-window-consumed-'")
        ast.parse(text)
        out['owner_'+role+'.py']=text.encode()
    out['production_owner.py']=(HERE/'owner.py').read_bytes()
    out['production_cycle.py']=(HERE/'cycle.py').read_bytes()
    out['production_runtime.py']=(HERE/'runtime.py').read_bytes()
    out['production_resume.py']=(HERE/'resume.py').read_bytes()
    # Keep the original source checked by RuntimeDelta, without invoking its CLI.
    scoped=HERE.parents[3]/'deploy/amo-browse/scoped-node.py'
    out['original_scoped_runtime.py']=scoped.read_bytes()
    phase_source=base['read'](evidence,*base['C']['OLD']['phase']).decode()
    phase_source=phases['adapt']('owning',phase_source)
    plan_code='RELEASE='+repr(release)+'\nSOURCE='+repr(source['sourceManifestSha256'])+'\n'
    plan_code+=base['assign'](phase_source,'N','None')
    # Only the original bound plan validator is imported by the entry. No second
    # runner or source authority is allowed to call the old rehearsal entry.
    nodes=ast.parse(plan_code).body
    selected=[n for n in nodes if isinstance(n,ast.Assign) and any(isinstance(t,ast.Name) and t.id=='CLOCK' for t in n.targets)
              or isinstance(n,ast.FunctionDef) and n.name in ('need','plan_data')]
    plan_lines=plan_code.splitlines(keepends=True)
    out['production_phase_plan.py']=('RELEASE='+repr(release)+'\nSOURCE='+repr(source['sourceManifestSha256'])+'\n'+
        ''.join(''.join(plan_lines[n.lineno-1:n.end_lineno]) for n in selected)).encode()
    witness=(PARENT/'held_child.py').read_text()
    witness=replace(witness,"FORMAT = 'pow-amo-held-calibration-child-v1'","FORMAT = 'pow-amo-production-calibration-child-v1'")
    witness=witness.replace("'proofofwork-amo-held-rehearsal-[a-f0-9]{8}","'proofofwork-amo-production-owner-[a-f0-9]{8}")
    witness=witness.replace("'/private-current-owner-v1/owner_entry.py'","'/private-production-v1/owner_entry.py'")
    witness=witness.replace("'held-rehearsal-'","'production-owner-'").replace("'owner-window-'","'production-owner-window-'").replace("'owner-window-consumed-'","'production-owner-window-consumed-'")
    witness=replace(witness,"approval['format'] == 'pow-amo-held-owner-window-v2'","approval['format'] == 'pow-amo-production-owner-window-v1' and approval['mode'] == 'publish'")
    witness=replace(witness,"approval['rehearsalOnly'] is True","approval['rehearsalOnly'] is False")
    witness=replace(witness,"approval['publicationAuthority'] is False","approval['publicationAuthority'] is True")
    witness=replace(witness,"Path(child['entry']).name in ('disk_entry.py', 'held_entry.py')",
                    "Path(child['entry']).name in ('disk_entry.py', 'held_entry.py', 'production_entry.py')")
    out['production_held_child.py']=witness.encode()
    for name,raw in out.items():
        if name.endswith('.py'):ast.parse(raw)
    return out
