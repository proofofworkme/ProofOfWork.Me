#!/usr/bin/python3 -I
"""Refresh the accepted node source-overlay list from retained rollout receipts.

The read-only verifier never learns a baseline, and neither does this tool:
every new or changed pin must equal the `after` hash that a completed rollout
receipt recorded for that exact file, and the bytes on disk must equal it too.

    plan RECEIPT... [--copy-folder NAME]   read-only; prints a request to review
    apply                                   reads the reviewed request on stdin

`apply` re-derives everything, copies receipts that live outside release
custody into one new folder there, rehearses the installed verifier against
the candidate list and swaps it in only when that passes. The previous list is
kept beside it. No runtime source, service or Git state is touched.
"""
import datetime
import hashlib
import json
import os
from pathlib import Path
import re
import stat
import sys

ROOT = Path('/opt/proofofwork-api')
MANIFEST = Path('/etc/proofofwork-retention/node-source-overlays.json')
EVIDENCE = Path('/data/proofofwork-release-backups')
VERIFIER = Path('/usr/local/sbin/proofofwork-node-overlay-source-health')
VERIFIER_SHA256 = 'e93bdaebcdf8af0a13c04e00bc5ca5cefadf3662ae08ecf6e55888008ebba4ea'
OWNER_UID = 0
REQUEST = 'pow-node-overlay-refresh-request-v1'
SHA = re.compile(r'[0-9a-f]{64}\Z')
FOLDER = re.compile(r'[a-z0-9][a-z0-9-]{7,80}\Z')
NAME = re.compile(r'[A-Za-z0-9][A-Za-z0-9._-]{0,120}\.json\Z')


def require(condition, message):
    if not condition:
        raise ValueError(message)


def sha(raw):
    return hashlib.sha256(raw).hexdigest()


def load_verifier():
    """Execute the installed verifier's exact reviewed bytes without running it."""
    raw = VERIFIER.read_bytes()
    info = VERIFIER.lstat()
    require(stat.S_ISREG(info.st_mode) and info.st_uid == OWNER_UID and not info.st_mode & 0o7022 and
            sha(raw) == VERIFIER_SHA256, 'Installed verifier differs')
    namespace = {'__name__': 'accepted_overlay_verifier', '__file__': str(VERIFIER)}
    exec(compile(raw, str(VERIFIER), 'exec'), namespace)
    return namespace


def receipt_pins(doc):
    """The files one completed rollout receipt accepted, as {path: after-hash}."""
    require(isinstance(doc, dict), 'Receipt is not an object')
    if doc.get('format') == 'proof-of-work-amo-forward-helper-update-receipt-v1':
        # A receipt for a newly created source records what it created instead of what it restored.
        settled = (doc.get('created') is True and doc.get('removedCreated') is False
                   if 'created' in doc else doc.get('restoredPrevious') is False)
        require(doc.get('complete') is True and settled and
                not doc.get('recoveryIncomplete'), 'Single-file update did not complete')
        pins = {doc.get('path'): doc.get('afterSha256')}
    else:
        require(doc.get('installed') is True and doc.get('rolledBack') is False and
                isinstance(doc.get('sources'), list) and doc['sources'], 'Overlay receipt did not complete')
        pins = {}
        for row in doc['sources']:
            require(isinstance(row, dict) and row.get('path') not in pins, 'Malformed overlay receipt source')
            pins[row.get('path')] = row.get('after')
    require(all(isinstance(k, str) and isinstance(v, str) and SHA.match(v) for k, v in pins.items()),
            'Malformed receipt pin')
    return pins


def current_state(V):
    """Accepted list, base tree and every file that differs from both."""
    raw = V['read_regular'](MANIFEST, OWNER_UID)
    listed = json.loads(raw, object_pairs_hook=V['unique_object'])
    rows = V['validate_manifest'](listed)
    owner = ROOT.stat().st_uid
    require(V['git'](ROOT, 'rev-parse', 'HEAD').decode().strip() == listed['baselineHead'], 'Runtime base differs')
    tree = {}
    for record in V['git'](ROOT, 'ls-tree', '-rz', '--full-tree', 'HEAD').split(b'\0'):
        if record:
            metadata, name = record.split(b'\t', 1)
            mode, kind, oid = metadata.decode().split()
            tree[V['relative'](name.decode())] = (mode, oid)
    others = V['git'](ROOT, 'ls-files', '--others', '--exclude-standard', '-z')
    untracked = {V['relative'](n.decode()) for n in others.split(b'\0') if n}
    drift = {}
    for name in sorted(set(tree) | set(rows) | untracked):
        path = ROOT / name
        require(os.path.lexists(path), 'Accepted or base source is missing: ' + name)
        data = V['read_regular'](path, owner)
        mode = '100755' if path.stat().st_mode & 0o111 else '100644'
        if name in rows:
            same = (sha(data), mode) == (rows[name]['sha256'], rows[name]['gitMode'])
        elif name in tree:
            oid = hashlib.sha1(b'blob ' + str(len(data)).encode() + b'\0' + data).hexdigest()
            same = (mode, oid) == tree[name]
        else:
            same = False
        if not same:
            drift[name] = (sha(data), mode)
    return raw, listed, rows, drift


