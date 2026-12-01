"""Build a candidate-bound, review-only outer owner package. No host/lock/window execution here."""
import ast
import hashlib
import json
from pathlib import Path, PurePosixPath
import re
import runpy

RESOURCE = runpy.run_path(str(Path(__file__).resolve().parents[2] / 'replay_policy.py'))
MAX_BLOCKS, LAST_HEIGHT = (RESOURCE[k] for k in ('MAX_BLOCKS', 'LAST_HEIGHT'))
def current_name(value):
    return value.replace('-1024','-'+str(MAX_BLOCKS)).replace('_1024','_'+str(MAX_BLOCKS))

OLD_COMMIT = "eb1c7b45063c190b37bed1fe72f9768ad034f281"
OLD_TREE = "d77abaad8dd7558b6a66c9b8151859c1fe4dc16e"
OLD_SOURCE = "4425fc647e6dd46804262d23d16f8fbd188a7eed4fd9d49768279cd38f7f5cd0"
OLD_RELEASE = "eb1c7b45063c-20261129T002239Z"
BASELINE = "2084747c3f8c2a9928b0698254641b312edf1d1d"
TYPE = "pow-amo-held-owner-composition-v4"
PREFIX = "amo-held-stage-owner-v3-partner/"
OLD = {
    "entry": (PREFIX+"owner_entry.py","6f6cd426898c683c126c83e785c2e95617211be0c467f026aecc845862f501dc"),
    "mixed": (PREFIX+"mixed_owner_v3.py","737fc1396ad30d3a51fb82d86c5726a7828d5fc68c456972a2991365771d5410"),
    "main": (PREFIX+"stage-main-v3.mjs","c9e5d5122b8c86800d391130f1aec520e704310f8d4663a1d3bc072cbf1911d3"),
    "stage": (PREFIX+"amo-held-supervisor-stage-v3.py","2597adcb48f119a3c84c3633136d9b231ad1bcc21e4ecc3926b6c80631ebf132"),
    "phase": ("amo-held-supervisor-owning-run.py","30d40d023316bb3b40b089363d9cfbbf09897035a63ea7bc01c827e3db6ecc4b"),
    "driver": ("amo-held-owner-phase-driver-v2.py","6448482a9bdae02c32c630709ea872f45399a0ac20b06fcda9e1e1b8a5acfd4c"),
    "inventory": (PREFIX+"RUNTIME.sha256","a033d5333475893668c3c87d10e4a2e027bd11d4c357e3a382712d96a633a730"),
    "dry": ("amo-private-pre-admission-review-partner/review_entry.py","0f4ebacdfdadc8703aee07b11e08c0de9e748cc7beb0d6598b3755987fd9f6d3"),
    "selectors": ("amo-private-pre-admission-hot-v4-partner/review_hot_lineage.py","576aeb64b495af78291e6b99d341ee45ecbb1e845c6ba8f9ce9a2d27abf0c486"),
    "disk_source": ("amo-private-disk-lab-launcher-v3-partner/disk_source.py","84431637828ad0921863aa06ff49a7cb74bcd719adf2261ac735462ea2ea2816"),
    "disk_plan": ("amo-private-disk-lab-launcher-v3-partner/disk_plan.py","d71ba52c414360ca1f63e48350b3b04d6becfd114fa315795bc8ba27722e07f3"),
    "origin_paths": ("amo-held-wal-suffix-partner/evidence_paths.py","6ece10c518965904f07c194167c4566a0226670d7f699d526660bdefd5954449"),
    "history": ("amo-offlock-verify-historical-stage-742-v2.log","02bb71ef956eacc0d6b96071d70ee64d6cbb25da0f860d377567bff7fceb8d60"),
}
SOURCES = {"sourceCommit","sourceTree","baselineCommit","sourceManifestSha256","dependencySha256",
           "baselineSourceSha256","candidateSourceSha256"}
