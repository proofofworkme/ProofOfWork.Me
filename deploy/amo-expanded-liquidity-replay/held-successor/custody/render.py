"""Render a held-custody source review. No installer, runtime grant or host I/O."""
import argparse
import difflib
import hashlib
import json
import re
import subprocess
import runpy
from pathlib import Path

HERE = Path(__file__).resolve().parent
RESOURCE = runpy.run_path(str(HERE.parent.parent / 'replay_policy.py'))
MAX_BLOCKS, LAST_HEIGHT, FRESH_GROUPS = (RESOURCE[k] for k in ('MAX_BLOCKS', 'LAST_HEIGHT', 'FRESH_GROUPS'))
OFFSETS = '|'.join(map(str, RESOURCE['FOUR_DIGIT_OFFSETS']))
PINS = json.loads((HERE / 'predecessors.json').read_bytes())
HISTORY_LOG = 'amo-offlock-verify-historical-stage-742-v2.log'
HISTORY_LOG_SHA = '02bb71ef956eacc0d6b96071d70ee64d6cbb25da0f860d377567bff7fceb8d60'
HISTORICAL_SHA = '57146ebcaeaaf503ff0bb739f70960e36512f648230143ac50272b48b8175f0c'
def digest(raw):
    return hashlib.sha256(raw).hexdigest()

def read_pinned(path, pin):
    raw = path.read_bytes()
    if digest(raw) != pin:
        raise ValueError('Source evidence digest differs: ' + path.name)
    return raw.decode('utf-8')

# Whole-file pins protect all surrounding historical, authority, physical and time guards.
# Current bounded offsets derive from the policy. Historical three-digit names keep their grammar.
RX = ('release-[0-9a-f]{12}-segment-[0-9]{3}', 'release-[0-9a-f]{12}-segment-(?:[0-9]{3}|'+OFFSETS+')')
D = r'\d{3}'
EDITS = {
    'spool-files.mjs': [
        (f'release-[a-f0-9]{{12}}-segment-{D}', f'release-[a-f0-9]{{12}}-segment-(?:{D}|{OFFSETS})'),
        (f'release-[0-9a-f]{{12}}-segment-{D}', f'release-[0-9a-f]{{12}}-segment-(?:{D}|{OFFSETS})')],
    'held-host.mjs': [
        ('const [{readMatchedReplayJournal},{readQualification},{stableJson}]',
         'const [{readMatchedReplayJournal},{readQualification},{stableJson},codec]'),
        ('import(stock+"storage.mjs")]', 'import(stock+"storage.mjs"),import(stock+"qualification-segments.mjs")]'),
        ('return {root,guard,stableJson,', '''return {root,guard,stableJson,
    decodeHeld:bytes=>codec.isSegmentedQualification(bytes)?codec.decodeSegmentedQualification(bytes):JSON.parse(bytes),
    isSegmentedRows:codec.isSegmentedRows,''')],
    'amo-held-exact-native-wire.py':[('height<=978125','height<=978253')],
    'segment_worker.py':[('<= 978125','<= 978253'), RX],
    'producer-core.mjs':[('<=978125','<=978253')],
    'amo-normalize-held-spool-evidence.mjs':[
        ('length<=896','length<=1024'),
        ('frames:structuredClone(receipt.blocks.slice(742))',
         '''frames:Array.from({length:receipt.blocks.length-742},(_,i)=>{
    const row=receipt.blocks[i+742];
    return Object.fromEntries(["height","hash","previousBlockHash","currentMainRowSha256","oldNativeSha256","newNativeSha256","newNativeBytes"].map(k=>[k,row[k]]));
  })''')],
    'amo-read-held-qualifier-terminal.mjs':[('count<=896','count<=1024')],
    'amo-held-spool-session.mjs':[
        ('last=978125','last=978253'),
        ('readTrustedTerminal,getVerifiedRows,checkDeadline','readTrustedTerminal,getVerifiedRows,decodeHeld,checkDeadline'),
        ('const receipt=parseDetached(bytes);','const receipt=parseDetached(bytes,decodeHeld);'),
        ('function parseDetached(bytes){\n const p=JSON.parse(bytes);','function parseDetached(bytes,decodeHeld){\n const p=decodeHeld(bytes);')],
    'held-authority.mjs':[
        ('q=JSON.parse(bytes)','q=host.decodeHeld(bytes)'),
        ('readExactGuard:host.guard','decodeHeld:host.decodeHeld,readExactGuard:host.guard'),
        ('need(row===b,','need(host.isSegmentedRows(q.blocks)?equal(row,b):row===b,')],
    'amo-prove-stationary-index.mjs':[('<=978125','<=978253')],
    'amo-held-spool-host-guard.mjs':[('<= 978125','<= 978253')],
    'close-held-custody.mjs':[
        ('<=978125','<=978253'),('q=JSON.parse(bytes)','q=host.decodeHeld(bytes)'),
        ('invocationId:p.qualifierInvocationId,sourceCommit:commit,','invocationId:p.qualifierInvocationId,sourceCommit:commit,decodeHeld:host.decodeHeld,'),
        ('rows:q.blocks.slice(offset,offset+16)','rows:q.blocks.slice(offset,offset+16).map(({height,hash})=>({height,hash}))')],
    'amo-held-stage-journal.py':[('<=978125','<=978253')],
    'amo-held-custody-reopen.py':[('frames<=896','frames<=1024')],
    'dry_spool.py':[("folder=self.io.N/'private-held-writer-tools-v1'","folder=Path('/var/lib/proofofwork/amo-standby/native-replay-eb1c7b45-20261129/private-held-writer-tools-v1')"),('len(rows)<=896','len(rows)<=1024'),('total<=48*G','total<='+str(RESOURCE['POLICY']['maxNativeBytes'])),RX],
    'review_spool.py':[('LAST_SUPPORTED = 978125','LAST_SUPPORTED = 978253')],
    'amo-held-supervisor-stage-v3.py':[('blocks<=896','blocks<=1024')],
    'precheck.py':[
        ("and count == spool['forecastSegmentCount'] and 1 <= count <= 10",
         "and type(dry['frames']) is int and 797 <= dry['frames'] <= 1024\n         and count == spool['forecastSegmentCount'] and 1 <= count <= 18")],
    'amo-held-rehearsal-capacity-guard.py':[("r['frames']<=896","r['frames']<=1024")],
}

