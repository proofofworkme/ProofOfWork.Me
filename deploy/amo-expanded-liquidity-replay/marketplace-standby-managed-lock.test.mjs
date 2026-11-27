import assert from 'node:assert/strict';
import { lstatSync,mkdtempSync,rmSync,writeFileSync } from 'node:fs';
import { test } from 'node:test';
import { withVerifiedFlock } from './marketplace-standby-managed-lock.mjs';

test('the OS lock stays held across an awaited phase and releases after rejection',async t=>{
  const dir=mkdtempSync('/tmp/amo-lock-test-');
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const path=dir+'/lock';
  writeFileSync(path,'',{mode:0o600});
  const st=lstatSync(path);
  const pin={path,device:st.dev,inode:st.ino,ownerUid:process.getuid()};
  await assert.rejects(withVerifiedFlock(pin,async()=>{
    await new Promise(resolve=>setImmediate(resolve));
    await assert.rejects(withVerifiedFlock(pin,()=>assert.fail('lock not held')),/lock is held/);
    throw new Error('fixture operation failed');
  }),/fixture operation failed/);
  assert.equal(await withVerifiedFlock(pin,()=>true),true);
  await assert.rejects(withVerifiedFlock({...pin,inode:pin.inode+1},()=>assert.fail()),/inode differs/);
});
