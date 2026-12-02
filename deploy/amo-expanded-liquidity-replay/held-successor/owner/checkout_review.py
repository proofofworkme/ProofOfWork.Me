"""Pure source admission for an independently pinned owner review; no write or launch capability."""
import hashlib
import json
import re

ANCESTOR = "eb1c7b45063c190b37bed1fe72f9768ad034f281"
ANCESTOR_TREE = "d77abaad8dd7558b6a66c9b8151859c1fe4dc16e"
PREFIX = "deploy/amo-expanded-liquidity-replay/"
OTHER = {"OP_RETURN_INFRASTRUCTURE.md", "release-impact.json", "repository-hygiene.json",
         "scripts/check-amo-expanded-liquidity-replay.test.mjs"}

# Immutable maintenance authority is separate from the final AMO source commit.
MAINTENANCE_COMMIT = "cdae91b3fbdf4c32966fa4c5049fac549418166b"
MAINTENANCE_TREE = "103e49fd7566efdeeade7179f3a313c28d738a23"
MAINTENANCE_PACKAGE_SHA = "c037e7509f8829e87ac1bd5e479286aead109fb663ed5818783960575f082815"
MAINTENANCE_FILES = frozenset({
    "deploy/audit30/check-ui-storage.test.py", "deploy/audit30/ui-release-policy.py",
    "deploy/audit30/ui-storage.py", "deploy/ui-retention/check-lifecycle-remote.test.py",
    "deploy/ui-retention/check-monthly-lineage.test.py", "deploy/ui-retention/check-monthly-log-rotation.test.py",
    "deploy/ui-retention/install_lifecycle.py", "deploy/ui-retention/lifecycle_remote.py",
    "deploy/ui-retention/retirement_receipt.py", "scripts/check-ui-monthly-rotation.test.mjs",
})


# Only these reviewed test corrections may differ from the maintenance anchor.
FIXTURE_CORRECTIONS = {'deploy/publish/check-amo-stage-installer.test.py': {'oldSha256': '1d811d1ab647e9d5dc6d418fa4c10562de95d45ec4b3941e09fef0257b819ac1', 'newSha256': '8731141ba907e129cd011133c73ba58b620a9cb4b40c476f2cc050e731dc1c82'}, 'deploy/ui-retention/check-scratch-successor.test.py': {'oldSha256': '040f4f56c17a8259923486fd637e5603e7211fc7040c4d8480fd036e0751b63a', 'newSha256': '97a13bfdba3ba296a394fde9173ba9efe1b21327240c55baef906867ae67462f'}}

def need(ok, why):
    if not ok:
        raise ValueError(why)

def _digest(raw):
    return hashlib.sha256(raw).hexdigest()

def verify_maintenance_package(git, source, package):
    """Authenticate the fixed cdae package; never relabel it as the AMO descendant."""
    raw = (json.dumps(package, sort_keys=True, separators=(",", ":"), allow_nan=False)+"\n").encode()
    need(type(package) is dict and set(package)=={"schema", "sourceCommit", "sourceTree", "files"}
         and package["schema"]=="pow-ui-retention-package-v1"
         and (package["sourceCommit"], package["sourceTree"])==(MAINTENANCE_COMMIT, MAINTENANCE_TREE)
         and len(raw)==4277 and _digest(raw)==MAINTENANCE_PACKAGE_SHA,
         "Exact reviewed maintenance package required")
    need(git("rev-parse", MAINTENANCE_COMMIT+"^{tree}").decode().strip()==MAINTENANCE_TREE,
         "Pinned maintenance source tree changed")
    git("merge-base", "--is-ancestor", MAINTENANCE_COMMIT, source["sourceCommit"])
    need(type(package["files"]) is dict and len(package["files"])==30, "Maintenance package roster changed")
    for name, pin in package["files"].items():
        raw = git("show", MAINTENANCE_COMMIT+":"+name)
        need(pin=={"bytes":len(raw), "sha256":_digest(raw)}
             and git("show", source["sourceCommit"]+":"+name)==raw,
             "Frozen maintenance package source changed")
    for name in MAINTENANCE_FILES:
        need(git("show", source["sourceCommit"]+":"+name)==git("show", MAINTENANCE_COMMIT+":"+name),
             "Frozen maintenance exception source changed")
    return MAINTENANCE_FILES


def verify_fixture_corrections(git, source, corrections):
    need(type(corrections) is dict and corrections==FIXTURE_CORRECTIONS,
         "Exact reviewed fixture corrections required")
    for name, pin in FIXTURE_CORRECTIONS.items():
        need(_digest(git("show", MAINTENANCE_COMMIT+":"+name))==pin["oldSha256"]
             and _digest(git("show", source["sourceCommit"]+":"+name))==pin["newSha256"],
             "Reviewed fixture source changed")
    return frozenset(FIXTURE_CORRECTIONS)


