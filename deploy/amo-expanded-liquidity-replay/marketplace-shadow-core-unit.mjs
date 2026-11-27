import { socketPath } from './marketplace-shadow-core-service.mjs';

// Generate matched unit text only. The reviewed host installer is responsible
// for root custody, user/group membership, and authority for this exact run.
export function compileCoreGatewayUnits(run) {
  const socket=socketPath(run);
  const unit='proofofwork-amo-core-'+run;
  const credentials='/etc/proofofwork/amo-standby/core/'+run;
  const executable='/opt/node-v24.18.0-linux-x64/bin/node';
  const entry='/usr/local/libexec/proofofwork-amo-standby/marketplace-shadow-core-service.mjs';
  return {
    socketName:unit+'.socket',serviceName:unit+'.service',socket,
    socketText:`[Socket]
ListenStream=${socket}
FileDescriptorName=core
SocketUser=root
SocketGroup=proofofwork-amo-qualification
SocketMode=0660
DirectoryMode=0755
Service=${unit}.service
RemoveOnStop=yes
`,
    serviceText:`[Unit]
Requires=${unit}.socket
After=${unit}.socket
[Service]
Type=exec
User=root
Group=root
ExecStart=${executable} ${entry} ${run}
LoadCredential=upstream-basic:${credentials}/upstream-basic
LoadCredential=candidate-basic:${credentials}/candidate-basic
Restart=no
UMask=0077
NoNewPrivileges=yes
PrivateTmp=yes
ProtectSystem=strict
ProtectHome=yes
ProtectKernelTunables=yes
ProtectKernelModules=yes
ProtectControlGroups=yes
RestrictAddressFamilies=AF_UNIX AF_INET
IPAddressDeny=any
IPAddressAllow=localhost
UnsetEnvironment=NODE_OPTIONS NODE_PATH HTTP_PROXY HTTPS_PROXY ALL_PROXY
`,
    authorityForMutation:false,
  };
}
