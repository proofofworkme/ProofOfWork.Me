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

# The approved repair package is immutable; final AMO source must descend from it.
BOOT_PACKAGE_AUTHORITY = {'commit': '38dba096b6298535cbcb00c0afb3fdac39f5e894', 'tree': 'a15f6ac3d9f8b0475fe08f7cd3132a21d76b474a', 'packageSha256': 'b42ac388ef9e3ff7e28f043093e3e607f603fdb8f69c324269e656179a139529', 'packageBytes': 4277, 'changes': {'OP_RETURN_INFRASTRUCTURE.md': {'oldSha256': 'b461151a9a8c8874d3d5ed9bdf7b6230bacb989bb3d739adbf95d540e8833a46', 'newSha256': 'c5ca96a440b18fee3dadac15d4a9a88628914b67ec38f44a2936e1af6f0a1b0d'}, 'deploy/audit30/ui-release-policy.py': {'oldSha256': 'aae1600af74fdaff21468e422d1a08f086e02db72267ce50c645f2b34800014c', 'newSha256': 'cc52e75c8be6ae514049932dd6ea84b844e4f47cae2ec44076878b586122ba89'}, 'deploy/audit30/ui-storage.py': {'oldSha256': 'd21d1af409153790c03fe1b87a653713e4e094d2cd74e3f9dfa51bf163a70737', 'newSha256': 'fe05646ea1dacfe008488b93ea21d925b4c749a07407b7007e88d44cf461f16b'}, 'deploy/ui-retention/check-boot-attestation-storage.test.py': {'oldSha256': None, 'newSha256': 'd06740ba067d074d3a66954b1d8eb7993ad1c24e4c6e02a7b11bd3af2a21e882'}, 'deploy/ui-retention/check-boot-completion-bridge.test.py': {'oldSha256': None, 'newSha256': '903bb0029f57e2b5f4e7319744d4ce06c850a8ef6fc767ce839b521db7d3a160'}, 'deploy/ui-retention/check-boot-completion-lineage.test.py': {'oldSha256': None, 'newSha256': '3bef2bc60ea6af420f20b22e7fa0f50148e2ae17190d0b15b8c519d81a6b3a89'}, 'deploy/ui-retention/install_lifecycle.py': {'oldSha256': '0c3ec651a2bd5e406d07c3f37b0bcc7a069b22bbc5be1902476b0e95af2f7416', 'newSha256': '5fc522b4f42506de0abfe22f9cb765a48e30533d0d2288c171e9f3296e9dac89'}, 'deploy/ui-retention/lifecycle_remote.py': {'oldSha256': 'a22c3c60afd4f87547fe19483c9d4370706f35c6e12aea1dae79a3df19d980d2', 'newSha256': '281a0adaf22c0460f1b125112914ffd04a8b1637a26a2ef432de59733e20937d'}, 'deploy/ui-retention/retirement_receipt.py': {'oldSha256': '3391f1786008d59b34c7624a369e9a4fa911e0a69969947eb90ee326a2ccf6b1', 'newSha256': '89a503dc6b965aa6126d261464e718aaae9588250741bf88cf38f8ace4285df8'}, 'release-impact.json': {'oldSha256': '9cea4d1500b32ccbfc49b1f1510ae350bedea9a8c29e774c546de710945c19cb', 'newSha256': 'f00c5cf6810eaec82eb09b7029142f02c13f684e9a5ec4a36902243af3f42988'}, 'scripts/check-ui-boot-completion.test.mjs': {'oldSha256': None, 'newSha256': '28852afce7eebd79475ee26cb7595a6316d4b37726c00cb263d9ca77f578701c'}}}
BOOT_PACKAGE_PARENT = "80d2325107ebdaf1ed28abdc9bf38e9efb5ae615"
BOOT_PACKAGE_PARENT_TREE = "2a0b4289efda21e53e9cf07305dd1b5ed60695b7"
BOOT_PACKAGE_FILES = frozenset({
    "deploy/audit30/ui-storage.py", "deploy/audit30/ui-release-policy.py",
    "deploy/ui-retention/install_lifecycle.py", "deploy/ui-retention/lifecycle_remote.py",
    "deploy/ui-retention/retirement_receipt.py",
})
BOOT_TEST_FILES = frozenset({
    "deploy/ui-retention/check-boot-attestation-storage.test.py",
    "deploy/ui-retention/check-boot-completion-bridge.test.py",
    "deploy/ui-retention/check-boot-completion-lineage.test.py",
    "scripts/check-ui-boot-completion.test.mjs",
})
BOOT_REPAIR_PATHS = BOOT_PACKAGE_FILES | BOOT_TEST_FILES | {"OP_RETURN_INFRASTRUCTURE.md", "release-impact.json"}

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


