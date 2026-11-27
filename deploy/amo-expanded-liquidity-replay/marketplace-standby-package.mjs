// Exact closed source package for the root-managed standby runtime. Excludes
// fixtures, private data and credentials. This module never installs files.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { lstatSync, readFileSync, realpathSync } from 'node:fs';
import { isAbsolute, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const need=(v,m)=>{if(!v)throw new Error(m);};
const sha=raw=>createHash('sha256').update(raw).digest('hex');
export const FILES=Object.freeze([
  'marketplace-shadow-core-gateway.mjs',
  'marketplace-shadow-core-relay.mjs',
  'marketplace-shadow-core-service.mjs',
  'marketplace-shadow-core-unit.mjs',
  'marketplace-standby-budget.mjs',
  'marketplace-standby-combined-poststop.mjs',
  'marketplace-standby-combined-watchdog.mjs',
  'marketplace-standby-managed-hooks.mjs',
  'marketplace-standby-managed-host.mjs',
  'marketplace-standby-managed-lock.mjs',
  'marketplace-standby-managed-plan.mjs',
  'marketplace-standby-managed-reboot.mjs',
  'marketplace-standby-manager-launch.mjs',
  'marketplace-standby-native-hooks.mjs',
  'marketplace-standby-node-service-spec.mjs',
  'marketplace-standby-primary-observation.mjs',
  'marketplace-standby-reconcile.service',
  'marketplace-standby-runtime.mjs',
  'marketplace-standby-slot-action.mjs',
  'marketplace-standby-stop.mjs',
  'marketplace-standby-verified-copy.mjs',
  'marketplace-standby-watchdog-host-step.mjs',
]);

export function describeStandbyPackage(dir,commit,tree) {
  need(isAbsolute(dir) && realpathSync(dir)===dir &&
    [commit,tree].every(v=>typeof v==='string'&&/^[a-f0-9]{40}$/.test(v)),
  'Require exact canonical standby source identity');
  const entries=FILES.map(name=>{
    const path=join(dir,name);
    const a=lstatSync(path,{bigint:true});
    need(a.isFile() && a.size>0n && a.size<=131072n && a.nlink===1n &&
      realpathSync(path)===path, 'Unexpected standby package source: '+name);
    const raw=readFileSync(path),b=lstatSync(path,{bigint:true});
    need(raw.length===Number(a.size) && ['dev','ino','size','ctimeNs','mtimeNs']
      .every(k=>a[k]===b[k]),'Standby package source changed: '+name);
    if(name.endsWith('.mjs')) {
      const source=raw.toString('utf8');
      const imports=[...source.matchAll(/^import(?:\s|[\s\S]*?\sfrom\s)['"]([^'"]+)['"]/gm)].map(m=>m[1]);
      need(imports.every(dep=>dep.startsWith('node:') ||
        (dep.startsWith('./') && FILES.includes(dep.slice(2)))),
      'Unlisted standby package source dependency: '+name);
      need(!/\bimport\s*\(/.test(source),'Dynamic standby package dependency is not allowed');
    }
    return {name,bytes:raw.length,sha256:sha(raw)};
  });
  return {model:'amo-standby-runtime-package-v1',commit,tree,entries};
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url) {
  need(process.argv.length===5,'Expected exact source directory, commit, and tree');
  const [dir,commit,tree]=process.argv.slice(2);
  const receipt=describeStandbyPackage(dir,commit,tree);
  const git=args=>execFileSync('/usr/bin/git',args,{cwd:dir,env:{
    PATH:'/usr/bin:/bin',LC_ALL:'C',GIT_OPTIONAL_LOCKS:'0',GIT_NO_LAZY_FETCH:'1',
    GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:'/dev/null'},timeout:5000,maxBuffer:262144});
  const prefix=git(['rev-parse','--show-prefix']).toString().trim();
  need(git(['rev-parse','HEAD','HEAD^{tree}']).toString().trim()===commit+'\n'+tree,
    'Standby package must use the exact checked-out commit and tree');
  for(const entry of receipt.entries) {
    const blob=git(['show',commit+':'+prefix+entry.name]);
    need(blob.length===entry.bytes && sha(blob)===entry.sha256,'Uncommitted standby package source: '+entry.name);
  }
  console.log(JSON.stringify(receipt));
}
