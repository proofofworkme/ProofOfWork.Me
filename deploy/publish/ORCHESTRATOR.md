# Native publication phase journal

`orchestrator.py` is a preparation adapter, not a replacement release authority.
It executes exactly one named native `release.py` phase per invocation. It does
not transport archives, verify HTTPS, complete retention, qualify Pay, enable
writes, or claim release synchronization. No production run has been qualified.

## Explicit host boundaries

Each journal owns **one phase on one host**. The role is immutable in its
hash-pinned specification:

- `node`: `prepare-closed-input` or `make-plan` using the existing local CLI.
- `ui`: `preflight`, `upload-plan` or `publish`, using native `--ui-host`.

The native UI host guard still runs. There is no new SSH route, key forwarding,
archive transfer or fabricated completed predecessor phase. Prepare the closed
request on Node, explicitly transfer only the reviewed request and `.zlib`
inventory to UI, run UI preflight, transfer its receipt back to Node, make the
plan, then explicitly transfer the plan to UI. Each invocation has a different
private journal/specification. Cross-host transfers remain separate reviewed
operations; their exact received bytes must match the supplied pins.

The source checker requires a **full clean source checkout**, exact committed
tracked bytes and executable semantics, and no unknown untracked entries.
Native private builds with regular `0600` and executable `0700` files are
accepted: permissions may be safer subsets of Git `0644`/`0755`, but owner read
and exact owner-executable semantics remain required. Group/world write, special
bits and execute permissions absent from the Git mode are refused. Actual mode
still participates in before/after stability fingerprints. It intentionally does
not infer missing sparse paths. Ignored dependencies may remain under the
repository's own ignore rules. Do not copy archives to a laptop, relax this
source boundary, or copy a full checkout to evade a capacity ceiling. Before
live use, qualify that the full clean source already exists on the selected VPS
and that the native source/host/capacity gates accept it. No production run of
this new adapter has yet been qualified.

## Specification and invocation

Keep all plans, logs and journal directories on the VPS within its storage
policy and capacity limits. Native outputs require each private journal below
`/tmp` on that VPS; `/data` and other output namespaces are rejected before intent. The journal directory must be private, canonical
and owner-controlled. Ancestors must be root/current-user owned and not
group/world-writable, except the root-owned sticky `/tmp` and `/var/tmp`
namespaces. Symlink ancestors are refused. Pass the SHA-256 of the exact specification bytes:

```
python3 -I -B deploy/publish/orchestrator.py JOURNAL SPEC.json \
  --spec-sha256 EXACT_SHA256 preview
```

`preview` checks source/input identities, creates only the private journal and
lock if needed, and prints the exact native argv without creating an intent or
launching a native phase. `status` requires the journal to exist and checks the
same pins. Neither checks fresh production state or grants approval.

Specification keys (all required, no extras):

- `schema`: `proof-ui-phase-journal-v1`
- `repository`: canonical full clean checkout path on this host
- `commit`, `tree`: exact 40-character Git identities
- `role`, `phase`: one allowed pair above
- `inputs`: exact named `{path, bytes, sha256}` pins listed below
- `attempt`: native publication attempt identifier
- `privateStaging`: true only for private `prepare-closed-input`, false otherwise
- `existingInventory`: true only for the native preflight reuse option

Required inputs:

| Phase | Inputs |
| --- | --- |
| prepare-closed-input | buildReceipt |
| preflight | closedRequest, closedInventory |
| make-plan | buildReceipt, preflight |
| upload-plan | plan |
| publish | plan |

The imported closed inventory must be at the request path plus `.zlib`, and its
SHA must match the request. Source-bearing build/request/plan identities must
match this committed checkout. The unchanged native commands validate the
remaining predecessor semantics and current host state, including preflight's
own binding. Merely importing a pinned file never manufactures a completed
stage or a fresh qualification.

Run the explicit phase in place of `preview` to dispatch once. The plan always
selects existing `deploy-scratch-v1`. Build archive inventory and native capacity
checks remain mandatory. Log/output filenames are creation-only. Compressed
closed inventory is pinned with its request, not reconstructed.

Before explicitly dispatching `publish`, separately complete the supported
native surfaces/source transport and reconcile its terminal outcome. The native
publisher, not this journal, validates those protected receipts, the current
host, rollback pair, capacity and installed helpers. Upload never automatically
publishes. Never relabel a previous attempt or bypass fresh-namespace rules.

