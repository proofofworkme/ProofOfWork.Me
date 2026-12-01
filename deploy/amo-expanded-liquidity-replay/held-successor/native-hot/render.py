"""Render an exact current hot producer from the retained native v4 implementation.

No installation, host call, calibration, or physical capacity is inferred by rendering.
The source adapter is supplied by the independently reviewed current native provider.
"""
import ast
import hashlib
import json
import re
import runpy
from pathlib import Path

HERE = Path(__file__).resolve().parent
POLICY = runpy.run_path(str(HERE.parent.parent / "replay_policy.py"))["POLICY"]
CHECKED_SOURCE = runpy.run_path(str(HERE.parent / "owner" / "compose.py"))["checked_source"]
OLD_ROOT = "/var/lib/proofofwork/amo-standby/native-replay-eb1c7b45-20261129"
OLD_SOURCE = "4425fc647e6dd46804262d23d16f8fbd188a7eed4fd9d49768279cd38f7f5cd0"
OLD_RUNTIME = "0582c25a74d93fea6138e0c78aee4e2f2421899c351a5bfaaf11bb8e2e38d13e"
OLD_RELEASE = "eb1c7b45063c-20261129T002239Z"
SUFFIX = "amo-held-wal-suffix-partner/"
V4 = "amo-private-hot-lab-launcher-v4-partner/"
PINS = {
 "hot_suffix.py": (SUFFIX, "d82fbbe0d4d7cbf72bd0d4836771c6e5a77a178afff6d80bf5913972abf38fe4"),
 "hot_seed.py": (SUFFIX, "cd45a6c4f064d5c47660d5edfd758881e34511be3dfc295e7d79ebbc27977014"),
 "wal_suffix_wire.py": (SUFFIX, "f6f32ad4dfde2d08e43e8c1d7a7b3f3f87370e2a5788486f3e181c126849147c"),
 "lab_filesystem.py": (SUFFIX, "379f239150abf22cfe749beb870048f9a271403ffa42da359f0f687de83ea3fa"),
 "disk_peer.py": (V4, "38d6dc90f2cef6546d92c95752efe194f521269b8f2ab224cdf9f25ee1795f68"),
 "disk_plan.py": (V4, "60755fe92a04404209741bb375f90e9fa74ed56dce301732f60b663202107897"),
 "disk_worker.py": (V4, "dce9b6bdf0686c4db16c486f37ea070383afab083573c35e38c4f4f1baab0d50"),
 "disk_custody.py": (V4, "5639b8e486f90f10b29457ef9333823be6cdee8c3a16514879be1181b7d78643"),
 "disk_launcher.py": (V4, "bbc7374365d54c17fe7b170fa1f3f95f8a6f67f9477979822f9ad88bbbc829c4"),
 "disk_entry.py": (V4, "263526f7835d235f8647d8ec0bf89f4f1dd8de57c59bd17804cf3f83ea9164f4"),
}
SOURCE_FIELDS = {"sourceCommit", "sourceTree", "baselineCommit", "sourceManifestSha256", "dependencySha256", "baselineSourceSha256", "candidateSourceSha256"}

def need(ok, reason):
    if not ok:
        raise ValueError(reason)

def sha(raw):
    return hashlib.sha256(raw).hexdigest()

def original(evidence, name):
    folder, pin = PINS[name]
    raw = (Path(evidence) / folder / name).read_bytes()
    need(0 < len(raw) <= 256 * 1024 and sha(raw) == pin, "Original hot source differs: " + name)
    return raw.decode()

def replace(text, old, new, count=1):
    need(text.count(old) == count, "Reviewed hot source anchor differs: " + old[:70])
    return text.replace(old, new)

def function(text, name, replacement):
    node = [n for n in ast.parse(text).body if isinstance(n, (ast.FunctionDef, ast.AsyncFunctionDef)) and n.name == name]
    need(len(node) == 1, "Original function differs: " + name)
    lines = text.splitlines(keepends=True)
    return "".join(lines[:node[0].lineno - 1]) + replacement.rstrip() + "\n" + "".join(lines[node[0].end_lineno:])

