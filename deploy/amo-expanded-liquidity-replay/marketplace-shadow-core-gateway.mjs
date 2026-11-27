// Read-only Core RPC for qualification. The supervisor supplies a private
// socket and credentials, never a candidate-selected endpoint or headers.
import http from 'node:http';
import { timingSafeEqual } from 'node:crypto';

const methods = new Set([
  'getbestblockhash','getblock','getblockchaininfo','getblockcount','getblockhash',
  'getblockheader','getchaintips','getindexinfo','getmempoolentry','getmempoolinfo',
  'getrawmempool','getrawtransaction','gettxout','gettxoutproof','verifytxoutproof',
]);
const cap = 64 * 1024;
const deadline = 12000;
const basic = /^Basic [A-Za-z0-9+/=]{12,512}$/;
const idOk = id => typeof id === 'string' && /^[a-zA-Z0-9._:-]{1,96}$/.test(id) ||
  Number.isSafeInteger(id);
const idKey = id => typeof id + ':' + id;

export function filterCoreRequest(raw) {
  const parsed = JSON.parse(raw);
  const batch = Array.isArray(parsed);
  const rows = batch ? parsed : [parsed];
  if (!rows.length || rows.length > 32) throw new Error('Invalid RPC batch size');
  const ids = new Set();
  const clean = rows.map(row => {
    if (!row || typeof row !== 'object' || Array.isArray(row) ||
      Object.keys(row).some(k => !['id','jsonrpc','method','params'].includes(k)) ||
      !idOk(row.id) || ids.has(idKey(row.id)) || !methods.has(row.method) ||
      (batch && row.method !== 'gettxout') || ![undefined,'1.0','2.0'].includes(row.jsonrpc) ||
      (row.params !== undefined && (!Array.isArray(row.params) || row.params.length > 8))) {
      throw new Error('Read-only RPC policy refused request');
    }
    ids.add(idKey(row.id));
    // Construct a fresh object. Never forward raw JSON, duplicate structural
    // keys, wallet selection, arbitrary headers, or alternate paths.
    return {id:row.id,jsonrpc:row.jsonrpc ?? '1.0',method:row.method,params:row.params ?? []};
  });
  return batch ? clean : clean[0];
}

export function createShadowCoreGateway({core, coreAuthorization, candidateAuthorization}) {
  const address = new URL(core);
  if (address.href !== 'http://127.0.0.1:'+ address.port +'/' || !address.port) {
    throw new Error('Require exact loopback Core root');
  }
  if (typeof coreAuthorization !== 'string' || typeof candidateAuthorization !== 'string' ||
    !basic.test(coreAuthorization) || !basic.test(candidateAuthorization) ||
    coreAuthorization === candidateAuthorization) throw new Error('Require distinct Basic credentials');
  const expected = Buffer.from(candidateAuthorization);
  const authOk = actual => {
    if (typeof actual !== 'string' || actual.length !== expected.length) return false;
    const bytes = Buffer.from(actual);
    return bytes.length === expected.length && timingSafeEqual(bytes,expected);
  };

  let inflight=0;
  return http.createServer({requestTimeout:deadline,headersTimeout:5000,maxHeaderSize:8192}, async (req,res) => {
    const reply = code => {
      if (res.destroyed) return;
      if (res.headersSent) res.destroy();
      else res.writeHead(code,{'cache-control':'no-store','connection':'close'}).end();
    };
    if (req.method !== 'POST' || req.url !== '/' || req.headers['content-encoding']) return reply(404);
    if (!authOk(req.headers.authorization)) return reply(401);
    if (inflight >= 4) return reply(503);
    inflight++;
    let upstream;
    let expired=false;
    const timer=setTimeout(() => {
      expired=true;
      reply(504);
      upstream?.destroy();
      if (!req.complete) req.destroy();
    }, deadline);
    timer.unref();
    const cancel=()=>upstream?.destroy();
    res.once('close',cancel);
    try {
      const chunks=[];
      let bytes=0;
      for await (const chunk of req) {
        bytes+=chunk.length;
        if (bytes>cap) { reply(413); return; }
        chunks.push(chunk);
      }
      if (expired || res.destroyed) return;
      let body;
      try { body=Buffer.from(JSON.stringify(filterCoreRequest(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks))))); }
      catch { return reply(400); }
      await new Promise(resolve => {
        upstream=http.request({hostname:'127.0.0.1',port:address.port,path:'/',method:'POST',agent:false,
          headers:{authorization:coreAuthorization,'content-type':'application/json','content-length':body.length}}, incoming => {
          if (![200,400,404,500].includes(incoming.statusCode)) {
            incoming.destroy(); reply(502); resolve(); return;
          }
          res.writeHead(incoming.statusCode,{'content-type':'application/json','cache-control':'no-store','connection':'close'});
          let transferred=0;
          incoming.on('data',chunk=>{
            transferred+=chunk.length;
            if (transferred>64*1024*1024) { reply(502); incoming.destroy(); return; }
            if (!res.write(chunk)) {
              incoming.pause();
              res.once('drain',()=>incoming.resume());
            }
          });
          incoming.once('end',()=>{ res.end(); resolve(); });
          incoming.once('error',()=>{ reply(502); resolve(); });
          incoming.once('close',()=>{ if (!incoming.complete) reply(502); resolve(); });
        });
        upstream.once('error',()=>{ reply(502); resolve(); });
        upstream.once('close',resolve);
        upstream.end(body);
      });
    } catch { reply(400); }
    finally { clearTimeout(timer); inflight--; res.off('close',cancel); }
  });
}