## Resume and uncertainty

An exclusive journal lock prevents two invocations sharing this directory.
An fsynced intent is written **before** launching the native child. On return,
source and inputs are verified again and exact outputs are pinned in a durable
result. A completed journal phase is not re-executed. `status` checks saved
bytes but explicitly does not establish fresh host state or qualify a release.
Every separately dispatched phase executes its unchanged native current-state guards.

A missing result after intent, nonzero exit, changed input, changed source or
changed output blocks this journal. Preserve it and reconcile the actual native
unit, lock, intent, receipts and live manifest. There is no reset, force, repair,
assume-success, delete or generic shell command. A separately reviewed native
reconciliation may require a new plan/attempt; this adapter does not authorize
one or turn cached evidence into current authority.

Publication must return exit zero **and** the final native `ok:true` record with
all prior roots preserved. The earlier publisher receipt is insufficient.
`retentionDeferred:true` and `frontendOnly:true` are mandatory. Current plus one
verified prior rollback remains the policy; the journal creates no new backup
and never authorizes deletion of an older generation. Retirement remains a
separate exact native action with action-time authorization where required.

## Operational boundaries

Use the established health monitor, limits and native timeout/recovery policy.
The adapter adds no outer kill timeout or signals and no resource relaxation.
On a publication health breach, do not blindly stop its supervisor or whole
unit: authenticate the actual phase/child and preserve native rollback.

No streaming shell is introduced. Existing native streaming must preserve both
sender and receiver statuses; if a session wrapper is needed, the separately
proved `setsid --wait` behavior applies. A zero receiver exit alone is not proof
that the producer sent the complete archive.

Pay qualification and its fresh native probe/enable must remain a separately
reviewed immediate composition, with actual artifact cwd for unchanged product
checks. This journal neither caches qualification nor bridges activation's
checkpoint freshness. Isolated verifier commits are not interchangeable with
released artifact identity or stock release-sync success.

Offline tests: `python3 -I -B deploy/publish/check-orchestrator.test.py`.

## Private AMO staging from the retained Boost release

For the AMO successor to `ace27010a8e44886c0c22cf9fe5c98509d28f1bb`, the private receiver can construct the 23-surface candidate using a fresh passthrough copy, the incoming managed surfaces and the existing compatibility-asset closure. The installed native scratch ceiling remains 6 GiB. The per-release approval selects this construction method for one build and attempt. Ordinary releases continue through the existing constructor.

1. Use the reviewed Git revision on the isolated Node builder. Record its actual release ID, source and surfaces archive hashes, build receipt and compact inventory hash. The inventory hash is available from the ordinary private `prepare-closed-input` output on Node before any UI operation. Create a canonical approval record using the schema in `amo_stage_installer.py`. It binds those values, the exact attempt, both successor helper digests and the reviewed lifecycle state and pair. Hash the approval bytes.
2. Prepare the direct closed request to a new output on Node using `--private-staging --amo-direct-approval-sha256 DIGEST --attempt ATTEMPT`. The preparation journal accepts the same digest in `amoDirectApprovalSha256`. Pack only the committed stager and publisher with `amo_stage_installer.py pack`, using the approval, build receipt and closed request. Protect the frame and compare its digest across delivery, together with the independently reviewed installer and approval digests.
3. On the designated UI receiver, use the installer's `prepare`, `apply` and `status` actions with the exact frame, approval and installer hashes. Each action revalidates the protected lifecycle baseline under the existing deployment lock. The journal preserves both predecessor inodes. To reverse, use `rollback` with the same inputs and verify `rollbackComplete` and both predecessor positions. After a partial installation, use `status` and reconcile the recorded state before resuming or reversing the same operation. Retain its evidence.
4. Run fresh closed preflight and make the plan from that build's two archives. The five capacity checks cover scratch, backup, transport, physical free space and inodes. Their results depend on the current occupancy, root identity and the actual successor sizes. Private transport finishes only when the surfaces-stage receipt and the source receipt authenticate the same plan and the candidate passes provenance verification. Record both receipt hashes, then stop at the authorized boundary.

