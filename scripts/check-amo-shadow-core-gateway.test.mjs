import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtempSync, rmSync, unlinkSync } from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import { test } from 'node:test';
import { readCoreOutpointBatches } from '../server/core-outpoint-batches.mjs';
import { createShadowCoreGateway, filterCoreRequest } from '../deploy/amo-expanded-liquidity-replay/marketplace-shadow-core-gateway.mjs';
import { socketPath, verifyInheritedSocket } from '../deploy/amo-expanded-liquidity-replay/marketplace-shadow-core-service.mjs';
import { requirePrivateNamespace } from '../deploy/amo-expanded-liquidity-replay/marketplace-shadow-core-relay.mjs';

const frame=(method='getblockhash',params=[977230])=>({jsonrpc:'1.0',id:'fixture',method,params});
const basic=s=>'Basic '+Buffer.from(s).toString('base64');
const coreAuthorization=basic('fixture-upstream:read-target');
const candidateAuthorization=basic('fixture-shadow:separate-token');

test('allowlisted reads survive canonicalization; writes and mixed batches do not',()=>{
  assert.deepEqual(filterCoreRequest(JSON.stringify(frame())),frame());
  for (const method of ['sendrawtransaction','stop','getwalletinfo','invalidateblock','submitblock','getblockhash\0']) {
    assert.throws(()=>filterCoreRequest(JSON.stringify(frame(method))),/policy/);
    assert.throws(()=>filterCoreRequest(JSON.stringify([frame('gettxout'),frame(method)])),/policy/);
  }
  assert.throws(()=>filterCoreRequest(JSON.stringify([frame('gettxout'),frame('gettxout')])),/policy/);
  assert.throws(()=>filterCoreRequest(JSON.stringify({...frame(),wallet:'injected'})),/policy/);
});

test('native application outpoint batches pass without rewriting IDs',async()=>{
  const points=Array.from({length:33},(_,vout)=>({txid:'a'.repeat(64),vout}));
  const outputs=await readCoreOutpointBatches(points, async rows=>
    filterCoreRequest(JSON.stringify(rows)).map(({id})=>({id,result:null,error:null})));
  assert.equal(outputs.length,33);
});

test('upstream must be explicit loopback root with distinct credentials',()=>{
  for (const core of ['http://example.org:8332/','http://127.0.0.1:8332/wallet/','http://u:p@127.0.0.1:8332/']) {
    assert.throws(()=>createShadowCoreGateway({core,coreAuthorization,candidateAuthorization}),/loopback/);
  }
  assert.throws(()=>createShadowCoreGateway({core:'http://127.0.0.1:8332/',coreAuthorization,
    candidateAuthorization:coreAuthorization}),/distinct/);
});

test('only authorized reads cross the Unix gateway and upstream redirects are not followed',async t=>{
  const seen=[];
  const core=http.createServer(async(req,res)=>{
    const chunks=[];
    for await (const chunk of req) chunks.push(chunk);
    const row=JSON.parse(Buffer.concat(chunks));
    seen.push({path:req.url,authorization:req.headers.authorization,row});
    if (row.method==='getindexinfo') return res.writeHead(302,{location:'/wallet/private'}).end();
    return res.end(JSON.stringify({id:row.id,result:'ok',error:null}));
  });
  core.listen(0,'127.0.0.1');
  await once(core,'listening');
  t.after(()=>core.close());
  const dir=mkdtempSync('/tmp/amo-rpc-gate-');
  const sock=dir+'/gateway.sock';
  const server=createShadowCoreGateway({core:'http://127.0.0.1:'+core.address().port+'/',
    coreAuthorization,candidateAuthorization});
  t.after(()=>{server.close(); rmSync(dir,{recursive:true,force:true});});
  server.listen(sock);
  await once(server,'listening');
  const call=(body,auth=candidateAuthorization,path='/')=>new Promise((resolve,reject)=>{
    const req=http.request({socketPath:sock,path,method:'POST',headers:{authorization:auth}},res=>{
      const chunks=[];
      res.on('data',x=>chunks.push(x));
      res.on('end',()=>resolve({code:res.statusCode,body:Buffer.concat(chunks).toString()}));
    });
    req.on('error',reject);
    req.end(JSON.stringify(body));
  });
  assert.equal((await call(frame(),'Basic wrong')).code,401);
  assert.equal((await call(frame(),candidateAuthorization,'/wallet/ignored')).code,404);
  assert.equal((await call(frame('sendrawtransaction'))).code,400);
  assert.equal((await call(frame())).code,200);
  assert.equal((await call(frame('getindexinfo',[]))).code,502);
  assert.deepEqual(seen.map(x=>[x.path,x.authorization,x.row.method]),
    [['/',coreAuthorization,'getblockhash'],['/',coreAuthorization,'getindexinfo']]);
});

test('relay rejects host namespace, socket verifies exact inherited listener',async t=>{
  assert.throws(()=>requirePrivateNamespace('net:[42]','net:[42]'),/separate/);
  assert.throws(()=>requirePrivateNamespace('missing','net:[42]'),/separate/);
  assert.doesNotThrow(()=>requirePrivateNamespace('net:[43]','net:[42]'));
  assert.throws(()=>socketPath('../primary'),/Invalid/);
  const dir=mkdtempSync('/tmp/amo-rpc-fd-');
  const path=dir+'/listener.sock';
  const server=net.createServer();
  t.after(()=>{server.close(); try {unlinkSync(path);} catch {} rmSync(dir,{recursive:true,force:true});});
  server.listen(path);
  await once(server,'listening');
  const fd=server._handle.fd;
  assert.doesNotThrow(()=>verifyInheritedSocket(fd,path));
  assert.throws(()=>verifyInheritedSocket(fd,path+'.replacement'),/exact private listener/);
});

test('matched socket/service binds one run with protected credentials',async()=>{
  const {compileCoreGatewayUnits}=await import('../deploy/amo-expanded-liquidity-replay/marketplace-shadow-core-unit.mjs');
  const unit=compileCoreGatewayUnits('a'.repeat(12)+'-'+'b'.repeat(16));
  assert.ok(unit.socketText.includes('Service='+unit.serviceName));
  assert.ok(unit.socketText.includes('ListenStream='+unit.socket));
  assert.ok(unit.socketText.includes('SocketMode=0660\n'));
  assert.ok(unit.serviceText.includes('LoadCredential=upstream-basic:/etc/'));
  assert.ok(unit.serviceText.includes('IPAddressDeny=any\nIPAddressAllow=localhost\n'));
  assert.equal(unit.authorityForMutation,false);
});
