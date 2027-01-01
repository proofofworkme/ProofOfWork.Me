import assert from "node:assert/strict";
import test from "node:test";
import { workAmoV5CanonicalExpiryMs } from "../../../server/work-amo-v5.mjs";
import { saleEndState } from "./saleEnd.mjs";

const NOW = Date.parse("2027-01-15T12:00:00.000Z");
const DAY = 24 * 60 * 60 * 1000;
const after = (ms) => new Date(NOW + ms).toISOString();

test("a sale without an end stays open", () => {
  for (const none of [undefined, null, "", "  "]) assert.equal(saleEndState(none, NOW), "open");
});

test("a sale closes a day before its end and has ended once the end has passed", () => {
  for (const [timeLeft, state] of [[DAY + 1, "open"], [DAY, "closing"], [0, "closing"], [-1, "ended"], [-DAY, "ended"]]) {
    assert.equal(saleEndState(after(timeLeft), NOW), state, `${timeLeft} ms left`);
  }
});

test("an end counts as the index reads it, and any other text as ended", () => {
  for (const end of [after(2 * DAY), "9999-12-31T23:59:59.999Z"]) {
    assert.equal(workAmoV5CanonicalExpiryMs(end), Date.parse(end));
    assert.equal(saleEndState(end, NOW), "open");
  }
  for (const end of ["2027-02-01", "2027-02-01T00:00:00Z", "2027-02-01T00:00:00.000+00:00", "2027-02-01T00:00:00.000", "2027-02-01 00:00:00.000Z",
    "2027-02-01t00:00:00.000z", "2027-02-30T12:00:00.000Z", "2027-02-01T24:00:00.000Z", "+010000-01-01T00:00:00.000Z", "1800000000", "never"]) {
    assert.ok(Number.isNaN(workAmoV5CanonicalExpiryMs(end)), end);
    assert.equal(saleEndState(end, NOW), "ended", end);
  }
});
