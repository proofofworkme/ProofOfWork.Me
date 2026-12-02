"""Pure local renderer for archived operational code. No host access, install, or service control."""
from hashlib import sha256
import json
from pathlib import Path
import re
import subprocess
import runpy

HERE=Path(__file__).resolve().parent
RESOURCE=runpy.run_path(str(HERE.parent.parent/'replay_policy.py'))
MAX_BLOCKS,LAST_HEIGHT=(RESOURCE[k] for k in ('MAX_BLOCKS','LAST_HEIGHT'))
MAX_PROOF_BYTES=runpy.run_path(str(HERE/'pointer_readback.py'))['MAX_PROOF_BYTES']
def current_geometry(text):
    return text.replace('978253',str(LAST_HEIGHT)).replace('-1024','-'+str(MAX_BLOCKS)).replace('_1024','_'+str(MAX_BLOCKS)).replace('<=1024','<='+str(MAX_BLOCKS))
PINS={
 "readback":("amo-held-postwriter-readback.mjs","99218d834fd39dc0277068ee343c1d948d6fd975fdefb657a86806e75a202b3e"),
 "entry":("amo-held-postwriter-entry-v2.mjs","91172a0447fae11d452826fea3978428b7e24b5080fe34a660fcc37e3eb970f3"),
 "supervisor":("amo-held-postwriter-supervisor-v2.py","287e26e8edd4bd408c77a7b712193b49d5a335cf0a89573676c5159c224dc225"),
 "gate":("amo-held-runtime-effects-partner/restoration_proof_v3.py","4aca60d9905e699cda4e0f3cec5640ef2f9c32fc898119852cbaf8cb8a93b30e"),
 "drain":("amo-held-runtime-effects-partner/drain_restore_v3.py","4dd334bf17e098cea3599275ca619dc3a6f0f4d3adc54344e755bb7123b27a55"),
 "incumbent":("amo-held-incumbent-reader-v3.mjs","04f6d5ba3c01112bd1ca59c5b2ca67b9c89661da9426910697dced932a096f8a"),
 "inc_entry":("amo-held-incumbent-entry-v3.mjs","f53619bc04bf0e1b319eee2adc111526603c18766b4540be6009e9daf0e2f08b"),
 "inc_parent":("amo-held-supervisor-incumbent-v3.py","7eca4c0483b3df6c1c56ba236373ad24b4821b4d4ccb81c4c27da36867c3df6d")}
sha=lambda s:sha256(s.encode() if isinstance(s,str) else s).hexdigest()
def require(x,msg):
    if not x:raise ValueError(msg)
def original(e,name):
    path,pin=PINS[name]
    b=(Path(e)/path).read_bytes()
    require(sha(b)==pin,'Original source drift: '+name)
    return b.decode()
def sub(s,a,b,count=1):
    require(s.count(a)==count,'Original context drift: '+a[:60])
    return s.replace(a,current_geometry(b))
def binding(s):
    require(type(s) is dict and set(s)=={'sourceCommit','sourceTree','baselineCommit','sourceManifestSha256',
       'baselineSourceSha256','candidateSourceSha256','dependencySha256'} and all(isinstance(v,str) and re.fullmatch(
           '[a-f0-9]{40}' if k in ('sourceCommit','sourceTree','baselineCommit') else '[a-f0-9]{64}',v)
           for k,v in s.items()) and s['baselineSourceSha256']!=s['candidateSourceSha256'] and
       not s['sourceCommit'].startswith('eb1c7b45') and
       s['baselineCommit']=='2084747c3f8c2a9928b0698254641b312edf1d1d' and
       s['sourceTree']!='d77abaad8dd7558b6a66c9b8151859c1fe4dc16e' and
       s['sourceManifestSha256']!='4425fc647e6dd46804262d23d16f8fbd188a7eed4fd9d49768279cd38f7f5cd0',
       'A distinct fully reviewed successor source is required')
    return json.dumps(s,sort_keys=True,separators=(',',':'))
def bounded(n):
    require(type(n) is int and 0<=n<=16,'A pre-agreed restoration bound of at most one segment is required')
    return n