def evidence_for(path, copy_folder):
    """Evidence references for one receipt, and the copy it needs if any."""
    path = Path(path)
    require(path.is_absolute() and path.resolve(strict=True) == path, 'Noncanonical receipt path')
    if EVIDENCE in path.parents:
        files = [path] + [p for p in [path.with_name('manifest.json')] if p != path and p.exists()]
        return files, None
    require(copy_folder is not None, 'Receipt outside release custody needs --copy-folder: ' + str(path))
    require(NAME.match(path.name), 'Unsupported receipt name')
    return [EVIDENCE / copy_folder / path.name], path


def build_request(V, receipts, copy_folder):
    require(copy_folder is None or FOLDER.match(copy_folder), 'Invalid copy folder name')
    raw, listed, rows, drift = current_state(V)
    winning, copies, pinned = {}, [], {}
    for receipt in receipts:
        data = V['read_regular'](Path(receipt), OWNER_UID)
        files, source = evidence_for(receipt, copy_folder)
        if source is None:
            refs = [{'path': str(p), 'sha256': sha(V['read_regular'](p, OWNER_UID))} for p in files]
        else:
            require(all(c['name'] != source.name for c in copies), 'Duplicate copied receipt name')
            copies.append({'source': str(source), 'sha256': sha(data), 'name': source.name})
            refs = [{'path': str(files[0]), 'sha256': sha(data)}]
        for name, after in receipt_pins(json.loads(data, object_pairs_hook=V['unique_object'])).items():
            pinned[name] = after
            winning[name] = refs
    changes = []
    for name, (digest, mode) in drift.items():
        require(pinned.get(name) == digest, 'No completed receipt accepts the bytes on disk: ' + name)
        require(name not in rows or rows[name]['gitMode'] == mode, 'Accepted mode changed: ' + name)
        changes.append({'path': name, 'sha256': digest, 'gitMode': mode, 'evidence': winning[name]})
    used = {e['path'] for c in changes for e in c['evidence']}
    copies = [c for c in copies if str(EVIDENCE / (copy_folder or '') / c['name']) in used]
    return {'format': REQUEST, 'currentListSha256': sha(raw), 'baselineHead': listed['baselineHead'],
            'verifierSha256': VERIFIER_SHA256, 'copyFolder': copy_folder if copies else None,
            'copies': copies, 'changes': changes}


def durable(path, data, mode):
    fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, mode)
    with os.fdopen(fd, 'wb') as stream:
        stream.write(data); stream.flush(); os.fsync(stream.fileno())
    os.chmod(path, mode)


def sync(directory):
    fd = os.open(directory, os.O_RDONLY | os.O_DIRECTORY)
    try:
        os.fsync(fd)
    finally:
        os.close(fd)


