// Reconcile after a verified host reboot, without restarting or signaling any
// service. A lost create/drop acknowledgement is never repeated.
import { cleanupCombinedStandby } from './marketplace-standby-combined-poststop.mjs';
import { verifyManagedCreation } from './marketplace-standby-managed-hooks.mjs';
import { combinedUnitName } from './marketplace-standby-managed-host.mjs';

const need=(v,m)=>{if(!v)throw new Error(m);};
const hex=(s,n)=>typeof s==='string'&&s.length===n&&/^[a-f0-9]+$/.test(s);
const matches=(a,b)=>Object.entries(a).every(([k,v])=>b?.[k]===v);

export async function reconcileManagedStandbyBoot(plan,io,journal) {
  need(typeof plan?.run==='string' && /^[a-f0-9]{12}_[a-f0-9]{16}$/.test(plan.run) &&
    plan.slot==='amo_'+plan.run && hex(plan.planSha256,64) && hex(plan.bootId,32) &&
    hex(plan.incumbentInventorySha256,64), 'Invalid old-boot standby plan');
  return io.withLock(async()=>{
    const claim=journal.read(plan.run,'slot-created');
    const binding={run:plan.run,slot:plan.slot,planSha256:plan.planSha256,bootId:plan.bootId,
      systemId:plan.systemId,timeline:plan.timeline,incumbentInventorySha256:plan.incumbentInventorySha256,
      unit:combinedUnitName(plan.run,'backup'),invocation:claim?.invocation};
    let boot;
    const inspect=async()=>{
      const state=await io.inspectNewBoot(binding);
      need(matches({run:plan.run,oldBootId:plan.bootId,planSha256:plan.planSha256,
        systemId:plan.systemId,timeline:plan.timeline,incumbentInventorySha256:plan.incumbentInventorySha256},state) &&
        state.lockHeld===true && state.exclusiveSlotLifecycle===true &&
        hex(state.currentBootId,32) && state.currentBootId!==plan.bootId &&
        (boot===undefined||state.currentBootId===boot) && state.reconcilerCustodyVerified===true &&
        state.noCurrentUnits===true && state.senderSessionsGone===true && state.unknownSenders===false,
      'New boot, reconciler, or terminal slot custody is uncertain');
      boot=state.currentBootId;
      return state;
    };
    const initial=await inspect();
    if(claim===null) {
      // A missing acknowledgment plus an existing same-name slot is not
      // authority to drop it. An absent slot needs no operation.
      need(initial.slotState===null,'Unacknowledged slot creation after reboot; reconcile manually');
      return {status:'slot-already-absent',usedDrop:false};
    }
    need(hex(binding.invocation,32),'Missing old managed invocation');
    const created=verifyManagedCreation(binding,journal);
    return cleanupCombinedStandby(plan,created,{
      async inspect(){
        const state=await inspect();
        // Previous-boot workers cannot exist after a positively verified
        // reboot, and neither matching unit may exist on the current boot.
        return {...binding,creationReceiptSha256:created.receiptSha256,lockHeld:true,
          exclusiveSlotLifecycle:true,cgroupObserved:true,serviceWorkersGone:true,
          senderSessionsGone:true,unknownSenders:false,slotState:state.slotState};
      },
      dropExactInactive:owned=>io.dropExactInactiveAfterBoot(owned,boot),
    },journal);
  });
}
