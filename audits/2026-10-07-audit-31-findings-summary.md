# Audit 31 findings summary

Written 2026-12-06 as a retrospective index. Audit 31 never had a narrative
report. Its record is about 2,700 machine receipts held outside the public
repository. This note states what Audit 31 covered and how each part ended, so a
later reader can tell what is already examined.

Every statement below is taken from a status, scope, or acceptance field in
those receipts, or from the tracked
[Audit 32 report](2026-10-09-production-comprehensive-health-data-integrity-audit-32.md).
Nothing was re-run for this note. It describes October 4 to October 8, 2026, and
is not a statement about production today. The raw receipts, captures, scripts
and logs are not published.

## Shape of the audit

Audit 31 began on 2026-10-04 as a read-only comprehensive production health and
data-integrity audit (collection finished 15:20 UTC, local head `46c43d81`). It
then continued as four remediation priorities, each under its own explicit
approval, until the owner asked for a stop on 2026-10-08.

| Part | Dates | Subject | Final state |
| --- | --- | --- | --- |
| Baseline audit | Oct 4 | Read-only health, integrity, math and UI collection | Complete, with stated limits |
| Priority 1 | Oct 4 | UI server capacity cleanup | Complete |
| Priority 2 | Oct 4 to 5 | Fresh-read availability and wallet latency | Approved wallet/performance scope accepted; broader freshness still open |
| Priority 3 | Oct 5 to 6 | Lossless transition storage and Search generations | Scoped production acceptance passed |
| Priority 4 | Oct 6 to 8 | Backup, restore and off-host recovery | Stopped incomplete at owner request |
| Priority 5 | not started | Historical semantic replay of IDs, addresses, assets, events and accumulated network value | Named as follow-up only |

## Baseline audit (2026-10-04)

What passed:

- Exact math at snapshot `962fa20cc06d9e70b92f1fa8`, height 969862: 22,658 of
  22,658 checks, covering 1,096 V8 rows and 47 INCB mint rows. A minimal
  reproduction gave the same result.
- Source-independent vectors: 10,000 V8 vectors, 15 rejected boundaries, 6,000
  precision round-trip assertions, 1,113 fee vectors, 9 unsigned PSBT fixtures.
  All 238 credit definitions conserved.
- Relational integrity over the whole livenet projection: zero orphan mail,
  refs, events or participants; zero duplicate refs, event keys, participants
  or active tickets. Event relation parity: 26,821 events, 127,270
  participants, 57,611 refs, with zero missing and zero extra.
- Mail: 619 confirmed messages, zero body mismatches, attachments verified.
- Core cross-checks at tip 969861: 1,012 sale-ticket values and best blocks, and
  47 INCB oracle and source heights and hashes.

What failed or could not finish:

- Fresh reads were intermittently unavailable. `marketplace-summary` and
  `id-summary` with `fresh=1` returned 503 while the index was one block behind
  Core, and a fresh wallet token read timed out after 25 seconds. This became
  Priority 2.
- The canonical ID lifecycle audit and the broader Computer event audit both
  timed out. Full ID assurance was not obtained.
- The ledger audit reported one failure, "Inception summary confirmed bond
  count matches INCB mints". The record qualifies it as a verifier defect: the
  verifier counted an empty mints preview while the summary statistics and total
  counts both read 47. No mint or supply mismatch was observed.
- The Core population check reported `ok: false` with the same optional raw
  alias errors as Audit 30. Audit 32 later describes these as the same 20 known
  auxiliary aliases on the same 10 raw transactions, with no new canonical raw
  mismatch.

Stated limits of the baseline:

- Not a genesis-to-tip numerical or discovery replay. Objects absent from the
  indexed population are not certified.
- Physical PostgreSQL and MariaDB page integrity, fresh restore, point-in-time
  recovery and off-host disaster recovery were not certified.
- No exhaustive per-address, pagination, signing or rendering coverage, and no
  signed financial transactions.
- Pending membership was verified for the indexed population at two
  observations, not for every mempool transaction.
- Logs were capped at 20,000 rows.

## Priority 1: UI server capacity cleanup (complete)

- Problem: the UI server had about 14.19 GB free against a 10.74 GB reserve,
  with superseded rollback roots and release archives accumulating.
- Action: a read-only census produced a manifest of exactly 12 paths. The owner
  approved that manifest. The first execution attempt exited during admission
  and recorded no deletion. The second attempt deleted the 12 approved paths.
- Result: independent verification confirmed the 12 paths deleted, retained
  release archives and transport scratch unchanged, and 2,657,132,544 bytes
  recovered against 2,657,136,640 expected.
- Later: Audit 32 found the approved paths still absent but capacity pressure
  recreated by newer retained releases. It treats capacity as a recurring risk.

## Priority 2: fresh-read availability and wallet latency

Issue lineage: AUD29-03, PERF27, H24-01, AUD26-02, AUD26-03.

Each candidate was tested locally, deployed only under a separate approval, and
rolled back when it missed its acceptance criteria.