# Materialize the original physical verifier with only bounded reader/geometry and
# measured supplemental-allocation operations. Never replace its native/PG checks.
EXTRA = {
    'capacity_model.py':[('wire_total<=48*G','wire_total<='+str(RESOURCE['POLICY']['maxNativeBytes'])),(r'release-[a-f0-9]{12}-segment-\d{3}',r'release-[a-f0-9]{12}-segment-(?:\d{3}|'+OFFSETS+')')],
    'dry_readback.py':[('self.wire_bytes <= 48*self.model.G','self.wire_bytes <= '+str(RESOURCE['POLICY']['maxNativeBytes'])),('256*model.M + 4*model.G','384*model.M + 4*model.G'),('128 MiB held file','192 MiB expanded held envelope')],
    'physical_scope.py':[
        ('wire_total<=48*model.G','wire_total<='+str(RESOURCE['POLICY']['maxNativeBytes'])),
        ('2*len(qualification_bytes)',"2*max(len(qualification_bytes),getattr(q['blocks'],'logical_bytes',0))"),
        ('frame.ANCHOR + 896','frame.ANCHOR + 1024'),('bounded 876..896-frame','bounded 876..1024-frame'),
        ('q,manifest=map(protected_io.document,(qualification_bytes,custody_bytes))',
         """q=decode_current_held(qualification_bytes,pins['qualificationSha256'],protected_io.document,deadline)
    manifest=protected_io.document(custody_bytes)"""),
        ("enumerate([q['anchor'],*q['blocks']])","enumerate(itertools.chain((q['anchor'],),q['blocks']))")],
    'frame_link.py':[('sum(wire) <= 48 * 1024**3',"sum(wire) <= "+str(RESOURCE['POLICY']['maxNativeBytes'])+" and sum(b['oldNativeBytes'] for b in held['blocks']) < "+str(RESOURCE['POLICY']['maxNativeBytes']))],
    'incremental_capacity.py':[
        ('MAX = 896','MAX = 1024'),
        ("    hist, digests, wires = fixed_prefix(q, manifest, replays, jobs)"+chr(10)+"    fence()"+chr(10)+
         "    records, closing = measured_chain(q, spans, replays.pins[BASE], hist, fence)",
         chr(10).join(("    with frame.with_verified_q5_source(deadline,p['qualificationSha256']):",
                       "        hist, digests, wires = fixed_prefix(q, manifest, replays, jobs)",
                       "        fence()","        records, closing = measured_chain(q, spans, replays.pins[BASE], hist, fence)"))),
        ('measured = wal_suffix.verify_segment(', '''reader=select_native_reader('wal_suffix',part.wal,wal_suffix,read_protected=evidence_paths._protected)
    measured = reader.verify_segment('''),
        ('hot = hot_suffix.verify_pair(', '''reader=select_native_reader('hot_suffix',hot_authority,hot_suffix,read_protected=evidence_paths._protected)
    hot = reader.verify_pair('''),('end <= MAX,','end <= MAX and end-start <= 21,'),
        ('q, manifest = io.document(raw), io.document(mraw)',
         "q, manifest = physical_scope.decode_current_held(raw,p['qualificationSha256'],io.document,deadline), io.document(mraw)"),
        ("measure_window(replay, q['blocks'][start:end],","measure_window(replay, list(q['blocks'][start:end]),")],
    'wal_suffix.py':[('START, LAST = 978104, 978125','START, LAST = 978104, 978253'),('1<=len(rows)<=LAST-START','1<=len(rows)<=21')],
    'hot_suffix.py':[('977229 + 896','977229 + 1024')],
    'suffix_provenance.py':[
        ("end<=len(held['blocks'])<=896","end<=len(held['blocks'])<=1024"),
        ("canon(result.pop('blocks'))==canon(held['blocks'][start:end])","all(canon(a)==canon(b) for a,b in zip(result.pop('blocks'),held['blocks'][start:end],strict=True))")],
}
EDITS.update(EXTRA)
EDITS = {name: [(old, new.replace('978253', str(LAST_HEIGHT)).replace('1024', str(MAX_BLOCKS)).replace('count <= 18', 'count <= '+str(FRESH_GROUPS))) for old, new in edits] for name, edits in EDITS.items()}
def physical_source(codec_sha,release):
    node='/opt/node-v24.18.0-linux-x64/bin/node'
    codec='/opt/proofofwork-api-stage-'+release+'/deploy/amo-expanded-liquidity-replay/qualification-segments.mjs'
    return '\n'.join([(HERE/'held_wire.py').read_text().replace("runpy.run_path(str(Path(__file__).resolve().parents[2] / 'replay_policy.py'))['MAX_BLOCKS']",str(MAX_BLOCKS)),'import itertools',
        'def decode_current_held(raw,pin,fallback,deadline):',
        f'    return read_held(raw,pin,fallback,node={node!r},codec={codec!r},codec_sha256={codec_sha!r},policy_source_sha256={digest((HERE.parent.parent/'resource-policy.mjs').read_bytes())!r},policy_bytes_sha256={digest((HERE.parent.parent/'limits.json').read_bytes())!r},deadline=deadline)',''])

