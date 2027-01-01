#!/usr/bin/env node
// Link, without evaluating, every module reachable from the runtime entrypoints
// of a composed source tree. A missing file or a missing named export between
// two relative modules fails here instead of at service start.
// Usage: node --experimental-vm-modules link-check.mjs <tree> <entry>...
import { readFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";

const [treeArg, ...entries] = process.argv.slice(2);
if (!treeArg || entries.length === 0 || typeof vm.SourceTextModule !== "function") {
  console.error("usage: node --experimental-vm-modules link-check.mjs <tree> <entry>...");
  process.exit(2);
}
const tree = path.resolve(treeArg);
const context = vm.createContext({});
const modules = new Map();
const external = new Map();
const IMPORT_CLAUSE = /\bimport\s+([^;'"]*?)\s+from\s*['"]([^'"]+)['"]/gu;

// Names a module takes from a package or builtin. Those are not loaded here;
// a synthetic stand-in exporting exactly the requested names keeps the check
// about this tree's own modules.
function externalNames(source, wanted) {
  const names = new Set(["default"]);
  for (const [, clause, specifier] of source.matchAll(IMPORT_CLAUSE)) {
    if (specifier !== wanted) continue;
    const braces = clause.match(/\{([^}]*)\}/u);
    if (!braces) continue;
    for (const part of braces[1].split(",")) {
      const name = part.trim().split(/\s+as\s+/u)[0].trim();
      if (name) names.add(name);
    }
  }
  return names;
}

function synthetic(key, names) {
  const known = external.get(key);
  if (known && [...names].every((name) => known.names.has(name))) return known.module;
  const all = new Set([...(known?.names ?? []), ...names]);
  const module = new vm.SyntheticModule([...all], () => {}, { context, identifier: key });
  external.set(key, { module, names: all });
  return module;
}

function load(file) {
  const known = modules.get(file);
  if (known) return known;
  const relative = path.relative(tree, file);
  if (relative.startsWith("..") || path.isAbsolute(relative)) {
    throw new Error(`import escapes the tree: ${file}`);
  }
  const source = readFileSync(file, "utf8");
  const module = file.endsWith(".json")
    ? new vm.SyntheticModule(["default"], () => {}, { context, identifier: file })
    : new vm.SourceTextModule(source, { context, identifier: file, importModuleDynamically: () => {
      throw new Error("dynamic import is not evaluated by the link check");
    } });
  module.sourceText = source;
  modules.set(file, module);
  return module;
}

function linker(specifier, referencing) {
  if (specifier.startsWith(".")) {
    return load(path.resolve(path.dirname(referencing.identifier), specifier));
  }
  // Each importer gets its own stand-in so differing name sets never collide.
  return synthetic(`${specifier}\u0000${referencing.identifier}`,
    externalNames(referencing.sourceText ?? "", specifier));
}

let failed = false;
for (const entry of entries) {
  try {
    const root = load(path.resolve(tree, entry));
    await root.link(linker);
  } catch (error) {
    failed = true;
    console.error(`link failure from ${entry}: ${error?.message ?? error}`);
  }
}
const linked = [...modules.values()].filter((module) => module.status !== "unlinked").length;
console.log(JSON.stringify({ ok: !failed, entries: entries.length, modules: modules.size, linked }));
process.exit(failed ? 1 : 0);
