import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import test from "node:test";

// The V7 release family is exercised by the real stager, publisher, provenance
// and retention helpers in isolated fixtures. No production host is contacted.
const repository = fileURLToPath(new URL("..", import.meta.url));
for (const [command, args] of [
  ["/usr/bin/python3", ["-I", "-B", "scripts/check-ui-liquidity-release.py"]],
  ["/usr/bin/python3", ["-I", "-B", "scripts/check-ui-compatibility-boundaries.py"]],
  ["/usr/bin/python3", ["-I", "-B", "scripts/check-ui-pay-release.py"]],
  ["/usr/bin/python3", ["-I", "-B", "deploy/search/check-install-ui.test.py"]],
  [process.execPath, ["scripts/check-ui-ops-contract.mjs"]],
]) {
  test(args.at(-1), () => {
    const result = spawnSync(command, args, {
      cwd: repository,
      encoding: "utf8",
      timeout: 900_000,
      maxBuffer: 4 * 1024 ** 2,
      env: { ...process.env, PYTHONDONTWRITEBYTECODE: "1" },
    });
    assert.equal(result.status, 0, result.error?.message ?? result.stderr + result.stdout);
  });
}