def once(text, old, new, name):
    if text.count(old) != 1:
        raise ValueError('Expected exactly one reviewed position: ' + name)
    return text.replace(old,new)

OLD_RELEASE='eb1c7b45063c-20261129T002239Z'
OLD_COMMIT='eb1c7b45063c190b37bed1fe72f9768ad034f281'
OLD_MANIFEST='4425fc647e6dd46804262d23d16f8fbd188a7eed4fd9d49768279cd38f7f5cd0'
OLD_TREE='d77abaad8dd7558b6a66c9b8151859c1fe4dc16e'
STOCK_FILES=('preflight.mjs','publish.mjs','storage.mjs','qualification-segments.mjs','resource-policy.mjs','limits.json')
def verify_profile(source,release,codec_path,stock_pins):
    expected={'sourceCommit','sourceTree','baselineCommit','sourceManifestSha256','candidateSourceSha256',
              'baselineSourceSha256','dependencySha256'}
    if type(source) is not dict or set(source)!=expected or any(type(v) is not str or not
            re.fullmatch('[0-9a-f]+' ,v) or len(v)!=(40 if k in ('sourceCommit','sourceTree','baselineCommit') else 64)
            for k,v in source.items()):
        raise ValueError('Expected complete distinct authenticated candidate source')
    if (source['sourceCommit'] in (OLD_COMMIT,source['baselineCommit']) or source['sourceTree']==OLD_TREE or
        source['sourceManifestSha256']==OLD_MANIFEST or source['candidateSourceSha256']==source['baselineSourceSha256']
        or not isinstance(release,str) or not re.fullmatch(source['sourceCommit'][:12]+r'-[0-9]{8}T[0-9]{6}Z',release)):
        raise ValueError('Stage and distinct candidate identity differ')
    if Path(codec_path).resolve() != HERE.parent.parent/'qualification-segments.mjs':
        raise ValueError('Codec must belong to the candidate checkout')
    if type(stock_pins) is not dict or set(stock_pins)!=set(STOCK_FILES):
        raise ValueError('Expected complete candidate stock role digests')
    for name in STOCK_FILES:
        read_pinned(Path(codec_path).parent/name,stock_pins[name])

