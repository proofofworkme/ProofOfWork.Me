/** Minimal official production reader; independent of cold/hot package pins. */
import {PROFILE} from './profile.mjs';
import {protectedBytes} from './authority.mjs';
import {inspectProductionOwner} from './owner-guard.mjs';
import {observeProductionQualifierTerminal} from './terminal.mjs';
import {readProductionQualification} from './production-publish.mjs';
import {MAX_QUALIFICATION_HEADER_BYTES} from './production-segments.mjs';
export async function runProductionInspection(ownerInvocationId,qualificationSha256){
 const bytes=protectedBytes(PROFILE.nativeRoot+'/production-owner-'+ownerInvocationId+'/production-qualification.bin',qualificationSha256,128*1024**2,{privateFile:true});
 const q=readProductionQualification(bytes,qualificationSha256),scope=await inspectProductionOwner(ownerInvocationId,q,qualificationSha256);
 observeProductionQualifierTerminal(scope);
 const header=Object.fromEntries(Object.keys(q).filter(k=>k!=='blocks').map(k=>[k,q[k]]));
 const result={phase:'production-inspection-complete',format:'pow-amo-production-inspection-v1',filePin:qualificationSha256,count:q.blocks.length,header,publicationAuthority:false};
 if(Buffer.byteLength(JSON.stringify(result))+1>MAX_QUALIFICATION_HEADER_BYTES+512)throw Error('production inspection exceeds fixed header budget');return result;
}