COMPONENTS = {"producer","custody","restoration"}
REQUIRED = {
    "producer":{"amo-held-native-qualifier-entry-v2.mjs","amo-held-qualification-partner/held-qualification.mjs",
                "amo-held-writer-partner/held-writer-main-v2.mjs","amo-held-supervisor-qualifier-v2.py",
                "amo-held-writer-child-v2.py","amo-held-writer-partner/held-guarded-publish.mjs"},
    "custody":{PREFIX+"amo-held-supervisor-stage-v3.py",PREFIX+"stage-main-v3.mjs",PREFIX+"worker_bridge_v3.py",
               "amo-held-custody-close-entry-v2.mjs","amo-normalize-held-spool-evidence.mjs"},
    "restoration":{"amo-held-postwriter-entry-1024.mjs","amo-held-postwriter-supervisor-1024.py",
                   "amo-held-incumbent-entry-1024.mjs","amo-held-supervisor-incumbent-1024.py",
                   "restoration_proof_1024.py","drain_restore_1024.py"},
}
REQUIRED['restoration'] = {current_name(x) for x in REQUIRED['restoration']}
Q5 = "fdf300c0990f1944371c27cf7e85dbd704681c2fb20d629027ce170bf69a3bfa"
HISTORICAL = "57146ebcaeaaf503ff0bb739f70960e36512f648230143ac50272b48b8175f0c"
STAGE_MAIN = "amo-held-suffix-producer-partner/stage-main-v3.mjs"
STAGE_DIR = PurePosixPath(STAGE_MAIN).parent

def need(value, message):
    if not value:
        raise ValueError(message)

def sha(data):
    return hashlib.sha256(data).hexdigest()

def canonical(value):
    return (json.dumps(value,sort_keys=True,separators=(",",":"),allow_nan=False)+"\n").encode()

def exact_pin(raw,pin,limit):
    need(type(raw) is bytes and 0<len(raw)<=limit and sha(raw)==pin,"Bytes differ from independent digest or size")

def original(evidence,key):
    name,pin=OLD[key]
    raw=(Path(evidence)/name).read_bytes()
    exact_pin(raw,pin,2*1024**2)
    return raw.decode()

def pairs(p):
    value=dict(p)
    need(len(value)==len(p),"Duplicate source or inventory key")
    return value

def safe_name(name):
    return isinstance(name,str) and len(name)<240 and all(re.fullmatch(r"[a-zA-Z0-9_-]+\.(?:mjs|py|sql)|[a-zA-Z0-9_-]+",v)
        for v in name.split("/")) and name.endswith((".mjs",".py",".sql"))

def inventory(files):
    need(type(files) is dict and 0<len(files)<=256 and all(safe_name(n) and type(b) is bytes and 0<len(b)<=4*1024**2
        for n,b in files.items()),"Unsafe candidate member, size or roster")
    return "".join(sha(data)+"  "+name+"\n" for name,data in sorted(files.items())).encode("ascii")

def checked_source(raw,source,release):
    need(type(source) is dict and set(source)==SOURCES and all(type(v) is str and re.fullmatch(
         "[a-f0-9]{40}" if k in ("sourceCommit","sourceTree","baselineCommit") else "[a-f0-9]{64}",v)
         for k,v in source.items()),"Full reviewed source identity required")
    need(not source["sourceCommit"].startswith(OLD_COMMIT[:8]) and source["sourceTree"]!=OLD_TREE and source["sourceManifestSha256"]!=OLD_SOURCE
        and source["baselineCommit"]==BASELINE and re.fullmatch(source["sourceCommit"][:12]+r"-\d{8}T\d{6}Z",release),
        "Old or unrelated release identity")
    exact_pin(raw,source["sourceManifestSha256"],2*1024**2)
    m=json.loads(raw,object_pairs_hook=pairs)
    need(m["format"]=="work-amo-expanded-liquidity-replay-sources-v1" and m["activeRoot"]=="/opt/proofofwork-api" and
         all(m[k]==source[k] for k in ("sourceCommit","sourceTree","baselineCommit","dependencySha256")) and
         all(PurePosixPath(m[k]).is_absolute() and str(PurePosixPath(m[k]))==m[k] and ".." not in PurePosixPath(m[k]).parts
             for k in ("activeRoot","baselineRoot","candidateRoot")) and len({m[k] for k in ("activeRoot","baselineRoot","candidateRoot")})==3,
         "Stock manifest scope differs")
    need(type(m["files"]) is dict and m["files"] and type(m["verifier"]) is dict,"Missing source closure")
    for field,slot in (("baselineSourceSha256","active"),("candidateSourceSha256","composed")):
        items=[[name,row[slot]] for name,row in m["files"].items()]
        need(all(name.isascii() and (value is None or re.fullmatch("[0-9a-f]{64}",value)) for name,value in items),
             "Invalid stock source closure")
        need(sha(json.dumps(items,separators=(",",":"),ensure_ascii=False).encode())==source[field],"Stock source digest differs")
    need(source["baselineSourceSha256"]!=source["candidateSourceSha256"],"Same historical and candidate engine")
    return m

