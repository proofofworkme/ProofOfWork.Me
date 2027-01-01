import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import vm from "node:vm";
import ts from "typescript";
import * as bitcoin from "bitcoinjs-lib";
import * as codeProtocol from "../src/shared/protocol/codeRepository.mjs";

const hash = bytes => createHash("sha256").update(bytes).digest("hex");
const id = value => value.toString(16).padStart(64, "0");
let response;
let lastRequest;
async function loadClient(path, imports = {}, globals = {}) {
  const source = await readFile(path, "utf8");
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022 }, fileName: path }).outputText;
  const exports = {};
  vm.runInNewContext(compiled, { exports, require: name => {
    if (Object.hasOwn(imports, name)) return imports[name];
    if (name === "buffer") return { Buffer };
    throw new Error(`Unexpected test dependency: ${name}`);
  }, AbortSignal, Blob, TextEncoder, TextDecoder, URLSearchParams, Uint8Array, Uint32Array, DataView, Buffer, ...globals }, { filename: path });
  return exports;
}
let linkedMetadata;
let linkedBytes;
const api = await loadClient("src/features/code/codeApi.ts", {
  "../powcat/PowcatLink": { readLinkedFile: async () => linkedMetadata, readVerifiedPowcatBytes: async () => linkedBytes },
  "../../shared/protocol/powcat1.mjs": { POWCAT_MAX_FILE_BYTES: 4_000_000 },
  "../../shared/api/proofApiClient": { fetchProofApiJson: async (...args) => { lastRequest = args; return structuredClone(typeof response === "function" ? await response(...args) : response); } },
  "../../shared/utils/encoding": { sha256Hex: hash },
  "../../shared/protocol/codeRepository.mjs": codeProtocol,
});
const archive = await loadClient("src/features/code/codeArchive.ts", {
  "../../shared/protocol/codeRepository.mjs": codeProtocol,
});
const encoding = await loadClient("src/shared/utils/encoding.ts", { "bitcoinjs-lib": bitcoin });
const attachment = await loadClient("src/shared/protocol/mailAttachment.ts", {
  "bitcoinjs-lib": bitcoin, "../../functions": { formatBytes: value => `${value} bytes` },
  "../bitcoin/protocolLimits": { MAX_DATA_CARRIER_BYTES: 100000 }, "../utils/encoding": encoding,
});
const plan = await loadClient("src/features/code/codeProtocol.ts", {
  "../../shared/protocol/codeRepository.mjs": codeProtocol, "../../shared/utils/encoding": encoding,
  "../../shared/protocol/mailAttachment": attachment,
  "../boost/boostWallet": { dataCarrierBytesForPayload: payload => bitcoin.payments.embed({ data: [Buffer.from(payload)] }).output.length },
});
const reservationState = await loadClient("src/shared/api/surfaceReadState.ts");
const reservations = await loadClient("src/features/code/codeReservations.ts", {
  "../../shared/api/surfaceReadState": reservationState,
});
const repo = { txid: id(1), repoTxid: id(1), headTxid: id(2), name: "Fixture", description: "Source",
  ownerAddress: "bc1qfixture", fileCount: 1, commitCount: 1 };
const snapshot = { id: "fixture-snapshot", checkpointHeight: 100, checkpointHash: "a".repeat(64) };
const evidence = { network: "livenet", complete: true, source: "proof-indexer-exact-canonical-code-replay",
  snapshot, indexedThroughBlock: 100, indexedThroughBlockHash: snapshot.checkpointHash };
const pagination = { limit: 30, total: 1, hasMore: false, nextCursor: null };
const content = "\ufeff  export const café = '東京';\r\n\r\n";
const bytes = Buffer.from(content);
const file = { path: "工程/main.ts", txid: id(2), size: bytes.length, sha256: hash(bytes) };
const detail = { ...evidence, repository: repo, filesComplete: true, files: [file], version: id(2),
  pagination, events: [{ txid: id(2), applied: true, status: "confirmed" }] };
const fullFile = { ...file, content, contentBase64: bytes.toString("base64") };

