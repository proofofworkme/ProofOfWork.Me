#!/usr/bin/env node
import fs from "node:fs";
import { createHash } from "node:crypto";
import path from "node:path";
import { execFileSync, spawn } from "node:child_process";
import { Duplex } from "node:stream";
import { pathToFileURL } from "node:url";
import { isDeepStrictEqual as equal } from "node:util";
import pg from "pg";
import * as preflight from "./preflight.mjs";
import { APPROVED_MAINTENANCE_PUBLICATION_BUDGET_MS, publishExpandedLiquidityReplay, readQualification, RehearsalRolledBackError } from "./publish.mjs";
import { verifyReplayDeclaration } from "./qualify.mjs";
import { openStageCustody } from "./offlock/custody.mjs";
import { detachedCommandPlan } from "./offlock/detached-cli-plan.mjs";
import { sha256, stableJson } from "./storage.mjs";
import { MAX_AMO_QUALIFICATION_BYTES, validAmoReplaySpan } from "./limits.mjs";

const hash = value => typeof value === "string" && /^[0-9a-f]{64}$/u.test(value);
const holdFile = "/run/proofofwork-search-release.hold";
const units = ["proofofwork-api.service","proofofwork-indexer-worker.service","proofofwork-api-wg.service",
  "proofofwork-api-wg.socket","proofofwork-search-index.service","proofofwork-search-index.timer"];

function requireInput(ok, reason) {
  if (!ok) throw Error(reason);
}

export function parsePublicationArgs(args) {
  const detachedModes = new Map([
    ["rehearse-detached-maintenance-locked","rehearse-maintenance-locked"],
    ["publish-detached-maintenance-locked","publish-maintenance-locked"],
    ["verify-detached-drained","verify-drained"],
  ]);
  const stockMode = detachedModes.get(args[0]);
  if (stockMode) {
    const argc = stockMode === "verify-drained" ? 7 : 9;
    const [detachedFile,detachedSha] = args.slice(argc);
    requireInput(args.length === argc + 2 && canonicalAbsolute(detachedFile) && hash(detachedSha),
      "Detached mode requires an exact ROOT_DETACHED_PLAN and ROOT_DETACHED_PLAN_SHA256");
    return {...parsePublicationArgs([stockMode,...args.slice(1,argc)]),detachedFile,detachedSha};
  }
  const [entry,sourceManifest,sourceSha,qualification,qualificationSha,receipt,holdSha,maintenancePlan,maintenanceSha] = args;
  const maintenance = entry === "rehearse-maintenance-locked" || entry === "publish-maintenance-locked";
  const locked = maintenance || entry === "rehearse-locked" || entry === "publish-locked";
  const drainedVerify = entry === "verify-drained";
  const mode = maintenance ? entry.split("-")[0] : locked ? entry.slice(0,-7) : drainedVerify ? "verify" : entry;
  const needsHold = maintenance || mode === "publish" || drainedVerify;
  requireInput(["rehearse","publish","verify"].includes(mode) && args.length === (maintenance ? 9 : needsHold ? 7 : 6) &&
    [sourceSha,qualificationSha].every(hash) && (!needsHold || hash(holdSha)) &&
    (!maintenance || hash(maintenanceSha)) &&
    [sourceManifest,qualification,receipt,...(maintenance ? [maintenancePlan] : [])].every(
      p => typeof p === "string" && path.isAbsolute(p) && path.normalize(p) === p),
    "Use MODE SOURCE_MANIFEST SOURCE_SHA256 QUALIFICATION QUAL_SHA256 NEW_RECEIPT [SEARCH_HOLD_SHA256 for publish, verify-drained or maintenance] [ROOT_PLAN ROOT_PLAN_SHA256 for maintenance]");
  return {mode,sourceManifest,sourceSha,qualification,qualificationSha,receipt,holdSha,
    ...(locked ? {locked:true} : {}), ...(drainedVerify ? {drainedVerify:true} : {}),
    ...(maintenance ? {maintenancePlan,maintenanceSha} : {})};
}

function canonicalAbsolute(p) {
  return typeof p === "string" && path.isAbsolute(p) && path.normalize(p) === p;
}

