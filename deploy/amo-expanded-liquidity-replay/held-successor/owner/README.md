# Candidate-bound owner review

Run the local review from a clean, committed reviewed descendant of eb1c7b45, using a separately verified stock source manifest and independently reviewed component inventory digests. The owner review emits digests for the 28 stage sources, the original Q5 and 742-frame inventory, and the candidate-bound phase and request validators. Supply a dry request only when its plan, receipt and invocation selectors are available.

```sh
python3 -I -B local_review.py verify-local "$evidence" "$manifest" "$selection" "$selection_sha256" \
  --dry-request "$request" --dry-request-sha256 "$request_sha256"
```

The historical selection is a JSON object with `format` equal to `pow-amo-held-owner-package-review-selection-v4`, `sourceBinding` (the seven observed stock fields), `releaseId`, `advance`, `baselineSha256` (the independently reviewed Node baseline) and `componentInventories` (the producer, custody and restoration inventory digests). The dry request uses the original canonical private v1 syntax, digest, disjoint WAL selectors beginning with ds105b, and distinct closing hot selector. A current dry request fits the shared 2,048-frame envelope; historical requests keep their original admitted bounds. A successful selection verifies identifiers and the engine scope. Both `physicalEvidenceVerified` and `nativeDependencyEquivalenceVerified` remain false. The phase-plan reviewer separately checks the selected owner message, newly observed invocation and boot, attempt, supervisor, absolute window, and 900-second restoration reserve.

## Historical native provider boundary

In the retained `review_hot.py`, `load_review` constructs `entry.Native(OLD_MANIFEST)`. Its `MixedNative.lineage` calls `load_measurements` with v3 `disk_plan.validate` for every plan. That validator requires the eb1c7b45 manifest and moving-tool runtime. Its `disk_source.original_module` admits just two original directories and exact Node executable, full script path and plan digest. `disk_source.stock_source` also reopens the original staged preflight and verified manifest. Passing a genuine successor request into the old provider cannot authenticate a successor native job.

The current native provider binding requires the exact protected successor replay and physical runtime inventories, script destinations, current source manifest, and disjoint original/candidate job receipts, including a current closing hot measurement. Dispatch each native receipt to the verifier for its actual producer. Reopen the new source and the retained source independently. The dependency digest includes absolute paths. The retained 736b2c75 and eb1c7b45 manifests have identical engine file entries and different dependency digests. A path change requires independently reopened normalized dependency content through stock `verifyContinuedQualificationSource`; byte-identical fixture digests do not establish native equivalence. Preserve the original 742-frame inventory and Q5 invocation.

`python3 -I -B test_compose.py "$evidence" -v` runs local fixtures. The native-plan comparison changes only the manifest on an otherwise valid synthetic plan at height 978105 and exercises the existing argv resolver. It observes both concrete refusal paths before a host or journal read.

The historical v4 selection still requires its original direct successor. A new v5 selection adds `sourceReview` with format `pow-amo-reviewed-source-delta-v1`, the exact original `ancestorCommit` and `ancestorTree`, and a `changes` map of each path to `oldSha256` and `newSha256` (a new file has null old digest). The independently pinned selection must cover the complete Git delta, within the AMO verifier and named documentation/test scope. The reviewer reopens the original ancestor tree, every old/new byte digest, the exact current commit/tree and complete stock verifier inventory. An unrelated or dirty checkout, missing delta, runtime path, altered ancestor or source mismatch refuses. Ancestry alone supplies no authority. This source review never authorizes staging, services, rehearsal, publication or protocol writes.


A v6 selection requires `pow-amo-reviewed-source-delta-v2` and an exact
`maintenancePackage`: the canonical 4,277-byte, 30-file cdae91b3 UI retention
manifest, SHA-256 `c037e7509f8829e87ac1bd5e479286aead109fb663ed5818783960575f082815`.
The reader pins that source commit/tree, reopens all thirty package blobs at
both the maintenance anchor and current AMO commit, and admits only the ten
named maintenance code/test paths in `checkout_review.py`. Those ten paths
must remain byte-identical to cdae91b3 and appear in the complete reviewed
original-to-current delta. Other paths still require the existing AMO scope.
The current checkout, original ancestor, every old/new byte and stock source
closure remain exact; v4 and v5 retain their original restrictions. The final
AMO source may descend from cdae91b3, but the maintenance manifest and installed
receipts keep their actual cdae91b3 identity. No new package, runtime exception,
staging or publication authority follows from this source admission.