# Original measured jobs carry this exact stock binding. Reuse only across a
# verified source-envelope transition with identical engine/dependency inputs.
# A changed processing engine requires separately authenticated measurements.
MEASURED_SOURCE={'sourceManifestSha256': '4425fc647e6dd46804262d23d16f8fbd188a7eed4fd9d49768279cd38f7f5cd0', 'sourceCommit': 'eb1c7b45063c190b37bed1fe72f9768ad034f281', 'sourceTree': 'd77abaad8dd7558b6a66c9b8151859c1fe4dc16e', 'baselineCommit': '2084747c3f8c2a9928b0698254641b312edf1d1d', 'baselineSourceSha256': '3379947c16f4ac2c15dd5862405707c08776e3e30dfa28ee030fcbe1fe0762f7', 'candidateSourceSha256': 'd29c882d6a0f5b28398914af14859005a9c8aad3aa5c5e107ee0225e0f82366a', 'dependencySha256': 'a4b22afd1d1b8c8e42f3712fa8de4e47a36305c3d7f16997bbc81718f98a0c33'}
ENGINE_KEYS=('baselineCommit','baselineSourceSha256','candidateSourceSha256','dependencySha256')
def native_entry_sha(evidence,source,release,normalizer_sha):
    profile=dict(releaseId=release,sourceBinding=source,custodyNormalizerSha256=normalizer_sha)
    program=('import {renderOperations} from "../producer-writer/render.mjs";'
             'import {createHash} from "node:crypto";'
             'const b=renderOperations(process.argv[1],JSON.parse(process.argv[2]))["amo-held-native-qualifier-entry-v2.mjs"];'
             'if(!b.includes("verify-q5-source-only")) throw Error("Missing source-only native checker");'
             'process.stdout.write(createHash("sha256").update(b).digest("hex"));')
    out=subprocess.run(['/usr/bin/node','--input-type=module','-e',program,str(evidence.resolve()),json.dumps(profile)],
        cwd=HERE,stdin=subprocess.DEVNULL,stdout=subprocess.PIPE,env={'PATH':'/usr/bin:/bin','LC_ALL':'C'},timeout=20,check=True)
    if not re.fullmatch(b'[0-9a-f]{64}',out.stdout): raise ValueError('Expected source-only qualifier pin')
    return out.stdout.decode()

def historical_bridge(source, release, entry_pin=None):
    header='_MEASURED='+repr(MEASURED_SOURCE)+chr(10)+'_CURRENT='+repr(source)+chr(10)
    if entry_pin is None:
        # The shared fixed-capacity module owns the short-lived native evidence context.
        return header+chr(10).join((
            'def same_measured_source(old,current):',
            '    if old!=_MEASURED or current!=_CURRENT: return False',
            '    import stock',
            '    return stock.frame.same_measured_source(old,current)',''))
    entry=('/var/lib/proofofwork/amo-standby/native-replay-'+source['sourceCommit'][:8]+'-'+release[13:21]+
           '/private-held-qualification-tools-v1/amo-held-native-qualifier-entry-v2.mjs')
    return header+'_Q5_ENTRY='+repr(entry)+chr(10)+'_Q5_ENTRY_PIN='+repr(entry_pin)+chr(10)+(HERE/'native_dependency.py').read_text()+chr(10)