test("API reads require complete matching checkpoint evidence", async () => {
  response = { ...evidence, repositories: [repo], pagination };
  assert.equal((await api.fetchCodeRepositories("livenet")).repositories[0].name, "Fixture");
  for (const change of [{ complete: false }, { network: "testnet" }, { source: "" },
    { snapshot: { ...snapshot, checkpointHeight: 99 } }, { snapshot: { ...snapshot, checkpointHash: "b".repeat(64) } },
    { snapshot: { ...snapshot, id: "" } }, { indexedThroughBlockHash: "not-a-hash" }]) {
    response = { ...evidence, repositories: [repo], pagination, ...change };
    await assert.rejects(api.fetchCodeRepositories("livenet"), /evidence|checkpoint|snapshot/i);
  }
  response = { ...evidence, repositories: [], pagination: { hasMore: true } };
  await assert.rejects(api.fetchCodeRepositories("livenet"), /pagination/i);
});

test("repository path, version and cursor requests stay bound to one snapshot", async () => {
  response = { ...detail, file: fullFile };
  const controller = new AbortController();
  const value = await api.fetchCodeRepository("livenet", id(1), { snapshot: snapshot.id,
    version: id(2), path: "工程/main.ts", cursor: "cursor-value", signal: controller.signal });
  assert.equal(value.version, id(2));
  const query = new URL(lastRequest[0], "http://local.test").searchParams;
  assert.equal(query.get("repo"), id(1));
  assert.equal(query.get("snapshot"), snapshot.id);
  assert.equal(query.get("version"), id(2));
  assert.equal(query.get("path"), "工程/main.ts");
  assert.equal(query.get("cursor"), "cursor-value");
  assert.equal(lastRequest[2].signal, controller.signal);
  for (const change of [{ repository: { ...repo, repoTxid: id(9) } },
    { snapshot: { ...snapshot, id: "other-snapshot" } }, { version: id(9) }, { filesComplete: false },
    { files: [file, { ...file }] }, { files: [file, { ...file, path: "工程/main.ts/child" }] },
    { files: [{ ...file, path: "../secret" }] }]) {
    response = { ...detail, ...change };
    await assert.rejects(api.fetchCodeRepository("livenet", id(1), { snapshot: snapshot.id, version: id(2) }), /tree|snapshot|version|repository/i);
  }
});

test("client source rechecks exact BOM, CRLF, empty bytes, hashes and canonical encodings", () => {
  const result = api.verifiedCodeSource(fullFile, file);
  assert.equal(result.source, content);
  assert.deepEqual(Buffer.from(result.bytes), bytes);
  const empty = { ...file, size: 0, sha256: codeProtocol.CODE_EMPTY_SHA256, content: "", contentBase64: "" };
  assert.equal(api.verifiedCodeSource(empty).bytes.length, 0);
  for (const change of [{ content: content.slice(1) }, { size: bytes.length + 1 }, { sha256: "f".repeat(64) },
    { path: "../a" }, { txid: "bad" }, { contentBase64: "!!!!" }]) assert.throws(() => api.verifiedCodeSource({ ...fullFile, ...change }, file));
  const plain = Buffer.from("a");
  assert.throws(() => api.verifiedCodeSource({ ...file, size: 1, sha256: hash(plain), content: "a", contentBase64: "YR==" }), /encoding|canonical/i);
  const invalid = Buffer.from([0xff]);
  assert.throws(() => api.verifiedCodeSource({ ...file, size: 1, sha256: hash(invalid), content: "�", contentBase64: invalid.toString("base64") }));
});

function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function inspectZip(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const files = [];
  let offset = 0;
  while (view.getUint32(offset, true) === 0x04034b50) {
    const flags = view.getUint16(offset + 6, true);
    const method = view.getUint16(offset + 8, true);
    const size = view.getUint32(offset + 22, true);
    const nameSize = view.getUint16(offset + 26, true);
    const extraSize = view.getUint16(offset + 28, true);
    const name = new TextDecoder("utf8", { fatal: true, ignoreBOM: true }).decode(bytes.subarray(offset + 30, offset + 30 + nameSize));
    const source = bytes.subarray(offset + 30 + nameSize + extraSize, offset + 30 + nameSize + extraSize + size);
    assert.equal(flags, 0x0800); assert.equal(method, 0);
    assert.equal(view.getUint32(offset + 14, true), crc32(source));
    files.push({ name, bytes: Buffer.from(source), offset });
    offset += 30 + nameSize + extraSize + size;
  }
  const centralOffset = offset;
  for (const file of files) {
    assert.equal(view.getUint32(offset, true), 0x02014b50);
    assert.equal(view.getUint16(offset + 8, true), 0x0800);
    assert.equal(view.getUint32(offset + 42, true), file.offset);
    const nameSize = view.getUint16(offset + 28, true);
    assert.equal(new TextDecoder().decode(bytes.subarray(offset + 46, offset + 46 + nameSize)), file.name);
    offset += 46 + nameSize;
  }
  assert.equal(view.getUint32(offset, true), 0x06054b50);
  assert.equal(view.getUint16(offset + 10, true), files.length);
  assert.equal(view.getUint32(offset + 16, true), centralOffset);
  assert.equal(offset + 22, bytes.length);
  return files;
}

