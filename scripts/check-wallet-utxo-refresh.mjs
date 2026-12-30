import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";

const source = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
const ast = ts.createSourceFile("App.tsx", source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
// The effect reads through the app's visible read helpers, so run their real source too.
const loopSource = ts.transpileModule(readFileSync(new URL("../src/shared/api/useVisibleReadLoop.ts", import.meta.url), "utf8"),
  { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText;
let effect;
function visit(node) {
  if (ts.isCallExpression(node) && node.expression.getText(ast) === "useEffect" &&
      node.arguments[0]?.getText(ast).includes("const loadAccountUtxos =")) effect = node.arguments[0];
  ts.forEachChild(node, visit);
}
visit(ast);
assert.ok(effect);
function deferred() {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}
function fixture() {
  const wallet = [], chain = [], state = {}, stops = [];
  let refresh;
  // The page events and timers are stand-ins: Node has no page, and no timer has to fire here.
  const page = { addEventListener() {}, removeEventListener() {} };
  const context = vm.createContext({ address: "wallet", network: "livenet",
    AbortController, AbortSignal, DOMException, exports: {}, setTimeout: () => 1, clearTimeout() {},
    window: page, document: { ...page, visibilityState: "visible" },
    fetchUtxos: () => { const d = deferred(); wallet.push(d); return d.promise; },
    fetchAddressApiUtxos: () => { const d = deferred(); chain.push(d); return d.promise; },
    errorMessage: (error) => error.message,
  });
  vm.runInContext(loopSource, context);
  const { createVisibleReadLoop } = context.exports;
  // One loop never overlaps its own reads. Each refresh starts another real loop on the same
  // read, so that a late reply reaches the effect's own guard.
  context.createVisibleReadLoop = (read, intervalMs) => {
    refresh = () => { stops.push(createVisibleReadLoop(read, intervalMs)); };
    refresh();
    return () => stops.forEach((stop) => stop());
  };
  for (const key of ["AccountUtxos", "AccountUtxosLoaded", "AccountUtxosRefreshing", "AccountUtxosError", "AccountChainUtxos", "AccountChainUtxosLoaded", "AccountChainUtxosError"]) {
    context["set" + key] = (value) => { state[key] = value; };
  }
  const script = ts.transpileModule(`(${effect.getText(ast)})()`, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText;
  const cleanup = vm.runInContext(script, context);
  return { wallet, chain, state, cleanup, refresh: () => refresh() };
}
const flush = () => new Promise((resolve) => setImmediate(resolve));

test("late empty UTXO responses and errors cannot replace newer wallet balances", async () => {
  const f = fixture(); f.refresh(); await flush();
  f.wallet[1].resolve([{ txid: "new-wallet", value: 10000 }]);
  f.chain[1].resolve([{ txid: "new-chain", value: 12000 }]);
  await flush();
  f.wallet[0].resolve([]); f.chain[0].reject(new Error("old timeout"));
  await flush();
  assert.equal(f.state.AccountUtxos[0].value, 10000);
  assert.equal(f.state.AccountChainUtxos[0].value, 12000);
  assert.equal(f.state.AccountChainUtxosError, "");
  f.refresh(); await flush(); f.wallet[2].reject(new Error("current timeout"));
  await flush();
  // A wallet result is shown only together with its node result.
  assert.equal(f.state.AccountUtxosError, "");
  assert.equal(f.state.AccountUtxosRefreshing, true);
  f.chain[2].resolve([{ txid: "new-chain", value: 12000 }]);
  await flush();
  assert.equal(f.state.AccountUtxosError, "current timeout");
  assert.equal(f.state.AccountUtxos[0].value, 10000);
  f.refresh(); await flush(); f.cleanup(); f.wallet[3].resolve([]); f.chain[3].resolve([]); await flush();
  assert.equal(f.state.AccountUtxos[0].value, 10000);
  assert.equal(f.state.AccountChainUtxos[0].value, 12000);
});
