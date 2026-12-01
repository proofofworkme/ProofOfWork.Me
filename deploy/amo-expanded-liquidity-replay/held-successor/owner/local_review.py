"""Local in-memory composition of the three candidate renderers; never starts a service or writes a package."""
import importlib.util
import json
from pathlib import Path
import subprocess

HERE=Path(__file__).resolve().parent
HELD=HERE.parent
STOCK=HELD.parent

def module(path,name):
    spec=importlib.util.spec_from_file_location("amo_owner_build_"+name,path)
    obj=importlib.util.module_from_spec(spec);spec.loader.exec_module(obj)
    return obj

core=module(HERE/"compose.py","core")
checkout_admission=module(HERE/"checkout_review.py","checkout")

def prepare(evidence,*,source,source_manifest,release,advance,baseline_sha256,prepared_root=None,private_invocation=None):
    """Build review artifacts from the current local checkout and original inputs, without using supplied program bytes."""
    core.checked_source(source_manifest,source,release)
    e=Path(evidence).resolve(strict=True)
    custody=module(HELD/"custody/render.py","custody")
    restoration=module(HELD/"restoration/render.py","restore")
    def stock_pins(names):
        return {k:core.sha((STOCK/k).read_bytes()) for k in names}
    pins=stock_pins(custody.STOCK_FILES)
    changed=custody.render(e,STOCK/"qualification-segments.mjs",pins["qualification-segments.mjs"],
                           source=source,release=release,stock_pins=pins)
    current={k:new.encode() for k,(_,new) in changed.items()}
    profile={"sourceBinding":source,"releaseId":release,"custodyNormalizerSha256":core.sha(current["amo-normalize-held-spool-evidence.mjs"])}
    core.need((prepared_root is None)==(private_invocation is None),"Both original prepared root and seed replay invocation are required")
    if prepared_root is not None:profile.update(preparedRoot=prepared_root,privateReplayInvocationId=private_invocation)
    script='import {renderOperations} from "../producer-writer/render.mjs";process.stdout.write(JSON.stringify(renderOperations(process.argv[1],JSON.parse(process.argv[2]))));'
    result=subprocess.run(["/usr/bin/node","--input-type=module","-e",script,str(e),json.dumps(profile)],cwd=HERE,
                          env={"PATH":"/usr/bin:/bin","LC_ALL":"C"},stdin=subprocess.DEVNULL,stdout=subprocess.PIPE,timeout=20,check=True)
    core.need(len(result.stdout)<8*1024**2,"Unexpected local producer renderer size")
    producer={k:v.encode() for k,v in json.loads(result.stdout,object_pairs_hook=core.pairs).items()}
    fences=restoration.render_private(e,release)
    names={"preflight.mjs","publish-cli.mjs","storage.mjs","../../server/db/native-transition-storage.mjs",
           "publish.mjs","qualification-segments.mjs","publication-input.mjs","limits.mjs","resource-policy.mjs","limits.json","records.mjs","relations.mjs",
           "offlock/custody.mjs","offlock/session-adoption.mjs","offlock/detached-cli-plan.mjs",
           "extension.sql","publish.sql","offlock/adopt-native-chunks.sql"}
    restored=restoration.render_entries(e,source,release,stock_pins(names),{k:core.sha(v.encode()) for k,v in fences.items()},
             core.sha(producer["amo-held-writer-partner/held-guarded-publish.mjs"]),advance,baseline_sha256=baseline_sha256)
    groups={"producer":producer,"custody":current,"restoration":{k:v.encode() for k,v in restored.items()}}
    owner=core.scope(release,source["sourceCommit"]);writer=Path(owner["nativeRoot"])/"private-held-writer-tools-v1"
    main=current[core.PREFIX+"stage-main-v3.mjs"].decode();known=core.original(e,"main")
    stage={}
    for group,root in (("localPins",writer/core.STAGE_DIR),("sharedPins",writer),("stockPins",Path(owner["stockRoot"]))):
        original=core.roster(known,group)
        for name,expected in core.roster(main,group).items():
            if group=="stockPins":
                raw=(STOCK/name).read_bytes()
            else:
                key=name if group=="sharedPins" else str(core.STAGE_DIR/name)
                if group=="localPins" and name in ("worker_bridge_v3.py","stage-journal-v3.mjs"):key=core.PREFIX+name
                candidates=[files[key] for files in groups.values() if key in files]
                if candidates:
                    core.need(all(raw==candidates[0] for raw in candidates),"Different current renderings for "+key);raw=candidates[0]
                else:
                    core.need(original.get(name)==expected,"Unreviewed current dependency "+name)
                    raw=(e/key).read_bytes()
            core.exact_pin(raw,expected,2*1024**2);stage[str(root/name)]=raw
    return groups,stage

