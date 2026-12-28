import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { spawn, spawnSync } from "node:child_process";
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runInNewContext } from "node:vm";
import { loadConfigFromFile } from "vite";

const caddy = readFileSync("deploy/Caddyfile", "utf8");
const caddyService = readFileSync("deploy/caddy-hardening.conf", "utf8");
const journaldStorage = readFileSync("deploy/journald-storage.conf", "utf8");
const logrotateTimer = readFileSync(
  "deploy/logrotate-timer-override.conf",
  "utf8",
);
const rsyslogLogrotate = readFileSync(
  "deploy/rsyslog-logrotate.conf",
  "utf8",
);
const ufwLogrotate = readFileSync("deploy/ufw-logrotate.conf", "utf8");
const ufwTmpfiles = readFileSync(
  "deploy/proofofwork-ufw-log-tmpfiles.conf",
  "utf8",
);
const postgresBackup = readFileSync(
  "deploy/proofofwork-postgres-logical-backup.sh",
  "utf8",
);
const mempoolLogRotation = readFileSync(
  "deploy/mempool-log-rotation.override.yml",
  "utf8",
);
const mempoolNginxRotation = readFileSync(
  "deploy/mempool-nginx-logrotate.conf",
  "utf8",
);
const postgresBackupService = readFileSync(
  "deploy/proofofwork-postgres-logical-backup.service",
  "utf8",
);
const postgresBackupTimer = readFileSync(
  "deploy/proofofwork-postgres-logical-backup.timer",
  "utf8",
);
const summaryRouteHealth = readFileSync(
  "scripts/check-summary-route-readiness.mjs",
  "utf8",
);
const summaryRouteHealthService = readFileSync(
  "deploy/proofofwork-summary-route-health.service",
  "utf8",
);
const summaryRouteHealthTimer = readFileSync(
  "deploy/proofofwork-summary-route-health.timer",
  "utf8",
);
const postgresBackupMount = readFileSync(
  "deploy/var-backups-postgresql.mount",
  "utf8",
);
const postgresBackupConfig = readFileSync(
  "deploy/postgresql-backup.conf",
  "utf8",
);
const postgresBasebackupTimer = readFileSync(
  "deploy/pg-basebackup-timer-override.conf",
  "utf8",
);
const releasePrune = readFileSync(
  "deploy/proofofwork-release-prune.sh",
  "utf8",
);
const apiService = readFileSync(
  "deploy/proofofwork-api-proof-index.conf",
  "utf8",
);
const apiNodeRuntime = readFileSync(
  "deploy/proofofwork-api-node-runtime.conf",
  "utf8",
);
const nodeRuntimeInstaller = readFileSync(
  "deploy/install-node-runtime.sh",
  "utf8",
);
const workerService = readFileSync(
  "deploy/proofofwork-indexer-worker.service",
  "utf8",
);
const electrsService = readFileSync("deploy/electrs-hardening.conf", "utf8");
const electrsNetwork = readFileSync("deploy/electrs-network.toml", "utf8");
const bitcoinService = readFileSync("deploy/bitcoind-hardening.conf", "utf8");
const bitcoinRpcNetwork = readFileSync(
  "deploy/bitcoin-rpc-network.conf",
  "utf8",
);
const bitcoinBridgeCheck = readFileSync(
  "deploy/verify-bitcoin-rpc-bridge.sh",
  "utf8",
);
const privateApi = readFileSync(
  "deploy/zz-proofofwork-api-private-network.conf",
  "utf8",
);
const privateApiSocket = readFileSync(
  "deploy/proofofwork-api-wg.socket",
  "utf8",
);
const privateApiProxy = readFileSync(
  "deploy/proofofwork-api-wg.service",
  "utf8",
);
const html = readFileSync("index.html", "utf8");
const pagesRunnerHtml = readFileSync("public/pages-runner-v2.html", "utf8");
// Publication refuses changed bytes under a name the live site already references.
assert.equal(
  createHash("sha256").update(pagesRunnerHtml).digest("hex"),
  "9ebb9fa539b3666f9f7e287b660a84267f7bc6d5a360e00a17454fa003973a93",
  "To change the Pages runner, give it a new file name and add that name to every runner matcher in the Caddyfile.",
);
const pagesRunnerScript = pagesRunnerHtml.match(/<script>([\s\S]*?)<\/script>/u)?.[1];
assert.ok(pagesRunnerScript, "Pages runner needs its trusted inline bootstrap.");

