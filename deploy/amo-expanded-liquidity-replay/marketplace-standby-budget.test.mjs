import assert from 'node:assert/strict';
import { test } from 'node:test';
import { reviewStandbyBudget as review } from './marketplace-standby-budget.mjs';
const G=1024**3;
const observed={walFreeBytes:34489266176,stageFreeBytes:398173233152,
  walFreeInodes:5846917,stageFreeInodes:108447988,walDevice:64512,stageDevice:64514,slotWalCapBytes:16*G};
const synthetic={fullClusterBytes:70*G,stageScratchBytes:20*G,stageMinFreeBytes:100*G,
  stageInodesNeeded:200000,stageMinFreeInodes:100000,walMinFreeBytes:15*G,walMinFreeInodes:100000,
  maxRetainedWalBytes:8*G,reviewedBurstBytes:G,reviewedBytesPerSecond:1000000,
  watchdogReactionSeconds:10,minSafeWalBytes:2*G};
test('actual free-space observations without reviewed limits cannot authorize anything',()=>{
  assert.deepEqual(review(observed,{}),{readyForPlanReview:false,authorityForMutation:false,reason:'missing-budget-evidence'});
});
test('synthetic independent-mount limits fit only as a plan review',()=>{
  assert.equal(review(observed,synthetic).readyForPlanReview,true);
  assert.equal(review(observed,synthetic).authorityForMutation,false);
});
test('shared mount cannot double count and reaction margin must fit',()=>{
  assert.equal(review({...observed,stageDevice:64512},synthetic).readyForPlanReview,false);
  assert.equal(review(observed,{...synthetic,minSafeWalBytes:G}).readyForPlanReview,false);
  assert.equal(review(observed,{...synthetic,maxRetainedWalBytes:15*G}).readyForPlanReview,false);
  assert.equal(review(observed,{...synthetic,stageInodesNeeded:200000000}).readyForPlanReview,false);
});
