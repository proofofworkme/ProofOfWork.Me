"""Pure source admission for an independently pinned owner review; no write or launch capability."""
import hashlib
import re

ANCESTOR = "eb1c7b45063c190b37bed1fe72f9768ad034f281"
ANCESTOR_TREE = "d77abaad8dd7558b6a66c9b8151859c1fe4dc16e"
PREFIX = "deploy/amo-expanded-liquidity-replay/"
OTHER = {"OP_RETURN_INFRASTRUCTURE.md", "release-impact.json", "repository-hygiene.json",
         "scripts/check-amo-expanded-liquidity-replay.test.mjs"}

def need(ok, why):
    if not ok:
        raise ValueError(why)

def _digest(raw):
    return hashlib.sha256(raw).hexdigest()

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
        need(type(review) is dict and set(review) == {"format", "ancestorCommit", "ancestorTree", "changes"} and
             review["format"] == "pow-amo-reviewed-source-delta-v1" and
             review["ancestorCommit"] == ANCESTOR and review["ancestorTree"] == ANCESTOR_TREE,
             "Explicit original source review required")
        # The command must succeed; a failed merge-base is never an approval.
        git("merge-base", "--is-ancestor", ANCESTOR, source["sourceCommit"])
        changed = git("diff", "--name-only", "-z", ANCESTOR, source["sourceCommit"]).decode().split("\0")
        need(changed[-1] == "", "Malformed source delta")
        changed = changed[:-1]
        rows = review["changes"]
        need(type(rows) is dict and sorted(rows) == sorted(changed) and len(set(changed)) == len(changed) and changed,
             "Reviewed source delta does not match the exact candidate")
        for name, row in rows.items():
            need(type(name) is str and ".." not in name.split("/") and not name.startswith("/") and
                 (name in OTHER or name.startswith(PREFIX)) and type(row) is dict and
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