def scope(release,commit):
    short=commit[:8]
    return {"releaseId":release,"nativeRoot":"/var/lib/proofofwork/amo-standby/native-replay-"+short+"-"+release.split("-")[1][:8],
      "heldUnit":"proofofwork-amo-held-rehearsal-"+short+".service","qualifierUnit":"proofofwork-amo-held-qualifier-"+short+".service",
      "stockRoot":"/opt/proofofwork-api-stage-"+release+"/deploy/amo-expanded-liquidity-replay"}

def function(text,name):
    node,= (n for n in ast.parse(text).body if isinstance(n,ast.FunctionDef) and n.name==name)
    return ast.get_source_segment(text,node)+"\n"

def assignment(text,name):
    node,=(n for n in ast.parse(text).body if isinstance(n,ast.Assign) and len(n.targets)==1
           and isinstance(n.targets[0],ast.Name) and n.targets[0].id==name)
    return ast.get_source_segment(text,node)

def phase_library(e,identity,source):
    # Extract only the two existing validators and their constants. No host, process or lock operations enter this module.
    owning,driver=original(e,"phase"),original(e,"driver")
    lines=["import re","RELEASE="+repr(identity["releaseId"]),"SOURCE="+repr(source["sourceManifestSha256"]),
           assignment(owning,"CLOCK")]
    for name in ("TRANSACTION","RESTORE","WRITER_START_RESERVE","FORWARD","HEX","INV","AMO","SENTINEL"):
        lines.append(assignment(driver,name))
    lines += [function(owning,"need"),function(driver,"require"),function(owning,"plan_data"),function(driver,"validate_owner")]
    return ("\n".join(lines)+"\n").encode()

def dry_selector(evidence,identity,source):
    """Candidate-bound original request and selector validators, with the shared finite replay geometry."""
    dry=original(evidence,"dry")
    mixed=original(evidence,"selectors")
    read=function(dry,"read_request")
    selectors=function(mixed,"validate_selectors")
    need(read.count("<= 978125")==1 and selectors.count("<=21")==1,"Predecessor dry selector changed")
    pieces=["import hashlib","import json","import re",assignment(dry,"H"),function(dry,"pin"),
            function(dry,"digest"),function(dry,"require"),function(dry,"canonical"),
            "SOURCE="+repr(source["sourceManifestSha256"]),"RELEASE="+repr(identity["releaseId"]),
            assignment(mixed,"DS105B"),assignment(mixed,"DS105B_INV"),function(mixed,"need"),
            selectors.replace("<=21","<=("+str(LAST_HEIGHT)+"-978104)"),read.replace("<= 978125","<= "+str(LAST_HEIGHT))]
    return ("\n".join(pieces)+"\n").encode()


def review_selection(evidence,package,request,request_sha,*,reviewed_package):
    """Verify the proposed dry selection, without claiming that its selectors resolve to physical receipts."""
    need(sha(canonical({k:sha(v) for k,v in sorted(package.items())}))==reviewed_package,"Owner package changed")
    info=json.loads(package["owner-review-v4.json"],object_pairs_hook=pairs)
    need(info["format"]==TYPE and info["publicationAuthority"] is False,"Unexpected owner package")
    verifier=dry_selector(evidence,info["scope"],info["sourceBinding"])
    need(sha(verifier)==info["drySelectorSha256"] and package["owner-dry-selector-v4.py"]==verifier,
         "Different dry selector")
    env={}
    exec(compile(verifier,"owner-dry-selector-v4.py","exec"),env)
    req=env["read_request"](request,request_sha)
    items=env["validate_selectors"](req["lineage"])
    need(len(items)-1<=req["tip"]["height"]-978104,"Too many disjoint WAL groups for the selected interval")
    # The protected native reader must independently reopen each dependency tree. The offline request
    # check can compare only the original and current bindings and the three path-independent engine fields.
    frame=package["owner-historical-frame-link-v4.py"]
    exact_pin(frame,info["historicalFrameVerifierSha256"],256*1024)
    scope={}
    exec(compile(frame,"owner-historical-frame-link-v4.py","exec"),scope)
    need(scope["measured_engine_scope"](scope["_MEASURED"],info["sourceBinding"]),
         "Candidate engine scope differs from original measurement")
    return {"format":"pow-amo-held-private-dry-selection-review-v4","releaseId":req["releaseId"],
            "sourceManifestSha256":req["sourceManifestSha256"],"requestSha256":request_sha,"tip":req["tip"],
            "walGroups":len(items)-1,"nativeDependencyEquivalenceVerified":False,"physicalEvidenceVerified":False,"holdAuthority":False,"publicationAuthority":False}


