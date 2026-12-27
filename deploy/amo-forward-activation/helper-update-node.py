#!/usr/bin/python3 -I
"""One-file update of a release-owned verifier source in the API runtime.

Replaces exactly one of the listed sources, each release-owned with no
production overlay, with the bytes of this exact committed checkout. A request
without a path names the expanded-liquidity helper. It never changes another
source, the database, settings or any unit. The previous bytes are kept beside
the receipt and restored when anything fails.

The API, index reader, and worker sources carry production overlays, so they
are never replaced with checkout bytes. A request for one of them must name
two commits of this checkout; the committed change between them is merged
three ways into the installed bytes, and the result is published only when it
merges without conflict and equals the reviewed result hash.

A request with "create" adds one listed source that the runtime does not have
yet. It refuses when anything already sits at that path, never overwrites, and
restarts nothing, because no installed source imports the new file until a
later reviewed update does. A failed creation removes only the file it made.
"""
import datetime, fcntl, hashlib, json, os, re, shutil, stat, subprocess, sys, tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
NAME = 'server/work-amo-expanded-liquidity.mjs'
NAMES = (NAME, 'server/work-amo-v5-raw.mjs', 'server/amo-browse-snapshot.mjs', 'server/db/postgres.mjs',
    'server/canonical-order.mjs', 'server/db/work-batch-reader.mjs', 'server/db/work-mail-batch-reader.mjs',
    'server/wallet-read-observation.mjs', 'server/http/responses.mjs')
PEER = 'server/proof-api.mjs'
OVERLAY_NAMES = (PEER, 'server/db/proof-index-reader.mjs', 'scripts/backfill-proof-indexer.mjs',
    'scripts/run-proof-indexer-worker.mjs')
NEW_NAMES = ('server/summary-build-api-base.mjs', 'server/boost-tweet.mjs', 'server/boost-tweet-hide-list.mjs',
    'server/boost-tweet-hides.mjs', 'server/boost-tweet-preview.mjs', 'server/summary-serve-while-refreshing.mjs')
COMMIT = re.compile(r'[0-9a-f]{40}\Z')
GIT_ENV = {'PATH': '/usr/bin:/bin', 'GIT_CONFIG_NOSYSTEM': '1', 'GIT_CONFIG_GLOBAL': '/dev/null',
    'GIT_OPTIONAL_LOCKS': '0', 'HOME': '/nonexistent', 'LC_ALL': 'C'}
SOURCE = HERE.parents[1]/NAME
FORMAT = 'proof-of-work-amo-forward-helper-update-request-v1'
SHA = re.compile(r'[0-9a-f]{64}\Z')

def require(value, message):
    if not value: raise ValueError(message)

def sha(raw): return hashlib.sha256(raw).hexdigest()

def owner_mode(path):
    info = path.lstat()
    require(stat.S_ISREG(info.st_mode) and info.st_nlink == 1, 'Unsafe runtime source: '+path.name)
    return info.st_uid, info.st_gid, stat.S_IMODE(info.st_mode)

def node_binary(pid):
    require(isinstance(pid, str) and pid.isdigit() and int(pid) > 0, 'Invalid runtime PID')
    node = Path(os.readlink('/proc/'+pid+'/exe'))
    require(str(node).startswith('/opt/node-'), 'Unexpected runtime Node')
    return node

def syntax_check(node, path):
    subprocess.run([str(node), '--check', str(path)], check=True, capture_output=True, timeout=30)

def checkout_git(*args):
    checkout = SOURCE.parents[1]
    return subprocess.run(['/usr/bin/git', '-c', 'safe.directory='+str(checkout), '-C', str(checkout), *args],
        capture_output=True, timeout=120, env=GIT_ENV)

