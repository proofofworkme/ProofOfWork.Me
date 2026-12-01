/** Read-only header/capacity census. Never a replay, native-byte proof or release permit. */
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {statfsSync, realpathSync} from "node:fs";
import {hostname} from "node:os";
import {pathToFileURL} from "node:url";
import {MAX_AMO_REPLAY_BLOCKS, MAX_AMO_NATIVE_BYTES} from "./limits.mjs";

export const FIRST_HEIGHT = 977230;
const GIB = 1024 ** 3;
const integer = n => Number.isSafeInteger(n) && n >= 0;
const hash = s => typeof s === "string" && /^[0-9a-f]{64}$/u.test(s);
const equalTip = (a,b) => a?.height === b?.height && a?.hash === b?.hash;

export function censusSql(tip) {
  assert(integer(tip?.height) && tip.height >= FIRST_HEIGHT && tip.height < FIRST_HEIGHT + 10000 && hash(tip.hash), "bounded mainnet checkpoint required");
  return `BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL lock_timeout='500ms';
SET LOCAL statement_timeout='4s';
SET LOCAL temp_file_limit='0';
SET LOCAL work_mem='4MB';
SET LOCAL max_parallel_workers_per_gather=0;
WITH selected AS MATERIALIZED (
 SELECT t.block_height, CASE WHEN a.payload->>'bytes' ~ '^[0-9]{1,9}$' THEN (a.payload->>'bytes')::bigint END AS n,
  t.complete AND t.block_atomic AND t.fee_once AND t.invalid_zero AND
  t.payload#>>'{__powNativeStorage,sha256}'=a.payload->>'sha256' AS valid
 FROM proof_indexer.work_amo_block_transitions t
 JOIN proof_indexer.blocks b ON b.network=t.network AND b.height=t.block_height AND b.block_hash=t.block_hash AND b.canonical
 JOIN proof_indexer.work_transition_archive_v1 a ON a.network=t.network AND a.block_height=t.block_height AND a.block_hash=t.block_hash
 WHERE t.network='livenet' AND t.block_height BETWEEN ${FIRST_HEIGHT} AND ${tip.height} AND t.payload ? '__powNativeStorage'
), tip AS (
 SELECT b.height,b.block_hash
 FROM proof_indexer.meta r JOIN proof_indexer.blocks b ON b.network='livenet' AND b.canonical
  AND b.height=(r.value->>'indexedThroughBlock')::int AND b.block_hash=r.value->>'indexedThroughBlockHash'
 WHERE r.key='canonical:rebuild' AND r.value->'complete'='true'::jsonb AND r.value->>'status'='complete'
  AND r.value->'active'='false'::jsonb AND r.value->>'network'='livenet'
  AND b.height=${tip.height} AND b.block_hash='${tip.hash}'
  AND NOT pg_is_in_recovery() AND current_setting('data_directory')='/var/lib/postgresql/16/main'
  AND b.height=(SELECT max(height) FROM proof_indexer.blocks WHERE network='livenet' AND canonical)
  AND b.height=(SELECT max(block_height) FROM proof_indexer.work_amo_block_transitions WHERE network='livenet')
  AND NOT EXISTS(SELECT 1 FROM proof_indexer.meta WHERE key='canonical:fault' AND value IS DISTINCT FROM 'null'::jsonb)
)
SELECT json_build_object(
 'database',current_database(),'sessionUser',session_user,'currentUser',current_user,
 'readOnly',current_setting('transaction_read_only'),'tempFileLimit',current_setting('temp_file_limit'),
 'tip',(SELECT json_build_object('height',height,'hash',block_hash) FROM tip),
 'expected',${tip.height}-977229,'observed',count(*),'distinctHeights',count(DISTINCT block_height),
 'validRows',count(*) FILTER(WHERE valid AND n>0),'nativeBytes',sum(n),'maxFrameBytes',max(n))
FROM selected;
ROLLBACK;`;
}