def render_readback(e,source):
    s=original(e,'readback')
    s='import {openOriginal} from "./original-pointers.mjs";\n'+s
    s=sub(s,'checkHeldNoCommit({q,request','checkHeldNoCommit({qualificationBytes,readHeldRollbackEvidence,request')
    s=sub(s,' need(q?.format===',' const {qualification:q,projection:originalPointers}=openOriginal(qualificationBytes,request,'+binding(source)+',readHeldRollbackEvidence);\n need(q?.format===')
    s=sub(s,'q.blocks.length<=896','q.blocks.length<=1024')
    start=s.index('      q.sourceBinding?.sourceManifestSha256')
    end=s.index('      hash(request.qualificationSha256)',start)
    s=s[:start]+'      equal(q.sourceBinding,'+binding(source)+')&&\n'+s[end:]
    s=sub(s,'const rows=[q.anchor,...q.blocks].map(x=>({height:x.height,hash:x.hash,main:x.currentMainRowSha256,native:x.oldNativeSha256}));',
          'const rows=originalPointers.pointers.map(([hash,main,native],i)=>({height:977229+i,hash,main,native}));')
    return sub(s,'completeHeldTip:q.tip,','originalPointers,completeHeldTip:q.tip,')

def render_gate(e,source,advance):
    s=original(e,'gate')
    start=s.index('SOURCE = {')
    end=s.index('MARKS =',start)
    s=s[:start]+'SOURCE = '+binding(source)+'\n'+s[end:]
    s=sub(s,'def incumbent_state(row):', 'def incumbent_state(row, maximum=978253):')
    s=sub(s,"<= 978125,","<= maximum,")
    s=sub(s,'actual=incumbent_state(raw)','actual=incumbent_state(raw, expected["tip"]["height"]+'+str(bounded(advance))+')')
    s=sub(s,'raw_proof, proof_id = read_record(self.scope, RESULT)','raw_proof, proof_id = read_record(self.scope, RESULT, MAX_PROOF_BYTES)')
    s=sub(s,'raw_q, q_id = read_record(self.scope, QUAL, 128 * 1024**2)','packed_sha, q_id = digest_protected(self.scope, QUAL, 128 * 1024**2, key)')
    s=sub(s,'r, p, q = map(json.loads, (raw_req, raw_proof, raw_q))','r, p = map(json.loads, (raw_req, raw_proof))')
    s=sub(s,'sha(raw_q) == qual_sha','packed_sha == qual_sha')
    s=sub(s,"r['holdSha256'] == q['holdSha256'] == hold_sha","r['holdSha256'] == hold_sha")
    s=sub(s,"pointer_digest(q, original) == original['pointerDigestSha256']",
          "original_digest(p.get('originalPointers'), r, original, SOURCE) == original['pointerDigestSha256']")
    # Inline the exact reviewed stdlib helper rather than import a private module by an ambient Python path.
    helper=(HERE/'pointer_readback.py').read_text()
    helper=helper.replace("runpy.run_path(str(Path(__file__).resolve().parents[2] / 'replay_policy.py'))['LAST_HEIGHT']",str(LAST_HEIGHT))
    return s+'\n'+helper

def render_incumbent(e,advance):
    advance=bounded(advance)
    s=original(e,'incumbent')
    s=sub(s,'b.height BETWEEN 978026 AND 978125','b.height BETWEEN 978026 AND $2::int')
    s=sub(s,'prefixHeight<=978125','prefixHeight<=978253')
    s=sub(s,'one(Q,[prefixHeight])','one(Q,[prefixHeight, prefixHeight===null?978253:prefixHeight+'+str(advance)+'])')
    s=sub(s,'t.height<=978125','t.height<=(prefixHeight===null?978253:prefixHeight+'+str(advance)+')')
    s=sub(s,'t.block_hash AS tip_hash,b.height,b.block_hash,','t.block_hash AS tip_hash,b.height,b.block_hash,b.previous_block_hash,m.previous_block_hash AS frame_parent,lag(b.block_hash) OVER (ORDER BY b.height) AS prior_hash,')
    s=sub(s," 'allUnambiguous',COALESCE", """ 'tail',COALESCE(json_agg(json_build_object('height',height,'hash',block_hash,'parent',previous_block_hash) ORDER BY height)
   FILTER (WHERE $1::int IS NOT NULL AND height>$1::int),'[]'::json),
 'allUnambiguous',COALESCE""")
    s=sub(s,'  AND bool_and((native_hash','  AND bool_and((frame_parent=previous_block_hash AND (height=977229 OR prior_hash=previous_block_hash)) IS TRUE)\n  AND bool_and((native_hash')
    s=sub(s,'  deadline();\n  return {...incumbent,', '''  const {tail,...scalar}=incumbent;
  need(Array.isArray(tail)&&tail.length===(prefix?t.height-prefix.height:0),"Incomplete recovery ancestry");
  let prior=prefix;
  for(const b of tail){
   deadline();
   need(prior&&b.height===prior.height+1&&b.parent===prior.hash&&H.test(b.hash)&&
       await readCoreHash(b.height)===b.hash,"Recovered ancestry changed");
   prior=b;
  }
  if(prefix)need(prior.hash===t.hash&&await readCoreHash(t.height)===t.hash&&await readCoreHash(prefix.height)===prefix.hash,"Recovery endpoints changed");
  deadline();
  return {...scalar,''')
    return s