| Candidate | Production result |
| --- | --- |
| Wallet freshness | Failed acceptance (Q16 pending readiness and expired witness); rolled back |
| RPC hydration | Failed cold witness or authoritative-read acceptance; rolled back |
| Combined freshness (three files) | Rejected; original files restored |
| Wallet snapshot (four files) | Failed acceptance; original files restored |
| Timeout | Failed acceptance; baseline restored |
| Root DNS | Rejected on the performance target; rolled back |
| Old-tip wiring | Accepted and retained |
| Private diagnostics | Accepted, as diagnostics only |
| Wallet coalescing | Accepted |
| Wallet deadline (15 s) | Accepted |
| Final candidate (root-DNS economic delta plus retention refinement) | Accepted, production verified |

Findings and measurements:

- Duplicate owned wallet snapshots caused redundant full proof work and queue
  amplification. This was demonstrated. The cause of every historical deadline
  was not proven.
- A retention step was identified as a publication cost. The owner approved a
  15-second median target for it. Local median went from 24.0 s to 12.2 s.
- Final candidate in production, medians over five natural publications each:
  scan start to atomic witness fell from 101.1 s to 60.8 s, and Core observed to
  atomic witness fell from 87.6 s to 59.5 s. The original and candidate
  read-only result sets were identical.

Still open after Priority 2:

- The acceptance covers the approved wallet and performance scope only. It
  claims no universal historical-data guarantee.
- DNS child coverage and an unexplained caller-close origin were left as
  unclaimed follow-ups.
- Audit 32 records the broader freshness problem as unresolved and
  intermittent, with continuing 503 responses and slow fresh reads.

## Priority 3: transition storage and Search generations

- Search transition candidate: failed before cutover because a paired
  text-search read regressed by more than 20 percent. Recovered with no change.
- Search anchor-read candidate (four files): deployed and healthy. Median
  generation time fell from about 125.5 s to about 2.6 s on an unchanged corpus
  of 78,686 confirmed records. Natural-chain acceptance was still open when the
  record closed, and not every production criterion had passed.
- Lossless transition storage: several local layouts were rejected as slower or
  not certifiable (a chunk store and an object dictionary). A second runtime
  design passed local whole-integrity and staging verification.
- Transition rollout (2026-10-06, four runtime files plus a supplemental
  archive schema): scoped production acceptance passed with zero deletions. The
  native corpus at the start was 10,547 rows covering heights 959621 to 970167.
- Qualification carried by the record: stored outcomes and deltas were the
  inputs. No independent classification of whole raw transactions, prevouts,
  signatures or events was claimed.
- Later: Audit 32 found the accepted worker and store hashes preserved and
  continuity passing, with about 40.9 GB of old rollback data still held.

## Priority 4: backup, restore and recovery (stopped incomplete)

What was accepted:

- Backup pin protection for the restore-proven source passed.
- An isolated logical restore of the 2026-10-07 dump passed on 2026-10-07 at
  05:50 UTC. It matched 30 tables, 4 roles, and 10,660 canonical transitions
  against 10,660 archive frames across all 26 typed fields and timestamps. An
  offline checksum scan of 6,309,061 blocks found zero bad checksums.
  Production data was not changed and nothing was deleted.

What was not accepted:

- Off-host encrypted recovery on the second server was blocked by capacity. A
  single 27.2 GB dump plus the 10.7 GB free floor exceeded that server's
  14.7 GB of free space.
- Physical base backup, continuous WAL and point-in-time recovery were never
  qualified. A logical dump cannot receive WAL.
- An external-drive recovery track ran through many controller, offline-restore,
  WAL-timing and software-seal iterations on October 7 and 8. Several attempts
  failed, including a compressed capture.
- On 2026-10-08 at 02:04 UTC the work stopped at the owner's request with status
  `STOPPED_AT_HUMAN_REQUEST_INCOMPLETE`. Still pending at the stop: a fresh
  completed catalogue, full-size restore proofs, final role and ACL parity, the
  historical, current and PITR markers, a measured permanent cadence, and the
  final encrypted seal and completion audit. Nothing was deleted, and the
  accepted WAL and health services were left running.
- Later: Audit 32 found the current recovery set unusable, the physical restore
  unqualified and PITR uncertified, and a later follow-up in the same report
  found the WAL and health services failed. It preserves the October 7 logical acceptance as historical.

## Open items handed on from Audit 31

| Item | State at close | Where it continues |
| --- | --- | --- |
| Fresh-read availability (H24-01, AUD26-02) | Unresolved, intermittent | Audit 32 |
| Full ID lifecycle assurance (H24-02) | Incomplete; harness timed out | Audit 32 |
| Off-host physical recovery and PITR | Unqualified | Audit 32 |
| UI server capacity | Recurring risk | Audit 32 |
| INCB bond-count verifier | False failure; verifier counts an empty preview | Not shown as fixed in this record |
| Historical semantic replay (Priority 5) | Never started | No record |
| DNS child coverage; caller-close origin | Unclaimed follow-ups | No record |
