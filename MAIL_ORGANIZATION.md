# Mail Organization

## Pay workspace

Computer `/?folder=pay` and `pay.proofofwork.me` share on-chain invoices and
invoice-linked direct payments. Public invoice and receipt inspection requires
no wallet. Drafts, transaction review and signed-TXID recovery are scoped to
the connected wallet and network. Returning to a task never signs or retries.
The confirmed original invoice fixes its issuer, recipient and exact proofs or
WORK quantity; current ID routing cannot rewrite it. Open, Paid, Cancelled,
pending and unavailable evidence remain distinct. Additional payments remain
inspectable without counting another settlement. See [PAY.md](PAY.md) for the
version-one admission and complete-replay contract. Mail remains the carrier,
and existing Mail/WORK economics are counted once.

## Permission workspace

Computer `/?folder=permission` and `permission.proofofwork.me` share the Permission
grant manager. Drafts and signed transaction recovery are local browser state;
confirmed wallet authority and lifecycle come from complete chain replay. The
workspace checks the connected wallet before local grant signing, preserves
uncertain broadcast receipts, and leaves autonomous signing closed. It never
collects a wallet password. New grant drafts have a separate on-chain agent fee
rate and local publication fee rate, each with shared presets and custom entry.
Legacy drafts and signed recovery receipts retain their original absolute-cap
terms; explicit rate selection upgrades an unsigned task, while unresolved
original receipts retain duplicate protection. See [PERMISSION.md](PERMISSION.md) for the public
schema and [local controller](local/permission-controller/README.md) for protected
credential references and budget accounting.

Notes for mailbox features that make ProofOfWork.Me feel like a normal mail app while respecting ProofOfWork permanence.

## Computer Focus and Desktop layouts

Computer supports both Focus and Desktop through a visible layout switch.
The user approved the UI release on 2026-10-10. The valid browser preference is
stored as `focus` or `desktop` under `proofofwork-me-computer-layout-v1`, with Focus as the first-visit
or unavailable-storage default. Appearance remains browser-local and is outside
the supported organization-backup allowlist; it is not scoped wallet authority,
mailbox organization or protocol state. The shared header offers Light, Dark and System appearance. The browser remembers
the display preference independently of the wallet; System follows the device.
The preference stays outside the organization-backup allowlist.

Focus's app rail and Desktop's dock/launcher reach the same workspaces. Mail
folders, local Contacts, draft handling, transaction recovery and local-data
controls remain separate from app navigation. The launcher finds Computer apps;
its public Search action opens the existing read-only Search workspace. IDs
still provides registration, receiver updates and direct transfers; sale-ticket
trades remain in AMO. Existing shareable workspace routes continue to work.

Changing layout keeps the active workspace mounted, preserving the connected
wallet and network, current draft, selected record, Browser tabs and in-memory
navigation state. It does not submit, sign, broadcast or change a protocol record.
Desktop initially hosts one active real workspace plus Wallet/Files overview
cards. Those cards reuse existing account read evidence, preserve last verified
qualification where applicable, and show disconnected, loading or unavailable
states before claiming balances, file counts or empty collections. They do not
create independent wallet/app sessions or synthetic file records.

Self-contained Computer workspaces own their loading and result notices. The
shell suppresses only its tagged passive entry instruction for Browser, Pages,
Boost, Publish, Search, Code, Jobs and Permission. It also suppresses a tagged
connection instruction after a current wallet connection exists. Read failures,
transaction feedback, evidence links and last-verified qualification remain
visible. Workspaces with their own refresh controls do not expose a shell
Refresh action that does nothing or refreshes a different workspace.

Pages, Code, Jobs and Permission restore verified authorized wallet accounts on
entry. Embedded Code, Jobs and Permission Connect controls delegate to the
Computer session, including approval without an account-change event; they do
not create a second wallet session. Account and network changes invalidate
prepared reviews and keep drafts and recovery scoped to their original wallet.

Pages loads its editor module when the Pages workspace is first opened. The
local loading boundary preserves the existing wallet scope, draft and task
continuity rules; opening other workspaces does not eagerly load that editor.

The shared product interface applies to the shell, every Computer workspace,
and every public app. [DESIGN.md](DESIGN.md) is the canonical policy and required
reading for changes to these surfaces. The user approved this full scope on
2026-10-10. It uses
the OpenAI/ChatGPT design direction established on 2026-10-11: neutral surfaces,
monochrome identity, primary actions and navigation, Inter for UI and headings,
and Light, Dark, or System appearance. Semantic status colors remain distinct.
The shared rounded W vector supplies the brand and favicon; public menus,
Computer's rail/dock/launcher and landing app cards use one line-icon catalog.
It preserves exact proof evidence, keyboard focus, and narrow/short-screen
navigation. The appearance layer does not change read qualification, wallet-scoped
state, transaction review, or signing authority.
The app launcher contains keyboard focus; Escape returns focus to its opener.
Computer's Desktop layout remains separate from the public read-only Desktop
domain and its canonical file rules. The approved release retains the existing
production verification and source synchronization requirements.

## Computer task continuity

The approved task-continuity update applies to Mail, Code, Pages and Browser
inside both Computer layouts. Changing Focus/Desktop still keeps the current
workspace mounted; switching apps unmounts the departing workspace and retains
only its local task description.

The shell keeps routes and a bounded return stack in memory for the current
network and exact connected address, with a separate disconnected scope. The
window's **Back to …** control and native browser history restore a prior task.
Changing address or Computer network starts fresh navigation memory. These
snapshots do not survive a reload, join the organization backup, or establish
chain state; existing Mail, Code and Pages draft storage remains separate.

- Mail retains its folder, sort, custom-folder choice, selected message and
  composer state. Before leaving a connected draft, it saves and reads back the
  exact recipients, subject, body, attachment, reply reference, proof and WORK
  amounts, social mode and fee rate. Returning reads the latest wallet/network
  draft, so a sent or discarded composition cannot reappear from an old snapshot.
  Selecting Mail from another app resumes the last Mail folder.
- Code retains its repository/version/path route, repository search fields and
  editor/source-or-diff view. An editor resumes from its scoped local draft;
  source and the comparison baseline must be verified again. Prepared
  transactions and review consent are not part of the snapshot.
  Repository detail also exposes the saved draft after reload/reconnect.
  Starting another Code action resumes the matching draft or requires an
  explicit discard before replacing it. Failed preparation preserves the draft
  and reveals its error beside Review.
- Pages retains its source-or-preview view, publication format, import fields,
  identity input and DNS link fields. Its existing local draft collection owns
  the active draft and exact HTML. Failed storage that would lose edited source
  blocks leaving the workspace and offers an HTML download for recovery.
- Browser retains its tabs, per-tab history, address-bar text, selected reading
  network, expanded view and unsent template fields. Returning independently
  reloads and verifies the active target when it matches the selected reading
  network; an unsubmitted network change stays ready for View Page. Inactive app frames are destroyed; an earlier Run app choice
  never resumes scripts. Browser reading-network state does not switch the
  Computer wallet network.

Embedded handoffs keep the task inside Computer. **Continue in Pages** on a
verified Code HTML file carries the exact network, repository, confirmed
version, path, SHA-256 and byte size. Pages independently verifies the complete
confirmed tree and source before creating a local draft; a Code commit is not a
published page txid. Browser's **Edit in Pages** carries the source network,
txid and hash and rechecks the bytes on import. Imported transaction provenance
remains labeled as the source's status at import, including local edits.

Pages can open its Code reference, imported source txid or `.pow` name in the
matching embedded workspace, preserving the departing task. A Pages-to-Browser
handoff opens a new local Browser tab; the twelve-tab limit leaves Pages intact
until a tab is closed. Network-mismatched references are refused with a clear
status instead of changing the wallet network. Standalone links retain their
existing destinations and verification.

Unmounted Code, Pages and Browser invalidate unfinished reads and discard
execution or transaction-review permission. The current signing/broadcast operation and draft-preservation
checks may block navigation. Existing signed recovery receipts remain available
under their own rules and require fresh checks; returning never signs, retries
or broadcasts. Pages publication still uses Mail's existing exact review and
must not overwrite an unsent Mail draft. No carrier, fee, registry rule, canonical
record, or accounting contribution changes.

## Computer notifications

