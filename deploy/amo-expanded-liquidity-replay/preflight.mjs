#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { isBuiltin } from "node:module";
import { isDeepStrictEqual as equal } from "node:util";
import { fileURLToPath, pathToFileURL } from "node:url";
import { Transaction } from "bitcoinjs-lib";
import pg from "pg";
export {captureGeneration} from "./physical-generation.mjs";
import { exactTip, hydrateRawTransaction } from "../work-batch-activation/probe.mjs";
import { boundedJsonResponse, readDatabaseIdentity as bindPeerSession, RESOURCE_LIMITS } from "../work-batch-replay/preflight.mjs";
import { nativeTransitionStorageContractReady, nativeTransitionStorageContractSql } from "../../server/db/native-transition-storage.mjs";
import { MAX_GOVERNED_ROWS_PER_BLOCK, GOVERNED_RELATIONAL_BINDINGS_SQL, readRelationalEvidence } from "./relations.mjs";
import { DECLARATION_PINS, qualifyExpandedLiquidityReplay, verifyReplayDeclaration } from "./qualify.mjs";
import { readQualification } from "./publish.mjs";
import { verifyPrefixSourceBridge } from "./prefix-source-bridge.mjs";
import { encodeAmoQualification, MAX_AMO_REPLAY_BLOCKS, MAX_AMO_NATIVE_BYTES, MAX_AMO_NATIVE_READ_BYTES, MAX_AMO_QUALIFICATION_BYTES, validAmoReplaySpan } from "./limits.mjs";

const repository = fileURLToPath(new URL("../../", import.meta.url)).replace(/\/$/, "");
const baselineCommit = "2084747c3f8c2a9928b0698254641b312edf1d1d";
const firstCandidate = "9c77adea1bc3860828b0c2556b717803df1811c7";
const rawReplay = "server/work-amo-v5-raw.mjs";
// These consumers authenticate the selected and original native generations.
const runtimeEntries = [rawReplay, "server/db/native-transition-storage.mjs", "server/db/permission-reader.mjs",
  "server/db/work-batch-reader.mjs", "server/db/work-mail-batch-reader.mjs"];
const activeRoot = "/opt/proofofwork-api";
const format = "work-amo-expanded-liquidity-replay-sources-v1";
const sha = data => createHash("sha256").update(data).digest("hex");
const hash = value => typeof value === "string" && /^[a-f0-9]{64}$/u.test(value);
function check(condition, code) { if (!condition) throw new Error(code); }
const digest = data => sha(JSON.stringify(data));
const sorted = map => Object.fromEntries([...map.entries()].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0));

function regularBytes(file, maximum) {
  check(path.isAbsolute(file) && fs.realpathSync(file) === file, "source path is not canonical");
  const fd = fs.openSync(file, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK);
  try {
    const before = fs.fstatSync(fd, { bigint: true });
    check(before.isFile() && before.size <= BigInt(maximum), "source file exceeds bound");
    const bytes = fs.readFileSync(fd);
    const after = fs.fstatSync(fd, { bigint: true });
    check(BigInt(bytes.length) === before.size && after.ctimeNs === before.ctimeNs &&
      after.ino === fs.lstatSync(file, { bigint: true }).ino, "source changed while reading");
    return bytes;
  } finally { fs.closeSync(fd); }
}
const git = (...args) => execFileSync("/usr/bin/git", ["--no-optional-locks", "--no-replace-objects", "-C", repository, ...args],
  { timeout: 20000, maxBuffer: 8 * 1024 * 1024, stdio: ["ignore", "pipe", "pipe"] });
const revision = ref => git("rev-parse", "--verify", ref).toString().trim();
function gitDigest(ref, name) {
  if (!git("ls-tree", ref, "--", name).length) return null;
  return sha(git("show", ref + ":" + name));
}