test("ZIP is an inspectable standard archive retaining Unicode paths, BOM and exact bytes", async () => {
  const values = [{ path: "工程/main.ts", bytes }, { path: "empty.txt", bytes: new Uint8Array() }];
  const blob = archive.codeRepositoryZip(values);
  assert.equal(blob.type, "application/zip");
  const files = inspectZip(new Uint8Array(await blob.arrayBuffer()));
  assert.deepEqual(files.map(file => file.name), values.map(file => file.path));
  assert.deepEqual(files[0].bytes, bytes);
  assert.equal(files[1].bytes.length, 0);
  assert.equal(inspectZip(new Uint8Array(await archive.codeRepositoryZip([]).arrayBuffer())).length, 0);
});

test("ZIP export rejects traversal, duplicate and file-directory conflicting paths", () => {
  for (const path of ["../secret", "/absolute", "a\\b", "a//b", "a\u0000b"]) {
    assert.throws(() => archive.codeRepositoryZip([{ path, bytes }]), /path|repository/i);
  }
  assert.throws(() => archive.codeRepositoryZip([{ path: "a", bytes }, { path: "a", bytes }]), /duplicate|path|repository/i);
  assert.throws(() => archive.codeRepositoryZip([{ path: "a", bytes }, { path: "a/b", bytes }]), /conflict|path|repository/i);
});

function verifyPlan(value) {
  const owner = "bc1qfwytlzyr3ym3enz2eutwtjsf9kkf6uqkjydk3e";
  const tx = { txid: id(8), status: { confirmed: true, block_height: 100, block_hash: "a".repeat(64) },
    blockTransactionIndex: 8, vin: [{ prevout: { scriptpubkey_address: owner } }],
    vout: [{ value: 546, scriptpubkey_address: owner, scriptpubkey: Buffer.from(bitcoin.address.toOutputScript(owner)).toString("hex") },
      ...value.payloads.map(payload => ({ value: 0,
        scriptpubkey: Buffer.from(bitcoin.payments.embed({ data: [Buffer.from(payload)] }).output).toString("hex") }))] };
  const event = codeProtocol.verifyCodeTransaction(tx, { sha256: hash });
  assert.equal(event.valid, true, event.validationErrors.join(","));
  assert.equal(event.amountSats, "546");
  assert.equal(value.carrierBytes, tx.vout.slice(1).reduce((total, output) => total + output.scriptpubkey.length / 2, 0));
  return event;
}

test("writer plans emit ordinary Mail then exact Files source then canonical Code metadata", () => {
  const creation = plan.buildCodePlan({ ...plan.emptyCodeDraft, name: "工程 café", description: " Exact description\r\n" });
  assert.equal(creation.payloads.length, 2);
  assert.equal(creation.payloads[0], "pwm1:m:Code repository: 工程 café");
  assert.equal(verifyPlan(creation).metadata.name, "工程 café");
  const write = plan.buildCodePlan({ ...plan.emptyCodeDraft, kind: "put", repo: id(1), parent: id(2),
    path: "工程/main.ts", message: "Exact CRLF source", content });
  assert.ok(write.payloads[0].startsWith("pwm1:m:"));
  assert.ok(write.payloads.slice(1, -1).every(payload => payload.startsWith("pwm1:a:")));
  assert.ok(write.payloads.at(-1).startsWith("pwc1:commit:"));
  const event = verifyPlan(write);
  assert.equal(event.source.content, content);
  assert.equal(event.source.name, "source.txt");
  assert.equal(event.source.mime, "text/plain");
  assert.equal(event.metadata.path, "工程/main.ts");
  assert.equal(event.source.sha256, hash(bytes));
  const restored = plan.restoredCodeDraft(plan.codeDraftFields(write.draft));
  assert.equal(restored.content, content);
  assert.equal(restored.path, "工程/main.ts");
});

