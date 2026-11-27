import assert from 'node:assert/strict';
import { test } from 'node:test';
import { collectObservedWal, describeObservedWal as describe } from './marketplace-standby-wal-sample.mjs';
const opts={system:'7652445986754609384',timeline:1,intervalMs:1000};
const base={...opts,primary:true,readOnly:true,statsResetMicros:'123000'};
function samples() {
  return ['0/FFFFFFFD','0/FFFFFFFE','1/0','1/5'].map((lsn,i)=>({...base,lsn,atMs:1000+i*1000,walBytes:String(i)}));
}
test('uses exact LSN displacement, detects segment carry and does not approve a budget',()=>{
  assert.deepEqual(describe(samples(),opts),{sampleCount:4,elapsedMs:3000,
    observedDisplacementBytes:'8',observedLargestIntervalBytes:'5',observedPeakBytesPerSecond:'5',
    approvedBudget:false,authorityForMutation:false});
});
test('refuses reset, timeline drift, counter or LSN regression and inadequate timing',async()=>{
  for (const change of [{statsResetMicros:'999'}, {timeline:2},{walBytes:'0'},
    {lsn:'0/1'}, {atMs:1999}, {atMs:11000}, {readOnly:false}]) {
    const rows=samples();
    Object.assign(rows[2],change);
    assert.throws(()=>describe(rows,opts),/Inadequate/);
  }
  assert.throws(()=>describe(samples().slice(0,3),opts),/Inadequate/);
  await assert.rejects(collectObservedWal({...opts,count:3,read(){throw new Error('unreachable');}}),/Inadequate/);
});