The first private attempt under source `8d46d330` stopped before database
sessions or native-frame reads because the generic private-control reader
rejected the deployed RPC configuration's protected 0640 mode. The fixed-path
RPC reader accepts only `/etc/proofofwork-api/bitcoin-rpc.env`, owned by root:root
with mode 0600 or 0640. It uses one no-follow descriptor, a 1 MiB bound, repeated
byte reads and stable file/ancestor identities; it emits no configuration bytes
or content digest. Preparation, generation verification and timing use this
reader. Private receipts and caller-selected controls still require 0600.

## Current native hot comparator

This renderer prepares the real bounded PG16 seed and UPDATE/INSERT comparator for
one exact current AMO source closure. It preserves the original physical monitor,
exclusive claims, rollback checks, protected custody, clean private-postmaster
stop and independent PID1 terminal verification. Rendering or passing fixtures is
not a capacity measurement, writer qualification or publication permission.

`render.py:render` takes the retained evidence directory, the exact seven-field
current stock source binding, release ID, original current source-manifest bytes,
observed boot ID, and the concrete `native-provider` Python source adapter closure.
The adapter inventory SHA is an independent input. Its format is sorted lines of
`sha256`, two spaces, filename, LF. The function returns exact bytes for the
candidate's `private-current-hot-v1` directory, including `RUNTIME.sha256`; it does
not install files or contact any host. Every original producer/control input is
checked against a reviewed byte digest before transformations. Original engine,
SQL and dependency verifiers reopen their actual historical identities.

The preparation uses a distinct nonpublication type and POWAMONP wire, with `qualified:false`,
`publicationAuthority:false` and `calibrationOnly:true`. It cannot enter the stock or held writer.
The current plan binds one independently authenticated full private native preparation by
invocation, plan, result and qualification digests, and the complete current cold
lineage by request and verified selection digests. A single replay can support
many distinct disjoint cold physical jobs. No fabricated replay segmentation is
needed. The selected tip is finite through 979277. Source preparation must return
actual verified private rows, source binding and cold selection; historical logical
sizing counters cannot satisfy it. The source adapter reopens actual live source,
database and canonical ancestry before and after native wire reads. Its
`selected` field is the fixed qualified tip; `previous` retains actual observed
heads and must not be rewritten to pretend the selected tip is live.

After separately approved native installation and plan sealing, the exact entry
ABI is:

```text
python3 -I -B N/private-current-hot-v1/disk_entry.py plan INVENTORY_SHA PLAN_SHA
python3 -I -B N/private-current-hot-v1/disk_entry.py launch INVENTORY_SHA PLAN_SHA
python3 -I -B N/private-current-hot-v1/disk_entry.py verify PLAN_SHA INVENTORY_SHA
```

`N` is derived from the full source commit and release date, never caller-chosen.
The canonical request is protected at
`N/private-current-hot-requests-v1/PLAN_SHA.json`. `worker` is only the exact
systemd-owned execution path and is not an interactive launch mode. The inventory
covers all current kernel, adapter and control files. Old jobs retain their
original root, units, producers and verifiers.

The original physical resource contract remains: work budget 1680 seconds, clean
stop budget 60 seconds, systemd stop grace 60 seconds; each comparison phase is
at most 899 seconds. MemoryMax is 6 GiB with no swap, and observed MemAvailable
must remain at least 19 GiB. Original data-device, WAL-device, free-space, inode,
backup and no-release-hold fences remain unchanged. WAL allocation is sampled at
two-second intervals through postmaster stop. Native results require actual seed
and pair receipts, exact physical predecessors, durable custody, application
terminals and PID1 terminals. Neither current source authority nor the logical
128 GiB budget substitutes for the separate allocated-stage 48 GiB admission gate.

Run the source regression suite entirely in memory and stdout:

```text
python3 -I -B deploy/amo-expanded-liquidity-replay/held-successor/native-hot/test_render.py RETAINED_EVIDENCE_DIRECTORY
```

These tests use explicit SQL peer doubles, preserve original seed/pair behavior,
check current range and source binding, and compare original physical admission
and authority functions structurally. They create no native cluster, filesystem
fixture, receipt or physical capacity evidence. The final approval package must
include completed nonproduction preparation, measured physical allocation and
native job timings, and explicitly identify any held rehearsal as not yet run.
One conditional approval may authorize the first bounded rollback-only window
and a separate production window. Production still requires independently reopened
same-source successful rehearsal, no-commit and restoration evidence, with measured
phase budgets, physical capacity and health satisfying the approved gates.