Computer's header bell opens address or ID activity across its workspaces. The
inbox uses `GET /api/v1/notifications` with complete verified address and
protocol history.
Mail and Files, Boost and Publish, IDs and DNS, marketplace and credit actions,
Infinity/Inception bonds, Jobs, Permission, Code and Pages share this inbox.
Workspace views such as Wallet, Log, Growth and Search do not create duplicate
actions. One transaction is one notification; compound transactions retain
every protocol action, exact amount, qualification and record link. Address
history also includes ordinary payments and carrierless self-transfers, such as
balance preparation. A transaction's shape alone does not establish which app
created it or prove the purpose of a self-transfer.

The connected address is the default. Public lookup accepts a valid address or
a confirmed ProofOfWork ID. ID history follows explicit wire references and the
verified registration lifecycle across ownership changes. Its identity is the
registration transaction, not today's owner or receiver. Current owner and
receiver address views remain separate alternatives. Address-only payments and
messages do not record which ID was selected; they cannot establish ID intent,
and former owners' unrelated wallet history is excluded. Incoming, outgoing, self and
related actions remain distinguishable. Typed references can establish related
activity; free-text mentions do not establish a protocol recipient.

Pending visibility is best effort. Confirmed, not-applied, invalid, dropped,
orphaned and unavailable records keep their own labels and evidence. A failure
retains the last verified rows with an error; it never becomes an empty inbox.
Older activity is paginated under a pinned snapshot. Snapshot changes require
refreshing from the beginning. Filters apply to loaded activity, and the badge
uses `+` when older unread activity may remain unloaded.

Read/unread preferences are browser-local under
`pow:notifications:v1:<network>:<encoded-address>`, separate from Mail read
state and existing local backup formats. Mark all read applies through the
server's transaction first-seen and event-id boundaries, including older unloaded rows. Raw
transactions without an immutable indexed observation are marked by an explicit
complete snapshot of transaction IDs, never an invented event-id boundary. ID
read state uses a separate registration-scoped key. New
transactions remain unread and pending-to-confirmed updates retain their read
state. Concurrent tabs merge explicit read/unread choices. Invalid saved state
is preserved and reported rather than silently overwritten.

Opening a record stays inside Computer, preserves existing drafts and navigation
guards, and uses the exact referenced transaction/version. Unsupported record
views open exact transaction Search with all statuses. A transaction without a
protocol record keeps exact inputs, outputs and fees inspectable in the inbox;
its explicit explorer link avoids pretending an unindexed Search result exists.
Notification reading and navigation never request signatures or broadcast. Browser views, local edits,
drafts, navigation, imports/exports and other actions without chain records are
local activity, not fabricated on-chain notifications.

## Computer navigation on short screens

At viewport heights of 480px or less, Computer uses document scrolling instead
of keeping its header, status, and mobile workspace controls fixed over the
content. Controls retain their minimum 44px targets. On compact widths, the
open navigation sheet scrolls as a whole so its workspaces and local backup
controls remain reachable. Keyboard focus wraps within the sheet; Escape or
choosing a workspace closes it and restores focus to its More or Local data
opener. A native dialog opened from the sheet, such as Review local restore,
retains keyboard focus until it closes and returns focus to its invoking
control. App-launcher shortcuts cannot take focus from either modal. Moving
above the compact-width breakpoint closes the sheet and releases its scroll
lock.

## Shared product navigation

Browser tab titles identify each standalone product and the active Computer
workspace, including Mail folders. Public verified article, repository and job
titles may identify their reader; unsent subjects, private draft text, wallet
balances and local filenames are never used for document or share metadata.
Editor, account and Computer workspace URLs remain outside public sitemaps and
use noindex metadata. This display/indexing policy does not alter task recovery,
navigation guards, wallet scope or local signing.

Standalone headers and shared footers use the same product menus and order:

| Menu | Products in order |
| --- | --- |
| Utility | Computer, Desktop, Browser, Pages, Code, Jobs, Permission |
| Identity & social | ID, DNS, Boost, Publish |
| Finance | Wallet, AMO, Credit, WORK, Infinity, Inception |
| Insights | Log, Growth, Search |

The brand opens Home. ID is the singular menu label for the existing IDs app;
its internal label, registry behavior and Computer workspace stay unchanged.
Category menus organize public app entry points, separate from Computer's
mailbox folders and workspace controls. Local development keeps the existing
local app routes; standalone builds keep their production app destinations.
Computer's header uses its Apps launcher and workspace/layout controls as primary
navigation, without duplicating the grouped public menus. All products remain
reachable through the rail/dock/launcher and grouped footer. Keep the full brand
title readable on desktop; compact layout/local-data controls may reflow to a
deliberate second row without reducing 44px targets. Menu labels use sentence
case while product names, acronyms, exact evidence, and user content keep their
meaning. Navigation refinements must preserve the active workspace, route,
drafts, selections, and local wallet connection.

## Current Launch Status

The Phase 1 public launch surfaces are:

```text
www.proofofwork.me          canonical landing page
proofofwork.me              permanent redirect to https://www.proofofwork.me/
id.proofofwork.me           focused ProofOfWork ID registry onboarding app
dns.proofofwork.me          .pow claim/search, subdomains and Advanced DNS
domain.proofofwork.me       redirect to https://dns.proofofwork.me/
domains.proofofwork.me      redirect to https://dns.proofofwork.me/
computer.proofofwork.me     full mailbox/computer app
desktop.proofofwork.me      public read-only file desktop
browser.proofofwork.me      public HTML browser by txid
pages.proofofwork.me        local HTML authoring and reviewed publication
code.proofofwork.me         public source repositories and verified source history
jobs.proofofwork.me         public briefs, delivery evidence and direct payments
permission.proofofwork.me   wallet-bound agent permission grants
boost.proofofwork.me        public Proof-ranked social feed
publish.proofofwork.me      text articles with YouTube playback and shared Boost identity
search.proofofwork.me       public metaprotocol and data search
amo.proofofwork.me          canonical Autonomous Money Organization
marketplace.proofofwork.me  compatibility route to AMO
credit.proofofwork.me       standalone credit creation and mint app
token.proofofwork.me        permanent redirect to https://credit.proofofwork.me/
tokens.proofofwork.me       permanent redirect to https://credit.proofofwork.me/
wallet.proofofwork.me      standalone credit wallet, transfer, listing, delisting, and sale-history app
work.proofofwork.me         standalone WORK credit dashboard and mint page
infinity.proofofwork.me     standalone Infinity Bond / POWB market and bond composer
inception.proofofwork.me    standalone Inception Bond / INCB market and bond composer
log.proofofwork.me          public ProofOfWork Computer log
growth.proofofwork.me       public growth model dashboard
```

Mail organization features that are already implemented in the full app:

