import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { growthLogAxis, growthMagnitude } from "../src/features/growth/growthDisplay.mjs";
import { CURRENT_GROWTH_PRODUCT_COVERAGE } from "../src/features/growth/currentGrowthModel.mjs";
import { GROWTH_PRODUCT_COVERAGE } from "../src/features/growth/growthForecast.mjs";
test("large values remain bounded presentation, invalid values are not zero", () => {
  assert.equal(growthMagnitude(0), "0");
  assert.equal(growthMagnitude(21000000), "21M");
  assert.match(growthMagnitude(9.007199254740993e25), /E/);
  assert.ok(growthMagnitude(-9.007199254740993e25).length < 15);
  for (const value of [NaN, Infinity, -Infinity]) assert.equal(growthMagnitude(value), "Unavailable");
});
test("canonical menu surfaces all have explicit coverage without adding value lanes", () => {
  const source = readFileSync(new URL("../src/app/appLinks.ts", import.meta.url), "utf8");
  const appLinks = source.split("export const APP_LINKS:")[1].split("];", 1)[0];
  const labels = [...appLinks.matchAll(/label: "([^"\n]+)"/g)].map((match) => match[1]);
  assert.ok(labels.length >= 21);
  for (const label of labels) assert.ok(CURRENT_GROWTH_PRODUCT_COVERAGE.some((entry) => entry.name === label || (label === "Credit" && entry.product === "credit")), label);
  assert.equal(new Set(GROWTH_PRODUCT_COVERAGE.map((entry) => entry.product)).size, GROWTH_PRODUCT_COVERAGE.length);
  assert.equal(GROWTH_PRODUCT_COVERAGE.find((entry) => entry.product === "permission").role, "shared");
  assert.match(GROWTH_PRODUCT_COVERAGE.find((entry) => entry.product === "dns").modeledLane, /No standalone DNS forecast/);
});
test("the chart axis keeps short labels, few ticks and headroom at any scale", () => {
  const wide = growthLogAxis([14_000_000, 535_300_000, 1.986e9, 1.721e20]);
  assert.equal(wide.max, 1e21);
  assert.deepEqual(wide.ticks.map(growthMagnitude), ["1B", "1T", "1E15", "1E18", "1E21"]);
  assert.ok(wide.ticks.every((tick) => tick >= wide.min && tick <= wide.max && growthMagnitude(tick).length <= 5));
  const narrow = growthLogAxis([14_000_000, 2e12]);
  assert.deepEqual(narrow.ticks.map(growthMagnitude), ["100M", "1B", "10B", "100B", "1T", "10T"]);
  assert.ok(narrow.max >= 2e12 * 1.2);
  assert.deepEqual(growthLogAxis([]), { max: 10_000_000, min: 1, ticks: [10, 1000, 100_000, 10_000_000] });
  assert.equal(growthLogAxis([NaN, -5, 3e6]).max, 10_000_000);
});
test("the chart draws its ticks from the shared axis and the bounded label", () => {
  const app = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
  const chart = app.split("function GrowthLineChart(")[1].split("\nfunction ")[0];
  assert.ok(chart.includes("growthLogAxis(yValues)"));
  assert.ok(chart.includes("{growthMagnitude(tick)}"));
  assert.ok(!chart.includes("growthCompactNumber"));
});
