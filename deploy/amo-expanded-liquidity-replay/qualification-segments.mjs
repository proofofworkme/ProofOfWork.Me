import { AMO_REPLAY_POLICY as policy } from "./resource-policy.mjs";
import { createHash } from "node:crypto";
import { isUtf8 } from "node:buffer";
import { deflateRawSync, inflateRawSync } from "node:zlib";

const maxFile = policy.maxQualificationBytes, maxRow = policy.maxQualificationBytes, maxLogical = policy.maxQualificationLogicalBytes;
// 2049 anchor-inclusive physical witnesses require 1,702,720 bytes before fixed metadata.
export const MAX_QUALIFICATION_HEADER_BYTES = 2 * 1024 ** 2;
const maxPiece = policy.maxQualificationPieceBytes, maxPackedPiece = maxPiece + 65536, maxHeader = MAX_QUALIFICATION_HEADER_BYTES;
const maxFrames = policy.maxReplayBlocks, anchorHeight = policy.anchorHeight;
const stock = "work-amo-expanded-liquidity-replay-qualification-v3", held = "work-amo-held-rollback-evidence-v1";
const magic = Buffer.from("POWAMOQS", "ascii"), privateMagic = Buffer.from("POWAMONP", "ascii"), version = 1;
const privateFormats = new Set(["work-amo-private-native-preparation-v1", "work-amo-private-native-preparation-v2"]);
const prefixBytes = magic.length + 1 + 4 + 32;
const states = new WeakMap();
const digest = data => createHash("sha256").update(data).digest();
const hash = s => typeof s === "string" && /^[a-f0-9]{64}$/u.test(s);
function need(ok, reason) { if (!ok) throw new Error("AMO qualification segments: " + reason); }
function plain(x) { return x !== null && typeof x === "object" && [Object.prototype, null].includes(Object.getPrototypeOf(x)); }
function isBytes(x) { return x instanceof Uint8Array && !(x.buffer instanceof SharedArrayBuffer); }
// The replacer runs before JSON.stringify emits each value. Count the actual UTF-8
// spelling, including escaping, so a malformed oversized value cannot allocate its full encoded string.
function boundedJson(value, limit, label) {
  let remaining = limit, root = true;
  const nonempty = new WeakSet();
  const spend = count => { remaining -= count; need(remaining >= 0, label + " exceeds JSON byte budget"); };
  function stringBytes(text) {
    need(text.length <= remaining, label + " exceeds JSON byte budget");
    spend(Buffer.byteLength(text) + 2);
    for (const m of text.matchAll(/(["\\\b\t\n\f\r]+)|([\u0000-\u0007\u000b\u000e-\u001f]+)|([\ud800-\udfff]+)/gu))
      spend(m[0].length * (m[1] ? 1 : m[2] ? 5 : 3));
  }
  const text = JSON.stringify(value, function(key, item) {
    const first = root;
    root = false;
    const type = typeof item, omitted = type === "undefined" || type === "symbol" || type === "function";
    if (omitted && !Array.isArray(this)) return item;
    if (!first) {
      if (nonempty.has(this)) spend(1);
      else nonempty.add(this);
      if (!Array.isArray(this)) { stringBytes(key); spend(1); }
    }
    if (omitted || item === null) spend(4);
    else if (type === "string") stringBytes(item);
    else if (type === "number") spend(Number.isFinite(item) ? String(item).length : 4);
    else if (type === "boolean") spend(item ? 4 : 5);
    else {
      need(Array.isArray(item) || plain(item), "unsupported JSON value");
      spend(2);
      nonempty.delete(item);
    }
    return item;
  });
  need(typeof text === "string" && Buffer.byteLength(text) === limit - remaining, "JSON byte accounting differs");
  return text;
}

function parseCanonical(bytes) {
  need(isUtf8(bytes), "invalid UTF-8");
  const text = bytes.toString("utf8"), value = JSON.parse(text);
  need(JSON.stringify(value) === text, "noncanonical JSON bytes");
  return value;
}
function rowIdentity(value, index, parent) {
  need(plain(value) && value.height === anchorHeight + index + 1 && hash(value.hash) && hash(value.previousBlockHash) &&
    (parent === undefined || value.previousBlockHash === parent), "discontinuous or invalid row");
  return {hash: value.hash, previous: value.previousBlockHash};
}

function unpack(row) {
  const bytes = Buffer.allocUnsafe(row.length);
  let at = 0;
  for (const packed of row.pieces) {
    const size = Math.min(row.length - at, maxPiece);
    const {buffer, engine} = inflateRawSync(packed, {info: true, maxOutputLength: size});
    need(buffer.length === size && engine.bytesWritten === packed.length, "compressed piece has wrong length or unused bytes");
    buffer.copy(bytes, at);
    at += size;
  }
  need(at === row.length && digest(bytes).equals(row.sha), "row length or digest differs");
  return bytes;
}

function freshArray() {
  const blocks = [];
  states.set(blocks, {rows: [], logical: 0, wire: prefixBytes, firstParent: undefined, lastHash: undefined});
  return blocks;
}
export function createQualificationRows() { return freshArray(); }
export function isSegmentedRows(value) { return states.has(value); }
export function isSegmentedQualification(bytes) {
  return isBytes(bytes) && bytes.byteLength >= magic.length && magic.every((v, i) => bytes[i] === v);
}
function stateFor(blocks) {
  const state = states.get(blocks);
  need(state && Object.getPrototypeOf(blocks) === Array.prototype && blocks.length === state.rows.length &&
    Object.getOwnPropertyNames(blocks).length === state.rows.length + 1 && !Object.getOwnPropertySymbols(blocks).length,
    "unrecognized or externally changed row array");
  return state;
}
function install(blocks, state, row, id) {
  const storedWire = 4 + 32 + row.pieces.reduce((n, piece) => n + 4 + piece.length, 0);
  need(state.wire + storedWire <= maxFile && state.logical + row.length + 1 <= maxLogical,
    "wire or logical row budget exceeded");
  const index = state.rows.length;
  Object.defineProperty(blocks, index, {enumerable: true, configurable: false, get() {
    // A fresh parse on every access prevents mutation of an admitted row through a previous read.
    return JSON.parse(unpack(row).toString("utf8"));
  }});
  state.rows.push(row);
  state.firstParent ??= id.previous;
  state.lastHash = id.hash;
  state.wire += storedWire;
  state.logical += row.length + 1;
}
export function appendQualificationRow(blocks, value) {
  const state = stateFor(blocks);
  need(!Object.isFrozen(blocks) && state.rows.length < maxFrames && plain(value), "row count, type or state differs");
  const text = boundedJson(value, Math.min(maxRow, maxLogical - state.logical - 1), "row or logical size");
  const size = Buffer.byteLength(text);
  need(size > 0 && size <= maxRow && state.logical + size + 1 <= maxLogical, "row size or logical budget exceeded");
  // Bind exactly the wire-level properties even if the original object later changes.
  const id = rowIdentity(JSON.parse(text), state.rows.length, state.lastHash);
  const raw = Buffer.from(text, "utf8");
  const row = {length: size, sha: digest(raw), pieces: []};
  let prospectiveWire = state.wire + 36;
  for (let pos = 0; pos < size; pos += maxPiece) {
    const piece = deflateRawSync(raw.subarray(pos, Math.min(pos + maxPiece, size)),
      {level: 1, maxOutputLength: maxPackedPiece});
    prospectiveWire += 4 + piece.length;
    need(prospectiveWire <= maxFile, "wire budget exceeded");
    row.pieces.push(piece);
  }
  install(blocks, state, row, id);
}
export function sealQualificationRows(blocks) {
  stateFor(blocks);
  return Object.freeze(blocks);
}

function rowsFor(blocks) {
  if (isSegmentedRows(blocks)) { stateFor(blocks); return blocks; }
  need(Array.isArray(blocks) && blocks.length >= 1 && blocks.length <= maxFrames, "invalid blocks");
  const accumulated = freshArray();
  for (let i = 0; i < blocks.length; i++) appendQualificationRow(accumulated, blocks[i]);
  return accumulated;
}
function boundary(header, state, privatePreparation = false) {
  need(plain(header) && (privatePreparation ? privateFormats.has(header.format) && header.qualified === false &&
    header.publicationAuthority === false && header.calibrationOnly === true : header.format === stock || header.format === held), "unsupported receipt format");
  if (privatePreparation) header = {...header, anchor: header.anchorEvidence, tip: header.selected};
  need(state.rows.length >= 1 && plain(header.anchor) && header.anchor.height === anchorHeight &&
    header.anchor.hash === state.firstParent && plain(header.tip) && header.tip.height === anchorHeight + state.rows.length &&
    header.tip.hash === state.lastHash, "header, anchor or closing row differs");
}
function framing(header, at, field = "blocks") {
  const keys = Object.keys(header);
  need(Number.isSafeInteger(at) && at >= 0 && at <= keys.length && !Object.hasOwn(header, field), "invalid header position");
  const fields = keys.map(k => JSON.stringify(k) + ":" + JSON.stringify(header[k]));
  const first = fields.slice(0, at), last = fields.slice(at);
  return {before: "{" + (first.length ? first.join(",") + "," : "") + JSON.stringify(field) + ':[',
    after: "]" + (last.length ? "," + last.join(",") : "") + "}\n"};
}
function metadata(q, headerLimit, privatePreparation = false) {
  const field = privatePreparation ? "nativeRows" : "blocks";
  need(plain(q) && (privatePreparation ? privateFormats.has(q.format) : q.format === stock || q.format === held) && Object.hasOwn(q, field) &&
    Array.isArray(q[field]), "unsupported receipt type");
  const keys = Object.keys(q), at = keys.indexOf(field);
  const header = Object.fromEntries(keys.filter(k => k !== field).map(k => [k, q[k]]));
  // Drop non-wire properties exactly as ordinary JSON does, and refuse a reordered top-level key.
  const originalKeys = Object.keys(header);
  const text = boundedJson(header, headerLimit, "header");
  need(typeof text === "string" && Buffer.byteLength(text) <= headerLimit, "header too large");
  const parsed = JSON.parse(text);
  need(plain(parsed) && Object.keys(parsed).length === originalKeys.length &&
    Object.keys(parsed).every((k,i)=>k===originalKeys[i]), "header is not a plain JSON object");
  return {at, header: parsed};
}
function plans(q, headerLimit = maxHeader, privatePreparation = false) {
  const field = privatePreparation ? "nativeRows" : "blocks";
  const meta = metadata(q, headerLimit, privatePreparation), blocks = rowsFor(q[field]), state = stateFor(blocks);
  boundary(meta.header, state, privatePreparation);
  const {before, after} = framing(meta.header, meta.at, field);
  const logical = Buffer.byteLength(before) + state.logical - 1 + Buffer.byteLength(after);
  need(logical <= maxLogical, "logical envelope exceeds budget");
  return {meta,state,before,after,logical};
}
function segmented({meta,state,logical}, wireLimit = maxFile, signature = magic) {
  const headerBytes = Buffer.from(JSON.stringify({...meta, count: state.rows.length, logical}), "utf8");
  need(headerBytes.length > 0 && headerBytes.length <= maxHeader, "header exceeds metadata budget");
  const size = state.wire + headerBytes.length;
  need(size <= wireLimit, "segmented qualification exceeds wire budget");
  const out = Buffer.allocUnsafe(size);
  signature.copy(out); out[magic.length] = version;
  out.writeUInt32BE(headerBytes.length, magic.length + 1);
  digest(headerBytes).copy(out, magic.length + 5);
  headerBytes.copy(out, prefixBytes);
  let at = prefixBytes + headerBytes.length;
  for (const row of state.rows) {
    out.writeUInt32BE(row.length, at); at += 4;
    row.sha.copy(out, at); at += 32;
    for (const part of row.pieces) {
      out.writeUInt32BE(part.length, at); at += 4;
      part.copy(out, at); at += part.length;
    }
  }
  need(at === out.length, "wire length differs");
  return out;
}
export function encodeSegmentedQualification(q) { return segmented(plans(q)); }
export function encodeCompatibleQualification(q, {strictWireLimit = false} = {}) {
  need(typeof strictWireLimit === "boolean", "invalid wire limit");
  const limit = maxFile - Number(strictWireLimit);
  const plan = plans(q, limit);
  if (plan.logical > limit) return segmented(plan, limit);
  const out = Buffer.allocUnsafe(plan.logical);
  let at = out.write(plan.before);
  for (const [index, row] of plan.state.rows.entries()) {
    if (index) out[at++] = 44;
    const bytes = unpack(row);
    bytes.copy(out, at); at += bytes.length;
  }
  at += out.write(plan.after, at);
  need(at === out.length, "legacy encoding length differs");
  return out;
}

export function decodeSegmentedQualification(input) { return decode(input, false); }
export function encodePrivateNativePreparation(q) { return segmented(plans(q, maxHeader, true), maxFile, privateMagic); }
export function decodePrivateNativePreparation(input) { return decode(input, true); }
function decode(input, privatePreparation) {
  const signature = privatePreparation ? privateMagic : magic, field = privatePreparation ? "nativeRows" : "blocks";
  need(isBytes(input) && input.byteLength >= signature.length && signature.every((v,i)=>input[i]===v) && input.byteLength > prefixBytes && input.byteLength <= maxFile,
    "wrong magic or wire size");
  // Keep a single private compressed backing store. The caller retains no reference to it.
  const wire = Buffer.from(input);
  need(wire[magic.length] === version, "unsupported envelope version");
  const metaLength = wire.readUInt32BE(magic.length + 1);
  need(metaLength > 0 && metaLength <= maxHeader && prefixBytes + metaLength <= wire.length, "invalid metadata length");
  const metaBytes = wire.subarray(prefixBytes, prefixBytes + metaLength);
  need(digest(metaBytes).equals(wire.subarray(magic.length + 5, prefixBytes)), "metadata digest differs");
  const meta = parseCanonical(metaBytes);
  need(plain(meta) && Object.keys(meta).join(",") === "at,header,count,logical" && plain(meta.header) &&
    (privatePreparation ? privateFormats.has(meta.header.format) : meta.header.format === stock || meta.header.format === held) && Number.isSafeInteger(meta.count) && meta.count > 0 &&
    meta.count <= maxFrames && Number.isSafeInteger(meta.logical) && meta.logical > 0 && meta.logical <= maxLogical,
    "invalid metadata schema or budget");
  const {before,after} = framing(meta.header, meta.at, field);
  const blocks = freshArray(), state = states.get(blocks);
  let pos = prefixBytes + metaLength;
  for (let i = 0; i < meta.count; i++) {
    need(pos + 36 <= wire.length, "missing row header");
    const length = wire.readUInt32BE(pos);
    const row = {length,sha: wire.subarray(pos + 4, pos + 36),pieces: []};
    pos += 36;
    need(length > 0 && length <= maxRow && state.logical + length + 1 <= maxLogical, "invalid raw row size");
    for (let rawOffset = 0; rawOffset < length; rawOffset += maxPiece) {
      need(pos + 4 <= wire.length, "missing piece length");
      const packed = wire.readUInt32BE(pos); pos += 4;
      need(packed > 0 && packed <= maxPackedPiece && pos + packed <= wire.length, "invalid compressed piece length");
      row.pieces.push(wire.subarray(pos, pos + packed)); pos += packed;
    }
    const id = rowIdentity(parseCanonical(unpack(row)), i, state.lastHash);
    install(blocks, state, row, id);
  }
  need(pos === wire.length && state.wire + metaLength === wire.length &&
    Buffer.byteLength(before) + state.logical - 1 + Buffer.byteLength(after) === meta.logical, "trailing data or mismatched totals");
  boundary(meta.header, state, privatePreparation);
  sealQualificationRows(blocks);
  const pairs = Object.entries(meta.header);
  pairs.splice(meta.at, 0, [field,blocks]);
  const q = Object.fromEntries(pairs);
  // Integer-like keys move before ordinary keys in JavaScript, so a manufactured insertion point must fail.
  need(Object.keys(q).indexOf(field) === meta.at, "header key order differs");
  return q;
}