- Incoming vs Inbox split for unconfirmed/confirmed inbound mail.
- Outbox vs Sent split for pending/dropped/confirmed sent mail.
- Drafts in local storage.
- Archive and Favorites in local storage.
- Contacts in local storage.
- User-created custom folders in local storage.
- Optional Subjects written into the OP_RETURN mail protocol.
- CC compose support for visible additional recipients.
- Multi-recipient compose with removable recipient chips.
- Reply All for multi-recipient mail.
- Connected mainnet senders with authoritative spendable WORK can attach canonical WORK credit to a message. The message remains normal mail, while the same tx also carries the WORK registry mutation payment and era-valid atomic WORK payloads for the mail recipients: historical Q8 `pwt1:send2`, then Q16 `pwt1:send3` only after the approved V8 precision declaration confirms in block `D` and activates at `D+1`. The V7 proposal never activated and its empty pins cannot authorize `send3`. A legacy multi-recipient attachment uses one exact `546 * recipientCount` WORK-registry output after the `pwm1:` mail envelope and before every same-era WORK transfer record; replay attributes exactly 546 proofs to each transfer while claiming the physical output once. Raw legacy attachments retain their original scale.
- Exact standalone `incb`/`powb` Mail drafts retain the bond action and individual era-valid WORK attachments rather than entering the ordinary `mailbatch1` path. Preview and fresh preparation enforce the existing Inception confirmed-holder and Infinity sender policies. At most ten bond recipients retain 546 registry proofs each. The ordinary batch capability is not a dependency of these bond transfers; its unavailable status never authorizes fallback for ordinary Mail. Draft text, amounts, review and recovery remain unchanged.
- Files view for confirmed attachments.
- Desktop search for confirmed public attachments by address or confirmed ProofOfWork ID.
- Search workspace at `/?folder=search` for protocol records, public content, verified readable file text and transaction evidence. It requires no wallet. Confirmed valid results are the default; explicit status and validity filters expose pending, historical invalid and raw-carrier records. Filters and source selection are shareable URL state, not mailbox organization. See [SEARCH.md](SEARCH.md).
- Browser view for HTML message bodies or verified `text/html` attachments by txid, rendered in a sandboxed iframe.
- Browser-rendered HTML stays separate from wallet signing.
- The canonical `Welcome to ProofOfWork.Me.html` system reference is pinned by txid. Files/Desktop may show it only after fetching and verifying its actual chain-backed bytes; label it as a system reference and show an explicit unavailable state when it cannot be verified.
- Browser-readable HTML message bodies appear in Files/Desktop as derived `.html` files, even when no attachment exists.
- Browser workspace inside Computer and its standalone app share tabs, txid/`.pow` navigation, back/forward, reload, expanded/fullscreen viewport and collapsed proof/source inspectors. Tabs/history remain local in-memory navigation state and never persist app execution permission.
- Dedicated DNS workspace beside IDs at `/?folder=dns`, reachable through mobile More, for Mainnet `.pow` claims/searches, owned names, public records, and owner-controlled subdomains. It shares the focused DNS app's canonical reads and local signing, supports disconnected public refresh, and restores retained registration/subdomain tasks without submitting them. Users type the bare prefix while the app implies `.pow`; root resolver changes, transfers, and trading remain in Computer's AMO DNS tab.
- AMO workspace for confirmed ID and DNS listings, seals, delistings, and buyer-funded transfers.
- Credit workspace for mainnet credit creation and minting, Wallet workspace for credit balances, transfers, listings, delistings, and sale history, plus WORK, Infinity, and Inception workspaces for the dedicated WORK credit dashboard and POWB/INCB bond markets. Creation pays the `tokens@proofofwork.me` index fee; mints, transfers, listings, seals, delistings, and buys pay each credit registry directly.
- Wallet-owned listing state is reconstructed from the shared credit market ledger, including active, pending, delisted, and sold sale-ticket records. Core-backed sale-ticket spend checks keep Wallet, AMO, WORK, and Log aligned while summary payloads warm.
- Wallet labels proof balances spendable only after the connected address's complete ID and all credit/bond reservation lanes are ready. Loading or failed reservations remain explicit unavailable states. Standalone bond summaries may render before the complete listing book finishes. AMO reads its summary and requested listing page from a complete background-verified browsing snapshot, and loads the selected bond reference independently. Display readiness never relaxes fresh signing preflights or supplies wallet reservation authority.
- AMO's visible loop reads the published browsing snapshot without downloading the entire book. Summary, page and optional USD loading are independent. Hidden or obsolete display work is canceled; manual display refresh schedules background verification while keeping prior data qualified by its observation time. Search, filters, sorting and pagination bind one snapshot version; an evicted version restarts at the first page. Transaction preparation still requests fresh exact-tip evidence.
- Log surface for tx-backed registry, DNS, marketplace, mail, reply, file, attachment, credit, and seeded Computer mail actions from the canonical livenet ledger.
- Growth surface for canonical modeled network value versus real confirmed registry, log, file, marketplace, and Credit value metrics from the same livenet ledger snapshot used by WORK. WORK values are split into live network value, the active site/floor value, and frozen network value, the confirmation-time audit stamp.
- Export/import for local drafts, archive/favorite preferences, and sent/outbox tracking.
- Confirmed-only ID routing in compose: pending IDs must not receive routed mail.
- First-party OP_RETURN API reads for production mainnet mail, files, registry, Log, Growth, credit/token, marketplace, event history, and tx status when `VITE_POW_API_BASE` is configured; stable confirmed global reads use the proof index database where supported.
- Indexed mailbox reads come from the proof-index address-mail projection when supported; confirmed self-sends must render in both Inbox and Sent. `pwm1:m:powb` Infinity Bonds and `pwm1:m:incb` Inception Bonds remain mailbox-visible while classifying as `infinity-bond` and `inception-bond` respectively in Log/Event History. Subject metadata from `pwm1:s` must stay separate from body text from `pwm1:m`; `mail_items.body_text` and UI memo rendering must not fall back to Log detail strings such as `Subject: ...`. Synthetic POWB/INCB credit belongs to each bond recipient address; self-sends credit the sender because the sender is also the recipient. POWB stays one-for-one with recipient proof payments. INCB issuance equals direct bond proofs plus valid recipient-matched same-transaction WORK valued by the send-time oracle: the last confirmed green canonical live WORK summary at H-1, hash-bound to the exact previous block, at one INCB per whole proof. Every transaction in the bond block is excluded. The same oracle fixes the attached transfer's frozen WORK movement value. Confirmation fixes the resulting INCB balance, supply, and attached WORK proof value. Inception network value equals fixed cumulative issuance value plus confirmed INCB sale volume, transfer fees, and marketplace mutation fees; current or later WORK value never reprices INCB. The attached WORK remains a separate canonical transfer that the shared Growth/WORK ledger counts only once.
- Indexed sent/file recovery may use raw transaction sender, recipients, payload,
  and proof-index participants to repair stale projection rows at read time.
  The chain transaction remains the authority; the repair is a projection fix,
  not a new mailbox rule.
- Decoded message-body text retains its exact UTF-8 bytes, including leading
  spaces, trailing newlines and whitespace-only content. Subject and bond
  classification may normalize a separate copy; stored bodies, API memos and
  derived HTML files must preserve the original. Existing historical body
  projection differences require a separately approved, chain-verified repair.
- Confirmed Log/Event History, credit history, marketplace state, WORK/Growth
  network value, Wallet, Infinity, and Inception views must agree with first-party
  full-node confirmed tx truth before production changes ship. If a stable
  proof-index row hides a confirmed tx, shows a sold listing as active, or
  returns stale zero value, the projection is wrong and must be repaired or
  bypassed.

Future developers should keep `id.proofofwork.me` narrow and `dns.proofofwork.me` narrow. Do not pull the full mailbox UI into either focused registry launch unless the launch scope explicitly changes.

DNS subdomain management publishes an explicit `pwdns1:sub1` owner
self-message with a 546-proof self-output and local wallet review. Ordinary
mail that mentions a dotted name never registers it. An optional companion
`pwm1:m` body preserves the readable message in Inbox/Sent; the typed child
record determines subdomain state. Pending or uncertain local receipts do
not establish resolution. Child create/update/revoke and parent-transfer
invalidation are chain projections, not local folders or Contacts state.
The child record adds no separate WORK network-value contribution; any
companion Mail payment is attributed through its existing Mail rule once.

AMO actions should stay outside the mailbox folders. Keep ID, DNS, credit, and bond trading in the Computer AMO workspace and `amo.proofofwork.me`, while mail organization remains focused on messages, files, contacts, drafts, and local folders. The legacy Marketplace hostname points to AMO. The AMO workspace is tabbed by asset class: IDs, DNS, Credits, and Bonds use sale-ticket settlement; the Bonds tab separates Inception and Infinity listings, while Wallet stays the place to transfer or list owned credit and bond balances.
Log is not a mailbox folder. It is a read-only ProofOfWork Computer audit surface for every tx-backed app action the indexer can discover: registry events, DNS events, marketplace events, messages, replies, files, attachments, credit creations, credit mints, credit transfers, credit listings, credit sales, and seeded Computer mail events such as Infinity and Inception Bonds. Server-backed Log search should query the canonical confirmed ledger by address, confirmed ID, txid, protocol kind, participant, token id, or app label, using the proof index database for stable confirmed search/filter reads and the node/API path for volatile first-page, fresh, pending, dropped, and fallback reads. A direct address lookup must not expose confirmed value-bearing events that are absent from global Log. Mail, Log, and Event History must agree on the same txid; if a confirmed mailbox tx is value-bearing, it must also be searchable in global Log/Event views with the normalized kind.
Growth is not a mailbox folder. It is a read-only model surface that compares confirmed chain-derived network value with the canonical ProofOfWork Computer growth model in proofs and USD. Merged apps such as Credits and Wallet should appear as normal app surfaces, Computer workspaces when useful, and first-class Growth inputs. Growth, WORK, Log, and credit/token history should read the same canonical ledger snapshot, served through the proof index database where supported, so proofs/USD totals and event search agree after refresh. WORK's live value is the current floor source; WORK's frozen value is the immutable confirmation-time value of past WORK movement and fixed event components.
Browser is not a mailbox folder. It is an HTML renderer over ProofOfWork message bodies and the same verified file attachment protocol used by Files and Desktop. Browser-rendered HTML stays separate from wallet signing. Browser should not introduce B protocol, Ordinals, inscriptions, or any outside carrier unless the product direction explicitly changes.
Boost is not a mailbox folder. Original Boost posts can be created from Mail compose with Boost selected or from either public or Computer-embedded Boost compose button. Mail compose keeps its positive Proof self-send rule and optional WORK attachment; the shared Boost composer accepts positive Proof and/or verified WORK self-transfer signal. Both write `pwb1:post` alongside normal Mail/Files payloads, with the inline file or verified linked-file pointer attachment in the same transaction. Linked Boost files reuse the existing Files publication and recovery workflow up to 4,000,000 logical bytes; the post contains the small pointer, not a duplicate of the file. Likes, replies, reboosts, follows, unfollows, profile metadata, media references, transfers, marketplace listings, purchases, and hide/archive visibility tombstones use their own `pwb1:` meta protocol and must not be written as mailbox organization state, Contacts state, or ID registry mutations. Boost image bytes should be created through the existing ProofOfWork Files attachment layer and referenced from posts or profile proofs by file proof metadata. Boost profiles, owned/purchased boosts, followers/following counts, signal totals, WORK-balance display, and value-ranked timelines are social views over confirmed chain-readable records, not local mail folders. A Boost profile route is a person/profile projection with authored boosts/reboosts, authored replies, purchased/currently owned boosts, liked boosts, and expanded replies to that person's original boosts; it is not a mailbox folder or a filtered home timeline.