## Current cold calibration source

`render.py` reads the exact existing VPS package at
`/var/lib/proofofwork/amo-standby/native-replay-e60f04e4-20261129/private-disk-e60-split-v2`,
authenticated by inventory `deea66848fec2278f7f45f5bc325c3449c7d093ad6afb1e6c370c0247549d981`.
It returns source bytes in memory. It does not install them or run a database,
calibration, hold, backup, writer, or publication.

The renderer takes `source`, `release_id`, `manifest_bytes`, `boot_id`, and
`provider_binding_bytes`. Those inputs must agree with the current committed
source manifest and the current private provider's exact staged entry. Generated
code has a separate current namespace and source inventory. Historical records
continue to use their original source, observer, and physical authority.

The provider supplies the distinct `work-amo-private-native-preparation-v2`
rows with `qualified:false`, `calibrationOnly:true`, and
`publicationAuthority:false`. The legacy field `qualificationSha256` is only
the content digest of that private preparation wire. These inputs cannot be
substituted for public qualification or release authorization.

One completed private preparation supports a deterministic layout of disjoint
jobs, each containing at most 16 rows. Each current plan binds its before/tip,
completed tip, ordinal, ordered prior plan digests, complete layout digest,
and exact preparation invocation/result/content pins. The original physical
reserve, mount, worker, stop, and PID1 checks remain in the generated producer.
The PostgreSQL 16 physical algorithms, SQL batching and custody guards are retained.
The reviewed canonical policy raises the inherited 64 MiB row bound to 128 MiB,
sets COPY hot input to `4*(128 MiB+32)` and controls to `8*(160 MiB+128)`, and
reduces the segment scope from 21 to 16 rows. The observed 81,879,306-byte header
is admitted; 128 MiB plus one byte is refused. These metadata tests do not use a
large payload or establish physical capacity. Actual cold calibration remains
subject to the original resource and custody checks.

The final original custody key can be read with:

```
python3 -I -B N/private-current-cold-v1/disk_entry.py \
  selection INVENTORY_SHA REQUEST_SHA SELECTION_SHA
```

This readback authenticates each prior job and the final job independently,
rejects gaps, overlaps, reused physical invocations, and changed source or
preparation bindings, and returns their actual evidence. It does not manufacture
a combined WAL receipt. Current metadata custody lives under
`/data/proofofwork-amo-private-custody/RELEASE`; no new backup is created.

Run `test_cold.py` only on the VPS against the existing retained source. It tests
source composition and refusal cases without opening a database or installing
a generated package. A held-child calibration mode requires the separate exact
owner/hold/lock witness contract; the private launcher continues to refuse an
active hold until that mode is explicitly implemented and reviewed.


## Current held calibration profile

`native-hot/held_render.py` renders a separate `private-current-held-hot-v1`
profile. Its genuine held qualification, owner capsule and composed cold selection
are independently reopened. The parent keeps the existing operations, supervisor
and backup kernel locks; the child independently verifies their ownership. The
new receipt is `pow-amo-held-suffix-hot-pair-v1`, with `measuredWhileHeld:true` and
exact qualification, hold and capsule digests. The private hot profile remains
unchanged and continues to refuse a release hold. No private receipt is relabeled.

The held hot work/clean-stop/PID1-stop ceilings remain 1680/60/60 seconds. Launch
delay reduces available work, never the two stop reserves. The seven-phase owner
reserves 2760 seconds for cold, hot and coordination, 4530 for the native writer,
and at least 900 for restoration, within the unchanged 10800-second total. The
other phases require independently authenticated timing evidence and explicit
margins; source tests do not establish those timings. A new private-v2 preparation must first verify the entire physical prefix and
capture the exact catalog, relation and tuple/chunk generation in that same
repeatable-read snapshot. The held qualifier reopens that source-bound generation
in independent opening and closing snapshots, fully hashes all current 128 hot
slots, and fully verifies every newly replayed tail frame. Historical private-v1
and public receipts retain their original full physical verification semantics.
The measured phase timing must include all of these checks; source tests alone
provide no production duration bound.

`native-hot/test_held.py RETAINED_EVIDENCE_DIRECTORY` runs the actual preserved
seed and paired SQL against memory-only peers and tests typed held custody,
parent-lock retention, resource ceilings, rollback and stale evidence refusal.
The separate production activation cycle must use a distinct one-use production
authorization and independent commit reconciliation. That authorization may be
issued under the same conditional user approval only after its rehearsal gates
pass; the original owner and held writer remain rollback-only.