test("writer empty put and delete need no attachment; source bounds count exact UTF-8 bytes", () => {
  const draft = { ...plan.emptyCodeDraft, kind: "put", repo: id(1), parent: id(2), path: "empty.txt" };
  const empty = plan.buildCodePlan(draft);
  assert.equal(empty.payloads.length, 2);
  assert.equal(empty.sha256, codeProtocol.CODE_EMPTY_SHA256);
  assert.equal(verifyPlan(empty).source.content, "");
  const deletion = plan.buildCodePlan({ ...draft, kind: "delete" });
  assert.equal(deletion.payloads.length, 2);
  assert.equal(verifyPlan(deletion).metadata.op, "delete");
  assert.equal(Object.hasOwn(verifyPlan(deletion).metadata, "sha256"), false);
  const maximum = plan.buildCodePlan({ ...draft, content: "界".repeat(20000) });
  assert.equal(maximum.size, 60000);
  assert.equal(verifyPlan(maximum).source.size, 60000);
  for (const source of ["界".repeat(20000) + "x", "a\u0000b", "\ud800"]) {
    assert.throws(() => plan.buildCodePlan({ ...draft, content: source }), /UTF-8|Unicode|NUL|60,000/i);
  }
  assert.throws(() => plan.buildCodePlan({ ...plan.emptyCodeDraft, name: "界".repeat(67) }), /200 UTF-8/i);
});

const pageHtml = "\ufeff<!doctype html>\r\n<html><script>window.referenceExecuted=true</script><body>Exact  </body></html>\r\n";
const pageBytes = Buffer.from(pageHtml);
const pageHash = hash(pageBytes);
const pageSource = { kind: "body", vout: 2, name: "message-body.html", size: pageBytes.length, sha256: pageHash,
  content: pageHtml, contentBase64: pageBytes.toString("base64") };
const pageEvidence = { network: "livenet", complete: true, referenceEnabled: true, snapshot,
  sourceTxid: id(99), blockHeight: 90, blockHash: id(90), blockTransactionIndex: 1, sources: [pageSource] };
const referenceDraft = { ...plan.emptyCodeDraft, kind: "reference", repo: id(1), parent: id(2), path: "index.html",
  message: "Add existing page", content: pageHtml, sourceTxid: id(99), sourceKind: "body", sourceVout: 2 };

test("reference plans commit the exact page identity without carrying the source again and retain recovery fields", () => {
  const reference = plan.buildCodePlan(referenceDraft);
  assert.equal(reference.payloads.length, 2);
  assert.ok(reference.payloads[1].startsWith("pwc1:commit2:"));
  assert.ok(reference.payloads.every(payload => !payload.startsWith("pwm1:a:") && !payload.includes(pageHtml)));
  const decoded = codeProtocol.parseCodePayload(reference.payloads[1]);
  assert.equal(decoded.metadata.sourceTxid, id(99));
  assert.equal(decoded.metadata.sourceVout, 2);
  assert.equal(decoded.metadata.sha256, pageHash);
  assert.equal(decoded.metadata.size, pageBytes.length);
  assert.deepEqual({ ...plan.restoredCodeDraft(plan.codeDraftFields(reference.draft)) }, referenceDraft);
  for (const change of [{ sourceTxid: undefined }, { sourceKind: "auto" }, { sourceVout: -1 }, { sourceVout: 0.5 }, { content: "" }]) {
    assert.throws(() => plan.buildCodePlan({ ...referenceDraft, ...change }), /Verify|reference/i);
  }
  for (const field of ["Page transaction", "Page source kind", "Page source output"]) {
    assert.equal(plan.restoredCodeDraft(plan.codeDraftFields(reference.draft).filter(([key]) => key !== field)), undefined);
  }
});