Growth's Boost integration observes the complete confirmed indexed
history at Growth's snapshot, including hidden posts. Local archives,
favorites, profile filtering, and feed pagination do not change those totals.
Its separate versioned forecast treats original Boosts as a subset of Mail
transactions with additional Boost metadata, so it does not duplicate Mail
payments, attached WORK value, or Files bytes. Observed companion Mail/WORK
attribution is explanatory and adds no second canonical value. A future
economic change is only a [draft proposal](BOOST_GROWTH_ACCOUNTING_PROPOSAL.md).

Boost's shared standalone/Computer permalink page (`detail=<txid>`) replaces
the former post-detail popup and loads replies and engagement by
transaction ID rather than searching a visible feed page. Likes/reboosts and
reply evidence remain inspectable through confirmed IDs, address fallbacks and
TX links. Profile connection counts open Followers/Following lists with profile
navigation and a Back control. These are confirmed social projections, not
mailbox or Contacts state; inspecting them does not initiate a paid action.

## Account Read State and Embedded Navigation

Computer does not treat a disconnected or unverified account as an empty
mailbox. Mail folder badges show known items immediately, with a `+` and an
accessible incomplete-scan description until a successful scan for the current
address and network. An unverified empty folder remains unknown, not zero.
Files counts stay unknown until a successful scan. Clearing or switching the
account clears that read evidence; normal refresh retains accepted counts.
Computer IDs distinguishes disconnected, verifying, unavailable,
last-verified, and verified-empty owned collections. Local organization remains
browser state and does not change confirmed chain history.

Embedded Boost profile, profile-tab, and timeline navigation keeps
`folder=boost` and the Computer shell. Standalone Boost retains its own
`boost=1` routes. Public Desktop and Log search controls and generated Browser
HTML source retain visible labels after entry. Miner-fee controls display the
rate in proofs/vB; exact protocol/API field names and arithmetic are unchanged.

Boost's inline composer appears only on the main timeline. Search opens a
separate center-feed view with a Back link and editable keyword/tag query;
clearing the query keeps this view open. Search and profile-search inputs stay
in the center feed, while the tools sidebar provides navigation and identity
controls. Search and Back preserve the Computer workspace and selected network.

Boost posts, replies, quotes, and reboost originals link cashtags and hashtags
to whole-tag search and link PowID/address mentions to Boost profiles. Both
`@name` and `name@proofofwork.me` resolve a current confirmed PowID owner;
`@<address>` supports profiles without IDs. JSON-quoted names support IDs with
spaces or delimiters. Hover/focus previews are confirmed social reads with
verified Files images, not Contacts or mailbox state, and retain the Computer
host and network. Pending/unregistered IDs cannot establish preview identity.

Boost's reading views render full HTTP/HTTPS URLs as ordinary new-tab links,
preserving the exact displayed source. Activating a link does not also open the
surrounding Boost card. This display projection leaves indexed tag matching,
confirmed records, and local wallet authority unchanged.

The shared transaction review follows AMO's wallet handoff: Continue to wallet
closes the review immediately while the owning task performs wallet checks and
signing. This applies to Boost engagement, Code, Jobs, Permission, Publish and
Computer's transaction reviews. Loading never leaves an active-looking approval
screen; drafts, errors and signed recovery evidence remain owned by each task.

## Core Idea

Messages written to ProofOfWork are permanent. The app should not pretend users can delete them from the chain.

Instead, ProofOfWork.Me can provide local mailbox organization:

- Archive messages to remove them from Inbox.
- Favorite important messages.
- File confirmed messages into user-created local folders.
- Keep All Mail available so archived messages are still reachable.
- Keep Sent as local sent history.
- Send one message to multiple recipients without duplicating the OP_RETURN payload.

This gives users normal mail hygiene without misrepresenting what happens on-chain.

Mail can carry a 139-byte typed reference to a published file. A recipient can
verify and download it in Mail or Files. Preserve both the Mail TXID and the
linker TXID, and keep pending file evidence distinct from confirmed delivery.
The Files publisher stores signed transactions before broadcast for resumable
publication. [Chain Content](CHAIN_CONTENT.md) defines the limits and bytes.

Subject metadata is not the message body. Mail composers may write a short `pwm1:s:<subject-base64url>` header and one or more `pwm1:m:<message-chunk>` body chunks, but readers should render the subject in the header and the decoded `pwm1:m` text as the body. Indexed or cached rows that only contain `Subject: ...` as body text are stale projections and should be repaired from the raw tx when the txid is known.

## Suggested Folders

```text
Incoming
Inbox
Sent
Outbox
Drafts
Files
Favorites
Archive
Custom folders
All Mail
```

Folder behavior:

- Incoming shows inbound messages that are visible in mempool but not confirmed.
- Inbox shows confirmed received messages that are not archived.
- Sent shows confirmed messages sent by the connected account, recovered from chain data when possible.
- Outbox shows local or chain-detected sent attempts that are pending in mempool or dropped.
- Drafts shows the connected account's local unsent message.
- Files shows confirmed messages from Inbox and Sent that contain attachments.
- Favorites shows starred confirmed Inbox and Sent messages, including archived favorites.
- Archive shows archived messages.
- Custom folders show confirmed mail the user filed locally under that folder name.
- All Mail shows everything the app knows about, including archived messages.

## Files

Files is a derived view, not a separate storage layer.

The app should scan confirmed known mail and show only messages with attachments. Pending Incoming messages or pending/dropped Outbox attempts should not appear in Files by default because they are not durable on-chain records.

Browser-readable HTML message bodies are also files for UX purposes. If a confirmed `pwm1:m` body looks like HTML and has no attachment, Files/Desktop should synthesize a `.html` file from the message body and open it through Browser by txid. This is a derived view only; it does not create a new protocol or pretend an attachment exists on-chain.

For canonical messages at or after AMO V5 activation, Growth's Browser
classification also reads `memo`, even when a subject replaces the displayed
detail or a derived HTML tag is absent. Earlier records retain their frozen
legacy classification; existing detail/tag behavior is preserved at every
height. This changes no transaction, fee or ledger row.

The default Files experience should feel more like a desktop/file manager than an email reader:

- Browse attachments across Inbox and Sent.
- Display files in a desktop-style icon grid.
- Show image thumbnails when possible.
- Show clean file icons for PDFs, documents, and other files.
- Filter by file type: all files, images, PDFs, documents, and other.
- Sort by highest proofs, newest, oldest, thread, largest file, file type, or address.
- Select a file to see a details inspector.
- Download from the inspector.
- Keep `Open Message` as an explicit option for viewing the source mail/thread.

This creates a Finder/Gmail/Google Drive style attachment surface while staying serverless. The file bytes still come from valid ProofOfWork.Me OP_RETURN payloads, and the source message remains available without dominating the Files view.

