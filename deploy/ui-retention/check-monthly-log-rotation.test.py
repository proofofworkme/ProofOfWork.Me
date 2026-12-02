"""Portable monthly-log guard, migration and readonly companion contracts."""
import copy, hashlib, importlib.util, json, os, stat, sys, tempfile, types, unittest
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[2]


def load(name, relative):
    spec = importlib.util.spec_from_file_location(name, ROOT / relative)
    module = importlib.util.module_from_spec(spec)
    sys.modules[name] = module
    spec.loader.exec_module(module)
    return module


S = load('monthly_storage_test', 'deploy/audit30/ui-storage.py')
R = load('monthly_runtime_test', 'deploy/ui-retention/lifecycle_remote.py')
I = load('monthly_installer_test', 'deploy/ui-retention/install_lifecycle.py')

# Small synthetic evidence exercises the real guards. No retained host receipts,
# production payloads, builder module, root privileges or external services exist
# in this fixture. These seven names retain the reviewed finite transition shape.
ROTATIONS = {
    'btmp': [131919, 133320], 'btmp.1': [132411, 131919],
    'dpkg.log': [131087, 130832], 'dpkg.log.1': [130832, 131087],
    'dpkg.log.2.gz': [131078, 132411], 'dpkg.log.3.gz': [130265, 131078],
    'dpkg.log.4.gz': [129623, 130265],
}
INCLUDED_CONFIG_NAMES = (
    'alternatives', 'apport', 'apt', 'bootlog', 'btmp', 'cloud-init',
    'dpkg', 'rsyslog', 'ubuntu-pro-client', 'ufw', 'unattended-upgrades', 'wtmp',
)


def digest_label(label):
    return hashlib.sha256(label.encode()).hexdigest()


def synthetic_guards():
    rows = [dict(path='/var/lib/retained-protocol-record', exists=True,
                 device=2049, inode=123, mode=stat.S_IFREG | 0o640, uid=0, gid=0)]
    for name, (before, _) in ROTATIONS.items():
        btmp = name.startswith('btmp')
        rows.append(dict(path='/var/log/' + name, exists=True, device=2049,
                         inode=before, mode=stat.S_IFREG | (0o660 if btmp else 0o644),
                         uid=0, gid=43 if btmp else 0))
    return dict(heldIdentityModel=S.ROTATING_LOG_GUARD_MODEL,
                heldCensus=rows, heldSha256=digest_label('held'),
                holdSha256=digest_label('hold'), rotationConfigs=[],
                masks=[{'path': '/fixture/prune.timer', 'target': '/dev/null'}],
                missingHeldPaths=['/fixture/preserved-missing-path'])


def synthetic_completion():
    context = {'pair': {'current': 'fixture-current', 'previous': 'fixture-previous'},
               'manifests': {'current': digest_label('current-manifest'),
                             'previous': digest_label('previous-manifest')},
               'guards': synthetic_guards()}
    pin = {name: digest_label(name) for name in
           ('config', 'state', 'package', 'observation', 'journal')}
    pin.update(context=R.sha(R.encoded(context)), cycle='release-fixture',
               rotations=copy.deepcopy(ROTATIONS))
    directory = Path('/fixture/evidence') / ('ui-lifecycle-upgrade-' + pin['package'])
    done = {'state': {'path': '/fixture/state.json', 'sha256': pin['state']},
            'stateRevision': 347,
            'config': {'path': '/fixture/config.json', 'sha256': pin['config']}}
    pin['completed.json'] = R.sha(R.encoded(done))
    verified = {'state': copy.deepcopy(done['state']), 'config': copy.deepcopy(done['config']),
                'contextSha256': pin['context'],
                'upgradeReceipt': {'path': str(directory / 'completed.json'),
                                   'sha256': pin['completed.json']}}
    records = {'intent.json': {'fixture': 'sealed-intent'},
               'completed.json': done, 'verified.json': verified}
    for name, record in records.items():
        pin[name] = R.sha(R.encoded(record))
    events = [{'_PID': '1', 'UNIT': 'logrotate.service', 'MESSAGE': message,
               '__REALTIME_TIMESTAMP': str(1000 + index)}
              for index, message in enumerate(('Starting rotation', 'Rotation exited 0',
                                               'Finished rotation'))]
    pin['journalCanonical'] = R.sha(R.encoded(events))
    return context, pin, directory, records, events

