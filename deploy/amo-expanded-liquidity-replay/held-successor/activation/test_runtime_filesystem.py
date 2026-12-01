"""VPS-only tiny real atomic file exchange fixture. Never touches live runtime."""
import base64
import hashlib
import json
import os
from pathlib import Path
import runpy
import shutil
import sys
import tempfile
import subprocess
import time


def main(root,controller_path,plan_path=None):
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
        metadata={name:(1000,1000,0o640) for name in runtime['PATHS']}
        for index,row in enumerate(rows):
            target=live/row['path'];target.parent.mkdir(parents=True,exist_ok=True,mode=0o700)
            if row['before'] is not None:
                target.write_bytes(before);os.chown(target,1000,1000);os.chmod(target,0o640)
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
        inherited=(live/added).with_name(Path(added).name+'.amo-browse-candidate-inherited')
        os.chown(inherited.parent,0,1000);os.chmod(inherited.parent,0o2750)
        kernel.durable(inherited,after);assert (inherited.stat().st_uid,inherited.stat().st_gid)==(0,1000)
        runtime['cleanup_source_temps'](live,kernel,rows,metadata_dict,'inherited');assert not inherited.exists()
    directory_checks=directory_cases(root,runtime,raw)
    measured=real_sized_exchange(root,runtime,raw,plan_path) if plan_path is not None else None
    return {'checks':9+directory_checks+(1 if measured is not None else 0),'paths':len(rows),'directoryChecks':directory_checks,
            'actualSizeExchange':measured,'disposableTreeRemoved':not area.exists(),'productionTouched':False,'publicationAuthority':False}


def refused(fn):
    try:fn()
    except (ValueError,OSError):return
    raise AssertionError('Expected exact source/directory refusal')


def directory_cases(root,runtime,raw):
    kernel=runtime['controller'](raw,[{'path':runtime['DECLARATION'],'before':None}])
    cls=runtime['DeclarationDirectory'];namespace=cls.prepare.__globals__;move=namespace['move_directory_no_replace'];checks=0
    with tempfile.TemporaryDirectory(prefix='directory-',dir=root) as temporary:
        area=Path(temporary)
        def fixture(name,guard=lambda:True,spec=None):
            live=area/name;live.mkdir();folder=live/'owned-source-journal';folder.mkdir(mode=0o700)
            spec=spec or {'before':None,'after':{'uid':0,'gid':0,'mode':0o755}}
            return cls(live,folder,spec,'a'*64,'fixture',kernel,guard)
        denied=fixture('denied',lambda:False);refused(denied.prepare)
        assert not denied.target.exists() and not denied.staged.exists();checks+=1
        foreign=fixture('foreign-empty');foreign.target.mkdir();refused(foreign.prepare);checks+=1
        foreign_file=fixture('foreign-content');foreign_file.target.mkdir();(foreign_file.target/'foreign').write_bytes(b'foreign')
        refused(foreign_file.prepare);assert (foreign_file.target/'foreign').read_bytes()==b'foreign';checks+=1
        before=fixture('before-move')
        def no_move(*args):raise OSError('injected before atomic move')
        namespace['move_directory_no_replace']=no_move
        try:refused(before.prepare)
        finally:namespace['move_directory_no_replace']=move
        assert before.staged.exists() and not before.target.exists();before.recover()
        assert not before.staged.exists() and not before.target.exists() and before.inspect() is False
        before.recover();checks+=1
        lost=fixture('lost-move-reply')
        def lost_reply(a,b):move(a,b);raise OSError('injected lost atomic move reply')
        namespace['move_directory_no_replace']=lost_reply
        try:refused(lost.prepare)
        finally:namespace['move_directory_no_replace']=move
        assert lost.target.exists() and not lost.staged.exists() and lost.recover() is True
        assert lost.inspect() is True;checks+=1
        changed=fixture('changed-inode');changed.prepare();changed.target.rename(changed.root/'original-owned-dir');changed.target.mkdir()
        refused(changed.recover);assert changed.target.exists() and (changed.root/'original-owned-dir').exists();checks+=1
        extra=fixture('extra-content');extra.prepare();(extra.target/'foreign').write_bytes(b'foreign')
        refused(extra.recover);assert (extra.target/'foreign').read_bytes()==b'foreign';checks+=1
        existing=fixture('existing');existing.target.mkdir(mode=0o750);os.chown(existing.target,1000,1000)
        identity=runtime['directory_identity'](existing.target);existing.spec={'before':identity,'after':{k:identity[k] for k in ('uid','gid','mode')}}
        existing.prepare();assert runtime['directory_identity'](existing.target)==identity and not existing.record.exists();checks+=1
        orphan=fixture('before-journal');durable=kernel.durable
        def failed_record(path,body):
            if path==orphan.record:raise OSError('injected before inode journal')
            return durable(path,body)
        kernel.durable=failed_record
        try:refused(orphan.prepare)
        finally:kernel.durable=durable
        assert orphan.staged.exists() and not orphan.record.exists();refused(orphan.recover)
        assert orphan.staged.exists();checks+=1
    return checks