const dependencyCache = new Map();
function staticSpecifiers(bytes, id) {
  if (!dependencyCache.has(id)) {
    // Ask Node's own ES module parser for static imports/re-exports without
    // executing either stage. Scope admits no dynamic module resolution.
    check(!/\b(?:require|import)(?:\s|\/\*[\s\S]*?\*\/|\/\/[^\n]*\n)*\(/u.test(bytes.toString("utf8")),
      "dynamic module dependency outside replay scope");
    const probe = "const vm=require('node:vm'),fs=require('node:fs');" +
      "process.stdout.write(JSON.stringify(new vm.SourceTextModule(fs.readFileSync(0,'utf8')).dependencySpecifiers))";
    const raw = execFileSync(process.execPath, ["--experimental-vm-modules","-e",probe], {
      input:bytes, timeout:10000, maxBuffer:1024*1024, env:{}, stdio:["pipe","pipe","pipe"],
    });
    dependencyCache.set(id, JSON.parse(raw));
  }
  return dependencyCache.get(id);
}
export function sourceClosure(root, entry) {
  const files = new Map(), imports = new Map(), pending = Array.isArray(entry) ? [...entry] : [entry];
  while (pending.length) {
    const name = pending.pop();
    if (files.has(name)) continue;
    check(files.size < 256 && !name.startsWith("..") && !path.isAbsolute(name), "source closure invalid");
    const bytes = regularBytes(path.join(root, name), 4 * 1024 * 1024);
    const id = sha(bytes);
    files.set(name, id);
    for (const specifier of staticSpecifiers(bytes, id)) {
      if (isBuiltin(specifier)) continue;
      if (specifier.startsWith(".")) {
        check(specifier.endsWith(".mjs") && !/[%?#\\]/u.test(specifier), "unexpected first-party dependency");
        pending.push(path.normalize(path.join(path.dirname(name), specifier)));
      } else {
        check(["bitcoinjs-lib", "@bitcoinerlab/secp256k1"].includes(specifier), "unexpected external replay import");
        imports.set(name + ":" + specifier, [path.dirname(path.join(root, name)), specifier]);
      }
    }
  }
  return { files, imports };
}

// Hash installed bytes, including both ESM/CJS entrypoints and transitive packages.
// A lockfile alone cannot identify a modified installed module.
function packageRoot(directory, name) {
  check(/^(?:@[a-z0-9][-a-z0-9.]*\/)?[a-z0-9][-a-z0-9.]*$/u.test(name), "invalid dependency name");
  for (let current = directory;; current = path.dirname(current)) {
    const dir = path.join(current, "node_modules", name);
    if (fs.existsSync(path.join(dir, "package.json"))) return fs.realpathSync(dir);
    if (current === path.dirname(current)) return null;
  }
}
function installedDependencyInventory(requests) {
  const packages = new Map(), resolved = new Map();
  let count = 0, bytes = 0;
  function visit(dir) {
    if (packages.has(dir)) return;
    check(packages.size < 128, "installed dependency count exceeds bound");
    const pkg = JSON.parse(regularBytes(path.join(dir, "package.json"), 1024 * 1024));
    const files = new Map();
    function walk(subdir) {
      for (const item of fs.readdirSync(path.join(dir, subdir), { withFileTypes: true })) {
        if (item.name === "node_modules") continue;
        const relative = path.join(subdir, item.name);
        if (item.isDirectory()) walk(relative);
        else {
          check(item.isFile() && ++count <= 20000, "invalid installed dependency file");
          const data = regularBytes(path.join(dir, relative), 32 * 1024 * 1024);
          bytes += data.length;
          check(bytes <= 256 * 1024 * 1024, "installed dependency byte ceiling");
          files.set(relative, sha(data));
        }
      }
    }
    walk("");
    packages.set(dir, digest(sorted(files)));
    for (const name of Object.keys({ ...pkg.dependencies, ...pkg.peerDependencies, ...pkg.optionalDependencies }).sort()) {
      const resolvedDir = packageRoot(dir, name);
      if (resolvedDir) visit(resolvedDir);
      else check(pkg.optionalDependencies?.[name] || pkg.peerDependenciesMeta?.[name]?.optional === true, "installed dependency missing");
      resolved.set(path.join(dir, "node_modules", name), resolvedDir);
    }
  }
  for (const [source, name] of requests) {
    const dir = packageRoot(source, name);
    check(dir, "replay package unavailable");
    visit(dir);
    resolved.set(path.join(source, "node_modules", name), dir);
  }
  return { packages: sorted(packages), resolutions: sorted(resolved) };
}

export function installedDependencies(requests) {
  return digest(installedDependencyInventory(requests));
}

function replayDependencyEvidence(repo,baselineRoot,candidateRoot,closures) {
  const roots=[repo,baselineRoot,candidateRoot];
  const requests=[...closures.flatMap(closure=>[...closure.imports.values()]),
    [path.join(repo,"deploy/amo-expanded-liquidity-replay"),"pg"]];
  const locks=roots.map(root=>({
    lock:sha(regularBytes(path.join(root,"package-lock.json"),8*1024*1024)),
    installed:sha(regularBytes(fs.realpathSync(path.join(root,"node_modules/.package-lock.json")),8*1024*1024)),
  }));
  const runtime={locks,node:sha(regularBytes(fs.realpathSync(process.execPath),256*1024*1024)),versions:process.versions};
  const inventory=installedDependencyInventory(requests);
  const normalized=normalizeDependencyInventory(inventory,roots);
  return { pathSha256:digest({...runtime,installed:digest(inventory)}),
    contentSha256:digest({...runtime,installed:digest(normalized)}) };
}

// Names outside the three authenticated checkout roots retain their full
// identities. Do not normalize package/file paths from a different active tree.
export function normalizeDependencyInventory(inventory,roots) {
  check(Array.isArray(roots) && roots.length===3 && new Set(roots).size===3 &&
    roots.every(root=>typeof root==="string" && root!=="/" && path.isAbsolute(root) && path.normalize(root)===root),
    "explicit distinct absolute dependency roots required");
  const canon=v=>{
    if(v===null) return null;
    check(typeof v==="string" && path.isAbsolute(v),"non-absolute installed dependency identity");
    const matches=roots.map((root,i)=>({root,i})).filter(({root})=>v===root||v.startsWith(root+"/"));
    check(matches.length<=1,"ambiguous dependency mount identity");
    const r=matches[0];
    return r ? "checked-root-"+r.i+v.slice(r.root.length) : v;
  };
  const rename=(rows,value)=>{
    const out=new Map();
    for(const [k,v] of Object.entries(rows)){
      const key=canon(k);check(!out.has(key),"normalized dependency resolution alias");
      out.set(key,value(v));
    }
    return sorted(out);
  };
  return {packages:rename(inventory.packages,v=>v),resolutions:rename(inventory.resolutions,canon)};
}

export function checkComposition(entry) {
  const { base, repositoryCandidate, active, composed } = entry;
  if (entry.activeLoaded === false && entry.composedLoaded === true && active === null && hash(base)) {
    check(hash(repositoryCandidate) && composed === repositoryCandidate, "newly imported tracked source differs");
    return;
  }
  if (base === null && repositoryCandidate === null) {
    check(hash(active) && active === composed, "untracked overlay changed");
    return;
  }
  if (base === null) {
    check(active === null && hash(repositoryCandidate) && composed === repositoryCandidate, "new source composition differs");
    return;
  }
  check([base, repositoryCandidate, active, composed].every(hash), "source provenance incomplete");
  if (active === base) check(composed === repositoryCandidate, "candidate changed without an active overlay");
  else if (base === repositoryCandidate) check(composed === active, "unchanged active overlay not preserved");
  else check(composed !== active, "candidate delta missing in composed source");
}

// Inspect only emits a proposal. Qualification additionally requires the independently
// reviewed digest of this exact manifest, including every four-way file identity.
export function inspectSources(baselineRoot, candidateRoot, sourceCommit, sourceTree) {
  check(!process.env.NODE_OPTIONS && !process.env.NODE_PATH && !process.execArgv.length &&
    !Object.keys(process.env).some(key => /^(?:GIT_(?:DIR|WORK_TREE|OBJECT_DIRECTORY|ALTERNATE_OBJECT_DIRECTORIES|REPLACE_REF_BASE|CONFIG.*)|LD_PRELOAD)$/u.test(key)),
    "source verification requires an unmodified Node and Git environment");
  check([sourceCommit, sourceTree].every(value => /^[0-9a-f]{40}$/u.test(value)), "committed source pins required");
  check(revision("HEAD") === sourceCommit && revision("HEAD^{tree}") === sourceTree, "qualifier checkout differs");
  git("merge-base", "--is-ancestor", firstCandidate, sourceCommit);
  check(!git("status", "--porcelain", "--untracked-files=no").length, "qualifier checkout has tracked changes");
  for (const root of [candidateRoot, baselineRoot]) {
    check(path.isAbsolute(root) && fs.realpathSync(root) === root && fs.statSync(root).isDirectory(), "canonical module root required");
  }
  check(new Set([baselineRoot, candidateRoot, activeRoot]).size === 3, "retained stages must be distinct from live root");
  const active = sourceClosure(baselineRoot, runtimeEntries), composed = sourceClosure(candidateRoot, runtimeEntries);
  const verifierClosure = sourceClosure(repository, runtimeEntries);
  const paths = [...new Set([...active.files.keys(), ...composed.files.keys(), "package.json"])].sort();
  const files = {};
  for (const name of paths) {
    const get = (closure, root) => {
      if (closure.files.has(name)) return closure.files.get(name);
      return fs.existsSync(path.join(root, name)) ? sha(regularBytes(path.join(root, name), 4 * 1024 * 1024)) : null;
    };
    const entry = { base: gitDigest(baselineCommit, name), repositoryCandidate: gitDigest(sourceCommit, name),
      active: get(active, baselineRoot), composed: get(composed, candidateRoot),
      activeLoaded: name === "package.json" || active.files.has(name), composedLoaded: name === "package.json" || composed.files.has(name) };
    checkComposition(entry);
    if (entry.base && entry.active && entry.repositoryCandidate !== entry.base && entry.active !== entry.base) {
      // Supply the committed Git base via an anonymous in-memory file. -p writes
      // the merge to stdout. Conflicts cannot qualify through a new manifest.
      const merge = "import os,sys; f=os.memfd_create('amo-base',0); b=sys.stdin.buffer.read(); " +
        "w=os.fdopen(os.dup(f),'wb'); w.write(b); w.close(); os.lseek(f,0,0); os.set_inheritable(f,True); " +
        "os.execv('/usr/bin/git',['git','merge-file','-p',sys.argv[1],'/proc/self/fd/'+str(f),sys.argv[2]])";
      const merged = execFileSync("/usr/bin/python3", ["-I", "-c", merge, path.join(baselineRoot, name), path.join(repository, name)],
        { input: git("show", baselineCommit + ":" + name), timeout: 20000, maxBuffer: 8 * 1024 * 1024, stdio: ["pipe", "pipe", "pipe"] });
      check(sha(merged) === entry.composed, "composed source differs from clean three-way merge");
    }
    files[name] = entry;
  }
  // Bind the committed qualifier and its SQL/storage/validation helpers as well.
  const verifierFiles = [ "deploy/amo-expanded-liquidity-replay/limits.mjs",
    "deploy/amo-expanded-liquidity-replay/limits.json",
    "deploy/amo-expanded-liquidity-replay/resource-policy.mjs",
    "deploy/amo-expanded-liquidity-replay/replay_policy.py",
    "deploy/amo-expanded-liquidity-replay/qualification-segments.mjs",
    "deploy/amo-expanded-liquidity-replay/publication-input.mjs",
    "deploy/amo-expanded-liquidity-replay/preflight.mjs", "deploy/amo-expanded-liquidity-replay/qualify.mjs",
    "deploy/amo-expanded-liquidity-replay/prefix-closing-frame.mjs",
    "deploy/amo-expanded-liquidity-replay/prefix-source-bridge.mjs",
    "deploy/work-batch-activation/probe.mjs", "deploy/work-batch-replay/preflight.mjs", "server/db/native-transition-storage.mjs",
    "deploy/amo-expanded-liquidity-replay/publish-cli.mjs", "deploy/amo-expanded-liquidity-replay/publish.mjs",
    "deploy/amo-expanded-liquidity-replay/records.mjs", "deploy/amo-expanded-liquidity-replay/relations.mjs",
    "deploy/amo-expanded-liquidity-replay/native-witnesses.sql", "deploy/amo-expanded-liquidity-replay/storage.mjs", "deploy/amo-expanded-liquidity-replay/extension.sql",
    "deploy/amo-expanded-liquidity-replay/publish.sql", "deploy/work-batch-replay/catalog-after.json", ...verifierClosure.files.keys(),
    ...sourceClosure(repository, "server/work-amo-expanded-liquidity.mjs").files.keys(),
    ...sourceClosure(repository, "server/work-amo-v8-worker-readiness.mjs").files.keys(),
    ...detachedVerifierFiles.map(name=>"deploy/amo-expanded-liquidity-replay/"+name),
    ...operationalVerifierFiles.map(name=>"deploy/amo-expanded-liquidity-replay/"+name)];
  const verifier = {};
  for (const name of new Set(verifierFiles)) {
    verifier[name] = sha(regularBytes(path.join(repository, name), 4 * 1024 * 1024));
    check(verifier[name] === gitDigest(sourceCommit, name), "qualifier helper differs from committed source");
  }
  const dependencies=replayDependencyEvidence(repository,baselineRoot,candidateRoot,[active,composed,verifierClosure]);
  return { format, activeRoot, baselineCommit, sourceCommit, sourceTree, baselineRoot, candidateRoot, files, verifier,
    dependencySha256: dependencies.pathSha256 };
}

function matchInstalledSource(m, phase) {
  const actual = sourceClosure(activeRoot, runtimeEntries);
  actual.files.set("package.json", sha(regularBytes(path.join(activeRoot, "package.json"), 1024 * 1024)));
  const expected = Object.entries(m.files).filter(([, e]) => e[phase + "Loaded"]);
  check(actual.files.size === expected.length && expected.every(([name, e]) => actual.files.get(name) === e[phase]),
    "installed replay source differs from reviewed stage");
  const stage = phase === "active" ? m.baselineRoot : m.candidateRoot;
  check(fs.realpathSync(path.join(stage, "node_modules")) === fs.realpathSync(path.join(activeRoot, "node_modules")) &&
    sha(regularBytes(path.join(stage, "package-lock.json"), 8 * 1024 * 1024)) ===
    sha(regularBytes(path.join(activeRoot, "package-lock.json"), 8 * 1024 * 1024)), "installed dependency source differs from stage");
  for (const [name, [, pkg]] of actual.imports) {
    const parent = path.dirname(name.slice(0, name.lastIndexOf(":")));
    check(packageRoot(path.join(activeRoot, parent), pkg) === packageRoot(path.join(stage, parent), pkg), "runtime dependency resolution differs");
  }
}

function reviewedManifest(file, expectedSha) {
  check(hash(expectedSha), "independently reviewed source-manifest SHA-256 required");
  const bytes = regularBytes(file, 2 * 1024 * 1024);
  check(sha(bytes) === expectedSha, "source manifest digest differs");
  const m = JSON.parse(bytes);
  check(m.activeRoot === activeRoot && m.format === format, "unexpected runtime or source format");
  return m;
}
function observedBinding(m, expectedSha, phase) {
  check(["active", "composed"].includes(phase), "explicit installed source phase required");
  const observed = inspectSources(m.baselineRoot, m.candidateRoot, m.sourceCommit, m.sourceTree);
  check(equal(observed, m), "retained sources differ from reviewed composition");
  matchInstalledSource(m, phase);
  return { sourceCommit: m.sourceCommit, sourceTree: m.sourceTree, baselineCommit, sourceManifestSha256: expectedSha,
    baselineSourceSha256: digest(Object.entries(m.files).map(([name, e]) => [name, e.active])),
    candidateSourceSha256: digest(Object.entries(m.files).map(([name, e]) => [name, e.composed])),
    dependencySha256: m.dependencySha256 };
}
export function verifySourceBinding(file, expectedSha, expectedBinding, phase) {
  return equal(observedBinding(reviewedManifest(file, expectedSha), expectedSha, phase), expectedBinding);
}
export async function openSources(file, expectedSha) {
  const m = reviewedManifest(file, expectedSha);
  const readBinding = () => observedBinding(reviewedManifest(file, expectedSha), expectedSha, "active");
  const binding = readBinding();
  const [baselineRaw, candidateRaw] = await Promise.all([m.baselineRoot, m.candidateRoot].map(root => import(pathToFileURL(path.join(root, rawReplay)).href)));
  check(equal(readBinding(), binding), "source changed during module load");
  return { binding, readBinding, baselineRaw, candidateRaw };
}

const scalarColumns = ["network", "block_height", "block_hash", "previous_block_hash", "model", "state_commitment_model",
  "work_token_state_model", "opening_network_value_q8", "closing_network_value_q8", "opening_state_sha256", "closing_state_sha256",
  "opening_state_payload_bytes", "closing_state_payload_bytes", "protocol_record_count", "raw_protocol_candidate_count",
  "transaction_count", "event_count", "event_set_model", "event_set_sha256", "event_set_payload_bytes",
  "block_atomic", "fee_once", "invalid_zero", "complete"];
export const HEADER = "SELECT " + scalarColumns.map(name => "t." + name).join(",") +
  ",jsonb_build_object('__powNativeStorage',jsonb_build_object('model',t.payload#>>'{__powNativeStorage,model}'," +
  "'sha256',t.payload#>>'{__powNativeStorage,sha256}')) AS payload," +
  " encode(sha256(jsonb_send(to_jsonb(t))),'hex') AS current_main_row_sha256," +
  " a.payload->>'bytes' AS native_bytes,a.payload->>'sha256' AS native_sha256 FROM proof_indexer.work_amo_block_transitions t" +
  " JOIN proof_indexer.blocks b ON b.network=t.network AND b.height=t.block_height AND b.block_hash=t.block_hash AND b.canonical" +
  " JOIN proof_indexer.work_transition_archive_v1 a ON a.network=t.network AND a.block_height=t.block_height AND a.block_hash=t.block_hash" +
  " WHERE t.network='livenet' AND t.block_height=$1 AND t.block_hash=$2 AND t.payload ? '__powNativeStorage'";
const one = async (client, sql, values = []) => {
  const result = await client.query(sql, values);
  check(result.rows.length === 1, "expected one evidence row");
  return result.rows[0];
};
// The API role supplies its own backend stamp. A local postgres peer must see
// that exact live connection before its cluster identifier can be trusted.
export const peerIdentitySql = api => {
  check(Number.isSafeInteger(api.backend_pid) && api.backend_pid > 0, "invalid backend PID");
  return "SELECT json_build_object('databaseName',current_database(),'port',current_setting('port')::int," +
    "'unixSocketDirectories',current_setting('unix_socket_directories'),'systemIdentifier',(SELECT system_identifier::text FROM pg_control_system())," +
    "'postmasterStartedUs',(extract(epoch FROM pg_postmaster_start_time())*1000000)::numeric::text," +
    "'apiBackend',(SELECT json_build_object('pid',pid,'databaseName',datname,'role',usename,'startedUs'," +
    "(extract(epoch FROM backend_start)*1000000)::numeric::text,'clientAddress',host(client_addr)) FROM pg_stat_activity WHERE pid=" +
    api.backend_pid + ")) AS evidence";
};
export async function readPeerDatabaseIdentity(adminPeerClient, api) {
  return (await one(adminPeerClient, peerIdentitySql(api))).evidence;
}
function localPostgresPeer(api) {
  const port = Number(api.port), directory = "/var/run/postgresql";
  check(process.getuid() === 0 && /^[A-Za-z_][A-Za-z0-9_-]{0,62}$/u.test(api.name) &&
    Number.isSafeInteger(port) && port > 0 && port <= 65535, "local postgres peer unavailable");
  const socket = fs.lstatSync(path.join(directory, ".s.PGSQL." + port));
  const uid = Number(execFileSync("/usr/bin/id", ["-u", "postgres"], { encoding:"utf8", timeout:5000 }).trim());
  check(socket.isSocket() && !socket.isSymbolicLink() && socket.uid === uid, "local postgres socket differs");
  const raw = execFileSync("/usr/sbin/runuser", ["-u","postgres","--","/usr/bin/psql","-X","-qAt","--no-password",
    "-h",directory,"-p",String(port),"--dbname",api.name,"--set=ON_ERROR_STOP=1","--command",
    "BEGIN READ ONLY; " + peerIdentitySql(api) + "; ROLLBACK"], {
    encoding:"utf8", timeout:15000, maxBuffer:65536, stdio:["ignore","pipe","pipe"],
    env:{ PATH:"/usr/sbin:/usr/bin:/sbin:/bin", LC_ALL:"C", PGOPTIONS:"-c default_transaction_read_only=on -c search_path=pg_catalog,pg_temp -c statement_timeout=5000" },
  });
  return JSON.parse(raw.trim());
}
export async function readDatabaseIdentity(client, readPeer = localPostgresPeer) {
  let peer;
  const bound = await bindPeerSession(client, async api => (peer = await readPeer(api)));
  check(typeof peer.systemIdentifier === "string" && /^[1-9]\d{0,19}$/u.test(peer.systemIdentifier), "database system identifier unavailable");
  return { databaseName: bound.databaseName, systemIdentifier: peer.systemIdentifier, port: bound.databaseEndpoint.port,
    unixSocketDirectories: bound.databaseEndpoint.unixSocketDirectories, postmasterStartedUs: bound.databaseIdentityEvidence.postmasterStartedUs };
}
export const INDEX_TIP_SQL = "SELECT r.value AS rebuild,b.height,b.block_hash FROM proof_indexer.meta r JOIN proof_indexer.blocks b" +
    " ON b.network='livenet' AND b.canonical AND b.height=(r.value->>'indexedThroughBlock')::int AND b.block_hash=r.value->>'indexedThroughBlockHash'" +
    " WHERE r.key='canonical:rebuild' AND b.height=(SELECT max(height) FROM proof_indexer.blocks WHERE network='livenet' AND canonical)" +
    " AND b.height=(SELECT max(block_height) FROM proof_indexer.work_amo_block_transitions WHERE network='livenet') AND NOT EXISTS(SELECT 1 FROM proof_indexer.meta WHERE key='canonical:fault' AND value IS DISTINCT FROM 'null'::jsonb)";
export async function readIndexTip(client) {
  const row = await one(client, INDEX_TIP_SQL);
  check(row.rebuild?.complete === true && row.rebuild.status === "complete" && row.rebuild.active === false && row.rebuild.network === "livenet" &&
    Number.isSafeInteger(row.height) && row.height === row.rebuild.indexedThroughBlock && row.block_hash === row.rebuild.indexedThroughBlockHash && hash(row.block_hash), "index checkpoint incomplete");
  return { height: row.height, hash: row.block_hash };
}

export const DECLARATION_POSITION_SQL = "SELECT t.txid,t.block_index AS \"blockIndex\",t.block_height AS \"blockHeight\",t.block_hash AS \"blockHash\"" +
      " FROM proof_indexer.transactions t JOIN proof_indexer.blocks b ON b.network=t.network AND b.height=t.block_height AND b.block_hash=t.block_hash AND b.canonical" +
      " WHERE t.network='livenet' AND t.txid=$1 AND t.status='confirmed'";
export const DECODED_FRAME_SQL = "SELECT proof_indexer.read_work_transition_payload_v1(t.network,t.block_height,t.block_hash,t.payload) AS decoded" +
      " FROM proof_indexer.work_amo_block_transitions t WHERE t.network='livenet' AND t.block_height=$1 AND t.block_hash=$2";
export const NATIVE_DIGEST_SQL = "SELECT encode(sha256(jsonb_send($1::jsonb)),'hex') AS sha256,octet_length(jsonb_send($1::jsonb)) AS bytes";
export function replayEvidence({ client, freshClient, rpc }) {
  const readCanonicalHash = async height => {
    const result = await rpc("getblockhash", [height]);
    check(hash(result), "invalid Core block hash"); return result;
  };
  async function readTip() {
    const tip = exactTip(await rpc("getblockchaininfo", []));
    const indexed = await readIndexTip(freshClient);
    check(tip.height === indexed.height && tip.blockHash === indexed.hash, "fresh Core/index tip differs");
    return indexed;
  }
  async function readDeclarationEvidence() {
    const p = DECLARATION_PINS;
    const raw = await rpc("getrawtransaction", [p.txid, true, p.blockHash]);
    const transaction = hydrateRawTransaction(raw, p.txid, Transaction);
    check(transaction.status.confirmed && transaction.status.block_hash === p.blockHash && transaction.vin.length === 1, "declaration source differs");
    transaction.status.block_height = p.blockHeight;
    const parentId = transaction.vin[0].txid;
    const parent = hydrateRawTransaction(await rpc("getrawtransaction", [parentId, true]), parentId, Transaction);
    const indexedPosition = await one(client, DECLARATION_POSITION_SQL, [p.txid]);
    return { transaction, prevoutTransactionHex: parent.hex, indexedPosition, canonicalHash: await readCanonicalHash(p.blockHeight),
      canonicalBlock: await rpc("getblock", [p.blockHash, 1]) };
  }
  let totalBytes = 0;
  async function readTransition(height, blockHash) {
    const row = await one(client, HEADER, [height, blockHash]);
    const bytes = Number(row.native_bytes);
    check(Number.isSafeInteger(bytes) && bytes > 0 && bytes <= RESOURCE_LIMITS.maxNativePayloadBytesPerBlock &&
      row.complete && row.block_atomic && row.fee_once && row.invalid_zero && hash(row.native_sha256) &&
      row.payload?.__powNativeStorage?.sha256 === row.native_sha256, "invalid native frame");
    const { protocol_record_count: records, raw_protocol_candidate_count: candidates, transaction_count: transactions, event_count: events } = row;
    check([records, candidates, transactions, events].every(n => Number.isSafeInteger(n) && n >= 0 && n <= MAX_GOVERNED_ROWS_PER_BLOCK) &&
      records <= RESOURCE_LIMITS.maxOrdinaryRecords && transactions <= records && records <= candidates && records <= events &&
      (records === 0 ? candidates === 0 && events === 0 : transactions > 0), "governed record counts incomplete or outside replay bounds");
    totalBytes += bytes;
    check(totalBytes <= MAX_AMO_NATIVE_READ_BYTES, "native read-work exceeds bound");
    const { decoded } = await one(client, DECODED_FRAME_SQL, [height, blockHash]);
    return { ...row, decoded };
  }
  return { readTip, readCanonicalHash, readDeclarationEvidence, readRawBlock: blockHash => rpc("getblock", [blockHash, 0]), readTransition,
    readParentTransaction: txid => rpc("getrawtransaction", [txid, false]),
    readRelations: (height, blockHash) => readRelationalEvidence(client, height, blockHash),
    nativeDigest: value => one(client, NATIVE_DIGEST_SQL, [JSON.stringify(value)]) };
}

export function coreRpc(env) {
  const url = new URL(env.BITCOIN_RPC_URL);
  check(["http:", "https:"].includes(url.protocol) && ["localhost","127.0.0.1","[::1]"].includes(url.hostname) &&
    !url.username && !url.password && !url.search && !url.hash && url.pathname === "/" &&
    env.BITCOIN_RPC_USER && env.BITCOIN_RPC_PASSWORD, "local Core credentials required");
  return async (method, params) => {
    check(["getblockchaininfo","getblockhash","getblock","getrawtransaction"].includes(method), "Core method outside read scope");
    const response = await fetch(url, { method: "POST", redirect: "error", signal: AbortSignal.timeout(30000),
      headers: { "content-type": "application/json", authorization: "Basic " + Buffer.from(env.BITCOIN_RPC_USER + ":" + env.BITCOIN_RPC_PASSWORD).toString("base64") },
      body: JSON.stringify({ jsonrpc: "2.0", id: "expanded-liquidity-read", method, params }) });
    const body = await boundedJsonResponse(response, method === "getblock" ? 9000000 : 8 * 1024 * 1024);
    check(body.id === "expanded-liquidity-read" && !body.error, "Core evidence unavailable");
    return body.result;
  };
}

export function databaseClient(env) {
  const url = new URL(env.POW_INDEX_DATABASE_URL);
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  const socket = !url.hostname && url.searchParams.get("host") === "/var/run/postgresql";
  check(["postgres:", "postgresql:"].includes(url.protocol) && (local || socket) &&
    [...url.searchParams.keys()].every(key => socket && key === "host"), "local index connection required");
  return new pg.Client({ host: socket ? "/var/run/postgresql" : url.hostname.replace(/^\[|\]$/gu,""), port: Number(url.port || 5432),
    database: decodeURIComponent(url.pathname.slice(1)), user: decodeURIComponent(url.username), password: decodeURIComponent(url.password),
    application_name: "amo-expanded-replay-read", connectionTimeoutMillis: 5000, query_timeout: 45000,
    options: "-c default_transaction_read_only=on -c statement_timeout=40000 -c lock_timeout=1000 -c search_path=pg_catalog,pg_temp -c timezone=UTC" });
}

export function nativeSuffixCensusReady(census, blocks) {
  const total = Number(census?.native_bytes);
  const maximum = Number(census?.largest_frame_bytes);
  return validAmoReplaySpan(blocks) && census?.frame_count === blocks &&
    Number.isSafeInteger(total) && total >= blocks && total < MAX_AMO_NATIVE_BYTES &&
    Number.isSafeInteger(maximum) && maximum >= 1 && maximum <= RESOURCE_LIMITS.maxNativePayloadBytesPerBlock &&
    maximum <= total && total <= blocks * maximum;
}

export const SUFFIX_CENSUS_SQL = `SELECT count(*)::int AS frame_count,
    COALESCE(sum((a.payload->>'bytes')::bigint),0)::text AS native_bytes,
    COALESCE(max((a.payload->>'bytes')::bigint),0)::text AS largest_frame_bytes
    FROM proof_indexer.work_transition_archive_v1 a
    JOIN proof_indexer.blocks b ON b.network=a.network AND b.height=a.block_height AND b.block_hash=a.block_hash AND b.canonical
    WHERE a.network='livenet' AND a.block_height > $1 AND a.block_height <= $2`;
async function requireNativeSuffixCensus(client, tip) {
  const row = await one(client, SUFFIX_CENSUS_SQL,
  [DECLARATION_PINS.blockHeight,tip.height]);
  check(nativeSuffixCensusReady(row,tip.height-DECLARATION_PINS.blockHeight), "canonical native suffix exceeds the reviewed input census");
}

export function plannedTip(height, blockHash) {
  const n = Number(height);
  check(String(n) === String(height) && Number.isSafeInteger(n) && n > DECLARATION_PINS.blockHeight &&
    validAmoReplaySpan(n - DECLARATION_PINS.blockHeight) && hash(blockHash), "reviewed suffix tip required");
  return { height: n, hash: blockHash };
}

// Check the immutable archive even when the native reader can serve a hot copy.
export const physicalFrame = `SELECT
  a.payload->>'sha256' = $3
  AND proof_indexer.reconstruct_work_transition_payload_v1(a.payload) IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM proof_indexer.work_transition_hot_slots_v1 s
    WHERE s.network = a.network AND s.slot = mod(a.block_height,128) AND s.block_height = a.block_height
      AND (s.block_hash IS DISTINCT FROM a.block_hash OR s.payload_sha256 IS DISTINCT FROM $3
        OR encode(sha256(jsonb_send(s.payload)),'hex') IS DISTINCT FROM $3)
  ) AS verified
  FROM proof_indexer.work_transition_archive_v1 a
  WHERE a.network='livenet' AND a.block_height=$1 AND a.block_hash=$2`;

export async function verifyOriginalRange(client, qualification, checkDeadline = () => {}) {
  check(qualification?.anchor && qualification.blocks && typeof qualification.blocks[Symbol.iterator] === "function",
    "bounded original native range required");
  function* bounds() { yield qualification.anchor; yield* qualification.blocks; }
  let count = 0;
  for (const bound of bounds()) {
    check(++count <= MAX_AMO_REPLAY_BLOCKS + 1, "original native range exceeds frame bound");
    checkDeadline();
    const args = [bound.height, bound.hash];
    const row = await one(client, HEADER, args);
    check(row.current_main_row_sha256 === bound.currentMainRowSha256 && row.native_sha256 === bound.oldNativeSha256 &&
      row.payload?.__powNativeStorage?.sha256 === bound.oldNativeSha256, "original native evidence changed");
    const bytes = Number(row.native_bytes);
    check(Number.isSafeInteger(bytes) && bytes > 0 && bytes <= RESOURCE_LIMITS.maxNativePayloadBytesPerBlock &&
      (bound.oldNativeBytes === undefined || bytes === bound.oldNativeBytes), "original native frame size changed");
    checkDeadline();
    check((await one(client, physicalFrame, [...args, bound.oldNativeSha256])).verified === true,
      "original physical frame changed");
    checkDeadline();
    if (bound.relationalBindings) check(equal(await one(client, GOVERNED_RELATIONAL_BINDINGS_SQL, args), bound.relationalBindings),
      "original relational evidence changed");
  }
}

export async function runReadOnlyQualification({ client, freshClient, rpc, sources, tip, readPeer, prefixBytes, prefixSha256, verifyPrefixSource }) {
  plannedTip(tip?.height, tip?.hash);
  check((prefixBytes === undefined) === (prefixSha256 === undefined), "prefix bytes and reviewed digest must be paired");
  const prefixReceipt = prefixBytes === undefined ? undefined : readQualification(prefixBytes, prefixSha256);
  await client.connect();
  try {
    await freshClient.connect();
    try {
      await client.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
      for (const connection of [client, freshClient])
        check((await one(connection, "SHOW transaction_read_only")).transaction_read_only === "on", "database not read-only");
      const storageQuery = "SELECT " + nativeTransitionStorageContractSql() + " AS contract";
      const { contract } = await one(client, storageQuery);
      check(nativeTransitionStorageContractReady(contract), "canonical transition storage unavailable");
      const databaseIdentity = await readDatabaseIdentity(client, readPeer);
      check(equal(databaseIdentity, await readDatabaseIdentity(freshClient, readPeer)), "database sessions differ");
      const adapter = replayEvidence({ client, freshClient, rpc });
      check(equal(tip, await adapter.readTip()) && equal(tip, await readIndexTip(client)), "reviewed tip differs from Core or index");
      await requireNativeSuffixCensus(client,tip);
      // Newly indexed rows are invisible to the previous REPEATABLE READ transaction.
      // Authenticate the entire already replayed range again before using the new snapshot.
      async function refreshTip(prefix, observeTip, checkDeadline) {
        await client.query("ROLLBACK");
        await client.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
        check(equal((await one(client, storageQuery)).contract, contract), "native storage contract changed in fresh snapshot");
        const snapshot = await readIndexTip(client);
        const live = await adapter.readTip();
        observeTip(live);
        check(snapshot.height <= live.height && (snapshot.height === live.height
          ? snapshot.hash === live.hash : await adapter.readCanonicalHash(snapshot.height) === snapshot.hash),
          "fresh database snapshot diverged from Core/index");
        check(equal(databaseIdentity, await readDatabaseIdentity(client, readPeer)), "fresh database identity differs");
        await verifyOriginalRange(client, prefix, checkDeadline);
        check(equal(verifyReplayDeclaration(await adapter.readDeclarationEvidence()), prefix.declaration),
          "declaration changed in fresh snapshot");
        check(equal(databaseIdentity, await readDatabaseIdentity(freshClient, readPeer)), "final database identity changed");
        return snapshot;
      }
      const verifyPrefix = async (prefix, checkDeadline) => {
        check(equal(prefix.databaseIdentity,databaseIdentity), "completed prefix database identity differs");
        await verifyOriginalRange(client,prefix,checkDeadline);
        check(equal(await readDatabaseIdentity(freshClient, readPeer),databaseIdentity), "prefix final database identity differs");
        return true;
      };
      const verifyWindow = async (window, checkDeadline) => {
        check(equal(await readDatabaseIdentity(client, readPeer), databaseIdentity), "continuation window database identity differs");
        await verifyOriginalRange(client, window, checkDeadline);
        check(equal(await readDatabaseIdentity(freshClient, readPeer), databaseIdentity), "continuation window peer identity differs");
        return true;
      };
      const qualification = await qualifyExpandedLiquidityReplay({ tip, sources, ...adapter, refreshTip,
        prefixReceipt, verifyPrefix, verifyPrefixSource, verifyWindow });
      await client.query("ROLLBACK");
      return { ...qualification, databaseIdentity };
    } finally { await freshClient.end(); }
  } finally { await client.end(); }
}

const detachedVerifierFiles = [
  "offlock/adopt-native-chunks.sql",
  "offlock/amo-offlock-frame-spool.py",
  "offlock/amo-offlock-native-loader.mjs",
  "offlock/amo-offlock-physical-admission.mjs",
  "offlock/amo-offlock-segment-admission.mjs",
  "offlock/custody.mjs",
  "offlock/detached-cli-plan.mjs",
  "offlock/session-adoption.mjs",
];
export const operationalVerifierFiles = Object.freeze([
  "held-successor/native-admission/render.py",
  "held-successor/activation/rehearsal_child_render.py",
  "held-successor/activation/size_witness_render.py",
  "held-successor/activation/stage_timing.py",
  "held-successor/native-admission/bundle.py",
  "held-successor/native-admission/drain_control.py",
  "held-successor/native-admission/held-capacity-entry.mjs",
  "held-successor/native-admission/rehearsal_calibration.py",
  "held-successor/native-cold/held_tail_inspect.py",
  "held-successor/native-cold/held_tail_readback.py",
  "held-successor/native-cold/rehearsal_tail_render.py",
  "held-successor/producer-writer/current-custody.mjs",
  "preparation-timing.mjs",
  "held-successor/activation/absence.mjs",
  "held-successor/activation/authority.mjs",
  "held-successor/activation/candidate-generation.mjs",
  "held-successor/activation/census-native.mjs",
  "held-successor/activation/children.py",
  "held-successor/activation/chunk-proof.mjs",
  "held-successor/activation/contracts.mjs",
  "held-successor/activation/control_render.py",
  "held-successor/activation/cycle.py",
  "held-successor/activation/effects_render.py",
  "held-successor/activation/entry.py",
  "held-successor/activation/incumbent_render.py",
  "held-successor/activation/inspect-native.mjs",
  "held-successor/activation/native.mjs",
  "held-successor/activation/no-commit.mjs",
  "held-successor/activation/owner-guard.mjs",
  "held-successor/activation/owner.py",
  "held-successor/activation/owner_render.py",
  "held-successor/activation/physical-capacity-sql.mjs",
  "held-successor/activation/physical-capacity.mjs",
  "held-successor/activation/prepared_stage.py",
  "held-successor/activation/production-custody.mjs",
  "held-successor/activation/rehearsal.py",
  "held-successor/activation/rehearsal_stage_render.py",
  "held-successor/activation/render.mjs",
  "held-successor/activation/resume.py",
  "held-successor/activation/runtime.py",
  "held-successor/activation/runtime_ports.py",
  "held-successor/activation/terminal.mjs",
  "held-successor/activation/wire.py",
  "held-successor/activation/writer_absence.py",
  "held-successor/custody/held_wire.py",
  "held-successor/custody/historical_measurement.py",
  "held-successor/custody/native_dependency.py",
  "held-successor/custody/predecessors.json",
  "held-successor/custody/render.py",
  "held-successor/native-admission/calibration.py",
  "held-successor/native-admission/chunk-catalog.sql",
  "held-successor/native-admission/chunk_census.py",
  "held-successor/native-admission/chunk_entry.py",
  "held-successor/native-admission/chunk_render.py",
  "held-successor/native-admission/current_chain.py",
  "held-successor/native-admission/historical_reader.py",
  "held-successor/native-admission/package_loader.py",
  "held-successor/native-admission/production_bundle.py",
  "held-successor/native-admission/production_render.py",
  "held-successor/native-admission/resource_guard.py",
  "held-successor/native-cold/chunk_observer.py",
  "held-successor/native-cold/chunk_source.py",
  "held-successor/native-cold/held_cold_client.py",
  "held-successor/native-cold/held_context.py",
  "held-successor/native-cold/held_entry.py",
  "held-successor/native-cold/held_launch.py",
  "held-successor/native-cold/held_plan.py",
  "held-successor/native-cold/held_render.py",
  "held-successor/native-cold/held_selection.py",
  "held-successor/native-cold/held_source_adapter.py",
  "held-successor/native-cold/plan.py",
  "held-successor/native-cold/production_readback.py",
  "held-successor/native-cold/production_render.py",
  "held-successor/native-cold/production_tail.py",
  "held-successor/native-cold/render.py",
  "held-successor/native-cold/source_slice.py",
  "held-successor/native-cold/split.py",
  "held-successor/native-hot/held_context.py",
  "held-successor/native-hot/held_launch.py",
  "held-successor/native-hot/held_render.py",
  "held-successor/native-hot/plan.py",
  "held-successor/native-hot/production_render.py",
  "held-successor/native-hot/render.py",
  "held-successor/native-provider/disk_source.py",
  "held-successor/native-provider/held_source.py",
  "held-successor/native-provider/production_disk_source.py",
  "held-successor/native-provider/production_source.py",
  "held-successor/native-provider/render.py",
  "held-successor/native-provider/replay.mjs",
  "held-successor/native-provider/sessions.mjs",
  "held-successor/owner/checkout_review.py",
  "held-successor/owner/compose.py",
  "held-successor/owner/held_child.py",
  "held-successor/owner/local_review.py",
  "held-successor/owner/native_render.py",
  "held-successor/owner/phases.py",
  "held-successor/producer-writer/held-wire.mjs",
  "held-successor/producer-writer/native-prefix.mjs",
  "held-successor/producer-writer/q5-continuation.mjs",
  "held-successor/producer-writer/render.mjs",
  "held-successor/producer-writer/reviewed-stock.json",
  "held-successor/restoration/original-pointers.mjs",
  "held-successor/restoration/pointer_readback.py",
  "held-successor/restoration/render.py",
  "native-preparation.mjs",
  "physical-generation.mjs",
  "sizing-native.mjs",
  "sizing-session.mjs",
  "sizing.mjs",
]);
// A continued prefix has its own protected manifest and successful native journal. Require
// the exact reviewed verifier delta for the release which produced that historical receipt.
export function admittedContinuationChanges(priorCommit) {
  if (priorCommit === "e60f04e4980de402e0b234e15716c01554ae3ec4")
    return ["limits.mjs", "limits.json", "resource-policy.mjs", "replay_policy.py", "qualification-segments.mjs",
      "preflight.mjs", "qualify.mjs", "relations.mjs", "publish.mjs", "offlock/amo-offlock-physical-admission.mjs", "offlock/custody.mjs", ...operationalVerifierFiles]
      .map(name => "deploy/amo-expanded-liquidity-replay/" + name).concat("server/work-amo-v8-worker-readiness.mjs");
  const segmented = [...operationalVerifierFiles,"limits.mjs", "limits.json", "resource-policy.mjs", "replay_policy.py", "preflight.mjs", "qualify.mjs", "publish.mjs", "publish-cli.mjs",
    "qualification-segments.mjs", "publication-input.mjs", "relations.mjs", "offlock/custody.mjs", "offlock/amo-offlock-physical-admission.mjs"];
  if (priorCommit === "736b2c7500dc57d9d5918a1fdfb350eb4f1a348e")
    segmented.push(...detachedVerifierFiles.filter(name => name !== "offlock/custody.mjs"));
  else
    check(priorCommit === "eb1c7b45063c190b37bed1fe72f9768ad034f281", "unreviewed historical verifier transition");
  return segmented.map(name => "deploy/amo-expanded-liquidity-replay/"+name).concat("server/work-amo-v8-worker-readiness.mjs");
}
function rootPinned(file,size,sha256) {
  check(process.getuid() === 0 && hash(sha256) && path.isAbsolute(file) && fs.realpathSync(file)===file, "root-pinned continued qualification required");
  const st = fs.lstatSync(file);
  check(st.isFile() && st.uid === 0 && st.nlink === 1 && !(st.mode & 0o022), "untrusted historical release custody");
  for(let parent=path.dirname(file);;parent=path.dirname(parent)) {
    const info=fs.lstatSync(parent);
    check(info.isDirectory() && info.uid===0 && !(info.mode & 0o022), "untrusted historical release parent");
    if(path.dirname(parent)===parent) break;
  }
  const bytes=regularBytes(file,size);
  check(sha(bytes)===sha256 && fs.lstatSync(file).ino===st.ino, "historical receipt or manifest bytes changed");
  return bytes;
}
function readPinnedPastDependencies(m,repo) {
  const info=fs.lstatSync(repo);
  check(path.isAbsolute(repo) && fs.realpathSync(repo)===repo && info.isDirectory() && info.uid===0 &&
    !(info.mode&0o022), "historical verifier root is not protected");
  const observed=execFileSync("/usr/bin/git",["--no-optional-locks","--no-replace-objects",
    "-C",repo,"rev-parse","HEAD","HEAD^{tree}"],{encoding:"utf8",timeout:20000,maxBuffer:4096}).trim().split("\n");
  check(equal(observed,[m.sourceCommit,m.sourceTree]),"historical verifier checkout identity differs");
  for(const [name,pin] of Object.entries(m.verifier)){
    check(path.normalize(name)===name && !path.isAbsolute(name) && !name.split("/").includes("..") &&
      sha(regularBytes(path.join(repo,name),4*1024*1024))===pin, "historical verifier closure changed");
  }
  const roots=[m.baselineRoot,m.candidateRoot,repo];
  const closures=roots.map(root=>sourceClosure(root,runtimeEntries));
  for(const [i,kind] of ["active","composed"].entries()){
    check(equal([...closures[i].files.entries()].sort(),Object.entries(m.files)
      .filter(([name,file])=>name!=="package.json" && file[kind+"Loaded"])
      .map(([name,file])=>[name,file[kind]]).sort()),"historical runtime closure changed");
  }
  const evidence=replayDependencyEvidence(repo,m.baselineRoot,m.candidateRoot,closures);
  check(evidence.pathSha256===m.dependencySha256,"independent absolute dependency digest differs");
  return evidence.contentSha256;
}

// Callers authenticate and read both manifests and the native success record first.
// Native dependency comparison and Git ancestry are selected here for both live
// continuation and the independently held rollback-only qualifier.
export async function verifyContinuedQualificationSource({priorVerifierRoot, reopenDependencies = false,
  priorBinding, currentBinding, priorManifestBytes, currentManifestBytes, qualificationSha256,
  historicalSuccess, observedInvocation, expectedInvocation}) {
  let reopened = false;
  function compareDependencies(oldManifest, newManifest) {
    const same = readPinnedPastDependencies(oldManifest,priorVerifierRoot) ===
      readPinnedPastDependencies(newManifest,repository);
    reopened = true;
    return same;
  }
  const success = await verifyPrefixSourceBridge({priorBinding, currentBinding, priorManifestBytes, currentManifestBytes,
    qualificationSha256, historicalSuccess, observedInvocation, expectedInvocation,
    reviewedVerifierChanges:admittedContinuationChanges(priorBinding.sourceCommit),
    verifyDependencyEquivalence:compareDependencies,
    checkDescendant:(oldCommit,newCommit)=>{
      git("merge-base","--is-ancestor",oldCommit,newCommit);
      return oldCommit !== newCommit;
    }});
  if (reopenDependencies && !reopened) {
    // Structural verification above authenticated both complete manifests before
    // their retained paths are used to reopen a physically identical dependency set.
    check(compareDependencies(JSON.parse(priorManifestBytes),JSON.parse(currentManifestBytes)),
      "retained runtime dependency content differs");
  }
  return success;
}

export function readMatchedReplayJournal(unit,invocation,expected) {
  check(unit === "proofofwork-amo-native-replay-"+expected.sourceBinding.sourceCommit.slice(0,8)+".service" &&
    /^[a-f0-9]{32}$/u.test(invocation), "exact historical replay invocation required");
  const data=execFileSync("/usr/bin/journalctl",["--quiet","--no-pager","--output=json",
    "_SYSTEMD_UNIT="+unit,"_SYSTEMD_INVOCATION_ID="+invocation,"--grep=\"qualified\":true"],{
    timeout:15000,maxBuffer:1048576,encoding:"utf8",env:{PATH:"/usr/bin:/bin",LC_ALL:"C"},
  }).trim().split("\n").map(line=>JSON.parse(line));
  check(data.length===1 && data[0]._UID==="0" && data[0]._SYSTEMD_UNIT===unit && data[0]._SYSTEMD_INVOCATION_ID===invocation,
    "unique trusted native qualification journal missing");
  const result=JSON.parse(data[0].MESSAGE);
  check(result.qualified===true && equal(result.tip,expected.tip) && result.blocks===expected.blocks.length,
    "historical replay journal checkpoint differs");
  return result;
}

export function persistQualification(output, result) {
  const bytes = encodeAmoQualification(result);
  check(path.isAbsolute(output) && fs.realpathSync(path.dirname(output)) === path.dirname(output) &&
    !(fs.statSync(path.dirname(output)).mode & 0o022), "private on-host receipt directory required");
  const fd = fs.openSync(output, fs.constants.O_WRONLY | fs.constants.O_CREAT | fs.constants.O_EXCL | fs.constants.O_NOFOLLOW, 0o600);
  let written;
  try {
    fs.writeFileSync(fd, bytes);
    fs.fsyncSync(fd);
    written = fs.fstatSync(fd, { bigint: true });
    check(written.size === BigInt(bytes.length), "qualification output size differs");
  } finally { fs.closeSync(fd); }
  const parent = fs.openSync(path.dirname(output), fs.constants.O_RDONLY | fs.constants.O_DIRECTORY);
  try { fs.fsyncSync(parent); } finally { fs.closeSync(parent); }

  const readback = fs.openSync(output, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK);
  try {
    const matches = observed => observed.isFile() && observed.dev === written.dev && observed.ino === written.ino &&
      observed.ctimeNs === written.ctimeNs && observed.size === written.size && observed.nlink === 1n;
    check(matches(fs.fstatSync(readback, { bigint: true })), "qualification output identity differs");
    const chunk = Buffer.allocUnsafe(65536), actual = createHash("sha256");
    let offset = 0;
    while (offset < bytes.length) {
      const count = fs.readSync(readback, chunk, 0, Math.min(chunk.length, bytes.length - offset), offset);
      check(count > 0, "qualification output truncated");
      actual.update(chunk.subarray(0, count));
      offset += count;
    }
    const receiptSha256 = actual.digest("hex");
    check(receiptSha256 === sha(bytes) && matches(fs.fstatSync(readback, { bigint: true })) &&
      matches(fs.lstatSync(output, { bigint: true })), "qualification output readback differs");
    return receiptSha256;
  } finally { fs.closeSync(readback); }
}

export async function main(args) {
  if (args[0] === "inspect-sources" && args.length === 5) {
    const proposal = inspectSources(args[1], args[2], args[3], args[4]);
    process.stdout.write(JSON.stringify(proposal, null, 2) + "\n");
    return;
  }
  const continued = args[0] === "qualify-from-reviewed-prefix";
  check((args[0] === "qualify" && args.length === 6) || (continued && args.length === 13),
    "use qualify SOURCE_MANIFEST SOURCE_SHA256 TIP_HEIGHT TIP_HASH NEW_RECEIPT or qualify-from-reviewed-prefix with OLD_Q OLD_Q_SHA OLD_MANIFEST OLD_MANIFEST_SHA OLD_UNIT OLD_INVOCATION OLD_VERIFIER_ROOT");
  const sources = await openSources(args[1], args[2]);
  let prior={}, proof;
  if(continued) {
    const [oldQ,oldSha,oldManifest,oldManifestSha,oldUnit,oldInvocation,oldVerifierRoot]=args.slice(6);
    const prefixBytes=rootPinned(oldQ,MAX_AMO_QUALIFICATION_BYTES,oldSha);
    const historical=readQualification(prefixBytes,oldSha);
    const priorManifestBytes=rootPinned(oldManifest,2*1024**2,oldManifestSha);
    const currentManifestBytes=rootPinned(args[1],2*1024**2,args[2]);
    const historicalSuccess=readMatchedReplayJournal(oldUnit,oldInvocation,historical);
    check(historicalSuccess.receiptSha256===oldSha &&
      historical.sourceBinding.sourceManifestSha256===oldManifestSha, "completed historical evidence digest differs");
    prior={prefixBytes,prefixSha256:oldSha,
      verifyPrefixSource:(prefix,currentBinding)=>verifyContinuedQualificationSource({priorBinding:prefix.sourceBinding,currentBinding,
        priorVerifierRoot:oldVerifierRoot,priorManifestBytes,currentManifestBytes,qualificationSha256:oldSha,historicalSuccess,
        observedInvocation:oldInvocation,expectedInvocation:oldInvocation})};
    proof={qualificationSha256:oldSha,sourceManifestSha256:oldManifestSha,
      sourceCommit:historical.sourceBinding.sourceCommit,tip:historical.tip,invocationId:oldInvocation};
  }
  const verified = await runReadOnlyQualification({ client: databaseClient(process.env), freshClient: databaseClient(process.env),
    rpc: coreRpc(process.env), sources, tip: plannedTip(args[3], args[4]),...prior });
  const result=proof ? {...verified,revalidatedPrefix:proof} : verified;
  const receiptSha256 = persistQualification(args[5], result);
  console.log(JSON.stringify({ qualified: true, initialTip: plannedTip(args[3], args[4]), tip: result.tip,
    blocks: result.blocks.length, receiptSha256 }));
}
if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url)
  main(process.argv.slice(2)).catch(error => {
    const reason = /^[a-zA-Z][a-zA-Z0-9 _:-]{0,200}$/u.test(error.message) ? error.message : "invalid or unavailable evidence";
    console.error("Read-only AMO preflight failed:", reason); process.exitCode = 1;
  });
