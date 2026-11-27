#!/bin/bash
# Isolated operator rehearsal. User units only; no production endpoints.
set -euo pipefail
test "$(id -u)" -ne 0
test $# -eq 0
export LC_ALL=C
export XDG_RUNTIME_DIR="/run/user/$(id -u)"
test -S "$XDG_RUNTIME_DIR/bus"
umask 077
d=$(mktemp -d /tmp/amo-managed-systemd.XXXXXXXX)
tag="amo-managed-smoke-${d##*.}"
guard="$tag-watchdog.service"
worker="$tag-worker.service"
cleanup() {
  systemctl --user stop "$worker" "$guard" >/dev/null 2>&1 || :
  systemctl --user reset-failed "$worker" "$guard" >/dev/null 2>&1 || :
  rm -rf -- "$d"
}
trap cleanup EXIT
cat >"$d/notify.py" <<'PY'
import os
import socket
import time
path=os.environ['NOTIFY_SOCKET']
with socket.socket(socket.AF_UNIX,socket.SOCK_DGRAM) as channel:
    channel.sendto(b'READY=1', '\0'+path[1:] if path.startswith('@') else path)
time.sleep(25)   # Deliberately miss the heartbeat; systemd must terminate it.
PY
systemd-run --user --quiet --unit="$guard" --property=Type=notify --property=NotifyAccess=main \
  --property=WatchdogSec=8s --property=TimeoutStartSec=5s --property=TimeoutStopSec=3s \
  --property=RuntimeMaxSec=25s --property=Restart=no --property=LimitCORE=0 \
  /usr/bin/python3 -I -B "$d/notify.py"
guard_id=$(systemctl --user show "$guard" --property=InvocationID --value)
[[ "$guard_id" =~ ^[a-f0-9]{32}$ ]]
systemd-run --user --quiet --unit="$worker" --property=Type=exec --property="BindsTo=$guard" \
  --property="After=$guard" --property=KillMode=control-group --property=RuntimeMaxSec=23s \
  --property=TimeoutStopSec=3s --property=Restart=no \
  --property="ExecStopPost=/usr/bin/touch $d/cleanup-entered" /usr/bin/sleep 30
worker_id=$(systemctl --user show "$worker" --property=InvocationID --value)
[[ "$worker_id" =~ ^[a-f0-9]{32}$ ]]
test "$(systemctl --user show "$worker" --property=ActiveState --value)" = active
for (( i=0;i<110;i++ )); do
  if [[ -e "$d/cleanup-entered" && $(systemctl --user show "$guard" --property=Result --value) == watchdog &&
        $(systemctl --user show "$worker" --property=MainPID --value) == 0 ]]; then
    printf '%s\n' '{"notifyReadiness":true,"watchdogExpired":true,"dependentStopped":true,"execStopPostRan":true,"production":false}'
    exit 0
  fi
  /usr/bin/sleep 0.1
done
echo "Disposable systemd watchdog failed to prove dependent stop and poststop" >&2
exit 1
