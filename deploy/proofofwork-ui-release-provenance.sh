#!/usr/bin/env bash
# Authenticated release admission capability: pow-ui-stream-archive-verification-v1
set -Eeuo pipefail

command="${1:-verify}"
if (($# > 0)); then
  shift
fi
ui_root="${POW_UI_WWW_ROOT:-/var/www}"
archive_root="${POW_UI_RELEASE_ARCHIVE_ROOT:-/var/backups/proofofwork-ui/releases}"
capacity_script="${POW_UI_CAPACITY_SCRIPT:-/usr/local/sbin/proofofwork-ui-capacity}"
if [[ "${POW_UI_ALLOW_TEST_ROOTS:-}" != "1" ]] && {
  [[ -n "${POW_UI_TEST_FAIL_IGNORED_DISCOVERY_AFTER_OUTPUT:-}" ]] ||
    [[ -n "${POW_UI_TEST_FAIL_SURFACE_DISCOVERY_AFTER_OUTPUT:-}" ]] ||
    [[ -n "${POW_UI_TEST_FAIL_ARCHIVE_TOP_LEVEL_DISCOVERY_AFTER_OUTPUT:-}" ]];
}; then
  echo "UI provenance failure injection requires POW_UI_ALLOW_TEST_ROOTS=1." >&2
  exit 64
fi
if [[ "${capacity_script}" != "/usr/local/sbin/proofofwork-ui-capacity" &&
  "${POW_UI_ALLOW_TEST_ROOTS:-}" != "1" ]]; then
  echo "Non-production UI capacity helper requires POW_UI_ALLOW_TEST_ROOTS=1." >&2
  exit 64
fi
if [[ ! -f "${capacity_script}" || -L "${capacity_script}" ||
  "$(realpath -e -- "${capacity_script}" 2>/dev/null || true)" != "${capacity_script}" ||
  "$(stat --format=%u -- "${capacity_script}")" != "${EUID}" ]] ||
  ((8#$(stat --format=%a -- "${capacity_script}") & 07022)); then
  echo "UI capacity helper must be a canonical owner-controlled regular file." >&2
  exit 64
fi

ui_capacity_check() {
  /usr/bin/python3 -I -B "${capacity_script}" check --path "$1" \
    --additional-bytes "$2" --additional-inodes "$3" --phase "$4" >&2
}

# Inventory commands may encounter unexpectedly large or damaged trees. Bound
# each newly created private file as well as charging their concurrent peak.
write_bounded_inventory() {
  /usr/bin/python3 -I -B - "$@" <<'PY'
import resource
import subprocess
import sys

limit = 16 * 1024 * 1024
resource.setrlimit(resource.RLIMIT_CORE, (0, 0))
resource.setrlimit(resource.RLIMIT_FSIZE, (limit, limit))
with open(sys.argv[1], 'wb') as output:
    result = subprocess.run(sys.argv[2:], stdout=output, check=False)
raise SystemExit(result.returncode if result.returncode >= 0 else 1)
PY
}
if [[ "${ui_root}" != "/var/www" || "${archive_root}" != "/var/backups/proofofwork-ui/releases" ]] &&
  [[ "${POW_UI_ALLOW_TEST_ROOTS:-}" != "1" ]]; then
  if [[ "${POW_UI_RETAINED_ROOT:-}" == "1" &&
    "${command}" =~ ^verify(-rollback)?$ &&
    "${archive_root}" == "/var/backups/proofofwork-ui/releases" &&
    "${ui_root}" =~ ^/var/backups/proofofwork-ui/rollback-roots/proofofwork-www-pre-[A-Za-z0-9][A-Za-z0-9._-]{0,127}$ ]]; then
    : # Explicit retained-root verification is read-only; record remains forbidden.
  elif [[ "${POW_UI_STAGED_ROOT:-}" != "1" ||
    "${archive_root}" != "/var/backups/proofofwork-ui/releases" ||
    ! "${ui_root}" =~ ^/var/tmp/proofofwork-deploy/proofofwork-www-stage-[A-Za-z0-9][A-Za-z0-9._-]{0,127}$ ]]; then
    echo "Non-production UI/archive roots require an allowlisted staged root or POW_UI_ALLOW_TEST_ROOTS=1." >&2
    exit 64
  fi
fi
for root in "${ui_root}" "${archive_root}"; do
  if [[ ! -d "${root}" || -L "${root}" || "$(realpath -e "${root}")" != "${root}" ]]; then
    echo "UI provenance root must be a real canonical directory: ${root}" >&2
    exit 64
  fi
done
ui_root_mode="$(stat --format=%a -- "${ui_root}")"
ui_root_owner="$(stat --format=%u -- "${ui_root}")"
if ((8#${ui_root_mode} & 07022)) || [[ "${ui_root_owner}" != "${EUID}" ]]; then
  echo "UI root must be owner-controlled and not group/world writable: ${ui_root}" >&2
  exit 64
fi
archive_root_mode="$(stat --format=%a -- "${archive_root}")"
archive_root_owner="$(stat --format=%u -- "${archive_root}")"
if ((8#${archive_root_mode} & 07022)) || [[ "${archive_root_owner}" != "${EUID}" ]]; then
  echo "UI archive root must be owner-controlled and not group/world writable: ${archive_root}" >&2
  exit 64
fi

deploy_lock="${POW_UI_DEPLOY_LOCK:-/run/proofofwork-ui/deploy.lock}"
if [[ "${deploy_lock}" != "/run/proofofwork-ui/deploy.lock" &&
  "${POW_UI_ALLOW_TEST_ROOTS:-}" != "1" ]]; then
  echo "Non-production UI deployment lock requires POW_UI_ALLOW_TEST_ROOTS=1." >&2
  exit 64
fi
lock_parent="$(dirname -- "${deploy_lock}")"
if [[ ! -d "${lock_parent}" || -L "${lock_parent}" ||
  "$(realpath -e -- "${lock_parent}")" != "${lock_parent}" ]]; then
  echo "UI deployment lock parent must be a real canonical directory." >&2
  exit 64
fi
lock_parent_mode="$(stat --format=%a -- "${lock_parent}")"
lock_parent_owner="$(stat --format=%u -- "${lock_parent}")"
if ((8#${lock_parent_mode} & 07022)) || [[ "${lock_parent_owner}" != "${EUID}" ]]; then
  echo "UI deployment lock parent has unsafe ownership or mode." >&2
  exit 64
fi
if [[ -e "${deploy_lock}" || -L "${deploy_lock}" ]]; then
  if [[ ! -f "${deploy_lock}" || -L "${deploy_lock}" ||
    "$(realpath -e -- "${deploy_lock}")" != "${deploy_lock}" ||
    "$(stat --format=%u -- "${deploy_lock}")" != "${EUID}" ]] ||
    ((8#$(stat --format=%a -- "${deploy_lock}") & 07022)); then
    echo "UI deployment lock must be a canonical owner-controlled regular file." >&2
    exit 64
  fi
fi
# Existing lock contenders must not truncate or chmod the owner's inode.
# Python opens without following links; the same process then execs this script
# with the admitted descriptor. Inherited callers keep ownership of their FD.
ui_provenance_lock_guard() {
  local guard_mode="$1"; shift
  local -a guard_command=(/usr/bin/python3)
  if [[ "${guard_mode}" == "launch" ]]; then
    guard_command=(exec /usr/bin/python3)
  fi
  "${guard_command[@]}" -I -B - "${deploy_lock}" "${guard_mode}" "$@" <<'PY'
import fcntl, json, os, stat, sys
from pathlib import Path

path = Path(sys.argv[1])
mode = sys.argv[2]
owner, group = os.geteuid(), os.getegid()

def identity(value):
    return [getattr(value, key) for key in ('st_dev', 'st_ino', 'st_mode', 'st_uid',
        'st_gid', 'st_nlink', 'st_size', 'st_blocks', 'st_mtime_ns', 'st_ctime_ns')]

def need(condition, message):
    if not condition:
        raise SystemExit(message)

def strict(raw):
    need(len(raw) <= 4096, 'UI provenance lock pin exceeds its bound.')
    def pairs(rows):
        result = {}
        for key, value in rows:
            need(key not in result, 'Duplicate UI provenance lock pin key.')
            result[key] = value
        return result
    return json.loads(raw, object_pairs_hook=pairs,
        parse_constant=lambda value: (_ for _ in ()).throw(ValueError('Nonfinite lock pin')))

need(path.is_absolute() and path.resolve() == path, 'UI deployment lock path is not canonical.')
parent = path.parent
before = parent.lstat()
need(parent.resolve() == parent and stat.S_ISDIR(before.st_mode) and
    before.st_uid == owner and before.st_gid == group and
    stat.S_IMODE(before.st_mode) == 0o700, 'UI deployment lock parent differs.')
parent_fd = os.open(parent, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW | os.O_NOATIME)
parent_core = identity(before)[:5]

def fence_parent():
    need(identity(os.fstat(parent_fd))[:5] == parent_core == identity(parent.lstat())[:5]
        and parent.resolve() == parent, 'UI deployment lock parent changed.')

def fence(descriptor, pin):
    fence_parent()
    current = path.lstat()
    need(stat.S_ISREG(current.st_mode) and current.st_uid == owner and
        current.st_gid == group and current.st_nlink == 1 and
        stat.S_IMODE(current.st_mode) == 0o600, 'UI deployment lock metadata differs.')
    need(type(pin) is dict and set(pin) == {'parentCore', 'lockIdentity'} and
        isinstance(pin['parentCore'], list) and len(pin['parentCore']) == 5 and
        all(type(value) is int and value >= 0 for value in pin['parentCore']) and
        pin['parentCore'] == parent_core and
        isinstance(pin['lockIdentity'], list) and len(pin['lockIdentity']) == 10 and
        all(type(value) is int and value >= 0 for value in pin['lockIdentity']),
        'UI deployment lock pin is invalid.')
    need(identity(os.fstat(descriptor)) == pin['lockIdentity'] == identity(current) and
        os.readlink('/proc/self/fd/' + str(descriptor)) == str(path),
        'Original UI deployment lock identity changed.')
    fence_parent()

fence_parent()
if mode == 'launch':
    pin = None
    # No writes, chmod or timestamp normalization for an existing lock.
    try:
        descriptor = os.open(path.name, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK |
            os.O_NOATIME, dir_fd=parent_fd)
    except FileNotFoundError:
        fence_parent()
        original_umask = os.umask(0o077)
        try:
            descriptor = os.open(path.name, os.O_RDWR | os.O_CREAT | os.O_EXCL |
                os.O_NOFOLLOW | os.O_NONBLOCK | os.O_NOATIME, 0o600, dir_fd=parent_fd)
        finally:
            os.umask(original_umask)
        # The created zero-byte inode remains evidence if this fence refuses.
        fence_parent()
        pin = {'parentCore': parent_core, 'lockIdentity': identity(os.fstat(descriptor))}
        fence(descriptor, pin)
        os.fsync(descriptor)
        os.fsync(parent_fd)
        fence(descriptor, pin)
    if pin is None:
        pin = {'parentCore': parent_core, 'lockIdentity': identity(os.fstat(descriptor))}
    fence(descriptor, pin)
    try:
        fcntl.flock(descriptor, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except BlockingIOError:
        fence(descriptor, pin)
        raise SystemExit('Another UI deployment or cleanup operation holds ' + str(path) + '.')
    fence(descriptor, pin)
    os.set_inheritable(descriptor, True)
    environment = dict(os.environ)
    environment['POW_UI_DEPLOY_LOCK_FD'] = str(descriptor)
    environment['POW_UI_PROVENANCE_LOCK_PIN'] = json.dumps(pin, sort_keys=True, separators=(',', ':'))
    os.close(parent_fd)
    os.execve('/usr/bin/bash', ['/usr/bin/bash', *sys.argv[3:]], environment)
else:
    need(mode in ('admit', 'close') and len(sys.argv) == 5,
        'Unknown UI provenance lock guard mode.')
    label, raw_pin = sys.argv[3:]
    need(label.isdecimal() and str(int(label)) == label and int(label) >= 3,
        'Inherited UI deployment lock descriptor is invalid.')
    descriptor = int(label)
    pin = strict(raw_pin) if raw_pin else {
        'parentCore': parent_core, 'lockIdentity': identity(os.fstat(descriptor))}
    fence(descriptor, pin)
    if mode == 'admit':
        print(json.dumps(pin, sort_keys=True, separators=(',', ':')), flush=True)
    fence(descriptor, pin)
    os.close(parent_fd)
PY
}
inherited_deploy_lock_fd="${POW_UI_DEPLOY_LOCK_FD:-}"
if [[ -n "${inherited_deploy_lock_fd}" ]]; then
  deploy_lock_fd="${inherited_deploy_lock_fd}"
  provenance_lock_pin="$(ui_provenance_lock_guard admit "${deploy_lock_fd}" "${POW_UI_PROVENANCE_LOCK_PIN:-}")"
else
  ui_provenance_lock_guard launch "$0" "${command}" "$@"
  exit 70 # Successful launch execs; no fallthrough grants verification authority.
fi
if ! flock --exclusive --nonblock "${deploy_lock_fd}"; then
  ui_provenance_lock_guard close "${deploy_lock_fd}" "${provenance_lock_pin}"
  echo "Another UI deployment or cleanup operation holds ${deploy_lock}." >&2
  exit 1
fi
ui_provenance_lock_guard close "${deploy_lock_fd}" "${provenance_lock_pin}"

manifest="${ui_root}/.proofofwork-ui-release"
surfaces=(
  activity
  browser
  boost
  code
  computer
  desktop
  dns
  growth
  id
  inception
  infinity
  jobs
  landing
  marketplace
  nft
  publish
  search
  token
  wallet
  work
)
if ((${#surfaces[@]} != 20)); then
  echo "UI provenance surface set must contain exactly 20 entries." >&2
  exit 70
fi
pages_surfaces=("${surfaces[@]}" pages)
permission_surfaces=("${pages_surfaces[@]}" permission)
pay_surfaces=("${permission_surfaces[@]}" pay)
liquidity_surfaces=("${pay_surfaces[@]}" liquidity)
if ((${#liquidity_surfaces[@]} != 24)); then
  echo "UI V7 provenance surface set must contain exactly 24 entries." >&2
  exit 70
fi
if ((${#pay_surfaces[@]} != 23)); then
  echo "UI V6 provenance surface set must contain exactly 23 entries." >&2
  exit 70
fi
if ((${#permission_surfaces[@]} != 22)); then
  echo "UI V5 provenance surface set must contain exactly 22 entries." >&2
  exit 70
fi
if ((${#pages_surfaces[@]} != 21)); then
  echo "UI V4 provenance surface set must contain exactly 21 entries." >&2
  exit 70
fi
pre_jobs_surfaces=()
for surface in "${surfaces[@]}"; do
  [[ "${surface}" == "jobs" ]] || pre_jobs_surfaces+=("${surface}")
done
if ((${#pre_jobs_surfaces[@]} != 19)); then
  echo "UI provenance pre-Jobs surface set must contain exactly 19 entries." >&2
  exit 70
fi
pre_code_surfaces=()
for surface in "${pre_jobs_surfaces[@]}"; do
  [[ "${surface}" == "code" ]] || pre_code_surfaces+=("${surface}")
done
if ((${#pre_code_surfaces[@]} != 18)); then
  echo "UI provenance pre-Code surface set must contain exactly 18 entries." >&2
  exit 70
fi
pre_search_surfaces=()
for surface in "${pre_code_surfaces[@]}"; do
  [[ "${surface}" == "search" ]] || pre_search_surfaces+=("${surface}")
done
if ((${#pre_search_surfaces[@]} != 17)); then
  echo "UI provenance pre-Search surface set must contain exactly 17 entries." >&2
  exit 70
fi
pre_publish_surfaces=()
for surface in "${pre_search_surfaces[@]}"; do
  [[ "${surface}" == "publish" ]] || pre_publish_surfaces+=("${surface}")
done
if ((${#pre_publish_surfaces[@]} != 16)); then
  echo "UI provenance pre-Publish surface set must contain exactly 16 entries." >&2
  exit 70
fi
legacy_surfaces=(
  activity
  browser
  boost
  computer
  desktop
  growth
  id
  inception
  infinity
  landing
  marketplace
  nft
  token
  wallet
  work
)
if ((${#legacy_surfaces[@]} != 15)); then
  echo "UI provenance legacy surface set must contain exactly 15 entries." >&2
  exit 70
fi
pre_boost_surfaces=(
  activity
  browser
  computer
  desktop
  growth
  id
  inception
  infinity
  landing
  marketplace
  nft
  token
  wallet
  work
)
if ((${#pre_boost_surfaces[@]} != 14)); then
  echo "UI provenance pre-Boost surface set must contain exactly 14 entries." >&2
  exit 70
fi
declare -A surface_seen=()
for surface in "${surfaces[@]}"; do
  if [[ -n "${surface_seen[${surface}]:-}" ]]; then
    echo "UI provenance surface set contains a duplicate: ${surface}" >&2
    exit 70
  fi
  surface_seen["${surface}"]=1
done
unset surface_seen surface
surface_pattern='activity|browser|boost|code|computer|desktop|dns|growth|id|inception|infinity|jobs|landing|liquidity|marketplace|nft|pages|pay|permission|publish|search|token|wallet|work'

surface_directory() {
  printf '%s/proofofwork-%s\n' "${ui_root}" "$1"
}

reject_nested_mounts() {
  local directory="$1"
  local mountinfo="${POW_UI_MOUNTINFO_PATH:-/proc/self/mountinfo}"
  if [[ "${mountinfo}" != "/proc/self/mountinfo" &&
    "${POW_UI_ALLOW_TEST_ROOTS:-}" != "1" ]]; then
    echo "Non-production mount metadata requires POW_UI_ALLOW_TEST_ROOTS=1." >&2
    return 1
  fi
  if [[ ! -f "${mountinfo}" || -L "${mountinfo}" ]]; then
    echo "Mount metadata must be a regular, non-symlink file: ${mountinfo}" >&2
    return 1
  fi
  /usr/bin/python3 -I - "${directory}" "${mountinfo}" <<'PY'
import os
import sys

root = os.path.realpath(sys.argv[1])
mountinfo = sys.argv[2]

def unescape(value: str) -> str:
    return (
        value.replace("\\040", " ")
        .replace("\\011", "\t")
        .replace("\\012", "\n")
        .replace("\\134", "\\")
    )

with open(mountinfo, encoding="utf-8") as source:
    for line in source:
        fields = line.split()
        if len(fields) < 5:
            raise SystemExit("Mount metadata contains a malformed record.")
        mount_point = os.path.realpath(unescape(fields[4]))
        try:
            nested = mount_point == root or os.path.commonpath((root, mount_point)) == root
        except ValueError:
            nested = False
        if nested:
            raise SystemExit(f"Refusing a release tree containing nested mount {mount_point}.")
PY
}

attested_source_commit=""
attested_source_tree=""
attested_dependency_entry_count=""
attested_dependency_bytes=""
attested_dependency_sha256=""
attest_source_dependencies() {
  local source_checkout="$1"
  /usr/bin/python3 -I - "${source_checkout}" <<'PY'
import hashlib
import os
import stat
import struct
import sys

source_root = os.path.realpath(sys.argv[1])
dependency_root = os.path.join(source_root, "node_modules")
try:
    source_stat = os.lstat(source_root)
    dependency_stat = os.lstat(dependency_root)
except FileNotFoundError as error:
    raise SystemExit("UI source checkout lacks its node_modules dependency tree.") from error
if not stat.S_ISDIR(dependency_stat.st_mode) or os.path.islink(dependency_root):
    raise SystemExit("UI source node_modules dependency tree is not a real directory.")
owner = source_stat.st_uid
if dependency_stat.st_uid != owner or dependency_stat.st_mode & 0o7022:
    raise SystemExit("UI source node_modules has unsafe mode or ownership.")

tree_hash = hashlib.sha256()
entry_count = 0
regular_bytes = 0

def safe_path(path):
    if (
        not path
        or path.startswith("/")
        or "\\" in path
        or any(part in ("", ".", "..", ".git") for part in path.split("/"))
        or any(ord(character) < 32 or ord(character) == 127 for character in path)
    ):
        raise SystemExit(f"UI dependency tree contains an unsafe path: {path!r}")

def add_field(value):
    tree_hash.update(struct.pack(">Q", len(value)))
    tree_hash.update(value)

def record(relative, kind, details, evidence=b""):
    global entry_count
    add_field(os.fsencode(relative))
    add_field(kind)
    add_field(f"{stat.S_IMODE(details.st_mode):04o}".encode("ascii"))
    add_field(str(details.st_uid).encode("ascii"))
    add_field(str(details.st_gid).encode("ascii"))
    add_field(evidence)
    entry_count += 1
    if entry_count > 250_000:
        raise SystemExit("UI dependency tree exceeds the entry-count safety limit.")

def walk(directory, relative_directory=""):
    global regular_bytes
    try:
        entries = sorted(os.scandir(directory), key=lambda entry: os.fsencode(entry.name))
    except OSError as error:
        raise SystemExit(f"Unable to enumerate UI dependencies: {error}") from error
    for entry in entries:
        relative = entry.name if not relative_directory else f"{relative_directory}/{entry.name}"
        safe_path(relative)
        details = entry.stat(follow_symlinks=False)
        if details.st_uid != owner:
            raise SystemExit(f"UI dependency tree contains foreign-owned path: {relative}")
        if stat.S_ISDIR(details.st_mode):
            if details.st_mode & 0o7022 or (details.st_mode & 0o500) != 0o500:
                raise SystemExit(f"UI dependency directory has an unsafe mode: {relative}")
            record(relative, b"directory", details)
            walk(entry.path, relative)
        elif stat.S_ISREG(details.st_mode):
            if details.st_mode & 0o7022 or not details.st_mode & 0o400:
                raise SystemExit(f"UI dependency file has an unsafe mode: {relative}")
            digest = hashlib.sha256()
            descriptor = os.open(entry.path, os.O_RDONLY | getattr(os, "O_NOFOLLOW", 0))
            try:
                opened = os.fstat(descriptor)
                if (opened.st_dev, opened.st_ino, opened.st_mode, opened.st_size) != (
                    details.st_dev,
                    details.st_ino,
                    details.st_mode,
                    details.st_size,
                ):
                    raise SystemExit(f"UI dependency changed during attestation: {relative}")
                while True:
                    chunk = os.read(descriptor, 1024 * 1024)
                    if not chunk:
                        break
                    digest.update(chunk)
            finally:
                os.close(descriptor)
            regular_bytes += details.st_size
            if regular_bytes > 4 * 1024 * 1024 * 1024:
                raise SystemExit("UI dependency tree exceeds the 4 GiB safety limit.")
            record(relative, b"file", details, digest.digest())
        elif stat.S_ISLNK(details.st_mode):
            target = os.readlink(entry.path)
            if (
                not target
                or os.path.isabs(target)
                or "\\" in target
                or any(ord(character) < 32 or ord(character) == 127 for character in target)
            ):
                raise SystemExit(f"UI dependency symbolic link is unsafe: {relative}")
            resolved = os.path.realpath(os.path.join(os.path.dirname(entry.path), target))
            try:
                contained = os.path.commonpath((source_root, resolved)) == source_root
            except ValueError:
                contained = False
            if not contained or not os.path.exists(resolved):
                raise SystemExit(f"UI dependency symbolic link escapes or is dangling: {relative}")
            if resolved == os.path.join(source_root, ".git") or resolved.startswith(os.path.join(source_root, ".git") + os.sep):
                raise SystemExit(f"UI dependency symbolic link enters Git metadata: {relative}")
            record(relative, b"symlink", details, os.fsencode(target))
        else:
            raise SystemExit(f"UI dependency tree contains unsupported file type: {relative}")

record(".", b"directory", dependency_stat)
walk(dependency_root)
if entry_count < 2 or regular_bytes < 1:
    raise SystemExit("UI dependency attestation is empty.")
print(f"{entry_count}\t{regular_bytes}\t{tree_hash.hexdigest()}")
PY
}

validate_preserved_source_checkout() {
  local source_checkout="$1"
  local release_id="$2"
  /usr/bin/python3 -I - "${source_checkout}" "${release_id}" "${ui_root}" \
    "${POW_UI_MOUNTINFO_PATH:-/proc/self/mountinfo}" "${POW_UI_ALLOW_TEST_ROOTS:-}" <<'PY'
import os
from pathlib import Path
import stat
import sys

source, release, reference, mountinfo, test_roots = sys.argv[1:]
source = Path(source)
evidence = Path("/var/backups/proofofwork-ui/transport-evidence")
release_root = evidence / release
expected = release_root / ("proofofwork-ui-source-" + release)
if source != expected:
    raise SystemExit("Preserved UI source must use the exact release-bound path.")
owner, group = (os.geteuid(), os.getegid()) if test_roots == "1" else (0, 0)
device = Path(reference).stat().st_dev
backup_root = evidence.parent.parent
ancestors = tuple(reversed(source.parents[:len(source.parts) - len(backup_root.parts)]))
for directory in (*ancestors, source):
    details = directory.lstat()
    if (directory.resolve() != directory or not stat.S_ISDIR(details.st_mode)
            or details.st_uid != owner or details.st_gid != group
            or details.st_mode & 0o7022 or details.st_dev != device):
        raise SystemExit("Preserved UI source ancestors must be canonical, owner/group-controlled and on the UI filesystem.")
metadata = Path(mountinfo)
if mountinfo != "/proc/self/mountinfo" and test_roots != "1":
    raise SystemExit("Non-production mount metadata requires POW_UI_ALLOW_TEST_ROOTS=1.")
details = metadata.lstat()
if not stat.S_ISREG(details.st_mode) or stat.S_ISLNK(details.st_mode):
    raise SystemExit("Mount metadata must be a regular, non-symlink file.")
with metadata.open(encoding="utf-8") as stream:
    for line in stream:
        fields = line.split()
        if len(fields) < 5:
            raise SystemExit("Mount metadata contains a malformed record.")
        mounted = Path(fields[4].replace("\\040", " ").replace("\\011", "\t")
                       .replace("\\012", "\n").replace("\\134", "\\")).resolve()
        if mounted in ancestors or mounted == release_root or release_root in mounted.parents:
            raise SystemExit("Preserved UI source contains a mounted ancestor or nested mount.")
PY
}

attest_source_checkout() {
  local source_checkout="$1"
  local expected_commit="$2"
  local release_id="$3"
  local source_commit source_tree untracked ignored_path dependency_attestation
  local untracked_inventory ignored_inventory tree_inventory inventory_error=""
  local tree_record metadata tracked_path
  local tracked_mode tracked_type tracked_object source_path actual_object file_mode link_target
  local tracked_count=0

  if [[ ! -d "${source_checkout}" || -L "${source_checkout}" ||
    "$(realpath -e -- "${source_checkout}")" != "${source_checkout}" ]]; then
    echo "UI source checkout must be a real canonical directory." >&2
    return 1
  fi
  if [[ "${POW_UI_ALLOW_TEST_ROOTS:-}" != "1" ]]; then
    if [[ "${source_checkout}" == "/var/backups/proofofwork-ui/transport-evidence/${release_id}/proofofwork-ui-source-${release_id}" ]]; then
      validate_preserved_source_checkout "${source_checkout}" "${release_id}" || return 1
    elif [[ "${source_checkout}" != "/var/tmp/proofofwork-deploy/proofofwork-ui-source-${release_id}" ]]; then
      echo "UI source checkout must use an exact release-bound staging or transport-evidence path." >&2
      return 1
    fi
  fi
  if [[ "$(/usr/bin/git -c safe.directory="${source_checkout}" -C "${source_checkout}" rev-parse --show-toplevel)" != "${source_checkout}" ]]; then
    echo "UI source path is not its Git checkout root." >&2
    return 1
  fi
  if /usr/bin/git -c safe.directory="${source_checkout}" -C "${source_checkout}" symbolic-ref --quiet HEAD >/dev/null; then
    echo "UI source checkout must be detached at the deployed commit." >&2
    return 1
  fi
  reject_nested_mounts "${source_checkout}"
  source_commit="$(/usr/bin/git -c safe.directory="${source_checkout}" -C "${source_checkout}" rev-parse --verify HEAD^{commit})"
  source_tree="$(/usr/bin/git -c safe.directory="${source_checkout}" -C "${source_checkout}" rev-parse --verify HEAD^{tree})"
  if [[ ! "${source_commit}" =~ ^([0-9a-f]{40}|[0-9a-f]{64})$ ||
    ! "${source_tree}" =~ ^([0-9a-f]{40}|[0-9a-f]{64})$ ||
    "${source_commit}" != "${expected_commit}" ]]; then
    echo "UI source checkout does not match the requested full commit." >&2
    return 1
  fi
  ui_capacity_check "${lock_parent}" 67108864 8 provenance-source-inventory || return 1
  untracked_inventory="$(mktemp "${lock_parent}/.proofofwork-ui-source-untracked.XXXXXXXXXX")"
  if ! write_bounded_inventory "${untracked_inventory}" \
    /usr/bin/git -c safe.directory="${source_checkout}" -C "${source_checkout}" \
    ls-files --others --exclude-standard --directory -z; then
    rm -f -- "${untracked_inventory}"
    echo "UI source untracked-path discovery failed." >&2
    return 1
  fi
  untracked=""
  IFS= read -r -d '' untracked <"${untracked_inventory}" || true
  rm -f -- "${untracked_inventory}"
  if [[ -n "${untracked}" ]]; then
    echo "UI source checkout contains an untracked, non-ignored path: ${untracked}" >&2
    return 1
  fi
  ignored_inventory="$(mktemp "${lock_parent}/.proofofwork-ui-source-ignored.XXXXXXXXXX")"
  if ! {
    if [[ -n "${POW_UI_TEST_FAIL_IGNORED_DISCOVERY_AFTER_OUTPUT:-}" ]]; then
      printf 'node_modules/partial-output\0'
      false
    else
      write_bounded_inventory "${ignored_inventory}" \
        /usr/bin/git -c safe.directory="${source_checkout}" -C "${source_checkout}" \
        ls-files --others --ignored --exclude-standard -z
    fi
  } >"${ignored_inventory}"; then
    rm -f -- "${ignored_inventory}"
    echo "UI source ignored-path discovery failed." >&2
    return 1
  fi
  while IFS= read -r -d '' ignored_path; do
    if [[ "${ignored_path}" != node_modules/* || "${ignored_path}" =~ [[:cntrl:]] ||
      "${ignored_path}" == *\\* || "/${ignored_path}/" == *"/../"* ]]; then
      inventory_error="UI source checkout contains a non-dependency ignored path: ${ignored_path}"
      break
    fi
  done <"${ignored_inventory}"
  rm -f -- "${ignored_inventory}"
  if [[ -n "${inventory_error}" ]]; then
    echo "${inventory_error}" >&2
    return 1
  fi

  tree_inventory="$(mktemp "${lock_parent}/.proofofwork-ui-source-tree.XXXXXXXXXX")"
  if ! write_bounded_inventory "${tree_inventory}" \
    /usr/bin/git -c safe.directory="${source_checkout}" -C "${source_checkout}" \
    ls-tree -r -z --full-tree "${source_commit}"; then
    rm -f -- "${tree_inventory}"
    echo "UI source tracked-tree discovery failed." >&2
    return 1
  fi
  verify_tracked_tree_inventory() {
    while IFS= read -r -d '' tree_record; do
    metadata="${tree_record%%$'\t'*}"
    tracked_path="${tree_record#*$'\t'}"
    read -r tracked_mode tracked_type tracked_object <<<"${metadata}"
    if [[ "${tracked_type}" != "blob" || "${tracked_path}" == /* ||
      "/${tracked_path}/" == *"/../"* || "${tracked_path}" == *\\* ||
      "${tracked_path}" =~ [[:cntrl:]] ]]; then
      echo "UI source tree contains an unsupported tracked entry: ${tracked_path}" >&2
      return 1
    fi
    source_path="${source_checkout}/${tracked_path}"
    case "${tracked_mode}" in
      100644 | 100755)
        if [[ ! -f "${source_path}" || -L "${source_path}" ]]; then
          echo "UI source checkout is missing tracked file: ${tracked_path}" >&2
          return 1
        fi
        file_mode="$(stat --format=%a -- "${source_path}")"
        if ((8#${file_mode} & 07022)) ||
          [[ "${tracked_mode}" == "100755" && ! -x "${source_path}" ]] ||
          [[ "${tracked_mode}" == "100644" && -x "${source_path}" ]]; then
          echo "UI source checkout has an unsafe or incorrect tracked mode: ${tracked_path}" >&2
          return 1
        fi
        if ! actual_object="$(
          /usr/bin/git -c safe.directory="${source_checkout}" -C "${source_checkout}" \
            hash-object --no-filters -- "${source_path}"
        )"; then
          echo "UI source checkout could not hash tracked file: ${tracked_path}" >&2
          return 1
        fi
        ;;
      120000)
        if [[ ! -L "${source_path}" ]]; then
          echo "UI source checkout is missing tracked symlink: ${tracked_path}" >&2
          return 1
        fi
        link_target="$(readlink -- "${source_path}")"
        if [[ -z "${link_target}" || "${link_target}" == /* ||
          "$(realpath -m -- "$(dirname -- "${source_path}")/${link_target}")" != "${source_checkout}"/* ]]; then
          echo "UI source checkout contains an escaping tracked symlink: ${tracked_path}" >&2
          return 1
        fi
        if ! actual_object="$(
          printf '%s' "${link_target}" |
            /usr/bin/git -c safe.directory="${source_checkout}" -C "${source_checkout}" hash-object --stdin
        )"; then
          echo "UI source checkout could not hash tracked symlink: ${tracked_path}" >&2
          return 1
        fi
        ;;
      *)
        echo "UI source tree contains unsupported tracked mode ${tracked_mode}: ${tracked_path}" >&2
        return 1
        ;;
    esac
    if [[ "${actual_object}" != "${tracked_object}" ]]; then
      echo "UI source checkout tracked bytes differ from Git: ${tracked_path}" >&2
      return 1
    fi
    ((tracked_count += 1))
    done <"${tree_inventory}"
  }
  if ! verify_tracked_tree_inventory; then
    rm -f -- "${tree_inventory}"
    return 1
  fi
  rm -f -- "${tree_inventory}"
  if ((tracked_count < 1)); then
    echo "UI source checkout contains no tracked files." >&2
    return 1
  fi
  dependency_attestation="$(attest_source_dependencies "${source_checkout}")"
  IFS=$'\t' read -r attested_dependency_entry_count attested_dependency_bytes attested_dependency_sha256 <<<"${dependency_attestation}"
  if [[ ! "${attested_dependency_entry_count}" =~ ^[1-9][0-9]*$ ||
    ! "${attested_dependency_bytes}" =~ ^[1-9][0-9]*$ ||
    ! "${attested_dependency_sha256}" =~ ^[0-9a-f]{64}$ ]]; then
    echo "UI source dependency attestation returned invalid evidence." >&2
    return 1
  fi
  attested_source_commit="${source_commit}"
  attested_source_tree="${source_tree}"
}

validate_surface_directory() {
  local surface="$1"
  local directory="$2"
  if [[ ! -d "${directory}" || -L "${directory}" || "$(realpath -e "${directory}")" != "${directory}" ]]; then
    echo "Release surface must be a real canonical directory: ${directory}" >&2
    return 1
  fi
  if [[ ! -f "${directory}/index.html" || -L "${directory}/index.html" ]]; then
    echo "Release surface is missing a regular index.html: ${directory}" >&2
    return 1
  fi
  if ! reject_nested_mounts "${directory}"; then
    return 1
  fi
  if ! /usr/bin/python3 -I - "${directory}" "${EUID}" <<'PY'
import os
import re
import stat
import sys

root = os.path.realpath(sys.argv[1])
expected_owner = int(sys.argv[2])
root_device = os.lstat(root).st_dev

def check(path, details):
    if details.st_dev != root_device:
        raise SystemExit(f"Release surface crosses a filesystem boundary: {path}")
    if details.st_uid != expected_owner:
        raise SystemExit(f"Release surface contains foreign-owned content: {path}")
    if stat.S_ISDIR(details.st_mode):
        if details.st_mode & 0o7022:
            raise SystemExit(
                "Release surface contains an unsafe writable or special mode "
                f"{stat.S_IMODE(details.st_mode):04o}: {path}"
            )
        if stat.S_IMODE(details.st_mode) & 0o005 != 0o005:
            raise SystemExit(f"Release surface is not publicly readable by Caddy: {path}")
    elif stat.S_ISREG(details.st_mode):
        if details.st_mode & 0o7022:
            raise SystemExit(
                "Release surface contains an unsafe writable or special mode "
                f"{stat.S_IMODE(details.st_mode):04o}: {path}"
            )
        if stat.S_IMODE(details.st_mode) & 0o004 != 0o004:
            raise SystemExit(f"Release surface is not publicly readable by Caddy: {path}")
    else:
        raise SystemExit(f"Release surface contains an unsupported file type: {path}")

def walk(directory):
    check(directory, os.lstat(directory))
    try:
        entries = sorted(os.scandir(directory), key=lambda entry: os.fsencode(entry.name))
    except OSError as error:
        raise SystemExit(f"Unable to enumerate release surface: {error}") from error
    for entry in entries:
        details = entry.stat(follow_symlinks=False)
        check(entry.path, details)
        if stat.S_ISDIR(details.st_mode):
            walk(entry.path)

walk(root)
index = os.path.join(root, "index.html")
try:
    with open(index, "rb") as source:
        index_bytes = source.read(2 * 1024 * 1024 + 1)
except OSError as error:
    raise SystemExit(f"Unable to read release surface index: {error}") from error
if len(index_bytes) > 2 * 1024 * 1024:
    raise SystemExit(f"Release surface index exceeds validation bound: {index}")
asset_references = sorted(set(re.findall(rb"/assets/[A-Za-z0-9._/-]+", index_bytes)))
if not asset_references:
    raise SystemExit(f"Release surface index has no local asset references: {root}")
for raw_reference in asset_references:
    reference = raw_reference.decode("ascii")
    if ".." in reference:
        raise SystemExit(f"Release surface index references a missing asset: {root}{reference}")
    path = os.path.join(root, *reference.removeprefix("/").split("/"))
    try:
        details = os.lstat(path)
    except FileNotFoundError as error:
        raise SystemExit(f"Release surface index references a missing asset: {root}{reference}") from error
    if not stat.S_ISREG(details.st_mode) or stat.S_ISLNK(details.st_mode):
        raise SystemExit(f"Release surface index references a missing asset: {root}{reference}")
PY
  then
    return 1
  fi
}

surface_file_inventory_directory() {
  local directory="$1"
  local inventory="$2"
  if [[ -n "${POW_UI_TEST_FAIL_SURFACE_DISCOVERY_AFTER_OUTPUT:-}" ]]; then
    printf 'index.html\0' >"${inventory}"
    return 1
  fi
  write_bounded_inventory "${inventory}" find "${directory}" -xdev -type f -printf '%P\0'
}

surface_file_count_directory() {
  local directory="$1"
  local inventory
  local -a files=()
  ui_capacity_check "${lock_parent}" 67108864 8 provenance-surface-inventory || return 1
  if ! inventory="$(mktemp "${lock_parent}/.proofofwork-ui-surface-inventory.XXXXXXXXXX")"; then
    echo "Release surface inventory could not be created: ${directory}" >&2
    return 1
  fi
  if ! surface_file_inventory_directory "${directory}" "${inventory}"; then
    rm -f -- "${inventory}"
    echo "Release surface file discovery failed: ${directory}" >&2
    return 1
  fi
  if ! mapfile -d '' -t files <"${inventory}"; then
    rm -f -- "${inventory}"
    echo "Release surface inventory could not be read: ${directory}" >&2
    return 1
  fi
  if ! rm -f -- "${inventory}"; then
    echo "Release surface inventory could not be removed: ${directory}" >&2
    return 1
  fi
  printf '%s\n' "${#files[@]}"
}

surface_tree_sha256_directory() {
  local directory="$1"
  local inventory records relative digest file_mode result fingerprint_status=0 record_bytes=0
  local LC_ALL=C
  ui_capacity_check "${lock_parent}" 67108864 8 provenance-surface-fingerprint || return 1
  if ! inventory="$(mktemp "${lock_parent}/.proofofwork-ui-surface-inventory.XXXXXXXXXX")"; then
    echo "Release surface inventory could not be created: ${directory}" >&2
    return 1
  fi
  if ! records="$(mktemp "${lock_parent}/.proofofwork-ui-surface-records.XXXXXXXXXX")"; then
    rm -f -- "${inventory}"
    echo "Release surface fingerprint records could not be created: ${directory}" >&2
    return 1
  fi
  if ! surface_file_inventory_directory "${directory}" "${inventory}"; then
    rm -f -- "${inventory}" "${records}"
    echo "Release surface file discovery failed: ${directory}" >&2
    return 1
  fi
  if ! LC_ALL=C sort --zero-terminated --output="${inventory}" -- "${inventory}"; then
    rm -f -- "${inventory}" "${records}"
    echo "Release surface file ordering failed: ${directory}" >&2
    return 1
  fi
  while IFS= read -r -d '' relative; do
    if [[ -z "${relative}" || "${relative}" == /* || "${relative}" == *\\* ||
      "/${relative}/" == *"/../"* || "/${relative}/" == *"/./"* ]]; then
      echo "Release surface file inventory contains an unsafe path: ${relative}" >&2
      fingerprint_status=1
      break
    fi
    if ! digest="$(sha256sum --binary -- "${directory}/${relative}")" ||
      ! file_mode="$(stat --format=%a -- "${directory}/${relative}")"; then
      echo "Release surface file changed during fingerprinting: ${relative}" >&2
      fingerprint_status=1
      break
    fi
    digest="${digest%% *}"
    record_bytes=$((record_bytes + ${#relative} + ${#file_mode} + ${#digest} + 8))
    if ((record_bytes > 16777216)); then
      echo "Release surface fingerprint exceeds the 16 MiB inventory limit." >&2
      fingerprint_status=1
      break
    fi
    if ! printf '%s\0%s\0%s\n' "${relative}" "${file_mode}" "${digest}" >>"${records}"; then
      echo "Release surface fingerprint record could not be written: ${relative}" >&2
      fingerprint_status=1
      break
    fi
  done <"${inventory}"
  if ! rm -f -- "${inventory}"; then
    echo "Release surface inventory could not be removed: ${directory}" >&2
    fingerprint_status=1
  fi
  if ((fingerprint_status != 0)); then
    rm -f -- "${records}"
    return 1
  fi
  if ! result="$(sha256sum --binary -- "${records}")"; then
    rm -f -- "${records}"
    echo "Release surface fingerprint could not be hashed: ${directory}" >&2
    return 1
  fi
  if ! rm -f -- "${records}"; then
    echo "Release surface fingerprint records could not be removed: ${directory}" >&2
    return 1
  fi
  printf '%s\n' "${result%% *}"
}

validate_surface() {
  local surface="$1"
  validate_surface_directory "${surface}" "$(surface_directory "${surface}")"
}

surface_file_count() {
  surface_file_count_directory "$(surface_directory "$1")"
}

surface_tree_sha256() {
  surface_tree_sha256_directory "$(surface_directory "$1")"
}

verified_archive_sha256() {
  local archive="$1"
  local expected_sha256="${2:-}"
  local checksum_file digest referenced_name actual_sha256 archive_bytes
  local archive_mode archive_owner checksum_mode checksum_owner
  local -a checksum_lines=()
  if [[ ! -f "${archive}" || -L "${archive}" || "$(realpath -e "${archive}")" != "${archive}" ]] ||
    [[ "$(dirname -- "${archive}")" != "${archive_root}" ]]; then
    echo "Release archive must be a canonical file in ${archive_root}." >&2
    return 1
  fi
  archive_mode="$(stat --format=%a -- "${archive}")"
  archive_owner="$(stat --format=%u -- "${archive}")"
  if ((8#${archive_mode} & 07022)) || [[ "${archive_owner}" != "${EUID}" ]]; then
    echo "Release archive has unsafe mode or ownership: ${archive}" >&2
    return 1
  fi
  archive_bytes="$(stat --format=%s -- "${archive}")"
  if [[ ! "${archive_bytes}" =~ ^[0-9]+$ ]] || ((archive_bytes > 536870912)); then
    echo "Release archive exceeds the 512 MiB compressed safety limit: ${archive}" >&2
    return 1
  fi
  checksum_file="${archive}.sha256"
  if [[ ! -f "${checksum_file}" || -L "${checksum_file}" ]]; then
    echo "Release archive is missing a regular checksum sidecar: ${archive}" >&2
    return 1
  fi
  checksum_mode="$(stat --format=%a -- "${checksum_file}")"
  checksum_owner="$(stat --format=%u -- "${checksum_file}")"
  if ((8#${checksum_mode} & 07022)) || [[ "${checksum_owner}" != "${EUID}" ]]; then
    echo "Release archive checksum has unsafe mode or ownership: ${checksum_file}" >&2
    return 1
  fi
  mapfile -t checksum_lines <"${checksum_file}"
  digest=""
  referenced_name=""
  if ((${#checksum_lines[@]} == 1)) &&
    [[ "${checksum_lines[0]}" =~ ^([0-9a-f]{64})\ \ (.+)$ ]]; then
    digest="${BASH_REMATCH[1]}"
    referenced_name="${BASH_REMATCH[2]}"
  fi
  if ((${#checksum_lines[@]} != 1)) ||
    [[ ! "${digest}" =~ ^[0-9a-f]{64}$ ]] ||
    [[ "${referenced_name}" != "$(basename -- "${archive}")" && "${referenced_name}" != "${archive}" ]]; then
    echo "Release archive checksum sidecar is not canonical: ${checksum_file}" >&2
    return 1
  fi
  actual_sha256="$(sha256sum --binary -- "${archive}")"
  actual_sha256="${actual_sha256%% *}"
  if [[ "${actual_sha256}" != "${digest}" ]] ||
    [[ -n "${expected_sha256}" && "${actual_sha256}" != "${expected_sha256}" ]]; then
    echo "Release archive checksum does not match: ${archive}" >&2
    return 1
  fi
  printf '%s\n' "${actual_sha256}"
}

verify_archive_payload() {
  local archive="$1"
  local counts_name="$2"
  local digests_name="$3"
  local -n expected_counts="${counts_name}"
  local -n expected_digests="${digests_name}"
  local -a archive_surfaces=("${surfaces[@]}")
  if [[ -n "${expected_counts[pages]:-}" || -n "${expected_digests[pages]:-}" ]]; then
    archive_surfaces=("${pages_surfaces[@]}")
  fi
  if [[ -n "${expected_counts[permission]:-}" || -n "${expected_digests[permission]:-}" ]]; then
    archive_surfaces=("${permission_surfaces[@]}")
  fi
  if [[ -n "${expected_counts[pay]:-}" || -n "${expected_digests[pay]:-}" ]]; then
    archive_surfaces=("${pay_surfaces[@]}")
  fi
  if [[ -n "${expected_counts[liquidity]:-}" || -n "${expected_digests[liquidity]:-}" ]]; then
    archive_surfaces=("${liquidity_surfaces[@]}")
  fi

  if [[ -z "${expected_counts[jobs]:-}" && -z "${expected_digests[jobs]:-}" ]]; then
    archive_surfaces=("${pre_jobs_surfaces[@]}")
  fi
  if [[ -z "${expected_counts[code]:-}" && -z "${expected_digests[code]:-}" ]]; then
    archive_surfaces=("${pre_code_surfaces[@]}")
  fi
  if [[ -z "${expected_counts[search]:-}" && -z "${expected_digests[search]:-}" ]]; then
    archive_surfaces=("${pre_search_surfaces[@]}")
  fi
  if [[ -z "${expected_counts[publish]:-}" && -z "${expected_digests[publish]:-}" ]]; then
    archive_surfaces=("${pre_publish_surfaces[@]}")
  fi
  if [[ -z "${expected_counts[dns]:-}" && -z "${expected_digests[dns]:-}" ]]; then
    archive_surfaces=("${legacy_surfaces[@]}")
  fi
  if [[ -z "${expected_counts[boost]:-}" && -z "${expected_digests[boost]:-}" ]]; then
    archive_surfaces=("${pre_boost_surfaces[@]}")
  fi

  # Validate the stable compressed file and replay its exact served-path records
  # in memory. No archive member is written to the verification filesystem.
  ui_capacity_check "${TMPDIR:-/tmp}" 8388608 16 provenance-archive-stream || return 1
  local -a surface_evidence=()
  local surface
  for surface in "${archive_surfaces[@]}"; do
    surface_evidence+=("${surface}" "${expected_counts[${surface}]}" "${expected_digests[${surface}]}")
  done
  /usr/bin/python3 -I -B - "${archive}" "$4" "${surface_evidence[@]}" <<'PY_ARCHIVE'
# This parser admits regular files and directories in the historical release
# archives, including GNU long names and standard POSIX pax path/time headers.
# TarInfo checks the physical header checksum. No extract or filesystem
# destination API participates in parsing an untrusted archive.
import gzip
import hashlib
import os
import re
import resource
import signal
import stat
import subprocess
import sys
import tarfile
from pathlib import Path

MIB = 1024 * 1024
LIMIT = 1024 * MIB
HEADER = 512
ZERO = bytes(HEADER)
archive = Path(sys.argv[1])
expected_sha = sys.argv[2]
args = iter(sys.argv[3:])
expected = {name: (int(count), digest) for name, count, digest in zip(args, args, args, strict=True)}

def require(condition, detail):
    if not condition:
        raise ValueError(detail)

def identity(s):
    return (s.st_dev, s.st_ino, s.st_mode, s.st_uid, s.st_gid, s.st_nlink,
            s.st_size, s.st_blocks, s.st_mtime_ns, s.st_ctime_ns)

class HashedSource:
    def __init__(self, file):
        self.file = file
        self.digest = hashlib.sha256()
    def read(self, size):
        data = self.file.read(size)
        self.digest.update(data)
        return data

def pax_fields(data):
    # No sparse, link, xattr or vendor extraction instructions are supported.
    allowed = {b'path', b'size', b'mtime', b'atime', b'ctime',
               b'uid', b'gid', b'uname', b'gname', b'hdrcharset'}
    fields = {}
    start = 0
    while start < len(data):
        match = re.match(rb'([1-9][0-9]{0,4}) ', data[start:start + 7])
        require(match, 'Malformed pax record length.')
        end = start + int(match[1])
        require(start + match.end() < end <= len(data) and data[end-1:end] == b'\n', 'Malformed pax record.')
        key, sep, value = data[start + match.end():end-1].partition(b'=')
        require(sep and key in allowed and key not in fields and b'\0' not in value, 'Unsupported or ambiguous pax metadata.')
        fields[key] = value
        start = end
    return fields

def verify(src):
    explicit, kinds, files, indexes = set(), {}, {name: {} for name in expected}, {}
    inventory = hashlib.sha256()
    local_pax, global_pax, long_name = {}, {}, None
    pending_extension = False
    logical = physical_members = 0
    # For ancestors without explicit directory records tar creates directories
    # with its process umask. Check their public readability just as after extraction.
    mask = os.umask(0o077)
    def safe_mode(mode, directory):
        bits = 0o005 if directory else 0o004
        require(0 <= mode <= 0o7777 and not mode & 0o7022 and mode & bits == bits,
                'Unsafe or unreadable managed archive mode.')
    def exact(size):
        require(0 <= size <= MIB and src.tell() + size <= LIMIT + 64 * MIB, 'Expanded tar stream exceeds its bound.')
        data = src.read(size)
        require(len(data) == size, 'Truncated tar stream.')
        return data
    while True:
        header = exact(HEADER)
        if header == ZERO:
            require(not pending_extension and exact(HEADER) == ZERO, 'Incomplete tar terminal header.')
            # Consume gzip trailers/CRC and reject hidden data or unbounded padding.
            while True:
                padding = src.read(64 * 1024)
                if not padding:
                    break
                require(src.tell() <= LIMIT + 64 * MIB and not any(padding), 'Unexpected bytes after tar terminator.')
            break
        member = tarfile.TarInfo.frombuf(header, 'utf-8', 'strict')
        physical_members += 1
        require(physical_members <= 20001, 'Excessive tar headers.')
        if member.type in (tarfile.GNUTYPE_LONGNAME, tarfile.XHDTYPE, tarfile.XGLTYPE):
            require(0 < member.size <= 65536, 'Excessive tar extension length.')
            data = exact(member.size)
            require(not any(exact(-member.size % HEADER)), 'Nonzero tar metadata padding.')
            if member.type == tarfile.GNUTYPE_LONGNAME:
                require(long_name is None and data.endswith(b'\0') and b'\0' not in data[:-1], 'Ambiguous GNU long name.')
                long_name = data[:-1].decode('ascii')
            else:
                fields = pax_fields(data)
                if member.type == tarfile.XGLTYPE:
                    require(not pending_extension and b'path' not in fields and b'size' not in fields, 'Invalid global pax path or size.')
                    global_pax.update(fields)
                else:
                    require(not local_pax, 'Repeated local pax header.')
                    local_pax = fields
            pending_extension = True
            continue
        directory = member.type == tarfile.DIRTYPE
        require(directory or member.type in (tarfile.REGTYPE, tarfile.AREGTYPE), 'Archive contains a link, sparse or unsupported entry.')
        require(b'//' not in header[:100].split(b'\0', 1)[0], 'Archive member has a noncanonical path.')
        fields = {**global_pax, **local_pax}
        require(not (long_name is not None and b'path' in fields), 'Conflicting archive path overrides.')
        name = fields[b'path'].decode('ascii') if b'path' in fields else long_name or member.name
        if b'size' in fields:
            require(re.fullmatch(rb'0|[1-9][0-9]{0,10}', fields[b'size']) and int(fields[b'size']) == member.size, 'Ambiguous pax size.')
        local_pax, long_name, pending_extension = {}, None, False
        if directory:
            name = name.removesuffix('/')
        parts = name.split('/')
        require(len(name) <= 4096 and parts[0] == 'surfaces' and
                all(re.fullmatch(r'[A-Za-z0-9._-]+', part) and part not in ('.','..') for part in parts),
                'Archive contains a non-allowlisted path.')
        require(len(parts) == 1 or parts[1] != 'liquidity' or 'liquidity' in expected,
                'Archive contains an unexpected Liquidity payload without V7 evidence.')
        require(len(parts) == 1 or parts[1] != 'pay' or 'pay' in expected,
                'Archive contains an unexpected Pay payload without V6 evidence.')
        require(len(parts) == 1 or parts[1] != 'permission' or 'permission' in expected,
                'Archive contains an unexpected Permission payload without V5 evidence.')
        require(len(parts) == 1 or parts[1] in expected, 'Archive contains an unexpected surface for this release.')
        require(name not in explicit and (name not in kinds or directory and kinds[name] == 'directory'),
                'Duplicate or conflicting archive member.')
        explicit.add(name)
        for pos in range(1, len(parts)):
            parent = '/'.join(parts[:pos])
            require(kinds.setdefault(parent, 'directory') == 'directory', 'Archive member lies below a file.')
        kinds[name] = 'directory' if directory else 'file'
        require(len(kinds) <= 10000, 'Archive exceeds the 10,000 entry bound.')
        size = member.size
        require(size >= 0 and logical + size <= LIMIT and (not directory or size == 0), 'Invalid archive member size.')
        logical += size
        if len(parts) < 3:
            require(directory, 'Archive namespace root must be a directory.')
        if len(parts) > 1:
            safe_mode(member.mode, directory)
        permissions = stat.filemode((stat.S_IFDIR if directory else stat.S_IFREG) | member.mode)
        inventory.update(f'{permissions}\0{size}\0{name}\n'.encode('ascii'))
        if directory:
            continue
        surface, relative = parts[1], '/'.join(parts[2:])
        digest = hashlib.sha256()
        index = bytearray() if relative == 'index.html' else None
        if index is not None:
            require(size <= 2 * MIB, 'Release index exceeds its 2 MiB bound.')
        remaining = size
        while remaining:
            data = exact(min(MIB, remaining))
            digest.update(data)
            if index is not None:
                index.extend(data)
            remaining -= len(data)
        require(not any(exact(-size % HEADER)), 'Nonzero tar file padding.')
        files[surface][relative] = (format(member.mode, 'o'), digest.hexdigest())
        if index is not None:
            indexes[surface] = set(re.findall(rb'/assets/[A-Za-z0-9._/-]+', index))
    require(kinds.get('surfaces') == 'directory' and set(indexes) == set(expected), 'Incomplete release archive namespace.')
    if os.environ.get('POW_UI_TEST_FAIL_ARCHIVE_TOP_LEVEL_DISCOVERY_AFTER_OUTPUT'):
        raise ValueError('Release archive top-level discovery failed.')
    if any(name != 'surfaces' and name not in explicit for name in kinds):
        safe_mode(0o777 & ~mask, True)
    for surface, entries in files.items():
        refs = indexes[surface]
        require(refs and all(b'..' not in ref and ref[1:].decode('ascii') in entries for ref in refs),
                'Release surface references a missing local asset.')
        digest = hashlib.sha256()
        record_bytes = 0
        for path, (mode, file_sha) in sorted(entries.items()):
            # Same LC_ALL=C path order and exact bytes as surface_tree_sha256_directory.
            record_bytes += len(path) + len(mode) + len(file_sha) + 8
            require(record_bytes <= 16 * MIB, 'Release surface fingerprint exceeds the 16 MiB limit.')
            digest.update(path.encode('ascii') + b'\0' + mode.encode('ascii') + b'\0' + file_sha.encode('ascii') + b'\n')
        require((len(entries), digest.hexdigest()) == expected[surface],
                'Release archive surface does not match active UI bytes: ' + surface)
    return inventory.digest()

def verify_gnu_inventory(handle, expected_inventory):
    # Production restores use GNU tar. Its interpretation must match the
    # bounded parser's ordered member types, modes, sizes and effective names.
    handle.seek(0)
    inventory = hashlib.sha256()
    with subprocess.Popen(['/usr/bin/tar', '--list', '--verbose', '--gzip', '--absolute-names',
                           '--numeric-owner', '--quoting-style=escape', '--file=-'], stdin=handle,
                          stdout=subprocess.PIPE, env={'PATH':'/usr/bin:/bin','LC_ALL':'C','TZ':'UTC'},
                          start_new_session=True) as listing:
        try:
            for i in range(10001):
                line = listing.stdout.readline(4608)
                if not line:
                    break
                require(i < 10000 and line.endswith(b'\n'), 'GNU tar inventory exceeds its bounds.')
                parts = line[:-1].split(None, 5)
                require(len(parts) == 6 and re.fullmatch(rb'[-d][rwxstST-]{9}', parts[0])
                        and parts[2].isdigit(), 'GNU tar rejected the member type, mode or length.')
                name = parts[5].removesuffix(b'/') if parts[0].startswith(b'd') else parts[5]
                inventory.update(parts[0] + b'\0' + parts[2] + b'\0' + name + b'\n')
            require(listing.wait(timeout=90) == 0 and inventory.digest() == expected_inventory,
                    'GNU tar inventory differs from the verified archive members.')
        finally:
            if listing.poll() is None:
                os.killpg(listing.pid, signal.SIGKILL)

try:
    resource.setrlimit(resource.RLIMIT_CORE, (0, 0))
    resource.setrlimit(resource.RLIMIT_FSIZE, (0, 0))
    soft, hard = resource.getrlimit(resource.RLIMIT_AS)
    memory_cap = min(value for value in (384*MIB, soft, hard) if value != resource.RLIM_INFINITY)
    resource.setrlimit(resource.RLIMIT_AS, (memory_cap, hard))
    before = archive.lstat()
    require(archive.resolve() == archive and stat.S_ISREG(before.st_mode) and before.st_uid == os.geteuid()
            and not before.st_mode & 0o7022 and before.st_size <= 512 * MIB, 'Unsafe release archive.')
    with os.fdopen(os.open(archive, os.O_RDONLY | os.O_NOFOLLOW | os.O_NOATIME), 'rb') as handle:
        require(identity(os.fstat(handle.fileno())) == identity(before), 'Archive changed before verification.')
        hashed = HashedSource(handle)
        with gzip.GzipFile(fileobj=hashed, mode='rb') as contents:
            inventory = verify(contents)
        require(hashed.digest.hexdigest() == expected_sha and handle.tell() == before.st_size, 'Stream differs from the committed archive checksum.')
        verify_gnu_inventory(handle, inventory)
        require(identity(os.fstat(handle.fileno())) == identity(before) == identity(archive.lstat()), 'Archive changed during verification.')
except (ValueError, OSError, EOFError, tarfile.TarError) as exc:
    raise SystemExit('Release archive verification failed: ' + str(exc))
PY_ARCHIVE
}

record_rollback_evidence() {
  if [[ -e "$(surface_directory liquidity)" || -L "$(surface_directory liquidity)" ]]; then
    echo "Liquidity rollback roots require attributed V7 release provenance." >&2
    return 1
  fi
  if [[ -e "$(surface_directory pay)" || -L "$(surface_directory pay)" ]]; then
    echo "Pay rollback roots require attributed V6 release provenance." >&2
    return 1
  fi
  if [[ -e "$(surface_directory permission)" || -L "$(surface_directory permission)" ]]; then
    echo "Permission rollback roots require attributed V5 release provenance." >&2
    return 1
  fi
  if [[ -e "$(surface_directory pages)" || -L "$(surface_directory pages)" ]]; then
    echo "Pages rollback roots require attributed V4 release provenance." >&2
    return 1
  fi
  local archive=""
  local archive_real archive_name archive_sha256 archive_provenance recorded_at
  local temporary provenance_temporary surface count digest second_count second_digest
  local second_archive_sha256
  local -a record_surfaces=("${surfaces[@]}")
  declare -A counts=()
  declare -A digests=()

  while (($# > 0)); do
    case "$1" in
      --archive)
        archive="${2:-}"
        shift 2
        ;;
      *)
        echo "Unknown rollback-evidence argument: $1" >&2
        exit 64
        ;;
    esac
  done
  if [[ -e "${manifest}" || -L "${manifest}" ]]; then
    echo "Refusing to replace an existing UI release or rollback manifest." >&2
    exit 1
  fi
  if [[ -z "${archive}" ]]; then
    echo "A surfaces-only rollback archive is required." >&2
    exit 64
  fi
  archive_real="$(realpath -e -- "${archive}" 2>/dev/null || true)"
  if [[ "${archive_real}" != "${archive}" || "$(dirname -- "${archive}")" != "${archive_root}" ]]; then
    echo "Rollback archive path must be canonical: ${archive}" >&2
    exit 64
  fi
  archive_name="$(basename -- "${archive}")"
  if [[ ! "${archive_name}" =~ ^proofofwork-ui-release-[A-Za-z0-9][A-Za-z0-9._-]{0,159}\.tgz$ ]]; then
    echo "Rollback archive name is not allowlisted: ${archive_name}" >&2
    exit 64
  fi
  archive_sha256="$(verified_archive_sha256 "${archive}")"
  archive_provenance="${archive}.provenance"
  if [[ -e "${archive_provenance}" || -L "${archive_provenance}" ]]; then
    echo "Refusing to replace existing rollback archive evidence: ${archive_provenance}" >&2
    exit 1
  fi
  if [[ ! -e "$(surface_directory boost)" && ! -L "$(surface_directory boost)" ]]; then
    record_surfaces=("${pre_boost_surfaces[@]}")
  elif [[ ! -e "$(surface_directory dns)" && ! -L "$(surface_directory dns)" ]]; then
    record_surfaces=("${legacy_surfaces[@]}")
  elif [[ ! -e "$(surface_directory publish)" && ! -L "$(surface_directory publish)" ]]; then
    record_surfaces=("${pre_publish_surfaces[@]}")
  elif [[ ! -e "$(surface_directory search)" && ! -L "$(surface_directory search)" ]]; then
    record_surfaces=("${pre_search_surfaces[@]}")
  elif [[ ! -e "$(surface_directory code)" && ! -L "$(surface_directory code)" ]]; then
    record_surfaces=("${pre_code_surfaces[@]}")
  elif [[ ! -e "$(surface_directory jobs)" && ! -L "$(surface_directory jobs)" ]]; then
    record_surfaces=("${pre_jobs_surfaces[@]}")
  fi

  for surface in "${record_surfaces[@]}"; do
    validate_surface "${surface}"
    count="$(surface_file_count "${surface}")"
    digest="$(surface_tree_sha256 "${surface}")"
    if [[ ! "${count}" =~ ^[1-9][0-9]*$ || ! "${digest}" =~ ^[0-9a-f]{64}$ ]]; then
      echo "Unable to fingerprint rollback surface: ${surface}" >&2
      exit 1
    fi
    counts["${surface}"]="${count}"
    digests["${surface}"]="${digest}"
  done
  if [[ "${counts[nft]}" != "${counts[computer]}" ||
    "${digests[nft]}" != "${digests[computer]}" ]]; then
    echo "NFT compatibility alias must exactly match Computer paths, bytes, and modes." >&2
    exit 1
  fi
  verify_archive_payload "${archive}" counts digests "${archive_sha256}"

  recorded_at="$(date --utc +%Y-%m-%dT%H:%M:%SZ)"
  ui_capacity_check "${ui_root}" 131072 8 provenance-rollback-manifests || return 1
  ui_capacity_check "${archive_root}" 131072 8 provenance-rollback-sidecar || return 1
  temporary="$(mktemp "${ui_root}/.proofofwork-ui-release.tmp.XXXXXX")"
  provenance_temporary="$(mktemp "${archive_root}/.${archive_name}.provenance.tmp.XXXXXX")"
  trap 'rm -f -- "${temporary:-}" "${provenance_temporary:-}"' EXIT
  {
    printf 'format=proofofwork-ui-rollback-evidence-v1\n'
    printf 'scope=ui-surfaces-only\n'
    printf 'model=exact-surface-files-bytes-and-modes-v1\n'
    printf 'recorded_at=%s\n' "${recorded_at}"
    printf 'archive_name=%s\n' "${archive_name}"
    printf 'archive_sha256=%s\n' "${archive_sha256}"
    printf 'archive_payload_model=surfaces-v1\n'
    for surface in "${record_surfaces[@]}"; do
      printf 'surface.%s.file_count=%s\n' "${surface}" "${counts[${surface}]}"
      printf 'surface.%s.sha256=%s\n' "${surface}" "${digests[${surface}]}"
    done
  } >"${temporary}"
  chmod 0644 "${temporary}"
  cp -- "${temporary}" "${provenance_temporary}"
  chmod 0644 "${provenance_temporary}"

  second_archive_sha256="$(verified_archive_sha256 "${archive}" "${archive_sha256}")"
  if [[ "${second_archive_sha256}" != "${archive_sha256}" ]]; then
    echo "Rollback archive changed while evidence was recorded." >&2
    exit 1
  fi
  for surface in "${record_surfaces[@]}"; do
    validate_surface "${surface}"
    second_count="$(surface_file_count "${surface}")"
    second_digest="$(surface_tree_sha256 "${surface}")"
    if [[ "${second_count}" != "${counts[${surface}]}" ||
      "${second_digest}" != "${digests[${surface}]}" ]]; then
      echo "Rollback surface changed while evidence was recorded: ${surface}" >&2
      exit 1
    fi
  done
  verify_archive_payload "${archive}" counts digests "${archive_sha256}"
  sync --file-system "${temporary}"
  sync --file-system "${provenance_temporary}"
  if ! ln -- "${provenance_temporary}" "${archive_provenance}"; then
    echo "Refusing to overwrite rollback archive evidence created concurrently." >&2
    exit 1
  fi
  rm -f -- "${provenance_temporary}"
  sync --file-system "${archive_root}"
  if ! ln -- "${temporary}" "${manifest}"; then
    echo "Refusing to overwrite a UI manifest created concurrently." >&2
    exit 1
  fi
  rm -f -- "${temporary}"
  sync --file-system "${ui_root}"
  trap - EXIT
  printf 'ui_rollback_evidence status=recorded archive_sha256=%s\n' "${archive_sha256}"
}

process_release_manifest() {
  local operation="$1"
  shift
  local release_id=""
  local commit=""
  local source_checkout=""
  local archive=""
  local archive_real archive_name archive_sha256 archive_provenance
  local deployed_at temporary provenance_temporary
  local surface count digest second_count second_digest second_archive_sha256
  local original_source_commit original_source_tree
  local original_dependency_entry_count original_dependency_bytes original_dependency_sha256
  local release_format=proofofwork-ui-release-v3
  local -a record_surfaces=("${surfaces[@]}")
  if [[ -e "$(surface_directory pages)" || -L "$(surface_directory pages)" ]]; then
    record_surfaces=("${pages_surfaces[@]}")
    release_format=proofofwork-ui-release-v4
  fi
  if [[ -e "$(surface_directory permission)" || -L "$(surface_directory permission)" ]]; then
    record_surfaces=("${permission_surfaces[@]}")
    release_format=proofofwork-ui-release-v5
  fi
  if [[ -e "$(surface_directory pay)" || -L "$(surface_directory pay)" ]]; then
    record_surfaces=("${pay_surfaces[@]}")
    release_format=proofofwork-ui-release-v6
  fi
  if [[ -e "$(surface_directory liquidity)" || -L "$(surface_directory liquidity)" ]]; then
    record_surfaces=("${liquidity_surfaces[@]}")
    release_format=proofofwork-ui-release-v7
  fi
  declare -A counts=()
  declare -A digests=()

  if [[ "${operation}" != "record" && "${operation}" != "verify-candidate" ]]; then
    echo "Unknown release provenance operation: ${operation}" >&2
    exit 64
  fi
  if [[ "${operation}" == "record" &&
    "${POW_UI_STAGED_ROOT:-}" == "1" ]]; then
    echo "Active UI release provenance cannot be recorded against a staged root." >&2
    exit 64
  fi

  while (($# > 0)); do
    case "$1" in
      --release-id)
        release_id="${2:-}"
        shift 2
        ;;
      --commit)
        commit="${2:-}"
        shift 2
        ;;
      --source-checkout)
        source_checkout="${2:-}"
        shift 2
        ;;
      --archive)
        archive="${2:-}"
        shift 2
        ;;
      *)
        echo "Unknown record argument: $1" >&2
        exit 64
        ;;
    esac
  done
  if [[ ! "${release_id}" =~ ^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$ ]]; then
    echo "Release id must use 1-128 safe filename characters." >&2
    exit 64
  fi
  if [[ ! "${commit}" =~ ^([0-9a-f]{40}|[0-9a-f]{64})$ ]]; then
    echo "Commit must be a full lowercase hexadecimal object id." >&2
    exit 64
  fi
  if [[ -z "${source_checkout}" ]]; then
    echo "A canonical source checkout is required." >&2
    exit 64
  fi
  if [[ "${source_checkout}" != "$(realpath -e -- "${source_checkout}" 2>/dev/null || true)" ]]; then
    echo "UI source checkout path must be canonical." >&2
    exit 64
  fi
  attest_source_checkout "${source_checkout}" "${commit}" "${release_id}"
  if [[ -z "${archive}" ]]; then
    echo "Release archive is required." >&2
    exit 64
  fi
  archive_real="$(realpath -e "${archive}")"
  if [[ "${archive_real}" != "${archive}" || "$(dirname -- "${archive}")" != "${archive_root}" ]]; then
    echo "Release archive path must be canonical: ${archive}" >&2
    exit 64
  fi
  archive_name="$(basename -- "${archive}")"
  if [[ ! "${archive_name}" =~ ^proofofwork-ui-release-[A-Za-z0-9][A-Za-z0-9._-]{0,159}\.tgz$ ]]; then
    echo "Release archive name is not allowlisted: ${archive_name}" >&2
    exit 64
  fi
  archive_sha256="$(verified_archive_sha256 "${archive}")"
  archive_provenance="${archive}.provenance"

  for surface in "${record_surfaces[@]}"; do
    validate_surface "${surface}"
    count="$(surface_file_count "${surface}")"
    digest="$(surface_tree_sha256 "${surface}")"
    if [[ ! "${count}" =~ ^[1-9][0-9]*$ || ! "${digest}" =~ ^[0-9a-f]{64}$ ]]; then
      echo "Unable to fingerprint release surface: ${surface}" >&2
      exit 1
    fi
    counts["${surface}"]="${count}"
    digests["${surface}"]="${digest}"
  done
  if [[ "${counts[nft]}" != "${counts[computer]}" ||
    "${digests[nft]}" != "${digests[computer]}" ]]; then
    echo "NFT compatibility alias must exactly match Computer paths, bytes, and modes." >&2
    exit 1
  fi
  verify_archive_payload "${archive}" counts digests "${archive_sha256}"

  if [[ "${operation}" == "verify-candidate" ]]; then
    second_archive_sha256="$(verified_archive_sha256 "${archive}" "${archive_sha256}")"
    if [[ "${second_archive_sha256}" != "${archive_sha256}" ]]; then
      echo "Release archive changed while the candidate was verified." >&2
      exit 1
    fi
    original_source_commit="${attested_source_commit}"
    original_source_tree="${attested_source_tree}"
    original_dependency_entry_count="${attested_dependency_entry_count}"
    original_dependency_bytes="${attested_dependency_bytes}"
    original_dependency_sha256="${attested_dependency_sha256}"
    attest_source_checkout "${source_checkout}" "${commit}" "${release_id}"
    if [[ "${attested_source_commit}" != "${original_source_commit}" ||
      "${attested_source_tree}" != "${original_source_tree}" ||
      "${attested_dependency_entry_count}" != "${original_dependency_entry_count}" ||
      "${attested_dependency_bytes}" != "${original_dependency_bytes}" ||
      "${attested_dependency_sha256}" != "${original_dependency_sha256}" ]]; then
      echo "UI source checkout changed while the candidate was verified." >&2
      exit 1
    fi
    for surface in "${record_surfaces[@]}"; do
      validate_surface "${surface}"
      second_count="$(surface_file_count "${surface}")"
      second_digest="$(surface_tree_sha256 "${surface}")"
      if [[ "${second_count}" != "${counts[${surface}]}" ||
        "${second_digest}" != "${digests[${surface}]}" ]]; then
        echo "Release surface changed while the candidate was verified: ${surface}" >&2
        exit 1
      fi
    done
    printf 'ui_release_candidate status=verified release_id=%s commit=%s archive_sha256=%s\n' \
      "${release_id}" "${commit}" "${archive_sha256}"
    return
  fi

  deployed_at="$(date --utc +%Y-%m-%dT%H:%M:%SZ)"
  ui_capacity_check "${ui_root}" 131072 8 provenance-release-manifests || return 1
  ui_capacity_check "${archive_root}" 131072 8 provenance-release-sidecar || return 1
  temporary="$(mktemp "${ui_root}/.proofofwork-ui-release.tmp.XXXXXX")"
  provenance_temporary="$(mktemp "${archive_root}/.${archive_name}.provenance.tmp.XXXXXX")"
  trap 'rm -f -- "${temporary:-}" "${provenance_temporary:-}"' EXIT
  {
    printf 'format=%s\n' "${release_format}"
    printf 'release_id=%s\n' "${release_id}"
    printf 'commit=%s\n' "${attested_source_commit}"
    printf 'source_tree=%s\n' "${attested_source_tree}"
    printf 'source_attestation=detached-recursive-git-tree-v1\n'
    printf 'source_dependency_model=node-modules-recursive-v1\n'
    printf 'source_dependency_entry_count=%s\n' "${attested_dependency_entry_count}"
    printf 'source_dependency_bytes=%s\n' "${attested_dependency_bytes}"
    printf 'source_dependency_sha256=%s\n' "${attested_dependency_sha256}"
    printf 'deployed_at=%s\n' "${deployed_at}"
    printf 'archive_name=%s\n' "${archive_name}"
    printf 'archive_sha256=%s\n' "${archive_sha256}"
    printf 'archive_payload_model=surfaces-v1\n'
    for surface in "${record_surfaces[@]}"; do
      printf 'surface.%s.file_count=%s\n' "${surface}" "${counts[${surface}]}"
      printf 'surface.%s.sha256=%s\n' "${surface}" "${digests[${surface}]}"
    done
  } >"${temporary}"
  chmod 0644 "${temporary}"
  cp -- "${temporary}" "${provenance_temporary}"
  chmod 0644 "${provenance_temporary}"

  second_archive_sha256="$(verified_archive_sha256 "${archive}" "${archive_sha256}")"
  if [[ "${second_archive_sha256}" != "${archive_sha256}" ]]; then
    echo "Release archive changed while provenance was recorded." >&2
    exit 1
  fi
  original_source_commit="${attested_source_commit}"
  original_source_tree="${attested_source_tree}"
  original_dependency_entry_count="${attested_dependency_entry_count}"
  original_dependency_bytes="${attested_dependency_bytes}"
  original_dependency_sha256="${attested_dependency_sha256}"
  attest_source_checkout "${source_checkout}" "${commit}" "${release_id}"
  if [[ "${attested_source_commit}" != "${original_source_commit}" ||
    "${attested_source_tree}" != "${original_source_tree}" ||
    "${attested_dependency_entry_count}" != "${original_dependency_entry_count}" ||
    "${attested_dependency_bytes}" != "${original_dependency_bytes}" ||
    "${attested_dependency_sha256}" != "${original_dependency_sha256}" ]]; then
    echo "UI source checkout changed while provenance was recorded." >&2
    exit 1
  fi
  for surface in "${record_surfaces[@]}"; do
    validate_surface "${surface}"
    second_count="$(surface_file_count "${surface}")"
    second_digest="$(surface_tree_sha256 "${surface}")"
    if [[ "${second_count}" != "${counts[${surface}]}" || "${second_digest}" != "${digests[${surface}]}" ]]; then
      echo "Release surface changed while provenance was recorded: ${surface}" >&2
      exit 1
    fi
  done
  sync --file-system "${temporary}"
  sync --file-system "${provenance_temporary}"
  if [[ -e "${archive_provenance}" ]]; then
    if [[ ! -f "${archive_provenance}" || -L "${archive_provenance}" ||
      "$(stat --format=%u -- "${archive_provenance}")" != "${EUID}" ]] ||
      ((8#$(stat --format=%a -- "${archive_provenance}") & 07022)) ||
      ! cmp --silent -- "${provenance_temporary}" "${archive_provenance}"; then
      echo "Refusing to replace different archive provenance: ${archive_provenance}" >&2
      exit 1
    fi
    rm -f -- "${provenance_temporary}"
  else
    mv --no-target-directory -- "${provenance_temporary}" "${archive_provenance}"
    sync --file-system "${archive_root}"
  fi
  mv --no-target-directory -- "${temporary}" "${manifest}"
  sync --file-system "${ui_root}"
  trap - EXIT
  printf 'ui_release_provenance status=recorded release_id=%s commit=%s archive_sha256=%s\n' \
    "${release_id}" "${commit}" "${archive_sha256}"
}

verify_manifest() {
  local line key value surface expected_count expected_digest actual_count actual_digest mode
  local verify_payload=0
  local -A payload_counts=() payload_digests=()
  local archive archive_provenance actual_archive_sha256 manifest_owner provenance_mode provenance_owner
  local -a manifest_surfaces=("${surfaces[@]}")
  declare -A values=()
  declare -A seen=()
  if (($# == 1)) && [[ "$1" == "--archive-payload" ]]; then
    verify_payload=1
  elif (($# != 0)); then
    echo "verify accepts only the optional --archive-payload check." >&2
    exit 64
  fi
  if [[ ! -f "${manifest}" || -L "${manifest}" || "$(realpath -e "${manifest}")" != "${manifest}" ]]; then
    echo "Active UI release manifest is missing or noncanonical: ${manifest}" >&2
    exit 1
  fi
  mode="$(stat --format=%a -- "${manifest}")"
  manifest_owner="$(stat --format=%u -- "${manifest}")"
  if ((8#${mode} & 07022)) || [[ "${manifest_owner}" != "${EUID}" ]]; then
    echo "Active UI release manifest has unsafe mode or ownership." >&2
    exit 1
  fi
  while IFS= read -r line || [[ -n "${line}" ]]; do
    if [[ "${line}" != *=* ]]; then
      echo "Malformed active UI release manifest line." >&2
      exit 1
    fi
    key="${line%%=*}"
    value="${line#*=}"
    if [[ -n "${seen[${key}]:-}" ]]; then
      echo "Duplicate active UI release manifest key: ${key}" >&2
      exit 1
    fi
    case "${key}" in
      format | release_id | commit | source_tree | source_attestation | source_dependency_model | source_dependency_entry_count | source_dependency_bytes | source_dependency_sha256 | deployed_at | archive_name | archive_sha256 | archive_payload_model) ;;
      *)
        allowed_key=false
        for surface in "${liquidity_surfaces[@]}"; do
          if [[ "${key}" == "surface.${surface}.file_count" ||
            "${key}" == "surface.${surface}.sha256" ]]; then
            allowed_key=true
            break
          fi
        done
        if [[ "${allowed_key}" != "true" ]]; then
          echo "Unknown active UI release manifest key: ${key}" >&2
          exit 1
        fi
        ;;
    esac
    seen["${key}"]=1
    values["${key}"]="${value}"
  done <"${manifest}"

  if [[ "${values[format]:-}" != "proofofwork-ui-release-v3" && "${values[format]:-}" != "proofofwork-ui-release-v4" && "${values[format]:-}" != "proofofwork-ui-release-v5" && "${values[format]:-}" != "proofofwork-ui-release-v6" && "${values[format]:-}" != "proofofwork-ui-release-v7" ]] ||
    [[ ! "${values[release_id]:-}" =~ ^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$ ]] ||
    [[ ! "${values[commit]:-}" =~ ^([0-9a-f]{40}|[0-9a-f]{64})$ ]] ||
    [[ ! "${values[source_tree]:-}" =~ ^([0-9a-f]{40}|[0-9a-f]{64})$ ]] ||
    [[ "${values[source_attestation]:-}" != "detached-recursive-git-tree-v1" ]] ||
    [[ "${values[source_dependency_model]:-}" != "node-modules-recursive-v1" ]] ||
    [[ ! "${values[source_dependency_entry_count]:-}" =~ ^[1-9][0-9]*$ ]] ||
    [[ ! "${values[source_dependency_bytes]:-}" =~ ^[1-9][0-9]*$ ]] ||
    [[ ! "${values[source_dependency_sha256]:-}" =~ ^[0-9a-f]{64}$ ]] ||
    [[ ! "${values[deployed_at]:-}" =~ ^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}Z$ ]] ||
    [[ ! "${values[archive_name]:-}" =~ ^proofofwork-ui-release-[A-Za-z0-9][A-Za-z0-9._-]{0,159}\.tgz$ ]] ||
    [[ ! "${values[archive_sha256]:-}" =~ ^[0-9a-f]{64}$ ]] ||
    [[ "${values[archive_payload_model]:-}" != "surfaces-v1" ]]; then
    echo "Active UI release manifest metadata is invalid." >&2
    exit 1
  fi
  if [[ "${values[surface.nft.file_count]:-}" != "${values[surface.computer.file_count]:-}" ||
    "${values[surface.nft.sha256]:-}" != "${values[surface.computer.sha256]:-}" ]]; then
    echo "Active UI release manifest does not preserve the NFT compatibility alias." >&2
    exit 1
  fi
  if [[ "${values[format]}" != proofofwork-ui-release-v7 ]] &&
    [[ -n "${seen[surface.liquidity.file_count]:-}" || -n "${seen[surface.liquidity.sha256]:-}" ||
    -e "$(surface_directory liquidity)" || -L "$(surface_directory liquidity)" ]]; then
    echo "Pre-V7 UI release manifest cannot contain Liquidity surface evidence or payload." >&2
    return 1
  fi
  if [[ "${values[format]}" != proofofwork-ui-release-v6 && "${values[format]}" != proofofwork-ui-release-v7 ]] &&
    [[ -n "${seen[surface.pay.file_count]:-}" || -n "${seen[surface.pay.sha256]:-}" ||
    -e "$(surface_directory pay)" || -L "$(surface_directory pay)" ]]; then
    echo "Pre-V6 UI release manifest cannot contain Pay surface evidence or payload." >&2
    return 1
  fi
  if [[ "${values[format]}" != proofofwork-ui-release-v5 && "${values[format]}" != proofofwork-ui-release-v6 && "${values[format]}" != proofofwork-ui-release-v7 ]] &&
    [[ -n "${seen[surface.permission.file_count]:-}" || -n "${seen[surface.permission.sha256]:-}" ||
    -e "$(surface_directory permission)" || -L "$(surface_directory permission)" ]]; then
    echo "Pre-V5 UI release manifest cannot contain Permission surface evidence or payload." >&2
    return 1
  fi
  if [[ "${values[format]}" == proofofwork-ui-release-v4 || "${values[format]}" == proofofwork-ui-release-v5 || "${values[format]}" == proofofwork-ui-release-v6 || "${values[format]}" == proofofwork-ui-release-v7 ]]; then
    manifest_surfaces=("${pages_surfaces[@]}")
    if [[ "${values[format]}" == proofofwork-ui-release-v5 ]]; then
      manifest_surfaces=("${permission_surfaces[@]}")
    fi
    if [[ "${values[format]}" == proofofwork-ui-release-v6 ]]; then
      manifest_surfaces=("${pay_surfaces[@]}")
    fi
    if [[ "${values[format]}" == proofofwork-ui-release-v7 ]]; then
      manifest_surfaces=("${liquidity_surfaces[@]}")
    fi
    for surface in "${manifest_surfaces[@]}"; do
      if [[ -z "${values[surface.${surface}.file_count]:-}" || -z "${values[surface.${surface}.sha256]:-}" ]]; then
        if [[ "${values[format]}" == proofofwork-ui-release-v7 ]]; then
          echo "V7 UI release manifest is missing surface evidence: ${surface}" >&2
        elif [[ "${values[format]}" == proofofwork-ui-release-v6 ]]; then
          echo "V6 UI release manifest is missing surface evidence: ${surface}" >&2
        elif [[ "${values[format]}" == proofofwork-ui-release-v5 ]]; then
          echo "V5 UI release manifest is missing surface evidence: ${surface}" >&2
        else
          echo "V4 UI release manifest is missing surface evidence: ${surface}" >&2
        fi
        return 1
      fi
    done
  elif [[ -n "${seen[surface.pages.file_count]:-}" || -n "${seen[surface.pages.sha256]:-}" ||
    -e "$(surface_directory pages)" || -L "$(surface_directory pages)" ]]; then
    echo "V3 UI release manifest cannot contain Pages surface evidence or payload." >&2
    return 1
  fi
  if [[ -z "${values[surface.jobs.file_count]:-}" && -z "${values[surface.jobs.sha256]:-}" ]]; then
    if [[ -e "$(surface_directory jobs)" || -L "$(surface_directory jobs)" ]]; then
      echo "Active UI release manifest is missing surface evidence: jobs" >&2
      return 1
    fi
    manifest_surfaces=("${pre_jobs_surfaces[@]}")
  fi
  if [[ -z "${values[surface.code.file_count]:-}" && -z "${values[surface.code.sha256]:-}" ]]; then
    if [[ -e "$(surface_directory code)" || -L "$(surface_directory code)" ]]; then
      echo "Active UI release manifest is missing surface evidence: code" >&2
      exit 1
    fi
    manifest_surfaces=("${pre_code_surfaces[@]}")
  fi
  if [[ -z "${values[surface.search.file_count]:-}" && -z "${values[surface.search.sha256]:-}" ]]; then
    if [[ -e "$(surface_directory search)" || -L "$(surface_directory search)" ]]; then
      echo "Active UI release manifest is missing surface evidence: search" >&2
      exit 1
    fi
    manifest_surfaces=("${pre_search_surfaces[@]}")
  fi
  if [[ -z "${values[surface.publish.file_count]:-}" && -z "${values[surface.publish.sha256]:-}" ]]; then
    if [[ -e "$(surface_directory publish)" || -L "$(surface_directory publish)" ]]; then
      echo "Active UI release manifest is missing surface evidence: publish" >&2
      exit 1
    fi
    manifest_surfaces=("${pre_publish_surfaces[@]}")
  fi
  if [[ -z "${values[surface.dns.file_count]:-}" && -z "${values[surface.dns.sha256]:-}" ]]; then
    if [[ -e "$(surface_directory dns)" || -L "$(surface_directory dns)" ]]; then
      echo "Active UI release manifest is missing surface evidence: dns" >&2
      exit 1
    fi
    manifest_surfaces=("${legacy_surfaces[@]}")
  fi
  if [[ -z "${values[surface.boost.file_count]:-}" && -z "${values[surface.boost.sha256]:-}" ]]; then
    if [[ -e "$(surface_directory boost)" || -L "$(surface_directory boost)" ]]; then
      echo "Active UI release manifest is missing surface evidence: boost" >&2
      exit 1
    fi
    manifest_surfaces=("${pre_boost_surfaces[@]}")
  fi

  archive="${archive_root}/${values[archive_name]}"
  actual_archive_sha256="$(verified_archive_sha256 "${archive}" "${values[archive_sha256]}")"
  archive_provenance="${archive}.provenance"
  if [[ -f "${archive_provenance}" && ! -L "${archive_provenance}" ]]; then
    provenance_mode="$(stat --format=%a -- "${archive_provenance}")"
    provenance_owner="$(stat --format=%u -- "${archive_provenance}")"
  else
    provenance_mode=""
    provenance_owner=""
  fi
  if [[ "${actual_archive_sha256}" != "${values[archive_sha256]}" ]] ||
    [[ ! -f "${archive_provenance}" || -L "${archive_provenance}" ]] ||
    [[ "${provenance_owner}" != "${EUID}" ]] ||
    [[ ! "${provenance_mode}" =~ ^[0-7]+$ ]] ||
    ((8#${provenance_mode} & 07022)) ||
    ! cmp --silent -- "${manifest}" "${archive_provenance}"; then
    echo "Active UI release is not bound to matching retained archive provenance." >&2
    exit 1
  fi

  for surface in "${manifest_surfaces[@]}"; do
    expected_count="${values[surface.${surface}.file_count]:-}"
    expected_digest="${values[surface.${surface}.sha256]:-}"
    if [[ ! "${expected_count}" =~ ^[1-9][0-9]*$ || ! "${expected_digest}" =~ ^[0-9a-f]{64}$ ]]; then
      echo "Active UI release manifest is missing surface evidence: ${surface}" >&2
      exit 1
    fi
    validate_surface "${surface}"
    actual_count="$(surface_file_count "${surface}")"
    actual_digest="$(surface_tree_sha256 "${surface}")"
    if [[ "${actual_count}" != "${expected_count}" || "${actual_digest}" != "${expected_digest}" ]]; then
      echo "Active UI release provenance mismatch: ${surface}" >&2
      exit 1
    fi
    payload_counts["${surface}"]="${actual_count}"
    payload_digests["${surface}"]="${actual_digest}"
  done
  if ((verify_payload)); then
    verify_archive_payload "${archive}" payload_counts payload_digests "${actual_archive_sha256}"
  fi
  printf 'ui_release_provenance status=verified release_id=%s commit=%s archive_sha256=%s\n' \
    "${values[release_id]}" "${values[commit]}" "${values[archive_sha256]}"
}

verify_rollback_evidence() {
  if [[ -e "$(surface_directory pages)" || -L "$(surface_directory pages)" ]]; then
    echo "Legacy rollback evidence cannot verify a Pages release root." >&2
    return 1
  fi
  local line key value surface expected_count expected_digest actual_count actual_digest mode
  local archive archive_provenance actual_archive_sha256 manifest_owner provenance_mode provenance_owner
  local -a evidence_surfaces=("${surfaces[@]}")
  declare -A values=()
  declare -A seen=()
  declare -A counts=()
  declare -A digests=()
  if (($# != 0)); then
    echo "verify-rollback accepts no additional arguments." >&2
    exit 64
  fi
  if [[ ! -f "${manifest}" || -L "${manifest}" ||
    "$(realpath -e -- "${manifest}" 2>/dev/null || true)" != "${manifest}" ]]; then
    echo "UI rollback evidence manifest is missing or noncanonical: ${manifest}" >&2
    exit 1
  fi
  mode="$(stat --format=%a -- "${manifest}")"
  manifest_owner="$(stat --format=%u -- "${manifest}")"
  if ((8#${mode} & 07022)) || [[ "${manifest_owner}" != "${EUID}" ]]; then
    echo "UI rollback evidence manifest has unsafe mode or ownership." >&2
    exit 1
  fi
  while IFS= read -r line || [[ -n "${line}" ]]; do
    if [[ "${line}" != *=* ]]; then
      echo "Malformed UI rollback evidence manifest line." >&2
      exit 1
    fi
    key="${line%%=*}"
    value="${line#*=}"
    if [[ -n "${seen[${key}]:-}" ]]; then
      echo "Duplicate UI rollback evidence manifest key: ${key}" >&2
      exit 1
    fi
    case "${key}" in
      format | scope | model | recorded_at | archive_name | archive_sha256 | archive_payload_model) ;;
      *)
        allowed_key=false
        for surface in "${surfaces[@]}"; do
          if [[ "${key}" == "surface.${surface}.file_count" ||
            "${key}" == "surface.${surface}.sha256" ]]; then
            allowed_key=true
            break
          fi
        done
        if [[ "${allowed_key}" != "true" ]]; then
          echo "Unknown UI rollback evidence manifest key: ${key}" >&2
          exit 1
        fi
        ;;
    esac
    seen["${key}"]=1
    values["${key}"]="${value}"
  done <"${manifest}"

  if [[ "${values[format]:-}" != "proofofwork-ui-rollback-evidence-v1" ]] ||
    [[ "${values[scope]:-}" != "ui-surfaces-only" ]] ||
    [[ "${values[model]:-}" != "exact-surface-files-bytes-and-modes-v1" ]] ||
    [[ ! "${values[recorded_at]:-}" =~ ^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}Z$ ]] ||
    [[ ! "${values[archive_name]:-}" =~ ^proofofwork-ui-release-[A-Za-z0-9][A-Za-z0-9._-]{0,159}\.tgz$ ]] ||
    [[ ! "${values[archive_sha256]:-}" =~ ^[0-9a-f]{64}$ ]] ||
    [[ "${values[archive_payload_model]:-}" != "surfaces-v1" ]]; then
    echo "UI rollback evidence manifest metadata is invalid." >&2
    exit 1
  fi
  if [[ "${values[surface.nft.file_count]:-}" != "${values[surface.computer.file_count]:-}" ||
    "${values[surface.nft.sha256]:-}" != "${values[surface.computer.sha256]:-}" ]]; then
    echo "UI rollback evidence does not preserve the NFT compatibility alias." >&2
    exit 1
  fi
  if [[ -z "${values[surface.jobs.file_count]:-}" && -z "${values[surface.jobs.sha256]:-}" ]]; then
    if [[ -e "$(surface_directory jobs)" || -L "$(surface_directory jobs)" ]]; then
      echo "UI rollback evidence is missing surface evidence: jobs" >&2
      return 1
    fi
    evidence_surfaces=("${pre_jobs_surfaces[@]}")
  fi
  if [[ -z "${values[surface.code.file_count]:-}" && -z "${values[surface.code.sha256]:-}" ]]; then
    if [[ -e "$(surface_directory code)" || -L "$(surface_directory code)" ]]; then
      echo "UI rollback evidence is missing surface evidence: code" >&2
      exit 1
    fi
    evidence_surfaces=("${pre_code_surfaces[@]}")
  fi
  if [[ -z "${values[surface.search.file_count]:-}" && -z "${values[surface.search.sha256]:-}" ]]; then
    if [[ -e "$(surface_directory search)" || -L "$(surface_directory search)" ]]; then
      echo "UI rollback evidence is missing surface evidence: search" >&2
      exit 1
    fi
    evidence_surfaces=("${pre_search_surfaces[@]}")
  fi
  if [[ -z "${values[surface.publish.file_count]:-}" && -z "${values[surface.publish.sha256]:-}" ]]; then
    if [[ -e "$(surface_directory publish)" || -L "$(surface_directory publish)" ]]; then
      echo "UI rollback evidence is missing surface evidence: publish" >&2
      exit 1
    fi
    evidence_surfaces=("${pre_publish_surfaces[@]}")
  fi
  if [[ -z "${values[surface.dns.file_count]:-}" && -z "${values[surface.dns.sha256]:-}" ]]; then
    if [[ -e "$(surface_directory dns)" || -L "$(surface_directory dns)" ]]; then
      echo "UI rollback evidence is missing surface evidence: dns" >&2
      exit 1
    fi
    evidence_surfaces=("${legacy_surfaces[@]}")
  fi
  if [[ -z "${values[surface.boost.file_count]:-}" && -z "${values[surface.boost.sha256]:-}" ]]; then
    if [[ -e "$(surface_directory boost)" || -L "$(surface_directory boost)" ]]; then
      echo "UI rollback evidence is missing surface evidence: boost" >&2
      exit 1
    fi
    evidence_surfaces=("${pre_boost_surfaces[@]}")
  fi

  archive="${archive_root}/${values[archive_name]}"
  actual_archive_sha256="$(verified_archive_sha256 "${archive}" "${values[archive_sha256]}")"
  archive_provenance="${archive}.provenance"
  if [[ -f "${archive_provenance}" && ! -L "${archive_provenance}" ]]; then
    provenance_mode="$(stat --format=%a -- "${archive_provenance}")"
    provenance_owner="$(stat --format=%u -- "${archive_provenance}")"
  else
    provenance_mode=""
    provenance_owner=""
  fi
  if [[ "${actual_archive_sha256}" != "${values[archive_sha256]}" ]] ||
    [[ ! -f "${archive_provenance}" || -L "${archive_provenance}" ]] ||
    [[ "${provenance_owner}" != "${EUID}" ]] ||
    [[ ! "${provenance_mode}" =~ ^[0-7]+$ ]] ||
    ((8#${provenance_mode} & 07022)) ||
    ! cmp --silent -- "${manifest}" "${archive_provenance}"; then
    echo "UI rollback evidence is not bound to matching retained archive provenance." >&2
    exit 1
  fi

  for surface in "${evidence_surfaces[@]}"; do
    expected_count="${values[surface.${surface}.file_count]:-}"
    expected_digest="${values[surface.${surface}.sha256]:-}"
    if [[ ! "${expected_count}" =~ ^[1-9][0-9]*$ ||
      ! "${expected_digest}" =~ ^[0-9a-f]{64}$ ]]; then
      echo "UI rollback evidence is missing surface evidence: ${surface}" >&2
      exit 1
    fi
    validate_surface "${surface}"
    actual_count="$(surface_file_count "${surface}")"
    actual_digest="$(surface_tree_sha256 "${surface}")"
    if [[ "${actual_count}" != "${expected_count}" ||
      "${actual_digest}" != "${expected_digest}" ]]; then
      echo "UI rollback evidence mismatch: ${surface}" >&2
      exit 1
    fi
    counts["${surface}"]="${expected_count}"
    digests["${surface}"]="${expected_digest}"
  done
  verify_archive_payload "${archive}" counts digests "${actual_archive_sha256}"
  printf 'ui_rollback_evidence status=verified archive_sha256=%s\n' \
    "${values[archive_sha256]}"
}

verify_rollback_capability() {
  local line key format_value="" format_count=0
  if (($# != 0)); then
    echo "verify-rollback accepts no additional arguments." >&2
    exit 64
  fi
  if [[ ! -f "${manifest}" || -L "${manifest}" ||
    "$(realpath -e -- "${manifest}" 2>/dev/null || true)" != "${manifest}" ]]; then
    echo "UI rollback capability is unattributed: ${manifest}" >&2
    exit 1
  fi
  while IFS= read -r line || [[ -n "${line}" ]]; do
    if [[ "${line}" != *=* ]]; then
      echo "UI rollback capability manifest is malformed." >&2
      exit 1
    fi
    key="${line%%=*}"
    if [[ "${key}" == "format" ]]; then
      format_value="${line#*=}"
      ((format_count += 1))
    fi
  done <"${manifest}"
  if ((format_count != 1)); then
    echo "UI rollback capability manifest has no unique format." >&2
    exit 1
  fi
  case "${format_value}" in
    proofofwork-ui-release-v3 | proofofwork-ui-release-v4 | proofofwork-ui-release-v5 | proofofwork-ui-release-v6 | proofofwork-ui-release-v7)
      verify_manifest
      ;;
    proofofwork-ui-rollback-evidence-v1)
      verify_rollback_evidence
      ;;
    *)
      echo "UI rollback capability manifest has an unknown format: ${format_value}" >&2
      exit 1
      ;;
  esac
}

case "${command}" in
  record-rollback-evidence) record_rollback_evidence "$@" ;;
  record) process_release_manifest "record" "$@" ;;
  verify-candidate) process_release_manifest "verify-candidate" "$@" ;;
  verify) verify_manifest "$@" ;;
  verify-rollback) verify_rollback_capability "$@" ;;
  *)
    echo "Usage: $0 verify-candidate --release-id ID --commit HEX --source-checkout /canonical/checkout --archive /canonical/release.tgz | record --release-id ID --commit HEX --source-checkout /canonical/checkout --archive /canonical/release.tgz | record-rollback-evidence --archive /canonical/release.tgz | verify | verify-rollback" >&2
    exit 64
    ;;
esac

# Only a successful command reaches the closing original descriptor/path fence.
ui_provenance_lock_guard close "${deploy_lock_fd}" "${provenance_lock_pin}"