class Projection(unittest.TestCase):
    def setUp(self):
        self.layout=types.SimpleNamespace(prefix=Path('/'))
        self.old=synthetic_guards()
    def test_projection_changes_only_seven_inodes_and_model_controls(self):
        p=S.monthly_guard_projection(self.old,self.layout)
        changed=[a['path'] for a,b in zip(self.old['heldCensus'],p['heldCensus']) if a!=b]
        self.assertEqual(set(changed),{'/var/log/' + name for name in ROTATIONS})
        self.assertEqual(self.old['missingHeldPaths'],p['missingHeldPaths'])
        self.assertEqual(self.old['masks'],p['masks'])
    def test_future_monthly_rotation_is_stable_but_observed_inodes_change(self):
        original=S.monthly_guard_projection(self.old,self.layout)
        nextmonth=copy.deepcopy(self.old)
        for row in nextmonth['heldCensus']:
            if row['path'] in S.monthly_log_paths(self.layout):row['inode']+=900000
        self.assertEqual(original,S.monthly_guard_projection(nextmonth,self.layout))
    def test_wrong_model_refuses(self):
        for model in (None,S.LEGACY_ROTATING_LOG_GUARD_MODEL,S.MONTHLY_ROTATING_LOG_GUARD_MODEL,'arbitrary'):
            with self.subTest(model=model),self.assertRaises(ValueError):
                S.monthly_guard_projection(dict(self.old,heldIdentityModel=model),self.layout)
    def test_monthly_identity_changes_refuse(self):
        for key,value in [('exists',False),('mode',stat.S_IFLNK|0o660),('mode',stat.S_IFREG|0o600),
                          ('uid',1),('gid',0),('device',0),('inode',True)]:
            changed=copy.deepcopy(self.old);row=next(r for r in changed['heldCensus'] if r['path']=='/var/log/btmp')
            row[key]=value
            with self.subTest(key=key,value=value),self.assertRaises(ValueError):S.monthly_guard_projection(changed,self.layout)
    def test_nonlog_changes_remain_visible(self):
        changed=copy.deepcopy(self.old);changed['heldCensus'][0]['inode']+=1
        self.assertNotEqual(S.monthly_guard_projection(self.old,self.layout),S.monthly_guard_projection(changed,self.layout))
    def test_duplicates_refuse(self):
        self.old['heldCensus'].append(copy.deepcopy(self.old['heldCensus'][0]))
        with self.assertRaises(ValueError):S.monthly_guard_projection(self.old,self.layout)

