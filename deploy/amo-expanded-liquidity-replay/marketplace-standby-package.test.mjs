import assert from 'node:assert/strict';
import { copyFileSync,mkdtempSync,rmSync,symlinkSync,writeFileSync } from 'node:fs';
import { dirname,join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { describeStandbyPackage,FILES } from './marketplace-standby-package.mjs';

const directory=dirname(fileURLToPath(import.meta.url));
const commit='a'.repeat(40),tree='b'.repeat(40);
test('standby package is an exact source closure, excluding tests and secrets',async()=>{
  const receipt=describeStandbyPackage(directory,commit,tree);
  assert.equal(receipt.entries.length,22);
  assert.deepEqual(receipt.entries.map(e=>e.name),FILES);
  assert(receipt.entries.every(e=>!e.name.includes('.test.') && /^[a-f0-9]{64}$/.test(e.sha256)));
  await import('./marketplace-standby-runtime.mjs');
});
test('unexpected symlink or non-package import refuses the manifest',t=>{
  const dir=mkdtempSync('/tmp/amo-package-test-');
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  for(const name of FILES) copyFileSync(join(directory,name),join(dir,name));
  const target=join(dir,FILES[0]);
  writeFileSync(target,"import { x } from './arbitrary-source.mjs';");
  assert.throws(()=>describeStandbyPackage(dir,commit,tree),/Unlisted/);
  rmSync(target);
  symlinkSync(join(directory,FILES[0]),target);
  assert.throws(()=>describeStandbyPackage(dir,commit,tree),/Unexpected/);
});