Files and Desktop should preview common content in-app before falling back to download:

- Images render inline.
- Audio and video use native browser players.
- PDFs use the browser PDF viewer when available.
- Text, Markdown, JSON, and code files render in a readable monospace viewer with one-click copy for humans and agents.
- Unknown file types keep a polished metadata/download fallback.

## Desktop

Desktop is the public read-only version of Files. On `desktop.proofofwork.me`, it is a standalone search engine, not the full Computer mailbox shell.

Behavior:

- Search a ProofOfWork address or confirmed `user@proofofwork.me`.
- Resolve ProofOfWork IDs only when confirmed.
- Load confirmed mail for the resolved address.
- Show confirmed attachments as a desktop-style public file space.
- Preview supported files directly from the on-chain attachment bytes.
- Support the same file filters and file-oriented sorts as Files.
- Do not require wallet connection for browsing.
- Do not show local-only metadata such as drafts, folders, favorites, archives, or contacts.
- Do not show pending Incoming or Outbox transactions as public files.
- A canonical `Welcome to ProofOfWork.Me.html` system reference may be shown only when its actual chain-backed bytes and txid have been fetched and verified. Label it as a system reference; do not synthesize it, attribute it to the searched address, or imply it is present when unavailable. It should open through Browser by txid.
  Public Desktop fetches the canonical welcome transaction independently for every mainnet address lookup, including empty addresses. Its confirmed HTML appears as a shared system reference, separate from the address-owned public file count. Failed verification shows an explicit unavailable notice and Refresh retries; other networks do not inherit the mainnet reference. The original transaction bytes, sender, timestamp, proof value, and Browser link are preserved.
- Do not expose `Open Message` as a private mailbox action in the public inspector; link to the source transaction instead.
- Do not show the Computer sidebar, compose tools, wallet controls, inbox/sent folders, or local account state on the public Desktop route.

Production route:

```text
desktop.proofofwork.me
```

This route should use the same OP_RETURN parser/API as the full Computer app. It is a presentation surface, not a new protocol.

The Computer app may still keep an internal Desktop folder for signed-in users. That internal view can live inside the Computer shell; the public Desktop domain should stay focused on search and public file browsing.

## Browser

Browser is the public HTML renderer for the ProofOfWork Computer. On `browser.proofofwork.me`, users paste a txid and the app renders HTML from the existing `pwm1:m` message body or reconstructs a verified `text/html` attachment from `pwm1:a` chunks.

The full Computer app also exposes Browser as a sidebar workspace. New products should follow this pattern: a standalone public surface when useful, a Computer workspace when it belongs inside the full machine, and a matching entry in the growth model.

That same shape applies to audits: test the standalone surface first, then test
the matching Computer workspace during the final `computer.proofofwork.me`
audit. Computer should be the last integration check over surfaces that already
passed on their own.

Behavior:

- Accept a ProofOfWork txid on mainnet, testnet4, or testnet3.
- Accept full root or active one-level child `.pow` names on Mainnet through
  separately gated page-link protocols, require complete coherent root/child/link
  coverage, and verify the target HTML transaction independently before opening
  in static mode. Pending, missing,
  cleared, or invalidated links never become active routes.