def build(evidence,*,source,source_manifest,release,advance,baseline_sha256,reviewed_parts):
    parts,members=prepare(evidence,source=source,source_manifest=source_manifest,release=release,
                          advance=advance,baseline_sha256=baseline_sha256)
    return core.build(evidence,source=source,release=release,source_manifest=source_manifest,
                      parts=parts,reviewed_parts=reviewed_parts,stage_members=members)

def read_local(path,maximum):
    with Path(path).open("rb") as f:
        raw=f.read(maximum+1)
    core.need(0<len(raw)<=maximum,"Local review input is empty or oversized")
    return raw


def verify_local(evidence,manifest_path,selection_path,selection_sha,*,dry_request=None,dry_request_sha=None):
    """Read a clean committed candidate and original evidence only. No run or hold entry is exposed."""
    raw=read_local(selection_path,64*1024)
    core.exact_pin(raw,selection_sha,64*1024)
    doc=json.loads(raw,object_pairs_hook=core.pairs)
    version=doc.get("format")
    fields={"format","sourceBinding","releaseId","advance","baselineSha256","componentInventories"}
    core.need((version=="pow-amo-held-owner-package-review-selection-v4" and set(doc)==fields) or
              (version=="pow-amo-held-owner-package-review-selection-v5" and set(doc)==fields|{"sourceReview"}),
              "Unexpected owner review selection")
    source=doc["sourceBinding"]
    manifest=read_local(manifest_path,2*1024*1024)
    source_manifest=core.checked_source(manifest,source,doc["releaseId"])
    def git(*args):
        proc=subprocess.run(["/usr/bin/git","--no-optional-locks","--no-replace-objects","-C",str(STOCK),*args],
              stdout=subprocess.PIPE,stdin=subprocess.DEVNULL,check=True,timeout=15,env={"PATH":"/usr/bin:/bin","LC_ALL":"C"})
        return proc.stdout
    def checkout():
        checkout_admission.verify_checkout(git,source,source_manifest,doc.get("sourceReview"))
    checkout()
    out=build(evidence,source=source,source_manifest=manifest,release=doc["releaseId"],advance=doc["advance"],
              baseline_sha256=doc["baselineSha256"],reviewed_parts=doc["componentInventories"])
    checkout()
    pin=core.sha(core.canonical({k:core.sha(v) for k,v in sorted(out.items())}))
    result={"composition":json.loads(out["owner-review-v4.json"]),"sourceSelectionSha256":selection_sha,"packageSha256":pin}
    core.need((dry_request is None)==(dry_request_sha is None),"Supply both dry request and its independent pin")
    if dry_request is not None:
        result["drySelection"]=core.review_selection(evidence,out,read_local(dry_request,32768),dry_request_sha,reviewed_package=pin)
    return result

if __name__=="__main__":
    import argparse
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action",choices=["verify-local"])
    parser.add_argument("evidence");parser.add_argument("manifest");parser.add_argument("selection");parser.add_argument("selection_sha256")
    parser.add_argument("--dry-request");parser.add_argument("--dry-request-sha256")
    args=parser.parse_args()
    print(json.dumps(verify_local(args.evidence,args.manifest,args.selection,args.selection_sha256,
                                       dry_request=args.dry_request,dry_request_sha=args.dry_request_sha256),sort_keys=True,separators=(",",":")))