def current_bind(text,name,source,release,entry_pin=None):
    if name.endswith('/suffix_provenance.py'):
        old="all(canon(envelope[k])==canon(r[k]) for k in ('sourceBinding','databaseIdentity','declaration','anchor'))"
        new="(canon(envelope['sourceBinding'])==canon(r['sourceBinding']) or same_measured_source(r['sourceBinding'],envelope['sourceBinding'])) and all(canon(envelope[k])==canon(r[k]) for k in ('databaseIdentity','declaration','anchor'))"
        return historical_bridge(source,release)+once(text,old,new,name)
    date=release[13:21]
    current=source['sourceCommit'][:8]
    # Original 736b archive, Q5 journal/bytes, and 91 independently precomputed files keep their identities.
    for old,new in (
        ('amo-expanded-eb1c7b45-20261129T002239Z-scoped','amo-expanded-'+release+'-scoped'),
        ('/data/amo-private-wal-suffix-eb1c7b45-','/data/amo-private-wal-suffix-'+current+'-'),
        ('/data/amo-private-hot-suffix-eb1c7b45-','/data/amo-private-hot-suffix-'+current+'-'),
        ('proofofwork-amo-private-hot-suffix-eb1c7b45-','proofofwork-amo-private-hot-suffix-'+current+'-'),
        (OLD_RELEASE,release),(OLD_COMMIT,source['sourceCommit']),(OLD_TREE,source['sourceTree']),
        (OLD_MANIFEST,source['sourceManifestSha256']),
        ('native-replay-eb1c7b45-20261129','native-replay-'+current+'-'+date),
        ('held-qualifier-eb1c7b45.service','held-qualifier-'+current+'.service'),
        ('held-rehearsal-eb1c7b45.service','held-rehearsal-'+current+'.service'),
        ('+offset+"-20261129"', '+offset+"-'+date+'"'), ('+n+"-20261129"', '+n+"-'+date+'"'),
        ('{offset}-20261129','{offset}-'+date),('{offset:03d}-20261129','{offset:03d}-'+date)
    ):
        text=text.replace(old,new)
    if name.endswith('/hot_suffix.py'):
        text=once(text,'START, BASE, LAST =', 'SOURCE='+repr(source['sourceManifestSha256'])+chr(10)+'START, BASE, LAST =',name)
    if name.endswith('/capacity_inputs.py'):
        # Replays indexes immutable eb1 receipts; held inputs and outputs use current N/B.
        lo=text.index('class Replays:');hi=text.index('class NativeJournals:',lo)
        block=text[lo:hi].replace('N / ', 'HISTORICAL_NATIVE / ')
        if block==text[lo:hi] or block.count('HISTORICAL_NATIVE / ')!=2:
            raise ValueError('Unexpected historic replay locations')
        text=text[:lo]+"HISTORICAL_NATIVE=Path('/var/lib/proofofwork/amo-standby/native-replay-eb1c7b45-20261129')"+chr(10)+block+text[hi:]
    if name.endswith('/frame_link.py'):
        prior="all(eq(receipt[k], held[k]) for k in\n         ('anchor','declaration','sourceBinding','databaseIdentity'))"
        fresh="same_measured_source(receipt['sourceBinding'],held['sourceBinding']) and all(eq(receipt[k], held[k]) for k in ('anchor','declaration','databaseIdentity'))"
        text=historical_bridge(source,release,entry_pin)+once(text,prior,fresh,name)
        text=once(text,"receipt['sourceManifestSha256'] == MANIFEST", "receipt['sourceManifestSha256'] == _MEASURED['sourceManifestSha256']",name)
    if name.endswith('amo-normalize-held-spool-evidence.mjs'):
        text=once(text,'receipt.sourceBinding?.sourceCommit===commit',
                  'equal(receipt.sourceBinding,'+json.dumps(source,sort_keys=True,separators=(',',':'))+
                  ')&&receipt.sourceBinding?.sourceCommit===commit',name)
    return text