def merged_candidate(name, current, base, target, work):
    """Installed overlay bytes with exactly the committed base-to-target change merged in."""
    require(all(isinstance(value, str) and COMMIT.fullmatch(value) for value in (base, target))
        and base != target, 'Invalid merge commits')
    require(isinstance(work, Path) and work.is_dir(), 'Private merge folder required')
    for older, newer in ((base, target), (target, 'HEAD')):
        require(checkout_git('merge-base', '--is-ancestor', older, newer).returncode == 0,
            'Merge commits are not in this checkout history')
    files = []
    for label, raw in (('installed', current), ('base', None), ('target', None)):
        if raw is None:
            shown = checkout_git('show', (base if label == 'base' else target)+':'+name)
            require(shown.returncode == 0, 'Committed source unavailable')
            raw = shown.stdout
        path = work/(label+'.mjs')
        with os.fdopen(os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o600), 'wb') as stream:
            stream.write(raw)
        files.append(str(path))
    require(Path(files[1]).read_bytes() != Path(files[2]).read_bytes(), 'Commits do not change this source')
    done = subprocess.run(['/usr/bin/git', 'merge-file', '-p', *files], capture_output=True, timeout=120, env=GIT_ENV)
    require(done.returncode == 0, 'Committed change does not merge cleanly into the installed source')
    return done.stdout

def publish(h, target, raw, metadata):
    """Atomic same-directory replacement that keeps the helper's owner and mode."""
    temp = target.with_name('.amo-forward-helper-'+os.urandom(12).hex())
    fd = os.open(temp, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o600)
    try:
        with os.fdopen(fd, 'wb') as stream:
            os.fchown(stream.fileno(), metadata[0], metadata[1]); os.fchmod(stream.fileno(), metadata[2])
            stream.write(raw); stream.flush(); os.fsync(stream.fileno())
        os.replace(temp, target)
    finally:
        if os.path.lexists(temp): temp.unlink()
    h['sync'](target.parent)

def apply(h, request, journal, keep, work=None):
    before, after = request.get('beforeSha256'), request.get('afterSha256')
    require(all(isinstance(value, str) and SHA.fullmatch(value) for value in (before, after))
        and before != after, 'Invalid helper pins')
    name = request.get('path', NAME)
    merge = 'baseCommit' in request or 'targetCommit' in request
    require(name in (OVERLAY_NAMES if merge else NAMES), 'Source is not a reviewed one-file update')
    target, source = h['ROOT']/name, SOURCE.parents[1]/name
    if merge:
        current = h['safe_read'](target)
        require(sha(current) == before, 'Installed helper differs from the reviewed baseline')
        candidate = merged_candidate(name, current, request.get('baseCommit'), request.get('targetCommit'), work)
        require(sha(candidate) == after, 'Merged source differs from the reviewed result')
        source = work/'candidate.mjs'
        with os.fdopen(os.open(source, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o600), 'wb') as stream:
            stream.write(candidate)
    else:
        candidate = h['safe_read'](source)
        require(sha(candidate) == after, 'Committed helper differs from the reviewed bytes')
        current = h['safe_read'](target)
        require(sha(current) == before, 'Installed helper differs from the reviewed baseline')
    metadata = owner_mode(target)
    require(metadata == owner_mode(h['ROOT']/PEER) and not metadata[2] & 0o022,
        'Helper metadata differs from the API source')
    services, gateway = h['states'](h['UNITS']), h['gateway_states']()
    require(all(row['ActiveState'] == 'active' for row in services.values()), 'Runtime services unavailable')
    gateway_pins = {'active': {unit: row['ActiveState'] for unit, row in gateway.items()},
        'unitFileStates': {unit: row['UnitFileState'] for unit, row in gateway.items()}}
    authority = h['states'](h['AUTHORITY'])
    syntax_check(node_binary(services[h['UNITS'][0]]['MainPID']), source)
    keep(current)
    receipt = {'format': 'proof-of-work-amo-forward-helper-update-receipt-v1', 'path': name,
        'startedAt': datetime.datetime.now(datetime.timezone.utc).isoformat(),
        'beforeSha256': before, 'afterSha256': after, 'servicesBefore': services,
        'complete': False, 'restoredPrevious': False}
    if merge:
        receipt.update(mergeBaseCommit=request['baseCommit'], mergeTargetCommit=request['targetCommit'])
    journal(receipt)
    drained = False
    try:
        drained = True
        h['drain_apps']()
        require(sha(h['safe_read'](target)) == before and owner_mode(target) == metadata
            and h['states'](h['AUTHORITY']) == authority, 'Unrelated state changed')
        receipt['published'] = True; journal(receipt)
        publish(h, target, candidate, metadata)
        require(sha(h['safe_read'](target)) == after and owner_mode(target) == metadata, 'Installed helper differs')
        h['restore_apps'](gateway_pins)
        receipt['servicesAfter'] = h['states'](h['UNITS'])
        require(all(row['ActiveState'] == 'active' for row in receipt['servicesAfter'].values()),
            'Runtime services not restored')
        receipt['complete'] = True; journal(receipt)
        return receipt
    except BaseException as error:
        receipt['errorClass'] = type(error).__name__
        try:
            if drained:
                h['drain_apps']()
                if receipt.get('published') and sha(h['safe_read'](target)) != before:
                    publish(h, target, current, metadata)
                require(sha(h['safe_read'](target)) == before and owner_mode(target) == metadata,
                    'Previous helper not restored')
                h['restore_apps'](gateway_pins)
                receipt['restoredPrevious'] = True
        except BaseException as recovery_error:
            receipt['recoveryIncomplete'] = True; receipt['recoveryErrorClass'] = type(recovery_error).__name__
        journal(receipt); raise