for (const requiredHeader of [
  "Strict-Transport-Security",
  "Content-Security-Policy",
  "frame-ancestors 'none'",
  "Cross-Origin-Opener-Policy",
  "X-Frame-Options",
]) {
  assert.ok(
    caddy.includes(requiredHeader),
    `Caddy hardening is missing ${requiredHeader}.`,
  );
}
assert.match(caddy, /max-age=31536000, immutable/u);
assert.match(caddy, /no-cache, must-revalidate/u);
assert.match(caddy, /encode zstd gzip/u);
assert.match(caddy, /reverse_proxy http:\/\/10\.77\.0\.2:8081/u);
assert.equal(
  caddy.match(/header_up X-Forwarded-For \{remote_host\}/gu)?.length,
  2,
  "Caddy must bind API rate-limit identity to the direct public client on both proxy routes.",
);
assert.doesNotMatch(caddy, /reverse_proxy http:\/\/65\.108\.122\.87/u);
assert.match(
  caddy,
  /http:\/\/77\.42\.91\.106 \{\s+import common_access_log\s+respond "HTTPS hostname required\." 421\s+\}/u,
);
assert.doesNotMatch(
  caddy,
  /http:\/\/77\.42\.91\.106 \{\s+import common_id_app\s+\}/u,
);
assert.match(caddy, /handle \/health\*/u);
assert.match(caddy, /not path \/assets\/\* \/api\/\* \/health\*/u);
assert.match(
  caddy,
  /\(common_headers\)[\s\S]*frame-src 'self';/u,
);
assert.match(
  caddy,
  /\(landing_headers\)[\s\S]*frame-src 'self' https:\/\/www\.youtube\.com https:\/\/www\.youtube-nocookie\.com/u,
);
const commonHeaders = caddy.match(/^\(common_headers\) \{[\s\S]*?^\}/mu)?.[0];
assert.ok(commonHeaders, "Shared app headers must remain explicit.");
function headerPolicy(name) {
  const header = commonHeaders.match(new RegExp(`^\\theader @${name} \\{([\\s\\S]*?)^\\t\\}`, "mu"))?.[1];
  assert.ok(header, `Missing scoped policy: ${name}.`);
  return header.match(/Content-Security-Policy "([^"]+)"/u)?.[1];
}
function headerMatcher(name) {
  const matcher = commonHeaders.match(new RegExp(`^\\t@${name} \\{([\\s\\S]*?)^\\t\\}`, "mu"))?.[1];
  assert.ok(matcher, `Missing scoped matcher: ${name}.`);
  return matcher.trim().split("\n").map((line) => line.trim());
}
const parentPolicy = headerPolicy("parent_document");
assert.ok(parentPolicy.includes("frame-src 'self';"));
assert.doesNotMatch(parentPolicy, /youtube/u);
assert.deepEqual(headerMatcher("socialIdentityParents"), [
  "host code.proofofwork.me", "not path /pages-runner.html /pages-runner-v2.html",
]);
assert.equal(headerPolicy("socialIdentityParents"), parentPolicy.replace(
  "frame-src 'self';", "frame-src 'self' https://computer.proofofwork.me;",
));
assert.deepEqual(headerMatcher("socialVideoParents"), [
  "host boost.proofofwork.me publish.proofofwork.me", "not path /pages-runner.html /pages-runner-v2.html",
]);
assert.equal(headerPolicy("socialVideoParents"), parentPolicy.replace(
  "frame-src 'self';", "frame-src 'self' https://computer.proofofwork.me https://www.youtube-nocookie.com;",
));
assert.deepEqual(headerMatcher("computerVideoParent"), [
  "host computer.proofofwork.me", "not path /pages-runner.html /pages-runner-v2.html",
  "not {", "path /",
  'expression `{http.request.uri.query} == "social-identity-bridge=1"`', "}",
]);
assert.equal(headerPolicy("computerVideoParent"), parentPolicy.replace(
  "frame-src 'self';", "frame-src 'self' https://www.youtube-nocookie.com;",
));
assert.deepEqual(headerMatcher("socialIdentityBridge"), [
  "host computer.proofofwork.me", "path /",
  'expression `{http.request.uri.query} == "social-identity-bridge=1"`',
]);
assert.match(headerPolicy("socialIdentityBridge"), /frame-src 'none';/u);
assert.doesNotMatch(headerPolicy("socialIdentityBridge"), /youtube|unsafe-inline/u);
assert.equal(caddy.match(/https:\/\/www\.youtube-nocookie\.com/gu)?.length, 3,
  "Only the landing, social video and Computer parent policies may frame YouTube.");
assert.equal(caddy.match(/https:\/\/www\.youtube\.com/gu)?.length, 1,
  "Only the established landing policy permits the ordinary YouTube origin.");
