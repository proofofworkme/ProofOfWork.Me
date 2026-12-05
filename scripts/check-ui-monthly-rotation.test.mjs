import test from "node:test";
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";

const cwd = fileURLToPath(new URL("..", import.meta.url));
const suites = [
  ["monthly log guards and initial completion bridge", "deploy/ui-retention/check-monthly-log-rotation.test.py"],
  ["monthly upgrade lineage and historical recovery", "deploy/ui-retention/check-monthly-lineage.test.py"],
  ["failed-prepare repair proofs for both pinned releases", "deploy/ui-retention/check-failed-prepare-repair.test.py"],
  ["failed-prepare review of the stranded begin", "deploy/ui-retention/check-failed-prepare-review.test.py"],
  ["failed-prepare reconciler boundaries and journalled switch", "deploy/ui-retention/check-failed-prepare-driver.test.py"],
];

for (const [name, path] of suites) {
  test(name, {timeout: 120_000}, t => {
    const result = spawnSync("python3", ["-I", "-B", path], {
      cwd, encoding: "utf8", timeout: 110_000, maxBuffer: 4 * 1024 * 1024,
    });
    const output = (result.stdout ?? "") + (result.stderr ?? "");
    assert.equal(result.error, undefined, result.error?.message);
    assert.equal(result.status, 0, output);
    assert.match(output, /Ran [1-9][0-9]* tests? in /u, "Python suite did not execute tests");
    assert.doesNotMatch(output, /OK \(skipped=/u, "Required monthly regressions must not be skipped");
    t.diagnostic(output.trim().split("\n").slice(-4).join("\n"));
  });
}