## Prepared stage and production completion

The current production profile is rendered by `../activation/owner_render.py`
from exact original clock, lock, backup and runtime-effect sources. It includes
separate fixed native qualification, capacity, publication, reconciliation,
original-generation and inspection entries. The package inventory binds the
complete operational closure, actual Node bytes and exact staged source. A
renderer or source-verification command installs no service and grants no
publication authority.

The read-only runtime census found 18 candidate source files totaling 6,366,297
bytes. Preserving the live overlays yields 6,371,684 composed source bytes and an
8,516,047-byte canonical inline plan. Incumbent source remains owned by UID/GID
1000:1000 with mode 0640.
The runtime source contract therefore bounds each file at 4 MiB, each original
or candidate source set at 8 MiB, and the canonical inline plan at 12 MiB. The
owner, writer and reconciliation readers use the same plan bound. Exact approved
metadata and original bytes remain independently checked; this changes no native
128 GiB logical, 48 GiB allocated-stage or maintenance-phase allowance.

Runtime plan v2 additionally binds only `sourceDirectories.declarations`. An
existing parent retains its observed device, inode and reviewed metadata. If
absent, the owner prepares one root-owned 0755 directory privately, fsyncs its
inode journal, and moves it without replacement on the same filesystem only
under the actual held fence. Recovery retains only the exact attributable new
helper/directory under the original controller's retention rules and refuses
foreign contents or inode changes. A failure before the source-install intent
may restore only after independent no-commit proof and a complete original
live-byte, metadata and dependency check; unknown private scratch is preserved
without adoption or deletion. Historical v1 plans retain their original parent
requirements. The plan and tests are preparation evidence, not an
installation, successful rehearsal or approval to mutate the live runtime.

`../activation/prepared_stage.py` seals genuine pre-produced payload inodes to a
fresh production qualification. `rehearsal_stage_render.py` compiles the same
file/custody algorithm with a distinct strict rollback-only header and evidence
type. Both use qualification-scoped seal filenames; historical seal names remain
supported by the stock reader. `test_prepared_stage_filesystem.py` must run only
inside the approved isolated VPS test area. Its synthetic producer inputs test
real inode/seal behavior and refusal paths, not production capacity. The actual
813-frame fixture verified that both scopes coexist and that a rewritten
payload is refused. Disposable payloads were removed.

`../activation/rehearsal.py` independently reopens a protected completed-rehearsal
selection. It requires the original source inventory, exact rollback-only wire,
writer acknowledgement, original-pointer/no-commit proof, original/restored
service evidence, successful owner application and PID1 terminals, and actual
runtime transition journal records. Phase observations are derived from adjacent
original monotonic phase records. The current bundle separately verifies the
physical measurement chain and any later canonical continuation. No retained
attempt has yet established this successful completion gate; cold/hot job
completion cannot substitute for it.

The final plan must present completed measurements and preserve separate bounded
rehearsal and production windows. Production remains conditional on the actual
successful rehearsal and fresh source, capacity, backup and canonical checks.
The transaction reply is not trusted to classify commit outcome. Independent
reconciliation selects candidate resumption, proved original restoration, or
continued containment. Public write gates and release synchronization remain
separate completion requirements.


The concrete rollback admission package is rendered by
`../native-admission/render.py` and loaded through its exact private module map.
It retains the original qualification, writer, postwriter and runtime-effect
adapters, while connecting prepared custody, fresh physical calibration and a
fixed read-only capacity child. The runtime, observer and restore-plan bytes
share the same `render_runtime_controllers` helper, including preservation of
Core, electrs and PostgreSQL instances. No ambient Python import path supplies
an operational dependency.

`pow-amo-first-rehearsal-phase-plan-v1` permits only the first rehearsal's
`deadline-controlled-first-drain-v1` record. Its 240,000 ms abort deadline must
not be described as observed duration or a successful-drain upper bound.
`../native-admission/drain_control.py` reopens exact current controller hashes
and live unit properties. The original production plan still requires actual
successful same-source rehearsal measurements. Qualification, stage and size
observations come from the genuine source-bound timing producer and its
independent completed readback; generic JSON duration claims are insufficient.

