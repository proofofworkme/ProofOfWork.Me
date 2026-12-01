"""VPS-only tiny real inode/seal fixture; synthetic producer proof is not capacity evidence."""
import copy
import gzip
import json
import os
from pathlib import Path
import runpy
import tempfile


def main(parent):
    parent=Path(parent).resolve(strict=True)
    assert os.geteuid()==0 and str(parent).startswith('/data/amo-implementation-tests-20261201-xm9w4mzq/')
    m=runpy.run_path(str(Path(__file__).with_name('prepared_stage.py')))
    render=runpy.run_path(str(Path(__file__).with_name('rehearsal_stage_render.py')))
    rehearsal={};exec(compile(render['render'](),'<fixed-rehearsal-stage>','exec'),rehearsal)
    sha,canonical=m['sha'],m['canonical']
    checks=0
    def refuses(fn):
        nonlocal checks
        try:fn()
        except ValueError:checks+=1
        else:raise AssertionError('Expected exact protected-stage refusal')
    with tempfile.TemporaryDirectory(prefix='prepared-inodes-',dir=parent) as temporary:
        root=Path(temporary);os.chmod(root,0o700)
        profile={'releaseId':'b'*12+'-20261201T080000Z','sourceBinding':{'sourceManifestSha256':'a'*64}}
        scope={'holdSha256':'b'*64,'attempt':'amo-250k-fixture','authorizationSha256':'c'*64,
               'supervisorInvocationId':'d'*32,'qualifierInvocationId':'e'*32}
        rows=[];records=[];namespace='f'*64
        for index in range(813):
            height=977230+index;block=sha(str(height).encode())
            native=b'\x01'+canonical({'height':height});payload=gzip.compress(native,compresslevel=3,mtime=0)
            row={'height':height,'hash':block,'previousBlockHash':sha(str(height-1).encode()),
                 'currentMainRowSha256':sha(b'old-row'+str(height).encode()),'oldNativeSha256':sha(b'old'+str(height).encode()),
                 'newNativeSha256':sha(native),'newNativeBytes':len(native)}
            folder=root/m['segment'](height,namespace,profile['releaseId']);folder.mkdir(mode=0o700,exist_ok=True)
            file=folder/(str(height)+'-'+block+'.jsonb.gz');file.write_bytes(payload);os.chmod(file,0o600);st=file.stat()
            spool={'file':file.name,'segment':folder.name,'sha256':sha(payload),'bytes':st.st_size,
                   'allocatedBytes':st.st_blocks*512,'device':str(st.st_dev),'inode':str(st.st_ino),
                   'mtimeNs':str(st.st_mtime_ns),'ctimeNs':str(st.st_ctime_ns)}
            records.append({**{k:row[k] for k in ('height','hash','oldNativeSha256','newNativeSha256','newNativeBytes')},
                            'rowSha256':sha(canonical(row)),'spool':spool});rows.append(row)
        tip=lambda index:{'height':rows[index]['height'],'hash':rows[index]['hash']}
        scope['tip']=tip(-1)
        base={'sourceBinding':profile['sourceBinding'],'databaseIdentity':{'databaseName':'synthetic-fixture'},
              'holdSha256':scope['holdSha256'],'attempt':scope['attempt'],'tip':scope['tip'],'blocks':rows,'publicationAuthority':False}
        q={**base,'format':'work-amo-production-qualification-v1','qualified':True,'ownerAuthoritySha256':scope['authorizationSha256']}
        oldq={**base,'format':'work-amo-held-rollback-evidence-v1','qualified':False,'rollbackOnly':True,'publishAdmission':False}
        prefix={'completed':True,'publicationAuthority':False,'preparedRoot':str(root),'sourceBinding':profile['sourceBinding'],
                'censusSha256':'1'*64,'physicalGenerationSha256':'2'*64,'terminalEvidenceSha256':'3'*64,
                'selected':tip(796),'payloadNamespaceSha256':namespace,'rows':records[:797]}
        qsha='4'*64
        def open_prefix():
            allocated=sum(p.lstat().st_blocks*512 for p in root.rglob('*'))+root.stat().st_blocks*512
            return {**prefix,'allocatedTreeBytes':allocated}
        def open_tail():
            return {'completed':True,'measuredWhileHeld':True,'publicationAuthority':False,'preparedRoot':str(root),
                    'sourceBinding':profile['sourceBinding'],'before':prefix['selected'],'tip':scope['tip'],'rows':records[797:],
                    'qualificationSha256':qsha,'holdSha256':scope['holdSha256'],'terminalEvidenceSha256':'5'*64,
                    'payloadNamespaceSha256':namespace}
        def args(qualification):return dict(profile=profile,root=root,qualification=qualification,qualification_sha256=qsha,
            scope=scope,open_prefix=open_prefix,open_tail=open_tail,guard=lambda:True)
        refuses(lambda:m['PreparedStage'](**args(oldq)))
        refuses(lambda:rehearsal['PreparedStage'](**args(q)))
        first=rehearsal['PreparedStage'](**args(oldq));oldresult=first.prepare()
        assert rehearsal['close_stage'](**args(oldq),result=oldresult)['independentCustodyVerified'];checks+=1
        original_seals={str(p):p.read_bytes() for p in root.rglob('*.seal.json')}
        payload_ids={str(p):m['file_identity'](p,r['spool'],64514) for r in records for p in [root/r['spool']['segment']/r['spool']['file']]}
        qsha='6'*64;stage=m['PreparedStage'](**args(q));result=stage.prepare()
        assert m['close_stage'](**args(q),result=result)['independentCustodyVerified'];checks+=1
        assert all(Path(p).read_bytes()==raw for p,raw in original_seals.items());checks+=1
        assert all(os.path.samestat(st,Path(p).stat()) for p,st in payload_ids.items());checks+=1
        refuses(lambda:stage.prepare())
        refuses(lambda:m['close_stage'](**{**args(q),'guard':lambda:False},result=result))
        bad=copy.deepcopy(result);bad['custodySha256']='0'*64
        refuses(lambda:m['close_stage'](**args(q),result=bad))
        last=records[-1];file=root/last['spool']['segment']/last['spool']['file'];raw=file.read_bytes()
        file.write_bytes(raw)
        refuses(lambda:m['close_stage'](**args(q),result=result))
    return {'checks':checks,'frames':813,'rehearsalAndProductionSealsCoexist':True,'disposableTreeRemoved':not root.exists(),
            'syntheticProducerProof':True,'productionTouched':False,'publicationAuthority':False}

if __name__=='__main__':
    import sys
    print(json.dumps(main(*sys.argv[1:]),sort_keys=True))
