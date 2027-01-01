// CI runs only the .test.mjs files an upgrade names in release-impact.json, and
// only from src, server and scripts. The checks below are plain scripts or live
// elsewhere, so nothing ran them there, and one stayed broken on main for three
// weeks. Each one runs here in a process of its own.
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const run = promisify(execFile);
const checks = [
  ...["check-work-amo-v5", "check-work-amo-v6", "check-work-amo-v8", "check-work-amo-v8-gates",
    "check-work-precision-v2", "check-api-truth-contract", "check-h19-work-capacity-client",
    "check-index-recovery-behavior", "check-server-free-identifiers", "check-ui-contract",
  ].map((name) => ({ name, command: process.execPath, args: [`scripts/${name}.mjs`] })),
  // Only the List rules: another test of that file sometimes meets a locked database.
  { name: "local signer, WORK List rules", command: process.execPath, output: /^# pass 2$/mu,
    args: ["--test", "--test-reporter=tap", "--test-name-pattern=WORK List", "local/permission-controller/controller.test.mjs"] },
  { name: "node tools for the 2,500,000-proof face", command: "python3",
    args: ["-I", "-B", "deploy/amo-tier-2500000/check-tools.test.py"] },
];

for (const { name, command, args, output } of checks) {
  // The node tool tests take minutes on a busy computer. The limit only ends a check that hangs.
  test(name, { timeout: 900_000 }, async ({ signal }) => {
    let result;
    try {
      // A child that inherits the runner's context would skip its own tests.
      result = await run(command, args, { signal, cwd: fileURLToPath(new URL("..", import.meta.url)),
        env: { ...process.env, NODE_TEST_CONTEXT: undefined }, maxBuffer: 64 * 1024 * 1024 });
    } catch (error) {
      throw new Error(`${name} failed\n${String(error.stdout ?? "").slice(-3000)}\n${String(error.stderr ?? error.message).slice(-6000)}`);
    }
    if (output) assert.match(result.stdout, output);
  });
}