def inventory(files):
    return "".join(sha(raw) + "  " + name + "\n" for name, raw in sorted(files.items())).encode()

ORIGINAL_LOADER = '''"""Reopen the unchanged original dependency resolver under its actual identity."""
import hashlib
import os
from pathlib import Path
import stat
import types
ORIGIN = Path("/var/lib/proofofwork/amo-standby/native-replay-eb1c7b45-20261129/private-moving-suffix-tools-v1/evidence_paths.py")
PIN = "6ece10c518965904f07c194167c4566a0226670d7f699d526660bdefd5954449"
def load():
    for parent in ORIGIN.parents:
        s = parent.lstat()
        if parent.resolve(strict=True) != parent or not stat.S_ISDIR(s.st_mode) or s.st_uid or s.st_gid or s.st_mode & 0o022:
            raise ValueError("Original hot dependency parent changed")
    with os.fdopen(os.open(ORIGIN, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK | os.O_NOATIME), "rb") as f:
        before = os.fstat(f.fileno())
        if not stat.S_ISREG(before.st_mode) or (before.st_uid, before.st_gid, before.st_nlink, stat.S_IMODE(before.st_mode)) != (0, 0, 1, 0o600) or not 0 < before.st_size <= 65536:
            raise ValueError("Original hot dependency custody changed")
        raw = f.read(65537)
        if before != os.fstat(f.fileno()) or before != ORIGIN.lstat() or len(raw) != before.st_size or hashlib.sha256(raw).hexdigest() != PIN:
            raise ValueError("Original hot dependency source changed")
    module = types.ModuleType("original_hot_dependency_resolver")
    module.__file__ = str(ORIGIN)
    exec(compile(raw, str(ORIGIN), "exec"), module.__dict__)
    return module
_original = load()
FIXED, WIRE_PATH, read_source, _protected = (_original.FIXED, _original.WIRE_PATH, _original.read_source, _original._protected)
'''

CURRENT_INVOCATION = '''def invocation(argv):
    need(len(argv)==3 and argv[0] in ('plan','launch','worker','verify') and HEX.fullmatch(argv[1]) and HEX.fullmatch(argv[2]),
         'Expected current hot action and independently pinned inventory/request')
    return argv[0], argv[1] if argv[0] in ('plan','launch') else argv[2]
'''
CURRENT_PREPARED = '''def check_prepared(plan, prepared):
    disk_plan.validate(plan,plan['launcherSha256'])
    need=disk_plan.need
    tip=plan['tip']
    need(prepared['privateSizingOnly'] is True and prepared['publicationAuthority'] is False and
         prepared['nativePreparationQualified'] is False and prepared['nativePreparationFormat']=='work-amo-private-native-preparation-v2' and
         prepared['calibrationOnly'] is True and
         prepared['tip']==tip and prepared['replaySha256']==plan['replaySha256'] and
         prepared['sourceBinding']==BINDING['sourceBinding'] and
         prepared['qualificationSha256']==plan['replay']['qualificationSha256'] and
         prepared['coldSelectionSha256']==plan['coldLineage']['selectionSha256'],
         'Current hot source is not the authenticated private preparation and cold lineage')
    blocks=prepared['blocks']
    slots=hot_suffix.slot_inputs(blocks,tip)
    old=sum(b['oldNativeBytes'] for b in blocks)
    new=sum(b['newNativeBytes'] for b in blocks)
    need(all(type(b[k]) is int and 0<b[k]<=128*1024**2 for b in blocks for k in ('oldNativeBytes','newNativeBytes')) and
         0<old<BINDING['maxNativeBytes'] and 0<new<=BINDING['maxNativeBytes'] and
         prepared['slotInputSha256']==hot_suffix.sha(hot_suffix.canon(slots)), 'Current hot full native scope differs')
'''