def probe_original_disk_origin(evidence,plan,plan_sha,*,release,source,launcher_sha):
    """Compare the two real predecessor native gates on supplied review bytes, before any host read."""
    exact_pin(plan,plan_sha,32768)
    doc=json.loads(plan,object_pairs_hook=pairs)
    need(doc.get("sourceManifestSha256")==source["sourceManifestSha256"]!=OLD_SOURCE and
         doc.get("launcherSha256")==launcher_sha and re.fullmatch(r"[0-9a-f]{64}",launcher_sha),
         "Expected candidate plan and matching launcher digest")
    disk={}
    exec(compile(original(evidence,"disk_plan"),"original-disk-plan.py","exec"),disk)
    need(disk["SOURCE"]==OLD_SOURCE,"Original native plan origin differs")
    # Isolate the source-field discrepancy only when the entire original-shape control passes.
    # Larger/new-runtime plans can require additional changes and do not qualify as this control.
    disk["validate"]({**doc,"sourceManifestSha256":disk["SOURCE"]},launcher_sha)
    try:
        disk["validate"](doc,launcher_sha)
    except ValueError as exc:
        need(str(exc)=="Wrong bounded disk calibration plan","Unexpected original native plan refusal")
    else:
        raise ValueError("Original physical verifier accepted a changed candidate source")
    source_text=original(evidence,"disk_source")
    origins=original(evidence,"origin_paths")
    from types import SimpleNamespace
    oldscope={"Path":PurePosixPath}
    exec(assignment(origins,"NODE")+"\n"+assignment(origins,"NATIVE_DIRECTORY"),oldscope)
    env={"Path":PurePosixPath,"N":oldscope["NODE"],
         "evidence_paths":SimpleNamespace(NATIVE_DIRECTORY=oldscope["NATIVE_DIRECTORY"])}
    exec(assignment(source_text,"NODE")+"\n"+assignment(source_text,"READONLY")+"\n"+function(source_text,"original_module"),env)
    candidate=PurePosixPath(scope(release,source["sourceCommit"])["nativeRoot"])/"private-moving-suffix-readonly-v1"
    node=str(env["NODE"])
    try:
        env["original_module"]({"_EXE":node,"_CMDLINE":f"{node} {candidate}/replay_suffix_job.mjs {plan_sha}"},plan_sha)
    except ValueError as exc:
        need(str(exc)=="Cannot authenticate actual replay executable, script directory and plan argv","Unexpected original argv refusal")
    else:
        raise ValueError("Original job verifier accepted candidate operational namespace")
    return {"planSourceMismatch":True,"candidateArgvAccepted":False,"actualInvocationVerified":False,
            "originalSourceManifestSha256":disk["SOURCE"],"originalRuntimeSha256":disk["RUNTIME"],
            "candidateSourceManifestSha256":source["sourceManifestSha256"],"publicationAuthority":False}


def roster(text,name):
    groups=re.findall(r"^const "+name+r"=(\{\n[^}]{1,8192}\n\});$",text,re.M)
    need(len(groups)==1,"Missing or ambiguous stage roster "+name)
    rows=json.loads(groups[0],object_pairs_hook=pairs)
    need(all((safe_name(k) or (name=="stockPins" and k=="limits.json")) and re.fullmatch(r"[a-f0-9]{64}",v) for k,v in rows.items()),"Invalid stage roster member")
    return rows