The helper approval is tied to live `2084747c3f8c-20261118T181547Z` and rollback `9f18a0ce7032-20261118T004519Z`. Reversal also requires that protected state. Reversing after private staging restores the original executables and disables direct-mode use of the staged plan. Any later publication requires its own authorization and current native verification. The retained sizing observation is in the [capacity qualification](../../audits/2026-11-23-amo-scratch-qualification.md).

### AMO seven GiB scratch migration

The 7 GiB UI scratch ceiling is shared by the native capacity guard and the
whole-release planner. Node builds use a 32 GiB retained ceiling, a 4 GiB
run reservation and a 100 GiB physical floor. The UI keeps its 8 GiB root
floor and 64 MiB growth reserve, 128-inode reserve, 18 GiB backup budget
and 9 GiB plus 64 MiB transport budget. Preserve the current and rollback
roots, the prior private stage and its source, archives and journals.

1. Verify the exact public ref and CI, then build once on the isolated Node
   builder. Use the actual archive hashes, tar member charges, source
   allocation and compact inventory. While the old grant is active, estimate
   the full successor sequence from those artifacts, a fresh native census
   and the protected live tree. Verify the old grant and terminal receipts,
   both helper positions, the preserved stage and the current rollback. Check
   the completed-cycle bridge, its protected state and the conditions for
   reversing the capacity exchange. Stop with the old grant active if
   any quantity or recovery condition is unresolved. This estimate precedes
   the normal sealed preflight.
2. The old direct grant must be reversed under its original 6 GiB lifecycle.
   Use the installed build's original three pinned inputs with the original
   installer and verify its terminal rollback. Its archived evidence and
   files remain on disk. The reversal markers permanently disable direct use
   of that old plan. The new grant has its own journal.
3. Use the completed-cycle `install_lifecycle.py plan-upgrade-complete`
   with the fresh config and state hashes and `--prior-stage-approval-sha256`
   from the retained 56da installer-input readback. This verifies the old
   terminal journal and the original helper inodes under the deploy lock.
   Run `upgrade --plan --plan-sha256` with the resulting sealed plan.
   Verify the completion receipt, protected pair, package file
   identities and `status --require-complete`. In that installed package,
   run `successor_installer.py ACTION COMMIT --installed --amo` with
   `prepare`, `apply` and `status`. Verify the return to normal completed
   lifecycle status and the sealed 7 GiB authority. Use the existing
   intent to reconcile an interrupted exchange. An immediate rollback
   requires the exact protected state, the original helper inode positions
   and actual scratch occupancy at or below 6 GiB. Later staging can exceed
   that ceiling, and exchanging other guarded helpers changes their recorded
   inodes or change times. After either change, the original capacity
   rollback may refuse even if the old staged files remain intact.
4. Bind the new staging grant to the actual build and the verified
   post-migration config, state and package. Deliver just the verified
   installer, grant and frame to the private receiver directory. Use the
   guarded two-helper installer, then the fresh inventory, preflight and
   sealed plan described above. Verify both archive receipts and source
   provenance and recheck the original stage and protected roots. Keep 250k
   closed through canonical replay and the independent reader checks.

### AMO catch-up scratch migration

The catch-up release uses a 33 GiB Node build ceiling and a 7.5 GiB UI
scratch ceiling. Its reviewed scope pins the completed 7 GiB bridge, the
current and rollback pair, and the prior capacity receipts. The 4 GiB build
reservation, 100 GiB Node physical floor and all five UI capacity checks
remain in force.

1. Follow the seven GiB procedure above, retaining both private stages
   (`56da86069b00-20261123T214728Z` and `31d335e99ad8-20261124T032904Z`).
   After the single isolated build, use its actual source allocation, both
   archive hashes and charges, inventory and the fresh protected-root census
   to check every phase through exchange and reversal. Verify both stages
   and the installed 31d grant. Resolve all capacity and immediate recovery
   conditions before reversing that grant. Reversal permanently disables
   direct use of its plan.
2. Under the original 31d configuration, use its original installer, frame
   and approval to roll back the grant. Verify the terminal receipts and
   both restored helper inodes. Run the guarded completed-cycle upgrade
   with the 31d approval digest and actual config/state hashes. Verify its
   completion and protected roots. Use the new installed package’s
   `successor_installer.py ACTION COMMIT --installed --amo-catchup` to
   prepare, apply and verify the capacity exchange. An immediate exchange
   back requires the original protected state and scratch occupancy at or
   below 7 GiB. Subsequent staging may exceed that limit.