export function summarizeCapacity({opening,closing,headers,volumes,observedAt}) {
  assert(hash(opening?.hash) && integer(opening?.height) && opening.height >= FIRST_HEIGHT, "invalid Core checkpoint");
  assert(equalTip(opening,closing) && equalTip(closing,headers?.tip), "Core/index checkpoint changed");
  assert(headers.database === "proof_indexer" && headers.sessionUser === "postgres" && headers.currentUser === "postgres" &&
    headers.readOnly === "on" && headers.tempFileLimit === "0", "read-only zero-spill administrative census required");
  const frames = closing.height - FIRST_HEIGHT + 1;
  assert([headers.expected,headers.observed,headers.distinctHeights,headers.validRows].every(n=>n===frames), "canonical header coverage incomplete");
  assert(integer(headers.nativeBytes) && headers.nativeBytes>0 && integer(headers.maxFrameBytes) && headers.maxFrameBytes>0 &&
    headers.maxFrameBytes<=128*1024**2 && headers.nativeBytes>=frames && headers.nativeBytes<=frames*headers.maxFrameBytes,
    "invalid native header byte totals");
  for (const volume of [volumes?.data,volumes?.wal]) assert(volume &&
    [volume.totalBytes,volume.availableBytes,volume.freeInodes].every(integer) && volume.totalBytes>0 &&
    volume.availableBytes<=volume.totalBytes && typeof volume.path==="string" && volume.path.startsWith("/"), "invalid filesystem observation");
  assert(typeof observedAt === "string" && Number.isFinite(Date.parse(observedAt)), "dated observation required");
  return {
    format:"work-amo-readonly-capacity-observation-v1",observedAt,checkpoint:closing,frames,headers,volumes,
    logical:{maximumFrames:MAX_AMO_REPLAY_BLOCKS,lastHeight:FIRST_HEIGHT+MAX_AMO_REPLAY_BLOCKS-1,
      remainingFrames:MAX_AMO_REPLAY_BLOCKS-frames,maximumNativeBytes:MAX_AMO_NATIVE_BYTES,
      incumbentHeadroomBytes:MAX_AMO_NATIVE_BYTES-headers.nativeBytes,
      incumbentWithinBounds:frames<=MAX_AMO_REPLAY_BLOCKS && headers.nativeBytes<MAX_AMO_NATIVE_BYTES,
      proposedNativeBytes:null,proposedMeasured:false},
    physical:{dataTenPercentFloor:Math.ceil(volumes.data.totalBytes/10),walFloor:22*GIB,
      dataAvailableAboveTenPercent:volumes.data.availableBytes-Math.ceil(volumes.data.totalBytes/10),
      walAvailableAbove22GiB:volumes.wal.availableBytes-22*GIB,
      additionalCheckpointHotColdTempReservesMeasured:false},
    headerCensusOnly:true,physicalCapacityVerified:false,publicationAuthority:false
  };
}

export async function observeCapacity({readCore,readHeaders,readVolumes,now=()=>new Date().toISOString()}) {
  const opening=await readCore();
  const headers=await readHeaders(censusSql(opening));
  const volumes=await readVolumes();
  const closing=await readCore();
  return summarizeCapacity({opening,closing,headers,volumes,observedAt:now()});
}

function main() {
  assert.deepEqual(process.argv.slice(2),["--read-only"]);
  assert(process.getuid()===0 && hostname().split(".")[0]==="pow-bitcoin-01", "Node host administrator required");
  const env={PATH:"/usr/local/bin:/usr/bin:/bin",LC_ALL:"C",TZ:"UTC"};
  const readCore=()=>{
    const value=JSON.parse(execFileSync("/usr/bin/timeout",["7s","bitcoin-cli","-conf=/etc/bitcoin/bitcoin.conf","getblockchaininfo"],
      {env,encoding:"utf8",timeout:8000,maxBuffer:65536,stdio:["ignore","pipe","pipe"]}));
    assert(value.chain==="main" && value.initialblockdownload===false && value.blocks===value.headers);
    return {height:value.blocks,hash:value.bestblockhash};
  };
  const readHeaders=sql=>JSON.parse(execFileSync("/usr/sbin/runuser",["-u","postgres","--","/usr/bin/psql","-X","-w","-Atq",
    "-v","ON_ERROR_STOP=1","-h","/var/run/postgresql","-p","5432","-d","proof_indexer"],
    {input:sql,env:{...env,PGOPTIONS:"-c default_transaction_read_only=on -c search_path=pg_catalog,pg_temp -c statement_timeout=4000 -c temp_file_limit=0"},
      encoding:"utf8",timeout:15000,maxBuffer:65536,stdio:["pipe","pipe","pipe"]}).trim());
  const volume=path=>{
    const canonical=realpathSync(path), s=statfsSync(canonical,{bigint:true});
    const exact=n=>{assert(n>=0n && n<=BigInt(Number.MAX_SAFE_INTEGER));return Number(n);};
    return {path:canonical,totalBytes:exact(s.blocks*s.bsize),availableBytes:exact(s.bavail*s.bsize),freeInodes:exact(s.ffree)};
  };
  return observeCapacity({readCore,readHeaders,readVolumes:()=>({data:volume("/data"),wal:volume("/var/lib/postgresql/16/main/pg_wal")})});
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) main().then(x=>console.log(JSON.stringify(x))).catch(()=>{
  console.error("AMO read-only capacity observation refused; no admission established");process.exitCode=1;
});