def verify_stage(e,identity,parts,provided,stock_manifest):
    """Replay the original parent/worker checking function using only the supplied local bytes."""
    c=parts["custody"]
    main=c[PREFIX+"stage-main-v3.mjs"].decode()
    worker=c[PREFIX+"worker_bridge_v3.py"].decode()
    supervisor=c[PREFIX+"amo-held-supervisor-stage-v3.py"].decode()
    need(('const nativeRoot="'+identity["nativeRoot"]+'";') in main and ('const stock="'+identity["stockRoot"]+'";') in main and
         ('const unit="'+identity["heldUnit"]+'";') in main and identity["nativeRoot"] in worker and identity["heldUnit"] in worker and
         identity["nativeRoot"] in assignment(supervisor,"N") and identity["heldUnit"] in assignment(supervisor,"LIVE") and
         identity["releaseId"] in assignment(supervisor,"R"),"Stage, direct worker or supervisor targets another release")
    predecessor=original(e,"stage")
    need(all(assignment(predecessor,n)==assignment(supervisor,n) for n in ("D","TIP")) and
         function(predecessor,"exact_private_message")==function(supervisor,"exact_private_message"),
         "Historical private terminal identity changed")
    base=PurePosixPath(identity["nativeRoot"]);writer=base/"private-held-writer-tools-v1";stock=PurePosixPath(identity["stockRoot"])
    stage={str(writer/"amo-held-supervisor-stage-v3.py"):supervisor.encode(),str(writer/STAGE_MAIN):main.encode(),
           str(writer/STAGE_DIR/"worker_bridge_v3.py"):worker.encode()}
    source=original(e,"main")
    for group,root in (("localPins",writer/STAGE_DIR),("sharedPins",writer),("stockPins",stock)):
        rows=roster(main,group)
        expected=set(roster(source,group))
        if group=="stockPins":expected.update({"qualification-segments.mjs","resource-policy.mjs","limits.json"})
        need(set(rows)==expected,"Stage dependency roster differs: "+group)
        for name,pin in rows.items():
            member=str(root/name);raw=provided[member];exact_pin(raw,pin,2*1024**2)
            if member in stage:need(raw==stage[member],"Stage child source differs")
            if group=="stockPins":need(stock_manifest["verifier"].get("deploy/amo-expanded-liquidity-replay/"+name)==pin,
                                        "Stage dependency differs from candidate manifest")
            stage[member]=raw
    stage_names=["amo-held-supervisor-stage-v3.py",STAGE_MAIN,str(STAGE_DIR/"worker_bridge_v3.py"),str(STAGE_DIR/"stage-journal-v3.mjs")]
    native={name:sha(stage[str(writer/name)]) for name in stage_names}
    from types import SimpleNamespace
    env={"Path":PurePosixPath,"STAGE":native,"re":re,"digest":sha,"need":need}
    exec(function(original(e,"mixed"),"stage_gate"),env)
    local=SimpleNamespace(BASE=base,checked_bytes=lambda path,_cap:stage[str(path)])
    need(env["stage_gate"](local) is True,"Original stage/worker identity refusal")
    return {name:sha(raw) for name,raw in sorted(stage.items())}

