"""Read-only predicates for the independently reopened, protected postwriter proof."""
import hashlib
import os
import re
import stat
from pathlib import Path
import runpy

ANCHOR = 977229
MAX_TARGET = runpy.run_path(str(Path(__file__).resolve().parents[2] / 'replay_policy.py'))['LAST_HEIGHT']
MAX_APPEND = 16
# 2049 exact pointer triples plus their original proof envelope fit this fixed control bound.
MAX_PROOF_BYTES = 448 * 1024
ANCHOR_HASH = '0000000000000000000113f979011a14bdcecdb509671b763fc60a02ebaccbc9'
HEX = re.compile(r'[0-9a-f]{64}\Z')
def require(ok, reason):
    if not ok:
        raise ValueError(reason)


def digest_protected(scope, name, limit, key):
    """Original metadata/inode and exact-file checks, with bounded streaming SHA-256."""
    path = scope / name
    first = path.lstat()
    require(stat.S_ISREG(first.st_mode) and stat.S_IMODE(first.st_mode) == 0o600 and
            first.st_uid == first.st_gid == 0 and first.st_nlink == 1 and 0 < first.st_size <= limit,
            'Unexpected protected persisted held proof')
    fd = os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)
    with os.fdopen(fd, 'rb') as stream:
        require(key(first) == key(os.fstat(fd)), 'Original proof changed during open')
        n, digest = 0, hashlib.sha256()
        while n < first.st_size:
            chunk = stream.read(min(65536, first.st_size - n))
            require(chunk, 'Truncated protected held evidence')
            n += len(chunk)
            digest.update(chunk)
        require(not stream.read(1) and key(first) == key(os.fstat(fd)) == key(path.lstat()),
                'Original held evidence changed during read')
    return digest.hexdigest(), key(first)


def original_digest(projection, request, expected, source):
    """The child sealed the projection after opening the exact packed file and full held validation."""
    require(type(projection) is dict and set(projection) == {'format','holdSha256','qualificationSha256',
            'sourceBinding','attempt','databaseSystemIdentifier','tip','pointers'} and
            projection['format'] == 'amo-verified-held-original-pointers-v1' and
            projection['sourceBinding'] == source and projection['databaseSystemIdentifier'] == '7652445986754609384' and
            projection['holdSha256'] == request['holdSha256'] and projection['attempt'] == request['attempt'] and
            projection['qualificationSha256'] == request['qualificationSha256'] and
            projection['tip'] == request['tip'] == expected['tip'], 'Compact original evidence scope changed')
    target, rows = expected['tip']['height'], projection['pointers']
    require(type(target) is int and 978026 <= target <= MAX_TARGET and type(rows) is list and
            len(rows) == expected['rows'] == target-ANCHOR+1, 'Original pointer suffix count changed')
    digest = hashlib.sha256()
    for i, row in enumerate(rows):
        require(type(row) is list and len(row) == 3 and all(type(v) is str and HEX.fullmatch(v) for v in row),
                'Invalid compact pointer')
        if i:
            digest.update(b'\n')
        digest.update(('|'.join([str(ANCHOR+i), *row])).encode('ascii'))
    require(rows[0][0] == ANCHOR_HASH and rows[-1][0] == expected['tip']['hash'], 'Wrong native pointer endpoints')
    return digest.hexdigest()
