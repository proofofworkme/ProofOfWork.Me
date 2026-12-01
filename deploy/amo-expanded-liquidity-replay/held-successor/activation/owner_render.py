"""Render the concrete protected production owner; never installs or runs it."""
import ast
import hashlib
import json
from pathlib import Path
import re
import runpy

HERE=Path(__file__).resolve().parent
CONTROLS=runpy.run_path(str(HERE/'control_render.py'))
EFFECTS=runpy.run_path(str(HERE/'effects_render.py'))
INCUMBENT=runpy.run_path(str(HERE/'incumbent_render.py'))
BASE=CONTROLS['base']
ROLES={'owner':'production_owner','driver':'owner_driver','clock':'owner_clock','locks':'owner_locks',
       'backup':'owner_backup','cycle':'production_cycle','runtime':'production_runtime','resume':'production_resume',
       'writer_absence':'production_writer_absence','host':'owner_host','phase_plan':'production_phase_plan',
       'effects':'production_effects','stock':'production_stock','observer':'production_observer',
       'recovery':'production_recovery','restore_plan':'production_restore_plan','bundle':'production_bundle',
       'children':'production_children','wire':'production_wire','prepared_stage':'production_prepared_stage',
       'rehearsal':'production_rehearsal','scoped_source':'original_scoped_runtime','runtime_ports':'production_runtime_ports','incumbent':'production_incumbent_parent','direct_child':'production_direct_child'}


def need(ok,why):
    if not ok:raise ValueError(why)


def sha(raw):return hashlib.sha256(raw).hexdigest()


def inventory(files):return ''.join(sha(raw)+'  '+name+'\n' for name,raw in sorted(files.items())).encode()


def render_owner(evidence,*,profile,source_manifest,baseline_sha256,node_files,node_inventory_sha256,
                 dependencies,external_modules,extra_files=None,extra_roles=None):
    need(type(node_files) is dict and {'qualify-entry.mjs','publish-entry.mjs','reconcile-entry.mjs','original-entry.mjs','inspect-entry.mjs','capacity-entry.mjs'}<=node_files.keys()
         and all(re.fullmatch(r'[a-z][a-z0-9-]*\.mjs',k) and type(v) is bytes and 0<len(v)<=2*1024**2 for k,v in node_files.items())
         and sha(inventory(node_files))==node_inventory_sha256,'Reviewed native production entry inventory required')
    need(type(source_manifest) is bytes and sha(source_manifest)==profile['sourceBinding']['sourceManifestSha256'],
         'Complete source-bound production manifest required')
    manifest=json.loads(source_manifest)
    files=CONTROLS['render_controls'](evidence,profile=profile)
    files.update(EFFECTS['render_effects'](evidence,profile=profile,baseline_sha256=baseline_sha256))
    files['production_writer_absence.py']=(HERE/'writer_absence.py').read_bytes()
    for role in ('children','wire','prepared_stage','runtime_ports','rehearsal'):files['production_'+role+'.py']=(HERE/(role+'.py')).read_bytes()
    incumbent=INCUMBENT['render_incumbent'](evidence,profile=profile,source_manifest=source_manifest)
    need(not (incumbent.keys() & node_files.keys()),'Conflicting concrete incumbent native source')
    files.update(incumbent)
    host=BASE['original'](evidence,'host').decode()
    for name in ('open_owner_host','inventory_modules','clean_cache','bind_modules'):
        host=BASE['function'](host,name,'')
    host=BASE['assign'](host,'PINS','{}')
    host=host.replace(BASE['OLD_N'],profile['nativeRoot']).replace(
        'proofofwork-amo-held-rehearsal-eb1c7b45.service',profile['ownerUnit']).replace(BASE['OLD_BOOT'],profile['bootId'])
    files['owner_host.py']=host.encode()
    files.update(node_files)
    roles=ROLES.copy()
    for name,raw in (extra_files or {}).items():
        need(re.fullmatch(r'[a-z][a-z0-9_]*\.py',name) and name not in files and name!='owner_entry.py'
             and type(raw) is bytes and 0<len(raw)<=2*1024**2,'Conflicting operational Python source')
        files[name]=raw
    for role,name in (extra_roles or {}).items():
        need(role not in roles and re.fullmatch('[a-z][a-z0-9_]*',role) and name+'.py' in files,'Unknown native owner role')
        roles[role]=name
    need(type(dependencies) is dict and 0<len(dependencies)<=3000
         and all(type(p) is str and type(h) is str and re.fullmatch('[a-f0-9]{64}',h) for p,h in dependencies.items()),
         'Exact current owner external source closure required')
    native=Path(profile['nativeRoot']);stage=Path('/opt/proofofwork-api-stage-'+profile['releaseId'])
    dependencies=dependencies.copy()
    dependencies[str(native/'review-pending-source-manifest.json')]=profile['sourceBinding']['sourceManifestSha256']
    for name,pin in manifest['verifier'].items():
        need(name.startswith(('deploy/','server/','src/')) and not Path(name).is_absolute()
             and '..' not in Path(name).parts and re.fullmatch('[a-f0-9]{64}',pin),'Unbounded current source manifest member')
        location=str(stage/name)
        need(location not in dependencies or dependencies[location]==pin,'Conflicting production manifest dependency')
        dependencies[location]=pin
    for name in dependencies:
        p=Path(name)
        need(p.is_absolute() and '..' not in p.parts and (native in p.parents or stage in p.parents),
             'Foreign production owner source dependency')
    expected=str(native/'private-current-production-admission-v1/production_bundle.py')
    need(external_modules.get('production_bundle')==expected and expected in dependencies,
         'Distinct exact production admission bundle required')
    need(all(re.fullmatch('[a-z][a-z0-9_]*',name) and path in dependencies and Path(path).name==name+'.py'
             and name+'.py' not in files for name,path in external_modules.items()),'Conflicting external production module')
    need(set(roles.values())<={name[:-3] for name in files if name.endswith('.py')}|external_modules.keys(),
         'Unbound concrete production owner role')
    entry=(HERE/'entry.py').read_text()
    for name,value in (('PROFILE',profile),('SIBLINGS',{k:sha(v) for k,v in files.items()}),
                       ('DEPENDENCIES',dependencies),('ROLES',roles),('EXTERNAL_MODULES',external_modules)):
        entry=BASE['assign'](entry,name,repr(value))
    files['owner_entry.py']=entry.encode()
    for name,raw in files.items():
        if name.endswith('.py'):ast.parse(raw)
    files['RUNTIME.sha256']=inventory(files)
    return {'files':files,'ownerRuntimeSha256':sha(files['RUNTIME.sha256']),
            'supervisorSha256':sha(files['owner_entry.py']),'nodeInventorySha256':node_inventory_sha256,
            'profile':profile,'publicationAuthority':False}
