# ProofOfWork OP_RETURN Infrastructure

## AMO bounded-continuation preparation — 2026-12-03

The prepared successor uses one source-bound resource policy in
`deploy/amo-expanded-liquidity-replay/limits.json`. JavaScript and Python
consumers validate the same canonical bytes. Its full replay range starts at
977230 and admits at most 2,048 frames, through 979277. Incumbent logical
native bytes must be strictly below 128 GiB; proposed logical bytes may equal
128 GiB. The separately measured allocated staging ceiling remains 48 GiB.
Raw bytes, aggregate qualification receipt sizes, piece sizes, free-space floors and
native frame limits retain their existing independent bounds. A running job
cannot raise this finite candidate window.

The owner approved the December 3 successor after the 07:51:37 UTC read-only
census found 1,362 complete frames through 978591 and 71,799,310,038 incumbent
native bytes. This exceeded the December 2 count limit by eighteen frames.
The new window leaves 686 count slots and 65,639,643,434 logical bytes at that
observation. The byte allowance covers only 489 worst-case 128 MiB frames;
it does not guarantee all count slots fit. A fresh checkpoint, physical fit and
full-origin runtime completion remain unproved until actual native execution.
The 48 GiB allocated-stage ceiling, physical free-space floors, CPU and memory
limits, and sixteen-frame continuation limit do not increase. The original
thirty-two-block bootstrap and sixteen-block freshness fences remain exact.
The replay deadline was six hours under that approval. The December 4
full-origin run reached that deadline after 292 of about 1,500 blocks. The
deadline is now twelve hours, and raw blocks are decoded from exact
per-transaction views because the library block decoder copied the unread
remainder once per transaction. A measured four-block run through the
unchanged checks took 74 seconds with identical native byte counters. The first complete census starts from genuine P1; later
preparation and census generations must advance together.

The December 2 envelope of 1,344 frames through 978573 and 72 GiB remains
historical evidence, as does the December 1 envelope of 1,152 frames through
978381 and 56 GiB. The December 2 census measured 1,202 frames through 978431
and 62,524,030,941 native bytes. Original receipts and failed attempts retain
their exact resource limits and outcomes; they are not relabeled.

The actual 2,048-frame original-pointer fixture occupies 417,640 bytes; the
conservative three-block restoration extension plus anchor occupies 418,249.
The writer, supervisor and independent reader use one finite 448 KiB control
bound (458,752 bytes). The prior 1,344-frame fixture measured 274,728 bytes
under its 288 KiB allowance. Exact pointer evidence is preserved. The complete
2,048-frame production physical-generation header fixture measured 1,706,295
bytes, so the shared private, held and production codec and inspection readers
use a 2 MiB header bound, leaving 390,857 bytes. The prior 1,344-frame fixture
measured 1,121,271 bytes under its 1,152 KiB allowance. Overall 128 MiB encoded
and 192 MiB logical qualifications, separate 1 MiB census results and 128 MiB
aggregate census ancestry remain unchanged. Historical smaller forms remain readable.

The historical-range SQL has a finite 2,305-row limit: 2,048 replay frames plus
the unchanged 256 observed-advance bound and one anchor. The completed census
admits at most 2,064 exact payload directories, covering one namespace per frame
plus the unchanged sixteen-frame held-tail interface; foreign or nested paths
still refuse. Its metadata reserve is `2 * 2048 * 8192 + 4 MiB = 36 MiB`, charged
inside the unchanged 48 GiB allocation guard. This larger reserve reduces room
for payloads. Prepared-stage reuse separately charges its actual existing tree
plus `2048 * 8192 + 4 MiB`, because existing seals are already included. None of
these metadata bounds grants additional physical allocation or phase time.
The earlier isolated helper-source transfer ceiling was 2,150,000 bytes. The
owner approved the measured maintenance plan with a 3,100,000-byte allowance,
then explicitly approved a 3,200,000-byte ceiling for the required historical
fixture repairs and bounded verification and proof-handoff helpers. On December 3,
the owner approved the exact boot-completion maintenance amendment with a
3,400,000-byte ceiling, including its finite control reserve. The exact retained
union must pass before each synchronization. All other resource bounds
remain unchanged. This maintenance approval remains separate from the final
production AMO hold, cutover and gate activation approval.

Historical prefix receipts retain the complete physical recheck on a refreshed
snapshot. A newly produced private v2 preparation can instead bind its actual
full physical pass to the exact database/postmaster identity, protected catalog,
relation identity, archive/chunk membership and tuple versions. A fresh complete
generation census must match before reuse, and the current 128 hot frames are
still hashed. Changed tuples, catalog/trigger state, relation identity, source,
ancestry or incomplete coverage refuse reuse. Old receipts cannot acquire this
proof by adding fields. The new suffix closes groups of at most sixteen frames
with full physical, relational, canonical-branch and dual-engine checks.
Counters accumulate across all groups; a new window never resets a logical-byte
or decoded-read budget. Historical v3 receipts retain their original bytes,
engine commitments and source evidence. The decoded-read ceiling charges repeated
decodes; it is distinct from physical I/O, which still needs measured runtime
budgets.

The publisher, detached custody, held writer and restoration generators use
the same current policy. Historical named artifacts and their hashes remain
historical inputs. New source selections bind the exact reviewed change set,
original ancestor tree, current source commit/tree and full verifier inventory;
ancestry by itself grants no authority. Dirty or uncommitted source remains
ineligible for native release admission. Qualification, native rehearsal,
publication and gate activation remain separate transitions.

The explicit v6 owner selection pairs only with source-review v2. It admits
exactly the ten reviewed UI maintenance code/test paths named in
`held-successor/owner/checkout_review.py`, while preserving the v4/v5 historical
scope. Its canonical 4,277-byte maintenance manifest remains bound to commit
`cdae91b3fbdf4c32966fa4c5049fac549418166b`, tree
`103e49fd7566efdeeade7179f3a313c28d738a23`, and package SHA-256
`c037e7509f8829e87ac1bd5e479286aead109fb663ed5818783960575f082815`.
All thirty package files and ten exception files must match those actual Git
objects at the current AMO descendant. The complete original-to-current delta,
every old/new digest, clean checkout and full native verifier manifest still
must agree. Other UI/runtime paths remain inadmissible. The stage helper selects
this version only through the paired protected manifest path and exact hash;
it never falls back automatically. This admission does not relabel the frozen
maintenance package or its native receipts, install it, or authorize retirement.
The focused CI regression exercises real committed Git objects as well as
changed-package, extra-path, dirty-checkout and historical-version refusals.

A v7 selection explicitly adds source-review v3 for exactly two corrected test
files, pinned by their old cdae and reviewed final hashes. The pending-status
fixture accepts the real controller's explicit historical model argument. The
historical direct-installer fixture reopens its sealed 1c5 package from Git,
keeping the old 347 package hash unchanged. The cdae thirty-file maintenance
package, ten exception files and all prior review schemas remain immutable.
The stage helper requires `--fixture-corrections` together with the protected
maintenance manifest; neither reader infers this authority from ancestry.
The ordinary V6 `prepare-closed-input --private-staging` route omits
`--amo-direct-approval-sha256` and authenticates the installed lifecycle dynamically;
it does not invoke the historical direct installer. Fresh ordinary capacity,
complete-status and timing admission are still required before publication.
The corrected tests do not establish native replay or release readiness.

`capacity-probe.mjs --read-only` is a bounded on-Node header and filesystem
census. It uses existing PostgreSQL administration authority with an explicit
read-only transaction and zero temporary-file allowance, without changing
roles, grants or database defaults. It brackets the census with matching Core
and index observations. Header bytes are not reconstructed native-byte proof:
its output expressly leaves proposed bytes and physical capacity unverified
and never grants publication authority. Test output, measurements and the
measured cutover plan remain on the VPS.

`sizing.mjs` uses a separate, fixed historical measurement entry in the
stock replay engine. It authenticates the retained prefix, reconstructs its
physical and relational evidence, then measures the remaining frames in
bounded groups. Each boundary reports the selected replay stop separately
from the observed Core and index heads and verifies canonical ancestry. Its
result contains aggregate byte counts and read-work only: `qualified:false`,
`publicationAuthority:false` and `physicalCapacityVerified:false`. It cannot
be consumed as a native publication receipt, even with caller-added flags.

`sizing-session.mjs` opens two independent PostgreSQL administrator sessions
through the existing local OS peer identity. The Node owner retains protected
source access; only the database client runs as `postgres`. The transport
accepts a fixed read-query catalog and read-only transaction controls, verifies
identity and resource settings on every response, and preserves typed database
values. It fixes zero temporary-file allowance, 64 MiB work memory, no parallel
workers, a 40-second statement limit and a finite owner lifetime. Heartbeats
keep the bounded read-only sessions observable; closure verifies both owned
processes and exact database backends have exited. No role, grant, persistent
setting or production service changes are part of this measurement.

Private physical calibration has a third hardwired entry, distinct from both
public sizing and publication qualification. `native-preparation.mjs` reads the
bounded `POWAMONP` wire and requires `qualified:false`,
`publicationAuthority:false` and `calibrationOnly:true`. It names the fixed
`selected` checkpoint and complete `nativeRows`; it has no public qualification
`tip` or `blocks` fields. Both public and held writer readers reject this type,
including attempts to change its format or authority flags. The private native
provider authenticates the actual source manifest, original prefix, application
and PID1 completion, and protected receipt bytes before exposing a bounded
slice to the cold or hot calibration consumers. Historical producers retain
their original identities. A calibration receipt cannot open writes or replace
the fresh held qualification, native rehearsal and restoration evidence.

The sizing health observer distinguishes exact-tip summary readiness from
service availability. The existing production worker contract permits a roughly
four-minute relational cycle and its thirty-second interval within a maximum
ten-minute freshness window. Only an explicitly clean canonical transition may
wait within that configured freshness ceiling; worker errors, containment,
canonical faults, service identity changes and resource-floor failures refuse
immediately. This observation budget does not extend the replay, native job,
maintenance or publication deadlines.

The live worker also has a typed `canonical-tip-deferred` state when Core
advances during a canonical pass. Its nonempty diagnostic is not sufficient
evidence of either a real fault or a safe retry. The preparation observer takes
one fixed uncached `/health` sample after a cached deferred observation or a
clean one-block idle gap, then, only if either state persists, reads a fixed
read-only projection of
`proof_indexer.meta`'s `worker:lastRun`. It requires the typed retained-prior-tip
record, exact before/index and after/Core hashes, a single-block advance,
matching worker diagnostics and last-success time, a bounded scheduled retry,
and the existing canonical, pending, freshness and zero-failure guards.
For the brief successful-idle polling gap, the source-bound durable readiness
reader must instead verify the actual prior checkpoint, matching current and
durable replay commitments, pending readiness and exact summary/index identity.
An idle label alone cannot establish this proof. Both cases can only wait for
readiness; neither grants it at the new tip.
Missing, stale or mismatched evidence refuses preparation. The uncached sample
and metadata query consume the existing health deadline; they do not restart
it. An HTTP 503 response is only input to the strict readiness classifier, never
successful readiness. Bounded refusal diagnostics retain the failure class and
last scalar observation without copying private configuration or raw payloads.

A running worker may also have a summary exactly two blocks behind an already
aligned canonical Core/index checkpoint. The preparation observer takes one
uncached health sample and, if that exact state persists, independently checks
the summary's Core hash between matching opening and closing best-tip hashes.
The summary must be eligible and all availability, pending, freshness,
zero-failure, containment and canonical guards must pass. This permits waiting
only; exact readiness is still required before proceeding, within the same
600-second deadline. A missing, stale, foreign or mismatched witness refuses.
The source-a3789 full attempt received a health refusal at 351.230 seconds
and completed its supervisor stop at 351.811 seconds,
with 240 physical prefix frames and 11,953,206,096 bytes checked. Its retained
diagnostic omitted summary height/hash, so this two-block case is not proven
to have caused that particular stop. Its terminal is retained at
`/data/amo-implementation-tests-20261201-xm9w4mzq/private-v2-plan-a3789ba8c4f7-20261201T161928Z/prepare-supervisor-20261201T162820Z.json`,
digest `1cf8f8c284200df13d04183f252ba19cccf96b3a270649e78f5b90ca6ce4d333`.
Independent recovery found no remaining native process, cgroup, owned database
session or maintenance hold, with production ready and service identities
unchanged. No completed P0, physical-capacity or cutover-timing claim follows
from that failed prefix pass or the separate successful two-frame diagnostic.

The December 2 source-b629f032 P0 stopped before replay frames at the exact
historical-prefix database-incarnation check. The retained prefix recorded
`postmasterStartedUs=1795674891657945.000000`; the current database recorded
`1796192895363705.000000`. Database name, system identifier, port and socket
matched. Unattended security updates explicitly restarted PostgreSQL at
06:28 UTC; the worker followed its existing service dependency. The original
refusal and independent closure remain at
`/data/amo-implementation-tests-20261201-xm9w4mzq/private-v2-plan-b629f0327ea9-20261202T072554Z/p0-refusal-identity-and-closure.json`,
SHA-256 `dd532aae15c6c4a144366f07771d14bbeff175f37e7c43c0eed059d99edc7276`.
No completed preparation or capacity claim follows from that attempt.

The explicit `pow-amo-current-full-origin-plan-v1` preparation request uses the
existing full replay from the declaration without a retained replay prefix.
Its private result requires `prefix: null` and every replay counter in `suffix`.
The historical request remains bound to its original qualification SHA and
has no automatic fresh-start fallback. Both live database peers, snapshot
boundaries, physical generations and P1 continuation retain exact current
postmaster identity checks. A separately protected request is selected by the
existing supervisor `--plan-sha256` argument; retained historical source checks
are provenance evidence, not reused replay work. Full-origin runtime and the
subsequent genuine continuation must still be measured within the
twelve-hour preparation bound and the unchanged resource and freshness bounds
before admission.

Prepared payloads are generated on the VPS during the authenticated corrected
native-wire pass. The ordered chunk census records actual present-chunk versions
and missing chunks; it also binds deterministic gzip payload bytes and their
protected inode, allocation and time identities. A held tail must come from its
actual physical producer. Staging then writes bounded seal/manifest metadata
against the fresh held qualification, with an independent closing readback.
New seals include the qualification digest in their filename so a later
production qualification can coexist with retained rehearsal evidence around
the same unchanged payloads. Historical fixed seal names remain readable. The
writer independently hashes every compressed frame before native insertion.

A genuine private continuation reopens the preceding producer's source, bytes,
application and PID1 terminal before appending at most sixteen new frames. The
continued chunk census preserves original piece and payload inodes, producer
identities and per-span namespaces; it reads only the actual new corrected
wires. Reusing a completed rehearsal tail also requires its original cold-job
capsule, physical receipt and successful terminal. A new size-phase observer
has a separate current capsule and verifies its actual capacity-process parent;
an expired calibration capsule never grants current read authority.

The first rehearsal uses measured read-only qualification, metadata staging and
capacity probes. The metadata probe writes only distinct measurement records,
then independently reopens those records and the original payload identities.
It creates no held or production seals. The first drain is explicitly different:
its existing four-minute limit is an abort deadline, not measured completion or
a guarantee that all services stop. A distinct first-rehearsal plan type records
that fact and binds fresh unit-control observations to the actual controller
sources. The production parser rejects this plan type. A successful rehearsal
must supply its actual drain and subsequent phase durations before production.
The original drain/recovery algorithms are exercised at all four interrupted
service-stop boundaries, including a lost stop reply; untouched or foreign
service instances and changed original database pointers prevent restoration.

Production activation has a distinct owner, wire, permit and reconciliation
path. Preparation, rollback evidence and calibration cannot be promoted into
publication authority. The production owner requires independently reopened
successful same-source rehearsal evidence, including writer acknowledgement,
original database reconciliation, restored readiness, and actual application
and PID1 terminal records. Its phase plan binds measured durations plus explicit
margins. Calibration reserves 46 minutes; the transaction phase retains its
75.5-minute envelope and the restoration reserve is at least 15 minutes within
the three-hour total. Native children verify actual resource properties and
reserve control/termination time inside their assigned phase. An interrupted
writer reply always requires independent reconciliation. Candidate runtime
resumption follows a proved commit; original runtime restoration requires proved
no-commit and original pointers. New List admission remains closed through this
sequence and the subsequent complete release synchronization checks.

The December 1 historical sizing attempt 5 did not complete. It verified
49,631,921,292 prefix bytes in 1,140.102 seconds, then exited after 45 minutes
9.821 seconds; a secondary EPIPE masked the initial cancellation. Its measured
memory peak was 2,923,089,920 bytes, with no observed OOM. Both owned peer
processes and database sessions were independently verified closed. The retained
VPS receipt is `historical-sizing-attempt-5-failed.json` under
`/data/amo-implementation-tests-20261201-xm9w4mzq`, digest
`e29e71cac7f10a12f70efef1a266cd1c765fd0bf081c95c4f3d4b25fa1864187`.
The transport now preserves the first cancellation and handles late EPIPE;
isolated PostgreSQL fixtures cover this correction. These partial timings do
not supply a completed logical sizing result, physical capacity admission or a
production cutover duration. No successful complete held rehearsal has yet
been established from retained evidence. Final approval must cover a bounded
rehearsal gate before a separate production window; preparation alone leaves
that gate unsatisfied.

The source-0706 private P0 attempt selected block 978320 and was stopped by
its health supervisor after 872.049 seconds. Its last physical progress covered
720 prefix frames and 35,919,912,414 bytes; peak native memory was
1,589,837,824 bytes. At the same time, the production journal recorded a
zero-failure `canonical-tip-deferred` transition from 978339 to 978340. The
failed health child's diagnostics were not retained, so that journal does not
prove its exact thrown assertion. Independent closure confirmed both owned
backends and cgroups gone and healthy exact-tip readback. These partial results
remain failed historical evidence, not a completed preparation or capacity
measurement. The retained supervisor receipt under
`/data/amo-implementation-tests-20261201-xm9w4mzq/private-v2-plan-0706b2a9d105-20261201T134244Z/prepare-supervisor-20261201T140514Z.json`
has digest `a3bd54f5fde88a1e9c266cb24831809a70daa9e204fdebf94fe40a1228473c96`;
the separate closure receipt has digest
`dc2705c885586825a5321fde5ee5a1456499170bc16fc3c32896033cae6793a5`.

The source-dd9711 private P0 attempt selected block 978329. Its physical
prefix check completed through 978204: 976 frames, 49,631,921,292 bytes in
1,165.003 seconds. A TypeError followed 345.209 seconds after that progress
record, before any suffix-window boundary. The native process exited 78;
the supervisor recorded 1,518.292 seconds and peak memory of 1,546,407,936
bytes, without a health refusal. Physical prefix completion precedes cached
semantic reconstruction and suffix replay; it does not identify which of those
operations failed. The retained diagnostic excluded separately pinned engine
roots and nested transport causes, so the original error location and precise
cause remain unproven. No preparation receipt was created.
The supervisor receipt under
`/data/amo-implementation-tests-20261201-xm9w4mzq/private-v2-plan-dd9711d9cbe9-20261201T150827Z/prepare-supervisor-20261201T151237Z.json`
has digest `5bd8173fd1cbc9b124d59f68850f08c327adf855b15eac0774ffc75704c38519`.
The independent `typeerror-closure-20261201T154107Z.json` in that directory,
digest `6ff20507f50f361b96b8d61028df1699e6e05b0ada7f6b6a2061ece43e97bc32`,
proved both recorded PostgreSQL peers gone, both cgroups empty, health-child
closure, unchanged production identities and ready health in 178 milliseconds.
These failed-run measurements cannot authorize reuse, physical admission or
cutover. Production remains unchanged and the expanded-liquidity gate closed.
The diagnostic successor records a fixed operation and height without changing
the original thrown error. Physical verification and semantic replay use
separate progress counters. Immutable-engine locations must name an actually
loaded file in the independently pinned source manifest; bounded transport
cause classes/codes are retained without raw messages, SQL or configuration.
These observations do not alter receipt bytes, source admission, authority or
replay limits, and do not establish a repair of the original TypeError.

This source preparation changes no declaration, face, fee, registry, wallet
signature, pending/confirmed rule, accounting rule, homepage entry, shared
navigation, Growth assumption or renderer. The existing expanded-liquidity
impact record continues to require all affected standalone and Computer
readers, Search, Log and Growth to agree before writes open. An isolated test
pass does not establish a successful production-scale rollback rehearsal,
restored service health, released source provenance or release synchronization.



## 2,500,000-proof AMO tier: built, not installed — 2026-12-30

The owner asked for a third WORK AMO size and approved building it on a local
branch. A 2,500,000-proof List pays 546 sats to the WORK registry, 54,600 to
`15uuUe7ZUgHKxEKp2KSXTkSGJr6yoGNvhs` and 5,460 to
`1GrrXUmBftWhGCF7XfVUQENY8Js6vUiueR`, and locks the 546-sat ticket. Its Seal
pays 546 sats to the registry. The
[standing rules](#second-added-face-2500000-proofs) hold the design, the order
of the release and the rollback limits.

Nothing in this record is live. No runtime, setting, database check,
declaration, page or switch has changed on the node or the UI host, and nothing
is signed. Each of those steps needs its own owner approval.

What the branch proves without the node:

- **Blocks sealed before the tier replay to the same bytes.** The previous
  engine and this one gave identical results on 3,300 random blocks with the
  tier closed, including refused Lists at the new face, unknown faces and 1,798
  Mail records that share a List's transaction. Three fixed cases are pinned to
  the previous engine's commitments in `scripts/check-work-amo-v5.mjs`.
- **The fee rule holds for every payment shape tried.** On 2,100 random blocks
  with the tier open, the engine agreed with a second statement of the rule
  written without its code: 3,376 Lists accepted, 7,329 refused, and every
  block's marketplace fee total exact.
- **Confirmed rows of the live sizes are unchanged.** From their blocks, the
  previous indexer and this one wrote the same rows, in every table, for the
  same List, Seal, Buy and Delist of a 25,000- and a 250,000-proof listing on
  PostgreSQL 16. With the tier open only the sealed block evidence differs. The
  amounts of waiting 250,000-proof List and Seal rows change on purpose, as the
  standing rules say.
- **The database step is safe to repeat.** On PostgreSQL 16 a database with the
  one-face check, one with the two-face check, a fresh one and a second
  application all end with the same three-face text. The previous runtime
  refuses that text, so the check is widened only after the API, the worker and
  the summary builder run the new code.
- **The page, the API and the engine agree on real transactions.** For each of
  the three sizes, the List, Seal, Buy and Delist the page builds were signed
  with a test key, passed the API's broadcast check and replayed as valid. Ten
  changed fee pairs, such as one amount short by a single sat, one missing or
  the two exchanged, were refused by both.
- **One listing runs through the real programs.**
  `scripts/check-work-amo-tier-lifecycle.test.mjs` starts the real API and
  indexer on a private PostgreSQL 16 and takes Lists of all three sizes from
  their blocks to the Log, the book and the value totals. The 2,500,000 List is
  stored once at 60,606 sats, its terms and fees stay the same through Seal, Buy
  and Delist, and the 25,000 and 250,000 rows are byte for byte what they are
  without it. With the two-size database check still in place, the first
  2,500,000 row stops the indexer at its block and leaves nothing behind: that is
  why the check is widened before the tier opens.

The owner proved control of `15uuUe7ZUgHKxEKp2KSXTkSGJr6yoGNvhs` with a signed
message on 2026-12-30. Two separate verifiers accepted it, and the same key owns
the script a 2,500,000 List pays. The address had no on-chain history on
2026-12-29, and a confirmed declaration fixes it for good.

The liquidity site belongs to the same UI release. It was built from this source
as its own site and opened in desktop Chrome on a local computer, with nothing
published. It showed all three buy-back addresses with their fills, and the next
listing of both older books, in a window 1,366 pixels wide and in one 390 pixels
wide. The older books and the addresses used the live API's answers; the third
book was an empty stand-in. No phone was used.

The same UI release also carries smaller fixes. Every form that pays an address
or writes one into a record turns one typed in capital letters into small
letters; the rule is in [the README](README.md#shared-product-interface). An ID
is bought only for the wallet that pays. A bond with WORK attached can be created
on its own page. A letter and its draft keep a typed WORK amount until it goes
out or the sender sets it to 0. A sale price is a whole number of at least 1
proof. A miner fee field reads a decimal comma as a point, and a fee nobody can
use is refused before anything is signed. A listing with an end closes to buyers
a day before it. The Liquidity page skips a closed listing, and one reserved for
another buyer. None of them changes how the API or the indexer read a record.

Not proven by any test here, to be checked before or during the release:

- whether each supported wallet extension signs a List with both liquidity
  payments and shows their addresses. The tests signed with a test key;
- the node itself. The tools ran against a pretend machine and a PostgreSQL 16
  copy of the tables, never against systemd, the live composed runtime or the
  production database. How long the API needs for its first answer there, how
  long the check change holds the table and when the first summary is published
  afterwards are therefore unknown;
- whether someone has already confirmed a 2,500,000-proof List. It stays refused
  either way;
- a reorganization that removes the declaration's own block after its pins are
  set. The runbook waits for six confirmations before it derives them;
- the site in the hands of a person with a funded wallet. The first real List is
  watched until its block is indexed.

## 250,000-proof AMO UI tooling successor — 2026-11-27

Completed-cycle tooling verification authenticates the exact sealed revision 345
and its reviewed 343 parent in both the retirement package and completed-cycle
walks. The bridge permits only the two scoped verifier changes within the
controller package, and does not admit an unsealed, altered or unrelated
predecessor. A source commit change requires the same-commit release build
and real native qualification; no older receipt is re-labeled. Native private
staging also verifies the new package file map and the sealed successor of the
exact original capacity-bearing completion, with the existing 8 GiB allowance
unchanged. Retain the failed
tooling transition and the verified incumbent and rollback releases.

The earlier Node build-pool ceiling was 43 GiB. Its earlier measured
41,265,344,512 bytes plus the full, unchanged 4 GiB per-run reservation leave
610,586,624 bytes of aggregate headroom. The physical 100 GiB data reserve
remains unchanged. This authorizes no cleanup or change to production
service, rollback, UI scratch, or protocol and fee behavior.
The bounded-receipt successor remeasured 42,587,566,080 allocated bytes
(using the builder's native allocated-block census, not apparent file size).
The 43 GiB pool refused the full 4 GiB reservation. Increase only the
Node retained-pool ceiling to 45 GiB, with 1,435,848,704 bytes of reviewed
headroom at that census. Preserve all old assets and keep the 4 GiB per-run
cap and 100 GiB physical reserve unchanged.

## 250,000-proof AMO optimized replay build admission — 2026-11-28

The 45 GiB retained-pool limit refused the optimized replay successor before
creating a workspace: 45,255,286,784 allocated bytes plus the unchanged
4,294,967,296-byte run reservation. The Node data volume had 234,024,538,112
free bytes. A finite 47 GiB retained admission limit leaves 915,611,648 bytes
of aggregate headroom at that census. Keep the 4 GiB per-run admission and
100 GiB physical data reserve unchanged. Preserve failed-unit evidence, all
earlier assets and production rollback; no movement, deletion, filesystem
quota, live runtime or deployment gate changes are authorized by this adjustment.

## 250,000-proof AMO detached successor build retention — 2026-11-29

The Node allocated-block census was 47,900,835,840 bytes, with 226,083,954,688
bytes physically available. A fresh build requires the unchanged 4 GiB
reservation, making the exact total 52,195,803,136 bytes, 656,195,584 bytes
over the 48 GiB retained pool. The owner authorized increasing only this
candidate's retained-build ceiling to 49 GiB in
`Sentinel_5052e7cefa588191b1d8aa0fa6dd7161`, leaving 417,546,240 bytes at
that census. The builder still verifies current allocated bytes and preserves
the 100 GiB physical reserve. This does not authorize moving or deleting
retained outputs, changing filesystem or runtime limits, or deploying.

## 250,000-proof AMO forward-activation build retention — 2026-12-04

The Node allocated-block census was 49,439,309,824 bytes across 58 retained
build folders, with 220,836,048,896 bytes physically available. A fresh build
requires the unchanged 4 GiB reservation, making the exact total
53,734,277,120 bytes, 1,120,927,744 bytes over the 49 GiB retained pool. The
owner authorized increasing the retained-build ceiling to 52 GiB on
2026-12-04, leaving 2,100,297,728 bytes at that census. The builder still
verifies current allocated bytes and preserves the 100 GiB physical reserve.
This does not authorize moving or deleting retained outputs, changing
filesystem or runtime limits, or deploying.

## 250,000-proof AMO declaration read repair — 2026-12-05

Declaration `7437212cec947b0fc8d611f4ac79cb95be65179a6463c73ad15c9c6686daa47b`
confirmed in block 978854 at transaction index 1066, and its pins were set on
the API unit with writes disabled. The API still reported the declaration as
unavailable: the verifier in `server/work-amo-expanded-liquidity.mjs` required
the hydrated transaction to state its block height, which Bitcoin Core's
`getrawtransaction` does not. The verifier now accepts a missing height because
the canonical block hash, height and transaction position are checked
independently, and it still refuses a stated height that differs.
`deploy/amo-forward-activation/helper-update-node.py` installs that single
overlay-free file with hash fences, a drained restart and automatic restore.
The first eligible block for this declaration is 978890; a read that is not
repaired before it leaves that block sealed without the declaration, and a new
declaration is then required.

## First larger Lists halted the indexer — 2026-12-05

Block 978912 confirmed the first two 250,000-proof Lists. Each paid the
registry fee and the 5,460 liquidity fee correctly, and the engine accepted
both. The worker then stopped at 978911 with "Expanded WORK listing is missing
its verified liquidity fee output" and repeated that failure on every retry,
so health returned 503 and every summary stayed one block behind.

The engine records the verified fee output on the opening event.
`projectWorkAmoV5RawEvents` in `server/work-amo-v5-raw.mjs` built the listing
row that the confirmed verifier serves from canonical listing state alone, so
the row lacked `liquidityFeeSats` and `liquidityFeeVout`, and
`scripts/backfill-proof-indexer.mjs` refuses a valid larger List without them.
The tests covered the fee check and the replay path but never a larger List
through the projected row. The projection now copies the two fields from the
opening event onto the row, and later blocks and the seal carry them forward.
Canonical listing state, validation and accounting are unchanged, and no
25,000-proof row changes. `scripts/check-work-amo-v5.mjs` asserts the row for
an opened, carried and sealed larger List.

`deploy/amo-forward-activation/helper-update-node.py` accepts an optional
`path` naming `server/work-amo-v5-raw.mjs`, the second release-owned source
without a production overlay, and installs it with the same hash fences,
drained restart and automatic restore. Any other path is refused.

## A List and its Seal in one block stop the indexer — 2026-12-29 (installed 2026-12-30)

A WORK AMO List can confirm in the same block as its Seal, its Delist, or its
Seal and Buy, and the engine accepts all three. The indexer refused such a block
with "Canonical AMO raw candidate coverage diverged" and could not move past it.
The app waits for a List to confirm before it seals or delists, so this needs
transactions made outside the app. Tests found it. The node has never met
such a block: a read-only count on 2026-12-30 found 2,403 market Lists and 2,625
later Seals, sales and closes, each in a later block than its List.

The confirmed verifier returns each listing as it stands after the whole block,
so the List's row already named the later Seal, sale or Delist.
`workMarketV2EventIsActionBound` in `scripts/backfill-proof-indexer.mjs` refuses
a List row like that, because an aggregate lifecycle row looks the same. The
List was never stored, and the coverage check then found it missing.

`bindPreparedTransactionsToWorkAmoV5Replay` now stores the List as it stood at
its own position. It removes the later action's fields only when the same sealed
block holds that exact valid record for the listing: block, position, txid, kind
and listing must all agree. The later action keeps its own record, event and
listing update. The refusal rule is unchanged, so a List row that names any
other later action is still refused.

Blocks that the indexer could already store keep the same rows. Validation,
amounts, fees and accounting are unchanged, and stored history is not rewritten.
`scripts/check-amo-same-block-lifecycle.test.mjs` runs these blocks for both
listing sizes through the engine, the API's row builder, and the indexer's
binding, event store and coverage check. Only
`scripts/backfill-proof-indexer.mjs` changes at run time.

The install record below has the hashes, checks and rollback.

### Same-block List install record — 2026-12-30 UTC

With the owner's approval, this repair reached the node on 2026-12-30 UTC from commit
`12c9bf546e6572fd1bae5add088118449be0a4dc`, through the same install tool as the
earlier updates. It was installed before it was published, because this text says how
to stop an indexer that lacks it. The owner granted 26,342 bytes: 23,921 were sent and
2,421 are held for the undo.

| File | Update started (UTC) | Before, SHA-256 | After, SHA-256 |
|---|---|---|---|
| `scripts/backfill-proof-indexer.mjs` | 17:12:12 | `bdaac918913e53b4bfd477db9587f28674e498e16d984d7c19ccc126702b5986` | `c684c006bf2a8f5ae8d4fe06bebe4be000756076c6d9b6a726f0511cd9dad8b4` |

The update adds the 57 lines of the pull request and changes nothing else in the
installed file. The gateway, API and worker restarted once, at 17:12:13 UTC, and no
restore was needed. The receipt is `same-block-list-indexer-20261230T000000Z.json` in
`/var/lib/proofofwork/amo-forward-settings/`; the time in its name is a label. The
accepted overlay list kept its 107 overlays and moved to manifest
`f5348bec8cc8d898c8613109cbd1683abd0e99cdfe99bfe8dd29f98296ebe791`, with evidence in
`/data/proofofwork-release-backups/node-same-block-list-receipts-20261230`. The runtime
archive that followed has runtime SHA-256
`ab043b5f0c92fe9b68f2f84acca7f06f8eac65c9e6af92e4448e22402644b172` and archive
SHA-256 `932994c09ba863b6cea729b57de5c004cb6c7f4f1172d8a9153cf27d099007a7`, and
release health verified 43 of 43 archives.

The node's source checkout is at the commit above, which a squash merge leaves out of
`main`'s history. The next checkout sync still starts from it. The next merge update of
this file must use `77c9d1a3` as its merge base. `main` already holds pull request
198's change to this file and the node does not, so a base that contains it would leave
that change out on the node, without a conflict or an error. The install of pull requests
191 and 198 later that day did both, and the history read install that evening moved the
start of the next update to `7f8fcce9`.

Before the install, a local copy of the installed files was updated, failed on purpose
and restored, then updated and undone. The new undo command and the 22 undo commands
held then each restored their earlier file. The pull request's three tests failed on
the earlier file and passed on the updated one. Of 46 checks that load the indexer, 36
passed on the updated files, and the other 10 fail in the same way on the earlier
ones. On PostgreSQL 16 with the node's storage tables, the three kinds of block were
refused before and stored after, for both listing sizes, and 11 layouts that already
stored gave identical rows.

| Check | Result |
|---|---|
| Log page (`scripts/check-log-pending-drift-live.mjs`) | passed at block 982331: 55,929 confirmed, 4 pending |
| WORK floor display (`scripts/check-work-floor-display-live.mjs`) | passed |
| Wallet reservations (`scripts/check-wallet-reservations-live.mjs`) | passed |
| Articles (`scripts/check-publish-ssr-live.mjs`) | 34 of 34 |
| Mail (`scripts/check-mail-regressions.mjs`) | passed |
| Marketplace (`scripts/check-marketplace-regressions.mjs`) | passed |
| One-hour watch | clean, 17:18 to 18:18 UTC: no restart, 49 of 1,744 answers were 503 pauses and there was no other server error; it stopped twice for API log lines that earlier days also have, and was resumed |

The WORK floor, Mail and Marketplace checks needed repeats. Between about 17:11 and
17:25 UTC the route from the checking computer to the provider lost 30 to 50% of
packets at times, and one Marketplace run at 17:28 met a burst of wallet reads. Those
runs ended in timeouts and 503 answers, not in wrong results.

By 18:19 UTC the indexer had stored the new blocks 982332 to 982336 normally. None of
them held a ProofOfWork.Me record, so the new path has not run in production yet.

To roll back, send the held undo command, which restores `bdaac918…` with one restart
and holds 2,421 bytes. It must run before the undo of the credit read refusal's
indexer update, which expects that file.

## Retention repair for the published 9b202c66062b release — 2026-12-05

Release `9b202c66062b-20261204T223002Z` was published and verified over HTTPS on
4 December, but its retention cycle did not complete. `lifecycle.py complete`
begins with a controller status read, and the installed controller refuses that
read with "Monthly rotation changed protected context": its last completion is
the pinned 1 December log-rotation cycle, and `completed_monthly_rotation` in
`deploy/ui-retention/lifecycle_remote.py` raises when the live pair has advanced.

A single-use driver that supplied the state hash and live pair from the
admitted release plan, in place of that status read, was run once on
5 December. The premise that the remaining steps would pass was wrong. The
native `prepare-cycle` recorded its begin at state revision 352 and then
refused in the reference scan of `deploy/audit30/ui-storage.py`: one line of
this document in the published source names the outgoing rollback root in
full, and native preparation cannot accept a citation review. Nothing was
retired. The controller is left with an unfinished `prepare-cycle` phase, and
publishing stays blocked until it is reconciled. The driver has been removed.

The reconciliation follows the 16 November repair of release `c22e585baa9d`.
`deploy/ui-retention/failed_prepare_repair.py` pins this second stranded begin
exactly: the state, config, prior state, phase intent, HTTPS receipt,
admission, index, pair, manifest and the four outgoing paths. `second-plan`,
`second-apply` and `second-continue-prepared` in
`deploy/ui-retention/reconcile_failed_prepare.py` run the reviewed steps of the
first repair against those pins. Only the lifecycle unit must be terminal
failed, since the driver ran from the operator host. The successor package may
add no file and may change only the five sources that recognise this repair.
The repaired state carries a permanent `secondFailedPreparationRepair` marker
beside the first repair's marker. `retirement_receipt.py` follows that marker
to the stranded state and resumes the pinned package lineage from there, and
`lifecycle_remote.py` verifies it on every state read.

The citation review and its semantic evidence are committed as
`audits/2026-12-05-ui-retention-9b202c66-citation-review.json` and
`audits/2026-12-05-ui-retention-9b202c66-citation-semantic.json`. They cover
the single exact occurrence, which is documentation prose and not an
operational pointer. On the UI host they are installed under names that do not
contain the release name, because the reconciler requires that only the four
original files carry it. That prose says the four paths need an owner decision
at action time, and the retirement step in `second-continue-prepared` is run
only after that decision. Fixture tests are not production completion: only
the native terminal receipt is.

## Pending AMO buys refused before confirmation — 2026-12-07

Two valid WORK AMO V8 buys, `2b386471d7299a4f4992ddbfe9d3d75ff2209711b1bc0e16dcf9e05daf6a8f53`
(250,000-proof tier) and `acd8e019840b72db6c1eb8e78eca2e4dae02bc34ee9d47623e8588769d63a28d`
(25,000-proof tier), were recorded by the pending verifier as invalid buy
attempts while they waited in the mempool, so the order book showed no pending
sales for about an hour. Both confirmed, in blocks 979190 and 979188, and the
confirmed path records each as a valid sale with its listing closed. No sale
was lost.

The rule that refused them was not known until 29 December; the cause and the
repair are at the end of this section. The pending path stored only
the public message `WORK AMO V8 rejected this listing or frozen settlement
transaction.` and wrote nothing to the service log, and both listings had
closed before a replay could be attempted.

`server/proof-api.mjs` now writes one `WORK_AMO_V8_PENDING_REJECTED` line to
the API service log for every pending transaction the active-shape check
refuses, carrying the txid, tip height, action, listing, `code`, `reasonCode`,
hint and the signed-shape check results. `WORK_AMO_V8_BROADCAST_REJECTED`,
previously written for one code only, is now written for every refused
broadcast decision in the same shape. Acceptance rules, counters, stored
events and public messages are unchanged. This identifies the next refusal; it
does not by itself repair the false rejection, and it takes effect only after
the node runtime is updated.

On 8 December at 04:43 UTC two AMO marketplace broadcasts were refused with the
generic `WORK AMO V8 governed writes are paused` message and left no log line.
That refusal comes from the write gate in `assertWorkMarketplaceBroadcastAllowed`,
which runs before the shape check, while the node was catching up after a new
block; the readiness condition that was false is not established. The gate now
writes one `WORK_AMO_V8_BROADCAST_PAUSED` line for each of its three refusals
(`WORK_AMO_V8_ACTIVATION_UNKNOWN` and both `WORK_AMO_V8_WRITES_PAUSED` sites),
carrying the actions, the mint and transfer counts, `reasonCode` and the
readiness flags it tested. Acceptance, status codes and public messages are
unchanged, and it takes effect only after the node runtime is updated.

The first such line was written at 15:22:59 UTC on 8 December for a refused
buy: activation reached, tip verified, `evidenceComplete` false and reason
`work-amo-v8-declaration-evidence-unavailable`. The declaration was not what
was missing. On broadcast the gate forces a fresh full readiness audit
(`proofIndexWorkPrecisionV2MigrationReadiness`), and the reported
`evidenceComplete` is the declaration's combined with that audit's; an audit
that fails was replaced by nothing without a log line, so the gate reported the
declaration reason and refused on that single attempt. The same audit hit its
time budget repeatedly in wallet reads that day while the API was busy; that
it timed out for this buy is likely and not established. Each
`WORK_AMO_V8_BROADCAST_PAUSED` line now carries a `readiness` object:
`declarationEvidence` (`live`, `persistent-latch` or `unavailable`),
`readinessAudit` (`returned` or `missing`), `readinessAuditEvidenceComplete`,
`sweep` (`complete`, `readiness-read-failed`, `live-probe-unavailable`,
`tip-or-worker-changed-during-read`, `sweep-failed` or `not-run`) and
`readError`, the audit's error message cut to 240 characters. It is kept
beside the metadata object, so the public status payload, the reason code, the
gate's decision and its single attempt are all unchanged.

### Reader refusal code on the pause line — 2026-12-09

A scan of 2026-12-08 and 2026-12-09 found four more pauses with
`readinessAudit: "missing"`, `sweep: "readiness-read-failed"` and an empty
`readError`. The readiness reader returns nothing without throwing from about
ten checkpoint fences (for example `initial-epoch-changed` when the readiness
epoch moves during the full audit, or `pending-witness-expired`), and the pause
line could not say which. The reader already reports the fence through its
`onUnavailable` callback; the gate's final sweep now passes that callback and
the `readiness` object gains `readerCode` and `readerStage`. Each is kept only
when it is a lowercase label of at most 64 characters, otherwise it is logged
empty, so no error text, SQL or request data can enter the record this way.
Both are empty when the reader returned a usable result. A reader that returns
a not-ready audit (`full-proof-not-ready`) is labelled too. The callback is
observation only: the read, the single attempt, the reason code, the public
payload and the gate's decision are unchanged.

### One repeat of the gate sweep after an epoch refusal — 2026-12-09

The first pause logged with the reader code, at 2026-12-09 23:04:17 UTC on a
`list5`, read `readerCode: "initial-epoch-changed"`, `readerStage:
"epoch-binding"`. The readiness epoch advances whenever a transaction commits
a change to readiness-relevant rows, including the worker's routine pending
state, and the forced audit takes about three seconds. A commit between the
reader's first and last compact sample discards a sound audit, and the gate
refused a valid write on that single attempt.

A forced gate read (`force: true`) now repeats its whole sweep once when, and
only when, the reader labelled the refusal `initial-epoch-changed` or
`audited-epoch-mismatch` (`workAmoV8SweepMayRepeat`). The repeat is a complete
sweep: its own live probe before, its own strict reader call, its own live
probe after. Nothing from the first pass is reused, the reader is still called
without epoch rebinding, and a second refusal of any kind is final. Other
reader refusals, a thrown read, an unlabelled empty read, a changed tip or
worker and every unforced read are never repeated. No reader fence, probe,
expiry or admission rule is relaxed; a write that could not pass before cannot
pass now.

The `readiness` object gains `attempts` (1 or 2) and `repeatedAfter` (the
first refusal's code, or empty). Because a repeat that succeeds logs no pause
line, each repeat also logs one
`WORK_AMO_V8_READINESS_SWEEP_REPEATED {repeatedAfter, readerCode, sweep}` line,
which is the count of collisions the repeat absorbed. Cost: one more forced
audit, about three seconds, on the affected request only.

### Cause and repair of the false refusal — 2026-12-29

A V8 buy or delist spends its listing's sale ticket. The pending check asked
Bitcoin Core for that ticket with the mempool included, where Core hides every
output that a waiting transaction spends. The waiting transaction was the one
being checked, so the check took its own spend for an earlier one and refused
it: buys with `reasonCode` `work-amo-v8-frozen-terms-unavailable`, delists with
`work-amo-v8-token-id-invalid`. The Core read came into the shared listing
check with `6ec144a8` on 26 August 2026. It is right for the broadcast gate,
which checks a transaction before it enters the mempool. Block verification
does not run this check, so no sale was lost.

The two buys above and the two logged since,
`3c243b6dfffaf5745a8fc8056f7cd63ce1fc120b8965e332deeb337e9374e101` and
`5d81da50e405a67f1de1eb615e74c2d110ad80d7768e9e596f0402c0414d9aaa`, were run
through the API's own functions with a Core stand-in. Each is refused without
the change and recorded as a pending sale with it.

The pending check now names the transaction it is checking. When Core hides the
ticket and that transaction spends it, the check reads the confirmed output and
asks Core whether the transaction is still in the mempool. Core keeps at most
one mempool spender per output, so while it is, nothing else there can spend
the ticket. The confirmed output then passes the same block, confirmation,
script, value and tip checks as before. A ticket spent in a block stays spent.
If Core does not answer, the check ends without a verdict and is retried. The
broadcast gate names no transaction and still refuses a ticket that any waiting
transaction spends, so a second buyer is refused as before.

While a buy waits, readers now get a pending sale and a closing listing; for a
waiting delist, the closing listing. The listing's confirmed record stays active
and its WORK stays reserved until confirmation, and balances and network value
still use confirmed records only. Waiting transactions are judged in txid order,
so a transfer of the bought WORK counts as valid while both wait only if it
sorts after the buy.

Each check rewrites the stored rows of all waiting transactions, and sale and
close rows count in the kept base's row digest. While a buy or delist waits, a
repeat check on the same block therefore loads the whole base again: 18.5
seconds at the median instead of 5.9, by the timings of 25 December. It has not
been measured for a waiting sale.

Only `server/proof-api.mjs` changes at run time.
`server/work-amo-pending-ticket-spend.test.mjs` runs the real gate and pending
check on a mainnet listing and the buy that closed it. The repair reached the node
on 30 December; see "WORK read and waiting AMO buy install record" below.

## One stored row for every governed record — 2026-12-30 (installed 2026-12-31 UTC)

The block replay decides every governed record of a confirmed block, and the
indexer stores exactly one row for each. This change keeps the two in step for
every shape a transaction can have:

- A record whose content has no canonical form is refused with the reason
  `work-amo-v5-raw-record-invalid`. Its row keeps the position, the raw text and
  the reason, and no parsed values. JSON that nests deeper than 1,000 levels
  reads like malformed JSON in the replay, the API and the indexer.
- The check of waiting WORK transactions commits to every confirmed WORK row. A
  refused row with a value that has no canonical form, such as a fraction, counts
  there with its JSON text. The commitment of all other rows stays the same.
- Rows bind to the replay by position. One transaction can hold several governed
  records of any kind and can name several credits, and every step of a List has
  its own row when several of its steps share a block. An accepted record keeps
  the raw half of its own place, also when it writes a name or an amount in
  another form, such as `@alice` or `1000.0`. From AMO V5 on, a confirmed answer
  of the ID verifier holds the records of the transaction it was asked for.
- A registered name is its own normal form: one that would still change after its
  clean-up is refused. The replay keeps each active ID List with its original
  terms across block boundaries.
- An ID purchase reads back together with the event that closes its List.
- A refused row or a Boost row with values that PostgreSQL has no form for keeps
  its position, raw text and reason without them. The replay ignores the fields of
  a credit's sale ticket that it does not know; when one without a text form keeps
  the ticket from being read, the row leaves such fields out. A listed amount or
  ticket output in another number form is stored as the number the replay read.
  Every other row is stored in full. The `version` column holds the four bytes of
  a transaction's version as a signed number; `raw_tx` keeps the number Core
  prints.
- The replay decides whether a mail is a bond and which outputs pay it. A POWB
  bond mints once for each payment and an INCB bond once for each recipient. The
  attached WORK of a bond is read like the replay reads it, without the spaces
  around a field.
- Public totals count the payments that the replay counted: the registry payment
  of every valid action, the 546 proofs of a credit creation, the attached WORK
  of each bond recipient, and no value for a subdomain action. The value of a very
  small WORK transfer rounds down to 0. A credit creation or Seal from AMO V5 on
  whose older row names no payment counts its 546 proofs in the network value; the
  row itself and the shown sum of creation payments stay as they were.
- A waiting credit creation has a definition already. When its block refuses the
  creation, the definition is removed with it.
- The API takes the text of an output with several words from its raw script, as
  the replay does, and reads a transaction from its bytes in one pass.
- The bytes of a governed output name its protocol in `op_returns`, as they do in
  the Code, Jobs and Pay counts. The row of an output without readable text holds
  its bytes and no text, also when its script ends early.
- The public events of subdomains hold the exact text of their record, or its
  bytes when they are not text, as the events of page links do. Notifications
  compare both with the stored record. A receipt from before this change names a
  refused record without text by its prefix alone and stays valid.
- Two or more subdomain records in one transaction are refused by their number,
  and so are page links of one kind. Their public events leave out the inputs,
  outputs and signing evidence of the transaction. A child page link in a block's
  own payout is refused for its input. These readers, the notifications and the
  Log lookup of one transaction look at a transaction once, however many records
  it holds.
- Time and memory for a record do not depend on the number of records beside it.
  The Pay, Jobs and Code checks of one block share one read of its stored replay,
  and the payment evidence of credit mints and transfers opens a stored replay
  and a raw transaction once for all of their records. The ID directory looks up
  each registration once, however many IDs there are.
- When the records of one transaction would list more than 1,000 payments
  together, each lists the ones since the record before. Boost checks each
  action against all preceding payments in the transaction. When the per-address
  totals would exceed 1,000 entries or the number of output bytes in the
  transaction, the indexer partitions payments between Boost records.
  Each range runs from
  `boostPaymentStartVout` through the output before the record. Pending ranges
  skip discarded records. The feed and notifications read the complete history
  at one checkpoint and verify the ranges and cumulative amounts in output
  order. Earlier full lists retain their original interpretation.
- A mailbox reads the rows of a WORK mail once, together with the check of the
  whole mail. Its look-up uses one database connection and ends when its page
  stops waiting, after `MAIL_INDEXED_LOOKUP_WAIT_MS`.
- For notification counts and pages, PostgreSQL runs the read transaction
  without just-in-time compilation. Each statement keeps its 15-second limit.
  Both settings end with the transaction. Before checking related history for an
  event, the reader looks for a matching address in its participants, a stored
  reference or a payload field that could hold one. Every candidate still has
  to pass the full checks for roles, references and transaction order.
- The Growth figures read each output of a Boost transaction once. They do not
  count a Boost record whose text, target or price is an object without a text
  form.
- The canonical summary holds previews of the newest records. A preview larger
  than 64 KiB, or 16 KiB in the market and growth lists, names the first entries
  of its lists and the start of its long texts, and one that nests deeper than 16
  levels has null there, because the AMO browsing book copies at most 24 levels
  of a summary. A chart label longer than 1 KiB shows only its start. A preview of
  a WORK Mail batch leaves out `mailEnvelope`, its list of all recipients. The
  pages keep every entry.
- The time limit of one API call to Core leaves out the time in which the API
  itself was busy. A Core read that finds its idle connection closed is sent once
  more.
- One transaction can fill a block, so the indexer waits up to five minutes for
  the replay of one block and for each verifier answer on a confirmed transaction.
  `POW_INDEX_CONFIRMED_VERIFIER_TIMEOUT_MS` can still shorten the second wait to
  30 seconds or more.
- The API looks up a List that is older than the block once per block, however
  many records name it. The indexer asks Core once per run for a confirmed part of
  a linked file, however many posts name it, and keeps up to 64 million characters
  of those answers. A part counts as confirmed only while its block is on the
  active chain.
- PostgreSQL holds one replay in at most 256 MiB. Eight full WORK batches
  retain their original expanded replay descriptor, including all eight parents
  and 2,048 recipients. In a block with more than 2,056 replay records,
  counting the ones that governed records derive, the
  stored replay holds each fact once. The derived records, such as the mints of a
  bond, stand only in the `derived` list of their governed record, and a trace
  leaves out the output, raw witness and state delta that the replay record at
  its position holds as well. A valid `pwt1` record, and one that is the only
  `pwt1` record of its transaction, keep the full trace, because Pay, Mail and
  the transfer fee reader look it up. A block is stored in the same form when the
  Mail envelopes repeated for WORK Mail recipients exceed 8 million JSON
  characters and, together with the closing states, exceed 160 million. Each
  batch record then holds its envelope once, in its own output, and every reader
  puts it back before it compares a record. `replayDescriptorCommitment` covers the
  records in their stored form; the event-set commitment always covers all of
  them. Traces are part of no commitment.

Blocks that the indexer could already store keep their commitments and rows,
unless a record holds JSON nested deeper than 1,000 levels, which counted as
readable before. No stored block may hold such a record when this is installed.
Newly written rows also stay the same, with six exceptions: a credit creation
records its 546 proofs instead of 0; the Seal of a credit List that the same
block seals again or closes records its 546 proofs and its place, and a refused
record beside it the payments of their transaction, as beside any other Seal;
the Delist of a credit List whose ticket writes a word in another form names its
proofs and closes the row of that List; a mail leaves out a payment that an
earlier record of its transaction claimed; records that would list more than
1,000 payments together have the shorter lists described above; and a governed
output without readable text has an `op_returns` row that names its protocol.
Stored rows are not rewritten.

`scripts/check-transaction-records.test.mjs` takes such transactions through the
replay, the API's verifier answers and the indexer's preparation, binding, event
store and coverage check. At run time `scripts/backfill-proof-indexer.mjs`,
`server/proof-api.mjs`, `server/work-amo-v5.mjs`, `server/work-amo-v5-raw.mjs`,
`server/db/proof-index-reader.mjs`, `server/incb-replay-components.mjs`,
`server/proof-index-event-relations.mjs`,
`server/pwid-rejection-projection.mjs`, `server/powcat-index.mjs`,
`server/notification-query.mjs`, `server/notification-dns-authority.mjs`,
`server/boost-growth.mjs`, `server/boost-projection.mjs`,
`server/work-mail-batch-transaction.mjs`, `server/db/expanded-batch-parent.mjs`,
`server/db/work-batch-reader.mjs`, `server/db/work-mail-batch-reader.mjs`,
`server/db/work-transfer-projection-store.mjs` and
`scripts/run-proof-indexer-worker.mjs` change. These nineteen files
belong together, and the change takes effect only after all of them are updated on
the node and the API, the process that builds the public totals
(`proofofwork-api-summary-build`), the worker and the gateway run them.

The previous files read some of the new rows as they read them before, so their
totals and pages can stand still at such a row. Before an undo, the read-only
checks of the install plan are repeated on the blocks stored since the install.
Restore all previous files only if the checks rule out incompatible records,
including partitioned Boost payments and compact WORK Mail replays. If a block
may already use compact Mail replay, keep the new readers and repair forward.
The earlier indexer cannot write the next compact block, even with the new
readers. A separate recovery of only `scripts/backfill-proof-indexer.mjs` and
`scripts/run-proof-indexer-worker.mjs` requires a compatible pending block
and a separate review.

### Transaction record install — 2026-12-31 UTC

With the owner's approval, the node's source checkout moved from `7f8fcce93614661edc2e6bc600a50ae9ba91e888` to
`910c10a444df7129e7189a06176b27e22b105af9` on 31 December. The update
started at 19:47:53 UTC. The gateway, worker, API and summary builder
restarted once. The API was unavailable for 1.3 seconds. The database
schema and service settings stayed the same.

The six installation steps sent 143,140 bytes. The separate allowance
for recovery is 6,941 bytes. The runtime hashes below include the accepted
node overlays. The installed `server/work-amo-v5-raw.mjs` includes two
comment lines omitted from this source revision. The executable code
is identical.

| File | Before, SHA-256 | After, SHA-256 |
|---|---|---|
| `server/work-mail-batch-transaction.mjs` | `02920835ebd0a694e3d4b0d37e4bfc933186fdf55e51aab0b452638c35faad3f` | `b2e557850685a19a0805712ba50dc8284b10bde7ef8e3ecc588b780a83201a90` |
| `server/work-amo-v5.mjs` | `1353c19f6a5aa0420679fdb744d40f21133d12939efe8bea8df236ab95a15e81` | `17f511da83e8d4df044226065fd7fb429958c6383723387e5bc42f4327451873` |
| `server/work-amo-v5-raw.mjs` | `779f69458c51d2d5e05fc8da50c481768005429abd4f0d2d3c6b119e02edc253` | `961f6cfb8bbc9fe770f3bc0712f89ed85cca378a2c86f3210c7ff3ec19bb5082` |
| `server/proof-index-event-relations.mjs` | `3b64946be83f1fe4a681d1c5b661df95595777570c5b57232d06384c23157a2d` | `0991b52dffa1c9250e6b53dc73eb71436ef9b2fd46a9eeca6a481d8c37a937b1` |
| `server/pwid-rejection-projection.mjs` | `1c8a60bb1ef37d2fbf39f1508dbda381be3268cc2f1c3d473ea786d25051fc4d` | `e362f8d358df2b9b9d95c3a96ab980d902ac4bb2963b85a28516529684f7378d` |
| `server/incb-replay-components.mjs` | `37c567dd6b288914227c651446d532fd0bc18b9efd66ff3afe6dc189815be6a6` | `ba42062dab74d016026bd5440a645e0478160671ed88a6606cf3e80a2d62f1f2` |
| `server/powcat-index.mjs` | `8a93c495d4136f72b682e1c128426f3a567c6d3d184c939f7fbfc136c8a43621` | `a63edd078bfb759ce611a935275894ce01927741edae869f94bca8678b8e1aea` |
| `server/boost-projection.mjs` | `ab373f09f3d90e4bb80856b9bfc8d66bf0d2ba01e311e22ef81da4ad2d87b3e1` | `a712fd7be52325f71859b465249f43c94721d451f583171eb7191ab48a1cca1c` |
| `server/boost-growth.mjs` | `814bb39deab0368d0b6958418cce411c442b9143f8c7bed6e23bb26c113e0b7f` | `b0ab9c80f123462b80b4f8e297aecb31cd434ae8c9c7387a4db2b8b0cb1acf6a` |
| `server/notification-dns-authority.mjs` | `e3934b7088ecfc76488b989c476a58990961cc6f8e02a87059d548571f613ced` | `18c613af2c986c2d2b8659cb824e4f34daf16e7aa089a2f73ff2058a9d60e6f9` |
| `server/notification-query.mjs` | `0d782584e77bbde73f2ebec815622ac3b7608537fadf01c5e26b7b2f533fe7bf` | `3a924db9024a4cd61dae570f063aea50ffde38c992f2f99c66ecd00c235d8d8c` |
| `server/db/expanded-batch-parent.mjs` | `568e9b1c43e9642daa190f869c8bd5cd8252f2fd0cc1e9a7eb9f5d98b9b29bd7` | `b00bfbd676139cca8b90f8f049855ac5157fe63dcecb596a6bdbfab69fbca39a` |
| `server/db/work-batch-reader.mjs` | `c9e006d927173cd5f433d3ccbd8e030389ffab0a695079c2a86c47f8850df94a` | `3639dbb885bcd8a720d09defc7e07f09943e67f5cc4aa38cec892c9e087110b9` |
| `server/db/work-mail-batch-reader.mjs` | `7e72ccc8718595f693f25284d5ed4634bf38cc9b27e800d2d0876f8b326388f0` | `8eac7262280b07d5da5131966268efef0e5e01afc4b29199416db05cbbd19809` |
| `server/db/work-transfer-projection-store.mjs` | `08db31ec901e6f6127434af8bd108024d4b554c84e9cd97310a9de4ac8b46e0e` | `7c0d47726549aaee1c65e178c04b366e0c408bdd54c282245cf78de2b043f0b9` |
| `server/db/proof-index-reader.mjs` | `3ace439b872754f532a7e474d6b4ef63d347d7b9c43095cd1830a2a9908ca5fb` | `5fad9499afb1d214713eb3e2a60c5df78e74c365e7e77f9f6c649ff97a1585db` |
| `server/proof-api.mjs` | `0497c1b40b3fc86b230995ddf403c951d67b824fbc4bea3887bf859c89b234fa` | `33b94d14fbb956fd711668caee3bf8e8471b3cac4635bd3de494c8938dc0a218` |
| `scripts/backfill-proof-indexer.mjs` | `784d55881527ad58394f78b9057a81a0189cb4bcd1f303dbcb7962ab65824ac8` | `8574b6dacbcf3558e9e185f1040e7d4a4339cf6b83d846541ee20c9257755b86` |
| `scripts/run-proof-indexer-worker.mjs` | `716c871205f818153acd88d7cf7986f4cf1c02c1356be0e670dfcafe3d03619a` | `ecf2e83a371119724ccbc8ed8c93c1f895002832759461229f00633acb9df3f5` |

The accepted list contains 107 overlays. Its manifest SHA-256 is
`4e418c6fec914bb8e8806028e7f3c7b7e85621a3fa4a4dc3d50e6e302f8b6a30`.
The runtime SHA-256 is
`fce3648b9ea8fd08a482e3ed3e5d34cae35612b27475cf3d90dab97a11b648d8`
and the archive SHA-256 is
`c418cbf412087c13206fec6867f88eda17042288bdee1b83ba68cbb3a9ed88fb`.
The release check verified all 46 archives.

At the end of the scheduled hour, two blocks were awaiting publication
and the readiness check failed. The worker published both together at
21:33:44 UTC. An additional reading found both APIs and the worker current
at block 982521. No process restarted during monitoring. Of 568 API
responses since installation, 13 returned HTTP 503. The worker published
a block within 81 seconds of each response. No other 5xx status appeared.

All 19 installed file hashes matched the receipt. The 30 read-only database
checks passed at block 982522, with the public summary and stored replay at
the same height. Both health checks passed. Three requests without the
required WORK scope returned `400 TOKEN_SCOPE_REQUIRED`.

The first one-item browse response included the marketplace summary and
exceeded the check's 128 KiB limit. With `includeSummary=0`, the same
check returned one confirmed listing from the display snapshot at block
982522. The registry balance check passed at block 982523.

## API terminated by a database restart — 2026-12-08

At 06:24:36 UTC on 8 December the node's unattended package upgrade moved
PostgreSQL from 16.15 to 16.16 and restarted it. The API process terminated
three times in 28 seconds on `terminating connection due to administrator
command` (57P01) and was restarted by systemd each time. Each start begins with
no verified AMO browsing snapshot, so the AMO page showed its loading state
until about 06:27:46 UTC. The same upgrade path restarted PostgreSQL on 22
August.

`server/db/postgres.mjs` handled connection errors only for idle pool clients.
A client that a reader had checked out emitted an unhandled error. The pool now
keeps a listener on every client: an error on a checked-out client writes one
`active-client-error` line with the five-character error code only, the
holder's next query still rejects, and the pool discards the broken client when
it is released. Idle handling and its `idle-client-error` line are unchanged.
The node keeps unattended security upgrades, and it takes effect only after the
node runtime is updated.

`deploy/amo-forward-activation/helper-update-node.py` also accepts
`server/db/postgres.mjs`, a fourth release-owned source without a production
overlay, so this fix can reach the node as a one-file update with the same hash
fences, drained restart and automatic restore.

## Library updates no longer restart node services — 2026-12-13

At 06:44:32 UTC on 13 December the node's unattended upgrade installed new
gcc-14 runtime libraries, including `libstdc++6`. Ubuntu's `needrestart` then
restarted every service still mapping the old libraries: `proofofwork-api`,
`proofofwork-indexer-worker`, `proofofwork-api-summary-build`,
`proofofwork-api-wg`, `postgresql@16-main` and `electrs`, all between 06:44:33
and 06:44:36 UTC. The new API logged four refused PostgreSQL connections and a
few unavailable Electrum lookups before both came back; no source, overlay or
runtime changed.

`/etc/needrestart/conf.d/50-proofofwork.conf` (SHA-256
`89c9dacd45b041b2babbc8938934c82f9c83f46567cd1a0d75a41d9d637b3142`) now sets
`$nrconf{override_rc}` to `0` for `^proofofwork-.+\.service$`,
`^postgresql(@.+)?\.service$`, `^electrs\.service$` and `^bitcoind\.service$`.
Unattended security upgrades stay on. After a library update these services
keep the old libraries until an operator restarts them at a chosen time;
`sudo needrestart -b -r l` lists what is pending. The file does not cover
package maintainer scripts, so a PostgreSQL package upgrade still restarts
PostgreSQL itself, as on 2 and 8 December.

## AMO browse snapshot budget — 2026-12-07

From 13:26:38 UTC on 7 December every rebuild of the verified AMO browsing
snapshot refused with `AMO browse snapshot exceeds its byte budget`. The last
verified version passed its ten-minute age limit and
`/api/v1/marketplace-browse` returned `503 AMO_BROWSE_WARMING` from 13:51:43
UTC, which left the AMO and Marketplace pages on their loading state. Summary,
Log and health reads kept serving block 979163; no listing or index data was
lost, and the API process had not restarted.

The complete book had reached 1,452 active listings. Measured with the store's
own accounting on the public display projection, a listing costs about 20,000
budget bytes and 230 nodes, and the two summary copies about 5 MiB and 120,000
nodes, so the book passed the earlier 32 MiB default while the row limit stayed
at 5,000. `server/amo-browse-snapshot.mjs` now sets 160 MiB and 2,000,000
nodes, and its test requires both defaults to admit a full book at the row
limit with a quarter of headroom, so growth reaches the explicit row limit
first. Two versions are retained, so the worst case is about 320 MiB of the
API's 16 GiB heap. The measurement used one 50-listing page of the live book,
not all 1,452 rows.

`deploy/amo-forward-activation/helper-update-node.py` also accepts
`server/amo-browse-snapshot.mjs`, a third release-owned source without a
production overlay, so this fix can reach the node as a one-file update with
the same hash fences, drained restart and automatic restore.

### Browse builds wait for the index (2026-12-28; installed 2026-12-29 UTC)

The background AMO browse build reads the whole market for about 3 seconds and
then refuses the result unless the index and its worker are ready on Core's
current block. After each new block it therefore built and discarded a snapshot
about every 15 to 20 seconds until the index caught up.

In a 20-minute read-only sample on 2026-12-28 (15:18 to 15:38 UTC, three new
blocks) 11 builds were refused, 10 of them before the index had recorded the new
block. API memory rose by about 2.6 GB between 15:27 and 15:30 UTC, and about
2.1 GB of that rise coincided with three refused builds in a row. That is
timing, not proof of cause; other refused builds added almost nothing.

The build now asks the canonical read gate first and stops before any market
read when the gate is not ready. The final checkpoint check already required
the same readiness and still runs, so nothing new can be published and a
refused build still keeps the last verified snapshot. A build that starts just
before the index is ready now waits for the next attempt, normally within 15
seconds. The API log then says `AMO browse build waits for the index to reach
the current block` instead of the earlier refusal.

The install record below has the readings and the rollback.

### Browse build check install record — 2026-12-29 UTC

With the owner's approval, pull request 181 reached the node on 2026-12-29 UTC from
commit `815d6f4992f6f63c68c98b9406fdecf226417d03`, through the same install tool as
the 2026-12-28 updates. The owner granted 16,800 bytes; 14,352 were sent.

| File | Update started (UTC) | Before, SHA-256 | After, SHA-256 |
|---|---|---|---|
| `server/proof-api.mjs` | 16:02:09 | `a3f5c96a923094fceaa29bdee4be515f70e54ce4c8abcb991dfd2f16f6c22251` | `b7e4fa6a046d76b721f30d88ba502be3946cebf7866a44313598cc5b71ecc089` |

The update adds the seven lines of the pull request and changes nothing else in the
installed file. The gateway, API and worker restarted once, at 16:02:10 UTC, and no
restore was needed. The receipt is
`market-check-api-20261228T000000Z.json` in
`/var/lib/proofofwork/amo-forward-settings/`; the time in its name is a label. The
accepted overlay list kept its 107 overlays and moved to manifest
`662b2dffc087344123faacbe6bbe6c2086a96badc3af684f7cb36e642ebf67e2`, with evidence in
`/data/proofofwork-release-backups/node-market-check-receipts-20261228`. The runtime
archive that followed has runtime SHA-256
`2885a9530285826ceb276949e3d39e92ae20a1378a84c7d2d720a29da6693c22` and archive
SHA-256 `e104f060d0c6c04a06f4b63edb8c285a9e644af95a97208ffca544d0fba75e95`, and
release health verified 41 of 41 archives.

Before the install, a local copy of the installed files was updated, failed on
purpose and restored, then updated and undone. The new undo command and the 19
API and indexer undo commands held then each restored their earlier file. The browse
tests passed 22 of 24 on the earlier file and 24 of 24 on the updated one. The index
recovery check passed 553 of 558 on both, with the same five differences.

| Check | Before, 2026-12-28 | After |
|---|---|---|
| Log page (`scripts/check-log-pending-drift-live.mjs`) | passed | passed at block 982189: 55,848 confirmed, 6 pending |
| WORK floor display (`scripts/check-work-floor-display-live.mjs`) | passed | passed |
| Wallet reservations (`scripts/check-wallet-reservations-live.mjs`) | passed | passed |
| Articles (`scripts/check-publish-ssr-live.mjs`) | 34 of 34 | 34 of 34 |
| Marketplace (`scripts/check-marketplace-regressions.mjs`) | passed | passed |
| Mail (`scripts/check-mail-regressions.mjs`) | passed | passed |
| One-hour watch | not run | 13 clean readings to 17:07 UTC: no restart, 94 answers of 503 and no other 5xx |

The browse snapshot is rebuilt after a restart: it was still warming at 16:02:58 UTC
and answered visitors again at 16:03:34. Nearly all of the 503 answers came within about
two minutes of a new block, most of them fresh wallet reads.

Background browse builds, from the API log:

| | 24 hours to 15:40 UTC, 2026-12-28 | First 65 minutes after | 24 hours after |
|---|---|---|---|
| Refused after reading the market, index still catching up | 489 | 0 | 4 |
| Refused after reading the market, other reasons | 117 | 1 | 24 |
| Stopped before any market read | not possible | 26 | 577 |

In the 24 hours from 16:02:12 UTC on 2026-12-29, 28 builds were refused after reading
the market, against 606 in the 24 hours to 15:40 UTC on 2026-12-28. The later day had
fewer blocks, 134 against 162, so per block that is 0.2 against 3.7. Another 577 stopped
before any market read.

How long the browse snapshot takes to reach a new block, read every 5 seconds:

| | Before, 2026-12-28 16:19 to 17:10 UTC | After, 2026-12-29 16:07 to 16:36 UTC |
|---|---|---|
| From Core's new block to the browse snapshot | 105, 90, 85 and 90 s | 80, 110, 100 and 90 s |
| Of that, after the index had published the block | 42, 29, 25 and 22 s | 21, 41, 41 and 23 s |

The fourth "before" reading is the last of four blocks that arrived within about two
minutes; the browse snapshot went straight to it.

API memory just before the install was 5.2 GB in use with a peak of 9.5 GB, after 24.3
hours. Sixty-five minutes after the restart it was 3.8 GB with a peak of 6.4 GB. That
peak is not from browse builds: at 16:26:36 UTC one `/api/v1/token` read that named no
credit or wallet built a 330 MB reply, and memory then stayed near 6 GB for about ten
minutes. A restart also empties the memory, so these readings show no saving.

At 16:03 UTC on 2026-12-30, 24 hours after the restart and with no restart between, it
was 5.2 GB in use with a peak of 8.8 GB. Use is unchanged at a similar running time. The
peak is 0.7 GB lower, but traffic was not the same, so this does not show a memory saving.

To roll back, send the held undo command, which restores `a3f5c96a…` with one
restart and holds 2,372 bytes. It must run before the undo of the 2026-12-28 API
update, which expects that file.

## WORK floor refresh interval — 2026-12-10

A trace on 2026-12-10 found the API's main thread blocked for more than 0.15
seconds at a time for about 22% of a five-minute sample. The largest single
cause was `GET /api/v1/work-floor?fresh=1` from visible Wallet pages: about 170
requests an hour, each rereading the listing book, running the readiness audit
and using about 3.5 seconds of main-thread CPU. The page waited 15 seconds
after each answer and asked again.

The Wallet, WORK and credit pages now wait 60 seconds after each answer
(`WORK_FLOOR_DISPLAY_REFRESH_MS`). The shown quote also enables WORK actions,
so while there is no quote, or the quote's WORK writes are paused, the wait
stays at 15 seconds (`WORK_FLOOR_LIVE_REFRESH_MS`). Returning to the page still
reads at once. The shown floor and dollar price can be up to about a minute
older. Transactions are unaffected: each one makes its own fresh admission read.
The Mail WORK attachment, Growth and Log loops keep their intervals. No API
route, reader fence or admission rule changes.

## Canonical comparison without byte copies — 2026-12-11

Most of a `work-floor` read's CPU goes to its write-status check, not to
loading the floor. That check reads Core's whole mempool transaction list three
times, sorting and hashing it each time. With about 75,000 entries the sort was
slow because `compareCanonicalUtf8` encoded both strings to bytes for every
comparison.

It now compares the strings directly and encodes bytes only when either one
contains a UTF-16 surrogate, the only case where the two orders can differ.
Every result is unchanged, so canonical order, hashes, and stored and public
values stay the same. The mempool sort and hash took under half the time in a
local test; the effect on the node is not yet measured. No check, fence or
cache changes.
`npm run check:canonical-order` holds the comparison to the byte definition for
every UTF-16 code unit and for the surrogate and encoded-length edges.

`deploy/amo-forward-activation/helper-update-node.py` now also accepts
`server/canonical-order.mjs`, so the change reaches the node with the existing
hash fences, drained restart and automatic restore.

A WORK write-status check then took about 2.45 seconds of main-thread CPU on
the node, down from 3.79. The mempool list was still the larger part, so two
further steps follow. `workQ16MempoolSnapshot` has already confirmed that every
entry is 64 lowercase hex digits when it sorts, so it uses the built-in string
order, which for those entries is the same byte order. The check's inner pass
also reuses the snapshot taken from its own frozen transaction list instead of
sorting and hashing that list again. Every Core and worker read, fence, hash
and published value stays the same.

## WORK floor display and action readiness — 2026-12-11

The Wallet, WORK and credit display refreshes request
`/api/v1/work-floor?view=display` in standalone products and Computer. The
response identifies itself with `view: "display"` and gives the floor, its
verified snapshot and block hash, and its canonical freshness and lag. The
display reader applies the existing checkpoint and reorg fences. An exact-tip
quote refreshes after 60 seconds, and a missing or last-good quote retries
after 15 seconds. A transient failure can retain a labeled last-good quote.
A conflicting checkpoint invalidates the displayed value.

Render the quote independently of action readiness. The display read skips
the WORK marketplace write-status audits and provides no write authority.
When a WORK control needs readiness, **Check WORK readiness** requests the
existing fresh status. Transaction preparation and pre-broadcast revalidation
use the full fresh path, and node broadcast admission independently checks
current authority. A failed check keeps the draft available and prevents
preparation or broadcast. Marketplace book reads and Mail attachment admission
continue to use their own verified paths.

The display quote uses the same floor inputs as Growth and the existing WORK
API. Reading it produces no transaction, fee, WORK movement, demand, or
network value. The historical WORK batch
`a4061d7a0b6051b0f1e44b706606951c168a80e94d3e877aadc95ee95a97d13a`
is existing regression evidence for that separation. The summary reader's
check verifies one 546-proof parent and 161 zero-fee recipient records at the
same verified checkpoint. The local candidate has no indexer, replay, or
backfill change.
Release verification must compare the two floor responses and Growth at one
checkpoint, then inspect the rendered homepage, Growth, and standalone and
embedded consumers. Production publication remains pending.

### Shared token-state builds (2026-12-22)

From about 00:32 to 00:35 UTC on 2026-12-23 (the evening of 2026-12-22 local
time) the canonical read gate timed out at 15 seconds and public reads answered 503. The
PostgreSQL slow-query log shows the all-credit and one narrower token-state
build each running twice at the same time, started within three seconds. Ten
queries over five seconds overlapped, against a pool limit of 12, and the gate
uses the same pool.

`proofIndexTokenPayload` now lets overlapping builds of the same network and
scope run once. A read joins a running build only when `pg_current_snapshot()`
equals the value taken before that build began, so no write finished in
between; otherwise it builds for itself as before. Only running builds are
shared and nothing is cached. A failed build fails the reads that joined it.
Wallet snapshot, preflight and wallet request-scoped reads never share. Each
such read adds one short query. In a 50-second sample on the node the value was
unchanged after one second 65 percent of the time, so sharing is partial. The
summary build and the replay bridge are unchanged.

This does not bound the number of different builds, lower the cost of one
build, or shorten the time a large result holds the API thread.

With the owner's approval it reached the node on 2026-12-23 UTC, after the WORK
floor change, as an overlay merge of `server/db/proof-index-reader.mjs` from
`835bd232` to `4344aaa2`. The merge started at 02:07 UTC and completed without a
restore: installed bytes
`6d5bfb0f6e053d865bce7fb5ddd1b107157e8bf60bf1a51097dfe2cd2f8e31fa` became the
reviewed result
`b64c3e315459996c049a7112eaa15e90f33ef818d04bc8dff793b257302a2850`. The receipt
is
`/var/lib/proofofwork/amo-forward-settings/shared-token-reads-merge-20261223T010000Z.json`.
One refresh of the accepted overlay list covered both files, 106 overlays before
and after, to manifest
`8192d01fdedd304ce871b905a3201240b658ded4576fd77e211ca6705912e813`, with evidence
in
`/data/proofofwork-release-backups/node-floor-and-shared-reads-receipts-20261223`.
The runtime archive that followed has SHA-256
`d0901f8e3142b2e539e28c877bfe70c6207ba116f9cef87dbe312653bdb5ff11`, and release
health verified 31 of 31 archives. The wallet, ledger, mail and marketplace
checks passed. The effect on slow queries and gate time-outs had not been
measured when this was recorded.

### Limits on the mail lookup cache (2026-12-26; installed 2026-12-27 UTC)

`cachedPayload` in `server/proof-api.mjs` holds mail activity for an address,
for a transaction id and for the seeded ledger set, each with a 60-second cache
time and a 24-hour stale window. The address and transaction id come from
public Log and activity search requests. Reading the code and running the
function with a controlled clock showed three weaknesses; none was observed on
the node.

- Entries were never removed, so each distinct address or transaction id
  searched for stayed in memory until a restart. The function now tracks its
  own keys, removes those past their stale window at most once a minute, and
  keeps at most `CACHED_PAYLOAD_MAX_ENTRIES` (default 1,000) by removing the
  oldest settled entries. A removed entry is rebuilt by its next reader.
  Entries that other code keeps in the same cache are never removed by this.
- A refresh that failed was started again by every request. The retained value
  is now served without another attempt for
  `CACHED_PAYLOAD_REFRESH_RETRY_MS` (default 15,000; zero restores the previous
  behaviour).
- While an entry older than its stale window was being rebuilt, other readers
  received that old value as current. They now join the rebuild and receive
  its result or its failure.

Serving a value inside its 24-hour stale window while one refresh runs is
unchanged, as are the three callers and their cache times. One Log or activity search
now starts at most `MAIL_RECOVERY_MAX_LOOKUPS_PER_REQUEST` (default 8) direct
mail lookups by transaction id and as many again by address; further values in
the same request are not looked up, and the rest of the search still runs. The
first-party search sends one value.

The pending WORK market recovery reads the same request parameters. Its
transaction lookups were already limited to 25 per request, but it read the
mempool for every address named, all at once, and its 2.5-second wait returns
without stopping those reads. One recovery now reads at most
`PENDING_WORK_MARKET_MAX_ADDRESS_LOOKUPS` (default 8) distinct addresses;
matching still receives every requested address, and first-party reads name
one. When the 2.5-second wait gives up, the recovery is now cancelled: its
first-party mempool page reads are aborted, no further Core transaction read
starts, and no payload is assembled. A Core or Electrum read already sent runs
to its end, at most four Core reads per address in flight. A recovery that
finishes inside the wait is unchanged. A request ran this recovery up to
twice, for listings and then for invalid events. It now runs once per request
and set of addresses, and every reader in that request receives the one
result; a wait that gave up is not tried again within the request. Nothing is
kept from one request to the next.

The fresh WORK token-history reads behind the same search looked up every
transaction id the request named as a confirmed transaction, with no limit, and
repeated the lookup up to about nine times in one search. An id that does not
resolve is not cached, so each repeat asked the mempool service, Core and
Electrum again. A request now looks up at most
`RECOVERY_CONFIRMED_TXID_LOOKUPS_PER_REQUEST` (default 25) of the ids it names,
once, and its token-history and live WORK reads share the result. The live
WORK read applies the same limit when reached from other routes. Filtering
still sees every id named.

Three of those reads can each start the live WORK scan, which writes the
shared WORK state as it goes and outlives the wait of the caller that started
it; nothing joined two scans, in one search or between callers. A caller whose
inputs match a scan already running (network, addresses, transaction ids and
the two closed-sale flags) now waits on that scan with its own wait, and never
receives a state worse than the one it brought. The readers of one request use
one scan, including after it has ended, and once a request's wait on its scan
has given up its later readers answer from their own state without waiting
again. The scan is not cancelled, its waits are unchanged, and nothing is kept
once the scan has ended and the request is gone.
`server/cached-payload.test.mjs` covers the behaviour, and
`scripts/check-cached-payload-bounds-live.mjs` is a smoke check that a Log
search for a recent mail transaction answers twice with the same record; it
cannot observe the entry limit or the retry wait.

### Display reads while a summary snapshot is being published (2026-12-21)

A new block is committed to the index before its canonical summary snapshot is
published. Over 103 blocks on 2026-12-21 that gap had a median of 50 seconds:
7.5 before the summary build request, 30.8 for the build and 11.6 after it.
During the gap the index is at the tip and the stored snapshot is one block
behind, so the request gate answered `view=display` with
`CANONICAL_SUMMARY_UNAVAILABLE` before the last-good path could run. Before the
block was indexed the same read was served as last-good. A probe at block
981128 saw three display reads refused while default reads seconds apart
returned the verified block 981127 quote.

The gate now admits a `view=display` read in that gap when the index is
available and at the tip, and the stored snapshot is eligible, hash-bound and
behind by no more than `POW_API_FRESH_LAST_GOOD_MAX_LAG_BLOCKS` (default 1).
The display reader then applies its unchanged checks: the snapshot hash must
match Bitcoin Core at its height, the lag bound is applied again, and the quote
is labeled `last-good` with write status removed. Fresh reads and every other
summary route still require the exact published snapshot. The gap itself is not
shorter. In that version, when two blocks arrive close together the snapshot is
two blocks behind and the read still answers 503.

With the owner's approval the change reached the node on 2026-12-22 as an
overlay merge of `server/proof-api.mjs` through
`deploy/amo-forward-activation/helper-update-node.py`, from `90bc0c21` to
`64e048c5`. The merge started at 12:39 UTC and completed without a restore:
installed bytes
`a686b1b73206ea07449d6217cf1212e16c0b86aaacf5e01c43eea3933a6bc4e3` became the
reviewed result
`eedf5382840137c5583aceb03e814401738fc354dd52ebab4fbf1b127d6c1b79`, and the API
and indexer worker returned active after the drained restart. The receipt is
`/var/lib/proofofwork/amo-forward-settings/work-floor-display-gap-merge-20261222T123735Z.json`.
The accepted overlay list was refreshed for that one path, 106 overlays before
and after, to manifest
`e807e0a946fa9725b368254f39f40fc992ea4a4e8afc5fd50e08222c0586e88d`, with
evidence in
`/data/proofofwork-release-backups/node-work-floor-gap-receipts-20261222`. The
runtime archive that followed has SHA-256
`fd343497518c0a6ee62db45965478775ec599791ddb6c5e9b6265de292adc62e`, and release
health verified 29 of 29 archives.
`scripts/check-work-floor-display-live.mjs` passed at block 981174.
At block 981175, for 36 seconds between indexing and the published snapshot,
seven display reads answered 200 with the verified block 981174 quote while
seven fresh reads answered 503 until the exact snapshot was published.

At 23:40 UTC on 2026-12-22 the read answered 503 while blocks 981243 and 981244
were indexed. Every display read sampled between 23:40:45 and 23:41:37 UTC was
refused, first as `CANONICAL_INDEX_CATCHING_UP` and then as
`CANONICAL_SUMMARY_UNAVAILABLE`; the read was working again by 23:42:17. This
fits the close-together case above, but the stored snapshot height was not
captured, so the cause is not confirmed.

A later change gives the display view its own fixed bound,
`WORK_FLOOR_DISPLAY_MAX_LAG_BLOCKS = 2`, measured from the Bitcoin Core tip to
the stored snapshot. It applies whether the index is at the tip or still
catching up, because a second block passes through both states before the first
block's snapshot is published. The snapshot must not be newer than the index,
and the reader's hash, coherence and labeling checks are unchanged. At three
blocks the read answers 503 again. Fresh reads, other summary routes and
`POW_API_FRESH_LAST_GOOD_MAX_LAG_BLOCKS` are unchanged.

With the owner's approval it reached the node on 2026-12-23 UTC as an overlay
merge of `server/proof-api.mjs` through
`deploy/amo-forward-activation/helper-update-node.py`, from `0e76377a` to
`4344aaa2`. The merge started at 02:06 UTC and completed without a restore:
installed bytes
`d139fcf8a337310cc416d23744200cc257b6e05ab2f9b68c69261c3ac8c26ddf` became the
reviewed result
`22ea560b6db6fcc876ecbbc15039590c47e6983dc22f40c1028bb32fd2aab7fe`, and the API
and indexer worker returned active after the drained restart. The receipt is
`/var/lib/proofofwork/amo-forward-settings/work-floor-two-block-merge-20261223T010000Z.json`;
the time in its name is a label, not the start time. The list refresh, archive
and release health are recorded once under "Shared token-state builds".
`scripts/check-work-floor-display-live.mjs` passed at block 981259. The
two-block case had not been observed in production when this was recorded.

### Credit reads must name a credit or a wallet — 2026-12-29 (installed 2026-12-30)

`GET /api/v1/token` with no asset and no wallet returned every credit's whole
ledger. One such request at 16:26:17 UTC on 2026-12-29 took 19.8 seconds and
built 329,576,689 bytes. API memory rose from about 3.3 to 6.0 GB, stayed there
for about ten minutes, then fell to about 4.4 GB. Wallet and registry reads in
the same minute took up to 41 seconds. The link is likely, not proven.

The API now answers that request with 400 `TOKEN_SCOPE_REQUIRED` and the routes
to use instead, before any index, database or Core work. A blank asset counts as
no asset. An address without `wallet=1` is refused too, because the address was
only a hint and the reply was still the whole ledger. A shortened 200 reply was
rejected because a caller could take it for the complete ledger.

No page sends this request. The one repository caller is the indexer's full
ledger snapshot (`POW_INDEX_BACKFILL_STORE_LEDGER_SNAPSHOT=1`), which reads
every credit for its `all` scope. That read now sends the internal verifier
header on loopback, and the API still applies the canonical read gate to it. If
the token is missing or the API refuses the read, the snapshot stops instead of
storing an empty `all` state. The snapshot's 8 MiB storage limit is unchanged,
so a ledger of the size above cannot be stored by that job.

A public `asset=WORK` read without a wallet or `fresh=1` can still build the whole
WORK ledger, one at a time. None appears in the API log from 2026-12-23 16:00 to
2026-12-29 16:48 UTC, so its current size is unknown. With `fresh=1` the stored
summary normally answers instead, 0.9 to 1.0 MB in that log; if that summary is
unavailable, the read can fall back to the whole ledger. This change limits
neither; "WORK credit reads need a wallet or `fresh=1`" below does.

Install `scripts/backfill-proof-indexer.mjs` before or together with
`server/proof-api.mjs`; the older API ignores the extra header. After the
install, check the refusal on testnet first, because an API without this change
would build the full livenet reply:

```bash
curl -s -w '\n%{http_code}\n' "https://computer.proofofwork.me/api/v1/token?network=testnet"
```

It must print `TOKEN_SCOPE_REQUIRED` and 400. `server/unscoped-token-read.test.mjs`
runs the real request checks and the indexer's read. To roll back, restore the
previous `proof-api.mjs`; the indexer script works with either version.

The install record below has the hashes, checks and rollback.

### Credit read refusal install record — 2026-12-30 UTC

With the owner's approval, pull request 185 reached the node on 2026-12-30 UTC from
commit `77c9d1a30d48fe4f99c5573d23c757b2d4a6f98e`, through the same install tool as
the 2026-12-29 update. The owner approved up to 45,000 bytes, undo included; 24,500
were granted and 20,164 sent.

| File | Update started (UTC) | Before, SHA-256 | After, SHA-256 |
|---|---|---|---|
| `scripts/backfill-proof-indexer.mjs` | 16:04:42 | `00cfa1d8efd52b60328e4c1c633c87967f5ab0a643d495f6890cb928d2fb91b5` | `bdaac918913e53b4bfd477db9587f28674e498e16d984d7c19ccc126702b5986` |
| `server/proof-api.mjs` | 16:04:49 | `b7e4fa6a046d76b721f30d88ba502be3946cebf7866a44313598cc5b71ecc089` | `038a22f0daff98787d0b50f05de952bd72aa2bb4550eed12427231cf52fe0f9b` |

The updates carry the pull request's lines and change nothing else in the installed
files. The indexer script went first, so the API never refused an indexer that had
not learned to identify itself. The gateway, API and worker restarted once for each
file, and no restore was needed. The receipts are
`token-read-fix-indexer-20261229T000000Z.json` and
`token-read-fix-api-20261229T000000Z.json` in
`/var/lib/proofofwork/amo-forward-settings/`; the time in their names is a label. The
accepted overlay list kept its 107 overlays and moved to manifest
`fa0b4e6a5520dcbf542a252ead237e32e018d1e01e6cb97d60cf55811a24097d`, with evidence in
`/data/proofofwork-release-backups/node-token-read-fix-receipts-20261229`. The runtime
archive that followed has runtime SHA-256
`2c1a3c2795d66be84e4787ef74bee919743b2b157cd6ead239273871fea738dc` and archive
SHA-256 `38fabdae65b210ccc48b8da9a7adf6802243345b109237d79dc12484dde584f3`, and
release health verified 42 of 42 archives.

Before the install, local copies of the installed files were updated, failed on
purpose and restored, then updated and undone. Both new undo commands and the 20 API
and indexer undo commands held then each restored their earlier file. The pull
request's five tests could not run on the earlier files and passed on the updated
ones. The index recovery check passed 553 of 558 on both, with the same five
differences. The updated API, started without a database next to the earlier one,
refused the three open reads with 400 and answered the other four reads tried with a
503, as the earlier one did.

| Check | Result |
|---|---|
| `/api/v1/token?network=testnet` | 400 `TOKEN_SCOPE_REQUIRED` |
| `/api/v1/token` | 400, 354 bytes in 0.44 s; the 2026-12-29 reply was 329,576,689 bytes in 19.8 s |
| `/api/v1/token?address=x` (an address without `wallet=1`) | 400 `TOKEN_SCOPE_REQUIRED` |
| `/api/v1/token-summary?compact=1` and `/api/v1/token-history?kind=holders` | 200 |
| `/api/v1/token?asset=POWB` | 200 |
| Log page (`scripts/check-log-pending-drift-live.mjs`) | passed at block 982323: 55,917 confirmed, 16 pending |
| WORK floor display (`scripts/check-work-floor-display-live.mjs`) | passed |
| Wallet reservations (`scripts/check-wallet-reservations-live.mjs`) | passed |
| Articles (`scripts/check-publish-ssr-live.mjs`) | 34 of 34 |
| Mail (`scripts/check-mail-regressions.mjs`) | passed |
| Marketplace (`scripts/check-marketplace-regressions.mjs`) | passed |
| One-hour watch | clean to 17:08 UTC: no restart, 13 answers of 503 and no other 5xx |

The livenet read was tried only after testnet was refused, because an API without
this change would have built the full reply. The watch paused once, at 16:11 UTC, for
a log line it did not know: `Proof index token-history shadow read returned no
payload.` The API had logged the same line six times before the install.

From 16:04:49 to 17:07:30 UTC, `/api/v1/token` answered 31 reads with 200, 4 with 400
and 5 with 503. All four 400s were our own checks. The largest reply was 5,066,839
bytes, for one wallet.

API memory just before the install was 5.7 GB in use with a peak of 8.8 GB, after 24.0
hours. About an hour after the second restart it was 3.6 GB with a peak of 5.5 GB. A
restart also empties the memory, so these readings show no saving.

A public `asset=WORK` read without a wallet or `fresh=1` could still build the whole
WORK ledger until pull request 198 was installed later that day (below). The indexer's
own full read has not been exercised in production, because its ledger snapshot
(`POW_INDEX_WORKER_BACKFILL_STORE_LEDGER_SNAPSHOT`) is off there.

To roll back, send the two held undo commands, the API first and then the indexer
script, with one restart each; together they hold 4,792 bytes. The API command restores
`b7e4fa6a…` and must run before the undo of the 2026-12-29 API update. The indexer
command restores `00cfa1d8…` and must run before the undo of the 2026-12-28 indexer
update. Each command expects the file this install left in place, so undo any later
update of the same file first. Undoing only the API is enough to accept the open read
again.

### WORK credit reads need a wallet or `fresh=1` — 2026-12-30 (installed 2026-12-30)

The change above left one open read of similar cost: `GET /api/v1/token?asset=WORK`
without a wallet built the whole WORK ledger, 78 MB when last measured in September
2026. An address without `wallet=1` did the same even with `fresh=1`, because the
address skipped the stored summary.

The API now answers both with 400 `TOKEN_SCOPE_REQUIRED` and the WORK routes to use
instead, before any index, database or Core work:

- one wallet: `/api/v1/token?asset=WORK&address=:address&wallet=1`;
- current WORK state: `/api/v1/token?asset=WORK&fresh=1`, with no address;
- public data: `/api/v1/token-summary?asset=WORK&compact=1`;
- history, in pages: `/api/v1/token-history?asset=WORK&kind=:kind`.

A public `fresh=1` read is now answered only by the stored summary, about 1 MB. If
that summary is missing or behind the index, the answer is a 503 to retry (`Fresh
credit state is still catching up`) instead of the whole ledger from memory, the
index or the cache. Other credits and wallet reads are unchanged.

No page sends the refused reads: each one names a wallet or uses the summary routes.
From 2026-12-23 16:00 to 2026-12-30 17:30 UTC the API log has 32 WORK reads without a
wallet. All 32 had `fresh=1` and no address, and got 0.94 to 0.96 MB. The WORK probe
in `scripts/audit-production-surfaces.mjs` now sends `fresh=1` even when the script's
fresh setting is off. The indexer's optional full ledger snapshot also reads all of
WORK. That read now sends the internal verifier header on loopback, as its `all` read
does, and still passes the canonical read gate.

Install `scripts/backfill-proof-indexer.mjs` before or together with
`server/proof-api.mjs`. After the install, check the refusal on testnet first:

```bash
curl -s -w '\n%{http_code}\n' "https://computer.proofofwork.me/api/v1/token?network=testnet&asset=WORK"
```

It must print `TOKEN_SCOPE_REQUIRED` and 400. `server/unscoped-token-read.test.mjs`
runs the real request checks, the token route and the indexer's read. To roll back,
restore the previous `proof-api.mjs`; the indexer script works with either version.

The install record below has the hashes, checks and rollback.

### WORK read and waiting AMO buy install record — 2026-12-30 UTC

With the owner's approval, pull requests 191 and 198 reached the node together on
2026-12-30 UTC from commit `a6737e45ba2a02f871198f1368f31c487a7322f3`, through the same
install tool as the earlier updates. They went in together because both change the API
file. The owner granted 61,768 bytes: 56,962 were sent and 4,806 are held for the two
undo commands.

| File | Update started (UTC) | Before, SHA-256 | After, SHA-256 |
|---|---|---|---|
| `scripts/backfill-proof-indexer.mjs` | 18:36:44 | `c684c006bf2a8f5ae8d4fe06bebe4be000756076c6d9b6a726f0511cd9dad8b4` | `784d55881527ad58394f78b9057a81a0189cb4bcd1f303dbcb7962ab65824ac8` |
| `server/proof-api.mjs` | 18:36:51 | `038a22f0daff98787d0b50f05de952bd72aa2bb4550eed12427231cf52fe0f9b` | `7a281cd06ac031d7aed06a84efad06a11402c7686be9a30d95b0005fe96a330e` |

The indexer file gained pull request 198's change, and the API file both pull requests'
changes. Both merges used `77c9d1a30d48fe4f99c5573d23c757b2d4a6f98e` as their base. The
gateway, API and worker restarted once for each file, the last time at 18:36:52 UTC, and
no restore was needed. The receipts are `work-ledger-read-indexer-20261230T000000Z.json`
and `work-ledger-read-api-20261230T000000Z.json` in
`/var/lib/proofofwork/amo-forward-settings/`; the time in their names is a label. The
accepted overlay list kept its 107 overlays and moved to manifest
`d08f1c6b77de7afe5ea9f1c52004bbddf7a529ac7943941883e2a2cfd1ca8b4e`, with evidence in
`/data/proofofwork-release-backups/node-work-ledger-read-receipts-20261230`. The runtime
archive that followed has runtime SHA-256
`0124f8a496c6284305ea81fb436c67638ebbbd12b35b45ed3161851bf1a76009` and archive
SHA-256 `4689be73f556d8f187bd909cdfc82e980cba23a2241eded1c0a782092daf02dc`, and
release health verified 44 of 44 archives. The node's source checkout is at the commit
above, which is on `main`.

Before the install, a local copy of the installed files was updated, failed on purpose
and restored, then updated and undone. The two new undo commands and the 23 held then
each restored their earlier file. On the earlier files, 3 of the 7 waiting AMO tests
failed and the WORK read tests could not load; on the updated ones all 7 and all 8
passed. Of 116 checks run on both, 101 passed on the updated files, and the other 15 did
no better on the earlier ones.

| Check | Result |
|---|---|
| `/api/v1/token?asset=WORK` on testnet, then on livenet | 400 `TOKEN_SCOPE_REQUIRED`, 404 bytes each |
| The same with an address but no `wallet=1`, with and without `fresh=1` | 400 `TOKEN_SCOPE_REQUIRED` |
| `/api/v1/token` with no asset | 400 `TOKEN_SCOPE_REQUIRED` |
| `/api/v1/token?asset=WORK&fresh=1` | 200, 959,800 bytes |
| WORK for one wallet, `/api/v1/token-summary?asset=WORK&compact=1` and `/api/v1/token-history?asset=WORK&kind=transfers` | 200 |
| Log page (`scripts/check-log-pending-drift-live.mjs`) | passed at block 982337: 55,934 confirmed, 4 pending |
| WORK floor display (`scripts/check-work-floor-display-live.mjs`) | passed |
| Wallet reservations (`scripts/check-wallet-reservations-live.mjs`) | passed |
| Articles (`scripts/check-publish-ssr-live.mjs`) | 34 of 34 |
| Mail (`scripts/check-mail-regressions.mjs`) | passed |
| Marketplace (`scripts/check-marketplace-regressions.mjs`) | passed |
| One-hour watch | clean, 18:37 to 19:37 UTC, but not in one run: it stopped at 18:47 and resumed at 18:50 (below). No restart; 7 of 612 answers were 503 pauses and there was no other server error |

The watch stopped for three API log lines it did not know. A test read of token history
by another session had started a rebuild of the whole ledger. The read answered 200
after 35.9 seconds. The rebuild ran on until 18:47:42 UTC and failed on the invalid
Inception bond `b00b9451…` of block 963782, and API memory rose from 2.6 to 4.9 GB.
Every function on that path is the same in both API files, so the install did not cause
it and does not repair it.

By 19:37 UTC the updated indexer had stored the new blocks 982338 to 982345.

No WORK sale or delist has confirmed since the install and no refusal was logged, so
pull request 191 has not been seen on a live sale. Before the install, a real buy did
meet the fault: `3ed71237a57ed35ff37492fa87e5874dae90f72960b6a891c196e3514a8a19a6` was
logged as `WORK_AMO_V8_PENDING_REJECTED` six times between 17:51:05 and 18:13:47 UTC,
then confirmed as a valid sale in block 982337.

API memory just before the install was 3.9 GB in use with a peak of 6.7 GB, after 1.4
hours. At the end of the watch it was 3.3 GB with a peak of 5.4 GB. A restart also
empties the memory, so these readings show no saving.

To roll back, send the held API undo command: it restores `038a22f0…` with one restart
and takes both changes out. The indexer undo restores `c684c006…`, also with one restart,
and is needed only before undoing the same-block List repair. Together they hold 4,806
bytes. Each command expects the file this install left in place, so undo any later
update of the same file first.

### Credit history reads never rebuild the ledger — 2026-12-30 (installed 2026-12-30)

The stored index answers most `/api/v1/token-history` reads. The ones it cannot answer
fell back to the credit read, and a fresh one asked for a rebuild of the whole ledger.
The read stopped waiting after 8 to 12 seconds and answered from stored data, but the
rebuild ran on. On 2026-12-30 one such read took 35.9 seconds, kept a rebuild running
for about two minutes and raised API memory from 2.6 to 4.9 GB. The rebuild then failed
on an invalid Inception bond.

A history read now uses only what is stored: the index, or the stored ledger if it is at
the tip. If neither is current, it does what it did after a failed rebuild: it answers
from the API's cached credit state, or with a 503 to retry if there is none. It no longer
waits for a rebuild or starts one. The Log's WORK transaction search uses the same
function, so it starts none either. Paging and the preview flags are unchanged.

Only `server/proof-api.mjs` changes at run time.
`server/token-history-stored-ledger.test.mjs` runs the real history read, credit read
and ledger refresh for nine kinds of history and five credits, and counts rebuilds. To
roll back, restore the previous `proof-api.mjs`. The install record below has
the hashes, checks and rollback.

### Sales history pages come from the index — 2026-12-30 (installed 2026-12-30)

`GET /api/v1/token-history?kind=sales` was the one market history page the index did
not answer: its list of kinds read from the event table left `sales` out, and the
stored history snapshot it fell back to is no longer kept. The API then answered from
the ledger, and a plain read took about 14 s on 2026-12-30.

The index now answers `sales` pages from the event table, as it already does for
`market-sales`, `closed-listings` and `market-log`. The page also carries the block
hash it was read at. Reads by transaction and stored cursors keep their paths.

The event table keeps each WORK amount in the form it was stored in, so the page puts
every WORK sale in the current form, as the ledger does. On 2026-12-30 the 155 sales
from the ledger and from the event rows with this step had the same order and the same
fields, except the `creditAmountMoved` group. The ledger page left that group at 0 on
69 WORK sales; the index page gives the exact amount. No site page reads that group or
requests plain `kind=sales`, so only direct API readers see the difference.

Only `server/db/proof-index-reader.mjs` changes at run time.
`server/sales-history-index-read.test.mjs` runs the real reader function over a stub of
its event-table query. To roll back, restore the previous `proof-index-reader.mjs`.
The install record below has the hashes, checks and rollback.

### Credit history read install record — 2026-12-30 UTC

With the owner's approval, pull requests 201 and 202 reached the node together on
2026-12-30 UTC from commit `7f8fcce93614661edc2e6bc600a50ae9ba91e888`, through the same
install tool as the earlier updates. The owner granted 30,316 bytes: 25,539 were sent
and 4,777 are held for the two undo commands.

| File | Update started (UTC) | Before, SHA-256 | After, SHA-256 |
|---|---|---|---|
| `server/proof-api.mjs` | 21:58:21 | `7a281cd06ac031d7aed06a84efad06a11402c7686be9a30d95b0005fe96a330e` | `0497c1b40b3fc86b230995ddf403c951d67b824fbc4bea3887bf859c89b234fa` |
| `server/db/proof-index-reader.mjs` | 22:02:32 | `d91d051cd7ece1cc16ba9142898c70d1564d16a1ae64109e9262a2a9c607b078` | `3ace439b872754f532a7e474d6b4ef63d347d7b9c43095cd1830a2a9908ca5fb` |

The API file gained pull request 201's change and the reader file pull request 202's.
Both merges used `a6737e45ba2a02f871198f1368f31c487a7322f3` as their base, and each
changes exactly the lines its pull request changed. The gateway, API and worker
restarted once for each file, and no restore was needed. The install ended at 22:03:12
UTC. The receipts are `history-read-api-20261230T000000Z.json` and
`history-read-reader-20261230T000000Z.json` in
`/var/lib/proofofwork/amo-forward-settings/`; the time in their names is a label. The
accepted overlay list kept its 107 overlays and moved to manifest
`fbd05320204b9461cfd5ce9ae5caef6efc55ddb5957c81d4cf6d59ffa6fa8c6d`, with evidence in
`/data/proofofwork-release-backups/node-history-read-receipts-20261230`. The runtime
archive that followed has runtime SHA-256
`497e4dd6af0f8bca655bf35baebdf56b7e1459a411c4b3b40a448ed86915536d` and archive SHA-256
`c6b6f7e4b0c2901f28494d241ddd97dfd107ca9375576790dbcf26add3f30b0d`, and release health
verified 45 of 45 archives. The node's source checkout is at the commit above, which is
on `main`.

Before the install, 38 rehearsal cases passed, among them every step failing or giving a
wrong answer. The two new undo commands and the 25 held then each restored their earlier
file. Of 118 checks run on the files before and after, 103 passed on the updated files.
The other 15 failed the same way on the earlier ones. The new tests of both pull
requests failed on the earlier files and passed on the updated ones.

The install paused from 21:59:02 to 22:02:25 UTC, between the two files. Its live check
expected two forms of the sales page to be equal, but before pull request 202 they
differ in the `creditAmountMoved` group on 69 sales, with the earlier API file too. The
expectation was wrong, not the update. The rest of the check was clean, so the install
went on with the reader file.

| Check | Result |
|---|---|
| A history read that could start a ledger rebuild before, with only the API file in | 200 in 21.1 s, and no rebuild line in the API log more than 200 seconds later |
| Plain `kind=sales` page, all 155 sales, before the install and with only the API file in | 12.6 and 13.2 s |
| The same page with both files in | 1.8 s, then eight more reads: seven from 1.8 to 2.8 s and one of 7.2 s (below) |
| Its rows against the page before | same 155 sales and order; only the `creditAmountMoved` group changed, on 69 rows, and it equals `amount` on all 155 |
| WORK credit reads | as after pull request 198: 400 `TOKEN_SCOPE_REQUIRED` without a wallet, 200 for one wallet and for the stored summary |
| Log page (`scripts/check-log-pending-drift-live.mjs`) | passed at block 982363: 55,934 confirmed, 261 pending |
| WORK floor display (`scripts/check-work-floor-display-live.mjs`) | passed |
| Wallet reservations (`scripts/check-wallet-reservations-live.mjs`) | passed |
| Articles (`scripts/check-publish-ssr-live.mjs`) | 34 of 34 |
| Mail (`scripts/check-mail-regressions.mjs`) | passed |
| Marketplace (`scripts/check-marketplace-regressions.mjs`) | passed |
| One-hour watch | clean, 22:03 to 23:03 UTC, 13 readings: no restart and no ledger rebuild line; 5 of 510 answers were 503 pauses and there was no other server error; blocks 982364 to 982371 stored |

The API worked on the 7.2 s read for only 0.9 s. It was busy with other requests at
22:09 UTC and logged nothing for almost six seconds while that read waited.

API memory just before the install was 5.2 GB in use with a peak of 7.1 GB, after 3.4
hours. Between the two files it was 4.4 GB with a peak of 5.2 GB, four minutes after a
restart. From five minutes into the watch it read 2.6 to 4.9 GB, with a peak of 5.1 GB.
A restart also empties the memory, so these readings show no saving.

To roll back, send the held undo commands. The API undo restores `7a281cd0…` and the
history reads can start rebuilds again; the reader undo restores `d91d051c…` and the
sales page goes back to the ledger. Each takes one restart, and neither needs the other.
Together they hold 4,777 bytes. Each command expects the file this install left in
place, so undo any later update of the same file first.

### Expired wallet replies leave the API's memory (2026-12-28; installed 2026-12-28 UTC)

The API keeps each finished wallet credit reply (`wallet=1`) for 10 seconds, so
that a repeated read does not rebuild it. An expired reply was removed only when
the same key was read again. For a current read the key includes the block, so
after a new block nothing asked for the old key, and the reply stayed until 300
newer ones pushed it out.

Storing a reply now first removes every expired one. How long a reply may be
reused, the 300-entry limit, the key and all proof, Core and mempool checks are
unchanged, so no answer changes. The last few replies stay until the next
wallet read stores one.

The large replies are about 6.6 MB of JSON. Replaying about 30 hours of API log
entries up to 2026-12-28 12:44 UTC gave an estimate of 0.9 to 1.1 GB of held
JSON, of which at most 28 MB could still be used. The log does not name wallets,
so reply sizes stood in for them, and the size in memory was not measured on the
node. This cache was not shown to cause the API's memory peaks.

The install and the memory reading are in "Log and wallet reply install record —
2026-12-28 UTC".
`server/wallet-scoped-token-cache.test.mjs` runs the two cache functions from
`proof-api.mjs`. To roll back, restore the previous `proof-api.mjs`.

### Summary responses answered while one refresh runs (2026-12-26; installed 2026-12-27 UTC)

The non-fresh `work-summary` and `marketplace-summary` responses are cached for
15 seconds with no stale window, so the first reader after each expiry waits
for a full rebuild. Twenty-eight public reads on 2026-12-26 across blocks
981719 and 981720 measured 0.45 to 0.83 seconds for a cached answer and 3.3 to
9.1 seconds for a rebuilt one, and every rebuild within a block returned the
same snapshot id. A node log window from 2026-12-23 UTC attributes most of a
rebuild to waiting on SQL. These are samples, not a load test.

The change lets a `compact=1` response be answered again while one refresh
runs, only when every condition holds: it was built as an exact-tip, coherent,
ready summary; it is younger than `SUMMARY_SERVE_WHILE_REFRESHING_MAX_AGE_MS`
(default and ceiling 60,000, counted from the build; zero or an unreadable
value disables it); and the request's own canonical read gate is at the Bitcoin
Core tip with a covering summary snapshot on the same block hash, height and
stored snapshot id as when the response was built. The reply carries
`X-PoW-Cache: STALE`. A new block, a republished snapshot, a last-good
response, a gate off the tip or the age bound each restore the existing
wait-for-build path. A failed refresh leaves the settled response in place
until its bound and is logged. `fresh=1` reads, the general stale window of
zero and every other route are unchanged, the full (non-compact) reads change
only as the last paragraph of this section describes, and the number of
rebuilds does not rise. The gap between a block and its published snapshot is
not shorter.

The rule lives in `server/summary-serve-while-refreshing.mjs` and is covered by
`server/summary-serve-while-refreshing.test.mjs`. After an install,
`scripts/check-summary-serve-while-refreshing-live.mjs` reads both routes, waits
16 seconds and requires a second answer on the same tip without a rebuild wait;
it fails until the API is installed.

The node's one-file update lists this file as create-only. It was created
first, which restarted nothing, and the `proof-api.mjs` merge that imports it
followed. Rolling the API back leaves the file in place, unused.

The same change closes a gap in `cachedJsonResponse`. While a rebuild was in
flight, the function kept the previous body beside it and marked it current, so
another reader of that key received it as a `HIT`, whatever its age and with no
tip check. A regression test reproduced this before the fix; it was not
observed on the node. A caller with no stale window, which is both summary
routes in compact and full form, now keeps no previous body beside the build,
and readers arriving meanwhile join it and receive its result or its failure.
This part does not depend on the setting. `cachedPayload` has a similar shape
and was not examined.

### Wallet fallback checkpoints and reserved listing coins (2026-12-22)

A wallet read (`wallet=1`) normally comes from one verified database snapshot.
When that snapshot runs out of time, a non-fresh read is rebuilt from a broader
stored credit state and patched with current balances. The patch raised
`indexedThroughBlock` to the current block but kept the old hash, sales and
closed listings. One observed WORK reply claimed block 981174 with the hash of
block 968702 and lacked three later sales; its balance and active listings were
current. From 2026-12-17 to 2026-12-22, 60 of about 5,100 successful non-fresh
wallet reads took this path. The logs do not show how old each reply was.

The API now checks the stored state's height and hash together against Bitcoin
Core before patching it. A mismatch, a missing value, an unreachable Core or a
lag beyond `POW_INDEX_CONFIRMED_READ_MAX_LAG_BLOCKS` returns 503
`CANONICAL_WALLET_INDEX_UNAVAILABLE`. Adding holder rows no longer changes the
checkpoint of the payload they join. Verified snapshot replies are unchanged.

Boost used to treat a failed or unverified registry or wallet read as "no coins
reserved". It now needs a complete registry reply and an authoritative wallet
reply, tries each up to three times, and otherwise stops the payment. The last
wallet try accepts the verified non-fresh reply. Node broadcast still refuses to
spend an active credit listing's ticket coin without its matching action, but
that check does not cover PowID listings, so this client check protects their
coins. Code, Jobs, Pay and Permission call the same helper after their own strict
reads. Mail sends and other Computer payments that fall back to a non-fresh
wallet listing read now stop when the API refuses it.

The Boost part reached production on 2026-12-22 in release
`835bd2326e2c-20261222T202214Z`. The snapshot time-outs themselves are not fixed, so some wallet
reads that returned old data now fail.

With the owner's approval the API part reached the node on 2026-12-22 as an
overlay merge of `server/proof-api.mjs` through
`deploy/amo-forward-activation/helper-update-node.py`, from `64e048c5` to
`0e76377a`. The merge started at 14:37 UTC and completed without a restore:
installed bytes
`eedf5382840137c5583aceb03e814401738fc354dd52ebab4fbf1b127d6c1b79` became the
reviewed result
`d139fcf8a337310cc416d23744200cc257b6e05ab2f9b68c69261c3ac8c26ddf`, and the API
and indexer worker returned active after the drained restart. The receipt is
`/var/lib/proofofwork/amo-forward-settings/wallet-fallback-checkpoint-merge-20261222T150000Z.json`;
the time in its name is a label, not the start time. The accepted overlay list
was refreshed for that one path, 106 overlays before and after, to manifest
`bdb39ad2e745b89f91df4d3a3385e53cb95090309f41926ccec90ca2a33c783b`, with
evidence in
`/data/proofofwork-release-backups/node-wallet-fallback-receipts-20261222`. The
runtime archive that followed has SHA-256
`da2972cbb600a2c5f143a553443cb1b90f4754924f380498dd3abf64dffb9640`, and release
health verified 30 of 30 archives.

The node sets the lag bound to 6 blocks, so a stored state up to six blocks old
can still be served, labeled with its own block.
`scripts/check-wallet-reservations-live.mjs` passed at block 981184. No wallet
read had taken the fallback path when this was recorded, so the refusal has not
been observed in production. When it happens, the API log shows
`Rejected wallet fallback state`.

## UI staging working-file cleanup — 2026-12-15

The UI host cannot admit another release as it stands. On 2026-12-15 the root
disk had 9.48 GB free against the 8 GiB plus 64 MiB floor, and
`/var/tmp/proofofwork-deploy` held 7.56 GB of its 8 GiB budget. The last
release plan needed about 1.39 GB of root space and 1.28 GB of staging.

`deploy/ui-retention/scratch_working_files.py` repeats the cleanup the owner
approved on 2026-12-11, as a reviewed file with a fixed scope. It covers the
source checkouts and surface bundles of `dfc6a98a4de6-20261211T041635Z` and
`bffb1db58e8a-20261210T095302Z`, which are neither live nor rollback. It
removes working files only. Every folder, each checkout's `.git` data, files
with `receipt` in their path, and all sibling receipts, plans and timestamp
records stay. The managed archives and rollback roots of both releases are
outside its reach and remain under the 12 December hold.

`inventory` and `check` only read. `apply` removes, after all of these pass
under the deployment lock:

- The installed retention controller verifies the live and rollback releases
  (`0b5182fbb954` over `a2f7de9792d6`) before and after, and the lifecycle
  state is complete with nothing pending.
- No target is individually held, and no process, unit, configuration file or
  web-root link names one.
- Each checkout is at its pinned commit and tree, its tracked files equal that
  tree, and its `node_modules` matches the dependency fingerprint recorded in
  the release manifest.
- Each surface file equals the member of the same path in the managed release
  archive kept on the host, and hard links stay inside the bundle.
- Each tree matches its pinned content hash, entry count and root inode, and
  its stream receipt.

The run writes its metadata, an intent, per-tree progress and a completion
receipt under `cleanup-evidence/ui-scratch-working-files-20261215-two-releases-v1`
and refuses to run again once that folder exists. The read-only inventory on
2026-12-15 measured 729,538,560 bytes to free. Checkout files can be restored
on the host with `git checkout -- .` and `npm ci`; surface files can be
restored from the managed archive. Original inodes and change times are not
restorable. Running `check` or `apply` on the host needs an owner decision at
action time. Offline test: `python3 -I -B deploy/ui-retention/check-scratch-working-files.test.py`.

The owner approved the run and it completed on 2026-12-15, removing 24,260 files
and 729,538,560 bytes. That version of the tool is in commit `416c2c1e`.

### Second scope: six source checkouts — 2026-12-17

After release `416c2c1e5d99` the root disk had 10.26 GB free, below the 10 GiB
storage alarm. Removing finished repository clones and the package cache raised
it to 11.23 GB. The warning level is 12 GiB, and the last release plan needed
about 1.39 GB of root space.

The tool now has one new fixed scope, the staging source checkouts of
`c3969c39c2b2`, `1042efea2aa1`, `c22e585baa9d`, `2084747c3f8c`, `9b202c66062b`
and `a2f7de9792d6`. None is live or rollback. The same files stay as before:
every folder, `.git` data, files with `receipt` in their path and all sibling
receipts. Surface bundles are no longer in scope, because the managed archives
they would be compared with are retired. The 12 December hold is unaffected.

The checks differ from the first scope in two ways:

- The live and rollback pair is `416c2c1e5d99` over `0b5182fbb954`.
- The rollback roots that held these releases' manifests are retired. Commit,
  tree and dependency fingerprint are instead checked against the sealed
  admission record under `cleanup-evidence` that names each release, pinned by
  SHA-256. `c3969c39c2b2` and `1042efea2aa1` have an older dependency set.

The read-only inventory on 2026-12-17 measured 1,828,384,768 bytes to free in
55,893 files. Evidence goes to
`cleanup-evidence/ui-scratch-working-files-20261217-six-checkouts-v1`. Every
commit is on GitHub `main`, so a checkout can be restored with
`git checkout -- .` and `npm ci`. The first host `check` on 2026-12-17 stopped
at the boot-log guard described in the next section, before it read any of the
six checkouts. The repaired package was installed the same day, and commit
`e660236c` moved the tool's configuration pin to it.

The owner then approved `check` and `apply`, and both passed on 2026-12-17.
`apply` finished at 15:40 EST and removed 55,893 files and 1,828,384,768 bytes.
Free root space rose from 11.23 GB to 13.05 GB, which cleared the 12 GiB
warning. Folders, `.git` data and receipts stayed, and the live and rollback
releases verified again afterward. The `completed.json` receipt in that evidence
folder has SHA-256
`943023281d9d48a7e56c089e9c56ec7fa876f8015a32d5e8b6f7858b00cb3fa8`. This scope
is finished: `apply` refuses to run again while its evidence folder exists, and
any new scope needs its own review and owner decision.

### Third scope: the `0b5182fbb954` source checkout — applied 2026-12-19

The first V7 release retired `0b5182fbb954-20261212T022750Z`, so its staging
source checkout is no longer live or rollback. The tool's fixed scope is now
that one checkout. The same files stay as before. Its surfaces
bundle is out of scope, because the managed archive it would be compared with
is retired.

Only pins changed from the second scope:

- The live and rollback pair is `f130a5bf7ce2` over `416c2c1e5d99`.
- The configuration pin is the package installed for the V7 release,
  `a87d7ebd6326a2a85ca7e12e47978623f087144f86c34de5455a0ff49cf2844e`. The tool
  loads that installed package, so this scope needs no package install.
- Commit, tree and dependency fingerprint are checked against the sealed
  `416c2c1e5d99` release admission record, SHA-256
  `a8ba1d95bdc17633edc9d1fa9aed2693b2cd60ae0e34c262ffee551c5bf6422e`.

The read-only `inventory` on 2026-12-19 measured 311,332,864 bytes to free in
9,812 files, with 37 receipt-named files kept, and derived the pins: 10,322
entries, content hash
`0a3d2772e032951a76645c6ffe57aa2979e14068e675e3be2a80ffeae146c148`. Evidence
goes to `cleanup-evidence/ui-scratch-working-files-20261219-0b5182fb-checkout-v1`.
The commit is on GitHub `main`, so the checkout can be restored with
`git checkout -- .` and `npm ci`.

The owner approved `check` and `apply`, and both passed on 2026-12-19 from
commit `84522841`. `apply` ran from 04:14 to 04:16 UTC and removed 9,812 files
and 311,332,864 bytes. Free root space rose from 11.52 GiB to 11.81 GiB, which
is still below the 12 GiB warning. Folders, `.git` data and receipts stayed,
and the live and rollback releases verified again afterward. The
`completed.json` receipt in that evidence folder has SHA-256
`3ab429071749276e76c1e7045b94f8cce389dc37b55d0236f8ff6845c2fe16fe`. This scope
is finished, and any new scope needs its own review and owner decision.

The first `check` refused with a live reference in a process command line. The
remote shell that started it also named the checkout path in a later command.
Start the tool from a command that does not contain a selected path.

### Fourth scope: four source checkouts — 2026-12-29

On 2026-12-29 `/var/tmp/proofofwork-deploy` held 7,381,860,352 bytes of its 8 GiB
budget. The last release plan reserved 1,313,976,320 bytes of staging, about
106 MB more than was left, so the next release would be refused before upload.

The tool's fixed scope is now the staging source checkouts of
`416c2c1e5d99-20261215T221008Z`, `f130a5bf7ce2-20261218T212737Z`,
`6975e2c9e105-20261220T041546Z` and `835bd2326e2c-20261222T202214Z`. None is live
or rollback once the rotation of release `71967d1811bb` has completed, and the tool
refuses until it has. The same files stay as before, and surface bundles stay out
of scope. From the third scope, only the pins changed, and the evidence record's
`scope` line now lists the releases in scope instead of naming one by hand:

- The live and rollback pair is `71967d1811bb` over `0b476bf0869e`.
- The configuration pin is the package installed on 2026-12-27,
  `072ae711a9e8fb62802cf4ca1a294ac1534f6c892bc82c7f206d2feadc330b22`. Run this
  scope before the next retention package install, which changes that file.
- Each checkout's commit, tree and dependency fingerprint is checked against the
  sealed admission record of the release that followed it.

The read-only `inventory` on 2026-12-29 measured 1,246,543,872 bytes to free in
39,344 files, with 37 receipt-named files kept in each checkout, and derived the
pins. Evidence goes to
`cleanup-evidence/ui-scratch-working-files-20261229-four-checkouts-v1`. Every
commit is on GitHub `main`, so a checkout can be restored with
`git checkout -- .` and `npm ci`. The owner approved this scope on 2026-12-29.

It ran the same day, 19:05 to 19:10 UTC, after the rotation completed and before
the next retention package install. The fresh `inventory` matched the pins, and
`apply` freed 39,344 files and 1,246,543,872 bytes. The staging area went from
7,381,860,352 to 6,135,316,480 bytes. Receipt
`00a150dd4678bcfbaed34c03334093e1db265edb76c09e65a01d564306252b41`.

## Never-published release archives — applied 2026-12-20

On 2026-12-20 the UI host's root disk had 11,916,820,480 bytes free, below the
12 GiB warning and about 1.1 GiB above the 10 GiB reserve. Both storage
monitors reported the warning. A read-only review found eleven release
archives in `/var/backups/proofofwork-ui/releases/` that the retention
lifecycle will never retire, because it only retires admitted releases and
these were never admitted. Each has a `.sha256` file and a transfer record but
no `.provenance` file, no admission record and no rollback root. They hold
3,656,794,112 allocated bytes.

None was ever live:

- `1a7aebed17db-20261009T190202Z` and `3cfc794a6d9d-20261014T025158Z` reached
  the publisher and failed with exit code 1. Their `recovery-publish-*-initial`
  folders hold the logs and receipts.
- `56da86069b00-20261123T214728Z`, `31d335e99ad8-20261124T032904Z` and
  `5058d1b7f1be-20261124T130342Z` were staged on 23 and 24 November and have
  no publish folder. The `56da86069b00` cutover preflight stopped before
  switching production.
- `5b9d16a6bd01-20261128T002402Z`, `11c8fbd994b7-20261128T043308Z`,
  `af40a18e41fd-20261128T094351Z`, `eb1c7b45063c-20261129T002239Z` and
  `e60f04e4980d-20261129T232248Z` were staged under the `amo-250k` attempt and
  have no publish folder.
- `da08691a1275-20261211T180418Z` was staged on 11 December and has no publish
  folder.

Every commit is on GitHub `main`. On 2026-12-20 the lifecycle configuration,
its state and the admission index named none of the eleven, and the completed
status read listed none as held. The archives of `bffb1db58e8a` and
`dfc6a98a4de6` are a different case: they are admitted and stay under the
12 December preservation hold.

`deploy/ui-retention/unadmitted_archive_retirement.py` is a one-time tool with
that fixed scope. It removes the eleven `.tgz` files only. Each `.sha256` file,
each `transport-evidence/RELEASE/incoming-receipt.json`, the empty
`.proofofwork-ui-archive-*` workspace folders, the two failed publish folders
and everything in `/var/tmp/proofofwork-deploy` stay. It is not release
pruning and does not change the lifecycle configuration, state or index.

`inventory` reads the archives without the lifecycle or the lock. `check`
runs every guard and removes nothing. `apply` removes, after all of these pass
under the deployment lock:

- The installed retention controller verifies the live and rollback releases
  (`6975e2c9e105` over `f130a5bf7ce2`) before and after, and the lifecycle
  state is complete with nothing pending. The tool loads the installed
  package, configuration SHA-256
  `ceea8c1a6d5abb03bad95f8223323a6c5150e68235602cd9b378ea59939258a3`, so it
  needs no package install.
- Each archive is a root-owned regular file with mode 0644 and one link, at
  its pinned size and inode. Its SHA-256 equals the pin and the content of its
  `.sha256` file.
- No archive has a `.provenance` file. The lifecycle configuration, state and
  admission index name none of the releases.
- Each transfer record matches its pinned SHA-256 and names the same release,
  commit and tree.
- No archive is held by name. The archive folder itself is a held container,
  which the stock boundary check permits for a candidate inside it.
- No process, unit, configuration file or web-root link names an archive.

After each removal the tool confirms the removed name was the verified file,
and that the checksum file and transfer record are unchanged. At the end the
folder must hold exactly its earlier members less the eleven. Evidence goes to
`cleanup-evidence/unadmitted-archive-retirement-20261220-v1`: metadata, an
intent, a started and a completed record per archive, and `completed.json`.
`apply` refuses to run again once that folder exists. An interrupted run
writes `interrupted.json` and stops; inspect the folder and the records
before deciding anything further.

An archive can be rebuilt from its commit, but the rebuilt file would not be
the same bytes. Running `inventory`, `check` or `apply` on the host needs an
owner decision at action time. Offline test:
`python3 -I -B deploy/ui-retention/check-unadmitted-archive-retirement.test.py`.

The owner approved `inventory`, `check` and `apply`, and all three passed on
2026-12-20 from commit `5d2ecdee`, tool SHA-256
`75bd4df62d2677db2156aaa12a1bbecbc69239c53eeaf0bfd3755fee9b035e49`. `check`
took under two minutes and the stock held-boundary check accepted all eleven.
`apply` ran from 18:08 to 18:11 UTC and removed eleven archives and
3,656,794,112 allocated bytes. Free root space rose from 11,915,706,368 to
15,572,340,736 bytes, which cleared the 12 GiB warning; both storage monitors
then reported `ok`. The eleven checksum files and transfer records stayed, the
releases folder kept its other seven archives, and the live and rollback
releases verified again afterward. The `completed.json` receipt in the
evidence folder has SHA-256
`4faea14f69fdb2e3b0728128bfb88bdbf8b18c3f9d759d48e30db96acd8702d6`. This scope
is finished: `apply` refuses to run again while its evidence folder exists, and
any new scope needs its own review and owner decision.

The leftover staging copies of five of these releases in
`/var/tmp/proofofwork-deploy`, the four July and August pre-release archives
and the `416c2c1e5d99` checkout working files were outside this scope and
remain.

## Boot-log guard repair — 2026-12-17

An automatic `rsyslog` update ran `dmesg.service` again on 2026-12-12 at 01:26
EST. While systemd still held the result of that run's `savelog` step, the
15 December cleanup and the `416c2c1e5d99` release both passed the guard. A
systemd reload during automatic updates on 2026-12-17 at 01:17 EST cleared the
result. The guard then refused with `Unrecognized historical Ubuntu boot log
interval`, because it knew only earlier runs. The installed retention
controller calls the same guard, so publication and retention steps are
expected to refuse as well until the package is upgraded.

This is the case repaired on 10 December for the 8 December run, described
under "Browser Phase 1 publication retention repair". The
`pow-ui-boot-reexecution-attestation-v2` pins the 12 December run instead: its
PID 1 records, the identities and change times of the four held logs, the
rotation controls, and the sealed completion of the `416c2c1e5d99` cycle at
revision 440, which ran the guard while the direct result was available. Only
the newest run in a boot can match, so the new pins replace the 8 December
ones. The cleared fields are not reconstructed, and the held logs and their
configuration are not changed.

Version 2 also handles journal expiry. This host keeps its journal for seven
days, and version 1 needed the live PID 1 records on every check. Version 2
accepts missing records only when the oldest PID 1 record still kept for this
boot is newer than the last pinned one. Partial or changed records are refused
at any age, and the sealed files are verified every time.

The installer option is unchanged: `plan-upgrade-complete
--reconcile-boot-reexecution`, bound to the exact completed state, config and
package. The storage verifier and the policy hash allowlist must change; the
installer itself may, and no other package file can.

The repaired package was installed on 2026-12-17 from commit `6ff85548`:
package `04cb13120890…`, configuration SHA-256
`427c7343dbbe1fbd8cfcfde73d20505d851752e2c65ab10a759ee6ace08fcfe4`, state
revision 442. The previous package and copies of the prior configuration and
state stay under `cleanup-evidence`. The live pair did not change.

The repair covered this one run. The lasting check below replaced it later the
same day, so a further `dmesg.service` run no longer needs a new pin. It
grants no installation, publication or deletion authority.

### Lasting boot-log check — installed 2026-12-17

`rsyslog` updates rerun `dmesg.service`, and four runs happened between 1 and
12 December, so pinning single runs does not last. The guard from commit
`bae7c6c2` no longer recognizes individual runs. While systemd still holds the `savelog` exit
status, the guard reads it as before. Once a reload has dropped it, the guard
proves the rotation from the four held files:

- All four changed inside the service run, in `savelog`'s order: `.2.gz`,
  `.1.gz`, `.0`, then the new `dmesg`.
- The new `dmesg` was written during the run. The other three were written
  before it, each older than the one ahead of it.
- None is absent, is not a regular file, or has a second hard link.

The service definition, `savelog` hash and arguments, successful main command,
run interval, device, mode, owner and group are checked as before. The recorded
1, 8 and 12 December runs all pass. With the pinned `savelog`, every simulated
skipped, failed or killed rotation is refused, including failed compression and
failed renames, for which `savelog` itself still exits 0.

A changed `savelog` or `dmesg.service` still stops for review, and a check
during a rotation refuses and can be repeated. The older attestations stay for
the installer options that cite them. The guard model, its recorded values and
the held files do not change. It reached the host in the `74af3014` package
described below, through the ordinary `plan-upgrade-complete`. This grants no
installation, publication or deletion authority.

### Package chain limit — failed install and restore, 2026-12-17

The first install of the lasting boot-log check (commit `bae7c6c2`, package
`b1b72f16f4b78f48ebcfaa35f665d08a8f91a6cea9d07d42f9e587c50c52af24`) switched the
config and state to revision 444 at about 23:20 UTC and then failed its own
verification with `Retirement package upgrade chain exceeds bound`. The
retirement verifier allowed 16 package states ahead of the pinned 343 recovery.
The install earlier that day (commit `6ff85548`, revision 442) was the 16th, and
the read-only plan did not test the bound. The live site was not affected.

With the owner's approval the two files were put back at 23:33 UTC under the
deployment lock from the failed journal's `prior-config.json` and
`prior-state.json`: config
`427c7343dbbe1fbd8cfcfde73d20505d851752e2c65ab10a759ee6ace08fcfe4` and state
`dcd4a9ceb76c8ee149124463d151ddff62598c2e6c2d11bb25add96dc5ac9fa4`, revision 442.
A full `plan-upgrade-complete` review of the restored state then passed. Copies
of the two replaced files and a receipt are in
`cleanup-evidence/ui-retention-upgrade-reversal-b1b72f16f4b7-20261217`. The
unused package and its journal with `verification-failed.json` stay as evidence;
a later install has a different package hash and does not read them.

The successor, commit `74af3014`:

- `PACKAGE_CHAIN_LIMIT` in `deploy/ui-retention/retirement_receipt.py` is 64. It
  counts the package states ahead of the 343 recovery. A walk that reaches the
  original config without that recovery keeps the first bound of 16
  (`ORIGIN_DIRECT_LIMIT`), so the unsealed 341 state is refused as before.
- `plan-upgrade-complete` and `plan-upgrade-publication-preserved` make a second
  read-only call, `upgrade-capacity`. On the host the new package's verifier
  walks the installed chain with one place held back, and the plan prints
  `packageChain` with `limit`, `used` and `remaining`. With no place left it
  refuses with `Retirement package upgrade chain has no room for another
  package`. `upgrade` repeats the check under the lock before it writes anything.
- Run read-only against the host on 2026-12-17 before the commit, the check
  reported 16 of 64 used, refused with the limit set to 16, and the verifier
  accepted the saved 17-state revision 444.

With the owner's approval the successor was installed on 2026-12-18 between
02:18 and 02:55 UTC from a plan that reported `packageChain` 16 of 64 used:
package `0dccbe69a1f142d182601a38164ab24c1bf08f5f0b20effc5572e2fe978da5dd`,
config `ce24419257f1d8fcd285cd86b6505ab542f7eb10c6a9a4c0e7105c5d43860e78`,
state `c8c703300ceb18b2abe91b435578771f513bd9cb243fca808d43da4818a089b1`,
revision 444. Its own verification passed and wrote `verified.json`, so 17 of
64 places are used. Four of the 30 package files changed from the `6ff85548`
package: the storage verifier and policy allowlist for the lasting boot-log
check, and the installer and retirement verifier for this limit. The live pair
`416c2c1e5d99-20261215T221008Z` over `0b5182fbb954-20261212T022750Z` did not
change, and nothing was deleted.

Each package install uses one place, and one full walk takes about one second
per package state. Before `remaining` nears zero, replace the growing walk with
a sealed checkpoint; do not only raise the number again. This grants no
installation, publication or deletion authority.

### Status with no completed context — source fix, not installed

Since commit `1431923e` (2026-12-02), `status` in
`deploy/ui-retention/lifecycle_remote.py` raised `AttributeError` when the
lifecycle state held `"completedContext": null`. The controller writes that
null at bootstrap, when a phase begins with no prior state, and when a package
upgrade supersedes a cycle interrupted at the prepared stage. Three tests in
`check-lifecycle-remote.test.py` errored on it. `status` now reads the null as
no recorded guard model, and all 55 tests pass.

The retention package installed for the first V7 release on 2026-12-18
(`6d05d60c014c…`, built from `f130a5bf`) still has the old line. The host
state is recorded complete at revision 453, so its `completedContext` is an
object and the line is not reached; an ordinary cycle never clears it. The fix
reaches the host with the next retention package install, which uses one place
in the chain (18 of 64 are used). Do not install a package for this alone. This grants no installation, publication
or deletion authority.

## Boost reserved coins and Liquidity reads publication record — 2026-12-22

With the owner's approval at each step, release
`835bd2326e2c-20261222T202214Z` (commit
`835bd2326e2cae0efcfcbcaa4468a3a4086ed116`, tree
`15194837a7034aceb8d677a64e36d17cd69ee729`) replaced
`6975e2c9e105-20261220T041546Z`. It carries the client part of `0e76377a`, which
stops a payment when the reserved coins cannot be confirmed, and `835bd232`,
which shows each Liquidity read as soon as it arrives.

A build of `227e27fc` was made first and never published. `835bd232` merged
while that release was in progress, and the owner moved the release to it. The
unused build stays on the node.

- Retention package, 19:48 to 20:32 UTC, from a plan that reported
  `packageChain` 21 of 64 used: package
  `583de04acb0e00049f9fef3a75148d7b176490ee2dca90ffb86404f994168036`, config
  `f8c2d5c71f6407fb544fe922899048c2d4ef94804e424598573d4036ddb05006`, state
  `e8f8cdad819af2344d1efa009564dd1b2472f9e64bfabe02a6b0c76c326fe7ac`, revision
  468. 22 of 64 places are used. The package was built from `227e27fc`. The
  preflight for `835bd232` accepted it because the packaged files are identical
  in both commits, so no second install was needed.
- Preflight, 20:32 to 21:10 UTC, SHA-256
  `9bbb5342f0cabd18f1a0e88b0dd94194a2fd56e80c371f2d4c1995c774414905`. Its forecast
  named exactly the four paths listed in the forecast section below.
- Publication from plan
  `1fca25fc187b584809ed01e4c9307fe487d3b5f5d6de0d3a709ebe2015cc5ba9`
  (`forward-1`, `deploy-scratch-v1`), 22:54 to 23:33 UTC: manifest
  `b961c0dee2b013b01efe164ec600d93c3aa3bbcb0fa1deb8a6d9c7d13fd8c2d0`, archive
  `168fab3e037a001746124ab74656dbace98f717eaaae1b4f8459987a8fee3d76`, all prior
  roots preserved, new rollback root
  `proofofwork-www-pre-835bd2326e2c-20261222T202214Z`.
- The publisher child ran 27 minutes 1 second of its 40-minute bound at 22
  package states. It took 26 minutes 33 seconds at 21 states and 25 minutes 9
  seconds at 18.
- The HTTPS byte comparison finished at 23:49 UTC with 23 hostnames and 2,967
  public files matching the archive.
- The owner approved the rotation before the collector started. It retired the
  three `proofofwork-ui-release-f130a5bf7ce2-20261218T212737Z.tgz` files and
  `proofofwork-www-pre-6975e2c9e105-20261220T041546Z`, and the cycle completed
  at revision 475 at 01:23 UTC on 2026-12-23. The live pair is now
  `835bd2326e2c-20261222T202214Z` over `6975e2c9e105-20261220T041546Z`. A
  listing of the backup folders taken before and after went from 105 to 101
  entries, and those four paths were the only difference.

After publication, 23 hostnames served source provenance for `835bd232`.
`scripts/check-wallet-reservations-live.mjs`,
`scripts/check-liquidity-surface-live.mjs` and `npm run check:release-sync`
passed. The first release sync run refused because the local preview on port 4175
still served the previous build; `npm run build` refreshed it. The second failed
during the WORK floor gap described under "Display reads while a summary
snapshot is being published".

In three page loads the next Liquidity listings appeared after about 2 seconds,
and the WORK registry balance after 11 to 14 seconds. No real payment was made,
so the new stop before payment has not been observed in production.

## Shared WORK registry balance publication record — 2026-12-27

With the owner's approval at each step, release `0b476bf0869e-20261226T214953Z`
(commit `0b476bf0869ed19ee425c1c21005cf616595e050`, tree
`cdb6780bad96179a5f837d6d60019df9d3a22734`) replaced
`835bd2326e2c-20261222T202214Z`. It carries the page part of `b1a50bf1`: the
Liquidity page takes the WORK registry balance from the read all visitors share
and shows the block it was read at. No other surface's source changed. The API
part was installed first; see "Shared WORK registry balance".

- Retention package, 22:08 to 22:52 UTC on 2026-12-26, from a plan that
  reported `packageChain` 22 of 64 used: package
  `2f6e539841c2e1b507f85c72d7aed72fa26e27a18b7f41a8ff7e36e400d83ca2`, config
  `7cc9ee46f6b3120bec680f14760d142f20ec34ce6cf393bbabaabde22e691338`, state
  `870831668241729d3d04b5ab820a1cb9ff8857befb89fea10bb05dbf6c9227f2`, revision
  477. 23 of 64 places are used. The package was built from `0b476bf0`.
- Preflight, 22:52 to 23:29 UTC, SHA-256
  `dcb884e12b8cc286d56a5da98fb51701ebbd5ad31a59342e26f97922accfb025`. Its
  forecast named exactly the four paths listed in the forecast section below.
- Upload, 00:10 to 01:32 UTC on 2026-12-27: plan, surfaces, then source. A
  first attempt at 00:00 was refused before sending anything, because the
  host's own 15-minute provenance check held the deploy lock; the script had
  waited for the lock before the transfers but not before the plan. With the
  owner's approval it resumed from the same verified plan.
- Publication from plan
  `aadaccd3111063e20d4fd0bb86503e3251c840ed3e4c86b983c037557cc729e7`
  (`forward-1`, `deploy-scratch-v1`), 04:03 to 04:41 UTC on 2026-12-27:
  manifest `5cb91c3d2e2fa23aee574aca6c946763f0bf974e158f6958de69536ef5aee482`,
  archive `f333092dc23844168ac3564cf996ad97af409dc824890625a539f051d48f736b`,
  all prior roots preserved, new rollback root
  `proofofwork-www-pre-0b476bf0869e-20261226T214953Z`.
- The publisher child ran 26 minutes 30 seconds of its 40-minute bound at 23
  package states. It took 27 minutes 1 second at 22 states and 26 minutes 33
  seconds at 21.
- The HTTPS byte comparison finished at 05:04 UTC with 23 hostnames and 2,967
  public files matching the archive.
- The owner approved the rotation before the collector started. It retired the
  three `proofofwork-ui-release-6975e2c9e105-20261220T041546Z.tgz` files and
  `proofofwork-www-pre-835bd2326e2c-20261222T202214Z`, and the cycle completed
  at revision 484 at 06:39 UTC. The live pair is now
  `0b476bf0869e-20261226T214953Z` over `835bd2326e2c-20261222T202214Z`. A
  listing of the backup folders taken before and after went from 105 to 101
  entries, and those four paths were the only difference.

After publication, 23 hostnames served source provenance for `0b476bf0`.
`scripts/check-liquidity-surface-live.mjs`,
`scripts/check-wallet-reservations-live.mjs` and
`scripts/check-work-floor-display-live.mjs` passed.
`npm run check:release-sync` stopped on the commit difference: `main` had moved to
`286a9a62` (PR 167, API, tests and docs only) during the release, and the owner
chose to keep it on `0b476bf0` and let the next UI release carry that commit.
Every other part of the check passed when run without that comparison. PR 168
merged after publication.

In three page loads the WORK registry balance appeared after 5.6, 5.7 and 5.8
seconds, against 11.7 to 12.2 on 2026-12-25, and the page used the shared
balance instead of a live read of that address. The page asks for it last,
after its other address reads, so most of that time is waiting for them. The
first visitor after thirty quiet minutes still waits about seven seconds for
the read itself, and one visit in each ten minutes starts a refresh on the
node, which holds up other address reads while it runs.

## Publication forecast for the 5f69f8fe599f rollback pair — 2027-01-01

The verified live release is `5f69f8fe599f-20261229T201652Z`. Its rollback
is `71967d1811bb-20261228T114944Z`. The storage writer and publication
reader now accept this exact ordered pair. A later rotation would retire
only the December 28 archive, its checksum and provenance files, and the
corresponding rollback root. Each installation, publication and rotation
requires separate approval.

The storage writer SHA-256 is
`02f2b35268e458edca09c877cf31379b90b86068c5d849aeeae5a16010293efa`.
The policy keeps all 43 earlier writer hashes. The admission reader uses
15,767 of its 16,384 bytes. Both tools reject reversed and unreviewed pairs,
changed file lists and attempts to include a protected Wallet file.

## Log page recovery publication record — 2026-12-29

With the owner's approval of every step, release `5f69f8fe599f-20261229T201652Z`
(commit `5f69f8fe599fd613399632ce6830cc9f28c2c6bb`, tree
`e56eb827bbf276014814d7e1cb1b82334b4ec9ed`) replaced
`71967d1811bb-20261228T114944Z`. When a Log page is refused because its
snapshot was replaced, the page now asks the server for the new summary instead
of reading the browser's saved copy of the old one (`42f148ee`). No API change,
Caddyfile change or Publish renderer reinstall was needed.

- Rotation of the previous release, 17:22 to 19:02 UTC. The collector first
  compared 2,990 public files over HTTPS with the archive, then retired exactly
  the four paths in the forecast section for the `0b476bf0869e` pair. State
  `f85018d4453a38a4841f14b269109e8a9a844c6391e157a6da714456fe03a1ac`, revision
  493.
- Source checkout cleanup, the fourth scope, 19:05 to 19:10 UTC: 39,344 files and
  1,246,543,872 bytes, with 37 receipt-named files kept in each checkout. The
  staging area went from 7,381,860,352 to 6,135,316,480 bytes. Receipt
  `00a150dd4678bcfbaed34c03334093e1db265edb76c09e65a01d564306252b41`.
- Retention package, 19:10 to 20:10 UTC, from a plan that reported `packageChain`
  24 of 64 used: package
  `7acb1041c6fd9026ad81422fc06d5c87da68d11926b050036c94b0a655c33613`, config
  `5ac7c215b2e2532b424b51f3975f69007167f10a156041d60bf00f6a46a7a350`, state
  `31b440c338464ae250040e222a86dc6b769291810463c546659b6b97ea028741`, revision
  495. 25 of 64 places are used. The host's 15-minute provenance check failed
  while the rotation and the install held the deploy lock, and passed on its
  next run.
- Node checkout synced and build, 20:16 to 20:19 UTC.
- Preflight, 20:20 to 20:58 UTC, SHA-256
  `a7dd938a1084657ee80b9caa8d792b580fcf185be34758d4461fe222b53fcd5e`. Its
  forecast named exactly the four paths listed in the forecast section for this
  pair.
- Upload, 21:02 to 22:33 UTC: plan, surfaces, then source.
- Publication from plan
  `473bc671da41b365f04d8e0decb24dd4c2e3a26d982419ee98b737cc72813cf0`
  (`forward-1`, `deploy-scratch-v1`), 22:33 to 23:13 UTC: manifest
  `532560531e3a33f26b08a8b1ae4cfbe233088e15cf86b3f38884b003f3d34d68`, archive
  `eac700a441b056f8edfa1671eccd1e3e31754b0b36a4f590a635a1a784ce929d`, all prior
  roots preserved, new rollback root
  `proofofwork-www-pre-5f69f8fe599f-20261229T201652Z`.
- The publisher child ran 27 minutes 22 seconds of its 40-minute bound at 25
  package states.
- The owner approved the rotation on 2027-01-01. From 08:47 to 10:29 UTC
  the controller matched 3,128 public files across 23 hostnames against
  the archive and retired the four forecast December 26 items. It verified
  both retained releases at revision 502, state SHA-256
  `26d55c283d3d9b7f1d92374f4fff616db1ff575bd3bedf57d3c8bf89e21fa632`.
  An independent inventory check confirmed the four removals and the
  unchanged names, types and sizes of all 149 remaining entries.

After publication, 23 hostnames served source provenance for `5f69f8fe`, and 207
compared responses kept the same security headers. The earlier
`pages-runner.html` was not carried forward and now answers 404 on all 23
hostnames, so a tab opened before `71967d18` needs a reload to run an app.
`scripts/check-log-pending-drift-live.mjs`,
`scripts/check-publish-ssr-live.mjs` (34 of 34),
`scripts/check-browser-references-live.mjs`,
`scripts/check-liquidity-surface-live.mjs`,
`scripts/check-wallet-reservations-live.mjs`,
`scripts/check-work-floor-display-live.mjs` and `npm run check:release-sync`
passed on their first run.

The Log recovery was checked on the live page in Chromium by giving it an expired
snapshot and letting the server refuse it. Before this release the page read its
summary from the browser's saved copy. After it, the page asked the server with
`no-cache`, got the new snapshot and showed its entries with no error. Safari,
Firefox and wallet browsers were not tested.

The host's provenance check failed while the uploads and the publication held the
deploy lock, and passed at 23:16 UTC. The storage forecast reports an allocation
review again: with this release's upload in it, the staging area measured
6,867,464,192 bytes at 23:02 UTC, over its 6,442,450,944-byte review line and
under its 8 GiB limit.

## App runner wallet isolation publication record — 2026-12-28

With the owner's approval at each step, release `71967d1811bb-20261228T114944Z`
(commit `71967d1811bbed3f1dd05f6241a4007b5069edee`, tree
`a76962626241e65135e0ac47aa4125b32b306479`) replaced
`0b476bf0869e-20261226T214953Z`. A running app now sits in a nested `srcdoc`
frame, out of reach of a wallet extension that injects a provider into HTTP(S)
frames (`48d54899`). The changed runner is served as `pages-runner-v2.html`
(`71967d18`), and the earlier `pages-runner.html` was carried forward unchanged.
No API change was needed.

- Retention package, 18:09 to 19:08 UTC on 2026-12-27, from a plan that reported
  `packageChain` 23 of 64 used: package
  `05942d0efbd1973c6ce0ee9dc17eef14bcbb2f70e430fc88595ba7384cabaf59`, config
  `072ae711a9e8fb62802cf4ca1a294ac1534f6c892bc82c7f206d2feadc330b22`, state
  `3aed63731035d5abc9cfe2ea0d41b3434e1eab8c2c11da78c140c7b1d13393f2`, revision
  486. 24 of 64 places are used. The host's 15-minute provenance check failed
  four times while the install held the deploy lock and passed on its next run.
- That package was built from `abfaeccd`. The first candidate,
  `abfaeccd38fd-20261228T064525Z`, was built but failed its only preflight,
  06:49 to 07:22 UTC, with `Prior compatibility capacity collision differs`: it
  changed the bytes of `pages-runner.html` under the same name. It was never
  uploaded. The package also serves `71967d18`, because none of its files
  changed between the two commits.
- Caddyfile, 11:47 to 11:49 UTC, before the build: `e38c13eb448a…` replaced by
  `e31d49bd736ba6706476bd108ab1b9bc10dc1eee0e1052304df5ce50ba285b30` through the
  unchanged `deploy/search/install-ui.py`. Its plan, manifest
  `b2627208d26881909377f24675a19767317e423dafefc3a84542bdab2a2f2c65`, named the
  release that was live at that time, which is what the installer verifies.
  Receipt `liquidity-0b476bf0869e-20261226T214953Z-caddy-runner-v2`. Security
  headers of 184 compared responses on 23 hosts did not change.
- Node checkout synced and build, 11:49 to 11:52 UTC.
- Preflight, 11:52 to 12:31 UTC, SHA-256
  `aa910a7ea898e03fff6781dd00f3970b2c023e238b7a37dcbe26e8defc316e16`. Its
  forecast named exactly the four paths listed in the forecast section for this
  pair.
- Upload, 12:32 to 14:02 UTC: plan, surfaces, then source.
- Publication from plan
  `93bbe4f4e74166630095a8268c62c51745c5f3939f914f97ef4be573bb904b12`
  (`forward-1`, `deploy-scratch-v1`), 14:03 to 14:42 UTC: manifest
  `9328b2d5396f139fbce021e36149c37eeea8100fa59dc9284249acfc82ee0e61`, archive
  `8a8b0622b849d47c88e55ac77db1e2c12d1241287f32bfef33132231231ea0cc`, all prior
  roots preserved, new rollback root
  `proofofwork-www-pre-71967d1811bb-20261228T114944Z`.
- The publisher child ran 26 minutes 45 seconds of its 40-minute bound at 24
  package states.
- The HTTPS byte comparison and the backup rotation ran on 2026-12-29, 17:22 to
  19:02 UTC, before the next release. 23 hostnames and 2,990 public files matched
  the archive. The owner approved the rotation before the collector started. It
  retired the three `proofofwork-ui-release-835bd2326e2c-20261222T202214Z.tgz`
  files and `proofofwork-www-pre-0b476bf0869e-20261226T214953Z`, and the cycle
  completed at revision 493. The pair was then `71967d1811bb-20261228T114944Z`
  over `0b476bf0869e-20261226T214953Z`.
- The Publish renderer was reinstalled at 15:18 to 15:19 UTC, because this
  release changed its copy of `src/app/seoMetadata.mjs`: plan
  `59307b148fd0c57d0412f22f34e0874aa8860cff38640a694d935da24eb11144`, receipt
  `/var/backups/proofofwork-ui/publish-render/71967d1811bb-initial`. The capture
  was taken after publication and before the rotation, and installed at once.
  All ten served files match the release and 34 of 34 article checks passed.

After publication, 23 hostnames served source provenance for `71967d18` and the
new runner with its own policy, and the earlier runner was unchanged. On the
first run of the live checks, 14:42 to 14:44 UTC,
`scripts/check-publish-ssr-live.mjs` got a 409 from `/api/v1/boost` and
`scripts/check-work-floor-display-live.mjs` got a 503 from `/health`. Block
982016 had arrived at 14:42:34 and its summary snapshot was generated at
14:43:14, the gap described under "Display reads while a summary snapshot is
being published". Both passed on a second full run at 14:45 UTC, as did
`scripts/check-browser-references-live.mjs`,
`scripts/check-liquidity-surface-live.mjs` and
`scripts/check-wallet-reservations-live.mjs`, which had also passed on the
first. The owner accepted the second run before the renderer was reinstalled.

`npm run check:release-sync` stopped on the commit difference: `main` had moved
to `f7f47a6e` (PR 176, the nightly backup time limits, no site or API source)
during the release, and the owner chose to publish the finished build and let
the next UI release carry that commit. Every other part of the check passed when
run with `main` allowed at that commit only.

Before publication, an app run on `pages.proofofwork.me` in Chromium with the
repository's all-frames test extension saw that extension's provider. After
publication the page still saw it, and the running app did not. This was
measured with the test extension, not with UniSat.

## Publication forecast for the 71967d1811bb rollback pair — 2026-12-29

The live pair is release `71967d1811bb-20261228T114944Z` over rollback
`0b476bf0869e-20261226T214953Z`. The next publication carries the Log page
recovery that reads a new summary when a page's snapshot expires (`42f148ee`). In
the ordinary rotation it retires the outgoing rollback's archive group
(`proofofwork-ui-release-0b476bf0869e-20261226T214953Z.tgz` with its `.sha256`
and `.provenance`) and the rollback root
`proofofwork-www-pre-71967d1811bb-20261228T114944Z`. This candidate adds exactly
this ordered pair to `deploy/audit30/ui-storage.py` and
`deploy/publish/publication_admission.py`. The successor storage writer SHA-256
is `215fcd8556cc9263c6e4c9a0c3086a45a13688931672662783e1f537cf059d02`;
`deploy/audit30/ui-release-policy.py` admits it and keeps every historical
writer hash.

The admission reader had 12 bytes left under its 16,384-byte bound. Its two
forecast branches now share one rule for the pair, model and four retired paths,
with the same results, and it is 15,695 bytes with this pair in it. Each later
pair adds 72 bytes.

The four retired paths are disjoint from the preserved groups, and a forecast
that names a preserved path, the reversed pair or any later pair is refused.
This is not installation or deletion authority: the installed retention package
must be upgraded first, which uses the 25th of 64 chain places, and the
retirement needs an owner decision at action time.

## Publication forecast for the 0b476bf0869e rollback pair — 2026-12-27

The live pair is release `0b476bf0869e-20261226T214953Z` over rollback
`835bd2326e2c-20261222T202214Z`. The next publication carries the app
runner change that keeps wallet extensions out of running apps in Pages, Browser
and Computer. In the ordinary rotation it retires the outgoing rollback's archive
group (`proofofwork-ui-release-835bd2326e2c-20261222T202214Z.tgz` with its
`.sha256` and `.provenance`) and the rollback root
`proofofwork-www-pre-0b476bf0869e-20261226T214953Z`. This candidate adds
exactly this ordered pair to `deploy/audit30/ui-storage.py` and
`deploy/publish/publication_admission.py`. The successor storage writer SHA-256
is `d72caa543b76876c9462f64b48bfd1961136e7047ed1925a9bd2bbaf72799af6`;
`deploy/audit30/ui-release-policy.py` admits it and keeps every historical
writer hash. The admission reader is now 16,372 bytes, 12 below its 16,384-byte
bound, so the pair after this one does not fit until that file is shortened.

The four retired paths are disjoint from the preserved groups, and a forecast
that names a preserved path, the reversed pair or any later pair is refused.
This is not installation or deletion authority: the installed retention package
must be upgraded first, which uses the 24th of 64 chain places, and the
retirement needs an owner decision at action time.

## Publication forecast for the 835bd2326e2c rollback pair — 2026-12-25

The live pair is release `835bd2326e2c-20261222T202214Z` over rollback
`6975e2c9e105-20261220T041546Z`. The next publication carries the shared WORK
registry balance on the Liquidity page. In the ordinary rotation it retires the
outgoing rollback's archive group
(`proofofwork-ui-release-6975e2c9e105-20261220T041546Z.tgz` with its `.sha256`
and `.provenance`) and the rollback root
`proofofwork-www-pre-835bd2326e2c-20261222T202214Z`. This candidate adds
exactly this ordered pair to `deploy/audit30/ui-storage.py` and
`deploy/publish/publication_admission.py`. The successor storage writer SHA-256
is `e9e49336e306cc33fbdc0378539cf67bf48437e521cb1927882f677e7530f592`;
`deploy/audit30/ui-release-policy.py` admits it and keeps every historical
writer hash. One outdated comment is removed so the admission reader stays
within its 16,384-byte bound.

The four retired paths are disjoint from the preserved groups, and a forecast
that names a preserved path, the reversed pair or any later pair is refused.
This is not installation or deletion authority: the installed retention package
must be upgraded first, which uses the 23rd of 64 chain places, and the
retirement needs an owner decision at action time.

## Publication forecast for the 6975e2c9e105 rollback pair — 2026-12-22

The live pair is release `6975e2c9e105-20261220T041546Z` over rollback
`f130a5bf7ce2-20261218T212737Z`. The next publication carries the Boost
reserved-coin check. In the ordinary rotation it retires the outgoing
rollback's archive group
(`proofofwork-ui-release-f130a5bf7ce2-20261218T212737Z.tgz` with its `.sha256`
and `.provenance`) and the rollback root
`proofofwork-www-pre-6975e2c9e105-20261220T041546Z`. This candidate adds
exactly this ordered pair to `deploy/audit30/ui-storage.py` and
`deploy/publish/publication_admission.py`. The successor storage writer SHA-256
is `87a8598fb0671ee5eff19d6d8e9ae4675d55bc6bb7358f88c0473c3cdff337be`;
`deploy/audit30/ui-release-policy.py` admits it and keeps every historical
writer hash. One explanatory comment is removed so the admission reader stays
within its 16,384-byte bound.

The four retired paths are disjoint from the preserved groups, and a forecast
that names a preserved path, the reversed pair or any later pair is refused.
This is not installation or deletion authority: the installed retention package
must be upgraded first, which uses the 22nd of 64 chain places, and the
retirement needs an owner decision at action time.

## Retention status read outgrew its 600-second wait — 2026-12-19

The publication preflight for release `9fb4222f31f0-20261220T013902Z` failed
twice on 2026-12-19 because the retention status read did not return within
the fixed 600-second wait in `deploy/ui-retention/lifecycle.py`. The read
walks every installed package state. Timed alone with a longer local wait it
took 618 seconds at 20 states and returned a complete, healthy cycle whose
forecast named exactly the four paths of the f130a5bf7ce2 over 416c2c1e5d99
rotation. The preflight at 19 states had returned just inside the wait, so one
state costs about 31 seconds; that rate rests on these two readings. Nothing
was staged, uploaded or changed by either failed preflight or by the timing.

The wait is now the named constant `STATUS_TIMEOUT_SECONDS = 2400`, which
covers a full chain of 64 states at that rate with a fifth to spare. The
preflight and both native transports use it. Two bounds in
`deploy/publish/release.py` that were sized around a 600-second read move with
it: the compact control upload from 900 to 2,700 seconds and the locked remote
preflight from 1,500 to 3,300 seconds. These are waits only; no check is
removed or weakened.

The publication bounds are unchanged: 2,400 seconds for the publisher child
and 70 minutes for its unit. The 18 December publication ran 35 minutes 50
seconds at 18 states. By the same rate those bounds hold until a read takes
roughly 950 seconds, near 30 states; this is an estimate, not a measurement.
A sealed checkpoint that stops the walk from starting at the origin is the
lasting fix and is not part of this change. `lifecycle.py` belongs to the
retention package, so this change reaches the UI host only through a package
upgrade, which uses the 21st of 64 chain places.

## Publication forecast for the f130a5bf7ce2 rollback pair — 2026-12-19

The live pair is release `f130a5bf7ce2-20261218T212737Z` over rollback
`416c2c1e5d99-20261215T221008Z`. On 2026-12-19 the publication preflight for a
`d95fda50` candidate refused because this pair was not listed. Nothing was
staged, published or retired by that preflight. The owner then chose the
ordinary rotation for the next publication: it retires the outgoing rollback's
archive group (`proofofwork-ui-release-416c2c1e5d99-20261215T221008Z.tgz` with
its `.sha256` and `.provenance`) and the rollback root
`proofofwork-www-pre-f130a5bf7ce2-20261218T212737Z`. This candidate adds
exactly this ordered pair to `deploy/audit30/ui-storage.py` and
`deploy/publish/publication_admission.py`. The successor storage writer SHA-256
is `3cba735253370ffeca50125b242de6b3db43388e4f6164fd840afc6948f85103`;
`deploy/audit30/ui-release-policy.py` admits it and keeps every historical
writer hash. One explanatory comment is removed so the admission reader stays
within its 16,384-byte bound.

The four retired paths are disjoint from the preserved groups, and a forecast
that names a preserved path, the reversed pair or any later pair is refused.
As before, this is not installation or deletion authority: the installed
retention package must be upgraded first, and the retirement needs an owner
decision at action time. The `d95fda50` build and the retention package
installed from it on 2026-12-19 (revision 455) predate this pair, so the
release is rebuilt from the commit that carries it.

## Publication forecast for the 0b5182fbb954 rollback pair — 2026-12-15

The live pair is release `0b5182fbb954-20261212T022750Z` over rollback
`a2f7de9792d6-20261211T202413Z`. On 2026-12-15 the owner chose the ordinary
rotation for the next publication: it retires the outgoing rollback's archive
group (`proofofwork-ui-release-a2f7de9792d6-20261211T202413Z.tgz` with its
`.sha256` and `.provenance`) and the rollback root
`proofofwork-www-pre-0b5182fbb954-20261212T022750Z`. This candidate adds exactly
this ordered pair to `deploy/audit30/ui-storage.py` and
`deploy/publish/publication_admission.py`. The successor storage writer SHA-256
is `7cfaeb9911ef8cb8cf8099f29c1d1528086230d727bc4a9db4b2516c774d85b6`;
`deploy/audit30/ui-release-policy.py` admits it and keeps every historical
writer hash.

The 12 December preservation hold is unchanged. The `bffb1db58e8a` and
`dfc6a98a4de6` archive groups and the rollback roots
`proofofwork-www-pre-dfc6a98a4de6-20261211T041635Z` and
`proofofwork-www-pre-a2f7de9792d6-20261211T202413Z` stay on the host, and a
forecast that names any of them is refused. The four retired paths are
disjoint from the hold. As before, this is not installation or deletion
authority: the installed retention package must be upgraded first, and the
retirement needs an owner decision at action time.

## Publication forecast for the dfc6a98a4de6 rollout — 2026-12-11

The authorized predecessor pair is `dfc6a98a4de6-20261211T041635Z` with
rollback `bffb1db58e8a-20261210T095302Z`. The publication guard accepts that
exact ordering. The forecast names the existing bffb release archive, its
`.sha256` and `.provenance` sidecars, and the rollback root
`proofofwork-www-pre-dfc6a98a4de6-20261211T041635Z`. The installed policy
must recognize storage writer SHA-256
`ee7f65632663ba265158a3740ea359d2571df67b03f13b19e45368b6888b0f58`.
The reviewed package keeps the earlier writer pins and receipts.

Qualify the update with the verified completed predecessor pair and the
native lifecycle package upgrade. Publish the WORK floor release with
retention deferred. Verify the new rollback and every retained predecessor
through the native publisher, then use the HTTPS verifier and release
synchronization checks. Preserve every existing rollback file, archive,
sidecar and receipt. Leave the retirement phase pending under the owner's
preservation instruction.

## Publication forecast for the bffb1db58e8a rollback pair — 2026-12-10

The live pair is release `bffb1db58e8a-20261210T095302Z` over rollback
`d15ad994f8f7-20261208T221957Z`. The next publication would retire the outgoing
rollback's archive group
(`proofofwork-ui-release-d15ad994f8f7-20261208T221957Z.tgz` with its `.sha256`
and `.provenance`) and the rollback root
`proofofwork-www-pre-bffb1db58e8a-20261210T095302Z`. This candidate adds exactly
this ordered pair to `deploy/audit30/ui-storage.py` and
`deploy/publish/publication_admission.py`. The successor storage writer SHA-256
is `1f7b915cc58a84ea652f47f1e0e83715a7adcf0ecdc323956dc9013e4fa256bb`;
`deploy/audit30/ui-release-policy.py` admits it and keeps every historical
writer hash. As before, this is not installation or deletion authority: the
installed retention package must be upgraded first, and the retirement needs an
owner decision at action time.

## Browser Phase 1 publication retention repair — 2026-12-10

The live UI release is `d15ad994f8f7-20261208T221957Z` with verified rollback
`5eb858da501b-20261208T004545Z`. The successor admits only this ordered pair
for publication. The future retirement forecast selects the 5eb858 ordinary
archive and its checksum and provenance sidecars, plus
`proofofwork-www-pre-d15ad994f8f7-20261208T221957Z`. The forecast and package
installation leave those objects intact. Retirement requires the verified
successor and separate action-time approval of these four paths.

Systemd cleared the pre-command fields after the December 8 dmesg service
execution. The earlier attestation remains intact. The new
`pow-ui-boot-reexecution-attestation-v1` checks this one later execution
against its typed PID 1 records, the protected identities and change times
of the four held logs, and the unchanged rotation controls. It authenticates
the stock verifier's successful December 9 retention completion, its PID 1
invocation, the installed verifier package and ordinary retirement records.
The completed revision 395 state reconstructs from its sealed native intent
and terminal receipt with SHA-256
`853fb2f9dd090fd10f82022c9a52f0b1c907c04017129e1445767cfe08f8f433`.
This proves the original guarded completion while the direct pre-command
evidence was available. It leaves the cleared fields untouched.

The installer option `plan-upgrade-complete --reconcile-boot-reexecution`
binds only the exact completed d15 state, its config and its package. It
accepts changes to the storage verifier, policy hash allowlist and installer,
then repeats new evidence checks before switching the package and seals the
normal completed status. The prior package, held logs, receipts, limits and
release pair remain in place. Missing evidence, a different invocation or a
changed held file refuses verification.

## Publication forecast for the 5eb858da501b rollback pair — 2026-12-08

The live pair is release `5eb858da501b-20261208T004545Z` over rollback
`c85ec47a20f8-20261207T144725Z`. The next publication would retire the outgoing
rollback's archive group
(`proofofwork-ui-release-c85ec47a20f8-20261207T144725Z.tgz` with its `.sha256`
and `.provenance`) and the rollback root
`proofofwork-www-pre-5eb858da501b-20261208T004545Z`. This candidate adds exactly
this ordered pair to `deploy/audit30/ui-storage.py` and
`deploy/publish/publication_admission.py`. The successor storage writer SHA-256
is `7f1ac39c340ed7cb1feb2953c74ed197adb5fa0bfd3b5e461ce70a9b904b636f`;
`deploy/audit30/ui-release-policy.py` admits it and keeps every historical
writer hash. As before, this is not installation or deletion authority: the
installed retention package must be upgraded first, and the retirement needs an
owner decision at action time.

## Publication forecast for the c85ec47a20f8 rollback pair and overlay merge installs — 2026-12-07

The live pair is release `c85ec47a20f8-20261207T144725Z` over rollback
`11996fcd6b07-20261206T010816Z`. The next publication would retire the outgoing
rollback's archive group
(`proofofwork-ui-release-11996fcd6b07-20261206T010816Z.tgz` with its `.sha256`
and `.provenance`) and the rollback root
`proofofwork-www-pre-c85ec47a20f8-20261207T144725Z`. This candidate adds exactly
this ordered pair to `deploy/audit30/ui-storage.py` and
`deploy/publish/publication_admission.py`. The successor storage writer SHA-256
is `18437c21b9e60912324652c11f88ef40989427f1a7c91163392d5590cb8b3faf`;
`deploy/audit30/ui-release-policy.py` admits it and keeps every historical
writer hash. As before, this is not installation or deletion authority: the
installed retention package must be upgraded first, and the retirement needs an
owner decision at action time.

The node's `server/proof-api.mjs` and `scripts/backfill-proof-indexer.mjs`
carry production overlays and match no commit, so a committed change to either
could not be installed without replacing those overlays.
`deploy/amo-forward-activation/helper-update-node.py` now accepts those two
paths only together with `baseCommit` and `targetCommit`. It merges the
committed change between the two commits three ways into the installed bytes
and publishes only when the merge has no conflict and the result equals the
reviewed `afterSha256`; the lock, hash pins, drained restart, kept previous
bytes and automatic restore are those of the one-file update. A rehearsal on a
copy of the installed API source (`86622164…`) with `c85ec47a` to `fea6be9e`
gives `d010cacf33a5af848383ea808ddbc4f2324f77b9504beea20dbf08cad261a76e`, the
pending-rejection logging with the overlays intact. Nothing was installed.

## Publication forecast for the 11996fcd6b07 rollback pair — 2026-12-07

The live pair is release `11996fcd6b07-20261206T010816Z` over rollback
`9b202c66062b-20261204T223002Z`. On 7 December the read-only preflight for a
`3633ae80` candidate refused because this pair was not listed: the next
publication would retire the outgoing rollback's archive group
(`proofofwork-ui-release-9b202c66062b-20261204T223002Z.tgz` with its `.sha256`
and `.provenance`) and the rollback root
`proofofwork-www-pre-11996fcd6b07-20261206T010816Z`. Nothing was staged,
published or retired by that preflight.

This candidate adds exactly this ordered pair to the storage writer
`deploy/audit30/ui-storage.py` and the publication reader
`deploy/publish/publication_admission.py`. The successor storage writer SHA-256
is `196d2b93ecfa23c1df14e9bbabf4e49e402eae7fd21e1c04a99866c66c6179fd`.
`deploy/audit30/ui-release-policy.py` keeps every historical writer hash and
admits this successor. `deploy/publish/check-preservation-admission.test.py`
exercises both readers for the pair, its four expected paths, and refusals for
changed paths, the reversed pair and any later pair.

Source qualification is not installation or deletion authority. The installed
retention package must be upgraded through the completed-cycle route before a
preflight can observe this forecast, and the retirement itself needs an owner
decision at action time. Every publication needs its own listed pair; the list
never admits a pair in advance.

## Publication forecast for the 9b202c66062b rollback pair — 2026-12-05

The second repair completed on 5 December at state revision 359 with the live
pair unchanged: release `9b202c66062b-20261204T223002Z` over rollback
`2084747c3f8c-20261118T181547Z`. The four reviewed outgoing paths were retired
after the owner's decision at action time. The native receipts are on the UI
host; fixture tests were not the completion.

The next publication retires the outgoing rollback's archive group and the
rollback root saved before the current release, and the admission readers
accept that forecast for listed pairs only. This candidate adds exactly this
ordered pair to the storage writer `deploy/audit30/ui-storage.py` and the
publication reader `deploy/publish/publication_admission.py`. The successor
storage writer SHA-256 is
`1cc0466347e31e0d17bbd39eb179e61f7a93962cb16f6122c39d8c6fdd912714`.
`deploy/audit30/ui-release-policy.py` keeps every historical writer hash and
admits this successor. `deploy/publish/check-preservation-admission.test.py`
exercises both readers for the pair, its four expected paths, and refusals for
changed paths, the reversed pair and any later pair.

Source qualification is not installation or deletion authority. The installed
retention package must be upgraded through the completed-cycle route before a
preflight can observe this forecast, and the retirement itself needs an owner
decision at action time.

## AMO segmented replay candidate — 2026-11-29

Replay starts at 977230. The candidate bounds the full span at 1,024 frames,
ending at 978253. At the observed index of 978124 this leaves 129 blocks.
At five arrivals in roughly half an hour, that provides about 12 hours and
54 minutes of planning headroom. Actual arrivals and resource use determine
whether a checkpoint fits. The original 742-frame inventory ends at 977971;
the maximum suffix has 282 frames, seventeen groups of 16 and a final ten.

The pinned native probe reached 978118 and refused the next row at 978119
with 134,597,454 cumulative row bytes, 379,726 above the original receipt
ceiling. The old compact wire format retains its original validation. A
segmented qualification authenticates the header and the ordered row bytes
within one digest-bound file. The encoded file is limited to 128 MiB, an
individual segment to 16 MiB decoded and the complete decoded representation
to 192 MiB. The physical 48 GiB native and 4 GiB raw ceilings, record limits,
deadlines, scratch reservations and protected free-space floors still apply.
Passing the frame-count or encoded-size check alone cannot admit a release.

Private calibration, held rollback-only evidence and a stock qualification
retain separate authority. Existing historical source, archive, journal and
database readback must be reconciled under each original receipt. Stage a
successor using the standard release build and generate a new native source
manifest. Authenticate the selected checkpoint and both snapshots, and prove
restoration on the matching release before any production transition.

## 250,000-proof AMO detached successor count admission — 2026-11-28

For this private candidate only, the operator authorized raising the complete
anchored AMO replay count from 768 to 896, through height 978125 inclusive.
The incumbent was verified ready at 977997 (768 frames from 977230).
The verified prior 742 frames used 37,084,208,278 native wire bytes; their
largest frame was 65,699,337 bytes. If future frames do not exceed that largest
sample, 896 would total at most 47,201,906,176 bytes. The exact accepted
candidate must measure its actual frames and resources; this estimate is not a
capacity or production authorization.

The 48 GiB aggregate native, 4 GiB raw, 128 MiB qualification receipt, and
per-frame bounds remain unchanged. Physical disk and WAL floors, source and
rollback verification, app readiness, and explicit bounded runtime authority
still apply. The larger count neither admits old staged evidence for a new
source nor changes production or protocol behavior. Do not publish on this
count change without a same-source build, native rehearsal, release and
reader verification.

The detached command accepts only explicit drained verification or the
bounded maintenance writer modes. It requires a separate root-owned,
SHA-256-pinned command plan and the immutable custody manifest named by the
fresh qualification digest. Historical compressed frames retain their original
qualification and source. An independently matched root journal invocation, the
fresh bridged prefix, the original row pins, and both native digest and length
must agree. These are read-only evidence, never write authority. Rehearsal
still rolls back; only separately authorized publication can commit. Both use
stock transition triggers and independent pointer and archive checks. Changing
the Search hold, source, pinned stage, checkpoint, deadline or database fails
closed. No older maintenance approval is extended by this change.

## 250,000-proof AMO bounded maintenance rehearsal preparation — 2026-11-28

The ordered 735-frame d6 replay qualified but its 20-minute native mutation
statement was canceled. It acknowledged rollback and is not publish proof.
The ordinary same-tip and drained rules remain unchanged. The separate
`rehearse-maintenance-locked` and `publish-maintenance-locked` modes require
a freshly agreed canonical index prefix, exact reviewed build, exact Search
hold, fully stopped runtime, and a root-protected expiring plan bound to the
operation, qualification, source manifest, commit/tree, database and owner
approval. The only extended budget is 75 minutes, a shared monotonic ceiling
across statements and idle time, plus an independently bounded supervisor
with its own deadline and no automatic retry. The operator must record and
approve the maintenance duration/impact and verify usable data/WAL space,
rollback and fresh tip before starting; the mode does not itself stop or
restart services. Rehearsal always rolls back and must succeed before any
candidate is installed. An uncertain or successful commit forbids assuming
the old model until independent drained verification. Never reopen services
on uncertain state just because the maintenance window elapsed. No trigger,
economic, protocol, wallet or UI behavior changes are implied.

For this fresh private build only, a 48 GiB retained-pool admission ceiling
holds the unchanged 4 GiB reservation plus 46,578,053,120 allocated bytes
with 666,587,136 bytes of headroom at the Node census. Keep the 100 GiB
physical reserve, all prior artifacts and production rollback. This is not
permission to retire assets, weaken UI storage floors or publish.

## Exact a4d2/R3 successor forecast preparation — 2026-11-17

The isolated Log successor adds only the exact current a4d2/prior R3 pair to
both native private-stage retirement forecast gates. It preserves all prior
pairs, path/evidence checks, and source-bound controller digests. This is source
preparation, not installation, publication, or permission to delete R3.
The eventual R3 retirement requires separate action-time owner confirmation;
current a4d2 and R3 remain protected until the native gates and that approval.
The successor requires its own exact-source build and fresh native qualification.
Changed controller/policy bytes also require the supported complete-lifecycle
package upgrade with fresh bindings before successor preflight. Do not bypass
local-source/installed-package parity to reuse the prior lifecycle proof.
Homepage/catalog, navigation, Growth assumptions/accounting, protocol, signing,
backend state and historical records are unchanged by this tooling delta.

## Earlier build admission preparation — 2026-11-17

At 14:32 UTC on 2026-11-17, the owner authorized increasing the finite retained
build-pool admission limit from 24 GiB to 26 GiB for successor preparation. The separate 4 GiB per-run budget and 100 GiB free-data
reserve remain unchanged. This source update changes no OS quota, runtime
service, production rollback or backup retention policy and authorizes no
cleanup. Native admission must still be measured before each build phase.
Earlier dated records of the 20 GiB and 24 GiB aggregate limits are preserved as
history; the later separately approved 26.5 GiB ceiling below supersedes this preparation. The limit is not unbounded and does
not permit bypassing disk reserves, moving outputs outside the build pool, or
deleting unique evidence. Source preparation is not a production receipt.


## Scratch-capacity and build-pool successor preparation — 2026-11-17

The owner approved a reviewed UI scratch migration from 5 to 5.5 GiB and,
separately, the Node retained-build pool from 26 to 26.5 GiB. The UI 8 GiB
root reserve, 64 MiB growth reserve, 128-inode reserve, 18 GiB backup budget
and 9 GiB plus 64 MiB transport budget remain unchanged. The Node 4 GiB
per-build reservation and 100 GiB free-data reserve also remain unchanged.
Existing artifacts remain in place; these source changes perform no cleanup.
The exact approvals are retained in the dated scratch and build capacity grants.

UI installation requires a committed, independently reviewed bridge package
and a separately qualified, journaled capacity-helper exchange. Only the
capacity helper changes; the receiver and historical floor receipts remain
unchanged. Original and exchanged helper inodes are authenticated, and pending
migration states fail closed outside the dedicated reconciler. Rollback must
fit the original 5 GiB scratch limit. Existing plans and old-source build
artifacts cannot qualify the successor: fresh build, native census, publication
qualification and separate retention approval remain required. Homepage,
shared navigation, Growth accounting, standalone/Computer products, protocol,
wallet authority and historical records are unchanged by these capacity deltas.
The historical storage writer's resources() scratchMaximumBytes and
scratchHeadroomBytes remain the fixed 5 GiB retirement-policy observation and
admission contract. They are not the successor publisher's native scratch
ceiling. The retirement controller still refuses negative headroom against
that historical bound; this migration does not relax it. New publication
preflight/native capacity receipts independently authenticate the current
5.5 GiB publisher budget. A later retention attempt can therefore still refuse
and requires its own qualification; do not relabel old receipts or infer
retirement permission from publication admission.

This section records preparation, not native installation or release completion.

## Planned Pay retention recovery and coherent successor

This is a preparation contract, not a completion receipt or deletion approval.
The C Pay UI passed HTTPS publication verification, but its retention preparation
failed on historical path citations in its immutable impact review. Pay writes
remain closed. Preserve that successful HTTPS evidence, the failed intent and
partial admission evidence; never rerun the combined collector or clear state.

Preserve the original embedded HTTPS receipt bytes and envelope SHA exactly, including noncanonical JSON formatting. Parsing that receipt does not authorize JSON reserialization, a replacement HTTPS probe, or a claim of completed recovery.

The proposed repair authenticates the exact failed revision 285 and transitions
only to a sealed prepared revision 287 under a source-bound successor operator
package. It performs no publication or payload deletion. Reviewed citations must
match exact Git/source bytes, occurrence offsets and reason-only JSON fields;
operational references remain refusals. A separate native continuation retires
only the original a2 release archive, its two sidecars and the pre-d507 rollback
root, retaining active C and rollback d507. Stop on drift, uncertain operations,
missing evidence or interrupted repair; do not infer a successful retry.

A successor UI rotation is a separate scope: it would retire the d507 archive,
its two sidecars and the pre-C rollback root, retaining the new current release
and C as the verified prior rollback. These are four additional objects, not
covered by the original retirement scope. No equivalent retained copies have
been verified; current and prior versions are not equivalent backups of an
outgoing version. Obtain exact action-time approval for any permanent deletion,
with package/plan identity and consequences, before the applicable transition.
Do not make extra backup copies or widen holds to evade the storage policy.

Use one reviewed, clean committed successor source for the operator package,
UI, scoped runtime and verification consumers. During interim C recovery a
successor operator cannot satisfy the unchanged C current-package attestation;
report that release synchronization is incomplete. Do not weaken or replace
that gate with historical reduced-coverage mode. Final qualification requires
the native full Pay gates, fresh scoped runtime receipts, exact checkpoint and
Search/Log evidence, current/proposed rollback verification, all managed public
and embedded surfaces, and synchronized GitHub main, primary main, preview and
production source identities. Tests or source support do not establish owner
approval, successful recovery, publication, activation or wallet completion.

## Liquidity V7 release contract — 2026-12-18

`liquidity.proofofwork.me` is a read-only view of the WORK buy-back described
in [MARKETPLACE.md](MARKETPLACE.md#work-buy-back). It adds no protocol, API,
indexer or wallet behaviour: the page reads the existing AMO browse, WORK floor
and address endpoints through the shared static policy and API proxy.

The UI release family grows by one root. Format `proofofwork-ui-release-v7`
manages exactly **24 roots**: the V6 23 plus `/var/www/proofofwork-liquidity`,
built with `VITE_LIQUIDITY_ONLY=1` and `https://liquidity.proofofwork.me`.
`deploy/publish/build.py --release-format v7` is the default. V3 to V6 archives,
manifests and rollback roots keep their original families and verification
rules, and a payload that omits Liquidity cannot replace a live V7 release.
The historical AMO direct-stage route stays bound to V6 and is not extended.

The stager, publisher, provenance and verified-retention helpers, the storage
writer, the Publish renderer installer, the lifecycle host check and the
`deploy/search/install-ui.py` schema `proof-of-work-liquidity-ui-install-v1`
all recognise the V7 family. The storage writer's new SHA-256 is admitted in
`deploy/audit30/ui-release-policy.py` beside every historical writer hash.

Compatibility limits follow the prior live family. The first V7 publication
is judged by the live V6 graph (1,856 paths, 7,424 edges, 1,638,400 raw
matches). V7 as a prior family has its own bounds in the paired stager and
publisher: 2,048 paths, 8,320 edges and 1,769,472 raw matches. They were
calibrated on December 18. The live V6 graph measured 1,794 paths, 7,245
edges and 1,568,832 raw matches on the UI host. The V7 candidate built from
`1a9b6a49` as `1a9b6a49f69b-20261218T204045Z` measured 1,968 paths, 8,088
edges and 1,656,244 raw matches on the node VPS, so the earlier provisional
1,984-path and 7,808-edge bounds (V6 scaled by 24/23) were too low and were
replaced. That build is measurement evidence only; the published release is
rebuilt from the commit that carries the calibrated bounds.

Order on the UI host: upgrade the installed retention lifecycle package,
install the hash-bound helper candidates, publish the complete V7 release,
run the installer's Caddy phase, then collect the HTTPS verification, which
compares all 24 hosts with the archive. The Caddy phase refuses unless the
published manifest is the exact V7 release with all 24 roots, so the hostname
is not served before its root exists. DNS for the hostname already points at the UI
host; the certificate is issued when Caddy first loads the site block.

The live pair is release `416c2c1e5d99-20261215T221008Z` over rollback
`0b5182fbb954-20261212T022750Z`. On 2026-12-18 the owner chose the ordinary
rotation for this publication: it retires the outgoing rollback's archive group
(`proofofwork-ui-release-0b5182fbb954-20261212T022750Z.tgz` with its `.sha256`
and `.provenance`) and the rollback root
`proofofwork-www-pre-416c2c1e5d99-20261215T221008Z`. This candidate adds exactly
this ordered pair to `deploy/audit30/ui-storage.py` and
`deploy/publish/publication_admission.py`. The successor storage writer SHA-256
is `08d1346f5fda030b9ae2d3c1c2032fd91e48680ea93dc867ebcb7b1ddf19c87c`. The 12 December
preservation hold is unchanged and disjoint from these four paths. As before,
this is not installation or deletion authority: the installed retention package
must be upgraded first, and the retirement needs an owner decision at action
time.
`scripts/check-liquidity-ui-release.test.mjs` runs the V6 to V7 publication,
rollback, no-downgrade, V7 to V7 and family-limit fixtures.

### Shared WORK registry balance

Installed on the node on 2026-12-26 UTC and live on the Liquidity page since
2026-12-27 UTC. Electrs keeps no history for an address that is not subscribed
on the asking connection, so each `listunspent` for the WORK registry rebuilds
about 26,700 transactions. Its 0.11.0 source serves every connection from one
loop. On 2026-12-25 that read took 6.9 to 8.0 seconds, and in three of three
tests a read of another address on a separate connection waited for it (0.9
seconds alone, 6.7 to 7.9 beside it). Every open Liquidity tab repeated it
every two minutes.

`GET /api/v1/work-registry-balance` returns one balance shared by all visitors
(`proof-registry-balance-v1`): confirmed and pending proofs, output count, the
Electrum tip read just before it, and the time. It starts no read until asked and
at most one at a time. A value under ten minutes old is reused; from ten to
thirty minutes it is served while one refresh runs; older than that, the visitor
waits for a new read. A failed read is not retried for one minute. The value
lives only in API memory. `fresh=1` is refused.

This is display data. Wallet, signing and `/api/v1/address/<address>/utxo` reads
stay live and never use it, so a direct request for that address still causes the
delay. The page has no live fallback: install the API (`server/proof-api.mjs`
only) before publishing the UI, or the WORK registry shows "Balance
unavailable". The page alone can be rolled back at any time; the API must not be
rolled back while the new page is live.

With the owner's approval this change reached the node on 2026-12-26 UTC, from
commit `0b476bf0`, through the same install tool. One file,
`server/proof-api.mjs`, was merged from `067a647f` to `0b476bf0` at 20:47:00
UTC, with one gateway, API and worker restart and no restore needed:
`b9dfd570e1841455a683e4b0b863cfb5d0d0a0b2a1e75d345cac02698e54fc19` became
`e35f5fb001e3cb6b78eebaa3de39ee3e29b3febf09a0b3ed649a076b06ee3972`.

The receipt is `shared-registry-balance-api-20261226T000000Z.json` in
`/var/lib/proofofwork/amo-forward-settings/`; the time in its name is a label.
`proofofwork-api-summary-build` was not restarted. The accepted overlay list
was refreshed for this file, 106 overlays before and after, to manifest
`d405cba88a9111c595e54d5d502318e2c1a2988eeb988a5e65e063cdbda2afbe`, with
evidence in
`/data/proofofwork-release-backups/node-shared-registry-balance-receipts-20261226`.
The runtime archive that followed has runtime SHA-256
`de9f059490df9eb439adc9ea6ffcb506511144d8f5f9cdb1848b6cda3f5b84b1` and archive
SHA-256 `9f270cb5c23e65bb7c478b92face9fdd8c618d7d931b1c82dffc28a3736ee03d`, and
release health verified 38 of 38 archives.

Before the install, the package was rehearsed on a copy of the installed files:
a failed start, the install, its rollback, and the 14 earlier rollbacks. The
merged API also ran without network access against a stand-in for Electrs,
where five visitors at once caused one address read.

On the node, two requests made together shared the first read and took 7.5 and
7.7 seconds; a repeat took 1 ms, with the same `observedAt`. It returned 1,638
confirmed and 2,184 pending proofs in 7 outputs at block 981735; a live read of
the same address just after returned the same three values. `fresh=1` returned
400. The WORK floor display, wallet reservation, batch status, marketplace,
mail and ledger checks all passed.

In the first hour the API did not restart, no new kind of log line appeared,
all 12 pending checks answered 200, and its memory peaked at 6.2 GB. 503
answers were 69 of 1,072; about 40 of them came in three minutes around block
981744, when wallet reads waited for the index. The replaced version had bursts
of 41 and 38 in five minutes. By 01:32 UTC on 2026-12-27, 4.8 hours in, the
memory peak was 8.9 GB with 6.9 GB in use, above the 7.8 GB the replaced
version reached in a full day. At 04:44 UTC the peak was unchanged with 5.3 GB
in use. In a 20-minute reading, building the 139 MB block verifier answer
raised memory by 0.57 GB for a few seconds; that alone does not explain the
peak.

The page that uses the balance was published on 2026-12-27 UTC. To roll back,
restore the previous page first, then this API file, then any earlier change to
it.

### Block verifier answer sent once

Installed on the node on 2026-12-27 UTC; see the record below. For every new
block the indexer asks the API's internal AMO block verifier for the block
transition. The answer carried that transition twice, at its top level and as
`workAmoV5BlockTransition`, and reached about 139 MB. The indexer reads only
`workAmoV5BlockTransition`, so the answer now has that copy, `closingState` and
`source`. Its checks, commitments and refusals are unchanged, and an indexer of
either version accepts it, so only the API restarts.

In a local measurement with a made-up transition, the change took the answer
from 143 to 71 MB and the memory used to build it from about 360 to 217 MB. The
API's memory peak of 8.9 GB on 2026-12-26 prompted this; it has not been shown
that these answers caused it. After an install, compare `payloadBytes` of the
internal `POST` responses in the API log, then the memory peak over a full day.
`server/work-amo-block-verifier-payload.test.mjs` runs the API function against
the indexer's own selection. To roll back, restore the previous `proof-api.mjs`.

### API memory and summaries install record — 2026-12-27 UTC

With the owner's approval, pull requests 167, 168 and 169 reached the node on
2026-12-27 UTC from commit `07b39163c53b9fa9d22544e75b5d774d84da9a07`, through
the same install tool. Pull request 170 had first added the new file's name to
the tool's create-only list.

- `server/summary-serve-while-refreshing.mjs` was created at 06:39:51 UTC,
  SHA-256 `e783966afafbae6a048dfa604483b315e81bb3a264b73033c5a77cff5f6c22b3`.
  Nothing restarted.
- `server/proof-api.mjs` was merged from `0b476bf0` to `07b39163` at 06:39:57
  UTC, with one gateway, API and worker restart and no restore needed:
  `e35f5fb001e3cb6b78eebaa3de39ee3e29b3febf09a0b3ed649a076b06ee3972` became
  `5dea22ae4ed8d075ee1f9146e7fdf968e404c7e0a339b849627d35921b64f44f`.

The receipts are `api-memory-and-summaries-create-20261227T000000Z.json` and
`api-memory-and-summaries-api-20261227T000000Z.json` in
`/var/lib/proofofwork/amo-forward-settings/`; the times in their names are
labels. `proofofwork-api-summary-build` was not restarted. The accepted overlay
list was refreshed for these two files, from 106 overlays to 107, to manifest
`e63a6ee07d19abf4e6b8aa0f76b6a2d4e1df050c33d3d3e0fb0243934e2dad48`, with
evidence in
`/data/proofofwork-release-backups/node-api-memory-and-summaries-receipts-20261227`.
The runtime archive that followed has runtime SHA-256
`0e2db9e3cdbb490c99178ba9c49510e2dcddfa2a7068a765c7d1ed2646c9d174` and archive
SHA-256 `c83c6ea4fcd0645c4c4dfae975fff9556c7a5435f49e615d5ed54f159d53dcb2`, and
release health verified 39 of 39 archives.

Before the install, the package was rehearsed on a copy of the installed files:
a failed and a good file creation, a failed start, the install, its rollback,
and the 15 earlier rollbacks. The install tool's hash changed with pull request
170, so those 15 commands were given the new hash first; the older copies no
longer run. The merged API also started and answered without network access.

| Check | Before | After |
|---|---|---|
| Block verifier answer | 139.3 to 139.4 MB in 4.5 to 4.9 s | 70.9 to 71.1 MB in 4.6 to 5.1 s, and 7.3 s once |
| Compact summaries answer while one refresh runs | check fails | passes |
| Log transaction read through the bounded cache | check passes | passes |

The third check passed before the install too, so it shows only that the read
still works, not that the limits apply; `server/cached-payload.test.mjs` covers
those. The "before" readings are from 02:25 to 05:26 UTC on 2026-12-27. The
WORK floor display, wallet reservation, mail and ledger checks passed after the
install. The marketplace check passed on its third run: the first ran out of
time while other checks ran, and the second stopped on a 503 while the index
caught up with block 981801.

Public reads 18 seconds apart, timed before and after the install, show the
effect once a saved summary has expired and no new block has arrived:

| Expired summary, same block | Before, median | After, median |
|---|---|---|
| WORK | 7.1 s (7 reads) | 1.0 s (6 reads) |
| Marketplace | 10.2 s (6 reads) | 1.7 s (5 reads) |

These are small samples, not a load test. Reads that had to wait for a rebuild
after the install, most of them around new blocks, still took 3.7 to 16.1
seconds. Marketplace summaries also answered 503 for about a minute after
blocks 981801 and 981809; the two previous versions did the same, with 503 for
15 of 137 and 64 of 599 of those reads.

In the first hour the API did not restart and all 12 pending checks answered
200. One kind of log line looked new, an Electrum time-out on
`blockchain.block.header`, but the replaced version had logged the same line at
05:24 UTC. 503 answers were 57 of 1,424, against 69 of 1,072 in the replaced
version's first hour, mostly while the index caught up with a block. The watch
had treated a confirmed registry balance of zero as an error; a live address
read returned the same zero, so the rule was corrected.

Memory peaked at 7.0 GB in that hour, against 6.2 GB for the replaced version,
which answered fewer requests. The smaller verifier answer has therefore not
been shown to lower the peak, and building it takes about as long as before.
Over 24.1 hours the peak was 9.2 GB, against 8.9 GB in 4.8 hours for the replaced
version and 7.8 GB in 24.1 hours for the one before. It stayed near 7.2 GB for the
first 17 hours, then rose in two steps; the cause of those was not found. Typical
use was 4.3 to 5.3 GB, and the API did not restart.

To roll back, restore this API file before any earlier change to it. The
created file can stay: the restored API does not import it.
`SUMMARY_SERVE_WHILE_REFRESHING_MAX_AGE_MS=0` with an API restart turns off
only the summary change.

### Log and wallet reply install record — 2026-12-28 UTC

With the owner's approval, pull requests 178 and 180 reached the node together
on 2026-12-28 UTC from commit `50c88e6fbebc381bf236103a60f578293520aa22`,
through the same install tool. The owner granted 45,500 bytes; 38,333 were sent.

| File | Update started (UTC) | Before, SHA-256 | After, SHA-256 |
|---|---|---|---|
| `server/db/proof-index-reader.mjs` | 15:40:40 | `e2854c2b9e874bd0a85e5dfc3e44836b81a2e69e13d1cb3b0cf04c96a1ff17c6` | `d91d051cd7ece1cc16ba9142898c70d1564d16a1ae64109e9262a2a9c607b078` |
| `server/proof-api.mjs` | 15:40:47 | `5dea22ae4ed8d075ee1f9146e7fdf968e404c7e0a339b849627d35921b64f44f` | `a3f5c96a923094fceaa29bdee4be515f70e54ce4c8abcb991dfd2f16f6c22251` |
| `scripts/backfill-proof-indexer.mjs` | 15:40:54 | `ae1c112d4e5a0b72fa29cd5f5310f79c84b12bf730f3f0c4ebfc16b5edaf6ba0` | `00cfa1d8efd52b60328e4c1c633c87967f5ab0a643d495f6890cb928d2fb91b5` |

Each update restarted the gateway, API and worker once, the last at 15:40:54 UTC,
and no restore was needed. The receipts are
`log-fixes-{reader,api,indexer}-20261228T000000Z.json` in
`/var/lib/proofofwork/amo-forward-settings/`; the time in their names is a
label. The accepted overlay list kept its 107 overlays and moved to manifest
`e8aa8680bb6e0d67975b590f1897ace031a2429272b224b17fe578a90319e5a4`, with
evidence in
`/data/proofofwork-release-backups/node-log-fixes-receipts-20261228`. The runtime
archive that followed has runtime SHA-256
`941548d819c266a47fb27ddf79c265c1b0e62688f042bc2b5c42ec01bfc14b89` and archive
SHA-256 `7e55ef3f142dcbb44c42b777f905114edd990cbfeead73ce8d496c89b7d9bdbe`, and
release health verified 40 of 40 archives.

A first attempt at 15:39:43 UTC stopped in the install script's own opening
check, before anything was sent: the check expected the backup service to be
idle, and it read "failed" after the previous night's timeout. The check now
refuses only a running backup.

Before the install, the package was rehearsed on a copy of the installed files:
a failed start and a good install of each file, the three new rollbacks and the
16 earlier ones. On that copy 29 of the 38 new Log tests that ran failed before the
update and none after it, and the index recovery check went from 551 to 553 of 558. The
other five are existing differences in the installed files.

| Check | Before | After |
|---|---|---|
| Log page reports proven and pending counts (`scripts/check-log-pending-drift-live.mjs`) | fails | passes at block 982024: 55,736 confirmed, 4 pending |
| WORK floor display, wallet reservation, mail | not rerun | pass |
| Published articles | not rerun | 34 of 34 |
| Marketplace | not rerun | passes on its third run |
| One-hour watch | | 13 clean readings: no restart, 25 answers of 503 and no other 5xx |

The first Marketplace run used a local address by mistake, and the second ran
out of the time its caller allowed. An earlier watch stopped at 15:44 UTC on one
log line it had not seen before (`Proof index mail event overlay failed`), logged
when a mail read met a summary being replaced. The installed changes do not touch
that code, so the line was accepted and the hour restarted at 15:48 UTC.

Refused `/api/v1/log-history` reads, from the API log:

| Reason | 24 hours before | 24 hours after |
|---|---|---|
| Page does not match its summary (what pull request 178 changes) | 74 | 0 |
| Fresh read does not match the exact summary (unchanged) | 16 | 0 |
| Reader's cursor belongs to an older snapshot (unchanged) | 175 | 48 |
| Tip changed during the read (unchanged) | 2 | 2 |
| Page does not match its snapshot membership (unchanged) | 1 | 0 |

The periods are 2026-12-27 15:40:35 to 2026-12-28 15:40:35 UTC, with 162 new
blocks, and 2026-12-28 15:40:54 to 2026-12-29 15:40:54 UTC, with 163. The Log
was read much less in the second: the web server log has 885 answered
`log-history` requests before and 237 after. At the earlier rate about 20 of
those 237 would have been page mismatches, and none was. The cursor refusals
stayed at about 20% of the answered requests.

`/api/v1/log-summary` answered 503 to 11 of 713 reads before and 20 of 193
after. All but one were `fresh=1` reads, which wait for the index after a new
block and which this install does not change: 11 of 65 before and 19 of 61 after.
They were 9% of the reads before and 32% after.

Between 15:55:27 and 15:56:19 UTC four pending items
confirmed before the next summary was published, and the Log page kept
answering. A pending Mail keeping its first time (the indexer's part) has not
been observed in production, so only the local tests cover it.

API memory in use was 7.6 GB, with a peak of 10.3 GB, just before the first
restart, after 33 hours. Sixty-nine minutes after the last restart it was 2.6 GB with
a peak of 4.9 GB. A restart also empties the memory, so this shows no saving.

The first 24 hours of three API runs, read about every 15 minutes:

| | From 2026-12-25 | From 2026-12-27 | This install, from 2026-12-28 15:40:54 UTC |
|---|---|---|---|
| Peak | 7.79 GB | 9.18 GB | 9.50 GB |
| Middle reading in use | 4.58 GB | 4.69 GB | 4.85 GB |
| API requests in the web server log | 12,492 | 16,049 | 24,717 |

Pull request 180 has therefore not been shown to lower the API's memory. This run
answered 54% more requests than the one before it, and a nightly backup and two
restore tests ran during it, so one day cannot show whether it helped. The
API did not restart, and the node's lowest available memory was 94 GB.

To roll back, send the held undo commands newest first: indexer, API, reader.
Each expects the file hash above and restarts the services once. They hold 7,155
bytes. Undoing the API file alone removes the wallet reply change together with
the API's part of the Log change. An API update installed later must be undone
first.

### Liquidity V7 publication record — 2026-12-19 UTC

With the owner's approval at each step, release
`f130a5bf7ce2-20261218T212737Z` (commit
`f130a5bf7ce2005240d51ff77cddd407bc7e8594`, tree
`b3a03689f6ead6175da79c272491303834570337`) replaced
`416c2c1e5d99-20261215T221008Z` as the first V7 release. The order on the UI
host was the one above:

- Retention package, 2026-12-18 21:59 to 22:37 UTC, from a plan that reported
  `packageChain` 17 of 64 used: package
  `6d05d60c014c6b3876965456d9e23ff6175a4b728281b644c9a22780e1791ef8`, config
  `a87d7ebd6326a2a85ca7e12e47978623f087144f86c34de5455a0ff49cf2844e`, revision
  446. 18 of 64 places are used.
- Helper candidates, manifest
  `d13758dd3df536912a5e2933a16a720dfc9e32041ac65ef1995d2ca04eec4738`: stager
  `29f0ab18086abce7a393d172543512d7fbd681314f3e5a85639c118f6970f3aa`,
  publisher `b651a13793ae82ea7e9d6800231c8ad5fd63ab9f06adc493ad0dfdb0481bf506`,
  provenance `bf62264f91a27af0e90b6003e714bf1e43f40bfdcaf48430ebab4d40445c76eb`
  and verified-retention
  `4bdedd4aea6f49e0bd452ed6d3441ed73a8b1c43de6a937b00fc2a8478f4546b`.
- Publication from plan
  `43325b4d6adeb0e586dc142cccff9a3c77048607bf99bc51cb963ee5bee9ae5a`
  (`forward-1`, `deploy-scratch-v1`), 01:17 to 01:53 UTC: manifest
  `247262ed6f98a8e9d626b74185787140f2136f669789bd1dee19a8fa81718fd2`, archive
  `fbdf78d3a9dc5ed9df6a818e25d0ea93f3fdfce3011e444d24356cee1fa6ed96`, all prior
  roots preserved, new rollback root
  `proofofwork-www-pre-f130a5bf7ce2-20261218T212737Z`.
- Caddy phase at 01:55 UTC installed Caddyfile
  `e38c13eb448a785e0b1391f2904cc1c57fade6c7bce2d02f026039b7e8a714c8`; Caddy then
  issued the `liquidity.proofofwork.me` certificate.
- The HTTPS byte comparison finished at 01:58 UTC with 23 hostnames and 3,141
  public files matching the archive.

`deploy/publish/collect_verify.py` does not stop after that comparison. It
runs the lifecycle `complete` step, whose `apply-vps-retention` phase performs
the ordinary rotation. The owner's action-time decision therefore has to be
taken before the collector starts, not after publication. On this release the
collector was started first; the apply phase was frozen with
`systemctl freeze` from 02:41 to 02:42 UTC, before any deletion, until the
owner confirmed the rotation. It then retired the three
`proofofwork-ui-release-0b5182fbb954-20261212T022750Z.tgz` files and
`proofofwork-www-pre-416c2c1e5d99-20261215T221008Z`, and the cycle completed
at revision 453. The lifecycle unit has a 90-minute runtime limit that keeps
counting while frozen.

The Publish renderer carries its own copy of `src/app/seoMetadata.mjs`, which
this release changed, so `npm run check:release-sync` refused until the
renderer was reinstalled. Do not let a capture span a retention cycle: one
taken before a rotation and used after it names the retired rollback root, and
the transfer refuses it. The reinstall from plan
`f1ee6502d21b37881195284d5be5940fe92b19be05221a2ad39e83698a107049` completed at
03:26 UTC with receipt
`/var/backups/proofofwork-ui/publish-render/f130a5bf7ce2-initial`, and the
release synchronization check then passed for all 24 managed products.

## Pay version-one release contract

The additive [Pay protocol](PAY.md) uses `pwpay1:` metadata within ordinary
Mail. New invoice and payment reads require complete independently discovered
raw candidates, canonical Mail closure, supported output-committing author
signatures and exact accepted WORK-transfer evidence where applicable.
The Pay worker/bootstrap witness is separate from Jobs and Permission and
must include malformed candidates. Historical Mail before Pay's pinned
activation is not retroactively an invoice. No schema or reader may introduce
an extra network-value contribution for an invoice face amount or receipt.

`POW_PAY_WRITES_ENABLED` is independently default-closed. Keep it closed until
complete discovery and replay at the exact checkpoint, APIs, Search, Log,
notifications, Wallet/Growth, local recovery/signing and standalone/embedded
surfaces pass the upgrade-coherence gate. Missing evidence remains unavailable.
Any scoped runtime installation preserves accepted overlays and requalifies
the linked-publishing source envelope after adding Pay dependencies. The Pay
UI extends the existing managed family through an additive V6/23-root contract;
prior V3/V4/V5 release artifacts retain their original verification rules.
Source staging, tests, builds and receipts follow the VPS-only policy below.
An unqualified source or blocked storage admission does not authorize writes
or a partial production announcement.

The [Pay release controller](deploy/pay/README.md) separates reader installation,
candidate bootstrap and its one-variable API write gate. The gate adapter binds
the successful scoped runtime receipt, exact source and preactivation checks.
Failure attempts to disable its owned gate while retaining readers; incomplete
recovery requires independent verification and supervised service restoration,
and a failed receipt never becomes a successful activation. A changed recursive
linked-publishing source envelope needs a fresh marker from an actually new
block scanned by the ordinary worker. A same-tip restart or Pay bootstrap cannot
refresh that marker. Preserve existing worker configuration and verify the new
marker and Search before opening Pay; never relabel historical qualification.
Rollback retains the new helper files as recovery evidence, so its recursive
source envelope also differs from the pre-Pay runtime. Verify a fresh marker
for the actual rolled-back source before claiming linked admission restored.

Before every Pay activation capture, use the exact pinned Search hold controller
and installed service/timer hashes, retain its immutable held receipt and marker,
and verify Search is stopped. Keep that hold across capture and apply. Restore
its original timer activation and enablement only after actual gate completion or
verified disabled recovery with restored application services; leave uncertain
outcomes held for supervised recovery. Then verify current Search coverage.
Holding Search does not freeze Core: a changed checkpoint requires fresh actual
preactivation qualification rather than relabeling an earlier result.

The Pay-specific configuration adapter canonicalizes only the unordered
`Requires` and `PartOf` memberships returned for its known units. It preserves
encoded unit names and rejects duplicate or ambiguous serialization. Ordered
configuration, private environment values, command arguments, source/file
identities and all other native guards stay bound; the shared Mail engine bytes
remain unchanged. This tooling repair changes no protocol, API result, economic
count, homepage catalog, Growth assumption/report or standalone/embedded UI
behavior. The exact successor source still needs the normal full build, runtime
and UI deployment evidence, rendered local/production checks and final release
synchronization. Historical failed attempts and separate recovery evidence are
retained in the [Pay operator procedure](deploy/pay/README.md#activation-failure-and-recovery-evidence).

## Storage policy — 2026-10-24

The user requires only the most recent verified backup on the VPS. Live runtime
and source are not backups. Do not create or download local backup, archive,
custody, or full-restoration payloads under home, `/tmp`, or removable disks
without new explicit user authorization. Verify backups on the VPS with bounded
CPU, memory, I/O, and scratch storage. Preserve necessary unique dirty source
with a small patch on the VPS, never a full checkout copy. This policy does
not authorize deleting the working repository, browser data, or wallet state.

This instruction supersedes historical retention requirements for local custody
and accumulated backup generations below. Historical procedures and receipts
remain records of their original releases; they do not authorize recreating
local backup trees.

New profiling captures, test/build output, release plans, logs, and durable
receipts must also stay on the VPS. Compact control metadata may pass through
operator memory, but do not save additional operational artifacts locally.
Release alignment updates the existing primary checkout and preview; stream
the verified VPS-built preview into its existing working location instead of
running a local build. This does not authorize a second local build tree or
archive.

`deploy/publish/collect_verify.py` defines the hash-bound HTTPS verification
against the existing archive and active manifest on the UI VPS. Its path-based
operator wrapper writes local receipts, so the stricter operator policy requires
dispatching the same pinned remote verifier and lifecycle frames with control
metadata in memory and durable output on the VPS. Keep all helper, state, hash,
lock, source, and receipt checks intact. `deploy/ui-retention/lifecycle.py complete`
requires the installed `vps-current-and-one-prior-v1` policy, whose
`offHostCustodyRoot` is null. Its guarded phases preserve the live release and
one fully verified prior release on the VPS, then retire older admitted ordinary
release roots and archives. Historical source/transport evidence stays on the VPS
and is explicitly reported as preserved; the lifecycle does not claim independent
off-host recovery or historical bulk deletion. Capacity, source, checkpoint,
publication, deployment-lock, and receipt checks remain mandatory. The old
`custody.py preserve` command refuses local exports. Historical custody receipts
remain verifiable through authenticated package upgrades.

The October 24 migration separately binds the four observed forward hold-file
access times and the exact `historical-archives-boost-20261002T013023Z` bundle,
whose former configuration reference no longer reliably blocks eligibility.
That bundle stays on the UI VPS with its inventory digest and filesystem identity
verified before and after migration and through later status checks. Original
completion receipts stay unchanged; other eligible bulk still refuses, and this
preservation proof authorizes neither deletion nor a local archive export.

Portable UI source archives require complete local Git history. The builder
refuses shallow or disconnected donor history before allocating a build tree,
and verifies the cloned source again before compilation and archiving. Complete
missing history through authenticated Git operations with bounded VPS resources;
never remove a shallow marker manually or relabel an original archive. Historical
source completion keeps its own evidence and preserves application/dependency bytes.

Ordinary backup rotations remain exact predecessor-pair admissions. The rotation
following `a2a7be66bf49-20261115T031513Z` admits only the outgoing
`064b6991ae2a-20261114T020148Z` archive, its checksum/provenance sidecars and
`proofofwork-www-pre-a2a7be66bf49-20261115T031513Z` rollback root. Execution
requires separate exact owner approval and verified new-current/a2 rollback
evidence. The historical 064/e266 retirement pair and original 1042/c396
authority, receipts, indexes and source-config anchor remain unchanged.
The successor to `d5075ab88cdc-20261115T185350Z` separately admits only the
outgoing `a2a7be66bf49-20261115T031513Z` archive and its two sidecars plus
`proofofwork-www-pre-d5075ab88cdc-20261115T185350Z`. This admission grants no
deletion authority: a separate exact owner approval and verified successor/B
retained pair are required before the native ordinary rotation can execute.
After the previous cycle is sealed complete, install the committed lifecycle
package through `plan-upgrade-complete` and `upgrade` before fresh publication
preflight; later unreviewed pairs still refuse.

For the already-published 9f18 release only, `deploy/ui-retention/reconcile_publication_completion.py` authenticates the installed f63 publication-preserving upgrade and the original forecast before native preparation. Its pure verifier and native-body regression keep the four approved outgoing paths exact and preserve original records. `qualify` is read-only; `apply` requires the owner's exact cleanup confirmation and dispatches unchanged native apply/completion after creation-only reconciliation evidence. A failed phase is not automatically retried. This adapter does not grant future deletion authority or establish that cleanup has completed.

The successor source retains the already-installed f63 lifecycle additions (publication-preserving upgrade verification, frozen scratch-package inventory, and completed transport-retirement evidence). These are source alignment with existing production behavior, not authorization to repeat any transport deletion. Package upgrades must preserve that historical edge; the older Git-only package cannot verify it.

The Boost dedicated-page successor admits only the exact `9f18a0ce7032-20261118T004519Z` / `a4d2d88cd0b0-20261117T045327Z` predecessor pair. This source change grants no deletion authority. Complete the prior cycle and install the hash-bound package before fresh preflight; retire the outgoing a4d2 archive/sidecars and pre-9f18 rollback only after separate owner confirmation and verified successor/9f18 evidence. Historical pairs and proofs remain unchanged.

Run full release builds on the node VPS with bounded resources. The transport
helper's `--bundle-host node-vps` mode streams the exact hash-bound source and
surface artifacts to the UI VPS without storing another local copy. API
`deploy/api-response-latency/release.py capture` likewise writes its runtime
capture on the node VPS and returns only a compact receipt; run its merge/plan
phase on that VPS. Do not download the capture for local planning.

Node logical-backup rotation was changed on 2026-10-24 to retain only the newest
complete routine dumpset. The obsolete October 12 fixed pin and dumpset were
retired through the installed guarded controller after today's
`proof_indexer-20261024T031851Z.dumpset` passed its checksums and PostgreSQL
catalog read. The root-owned pin file remains present and empty, so subsequent
daily backups can retire the preceding set. Current backup health verifies the
latest complete set and enabled daily timer without claiming a fresh full
database restore. Small policy, rollback and completion records are on the VPS under
`/etc/proofofwork-retention/latest-only-20261024`; installed monitor SHA-256 is
`0704fb072a96e9462b48c202e988372581301493f8266960b8a4fd32392a842f`, and policy
SHA-256 is `15070ba9ba11d78a8f3e17e7850a022ea2f99c5ca79d83bb0edef193f0d5b0b5`.
No database or application runtime restart was required for backup rotation.

## Functional upgrade coherence

Every functional change needs an impact record in `release-impact.json`, from the first
implementation through release. Inventory **all** managed surfaces, Computer workspaces
and shared infrastructure. Each review names the affected or compatible behavior and
points to executable evidence. A compatibility decision explains why historically valid
data still reads correctly. The staged hook and CI reject functional changes without an
updated, complete record. Adding a managed surface requires a corresponding inventory entry.

Every update, upgrade and new product explicitly reviews the homepage and product
catalog, shared navigation/icons/SEO metadata, the current Growth model and its
generated reports, and all standalone and embedded Computer surfaces. This is the
standing workflow confirmed by the user on 2026-11-14. New products must appear in
homepage discovery, the Computer launcher/workspace and Growth product coverage.
Review Growth's workload allocation, assumptions, fee elasticity and blockspace
accounting against the actual protocol; derived invoice values, receipts or
read-only views must not add a second demand or accounting lane. Preserve dated
historical model artifacts and regenerate current reports when their source changes.

Record each affected or unchanged decision in the release impact evidence. Ship
the homepage, navigation, model/report and affected product changes together.
Rendered local and production checks must include the homepage, Growth and each
affected standalone and embedded interface, in addition to exact source provenance
and the record-level checks below. A working new hostname does not complete this
workflow, and an unchanged decision requires evidence rather than a placeholder edit.

Trace at least one representative action through the writer and local signer, relay,
parser/indexer, historical backfill and mempool, checkpointed APIs, Search, Log, Growth,
wallet, and standalone and embedded interfaces. Use exact record IDs to compare the
views. Verify old encodings, missing/invalid data, interrupted operations, reorg and retry
when applicable. Test units explicitly: a physical transaction, a logical action, miner
fees, paid proofs and credit quantity can have different counts. Batch rows share one
transfer fee; linked files can have many carriers and one Mail delivery. Preserve authority
and exclude unsupported records from financial totals.

Qualify paired readers first and complete the backfill at a hash-verified checkpoint.
Hold new writers until both current and fallback reads work. If any required lane is
unavailable, retain the compatible reader, report that lane unavailable, and hold promotion.
Record actual rehearsal commands and results on the VPS. During release run
`npm run check:release-sync`; it verifies the source of every affected public surface and
executes the impact record's read-only post-deployment check. Green static metadata alone
cannot establish runtime behavior. A partial rollout or untested surface is an incomplete
release. The policy applies to every upgrade, regardless of protocol name.

### UI archive admission and verification

For a new closed-input release, run `deploy/publish/release.py prepare-closed-input`
on the build VPS. For a fresh census after an earlier preflight uploaded the
same immutable inventory, explicitly add `preflight --existing-inventory` with
the exact original closed-input request. It verifies the root-owned private
file, single link, unchanged descriptor/path identity and exact bytes/hash under
the same deployment lock and lifecycle/capacity gates. Missing or changed input
refuses; nothing is created, replaced or removed by reuse. Ordinary upload stays
exclusive. This is fresh measurement, not reuse of an old capacity admission.
A reviewed deployment-only tooling successor may use the existing artifact via
`artifact_tooling_binding`; record separate tooling provenance and keep final
GitHub/main, primary preview and public UI aligned to the product artifact commit.
Do not relabel an artifact with the tooling commit.

For a fresh direct AMO build, the desktop Node-to-UI source phase uses the
ordinary source unit and its sealed plan. The receiver can wait up to 600
seconds for the existing exclusive deployment lock within the service's
7,800-second runtime. It checks the open descriptor and path identity while
waiting. After it acquires the lock, the receiver rechecks the grant, staged
surfaces, managed archive, capacity and vacant source paths. Only then does
it signal the dispatcher with the plan and source digests. The dispatcher
opens the Node archive after that signal. Both stream endpoints must succeed.
The source terminal binds the original surfaces receipt and is verified by
the ordinary publisher. An exhausted wait or changed lock leaves the source
unread and the failed invocation available for reconciliation.

Preflight and transport re-evaluate the candidate against the
installed stager, current surfaces and pinned helper hashes before sending any
release bytes. The received stage must reproduce the same closure. Historical
plans retain their original accounting, including the 10 GiB floor in their sealed receipts.

The approval granted on November 8, 2026 in Toronto (November 9 UTC) sets the
root reserve for new UI publications to 8 GiB (8,589,934,592 bytes), plus
64 MiB for concurrent growth. Both the capacity
helper and source/surfaces stream receiver check available bytes after charging
the next allocation. The whole-release planner checks the peak for the entire
sequence under the deployment lock. The scratch ceiling is 5 GiB, the backup
ceiling is 18 GiB, the transport ceiling is 9 GiB plus 64 MiB, and the free
inode reserve is 128. The release receives zero credit for deleting or moving
retained data. The source receiver rechecks the verified private stage at its
release-specific path before accepting source bytes. The failed 4779 source phase
left its intent, verified surfaces, stage and managed archive in place. A fresh
release measures existing pool usage, including these retained assets, before upload.

UI storage health independently warns below 12 GiB and reports critical below
10 GiB. Operators can see that alert even when a new publication passes the
8 GiB allocation check. Node storage policy and filesystem reserved blocks use
their own thresholds.

The publisher checks a bounded 8 MiB verification workspace before exchange.
The provenance helper authenticates the archive, streams its entries and checks
paths, file modes, exact bytes, surface tree hashes and index asset references
against the staged release. It does not unpack a second surface tree. The
guarded tooling installer verifies both the current and fallback archive on the
UI VPS before promoting the two helpers. None of these checks permits removal
of active source, archived upload evidence or a previous release hold.

The publisher counts every prior served path, every distinct referrer/target
edge and every raw reference match. Limits follow the exact **prior live
family**, independently of the incoming release:

| Prior family | Served paths | Distinct edges | Raw matches |
| --- | ---: | ---: | ---: |
| Earlier families | 1,600 | 5,632 | 1,441,792 |
| V5, 22 roots | 1,664 | 6,400 | 1,507,328 |
| V6, 23 roots | 1,856 | 7,424 | 1,638,400 |

Planning, copying and pre-exchange validation enforce the same family limits.
The November 15 measurements and retained failure evidence are recorded below.
The earlier November 3 `54088ca155bc` measurement remains historical evidence:
1,650 paths, 6,182 edges, 1,417,130 raw matches and 93,483,071 dependency bytes;
its V5 calibration used 1,664 paths and 6,272 edges. All byte, path, ownership,
collision, storage and timeout guards remain independent. Run
`node --test scripts/check-pay-ui-compatibility.test.mjs` to exercise both
shipped parsers, copying and the capacity model at the family boundaries and
one over, including V5-to-V6 and future V6-to-V6 transitions.

For a new V5 build, `release.py prepare-closed-input BUILD_RECEIPT REQUEST --private-staging`
prepares the opt-in request. Preflight with `--closed-request REQUEST` and plan
with `--input-storage deploy-scratch-v1`. The receiver verifies the complete
surface archive before sharing identical bytes inside its new input directory.
It records original timestamps and verifies the resulting hardlink groups.
The stager admits the full copy before it starts. The source arrives only after
the completed candidate's measured allocation, archive and input receipts pass.
The publisher checks them again before exchanging roots. The native exchange helper rechecks the four
original fallback objects under the same deployment lock immediately before
the root exchange. Each phase pays its
own byte and inode charges. Existing releases, rollback material and source
directories supply no space credit.

On November 10 the user approved one additional exact retirement transition:
current `d4eeffaf28f1-20261109T160000Z`, previous
`69c31f4e1dcd-20261109T051556Z`. After the replacement publication and its
retained pair are verified, the lifecycle may retire only the previous
release's `.tgz`, `.tgz.sha256`, `.tgz.provenance`, and the rollback root
`proofofwork-www-pre-d4eeffaf28f1-20261109T160000Z`. Both publication and
storage validators require this exact pair and four-path set. The historical
approved transition remains replayable. Missing or additional paths, any
overlap with the separately preserved fallback, and future predecessor pairs
still refuse. No source checkout or other evidence is authorized for removal.

On November 11 the user separately approved the next exact predecessor
transition: current `d9fa69d9e1e4-20261110T210615Z`, previous
`d4eeffaf28f1-20261109T160000Z`. Only after replacement publication and
verification of the new current/prior pair may the lifecycle retire that
previous release's `.tgz`, `.tgz.sha256`, `.tgz.provenance`, and rollback root
`proofofwork-www-pre-d9fa69d9e1e4-20261110T210615Z`. The current d9fa69 release
becomes the immediate rollback; the separately held c3969c39 fallback and all
other source and evidence remain preserved. This approval does not release
any failed-transport cleanup hold or authorize a capacity-limit change.

The user separately approved the November 11 exact health-cleanup scope:
retire only the obsolete `69c31f4e1dcd-20261109T051556Z` UI source checkout
and the 672 manifest-listed duplicate files in the failed November 10
`175832Z` transport. The complete verified source archive and recovery metadata
remain in the node’s private `/data` recovery workspace, with both retained archives
and verified restored trees outside the `/tmp` age-cleanup rule. The custody receipt
binds those durable paths without changing the original recovery proof. The partial
DNS banner, all transport directories, immutable
receipts, current/prior release pair and held fallback remain. Original retired
inode identities cannot be recreated. The new superseding receipt records that
qualification; it does not rewrite old plans or claim their original-inode replay
still passes. `deploy/health-cleanup/retire.py` binds the exact manifests, reviewed
recovery proof and supplemental durable-custody receipt, native helper hashes and
fresh identities, runs reference and
lifecycle checks under the deployment lock, and journals each descriptor-relative
removal. An interrupted intent requires reconciliation, never blind retry. Cleanup
evidence is bounded in the existing backup evidence pool, outside deployment
scratch. The publisher floor stays 8 GiB plus 64 MiB growth, the scratch cap stays
5 GiB, and the separate 10/12 GiB monitor thresholds do not change. Publication
must obtain fresh admission after cleanup; a hypothetical margin is not a reservation.

The read-only rehearsal for the `e6a53e4d` build against `54088ca1` left
186,252,318 bytes above the root reserve and 352,776,192 bytes below the
scratch ceiling at the tightest respective phases. The backup and transport
pools retained 1,084,685,342 and 176,345,088 bytes of headroom. These are
observations of that build and filesystem, not reservations. A future release
needs a fresh build receipt, capacity measurement and completed retention proof.

For the publisher-only successor to the November 3 helper installation, the
scoped installer checks the original prepare, qualification, installed and
status receipts before exchanging the publisher under the deployment lock.
It keeps the stager at its original inode and records the publisher transition
in a separate journal. The candidate must match the reviewed fence and
preserve the four original fallback objects. The native publisher has a
40-minute execution deadline, followed by up to three minutes for rollback.
Its systemd unit has a 70-minute limit covering the outer checks and its SSH
caller waits up to 75 minutes.

The November 3 fallback for `c3969c39c2b2-20261101T051206Z` remains in its
original rollback root `proofofwork-www-pre-54088ca155bc-20261103T032112Z`.
Its managed archive, checksum and provenance sidecar stay at their original
paths. Two immutable admissions bind this four-object hold. When checking a boot-log
rotation on an older installed release, the verifier uses the candidate storage
module and its matching admission policy against the original config, state
and completion receipt. It must verify the four objects while the introducing
release is still current. The lifecycle
verifies the full rollback tree, archive inventory, checksum and sidecar
against those admissions, including file bytes, inode identities, ownership,
permissions and extended attributes. Preflight and the locked pre-exchange
check bind the same hold to the release. After publication the native lifecycle
verifies it again in the admission and completion records. A missing or changed
object, a different admission, any other eligible object, or a nonempty
move or deletion plan blocks completion. The hold supplies no capacity credit
and subsequent releases do not acquire additional holds automatically.

## AMO background browsing snapshots

`/api/v1/marketplace-browse` is a display-only read model separate from strict
summary, listing-history and wallet authority reads. A bounded background build
verifies the complete listing book and summary at one canonical checkpoint before
atomically publishing an immutable version. API startup prewarms this view;
periodic and requested refreshes coalesce into one active build. An unavailable
initial build returns an explicit warming response. Failed later observations
retain qualified prior data within the bounded retention policy.

Summary and server-filtered, sorted listing pages share a version and observation
time. Continuation binds the exact query and version; evicted or expired versions
require restart. The client requests 25 listing rows; the endpoint permits at most
100. Asset, confirmed-seal status, search and sort filters bind every cursor. The
summary request includes only one listing row and the independent page request
omits the summary. `refresh=1` queues background work; `fresh=1` and `nocache=1`
are rejected so this endpoint cannot impersonate a fresh authority read.

The store permits one active build, waits 60 seconds after completion before its
next periodic build, and coalesces requested refreshes with a 15-second minimum
interval. It retains at most two versions for ten minutes. A separate 15-second
chain observation evicts known reorganized checkpoints and schedules a rebuild;
pending ticket spends are observed during complete builds. Memory, listing count
and structural budgets bound each snapshot. Nothing survives an API restart as
accepted browsing evidence.

Reading a published page performs no relational reconstruction
or fresh whole-book Core sweep. Existing authority readers still perform those
checks, and browser displays never seed wallet/signing readiness. Pending spends
and chain changes are observed by background revalidation, so the endpoint makes
no claim that a retained ticket remains currently buyable.

This browsing contract supersedes the per-entry complete-book download described
in the historical release below. It does not alter the strict `fresh=1` summary
contract, complete-history cursor evidence or any transaction admission gate.

`deploy/amo-browse/` captures and merges only `server/proof-api.mjs` plus the new
`server/amo-browse-snapshot.mjs` helper over the accepted live runtime. Its
`proof-of-work-amo-browse-scoped-runtime-v1` receipt binds the released source,
exact before/after hashes and dependency hashes. The existing preservation and
monitoring lifecycle accepts this exact two-file scope; accepted reader overlays,
service configuration, canonical databases and protocol pins remain preserved.
Capture, plans, tests, rollback state and source archives stay on the VPS under
the current storage policy.

## AMO read reliability and monitoring — 2026-10-24

The complete AMO book batches up to the existing 5,000-listing materialization
ceiling into canonical listing, activation-latch and frozen-term queries in one
read-only repeatable-read transaction. It reuses the same row and frozen-position
validators. Missing, duplicate, malformed or noncanonical witnesses still fail
closed, and the complete book must still match its relational checkpoint and
fresh Core reconciliation. Marketplace overlay enrichment awaits the live quote
before binding a derived snapshot, preserving exact values and snapshot lineage.
The full marketplace regression check binds Token, WORK and Growth to one
fresh exact-tip ledger ID and checks their component IDs at that height and
hash. Marketplace may use the ledger ID directly or a child ID reproduced
from its immediate parent and the returned listing-authority evidence or
reconciled ID listing IDs. Its registry, token, work floor and provenance
must carry the same checkpoint and Marketplace ID.

When attaching V6 and V8 estimates to these reads, use the canonical
network value belonging to the response. WORK carries that value under
`floor` and Marketplace under `workFloor`. A token response without an
oracle has an empty estimate map. V6 can reuse tip-bound declaration and
index readiness across these reads while estimating each response separately.

Overlapping registry SQL reads coalesce without sharing mutable caller evidence.
Summary reads project only the requested component from PostgreSQL while keeping
the full canonical eligibility predicates. A fallback chain does not repeat the
same indexed marketplace read after it has already failed in that chain.

Component selection extracts the large sufficient-state, summary and totals
JSON fields once per candidate row through a lateral SQL projection. The
optimization retains every canonical eligibility predicate, candidate ordering,
lookback bound and requested-component check. It does not narrow history or
weaken rejection of malformed snapshots. The PostgreSQL equivalence test checks
both selectors, older eligible candidates, malformed JSON shapes and spill-free
execution against current authenticated data using read-only transactions.

Wallet token response assembly owns a private readiness context. After its
owned read-only snapshot commits successfully, only internally registered,
settled positive readiness evidence may enter that context. Each later reuse
still reads the compact epoch/postmaster checkpoint and observes the original
pending-expiry bound. Forced admission, final Core and mempool sweeps retain
their existing gates. Negative results, in-flight promises and payload flags
cannot seed this context; separate callers and single-flight joiners do not
inherit it. Outside owned snapshots, identical pinned full audits retain their
existing coalescing while each request checks its own compact fingerprints.
Response completion deactivates the context and clears its maps,
including for delayed asynchronous continuations. The accepted node snapshot
overlay is integrated through the reviewed, hash-bound merge and tested after
the actual transaction commit; it is not replaced by canonical source alone.

Wallet readiness admission shares only an account-independent preliminary
readiness audit before opening each owned wallet snapshot. The single audit
runner has a bounded queue and removes canceled waiting work; each queued task
retains its own asynchronous context. A running audit retains its slot through
actual cleanup. The preliminary read owns a separate read-only connection and
cannot borrow a wallet snapshot. Only settled, frozen, complete positive proof
from a successfully committed preliminary snapshot may enter the existing
shared readiness cache, with its original epoch and pending-expiry bounds.
Each wallet snapshot independently rechecks the compact epoch, postmaster,
pending expiry and closing Core/mempool evidence. Preliminary work consumes the
original wallet deadline rather than adding another wait budget. Canceling one
subscriber leaves other subscribers intact; the last subscriber cancels owned
work. Aborted, expired and negative proof is never promoted. A failed proof
retains the existing branded unavailable response instead of starting legacy
recovery. No protocol, balance, transaction signing or freshness rule changes.

Wallet response assembly propagates an explicit Q16 proof-readiness refusal
instead of starting the legacy recovery chain and repeating the same failed
proof. The reader's opt-in refusal is privately branded and shared with every
single-flight joiner; ordinary missing-data results and unrelated lookup errors
keep their existing fallback behavior. The response uses the existing
`CANONICAL_WALLET_INDEX_UNAVAILABLE` status, so clients retain their qualified
last-good view and wallet actions wait for fresh proof. Refusals are never
cached as authority, and the next request evaluates readiness again.

Non-fresh connected Wallet token summaries group eligible confirmed event
positions first. PostgreSQL joins only possible duplicate positions to the
transaction and canonical block tables, then applies the same distinct
event-ID check and diagnostic. The candidate scan uses the existing position,
protocol and activation predicates in the same SQL snapshot. Wallet still
reads exact account balances, pending membership, listings and history from its
existing projection. Fresh summaries, full Wallet token reads and broadcast
use their existing proof paths. The disposable PostgreSQL fixture compares the
two audit queries across a same-height reorg and a concurrent writer commit.
The holder projection preserves the exact decimal and integer subatom strings
for incoming and outgoing Q16 pending deltas. The Wallet overlay fixture
checks both signs, pending removal and a same-height hash change against the
same checkpoint in the full and narrowed reads.

Pending WORK confirmed-base validation constructs its final state from the
already detached per-record JSON copies and freshly created definition and
holder records. It avoids copying the complete state a second time. The returned
state shares no mutable objects with its input.

Each pending WORK verifier run loads and validates that confirmed base once. The
readiness epoch is sampled before the load and again as the final step, and any
difference refuses the run. Every relational table behind the base advances the
epoch in the transaction that changes it, so a second complete load could only
repeat the same rows. Exact positions, conservation and the V8 and canonical
payload commitments are still checked on that load. Core, index, mempool, absence
and confirmed-removal evidence, the recorded transition commitment and historical
listing scopes are still read at both ends.

The load, the validation and the opening proof of the tip transition run in one
worker thread, so parsing the full history no longer holds up other API answers.
The API's main thread keeps request authentication, every Core read, the readiness
epoch and coverage reads at both ends, the replay, and its own closing proof of
the transition, which must equal the worker's. The queries, the validator and
every refusal are unchanged. The worker has
a 4,096 MB heap cap, its own pool of at most 8 database connections named
`proof-index-pending-check`, and a 27 second deadline that includes queueing,
because the indexer abandons the request after 30 seconds. A worker error,
a full queue or a missed deadline refuses the run; there is no fallback on the
main thread. A full heap is different: it usually stops only the worker, but Node
can abort the whole API, so the cap is four times the 1,024 MB that the load was
seen to fit in. Measure it again as the WORK history grows. The readiness audit inside the load is no longer shared with other
requests on the main thread, so both may run it for the same epoch.
`scripts/check-pending-stage-closing-fence.test.mjs` fails if a table reached by
the load is neither covered by the epoch triggers nor a reviewed exception.

With the owner's approval this change reached the node on 2026-12-24 UTC, from
commit `f81327c8`, through the same install tool. Two files were merged from
`6e08ce72` to `f81327c8`, with one gateway, API and worker restart each, and
neither needed a restore:

- `server/db/proof-index-reader.mjs` at 02:26:41 UTC:
  `a9cda77a37f5f8e2d607d08bb6c3b58c0a30d88ffb9fbdbdb7202b3cf4741821` became
  `8e61cbd57d88f791e2223d50ee63220fc19488d7811edf7582bde82a51bd9cfe`.
- `server/proof-api.mjs` at 02:27:53 UTC:
  `7ed8c8ef484f9b83305bb84d5a6c9fef75f6f181bbc9c663d82fa0b59562b946` became
  `8ce37cbbcbda0b04305758a99669975b76ed556d33d378ef054e8a70b4402e2a`.

Before any restart, the new worker ran twice on the node from a temporary folder,
with read-only database sessions. The six complete loads took 17.4, 16.0, 20.4,
16.2, 15.3 and 17.4 seconds against the 27 second deadline. The 20.4 second run was
over the 20 second limit set for the trial, so the install stopped there and the
owner approved it after the second trial.

The receipts are `pending-check-load-reader-20261224T030000Z.json` and
`pending-check-load-api-20261224T030000Z.json` in
`/var/lib/proofofwork/amo-forward-settings/`; the time in their names is a label.
`proofofwork-api-summary-build` was not restarted. The reader had to go first:
the earlier reader drops the closing state that the new API needs, so the new API
with the old reader would refuse every pending check.

The accepted overlay list was refreshed for these two files, 106 overlays before and after,
to manifest `e3be4acee8e08932dbdee14a9ba56ec91c68a4a6d11b70ec423409038adcce77`,
with evidence in `/data/proofofwork-release-backups/node-pending-check-load-receipts-20261224`.
The runtime archive that followed has runtime SHA-256
`8ac1232dff191625e457defcce6a2c983dad20c2f8d1f3859d779a3539a2e4b9` and archive SHA-256
`3d190eda7e751a18d2fda1624cea907a1fdbedb4340151bc272f764c88285128`, and release
health verified 36 of 36 archives. The WORK floor display, wallet
reservation, batch status, marketplace, mail and ledger checks all passed. To roll
back, restore the API first, then the reader, and both before any earlier change
to the same files.

Timings from the API log, the 2.8 hours between the previous install and this one
against the first 3.0 hours after (ms). Route rows count only answers over one
second, which leaves out cached ones:

| Reading | Before: runs, median, p90, max | After: runs, median, p90, max |
| --- | --- | --- |
| Pending WORK check | 28, 21,782, 30,790, 38,054 | 26, 18,292, 20,826, 22,866 |
| Marketplace summary | 34, 7,060, 11,038, 25,665 | 36, 7,191, 10,135, 13,192 |
| WORK summary | 38, 5,764, 9,932, 21,289 | 42, 4,915, 7,202, 11,461 |
| `snapshot-assembly` | 351, 3,016, 5,840, 17,384 | 253, 3,190, 6,767, 12,998 |
| `full-audit-execution` | 343, 3,159, 4,258, 10,057 | 313, 3,134, 3,699, 12,594 |

The pending check is about 3.5 seconds shorter at the median, and none of the 26
passed 27 seconds, against 4 of 28 before. Large test reads slowed the node for part
of the earlier period, so its slowest values are probably too high. The page medians
moved little: the WORK summary was shorter and the Marketplace summary was not. The
summary route check still failed about as often, 8 of 36 against 9 of 34. 503
answers fell from 150 to 71 with different traffic, which does not show a cause.

One pending check was refused in that time, because block 981394 arrived while it
ran, which is the intended refusal. No check met the worker's deadline or memory
limit, no new error type appeared and the API did not restart. Its memory peaked at
10.5 GB, against 6.7 GB for the version it replaced and up to 9.9 GB for others since
2026-12-20. The time the main thread spends on a check was not measured on the node.

The worker keeps its last validated base in memory, because about half of these
runs repeat on a block whose confirmed history has not changed. The epoch cannot
show that, since every pending publication advances it. The worker therefore
hashes the row versions (`xmin` and `ctid`) of every confirmed row that can shape
the base, in one statement, before each load. It answers from the kept base only
when that digest, the height and the block hash all match, the readiness audit
passes again and the transition proof again equals the kept one. A changed row,
even one rewritten with the same values, a failed digest or a missing table means
a full load. A new worker starts with nothing kept. The digest leaves out waiting
transactions and events, except pending sales and closes and any transaction a
listing names. `scripts/check-pending-stage-closing-fence.test.mjs` also fails
if the load reaches a table that the digest neither covers nor lists as a reviewed
exception.

With the owner's approval this change reached the node on 2026-12-25 UTC, from
commit `067a647f`, through the same install tool. Two files were merged from
`f81327c8` to `067a647f`, with one gateway, API and worker restart each, and
neither needed a restore:

- `server/db/proof-index-reader.mjs` at 20:39:52 UTC:
  `8e61cbd57d88f791e2223d50ee63220fc19488d7811edf7582bde82a51bd9cfe` became
  `e2854c2b9e874bd0a85e5dfc3e44836b81a2e69e13d1cb3b0cf04c96a1ff17c6`.
- `server/proof-api.mjs` at 20:41:34 UTC:
  `8ce37cbbcbda0b04305758a99669975b76ed556d33d378ef054e8a70b4402e2a` became
  `b9dfd570e1841455a683e4b0b863cfb5d0d0a0b2a1e75d345cac02698e54fc19`.

Two checks came first. Read-only samples compared the row digest with the
confirmed state of every published stage for 24.3 hours between 2026-12-24
03:31 and 2026-12-25 20:37 UTC, with gaps of 3.8 and 13.0 hours when the sampler
stopped. In 112 blocks there were 106 repeats with the same digest, all with the
same state, and no block whose digest changed. Eight samples taken as a new block
arrived were left out. Then the new worker ran on the node from a temporary
folder with read-only database sessions: complete loads took 16.0 and 15.7
seconds, reused answers 1.7 and 1.7 seconds, and all four answers were identical.

The receipts are `pending-check-reuse-reader-20261225T000000Z.json` and
`pending-check-reuse-api-20261225T000000Z.json` in
`/var/lib/proofofwork/amo-forward-settings/`; the time in their names is a label.
`proofofwork-api-summary-build` was not restarted. The reader had to go first: the
new API imports two functions that the earlier reader does not export, so with
that reader it does not start.

The accepted overlay list was refreshed for these two files, 106 overlays before and after,
to manifest `7de3c2902e1ec7a058792b860d02a3efff70ba3bac59e9de9641ef1dbc948b1c`,
with evidence in `/data/proofofwork-release-backups/node-pending-check-reuse-receipts-20261225`.
The runtime archive that followed has runtime SHA-256
`d74719a8d19a80bf05424fe179f1018ac7e4c90d649ce7281cf5a1b2d770ffdc` and archive SHA-256
`26fa466a344dc0e138afd3d2564ec82e30aa186c381c4f2452713e67d18153eb`, and release
health verified 37 of 37 archives. The WORK floor display, wallet
reservation, batch status, marketplace, mail and ledger checks all passed. To roll
back, restore the API first, then the reader, and both before any earlier change
to the same files.

Timings from the API log, the 3.0 hours before the install against the first 3.0
hours after (ms). Route rows count only answers over one second:

| Reading | Before: runs, median, p90, max | After: runs, median, p90, max |
| --- | --- | --- |
| Pending WORK check, all | 29, 17,897, 18,920, 19,804 | 26, 7,709, 18,829, 19,735 |
| First check on a block | 15, 17,748, 18,791, 19,080 | 12, 18,528, 19,036, 19,735 |
| Repeat on the same block | 14, 18,103, 18,920, 19,804 | 14, 5,878, 6,391, 8,002 |
| Marketplace summary | 31, 7,078, 8,466, 13,593 | 38, 7,188, 8,691, 12,175 |
| WORK summary | 36, 4,334, 7,427, 8,816 | 44, 4,963, 8,823, 22,504 |
| `snapshot-assembly` | 669, 3,072, 5,307, 15,254 | 305, 3,140, 5,692, 8,712 |
| `full-audit-execution` | 353, 3,154, 3,770, 9,851 | 302, 3,078, 3,556, 6,262 |

All 14 repeats were short, so 14 of 26 checks reused the kept base. A first check
still loads everything and was about 0.8 seconds longer at the median, more than
the 0.5 seconds the digest was expected to cost. The two groups are split by block
and time; the log does not mark a reused answer. No check was refused, no worker
deadline, memory limit or new error type appeared, and the API did not restart.

The pages did not get faster. Both summary medians were slightly longer, and the
longest WORK summary answer, 22.5 seconds, came within eight minutes of the
restart. The summary route check failed 2 of 36 runs against 5 of 36. 503 answers
were 88 of 2,520 against 120 of 3,543, about the same share.

API memory peaked at 5.8 GB in these three hours, against 10.5 GB in the first
three hours of the version it replaced, and did not climb across blocks. That
version reached 12.5 GB in its 42 hours. After 24.1 hours the new version had
peaked at 7.8 GB, against 11.2 GB at about 10 hours and 12.5 GB by about 39
hours before. Its lowest readings rose by about 1 GB overnight, then held
nearly level for 12 hours; typical use was 0.6 GB higher in the last three. The
15-minute log has a gap from 01:10 to 01:38 UTC on 2026-12-26, when the
desktop app running it restarted; the peak comes from the node, which kept counting.

One live canonical summary build qualifies each WORK batch and WORK Mail batch
family once. The activity log and the token tables both need those families;
whichever reads one first verifies it, and the other waits for that work and
reuses it. Each reader still compares every record it loaded with the verified
family, so a record that changed between the two reads refuses the build. A
failed read discards everything shared so far. The shared families exist only
during that one build: they are never kept for another build, request or block,
are never offered to a different database pool such as a wallet snapshot, and
are not used by replay builds. A family with a remembered check, described below,
needs no second complete check in a later build. The build's before and after Core checkpoint
checks are unchanged. `server/db/shared-batch-evidence.test.mjs` covers the
scope.
`deploy/amo-forward-activation/helper-update-node.py` also accepts
`server/db/work-batch-reader.mjs` and `server/db/work-mail-batch-reader.mjs`,
so each reaches the node as its own one-file update with the existing hash
fences, drained restart and automatic restore. Install the ordinary batch
reader first: the Mail batch reader imports the shared scope from it.

Each live canonical summary build logs one private
`work-batch-proof-timing` line when it ends. For each batch lane it gives
counts and milliseconds only: reads, candidate rows, proof pages queried,
queried ids, evidence rows, time waiting for the other reader, time reading,
time in the page queries and time in the family expansion queries. It holds no
record, address or identifier, is never written outside the build's own log,
and a logging failure cannot change the build's result or error.

The batch readers fetch proof by family, not by pages of requested ids. One
indexed read names the family of every requested row, using the same row filter
as the evidence read. Each family is then read once, eight to a query, with at
most three queries in flight when the reader holds a connection pool; a single
client, such as the worker's transaction or a wallet snapshot, reads one group at
a time. Results are applied in a fixed order after every
started query settles; after a failure no new query starts and the first failure
in that order is raised. Every requested row is still compared in full with its
verified family, and a row whose family is not named or not returned is refused.
The timing line adds `keyQueries`, `families`, `keyMs` and `fetchMs`.

Private marketplace timings use the existing bounded observer: `snapshot-assembly`
covers summary assembly, with nested `ledger-source-market-overlay`,
`closing-core` and `confirmed-summary` timings for the indexed overlay, listing
reconciliation and canonical WORK book respectively. `confirmed-barrier` covers
the independent final summary checkpoint. These timings contain no wallet or
listing payloads and cannot alter successful results or rejection behavior.

Inside a summary build, the same observer also times the steps of the two
longest load-phase reads. The activity read reports `activity-events-query`,
`activity-transfer-fees`, `activity-mint-payments` and `activity-normalize`.
The token summary read reports `token-current-tables`, `token-checkpoint-state`,
`token-precision-policy`, `token-market-v4`, `token-listing-policy`,
`token-amo-v5` and `token-lifecycle-positions`. These step timers record only
inside an existing timing scope, so ordinary public reads log nothing new, and
they never change a result or a failure.
`deploy/amo-forward-activation/helper-update-node.py` also accepts
`server/wallet-read-observation.mjs` as its own one-file update with the
existing hash fences, drained restart and automatic restore; the runtime copy
carries no production overlay. Install it before the index reader, which
imports `measurePrivateStep` from it.

Each confirmed or summary-only indexer run that writes a block or asks for a
summary build ends with one private `after-block-timing` line. It gives the last
block height written, how many blocks were written, whether a new snapshot was
published, and milliseconds for these spans in run order: `startup`,
`block-read`, `block-rows`, `credit-balances`, `block-commit`, `scan-finish`,
`repairs`, `checks-before-build`, `build`, `checks-after-build`, `store`,
`prune` and `finish`. Each span closes the time since the previous mark, so the
spans add up to the run. `build` includes a refused request, and a refused or
skipped publication reports `published` as false; time spent on its later
checks is then in `finish`. Pending-only runs and idle scans log nothing. The
marks are synchronous, never throw, and cannot change a write or a failure.
Reading them needs one caution: `blocks.indexed_at` is the block transaction's
start, not its commit, so it is earlier than the moment readers see the block.

With the owner's approval the timing lines reached the node on 2026-12-23
UTC in two steps through `deploy/amo-forward-activation/helper-update-node.py`,
both from commit `3825631d`. The helper went first, because the new indexer
does not load without it. `server/wallet-read-observation.mjs` was replaced at
03:21:28 UTC:
`a834b6770d76c7caaa12301c124374ec6a785c6bbb9e0cb327a55bd84324819a` became
`85873bb9c6d8c4eeeffc9294c392fbe3bd3c1e01e7f4a3f66bf79b7218d51b98`.
`scripts/backfill-proof-indexer.mjs` was merged from `4344aaa2` to `3825631d` at
03:22:35 UTC: installed bytes
`393cdf0eb16b609cfddc98de3acc52bc27b4c2dd9c985e9a3f99765af8820ef6` became the
reviewed result
`63aaa49c49fbff55a07745f7a7d253b8656ba796dd6159d744f43607d625034e`.
Both completed without a restore.
The receipts are `after-block-timing-helper-20261223T030000Z.json` and
`after-block-timing-indexer-merge-20261223T030000Z.json` in
`/var/lib/proofofwork/amo-forward-settings/`; the times in their names are
labels, not start times.

One refresh of the accepted overlay list covered both files, 106
overlays before and after, to manifest
`242cb7c14bd2117530d907bd8c2b75a10ea42507cb4e63bef84d769083f0abd7`, with
evidence in
`/data/proofofwork-release-backups/node-after-block-timing-receipts-20261223`.
The runtime archive that followed has SHA-256
`5d8ba82397d1b80bab66661377ac1fea77d0a143ef29da7a14b1706c3b77b4ae`, and release
health verified 32 of 32 archives. The WORK floor display, wallet reservation,
ledger and mail checks passed. The marketplace check failed twice while blocks
981265 to 981267 were landing, once on its 10-second lookup limit and once on a
wallet read that stayed unavailable for about 50 seconds after the last snapshot
was published, and passed on a third run. That wallet read was not traced.

To remove the timing lines, roll back the indexer only. The helper then holds one
unused export. Removing the helper under the new indexer would stop indexing.

The first timed block was 981265, published, with a total of 78,538 ms: startup
177, block-read 4,826, block-rows 3,914, credit-balances 11,480, block-commit 27,
scan-finish 76, repairs 1,400, checks-before-build 9,459, build 34,878,
checks-after-build 6,371, store 2,004 and prune 3,925. One block shows the line
works; it is not a typical timing.

This install did not include the new-block priority and the shorter credit
balance step described next. Both were installed later the same day; that
record follows them.

A new block takes priority over two kinds of work that it makes obsolete. While
the best-effort pending scan runs, the worker polls Core once a second. When Core
extends the confirmed checkpoint, the worker stops the scan, defers the cycle
through its existing tip-advance path and indexes the block. A stopped scan is
not a failure: its open transaction rolls back, as it does when the service
stops. At most two scans in a row can be stopped this way, so close blocks
cannot keep the pending scan from finishing. While a live summary build runs,
the indexer watches Core the same way and stops waiting once the block it is
summarizing has a successor. The API would refuse that build at its final
checkpoint check: over 137 blocks on 2026-12-22 all 16 such builds were refused,
a median of 14 seconds after the new block arrived. The API may still finish the
abandoned build. A reorg, a failed poll or an exact-checkpoint build changes
nothing here. The confirmed scan itself is never stopped.

The block that reaches the tip still replays every confirmed credit event and
proves each supply, but writes only the `credit_balances` rows that differ from
the replay, including rows that no longer have a holder. A block without a
balance change writes none. `credit_balances.updated_at`, and a holder's
`updatedAt`, is therefore the time that balance last changed, not the time of
the last indexed block.

A WORK batch or WORK Mail batch family passes its complete check once. The indexer
then remembers it in `proof_indexer.meta`, under `workBatchChecked:…`, with a
digest over the stored version of every event, transaction, block and transition
row that the check read, and a digest of the checking code. Each reader compares
both in the statement that needs the family; any difference means a complete
check. The indexer checks the confirmed families that have no such entry, which
are new ones, those with a changed row and, after an update of that code, each
one once: early, while Core returns the next block, on the pool's idle
connections; inside the block transaction, before the balance replay reads a row;
and before the summaries, because the repairs after a scan complete a new family's
rows. An active canonical rebuild and a one-connection pool never check early, and
the wait ends before the block's last chain check. An early check only saves time:
whoever needs a family without an entry checks it. One private `work-batch-check`
line gives the number of families and the time. `WORK_MAIL_BATCH_SENDS.md`
describes the short rows that go with a remembered Mail family.

With the owner's approval the new-block priority and the shorter credit balance
step reached the node together on 2026-12-23 UTC, both from commit `3874b7d4`,
through `deploy/amo-forward-activation/helper-update-node.py`. Four files were
updated, each with a gateway, API and worker restart; none needed a restore:

- `server/db/work-batch-reader.mjs`, replaced at 17:17:08 UTC:
  `0daa37f780e8d3c50f5c0a503cbdb8511c324badf9c83312d985a6ddfd678177` became
  `c9e006d927173cd5f433d3ccbd8e030389ffab0a695079c2a86c47f8850df94a`.
- `server/db/work-mail-batch-reader.mjs`, replaced at 17:18:01 UTC:
  `8889e51b96a7be0f4aa3045b0ef05932863541ee8b1294784d48fb8b88c1a82f` became
  `7e72ccc8718595f693f25284d5ed4634bf38cc9b27e800d2d0876f8b326388f0`.
- `scripts/run-proof-indexer-worker.mjs`, merged from `3825631d` to `3874b7d4`
  at 17:18:50 UTC:
  `e63d354f0812de155667da1ab03e01d10fc87126290032e16e5625dd9c8d5b55` became
  `716c871205f818153acd88d7cf7986f4cf1c02c1356be0e670dfcafe3d03619a`.
- `scripts/backfill-proof-indexer.mjs`, merged over the same commits at 17:19:52
  UTC: `63aaa49c49fbff55a07745f7a7d253b8656ba796dd6159d744f43607d625034e` became
  `ae1c112d4e5a0b72fa29cd5f5310f79c84b12bf730f3f0c4ebfc16b5edaf6ba0`.

The receipts are `combined-indexer-{batch-reader,mail-reader,worker,indexer}-20261223T180000Z.json`
in `/var/lib/proofofwork/amo-forward-settings/`; the time in their names is a
label. The readers went first, because the new indexer gains nothing from its
early read with the old ones. `proofofwork-api-summary-build` was not restarted
and still runs the earlier readers; it never passes early evidence, so its
results do not differ.

One refresh of the accepted overlay list covered the four files, 106 overlays
before and after, to manifest
`a4fea109c8129e70cfd45da267a8ac7b9be19a4dc8c83ec7d77a1c2ac063ceba`, with
evidence in
`/data/proofofwork-release-backups/node-combined-indexer-receipts-20261223`.
The runtime archive that followed has SHA-256
`35178d2a0f246a070e3d4b0cbc3a8426b45be9effa12edba77ce45a5e90b9e50`, and release
health verified 33 of 33 archives. The WORK floor display and wallet reservation
checks passed after every file, and the marketplace check passed once. The
ledger and mail checks failed while block 981329 was landing, on a not-ready 503,
and passed when rerun.

Rolling back the indexer file removes both of its changes and is enough to undo
the credit balance change; the new readers can stay. Roll the indexer back before
the readers. The worker rolls back on its own. The checkout sync changed the
install tool, so rollback commands prepared before it refuse to run until their
tool hash is updated.

Blocks 981329 to 981332 were the first four on the new code. All were published,
and each used its early evidence for all 126 families after a read of 4,829 to
5,300 ms. The wait for that read falls in `block-read`, so the two spans are
compared together (ms):

| Block | `block-read` | `credit-balances` | Together | Whole run |
| --- | --- | --- | --- | --- |
| 981325, before | 4,826 | 13,330 | 18,156 | 79,388 |
| 981326, before | 5,324 | 11,366 | 16,690 | 70,140 |
| 981327, before | 4,002 | 11,025 | 15,027 | 69,831 |
| 981329 | 7,367 | 2,209 | 9,576 | 70,596 |
| 981330 | 5,824 | 1,997 | 7,821 | 61,695 |
| 981331 | 6,016 | 1,963 | 7,979 | 62,374 |
| 981332 | 5,736 | 1,899 | 7,635 | 61,464 |

Block 981328, also before the install, is left out because its `block-read` took
39,797 ms, which was not traced. No block had yet arrived during a pending scan,
so the new-block priority had not been observed on the node when this was
recorded.

The shared JSON writer in `server/http/responses.mjs` never sets headers on a
response that has already started, ended or been destroyed. An error raised
after a response began, such as a canonical summary stream whose indexer
worker restarted mid-build, logs one `http-response-already-started-observation`
line and aborts the unfinished body, so the API process keeps running instead
of exiting on `ERR_HTTP_HEADERS_SENT`. The helper above also accepts
`server/http/responses.mjs` as a one-file update; the runtime copy must equal a
committed version, because it is replaced with checkout bytes, not merged.
Retry-After goes through the same writer's `setRetryAfter`, which sets the
header only on a response that has not started. The API's error catch and the
full credit read busy check both use it, so a 429 raised after a response began
logs the same one line instead of throwing; a 429 that has not started still
carries its Retry-After value. Install `server/http/responses.mjs` before the
API merge that imports `setRetryAfter`.

The WORK buy broadcast gate resolves every buy input at output index 2 as a
listing. A buy that funds itself with a confirmed coin at that index, such as
the buyer's own change, used to be refused with a retryable 503 because the
funding transaction has no row in the listing read model. Mainnet buy
`477ff389` was refused four times that way. Since commit `0a881672` a confirmed
transaction that Core shows without any list record resolves no anchor, and
the remaining admission checks decide the buy. A list record the read model
has not indexed yet, a row that is not yet canonical, and every Core or
position mismatch stay retryable 503s.
`scripts/check-index-recovery-behavior.mjs` covers each case.

With the owner's approval the change reached the node on 2026-12-19 as an
overlay merge of `server/proof-api.mjs` through the helper above, from
`f130a5bf` to `0a881672`. The merge started at 04:06 UTC and completed without
a restore: installed bytes
`140f274addc8efec472ede9f1504ef7bb23b214582c9f78f030bcc8a92a328c8` became the
reviewed result
`79fa0bf18ff3f882c93979020681e1bf5ea7257239798936104f7cfa5fdb5898`, and the API
and indexer worker returned active after the drained restart. The receipt is
`/var/lib/proofofwork/amo-forward-settings/buy-gate-funding-merge-20261219T040603Z.json`.
The accepted overlay list was refreshed for that one path, 102 overlays before
and after, to manifest
`fdd39911b82b3f191c60a1bc4c3103886e5711b6b1d30dcba4245fc3df739de3`, with
evidence in
`/data/proofofwork-release-backups/node-buy-gate-funding-receipts-20261219`.
The runtime archive that followed has SHA-256
`f4cc46e793f7620269c16ac52aea0feb96527a11098e17087d81e64cbca54aaf`, and release
health verified 27 of 27 archives.

The summary token read starts its WORK Q16 readiness call before its
current-table reads, so the readiness full audit (about 3 s) runs beside them
instead of after them. The precision step still makes its own unchanged call:
it joins that call while it runs, or reuses its positive result only under the
existing compact fingerprint and 30-second expiry gates, and it still requires
the proof's tip to equal the build's exact checkpoint. A refused early call is
never reused. `scripts/check-summary-precision-readiness-overlap.test.mjs`
covers the start, the join and the fences.

The fast livenet marketplace summary uses its complete, request-local Core
listing selection directly after the unchanged before/after tip fences and
every selected anchor's script, value and confirmation checks. It does not
start the second per-anchor lifecycle enrichment scan, which previously could
time out after 2.5 seconds and return that same Core selection. Exact input and
output counts and object identities must match the internal proof; incomplete
or malformed evidence remains unavailable. Canonical closed history, sales,
reconciled counts and the final summary checkpoint still apply. Pending spends
are observed by the fresh Core batch; arrivals after that batch are not frozen.
Other token reads and transaction preparation retain their existing checks.

Complete-book evidence hashing reuses canonical record bytes only within the
current request, after fresh database and Core reconciliation. Eligible plain
record trees are frozen before reuse, with bounded cache bytes and entries;
unusual or oversized values retain the yielding serializer. ASCII object keys
use an equivalent fast sort, while other keys keep canonical UTF-8 ordering.
All source, membership, cursor and full-record hashes retain their exact bytes.
No settled listing authority is cached across requests.

AMO has one visible automatic refresh owner: one fresh complete read on entry,
then another 60 seconds after the previous cycle completes. It cancels hidden or
obsolete display work and rejects a page at a different summary height/hash
before fetching the rest of the book. Manual refresh retains its fresh-read
contract and can restart after a canceled automatic owner.

Monitoring reconciliation is limited to explicit evidence: the ten notification
helpers and three updated runtime files must match completed release receipts
before source acceptance changes. The 18 node and 11 UI already-absent historical
hold requirements are qualified as retired requirements, preserving the original
held-review bytes and recording that their original deletion time/cause is
unknown. New missing paths, reappearing retired paths, live dependencies and
rollback failures still alert. Reconciliation records live under
`/var/lib/proofofwork-monitoring-reconciliation/20261024`, outside the retention
hold inventory. Storage-percentage thresholds and unresolved allocation reviews
remain active; they are not obsolete-warning exceptions.

The retention reader uses `O_NOATIME` to prevent its own protected reads from
changing access time while preserving every existing stat, byte and policy
fence. The [scoped updater](deploy/monitoring-reconciliation/update_retention.py)
binds one node/UI checker replacement to the committed source/tree, preserves
historical holds and unit configuration, and requires in-memory preflight plus
fresh actual oneshot verification with owned rollback. Its small durable records
stay under `/var/lib/proofofwork-monitoring-reconciliation/20261025-atime`; it
creates no archives and deletes no retained data. See the
[operator procedure](deploy/monitoring-reconciliation/README.md#retention-read-integrity-and-scoped-update-2026-10-25)
for exact plan, lock and completion requirements.

## Permission v1 discovery and release

Permission uses the existing Mail body lane and adds no ledger economics or
database migration. Independent Core raw-block scanning begins at 970492 with
the immutable parent pin in [PERMISSION.md](PERMISSION.md), binds every raw
protocol carrier to sealed index witnesses, and checks the exact current Core
tip before returning authority. Owner authority also requires a supported
mainnet P2PKH spend path and independently verified `SIGHASH_ALL` signatures
committing every input owner to the complete transaction outputs. The reader
reconstructs the exact transaction and checks its TXID, key/script/address binding
and signatures. Weaker sighashes, unsupported paths and incomplete evidence
remain inspectable rejected records. The reader preserves the accepted native
transition-payload accessor when installed. `/api/v1/permissions` and
`/api/v1/permission` fail closed on incomplete history; `inspect=1` permits only
single-record inspection and never asserts current lifecycle status.

Permission catch-up retains only independently verified contiguous per-block
progress across bounded request failures. Each retry rebinds its network,
activation parents, prefix height/hash and rolling witnesses to Core and the
read-only canonical index before scanning the remaining suffix. Progress is
process-local and bounded by the existing cache/projection budgets; a cold
restart must verify history again. Partial progress is never a grant or an empty
authority result. Complete exact-tip coverage, fee-parent verification and the
final Core/API tip fences remain required before current authority is exposed.
This adds no database persistence, migration or background service.

Fee-rate metadata version 2 opens at height 970546, after independently pinned
Core parent 970545 /
`000000000000000000018bee4a1759e02b289063d6d5a9afe704dd68d50101dc`.
It records `minerFeeRateProofsPerVbyte` as an exact decimal string and exports
`AGENT_MINER_FEE_RATE_PROOFS_PER_VBYTE`. Version 1 retains its original
`maxMinerFeeProofs` meaning and byte-canonical replay. Discovery independently
verifies the new parent alongside the original boundary, and the API exposes
version support and fee-rate readiness for the writer to pin. Missing or
mismatched evidence closes version-2 publication; earlier version-2 records
remain inspectable rejected events. The controller checks the chosen construction
rate with exact ceiling arithmetic and verified transaction size estimates;
transaction/daily debit budgets still include the actual miner fee. Extra dust
absorption and automatic bumps are refused. The publication fee remains separate.
This adds no migration, economics, wallet operation or autonomous bridge.

The Permission scoped node release preserves live source overlays, dependency
hashes, gateway/worker behavior and authority-service state. UI release V5 adds
Permission to the complete 22-root contract; V3/V4 archives remain replayable
recovery history. Human grant management is separate from the local controller's
autonomous-signing gate, which remains closed pending verified isolation and a
real UniSat bridge. A later reviewed helper repair uses the explicit
`--reviewed-helper-upgrades` plan mode: all current helpers must equal the exact
released base commit, and every changed helper requires full source-commit and
active/base/candidate hash pins. Initial creation-only and byte-preservation
modes retain their previous restrictions; runtime fences and verified rollback
remain mandatory. See [deployment](deploy/permission/README.md).

The accompanying Browser/Mail projection repair recognizes HTML in a canonical
message `memo` alongside existing detail/tag detection, only for qualified
canonical heights at or after `WORK_AMO_V5_ACTIVATION_HEIGHT`. The frozen legacy
baseline retains its prior classification; existing detail/tag behavior remains
unchanged. A new confirmed HTML message with a subject retains its Browser
proof-flow contribution even without presentation detail or an HTML tag. Keep AMO
reconciliation strict: the normal supervised worker republishes derived
summaries from unchanged canonical records; no ledger rewrite, carry exception
or economic migration is part of this repair.

## Code v1 production surface and discovery gate

### Additive Code Page references

The `pwc1:commit2` Page-reference form is defined in [CODE.md](CODE.md#existing-page-references).
Mainnet activation is 971652, with parent 971651 pinned to
`0000000000000000000057f291a6c81728bbdeb52c0db842115ab6d009db870f`.
`/api/v1/code-page-source?txid=...` returns verified exact HTML candidates only
after the activation pin and complete Code checkpoint are verified. It exposes
the original transaction's canonical block position and explicit body/attachment
selectors. Wallet preparation, pre-sign and pre-broadcast checks read it again.

Reference dependency hydration stays separate from the sealed Code candidate
count/digest. Source identity, raw outputs and canonical block membership are
bound to the requested checkpoint; a missing derived row cannot establish
absence. Complete first-party evidence distinguishes a terminal ineligible
source from temporary unavailability. Both current and historical replay retain
that distinction and the separate source/commit identities. Ingestion records
structural validity with deferred reference-source verification; only complete
Code replay can establish an applied reference. Historical v1 events and economic
seals are not rewritten. Search indexes reference metadata and source TXIDs under
its versioned projection; the original Mail event remains the source-text and
payment observation, with no duplicate economics.

`deploy/code-reference/` supplies the scoped release controller for this change.
Its fixed runtime-source allowlist, exact base commit and before/after hashes
preserve accepted runtime overlays through reviewed three-way merges. Runtime
dependencies, metadata, protected services, Search holds and rollback custody are
fenced before mutation. It does not replace node Git state, databases, canonical
seals, authority services or production configuration. A Search projection
version change requires its supervised rebuild and verified coverage. The UI
uses the existing complete 22-root publication workflow; release completion still
requires primary/local-preview/GitHub/production synchronization.

Code v1 is available at `code.proofofwork.me` and
Computer's `/?folder=code`, with standalone preview `/?code=1` and build flag
`VITE_CODE_ONLY=1`. [CODE.md](CODE.md) specifies additive `pwc1:repo` and
`pwc1:commit` records, raw input authority, exact UTF-8 Files bytes, empty-file
commitments, one confirmed head and nonadditive Mail/Files accounting. The
shared runtime is `src/shared/protocol/codeRepository.mjs`; node source
packaging includes it and the Code readers. The verified release is recorded
in [audits/2026-10-07-code-v1-production-release.md](audits/2026-10-07-code-v1-production-release.md);
it introduces no canonical economic migration.

First-party routes are `GET /api/v1/code-repositories` and
`GET /api/v1/code-repository`. List reads include complete Code activity
statistics and support owner/query filters and bounded pagination.
Repository reads bind creation
txid, accepted version, exact path and history to one snapshot. Their complete
evidence includes checkpoint height/hash, opaque snapshot identity, explicit
source and continuation. Missing discovery returns 503; a reorganized snapshot
returns a restart conflict. An unavailable tree cannot be presented as empty.

The `canonical-code-candidate-discovery-v1` witness under
`code:candidate-discovery` proves a complete Core scan beginning at height one,
including malformed raw-prefix candidates, exact transaction positions and
hydrated prevouts. It records a hash-bound boundary, candidate count and rolling
raw-candidate digest. Public readers independently verify canonical block
hashes through the first-party full node and recheck the count/digest before
replay. A Search generation, event page or address-only scan cannot establish
this coverage. Pending observations never change the confirmed tree.

The supervised mode is
`npm run indexer:backfill -- --bootstrap-code-candidates`, with configured Core
RPC and the existing guarded database/runtime settings. This is an operator
mutation, not something the public reader runs. It is exclusive with canonical
rebuild and summary-repair modes. `--dry-run` previews the configured invocation
without scanning history or publishing a completion marker.
`POW_INDEX_CODE_BOOTSTRAP_MAX_BLOCKS` bounds each resumable
invocation to 1,000 blocks by default and at most 10,000; its target is the
existing hash-bound block-scan checkpoint. Prior post-V5 canonical seals can bind a
candidate population produced before `pwc1:` discovery. If a historical Code
candidate was omitted from those seals, bootstrap must refuse and require
separately supervised canonical replay. It cannot append into sealed history,
reset prior commitments or silently change H-1/WORK authority. A bounded or
interrupted bootstrap does not establish completion.

The ordinary scanner extends the Code witness only from a contiguous exact
previous checkpoint. Missing markers, gaps, unknown metadata or reorgs fail
readiness closed while preserving earlier evidence. Stable reads may use a
verified last-good boundary during supervised catchup; fresh first pages must
match the canonical admission gate's height and hash. Page limits are 1–200;
there is no silent total-history truncation. A missing exact path returns
`file:null`, while verified source includes standard `contentBase64`, exact
hash/size and raw output evidence.

Current UI build, staging, provenance, publishing, capacity and HTTPS maps
use nineteen managed roots: eighteen public surfaces plus NFT's byte-identical
Computer alias. Fourteen- through eighteen-root archives/manifests remain
verifiable under their historical absence rules. Code's Caddy route serves
`/var/www/proofofwork-code` with the same-origin API proxy. Every later
production helper/configuration change still requires exact-byte review and
an explicitly approved cutover; dated production handoffs remain their own
evidence and are not relabeled by the current release. Existing capacity,
retention, lock, rollback and Search-job hold/restore controls remain required.

## Code v1 verified production handoff — 2026-10-07

UI release `13ddf6d7f401-20261007T030045Z` uses source 13dd and tree
`edc04af413dbabea8fa044bd2677b22cc3543e7a`. The product runtime overlay
preserves accepted Audit31 P2/P3/native transition storage and Search shared
confirmed generations. Deployment controller repairs derive from PR102/103;
only the two server discovery paths changed for PR104/source `ed0fc2c5df56`.
The verified scoped runtime retains 196 exact path pins and authority identities.
The full audit preserves earlier refusals, rollback roots, sample/wrapper
corrections and preserved supervised attempts: [audits/2026-10-07-code-v1-production-release.md](audits/2026-10-07-code-v1-production-release.md).

Historical `canonical-code-candidate-discovery-v1` coverage from height 1
completed at 970323 / `00000000000000000000d4401afd7a7795ee06e4d333308e61961cece32dd47c`,
with no earlier uses of the marker, count 0, no blockers and digest
`38a551871e844eab776d536642267b0d313630a76e5de06240bfb950c9920587`. Ordinary scanning extended
the complete marker to 970324 / `00000000000000000000bab1afd1d7d07c7b7b177bc836f704f51d3d8b8699ca`.
Final backend verification retained all 196 source pins, four unit pins and six
authority identities; Search was unheld/HTTP 200. Independent public Code HTTP 200
and its snapshot/pagination/statistics matched the exact 970324 canonical
boundary at 2026-10-07 09:59:55 UTC. After publication, the same pinned runtime
and independent public admission passed at 970328 /
`00000000000000000000989d8a9d2814d1ff919799b7b4aa3e214dcdcf6a8bf1` at 10:16:50 and 10:17:44 UTC.
The separate preceding runtime health timeout remains preserved in the audit;
no cause is inferred from the later passed gate. Search `proof-search-v3-code-shared-confirmed` coverage,
all 19 UI roots, Caddy before/after pins, off-host HTTPS and live standalone/
Computer desktop/mobile browser checks are bound by the audit's final receipts.
The authenticated Core raw negative walker searches earlier uses of the
`pwc1:` marker at exact protocol payload boundaries, including malformed records.
It checks complete transaction framing and exact output scripts; positive
blocks retain raw/verbose parity, hydration and sealed closure. Core supplies
accepted-chain/body/consensus authority. The scanner does not independently
validate block consensus or transaction Merkle/witness roots. Reorg/gap/
incomplete history still fails closed.

## Search projection and release contract

Search exposes `/api/v1/search` and `/api/v1/search/detail` through the same
first-party API. Its additive `proof-search-v1` schema stores disposable
documents and bounded index generations. Existing transactions, OP_RETURN
carriers, validator events, participants, references and verified attachment
bytes remain the sources. Search changes no canonical registry or economic
projection. See [SEARCH.md](SEARCH.md) for query and coverage semantics.

Confirmed Search coverage requires the complete source witness at a hash-bound
scan checkpoint, exact normalized raw transaction/carrier coverage and a
matching first-party full-node hash. Reader transactions are repeatable-read
and read-only; statement and connection bounds keep failed queries explicit.
Search counts and copies never contribute a second payment to Growth or WORK.
The separate bounded Search service/timer cannot delay the canonical worker's
confirmed summary publication.

The Search production handoff used eighteen managed roots: seventeen
public surfaces plus NFT's retained Computer alias. Historical fourteen,
fifteen, sixteen and seventeen-root manifests remain verifiable rollback
material. `deploy/search/install-ui.py` promotes only exact pinned
stager/provenance/publisher bytes, preserves the earlier files, and reloads
the pinned Caddy configuration only after the complete eighteen-root release
is serving and verified. Its failure path restores prior bytes. Existing
retention holds, timers and recovery roots remain protected.

Future Node cutovers hold the independent Search job with the exact pinned
`deploy/search/hold-node-timer.py` helper before invoking the existing guarded
release controller, and restore it in the operator's finalization path. The
helper preserves enablement, captures prior activation in immutable receipts,
stops only Search's timer/service, and verifies authority and economic-worker
identities. It does not replace or relax the audited Node controller. Search
units must be installed transactionally, with exact-byte rollback on partial
creation or timer activation failure.

Read-only preflight on 2026-10-04 found 79,097 source documents at checkpoint
969829. Confirmed raw OP_RETURN coverage had 26,081 outputs and no missing or
mismatched normalized scripts. The optimized source witness took 2.049 seconds;
a bounded 200-event source page took 168 milliseconds. These are preflight
measurements. Search's completed production rollout uses corrected UI release
`471a30c41991-20261004T122500Z` and Node/API release
`92eb5fbdaacf-20261004T111041Z`; its [release audit](audits/2026-10-04-search-product-release.md)
records the separate source identities, live verification and preserved history.

ProofOfWork.Me has a first-party OP_RETURN API layer for the existing `pwm1:` mail/files protocol, `pwid1:` ID registry protocol, `pwdns1:` DNS registry protocol, and `pwt1:` credit protocol.

The current product direction is OP_RETURN only. Future protocol work should improve this OP_RETURN indexer and API before introducing any new carrier.

Publish at `publish.proofofwork.me` reuses `pwb1:` social state and exact
same-transaction `pwm1:m:` article bodies. [PUBLISH.md](PUBLISH.md) specifies
the 100,000-byte aggregate script budget, compact feed/full detail verification,
shared identity bridge and nonadditive Growth attribution. The node release
must include `src/shared/protocol/publishArticle.mjs` and the portable signature
module in `src/features/identity/` imported by the API/indexer. No schema or
canonical ID/economic migration is required. The prior Publish rollout used
sixteen public surfaces plus NFT: seventeen managed roots. The Search rollout added the
seventeenth public surface, bringing that historical release family to eighteen
managed roots. Historical fourteen- through seventeen-root archives retain their
exact verification compatibility.

Before the Code v1 release, UI orchestration in `deploy/publish/` used
`build.py` to create fresh
lockfile-installed source, seventeen public surface builds and the copied
NFT Computer alias. It emits one eighteen-root surfaces bundle, a separate
source bundle and a build receipt;
`release.py` records the locked preflight and committed-source plan;
`transport_preserve.py` dispatches the surface and source phases; the publisher
retains all rollback roots; `collect_verify.py` and
`https_smoke.py` bind the deployed archive to off-host HTTPS bytes. The phase
capacity algorithm is committed and hash-bound by the plan, includes Publish and Search,
and checks the exact installed stager hash. Existing receiver, admission,
scratch, filesystem, inode and retention-hold controls remain in force.

Current incoming payloads are preserved by a non-replacing, inode-preserving
rename into `/var/backups/proofofwork-ui/transport-evidence/RELEASE/` before
staging. Source streams use the existing pinned receiver function directly in
that same release pool. The stager admits only the exact release-bound scratch
or evidence input path; the publisher and provenance helper likewise admit
only the exact release-bound source path. Stage output stays in the existing
scratch root. Evidence remains charged to filesystem capacity, while its
durable inputs do not count as another scratch copy. The 5 GiB scratch ceiling,
root reserve plus growth headroom, shared deploy lock, stream/expansion bounds,
detached Git source attestation and archive checks apply. This release used a
10 GiB root reserve. New UI publications use the 8 GiB reserve described above.

The October 28 streamed release exposed a child deadline that elapsed while
blocking on its input feed, before the outer service deadline. Current transport
drains child output while feeding input under one enforced deadline, including
blocked input and backpressure. The receiver allows 2,700 seconds; the transport
unit allows 7,800 seconds with its existing 30-second stop grace; the remote
supervisor allows 8,100 seconds. Release-specific local relays must allow 8,400
seconds so they cannot expire first. The larger finite bounds cover receiving,
staging, archive construction and verification; they do not relax size, capacity,
hash, provenance or receipt checks. A partial extraction without a verified
receiver receipt remains a failed attempt and cannot use verified-input resume.

On November 11 the operator approved these four coordinated bounds after the
315,878,676-byte ad330f697f42 surfaces stream reached its former 1,800-second
receive deadline on a congested operator-mediated route. The replacement
continues to fail closed on incomplete input, extra bytes, hash mismatch,
capacity failure or deadline expiry. Each release-specific relay must enforce
the current 8,400-second outer bound for the entire two-SSH pipeline, with bounded
process-group termination. No private key transfer or agent forwarding is used.
The failed release identity and its receipts are preserved; it is not resumed
as a verified input.

The November 13 deployment-only successor gives the stager a finite 1,800-second
deadline after a complete candidate reached the preceding 900-second deadline
before final verification and rename. This is a fresh normal release, not a
success receipt for the failed attempt. The coordinated 7,800/8,100/8,400-second
transport bounds retain the existing 660-second child-budget margin and both
300-second outer margins. Receiver and archive deadlines, resource limits,
process-group termination, capacity, source, native exchange, lifecycle and
receipt assertions are unchanged. A slower or failed stage still stops closed;
these bounds are not a completion-time guarantee.
The separately approved one-shot ad330 duplicate controller removes only the
2,048 complete files whose bytes match the retained NODE archive. It preserves
the truncated wallet video, all 170 descendant directories and the outer root,
and every failure receipt. Exact original inode/ctime identities cannot be
recreated. The controller pins durable NODE custody, recovery metadata and a
restoration proof, rechecks identities, references and capacity under the deploy
lock, and journals bounded selective groups. It does not extend the earlier
source69/672-file approval or make this failed stream eligible for resume. The 8 GiB root reserve plus 64 MiB growth, 5 GiB scratch
cap, 4 GiB service memory, log bounds, and all proof checks remain unchanged.

A verified surface receipt that stopped at scratch admission can continue only
through the explicit `surfaces-stage-resume` phase with a fresh attempt/unit
and receipt directory. Its plan pins the original plan, receiver receipt and
every failed phase record, and independently derives the payload fingerprint
from the exact local archive. It refuses prior staging/publication, changed
inputs and occupied namespaces; failed evidence remains untouched. Plan
creation requires all three `--resume-plan`, `--resume-evidence` and
`--resume-inventory` inputs. The resume sends no second surface stream.

If a fresh `surfaces-stage` attempt or its preserved-input continuation stopped
at the stager's independent full logical-copy scratch guard before allocating
any candidate, the explicit
`preserved-stage-resume` phase can build in the same current-release evidence
pool. Plan creation requires `--preserved-plan`, `--preserved-evidence`,
`--preserved-incoming-receipt` and `--preserved-inventory`. It pins the exact
prior plan, all failed records, immutable incoming receipt, independently
verified payload fingerprint and full-copy refusal, and requires a fresh
attempt/unit/private namespace. A fresh initial refusal has exactly eight
records, including its receive admission and receiver log, and separately binds
the canonical receiver receipt. The historical continuation keeps its exact
six-record binding. It reuses the already preserved input without
another stream or move. Every original full logical-copy filesystem/inode
guard remains active on the actual evidence filesystem before allocation and
each copy; the phase model reports this independent full-copy bound as well.

A V5 initial attempt that preserved its incoming input and then stopped at the
outer filesystem guard has a separate `preserved-capacity-resume` phase. It
recognizes exactly seven records: intent, receive admission, receiver log,
input evidence check, stage model, sufficient scratch check, and the root-space
refusal in `stage-check.json`. It rejects inode-only refusals, sufficient
filesystem checks, stager entry, partial candidates, extra records and prior
continuations. The existing six/eight-record full-copy resumes retain their
original rules.

Plan creation for this phase requires all four `--capacity-plan`,
`--capacity-evidence`, `--capacity-incoming-receipt` and `--capacity-inventory`
inputs. Exported records include their exact base64 bytes, SHA256, length, path
and decoded value; the planner checks that these representations agree. The
inventory includes the canonical receiver receipt in the same form, complete
live/retained fingerprints, preserved-input fingerprint, the quiet original
failed unit with its InvocationID, and unused transport/source/publication
path and unit namespaces. The native controller rechecks every record pin,
the exact seven-file membership, original failed unit, receipts, preserved
payload, helper bytes and complete roots under the continuous deploy lock
before creating new attempt evidence. It sends no surface stream and performs
no second input move. It uses ordinary scratch staging with all existing
stager, filesystem, inode, archive, source and publication guards unchanged.
Any further refusal or interruption preserves evidence and requires a new
explicit reconciliation; this mode does not recognize its own partial runs.

This phase does not provide space or approve cleanup. Capacity must cover the
remaining candidate, managed archive, source receipt and archive-verification
peaks, while preserving all prior input/evidence. If recovery changes the
committed tooling, the final product release must be rebuilt and synchronized
to the new source commit across GitHub, primary checkout, preview and
production. Charge that fresh incoming payload while retaining the earlier
failed input; reusing an older artifact is not a final release-sync pass.

The phase model also derives a conservative managed archive bound from the
complete verified incoming path set and the accepted prior dependency closure,
including required parent directories. Every incoming file remains included,
and each served regular path contributes its full logical size even when
candidate files share an inode. The bound includes GNU tar headers, long-name
padding, file padding, record/end framing and conservative gzip overhead; it
does not substitute the candidate's smaller deduplicated allocation for archive
size. Old files outside that closure remain in the complete prior rollback and
sealed historical archives rather than entering the new managed archive.

Both ordinary and evidence staging charge this source-bound closed archive
upper bound to physical capacity, constrained by the plan's original absolute
archive ceiling. Input identity snapshots and collision/path checks remain
required. After staging, an independent managed-tree inventory must fit the
predicted envelope before tar can run; the finished compressed archive must
fit that measured bound. Missing, malformed or changed models fail closed.
These releases retained the full logical-copy guard, 5 GiB scratch ceiling,
then-current 10 GiB root reserve, 64 MiB growth allowance, inode reserve and
32 MiB transport evidence allowance.

After all copies, internal deduplication and integrity checks complete, the
opted-in stager measures the completed candidate's stable unique inodes,
charging the greater of physical allocation or rounded logical size plus
conservative per-entry and attribute metadata. External hardlink aliases,
changed identities and mounted/unsafe ancestors refuse the move. The unchanged
5 GiB scratch gate admits that measured amount immediately before an atomic
non-replacing rename into the standard stage root, followed by a snapshot
recheck. This gives no credit for future deduplication. Private candidates and
allocation reports remain current-release evidence after refusal; successful
moves retain the report. Default scratch staging is unchanged, and no earlier
release/evidence path is moved or deleted. Source extraction, archive creation
and subsequent publication still use their existing capacity and proof gates.

An already built application commit/tree may be reused by a later clean
deployment-tooling commit only when Git proves ancestry and every changed path
belongs to the explicit helper/wrapper/test/deployment-doc/hygiene allowlist.
The plan separately pins `commit`/`tree` for artifacts and
`toolingCommit`/`toolingTree` for orchestration, with committed wrapper hashes.
Application, dependency, assets, protocol and Caddy changes reject artifact
reuse. The preserved source checkout remains the exact application commit.

## Current Shape

```text
Browser app
  -> same-origin ProofOfWork OP_RETURN API proxy
  -> private mempool/electrs API
  -> Bitcoin Core full node
```

The browser still signs locally with UniSat. The API never receives seed phrases, private keys, or unsigned wallet authority.

### Mempool container log bounds

The production mempool Compose project uses persistent `/data/mempool/mysql` and
`/data/mempool/cache` bind mounts. Its `db`, `api`, and `web` containers use the
Docker `json-file` log driver with a 25 MiB file limit and four files per
container. The web container also binds `/data/mempool/nginx-logs` to
`/var/log/nginx`, so nginx access/error logs do not accumulate in its disposable
root layer. Apply the tracked
`deploy/mempool-log-rotation.override.yml` alongside the host's base Compose file
for every container recreation.

Install `deploy/mempool-nginx-logrotate.conf` as
`/etc/logrotate.d/proofofwork-mempool-nginx`. The active host `logrotate.timer`
checks these files daily; the rule rotates when either exceeds 100 MiB, keeps 14
compressed copies, creates mode-0640 files owned by container uid/gid 1000, and
asks nginx to reopen both paths. It does not use `copytruncate`, which could lose
concurrent log writes. On first installation, stop the web container, copy both
exact log files from the stopped container to `/data/mempool/nginx-logs`, verify
and record their hashes and sizes, and only then recreate it with the bind mount.
Run logrotate once after the new container is healthy to move the existing large
files into retained compressed rotations.

Validate the merged config before applying it, then recreate one service at a
time and check health after each:

```bash
docker compose -f /opt/mempool/docker-compose.yml \
  -f /opt/mempool/proofofwork-log-rotation.override.yml config --quiet
logrotate -d /etc/logrotate.d/proofofwork-mempool-nginx
# Recreate db, api, and web sequentially with --no-deps --force-recreate.
```

This preserves the existing mysql/cache paths and leaves the base Compose file
intact; omitting the override restores its prior Compose definition. Verify each
container's `HostConfig.LogConfig`, web nginx-log mount, and health afterward.
The deployment is manually managed by Docker Compose, without a systemd Compose
unit, so operators must include the override in later recreations.

## ProofOfWork Event Database

ProofOfWork runs a ProofOfWork-specific PostgreSQL indexer beside the node/API
stack for fast confirmed read projections:

```text
Browser app
  -> same-origin ProofOfWork OP_RETURN API proxy
  -> ProofOfWork event database / projections
  -> private mempool/electrs API
  -> Bitcoin Core full node
```

PostgreSQL is the production database for this layer. The data is an
ordered, replayable event log with relational verification needs: txids,
outpoints, block heights, participants, IDs, credit ids, listings, and snapshot
checks. MongoDB is not the default fit for this protocol shape, and SQLite is a
useful local/dev option but not the preferred long-running production store.

The database is not the source of truth. It is a durable read model derived from
Bitcoin Core, electrs/mempool, and the ProofOfWork parsers. Confirmed chain data
remains canonical. Production confirmed reads should prefer the database
projection first, then fall back to the canonical node/API path when a projection
is missing, stale, scoped outside the indexed snapshot, or an edge read needs raw
node truth. Stable and fresh summary routes prefer the stored hash-bound canonical
summary bundle. A fresh summary verifies that bundle's height, block hash,
component snapshot ids, and exact-tip readiness against Bitcoin Core instead of
rebuilding broad Computer history in the request; if provenance cannot be proved,
the route returns HTTP 503. Pending mempool data is useful visibility and may
be stored, but pending rows must not change canonical routing, ownership, credit
balances, WORK floor, Growth value, Log totals, or durable Files/Desktop state.

Every indexed row should be replayable and externally inspectable:

- Store the raw/normalized transaction data needed to reparse the event.
- Store the parsed protocol payload, validation result, participants, and
  important references such as parent txids, listing txids, credit ids, and sale
  ticket outpoints.
- Store status transitions for `pending`, `confirmed`, `dropped`, and
  `orphaned` records.
- Keep `txid` on every event so the UI can expose the normal explorer/mempool
  verification link beside database-backed data.
- Keep canonical projections derived from confirmed rows only.

The first schema lives at:

```text
server/sql/proof-indexer-v1.sql
```

Database tooling:

```bash
POW_INDEX_DATABASE_URL=postgres://proof_indexer:...@127.0.0.1:5432/proof_indexer npm run db:schema
POW_INDEX_DATABASE_URL=postgres://proof_indexer:...@127.0.0.1:5432/proof_indexer POW_API_BASE=http://127.0.0.1:8081 POW_INDEX_BACKFILL_SOURCES=registry-records,tokens,token-mints npm run indexer:backfill
POW_INDEX_DATABASE_URL=postgres://proof_indexer:...@127.0.0.1:5432/proof_indexer POW_API_BASE=http://127.0.0.1:8081 npm run indexer:parity
POW_INDEX_DATABASE_URL=postgres://proof_indexer:...@127.0.0.1:5432/proof_indexer POW_API_BASE=http://127.0.0.1:8081 npm run indexer:worker -- --once
```

The backfill script reads current canonical API history in pages and stores a
shadow copy in PostgreSQL. `POW_INDEX_BACKFILL_SOURCES` can limit a run to
comma-separated sources such as `registry-records,tokens,token-mints`, while
`POW_INDEX_BACKFILL_LIMIT`, `POW_INDEX_BACKFILL_MAX_PAGES`, and
`POW_INDEX_FETCH_TIMEOUT_MS` bound each run. A bare unfiltered backfill includes
`block-scan,mempool-scan`, so it requires the private Core RPC environment and
an authoritative hashed checkpoint; use an explicit source list for API-only
history jobs. The production hot worker runs
only `block-scan,mempool-scan`, keeps the source/token/summary fresh-crawl flags
off, and disables broad ledger snapshots. After confirmed catch-up it publishes
one authenticated canonical-summary bundle built from the completed relational
read models at the exact hashed Core tip. Broad source, token, registry, and
ledger snapshot refreshes are explicit supervised jobs, not 30-second work.
Exact-tip value publication orders confirmed records by their canonical block
position and includes every confirmed position through the requested checkpoint.
A miner-supplied block timestamp may be ahead of the API host's wall clock; it
must not delay a confirmed marketplace fee, credit movement, WORK floor, Growth
value, or summary checkpoint. Wall-clock cutoffs remain appropriate for display
timelines and noncanonical pending visibility, never for confirmed-tip math.
Before a confirmed Inception Bond block is verified, the scanner also enforces
an authenticated H-1 summary barrier. If the immediately preceding hashed scan
checkpoint is behind Core, the internal summary route may publish that one
explicit checkpoint only when its requested height and hash equal the current
database checkpoint and `getblockhash(height)` still returns the same hash.
This exception is loopback-only, non-deferrable, and checked again after summary
construction; ordinary summary publication remains exact-tip-only. It exists so
consecutive Inception blocks cannot ask the ordered verifier for H-1 value
before H-1 has a canonical summary. An active canonical-rebuild marker is
accepted only when that marker carries the same requested checkpoint height and
hash; public readiness remains closed until the rebuild and scan reach Core.
Do not use the barrier to promote an arbitrary scan row, skip replay, or declare
partial broad rebuild state healthy.
Canonical-summary publication also bounds the snapshot table: it keeps the
newest 4,096 canonical-summary versions and 20,000 scan/derived checkpoints by
default, while preserving every snapshot referenced by an Inception issuance
oracle. Operators can raise the two caps with
`POW_INDEX_LEDGER_CANONICAL_SUMMARY_RETENTION` and
`POW_INDEX_LEDGER_SCAN_SNAPSHOT_RETENTION`; do not lower them below the built-in
safety floors or delete referenced H-1 valuation snapshots.
Full ledger snapshots have a separate 8 MiB ceiling. The canonical-summary
writer measures compact UTF-8 JSON against
`POW_INDEX_CANONICAL_SUMMARY_SNAPSHOT_MAX_BYTES` (16 MiB default, 64 MiB
maximum). SQL readers measure PostgreSQL `jsonb::text` against
`POW_INDEX_CANONICAL_SUMMARY_SNAPSHOT_SQL_TEXT_MAX_BYTES` (18 MiB with default
settings, 72 MiB maximum). On November 8, the API and worker were restored
with limits of 32 MiB compact and 36 MiB SQL text. The original H7 drop-ins
record the preceding limits of 20 MiB and 22.5 MiB. The first rejected
publication, at 974,919, measured 22,581,227 compact bytes after four
256-recipient WORK batches. The higher read limits preserve access to
historical embedded snapshots published during recovery.

New canonical summaries store a reference to the complete WORK transfer value
projection. Its network, snapshot ID, block height, block hash, precision,
counts and digest bind the exact valuation records to the ledger row. The
authenticated loopback producer streams the records in pages. Its HTTP
content length covers the framing bytes, header and all declared projection
pages, so the existing request monitor can measure each completed response. The worker
reconstructs them, validates every recipient and its single paying parent,
and commits the summary and pages in one PostgreSQL transaction. A reader
rejects missing, out-of-order, substituted or incorrectly bound pages.
Historical embedded projections retain their original read path. Retention
charges the page bytes to their parent snapshot and protects referenced H-1
oracle snapshots together with their pages. The compact summary continues to
enforce its root-key allowlist and Q16 sufficient-state witness.

Compact token previews return an empty `transferBatches` array and report a
known batch-parent total in `totalCounts.transferBatches`. An unknown total
remains null. `collectionHasMore.transferBatches` preserves evidence of
additional history, including when re-reading an older partial preview.
Relational history serves the full records. The worker validates the separate
`workSummary.workTransferValueProjection` with complete confirmed parents and
recipients before publishing all eight summaries at one verified checkpoint.

The pending worker inspects a bounded set of Core transactions per pass. Its
arrival cursor progresses through transactions by Core admission time and txid,
alongside the newest-arrival and historical scans. Successful first-party
submissions can supply short-lived txid hints to the authenticated loopback
worker. A hint supplies no protocol event or payment evidence. The worker
checks Core membership, transaction identity and protocol bytes before applying
the existing pending verification rules. Confirmed replay remains authoritative.

At an unchanged Core tip, the summary publisher compares pending public Log
membership with the stored observation. A change produces a distinct snapshot
bound to the previous snapshot and the observed membership digest. The publisher
rechecks the full event fingerprint, all eight read models and confirmed economics
before storing it. Additions, replacements and removals can be reported between
blocks. Historical H-1 barriers keep their original checkpoint rules.

The pending WORK stage clears and rewrites its governed pending events in one
transaction on every verifier pass. A pending event written back under the same
event key keeps the row id and creation time it had before the clear, so an
unchanged pending set leaves the public Log fingerprint unchanged and the
stored summary is reused. The Mail and other companion rows of a pending WORK
transaction carry the same verified Core mempool time as its WORK rows, never
the clock of the verifier pass. A changed status, validity, event time or payload
still changes the fingerprint. Rows that were dropped or orphaned before the
clear, and every confirmed write, take a new id as before.

For pending-discovery release qualification, use an isolated Core regtest and
PostgreSQL cluster. Check that an accepted Mail with multiple paid outputs
appears once in a snapshot at the unchanged block, then mine it and replay
twice. Verified replacement and unknown status must remain distinguishable.
The production controller runs its offline fixtures without a network and
rehearses the real bundle against read-only node and database evidence.
Retention, canonical rebuild, PWT range replay, WORK atomic invalidation, and
repair deletion paths also preserve the immutable V5 H-1 seed-evidence row
and every completed-migration seed or closing dependency. The schema's
immutable `BEFORE UPDATE OR DELETE` trigger is the database backstop. The
evidence-bound historical canonical summary is protected when present, but
readiness does not depend on recreating it after legitimate pruning.
For every hydrated protocol transaction, canonical replay also upserts
full-node `tx_inputs`, `tx_outputs`, safely decoded `op_returns`, and canonical
spend links. These normalized rows accelerate exact transaction/outpoint audits
without replacing Bitcoin Core as the source of truth.
An output beginning with `OP_RETURN` does not necessarily produce a decoded
`op_returns` row. The detail decoder accepts push-only payloads; a non-push
opcode such as `OP_13` leaves the complete script in `tx_outputs` and the raw
transaction without inventing a parsed payload or protocol event.
Existing confirmed canonical raw rows can be hydrated without replaying or
rewinding projections:

```bash
NETWORK=livenet \
POW_INDEX_TX_DETAIL_HYDRATION_BATCH_SIZE=200 \
POW_INDEX_TX_DETAIL_HYDRATION_MAX_ROWS=10000 \
npm run indexer:backfill -- --hydrate-transaction-details
```

Use `--dry-run` first. The detail-only job uses bounded keyset batches and
upserts only normalized inputs, outputs, OP_RETURN rows, and spend-link columns.
If it reports `limitReached`, resume from the returned height, block-index, and
txid cursor through the matching `POW_INDEX_TX_DETAIL_HYDRATION_AFTER_*`
variables. Legacy wrapper rows without canonical `vin`/`vout` envelopes are
excluded rather than guessed.

The parity script compares the database read model with the canonical
`/api/v1/ledger-consistency` snapshot before any endpoint cutover. It requires a
green canonical ledger, `missingLogEvents: []`, database coverage for confirmed
activity, matching confirmed credit definitions, and populated search indexes.
It also checks Log history first-page, kind-filter, and known txid-search reads
plus a recent confirmed tx-status sample against the canonical API. Warnings
such as a snapshot id moving during a refresh can be promoted to hard failures
with `POW_INDEX_PARITY_STRICT=1`. Registry and summary parity use cached
canonical snapshot sources by default and can be forced through full fresh reads
with `POW_INDEX_PARITY_SNAPSHOT_FRESH=1`; fresh Log history response comparisons
are opt-in with `POW_INDEX_PARITY_LOG_FRESH=1`, and fresh Token History response
comparisons are opt-in with `POW_INDEX_PARITY_TOKEN_FRESH=1`.

Ledger snapshots store the consistency payload and may preserve a previously
captured canonical `/api/v1/log` activity payload. The default snapshot-only
backfill does not refresh the full activity payload because that canonical read
can be intentionally expensive; set `POW_INDEX_BACKFILL_ACTIVITY_SNAPSHOT=1`
only for an explicit full Log activity refresh. Database-backed Log history
reads page from the stored activity snapshot first, then fall back to per-event
rows only when no activity snapshot exists.
Non-OK or `summary-snapshot-fallback` rows are diagnostic only. They are never
eligible for summary reads or health. Once the hashed relational scan reaches
the exact Core tip, ID, Wallet, Log, mail, registry, and history reads may reopen
without waiting for the slower summary publisher. WORK, AMO, Growth,
Infinity, Inception, and work-floor summary routes remain closed until an
authenticated `canonical-summary-refresh` row contains all eight required
payloads—Growth, Inception, Infinity, Log, AMO, Token, WORK floor, and
WORK summary—from one snapshot with conservative coverage at that same
checkpoint.

Database-backed API reads are feature-flagged. The current production
default-read posture is:

```text
POW_INDEX_READS=tx-status,log-history,token-history,token-state,registry-history,work-floor,work-summary,marketplace-summary,growth-summary,infinity-summary,inception-summary,event-history,address-mail
POW_INDEX_SHADOW_READS=log-history,token-history
POW_INDEX_READ_UNCONFIRMED_TX_STATUS=0
```

`POW_INDEX_READS=tx-status`
enables the first low-risk read adapter for confirmed transaction statuses, with
canonical node/API fallback for unknown, pending, or dropped rows unless
`POW_INDEX_READ_UNCONFIRMED_TX_STATUS=1` is explicitly set.
The confirmed fast path additionally requires a positive block height, a
64-character block hash, and a matching canonical `proof_indexer.blocks` row.
A legacy wrapper marked confirmed without that block proof falls through to
Bitcoin Core. Synthetic POWB and INCB definition identifiers are credit IDs,
not Bitcoin transaction IDs, and must not create transaction rows or Deploy TX
links.
`POW_INDEX_READS=tx-status,log-history` enables hybrid Log history reads:
database-backed reads are used for stable `q`/`search` queries, `kind` filters,
and older unfiltered activity pages. The volatile unfiltered first page remains
canonical; later unfiltered pagination is pinned to a stored ledger snapshot
through snapshot cursors so pending mempool churn cannot shift page boundaries
between reads. Exact transaction searches use current indexed events and refs;
volatile unfiltered reads still use the canonical node/API path.
`POW_INDEX_SHADOW_READS=log-history` compares Log history DB output against the
canonical response without changing the public response for DB-eligible query
shapes.
`POW_INDEX_READS=tx-status,log-history,token-history` also enables snapshot-backed
Token History reads. The indexer stores canonical `/api/v1/token-history?fresh=1`
pages in the ledger snapshot and the API repaginates those stored pages with
snapshot cursors. Unscoped `/api/v1/token-history?kind=tokens` directory reads use
an exact current proof-index page or paginate the stored hash-bound Token summary;
`fresh=1` verifies that checkpoint against the Core tip instead of materializing
the full credit ledger. No Token History read starts a rebuild of the full ledger.
Token history and token state snapshots use a 24-hour stable confirmed-data guard by
default.

AMO activity organization is exposed through the additive
`kind=market-listings`, `kind=market-seals`, and `kind=market-sales` Token
History views. Each view filters and computes its total before pagination,
preserves the canonical deterministic event order, and keeps seal transaction
ids searchable as first-class evidence. A page is authoritative only when the
server echoes the exact requested `kind` with `authoritative: true`,
`complete: true`, and `preview: false`. Recovery, mismatched, unflagged, or
partial responses declare a non-authoritative incomplete preview and cannot
establish canonical totals, pagination, or absence. The mixed
`kind=market-log` response remains backward compatible for existing clients.
These are read-model projections over the existing sale-ticket lifecycle; they
add no protocol event, fee, arithmetic, signing authority, or settlement rule.

`/api/v1/token-history?kind=listings&network=livenet` is stricter than the
other historical credit collections. Every broad, exact-query, and
address-scoped request starts from one complete relational current-listing
materialization whose declared count exactly equals its returned rows and
whose scan height/hash are explicit. `summaryOnly`, truncated, incomplete, or
count-mismatched inputs fail with `503`; they cannot be presented as a complete
book. The full materialization is reconciled through Core `gettxout` with
`requireAll: true` before any filtering or pagination, so a spent sale-ticket
anchor is absent from both the items and the total. An unpinned reconciliation
may repeat the complete Core sweep at most three times only when a final
`getblockchaininfo` sample proves that Core advanced during the sweep. The
successful result must bind every differing `gettxout.bestblock` exactly to the
final sample and then bind the repeated sweep to that one new checkpoint. A
caller-supplied checkpoint is never advanced. Malformed output, script, value,
confirmation, or coinbase evidence fails on
the first attempt rather than entering the tip-transition retry lane.

Listing continuation uses the opaque `token-listings-v2` cursor. It binds the
network, credit scope, normalized query/address filter, relational scan
height/hash and complete-source digest, Core height/hash and checked-outpoint
digest, filtered membership digest, last stable listing key, emitted count,
and total. Each continuation rebuilds both relational and Core evidence;
mutation, reorg, spentness change, source truncation, filter mismatch, or a
malformed cursor returns `409` and requires a restart. Numeric `page>0` or
`offset>0` without the returned cursor is rejected.

Public AMO inventory must hydrate this complete listing route before treating a
compact marketplace-summary listing array as the whole book. The client binds
every page to one `indexedAt`, height/hash, snapshot id, declared total, Core
outpoint digest, and protocol-membership digest, follows only the returned
opaque cursor, and accepts the result only when its checkpoint and total match
the summary. AMO requests the complete active book automatically before
publishing its ready state. A changing checkpoint restarts the bounded read;
failed reads expose retry or retain the last verified complete inventory.
An explicit refresh rechecks Core-backed inventory even at an unchanged indexed
snapshot. Compact rows never become searchable full inventory. Market-log rows are
history and must never be merged into active inventory. Wallet-owned listing
pagination follows the same cursor and evidence rules.
Summary `indexedAt` is a generation/observation timestamp, not a canonical
checkpoint identity: it can differ from the relational listing timestamp at
the same verified height/hash. The client matches summary to book using that
height/hash while preserving every cross-page timestamp, snapshot, digest,
authority, and count check. Cache reuse additionally requires the same
observation timestamp; an explicit refresh always rechecks the book.

The additive `projection=display-v2` listing response removes internal
`parsed`, `listing`, and `payload` envelopes as well as V1's replay transport
fields. It preserves top-level terms and authorizations and includes
`proof-token-listing-display-v2` evidence with the full-record digest and exact
`projection=full` detail link. Source/membership digests and Core reconciliation
still use full records. V1 and full responses are unchanged, and cursors bind
the requested projection version. Deploy API support before the frontend that
requests V2; this is a transport change with no replay or database migration.
The UI publisher accepts at most sixteen explicitly fingerprinted retained
rollback roots, allowing releases beyond the former eight-root limit without
deleting history. Exact root-set matching, locked fingerprint/provenance
verification, and capacity checks remain mandatory.

`POW_INDEX_READS=token-state` enables default `/api/v1/token`
reads from stored token-state snapshots for scoped credit views and the
indexer's authenticated all-credit read,
including AMO active/sealed books and sale-ticket lifecycle arrays.
Missing, stale, incomplete, wallet-scoped, or address-scoped state reads fall
back to the canonical node/API path. `POW_INDEX_SHADOW_READS=token-history`
compares eligible DB output against canonical Token History without changing the
public response.
Additional read flags are available for the broader default-read posture.
`registry-history` and `ids-history` first build the strict public registry at
one exact hashed scan checkpoint. On livenet this includes Core
`gettxout(..., true)` reconciliation of every anchored listing before any page
is sliced, so a mempool-spent sale ticket cannot appear in either default or
fresh history. Their `registry-v2` continuation cursor binds network, kind,
normalized search, exact height/hash, the SHA-256 of the complete filtered
membership, the last deterministic item key, emitted count, and total count.
The next request recomputes all of those values; a malformed cursor, changed
filter, mutation, reorg, or missing prior boundary returns 409 and requires a
restart from page one. Numeric `page>0` and `offset>0` continuation is rejected.
Current records and activity contain the accepted pending view as best-effort
visibility, active listings reflect the current accepted lifecycle, and sales
contain current `buy5` sales only. A
first-confirmed-wins losing registration and other rejected pending attempts
remain available to the global Log/audit surfaces but do not enter registry
state. Historical `buy2` remains replayable registry activity, not a current AMO
sale. `work-floor`, `work-summary`, and `growth-summary` serve stored canonical
summary snapshots with age guards and canonical fallback.
`marketplace-summary` must pass through the reconciled marketplace lifecycle
builder before returning so confirmed, unspent, buyable sealed listings cannot
be dropped by an older compacted proof-index summary snapshot. A valid sale
ticket seal spend is active sealed inventory, not a close; if a projection row
temporarily carries `closeTxid === sealTxid`, the summary builder must recover
the row as sealed unless a later real buy, delist, or other non-seal spend
closes it. Fresh marketplace and summary reads must return one coherent snapshot
at the exact hash-verified Core tip; if that cannot be proved inside the request
budget they return 503. Stable reads may serve a coherent hash-verified last-good
snapshot with explicit indexed height, tip, lag, and snapshot provenance.
Stable Log, Log-history, and consistency reads pin their relational rows to that
same snapshot id, height, and hash and recheck Core after the read; stale
cursors, out-of-snapshot rows, and unproved exact txid misses fail closed. Exact
txid Log membership is bounded to the returned relational event ids and their
snapshot-fenced canonical transaction/block rows; it never authenticates a page
by scanning the entire activity ledger.
An unfiltered stable Log or Log-history read must serve exactly the confirmed
count proven by the summary's `canonical-activity-count-matches-public-log`
check. Its pending count may differ in either direction, because pending rows
change between summary publications. `totalCount`, `confirmedCount` and
`pendingCount` describe the rows served; `snapshotTotalCount` and
`snapshotPendingCount` describe the summary. If the summary does not prove a
confirmed count, the complete total must match. A confirmed count, height,
snapshot or hash mismatch is always a 503.
Fresh reads and every signing/broadcast admission path remain exact-tip-only.
Exact-tip truth is the canonical indexed height and hash matching Core, not the
age of the worker heartbeat. A stale worker heartbeat keeps `/health` readiness
red for operators, but it must not relabel a hash-matched zero-lag wallet read
as catch-up or block a current signing preflight. Summary-backed routes still
require their coherent summary snapshot to match that exact tip.
During a Q16 pending-witness transition, WORK pending readiness remains strict:
`/health`, authoritative wallet signing preflight, and every write admission
stay closed until the pending projection is proven. This WORK-only pending gate
must not make a scoped POWB, INCB, or other non-WORK confirmed projection
unavailable. A non-wallet fresh token read may use the exact hash-bound
canonical summary at the verified checkpoint; that response identifies its
confirmed lane with `confirmedRead.ready: true` and identifies whether pending
state is current with `pendingProjection.ready`. When pending readiness is
false, `pendingProjection.status` is `unverified-last-observed`; consumers must
not present those pending rows as currently verified. `/health/live` remains
the application-availability probe while strict `/health` remains the
correctness/readiness probe.
When a full pending audit refuses, its existing API warning includes a fixed,
sanitized category for the first failed predicate group. The diagnostic follows
the original short-circuit order; later groups remain unchecked. It adds no
database scan, changes no acceptance rule, and exposes no address, body or raw
error. Compact cached checks may lack this full-audit diagnostic. An intermittent
503 followed by a successful exact read remains an observed readiness transition,
not proof that a truth or latency defect has been corrected.
`event-history`
serves DB-backed protocol/event search for indexed registry, credit,
marketplace, mail/file, seeded, and broader Computer events. Each page is read
inside one repeatable-read, read-only transaction. Its `events-v2` keyset cursor
binds the ledger snapshot id, exact checkpoint height/hash, snapshot generation
time, maximum filtered event id and update time, normalized filter fingerprint,
total/emitted counts, and the last `(effectiveTime, txid, eventId)` tuple. The
reader uses `LIMIT + 1` and tuple keyset comparison, never mutable `OFFSET`.
Continuation rechecks the fence and the exact rank of the prior boundary;
insertion, deletion, status/update mutation, reorg, filter mismatch, or malformed
cursor returns 409. Pageable event history is database-authoritative and never
merges the mutable recovery overlay or silently falls back after a cursor error.

`GET /api/v1/notifications` builds the read-only
`proof-computer-notifications-v1` projection over that same indexed history.
It takes `network`, one validated `address` or confirmed `id`, a bounded `limit` and an optional
snapshot cursor. Transactions are selected and counted before pagination;
siblings are hydrated in the same repeatable-read transaction so Mail, Files,
social records and attached credits do not create duplicate unread entries.
Direct participants and typed event-time relationships determine inclusion;
current ID mappings and free-text mentions do not establish historic recipients.
Historical routing replay includes prior ID/DNS receivers, inherited child
resolvers and content-link clear, replacement and ownership invalidation
events. Missing canonical positions, incomplete replay or a bounded-history
overflow fails visibly rather than inventing recipients or hiding gaps.
Existing protocol qualification and checkpoint checks still determine whether
each action was accepted. Unavailable source verification cannot become an
accepted empty result. No schema migration, wallet authority or protocol fee
change is introduced.

An address read unions this projection with complete first-party Electrum
history before pagination. Core-bound input/output evidence covers ordinary
payments and carrierless balance-preparation transactions absent from the
protocol index. Indexed Core-shaped transactions use the existing canonical
undo conversion; coin units are never treated as proofs. Every otherwise
unrepresented transaction is fully verified before publishing complete coverage.
A governed carrier missing its indexed protocol actions refuses the entire
snapshot instead of disguising the gap as a generic payment. The complete union
is bounded to 10,000 transactions, 500 unindexed Core hydrations and two concurrent
builds; exceeding a bound returns unavailable. Shared inputs remain explicit,
and change outputs do not turn outgoing payments into self-transfers.

ID reads bind `scopeKey` to the accepted registration transaction and match raw
typed ID references plus the verified ID lifecycle. Current profile/participant
ID enrichments, former-owner wallet unions and free-text mentions are excluded.
Address-only records cannot prove the selected ID. Owner/receiver addresses
remain separate selectable histories. This adds no protocol fields or migration.

Responses include all constituent actions and their evidence, a stable
`network:txid` identifier, exact checkpoint/hash, snapshot cursor, coverage
qualification and transaction first-seen/event-id read boundaries. Carrierless
transactions without an indexed observation use explicit transaction IDs for
aggregate read operations; they never receive a fabricated event counter. Cursor
continuation rejects changed snapshots with 409. Pending, dropped, orphaned,
invalid and unavailable evidence remains distinct from accepted confirmed
state. The API never persists read/unread preferences. Browser-local activity
without chain records is outside indexed coverage.

`npm run check:notifications` runs projection, historical relationship and local
read-state tests. The PostgreSQL reader integration additionally accepts
`POW_NOTIFICATION_TEST_PGLITE` pointing to an isolated installation of
`@electric-sql/pglite`; without that path its SQL execution case is explicitly
skipped. `tests/browser/notifications.spec.mjs` exercises the UI with synthetic
read-only protocol fixtures, including production-bundle CSP, address isolation,
pagination, compound evidence, keyboard access and draft-preserving navigation.
These tests do not establish live-node history completeness or production
latency.

On 2026-10-23, a separately authorized temporary candidate process ran against
the live node with read-only PostgreSQL, Core and Electrum access. It matched
all 745 transactions for the audited address, including 27 absent from the
protocol index, and checked exact input/output amounts and fees for all 745.
A registration-scoped ID traversal retained ten historical transactions across
owners: seven accepted and three invalid. Four further address histories
contained all 22 selected action witnesses, including Jobs, Permission, Code,
Publish, DNS Page, both bonds and incoming/outgoing Mail and credits. Historical
ID/DNS decoder labels require exact canonical lifecycle qualification; the
original decoder evidence remains inspectable.

This was live-data correctness validation, not a production load test. It did
not broadcast or fabricate missing examples: unobserved Boost marketplace and
mutation actions, ID delisting, DNS update/transfer/purchase/delist and child
records, remaining Jobs actions and Permission replacement/revocation remain
fixture-tested. Browser-local actions and address-only records without explicit
ID references retain the coverage boundaries above. These candidate receipts
do not substitute for post-deployment production verification.

The [notification release controller](deploy/notifications/README.md) installs
only the two existing API/reader modules and ten new notification runtime
helpers. It merges from the pre-notification released source, preserves accepted
node overlays and complete dependency/source hashes, and retains rollback
evidence under the normal operations lock and Search hold. It changes no
database schema, protocol records, wallet authority, configuration or runtime
Git identity. Release verification requires the public address/ID histories and
Computer inbox, all 22 managed UI surfaces, and the mandatory synchronization
gate against GitHub main, primary local main and its rebuilt preview.

`address-mail`
serves connected-wallet mailbox reads from the indexed mail projection,
including confirmed Inbox/Sent and indexed pending Incoming/Outbox visibility.
`pwm1:m:powb` is normalized as `infinity-bond` and `pwm1:m:incb` as
`inception-bond` for Log/Event/summary accounting, while both still project into
`mail_items`. Each confirmed Infinity recipient payment mints one POWB per proof
sent. Each confirmed Inception bond issues one INCB per whole proof in its
direct payment plus attached WORK value measured by the send-time oracle: the
last confirmed green canonical live WORK summary at H-1, hash-bound to the exact
previous block. Every transaction in the bond block is excluded. Confirmation
fixes the resulting INCB balance, supply, and attached WORK proof value.
Self-sends are the self-recipient case and land in both Inbox and Sent.
Any attached credit is parsed separately as canonical WORK movement. The valid
recipient-matched same-transaction WORK attachment contributes to INCB issuance
without creating a second global WORK movement/value event. Inception network
value equals fixed cumulative issuance value plus confirmed INCB sale volume,
transfer fees, and marketplace mutation fees. Current or later WORK value never
reprices INCB.
INCB uses
`inception@proofofwork.me` and reserved credit id
`3cb25745f937f2b4e5508e5400189fe8fe679cd8e84bfa1e9176d70c9761f15d`.
Generic `pwt1:create` and `pwt1:mint` events are invalid for both reserved bond
families. Their synthetic supply can be issued only by the matching canonical
bond projection. All other generic mints require the confirmed credit definition
to precede the mint in canonical block and transaction order.
POWB and INCB are uncapped synthetic credits. Public token definitions expose
`maxSupply: null`, `maxSupplyModel: "uncapped"`, and `uncapped: true`; the
unconstrained `numeric NOT NULL` definition column uses zero only as a neutral
storage marker required by the shared non-null schema. No cap check, API
response, chart, or wallet calculation may treat it as an economic maximum.
Bond amounts, balances, per-token supply, and listing quantities use
unconstrained PostgreSQL `numeric` with integer/finite database checks, then
canonical integer strings/`BigInt` in the backend. This removes the former
78-digit typmod ceiling without admitting fractional or infinite credit units.
Fractional proof value uses Q8 integer strings; decimal proof fields are display
mirrors, not arithmetic authority.
INCB validation treats the persisted Q8 integer issuance fields as the
authoritative arithmetic contract; large floating-point display fields cannot
reject an otherwise exact mint. The canonical H-1 transaction context also
carries confirmed invalid mint dispositions from its same hashed checkpoint,
so replay cannot resurrect a historically rejected bond attempt.
After AMO V5, direct proof issuance and a later accepted WORK attachment have
separate position-local raw sequencer companions. The scoped INCB verifier
projects their exact combined issuance per recipient only when the PWM parent
and each declared WORK send are canonical-valid, the AMO block-opening Q8 value
agrees with the complete green H-1 summary, and raw mint units match that
projection. `send3` preserves its Q16 subatoms and precision metadata. A
block-scan-only H-1 row or a WORK AMO transition alone is not a green summary;
missing summary evidence and unmatched declared attachments fail closed.
Insufficient-balance WORK actions are recorded per protocol output even when a
sibling action succeeds. A malformed current-block Inception attachment is
converted to a durable invalid mint only when its rejected WORK action, amount,
recipient, protocol output, bond/seed position, txid, height, and block hash all
match. Missing oracle data, verifier dependencies, and malformed persisted v2
issuance remain unavailable/fail-closed rather than being relabeled invalid.
The `log` flag is reserved for an explicit full activity snapshot refresh.
Volatile broad activity and mempool reads still use the node/API path so explicit
refreshes converge on current chain and mempool truth.
Paginated fresh Log reads use current relational events only when they match the
same hash-bound exact-tip Log summary. `indexedThroughBlock` is verified scan
coverage, while `latestEventBlock` is the newest block containing a matching
protocol event; an empty run of Bitcoin blocks must not be presented as index
lag. A count, snapshot, height, hash, or readiness mismatch remains a 503.
Fresh reads compare the complete total, pending rows included; only stable
last-good reads accept a pending difference.
Confirmed Log rows are pinned by snapshot height, hash, and `updated_at`.
Pending Log visibility is noncanonical and best-effort: membership is bounded
by `created_at` and the row's current `pending` status, so a later liveness
refresh cannot make an otherwise valid last-good snapshot unavailable. Pending
rows never establish confirmed history, balances, supply, network value, or
market state.

Confirmation removes the transaction's volatile event overlay atomically. The
canonical block writer first owns the transaction row under the same database
lock used to exclude the mempool writer. In that one database transaction it
removes every `pending`, `dropped`, or `orphaned` event owned by the
transaction—cascading its participant and reference rows—then persists the
confirmed canonical events and derived projections. Any failure rolls the
whole confirmation change back, so a reader cannot observe a confirmed parent
transaction with a stale volatile event. The ID reader independently requires
matching parent/event dispositions, and the parity gate hard-fails when a
confirmed transaction in a canonical block owns a volatile `pwid1:` event.

The worker script keeps the indexer warm by repeatedly running bounded
backfill pages, refreshing stale pending transaction statuses through
`/api/v1/tx/:txid/status`, marking disappeared txids as `dropped`, and running
the parity checker on a slower cadence than block catch-up. Continuous worker
cycles require two authoritative Bitcoin Core absence proofs separated by at
least five minutes before a pending row can become dropped. The confirmation
window is measured from the first consecutive absence; faster checks preserve
that epoch, while any proven pending or confirmed observation resets it.
Continuous worker cycles use
`POW_INDEX_WORKER_BACKFILL_SOURCES=block-scan,mempool-scan` as the hot path.
The worker runs that hot path as two sequential child phases under its one
writer: `block-scan` catches up and publishes the exact canonical-summary
bundle first, then stale pending-status maintenance is fully awaited, and only
then `mempool-scan` runs with canonical-summary publication disabled. In the
Q16 era that pending-only child commits the final pending witness after every
worker-owned status mutation. The bounded mempool scanner gives best-effort
pending visibility
without being allowed to delay that confirmed publication or the next
confirmed pass: it stops at a transaction boundary after its 30-second
scheduling budget, verifies at most five protocol-bearing mempool txids per
pass, and persists its rotating cursor so deferred candidates remain visible
to later cycles. This pending-only child exits after the mempool source has
persisted its transactions and scan cursor; it does not repeat relational
repairs, holder backfill, ledger snapshot, or canonical-summary work already
owned by the confirmed phase. A separate
90-second child watchdog terminates a pending pass that does not return after
the cooperative budget, escalating from `SIGTERM` to `SIGKILL` after one
second and waiting for child closure before the one-writer loop proceeds.
Committed pending writes remain idempotent; an interrupted in-flight database
transaction rolls back and its candidate remains eligible for a later cursor
pass. Routine pending ordered-verifier requests are capped at 30 seconds.
Every verifier spec also shares one absolute child deadline; its individual
timeout shrinks against that deadline and no new request starts after the
nine-second persistence reserve begins.
The pending-only Q16 stage request makes one exact-checkpoint attempt and
disables the generic HTTP retry/backoff layer. A typed exact-tip `503` returns
control immediately to the outer worker, which rechecks Core and retries the
whole canonical cycle after its bounded delay; it must not keep retrying one
stale stage request while the chain advances. Explicitly supervised,
non-pending backfills retain their configured request retries.
The versioned legacy WORK inspection described below remains subordinate to
the hard child watchdog. Its historical 30-second allowance remains available
outside this pending-only worker mode. Inside the pending-only child it is
capped at 30 seconds and shortened further by elapsed child time so at least
nine seconds remain for error handling, cursor persistence, and shutdown; if
that headroom is already exhausted, the inspection is deferred without
starting. Production pins those scan, verifier, and watchdog bounds with
`POW_INDEX_MEMPOOL_SCAN_BUDGET_MS=30000`,
`POW_INDEX_MEMPOOL_SCAN_MAX_PROTOCOL_TXIDS=5`, and
`POW_INDEX_PENDING_VERIFIER_TIMEOUT_MS=30000`, plus
`POW_INDEX_WORKER_PENDING_BACKFILL_TIMEOUT_MS=600000`; the backfill script also
clamps the hot-loop verifier to 30 seconds. During an explicitly supervised
recovery, and during ordinary Q16 pending witness publication after confirmed
catch-up, the isolated pending-only child raises the protocol-txid limit to at
most 250 and the cooperative scan budget to at most 540 seconds. The ordinary
five-txid and 30-second scan remain the inherited hot pending defaults; the
continuous worker applies the larger budget only to the fail-closed pending-Q16
witness child after confirmed replay has already caught up. Production pins the
confirmed block-scan chunk to 200 blocks so exact replay completes inside the
15-minute child watchdog instead of converting near-complete chunks into retry
cycles. Production separately pins
`POW_INDEX_WORKER_PENDING_WITNESS_MAX_AGE_MS=600000` for the API and worker;
their parsers clamp that witness age to no more than ten minutes. The block
scanner uses local
Bitcoin Core RPC verbosity 2 to scan blocks after the database's indexed height
for ProofOfWork OP_RETURN prefixes, then writes discovered txids through the
normal projection writer. It hydrates and verifies input prevouts only for
discovered protocol transactions, deduplicates previous transaction lookups,
and permits at most four concurrent prevout RPCs. Complete value and script
evidence is mandatory; an addressless but complete Bitcoin script is allowed
through to the ordered protocol validator. Core calls have their own 15-second
timeout and two-retry budget, independent of broad API-source fetch
settings. This avoids full prevout expansion for every unrelated transaction in
every scanned block and prevents one high-input protocol-looking transaction
from flooding the local node. History-page sources such as token
listings, token closed-listings, registry pages, and Log pages remain available
as explicit backfill jobs, but should not run after block-scan in the hot loop
where stale summary guards can turn them into retry stalls. WORK and
POWB/Infinity plus INCB/Inception token snapshots, together with WORK, Growth,
AMO, Infinity, and Inception summaries, are first-class snapshot sources. Broad
mailbox projection sweeps such as `address-mail` can be run as explicit backfill
jobs, but should not sit in the hot worker loop where slow address history reads
can stall block catch-up for Log, Growth, WORK, Credit, AMO, Infinity,
and Inception. Scoped-holder recrawls stay off by default
(`POW_INDEX_WORKER_HOLDERS=0`) and should run as explicit full backfill jobs.

The block scanner checkpoint is fail-closed. A normal worker start requires a
previous authoritative `proof-indexer-block-scan` checkpoint with the exact
Bitcoin Core block hash stored in `indexedThroughBlockHash`; it must not infer
an initial checkpoint from an unrelated summary snapshot, accept a legacy
hashless scan row, or silently jump to the current tip. If both a newer legacy
hashless row and an older hashed replay checkpoint exist, the worker and health
reader must resume from the hashed checkpoint. On a new database or a database
that only has legacy hashless checkpoints, first seed and verify the canonical
relational projections, then set
`POW_INDEX_BACKFILL_BLOCK_SCAN_FROM_HEIGHT=<intentional-start-height>` for the
first supervised block-scan replay. Remove that bootstrap variable immediately
after the first hashed checkpoint is stored; leaving it set would replay from
the same height every cycle. Never place this variable in the always-on worker
service or drop-ins; the worker strips supervised replay and repair variables
before spawning ordinary child backfills so routine tip catch-up resumes from
the stored hashed checkpoint. Record the chosen height, its Bitcoin Core block
hash, and the verification evidence in the deployment notes. A missing RPC URL,
incomplete block, missing checkpoint hash, or unresolved canonical verifier
result is a failed scan, not permission to advance coverage.

Production recovery uses a clean, supervised canonical rebuild rather than a
checkpoint-only rewind. The production protocol replay begins at block
`948000`, before the first supported ProofOfWork protocol transaction. Use this
order:

1. Back up PostgreSQL and the active service/config files. Stop both the API and
   worker so no public process can serve or rewrite mixed-era projections.
2. Create `/etc/proofofwork-api/internal-verifier.env` with one strong shared
   `POW_INTERNAL_VERIFIER_TOKEN`, owned by `root:powadmin` with mode `0640`.
   Both the API and replay process must load that same file. The internal
   verifier accepts only authenticated loopback requests and must never be
   exposed through Caddy.
3. With `NETWORK=livenet`, the database/RPC environment loaded,
   `POW_INDEX_BACKFILL_CANONICAL_REBUILD=1`, and
   `POW_INDEX_BACKFILL_BLOCK_SCAN_FROM_HEIGHT=948000`, run
   `npm run indexer:backfill -- --prepare-canonical-rebuild`. Preparation is
   one database transaction: it clears only the derived canonical
   `pwid1`/`pwdns1`/`pwt1`/`pwm1` projections, invalidates ledger snapshots, seeds the
   synthetic WORK definition directly in exact `work-atoms-v1` storage, and
   stores the hash of block `947999` as the bootstrap checkpoint. Preparation
   and every resumed rebuild re-read and verify that stored atomic definition;
   an empty-table cache or legacy whole-WORK seed cannot authorize replay. Do
   not reopen public reads if preparation fails.
4. While the API is still stopped, remove complete and temporary JSON cache
   files from both `/data/proofofwork-api-cache` and the legacy
   `/opt/proofofwork-api/.pow-api-cache`. These files are derived state; keeping
   them would allow a pre-rebuild snapshot to survive the database reset.
5. Start the API locally. Its canonical-read gate must remain `503` while the
   rebuild metadata is active. Confirm the authenticated internal verifier on
   `127.0.0.1` and confirm the same route is unreachable through the public
   reverse proxy. Then run the `block-scan` backfill with the same rebuild and
   start-height variables, plus `POW_INDEX_BACKFILL_HOLDERS=0` and
   `POW_INDEX_BACKFILL_STORE_LEDGER_SNAPSHOT=0`, until the checkpoint height and
   hash exactly match Bitcoin Core's best block. Holder crawling and snapshot
   publication are post-rebuild jobs; leaving either enabled can make a
   successfully committed replay batch fail afterward against the intentionally
   closed public-read gate. Production pins
   `POW_INTERNAL_VERIFIER_STATE_TTL_MS=120000` so every stateful transaction in
   one busy block shares the same completed ordered state instead of rebuilding
   it after the default short cache window. Capacity eviction prefers one-shot
   confirmed and per-transaction entries over an unexpired shared pending
   token or ID replay, but never extends that shared entry's configured
   lifetime. Confirmed verifier requests, cache
   keys, and responses are bound to the exact current and previous Core block
   hashes; a same-height replacement cannot reuse the prior branch's state.
6. Generate one new full ledger snapshot in a supervised snapshot-only run by setting
   `POW_INDEX_BACKFILL_SOURCES=snapshot-only`,
   `POW_INDEX_BACKFILL_HOLDERS=0`, and
   `POW_INDEX_BACKFILL_STORE_LEDGER_SNAPSHOT=1`. Run it through the authenticated
   loopback API environment, with canonical-summary storage disabled for this
   full writer. The shared verifier header permits the local bootstrap reads
   while the public summary-coverage gate correctly remains closed; it is never
   sent to a non-loopback API base. Never reuse a snapshot deleted by the
   rebuild. Then start the worker and require a successful confirmed-first
   cycle. It must publish the authenticated canonical-summary bundle last, from
   one exact indexed-ledger snapshot, before health can turn green. The hot
   worker does not repeat the broad snapshot crawl every 30 seconds.
7. Remove the one-time rebuild/start-height variables, run parity and product
   regression gates, then reopen public traffic only when health proves a
   complete hashed checkpoint at the current Core tip, fresh worker state,
   nonempty ID and WORK projections, and no canonical fault.

Before the production reset, execute the same sequence against a clone of the
production database and benchmark a late-height WORK verifier plus the combined
ID/all verifier. Each internal verifier request must complete inside its
30-second API deadline, and each block-scan batch must fit inside the worker's
240-second child watchdog. A slow shadow result is a release blocker, not a
reason to increase production timeouts blindly.

For credit `list5`/`seal5`, sealing publishes the signature but never moves the
sale-ticket anchor. The only canonical outpoint is always
`<listing-txid>:<saleAuthorization.anchorVout>`; a seal transaction output is
not a replacement ticket. Delists and buys must spend the original 546-proof
listing output. Treating `<seal-txid>:<anchorVout>` as the ticket can falsely
close listings when ordinary seal-transaction change is later spent, reject the
real close, and corrupt every downstream credit balance.
Legacy seal transactions that themselves spend the original listing output are
closed because no buyable ticket remains. A `closeTxid === sealTxid` projection
may be recovered as active only when first-party outspend truth proves the
original listing output is still unspent; unknown or confirmed-spent state stays
closed.

If a verifier bug of that kind is discovered after an otherwise clean replay,
repair a database clone with the bounded PWT range workflow rather than
rewinding only the checkpoint or layering corrected event keys over stale ones:

1. Stop the clone API/worker and prove the first affected PWT height from
   relational events plus Core transaction/block truth. Choose a replay height
   at or before the first transaction that could have been misclassified.
2. Keep the original canonical rebuild lineage (`fromHeight`, bootstrap height,
   and bootstrap hash). For the July 2026 pinned INCB incident, set only
   `POW_INDEX_BACKFILL_BLOCK_SCAN_FROM_HEIGHT=958383`, set
   `POW_API_BASE` to an explicit non-public loopback port reserved for the clone,
   and run
   `npm run indexer:prepare-pwt-range-replay` with canonical rebuild mode off.
   This incident preparation command rejects every other boundary. Stop the
   clone API and clear only that clone's private API cache before preparation;
   restart it after preparation so its replay binding and canonical-state
   caches are born from the newly active tuple. The private clone API must use
   the full production proof-index read posture from
   `deploy/proofofwork-api-proof-index.conf`, including `token-state`; a
   verifier-only/minimal `POW_INDEX_READS` setting cannot build the exact
   conserved token table required by an Inception H-1 barrier. Before the first
   block-scan pass, prove the candidate PID's database identity and enabled
   read set, then make one authenticated, binding-echoed internal canonical
   summary request for `<range-start - 1>`. Require the exact stored block hash,
   green ledger consistency, and exact WORK Q8. A missing feature, wrong
   database, stale binding, or failed H-1 probe is a pre-scan abort; do not
   advance the checkpoint or work around it with a weaker read posture.
   Ordinary workers and public/API readers continue to reject an uncertified
   legacy replay completion. The preparation command alone may supersede the
   exact known pre-binding predecessor: canonical range `948000`, bootstrap
   `947999` at
   `000000000000000000004238bec59ce46cd5b28982efe2b90071a51168d67986`,
   and prior PWT range `950200`, with no fault, binding, or completion
   certificate. Before any transaction or delete, the command asks Bitcoin
   Core to re-prove both the original bootstrap hash and the legacy stored-tip
   hash and requires that stored tip to cover the new boundary. A malformed,
   active, off-chain, or already-certified replay cannot use this compatibility
   lane; a certified completion is permanent.
   Before deleting any projection, preparation enumerates every exact
   `pwm1:m:incb` transaction in the bounded canonical range and cross-checks
   that set against the canonical bond events. It asks Core to bind each entry
   to its block position and predecessor, the exact pre-memo recipient output
   set, direct proofs, memo, and the legacy Q8 attached WORK atom subtotal.
   That manifest subtotal includes historical `send`/`send2` attachments;
   post-V8 `send3` uses Q16 subatoms and is validated against the raw canonical
   transaction and activation height without being folded into the Q8 field.
   The resulting immutable witness manifest gives every recipient one
   disposition: preserve an already valid exact-Q8 V2 mint together with its
   complete green H-1 snapshot row, or
   rederive an absent/ambiguous/malformed projection. A multi-recipient bond is
   rederived as one unit if any recipient cannot be preserved. The manifest is
   canonical-JSON hashed, stored under a binding-specific metadata key, and its
   hash, counts, range tip, and range-tip hash become part of the replay
   verifier binding. Missing memo coverage, a changed Core fact, an incomplete
   snapshot row, or a mismatched manifest aborts before deletion.
   A boundary after marketplace genesis is allowed only because preparation
   runs at `SERIALIZABLE` isolation under advisory/table locks, deletes every
   protocol sibling for affected PWT txids, then reconstructs definitions,
   listing lifecycle, and confirmed balances from retained pre-range events.
   In that same stopped-writer transaction, preparation migrates definition
   max/mint units, confirmed/pending balances, and listing amounts from the
   legacy `numeric(78,0)` typmod to integer-checked unconstrained `numeric`.
   It normalizes existing POWB/INCB definition storage to zero plus explicit
   uncapped metadata. The catalog-gated migration is idempotent and must report
   no remaining constrained credit-unit column before any replay row is
   deleted. Before the first destructive delete, preparation requires an
   already-atomic WORK source, verifies every amount-bearing WORK event, and
   proves exact confirmed mint-atom supply equals the sum of confirmed holder
   atoms. A legacy definition or a hybrid definition/balance projection aborts
   the transaction. After clearing derived credit tables, WORK is reseeded in
   the already verified physical storage model: `work-atoms-v1` on a Q8 database,
   or `work-subatoms-v2` when the immutable V8 precision migration marker
   is present. The September production clone uses the latter. During the
   bounded scan, an accepted confirmed Q8 `pwt-sale-v2` WORK listing
   opening, seal, or close may repeat the same exact atom amount in its event
   and signed sale terms. Its canonical action position and both amounts must
   agree before a temporary single-alias view converts that amount to Q16
   storage; the event and signed terms remain intact. A conflicting or
   unbound alias fails closed. The WORK definition row is re-read after
   seeding, after retained definitions are projected, after
   retained balances are conserved, and once more before commit. The active,
   database-bound range replay may read only the WORK-scoped exact hash-bound
   Q16 token table while ordinary readers remain subject to the full
   precision-readiness gate. Its internal summary reconstructs every non-WORK
   token, including POWB and INCB, from hash-bound activity at the requested
   height; it must not require the tip-current all-token projection to conserve
   supply before certifying a historical checkpoint. Ordinary canonical-summary
   reads continue to query every token and enforce full-table conservation.
   Its canonical activity read is restricted to confirmed transactions anchored
   in canonical blocks through the active scan checkpoint, requires the same
   replay marker height and hash before and after the read, and never admits
   pending or later confirmed events. Its registry read similarly binds
   confirmed registrations, last ID mutations, lifecycle events, and listing
   anchor spends to canonical transactions through the exact replay height.
   It excludes later registrations and pending records, and fails closed if
   a retained ID was changed after that height or an anchor lacks complete
   spend evidence. During replay, POWB and INCB synthetic token definitions
   take their registry addresses from the exact hash-bound `infinity` and
   `inception` ID records at that checkpoint. Confirmed registration and update
   heights and the receiver address must be valid; a bond mint without its
   bounded registry record fails closed. The current synthetic credit-definition
   row may reflect a later ID receiver and is not an H-1 address source.
   Before V8 activation, the internal summary independently
   reconstructs Q8 WORK mints, transfers, sales, and
   per-address balances from canonical
   activity, proves exact Q8-to-Q16 parity against the conserved physical table,
   and requires every relational WORK sale and transfer to match the bounded
   event's identity, exact amount, confirmed position, participants, and
   payment fields. The relational rows certify history; bounded events supply
   the valuation. It keeps the relational listing lifecycle only after each
   original listing and sale matches its canonical event identity and amount.
   Sold rows lacking
   their original opening position recover it only from the matched listing
   event and sale. It publishes the historical Q8 value state. At every replay
   checkpoint, WORK listing seals, signed terms, and open status come from
   confirmed height-bounded events. The relational listing only certifies its
   original position and amount, an exact confirmed seal when present by that
   height, and exact closures through that height. Later confirmed or pending
   seals and closes never become historical state. Eventless pre-H WORK
   outpoint closures retain only their verified canonical spender fee and source;
   later closures contribute no fee at H. The tip-current relational book has
   already applied the pinned V2 legacy-listing refund cutover. During a bounded
   replay, the bridge matches those exact disabled or snapshot-excluded rows
   to their confirmed pre-activation openings and immutable refund-snapshot
   entries, reconstructs the raw lifecycle at H, and then reapplies the
   ordinary V2 policy in the summary. The exact non-refundable
   `work-market-v1-refund-snapshot-excluded` marker retains a hash-bound
   opening position but has no synthetic close transaction or close position;
   only that complete marker may omit the close-event join. Each of the 94
   refund entries must match
   the bounded original seller, signed version, frozen seal transaction, and
   frozen height. For a sealed entry that height is the selected confirmed
   seal height; for an unsealed entry it is the opening height. Other confirmed
   seal attempts do not replace the snapshot-pinned seal. A real outpoint spend
   still needs its exact canonical close transaction and height, sale-ticket
   anchor, and miner fee; a post-H spend cannot close the listing or add its
   fee at H. Non-WORK holders
   are rebuilt from the same bounded mint, transfer, and sale history; an
   unminted credit definition is valid only with zero declared supply and no
   holder, movement, sale, or listing state. After activation,
   it proves Q16 mint, holder, and all confirmed sale parity at each intermediate
   checkpoint. Active and closed V8-authorized listings must match canonical
   openings and closures under the deterministic V8 listing read policy,
   including opening identity, amount, and position. Earlier listing history
   was checked at pre-V8 checkpoints before that read cutover. A fractional
   Q16 remnant, different holder, mint, V8 listing, or sale, missing binding,
   or mismatched checkpoint aborts.

   The retained green H958382 summary, generated on July 19, 2026, reports
   WORK network value Q8 `64119181279987665256355`. A bounded reconstruction
   of the same confirmed block reports `61427890438254411928459`. This is a
   historical valuation difference, not a missing WORK movement: all 20,999
   WORK mints and 48 sales match their confirmed event identities, exact Q8
   amounts, and chain positions at H. In the retained summary, 30 of the 40
   saved WORK sales lack a transaction index; their old at-confirm values total
   over 4.57 trillion proofs. The July reader omitted that index from its sale
   projection, so its credit replay sorted those sales after positioned bond
   transfers. A read-only H probe that restores this omission for only those
   30 documented sales recovers 96.14% of the old-versus-bounded WORK value
   gap. Core independently binds an affected sale
   `574aa73da616c13834916ee0910348c42a0e531f4162ca0c8245da04011b8480`
   to block 951154, transaction index 818. Preserve the July summary and
   any bound INCB H-1 evidence as historical provenance; require complete
   current canonical positions for newly reconstructed value.

   It aborts if a false seal-anchor close already exists before the boundary.
   Incident-pinned Core facts are checked before and after the transaction.
   Preparation clears derived snapshots except the manifest-committed H-1 rows,
   which are protected from replay deletion, retention pruning, atomic-WORK
   invalidation, and same-id summary replacement. It stores the exact
   `<range-start - 1>` checkpoint and never preserves old derived balances or
   listing tables. It also stores a fresh 256-bit verifier binding in that clone
   database and removes any prior replay completion timestamp or verification
   proof before marking the new range active. The clone API must read the same
   binding and witness manifest from its own
   `canonical:rebuild` metadata, require it on every internal verifier/summary
   request, re-read it after building the payload, and echo the unchanged
   binding in the response. A production or stale-clone API at the
   same Core height cannot satisfy that database binding.
3. Remove the range-start variable immediately. Run supervised
   `block-scan`-only passes with ledger and general canonical-summary storage
   disabled until the hashed checkpoint reaches Core tip, while retaining the
   same explicit clone `POW_API_BASE`. While replay metadata is active, the
   backfill process rejects every other source, repair/maintenance mode, and
   general ledger/summary publisher in code; malformed active/complete replay
   flags also fail closed. General summary publication remains off,
   but active range replay forcibly builds and stores an exact hash-bound H-1
   canonical summary immediately before every block containing an Inception
   Bond. That mandatory barrier supplies the historical oracle for any rederive
   disposition and cannot be disabled by the storage flag; manifest-preserved
   bonds continue to consume their byte-committed original H-1 row and exact
   mint payload. Its replay-bound Log fingerprint counts only confirmed public
   activity with a canonical parent through that H-1 block; retained later
   confirmed and pending activity remains outside that historical count.
   A bound `rederive` witness uses this newly verified H-1 snapshot before
   any historical fallback checkpoint for the same bond transaction. Do not
   use the normal worker publisher while the replay is partial; a non-tip
   public summary is expected to fail. Each bounded pass may commit canonical WORK events and
   its hashed checkpoint before the derived WORK balances are refreshed. On an
   active replay resume, the scanner first binds the unchanged marker to the
   stored block-scan checkpoint and Core hash, rejects postcheckpoint or
   noncanonical WORK events, then rebuilds only confirmed WORK holder balances
   from canonical events while preserving pending deltas. Conservation must
   pass inside the same transaction before the next block is scanned; any
   mismatch rolls back the balance refresh and stops the replay.
4. Run one normal worker cycle at tip to rebuild conserved balances and publish
   the exact canonical summary. Completion must consume every manifest entry
   exactly once. Preserved entries must retain the committed mint payload hash,
   snapshot identity, canonical-summary hash, generated time, exact Q8 value,
   and raw row fingerprint. Rederived entries must end as either one canonical
   exact-Q8 mint bound to the forced green H-1 row or one unambiguous canonical
   invalid disposition. A verified bound rederive bypasses older pinned
   post-replay H-1 checkpoint values; those pins remain historical fallback
   outside the bound rederive. No rejected sibling alias may remain. The completion
   certificate repeats the witness hash, counts, range tip, and per-entry
   results; once certified, the replay cannot be prepared again. The pinned
   July 2026 incident targets additionally require one valid bond, one exact
   WORK `send2`, and one exact INCB mint per target. The two September
   post-V5 targets instead require their exact WORK `send3` relationship.
   Both sets require unchanged Core positions and the exact dynamic H-1 Q8
   formula. Require lifecycle, marketplace, ledger,
   wallet, and parity gates before considering the repaired clone promotable.
   Later ordinary block scans must continue authenticating internal verifier
   reads with that completed replay's immutable database binding and witness
   manifest. Both the API and database witness reader must validate and accept
   the completed certificate shape. Dropping the binding after certification
   forces historical H-1 rederivation, can deadlock the first later Inception
   block, and is forbidden.

   Every block catch-up that reaches the exact node tip must rebuild confirmed
   credit balances from canonical events before publishing summaries, including
   ordinary catch-up after a completed PWT/INCB replay. The completion
   certificate is not regenerated, but newly confirmed large bond mints must be
   reflected in `credit_balances` before conservation gates can publish the new
   snapshot.

   If a worker reached tip with canonical events committed but balance
   publication failed before this invariant was available, stop the worker and
   run `node scripts/backfill-proof-indexer.mjs --rebuild-credit-balances` with
   the production service environment. The command replays every confirmed
   credit ledger in one transaction and is safe to retry; restart the worker to
   publish the exact-tip summaries afterward.

Stored block hashes detect a reorganization. The worker may self-heal only a
bounded, protocol-empty detached tail: `canonical:fault` must be an active reorg
fault, the last common ancestor must be within
`POW_INDEX_CANONICAL_SHALLOW_REORG_RECOVERY_MAX_DEPTH` blocks (default `144`),
and there must be zero confirmed protocol event rows after that ancestor. That
path unlinks spends created by orphaned tail transactions, marks those
transactions `orphaned`, deletes tail AMO block transitions, marks detached
blocks non-canonical, invalidates replaceable snapshots beyond the ancestor,
clears the fault, writes a fresh ancestor block-scan checkpoint, and resumes
forward scanning. It is enabled by default and can be disabled with
`POW_INDEX_CANONICAL_SHALLOW_REORG_RECOVERY=0`.

If any guard fails, including a protocol-bearing detached tail, missing bounded
ancestor, active PWT range replay, or checkpoint-ahead-of-tip condition, the
worker must stop and health must remain red. Operators must then:

1. Stop the worker and API so detached projections are not served as current.
2. Identify the last common ancestor with Bitcoin Core and take a database
   backup before changing projection state.
3. Restore a known-good database backup from before the detached branch, or
   rebuild all affected canonical relational projections in a clean database.
   Deleting or rewinding only the block-scan checkpoint is unsafe because event,
   participant, ID, credit, listing, mail, and snapshot rows may also be from the
   detached branch.
4. Run one supervised explicit bootstrap/replay from the verified recovery
   height through the node tip, then remove the bootstrap variable.
5. Require zero block lag, matching checkpoint hash, complete scan metadata,
   parity/regression gates, and exact affected tx checks before restarting
   public service.

Production runs the hot loop every 30 seconds, confirmed blocks first and the
bounded mempool pass second, so the database is warmed after new blocks rather
than by public page requests. Request paths should serve a
current checked proof-index summary snapshot first, then trigger any deeper
canonical refresh in the background. Livenet routes must fail closed or keep a
verified last-good snapshot; they must not fabricate empty zero summaries when
the node, database, or cache refresh is slower than the HTTP budget.
When a new confirmed checkpoint outruns the stored summaries, the hot worker
requests one authenticated internal bundle built from the canonical relational
read models. The API validates the complete hashed checkpoint against Bitcoin
Core and the Electrum header both before and after construction and requires
exact conserved token balance/holder tables. Each mandatory activity,
registry, and token projection must independently cover the exact checkpoint.
It then returns ledger, WORK,
Growth, AMO, Infinity, Inception, and
work-floor payloads bound to one snapshot ID. The
publisher never derives valuation changes from aggregate DB event deltas.
Coverage is the conservative minimum of every parent summary and its mandatory
nested floor, so a fresh wrapper cannot hide stale child data. Full/legacy
snapshot writers clear canonical-summary provenance; the canonical publisher
must run last. Health and the public-read gate require eligible coverage at the
canonical checkpoint before reporting green.
When a snapshot route is current from proof-index data but the full shared
ledger is still catching up, the route can publish the bounded proof-index view
and leave the ledger refresh in the worker/background path.
That bounded view is still one app-wide data plane: WORK, Growth, AMO,
Consistency, Wallet, Credit, IDs, Infinity, Inception, Log, and Computer must agree on the
same confirmed snapshot/verifier contract, and embedded summary objects must not
mix a live parent total with stale child data.
Exact txid/ref lookups are also part of the speed contract. Log searches use
indexed transaction ids and `event_refs`; explicitly invalid, nonpublic, dropped,
or orphaned records return a classified empty result. An indexed confirmed or
pending transaction missing its required public Log projection fails closed with
`CANONICAL_LOG_PROJECTION_MISSING`. Exact active-listing searches match listing,
sale-ticket, seal, and close txids; they return an empty terminal result only
when the database contains explicit terminal evidence, otherwise canonical
recovery remains eligible. Exact 64-character searches never fall through to a
broad history replay.
If confirmed marketplace projections lose their stored sale-ticket anchor or
protocol byte count, operators may run `node scripts/backfill-proof-indexer.mjs
--repair-marketplace-projections` with the production proof-index environment.
That bounded repair re-derives `credit_listings.sale_ticket_*` from the
confirmed listing event's `saleAuthorization`/`listingAuthorization`, refreshes
confirmed seal metadata from the seal event, and fills zero `pwt1`
`events.data_bytes` from the matching `op_returns` carrier. It must not invent
listing anchors from seal transactions or constants; the complete
Core-reconciled listing route remains the public active-book authority.
Fresh wallet credit state uses the exact relational token projection with a
dedicated 10-second production wait, clamped between 5 and 15 seconds. A timed
out or unprovable read still returns `CANONICAL_INDEX_UNAVAILABLE`; it never
falls back to legacy history materialization.

The September 8 incident correction restored canonical summary publication.
The follow-up Wallet global-metrics projection deployed as `f342687` and passed
full-node and public production verification. Wallet token-summary requests
without a token filter use the same normalized wallet payload as scoped WORK
reads. WORK definitions retain explicit canonical Q16 confirmed and pending
subatom supply, including exact zero, before summary compaction. Address-bounded
mint, transfer and holder collections must not replace the token's global
issuance or holder metrics. Both WORK price aliases come from one exact
proof-price/subatom ratio; lowest-ask selection uses integer cross-products,
and an absent or unprovable price removes both aliases. Rounded display values
never become price authority, and exact-tip and pending admission stay intact.
The Wallet projection binds WORK supply, confirmed/pending mint counts and global holder
count from the published canonical WORK summary at the overlay's identical
height and block hash. It validates the nested token checkpoint, exact Q16
supply aliases and nonnegative integer counts within the Wallet read timeout.
Unavailable or mixed-checkpoint evidence fails closed. Wallet-local holder
arrays, balances, pending deltas, history and market metrics retain their scope.

The incident correction recovers omitted registry-fee display fields for confirmed
valid generic-credit transfers only from one canonical transition trace at the
event's exact block hash, height, transaction index, protocol output and record
ordinal. The trace must agree with the raw carrier, transfer identity, amount,
participants and normalized transaction outputs. Its attributed registry
outputs must sum exactly to the committed `tokenTransferFlowSats` contribution;
missing, ambiguous or divergent evidence fails closed. This is a reader
projection, not an event or database repair: stored events, balances, raw
transactions, transition state and commitments, frozen values, and the
historical legacy-bootstrap carry remain unchanged. A missing display field
does not authorize inserting a fee constant or changing reconciliation math.

Pending status checks use their own smaller timeout
(`POW_INDEX_STATUS_FETCH_TIMEOUT_MS`) and batch limit
(`POW_INDEX_PENDING_STATUS_LIMIT`) so a single cold tx lookup cannot block a
full worker cycle. Production admits 64 candidates per sweep with five
concurrent reads and a 15-second wall-clock budget. The limit is more than twice
the ordinary observed stale set and covers the post-block bursts observed after
the Q16 readiness index was installed, while the limit-plus-one query and
deadline still expose any larger or slower backlog as deferred instead of
claiming green. Production service configuration is tracked in:

```text
deploy/electrs-open-files-override.conf
deploy/electrs-hardening.conf
deploy/electrs-network.toml
deploy/bitcoin-rpc-network.conf
deploy/bitcoind-hardening.conf
deploy/proofofwork-api-proof-index.conf
deploy/proofofwork-api-node-runtime.conf
deploy/install-node-runtime.sh
deploy/proofofwork-indexer-worker.service
deploy/proofofwork-api-summary-build.service
deploy/proofofwork-api-summary-build-role.conf
deploy/proofofwork-indexer-worker-summary-build.conf
deploy/Caddyfile
deploy/caddy-hardening.conf
deploy/proofofwork-caddy-log-tmpfiles.conf
deploy/proofofwork-ui-runtime-tmpfiles.conf
deploy/wireguard-ui.conf
deploy/wireguard-node.conf
deploy/zz-proofofwork-api-private-network.conf
deploy/proofofwork-api-wg.socket
deploy/proofofwork-api-wg.service
deploy/proofofwork-cache-prune.service
deploy/proofofwork-cache-prune.timer
deploy/logrotate-timer-override.conf
deploy/rsyslog-logrotate.conf
deploy/ufw-logrotate.conf
deploy/proofofwork-ufw-log-tmpfiles.conf
deploy/journald-storage.conf
deploy/coredump-disable-sysctl.conf
deploy/postgresql-backup.conf
deploy/postgresql-observability.conf
deploy/pg-basebackup-timer-override.conf
deploy/var-backups-postgresql.mount
deploy/proof-indexer-db-observability.sql
deploy/proof-indexer-readiness-epoch.sql
deploy/proofofwork-postgres-logical-backup.sh
deploy/proofofwork-postgres-logical-backup.service
deploy/proofofwork-postgres-logical-backup.timer
deploy/proofofwork-postgres-query-health.sh
deploy/proofofwork-postgres-query-health.service
deploy/proofofwork-postgres-query-health.timer
scripts/check-summary-route-readiness.mjs
deploy/proofofwork-summary-route-health.service
deploy/proofofwork-summary-route-health.timer
deploy/proofofwork-release-prune.sh
deploy/proofofwork-ui-release-prune.service
deploy/proofofwork-ui-release-prune.timer
deploy/proofofwork-node-release-prune.service
deploy/proofofwork-node-release-prune.timer
deploy/proofofwork-node-release-exchange.py
deploy/proofofwork-node-release-publish.sh
deploy/proofofwork-node-release-health.sh
deploy/proofofwork-node-release-health.service
deploy/proofofwork-node-release-health.timer
deploy/proofofwork-node-storage-health.sh
deploy/proofofwork-node-storage-health.service
deploy/proofofwork-node-storage-health.timer
deploy/proofofwork-ui-release-publish.sh
deploy/proofofwork-ui-release-stage.py
deploy/proofofwork-ui-release-provenance.sh
deploy/proofofwork-ui-release-provenance.service
deploy/proofofwork-ui-release-provenance.timer
deploy/proofofwork-ui-storage-health.sh
deploy/proofofwork-ui-storage-health.service
deploy/proofofwork-ui-storage-health.timer
deploy/proofofwork-ui-storage-prune.sh
deploy/proofofwork-ui-storage-prune.service
deploy/proofofwork-ui-storage-prune.timer
deploy/proofofwork-deploy-tmpfiles.conf
```

The node health contract includes those tracked service overrides. Install the
checksum-pinned Node.js 24 LTS runtime with `deploy/install-node-runtime.sh`,
then install `deploy/proofofwork-api-node-runtime.conf` as
`/etc/systemd/system/proofofwork-api.service.d/30-node-runtime.conf`. The API
and indexer worker both use the exact versioned binary under `/opt`; they must
not fall back to Ubuntu's end-of-life Node.js 18 package. The worker invokes its
entrypoint directly instead of adding the npm wrapper to the service process.
For a future production dependency install, prepend
`/opt/node-v24.18.0-linux-x64/bin` to `PATH` before invoking npm; never use the
Ubuntu `/usr/bin/npm` runtime for this application.

The after-block canonical summary build re-reads the whole event history and
token table and replays token state from the first event, so its cost grows
with history; measured on 2026-12-06 its activity and token-table reads took
24 to 71 seconds each while public summary reads waited behind it in the same
process. The build can therefore run in a second API process. It is prepared
in the repository and is not installed until the owner approves each node step.
`deploy/proofofwork-api-summary-build.service` runs the same checkout with
`POW_API_ROLE=summary-build`: it listens on `127.0.0.1:8082`, serves only
`/health` and `/api/v1/internal/canonical-summary`, answers 404 for every
other path and starts neither the marketplace browse poller nor the DNS
warm-up loop. Its drop-in directory holds a symlink to every drop-in of
`proofofwork-api.service.d/`, so both processes share one environment, and
`deploy/proofofwork-api-summary-build-role.conf` installed last as
`zzzzzzzzzzzz-summary-build-role.conf`. The one drop-in that is not linked is
the later `zzzzzzzzz-work-amo-tier-2500000.conf`: neither route this process
serves reads its two settings. The node's shared drop-ins include
names beginning with up to eight `z`, so the earlier `zz-` name would not have
sorted last there. The two processes must never share a cache folder; the
build process uses `/data/proofofwork-api-summary-build-cache`. A shared
drop-in sets `ProtectSystem=strict` and opens only the public cache folder for
writing, so the role drop-in also opens the build cache folder with
`ReadWritePaths=`; without it the build process could not write its cache.
The worker sends only the live build there once
`deploy/proofofwork-indexer-worker-summary-build.conf` is installed as
`proofofwork-indexer-worker.service.d/60-summary-build.conf`, which sets
`POW_SUMMARY_BUILD_API_BASE=http://127.0.0.1:8082`; the value must be a
loopback http origin with a port, and every other worker call, including the
stored exact-snapshot read and pending broadcast hints, stays on
`POW_API_BASE`. Unset, the build runs in `proofofwork-api.service` exactly as
before. There is deliberately no fallback: with the setting present and the
build process down, snapshots stop refreshing, public reads serve the last
complete snapshot and health reports it. Rollback is removing the worker
drop-in, restarting the worker and stopping the build service; the build path
only reads. `proofofwork-api-observation-health` reads both units' journals.

`deploy/node-summary-build-units.py` carries out the node steps. Each step is
`plan <step>` first, which only reads and prints a plan, then `apply` with
that reviewed plan on stdin; `apply` derives the plan again and acts only when
both are identical, so any change to the tool, the unit files or the node in
between refuses. `build-service` requires that the installed API and worker
sources already carry the split, links every `.conf` drop-in of the public
API, refuses when one of them would sort after the role drop-in, creates the
cache folder, reloads systemd, and starts the process only after systemd
reports its role, loopback host, port 8082 and separate cache folder; it then
requires 200 on `/health` and 404 on another route. The plan lists drop-in
names and one combined hash, never their contents. `worker-switch` installs
the worker drop-in and restarts only the worker. `observation-health` replaces
the installed health script with the checkout's bytes and keeps the previous
bytes beside it. `rollback` removes the worker drop-in, restarts the worker
and stops and disables the build process, leaving its files. A failed step
removes what it created. The public API is never restarted by this tool.
`deploy/amo-forward-activation/helper-update-node.py` adds the one runtime
source the split needs that the node does not have,
`server/summary-build-api-base.mjs`, through a `"create": true` request: it
refuses when anything is already at that path, never overwrites, restarts
nothing and removes only its own file if it fails.
Its receipt records `created` and `removedCreated` rather than
`restoredPrevious`; `deploy/node-overlay-refresh.py` accepts such a receipt
only when it completed, created the file and did not remove it again. The
first such file was created on the node on 2026-12-08 before the refresh tool
knew that receipt shape, which is why this rule followed it.
Install the
Bitcoin Core hardening file as
`/etc/systemd/system/bitcoind.service.d/90-hardening.conf`. Replace the broad
RPC bind/allow rules in `/etc/bitcoin/bitcoin.conf` with the tracked loopback and
`172.27.0.0/16` mempool bridge fragment, preserving the existing credentials and
all unrelated node settings. After restart, Core RPC must listen only on
`127.0.0.1:8332` and `172.27.0.1:8332`; never on the public node address or a
wildcard socket. Install `deploy/verify-bitcoin-rpc-bridge.sh` as executable
`/usr/local/sbin/proofofwork-bitcoin-rpc-bridge-ready`. The tracked unit orders
Core after Docker and refuses startup unless the `mempool_mempool` network and
its exact `172.27.0.1/16` bridge address are present, so a missing or recreated
bridge fails closed instead of leaving Core in a restart loop with an ambiguous
RPC exposure.
Install `deploy/electrs-hardening.conf` as
`/etc/systemd/system/electrs.service.d/90-hardening.conf`, and install
`deploy/electrs-open-files-override.conf` as
`/etc/systemd/system/electrs.service.d/zz-index-recovery.conf`, lexically after
any older `override.conf`. Verify the combined effective unit with `systemctl cat`
and `systemctl show`. The hardening layer removes all capabilities, disables core
dumps, hides devices and home directories, and protects kernel and control-group
state. The recovery layer bounds `LimitNOFILE=65536`, restart delay/start limit,
and service log rate so descriptor/runaway-log failure cannot consume the root
filesystem. Merge `deploy/electrs-network.toml` into
`/etc/electrs/config.toml`: the Electrum RPC listener binds only to the verified
`172.27.0.1` mempool bridge, while both the API and worker use that same private
address. The hardening unit runs the Docker bridge preflight before electrs so a
missing or changed bridge fails closed; never restore a wildcard Electrum
listener. The API proof-index override moves rebuildable cache state to
`/data/proofofwork-api-cache`, requires that mount, and disables core dumps.
Production pins the API/worker Q16 pending-witness ceiling to ten minutes and
pins API worker-health freshness to the same value. The worker's exact
relational cycle can take about four minutes at production scale, followed by
its bounded 30-second interval; the former two-minute ceilings therefore
expired healthy evidence well before the next comparable cycle could complete.
The ten-minute value covers two measured refresh cadences with limited jitter;
the pending-witness parser enforces it as the maximum, while worker-health age
remains an explicit production setting. It does not weaken exact tip/hash,
epoch, replay, parity, projection, or live Core mempool-membership checks, and
an explicit worker failure remains immediately not ready. Create the cache
directory as `powadmin` before starting the API; copy only complete cache JSON
if retaining a warm cache, never orphan `*.tmp` files.
The public UI host and node host use the tracked WireGuard templates as a
private transport. The API process binds only to `127.0.0.1:8081`; the hardened
socket proxy exposes `10.77.0.2:8081` only on the tunnel, and Caddy proxies
`/api/*` plus `/health*` to that address. Host firewalls allow the tunnel peer
and required public web/SSH ports only. The proxy service has an empty capability
set and `LimitCORE=0`; the socket unit itself does not execute application code.

`wg-quick@wg0.service` starts the API listener after the tunnel address exists.
The socket explicitly orders initialization and shutdown. The default socket
ordering would make `sockets.target` wait for the listener while WireGuard waits
for `basic.target`, which itself waits for `sockets.target`.
After installing the unit, run `systemctl reenable proofofwork-api-wg.socket`
and verify that only `wg-quick@wg0.service.wants` links to it. This updates boot
enablement while the current listener stays active. At the next node boot, check
that the socket starts automatically on `10.77.0.2:8081`, the boot journal
shows no dropped socket job, and both node-local and public `/health` return
HTTP 200 with the index at the chain tip.

The approved UI SSH policy is `deploy/ssh/00-proofofwork-key-only.conf`,
installed as `/etc/ssh/sshd_config.d/00-proofofwork-key-only.conf`. It requires
public-key authentication, explicitly disables password and keyboard-interactive
authentication, and preserves PAM account/session checks and root key access.
Include order and every active Match rule are part of the policy: validate
`sshd -t` and connection-specific `sshd -T -C` for eligible users and IPv4/IPv6
before reloading. A successful default configuration check alone is insufficient.
Keep an established control session and an independently tested timed rollback
available until two fresh public-key sessions and required external services
pass. Preserve exact predecessor/candidate bytes and completion receipts. Do
not replace host keys, authorized keys, accounts, listen addresses or ports.

The UI firewall retains the earlier `OpenSSH` profile rule for TCP 22 in each
address family. Only its proven-equivalent later explicit `22/tcp` rules may be
removed; compare packet predicates, actions, ordering and both installed rule
sets, not display labels alone. Web and peer-restricted WireGuard rules remain
unchanged. SSH TCP, agent, stream-local and X11 forwarding are reviewed but
preserved for operator workflows; absence of an observed forwarded session is
not proof that forwarding is unnecessary. The node's existing key-only policy
and firewall are independently checked, not overwritten with the UI policy.

Install the Caddy unit hardening drop-in,
validate the tracked Caddyfile, then verify HSTS, CSP, COOP, immutable hashed
asset caching, document revalidation, and gzip/zstd responses on every public
surface. Verify the effective Caddy unit retains only `CAP_NET_BIND_SERVICE` in
both its capability bounding and ambient sets. Install
`proofofwork-caddy-log-tmpfiles.conf` and
`proofofwork-ui-runtime-tmpfiles.conf`, run `systemd-tmpfiles --create`, and
restart Caddy after installing the tracked file-writer configuration. Every
configured HTTP and HTTPS endpoint, including the raw-IP rejection endpoint,
emits bounded JSON request metadata to owner-only
`/var/log/caddy/access.json`; query strings, request/response headers, and
remote ports and both client-address fields are deleted. Rotation is capped at
25 MiB per file, eight retained rolls, and seven days. Verify one request with
a synthetic query proves that the query, headers, and client address do not
reach the log before treating access logging as healthy.

Browser HTML initially renders as static content inside an opaque iframe
with scripts and forms disabled; confirmed content never receives a wallet
provider or signing lane. Before static `srcdoc` serialization, Browser parses
HTML in an inert template, removes meta/base/executable/embed elements, strips
navigation and form URLs, replaces forms with inert containers, and permits only
in-memory `data:`/`blob:` media. The child deny-all CSP and shared parent frame
policy provide independent network and navigation defenses. Explicit Run app
uses the separate first-party runner with only `allow-scripts`: inline app code
can maintain in-memory state but external scripts/resources, connections, nested
frames, workers, forms, persistent storage and wallet/provider bridges remain
blocked. The runner's HTTP sandbox and parent serving policy must both verify;
script execution permission does not grant external document navigation. Browser's
standalone parent retains `frame-src 'self'`. Landing permits its public overview
video, while Boost, Publish and ordinary Computer pages have the narrowly scoped
YouTube card allowance described in Social YouTube playback headers. The runner
itself continues to deny framed URLs and all external requests. It hosts the app
in a nested `srcdoc` frame so a wallet extension that injects into every HTTP(S)
frame does not reach app code; see [PAGES.md](PAGES.md#preview-and-app-execution).

The worker requires the real production cluster unit
`postgresql@16-main.service`, is installed under both `multi-user.target` and
`postgresql@16-main.service`, and is `PartOf` PostgreSQL plus the API service so
planned package or database restarts do not strand the hot index loop. Its
systemd restart policy is `Restart=always`; a clean unexpected loop exit should
therefore restart, while an explicit operator stop remains an intentional
maintenance action. The worker checks `pg_isready` before startup, records
`starting`, `running`, `idle`, and `failed` state in `worker:lastRun`, and keeps
the last successful cycle visible across an in-progress or failed cycle. The
confirmed scanner runs before pending-status cleanup; if confirmed catch-up
fails, that cycle does not refresh the best-effort pending overlay. In Q16
cycles, cleanup also completes before the pending-only child publishes its
witness, so the worker cannot invalidate its own readiness proof afterward. A
structured
`block-scan-verification` failure is containable only when it carries the
trusted `CanonicalTransactionContentInvariantError` class and
`POW_CANONICAL_TX_CONTENT_INVARIANT` code and the worker can prove an
authoritative hashed block-scan checkpoint before the failing height. RPC,
verifier HTTP, database, abort, and timeout errors are never reclassified as
deterministic transaction content.
Repeated identical failures without checkpoint progress are persisted inside
the single network-bound `worker:lastRun.noProgress` record. Retries back off
from `POW_INDEX_WORKER_ERROR_INTERVAL_MS` to
`POW_INDEX_WORKER_MAX_ERROR_INTERVAL_MS`, and an alert-ready diagnostic is
emitted at `POW_INDEX_WORKER_NO_PROGRESS_ALERT_INTERVAL_MS`. `/health` remains
not-ready and exposes the checkpoint, failing height, txid, repeat count, and
next retry while `/health/live` can continue to report separately verified
node/read-model availability. Any real checkpoint advance resets the circuit.
Generic, unstructured failures are not contained: three consecutive failed
cycles still make the process exit so systemd exposes and recovers the fault.
SIGTERM/SIGINT stops the active child and cancels retries before shutdown. The
block/mempool child has a
900-second wall-clock watchdog, followed by `SIGTERM` and a five-second
`SIGKILL` grace period, so a wedged child cannot freeze the confirmed loop.
A run that the watchdog ended is repeated with twice its time, at most twice in
one cycle, so a block that needs more than one run's time is still stored.
Each hot-loop child has a hard 200-block cap and a block-boundary target of 250
discovered protocol transaction ids. The scanner preflights the next block and
defers it when adding that whole block would cross the target. Because the
checkpoint is atomic per Bitcoin block, the first block in a cycle is always
processed whole even if that single block contains more than 250 protocol
transactions; the target is not an unsafe within-block cutoff. The watchdog
still rolls back a wedged atomic block, while a guaranteed resumable path for an
adversarially dense single block would require future intra-block staging or a
batched block verifier. These bounds keep measured historical catch-up batches
inside the watchdog while the next cycle resumes from the last committed hash;
the supervised one-time rebuild may use separately measured recovery bounds.
Pending-status cleanup is secondary work: production limits it to five
concurrent five-second requests inside a 15-second scheduling budget and
defers untouched rows to the next cycle. The slower parity child has its own
120-second watchdog. A normal warm canonical-summary refresh remains fast, but
the first refresh after an explicit derived-snapshot invalidation is allowed a
finite 10-minute request budget inside a 15-minute worker-child watchdog. This
cold-rebuild allowance changes only the watchdog; the refresh still must publish
one exact green hash-bound snapshot or fail closed. These production bounds are
tracked as `POW_INDEX_CANONICAL_SUMMARY_REFRESH_TIMEOUT_MS`,
`POW_INDEX_WORKER_BACKFILL_TIMEOUT_MS`, `POW_INDEX_BITCOIN_RPC_TIMEOUT_MS`,
`POW_INDEX_BITCOIN_RPC_RETRIES`, `POW_INDEX_PREVOUT_HYDRATION_CONCURRENCY`,
`POW_INDEX_PENDING_STATUS_CONCURRENCY`,
`POW_INDEX_STATUS_FETCH_TIMEOUT_MS`, `POW_INDEX_PENDING_STATUS_BUDGET_MS`, and
`POW_INDEX_WORKER_PARITY_TIMEOUT_MS` in the worker unit. The worker and API
service limits also set `LimitCORE=0`.

Install the cache prune unit and timer under `/etc/systemd/system/`. It deletes
only orphan cache files named `*.tmp` older than 15 minutes. Failure to inspect
the primary `/data/proofofwork-api-cache` path is fatal and visible in the unit;
the legacy `/opt/proofofwork-api/.pow-api-cache` cleanup is optional. Install
`rsyslog-logrotate.conf` as `/etc/logrotate.d/rsyslog` (replace the existing
rsyslog rule instead of creating a duplicate path rule), and install the timer
override under `/etc/systemd/system/logrotate.timer.d/override.conf` for hourly
rotation. Install `journald-storage.conf` under
`/etc/systemd/journald.conf.d/90-proofofwork-storage.conf` to bound persistent
and runtime journal use while reserving root-disk runway.
Install `ufw-logrotate.conf` as `/etc/logrotate.d/ufw` and
`proofofwork-ufw-log-tmpfiles.conf` under `/etc/tmpfiles.d/` on both VPSs.
Run `systemd-tmpfiles --create` before restarting rsyslog. The dedicated UFW
target must exist as `syslog:adm 0640`; otherwise rsyslog cannot recreate it
after dropping privileges and will amplify one missing file into a repeated
suspend/resume loop. Install `proofofwork-deploy-tmpfiles.conf` to keep deploy
scratch under its own three-day `/var/tmp/proofofwork-deploy` namespace rather
than deleting arbitrary `/tmp` content.

Install `proofofwork-node-storage-health.sh` as executable
`/usr/local/sbin/proofofwork-node-storage-health`, then install and enable its
service and timer on the node host. Every five minutes it checks both `/` and
the mandatory separate `/data` mount. Block and inode use warn at 75% and fail
critically at 85%; the node additionally warns below 20 GiB free on `/` or
200 GiB free on `/data`, and fails critically below 10 GiB free on `/` or
100 GiB free on `/data`. The service emits one bounded structured line per
mount and exits nonzero for warning or critical state, leaving the failed unit
and journal evidence visible to host monitoring. A missing or unexpectedly
nested `/data` mount is critical. The check is read-only and never prunes data.

The supplementary `proofofwork-storage-trend@ui.timer` or
`proofofwork-storage-trend@node.timer` runs hourly on the corresponding host.
Install `deploy/proofofwork-storage-trend.py` as
`/usr/local/sbin/proofofwork-storage-trend` with its template service/timer.
It reads existing storage-health journal observations and forecasts time to the
same 10 GiB root / 100 GiB data reserve using the larger net consumption rate
over one or seven days. It warns within seven days and is critical within one;
missing historical coverage is explicitly unknown and exits nonzero. These are
historical estimates, not guarantees against sudden growth. The monitor also
emits `storage-observation-health` and warns if the latest valid five-minute
producer sample is missing or older than fifteen minutes. It independently
checks current available bytes against the default UI 12/10 GiB warning/critical
thresholds, or node 20/10 GiB root and 200/100 GiB data thresholds. A flat
historical forecast cannot make stale monitoring or low current headroom pass.
This does not certify timer state or external alert delivery. Bounded allocation
measurements separately identify backup, database tablespace, cache, deployment
and log usage; shared blocks mean these figures must not be summed. Known
allocation classes carry explicit review thresholds and emit
`cleanupApproved: false`; a `reviewRequired` allocation is a capacity triage
signal, not cleanup authorization. No measured path is thereby approved for
cleanup. The service has a read-only filesystem, resource limits and no pruning
operation. Alerts are local journal/failed-unit signals; external notification
delivery is not implied by installation.

`proofofwork-api-observation-health.timer` supplements readiness with a bounded
ten-minute journal summary every five minutes. Its Python controller is installed
as `/usr/local/sbin/proofofwork-api-observation-health`. It warns on at least 5%
server errors across 20 completed responses, 10-second p95 across five completed
responses, or an 8 MiB response; 15% errors or 30-second p95 is critical. Missing
byte measurements and missing/truncated observation coverage remain explicit. A
response closed before `finish` is measured separately as an interrupted read;
three or more interrupted reads with a 10-second p95 trigger a performance warning.
Partial body size remains unknown, and an interrupted response is not mislabeled
as a server error. These measurements do not cover browser rendering or complete-
book hydration. No extra application requests are generated. Response helpers
retain exact UTF-8 `Content-Length` for completed responses. Alerts remain local
service/journal state.

Complete token-listing Core reconciliation transports `gettxout` requests in
batches of at most 32, with mempool spends included, unique response identities,
a 1 MiB response bound and no acceptance of incomplete/error envelopes. This is
a transport optimization: every output still passes the existing exact value,
script, confirmation and before/after canonical-tip checks. A batch is not an
atomic mempool snapshot. Failed evidence never becomes an empty or spent result.

Current production recovery authority (approved 2026-10-12; runbook corrected
2026-10-15): the verified current logical recovery pin is
`/data/proofofwork-postgres-backups/logical/proof_indexer-20261012T184759Z.dumpset`.
The approved replacement receipt is
`audits/2026-10-12-node-backup-replacement/result.json` in operator custody,
SHA-256 `8d736149dbe67616ebbb9c95f9747f5d3fd8fe943c80ec40dab042799d353a44`.
It records 27,664,963,356 logical bytes and dump SHA-256
`65ae548d3f708e9328ca29f29c60e5e5d04b4041047044ad46c0cda3133113ca`.
The restored capture matched all 30 tables and the sequence, roles/ownership/ACLs,
credit accounting, native transition/archive reconstruction, amcheck and offline
private-page checks at height 971126, hash
`0000000000000000000064400b574bdff620e4728df35e805650d0d360ba6044`.
This is the recorded October restore result, not a new restore certificate or a
claim of current-tip coverage. Catch-up replay and physical WAL/PITR were not
certified by that operation. The logical-backup timer was active at completion;
inspect the current installed pins and timer state before any recovery work.
The September 29 and October 3 historical snapshot pins, release recovery,
holds and retained evidence remain separate dependencies. A current recovery
pin does not authorize deleting those historical snapshots or changing timers.

The September 25 instruction below is preserved as superseded historical
policy. Do not use its old path or disabled logical-timer statement as current
recovery authority. The generic physical/WAL setup after it is reference
procedure, not authorization to enable services on this production node.

> Production retention override (2026-09-25): At explicit operator direction,
> keep only `/data/proofofwork-postgres-backups/logical/proof_indexer-20260924T031852Z.dumpset`
> as the PostgreSQL database restore set. If it is unusable, rebuild the derived
> index from the synchronized, unpruned full node. The
> `pg_basebackup@16-main.timer`, `pg_compresswal@16-main.timer`,
> `pg_receivewal@16-main.service`, and
> `proofofwork-postgres-logical-backup.timer` are disabled under this scoped
> policy; do not create another database restore set or re-enable these units
> without a later operator decision. Application release rollback directories
> are retained separately. The standard setup below is superseded by this
> production-specific retention override for this node.

PostgreSQL recovery uses two independent layers. Bind
`/data/proofofwork-postgres-backups/physical` onto
`/var/backups/postgresql` with the tracked mount unit, then enable Ubuntu's
`pg_receivewal@16-main`, weekly `pg_basebackup@16-main.timer`, and daily
`pg_compresswal@16-main.timer`. Install `postgresql-backup.conf` as a cluster
configuration fragment and reload PostgreSQL so a failed physical-WAL receiver
can retain at most 16 GB in PostgreSQL's live `pg_wal` on the root filesystem.
Apply `deploy/proof-indexer-db-role-limits.sql` as PostgreSQL superuser and
restart the API and worker pools. It caps each `proof_indexer` backend at 1 GB
of temporary files and logs any temporary file of at least 256 MB, preventing a
single accidental sort from exhausting root while keeping large-spill evidence.
Install `postgresql-observability.conf` as
`/etc/postgresql/16/main/conf.d/90-proofofwork-observability.conf` only after
verifying that the PostgreSQL 16 `pg_stat_statements` library is installed.
Capture the effective `shared_preload_libraries` baseline first and merge
`pg_stat_statements` with every required library in a separate cluster-local
setting; the tracked fragment intentionally does not replace that list.
Validate the complete effective configuration before restart, restart
PostgreSQL in an approved maintenance window, then apply
`proof-indexer-db-observability.sql` to the `proof_indexer` database. The SQL
creates the extension and revokes public access to every extension-member view
and function, so retained normalized-query evidence remains operator-only. The
fragment enables normalized query ids, I/O and WAL timing, five-second
slow-query logging without bind values, lock waits, and slow autovacuum
evidence. This is a PostgreSQL restart, not a reload-only change.

Install `proofofwork-postgres-query-health.sh` as executable
`/usr/local/sbin/proofofwork-postgres-query-health`, then install and enable its
service and timer. Its five-minute `pg_stat_activity` sample is aggregate-only:
it logs cluster-wide client connections plus database-scoped application
sessions, oldest active age, identical-query fanout, lock waiters and oldest
lock-wait age, and idle or aborted-in-transaction sessions plus the oldest
transaction age without logging query text or parameters. Sessions whose
application name starts with `pg_dump` are reported separately with active count
and age, and excluded from application query-age and fanout thresholds. They
remain included in cluster connection, lock-wait, and idle-transaction checks;
the backup timer and restore validation remain independent. Fanout of 4, an active query aged
20 seconds, 70 cluster client connections, a lock wait aged 5 seconds, or an
idle transaction aged 5 seconds is warning state. Fanout of 8, an active query
aged 60 seconds, 90 cluster client connections, a lock wait aged 20 seconds, or
an idle transaction aged 20 seconds is critical. Shorter read-only transaction
gaps are still counted and reported but do not fail the unit. The service has a
`Requisite` dependency on the PostgreSQL cluster, so a health sample can never
start a deliberately stopped database during maintenance. These thresholds
expose request stampedes and pool exhaustion while the retained
`pg_stat_statements` data supports later normalized-query diagnosis.
Full token-state and mint-stat reads select canonical mint winners and restore
their deterministic display order in the API process, instead of sorting the
wide event payload twice in PostgreSQL. Paginated mint history keeps its
database ordering and pagination contract.

The public WORK-floor route coalesces only simultaneous responses with identical
network and freshness mode. The shared operation includes floor loading,
canonical provenance checks and marketplace metadata checks. Its promise is
evicted on success or failure; there is no settled-result TTL, failed-result
cache or bypass of canonical evidence. Fresh and current reads remain separate.

The large-state `proof_indexer.ledger_snapshots` and
`proof_indexer.work_amo_block_transitions` relations live in the dedicated
PostgreSQL tablespace `proof_indexer_large_state_v1` at
`/data/proofofwork-postgres-tablespaces/proof_indexer_large_state_v1`. This is
capacity isolation from the root logical volume, not hardware-failure
isolation: `/` and `/data` remain on the same RAID mirror. The tablespace path
is `postgres:postgres 0700` below a `root:postgres 0750` parent. Its owner is
`postgres`; neither `PUBLIC` nor the application role receives `CREATE`.

Install `deploy/postgresql-proof-index-tablespace.conf` as
`/etc/systemd/system/postgresql@16-main.service.d/90-proof-index-tablespace.conf`.
The cluster binds to `data.mount`, loudly refuses a cold start unless `/data`
is the live mount, and is stopped if systemd observes that mount disappearing.
After installing the drop-in, run `systemd-analyze verify`, restart the cluster
with API and worker services stopped, and prove the dependency from the loaded
unit before restoring application service.

The one-time placement move is an approved-maintenance operation. Take and
verify fresh physical and logical backups, stop every API/worker writer and
backup timer except the continuous WAL receiver, reject any remaining
application session, then use one PostgreSQL transaction with `ACCESS
EXCLUSIVE` locks. Move only the two named parent tables and their exact
attached user indexes. PostgreSQL moves each parent's TOAST relation and TOAST
index with the parent; normal user indexes require explicit
`ALTER INDEX ... SET TABLESPACE`. Compare deterministic ordered pre/post row
counts and SHA-256 row fingerprints before commit. Any mismatch rolls the
entire move back. Never use `ALTER ... ALL IN TABLESPACE`, filesystem moves,
manual `pg_tblspc` links, or payload deletion/compaction for this operation.

The five-minute PostgreSQL query-health check also verifies this permanent
placement using catalogs only. Before the expanded AMO replay its named closure covers eight parents,
eight TOAST relations and 31 indexes (47 objects), including the retained native rollback, native transition
archive/chunks/hot slots, WORK batch supersession evidence and bounded WORK
transfer projection pages. The supersession table retains its storage-owner
role and two indexes in `pg_default`; projection pages retain `postgres`
ownership and their primary index in the large-state tablespace. After the
expanded AMO receipt table and its three native functions are installed, the
monitor requires nine parents, nine TOAST relations and 33 indexes (51
objects). It checks the new table's primary key and immutable trigger.
Install this compatible monitor before publication and verify it on each
layout. All other
accepted Audit31 ownership and per-index placement rules remain unchanged. Every
closure member must use its exact declared tablespace, every index must be valid and
ready, no unrelated object may use it, no monitored parent may own a sequence, and
the tablespace name, path, owner, and application-role privileges must remain
exact. This check never detoasts or hashes historical JSON payloads. The node
storage timer independently checks that `/data` remains a separate mount with
adequate block, inode, and free-space runway.

Additive production indexes on either large-state parent are operator-owned
placement changes because the application role intentionally cannot create in
the dedicated tablespace. Create the compact Q16 readiness access path without
blocking writers, outside a transaction, only after proving that no same-name
valid or invalid relation exists:

```sql
SET lock_timeout = '90s';
SET statement_timeout = '15min';
CREATE INDEX CONCURRENTLY ledger_snapshots_work_q16_summary_latest_idx
  ON proof_indexer.ledger_snapshots (
    network,
    indexed_through_block DESC NULLS LAST,
    generated_at DESC
  )
  TABLESPACE proof_indexer_large_state_v1
  WHERE payload ? 'workSufficientState'
    AND NOT (payload ? 'tokenStatePayloads');
```

After creation, require `indisvalid` and `indisready`, exact predicate and key
definition, exact tablespace placement, an order-satisfied index-scan plan,
and the updated 18-member query-health closure before treating the migration
as installed. A same-name invalid remnant is incident evidence and must be
investigated and handled explicitly; `IF NOT EXISTS` must not hide it.

The live PostgreSQL WAL cap does not cap the received WAL archive on `/data`;
successful base backups, `pg_archivecleanup`, backup-age checks, and `/data`
free-space checks remain mandatory. Install `pg-basebackup-timer-override.conf` as
`/etc/systemd/system/pg_basebackup@16-main.timer.d/override.conf` so a missed
weekly run is started after the host returns. The tracked daily logical service publishes one atomic `dumpset`
directory containing the custom-format `proof_indexer` dump, a
`pg_dumpall --globals-only` role archive, and verified SHA-256 manifest. It
serializes timer and manual invocations through an owner-controlled lock in the
canonical logical-backup root. The capacity guard reserves 100 GiB by default,
plus the current database size with 10% and 1 GiB overhead, before starting a dump.
A five-second guard terminates the new dump if free space crosses the reserve or
the dump exceeds that measured budget. `--check-capacity` verifies the preflight
without creating a backup. Failed partial sets are preserved and named in logs.

The run has two time limits, and both must be raised together: the script stops
itself after 170 minutes (`maximum_runtime_seconds`), and the unit after 180
minutes (`TimeoutStartSec`), which leaves ten minutes for the retention checks
that follow the dump. Both were 90 minutes until 2026-12-28; see the install
record below. The database reached 79 GB and the run grew from 82 minutes on
2026-12-22 to 89 on 2026-12-27; on 2026-12-28 UTC systemd
stopped it at 90 minutes, after the dump and its checksums were written but
before the set was published. The 2026-12-27 set was kept. At the recent growth
of about 1.4 minutes a night the new limit lasts some weeks, not indefinitely.
Most of the time was one process compressing with gzip; the next paragraphs
change that.

Backup compression, installed 2026-12-29: the dump changed
from `gzip:6` to `zstd:3`. The format stays PostgreSQL custom, and the node's
`pg_dump` and `pg_restore` 16.16 both support zstd. On 300 MB samples read from
the 2026-12-27 backup, on 2026-12-28:

| Sample | gzip 6 | zstd 3 |
|---|---|---|
| `work_amo_block_transitions_audit31_native_rollback_v2` | 4.4 s CPU, 96 MB | 1.5 s CPU, 87 MB |
| `work_transition_chunks_v1` | 15.5 s CPU, 50 MB | 0.6 s CPU, 24 MB |

Two live tables, 4.3 GB as text, gave the same SHA-256 after a dump and
`pg_restore` through either method, without writing to disk. In a throwaway
PostgreSQL 16 database a made-up table of 120,000 rows, its index and a sequence
restored completely from both, and `pg_restore` refused a zstd dump cut in half.
The restore test below covered a complete copy. The time limits stay as they are.

The restore test before the install used a zstd copy written from the restored
database, not a nightly set. A test of the first nightly zstd set is recorded
below. That backup replaced the previous gzip set in the ordinary
rotation, and the pinned 2026-11-12 gzip set stayed. Any `pg_restore` used
elsewhere must be version 16 or later and built with zstd. Only the script and
`pinned_backup_monitor.py` change, and they are installed together. To undo,
restore both; sets already written with zstd stay readable.

Restore test, 2026-12-29 UTC, with the owner's approval and before the install. A
private, time-limited unit with no network and no access to the live database
restored `proof_indexer-20261229T031849Z.dumpset` (gzip, 43,346,534,911 bytes of dump
files) into a temporary cluster, wrote a zstd level 3 dump from it, compared the two
files, restored the zstd dump and compared the result. The database restored from zstd
matched the zstd dump exactly: all 36 tables, 3,017,666 rows, and every schema line.
The zstd dump matched the gzip backup in every table. Its schema text differed in one
line: `pg_dump` wrote `work_batch_transition_supersessions_v1_check` with one more pair
of brackets in the original backup than after a restore. The condition is the same, and a
local test showed the same change with gzip and zstd alike.

| Step | Time |
|---|---|
| Check the backup's checksums | 34 seconds |
| Restore from gzip | 29.4 minutes |
| Write the zstd dump | 17.1 minutes, 36,862,178,356 bytes |
| Compare the two files | 9.4 minutes |
| Restore from zstd | 28.0 minutes |
| Compare the restored database | 13.0 minutes |

This was the second attempt. The first, from 04:54:09 to 05:49:59 UTC the same day,
stopped at the file comparison because of that one schema line and did not save it. The
corrected test saves differing lines and accepts only that exact pair.

The unit was limited to four CPUs at low priority and used four restore jobs, so
these are not nightly backup times. Both attempts removed their temporary cluster and
dump; free space on `/data` was lowest at 229.3 GB. The results are in
`/data/proofofwork-zstd-restore-test-20261229T045409Z/result.json` (failed) and
`/data/proofofwork-zstd-restore-test-20261229T063354Z/result.json` (passed). The test
did not cover role passwords, role memberships, `pg_amcheck` or point-in-time recovery.

Install record, 2026-12-29 UTC. With the owner's approval, pull request 177 reached
the node at 13:27:55 UTC from commit `bc09ec9b`, in one step that held the
operations lock and the backup lock and then ran `systemctl daemon-reload`. The
API, indexer and database were not restarted.

- `/usr/local/sbin/proofofwork-postgres-logical-backup`:
  `fc819d8f7a178d69740ebc598f2a253855276c0465d0229ca55f3ea591f648a3` became
  `db5180232e19b58c066d80ae47439965c8e33b0c38bf49f232eee26c1d576aca`.
- `/usr/local/sbin/proofofwork-retention-protection`:
  `754357b5db83308d37691d795c9f4bd3d5f458b70f488c0a9a7a979fbd457914` became
  `1ef2d52d736cec3d0628eaa14a7113c67c9403fb7dea4638a4e5a220f391c511`.

The receipt and both previous files are in
`/var/lib/proofofwork-monitoring-reconciliation/20261228-backup-compression`.
After it, the retention monitor reported no issues, the 180-minute service limit was unchanged,
the API kept its process and the next backup stayed scheduled for 03:18:48 UTC.

The first nightly zstd backup ran on 2026-12-30 from 03:18:49 to 03:37:24 UTC,
18.6 minutes, against 91.6 for the last gzip one. It published
`proof_indexer-20261230T031849Z.dumpset`, 37,330,407,885 bytes against
43,346,536,397, with its checksums and restore catalog verified. The ordinary
rotation then retired `proof_indexer-20261229T031849Z.dumpset`; the pinned
2026-11-12 set stayed.

A restore test of this nightly set, with the owner's approval, ran from 03:41 to
04:22 UTC the same day under the same limits and passed. All 36 tables and
3,183,045 rows in the restored database matched the backup. The schema text
differed only in the one constraint line described above, where a restore writes
one pair of brackets fewer. Checksums took 33 seconds, the restore 27.7 minutes and the
comparison 13.0 minutes. The test removed its temporary cluster, and free space on
`/data` was lowest at 267.3 GB. The result is in
`/data/proofofwork-zstd-restore-test-20261230T034107Z/result.json`. It has the
same limits as the earlier test: no role passwords, role memberships,
`pg_amcheck` or point-in-time recovery.

The retention monitor checks the script's exact SHA-256, so install the script,
the unit and `pinned_backup_monitor.py` together while no backup is running,
then run `systemctl daemon-reload`. A preserved partial set also keeps that
monitor failing until the owner decides what to do with it. A longer run can
delay a node install that needs the backup lock to be free.

Install record, 2026-12-28 UTC. With the owner's approval, pull request 176 reached
the node at 12:05:50 UTC from commit `f7f47a6e8fce7274f8c3bd5a149e14d7d6a1a5ed`, in one
step that held the operations lock and the backup lock and then ran
`systemctl daemon-reload`. The API, indexer and database were not restarted.

- `/usr/local/sbin/proofofwork-postgres-logical-backup`:
  `4e5252ed8fcc8ce4ec863d6e027d429f146348f30be23d4eb5fe77cfd013a754` became
  `fc819d8f7a178d69740ebc598f2a253855276c0465d0229ca55f3ea591f648a3`.
- `/etc/systemd/system/proofofwork-postgres-logical-backup.service`:
  `ba7af818256aac91e74213b320fc2c994059bf01cb176f6483ffb02ace25ba4d` became
  `ef97fa00a56d89b8eb5440bd937c73d1c9a6983cf410abc7467d7208189f4461`.
- `/usr/local/sbin/proofofwork-retention-protection`:
  `d33967b729556ce833ad47831ad28e474941ccb2d50d2ad1eb363113c125bf7a` became
  `754357b5db83308d37691d795c9f4bd3d5f458b70f488c0a9a7a979fbd457914`.

The receipt and the three previous files are in
`/var/lib/proofofwork-monitoring-reconciliation/20261228-backup-time-limit`. Before the
install, the step and its undo were rehearsed on local copies with the installed
bytes, with eight failure cases; each left the files as they were or restored
them. After it, systemd reported a three-hour limit and an active timer, and the
new script's `--check-capacity` passed with 306.6 GB available.

The first backup under the new limit ran from 03:18:49 to 04:50:26 UTC on
2026-12-29, 91.6 minutes, so the old 90-minute limit would have stopped it too.
It published `proof_indexer-20261229T031849Z.dumpset`, 43,346,536,397 bytes, with
its checksums and restore catalog verified, and retired the 2026-12-27 set. This
was not a restore test.

The failed 2026-12-28 run had left
`.proof_indexer-20261228T031853Z.dumpset.tmp`, 42.9 GB, and the retention monitor
reported "Incomplete backup requires review" while it was there. With the owner's
approval, that one directory was permanently deleted after the new set was
published. The monitor then reported no issues and `/data` had 347.6 GB free.

To undo, restore the three saved files together while no backup is running, then
run `systemctl daemon-reload`.

The controller retains the newly completed set as the one logical recovery
copy. It retires an older set only when its canonical directory, owner and mode,
exact three-file inventory, checksums, non-empty globals archive, and readable
restore catalog all verify, and no process has any set file open. The open-reader
probe passes validated absolute member paths directly to `fuser --silent`; do not
insert an end-of-options `--`, which production PSmisc treats as an empty file list
and rejects. It rechecks the directory identity immediately before removal.
Unverifiable or open sets and
incomplete temporary sets remain untouched and are logged for review; age alone
never authorizes deletion. The lock-protected `--retain-existing <verified-basename>`
mode applies the same checks and pruning while keeping one explicitly named
already-created set, without running `pg_dump`. Use this only after a fresh restore
and checksum verification; it allows a proven set to be kept while older verified
duplicates are retired. This keeps a failed retention check conservative without
allowing verified daily dumps to accumulate indefinitely.
Backups remain under `/data/proofofwork-postgres-backups/logical`; globals may
contain password hashes and must remain `postgres`-only and encrypted before
any off-host copy. Take the first physical and logical backups, restore the
latest logical dump into a disposable scratch database, validate representative
counts, and stop the isolated cluster before treating either timer as
operational. Preserve its evidence until a separately reviewed cleanup. Restore globals before the database on a clean cluster. Enabling
PostgreSQL data checksums remains a separate maintenance operation because it
requires a clean database shutdown.

Audit 26 uses deploy/audit26/restore-logical.sh for the exact verified
2026-09-26 logical dumpset. The helper pins the dump size (18,294,636,601
bytes), both files in SHA256SUMS, a private Unix socket with no TCP listener,
no production tablespaces, no role/grant restore, and an 80 GiB scratch ceiling.
It requires at least 100 GiB free on /data plus that ceiling and 10 GiB free on
root. Run it only in a newly documented job directory; it retains the complete
restore receipt by default. Any later removal must identify the exact isolated
cluster path and preserve the compact validation evidence first. Local physical and logical copies protect
against database/root-volume failures, but an encrypted off-host copy is still
required for independent disaster recovery.

Database credentials live in
`/etc/proofofwork-api/proof-indexer-db.env`, never inside the live Git checkout.

### Historical WORK marketplace V4 Phase-1 gate

The V4 rollout starts fail-closed. Production keeps
`WORK_MARKETPLACE_WRITES_ENABLED=0` and leaves the V4 declaration txid, height,
and block-hash pins unset until the declaration has been signed locally,
confirmed, and verified against Bitcoin Core. The declaration verifier requires
the exact memo, the exact first-input authority
`1F1p9UEHuH5KTFR7Zsx93Khdrqhj6t5nFv`, and at least 546 proofs paid to
`1638Vn6KtmK8p5r4oGvAXq9nmZb1emU1DV` before the protocol output. Activation is
the following block. Enabling writes later requires all three exact declaration
pins plus an explicit `WORK_MARKETPLACE_WRITES_ENABLED=1`; the API exposes
declaration, activation, and write status to the UI and never infers write
authority from a pending transaction.

Both first-party broadcast paths reject governed WORK `list5`, `seal5`, and
`buy5` transactions while the gate is closed. Once opened, they require one
canonical WORK protocol action, the correct token id, ticker, registry payment
and output order, the expected actor/listing/sale-ticket shape, a V4
authorization, a canonical signed quote within the 480-block window, and a
seller price that still meets the exact current-tip H-1 floor. `delist5`,
`send2`, and non-WORK marketplace actions are outside this V4 write pause.

Canonical replay discovers the exact confirmed declaration from registry
history and applies its `D + 1` cutover only when replay coverage reaches the
activation height, including blocks with no later registry transaction. V3
listings then project as non-reserving read-only relics; their tickets remain
recoverable, but seal and buy require a new V4 listing. Oracle evidence is
keyed by `txid:protocolVout`, because one transaction can carry multiple
protocol outputs. Read-model retention keeps at least the newest 512 distinct
canonical-summary heights and preserves every hash-bound quote and
confirmation-floor snapshot referenced by confirmed V3/V4 valid or invalid
market events. A snapshot cache or compacted listing row cannot replace that
evidence.

### Current WORK AMO V5 gate and canonical replay

WORK AMO Unit Protocol V2 is pinned to declaration txid
`54d7a367a3998ce1327ee89d983a25c80ce34b96d9811807df215a8694aead36`,
height `959620`, block transaction index `141`, and canonical block hash
`0000000000000000000094195957f498f894c92f5d5f75ff5b9c9afc749a6811`.
Its exact memo is output 3, the 546-proof WORK registry payment is output 4,
and the `pwt1` output is output 5. Input zero must spend exact authority
scriptPubKey
`76a91499b91dd27a616a71c0a1e9db6a86ceb8cff284c588ac`. Activation is
height `959621`.

Production pins those facts independently through:

```text
WORK_AMO_V5_DECLARATION_TXID
WORK_AMO_V5_DECLARATION_HEIGHT
WORK_AMO_V5_DECLARATION_BLOCK_HASH
WORK_AMO_V5_DECLARATION_BLOCK_INDEX
WORK_AMO_V5_DECLARATION_MEMO_SHA256
WORK_AMO_V5_WRITES_ENABLED
```

The V5 gate does not inherit `WORK_MARKETPLACE_WRITES_ENABLED`. It remains
closed unless the declaration evidence, current canonical block hash, explicit
positions, bounded replay readiness, current valid USD quote head, and the
V5-specific write switch all agree. A missing quote or partial block is normal
fail-closed state, never permission to substitute a web price.

The proof-index schema persists transaction `block_index`, event
`op_return_vout`, and event `record_ordinal`, and indexes confirmed actions by:

```text
(network, block_height, block_index, op_return_vout, record_ordinal)
```

Every V5 `record_ordinal` is explicit, including zero. Missing ordinals fail
closed in quote, listing, replay-key, ordering, and verifier-projection paths;
they are never defaulted during V5 validation.
Confirmed AMO state must not fall back to txid, timestamp, insertion order, or
event id. The indexer may fetch and decode transactions concurrently, but it
applies one fully verified block sequentially. For each ordered event it
computes and validates from state before the event, freezes the result, then
applies the event's bond. Invalid events mutate nothing. The transaction miner
fee is applied once after the final protocol record. A block projection is not
published until its hash, every relevant position, every transition, and its
resulting checkpoint have been verified.

The raw block evaluator enumerates every Core `pwm1`, `pwa1`, `pwid1`,
`pwdns1`, and `pwt1` candidate before consulting any database projection. It owns one
claimed-vout set per transaction. A required reuse invalidates the later
record; PWM claim-all also fails when there is no candidate output or any
candidate was already claimed. PWA and WORK registry payments select the first
qualifying single output in vout order and never aggregate. PWID and non-WORK
PWDNS/PWT registry-payment requirements use the shared deterministic
allocator: claim-all and constrained roles first, then larger requirements,
with the smallest sufficient single output or a largest-first deterministic
prefix. The allocator never funds or aggregates PWA, WORK-registry, or seller
settlement requirements. Seller settlement is the signed single-output
exception: one seller output must cover price plus the sale-ticket anchor,
while selected economic attribution and marketplace volume pin seller price
only. A transaction with
no valid canonical record has a zero transition and does not contribute its
miner fee.

Raw replay requires the exact 80-byte Core header and the complete
`getblock(hash, 2)` transaction array in its original order. Every transaction
retains exact serialized hex; parsing that hex must reproduce its txid, wtxid,
input outpoints or coinbase script, output scripts, and output values. The
array must begin with its sole coinbase. Governed candidate slots are merged
with independently hydrated prevout script/value evidence, including malformed
or fatal-UTF-8 candidates that legacy text decoding would miss. Addresses are
derived from scripts; optional RPC address labels and
status/hash/height/index/time metadata are ignored as authority. Canonical
block time comes only from the 80-byte header. The header must reproduce the
requested block hash and previous hash, and its Merkle root must equal the
unique ordered transaction ids.

The descriptor additionally binds `bip141Witness` under
`canonical-work-amo-raw-bip141-witness-v1`. For a witness-bearing block, replay
recomputes the witness Merkle root from exact wtxids with a zero coinbase leaf,
requires the exact 32-byte coinbase witness reserved value, and validates the
highest-index coinbase output matching the BIP141 witness-commitment pattern.
A legacy block containing neither witness data nor a commitment remains
admissible. The resulting
`canonical-work-amo-raw-full-block-descriptor-v1` commitment and full block
transaction count are persisted in each V2 transition and bound into the
opening transition-chain head. There is no post-activation partial-block or
event-feed fallback; missing or divergent witness evidence fails closed.
The exact closed-shape summary is stored at
`work_amo_block_transitions.payload.bip141Witness`, and its witness-transaction
count cannot exceed that row's `blockTransactionCount`. The migration
bootstrap repeats the final pair as `finalBip141Witness` and
`finalBlockTransactionCount`. Reader readiness requires the stored tip,
independent replay, and bootstrap marker to agree, and rejects missing or extra
fields, coerced values, a noncanonical script, a double-SHA256 mismatch, or an
impossible count.

The transition counters have disjoint meanings.
`rawProtocolCandidateCount` is the number of physical decoded Core OP_RETURN
candidates, so each PWM part counts. `protocolRecordCount` is the number of
logical raw records after every PWM part in one transaction is collapsed into
one aggregate record. `eventCount` is the number of persisted replay records:
logical raw records plus deterministic derived children. The event-set and
replay-descriptor commitments include both raw and derived records. Protocol
traces cover logical raw records, fee traces occur once per transaction, and a
derived record is explicitly `rawCandidate:false`, zero-delta, output-claim
free, and fee-free.

The published internal block-transition model is
`canonical-work-amo-full-position-block-sequencer-v2`. Its raw replay uses the
rolling `canonical-work-amo-raw-transition-chain-sha256-v1` model. The initial
chain head binds the block envelope and complete opening commitments; every
logical raw event advances it, the once-per-transaction fee transition
advances it after that transaction's final raw record, and a mandatory
block-close step advances it over the closing economic, generic-credit, PowID,
and WORK commitments. Raw replay descriptors and protocol/fee traces persist
the applicable per-step head, while the block transition persists the final
head and exact model. Full opening and closing state commitments remain
independently recomputed and compared; the rolling chain is additional
ordering evidence, not a substitute. Schema constraints retain pre-release V1
sequencer rows as immutable evidence, but readers, migration readiness, and
publishers accept only V2 with an exact transition-chain model and commitment.

`work_usd_quotes` stores the canonical `pwa1:usd1` sequence, predecessor,
positive `usdPer100mProofsQ8`, authority/payment evidence, and exact position.
Quote cardinality counts only records that fully pass the shared
`pwa1:usd1` parser. One valid quote beside an unrelated `pwa1` record or a
malformed `pwa1:usd1` record remains the one valid quote; each malformed or
unrelated record is still preserved as an invalid zero-contribution event.
Two fully valid quote records in one transaction invalidate the quote. The
quote consumes the first qualifying single distinct registry payment in vout
order, never an aggregate, and that output cannot also fund another protocol
record.
`work_amo_listing_terms` stores the immutable confirmation-derived terms for
each valid V5 listing. A seal or buy reads that projection by listing id and
must reproduce or reference it exactly; current network value and current
quote are not consulted to reprice the listing.

The declaration/activation gate and quote gate are deliberately different.
Declaration pins, canonical replay, and the V5 write switch govern the
protocol. A fresh canonical quote is additionally required to create a new
listing. It is not required to seal or buy a listing that already confirmed
with valid frozen terms.

AMO readiness reads are coalesced only when network, confirmed Core tip height,
and confirmed Core tip hash are identical. The replay reader constrains its
seed and closing rows to canonical-summary snapshots so PostgreSQL can use the
summary partial index without changing any consensus check. At most two
proven-positive replay results are retained by exact network, height, and hash,
so Token, Marketplace, and Wallet summary shapes do not repeat the same
immutable transition audit. A negative replay result is never retained because
the index can become ready at the same tip. A proven-positive V5 status may
also be reused after the ordinary 15-second cache window only while a fresh
Core read reports that same tip height and hash and the caller supplies the
same exact pre-event network-value Q8. Negative status expires normally.
Forced broadcast admission bypasses status reuse, settled replay reuse, and
replay-read singleflight, so every governed write performs a fresh fail-closed
check.

AMO V5 preserves one exact confirmed invalid audit row for pre-unit listing
`4e9cedced2252cd183608dc9176415a913c4f6aa5e8307a732179a2240b6feb1`.
The invalid history is permitted only by singleton confirmed invalid event
evidence: exact height `959241`, block transaction index `2601`, protocol
output `1`, ordinal `0`, canonical block hash
`000000000000000000007933e0dc73604a52057ba18de7b9463b65d9433dd0fe`,
reason `work-market-v2-canonical-oracle-unavailable`, authorization
`pwt-sale-v3`, amount `1600` atoms, price `1500479` proofs, and
`refundEligible:false`. The related pre-unit seal attempt remains invalid audit
history with the same reason.

The original row stays in raw audit storage. Public state always removes its
reservation after the activation boundary and never synthesizes a closed relic,
valid close, seal, buy, refund, or declaration-derived history. Relational
`listings`, `closedListings`, and `market-log` exact queries for either the
listing txid or V5 declaration txid are authoritative terminal empty pages and
cannot fall back to an older embedded snapshot.

`work_amo_block_transitions` stores every immutable activation-through-tip
opening and closing sufficient state, event-set commitment, replay descriptor,
trace, full canonical `closingTokenState` preimage, canonical generic-credit
projection, and canonical PowID projection. The closing WORK, generic-credit,
and PowID preimages must reproduce their respective commitments in the closing
sufficient state. Height 959620 supplies the sole legacy H-1 bootstrap. Every
block from 959621 onward opens from the preceding canonical raw transition,
including all three state commitments and the economic accumulator.
Historical transitions are never tested against unscoped current balance or
listing tables. Only publication of the current tip may require current
relational parity.

During original capture, the H-1 producer reused the eligible exact
height/hash-bound canonical summary to construct one immutable seed-evidence
row. After capture and migration, runtime readiness consumes that evidence row
directly: it recomputes the evidence envelope and preimage commitments, checks
exact ledger metadata and canonical H-1 block binding, and binds the historical
summary id/hash/network-value Q8 to the completed migration seed, bootstrap
commitment, and first activation opening state. It neither requires nor
fabricates the replaceable historical summary row. Duplicate, tampered,
noncanonical, or marker-divergent evidence fails closed.

A supervised PWT range replay may regenerate a green public summary at H959620
whose Q8 value and snapshot id differ from the historical summary committed
inside the immutable V5 seed. This is an accounting discontinuity at the
protocol boundary: V5 activation still opens from the sole validated
historical seed, and a different seed would require a new on-chain protocol
version. At this exact H-1 checkpoint the active, verifier-bound replay may
reuse that seed only when its stored block-scan hash and replay marker match,
no later confirmed `pwt1` or `pwa1` events remain, and no V5 transitions
remain. It does not recapture the seed or bind it to the regenerated summary.
Ordinary first capture still requires H-1 to be the global canonical tip with
no later canonical blocks, confirmed transactions, or confirmed events.

One historical invalid WORK listing is already embedded in that immutable
bootstrap basis and is reconciled without rewriting it. Its complete evidence
uses model `canonical-work-amo-v5-legacy-bootstrap-carry-v1` and txid
`5eb0a876603a7551653806b932533dc27a884631a581caa2e36dcf129b8278e8`,
height `959311`, block transaction index `2552`, protocol output `1`, ordinal
`0`, canonical block hash
`000000000000000000005a63a2c00834b92746ab0658c9f0c98aeb509724e8f9`,
raw invalid-history reason `work-market-v2-canonical-oracle-unavailable`, and
legacy reconciliation reason `work-market-v4-version-required`. The
proof-index reader
must find exactly one matching confirmed invalid event joined to its canonical
transaction and block, prove the 546-proof mutation payment, the 2,216-proof
transaction miner fee, and no active listing reservation, and reject every
field or cardinality mismatch. It must not infer these facts from summary
deltas.

The event contributes zero valid marketplace activity and zero current event
or miner-fee flow. Its values survive only as the following opaque
legacy-bootstrap reconciliation:

```text
legacyBootstrapMarketplaceCarrySats = 546
legacyBootstrapSats = 2730
legacyBootstrapGrowthValueQ8 = 273000000000
legacyBootstrapRawCreditFixedSats = 2762
legacyBootstrapRawCreditFixedQ8 = 276200000000
legacyBootstrapCreditFixedSats = legacyBootstrapRawCreditFixedSats - legacyBootstrapCreditFixedOverlapSats
legacyBootstrapCreditFixedQ8 = legacyBootstrapRawCreditFixedQ8 - legacyBootstrapCreditFixedOverlapQ8
```

Here, `2730 = 546 * 5` is the exact legacy Growth component and
`2762 = 546 + 2216` is the exact raw fixed-flow residual. The raw committed
transition N, base-state preimage, frozen values, Q8 commitments, and chart
history stay unchanged. Summary projection publishes valid-only marketplace
aliases with the 546 proofs removed, preserves the committed base vector as
explicit evidence, and exposes raw/effective/overlap fields through the exact
`workAmoV5LegacyBootstrap` proof.
Credit frozen-value consistency must prove:

```text
committedCreditFixedQ8
  = validCreditFixedFlowSats * 100000000
  + legacyBootstrapCreditFixedQ8
```

The corresponding Growth comparison must prove the valid base value plus
`legacyBootstrapGrowthValueQ8` equals the committed base value. Missing or
divergent evidence makes the current summary unavailable; no last-good row may
be relabeled as a fresh reconciliation. A retroactive height-959620 reseed
would change protocol history and requires a new on-chain protocol version.

The activation transition also stores the exact replayable H-1 seed under
`seedSufficientState`, `seedSufficientStateCommitment`,
`seedGenericTokenState`, `seedIdState`, `seedTokenState`, and
`seedWorkProjection`. Their economic, generic-credit, PowID, and WORK
commitments must equal the transition opening state. A persisted activation
transition is replay evidence, never its own bootstrap authority. Every
supervised activation replay first derives the independent, block-hash-pinned
H-1 economic, generic-credit, PowID, and WORK preimages and then requires any
stored seed to match those preimages and commitments exactly. If the
independent H-1 sources are unavailable, replay fails closed; it never
reconstructs the seed from current-tip tables or legacy bond-activity
heuristics.
The separately captured immutable H-1 evidence row is bootstrap authority; the
persisted activation transition is corroborating replay evidence only.
Generic-credit definition, balance, listing-amount, and listing-price fields in
that seed are canonical decimal strings. A supervised first bootstrap may use
the H-1 repeatable-read SQL preimage, where every `numeric`/`bigint` field is
selected as text. A pinned legacy H-1 JSON snapshot is admissible only when
every nonbond JSON number is a safe integer bounded by its exact max supply and
every POWB/INCB amount is already a decimal string; supplies and commitments
are recomputed. An unsafe number, a current-tip row presented as H-1, or a
preimage/commitment mismatch aborts replay.

The supervised migration stops writers, takes a database backup, applies the
idempotent schema, and independently audits V1 history beginning at height
959306. The exact V5 sufficient-state seed is the end of declaration block
959620, hash
`0000000000000000000094195957f498f894c92f5d5f75ff5b9c9afc749a6811`.
V5 block-transition replay begins at 959621 and continues without a height
clamp through the exact Core tip height and hash under lock. It preserves all
raw rows. Pre-unit V3 listings become non-reserving relics; a V3 action that
was already invalid at its confirmation stays invalid audit history. Valid
pre-959621 V4 terms remain frozen and may be referenced by V5 seal/buy; V4
actions at or after activation are invalid. Failure of any pinned fact,
position, conservation check, quote chain, listing projection, or end-tip
parity aborts without enabling writes.
Dry-run executes the same guarded legacy mutations, exact full-block replay,
row-count checks, and readiness audit inside the same serializable transaction
as apply mode, then rolls the transaction back and returns `applied:false`.
Apply mode follows that identical path and commits only after every check
passes. Dry-run is therefore a transactional deployment simulation, not an
audit of the unmodified pre-migration rows.
The read-only migration preflight may report `replay-required`. Apply mode may
write only a `complete` marker: an incomplete replay throws inside the
serializable transaction, rolls back every provisional legacy-row change, and
writes neither a marker nor a partial derived-snapshot deletion.

Before an activation replay is published, canonical rebuild clears stale
derived ID, credit, listing, quote, mail, attachment, and AMO transition
projections while retaining raw chain evidence. Each newly prepared protocol
item then binds one-to-one to the transition replay record with the same block
height, transaction index, protocol vout, and ordinal, plus matching txid and
protocol. Raw replay records occupy their Core-derived ordinal. Deterministic
children occupy later collision-free projection ordinals and bind their
`derivedId`, container/materialization position, zero delta, and no-claim/no-fee
flags. Every deterministic child also inherits the exact integer Core
`blocktime` of its prepared parent transaction as `blockTime`, `createdAt`, and
`timestamp`; a listing-close child additionally receives that value as
`closedAt`. A missing or position-divergent parent timestamp aborts the block
instead of falling back to process time. Any string tie-breaker used to canonicalize a committed set compares
normalized unsigned UTF-8 bytes. Locale-sensitive comparison is forbidden and
cannot replace the four-integer confirmed position. The replay record
overwrites validity, exact reason, canonical output,
and frozen terms before persistence. A valid WORK List whose Seal, Buy or Delist
confirmed in the same block is stored without that later action's fields.
Every raw or derived replay record and
every prepared item must be consumed exactly once. Invalid raw outcomes are
stored as audit rows but emit no derived children and skip every derived
projection mutation; any mismatch aborts the whole block.
Backfill Base64URL text and JSON decoders also fail closed on U+0000. JSON
checks recurse through every array/object value and every object key, including
an escaped `\u0000` that appears only after `JSON.parse`; rejection never
rewrites the retained raw carrier bytes or payload witness.

One supervised repair mode exists only for the seven historically confirmed
`pwt1` listing-close children whose relational and payload timestamps were
omitted before parent-time inheritance was enforced. The mode is audit-only by
default. Both audit and apply are offline maintenance operations: stop the API,
worker, and every other index writer before running either command. The audit
does not mutate rows, but it deliberately holds writer-exclusion locks while
performing its final bounded Core proof:

```bash
npm run indexer:backfill -- --repair-canonical-event-parent-metadata
```

It accepts only its embedded seven-event manifest. Before returning it proves
each event, transaction, canonical block, exact transaction/vout/ordinal
position, `pwt1:buy5` carrier, and timestamp twice against Bitcoin Core. The
detailed verbosity-2 proof runs before the database transaction; the final
proof uses the raw transaction plus a verbosity-1 ordered block and runs all
seven targets in parallel under bounded RPC timeouts. The transaction takes its
fixed-order block, transaction, event, participant, and reference table locks
before its advisory query or first row read, then rolls back. After a fresh
verified database backup, the same stopped-writer audit may be applied
explicitly:

```bash
POW_INDEX_REPAIR_CANONICAL_EVENT_PARENT_METADATA_APPLY=1 \
  npm run indexer:backfill -- --repair-canonical-event-parent-metadata
```

Apply updates only `events.block_time`, `events.event_time`, and the four
inherited payload time keys for all seven rows as one transaction. It preserves
event ids, creation/update timestamps, raw evidence, participants, references,
transaction rows, block rows, and every non-time payload field. Any missing,
extra, partially repaired, noncanonical, repositioned, concurrently writable,
or otherwise divergent target rolls the whole operation back. Retain the
pre-repair logical backup until parity and public-read regression gates pass.
This narrowly scoped transaction does not invalidate stored snapshots or
process/disk response caches; any production apply must separately prove the
live relational readers and then perform the ordinary supervised cache/snapshot
refresh before reopening traffic if those derived surfaces retained old event
payloads.

Post-activation raw `pwid1` materialization derives its event `amountSats`
from the immutable replay transition, never from a verifier display default.
For every valid raw PWID record, the backfill binds the exact
`stateDelta.economicOutputs` entries whose role is `pwid-registry`, proves each
claimed vout against the prepared Core transaction and canonical registry
address, checks the attributed total against the semantic action, and persists
`1000` for a registration or `546` for another valid lifecycle action. The
corresponding base contribution must agree. A modern invalid raw outcome stays
zero unless its immutable transition explicitly contains an exact, physically
proven registry attribution. This is projection enrichment only: it does not
change `server/work-amo-v5-raw.mjs`, a replay record, transition-chain
commitment, event-set commitment, or any historical protocol bytes.

Current confirmed registry rendering independently rebinds every accepted PWID
lifecycle row to its canonical transaction and physical
`(blockHeight, blockIndex, protocolVout, recordOrdinal)` carrier. The reader
checks the canonical block hash and time, strict payload text/hex/script witness,
per-carrier `protocolDataBytes`, ordered input addresses and spent outpoints,
and every payment output before the first physical `pwid1:` candidate. A
malformed first candidate still closes that payment-display window, unless the
stored registry claim of this row stands after it; then the window ends at the
row's own carrier. When the PWID rows of one transaction would list more than
1,000 payments together, each lists the ones since the carrier before. A spent
output whose script has no address gives its outpoint only, and the first
transaction of a block has no input to list. Public
`dataBytes` is the recognized PWM/PWID/PWT byte total for the whole transaction;
the stored event byte count and `protocolDataBytes` remain the selected PWID
carrier's bytes. The fixed attributed lifecycle fee remains a separate 1,000- or
546-proof protocol value and is never inferred from an arbitrary transaction
output total. Multiple valid PWID carriers in one transaction remain distinct:
each row binds its own exact vout/ordinal and each valid action must claim its own
canonical physical registry output without double-claiming a sibling's output.
Mutable stored display aliases, replay projections, and marketplace terms cannot
override that raw evidence; a mismatch fails closed.

An ID `records` entry remains registration-rooted after later valid mutations:
`amountSats`, `txid`, creation time, block hash/height/index, protocol vout, and
record ordinal identify the original 1,000-proof registration. The current
owner and receiver evolve, while `lastEventTxid` and `updatedHeight` identify
the latest accepted receiver update, direct transfer, or purchase. A 546-proof
mutation must never relabel itself as the registration. Stored
`workAmoV5PwidRegistryAttribution` is not copied into public confirmed activity;
the raw replay transition remains the authority for its exact physical-output
claims, so an unverified or stale attribution object cannot leak into rendered
math.

The strict registry parity gate obtains one canonical state through the
authenticated numeric-loopback `/api/v1/internal/registry-parity` route. That
route samples a synced Bitcoin Core tip, binds the Electrum header at that
height, reads the complete Electrum registry-address history, and hydrates the
exact confirmed and pending txid sets through Bitcoin Core with complete
canonical prevouts. Partial hydration, an explorer response, a cache or indexed
fallback, a changed history or pending-admission-time fingerprint, or any
before/after Core or Electrum checkpoint change fails closed. Active anchored
listings are then checked with Core `gettxout(txid, vout, true)` against their
exact signed script and value. The returned authority metadata carries the
observed and hydrated counts and fingerprints, both checkpoints, and the actual
listing reconciliation instead of relying on a hardcoded fresh-source claim.
Canonical history pages are derived from that same fenced state, so page checks
do not resample a changing mempool or use a public fallback as their oracle. The
gate compares confirmed lifecycle semantics and public display/evidence fields,
and verifies page ordering, search, cursors, counts, and current relational
provenance.
Accepted pending state is compared separately with the reduced semantics that
can be known without persisted pending raw transactions. A mismatch in accepted
pending membership is still an error, but pending visibility itself remains
best-effort and noncanonical.

The default indexed livenet `/api/v1/registry` and `/api/v1/ids` response also
reconciles every active `list3`/`list4`/`list5` anchor through Core
`gettxout(..., true)` before rendering. A null result removes the spent listing;
an RPC error, malformed result, mismatched script/value, duplicate physical
anchor, or index/Core checkpoint disagreement returns 503. A valid but
different `gettxout.bestblock` is classified as a Core transition only when
every differing bestblock equals the final exact tip; the public indexed reader
may then reload both the current indexed payload and every anchor at most three
times.
Only the checkpoint catch-up immediately following that proven transition may
continue the bounded retry. A stable-tip bestblock mismatch or any intrinsic
anchor mismatch fails immediately, and an unproven or still-unstable transition
returns 503. The
filtered listing array and all listing-count statistics are updated together,
and the response is `no-store` so a pending or external spend cannot remain
active through a stale client cache. Historical unanchored `list2` state remains
qualified legacy history rather than being assigned a synthetic Core anchor.

One separate repair mode is pinned to the nine valid post-activation
registration rows that were historically materialized with relational
`amount_sats = 0` and no payload `amountSats`. It is audit-only by default and
must be run with the API, worker, candidate, and every other index writer
stopped. The audit takes serializable writer-exclusion locks, accepts either
all nine exact stale rows or all nine exact repaired rows, verifies every
event/transaction/canonical-block tuple, proves the raw PWID carrier and
1,000-proof registry payment twice with Core, and validates the immutable AMO
block transition plus exact replay outcome/state delta:

```bash
npm run indexer:backfill -- --repair-canonical-id-amount-projection
```

After a fresh verified logical backup, apply is explicit:

```bash
POW_INDEX_REPAIR_CANONICAL_ID_AMOUNT_PROJECTION_APPLY=1 \
  npm run indexer:backfill -- --repair-canonical-id-amount-projection
```

On the nine target event rows, apply changes only `events.amount_sats` and
`events.payload.amountSats`, as the canonical decimal string `"1000"`, for all
nine rows in one transaction. A
missing, extra, mixed, partial, repositioned, noncanonical, replay-divergent,
or Core-divergent target rolls everything back. Event identities, raw
payloads, participants, references, transaction/block rows, transition rows,
and immutable H-1/replay evidence are fingerprinted or protected and remain
unchanged. Because amount feeds Log, Growth, and summary economics, a real
apply removes only replaceable derived summary snapshots while retaining pure
block-scan checkpoints, issuance oracles, migration witnesses, and immutable
AMO seed evidence. A real apply returns the sorted invalidated snapshot ids,
their exact count, and `cacheBootstrapRequired:true`; clear the API process/disk
response caches, restart the API, run one exact-tip worker summary bootstrap,
and prove ID audit plus Log/Growth parity before reopening public traffic.
There is intentionally no durable completion marker for those external gates.
Therefore any later audit or apply that finds all nine rows already canonical
also returns `cacheBootstrapRequired:true`, the same three mandatory gates, and
`durableBootstrapCompletionProven:false`. This covers an ambiguous successful
`COMMIT` followed by process death: a retry must never infer that cache clear,
exact-tip summary publication, or ID/Log/Growth parity completed merely from
the repaired event rows. Only a rollback-only audit of the exact nine still-
stale rows can report `cacheBootstrapRequired:false`, because that invocation
has neither repaired nor observed a possibly repaired projection.

PowID normalization preserves the confirmed H-1 registry identity and uses
ECMAScript Unicode Default Case Conversion with Unicode 17.0 tables. The
production Node.js 24.18.0 runtime reports Unicode 17.0. API, indexer, raw
replay, and migration paths assert that version and fail closed before
publishing state when it differs. A runtime upgrade requires a full-registry
normalization replay proving identical normalized IDs and first-claim winners,
or an explicit protocol migration. Fresh AMO V5 base64url text fields are
canonical base64url plus strict UTF-8; malformed byte sequences invalidate the
record and must never be decoded through replacement characters.

A transaction with multiple `pwm1` outputs produces one logical aggregate
record at the first `pwm1` output, ordinal zero. Its canonical raw witness is
the ordered list of every participating Core OP_RETURN part, each binding the
exact `protocolVout`, lowercase even-length `scriptPubKeyHex` beginning with
`6a`, and decoded text. Synthetic bond-mint projections use later ordinals and
bind a deterministic derived-child witness plus their parent `derivedId` and
recipient/output derivation; they never consume the raw parts a second time.
Ordinary payment outputs may appear between PWM parts. Another governed
`pwa1`, `pwid1`, or `pwt1` candidate strictly between the first and
last PWM part makes the single PWM aggregate invalid and zero-delta with
reason `work-amo-v5-raw-pwm-envelope-noncontiguous`; those intervening
governed records still evaluate at their own canonical positions.

INCB attachment state is position-local. PWM applies direct issuance at its
position. When a recipient-matched WORK `send2` appears later in the same
transaction, only a canonical-valid send applies the H-1-valued attachment
top-up at that later position; an invalid send applies zero. State between the
two positions contains direct issuance only, and later state contains the
top-up only after acceptance. A valid earlier send is already part of state
before a later PWM record. The derived INCB companion is bound to the accepted
parent/send outcome and has no second output claim, miner fee, or economic
contribution.

### Confirmed WORK AMO V6 proof-native gate (production writes fail closed)

The V6 release replaces USD-denominated WORK faces with fixed proof-native
faces of 20,000, 50,000 and 100,000 proofs. No V6 consensus path reads a USD
price, exchange source, operator quote, signing key or time-limited
attestation. USD equivalents are optional UI display values only. This is a
confirmed, fail-closed upgrade: declaration transaction
`975fd82aa84995e014b240618ee1a1254d0a735e6e1241372d0bed0a0d9f0799`
sets protocol activation height `960219`, but deployment or protocol height
alone cannot open production admission.

Production configuration has exact declaration pins and one independent write
gate:

```text
WORK_AMO_V6_DECLARATION_TXID
WORK_AMO_V6_DECLARATION_HEIGHT
WORK_AMO_V6_DECLARATION_BLOCK_HASH
WORK_AMO_V6_DECLARATION_BLOCK_INDEX
WORK_AMO_V6_DECLARATION_MEMO_SHA256
WORK_AMO_V6_DECLARATION_MEMO_BYTES
WORK_AMO_V6_DECLARATION_PROTOCOL_VOUT
WORK_AMO_V6_DECLARATION_RECORD_ORDINAL
WORK_AMO_V6_DECLARATION_REGISTRY_PAYMENT_VOUT
WORK_AMO_V6_WRITES_ENABLED
```

Every declaration pin starts empty and the write gate starts at `0`. V5 remains
independently disabled for new production writes; an old V4 or V5 switch cannot
authorize V6. The old unactivated oracle credential is not a V6 dependency and
must not remain in the tracked systemd override.

The confirmed production declaration pins are:

```text
WORK_AMO_V6_DECLARATION_TXID=975fd82aa84995e014b240618ee1a1254d0a735e6e1241372d0bed0a0d9f0799
WORK_AMO_V6_DECLARATION_HEIGHT=960218
WORK_AMO_V6_DECLARATION_BLOCK_HASH=00000000000000000001ac35a5b7e43c782297fcb9cde0fb458fbd5451ad55df
WORK_AMO_V6_DECLARATION_BLOCK_INDEX=102
WORK_AMO_V6_DECLARATION_MEMO_SHA256=b43daeea38fcacaf6afa6a48d3d0fde631497a4af9f3bb137fc07975d18bbe01
WORK_AMO_V6_DECLARATION_MEMO_BYTES=3350
WORK_AMO_V6_DECLARATION_PROTOCOL_VOUT=3
WORK_AMO_V6_DECLARATION_RECORD_ORDINAL=0
WORK_AMO_V6_DECLARATION_REGISTRY_PAYMENT_VOUT=4
WORK_AMO_V6_ACTIVATION_HEIGHT=960219
```

Core confirmed that declaration in block
`00000000000000000001ac35a5b7e43c782297fcb9cde0fb458fbd5451ad55df`
at height `960218` and zero-based transaction index `102`. These immutable
coordinates do not themselves open production writes: the marker, replay,
parity, exact-tip health and separate `WORK_AMO_V6_WRITES_ENABLED=1` gate
remain mandatory.

The listing itself remains ordered by:

```text
(blockHeight, blockTransactionIndex, protocolVout, recordOrdinal)
```

For `F=unitFaceProofs`, total network value `N=Nbefore`, total supply
`S=21000000`, atom scale `A=100000000`, and Q8 scale `Q=100000000`, the
evaluator computes:

```text
unitPriceProofs = F
unitAmountAtoms = floor(F*S*A*Q/N)
unitMinimumPriceProofs = ceil(unitAmountAtoms*N/(S*A*Q))
```

It freezes those terms and then applies the listing's own bond. Intervening
valid bonds and earlier ordered events can therefore change each later
listing's exact WORK amount even when the chosen proof face is the same.
Reverse fetch order or database arrival order must reproduce the same
transition.

V6 activation changes new listing admission only. A valid V4 or V5 listing
confirmed before activation keeps its frozen terms and may settle unchanged.
After activation, new V4/V5 listings are invalid audit history. V1/V3 relics
and all old quote rows remain immutable replay evidence. Seal and buy use
confirmation-frozen listing terms and never recheck current network value or
any USD display. A coherent signed V6 seal is one-way: subsequent seal attempts
are invalid audit history and cannot overwrite the first seal identity.

The canonical WORK token-state preimage used at block open, block close,
transition verification, relational parity and current-state migration audits
must accept V6 listings only through the strict V6 authorization and
frozen-term validators. That V6-aware path must reproduce historical V4/V5
preimages and commitments byte-for-byte; unsupported or tampered listing
versions fail closed.

V6 signed intents intentionally omit amount and price. The generic raw decoder
may therefore carry local zero placeholders, but those placeholders are never
persistable terms. After the block verifier binds the exact txid, protocol and
full canonical position to a valid replay outcome, the indexer materializes
the V6 list/seal/buy/delist projection only from the replay output's canonical
nested listing or closed listing. It validates the nested authorization and
frozen terms, requires the atom amount and proof price to equal those terms,
and then writes the exact top-level atomic and human aliases. Pairing consumes
the raw placeholder only when lifecycle kind, action txid, `pwt1` protocol,
complete action position, listing identity, actor and validated V6
authorization identity all match the canonical verifier item. An invalid
replay remains invalid audit history; an unmatched raw record or divergent
valid projection aborts the atomic block instead of creating two items at one
position.

The V6 closing WORK read projection derives the active listing's original
confirmed tuple from its immutable frozen terms and formats the human amount
from atoms. A later seal adds separate seal-position fields without replacing
the listing tuple. Buy and delist projections likewise retain the listing tuple
and publish their action tuple separately. This verifier-only enrichment is
V6-scoped so already-persisted V4/V5 transition payloads and canonical bytes
remain unchanged.

#### Public V6 read projection is independent of write admission

The public current-table and history readers activate V6 only when the exact
configured declaration pins rejoin the confirmed canonical declaration
transaction, block and raw OP_RETURN carrier, and the singleton completed
`workAmoV6Migration:livenet` marker binds the same declaration evidence and V6
models. The read decision is made for the requested snapshot: a snapshot
before height `960219` keeps its historical policy, while a current or later
snapshot requires the exact V6 readiness proof. Missing, duplicate, tampered
or noncanonical evidence leaves the reader on the preceding V5-era version
policy. It must not infer V6 readiness from activation height, deployment
configuration or a marker independently.

After exact read readiness, the public allowed set is V6 plus canonical valid
confirmed grandfathered V4/V5 listings with frozen settlement rights. A V4
listing confirmed at or after height `959621`, a V5 listing confirmed at or
after height `960219`, an unknown version or a mixed-version row is excluded
from active state and remains audit evidence only. `/api/v1/token`, listings
history, Credit, Wallet and AMO projections must apply the same version policy
rather than maintaining independent V5-only filters.

Relational projection remains evidence-bound. A V6 `credit_listings` row can
be public only when exactly one valid confirmed listing event joins its
confirmed transaction and canonical block at the identical full protocol
position. A sealed row also needs exactly one valid confirmed seal event bound
to the same listing and authorization version at its own identical full
position. Missing, duplicate or mismatched listing/seal evidence fails closed;
stored lifecycle state or payload booleans cannot manufacture confirmation.

For a historical V6 or other pre-V8 Q8 WORK row,
`credit_listings.amount` and the immutable
`work_amo_v6_listing_terms.amount_atoms` are atom counts. Before V8 activation,
readers must interpret the shared value as atoms even if token metadata is
absent or legacy-shaped, emit that integer as `amountAtoms`, and format the
public eight-decimal WORK amount from it. Thus a stored value of `10` projects
as `0.0000001 WORK`. At V8 activation, current shared listing projections
convert to Q16 subatoms; the immutable V6 terms table and raw historical
records retain their original Q8 scale.

`WORK_AMO_V6_WRITES_ENABLED`, exact-tip action admission and the V4/V5 write
switches do not select public read versions. Disabling writes must leave
already-confirmed canonical V6 listings and valid grandfathered frozen rights
readable, subject to the ordinary canonical-index freshness rules. This
separation permits an operator to close new actions without rewriting or
hiding confirmed protocol history.

The safe rollout order is:

1. Prove through Core and the canonical index that no earlier V6 declaration,
   migration marker or accepted `pwt-sale-v6` listing exists. Reusing the
   version is forbidden if any such canonical history exists.
2. Back up PostgreSQL and the current release. Replace the empty unactivated
   oracle-shaped V6 schema only through its guarded zero-row/null-marker path.
3. Deploy code/schema with V6 writes off and V5 writes still off.
4. Produce the exact proof-native declaration text. The user signs
   and publishes it locally.
5. After confirmation, pin every declaration field and re-prove it from Core,
   but leave writes off until the declaration is at least six confirmations
   deep.
6. At that safety depth, apply the exact declaration/index migration marker
   from the confirmed pre-activation declaration evidence. Only after that
   immutable marker verifies, run activation-through-tip replay and require
   exact relational, transition and listing-term parity;
   post-activation replay intentionally fails closed before the marker exists.
7. Enable writes only after exact-tip health, replay parity, public truth
   checks and marketplace regressions pass.

Publish the exact declaration body emitted on standard output by
`scripts/build-work-amo-v6-declaration.mjs`; do not add a leading or trailing
newline. Computer supplies the `pwm1:m:` record wrapper. Declaration evidence
pins that exact raw carrier output and its within-output record ordinal. It
does not substitute the canonical mailbox aggregate position: `pwm1:s`
subject and `pwm1:r` reply parts may aggregate as mail at another output
position without changing the declaration carrier. Independently valid sibling
governed records, including a `pwt1:send2` WORK transfer, likewise do not
invalidate the declaration; they remain separately ordered and validated by
their own protocols. The transaction must still have the declared authority
scriptPubKey at input zero and a distinct output paying at least 546 proofs to
`1638Vn6KtmK8p5r4oGvAXq9nmZb1emU1DV`. After confirmation, inspect the raw
transaction through Core and record the transaction id, block
height/hash, block transaction index, declaration carrier output index and
record ordinal, registry-payment output index, exact wrapped-record byte
length, and SHA-256. The configured pins and indexed raw-carrier evidence must
match all of those facts before migration can proceed.

The post-confirmation migration is an operator-supervised maintenance event.
Create a root-owned `0600` public activation file containing the exact
declaration pins listed above plus `WORK_AMO_V6_ACTIVATION_HEIGHT=D+1`. Let
systemd load the root-only database, Core RPC, internal-verifier, and public
activation files while Node still runs as `powadmin`. Stop the ordinary index
worker before applying pins or the immutable marker. First run
`npm run migrate:work-amo-v6` with
`WORK_AMO_V6_MIGRATION_APPLY=0`, inspect the complete Core/index evidence and
`ready-to-apply` result, then rerun with
`WORK_AMO_V6_MIGRATION_APPLY=1`. Repeating the apply must return the same
immutable marker; any conflicting marker, constraint, or evidence is a hard
stop.

Replay only the activation range after the marker is installed. Use the exact
committed release with:

```text
NETWORK=livenet
POW_API_BASE=http://127.0.0.1:8081
POW_INDEX_BACKFILL_SOURCES=block-scan
POW_INDEX_BACKFILL_BLOCK_SCAN_FROM_HEIGHT=D+1
POW_INDEX_BACKFILL_STORE_LEDGER_SNAPSHOT=0
POW_INDEX_BACKFILL_STORE_CANONICAL_SUMMARY_SNAPSHOT=0
POW_INDEX_BACKFILL_CANONICAL_REBUILD=0
```

Set the supervised block and transaction caps high enough to cover `D+1`
through the current Core tip, then run `npm run indexer:backfill`. Do not use
canonical rebuild: a rebuild beginning at `D+1` would delete earlier global
projections. Require exact transition, frozen-term and relational parity
through the same current tip before restarting the ordinary worker. Verify API
truth checks and marketplace regressions, then enable
`WORK_AMO_V6_WRITES_ENABLED=1` and deploy every public UI surface from the same
commit-bound archive. A failure at any stage leaves new V6 listings closed
while historical frozen settlements remain available.

Before opening the V6 write gate, record all of these checks from the same
canonical tip and release:

- the immutable seed/dependency trigger and the partial unique evidence index
  are installed;
- exactly one valid same-model livenet H-1 evidence row passes with its bound
  full canonical-summary row absent;
- the evidence envelope, canonical H-1 block, completed marker, bootstrap seed
  commitment, and first persisted activation opening state agree exactly;
- every snapshot-deletion path passes the dependency-protection regression;
- the V6 migration marker, activation-through-tip transition chain, exact-tip
  closing summary, and relational listing terms pass parity;
- API and worker both load the exact pins and
  `WORK_AMO_V6_WRITES_ENABLED=1`, while V4/V5 write gates remain disabled; and
- Wallet and AMO public listing preflights expose only the 20,000, 50,000, and
  100,000-proof V6 faces from the commit-bound UI release.

### Historical unactivated WORK Q16 / AMO V7 gate

V7 never acquired canonical declaration evidence and never activated. Keep
this complete section as the historical staging proposal, with every V7 pin
empty and `WORK_AMO_V7_WRITES_ENABLED=0`; V8 supersedes it. Nothing in this
section can serve as current declaration, migration, or write authority.

WORK Precision Protocol V2 and AMO Unit Protocol V7 form one activation
boundary. The code and additive schema may be deployed before the declaration,
but the deploy must preserve current V6/send2 behavior until exact V7
declaration evidence confirms and reaches its following-block activation
height. Merely shipping Q16 constants cannot change live state.

The staged configuration surface is:

```text
WORK_AMO_V7_DECLARATION_TXID
WORK_AMO_V7_DECLARATION_HEIGHT
WORK_AMO_V7_DECLARATION_BLOCK_HASH
WORK_AMO_V7_DECLARATION_BLOCK_INDEX
WORK_AMO_V7_DECLARATION_MEMO_SHA256
WORK_AMO_V7_DECLARATION_MEMO_BYTES
WORK_AMO_V7_DECLARATION_PROTOCOL_VOUT
WORK_AMO_V7_DECLARATION_RECORD_ORDINAL
WORK_AMO_V7_DECLARATION_REGISTRY_PAYMENT_VOUT
WORK_AMO_V7_ACTIVATION_HEIGHT
WORK_AMO_V7_WRITES_ENABLED
```

Before any exact V7 declaration confirms, unconfigured pins and
`WORK_AMO_V7_WRITES_ENABLED=0` are the safe staging state: V7 status reports
not ready, `send3`/`pwt-sale-v7` preparation is rejected, and V6 remains
available under its own independent evidence and gate. The official API also
auto-discovers the exact confirmed declaration from canonical Core evidence.
As soon as that evidence establishes `D`, it closes new V6 listing and
`send2` admission before those writes can confirm at `D+1`. Once the canonical
`D+1` boundary is observed or persistently latched, clearing, omitting, or
malforming operator pins can only pause governed writes and never re-enable a
legacy write path. Record the discovered exact evidence and
`WORK_AMO_V7_ACTIVATION_HEIGHT=D+1`; never derive activation from wall-clock
time, mempool visibility, or a user-supplied height.

The precision boundary uses:

```text
globalModel=canonical-work-subatoms-v2
storageModel=work-subatoms-v2
decimals=16
unitScale=10000000000000000
legacyMultiplier=100000000
transferOpcode=pwt1:send3
amoAuthorization=pwt-sale-v7
```

At the opening of `D+1`, the migration converts every confirmed canonical Q8
WORK amount to Q16 with exact integer multiplication by `100000000`. This
includes definition max/mint amounts, confirmed supply, holder balances,
reservations, and normalized active-listing amounts. Raw confirmed payload
bytes, original frozen terms, pre-activation canonical state commitments, and
pre-activation closed snapshot commitments stay immutable; provisional or
wrong-era derived projections at `D+1` or later are invalidated and
deterministically replayed from canonical raw evidence. Volatile pending WORK
event, listing/action, and balance-delta projections are purged while
noncanonical transaction envelopes remain raw recovery input; current pending
projections are then rebuilt from one stable Core mempool under active V7
rules with exact membership, semantic, transaction, and balance parity.
Existing V4/V5/V6 listings retain
their frozen proof price and use `legacyAmountAtoms * 100000000` only as their
Q16 reservation/settlement amount.

The raw mint record remains
`pwt1:mint:<canonical-work-token-id>:1000`. It credits exactly
`100000000000` Q8 atoms before activation and
`10000000000000000000` Q16 subatoms from activation. Every other raw WORK
mint amount is invalid and no historical mint bytes are rewritten.

V7 listing projections serialize the existing exact integer field names:

```text
unitPriceSats = F
unitAmountSubatoms = floor(F*S*A*Q/N)
unitMinimumPriceSats = ceil(unitAmountSubatoms*N/(S*A*Q))
```

Here `S=21000000`, `A=10000000000000000`, `Q=100000000`, and `N` is the
canonical Q8 network value immediately before the listing. The two `*Sats`
fields are denominated in proofs; “proofs” is display language, not an
alternate serialized `unitPriceProofs` or `unitMinimumPriceProofs` field.

The migration command is idempotent and defaults to read-only. Before apply it
must prove:

- the configured declaration carrier and authority/payment evidence exactly
  match the generated declaration commitment;
- the canonical block at `D` and activation block at `D+1` are present;
- no conflicting V7 declaration or completed migration marker exists;
- the pre-activation Q8 definition, supply, balances, reservations, pending
  deltas, and active listings reconcile;
- every converted integer is exactly divisible by `100000000`;
- converted supply equals the sum of converted balances and never exceeds
  `210000000000000000000000` subatoms;
- all pre-activation canonical transition/snapshot commitments recompute
  unchanged, while provisional or wrong-era `D+1` and later derived
  projections are invalidated for deterministic replay; and
- the installed SQL constraint expressions admit the Q16 maximum and reject
  noncanonical precision state.

The apply writes one immutable `workPrecisionV2Migration:livenet` marker bound
to the declaration pins, activation height/opening block, Q8-before and
Q16-after commitments, and the deterministic row counts and conservation
values implicit in those committed states. The current marker does not claim
a release commit SHA or separate uncommitted totals. A repeated apply must
return the identical marker and perform no mutation. A marker-shaped object,
a constraint name without its expected definition, or converted rows without
the marker cannot authorize reads or writes.

Deployment sequence:

1. Build and test the exact release with V7 pins empty and the V7 gate off.
2. Apply only additive schema/readiness support. Verify V6/send2 still works
   and all current production routes remain exact-tip green.
3. Generate the exact declaration with
   `npm run build:work-amo-v7-declaration`; publish the declaration text
   through the local wallet only. The builder's final presentation newline is
   outside `declaration.text`, its byte count, and both declaration hashes.
4. After confirmation depth meets policy, record every declaration pin and
   `D+1`, leaving V7 writes off.
5. Take and verify a database backup. Run
   `npm run migrate:work-precision-v2` in read-only mode, inspect all Core,
   index, conservation, constraint-definition, and replay evidence, then run
   the explicitly enabled apply mode.
6. Rebuild through the exact tip and prove API/worker/ledger/database parity,
   legacy V6 frozen-listing preservation, one-subatom round trips, `send3`
   admission, and V7 peak canonical ordering.
7. Enable only `WORK_AMO_V7_WRITES_ENABLED=1`; V4/V5/V6 new-listing gates stay
   closed after activation. Deploy every public UI from the same commit-bound
   archive and repeat the exact-tip production sweep.

Any disagreement leaves V7 closed. Rollback before activation removes only
the staged code/config because canonical state is still Q8. After the first
canonical V7/send3 action, rollback means closing writes and restoring the
same release from backup/replay; it never means reverting the declaration,
dividing live balances heuristically, or rewriting confirmed history.

### Expanded WORK liquidity cutover

The 250,000-proof face extends the confirmed V8 protocol. Its declaration
record is generated by `expandedLiquidityDeclarationRecord` in
`server/work-amo-expanded-liquidity.mjs`. It commits to the original authority
script, WORK token and registry, the additional face, the exact List payments,
and the first eligible position. The approved unsigned carrier is
[declarations/work-amo-expanded-liquidity.txt](declarations/work-amo-expanded-liquidity.txt).
Its 1,407 UTF-8 bytes use LF separators and have no trailing newline. Its SHA-256 is
`3da8dd990f9beaafa2d1b296924e7ec0065b5ba0701bb39ee9ac0f05b4d11fd4`.
It sets `firstEligibleBlockOffset=1` and `firstEligibleTransactionIndex=0`.
For a declaration confirmed at height H, the first eligible position is
transaction index 0 of canonical block H+1. The original V8 opening at
height 960601 remains historical evidence.

#### Owner-selected declaration transaction

One transaction has a distinct recognition rule,
[`57eb549372f2318bfc3ade62c62e9e1092cd42702e9ffb5e2733659acc241f33`](https://blockstream.info/tx/57eb549372f2318bfc3ade62c62e9e1092cd42702e9ffb5e2733659acc241f33).
It spent the 3,019-sat authority output
`c61b5aec19fc4c66b4653a30b48a5ffc8f19b96c978e871ed661ae45479cb582:0`
as its only input. Output 0 returned 546 sats to the same authority script.
Output 1 carried zero sats and one canonical OP_RETURN with exactly one
additional `pwm1:m:` prefix before the 1,407 approved bytes. The 1,414
pushed bytes have SHA-256
`d046f13915f8fd9d2422d8fd41134b2f6447649b289982cd2e27fd6321488476`.
Output 2 returned 2,222 sats in change to the authority. The miner received
251 sats. The declaration registry received zero. Neither authority output
contributes registry fees, marketplace revenue or seller proceeds.

The candidate recognizes that exact transaction and output structure with
`protocolVout=1`, `recordOrdinal=0` and an explicit `registryPaymentVout=null`.
Every other declaration transaction still requires the original carrier
and its qualifying registry payment. The 250,000-proof List continues to
require its separate 546-sat registry fee, 5,460-sat liquidity fee and
546-sat ticket at output 2.

On November 23, 2026, public Bitcoin data placed the declaration at index
591 of block 977229, hash
`0000000000000000000113f979011a14bdcecdb509671b763fc60a02ebaccbc9`.
The first eligible position on that branch is block 977230, index 0.

For a separately authorized cutover:

1. Verify the current canonical declaration through Bitcoin Core and the
   indexed position. Check its transaction ID, height, block hash, transaction
   index, input zero, outputs and carrier against the selected rule. Refresh
   the canonical evidence after a reorg.
2. Preserve the current release and one verified rollback through the existing
   release process. Install the compatible frozen-term constraint, API,
   indexer and UI readers under the existing overlay and release workflows.
   Keep the expanded List switch closed during this phase.
3. Supply the verified pins in `WORK_AMO_EXPANDED_LIQUIDITY_DECLARATION` as a
   JSON object with `txid`, `blockHeight`, `blockHash`, `blockTransactionIndex`,
   `protocolVout`, `recordOrdinal`, `registryPaymentVout`,
   `firstEligibleBlockOffset` and `firstEligibleTransactionIndex`. Replay from
   the first eligible block to the current canonical tip and verify the
   declaration-bound transitions, historic 25,000-proof tickets, separate
   books and fee accounting. Confirm API, worker, wallet capacity and index
   agreement at a fresh height and hash.
4. Fresh expanded List requires `WORK_AMO_EXPANDED_LIQUIDITY_WRITES_ENABLED=1`
   and the live evidence checks above. Verify the active declaration txid
   using `POW_AMO_EXPECTED_DECLARATION_TXID` with the established
   `npm run check:release-sync` workflow after release. Omit that verifier
   input when checking the staged release with expanded List closed. Retain
   the first verified listing, Seal and settlement receipts as they occur.
   A stale checkpoint or a missing replay witness leaves activation unverified.

#### Forward activation by a delayed declaration

On 2026-12-04 the owner chose forward activation for the 250,000-proof face.
Replays from 977230 kept failing at production scale, and the per-block
qualification record grows with every block. Under this route transaction
`57eb5493…241f33` activates nothing: its first eligible block is sealed
without it.

A new declaration uses the same generated record with
`firstEligibleBlockOffset` of at least 2 (1,408 bytes for a two-digit offset).
It is an ordinary carrier: one output with the exact record, one output of at
least 546 sats to the declaration registry, and input zero from the authority
script. Mail publishes it when the memo is the record without its leading
`pwm1:m:`. `npm run build:work-amo-expanded-liquidity-declaration` drafts the
Mail fields and derives the pins; the owner signs locally.

The owner published that declaration on 2026-12-04 as transaction
[`7437212cec947b0fc8d611f4ac79cb95be65179a6463c73ad15c9c6686daa47b`](https://mempool.space/tx/7437212cec947b0fc8d611f4ac79cb95be65179a6463c73ad15c9c6686daa47b).
It sets `firstEligibleBlockOffset=36` and `firstEligibleTransactionIndex=0`.
Input zero spends the authority script. Output 0 pays 546 sats to the
declaration registry, output 1 carries the 1,408-byte record in one canonical
OP_RETURN push, and output 2 returns 6,226 sats in change to the authority.
Its pins use `protocolVout=1`, `recordOrdinal=0` and `registryPaymentVout=0`.
For confirmation height H, the first eligible position is transaction index 0
of canonical block H+36. The confirmed height, block hash and transaction
index come from Bitcoin Core and the indexed position when the pins are set;
they are not fixed in this document.

The order is fixed: runtime release with the declaration unset, schema check,
declaration, pins before the first eligible block, write gate, UI. The live
indexer writes the declaration-bound transitions natively, so no replay or
held successor is needed. A boundary read that fails at the first eligible
block is silent and permanent, so the API status must show the verified
declaration before that block. Controllers and the runbook are in
[deploy/amo-forward-activation/README.md](deploy/amo-forward-activation/README.md).
The replay procedure below is retained as history and as the only repair for
an already sealed boundary.

#### Second added face: 2,500,000 proofs

The 2,500,000-proof face has its own additive declaration, beside the live
250,000-proof one and never in place of it. The record, pins, stored
`expandedLiquidity` key and settings of the 250,000-proof face do not change.
`WORK_AMO_LIQUIDITY_TIERS` in
`src/shared/protocol/workAmoExpandedLiquidity.mjs` is the one table of larger
faces: the face, its exact List fees in order, and the key its evidence is
stored under. The engine, API, indexer, reader, pages and local signer look a
face up there. A face above 25,000 without an entry is refused.

`server/work-amo-expanded-liquidity-v2.mjs` generates, pins and verifies the
record, model `work-amo-expanded-liquidity-v2`. It names two List payments:
54,600 sats to `15uuUe7ZUgHKxEKp2KSXTkSGJr6yoGNvhs` and 5,460 sats to
`1GrrXUmBftWhGCF7XfVUQENY8Js6vUiueR`. The unsigned text for a 144-block delay
is [declarations/work-amo-expanded-liquidity-v2.txt](declarations/work-amo-expanded-liquidity-v2.txt).
Its 1,606 UTF-8 bytes use LF separators and have no trailing newline. Its
SHA-256 is `0752736e9094ec12615cce240f202e117aa529aa22a79e5c511bab3b8b5446c4`.
The transaction has the same shape as the last declaration: input zero from the
authority script, one output of at least 546 sats to the declaration registry
and one canonical OP_RETURN with the exact record. A delay below two blocks has
no valid record, because the pins need the confirmed transaction and must be
set before the first eligible block is sealed.

What differs from the first added face:

- **Evidence.** Sealed blocks carry the pins under `expandedLiquidityV2`. The
  key is absent, not null, before the first eligible block, so earlier blocks
  keep their exact bytes. A valid opening records `liquidityFees`, an ordered
  list of address, amount and output. 250,000-proof rows keep
  `liquidityFeeSats` and `liquidityFeeVout`. One List adds 60,606 sats of
  marketplace fees, once, after its own terms are derived.
- **Settings.** `WORK_AMO_TIER_2500000_DECLARATION` holds the pins and
  `WORK_AMO_TIER_2500000_WRITES_ENABLED=1` opens List. The names avoid the
  prefix `WORK_AMO_EXPANDED_LIQUIDITY_`, because the 250,000-proof settings tool
  refuses to run beside a foreign setting that has it. Keep both tiers' settings
  files for good: a replay that crosses a first eligible block reads that
  declaration again.
- **A failed boundary read stops the indexer.** At the first eligible block the
  pinned declaration has to be read and verified. If it is not, the block is not
  sealed and the worker retries, with an error that contains
  `work-amo-expanded-liquidity-v2-`. Malformed pins stop it at the next block.
  Clearing the pins lets indexing go on without the tier. In the same case the
  250,000-proof tier skips itself, silently and for good.
- **A slow read stays in its own book.** A List broadcast asks for the state of
  its own size only. A status answer waits at most 2.5 seconds longer for this
  declaration than for the first one and then reports this List as closed.
  Waiting Lists are read with this declaration only when one of them has this
  size, for one second at most. Status and waiting-List reads that run at the
  same time share one lookup per tip. A List broadcast, the worker's waiting pass
  and block replay read for themselves. The first two wait ten seconds at most.
  Both larger sizes require current pending evidence when the API finishes
  checking them. At expiry the API closes List for those sizes and omits
  their estimates. Confirmed replay and the 25,000-proof book stay independent.
- **Waiting rows.** While they wait, the List row of a larger face states its
  full fees and its Seal row 546 sats, as they do once confirmed. This also
  corrects 250,000-proof rows, which had it the other way round until they
  confirmed.
- **Early Lists.** Before the first eligible position a 2,500,000-proof List is
  refused with the code the engine has always used for an unknown face,
  `work-amo-v5-raw-list-authorization-invalid`. A new code would change the
  commitments of blocks that are already sealed.
- **Database check.** `work_amo_v8_terms_values` names three faces. The runtime
  accepts the one-, two- and three-face texts; the new List switch needs the
  three-face one. The previous runtime accepts only the first two and treats a
  wider check as an unready schema, which closes every governed WORK write and
  stops the worker. The API, the worker and the summary builder must all run the
  new code before the check is widened, and the check must be widened before the
  first eligible block: from then on a valid List can come from any wallet,
  whatever the switch says.
- **Rollback.** Before the check is widened, restore the previous runtime. After
  that and before the first eligible block, clear the pins, take the site
  release back if it is published, restore the two-face check, then the runtime.
  From the first eligible block on, only a forward repair works: one block
  sealed by older code drops the tier for good.
- **Live check.** `scripts/check-amo-liquidity-live.mjs`, which
  `npm run check:release-sync` also runs, checks every book. A declaration
  transaction id says that a face's List must be open, and none says that it
  must be closed: `POW_AMO_EXPECTED_DECLARATION_TXID` for 250,000 proofs and
  `POW_AMO_EXPECTED_DECLARATION_V2_TXID` for this face. Every listing in this
  book needs its exact fees and a verified declaration that has started, also
  while the switch is off. `scripts/check-liquidity-surface-live.mjs` reads all
  three books as the liquidity site does. It first compares the served page with
  the checkout it runs from: its fixed words, and the source of its books and
  addresses. It refuses the page if they differ.

Prepare the UI release through upload. Install the runtime with the declaration
unset, restart the summary builder and verify the three-face database check.
Publish the UI and reinstall the Publish renderer, which runs its own copy of
`src/app/seoMetadata.mjs`. Keep `main` unchanged from the build through a
passing release synchronization check. Verify the sites and all three books
with the new List closed before the owner signs. Then set the pins, check
readiness before the first eligible block and wait for separate approval to
open List after activation. Controllers and the runbook are in
[deploy/amo-tier-2500000/README.md](deploy/amo-tier-2500000/README.md).

#### Replaying the sealed expanded-liquidity boundary

On November 23, the independent production Core and index reads placed the
declaration at 977229/591. Both identified the successor at 977230 as
`0000000000000000000048fb2cc6d364c74aac0818b3449a06bace9181033eb5`.
Its incumbent immutable frame had zero governed records and events and
transition-chain SHA-256
`16629657744445f2c5b4a9bb4370b940f8e3fc8ccab44b8b39aa4f5141bef47c`.
At 16:31:37 UTC on November 23, Core, the index checkpoint and the last
native seal agreed on 977235,
`00000000000000000001ef82eec51bbbf48a61d85f3a181bcfa7790cedbe4239`.
A read-only scan of 977230–977235 verified all six header hashes, parent
links, proof of work, transaction roots and BIP141 commitments. Its
15,822 transactions and 44,205 outputs contained zero governed candidates.
All six original frames matched their archives and contained zero governed
records or events. The tip's original native digest was
`b6e4151eb4f57ae025d2e2c7e3218faed1613ab64d8a9ce1fe29c533f78fb9c6`.
The November 24 cutover preflight for `56da86069b00` subsequently found
78 contiguous canonical blocks through 977307. Blocks 977259/68, 977260/1611
and 977262/1719 each contained three carrier outputs forming two records,
a Boost post and a file. All six were valid in the index. The empty-suffix
tool stopped before switching production. Use a fresh matching tip for each
qualification. These historical observations do not authorize skipping blocks.
The confirmed mixed Mail/WORK transaction at 977416 stores 128 bytes for its
direct `send3` event, not 253 bytes across its Mail and WORK carriers. At
977570, all 40 derived plain WORK batch recipients repeat the 4,452-byte
parent carrier's reporting size. Those child rows charge no independent
payment. The replay binds these sizes to authenticated carrier bytes and exact
derived parent/version evidence, rather than to the stored size alone.

The operator tools live in `deploy/amo-expanded-liquidity-replay/`.
Use the existing approved source-staging path to expose the clean committed
qualifier, the active historical raw sequencer and the reviewed candidate
with accepted node overlays preserved. From that checkout:

1. Run `node deploy/amo-expanded-liquidity-replay/preflight.mjs inspect-sources RETAINED_BASELINE_ROOT CANDIDATE_ROOT COMMIT TREE`
   and independently review the proposed source and installed dependency
   inventory. Pin the SHA-256 of the exact reviewed manifest bytes.
   The longer bounded window applies to a new exact committed verifier and
   same-commit release build. Never use it to re-label an earlier candidate,
   skip a canonical block or mix build/grant evidence.

2. Run `node deploy/amo-expanded-liquidity-replay/preflight.mjs qualify MANIFEST MANIFEST_SHA256 TIP_HEIGHT TIP_HASH NEW_QUALIFICATION`.
   Use canonical absolute paths for on-host evidence. The read-only
   qualifier checks Core block bodies, the indexed declaration position,
   the original PostgreSQL native frames and both replay engines. It
   reproduces the incumbent economic state and projection, then binds both
   versions of each transition and frame from 977230 through the final agreed tip.
   The AMO qualifier reads every transaction in up to 768 contiguous blocks,
   including every carrier of multipart records. It authenticates governed
   inputs against their serialized parents, recomputes exact fees, and executes
   both canonical sequencers. The incumbent must reproduce the original native
   records, derived events, traces, WORK projection and state. The candidate
   must reproduce every economic outcome, transaction fee, parent/child
   relationship and authorization with the declaration in effect. Qualify
   against the observed relational records and events, then recheck their
   ordered digests in a fresh database snapshot. The bounded suffix accepts up
   to 1,024 logical records. The confirmed 590-block mainnet suffix through
   height 977819 reported 29,402,978,238 native bytes (largest frame:
   51,050,535 bytes). Census the canonical frame count and size before the
   expensive scan. Use finite AMO-only cumulative limits of 48 GiB native
   against each generation and 4 GiB raw blocks (with a separate bounded
   parent witness counter). Use one finite 128 MiB AMO-only qualification
   receipt cap in the collector, compact UTF-8 writer, rehearsal, publication
   and independent verification. The governed v3 receipt keeps exact full
   frame digests and includes only the changed WORK projection witness slots,
   with both old and new commitment objects. It does not repeat the unchanged
   projection rows carried through later frames. The publisher materializes
   the full projection from the immutable archived frame under the existing
   transaction, confirms exact full digest and size, and retains the existing
   durable supersession schema and projection provenance checks. Keep the
   per-frame, per-block, record and generic WORK limits unchanged. Preserve
   the candidate, original receipts, and all existing source and tip fences.
   The exact sealed UI tooling and retained release pair may stay in place
   for a replay-only correction. The installer independently authenticates
   the same pinned config, state, package and status seal; packing requires a
   clean descendant with only the reviewed verifier and test paths changed.
   The replay-only installer explicitly admits the AMO prefix and dependency
   verifier helpers and their related tests, not arbitrary additions to the
   replay directory or any runtime/surface changes. The new source and surface
   archives, approval, and results are still bound to the fresh release commit.
   No lifecycle upgrade or new reservation authority is implied.
   Read and verify each
   original block and native frame; never retain the whole suffix in memory.
   The supplied tip must match Core and the index at
   entry. When the scan reaches it, rotate the read-only database snapshot.
   Recheck the stored scalar rows, immutable archive chunks, applicable hot
   frames, relational rows, declaration, loaded source, dependencies and
   database identity. Authenticate the canonical prefix and all observed heads.
   Only then extend the two engine states through any newly visible descendants
   in canonical order. Every round shares the original block, byte and record
   budgets. The run allows nine snapshot refreshes in total and up to twelve
   hours of elapsed work, including full physical prefix validation. The
   private launcher uses a matching finite twelve-hour budget plus five minutes
   for startup and cleanup. A fork, missing evidence, changed source, mismatched
   Core/index tips, economic divergence or exhausted budget fails closed.
   The receipt requires the verified snapshot and final live checkpoint to
   match exactly. Read its actual terminal height and hash and independently
   pin its bytes before rehearsal. The command also prints the starting tip.

   A partial or refused scan is never a usable prefix. Preserve it without
   modifying the evidence and restart from 977230 or from a separately
   admitted, completed prefix. The 118-block attempt through 977347 is an
   example of a failed scan; its old tip remained canonical at 977352, but it
   recorded no completed qualification.

   For a completed read-only run only, use `qualify-from-reviewed-prefix`
   with the normal manifest, tip and new receipt arguments, followed by the
   original receipt path and SHA-256, its original source manifest path and
   SHA-256, service name, invocation ID and the original verifier checkout.
   The prior receipt and both
   manifests must be canonical root-owned files with protected parent paths.
   The exact systemd invocation must have emitted one matching successful
   checkpoint journal record. A new verifier commit must descend from the
   previous source, use byte-identical incumbent and candidate engine and
   dependency inventories, and change only the explicitly admitted helpers.
   The verifier independently reconstructs both absolute-path inventories
   and requires their exact manifest digests. It then compares full package
   bytes, runtime version and digest, lockfiles, and resolution maps after
   normalizing only the three authenticated checkout roots; external paths,
   missing dependencies and altered package bytes must still compare exactly.
   No older qualification is relabeled. The new proof records the retained
   receipt's identity separately.

   Authenticate every prior Core hash, archive frame, hot witness where
   present, scalar and relational binding in a fresh read-only snapshot;
   verify both closing frame hashes and sizes, recover governed projection
   references and remeasure occupied raw transactions and their authenticated
   prevout bytes into the same cumulative resource budget. Execute both
   engines for every new block through the latest agreed tip. If the old
   prefix reorgs or any binding changes, refuse without producing a receipt.
   The older WORK Batch prefix proof remains a procedure precedent only;
   none of its evidence substitutes for the AMO checks.

3. Use `node deploy/amo-expanded-liquidity-replay/publish-cli.mjs MODE MANIFEST MANIFEST_SHA256 QUALIFICATION QUALIFICATION_SHA256 NEW_RECEIPT`
   with `rehearse` while the reviewed baseline is installed. Under the normal
   supervised service drain and Search hold, install the reviewed candidate
   and run `publish`. Append the exact Search hold SHA-256 for
   `publish`. Use a fresh receipt path per invocation. The publication exchanges
   the current native row pointer inside one transaction. It preserves the
   original row, immutable archived frame, chunks, timestamp and all
   economic scalars. The new declaration changes the transition-chain
   commitments. In occupied blocks the corresponding per-record, child and fee
   witnesses and their descriptor commitments must be reproduced independently.
   A changed WORK batch projection must trace to the same verified parent
   record, including when later blocks carry it forward. Both native frames
   remain independently readable. Publication leaves indexed events and
   OP_RETURN rows intact. Rehearsal rolls back even on success.
   Start the rollback-only rehearsal promptly after the independent receipt
   check. It reads the exact raw Core bodies and rechecks the canonical range,
   source and tip before and after the database work. The rollback-only
   transaction shares a 1,200-second budget across statements and closing
   checks. It checks the exact tip again after PostgreSQL acknowledges rollback.
   Inspect the terminal
   receipt for the same qualification digest, tip and `committed=false`.
   The default `rehearse`, `publish` and `verify` mode retains the existing
   same-tip checks. An explicitly supervised successor may use
   `rehearse-locked`, `publish-locked` and `verify-drained` to separate
   normal Core head advancement from an advanced **indexed** checkpoint.
   Rehearsal must enter at exact Core/index alignment; once the actual writer
   exclusion locks are acquired, the index must still match the full
   qualification and its exact pinned hash until rollback. A descendant on
   synchronized Core is not a changed prefix, but any reorg is a hard refusal.
   Use a fresh qualification for an index that has advanced, never the prior
   receipt alone. A supervisor relying on a prior successful rehearsal must
   independently prove the same exact source, acknowledged rollback,
   immutable prefix row equality and the valid read-only continuation for
   every intervening block. A timed-out or unsuccessful rehearsal is not
   acceptable.

   Prove exact Core/index alignment immediately before draining. An exact
   release-bound Search hold and the existing drained-unit check are
   required for both `publish-locked` and `verify-drained`. The immutable
   indexed checkpoint must still match the publish proof; independently
   verify Core is synchronized and the entire qualified prefix stays
   canonical. Complete a fresh independent native verification of the
   actual publication while drained, including after an uncertain commit.
   Then bring back only the closed candidate worker and API under the
   existing restoration procedure, let the worker process any new
   descendants from the corrected frame, and verify a fresh common tip
   before continuing with UI publication, Permission or the new List switch.
   Never treat a drained verification result as public readiness.
4. Keep the new List admission closed until the worker, API and Permission
   reader agree on the fresh canonical generation. Install the compatible
   query-health monitor before publishing and verify its exact 51-object
   storage inventory after publication. Use the existing
   read-only book and admission checks for every face and run
   `npm run check:release-sync` after the authorized release.

The source manifest binds the clean checkout commit and tree, replay tools,
both engines and the installed dependency inventory. A verifier change
requires a successor release build, source manifest and private stage. Existing
verified engine roots may be inspected again when their exact bytes and
composition still match. The private UI archives and grants remain scoped to
their original release. Run the normal capacity census with all retained
assets before building or rotating a grant.

The disposable PostgreSQL 16 fixture uses synthetic descendants of the real
declaration. Its pinned tip is 977231,
`86c98d61cffb08016ffbf99ea83eb95d52d63e18b06de3777db62dcec6173e8b`.
At synthetic height 977230 the old and replacement transition-chain digests
are `94025c822493411acadaae931cbf2fe28369a4cf46349dd182f39d4a5fd1e622`
and `ab2c7e79575f7f86d18d349e7b534c96d81079cc9b642de578266d73bf939611`.
The corresponding PostgreSQL native frame digests are
`356fc5ea46e1c68287886ce1fc0161150ad2cf36ea09d15d13f74ed7a6ac893f`
and `710391800ac3068a228ef1f274e2569288b9be09f929ac0c74adde222422b6ee`.
Run `node --test deploy/amo-expanded-liquidity-replay/storage-fixture.test.mjs`
with the locally available PostgreSQL 16 image to reproduce both blocks.

#### Build capacity and the November 23 publication pair

At 16:27 UTC on November 23 the Node build pool used 26,746,769,408
bytes and had 405,485,858,816 bytes available. The released builder at
`2084747c3f8c` had SHA-256
`690424eaf995d20dfd8c7dc53148108b3ed8539d9f79ef97a9f3a6723f9e5f61`.
Reserving a new 4 GiB run required 31,041,736,704 bytes, 976,965,632
above its 28 GiB limit. Hamza approved a 29 GiB retained-build ceiling
for the AMO release. The builder at `8444ec34` sets that limit to
31,138,512,896 bytes, leaving 96,776,192 bytes of aggregate headroom at
the observed occupancy. A fresh run still requires 111,669,149,696 free
bytes for the 100 GiB data reserve plus the 4 GiB per-run budget.

At 21:35 UTC the retained pool used 28,040,896,512 bytes. Reserving another
4 GiB required 32,335,863,808 bytes. The 29 GiB builder refused admission
by 1,197,350,912 bytes before creating a run. The proposed successor sets
the Node ceiling to 31 GiB, leaving 950,132,736 bytes at that occupancy.
It retains the 4 GiB run allowance, the 100 GiB free-space reserve and the
independent 6 GiB UI scratch ceiling. No retirement is required.

At 02:48:07 UTC on November 24 the Node pool held 29,363,253,248 bytes.
With the 4 GiB run reservation, the replay build required 33,658,220,544
bytes. The 31 GiB guard refused admission by 372,224,000 bytes. The
32 GiB ceiling leaves 701,517,824 bytes of headroom at that occupancy.
Physical free space measured 402,750,316,544 bytes against the independent
111,669,149,696-byte requirement for a new run.

At 03:00:48 and 03:00:50 UTC on November 24 the UI native checker counted
6,161,629,184 allocated scratch bytes with the existing private stage retained.
The 6 GiB policy left 280,821,760 bytes. The unchanged static files across
23 surfaces alone require at least 408,403,968 bytes including native
receive and evidence charges. With that occupancy a 7 GiB policy leaves
1,354,563,584 bytes for the entire sequence. The earlier build's whole-sequence
charge was 960,528,384 bytes. Its size is a planning reference. Measure the
successor archives and all five capacity constraints before rotating any grant.
The [private staging runbook](deploy/publish/ORCHESTRATOR.md#amo-seven-gib-scratch-migration)
describes the protected transition.

At 10:11 UTC on November 24, the retained Node pool held 30,686,101,504 bytes.
With the existing 4 GiB build reservation the run requires 34,981,068,800 bytes.
The 32 GiB ceiling refused the run by 621,330,432 bytes. A 33 GiB ceiling
leaves 452,411,392 bytes of headroom at this occupancy. The filesystem had
401,138,061,312 bytes available against the independent 111,669,149,696-byte
requirement. The builder remeasures under its existing lock before admission.

At 10:12 UTC the UI host held 6,887,280,640 scratch bytes with both
private stages and their source and terminal receipts retained. Only
628,912,128 bytes remained under 7 GiB. The last sealed direct stage required
960,884,736 bytes for the whole sequence. A 7.5 GiB limit leaves a projected
204,869,632 bytes after adding the known 28,672-byte source increase. The
physical filesystem had 14,052,438,016 bytes and 2,169,165 inodes available.
Measure the actual successor build before the irreversible grant rotation.
See the [catch-up staging procedure](deploy/publish/ORCHESTRATOR.md#amo-catch-up-scratch-migration).

At 12:19 UTC on November 24, retaining the four existing build receipts
and all eight archives used 32,009,109,504 bytes on the Node host. Adding the
4 GiB run reservation exceeds the 33 GiB cap by 870,596,608 bytes. The
34 GiB successor cap leaves 203,145,216 bytes after that reservation. The
physical filesystem had 288,068,902,912 bytes beyond the 100 GiB floor and
the run reservation. The builder checks both limits again under its lock.

The UI host still held the private 56da and 31d stages at that census, with
6,887,280,640 bytes allocated in staging scratch. The measured 133a artifact
sequence requires another 960,999,424 bytes. This leaves 204,783,616 bytes
at the proposed 7.5 GiB ceiling. The native helper remains at 7 GiB until the
controller and the capacity migration both verify. The closed-input planner
must use the actual successor archives and current disk and inode counts
before admitting the new stage.

The release plan binds `deploy/publish/build.py` to the committed source
by SHA-256. The on-host build uses that release's reviewed builder and
rechecks capacity under its single-writer lock. Run
`python3 -I -B deploy/publish/check-build-capacity.test.py` for the exact
finite limits and one-byte refusal cases.

The observed current release was `2084747c3f8c-20261118T181547Z`, with
rollback `9f18a0ce7032-20261118T004519Z`. The candidate adds this ordered
pair to the storage writer and the publication admission reader. The
successor storage writer SHA-256 is
`c7e0fa6aecd44b03db8028669a83571f2571614a737f50857db43735240ee981`.
The release policy retains the 23 historical writer hashes and admits this
exact successor. The publication fixture exercises both readers, the four
expected paths and refusals for changed paths, reversed and future pairs.
See `deploy/publish/check-preservation-admission.test.py`. The lifecycle procedure uses
`plan-upgrade-complete` with fresh config and state hashes, the exact plan
digest for `upgrade`, and `status --require-complete`.

An owner-approved successor policy and installation are prerequisites for
rotation. The three files under `/var/backups/proofofwork-ui/releases/`
named `proofofwork-ui-release-9f18a0ce7032-20261118T004519Z.tgz`,
its `.sha256`, and its `.provenance`, plus the rollback root
`/var/backups/proofofwork-ui/rollback-roots/proofofwork-www-pre-2084747c3f8c-20261118T181547Z`
remain subject to a separate action-time owner decision before the normal
combined verification and retention step.

#### Physical INCB release qualification for this candidate

The earlier 217-versus-216 inventory came from running a Node 22 import
list on Node 24.18.0. With the previous list, loading the optional
`pg.native` property attempted a 217th file before the pin guard stopped
it. Node 24 loads two additional files under `node_modules/pg/lib/native/`:

| File | SHA-256 |
| --- | --- |
| `index.js` | `99fb61cb78a6d78b7a5fc0b9ac264ad58272af48be4bc50bfdb948b1342e3292` |
| `client.js` | `d88c124d4835cc9d5b0389e2aaf63a144df8434c1b4b0d5e588691e068f49acf` |

On Node 24.18.0, local observation and strict per-file verification reproduced
the original inventory of 90 first-party and 128 dependency files at SHA-256
`961586f747a8d19acfb86ca25cbbea51a76a3b838fcfbd899b108637e6c23851`.
The occupied-replay successor loaded 91 first-party and the same 128 dependency
files, with inventory SHA-256
`e41d18f114805effa52f4942b470749be1d331403ebf946326606c6f297234be`.
All original paths remain. Four first-party pins differ from the original inventory.

| Change | Checkout-relative path | Successor SHA-256 |
| --- | --- | --- |
| Added | `server/db/expanded-batch-parent.mjs` | `568e9b1c43e9642daa190f869c8bd5cd8252f2fd0cc1e9a7eb9f5d98b9b29bd7` |
| Changed | `server/db/permission-supersession.mjs` | `cf7fa5a8966e3abc19b90d91bb95b121f1fbfabb8e1f2c1a2d82bd60c038936b` |
| Changed | `server/db/work-batch-reader.mjs` | `ffd89d6c8e62ed5a48e4f4385067c52e7e13d19f07f1f506f6a2521fed025d76` |
| Changed | `server/db/work-mail-batch-reader.mjs` | `912c14fee4928451806169fb4b65d44fdee667ff5464ca5738846010d17ff391` |

Hash the compact JSON array of pairs consisting of checkout-relative POSIX
path and SHA-256 of the original bytes, sorted by path, with no trailing
newline. Verify each path and digest as well as the aggregate. The local
check exercised module loading. Complete the physical behavior check on
the ordinarily staged candidate using the existing three on-host fixtures,
the verified Node 24 runtime and `scripts/check-index-recovery-behavior.mjs`.
Require the passing case named `actual physical transition normalization
preserves authenticated oracle for both component consumers` and the
post-run inventory match.

### Active WORK Q16 / AMO V8 gate

WORK Precision Protocol V2 and AMO Unit Protocol V8 share one exact activation
boundary. The release is additive and may be deployed before a declaration,
but the production preactivation state must be empty and inert:

```text
WORK_AMO_V7_DECLARATION_TXID=
WORK_AMO_V7_DECLARATION_HEIGHT=
WORK_AMO_V7_DECLARATION_BLOCK_HASH=
WORK_AMO_V7_DECLARATION_BLOCK_INDEX=
WORK_AMO_V7_DECLARATION_MEMO_SHA256=
WORK_AMO_V7_DECLARATION_MEMO_BYTES=
WORK_AMO_V7_DECLARATION_PROTOCOL_VOUT=
WORK_AMO_V7_DECLARATION_RECORD_ORDINAL=
WORK_AMO_V7_DECLARATION_REGISTRY_PAYMENT_VOUT=
WORK_AMO_V7_ACTIVATION_HEIGHT=
WORK_AMO_V7_WRITES_ENABLED=0

WORK_AMO_V8_DECLARATION_TXID=
WORK_AMO_V8_DECLARATION_HEIGHT=
WORK_AMO_V8_DECLARATION_BLOCK_HASH=
WORK_AMO_V8_DECLARATION_BLOCK_INDEX=
WORK_AMO_V8_DECLARATION_MEMO_SHA256=
WORK_AMO_V8_DECLARATION_MEMO_BYTES=
WORK_AMO_V8_DECLARATION_PROTOCOL_VOUT=
WORK_AMO_V8_DECLARATION_RECORD_ORDINAL=
WORK_AMO_V8_DECLARATION_REGISTRY_PAYMENT_VOUT=
WORK_AMO_V8_ACTIVATION_HEIGHT=
WORK_AMO_V8_WRITES_ENABLED=0
```

In this state the API and worker report V8 not ready, reject `send3` and
`pwt-sale-v8` preparation, and preserve Q8/V6 as the current protocol. A
partial V8 pin set is invalid, not a progressive configuration. Deploying
Q16 constants, tables, builders, or UI code alone cannot change canonical
precision, close legacy listings, or authorize V8.

Generate the exact declaration with:

```text
npm run build:work-amo-v8-declaration
```

The declaration selection rule chooses the earliest exact valid declaration
by confirmed block height and transaction index. The transaction must be
canonical; input zero must spend the declared authority scriptPubKey; the
pinned registry output must pay at least the declared minimum to the declared
registry; and the pinned protocol output and record ordinal must carry the
exact generated declaration bytes. Carrier and payment candidates must each
be unambiguous. A later duplicate cannot move activation. The builder's final
presentation newline is outside `declaration.text`, its byte count, and both
hashes.

The declaration confirmed at height `960600`, zero-based transaction index
`2369`, in block
`00000000000000000001ec938998cde4fd86ee6e3c672a6d3d95200cd8a984ac`.
Its exact full `pwm1:m` carrier is vout `3`, record ordinal `0`, `5593` bytes,
SHA-256
`1ba53b285f95f8d69f0272c8e75c76b09cd3bd26281c68e665749368e7694528`;
the unique qualifying registry payment is vout `4`, and activation is height
`960601`. Verify that physical carrier output directly. The Mail envelope also
contains subject and reply parts and may aggregate at vout `1` for mailbox
projection, but that aggregate is not declaration-carrier evidence.

If the exact declaration confirms in block `D`, record all V8 pins together
and set `WORK_AMO_V8_ACTIVATION_HEIGHT=D+1`. Activation is the opening of the
first confirmed block after `D`; never derive it from time, mempool presence,
client input, or a later operator choice. Canonical discovery closes V6
listing and `send2` admission as soon as `D` is known so a legacy write cannot
cross into `D+1`. A persistent `workAmoV8ActivationLatch:livenet` binds the
observed boundary. Once observed or latched, missing or malformed pins can
only pause V8 and cannot restore Q8, V6 admission, `send2`, or legacy AMO
settlement.

The active precision surface is:

```text
globalModel=canonical-work-subatoms-v2
migrationModel=canonical-work-q8-to-q16-migration-v1
storageModel=work-subatoms-v2
tokenStateModel=canonical-work-token-state-subatoms-v3
relicCutoverModel=canonical-work-amo-v8-preactivation-relic-cutover-v1
decimals=16
unitScale=10000000000000000
legacyMultiplier=100000000
transferOpcode=pwt1:send3
amoAuthorization=pwt-sale-v8
allowedFaceProofs=25000
```

At the opening of `D+1`, exact integer multiplication by `100000000` converts
the current Q8 maximum supply, mint increment, confirmed supply, and every
holder balance to Q16. Converted supply must equal the sum of converted
balances, remain within `210000000000000000000000` subatoms, and preserve each
owner's exact human WORK value. The conversion never uses floating point,
scale guessing, or a rounded decimal field. Raw confirmed bytes, historical
Q8 terms, and preactivation canonical commitments remain unchanged.

Activation does not carry legacy reservations forward. The declaration-height
closing token state is read in exact canonical order and every confirmed WORK
listing in `active` or `sealing` state is sorted into the immutable
`canonical-work-amo-v8-preactivation-relic-cutover-v1` set. The Q16 opening
state has an empty active-listing set. Migration updates each committed row to
non-actionable relic history, releases its reservation, binds its disable
height and declaration txid, and requires `refundEligible=true`. It must leave
zero pre-V8 `active` or `sealing` rows. Official preparation and broadcast
admission expose no legacy seal, buy, or delist path; only a confirmed V8
listing can settle. Raw ticket spends remain observable history and cannot
resurrect a relic.

The relational table can still contain stale `active`/`sealing` status labels
for V1/V2 rows already excluded at the height-959061 canonical cutover. Those
rows are not added to the V8 relic or refund commitments. Migration may close
only the derived status after proving the historical authorization is exactly
`pwt-sale-v1` or `pwt-sale-v2`; it preserves the row payload, raw event, and
original refund snapshot. Any other extra active authorization fails closed.

Some historical V1 projection rows stored whole WORK in the relational
`amount` column while their immutable raw `pwt1:list5` authorization determines
an exact Q8 amount. Q16 conversion must decode that raw carrier, require one
matching valid confirmed replay event, and require all event/listing version,
token, and available amount aliases to agree; it never infers units from the
ambiguous table value. V5/V6 unit-form authorizations bind the deterministic
unit inputs while their valid replay event supplies the derived Q8 amount.
The idempotent migration path audits every confirmed preactivation legacy
listing under the immutable marker and, under serializable locks, permits only
the exact two-row canonical repair set. Each mutation compares the complete
projection payload and current amount before updating only its derived Q16
amount plus explicit legacy-atom migration metadata. A second run must report
`ready: true`, zero remaining items, and zero repaired rows.

Pending WORK state is volatile. Migration removes pending or wrong-era WORK
events, listing/action rows, balance deltas, and affected current snapshots,
while retaining noncanonical transaction envelopes as recovery input. After
activation replay reaches the exact tip, rebuild pending projections from Core
mempool evidence under V8. Every txid in the exact persisted pending WORK set
must remain present across both Core samples that fence the database audit, and
exact event, listing, transaction, legacy-era, and balance-delta parity is
required before readiness can turn green. Every member also requires all five
correctly typed WORK inspection markers, and a terminal-invalid protocol marker
cannot coexist with a valid persisted WORK projection. The full sampled mempool count and
hash remain compact audit evidence; unrelated additions or removals between
samples do not invalidate the WORK witness. Raw discovery of unrelated or
not-yet-projected unconfirmed transactions remains bounded best-effort work; it
is not canonical and a mempool larger than one scan budget—or unrelated
continuous churn—cannot indefinitely pause confirmed V8 state.

Canonical-summary publication is current under Q16 only when the same exact
tip snapshot embeds `tokenStatePayloads[WORK]` derived from that block's
complete canonical V8 closing transition. The publisher commitment-checks the
embedded state against the transition, bypasses same-tip and exact-checkpoint
reuse when it is missing or mismatched, and repairs it in the replacement
summary. Readiness never infers Q16 token state from an outer summary height or
from a stale pre-migration payload.

The migration-readiness audit locates its newest compact Q16 summary-state
witness through the order-matched
`ledger_snapshots_work_q16_summary_latest_idx` partial index. The indexed
candidate set requires `workSufficientState` and excludes legacy snapshots
carrying `tokenStatePayloads`; the reader still performs every payload-size,
closed-key-set, commitment, canonical-block, transition, exact-tip, and
pending-witness check. This is an access-path bound only: it prevents unrelated
large snapshot payloads from stretching one repeatable-read audit across
ordinary worker or mempool churn, without making any failed proof eligible.

The first replacement summary cannot depend on its own readiness witness. Its
authenticated loopback builder has one internal-only bootstrap lane that reads
the unscoped live relational token tables at the exact requested height and
block hash. That lane is unavailable to public token reads and governed writes,
accepts only the `proof-indexer-token-state-tables` source, preserves confirmed
V8 listings, and opens only after the immutable migration marker and declaration
carrier, every installed constraint, the complete activation-through-tip
transition chain, relational commitment parity, legacy embargo, and a second
exact-tip check all pass. Snapshot, scoped, stale-hash, incomplete-transition,
or wrong-era inputs fail closed. The resulting summary must then bind the exact
Q16 transition state before ordinary replay, pending, public-read, or write
readiness can become green.

When that builder joins replayable Q8 movement history to the current Q16
tables, duplicate WORK sales and transfers must agree after exact integer
Q8-to-Q16 conversion. Their active top-level projection exposes only Q16
subatoms; conflicting aliases fail closed. Historical signed sale
authorizations and explicit legacy evidence remain unchanged and are not
treated as current Q16 aliases. An explicit empty overlay cannot erase that
evidence, and conflicting nonempty authorization or evidence records fail
closed instead of making replay order choose the settlement record.

Post-V8 transition closing-state audits bind the relational tables through
the V8 Q16 token-state preimage (`confirmedSupplySubatoms`, holder subatoms,
and immutable V8 listing terms). Historical V5/V6 transition audits retain
their original Q8 commitment path; a generic outer commitment cannot choose
the precision lane without the transition's explicit token-state model.

The canonical V8 transition records `workTokenStateModel` at the transition
payload root and in the indexed `work_token_state_model` column. Its
`closingTokenState` remains the bare committed preimage—amount storage model,
confirmed supply, holders, and listings—without a duplicate nested `model`
field. Worker replay validates both authoritative model locations and then
recomputes the bare preimage commitment; it must not reject or rewrite valid
transitions because that nested duplicate is absent.

The Q16 pending witness preserves the public protocol-position name
`protocolVout`, but its relational source is the canonical events column
`op_return_vout`. Backfill, worker verification, and reader readiness must all
select `op_return_vout AS protocol_vout`; an unaliased synthetic column name
is a schema error and keeps the witness explicitly not ready.
The same audit joins pending listings to their seal transactions, so every
projected listing field is qualified through the `listing` relation; the two
relations both expose `status`, and an unqualified projection is rejected as
ambiguous rather than being treated as readiness evidence.
Within each Q16 worker cycle, confirmed replay completes first, pending status
maintenance runs second, and the isolated mempool backfill publishes the final
pending witness last. No status-maintenance mutation may occur between that
witness and its readiness audit.
An ordinary pending scan does not replace the last exact witness with an
in-progress placeholder. The prior witness remains independently checkable
while the replacement is built, and the replacement is published only after
the stable Core and exact relational audit commits. Any intervening pending
state change makes the prior projection commitment disagree and closes
readiness. A failed replacement rolls back without overwriting the prior
witness; preserving that evidence cannot keep readiness green because the
reader independently rechecks its tip, membership, projection commitment, and
age against current state.

The post-V8 pending rebuild is one staged all-or-nothing publication, not a
series of per-transaction Q16 writes. Backfill combines the prior persisted
membership with newly discovered WORK candidates and explicit removals, then
submits the exact set to the authenticated loopback
`/api/v1/internal/pending-work-verifier-stage` verifier. The v2 stage binds its
parent witness, canonical Core tip, confirmed relational base commitment,
lexicographically ordered replay, every raw `pwt1:` record position, stable
valid-or-invalid decisions, dropped-transaction absence evidence, and
separately proven confirmed departures. Confirmed departures require exact raw
txid, positive confirmation count at the staged tip, and canonical block-header
identity; dropped departures require two exact Core absences at least five
minutes apart. A transaction whose WORK scope or referenced marketplace parent
is unknown or ambiguous stays unresolved and cannot fall through to the legacy
writer. Only positively proven non-WORK transactions may use that legacy path.
Pending transactions that combine a WORK mutation with a `pwid1:` mutation are
also fail-closed: the WORK stage does not yet commit the ordered pending-ID base,
so it must not publish a cached or independently raced ID decision. Mixed WORK
with `pwa1:` or `pwm1:` remains admissible when every raw companion is
covered by the same atomic publication.

Publication runs in one serializable database transaction under the pending
table locks. It rechecks the parent membership, confirmed base, stage hashes,
Core tip, and mempool membership; replaces the complete volatile WORK
projection set; audits transaction, event, listing, semantic, and balance
parity; then stores the verifier stage and readiness witness in the same
commit. Every raw `pwt1:` position must have an explicit staged outcome, so a
valid sibling cannot hide a malformed or invalid record. Confirmed rows are
never rewritten by this transaction. Any fence, coverage, parity, or liveness
failure rolls the entire publication back.

The pending transaction commitment uses
`canonical-work-q16-pending-projection-v5`. It commits each member's canonical
`txid`, relational `status`, and the five inspection fields
`pendingProtocolResolvedInvalid`, `pendingWorkMintAttemptCount`,
`pendingWorkMintInspectionVersion`, `pendingWorkMintRecoveryNeeded`, and
`pendingWorkMintResolvedInvalid`. The same projection now commits every
governed pending event in each WORK member transaction and the exact
`event_participants` and `event_refs` rows derived from those event payloads.
Publication rejects a missing, extra, or changed address, role, PowID, token,
listing, parent, seal, closed-transaction, or sale-ticket reference. Both
search relations also advance the readiness epoch, so a post-publication
mutation closes readiness instead of leaving a green stale witness. Volatile
envelope metadata such as `statusObservation.observedAt` remains outside the
readiness commitment. The stage removes the legacy `indexedFrom` and raw
carrier `item` overlay, and V5 explicitly commits their absence so Mail cannot
render stale transaction-envelope data over the governed event projection.
V5 also commits the exact pending `mail_items` rows for valid PWM companions,
including nullable sender, subject, parent, body, and event-time fields; a
missing row, ghost row, stale nullable field, or later Mail mutation closes
readiness. The `mail_items` relation advances the readiness epoch alongside
the event search relations.

The hot worker treats a pending witness's publication epoch as a lower bound,
not a byte-for-byte freshness token. A later readiness epoch can cover the
published witness only when the worker's repeatable-read audit re-derives the
same confirmed base, every pending WORK membership row, every committed
projection relation, and the same stage hash. This prevents harmless
backfill-owned attempt/witness bookkeeping from browning out AMO while still
failing closed on any actual relation, projection, or Core membership drift.
Before reusing that witness, the pending backfill also samples the current
readiness checkpoint and requires the published attempt to cover the same
PostgreSQL postmaster identity with monotonic per-shard epochs. A PostgreSQL
restart therefore forces a fresh staged atomic publication on the next pending
cycle instead of reusing the pre-restart witness until its age ceiling expires.
A change in scan health also requires a new running publication attempt,
including recovery from one unresolved protocol event to zero when membership,
confirmed base and readiness epochs remain unchanged. Reusing the old published
attempt would bind the new verifier stage to the old stage hash and prevent
recovery until the witness expires or the chain advances. Parent, epoch,
completeness and locked-attempt checks still apply to the fresh publication.

The stage proves the closing token commitment of the tip transition twice, before
the confirmed base is validated and again at its closing fence. Both reads load
the transition with only the two large states that the proof uses,
`closingTokenState` and `closingSufficientState`: 9.9 MB instead of 71 MB on
2026-12-24. Row selection, the stored payload's verification, the commitment
proof and every refusal are the same as with the complete transition.

The heavyweight `indexer:parity` deployment gate separately audits the exact
semantic contents of `event_participants` and `event_refs` for every event
status that public Log and Mail reads can render: `pending`, `confirmed`,
`dropped`, and `orphaned`. Expected rows are canonically derived from each
persisted event payload alone; a stale `mail_items` row cannot certify a stale
participant. Signed sale-authorization participants are part of that persisted
authority: nested `saleAuthorization.sellerAddress`, `buyerAddress`, and
`registryAddress` produce the exact `seller`, `buyer`, and `registry` roles,
while its `receiveAddress` produces the `receiver` role bound to its PowID.
Nested PowID, token id, ticker, and anchor outpoint fields likewise produce the
same `powid`, `token-id`, `ticker`, and `sale-ticket-outpoint` reference types
as their top-level forms. Identical top-level mirrors are deduplicated.
Canonical rendered `attachedCredits` also contribute their recipient and
registry participant roles plus token-id and ticker references; a rendered
`inceptionAttachment` contributes its recipient/registry roles and token/ticker
references. Replay-only parsed, transition-output, and derived-child evidence
does not become an independent parent-event relation authority. Observed
relation values are compared byte-for-byte, so
whitespace-corrupt or otherwise stale addresses, roles, PowIDs, reference
types, and reference values fail the gate. Mail backfill reconciles its
sender/recipient rows as an exact set, deleting stale extras as well as
inserting missing rows.

The supervised all-event relation repair is an offline apply operation:

```bash
POW_INDEX_REPAIR_EVENT_RELATIONS=1 \
  npm run indexer:backfill -- --repair-event-relations
```

Stop the API, worker, and every other index writer and verify a fresh logical
backup first. Before apply, retain the complete updated `indexer:parity` report,
including sorted relation counts, missing/extra hashes, and samples. Every
missing or extra tuple must be explained from its persisted event payload; an
unclassified legacy relation is evidence to investigate, not permission to
delete it. For the Phase 3B incident, that preflight must independently
reconfirm exactly 500 missing participant tuples: 452 from nested
sale-authorizations (4 buyer, 4 receiver, 423 registry, and 21 seller) plus 48
rendered attached-credit registry roles. It must also reconfirm no participant
extras and exactly 229 missing references: 27 nested-authorization tickers, 94
nested anchor outpoints, 53 rendered attached-credit tickers, 53 rendered
attached-credit token ids, one rendered Inception-attachment token id, plus
`(event_id=3783672, ref_type=ticker, ref_value=INCB)` for transaction
`b00b9451bded7d2b7d339556ad2dc5d375e5b52ad877a1d3e2b29149dfc72ccf`.
Any different cardinality or hash aborts the operation. The serializable repair
holds writer-exclusion locks, replaces both relation sets from canonical event
payloads, and commits only after exact post-write parity. After apply, rerun the
same parity gate, require zero missing and zero extra rows, prove the INCB tuple
exists exactly once, refresh affected caches/snapshots, and only then reopen
traffic. Keep the backup until public Log, address, Mail, ID, and credit reads
pass.

The same repeatable-read parity snapshot separately derives the one exact
`mail_items` row for every valid rendered PWM event and compares every
nullable field, event time, integer amount, data length, status, and full JSON
message. Missing, duplicate, extra, or semantically changed rows fail, as do
the legacy transaction `item` or `indexedFrom` fields that could otherwise
act as an independent rendering source. Address Mail reads no longer append or
fall back to `transactions.raw_tx.item`; canonical event and relational Mail
rows are their only data authority. Operational `statusObservation` evidence
remains allowed for generic pending-drop scheduling because it is not a
rendering source; the atomic Q16 witness still commits its absence for governed
members. A supervised one-time repair is deliberately explicit:

```bash
POW_INDEX_REPAIR_CANONICAL_MAIL_PROJECTION=1 \
  npm run indexer:backfill -- --repair-canonical-mail-projection
```

It runs under a serializable transaction, replaces drifted Mail rows, removes
ghosts and rendering overlays, and rechecks the exact projection before
commit. Confirmed history remains canonical; the other statuses remain
best-effort mempool and reorg visibility even though all stored render
relations must be internally exact before deployment.

The worker persists the full confirmed-plus-pending Q16 replay proof only in
the completed cycle's `lastSuccess` envelope. The ordinary `starting`,
`running`, and `canonical-phase-complete` states carry that envelope unchanged;
the confirmed-only phase is reported separately and cannot relabel itself as a
success. During those three healthy in-progress states the API may use the
durable proof only while it still binds the live Core tip. The reader's current
transactional migration proof independently owns pending membership and
projection readiness, so a newly committed exact pending witness does not have
to equal the prior cycle's diagnostic pending hashes. A missing worker proof,
changed tip, stale or invalid reader witness, missing live member, or any
explicit failed worker state keeps V8 closed. This preserves continuous
availability during normal cycles without weakening exact-tip or fail-closed
readiness.

The bounded mempool scan records both Q16-specific unresolved candidates and a
global unresolved count for every observed protocol transaction. Q16
publication remains scoped to the former, but completed worker metadata also
publishes `pendingEventHealth`. At or after V8 activation, public `/health`
requires the exact model and both counters at zero. A generic verifier failure
therefore degrades whole-index accuracy health without taking confirmed
canonical read availability offline. This is a bounded current-mempool signal,
not a claim that pending visibility is canonical or permanent.

A recent published Q16 witness may be reused only when its typed scan-health
tuple exactly equals the current scan: global unresolved count, Q16 unresolved
count, and stop reason. Either red-to-green recovery or a newly unresolved
generic protocol event forces an atomic republication, even when WORK
membership itself is unchanged. The completed cycle's `pendingStatus` comes
from the same durable `lastSuccess` envelope as `pendingEventHealth`; any
nonzero status error count, unavailable status sweep, or malformed status
shape keeps whole-index health red. Any nonzero deferred count likewise keeps
whole-index readiness red; the bound limits work rather than weakening the
completeness claim.

`/health` also requires one exact Bitcoin Core authority before it can be
ready: main chain, headers equal to blocks, initial block download disabled,
verification progress of at least 0.999, an unpruned node, and a synced
`txindex` whose best height equals the sampled tip. The canonical public-read
and current-ID proof gates use the same strict synchronized tip shape. A
height/hash pair alone cannot certify node health.

The raw mint remains `pwt1:mint:<canonical-work-token-id>:1000`, crediting
`100000000000` Q8 atoms before activation and
`10000000000000000000` Q16 subatoms from activation. New WORK transfers use
only `pwt1:send3:<canonical-work-token-id>:<amount-subatoms>:<recipient>`.
Historical `send`/`send2` records remain scale-qualified replay evidence but
cannot mutate postactivation state.

V8 listing projections use exact integer fields:

```text
version = pwt-sale-v8
unitModel = canonical-work-amo-proof-unit-v3
amountModel = canonical-work-amo-proof-unit-amount-v3
stateOrderModel = canonical-proof-state-order-v1
unitWorkOracleModel = canonical-work-prefix-before-action-v1
bondTransitionModel = canonical-compute-then-bond-v1
blockSequencerModel = canonical-work-amo-full-position-block-sequencer-v4
F = 25000
S = 21000000
A = 10000000000000000
Q = 100000000
unitPriceSats = F
unitAmountSubatoms = floor(F*S*A*Q/N)
unitMinimumPriceSats = ceil(unitAmountSubatoms*N/(S*A*Q))
```

`N` is the positive canonical `networkValueBeforeQ8` immediately before the
listing at `(blockHeight, blockTransactionIndex, protocolVout,
recordOrdinal)`. Multiplication precedes division. The Computer freezes the
terms, validates Q16 spendability, applies the listing's distinct registry
contribution, then applies the transaction miner fee once after all records in
that transaction. The original V8 declaration admits exactly 25,000 proofs.
The [expanded WORK liquidity rules](MARKETPLACE.md#expanded-work-liquidity)
require separate declaration and replay evidence for 250,000 proofs and for
2,500,000 proofs. Only V8 seal, buy, and delist actions may reference a V8
listing, and seal or buy never reprice it.

The precision migration is idempotent and defaults to read-only. Before apply,
it must prove:

- exact configured declaration text/carrier hashes, canonical block and
  transaction index, protocol output/record ordinal, authority input, and
  unambiguous registry-payment output;
- canonical declaration block `D`, opening block `D+1`, and the persistent
  activation latch;
- no conflicting declaration, marker, or precision state;
- exact Q8 definition, supply, holders, and declaration-height closing state;
- exact `10^8` conversion, Q16 conservation, and maximum-supply bounds;
- an exact sorted relic-cutover set matching every and only pre-V8 active or
  sealing WORK listing, with no reservation in the Q16 opening state;
- immutable preactivation commitments and deterministic invalidation of only
  wrong-era/current projections at and after `D+1`; and
- installed Q16, V8 activation, and V6 deactivation constraint definitions,
  not merely constraint names.

Apply writes one immutable `workPrecisionV2Migration:livenet` marker bound to
the V8 pins, activation opening, Q8-before/Q16-after token commitments,
relic-cutover commitment and items, row counts, conservation results, replay
policy, and exact models. Reapplying the same migration must return the same
marker without mutation. A marker-shaped object, converted rows without the
marker, a mismatched relic set, or constraints with unexpected definitions
cannot authorize reads or writes.

V8 readiness must agree at one exact Core tip across API and worker:

- all V8 pins are complete and match canonical evidence;
- `WORK_AMO_V8_ACTIVATION_HEIGHT=D+1` and the activation latch agree;
- the completed migration and relic-cutover marker validates exactly;
- activation-opening and activation-through-tip replay are complete;
- SQL constraint definitions and V8 frozen-term rows are exact;
- canonical ledger, relational index, API, and worker state have parity;
- pending rebuild parity is current;
- exact Core tip height/hash and public summary readiness agree; and
- `WORK_AMO_V8_WRITES_ENABLED=1` is the only enabled governed WORK gate.

The V8 readiness reader coalesces identical in-flight checks and retains only a
proven-positive result for at most 30 seconds. Before either positive reuse or
a full audit, each coalesced request reads one small necessary-condition
checkpoint containing every configured pin, the PostgreSQL postmaster start
time, `max_prepared_transactions`, the fixed connection search path, an
ordered vector of all 64 commit-deferred readiness-epoch shards, and a zero
committed epoch queue. Each transaction that changes any full-audit relation
queues one epoch increment and applies it at commit; a rollback cannot advance
the vector. An ineligible or malformed checkpoint fails closed before the wide
audit, and negative results are never cached. A positive cache hit is accepted
only when this fresh checkpoint exactly names the cached epoch/postmaster
identity.

That standing security contract requires `max_prepared_transactions=0`; one
isolated no-login, non-privileged owner with no membership edges; permanent
owner-bound epoch tables using the ordinary heap access method with RLS
disabled, no rewrite rules or inheritance edges, exact four-column type/
nullability/default/generated/identity shape, one exact primary btree index,
and exact primary-key/check/deferred-trigger constraints; exactly one total
trigger on the queue and none on the shards; all 19 audit-source relations as
ordinary permanent `proof_indexer`-owned heaps with RLS off and no rewrite or
inheritance topology; SELECT-only app access with no table or column mutation
grants; no public table or function access; and exact owner, PL/pgSQL,
`SECURITY DEFINER`, fixed-search-path, and execute-ACL evidence for all three
epoch functions. The catalog-only proof of that standing contract is
positive-only, coalesced, and retained for this API process only under the exact
PostgreSQL postmaster start time. A process start or PostgreSQL restart
therefore reattests it before any full audit can become ready.
Prepared-transaction or connection search-path drift remains part of every
small checkpoint. Catalog, ACL, role, RLS, relation, constraint, or function
drift is governed by the stop-both-processes DDL boundary below and requires
the API and worker restart that discards the process proof.

Every database connection starts with `search_path=pg_catalog,pg_temp`. Each
small checkpoint and catalog attestation runs in its own read-only transaction,
and both they and the full repeatable-read audit set that path locally before
catalog reads, preventing writable schemas or temporary objects from shadowing
catalog evidence. This is a steady-state DML and standing-catalog integrity
contract. All
`proof_indexer` DDL remains a trusted maintenance operation: stop both API and
worker before DDL, apply and validate the complete catalog change, then restart
them so no positive process cache can span privileged schema work. It does not
claim to authenticate arbitrary concurrent privileged DDL.

A cache miss runs the full parity audit in one read-only repeatable-read
transaction, fenced by identical small checkpoints before and after it. Full
audits are globally serialized to one active database audit. Callers may share
that audit only when both their configured pins and initial epoch/postmaster
checkpoint are identical; a changed checkpoint queues a distinct audit. The
positive TTL starts only after the final fence has settled and is capped by the
pending witness validity time, so a slow cold audit cannot install an already
expired entry. The API then performs one exact live sweep: Core tip, Core
mempool, and the lightweight durable worker-success proof are sampled before
the reader; after the reader they are sampled again and must retain the same
Core tip and worker proof. The final mempool sample is the only public
pending-status source, and the readiness witness must still be current and
prove its relevant pending membership subset. Concurrent API requests coalesce
only when they share the same exact reader-result identity and final live
inputs; no second status cache is retained. Forced broadcast admission never
reuses a settled readiness cache entry. Concurrent forced requests for the same
configured pins may share one fresh fenced flight; any epoch change within
that flight makes it fail closed. Every forced audit remains inside the same
global one-at-a-time database bound. The admission path runs the final
canonical-checkpoint callback immediately before the fresh V8 proof, then
performs no further asynchronous admission step between that proof and
submission.

The full audit reads the activation and latest transition payloads without
`closingWorkProjection`. No audit predicate reads that field, and it was 58 of
the 77 MB the state query returned on 2026-12-23. When the boundary check has
proved the latest closing token state equal to its recorded commitment, the
audit uses that commitment instead of hashing the same state again; otherwise it
hashes it as before. Every predicate, fence, time limit and the 30-second cache
lifetime are unchanged.

With the owner's approval this change reached the node on 2026-12-23 UTC, from
commit `b0953821`, through `deploy/amo-forward-activation/helper-update-node.py`.
`server/db/proof-index-reader.mjs` was merged from `3874b7d4` to `b0953821` at
18:56:28 UTC with one gateway, API and worker restart, and needed no restore:
`b64c3e315459996c049a7112eaa15e90f33ef818d04bc8dff793b257302a2850` became
`6249e45454b7995cbef7e8ec059556604d3aff9345cf5fc69faa3d4144639542`. The receipt is
`readiness-read-cost-reader-20261223T200000Z.json` in
`/var/lib/proofofwork/amo-forward-settings/`; the time in its name is a label.
`proofofwork-api-summary-build` was not restarted and still runs the earlier
reader, whose verdicts are the same.

The accepted overlay list was refreshed for this one file, 106 overlays before
and after, to manifest
`880bf2abe8d0df6ab2b7249801f3563294ffc1b05f8e7152c88c4b046bd176cb`, with evidence
in `/data/proofofwork-release-backups/node-readiness-read-cost-receipts-20261223`.
The runtime archive that followed has SHA-256
`ccb4894f8deb313c5c68a9829d1a01b4e71f95e744aa8b95246128d4f991378c`, and release
health verified 34 of 34 archives. The WORK floor display, wallet reservation,
marketplace, mail and ledger checks all passed after the install. The install
tool did not change, so earlier rollback commands still run. Roll this file back
before the shared token-state change to the same file.

Timings from the API log, six hours before against the first 62 minutes after
(ms):

| Phase | Before: runs, median, p90, max | After: runs, median, p90, max |
| --- | --- | --- |
| `full-audit-execution` | 664, 4,101, 5,653, 14,476 | 113, 3,039, 3,480, 5,881 |
| `full-audit-queue-wait` | 674, 0, 3,193, 10,981 | 112, 0, 1,702, 3,089 |
| `snapshot-assembly` | 933, 3,475, 7,263, 22,318 | 167, 2,915, 4,489, 11,559 |

The summary route check did not fail less often: 4 of 12 checks failed in that
hour, against 24 of 72 in the six hours before. Two were 503s while blocks 981340
and 981341 were being indexed. The other two were Marketplace answers of 10,569
and 14,480 ms, over the 10,000 ms limit, away from a block. Median route times
were 5,704 ms for WORK (7,790 before) and 7,331 ms for Marketplace (7,963
before). Twelve checks are too few to measure a change in the failure rate, but
the audit was not the only cause of these failures.

A second oversized read runs with every WORK status, in the Marketplace and WORK
summaries among others. The Expanded Liquidity check loads the transitions of its
first eligible block and of the current tip, 58 and 71 MB on 2026-12-23, and uses
only their flags, block identity, commitments and declaration. That check, the
pending Expanded Liquidity checkpoint and the two batch status reads now ask for
the transition without its six large states. The smaller read wraps the complete
query, so row selection and the stored payload's verification are unchanged; the
states are dropped from the verified payload before it leaves the database.
Readers that validate or hash a state still load all of it.

With the owner's approval this change reached the node on 2026-12-23 UTC, from
commit `6e08ce72`, through the same install tool. Two files were merged from
`b0953821` to `6e08ce72`, with one gateway, API and worker restart each, and
neither needed a restore:

- `server/db/proof-index-reader.mjs` at 23:36:26 UTC:
  `6249e45454b7995cbef7e8ec059556604d3aff9345cf5fc69faa3d4144639542` became
  `a9cda77a37f5f8e2d607d08bb6c3b58c0a30d88ffb9fbdbdb7202b3cf4741821`.
- `server/proof-api.mjs` at 23:39:36 UTC:
  `22ea560b6db6fcc876ecbbc15039590c47e6983dc22f40c1028bb32fd2aab7fe` became
  `7ed8c8ef484f9b83305bb84d5a6c9fef75f6f181bbc9c663d82fa0b59562b946`.

The receipts are `transition-read-cost-reader-20261224T000000Z.json` and
`transition-read-cost-api-20261224T000000Z.json` in
`/var/lib/proofofwork/amo-forward-settings/`; the time in their names is a label.
`proofofwork-api-summary-build` was not restarted and still runs the earlier
files, with the same results. After the first restart, Expanded Liquidity listing
writes reported paused until the first pending scan finished at 23:38:26 UTC.

The accepted overlay list was refreshed for these two files, 106 overlays before
and after, to manifest
`9cd1a1ee9b453fcc0c780f7d667a582b8a299d8a5ff248b5bec6eede181f558e`, with evidence
in `/data/proofofwork-release-backups/node-transition-read-cost-receipts-20261224`.
The runtime archive that followed has runtime SHA-256
`f5c28129ca85d1d7c5115a419cb49228529a88d55455ab2066343e1cc5ade82f` and archive
SHA-256 `d4107632a61dcd905e6cfc022fdc2cfd731dc1959c218485d51f74ffcf90bf11`, and
release health verified 35 of 35 archives. The WORK floor display, wallet
reservation, batch status, marketplace, mail and ledger checks all passed after
the install. To roll back, restore the API first, then the reader, and both
before any earlier change to the same files.

Timings from the API log, the 4.7 hours between the previous install and this one
against the first 61 minutes after (ms). Route rows count only answers over one
second, which leaves out cached ones:

| Reading | Before: runs, median, p90, max | After: runs, median, p90, max |
| --- | --- | --- |
| Marketplace summary | 57, 7,486, 12,628, 20,802 | 15, 6,814, 8,383, 11,038 |
| WORK summary | 60, 5,606, 9,637, 16,133 | 16, 5,582, 8,464, 10,370 |
| `snapshot-assembly` | 443, 3,037, 5,644, 13,251 | 181, 2,845, 4,766, 6,856 |
| `full-audit-execution` | 425, 3,061, 3,715, 7,321 | 110, 3,070, 3,537, 5,066 |
| Pending WORK check | 43, 22,508, 25,796, 30,379 | 11, 20,933, 21,558, 22,330 |

The gain is smaller than the 1 to 1.5 seconds per rebuild that was expected: the
medians moved little, and one hour cannot show whether the shorter slow tail is
due to this change. The summary route check did not fail less often, 3 of 13
against 14 of 56. One failure was a 503 while block 981364 was being indexed. The
other two were Marketplace answers of 11,111 and 10,044 ms, over the 10,000 ms
limit. No new error type appeared, and the seven blocks 981360 to 981366 took 61 to
68 seconds each, the first of them processed between the two restarts.

Deployment sequence:

1. Build and test the exact release with every V7/V8 pin empty and both gates
   off; verify Q8/V6 and every current public route remain exact-tip green.
2. Stop the API and worker, then apply
   `deploy/proof-indexer-readiness-epoch.sql` as PostgreSQL superuser. The SQL is
   one self-contained transaction and must commit before any candidate reader
   can start. Verify exactly 64 epoch shards, zero committed queue rows, all 21
   `ENABLE ALWAYS` readiness triggers, the queue's sole deferred total trigger,
   no shard triggers, rewrite rules, extra indexes, or inheritance edges, exact
   epoch-table columns/defaults, exact source heap/topology evidence, isolated
   owner, app-role privileges, safe search path, and
   `max_prepared_transactions=0`.
   Deploy only additive
   schema, parser, migration, replay, readiness, and UI support, then restart the
   old-compatible worker and API. Confirm no V8 declaration, Q16 mutation, or
   relic cutover occurred.
3. Generate and publish the exact V8 declaration through the local wallet.
4. After canonical confirmation, capture all declaration pins and `D+1` while
   keeping `WORK_AMO_V8_WRITES_ENABLED=0`.
5. Take and verify a database backup. Run
   `npm run migrate:work-precision-v2` read-only; inspect declaration,
   conservation, relic, constraint, and replay evidence; then use the explicit
   apply mode.
6. Rebuild activation through the exact tip, rebuild pending state, and prove
   API/worker/index/ledger parity, one-subatom round trips, the singleton face,
   legacy-action rejection, and V8 peak-order behavior.
7. Enable only `WORK_AMO_V8_WRITES_ENABLED=1`, deploy all public surfaces from
   the same commit-bound archive, and repeat the production exact-tip sweep.

Production completed gate one on 2026-08-01 after the exact declaration,
Q8-to-Q16 migration, 23-listing relic cutover, activation-through-tip replay,
database constraints, pending witness, API/worker/index/ledger parity, and
exact-tip readiness agreed. The active production gate set is
`WORK_AMO_V8_WRITES_ENABLED=1` with `WORK_MARKETPLACE_WRITES_ENABLED=0`,
`WORK_AMO_V5_WRITES_ENABLED=0`, `WORK_AMO_V6_WRITES_ENABLED=0`, and
`WORK_AMO_V7_WRITES_ENABLED=0`. Any loss of readiness still closes V8 writes;
it never reopens a legacy protocol.

Any disagreement keeps V8 closed. Before activation, rollback removes only
the additive staged release. After Q16 activation, rollback means closing
writes and restoring the same V8 release from backup and replay; it never
means dividing balances, restoring legacy reservations, reopening V6, or
rewriting confirmed history.

### WORK atomic-unit cutover

This section preserves the completed historical Q8 atomic-unit migration and
its rollback boundary as operational history. During the pre-V8 era, WORK
used eight decimal places and one WORK equaled `100000000` atoms. Once
the definition metadata is marked `work-atoms-v1`, the existing numeric
definition, balance, pending-delta, and listing columns store WORK atoms; the
same columns for every other credit retain their existing whole-credit units.
Public projections expose canonical human decimal strings together with exact
integer `maxSupplyAtoms`, `mintAmountAtoms`, `balanceAtoms`, `pendingDeltaAtoms`,
and `amountAtoms` strings. Conservation, reservations, pending spendability,
and canonical replay must use the atom strings or integers, never binary
floating-point arithmetic.

Every derived ledger or canonical-summary snapshot published after the cutover
must carry the positive top-level marker
`workAmountStorageModel: "work-atoms-v1"`. Unmarked snapshots referenced by an
INCB `issuanceValueSnapshotId` remain byte-for-byte immutable H-1 oracle
evidence. Explicit pinned H-1 verification may read those rows, but every
unpinned/current snapshot selector excludes them. Unmarked, unreferenced
derived snapshots are stale pre-cutover read models and the migration deletes
them.

The migration is intentionally dual-read and single-write:

- Legacy `pwt1:send` events and signed `pwt-sale-v1` authorizations remain
  immutable whole-WORK history and are converted only in the derived
  projection.
- At the atomic cutover, new WORK transfers began writing `pwt1:send2` atom
  amounts and new WORK sale tickets began using `pwt-sale-v2` with signed
  `amountAtoms`; V2 remains invalid for every other credit. After the later
  historical WORK Marketplace Pricing Protocol V2 activation, governed WORK
  list, seal, and buy actions used `pwt-sale-v3`. That remains replayable
  history; current governed actions use AMO `pwt-sale-v5`.
- Raw OP_RETURN bytes and the nested signed authorization object are never
  rewritten. The event projection may add top-level exact atom fields.
- The migration is scoped to the canonical WORK token id. POWB, INCB, and all
  other credit definitions, balances, listings, events, and signed terms are
  outside its write set.

Run the cutover only from the approved exact release with the database
environment loaded. First take and verify a current PostgreSQL backup, then run
the read-only preflight:

```bash
NETWORK=livenet npm run indexer:audit-work-atoms
```

The command returns JSON shaped like:

```json
{
  "audit": {
    "atomic": false,
    "legacy": true,
    "definition": {
      "decimals": null,
      "maxSupply": "...",
      "mintAmount": "...",
      "model": "",
      "unitScale": ""
    },
    "balances": {
      "rows": 0,
      "holders": 0,
      "negative_balances": 0,
      "confirmed_supply": "...",
      "pending_delta": "..."
    },
    "listings": {
      "rows": 0,
      "invalid_amounts": 0,
      "statuses": {}
    },
    "events": {
      "amount_events": 0,
      "atom_events": 0,
      "invalid_atom_events": 0,
      "invalid_legacy_events": 0,
      "mismatched_atom_events": 0
    },
    "reservations": {
      "oversubscribed_sellers": 0
    },
    "snapshots": {
      "marked": 0,
      "unmarked_derived": 0,
      "unmarked_derived_referenced": 0,
      "unmarked_non_oracle_derived": 0
    }
  },
  "network": "livenet",
  "ok": true,
  "workAtomicProjectionAudit": true
}
```

The zero values above show field shape only; compare the real row/event counts
to the fresh production audit and deployment record. Preflight must report the
exact legacy definition, no negative balance, no malformed amount, and no
oversubscribed seller. Then:

1. Stop `proofofwork-api-wg.socket` first, then
   `proofofwork-api-wg.service`, `proofofwork-indexer-worker`, and
   `proofofwork-api` so no request can socket-activate the public proxy and no
   writer or reader can observe mixed units. Keep the socket and proxy stopped
   through the entire staged bootstrap.
2. Stage the exact release and run `npm run check:work-precision` plus
   `npm run check:index-recovery-behavior`.
3. With the services still stopped and the production database environment
   loaded, run:

   ```bash
   NETWORK=livenet POW_INDEX_WORK_ATOMIC_MIGRATION_APPLY=1 \
     npm run indexer:migrate-work-atoms
   ```

4. Require `ok: true`, `workAtomicProjectionMigration: true`,
   `migration.after.atomic: true`, `migration.after.legacy: false`, exact
   definition values `2100000000000000` max atoms and `100000000000` mint
   atoms, and `oversubscribed_sellers: 0`. Do not accept aggregate conservation
   alone: every address's confirmed balance and pending delta must equal its
   pre-cutover value times `100000000`; every listing amount must scale under
   the same `listing_id` while its status, parties, price, ticket/seal/close
   state, and nested signed authorization remain unchanged; and every
   amount-bearing WORK event, including invalid audit attempts, must have exact
   `amountAtoms = amount * 100000000` while canonical validity counters remain
   unchanged. The returned
   `invalidatedSnapshotIds` and `cacheInvalidationRequired` fields are part of
   the deployment record.
5. While the API is stopped, remove only derived response-cache files from the
   configured production cache directory (`/data/proofofwork-api-cache`) and
   the optional legacy checkout cache. The transaction deletes every unmarked,
   unreferenced derived database snapshot while preserving each referenced
   INCB H-1 oracle row byte-for-byte.
6. Keep the public API service and its WireGuard socket proxy stopped. Start
   the candidate API on an alternate, non-proxied loopback port, point a
   supervised `npm run indexer:worker -- --once` at that port with
   `POW_API_BASE`, and publish one fresh exact-tip marked canonical summary.
   Port `8081` is not private on production because the systemd socket proxy
   exposes it to Caddy.
7. Run:

   ```bash
   NETWORK=livenet npm run indexer:verify-work-atoms-post-bootstrap
   ```

   The strict post-bootstrap verifier must prove the atomic ledger and
   reservations again, resolve every immutable INCB H-1 oracle fingerprint,
   find zero unmarked non-oracle derived snapshots, and find a marked green
   canonical summary at the latest full-node block-scan tip.
8. Verify the staged `/health`, fresh `/api/v1/consistency`,
   `/api/v1/ledger-consistency`, the canonical WORK token payload, wallet
   spendability, AMO listings, WORK, Growth, Inception, and Log at one
   exact Core tip. Only then stop the staging API, start the public API and
   continuous worker, and reopen public traffic.

The migration uses a serializable transaction, an advisory lock, table locks,
canonical WORK balance replay, and post-write conservation gates. Any failed
gate rolls back the entire database change. The continuous worker also fails
closed by default until the exact atomic definition marker exists.
`POW_INDEX_REQUIRE_WORK_ATOMS=0` is a supervised emergency bypass only, not a
normal deployment setting. The cutover's rollback rule remains historical
evidence: restoring the verified pre-cutover database and old release was an
exact rollback only before any `send2` or `pwt-sale-v2`
transaction is broadcast. Once a V2 transaction exists, even pending, the old
release cannot represent or replay it. At that boundary, keep public writes
stopped, preserve the affected chain/mempool txids, and fix forward with a
V2-capable atomic release; never reopen the old release and never attempt an
in-place divide-by-scale rollback.

A historical amount-metadata defect on a confirmed invalid WORK audit event
has one guarded, idempotent repair path. Stop index writers, stage the exact
release, load the production database environment, and run:

```bash
NETWORK=livenet POW_INDEX_WORK_ATOMIC_EVENT_REPAIR_APPLY=1 \
  npm run indexer:repair-work-atomic-events
```

The command runs under the atomic migration's serializable advisory/table
locks and locks the durable precision marker with the event projection. In a
Q16 database, its repair set is the exact incident class: a confirmed
canonical `pwt1` `token-listing-sealed-invalid` row with attempted kind
`seal`, both reason fields equal to
`work-amo-v6-listing-already-sealed`, `pwt-sale-v8` authorization, database
and payload economics equal to zero, no amount-unit alias, and none of the
five precision fields already present. Every one of those guards is repeated
inside the writer. The additive projection is only
`amountSubatoms = "0"`, `decimals = 16`,
`unitScale = "10000000000000000"`,
`amountStorageModel = "work-subatoms-v2"`, and
`precisionModel = "canonical-work-subatoms-v2"`.

The older Q8 branch remains available only when the canonical definition is
still `work-atoms-v1`. It is invalid-event-only, explicitly excludes V8,
`send3`, and `work-subatoms-v2` grammar, and is bounded by the full preflight
precision deficit and strict post-write audit; it cannot run against the Q16
incident state. Grammar, not height alone, selects the scale, because legacy
attempts can remain Q8 after the Q16 activation height. The repaired Q16 zero
records no canonical state movement; the writer must never copy a referenced
listing amount or alter the event's validity, status, kind, reason,
transaction identity, canonical position, raw witness, or any balance,
listing, reservation, issuance, or supply state.

The Q16 transaction aborts if a valid, nonzero, malformed, mixed-alias,
mismatched-scale, noncanonical, or grammatically ambiguous event would need
repair; either branch aborts if its exact repair cardinality differs from the
strict preflight or if any event, validity, conservation, or
immutable-snapshot invariant changes.
A real repair invalidates every replaceable derived summary, including a
previously marked current summary in the active Q8 or Q16 model, while
preserving immutable INCB H-1 and AMO seed evidence byte-for-byte. Treat its
`invalidatedSnapshotIds`, `cacheBootstrapRequired`, and
`cacheInvalidationRequired` as deployment gates: clear only derived response
caches, run the worker to publish a new marked green exact-tip canonical
summary bound to the active projection model and Q16 activation height when
applicable, then run `indexer:verify-work-atoms-post-bootstrap` and the strict
ledger/parity gates before reopening public reads or writes. A second run must
report `alreadyApplied: true`, change no row, skip snapshot invalidation, and
leave the current marked summary intact.

The July 19, 2026 bounded PWT replay exposed a separate historical retention
fault: pre-range INCB mint events remained canonical while 18 of their
immutable H-1 `ledger_snapshots` rows were pruned. Never synthesize those rows
from current state or from the smaller event binding alone; each original row
also commits its complete metrics, consistency and nested summary payloads.
This INCB restore rule is intentionally different from V5 H-1 readiness: V5's
immutable evidence row contains and commits the complete bootstrap preimages,
so it is validated directly and never authorizes synthesis of its historical
bound summary.
The closed recovery set comes from the verified July 20 physical backup's
pre-deletion `proof_indexer_shadow_20260718` database. Its 30 mint-event
bindings are byte-identical to production and the exact 18-row JSONL artifact
is pinned by:

```text
SHA256=4bdc01059114110396bdf666b68dd24d2c074c4c48e382b18a0f3a61849430bd
rows=18
targetEventReferences=30
globalReferencedSnapshotIds=29
```

Keep that artifact outside the release tree as a non-symlink, operator-readable
`0600` file. Load the canonical `POW_INDEX_DATABASE_URL`; this recovery command
rejects legacy or generic database variables. Stop index writers and run the
default rollback-only preflight:

```bash
NETWORK=livenet npm run indexer:restore-incb-oracle-snapshots -- \
  --artifact /absolute/path/oracle-snapshots-18.jsonl \
  --sha256 4bdc01059114110396bdf666b68dd24d2c074c4c48e382b18a0f3a61849430bd
```

Preflight must report `ok: true`, `committed: false`,
`state: "first-apply"`, `wouldInsert: 18`, 18 artifact rows, 30 target
references, 29 global referenced ids, and exactly the pinned 18 unresolved
ids. Take and verify another current logical backup before applying. Then run:

```bash
NETWORK=livenet POW_RESTORE_INCB_ORACLE_SNAPSHOTS_APPLY=1 \
  npm run indexer:restore-incb-oracle-snapshots -- \
  --artifact /absolute/path/oracle-snapshots-18.jsonl \
  --sha256 4bdc01059114110396bdf666b68dd24d2c074c4c48e382b18a0f3a61849430bd \
  --apply
```

The importer is pinned to livenet, the exact artifact hash and the exact
18 identifiers. It streams and hashes the artifact, rejects links, duplicate
or extra rows, divergent event bindings, partial recovery state, conflicting
existing rows and any noncanonical mint. Within one serializable transaction
it takes an advisory lock plus share-row-exclusive locks on the protected
block, transaction, event, snapshot and metadata tables. It locks and rejects
an active canonical fault, active or incomplete rebuild, or uncertified range
replay before any insert, then verifies
green status, H-1 height, four block-hash aliases, canonical-summary hash,
generation time, model, mode and exact legacy decimal-to-Q8 value, and inserts
missing rows without an update path. Historical JSON numeric lexemes are read
as exact text with PostgreSQL `jsonb_typeof` and `#>>`; JavaScript `Number`
never carries their value. The only admissible starting states are all 18
absent or all 18 already present with canonical logical-row and whole-row
fingerprint equivalence. Require the first apply to commit 18 rows and resolve
all 29 references. Repeat the same apply command:
it must commit with `state: "already-applied"` and `inserted: 0`.

During bound historical summary reconstruction, preserve the activity record's
source precision before converting its amount to the requested era. Relabeling
Q8 atom fields as native Q16 silently rejects valid old mints and transfers.
The internal replay reader also carries the verified immutable V8 migration
relic set before applying current listing filters. The WORK bridge reconciles
each relic's original position, seller, price and exact amount against independent
history, preserves the pinned V5 pre-unit relic, and represents cutover closures
without inventing outpoint spends. This does not change public read admission,
confirmed event rows, balances, or migration markers. Missing, duplicate or
conflicting evidence still aborts the summary.

Before manually probing an active replay checkpoint, synchronize its WORK
balance projection using the existing hash-bound replay reconciliation. Bounded
scan batches may leave that derived table at their starting checkpoint; the
normal next-pass startup and inception barrier perform this synchronization.
Do not bypass holder parity because an extra diagnostic probe ran too early.

The reviewed independent replay lineage `15638b38…` has a separate INCB baseline
in `server/incb-replay-baseline.mjs`. Its 47-mint expectations derive from the
previously green H963781 source row plus the independently verified H963782
issuance, with exact Q8 arithmetic and pinned source evidence. Only the current
verified active replay binding may select this profile in the internal ledger
builder. Stored replay summaries retain the exact checkpoint-bound evidence;
wrong lineage, witness set, height, hash or amounts fail admission. Ordinary
production continues using the original 46-mint baseline. This profile neither
changes older production amounts nor authorizes importing replay totals as a
public production summary.

Post-V5 native INCB replay records direct payment and an accepted WORK attachment
as separate derived components. Persist one canonical recipient mint with their
exact combined issuance and retain a component witness on that mint. Event-set
verification expands the proven components back into the original native ordered
records, preserving the original commitment, fees and state deltas. Require exact
recipient, amount, WORK transfer, parent, position and descriptor agreement;
missing, repeated or conflicting components abort. Do not persist the attachment
again as another mint or rewrite the native transition to hide it.

A later post-V5 incident has a separate, closed repair set: the confirmed
INCB bonds in blocks 963782 and 968125. Their H-1 WORK Q8 values are fixed
by canonical V8 transitions at 963781 and 968124, but the live H-1 rows are
block-scan-only and cannot serve as green issuance oracles. Restore exactly
two **new** compact green summary rows from a verified isolated clone; leave
the existing scan-only rows untouched. The clone must independently replay
confirmed history with the corrected verifier, prove both Core H-1/bond hashes,
complete green summary checks, the same exact H-1 WORK Q8 as the live V8
transition rows, and full Q16 sufficient-state commitments. Export only the
eight raw `ledger_snapshots` columns as two NDJSON `row_to_json` lines in
963781/968124 order. Record an independently checked SHA-256 and a companion
manifest with model `proof-indexer-post-v5-incb-h1-summary-artifact-v1`,
`network: "livenet"`, `artifactSha256`, and ordered `snapshots` entries
containing `height`, `blockHash`, `snapshotId`, and `workNetworkValueQ8`.

Stop index writers and public readers for the joint H-1 import and mint
repair window. The later H-1 summary already contains the earlier corrected
INCB issuance from the clone, so public reads must stay closed until both
mints and derived balances are repaired and parity is green. Take and verify
a current logical backup. With the production `POW_INDEX_DATABASE_URL` and
private `BITCOIN_RPC_URL` credentials loaded, run the default rollback-only
preflight:

```bash
NETWORK=livenet npm run indexer:import-post-v5-incb-h1 -- \
  --artifact /absolute/path/post-v5-incb-h1.ndjson \
  --manifest /absolute/path/post-v5-incb-h1-manifest.json \
  --sha256 VERIFIED_CLONE_ARTIFACT_SHA256
```

Require `state: "ready"` and both exact H-1 ids, hashes, Q8 values and
whole-row digests. The importer rejects a missing or uncertified completed
958383 PWT replay, active fault, Core mismatch, wrong V8 transition or
commitment, non-green or incomplete Q16 summary, divergent duplicate, and
partial import. It runs under a serializable transaction and performs no
update or delete. Apply only after reviewing the artifact and preflight:

```bash
NETWORK=livenet POW_IMPORT_POST_V5_INCB_H1_APPLY=1 \
  npm run indexer:import-post-v5-incb-h1 -- \
  --artifact /absolute/path/post-v5-incb-h1.ndjson \
  --manifest /absolute/path/post-v5-incb-h1-manifest.json \
  --sha256 VERIFIED_CLONE_ARTIFACT_SHA256 --apply
```

Require exactly two inserts. Repeat dry-run; it must report
`state: "already-applied"` and `inserted: 0`. The post-V5 repair command
independently requires a certified completed 958383 PWT range replay,
its bound immutable witness manifest, no active canonical fault, and both
imported full H-1 summary rows. It also requires each target's exact
canonical index block and verifies the persisted mint position and H-1
provenance against the Core-derived mint before committing. It refuses the
older pinned missing-row fallback used by historical INCB repair. Keep public reads closed while
the bounded post-V5 INCB issuance repair uses an explicit private loopback
API against the same database. First run
`node scripts/backfill-proof-indexer.mjs --repair-post-v5-incb-issuance` as
a dry run. For an approval limited to one target, append
`--repair-post-v5-incb-txid=ebe60fd108e8830b4741101e6525081387dcf328e81c12fa2b533de0bdbf0d3e`
to both the dry run and apply command. Only an exact member of the closed repair
set is accepted; target queries, supply addition, and derived-summary
invalidation begin at that selected bond. The earlier bond is not repaired by
that invocation. The selected target still requires its full verified H-1
summary and all existing replay, provenance, and conservation checks.
The separately pinned scoped-oracle path is for the single approved `ebe60fd1…`
repair when production has an ordinary completed rebuild.
`SCOPED_INCB_ORACLE_PIN` pins the independently reviewed replay completed through
968821, proof SHA-256
`09b6440d3eb2b30483e5baae1b21a6511edfd23604d03cbab9e89c587cde00ed`.
Admission still requires its exact sealed proof to be imported into the database;
code deployment alone does not apply the issuance repair.
`npm run indexer:import-scoped-incb-oracle -- --artifact /absolute/source.ndjson
--proof /absolute/proof.json` defaults to rollback; apply additionally requires
`POW_IMPORT_SCOPED_INCB_ORACLE_APPLY=1` and `--apply`. The importer verifies the
complete source replay certificate and immutable witnesses, exact artifact
hashes, full Q16 H-1 summary, Core hashes and matching production native WORK
state commitments. It stores one sealed proof wrapper excluded from public
summary selection and never alters production recovery metadata. Only that
exact transaction and snapshot can use this exception; all other repair targets
retain the certified-production-replay requirement. Source and proof artifacts
must be retained with their digests and backup receipts. Replay completion treats
the two known post-V5 rederive entries' zero legacy Q8 attachment fields as an
old schema limitation, not as zero attached WORK. Those entries require the
exact confirmed Q16 WORK companion, physical Core positions, parent attachment,
and pinned H-1 issuance arithmetic; they cannot fall back to Q8 validation.
The immutable witness manifest and preserved-payload byte checks stay unchanged.
Exact Q16 INCB read projections may retain a Q8 compatibility alias only when
the subatom amount divides exactly by the conversion factor and the canonical
alias equals that quotient. Q16 remains authoritative; conflicting, rounded,
missing-primary or mixed-model amounts fail closed. This also makes an exact
issuance projection valid when read again. The sealed proof keeps
its original snapshot identity permanently. A future full canonical summary
that reproduces that identity receives a distinct deterministic ID across all
eight summary payloads; it cannot overwrite or promote the sealed proof.

The repair also verifies the original native ordered event-set commitment after
persisting one combined issuance mint. An exact repeat conserves the existing
supply and returns `already-applied`, `changedRows: 0`; mismatched existing
issuance remains an error. Scoped insertion reuses the exact confirmed,
canonical parent transaction without rewriting even its observation timestamps.
The scoped balance rebuild retains pending INCB deltas and refuses to rewrite
older malformed or generic mint records.

Then apply with `POW_INDEX_REPAIR_POST_V5_INCB_APPLY=1`; the default two-target invocation must
replace only the two target transactions' reserved-namespace aliases, leave
the completed PWT replay certificate intact, and rebuild conserved INCB
balances. The repair inventories every unprotected snapshot at or after the
first target bond and deletes only recognized, replaceable canonical summaries;
an unknown snapshot shape aborts the transaction. It keeps scan checkpoints,
imported H-1 oracles, witness and migration evidence, every event-referenced
issuance oracle, and confirmed WORK marketplace action oracles. The scoped
balance replay does not enrich unrelated invalid INCB mint
attempts. Record the exact invalidated summary ids, then republish a fresh
exact-tip green summary and run the complete INCB supply, Growth
single-counting, ledger, and public surface parity gates
before reopening readers or writers. Do not use the historical
`--prepare-canonical-pwt-range-replay` command for this certified replay.

Future bounded PWT replay preparation must collect the complete protected
snapshot set after deleting the replay range and before pruning snapshots.
That set includes every oracle referenced by a retained event, every
witness-preserved INCB row and every historical WORK marketplace oracle
reference. Preparation validates the immutable event-to-row fields and a
whole-row fingerprint both before and after pruning in the same
serializable transaction; an unresolved, divergent or changed row rolls the
entire preparation back. After a supervised historical restore or replay,
publish a fresh marked exact-tip summary and run
`indexer:verify-work-atoms-post-bootstrap` before any public read or AMO write
gate reopens.

Production application releases must be locally proven before they touch the
live path. From this point forward, every upgrade starts from the exact
candidate commit running locally or in a production-equivalent staging lane:
exercise the affected standalone surface, the matching Computer shell path when
one exists, the API/indexer routes it depends on, and the regression gates that
cover its protocol math. Production changes are allowed only after those checks
are green, the result has been reviewed, and rollback evidence exists. A
release that can break public availability, confirmed reads, wallet
preparation, broadcast admission, Log/Growth/WORK/AMO agreement, or protocol
accounting stays closed until fixed.

Production application releases must be staged from one exact commit, install
dependencies before the swap, preserve one rollback outside the live path, and
leave `/opt/proofofwork-api` detached at the recorded commit. The release
attestors read and hash every tracked path directly; skip-worktree,
assume-unchanged, fsmonitor, or status output cannot hide drift. The live tree
must have one intentional runtime owner (normally `powadmin`), no mounted
subtrees, no group/world-writable or special modes, Git-exact tracked executable
bits, no non-ignored untracked paths, and no ignored paths outside
`node_modules/`. Normalize a freshly staged production clone with
`chmod --recursive go-w /opt/proofofwork-api`; if a tracked executable bit still
differs from Git, replace it with a fresh detached checkout instead of guessing.

Release health checks inspect stored execute bits with the same `0111` mask as
the publisher, rather than shell `-x` access checks. The health service retains
only `CAP_DAC_READ_SEARCH`: it can read private runtime-owned hooks without
being allowed to execute them. That observer restriction must not be reported
as a changed Git mode, and does not justify loosening checkout permissions or
granting the service `CAP_DAC_OVERRIDE`.

Managed UI and node release archives have dedicated allowlisted retention
directories. A canonical checksum sidecar contains exactly one
`<64 lowercase hex><two spaces><archive basename>` line. Retention accepts the
historical absolute form only when its target is exactly the canonical
retention root plus that allowlisted basename; it warns but does not rewrite
historical evidence. Arbitrary paths, symlinks, unsafe ownership/modes, extra
tokens or lines, and checksum failures are never accepted. The prune script
requires the retention root itself to be canonical, owner-controlled, and not
group/world writable. It fails closed unless the active UI manifest is either
a complete `proofofwork-ui-release-v3` record or a complete
`proofofwork-ui-rollback-evidence-v1` record and exactly matches its
archive-adjacent provenance, or at least one strict node provenance-v2 archive
matches the live commit and tree. The active archive and any archive bound by
a verified complete-root UI rollback remain protected even when they fall
outside the ordinary keep window. Unknown, duplicate, incomplete, or malformed
v3/legacy evidence stops retention before deletion. Node-provenance, rollback-
root, release-archive, archive-ordering, and stale-temporary discovery are each
fully materialized and checked before a deletion set is applied; partial or
failed discovery deletes nothing.

The scheduled node release-prune service runs explicitly in `--dry-run` mode
and removes no archives. The scheduled UI release-prune service applies the
approved two-archive window for managed UI release archive triplets. Retention
retains and skips unverifiable archives, counts only verified pairs toward the
keep limit, prunes older verified pairs, then exits nonzero so an integrity gap
remains alert-visible. UI retention inspects up to nine verified complete-root
rollbacks and protects every bound archive. Multiple roots produce a warning in
`--dry-run`; `--apply` refuses more than one complete-root rollback until the
extra roots are explicitly classified. Always pass `--dry-run` for inspection:
omitting the mode currently selects `--apply`. It never fabricates a missing
checksum after the fact. Restore a
missing sidecar only from trusted deployment evidence and only after separately
proving the archived bytes; otherwise keep the archive quarantined for operator
review.
Both host-specific retention services are bounded to 30 minutes and run at
nice 10 with idle I/O and low CPU/I/O weights so recursive checksums cannot
compete with the serving path indefinitely.

The node VPS also runs `proofofwork-summary-route-health.timer` every five
minutes. The service executes
`/usr/bin/node /usr/local/sbin/proofofwork-summary-route-health` as `powadmin`
and writes compact JSON to the journal. It fetches `/health`,
`/api/v1/work-summary?network=livenet&compact=1`, and
`/api/v1/marketplace-summary?network=livenet&compact=1`, then separates
slow-but-correct latency warnings from stale readiness failures and active
WORK AMO V8 cross-route invariant failures. A chain tip that has advanced ahead
of the proof index is reported as `stale-readiness`; route mismatch, malformed
checkpoint, missing V8 declaration evidence, or divergent V8 metadata is
reported as an active invariant failure. The checker is read-only and must not
write protocol, ledger, or database state.

For node releases, install the atomic checkout exchange and release publisher
as root-owned executables:

```bash
install -o root -g root -m 0755 deploy/proofofwork-node-release-exchange.py \
  /usr/local/sbin/proofofwork-node-release-exchange
install -o root -g root -m 0755 deploy/proofofwork-node-release-publish.sh \
  /usr/local/sbin/proofofwork-node-release-publish
```

The node cutover has one allowed naming and exchange contract. Choose a safe,
unique release id, construct the fully installed candidate at exactly
`/opt/proofofwork-api-stage-${release_id}`, and leave the current checkout at
exactly `/opt/proofofwork-api`. Both must be detached, recursively attested,
free of nested mounts, owned by the same runtime uid/gid, use the same root
mode, and reside as direct children of the same canonical `/opt` filesystem.
Stop the public WireGuard listener, API, candidate API, index worker, and every
other process or database session that can use either checkout. Prove that no
API listener or application writer remains. Then flush both complete checkout
filesystems and invoke only the tracked helper:

```bash
release_id='<exact-commit-and-release-time>'
live_checkout=/opt/proofofwork-api
stage_checkout="/opt/proofofwork-api-stage-${release_id}"

test -d "${live_checkout}" && test ! -L "${live_checkout}"
test -d "${stage_checkout}" && test ! -L "${stage_checkout}"
sync --file-system "${live_checkout}"
sync --file-system "${stage_checkout}"
/usr/local/sbin/proofofwork-node-release-exchange \
  --release-id "${release_id}"
```

The helper does not accept caller-selected checkout paths. It opens canonical
`/opt` without following a link, resolves both exact basenames relative to that
directory descriptor, rejects symlinks, path aliases, unsafe root metadata,
nested mounts, distinct devices, or changed directory identities, and calls
Linux `renameat2(RENAME_EXCHANGE)`. It then proves that the two original inode
identities exchanged places and fsyncs the `/opt` directory before reporting
`status=exchanged`. There is no `mv`/copy/symlink fallback: an unsupported
filesystem or unavailable syscall aborts before publication. A successful call
places the candidate at `/opt/proofofwork-api` and the complete prior live
checkout at `/opt/proofofwork-api-stage-${release_id}` as the rollback root.

Before restarting anything, prove that live now has the exact candidate commit,
tree, runtime owner/mode, and dependency attestation, and that the release-bound
stage path has the original live directory identity. If the helper exits `70`,
the rename syscall occurred but post-exchange identity or durability proof did
not complete: keep every service stopped, do not rerun the helper, and inspect
both directory identities to establish which checkout is live. A killed helper,
lost SSH session, or any invocation lacking the complete `status=exchanged`
line is equally untrusted because the process could have stopped immediately
after the syscall; keep services stopped and establish both identities instead
of blindly retrying. During the approved soak, rollback uses the same stopped-
service command and same release id, which atomically exchanges the preserved
prior checkout back into the live path. Never replace this exchange with two
sequential renames.

The first Boost candidate gate, bound to release
`661e576453ca-20260922T025214Z`, is preserved as historical evidence. Its
initial reserved output path remains receipt-free; its `retry1` attempt has a
`BOUNDED_PROBE_FAILED` receipt because `sudo` cannot elevate under the protected
launcher’s `no_new_privs` setting. Neither attempt changed production. Do not
rewrite or reuse those paths.

The follow-up candidate gate bound to release
`35d21493757d-20260922T033203Z` (commit
`35d21493757d439b87d22cec6bb6d06f0466d31a`, tree
`d78b780d7f943065abbdefc9aba256e564debc75`) is also preserved as historical
evidence. It started the read-only shadow API successfully, but its retry2
probe failed before recording a sample: the fixed Core CLI argv vector was
spread into separate `execFile` parameters instead of passing one argument
array. The bounded receipt is preserved under
`/data/proofofwork-audit5-probe-35d21493757d-20260922T033203Z-retry2/attempt`.
Production remained untouched. The current source corrects the Node child
process call shape and adds a regression check; it is not release-eligible
until a new candidate commit is pinned, staged, and passes a separately named
bounded retry.

The corrected candidate is release-pinned as
`dbfc3f2614a1-20260922T034136Z` (commit
`dbfc3f2614a1a2a215ba56482a416712b1e45faf`, tree
`62d74dc88b194c97c37d8d49287864055caf8a6d`). Its separately named retry3
evidence path is
`/data/proofofwork-audit5-probe-dbfc3f2614a1-20260922T034136Z-retry3/attempt`;
the previous failed receipts and paths remain immutable evidence. Retry3
completed the bounded Core/API reads and failed at `BOOST_EXACT_SIGNAL_CHANGED`.
The candidate verifier incorrectly compared a post's current projected signal
to only its source/base proof, omitting confirmed owner-paid interactions already
included in that post. The receipt also records the linked legacy reboost as a
546-sat registry payment: it is a historical action signal, not revenue for the
current owner, and must not be added to the original post's owner-earned total.
The corrected projection keeps the two concepts distinct: show the historical
event's `Action signal 546 proofs`, while only verified owner-directed payments
increase the original Boost signal. Future candidates must validate each
reboost's embedded original post against that post's current projected signal,
and verify that each post includes its base proof and every owner-paid
increment represented by a visible reply or reboost. The verifier does not
claim an independent lifecycle replay of likes or other omitted source events.

The retry4 candidate was bound to release
`a4d2548f55b0-20260922T040224Z` (commit
`a4d2548f55b08c03a590a10e150f70c2f74ad758`, tree
`6faf073fa2ad9d017cd5a28a226bbbc86c755dbe`), with evidence preserved at
`/data/proofofwork-audit5-probe-a4d2548f55b0-20260922T040224Z-retry4/attempt`.
After 1,047 bounded HTTP/Core reads, retry4 stopped at
`WALLET_SOURCE_CHECKPOINT`. The wallet-token response exposed its indexed block
height but omitted `indexedThroughBlockHash`; the verifier incorrectly
required that unavailable field. The saved response height matched Core's
height. The next source revision accepts the matching height when that route
omits its hash, still rejects a mismatching hash when one is supplied, and
continues exact height/hash fencing on complete checkpointed routes. Retry4
and all earlier evidence remain immutable. No production switch is permitted
unless a new, separately named retry passes and the live checkout/services
still satisfy the pinned precondition.

The wallet-checkpoint correction was bound to release
`a1e1f9b1c18d-20260922T041329Z` (commit
`a1e1f9b1c18d8e5ca6721afe8f12ff3fe88e47f8`, tree
`d0d18e00072042ca7d6c5594f11a4bd551a21b1a`). Its retry5 evidence remains at
`/data/proofofwork-audit5-probe-a1e1f9b1c18d-20260922T041329Z-retry5/attempt`.
After 13 bounded requests, retry5 received `CANDIDATE_HTTP_503` on a later full
token-listings page. The saved successful pages were bound to height 968089;
Core then advanced to 968090 while the full listing authority was being
reconciled, so the API correctly withheld a mixed-checkpoint result. The
production API and indexer stayed active, and the indexer subsequently caught
up to 968090. Retry5 and all earlier attempts remain immutable evidence.

The retry6 runner is bound to the same verified source commit under fresh
release `a1e1f9b1c18d-20260922T041933Z` (tree
`d0d18e00072042ca7d6c5594f11a4bd551a21b1a`), with a separate stage, capture,
shadow cache, and output path at
`/data/proofofwork-audit5-probe-a1e1f9b1c18d-20260922T041933Z-retry6/attempt`.
Retry6 must pass the wallet-route checkpoint contract, complete listing
authority, and Boost action/reboost checks before any production release
exchange.

On 2026-09-22, retry6 passed at Core height `968091`, hash
`00000000000000000001a9690637e05c0a683a1f5fe3452e69b4d8a04a846674`.
Its immutable receipt SHA256 is
`d3af60844e02df1b295911b18ae202c0ca28c3d0ebba7958aae7e05ccd841c0f`.
This was the bounded candidate gate, not a whole-chain replay or a wallet
signing/broadcast test. The approved production exchange subsequently placed
commit `a1e1f9b1c18d8e5ca6721afe8f12ff3fe88e47f8` at the live API path,
with runtime SHA256
`85ffcdb9e4dd4beb073ff194b79b8331ab812ee714671e3bf3515a326edc080d`.
The managed API archive is
`proofofwork-node-release-a1e1f9b-20260922T041933Z.tgz`, SHA256
`d8011e595aa202148c7fe9e257a32e86e2e46a2a1ed7aaaf04e48b19414bb428`.
The first cutover attempt restored the old checkout automatically when the
publisher rejected a twelve-character archive commit component: its naming
contract requires the exact seven-character prefix as a delimited component.
The successful separately named receipt directory is
`/data/proofofwork-boost-cutover-a1e1f9b1c18d-20260922T041933Z-retry2`.
Both attempts remain evidence. Core, electrs, PostgreSQL, and WAL streaming
were not restarted; application timers were restored to their prior state.
The installed release-health fix from `6329e3641c9637905904469a323fe1c8b529869a`
verified all 47 API archives and the new live runtime. Its pre-existing warning
about 40 retained `/opt` checkouts remains; preserving history is not a reason
to suppress that warning or weaken retention checks.

The matching UI published successfully as release
`6c5e7b5a3d03-20260922T042824Z`, source commit
`6c5e7b5a3d038a66baa830822f4521fdcc849031`, archive SHA256
`4f1900e81a4afecbdfcb4b12b0af2f6659b616cb4d3845bb4b8198ee726aa304`.
Its application source matches the gated API candidate; subsequent commits
before the UI build changed candidate-runner pins and documentation, not the
application runtime. The canonical publisher preserved all six retained
rollback roots and added the prior live root at
`/var/backups/proofofwork-ui/rollback-roots/proofofwork-www-pre-6c5e7b5a3d03-20260922T042824Z`.
Candidate, failed/successful publication, cleanup, and HTTP verification
receipts are retained under
`/var/tmp/proofofwork-deploy/boost-resume-6c5e7b5a3d03-20260922T0525`.

The first UI publication stopped before exchange because an earlier recovery
relocation had removed the `132b87faaac7-20260919T174900Z` archive still bound
by retained rollback root `proofofwork-www-pre-0ef9c3bee321-20260920T053656Z`.
That exact archive and its original checksum/provenance were restored from
verified recovery copies; archive SHA256 remains
`8b096b7b32f57922dd66d2b1443bc04c92a1c049d3fca01575441c04fd07e270`.
Rollback directory names identify the release that replaced their contents,
not necessarily the release recorded inside them. Always resolve archive
dependencies from every retained root's manifest before relocating an archive.
To recover the necessary space, only the redundant staging transport
`proofofwork-ui-source-68b16f653049-20260922T005601Z.tgz` was removed after
verifying its byte-identical local copy in
`/tmp/proofofwork-ui-release.e6yt2vPVop/`; SHA256 is
`de4a7cd8d0fd8c5b34b450b15947b63a186a13a4ba8668a0224f1df5dfa157cc`.
No managed release archive, remaining rollback root, or receipt was deleted
during this correction, and storage reserves were not overridden.

Post-publication HTTP verification matched 722 responses (202,447,850 bytes)
to the release archive across 14 serving surfaces and four redirect hosts,
including prior compatibility assets. The managed NFT artifact has no active
Caddy hostname and is covered by archive/root verification, not an invented
public route. The shared production audit passed all 13 configured app/API
checks; Boost was checked separately against its public API and live browser.
Browser checks verified embedded reboost content and its historical
546-proof action signal, direct posting and selectable fee controls, shared
fee selection across like/reboost/reply review dialogs, expanded replies, and
document-level scrolling on timeline and profile. Public readiness recovered
to HTTP 200 with zero lag at height `968106` after intervening new blocks.
These checks did not sign or broadcast a paid mainnet transaction; ownership
transitions and owner-directed exact signal attribution are additionally
covered by the regression fixtures and bounded candidate receipt.

The candidate runner verifies the staged checkout, probe-script digest, and
root-private helper digests; starts only the reviewed read-only shadow API on
loopback; and invokes the probe through the protected launcher with a minimal
environment rather than captured service credentials. The launcher verifies
the staged script digest before copying it to a new, root-owned read-only file
under `/data`, then runs it as the unprivileged `bitcoin` account with
`no_new_privs`, no supplementary groups, and no capabilities. The probe invokes
only fixed read-only Core methods and the bounded local HTTP API. The runner
stops only its uniquely named shadow unit and verifies that the existing API
and indexer remain active. It does not switch checkouts, stop production, write
application databases, or delete prior release/evidence paths. This
release-pinned runner is not a generic deployment command; future candidates
require a separately reviewed binding. The private launcher also executes the
two commands in the index-recovery package gate as fixed argument vectors,
sequentially and without a shell, stopping at the first failure.

After the exact checkout is live and detached, pass the publisher a root-owned,
non-writable regular request
file under `/var/tmp/proofofwork-deploy` whose allowlisted name contains the live
seven-character commit prefix. Its bytes are never trusted, extracted, or copied.
The publisher directly proves the live Git tree and complete runtime, enforces
the 8 GiB source/compressed caps and free-space headroom, creates clean Git
metadata without importing live hooks/config, copies only the attested runtime,
and proves the assembled checkout again. It assigns the clean metadata to the
live runtime owner/group, preserves numeric ownership and safe modes in the tar,
and records commit, tree, archive size/digest/times, runtime entry count/bytes,
and the length-prefixed path/type/mode/uid/gid/content SHA-256 in strict
`proof-of-work-node-release-provenance-v2`. It publishes the canonical checksum
and provenance first, makes the archive visible last, and never overwrites
existing evidence.

Install and enable the node release-health service and timer. The daily verifier
repeats the recursive tracked and full-runtime attestation without `git status`,
validates safe archive/checksum/provenance ownership and modes, and requires at
least one v2 archive whose commit, tree, runtime entry count/bytes, and runtime
SHA-256 all match live. The recursive daily job runs at nice 10 with idle I/O,
low CPU/I/O weights, and a bounded 30-minute start timeout. It warns when
`/opt` contains more than nine
`proofofwork-api*` checkouts but never deletes them; rollback, incident, or
recovery directories require separate operator classification and approval.
The health and retention units retain `CAP_DAC_READ_SEARCH` solely to inspect
private runtime-owned Git metadata; repository permissions remain private.
The node retention unit invokes `--dry-run`: it reports eligible archives but
does not delete them without a separately approved retention operation.
Install root-executed scripts as `root:root 0755`, unit/config files as
`root:root 0644`, and create their mandatory retention directories before
starting the services.

On the UI host, install the storage-health, bounded scratch-prune, and release-
provenance scripts plus their services and timers. Storage health runs every
five minutes, warns at 75% block/inode use or below 12 GiB free, becomes critical
at 85% or below 10 GiB free, and never deletes data. The daily scratch cleaner defaults to
dry-run and may automatically remove only age-qualified allowlisted stage,
staging, failed, and `/var/tmp/proofofwork-ui-*` roots carrying a canonical
`.proofofwork-rebuildable-stage-v1` marker. That owner-controlled marker must
contain exactly `format=proofofwork-rebuildable-ui-stage-v1`, the path-derived
`class`, and the path-derived `release_id`; an absent or divergent marker retains
the tree. Candidates with unsafe ownership/modes, special files, or any root or
nested mount fail closed. UI provenance, cleanup, and deployment share the
nonblocking `/run/proofofwork-ui/deploy.lock` below an owner-only,
tmpfiles-managed runtime directory. The storage-prune, provenance-verifier, and
UI release-prune services explicitly grant that directory as their only runtime
lock write path under `ProtectSystem=strict`; the generic release-prune script
acquires this lock only for its UI retention target, so node retention does not
depend on a UI runtime path. A transactional deploy may pass its already-held
descriptor through `POW_UI_DEPLOY_LOCK_FD`; each helper proves that descriptor
resolves to the exact configured lock before using it.

The provenance helper opens an existing canonical lock read-only with
`O_NOFOLLOW`, `O_NONBLOCK`, and `O_NOATIME` before taking an exclusive
nonblocking flock. A busy invocation preserves the owner's original lock
bytes, mode, inode, timestamps, and allocation; it never truncates or chmods
that lock. An absent lock requires exclusive creation with mode `0600`, file
and parent fsync, and preservation of the first created inode. The caller's
umask is restored. Same-process exec carries the actual opened descriptor,
and an inherited deployment descriptor remains the caller's original open
file description. Acquisition and successful closing checks fence both the
descriptor and canonical path against all ten original stat fields plus the
private parent identity. Any drift refuses verification. The verifier,
archive, source, dependency, rollback, and capacity checks remain unchanged.
The [Audit 32 lock-repair amendment](audits/2026-10-10-audit32-capacity-provenance-lock-repair-proposal.json)
authorizes one exact helper replacement, with no timer or service changes;
its actual installed source provenance belongs in a dated execution receipt.

The live `/var/www`
parent and every active surface must be owner-controlled and not group/world
writable. Pre-deploy, previous, rollback, and other
historical trees remain outside automatic cleanup. Review the exact dry-run
before enabling the applying service. Both the applying cleanup and recursive
provenance verifier are bounded to 30 minutes; the recursive jobs run at nice
10 with idle I/O and low CPU/I/O weights.

The scratch cleaner completes both top-level discovery scans before processing
any candidate. Each NUL inventory is limited to 8 MiB and sixty seconds under
the deployment lock; discovery or ordering failure aborts without removing
candidates. Only that invocation's private discovery files are removed on exit.

Install `proofofwork-ui-capacity.py` before the revised provenance, staging and
publication helpers. These helpers intentionally fail closed if their shared
capacity dependency is absent or unsafe. Install all four as root-owned
executables, then create the
publisher's exact rollback-parent prerequisite before the first publish:

Before an approved installation, compare each deployed helper with the reviewed
candidate and reconcile any production differences. Audit 19's 45-second
compatibility-scan bound remains historical evidence. The current prior-asset
scan uses a finite 120-second timeout, sends TERM, and retains the five-second
kill grace. Dependency, edge, candidate, byte, ownership, path, collision,
capacity, provenance and rollback guards remain independent and unchanged.
Do not overwrite any additional deployed difference without reviewing it first.

```bash
systemctl stop proofofwork-ui-release-provenance.timer \
  proofofwork-ui-release-provenance.service \
  proofofwork-ui-release-prune.timer \
  proofofwork-ui-release-prune.service
install -o root -g root -m 0755 deploy/proofofwork-ui-capacity.py \
  /usr/local/sbin/proofofwork-ui-capacity
install -o root -g root -m 0755 deploy/proofofwork-ui-release-provenance.sh \
  /usr/local/sbin/proofofwork-ui-release-provenance
install -o root -g root -m 0755 deploy/proofofwork-ui-release-stage.py \
  /usr/local/sbin/proofofwork-ui-release-stage
install -o root -g root -m 0755 deploy/proofofwork-ui-release-publish.sh \
  /usr/local/sbin/proofofwork-ui-release-publish
install -o root -g root -m 0755 deploy/proofofwork-release-prune.sh \
  /usr/local/sbin/proofofwork-release-prune
install -o root -g root -m 0644 deploy/proofofwork-ui-runtime-tmpfiles.conf \
  /etc/tmpfiles.d/proofofwork-ui-runtime.conf
install -o root -g root -m 0644 \
  deploy/proofofwork-ui-release-provenance.service \
  deploy/proofofwork-ui-release-provenance.timer \
  deploy/proofofwork-ui-release-prune.service \
  deploy/proofofwork-ui-release-prune.timer \
  /etc/systemd/system/
systemd-tmpfiles --create /etc/tmpfiles.d/proofofwork-ui-runtime.conf
install -d -o root -g root -m 0755 /var/backups/proofofwork-ui/releases
install -d -o root -g root -m 0700 /var/backups/proofofwork-ui/rollback-roots
install -d -o root -g root -m 0700 /var/tmp/proofofwork-deploy
systemctl daemon-reload
```

The capacity helper uses integer allocation bounds and fresh filesystem
measurements. Each new UI publication allocation must leave 8 GiB plus 64 MiB on `/`,
and at least 128 free inodes after its estimated requirement. A separate
allocation filesystem such as `/run` needs its own allocation budget plus
64 MiB, while `/` still retains its reserve. Tree copies charge full logical
bytes, block rounding, extended attributes and metadata without anticipating
sparse-file savings, hardlinks, deduplication or future cleanup. Archive
extraction bounds reject unsafe paths, links, sparse entries and excessive
entry/byte counts before extraction. There are no reserve/free-space overrides.

Staging rechecks before the live copy, incoming surfaces, compatibility copies,
deduplication metadata and final stage publication. Provenance bounds its private
inventory files to 16 MiB with core dumps disabled, and checks scratch extraction
and manifest allocations. The publisher checks the verification peak before
exchange; a later refusal still follows its existing rollback path without a
new capacity prerequisite. These checks do not reserve blocks against unrelated
writers or intercept manual builds, transfers or archive creation. Gate those
operations separately, with current bounds for every concurrent copy. The
recipes below use `check-copy` before archive assembly and `check-pack` before
tar/gzip; source and payload transfer/extraction also require measured admission
checks. A successful individual phase is not proof that a whole future release
will fit. Keep the deployment lock through the reviewed sequence.

The exact Audit 5 controllers under `deploy/audit5/` retain their historical
helper hashes and approval scope. They intentionally reject revised helper
bytes; do not weaken those pins or reuse them as current installers. Before any
approved helper installation, compare the deployed helper with the repository
and preserve separately reviewed production differences.

The sixteen-primary/seventeen-managed family and its corresponding literal
commands below are historical, from before Search and Code. Current releases
use eighteen public builds plus the NFT alias (nineteen managed roots) through
`deploy/publish/build.py` and `deploy/publish/release.py`. The ownership, hash
and immediate-prior compatibility invariants remain current; older receipts
retain their original counts and identities.

Build the 16 primary surfaces from one detached source checkout and copy
Computer byte-for-byte as the `nft` compatibility alias. Prepare one complete
staged clone of `/var/www` at the publisher's release-bound path, remove the
copied `.proofofwork-ui-release` manifest (the publisher recreates it from the
new archive and source attestation), and replace only the 17 managed roots in
that clone. A fresh managed output must also copy
the immediate prior asset dependency closure under the original relative paths.
The closure begins with same-surface root-relative references (including
`/assets/...`, `/favicon.svg`, and `/apple-touch-icon.png`), `assets/...`, and
bare same-surface relative references such as `icons/favicon.svg` in each prior
live `index.html`, then follows
same-surface absolute and relative quoted references and CSS `url(...)`
references through JavaScript and CSS.
This retains an old entry chunk, its imported Rolldown chunks, and their CSS or
image resources, while assets retained for the preceding release but no longer
reachable from the immediate prior HTML are not carried again. A pre-existing
path is accepted only when its bytes equal the immediate prior dependency. The
stager and publisher bound this one-release compatibility set to 1,536
dependencies, 64 MiB per file, and 512 MiB total, and refuse a missing or
byte-divergent collision. The October 7 nineteen-root Code UI closure has
1,045 reachable prior assets (55 per surface), 3,572 resolved edges,
914,196 reference candidates and 63,525,507 dependency bytes. The former
1,024-file ceiling refused a successor to that valid deployed release.
The edge, candidate, byte, path and collision limits remain independent.
The September 5 measured split bundle contains 525
reachable prior assets across 15 surfaces (35 per surface), totaling
43,199,809 bytes. The former global 256-file ceiling could not publish a
successor to that valid deployed bundle. Each served path still counts even
when another surface serves identical bytes. Quoted text, escaped/backslash
strings, non-ASCII literals, traversal
candidates, and other strings that do not resolve to an existing regular file
inside that surface are soft-ignored. Each distinct resolved target from one
referrer counts once against the finite graph limit (5,632 after the October 15
measurement below); another referrer or
served surface contributes its own edges. All raw quoted/CSS matches still
consume the independent candidate limit. The October 8 sealed twenty-surface
Jobs release (`fc396c9a9abd`, archive SHA256
`962a790de9060deca5d54f295965f19a3797d39a620609a2bcc194efa6334452`) has
4,400 resolved occurrences but 3,700 distinct referrer/target edges, with
1,016,532 candidates, 1,200 reachable assets and 68,575,064 dependency bytes.
Its old occurrence counter exceeded the edge ceiling despite that complete
finite graph fitting the then-current limits. That repair made both actual parsers
deduplicate resolved targets within each referrer; it preserved the same reachable
assets and retained the then-current 4,096-edge, 1,536-dependency and byte ceilings. The older
edge measurements above and below remain historical occurrence counts. The
October 8 twenty-one-surface Pages V4 payload built from source
`85a22a03e0ffba96965dcc91e9e67cd971c163a9` (surfaces archive SHA256
`bcd35df7bf078675d52b06cc4fa86479351692a9bc5b9a288c316f13bf98f965`)
has 4,074 distinct referrer/target edges, 1,106,566 raw candidates, 1,323
reachable assets and 73,365,591 dependency bytes. Its candidate count exceeds
the former 1,048,576 ceiling. That October 8 repair used a finite
1,310,720-candidate ceiling, 18.45% above that measured graph; the other
independent limits remained unchanged by that candidate-bound repair.

The sealed October 8 twenty-two-root Permission V5 release
`9b56f32ff83125e1e9b3238318adefdefb58c4f9` (managed archive SHA256
`1d97f4d1cc2cb64d110a17e531d2d66a245e6fd3f7c64fdd1ef8527b159eebfe`)
has 4,708 distinct served-root/referrer/target edges, 1,452 reachable dependencies,
1,201,324 raw candidates and 78,259,401 dependency bytes. Its 946 reachable
referrers are each parsed once. The independent, read-only census verified all
22 live surface fingerprints and found every reachable asset in the checked
successor payload; identical bytes shared by surfaces still count separately.
The former 4,096-edge ceiling refuses this complete graph at its 4,097th edge.
The October 8 repair set both parsers to a finite 5,120-edge ceiling, 412 edges (8.75%)
above that measured set. Counting, path resolution and per-file verification are
unchanged; the 1,536-dependency, 1,310,720-candidate, 64 MiB per-file, 2 MiB index
and 512 MiB dependency-byte ceilings remain independent and unchanged. Both
parsers accepted 5,120 distinct edges and refused 5,121. The October 15
measurement below supersedes that ceiling; fixture-only replay retains both
the historical 5,120/5,121 and 4,096/4,097 boundaries. The sealed archive, historical limits and
refusal evidence remain preserved.

The September 5 read-only follow-up counted
527,332 quoted-reference candidates in the 15-surface live closure, with at
most 35,160 per surface, 525 dependencies, 1,005 resolved edges and 43,649,254
dependency bytes. This exceeded the former 524,288 search ceiling, which had
covered the 421,994-candidate pre-v3 monolith. That September repair used a
finite 1,048,576-candidate ceiling, aligned with the then-doubled dependency
allowance; this remains historical evidence rather than the current scan
ceiling. The October 15 measurement below supersedes the 1,310,720 boundary.
Fixture-only replay retains its 1,310,720/1,310,721 and the older
1,048,576/1,048,577 boundaries, including repeated references to one target. Dependency, edge, per-file,
total-byte, path and collision limits remain independent. Thus a client that fetched the prior HTML
immediately before exchange can still fetch its complete old asset graph
afterward.

Release tools may be updated from a separately committed and checked tooling
revision while an already verified application build retains its original
source commit. In that case, record the tooling commit, exact installed helper
hashes and preserved previous helper bytes in the release receipt. The app's
source/served-byte provenance continues to bind its actual application commit;
an operational tool update does not relabel or rebuild those application bytes.

The root-only stager is the canonical constructor for that full candidate. It
takes the canonical live `/var/www`, an exact release-bound `surfaces` payload,
and the exact release-bound stage path. It copies every non-managed passthrough
path with its type, mode, uid, gid, and bytes; removes the copied active
manifest; replaces exactly the 17 managed roots; and copies only the bounded
immediate-prior dependency closure above. It rejects links, special files,
nested mounts, unsafe modes or ownership, differing path collisions, a
Computer/NFT mismatch, concurrent live/payload changes, and any pre-existing
stage target. Before copying, it counts the common `surfaces/` archive root,
all 17 surface roots, and every descendant directory or regular file and
requires no more than 10,000 total entries and 1 GiB of regular-file bytes. It
repeats the same provenance-equivalent aggregate proof after adding the prior
compatibility closure, so neither the incoming payload nor the final archive
payload can exceed extraction bounds. Non-managed passthrough is deliberately
outside that managed-archive ceiling: those live bytes must be preserved
exactly, remain subject to the storage-health/free-space gate, and are never
placed in the surfaces-only archive. The rollback-critical publisher
deliberately retains its own self-contained compatibility verifier rather than
importing a mutable runtime module. `npm run check:ui-ops` contract-tests the
two implementations by passing
a stager-built candidate through every publisher pre-exchange proof, as well as
testing stale-asset omission, collision rejection, and link rejection.
The Boost, DNS and Publish cutovers preserve rollback safety across the
surface-count boundaries: active or rollback manifests created before Boost may
verify with the legacy 14-surface set only when `/var/www/proofofwork-boost` is
absent, manifests created before DNS may verify with the legacy 15-surface set
only when `/var/www/proofofwork-dns` is absent, and pre-Publish manifests may
verify with the legacy 16-surface set only when `/var/www/proofofwork-publish`
is absent. New candidates, active releases after Publish publication, and any
manifest with Publish evidence remain 17-surface strict.

For an approved capacity-constrained release, the stager accepts
`--deduplicate-managed-files`. It hardlinks identical regular files only within
the newly constructed candidate's managed surfaces, including the immediate
prior compatibility closure. Mode, uid, gid, xattrs and bytes must match;
aliases adopt the first candidate copy's timestamp. Source, live, passthrough
and other rollback roots retain independent inodes. All ordinary path/metadata/
byte provenance checks still run. Archive such a candidate with
`tar --hard-dereference` so the retained archive contains independent regular
members and remains portable. Recalculate peak and final allocated bytes from
the actual artifacts before staging; preserve the 10 GiB production floor plus
a growth reserve throughout transfer, staging and provenance verification.

The audit-5 approval uses the reviewed, release-bound helpers in `deploy/audit5/`
to implement this sequence under the UI host's measured capacity. They are
one-audit operational tools, not scheduled jobs or permission for later repairs.
The UI capacity gate holds the existing deployment lock while reading both
trees and the installed stager's bounded prior-asset parser. It models the
initial live-tree copy, each old-surface removal and complete incoming copy,
internal deduplication, and each prior-compatibility copy before deduplication.
It credits removal only for the logical contribution of a proven singly-linked
old regular inode; shared inodes, old metadata and preallocation remain charged.
Each copy includes allocation rounding and per-entry metadata, and deduplication
requires matching bytes, mode, uid, gid and xattrs. Input identity, link counts,
sizes, timestamps and allocated blocks must remain stable through the read-only
inspection. The gate checks its largest phase against fresh free space while
preserving the 10 GiB floor plus 64 MiB reserve. This does not preapprove later
archive or source-upload capacity: those gates still use the completed candidate,
the actual compressed archive allocation and the source's allocated size. The
phase collector loads only its exact reviewed stager hash; refresh that pin only
after reviewing the stager's copy ordering and rerunning the phase-bound tests.
Historical publisher approval pins remain unchanged.

The node stager accepts a SHA256-bound Git bundle and an exact clean commit,
installs dependencies with lifecycle scripts disabled, and reuses the unchanged
production publisher's hash-pinned recursive attestation. It leaves services and
the live checkout running. Private API/worker environments are captured
separately from identity-checked running processes into new root-only `/run`
files; no environment file is sourced or secret printed. The launcher permits
only the declared shadow/bootstrap/gate commands and the four-record repair
scope. It drops to `powadmin` with no capabilities before invoking Node 24.
The shadow uses a fresh separate cache and verifies both PostgreSQL read-only
settings before importing the API. These settings constrain ordinary queries;
they are not a replacement for reviewing code or a dedicated SELECT-only role.
The creation-only safeguard acquires the existing backup lock, verifies its dump
and globals checksums and recovery table of contents, and performs no retention.
An isolated restore verification and fresh safeguard must pass before repairs.
Keep the exact release receipts and interrupted-job evidence in audit 5. Never
reuse a partly populated job directory or infer that an interrupted job passed.

Keep lengthy release gates outside the stopped-writer window. After the approved
repair invariants and necessary bootstrap pass, a verified compatible existing
release can resume service while unchanged endpoint contracts are audited by
candidate scripts through loopback 8081. Record both the script commit and the
served commit: this does not prove a changed candidate endpoint. Those changes
still require their own isolated candidate verification and production checks.
The audit-5 unit controller accepts only loopback 18081 or 8081 for gates. It
requires normal process exit, rejects a log at its file-size limit, and parses
the complete strict parity result; a systemd stop reported as successful is
not a passed gate. Parity evidence has a bounded 128 MiB allowance because its
full report includes historical replay details. Original truncated or interrupted
attempts remain evidence. Do not extend public downtime to collect long reports.

For new incident gates, retain normal-exit evidence before systemd collects the
transient unit; `Type=oneshot` with `RemainAfterExit=yes` can preserve a completed
gate's invocation and exit status. Socket units do not expose a service PID:
verify their inactive state and absent listeners separately. After application
shutdown, allow a bounded read-only wait for PostgreSQL connections to drain
before requiring zero sessions. A persistent connection still refuses exchange;
record only identifying metadata and restore the verified application instead
of terminating an unknown session. A retry must bind the failed pre-exchange
receipt and prove the original release inodes, runtime hashes and absent
exchange markers before proceeding.

The following is the exact no-Node-on-UI-host release procedure. Run the first
block on the trusted build host only after the approved release is committed.
It creates a fresh detached checkout, installs the lockfile without lifecycle
scripts, keeps every build output outside that checkout, builds all 16 primary
surfaces, and copies Computer as NFT. Do not build from the working tree or
reuse a prior `dist` directory.

```bash
set -Eeuo pipefail
umask 077

repository=/home/sixer/ProofOfWork.Me
release_commit="$(git -C "${repository}" rev-parse HEAD)"
git -C "${repository}" cat-file -e "${release_commit}^{commit}"
release_id="${release_commit:0:12}-$(date -u +%Y%m%dT%H%M%SZ)"
build_root="$(mktemp -d /tmp/proofofwork-ui-release.XXXXXXXXXX)"
source_name="proofofwork-ui-source-${release_id}"
payload_name="proofofwork-ui-surfaces-${release_id}"
source_checkout="${build_root}/${source_name}"
surfaces_root="${build_root}/${payload_name}/surfaces"
build_home="${build_root}/build-home"

git clone --quiet --no-hardlinks --no-local "${repository}" "${source_checkout}"
git -C "${source_checkout}" checkout --quiet --detach "${release_commit}"
test "$(git -C "${source_checkout}" rev-parse HEAD)" = "${release_commit}"
install -d -m 0700 "${build_home}"
install -d -m 0755 "${surfaces_root}"

(
  cd "${source_checkout}"
  /usr/bin/env -i HOME="${build_home}" PATH=/usr/bin:/bin LANG=C.UTF-8 \
    /usr/bin/npm ci --ignore-scripts --no-audit --no-fund
)
test -z "$(git -C "${source_checkout}" status --porcelain --untracked-files=all)"

build_surface() {
  local surface="$1"
  local api_origin="$2"
  local route_switch="${3:-}"
  if [[ -n "${route_switch}" ]]; then
    (
      cd "${source_checkout}"
      /usr/bin/env -i HOME="${build_home}" PATH=/usr/bin:/bin LANG=C.UTF-8 \
        VITE_POW_API_BASE="${api_origin}" "${route_switch}=1" \
        /usr/bin/npm run build -- \
          --outDir "${surfaces_root}/${surface}" --emptyOutDir
    )
  else
    (
      cd "${source_checkout}"
      /usr/bin/env -i HOME="${build_home}" PATH=/usr/bin:/bin LANG=C.UTF-8 \
        VITE_POW_API_BASE="${api_origin}" \
        /usr/bin/npm run build -- \
          --outDir "${surfaces_root}/${surface}" --emptyOutDir
    )
  fi
}

build_surface landing https://www.proofofwork.me VITE_LANDING_ONLY
build_surface id https://id.proofofwork.me VITE_ID_LAUNCH_ONLY
build_surface dns https://dns.proofofwork.me VITE_DNS_LAUNCH_ONLY
build_surface computer https://computer.proofofwork.me
build_surface desktop https://desktop.proofofwork.me VITE_DESKTOP_ONLY
build_surface browser https://browser.proofofwork.me VITE_BROWSER_ONLY
build_surface boost https://boost.proofofwork.me VITE_BOOST_ONLY
build_surface publish https://publish.proofofwork.me VITE_PUBLISH_ONLY
build_surface marketplace https://amo.proofofwork.me VITE_MARKETPLACE_ONLY
build_surface token https://credit.proofofwork.me VITE_TOKEN_ONLY
build_surface wallet https://wallet.proofofwork.me VITE_WALLET_ONLY
build_surface work https://work.proofofwork.me VITE_WORK_TOKEN_ONLY
build_surface infinity https://infinity.proofofwork.me VITE_INFINITY_ONLY
build_surface inception https://inception.proofofwork.me VITE_INCEPTION_ONLY
build_surface activity https://log.proofofwork.me VITE_LOG_ONLY
build_surface growth https://growth.proofofwork.me VITE_GROWTH_ONLY
cp --archive -- "${surfaces_root}/computer" "${surfaces_root}/nft"

find "${build_root}/${payload_name}" -type d -exec chmod 0755 {} +
find "${build_root}/${payload_name}" -type f -exec chmod 0644 {} +
chmod --recursive go-w "${source_checkout}"
test -z "$(git -C "${source_checkout}" status --porcelain --untracked-files=all)"

source_bundle="/tmp/${source_name}.tgz"
payload_bundle="/tmp/${payload_name}.tgz"
tar --create --gzip --file "${source_bundle}" \
  --directory "${build_root}" "${source_name}"
tar --create --gzip --file "${payload_bundle}" \
  --directory "${build_root}" "${payload_name}"
source_sha256="$(sha256sum --binary -- "${source_bundle}")"
source_sha256="${source_sha256%% *}"
payload_sha256="$(sha256sum --binary -- "${payload_bundle}")"
payload_sha256="${payload_sha256%% *}"
printf '%s  %s\n' "${source_sha256}" "$(basename -- "${source_bundle}")" \
  >"${source_bundle}.sha256"
printf '%s  %s\n' "${payload_sha256}" "$(basename -- "${payload_bundle}")" \
  >"${payload_bundle}.sha256"
printf 'release_id=%s\nrelease_commit=%s\n' "${release_id}" "${release_commit}"
```

Transfer those two bundles and their checksum sidecars to the UI VPS. Preserve
links in the source archive: `node_modules` may legitimately contain package
links, while the surfaces payload must contain no links. On the UI VPS, set the
two printed values literally and install the bundles into their exact paths.
Extraction with `--no-same-owner` is intentional: every staged source and
surface byte becomes root-owned on the UI host.

```bash
ui_vps=root@77.42.91.106
ssh "${ui_vps}" \
  'install -d -o root -g root -m 0700 /var/tmp/proofofwork-deploy'
scp "${source_bundle}" "${source_bundle}.sha256" \
  "${payload_bundle}" "${payload_bundle}.sha256" \
  "${ui_vps}:/var/tmp/proofofwork-deploy/"
```

```bash
set -Eeuo pipefail
umask 077

release_id=PASTE_THE_PRINTED_RELEASE_ID
release_commit=PASTE_THE_FULL_PRINTED_COMMIT
deploy_root=/var/tmp/proofofwork-deploy
source_name="proofofwork-ui-source-${release_id}"
payload_name="proofofwork-ui-surfaces-${release_id}"
source_bundle="${deploy_root}/${source_name}.tgz"
payload_bundle="${deploy_root}/${payload_name}.tgz"
source_checkout="${deploy_root}/${source_name}"
surfaces_root="${deploy_root}/${payload_name}/surfaces"
stage_root="${deploy_root}/proofofwork-www-stage-${release_id}"

install -d -o root -g root -m 0700 "${deploy_root}"
cd "${deploy_root}"
sha256sum --check "${source_bundle}.sha256"
sha256sum --check "${payload_bundle}.sha256"
for destination in "${source_checkout}" "${deploy_root}/${payload_name}" "${stage_root}"; do
  if [[ -e "${destination}" || -L "${destination}" ]]; then
    echo "Refusing to reuse release path: ${destination}" >&2
    exit 1
  fi
done

source_extract="$(mktemp -d "${deploy_root}/.source-${release_id}.XXXXXXXXXX")"
payload_extract="$(mktemp -d "${deploy_root}/.surfaces-${release_id}.XXXXXXXXXX")"
tar --extract --gzip --no-same-owner --same-permissions \
  --file "${source_bundle}" --directory "${source_extract}"
tar --extract --gzip --no-same-owner --same-permissions \
  --file "${payload_bundle}" --directory "${payload_extract}"
test "$(find "${source_extract}" -mindepth 1 -maxdepth 1 -printf '%f\n')" = \
  "${source_name}"
test "$(find "${payload_extract}" -mindepth 1 -maxdepth 1 -printf '%f\n')" = \
  "${payload_name}"
test -d "${source_extract}/${source_name}" &&
  test ! -L "${source_extract}/${source_name}"
test -d "${payload_extract}/${payload_name}" &&
  test ! -L "${payload_extract}/${payload_name}"
chown --recursive --no-dereference root:root "${source_extract}/${source_name}"
chown --recursive --no-dereference root:root "${payload_extract}/${payload_name}"
chmod --recursive go-w "${source_extract}/${source_name}"
chmod --recursive go-w "${payload_extract}/${payload_name}"
mv --no-target-directory "${source_extract}/${source_name}" "${source_checkout}"
mv --no-target-directory "${payload_extract}/${payload_name}" \
  "${deploy_root}/${payload_name}"
rmdir "${source_extract}" "${payload_extract}"
test "$(git -C "${source_checkout}" rev-parse HEAD)" = "${release_commit}"
test -z "$(git -C "${source_checkout}" status --porcelain --untracked-files=all)"
```

Before staging, `/usr/local/sbin/proofofwork-ui-release-provenance
verify-rollback` must pass and the rollback-parent directory must be empty. If
the historical root has no valid v3 or legacy evidence, stop here. Preserve an
invalid existing manifest with an exact checksum using the incident procedure
below, then execute the one-time legacy bytes-only bootstrap block; do not
invent a commit claim for mixed historical bytes. After `verify-rollback`
passes, construct the candidate and archive the candidate's exact 17 managed
roots, not the clean input payload:

```bash
set -Eeuo pipefail
umask 077

/usr/local/sbin/proofofwork-ui-storage-health
/usr/local/sbin/proofofwork-ui-release-provenance verify-rollback
if find /var/backups/proofofwork-ui/rollback-roots -mindepth 1 -maxdepth 1 \
  -name 'proofofwork-www-pre-*' -print -quit | grep -q .; then
  echo "Classify the retained rollback root before another publish." >&2
  exit 1
fi

/usr/local/sbin/proofofwork-ui-release-stage \
  --release-id "${release_id}" \
  --surfaces-root "${surfaces_root}" \
  --stage-root "${stage_root}"

archive_root=/var/backups/proofofwork-ui/releases
archive_name="proofofwork-ui-release-${release_id}.tgz"
archive_path="${archive_root}/${archive_name}"
checksum_path="${archive_path}.sha256"
provenance_path="${archive_path}.provenance"
if [[ ! -d "${archive_root}" || -L "${archive_root}" ||
  "$(realpath -e -- "${archive_root}")" != "${archive_root}" ||
  "$(stat --format=%u -- "${archive_root}")" != "${EUID}" ]] ||
  ((8#$(stat --format=%a -- "${archive_root}") & 07022)); then
  echo "The UI archive root must be canonical and owner-controlled." >&2
  exit 1
fi
/usr/bin/python3 -I -B /usr/local/sbin/proofofwork-ui-capacity check --path "${deploy_root}" \
  --additional-bytes 65536 --additional-inodes 4 --phase archive-payload-directory
archive_payload="$(mktemp -d "${deploy_root}/.archive-${release_id}.XXXXXXXXXX")"
install -d -o root -g root -m 0700 "${archive_payload}/surfaces"
for surface in activity browser boost computer desktop dns growth id inception infinity landing marketplace nft publish token wallet work; do
  /usr/bin/python3 -I -B /usr/local/sbin/proofofwork-ui-capacity check-copy \
    --source "${stage_root}/proofofwork-${surface}" \
    --path "${archive_payload}/surfaces" --phase "archive-copy-${surface}"
  cp --archive -- "${stage_root}/proofofwork-${surface}" \
    "${archive_payload}/surfaces/${surface}"
done

for evidence_path in "${archive_path}" "${checksum_path}" "${provenance_path}"; do
  if [[ -e "${evidence_path}" || -L "${evidence_path}" ]]; then
    echo "Refusing to overwrite release evidence: ${evidence_path}" >&2
    exit 1
  fi
done
/usr/bin/python3 -I -B /usr/local/sbin/proofofwork-ui-capacity check-pack \
  --source "${archive_payload}/surfaces" --path "${archive_root}" --phase managed-archive
archive_temporary="$(mktemp "${archive_root}/.${archive_name}.archive.XXXXXXXXXX")"
checksum_temporary="$(mktemp "${archive_root}/.${archive_name}.checksum.XXXXXXXXXX")"
published_archive=0
published_checksum=0
cleanup_unpublished_release() {
  if ((published_checksum == 1)) && [[ -e "${checksum_path}" ]] &&
    [[ "${checksum_path}" -ef "${checksum_temporary}" ]]; then
    rm -f -- "${checksum_path}"
  fi
  if ((published_archive == 1)) && [[ -e "${archive_path}" ]] &&
    [[ "${archive_path}" -ef "${archive_temporary}" ]]; then
    rm -f -- "${archive_path}"
  fi
  rm -f -- "${archive_temporary}" "${checksum_temporary}"
}
trap cleanup_unpublished_release EXIT

tar --sort=name --create --gzip --file "${archive_temporary}" \
  --directory "${archive_payload}" surfaces
chmod 0644 "${archive_temporary}"
archive_sha256="$(sha256sum --binary -- "${archive_temporary}")"
archive_sha256="${archive_sha256%% *}"
printf '%s  %s\n' "${archive_sha256}" "${archive_name}" \
  >"${checksum_temporary}"
chmod 0644 "${checksum_temporary}"
ln -- "${archive_temporary}" "${archive_path}"
published_archive=1
ln -- "${checksum_temporary}" "${checksum_path}"
published_checksum=1
published_archive=0
published_checksum=0
trap - EXIT
rm -f -- "${archive_temporary}" "${checksum_temporary}"
rm -rf -- "${archive_payload}"

/usr/local/sbin/proofofwork-ui-release-publish \
  --release-id "${release_id}" \
  --commit "${release_commit}" \
  --source-checkout "${source_checkout}" \
  --archive "${archive_path}"
/usr/local/sbin/proofofwork-ui-release-provenance verify
systemctl enable --now proofofwork-ui-release-provenance.timer \
  proofofwork-ui-release-prune.timer
```

The archive must be a gzip-compressed tar with exactly one top-level
`surfaces/` directory and exactly the 17 named surface directories beneath it;
it must not contain `/var/www` passthrough data or the active manifest. The v3
root manifest and archive-adjacent `.provenance` must be byte-equal and bind the
release id, full commit and tree, detached-source model, recursive
`node_modules` entry count/bytes/digest, archive name/digest/payload model, all
17 surface counts and mode-sensitive digests, Computer/NFT identity, and the
post-exchange deployment time. It is exact source-and-served-byte evidence, not
a claim that the build itself was reproducible.

Immediately after publication, run the following from a host outside the UI
VPS. It checksum-verifies the retained archive, requires the active and adjacent
provenance to be byte-equal, and byte-compares every archived regular file for
the public surfaces -- including the retained prior dependency closure -- with
its HTTPS response on all 16 canonical public surface hostnames. It separately
checks each public hostname root and the apex-to-`www` redirect. Do not classify
the rollback root or release scratch as removable until this is green.

```bash
set -Eeuo pipefail
umask 077

ui_vps=root@77.42.91.106
release_id=PASTE_THE_PUBLISHED_RELEASE_ID
archive_name="proofofwork-ui-release-${release_id}.tgz"
archive_path="/var/backups/proofofwork-ui/releases/${archive_name}"
smoke_root="$(mktemp -d /tmp/proofofwork-ui-smoke.XXXXXXXXXX)"
scp "${ui_vps}:${archive_path}" \
  "${ui_vps}:${archive_path}.sha256" \
  "${ui_vps}:${archive_path}.provenance" \
  "${ui_vps}:/var/www/.proofofwork-ui-release" \
  "${smoke_root}/"
(
  cd "${smoke_root}"
  sha256sum --check "${archive_name}.sha256"
)
cmp --silent -- "${smoke_root}/.proofofwork-ui-release" \
  "${smoke_root}/${archive_name}.provenance"

/usr/bin/python3 - "${smoke_root}/${archive_name}" <<'PY'
import sys
import tarfile
import urllib.parse
import urllib.request

archive = sys.argv[1]
hosts = {
    "activity": "log.proofofwork.me",
    "browser": "browser.proofofwork.me",
    "boost": "boost.proofofwork.me",
    "computer": "computer.proofofwork.me",
    "desktop": "desktop.proofofwork.me",
    "dns": "dns.proofofwork.me",
    "growth": "growth.proofofwork.me",
    "id": "id.proofofwork.me",
    "inception": "inception.proofofwork.me",
    "infinity": "infinity.proofofwork.me",
    "landing": "www.proofofwork.me",
    "marketplace": "amo.proofofwork.me",
    "publish": "publish.proofofwork.me",
    "token": "credit.proofofwork.me",
    "wallet": "wallet.proofofwork.me",
    "work": "work.proofofwork.me",
}
indices = {}
checked = 0
with tarfile.open(archive, "r:gz") as release:
    for member in release.getmembers():
        parts = member.name.split("/")
        if member.isdir():
            continue
        if not member.isfile() or len(parts) < 3 or parts[0] != "surfaces":
            raise SystemExit(f"unexpected archive member: {member.name}")
        surface = parts[1]
        if surface == "nft":
            continue
        if surface not in hosts:
            raise SystemExit(f"unexpected archive surface: {surface}")
        relative = "/".join(parts[2:])
        expected = release.extractfile(member).read()
        url = "https://{}/{}".format(
            hosts[surface], urllib.parse.quote(relative, safe="/"),
        )
        with urllib.request.urlopen(url, timeout=30) as response:
            actual = response.read()
        if actual != expected:
            raise SystemExit(f"served bytes differ: {url}")
        if relative == "index.html":
            indices[surface] = expected
        checked += 1

if set(indices) != set(hosts):
    raise SystemExit("one or more surface indices are missing")
for surface, host in hosts.items():
    with urllib.request.urlopen(f"https://{host}/", timeout=30) as response:
        if response.read() != indices[surface]:
            raise SystemExit(f"hostname root differs from index: {host}")
with urllib.request.urlopen("https://proofofwork.me/", timeout=30) as response:
    if response.geturl() != "https://www.proofofwork.me/":
        raise SystemExit("apex redirect target is incorrect")
    if response.read() != indices["landing"]:
        raise SystemExit("apex redirect did not serve the landing index")
print(f"ui_https_archive_smoke status=verified surfaces=15 files={checked}")
PY
```

Keep the source checkout, clean payload, transfer bundles, and their sidecars
through this external smoke and the agreed post-deploy soak. They are
release-bound scratch, not retained provenance. After the soak, either copy the
source bundle and checksum to approved off-host evidence or explicitly classify
that source snapshot as reconstructible; then remove only these exact
release-id paths. The release archive, checksum, adjacent provenance, active
manifest, incident evidence, and complete-root rollback are not scratch. The
rollback root needs the separate checksum/archive/classification/move workflow
described below before the next release.

Archive that exact compatibility-complete `surfaces/<surface>/...` payload
before publication. The retained assets are consequently part of the exact
archive and v3 surface digests; archive verification remains exact. Every
non-release path is preserved as evidence: the publisher compares path, type,
mode, uid, gid, and regular-file bytes between the staged and live roots before
it proceeds. It holds the shared deploy lock, runs the no-write
`verify-candidate` proof against the staged root, proves that the live root,
staged root, and rollback parent are on one filesystem with no nested mounts,
and fails closed unless the filesystem supports
`renameat2(RENAME_EXCHANGE)`. Before candidate verification and again
immediately before exchange, it also requires
the current live root to pass `verify-rollback` under that lock: either fully
verified v3 provenance or fully verified legacy bytes-only rollback evidence.
An unattributed, unknown, malformed, archive-drifted, provenance-drifted, or
surface-drifted current root is rejected without exchanging `/var/www`.
Publication is one atomic exchange of the complete `/var/www` directory;
Caddy configuration and service state do not change. Only after that exchange
does the publisher record `deployed_at` and active v3 provenance against the
now-live root, then verify it. Candidate verification never creates a root
manifest or archive-adjacent deployment claim, so any pre-exchange failure
leaves the same staged candidate retryable. Any post-exchange provenance,
verification, or durability failure derives rollback need from the pre-recorded
root inode identities and exchanges the complete prior root back. If that
failure happens after rollback preservation, cleanup returns the rejected
candidate to its release-bound stage path even when rollback verification or
parent durability fails, so the rollback name never labels the wrong bytes.

On success, the prior root is renamed to the exact release-bound path below
`/var/backups/proofofwork-ui/rollback-roots`. By default the publisher refuses a
new release while any `proofofwork-www-pre-*` root remains there. A scoped
approval may instead preserve existing roots in place: supply one
`--retain-rollback-root '<basename>:<manifest-sha256>:<complete-root-sha256>'`
for every existing root (maximum eight). The root-owned
`proofofwork-ui-retained-root.py` helper fingerprints every directory/file,
path, type, mode, uid, gid and file byte; the publisher rechecks that fingerprint
and archive-bound rollback provenance under the deployment lock. Missing,
extra, duplicated or changed classifications abort publication. Read-only
`POW_UI_RETAINED_ROOT=1` permits `verify`/`verify-rollback` on canonical retained
roots; it never permits recording new provenance there. No root is moved or
deleted by this option. Separate classification/move approval remains an
alternative after the soak; no automatic cleanup or timer may delete a root.
Scheduled UI release retention applies the approved two-archive window for
managed release archive triplets. When two or more complete-root rollbacks are
preserved, it verifies and protects each archive-bound v3 or legacy manifest
under the shared deploy lock, up to nine roots (eight explicitly retained roots
plus the new rollback). In dry-run mode it reports a warning for multiple roots;
in apply mode it refuses more than one complete-root rollback until the extra
roots are explicitly classified. Complete rollback roots themselves are not
deleted by this archive-retention service. A first
controlled publish from a legacy record leaves new v3 provenance live and the honest legacy
manifest with the complete prior root. Retention fails closed on a missing,
ambiguous, unsafe, unknown, malformed, or unverified rollback manifest.
The publisher's transactional verification ends when it reports
`status=published`. Immediately afterward, smoke every Caddy hostname, its
expected index, and both the new and retained prior asset graphs. A failure
first discovered by that external HTTP smoke is outside the publisher's active
trap and cannot be rolled back automatically. While holding the same deploy
lock, an operator must explicitly exchange the complete `/var/www` root with
the exact retained rollback root, verify prior provenance and HTTP service,
fsync both parents, and return the rejected root to its truthful release-bound
stage path. Never repair such a failure surface by surface.

The UI provenance `verify-candidate` command requires `--source-checkout` at
one canonical,
detached, recursively verified Git checkout staged below
`/var/tmp/proofofwork-deploy`; the supplied full 40- or 64-hex commit must equal
its HEAD. Ignored source paths are forbidden except below `node_modules/`; that
dependency tree is recursively bounded and bound by its path/type/mode/uid/gid/
content SHA-256, entry count, and byte count. Ignored Vite env/local files or
other build inputs fail closed. The recorder also requires one checksum-verified
managed archive containing only `surfaces/<surface>/...`. It rejects traversal,
links, special files, duplicates, unexpected paths, extraction-size excess,
mounted surface/source subtrees, and unsafe evidence or surface modes. It
compares every active surface's regular-file relative paths, bytes, modes, and
file count to the privately extracted archive without writing active evidence.
After the complete-root exchange, `record` repeats that proof against
`/var/www` and only then atomically records `proofofwork-ui-release-v3` with
a truthful deployment time. Production `record` refuses a staged root. This
separately co-attests the source commit, tree,
and dependency snapshot with the exact archive and served bytes; it does not by
itself prove deterministic build derivation from that source. Directory modes
are independently safety-validated; they are not part of the archive-to-live
surface digest comparison. The 15-minute verifier runs `verify-rollback` and
rehashes every active root and retained archive evidence, accepting strict v3
or the one-time strict legacy record. The internal `nft`
compatibility root is not a public hostname; when a release or rollback
manifest includes it, its file count and mode-sensitive tree SHA-256 must
exactly equal generic Computer during both record and verify. Do not label a
legacy, mixed-commit, or partially served UI as commit-bound; redeploy or
deliberately retire divergence.

If a pre-existing active manifest is invalid or describes bytes other than the
current live surfaces, preserve it before the legacy bootstrap. This is an
explicit incident-evidence action, not ordinary scratch cleanup. Stop the
provenance timer while classifying it, use the shared lock, publish an exact
copy and checksum without replacement, and only then unlink the live claim.
The following block refuses links, foreign ownership, unsafe modes, path
collisions, copy drift, and checksum drift:

```bash
set -Eeuo pipefail
umask 077

manifest_path=/var/www/.proofofwork-ui-release
incident_root=/var/backups/proofofwork-ui/incidents
deploy_lock=/run/proofofwork-ui/deploy.lock
incident_stamp="$(date -u +%Y%m%dT%H%M%SZ)"
incident_name="ui-manifest-invalid-${incident_stamp}"
incident_manifest="${incident_root}/${incident_name}"
incident_checksum="${incident_manifest}.sha256"

systemctl stop proofofwork-ui-release-provenance.timer \
  proofofwork-ui-release-provenance.service
if [[ -e "${incident_root}" || -L "${incident_root}" ]]; then
  if [[ ! -d "${incident_root}" || -L "${incident_root}" ||
    "$(realpath -e -- "${incident_root}")" != "${incident_root}" ||
    "$(stat --format=%u -- "${incident_root}")" != "${EUID}" ||
    "$(stat --format=%a -- "${incident_root}")" != "700" ]]; then
    echo "The UI incident root must be canonical and owner-controlled." >&2
    exit 1
  fi
else
  install -d -o root -g root -m 0700 "${incident_root}"
fi
if [[ ! -f "${deploy_lock}" || -L "${deploy_lock}" ||
  "$(realpath -e -- "${deploy_lock}")" != "${deploy_lock}" ||
  "$(stat --format=%u -- "${deploy_lock}")" != "${EUID}" ]] ||
  ((8#$(stat --format=%a -- "${deploy_lock}") & 07022)); then
  echo "The canonical UI deploy lock must already be installed." >&2
  exit 1
fi
for target in "${incident_manifest}" "${incident_checksum}"; do
  if [[ -e "${target}" || -L "${target}" ]]; then
    echo "Refusing to overwrite incident evidence: ${target}" >&2
    exit 1
  fi
done

validate_invalid_manifest() {
  if [[ ! -f "${manifest_path}" || -L "${manifest_path}" ||
    "$(realpath -e -- "${manifest_path}")" != "${manifest_path}" ||
    "$(stat --format=%u -- "${manifest_path}")" != "${EUID}" ]] ||
    ((8#$(stat --format=%a -- "${manifest_path}") & 07022)); then
    echo "The invalid manifest requires manual special-file classification." >&2
    return 1
  fi
}
validate_invalid_manifest
exec {deploy_lock_fd}<>"${deploy_lock}"
chmod 0600 "${deploy_lock}"
flock --exclusive "${deploy_lock_fd}"
validate_invalid_manifest
manifest_temporary="$(mktemp "${incident_root}/.${incident_name}.manifest.XXXXXXXXXX")"
checksum_temporary="$(mktemp "${incident_root}/.${incident_name}.checksum.XXXXXXXXXX")"
trap 'rm -f -- "${manifest_temporary}" "${checksum_temporary}"' EXIT
cp --archive --no-dereference -- "${manifest_path}" "${manifest_temporary}"
cmp --silent -- "${manifest_path}" "${manifest_temporary}"
manifest_sha256="$(sha256sum --binary -- "${manifest_temporary}")"
manifest_sha256="${manifest_sha256%% *}"
printf '%s  %s\n' "${manifest_sha256}" "${incident_name}" \
  >"${checksum_temporary}"
chmod 0600 "${checksum_temporary}"
ln -- "${manifest_temporary}" "${incident_manifest}"
ln -- "${checksum_temporary}" "${incident_checksum}"
cmp --silent -- "${manifest_path}" "${incident_manifest}"
(
  cd "${incident_root}"
  sha256sum --check "$(basename -- "${incident_checksum}")"
)
sync --file-system "${incident_manifest}"
unlink -- "${manifest_path}"
sync --file-system /var/www
trap - EXIT
rm -f -- "${manifest_temporary}" "${checksum_temporary}"
flock --unlock "${deploy_lock_fd}"
exec {deploy_lock_fd}>&-
```

Keep both release timers stopped until the strict legacy recorder,
`verify-rollback`, and the controlled v3 publish have succeeded; the publish
runbook enables them afterward. Never restore the invalid claim to the active
root; retain its incident copy and checksum.

A one-time mixed/historical live UI may be made rollback-capable without
inventing source provenance. `proofofwork-ui-rollback-evidence-v1` is explicitly
bytes-only: it claims only `scope=ui-surfaces-only`, the exact surface-file
bytes/modes model, recording time, one checksum-bound surfaces-only archive,
and each of the 14 exact file counts and mode-sensitive tree digests. It has no
release id, source commit, source tree, build, dependency, or deployment-time
claim. Its archive-adjacent `.provenance` must be byte-for-byte equal to the
root `.proofofwork-ui-release` manifest. Prepare it once, before the first
controlled v3 publish, using a unique allowlisted archive name:

```bash
set -Eeuo pipefail
umask 077

archive_root=/var/backups/proofofwork-ui/releases
archive_name=proofofwork-ui-release-legacy-bootstrap-YYYYMMDDTHHMMSSZ.tgz
archive_path="${archive_root}/${archive_name}"
checksum_path="${archive_path}.sha256"
provenance_path="${archive_path}.provenance"
manifest_path=/var/www/.proofofwork-ui-release
deploy_lock=/run/proofofwork-ui/deploy.lock

if [[ ! -d "${archive_root}" || -L "${archive_root}" ||
  "$(realpath -e -- "${archive_root}")" != "${archive_root}" ||
  "$(stat --format=%u -- "${archive_root}")" != "${EUID}" ]] ||
  ((8#$(stat --format=%a -- "${archive_root}") & 07022)); then
  echo "The UI archive root must be canonical and owner-controlled." >&2
  exit 1
fi
if [[ ! -f "${deploy_lock}" || -L "${deploy_lock}" ||
  "$(realpath -e -- "${deploy_lock}")" != "${deploy_lock}" ||
  "$(stat --format=%u -- "${deploy_lock}")" != "${EUID}" ]]; then
  echo "The canonical UI deploy lock must already be installed." >&2
  exit 1
fi
exec {deploy_lock_fd}<>"${deploy_lock}"
chmod 0600 "${deploy_lock}"
flock --exclusive "${deploy_lock_fd}"
export POW_UI_DEPLOY_LOCK_FD="${deploy_lock_fd}"

if [[ -e "${manifest_path}" || -L "${manifest_path}" ]]; then
  echo "Classify and protect the existing UI manifest before bootstrap." >&2
  exit 1
fi
for evidence_path in "${archive_path}" "${checksum_path}" "${provenance_path}"; do
  if [[ -e "${evidence_path}" || -L "${evidence_path}" ]]; then
    echo "Refusing to overwrite existing rollback evidence: ${evidence_path}" >&2
    exit 1
  fi
done

/usr/bin/python3 -I -B /usr/local/sbin/proofofwork-ui-capacity check --path /var/tmp \
  --additional-bytes 65536 --additional-inodes 4 --phase rollback-payload-directory
payload_root="$(mktemp --directory /var/tmp/proofofwork-ui-rollback-evidence.XXXXXXXXXX)"
payload_identity="$(stat --format='%d:%i' -- "${payload_root}")"
install -d -o root -g root -m 0700 "${payload_root}/surfaces"
for surface in activity browser boost computer desktop growth id inception infinity landing marketplace nft token wallet work; do
  /usr/bin/python3 -I -B /usr/local/sbin/proofofwork-ui-capacity check-copy \
    --source "/var/www/proofofwork-${surface}" \
    --path "${payload_root}/surfaces" --phase "rollback-copy-${surface}"
  cp --archive -- "/var/www/proofofwork-${surface}" "${payload_root}/surfaces/${surface}"
done

/usr/bin/python3 -I -B /usr/local/sbin/proofofwork-ui-capacity check-pack \
  --source "${payload_root}/surfaces" --path "${archive_root}" --phase rollback-archive
archive_temporary="$(mktemp "${archive_root}/.${archive_name}.archive.XXXXXXXXXX")"
checksum_temporary="$(mktemp "${archive_root}/.${archive_name}.checksum.XXXXXXXXXX")"
published_archive=0
published_checksum=0
cleanup_unpublished_bootstrap() {
  if ((published_checksum == 1)) && [[ -e "${checksum_path}" ]] &&
    [[ "${checksum_path}" -ef "${checksum_temporary}" ]]; then
    rm -f -- "${checksum_path}"
  fi
  if ((published_archive == 1)) && [[ -e "${archive_path}" ]] &&
    [[ "${archive_path}" -ef "${archive_temporary}" ]]; then
    rm -f -- "${archive_path}"
  fi
  rm -f -- "${archive_temporary}" "${checksum_temporary}"
}
trap cleanup_unpublished_bootstrap EXIT

tar --create --gzip --file "${archive_temporary}" \
  --directory "${payload_root}" surfaces
chmod 0644 "${archive_temporary}"
archive_sha256="$(sha256sum --binary -- "${archive_temporary}")"
archive_sha256="${archive_sha256%% *}"
printf '%s  %s\n' "${archive_sha256}" "${archive_name}" \
  >"${checksum_temporary}"
chmod 0644 "${checksum_temporary}"

ln -- "${archive_temporary}" "${archive_path}"
published_archive=1
ln -- "${checksum_temporary}" "${checksum_path}"
published_checksum=1
# From this point forward, the recorder may commit manifest/provenance evidence.
# Preserve the published archive/checksum on every later failure; the trap now
# removes only their private temporary hard-link names.
published_archive=0
published_checksum=0

/usr/local/sbin/proofofwork-ui-release-provenance \
  record-rollback-evidence --archive "${archive_path}"
/usr/local/sbin/proofofwork-ui-release-provenance verify-rollback
trap - EXIT
rm -f -- "${archive_temporary}" "${checksum_temporary}"
if [[ "${payload_root}" != /var/tmp/proofofwork-ui-rollback-evidence.* ||
  ! -d "${payload_root}" || -L "${payload_root}" ||
  "$(realpath -e -- "${payload_root}")" != "${payload_root}" ||
  "$(stat --format='%d:%i' -- "${payload_root}")" != "${payload_identity}" ||
  "$(stat --format=%u -- "${payload_root}")" != "${EUID}" ||
  "$(stat --format=%a -- "${payload_root}")" != "700" ]]; then
  echo "Retaining unclassified legacy-bootstrap payload root: ${payload_root}" >&2
  exit 1
fi
/usr/bin/rm --recursive --force --one-file-system -- "${payload_root}"
if [[ -e "${payload_root}" || -L "${payload_root}" ]]; then
  echo "Legacy-bootstrap payload root cleanup was incomplete: ${payload_root}" >&2
  exit 1
fi
sync --file-system /var/tmp
printf 'ui_legacy_bootstrap_scratch status=removed path=%s\n' "${payload_root}"
```

The recorder acquires the shared UI deployment lock, requires the UI and
archive roots to be canonical and owner-controlled, validates and privately
extracts the exact surfaces-only archive, checks the checksum, file counts,
digests, NFT alias, and live bytes twice, and refuses to overwrite either an
existing root manifest or archive evidence. The preparation example also
preflights the archive, checksum, and adjacent provenance names before running
tar, builds into private temporary files, and publishes the archive/checksum
with no-replace hard links; a collision cannot truncate prior evidence. Once
both final names are published, every later recorder or verification failure
preserves them and any committed manifest/provenance for explicit operator
classification; only the private temporary hard-link names are cleaned. After
the recorded manifest, adjacent provenance, archive, and checksum all verify,
the example proves the exact private payload-root device/inode, canonical path,
ownership, and mode, removes only that one filesystem, and proves the scratch
path is absent. A divergent root is retained for explicit classification rather
than deleted. If `.proofofwork-ui-release` already exists but is invalid,
noncanonical, or does not describe the current bytes, first checksum it and
move it into approved protected incident/release evidence under explicit
operator approval. Never silently delete or overwrite that historical record
to make bootstrap recording pass.

Production Ubuntu uses Apport, not `systemd-coredump`. Install
`coredump-disable-sysctl.conf` as
`/etc/sysctl.d/99-proofofwork-disable-coredumps.conf`,
`apport-disable.conf` as `/etc/default/apport`, and `apport-hardening.conf`
as `/etc/systemd/system/apport.service.d/hardening.conf`. Stop/disable
`apport.service`, reload unit metadata, and apply only the reviewed
`kernel.core_pattern=|/bin/false` setting. Existing crash evidence stays intact;
an application or Caddy restart is unnecessary for this control. Do not install a
`systemd-coredump` storage override and assume it controls the active handler.
After installing any units, run `systemctl daemon-reload`, restart the affected
services, enable both timers, and verify effective `LimitNOFILE`, `LimitCORE`,
mount requirements, timer schedules, journal limits, and `kernel.core_pattern`.
If these values drift in production, restore them from `deploy/` before trusting
route-level health checks.

Ledger snapshot repairs must keep the row as one complete data plane. A
current summary row should carry `summaryPayloads`, a current or preserved
`activityPayload`, row-level consistency checks, and an
`indexed_through_block` that includes block-scan rows even when a block has no
new ProofOfWork transactions. Database summary readers should expose the
row-level consistency object on returned summary payloads and nested
`floor`/`workFloor` objects so `/api/v1/work-floor`, Growth, AMO, and
`/api/v1/consistency` cannot mix current top-level totals with stale embedded
tip checks.

`indexer:parity` compares the database read model with confirmed canonical
history. Confirmed event coverage should be measured against confirmed
canonical activity; pending canonical activity and pending database rows are
mempool visibility, not a confirmed-history deficit. The parity report should
still surface pending counts so mempool pressure remains visible without
blocking a healthy confirmed ledger.

Production regression gates after the July 2026 index recovery are
`npm run check:work-precision`, `npm run check:bond-exact-arithmetic`,
`npm run check:incb-range-replay-witness`,
`npm run check:index-recovery-behavior`, `npm run check:live-data`,
`npm run check:work-participant-regression`, `npm run audit:ledger`,
`npm run audit:computer-events`, `npm run indexer:parity`,
`npm run check:mail-regressions`, and both marketplace regression modes. A healthy
run has `missingLogEvents: []`, populated event participant/ref search indexes,
matching WORK/Growth/summary snapshot ids, searchable known regression txids,
pending rows limited to mempool visibility, and marketplace summaries containing
every confirmed sealed WORK listing present in the full token payload.
`indexer:parity` is a heavyweight database gate, not a public request-path task.
Production worker parity may be disabled during normal hot-loop operation so
block catch-up and public API latency stay healthy; run parity manually during
quiet hardening windows or before database read-surface changes that need full
canonical/database comparison.
Production shipping must also verify the exact changed public outputs against
first-party full-node or confirmed tx truth before deploy. Proof-index
PostgreSQL tables are derived read models for speed; stale rows, stale zeros,
and unclosed sale-ticket projections must be repaired or bypassed when they
disagree with confirmed chain state.

The Audit 17 writer hardening preserves raw transaction evidence when a rebuild
invalidates `canonicalBlockScan`; invalidating a scan marker must not erase the
transaction bytes. Confirmed event writes inherit the persisted parent transaction
time, and INCB decimal display aliases derive from their exact Q8 integers without
changing issuance. Commit `07929dd3c6e422fa1955c6cbf07007330eca0519` was deployed to both VPS
environments and verified against Core on 2026-09-19. Historical repairs still
require separate before/after evidence; deployment alone does not close them.
The bounded controllers in `deploy/audit17/` preserve release rollback roots and
require Core proofs and transaction-rollback checks before projection repairs.
Implementation status and unresolved checks remain in the Audit 17 append-only record.

For math-touching releases, the local and production gates must prove exact
arithmetic before deployment and again after deployment. Protocol math is a
hard on-chain function, not presentation logic: balances, supply, floors,
issuance, listing terms, fees, canonical ordering, and network value must be
derived from explicit integer scales and replayable Core/indexer evidence.
No binary floating point, rounded display value, stale summary, inferred unit,
or unavailable oracle may publish a canonical result or mutate state. If another
operator cannot reproduce the result by running the Computer, its indexer, and
a full node, the release is not ready and the affected write/read path must
fail closed.

Production audits should follow the public app dependency order. Verify the
standalone surfaces first: Home, IDs, DNS, Desktop, Browser, AMO, Credit,
Wallet, WORK, Infinity, Inception, Log, and Growth. Audit `computer.proofofwork.me` last,
because it is the integrated shell over the same registry, mail/file, credit,
marketplace, WORK, Infinity, Inception, Log, and Growth read paths. The final Computer
audit should prove that standalone fixes still agree inside the combined shell.

The completed production rollout followed this shadow-first ladder. Future
database-backed surfaces should use the same pattern:

1. Backfill known ProofOfWork transactions into PostgreSQL.
2. Run the continuous worker so new confirmed events and dropped pending txs
   update the database read model.
3. Replay protocol projections from the database.
4. Compare database output with the current canonical ledger payloads for
   Registry, Log, Credits, WORK, AMO, and Growth.
5. Require `/api/v1/consistency`, `/api/v1/ledger-consistency`, and
   `npm run audit:ledger` to stay green with `missingLogEvents: []`.
6. Switch endpoints to database reads only after shadow output matches current
   chain-derived output, with canonical fallback left in place.

This replaces expensive repeated scans with indexed local reads while preserving
the existing rule: chain truth wins, database speed follows.

Production domains:

```text
www.proofofwork.me          -> canonical landing page
proofofwork.me              -> permanent redirect to https://www.proofofwork.me/
id.proofofwork.me           -> ID registry app
dns.proofofwork.me          -> ProofOfWork DNS .pow claim/search app
domain.proofofwork.me       -> redirect to https://dns.proofofwork.me/
domains.proofofwork.me      -> redirect to https://dns.proofofwork.me/
computer.proofofwork.me     -> full mail/computer app
desktop.proofofwork.me      -> public read-only file desktop
browser.proofofwork.me      -> public HTML browser by txid
boost.proofofwork.me        -> public Proof-ranked social feed
amo.proofofwork.me          -> canonical Autonomous Money Organization
marketplace.proofofwork.me  -> URI-preserving compatibility redirect to AMO
credit.proofofwork.me       -> standalone credit creation and mint app
token.proofofwork.me        -> permanent redirect to https://credit.proofofwork.me/
tokens.proofofwork.me       -> permanent redirect to https://credit.proofofwork.me/
wallet.proofofwork.me       -> standalone credit wallet, transfer, listing, delisting, and sale-history app
work.proofofwork.me         -> standalone WORK credit dashboard and mint page
infinity.proofofwork.me     -> standalone Infinity Bond / POWB market and bond composer
inception.proofofwork.me    -> standalone Inception Bond / INCB market and bond composer
log.proofofwork.me          -> public ProofOfWork Computer log
growth.proofofwork.me       -> public growth model dashboard
```

Public headers and footers should list every current app domain as they are added, so users can move between Home, IDs, DNS, Computer, Desktop, Browser, AMO, Credit, Wallet, WORK, Infinity, Inception, Log, and Growth from any production surface. Social links should include X, YouTube, and GitHub.

Each production domain proxies these paths to the ProofOfWork OP_RETURN API:

```text
/api/*
/health
```

This intentionally avoids depending on a separate `api.proofofwork.me` DNS record during Phase 1.

## Server

The API entrypoint is:

```text
server/proof-api.mjs
```

Run locally:

```bash
npm run proof-api
```

Default configuration:

```text
HOST=127.0.0.1
PORT=8081
MEMPOOL_BASE=http://127.0.0.1:8080
PENDING_MEMPOOL_BASE=http://127.0.0.1:8080
SLIPSTREAM_CLIENT_CODE=
BITCOIN_RPC_URL=
BITCOIN_RPC_USER=
BITCOIN_RPC_PASSWORD=
```

The default `MEMPOOL_BASE` is designed for the node server where mempool is already bound privately on localhost.

`PENDING_MEMPOOL_BASE` is optional. It exists because unconfirmed transactions are gossip, not canonical chain state. Two honest nodes can temporarily see different mempools. Production uses ProofOfWork-controlled node/indexer infrastructure for confirmed history and pending visibility.

Production raw transaction broadcasts use `MEMPOOL_BASE` through the first-party API. The browser sends only final signed transaction hex; wallet signing stays local and the API does not receive seed phrases, private keys, or unsigned wallet authority. Before submission the client verifies the signed transaction still has the intended inputs, outputs, values, and OP_RETURN payloads, then requires the API txid to match its locally decoded txid. The API validates browser origins, enforces per-client/global/concurrency limits, and requires an exact-tip canonical index for livenet broadcast admission.

Production transaction preparation also uses the first-party API for wallet UTXO reads, previous transaction hex, and listing-anchor outspend checks. These reads are public chain/indexer data needed to build PSBTs locally in the browser before UniSat signs. The API still never receives private keys, seed phrases, or unsigned wallet authority.

`BITCOIN_RPC_URL`, `BITCOIN_RPC_USER`, and `BITCOIN_RPC_PASSWORD` are server-only Bitcoin Core RPC settings. They are required for canonical livenet operation: the API uses them for exact transaction hydration, broadcast diagnostics, strict internal registry parity, and fail-closed `gettxout(..., true)` reconciliation of indexed ID listing anchors. A missing or uncertain RPC response must not preserve a possibly spent active listing. Bitcoin Core RPC must remain private and must not be exposed to browsers or public networks.

The API admits at most four concurrent `getrawtransaction` calls and queues at
most 64 more for five seconds. Queue overflow or expiry is a typed fail-closed
read failure. Only the explicit read-only RPC allowlist retries Bitcoin Core's
exact `Work queue depth exceeded` response, with three bounded attempts from
100 ms through one second; deterministic absence, broadcast diagnostics,
unknown methods, transport failures, and all other errors are never retried.
Raw transaction calls are not coalesced, so before/after canonical and mempool
samples remain distinct wire observations. These production bounds are pinned
as `BITCOIN_RPC_GETRAWTRANSACTION_MAX_IN_FLIGHT`,
`BITCOIN_RPC_GETRAWTRANSACTION_MAX_QUEUE`,
`BITCOIN_RPC_GETRAWTRANSACTION_QUEUE_WAIT_MS`,
`BITCOIN_RPC_BUSY_RETRIES`, `BITCOIN_RPC_BUSY_RETRY_BASE_MS`, and
`BITCOIN_RPC_BUSY_RETRY_MAX_MS` in the API drop-in.

`SLIPSTREAM_CLIENT_CODE` is optional legacy server-only configuration for MARA Slipstream submissions. `MARA_SLIPSTREAM_CLIENT_CODE` is accepted as an equivalent fallback environment variable, while ordinary production broadcasts prefer the ProofOfWork node broadcast path.

## Frontend API

Pages is an approved frontend product, documented in [`PAGES.md`](PAGES.md).
Its standalone hostname is `pages.proofofwork.me`, with local
`/?pages=1`, Computer `/?folder=pages`, and the focused `VITE_PAGES_ONLY=1`
build switch. It uses the existing first-party identity, Files, Browser
transaction, and Mail preparation/broadcast paths; HTML publication needs no
Pages API, database migration, new content carrier, registry fee, or extra
network-value lane. Static preview remains the default. Pages and the shared
standalone/Computer Browser allow explicit Run app for inline JavaScript and
in-memory app state in the existing opaque runner, without network, persistent
storage, wallet or parent signing authority. Imported or chain-loaded source
never auto-runs. Browser provides local tabs, txid/`.pow` address navigation,
back/forward, reload, expanded/fullscreen viewport and collapsed source/proof
inspectors. Navigation, tab/network changes and reload stop execution; history
re-verifies content rather than restoring app permission.

Pages publication stages the exact HTML into the current-origin Mail composer,
preserving an existing unsent Mail draft. Mail retains its exact transaction
review, confirmed funding and identity preflights, local signing, signed-intent
checks, and broadcast recovery. Confirmed output remains ordinary `pwm1:m`
HTML or a verified `pwm1:a` attachment. Preview or local authoring activity does
not create a chain event, and existing Mail/Files/WORK attribution is not added
again for Pages.

The additive root DNS page-link protocol uses `pwdns1:page1` owner
self-messages, separate from root registry/payment and child projections.
Existing `/api/v1/dns/:name?network=livenet` responses expose active, historical,
and pending page-link state with independent `pageLinkCoverage` and
`pageLinkAdmission`. Its discovery lane must cover every carrier, including
malformed carriers, from the pinned activation through the exact Core-verified
checkpoint. Root and page-link coverage must match before Browser resolution
or a local owner signing preflight can proceed; partial discovery cannot claim
an empty set. A set points to existing confirmed Browser-verifiable HTML and
a clear removes the route. Root payment addresses and registration/AMO fees
stay unchanged, and transfer/purchase replay invalidates prior epoch links.

`DNS_PAGE_LINK_ACTIVATION_HEIGHT = 970426` pins the approved mainnet opening.
The canonical predecessor at 970425 hash is
`00000000000000000001a22c08622961c9fc0a1b063510bf5fc9141577b77537`.
Production admission additionally requires complete independent Pages discovery
and API checkpoint contracts. Verify owner-wallet review boundaries and direct
Browser name reads; real signing remains a separate local wallet action.
The 546-proof owner self-payment is not a registry payment or additional
Growth/WORK value. Local task receipts never establish confirmed authority.

The additive child page-link lane uses `pwdns1:subpage1` and opens at 970499,
bound to exact Core predecessor 970498 /
`00000000000000000001683a72df9a22322b2117aab9a1b264c5284045702d51`.
The index reader pins that predecessor separately from root `page1`; complete
accepted root and `sub1` histories feed child replay. A link binds the current
root ownership event and original accepted child create tuple, each confirmed
in an earlier block. Resolver updates retain it; revoke/recreate and every root
transfer/purchase invalidate it. Child APIs expose original `childLifecycle`,
`createdAtBlock`, separate `subdomainPageLink*` collections/coverage/admission,
and a consistent child lookup `pageLink` alias. Target HTML is independently
verified and must be confirmed for name routing and transaction preparation.
Pages and Advanced DNS in DNS/Computer use the same chain records and local
signing preflights, without a second registry or duplicate economic lane.

All three additive DNS discovery lanes retain independently Core-proven
contiguous evidence across 25-second bounded read slices. Their service-private,
HMAC-authenticated block journals live under
`POW_API_CACHE_DIR/dns-verification-v1`, outside source and release directories.
Each block receipt includes exact lane events, block/parent hashes, descriptor
commitments and the rolling witness. A receipt is published by atomic rename
only after file fsync, then directory fsync; memory advances only after durable
success. The 0700 directory and 0600 authentication key/receipts belong to the API
user. This key authenticates this node's prior verification work; it is not a
wallet key, public proof, or permission to import third-party checkpoint claims.

Restart validates authentication, lane/network/activation/verifier identity,
contiguous witness history and byte bounds, then rebinds the recovered prefix to
Core and the unique canonical index anchor. Reorg recovery finds the common
prefix among retained authenticated block receipts and re-verifies the fork tail.
Partial progress never authorizes routing, empty namespaces or signing. Every
successful read still requires exact current checkpoint/rolling-witness closure
and the API closing Core fence. Pending data remains best effort and is never
stored as confirmed journal authority. API coverage progress exposes
`durableVerifiedThroughBlock` alongside target and verified heights.

Journals are bounded to 96 MiB per lane with a 64 MiB projection bound; they are
replaceable performance state, not canonical ledgers or historical audit files.
Keep the private key and receipts together across API restarts/deployments.
Missing keys, authentication failures, unsafe permissions, incompatible verifier
versions, and failed writes make the lane unavailable; do not silently accept or
regenerate authority. Preserve failed files for diagnosis before an explicitly
scoped cold rebuild. Verifier changes that invalidate saved evidence must bump
`verifierVersion` and deliberately rebuild. Existing cache temp pruning does not
recurse into this directory. Wallets, database schemas and protocol fees do not
change.

Single-flight background warm-up serializes each lane across different tips and
selects one eligible lane per turn in round-robin order. Productive bounded
catch-up uses a five-second gap; failures, no progress and completed turns retain
a sixty-second gap. DNS still derives full raw-block coverage and all protocol prevout commitments.
It requests Core block verbosity 3 to obtain undo prevouts in one bounded block
read, falling back to ordinary canonical transaction hydration when undo data is
missing. Unrelated verifier callers retain their original block/hydration path. Deployment must
complete all three lanes and verify Browser target bytes before release
completion; a second API restart must retain coverage and avoid a historical
Core rescan. [deploy/dns-verification/README.md](deploy/dns-verification/README.md)
defines the scoped durable-verification upgrade.

[deploy/browser-dns/README.md](deploy/browser-dns/README.md) governs the scoped
Browser/DNS runtime overlay: four exact existing sources plus three creation-only
helpers, source/dependency hashes, guarded gateway/worker/API drain, recoverable
backups, verified rollback and Search restoration. It preserves accepted
Audit31, Code, Jobs, Pages, Permission and content-tip overlays and changes no
database schema/data, configuration, indexer/worker source or live Git state.
The Browser/DNS UI release candidate requires V5 coverage of all 22 managed
surfaces, including Permission, and preserves prior release evidence. Runtime overlay source/hash provenance and the mandatory release
synchronization check remain separate from the node checkout's Git HEAD.

The additive child page-link lane uses `owner-signed-all-outputs-v1`: exact Core
raw spend bytes and ordered canonical prevouts support independent owner
signature verification. Active and signing-relevant pending client links bind
their exact signed carrier; local child signing requires every input to commit
all reviewed outputs. Historical root `page1` and child `sub1` admission remain
unchanged.

Local route and build support do not attest to a production rollout. The
original Pages V4 contract approved on 2026-10-08 extended 20 managed surfaces
to 21; that acceptance and older manifest families remain historical rollback
evidence. The Browser/DNS candidate must pass V5 coverage of all 22 surfaces. Verify DNS,
hosting, same-origin `/api/*`, serving security headers, the exact standalone
bundle, and Computer integration. Preserve every prior product and rollback
root unless a separately approved exact archival retirement passes its complete
recovery and preservation checks. [deploy/pages/README.md](deploy/pages/README.md)
governs the four-file API overlay and preserves accepted live runtime changes.

The user separately approved the five-root UI storage proposal on 2026-10-08,
SHA-256 `b7ec857468f3c425fa9bed1f366bf2313536913e3d62b18a8246ccd29f68f591`.
[The storage runbook](deploy/pages/UI_STORAGE.md) restricts it to complete,
independently verified off-host backups of the five named older rollback copies,
followed by retirement of only those duplicate root directories. The current UI,
immediate prior, sealed release archives, source and audit/transport/recovery
evidence stay on the host. Existing locks, timer masks, retention holds and
root/scratch/inode reserves remain enforced. Approval is not execution evidence;
only sealed export, restoration and retirement receipts establish completion.

The separate 2026-10-08 six-payload transport approval is SHA-256
`cba4fa57c76b3e958df7120dd82224eb8c7f813513747973c66623c1abbbc1cb`.
It covers only the extracted source/surface pairs for
`38ac6e2bff2a-20261003T190512Z`, `d5a8493119ba-20261003T222517Z`, and
`01ec4968caa9-20261007T150110Z`.
[The custody runbook](deploy/browser-dns/TRANSPORT_CUSTODY.md) preserves the
pre-dispatch checkpoint and records completed private backup, actual local
restoration, and the subsequent approved removal of exactly those six extracted
payload trees. Fourteen receipts account for all 26,702 entries; read-only host
postverification confirmed actual absence, eighteen preserved parent objects,
all five rollback roots, all ten deployment helpers, configuration, other
transport evidence, the persistent Audit28 hold and masked/inactive prune timers.
The normal deployment lock was acquirable before and after postverification.
Observed root availability increased by 1,595,817,984 bytes to 12,969,054,208;
this does not replace fresh admission for the following release. The original
public verification included the still-unactivated concurrent Permission hostname
and retained its TLS failure. Individual Browser, Computer, Pages and DNS HTTPS
probes confirmed the existing clean ABA release, while protected Caddy state
remained unchanged. At that dated storage handoff, Permission hostname activation
and that separate release's final release-sync gate had not yet passed; later
status is established by its own fresh release receipts. Terminal and independent
receipt-review hashes, all limitations, and custody provenance are recorded in the
runbook.

DNS subdomain self-messages use a dedicated complete discovery lane after the
protocol's pinned activation height. Registry-address Electrum history still
proves root state, while contiguous exact-checkpoint raw block transitions
discover every `pwdns1:sub1` carrier. Full serialized Core blocks, header and
transaction Merkle binding, BIP141 witness evidence, candidate descriptors,
and canonical input prevouts are verified using the same raw block witness as
the canonical index. Verified discovery retains Core-derived child evidence
through the last complete prefix. Every read rebinds that prefix hash to Core
and a unique canonical index anchor, verifies the new tail, and closes against
the exact index checkpoint. It never reconstructs cached authority from mutable
event rows. A reorg drops the prefix and rebuilds it. The compact immutable
block cache is bounded to 128 MiB, child projections to 64 MiB, and each catch-up
read to 25 seconds; pending discovery is best effort and bounded to 256 indexed
transactions. A retry can reuse verified blocks after a bounded catch-up fails.
Missing blocks,
descriptor mismatches, incomplete hydration, or unverifiable owner epochs close
subdomain admission instead of implying zero children. Pending child messages
are best-effort previews and cannot alter confirmed root or child resolution.

The versioned child parser/reducer lives in
`src/shared/protocol/dnsSubdomains.mjs` and is shared by API and browser writers.
Its neutral carrier admission adds no WORK state delta or additional fee
attribution. Existing companion Mail accounting remains independent. The DNS
API exposes separate child records/history, counts, ownership epochs, and
checkpoint-bound admission; root registration supply remains root-only.

The frontend reads app data and broadcasts signed transactions through the ProofOfWork API. Production builds set the explicit app-domain API base:

```bash
VITE_POW_API_BASE=https://computer.proofofwork.me npm run build
```

Without `VITE_POW_API_BASE`, the browser uses same-origin `/api/*`; it does not fall back to public mempool.space readers.

In local Vite development, `/api/*` is reserved for the local ProofOfWork API at
`http://127.0.0.1:8081`. Production API testing must use the explicit
`npm run dev:prod-api` mode, where `/test-api/*` proxies to production.

On `localhost` and `127.0.0.1`, shared app navigation uses local route flags instead of production domains:

```text
/?landing=1
/?id-launch=1
/?dns-launch=1
/
/?desktop=1
/?browser=1
/?marketplace=1
/?credit=1
/?wallet=1
/?work=1
/?infinity=1
/?inception=1
/?log=1
/?growth=1
```

Production builds:

```bash
VITE_LANDING_ONLY=1 VITE_POW_API_BASE=https://www.proofofwork.me npm run build
VITE_ID_LAUNCH_ONLY=1 VITE_POW_API_BASE=https://id.proofofwork.me npm run build
VITE_DNS_LAUNCH_ONLY=1 VITE_POW_API_BASE=https://dns.proofofwork.me npm run build
VITE_POW_API_BASE=https://computer.proofofwork.me npm run build
VITE_DESKTOP_ONLY=1 VITE_POW_API_BASE=https://desktop.proofofwork.me npm run build
VITE_BROWSER_ONLY=1 VITE_POW_API_BASE=https://browser.proofofwork.me npm run build
VITE_BOOST_ONLY=1 VITE_POW_API_BASE=https://boost.proofofwork.me npm run build
VITE_MARKETPLACE_ONLY=1 VITE_POW_API_BASE=https://amo.proofofwork.me npm run build
VITE_TOKEN_ONLY=1 VITE_POW_API_BASE=https://credit.proofofwork.me npm run build
VITE_WALLET_ONLY=1 VITE_POW_API_BASE=https://wallet.proofofwork.me npm run build
VITE_WORK_TOKEN_ONLY=1 VITE_POW_API_BASE=https://work.proofofwork.me npm run build
VITE_INFINITY_ONLY=1 VITE_POW_API_BASE=https://infinity.proofofwork.me npm run build
VITE_INCEPTION_ONLY=1 VITE_POW_API_BASE=https://inception.proofofwork.me npm run build
VITE_LOG_ONLY=1 VITE_POW_API_BASE=https://log.proofofwork.me npm run build
VITE_GROWTH_ONLY=1 VITE_POW_API_BASE=https://growth.proofofwork.me npm run build
```

Local deploy builds can leave generated artifacts such as `dist/`, `.vite/`,
and `.pow-api-cache/`. Treat them as rebuildable output/cache state. After
using the intended bundle, run `npm run hygiene:fix`, review the allowlisted
cleanup report, and run `npm run hygiene:check` before final staging or
committing. The exact cleanup boundary, protected history/evidence, generated
artifact policy, and commit trailers live in `REPOSITORY_HYGIENE.md`; do not
replace that narrow process with a broad ignored-file clean.

## Endpoints

```text
GET /health
GET /health/live
GET /api/v1/registry?network=livenet
GET /api/v1/log?network=livenet
GET /api/v1/ids?network=livenet
GET /api/v1/ids/:id?network=livenet
POST /api/v1/broadcast/tx
POST /api/v1/broadcast/slipstream
GET /api/v1/token?network=livenet&asset=:asset
GET /api/v1/token?network=livenet&address=:address&wallet=1
GET /api/v1/token-summary?network=livenet
GET /api/v1/token-history?network=livenet
GET /api/v1/work-floor?network=livenet
GET /api/v1/work-summary?network=livenet
GET /api/v1/marketplace-summary?network=livenet
GET /api/v1/infinity-summary?network=livenet
GET /api/v1/inception-summary?network=livenet
GET /api/v1/log-history?network=livenet
GET /api/v1/growth-summary?network=livenet
GET /api/v1/consistency?network=livenet
GET /api/v1/ledger-consistency?network=livenet
GET /api/v1/prices/btc-usd?network=livenet
GET /api/v1/address/:address/mail?network=livenet
GET /api/v1/address/:address/utxo?network=livenet
GET /api/v1/address/:address/txs/chain?network=livenet
GET /api/v1/address/:address/txs/chain/:cursor?network=livenet
GET /api/v1/tx/:txid?network=livenet
GET /api/v1/tx/:txid/status?network=livenet
GET /api/v1/tx/:txid/hex?network=livenet
GET /api/v1/tx/:txid/outspend/:vout?network=livenet
```

A wallet-scoped `/api/v1/token` reply (`wallet=1`) carries balances,
spendable capacities, listings and their checkpoint evidence. It omits the
`workAmoV5`, `workAmoV6`, `workAmoV8` and `workMarketplaceV4` status fields,
because computing them repeats the full WORK write-status check. Read that
status from `/api/v1/work-floor`. Other WORK-scoped `/api/v1/token` replies
still include it, and WORK broadcast admission is unchanged.

A public `/api/v1/token` read must name an asset, or a wallet with `address` and
`wallet=1`. A WORK read must also name a wallet that way, or send `fresh=1` and no
address. Otherwise it gets 400 `TOKEN_SCOPE_REQUIRED` with the routes to use. Only
the indexer's authenticated loopback read may still ask for every credit or for the
whole WORK ledger.

That indexer read can carry a whole ledger (about 80 MB for WORK in September 2026;
every credit was 330 MB on 2026-12-29). A public `fresh=1` WORK read is answered only
from the stored summary, about 1 MB, or gets a 503 to retry. Each API process serves
one read of either kind at a time. A request that
arrives while one is being built or sent gets 503 `FULL_TOKEN_READ_BUSY` with
`Retry-After: 30`, and a reply still downloading after 15 minutes is cut off.
A non-fresh read of this kind does not start the live WORK address scan, so it
may trail transactions the index has not recorded yet. Wallet reads and other
single-credit reads are not limited; prefer `/api/v1/token-summary` and
`/api/v1/token-history` for public data.

Unauthenticated confirmed-address requests use only the private local
mempool/electrs HTTP reader. They cannot trigger a full-history fallback. For
the canonical ID registry address, an authenticated loopback verifier request
can instead force the local Electrum/Bitcoin Core reader: it selects exactly
one 25-transaction page, resolves same-block order from canonical Core block
txids, strictly hydrates that page with complete canonical prevouts, and fails
closed on an unknown cursor, reorg, missing block member, or partial
transaction hydration. Arbitrary addresses cannot trigger this bounded
fallback. Pending entries are never promoted into the confirmed route, and no
public explorer is consulted.

`GET /api/v1/internal/id-registry-audit?network=livenet` is a separate
loopback-only, `x-pow-internal-verifier`-authenticated operations endpoint. It
must be called in production through the exact same numeric
`http://127.0.0.1:<port>` origin configured for both audit bases; do not use
`localhost`, because verifier-token transport must not depend on DNS. It
binds Electrum's header at the audited height to the exact Bitcoin Core tip,
fences two full Electrum registry-history samples, completely hydrates the
confirmed history, and proves Core-mempool membership for every pending member
Electrum observed. The pending fence also commits every observed txid to its
integer-second Core mempool admission time, so sampled membership changes and
same-txid eviction/reaccept churn with a changed admission second cannot
silently change pending audit order. Eviction and reacceptance of the same txid
within one Core second is indistinguishable from stability. Relational first-seen and UI observation
timestamps remain outside that parity claim. Pending visibility remains best
effort: this endpoint does not claim proof that Electrum observed the complete
Core mempool. It returns
exact confirmed coverage and the fenced pending observation together with the
same-tip registry projection.
The CLI performs the heavyweight transition-discovered Core replay once. Its
final protected fence keyset-streams the complete transition/relational history
into rolling fingerprints, rechecks the exact index scan snapshot, and then
resamples Core/Electrum history and pending-time commitments; it does not repeat
PWID block replay. The post-activation audit covers every physical `pwid1`
carrier and replay outcome in canonical position order, including multiple
carriers in one transaction and zero-payment invalid attempts. Pre-activation
ambiguity remains fail-closed.
The read projection retains every transition header, commitment, descriptor
and replay record in both full fences. The first Core replay keeps full state
preimages for every raw-PWID block. Other positive-candidate blocks omit only
six unused state preimages. The explicitly requested final relational fence
also omits those six preimages from non-boundary PWID blocks. The precision
activation boundary remains a full payload in both passes, and zero-candidate
blocks use the existing column envelope without accessing the payload. A
fence-only read cannot provide Core replay pages or replace the first replay.
This changes read materialization only, never persisted transition bytes or
protocol rules; it does not assert that PostgreSQL avoids every TOAST read.
Database timing and complete semantic acceptance within the existing bounded
runtime belong to the release audit; a smaller read result alone is not a
latency proof.
The two full raw-registry replay calls explicitly use the shared current-block
context after AMO activation when valid precision declaration pins are
configured. That context checks the preceding database
checkpoint against fresh Core, reads every current-block carrier in canonical
position order, and uses the complete opening accumulator and shared protocol
projection. It avoids reloading the historical transaction prefix for each
PWID block. Pre-activation, unconfigured precision, and other callers retain the
full historical context and declaration discovery.
At a configured precision activation, this audit path requires the persistent
Q16 latch and migration marker before projection; unavailable or mismatched
evidence refuses even if a legacy payload would otherwise match. Exact full
stored-payload parity, carrier positions, and final chain fences remain required.
Run `npm run check:id-audit` for the registry and current-context refusal checks.
It is intentionally unavailable through Caddy. `npm run audit:ids` combines
that coverage proof with all confirmed address pages and fails on any coverage
or registry-stat mismatch; report writing remains explicit opt-in.
For an explicitly configured coverage deadline above 300 seconds, the CLI uses
a dedicated numeric-loopback HTTP connection for only these two internal audit
routes. One absolute deadline covers headers and the complete JSON body, with
16 KiB headers and a 64 MiB response ceiling. Redirects are refused and the
verifier token stays on the configured origin. The default remains 300 seconds
and the maximum remains 600 seconds; public and other reads retain their
existing fetch transport. This avoids Node's separate five-minute fetch header
timer without extending the audit budget or relaxing any chain or replay fence.
Run `npm run check:id-audit-loopback` for the transport refusal fixtures.

The registry endpoint:

- Scans the canonical registry address.
- Paginates confirmed transaction history.
- Merges mempool transactions from local infrastructure and the pending fallback.
- Applies first-confirmed-wins.
- Keeps pending IDs visible but not routable.
- Exposes confirmed and pending ID marketplace events, including `list5`, `seal5`, `buy5`, and `delist5`.
- Exposes AMO sales data from valid `buy5` buyer-funded ID transfers: sale count and seller-price volume, split between confirmed canonical sales and pending mempool-visible sales. Legacy buy events remain replayable history but are not included in the public AMO metric.
- Scans the canonical DNS registry address for confirmed and pending `pwdns1:` records, including `.pow` registrations, resolver updates, transfers, listings, seals, delistings, and buyer-funded purchases.
- Exposes DNS, Credits, Bonds, and Boost AMO tabs over confirmed `.pow` records, confirmed credit creations, mints, transfers, holders, registries, active sale-ticket listings, settled credit sales, POWB/INCB hard-price bond sale-ticket books with Inception and Infinity sub-tabs, and active `pwb1:list5` Boost sale tickets. The POWB/INCB hard-price declaration source is `server/bond-hard-price-declaration.mjs`; `npm run build:bond-hard-price-declaration` emits its exact `pwm1:m:` commitment and `npm run prepare:bond-hard-price-declaration` emits the authority-input local-wallet signing draft.
- Exposes registry records, pending events, listings, and registry-specific activity.

The canonical livenet ledger payload:

- Is the shared source for `/api/v1/log`, `/api/v1/log-history`, `/api/v1/work-floor`, `/api/v1/growth-summary`, `/api/v1/infinity-summary`, `/api/v1/inception-summary`, `/api/v1/token`, `/api/v1/token-summary`, and `/api/v1/token-history`.
- Merges ID and DNS registry activity, discovered global Computer activity, seeded mail activity from app-derived addresses, canonical WORK state, canonical credit/token state, and staged protocol activity when enabled.
- Uses complete address history for configured mail-heavy Computer addresses, with paginated mempool/address reads as the faster path for the wider seed set. This prevents confirmed mail, Infinity Bond, or Inception Bond transactions from appearing in direct address search while missing from global Log and network value.
- Emits one `snapshotId`, source hashes, metrics, and consistency checks so WORK, Growth, Log, and credit/token history can prove they are reading the same confirmed state.
- Fresh summary reads must reject stale ledger fallbacks. A fresh WORK,
  Growth, Infinity, Inception, AMO, Log, or credit/token response must either
  build from current canonical/proof-index event data that covers the node tip
  within the configured lag, return a current checked ledger fallback that
  already covers that tip while deeper refresh continues, or fail closed instead
  of returning an older or lower snapshot as if it were refreshed.
- Carries live BTC/USD metadata (`btcUsd`, `btcUsdIndexedAt`, `usdSource`) on WORK/Growth responses. `actualValue.totalUsd` is current live USD from the first-party price endpoint, while `actualValue.modelTotalUsd` is the separate Growth model USD projection.
- Keeps pending records visible where useful, but only confirmed records affect canonical network value and the WORK floor.
- Treats new first-class products as ledger products, not isolated UI launches:
  each one needs canonical event parsing/replay, public Log visibility, Growth
  network-value and WORK-floor accounting when confirmed proof flow affects
  value, shared navigation, Explore Computer placement, product stats, protocol
  docs, contract checks, and production verification before launch is complete.
- Keeps live and frozen network value separate. Live network value is the active site value and WORK floor source. Frozen network value is the immutable confirmation-time audit stamp for WORK movement and fixed event components.
- Applies credit movement value only to canonical WORK. Other credits remain proof-flow only: confirmed proof payments, registry/mutation fees, sale payments, and marketplace flow can count, but their listing floors do not reprice network value.
- Counts cumulative WORK miner fees once per confirmed transaction id from complete full-node input value minus output value. This is historical Bitcoin blockspace/security expenditure, not platform revenue, retained reserves, or spendable backing.
- Values a valid recipient-matched same-transaction WORK attachment from the last confirmed green canonical live WORK summary at H-1, hash-bound to the exact previous block. Every transaction in the bond block is excluded. Multiple Inception bonds in one block share that raw H-1 summary identity, but each bond keeps its own transaction id and block index in the bound issuance checkpoint. That same persisted H-1 oracle fixes both INCB issuance and the attachment's frozen WORK movement value; the normal sequential WORK replay floor must not replace it. Confirmation fixes the resulting INCB balance, supply, and attached WORK proof value while the underlying WORK movement stays single-counted in global Growth/WORK value. Inception network value is fixed cumulative issuance value plus confirmed INCB sale volume, transfer fees, and marketplace mutation fees. Current or later WORK value never reprices INCB.
- Persists a compact confirmed-WORK-transfer valuation projection with each exact canonical summary. Public WORK token and transfer-history reads may overlay only rows already present in the indexed result, and only when projection snapshot id, height, and block hash match the eligible database summary and the current Bitcoin Core tip; otherwise they fail closed to the unprojected row rather than publish stale values.
- Rejects or avoids replacing a useful cached ledger with a worse confirmed-history payload when guarded counts regress.
- May serve a useful cached ledger for fast first paint only when summary projections also correct active sale-ticket listings against current node spend state; deep refresh continues in the background and must converge on confirmed chain truth.
- Replays WORK mint summaries from canonical mint events and treats pending WORK mints as availability pressure only. Pending mints can reduce available mint slots in the UI, but they do not change confirmed supply, holders, floor, or network value.
- Orders pending WORK mint candidates by lowercase txid. A fast supply-cap rejection is allowed only from exact-tip confirmed supply plus a complete, Bitcoin Core-current prefix of earlier candidates; otherwise the verifier falls back instead of guessing.
- Revalidates only Core-current accepted/provisional supply-capped pending WORK decisions that disagree with exact confirmed supply plus lowercase-txid candidate order. Core-absent database rows never consume a pending slot. Every pending protocol transaction carries a versioned WORK-inspection marker, so a persisted PWM envelope cannot hide a deferred WORK companion and every legacy row receives one bounded inspection pass. Existing rows record exact raw WORK-message count and a recovery-pending marker before the broad verifier runs; a one-time 30-second verifier window must succeed before that marker clears. Deferred and unresolved multi-mint transactions form conservative ordering barriers: the rotating recovery lane rechecks that transaction and every later WORK decision because neither a missing decision nor raw message count proves how many mints its registry payment can fund. An exact whole-transaction terminal-invalid marker resolves a fully inspected multi-mint transaction only when no valid persisted WORK projection coexists with it. Ordinary verified single-mint rows stop consuming verifier work. A resolved permanent-invalid mint removes any older volatile valid/supply-cap decision only when the raw transaction contains an actual WORK mint attempt, then records a terminal transaction marker without publishing a provisional invalid event. A Core-current pending protocol transaction likewise receives a separate terminal-invalid marker only after the verifier returns a nonempty, entirely invalid result; unresolved verifier failures remain unmarked and retry. The mempool writer locks the transaction row before atomically replacing the complete volatile WORK mint/audit set, while the canonical block scanner removes only volatile WORK mint/audit rows before storing confirmed truth. Confirmed block-backed rows are never rewritten by the mempool path.
- Core-only WORK marketplace replay uses the current exact-tip relational WORK state and a bounded 30-second verifier window rather than rebuilding the full external registry history. When that exact state proves a pending listing exceeds its seller's spendable balance, the verifier returns a specific invalid decision so the worker can terminalize it; non-exact or fallback balance state remains unresolved.
- Promotes pending WORK and credit listings into confirmed state through the shared credit payload, deduping by listing txid and sale-ticket outpoint so confirmation does not leave duplicate pending rows behind.
- Current relational token-state reads remove an active listing as soon as a valid pending or confirmed close event exists; dropped close events never suppress the listing. This keeps full token payloads and fresh summary projections on the same mempool lifecycle.
- Preserves sale-ticket seal metadata when WORK or credit listings promote from pending to confirmed state. Confirmed seal regressions are rejected so a refreshed payload cannot make a sealed listing look unsealed.
- Checks pending WORK and credit txids for liveness on fresh reads and prunes dropped pending transfers, listings, seals, delistings, and buys from pending overlays without changing confirmed history.
- Counts AMO network value from sale volume plus market mutation fees. Market mutation fees remain in AMO flow and are excluded from generic Computer event flow.
- Reports only valid AMO mutation fee/flow in the outward marketplace aliases.
  The pinned AMO V5 legacy-bootstrap carry is exposed separately through
  `workAmoV5LegacyBootstrap`, `legacyBootstrapMarketplaceCarrySats`,
  `legacyBootstrapSats`, `legacyBootstrapGrowthValueQ8`,
  `legacyBootstrapCreditFixedSats`, and
  `legacyBootstrapCreditFixedQ8`; it never masquerades as valid marketplace
  activity. Exact evidence mismatch makes the summary fail closed.

The consistency endpoints:

- `/api/v1/consistency`
- `/api/v1/ledger-consistency`

These expose the ledger checks used by `npm run audit:ledger`, including
`livenet-confirmed-history-present`, `token-definitions-cover-confirmed-mints`,
`work-floor-actual-total`, `growth-actual-total`, `growth-work-floor-total`,
`marketplace-mutation-fees-counted`,
`marketplace-value-includes-mutation-fees`,
`computer-event-flow-excludes-marketplace`, `ledger-covers-node-tip`,
`token-sales-logged`,
`seeded-mail-events-logged`, `seeded-infinity-bonds-logged`,
`seeded-inception-bonds-logged`, and
`inception-live-issuance-matches-incb-supply`. The audit also
checks that WORK/Growth live USD reconciles from `/api/v1/prices/btc-usd`.
`missingLogEvents` must stay empty for a green production ledger.

The log endpoint:

- Reads from the canonical livenet ledger payload for global Log and Log history.
- Starts from the canonical ID and DNS registries and all known ProofOfWork ID owner/receiver addresses.
- Crawls the ProofOfWork mail/file address graph by reading `pwm1:` transactions, discovering senders and recipients, and expanding until the configured safety cap.
- Supports server-backed search by address, confirmed ProofOfWork ID, txid, protocol kind, participant, token id, or app label against the same ledger-backed event set.
- Exposes a normalized read-only log feed for registrations, resolver/receiver updates, direct transfers, listings, seals, delistings, buyer-funded marketplace transfers, messages, replies, files, attachments, credit creations, credit mints, credit transfers, credit listings, and credit sales.
- Reports total indexed ProofOfWork protocol data bytes across all discovered app OP_RETURN payloads, including marketplace listing/seal/buy/delist records.

The Growth app:

- Reads the same canonical livenet ledger snapshot as WORK, Log, and credit/token history.
- Compares modeled ProofOfWork Computer network value to confirmed chain-derived value in proofs and USD.
- Auto-refreshes confirmed registry, log, file, marketplace, and Credit metrics while the page is visible.
- Treats each modeled product consistently: real input, usage rate, value assumption, fee elasticity, and blockspace accounting.
- Feeds the permanent WORK floor from live network value: `work_floor_sats = live_network_value_sats / 21,000,000 WORK`. Pending records are visible but do not change this canonical floor until confirmed.
- Uses the same first-party BTC/USD price endpoint and the same WORK floor payload as `work.proofofwork.me`, so Growth and WORK display matching proofs and live USD totals after refresh. Model USD remains available only as `modelTotalUsd`.

The credit endpoint:

- Scans `tokens@proofofwork.me` at `1L4xrDurN9VghknrbsSju2vQb6oXZe1Pbn` for credit creation records.
- Uses tx `7a8845f33823305fabd818b3a3e2f06a175b29bf55dd79a2f83365251a6d5d19` as the current ID record for the credit index.
- Reads confirmed and pending `pwt1:` records.
- Reconstructs credit definitions from `pwt1:create:<ticker>:<max-supply>:<mint-amount>:<mint-price-proofs>:<token-registry-address>` transactions that pay at least 546 proofs to `tokens@proofofwork.me` before OP_RETURN.
- Lets the credit creation UI accept either a raw ProofOfWork address or a confirmed ProofOfWork ID for the credit registry. The chain record stores the resolved ProofOfWork address so credit indexing does not depend on future ID receiver changes.
- Defines the credit id as the creation txid, allowing repeated tickers while keeping mints unambiguous.
- Reconstructs mints from `pwt1:mint:<token-create-txid>:<amount>` transactions found on each credit's own registry address.
- Requires mint payments to the credit registry before OP_RETURN at the owner-set mint price, with a 546-proof minimum for credit mint settings.
- Credits confirmed mint balances to the first input address.
- Reconstructs immutable legacy transfers from `pwt1:send:<token-create-txid>:<whole-amount>:<recipient-address>`, historical Q8 WORK transfers from `pwt1:send2:<canonical-work-token-id>:<amount-atoms>:<recipient-address>`, and post-activation Q16 WORK transfers from `pwt1:send3:<canonical-work-token-id>:<amount-subatoms>:<recipient-address>` transactions found on the credit registry address.
- Requires transfer payments of 546 proofs to the credit registry before OP_RETURN. Confirmed transfers debit the first input address and credit the recipient address; pending transfers are visibility only. Separate qualifying WORK-registry outputs remain valid; two or more same-era WORK transfers may instead use one exact `546 * transferCount` aggregate output before every funded transfer when all `pwt1:` records are those WORK transfers and every other protocol record is only an earlier `pwm1:` envelope.
- Approved mainnet message senders may attach canonical WORK to mail by combining normal mail recipient payments, `pwm1:` mail payloads, the exact aggregate WORK registry mutation payment, and one or more era-valid atomic `pwt1:send2`/`pwt1:send3` payloads in the same signed transaction. The output order keeps mail recipient parsing before the first `pwm1:` output and WORK transfer parsing after the registry payment before the first `pwt1:` output. Replay claims the physical aggregate output once and attributes exactly 546 proofs to each transfer.
- Reconstructs credit listings from `pwt1:list5:<sale-ticket-json-base64url>`, credit seals from `pwt1:seal5:<listing-txid>:<sealed-sale-ticket-json-base64url>`, delistings from `pwt1:delist5:<listing-txid>`, and buyer-funded purchases from `pwt1:buy5:<listing-txid>:<buyer-address>`.
- Credit listings reserve the seller's spendable balance, create a 546-proof seller-controlled sale-ticket output, and require the standard 546-proof credit registry mutation payment before OP_RETURN. Buys must spend the seller ticket, pay the seller the listed price plus ticket value, and pay the credit registry mutation fee.
- Active credit listings are filtered by sale-ticket outspend state. When Bitcoin Core RPC is configured, `gettxout` is the fast spend-state oracle and address-history scans are recovery context. If the ticket output is spent, the listing is closed even when a cached snapshot is otherwise stale; if the spend is a valid `buy5`, the event also appears as a credit sale.
- Credit listing seals are one-per-active-listing. A valid existing seal blocks duplicate seal attempts, while a newly confirmed listing promotion preserves the original seal and outspend state. Listing books may show pending seal rows as sealing status, but the Sealed tab/count means confirmed and buyable only; pending seals stay in All/Unsealed until confirmation.
- AMO active inventory must include every confirmed, unspent, buyable listing. Compact summary arrays remain bounded previews; the client automatically hydrates and verifies the complete cursor-paginated Core-reconciled book before publishing inventory counts, search, or sorting. Historical sealed-summary preservation is superseded by that complete-book contract.
- Credit market history merges active listings, closed listings, and settled sales into a paginated `market-log` view ordered by confirmation status, event time, and txid. It is not sorted by price or arbitrage.
- Confirmed `pwt1` attempts that fail canonical token validation remain indexed as `token-event-invalid` audit rows with their txid, block position, attempted amount, sender, recipient, and reason. They are visible in address-scoped Wallet, Event History, and invalid-event history, but are excluded from the public canonical Log and its action totals. They never mutate balances, supply, valid transfer history, floor, or network value.
- Fresh credit-directory and summary reads verify the stored hash-bound canonical checkpoint against Bitcoin Core instead of rebuilding the shared credit ledger in the request. Scoped wallet/history reads may still use bounded canonical recovery; explicit refresh must converge on current node truth and may not leave a spent sale-ticket visible as active.
- Public read projections reduce transport without changing admission. `/api/v1/registry-summary?projection=counts-v1` returns qualified complete registration counts and the source checkpoint; pending registration counts exclude pending receiver/owner changes. `/api/v1/token-summary?compact=1` qualifies its complete definition inventory under `directory.model=proof-token-directory-v1`. Adding `projection=directory-v1` preserves every definition and exact aggregate while omitting the eight history previews, truthfully retaining their counts/`collectionHasMore` and setting `listingBookComplete=false`. Histories remain separately retrievable. Credit uses a separate client cache scope from the complete AMO book; neither projection can replace the other. Clients reject an incomplete directory rather than rendering it as empty.
- Complete token listing history accepts `projection=display-v1`. It omits only the three bulky `workAmoV5ReplayOutput`, `workAmoV5ReplayRawWitness`, and `workAmoV5RawScriptWitness` transport fields, retaining frozen terms and authorizations, a full-record digest and a full-detail retrieval reference. Membership, source, protocol-cutover and Core outpoint digests are computed over full rows before projection; projection choice is cursor-bound. Default/full responses retain all evidence. Display projection does not replace fresh action admission, and same-height mempool outpoint changes invalidate continuation.
- A no-cursor exact token-listing lookup accepts a 64-character lowercase or uppercase txid through `listingId` or `q`. The reader applies that exact id in both the relational count and page queries, then reconciles the targeted record with current Core evidence. It marks the response `listingProjection.scope=exact-listing-id`; ordinary searches, cursor pages and internal complete-authority reads retain the complete-book scope and all-row Core reconciliation.
- Fresh reads also remove dropped pending credit/WORK transactions from overlay state after liveness checks, so stale pending transfers, listings, seals, delistings, or buys do not survive after they disappear from mempool views.
- Wallet-owned credit listing views are derived from the same active and closed listing state as AMO, so a connected seller can inspect confirmed, pending, delisted, and sold listings without a separate stale wallet-only book.
- Credit UI surfaces show the starting unit price as mint price divided by mint amount, plus estimated USD per credit and per mint from BTC/USD.
- `credit.proofofwork.me` is the create/mint surface, `token.proofofwork.me` and `tokens.proofofwork.me` redirect to it, `wallet.proofofwork.me` is the credit wallet for transfers, listings, delistings, and sale history, and `work.proofofwork.me` is the dedicated WORK dashboard.
- WORK is reserved for canonical credit id `d4e5ebf11d104d6a63fb74e42094364b25a5f7199a09e5c0e71408972466a8b8`. Official indexers and creation UI reject any non-canonical credit create whose ticker contains `WORK`, and exclude blocked scam creator address `bc1qcf57sgazj4gcd0yfxste3eaa35eltj48sgrvjl`.
- WORK settings are 21,000,000 max supply, 1,000 WORK per mint, 1,000 proofs per mint, and the `work@proofofwork.me` registry address. WORK launches at exactly 1 proof per WORK. The create form can reuse the same economic template for non-reserved tickers only.
- WORK's permanent price floor is derived from live confirmed ProofOfWork Computer network value, not from pending mempool visibility: `work_floor_sats = live_network_value_sats / 21,000,000 WORK`. The inverse `21,000,000 / live_network_value_sats` is the WORK-per-proof ratio.
- Historical WORK Marketplace Pricing Protocol V2 is declaration-tx anchored at `4c53252c6e9279726e1456f4d846274bfa33f778b633d32a68ed36906b38083f` and activated at declaration height plus one. Its confirmed governed WORK list/seal/buy validation loaded the exact green canonical summary at H-1, required the authorization's `oracleBlockHeight`, `oracleBlockHash`, and `oracleNetworkValueQ8` to match it, recomputed the integer-ceiling minimum total seller price from `amountAtoms`, and failed closed on any unavailable or mismatched dependency. A missed next-block commitment was stale; confirmation did not rescue it. This is replay documentation, not the current AMO write protocol.
- WORK Marketplace Pricing Protocol V4 remains replayable historical design. AMO `pwt-sale-v5` governed WORK list/seal/buy actions from activation height 959621 until the V6 cutover. A listing chose only `$20`, `$50`, or `$100`; exact WORK atoms and proof price derived at its complete canonical position from the preceding valid `pwa1:usd1` quote and the network value immediately before the listing. Those terms froze at confirmation. Valid pre-V6 V5 listings remain settleable without current-floor repricing, while new V5 listings from V6 activation are invalid audit history.
- Historical WORK AMO V6 is anchored by declaration transaction
  `975fd82aa84995e014b240618ee1a1254d0a735e6e1241372d0bed0a0d9f0799`
  and an independent write gate. From activation height `960219`, new
  governed listings use
  `pwt-sale-v6` and choose exactly `20,000`, `50,000`, or `100,000` proofs.
  The listing's exact WORK atoms derive at its complete canonical position
  from the network value immediately before the listing; no USD quote,
  attestation, signer, source quorum, or validity window is part of V6
  consensus. USD is display-only. During the V6 era, V5 listings validly
  confirmed before its cutover kept their frozen terms and could settle; new V5
  listings after that cutover were invalid audit history. V6 declaration pins,
  the immutable migration marker, activation-range replay, exact-tip parity and
  the explicit V6 write gate had to agree before production admitted V6
  actions. At V8 activation every remaining active or sealing pre-V8 listing
  became a non-actionable relic with no legacy settlement path.
- Active WORK Precision Protocol V2 / AMO Unit Protocol V8 is anchored by
  declaration transaction
  `f90e1faf572ef8253ca5959731b9d9e99c74bced4397380059878936712bee7a`,
  confirmed at height `960600`/index `2369` and active from height `960601`.
  Canonical current WORK uses sixteen decimals and exact integer Q16 subatoms;
  new transfers use `pwt1:send3`, and new governed listings use only
  `pwt-sale-v8` with the original 25,000-proof face until a separate expanded-liquidity declaration admits a larger one. Gate one opened on 2026-08-01
  only after migration, replay, relic-cutover, constraints, pending parity,
  API/worker/index/ledger parity, and exact-tip readiness agreed. Only
  `WORK_AMO_V8_WRITES_ENABLED=1` is enabled; every legacy governed WORK gate
  remains zero, and any readiness disagreement fails V8 writes closed.
- WORK value accounting exposes both live and frozen values. Live network value reprices confirmed WORK movement at the current live floor and is the site-facing value. Frozen network value records the confirmation-time value of each WORK movement plus fixed event components such as proof payments, registry mutation fees, marketplace mutation fees, sale payments, and miner fees where available.
- WORK is the only credit whose amount moved adds credit movement network value. Non-WORK credits remain confirmed proof-flow records and must not derive value from manipulable illiquid floors.
- Credit mint-out is confirmed-only at the protocol/indexing layer: a credit is canonically minted out only when confirmed supply reaches max supply. UI mint controls also pause when confirmed plus pending mints fill the remaining supply, because pending records can consume the last valid mint slots if they confirm.
- The WORK dashboard computes and displays this live floor from the same Growth inputs, using the first-party node-backed BTC/USD endpoint for USD translations. It also charts confirmed floor history from WORK deployment onward. The dashboard must keep the live floor visually separate from the credit's owner-set mint price.
- Historical WORK floor announcement mail tx: `cbb8a1b4af2ea8665129e799a85dfba31cea87ef38b9a99bcf198d827c12a58c`. Its subject is `$work now has a permanent ProofOfWork Computer floor.` The tx status should be read from the node/API at runtime; docs preserve the txid and decoded intent, not a stale confirmation claim.
- Treats pending credit records as visibility only; confirmed records are canonical.

The powcat endpoint verifies one bounded mainnet file from exact raw
transactions, authenticated Core inclusion proofs and active-chain block hashes.
A request covers at most 67 parts and 4,000,000 bytes. A reorganized or
unavailable dependency prevents delivery. JSON and download responses are
uncached. Parts and linkers introduce no independent registry or ledger
payment. [Chain Content](CHAIN_CONTENT.md) specifies the codec and reader.
The [scoped release controller](deploy/powcat/release.py) composes only the
API and its two new reader modules with the accepted node overlays, then
records the verified source inventory and latest VPS archive.

Boost linked media preserves a standard same-transaction Mail pointer attachment,
then resolves its `powcat1` file on explicit reader request. Publish version 2
adds a typed `linked-powcat1` article commitment and compact canonical dependency
evidence; exact bodies are freshly resolved, not duplicated across database
rows. Both retain the 100,000-byte per-transaction policy. The final linked
article's PWM attachment uses existing Files/Mail delivery attribution once;
parts and linker keep their existing fee accounting, and the final post remains
one Boost article. This does not reinterpret older inline article economics.
[PUBLISH.md](PUBLISH.md) specifies the versioned contract, source verification,
wallet-local recovery and four-million-byte logical text limit.

The mail endpoint:

- Scans address history.
- Reads only OP_RETURN outputs that follow ProofOfWork protocol prefixes.
- Derives recipients from normal ProofOfWork payment outputs before the first `pwm1:` OP_RETURN output.
- Reconstructs optional `pwm1:s` subject fields as header metadata only.
- Reconstructs `pwm1:m` message chunks as the canonical message body.
- Reconstructs `pwm1:a` attachments after size and SHA-256 checks.
- Separates confirmed inbox/sent records from pending records.
- For proof-index-backed reads, prefers indexed decoded body text and can repair legacy subject-only rows from raw tx data. `Subject: ...` is never a valid replacement for the message body.

The tx status endpoint:

- Returns `confirmed`, `pending`, or `dropped`.
- Checks local infrastructure first and the pending fallback second.
- Lets Outbox stop showing dropped transactions as forever-pending.

The tx endpoint:

- Returns a normalized transaction payload from the same local/pending source order.
- Lets Browser reconstruct HTML from `pwm1:m` message bodies or verified `pwm1:a` attachments by txid without depending on public mempool.space from production browsers.
- Does not turn pending transactions into canonical history; Browser labels pending pages as pending.
- Opens both confirmed and pending Browser pages in an opaque static sandbox. Explicit Run app permits inline JavaScript only in the memory-only runner, with external resources/navigation, storage and form submissions blocked by runner and parent policies. Pending pages retain their status; no page receives wallet-provider or signing authority.
- The API never receives seed phrases, private keys, or wallet authority.

Files/Desktop projection:

- A verified `pwm1:a` attachment appears as the file it declares.
- A Browser-readable `pwm1:m` HTML message body appears as a derived `.html` file for the Files/Desktop UI.
- The derived file opens in Browser by txid. The chain record is still the message body; no attachment is invented in protocol history.

Canonical welcome page:

```text
txid: 8c2fd17b10a6550896035b9f725054d3c6e10c314911808d8f7aaa2955c3015b
carrier: pwm1:m HTML message body
surface: pinned system file in Computer Files and public Desktop
open behavior: Browser by txid
```

## Boost Observations In Growth

The local Growth integration adds a `boost` observation object to
`/api/v1/growth-summary`. Its model is `boost-growth-observation-v1`, with
`ready`, `complete`, `reason`, `source`, and a `checkpoint` containing
`blockHeight`, `blockHash`, and `snapshotId`. It reads the complete recognized
confirmed indexed Boost record set at that exact Growth checkpoint. Public
Boost feed pages, profile filters, hidden-post filters, and pending overlays
are not the source of all-time Growth totals.

The observation is an optional overlay: Growth waits at most 150 ms for it,
then returns its canonical summary with an observation-preparing state while
the read continues. Identical network/snapshot/height/hash requests share one
in-flight read. At most one Boost scan runs at a time, and successful results
are cached for 30 seconds across at most four exact checkpoint keys. The
reader uses one read-only repeatable-read database transaction, keyset pages
without a whole-history record limit, an 8-second read budget checked between
page stages, and 3-second statement timeouts. Connection acquisition is bounded
to 1 second; a connection arriving after that deadline is released. An unavailable Boost
observation must not delay or consume every connection needed by canonical
Growth, WORK, or other summary readers.

`counts` reports recognized confirmed records by action and unique transaction.
Explicit invalid and pending records are excluded. Hidden records remain
history. Dataset completeness does not establish economic validity:
`economicMetricsVerified` and per-field `metricReasons` distinguish unavailable
payment or settlement evidence from verified values. Monetary fields use exact
decimal integer strings or `null`, never an assumed zero or a partial sum:
`directProofSignalSats`, `registryFeeSats`, `saleVolumeSats`,
`attachedWorkSubatoms`, `attributedMailSats`, and `attributedWorkSubatoms`.
Companion WORK quantities use the declared Q16 subatom scale, with historical
Q8 amounts converted exactly; they are quantities, not current-price proofs.
Companion Mail and WORK attribution explains overlap with existing lanes and
must not be added again to `actualValue` or WORK network value.

Every raw Boost carrier in a known source transaction must have an exact
indexed outcome before its dataset can be complete, including malformed or
rejected carriers. A raw WORK companion must match its indexed payload and
position and have either an accepted canonical transfer or an explicit
canonical rejection. A missing, mismatched, or wrong-kind projection makes
the WORK metric unavailable; it never becomes a verified zero. Mail/Files
payment attribution deduplicates canonical recipient outputs and excludes
the separate bond families.

Raw `pwb1:tip2` is normalized to the existing `tip` observation and `tips` count;
its exact accepted same-transaction WORK transfer appears in companion Q16
quantity/overlap fields once, without requiring Mail. Search retains the raw
canonical token id, exact subatoms, target reference and currency metadata; it
never converts a WORK tip into `amountSats` or another economic event.

A missing, incomplete, malformed, or differently bound observation must remain
unavailable. It cannot acquire completeness from a recent feed page or inherit
an unrelated WORK snapshot. The UI can still show the separately labeled
`2026-09-05-all-products-v1` scenario. The main report, JSON, and charts use
`src/features/growth/growthForecast.mjs`; the original May artifacts are
preserved in `output/historical/2026-05-13/`. The intermediate Boost-only
scenario remains reproducible separately. These forecasts use explicitly
partitioned product activity and a shared capacity limit; they are not a
canonical WORK/INCB replay or a newly calibrated chain snapshot. This
read-model/forecast change does not alter economic
replay, H-1 values, or frozen listing terms. Canonical Boost accounting remains
the [unactivated design proposal](BOOST_GROWTH_ACCOUNTING_PROPOSAL.md).

## Confirmed vs Pending

Confirmed ProofOfWork history is canonical. Pending mempool state is not.

Production rules:

- Confirmed stable registry, mail/file, Log, credit, marketplace, summary, and event history should come from the ProofOfWork event database when supported, with first-party node/API fallback for fresh reads and edge verification.
- Public Desktop reads should use the same confirmed mail/file API path as Computer.
- Pending registry/mail/outbox visibility should merge all configured mempool views.
- Pending IDs must never be routable.
- Pending mail can be shown in Incoming/Outbox, but it must not be treated as durable mail.
- Files should only show durable confirmed attachments by default in the UI.
- Dropped txs are txids that are not confirmed and are not visible in the configured mempool views at check time.

This means a tx can move:

```text
pending -> confirmed
pending -> dropped
dropped -> pending
```

The last case can happen if a tx reappears in a mempool view after being temporarily unavailable. The UI should treat dropped as a recoverable local state, not as chain consensus.

## Protocols Indexed

Mail/files:

```text
pwm1:s:<subject-base64url>
pwm1:m:<message-chunk>
pwm1:r:<parent-txid>
pwm1:a:<mime-base64url>:<name-base64url>:<size>:<sha256>:<index>/<total>:<data-base64url-chunk>
```

Recipient roles:

- Delivery recipients are normal ProofOfWork payment outputs before the first `pwm1:` output.
- Multi-recipient and CC mail share one OP_RETURN payload and one txid.
- To/CC labels are local sender-side metadata in the browser app; the API reconstructs payment-output recipients but does not infer authoritative CC roles from chain data.

IDs:

```text
pwid1:r2:<id-base64url>:<owner-address>:<receive-address>:<pgp-public-key-base64url?>
pwid1:u:<id-base64url>:<receive-address>
pwid1:t:<id-base64url>:<new-owner-address>:<new-receive-address?>
pwid1:list5:<sale-ticket-json-base64url>
pwid1:seal5:<listing-txid>:<sealed-sale-ticket-json-base64url>
pwid1:delist5:<listing-txid>
pwid1:buy5:<listing-txid>:<new-owner-address>:<new-receive-address?>
```

Mainnet canonical registry:

```text
bc1qfwytlzyr3ym3enz2eutwtjsf9kkf6uqkjydk3e
```

DNS:

```text
pwdns1:r1:<name-base64url>:<owner-address>:<resolver-address>
pwdns1:u:<name-base64url>:<resolver-address>
pwdns1:t:<name-base64url>:<new-owner-address>:<new-resolver-address?>
pwdns1:list5:<sale-ticket-json-base64url>
pwdns1:seal5:<listing-txid>:<sealed-sale-ticket-json-base64url>
pwdns1:delist5:<listing-txid>
pwdns1:buy5:<listing-txid>:<new-owner-address>:<new-resolver-address?>
```

Mainnet DNS registry:

```text
domains@proofofwork.me
1F1zepCJ8VPcPoeMt6G4BPKuE3CYAxCKNY
```

DNS registrations cost 1,000 proofs. DNS resolver updates, transfers,
listings, seals, delistings, and buyer-funded purchases cost 546 proofs to the
DNS registry. UI input accepts the bare prefix and displays the implied `.pow`
suffix. Sale tickets use `pwdns-sale-v1`; DNS records do not include PGP keys.

Credits:

```text
pwt1:create:<ticker>:<max-supply>:<mint-amount>:<mint-price-proofs>:<token-registry-address>
pwt1:mint:<token-create-txid>:<amount>
pwt1:send:<token-create-txid>:<amount>:<recipient-address>
pwt1:send2:<canonical-work-token-id>:<amount-atoms>:<recipient-address>
pwt1:send3:<canonical-work-token-id>:<amount-subatoms>:<recipient-address>
```

`pwt1:send` remains the current whole-credit transfer form for generic
non-WORK credits and immutable legacy whole-WORK history. Canonical WORK
transfers before the V8 Q16 activation use `send2`; `amount-atoms` is a
positive canonical integer and one WORK equals `100000000` atoms. At and after
V8 Q16 activation, new WORK transfers use `send3`; `amount-subatoms` is a
positive canonical integer and one WORK equals `10000000000000000` subatoms.
Neither opcode accepts an exponent, sign, comma, whitespace alias,
leading-zero alias, zero, or decimal text. Both are WORK-only, and each is
valid for new state mutation only in its declared era.
Historical signed `pwt-sale-v1` authorizations remain whole-credit records;
historical fractional WORK actions may use `pwt-sale-v2`, and the governed V3
era used `pwt-sale-v3` with exact atoms and its hash-bound H-1 pricing
commitment. Historical governed WORK list, seal, and buy actions use
`pwt-sale-v5`. A V5 listing selects only `$20`, `$50`, or `$100`; its complete
canonical position, preceding valid USD quote, and network value immediately
before that position derive and freeze the exact WORK atoms and proof price at
confirmation. Later seal and buy actions reference those immutable terms and
do not reprice. The staged, declaration-gated successor is `pwt-sale-v6`: it
selects only `20,000`, `50,000`, or `100,000` proofs and derives the exact WORK
atoms from the network value immediately before the listing. V6 has no USD
consensus input, quote, attestation, key, quorum, or validity window; any USD
equivalent is display-only. After the V8 Q16 declaration activates, only the
25,000-proof face and canonical order are valid for new WORK listings, with
exact `unitAmountSubatoms` frozen under `pwt-sale-v8`. New V6 listings are
invalid and every pre-V8 active or sealing WORK listing is a non-actionable
relic with its reservation released; it cannot be sealed, bought, or delisted
through a legacy path. Separately activated expanded-liquidity declarations extend new V8 listings to larger faces. Non-WORK listings remain V1. The surrounding
`list5`/`seal5`/`buy5`/`delist5` messages and sale-ticket UTXO contract remain
compatible.

Mainnet credit creation index:

```text
tokens@proofofwork.me
1L4xrDurN9VghknrbsSju2vQb6oXZe1Pbn
```

Boost:

```text
pwb1:profile:<profile-json-base64url>
pwb1:post:<post-json-base64url>  # optional quoteTxid references another confirmed Boost post
pwb1:reply:<parent-txid>:<post-json-base64url>
pwb1:like:<target-txid>
pwb1:reboost:<target-txid>
pwb1:follow:<follow-json-base64url>
pwb1:unfollow:<follow-json-base64url>
pwb1:hide:<target-txid>
pwb1:t:<boost-txid>:<new-owner-address>
pwb1:list5:<sale-ticket-json-base64url>
pwb1:seal5:<listing-txid>:<sealed-sale-ticket-json-base64url>
pwb1:delist5:<listing-txid>
pwb1:buy5:<listing-txid>:<new-owner-address>
```

Boost is public behind `boost.proofofwork.me`, `/?boost=1`, and `VITE_BOOST_ONLY=1`. The Mail original-post writer, standalone “What’s happening?” composer, and indexer treat `pwb1:` as a canonical governed protocol alongside Mail, IDs, DNS, AMO, and credits. Validation keeps posts and replies capped at 140 user-visible characters; a post may include an optional `quoteTxid` in its JSON to render a quote-style Boost. Original posts carry self-directed Proof and/or WORK signal to the author's own address and do not pay the Boost registry fee; the standalone writer requires a positive signal plus miner fee and permits Files attachment in the same transaction. WORK-only originals bind their declared exact Q16 signal to a canonical token-verifier-approved same-transaction WORK self-transfer; forged, unmatched, or ambiguous WORK claims are invalid. Likes, replies, and reboosts pay at least 546 proofs directly to the current Boost owner. Each confirmed owner-directed payment is attributed to the targeted original Boost's proof signal, while the UI separately reports the action's increment. The direct composer, replies, likes, and reboosts expose the shared selectable miner-fee-rate control. A follow pays 546 proofs to the followed profile; unfollow keeps its profile-target payment rule. Self-follow is invalid, including upper/lower Bech32 spellings of the same address. Boost graph, profile, and Following reads use that Bech32 identity while Base58 address case remains exact. Confirmed `pwb1:t` ownership changes therefore route future likes, replies, and reboosts to the new owner, without retroactively rewriting historical payments. The Boost registry receives its 546-proof mutation fee only for direct Boost transfers and listing-sale mutations (`list5`, `seal5`, `delist5`, and `buy5`); historical registry-paid social actions remain replayable history. The latest confirmed follow/unfollow event for a follower-address plus target-address pair determines the active graph edge used by Following views and profile counts. Following also includes the connected wallet's own authored Boosts without creating a self-follow edge. Replies and reboosts display their own paid action signal, while canonical feed totals attribute owner-directed payments to the original Boost once. The nested original post opens its original Boost detail from both timeline cards and expanded reboost detail. Transfer writers require the current confirmed owner, accept a raw address or confirmed ProofOfWork ID resolved to its owner address, and keep wallet signing local. Boost media and profile images should be created through the ProofOfWork Files attachment layer; Boost records store file txid/proof/hash/size metadata and render from Files. A new same-transaction media claim is accepted only when its SHA-256, size, MIME type, and name match exactly one verified PWM attachment in the same transaction and confirmation state; client rendering rehashes the fetched bytes against that pointer. Addresses are canonical profile actors, confirmed ProofOfWork IDs are preferred display identities, and pending IDs are visible but not routable social identities. A wallet with multiple confirmed IDs chooses its Boost display identity by signing a local intent for one ID; publishing `pwb1:profile` makes that selection chain-readable without mutating the canonical ID registry. Boost records are assets keyed by original post txid; `pwb1:t`, `pwb1:list5`, `pwb1:seal5`, `pwb1:delist5`, and `pwb1:buy5` reuse the AMO sale-ticket model. Owners can start `pwb1:list5` from the Boost feed or from the original Boost Mail item after the post txid exists, and active Boost sale tickets appear in AMO's Boost tab. Boost profile routes are person/profile projections, not home timeline filters: `profile=` resolves one address or confirmed ID and exposes authored boosts/reboosts, authored replies, currently owned or purchased boosts, liked boosts, and expanded replies to that person's original boosts. A confirmed `pwb1:hide` event hides the target record from default app/profile indexes without deleting it from ProofOfWork. Confirmed ProofOfWork history is canonical; pending Boost records are visibility only.

Boost profile image metadata is additive to `pwb1:profile`: `image` and `banner` carry `txid`, `sha256`, `size`, `mime`, `name`, source `confirmed-pwm1-attachment`, and optional numeric `positionX`/`positionY` percentages from 0 to 100. The transaction sender is the profile actor; the connected writer pays 546 proofs to itself plus miner fee. No ID registry mutation or new registration fee is involved. Confirmed replay preserves omitted slots and clears explicit null slots; identity-only events preserve images, and media-only events preserve the current qualified ID/name. Address profiles may publish media without owning an ID. Historical carriers remain replayable. The worker must receive the updated parser before banner writes are exposed; no historical replay or database migration is needed for these new fields. UI readers retrieve `/api/v1/tx/:txid`, require confirmed transaction status, and verify exact attachment metadata and SHA-256 before rendering supported raster formats. Crop coordinates affect presentation only. Pending profiles never replace confirmed images.

Boost feed reconstruction exhausts the checkpoint-bound `pwb1` event cursor before
deriving ownership, profiles and signal totals. Canonical unavailability is an
error, never an authoritative empty feed. Value comparisons and proof totals use
integer Q8 and WORK subatoms; decimal text carries exact display values. Feed
pagination is bound to projection identity, and `listings=1` discovers the complete
active original-post ticket inventory independently of the newest timeline page.
Clients cancel superseded reads and reject responses for obsolete scopes.

Boost also exposes paginated confirmed social projections through
`/api/v1/boost?detail=<txid>&activity=replies|likes|reboosts` and
`/api/v1/boost?profile=<id-or-address>&connections=followers|following`.
Cashtag/hashtag `q` queries use the shared Boost text parser for case-insensitive
whole-tag matching before pagination; ordinary searches retain their existing
text, identity, address, and transaction lookup. Profile subjects expose
`resolved` from the same checkpoint-bound confirmed owner map or a valid raw
network address. Mention previews require this flag and a complete read, so an
unresolved query shell cannot masquerade as a verified identity. Preview reads
use the existing profile projection independently of the visible feed.
Both exhaust the same qualified, checkpoint-bound event history as the feed.
Detail reads ignore profile/search/time/feed filters; reboost detail retains its
nested original and inspects the original's engagement. Connection lists use
latest confirmed follow/unfollow edges and retain the active edge's transaction
as evidence. Display IDs resolve only through a complete confirmed registry at
the same canonical checkpoint, with addresses as the fallback. Cursors bind the
projection, viewer, canonical provenance and complete ordering; changed history
requires a restart from the first page. Invalid queries, missing confirmed
records and unavailable authority are errors, never fabricated empty lists.
Clients cancel obsolete reads, reject obsolete responses and show explicit
loading, unavailable/retry and confirmed-empty states. No schema migration,
protocol event, registry fee or signing-policy change is required.

`/api/v1/boost/tweet-preview?id=<tweet-id>` is the node's only request to X. It
builds the upstream URL from the numeric ID alone, sends the standard outbound
user agent, refuses redirects, caps the response at 64 KiB, times out after six
seconds, caches answers in memory and limits each client to 12 requests and the
node to 40 upstream requests per minute. Failures answer
`{"status":"unavailable"}` with a reason; a limit answers 429 with Retry-After.
Boost items carry an indexed `tweet` snapshot, or `tweetHidden: true` when
`server/boost-tweet-hide-list.mjs` lists the Boost txid. The list is validated
when the API imports it, so a malformed list stops the API from starting. A
change applies after the file is installed and the API restarts.

`deploy/amo-forward-activation/helper-update-node.py` accepts four new files
for this release, each created alone with no restart: `server/boost-tweet.mjs`,
`server/boost-tweet-hide-list.mjs`, `server/boost-tweet-hides.mjs` and
`server/boost-tweet-preview.mjs`. Create them in that order, because each
imports only earlier ones, and before the overlay merges of
`scripts/backfill-proof-indexer.mjs` and `server/proof-api.mjs`, which import
them. Once created, the helper neither replaces nor merges them. Recording the
first hide therefore needs `server/boost-tweet-hide-list.mjs` moved from the
helper's new-file list to its one-file update list in a reviewed change.

With the owner's approval the release reached the node on 2026-12-19 through
the helper above, at commit `90bc0c21`. The four new files were created in
that order with no restart. `scripts/backfill-proof-indexer.mjs` was then
merged from `71a14395` to `90bc0c21`, starting at 22:46 UTC: installed bytes
`c4780ae872b1ef09502a103d98cbf85ef24e75e3f1e0dd6e5ff64fe07d6d41d9` became the
reviewed result
`393cdf0eb16b609cfddc98de3acc52bc27b4c2dd9c985e9a3f99765af8820ef6`.
`server/proof-api.mjs` followed at 22:48 UTC:
`79fa0bf18ff3f882c93979020681e1bf5ea7257239798936104f7cfa5fdb5898` became
`a686b1b73206ea07449d6217cf1212e16c0b86aaacf5e01c43eea3933a6bc4e3`. Both merges
completed without a restore, and the API and indexer worker returned active
after each drained restart. The six receipts are in
`/var/lib/proofofwork/amo-forward-settings/`, named
`boost-tweet*-create-20261219T224518Z.json` and
`tweet-snapshot-{indexer,api}-merge-20261219T224601Z.json`. The accepted
overlay list was refreshed for the six paths, from 102 overlays to 106, to
manifest `62bee27b84c31ea46f284112ab1e4fa6b01867cf25b3788c892cb8bd872e1097`,
with evidence in
`/data/proofofwork-release-backups/node-tweet-snapshot-receipts-20261219`. The
runtime archive that followed has SHA-256
`ff464b0b67b6af9daebc7d501f8ace45e3d6c6e7f99908cfe2b688f2e6a1f864`, and release
health verified 28 of 28 archives. The preview route answered for tweet 20 and
`scripts/check-boost-tweet-snapshot-live.mjs` passed.

The first-party Boost composer writes snapshots only after
`/api/v1/boost/tweet-preview` returns one of its typed answers or a 429 for the
linked tweet. A 404, 405, 501 or an unrecognized body turns the option off and
the post is signed without a `tweet` field. The API route is merged after the
indexer in the install order above, so its presence stands for both. A UI
publication that carries the option may therefore precede the node install
without writing a snapshot the node would drop. The Vite development server
serves `/server/boost-tweet.mjs` to the browser because
`src/shared/protocol/boostTweet.mjs` re-exports it; production builds bundle it
and serve no path under `/server/`. The Caddy content security policy is
unchanged: the UI makes no request to X.

## Launch Rule

For production, ID resolution must use the ProofOfWork API/node path. If the API is unavailable, it is safer to fail closed than to route or register IDs from incomplete public API state.

Pending visibility is still non-canonical gossip. If `PENDING_MEMPOOL_BASE` is configured, keep it on ProofOfWork-controlled node infrastructure; it must not override confirmed first-confirmed-wins resolution.

## Production Verification Checklist

After changing the API or production build, verify:

- Standalone public surfaces have been audited before the final Computer shell
  audit, so Computer is checking integration rather than hiding an unaudited
  child surface.
- `/health` returns `service: proofofwork-op-return-api`.
- `/health` is the exact-tip readiness contract; `/health/live` reports the separately labeled availability contract. Both must traverse the private WireGuard API path through Caddy.
- `/api/v1/consistency?network=livenet` is green, has no `missingLogEvents`, and includes the seeded mail, seeded Infinity Bond, seeded Inception Bond, and INCB live-issuance/supply checks.
- Consistency reconciliation compares canonical Q8 integer strings. `totals.*Q8` and `totals.*SatsExact` are the exact string values. Existing numeric `totals.*Sats` and `metrics.networkValueSats` fields remain compatibility/display aliases and must not be used for exact reconciliation; their approximate twins are grouped under `totalsApproximate`. A matching snapshot ID alone does not replace the exact-value check.
- ID registry count matches the node-backed API and includes pending records when visible.
- `tokens@proofofwork.me` resolves to the expected credit index address.
- Duplicate/pending IDs cannot be routed.
- Sent, inbox, incoming, files, outbox, and dropped status all work through the API.
- Public Desktop can search a raw address or confirmed ProofOfWork ID and returns only confirmed attachments.
- Browser can load a txid with HTML in the message body or a verified `text/html` attachment, render it in a sandbox, and reject non-HTML message/attachment data.
- Boost can load `/api/v1/boost`, rank confirmed `pwb1:` posts by value or time, show For You/all and viewer-scoped Following timelines, show total proof-equivalent signal, direct proof signal, attached WORK signal, and total USD value, expose profile-filtered views, connect UniSat for paid actions/listing/profile intent/following, and provide Twitter/X share links with mempool.space tx URLs.
- Both public and Computer-embedded Boost compose buttons publish originals with positive Proof and/or verified WORK self-transfer signal and Files-backed media in the same transaction. The separate Computer Mail compose Boost option retains its positive Proof self-send and optional WORK attachment path. Text remains capped at 140 characters; the Twitter/X share intent opens after broadcast.
- Boost writers pay likes, replies, and reboosts directly to the current confirmed Boost owner; each confirmed payment contributes its exact amount to the original Boost's proof signal. Follows pay 546 proofs to the followed profile, self-follow is invalid, and unfollows keep the profile-target rule. The Boost composer, replies, likes, and reboosts use the shared selectable miner fee-rate control. Only direct transfers and listing-sale mutations pay the 546-proof Boost registry fee. The feed binds each engagement action to the current confirmed owner, so purchases and transfers route future engagement revenue to the new owner without changing confirmed history. AMO reads active Boost sale tickets from the replayed Boost feed state and displays them with the other asset books.
- Standalone AMO can list, seal, delist, and buy confirmed IDs through the same registry API.
- Credit, Wallet, and AMO transaction buttons can load UTXOs, previous transaction hex, and listing-anchor outspends through the first-party API before opening UniSat.
- While a transaction or seller-seal signature request has been open in UniSat for 20 seconds, the status line adds a hint: if the UniSat window is stuck loading or Sign is greyed out, close it, lock and unlock UniSat, then try again. UniSat's approval window depends on its own decode and website checks; in the 1.8.4 source it does not retry a failed one, so reopening the window is the recovery. The hint is status text only and clears when UniSat answers.
- Generic funding selection excludes every active ProofOfWork ID and credit listing anchor owned by the connected wallet, even when that listing belongs to a different app or asset scope.
- `infinity.proofofwork.me` loads `/api/v1/infinity-summary`, can broadcast a `pwm1:m:powb` bond message to a recipient, and shows POWB balances/listings from the same sale-ticket ledger as credits.
- `computer.proofofwork.me/?folder=infinity` renders the embedded Infinity Bond / POWB workspace, including the Infinity Bond chart and POWB sale-ticket market, without falling back to credit-market labels.
- `inception.proofofwork.me` loads `/api/v1/inception-summary`, prepares a `pwm1:m:incb` bond message to a recipient, and shows INCB balances/listings from the same sale-ticket ledger as credits. Wallet signing and broadcast remain local/user-authorized.
- `computer.proofofwork.me/?folder=inception` renders the embedded Inception Bond / INCB workspace with Inception-specific chart, balance, and sale-ticket labels.
- A confirmed `incb` transaction appears as `inception-bond` and issues only INCB to its payment recipient from direct bond proofs plus attached WORK valued from the last confirmed green canonical live WORK summary at H-1, hash-bound to the exact previous block. Every transaction in the bond block is excluded. Confirmation fixes the resulting balance, supply, and attached WORK proof value. Any attached canonical WORK remains a separate single-counted movement lane. Inception network value equals fixed cumulative issuance value plus confirmed INCB sale volume, transfer fees, and marketplace mutation fees; current or later WORK value never reprices INCB, and the synthetic issuance creates no second global WORK/Growth value.
- Log can load global ProofOfWork Computer events and search an address, confirmed ProofOfWork ID, or txid.
- Known confirmed ledger regression txids are searchable in Log, including `411ff4ac6aeeb638abdc387b37734c384481bcce7dd01e28b827d02dc4968891` and `b4b17f84853ce5c9f6dbad7fe3cce0d61ac4cb92d92f7ea6d9d8c38256631f34`.
- `npm run indexer:parity` passes against production and reports canonical/database snapshot parity plus populated participants/refs.
- `npm run check:mail-regressions` passes against production, including the `64dcddd3bc035ad57e021f302f021fac5c135c20dcfeffb487ba6b23317d155e` OTC self-send in Inbox, Sent, Log, and Event History as an Infinity Bond.
- `npm run check:marketplace-regressions` passes against production, including WORK delist, sale-ticket lifecycle alignment, confirmed sealed listing visibility in marketplace summary, and wallet-scoped sealed listing state.
- Known WORK marketplace regression txids are searchable in Log, including `f5dbee238a09fe0da6a0e4d01526fefefa6676b86df742323ce49df0daa5ecf5` as a listing close, `34ad3a1211c3023d66d72e04e9faf8d989cd60f476887a0abd28b53ba2a8b0a3` as sale plus closure, and `d5fba208f3213ff0eabe3f857b84d1be9bc63ea5318f8e945a7a6cb9b6190edb` as the confirmed close for listing `ed2302fc151663295633de43026e1669f21e4371cc2805866cf17ee1f78eb78e`.
- Growth can load real chain metrics, including credit creations, mints, transfers, listings, and sales, and render the modeled-vs-real proofs/USD value graph without layout overlap on desktop and mobile.
- The WORK, Wallet and token work-floor display loop makes one `/api/v1/work-floor?fresh=1` read per visible 15-second cycle. The cacheable plain read runs first only while no verified quote is displayed; after that it is skipped, so a cycle is one request and the fresh read alone sets and clears last-verified status. Write preflights keep their own fresh read.
- The Growth chart's log axis comes from `growthLogAxis` in `src/features/growth/growthDisplay.mjs`: the top is the next whole power of ten above the largest plotted value, ticks are thinned to at most seven, and tick labels use the same bounded `growthMagnitude` text as the value cards, so labels fit the left margin at any scale. Growth compact proof and USD text switches to that same form at 1E15 and above. This is presentation only.
- WORK and Growth show matching confirmed network value in proofs/live USD using `/api/v1/work-floor` and `/api/v1/prices/btc-usd`; `actualValue.totalUsd` reconciles to `actualValue.totalSats / 100000000 * btcUsd`.
- `npm run check:live-data` passes locally.
- `npm run check:api-truth`, `npm run check:hardening`, `npm run check:ui`,
  `npm run check:node-ops`, and `npm run check:ui-ops` pass locally.
- `npm run audit:ledger` passes against production.
- Known attachment transactions reconstruct with valid size and SHA-256.
- Known HTML message-body transactions render through Browser from `pwm1:m`.
- Known pending txs return `pending`.
- Known dropped txs return `dropped`.

### Audit 28 approved storage remediation (2026-09-29)

The UI host accumulated 17 complete rollback roots, preventing the existing
managed archive retention job from proceeding. After fresh verification of all
16 surfaces and release archive checksums for current and latest rollback, the
16 redundant roots were removed under the deployment lock. Compact manifests
were preserved in `/var/backups/proofofwork-ui/cleanup-evidence/`. Managed archive
retention was then restored. Rebuildable obsolete source/bundle copies require
process/config reference checks and preservation of current/rollback sources;
incomplete or unverifiable checkouts remain excluded. Active replay databases
and incident evidence are not age-based cleanup targets.

Every subsequent release must finish with exactly the latest verified complete
rollback root, preserving compact retirement evidence before removing redundant
roots. Run managed archive retention after this verification; keeping multiple
complete roots defeats the bounded archive policy and risks exhausting UI disk.

The approved Audit 28 retention helper
`deploy/proofofwork-ui-verified-retention.py` runs after successful UI publication under the inherited deployment lock,
so the existing archive prune service can maintain its bounded recovery pair. It verifies all surface file fingerprints and both
current/latest rollback archive checksums, then preserves a durable compact
plan before retiring other complete roots and obsolete rebuildable transport
copies. It refuses process/config references, mounts, unverified source
checkouts, missing recovery material, corrupted bytes, and concurrent deploys.
The latest prior release and its source remain available. This closes the
rollback/staging accumulation recurrence rather than relying on age alone.

Audit 28 also approves node managed-archive retention in apply mode with a
current/latest pair (`managed 2 --apply`). The live commit/tree archive stays
protected even outside the ordinary keep window. Unverified legacy artifacts,
active replay databases, logical backups and incident evidence remain excluded.
The three-archive manual target remains supported for conservative rehearsals.

### Audit 30 retention-monitor namespace correction (2026-10-02)

The UI and node monitor units retain `PrivateTmp=true` and their existing
read-only hardening, resource limits and capability boundaries. They bind only
`/var/tmp/proofofwork-deploy` back into that namespace with
`BindReadOnlyPaths`, so the scheduled checker observes the host's held deployment
evidence. `scripts/check-retention-service-namespace.py --verify-installed`
checks the mount reported by the actual service process, its effective hardening
and agreement with a direct read. A successful namespace verification does not
make unresolved historical evidence loss healthy.

The checker recognizes only the two previously approved `3bc6c9d44e00` archive
relocations. Exact approval, intent, move and completion receipt hashes bind
each absent original path to its preserved destination, complete bytes and
metadata. Every other missing held path remains visible. The generic hold,
masked prune timers, logical-backup pin and historical Audit 28 inventory remain
authoritative. `deploy/audit30/install-retention.py` installs only the reviewed
checker and host-specific monitor unit, verifies prior bytes, preserves rollback
copies and reloads systemd without restarting production services.

The UI monitor uses the separately approved 60-second deadline because two
actual 20-second runs expired before producing a complete receipt at the
unchanged 10% CPU quota. The node deadline remains 20 seconds. Both retain
32 MiB memory and every other security/resource setting. The separate
[deadline approval receipt](audits/2026-10-02-audit30-ui-monitor-deadline-approval.json)
binds the exact UI unit bytes. Systemd reports 60 seconds as `1min`.

Audit 30's approved storage workflow uses the exact controller and opt-in
ordinary-release policy described in
[the storage invocation guide](deploy/audit30/STORAGE.md). It preserves the
live release and one fully verified immediate prior recovery pair. Historical
Audit 28 cleanup descriptions above record their own approvals; they do not
permit unmasking current holds or retiring source/evidence by age. The new
policy must be invoked with immutable per-release admissions and reviewed
plans after each verified publication. Traditional prune timers remain masked.

The exact cleanup stopped after 38 paths when the existing hourly logrotate
service changed 196 held system-log inode numbers at 21:02 UTC. It preserved its
failed receipt before the next action. The explicit `plan-reconcile` continuation
binds that original plan, intent, failed receipt, controller and reviewed rotation
evidence; it admits only the two original remaining sidecars after fresh complete
recovery/source, reference, capacity and guard checks. The historical inventory,
hold bytes and masks stay intact. This one-run reconciliation does not create a
general dynamic-log exemption or automatic resume. A later guard change refuses
again. The original failure and old/new census remain in execution evidence.

Audit 30's opt-in UI lifecycle now binds future-retention plans to exact compact,
sorted JSON bytes without a trailing newline. The raw plan SHA equals the digest
embedded in its approved intent, completion receipt, and original-plan guard baseline.
The reader requires a successful final-verification receipt with an unchanged guard
fence, explicit null error, unchanged missing-held obligations, and every ordered
path/outcome/snapshot record; it also checks the reviewed controller version,
canonical current/prior archive identities, a monotonic admission and completion-index
lineage, and eligibility derived only from admitted ordinary assets. The producer also
refuses an outdated admission index before planning or writing when its latest pair
differs from the actual verified live pair. Malformed or partial history cannot
authorize later retention. No production future-retention plan or retirement preceded
this correction, and sealed bootstrap admissions remain intact. The private policy
helper correction is recorded separately from the verified frontend
`11b9daf067d74b2b507f740126204583412d3db0` release; that release's source, manifests,
and evidence are preserved. Ordinary prune timers remain masked, and this contract
neither enables historical age-based cleanup nor relaxes the installed capacity, hold,
pointer, provenance, or current/verified-prior protections.

The approved production cycle completed all 40 original cleanup paths, preserved
three complete source directories, and retired four subsequently superseded
ordinary assets after the verified 11b9 publication. Immutable admission index v3
records that exact completion; a fresh canonical plan reports zero eligible paths.
The live 11b9 and verified prior 265 recovery pair, both source trees and all
historical holds remain intact. The final 22:34 UTC census finds one ordinary
prior root and two ordinary archives, 19.698 GiB available on UI root, and
0.872 GiB scratch headroom. Per-publication lifecycle calls remain necessary;
database/cache growth and excluded source/evidence accumulation still need
their separately scoped work. Accurate monitor failures for unresolved custody
gaps and the inactive WAL receiver remain open obligations.

The retained 265 prior release preserves its original behavior, including the
pre-fix AUD30-01 fee arithmetic. Content/provenance verification is not a
rollback rehearsal or a defect-free certification. Any restoration must
recheck fee acceptance; the current 11b9 archive is also retained.

Current execution and the numbered follow-up status are recorded in
[the Audit 30 tracker](audits/2026-10-02-audit30-followup-tracker.md).

### Audit 28 prepared retention exception (2026-09-29)

The UI publisher accepts `--defer-verified-retention` to skip its post-publication
retention apply when an explicitly approved rollout must preserve a wider
named rollback set. Default publication retains its existing retention behavior.
This option does not authorize cleanup or change scheduled pruning policies.
The Audit 28 follow-up preparation records the exact protected sets and the
separate approval required for publisher installation, retention timer changes,
release cutover and cleanup. The prepared change is not evidence of deployment:
see `audits/2026-09-29-audit28-followup-preparation.md` and its execution receipt
when one exists. Never resume a scheduled pruner that can retire an explicitly
protected release without the corresponding retention approval.


### Audit 28 follow-up deployed retention exception (2026-09-29 EDT)

The approved follow-up installed UI publisher SHA-256
`c2f06538c2c3263d1a7b7157c67dfebe007803b3fdbf60b9aeb21e4aedeb30e9`
and published `db853f434f9b-20260930T011125Z` with
`--defer-verified-retention`, preserving the designated older UI/node rollback
sets. Original publisher bytes remain at
`/var/backups/proofofwork-ui/release-tooling/audit28-publisher-pre-db853f4.sh`.
The two UI prune timers and node release-prune timer are stopped, but remain
enabled. Reboot can reactivate them; do not reboot or resume pruning without a
reviewed persistent pause/pin-aware policy that preserves these designated sets.
No timer disabling/masking, broad pruning, backup retention change or live DB
maintenance was performed. The dated execution appendix in
`audits/2026-09-29-production-comprehensive-health-data-integrity-audit-28.md`
and the preparation evidence JSON record actual release and verification state.
The prepared exception above is historical context, not deployment evidence.


### Audit 28 remaining follow-ups — prepared, not deployed (2026-09-29)

The separately approved pinned logical restore is recorded in
`audits/2026-09-29-audit28-remaining-followups.md` and its evidence file.
Local source now bounds complete listing reads to 120 seconds and AMO's combined
summary/book hydration to the same total budget with one retry and wallet/workspace
cancellation. These client changes do not alter checkpoint authority, exact
accounting, signing rechecks or protocol history and are not yet production-published.

Prepared retention protection uses persistent holds plus timer masks and direct
pruning guards; the live three timers remain stopped but enabled until separately
approved installation. The exact tooling/timer hashes and zero-item deletion plan
are in `audits/2026-09-29-audit28-remaining-followups.manifest.json`. All 816 old held
observations remain retained. Live database checksums remain off; a successful
logical restore would not certify live physical-page integrity or WAL/PITR recovery.
The installed monitoring executable still has the old slow-correct warning label;
its prepared replacement separates correctness from critical operational latency.
No production retention resume, database change or newly discovered deletion is
authorized by this preparation record.

The pinned logical restore completed data/schema and offline-page checks with
zero bad checksums, but final journal review found its storage watcher exited on
WAL recycling. Continuous storage-guard assurance therefore remains incomplete.
The original script and full restore job are retained unchanged; a fail-closed
watcher correction is prepared separately and needs new approval before a full
rerun. The logical-backup helper's keep-newest-only policy can retire the exact
source at its next successful run; the prepared root-controlled pin policy and
helper guard protect it while allowing backups to continue. These backup-policy
and watcher changes are explicitly not installed or executed. See the exact
remaining-followups manifest and final evidence for the named approval gates.

## Approved execution update — 2026-09-30 UTC

The user approved the next production-tooling, corrected-restore and commit/push
steps. At 02:41 UTC, exact tooling and timer fingerprints matched; the original
backup source remained present. Both UI retention timers and the node release
retention timer are now persistently masked/inactive with root-owned hold markers
and service conditions. Prior tools/timer bytes and link receipts are preserved
at the manifest's exact evidence roots. The logical-backup pin and guard are
installed; scheduled backup creation was not paused. UI retention monitoring passes.
The corrected restore remains approved but awaits a clear backup-lock window
after the scheduled 03:18:48 UTC backup. No storage deletion was performed.

The first hardened node checker failed because its empty capability set could
not inspect the postgres-owned 0700 backup source, although direct root execution
passed. The failure journal and original unit were preserved. The user separately
approved exact candidate `deploy/audit28/retention-protection-node-readonly.service`
SHA256 `0d128a66f97990fcd7184b1e6b995acc823f09ee6c2afae6a11708baa5062b43`.
Installed at 02:44 UTC, it allows only CAP_DAC_READ_SEARCH in its bounding/ambient
sets; strict read-only filesystem protection and all resource limits are unchanged.
The service now passes with exit zero. This explicitly approved candidate supersedes
the earlier prepared node unit for installation. The canonical node unit now
contains the same approved correction; its original pin and remote preserved
bytes remain historical baseline evidence. Receipt and amendment are in
the evidence JSON. All live application service processes remain unchanged;
production UI uses Caddy and the worker is proofofwork-indexer-worker.service.
Application source publication still requires review of its final commit-bound
archive. All 816 held observations remain retained; productionDelete stays empty.

### Audit 28 exact UI release publication — 2026-09-30 UTC

The separately approved complete UI release `bbb03cebb6c6-20260930T024800Z`
(commit `bbb03cebb6c66d91b8b033dbf4e732f11a0ad967`, archive SHA256
`c5258926d28133181d9f52d2c5b165ac58a2ec7baab2900f424635241ccfc7e4`)
was published at 03:19 UTC with retention deferred. Independent provenance
verification and all 15 ordered public surfaces passed; Computer DNS served
regressions passed twice. The full previous live root is preserved at
`/var/backups/proofofwork-ui/rollback-roots/proofofwork-www-pre-bbb03cebb6c6-20260930T024800Z`.
Caddy PID 3092586 is unchanged. API/indexer remain on db853f4 with no replacement
or restart. Core/Electrs/indexer matched block 969245 and its hash after
publication; readiness passed with zero lag. This records client containment
and UI correctness, not a claim that remaining backend latency is corrected.
All 816 held paths remain present and no storage was deleted. The scheduled
logical backup continues normally before the approved corrected isolated restore.
Exact receipts, pins, retained-root attestations and verification results are in
`audits/2026-09-29-audit28-remaining-followups.evidence.json`.

### Approved follow-up closeout — 2026-09-30 UTC

The scheduled logical backup completed successfully at 03:37:08 UTC. Its newest
set passed checksum/catalog verification, and the log explicitly records
preservation of the original pinned source. The corrected isolated restore was
admitted at 03:37:49 UTC with every reviewed pin and bound unchanged and passed
at 04:05:00 UTC. Backup checksums passed; the restored private database contains
26,035 transactions, 26,648 events, 238 credit definitions, 435 credit balances,
20,289 ledger snapshots and 9,470 transitions across the saved backup's scope.
There are zero invalid indexes and zero unvalidated constraints. Offline page
checks scanned 1,470 files and 4,437,022 blocks with zero bad checksums.

The job allocated 37,423,022,080 bytes, below its 80 GiB cap; available data space
at completion was 379,514,814,464 bytes, above the 100 GiB floor. Unit journal
reports 27min 8.129s CPU, 4.0 GiB peak memory and zero swap. Resource limits
were revalidated on admission; read-only progress records observed the watchdog
through import. No resource-failure marker exists; intentional watcher shutdown
is recorded. The private postmaster and socket are absent. Both original and
corrected restored datasets remain preserved, together with results and the
pinned backup. This verifies data/schema and offline restored pages only; it
does not establish roles/grants, PITR, production page checksums or complete
independent protocol replay. Different offline page totals between separate
restores do not establish a ledger discrepancy; logical counts match the original
restored backup and both page checks pass.

At final verification Core, Electrs, txindex, canonical indexer and summary
coverage reconcile at block 969252, hash
`0000000000000000000150faa48f43caf4acb67364b3208d969a5ef5fad832ee`;
API readiness passes with zero lag. Core, Electrs, production PostgreSQL, API,
indexer-worker and Caddy process IDs are unchanged. Final retention checks pass
on both hosts; all three pruning timers remain persistently masked/inactive.
All 295 UI and 521 node held paths remain present after scheduled backup and
restore. No storage item was deleted in this phase. Remote final receipts are
`/var/backups/proofofwork-ui/release-tooling/audit28-remaining-20260930T020000Z/completed-verification.json`
and `/data/proofofwork-audit28-retention-tooling-20260930T020000Z/completed-verification.json`.

The approved execution scope is complete, subject to repository closeout.
Remaining audit recommendations require separately reviewed work: fail-closed
logical-backup capacity monitoring (AUD28-FU-02), server-side wallet/AMO route
profiling and optimization, live database checksum/recovery assurance, and proof
of redundancy/dependencies before any held-item deletion. The scheduled backup's
existing unit has no memory/CPU/runtime cap and reported 18.8 GiB peak memory;
this is operational context for the backup-hardening recommendation, not a new
resource-policy change or an observed reserve breach. All retention decisions
remain retain with no automatic expiry. No fix for the newly found backup
watcher condition, deletion, database migration or alert destination was added.

### Audit 29 remediation safeguards — 2026-10-01 UTC

The approved release adds resource limits and whole-run supervision to logical
backups, including dump, globals, catalog, hashing, and sync phases. Incomplete
sets remain failure evidence; publication requires successful supervised phases.
The scheduled service uses `MemoryHigh=24G`, `MemoryMax=32G`, `CPUQuota=200%`,
`TasksMax=32`, and at that time a 90-minute timeout. Limits do not establish physical checksums
or PITR recovery. Backup pins and retention holds remain authoritative. Unmanaged manual `--apply`
is refused; use `systemctl start proofofwork-postgres-logical-backup.service` so
the reviewed cgroup also contains children after an owner SIGKILL. Capacity-only
inspection remains available without creating a backup.

UI staging additionally refuses allocations beyond a 5 GiB deployment-scratch
ceiling. Capacity admission precedes allocation and rechecks actual available
space; potential cleanup and hard-link savings cannot be counted as free space.
Deployment-source and failed-stage evidence no longer expires merely by age.
Storage reports distinguish allocation requiring review from available-capacity
emergencies and qualify burst extrapolation as conditional. These monitors are
local observations, not proof of externally delivered alerts.

The Audit 28 hold review and hold markers remain immutable. Approval for the
exact Audit 29 cohort covers 15 redundant UI rollback roots and 11 clean source
trees only. A completed retirement receipt can exempt exactly two overlapping
held source paths after verified removal. A fresh existence census found eleven
UI and twelve node historical scratch files already missing before cleanup;
the prior marker-only monitor did not prove inventory existence. The original
held obligations remain unchanged and the new monitor stays red for those
absences. The earlier Audit28 closeout statement that all 295 UI and 521 node held
paths remained present exceeded what its marker-only monitor established. That
historical report and evidence remain preserved; this actual existence census
supersedes the prior assurance. Exact disappearance times remain unproved.
Only a hash-bound pre-cleanup census can qualify the exact approved
cleanup while preserving every currently present held path; it creates no
exception for missing evidence. Prune timers remain masked. Release archives, current
and latest rollback/source, incomplete sources, active replay, backup pins,
ledgers, canonical data, and historical audit evidence are outside cleanup.
Historical source Git refs must have durable reachability or a verified recovery
bundle before removal. The protected recovery bundle for commit `412903503279`
requires ancestor `140fd182f0f9df7e6d6def1031abdb5f0fc3dab4`, retained on main.

The implementation and later production verification are recorded separately
in [Audit 29 remediation](audits/2026-10-01-audit29-remediation-release.md).
Original Audit 29 observations and byte-bound evidence are preserved unchanged.
Database migrations/compaction, enabling physical checksums, PITR changes, and
additional protected-data retirement require separate concrete approval.

### Boost tag and profile links release — 2026-10-02 UTC

The approved Boost update was deployed from commit
`d4d888757a1c44aab3b9690f79e1917935930f0f`, tree
`4984c4a3143af9d91c1ebc09e2f749dfc8019b29`, as release
`d4d888757a1c-20261002T013828Z`. Both the API and all managed UI roots were
published from that source. The API runtime attestation is
`14d994a8e92c5033cc2b300b581d3e36165028bc069e63434b678dd938df9c48`.
The release adds whole-tag search and profile links/previews to Boost text;
it changes no chain protocol, fee, signing flow, or database schema.

The guarded shadow acceptance passed at checkpoint 969518. The first production
verification rejected a moving checkpoint (969518 to 969519); its failure
evidence remains preserved. The bounded production retry passed at stable
checkpoint 969519, hash
`00000000000000000001dd3b2150e834f9f98dd4e6a5b03ae2ad0ac47e39c5be`,
including ID/event/parity gates, exact wallet balance and capacity, six full and
six display listing pages, and 1,001 independent Core listing anchors. Backup
quiet checks and guarded runtime identity remained enforced. The accepted
production receipt is
`/data/proofofwork-audit29-verify-launch-d4d888757a1c-20261002T013828Z-production-retry1/accepted-receipt.json`,
SHA-256 `571fed130f19f5dfed0f36509a1a1fd06f6c53faa3b09f158f344d13265c35cf`.

The managed UI archive is
`/var/backups/proofofwork-ui/releases/proofofwork-ui-release-d4d888757a1c-20261002T013828Z.tgz`,
SHA-256 `0ad90dcaf48925f77cf7c4b1b9b5e3eeccfde5189c18c1e0ebe5c3ebda098848`.
Its provenance equals the live manifest, SHA-256
`a3e437f4f1e72b9f363839472ef04f91679bdb1a8671b87eb26db44110616e37`.
Off-host HTTPS verification compared all 825 archived public files across 15
serving roots and checked the apex redirect. The NFT mirror's 55 files are
covered by the publisher's managed-root verification, rather than this HTTPS
smoke. All five preceding rollback roots remained preserved; the prior live
UI became the sixth rollback root at
`/var/backups/proofofwork-ui/rollback-roots/proofofwork-www-pre-d4d888757a1c-20261002T013828Z`.
The HTTPS receipt is preserved beside the publisher evidence at
`/var/tmp/proofofwork-deploy/recovery-publish-d4d888757a1c-20261002T013828Z-boost/https-smoke-receipt.json`,
SHA-256 `c393bc11a00b7c9d5f71411b2d298a2b0d295b13202f0595b64ba6e62753cbcc`.

Public Boost and Computer feature gates confirmed the complete eight-record
feed, six `$work` matches, one `$powb` match, one `$incb` match, and zero `#work`
matches in existing confirmed history. They also verified the current confirmed
`armyofyouth` owner, raw-address resolution, and rejection of unknown IDs and
mixed-case Bech32 addresses. In-app browser checks exercised the actual Carbonz
mention preview, confirmed profile navigation, and `$WORK` search on both
surfaces. Positive generic hashtag and address-mention coverage came from the
browser fixtures; no test Boost was broadcast. All 31 relevant browser checks
passed before publication. Feature receipts and cutover evidence remain in
`/data/proofofwork-release-backups/boost-tags-controller-d4d888757a1c-20261002T013828Z/`.

The ordered post-publication surface and ledger audits also passed. The surface
audit retained the initial DNS summary timeout, then passed that check using
the unchanged fresh/full 20-second limit. Its complete final JSON receipt
explicitly labels one current observation and fourteen supported reused
observations; the resumed per-surface checkpoint alone is not the complete
acceptance record. The final surface receipt SHA-256 is
`f0d397c7cfa50bb5e0bd316304e7567a6827a1e1d706134241531208a28d9d47`.
The subsequent public ledger audit passed at snapshot
`dfba20c6f81aae19d38fc224`. Its log SHA-256 is
`3ee2d4c9d02723e4a0a8e1749f1fa0c3ad6c3914cf59af57432aa033af7bdf4b`.
The audit report SHA-256 is
`8201dca363b6ac55c418dee7ca8b59e7aa7b410d23a6b79ca6f3809757839e60`;
it and the original/retry evidence are preserved under
`/var/tmp/proofofwork-deploy/recovery-publish-d4d888757a1c-20261002T013828Z-boost/public-audit-evidence/`.

To admit the release under the unchanged 5 GiB deployment-scratch ceiling,
six older transport archive/sidecar files were reversibly relocated, under a
continuous deployment lock, to
`/var/backups/proofofwork-ui/transport-evidence/historical-archives-boost-20261002T013023Z`.
The relocation preserved contents, inodes, permissions, owners, and xattrs;
rename ctime changes are recorded. It moved 580,751,360 allocated bytes without
deleting history or changing the live UI, rollback roots, or current source.
The destination retains its plan, intent, move receipts, and restore controls;
plan SHA-256 is
`eb9c2fbc74c954cd9b0566cdd1252f84c34c8134d276279b6350018b8a403b19`.

### Boost search row correction — 2026-10-02 UTC

The follow-up UI correction was deployed from commit
`d2636f6fb3c56c64ab970a66d3b09bdfdb8be03e`, tree
`717d37662e911737c34d957ec2f976a511b69ad3`, as release
`d2636f6fb3c5-20261002T023421Z`. The API remains on the preceding
`d4d888757a1c44aab3b9690f79e1917935930f0f` source and runtime attestation;
this correction changes no server code, protocol, fee, wallet flow, or schema.

The active tag-search control previously added a third visible child to the
two-column icon/input grid, pushing the input onto a second row. Removing the
redundant span and its unused CSS restores one 46-pixel row while preserving
the accessible search name, editable query, and tag links. Four geometric
regressions fail against the previous 70-pixel control and pass against the
correction. All 17 relevant browser tests, TypeScript, and UI checks passed.
In-app browser checks confirmed six existing `$work` matches and a contained
46-pixel search row on Boost and Computer at both 1920- and 390-pixel widths;
editing the live Boost query to `$powb` returned its one existing match.

The managed UI archive is
`/var/backups/proofofwork-ui/releases/proofofwork-ui-release-d2636f6fb3c5-20261002T023421Z.tgz`,
SHA-256 `61623c7bef3d8fd201703a241fcd67fefa99d70b9800df063722c5d48e796d97`.
Its provenance equals the live manifest, SHA-256
`3ebd806d1754276784b5ef13c864fc49f949548615b9ed97e700af6a41f8206a`.
Publication preserved all six preceding rollback roots; the prior live UI
became the seventh at
`/var/backups/proofofwork-ui/rollback-roots/proofofwork-www-pre-d2636f6fb3c5-20261002T023421Z`.
The unchanged 5 GiB scratch ceiling admitted this release without another
transport relocation or deletion of historical evidence.

Off-host HTTPS verification compared all 825 archived public files across 15
serving roots and checked the apex redirect. The NFT mirror's 55 files remain
covered by managed-root publication verification. The HTTPS receipt SHA-256 is
`cbfca4212f7d5b2979ff71eda524e1b4c8a0ba97a5ad0b4d8554fd30c209b5fd`.

The subsequent full/fresh public surface audit passed all 15 surfaces under
the unchanged 20-second request limit, with 15 current observations and zero
reused observations. Its actual final JSON receipt SHA-256 is
`907bc97ea0840ded96e1b7b5245391c90e77f5480c11dca1e4cbc1bf2eb6032f`;
the separate resume checkpoint is preserved alongside it.
The ordered public ledger audit then passed at snapshot
`aad542811e6ae90e0d506680`; its log SHA-256 is
`decba02b9d05a76b51aeaea3ba24075a291eb7ed26220e4e7fa99d74bd384ea3`.
The audit report SHA-256 is
`91367be631e0684a5fca27fb46760bd5ecebc7b0ad72fc194d914296671ceff0`.
The HTTPS receipt, final surface JSON, resume checkpoint, report, and both
audit logs are preserved as hash-verified creation-only evidence under
`/var/tmp/proofofwork-deploy/recovery-publish-d2636f6fb3c5-20261002T023421Z-boost-search-row/public-audit-evidence/`.
No retry or changed verification limit was needed.

### Boost central search view — 2026-10-02 UTC

The subsequent UI correction is deployed from commit
`f81ae55bf4b096c7ab229dbb9f1415669e18dd95`, tree
`54f1e2fc7136669dab9460b72e00c0475b91e281`, as release
`f81ae55bf4b0-20261002T031600Z`. The API remains on
`d4d888757a1c44aab3b9690f79e1917935930f0f` and its preceding runtime
attestation; this correction changes no server code, protocol, fee, wallet
flow, or schema.

Keyword, hashtag, and cashtag search now have their own central view. Its
Back link and 46-pixel query field sit above the results; timeline tabs and
the inline composer appear only on the main timeline. The sidebar offers
search navigation instead of a search input. Legacy query links still work,
editing updates the shareable URL, clearing keeps search open, and Back
preserves the selected network and Computer workspace. Scoped profile
search also stays central; Escape clears the filter and returns focus to its
trigger. A single outer focus outline replaces the nested input frame.

All 33 relevant browser tests, TypeScript, UI contract, and repository hygiene
checks passed. In-app browser verification confirmed the central layout on
Boost and Computer at 1920- and 390-pixel widths, six existing `$work` matches,
one `$powb` match after editing, the empty search prompt after clearing, and
the restored inline composer after Back. No test transaction was broadcast.
The live-browser observation receipt SHA-256 is
`346ff36a4c58c94863bdb18402baa6f7bbe4a57861058e802b1840dd862c54b7`.

The managed archive is
`/var/backups/proofofwork-ui/releases/proofofwork-ui-release-f81ae55bf4b0-20261002T031600Z.tgz`,
SHA-256 `e86ee87c4c4d8dd6a6ad43dd5b7044dc7bcd5674048f32d570e22004ed5c9415`.
Its provenance equals the live manifest, SHA-256
`64ac49385d25f8662c3b0153ba8c4e059020ac2603b78310aed92ba79247884c`.
Publication preserved all seven preceding rollback roots; the prior live UI
became the eighth at
`/var/backups/proofofwork-ui/rollback-roots/proofofwork-www-pre-f81ae55bf4b0-20261002T031600Z`.
Off-host HTTPS verification compared all 825 archived public files across 15
serving roots and checked the apex redirect. The NFT mirror's 55 files remain
covered by managed-root verification. The HTTPS receipt SHA-256 is
`22662a7bb3b32768c534d1214ebd4e1b5d9c9e3ec0d75fbc3cc9cb36f659e295`.

Before staging, the unchanged 5 GiB scratch ceiling required reversible
preservation of four historical transport files: the source/surface archives
for `db853f434f9b-20260930T011125Z` and their checksum sidecars. Their
289,865,728 allocated bytes were renamed on the same filesystem into
`/var/backups/proofofwork-ui/transport-evidence/historical-archives-boost-search-view-20261002T030550Z`.
The bound plan SHA-256 is
`970bf2e6de0da008acc4656ae45bf484a7e9f4a5911a57f3dbbe0b59ec59caa7`.
Bytes, inodes, ownership, modes, extended attributes, and access/modification
times were preserved; rename-induced ctime changes were recorded with
per-move receipts and restoration controls. All prior rollback fingerprints,
live/current release material, and helper pins were unchanged. No historical
evidence was deleted and no capacity ceiling or production configuration was
changed. Fresh preflight SHA-256
`1cd50d94e1daf7eb23080cbffee3db65b8ff46dbcc948bed1e0246ca268ca156`
confirmed 717,123,584 bytes of scratch headroom before release admission.

The ordered public surface audit passed all 15 full/fresh surfaces under the
unchanged 20-second request limit, with 15 current observations and zero
reused observations. Its actual final JSON SHA-256 is
`aecc21f6b37cc9c5aea177e715ccb9c3f95cb0817b61275b01b23b2d62881cd5`;
the separate resume checkpoint is retained even though this successful run
produced identical final/checkpoint bytes. The normal public ledger audit
then passed at snapshot `af9b0f6abe50f0e8abe1011f`, with ledger-log SHA-256
`e6e14dfca59d9f46ee128790b62130ded5dec6837c60d3851bdfc89732921426`.
The ordered audit report SHA-256 is
`b87ee20245b31d97888f3ea5cad95fcd60a7720c85ed60672e0deb0d24d9b91c`.
Exact source, publisher-log, and HTTPS receipt rechecks passed afterward.

Fifteen accepted evidence files are preserved under
`/var/tmp/proofofwork-deploy/recovery-publish-f81ae55bf4b0-20261002T031600Z-boost-search-view/public-audit-evidence/`:
the publisher log, HTTPS receipt, final surface JSON, separate checkpoint,
ordered report, surface and ledger logs, live browser observations, four
desktop/phone screenshots, browser-test log, build receipt, and collection
receipt. Preservation was hash-verified and creation-only under the continuous
deploy lock, with private 0700/0600 modes and unchanged capacity checks.
No retry, relaxed verification limit, or historical deletion was needed.

### Boost search Back arrow centering — 2026-10-02 UTC

The user-approved correction adds horizontal centering to the existing search
Back link. The arrow is centered in its 44-by-44-pixel control in standalone
Boost and Computer. Commit `df4d56da93ce13a8ee19b3a36bb488a122568886`, tree
`17b3924aed9efe812e2a5b29e580d1130bba0df4`, is deployed as release
`df4d56da93ce-20261002T042258Z`. Eight relevant browser tests, TypeScript, UI
contract, and repository hygiene checks passed. Live in-app browser checks
confirmed actual 1920- and 390-pixel viewports on both sites, zero horizontal
or vertical arrow offset, six existing `$work` results, search remaining open
after clearing, and Back restoring the timeline composer and preserving the
network and Computer workspace. The browser receipt SHA-256 is
`88ce7dc74c78f41d448b917fec38d8454544d53607f99f2c6a456789b39cffcd`.

The managed release archive SHA-256 is
`9d910d85aa94957a73b54be429b02535b13b654c6f382e35bf87b58135c09687`,
at `/var/backups/proofofwork-ui/releases/proofofwork-ui-release-df4d56da93ce-20261002T042258Z.tgz`.
Its provenance equals the live manifest, SHA-256
`63693d8af1dfbd7052b160c5982821ff6a1edca3c28e9a367d49bb1a2c63ebd6`.
All eight prior rollback roots were preserved; the preceding live UI became
the ninth at
`/var/backups/proofofwork-ui/rollback-roots/proofofwork-www-pre-df4d56da93ce-20261002T042258Z`.
Fresh postflight verification passed. Caddy's configuration, process, and
invocation remained unchanged. The API remains on
`d4d888757a1c44aab3b9690f79e1917935930f0f`; this UI correction changes no
protocol, fee, wallet flow, schema, or server code.

The surface staging capacity gate initially refused admission under its
unchanged 5 GiB ceiling. With explicit user approval, the single historical
304,425,492-byte archive
`proofofwork-ui-source-bbb03cebb6c6-20260930T024800Z.tgz` was renamed on the
same filesystem from `/var/tmp/proofofwork-deploy/` into
`/var/backups/proofofwork-ui/transport-evidence/historical-archives-boost-back-center-20261002T043000Z/`.
Its content, inode, ownership, mode, extended attributes, and access and
modification times were preserved; rename-induced ctime changes were recorded.
The preservation plan SHA-256 is
`555a7ccda9d7dd1a2f7165d1a751effb8314e61ee9328978fc4eb6489d90eb99`;
its successful receipt SHA-256 is
`234605f621a54cce991fdff29dc4fbd09683aeb4df43a456816e75b199f0ca40`.
Staging resumed from the already verified incoming payload under the existing
deploy lock and unchanged gates, with the failed-attempt evidence retained.
No historical material was deleted and no capacity limit was relaxed.

Off-host HTTPS verification compared all 825 public files across 15 serving
roots and checked the apex redirect; the NFT mirror's 55 files remain covered
by managed-root verification. The HTTPS receipt SHA-256 is
`cd793c109434ac7e3fd04082fa89925811cd6d299cf69b4ebdfff0b4a139729f`.
The ordered full/fresh surface audit passed all 15 surfaces with 15 current
observations, zero reused observations, no resume, and the unchanged 20-second
request limit. Its actual final JSON SHA-256 is
`d02668913e0b5ee4d713b0ff2fbe20dbd14e772c54b92425327d8d05ca950a61`.
The subsequent ledger audit passed at snapshot `6b5258b23bb7d1ecacb58e04`;
the ledger-log SHA-256 is
`e03a484eec0cc2739ac7f74c16d47157beb6142a1f66630bb3a5bf569b683c1f`.
The ordered audit report SHA-256 is
`2dc7359caf61eb591b82a32e7336864e4001447cefe536a1d6624799b58f7687`.

Twenty accepted evidence files are preserved under
`/var/tmp/proofofwork-deploy/recovery-publish-df4d56da93ce-20261002T042258Z-boost-back-center/public-audit-evidence/`,
including the actual final audits, publisher and HTTPS receipts, live browser
observations and four screenshots, browser-test log, build receipt, historical
archive preservation records, staging resume plan and census, postflight, and
Caddy comparison. Preservation was creation-only and hash-verified under the
continuous deploy lock, private 0700/0600 modes, and unchanged capacity checks.
The local preservation receipt SHA-256 is
`87d29f450ea1c0d11372c79e11c1aab35a069ec423d79e4af13d9313146080a7`.

### Native Computer DNS and namespace search correction — 2026-10-02 UTC

The approved update adds DNS beside IDs in Computer through `?folder=dns`, the
desktop sidebar and phone More menu. It shares focused DNS claims, owned names,
registry search and subdomains while keeping the account. AMO keeps
resolver updates, transfers and sale tickets. Verified coverage, confirmed
ownership periods, Mainnet gating, local signing and transaction recovery remain
required; failures remain unavailable or last verified.

Live QA exposed an inherited suffix bug: DNS search used `@proofofwork.me`, so
bare `work` matched every row and `alice.pow` matched none. Each list now passes
its displayed suffix: DNS uses `.pow`; IDs retain `@proofofwork.me`. No protocol,
fee, API/server, schema or signing flow changed. Root registration remains
1,000 proofs plus miner fee; subdomains remain 546-proof self-payments plus fee.

Initial release `835e30258d23-20261002T052338Z`: commit
`835e30258d23eb6c5261e41159fec8e3b3245d6e`, tree
`ed333d82d474456bd88b88d03d4a134385c31328`. Managed archive:
`/var/backups/proofofwork-ui/releases/proofofwork-ui-release-835e30258d23-20261002T052338Z.tgz`,
SHA-256 `01ba8b4aae057470e03fb0435b148bc267864cd0677359fb76dcc238e5dcc664`;
provenance/live-manifest SHA-256
`d25bf8d360b04d15c0ebfed5b4108f36f768759cd433f5b3a24e2ee2d5f6d1cb`.
Nine prior rollback roots were preserved; the preceding UI became the tenth at
`/var/backups/proofofwork-ui/rollback-roots/proofofwork-www-pre-835e30258d23-20261002T052338Z`,
manifest SHA-256 `63693d8af1dfbd7052b160c5982821ff6a1edca3c28e9a367d49bb1a2c63ebd6`,
tree SHA-256 `9c8cfc70c236758763978e2469a99f556cbc3f3343011d488f83828ce396f9ce`.
Initial HTTPS passed 885 public files across 15 roots, apex redirect, sidecar and
provenance; 59 NFT files passed managed-root verification. Receipt SHA-256:
`4a7ec6d923cb8336ad295c0c458789cfc90ebeba6bf52518fdfcad9f0f80db5d`.
The initial release remains history.

Corrective release `26500e4d2ff7-20261002T054938Z`: commit
`26500e4d2ff743d65a0ca2b4dc06bbd5f62b27ea`, tree
`1d13d6263b992403c1d58f334c4adc42e3c6d85b`. Managed archive:
`/var/backups/proofofwork-ui/releases/proofofwork-ui-release-26500e4d2ff7-20261002T054938Z.tgz`,
SHA-256 `fa49655b7e09949b82eed67da5d0dae7ef1758a46f21c90e21d0da8f6136740c`;
provenance/live-manifest SHA-256
`62c9c67a71f7f0366db1e240774780cf5c5df93e2161518c84ce0c0b054d289d`.
All ten prior rollback roots were preserved; the initial 835 UI became the
eleventh at
`/var/backups/proofofwork-ui/rollback-roots/proofofwork-www-pre-26500e4d2ff7-20261002T054938Z`,
manifest SHA-256 `d25bf8d360b04d15c0ebfed5b4108f36f768759cd433f5b3a24e2ee2d5f6d1cb`,
tree SHA-256 `f8d0e3c0d7acb7a001482cc49afa8a0c696b2b6d8b0d181a5231286c921a39e9`.
Publisher-log SHA-256:
`a2be0b65f67c4fa7d6d24889a99526a2e3d578a1b3d313b687ed8ebf052c81f3`.

Three preservation steps kept the unchanged 5 GiB scratch ceiling. The first
exact user-approved historical move released 219,947,008 allocated scratch
bytes by preserving
`/var/tmp/proofofwork-deploy/proofofwork-ui-surfaces-db853f434f9b-20260930T011125Z`
at
`/var/backups/proofofwork-ui/transport-evidence/historical-input-computer-dns-20261002T052000Z/proofofwork-ui-surfaces-db853f434f9b-20260930T011125Z`.
Exact plan SHA-256:
`2fb7b0bc20e88ad9760aefbe7781ff198e44e9925fcc0bef92260fc8a282dbf3`;
successful apply-log SHA-256:
`ebf714819caeaea3fc70b59a7f1019c0a63ba644a2f89d856d6e998b5ae94c81`.

The corrective receiver verified its input, but the outer `recovery-stage` gate
refused a 60,170,240-byte deficit before stager/publisher execution. A second
exact user-approved historical move released 220,930,048 allocated scratch
bytes by preserving
`/var/tmp/proofofwork-deploy/proofofwork-ui-surfaces-9d46289661d5-20261001T023414Z`
at
`/var/backups/proofofwork-ui/transport-evidence/historical-input-computer-dns-final-20261002T061000Z/proofofwork-ui-surfaces-9d46289661d5-20261001T023414Z`.
Exact plan SHA-256:
`3ce5df498ff347e4521d8a68f0b96a6021ec9517e9b1da7d749a6e4f5dc1aa39`;
successful apply-log SHA-256:
`af105e69c10ebe0ba2f61f173ee22827e4f4324188beb859d190e9998de0835c`.

The first continuation, plan SHA-256
`1cd80d94d4f1efc8d73626a9fba4b96c542ee5b36e627382d049d7b122317a78`,
passed the outer gate but the installed `stage-private-root` guard refused a
507,904-byte deficit before stage creation/publication. Within the approved DNS
deployment scope, ten freshly generated completed or failed task proof artifacts
were preserved at
`/var/backups/proofofwork-ui/transport-evidence/current-task-computer-dns-final-20261002T114500Z/`.
Exact plan SHA-256:
`66aabb73fb6a2c8eb4fd4ae5904b2719ef313e1eb7e34658a4ab21b488eb9729`;
successful apply-log SHA-256:
`2fb3605115a9c02ab2af31a0b06704ffde3dbaf44f750eab6b06d355f4934521`.
The ten moves released 598,016 allocated bytes. All three steps kept continuous deploy locking and
non-replacing same-filesystem renames, preserving contents and metadata except
recorded root rename ctimes. Descendant ctimes, live UI, rollback roots, current
source, candidate authority and Caddy were unchanged. No history was deleted or
retention/capacity policy loosened; detailed inventories and both failures
remain protected evidence.

Resume2 passed under staging-only plan SHA-256
`a76b1cb900524265997dbbc19eca99bbda979a6fb347c8de79fd7b26c58b7118`,
without repeating transport or overwriting failed attempts. Full source
verification passed. Source admission, publisher and audits retained the
original final plan SHA-256
`0448dfc9153fd7e15976e3e25ee09bd945917e66c4e7bfb57ed8d1571e3310e1`
and `computer-dns-final` authority.

All 26 native/focused DNS and shared DNS-subdomain browser cases passed,
covering namespace/owned searches, ID defaults, desktop/phone navigation,
registry errors, Mainnet/navigation races, AMO reads and receipt restoration.
TypeScript, UI contracts and feature hygiene passed. Live QA verified Computer
and focused DNS at 1440/390 widths, bare/full searches, disconnected refresh,
44px anchors and no document overflow, More focus and AMO handoff, without
wallet connection or transaction. Four-capture/eleven-check receipt SHA-256:
`f8baafaeb6124d6c553d549e90f73fed704a0d2f0c59399a7afe204041e8770f`.

Final HTTPS passed all 810 public files across 15 roots, apex redirect, sidecar
and provenance; 54 NFT files passed managed-root verification. The 885-to-810
difference is five older duplicate hashed assets per host; served references
passed and older archives remain retained. HTTPS-receipt SHA-256:
`87a720f337711875bc29c1205de07d42b9cb69005de528ac31e88e5bd1dc606f`.
The ordered full/fresh 20-second audit passed all 15 current-run hosts, zero
reuse and no resume, followed by the ordinary ledger audit at snapshot
`05168953a03b0a3283e094fb`. Actual surface JSON SHA-256:
`6ab57648a34f6f4aeb5f0a55ec9c054adc0a60d2335ea570bb837d5f6a5c4790`;
ordered audit-report SHA-256
`8a870aa7acda4fcd3514382ab8a0051fbdac186a078c8297d91ba015fe78ec0d`.

The original postflight reader stopped twice at a helper metadata assertion;
helper bytes were unchanged and an access-time cause was not conclusively
reproduced. A reviewed creation-only O_NOATIME/O_NOFOLLOW reader with stable
full-metadata reads passed live/archive/provenance and all eleven rollback
roots without changing production code/configuration. Postflight SHA-256:
`4a011d6fb4cf986413379e4b97494343d1f7ed774885753173ba6b6cd27e17cc`.
Caddy's full runtime/config identity stayed unchanged; comparison SHA-256:
`0845253914523eb4120ba7f6fe311dc24a2505df659a2d838b4611ee5880d9ce`.

All 32 accepted evidence files (603,642 bytes) were preserved creation-only at
`/var/tmp/proofofwork-deploy/recovery-publish-26500e4d2ff7-20261002T054938Z-computer-dns-final/public-audit-evidence/`,
with private 0700/0600 modes, continuous deploy locking, SHA verification and
unchanged capacity gates. Preservation-receipt SHA-256:
`fa751f27af530b7d52ee7af2f6513100c2717ae6c1593d6b398789474275ea9b`.

### Audit 30 production release (2026-10-03)

Commit `38ac6e2bff2ac16890724e5213346ef8a3ebd186` and tree
`8b9b5e3cd47aa8e4204da717350a629176e30da6` are the source of the deployed
API/worker and frontend. Node release `38ac6e2bff2a-20261003T042000Z` completed
its guarded exchange at 19:54:53 UTC. Core, electrs and PostgreSQL retained their
process identities; the API and worker acquired new identities. Recovery material,
ordered Sep29/Oct3 backup pins and the V6 retention checker remain protected.
Earlier refusal and rollback receipts remain dated history.

Production acceptance passed at 20:22–20:27 UTC: 587 fetched ID transactions,
508 confirmed winners, 20 pending candidates, 565 confirmed and 22 pending registry
transactions covered; 49 event checks passed, and 102 parity checks passed their
acceptance gates with the two historical AMO warnings retained. At stable Core
969758, the wallet returned HTTP 200 with readiness, balance and capacity verified.
WORK verification covered 1,006 rows, six full/display levels and 1,006 independent
Core anchors. Both positive WORK reads passed all sixteen predicates; complete
scoped POWB/INCB listings contained one/zero records. Both production acceptance readers stopped
and restored their backup timer windows.

The original sixteen mailbox bodies were repaired to exact chain bytes. Fresh
DB parity and subsequent public HTTPS verified all 619 confirmed bodies and
identities across 33 actors. The pinned frontend helpers verified the one classified
HTML body and its derived attachment while preserving raw bytes. Explicit attachment
rendering, pending mail and broader financial completeness remain outside this scope.

Frontend release `38ac6e2bff2a-20261003T190512Z` published at 20:58:18 UTC. Its
manifest is `11b64113fde307747331cde063c79e9846a28d43d169b82f93eea356b3c0d29d`;
archive SHA-256 is `cad4db706607add7e11e3e829824d2a496f3c94ab74ada0285931cff64a8e0a9`.
At 21:04:38 UTC, HTTPS verified 810/810 public files, fifteen hostname roots and
the apex redirect against matching archive provenance. All sixteen source surfaces,
818 protected input entries and prior rollback roots remained preserved. Guest
browser smoke loaded Mail, IDs, Credit and complete scoped bond histories at Core
969761: POWB Open 1/Sealed 0 and empty INCB. Caddy remained unchanged. Full-copy
5 GiB evidence-stage and separate global scratch gates, root-filesystem 10 GiB
free-space/64 MiB growth/128-inode reserves stayed enforced; no historical deletion
or limit reduction occurred.

[Action 72 API/mail evidence](audits/2026-10-02-audit30-remaining-phase-execution.evidence.json)
and [final HTTPS receipt](deploy/audit30/verification/pow-audit30-item2-ui-https-smoke-exact-v1.json)
record these scoped results. Release handoff does not close the separate migration,
physical/PITR/capacity, custody/dependency or final global Audit 30 gates. Earlier dated
11b9, 265 and d4 sections remain operational history.

### Publish production release — began 2026-10-03 UTC; final verification 2026-10-04 UTC

Application commit `d5a8493119baf48231cab2db34883169399a41be`, tree
`938354edb5174f320fbcf284e66a1c5532885a1d`, is published as release
`d5a8493119ba-20261003T222517Z`. Deployment-only tooling is separately pinned
to `b35829846c105cfa5e9b50e7df3de1a1ebfbe738`, tree
`f7f6f57bc1f9d3dbd780c892a5ccdb5c1af53017`; tooling does not relabel the app.
The final current serving/provenance receipt is `201fcf4897c1eaf9cd0062476ed00f00fa277af10d3c9f3628d1df6ce10425b6`.
The fresh managed archive is 213,287,253 bytes, SHA-256
`fc4f3d4d61ead3b3bac5dac1c9d967bcee6992bcd79b1759130b15fe43a3ca66`,
with seventeen managed roots and sixteen public hostnames; NFT remains
Computer's verified alias. UI publication receipt is `5555b7346e2c423fc7861933ff34121fcf2592105315fe5a3494bff562a37ce2`.

The Node guarded exchange completed at 23:02:26 UTC; final production
acceptance `6f8a8327a4442547d54eea2e4d52feca0cb04ca20ddc5a8e4a86ed33169f4121` passed at `969778/000000000000000000003a2ca37e47607a8f2aa0ddc296786bcdafee61507b34`.
The current release-controller SHA-256 is
`09afe5ddd243a796ea9c830b0041924747eb77a3803a3cfe56a3279cd24bf670`.
Current UI stager/provenance/publisher hashes are respectively
`9b3f8dbf789051e6700542e38da479f7fd312bc8f52679dcdc40a1fffe2d3687`,
`5fc8a909bcc80e459f1ecff07418ab1998dd5121f96db0598cce25898b34deca`, and
`1dcea307e0c769aade93878efebc1a6c5cb0c1f8cf8522998c7a1f80df77bb29`.
Their preserved promotion evidence is linked in the release audit; older dated
helper tables and Audit 5 pins remain historical evidence.

Caddy config `07498aaf20376c0aa3f3de1802337fa5a657288ec743a08dd2ba04cf1c250c58` passed `5e4e3c0e8b34399a5cf6fe06ee050b437e0b44a56547ece6e469ce1d3bded9df`.
Only the exact Computer bridge route permits the three trusted framing origins;
ordinary Computer remains denied, and Boost/Publish can frame Computer.
Off-host HTTPS `1d8a378c80e92835a508d02619d1aa180e1b1e29d74db530c3001af1fe3b2cac` compared `1,044` files,
all sixteen public roots and the apex redirect with the exact managed archive.
Focused public verification passed 13 checks / 16 requests, receipt
`a83a4fc8caf84dd9b0a7312b6295a30b1c0db8b6df794fe8a0ad3894d6b9dac8`.
NFT's 66 archived alias files retain their prior verified Computer alias proof and
were excluded from public hostname requests. The original collector exit 143
produced no receipt; its SIGTERM trigger remains unknown. The same committed
verifier/settings passed the tty retry with retained pinned inputs.
Production guest-editor/browser preview verification is `85c941d43e9350012e6e9b5ff0c879e94c2c7e687285c9cc3224fbda3adb5ec5`.
The confirmed article-detail limitation is `not exercised: no confirmed articles available`;
local synthetic body/review tests do not substitute for a live article receipt.
No production wallet/identity signing or transaction was exercised. The initial
Caddy version-pin refusal stopped before mutation and remains preserved separately
from the later exact-version/binary-pinned successful retry.

Original stage refusals, checkpoint/origin refusals, inputs and helper bytes
remain preserved. The completed candidate admitted 262,606,848 measured
conservative bytes without changing the 5 GiB scratch ceiling or original
452,718,592-byte full-copy guard on the evidence filesystem. All retained roots,
Core/Electrs/PostgreSQL identities, recovery material, holds and masked prune
timers retain their documented protections. No historical deletion occurred.

[Publish release audit](audits/2026-10-03-publish-product-release.md) and its
[compact evidence](audits/2026-10-03-publish-product-release.evidence.json)
record final scope, refusals and receipt pins. Release announcement:
[verified X post](https://x.com/proofofworkme/status/2106537799943868594). Prior dated release sections remain the
state observed at their own handoffs, rather than current serving authority.

### Publish writer and Mail follow-up — 2026-10-04 UTC

Application `eb5e8c70cb0df99fa50ff4d94be1f3ab69546d09`, tree
`ee3b85ea5ac58c30e31ff5e6774d01fad6303f4d`, is now serving as
`eb5e8c70cb0d-20261004T005638Z`. Deployment-only recovery tooling remains
separately pinned to `8062c68a4df570904fbb700c96bfee0764f6f309`, tree
`2bb63c280f748b11ac3422b88c87003bd7271019`; it does not relabel the app.
The serving/provenance manifest is
`b9e89168f9763a04fe3b3f9122303933e3a18bff4d7f354de71f10d4bf0427c2`.
This dated handoff supersedes the prior Publish section's serving identity;
its original release and evidence remain preserved.

The article writer uses normal page flow at `publish.proofofwork.me/write`
and Computer's `?folder=publish&write=1` route. Mail Compose selects Mail,
Boost or Publish. Publish preserves the complete scoped Mail composition before
opening its separate article draft. Confirmed article self-sends project through
the existing Inbox/Sent path with compact verified metadata and exact full text;
the reader requires fresh matching transaction evidence. The existing Boost
identity and engagement protocol, local signing, payment lanes and aggregate
100,000-byte OP_RETURN script budget remain authoritative.

Node production acceptance
`74fe79da0eb11c71d469037e0d4f9cc0ee84b2ba3406c5552924d20ff69d93f4`
passed at
`969783/00000000000000000001f5156b6bd78db9a946ea0e74f086e2379b6495e33982`
with runtime
`0c2c42c315a24c534c4c6741d6faca413dab14eb93dfb322791a1572b1f4f4ae`.
Final Node closeout
`c8139babec89e9a40493ba811085c42a831c3edb89ed32d565e4fb471b618725`
verified IDs, 49 event checks, 102 parity checks and all 1,006 independently
anchored WORK listing rows. Core, Electrs, PostgreSQL, timer states, retention
holds and prior recovery material remained protected.

UI staging admitted the measured completed candidate at 263,041,024 conservative
bytes under the unchanged 5 GiB scratch ceiling. The original 478,883,840-byte
full-copy guard was retained on the evidence filesystem. The initial staging
refusal and all eight records remain preserved. The first source attempt
refused the exclusive deployment lock before creating source outputs or reading
its input; its historical lock holder is unknown. A fresh source-only attempt
passed without replaying staging. The clean detached source and candidate
provenance verified the exact application commit/tree.

The managed UI archive is 211,800,485 bytes, SHA-256
`789e5969e4348d4c9d8d328fb6d04ff94f555071012e253ce51f1e078b5d6319`.
Guarded UI publication completed at 01:45:59 UTC with all three prior rollback
roots unchanged and a new rollback root exactly matching the prior live UI.
Installed helpers and Caddy configuration remain at the pins in the preceding
Publish handoff; no Caddy reload or historical deletion was required.

Off-host HTTPS receipt
`9d159c1eb160ac8cad5c4bffd0570b48ca5657b76ac755e70677481962de9d82`
verified all 992 public files across sixteen hostnames, the apex redirect,
archive, checksum and provenance. The seventeen managed roots include NFT's
62 archived alias files, which are excluded from public hostname requests.
Focused public verification
`c1e37a11a987ed571b58dec0af301981c709fd8df9fe4bf696be29aa8058ebe9`
passed 16 checks / 21 requests, including writer routes, exact build assets and
identity bridge policies. Guest browser receipt
`2f54b659aa91717a086945647d50f15d0011d58b8cd05fad9a4b0d534311143f`
verified inline preview, reload, Back/Forward, normal document scrolling and
restoration of the original empty draft. Connected Mail handoff and confirmed
article detail/self Inbox/Sent remain live-unexercised because the browser was
a guest and the complete article feed contained no confirmed articles. Local
fixture tests cover those paths; no production signing or broadcast occurred.

The [follow-up release audit](audits/2026-10-04-publish-writer-mail-release.md)
and [compact evidence](audits/2026-10-04-publish-writer-mail-release.evidence.json)
retain exact bindings, tests, refusals and qualifications. The single verified
[follow-up announcement](https://x.com/proofofworkme/status/2106562933551436262)
was published at 01:51:56 UTC. Documentation-only closeout does not create a
second announcement or relabel the deployed application.

### Publish responsive layout fix — 2026-10-04 UTC

Frontend application `331f80cd56f5340d010e01bd8987d482a1fd5c5d`, tree
`47e3328003ac4c45b6542af0550e1d98a0424458`, is serving as
`331f80cd56f5-20261004T021259Z`. Its serving/provenance manifest is
`d23ef1a49e26cc95e6543d1e63fb201c1bb109a1050a8ecdfe6fde766e70920c`;
the 211,682,419-byte managed archive is
`364d171f273f3b9b8b828a91bc01fd61b2183760d064594ed3159d22897dc716`.
This dated UI handoff supersedes the prior section's UI serving identity. This
release performed no Node, Caddy/configuration or installed-helper deployment.

Publish inherits Boost's responsive shell instead of overriding its navigation
tracks. Live 960px verification observed the rail shrink from 230px to 76px and
the article column grow from 715px to 869px. Tablet and mobile navigation passed;
the writer remained a standalone page. Twenty focused browser checks and the UI
contract passed. The exact clean seventeen-root build and source attestation
passed; publication completed at 02:43:28 UTC with all four prior rollback roots
preserved and the previous live UI retained as a fifth root. The unchanged HTTPS
verifier checked 992 public files across sixteen hosts, exact archive/manifest
bindings and the apex redirect. NFT's 62 archived alias files remain separate
from public hostname checks.

The initial full-copy scratch refusal and eight evidence records are preserved.
The supported recovery admitted the measured 263,602,176-byte candidate under the
unchanged 5 GiB ceiling, retaining the original full-copy guard on the evidence
filesystem. No historical cleanup or guard relaxation occurred. Production
browser checks used a guest wallet; no signing, broadcast or confirmed article
detail was exercised, and the article feed remained empty.

The [layout release audit](audits/2026-10-04-publish-layout-release.md) and
[compact evidence](audits/2026-10-04-publish-layout-release.evidence.json) retain
the exact receipts, qualifications and unmodified screenshots. The single
[verified announcement](https://x.com/proofofworkme/status/2106577338561626243)
was published at 02:49:10 UTC. Documentation-only closeout does not relabel the
application or create another announcement.

### Search product production release — 2026-10-04 UTC

Search is live at `search.proofofwork.me` and Computer's `/?folder=search`.
Corrected UI commit `471a30c419913286ee939c9d4c6c9d9c49c1405f`, tree
`f549a2e83a4df08054e01df3988e6814c0ed0ced`, published as
`471a30c41991-20261004T122500Z` at 12:56:14 UTC. Node/API remains commit
`92eb5fbdaacfd05955dae6d994586850f93944b9`, tree
`38f8a52eddd109fafcc88eddbd6c7b970ae6aa93`, release
`92eb5fbdaacf-20261004T111041Z`.

The unchanged strict production IDs, events and parity gates passed at stable
checkpoint 969838. The independent Search HTTPS API matrix passed six
assertions at that checkpoint; the corrected guest browser matrix passed seven
assertions and four desktop/phone captures through checkpoint 969844. The full
HTTPS asset verifier passed 1122/1122 files across 17 public hosts at
13:02:12.390 UTC, binding the final eighteen-root archive and serving manifest.
These are dated observations, not a permanent tip or mempool-completeness claim.

The independent `proofofwork-search-index.timer` is installed, active and
enabled. Node release `92eb5fbdaacf-20261004T111041Z` bounded the generation
copy and preserved the earlier ready index under the existing statement/runtime
limits. Search's derived schema,
copies and retention do not change canonical registry/economic history or
gate the economic worker. Authority/economic-service identities, previous
timer states, retention holds and earlier Node archives remain preserved.

The corrected UI reuses the Search Caddy/helper installation from release
`9d64a4668a9a-20261004T105542Z`. Exact corrected source bytes, prepublication
helper pins and a fresh postpublication Caddy file/version identity proof
verify that reuse; this correction performed no new helper/Caddy installation
or reload. All six earlier retained UI roots were preserved, and the former
live UI became the final release's additional rollback root. The separate
same-commit `471a30c41991-20261004T120555Z` attempt remains a preserved
pre-intake lock refusal, with no new inputs/archive or live-root change.

The [Search release audit](audits/2026-10-04-search-product-release.md) and
[compact evidence](audits/2026-10-04-search-product-release.evidence.json)
retain exact application/installation identities, producer hashes and all
failure qualifications. The single [verified announcement](https://x.com/proofofworkme/status/2106731874592723185)
displayed 09:03 America/Toronto (13:03 UTC, minute precision) and was verified
at 13:04:04 UTC. Documentation-only closeout does not relabel the deployed
applications or publish a second announcement.

## Content tips

Boost, Publish articles, and their Computer workspaces share a Tip action with
Proofs / WORK selection. Proofs default to 546; custom positive whole-proof
amounts remain exact, subject to funding and network dust rules. WORK accepts
positive exact amounts with up to sixteen decimal places, down to
`0.0000000000000001 WORK`; the wire amount is a canonical positive Q16 integer
bounded by the 21,000,000 WORK supply cap. Miner fees are separate. WORK tips also
pay the existing 546-proof WORK registry mutation fee. There is no Boost
registry tip fee.

Both currencies route to the target's current confirmed content owner. A display
ID does not determine payment authority. Ownership, confirmed funding and WORK
admission/capacity where applicable are checked before signing and before
broadcast. The prepared review shows the selected currency, exact tip, recipient,
registry payment where applicable, miner fee, change, inputs and protocol records.
Wallet signing stays local; signed transactions must preserve the review.

The existing proof record remains unchanged:

```text
pwb1:tip:<target-txid>:<exact-proof-amount>
```

Its pre-carrier owner-directed proof payments must equal the declared amount;
there is no legacy registry-paid tip fallback. The additive WORK record is:

```text
pwb1:tip2:<target-txid>:<canonical-WORK-id>:<amount-subatoms>
```

The canonical WORK id is
`d4e5ebf11d104d6a63fb74e42094364b25a5f7199a09e5c0e71408972466a8b8`.
A WORK tip must match exactly one accepted same-transaction canonical
`pwt1:send3` transfer with the same payer, exact Q16 amount and historical current
content owner as recipient. Final canonical raw block replay must accept the
transfer, exact registry output and movement claim; token-verifier preparation
alone cannot grant the association. The association is derived from final replay
evidence even when the raw replay path bypasses preliminary token-verifier
preparation. Missing preparation metadata does not invalidate an otherwise fully
verified association. Existing rejected projections require a scoped replay-backed
repair; changing the worker alone does not rewrite indexed history.
`scripts/plan-boost-work-tip-repair.mjs` plans the explicitly reported
`45986377795f670e33b7173e8d7a4d15d7842e1acfe4a623379af2013692585a`
association repair from retained block replay and matching first-party Core bytes.
It checks the event-set commitment and exact historical rows, then emits a
serializable, compare-and-set SQL transaction changing only the tip application
payload and its update timestamp. Canonical rows, token balances, transition
evidence and payment amounts remain unchanged. Its public chain-evidence fixture
and rejection tests are included in `npm run check:boost-tips`.
A WORK-tip transaction has exactly one
`pwb1:` carrier and one `pwt1:` carrier, preventing the same WORK transfer from
signaling another Boost action. Decoded bytes alone cannot establish accepted
transfer or tip validity. An association rejection clears its application signal
evidence while retaining the raw canonical Boost outcome for replay and parity. The writer makes no owner-directed proof tip payment,
places the 546-proof WORK registry output after the Boost carrier and before
`send3`, and omits `pwm1:` Mail because there is no Mail delivery payment.

A transaction contains at most one tip carrier across both forms, including
malformed matching carriers. Repeated tips in separate transactions remain
allowed. Both forms use the indexed `boost-tip` kind. Confirmed activity exposes
payer, currency, exact amount and transaction; proof and WORK signal lanes count
their respective accepted amounts once. Pending records remain visible without
establishing confirmed totals. Log and Search preserve exact source amounts,
canonical token identity and target references.

Proof tips also write one `pwm1:m:Tip <amount> proofs for ProofOfWork content
<target-txid>`. That ordinary Mail envelope owns its existing payment-flow and
network-value contribution once. For WORK tips, the accepted WORK transfer owns
its existing registry fee and WORK movement economics once; the tip association
adds neither Mail delivery nor another economic delta. Growth observes both tip
forms and existing companion Mail/WORK attribution. This does not activate the
separate Boost accounting proposal or rewrite historical H-1 values, WORK terms
or INCB issuance. A standalone historical proof-tip carrier without Mail remains
inspectable without gaining a new canonical Boost economic contribution.

Signed tip txids are persisted before broadcast in Transaction recovery, with
currency and exact quantity retained. Unknown outcomes block another tip to that
target; unknown WORK outcomes also protect wallet-wide WORK capacity across tip
targets until first-party status resolves them. Failed status reads preserve
evidence. Confirmed, pending and dropped status remain distinct, and wallet
rejection retains the entered currency and amount. The article reader retains
its spaced header and accessible Back to articles arrow on standalone Publish
and Computer.


### WORK tipping deployment and verification

The [WORK tipping release planner](deploy/work-tips/release.py) captures current
runtime bytes read-only and prepares an exact committed candidate in a private
`/tmp` directory. Its [scoped controller](deploy/work-tips/scoped-node.py) changes
only `server/proof-api.mjs`, `scripts/backfill-proof-indexer.mjs`,
`server/boost-projection.mjs`, `server/boost-growth.mjs`, and
`src/shared/protocol/boostTip.mjs`. Three-way merges preserve accepted live
overlays; any explicit resolution binds captured, base, repository-candidate
and merged hashes. Dependency closure, service and gateway identities, source
provenance and rollback preimages remain fenced. The
[rollout supervisor](deploy/work-tips/rollout-node.py) holds Search with its
existing pinned controller and restores it only after verified application or
rollback; incomplete recovery retains the hold for supervised resolution.
Recapture after a concurrent release before preparing the final plan.
When the validated effective change is exactly the indexer script, the controller
checks that neither the baseline nor candidate API import closure loads that
script, preserves the API process and gateway identities, and drains/restarts
only the worker. It replaces and rolls back only the changed file, retaining
all source, dependency, Search and authority fences. This preserves verified
process-local Permission progress. Any other source-change set follows the
full application drain and restoration path; activation policy cannot be
selected by a manifest flag.

Local verification includes `npm run check:boost-tips` for codecs, protected WORK
capacity and canonical tip application, `npm run check:boost-tips:deploy` for the
scoped controller and release planner, `npm run check:growth`, and
`npm run check:search`. Browser coverage exercises Proofs / WORK selection,
sixteen-decimal input, exact review, unchanged signed outputs, WORK readiness,
recovery protection and both standalone/Computer readers. Complete the existing
Publish, WORK precision, ledger, hygiene and mandatory release synchronization
gates before announcing the release.

## Content tipping release — 2026-10-06

Release `7bad9495d118-20261006T180919Z` serves the exact clean source
`7bad9495d11866cd9e8a177b39769e4ae47875b6`, tree
`4fd21d3828974cc5ef465e4af654e13baee5fc88`. Its eighteen managed roots
include Boost, Publish, Search and Computer. Production HTTPS verification
passed for all 1,224 public files and seventeen hostname roots at
18:46:24.850 UTC. The managed archive SHA-256 is
`36b1a072ed28d174cb338a454d3998be4656678ea0a3655be13cbbc98848501e`;
the serving manifest SHA-256 is
`6cfcd207286449e9a3d5474b00e8eb3f03a96ad7b83f7320edb8c4fb1128853a`.

The node update overlays only five existing runtime modules and one new tip
protocol helper. Existing active audit changes were preserved; all 188 expected
source hashes matched afterward and API/indexer services remained active.
Rollback preimages and the scoped controller receipt are retained under
`/data/proofofwork-release-backups/content-tips-20261006T181034Z`. Canonical
Mail accounting remains the sole payment-flow contribution for the app's tip
transaction; the Boost tip record adds no second economic delta.

The initial source phase ran before the required staged archive existed and
stopped before live mutation. Initial full-copy staging then correctly refused
the five-GiB scratch ceiling. The supported preserved-input continuation built
the candidate in evidence storage and admitted its measured allocation, without
changing capacity guards or deleting history. All prior UI roots and failed
attempts remain retained, with the previous live UI preserved under
`proofofwork-www-pre-7bad9495d118-20261006T180919Z`.

Live browser checks covered Boost and Computer Tip controls, Publish's default
546 and exact custom 1,234 amount, article header spacing and Back navigation.
A checkpoint transition initially failed closed; fresh reads and the visible
Refresh/Retry controls restored verified article evidence. No live financial
transaction was broadcast. Full source bindings, local regressions, browser
checks and production receipts are recorded in
`audits/2026-10-06-content-tips-release.evidence.json`.

The single verified release announcement is
https://x.com/proofofworkme/status/2107543307748348184. Documentation-only
release bookkeeping does not publish a second announcement.


### Jobs v1 infrastructure contract — 2026-10-07

Jobs uses `jobs.proofofwork.me` and Computer's `/?folder=jobs`. The additive
`pwj1` version-one body is ordinary `pwm1:m:` Mail with optional normal Files,
not another OP_RETURN family or economic contribution. See [JOBS.md](JOBS.md)
for the frozen agreement, signer authority, lifecycle and exact accepted reward
rules. Confirmed replay begins at admission height 970404, with independently
Core-verified parent 970403 /
`00000000000000000000cf98017be585521a2a84e4030e20021565479c6218fe`.
Earlier Mail remains historical Mail without retroactive Jobs authority.

`/api/v1/jobs` and `/api/v1/job` require complete raw candidate discovery and
canonical Mail evidence at one authenticated checkpoint. The supervised
`--bootstrap-jobs-candidates` scan covers every block from the admission boundary
to its exact checkpoint; hot indexing advances the marker contiguously. Missing
coverage stays unavailable rather than reporting a zero-job success. Invalid
records remain inspectable and do not alter accepted state. Log adds Jobs
validation alongside existing Mail identity; Growth observes confirmed Jobs
payments without counting them twice.

The [Jobs release runbook](deploy/jobs/README.md) preserves current node overlays
with a hash-pinned scoped merge and Search hold. UI publication adds the twentieth
managed root, nineteenth public build, complete prior-asset closure and guarded
Caddy host activation. Production acceptance completed on 2026-10-08 UTC
(October 7 in America/Toronto); the [release record](audits/2026-10-07-jobs-v1-release.md)
binds source `fc396c9a9abd`, the scoped runtime, complete discovery and the
verified twenty-root UI release. Existing protocol and economic rules remain authoritative.

### Jobs WORK rewards — metadata version 2

Jobs accepts rewards in proofs or the fixed canonical WORK credit. Version-1
schemas, bytes, first-admission boundary and replay remain intact. Metadata
version 2 opens at 970577, after independently Core-verified parent 970576 /
`00000000000000000001bc401b09150a6f092579644cc5616a828949f48bbd1d`.
The public reader verifies that parent alongside complete existing Jobs discovery
and exposes version readiness before the local writer can prepare version 2.

WORK Paid state requires an exact same-transaction canonical Q16 `send3` to the
assigned historical worker, its separate 546-proof WORK-registry payment and
ordinary worker-directed Mail signal. Jobs compares the accepted relational
WORK transfer to its exact sealed raw replay and payment/movement claims; a
decoded carrier alone cannot establish settlement. Missing evidence fails
acceptance closed. The existing WORK engine owns balances, fees and network-value
attribution once. This update adds no database migration, reward conversion,
escrow, new economic formula or Jobs registry fee.

Upgrade the existing three Jobs helpers through the runbook's explicitly
reviewed, source-commit/hash-bound helper mode. Shared runtime changes remain
three-way merges over the captured active source, preserving native transition
storage and accepted Audit31/Code/Pages/Permission overlays. Capture complete
dependencies and service identities, preserve rollback bytes, and restore Search
only after verified application or rollback. UI publication retains the current
complete 22-root V5 contract. All release synchronization checks remain mandatory.

## Social YouTube playback headers

Boost, Publish and ordinary Computer pages allow frames from only the added
`https://www.youtube-nocookie.com` origin for click-to-load video cards. Boost
and Publish retain their exact Computer identity-bridge allowance. Code keeps
its existing bridge policy; other app parents gain no video-frame permission.
The exact Computer identity bridge and the Pages runner continue to deny
video frames. External poster images use the existing HTTPS image policy.

The browser derives cards from allowlisted YouTube video URLs. It downloads no
video through the ProofOfWork API and requires no API key, indexer migration or
protocol change. Publish reader cards wait for confirmed exact body verification;
video loading does not establish chain authority. The player uses the existing
`strict-origin-when-cross-origin` referrer policy. Deploy the reviewed Caddy-only
change with the scoped installer after the exact UI release is published, retain
the previous config, validate before reload and verify the effective headers.

## Mandatory release synchronization

Public frontend builds generate product-specific `index.html`, a generic
`app.html` without a product-root canonical, a `noindex-app.html` for internal
and editor routes, and host-specific `robots.txt`/`sitemap.xml`. Root documents
include static public introductions and links, not chain snapshots. Caddy serves
only recognized document paths through these shells; missing resources and
unsupported paths retain real HTTP 404 responses. Browser transaction/name
paths and Publish `/write` preserve their existing application behavior.
Private query states receive a noindex response header as well as HTML metadata.
The Pages runner receives its noindex policy through response headers. Its bytes
are fixed once published, because publication refuses changed bytes under a name
the live bundles reference. A runner change therefore needs a new file name;
`pages-runner-v2.html` is the current one. The Caddyfile lists every served runner
name in each runner matcher and must be installed and verified before the release
that introduces a name is published: without it the new page receives the parent
policy, which blocks its bootstrap and omits its sandbox. Publication carries the
previous `pages-runner.html` forward for tabs that are already open. Keep its name
in the Caddyfile while that file is served by the live or any rollback release.
Static shell files remain byte-verifiable release artifacts and do not contain
user state. API proxies, CSP, sandboxing and accepted node runtime overlays are
unchanged by this frontend discovery policy. Publish's additional content
rendering contract is described below; other public details retain browser
verification.

### Publish article rendering service

The UI host runs `proofofwork-publish-render.service` on `127.0.0.1:8084`.
It uses the pinned Node 24.18.0 runtime and only the existing private Boost API
at `http://10.77.0.2:8081`. No database, indexer or signing access is added.
Caddy sends recognized public mainnet article requests, `/articles`,
`/articles-sitemap.xml` and `/publish-render-provenance.json` to this service;
private query states keep their noindex shells. The service returns no-store
responses and bounded verified content as specified in [PUBLISH.md](PUBLISH.md).

`deploy/publish-render/package.py` captures current pins, packages exact committed
source, transfers admitted evidence and invokes the guarded installer. The
installer takes the shared UI deployment lock, checks storage admission before
allocating, verifies the official runtime archive, preserves prior units and
source, and rolls back the renderer unit if health verification fails. It does
not alter Caddy, retention, the node API or accepted node runtime overlays.
Publish the complete UI release first, install and verify the renderer, then
apply the reviewed Caddy change through its existing scoped installer. All
three phases retain their own receipts and rollback evidence.

The renderer reads the live Publish `app.html` between matching clean UI
provenance reads. Its eight runtime module hashes and installed commit are
reported separately from the UI commit by `/publish-render-provenance.json`.
`check:release-sync` requires the UI provenance to match released main and
every renderer module hash to match that same clean source tree. Later releases
may retain the installed service only when all eight module hashes still
match; changing any module, including the shared SEO catalog, requires a new
guarded renderer installation. Static release-file byte verification continues
unchanged; dynamic discovery paths are separate from `sitemap.xml` and root HTML.

Every deployed product or upgrade must finish with GitHub `main`, the primary local checkout on `main`, the local app preview, and the production UI representing the same released source commit. This is a release completion gate, authorized by the user on 2026-10-08.

Before integration, fetch `origin` and review changes since the candidate base. Preserve local edits and blocking untracked files in recoverable custody; never silently reset or delete them. Integrate and validate the product against current `main`, commit the exact approved scope with the required hygiene trailers, and push that release to `main`. Build production from that exact clean commit. Fast-forward the primary checkout to the same commit, rebuild its local app, restart the preview, and verify the affected local and public products. Record the remote `main` SHA, primary HEAD/branch, local build provenance and deployed manifest/source SHA together. Recheck remote advancement before completion.

Existing accepted node runtime overlays use guarded source-commit and byte-hash provenance, including reviewed native-storage adaptations. Their old runtime Git HEAD is not a reason to reset the node checkout. Verify the scoped installed candidate hashes and preserved infrastructure instead. Release worktrees are implementation custody; they do not replace syncing the user’s primary checkout. Publish the release announcement only after these checks pass.

The final release synchronization check is `npm run check:release-sync`. It verifies actual GitHub `main`, clean primary local `main`, production manifest commit/tree, and clean source provenance from the local preview plus public Pages and Computer. An unavailable or failed check leaves the release incomplete; fix the mismatch before announcing.

### UI retained-storage budgets and custody retirement (2026-10-13)

The UI allocation helper preserves the existing 10 GiB root reserve, 64 MiB
concurrent-growth reserve, inode headroom and 5 GiB deployment scratch ceiling.
Production deployment allocations also require the complete UI backup tree to
remain within 18 GiB and its transport-evidence subtree within 9 GiB, charging
the full next allocation to each containing budget. Measurements fail closed.
The existing storage-health timer checks these budgets too. A budget refusal
requires qualified retirement; it never deletes unique evidence to admit a
release. These are hard admission ceilings, not targets to fill.

On 2026-10-15 the user approved increasing only the complete UI backup ceiling
from the original 14 GiB to 16 GiB to finish the SEO release while preserving
all retained evidence. The 9 GiB transport ceiling, 5 GiB scratch ceiling,
10 GiB root reserve, 64 MiB concurrent-growth reserve and inode headroom remain
unchanged. The scoped helper promotion retains the prior and candidate bytes,
approval and admission receipts; subsequent release plans bind the new helper
hash and source commit. This amendment does not authorize evidence deletion or
change the custody requirements below.

Later on 2026-10-15, the separately approved server-rendered Publish article
release required another complete UI release and the isolated renderer. The user
approved increasing only this retained-backup ceiling from 16 GiB to 18 GiB.
The measured candidate's conservative retained projection was 17.05 GiB. The
same root/growth reserves, transport/scratch ceilings, inode checks, custody
requirements and preservation of all evidence remain mandatory. Promote the
exact reviewed helper with retained predecessor/candidate/approval receipts and
bind subsequent release plans to that helper's hash and committed source.

Surface custody fingerprints use the same POSIX path-component ordering as
`deploy/publish/remote_transport.py`; lexical ordering of whole path strings
changes hashes when a directory shares a prefix with a sibling file. The
2026-10-22 correction preserves original incoming receipt bytes and requires
exact metadata/content agreement. Newly qualified bundles still require verified
off-host custody and independent restoration before guarded retirement. Storage
ceilings, protected releases, holds and sealed historical receipts stay unchanged.

The desired recovery set is the live release and one verified immediate-prior
rollback, with unique historical evidence in verified independent custody.
`deploy/ui-retention/custody.py` preserves qualified exact directories off host,
independently restores their bytes, numeric ownership, modes, timestamps,
attributes and internal links, then rechecks custody before retirement. Original
symlink atimes remain archived; readlink may advance a restored link's access
time. Existing release-root verification remains strict by default; generic
source custody explicitly opts into missing release manifests and internal
relative symlinks. Escaping links and special files refuse.

Retirement preserves the current and prior source dependencies, independently
held paths, existing hold markers and masked broad-pruning timers. It refuses
live process, configuration, mount and loaded-unit references, takes the shared
deploy lock, verifies the entire selected inventory, and uses descriptor-relative
removal with durable intent/action/completion receipts. A partial operation
requires reconciliation, never a blind retry. No age alone authorizes deletion.
Future deployments cannot accumulate unlimited retained copies. The approved
2026-10-16 lifecycle below runs qualified retirement after public verification
and refuses the next release while that cycle is incomplete.

A fixed 32 MiB/128-inode cleanup-receipt envelope can pass retention-budget
exhaustion so qualified retirement is not deadlocked. It is restricted to the
cleanup-evidence directory and still enforces the full free-space/inode reserve;
it cannot admit deployment content or arbitrary additional allocation.

### Automatic UI release retention repair (2026-10-16)

The user approved the exact [retention proposal](audits/2026-10-16-ui-retention-repair-proposal.json)
and [implementation/deployment authority](audits/2026-10-16-ui-retention-repair-approval.json).
This repair keeps the 18 GiB backup, 9 GiB transport, 5 GiB scratch, 10 GiB root
reserve, 64 MiB growth reserve and inode limits unchanged. Existing storage
monitor overlays, holds, historical packages and masked broad-pruning timers
remain intact. Source code and passing fixtures alone do not establish that
the production installation and initial cycle have completed.

`deploy/ui-retention/install_lifecycle.py` installs an immutable package bound
to a clean source commit and exact file hashes, plus
`/etc/proofofwork-retention/ui-lifecycle.json`. It fences existing installed
helpers and guards. `lifecycle_remote.py` owns a compare-and-swap state at
`/var/lib/proofofwork-ui-retention/state.json`; each phase retains its prior state,
intent, exact current/prior pair, admission index and completion receipt.
The version-2 migration preserves the old index and historical obligations,
records the present verified pair, and explicitly admits only the reviewed
ordinary roots and complete archive groups. Missing historical objects are
reported, never retroactively treated as authorized deletions.

The release preflight requires completed retention for the current pair.
`deploy/publish/sequence_capacity.py` budgets the entire sequence before upload:
received and preserved inputs, candidate and provenance-verification copies,
archive/sidecars, receipts, and movement of the old live root into the backup
pool. It measures existing allocations by inode, gives no credit for promised
cleanup or future hardlinks, and repeats admission under the deployment lock
before the first payload byte. Existing phase-specific checks remain mandatory.
New managed archives and their sidecars are created in an exclusive, release-bound
temporary directory inside the releases archive pool. Their allocation is charged
to that pool from creation through final no-replace publication, rather than also
charging a temporary copy to retained transport evidence. The same-filesystem,
namespace, hash, root-reserve and backup-budget checks remain mandatory. Historical
transport/source evidence stays in place, and no storage ceiling is raised.
Default `release-evidence-v1` scratch admission uses the maximum of the receive phase and the later candidate
plus verification phase, with the same receipt reserve. The incoming payload
is moved into retained transport evidence before staging allocates a candidate;
adding those nonconcurrent scratch phases caused a
[26,624,000-byte pre-upload refusal](audits/2026-10-18-ui-retention-scratch-admission-refusal.json).
The correction retains the full conservative verification-copy charge and all
root, backup, transport and inode charges. No budget, reserve, historical hold
or future cleanup/hardlink credit changes.

A fresh plan may explicitly select `--input-storage deploy-scratch-v1` to keep
only its new source and surface inputs at the native release-bound paths beneath
`/var/tmp/proofofwork-deploy`. This mode charges incoming inputs, source,
candidate and verification copies simultaneously against the unchanged 5 GiB
scratch ceiling and physical-root reserves; the managed archive remains charged
to the backup pool. Exact paths, exclusive creation, complete source attestation
and every publication check remain mandatory. Occupied namespaces, unknown modes
and every resume mode are refused before receive. Historical inputs are neither
moved nor deleted, and no artifact-reuse shortcut is introduced. New inputs stay
preserved and continue to count against scratch until separately authorized
cleanup qualifies them; admission takes no future cleanup or hardlink credit.
The default `release-evidence-v1` path remains unchanged.

After exact HTTPS verification, `deploy/publish/collect_verify.py` automatically
runs `deploy/ui-retention/lifecycle.py`. The operator host preserves each
qualified obsolete ordinary root/archive group in
`/home/sixer/ProofOfWork.Me.release-custody-ui-retention`, independently restores
it, and rechecks every byte, inode identity, owner, mode, timestamp, xattr and
internal hardlink binding. The ordinary policy consumes an exact custody proof
before removing those on-host copies and advancing the append-only index.
A fresh qualification then preserves and retires eligible obsolete source and
surface-upload copies through the existing descriptor-relative custody writer.
Archive groups select exactly the archive and its two sidecars, preserving the
containing evidence directory and unrelated children.

Custody exports use one bounded batch under a continuously held deployment
lock. A complete admission/dependency proof at entry is followed by complete
entry-set, inode, timestamp, owner, mode, link and xattr guards between objects;
each selected object still receives full byte and artifact verification. The
stream binds each archive to its exact path, order, size and hash, and a final
protected-release verification seals the batch. Independent restores and custody
receipts are accepted only after the complete stream and successful exporter
exit. A partial batch remains evidence and requires explicit reconciliation.
Ordinary deletion likewise reuses protected byte proofs only within its single
held lock, rehashes each selected object and any affected shared inode, and
fully verifies the protected releases again at completion. Proof reuse never
crosses a lock release, process restart or separate invocation.

Approved repair plans explicitly use the
`pow-ui-held-census-rotating-logs-v1` guard model. It pins the existing rsyslog
and ufw logrotate configuration bytes and excludes only inode numbers for the
196 held `auth.log`, `kern.log`, `syslog` and `ufw.log` paths: active, `.1`, and
`.2.gz` through `.48.gz`. Presence, device, full mode/type, owner and group
remain exact; absent or nonregular logs refuse. Descriptive inode observations
remain in plans and progress receipts outside guard equality. This permits
the configured hourly rotation without changing log retention, holds, masks,
other held identities or any release/source/archive snapshot. Historical plans
retain strict inode guards. Upgrade-only reconciliation may authenticate this
same bounded inode drift for an abandoned prepared cycle while fully verifying
its artifact/source/reference bytes; it neither rewrites nor executes the old
plan. The fresh cycle receives a new approved plan under the explicit model.

The proposed `pow-ui-held-census-rotating-logs-v2` verifier additionally checks
the four held Ubuntu boot logs. It verifies the service definition, savelog
binary and arguments, successful invocation and each log's change time against
the service run. File type, device, mode, owner, group and single-link identity
remain strict. A replacement after the service run refuses verification.
When checking retained artifacts on ext4, the verifier waits for a newly
observed change-time interval to close before hashing a file, then verifies
the directory entries again. This detects same-size writes even when the old
modification time is restored. Historical receipts keep their original format.
For the November 3 transition, the installer's `plan-upgrade-complete
--reconcile-boot-logs` path binds the exact prior state, completion receipts,
boot ID and the two changed inodes. Original evidence remains in place.
For this boot alone, systemd subsequently cleared the pre-command exit details.
The verifier recognizes the exact cleared tuple by checking the original SSH
observation of successful savelog execution, all four inode and timestamp
records, the unchanged D-Bus interval and the two original PID 1 journal
records for the same invocation. A partial journal, new invocation or changed
file stops verification. On November 10 the user approved a bounded evidence
migration after the original records expired under the unchanged seven-day
journal retention policy. Only an entirely empty journal for this exact boot
and invocation may use the pinned November 9 completion intent and sealed
receipt instead. Their original bytes, hashes, successful completion, context,
configuration and state bindings are verified; they attest the earlier successful
verification and do not reconstruct the missing journal. All original live
capture, service, interval and four-file checks still run. Missing, unsafe or
changed attestation files refuse verification. Existing journal hashes and
historical evidence remain preserved.
The installer path `plan-upgrade-complete --reconcile-expired-boot-journal`
admits only the reviewed completed state and configuration, permits changes
only to the storage verifier, its exact policy hash allowlist and installer, and records the attestation in the
completion-preserving upgrade. It does not change journald, boot services,
retention limits, holds, or application state. Using the public status path after a switch still requires a sealed verification
receipt. Preparation and testing of this verifier do not install it.

The December 2 release preparation found seven inode-only changes after the
configured monthly rotation of `btmp` and `dpkg.log`. The installed revision
347 and its sealed completion remained intact; its v2 guard correctly refused
the changed observations. The versioned
`pow-ui-held-census-rotating-logs-v3` model adds only `btmp`/`btmp.1` and
`dpkg.log`/`dpkg.log.1`/`dpkg.log.2.gz` through `.12.gz`. Existing held paths
retain exact presence, device, file type, mode, owner and group. Optional
configured slots are checked when present. Symlinks, multiple links,
unconfigured family names or changed rotation controls refuse verification.
The complete included logrotate configuration and effective service/timer
configuration are pinned. Historical v1 and v2 readers remain available.

The completion-preserving monthly upgrade admits only the sealed revision-347
configuration, state, package and completion records. Its initial bridge
independently checks the exact seven observed inode changes, logrotate state
and the original three PID1 rotation events. Canonical event encoding removes
JSON object-key ordering from comparison while retaining the original raw
journal digest as provenance. It does not omit event fields or accept missing
or additional records. The new package changes only the five reviewed storage,
policy, controller, installer and retirement-lineage modules; the policy reader
adds the exact new storage-code digest. The original 343/345/347 recovery chain
and all earlier evidence remain authenticated. A future configured monthly
rotation uses v3 semantics without requiring another inode-specific upgrade.

The December 2 monthly maintenance completed at revision 349 with its native
completion and normal-status seal. A later installed-proof attempt refused
because systemd had cleared the December 1 dmesg pre-command fields; the
existing historical fallback recognizes only the exact November 3 execution.
The failed proof remains failed. Successful maintenance does not substitute for
the still-required installed proof or AMO production qualification.

The proposed `--reconcile-boot-execution-completion` successor admits one typed
`pow-ui-boot-execution-completion-attestation-v1` for the exact December 1
execution. Its basis is indirect source-bound native completion, and
`rawExecStartPreRecovered` remains false. It reopens the exact cdae package,
intent, completed receipt, status seal and captured native terminal, verifies
all thirty historical source members, and proves that all four held boot-log
paths were checked by that source. Retained PID1 observations place the genuine
completion after the same boot and execution interval. Current unit authority,
boot ID, invocation, D-Bus times, rotation controls and all four log metadata
identities are checked before and after those evidence reads. No missing raw
pre-command field is reconstructed, and dmesg, logs and their configuration are
not changed. The original live, November 3, expired-journal and v1/v2/v3 paths
retain their semantics.

The exact five-module bridge preserves completed revision 349 through native
active revision 350 to a verified successor. Its candidate verifier reopens the
historical config and reconstructs the historical state from the pinned intent;
it does not demand that live config/state stay at 349 after activation. Both
ancestry walkers authenticate the new edge and retain the single original
monthly migration. The separate source-review v4/owner v8 selection first binds
a real committed repaired thirty-file package, then its final AMO descendant;
future commit identities are never invented or made self-referential. Existing
cdae forms and the two exact historical fixture corrections remain replayable.

The small read-only December 3 document check passed the real retained inputs
and closed its native invocation with unchanged config/state. It is not a full
successor runtime-status, installation or retirement result. Those operations
still require the genuine native plan, fresh full verification and explicit
maintenance authority. The owner approved this exact amendment on December 3
(user message `01a23bfc-84a2-7871-a136-0a0a7e61285a`). Its 3,400,000-byte
verification-source ceiling covers the measured 3,277,963-byte source set plus
a finite 65,536-byte control reserve. Every actual input is counted before
transfer; unused reserve is not an unbounded helper allowance. All replay,
staging, free-space, CPU, memory and phase limits retain their separately
approved bounds. The immutable repair package is commit `38dba096`, tree
`a15f6ac3`, manifest `b42ac388`; the final AMO descendant independently pins its
complete source delta through source-review v4 and owner selection v8. Native
plans, installed proofs and retirement outcomes keep their actual producer and
package identities; neither these source pins nor the approval invent success.

This transition changes release-tooling verification only. It grants no
retirement, publication, AMO activation or database-write authority. The
existing live/rollback pair, capacity floors, source/archive preservation,
accounting, protocol rules and product surfaces remain governed by their
existing checks. Installation and any separately reviewed duplicate-stage
retirement require explicit operational approval and successful native
preflight; local tests alone do not establish installed completion.

Deduplicated ordinary roots may share inodes with the protected pair. Their
export requires a complete authenticated alias inventory across the verified
live, prior and admitted ordinary roots. Every alias and total link count must
be accounted for and unchanged. Custody retains that original graph and restores
each root's internal links; unknown aliases still refuse. This exception applies
only to ordinary root export, never to generic source/upload retirement.
Off-host custody admission separately budgets uncompressed archive and restored
copies on each actual filesystem, preserving free bytes and inodes before export.

Completion requires a verified live release and immediate rollback, no remaining
eligible copies, unchanged holds/masks, complete retirement journals and all
fixed budgets. Incomplete archive groups, independently held evidence,
unresolved history, and failed releases with possible recovery dependencies
remain explicit protected obligations. A process crash or uncertain deletion
does not silently advance state or allow a blind retry; publication health and
retention completion are separate results. The next upload remains blocked
until the exact incomplete operation is reconciled. Automatic cleanup is part
of a verified release on the custody-capable operator host; it is not an
unattended age-based pruning timer.

The initial cycle's sealed plan was retained when its read-only qualification
was stopped to remove excessive repeated verification; no custody export or
deletion had begun. The [interruption record](audits/2026-10-17-ui-retention-readonly-interruption.json)
binds that plan and observed state. Upgrading an installed lifecycle package
requires an exact config/state-bound plan, preserves the old immutable package
and prior config/state bytes, and authenticates that a superseded prepared
cycle never reached custody or retirement. A unique `complete --attempt` name
then identifies a fresh cycle; it does not authorize reusing partial custody
or overwriting a prior phase receipt.

The next cycle completed all 52 ordinary paths and sealed custody for three
eligible source directories, then refused the first source operation before
creating an intent. Its blanket journal estimate exceeded the existing receipt
ceiling. The [refusal record](audits/2026-10-18-ui-retention-receipt-refusal.json)
distinguishes observed process failure and absent intents from the independently
reproduced sizing error; the original subprocess stderr was not retained.
The corrected writer derives a conservative journal maximum from the exact
inventory, enforces field widths and action shapes, and reserves each paired
intent/completion before deletion. The 32 MiB receipt, 16 MiB journal and
256 KiB auxiliary limits remain unchanged. Future dispatches preserve bounded
stdout/stderr and a durable request/outcome receipt even on refusal or timeout.

`reconcile_custody.py` provides explicit plan/apply reconciliation for that
pre-intent refusal. It binds the old configuration, state, ordinary completion,
qualified source plan, sealed custody/restoration proofs, absent source intents,
refusal evidence and reviewed launcher hashes. It resumes only source retirement
and completes the existing cycle through the authenticated installed runtime.
It neither repeats ordinary cleanup nor exports custody again. A separate
completed-cycle package upgrade preserves the verified completion, admission
index and original custody lifecycle binding under exact config/state comparison;
future cycles use the new immutable package. No prepared-cycle supersession or
completed-cycle upgrade erases earlier state, receipts or packages.

The initial completion-preserving upgrade exposed one additional historical
guard dependency: the custody snapshot includes `ui-lifecycle.json` itself.
Replacing that file through an approved package upgrade made normal completion
status refuse, although the cleanup and upgrade receipts were valid. The
[configuration guard refusal](audits/2026-10-18-ui-retention-config-guard-refusal.json)
binds the observed failure and confirms that only this configuration row changed;
all other hold rows and timers remained exact. Completion verification may follow
an authenticated chain of sealed completed-cycle upgrades for that one row.
Original custody plans retain their exact bytes, and qualification, export and
deletion continue to use strict guards. A corrective package upgrade must verify
normal completed status after switching configuration as well as before it.
A later [access-time-only refusal](audits/2026-10-20-ui-retention-access-time-refusal.json)
uses that same completed-config repair envelope with an explicit exact observation.
Only the recorded forward access-time change of `ui-lifecycle.json` is admitted
by the transient completion verifier. Its bytes, inode, ctime, mtime, ownership,
mode, links, allocation fields and xattrs, all other held rows, and timers must
remain exact. A second access-time change also refuses. The committed refusal
binds the config, state, completed cycle, custody plan and result; both pre-switch
verification and the sealed upgrade chain retain that proof. Normal status has
no request-frame opt-in, custody writer fences remain strict, and no retirement
or historical receipt is replayed or rewritten.

New completed-cycle upgrades require a separate immutable status-verification
receipt before ordinary lifecycle operations can proceed. The installer performs
the first verification while holding the deployment lock, seals that receipt,
then checks the normal public status path. Completed-cycle upgrade execution has
a bounded 60-minute transport timeout for these full proof checks; read-only
upgrade planning retains its 30-minute bound and storage limits are unchanged.

After the exact November 14 payload retirement, a completed-cycle package upgrade
must preserve `payloadRetirement` byte for byte. Its `policyCodeSha256` identifies
the historical retirement verifier and remains bound to the original terminal
receipt, journal and admission index; it is not the current installed package.
The successor config adds `payloadRetirementSourceConfig`, bound only to the
original retirement directory's `successor-config.json` and its authenticated
transition digest. Both old and new package verifiers load the retirement
context when checking completion, policy scope and preserved holds.

The successor runtime authenticates a bounded chain of at most 16 package states
through exact prior config/state bytes, upgrade intents, state templates,
completion receipts and status seals back to that original config. This chain
is independent of later ordinary release-cycle IDs. Pending retirement, a
stripped anchor, altered original authority or an unsealed ancestor refuses.
Only the installer's existing locked first-verification window may defer the
current seal; normal status requires it. Historical evidence is never rewritten.
Since the 2026-12-17 successor the bound of 16 applies only to a walk that
reaches the original config directly. Ahead of the 343 recovery a normal walk
may visit 64 package states; see
[the package chain limit](#package-chain-limit--failed-install-and-restore-2026-12-17).
Status reports `verifiedRetirementPolicyCodeSha256` for the historical authority,
`verifiedCurrentPackageSha256` for the installed package, and
`verifiedRetirementSourceConfig` for the original config anchor. Current consumers
must authenticate the successor context separately from frozen historical
qualification. This package migration does not authorize another deletion.

The AMO staging controller at revision 341 exhausted that bound after it
switched config and state. Its failed journal records the absent status seal.
The sealed 339 predecessor visits 16 configurations including origin revision
260. Revision 341 adds one configuration. The release-specific recovery at
revision 343 adds one more. Its full history visits 18 configurations and
checks the original owner grant, the retirement receipt and every transition.
The recorded 341 failure is part of that proof. Only this immediate successor
may use the additional depth. Its own normal status requires a new terminal
seal. The other completed-cycle verifier follows four transitions at 343
back to revision 335.

The proposed revision 345 is the one exact completed-cycle child of the
authenticated 343 recovery. It may visit 19 configurations only after
authenticating the exact 343 state and recovery seal, every earlier link,
the original 5058 grant's terminal reversal, and the retained partial 5058
stage. Keep the failed source invocation as separate evidence. The recovery proof as an ancestor
must be fully sealed. Only the child's own initial locked verification may
defer the child's seal; normal verification still requires it. The separate
8 GiB scratch intent must bind the completed child and preserve the previous
7.5 GiB capacity authority. See [the operator sequence](deploy/publish/ORCHESTRATOR.md#fresh-amo-stage-after-the-partial-5058-attempt).

The guarded recovery preserves the original 341 journal, both prior private
stages, and the live and rollback roots. A failed config/state exchange
restores the two 341 files and records the reversal. That restored controller
remains at its recorded unsealed state. The release operator must verify the
recovered controller, native capacity authority and both archive receipts
before attempting mainnet catch-up and the rollback-only rehearsal.

The Pay publication successor carries that authenticated retired-payload
obligation through preflight, the closed-input private plan, installed admission
and the final native exchange fence. Each boundary binds the original proof,
current retained pair, installed package and source-config anchor. The native
fence rechecks sealed ancestry, terminal evidence, sidecars and the physical
retained pair under the inherited deployment lock, then rereads the plan,
intent, config and state. Bare absence, caller-provided status fields or a
missing private forecast cannot authorize publication. Historical pre-fallback
and physical-hold publication paths retain their original rules.

The separately owner-approved Pay ordinary transition is restricted to current
`064b6991ae2a-20261114T020148Z` and previous
`e2669bc1fd32-20261112T163804Z`. Its proposal names only the e266 release
`.tgz`, `.tgz.sha256`, `.tgz.provenance`, and rollback root
`proofofwork-www-pre-064b6991ae2a-20261114T020148Z`. The owner approved the
narrow admission update and those exact four paths after review of VPS proposal
`pay-ordinary-four-retirement-proposal-v1.json`, SHA-256
`e275be467e84232f0da9f24e71114070e7583947c62a372e4dcd21be470e6c8a`.
The proposal verifies outgoing tree/archive bytes and the sealed retained pair;
it is not an executable plan or a new isolated restore. Its placeholder release
identity must be replaced by fresh qualification of the final source. Execution
requires verified replacement publication and its retained current/prior
pair; 064 then becomes the immediate rollback. The original retired 1042/c3969
proof and retained sidecars remain unchanged. Future predecessor pairs and
additional paths refuse; source, audit evidence and capacity limits remain
outside this deletion scope.

The initial backlog cycle completed on 2026-10-18. Its
[execution record](audits/2026-10-18-ui-retention-repair-execution.json) binds
retirement of four obsolete rollback trees and 16 complete archive groups
(52 ordinary paths), followed by three qualified obsolete source directories.
Every retired object had sealed off-host custody and independent restoration
proof. A pre-intent deployment-lock refusal was preserved and explicitly
reconciled after fresh proof that the sources and lifecycle state were unchanged.
The original capacity and configuration-guard refusals, old packages, phase
receipts and admission history remain intact. The corrective package passed
normal completed status after activation. Remaining protected or unqualified
historical copies retain their specific holds, provenance gaps and recovery
dependencies; none are silently admitted or discarded.
The final evidence collector also detected access-time changes in seven
temporary restored copies. Their original archives, inventories, restoration
receipts and changed temporary copies were preserved. Fresh independent copies
were restored from the same sealed archives and checked with the unchanged
strict byte, metadata and hardlink verifier; no metadata check was relaxed.
At the recorded endpoints, backup allocation fell from 17.6 GiB to 11.3 GiB
and root free space rose from 11.3 GiB to 17.7 GiB. These observations include
concurrent writes and new durable evidence; nested pool decreases are not summed
as exact physical bytes reclaimed. The 18 GiB backup, 9 GiB transport and 5 GiB
scratch ceilings and 10 GiB root reserve remain unchanged.

### Proof Computer temporary domain bridge — 2026-10-13

`proofcomputer.com` and `www.proofcomputer.com` are temporary redirect-only
hosts in `deploy/Caddyfile`, returning 302 to `https://www.proofofwork.me`.
They introduce no new application origin, ID suffix or protocol namespace.
Namecheap DNS must replace URL forwarding for `@` and `www` with an A record
`@ → 77.42.91.106` and CNAME `www → proofcomputer.com`. Caddy obtains and
renews certificates once both names resolve to the UI server. On 2026-10-13
at 21:58 UTC, both authoritative nameservers published the UI address and
both hosts passed off-host HTTPS certificate validation against the UI server,
returning 302 to the intended destination. Recursive DNS caches can retain the
previous forwarding address until expiry. Release this configuration with the complete
22-root UI build and the mandatory release synchronization check; preserve the
accepted node runtime overlays unchanged.

### Operational readiness query extraction (2026-10-13 availability follow-up)

Operational metadata extracts `workSufficientState` and `summaryPayloads` once
with `jsonb_to_record` before projecting readiness fields. This avoids repeatedly
unpacking the same multi-MiB summary JSON. Scalar and null roots are guarded
before extraction. The shared canonical Q16 eligibility predicate retains its
logical byte ceiling, root/state shape, exact Q16 metadata, canonical block,
complete transition and both commitment checks. Other callers retain the
original predicate. No persisted records, indexes, readiness thresholds, caches,
protocol calculations or historical replay rules change.

A repeatable-read, read-only production comparison is required to establish
returned metadata parity; lower isolated query time alone does not prove that
Permission/AMO timeouts or new-block convergence failures are resolved. Keep
those findings open until their corresponding production checks pass.
Regression check: `node --test scripts/check-readiness-summary-extraction.test.mjs`.

The follow-up availability rollout uses `deploy/api-availability/release.py`
with an exact three-file runtime allowlist: `server/proof-api.mjs`,
`server/db/proof-index-reader.mjs`, and `server/work-amo-v5-raw.mjs`.
Its capture, reviewed three-way merge, complete dependency/source hashes,
metadata checks, shared operations lock and verified rollback preserve accepted
runtime overlays, the durable DNS verifier, Core, Electrs, PostgreSQL and all
historical records. Only the API and dependent indexer worker are drained and
restarted; Search is held and restored by its pinned controller. The source base
is the durable DNS release `2dd7fb7ed1bd1a3c170eafe15ef7f2f051eec36b`.
Run both `deploy/api-availability/check-*.test.py` suites before rollout.

### Permission and AMO availability follow-up (2026-10-13)

Permission discovery can request Core block verbosity 3 to retain complete
undo-backed prevouts without individually hydrating unrelated protocol carriers.
Permission carriers still use the canonical transaction hydrator. Missing undo
prevouts or unavailable verbosity 3 use the original full hydration path. The
complete serialized block, header, merkle/witness commitments, raw carriers,
prevout amounts and fee commitments remain mandatory. Serialized parity avoids
address derivation only where that address was discarded; economic replay still
receives its normal address-bearing witnesses. Existing read budgets, resumable
prefix authentication and final Core checkpoint fences are unchanged.

The separate AMO change shares only overlapping identical complete relational
listing reads, keyed by network, asset and exact-listing scope. Each consumer
receives isolated data and independently performs fresh Core outpoint checks,
canonical witness validation and cursor/checkpoint reconciliation. A settled or
failed read is removed immediately; this is not an authority cache and does not
relax freshness or make incomplete history authoritative.

Local full-node fixture parity, CPU measurements and regression results are
recorded in the 2026-10-13 availability appendix of Audit 32. The user approved both reviewed fixes for the coordinated availability release.
Production recovery and recurrence results belong in its separate audit evidence.

### Permission restart recovery (2026-10-14; approved for rollout)

The initial availability release at `522376ed987f` improves raw verification and
coalesces overlapping AMO relational reads, but a cold Permission request can
still exhaust its 25-second budget while reconstructing the complete history.
A prepared follow-up adds `server/permission-verification-store.mjs`, a separate
service-authenticated journal under `permission-verification-v1` in the persisted
cache directory. It stores only fully verified confirmed Permission transaction
projections and the compact rows required by both existing witness chains.

The receipt identity binds the verifier version, network, activation parent and
fee-rate activation parent. A node-local HMAC key authenticates atomically
published, fsynced receipts in an owner-only directory; it is not wallet signing
material. Restoring a receipt never grants authority: live Core boundaries,
common-prefix reorg checks, complete index-prefix reauthentication (including
native storage commitments), exact checkpoint fencing, and the existing byte
and request budgets remain mandatory. Pending data is refreshed separately.
Malformed, tampered, unsafe, incompatible, or missing-key receipts fail closed.
Do not remove or copy the journal/key independently during cache cleanup; any
future retention change requires explicit review of restart and recovery impact.

Permission shares the existing serial DNS warm-up rotation rather than starting
another background verification loop. Productive catch-up, or a successful lane
with another known backlog, waits five seconds before the next lane. A failed
turn without verified progress retains the sixty-second backoff. First-ever
catch-up remains bounded and can take time; incomplete responses remain 503s.
This section describes tested local code, not production completion or authority.

The user approved this recovery follow-up. The scoped controller is
`deploy/permission-recovery/release.py`, pinned to source base
`522376ed987f4bc793bf76258aa7fa7a87b1d3dd`. Its exact runtime scope is
`server/proof-api.mjs`, `server/permission-discovery.mjs`, and the new
`server/permission-verification-store.mjs`. It preserves all accepted runtime
overlays and uses the shared deployment lock, dependency hashes, Search hold,
API/worker drain, and verified rollback. Run both controller test suites before
rollout; production and restart results must be recorded separately.

### Bounded UI deduplication admission (2026-10-14)

Per-file deduplication previously repeated both full retention scans. A production
read-only measurement took 0.60–0.62 seconds per call; repeated calls exhausted the
900-second staging deadline. Deduplication now reserves the full entry count times
the conservative metadata-entry bound before each surface, and consumes one unit
before each link. Full retention checks run before and after the surface. Every
link still checks fresh filesystem byte/inode reserves, and direct file calls keep
full retention checks. All copy admissions, retention ceilings, deadlines, exact
byte/metadata checks and rollback/evidence preservation remain unchanged.

`deploy/publish/install-stager.py` installs only the committed stager under the
shared deployment lock, requires the exact pre-repair installed hash, preserves
old/new bytes in a creation-only receipt, and retains normal capacity admission.
Run `scripts/check-ui-stage-dedup.py`, `scripts/check-ui-capacity.py`, and the
publication/compatibility regression suites before installation. The user approved
this additional staging repair; production completion requires final release sync.

### Fixed AMO declaration hydration admission (2026-10-13)

The final availability integration gate observed V5/V6 declaration hydration
queue timeouts while ordinary transaction reads saturated the accepted hydration
queue. A later fresh API response and independent Core transaction/block-position
check matched the exact historical V5 declaration. This is an availability
failure, not permission to alter historical declaration evidence or assertions.

V5/V6 now use a private helper restricted to their two configured declaration
transaction IDs on livenet. It shares only overlapping identical hydration,
requires fresh canonical prevouts, disables completed transaction caching for
these reads, clones evidence for each consumer, and removes both successful and
rejected promises immediately on settlement. Each metadata caller still checks
its own canonical block hash, transaction position, tip and evidence validator.
The private authority symbol cannot be replaced by a generic producer label.

The existing hydration admission remains bounded by four active reads, 64 queued
reads and a five-second queue deadline. Waiting classes rotate fairly with FIFO
order inside each class. Two declaration queue entries and eight pending-verifier
entries are reserved within the existing total; reduced custom caps reduce these
reservations rather than enlarging the queue. Active reads are never preempted.
If capacity cannot be released within the deadline, verification still fails
closed. No protocol math, database, ledger, witness or historical record changes.

The accepted hydration admission/draining implementation is carried forward into
versioned source before this narrow extension. `deploy/declaration-admission/`
permits only `server/proof-api.mjs`, binds the exact source/base/runtime hashes,
preserves all other accepted overlays, and retains exact rollback bytes and file
metadata. Its deployment stops/starts only the API and dependent worker through
the existing guarded gateway/Search workflow. Run
`node --test scripts/check-declaration-rpc-hydration.test.mjs` and both isolated
Python controller suites; production completion still requires the Computer
integration gate and full release synchronization.

### UI compatibility dependency bound (2026-10-13)

The live 22-surface continuity release has 1,540 reachable served asset paths
(70 per surface), exceeding the former 1,536 compatibility ceiling. The approved
ceiling is 1,600; paths remain counted separately per served surface. At that
October 13 measurement, the independent limits were 5,120 reference edges,
1,310,720 reference candidates,
512 MiB total compatibility bytes and 64 MiB per asset. The measured graph had
5,060 edges, 1,282,306 candidates and 89,413,841 bytes. Capacity, inode, reserve
and historical-asset preservation checks remain mandatory. A failed admission
must preserve its evidence and stop before publication.

The publisher's independent embedded compatibility verifier enforces the same
1,600-path ceiling. Both consumers must pass the real 1,600/1,601 boundary
fixtures and `node scripts/check-ui-ops-contract.mjs`; testing only the stager
does not establish publisher compatibility. Installers pin each exact prior
helper hash and preserve its bytes before replacement.

The surface-root `index.html`, `app.html`, `noindex-app.html`, and `404.html`
are generated navigation documents replaced with each release. Both the stager
and the publisher exclude exactly those four resolved root paths when route
literals point to them. They still traverse the prior entrypoint's asset graph,
preserve unhashed files such as the Pages runner, runner scripts and nested
`assets/index.html`, and reject differing bytes at every real dependency path.
This permits navigation-document replacement while retaining the independent
asset, graph and capacity checks.


### UI compatibility graph bounds (2026-10-15)

The sealed 22-root `7afc0f9584a7` release has 1,584 reachable served paths,
5,346 distinct served-root/referrer/target edges, 1,311,044 raw reference
candidates and 89,619,673 reachable bytes. Its managed archive SHA-256 is
`4ff932e4bef0a4147bd30b020c4772bbe76e5cc9c275d4732f60c5a6fff57a15`.
The verified `759480391baa` article bundle has the same 1,584 paths and 5,346
edges, with 1,313,796 candidates and 89,709,147 reachable bytes. Its surfaces
archive SHA-256 is
`83b12311da6482341202415bd22d1c0b271262eb15ab4d5cf4b8a1e870d31f2b`.
Both measurements use all 22 served roots; identical bytes across roots still
count separately, and each reachable referrer is parsed once.

The prior 5,120-edge limit refused staging before any candidate creation or
publication. The prior 1,310,720-candidate limit also falls below both measured
graphs. That calibration set both parsers to 5,632 distinct edges and
1,376,256 raw candidates: 286 edges and 62,460 candidates above the larger
measured set. Repeated literals and overlapping CSS patterns still consume a
candidate each; distinct targets are deduplicated only within one referrer.
No path resolution, collision, hashing, copying or graph-closure rule changes.
The 1,600-path, 2 MiB index, 64 MiB per-file and 512 MiB total compatibility-byte
limits remain unchanged, as do the 18 GiB retained-evidence, 9 GiB transport,
5 GiB scratch, 10 GiB free-space and 64 MiB growth reserves and inode checks.

Tests exercise both shipped parsers at the new exact boundaries and one over,
while retaining the historical 5,120/5,121, 4,096/4,097,
1,310,720/1,310,721 and 1,048,576/1,048,577 refusal fixtures. Preserve the failed
`759480391baa-20261015T183854Z` input and all receipts. Its five-record failure
is not any of the existing scratch/capacity resume shapes: do not fabricate
those receipts or reuse that failed attempt namespace. A separately approved
helper promotion must pin both prior helper hashes, preserve both old files,
preallocate recovery, hold the shared deployment lock and verify exact live,
retained, configuration and service state. Use a fresh source/build release
with its additional preserved input included in all capacity projections and
native admissions; source synchronization remains mandatory.


### UI raw-reference calibration (2026-10-26)

The live A3 22-root closure has 1,377,024 raw reference candidates, 1,584
reachable served paths, 5,390 distinct edges and 92,023,833 reachable bytes.
The `874bdc4a226b-20261026T103318Z` attempt reached candidate 1,376,257 in
`work/assets/LandingRoot-CityLHkn.js` and refused during the read-only stage
model, before candidate creation or publication. The verified incoming archive
SHA-256 is `1bd4e8c860182a29bcfcc249c28535891d642c66da21b5ea668bf5d89378f238`.
Its 2,090 files and all 22 indexes were compared against live files: only the
22 source-provenance JSON files differ. All script, stylesheet and asset bytes
match; that incoming dependency graph cannot exceed the measured live graph.

That calibration set both parsers to a finite 1,441,792-candidate ceiling, leaving 64,768
candidates above the measured closure. Every raw occurrence still counts;
parser, path-resolution and graph-closure behavior are unchanged. The 5,632-edge,
1,600-path, 2 MiB index, 64 MiB per-file and 512 MiB total-byte limits,
provenance and ownership checks remain unchanged. Tests
exercise both actual parsers at 1,377,024, exactly 1,441,792 and one over, while
retaining the historical 1,376,256/1,376,257 boundary and earlier fixtures.

The October 26 native allocation guard and whole-release sequence model used a
9 GiB + 64 MiB (9,730,785,280-byte) transport ceiling. The locked census measured
8,008,511,488 retained transport bytes; the prior plan's 1,667,156,555 prospective
bytes exceeded 9 GiB by 11,991,627 bytes. The finite increment leaves 55,117,237
bytes against that estimate without deleting the failed input. Fresh admission
must still measure the new release. Backup remains 18 GiB, scratch 5 GiB, root
reserve 10 GiB, growth reserve 64 MiB and inode reserve 128. No environment
override, deletion credit or future hardlink credit is introduced. The immutable
historical 9 GiB approval and its hash remain unchanged; they describe that
accepted release, rather than the current admission limit.

Preserve the failed attempt's input and all six records. This failure is not an
existing capacity-resume shape. A fresh normal release must independently pass
capacity admission with those retained bytes charged and no cleanup credit;
helper installation must bind the exact accepted predecessor hashes. The
separate UI calibration source does not change the committed `874bdc4a226b`
runtime/replay source or its activation provenance.

### UI compatibility family calibration (2026-11-15)

Pay's real `d086f4239355-20261115T011500Z` preflight refused before transfer or
publication because the current `064b6991ae2a` V5 graph exceeded its distinct-edge
ceiling. The first wrapper retained only the outer subprocess failure. A fresh
diagnostic preflight used the unchanged committed CLI, authenticated the existing
inventory and retained the native error: `Prior UI compatibility reference-edge
bound exceeded`. Its private UI-host output is
`/var/tmp/proofofwork-deploy/pay-d086-preflight-v2-native-stdout.log`, SHA-256
`fa7ceaed087609cf1fbb9a60eb4bba1b222cacb773afd7e20889b6a20ab711a4`.
Both failed attempts and their inputs remain evidence; neither establishes
publication admission.

Separate read-only censuses measured all reachable assets with finite inspection
ceilings, exact native patterns and resolvers, and unchanged file/path checks.
The V5 graph has 1,628 served paths, 6,314 distinct edges, 1,442,958 raw matches
and 94,565,955 dependency bytes. Its UI-host receipt is
`/var/tmp/proofofwork-deploy/pay-prior-graph-census-v2.json`, SHA-256
`a016215482e70b4d1d8ac83a0dca1869065ffe29904ac043ca57f3b561e03fc0`.
The built Pay V6 graph has 1,794 paths, 7,245 edges, 1,558,551 raw matches and
100,897,640 dependency bytes. Its node-host receipt is
`/data/proofofwork-pay-development-20261114/results/pay-v6-asset-census-d086f42-v2.json`,
SHA-256 `7ddcdf69ee0b4db9c0962eaa0ae2b6c37fcd5d281eb66c45762eb75493c12fc0`.
Original native-limit refusals are retained separately. Diagnostic completion
does not mean that the original native limits admitted either graph.

The paired stager and publisher now retain the V5 1,664-path ceiling and use
6,400 edges and 1,507,328 raw matches, leaving 36 paths, 86 edges and 64,370
raw matches above the measured V5 graph. Exact V6 uses 1,856 paths, 7,424 edges
and 1,638,400 raw matches, leaving 62 paths, 179 edges and 79,849 raw matches.
Earlier families retain 1,600 paths, 5,632 edges and 1,441,792 raw matches.
Every raw occurrence still counts; only duplicate targets within one referrer
share an edge. The 2 MiB index, 64 MiB asset, 512 MiB total-byte, filesystem,
collision, capacity and timeout guards are unchanged.

Every functional UI release must measure both the current prior graph and the
actual built candidate against their own family limits before helper promotion.
The candidate must also qualify as a future prior release; inheriting the old
family's limits is insufficient. Promote both exact helper hashes through the
guarded installer, retain original failure evidence, rebuild all managed roots
from the successor source and run fresh native preflight and publication.
Retain subprocess diagnostics on the VPS when a wrapper captures their output;
an opaque wrapper exception is not a reason to weaken or skip admission.

### Pending ID registration recovery

DNS registration uses the shared fresh ID sale-ticket reservation check before
constructing a transaction. An unavailable ID registry therefore correctly
blocks preparation even when the requested `.pow` name is available. Do not
bypass that protection to hide a registry indexing error.

The pending ID verifier parses the action after the exact `pwid1:` prefix.
Valid raw evidence missing from a cached registry bundle remains unresolved,
rather than receiving a false malformed-record decision. Pending recovery
counts current pending projections separately from retained dropped history.
A restored exact pending observation preserves its recorded event time and
transaction first-seen time; current Core admission remains separate.

An omitted pending registration can be classified as a duplicate only from a
fresh, complete canonical checkpoint and exact Core evidence. The target must
have a single OP_RETURN carrier containing one paid registration already won
by a confirmed canonical registration. The verifier binds the raw target and winner transactions to
their txids, checks the winner's canonical block, and requires the same complete
checkpoint plus target mempool membership after the reads. Missing evidence,
pending competitors, mixed actions, new names, index lag or a changing checkpoint
remain unresolved. The returned invalid decision includes the exact carrier,
checkpoint and winning registration evidence; the ordinary worker handles that decision.
Retained dropped history and first-seen times are not manually rewritten.

New-name availability still requires a fresh successful worker proof in addition
to complete exact-tip confirmed coverage. Its refusal distinguishes incomplete
coverage, a mismatched canonical checkpoint, and unavailable worker proof.
Existing confirmed-record reads keep their separate purpose and canonical gate.

`deploy/id-pending-recovery/release.py` captures and merges exactly
`server/proof-api.mjs` and `scripts/backfill-proof-indexer.mjs` over the accepted
runtime. Its base is `a0682707aff87213113f4a432795467c99107656`. The guarded
controller preserves source/dependency hashes, native storage adaptations,
Search state, rollback bytes and node Git identity. The release still requires
the complete 22-surface UI publication and mandatory source synchronization.

The optional `POW_INDEX_MEMPOOL_REVERIFY_ID_TXIDS` recovery allowlist is an
operator-scoped one-shot revalidation through the normal Core-fenced pending
verifier. It is not a persistent service setting or permission to clear invalid
markers by hand. Eligibility requires current mempool presence, a pending
transaction, retained exact dropped valid ID evidence and no active pending
event or WORK attempt. Only a newly accepted matching ID event can restore the
projection. Preserve before-state evidence and verify exact timestamps, fees,
owner/resolver, carrier position and registry readiness afterward.


### Compatible node dependency maintenance

`deploy/dependency-maintenance/release.py` provides a fixed-scope promotion for
NanoID 3.3.20, PostCSS 8.5.30, source-map-js 1.2.2 and Valibot 1.5.0. The local
candidate comes from registry archives whose SHA-512 integrity matches the
committed source lock. A read-only capture binds the four installed package
trees, both existing lockfiles, all other installed dependencies, source and
historical refund inputs, runtime Node/Git identity, unit bytes and service
state. The reviewed plan replaces only those four package directories and their
entries in the root and hidden lockfiles. It preserves the live root manifest,
font package, accepted source overlays, configuration, authority and history.
Captured package permissions must match the qualified same-owner 0750 directory
and 0640/0750 file layout; an unfamiliar installation refuses promotion.

Run `python3 -B deploy/dependency-maintenance/check-controller.test.py` and
`python3 -B deploy/dependency-maintenance/check-release.test.py` before preparing
an executable plan. Capture with `release.py capture /absolute/capture.json`,
then use `release.py plan /absolute/clean-source /absolute/capture.json
/absolute/registry-archives /absolute/plan.json --commit <exact-commit>`.
The plan requires a clean committed source tree containing the reviewed helper;
`--draft` produces a nonexecutable review artifact. Apply only the reviewed plan
with `release.py apply /absolute/plan.json <exact-sha256>
/absolute/local-receipt.json`. Final capture, plan and dispatch must fit the
180-second freshness window, including unchanged protected service PIDs.

The controller holds the shared operations and Search locks, preserves the
existing Search timer activation, drains gateway/worker/API, and retains exact
old packages and lock bytes in release-bound custody. Every swap has a durable
intent; recovery inspects actual package topology, continues through receipt
write failures and uses independent lock-file temporaries. Source/dependency,
authority and quiet-Search fences surround installation and recovery. Runtime
checks bind bitcoinjs-lib's own Valibot resolution, the NanoID executable link,
and CommonJS/ESM unsigned transaction and schema probes. Restored availability
is recorded separately from readiness: verify fresh ordinary worker cycles and
strict public readiness before completing the release. A verified installation
with a later Search-restoration failure stays installed with its exact recovery
evidence; an uncertain transport or recovery result requires reconciliation,
never a blind retry. This scoped maintenance does not reset runtime Git or
replace accepted overlays to match the UI source checkout.

### Screencast availability and draft recovery

Confirmed native generic credit mints retain their original immutable event
payloads. The reader verifies every native mint payment and derives missing
display payment aliases from the accepted raw transition's exact `tokenMintFlowSats`
contribution and attributed registry outputs. The carrier, token definition,
amount, recipient, canonical position and transaction evidence must agree;
change and unattributed overpayments do not enter that amount. Canonical
activity and token mint views share this projection. Missing or contradictory
evidence fails closed; summary reconciliation remains exact. The ORDI mint
`80324e829c5213135a53da8934261a88c981a92d642943e1a4e31c2414866916`
at block 972028 is the regression witness: its accepted 555-proof payment must
not become zero merely because its stored display alias is absent.

Stable confirmed Boost and Publish reads may retain an address-only feed when
complete current registry evidence proves that its checkpoint is newer than
the retained feed. Both hashes are checked against Core before and after
projection. This path withholds current ID claims and discloses the retained
checkpoint; it does not rewrite user text or grant fresh identity or spending
authority. Fresh, pending, active-listing and name-profile requests retain their
strict path. Malformed, incomplete or reorganized evidence cannot enable the
fallback.

`deploy/screencast-recovery/release.py` captures, plans and installs only
`server/proof-api.mjs`, `server/boost-projection.mjs` and
`server/db/proof-index-reader.mjs`, using source base
`f82b79ab241c83643bc82ec2098895af9e94760b`. Its three-way merge preserves accepted
runtime overlays, exact source metadata, dependency closure and rollback bytes.
The scoped controller retains the shared operations lock, Search hold/restore,
authority-service and gateway fences. Interrupted installation retains Search
unless a manifest-bound terminal receipt verifies installation or rollback;
missing or incomplete recovery evidence remains held for supervised recovery.
It changes no database rows, protocol history, configuration or runtime Git HEAD.
Run both accompanying controller test suites before planning. Final verification
must prove renewed summary
publication, fresh wallet evidence, affected standalone/Computer surfaces and
the mandatory release synchronization gate; installing the overlay alone does
not establish recovery.

### API response-latency candidate (2026-10-23; not deployed)

Complete listing-history cursor evidence previously serialized and hashed the
whole book synchronously on the shared API event loop. Read-only reproduction
with 1,170 WORK listings measured a 1.46-second event-loop stall and a
1.32-second health response. This establishes a latency source; it does not
prove that this was the sole cause of the earlier import's two-second timeout.

The prepared API delta streams the same canonical UTF-8 evidence into SHA-256
and yields to I/O after a four-millisecond processing budget. Full-book coverage,
Core reconciliation, cursor/hash semantics, display evidence and all health
predicates, deadlines and cache behavior remain unchanged. The final isolated
candidate completed two overlapping reads with a 137-millisecond maximum
observed event-loop lag; all 21 real health-handler probes returned 200 within
239 milliseconds. These are isolated read-only measurements, not production
release readiness. Total completion of the two reads was 9.59 seconds versus
8.51 seconds for the baseline: the change prioritizes responsiveness of other
requests while full evidence is processed. Eight hashes over actual complete
listing evidence matched the previous implementation exactly.

`deploy/api-response-latency/` prepares a single-file overlay of
`server/proof-api.mjs` against released source
`946946aa624e2a58da167cc384d1cc0424e5d29e`. It retains the existing controller's
source/dependency/metadata fences, shared operations lock, Search hold/restore,
gateway drain, API/dependent-worker restart, authority preservation and exact
rollback custody. It performs no database creation/import, replay, configuration
change or runtime Git reset. The complete before/after hashes and approval
boundary are in `audits/2026-10-23-api-response-latency/scope.json`.

This candidate requires approval before commit, push or deployment. After an
approved installation, fresh live health, ordinary listing/display/cursor reads,
worker readiness and `npm run check:release-sync` must pass before release is
announced. The seal recovery targets and private committed recovery remain
preserved and stopped; this API-only scope does not authorize another import.

### Pending verifier readiness-latency revision (2026-10-23; awaiting approval)

The listing-only API deployment was rolled back after a fresh two-second health
probe failed. The released source remains `946946aa624e`; the local listing fix
commit `5275a9a` and all deployment/rollback receipts remain preserved. A separate
read-only reproduction identified synchronous pending confirmed-base validation
blocking the API event loop for 3.07 seconds.

The revised candidate retains the listing fix and moves only the two pure
confirmed-base validations to a bounded worker thread. It preserves the original
validator, database/RPC admission and initial/final authority fences. One active
job and one queued job share a 20-second queue-inclusive deadline; worker failure
or overload fails closed, without an inline fallback. Health checks are unchanged.

The isolated candidate answered all 24 health probes within 908 milliseconds.
Its final epoch fence correctly rejected concurrent worker publication; a separate
parity run completed and proved exact full-state/commitment equality at both
validation points. These are candidate tests, not live deployment qualification.
The exact one-file runtime scope, hashes, service activation, rollback and release
synchronization requirements are recorded in
`audits/2026-10-23-api-readiness-latency-r2/scope.json`. No additional import,
database change or replay of committed recovery writes is authorized.

## WORK batch runtime

The additive [WORK Batch Sends V1](WORK_BATCH_SENDS.md) lane keeps official writes
disabled by default. Confirmed reads discover the earliest exact Core-verified
declaration at or after block 972965 from the sealed H−1 prefix and activate at
D+1, independently of operator pins or the write switch. The D+1 transition
atomically persists its activation marker; marker recovery and the missing-marker
sealed-history guard preserve the confirmed era. Canonical indexing continues
while the authority's locally signed declaration awaits confirmation.

The uncached /api/v1/work-batch-status gate requires exact declaration evidence,
complete earliest-declaration discovery, current Q16 readiness and a stored
batch-aware transition at the exact tip. Official writes additionally require
verified pins and the independent write switch in the API-only activation
drop-in, installed through the separate
[activation controller](deploy/work-batch-activation/README.md). The canonical
worker remains unpinned and derives read authority from confirmed records.
Malformed or conflicting requested pins fail closed; absent pins never enable
writes. Keep verified API pins when disabling writes, and preserve batch-aware
replay and the marker after activation. A source deployment or enabled environment
flag alone is not activation evidence.
The dormant installation uses the fixed-scope
[batch deployment controller](deploy/work-batch-sends/README.md), preserving
accepted runtime overlays and keeping capture, plan and rollback evidence on the VPS.

Canonical summary projection qualifies stored batch payloads before removing
display metadata, and values each accepted parent once. Recipient projections
retain balances and history with no independent fee or movement contribution.
Canonical token-table summary inputs exclude explicitly pending transfers and
batch parents before generic history merging and economic-family qualification,
including when the exact-checkpoint reader falls back to the general token
reader. This creates a separate confirmed view; public pending wallet/history
records remain visible with each batch child's full carrier and record ordinal.
Malformed pending batch positions fail closed rather than collapsing recipients
onto one carrier key. Confirmed family completeness, identity and zero-child-fee
checks remain strict. These source safeguards require live rehearsal and release
verification; they are not evidence that a deployment has completed.
The separate [pending-summary recovery controller](deploy/work-batch-pending-summary-fix/README.md)
applies only the two reviewed API function changes to the accepted runtime.
It admits the observed summary failure while preserving declaration authority,
source and configuration fences, and requires a read-only rehearsal using the
actual worker accounting predicate before publication. Completion requires all
eight summaries and batch admission at the same current tip, followed by verified
source acceptance and VPS retention. The Mail installer still requires a healthy
existing batch capability; this recovery does not install or activate Mail.
The batch at block 973284 exposed a metadata-order failure, a summary
classification failure, and normalized activity enrichment that copied the
transaction miner fee onto derived recipients. Qualified recipient projections
keep zero fees while coverage remains bound to the original relational evidence;
the strict closing-state guard must remain unchanged.

Public read verification also covers the actual Log history pages and their
continuation, exact batch recipient identities, Boost feed loading and the
WORK-floor read used during sealing. A current eight-summary bundle alone does
not prove these consumer paths work. Log page reads must bound full event
hydration to their requested membership while retaining complete batch-family
validation and canonical position/fee evidence. Event-history checkpoint reads
retain all SQL summary eligibility and transition-witness guards, but return
only the checkpoint metadata needed by their consumers instead of the complete
multi-megabyte summary bundle on every page.
WORK and Mail batch readers qualify shared carrier/parent evidence once per
returned family within a read. They still validate every sibling's exact
descriptor, relational position, amount and zero-fee/economic flags, and compare
each requested row with the qualified stored evidence. Request-local reuse
across query chunks does not confer authority on a later request or permit a
missing, altered or ambiguous off-page sibling. Only the indexer's remembered
check does, and only while every row behind the family is still the stored version
it read. Standalone child validators always reconstruct and validate their parent
evidence.
Paginated transfer cards also project missing display fields from their verified
event payloads. Preserve existing presentation text, raw payloads, canonical
identities and all fee fields. WORK display amounts use the exact Q16/Q8 amount
helpers; a child displays its own recipient and amount while its parent displays
the aggregate once. Browser acceptance must inspect those details as well as
batch row counts, because summary formatting does not establish that the
separate history projection is readable.
The response-latency controller's version-2 contract binds the API, canonical
reader and both batch readers to the released `09fedcd08eee` source base. It
preserves accepted runtime overlays with exact before/after hashes and retains
the existing service, dependency, gateway, Search and rollback fences. Version-1
two-file receipts remain supported by the runtime archive verifier; they cannot
authorize the version-2 four-file scope. No protocol, database or configuration
migration is part of this read-path repair.
`npm run check:public-read-paths` exercises those public reads against one
stable Core/index/summary checkpoint, including a known twelve-recipient batch.
It records endpoint timing on stdout and fails if Core advances during the
check; rerun against a stable checkpoint. It performs no wallet action.
The [forward recovery controller](deploy/work-batch-reader-recovery/README.md)
binds the failed reader installation and its retained custody, rehearses the
composed reader/API/worker against the existing database in a read-only service, and
requires all eight summaries at the same live node tip before acceptance.
Its fixed recovery budgets allow 3600 seconds for exact-tip postflight inside a
4800-second scoped process. Search restoration retains its 1200-second deadline
and 600-second interruption grace; the release parent allows 7200 seconds plus
900 seconds of grace inside a 9000-second outer unit with a 900-second stop grace.
These bounds accommodate catch-up after an interruption without changing worker
configuration or weakening readiness. They do not guarantee catch-up: postflight
failure drains the apps for explicit forward recovery, while a parent or Search
timeout retains uncertainty rather than claiming completion.
This repair does not replay or rewrite accepted transactions or declarations.

The October 28 recovery caught the canonical scan up to Core, then exposed a
separate transport failure: background address-history requests could exhaust
their deadline and reset the shared Electrum connection while canonical DNS
proof reads were using it. An independent four-read DNS diagnostic completed in
under one second with identical opening/closing history and header commitments;
the live shared connection was still failing. This is transport evidence, not a
published canonical summary or completed release.

Canonical ledger DNS reads reserve a small persistent Electrum lane from the
existing general connection budget. With the production limits, general work
has six in-flight requests and 248 queued requests, and the summary lane has two
in flight and eight queued. Wallet/health transport is unchanged. A configuration
that permits only one in-flight request retains its shared client rather than
exceeding that limit. The DNS history deadlines, response-size cap, opening and
closing Core/header/history checks, exact hydration and completeness guards
remain mandatory. An isolated lane does not make an unavailable Electrs service
authoritative or permit publication from incomplete evidence.
`npm run check:electrum-client` covers independent socket resets, capacity
reservation and the actual DNS proof path, including its failure guards.

The subsequent unpublished bundle exposed another producer/consumer mismatch.
The legacy transfer-value projection kept 286 movement records but discarded
the batch family fields, copied zero confirmation values for the twelve
recipients of
`b25e6ae7f963af289ba8cb3edae76ef285d3d124204a0e4cd514df0933938322`,
and independently recalculated their live values.
Its older identity key also collided for recipients in the same carrier. The
worker correctly refused publication. Preserve the physical recipient count,
their complete identities and zero economic values, and carry the valued parent
separately for one aggregate contribution. Publication requires complete family
validation before any child exception; ordinary accounting checks remain intact.
The version-2 read-only rehearsal imports a transformed copy of the actual
candidate worker with its startup removed. It executes that worker's accounting
predicate and checks each summary's coverage, checkpoint hash and snapshot ID.
A successful version-1 rehearsal remains historical generation evidence and
does not qualify this stronger publication check.

The original authority declaration
`b7c620e48c2d725a143cecd7f7808036d89907124d410ba57d272d34e650cc28`
confirmed in block 973103 at transaction index 1621. Its exact carrier at vout 1,
registry payment at vout 2 and record ordinal 0 form the approved bootstrap
ordering exception. The published declaration text and its hashes are unchanged;
the attached proofs and ordinary WORK transfer retain their existing accounting.

If activation block 973104 is already sealed without that context, use the
separate [bounded replay controller](deploy/work-batch-replay/README.md).
Qualify the complete raw-block suffix from 973104 through a fixed checkpoint,
with a ceiling of 512 blocks and 1,024 ordinary records. Qualification v4 also
reproduces at most one existing listing-closed child per valid `buy5` purchase,
with at most 2,048 events. Full raw blocks must contain no batch attempt; other
derived forms and multipart records remain unsupported. Independently reproduce
every original result and scalar seal, then verify equal economic state, sale
terms, fees, ownership, positions and projections under the corrected context.
Only the declaration context, explicitly enumerated transition-chain SHA leaves
and their dependent replay/event-set commitments may change. The corresponding
current `event_set_sha256` is the sole allowed scalar difference. Preserve the
original complete row and native frame, qualify the replacement metadata
separately, and keep every relational event and raw-output row byte-identical.
The earlier v3 attempt refused the valid sale/closure pair at block 973218 before
source writes or publication; failed partial evidence cannot supply a cached
prefix or authorize activation.
A completed qualification may supply a cached prefix after draining only when
every prior Core block, native digest, scalar seal and relational fingerprint
is independently revalidated under the same pinned source. Qualify any new
extension through the final drained checkpoint; never infer its validity from
the older proof. Preserve original immutable archives and chunks, append explicit
corrected-interpretation evidence, and derive the marker from the corrected
973104 seal in the same publication transaction.
Summary reuse must bind the current transition commitments even when balances
and the block hash are unchanged. Keep writes disabled through source, storage,
summary and same-tip verification. Failures after source installation require
forward recovery with applications drained; they do not authorize old-source
rollback or deletion of historical evidence.

The native storage contract adds one immutable, incident-bound supersession table
and preserves both archived interpretations. Active full logical backups include
the new table and functions. Historical restore tools that require the current
pointer to equal the original archive remain historical; new restore qualification
must also run the bounded `verify-supersessions.sql` read check and the current
native contract checks. That read check alone is not a complete restore or
availability assertion.

The C3 metadata path keeps the outer readiness read that identifies shared
in-flight work. Its recursive owner skips only its unused preliminary read and
cache-key construction; the final independent readiness sweep remains
authoritative, including when evidence fails. Forced reads, pending expiry,
reader freshness fences and snapshot validation are unchanged. The focused
`check:work-amo-v8-metadata-readiness` suite covers this boundary.

## WORK Mail batch runtime

The additive [WORK Mail extension](WORK_MAIL_BATCH_SENDS.md) has its own wire,
`workMailBatchV1` replay context, discovery module, persistent activation marker
and uncached `/api/v1/work-mail-batch-status` gate. It preserves the original
standalone batch declaration and accepted runtime overlays. The declaration
floor is 973283; the first exact valid authority declaration activates at D+1.
Ordinary proof payments and legacy WORK signal may accompany that declaration,
with its unique qualifying registry output before or after the exact carrier.

Use the [Mail batch controller](deploy/mail-work-batch/README.md) to install read
support before publication. Candidate-source discovery must prove no eligible
Mail declaration at the current canonical checkpoint before source mutation,
and again after draining the worker. This forward release performs no historical
reseal. The worker discovers and persists D+1 authority without operator pins.
The independent API-only `zzzzz-work-mail-batch-writes.conf` uses
`WORK_MAIL_BATCH_DECLARATION_*`, `WORK_MAIL_BATCH_ACTIVATION_HEIGHT` and
`WORK_MAIL_BATCH_WRITES_ENABLED`, while preserving the original batch drop-in.

The fixed runtime scope includes the API, raw replay, relational reader, indexer
writer, the four new declaration/runtime/selection/transaction modules, new Mail
discovery and projection readers, and the shared wire codec. No schema, package,
service-unit or native-storage wrapper change is required. Source, build,
verification and the single latest verified backup remain on the VPS; normal
release synchronization and retention completion still apply.

## One-time completed-storage adoption — November 12, 2026

The November 11 release `037f8db7edcc-20261111T182211Z` was published and
public HTTPS verification passed. Its exact approved predecessor retirement
completed, but lifecycle revision 220 remained in `applying` because the policy
reader did not recognize the reviewed storage writer's new SHA-256. The writer
change added only the approved d9fa/d4ee predecessor pair. The immutable storage
completion, original plan, baseline and intent hashes agree.

`deploy/ui-retention/reconcile_storage_completion.py` implements the explicitly
approved one-time, non-deleting, non-publishing repair. It accepts only the
hardcoded original state/config, lifecycle intent, ordinary plan, successful
storage completion, resulting index and publication receipt. Qualification
reverifies the current 037 release, d9fa rollback, c3969 fallback, original
guards, capacity and exact four already-absent retirement targets. The reviewed
policy admits only that additional writer hash. Unknown writers still fail.

The plan binds a committed, exported tool payload and all observed guards and
evidence. Apply repeats qualification under the deployment lock, preserves the
entire prior state/config and all existing proofs in a new immutable adoption
journal, and installs a new source-pinned tool package. The new adoption receipt
explicitly seals only the old incomplete lifecycle intent; it does not invent
the missing original phase-completed receipt. Interrupted switches refuse
normal lifecycle activity, and an occupied adoption journal refuses replay.
A normal post-switch status seal is required before completion is accepted.

The separate `export-payload`, `plan` and `apply` commands permit a bounded
tool-only stream from the node VPS, without another source/dependency archive.
The original released source, publication plan and HTTPS receipts are unchanged.
Publisher reserve, scratch caps, monitoring thresholds and held fallback
requirements are unchanged. There is no new retirement or publication authority.

Operational adoption does not make a later repair commit the published website
source. Keep this repair isolated until source integration is explicitly settled;
merging it to main would require a separately authorized synchronization release
under the existing release-sync contract. Do not alter published provenance or
claim full source coherence merely because operational recovery passed.


## Registry timing and repair-source integration preparation — November 12, 2026

The operator first approved preparation of a source-synchronized follow-up to
the 037f8db release, including the completed-storage adoption source and limited
registry timing diagnostics. A subsequent explicit approval covered recovery
verification and removal of the two identified older d4ee deployment trees,
then publication and exact d9fa predecessor retirement after the replacement
and 037 immediate rollback are verified. The separately held c3969 fallback
remains. Recovery and cleanup need their own exact receipts and fresh guards.

Both publication and storage validators now admit only this additional pair:
current 037f8db7edcc-20261111T182211Z, previous d9fa69d9e1e4-20261110T210615Z.
The four post-publication retirement paths are the d9fa .tgz, .tgz.sha256 and
.tgz.provenance plus rollback root proofofwork-www-pre-037f8db7edcc-20261111T182211Z.
The policy reader admits the exact resulting storage-writer hash, and regression
tests replay its actual completed retirement receipt without rewriting it.
Missing/additional paths, held-fallback overlap and later pairs still refuse.
Fresh full admission and the final committed build remain mandatory.

The runtime approval wording names an API restart. The reused controller also
drains/restores its gateway and dependent worker and holds/restores Search;
do not infer authority for those auxiliary actions. Resolve that scope with
the operator before executing the controller. Preparation and unit tests
perform no production activation.

Registry diagnostics observe the existing shared strict registry-parity work,
which may serve registry and ID callers, including summary routes. They measure
owner build and join wait, initial/final Core, Electrum, address-history and
pending checks, confirmed/pending hydration, block/transaction RPC work,
synchronous registry replay, indexed pending SQL and the listing fence.
They do not add readiness, snapshot, payload-serialization or response-completion
phases. They preserve response bytes, fresh-proof requirements, pending/confirmed
semantics, snapshot ownership, timeouts, admission and all write behavior.
The bounded private observation contains only fixed phase names and coarse
timings, uses the existing private request lifecycle, and carries no address,
query, payload, balance or transaction identifier. Missing or failed diagnostics
cannot establish readiness or grant transaction authority.

The dedicated registry-timing controller uses the unchanged digest-pinned
scoped node engine. It admits exactly the API and its existing observation
module, installs the observation dependency first, and pins the current
accepted inventory, both predecessor hashes, both resulting hashes, and the
unchanged readiness reader/snapshot foundations. One API import-location
conflict is resolved only when active, base, candidate and full conflict bytes
match the reviewed hashes, and the complete result matches the independently
reproduced runtime candidate. Other conflicts fail. Replacing live API source
with the canonical repository file would erase accepted overlays and is not
permitted. Historical health-readiness profile pins remain unchanged.

A later authorized runtime installation would use the existing Search hold,
dependency/metadata fencing, source recovery receipt, controlled API and
dependent-worker restart, rollback and accepted-overlay verification. It would
not alter database schema, Core, PostgreSQL, wallet authority or service
configuration. Runtime activation and its source acceptance are separate from
the UI publication and its current/prior/fallback verification.

The follow-up live gate combines the existing stable-checkpoint registry and
positive-wallet proof checks with exact four-file runtime hashes, the unchanged
PostgreSQL monitor, and native completed UI retention. It requires the new
released commit, 037f8db as immediate rollback, the preserved c3969 fallback,
no unfinished lifecycle intent and the unchanged 8 GiB plus 64 MiB allocation
floor. Monitoring remains independently 10/12 GiB and scratch remains 5 GiB.
The old exact 037/d9fa adoption check stays historical. Preparation and a
successful preliminary build do not claim production improvement or complete
source synchronization; the ordinary release-sync gate still applies.

The follow-up verification command has a 900-second outer deadline, enclosing
at most four 30-second public reads, a 90-second installed-source/monitor probe,
a 480-second native lifecycle check and short local identity checks. This is
only the new combined verification budget; no production RPC, freshness,
transport, publication, service or retention deadline changes. Existing release
verification budgets retain their prior values.


The exact approved d4ee cleanup is implemented separately in
deploy/health-cleanup/d4ee_trees.py. It may remove only the d4ee source and
surface roots under /var/tmp/proofofwork-deploy after fresh identity, reference,
lifecycle, guard and capacity checks. It binds the original installed 007f5f
storage writer, repaired lifecycle state 222/config5ce7 and package f432;
therefore cleanup must precede the next completed lifecycle package upgrade.
The final source's newly approved writer does not expand that cleanup scope.

Complete source/surface archive copies and original metadata remain in the
node's durable d4ee recovery directory. Restoration proof binds content,
ownership, modes, timestamps and surface hardlink relationships. Original
inode and ctime identities cannot be recreated. The source and surface
retirements reclaim 365,985,792 and 49,483,776 allocated bytes respectively.
The unique evidence and all other sources, inputs, receipts, rollback material,
held children and the c3969 fallback remain unchanged. The per-file journal
bounds are 13,285,088 and 3,319,606 bytes; estimated total new evidence is
28,775,681 bytes under a strict 32 MiB cap. Evidence is charged to backup/root
capacity, never treated as scratch credit. These are planning bounds; the
native plan and final whole-release admission must still pass with actual
post-cleanup allocations, new build sizes and package/evidence overhead.

## November 12 audit remediation candidate

The operator approved shipping the seven audit follow-up areas, then separately
approved rejection-metadata normalization for events 4982114, 5053988, 5053996
and 5062710. Preparation is not evidence of completed deployment or repair.
The exact transaction must preserve raw transactions, replay evidence, ownership,
credits, balances, ledger records and all other row fields. Its pre/postimage
fences and reversible preimages remain separate audit artifacts. No broad
historical replay is authorized by that four-row approval.

The scoped runtime adapter in `deploy/audit-remediation` preserves accepted
source overlays and pins its four changed/new files. It changes the rejected
PWID projection writer, not the strict auditor or protocol validity rules.
Private summary observations distinguish stored-exact versus live-build and
JSON versus projection transport; RPC phase totals can overlap and must not be
added as if sequential wall time. Diagnostics are not a measured speedup.

UI builds now require an owner-controlled direct child of the separate data
volume at `/data/proofofwork-ui-builds`, a single writer, 100 GiB free reserve,
4 GiB per-run admission budget and 20 GiB retained aggregate admission budget.
These phase checks are not hard filesystem quotas. Failed runs remain for
inspection; no automatic age-based deletion occurs. The UI deployment floor
remains 8 GiB plus 64 MiB growth reserve, separate from monitor warning levels.

`AUDIT_TRANSITIONS.md` records isolated regression coverage and explicit gaps.
The fee harness includes reservation exclusion and fail-closed journal errors;
the listing display does not turn unavailable capacity into zero. A restore
rehearsal, independent discovery/prevout checks, interactive wallet verification
and a final source/live release-sync receipt require their own results and must
not be inferred from source tests. The new live checker preserves stable-tip
positive WORK parity, runtime hash, monitor and rollback-lifecycle gates; run
the strict ID audit separately after the approved metadata repair.

The next UI publication admits only the existing 7ea/037 predecessor pair and
its exact outgoing 037 archive, two sidecars and rollback tree. Historical
retirement receipts remain immutable and admitted by their original writer
hashes. The 7ea immediate rollback and separately held c3969 fallback are
preserved. Retiring outgoing UI paths additionally requires independently
verified equivalent recovery copies; a source-build archive is not equivalent
to the normalized UI archive solely because its commit matches.

The artifact sender also admits the exact canonical data-volume build root,
with one run directory, trusted root/build-user ownership, no group/world write,
non-root filesystem and unchanged archive hash/metadata fences. Existing legacy
`/tmp` transport restrictions remain. Both actual completed build archives were
verified through this sender before publication; build success alone did not
prove transport admission.

Live-browser recheck found a distinct display-scope mismatch: a public Log
overview included a proven supplemental ledger-only item while pagination used
the canonical public count. The UI now normalizes only authenticated matching
public totals and confirmed counts; raw ledger/API records and pending semantics
are unchanged. Pending counts are event counts, not necessarily transaction
counts: batch transactions can contribute many valid public events. Regression
fixtures preserve filtered/profile and unavailable scope and reject inconsistent
count proofs. This change affects standalone Log and embedded Computer/badge.


### Canonical activity fee factoring (2026-11-12 candidate)

The livenet live-activity reader factors transaction input/output totals and fee
evidence once per selected confirmed transaction. This is an execution-plan
change, not a protocol or accounting migration. Every base relation remains
explicitly network-bound. Nullable-height admission is aggregated per transaction,
then the original per-event confirmed/height gate is applied to each output row.
The nested CASE preserves the original malformed-evidence and integer-overflow
evaluation domain. No historical record, raw payload, credit or ledger is rewritten.
Snapshot, membership, replay, confirmed-only and non-livenet SQL remained unchanged
at first. The snapshot, membership and confirmed-only forms, which the Log pages
use, now factor the fees too; replay and other networks keep the original SQL.

The retained post-fix isolated snapshot at checkpoint 975557 produced exactly
33,155 native-ordered rows (237,095,071 bytes) in all four A/B/B/A streams. Original
query times were 32.923 and 30.231 seconds; candidate times were 2.273 and 2.276
seconds. The common output SHA-256 is
`b088e8c05699de0e0112f9ab872386f9fa5e11b3426ed576bb0a45a765bb6ea5`.
This proves a roughly 92.8% execution-time reduction for that isolated query,
not a whole-application latency claim. The 54 synthetic cases also check excluded
malformed evidence, cross-network shadow records, null/wrong heights and the
expected SQLSTATE 22003 overflow case. Source-mode tests bind the SQL projections
and preserve native ordering. Earlier rejected plan variants and a transport-only
failed benchmark remain in the audit evidence, not silently superseded.

`deploy/activity-fee-factor` prepares a single-function, exact-hash splice into the
accepted Node reader. Prefix/suffix bytes, all other accepted overlays and the
runtime Git baseline are retained. The established guarded API/worker cutover is
reused for coordinated activation and rollback; it is not evidence that the worker
directly imports the reader. Core, Electrs and PostgreSQL are not restarted.
The exact predecessor bytes/metadata and whole-file rollback remain available.
Production acceptance additionally requires the reviewed runtime plan, live health
and stable-checkpoint observations, accepted-overlay archival and the complete
22-surface source/preview/UI synchronization gate. The isolated result alone does
not mean the candidate has been deployed or that historical replay is complete.

Operating-memory and protocol-document review: no new protocol, fee split,
wallet authority, ID/DNS/marketplace/mail rule or SOUL posture is introduced.
Historical audits and failed benchmark evidence are retained; no cleanup is part
of this source commit.

## Exact 1042 preservation-only publication hold — 2026-11-12

The pending linked Boost/Publish release requires an additive in-place safety
hold over the existing 1042 archive, its SHA/provenance sidecars, and the
pre-e266 rollback root. This is separate from the older verified fallback.
The two exact admission hashes and all four physical snapshots are verified;
no copies are made and every retained byte remains charged to normal capacity
budgets. There is no expiry, removal command, general future-pair permission,
or cleanup authorization in this extension.

The package uses the existing completed-cycle lifecycle upgrade:
`install_lifecycle.py plan-upgrade-complete` binds the current config/state,
then `upgrade` verifies old and new completion proofs before the guarded switch.
The additional hold may first be introduced only at the exact completed
e266/1042 pair. Existing admissions and completion receipts are not rewritten.
Both pre-switch review and post-switch normal status must verify the unchanged
older fallback and exact additional hold. Failed or uncertain upgrades retain
their evidence and block publication until reconciled.

Fresh private closed-input publication must then forecast zero retirement;
ordinary publication is not a bypass. Current root reserve (8 GiB plus 64 MiB),
5 GiB scratch, retained-budget limits and resource envelopes remain unchanged.
If admission fails, stop rather than relaxing a limit. Retaining 1042 does not
authorize releasing that hold after this rollout: removal needs a separate
owner-authorized, reviewed migration with fresh recovery and capacity evidence.


### Prepared reader successor after an installed, unsealed repair

The R3 reader-only successor supports the exact installed R2 prepared state at
revision 287 whose post-switch verification stopped before its status seal.
It does not replay the original repair, edit an installed package in place,
fabricate the missing R2 seal, republish C, or authorize a new retirement scope.
The original intent, installed receipt, ordinary plan, pending token, C/B pair,
and historical retirement authority remain unchanged.

The narrow publication reader accepts only the two hash/size-bound original
publication records beneath root-owned private directories under sticky
root-owned /var/tmp. General evidence readers retain their existing ancestor
rules. A new creation-only journal authenticates the complete original repair
proof and a separate reader-only package/config transition. State revision 288
changes only config binding, revision and the new successor marker. Any partial
journal or uncertain config/state switch requires explicit reconciliation,
never automatic retry or state clearing.

Only real installed state/status and ordinary-plan verification may produce the
new prepared-status seal. The old seal remains absent. Native ordinary apply and
completion still use the preserved cycle/token and unchanged four-object scope;
later normal cycles require the same full native checks. Offline tests and a
source commit are not production completion, Pay activation, or permission to
retire a later rollback release. Keep Pay writes closed until all release gates
and synchronization checks pass.


### Approved six-GiB deployment scratch successor (2026-11-18)

The owner approved increasing the UI deployment scratch ceiling from 5.5 GiB to 6 GiB
for the Boost page release. The grant is recorded in
`audits/2026-11-18-ui-scratch-capacity-approval.json`. The source changes the native
capacity helper and whole-release admission together; other pool budgets,
physical free-space reserves and current/prior release protection are unchanged.

`deploy/ui-scratch-capacity/successor_installer.py` uses the native completed-cycle
package upgrade, then exact prepare/apply/status phases. Its installed mode reads
only the active hash-verified committed lifecycle package, avoiding a new full
checkout just to change the scratch limit. A distinct immutable successor journal
authenticates the exchanged 5.5 GiB helper, which remains the predecessor for the
original scratch and capacity-floor journals. Those historical records are not
edited. Pending or partial migrations fail normal authority checks; explicit
reconciliation or rollback must verify the same intent and protected state.

This grant authorizes no payload deletion. Source tests and a package commit are
not proof of a completed production migration or a shipped Boost release. Use
native terminal receipts and release synchronization for those claims.

### Node and UI housekeeping tools and limits (2026-12-06)

These record owner-approved housekeeping on 2026-12-06. None changes a wire
rule, an accounting event or a rendered surface.

- `deploy/node-runtime-archive.py` publishes one verified archive of the
  node's current runtime when the daily release check has no retained archive
  whose provenance records the live runtime fingerprint. It reuses the
  installed source verifier, dependency check and archive controller, refuses
  when an archive already covers the runtime, retires nothing and never
  touches the runtime. `scripts/check-node-runtime-archive.py` holds its
  fixture tests.
- `deploy/node-overlay-refresh.py` refreshes the accepted node source-overlay
  list from retained rollout receipts: every new or changed pin must equal the
  `after` hash a completed receipt recorded for that file and the bytes on
  disk. `scripts/check-node-overlay-refresh.py` holds its fixture tests.
- `deploy/monitoring-reconciliation/pinned_backup_monitor.py` is the node
  retention monitor successor for the owner's decision to keep the
  restore-tested `proof_indexer-20261112T133611Z.dumpset` pinned beside the
  newest routine logical backup. It runs the previous monitor unchanged and
  replaces its logical-backup verdict only for that exact pin failure. It
  reads only.
- `deploy/proofofwork-storage-trend.py` reviews
  `/data/proofofwork-release-backups` at 48 GiB and reports critical at
  64 GiB. The folder held about 33 GiB after six trial-restored custody
  copies were removed; it carries the retained runtime archives, the
  per-release receipts the overlay acceptance list cites and the remaining
  replay custody archives. The same file reviews the UI host's
  `/var/tmp/proofofwork-deploy` at 6 GiB against the stager's 8 GiB cap,
  because each release leaves a source checkout of about 0.35 GiB that
  ordinary retention does not retire. The identical file is installed on the
  node and the UI host.
- `deploy/proofofwork-api-node-heap-limit.conf` records the drop-in the node
  runs as `proofofwork-api.service.d/40-node-heap-limit.conf`: the API starts
  with `--max-old-space-size=16384`.

### No-deletion completion for the retained WORK floor publication (2026-12-11)

The owner authorized completing the deferred `a2f7de9792d6-20261211T202413Z`
retention cycle in place so the connected Wallet release can proceed. Keep the
archives, checksum and provenance sidecars, and complete rollback roots for
`dfc6a98a4de6-20261211T041635Z` and `bffb1db58e8a-20261210T095302Z`. Preserve
all existing receipts. The original WORK floor plan, its forecast, the
publication receipt and HTTPS verification remain immutable evidence.

Install the exact publication-preserving lifecycle package against revision 415.
The native locked prepare, apply and completion phases reverify the retained
archives and roots and bind the zero-action reconciliation to the original
publication forecast. The original publication remains in production during
the transition. The new admission holds both older groups in place and their
bytes and receipts remain part of subsequent admission checks. Before the
Wallet release, require a forecast with an empty retirement list and measure
the actual capacity needed for staging, the new live root and its rollback.