def selection_source_review(doc):
    """Keep legacy outer versions paired with their original source-review schema."""
    fields={"format", "sourceBinding", "releaseId", "advance", "baselineSha256", "componentInventories"}
    version=doc.get("format")
    if version=="pow-amo-held-owner-package-review-selection-v4":
        need(set(doc)==fields, "Unexpected owner review selection")
        return None
    formats={"pow-amo-held-owner-package-review-selection-v5":"pow-amo-reviewed-source-delta-v1",
             "pow-amo-held-owner-package-review-selection-v6":"pow-amo-reviewed-source-delta-v2",
             "pow-amo-held-owner-package-review-selection-v7":"pow-amo-reviewed-source-delta-v3"}
    need(version in formats and set(doc)==fields|{"sourceReview"}
         and type(doc["sourceReview"]) is dict and doc["sourceReview"].get("format")==formats[version],
         "Unexpected owner review selection")
    return doc["sourceReview"]


def verify_checkout(git, source, manifest, review=None):
    """git returns bytes. The enclosing caller authenticates the full selection digest independently."""
    head = git("rev-parse", "HEAD", "HEAD^{tree}").decode().strip().splitlines()
    need(head == [source["sourceCommit"], source["sourceTree"]] and
         not git("status", "--porcelain", "--untracked-files=all"), "Clean exact candidate checkout required")
    need(git("rev-parse", ANCESTOR+"^{tree}").decode().strip() == ANCESTOR_TREE,
         "Pinned original ancestor tree changed")
    if review is None:
        need(git("rev-parse", "HEAD^@").decode().strip() == ANCESTOR,
             "Legacy selection requires its original direct successor")
    else:
        fields={"format", "ancestorCommit", "ancestorTree", "changes"}
        need(type(review) is dict and
             ((review.get("format")=="pow-amo-reviewed-source-delta-v1" and set(review)==fields) or
              (review.get("format")=="pow-amo-reviewed-source-delta-v2" and set(review)==fields|{"maintenancePackage"}) or
              (review.get("format")=="pow-amo-reviewed-source-delta-v3" and set(review)==fields|{"maintenancePackage", "fixtureCorrections"})) and
             review["ancestorCommit"] == ANCESTOR and review["ancestorTree"] == ANCESTOR_TREE,
             "Explicit original source review required")
        extra=(verify_maintenance_package(git, source, review["maintenancePackage"])
               if review["format"] in ("pow-amo-reviewed-source-delta-v2", "pow-amo-reviewed-source-delta-v3") else frozenset())
        if review["format"]=="pow-amo-reviewed-source-delta-v3":
            extra=extra | verify_fixture_corrections(git, source, review["fixtureCorrections"])
        # The command must succeed; a failed merge-base is never an approval.
        git("merge-base", "--is-ancestor", ANCESTOR, source["sourceCommit"])
        changed = git("diff", "--name-only", "-z", ANCESTOR, source["sourceCommit"]).decode().split("\0")
        need(changed[-1] == "", "Malformed source delta")
        changed = changed[:-1]
        rows = review["changes"]
        need(type(rows) is dict and sorted(rows) == sorted(changed) and len(set(changed)) == len(changed) and changed,
             "Reviewed source delta does not match the exact candidate")
        need(not extra or {name for name in changed if name not in OTHER and not name.startswith(PREFIX)}==extra,
             "Maintenance source exception roster differs")
        for name, row in rows.items():
            need(type(name) is str and ".." not in name.split("/") and not name.startswith("/") and
                 (name in OTHER or name.startswith(PREFIX) or name in extra) and type(row) is dict and
                 set(row) == {"oldSha256", "newSha256"}, "Source change outside the reviewed AMO verifier scope")
            for ref, key in ((ANCESTOR, "oldSha256"), (source["sourceCommit"], "newSha256")):
                present = bool(git("ls-tree", "--name-only", ref, "--", name))
                expected = row[key]
                need((expected is None and not present) or
                     (type(expected) is str and re.fullmatch("[a-f0-9]{64}", expected) and present and
                      _digest(git("show", ref+":"+name)) == expected), "Reviewed source bytes changed")
            need(row["newSha256"] is not None, "Source review does not authorize deletion")
    need(type(manifest.get("verifier")) is dict and manifest["verifier"], "Missing pinned stock source closure")
    for name, digest in manifest["verifier"].items():
        need(type(name) is str and not name.startswith("/") and ".." not in name.split("/") and
             type(digest) is str and re.fullmatch("[a-f0-9]{64}", digest) and
             _digest(git("show", source["sourceCommit"]+":"+name)) == digest,
             "Current committed verifier differs from the reviewed source closure")
    return True