def render_inc_parent(e,entry_pin,advance):
    s=original(e,'inc_parent')
    s=sub(s,'amo-held-incumbent-entry-v3.mjs','amo-held-incumbent-entry-1024.mjs')
    s=sub(s,PINS['inc_entry'][1],entry_pin)
    s=sub(s,"tip['height']<=978125","tip['height']<=(978253 if prefix_height is None else prefix_height+"+str(bounded(advance))+")")
    return sub(s,'prefix_height<=978125','prefix_height<=978253',2)

def render_drain(e,gate_sha):
    s=original(e,'drain')
    s=sub(s,'height <= 978125','height <= 978253')
    s=sub(s,"KEEP = ('bitcoind.service', 'postgresql@16-main.service')",
            "KEEP = ('bitcoind.service', 'electrs.service', 'postgresql@16-main.service')")
    s=sub(s,"'restoration_proof_v3.py'", "'restoration_proof_1024.py'")
    return sub(s,PINS['gate'][1],gate_sha)

def render_parent(e,entry_pin):
    s=original(e,'supervisor')
    s=sub(s,'amo-held-postwriter-entry-v2.mjs','amo-held-postwriter-entry-1024.mjs')
    s=sub(s,PINS['entry'][1],entry_pin)
    s=sub(s,'0<x.st_size<=65536,','0<x.st_size<='+str(MAX_PROOF_BYTES)+',')
    return sub(s,'b=f.read(65537)','b=f.read('+str(MAX_PROOF_BYTES+1)+')')

# Source and module pin values here are materialized only after an independently reviewed candidate exists.
OLD_RELEASE='eb1c7b45063c-20261129T002239Z'
OLD_NAMESPACE='native-replay-eb1c7b45-20261129'
OLD_UNIT='proofofwork-amo-held-rehearsal-eb1c7b45.service'
def current_scope(s,release,*,roots=0,units=0,smoke=0):
    require(re.fullmatch(r'[a-f0-9]{12}-[0-9]{8}T[0-9]{6}Z',release) and release[:8]!='eb1c7b45',
            'Distinct source and supervisor namespace required')
    prefix,date=release[:8],release[13:21]
    s=sub(s,OLD_NAMESPACE,'native-replay-'+prefix+'-'+date,roots)
    s=sub(s,OLD_UNIT,'proofofwork-amo-held-rehearsal-'+prefix+'.service',units)
    return sub(s,'proofofwork-amo-held-incumbent-inspect-v3-eb1c7b45.service',
               'proofofwork-amo-held-incumbent-inspect-v3-'+prefix+'.service',smoke)

PRIVATE_ORIGINAL={
  'amo-held-postwriter-host-fence.mjs':'0ce4e862e129073c5273dffdfd685691cf5dfb366013749ded4a531115520f0a',
  'amo-held-node-readback.mjs':'e1b331c1a58a87e294493f860fb1f04c4320a058050e7e989a9cafbf7e55d372',
  'amo-held-supervisor-lock.mjs':'6316565b37c6d5c2fa3106c5350266ee544d4a0f5acb8853045995d85e616f3f',
  'amo-prove-stationary-index.mjs':'32f4be01b778faf7758b70d8ef7c1983babc194a409492e6e08f0517b693c38d'}
def render_private(e,release):
    require(re.fullmatch(r'[a-f0-9]{12}-[0-9]{8}T[0-9]{6}Z',release) and release!=OLD_RELEASE,
            'Distinct future stage required')
    result={}
    for name,digest in PRIVATE_ORIGINAL.items():
        raw=(Path(e)/name).read_bytes()
        require(sha(raw)==digest,'Private fence source changed')
        code=raw.decode()
        if name in ('amo-held-node-readback.mjs','amo-prove-stationary-index.mjs'):
            code=sub(code,OLD_RELEASE,release)
        if name=='amo-prove-stationary-index.mjs':
            code=sub(code,'978125','978253')
        code=current_scope(code,release,roots=int(name=='amo-held-supervisor-lock.mjs'),
                 units=int(name in ('amo-held-supervisor-lock.mjs','amo-held-postwriter-host-fence.mjs')))
        result[name]=code
    return result