test("page source reads require exact confirmed evidence and independently verify every candidate byte", async () => {
  response = pageEvidence;
  assert.equal((await api.fetchCodePageSource("livenet", id(99))).sources[0].content, pageHtml);
  assert.match(lastRequest[0], /code-page-source\?txid=.*&fresh=1/);
  const badChanges = [{ network: "testnet" }, { complete: false }, { referenceEnabled: false }, { sourceTxid: id(98) },
    { blockHeight: 101 }, { blockHeight: 0 }, { blockHash: "" }, { blockTransactionIndex: -1 }, { sources: [] },
    { snapshot: { ...snapshot, checkpointHash: "" } }, { sources: [pageSource, pageSource] },
    ...[{ content: pageHtml.slice(1) }, { sha256: id(1) }, { size: pageBytes.length + 1 }, { vout: -1 }, { kind: "automatic" },
      { contentBase64: pageSource.contentBase64 + "=" }].map(change => ({ sources: [{ ...pageSource, ...change }] }))];
  for (const change of badChanges) {
    response = { ...pageEvidence, ...change };
    await assert.rejects(api.fetchCodePageSource("livenet", id(99)), /evidence|selection|source|encoding|commitment/i);
  }
});

test("reference tree identity binds source selection separately from the repository commit", async () => {
  const referenced = { ...file, sourceTxid: id(99), sourceKind: "attachment", sourceVout: 3 };
  response = { ...detail, files: [referenced], file: { ...fullFile, ...referenced } };
  const selected = await api.fetchCodeRepository("livenet", id(1), { path: file.path });
  assert.equal(selected.file.txid, id(2));
  assert.equal(selected.file.sourceTxid, id(99));
  assert.equal(api.verifiedCodeSource(selected.file, referenced).source, content);
  for (const change of [{ sourceTxid: id(98) }, { sourceKind: "body" }, { sourceVout: 4 }, { sourceTxid: undefined }]) {
    response = { ...detail, files: [referenced], file: { ...fullFile, ...referenced, ...change } };
    await assert.rejects(api.fetchCodeRepository("livenet", id(1), { path: file.path }), /evidence/i);
    assert.throws(() => api.verifiedCodeSource(response.file, referenced), /commitment/);
  }
});

test("funding reservations accept authoritative complete books and reject truncated or summary evidence", () => {
  const registry = { records: [], listings: [], coverage: { complete: true } };
  assert.doesNotThrow(() => reservations.assertCodeRegistryReservations(registry));
  for (const change of [{ records: undefined }, { coverage: { complete: false } }, { summaryOnly: true },
    { collectionHasMore: { listings: true } }, { totalCounts: { listings: 1 } }]) {
    assert.throws(() => reservations.assertCodeRegistryReservations({ ...registry, ...change }), /reservations|evidence/i);
  }
  const credits = { listings: [], authoritativeWallet: true, walletScoped: true, source: "canonical-fixture" };
  assert.doesNotThrow(() => reservations.assertCodeCreditReservations(credits));
  assert.doesNotThrow(() => reservations.assertCodeCreditReservations({ ...credits, listingBookComplete: true, summaryOnly: true, hasMore: true, totalCounts: { listings: 0 } }));
  const walletOverlay = { ...credits, summaryOnly: true,
    source: "proof-indexer-wallet-token-overlay+proof-indexer-wallet-address-state" };
  assert.doesNotThrow(() => reservations.assertCodeCreditReservations(walletOverlay));
  assert.doesNotThrow(() => reservations.assertCodeCreditReservations({ ...walletOverlay, hasMore: true }));
  for (const change of [{ authoritativeWallet: false }, { walletScoped: false }, { source: " " },
    { listings: undefined }, { summaryOnly: true }, { hasMore: true }, { listingBookComplete: false },
    { collectionHasMore: { listings: true } }, { totalCounts: { listings: 1 } }, { totalCounts: { listings: 0.5 } }]) {
    assert.throws(() => reservations.assertCodeCreditReservations({ ...credits, ...change }), /reservations/i);
  }
  for (const change of [{ authoritativeWallet: false }, { walletScoped: false }, { source: "canonical-fixture" },
    { source: "other-proof-indexer-wallet-token-overlay" }, { listings: undefined }, { listingBookComplete: false },
    { collectionHasMore: { listings: true } }, { totalCounts: { listings: 1 } }, { totalCounts: { listings: -1 } }]) {
    assert.throws(() => reservations.assertCodeCreditReservations({ ...walletOverlay, ...change }), /reservations/i);
  }
});

const reservationScopes = ["", "d4e5ebf11d104d6a63fb74e42094364b25a5f7199a09e5c0e71408972466a8b8",
  "a3d0bc8528f91dfc52400a885bed7e49235396aa82aa9f95db41be629f1d5562",
  "3cb25745f937f2b4e5508e5400189fe8fe679cd8e84bfa1e9176d70c9761f15d"];