def render(evidence_root, codec_path, codec_sha256, *, source, release, stock_pins):
    """Return relative paths -> (old text, revised text); consume reviewed bytes, never install them."""
    if Path(codec_path).name != 'qualification-segments.mjs' or not re.fullmatch('[0-9a-f]{64}',codec_sha256):
        raise ValueError('Expected exact candidate qualification codec')
    verify_profile(source,release,codec_path,stock_pins)
    if stock_pins['qualification-segments.mjs']!=codec_sha256:
        raise ValueError('Codec differs from reviewed stock inventory')
    read_pinned(Path(codec_path),codec_sha256)
    evidence_root = Path(evidence_root)
    receipt = json.loads(read_pinned(evidence_root/HISTORY_LOG,HISTORY_LOG_SHA).splitlines()[-1])
    if receipt != dict(verifiedFrames=742,allocatedBytes=4691828736,wireBytes=37084208278,
                       historicalInventorySha256=HISTORICAL_SHA,publicationAuthority=False):
        raise ValueError('Historical receipt scope changed')
    result, changes = {}, {}
    for name, pin in PINS.items():
        old = read_pinned(evidence_root/name, pin)
        new = old
        leaf = Path(name).name
        for a,b in EDITS.get(leaf, ()):
            new = once(new,a,b,name)
        if leaf in ('stage-main-v3.mjs','amo-held-custody-close-entry-v2.mjs'):
            new = once(new,'const stockPins={','const stockPins={\n'+''.join('  '+json.dumps(k)+':'+json.dumps(stock_pins[k])+',\n' for k in ('qualification-segments.mjs','resource-policy.mjs','limits.json')),name)
        entry_pin=None
        if leaf=='frame_link.py':
            entry_pin=native_entry_sha(evidence_root,source,release,changes[PINS['amo-normalize-held-spool-evidence.mjs']])
        new=current_bind(new,name,source,release,entry_pin)
        if leaf in ('stage-main-v3.mjs','amo-held-custody-close-entry-v2.mjs'):
            for mod in ('preflight.mjs','publish.mjs','storage.mjs'):
                new, matches=re.subn(r'(\"'+re.escape(mod)+r'"\s*:\s*")[0-9a-f]{64}(\")',lambda m:m[1]+stock_pins[mod]+m[2],new)
                if matches!=1: raise ValueError('Expected original stock member '+mod)
        if leaf == 'precheck.py':
            # Preserve every historical control charge and add the full bounded
            # original-pointer proof independently, on its actual control device.
            new=once(new,'controls = 128*M + M + 4*256*1024 + controls_inodes*65536 + 2*65536',
                'controls = 128*M + M + 4*256*1024 + controls_inodes*65536 + 2*65536 + 458752',name)
        if leaf == 'incremental_capacity.py':
            new=once(new,'import hot_suffix', (HERE/'historical_measurement.py').read_text()+chr(10)+'import evidence_paths'+chr(10)+'import hot_suffix',name)
        if leaf == 'physical_scope.py':
            new = once(new,'import peer_scope',physical_source(codec_sha256,release)+'\nimport peer_scope',name)
        for before, after in changes.items():
            if before in new:
                new = once(new,before,after,name)
        if new == old:
            raise ValueError('Unchanged dependent binding: ' + name)
        changes[pin] = digest(new.encode())
        result[name] = (old,new)
    return result

if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('evidence_root',type=Path)
    cli.add_argument('codec_path',type=Path)
    cli.add_argument('codec_sha256')
    cli.add_argument('review',type=Path,help='reviewed JSON containing source, release and stock_pins')
    cli.add_argument('review_sha256',help='independent SHA-256 of the review bytes')
    args=cli.parse_args()
    profile=json.loads(read_pinned(args.review,args.review_sha256))
    for name,(a,b) in render(args.evidence_root,args.codec_path,args.codec_sha256,**profile).items():
        print(''.join(difflib.unified_diff(a.splitlines(True),b.splitlines(True),'a/'+name,'b/'+name,n=2)),end='')
