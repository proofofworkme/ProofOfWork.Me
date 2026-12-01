import test from 'node:test';
import assert from 'node:assert/strict';
import {timingCoverage,measurePreparationTiming} from './preparation-timing.mjs';
import {measurePreparedCapacity,measurePrivatePreparedCapacity,measureHeldPreparedCapacity} from './held-successor/activation/physical-capacity.mjs';
const h=n=>n.toString(16).padStart(64,'0');
function pair(){const previous={format:'work-amo-private-native-preparation-v2',qualified:false,publicationAuthority:false,sourceBinding:{sourceCommit:h(1)},databaseIdentity:{systemIdentifier:'7'},selected:{height:978269,hash:h(2)}};
 return {previous,current:{...structuredClone(previous),selected:{height:978285,hash:h(3)},prefix:{kind:'private-native-generation',tip:{...previous.selected}}}};}
test('timing coverage is the actual independently proved tail, never an assumed sixteen frames',()=>{
 const {previous,current}=pair();assert.equal(timingCoverage(previous,current),16);
 assert.equal(timingCoverage(previous,{...current,selected:{height:previous.selected.height+1,hash:h(4)}}),1);
 for(const mutate of [p=>p.current.selected.height++,p=>p.current.selected.height=p.previous.selected.height,
  p=>p.current.prefix.kind='qualification',p=>p.current.prefix.tip.hash=h(5),p=>p.current.sourceBinding.sourceCommit=h(6),
  p=>p.current.databaseIdentity.systemIdentifier='8',p=>p.current.qualified=true,p=>p.current.publicationAuthority=true]){
  const p=pair();mutate(p);assert.throws(()=>timingCoverage(p.previous,p.current));
 }
});
test('timing cannot use ordinary sessions or supply its own production capacity authority',async()=>{
 let queries=0;const client={query:async()=>{queries++;assert.fail('untrusted timing reached SQL');}};
 await assert.rejects(measurePreparationTiming({client,freshClient:{}}),/restricted read-only/);
 const common={client,qualification:{format:'work-amo-private-native-preparation-v2',qualified:false,publicationAuthority:false},
  qualificationSha256:h(1),censusRows:[],censusHeader:{publicationAuthority:false},checkDeadline(){},verifyOwner:async()=>true};
 await assert.rejects(measurePreparedCapacity(common),/genuine production/);
 await assert.rejects(measurePrivatePreparedCapacity({...common,preparation:{format:'work-amo-production-qualification-v1',qualified:true,publicationAuthority:false},verifyObserver:async()=>true}),/private preparation/);
 await assert.rejects(measureHeldPreparedCapacity({...common,physicalGeneration:{},verifyHeldOwner:async()=>true}),/rollback-only/);
 assert.equal(queries,0);
});