const creatingWallet = "1KNkUBREnfno2BeV7QsBf8XCWZN6YFfxPH";
const creditWalletOverlay = listings => ({ network: "livenet", authoritativeWallet: true, walletScoped: true,
  source: "proof-indexer-wallet-token-overlay+proof-indexer-wallet-address-state", summaryOnly: true, listings });
async function codeWalletFixture() {
  const funding = new bitcoin.Transaction();
  funding.addInput(Buffer.alloc(32, 1), 0);
  funding.addOutput(bitcoin.address.toOutputScript(creatingWallet), 100000n);
  const creditResponses = new Map(reservationScopes.map(scope => [scope, creditWalletOverlay([])]));
  const requests = [], builds = [];
  let fundingConfirmed = true;
  const client = { fetchProofApiJson: async (path, network) => {
    requests.push({ path, network });
    if (path.startsWith("/api/v1/registry?")) return { network, records: [], listings: [], coverage: { complete: true } };
    if (path.startsWith("/api/v1/boost?")) return { network, complete: true, items: [], hasMore: false };
    if (path.startsWith("/api/v1/token?")) {
      const params = new URL(path, "https://fixture.test").searchParams;
      assert.equal(params.get("address"), creatingWallet);
      assert.equal(params.get("wallet"), "1");
      assert.equal(params.get("fresh"), "1");
      return structuredClone(creditResponses.get(params.get("asset")));
    }
    if (path.includes("/utxo?")) return [{ txid: funding.getId(), vout: 0, status: { confirmed: fundingConfirmed } }];
    throw new Error(`Unexpected reservation request: ${path}`);
  } };
  const paymentReview = await loadClient("src/shared/wallet/paymentReview.ts", { "bitcoinjs-lib": bitcoin });
  const wallet = await loadClient("src/features/code/codeWallet.ts", {
    "bitcoinjs-lib": bitcoin, "../../shared/api/proofApiClient": client,
    "../../shared/wallet/paymentReview": paymentReview,
    "./codeReservations": reservations, "./codeApi": api,
    "../boost/boostProtocol": { boostListingAnchorOutpoints: () => [] },
    "../boost/boostWallet": {
      scriptForAddress: address => bitcoin.address.toOutputScript(address),
      ensureWalletNetwork: async () => {}, assertActiveWalletAddress: async () => {},
      fetchReservedAmoAnchorOutpoints: async (_address, _network, additional) => additional,
      buildBoostPaymentPsbt: async options => {
        builds.push(options);
        const psbt = new bitcoin.Psbt();
        psbt.addInput({ hash: funding.getId(), index: 0, nonWitnessUtxo: funding.toBuffer() });
        psbt.addOutput({ address: options.payments[0].address, value: BigInt(options.payments[0].amountSats) });
        for (const payload of options.protocolPayloads) psbt.addOutput({ script: bitcoin.payments.embed({ data: [Buffer.from(payload)] }).output, value: 0n });
        const feeSats = 1000, changeSats = 100000 - options.payments[0].amountSats - feeSats;
        psbt.addOutput({ address: options.fromAddress, value: BigInt(changeSats) });
        return { psbtHex: psbt.toHex(), feeSats, changeSats, dustFeeSats: 0, inputCount: 1, walletInputIndexes: [0] };
      },
    },
  }, { window: { unisat: {} } });
  return { wallet, creditResponses, requests, builds, funding,
    setFundingConfirmed(value) { fundingConfirmed = value; } };
}