3. Bind the new two-helper grant to this build and the sealed 7.5 GiB
   migration, then use the normal private inventory, preflight and two
   preserving archive transports. Verify both terminal receipts, source
   provenance, protected roots and both historical stages before entering
   canonical qualification. Continue with rollback-only rehearsal after
   the fresh qualification receipt.

### AMO recovery of the failed revision 341

The 341 controller install wrote its configuration and state before the
retirement-history verifier refused its final status seal. The original
failure receipt and the absence of that seal are part of its identity.
The 31d grant reversal is already terminal. Preserve its evidence and both
earlier private stages throughout this procedure.

1. Use a clean direct successor of `133a4afe`. Bind the commit, tree and
   allowlisted controller package SHA-256. Run
   `deploy/ui-retention/install_lifecycle.py plan-amo-341-recovery` with
   `--commit`, `--tree` and `--package-sha256` on the reviewed operator
   checkout. Keep the compact plan digest, projected status-seal digest,
   live/rollback identities and capacity forecast. Verify all 17 existing
   configurations and 16 transitions through the original retirement
   authority. Verify the projected revision 343 adds exactly one of each.
   Reconcile the full build and stage forecast with the existing archives,
   stages and physical floors before publication to Git or an isolated build.
2. After exact CI and one admitted build, use the same installer and pins
   with `apply-amo-341-recovery` and the reviewed `--plan-sha256`.
   It rechecks the original configuration and state under the deployment
   lock, preserves both original inodes, installs the bound package and
   verifies the native completed-cycle status before accepting the exchange.
   Independently run `status-amo-341-recovery` with the same four pins
   to check both inode positions. Read the outer upgrade journal's
   `verified.json` against the planned native seal SHA-256 and run
   `deploy/ui-retention/lifecycle.py status --require-complete` to verify
   the protected pair, publication health and completion. Retain the receipts.
   If interrupted, inspect status first. An interruption before the exchange
   has a sealed preparation can leave a partial, non-authoritative journal
   with the original files still in place. Preserve it and stop for
   reconciliation. Use `reconcile-amo-341-recovery` only for the exact
   prepared exchange. A failed pre-acceptance check restores both original
   files and records the restoration to the failed 341 state. If independent
   readback fails after durable acceptance, preserve that evidence and stop.
3. Verify the separately guarded 7→7.5 GiB capacity exchange, then bind the
   helper grant, inventory, private preflight and two archive receipts to
   the new build. Recheck actual limits at each step. The Node build ceiling
   is 34 GiB with a 4 GiB run reservation and 100 GiB physical floor.
   The independent UI physical floor is 8 GiB plus 64 MiB. Run the
   fresh dual-engine mainnet qualification from block 977230, index 0,
   then immediately run the rollback-only rehearsal. Record both receipts
   before considering a production switch.

### Fresh AMO stage after the partial 5058 attempt

The original 5058 source receiver lost the deployment-lock race before it
consumed the archive. Keep its failed invocation, verified surfaces, source
archive and original grant evidence. The exact artifact-reuse verifier does
not admit the separate recovery commit. Do not mix that commit or a different
source receipt with the 5058 sealed plan.

1. Before an isolated build or irreversible grant reversal, verify the
   source-acceptance attestation and actual host inventory; old receipts do
   not establish fresh runtime identity. Forecast both stages with all
   current evidence retained. The finite ceilings for the historically corrected successor are 41 GiB on Node
   and 8 GiB on UI, accounting for all newly retained verified builds. The
   unchanged 4 GiB reservation stays within the fresh census. No retained
   attempt or evidence is removed; the 4 GiB run reservation and physical, inode, backup
   and transport reserves are unchanged. An unproven floor or restoration
   path stops the operation.
2. Keep the 5058 grant active until the prospective revision-345 bridge has
   been verified against the actual retained revision-343 state and all its
   predecessors. The completed-cycle bridge binds that exact recovery seal,
   the terminal reversal of the original 5058 grant, the verified partial
   stage, and the absence of source/publication outputs for that attempt.
   Reversal does not remove stage files but permanently closes that grant.
   Require native completed status and the sealed 7.5-to-8 GiB scratch
   migration before a new grant. Do not infer either from a local rehearsal.