def derived_guarded(e):
    """Use the same candidate renderer as the held writer, under a clean local review environment."""
    script = ('import {renderOperations} from "../producer-writer/render.mjs";'
              'process.stdout.write(renderOperations(process.argv[1])["amo-held-writer-partner/held-guarded-publish.mjs"]);')
    run=subprocess.run(["node","--input-type=module","-e",script,str(Path(e).resolve(strict=True))],
        cwd=HERE,env={"PATH":"/usr/bin:/bin","LC_ALL":"C"},stdin=subprocess.DEVNULL,
        stdout=subprocess.PIPE,check=True,timeout=12)
    require(0<len(run.stdout)<2*1024**2,'Missing guarded writer source')
    return run.stdout.decode()

def render_pointers():
    return (HERE/'original-pointers.mjs').read_text().replace('import {MAX_AMO_REPLAY_BLOCKS} from "../../limits.mjs";', 'const MAX_AMO_REPLAY_BLOCKS='+str(MAX_BLOCKS)+';')

def render_entries(e,source,release,stock_pins,private_pins,guarded_pin,advance,*,baseline_sha256):
    require(type(baseline_sha256) is str and re.fullmatch('[a-f0-9]{64}',baseline_sha256),
            'Independent current Node cutover baseline digest required')
    expected=binding(source)
    require(isinstance(release,str) and re.fullmatch(source['sourceCommit'][:12]+r'-[0-9]{8}T[0-9]{6}Z',release),
            'Release identity differs from candidate')
    require(all(type(v) is str and re.fullmatch('[a-f0-9]{64}',v) for v in
      [guarded_pin,*stock_pins.values(),*private_pins.values()]),'Missing digest in dependency roster')
    old_stock={'preflight.mjs','publish-cli.mjs','storage.mjs','../../server/db/native-transition-storage.mjs'}
    required=old_stock|{'publish.mjs','qualification-segments.mjs','publication-input.mjs','limits.mjs','resource-policy.mjs','limits.json','records.mjs',
      'relations.mjs','offlock/custody.mjs','offlock/session-adoption.mjs','offlock/detached-cli-plan.mjs',
      'extension.sql','publish.sql','offlock/adopt-native-chunks.sql'}
    private={'amo-held-postwriter-host-fence.mjs','amo-held-node-readback.mjs','amo-held-supervisor-lock.mjs','amo-prove-stationary-index.mjs'}
    require(set(stock_pins)==required and set(private_pins)==private,'Wrong private or candidate verification roster')
    guarded=derived_guarded(e)
    require(sha(guarded)==guarded_pin,'Derived guarded reader differs from independent expected digest')
    fences=render_private(e,release)
    require(private_pins=={k:sha(v) for k,v in fences.items()},'Independent private fence digest differs')
    stage_files=HERE.parent.parent
    require(all(sha((stage_files/k).read_bytes())==v for k,v in stock_pins.items()),
            'Dependency digest differs from exact candidate checkout')
    stage='/opt/proofofwork-api-stage-'+release+'/deploy/amo-expanded-liquidity-replay'
    jsonmap=lambda v:json.dumps(v,sort_keys=True,separators=(',',':'))
    module=render_readback(e,source)
    entry=original(e,'entry')
    entry=sub(entry,'/opt/proofofwork-api-stage-eb1c7b45063c-20261129T002239Z/deploy/amo-expanded-liquidity-replay',stage)
    local={**private_pins,'amo-held-postwriter-readback-1024.mjs':sha(module),
      'original-pointers.mjs':sha(render_pointers()),'held-guarded-publish.mjs':guarded_pin}
    local={current_geometry(k):v for k,v in local.items()}
    a=entry.index('const LS={');b=entry.index('async function main(){',a)
    entry=entry[:a]+'const LS='+jsonmap(local)+';\nconst SS='+jsonmap(stock_pins)+';\n'+entry[b:]
    entry=sub(entry,'const q=JSON.parse(pinned(scope+"/held-rollback-evidence.json",req.qualificationSha256,128*1024**2,true));',
      'const qualificationBytes=pinned(scope+"/held-rollback-evidence.json",req.qualificationSha256,128*1024**2,true);')
    entry=sub(entry,' const loader=registerHooks', ''' // Keep guarded SQL and relative module imports at the authenticated candidate URL.
 sealed.set(pathToFileURL(path.join(STOCK,"publish.mjs")).href,
    sealed.get(pathToFileURL(path.join(BASE,"held-guarded-publish.mjs")).href));
 const loader=registerHooks''')
    entry=sub(entry,'import(BASE+"/amo-held-postwriter-readback.mjs")','import(BASE+"/amo-held-postwriter-readback-1024.mjs")')
    entry=sub(entry,'  const fence=createPostwriterHostFence(req)', '  const {readHeldRollbackEvidence}=await import(STOCK+"/publish.mjs");\n  const fence=createPostwriterHostFence(req)')
    entry=sub(entry,'checkHeldNoCommit({q,request:req,','checkHeldNoCommit({qualificationBytes,readHeldRollbackEvidence,request:req,')
    # Bound the new compact projection before exclusive creation of the original proof file.
    open_line='  const f=fs.openSync(scope+"/held-no-native-commit.json",fs.constants.O_WRONLY|fs.constants.O_EXCL|fs.constants.O_CREAT|fs.constants.O_NOFOLLOW,0o600);'
    entry=sub(entry,open_line+'\n','')
    entry=sub(entry,'  try{fs.writeFileSync(f,output);',
       '  need(output.length<='+str(MAX_PROOF_BYTES)+',"Bounded native pointer proof too large");\n'+open_line+'\n  try{fs.writeFileSync(f,output);')
    # Subdirectory for the separately sealed private package; preserve predecessor artifacts.
    entry=sub(entry,'N+"/private-held-writer-tools-v1"', 'N+"/private-held-restoration-'+release+'"')
    entry=current_scope(entry,release,roots=1,units=1)
    parent=current_scope(render_parent(e,sha(entry)),release,roots=1)
    parent=sub(parent,'private-held-writer-tools-v1/', 'private-held-restoration-'+release+'/')
    inc=render_incumbent(e,advance)
    inc_entry=original(e,'inc_entry')
    inc_entry=sub(inc_entry,'/opt/proofofwork-api-stage-eb1c7b45063c-20261129T002239Z/deploy/amo-expanded-liquidity-replay',stage)
    inc_entry=sub(inc_entry,'N+"/private-held-runtime-effects-v1"', 'N+"/private-held-restoration-'+release+'"')
    inc_entry=sub(inc_entry,'amo-held-incumbent-reader-v3.mjs','amo-held-incumbent-reader-1024.mjs',2)
    inc_entry=sub(inc_entry,PINS['incumbent'][1],sha(inc))
    a=inc_entry.index('const SS={');b=inc_entry.index('const SMOKE=',a)
    inc_entry=inc_entry[:a]+'const SS='+jsonmap({k:stock_pins[k] for k in old_stock})+';\n'+inc_entry[b:]
    inc_entry=current_scope(inc_entry,release,roots=1,units=1,smoke=1)
    inc_parent=current_scope(render_inc_parent(e,sha(inc_entry),advance),release,roots=1,units=1)
    inc_parent=sub(inc_parent,'private-held-runtime-effects-v1/','private-held-restoration-'+release+'/')
    gate=current_scope(render_gate(e,source,advance),release,roots=1,units=1)
    orig=(Path(e)/'amo-held-runtime-effects-partner/stock_io_v2.py').read_bytes()
    require(sha(orig)=='7c07b7b2cee212247113414861f7a95d0e5e2ac2fa880f459adcb77b0d027d7d','Stock Node IO changed')
    stock_io=current_scope(sub(orig.decode(),OLD_RELEASE,release),release,roots=1,units=1)
    stock_io=sub(stock_io,'node-live-cutover-baseline-eb1c7b45.json','node-live-cutover-baseline-'+release[:8]+'.json')
    stock_io=sub(stock_io,'9bf3f2b25d7428886eae3b35f71700477eea3e8d0c9f992b8b9ee25dd6ad9b81',baseline_sha256)
    drain=current_scope(sub(render_drain(e,sha(gate)),OLD_RELEASE,release),release,roots=1)
    drain=sub(drain,"'stock_io_v2.py'","'stock_io_1024.py'")
    drain=sub(drain,sha(orig),sha(stock_io))

    return {current_geometry(k):v for k,v in {**fences,'original-pointers.mjs':render_pointers(),
      'held-guarded-publish.mjs':guarded,'amo-held-postwriter-entry-1024.mjs':entry,'amo-held-postwriter-readback-1024.mjs':module,
      'amo-held-postwriter-supervisor-1024.py':parent,'restoration_proof_1024.py':gate,
      'drain_restore_1024.py':drain,'stock_io_1024.py':stock_io,'amo-held-incumbent-reader-1024.mjs':inc,
      'amo-held-incumbent-entry-1024.mjs':inc_entry,'amo-held-supervisor-incumbent-1024.py':inc_parent}.items()}