def build(evidence,*,source,release,source_manifest,parts,reviewed_parts,stage_members):
    """Return small inert package members. reviewed_parts pins come from independent component review."""
    m=checked_source(source_manifest,source,release)
    identity=scope(release,source["sourceCommit"])
    original(evidence,"entry");original(evidence,"inventory")
    need(set(parts)==set(reviewed_parts)==COMPONENTS,"Wrong component families")
    component_receipts={}
    for role,files in parts.items():
        need(REQUIRED[role]<=set(files),"Missing required "+role+" member")
        rows=inventory(files);exact_pin(rows,reviewed_parts[role],64*1024)
        component_receipts[role]=reviewed_parts[role]
    # Inspect concrete native parent/child constants and digests in addition to the whole reviewed inventories.
    producer=parts["producer"];restored=parts["restoration"]
    native=producer["amo-held-native-qualifier-entry-v2.mjs"].decode()
    writer=producer["amo-held-writer-partner/held-writer-main-v2.mjs"].decode()
    need(identity["qualifierUnit"] in native and identity["nativeRoot"] in native and release in native
         and identity["stockRoot"] in writer and sha(native.encode()).encode() in producer["amo-held-supervisor-qualifier-v2.py"]
         and sha(writer.encode()).encode() in producer["amo-held-writer-child-v2.py"],
         "Qualifier, writer or direct child targets another release")
    for name,parent in (("amo-held-postwriter-entry-1024.mjs","amo-held-postwriter-supervisor-1024.py"),
                        ("amo-held-incumbent-entry-1024.mjs","amo-held-supervisor-incumbent-1024.py")):
        child=restored[current_name(name)]
        need(all(v.encode() in child for v in (identity["stockRoot"],identity["nativeRoot"],identity["heldUnit"])) and
             sha(child).encode() in restored[current_name(parent)],"Restoration parent/entry targets another release")
    need(sha(restored[current_name("stock_io_1024.py")]).encode() in restored[current_name("drain_restore_1024.py")],
         "Independent restoration baseline reader differs")
    proof=parts["producer"]["amo-held-qualification-partner/held-qualification.mjs"].decode()
    need(Q5 in proof and "proofofwork-amo-native-replay-eb1c7b45-q5.service" in proof and
         "83620281e5dd4d73bcb1ae4bad52a073" in proof,"Historical Q5 was relabeled")
    prior=json.loads(original(evidence,"history").splitlines()[-1])
    need(prior=={"verifiedFrames":742,"allocatedBytes":4691828736,"wireBytes":37084208278,
                 "historicalInventorySha256":HISTORICAL,"publicationAuthority":False},"Historical 742-frame origin differs")
    stage=verify_stage(evidence,identity,parts,stage_members,m)
    validators=phase_library(evidence,identity,source)
    select=dry_selector(evidence,identity,source)
    frame=parts["custody"]["amo-held-wal-capacity-partner/frame_link.py"]
    descriptor={"format":TYPE,"scope":identity,"sourceBinding":source,"componentInventories":component_receipts,
                "stageSources":stage,"originalOwnerInventorySha256":OLD["inventory"][1],
                "historical742InventorySha256":HISTORICAL,"historicalQ5Sha256":Q5,
                "drySelectorSha256":sha(select),"historicalFrameVerifierSha256":sha(frame),
                "phaseVerifierSha256":sha(validators),"runEntry":None,"publicationAuthority":False}
    return {"owner-review-v4.json":canonical(descriptor),"owner-phase-v4.py":validators,
            "owner-dry-selector-v4.py":select,"owner-historical-frame-link-v4.py":frame}

def review_window(evidence,package,*,reviewed_package,plan,plan_sha,window,window_sha,supervisor_sha,attempt,now_ms,
                  observed_boot,selected_boot,observed_invocation,selected_invocation,approval_message):
    """Inspect supplied prospective authority locally. Never create a window, consume an attempt, or acquire a lock."""
    need(set(package)=={"owner-review-v4.json","owner-phase-v4.py","owner-dry-selector-v4.py","owner-historical-frame-link-v4.py"},"Unexpected owner member")
    digest=sha(canonical({k:sha(v) for k,v in sorted(package.items())}))
    need(digest==reviewed_package,"Owner package changed")
    exact_pin(plan,plan_sha,64*1024);exact_pin(window,window_sha,64*1024)
    info=json.loads(package["owner-review-v4.json"],object_pairs_hook=pairs)
    need(info.get("format")==TYPE and info.get("runEntry") is None and info.get("publicationAuthority") is False and
         sha(package["owner-phase-v4.py"])==info["phaseVerifierSha256"],"Wrong inert owner package")
    need(all(isinstance(v,str) and re.fullmatch("[a-f0-9]{32}",v) and int(v,16)>0 for v in
             (selected_boot,observed_boot,selected_invocation,observed_invocation)) and
         (observed_boot,observed_invocation)==(selected_boot,selected_invocation),"Boot or invocation scope differs")
    phase=json.loads(plan,object_pairs_hook=pairs);approval=json.loads(window,object_pairs_hook=pairs)
    need(approval.get("ownerApprovalMessageId")==approval_message and
         supervisor_sha!=OLD["entry"][1],"Historical supervisor or unrelated approval")
    expected=phase_library(evidence,info["scope"],info["sourceBinding"])
    need(expected==package["owner-phase-v4.py"],"Phase verifier is not the reviewed original logic")
    env={};exec(compile(expected,"owner-phase-v4.py","exec"),env)
    allocations=env["plan_data"](phase)
    result=env["validate_owner"](approval,window_sha,attempt=attempt,supervisor_sha=supervisor_sha,plan_sha=plan_sha,
                                 now_ms=now_ms,phases=allocations)
    return {"format":"pow-amo-held-owner-window-review-v4","releaseId":info["scope"]["releaseId"],
            "phasePlanSha256":plan_sha,"ownerWindowSha256":result["authoritySha256"],"ownerPackageSha256":digest,
            "restorationByMs":result["restorationByMs"],"runEntry":None,"publicationAuthority":False}

