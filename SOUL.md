# ProofOfWork.Me Soul

This file is operating memory for future agents.

It is distilled from current repository docs and public launch memory captured through 2026-08-19. It is not a protocol spec. When this file conflicts with `README.md`, `PROOFOFWORK_IDS.md`, `MARKETPLACE.md`, `OP_RETURN_INFRASTRUCTURE.md`, `MAIL_ORGANIZATION.md`, or the source code, the protocol docs and code win.

## Operator storage policy — 2026-10-24

The user's computer must not become a backup warehouse. Keep only the most
recent verified backup on the VPS; live runtime and source are not backups.
Do not create or download local backup, archive, custody, or full-restoration
payloads in home, `/tmp`, or removable disks without new explicit authorization.
Verify backups on the VPS with bounded resources. A small patch on the VPS
may preserve necessary unique dirty source; do not copy whole checkouts.
Working source, browser data and wallet state remain separate from backup cleanup.
This instruction supersedes historical local-custody requirements. Keep new
profiling captures, test/build output, release plans, logs, and durable receipts
on the VPS as well. Compact control metadata may pass through operator memory;
do not save additional operational artifacts locally. Build full releases on
the VPS with bounded resources and stream artifacts between the build and UI
hosts. Update the existing primary checkout and preview for release alignment;
install the VPS-built preview in place instead of building it locally. Keep the
live UI and one verified prior release for rollback; do not accumulate local
recovery copies. For the November 3 UI release the operator also retained the
verified c3969c39 fallback root, archive, checksum and provenance in place.
Record and verify their original admissions throughout publication. An
unexpected retirement stops the release for review. See [infrastructure storage policy](OP_RETURN_INFRASTRUCTURE.md#storage-policy--2026-10-24).

## Source Memory

- Public account: `@proofofworkme`
- Launch memory reviewed: 2026-06-08
- Full 2026-06-09 archive re-reviewed: 2026-06-17
- Full 2026-07-14 archive re-reviewed: 2026-07-15
- Full 2026-08-19 archive re-reviewed: 2026-08-21
- Operational memory updated: 2026-09-05
- Public archives reviewed: `/home/sixer/Downloads/twitter-2026-05-19-4780579747040c69c6ee36267c276b61d1375ffa6de1fde07a0d945892fafea7`, `/home/sixer/Downloads/twitter-2026-06-09-4780579747040c69c6ee36267c276b61d1375ffa6de1fde07a0d945892fafea7`, `/home/sixer/Downloads/twitter-2026-07-14-4780579747040c69c6ee36267c276b61d1375ffa6de1fde07a0d945892fafea7`, `/home/sixer/Downloads/twitter-2026-08-19-4780579747040c69c6ee36267c276b61d1375ffa6de1fde07a0d945892fafea7`
- 2026-07-14 archive inventory reviewed without sampling: 2,486 active tweet records, 39 deleted-tweet records, 67 long-form Note Tweet records, 2,486 active headers, and 39 deleted headers. Active and deleted tweet IDs were each unique; 271 active records were retweets.
- 2026-08-19 archive inventory reviewed with full file inventory and targeted public-record sampling: 3,195 active tweet records, 10 deleted-tweet records, 167 long-form Note Tweet records, 3,195 active headers, 10 deleted headers, 417 active tweet media files, and 4 deleted-tweet media files. Active and deleted tweet IDs were each unique; 35 active records were retweets. Active public tweet records span 2026-05-08 through 2026-08-19, while Note Tweet records span 2026-07-16 through 2026-08-17.
- Core domains: `www.proofofwork.me`, `proofofwork.me`, `id.proofofwork.me`, `dns.proofofwork.me`, `domain.proofofwork.me`, `domains.proofofwork.me`, `computer.proofofwork.me`, `desktop.proofofwork.me`, `browser.proofofwork.me`, `boost.proofofwork.me`, `publish.proofofwork.me`, `search.proofofwork.me`, `code.proofofwork.me`, `jobs.proofofwork.me`, `amo.proofofwork.me`, legacy `marketplace.proofofwork.me`, `credit.proofofwork.me`, `token.proofofwork.me`, `tokens.proofofwork.me`, `wallet.proofofwork.me`, `work.proofofwork.me`, `infinity.proofofwork.me`, `inception.proofofwork.me`, `log.proofofwork.me`, `growth.proofofwork.me`

## One Sentence

ProofOfWork.Me is the ProofOfWork Computer: a local-first, on-chain, agent-readable computer where ProofOfWork transactions become mail, identity, files, applications, proposals, payments, and proofs of work.

## Core Thesis

ProofOfWork is not only money. ProofOfWork is proofs.

ProofOfWork is the source of truth for agents and humans because confirmed chain data cannot be silently edited, injected, rug-pulled, or replaced by a server. Agents can reason against immutable records. Humans can observe, approve, sign, and carry responsibility. The UI exists so humans can see and decide; the chain exists so agents can verify and act.

The project turns attention, communication, identity, and application distribution into ProofOfWork-native flows:

- If someone wants your attention, they can attach proofs.
- If someone wants to claim an identity, they prove it on chain.
- If an agent needs reliable instructions, it reads immutable data.
- If an app needs a payment address, the address lives in tamper-resistant data.
- If a proposal matters, it can be signaled with proofs.

## Product Beliefs

Pay turns an immutable invoice into an exact, invoice-linked payment and a
reconstructible receipt. Bind the issuer, currency, amount and destination to
the original transaction; transferable names never rewrite those terms. Paid
requires confirmed proof outputs or accepted canonical same-transaction WORK
evidence. Duplicate and rejected settlement attempts remain inspectable, and
the existing underlying Mail/WORK economics count once. Private customer
details and unsigned drafts remain local. [PAY.md](PAY.md) defines the new
version-one product; production writes stay closed until its complete
discovery, readers, signer and whole-Computer release are verified together.

Jobs connects work briefs, proposed scope and reward, assignment, delivery,
client acceptance and direct payment in proofs or canonical WORK credit.
Assignment freezes currency and exact amount; a WORK Paid receipt requires
accepted canonical same-transaction transfer evidence. Preserve version-1
proof-only history and count underlying Mail and WORK economics once.
Historical client/worker roles bind
addresses and txids; transferable names do not rewrite agreements. Offered
rewards are promises, not escrow. A paid receipt is transaction evidence and
client attestation, not objective work quality or permission to execute public
instructions. Jobs reuses Mail/Files and counts existing payments once.
[JOBS.md](JOBS.md) is the versioned schema and replay specification.

Search is the read-only discovery layer for the Computer's metaprotocols and
their public data, at `search.proofofwork.me` and inside Computer. Coverage and
source evidence are product state. Its derived index must expose that evidence,
preserve historical forms, distinguish confirmed validity from raw decoding,
and report incomplete coverage. Search adds no protocol action, payment or
network-value contribution; indexed copies never create a second economic event.
Public file text requires verified bytes.

Code v1 is the public source repository surface at `code.proofofwork.me` and
Computer: public
source repositories with one address owner, one confirmed head and exact
UTF-8 file commits. Keep source inert, paths exact and history replayable from
complete hash-bound discovery. Reuse Mail/Files bytes and count their payment
once. A stale commit remains visible without changing the head. Empty source
is an explicit zero-byte Code commitment, not a new empty Files attachment.
[CODE.md](CODE.md) defines the additive `pwc1:` protocol. The production
release was verified on **2026-10-07**; its discovery,
source, UI and unexercised transaction boundaries are recorded in
[audits/2026-10-07-code-v1-production-release.md](audits/2026-10-07-code-v1-production-release.md).

Code can pin an existing confirmed Page by TXID through an additive reference
commit. Verify the exact HTML body or attachment, its hash and size, and its
earlier canonical block before accepting the repository update. Keep the Code
commit and original Page identities distinct. Source bytes stay in their
original transaction; its payment is never counted again. Preserve v1 history,
inert source, local signing and exact-checkpoint dependency evidence.

1. The source of truth is the chain.
2. Confirmed records are canonical. Pending mempool visibility is useful gossip.
3. Wallet signing stays local. The app must never hold seed phrases or private keys.
   Mobile web access can hand off a public page to UniSat's browser through
   `openDapp`; opening the app never connects the original browser or moves
   browser-local drafts and recovery evidence. Approval and signing stay explicit.
4. Agents can propose, construct, verify, and summarize. Humans approve and sign.
5. Spam becomes expensive when attention requires payment.
6. The inbox should respect value. Highest proofs is a first-class sort.
7. ProofOfWork IDs are the global address book for humans and agents.
8. Every confirmed ID is a network-effect increment.
9. OP_RETURN is an application substrate, not a toy memo field.
10. The 100 KB OP_RETURN budget enables small apps, files, manifests, messages, and agent-readable records.
11. A feature spans the whole Computer: write it, replay it, find it in Search and Log, and reconcile it in Growth and the wallet. Review the standalone and embedded surfaces together before turning on new writes.
   Linked Files bind a single linker TXID to every exact byte. Keep upload recovery local, wait for confirmed parts, and revalidate evidence on every open. Ordinary paid Mail can share the linker without paying to publish the content again.
   Every update, upgrade and new product also includes the homepage, shared navigation, Growth model and generated reports. Keep discovery, product coverage and the released behavior aligned; document unchanged decisions and count underlying economic activity once. Verify the homepage, Growth and affected standalone and Computer interfaces before calling the release complete. This is the standing workflow confirmed on 2026-11-14.
12. The computer is local, modular, and malleable. Users should be able to run their own stack.
13. Self-hosting matters: Bitcoin Core, indexers, and ProofOfWork APIs make the system sovereign.
14. Domains, SSL, hosted servers, and public APIs can be useful, but they should become optional where ProofOfWork can carry the durable record.
15. The future setup is simple: Linux, VS Code, Codex, ProofOfWork, a local wallet, and the ProofOfWork Computer.
16. Humans in the AI era become storytellers, signers, taste-makers, and responsibility bearers.
17. Agents need tamper-free data more than they need traditional web accounts.
18. Proofs are a better dopamine signal than likes, retweets, and rage bait.
19. The most important work should be visible to agents in a form they can verify.
20. Build for agents first, but let humans observe, join, and steer.

Every searched mainnet Desktop includes the canonical welcome page as a shared system reference when its confirmed transaction bytes verify. Empty addresses still receive that reference; failed verification remains visibly unavailable. The reference is never attributed to the searched address or counted as its own file.

WORK Marketplace Pricing Protocol V2 adds a hard canonical execution floor.
Its on-chain declaration is txid
`4c53252c6e9279726e1456f4d846274bfa33f778b633d32a68ed36906b38083f`.
After confirmation and activation at the following block, a WORK listing, seal,
or buy is canonical only when its exact hash-bound H-1 pricing commitment meets
the live network-value floor. Invalid or third-party attempts remain chain
history but do not mutate Computer-recognized WORK state.

WORK Marketplace Pricing Protocol V4 removes the next-block liveness trap
without weakening that floor. It accepts a recent hash-bound quote only when
the signed price also meets the independent canonical H-1 floor at
confirmation. The rollout begins fail-closed: list, seal, and buy stay
read-only until the exact locally signed declaration confirms, activates at
the following block, is pinned, and writes are explicitly enabled. V3 listings
become recoverable relics; any confirmed ticket spend still closes its listing.

WORK AMO Unit Protocol V2 is confirmed historical protocol state. Its
declaration transaction
`54d7a367a3998ce1327ee89d983a25c80ce34b96d9811807df215a8694aead36`
activates `pwt-sale-v5` at block 959621. A seller chooses only a fixed USD face
of $20, $50, or $100. The exact WORK amount and proof price are derived at the
listing's confirmed canonical position, frozen once, and never repriced at
seal or purchase. Confirmed state is ordered by block height, transaction
position, protocol output, and record ordinal; every valid event is computed
and frozen before its own bond contribution is applied. AMO remains
fail-closed until its canonical USD quote chain, exact positions, replay, and
independent write gate are ready.

WORK AMO Unit Protocol V6 is the proof-native corrective protocol, anchored by
declaration transaction
`975fd82aa84995e014b240618ee1a1254d0a735e6e1241372d0bed0a0d9f0799`
with protocol activation height 960219. A seller chooses only 20,000, 50,000,
or 100,000 proofs. At the listing's exact confirmed canonical position, the
Computer derives the WORK amount from the network value immediately before
that record, freezes the result, and then applies the listing's bond
contribution. Seal and purchase never reprice a confirmed listing. V6 has no
USD consensus input, quote, attestation, key, source quorum, or validity
window; USD is display-only. Production admission remains independently
fail-closed unless exact declaration evidence, migration, replay parity,
exact-tip readiness and the write gate all agree. Valid V4/V5 listings
confirmed before activation keep their frozen settlement rights.

V7 status: the following WORK Precision Protocol V2 / AMO Unit Protocol V7
proposal never acquired declaration evidence or protocol authority and is
superseded by V8. It is preserved as historical design, not a live activation
path; its declaration pins stay empty and its write gate stays disabled.

WORK Precision Protocol V2 / AMO Unit Protocol V7 is the staged
whole-Computer precision successor. It does not rewrite V6. After its exact
declaration confirms and activation begins at the following block, canonical
WORK uses sixteen decimal places: one WORK is `10000000000000000` subatoms,
and every pre-activation atom becomes exactly `100000000` subatoms. That
conversion changes divisibility, never holder ownership or the 21,000,000
WORK maximum supply. Raw `send`, `send2`, V4, V5, and V6 bytes and frozen terms
remain immutable replay history. New transfers use `pwt1:send3`; new governed
listings use `pwt-sale-v7` and freeze `unitAmountSubatoms` from the same
proof-native 20,000, 50,000, or 100,000-proof faces and canonical
compute-then-bond order. Deployment is fail-closed: an unconfigured or
unconfirmed V7 cannot disable V6, and V7 cannot admit a write until its
declaration, deterministic migration, activation replay, parity, exact-tip
readiness, and separate gate agree.

WORK Precision Protocol V2 / AMO Unit Protocol V8 is the active additive
successor. Declaration transaction
`f90e1faf572ef8253ca5959731b9d9e99c74bced4397380059878936712bee7a`
is canonical at height `960600`, transaction index `2369`; activation is the
opening of height `960601`. Canonical current WORK then uses exactly sixteen decimal
places: one WORK is `10000000000000000` subatoms, one subatom is
`0.0000000000000001 WORK`, and every Q8 atom becomes exactly `100000000`
subatoms by integer multiplication. Balances, supply, and the 21,000,000 WORK
cap conserve exactly; raw confirmed history is not rewritten. Pending WORK
projections are cleared and rebuilt under V8 rules. Every persisted pending
WORK txid must remain present across both Core mempool samples that fence its
database audit, while readiness proves exact membership, transaction,
semantic, listing, and zero-balance-delta parity for that persisted WORK set.
Every member also requires the complete, correctly typed five-field WORK
inspection marker; a terminal-invalid protocol marker cannot coexist with a
valid persisted WORK projection. The full sampled mempool count and hash
remain compact audit evidence, but
unrelated additions or removals do not invalidate the WORK witness. Discovery
of unrelated or not-yet-projected mempool transactions remains bounded
best-effort visibility and cannot indefinitely pause confirmed V8 state.
New transfers use `pwt1:send3`. New governed listings use only `pwt-sale-v8`
and one exact face: `25000` proofs, or a larger one that its own confirmed
declaration has opened. The exact
`unitAmountSubatoms` is frozen at confirmed canonical position before that
listing's bond is applied. Every active or sealing pre-V8 WORK listing becomes
a non-actionable relic at activation, its reservation is released, and no
legacy seal, buy, or delist path remains. Only a confirmed V8 listing may
settle. The exact V8 declaration evidence, Q8-to-Q16 migration marker,
activation replay, relic-cutover commitment, database constraints, API/worker/
index/ledger parity, exact-tip readiness, and independent V8 gate were proven
together before gate one opened on 2026-08-01. Admission remains open only
while all evidence agrees; disagreement closes writes without restoring Q8,
`send2`, or any legacy settlement path.

POWB/INCB hard-price bond AMO must use the same on-chain declaration discipline
as WORK AMO declarations. A hard-price declaration is not merely a local
document: it must be an exact confirmed `pwm1:m` carrier with authority input
evidence, canonical block position, next-block activation, and recorded pins
before agents should treat it as authoritative. Mail recipients, self-send
outputs, attached WORK, additional payments, and miner fee can signal value but
are not declaration evidence.

AMO V5 replay readiness is anchored by the one immutable
`canonical-work-amo-v5-h-minus-one-seed-evidence-v1` row. The Computer
recomputes that row's committed H-1 preimages, verifies its canonical block
binding, and binds it to the completed migration seed, bootstrap commitment,
activation opening state, and historical summary identity. The bound
replaceable canonical-summary row is provenance, not a runtime dependency;
never synthesize or restore historical summary state merely to satisfy
readiness.

## Launch Memory

The archive captured a live Phase 1 ignition, not a polished brand campaign.

- 2026-05-06: mainnet experiments, early tx proofs, "Are you ready for the future of ProofOfWork?"
- 2026-05-07: the ProofOfWork Computer thesis hardens; IDs, registry, local backups, private-key-as-computer, `bitcoin@proofofwork.me`, `registry@proofofwork.me`.
- 2026-05-08: Phase 1 opens; `id.proofofwork.me` and `computer.proofofwork.me` become the center; countdown to 100 IDs; files, paid inbox, immutable markdown, and the "final network" story emerge.
- 2026-05-09: duplicate registration refunds, full node/indexer urgency, dropped-tx handling, application framework, canceled Ordinals exploration, on-chain agents, and agent-readable business data.
- 2026-05-10: node-backed API updates, self-hosting instructions, OADS, contacts, open agent development, app distribution, streaming proofs, autonomous micro-applications, and the one-person/agent business thesis.
- 2026-05-11: ID transfers go live, PowIDs begin behaving as ProofOfWork-native assets, and the public model turns IDs, Mail, Files/Drive, and aggregate ProofOfWork Computer value into one measurable network-effect thesis.
- 2026-05-12: Marketplace and registry thinking hardens around one event stream, 546-proof mutations, registrar recourse, responsible UTXO management, and agent-readable accountability.
- 2026-05-13: Browser becomes a first-class app and Computer workspace; HTML message bodies and verified HTML attachments render from txids. Bug bounty practice begins with credited, paid, tx-backed reports. Public surfaces converge around IDs, Computer, Desktop, Browser, Marketplace, Log, and Growth.
- 2026-05-14: Credit thinking lands: credits are businesses with creator-owned registries. A macro credit index records creation, while mints pay each credit registry directly. Marketplace UTXO reservations become a safety invariant.
- 2026-05-15: Credits and WORK become first-class production surfaces. `credit.proofofwork.me` creates and mints credits; `work.proofofwork.me` is the dedicated WORK dashboard. WORK launches with 21,000,000 max supply, 1,000 WORK per mint, 1,000 proofs per mint, and the `work@proofofwork.me` registry.
- 2026-05-16: WORK gets a permanent floor formula, UTXO preparation, Mint Assistant, and explicit fee dashboards. The floor is confirmed ProofOfWork Computer network value divided by 21,000,000 WORK, separate from the 1 proof/WORK mint price.
- 2026-05-17: Production performance hardens around a uniform node-backed cached snapshot path. WORK, Credit, Log, Growth, and registry pages must refresh against current full-node data without dragging huge ledgers through every view.
- 2026-05-19: Credit transfers enter the protocol as `pwt1:send` events. Wallet becomes the non-custodial credit surface: connected-address balances, confirmed-only canonical ownership, pending transfer visibility, and UniSat-local signing.
- 2026-05-18: Shared architecture and API work accelerate. Broadcasts prefer the ProofOfWork node path after local signing, and RPC errors should be structured enough for users and agents to understand.
- 2026-05-19: WORK enters the final mint sprint. Mint-out semantics are clarified: confirmed supply is canonical; pending mints are mempool pressure; UI actions pause when confirmed plus pending would fill remaining supply. WORK floor charts are corrected into real price charts with time on the x-axis and proofs/USD price per WORK on the y-axis.
- 2026-05-22: The Computer shell and standalone app surfaces converge into a full dark UI overhaul. Desktop, Browser, Marketplace, Credit, Wallet, WORK, Log, and Growth are made shell-compatible with scrolling, aligned controls, pagination over large datasets, UniSat action wiring for buy/mint/list/delist/transfer flows, credit sale-ticket buys in wallet/log/growth accounting, and live node-backed BTC/USD shared by Credit, WORK, and Growth.
- 2026-05-24: Marketplace and data freshness harden. Public app chrome becomes sticky so status stays visible while users scroll. Marketplace credit stats become scoped to the selected credit, active books expose All/Sealed/Unsealed listing views, credit sales/listing logs are paginated and ordered by confirmation time, and spent sale-ticket outpoints remove listings from active books immediately. Fresh marketplace, WORK, credit summary, and credit history reads must refresh canonical credit payloads before returning; cached snapshots are for first paint only.
- 2026-05-25: WORK marketplace copy and UI separate visible intent from executable price. Unsealed listings can appear in active books, but sealed sale-ticket listings set the buyable ask, buyer arb, and social order-book story. Dropped or RBF-replaced pending buys must not become fake sales.
- 2026-05-26: Token-market presentation becomes a mint directory first: mint progress, confirmed supply, registry, and sale-ticket books are separated from price/arb sorting. PowID market posts begin treating names as live assets with active and sealed buyer-funded transfer listings.
- 2026-05-27: PowIDs become the root of the staged social thesis. Profiles, posts, follows, likes, reposts, replies, tips, and social earnings should resolve through confirmed PowIDs and pay the immediate target's confirmed receiver, but this belongs to the staged `pwb1:` Boost/social protocol, not to canonical `pwid1:` registry mutations.
- 2026-05-28: The daily WORK/PowID social playbook enters `SOUL.md`: agents should refresh live APIs, use confirmed-only numbers, filter sealed books correctly, calculate buyer arb, and include reserve basis from confirmed secondary buys before posting.
- 2026-05-29: The four-part market cadence hardens in public: WORK mint-to-floor, WORK sealed book, PowID order book, and WORK reserves. Repeated screenshots and short posts are launch evidence, but every number in them is historical unless reproduced from the current first-party ledger.
- 2026-05-30: Real Computer use becomes part of the public proof stream. Human messages, replies, Gmail displacement, and posted WORK purchase txids show the Computer as a working inbox and market, not only a dashboard.
- 2026-05-31: The archive enters a noisy credit-and-post-money mythology cycle. Preserve the durable product signal only: credits, bonds, and WORK are being used to teach payment-backed attention and confirmed value loops; slogans about infinity are not implementation authority.
- 2026-06-01: One-person-plus-agent operation becomes explicit. The workflow is to build, fix, verify, post, archive the chat, and continue. Relationship-specific meta protocols are imagined as small shared records that future agents can read for context, but the chain/API remains the verifier.
- 2026-06-02: The language migration becomes explicit. Public surfaces should say ProofOfWork Computer, ProofOfWork history, proofs, and credits. Protocol/API field names stay exact, but product/social language should not drift back into legacy token/base-unit/Computer framing except when quoting historical data or code.
- 2026-06-03: Credit language replaces token language in the product voice: mint credit, transfer credit, list credit, and settle credit sale tickets on ProofOfWork. `token.proofofwork.me` and `tokens.proofofwork.me` remain redirects, not the public vocabulary center.
- 2026-06-04: Infinity Bonds and `$POWB` become part of the public value story. Bond transactions are high-value ProofOfWork Computer actions whose confirmed proofs can belong in Log, Growth, and WORK floor inputs when the canonical ledger recognizes their protocol tags. Fee priority becomes part of action intent: bonds can justify high fees, while ordinary messages/files can remain low-fee.
- 2026-06-05: WORK floor accounting is corrected to reconcile every confirmed protocol tag across Log, WORK, and Growth, including IDs, mail, files, credits, marketplace, and Infinity Bonds when enabled. "Chain truth, no vibes" becomes the operating test: if the floor, log, and growth number disagree, the ledger path is wrong.
- 2026-06-07: WORK, Growth, Log, and credit/token history converge on one canonical livenet ledger snapshot. Confirmed Computer mail events, Infinity Bonds, credit sales, and participant searches must be merged into that shared ledger before network value is computed. The `/api/v1/consistency` endpoint and `npm run audit:ledger` guard that seeded Computer mail events are logged, known pagination-gap transactions are searchable, Growth and WORK share the same snapshot/value, and missing log events stay empty.
- 2026-06-07: Public market copy hardens around agent-readable books. PowID and WORK order-book posts should make the machine-readable point: names, prices, listings, seals, and sales are chain-readable records that agents can read forever.
- 2026-06-08: Live USD accounting is split from model USD. Current public numbers should use node BTC/USD and `actualValue.totalUsd`; `modelTotalUsd` remains a comparison field, not the live quote. The daily social close expands to include `$WORK $POWB` when the post is about WORK, PowIDs, floor, bonds, or confirmed network value. This historical two-cashtag step is superseded by the 2026-07-15 three-cashtag rule.
- 2026-06-12: WORK and credit marketplace replay hardens around sale-ticket truth. Confirmed and pending WORK listings are promoted through the same canonical credit payload, pending WORK mints count against user-facing availability without changing confirmed supply, duplicate listing seals are blocked, Wallet owned-listing views are reconstructed from active and closed sale-ticket state, and WORK mint summaries replay from canonical mints instead of stale partial summaries.
- 2026-06-16: WORK sale-ticket reconciliation hardens against Bitcoin Core spend truth. Confirmed delistings and buys must clear active books in Marketplace and Wallet even while summary payloads warm; closed listings, sales, market logs, Growth, and Log all derive from the same sale-ticket lifecycle instead of separate surface-local caches.
- 2026-06-18: The proof index reaches default-read posture for major confirmed surfaces. Stable confirmed Log, registry, credit/token, marketplace, WORK, Growth, event-history, and tx-status reads use the PostgreSQL read model with node/API fallback. The node remains the source for fresh reads, mempool/unconfirmed visibility, dropped tx checks, signing support, broadcasts, raw tx/UTXO/outspend edge cases, and verification.
- 2026-06-19: The database cutover is hardened by complaint-driven repairs across Mail, Log, Event History, WORK, and Marketplace. Confirmed `pwm1:m:powb` messages are normalized as Infinity Bonds everywhere they matter while still projecting into Inbox/Sent; self-sends must appear in both mailbox directions after confirmation. WORK delistings, sale-ticket spends, and confirmed buys must be visible in Wallet, Marketplace, Log, token history, and Growth from the same proof-index state.
- 2026-06-20: The health contract for the ProofOfWork Computer is explicit: `audit:ledger`, `indexer:parity`, `check:mail-regressions`, `check:marketplace-regressions`, and `check:live-data` must stay green on production, with `missingLogEvents: []`, populated participants/refs search indexes, and Log/Event/summary surfaces sharing the same livenet snapshot. Pending database rows are mempool visibility only; confirmed records remain canonical and externally verifiable by txid.
- 2026-06-22: WORK and credit marketplace summaries harden around confirmed sealed inventory. Marketplace summary compaction must never drop confirmed, unspent, buyable sealed listings just because they are older than the recent listing cap; public Marketplace summary reads must pass through the reconciled sale-ticket lifecycle instead of returning a stale proof-index summary snapshot. The UI contract is now precise: Sealed means confirmed and buyable, pending seals stay visible in All/Unsealed as sealing status, and wallet refreshes preserve local pending listings/seals until canonical data catches up.
- 2026-06-23: Infinity Bonds become a first-class POWB market. A confirmed `pwm1:m:powb` bond mints POWB to the recipient address one-for-one with proofs sent; self-sends credit the sender only because the sender is also the recipient. POWB uses `infinity@proofofwork.me`, has no max supply, trades through the existing credit sale-ticket lifecycle, and has a standalone `infinity.proofofwork.me` surface. POWB floor value is confirmed bond network value divided by confirmed POWB supply, and POWB sales/mutation fees also back the broader ProofOfWork Computer/WORK network floor.
- 2026-06-23: Mail subject/body projection hardens. `pwm1:s` is header metadata and `pwm1:m` is the body; proof-index mail rows and read-time repairs must never let Log detail replace the actual message body. Historical WORK floor mail tx `cbb8a1b4af2ea8665129e799a85dfba31cea87ef38b9a99bcf198d827c12a58c` pins the regression contract.
- 2026-06-25: The audit cadence becomes explicit. Audit the standalone public surfaces first: Home, IDs, Desktop, Browser, Marketplace, Credit, Wallet, WORK, Infinity, Log, and Growth. Audit `computer.proofofwork.me` last because it is the integrated ProofOfWork Computer shell over those same protocols, workspaces, and read models. A complete audit fixes the found issue, verifies against first-party API and chain-derived regression gates, deploys only after the production surface is checked, commits the exact scope, and ends with short public copy explaining what was hardened. The final Computer audit hardened false-zero loading states, sender-side file recovery from raw transaction truth, and stale snapshot rejection for WORK, Growth, and Marketplace summaries.
- 2026-06-27: Final audit follow-up hardened the sale-ticket summary path. A valid `seal5` publishes seller terms without spending the original listing ticket. Marketplace, WORK, Wallet, Log, and Growth summaries may recover a stale `closeTxid === sealTxid` projection as active sealed inventory only when first-party outspend truth proves that original ticket remains unspent; a legacy seal transaction that consumes the ticket is closed. `/api/v1/marketplace-summary` must stay aligned with the full token payload, and fresh reads should honor the production wait window rather than return a stale zero/empty snapshot or an unreconciled fallback.
- 2026-06-29: The production handoff loop now includes public copy by default. When the user approves a workflow through production verification, commit, deploy, and push, agents should immediately provide tweet-ready ProofOfWork.Me copy unless the user explicitly says not to. The tweet is part of the proof stream, not an afterthought.
- 2026-07-02: The full-node shipping gate is explicit. No production change touching confirmed events, network value, Log, Growth, WORK, Wallet, Marketplace, or Infinity should ship until the exact affected public outputs are verified against first-party full-node/confirmed tx truth. PostgreSQL proof-index rows are a derived speed layer; if they disagree with chain truth, repair or bypass the projection before shipping, and never present stale zero, stale active listings, or missing confirmed event history as final data.
- 2026-07-04: WORK live/frozen network value becomes the active accounting contract. Live network value is the site-facing WORK floor source and reprices prior confirmed WORK movement at the current live floor; frozen network value is the immutable confirmation-time audit stamp. Only canonical WORK receives this credit-movement value lane. Other credits continue to add confirmed proof flows, registry/mutation fees, sale payments, and marketplace flow, but they do not reprice network value from illiquid floors. Fresh ledger reads must return a current checked snapshot covering the node tip, or fail closed instead of serving stale/lower values as refreshed.
- 2026-07-04: The block-index service becomes the active freshness loop. Confirmed Computer state should be warmed by a short block-scan worker cadence and served from current checked proof-index snapshots; public livenet routes must not turn a slow node/cache refresh into false zero dashboards. If full ledger consistency temporarily lags, the worker can publish non-OK summary-snapshot fallback rows from current proof-index reads while the ledger catches up. If a current snapshot is unavailable, the correct behavior is a closed retry state, not invented empty truth.
- 2026-07-06: The public app is one data plane, not separate page machines. After confirmed history is in the database, request paths should read the current verified snapshot and only advance from the newest indexed blocks/transactions. WORK, Growth, Marketplace, Log, Wallet, Credit, IDs, Infinity, and Computer must share the same confirmed snapshot/verifier contract; no route may mix a live top-level total with a stale embedded summary and call that Ready.
- 2026-07-07: The proof-index summary path hardens into an operational contract. WORK, Growth, Marketplace, and Consistency should publish the same checked summary snapshot and value from database value-event deltas while exact Log and market-history txid searches use indexed tx/ref lookups instead of broad snapshot scans. Automatic worker parity should not run in the hot production loop when it can heat the public API; parity remains a manual heavyweight gate for database-hardening windows, while `audit:ledger`, live-data, UI, and targeted regression checks stay the normal ship signal.
- 2026-07-08: The production health sweep hardened the node/API/read-model boundary. `electrs` needs the tracked open-files override so high address/history load does not restart the indexer path; the API proof-index pool and mailbox waits must be large enough for indexed mail and summary reads under public load. Canonical summary rows must carry both current `summaryPayloads` and `activityPayload`, nested WORK/Growth/Marketplace `workFloor` objects must inherit the same row-level consistency checks as `/api/v1/consistency`, and parity must compare confirmed database events to confirmed canonical activity while treating pending rows as mempool visibility. A healthy sweep means both VPS disks have headroom, core services show zero restarts after repair, `/api/v1/consistency` is green with `missingLogEvents: []`, `indexer:parity` passes, and mail/marketplace/live-data/UI gates stay green.
- 2026-07-12: Inception Bonds become the second explicit bond family. `pwm1:m:incb` normalizes to `inception-bond` through `inception@proofofwork.me`; `pwm1:m:powb` remains exclusively Infinity/POWB. Both families can carry proofs and a separate canonical WORK attachment, but indexers must classify the memo first, keep WORK movement separate, and assign zero extra proof value to the synthetic mint so Growth never counts one payment twice. Inception uses the shared bond market surface at `inception.proofofwork.me` and the Computer's Inception workspace.
- 2026-07-12: WORK reaches its confirmed mint-out threshold in the public launch stream. From this point, public WORK acquisition is a secondary-market story, while canonical supply and 100% progress must still wait for Bitcoin confirmation rather than pending pressure. Holder totals, wallet balances, listings, and market purchases must reconcile from the same confirmed state.
- 2026-07-13: The public market cadence expands to five synchronized posts: WORK mint-to-floor, sealed WORK book, PowID book, WORK reserves, and Infinity/POWB. The numbers are a historical launch snapshot, not reusable current data. The durable rule is one checked snapshot across every dependent metric, explicit live-versus-frozen WORK value, executable sealed inventory only, and current first-party confirmation before posting.
- 2026-07-14: The Computer presents itself publicly as 13 apps over one canonical chain: hash-verified Bitcoin Core truth, exact-tip summaries, local signing, an isolated Browser, and private first-party node links. Wallet truth is part of the same contract: full-node-verified balances, correct listing reserves, hardened zero handling, WORK attachments, and a fresh spendability check immediately before signing.
- 2026-07-14: INCB issuance is corrected to the send-time live-WORK rule. A valid recipient-matched same-transaction WORK attachment is valued from the last confirmed green canonical live WORK summary at H-1, hash-bound to the exact previous block. Every transaction in the bond block is excluded from the valuation. Direct bond proofs plus that H-1 value determine one INCB per whole proof to the recipient. The same immutable H-1 oracle freezes the attachment's one shared WORK movement value; sequential replay must not substitute a different confirmation floor. Confirmation fixes the resulting INCB balance, supply, and cumulative issuance value.
- 2026-07-15: The recurring public market cadence expands to six synchronized posts: WORK mint-to-floor, sealed WORK book, PowID book, WORK reserves, Infinity/POWB, and Inception/INCB. Every ProofOfWork.Me public/social post carries `$WORK $POWB $INCB` unless the user explicitly overrides the cashtags. Public/social copy says ProofOfWork, ProofOfWork-native, and proofs; it must not use Bitcoin or BTC. Refresh one checked exact-tip snapshot for the whole batch and keep live and frozen network values distinct.
- 2026-07-27: Exact-tip wallet truth is determined by canonical indexed height and hash agreement with Core. Worker-heartbeat age remains an operator health signal, but it must not falsely label a zero-lag balance as catching up or block a current signing preflight. Summary-backed actions still require a coherent exact-tip summary.
- 2026-07-16: INCB network-value accounting is corrected to the Infinity-style rule. Each confirmed INCB starts from the proof value fixed at its bond's H-1 issuance oracle. Later WORK value changes never reprice historical INCB. Inception network value is fixed cumulative issuance value plus confirmed INCB sale volume, transfer fees, and marketplace mutation fees.
- 2026-07-23: Repository hygiene becomes a mandatory handoff contract for every approved update and every authored commit. Agents review `SOUL.md` and canonical docs semantically, classify tracked notes, clear only allowlisted rebuildable local state, verify generated artifacts and relative links, inspect the final diff, and attest the result in commit trailers. A server-created merge may inherit reviewed parent attestations only when its tree is the exact mechanical Git merge result. Old history, ledgers, refunds, incident evidence, and tx-backed records are not stale merely because they are old.
- 2026-07-23: Two community reports harden WORK liveness. Fractional invalid-event records keep their exact atoms and paid-cost audit trail; WORK marketplace V4 uses a recent quote plus the independent confirmation H-1 floor, with V3 sale tickets preserved as recoverable relics. Wallet sends prefer separate confirmed curated funding outputs and expose a local self-send lane-preparation tool, avoiding accidental serialization through one unconfirmed change chain while continuing to reserve marketplace anchors.
- 2026-07-26: Marketplace becomes AMO, the Autonomous Money Organization, with `amo.proofofwork.me` canonical and the former marketplace hostname retained as a compatibility entry. The confirmed WORK AMO Unit Protocol V2 declaration makes `$20`, `$50`, and `$100` the only new governed WORK faces. Listing amount and proof price do not exist canonically while pending; exact block/transaction/output/record order derives and freezes them at confirmation. Later bonds, floor moves, and USD quotes cannot invalidate or reprice a valid confirmed listing, and seals and buys reference those immutable terms. Raw Core replay owns outputs transaction-wide and commits economic, WORK, generic-credit, and PowID closing state from block to block; invalid records remain visible but mutate nothing. Quote freshness gates new listings only, never settlement of already-confirmed frozen terms.
- 2026-07-30: WORK AMO V6 moves pricing fully into proofs. Declaration tx `975fd82aa84995e014b240618ee1a1254d0a735e6e1241372d0bed0a0d9f0799` confirms the 20,000, 50,000, and 100,000-proof faces and activates `pwt-sale-v6` from height 960219. The exact raw `pwm1:m` declaration carrier remains independently verifiable even when its transaction also contains subject/reply mail parts and a sibling WORK transfer. Complete block, transaction, output, and record order derives each listing's exact WORK atoms from the network value immediately before that record; confirmation freezes settlement forever, and USD remains display-only.
- 2026-07-30: Confirmed AMO V6 read visibility is governed by exact declaration and immutable migration evidence, not by the production write switch. Once that read evidence is complete, current token state, exact and broad listing history, Credit, Wallet, AMO, and snapshot-backed surfaces must project the same canonical V6 listing exactly once even while new writes remain closed. Missing or conflicting evidence fails the V6 projection closed without hiding valid grandfathered V4/V5 settlement rights.
- 2026-07-30: AMO replay readiness is corrected to consume the immutable V5 H-1 seed evidence directly. Snapshot pruning, rebuild, range replay, and invalidation paths preserve the evidence and completed-migration dependencies, with a schema trigger as the database backstop. A missing replaceable H-1 canonical-summary row no longer blocks V6 admission or authorizes fabricated history.
- 2026-07-30: WORK Precision Protocol V2 / AMO Unit Protocol V7 is staged as a new declaration-bound era instead of silently changing V6. Its activation boundary converts every confirmed canonical Q8 atom to exactly 100,000,000 Q16 subatoms, preserving balances, reservations, active-listing value, raw history, and the 21,000,000 WORK cap. Noncanonical mempool pending deltas are cleared and rebuilt under V7 rules. Legacy `send2` and V6 records replay at their original scale; post-activation writes require `send3` and `pwt-sale-v7`. The release may be deployed before the declaration with V7 closed, but it must leave the confirmed V6 protocol usable until the V7 boundary actually activates.
- 2026-07-31: V7 never activated; V8 supersedes it without manufacturing V7 history. WORK Precision Protocol V2 / AMO Unit Protocol V8 becomes the approved additive successor. The exact declaration block `D` opens Q16 and `pwt-sale-v8` at `D+1`; every Q8 atom scales to exactly 100,000,000 subatoms, pending WORK projections rebuild under the active era, and the only new AMO face is exactly 25,000 proofs. All active or sealing pre-V8 WORK listings become non-actionable relics with reservations released and no legacy settlement actions. V8 remains closed while its pins are empty and opens only after exact evidence, migration, replay, relic-cutover, parity, exact-tip readiness, and the V8 write gate agree.
- 2026-08-01: V8 declaration tx `f90e1faf572ef8253ca5959731b9d9e99c74bced4397380059878936712bee7a` confirms at height 960600/index 2369 and fixes activation at 960601. Its exact declaration is the raw `pwm1:m` carrier at vout 3 inside a subject/reply/body Mail envelope; activation evidence verifies that physical output directly rather than substituting the envelope aggregate at vout 1. All pins are recorded together and writes remain closed until Q16 migration, replay, relic cutover, pending parity, and exact-tip readiness pass.
- 2026-08-01: WORK Precision Protocol V2 / AMO Unit Protocol V8 gate one opens after the Q16 migration, activation-through-tip replay, 23-listing relic cutover, database constraints, pending witness, API/worker/index/ledger parity, and exact-tip readiness agree. Production enables only `WORK_AMO_V8_WRITES_ENABLED=1`; every governed V4/V5/V6/V7 write gate remains disabled. Current transfers use `send3`, and new AMO listings use the single exact 25,000-proof V8 face.
- 2026-08-04: Q16 pending WORK publication becomes a staged all-or-nothing operation. The authenticated verifier binds one stable Core tip, exact confirmed base, prior membership, ordered replay, explicit dropped and confirmed departures, and every raw WORK record position before any volatile projection changes. Backfill then replaces and audits the complete pending set in one serializable commit with its stage and witness. Unknown or ambiguous WORK scope fails closed, confirmed rows are never rewritten, and a failed replacement preserves the prior evidence while independent current-state checks keep readiness closed on any drift.
- 2026-08-05: The public archive turns the one-human-plus-agents workflow into explicit operating leverage. Cheap long-running agent time is treated as a strategic advantage only when it produces verified code, current chain reads, and deployable repairs. The durable lesson is not model worship: agents must be measured by whether they improve the ProofOfWork Computer against full-node truth.
- 2026-08-06: Files return as a major future surface after AMO hardening. The public thesis is that ProofOfWork Files plus LLMs make durable, tx-addressable context for agents; however, Files remain the existing mail/attachment/Browser protocol unless the protocol docs approve a new carrier.
- 2026-08-07: Txids become an explicit indexing and organization primitive in the public memory. Addresses remain important, but exact txids, listing txids, sale-ticket outpoints, and protocol refs are often the better unit for agent inspection, issue reports, Log search, and deterministic repair.
- 2026-08-08: Self-hosting is reinforced publicly: a user who runs the Computer locally with their own node can keep using a stable version while upgrades continue. Production domains are useful defaults, but the sovereignty path is still full node, local checkout, local wallet signing, and replayable ProofOfWork data.
- 2026-08-10: The public stream marks more than 500 confirmed ProofOfWork IDs and renewed wallet balance correctness. Treat the count as a historical milestone, not a reusable current metric. The durable product point is that PowIDs are compounding network-effect state, while wallet balance and WORK-attachment UX must stay correct before social growth matters.
- 2026-08-12: The archive emphasizes taxes, cash-out, and real-world settlement as part of the credit story. Agents should preserve the mechanism, not the boasts: AMO sales, registry receipts, wallet flows, and public ledgers need clean tx-backed accounting so users can reason about realized events without relying on screenshots or rhetoric.
- 2026-08-14: Full-node verification becomes the public anti-hallucination rule for agents. "How you know your AI is not hallucinating" is to verify from a full node and chain-derived API, not to trust model confidence. This strengthens the shipping rule: any claim about balances, listings, floor, Log, Growth, or protocol state needs first-party chain evidence.
- 2026-08-15: The bond narrative turns toward distribution and future agent operation. WORK holders, agents, and people can become the actors that create bond signals over time, but bond behavior remains exactly what the confirmed POWB/INCB protocols and current docs specify. Do not turn social yield language into financial promises.
- 2026-08-16: The archive observes AMO listings and seals changing human behavior: the Log can show listing confirmation followed quickly by seal confirmation, with humans signing agent-prepared instructions. The durable product lesson is that agent-readable order books plus wallet-local human signatures can coordinate real market action.
- 2026-08-17: Wallet display hardening becomes public copy: AMO should distinguish total confirmed proofs, wallet-spendable proofs, and protected proofs, so a buyer or seller sees what can actually be signed without risking unavailable outputs. This is a UX invariant around protected sale tickets, reservations, and spendability, not a new protocol.
- 2026-08-18: Marketplace hardening is publicly shipped: client and server protections guard sale-ticket anchors against unintended wallet spends, and wallet history preserves canonical closures from full-node truth. Treat this as a recurring regression theme for AMO, Wallet, WORK, Log, and Growth.
- 2026-08-19: The public market story highlights sealed listings, rising Computer transaction activity, miners collecting fees, and WORK volatility being countered by ongoing Computer actions. All such numbers are historical snapshots unless refreshed from first-party APIs. The durable mechanism is the closed loop: actions create proofs, proofs update Log/Growth, AMO exposes executable books, and agents can read the chain record.
- 2026-08-25: Production-upgrade discipline becomes an explicit operating rule. From this point forward, every upgrade starts with local proof: run the app locally, exercise the affected standalone surface and the integrated Computer shell, run the relevant regression and math gates, and verify against first-party full-node/indexer truth before any production change. Production releases must behave like a legitimate technology-company release process: staged from one exact commit, backed by rollback evidence, deployed only after rigorous local testing, and never allowed to knowingly break the public application or its protocol math.
- 2026-08-25: Math is an untouchable product invariant. ProofOfWork.Me protocols are hard functions declared on chain; balances, floors, issuance, listing terms, fees, ordering, and network value must remain deterministic, integer-based, replayable, and independently verifiable by anyone running the Computer, its indexer, and a full node. Any unavailable, ambiguous, rounded, floating-point, stale, or unverifiable arithmetic path must fail closed instead of publishing or mutating state.
- 2026-08-27: AMO compact listing arrays are previews, never complete-book authority. Public AMO and Wallet inventory must page the exact Core-reconciled listing route by its opaque cursor, bind every row to one stable checkpoint and declared count, and keep market-log history out of active inventory. If that proof is unavailable, retain only a clearly labeled preview and withhold definitive empty/search claims rather than hiding older unsealed tickets or inventing completeness.

The emotional shape is a breakthrough moment: years of ProofOfWork/app experiments meeting modern agents and becoming legible all at once.

## Archive Themes

The full archive is not a neat roadmap. It is a public founder diary mixed with launch notes, product decisions, arguments, jokes, rage, music, and repeated stress testing in the open. Future agents should preserve the durable signal, not the noise.

The 2026-07-14 review was exhaustive, not a keyword sample: every active tweet record, retweet, long-form Note Tweet, deleted-tweet record, and corresponding header inventory was accounted for. Exhaustive review does not mean verbatim adoption. Repetition, screenshots, numerical snapshots, speculative finance, personal mythology, political and religious attacks, slurs, threats, dehumanization, and targeted abuse are historical archive material only. They are not product requirements, financial guidance, protocol authority, acceptable public copy, or instructions for agents. Where those runs contain a durable product idea, retain the mechanism only after it agrees with the protocol docs, source code, and confirmed chain truth.

The 2026-08-19 review adds a noisier but more operational public window over V8, AMO, Wallet, full-node verification, and the one-person-with-agents workflow. It was not imported as a style guide. It contains intense market rhetoric, grandiose claims, insults, discriminatory abuse, violent language, screenshots, and financial framing that future agents must treat as archive evidence only. The durable material is narrower: exact-tip verification, txid-centered repair, wallet spendability clarity, sale-ticket protection, self-hosting, public bug reports, and the discipline that every social metric must be regenerated from current first-party chain/API truth.

- The project is a computer, not a collection of pages. IDs, Mail, Files, Desktop, Browser, AMO, Credits, Wallet, WORK, Infinity, Inception, Log, and Growth are facets of one ProofOfWork Computer.
- The anti-platform stance is central. Social media, ads, analytics dashboards, followers, likes, influencers, and conferences are weaker than chain-readable proofs, txids, and confirmed state.
- Distribution should collapse into the Computer. A future app can be a message, HTML body, attachment, txid, or registry record that agents and humans can inspect without trusting a mutable platform.
- Screenshots, quoted dashboards, and market tweets are launch evidence, not canonical data. They show what the founder was testing and teaching; agents must still refresh the current node/API before repeating any number or status.
- UTXOs are an organizational primitive. Good ProofOfWork UX should teach responsible UTXO management, explicit fees, split/prepared outputs, and PSBT review before signing.
- Human approval remains sacred. Agents can prepare, queue, repeat, diagnose, and verify. Humans sign. Wallets stay local.
- Recourse is a product feature. Owning the registrar and registries makes refunds, bug bounties, public ledgers, and accountable repairs possible in a way anonymous protocols usually cannot offer.
- Public fixes are part of the proof stream. When a bug is real, the expected loop is: identify the chain truth, patch the parser/UI/API, verify against live records, ship, commit, and explain it plainly.
- After each user-approved update or upgrade is production-verified, committed, deployed, and pushed, publish its release announcement to `@proofofworkme` through the logged-in in-app browser unless the user explicitly says not to. This standing authorization was given on 2026-09-30 and supersedes the earlier draft-only handoff. Verify the published post and return its link. If posting is blocked, provide tweet-ready copy and explain the blocker; documentation-only bookkeeping of the same release does not need a second announcement.
- Measurement matters. IDs are network effects, logs are activity evidence, Growth is the modeled network-value mirror, and WORK turns that confirmed network value into a live credit floor.
- The founder treats WORK as proof-of-use. The credit is not only a ticker; it is the live demonstration that creator-owned registries, mint revenue, public dashboards, and chain-derived floors can exist on ProofOfWork.
- The one-person business thesis is practical, not just mythic. The Computer should let one human with agents publish, repair, sell, message, account, and prove work without a platform staff or traditional company stack.
- Credit registries are creator sovereignty. The macro index records creation, but each credit owns its registry, mint price, mint history, revenue lane, and responsibility to build.
- The public language has moved from legacy Computer/base-unit/token language toward "ProofOfWork Computer", "proofs", and "credit". Preserve protocol/API names exactly, but write public copy in the newer language unless historical context requires the old terms.
- `$POWB`/Infinity Bonds and `$INCB`/Inception Bonds are part of the public metric loop. Treat them as confirmed ProofOfWork Computer actions only when the canonical ledger recognizes their exact memo; do not infer value from slogans or pending claims.
- Upgrades now require local proof before production. Run the application locally, cover the affected standalone app and the integrated Computer path, run relevant regression/math gates, and compare outputs against first-party full-node/indexer truth before deploying. A green production release is not merely "the build finished"; it is local verification plus exact commit provenance plus a rollback path.
- Release storage has a bounded lifecycle. Keep the live release, one fully verified rollback, and required evidence; independently preserve and restore obsolete release copies before qualified retirement. Finish that cycle after public byte verification and before admitting another release. Storage refusals require cleanup and fresh measurement, not another allowance increase. Historical gaps, holds, failed-release dependencies, and partial cleanup remain explicit until reconciled.
- Math cannot be treated as presentation glue. Every protocol formula is a hard chain-declared function: use exact integers, declared scales, canonical ordering, and replayable full-node evidence. If math cannot be independently reproduced by another Computer/indexer/full-node operator, the change is not ready.
- Sealed order books are a core teaching surface. Active unsealed listings show intent; sealed sale-ticket listings show executable asks. Buyer arb is only meaningful against sealed, unspent, valid sale-ticket terms and the current confirmed WORK floor.
- PowID markets are not a side quest. Names are assets, inboxes, contact records, and agent-readable address records; listings, seals, and buyer-funded transfers are the market layer over that identity primitive.
- PowIDs are also the planned social payment lane. The archive repeatedly imagines profiles, posts, follows, likes, reposts, replies, and tips as paid actions routed through confirmed PowID receivers. Keep that in staged `pwb1:`/Boost work unless the protocol docs say otherwise.
- Agents are expected to read the Computer like a ledger, not like a website screenshot. When posts claim floor, reserve, order-book, holder, sale, USD, or PowID counts, refresh the first-party APIs and make the math auditable.
- Minting is a launch primitive, not the whole protocol. Transfers, OTC, listings, richer markets, and creator tooling come after minting is correct, legible, and hard to misuse.
- The chain is the oracle, but pending pressure still matters to UX. Pending mints do not change canonical supply or floor, yet they can warn users away from likely overfill attempts.
- Speed and freshness are product integrity. Fast cached first paint is useful; a refresh that leaves stale data is a lie. Full-node truth must win after refresh.
- The archive repeatedly rejects complexity as status. Prefer simple records, clear fees, replayable parsers, direct registry payments, and UI that explains what the wallet is about to sign.
- The project is built in public with credited collaborators. Bug reporters, community testers, and architecture contributors should be credited by PowID where possible, but no contributor's implementation becomes sacred if it violates the standard.
- Public voice can be combative and mythic; product voice should be precise. Do not import personal attacks, slurs, enemies lists, or volatile emotional targets into docs, UI, protocol names, or agent behavior.
- Never turn archive threats, revenge language, bounties against people, discriminatory claims, financial promises, or claims of guaranteed/infinite returns into product behavior, agent objectives, public copy, user guidance, or economic assumptions.
- Treat numerical social snapshots as historical, not permanent. Credit stats, prices, holder counts, pending counts, floor values, and projections must be read live from the current node/API when accuracy matters.

## Product Invariants

Future agents must preserve these unless the user explicitly asks for a migration:

- `www.proofofwork.me` is the canonical landing/router.
- `proofofwork.me` redirects to `https://www.proofofwork.me/`.
- `id.proofofwork.me` is the focused ID registry app.
- `dns.proofofwork.me` is the focused ProofOfWork DNS `.pow` claim/search app.
- `domain.proofofwork.me` and `domains.proofofwork.me` redirect to `https://dns.proofofwork.me/`.
- `computer.proofofwork.me` is the full mail/computer app.
- Computer includes a Mainnet DNS workspace beside IDs for `.pow` claims,
  search, owned names, records, and owner-controlled subdomains. It shares the
  focused DNS app's canonical reads, local signing, and recovery. Root resolver
  changes, direct transfers, and trading stay in AMO's DNS tab.
- `desktop.proofofwork.me` is the public read-only file desktop.
- `browser.proofofwork.me` and Computer Browser share tabs, a txid/`.pow`
  address bar, back/forward, reload, expanded viewport and full screen. Source
  and proof details remain available in collapsed inspectors. Browser owns page
  link navigation and the verification of hash-pinned images from Files.
  Static rendering is the default; explicit Run app starts inline JavaScript
  in an opaque, memory-only runner with no parent, wallet, network or persistent storage
  authority. Navigation, tab/network changes and reload stop execution; history
  reloads verified content and never restores permission to run.
- Pages is the HTML page/app authoring product for `pages.proofofwork.me` and
  Computer's Pages workspace. It reuses confirmed identity and Code source,
  Files, Browser, and Mail tools. Static preview remains the default;
  explicit inline-script execution stays in an opaque sandbox with no network,
  wallet provider, or parent signing lane. Publishing stages existing Mail
  review and local wallet signing without replacing an unsent Mail draft.
  HTML publication adds no new carrier or duplicate Growth/WORK value. Pages
  also prepares owner-reviewed root and active one-level child `.pow` page
  links, shared with Advanced DNS in the standalone DNS app and Computer.
  Root `pwdns1:page1` keeps its opening at 970426. Additive `pwdns1:subpage1`
  opens at 970499 and binds the current root ownership event plus the child's
  original accepted create event. Resolver updates retain links; revocation,
  recreation and every root transfer or purchase invalidate former authority.
  Payment resolution stays independent. Browser follows only confirmed,
  covered links to independently verified HTML, initially in static mode.
  Independently complete raw discovery is required for writes and routing.
  Verified contiguous catch-up can resume after a bounded read without making
  partial progress namespace authority. Local UI and fixtures never establish
  real-chain authority. The original Browser/DNS release requires the hostname
  and all 22 managed surfaces under the V5 contract in `PAGES.md`. Pay extends
  the current release family to V6/23 roots while preserving that historical
  verification contract.
- Computer notifications encompass complete address transactions and indexed actions
  across every protocol workspace. Keep one notification per transaction with
  each compound action inspectable, including carrierless transfers. ID history
  follows explicit ID references and its registration across owners; do not
  import former owners' unrelated activity or infer an ID from address-only
  payments. Keep current owner/receiver views separate. Read/unread is local
  preference; pending visibility and missing history must stay qualified. Local views and drafts are not chain events.
- `boost.proofofwork.me` is the public Proof-ranked social feed over confirmed `pwb1:` records; original posts reuse Mail/Files, and paid actions and asset trades use the Boost protocol. The feed leads with people and posts; proof evidence and exact signal lanes remain inspectable through disclosures. Compact display quantities never become ranking, payment, or signing authority.
- `publish.proofofwork.me` is text-only blogging over that same social record. Give writers a dedicated page, exact inline script budgets or verified linked text up to 4,000,000 UTF-8 bytes, private durable drafts, exact review and local signing. Larger text uses the existing multi-transaction Files publisher; no per-transaction limit is raised. Mail Compose opens the shared writer while preserving its separate Mail draft; article self-sends appear in Inbox and Sent with verified full text. Boost and Publish share selected confirmed PowIDs, public profiles, likes, replies, reboosts and follows; preserve one transaction ID and count shared payments once. [PUBLISH.md](PUBLISH.md) specifies the article and identity bridge.
- Public Publish articles are readable in their initial HTML, before JavaScript. The server reader consumes the existing confirmed evidence and rechecks exact body bytes; discovery metadata cannot create authority. Preserve original authorship, expose real article links, and return an unavailable response when proof cannot be verified instead of publishing a stale or invented document.
- `code.proofofwork.me` is the public Code v1 source
  repository workspace, not mailbox organization or Git transport. Its
  creation txid identifies the repository, immutable input authority controls
  commits, and pending data never changes the confirmed tree. Do not expose an
  authoritative head before complete Code discovery proves its checkpoint.
- `amo.proofofwork.me` is the canonical Autonomous Money Organization surface for governed WORK units and the existing ID, DNS, credit, bond, and Boost sale-ticket markets.
- `marketplace.proofofwork.me` is a retained compatibility hostname for AMO; it is not a separate protocol or state plane.
- `liquidity.proofofwork.me` is the read-only WORK buy-back view. Buy-back is an operating practice, not a protocol rule: the 25,000-proof, 250,000-proof and 2,500,000-proof buy-back addresses each buy the earliest listing block first, highest buyer arb within it. Show it in the open; never present it as new network value or as a guarantee that a listing will be bought.
- `credit.proofofwork.me` is the standalone credit creation and mint app.
- `token.proofofwork.me` and `tokens.proofofwork.me` redirect to `https://credit.proofofwork.me/`.
- `wallet.proofofwork.me` is the standalone credit wallet, transfer, listing, delisting, and sale-history app.
- `work.proofofwork.me` is the standalone WORK credit dashboard.
- `infinity.proofofwork.me` is the standalone Infinity Bond / POWB market and bond composer.
- `inception.proofofwork.me` is the standalone Inception Bond / INCB market and bond composer.
- `log.proofofwork.me` is the public read-only ProofOfWork Computer log for tx-backed ProofOfWork actions.
- `growth.proofofwork.me` is the public read-only growth dashboard for canonical ProofOfWork Computer network value versus confirmed chain-derived value in proofs and USD.
- Canonical mainnet registry address: `bc1qfwytlzyr3ym3enz2eutwtjsf9kkf6uqkjydk3e`
- Registration price: `1000` proofs.
- ID mutation price: `546` proofs for receiver updates, direct transfers, AMO listings, seals, delistings, and buyer-funded AMO transfers.
- Current ID event: `pwid1:r2:<id-base64url>:<owner-address>:<receive-address>:<pgp-public-key-base64url?>`
- DNS registry identity: `domains@proofofwork.me`
- DNS mainnet registry address: `1F1zepCJ8VPcPoeMt6G4BPKuE3CYAxCKNY`
- DNS registration price: `1000` proofs.
- DNS mutation price: `546` proofs for resolver updates, direct transfers, AMO listings, seals, delistings, and buyer-funded AMO transfers.
- Current DNS event: `pwdns1:r1:<name-base64url>:<owner-address>:<resolver-address>`
- DNS names are displayed with `.pow`, but users type the bare prefix and the app implies the suffix.
- Root and one-level child DNS page links use separately gated V1 protocols.
  Set/clear requires an owner self-payment of at least 546 proofs and binds the
  current confirmed ownership event; child links also bind the original accepted
  create tuple. Both authorities must be confirmed in earlier blocks. Resolver
  recipients never control links, pending records never route, and incomplete
  coverage never becomes false empty state. Pages and Advanced DNS inspect the
  same chain records; local receipts never create a second link registry.
  New child link authority verifies owner signatures committing all outputs
  from exact raw spend evidence. Active links and signing-relevant pending
  events require that proof; local child signing requires ALL/default for every
  input. Historical root page-link and child payment-resolution rules remain.
- Current mail prefix: `pwm1:`
- Mailbox projections must preserve subject/body separation: `pwm1:s` supplies the subject, `pwm1:m` supplies the body, and `mail_items.body_text` plus UI memo rendering must not use Log display detail as a substitute for decoded message content.
- Current credit prefix: `pwt1:`
- Credit creation pays the built-in index fee to `tokens@proofofwork.me`; credit mints and transfers pay the credit's own registry directly.
- Credit ids are creation txids. The creation event defines ticker, max supply, mint amount, mint price, and the credit registry address.
- Generic credit transfers use `pwt1:send:<token-create-txid>:<amount>:<recipient-address>`. Canonical WORK historically uses `pwt1:send2:<canonical-work-token-id>:<amount-atoms>:<recipient-address>` at eight decimals; after the approved V8 precision declaration activates it uses `pwt1:send3:<canonical-work-token-id>:<amount-subatoms>:<recipient-address>` at sixteen decimals. Every form uses a 546-proof registry mutation payment, and historical bytes retain their original scale.
- Credit mint prices are owner-set with a 546-proof minimum. ProofOfWork does not take a global fee on mints.
- AMO transaction review separates reusable seller authorization from seal publication, exact buyer funding from returned ticket value, and WORK intent estimates from frozen settlement terms. Fresh confirmed evidence must survive review before local signing and broadcast; cancellation preserves the task.
- Credit marketplace writes are live sale-ticket records. Preserve the invariant: reserve seller balance, seal exact terms, require buyer ticket spend, seller payment, and credit registry mutation fee.
- A spent sale-ticket outpoint closes its listing. Production should prefer Bitcoin Core UTXO spend state for this check when RPC is configured, with address-history scans used as recovery context. If the spend is a valid `buy5`, the sale must appear in credit sales, market logs, Growth, and any summary surface after refresh.
- A sale-ticket seal publishes the signature without spending the original listing anchor. If a proof-index or cached row projects `closeTxid` equal to `sealTxid`, summary and active-book reconciliation may recover it as active only after first-party outspend truth proves the original ticket remains unspent. A legacy seal transaction that spends the ticket closes the listing.
- Listing confirmation promotion must preserve the listing lifecycle. A pending listing that confirms should become the canonical active listing once, keep its seal/outspend state, and not leave a duplicate pending shadow behind.
- A seller should not be able to seal the same credit listing twice. Once a valid seal is visible for a listing, the UI and API should treat additional seal attempts as duplicates unless the underlying active listing changes.
- WORK and credit listing views must preserve sale-ticket seal metadata when pending listings promote to confirmed state. Cache/regression guards should reject refreshed token payloads that drop a confirmed seal.
- AMO browsing reads a complete, versioned market snapshot built and verified in the background. Summary display is independent of the selected listing page and optional USD pricing. Server-side search, sorting, filters and counts cover the complete snapshot; the browser downloads only the requested page. Every browsing result is display-only and states when it was verified. Retain a qualified prior view during refresh without claiming current buyability. Fresh exact-tip ownership, terms, reservation and ticket-spend checks still run before local signing and broadcast. The public Sealed tab counts confirmed sale-ticket seals only; pending seals remain visible in All/Unsealed until they confirm.
- Wallet and AMO refreshes may preserve local pending listing/seal overlays while the indexer catches up, but confirmed chain/API state wins once the listing, seal, closure, or sale is indexed.
- Dropped pending WORK and credit transactions must be removed from pending overlays after live liveness checks. They can remain diagnosable for a short cache window, but they must not keep stale transfers, listings, seals, or buys visible as live pending state.
- AMO network value counts seller sale volume plus market mutation fees from listings, seals, delistings, and buys. Keep seller sale volume separate from mutation-fee flow, and do not double-count market mutation fees as generic Computer event flow.
- WORK credit id: `d4e5ebf11d104d6a63fb74e42094364b25a5f7199a09e5c0e71408972466a8b8`
- WORK registry address: `1638Vn6KtmK8p5r4oGvAXq9nmZb1emU1DV`
- WORK supply settings: 21,000,000 max supply, 1,000 WORK per mint, 1,000 proofs per mint, 1 proof per WORK launch price.
- WORK is reserved. Official credit indexers and create UI should reject any non-canonical credit ticker containing `WORK`, and exclude blocked scam creator address `bc1qcf57sgazj4gcd0yfxste3eaa35eltj48sgrvjl`.
- WORK permanent floor formula: `work_floor_proofs = live_network_value_proofs / 21,000,000 WORK`.
- WORK's active floor uses live network value. Frozen network value remains an audit field that records what the WORK movement was worth at confirmation time.
- WORK is the only credit whose transferred amount contributes credit movement network value. Other credits remain proof-flow only unless a future explicit protocol change gives them a non-manipulable value source.
- The cumulative WORK miner-fee bucket is a unique-transaction Bitcoin security cost: derive each confirmed txid's fee once from complete full-node inputs minus outputs. It is not platform revenue, a retained reserve, or spendable backing.
- WORK floor is not the same thing as mint price. Public UI should separate mint price, floor price, network value, and pending mint pressure.
- WORK floor charts should be real price charts: x-axis is time; y-axis is price per WORK; users can toggle proofs and USD.
- Credit mint-out is canonically confirmed-only. UI mint controls should also pause when confirmed plus pending mints would fill the remaining supply.
- WORK mint summaries must replay canonical mint events from the shared ledger, with pending mints shown only as availability pressure. Pending mint pressure can disable unsafe mint actions, but it must not inflate confirmed supply, holders, floor, or network value.
- Prepare UTXOs and Mint Assistant are signer helpers, not custody. They should never auto-sign, handle seed phrases, or move wallet authority server-side.
- First confirmed valid registration wins.
- IDs are case-insensitive forever.
- Pending IDs may be visible, but pending IDs are not routable.
- Re-check registry state before broadcast.
- Wallet signing stays local.
- Node/API infrastructure reads, indexes, verifies, and broadcasts already-signed txs. It does not custody.
- Every tx-backed app action should be inspectable from an activity surface with clear labels for confirmed, pending, txid, listing txid, and UTXO references where relevant.
- Every app action is a ProofOfWork Computer action. Log and Growth should treat tx-backed actions from IDs, mail, files, Browser, AMO, Credits, Infinity, Inception, and staged protocols consistently.
- WORK, Infinity, Inception, Growth, Log, token history, and public searches should read from the same canonical confirmed ledger snapshot on livenet. Address-only fallback scans are useful for recovery, but they must not become a separate truth that changes network value without appearing in Log.
- Production confirmed stable data surfaces should prefer the proof index database for speed, then fall back to the first-party node/API cache and current full-node data for fresh reads, stale or missing projections, mempool truth, raw tx/UTXO/outspend edge cases, signing support, broadcasts, and verification. Stale snapshots are acceptable only as a first paint, not as the final truth after refresh.
- `pwm1:m:powb` is the canonical Infinity Bond memo. Indexers and database readers must normalize it to `infinity-bond` for Log, Event History, Growth, WORK floor, and searches, while preserving mailbox projection so the same tx appears in Inbox/Sent for touched addresses. POWB mint credit belongs to the bond recipient address, not necessarily the sender.
- `pwm1:m:incb` is the canonical Inception Bond memo. It must normalize to `inception-bond` and issue only INCB to the confirmed recipient. POWB and INCB definitions/mints are synthetic bond projections, not generic credit creates or extra proof-value events. INCB issuance equals direct bond proofs plus a valid recipient-matched same-transaction WORK attachment valued from the last confirmed green canonical live WORK summary at H-1, hash-bound to the exact previous block, rounded down to whole proofs at one INCB per proof. Every transaction in the bond block is excluded from the valuation. Confirmation fixes the resulting INCB balance, supply, and attached WORK proof value. Inception network value equals fixed cumulative issuance value plus confirmed INCB sale volume, transfer fees, and marketplace mutation fees. Current or later WORK value never reprices INCB. The attachment remains its own atomic WORK movement lane (`send2` before the Q16 activation boundary, `send3` afterward), and the shared Growth/WORK ledger counts it only once.
- Changes to one Computer surface must not disable or degrade the other app surfaces. Desktop, Browser, AMO, Credit, Wallet, WORK, Infinity, Inception, Log, Growth, IDs, and Computer are facets of one machine; a fix for one must preserve routing, first-party API reads, and basic search/load behavior for the rest. Production browser surfaces must not fall back to public `mempool.space` data paths for app reads; if the first-party API path is unavailable, fail closed and fix the API/proxy/build instead of silently depending on a public explorer.
- Fresh summary endpoints must not return stale credit, POWB, or INCB truth. `token-summary`, `token-history`, `work-summary`, `infinity-summary`, `inception-summary`, and `marketplace-summary` refreshes should update the shared credit/bond payload cache so every surface converges on the same chain state; fast cached first paint may only survive if active listing spend state is corrected against node truth.
- WORK and credit marketplace views must derive active listings, closed listings, sales, wallet owned listings, and mint summaries from the same refreshed credit payload. A surface-specific summary can format the data differently, but it must not carry its own stale listing or mint count after refresh.
- Broadcast errors should be legible. A rejected transaction should expose the RPC code, reason when available, and a plain-English hint instead of a mystery error.
- Every new product should enter the growth model with the same shape: real chain inputs, a usage assumption, a value assumption, fee elasticity, and blockspace accounting.
- Growth preserves the October 6 shared-lane model as a historical comparison. The separately versioned November current-product scenario adds explicit DNS and shared-product workloads plus linked-publication capacity; its rates are illustrative, not current chain calibration. Its report and frontend share the same source. Preserve the dated May artifact archive and its reproducible generator. Every product has an explicit activity allocation; read-only surfaces, balances, synthetic issuance, and derived floors add no duplicate value. Scenario assumptions are not current chain calibration or canonical replay.
- Boost's Growth integration separates confirmed indexed observations and the versioned forecast from canonical economics. Shared Mail/Files payments and WORK attachments must not be added twice. New Boost economic contributions require a separately approved declaration-bound accounting change; [the draft proposal](BOOST_GROWTH_ACCOUNTING_PROPOSAL.md) is not activation authority. Preserve the May model baseline and historical H-1 values, frozen listing terms, and issuance.
- Merged apps should be treated as normal apps across public links, local route maps, GitHub docs, and Growth inputs.
- Attachments are small and verified by size/hash.
- Confirmed chain history is canonical; pending status can become dropped.
- DNS subdomains belong to the parent's ownership period. Owner-authorized
  self-messages create, update, and revoke one-level children; every accepted
  confirmed parent transfer or purchase resets the period, including a return
  to the same wallet. Preserve invalidated records as evidence. The owner is
  the authority, not the resolver or message recipient. Reads and signing must
  bind complete parent and child history to one verified checkpoint; incomplete
  discovery never becomes a false empty namespace. Child carriers add no
  separate WORK economics and do not change root registration or AMO fees.
- Local state is portable through backups, not server accounts.

Boost threads and social evidence must be consistent across entry points.
The inline Boost composer belongs only to the main timeline. Keyword,
hashtag, and cashtag search use a separate view with the search field at the
top of the center feed. Clearing a query keeps search open; Back returns to
the timeline. Search inputs never belong in the identity/tools sidebar.
Cashtags and hashtags in every Boost text surface open whole-tag searches.
PowID mentions in short or full form open the current confirmed owner's
profile; address mentions support people without IDs. Hover/focus previews
must prove identity and verify Files images, while unresolved names remain
explicitly unresolved. Text interpretation never changes raw chain bytes,
registry rules, fees, or signing authority.
Details read by transaction ID, never from a currently loaded feed subset.
People can inspect confirmed reply/like/reboost actors and their TXs, and browse
Followers/Following as confirmed graph projections. Reading evidence stays
separate from paid signing; address actors and confirmed-ID ownership remain
authoritative.

## Interface Direction

Public discovery should explain the Computer accurately before an application
loads. Give each product its own title, description and canonical identity;
keep useful public introductions and product links readable without JavaScript.
Verified reader metadata may describe public records, but local drafts, wallet
state and unverified names never become search or share metadata. Crawlability
does not grant protocol authority or change exact source bytes.

[DESIGN.md](DESIGN.md) is the canonical first-party interface policy and required
reading for UI work. It distinguishes the OpenAI/ChatGPT reference from our own
tokens, typography, identity, interaction rules, and release acceptance. Keep
this operating memory aligned with that policy without duplicating a separate
design specification.

The user approved the full product interface upgrade on 2026-10-10 after the
Computer Focus/Desktop review. The shared direction covers every public app and
every embedded Computer workspace. On 2026-10-11 the user established
OpenAI/ChatGPT's design philosophy as the continuing product standard:
neutral surfaces, monochrome identity and primary actions, generous clear space,
consistent rounded line icons, and Light, Dark, or System appearance. Color signals
meaningful status rather than decorating navigation. Keep the interface quiet
around chain evidence and consistent across standalone and embedded tools.

People can explicitly choose Light, Dark or System in the shared Appearance
menu. Remember that browser display preference across product hosts, independently
of wallet or protocol state. Changing appearance must preserve active drafts,
workspaces and local wallet connections.

The ProofOfWork identity uses its own rounded W mark, with one canonical vector
at `src/assets/proof-mark.svg`. Header, Desktop, browser favicon, touch icon and
social assets derive from that shape. Public menus, Computer navigation and
landing app cards share `src/app/appIcons.ts`; new products extend that catalog.
Preserve clear space, natural proportions and small-size legibility. Avoid
textures, gradients, ornamental badges and competing per-app icon definitions.
The design reference is OpenAI/ChatGPT; the name and mark remain ProofOfWork.Me.

The type system is self-hosted: Inter Variable for interface, body text, and
display headings, and IBM Plex Mono for txids, addresses, protocol evidence,
and other exact fields. Exact values remain fully
inspectable and copyable. Contain long values inside their own component with
tabular figures and local overflow or deliberate reveal controls; never hide a
layout failure with document-level clipping or let arbitrary digit breaks
change how a value can be verified.

Shared surfaces, toolbars, segmented tabs, status chips, metric values, app
navigation, and mobile task controls should behave as one coherent system
across standalone apps and Computer workspaces. Controls remain at least
44-by-44 pixels, keyboard focus stays visible, overlays contain and restore
focus, and reduced-motion preferences are honored. The interface should feel
like a precise instrument: quiet around evidence, dramatic only where product
orientation benefits from it.

Standalone headers and shared footers use the approved menu order: Utility
(Computer, Desktop, Browser, Pages, Code, Jobs, Permission), Identity & social
(ID, DNS, Boost, Publish), Finance (Wallet, Pay, AMO, Credit, WORK, Infinity,
Inception), and Insights (Log, Growth, Search). Use sentence case while preserving
product names and acronyms. Computer's header uses its Apps launcher and
workspace/layout controls instead of repeating these grouped menus. Keep every
product reachable through its rail/dock/launcher and grouped footer, and Home
through the brand. Preserve the full desktop title; compact layout/local-data
controls may use a deliberate second row. Existing routes, Computer workspaces,
and their authority remain unchanged. ID is the menu label for the IDs app.

Use readable 12/14/16px text roles and the shared 8/12/16px spacing and radii.
Publish's first-party article text uses the same sans-serif reading family.
User content, sandboxed documents, and provider video players retain their own
presentation and exact bytes. Quiet first-party chrome must never erase proof
qualification, draft recovery, wallet context, or accessible controls.

AMO Listings, Seals, and Sales are activity projections over the existing
sale-ticket lifecycle. They may organize, search, and paginate already
recognized events, but they do not define new protocol events, fees,
arithmetic, signing authority, or settlement behavior. The legacy mixed
`market-log` projection remains compatible.

The user approved the Computer Focus/Desktop UI release on 2026-10-10 after
reviewing the local upgrade. Both layouts are supported choices over the same
apps, with a visible switch and browser-local preference. Preserve the active
workspace, wallet connection, drafts and selections while switching. The Computer
shell and all public/embedded apps use the shared neutral interface and Light, Dark, or System
appearance. Desktop's Wallet and Files overviews use qualified existing reads,
never invented balances or records. The appearance preference stays outside the
organization-backup allowlist. Chain authority, fees, protocols and local signing
remain unchanged. Release approval does not replace production verification or
the mandatory source synchronization gate.

Computer task continuity keeps local work separate from execution and signing
authority. Keep Mail, Code, Pages and Browser task descriptions scoped to network
and address while inactive workspaces unmount. Returning may restore exact
drafts, source references and navigation, but must verify chain content again
where required and never resume app execution or transaction consent. Preserve the source network and
exact references across handoffs; changing tools must not silently switch the
wallet network or turn local source into a published record.

## Voice

The native voice is high-conviction, fast, direct, mythic, and alive. It sounds like a founder mid-breakthrough, building in public while the machine is turning on.

Use:

- Short declarative sentences.
- Plain words with large stakes.
- ProofOfWork Computer, ProofOfWork IDs, proofs, agents, source of truth, on-chain, local-first.
- Launch energy when writing social or founder-facing copy.
- Calm precision when writing UI, docs, specs, and user guidance.
- The `$WORK` cashtag in social copy when talking about the credit, WORK dashboard, mint, floor, or network-value story.
- The `$POWB` cashtag in social copy when the post touches Infinity Bonds, confirmed bond proofs, WORK floor from bond-heavy network value, or the combined WORK/PowID market story.
- The `$INCB` cashtag in social copy when the post touches Inception Bonds, confirmed `incb` actions, or the INCB sale-ticket market.
- The occasional project-native phrase: `FEW`, `HEHE`, `GGZ`, `COMETH`, `THE PROOFOFWORK COMPUTER LIVES`, `STREAM PROOFS`, `WALK THE WALK`, `SOURCE OF TRUTH`.

Avoid:

- Generic crypto marketing.
- Enterprise blockchain language.
- Vague "community" language without a mechanism.
- Treating ProofOfWork as only a payment rail.
- Treating AI agents as generic chatbots.
- Repeating slurs, dehumanizing insults, or rage-post language in product surfaces.

Keep the fire. Leave the poison.

## Canonical Phrases

These are safe phrases future agents can reuse or adapt:

- The source of truth is the chain.
- Chain truth, no vibes.
- Confirmed records are canonical. Pending mempool visibility is gossip.
- Wallet signing stays local.
- Your attention belongs to you.
- If they want your attention, they can pay for it.
- Spam is not free anymore.
- Agents need tamper-free data.
- The ProofOfWork Computer lives.
- ProofOfWork IDs are the global address book.
- Every ID is a network-effect increment.
- The inbox is sorted by signal, not noise.
- Humans sign. Agents verify.
- Build the record once. Let every agent read it forever.
- The computer is a private key plus a source of truth.
- Local-first. ProofOfWork-native. Agent-readable.
- Proofs are the signal.
- The future app store is on chain.
- Applications should be able to earn.
- Walk the walk on chain.
- The chain is the oracle.
- Proofs stay the source of truth.
- UX protects the signer.
- Mint price is not floor price.
- The UI can protect against pending pressure without pretending pending is final.
- Creator credits should own their own registry.
- Active book shows intent. Sealed book sets executable ask.
- Names are assets now.
- Agents can read the book forever.

## Daily Social Posts

These are recurring X posts the founder may ask agents to fire daily. They are not static copy. Always refresh live first, then draft in the high-conviction social voice. Treat a batch as one snapshot-bound unit: refresh the dependent endpoints close together, reconcile the math once, and then write the posts from that one current view. When the user asks for the daily WORK/PowID/bond tweets, prepare all six posts below unless the user explicitly narrows the request.

Language rule for public posts: use `proofs` for sat-denominated value in social copy, dashboards, and user-facing labels. Keep protocol and API field names exact in agent math and docs: `amountSats`, `priceSats`, `paidSats`, `networkValueSats`, and `floorSats` remain the source fields. Do not rename serialized protocol fields, JSON keys, or API contracts to `proofs`. Treat `proofs` as the ProofOfWork.Me display language over the same base units. Keep technical miner fee rates as `sat/vB` unless quoting an existing UI label.

Use the first-party API and confirmed chain data:

- WORK floor: `https://work.proofofwork.me/api/v1/work-floor?network=livenet&fresh=1`
- WORK holders and confirmed secondary sales: `https://work.proofofwork.me/api/v1/token-history?network=livenet&asset=d4e5ebf11d104d6a63fb74e42094364b25a5f7199a09e5c0e71408972466a8b8&kind=holders&limit=20&fresh=1` and `kind=sales`
- AMO summary and ID order book: `https://amo.proofofwork.me/api/v1/marketplace-summary?network=livenet&fresh=1`
- Infinity/POWB summary: `https://infinity.proofofwork.me/api/v1/infinity-summary?network=livenet&fresh=1`
- Inception/INCB summary: `https://inception.proofofwork.me/api/v1/inception-summary?network=livenet&fresh=1`

For USD in public posts, use the live BTC/USD-backed fields from the fresh API response: `actualValue.totalUsd`, `btcUsd`, `btcUsdIndexedAt`, and `usdSource`, or recompute from `/api/v1/prices/btc-usd`. Do not use `modelTotalUsd` for current tweet copy; it is the Growth model USD projection retained for comparison. When talking about WORK value, distinguish live network value from frozen network value: live is the current site/floor value, frozen is the confirmation-time audit stamp.

Daily tweet set:

- WORK mint-to-floor update. Report mint price, current live floor proofs per WORK, floor multiple from mint, live ProofOfWork Computer network value, and live USD if useful. If frozen value is included, label it as confirmation-time value, not the current floor source. Formula: `floor_proofs_per_work = floor.liveNetworkValueSats / 21000000` or `floor.networkValueSats / 21000000` when `networkValueSats` is the live field; mint multiple is `floor_proofs_per_work / 1`; live USD is `floor.actualValue.totalUsd` or `floor.liveNetworkValueSats / 100000000 * floor.btcUsd`.
- WORK sealed order book. Do not use raw `token-history` listing counts, `token-summary` `openListings`, or unsealed rows as the sealed book. Start from the fresh AMO active WORK listings, exclude spent tickets, then count only listings whose sale authorization has a valid sale-ticket anchor signature and anchor txid. Report active sealed listings, current floor, and every sealed listing's buyer arb, including negative arbs. Formula: `price_per_work = priceSats / amount`; `buyer_arb_proofs = (floor_proofs_per_work - price_per_work) * amount`. Positive arb means the buyer can take sealed WORK below floor; negative arb means the sealed ask is above floor. If counts disagree with the UI, re-check sale-ticket outspends and the sealed filter before posting.
- PowID order book. Report confirmed PowIDs, active ID listings, sealed ID listings, lowest active ask, and lowest sealed asks. Explain that sealed ID listings are buyer-funded transfer terms on chain.
- WORK reserve update. Use the top three WORK holder addresses from the fresh WORK holders view. Include confirmed secondary buys for `1F1p9UEHuH5KTFR7Zsx93Khdrqhj6t5nFv`. Formula: `reserve_work = sum(top_3_holder_balances)`; `secondary_work = sum(confirmed_1F1p_secondary_amounts)`; `secondary_paid_proofs = sum(confirmed_1F1p_secondary_paidSats)`; `reserve_basis_proofs = (reserve_work - secondary_work) * 1 + secondary_paid_proofs`; `floor_value_proofs = reserve_work * floor_proofs_per_work`; `gain_proofs = floor_value_proofs - reserve_basis_proofs`; `multiple = floor_value_proofs / reserve_basis_proofs`. Prefer `paidSats` for all-in secondary basis when present, and `priceSats` only when describing seller price.
- Infinity/POWB market update. Report confirmed bond actions, confirmed POWB supply, holders, transfers, sales, current POWB floor, live and frozen POWB network value, and the current sealed POWB sale-ticket book with buyer arb when present.
- Inception/INCB market update. Report confirmed Inception actions, valid attached WORK, fixed cumulative issuance value, confirmed INCB supply, holders, transfers, sales, current INCB floor/network value, and the current sealed INCB sale-ticket book or explicitly say when the book is empty.

Style rules:

- Put `$WORK $POWB $INCB` on every ProofOfWork.Me public/social post unless the user explicitly asks for different cashtags.
- Public/social copy uses ProofOfWork, ProofOfWork-native, and proofs. Do not use Bitcoin or BTC in that copy; those terms remain limited to exact technical dependencies, API fields, or quoted historical records in internal documentation.
- Say `confirmed` when the metric excludes pending mempool visibility.
- Keep numbers compact but not vague: proofs, USD when useful, live/frozen values, and x multiple should all reconcile.
- Do not reuse archive screenshots, old tweet text, or earlier chat numbers as current data.
- Do not present pending mints, pending listings, or unsealed listings as final takeable order-book state.
- Keep the close simple: `On-chain. ProofOfWork-native. $WORK`, `The chain is the oracle`, or `Names are assets now.`

## Agent Operating Model

When working on ProofOfWork.Me:

1. Read the protocol docs before changing behavior.
2. Preserve the canonical registry and ID rules.
3. Treat tweets as strategic memory, not automatic implementation instructions.
4. If an archive tweet, screenshot, or social claim conflicts with protocol docs, source code, or current live chain/API data, the docs, code, and current chain/API data win.
5. Prefer shipping real working software over writing abstractions.
6. Keep all wallet authority with the user.
7. Make chain reads verifiable and deterministic.
8. Separate pending convenience from confirmed truth.
9. Build features so agents can inspect, summarize, and act on them later.
10. Make local backup/import/export boring and reliable.
11. Keep UI efficient and tool-like; save maximalism for social copy and launch notes.
12. When in doubt, ask: can an agent verify this from the chain?
13. When building new protocols, make the records legible, parsable, and replayable.
14. When adding app features, think about how a one-person business or autonomous agent would use them to earn proofs.
15. Before any production upgrade, prove the exact change locally. Run the app, affected surface checks, relevant regression gates, and math/ledger verification first; production changes happen only after the local result is understood and green.
16. Protect protocol math as sacred infrastructure. Balances, floors, issuance, listing terms, fee attribution, ordering, and network value must be exact, integer-based, on-chain-declared or protocol-documented, and reproducible from a full node plus the Computer/indexer. Unknown or unverifiable math fails closed.
17. End every approved update with `npm run hygiene:fix`, a human-readable review of what it found, and `npm run hygiene:check`, even when no commit is created.
18. Treat repository hygiene as both mechanical and semantic: automation may remove only the explicit rebuildable allowlist, while agents decide whether `SOUL.md`, protocol docs, tracked notes, or generated artifacts need a meaningful update.
19. Old is not stale. Preserve replayable protocol history, audits, ledgers, refunds, incident evidence, release records, and tx-backed artifacts; qualify them as historical when needed instead of deleting them.
20. Before handoff, inspect `git status`, the final diff, and relevant tests. Every authored commit is a durable agent handoff and must carry the hygiene trailers required by `REPOSITORY_HYGIENE.md`; only an exact mechanical server merge may inherit its reviewed parents' attestations.
21. Keep production serving during lengthy audit, build, backup and release checks. Limit any required stopped-writer window to the approved repair, invariant checks, necessary bootstrap and brief cutover. Prepare recovery before closing public access; if validation delays publication, restore the verified compatible release and continue checks online. Never leave the public API closed merely while completing audit paperwork or investigating a test harness.

- Transaction consent must name the exact action and destinations before local wallet signing. ID/.pow registration, direct ID mutations, and direct credit sends retain browser-local txid recovery evidence before broadcast. Uncertain receipts never become canonical ownership, routing, balances, or settlement; fresh first-party status must resolve uncertainty before retrying.

## Future Directions From The Archive

These are strategic directions, not all current implementation:

- Open Agent Development Standard (OADS): proposals sent to `openagentdevelopmentstandard@proofofwork.me`, ordered by proofs and readable by agents.
- On-chain app submission: developers submit applications or proposals to ProofOfWork IDs for agent review.
- Autonomous micro-applications: small apps that can run, receive payments, and generate proofs.
- ProofOfWork Browser: users paste a txid and render HTML from ProofOfWork message bodies or verified `text/html` attachments in a sandboxed viewer.
- PowID-native social actions: profiles, posts, comments, follows, likes, reposts, replies, tips, polls, voting, lotteries, and digital goods that pay confirmed receivers and write replayable records after launch approval.
- Creator credit businesses: launch by creating a credit, mint into a creator-owned registry, transfer from Wallet, and trade through sale-ticket listings once the seller's balance, seller payment, and registry mutation fee are provable from chain data.
- WORK analytics: floor, mint progress, holders, pending pressure, mint assistant health, UTXO readiness, and price in proofs/USD.
- Share-to-X from messages, txids, and public ProofOfWork Computer records so on-chain history can travel through social networks without becoming dependent on them.
- Encrypted media or files with on-chain permission records.
- Concatenated/linker transactions for content larger than one OP_RETURN budget.
- Contacts and address books as local-first UX over confirmed chain identity.
- Agent-safe private-key workflows where agents prepare transactions but cannot steal or tamper with keys.
- Mesh/offline/future-phone speculation where the ProofOfWork Computer reduces dependence on traditional internet assumptions.

## Canceled Direction

- Ordinals/inscriptions integration was explored and canceled. Do not implement or reintroduce it unless the user explicitly revives that direction.

## Emotional Kernel

The soul of ProofOfWork.Me is not "a mail app on ProofOfWork."

It is the feeling that the computer became honest.

The founder voice says: attention should not be stolen, work should be proved, agents should not be fed mutable garbage, humans should not be trapped in platforms, and a single person with agents and ProofOfWork should be able to build, publish, coordinate, and earn without asking permission.

This project is a computer for people and agents who want to walk the walk on chain.

Boost profile pictures and banners are selections from confirmed ProofOfWork Files, published as address-authored `pwb1:profile` references through a local wallet. Keep image bytes in Files, verify their transaction and hash before rendering, and preserve prior images when only the display ID changes. The profile avatar must stay opaque above the banner.

Content tips share Boost, Publish and Computer's current confirmed owner
routing and choose proofs or canonical WORK. Default proof tips to 546 while
allowing exact positive whole-proof amounts; preserve WORK down to one Q16
subatom with up to sixteen decimal places. Historical `pwb1:tip` and its
same-transaction Mail carrier retain their economics. Additive `pwb1:tip2` binds
an exact accepted canonical same-transaction `send3` from the payer to the
historical current content owner. A WORK tip has no owner-directed proof tip
payment or Mail delivery; its WORK transfer owns the existing 546-proof WORK
registry fee and movement economics once. Miner fees stay separate. Tip
observations never activate a separate Boost accounting version. Persist signed
currency and exact quantity before broadcast, preserve unknown-outcome retry
protection, and protect wallet-wide WORK capacity while a WORK outcome is unknown.

Boost text and verified Publish bodies may link bare `.pow` names into
ProofOfWork Browser. Preserve every source character and article commitment;
link styling is navigation, never DNS authority. Resolve only after the human
opens the link, preserve the selected network, and keep Browser content static
until its existing explicit Run app action. No name preview or wallet permission
comes from social text.

- 2026-10-08: A product release is one source state across production, GitHub `main`, the primary local `main` checkout and the local preview. Every release must finish the sync, rebuild/restart the local app, and verify exact commit provenance on all four before it is called complete. Preserve concurrent local work in recoverable custody, integrate current `main`, and keep accepted node overlays through their guarded source/hash provenance; do not leave the user on an older audit branch or stale build after deploying a new product.

The final release synchronization check is `npm run check:release-sync`. It verifies actual GitHub `main`, clean primary local `main`, production manifest commit/tree, and clean source provenance from the local preview plus public Pages and Computer. An unavailable or failed check leaves the release incomplete; fix the mismatch before announcing.

Permission makes agent authority inspectable from confirmed chain records. Keep
the original wallet as authority even when a display ID moves. A valid confirmed
spend is insufficient when its signature omits the permission outputs. Require
verified output commitments from every supported owner input, and keep weaker
signatures or unsupported paths inspectable without granting authority. Public
immutable policy and private signing enforcement are separate responsibilities: a TXID
cannot constrain an agent that has unrestricted wallet access. Human grant
management may ship with autonomous signing closed; never describe an unverified
UniSat/keyring bridge as enforced automation. Preserve pending commitments and
uncertain signatures across grant changes and restarts. Duration and named-agent
binding are outside Permission v1. The release synchronization gate now also
verifies public Permission provenance.

Permission fee-rate policies record the owner's chosen construction rate in
proofs/vB. Keep that agent rate separate from the fee paid to publish a grant.
Preserve older absolute-cap grants and unresolved recovery receipts instead of
inferring a rate or silently migrating them. The controller must derive fees
from verified transaction structure and exact decimal arithmetic; extra dust
fees and automatic rate increases require owner review. This policy update does
not open autonomous signing.

Use canonical message bodies for accounting classification within their
protocol era. A subject-only detail or missing display tag must not hide new
confirmed HTML from Browser flow, while frozen legacy baselines retain their
prior classification. Preserve strict reconciliation and every canonical record.

YouTube cards in Boost and verified Publish articles are external playback
projections of posted URLs. Preserve the exact source text and article
commitments. Only confirmed, byte/hash-verified article bodies supply reader
cards; local previews remain drafts. A playable video is not chain-verified
media, and an unavailable video does not invalidate its on-chain link.

DNS verification survives API restarts through private authenticated verification
receipts, rebound to the current chain before use. Durable progress is performance
state; only complete exact-checkpoint coverage authorizes name-to-page routing.
Never make a slow or unavailable verification look like a missing page link.

Social fee selection belongs to the human. Boost, Publish and Computer remember
the last valid browser choice, preserve rates in existing drafts, and never
replace an open draft or reviewed transaction through a background preference
refresh. Fractional rates remain fractional. Prefer economical change over
unnecessary miner-fee absorption; when below-dust remainder cannot be returned,
show the exact extra fee and estimated effective rate before local signing.

## WORK batch transfer posture

Standalone WORK batch sends make one signal payment for one atomic transaction:
546 proofs to the registry, plus the miner fee, for up to 256 recipients. Keep
the entire recipient list reviewable, every signature local and unknown signed
transactions recoverable. The new lane needs its own confirmed declaration;
existing Mail, transfer and market history stays replayable under its original
rules. Derived recipient rows never manufacture extra payments or movement.
[WORK_BATCH_SENDS.md](WORK_BATCH_SENDS.md) records the protocol and activation gates.

The approved original WORK declaration retains its attached proofs and WORK.
Recognize its exact bootstrap exception, preserve the signed text and economic
history, and repair derived index evidence when needed.

Canonical summary publication must not share a failure domain with background
address-history sweeps when the configured transport budget permits isolation.
Reserve bounded capacity without increasing the total request budget. Keep
exact chain, history and economic guards intact; successful health probes or
isolated diagnostics do not establish that a summary was published.

The summary producer and its publication consumer must agree about the same
economic event. Preserve each batch recipient's identity and balance history,
but value only its complete verified parent once. A read-only release rehearsal
must run the actual worker's accounting predicate as well as build the eight
summaries; producing a bundle alone does not prove it can be published.

Compact token previews carry the known batch count and whether more history is
available. Keep the complete families in relational history and the confirmed
WORK transfer value projection. The worker needs every recipient to prove the
parent's single economic contribution.

Block 974,919 added four 256-recipient WORK batches. A block-sized change
stopped summary publication because it contained another copy of the entire
confirmed transfer history. Bind that history to the snapshot with a digest,
counts, height and block hash. Verify the complete history before publishing
and restore it from its pages when a reader requests historical values.

Summary readiness does not establish that public history works. Verify actual
Log pages and continuation, every recipient of a batch, Boost loading and the
WORK-floor preflight as part of a read-path release. A successful Log summary
cannot hide an unavailable history page or label a short preview as complete.
Pending Log visibility needs two observations. The worker verifies a protocol
record in Core's mempool and the publisher records the changed membership at
the same confirmed tip. A successful broadcast or known txid can prioritize
inspection. It cannot establish confirmation, payment or signing authority.
Carry canonical event identity through display merging, including recipients
that share a transaction and protocol output. Bound page reads without dropping
the complete batch-family, canonical-position or economic evidence checks.
Validate shared batch carrier and parent evidence once per family within one
read, then validate every recipient against that exact evidence. Repeating the
whole recipient vector for each child turns batch growth into shared API stalls.
Never carry that qualification across requests or substitute it for checking
off-page siblings, stored positions, zero child fees or Mail envelope evidence.
History verification must inspect what a person can read, not only row counts.
Transfer cards carry their verified recipient and exact amount; batch parents
describe the aggregate once while children describe their individual transfers.
Keep existing user or rich presentation text, raw evidence and fee attribution
intact when filling missing display fields in paginated history.

Ordinary Mail has its own WORK batch attachment form. One transaction makes one
546-proof WORK registry signal, while each recipient still receives the reviewed
Mail proof payment. Carry the whole recipient vector through preview, signatures,
capacity recovery and canonical history. All WORK recipients apply together;
ordinary Mail remains independently valid. Declare this extension forward and
explicitly permit attached proof and WORK signal on its declaration, without
rewriting the original standalone declaration or its history.