def apply(V, request, stamp):
    require(isinstance(request, dict) and set(request) == {'format', 'currentListSha256', 'baselineHead',
            'verifierSha256', 'copyFolder', 'copies', 'changes'} and request['format'] == REQUEST and
            request['verifierSha256'] == VERIFIER_SHA256, 'Wrong refresh request')
    raw, listed, rows, drift = current_state(V)
    require(sha(raw) == request['currentListSha256'] and listed['baselineHead'] == request['baselineHead'],
            'Accepted list changed since review')
    changes = request['changes']
    require(isinstance(changes, list) and changes and
            all(isinstance(c, dict) and set(c) == {'path', 'sha256', 'gitMode', 'evidence'} for c in changes),
            'Malformed refresh changes')
    require({c['path']: (c['sha256'], c['gitMode']) for c in changes} == drift and len(changes) == len(drift),
            'Reviewed changes differ from the runtime')
    folder, created = request['copyFolder'], []
    copies = request['copies']
    require(isinstance(copies, list) and (bool(copies) == (folder is not None)) and
            (folder is None or FOLDER.match(folder)), 'Malformed evidence copies')
    candidate = MANIFEST.with_name('.node-source-overlays.candidate-' + stamp)
    kept = MANIFEST.with_name('node-source-overlays.before-' + stamp + '.json')
    target = EVIDENCE / folder if folder else None
    made_folder = False
    try:
        if target is not None:
            require(not os.path.lexists(target), 'Evidence copy folder already exists')
            target.mkdir(mode=0o700); made_folder = True
            for copy in copies:
                require(isinstance(copy, dict) and set(copy) == {'source', 'sha256', 'name'} and
                        NAME.match(copy['name']), 'Malformed evidence copy')
                data = V['read_regular'](Path(copy['source']), OWNER_UID)
                require(sha(data) == copy['sha256'], 'Receipt changed since review')
                durable(target / copy['name'], data, 0o600); created.append(target / copy['name'])
            sync(target)
        accepted = dict(rows)
        for change in changes:
            V['relative'](change['path'])
            for e in change['evidence']:
                path = Path(e['path'])
                require(EVIDENCE in path.parents and
                        sha(V['read_regular'](path, OWNER_UID)) == e['sha256'], 'Acceptance evidence differs')
            # A cited receipt itself must accept this exact file hash.
            proof = [json.loads(V['read_regular'](Path(e['path']), OWNER_UID), object_pairs_hook=V['unique_object'])
                     for e in change['evidence'] if Path(e['path']).name != 'manifest.json']
            require(any(receipt_pins(doc).get(change['path']) == change['sha256'] for doc in proof),
                    'Cited receipt does not accept: ' + change['path'])
            previous = rows.get(change['path'], {}).get('evidence', [])
            evidence = previous + [e for e in change['evidence'] if e not in previous]
            accepted[change['path']] = {'path': change['path'], 'sha256': change['sha256'],
                                        'gitMode': change['gitMode'], 'evidence': evidence}
        order = [r['path'] for r in listed['overlays']]
        order += sorted(set(accepted) - set(order))
        value = dict(listed, overlays=[accepted[name] for name in order])
        data = (json.dumps(value, indent=2, sort_keys=True) + '\n').encode()
        mode = stat.S_IMODE(MANIFEST.stat().st_mode)
        durable(candidate, data, mode)
        result = V['verify'](ROOT, candidate, EVIDENCE, OWNER_UID)
        require(result.get('ok') is True and result.get('overlayCount') == len(order), 'Candidate rehearsal failed')
        require(V['read_regular'](MANIFEST, OWNER_UID) == raw, 'Accepted list changed during refresh')
        durable(kept, raw, mode)
        os.replace(candidate, MANIFEST); sync(MANIFEST.parent)
    except BaseException:
        for path in [candidate, *created]:
            if os.path.lexists(path):
                os.unlink(path)
        if made_folder:
            os.rmdir(target)
        raise
    final = V['verify'](ROOT, MANIFEST, EVIDENCE, OWNER_UID)
    return {'ok': final.get('ok') is True, 'installed': str(MANIFEST), 'previousKeptAt': str(kept),
            'previousSha256': sha(raw), 'newSha256': sha(data), 'overlayCountBefore': len(rows),
            'overlayCountAfter': len(order), 'changedPaths': [c['path'] for c in changes],
            'evidenceCopiedTo': str(target) if target else None, 'verification': final}


def main(argv):
    try:
        require(os.geteuid() == OWNER_UID and sys.flags.isolated, 'Isolated root required')
        V = load_verifier()
        if argv[:1] == ['plan'] and len(argv) > 1:
            args, folder = argv[1:], None
            if '--copy-folder' in args:
                at = args.index('--copy-folder'); folder = args[at + 1]; del args[at:at + 2]
            print(json.dumps(build_request(V, args, folder), indent=1))
        elif argv == ['apply']:
            request = json.loads(sys.stdin.buffer.read(4 * 1024**2), object_pairs_hook=V['unique_object'])
            stamp = datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%dT%H%M%SZ')
            result = apply(V, request, stamp)
            print(json.dumps(result))
            return 0 if result['ok'] else 1
        else:
            raise ValueError('usage: plan RECEIPT... [--copy-folder NAME] | apply')
        return 0
    except Exception as error:
        print(json.dumps({'ok': False, 'errorClass': type(error).__name__, 'error': str(error)}))
        return 2


if __name__ == '__main__':
    raise SystemExit(main(sys.argv[1:]))