const runnerHeaders = caddy.match(/^\(pages_runner_headers\) \{[\s\S]*?^\}/mu)?.[0];
assert.ok(runnerHeaders, "Pages needs its own HTTP runner policy.");
assert.doesNotMatch(caddy.replace(runnerHeaders, ""), /browser-sandbox|navigate-to|sandbox allow-scripts/u);
assert.match(runnerHeaders, /@pages_runner path \/pages-runner\.html \/pages-runner-v2\.html\n\theader @pages_runner \{/u);
assert.match(runnerHeaders, /X-Frame-Options "SAMEORIGIN"/u);
assert.match(runnerHeaders, /Referrer-Policy "no-referrer"/u);
assert.match(runnerHeaders, /sandbox allow-scripts"/u);
assert.doesNotMatch(runnerHeaders, /allow-same-origin|unsafe-eval|https:|wss:/u);
assert.doesNotMatch(runnerHeaders, /script-src[^;"]*'self'/u);
for (const directive of [
  "default-src 'none'", "base-uri 'none'", "object-src 'none'",
  "frame-ancestors 'self'", "form-action 'none'", "script-src 'unsafe-inline'",
  "connect-src 'none'", "frame-src 'none'", "child-src 'none'", "worker-src 'none'",
]) {
  assert.ok(runnerHeaders.includes(directive), `Pages runner policy is missing ${directive}.`);
}
for (const name of ["common_headers", "landing_headers"]) {
  const parentHeaders = caddy.match(new RegExp(`^\\(${name}\\) \\{[\\s\\S]*?^\\}`, "mu"))?.[0];
  assert.ok(parentHeaders, `Caddy is missing ${name}.`);
  assert.match(parentHeaders, /@parent_document not path \/pages-runner\.html \/pages-runner-v2\.html\n\theader @parent_document \{/u);
  assert.match(parentHeaders, /script-src 'self';/u);
  assert.match(parentHeaders, /frame-ancestors 'none'/u);
  assert.match(parentHeaders, /X-Frame-Options "DENY"/u);
  assert.match(parentHeaders, /import pages_runner_headers/u);
  assert.doesNotMatch(parentHeaders, /sandbox|script-src 'self' 'unsafe-inline'/u);
}
assert.equal(caddy.match(/sandbox allow-scripts/gu)?.length, 1);
assert.doesNotMatch(pagesRunnerHtml, /<script\s+[^>]*src=/u);
assert.equal(pagesRunnerHtml.match(/<script\b/gu)?.length, 1);
assert.doesNotMatch(pagesRunnerScript, /\b(?:parent|top)\s*\.|\b(?:postMessage|addEventListener|onmessage|unisat|signPsbt|sendBitcoin)\b/u);
// The runner has an http(s) address, so wallet extensions can inject into it.
// App source must only ever reach the nested srcdoc frame.
assert.doesNotMatch(pagesRunnerScript, /document\.(?:open|write|writeln)\b|innerHTML|allow-same-origin/u);
assert.match(pagesRunnerScript, /MAX_FRAGMENT_CHARACTERS = 1_000_000/u);
assert.match(pagesRunnerScript, /MAX_DOCUMENT_BYTES = 120_000/u);
assert.match(pagesRunnerScript, /new TextEncoder\(\)\.encode\(html\)\.byteLength > MAX_DOCUMENT_BYTES/u);

function runPagesRunner(hash, historyAllowed = true) {
  const result = { errors: [], frames: [] };
  runInNewContext(pagesRunnerScript, {
    TextEncoder,
    window: {
      location: { hash, pathname: "/pages-runner-v2.html", search: "" },
      history: { replaceState() { if (!historyAllowed) throw new Error("Opaque origin."); } },
      setTimeout(callback) { callback(); },
    },
    document: {
      readyState: "complete",
      body: { replaceChildren(node) {
        if (node.tag === "iframe") result.frames.push(node);
        else result.errors.push(node.textContent);
      } },
      createElement(tag) {
        const attributes = {};
        return { tag, attributes, style: {}, setAttribute(name, value) { attributes[name] = value; } };
      },
    },
  });
  return result;
}
const previewSource = "<!doctype html><p>Proof page</p>";
for (const historyAllowed of [true, false]) {
  const { frames, errors } = runPagesRunner(`#${encodeURIComponent(previewSource)}`, historyAllowed);
  assert.deepEqual(errors, []);
  assert.deepEqual(frames.map((frame) => frame.srcdoc), [previewSource]);
  assert.deepEqual(frames[0].attributes, { sandbox: "allow-scripts" });
  assert.equal(frames[0].src, undefined, "The app frame must not have an http(s) address.");
}
for (const invalidSource of ["", "#%E0%A4%A", `#${"a".repeat(1_000_001)}`, `#${encodeURIComponent("é".repeat(60_001))}`, `#${encodeURIComponent("a".repeat(120_001))}`]) {
  const result = runPagesRunner(invalidSource);
  assert.equal(result.frames.length, 0, "Invalid Pages source must never reach an app frame.");
  assert.equal(result.errors.length, 1, "Invalid Pages source needs a plain-text error.");
}
assert.equal(runPagesRunner(`#${encodeURIComponent("a".repeat(120_000))}`).frames.length, 1);
const localViteConfig = await loadConfigFromFile(
  { command: "serve", mode: "development" }, join(process.cwd(), "vite.config.ts"),
);
const runnerHeaderPlugin = localViteConfig?.config.plugins.flat(Infinity)
  .find((plugin) => plugin?.name === "proof-pages-runner-headers");
assert.ok(runnerHeaderPlugin, "Local app preview needs the HTTP sandbox in dev and preview.");
const expectedRunnerCsp = runnerHeaders.match(/Content-Security-Policy "([^"]+)"/u)?.[1];
for (const hook of ["configureServer", "configurePreviewServer"]) {
  let middleware;
  runnerHeaderPlugin[hook]({ middlewares: { use(handler) { middleware = handler; } } });
  assert.equal(typeof middleware, "function");
  for (const path of ["/pages-runner-v2.html", "/pages-runner-v2.html?preview=1", "/%70ages-runner-v2.html", "/folder/%2e%2e/pages-runner-v2.html"]) {
    const headers = {};
    let continued = 0;
    middleware({ url: path }, { setHeader(name, value) { headers[name] = value; } }, () => { continued += 1; });
    assert.equal(continued, 1);
    assert.equal(headers["Content-Security-Policy"], expectedRunnerCsp);
    assert.equal(headers["X-Frame-Options"], "SAMEORIGIN");
    assert.equal(headers["Referrer-Policy"], "no-referrer");
  }
  for (const path of ["/", "/pages-runner-v2.js", "/pages-runner-v2.html/other", "/?path=/pages-runner-v2.html"]) {
    const headers = {};
    middleware({ url: path }, { setHeader(name, value) { headers[name] = value; } }, () => {});
    assert.deepEqual(headers, {}, "Runner relaxation must not reach another document or script.");
  }
}
for (const redirectHost of [
  "proofofwork.me",
  "token.proofofwork.me",
  "tokens.proofofwork.me",
]) {
  assert.ok(
    caddy.includes(`${redirectHost} {\n\timport common_headers\n\tredir`),
    `${redirectHost} redirect must carry the security headers.`,
  );
}
assert.doesNotMatch(caddy, /activity\.proofofwork\.me/u);
assert.doesNotMatch(caddy, /pay2speak\.proofofwork\.me/u);

for (const service of [
  bitcoinService,
  caddyService,
  apiService,
  workerService,
  electrsService,
  privateApiProxy,
]) {
  assert.match(service, /LimitCORE=0/u);
  assert.match(service, /CapabilityBoundingSet=/u);
  assert.match(service, /ProtectKernelTunables=true/u);
}
assert.match(caddyService, /NoNewPrivileges=true/u);
assert.match(caddyService, /ProtectHome=true/u);
assert.match(caddyService, /Restart=on-failure/u);
assert.match(caddyService, /RestartSec=5s/u);
assert.match(
  caddyService,
  /CapabilityBoundingSet=\nCapabilityBoundingSet=CAP_NET_BIND_SERVICE/u,
);
assert.match(
  caddyService,
  /AmbientCapabilities=\nAmbientCapabilities=CAP_NET_BIND_SERVICE/u,
);
assert.match(workerService, /ProtectSystem=full/u);
assert.match(workerService, /ProtectHome=true/u);
assert.match(
  workerService,
  /^PartOf=postgresql@16-main\.service proofofwork-api\.service$/mu,
);
assert.match(workerService, /^Restart=always$/mu);
assert.match(workerService, /^WantedBy=postgresql@16-main\.service$/mu);
assert.match(
  apiNodeRuntime,
  /ExecStart=\nExecStart=\/opt\/node-v24\.18\.0-linux-x64\/bin\/node \/opt\/proofofwork-api\/server\/proof-api\.mjs/u,
);
assert.match(
  workerService,
  /ExecStart=\/opt\/node-v24\.18\.0-linux-x64\/bin\/node \/opt\/proofofwork-api\/scripts\/run-proof-indexer-worker\.mjs --loop/u,
);
assert.match(
  apiService,
  /EnvironmentFile=\/etc\/proofofwork-api\/proof-indexer-db\.env/u,
);
assert.match(
  workerService,
  /EnvironmentFile=\/etc\/proofofwork-api\/proof-indexer-db\.env/u,
);
assert.match(nodeRuntimeInstaller, /version="24\.18\.0"/u);
assert.match(
  nodeRuntimeInstaller,
  /expected_sha256="55aa7153f9d88f28d765fcdad5ae6945b5c0f98a36881703817e4c450fa76742"/u,
);
assert.match(nodeRuntimeInstaller, /sha256sum --check --strict/u);
assert.match(journaldStorage, /SystemMaxUse=1G/u);
assert.match(journaldStorage, /MaxRetentionSec=7day/u);
assert.match(logrotateTimer, /OnCalendar=hourly/u);
assert.match(rsyslogLogrotate, /hourly/u);
assert.match(ufwLogrotate, /create 0640 syslog adm/u);
assert.match(ufwTmpfiles, /f \/var\/log\/ufw\.log 0640 syslog adm/u);
assert.match(postgresBackupConfig, /max_slot_wal_keep_size = '16GB'/u);
assert.match(
  postgresBackupMount,
  /What=\/data\/proofofwork-postgres-backups\/physical/u,
);
assert.match(postgresBackupMount, /Options=bind,nodev,nosuid,noexec/u);
assert.match(postgresBackup, /pg_dump[\s\S]*--format=custom/u);
assert.match(postgresBackup, /pg_dumpall[\s\S]*--globals-only/u);
assert.match(postgresBackup, /pg_restore --list/u);
assert.match(postgresBackup, /sha256sum/u);
assert.match(postgresBackup, /\.dumpset/u);
assert.match(postgresBackup, /keep=1/u);
assert.match(
  mempoolLogRotation,
  /- \/data\/mempool\/nginx-logs:\/var\/log\/nginx/u,
);
assert.match(mempoolNginxRotation, /size 100M/u);
assert.match(mempoolNginxRotation, /rotate 14/u);
assert.match(mempoolNginxRotation, /create 0640 1000 1000/u);
assert.match(mempoolNginxRotation, /docker exec mempool-web-1 nginx -s reopen/u);
assert.doesNotMatch(mempoolNginxRotation, /copytruncate/u);
for (const service of ["db", "api", "web"]) {
  assert.match(
    mempoolLogRotation,
    new RegExp(
      `^  ${service}:[\\s\\S]*?^    logging:\n      driver: json-file\n      options:\n        max-size: "25m"\n        max-file: "4"$`,
      "mu",
    ),
    `Mempool ${service} container must retain bounded Docker json-file logs.`,
  );
}
assert.match(postgresBackup, /--retain-existing <verified-basename>/u);
assert.match(postgresBackup, /backup_retention_deleted/u);
assert.match(postgresBackup, /candidate_verify_reason=restore-catalog/u);
assert.match(postgresBackup, /predicate=%s/u);
assert.match(postgresBackup, /sha256sum --check --strict SHA256SUMS/u);
assert.ok(postgresBackup.includes('[[ "${#checksum_lines[@]}" -eq 2 ]]'));
assert.ok(postgresBackup.includes(String.raw`(globals\.sql|proof_indexer\.dump)`));
assert.match(postgresBackup, /pg_restore --list "\$\{path\}\/proof_indexer\.dump"/u);
assert.match(postgresBackup, /fuser --silent/u);
assert.match(postgresBackup, /rm --recursive --one-file-system/u);
assert.match(postgresBackup, /backup_root_device/u);
assert.match(postgresBackup, /mountpoint --quiet --/u);
assert.match(
  postgresBackup,
  /if ! \/usr\/bin\/find[\s\S]*\|[\s\S]*\/usr\/bin\/sort -z -nr >"\$\{retention_listing\}"; then/u,
);
assert.match(postgresBackup, /mapfile -d '' -t backups <"\$\{retention_listing\}"/u);
assert.doesNotMatch(postgresBackup, /mapfile[^\n]*< <\(/u);
assert.match(postgresBackup, /flock --exclusive --nonblock/u);
assert.match(postgresBackup, /temporary_set_identity/u);

const backupTestRoot = mkdtempSync(join(tmpdir(), "pow-logical-backup-contract-"));
try {
  const backupRoot = join(backupTestRoot, "logical");
  const fixturePath = join(backupTestRoot, "logical-backup-fixture.sh");
  const dumpHelper = join(backupTestRoot, "pg-dump-helper");
  const globalsHelper = join(backupTestRoot, "pg-dumpall-helper");
  const psqlHelper = join(backupTestRoot, "psql-helper");
  const restoreHelper = join(backupTestRoot, "pg-restore-helper");
  const failingFindHelper = join(backupTestRoot, "find-helper");
  mkdirSync(backupRoot, { mode: 0o700 });
  writeFileSync(join(backupRoot, '.cgroup-fixture'), '0::/system.slice/proofofwork-postgres-logical-backup.service\n');
  const seededNames = Array.from(
    { length: 15 },
    (_, index) =>
      `proof_indexer-202607${String(index + 1).padStart(2, "0")}T031500Z.dumpset`,
  );
  for (const name of seededNames) {
    mkdirSync(join(backupRoot, name), { mode: 0o700 });
  }
  const fileWriter = `#!/usr/bin/env bash
set -Eeuo pipefail
output=""
for argument in "$@"; do
  case "\${argument}" in
    --file=*) output="\${argument#--file=}" ;;
  esac
done
[[ -n "\${output}" ]]
printf 'fault-injection backup bytes\\n' >"\${output}"
`;
  writeFileSync(dumpHelper, fileWriter);
  writeFileSync(globalsHelper, fileWriter);
  writeFileSync(
    psqlHelper,
    "#!/usr/bin/env bash\nprintf '1048576\\n'\n",
  );
  writeFileSync(restoreHelper, "#!/usr/bin/env bash\nexit 0\n");
  writeFileSync(
    failingFindHelper,
    `#!/usr/bin/env bash
printf '9999999999.0 proof_indexer-20260701T031500Z.dumpset\\0'
exit 41
`,
  );
  for (const helper of [
    dumpHelper,
    globalsHelper,
    psqlHelper,
    restoreHelper,
    failingFindHelper,
  ]) {
    chmodSync(helper, 0o700);
  }
  const fixture = postgresBackup
    .replaceAll('/proc/self/cgroup', join(backupRoot, '.cgroup-fixture'))
    .replace(
      'backup_root="/data/proofofwork-postgres-backups/logical"',
      `backup_root="${backupRoot}"`,
    )
    .replaceAll("/usr/bin/pg_dumpall", globalsHelper)
    .replaceAll("/usr/bin/pg_dump", dumpHelper)
    .replaceAll("/usr/bin/psql", psqlHelper)
    .replaceAll("/usr/bin/pg_restore", restoreHelper)
    .replaceAll("/usr/bin/find", failingFindHelper);
  writeFileSync(fixturePath, fixture);
  chmodSync(fixturePath, 0o700);

  const result = spawnSync("/usr/bin/bash", [fixturePath], {
    encoding: "utf8",
  });
  assert.notEqual(result.status, 0, "failed retention discovery must abort");
  assert.match(
    result.stderr,
    /Unable to enumerate logical backup retention safely/u,
  );
  for (const name of seededNames) {
    assert.equal(
      existsSync(join(backupRoot, name)),
      true,
      `retention discovery failure removed ${name}`,
    );
  }
  const completedNames = readdirSync(backupRoot).filter((name) =>
    /^proof_indexer-[0-9]{8}T[0-9]{6}Z\.dumpset$/u.test(name),
  );
  assert.equal(
    completedNames.length,
    seededNames.length + 1,
    "the freshly completed backup must survive retention discovery failure",
  );
  const newName = completedNames.find((name) => !seededNames.includes(name));
  assert.ok(newName, "fault injection did not leave one new completed dump set");
  for (const file of ["proof_indexer.dump", "globals.sql", "SHA256SUMS"]) {
    assert.equal(existsSync(join(backupRoot, newName, file)), true);
  }

  writeFileSync(restoreHelper, "#!/usr/bin/env bash\nexit 37\n");
  chmodSync(restoreHelper, 0o700);
  const diagnosticFixture = postgresBackup
    .replaceAll('/proc/self/cgroup', join(backupRoot, '.cgroup-fixture'))
    .replace(
      'backup_root="/data/proofofwork-postgres-backups/logical"',
      `backup_root="${backupRoot}"`,
    )
    .replaceAll("/usr/bin/pg_dumpall", globalsHelper)
    .replaceAll("/usr/bin/pg_dump", dumpHelper)
    .replaceAll("/usr/bin/psql", psqlHelper)
    .replaceAll("/usr/bin/pg_restore", restoreHelper);
  writeFileSync(fixturePath, diagnosticFixture);
  chmodSync(fixturePath, 0o700);
  const diagnosticResult = spawnSync(
    "/usr/bin/bash",
    [fixturePath, "--retain-existing", newName],
    {
      encoding: "utf8",
    },
  );
  assert.notEqual(
    diagnosticResult.status,
    0,
    "a current dump with a failed restore catalog must remain fail-closed",
  );
  assert.match(
    diagnosticResult.stderr,
    /predicate=restore-catalog/u,
    "the failed current-backup predicate must be logged",
  );
  for (const name of seededNames) {
    assert.equal(
      existsSync(join(backupRoot, name)),
      true,
      `diagnostic failure removed older backup ${name}`,
    );
  }
  assert.equal(
    existsSync(join(backupRoot, newName)),
    true,
    "restore-catalog failure removed the current completed backup",
  );
  for (const file of ["proof_indexer.dump", "globals.sql", "SHA256SUMS"]) {
    assert.equal(existsSync(join(backupRoot, newName, file)), true);
  }
} finally {
  rmSync(backupTestRoot, { recursive: true, force: true });
}

const overlapTestRoot = mkdtempSync(
  join(tmpdir(), "pow-logical-backup-overlap-contract-"),
);
let overlapFirstCompletion;
try {
  const backupRoot = join(overlapTestRoot, "logical");
  const fixturePath = join(overlapTestRoot, "logical-backup-overlap-fixture.sh");
  const dumpHelper = join(overlapTestRoot, "blocking-pg-dump-helper");
  const globalsHelper = join(overlapTestRoot, "pg-dumpall-helper");
  const psqlHelper = join(overlapTestRoot, "psql-helper");
  const restoreHelper = join(overlapTestRoot, "pg-restore-helper");
  const startedPath = join(overlapTestRoot, "dump-started");
  const releasePath = join(overlapTestRoot, "release-dump");
  const fixedTimestamp = "20260826T031500Z";
  const temporarySet = join(
    backupRoot,
    `.proof_indexer-${fixedTimestamp}.dumpset.tmp`,
  );
  const finalSet = join(
    backupRoot,
    `proof_indexer-${fixedTimestamp}.dumpset`,
  );
  mkdirSync(backupRoot, { mode: 0o700 });
  writeFileSync(join(backupRoot, '.cgroup-fixture'), '0::/system.slice/proofofwork-postgres-logical-backup.service\n');
  writeFileSync(
    dumpHelper,
    `#!/usr/bin/env bash
set -Eeuo pipefail
output=""
for argument in "$@"; do
  case "\${argument}" in
    --file=*) output="\${argument#--file=}" ;;
  esac
done
[[ -n "\${output}" ]]
printf 'overlap backup bytes\\n' >"\${output}"
printf 'started\\n' >"${startedPath}"
for _attempt in {1..500}; do
  if [[ -e "${releasePath}" ]]; then
    exit 0
  fi
  /usr/bin/sleep 0.01
done
exit 71
`,
  );
  writeFileSync(
    globalsHelper,
    `#!/usr/bin/env bash
set -Eeuo pipefail
output=""
for argument in "$@"; do
  case "\${argument}" in
    --file=*) output="\${argument#--file=}" ;;
  esac
done
[[ -n "\${output}" ]]
printf 'overlap globals bytes\\n' >"\${output}"
`,
  );
  writeFileSync(
    psqlHelper,
    "#!/usr/bin/env bash\nprintf '1048576\\n'\n",
  );
  writeFileSync(restoreHelper, "#!/usr/bin/env bash\nexit 0\n");
  for (const helper of [dumpHelper, globalsHelper, psqlHelper, restoreHelper]) {
    chmodSync(helper, 0o700);
  }
  const fixture = postgresBackup
    .replaceAll('/proc/self/cgroup', join(backupRoot, '.cgroup-fixture'))
    .replace(
      'backup_root="/data/proofofwork-postgres-backups/logical"',
      `backup_root="${backupRoot}"`,
    )
    .replace(
      'timestamp="$(date -u +%Y%m%dT%H%M%SZ)"',
      `timestamp="${fixedTimestamp}"`,
    )
    .replaceAll("/usr/bin/pg_dumpall", globalsHelper)
    .replaceAll("/usr/bin/pg_dump", dumpHelper)
    .replaceAll("/usr/bin/psql", psqlHelper)
    .replaceAll("/usr/bin/pg_restore", restoreHelper);
  writeFileSync(fixturePath, fixture);
  chmodSync(fixturePath, 0o700);

  const first = spawn("/usr/bin/bash", [fixturePath], {
    stdio: ["ignore", "pipe", "pipe"],
  });
  let firstStdout = "";
  let firstStderr = "";
  first.stdout.setEncoding("utf8");
  first.stderr.setEncoding("utf8");
  first.stdout.on("data", (chunk) => {
    firstStdout += chunk;
  });
  first.stderr.on("data", (chunk) => {
    firstStderr += chunk;
  });
  overlapFirstCompletion = new Promise((resolve, reject) => {
    first.once("error", reject);
    first.once("close", (status, signal) => {
      resolve({ signal, status, stderr: firstStderr, stdout: firstStdout });
    });
  });
  for (let attempt = 0; attempt < 500 && !existsSync(startedPath); attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  assert.equal(existsSync(startedPath), true, "first backup did not reach pg_dump");
  assert.equal(existsSync(temporarySet), true, "first backup owns no temporary set");

  const overlap = spawnSync("/usr/bin/bash", [fixturePath], {
    encoding: "utf8",
  });
  assert.notEqual(overlap.status, 0, "overlapping backup unexpectedly ran");
  assert.match(overlap.stderr, /Another logical backup operation holds/u);
  assert.equal(
    existsSync(temporarySet),
    true,
    "overlapping cleanup removed the first invocation's temporary set",
  );
  assert.equal(
    existsSync(join(temporarySet, "proof_indexer.dump")),
    true,
    "overlapping cleanup removed the active dump",
  );

  writeFileSync(releasePath, "release\n");
  const firstResult = await overlapFirstCompletion;
  assert.equal(firstResult.status, 0, firstResult.stderr);
  assert.equal(firstResult.signal, null);
  assert.equal(existsSync(temporarySet), false);
  assert.equal(existsSync(finalSet), true);
} finally {
  const releasePath = join(overlapTestRoot, "release-dump");
  if (!existsSync(releasePath)) {
    writeFileSync(releasePath, "release\n");
  }
  if (overlapFirstCompletion) {
    await overlapFirstCompletion;
  }
  rmSync(overlapTestRoot, { recursive: true, force: true });
}

assert.match(postgresBackupService, /ProtectSystem=strict/u);
assert.match(
  postgresBackupService,
  /ReadWritePaths=\/data\/proofofwork-postgres-backups\/logical/u,
);
assert.match(postgresBackupTimer, /OnCalendar=\*-\*-\* 03:15:00 UTC/u);
assert.match(summaryRouteHealthService, /^User=powadmin$/mu);
assert.match(summaryRouteHealthService, /^Group=powadmin$/mu);
assert.match(
  summaryRouteHealthService,
  /^ExecStart=\/usr\/bin\/node \/usr\/local\/sbin\/proofofwork-summary-route-health$/mu,
);
assert.match(summaryRouteHealthService, /^ProtectSystem=strict$/mu);
assert.match(summaryRouteHealthService, /^ProtectHome=true$/mu);
assert.match(summaryRouteHealthService, /^CapabilityBoundingSet=$/mu);
assert.match(summaryRouteHealthService, /^AmbientCapabilities=$/mu);
assert.match(summaryRouteHealthTimer, /^OnCalendar=\*:0\/5$/mu);
assert.match(summaryRouteHealthTimer, /^Persistent=true$/mu);
assert.match(summaryRouteHealth, /WORK_AMO_V8_DECLARATION_TXID/u);
assert.match(summaryRouteHealth, /activeInvariantFailures/u);
assert.match(summaryRouteHealth, /staleReadiness/u);
assert.match(summaryRouteHealth, /route-latency-warning/u);
assert.match(postgresBasebackupTimer, /Persistent=true/u);
assert.match(
  releasePrune,
  /Refusing unapproved release-retention target/u,
);
assert.match(releasePrune, /checksum_lines/u);
assert.match(releasePrune, /referenced_name.*!=.*name/u);
assert.match(releasePrune, /sha256sum --check --status --strict/u);
for (const directive of [
  "NoNewPrivileges=true",
  "PrivateDevices=true",
  "PrivateTmp=true",
  "ProtectControlGroups=true",
  "ProtectHome=true",
  "ProtectKernelLogs=true",
  "ProtectKernelModules=true",
  "ProtectKernelTunables=true",
  "ProtectSystem=full",
  "RestrictSUIDSGID=true",
  "LockPersonality=true",
  "RestrictRealtime=true",
  "SystemCallArchitectures=native",
]) {
  assert.ok(
    electrsService.includes(directive),
    `Electrs hardening is missing ${directive}.`,
  );
}
assert.match(electrsService, /^CapabilityBoundingSet=$/mu);
assert.match(electrsService, /^AmbientCapabilities=$/mu);
assert.match(electrsService, /After=docker\.service/u);
assert.match(
  electrsService,
  /ExecStartPre=\+\/usr\/local\/sbin\/proofofwork-bitcoin-rpc-bridge-ready/u,
);
assert.match(
  electrsNetwork,
  /^electrum_rpc_addr = "172\.27\.0\.1:50001"$/mu,
);
assert.doesNotMatch(electrsNetwork, /0\.0\.0\.0|\[::\]/u);
assert.match(bitcoinService, /ProtectSystem=full/u);
assert.match(bitcoinService, /NoNewPrivileges=true/u);
assert.match(bitcoinService, /After=docker\.service/u);
assert.match(
  bitcoinService,
  /ExecStartPre=\+\/usr\/local\/sbin\/proofofwork-bitcoin-rpc-bridge-ready/u,
);
assert.match(bitcoinRpcNetwork, /^rpcbind=127\.0\.0\.1$/mu);
assert.match(bitcoinRpcNetwork, /^rpcbind=172\.27\.0\.1$/mu);
assert.match(bitcoinRpcNetwork, /^rpcallowip=172\.27\.0\.0\/16$/mu);
assert.doesNotMatch(bitcoinRpcNetwork, /0\.0\.0\.0|172\.16\.0\.0\/12/u);
assert.match(bitcoinBridgeCheck, /network_name="mempool_mempool"/u);
assert.match(bitcoinBridgeCheck, /expected_cidr="172\.27\.0\.1\/16"/u);
assert.match(bitcoinBridgeCheck, /docker network inspect/u);
assert.match(privateApi, /Environment=HOST=127\.0\.0\.1/u);

// The build process must start with the same runtime and heap as the API.
const apiHeapLimit = readFileSync(
  "deploy/proofofwork-api-node-heap-limit.conf",
  "utf8",
);
const execStart = (text) =>
  [...text.matchAll(/^ExecStart=(.+)$/gmu)].map((match) => match[1]);
assert.equal(execStart(apiHeapLimit).length, 1);
assert.deepEqual(
  execStart(readFileSync("deploy/proofofwork-api-summary-build.service", "utf8")),
  execStart(apiHeapLimit),
);

// The summary-build process is a second copy of the API. It must stay on
// loopback, on its own port and cache folder, and serve only the build role.
const summaryBuildService = readFileSync(
  "deploy/proofofwork-api-summary-build.service",
  "utf8",
);
const summaryBuildRole = readFileSync(
  "deploy/proofofwork-api-summary-build-role.conf",
  "utf8",
);
const summaryBuildWorker = readFileSync(
  "deploy/proofofwork-indexer-worker-summary-build.conf",
  "utf8",
);
const environmentValues = (text, name) =>
  [...text.matchAll(new RegExp(`^Environment=${name}=(.*)$`, "gmu"))].map(
    (match) => match[1],
  );
for (const unit of [summaryBuildService, summaryBuildRole]) {
  assert.deepEqual(environmentValues(unit, "HOST"), ["127.0.0.1"]);
  assert.deepEqual(environmentValues(unit, "PORT"), ["8082"]);
}
assert.deepEqual(environmentValues(summaryBuildRole, "POW_API_ROLE"), [
  "summary-build",
]);
const publicApiCacheDir = environmentValues(apiService, "POW_API_CACHE_DIR");
const summaryBuildCacheDir = environmentValues(
  summaryBuildRole,
  "POW_API_CACHE_DIR",
);
assert.equal(publicApiCacheDir.length, 1);
assert.deepEqual(summaryBuildCacheDir, [
  "/data/proofofwork-api-summary-build-cache",
]);
assert.notEqual(summaryBuildCacheDir[0], publicApiCacheDir[0]);
assert.ok(
  !summaryBuildCacheDir[0].startsWith(`${publicApiCacheDir[0]}/`) &&
    !publicApiCacheDir[0].startsWith(`${summaryBuildCacheDir[0]}/`),
  "The two API processes must not nest their cache folders.",
);
assert.match(
  summaryBuildRole,
  /^RequiresMountsFor=\/data\/proofofwork-api-summary-build-cache$/mu,
);
// The shared drop-ins set ProtectSystem=strict with only the public cache
// folder writable, so the build role must open its own folder.
assert.match(
  summaryBuildRole,
  /^ReadWritePaths=-\/data\/proofofwork-api-summary-build-cache$/mu,
);
for (const hardening of [
  "User=powadmin",
  "NoNewPrivileges=true",
  "ProtectHome=true",
  "ProtectSystem=full",
  "PrivateTmp=true",
]) {
  assert.ok(summaryBuildService.includes(`\n${hardening}\n`), hardening);
}
assert.ok(!/CORS_ORIGIN/u.test(summaryBuildService));
assert.deepEqual(
  environmentValues(summaryBuildWorker, "POW_SUMMARY_BUILD_API_BASE"),
  ["http://127.0.0.1:8082"],
);
assert.match(
  summaryBuildWorker,
  /^After=proofofwork-api-summary-build\.service$/mu,
);
assert.ok(
  !workerService.includes("POW_SUMMARY_BUILD_API_BASE"),
  "The build address is opt-in through its own drop-in.",
);
assert.match(privateApiSocket, /ListenStream=10\.77\.0\.2:8081/u);
assert.match(privateApiSocket, /BindsTo=wg-quick@wg0\.service/u);
assert.match(privateApiSocket, /PartOf=wg-quick@wg0\.service/u);
// The late listener must retain normal initialization and shutdown ordering.
const socketAfter = privateApiSocket.match(/^After=(.*)$/mu)?.[1].split(/\s+/u) || [];
for (const target of ["sysinit.target", "network-online.target", "wg-quick@wg0.service"]) {
  assert.ok(socketAfter.includes(target), `Listener must wait for ${target}.`);
}
assert.match(privateApiSocket, /^Requires=sysinit\.target$/mu);
assert.match(privateApiSocket, /^Before=shutdown\.target$/mu);
assert.match(privateApiSocket, /^Conflicts=shutdown\.target$/mu);
const bootCheck = spawnSync(process.execPath, ["--test", "scripts/check-service-boot.test.mjs"], {
  encoding: "utf8",
});
assert.equal(bootCheck.status, 0, bootCheck.error?.message || bootCheck.stdout + bootCheck.stderr);
assert.match(privateApiProxy, /systemd-socket-proxyd 127\.0\.0\.1:8081/u);
assert.match(privateApiProxy, /ProtectSystem=strict/u);
assert.match(privateApiProxy, /BindsTo=wg-quick@wg0\.service/u);
assert.match(
  privateApiProxy,
  /PartOf=proofofwork-api-wg\.socket wg-quick@wg0\.service/u,
);

for (const broadcastLimit of [
  "POW_API_BROADCAST_RATE_WINDOW_MS=60000",
  "POW_API_BROADCAST_RATE_PER_CLIENT=12",
  "POW_API_BROADCAST_RATE_GLOBAL=120",
  "POW_API_BROADCAST_CONCURRENCY_MAX=4",
]) {
  assert.ok(
    apiService.includes(broadcastLimit),
    `API hardening is missing ${broadcastLimit}.`,
  );
}

for (const electrumLimit of [
  "ELECTRUM_HOST=172.27.0.1",
  "ELECTRUM_PORT=50001",
  "ELECTRUM_MAX_IN_FLIGHT=8",
  "ELECTRUM_MAX_QUEUE=256",
  "ELECTRUM_MAX_RESPONSE_BYTES=16777216",
]) {
  assert.ok(
    apiService.includes(electrumLimit),
    `API hardening is missing ${electrumLimit}.`,
  );
}
for (const bitcoinRpcLimit of [
  "BITCOIN_RPC_GETRAWTRANSACTION_MAX_IN_FLIGHT=4",
  "BITCOIN_RPC_GETRAWTRANSACTION_MAX_QUEUE=64",
  "BITCOIN_RPC_GETRAWTRANSACTION_QUEUE_WAIT_MS=5000",
  "BITCOIN_RPC_BUSY_RETRIES=3",
  "BITCOIN_RPC_BUSY_RETRY_BASE_MS=100",
  "BITCOIN_RPC_BUSY_RETRY_MAX_MS=1000",
]) {
  assert.ok(
    apiService.includes(bitcoinRpcLimit),
    `API hardening is missing ${bitcoinRpcLimit}.`,
  );
}
assert.match(apiService, /WALLET_SCOPED_INDEX_WAIT_MS=10000/u);
assert.match(workerService, /ELECTRUM_HOST=172\.27\.0\.1/u);
assert.match(workerService, /ELECTRUM_PORT=50001/u);

assert.doesNotMatch(html, /favicon\.png/u);
assert.match(html, /apple-touch-icon\.png/u);

console.log("Hardening contract checks passed.");