class Slots(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory();self.addCleanup(self.tmp.cleanup)
        self.root=Path(self.tmp.name);self.base=self.root/'var/log';self.base.mkdir(parents=True)
        self.layout=types.SimpleNamespace(prefix=self.root)
        self.uid_override={};self.gid_override={}
        real=Path.lstat
        def lstat(path,*a,**k):
            actual=real(path,*a,**k)
            if path.parent!=self.base:return actual
            attrs={name:getattr(actual,name) for name in dir(actual) if name.startswith('st_')}
            attrs['st_uid']=self.uid_override.get(path.name,0)
            attrs['st_gid']=self.gid_override.get(path.name,43 if path.name.startswith('btmp') else 0)
            return types.SimpleNamespace(**attrs)
        self.patch=patch.object(Path,'lstat',lstat);self.patch.start();self.addCleanup(self.patch.stop)
        for name in ['btmp','btmp.1','dpkg.log','dpkg.log.1',*('dpkg.log.'+str(n)+'.gz' for n in range(2,8))]:self.make(name)
    def make(self,name):
        p=self.base/name;p.touch();p.chmod(0o660 if name.startswith('btmp') else 0o644);return p
    def test_actual_optional_roster_and_future_appearances(self):
        old=S.monthly_log_observations(self.layout);self.assertEqual(len(old),10)
        for n in range(8,13):self.make('dpkg.log.'+str(n)+'.gz')
        self.assertEqual(len(S.monthly_log_observations(self.layout)),15)
    def test_unconfigured_names_refuse(self):
        for name in ['btmp.2','btmp.2.gz','dpkg.log.13.gz','dpkg.log.01.gz','dpkg.log.2','dpkg.log.foreign']:
            p=self.make(name)
            with self.subTest(name=name),self.assertRaises(ValueError):S.monthly_log_observations(self.layout)
            p.unlink()
    def test_symlink_refuses(self):
        p=self.base/'dpkg.log.8.gz';p.symlink_to(self.base/'dpkg.log')
        with self.assertRaises(ValueError):S.monthly_log_observations(self.layout)
    def test_hardlink_refuses(self):
        os.link(self.base/'dpkg.log',self.base/'dpkg.log.8.gz')
        with self.assertRaises(ValueError):S.monthly_log_observations(self.layout)
    def test_owner_group_mode_refuse(self):
        self.uid_override['dpkg.log']=1
        with self.assertRaises(ValueError):S.monthly_log_observations(self.layout)
        self.uid_override.clear();self.gid_override['btmp']=0
        with self.assertRaises(ValueError):S.monthly_log_observations(self.layout)
        self.gid_override.clear();(self.base/'dpkg.log').chmod(0o600)
        with self.assertRaises(ValueError):S.monthly_log_observations(self.layout)
    def test_held_presence_and_pinned_config_remain_required(self):
        raw={'heldCensus':S.monthly_log_observations(self.layout), 'heldSha256':'x','holdSha256':'y',
             'masks':[],'missingHeldPaths':[]}
        controls = {name: ('synthetic pinned config: ' + name + '\n').encode()
                    for name in S.MONTHLY_ROTATION_CONFIG_PINS}
        pins = {name: hashlib.sha256(raw).hexdigest() for name, raw in controls.items()}
        for name, content in controls.items():
            p = self.root / name.lstrip('/')
            p.parent.mkdir(parents=True, exist_ok=True)
            p.write_bytes(content)
            p.chmod(0o600)
        # The separate Controls suite exercises the complete control verifier;
        # here real hash_read and finite held-slot guards isolate modeled_guards.
        with patch.object(S,'ROTATION_CONFIG_PINS',{}), \
             patch.object(S,'MONTHLY_ROTATION_CONFIG_PINS',pins), \
             patch.object(S,'verify_monthly_controls',return_value=None):
            good=S.modeled_guards(self.layout,raw,S.MONTHLY_ROTATING_LOG_GUARD_MODEL)
            self.assertEqual(good['heldIdentityModel'],S.MONTHLY_ROTATING_LOG_GUARD_MODEL)
            (self.root/'etc/logrotate.d/dpkg').write_text('changed')
            with self.assertRaises(ValueError):S.modeled_guards(self.layout,raw,S.MONTHLY_ROTATING_LOG_GUARD_MODEL)
            (self.root/'etc/logrotate.d/dpkg').write_bytes(controls['/etc/logrotate.d/dpkg'])
            (self.base/'btmp.1').unlink()
            with self.assertRaises(ValueError):S.modeled_guards(self.layout,raw,S.MONTHLY_ROTATING_LOG_GUARD_MODEL)
    def test_v1_v2_keep_inode_meaning_exactly(self):
        raw={'heldCensus':S.monthly_log_observations(self.layout),'masks':[],'missingHeldPaths':[]}
        with patch.object(S,'ROTATION_CONFIG_PINS',{}):
            for model in [S.LEGACY_ROTATING_LOG_GUARD_MODEL,S.ROTATING_LOG_GUARD_MODEL]:
                self.assertEqual(S.modeled_guards(self.layout,raw,model)['heldCensus'],raw['heldCensus'])

class Controls(unittest.TestCase):
    def setUp(self):
        self.layout=types.SimpleNamespace(prefix=Path('/'))
        self.names=sorted(Path(p).name for p in S.MONTHLY_CONTROL_FILES if Path(p).parent==Path('/etc/logrotate.d'))
        self.units=copy.deepcopy(S.MONTHLY_LOADED_UNITS);self.pins=copy.deepcopy(S.MONTHLY_CONTROL_FILES)
        def meta(p):
            pin=self.pins.get(str(p));mode=stat.S_IFREG|pin['mode'] if pin else stat.S_IFDIR|0o755
            return types.SimpleNamespace(st_dev=2049,st_ino=1,st_mode=mode,st_uid=pin['uid'] if pin else 0,
                  st_gid=pin['gid'] if pin else 0,st_nlink=1,st_size=pin['bytes'] if pin else 4096,
                  st_mtime_ns=1,st_ctime_ns=1)
        fixtures=[patch.object(Path,'lstat',meta),patch.object(Path,'resolve',lambda p:p),
                  patch.object(S,'directory_names',lambda p:list(self.names)),
                  patch.object(S,'hash_read',lambda p,*a:(self.pins[str(p)]['sha256'],None)),
                  patch.object(S.subprocess,'check_output',lambda argv,**kw:''.join(k+'='+v+'\n' for k,v in self.units[argv[2]].items()).encode())]
        for p in fixtures:p.start();self.addCleanup(p.stop)
    def test_exact_configured_control_inventory(self):
        self.assertEqual(self.names, sorted(INCLUDED_CONFIG_NAMES))
        S.verify_monthly_controls(self.layout)
    def test_extra_or_missing_included_config_refuses(self):
        self.names.append('unreviewed')
        with self.assertRaises(ValueError):S.verify_monthly_controls(self.layout)
        self.names.pop();self.names.remove('btmp')
        with self.assertRaises(ValueError):S.verify_monthly_controls(self.layout)
    def test_changed_config_content_owner_or_mode_refuses(self):
        for key,value in [('sha256','0'*64),('uid',1),('mode',0o666)]:
            saved=self.pins['/etc/logrotate.d/apt'][key];self.pins['/etc/logrotate.d/apt'][key]=value
            with self.subTest(key=key),self.assertRaises(ValueError):S.verify_monthly_controls(self.layout)
            self.pins['/etc/logrotate.d/apt'][key]=saved
    def test_extra_loaded_dropin_or_stale_manager_refuses(self):
        self.units['logrotate.service']['DropInPaths']='/etc/systemd/system/logrotate.service.d/foreign.conf'
        with self.assertRaises(ValueError):S.verify_monthly_controls(self.layout)
        self.units=copy.deepcopy(S.MONTHLY_LOADED_UNITS);self.units['logrotate.timer']['NeedDaemonReload']='yes'
        with self.assertRaises(ValueError):S.verify_monthly_controls(self.layout)

class CompletionBridge(unittest.TestCase):
    def setUp(self):
        context, self.pin, directory, records, self.events = synthetic_completion()
        pin_patch = patch.object(R, 'MONTHLY_ROTATION_COMPLETION', self.pin)
        pin_patch.start(); self.addCleanup(pin_patch.stop)
        self.state = {'completedContext': context,
                      'lastCompleted': {'cycleId': self.pin['cycle'],
                                        'retentionPolicy': copy.deepcopy(R.VPS_POLICY)}}
        self.old = self.state['completedContext']
        self.layout = types.SimpleNamespace(prefix=Path('/'), evidence=directory.parent)
        self.current = copy.deepcopy(self.old)
        self.current['guards'] = S.monthly_guard_projection(self.old['guards'], self.layout)
        self.actual = copy.deepcopy(self.old['guards'])
        for row in self.actual['heldCensus']:
            if Path(row['path']).name in ROTATIONS:
                row['inode'] = ROTATIONS[Path(row['path']).name][1]
        self.compare_calls = []
        self.storage = types.SimpleNamespace(
            monthly_guard_projection=S.monthly_guard_projection,
            monthly_log_paths=S.monthly_log_paths,
            MONTHLY_ROTATING_LOG_GUARD_MODEL=S.MONTHLY_ROTATING_LOG_GUARD_MODEL,
            ROTATING_LOG_GUARD_MODEL=S.ROTATING_LOG_GUARD_MODEL,
            safeguards=lambda *a, **k: (self.actual, None),
            compare_guards=lambda *a: self.compare_calls.append(a),
            hash_read=lambda *a: ('', b'logrotate state -- version 2\n'
                                     b'"/var/log/btmp" 2026-12-1-0:2:42\n'
                                     b'"/var/log/dpkg.log" 2026-12-1-0:2:42\n'))
        self.runtime = object.__new__(R.Runtime)
        self.runtime.S = self.storage; self.runtime.layout = self.layout
        self.runtime.config = {'retentionPolicy': copy.deepcopy(R.VPS_POLICY)}
        self.runtime.config_sha = self.pin['config']
        self.runtime.completion_transitions = lambda state: []
        bypath = {str(directory / name): record for name, record in records.items()}
        def read(p, expected):
            value = bypath[str(p)]
            if R.sha(R.encoded(value)) != expected:
                raise ValueError('Synthetic evidence pin differs')
            return copy.deepcopy(value), expected
        self.reader = patch.object(R, 'read_json', read)
        self.reader.start(); self.addCleanup(self.reader.stop)
        self.journal = b''.join(R.encoded(event) for event in self.events)
        self.command = patch.object(R.subprocess, 'check_output', return_value=self.journal)
        self.command.start(); self.addCleanup(self.command.stop)
    def verify(self):return self.runtime.completed_monthly_rotation(self.state,R.MONTHLY_ROTATION_COMPLETION['state'],self.current)
    def test_initial_bridge_and_unchanged_historical_context(self):
        before=copy.deepcopy(self.state);proof=self.verify()
        self.assertEqual(self.state,before);self.assertEqual(proof['observedInodes'],R.MONTHLY_ROTATION_COMPLETION['rotations'])
        self.assertEqual(self.compare_calls, [(self.layout, self.current['guards'], [])])
    def test_extra_drift_refuses(self):
        self.current['guards']['heldCensus'][0]['inode']+=1
        with self.assertRaises(ValueError):self.verify()
    def test_initial_wrong_inode_refuses(self):
        next(r for r in self.actual['heldCensus'] if r['path']=='/var/log/btmp')['inode']+=1
        with self.assertRaises(ValueError):self.verify()
    def test_unproved_journal_refuses(self):
        with patch.object(R.subprocess,'check_output',return_value=b'changed'),self.assertRaises(ValueError):self.verify()
    def test_journal_object_order_is_irrelevant_but_all_events_remain_exact(self):
        events=self.events
        reordered=b''.join(json.dumps(dict(reversed(list(row.items())))).encode()+b'\n' for row in events)
        with patch.object(R.subprocess,'check_output',return_value=reordered):self.verify()
        for rows in [events[:-1],events+[events[-1]],list(reversed(events))]:
            raw=b''.join(R.encoded(row) for row in rows)
            with self.subTest(rows=len(rows)),patch.object(R.subprocess,'check_output',return_value=raw),self.assertRaises(ValueError):self.verify()
    def test_journal_duplicate_keys_refuse(self):
        row=self.journal.splitlines()[0]
        raw=b'{"_PID":"1",'+row[1:]+b'\n'+b'\n'.join(self.journal.splitlines()[1:])+b'\n'
        with patch.object(R.subprocess,'check_output',return_value=raw),self.assertRaises(ValueError):self.verify()
    def test_future_rotation_uses_authenticated_initial_seal_without_reopening_old_journal(self):
        proof=self.verify();self.runtime.config_sha='c'*64
        self.runtime.completion_transitions=lambda state:[{'completed':{'path':'/sealed/completed.json','sha256':'d'*64}}]
        original=R.read_json
        origin={'priorState':{'sha256':R.MONTHLY_ROTATION_COMPLETION['state']},'completionVerification':{'monthlyLogRotation':proof}}
        def read(p,h):return (copy.deepcopy(origin),h) if str(p)=='/sealed/completed.json' else original(p,h)
        for row in self.actual['heldCensus']:
            if row['path'] in S.monthly_log_paths(self.layout):row['inode']+=1000000
        with patch.object(R,'read_json',read),patch.object(R.subprocess,'check_output',side_effect=AssertionError('Historical journal must not be reopened')):
            self.assertEqual(self.verify(),proof)
            origin['completionVerification']['monthlyLogRotation']=dict(proof,observationSha256='e'*64)
            with self.assertRaises(ValueError):self.verify()
    def test_changed_config_or_unsealed_successor_refuses(self):
        self.runtime.config_sha='0'*64
        with self.assertRaises(ValueError):self.verify()
    def test_pair_or_manifest_changed_refuses(self):
        self.current['pair']['current']='other'
        with self.assertRaises(ValueError):self.verify()


class CompanionLoader(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory(prefix='monthly-companion-')
        self.addCleanup(self.tmp.cleanup)
        self.package = Path(self.tmp.name)
        self.package.chmod(0o700)
        self.relative = 'deploy/ui-retention/unchanged_fixture.py'
        self.path = self.package / self.relative
        self.path.parent.mkdir(parents=True, mode=0o700)
        self.raw = b'VALUE = BOUND + 1\nSEEN_FILE = __file__\n'
        self.path.write_bytes(self.raw); self.path.chmod(0o644)
        self.pin = {'bytes': len(self.raw), 'sha256': hashlib.sha256(self.raw).hexdigest()}
        self.manifest = {'files': {self.relative: dict(self.pin)}}
        self.name = 'monthly_unchanged_fixture'
        self.addCleanup(sys.modules.pop, self.name, None)

    def loader(self, changed=()):
        return I.monthly_companion_loader(self.package, self.manifest, set(changed))

    def test_loads_authenticated_unchanged_bytes_and_bindings(self):
        load, observed = self.loader()
        for path in (Path('/bound') / self.relative, self.path):
            with self.subTest(path=path):
                module = load(self.name, path, BOUND=40)
                self.assertEqual(module.VALUE, 41)
                self.assertEqual(module.SEEN_FILE, str(self.path))
                self.assertEqual(module.__file__, str(self.path))
                self.assertEqual(observed, {self.relative: self.pin})

    def test_changed_companion_refuses(self):
        load, observed = self.loader([self.relative])
        with self.assertRaises(ValueError): load(self.name, self.path, BOUND=40)
        self.assertEqual(observed, {})

    def test_wrong_hash_and_size_refuse(self):
        for field, value in [('sha256', '0' * 64), ('bytes', len(self.raw) + 1)]:
            with self.subTest(field=field):
                self.manifest['files'][self.relative] = dict(self.pin, **{field: value})
                load, observed = self.loader()
                with self.assertRaises(ValueError): load(self.name, self.path, BOUND=40)
                self.assertEqual(observed, {})

    def test_outside_or_missing_companion_refuses(self):
        for path in (self.package.parent / 'outside.py', Path('/bound/missing.py')):
            with self.subTest(path=path):
                load, observed = self.loader()
                with self.assertRaises(ValueError): load(self.name, path, BOUND=40)
                self.assertEqual(observed, {})
        self.path.unlink()
        load, observed = self.loader()
        with self.assertRaises(FileNotFoundError): load(self.name, self.path, BOUND=40)
        self.assertEqual(observed, {})

    def test_post_execution_source_change_refuses(self):
        raw = b'from pathlib import Path\nPath(__file__).write_text("changed")\n'
        self.path.write_bytes(raw)
        self.manifest['files'][self.relative] = {
            'bytes': len(raw), 'sha256': hashlib.sha256(raw).hexdigest()}
        load, observed = self.loader()
        with self.assertRaises(ValueError): load(self.name, self.path)
        self.assertEqual(observed, {})

if __name__=='__main__':unittest.main(verbosity=2)
