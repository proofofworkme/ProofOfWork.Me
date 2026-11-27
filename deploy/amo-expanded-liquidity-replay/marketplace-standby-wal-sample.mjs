// Read-only sample contract. Rates describe only the measured interval; they
// are never an approved burst ceiling or automatic input to the seed compiler.
import { setTimeout as pause } from 'node:timers/promises';

export const WAL_SAMPLE_SQL = `SELECT json_build_object(
  'primary',NOT pg_is_in_recovery(),'readOnly',current_setting('transaction_read_only')='on',
  'system',(SELECT system_identifier::text FROM pg_control_system()),
  'timeline',(SELECT timeline_id FROM pg_control_checkpoint()),
  'atMs',(EXTRACT(EPOCH FROM clock_timestamp())*1000)::bigint,
  'statsResetMicros',(EXTRACT(EPOCH FROM stats_reset)*1000000)::bigint::text,
  'walBytes',wal_bytes::text,'lsn',pg_current_wal_lsn()::text)
FROM pg_stat_wal`;
const uint = v => typeof v==='string' && /^(?:0|[1-9][0-9]{0,19})$/.test(v);
const integer=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
function need(ok) { if (!ok) throw new Error('Inadequate or inconsistent WAL sampling evidence'); }
function position(value) {
  need(typeof value==='string'&&/^[0-9A-F]{1,8}\/[0-9A-F]{1,8}$/.test(value));
  const [hi,lo]=value.split('/');
  return (BigInt('0x'+hi)<<32n)+BigInt('0x'+lo);
}
export function describeObservedWal(samples,{system,timeline,intervalMs}) {
  need(Array.isArray(samples)&&integer(samples.length,4,30)&&uint(system)&&
    integer(timeline,1,0xffffffff)&&integer(intervalMs,1000,30000));
  const reset=samples[0]?.statsResetMicros;
  need(uint(reset)&&BigInt(reset)>0n);
  let total=0n,largest=0n,peak=0n,prev=null;
  for (const s of samples) {
    need(s?.primary===true&&s.readOnly===true&&s.system===system&&s.timeline===timeline&&
      s.statsResetMicros===reset&&uint(s.walBytes)&&integer(s.atMs,1,Number.MAX_SAFE_INTEGER)&&
      BigInt(reset)<=BigInt(s.atMs)*1000n);
    const current=position(s.lsn);
    if (prev) {
      const elapsed=s.atMs-prev.atMs;
      const delta=BigInt(s.walBytes)-BigInt(prev.walBytes);
      const displacement=current-position(prev.lsn);
      need(elapsed>=intervalMs&&elapsed<=intervalMs+5000&&delta>=0n&&displacement>=0n);
      // LSN and stats counters measure different things; retain the more
      // conservative displacement without claiming it is a future maximum.
      const growth=delta>displacement?delta:displacement;
      total+=growth;
      if (growth>largest) largest=growth;
      const rate=(growth*1000n+BigInt(elapsed-1))/BigInt(elapsed);
      if (rate>peak) peak=rate;
    }
    prev=s;
  }
  return {sampleCount:samples.length, elapsedMs:prev.atMs-samples[0].atMs,
    observedDisplacementBytes:total.toString(), observedLargestIntervalBytes:largest.toString(),
    observedPeakBytesPerSecond:peak.toString(), approvedBudget:false, authorityForMutation:false};
}

export async function collectObservedWal({read,system,timeline,intervalMs,count}) {
  need(typeof read==='function'&&integer(intervalMs,1000,30000)&&integer(count,4,30));
  const samples=[];
  for (let i=0;i<count;i++) {
    if (i>0) await pause(intervalMs);
    // Adapter must use a new bounded read-only SQL transaction for each sample;
    // never retain a PostgreSQL stats snapshot across an interval.
    samples.push(await read(WAL_SAMPLE_SQL,AbortSignal.timeout(5000)));
  }
  return describeObservedWal(samples,{system,timeline,intervalMs});
}