def create(h, request, journal):
    """Add one listed source the runtime lacks; nothing is overwritten or restarted."""
    after, name = request.get('afterSha256'), request.get('path')
    require(isinstance(after, str) and SHA.fullmatch(after), 'Invalid helper pins')
    require(name in NEW_NAMES and name not in NAMES + OVERLAY_NAMES, 'Source is not a reviewed new file')
    target, source, peer = h['ROOT']/name, SOURCE.parents[1]/name, h['ROOT']/PEER
    require(target.parent == peer.parent and target.parent.resolve(strict=True) == target.parent
        and not os.path.lexists(target), 'New source path is not free')
    candidate = h['safe_read'](source)
    require(sha(candidate) == after, 'Committed helper differs from the reviewed bytes')
    metadata = owner_mode(peer)
    require(not metadata[2] & 0o022, 'Helper metadata differs from the API source')
    services = h['states'](h['UNITS'])
    require(all(row['ActiveState'] == 'active' for row in services.values()), 'Runtime services unavailable')
    syntax_check(node_binary(services[h['UNITS'][0]]['MainPID']), source)
    receipt = {'format': 'proof-of-work-amo-forward-helper-update-receipt-v1', 'path': name, 'created': False,
        'startedAt': datetime.datetime.now(datetime.timezone.utc).isoformat(),
        'afterSha256': after, 'servicesBefore': services, 'complete': False, 'removedCreated': False}
    journal(receipt)
    temp = target.with_name('.amo-forward-helper-'+os.urandom(12).hex())
    try:
        fd = os.open(temp, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o600)
        with os.fdopen(fd, 'wb') as stream:
            os.fchown(stream.fileno(), metadata[0], metadata[1]); os.fchmod(stream.fileno(), metadata[2])
            stream.write(candidate); stream.flush(); os.fsync(stream.fileno())
        os.link(temp, target, follow_symlinks=False)
        receipt['created'] = True; journal(receipt)
        temp.unlink(); h['sync'](target.parent)
        require(sha(h['safe_read'](target)) == after and owner_mode(target) == metadata, 'Installed helper differs')
        receipt['servicesAfter'] = h['states'](h['UNITS'])
        require({unit: row['MainPID'] for unit, row in receipt['servicesAfter'].items()}
            == {unit: row['MainPID'] for unit, row in services.items()}, 'Runtime services changed')
        receipt['complete'] = True; journal(receipt)
        return receipt
    except BaseException as error:
        receipt['errorClass'] = type(error).__name__
        try:
            if receipt['created']:
                target.unlink(); h['sync'](target.parent); receipt['removedCreated'] = True
        except BaseException as recovery_error:
            receipt['recoveryIncomplete'] = True; receipt['recoveryErrorClass'] = type(recovery_error).__name__
        journal(receipt); raise
    finally:
        if os.path.lexists(temp): temp.unlink()