test("fresh Code reservations accept the production wallet overlay and retain anchors across all credit scopes", async () => {
  const fixture = await codeWalletFixture();
  assert.equal((await fixture.wallet.codeReservedAnchors(creatingWallet, "livenet")).length, 0);
  const scopes = fixture.requests.filter(request => request.path.startsWith("/api/v1/token?"))
    .map(request => new URL(request.path, "https://fixture.test").searchParams.get("asset"));
  assert.deepEqual(scopes.sort(), [...reservationScopes].sort());
  for (const [index, scope] of reservationScopes.entries()) {
    fixture.creditResponses.set(scope, { ...creditWalletOverlay([
      { listingId: id(index + 40), sellerAddress: creatingWallet, saleAuthorization: { anchorTxid: id(index + 40), anchorVout: index } },
      { listingId: id(index + 50), sellerAddress: "1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa" },
    ]), hasMore: true, collectionHasMore: { listings: false, transfers: true }, totalCounts: { listings: 2 } });
  }
  const anchors = await fixture.wallet.codeReservedAnchors(creatingWallet, "livenet");
  assert.deepEqual(Array.from(anchors, item => `${item.txid}:${item.vout}`).sort(),
    reservationScopes.map((_scope, index) => `${id(index + 40)}:${index}`).sort());
  const workBook = fixture.creditResponses.get(reservationScopes[1]);
  for (const [index, face] of [25000, 250000, 2500000].entries()) {
    workBook.listings.push({ listingId: id(90 + index), confirmed: false, sellerAddress: creatingWallet,
      saleAuthorization: { version: "pwt-sale-v8", unitFaceProofs: face, anchorVout: 2 } });
  }
  workBook.totalCounts.listings = workBook.listings.length;
  const mixed = await fixture.wallet.codeReservedAnchors(creatingWallet, "livenet");
  for (const txid of [id(90), id(91), id(92)]) assert.ok(mixed.some(item => item.txid === txid && item.vout === 2));
});

test("repository preparation uses wallet reservation evidence and rechecks newly reserved or unconfirmed funding", async () => {
  const fixture = await codeWalletFixture();
  fixture.creditResponses.set(reservationScopes[2], creditWalletOverlay([
    { listingId: id(60), sellerAddress: creatingWallet, saleAuthorization: { anchorTxid: id(60), anchorVout: 3 } },
  ]));
  const creation = plan.buildCodePlan({ ...plan.emptyCodeDraft, name: "Welcome", description: "My First Repo" });
  const prepared = await fixture.wallet.prepareCodeTransaction(creation, creatingWallet, "livenet", () => {});
  assert.equal(prepared.review.title, "Create public repository");
  assert.ok(fixture.builds[0].excludeOutpoints.some(item => item.txid === id(60) && item.vout === 3));
  await fixture.wallet.verifyCodeFunding(prepared);
  fixture.creditResponses.set(reservationScopes[3], creditWalletOverlay([
    { listingId: fixture.funding.getId(), sellerAddress: creatingWallet,
      saleAuthorization: { anchorTxid: fixture.funding.getId(), anchorVout: 0 } },
  ]));
  await assert.rejects(fixture.wallet.verifyCodeFunding(prepared), /funding changed|reserved/i);
  fixture.creditResponses.set(reservationScopes[3], creditWalletOverlay([]));
  fixture.setFundingConfirmed(false);
  await assert.rejects(fixture.wallet.verifyCodeFunding(prepared), /funding changed/i);
});

test("Code preparation and funding remain closed when a wallet reservation lane is incomplete", async () => {
  const fixture = await codeWalletFixture();
  const creation = plan.buildCodePlan({ ...plan.emptyCodeDraft, name: "Welcome", description: "My First Repo" });
  const prepared = await fixture.wallet.prepareCodeTransaction(creation, creatingWallet, "livenet", () => {});
  for (const change of [{ authoritativeWallet: false }, { walletScoped: false }, { source: " " },
    { source: "summary-cache" }, { listings: undefined }, { listingBookComplete: false },
    { collectionHasMore: { listings: true } }, { totalCounts: { listings: 1 } }]) {
    fixture.creditResponses.set(reservationScopes[2], { ...creditWalletOverlay([]), ...change });
    const priorBuilds = fixture.builds.length;
    await assert.rejects(fixture.wallet.prepareCodeTransaction(creation, creatingWallet, "livenet", () => {}), /reservations/i);
    assert.equal(fixture.builds.length, priorBuilds);
    await assert.rejects(fixture.wallet.verifyCodeFunding(prepared), /reservations/i);
  }
});

