import '../deploy/amo-expanded-liquidity-replay/marketplace-standby-combined-watchdog.test.mjs';
import '../deploy/amo-expanded-liquidity-replay/marketplace-standby-combined-poststop.test.mjs';
import '../deploy/amo-expanded-liquidity-replay/marketplace-standby-node-service-spec.test.mjs';
import '../deploy/amo-expanded-liquidity-replay/marketplace-standby-verified-copy.test.mjs';
import '../deploy/amo-expanded-liquidity-replay/marketplace-standby-stop.test.mjs';
import '../deploy/amo-expanded-liquidity-replay/marketplace-standby-wal-sample.test.mjs';
import '../deploy/amo-expanded-liquidity-replay/marketplace-standby-managed-hooks.test.mjs';
import '../deploy/amo-expanded-liquidity-replay/marketplace-standby-managed-host.test.mjs';
import '../deploy/amo-expanded-liquidity-replay/marketplace-standby-managed-plan.test.mjs';
import '../deploy/amo-expanded-liquidity-replay/marketplace-standby-primary-observation.test.mjs';
import '../deploy/amo-expanded-liquidity-replay/marketplace-standby-managed-lock.test.mjs';
import '../deploy/amo-expanded-liquidity-replay/marketplace-standby-manager-launch.test.mjs';
import '../deploy/amo-expanded-liquidity-replay/marketplace-standby-managed-reboot.test.mjs';
import '../deploy/amo-expanded-liquidity-replay/marketplace-standby-budget.test.mjs';
import '../deploy/amo-expanded-liquidity-replay/marketplace-standby-package.test.mjs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

test('inert standby package install refuses tampering and does not start services',()=>{
  execFileSync('/usr/bin/python3',['-B',fileURLToPath(new URL(
    '../deploy/amo-expanded-liquidity-replay/marketplace-standby-install.test.py',import.meta.url))],
  {timeout:15000});
});
