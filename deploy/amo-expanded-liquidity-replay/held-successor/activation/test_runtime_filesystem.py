"""VPS-only tiny real atomic file exchange fixture. Never touches live runtime."""
import hashlib
import json
import os
from pathlib import Path
import runpy
import shutil
import sys
import tempfile


def main(root,controller_path):
    root=Path(root).resolve(strict=True)
    assert os.geteuid()==0 and str(root).startswith('/data/amo-implementation-tests-20261201-xm9w4mzq/')
    runtime=runpy.run_path(str(Path(__file__).with_name('runtime.py')))
    raw=Path(controller_path).read_bytes()
    assert hashlib.sha256(raw).hexdigest()==runtime['SCOPED_SOURCE_SHA256']
    with tempfile.TemporaryDirectory(prefix='exchange-',dir=root) as directory:
        area=Path(directory);live=area/'fixture-live';spool=area/'fixture-small-source-delta'
        live.mkdir(mode=0o700);spool.mkdir(mode=0o700)
        before=b'export const version="original";\n';after=b'export const version="candidate";\n'
        sha=lambda b:hashlib.sha256(b).hexdigest()
        added='server/db/expanded-batch-parent.mjs'
        rows=[{'path':name,'before':None if name==added else sha(before),'after':sha(after)} for name in sorted(runtime['PATHS'])]
        kernel=runtime['controller'](raw,rows)
        metadata={name:(0,986,0o640) for name in runtime['PATHS']}
        for index,row in enumerate(rows):
            target=live/row['path'];target.parent.mkdir(parents=True,exist_ok=True,mode=0o700)
            if row['before'] is not None:
                target.write_bytes(before);os.chown(target,0,986);os.chmod(target,0o640)
                kernel.durable(spool/f'before-{index}.mjs',before)
            kernel.durable(spool/f'candidate-{index}.mjs',after)
        # A foreign edit refuses the entire exchange before touching earlier rows.
        foreign=live/rows[-1]['path'];foreign.write_bytes(b'foreign source\n')
        try:kernel.install(live,spool,rows,metadata,True,'conflict');raise AssertionError('foreign source was overwritten')
        except ValueError:pass
        assert (live/rows[0]['path']).read_bytes()==before
        foreign.write_bytes(before)
        original_replace=kernel.os.replace;count=0
        def fail_midway(source,target):
            nonlocal count
            count+=1
            if count==9:raise OSError('isolated injected exchange failure')
            return original_replace(source,target)
        kernel.os.replace=fail_midway
        try:
            try:kernel.install(live,spool,rows,metadata,True,'partial');raise AssertionError('injection missed')
            except OSError:pass
        finally:kernel.os.replace=original_replace
        assert any((live/r['path']).exists() and (live/r['path']).read_bytes()==after for r in rows)
        metadata_dict={p:dict(zip(('uid','gid','mode'),v)) for p,v in metadata.items()}
        runtime['cleanup_source_temps'](live,kernel,rows,metadata_dict,'partial')
        assert not list(live.rglob('*.amo-browse-candidate-partial'))
        kernel.install(live,spool,rows,metadata,False,'recovery')
        for row in rows:
            if row['before'] is not None:assert (live/row['path']).read_bytes()==before
        # Fresh isolated tree tests complete forward install and original rollback.
        if (live/added).exists():(live/added).unlink()
        kernel.install(live,spool,rows,metadata,True,'complete')
        assert all((live/r['path']).read_bytes()==after for r in rows)
        metadata_dict={p:dict(zip(('uid','gid','mode'),v)) for p,v in metadata.items()}
        kernel.metadata_fence(live,metadata_dict,'installed')
        kernel.install(live,spool,rows,metadata,False,'complete-rollback')
        assert all((live/r['path']).read_bytes()==before for r in rows if r['before'] is not None)
        kernel.metadata_fence(live,metadata_dict,'rollback')
        # Original controller deliberately retains newly added unused helpers.
        assert (live/added).read_bytes()==after
        linked=(live/added).with_name(Path(added).name+'.amo-browse-candidate-linked')
        os.link(live/added,linked)
        runtime['cleanup_source_temps'](live,kernel,rows,metadata_dict,'linked')
        assert not linked.exists() and (live/added).stat().st_nlink==1
    return {'checks':8,'paths':len(rows),'disposableTreeRemoved':not area.exists(),'productionTouched':False,'publicationAuthority':False}

if __name__=='__main__':print(json.dumps(main(*sys.argv[1:]),sort_keys=True))
