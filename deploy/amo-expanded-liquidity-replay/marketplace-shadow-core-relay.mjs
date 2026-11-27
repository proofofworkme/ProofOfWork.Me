import { lstatSync, readlinkSync, realpathSync } from 'node:fs';
import { dirname } from 'node:path';
import net from 'node:net';
import { pathToFileURL } from 'node:url';
import { socketPath } from './marketplace-shadow-core-service.mjs';

export function requirePrivateNamespace(self, host) {
  if (!/^net:\[[1-9][0-9]*\]$/.test(self) || !/^net:\[[1-9][0-9]*\]$/.test(host) || self===host) {
    throw new Error('Core relay requires a separate network namespace');
  }
}

function main(run) {
  requirePrivateNamespace(readlinkSync('/proc/self/ns/net'),readlinkSync('/proc/1/ns/net'));
  const path=socketPath(run);
  const dir=dirname(path);
  const initial=lstatSync(path);
  const parent=lstatSync(dir);
  if (realpathSync(dir)!==dir || !parent.isDirectory() || parent.uid!==0 || parent.mode&0o022 ||
    !initial.isSocket() || initial.uid!==0 || initial.mode&0o007) throw new Error('Unprotected exact Core socket');
  const server=net.createServer(client=>{
    let current;
    try { current=lstatSync(path); } catch { client.destroy(); return; }
    if (current.ino!==initial.ino || current.dev!==initial.dev || current.ctimeMs!==initial.ctimeMs) {
      client.destroy(); return;
    }
    const destination=net.createConnection(path);
    const stop=()=>{client.destroy();destination.destroy();};
    client.setTimeout(15000,stop);
    destination.setTimeout(15000,stop);
    client.once('error',stop);
    destination.once('error',stop);
    client.once('close',()=>destination.destroy());
    destination.once('close',()=>client.destroy());
    client.pipe(destination).pipe(client);
  });
  server.maxConnections=12;
  // The candidate sees only isolated loopback, never the host Core endpoint.
  server.listen(18332,'127.0.0.1');
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) {
  if (process.argv.length!==3) throw new Error('Expected exact private Core run');
  main(process.argv[2]);
}