def probe_original_provider(evidence,request,request_sha,*,candidate_source,candidate_release,candidate_runtime_sha):
    """Exercise original source guards in memory. Incompatible scopes return before any privileged provider read."""
    from types import ModuleType
    def loaded(name,path,pin):
        path=Path(evidence)/path
        raw=path.read_bytes();exact_pin(raw,pin,256*1024)
        m=ModuleType(name);m.__file__=str(path)
        exec(compile(raw,str(path),"exec"),vars(m))
        return m
    req=json.loads(request,object_pairs_hook=pairs)
    need(req.get("releaseId")==candidate_release and req.get("sourceManifestSha256")==candidate_source["sourceManifestSha256"]
         and req["releaseId"]!=OLD_RELEASE and req["sourceManifestSha256"]!=OLD_SOURCE and
         req.get("format")=="pow-amo-private-pre-admission-request-v1","Expected exact candidate dry request")
    exact_pin(request,request_sha,32768)
    dry=loaded("owner_predecessor_dry","amo-private-pre-admission-review-partner/review_entry.py",
               "0f4ebacdfdadc8703aee07b11e08c0de9e748cc7beb0d6598b3755987fd9f6d3")
    mixed=loaded("owner_predecessor_mixed",*OLD["mixed"])
    frame=loaded("owner_predecessor_frame","amo-held-wal-capacity-partner/frame_link.py",
                 "c5279f233ff083057efab3111c1922d07334115812077b4f40288645938b179e")
    need(dry.RELEASE==OLD_RELEASE and dry.SOURCE==OLD_SOURCE and re.fullmatch(r"[a-f0-9]{64}",candidate_runtime_sha) and
         mixed.MIXED_RUNTIME=="94c989742a07cd7b28e1cab198a266fdbb8ebc02a89b84c2bd5fb4de996070ae" and
         mixed.MIXED_RUNTIME!=candidate_runtime_sha,"Refuse original runtime probing or a missing candidate runtime pin")
    def refusal(action,expected):
        try:action()
        except ValueError as exc:
            need(str(exc)==expected,"Unexpected refusal instead of named predecessor guard")
            return expected
        raise ValueError("Archived predecessor unexpectedly accepted candidate")
    first=refusal(lambda:dry.read_request(request,request_sha),"Wrong release request")
    second=refusal(lambda:mixed.open_bundle(runtime_sha256=candidate_runtime_sha,request_sha256=request_sha,
          invocation=None,supervisor_sha256=candidate_runtime_sha,ports={}),"Missing reviewed owner input digests")
    # The old reader rejects the differing sourceBinding before it inspects row payloads or calibration values.
    # Only common comparison fields are constructed here; no native report or native custody is asserted.
    old={"tip":frame.expected_tip("875"),"anchor":{"height":977229,"hash":frame.ANCHOR_HASH},"databaseIdentity":{},
         "declaration":{},"sourceBinding":{**candidate_source,"sourceCommit":frame.COMMIT,"sourceTree":frame.TREE,"sourceManifestSha256":frame.MANIFEST}}
    third=refusal(lambda:frame.check_replay("875",old,{**old,"sourceBinding":candidate_source},()),
                  "Different historical replay envelope: 875")
    return {"format":"pow-amo-held-predecessor-provider-comparison-v1","requestSha256":request_sha,
            "readRequestRefusal":first,"mixedOwnerRefusal":second,"historicalFrameRefusal":third,
            "originalReleaseId":dry.RELEASE,"originalSourceManifestSha256":dry.SOURCE,
            "originalMixedRuntimeSha256":mixed.MIXED_RUNTIME,"currentSourceManifestSha256":candidate_source["sourceManifestSha256"],
            "physicalEvidenceVerified":False,"publicationAuthority":False}