def verify_boot_package(git, source, maintenance, package):
    """A fixed package-source commit precedes this AMO admission commit; never predict either."""
    authority = BOOT_PACKAGE_AUTHORITY
    need(type(authority) is dict and set(authority)=={"commit","tree","packageSha256","packageBytes","changes"}
         and all(type(authority[k]) is str and re.fullmatch("[a-f0-9]{40}",authority[k]) for k in ("commit","tree"))
         and type(authority["packageSha256"]) is str and re.fullmatch("[a-f0-9]{64}",authority["packageSha256"])
         and type(authority["packageBytes"]) is int and 0 < authority["packageBytes"] <= 65536
         and type(authority["changes"]) is dict and set(authority["changes"])==BOOT_REPAIR_PATHS,
         "Boot package authority is unset or differs")
    # Reopen cdae as history, rather than relabeling its package as the new source.
    verify_maintenance_package(git, {"sourceCommit":MAINTENANCE_COMMIT,"sourceTree":MAINTENANCE_TREE}, maintenance)
    commit, tree = authority["commit"], authority["tree"]
    need(git("rev-parse",commit+"^{tree}").decode().strip()==tree
         and git("rev-parse",commit+"^@").decode().splitlines()==[BOOT_PACKAGE_PARENT]
         and git("rev-parse",BOOT_PACKAGE_PARENT+"^{tree}").decode().strip()==BOOT_PACKAGE_PARENT_TREE,
         "Boot package source ancestry differs")
    git("merge-base","--is-ancestor",commit,source["sourceCommit"])
    changed = git("diff","--name-only","-z",BOOT_PACKAGE_PARENT,commit).decode().split("\0")
    need(changed[-1]=="" and len(set(changed[:-1]))==len(changed)-1
         and set(changed[:-1])==BOOT_REPAIR_PATHS, "Boot repair source scope differs")
    for name, pair in authority["changes"].items():
        need(type(pair) is dict and set(pair)=={"oldSha256","newSha256"}, "Boot repair byte pins differ")
        for ref,key in ((BOOT_PACKAGE_PARENT,"oldSha256"),(commit,"newSha256")):
            exists = bool(git("ls-tree","--name-only",ref,"--",name))
            expected = pair[key]
            need((expected is None and not exists and key=="oldSha256") or
                 (type(expected) is str and re.fullmatch("[a-f0-9]{64}",expected) and exists
                  and _digest(git("show",ref+":"+name))==expected), "Boot repair source bytes differ")
    raw = (json.dumps(package,sort_keys=True,separators=(",",":"),allow_nan=False)+"\n").encode()
    need(type(package) is dict and set(package)=={"schema","sourceCommit","sourceTree","files"}
         and package["schema"]=="pow-ui-retention-package-v1"
         and (package["sourceCommit"],package["sourceTree"])==(commit,tree)
         and len(raw)==authority["packageBytes"] and _digest(raw)==authority["packageSha256"]
         and type(package["files"]) is dict and set(package["files"])==set(maintenance["files"]),
         "Exact reviewed boot package required")
    need({name for name in package["files"] if package["files"][name]!=maintenance["files"][name]}==BOOT_PACKAGE_FILES,
         "Boot package changed-file roster differs")
    for name,pin in package["files"].items():
        raw=git("show",commit+":"+name)
        need(pin=={"bytes":len(raw),"sha256":_digest(raw)} and git("show",source["sourceCommit"]+":"+name)==raw,
             "Frozen boot package source changed")
    for name in MAINTENANCE_FILES | BOOT_TEST_FILES:
        ref=commit if name in BOOT_PACKAGE_FILES | BOOT_TEST_FILES else MAINTENANCE_COMMIT
        need(git("show",source["sourceCommit"]+":"+name)==git("show",ref+":"+name),
             "Frozen boot exception source changed")
    return MAINTENANCE_FILES | BOOT_TEST_FILES


def selection_source_review(doc):
    """Keep legacy outer versions paired with their original source-review schema."""
    fields={"format", "sourceBinding", "releaseId", "advance", "baselineSha256", "componentInventories"}
    version=doc.get("format")
    if version=="pow-amo-held-owner-package-review-selection-v4":
        need(set(doc)==fields, "Unexpected owner review selection")
        return None
    formats={"pow-amo-held-owner-package-review-selection-v5":"pow-amo-reviewed-source-delta-v1",
             "pow-amo-held-owner-package-review-selection-v6":"pow-amo-reviewed-source-delta-v2",
             "pow-amo-held-owner-package-review-selection-v7":"pow-amo-reviewed-source-delta-v3",
             "pow-amo-held-owner-package-review-selection-v8":"pow-amo-reviewed-source-delta-v4"}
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
              (review.get("format")=="pow-amo-reviewed-source-delta-v3" and set(review)==fields|{"maintenancePackage", "fixtureCorrections"}) or
              (review.get("format")=="pow-amo-reviewed-source-delta-v4" and set(review)==fields|{"maintenancePackage", "fixtureCorrections", "bootGuardPackage"})) and
             review["ancestorCommit"] == ANCESTOR and review["ancestorTree"] == ANCESTOR_TREE,
             "Explicit original source review required")
        extra=(verify_maintenance_package(git, source, review["maintenancePackage"])
               if review["format"] in ("pow-amo-reviewed-source-delta-v2", "pow-amo-reviewed-source-delta-v3") else frozenset())
        if review["format"]=="pow-amo-reviewed-source-delta-v4":
            extra=verify_boot_package(git, source, review["maintenancePackage"], review["bootGuardPackage"])
        if review["format"] in ("pow-amo-reviewed-source-delta-v3", "pow-amo-reviewed-source-delta-v4"):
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
