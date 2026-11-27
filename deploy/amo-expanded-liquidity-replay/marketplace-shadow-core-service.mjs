import { lstatSync, readFileSync, readlinkSync, realpathSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createShadowCoreGateway } from './marketplace-shadow-core-gateway.mjs';

const runPattern = /^[a-f0-9]{12}-[a-f0-9]{16}$/;
const need = (v, message) => { if (!v) throw new Error(message); };
export function socketPath(run) {
  need(typeof run === 'string' && runPattern.test(run),'Invalid private Core run');
  return '/run/proofofwork-amo-core/'+run+'.sock';
}

export function verifyInheritedSocket(fd, path) {
  const target=readlinkSync('/proc/self/fd/'+fd).match(/^socket:\[([1-9][0-9]*)\]$/);
  need(target,'Expected an inherited Unix socket');
  const rows=readFileSync('/proc/net/unix','utf8').split('\n').slice(1)
    .map(line=>line.trim().split(/\s+/))
    .filter(row=>row[6]===target[1]);
  need(rows.length===1 && rows[0].length===8 && rows[0][3]==='00010000' &&
    rows[0][4]==='0001' && rows[0][7]===path,'Inherited socket is not the exact private listener');
}

function auth(path) {
  const n=lstatSync(path);
  need(n.isFile() && n.nlink===1 && n.uid===0 && !(n.mode&0o077) && n.size<=512,
    'Unprotected Core credential');
  return readFileSync(path,'utf8').trim();
}

function main(run) {
  const path=socketPath(run);
  const dir=dirname(path);
  const owner=lstatSync(dir);
  need(realpathSync(dir)===dir && owner.isDirectory() && owner.uid===0 && !(owner.mode&0o022),
    'Unprotected Core socket directory');
  need(process.getuid()===0 && process.env.LISTEN_PID===String(process.pid) &&
    process.env.LISTEN_FDS==='1' && process.env.LISTEN_FDNAMES==='core' &&
    process.env.CREDENTIALS_DIRECTORY===
      '/run/credentials/proofofwork-amo-core-'+run+'.service', 'Wrong socket activation or credential scope');
  verifyInheritedSocket(3,path);
  const credential=name=>auth(join(process.env.CREDENTIALS_DIRECTORY,basename(name)));
  const server=createShadowCoreGateway({core:'http://127.0.0.1:8332/',
    coreAuthorization:credential('upstream-basic'),candidateAuthorization:credential('candidate-basic')});
  server.listen({fd:3});
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) {
  if (process.argv.length!==3) throw new Error('Expected exact private Core run');
  main(process.argv[2]);
}