def load_helper(request):
    raw = (HERE/'scoped-node.py').read_bytes()
    require(sha(raw) == request.get('helperSha256') and
        sha(Path(__file__).read_bytes()) == request.get('controllerSha256'), 'Reviewed controller source changed')
    namespace = {'__name__': '_amo_forward_helper_update'}
    exec(compile(raw, 'scoped-node.py', 'exec'), namespace)
    return namespace

def private_outputs(path):
    require(path.is_absolute() and path.parent.resolve(strict=True) == path.parent and not os.path.lexists(path)
        and path.parent.stat().st_uid == 0 and stat.S_IMODE(path.parent.stat().st_mode) == 0o700,
        'Private new receipt path required')
    def write(target, raw):
        temp = path.parent/('.receipt-'+os.urandom(12).hex())
        fd = os.open(temp, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o600)
        with os.fdopen(fd, 'wb') as stream:
            stream.write(raw); stream.flush(); os.fsync(stream.fileno())
        os.replace(temp, target)
    previous = path.with_name(path.name+'.previous.mjs')
    require(not os.path.lexists(previous), 'Previous-bytes path already exists')
    return (lambda value: write(path, (json.dumps(value, sort_keys=True)+'\n').encode()),
        lambda raw: write(previous, raw))

def main():
    require(os.geteuid() == 0 and sys.flags.isolated and len(sys.argv) == 1,
        'Use root isolated Python with the reviewed request on stdin')
    os.umask(0o077)
    raw = sys.stdin.buffer.read(65537)
    require(len(raw) <= 65536, 'Oversized helper update request')
    request = json.loads(raw)
    require(isinstance(request, dict) and request.get('format') == FORMAT, 'Wrong helper update request')
    creating = 'create' in request
    if creating:
        require(request['create'] is True and set(request) == {'format', 'create', 'path', 'afterSha256',
            'helperSha256', 'controllerSha256', 'receiptPath'}, 'Wrong helper update request')
    else:
        require(set(request) - {'path', 'baseCommit', 'targetCommit'} == {'format', 'beforeSha256', 'afterSha256',
            'helperSha256', 'controllerSha256', 'receiptPath'}, 'Wrong helper update request')
    h = load_helper(request)
    journal, keep = private_outputs(Path(request['receiptPath']))
    if creating:
        lock = h['LOCK']; info = lock.lstat()
        require(lock.resolve(strict=True) == lock and stat.S_ISREG(info.st_mode)
            and (info.st_uid, info.st_gid, stat.S_IMODE(info.st_mode), info.st_nlink) == (0, 0, 0o600, 1),
            'Unsafe operations lock')
        fd = os.open(lock, os.O_RDONLY | os.O_NOFOLLOW)
        try:
            fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
            print(json.dumps(create(h, request, journal), sort_keys=True), flush=True)
        finally:
            os.close(fd)
        return
    lock = h['LOCK']; info = lock.lstat()
    require(lock.resolve(strict=True) == lock and stat.S_ISREG(info.st_mode)
        and (info.st_uid, info.st_gid, stat.S_IMODE(info.st_mode), info.st_nlink) == (0, 0, 0o600, 1),
        'Unsafe operations lock')
    fd = os.open(lock, os.O_RDONLY | os.O_NOFOLLOW)
    work = Path(tempfile.mkdtemp(prefix='.merge-', dir=Path(request['receiptPath']).parent))
    try:
        fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
        print(json.dumps(apply(h, request, journal, keep, work), sort_keys=True), flush=True)
    finally:
        shutil.rmtree(work, ignore_errors=True); os.close(fd)

if __name__ == '__main__': main()