WIRE_BOUNDS = '''"""Finite native wire helpers for the current hot producer; no cold producer."""
import hashlib
import json
import re
M = 1024**2
START, LAST = 978104, @LAST@
def need(ok, reason):
    if not ok: raise ValueError(reason)
def bounded(value, high): return type(value) is int and 0 < value <= high
def pin(value): return isinstance(value, str) and re.fullmatch(r"[0-9a-f]{64}", value) is not None
def digest(raw): return hashlib.sha256(raw).hexdigest()
def canonical(value): return json.dumps(value, allow_nan=False, sort_keys=True, ensure_ascii=True, separators=(",", ":")).encode("ascii")
def host_guard(_lab): raise ValueError("The current hot runtime cannot run a cold WAL role")
'''

def render(evidence, *, source, release_id, manifest_bytes, boot_id, source_files, source_inventory_sha256):
    """Return exact source bytes, including RUNTIME.sha256. All pins are reviewed inputs.

    source_files must contain the concrete current disk_source.py adapter (plus its
    private dependencies). Its inventory digest is independently supplied; neither
    this function nor a fixture can claim that an actual native job succeeded.
    """
    # Reuse the owner composition validator: all seven source fields, native
    # engine inventories and dependency binding must match the full manifest.
    CHECKED_SOURCE(manifest_bytes, source, release_id)
    need(type(boot_id) is str and re.fullmatch("[a-f0-9]{32}", boot_id) and int(boot_id, 16) > 0, "Observed boot pin required")
    need(type(source_files) is dict and "disk_source.py" in source_files and 0 < len(source_files) <= 32 and
         all(re.fullmatch(r"[a-z][a-z0-9_]+\.(?:py|mjs)", n) and type(b) is bytes and 0 < len(b) <= 256*1024 for n,b in source_files.items()) and
         sha(inventory(source_files)) == source_inventory_sha256, "Current native source-adapter inventory differs")
    short = source["sourceCommit"][:8]
    native = "/var/lib/proofofwork/amo-standby/native-replay-" + short + "-" + release_id.split("-")[1][:8]
    last = POLICY["anchorHeight"] + POLICY["maxReplayBlocks"]
    files = {"original_sources.py": ORIGINAL_LOADER.encode(), "wal_suffix.py": WIRE_BOUNDS.replace("@LAST@", str(last)).encode(),
             "lab_filesystem.py": original(evidence, "lab_filesystem.py").encode()}
    hot = original(evidence, "hot_suffix.py")
    hot = replace(hot, "from evidence_paths import FIXED, read_source", "from original_sources import FIXED, read_source")
    hot = replace(hot, "START, BASE, LAST = 977230, stock.TIP[\"height\"], 977229 + 896", "SOURCE = " + repr(source["sourceManifestSha256"]) + "\nSTART, BASE, LAST = 977230, stock.TIP[\"height\"], " + str(last))
    hot = replace(hot, "eb1c7b45-", short + "-", 2)
    files["hot_suffix.py"] = hot.encode()
    files["hot_seed.py"] = original(evidence, "hot_seed.py").encode()
    wire = original(evidence, "wal_suffix_wire.py")
    wire = replace(wire, "from evidence_paths import FIXED, WIRE_PATH, read_source", "from original_sources import FIXED, WIRE_PATH, read_source")
    files["wal_suffix_wire.py"] = wire.encode()
    binding = {"format":"pow-amo-current-hot-binding-v1", "sourceBinding":source, "releaseId":release_id,
               "nativeRoot":native, "bootId":boot_id, "maxClosingHeight":last, "maxNativeBytes":POLICY["maxNativeBytes"],
               "sourceAdapterInventorySha256":source_inventory_sha256, "publicationAuthority":False}
    files["current_binding.py"] = ("# Exact rendered source/engine binding; no authority.\nBINDING = " + repr(binding) + "\n").encode()
    kernel_sha = sha(inventory(files))
    need(not (set(files) | {"disk_plan.py", "disk_worker.py", "disk_custody.py", "disk_launcher.py", "disk_peer.py", "disk_entry.py"}).intersection(source_files), "Source adapter shadows a hot kernel or control member")
    files.update(source_files)
    files["disk_plan.py"] = (HERE / "plan.py").read_bytes().replace(b"@KERNEL_SHA256@", kernel_sha.encode())
    for name in ("disk_worker.py", "disk_custody.py", "disk_launcher.py", "disk_peer.py"):
        text = original(evidence, name)
        if name == "disk_custody.py":
            text = replace(text, OLD_SOURCE, source["sourceManifestSha256"])
            text = replace(text, OLD_RUNTIME, kernel_sha)
        if name == "disk_launcher.py":
            text = replace(text, "2427bc349e43459ebbeb93663786db66", boot_id)
        if name in ("disk_worker.py", "disk_custody.py"):
            text = replace(text, PINS["hot_suffix.py"][1], sha(files["hot_suffix.py"]))
            text = replace(text, PINS["hot_seed.py"][1], sha(files["hot_seed.py"]))
        if name in ("disk_custody.py", "disk_launcher.py"):
            text = replace(text, OLD_ROOT, native)
            text = replace(text, "private-hot-lab-launcher-v4/disk_entry.py", "private-current-hot-v1/disk_entry.py")
        if name == "disk_worker.py":
            text = replace(text, "import disk_plan", "import disk_plan\nfrom current_binding import BINDING")
            text = function(text, "check_prepared", CURRENT_PREPARED)
            text = replace(text, "lab['bootId']==disk_plan.BOOT", "lab['bootId']==disk_plan.BOOT and lab['invocationId']!=plan['replay']['invocationId']")
        if name == "disk_custody.py":
            text = replace(text, "SOURCE_FORMAT = 'pow-amo-private-disk-calibration-plan-v1'", "SOURCE_FORMAT = 'pow-amo-current-hot-plan-v1'")
            text = replace(text, "amo-expanded-eb1c7b45-20261129T002239Z-scoped", "amo-expanded-" + release_id + "-scoped")
        if name == "disk_launcher.py":
            # The unchanged stock backup fence retains its actual protected origin.
            text = replace(text, "BACKUP_CODE = N/'private-held-writer-tools-v1/amo-held-backup-deadline-fence.py'",
                           "BACKUP_CODE = Path(" + repr(OLD_ROOT + "/private-held-writer-tools-v1/amo-held-backup-deadline-fence.py") + ")")
            text = replace(text, "from evidence_paths import _protected", "from original_sources import _protected")
        # These exact occurrences are only current lab/unit/socket names, never original evidence paths.
        count = {"disk_plan.py":1, "disk_worker.py":1, "disk_custody.py":3, "disk_launcher.py":1, "disk_peer.py":1}[name]
        text = replace(text, "-suffix-eb1c7b45-", "-suffix-" + short + "-", count)
        if name == "disk_peer.py":
            text = replace(text, "role in ('wal', 'seed', 'pair')", "role in ('seed', 'pair')", 2)
        need(name not in files, "Source adapter shadows a hot control member")
        files[name] = text.encode()
    entry = original(evidence, "disk_entry.py")
    entry = replace(entry, "NATIVE = Path(" + repr(OLD_ROOT) + ")", "NATIVE = Path(" + repr(native) + ")")
    entry = replace(entry, "PACKAGE = NATIVE/'private-hot-lab-launcher-v4'", "PACKAGE = NATIVE/'private-current-hot-v1'")
    entry = replace(entry, "ORIGINAL = NATIVE/'private-moving-suffix-tools-v1'", "ORIGINAL = Path(" + repr(OLD_ROOT + "/private-moving-suffix-tools-v1") + ")")
    # Keep the original package and dependency link checks byte-bound to eb1.
    a = entry.index("MEMBERS = frozenset("); b = entry.index("\nHEX =", a)
    entry = entry[:a] + "MEMBERS = frozenset(" + repr(tuple(sorted([*files, "disk_entry.py"]))) + ")" + entry[b:]
    entry = function(entry, "invocation", CURRENT_INVOCATION)
    entry = replace(entry, "p=plans.make(argv[2],argv[3],argv[4],argv[5:],pin)", "p=plans.read_request(argv[2],pin,read=protected)")
    entry = replace(entry, "native.canonical() is True and native.previous[0]==p['tip']", "native.canonical() is True and native.selected==p['tip']")
    files["disk_entry.py"] = entry.encode()
    for name, raw in files.items():
        if name.endswith(".py"):
            ast.parse(raw, filename=name)
    files["RUNTIME.sha256"] = inventory(files)
    return files