3. Use the ordinary locked stage and publisher with the new exact build and
   the same sealed plan for both archives. Do not open the Node source
   archive before the source receiver owns the existing lock and validates
   the already verified surfaces receipt. Keep both native terminal receipts.
4. Full Marketplace qualification against a candidate requires a separately
   reviewed, private, read-only supervisor lease with independently bound
   candidate source, dependency and checkpoint receipts. The probe in
   `deploy/amo-expanded-liquidity-replay/marketplace-shadow.py` only consumes
   that authority; it cannot create a lease or substitute local fixtures or a
   compact request for the unchanged full check. Continue with fresh
   dual-engine mainnet qualification and rollback-only rehearsal before
   publication or expanded listing admission.

The combined standby watchdog binds WAL, free space and inode observations
to an exact run, boot and service invocation. Missing telemetry, exhausted
reserves or lease expiry journal a stop request for the bound invocation.
The watchdog cannot drop a slot. The host adapter must recheck invocation
when queueing the stop under the deployment lock and release that lock
before waiting for the separate post-stop hook. The hook requires a protected
creation receipt and independent sender/worker exit evidence before removing
the exact inactive run slot. Lost acknowledgements require reconciliation,
not automatic retry. Local tests are not a production adapter or launch.

The private Core gateway uses the same exact standby run ID. The compiled
socket/service pair gives the upstream credential only to the gateway; a
different credential authorizes the candidate's read-only requests. The
relay requires a network namespace separate from the host and a root-owned
socket for that run. This does not create a namespace or a qualification
lease. The protected host supervisor must prove that the candidate can see
neither the primary database socket nor the original Core endpoint or
credentials, then bind the effective service and policy into its evidence.

The managed hook lifecycle records durable creation intent, then the exact
inactive slot receipt, then a single copy attempt. It verifies the copied
cluster and WAL/tablespace destinations before handing off to recovery.
The lock is released during streaming so the independent watchdog can take
it and request a stop. The watchdog unit spec requires notification-based
readiness and systemd heartbeat expiry; the seed unit binds to it. The
disposable PostgreSQL fixture exercises copy, verification, read-only
recovery and exact slot cleanup, but does not attest production systemd
custody or boot reconciliation.

The managed host reader checks the protected plan hash, live boot and fixed
paths, then checks exact systemd invocation and kernel cgroup membership.
Its output grants no mutation or ownership authority. The Node user-manager
rehearsal can verify that heartbeat loss stops a bound disposable service and
runs its post-stop hook without touching production units.

The watchdog's host step holds the reviewed file lock, rechecks the exact
watchdog and backup invocation, and reads bounded SQL and filesystem
telemetry. An unsafe sample queues a stop for that unit without waiting
under the lock. The same lock must protect the one-use unit name in the
launcher. This step does not install a launcher, run the copy, or attest
boot reconciliation.

The production candidate standby runtime uses one protected, hash-pinned plan.
It records one-use launch intent, requires the enabled boot reconciling
service and starts the watchdog before queueing the copy unit. The root
runner drops privileges for PostgreSQL programs and uses a separate private
peer-authenticated recovery configuration, never the source configuration.
The full checker and its trusted operator probe remain separate from the
candidate operating-system identity. On reboot, only a durable, exact slot
creation receipt plus independently empty sender and service state permits
cleanup. Never replay a lost slot mutation acknowledgment. This source does
not install any unit, provision accounts, arm a real run or prove production
readiness. Test the exact installed package in a disposable end-to-end run
before using it on the live primary.

The standby package receipt enumerates the exact committed runtime and Core
gateway source closure with hashes. The inert installer accepts only that
scope on the Node, creates fresh protected paths and a persistent lock, and
does not enable reconciliation, provision users or start services. The lock
must survive a reboot. In the verified boot reconciling unit only, repin the
current primary Unix socket and re-prove the original PostgreSQL system ID,
data directory and timeline before any owned-slot cleanup.

Verify the exact committed controller file-map hash again after modifying its
installer or recovery providers. The confirmed-copy check hashes the bounded
PostgreSQL backup manifest before and after verification, so an equal-size
rewrite within one filesystem clock tick is never accepted on timestamps alone.