def real_sized_exchange(root,runtime,raw,plan_path):
    path=Path(plan_path).resolve(strict=True)
    assert str(path).startswith('/data/amo-implementation-tests-20261201-xm9w4mzq/')
    packed=path.read_bytes();assert len(packed)<=runtime['MAX_PLAN_BYTES']
    plan=json.loads(packed);assert packed==runtime['canonical'](plan)
    candidates=runtime['validate_plan'](plan,plan['sourceBinding'],plan['releaseId'])
    assert sum(map(len,candidates.values()))>runtime['MAX_SOURCE_BYTES'] and len(plan['sources'])==18
    original={}
    for row in plan['sources']:
        p=Path('/opt/proofofwork-api')/row['path']
        if row['before'] is None:assert not p.exists();original[row['path']]=None
        else:
            b=p.read_bytes();assert runtime['sha'](b)==row['before'];original[row['path']]=b
    with tempfile.TemporaryDirectory(prefix='actual-sized-',dir=root) as temporary:
        area=Path(temporary);live=area/'fixture-live';folder=area/'private-source-journal';live.mkdir();folder.mkdir(mode=0o700)
        rows=plan['sources'];kernel=runtime['controller'](raw,rows);metadata=plan['sourceMetadata']
        meta_tuples={k:tuple(v[n] for n in ('uid','gid','mode')) for k,v in metadata.items()}
        for row in rows:
            target=live/row['path'];before=original[row['path']]
            if row['path']!=runtime['DECLARATION']:target.parent.mkdir(parents=True,exist_ok=True)
            if before is not None:
                target.write_bytes(before);os.chown(target,metadata[row['path']]['uid'],metadata[row['path']]['gid']);os.chmod(target,metadata[row['path']]['mode'])
        parent=runtime['DeclarationDirectory'](live,folder,plan['sourceDirectories']['declarations'],runtime['sha'](packed),'actual-sized',kernel,lambda:True)
        assert parent.inspect() is False
        # Exercise actual adapter recovery before either effect-intent exists.
        # Only Git/owner observations are fixture ports; actual source bytes and
        # metadata are checked by the unchanged original file fence.
        cls=runtime['RuntimeDelta'];obj=cls.__new__(cls);obj.plan={**plan,'dependencies':{}};obj.source=plan['sourceBinding']
        obj.release=plan['releaseId'];obj.scope=folder.parent;obj.folder=folder;obj.kernel=kernel;obj.bytes=candidates
        obj._metadata=meta_tuples;obj.declaration_directory=parent;obj.fence_owner=lambda:True
        namespace=cls.source_fence.__globals__;old_live=namespace['LIVE'];old_git=namespace['subprocess'].check_output
        old_closure=kernel.dependency_closure;namespace['LIVE']=live;kernel.dependency_closure=lambda *a:set()
        def git_read(args,**kwargs):
            return ((plan['sourceBinding']['sourceCommit']+'\n'+plan['sourceBinding']['sourceTree']+'\n') if args[-1]=='HEAD^{tree}' else (plan['baselineHead']+'\n')).encode()
        namespace['subprocess'].check_output=git_read
        proof={'independentNoCommitObserved':True,'originalRuntimeSafeToRestore':True,'proofSha256':'e'*64,'publicationAuthority':False}
        scratch=folder/'unsealed-private-source';scratch.write_bytes(b'never-installed')
        try:
            assert obj.restore_after_no_commit(proof) is True and scratch.read_bytes()==b'never-installed'
            altered=next(r for r in rows if r['before'] is not None);target=live/altered['path'];target.write_bytes(b'foreign live edit')
            refused(lambda:obj.restore_after_no_commit(proof));assert target.read_bytes()==b'foreign live edit';target.write_bytes(original[altered['path']])
            kernel.durable(folder/'plan.json',runtime['canonical'](obj.plan));parent.staged.mkdir()
            assert obj.restore_after_no_commit(proof) is True and parent.staged.exists() and not parent.record.exists()
            parent.target.mkdir();refused(lambda:obj.restore_after_no_commit(proof));parent.target.rmdir()
            # Synthetic fixture cleanup only; production recovery did not adopt,
            # remove, or claim ownership of either unsealed private object.
            parent.staged.rmdir();(folder/'plan.json').unlink();scratch.unlink()
        finally:
            namespace['LIVE']=old_live;namespace['subprocess'].check_output=old_git;kernel.dependency_closure=old_closure
        start=time.monotonic();before_bytes=0
        for index,row in enumerate(rows):
            before=original[row['path']]
            if before is not None:before_bytes+=len(before);kernel.durable(folder/f'before-{index}.mjs',before)
            kernel.durable(folder/f'candidate-{index}.mjs',candidates[row['path']])
        kernel.durable(folder/'plan.json',packed)
        assert kernel.safe_read(folder/'plan.json',runtime['MAX_PLAN_BYTES'])==packed
        syntax_start=time.monotonic();syntax=0
        for index,row in enumerate(rows):
            if row['path'].endswith('.mjs'):
                subprocess.run([str(runtime['NODE']),'--check',str(folder/f'candidate-{index}.mjs')],stdin=subprocess.DEVNULL,
                               stdout=subprocess.PIPE,stderr=subprocess.PIPE,timeout=20,check=True,env={'PATH':'/usr/bin:/bin','LC_ALL':'C'});syntax+=1
        syntax_seconds=time.monotonic()-syntax_start;parent.prepare()
        exchange_start=time.monotonic();kernel.install(live,folder,rows,meta_tuples,True,'actual-sized');exchange_seconds=time.monotonic()-exchange_start
        kernel.metadata_fence(live,metadata,'installed');assert parent.inspect()
        assert all(runtime['sha']((live/r['path']).read_bytes())==r['after'] for r in rows)
        forward_seconds=time.monotonic()-start;restore_start=time.monotonic();parent.recover()
        kernel.install(live,folder,rows,meta_tuples,False,'actual-sized-recovery');kernel.metadata_fence(live,metadata,'rollback')
        assert all((live/r['path']).read_bytes()==original[r['path']] for r in rows if r['before'] is not None)
        assert all((live/r['path']).read_bytes()==candidates[r['path']] for r in rows if r['before'] is None)
        assert parent.inspect();restore_seconds=time.monotonic()-restore_start
        # Real sizes also traverse an interrupted exchange and exact original restore.
        for row in rows:
            if row['before'] is None:(live/row['path']).unlink()
        replace=kernel.os.replace;count=0
        def interrupted(source,target):
            nonlocal count
            count+=1
            if count==4:raise OSError('actual-size interrupted exchange')
            return replace(source,target)
        kernel.os.replace=interrupted
        try:refused(lambda:kernel.install(live,folder,rows,meta_tuples,True,'actual-sized'))
        finally:kernel.os.replace=replace
        parent.recover();runtime['cleanup_source_temps'](live,kernel,rows,metadata,'actual-sized')
        kernel.install(live,folder,rows,meta_tuples,False,'actual-sized-last-recovery');kernel.metadata_fence(live,metadata,'rollback')
        assert all((live/r['path']).read_bytes()==original[r['path']] for r in rows if r['before'] is not None)
    return {'planSha256':runtime['sha'](packed),'planBytes':len(packed),'beforeBytes':before_bytes,'candidateBytes':sum(map(len,candidates.values())),
            'syntaxChecks':syntax,'syntaxSeconds':round(syntax_seconds,6),'exchangeSeconds':round(exchange_seconds,6),
            'forwardPreparationSeconds':round(forward_seconds,6),'restoreSeconds':round(restore_seconds,6),
            'actualOwnershipPreserved':True,'preEffectGapsVerifiedOriginalOnly':True,'unsealedPrivateScratchPreserved':True,'interruptedOriginalRestored':True,'directoryRetainedUnderExactCustody':True,'publicationAuthority':False}


if __name__=='__main__':print(json.dumps(main(*sys.argv[1:]),sort_keys=True))