The generated rollback entry and its inner owner both explicitly admit this
first-rehearsal plan. Production retains the strict default and refuses it.
The generated cycle consumes the actual owner metadata-stage result: exact
qualification digest, qualifier invocation and persisted stage-result digest.
Independent closure reopens that same digest before custody and capacity can
reach the writer. It does not invent the former subprocess request or terminal.
The retained-entry and actual `Bundle.stage`/closure regressions exercise these
boundaries through the compiled cycle; foreign pins, legacy control shapes and
changed result bytes refuse before writer dispatch and enter restoration.

Completed nonempty rehearsal tails add `coldCompletion` to the protected
completion selection, pinning `held-cold-completion.json`. The completion reader
checks its original owner, qualification and physical/PID1 lineage and exposes
the authenticated rows for continuation. Current size-phase reads instead use
a newly issued `held-size-capacity-INPUT_SHA.json` capsule. Its input descriptor
is hashed before the final capacity request adds the capsule path/digest; this
avoids a circular digest. The observer independently proves the fixed Node
parent, exact request bytes, current size phase, hold and original locks.


The prepared spool keeps its original seed invocation even after genuine private
replay and census continuation. Before calibration, the owner reopens the exact
current completed census and pins a scope-local census descriptor in the child
capsule's `sourceInventories.census-selection`. Both rehearsal and production
tails independently reopen that original capsule, descriptor and fixed census
executable, then use its official complete-chain inspection to match the original
seed/root with the current replay, checkpoint, source and producer terminal.
Inspection remains metadata evidence with `wholePreparedTreeVerified:false`;
it does not claim a new physical payload pass. A foreign or missing origin
refuses before opening the tail observer or writing a payload, and completed
tail readback repeats the independent origin check under its current owner fence.

For initial preparation, a genuine P0 checkpoint and sixteen-frame P1 continuation
can supply the timing comparison; P1 seeds the first full corrected-wire census.
A later P2/C2 continuation retains that seed/root, but every current private cold
segment must bind P2 and its completed tip. P1 cold measurements are never relabeled
as P2. The unchanged final cold package inventory is pinned before any census is
produced. After a cold/hot chain completes, changing the selected private replay
requires a new matching complete current cold/hot chain. The held target must
remain within sixteen frames and the actually measured tail work. Metadata
inspection, descriptor writes and repeated tail readback consume the original
calibration/child budgets; the owner's prelaunch inspection must fit the existing
60-second coordination allowance. Source tests establish no timing fit.


A v7 selection pairs only with `pow-amo-reviewed-source-delta-v3`. In addition
to the unchanged cdae package and ten maintenance paths, `fixtureCorrections`
must equal the fixed two-path old/new digest map in `checkout_review.py`.
These corrections teach the pending-status fixture the explicit historical
model selector and reopen the historical direct installer's sealed 1c5 package
from authentic Git blobs. They do not alter either production reader. Every
correction is authenticated at cdae and the final source, with the complete
review delta and verifier closure still required. The stage helper selects v3
only with explicit `--fixture-corrections` and the protected c037 manifest;
v1/v2 and outer v4/v5/v6 retain their prior scope. A recomputed broad review
cannot authorize a third fixture or different corrected bytes.

The planned ordinary `prepare-closed-input --private-staging` publication route
omits the historical direct-installer approval. It authenticates the actual
installed lifecycle dynamically and still requires fresh capacity, complete
status and timing admission. Passing these fixtures is not that admission.


A v8 selection pairs only with `pow-amo-reviewed-source-delta-v4`. Its protected
`bootGuardPackage` is the actual 30-file repair package from commit
`38dba096b6298535cbcb00c0afb3fdac39f5e894`, tree
`a15f6ac3d9f8b0475fe08f7cd3132a21d76b474a`, canonical manifest SHA-256
`b42ac388ef9e3ff7e28f043093e3e607f603fdb8f69c324269e656179a139529`.
The reader authenticates its exact 80d parent, all eleven repair-commit changes,
the five changed package modules, three new tests and CI wrapper. All thirty
package blobs must remain identical in the final AMO descendant. The original
cdae package, other monthly exceptions and both historical fixture corrections
retain their exact pins; v1-v3 source reviews and older owner selections retain
their original restrictions. The complete original-to-current delta, current
clean checkout and full verifier inventory remain mandatory.

The stage helper selects this form only with the protected c037 maintenance
manifest, `--fixture-corrections`, and explicit `--boot-package-manifest` plus
`--boot-package-sha256`. A package cannot provide its own authority. Fixed
committed-history tests run in ordinary CI; `AMO_REQUIRE_CLEAN_CHECKOUT=1` adds
the separate current-candidate Git admission check after each final commit.
This source admission does not qualify an installed package or authorize a
production cutover.