- Fetch the transaction through the ProofOfWork API when configured.
- Render HTML-like message bodies directly from `pwm1:m` chunks.
- Reconstruct HTML attachments through the same size and SHA-256 checks as Files/Desktop.
- Render only HTML-like content: message bodies that look like HTML, or attachments marked `text/html`, `application/xhtml+xml`, `.html`, or `.xhtml`.
- Sanitize both pending and confirmed pages into the same opaque static iframe: remove refresh/base/navigation URLs, neutralize forms, keep only in-memory media, and disable scripts plus external requests with CSP.
- Show authored `pow://` transaction and `.pow` links and HTTPS destinations under **Page links**. Browser resolves a bounded set of hash-pinned raster images from confirmed Mainnet Files and passes their verified bytes to the static iframe. [Browser reference syntax](PAGES.md#browser-page-links-and-images)
- Offer explicit Run app/Stop app for inline JavaScript and in-memory state in the existing opaque runner. Its HTTP sandbox, deny-network content policy and parent frame policy block external resources/navigation, persistent storage, nested frames, workers, popups and wallet/provider bridges. Opening content never auto-runs it; navigation, history, reload and tab/network changes stop execution.
- Keep wallet signing outside Browser iframes. Static and running pages receive no parent or injected-provider signing lane.
- Show proof metadata: txid, status, network, sender, proofs, protocol bytes, size, and SHA-256.
- Expose a simple Computer-native HTML template users can copy before publishing as a message body or download before publishing as a normal ProofOfWork file attachment.
- Treat pending pages as pending visibility, not final truth.

Canonical welcome page:

```text
txid: 8c2fd17b10a6550896035b9f725054d3c6e10c314911808d8f7aaa2955c3015b
name: Welcome to ProofOfWork.Me.html
carrier: pwm1:m HTML message body
```

Production route:

```text
browser.proofofwork.me
```

This route should stay compatible with the current Computer mail/file protocol. HTML pages are messages or files, not a new external carrier.

## Publish drafts and shared social identity

Publish is a Computer workspace and standalone article surface, not a mailbox
organization folder. Article bodies reuse the exact same-transaction `pwm1:m`
carrier and one `pwb1:post` commitment. Drafts are browser-local and scoped to
wallet/network. Boost and Publish share signed ID selection through the narrow
Computer bridge, and share confirmed public profiles, images, follows and all
article engagement. Public identity remains confirmed-chain state; a local
choice never changes the ID registry. [PUBLISH.md](PUBLISH.md) defines the
body budget, transaction review, receipt recovery and reader verification.

Mail Compose exposes Mail, Boost and Publish as mutually exclusive choices.
Publish opens the shared dedicated article writer in Computer; it saves the
complete current Mail draft first, including recipients, attachment, reply,
proofs, WORK and fee fields. The writer opens its separate article draft without
copying private Mail content. Back restores the current wallet/network Mail
draft. Selecting Boost retains the existing short-post self-send behavior and
legacy `socialMode` drafts.

Publish articles self-send at least 546 proofs. The existing Mail projection
places their confirmed transaction in both Inbox and Sent, with its exact full
text in `memo`. Verified compact metadata from the canonical companion Boost
post supplies the article title and Publish link. Opening the Mail reader also
checks fresh exact-txid confirmed article evidence before rendering the full
text. Body bytes, whitespace, attachments and ordinary Mail behavior remain
subject to their existing rules; social actions are not new Mail event kinds.

YouTube URLs in Boost content and verified Publish bodies have separate
thumbnail/play cards, including in Computer. A click loads the official YouTube
player; the card also links to YouTube when embedded playback is unavailable.
Source text stays exact, and Publish reader cards wait for the existing confirmed
size/hash verification. Writer previews derive cards from the local draft only.
These cards create no Mail state, file attachment, transaction or accounting event.

## Code source repositories

Code is a standalone public surface and Computer workspace, not a mailbox
organization folder. Its `pwc1:` creation/commit records define one immutable
address owner and one confirmed head. Code drafts are browser-local preparation
state; they do not change ownership, repository history or mailbox organization.
[CODE.md](CODE.md) defines exact paths, canonical replay and source verification.

Nonempty uploaded-source commits reuse one same-transaction verified Files attachment
named `source.txt` with MIME `text/plain`, up to 60,000 raw bytes. Repository
path stays separate exact Code metadata, so Mail filename normalization cannot
rewrite it. The normal self-send appears through existing Inbox/Sent and Files
projections; that Mail/Files payment contributes once. Code history and Search
do not add another payment or new Mail event kind. Empty files use a Code
zero-byte hash commitment with no attachment, preserving existing Files rules.

**Add existing page** commits a reference to a confirmed HTML message body or
attachment by Page TXID and exact repository path. The additive `commit2` record
pins the source selector, SHA-256 and size; it does not republish a Files
attachment or count the earlier Page payment again. Its new Mail self-send owns
only its existing payment lane. Local drafts and recovery receipts preserve the
reference; fresh verification is required before review, signing and broadcast.
The repository commit and original Page retain separate transaction identities.

The Code reader displays source as inert text, never as wallet-capable HTML or
executable code. Confirmed trees require complete hash-bound Code discovery;
pending receipts and stale parents do not move the head. Local review uses the
shared funding, fee, signature and unknown-outcome recovery contracts. The
production release and actual unexercised live transaction boundaries are
recorded in [audits/2026-10-07-code-v1-production-release.md](audits/2026-10-07-code-v1-production-release.md).

## Pages

Pages is the HTML authoring surface at `pages.proofofwork.me`, with local
`/?pages=1` and the Computer workspace at `/?folder=pages`.
It keeps local page/app drafts separate from Mail drafts, supports full HTML
source and templates, reuses verified HTML Files and the Browser transaction
reader, and inserts identity markup only after confirmed-ID resolution.

Static Browser preview is the default. Imported and chain-loaded source never
auto-runs. The explicit Run app action permits inline JavaScript only in an
opaque, network-blocked iframe with no wallet provider or signing bridge.
Source, draft, account, and network changes stop execution. Published Browser
pages initially use the static sandbox and can run only after Browser's own
explicit Run app action. Browser app state stays memory-only and execution
permission is never restored by tabs or history.

Review publication stages HTML into the existing Mail composer on the current
origin. An unsent Mail draft blocks staging instead of being overwritten.
Mail owns destinations, proof payments, exact transaction review, local wallet
signing, and Outbox recovery. Publication uses the existing `pwm1:m` body or
verified `pwm1:a` file attachment carrier, so confirmed Pages output follows
the normal Files/Desktop and Browser rules. No new protocol fee or second
Growth/WORK value contribution is created.

Pages and Advanced DNS in standalone DNS/Computer share root and active
one-level child DNS page-link set/replacement/clear review and canonical chain
reads and signing preparation. Confirmed links created in Pages automatically
appear in Advanced DNS on refresh. They use an existing confirmed HTML txid, not unsaved source; only unchanged confirmed
imports prefill the field. Mainnet owners review the exact `pwdns1:page1` root
or `pwdns1:subpage1` child record, current ownership epoch, original accepted
child create tuple when applicable, at least 546 proofs paid back to themselves, and miner
fee before local signing. Browser resolves only confirmed active links with
complete checkpoint coverage. Existing root payment resolution stays intact,
and every accepted transfer or purchase invalidates a prior link. Pending
broadcasts and restored browser-local receipts remain visibility/task recovery,
not authority. Mainnet activation is pinned to opening height 970426 and
requires complete canonical page-link coverage. Additive child `subpage1`
opens at 970499, following predecessor 970498 /
`00000000000000000001683a72df9a22322b2117aab9a1b264c5284045702d51`; it additionally
binds the child's original accepted create tuple. Root ownership and child create
must each be confirmed in earlier blocks. Resolver updates retain links;
revoke/recreate and every root transfer/purchase invalidate old child links.
Pending actions, local receipts and in-memory verification progress never route.
Advanced DNS exposes current status, pending/history and Browser links without
changing payment resolution or mailbox organization. See
[`PROOFOFWORK_DNS.md`](PROOFOFWORK_DNS.md).

Pages source drafts are browser-local and scoped by network/address, including
a disconnected scope. They are outside the current organization-backup
allowlist; HTML download/import provides source portability. See
[`PAGES.md`](PAGES.md) for the complete local product and release boundary.

## Boost Profile Images

Boost's Profile images picker reuses confirmed Inbox/Sent attachments, including images received from another sender. It deduplicates self-sends by file transaction/hash and excludes pending or dropped mail. PNG, JPEG, GIF, WebP, and AVIF previews require matching hash, size, MIME, and name. A missing file library offers guidance to send an image to the connected address and wait for confirmation.

Avatar and banner selection, crop position, and removal publish `pwb1:profile` metadata referencing existing Files; they do not duplicate the file bytes or alter mailbox organization. A 546-proof self-payment plus miner fee is reviewed and signed in the local wallet. The picker includes the shared Boost miner-fee presets (0.1, 0.5, 1, and 2 proofs/vB) and a custom rate of at least 0.1 proofs/vB. The selected rate determines transaction preparation; fee controls lock while publishing. Public profile rendering waits for confirmation, independently verifies the referenced file transaction and bytes, and falls back safely when unavailable. Clicking a verified profile picture or banner opens the full, uncropped image in a contained overlay on Boost and Computer. Close, Escape, or clicking outside the image dismisses it and returns focus to the image button; unavailable images remain non-interactive fallbacks.

## Outbox

Outbox is local broadcast tracking for transactions that have not become durable on-chain mail yet.

Broadcast attempts should have one of these statuses:

```text
Pending
Confirmed
Dropped
Checking
```

Behavior:

- New broadcasts enter Outbox as Pending.
- The app checks the txid through the selected network's first-party ProofOfWork API status route.
- Confirmed txs move into Sent.
- Confirmed sent mail is also reconstructed from the connected address transaction history, so Sent and Files survive stale local browser state.
- Dropped txs remain in Outbox with a restore-to-draft action.
  Rebuild Draft restores To and CC with the original proofs and WORK per
  recipient. The payments must agree with the saved total. If the evidence
  is incomplete or the payments differ, Mail leaves the current draft in
  place. Older records naming one address can still use their single payment.
- Dropped txs should not appear in Sent or Files.
- Pending txs should not appear in Files by default.
- Pending visibility is best-effort because mempool transactions are gossip. The API can merge local node/proof-indexer mempool state with a pending fallback, but confirmation is the only durable state.
- Older local sent records without a known status can appear as Checking until the txid is verified.

This prevents the app from treating dropped mempool transactions as permanent mail.

## Incoming

Incoming is the inbound mirror of Outbox.

Behavior:

- Unconfirmed inbound ProofOfWork.Me payments appear in Incoming.
- Once confirmed, inbound mail moves into Inbox.
- Incoming messages can be viewed and replied to, but should not be archived as permanent mail until confirmed.
- Incoming attachments should not appear in Files until the transaction confirms.
- Self-sends can appear in both Incoming and Outbox while pending, then Inbox and Sent once confirmed.

## Refresh

Refresh is a single on-demand sync action for the connected account.

Behavior:

- Rescan the connected address for incoming and sent ProofOfWork.Me protocol transactions.
- Rebuild Incoming, Inbox, Sent, and Files from the latest chain/mempool view.
- Check pending, dropped, and checking Outbox txids against the selected network's first-party ProofOfWork API status route.
- Move confirmed inbound mail into Inbox, and confirmed broadcasts into Sent and Files.
- Keep pending Incoming or pending/dropped Outbox records out of Files until they become durable chain records.
- Show a concise status summary after refresh.

## Local State

Drafts, archive, and favorite state can stay serverless at first.

Drafts:

- Store one draft per wallet address and network at first.
- Save recipient, CC recipient, subject, proofs, WORK amount, fee rate, message body, attachment, reply parent txid, and update time.
- Keep drafts in `localStorage`; they are not written on-chain.
- Clear the draft after successful broadcast or explicit discard.
- Key drafts by `network + address`.

Archive and favorite preferences:

Store local message preferences and custom folder assignments in `localStorage`, keyed by:

```text
folder-network-txid
```

Example shape:

```json
{
  "inbox-testnet4-e3760f38...": {
    "archived": true,
    "favorite": false,
    "folders": ["projects"]
  }
}
```

When the app scans inbox or loads sent mail, it should merge blockchain/local messages with these local flags.

Custom folders:

- Store the folder list locally in `localStorage`.
- Folder membership is local metadata keyed to known message txids.
- Only confirmed Inbox/Sent mail should be fileable so folders do not imply dropped or temporary mempool data is durable.
- Custom folder names should remain user-controlled; the app only normalizes whitespace and keeps the local UX tidy.

Contacts:

- Store contacts locally in `localStorage`.
- A contact can be a ProofOfWork address or a confirmed `user@proofofwork.me` ID resolved to its receive address.
- An address typed in capital letters is kept in small letters. Two stored entries of one address in both spellings become one when the list is read: the newer one stays, and keeps the older one's name if it has none of its own.
- Pending IDs should not be saved as routable contacts.
- Confirmed registry rows can expose an `Add Contact` action next to `View TX`.
- Compose should offer saved contacts as suggestions.
- Contacts are convenience metadata only; they do not change on-chain mail routing.

Multi-recipient mail:

- Compose accepts addresses, confirmed ProofOfWork IDs, and saved Contacts separated by commas, semicolons, or new lines.
- The To field and CC field both resolve through the same confirmed-ID/address logic.
- Proofs each takes a positive whole number. Unfinished text stays editable
  in the local draft. Send requires valid amounts for the recipients.
- Each resolved recipient gets a normal ProofOfWork payment output before the first `pwm1:` OP_RETURN output.
- The OP_RETURN payload is written once per transaction, so all recipients share the same txid and thread root.
- The reader derives recipients from payment outputs, not OP_RETURN data.
- To/CC labels are local sender-side organization metadata. Recipients can see payment outputs on-chain, but the protocol does not currently make role labels authoritative for every recipient.
- Reply targets the sender; Reply All targets the sender plus other payment-output recipients, excluding the connected wallet address.
- Ordinary Mail accepts up to 256 distinct resolved To/CC recipients. WORK attachments use the separately gated [Mail batch extension](WORK_MAIL_BATCH_SENDS.md); verified inactive legacy attachments retain the ten-recipient limit and per-recipient registry fees.

WORK attachment admission:

- Mail without a WORK attachment remains ordinary mail. A paused or unavailable
  governed WORK write lane must not prevent a valid proofs-only message from
  being prepared.
- For a connected mainnet sender, the composer exposes the WORK field only from
  authoritative wallet-scoped credit state. Entering Compose or Inbox with a
  positive spendable WORK balance must hydrate the canonical WORK holder and
  reservation state through the fresh wallet-scoped token read; a broad token
  summary, stale cached balance, or locally estimated balance is not sufficient
  spend authority.
- Once the sender enters a positive WORK amount, Send also requires a current
  WORK protocol-admission read. Before the V8 declaration boundary, an exactly
  Q8-representable attachment writes `pwt1:send2`. At and after the V8 boundary,
  legacy attachments write `pwt1:send3` only when exact Q16 admission is ready. An observed V8
  boundary never falls back to `send2`. Once the independent Mail batch gate is ready, ordinary
  Mail uses one `mailbatch1` attachment and one 546-proof registry payment for its full
  ordered recipient vector. An unavailable or active-but-unready Mail batch gate never
  falls back to legacy fees; verified inactive status permits legacy attachments.
- A WORK amount the sender typed stays in the letter and in its saved draft,
  also one that cannot be read or cannot be sent right now. Its field stays
  visible and Send stays closed until the amount can go out or the sender sets
  it to 0 or empties it. The composer never drops it by itself.
- A positive WORK attachment fails closed while wallet authority or protocol
  admission is loading, unavailable, stale, paused, or inconsistent. The Send
  control stays disabled and the composer renders a visible status explaining
  the current reason, including the protocol reason code when one is available.
- Other explicit disabled states remain distinguishable: no connected sender,
  missing or unresolved recipients, no message/subject/attachment, invalid
  proof or fee inputs, insufficient spendable WORK after reservations and
  pending outgoing transfers, aggregate OP_RETURN data over the carrier limit,
  and an in-progress send. A busy send is single-flight; a second form submit
  must not prepare or request a second wallet signature.
- The preview and final preflight use exact integers. Q8 history retains its
  original atom scale, Q16 uses subatoms, and displayed decimal text is never
  the spendability or protocol-mode authority.

Subject:

- Write optional subjects as `pwm1:s:<subject-base64url>`.
- Keep subjects short in the UI, but let the aggregate OP_RETURN transaction cap remain the hard protocol limit.
- Fall back to the first message line or attachment name for older mail without a subject field.

## Product Language

Use:

```text
Archive
Favorite
Unarchive
Remove favorite
All Mail
```

Avoid:

```text
Delete
Trash
Erase
Remove from chain
```

The user can hide messages from views, but the app should be honest that on-chain messages remain permanent.

## Backup And Import

Local state should be portable because ProofOfWork.Me is serverless.

Backup should export a versioned JSON file containing only supported app-local data:

- Drafts keyed by wallet address and network.
- Archive and favorite preferences.
- Custom folder definitions and folder membership.
- Local contacts.
- Local sent/outbox broadcast tracking.
- Theme preference is currently excluded from the supported backup allowlist.

Import should validate the JSON before writing anything, ignore unsupported keys, and restore only ProofOfWork.Me local storage keys. It must not include wallet private keys, seed phrases, UniSat connection state, or anything outside app-local UX data.

Selecting an import file opens a local restore preview before any storage write.
The preview compares each supported group with current local data, rendering
at most 25 groups per inventory page and naming the total replacement scope.
Matching groups are replaced in full; keys absent from the backup remain unchanged.
Canceling changes nothing. If supported local data changes after the preview,
the restore stops and asks the user to select the file again. Failed writes
attempt to recover the prior values; incomplete recovery names the affected
storage keys instead of claiming a successful or atomic restore. The existing
version-one format and shallow JSON shape validation remain compatible;
record counts are inventory, not proof of field-level or chain validity.

Pending Mail has separate sender and public visibility. The sender can see a
successful broadcast in Outbox while the pending worker is still inspecting
Core transactions. Once the worker verifies the Mail carrier and outputs, Log
can publish the pending action at the current block. One ordinary multi-recipient
Mail records its recipient payments together. Confirmation finalizes the same
Mail action. An evicted pending observation carries no confirmed value.

## Mail Transaction Review

Mail prepares its transaction before opening an inspectable review. The review
shows To and CC resolved addresses, exact recipient payments, exact WORK per
recipient, the WORK registry payment when present, miner fee including absorbed
dust, change, and total proofs spent. Funding inputs and output values are
decoded from the same PSBT passed to the local wallet. Message and file evidence
remain inspectable, and the review explains their public on-chain permanence.
WORK quantities retain current Q16 precision and historical Q8 preparation.

Cancel or rejected signing preserves the draft. Changing draft, account,
network, or workspace invalidates the review. Confirmed funding inputs, ID
destinations, and WORK admission/capacity are rechecked before signing and before broadcast;
the existing signed-intent and reserved-anchor checks remain authoritative.
Before a Mail broadcast attempt, local tracking persists the signed txid with
unknown status. A successful broadcast updates it to pending, never confirmed
delivery. If the outcome remains unknown, the draft and txid stay available and
Mail pauses another send until status checks identify pending, confirmed, or
dropped state. Dropped transactions require new preparation and review;
unavailable status reads never authorize a blind resend.

## UI Notes

Reviewed ID, DNS, credit-transfer, and AMO action receipts live in a compact
Transaction recovery disclosure below the Computer or standalone app header.
It starts collapsed, shows the unresolved count, and retains confirmed/dropped
records in a separate collapsed history disclosure. Account/workspace entry and
header Refresh check unresolved receipts through first-party transaction status,
with bounded concurrency and account/network/workspace fencing. An unknown or
unavailable response never removes recovery evidence or releases retry protection.
Receipt restoration only fills fields for inspection. Mail's draft and Outbox
recovery remain their existing separate flow.

Useful controls:

- Archive button in the reader toolbar.
- Favorite star in the reader toolbar.
- Favorite marker in message rows.
- Sidebar counts for Inbox, Sent, Favorites, and Archive.
- Sidebar count for Drafts.
- Sidebar count for Files.
- Empty states for Favorites and Archive.
- Empty state for Files when no attachments are available.

Useful sorting:

- Highest signal, with a visible `Proofs | WORK` switch across Inbox,
  Incoming, Sent, Outbox, Favorites, Archive, custom folders, and the
  Computer Files workspace.
- Proof signal ranks the direct proofs carried by each mail transaction.
- WORK signal ranks exact integer WORK quantities, not a live proof-price
  conversion: historical/pre-V8 rows use Q8 atoms, while current rows from the
  V8 activation boundary use Q16 subatoms under
  `canonical-work-subatoms-v2`; one legacy atom maps to exactly `100000000`
  subatoms with no price conversion. Inbound mail counts only canonical WORK
  addressed to that mailbox; outbound mail totals canonical WORK sent to all
  recipients.
- WORK ties fall back to proofs, then newest mail, then txid so refreshes keep
  a deterministic order. Mail without canonical WORK has a zero WORK signal.
- Newest.
- Oldest.
- Thread.
- Favorites first, if needed later.
- Largest attachment and file type for Files.

The standalone public Desktop remains proof-ranked. The WORK signal switch is
mailbox state for the connected Computer, not a new public file-ranking rule.

## Sync Considerations

At first, archive/favorite state is local to the browser.

That means:

- It is private.
- It is simple.
- It works without a server.
- It does not follow the user across browsers/devices.

Later options:

- Export/import mailbox preferences.
- Encrypted backup tied to a ProofOfWork.Me ID.
- Optional server-side encrypted preference sync.
- Optional wallet-signed preference records.

The first implementation should stay local and simple.

## Leaderboard

ProofOfWork.Me can add a leaderboard to show which accounts or IDs receive the most proofs through messages.

This turns paid mail into a visible attention market:

- More proofs received means more value, attention, or signal.
- Public rankings make the app feel alive.
- Users can discover high-signal accounts.
- Recipients have an incentive to share their ProofOfWork.Me address or ID.
- It adds a game layer without changing the core mail protocol.

Possible leaderboard views:

```text
Top Receivers
Top ProofOfWork.Me IDs
Most Messages Received
Highest Single Message
Most Replies
Trending This Week
```

Possible ranking windows:

```text
Today
7 days
30 days
All time
```

Possible ranking metrics:

- Total proofs received.
- Number of messages received.
- Highest single message value.
- Number of unique senders.
- Reply activity.
- Thread activity.

Before ProofOfWork.Me IDs exist, the leaderboard can rank raw ProofOfWork addresses.

After IDs exist, the leaderboard should prefer names like:

```text
user@proofofwork.me
```

The leaderboard can still fall back to raw addresses when no ID is registered.

Important design note:

- The leaderboard should only count valid ProofOfWork.Me protocol messages.
- It should not count random payments or unrelated OP_RETURN transactions.
- Archived/favorited local state should not affect public ranking.
- The leaderboard should be computed from indexed confirmed chain data, not local browser state.

## Big Picture

Archive, Favorites, and Files make ProofOfWork.Me feel like a real mail client.

They also fit the ProofOfWork model:

- ProofOfWork keeps the permanent record.
- The app gives users a personal view over that record.
- No delete fiction is needed.
- Leaderboards make paid attention visible and social.

### Canonical file byte preservation

Mail bodies retained in activity projections preserve their exact UTF-8 bytes,
including trailing whitespace, because public Desktop can derive HTML files
from these bodies. Public Desktop target loads request fresh address mail.
Whitespace normalization is appropriate for detection/display summaries, but
never for a file body, byte count, or content hash.

### Desktop counts and AMO account hydration — Audit 29 remediation

The public Desktop load count includes deduplicated owned messages and files.
A shared system welcome reference remains visible but does not increase the
owned-content count. Its bytes and chain identity remain intact.

Computer's AMO confirmed balance uses the accepted wallet lane for the exact
network, address, and token. A compact market movement preview cannot establish
a wallet balance. A missing or failed account read displays Loading or
Unavailable; a clean scoped read may establish zero. During refresh, accepted
prior evidence is labeled last verified. Confirmed, spendable, and reserved
amounts retain their separate exact accounting meaning. Overlapping account
refreshes coalesce, and obsolete account/network requests are aborted and cannot
commit late results.

### Content tip Mail records

Boost and Publish engagement in Computer uses the same remembered social miner
fee preference as the standalone products. The preference carries no wallet or
signing authority, does not rewrite Mail drafts, and cannot change an open
social draft or prepared review in the background. Fractional rates, economical
change selection and explicit remainder-fee review follow [PUBLISH.md](PUBLISH.md#miner-fee-selection).

Boost, Publish and Computer share tips in proofs or canonical WORK. A proof tip
writes its target and exact amount in the unchanged `pwb1:tip` plus one ordinary
same-transaction `pwm1:m` message. Its single owner-directed proof payment uses
existing Mail economics and appears in Inbox/Sent.

A WORK tip writes `pwb1:tip2` with the canonical WORK id and exact Q16 subatoms,
matched to one accepted same-transaction `pwt1:send3` from the payer to the
historical current content owner. It makes no proof tip payment to that owner
and omits `pwm1:` Mail, so it creates no Inbox/Sent delivery. Its separate
546-proof WORK registry payment and WORK movement remain owned by the canonical
WORK transfer. Tips, Log, Search and Growth never add a second payment or value
contribution. The shared prepared review exposes currency, exact amount,
destinations and separate fees; confirmation alone establishes content totals.
Unknown signed tips retain local Transaction recovery evidence with their
currency and exact quantity. Unknown WORK outcomes protect wallet-wide WORK
capacity across tip targets until first-party status resolves them; unavailable
status reads preserve that protection.

## Jobs workspace

Jobs at `jobs.proofofwork.me` and Computer `/?folder=jobs` connects public work briefs, proposals, assignment, delivery and exact client-approved payments in proofs or canonical WORK credit. Versioned `pwj1:` metadata lives in the ordinary Mail body; [JOBS.md](JOBS.md) defines authority, replay, payment and evidence rules. Assignment freezes the selected proposal's currency and exact amount. WORK acceptance adds the canonical same-transaction transfer and its separate registry fee, and Paid requires accepted transfer evidence. Version-1 proof rewards and local drafts remain compatible. Historical contracting parties are fixed addresses and txids; current IDs are display conveniences. Drafts and recovery remain local. Offered rewards are not escrow, pending records are not paid work, and confirmed underlying Mail/Files and WORK economics are counted once.


### Display-read lifecycle and connection recovery

Account displays retain their verified values during refresh or unavailability.
Current spendable/protected proof classifications require a successful curated
wallet read and the relevant reservation evidence. A failed refresh cannot mix
old spendability with a new node total or present unknown funds as protected.
Prior wallet amounts remain explicitly last verified, separate from node total
evidence. Connected-account summaries disclose exact values, source and failure
details through keyboard- and touch-accessible controls.
The curated-output display consumer stops waiting after 15 seconds; a stalled
extension read cannot indefinitely hold a completed node read or the next
display refresh. This deadline does not replace transaction admission.
Their automatic UTXO, full ID reservation and separate credit/WORK/POWB/INCB
lanes pause while hidden and catch up once on return. A workspace/account/network
change cancels obsolete display work. Identical display HTTP reads can share
transport with independent cancellation; fresh transaction preparation and
pre-broadcast reads remain independent. Curated wallet membership is never
replaced by raw node evidence through this optimization. Cancelled delayed
WORK/Growth follow-ups cannot run after leaving the workspace. Shared reads
already serving another consumer retain their existing deadline and validity.

UniSat connection reports bounded account/network stages and releases its busy
control before API hydration. Retry owns one local attempt, ignores obsolete
completion, rechecks active account/network, and can recover already-granted
access from an unresolved authorization prompt or a replaced page. Explicit
Connect first probes authorized accounts; a specific pending-approval refusal
permits one fresh account probe, never repeated approval attempts or inferred
authority. Unresolved approvals are reused only within their owning controller.
A local timeout cannot close an
extension prompt. Connection and cached display data do not authorize spending;
existing fresh admission, reservation and local signing checks remain required.
Drafts, contacts, folders, backups and local recovery evidence are unchanged.

Mobile browsers without an injected provider offer Open in UniSat in the shared
header and Mail onboarding. The public page opens in UniSat's browser through
its `openDapp` app link; approval then uses the same provider connection flow.
The original browser stays disconnected. The handoff sends only the page path
and allowlisted public route parameters, never local drafts, contacts, recovery
records or URL fragments. These browsers have separate local storage; existing
backup/import support remains the explicit way to move supported local data.
No automatic signing, replay of a pending action, or inference of wallet
authority accompanies the navigation. Desktop extension behavior is unchanged.

## WORK batch sends and Mail

The [standalone WORK batch](WORK_BATCH_SENDS.md) flow lives in Wallet transfers,
including Computer's Wallet workspace. Its `batch1` records do not authorize
Mail, Boost or Jobs attachments. The separate [WORK Mail extension](WORK_MAIL_BATCH_SENDS.md)
adds `mailbatch1`: one 546-proof registry payment for up to 256 ordinary Mail
recipients, including all 78 wallets in one transaction. Recipient proof payments
and miner fees remain separate. The entire WORK vector applies atomically while
ordinary Mail remains independently valid. Confirmed history verifies the parent,
complete sibling set and ordinary Mail envelope before displaying derived credits.

Linked-file Mail uses a verified 139-byte pointer. Mail, Files, the Computer
overview and wallet activity distinguish its bytes from the original file size.
The linker's SHA and bytes are checked when the user opens it. One paid delivery
remains one file in Mail history even when it references many storage transactions.
See [Chain Content](CHAIN_CONTENT.md) for discovery, recovery and accounting.
