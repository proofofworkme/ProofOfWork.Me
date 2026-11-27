// Exact-run post-stop decision for the combined service. No host privileges,
// signals, SQL, or implicit replay. The supervisor supplies independent
// observations with the deployment lock held across the entire call.
const need=(pass,reason)=>{if(!pass)throw new Error(reason);};
const hex=(s,n)=>typeof s==='string' && s.length===n && /^[0-9a-f]+$/.test(s);

function checkedBinding(plan, creation) {
  need(typeof plan?.run==='string' && /^[a-f0-9]{12}_[a-f0-9]{16}$/.test(plan.run) &&
    plan.slot==='amo_'+plan.run && hex(plan.planSha256,64) && hex(plan.bootId,32) &&
    /^[1-9][0-9]{0,19}$/.test(plan.systemId ?? '') &&
    Number.isSafeInteger(plan.timeline) && plan.timeline>0 && plan.timeline<=0xffffffff &&
    hex(plan.incumbentInventorySha256,64),'Invalid combined cleanup plan');
  const unit='proofofwork-amo-standby-'+plan.run.replace('_','-')+'-backup.service';
  const bound={run:plan.run,slot:plan.slot,planSha256:plan.planSha256,bootId:plan.bootId,
    systemId:plan.systemId,timeline:plan.timeline,unit,invocation:creation?.invocation,
    incumbentInventorySha256:plan.incumbentInventorySha256};
  need(creation?.priorAbsent===true && creation.createdPhysicalInactive===true &&
    hex(creation.receiptSha256,64) && hex(bound.invocation,32) &&
    Object.entries(bound).every(([key,value])=>creation[key]===value),
    'No exact protected creation receipt');
  return {...bound,creationReceiptSha256:creation.receiptSha256};
}

function observe(binding, state) {
  need(state?.lockHeld===true && state.exclusiveSlotLifecycle===true &&
    Object.entries(binding).every(([key,value])=>state[key]===value),
    'Post-stop authority or incumbent slot inventory changed');
  // An ExecStopPost observer itself may still be in the cgroup. Its adapter
  // must establish that no copy or standby process is there, and that all
  // positively identified sender sessions have exited. A PID alone is not proof.
  need(state.serviceWorkersGone===true && state.senderSessionsGone===true &&
    state.cgroupObserved===true && state.unknownSenders===false,
    'Post-stop process or sender cleanup is incomplete');
  if (state.slotState===null) return 'absent';
  need(state.slotState?.name===binding.slot && state.slotState.type==='physical' &&
    state.slotState.temporary===false && state.slotState.active===false &&
    state.slotState.senderPid===null,'Exact created slot is not inactive');
  return 'inactive';
}

export async function cleanupCombinedStandby(plan,creation,ops,journal) {
  const binding=checkedBinding(plan,creation);
  const prior=event=>{
    const record=journal.read(plan.run,event);
    need(record===null || (record.event===event && Object.entries(binding)
      .every(([key,value])=>record[key]===value)),'Post-stop journal binding differs');
    return record;
  };
  const complete=prior('completed');
  const pending=prior('drop-intent');
  let state=observe(binding,await ops.inspect());
  if (complete) {
    need(state==='absent','Previously cleaned slot no longer absent');
    return {status:'completed',slotAbsent:true,usedDrop:false};
  }
  if (pending && state==='inactive') return {status:'reconcile-only',slotAbsent:false,usedDrop:false};
  let usedDrop=false;
  if (state==='inactive') {
    journal.record(plan.run,'drop-intent',binding);
    // The adapter must hold the same lock and recheck the actual SQL slot at
    // execution. Failure or lost acknowledgement leaves durable intent.
    need(await ops.dropExactInactive(binding)===true,'Drop not acknowledged; reconcile without retry');
    usedDrop=true;
    state=observe(binding,await ops.inspect());
    need(state==='absent','Exact slot absence could not be verified');
  }
  journal.record(plan.run,'completed',binding);
  return {status:'completed',slotAbsent:true,usedDrop};
}