test("reference wallet review rechecks exact Page evidence before funding, signing and broadcast", async () => {
  const fixture = await codeWalletFixture();
  let reads = 0;
  let sourceAvailable = true;
  let changedSource = false;
  response = path => {
    if (path.startsWith("/api/v1/code-page-source?")) {
      reads++;
      if (!sourceAvailable) throw new Error("Page is no longer confirmed at the current checkpoint");
      if (changedSource) {
        const html = pageHtml + " ";
        return { ...pageEvidence, sources: [{ ...pageSource, content: html, contentBase64: Buffer.from(html).toString("base64"), sha256: hash(Buffer.from(html)), size: Buffer.byteLength(html) }] };
      }
      return pageEvidence;
    }
    return { ...detail, repository: { ...repo, ownerAddress: creatingWallet } };
  };
  const value = plan.buildCodePlan(referenceDraft);
  const prepared = await fixture.wallet.prepareCodeTransaction(value, creatingWallet, "livenet", () => {});
  assert.equal(prepared.review.title, "Add existing page to repository");
  assert.ok(reads >= 2);
  assert.equal(prepared.review.evidence.records.length, 2);
  assert.ok(prepared.review.evidence.records.every(record => !record.startsWith("pwm1:a:")));
  const before = reads;
  await fixture.wallet.verifyCodeAuthority(value, creatingWallet, "livenet", () => {});
  assert.equal(reads, before + 1);
  changedSource = true;
  await assert.rejects(fixture.wallet.verifyCodeAuthority(value, creatingWallet, "livenet", () => {}), /differs/);
  changedSource = false; sourceAvailable = false;
  await assert.rejects(fixture.wallet.verifyCodeAuthority(value, creatingWallet, "livenet", () => {}), /confirmed/);
  const builds = fixture.builds.length;
  await assert.rejects(fixture.wallet.prepareCodeTransaction(value, creatingWallet, "livenet", () => {}), /confirmed/);
  assert.equal(fixture.builds.length, builds);
});

test("linked Code references bind source or binary interpretation without a storage attachment", () => {
  for (const contentKind of ["text", "binary"]) {
    const draft = { ...plan.emptyCodeDraft, kind: "linked", repo: id(1), parent: id(2), path: "objects/file.bin",
      message: "Pin existing file", sourceTxid: id(3), contentKind, linkHash: id(4), linkMime: "application/octet-stream", linkSize: 4_000_000 };
    const value = plan.buildCodePlan(draft);
    assert.equal(value.payloads.length, 2);
    assert.match(value.payloads[0], /^pwm1:m:/u);
    assert.deepEqual(codeProtocol.parseCodePayload(value.payloads[1]).metadata, { v: 3, repo: draft.repo,
      parent: draft.parent, op: "reference", path: draft.path, message: draft.message, sourceTxid: draft.sourceTxid,
      sourceKind: "powcat1", contentKind, mime: draft.linkMime, sha256: draft.linkHash, size: draft.linkSize });
    assert.equal(plan.buildCodePlan(plan.restoredCodeDraft(plan.codeDraftFields(draft))).payloads[1], value.payloads[1]);
  }
});

test("linked bytes remain bound to the selected repository file and canonical linker block", async () => {
  linkedBytes = new Uint8Array([0, 0xff, 0, 13, 10]);
  const file = { path: "blob.bin", txid: id(6), sourceTxid: id(7), sourceKind: "powcat1", contentKind: "binary",
    name: "original.bin", mime: "application/octet-stream", sha256: hash(linkedBytes), size: linkedBytes.length };
  const position = { txid: file.sourceTxid, blockHeight: 100, blockHash: id(8) };
  linkedMetadata = { ...position, name: file.name, fileHash: file.sha256, size: file.size, mime: file.mime };
  const detail = { ...file, verified: true, sourceEvidence: position };
  const value = await api.loadCodeFile("livenet", detail, file);
  assert.deepEqual(value.bytes, linkedBytes);
  assert.equal(value.source, "");
  for (const change of [{ blockHash: id(9) }, { size: 1 }, { fileHash: id(8) }]) {
    const before = linkedMetadata;
    try { linkedMetadata = { ...before, ...change }; await assert.rejects(api.loadCodeFile("livenet", detail, file), /differs/u); }
    finally { linkedMetadata = before; }
  }
  await assert.rejects(api.readCodeLink("livenet", file.sourceTxid, "text"), /UTF-8/u);
  linkedBytes = new Uint8Array([65, 0, 66]);
  await assert.rejects(api.readCodeLink("livenet", file.sourceTxid, "text"), /NUL/u);
  assert.throws(() => archive.assertCodeZipBudget([{path: "blob.bin", size: 64 * 1024**2}]), /64 MiB/u);
});