function pinned(file, digest, max, rootOnly = false, recheckTime) {
  requireInput(fs.realpathSync(file) === file, "Canonical pinned path required");
  const fd = fs.openSync(file, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK);
  try {
    const s = fs.fstatSync(fd,{bigint:true});
    requireInput(s.isFile() && s.nlink === 1n && s.size > 0n && s.size <= BigInt(max) && !(s.mode & 0o022n) &&
      (!rootOnly || (s.uid === 0n && s.gid === 0n && (s.mode & 0o777n) === 0o600n)),
      "Unexpected pinned file metadata");
    // Repeated source fences need the original file digest, never another full receipt buffer.
    const size = Number(s.size);
    const bytes = recheckTime ? undefined : Buffer.allocUnsafe(size);
    const chunk = bytes ?? Buffer.allocUnsafe(Math.min(size, 256 * 1024));
    const hasher = createHash("sha256");
    for (let offset = 0; offset < size;) {
      recheckTime?.();
      const start = bytes ? offset : 0;
      const n = fs.readSync(fd,chunk,start,Math.min(256 * 1024,size-offset),offset);
      requireInput(n > 0, "Pinned file changed");
      hasher.update(chunk.subarray(start,start+n));
      offset += n;
    }
    const now = fs.fstatSync(fd,{bigint:true});
    const current = fs.lstatSync(file,{bigint:true});
    requireInput(s.dev === current.dev && s.ino === current.ino && now.size === s.size && current.size === s.size &&
      s.ctimeNs === now.ctimeNs && s.ctimeNs === current.ctimeNs && s.mtimeNs === now.mtimeNs &&
      hasher.digest("hex") === digest, "Pinned file changed");
    return bytes;
  } finally { fs.closeSync(fd); }
}

export function maintenanceAuthorization(value, {mode,sourceSha,qualificationSha,holdSha}, q, now=Date.now()) {
  const expectedKeys = ["format","mode","sourceCommit","sourceTree","sourceManifestSha256","qualificationSha256",
    "searchHoldSha256","databaseSystemIdentifier","budgetMs","notBeforeMs","notAfterMs","ownerApprovalMessageId"].sort();
  requireInput(value && equal(Object.keys(value).sort(),expectedKeys) &&
    value.format === "pow-amo-bounded-maintenance-v1" && value.mode === mode && ["rehearse","publish"].includes(mode) &&
    value.sourceCommit === q.sourceBinding.sourceCommit && value.sourceTree === q.sourceBinding.sourceTree &&
    value.sourceManifestSha256 === sourceSha && value.qualificationSha256 === qualificationSha &&
    value.searchHoldSha256 === holdSha && value.databaseSystemIdentifier === q.databaseIdentity.systemIdentifier &&
    value.budgetMs === APPROVED_MAINTENANCE_PUBLICATION_BUDGET_MS &&
    Number.isSafeInteger(value.notBeforeMs) && Number.isSafeInteger(value.notAfterMs) &&
    value.notBeforeMs <= now && value.notAfterMs >= now+value.budgetMs &&
    value.notAfterMs-value.notBeforeMs <= 6*3600_000 &&
    typeof value.ownerApprovalMessageId === "string" && /^Sentinel_[a-f0-9]{32}$/u.test(value.ownerApprovalMessageId),
    "Exact current maintenance authorization required");
  return value.budgetMs;
}
function protectedControlBytes(f,digest,max,expectedName) {
  requireInput(process.getuid() === 0 && process.getgid() === 0 &&
    f.startsWith("/var/lib/proofofwork/amo-standby/") && path.basename(f) === expectedName,
    "Root-protected native control file required");
  const s=fs.lstatSync(f);
  requireInput(s.isFile() && s.uid === 0 && s.gid === 0 && (s.mode&0o777) === 0o600, "Maintenance plan custody differs");
  for (let p=path.dirname(f);;p=path.dirname(p)) {
    const t=fs.lstatSync(p);
    requireInput(t.isDirectory() && t.uid===0 && !(t.mode&0o022), "Maintenance plan parent custody differs");
    if (path.dirname(p)===p) break;
  }
  return pinned(f,digest,max,true);
}
function protectedMaintenance(a,q) {
  const plan=JSON.parse(protectedControlBytes(a.maintenancePlan,a.maintenanceSha,65536,
    "bounded-maintenance-"+a.mode+".json"));
  return {budgetMs:maintenanceAuthorization(plan,a,q),deadlineMs:plan.notAfterMs};
}

function receiptFile(name,value) {
  const dir = path.dirname(name);
  requireInput(fs.realpathSync(dir) === dir, "Use a canonical on-host receipt directory");
  for (let parent = dir;;parent = path.dirname(parent)) {
    const info = fs.statSync(parent);
    const stickyTmp = parent === "/tmp" && info.uid === 0 && (info.mode & 0o1000);
    requireInput((info.uid === 0 || info.uid === process.getuid()) && (!(info.mode & 0o022) || stickyTmp) &&
      (parent !== dir || !(info.mode & 0o022)), "Use a private on-host receipt directory");
    if (parent === path.dirname(parent)) break;
  }
  const fd = fs.openSync(name,fs.constants.O_WRONLY | fs.constants.O_CREAT | fs.constants.O_EXCL | fs.constants.O_NOFOLLOW,0o600);
  try { fs.writeFileSync(fd,JSON.stringify(value,null,2)+"\n"); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
  const d = fs.openSync(dir,fs.constants.O_RDONLY | fs.constants.O_DIRECTORY);
  try { fs.fsyncSync(d); } finally { fs.closeSync(d); }
}

function ensureDrained(holdSha, sourceCommit, checkUnits = true) {
  requireInput(fs.lstatSync(holdFile).uid === 0, "Search hold ownership changed");
  const hold = JSON.parse(pinned(holdFile,holdSha,65536));
  requireInput(typeof hold.releaseId === "string" && hold.releaseId.split("-")[0] === sourceCommit.slice(0,12),
    "Search hold belongs to a different source");
  if (!checkUnits) return;
  for (const unit of units) {
    const fields = execFileSync("/usr/bin/systemctl",["show","--property=LoadState,ActiveState",unit],
      {encoding:"utf8",timeout:4000,maxBuffer:4096}).trim().split("\n");
    requireInput(fields.includes("LoadState=loaded") && fields.includes("ActiveState=inactive"),"Runtime has not been drained: "+unit);
  }
}

function historicalParent(plan, {historical,fresh,q,frames}) {
  const h=plan.historical, prefix=q.revalidatedPrefix;
  requireInput(h && prefix && h.qualificationSha256===historical.qualificationSha256 &&
    h.qualificationSha256===prefix.qualificationSha256 &&
    h.sourceManifestSha256===historical.sourceManifestSha256 &&
    h.sourceManifestSha256===prefix.sourceManifestSha256 && h.invocationId===prefix.invocationId &&
    historical.databaseIdentitySha256===fresh.databaseIdentitySha256,
    "Detached history is not the independently revalidated qualification prefix");
  const name="qualification-"+h.slot+".json";
  const f=h.qualification;
  const old=readQualification(protectedControlBytes(f,h.qualificationSha256,MAX_AMO_QUALIFICATION_BYTES,name),h.qualificationSha256);
  const firstHeight=old.blocks[0].height;
  requireInput(old.sourceBinding.sourceManifestSha256===h.sourceManifestSha256 &&
    old.sourceBinding.sourceCommit===prefix.sourceCommit && equal(old.tip,prefix.tip) &&
    equal(old.anchor,q.anchor) && equal(old.databaseIdentity,q.databaseIdentity) &&
    frames.every(frame=>{
      const b=old.blocks[frame.height-firstHeight];
      return b?.height===frame.height && b.hash===frame.blockHash && b.previousBlockHash===frame.previousBlockHash &&
        b.currentMainRowSha256===frame.oldRowSha256 && b.newNativeSha256===frame.nativeSha256 && b.newNativeBytes===frame.nativeBytes;
    }), "Detached historical frames differ from the verified parent");
  requireInput(preflight.readMatchedReplayJournal(h.unit,h.invocationId,old).receiptSha256===h.qualificationSha256,
    "Detached historical qualification journal digest differs");
  return true;
}

function protectedDetached(a,q,maintenance) {
  const readPlan = () => detachedCommandPlan(JSON.parse(protectedControlBytes(a.detachedFile,a.detachedSha,
    65536,"detached-command-"+a.mode+".json")),a,q);
  const plan=readPlan();
  requireInput(a.mode==="verify" || (maintenance && plan.notAfterMs>=maintenance.deadlineMs),
    "Detached plan cannot expire during the permitted writer window");
  const source={detachedReadOnly:true,qualificationSha256:a.qualificationSha,sourceManifestSha256:a.sourceSha,
    databaseIdentitySha256:sha256(stableJson(q.databaseIdentity)+"\n")};
  const custody=openStageCustody({root:plan.stageRoot,manifestSha256:plan.stageManifestSha256,source,
    authorizationEvidenceSha256:plan.authorizationEvidenceSha256,verifyParentQualification:args=>historicalParent(plan,args)});
  let checkedUnits=0;
  const corroborate=()=>{
    requireInput(Date.now()<plan.notAfterMs,"Detached command authorization expired");
    readPlan();
    ensureDrained(a.holdSha,q.sourceBinding.sourceCommit);
    checkedUnits=Date.now();
  };
  return {kind:"detached-native-chunks-v1",source,corroborate,preflight:async qualified=>{
    corroborate();
    return await custody.preflight(qualified);
  },...(a.mode==="verify"?{}:{readFrame:custody.readFrame,guard:async tip=>{
    requireInput(equal(tip,q.tip) && Date.now()<plan.notAfterMs,"Detached writer checkpoint or deadline differs");
    if (Date.now()-checkedUnits>=2000) corroborate();
    else ensureDrained(a.holdSha,q.sourceBinding.sourceCommit,false);
    return true;
  }})};
}

// Tunnels PostgreSQL wire bytes through a process running under the postgres
// Unix identity. The supervisor retains private evidence and Core credentials.
// The relay can connect only to this machine's PostgreSQL Unix socket.
const relay = `use strict; use warnings; use IO::Socket::UNIX;
  my ($port)=@ARGV; die "invalid port" unless $port =~ /\\A[1-9][0-9]{0,4}\\z/ && $port<=65535;
  my $s=IO::Socket::UNIX->new(Peer => "/var/run/postgresql/.s.PGSQL.$port") or die "postgres socket unavailable";
  my $pid=fork(); die "cannot fork" unless defined $pid;
  my ($in,$out)=$pid ? (\\*STDIN,$s) : ($s,\\*STDOUT);
  while (1) { my $n=sysread($in,my $buf,65536); die "relay read" unless defined $n; last if !$n;
    for (my $offset=0;$offset<$n;) { my $w=syswrite($out,$buf,$n-$offset,$offset); die "relay write" unless $w; $offset+=$w; } }
  if ($pid) { shutdown($s,1); waitpid($pid,0); }`;

function postgresSocketIdentity(port) {
  const owner = Number(execFileSync("/usr/bin/id",["-u","postgres"],{timeout:2000,encoding:"utf8"}).trim());
  const stat = fs.lstatSync("/var/run/postgresql/.s.PGSQL."+port,{bigint:true});
  requireInput(Number.isSafeInteger(owner) && stat.isSocket() && stat.uid === BigInt(owner), "PostgreSQL socket identity differs");
  return [stat.dev, stat.ino, stat.uid, stat.mode, stat.ctimeNs];
}

function startPostgresPeer(program, port) {
  requireInput(process.getuid() === 0, "Run with the established on-host postgres peer supervisor");
  postgresSocketIdentity(port);
  return spawn("/usr/bin/sudo",["-n","-u","postgres","--","/usr/bin/perl","-e",program,String(port)],
    {stdio:["pipe","pipe","inherit"],env:{PATH:"/usr/bin:/bin",LANG:"C"}});
}

export function publicationPeerClient(database, port, startRelay = startPostgresPeer) {
  requireInput(Number.isInteger(port) && port > 0 && port <= 65535 && /^[A-Za-z_][A-Za-z0-9_-]{0,62}$/u.test(database),
    "Invalid qualified postgres peer endpoint");
  const child = startRelay(relay,port);
  const stream = Duplex.from({writable:child.stdin,readable:child.stdout});
  child.on("error", error => stream.destroy(error));
  stream.setNoDelay = () => {};
  stream.connect = () => queueMicrotask(()=>stream.emit("connect"));
  return new pg.Client({stream,host:"/var/run/postgresql",port,user:"postgres",database,ssl:false,
    application_name:"amo-expanded-native-publication",connectionTimeoutMillis:5000,
    options:"-c search_path=pg_catalog,pg_temp -c timezone=UTC"});
}

export async function checkRawQualification(q, evidence, checkTime = () => {}) {
  requireInput(equal(verifyReplayDeclaration(await evidence.readDeclarationEvidence()),q.declaration),
    "Current declaration bytes, prevout or indexed position differ");
  const checkBlock = async block => {
    checkTime();
    const hex = await evidence.readRawBlock(block.hash);
    requireInput(typeof hex === "string" && Number.isSafeInteger(block.rawBlockBytes) &&
      block.rawBlockBytes > 0 && block.rawBlockBytes <= 4_000_000 && hex.length === 2 * block.rawBlockBytes &&
      /^[0-9a-f]+$/u.test(hex) && sha256(Buffer.from(hex, "hex")) === block.rawBlockSha256,
      "Qualified Core block bytes differ at " + block.height);
  };
  // The RPC caps each encoded response at 9 MB. Finish both reads before starting another pair or reporting an error.
  for (let index = 0; index < q.blocks.length; index += 2) {
    const pair = await Promise.allSettled(q.blocks.slice(index, index + 2).map(checkBlock));
    for (const result of pair) if (result.status === "rejected") throw result.reason;
  }
}

// The supervisor must prove exact Core/index alignment immediately before
// draining. Once held, it is safe for Core to extend the original branch
// while the index cannot accept those descendants. Skipping a new *indexed*
// frame is never safe and this implementation fails closed on it.
export async function readDrainedCanonicalPrefix(tip,{verifyDrained,readIndexTip,readCoreTip,readCanonicalHash}) {
  await verifyDrained();
  requireInput(equal(await readIndexTip(),tip),"drained index checkpoint differs");
  const core=await readCoreTip();
  requireInput(core.height>=tip.height && await readCanonicalHash(tip.height)===tip.hash,
    "drained canonical prefix changed");
  return core;
}

// Raw/source checks need only bounded per-block commitments. Drop the decoded body here;
// the publisher independently reopens the original pinned bytes for its economic and SQL checks.
export function readPublicationControls(bytes, digest) {
  const q = readQualification(bytes,digest);
  const blocks = q.blocks.map(({hash,rawBlockBytes,rawBlockSha256}) => ({hash,rawBlockBytes,rawBlockSha256}));
  return {declaration:q.declaration,sourceBinding:q.sourceBinding,databaseIdentity:q.databaseIdentity,tip:q.tip,blocks};
}

export async function main(argv) {
  const a = parsePublicationArgs(argv);
  const bytes = pinned(a.qualification,a.qualificationSha,MAX_AMO_QUALIFICATION_BYTES);
  const q = readPublicationControls(bytes,a.qualificationSha);
  requireInput(q.sourceBinding?.sourceManifestSha256 === a.sourceSha && Array.isArray(q.blocks) && validAmoReplaySpan(q.blocks.length),
    "Qualification source manifest or range differs");
  const maintenance = a.maintenancePlan ? protectedMaintenance(a,q) : undefined;
  const maintenanceBudgetMs = maintenance?.budgetMs;
  if (maintenanceBudgetMs !== undefined || a.detachedFile) ensureDrained(a.holdSha,q.sourceBinding.sourceCommit);
  const detachedPlan=a.detachedFile ? protectedDetached(a,q,maintenance) : undefined;
  const read = preflight.databaseClient(process.env);
  const rpc = preflight.coreRpc(process.env);

  const intent = {mode:a.mode,qualificationSha256:a.qualificationSha,sourceManifestSha256:a.sourceSha,
    sourceCommit:q.sourceBinding.sourceCommit,tip:q.tip,
    ...(a.locked || a.drainedVerify ? {checkpointPolicy:"drained-canonical-prefix-v1"} : {}),
    ...(maintenanceBudgetMs !== undefined ? {maintenanceBudgetMs,maintenancePlanSha256:a.maintenanceSha} : {}),
    ...(detachedPlan ? {detachedPlanSha256:a.detachedSha} : {})};
  requireInput(!fs.existsSync(a.receipt+".result.json"), "Terminal receipt path already exists");
  receiptFile(a.receipt,{...intent,status:"started",committed:"unverified"});
  let admin;
  let outcome;
  try {
    const port = Number(read.connectionParameters.port);
    requireInput(port === q.databaseIdentity.port, "Qualified socket port differs");
    const socketIdentity = postgresSocketIdentity(port);
    admin = publicationPeerClient(q.databaseIdentity.databaseName,port);
    // A server-enforced rehearsal deadline can close the idle peer during an external check.
    let peerError;
    if (a.mode === "rehearse" || maintenance) admin.on("error", error => { peerError = error; });
    await read.connect(); await admin.connect();
    const peer = await admin.query("SELECT session_user='postgres' AND inet_server_addr() IS NULL AS local_admin");
    requireInput(peer.rows[0]?.local_admin === true,"Local peer administrator required");
    const readIdentity = () => preflight.readDatabaseIdentity(read,api => preflight.readPeerDatabaseIdentity(admin,api));
    requireInput(equal(await readIdentity(),q.databaseIdentity),"Read session identity changed");
    const e = preflight.replayEvidence({client:read,freshClient:read,rpc});
    async function readCoreForFixedPrefix() {
      const core = await rpc("getblockchaininfo",[]);
      requireInput(core?.chain === "main" && core.initialblockdownload === false &&
        Number.isSafeInteger(core.blocks) && core.blocks >= q.tip.height && core.headers === core.blocks &&
        hash(core.bestblockhash), "Core mainnet head is not synchronized");
      return {height:core.blocks,hash:core.bestblockhash};
    }
    const drained = () => readDrainedCanonicalPrefix(q.tip,{
      verifyDrained:()=>ensureDrained(a.holdSha,q.sourceBinding.sourceCommit),
      readIndexTip:()=>preflight.readIndexTip(read),readCoreTip:readCoreForFixedPrefix,readCanonicalHash:e.readCanonicalHash,
    });
    const readTip=a.drainedVerify ? drained : a.locked && (a.mode==="publish" || maintenanceBudgetMs !== undefined) ? async () => {
      await drained();
      return q.tip; // the exact drained index prefix above, not the live Core head
    } : e.readTip;
    const verifySource = async (expected, checkTime = () => {}) => {
      detachedPlan?.corroborate();
      if (peerError) throw peerError;
      pinned(a.qualification,a.qualificationSha,MAX_AMO_QUALIFICATION_BYTES,false,checkTime);
      requireInput(equal(postgresSocketIdentity(port),socketIdentity) &&
        equal(await readIdentity(),q.databaseIdentity), "Live database backend or socket changed");
      if (a.mode === "publish" || a.drainedVerify || maintenanceBudgetMs !== undefined) ensureDrained(a.holdSha,expected.sourceCommit);
      await checkRawQualification(q,e,checkTime);
      return await preflight.verifySourceBinding(a.sourceManifest,a.sourceSha,expected,
        a.mode === "rehearse" ? "active" : "composed");
    };
    outcome = await publishExpandedLiquidityReplay({client:admin,qualificationBytes:bytes,qualificationSha256:a.qualificationSha,
      readTip,readCanonicalHash:e.readCanonicalHash,verifySource,mode:a.mode,maintenanceBudgetMs,maintenanceDeadlineMs:maintenance?.deadlineMs,detachedPlan,
      ...(a.locked ? {readLockedCoreTip:readCoreForFixedPrefix, readLockedIndexTip:preflight.readIndexTip} : {})});
    if (peerError) {
      outcome = undefined;
      if (a.mode === "rehearse") throw new RehearsalRolledBackError(peerError);
      throw new Error("AMO maintenance publication outcome needs independent verification", {cause:peerError});
    }
    receiptFile(a.receipt+".result.json",{...intent,...outcome});
    console.log(JSON.stringify(outcome));
  } catch (error) {
    if (!outcome) receiptFile(a.receipt+".result.json",{...intent,status:"unsuccessful",
      committed:error instanceof RehearsalRolledBackError ? false : "unverified",verifyWithQualificationSha256:a.qualificationSha});
    throw error;
  } finally { await Promise.allSettled([admin?.end(),read.end()]); }
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  main(process.argv.slice(2)).catch(error => {
    console.error("AMO replay publication:",String(error.message).replace(/postgres(?:ql)?:\/\/\S+/giu,"[database]"));
    process.exitCode=1;
  });
}
