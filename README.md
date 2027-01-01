# ProofOfWork.Me

The ProofOfWork Computer: local-first, agent-readable identity, mail, files,
pages, AMO markets, credits, wallet transfers, bonds, logs, and growth records
written to ProofOfWork OP_RETURN outputs and signed locally with UniSat.

## Mobile wallet access

Mobile browsers without an injected UniSat provider offer **Open in UniSat**.
The handoff uses UniSat's `openDapp` app link to open the current public page
and workspace inside the wallet browser. Users connect there through the
existing provider approval flow; the original Chrome/Safari tab remains
disconnected. Desktop extension connection and the desktop install link retain
their existing behavior. An install/update fallback remains available.
Only allowlisted public route parameters cross browsers; URL fragments and
unknown parameters are omitted. Local drafts, contacts, and transaction
recovery records are not transferred. Backup/import covers only its existing
supported local-data groups. An app launch is never evidence of connection,
spendability, signing, or a completed transaction.

## License

The ProofOfWork.Me source code is released under the [MIT License](LICENSE),
copyright © 2026 PROOFOFWORKME. The license permits reuse, modification,
distribution, and commercial use subject to its notice requirements.

The ProofOfWork.Me and ProofOfWork names, logos, official domains, and official
network identity are not granted by the MIT License. See
[`TRADEMARKS.md`](TRADEMARKS.md) for the project’s identity guidelines.

## For Agents

Before modifying ProofOfWork.Me, read `SOUL.md`.

This repository is built for agent collaboration. `SOUL.md` explains the project's voice, thesis, and long-term direction. Protocol behavior lives in `README.md`, `PROOFOFWORK_IDS.md`, `PROOFOFWORK_DNS.md`, `MARKETPLACE.md`, and the source code.

Code changes also require [CODE.md](CODE.md), the additive repository protocol
and its complete-discovery, exact-source, local-review and replay contracts.

Public language uses `proofs` for sat-denominated value across ProofOfWork.Me social copy, dashboards, and user-facing labels. Agents must still preserve exact protocol/API names such as `amountSats`, `priceSats`, `paidSats`, `networkValueSats`, and `floorSats`; `proofs` is display language, not a JSON or serialized protocol rename. Public/social copy uses ProofOfWork and ProofOfWork-native language and must not use Bitcoin or BTC. Every ProofOfWork.Me public/social post carries `$WORK $POWB $INCB` unless the user explicitly requests different cashtags. The recurring six-post market structure lives in `SOUL.md`.

## Phase 1 Launch

The public front door is:

```text
www.proofofwork.me
```

The apex domain redirects permanently to the canonical `www` front door:

```text
proofofwork.me -> https://www.proofofwork.me/
```

The front door renders a focused landing page that routes users to the production apps:

```text
id.proofofwork.me
dns.proofofwork.me
domain.proofofwork.me -> https://dns.proofofwork.me/
domains.proofofwork.me -> https://dns.proofofwork.me/
computer.proofofwork.me
desktop.proofofwork.me
browser.proofofwork.me
pages.proofofwork.me        HTML page/app authoring and reviewed publication
boost.proofofwork.me
publish.proofofwork.me
search.proofofwork.me
code.proofofwork.me
jobs.proofofwork.me         public work briefs, delivery and payment receipts
permission.proofofwork.me   wallet-bound on-chain agent permissions
pay.proofofwork.me          on-chain invoices and exact settlement receipts
amo.proofofwork.me
marketplace.proofofwork.me -> https://amo.proofofwork.me/
liquidity.proofofwork.me    read-only WORK buy-back addresses and next listing
credit.proofofwork.me
token.proofofwork.me -> https://credit.proofofwork.me/
tokens.proofofwork.me -> https://credit.proofofwork.me/
wallet.proofofwork.me
work.proofofwork.me
infinity.proofofwork.me
inception.proofofwork.me
log.proofofwork.me
growth.proofofwork.me
```

Production app roles:

- `www.proofofwork.me` is the canonical landing/router page.
- `proofofwork.me` redirects to `https://www.proofofwork.me/`.
- `id.proofofwork.me` is the focused Phase 1 ID registry onboarding app.
- `dns.proofofwork.me` is the focused ProofOfWork DNS `.pow` claim/search app.
- `domain.proofofwork.me` and `domains.proofofwork.me` redirect to `https://dns.proofofwork.me/`.
- `computer.proofofwork.me` is the full ProofOfWork.Me mail/computer app.
  Computer notifications add address transaction history and
  explicit ID-linked history across owners, with separate current owner/receiver
  views, compound transaction evidence, incoming/outgoing filters and local read
  state, backed by the matching indexed notifications API.
  See [Computer notifications](MAIL_ORGANIZATION.md#computer-notifications).
- `desktop.proofofwork.me` is the standalone public read-only file search engine for addresses or confirmed ProofOfWork IDs.
- `browser.proofofwork.me` is the standalone public HTML renderer for ProofOfWork message bodies or verified file attachments by txid.
- `pages.proofofwork.me` is HTML page/app authoring with local drafts, isolated preview, and reviewed publication; the same workspace lives at Computer `/?folder=pages`. See [PAGES.md](PAGES.md).
- `boost.proofofwork.me` is the public Proof-ranked social feed for confirmed Boost posts and profiles.
- `publish.proofofwork.me` is text-only blogging with a dedicated `/write` page, local drafts, full verified articles and Boost's shared profiles, selected PowIDs and engagement. Mail Compose opens the same writer; self-sent articles appear in Inbox and Sent. See [PUBLISH.md](PUBLISH.md).
- `search.proofofwork.me` is read-only discovery across Computer metaprotocols, public content, verified readable files and source transaction evidence. The same workspace lives at Computer's `?folder=search`. See [SEARCH.md](SEARCH.md).
- `code.proofofwork.me` is public source repositories with one confirmed main history, exact UTF-8 file commits, verified source/history/diffs and ZIP downloads. The same workspace lives at Computer's `?folder=code`. See [CODE.md](CODE.md).
- `jobs.proofofwork.me` is public work briefs, proposals, assignment, delivery and client-approved direct payments in proofs or canonical WORK credit, with the same workspace at Computer `/?folder=jobs`. Agreements freeze the reward currency and exact amount; WORK receipts require accepted canonical transfer evidence. See [JOBS.md](JOBS.md).
- `permission.proofofwork.me` manages confirmed wallet-bound agent grants and their replacement/revocation history, also at Computer `/?folder=permission`. Human grant writes use local UniSat review with a mainnet P2PKH wallet and verified output-committing signatures. New grants record a chosen agent fee rate using the shared presets/custom control; older absolute-cap grants retain their original rules. Autonomous signing stays closed until its protected bridge is verified. See [PERMISSION.md](PERMISSION.md).
- `amo.proofofwork.me` is the canonical Autonomous Money Organization surface. Governed WORK units plus ID, DNS, credit, POWB, and INCB sale-ticket markets share this app.
- `marketplace.proofofwork.me` is a retained URI-preserving compatibility route to AMO.
- `liquidity.proofofwork.me` is the read-only WORK buy-back view: the 25,000-proof, 250,000-proof and 2,500,000-proof buy-back addresses, how far each confirmed balance covers its next listing, the next listing chosen by earliest listing block then highest buyer arb, and the WORK, ID and DNS registry addresses. It connects no wallet and has no Computer workspace. See [MARKETPLACE.md](MARKETPLACE.md#work-buy-back).
- `credit.proofofwork.me` is the standalone mainnet credit creation and mint app.
- `token.proofofwork.me` and `tokens.proofofwork.me` redirect permanently to `https://credit.proofofwork.me/`.
- `wallet.proofofwork.me` is the standalone credit wallet for confirmed balances, transfers, listings, delistings, and sale history touching the connected address.
- `pay.proofofwork.me` and Computer `/?folder=pay` provide on-chain invoices, invoice-linked proof or WORK payments, cancellation and verifiable receipts. Version-one production writes remain gated until complete discovery and release qualification. See [PAY.md](PAY.md).
- `work.proofofwork.me` is the standalone WORK credit dashboard and mint page.
- `infinity.proofofwork.me` is the standalone Infinity Bond / POWB market and bond composer.
- `inception.proofofwork.me` is the standalone Inception Bond / INCB market and bond composer.
- `log.proofofwork.me` is the standalone public ProofOfWork Computer log for tx-backed ProofOfWork actions.
- `growth.proofofwork.me` is the standalone public growth dashboard comparing modeled ProofOfWork Computer network value with real confirmed chain value in proofs and USD. Its surface directory follows the canonical app menu plus Mail and Files workspaces, explicitly distinguishing economic lanes, shared carriers, and read-only views. Directory completeness is not new forecast calibration: DNS has live accounting but no dedicated usage forecast; Permission and Jobs reuse carrier assumptions without independent demand curves. DNS and Permission coverage does not add a new value lane. Large headline values use compact presentation with keyboard/touch-accessible exact values and copy controls; the historical scenario origin and calculations are unchanged.
- WORK charts distinguish bounded chart samples from confirmed Computer actions. When historical approximate samples and the verified current Q8 value use different accounting sources, they render as a separate historical line and current marker rather than an implied continuous history. This presentation does not repair or certify historical replay accounting.
- The root landing page can feature public on-chain social proof, with testimonial links pointing directly to their ProofOfWork transactions.
- The landing page links to the current public YouTube overview video.

Standalone app headers and shared footers expose these product menus, in order:

| Menu | Products in order |
| --- | --- |
| Utility | Computer, Desktop, Browser, Pages, Code, Jobs, Permission |
| Identity & social | ID, DNS, Boost, Publish |
| Finance | Wallet, Pay, AMO, Credit, WORK, Infinity, Inception |
| Insights | Log, Growth, Search |

The brand links to Home. Menu labels use sentence case while preserving product
names and acronyms. ID is singular in these menus; the existing IDs workspace
and internal app label remain unchanged. `APP_MENU_GROUPS` in
`src/app/appLinks.ts` supplies the grouped menus from canonical `APP_LINKS`
destinations and local routes. Computer's header uses its Apps launcher and
workspace/layout controls; its rail/dock/launcher and grouped footer keep
products reachable without duplicate header menus. Public social links include
X, YouTube, and GitHub.

[DESIGN.md](DESIGN.md) is the required canonical policy for first-party UI work.
The product design standard follows OpenAI/ChatGPT's restrained interface
philosophy: neutral light/dark surfaces, monochrome navigation and primary
actions, Inter typography, consistent line icons and clear space. Semantic
success, warning and error colors retain their meaning. ProofOfWork.Me uses
its own rounded W identity. `src/assets/proof-mark.svg` is the single vector
source for headers, the Desktop welcome, favicon, touch icon and social assets;
`src/app/appIcons.ts` is the shared app icon catalog. To regenerate current
identity assets, run `node scripts/generate-brand-assets.mjs` (installed Chrome
and Playwright required); an optional output-directory argument allows review
without changing `public/`. Current assets live in `public/brand/20261011/`;
browser icon and social metadata use these versioned paths to refresh cached
branding. Keep legacy public asset bytes intact for previously loaded HTML.
Future identity revisions must use a new asset directory so the deployment
controller can preserve each prior page's complete dependency graph.

### Code v1

Code is available at `code.proofofwork.me`, with a matching workspace inside
Computer. Production verification on **2026-10-07** is
recorded in [audits/2026-10-07-code-v1-production-release.md](audits/2026-10-07-code-v1-production-release.md).
Local standalone preview uses `/?code=1`; Computer uses `/?folder=code`.
`VITE_CODE_ONLY=1` selects its dedicated build. Navigation and release maps
include Code alongside the existing products.

Code creates public repositories and a linear history of one-file puts,
Page references and deletes. Creation txid is repository identity and initial head; every input's
hydrated prevout establishes the immutable address owner. Exact-parent commits
advance only confirmed state. Paths preserve Unicode/case, source preserves
UTF-8 whitespace/newlines, and invalid/stale attempts remain inspectable.
Nonempty uploaded source reuses one verified `source.txt` / `text/plain` Files attachment
up to 60,000 raw bytes. Empty files use an explicit zero-byte Code hash
commitment without an attachment. The aggregate 100,000-byte OP_RETURN script
limit includes all carrier overhead. Each transaction self-pays at least
546 proofs before its carriers, uses ordinary Mail/Files economics once and
adds the separately reviewed miner fee. There is no extra Code registry fee,
Git transport, private repository, branch, merge, ownership transfer or code
execution in v1. [CODE.md](CODE.md) defines the exact wire rules.

**Add existing page** accepts a confirmed Page TXID and repository path, verifies
the exact HTML body or attachment, and signs an additive `pwc1:commit2` reference.
The source remains in its original transaction; a new commit pins its exact
selector, size and hash without republishing HTML. The 60,000-byte limit remains.
Version-one history is unchanged, and source stays inert in Code.

The first-party reads are `/api/v1/code-repositories`,
`/api/v1/code-repository` and `/api/v1/code-page-source`; repository-list responses include complete Code
activity statistics. They remain unavailable
until complete authenticated Core discovery covers earlier uses of the `pwc1:`
marker, including malformed records, canonical positions and source inputs at
a hash-bound checkpoint. Core provides accepted-chain/body/consensus authority;
this record scan does not independently validate block consensus or Merkle proofs. The
supervised indexer `--bootstrap-code-candidates` mode establishes that witness;
it cannot silently append omitted candidates into already sealed canonical
history. Existing post-V5 seals that omitted Code candidates require separately
supervised canonical replay. A recent event page or Search corpus cannot prove
the repository head. Cursors and selected versions retain their snapshot
evidence; failed reads show unavailable state instead of an invented empty tree.

Code's 2026-10-07 release set comprised nineteen managed roots: eighteen
public builds plus NFT's verified Computer alias. Later products extend that
set; historical fourteen- through nineteen-root families remain verifiable.
That Code UI was built from `13ddf6d7f401`;
its discovery repair derived from `ed0fc2c5df56` while retaining the
accepted Audit31 runtime overlay. Historical discovery from height 1 completed at 970323 /
`00000000000000000000d4401afd7a7795ee06e4d333308e61961cece32dd47c`, with no earlier uses
of the marker. Ordinary scanning then extended the complete marker to 970324;
independent fresh public Code reads passed at that exact boundary /
`00000000000000000000bab1afd1d7d07c7b7b177bc836f704f51d3d8b8699ca` on 2026-10-07 at 09:59:55 UTC.
After publication, they passed again at 970328 /
`00000000000000000000989d8a9d2814d1ff919799b7b4aa3e214dcdcf6a8bf1` at 10:17:44 UTC. Wallet signing stays local. Live Code signing
and broadcast were not exercised during release verification.

Jobs changes also require [JOBS.md](JOBS.md), its exact body schema and authority/replay rules. Jobs uses ordinary Mail/Files payments once and introduces no escrow, registry fee or economic formula.

Pages is the approved HTML page/app authoring product for
`pages.proofofwork.me` and Computer's Pages workspace. It reuses confirmed
identity, verified Code HTML, Files, Browser, and reviewed Mail publication.
See [`PAGES.md`](PAGES.md) for execution isolation, draft storage, publication
and root/one-level child `.pow` page links. Root admission keeps opening
970426; additive child page links open at 970499, bound to predecessor
`00000000000000000001683a72df9a22322b2117aab9a1b264c5284045702d51`.
Both require complete independent canonical coverage. Production acceptance
requires the Browser/DNS V5/22 managed-surface release and the mandatory
local/GitHub/main/source synchronization check. Earlier Pages V4/21 acceptance
remains historical release evidence.

### Audit Workflow

Audit standalone public apps before the full Computer shell: Home, IDs, DNS, Desktop,
Browser, Boost, Publish, Search, AMO, Credit, Wallet, WORK, Infinity, Inception, Log, and Growth come
first. `computer.proofofwork.me` comes last because it embeds and cross-checks
the same protocols, workspaces, and read models in one integrated ProofOfWork
Computer.

An audit should move in this order:

1. Reproduce the visible issue on the named production surface.
2. Verify the underlying chain/API truth with first-party endpoints and
   regression scripts.
3. Patch only the responsible code or documentation scope.
4. Run the production verification gates that cover the touched surface.
5. Deploy after the fixed production surface is checked.
6. Commit the exact reviewed scope.
7. Draft concise public copy that says what was hardened without inventing
   numbers from stale screenshots.
8. When the user-approved workflow includes production verification, commit,
   deploy, and push, provide tweet-ready public copy immediately unless the
   user explicitly says not to.

### Upgrade SOP

From this point forward, every application upgrade must be tested locally
before production changes. Local proof means running the app or affected
service from the exact candidate commit, exercising the touched standalone
surface and the matching Computer shell path when one exists, running the
relevant regression and math gates, and comparing protocol outputs against
first-party full-node/indexer truth.

Production deploys are allowed only after that local result is green and
reviewed. A release should be staged from one exact commit, have rollback
evidence, preserve the public app's availability, and avoid any known breakage
to confirmed reads, wallet preparation, broadcasts, Log/Growth/WORK/AMO
surfaces, or protocol accounting. If the local app, indexer, full-node checks,
or regression gates disagree, production stays closed until the cause is fixed.

Protocol math is not optional implementation detail. Balances, supply, floors,
issuance, listing terms, fees, ordering, and network value are hard functions
declared on chain or in the canonical protocol docs. They must use exact
integers, explicit scales, canonical ordering, and replayable evidence. Binary
floating point, rounded display values, stale snapshots, or guessed units must
never become arithmetic authority. Any math path that cannot be independently
verified by someone running the ProofOfWork Computer, its indexer, and a full
node must fail closed instead of publishing or mutating state.

### Commit Hygiene

Every approved repository update ends with a hygiene pass, whether or not it is
committed:

```bash
npm run hygiene:fix
npm run hygiene:check
```

The fixer removes only explicitly allowlisted, ignored, rebuildable local
artifacts. The checker audits required docs, note classification, generated
artifact drift, broken relative Markdown links, tracked transient files, and
hook installation. Agents still make the semantic decisions: review `SOUL.md`
and the canonical docs for impact, inspect tracked notes and files for genuine
staleness, review `git status` and the final diff, and run the relevant tests.
Old protocol history, audits, ledgers, refund records, incident evidence, and
intentional release artifacts are not stale merely because they are old.

The repository hooks run the staged checks before each commit and validate the
commit trailers described in `REPOSITORY_HYGIENE.md`. CI repeats the same
policy for pushed commits; a provably mechanical server merge may inherit its
reviewed parent attestations, but a content-altering merge cannot. Do not use
`--no-verify` or bypass the hygiene CI without explicit user approval.

### Public page discovery

Every public product has its own initial HTML title, description, canonical
root, social preview metadata and structured description. The shared catalog
in `src/app/seoMetadata.mjs` supplies both focused builds and browser navigation.
Computer tabs identify the active workspace; verified article, repository and
job readers may supply their public title and a bounded description. Drafts,
wallet data and local filenames never supply document metadata.

Product roots contain a JavaScript-free introduction and real product links.
The same public explanation and directory remain available through the footer's
About disclosure, with a visible introduction on Home. Interactive application
data still uses the existing verified readers. Confirmed mainnet Publish articles
also arrive as verified server-rendered text, with article-specific metadata and
the same exact body verification used by the API. Longer articles use an explicitly
partial bounded view and a link to download the complete verified text; shorter
articles include the complete body. Other public detail views continue to use
their browser readers.

Each canonical host serves its own `robots.txt` and `sitemap.xml`. Publish adds
a JavaScript-free `/articles` directory and `/articles-sitemap.xml`, containing
confirmed original article URLs from a complete bounded discovery snapshot.
Other public detail requests use a separate application document without an incorrect
product-root canonical. Their browser metadata preserves meaningful article,
repository, revision, file and job references. Writers, account/workspace routes,
test networks and search/filter states are excluded from indexing and sitemaps.
Unverified profile names do not establish stable canonical identity. Unsupported
paths return HTTP 404; existing Browser deep links and Publish `/write` remain
available. Search discovery metadata never establishes protocol authority.

`npm run check:seo` checks the metadata/build contract; `npm run check:seo:live`
verifies all public product documents, crawl files, missing paths and selected
public/private route responses. `npm run check:seo:caddy -- --caddy /path/to/caddy`
checks routing against a supplied production-compatible Caddy binary on loopback.
`npm run check:publish:ssr` checks the article reader, HTML renderer, HTTP service
and guarded installer. `npm run check:publish:ssr:live` verifies public article
HTML, exact text, discovery and missing-article responses. See [PUBLISH.md](PUBLISH.md)
for the content authority and failure contract.
Browser coverage also checks navigation, verified
detail metadata and draft isolation. Release acceptance retains the complete
22-root build, repository hygiene and mandatory source synchronization gates.

### Shared product interface

The user approved the full product UI upgrade on 2026-10-10: the shared design
covers every public app and every embedded Computer workspace. The 2026-10-11
identity update establishes OpenAI/ChatGPT's quiet design philosophy as the
continuing standard: neutral surfaces, monochrome identity, navigation and
primary actions, and Light, Dark, or System appearance. The project retains its own
mark; [DESIGN.md](DESIGN.md) distinguishes published OpenAI reference principles
from our own visual tokens, implementation choices, and acceptance requirements.
Inter Variable is the interface, body, and display-heading family; IBM Plex Mono
is reserved for txids, addresses, protocol evidence, and other exact fields.
The font assets are self-hosted by the application build. The shared interface
layer follows legacy and feature styles so standalone and embedded tools use
the same hierarchy, controls, and evidence presentation.
The unused Space Grotesk package and legacy family references have been removed.
Pages loads its editor on entry, with a local loading boundary that keeps
Computer navigation available. Other workspaces no longer eagerly load the
Pages editor or its styles. This changes loading only; draft storage, protocol
verification and local wallet authority retain their existing rules.
Use readable 12/14/16px text roles, the shared 8/12/16px spacing and radius
rhythm, and sentence-case interface labels with preserved acronyms and product
names. Publish's first-party article reading body uses Inter; user-authored HTML,
source content, and provider video controls retain their own presentation.

The shared header has an accessible Appearance menu with Light, Dark and System
choices. The choice is remembered in the browser across public product hosts;
System follows the device. Switching applies immediately without remounting the
workspace, disconnecting a wallet or losing a draft. This display preference is
outside the organization-backup allowlist.

Reusable UI primitives include surfaces and toolbars, segmented tabs, status
chips, and metric-value containers. Shared domain navigation becomes a
viewport-contained sheet on narrow screens, the Computer exposes a compact
mobile task bar, and section navigation can collapse into horizontally
scrollable local controls. Keyboard focus, Escape dismissal, focus return,
reduced motion, and minimum 44-by-44-pixel targets are part of the component
contract.

Exact balances, prices, counts, proof values, Q16 WORK amounts, addresses, and
txids must remain readable and copyable without bleeding into adjacent cards
or creating document-level horizontal overflow. Components contain their own
long values with tabular figures, local overflow, and explicit copy/reveal
behavior where needed. Display formatting never changes the canonical integer
or decimal-string value used by protocol and read-model code.

An address that starts with `bc1`, or `tb1` on a test network, is also valid in
all capital letters, and many QR codes use them. Records name an address by its
exact text, and wallets and the chain use small letters, so credits or an ID
sent to the capitals would belong to nobody. Every form that pays an address,
saves it as a contact or writes it into a record therefore turns a complete one
into small letters as it is typed or pasted, and an ID that stores one is paid at
the small letters.
Searches ignore letter size. Everything else stays as typed. A purchase still
repeats the receive address its listing locked, letter for letter. The API, the
indexer and records already on chain keep their own rules. The code is in
`src/shared/bitcoin/typedAddress.mjs`.

Account counts and empty states require a connected account and a verified
read. A disconnected or unread mailbox, ID collection, or credit balance is
qualified instead of displayed as a confirmed zero. Bond preview counts and
empty-history claims remain unknown until the complete book is verified.
Computer-embedded Boost profile and timeline routes retain the Computer host.
Public search and generated HTML source have persistent labels; miner-fee
controls display proofs/vB while protocol/API rate fields remain unchanged.
The responsive target checks include ordinary links as well as buttons.

YouTube video URLs in Boost posts, replies, reboosts, quotes and previews render
thumbnail/play cards. Publish renders the same cards after its exact article-body
verification, and in the local writer preview. Cards are separate from the source
text: original characters and article byte/hash commitments remain unchanged.
Playback loads YouTube only after activation, with native controls and an Open on
YouTube fallback. External video availability is separate from confirmed chain
evidence. Existing posts acquire this display behavior without new transactions.

A Boost that links to a tweet can keep a permanent copy of it. In the post
composer, standalone and in Computer, "Snapshot this tweet" appears when the
text holds a tweet link. The poster can keep the tweet text, a screenshot, or
both. The text is loaded through this node's preview route, never from X in the
browser, and stays editable; when X does not return the tweet the poster types
it. A screenshot is the poster's own image, shrunk on the device to WebP at 560
or 400 pixels wide, aiming for 15,000 bytes, and attached as the post's one
file. The composer shows the exact copy, its size and an estimated miner fee
before signing. It offers the option only after the node answers its preview
route, so a node that would drop the snapshot is never sent one. The reply
composer and Mail's Boost option do not offer snapshots.

Feed, post, quote and reboost views show a committed copy as a tweet snapshot
card: handle, optional name, the time for snowflake IDs, the text, and a link
to the tweet. The card is labelled as the poster's copy, not checked against X.
It loads nothing from X: no script, no iframe, no avatar. A Boost the node's
hide list withholds shows "Tweet snapshot hidden" instead.

### Computer Focus and Desktop layouts

Computer supports two layouts, **Focus** and **Desktop**, with a visible
switch. The user approved the UI release on 2026-10-10. Focus is the first-visit
default; the browser remembers a valid choice under `proofofwork-me-computer-layout-v1`. Invalid or
unavailable appearance storage falls back to Focus and keeps the switch usable.
This preference is outside the supported organization-backup allowlist.

Both layouts open the same existing workspaces and use the same wallet, network,
transaction review and signing paths. Changing the layout retains the current
workspace, shareable route, open drafts, selections and Browser tab state. Focus
uses an app rail and separate Mail folders; Desktop uses a dock, app launcher and
one active workspace window, with Wallet and Files overviews from the existing
account read state. Disconnected, loading and unavailable reads stay explicit;
overview cards cannot invent balances or file records. Independent movable app
windows are outside this release scope.

Computer's header uses Apps and its workspace/layout controls as primary
navigation. Standalone grouped menus remain in public headers and the shared
footer. The desktop header retains a readable full brand title; compact screens
may use a deliberate second row for layout/local-data controls with 44px targets.

The Computer shell and its workspaces use the shared product interface, including
Light, Dark, or System appearance. Self-hosted fonts, exact-value presentation,
keyboard focus, 44px controls, and isolated local wallet signing remain required.
Computer's Desktop layout is distinct from the public read-only app at
`desktop.proofofwork.me`. Home and Growth remain standalone surfaces; the Computer
launcher retains its existing apps, including Mail, Files, and local Contacts.

The approved release follows the existing production verification and release
synchronization workflow. Its completion requires the exact released source
across GitHub `main`, primary local `main`, local preview and production, with
`npm run check:release-sync` passing.

### Computer task continuity

The approved continuity update retains Mail, Code, Pages and Browser tasks while
switching Computer workspaces in either Focus or Desktop. Task navigation is
memory-only and scoped to the current network and address; existing local drafts
keep their own storage rules. Returning restores fields, selections and source
references, then verifies chain content again where required. Inactive workspaces unmount, and navigation
never restores Run app permission or transaction consent.

Verified Code HTML, Browser source and Pages links can continue inside Computer
with an explicit return path. References retain their exact network, transaction,
version and path where applicable; a network mismatch requires the user to select
the matching Computer network. See
[the continuity contract](MAIL_ORGANIZATION.md#computer-task-continuity)
for retained state, handoffs and authority boundaries. Release completion still
requires production verification and the mandatory source synchronization check.

Official YouTube:

```text
https://www.youtube.com/@proofofworkme
```

The Phase 1 registry onboarding flow is:

```text
id.proofofwork.me
```

This subdomain renders a focused mainnet ProofOfWork ID claim app from the same codebase. It must use the canonical registry address and the same `pwid1:r2` protocol as the full mail app.

Canonical mainnet registry:

```text
bc1qfwytlzyr3ym3enz2eutwtjsf9kkf6uqkjydk3e
```

Launch invariants for future developers/agents:

- Do not create a second registry address for Phase 1.
- Do not create a separate ID protocol for `id.proofofwork.me`.
- Do not make pending IDs routable in compose.
- Do not show X verification actions for unrelated public registry rows.
- Keep wallet signing local. The app must not handle seed phrases or private keys.
- Keep IDs case-insensitive and normalized to lowercase for comparisons.
- Keep the real ID size cap tied to the aggregate 100 KB OP_RETURN data-carrier limit, not arbitrary character rules.

The focused DNS claim/search flow is:

```text
dns.proofofwork.me
```

This subdomain renders a mainnet `.pow` claim/search app from the same codebase.
It uses `domains@proofofwork.me` as the registry identity, the confirmed
mainnet DNS registry address, and the `pwdns1:r1` registration protocol. Users
type the bare prefix, such as `alice`; the app implies and displays `alice.pow`.
DNS registrations cost 1,000 proofs and do not include PGP keys. DNS AMO actions
live in `amo.proofofwork.me`, not in the focused claim app.

Confirmed `.pow` owners can manage one-level subdomains such as
`abc.alice.pow` through owner-authorized self-messages. Subdomain create,
update, and revoke records bind to the parent's current ownership event;
every accepted confirmed parent transfer or purchase invalidates the previous
children, including a transfer back to the same wallet. Each action returns
at least 546 proofs to the signing owner before the protocol record, plus
miner fee. Children inherit the current parent resolver unless explicitly
overridden. The DNS app, Computer's DNS workspace, and its AMO DNS panel expose these controls;
subdomain trading and delegation are outside this version. Advanced DNS on
standalone DNS and Computer inspects, sets, replaces and clears root and active
one-level child links to confirmed HTML txids, with current status, pending
actions, history and Browser links. Pages uses the same canonical records and
signing preparation; confirmed links created in Pages automatically appear in
Advanced DNS on refresh. Root `page1`
links retain their ownership-epoch rules; additive `subpage1` links also bind
the original accepted child create tuple. Resolver updates retain a link;
revoking/recreating the child or transferring/purchasing its root invalidates
the old link. Each action self-pays at least 546 proofs to the root owner plus
miner fee, without an additional registry or network-value contribution. See
[`PROOFOFWORK_DNS.md`](PROOFOFWORK_DNS.md) for activation, authority,
discovery, and replay rules.

## What It Does

- Connects UniSat.
- Switches UniSat between testnet4, testnet3, and mainnet.
- Sends ProofOfWork payments to one or more recipient addresses or confirmed ProofOfWork IDs.
- Builds a PSBT with ProofOfWork payment outputs, ProofOfWork.Me OP_RETURN outputs, and change.
- Uses UniSat to sign the PSBT, then broadcasts signed hex through the first-party ProofOfWork node API.
- Verifies that wallet signing did not change the intended inputs, outputs, values, or OP_RETURN payloads, and rejects a broadcast response whose txid differs from the locally decoded signed transaction.
- Shows the txid and an external explorer link.
- Scans the connected address for incoming and sent ProofOfWork.Me OP_RETURN payments.
- Refreshes on demand to rescan address mail and check pending transaction statuses.
- Keeps unconfirmed inbound mail in Incoming until it confirms.
- Shows confirmed inbound mail in Inbox.
- Tracks local broadcast attempts as pending, confirmed, or dropped.
- Keeps pending and dropped broadcasts in Outbox.
- Checks pending broadcasts with the full transaction lookup so missing txs become dropped instead of staying pending forever.
- Lets dropped broadcasts be rebuilt from their local draft data; users must sign a fresh transaction to resend.
- Recovers confirmed sent mail from chain data, so Sent and Files do not depend only on browser history.
- Sorts Incoming, Inbox, and Sent by highest proofs, newest, oldest, or thread.
- Supports an optional Subject field written into the ProofOfWork.Me OP_RETURN protocol.
- Replies to a message by embedding the parent txid so messages can form threads.
- Supports Reply All for multi-recipient messages.
- Supports CC in compose as visible additional payment-output recipients. The sender's local app preserves To/CC roles for sent mail; the chain itself only exposes recipients as payment outputs.
- Lets any connected mainnet sender with authoritative spendable WORK attach canonical WORK credit to a message, keeps Infinity Bond WORK attachments on the V1 sender allowlist, and lets any connected mainnet holder with an authoritative confirmed WORK balance attach spendable WORK to an Inception Bond. The transaction writes the normal payment and `pwm1:` payloads first, then the WORK registry mutation payment and the era-valid atomic WORK payloads (`pwt1:send2` before the Q16 activation boundary, `pwt1:send3` afterward) in the same locally signed transaction. The additive [Mail batch extension](WORK_MAIL_BATCH_SENDS.md), once separately declared and ready, uses one `mailbatch1` carrier and one 546-proof registry payment for up to 256 ordinary Mail recipients; recipient proof payments remain separate.
- Infers the sender from transaction inputs instead of storing an address in OP_RETURN.
- Shows self-sends in Incoming/Inbox and Outbox/Sent based on confirmation state.
- Auto-saves one local draft per wallet and network until the message is broadcast or discarded.
- Favorites confirmed mail locally so important messages stay easy to find.
- Archives messages locally so they leave Inbox/Sent without deleting the on-chain record.
- Lets users create local custom folders and file confirmed mail into any folder name.
- Saves local Contacts for addresses or confirmed ProofOfWork IDs.
- Adds confirmed registry IDs to Contacts from the Computer app's ID registry rows.
- Uses saved Contacts as compose suggestions.
- Accepts multiple compose recipients separated by commas, semicolons, or new lines, with removable recipient chips.
- Exports and imports local app data backups for contacts, drafts, archives, favorites, custom folders, and broadcast tracking.
- Reviews prepared Mail destinations, exact payments, WORK attachments, registry
  payments, miner fee, and change before local wallet signing. Unknown broadcast
  outcomes retain the draft and signed txid for inspection before another send.
- Reviews ID and .pow registrations, ID receiver/owner changes, and direct credit
  transfers before requesting a local wallet signature. Exact prepared destinations,
  registry payments, miner fees, change, and public protocol records remain inspectable.
  Fresh state and funding are checked before signing and broadcasting. Local action
  receipts retain the signed txid before a broadcast attempt; unknown outcomes block
  another action, and pending receipts block repetition of the same task until a
  first-party status check reports confirmation or dropping. Task fields can be
  restored from receipts for inspection; restoration never submits a transaction.
  Receipts are browser-local recovery evidence, excluded from organization backups,
  and cannot establish ownership, routing, balances, or settlement.
  Transaction recovery appears as a compact, initially collapsed section below
  the app header. Account/workspace entry and header Refresh check unresolved
  receipts through the first-party status endpoint with at most two concurrent
  reads. Unknown or unavailable evidence preserves retry protection. Confirmed
  and dropped receipts remain inspectable in collapsed resolved history; no
  recovery record is deleted by the interface.
- Reviews AMO ID, DNS, credit, and bond listing, seal, delisting, and purchase
  actions with exact payments and ticket evidence. Seller sealing first reviews
  the reusable authorization; publishing it requires a separate transaction review.
  Buyer funding excludes the seller ticket input; delisting separates returned
  ticket value from wallet cost. Fresh confirmed terms and unspent ticket evidence
  are required before signing and broadcast. WORK intent estimates remain distinct
  from confirmation-frozen settlement quantities.
- Previews local restore replacements before writing; absent groups remain
  unchanged, concurrent local changes stop the restore, and failed writes attempt
  recovery with explicit reporting if recovery is incomplete. Theme preference
  is outside the current backup allowlist.
- Supports one small attachment per message, capped at 60,000 bytes before encoding.
- Adds a desktop-style Files section for confirmed attachment-only browsing, filtering, sorting, in-app previews, download, and opening the source message.
- Previews images, PDFs, audio, video, text, Markdown, JSON, and code files directly in the app, with copy support for text/code content.
- Adds a standalone public Desktop app that searches any ProofOfWork address or confirmed ProofOfWork ID and displays/previews confirmed public attachments without a wallet connection.
- Adds a standalone public Browser app that loads a txid, renders HTML from a message body or verified `text/html` attachment in a sandbox, and exposes a Computer-native HTML template.
- Browser and Computer expose authored transaction, `.pow`, and HTTPS links through **Page links**. The static viewer can display hash-pinned raster images from confirmed linked Files. [Pages reference syntax](PAGES.md#browser-page-links-and-images)
- Keeps wallet signing outside Browser-rendered HTML pages.
- Exposes Browser as a first-class Computer sidebar workspace, so HTML pages are part of the ProofOfWork Computer and not only a standalone subdomain.
- Adds the Pages authoring surface and Computer workspace for
  HTML/CSS/JavaScript source, templates, local drafts, import/export, confirmed
  identity insertion, and verified HTML Files reuse. Static Browser preview is
  the default; explicit Run app uses an isolated inline-script iframe without
  network or wallet access. Publication stages into existing Mail review and
  local wallet signing, preserving any existing unsent Mail draft.
- Supports owner-controlled root `.pow` page links: Pages reviews
  set/clear against the current confirmed ownership epoch, and Browser can
  resolve `alice.pow` to independently verified static HTML from its confirmed
  linked txid. Payment resolver state stays separate; transfers invalidate
  prior links, pending actions never route, and complete checkpoint coverage
  is required. Mainnet admission opens at 970426 only with complete independent
  canonical page-link coverage.
- Launches Boost as a 140-character ProofOfWork social protocol from Mail compose and the standalone “What’s happening?” composer. Original posts self-send to the sender address, while likes, replies, and reboosts pay at least 546 proofs to the current Boost owner; each confirmed owner-directed payment is added to the original Boost’s proof signal. Posting, replies, likes, and reboosts expose the shared miner-fee-rate control instead of fixing transactions at the 1 sat/vB default. Follows and unfollows send their existing 546-proof payment to the addressed profile. Reboost and quote interactions render the referenced post, optimistic action state, detail/reply views, and transaction status or failure in the shared status bar. The public Boost app can connect UniSat for paid actions, signed display-ID intent, current-owner transfers, follower/following timelines, and owner listing actions after the original Boost tx confirms. The Boost registry receives its 546-proof mutation fee only for direct transfers and listing-sale mutations; confirmed ownership changes route future engagement revenue to the new owner, while historical registry-paid social actions remain replayable.
- Recognizes the canonical `Welcome to ProofOfWork.Me.html` transaction by txid only after its body or attachment has been returned and verified from chain-backed API data; the client does not synthesize replacement file contents.
  Public Desktop fetches the canonical welcome transaction independently for every mainnet address lookup, including empty addresses. Its confirmed HTML appears as a shared system reference, separate from the address-owned public file count. Failed verification shows an explicit unavailable notice and Refresh retries; other networks do not inherit the mainnet reference. The original transaction bytes, sender, timestamp, proof value, and Browser link are preserved.
- Projects Browser-readable HTML message bodies into Files/Desktop as virtual `.html` files, so users can send HTML as a message body without needing an attachment.
- Supports fractional miner fee rates, including sub-1 proofs/vB values like `0.15`. Boost, Publish and Computer share the remembered social fee choice. Social funding prefers economical change over unnecessary remainder absorption; unavoidable extra fees and the estimated effective rate remain explicit before signing.
- Uses the correct external explorer path for the connected chain, including `/testnet4`.
- Registers and scans mainnet ProofOfWork IDs through the canonical registry address.
- Registers and scans mainnet ProofOfWork DNS `.pow` names through the `domains@proofofwork.me` registry address. The focused DNS app accepts the bare prefix and implies `.pow`; DNS records do not carry PGP keys.
- Exposes DNS beside IDs in the Computer sidebar and mobile More navigation at `/?folder=dns`. The shared Mainnet workspace supports claims, search, owned names, public records, and owner-controlled subdomains. Refresh and interrupted registration/subdomain task recovery remain inside Computer; root management and trading open its AMO DNS tab.
- Searches ID registry records, owned IDs, pending ID events, AMO listings, and registry supply views across the app.
- Searches DNS registry records, owned `.pow` names, pending DNS events, and DNS AMO listings across the DNS and AMO surfaces.
- Lets current ID owners update the receive address or transfer ownership through paid on-chain registry events.
- Resolves confirmed ProofOfWork IDs as direct transfer targets, so ownership can be sent to an ID's current owner/receiver instead of manually pasting the raw address.
- Lets ID management receive fields accept confirmed ProofOfWork IDs, resolving them to raw ProofOfWork receive addresses before writing registry events.
- Lets current ID and DNS owners publish on-chain AMO listings, seal them, delist them, and execute buyer-funded transfers. AMO is tabbed by asset class: IDs, DNS, Credits, Bonds, and Boost sale-ticket markets are live.
- Shows pending ID receiver updates, direct transfers, listings, seals, delistings, and AMO buys to wallets touched by the event, so both sender and receiver can track in-flight ID changes before confirmation.
- Exposes AMO as a first-class Computer sidebar workspace, not just a buried ID panel.
- Exposes Credits as a mainnet-only creation and mint surface, a Wallet surface for balances, transfers, listing actions, and sale history, a dedicated WORK credit dashboard, and Infinity Bond / POWB plus Inception Bond / INCB workspaces in the Computer shell. Credit creation pays the built-in index fee to `tokens@proofofwork.me`; mints, transfers, listings, seals, delistings, and buys pay each credit's own registry at the owner-set price or mutation fee.
- Filters active AMO listings by sale-ticket outspend state, using Bitcoin Core spend checks when configured, so a spent ticket leaves the active book even if a cached summary snapshot is still warming.
- Excludes every active ProofOfWork ID and credit sale-ticket outpoint owned by the connected address from generic funding selection, independent of the currently open app or asset scope.
- Treats `seal5` as signature publication without moving the original sale-ticket anchor. A legacy seal transaction that actually spends that anchor closes the listing because the ticket is no longer buyable. If an indexed or cached projection has `closeTxid` equal to `sealTxid`, AMO recovers it only when first-party outspend truth proves the original listing ticket is still unspent.
- Promotes pending credit listings into confirmed listing state without duplicating them, so WORK and other credit books do not show stale pending shadows after confirmation.
- Pending V8 WORK listings hold a conservative exact amount from verified wallet capacity, so additional listings can use the remaining WORK and separate spendable proof UTXOs. Unknown bounds keep spending paused. Out-of-order wallet UTXO refreshes cannot overwrite newer balances or errors.
- Preserves credit sale-ticket seal metadata when pending listings promote to confirmed state, so WORK listings stay sealed or sealing across cache refreshes.
- Preserves local pending credit listings and seals across wallet/token refreshes until the canonical API sees the same listing, seal, closure, or sale, so seller action buttons do not blink away while the indexer catches up.
- Blocks duplicate credit listing seals once a valid seal is already known for the active listing.
- Shows credit market books with All, Sealed, and Unsealed views where sale-ticket status applies. Sealed means the sale-ticket seal is confirmed and buyable; pending seal rows remain visible in All/Unsealed as sealing status. Active books can sort by price or arbitrage, while sales/listing logs stay ordered by confirmation time.
- Keeps confirmed, unspent, buyable sealed listings in AMO summaries even when ordinary active-listing previews are capped, so older sealed inventory remains visible in Buy and public order-book views.
- Paginates credit sales/listing logs from the API so every listing, closure, and sale remains inspectable instead of being limited to a preview.
- Separates AMO credit activity into Listings, Seals, and Sales tabs backed by
  additive `token-history` read projections. Listings include listing creation
  and retained non-sale closure/delist evidence, Seals expose distinct seal
  transactions, and Sales expose settled purchases. The existing mixed
  `market-log` response remains compatible, and the active All/Sealed/Unsealed
  order-book filters remain a separate inventory control.
- Prunes dropped pending WORK and credit transactions from live pending overlays after liveness checks, so stale mempool ghosts cannot distort transfer visibility, listing visibility, balances, floor, or network value.
- Credit mint surfaces treat confirmed history as canonical mint-out, but pause user mint actions when confirmed plus pending mints would fill the remaining supply. Pending mempool records are not final, but the UI avoids letting users pay for likely overfill attempts, and WORK summary data must replay confirmed mints instead of trusting stale partial supply totals.
- Exposes Growth as a public dashboard for modeled ProofOfWork Computer network value versus real confirmed registry, log, file, AMO, and Credit value metrics.
- Computes WORK, Infinity, Inception, Growth, Log, and livenet credit/token views from one canonical confirmed ledger snapshot, so public searches, logged events, and network value cannot diverge after refresh.
- Keeps the IDs workspace limited to registration, receiver updates, and direct owner transfers.
- Keeps `id.proofofwork.me` registration-only. ID management and AMO flows live in the Computer app and the standalone AMO app.
- Keeps `dns.proofofwork.me` focused on root claims, search, and owner-controlled subdomains. Root resolver updates, transfers, and trading remain in the Computer AMO workspace and the standalone AMO app.
- Paginates the ID registry's confirmed transaction history and separately merges mempool transactions before applying first-confirmed-wins.
- Reads registry, mail, files, pagination, wallet UTXOs, transaction preparation data, broadcast status, live BTC/USD, WORK floor, Infinity/Inception summaries, and app metrics through the first-party ProofOfWork OP_RETURN API.
- Uses `/api/v1/consistency` and `npm run audit:ledger` as the regression gate for livenet ledger coverage across Log, Growth, WORK, Infinity, Inception, and credit/token history.
- Uses explicit pagination for registry, AMO, credit, wallet, log, and growth data views so large confirmed datasets remain inspectable without relying on infinite scroll.
- Treats ProofOfWork IDs as case-insensitive names capped by the aggregate 100 KB OP_RETURN transaction limit, not arbitrary character rules.
- Resolves ProofOfWork IDs in the compose recipient field only after a confirmed registry record exists; pending IDs cannot receive routed mail yet.
- Re-checks the full registry immediately before broadcasting an ID registration to block stale duplicate claims.
- Opens a prefilled X post to verify only IDs owned by or routed to the connected wallet.
- Renders a dedicated Phase 1 ID claim experience on `id.proofofwork.me` using the same registry protocol and address.

## Production OP_RETURN API

Production builds are wired to a first-party ProofOfWork OP_RETURN API.

The API entrypoint is:

```text
server/proof-api.mjs
```

Production routes the API through the same app domains:

```text
https://www.proofofwork.me/api/*
https://id.proofofwork.me/api/*
https://dns.proofofwork.me/api/*
https://computer.proofofwork.me/api/*
https://desktop.proofofwork.me/api/*
https://browser.proofofwork.me/api/*
https://pages.proofofwork.me/api/*
https://code.proofofwork.me/api/*
https://jobs.proofofwork.me/api/*
https://permission.proofofwork.me/api/*
https://search.proofofwork.me/api/*
https://boost.proofofwork.me/api/*
https://publish.proofofwork.me/api/*
https://amo.proofofwork.me/api/*
https://credit.proofofwork.me/api/*
https://wallet.proofofwork.me/api/*
https://work.proofofwork.me/api/*
https://infinity.proofofwork.me/api/*
https://inception.proofofwork.me/api/*
https://log.proofofwork.me/api/*
https://growth.proofofwork.me/api/*
```

Current production behavior:

- Confirmed stable mainnet registry, Log, credit/token, marketplace, summary, event, mail/file, and tx-status reads go through the ProofOfWork API and use the PostgreSQL proof index where the read flag supports that surface.
- The proof index is a fast replayable read model, not a separate source of truth. Confirmed chain data remains canonical, and every tx-backed record should keep its txid available for normal explorer/mempool verification.
- Canonical block replay stores normalized full-node transaction inputs, outputs, decoded OP_RETURN records, and spend links alongside the replayable event projections. These tables are a speed and audit plane over Bitcoin Core data, not a new truth source.
- The production proof index is the default read model for confirmed Log, Event History, address mail, registry, credit/token, marketplace lifecycle, WORK, Growth, and tx-status reads where enabled. Fresh summary reads validate the stored canonical checkpoint against Bitcoin Core; volatile mempool state, raw transaction data, UTXO/outspend checks, signing support, and broadcasts still use the first-party node/API path.
- Stable summary reads may serve the latest hash-verified coherent checkpoint and expose `served: last-good`, indexed height, Core tip, lag, and snapshot id. A requested fresh summary must contain one coherent snapshot at the exact verified Core tip; otherwise it fails closed with HTTP 503 instead of relabeling stale data as fresh.
- Stable Log, Log-history, and consistency reads follow the same rule: they bind every returned row to that one authenticated snapshot and recheck its block hash against Core after the relational read. The confirmed count must equal the count that snapshot proves. Pending items can be added, dropped, or confirmed before the next snapshot, so a pending difference does not block the read: totals count the rows served, and `snapshotPendingCount` reports what the snapshot recorded. Exact txid Log searches authenticate only their bounded event ids and canonical transaction rows instead of materializing the full activity ledger. Stale cursors, rows outside the pinned snapshot, and unproved exact txid misses fail closed. Background catch-up may keep the last-good UI readable, but fresh reads, signing preflights, and broadcasts remain unavailable until their required canonical index and summary state are at the exact Core tip. Exact-tip index truth comes from the canonical height and hash matching Core; worker-heartbeat age remains an operational health signal and must not falsely block a zero-lag wallet read.
- Log summary availability and history-page availability are separate. An unavailable page remains visible as an error with a retry path; a retained summary preview cannot claim complete pagination. Display merging preserves canonical event identities, including different batch recipients in the same transaction. Explicit refresh binds the summary and first history page to the same checkpoint. When a history page is refused because its snapshot was replaced, the page reads the summary once more, past the browser's saved copy, and shows the first page of the new snapshot.
- Paginated transfer history presents verified senders, recipients and exact amounts, including each batch child and its aggregate parent. Missing display fields are projected from existing evidence without changing amounts, fees, event identities or stored presentation text.
- The hot index worker always attempts confirmed block catch-up before pending cleanup. Only an explicit `POW_CANONICAL_TX_CONTENT_INVARIANT` emitted for malformed canonical transaction content may enter persisted, alert-visible no-progress containment with bounded exponential retries. Core/RPC, verifier HTTP, database, abort, and timeout failures remain retryable and still exit after the configured threshold so systemd can recover them. `/health` exposes a contained failing block, txid, checkpoint, repeat count, and next retry while readiness remains red.
- The mail and Log parsers normalize `pwm1:m:powb` as `infinity-bond` and `pwm1:m:incb` as `inception-bond` for event/search/Growth accounting while still projecting both into the mailbox model. POWB remains one-for-one with confirmed recipient proof payments. INCB issuance equals direct bond proofs plus valid same-transaction WORK valued at the send-time oracle: the last confirmed green canonical live WORK summary at H-1, hash-bound to the exact previous block. Every transaction in the bond block is excluded. One whole proof of fixed value issues one INCB. Confirmation fixes that issuance value; later WORK value changes do not reprice INCB. Self-sends are the self-recipient case and appear in both Inbox and Sent.
- Mail subjects and bodies are separate protocol fields. `pwm1:s` is header metadata, while `pwm1:m` is the durable message body. Indexed mailbox rows must render body text from decoded `pwm1:m` content, never from Log display detail such as `Subject: ...`; legacy subject-only rows may be repaired from raw tx data at read time.
- The node stack does not hold funds, seed phrases, private keys, or wallet authority.
- Browser wallets still sign locally.
- Production raw transaction broadcasts use the same first-party node path through `POST /api/v1/broadcast/tx`. The API receives only final signed transaction hex, accepts approved ProofOfWork browser origins, applies per-client/global/concurrency limits, and pauses livenet broadcast unless the canonical index is at the exact verified Core tip.
- Unconfirmed transactions are mempool gossip, not global truth.
- For pending visibility, the API merges the local node/indexer view with `PENDING_MEMPOOL_BASE` when configured. By default this stays on the same local node/indexer stack.
- The unscoped credit directory (`token-history?kind=tokens`) paginates exact-tip proof-index data or the stored hash-bound Token summary instead of rebuilding full credit history. Mempool checks, raw tx lookups, UTXO/outspend checks, broadcasts, and projection fallback still use the first-party node/API path.
- Confirmed database projections are the default fast path for supported stable reads; pending records are visible but not final.
- `token-history` accepts the additive `market-listings`, `market-seals`, and
  `market-sales` kinds for AMO activity organization. Each category computes
  its filtered total before pagination, preserves the existing canonical event
  ordering and status classification, and keeps seal rows searchable by their
  seal transaction id. Sale-derived closures are represented in Sales rather
  than duplicated in Listings. The legacy `market-log` kind remains available
  with its existing mixed lifecycle shape.
- Treats a Listings / Seals / Sales page as authoritative only when the server
  echoes the exact requested kind with explicit `authoritative: true` and
  `complete: true` flags. State-derived, failed, unflagged, or mismatched
  responses remain labeled incomplete previews; the UI withholds canonical
  totals, pagination, and empty-history claims until the indexed read recovers.
- Pending ID mutation events are exposed separately from confirmed records. They are UI status only until confirmation.
- AMO ID sale count and seller-price volume are derived from resolver-accepted `buy5` sale-ticket purchases, with confirmed sales canonical and pending sales shown as mempool visibility. Older legacy buy events remain replayable protocol history but do not seed the public AMO stats.
- The credit API scans `tokens@proofofwork.me` at `1L4xrDurN9VghknrbsSju2vQb6oXZe1Pbn` for `pwt1:create` events, using tx `7a8845f33823305fabd818b3a3e2f06a175b29bf55dd79a2f83365251a6d5d19` as the current ID record for the credit index.
- Credit creation requires a 546-proof payment to `tokens@proofofwork.me` before the OP_RETURN. The create event defines ticker, max supply, mint amount, mint price, and the credit's own registry address. The UI may accept a confirmed ProofOfWork ID such as `work@proofofwork.me` for the credit registry field, but the on-chain create payload stores the resolved ProofOfWork address.
- Credit ids are creation txids. Mint events use `pwt1:mint:<token-create-txid>:<amount>` and must pay the credit registry address before OP_RETURN.
- A generic credit mint is valid only when its confirmed definition precedes the mint in canonical block/transaction order. Generic `pwt1:create` and `pwt1:mint` events cannot create or issue reserved POWB/INCB assets; only their matching confirmed bond projections can issue them.
- Legacy whole-credit transfers use `pwt1:send:<token-create-txid>:<amount>:<recipient-address>` and remain replayable exactly as signed. Historical atomic WORK transfers use `pwt1:send2:<canonical-work-token-id>:<amount-atoms>:<recipient-address>`, where one WORK is 100,000,000 atoms. After the approved V8 WORK Precision Protocol V2 declaration confirms in block `D` and activates at `D+1`, new WORK transfers use `pwt1:send3:<canonical-work-token-id>:<amount-subatoms>:<recipient-address>`, where one WORK is 10,000,000,000,000,000 subatoms. The earlier V7 proposal never activated. Other credits continue to use `send`. Every form requires the normal 546-proof registry mutation payment; confirmed transfers debit the first input address and credit the recipient address, while pending transfers are visibility only. Multiple same-era WORK transfers may use separate qualifying registry outputs or one singular exact `546 * transferCount` aggregate output before every transfer; the aggregate shape permits only those WORK `pwt1:` records and earlier `pwm1:` mail-envelope records.
- Spendable-WORK message senders can combine the era-valid canonical WORK transfer with ProofOfWork mail in one transaction. Mail recipients remain the normal payment outputs before the first `pwm1:` output. The WORK registry mutation payment is placed after the mail `pwm1:` outputs and before the `pwt1:` transfer outputs so mail delivery and WORK transfer parsing stay separate while sharing one txid. `send2` remains valid replay before the Q16 activation boundary; legacy `send3` is required afterward. The separately gated [Mail batch extension](WORK_MAIL_BATCH_SENDS.md) adds `mailbatch1` for 1–256 ordinary Mail recipients with one 546-proof registry payment per transaction.
- WORK attachments to normal messages are exposed to every connected mainnet sender whose authoritative wallet-scoped state proves positive spendable WORK after active listing reservations, pending outgoing transfers, and uncovered pending sales. Infinity Bonds remain a V1 allowlisted sender feature for `1447TsdXtFSnVrWawSamyyQKPDNW4ALtBT`, `1BPVvi1GK4QkfqFMU4jHGjsQjyGwjJJJ7x`, and `1F1p9UEHuH5KTFR7Zsx93Khdrqhj6t5nFv`. Inception Bonds expose WORK attachment to every connected mainnet address whose authoritative wallet-scoped state proves a positive confirmed WORK balance. The pre-sign check fails closed and subtracts active listing reservations, pending outgoing transfers, and uncovered pending sales; pending incoming WORK does not qualify until confirmation. A holder with no currently spendable WORK can still create a proof-only Inception Bond. Once a WORK amount is entered, the bond form reads the WORK transfer state itself and says why Create bond is still locked. An amount or a balance it cannot read locks it too, and the typed amount stays in its field, so a bond is not signed without the WORK that was typed. A letter follows the same rule, and its saved draft keeps the amount too, also one that cannot be read.
- AMO credit and bond browsing uses a complete, versioned market snapshot verified in the background. The summary renders independently from the requested listing page and optional USD quote. Server-side search, sorting, filters and counts cover the complete snapshot; the browser fetches only the requested page. Results carry their last-verified time and never authorize a transaction. DNS and Boost keep their existing read contracts. Unavailable reads offer retry or retain qualified prior data.
  Summary and listing observations match by canonical block height/hash, not
  their independent generation timestamps. Listing pages still share one
  timestamp, snapshot, content digests, and complete Core evidence. The
  `display-v2` listing transport omits internal record envelopes while keeping
  exact amounts, frozen terms, authorizations, and retrievable full evidence.
- The DNS tab inside AMO is the shared market surface for `.pow` names using `pwdns1:list5`, `pwdns1:seal5`, `pwdns1:delist5`, and `pwdns1:buy5` with `pwdns-sale-v1` sale-ticket authorizations. The Credit tab is the shared market surface for non-bond credit trades, including governed WORK units. The Bonds tab is the shared market surface for POWB and INCB sale-ticket trades, with sub-tabs for Inception and Infinity. The Boost tab is the shared read surface for active `pwb1:list5` Boost sale tickets created from the public Boost app or from the original Mail item. Credit `list5` events reserve seller balance and create a seller-controlled sale-ticket output, `seal5` publishes the seller's `SIGHASH_SINGLE|ANYONECANPAY` ticket signature without spending that output, `delist5` spends the ticket to cancel, and `buy5` spends the ticket while paying the seller plus the credit registry mutation fee. POWB and INCB hard-price listings keep signed `pwt-sale-v1` terms: the seller chooses any positive whole bond quantity and exact total proof price, and confirmation freezes those terms without a governed face, derived amount, or later repricing. The on-chain POWB/INCB hard-price declaration source is `server/bond-hard-price-declaration.mjs`; `npm run build:bond-hard-price-declaration` emits its exact `pwm1:m:` commitment and `npm run prepare:bond-hard-price-declaration` emits the local-wallet signing draft with authority and post-confirmation pin fields. Mail recipients, self-send outputs, attached WORK, additional payments, and miner fees can signal value but are not declaration evidence. Historical non-WORK and whole-credit tickets keep signed `pwt-sale-v1` terms, and historical fractional WORK tickets keep their earlier immutable terms. Pre-V6 governed WORK actions use `pwt-sale-v5`: a listing commits only `$20`, `$50`, or `$100`, while canonical position, the preceding USD quote, and network value immediately before confirmation derive and freeze the exact WORK atoms and proof price. V6 commits only 20,000, 50,000, or 100,000 proofs and derives exact Q8 WORK atoms from network value immediately before confirmation, with no USD consensus input. The unactivated V7 proposal would have preserved those faces at Q16; it remains historical only. The original V8 declaration admits the 25,000-proof face under `pwt-sale-v8` and derives exact Q16 `unitAmountSubatoms`. The separately gated 250,000-proof WORK book adds a 5,460-sat liquidity fee at List. The separately gated 2,500,000-proof book adds two, of 54,600 and 5,460 sats. See [expanded WORK liquidity](MARKETPLACE.md#expanded-work-liquidity) for its activation, ticket and fee rules. At V8 activation every active or sealing pre-V8 WORK listing becomes a non-actionable relic, its reservation is released, and legacy seal, buy, and delist actions are unavailable. Only a confirmed V8 listing can later seal or purchase against frozen terms without repricing. The `list5`/`seal5`/`buy5`/`delist5` envelopes and sale-ticket anchoring remain compatible for V8.
- Credit active listings are spend-state aware. A sale-ticket outpoint spend closes the listing; production Core-backed spend checks keep Wallet and AMO aligned while summaries warm. If the spend is a valid `pwt1:buy5`, the sale appears in credit sales, credit market logs, Growth, and summary endpoints after refresh.
- Infinity Bonds use the canonical `pwm1:m:powb` message memo. Each confirmed recipient payment mints the same number of POWB to that recipient address. POWB is a reserved, uncapped synthetic credit backed by confirmed bond proofs and registered through `infinity@proofofwork.me`; `infinity.proofofwork.me` exposes `/api/v1/infinity-summary`, the bond composer, POWB balances, and the POWB sale-ticket market. POWB supply has no maximum and can trend to infinity.
- POWB floor accounting is confirmed bond network value divided by confirmed POWB supply. Bond network value includes confirmed bond proof payments, POWB seller sale volume, POWB transfer fees, and POWB marketplace mutation fees. POWB sale volume and mutation fees also contribute to the broader ProofOfWork Computer/WORK network floor alongside the rest of confirmed marketplace flow.
- Inception Bonds use the canonical `pwm1:m:incb` message memo. When a bond confirms, the recipient receives one INCB for each whole proof in the bond's direct proof payment plus its attached WORK valued by the send-time oracle. That oracle is the last confirmed green canonical live WORK summary at H-1, hash-bound to the exact previous block. INCB is a reserved, uncapped synthetic credit registered through `inception@proofofwork.me`; its canonical credit id is `3cb25745f937f2b4e5508e5400189fe8fe679cd8e84bfa1e9176d70c9761f15d`. `inception.proofofwork.me` exposes `/api/v1/inception-summary`, the bond composer, INCB balances, and the INCB sale-ticket market.
- INCB issuance validation uses the canonical Q8 integer value fields for production-scale arithmetic; floating-point display fields are compatibility metadata and cannot veto valid exact issuance. Ordered replay also carries confirmed invalid mint dispositions from the exact hashed H-1 checkpoint, so a later verifier fix cannot resurrect a bond attempt that was already canonically rejected.
- After AMO V5, the INCB verifier binds each synthetic mint to an accepted `pwm1:m:incb` parent and each declared WORK attachment to an accepted same-transaction `pwt1:send2` or `send3`. It derives one exact issuance record per bond recipient from the hash-bound green H-1 summary, retains Q16 subatoms for `send3`, and checks both the AMO opening value and raw sequencer mint total. An unmatched declared attachment or unavailable H-1 summary fails closed. AMO transition values can corroborate that H-1 value but do not replace the required green summary.
- Ordered credit replay records insufficient-balance WORK rejections per protocol output, even when another action in the same transaction succeeds. A current-block Inception attachment can be rejected without stopping the index only when that exact WORK rejection, bond, seed mint, transaction position, and block hash all agree; dependency/oracle failures and malformed persisted v2 issuance still fail closed.
- The two bond families are classified by their exact mail memo before synthetic supply is derived: `powb` can issue only POWB and `incb` can issue only INCB. POWB remains one-for-one with direct confirmed proof payments. For INCB, bond proof payments and attached canonical WORK remain separate canonical lanes in the transaction. A valid recipient-matched same-transaction WORK transfer is valued from the H-1 summary; every transaction in the bond block is excluded from that valuation.
- `confirmed_incb_issuance = floor(direct_bond_proofs + attached_work_amount * (h_minus_one_live_work_network_value / 21_000_000))`. One whole proof in that H-1 value issues one INCB; sub-proof dust remains network value. The same hash-bound H-1 floor is the immutable confirmation value of the one shared WORK transfer, so INCB issuance and WORK frozen accounting cannot disagree. Confirmation fixes the resulting INCB balance, supply, and attached WORK proof value. `incb_network_value = fixed_cumulative_issuance_value + confirmed_incb_sale_volume + confirmed_incb_transfer_fees + confirmed_incb_marketplace_mutation_fees`, and `incb_floor = incb_network_value / confirmed_incb_supply`. Current or later WORK network value never reprices INCB. The underlying WORK movement remains one shared Growth/WORK ledger event and is not added to global network value a second time.
- `/api/v1/marketplace-summary` returns a reconciled, bounded listing preview with exact active counts rather than trusting a raw proof-index snapshot. The background browsing snapshot and strict wallet-owned book hydrate from the canonical listing reader; stale compacted snapshots cannot hide confirmed sealed tickets from that full book. The summary route may recover a projection row where a seal txid was temporarily written as the close txid only after first-party outspend truth proves the original listing ticket remains unspent.
- Compact marketplace listing arrays remain previews. The strict `/api/v1/token-history?kind=listings` route proves checkpoint, snapshot, Core outpoint, protocol membership and count evidence across opaque cursors. Wallet-owned listing hydration retains that complete authority contract. AMO browsing instead pages its separately versioned complete server snapshot; partial page rows never replace whole-book counts or wallet reservation evidence. Market-log rows never become active inventory.
- `/api/v1/marketplace-browse` serves a compact summary and version-pinned credit/bond pages from a complete background-verified snapshot. Manual display refresh schedules a new observation without blocking the retained view. Snapshot versions bind all search, sort, filter and pagination results; an unavailable or expired version cannot become an empty book. The strict summary and complete-history routes retain their fresh authority contract, including exact row, frozen-term, Core and count checks. Wallet and transaction preflights do not consume browsing snapshots as authority.
- Fresh reads for credit summaries, credit histories, marketplace summaries, and WORK summaries return only a coherent exact-tip canonical result. A slower or incomplete refresh returns HTTP 503; stable reads may continue to serve a labeled, hash-verified last-good snapshot and must never substitute a false empty state.
- Credit mint prices are owner-set with a 546-proof minimum. ProofOfWork does not take a global fee on mints; the mint price goes to that credit's registry address.
- Credit surfaces show the starting unit price as mint price divided by mint amount, plus live node-backed USD per credit and per mint from BTC/USD.
- `wallet.proofofwork.me` shows connected-address credit balances, transfer logs, active and closed owned listings, sale history, and non-custodial transfers/listings/delistings through UniSat. `work.proofofwork.me` shows the WORK dashboard: mint progress, holders, credit facts, mint action, mint log, live floor, pending mint pressure, and confirmed floor history. `credit.proofofwork.me` stays focused on credit creation and mint selection.
- WORK is reserved for the canonical WORK credit id `d4e5ebf11d104d6a63fb74e42094364b25a5f7199a09e5c0e71408972466a8b8`. Official indexers and UI creation flows reject non-canonical credit creates whose ticker contains `WORK`, and exclude credit creates from blocked scam creator address `bc1qcf57sgazj4gcd0yfxste3eaa35eltj48sgrvjl`.
- WORK settings are 21,000,000 max supply, 1,000 WORK per mint, 1,000 proofs per mint, and the `work@proofofwork.me` registry address. Historical canonical state uses eight decimal places: one WORK is 100,000,000 atoms. The active V8 precision era expands divisibility from its declaration-bound activation to sixteen decimal places: one WORK is 10,000,000,000,000,000 subatoms, and every pre-activation atom converts to exactly 100,000,000 subatoms. This preserves the exact 21,000,000 WORK supply and every holder's proportional and absolute WORK balance; it does not mint supply. Exact API/read-model projections pair canonical human decimal strings with versioned integer `*Atoms` or `*Subatoms` strings and never use binary floating point for authority. The launch price is exactly 1 proof per WORK. The credit create form can reuse the same economic template for new tickers, but cannot create another WORK-like credit.
- WORK's permanent value floor is derived from the live ProofOfWork Computer network value: `work_floor_sats = live_network_value_sats / 21,000,000 WORK`. The inverse, `21,000,000 / live_network_value_sats`, is the WORK-per-proof ratio. Pending records are visible but do not change the canonical floor until confirmed.
- Historical WORK Marketplace Pricing Protocol V2 is anchored by declaration txid `4c53252c6e9279726e1456f4d846274bfa33f778b633d32a68ed36906b38083f`. It activated in the block after that declaration confirmed. Its governed WORK list, seal, and buy actions used `pwt-sale-v3`, committed the exact hash-bound H-1 live network value in Q8, and required `priceSats >= ceil(amountAtoms * liveNetworkValueQ8 / (21,000,000 * 100,000,000 * 100,000,000))`. Missing, stale, mismatched, below-floor, or unverifiable actions failed closed without mutating canonical WORK state. This remains replayable history; pre-V6 governed WORK actions use the AMO Unit Protocol V2 authorization `pwt-sale-v5`.
- WORK AMO Unit Protocol V2 is the prior corrective declaration, txid `54d7a367a3998ce1327ee89d983a25c80ce34b96d9811807df215a8694aead36`, confirmed at height 959620/index 141 and active from height 959621 until the V6 cutover. Its governed actions used `pwt-sale-v5`; faces were exactly 2000, 5000, or 10000 USD cents. Confirmed state is ordered by `(blockHeight, blockTransactionIndex, protocolVout, recordOrdinal)`. The latest valid `pwa1:usd1` quote strictly before the listing and `Nbefore(listing)` fed integer-only floor/ceiling formulas; confirmation permanently froze the result before the listing's own bond was applied. Valid V5 listings confirmed before V6 activation remain settleable without a later floor or quote recheck; new V5 listings from the V6 activation height are invalid audit history.
- WORK AMO Unit Protocol V6 is anchored by declaration txid `975fd82aa84995e014b240618ee1a1254d0a735e6e1241372d0bed0a0d9f0799`, confirmed at height 960218/index 102 in block `00000000000000000001ac35a5b7e43c782297fcb9cde0fb458fbd5451ad55df`, with protocol activation height 960219. It uses `pwt-sale-v6`; faces are exactly 20,000, 50,000, or 100,000 proofs. For face `F` and Q8 network value `N` immediately before the listing, `unitPriceProofs=F`, `unitAmountAtoms=floor(F*21000000*100000000*100000000/N)`, and `unitMinimumPriceProofs=ceil(unitAmountAtoms*N/(21000000*100000000*100000000))`. Confirmation freezes those terms before applying the listing's bond. USD is display-only and cannot affect validity. Declaration evidence pins the exact raw `pwm1:m` carrier at vout 3, record ordinal 0, 3,350 bytes, SHA-256 `b43daeea38fcacaf6afa6a48d3d0fde631497a4af9f3bb137fc07975d18bbe01`; `pwm1:s`/`pwm1:r` mail parts may aggregate at a different mailbox position, and independently valid sibling records such as `pwt1:send2` do not invalidate that carrier. Valid V4/V5 listings confirmed before activation remain settleable without repricing. Production admission additionally requires exact declaration pins, the immutable proof-native migration marker, activation-through-tip replay parity, exact-tip health, and `WORK_AMO_V6_WRITES_ENABLED=1`; disagreement closes V6 writes.
- Historical status: V7 never acquired a confirmed declaration or activation boundary. Its pins remain empty, `WORK_AMO_V7_WRITES_ENABLED=0`, and V8 supersedes it. The complete staged V7 proposal is preserved in the next item for audit history and is not current protocol authority.
- WORK Precision Protocol V2 / AMO Unit Protocol V7 is staged but not active until its exact declaration transaction confirms. If that declaration is in block `D`, activation is `D+1`. At the opening of `D+1`, every confirmed canonical pre-activation WORK atom in balances, reservations, supply, and still-active listing projections converts to exactly 100,000,000 subatoms. Volatile pending WORK event, listing/action, and balance-delta projections are purged while noncanonical transaction envelopes remain raw recovery input; current pending projections are rebuilt from one stable Core mempool under V7 rules with exact membership, semantic, transaction, and balance parity, so an unconfirmed legacy write cannot cross the boundary. Raw confirmed record bytes, original frozen terms, and pre-activation canonical transition/snapshot commitments remain byte-for-byte and value-for-value history; provisional or wrong-era derived projections at `D+1` or later are invalidated and deterministically replayed from raw canonical evidence. New transfers then require `pwt1:send3`, and new governed listings require `pwt-sale-v7`. The raw mint record remains exactly `pwt1:mint:<canonical-work-token-id>:1000`: it credits `100000000000` Q8 atoms before activation and `10000000000000000000` Q16 subatoms from activation; every other raw WORK mint amount is invalid. For face `F`, Q8 network value `N`, `S=21000000`, `A=10000000000000000`, and `Q=100000000`, V7 serializes `unitPriceSats=F`, `unitAmountSubatoms=floor(F*S*A*Q/N)`, and `unitMinimumPriceSats=ceil(unitAmountSubatoms*N/(S*A*Q))`; those integer `*Sats` fields are denominated in proofs, while “proofs” is display language rather than an alternate field name. V6 remains authoritative and usable before activation. Once canonical `D+1` is observed or persistently latched, clearing or malforming operator pins cannot re-enable V6 or `send2`; any readiness disagreement only closes governed writes. V7 writes fail closed until exact declaration evidence, the deterministic migration marker, activation-through-tip replay parity, database constraint-definition checks, exact-tip health, and its independent write gate all agree.
- WORK Precision Protocol V2 / AMO Unit Protocol V8 is the active additive
  era. Declaration tx
  `f90e1faf572ef8253ca5959731b9d9e99c74bced4397380059878936712bee7a`
  is canonical at height 960600/index 2369 in block
  `00000000000000000001ec938998cde4fd86ee6e3c672a6d3d95200cd8a984ac`;
  activation is the opening of height 960601. At that boundary every confirmed
  current Q8 WORK amount in maximum supply, mint increment, supply, and
  balances converts by exact integer multiplication to Q16 at `100000000`
  subatoms per historical atom. One WORK is `10000000000000000` subatoms and
  one subatom is exactly `0.0000000000000001 WORK`. No supply or ownership
  changes and raw confirmed history is not rewritten. Pending WORK events,
  actions, listings, and balance deltas are cleared, then rebuilt under active
  V8 semantics. Every persisted pending WORK txid must remain present across
  both Core mempool samples that fence its database audit; readiness proves
  exact membership, transaction, semantic, listing, and zero-balance-delta
  parity for that persisted WORK set. Every member also requires the complete,
  correctly typed five-field WORK inspection marker; a terminal-invalid
  protocol marker cannot coexist with a valid persisted WORK projection. The
  full sampled mempool count and hash
  remain compact audit evidence, but unrelated additions or removals do not
  invalidate the WORK witness. Discovery of unrelated or not-yet-projected
  mempool transactions remains bounded best-effort visibility and cannot
  indefinitely pause confirmed V8 state. From
  activation, current transfers
  require `pwt1:send3`; new governed listings require `pwt-sale-v8` and
  `unitFaceProofs=25000`, or a larger face that its own confirmed declaration
  has opened. For Q8 network value `N` immediately before the
  listing, `F=unitFaceProofs`, `S=21000000`, `A=10000000000000000`, and `Q=100000000`,
  exact terms are `unitPriceSats=F`,
  `unitAmountSubatoms=floor(F*S*A*Q/N)`, and
  `unitMinimumPriceSats=ceil(unitAmountSubatoms*N/(S*A*Q))`. Multiplication
  precedes division and confirmation freezes the result before the listing's
  bond contribution. At activation every active or sealing pre-V8 WORK listing
  is removed from the actionable book, its reservation is released, and it
  remains only as an evidence-bound relic with no legacy seal, buy, or delist
  path; V8 settlement accepts only confirmed V8 frozen terms. On 2026-08-01,
  the exact V8 pins, migration, replay, parity, and readiness evidence completed
  and gate one opened with `WORK_AMO_V8_WRITES_ENABLED=1`; Q8/V6 cannot be
  re-enabled after the boundary. V8 writes remain admitted only while the exact
  declaration carrier, block/index/output/record/
  authority/registry-payment pins, the immutable Q8-to-Q16 migration and
  relic-cutover marker, activation-through-tip replay, installed constraint
  definitions, API/worker/index/ledger parity, exact-tip Core readiness, and
  the independent V8 write gate all agree.
- The AMO V5 cutover preserves pre-unit listing attempt `4e9cedced2252cd183608dc9176415a913c4f6aa5e8307a732179a2240b6feb1` only as confirmed invalid audit history: height 959241/index 2601, protocol output 1, ordinal 0, reason `work-market-v2-canonical-oracle-unavailable`, authorization `pwt-sale-v3`, 1,600 WORK atoms, 1,500,479-proof price, and `refundEligible:false`. Its related pre-unit seal attempt remains invalid audit history too. Active listings, closed listings, and market-log views must stay terminal-empty for this listing so no reservation, relic close, seal, buy, refund, stale snapshot, or declaration-derived history can be manufactured.
- AMO V5 replay classifies every raw Core protocol candidate and owns economic outputs transaction-wide before any relational projection is written. PWA and WORK registry payments require one qualifying output. The deterministic shared allocator applies only to ID and generic-credit registry-payment requirements; it never aggregates PWA, WORK-registry, or seller settlement, and seller settlement is one signed output covering price plus the returned anchor. Invalid-only transactions add no event value or miner fee. The activation H-1 state is the one legacy bootstrap; every later block opens from the prior raw transition's committed economic, WORK, generic-credit, and PowID closing states. Backfill binds each exact raw or deterministic-derived position to one replay outcome before persistence, so invalid audit rows cannot mutate derived state.
- V5 replay readiness does not require the original replaceable canonical-summary ledger row to remain present. It loads exactly one immutable `canonical-work-amo-v5-h-minus-one-seed-evidence-v1` row, recomputes its closed payload and sufficient-state commitments, proves its canonical height/hash and exact ledger metadata, and binds its historical summary id/hash/network-value Q8 to the completed V5 migration seed, bootstrap commitment, and first activation opening state. The historical summary identity is provenance only; a missing prunable summary row is not restored or synthesized. Duplicate, tampered, noncanonical, cross-network, or marker-divergent evidence fails closed.
- That immutable H-1 bootstrap contains one evidence-bound historical carry under `canonical-work-amo-v5-legacy-bootstrap-carry-v1`, from invalid WORK listing tx `5eb0a876603a7551653806b932533dc27a884631a581caa2e36dcf129b8278e8`. The exact canonical evidence is height 959311/index 2552, protocol output 1, ordinal 0, block hash `000000000000000000005a63a2c00834b92746ab0658c9f0c98aeb509724e8f9`, raw invalid-history reason `work-market-v2-canonical-oracle-unavailable`, and legacy reconciliation reason `work-market-v4-version-required`. The transaction contributes no valid marketplace activity, mutation fee, miner-fee flow, listing reservation, or derived state. Its 546-proof mutation payment and 2,216-proof miner cost survive only inside the already committed legacy-bootstrap basis. Valid outward marketplace fee/flow aliases exclude the 546 proofs and expose raw/effective/overlap reconciliation: `legacyBootstrapMarketplaceCarrySats: 546`, `legacyBootstrapSats: 2730`, `legacyBootstrapGrowthValueQ8: "273000000000"`, `legacyBootstrapRawCreditFixedSats: 2762`, `legacyBootstrapRawCreditFixedQ8: "276200000000"`, `legacyBootstrapCreditFixedSats = legacyBootstrapRawCreditFixedSats - legacyBootstrapCreditFixedOverlapSats`, and `legacyBootstrapCreditFixedQ8 = legacyBootstrapRawCreditFixedQ8 - legacyBootstrapCreditFixedOverlapQ8`, with exact `workAmoV5LegacyBootstrap` evidence. Any evidence mismatch fails closed. The committed transition N/Q8 values remain unchanged; retroactively reseeding height 959620 requires a new on-chain protocol version.
- AMO V5 counters are deliberately separate: physical decoded Core parts are `rawProtocolCandidateCount`; logical raw records after per-transaction PWM aggregation are `protocolRecordCount`; persisted raw plus deterministic zero-delta/no-claim/no-fee children are `eventCount`.
- A fresh canonical USD quote gates only a new governed WORK listing. Once a listing confirms, its amount and proof price are immutable: seal and buy remain valid references to those frozen terms without a current quote and without current-floor repricing.
- WORK network value has two confirmed views. Live network value is the active site and floor value, repricing historical confirmed WORK movement at the current live floor. Frozen network value is the immutable confirmation-time audit stamp for the same events. A normal WORK transfer, sale, or marketplace mutation uses the current live WORK floor when it confirms. An Inception-attached WORK transfer uses the bond's already validated, hash-bound H-1 live oracle for that frozen stamp, because the whole bond block is excluded from its send-time value. Both remain live-revalued afterward on the WORK side; that WORK accounting never reprices the INCB issued from the fixed H-1 value.
- The forward Inception replay repair at block 975611 enforces that existing H-1 rule with a committed authenticated summary witness. It does not add DNS twice, rewrite prior transitions, or change protocol economics. Recipient-aggregate attachment issuance preserves Q16 rounding across multiple sends; missing or conflicting evidence remains fail-closed. See [the incident audit](audits/2026-11-12-incb-h-minus-one-oracle.md) for scope, evidence, and release gates.
- Only canonical WORK receives credit movement network value. Other credits can still add confirmed proof payments, registry mutations, marketplace sale payments, marketplace mutation fees, and miner-fee buckets where tracked, but they do not reprice network value from their own listing floors.
- The cumulative WORK miner-fee bucket counts the Bitcoin transaction fee for each confirmed canonical WORK transaction once by txid, derived from complete full-node input value minus output value. It records historical blockspace/security cost; it is not platform revenue, retained reserves, or spendable backing.
- The WORK dashboard shows the live floor beside the mint panel: floor proofs per WORK, USD per WORK, live and frozen network value in proofs/USD, a confirmed floor-history chart, and the refresh time. This is separate from the 1 proof/WORK launch mint price. WORK and Growth must use the same node-backed BTC/USD quote and the same confirmed network-value payload so proofs and USD totals agree across surfaces.
- WORK, credit-market, POWB and INCB charts share responsive Auto/Linear/Log
  controls, pointer/touch/keyboard observation inspection, and a source-data
  table in standalone apps and Computer. Exact proof and supply strings remain
  available independently of compact axis labels. WORK history is identified as
  sampled; bond history identifies its 500-record response limit. USD history is
  labeled as a display estimate at the current quote, not historical exchange
  rates. Unavailable observations remain inspectable instead of becoming zero.
  Credit sales, sealed asks, unsealed intents and mint references use separate
  marks; chart observations do not authorize a purchase or establish complete
  market inventory. The upgrade changes presentation only, not floor, issuance,
  balances, settlement, fees or local signing.
- `work-floor`, `work-summary`, `growth-summary`, and `marketplace-summary` expose current USD from the live first-party BTC/USD quote. `actualValue.totalUsd` is live current USD; `actualValue.modelTotalUsd` is the Growth model USD projection. Consumers that publish current numbers should use `actualValue.totalUsd` plus the response's `btcUsd`, `btcUsdIndexedAt`, and `usdSource` metadata, not `modelTotalUsd`.
- AMO flow in WORK/Growth accounting is seller sale volume plus market mutation fees from valid listing, seal, delisting, and buy events. For WORK sales, the sale price remains a trade metric and also contributes confirmed proof flow, while the WORK amount moved contributes live/frozen credit movement value. Seller sale volume remains separate from mutation-fee flow, and market mutation fees are excluded from generic Computer event flow to avoid double counting.
- The WORK floor announcement is part of project history as ProofOfWork mail tx `cbb8a1b4af2ea8665129e799a85dfba31cea87ef38b9a99bcf198d827c12a58c`: `$work now has a permanent ProofOfWork Computer floor.` Live indexers determine whether that tx is pending or confirmed; once confirmed, ProofOfWork history is the permanent source.
- The log API exposes a normalized ProofOfWork Computer feed for registrations, receiver updates, direct transfers, listings, seals, delistings, buyer-funded marketplace purchases, messages, replies, files, attachments, credit creations, credit mints, credit transfers, credit listings, and credit sales. Address, confirmed ID, txid, protocol kind, or app label search narrows that same log surface to a specific account or transaction. The log also reports total indexed ProofOfWork protocol bytes across discovered app records.
- Browser renders ProofOfWork HTML by txid from either the `pwm1:m` message body or a verified `pwm1:a` file attachment. It does not introduce an outside carrier; attachments keep the same size/SHA-256 verification as Files/Desktop, and message-body HTML remains bound to the transaction that carries it.
- Browser uses the same window in standalone and Computer: local tabs, a txid/`.pow` address bar, back/forward, reload, expanded viewport, full screen and collapsed source/proof inspectors. Returning to a tab or history entry verifies its content again; it never restores app execution.
- Confirmed and pending HTML opens statically in an opaque sandbox. Explicit **Run app** permits inline JavaScript and in-memory app state through the existing isolated runner. Scripts receive no parent, wallet provider, network, persistent storage, popup or signing bridge. External scripts/subresources, nested frames, workers, form submissions and external document navigation remain blocked by the runner plus parent serving policies. Stop, navigation, reload and tab/network changes return to static mode; pending content remains labeled pending.
- Files/Desktop treat Browser-readable `pwm1:m` HTML bodies as derived `.html` files for navigation and opening, while the original transaction remains a message-body record on-chain.
- The canonical welcome page txid is `8c2fd17b10a6550896035b9f725054d3c6e10c314911808d8f7aaa2955c3015b`. Files/Desktop/Browser may show it only from verified transaction body or attachment data returned by the first-party API; no hardcoded client artifact may impersonate the transaction.
- Growth reads the same registry, log, Credit, and WORK floor endpoints, then auto-refreshes real confirmed network value with the same live node-backed BTC/USD benchmark used by the rest of the app. Merged apps are regular applications: once merged, they should appear in shared navigation, landing app cards, local route maps, production app lists, GitHub docs, and Growth metrics.
- Product Integration Standard: every new first-class product must ship the whole product loop before it is considered live. That means canonical event parsing and replay, public Log search/display, Growth/network-value/WORK-floor accounting where confirmed proof flow affects value, landing and product stats, shared navigation and Explore Computer placement, local route maps, production app lists/redirects, protocol docs, UI/live-data contract checks, and production verification. Read-only surfaces can opt out of value accounting only when they add no confirmed payment, fee, or canonical state change.
- Growth includes confirmed Boost observations at its exact ledger snapshot and the `2026-09-05-all-products-v1` forecast. The [current report](output/proofofwork-computer-agent-adoption-model.md), JSON, and charts share the frontend's model source. IDs, Mail, Files, Browser authoring, Boost, POWB/INCB bonds, Credit creation/minting, Wallet transfers, and AMO asset trades have explicit usage, payment, fee-elasticity, and blockspace assumptions; read-only apps and shared carriers add no duplicate value. The [May baseline archive](output/historical/2026-05-13/README.md) preserves the original report, data, and images. Forecasts remain uncalibrated scenarios from the May origin, not current chain measurements or canonical replay. Boost economic fields remain unavailable where payment or sale validation cannot be proved. The [Boost accounting proposal](BOOST_GROWTH_ACCOUNTING_PROPOSAL.md) remains unactivated; forecasts and observations do not change WORK floor, H-1 commitments, or frozen AMO terms.
- On livenet, WORK floor, Growth summary, Log/Log history, token summary, and token history are backed by the same canonical ledger payload. That payload merges registry activity, discovered Computer activity, seeded mail activity from app-derived addresses, WORK token state, credit token state, and staged protocol activity where enabled. A confirmed event that affects network value must be searchable in Log from the same snapshot. Fresh reads require that one snapshot at the exact verified Core tip; stable reads can expose a coherent last-good checkpoint with explicit lag provenance.
- A Marketplace summary may publish a new surface snapshot only after exact Core reconciliation changes its active listing membership. That payload must expose `derivedFromSnapshotId` equal to the canonical ledger snapshot, keep every Marketplace component on one new snapshot id, and retain the identical indexed height and block hash. The production ledger audit accepts only that explicit one-generation derivation; an unbound, nested-mixed, height-only, or hash-divergent payload fails closed.
- The database/read-model layer is the app-wide speed plane for that contract: once prior confirmed history is indexed, public routes should answer from the current verified snapshot, update only from newer indexed blocks and transactions, and keep embedded summaries such as Growth `workFloor` and AMO `workFloor` on the same snapshot/value as `/api/v1/work-floor` and `/api/v1/consistency`.
- ProofOfWork.Me broadcasts intentionally spend confirmed wallet UTXOs only across mail, files, ID registry actions, and AMO actions. This prevents a selected fee rate from being dragged down by low-fee unconfirmed ancestors, which external explorers can report as a lower effective fee rate.
- Generic wallet funding also reserves all active ProofOfWork ID and credit listing anchors for that address before selection, so working in one asset view cannot accidentally spend another asset's sale ticket.
- A tx status can be `confirmed`, `pending`, or `dropped`.
- A dropped tx is not treated as durable mail. Users can rebuild/resend from local draft data when available.

Important launch invariant:

```text
Confirmed history is canonical. Pending mempool visibility is best-effort.
The worker scans new arrivals in admission order and can prioritize a txid from
a successful first-party submission. Log shows verified pending actions after
publication, including between blocks. A pending action can disappear or be
replaced before confirmation.
Every app-created broadcast spends confirmed inputs only.
```

## OP_RETURN Protocol

Only OP_RETURN payloads that start with this prefix are read into mail views:

```text
pwm1:
```

The app writes OP_RETURN as:

```text
pwm1:s:<subject-base64url>
pwm1:m:<message-chunk>
```

Recipients are not stored in OP_RETURN. They are represented by normal ProofOfWork payment outputs before the first ProofOfWork.Me OP_RETURN output. Multi-recipient mail uses one shared OP_RETURN payload and one ProofOfWork output per recipient.
CC recipients are also normal payment outputs. To/CC labels are local sender-side organization metadata, not a chain-enforced privacy or delivery primitive.

Replies are written as:

```text
pwm1:s:<subject-base64url>
pwm1:r:<parent-txid>
pwm1:m:<message-chunk>
```

Replies are sent back to the sender inferred from the transaction inputs.

Each functional upgrade follows the [cross-surface release policy](OP_RETURN_INFRASTRUCTURE.md#functional-upgrade-coherence).
The checked [impact record](release-impact.json) covers the indexer, downstream reads,
all managed surfaces and old records. The release is complete only after runtime verification.

Code can commit a new linked file or reuse an existing linker at a repository path; [Code v3](CODE.md#linked-source-and-binary-assets) supports exact UTF-8 source and binary assets.

Files can publish up to 4,000,000 raw bytes with a `powcat1` linker. Use
**Files → Publish linked file** to publish or resume. Open a linker TXID in
Files, or attach it in Mail. A verified linked attachment opens from its
recipient's Mail or Files. The separate linker and part transactions plus the
ordinary Mail delivery are specified in [Chain Content](CHAIN_CONTENT.md).

Inline attachments are written as base64url chunks:

```text
pwm1:a:<mime-base64url>:<name-base64url>:<size>:<sha256>:<index>/<total>:<data-base64url-chunk>
```

Attachment bytes are verified by size and SHA-256 before the reader exposes a download link.

Protocol OP_RETURN data-carrier script bytes are limited to 100,000 bytes, matching Bitcoin Core 30.0's default `-datacarriersize`.
The app enforces this as an aggregate transaction limit across all ProofOfWork.Me OP_RETURN outputs, including OP_RETURN and pushdata script overhead for each output.
The app uses PSBT construction instead of UniSat's `sendBitcoin` memo helper, so protocol payloads are not limited by the wallet helper's small memo field.

ProofOfWork ID registrations are written as:

```text
pwid1:r2:<id-base64url>:<owner-address>:<receive-address>:<pgp-public-key-base64url?>
```

ID lookup normalizes casing, so `User`, `user`, and `USER` resolve to the same record. New registrations encode the ID field as base64url, which keeps punctuation and Unicode parseable while the aggregate OP_RETURN limit keeps total size bounded.

ID owners can mutate confirmed IDs through the same canonical registry address:

```text
pwid1:u:<id-base64url>:<receive-address>
pwid1:t:<id-base64url>:<new-owner-address>:<new-receive-address?>
pwid1:list5:<sale-ticket-json-base64url>
pwid1:seal5:<listing-txid>:<sealed-sale-ticket-json-base64url>
pwid1:delist5:<listing-txid>
pwid1:buy5:<listing-txid>:<new-owner-address>:<new-receive-address?>
```

`pwid1:r2` registrations require a 1,000-proof registry payment. `pwid1:u` and `pwid1:t` require a 546-proof mutation payment and must be spent from the current owner address. If a transfer omits the new receive address, the new owner also becomes the receiver.
The UI may accept confirmed ProofOfWork IDs in owner/receive fields, but `pwid1:u` and `pwid1:t` always write resolved ProofOfWork addresses on-chain.
`pwid1:list5` publishes sale terms as a `pwid-sale-v4` JSON object and creates a 546-proof seller-controlled sale-ticket UTXO in the listing transaction. `pwid1:seal5` publishes the seller's `SIGHASH_SINGLE|ANYONECANPAY` signature for that ticket after the listing txid exists, and the seal must name the listing txid as its `anchorTxid`. `pwid1:buy5` must spend that same ticket, pay the seller price plus ticket value, and pay the 546-proof mutation fee before the ID OP_RETURN. Because every valid buyer spends the same sale ticket, competing purchases conflict at the ProofOfWork UTXO layer instead of both paying.
`pwid1:delist5` cancels a listing by spending the sale ticket and paying the mutation fee. Historical `list2`/`buy2`/`delist2`, `list3`/`buy3`/`delist3`, and `list4`/`buy4`/`delist4` events remain readable for replay, but new marketplace writes use `list5`/`seal5`/`buy5`/`delist5`.
Pending `pwid1:u`, `pwid1:t`, `pwid1:list5`, `pwid1:seal5`, `pwid1:delist5`, and `pwid1:buy5` events are exposed as in-flight changes for touched wallets. They do not change canonical owner/receiver routing until confirmed.

ProofOfWork DNS `.pow` registrations are written as:

```text
pwdns1:r1:<name-base64url>:<owner-address>:<resolver-address>
```

The DNS UI accepts the bare prefix and appends `.pow` for display and lookup.
DNS names are case-insensitive. Current DNS AMO mutations use:

```text
pwdns1:u:<name-base64url>:<resolver-address>
pwdns1:t:<name-base64url>:<new-owner-address>:<new-resolver-address?>
pwdns1:list5:<sale-ticket-json-base64url>
pwdns1:seal5:<listing-txid>:<sealed-sale-ticket-json-base64url>
pwdns1:delist5:<listing-txid>
pwdns1:buy5:<listing-txid>:<new-owner-address>:<new-resolver-address?>
```

`pwdns1:r1` registrations require 1,000 proofs to the DNS registry. DNS
mutations and AMO writes require a 546-proof DNS registry mutation payment.
DNS sale tickets use `pwdns-sale-v1`; no DNS event includes a PGP key.
Additive owner self-message lanes are `pwdns1:sub1` for one-level child payment
resolution, `pwdns1:page1` for root content links, and `pwdns1:subpage1` for
active child content links. Their 546-proof owner self-payments are independent
of registry mutation fees and add no duplicate Growth/WORK accounting. Exact
wire, activation and checkpoint rules are in [PROOFOFWORK_DNS.md](PROOFOFWORK_DNS.md).

## Boost Protocol

Individual Boosts open on their own permalink page (`?detail=<txid>`) in
standalone Boost and Computer, with Back/Forward navigation and the same
confirmed thread and engagement reader. Reply and signing forms remain dialogs.

Boost text links all cashtags and hashtags to case-insensitive, whole-tag
searches over the complete confirmed history. `$work`, `#work`, and ordinary
`work` searches remain distinct. The same text renderer covers posts, replies,
quotes, and reboost originals in standalone Boost and Computer; search and
profile links retain their host and selected network.
Keyword, hashtag, and cashtag search have their own central view in Boost and
Computer: a Back link and compact search field sit above the results, with no
inline composer or timeline tabs. The inline composer belongs only to the
main timeline. Search navigation opens this view with `mode=search`; legacy
`q` and `search` links remain supported. Editing updates the shareable query,
clearing keeps the empty search view open, and Back returns to the timeline
while retaining the selected network. Sidebar search inputs are replaced by
search navigation; profile search remains scoped in the center feed. Search
names stay accessible on desktop and mobile.

Mentions accept `@name`, `name@proofofwork.me`, and `@<address>` for an address
without a PowID. PowIDs resolve to their current confirmed owner, while raw
addresses retain network validation and Base58 case. IDs containing spaces or
ambiguous delimiters can use JSON-quoted forms such as `@"space name"` or
`"space name"@proofofwork.me`. Hover and keyboard focus show a read-only profile
preview with verified Files-backed avatar and confirmed connection counts.
Unknown or pending IDs and failed reads remain explicitly unresolved or
unavailable. Mention text does not register an ID or publish a social action.

Bare root `.pow` names and one-level subdomains are clickable in Boost posts,
replies, quotes and reboost originals, and in verified Publish article bodies.
They open ProofOfWork Browser in a new tab with the selected network. Rendering
text performs no DNS lookup; Browser independently verifies confirmed name and
page-link evidence after navigation. Link styling does not assert registration
or resolution. Email addresses, existing URLs, code regions and invalid names
remain literal. Article text and its UTF-8 size/hash remain unchanged; Publish
body rendering adds only DNS links, leaving tags and mentions literal.

Boost details load confirmed replies, likes and reboosts by transaction ID,
independently of timeline/profile filters or the currently loaded feed page.
Activity tabs expose each actor's confirmed ID or address and the action TX;
reply cards retain the shared Boost controls. Viewing activity is read-only and
separate from the existing paid signing flows. Profile Following/Followers
counts open a connections view with switchable tabs, profile links, relationship
status, follow evidence and Back to profile. Both standalone Boost and the
Computer workspace use these shared reads and views.

Boost is a separate ProofOfWork social meta protocol, not a change to the canonical `pwid1:` registry. The public Boost surface at `boost.proofofwork.me` reads confirmed `pwb1:` records, ranks visible posts by attached proof/WORK signal or time, and exposes profile pages for addresses and ProofOfWork IDs.

Event shape:

```text
pwb1:profile:<profile-json-base64url>
pwb1:post:<post-json-base64url>  # optional quoteTxid references another confirmed Boost post
pwb1:reply:<parent-txid>:<post-json-base64url>
pwb1:like:<target-txid>
pwb1:reboost:<target-txid>
pwb1:tip:<target-txid>:<exact-proof-amount>
pwb1:tip2:<target-txid>:<canonical-WORK-id>:<amount-subatoms>
pwb1:follow:<follow-json-base64url>
pwb1:unfollow:<follow-json-base64url>
pwb1:hide:<target-txid>
pwb1:t:<boost-txid>:<new-owner-address>
pwb1:list5:<sale-ticket-json-base64url>
pwb1:seal5:<listing-txid>:<sealed-sale-ticket-json-base64url>
pwb1:delist5:<listing-txid>
pwb1:buy5:<listing-txid>:<new-owner-address>
```

Rules to preserve:

- Boost and reply text are capped at 140 user-visible characters.
- Publish articles add a typed commitment to an original Boost post. Their titles retain the short text limit; exact UTF-8 bodies use all remaining space within the aggregate 100,000-byte OP_RETURN script policy. Boost previews and Publish full readers share the original txid, profiles, selected IDs, likes, replies and reboosts. The [Publish specification](PUBLISH.md) defines same-transaction body verification, private drafts, wallet review, recovery and shared identity.
- Original posts carry a self-directed Proof and/or WORK signal to the author's own ProofOfWork address. They do not require the 546-proof Boost registry fee. A WORK-only original binds its declared Q16 signal to an exact, canonical same-transaction WORK self-transfer. Authors pay the miner fee and any WORK mutation fee.
- Both the public and Computer-embedded Boost “Post a Boost” and “Review Boost” buttons open the same composer with Proof and WORK signal choices, including WORK-only, and Files attachments. The separate Computer Mail compose Boost option retains its positive Proof self-send requirement and optional WORK attachment. Proof signal is the self-send amount; WORK signal uses a canonical local-wallet WORK transfer in the same transaction.
- Post media uses the existing Mail/Files attachment path. Files up to 4,000,000 logical bytes use confirmed `powcat1` linked transactions; the post retains a hash-bound small Mail pointer attachment. Linked previews are requested explicitly and re-verify the pointer, file and canonical confirmation; unavailable files never render unchecked bytes. Ordinary Boost text and replies remain limited to 140 characters. Boost JSON stores file proof metadata and pointers, not duplicate media bytes. A same-transaction media pointer must match exactly one verified Mail attachment by SHA-256, size, MIME type, and name before indexing; the client rechecks those fields and the attachment bytes before rendering. Profile pictures and banners are chosen from confirmed Files on the profile owner's address.
- A `pwb1:post` or `pwb1:reply` JSON may include one optional `tweet` object: the poster's own committed copy of a tweet. Fields are `id` (decimal string), `handle`, optional `name`, optional `text` up to 2,000 UTF-8 bytes, `lang`, `cut` (text was shortened), `hasMedia` (the tweet had media that is not included) and `shot`. `shot: true` says the post's same-transaction image attachment is a screenshot of that tweet; it is kept only on original posts whose attachment passes the existing pointer check. The link and, for snowflake IDs, the time are derived from `id` and `handle`. A snapshot is the poster's claim, not evidence from X. A malformed snapshot is ignored and never invalidates the post; article posts carry none. Snapshot text does not count toward the 140-character limit, is keyword-searchable, and never feeds hashtag or cashtag pages. `server/boost-tweet.mjs` is the one normalizer for indexer, API and clients; `src/shared/protocol/boostTweet.mjs` re-exports it for client code.
- `GET /api/v1/boost/tweet-preview?id=<tweet-id>` returns X's public oEmbed text for one numeric tweet ID so a poster can review it before signing. It is cached and rate-limited, and its answer is never indexed or treated as evidence.
- `server/boost-tweet-hide-list.mjs` is a first-party reader policy, not protocol state: Boost API responses for a listed Boost txid return `tweetHidden: true` without the snapshot, and without the media pointer when the snapshot is a screenshot. The Boost, its chain bytes, Log, Search and independent readers are unaffected; hiding is not deletion. A change applies when the file is installed on the node and the API restarts; a malformed list stops the API from starting. No first-party app writes or renders snapshots yet.
- `pwb1:like`, `pwb1:reply`, `pwb1:reboost`, `pwb1:follow`, and `pwb1:unfollow` are paid social actions. Likes, replies, and reboosts pay at least 546 proofs directly to the current Boost owner, and the confirmed owner-directed amount increments the original Boost’s proof signal. A follow sends 546 proofs to the followed profile, not the Boost registry; unfollow retains its profile-target payment rule. Self-follow is invalid. The shared fee-rate dashboard lets users select miner fees for the direct composer, replies, likes, and reboosts. The latest confirmed follow/unfollow event for a follower-address plus target-address pair determines the active graph edge.
- A `pwb1:post` JSON may include `quoteTxid` for quote-style rendering. The public composer, detail view, reply composer, reboost menu, optimistic action state, and shared transaction status bar are part of the Boost surface; wallet signing remains local.
- Production transfer writers require the current confirmed Boost owner, accept a raw address or confirmed ProofOfWork ID resolved to its owner address, and pay the 546-proof Boost registry fee. Listing-sale mutations (`list5`, `seal5`, `delist5`, and `buy5`) also pay that registry fee; historical registry-paid social actions remain replayable.
- Confirmed ownership changes route future likes, replies, and reboosts to the new owner without retroactively rewriting prior payments. Replies and reboosts show their own paid action signal on the action card while the original Boost carries the owner-directed signal in canonical totals. A nested reboost opens its original Boost detail from the feed or expanded detail view.
- Boost records are assets keyed by the original post txid. They can be transferred or sold; purchased boosts appear on the buyer/current-owner profile while the original author remains visible as creator.
- Boost marketplace actions reuse the AMO sale-ticket pattern. `pwb1:list5`, `pwb1:seal5`, `pwb1:delist5`, `pwb1:buy5`, and direct `pwb1:t` transfers each pay the 546-proof Boost registry fee. Listing and sale registry revenue accrues to `boost@proofofwork.me`.
- A post-time sale price entered by the author can only queue a later `list5`/`seal5` flow after the post txid exists. JSON price metadata alone is not buyable.
- Boost listings can be started from the public Boost feed after connecting the current owner wallet, or from the original Boost Mail item in Inbox/Sent. Active Boost listings appear in AMO's Boost tab with the other asset books.
- A wallet that owns multiple confirmed IDs can sign a local Boost display intent for the ID it wants to present. Publishing `pwb1:profile` makes that display choice chain-readable without mutating the canonical ID registry.
- The Boost UI has two top-level timeline tabs: For You shows all visible confirmed Boosts, while Following shows the connected wallet’s own authored Boosts alongside visible confirmed Boosts from addresses it actively follows. Both tabs can rank confirmed posts by attached value, newest, or oldest and can scope value by hour, day, week, or all time. Total signal is the proof-equivalent value of direct proof signal plus attached WORK at the current floor; proof signal, WORK signal, and total USD value remain visible as separate lanes.
- Boost profile pages are not timeline filters. A `profile=` route resolves one address or confirmed ID into a person profile and exposes tabs for that person's authored boosts/reboosts, authored replies, currently owned or purchased boosts, liked boosts, and expanded replies to that person's original boosts. For You and Following remain home-timeline views only.
- Boost presents a continuous social feed with expandable View proof records and Network stats. Profiles keep account statistics under Identity & proof details. Compact signal labels are presentation-only; full exact quantities remain in proof details and accessible labels. Asset actions and transaction links remain available through More Boost actions. At 1120px and below, an icon rail and tools drawer preserve reading space; phones at 600px and below use bottom navigation and compact period/sort selectors. Discovery is collapsed by default on compact surfaces. Standalone Boost keeps document scrolling; Computer retains its workspace scrolling.
- Boost profiles cap the reading column at 640px, use a sticky name/count bar with profile search and a timeline link, and separate follower counts from economic signal. Generated full-ID display names use the short ID in the heading; custom display names remain intact and the full confirmed ID/address stay in Identity & proof details. Compact period/sort selectors preserve the existing query and ranking behavior. The profile header owns its Follow control; posts and suggestions omit duplicate controls for that same profile, while other authors remain followable.
- The inline Boost draft opens the existing shared composer through Review Boost, preserving the text. The composer offers a text/file-name preview, Proof/WORK fields, attachment controls, miner fee selection, and explicit local-wallet review. Profile presentation uses current confirmed identity and Files-backed avatar/banner data with an Edit profile entry for the owner. Profile images opens a thumbnail picker over confirmed Inbox/Sent images, offers independent circular-avatar and 3:1-banner crop previews and preset/custom miner fee selection, and publishes a 546-proof self-addressed profile signal plus miner fee through the local wallet. PNG, JPEG, GIF, WebP, and AVIF are supported; unconfirmed, corrupt, and unsupported files are excluded. Bio and website editing remain unsupported. Engagement detail uses a sticky Back header, contained media, and equal activity tabs. Connections keep centered equal-width tabs and compact identity/proof rows. Standalone Boost uses a quiet footer with expandable app links; Computer retains its host navigation.
- Profile image signals store file txid, SHA-256, exact size, MIME, name, and optional 0–100 horizontal/vertical crop positions. Viewers fetch the confirmed Files transaction and verify its bytes; arbitrary image URLs are never used. Omitted image/banner fields preserve the previous setting, while explicit null clears it. Images belong to the address and do not require an ID; identity-only publications preserve both images. The overlapping avatar and its fallback have an opaque backing. Clicking a verified profile picture or banner opens the full, uncropped image in a contained overlay on Boost and Computer. Close, Escape, or clicking outside the image dismisses it and returns focus to the image button; unavailable images remain non-interactive fallbacks.
- Boost uses ProofFrame cards instead of mutable social-preview frames. A ProofFrame renders from indexed `pwb1:` state, Files metadata, AMO listing state, profile/owner addresses, proof/WORK signal, and txids.
- Every original post broadcast opens a Twitter/X share intent with the post text and mempool.space tx link. Every Boost feed row also exposes a share link.
- Authors can hide their own Boost from default app/profile indexing with `pwb1:hide`. This is a visibility tombstone, not deletion from ProofOfWork.
- A stable retained Boost/Publish feed can remain readable by address when a complete current registry has advanced beyond its history checkpoint. Both checkpoints must verify against the full node before and after projection. Current ID labels are withheld and the retained checkpoint is disclosed; authored content stays exact. Fresh reads, named profiles, pending views and active listings retain their existing strict requirements.
- Confirmed ProofOfWork history is canonical. Pending Boost records are visibility only.
- Wallet signing stays local; the API reads, indexes, verifies, and broadcasts already-signed transactions only.

## Run

```bash
npm install
npm run dev
```

To preview the ID launch flow locally:

```text
http://localhost:5173/?id-launch=1
```

To preview the DNS launch flow locally:

```text
http://localhost:5173/?dns-launch=1
```

To preview the root landing page locally:

```text
http://localhost:5173/?landing=1
```

To preview the public Desktop locally:

```text
http://localhost:5173/?desktop=1
```

To preview the public Browser locally:

```text
http://localhost:5173/?browser=1
```

To preview the locally prepared Pages app and Computer workspace:

```text
http://localhost:5173/?pages=1
http://localhost:5173/?folder=pages
```

To preview the public Boost app locally:

```text
http://localhost:5173/?boost=1
http://localhost:5173/?boost=1&profile=proofofwork
```

To preview Publish locally:

```text
http://localhost:5173/?publish=1
http://localhost:5173/?publish=1&profile=proofofwork
http://localhost:5173/?folder=publish
```

To preview the standalone AMO app locally:

```text
http://localhost:5173/?marketplace=1
```

To preview the credit creation and mint app locally:

```text
http://localhost:5173/?credit=1
```

To preview the WORK credit dashboard locally:

```text
http://localhost:5173/?work=1
```

To preview the credit wallet locally:

```text
http://localhost:5173/?wallet=1
```

To preview the Infinity and Inception Bond markets locally:

```text
http://localhost:5173/?infinity=1
http://localhost:5173/?inception=1
```

To preview the public Log locally:

```text
http://localhost:5173/?log=1
```

To preview the public Growth dashboard locally:

```text
http://localhost:5173/?growth=1
```

When running on `localhost`, shared app navigation stays local instead of jumping to production domains:

```text
Home -> /?landing=1
IDs -> /?id-launch=1
DNS -> /?dns-launch=1
Computer -> /
Desktop -> /?desktop=1
Browser -> /?browser=1
Pages -> /?pages=1
Code -> /?code=1
Jobs -> /?jobs=1
Permission -> /?permission-app=1
Boost -> /?boost=1
Publish -> /?publish=1
Search -> /?search-app=1
AMO -> /?marketplace=1
Liquidity -> /?liquidity=1
Credit -> /?credit=1
Wallet -> /?wallet=1
WORK -> /?work=1
Infinity -> /?infinity=1
Inception -> /?inception=1
Log -> /?log=1
Growth -> /?growth=1
```

To build a landing-page-only deployment for `proofofwork.me`:

```bash
VITE_LANDING_ONLY=1 VITE_POW_API_BASE=https://www.proofofwork.me npm run build
```

To build an ID-registration-only deployment that hides the full mail app on every hostname:

```bash
VITE_ID_LAUNCH_ONLY=1 VITE_POW_API_BASE=https://id.proofofwork.me npm run build
```

To build a DNS-registration-only deployment that hides the full mail app on every hostname:

```bash
VITE_DNS_LAUNCH_ONLY=1 VITE_POW_API_BASE=https://dns.proofofwork.me npm run build
```

To build the full computer app for production:

```bash
VITE_POW_API_BASE=https://computer.proofofwork.me npm run build
```

To build the public Desktop app for production:

```bash
VITE_DESKTOP_ONLY=1 VITE_POW_API_BASE=https://desktop.proofofwork.me npm run build
```

To build the public Browser app for production:

```bash
VITE_BROWSER_ONLY=1 VITE_POW_API_BASE=https://browser.proofofwork.me npm run build
```

To build the standalone Pages app for production:

```bash
VITE_PAGES_ONLY=1 VITE_POW_API_BASE=https://pages.proofofwork.me npm run build
```

A focused build alone does not provision a hostname or deploy the app. The
V6 release builder adds Pay to Pages, Permission and the other public apps,
including the byte-identical NFT Computer alias: 23 managed roots from one source
commit. Historical V5 releases retain their original 22-root verification.
See [`PAY.md`](PAY.md), [`PAGES.md`](PAGES.md) and the scoped release controller.

To build the standalone Pay app for production:

```bash
VITE_PAY_ONLY=1 VITE_POW_API_BASE=https://pay.proofofwork.me npm run build
```

To build the standalone Liquidity app for production:

```bash
VITE_LIQUIDITY_ONLY=1 VITE_POW_API_BASE=https://liquidity.proofofwork.me npm run build
```

The V7 release builder adds Liquidity as the 24th managed root. Historical V6
releases retain their original 23-root verification.

Run heavy release builds on the VPS under the storage policy; these focused
commands describe the build target, not authorization to bypass release checks.

To build the public Boost app for production:

```bash
VITE_BOOST_ONLY=1 VITE_POW_API_BASE=https://boost.proofofwork.me npm run build
```

To build the standalone AMO app for production:

```bash
VITE_MARKETPLACE_ONLY=1 VITE_POW_API_BASE=https://amo.proofofwork.me npm run build
```

To build the standalone credit app for production:

```bash
VITE_TOKEN_ONLY=1 VITE_POW_API_BASE=https://credit.proofofwork.me npm run build
```

To build the standalone credit wallet for production:

```bash
VITE_WALLET_ONLY=1 VITE_POW_API_BASE=https://wallet.proofofwork.me npm run build
```

To build the standalone WORK credit dashboard for production:

```bash
VITE_WORK_TOKEN_ONLY=1 VITE_POW_API_BASE=https://work.proofofwork.me npm run build
```

To build the standalone Infinity Bond / POWB market for production:

```bash
VITE_INFINITY_ONLY=1 VITE_POW_API_BASE=https://infinity.proofofwork.me npm run build
```

To build the standalone Inception Bond / INCB market for production:

```bash
VITE_INCEPTION_ONLY=1 VITE_POW_API_BASE=https://inception.proofofwork.me npm run build
```

To build the standalone Log app for production:

```bash
VITE_LOG_ONLY=1 VITE_POW_API_BASE=https://log.proofofwork.me npm run build
```

To build the standalone Growth app for production:

```bash
VITE_GROWTH_ONLY=1 VITE_POW_API_BASE=https://growth.proofofwork.me npm run build
```

To run localhost against the production API explicitly:

```bash
npm run dev:prod-api
```

The default `npm run dev` keeps local routes local. If the frontend calls
`/api/*`, Vite proxies that to the local OP_RETURN API on `127.0.0.1:8081`.
Only `/test-api/*` in `dev:prod-api` is proxied to production.

To build against a self-hosted ProofOfWork OP_RETURN API:

```bash
VITE_POW_API_BASE=https://your-api-domain.example npm run build
```

To run the OP_RETURN API on the node server or locally:

```bash
npm run proof-api
```

Frontend builds require Node.js `^20.19.0` or `>=22.12.0`. Production pins the
API and indexer worker to the checksum-verified Node.js 24 LTS runtime installed
by `deploy/install-node-runtime.sh`; the matching systemd override is
`deploy/proofofwork-api-node-runtime.conf`. Production dependency maintenance
must prepend `/opt/node-v24.18.0-linux-x64/bin` to `PATH` before invoking npm.
The consensus server paths additionally require Unicode data version `17.0`
for the historical case-insensitive PowID mapping. The API, indexer, and AMO
V5 migration fail closed on a different runtime Unicode version; a runtime
upgrade needs a full-registry normalization compatibility proof or an explicit
protocol migration.

Useful API environment variables:

```text
HOST=127.0.0.1
PORT=8081
MEMPOOL_BASE=http://127.0.0.1:8080
PENDING_MEMPOOL_BASE=http://127.0.0.1:8080
BITCOIN_RPC_URL=
BITCOIN_RPC_USER=
BITCOIN_RPC_PASSWORD=
POW_API_BROADCAST_RATE_WINDOW_MS=60000
POW_API_BROADCAST_RATE_PER_CLIENT=12
POW_API_BROADCAST_RATE_GLOBAL=120
POW_API_BROADCAST_CONCURRENCY_MAX=4
WALLET_SCOPED_INDEX_WAIT_MS=10000
POW_INDEX_CANONICAL_SUMMARY_SNAPSHOT_MAX_BYTES=16777216
POW_INDEX_CANONICAL_SUMMARY_SNAPSHOT_SQL_TEXT_MAX_BYTES=18874368
```

`MEMPOOL_BASE` should point at the local private mempool/electrs HTTP API. `PENDING_MEMPOOL_BASE` is optional and exists because unconfirmed tx gossip can differ between nodes; production should keep it on ProofOfWork-controlled node infrastructure.
`POST /api/v1/broadcast/tx` submits already-signed raw transaction hex to `MEMPOOL_BASE`; it never receives wallet keys or unsigned wallet authority. Browser origin validation, bounded request rates/concurrency, and an exact-tip canonical admission gate protect this mutation path.
Fresh wallet credit reads stay on the exact relational proof index and use the
bounded `WALLET_SCOPED_INDEX_WAIT_MS` window; they fail closed instead of
falling back to a broad history replay.
Full ledger snapshots have an 8 MiB limit. The repository defaults above allow
16 MiB for compact canonical summaries and 18 MiB for their PostgreSQL
`jsonb::text` representation. Production uses 32 MiB compact and 36 MiB SQL
limits for snapshots published during the November 8 recovery.
Compact token previews report the batch count when known and indicate whether
batch history is available. Full WORK batch families remain in relational
history and in the separate confirmed transfer projection used for accounting.
New snapshots bind that projection by digest and checkpoint. WORK readers
verify its pages and return the original records, including historical values.
`BITCOIN_RPC_URL`, `BITCOIN_RPC_USER`, and `BITCOIN_RPC_PASSWORD` are optional server-only Bitcoin Core RPC settings. When configured, the API can attach the node's exact `testmempoolaccept` reject reason to failed broadcasts, hydrate transactions with `getrawtransaction`, and verify sale-ticket spend state with `gettxout` so confirmed delistings and buys clear active books without waiting on slower address-history scans. Listing sweeps bind every non-null `gettxout.bestblock` to one exact Core checkpoint. Public readers retry only when every differing bestblock equals the final proven tip, with a three-attempt bound and a full anchor sweep; the registry reader also reloads its indexed payload. Stable-tip script, value, confirmation, coinbase, or bestblock conflicts still fail closed immediately. Do not expose Bitcoin Core RPC publicly.
Production keeps Core RPC and the API listener private. Caddy reaches the API through the host-to-host WireGuard address, while the Node API process itself remains bound to loopback behind a hardened socket proxy.

## Registry Audit

To find duplicate or failed ProofOfWork ID registrations for refund review:

```bash
npm run audit:ids
```

Production audit runs require the protected `POW_INTERNAL_VERIFIER_TOKEN` used
by the loopback API. In production, set both audit bases to the same numeric
`http://127.0.0.1:<port>` origin; do not use `localhost`, because verifier-token
transport must not depend on DNS. The audit proves the complete confirmed registry txid set
against Electrum, first binds Electrum's exact checkpoint header to the same
Bitcoin Core tip hash, and hydrates that confirmed history from Bitcoin Core. Pending
coverage is deliberately narrower: Electrum supplies a fenced best-effort
observation and Core proves that every observed member is still in its mempool.
The fenced observation also commits each observed txid to Core's integer-second
mempool admission time and rejects membership changes or eviction/reaccept
races whose sampled admission second changes. Same-txid churn that is evicted
and reaccepted within the same Core second is indistinguishable from stability.
Database first-seen or UI observation timestamps are not part of this parity
claim; pending audit ordering uses the committed Core time.
This does not prove that Electrum observed every Core mempool transaction. The
audit applies first-confirmed-wins and checks the exact same-tip registry
projection; any missing page, partial hydration, changed snapshot, zero
confirmed history, or projection mismatch fails closed. It never falls back to
a public explorer. The canonical raw replay is driven by the contiguous,
exact-checkpoint `work_amo_block_transitions` chain from activation through tip.
Transition and confirmed PWID relational histories are keyset-paged with
per-page resource bounds and no whole-history correctness ceiling; every
transition-discovered PWID-bearing block is freshly recomputed from Bitcoin
Core in bounded batches. After confirmed-address pagination, the protected
fence re-streams the database rolling fingerprints and resamples Core/Electrum
without repeating the PWID block replay. Post-activation transactions with
multiple physical `pwid1` carriers are audited in exact `(blockHeight,
blockIndex, protocolVout, recordOrdinal)` order; ambiguous pre-activation
envelopes remain fail-closed.
Every confirmed relational PWID row is rebound to its exact Core carrier and
accepted lifecycle outcome. Legacy invalid reason labels are retained and
fingerprinted as relational diagnostics; the audit does not overstate those
human-readable reason strings as an independent chain replay.

The default run is read-only and writes no report files. To create reports,
set `POW_ID_AUDIT_WRITE_REPORTS=1` and an explicit
`POW_ID_AUDIT_OUTPUT_DIR`, or pass both `--write-reports` and
`--output-dir PATH`. Confirmed duplicates are refund candidates. Pending
duplicates remain a watchlist until they confirm or drop.

Before issuing refunds, check `ID_REFUNDS.md` so old confirmed duplicates that were already refunded are not paid twice.

For public accounting, duplicate or failed registration payments should be treated as refund liabilities, not net registry revenue. Gross registry flow can include every confirmed paid registry event, but net registry revenue should subtract refunded or refund-owed non-canonical registrations.

Confirmed registry treasury sweeps are tracked in `TREASURY_LEDGER.md`.

## Ledger Audit

To verify that the live livenet ledger is internally consistent:

```bash
npm run audit:ledger
```

The audit checks `/api/v1/consistency`, `/api/v1/work-floor`,
`/api/v1/growth-summary`, `/api/v1/prices/btc-usd`, and Log search. It fails
if WORK and Growth use different snapshots, if the ledger snapshot does not
cover the current node tip within the configured lag, if network value differs
from actual confirmed value, if live USD does not reconcile from the exposed
BTC/USD quote, if seeded Computer mail/Infinity/Inception Bond events are missing from
Log, or if known confirmed regression txids are not searchable.

The companion local contract check is:

```bash
npm run check:live-data
npm run check:api-truth
npm run check:hardening
```

The broader proof-index regression gates are:

```bash
npm run indexer:parity
npm run check:mail-regressions
npm run check:marketplace-regressions
npm run check:ui
npm run check:node-ops
npm run check:ui-ops
```

`check:mail-regressions` proves indexed Inbox/Sent mail, Infinity Bond Log/Event search for the OTC self-send regression tx, and subject/body rendering for historical mail whose body must be repaired from raw tx data. `check:marketplace-regressions` proves WORK delist, sale, wallet, bounded-summary counts, complete paginated sealed listing visibility, sold-listing closure, the first confirmed V6 listing's exact singleton projection and canonical position, POWB transfer visibility, and Log close/sale/transfer status stay aligned. `indexer:parity` proves the database snapshot, event rows, participants/refs, registry, summaries, token history, address-mail, and tx-status samples match the canonical ledger contract.

Run the relevant checks after changing `server/proof-api.mjs`, Log search,
Growth, WORK, mail indexing, marketplace indexing, or credit/token indexing.
Before any approved production ship, verify the exact touched public outputs
against first-party full-node or confirmed transaction truth. The database is a
speed layer over that truth; if proof-index projections disagree with node-backed
confirmed history, repair or bypass the projection before deploy.
For livenet summaries, verified proof-index snapshots are the fast read path and
public requests must not rebuild broad Computer state before answering. A slow
refresh should return the current checked snapshot and continue in the
background, or fail closed if no current snapshot exists; false zero dashboards
are not a valid fallback.
Summary responses are app-wide consistency surfaces, not isolated page caches:
WORK, Growth, AMO, and Consistency must expose the same current
verified WORK floor snapshot and value, including nested `workFloor` payloads.
Worker-written summary-snapshot fallback rows are allowed only as non-OK
publication envelopes for verified proof-index summaries while the full
canonical ledger catches up; they do not replace chain truth.
Exact confirmed-history searches should stay narrow. A search for a concrete
txid, listing txid, sale txid, or sale-ticket reference in Log or token history
should use proof-index `events`/`event_refs` rows before broad snapshot scans,
then return the same txid-backed record the canonical ledger would expose.
This keeps direct bug reports and public verification fast without inventing a
second truth source.
`check:marketplace-regressions` enforces a 10-second ceiling for terminal listing
and market-history lookups, invalid-only Log lookup, and unknown exact Log
misses.
`indexer:parity` remains the full canonical/database comparison gate, but it is
heavy enough that production worker loops should not run it automatically when
that would compete with block catch-up or public API requests. Run it manually
for database-hardening windows and rely on `audit:ledger`, live-data, UI, and
targeted regression gates for normal deploy verification.

## Developer Map

Important implementation points:

- Agent bootstrap: `SOUL.md`, `AGENTS.md`, `CLAUDE.md`, `.cursorrules`, `.cursor/rules/proofofwork-soul.mdc`, and `.github/copilot-instructions.md`.
- Repository hygiene policy and classification: `REPOSITORY_HYGIENE.md` and `repository-hygiene.json`.
- ID launch route switch: `isIdLaunchRoute()` in `src/app/routeRegistry.ts`.
- DNS launch route switch: `isDnsLaunchRoute()` in `src/app/routeRegistry.ts`.
- Root landing route switch: `isLandingRoute()` in `src/app/routeRegistry.ts`.
- Public Desktop route switch: `isDesktopRoute()` in `src/app/routeRegistry.ts`.
- Public Browser route switch: `isBrowserRoute()` in `src/app/routeRegistry.ts`.
- Pages route switch: `isPagesRoute()` in `src/app/routeRegistry.ts`.
- Public Boost route switch: `isBoostRoute()` in `src/app/routeRegistry.ts`.
- Standalone AMO route switch: `isMarketplaceRoute()` in `src/app/routeRegistry.ts` (retained internal compatibility name).
- Standalone Credit route switch: `isTokenRoute()` in `src/app/routeRegistry.ts`.
- Standalone Wallet route switch: `isWalletRoute()` in `src/app/routeRegistry.ts`.
- Standalone WORK route switch: `isWorkTokenRoute()` in `src/app/routeRegistry.ts`.
- Standalone Infinity route switch: `isInfinityRoute()` in `src/app/routeRegistry.ts`.
- Standalone Inception route switch: `isInceptionRoute()` in `src/app/routeRegistry.ts`.
- Log route switch: `isActivityRoute()` in `src/app/routeRegistry.ts`.
- Growth route switch: `isGrowthRoute()` in `src/app/routeRegistry.ts`.
- Live data contract: `scripts/check-live-data-contract.mjs`.
- Production ledger audit: `scripts/audit-ledger-consistency.mjs`.
- Landing-only deploy switch: `VITE_LANDING_ONLY=1`.
- ID-only deploy switch: `VITE_ID_LAUNCH_ONLY=1`.
- DNS-only deploy switch: `VITE_DNS_LAUNCH_ONLY=1`.
- Desktop-only deploy switch: `VITE_DESKTOP_ONLY=1`.
- Browser-only deploy switch: `VITE_BROWSER_ONLY=1`.
- Pages-only candidate build switch: `VITE_PAGES_ONLY=1`.
- Boost-only deploy switch: `VITE_BOOST_ONLY=1`.
- AMO-only deploy switch: `VITE_MARKETPLACE_ONLY=1` (retained internal compatibility name).
- Credit-only deploy switch: `VITE_TOKEN_ONLY=1`.
- Wallet-only deploy switch: `VITE_WALLET_ONLY=1`.
- WORK-only deploy switch: `VITE_WORK_TOKEN_ONLY=1`.
- Infinity-only deploy switch: `VITE_INFINITY_ONLY=1`.
- Inception-only deploy switch: `VITE_INCEPTION_ONLY=1`.
- Log-only deploy switch: `VITE_LOG_ONLY=1`.
- Growth-only deploy switch: `VITE_GROWTH_ONLY=1`.
- ID registry constants: `ID_PROTOCOL_PREFIX`, `ID_REGISTRATION_PRICE_SATS`, `ID_MUTATION_PRICE_SATS`, and `ID_REGISTRY_ADDRESSES` in `src/App.tsx`.
- Local contacts storage: `CONTACTS_KEY`, `loadContacts()`, `saveContacts()`, and `ContactsWorkspace` in `src/App.tsx`.
- Public Desktop UI: `DesktopApp`, `DesktopWorkspace`, `publicDesktopMail()`, and `fetchAddressMail()` in `src/App.tsx`.
- Public/Computer Browser window and isolated runtime: `src/features/browser/`; transaction verification and name resolution remain in `fetchBrowserPage()` and `browserPageFromTransaction()` in `src/App.tsx`.
- Advanced DNS: `src/features/dns/AdvancedDns.tsx`, with shared Pages transaction preparation and root/child snapshot verification. Additive child content links use `src/shared/protocol/dnsSubdomainPages.mjs`.
- Pages UI and isolated app preview: `src/features/pages/`, with existing
  Browser, Files, confirmed-ID, and Mail adapters in `src/App.tsx`. Product
  boundaries and local release status: `PAGES.md`.
- Public Boost UI: `BoostRoot` in `src/features/boost/BoostRoot.tsx`.
- In-app file preview UI: `AttachmentViewer`, `FileInspector`, `attachmentPreviewKind()`, and `attachmentText()` in `src/App.tsx`.
- ID write format: `buildIdRegistrationPayload()`.
- ID mutation formats: `buildIdReceiverUpdatePayload()` and `buildIdTransferPayload()`.
- ID registry history fetcher: `fetchRegistryTransactions()`. It must continue paginating confirmed history with `txs/chain/:last_seen_txid` and merging `txs/mempool`.
- ID read/compat parser: `parseIdEventPayload()`, `parseIdRegistrationPayload()`, and `idRecordsFromTransactions()`.
- Confirmed-only ID compose routing: `resolveRecipientInput()`.
- Multi-recipient compose routing: `resolveRecipientInputs()` and `buildPaymentPsbt()` payment outputs.
- Dedicated registration-only launch UI: `IdLaunchApp`.
- Dedicated DNS claim/search launch UI: `DnsLaunchApp`.
- Full app ID workspace: `IdsWorkspace`.
- Standalone AMO UI: `MarketplaceApp` (retained internal compatibility name).
- Computer AMO workspace: `MarketplaceWorkspace` (retained internal compatibility name).
- Standalone Infinity Bond / POWB and Inception Bond / INCB UI: the parameterized `InfinityApp` bond-family surface.
- Standalone growth dashboard: `GrowthApp`.
- OP_RETURN API: `server/proof-api.mjs`.
- OP_RETURN infrastructure notes: `OP_RETURN_INFRASTRUCTURE.md`.
- ID refund log: `ID_REFUNDS.md`.
- AMO protocol notes: `MARKETPLACE.md` (retained historical filename).

### Whole amounts in payment forms

Enter the credit supply, units per mint, proof price per mint, bond proofs,
Mail proofs per recipient and proof signals as digits. For example, enter
`1000` for one thousand. The forms require exact whole amounts within the
safe integer range. WORK keeps its own decimal precision.

Boost shows the miner fee rate for a listing and for a direct transfer.
The form holds the selected terms through the wallet prompt. A change of
wallet or network requires a fresh review. The sale ticket, registry
payments and ownership records keep their existing formats.

### Custom miner fee precision

Every miner fee-rate field, including listing, seal, and mint/transfer UTXO
preparation, accepts up to eight decimal places in sat/vB (for example, `0.35`,
`0.45`, or `0.12345678`). The existing 0.1 sat/vB input minimum and presets
remain unchanged. Transaction preparation preserves the selected rate and
rounds the calculated total miner fee upward to whole proofs; precision beyond
eight decimal places is rejected rather than silently rounded. Every comma
counts as a point in these fields, typed or pasted: `1,5` is 1.5, and `1,000`
is 1. Text that is then still no plain number stays in the field and is refused.
The accepted decimal rate is converted to an integer Q8 value before fee
multiplication and ceiling division. Computer, Boost, chained mint budgets and
UTXO split previews use the same calculation; for 275 vB at 0.28 sat/vB the
estimated fee is exactly 77 proofs. Draft rates beyond eight decimal places or
estimates outside the safe whole-proof range display an unavailable preview and
cannot prepare a transaction. An empty rate, or one below the minimum, is
refused before anything is signed. A UTXO split preview counts an empty or
unreadable rate as 1 until then.

Audit 30 adds `npm run check:audit30-first-batch` for independent rational fee
and unsigned preparation fixtures, exact relocation/namespace reporting,
rollback-safe monitor installation, scoped storage preservation and release
refusal coverage. Production acceptance is recorded separately in the
[Audit 30 follow-up tracker](audits/2026-10-02-audit30-followup-tracker.md).

Audit 29 remediation adds `npm run check:audit29-remediation` for retained pending
ID times, Desktop/AMO account projections, the full accounting gate, backup
supervision, and exact approved-retirement boundaries. Release outcomes and
remaining approval plans are recorded in
[audit remediation evidence](audits/2026-10-01-audit29-remediation-release.md).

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
alone cannot grant the association. A WORK-tip transaction has exactly one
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

Release completion requires the same released source commit in production UI provenance, GitHub `main`, the primary local `main` checkout and its rebuilt preview. Follow the mandatory synchronization gate in [OP_RETURN_INFRASTRUCTURE.md](OP_RETURN_INFRASTRUCTURE.md#mandatory-release-synchronization) and preserve local work before switching branches.


## Bounded display reads and wallet connection

Automatic account and Log display refreshes run only while the document is
visible, do not overlap their own cycle, and perform one catch-up on return.
Abandoned UTXO/history reads cancel their body and retry work. Only identical
cancellable display UTXO reads coalesce; signing and pre-broadcast funding reads
remain independent. Shared floor/AMO/price requests already in progress may
finish within their existing deadlines, while cancelled workspace delays cannot
launch follow-up reads. Display readiness never grants transaction authority.

UniSat account approval has a 60-second local deadline; account/network reads
have 15-second stage deadlines and network switches have 30 seconds. A deadline
releases the control, not the provider's pending prompt. Finish or close that
prompt and retry. Retry can recover a granted account even if the authorization
promise never settles or the page was replaced. Explicit Connect first reads
already-authorized accounts before requesting access, and reuses an unresolved
approval owned by the same controller. A specific provider pending-approval
refusal receives one fresh account read and clear recovery guidance; independent
tabs do not share an authorization queue. No error message establishes access.
Final account/network verification precedes connection; application data has
its separate loading and unavailable state. Signing stays local.

Pages, Code, Jobs and Permission use that same connection lifecycle, including
in browsers with a bridged UniSat extension. Each standalone origin verifies its
own authorized account; authorization on another product host is not inherited.
Pages restores an already-authorized account without requiring a Mainnet-only
workspace. Code, Jobs and Permission share the bounded controller for connection,
account/network events and retries, and their embedded controls use Computer's
single wallet session. Public-data reads do not hold the connection control.
An extension's unresolved approval still needs to finish or close in UniSat;
no browser bridge, error response or app launch can establish authorization.

Wallet-derived spendability and protected amounts require successful current
curated-wallet evidence. A failed read is not zero spendable or proof that the
full node total is protected. Prior wallet evidence stays explicitly last
verified; node-confirmed totals retain their separate source. Connected-account
details are available through keyboard and touch as well as pointer input.
The display-only curated-output consumer has a 15-second deadline so a stalled
extension read cannot block a completed node total or subsequent refreshes.
Transaction preparation and signing retain their separate fresh checks.

## Cache-aware production-build lab measurements

Build the same source with `VITE_POW_API_BASE=''` and run:

```sh
POW_PLAYWRIGHT_PERFORMANCE_FIXTURES=1 \
POW_PERFORMANCE_BUILD_ROOT=/absolute/build/root \
npm run check:ui:browser -- responsive-layout.spec.mjs --reporter=json
node --test scripts/check-performance-fixture-server.test.mjs
```

This opt-in profile starts no Vite/live server, uses a rejecting loopback proxy,
keeps HTTP caching enabled, and runs five fresh-context cold/same-context warm
pairs for Home and AMO 1k/10k on desktop/mobile viewports. Attachments retain
source/asset hashes, browser/host/CPU/network/cache configuration, failures,
per-type transfer bytes, request counts, useful-data readiness, driver
interaction times, LCP/CLS/event/long-task and DOM/heap diagnostics. Only
browser-owned connectivity/autofill probes are allowed as explicitly recorded
blocked proxy attempts; application requests must remain entirely local.
The warm-cache gate distinguishes immutable hashed JavaScript from the
versioned appearance script, which revalidates with a bodyless 304. Server byte
counts represent response bodies actually sent, including zero decoded bytes
for 304 responses. Layout-shift diagnostics retain source selectors and enforce
CLS ≤ 0.1 throughout the measured readiness/interaction interval.

AMO keeps verification/progress copy visible in reserved space and places exact
checkpoint evidence in the keyboard-accessible Snapshot evidence disclosure.
Loading, unavailable, last-verified and ready retain their distinct meanings;
display readiness does not authorize spending. Bond creation wraps the complete
registry address within its card. Purchase broadcast receipts use the shared
native modal with contained focus, Escape/Close dismissal and focus return
(or a remaining workspace control when purchase removes its Buy button),
and show selectable full transaction IDs and buyer/seller addresses. This presentation
does not change transaction or protocol behavior.

Relative-origin fixture builds differ from deployed absolute-origin builds.
Fixtures are not full-node authority, mobile viewports are not mobile hardware,
and these diagnostics do not establish field p75 or INP certification.

DNS verification now retains private authenticated block receipts across API
restarts, with chain-bound tail catch-up and reorg recovery. Complete current
coverage remains required for page routing. Operational custody and fail-closed
recovery are documented in [OP_RETURN_INFRASTRUCTURE.md](OP_RETURN_INFRASTRUCTURE.md)
and [deploy/dns-verification/README.md](deploy/dns-verification/README.md).

## WORK batch sends

Wallet and Computer include **Send to many** for 2–256 WORK recipients, with
one 546-proof registry payment per transaction plus miner fee. Preparation and
broadcast require verified declaration evidence, current canonical replay and
the independently enabled batch write gate. See [WORK Batch Sends V1](WORK_BATCH_SENDS.md)
for wire rules, atomic accounting and activation. Existing Mail and send3 behavior
is unchanged.

## Current-product Growth scenario

Growth defaults to the display-only `2026-11-12-products-v2` scenario. The
October 6 shared-lane calculation and original May comparison remain selectable
and retain their historical arithmetic. This is a product-scope update, not a
new observed baseline or a prediction. The May origin, adoption curve, ID stock
rule and modeled USD path are retained; the new illustrative fee-rate scenario
defaults to 0.1 proof/vB and is selectable at 0.5, 1 and 2 (existing app editor presets), plus the historical 0.00001 sensitivity input. None is a live quote, protocol rule or signing recommendation; the rate materially changes assumed demand.

DNS has explicit registration, mutation, owner-action and market workloads.
Permission, Jobs and Publish reserve disjoint subsets of existing Mail/Files
capacity, and Pages is the named HTML-authoring subset. Read-only views and
aliases add no economic event. Offered job rewards, DNS owner self-payments,
linked parts and linkers do not invent new economic value. Standalone social
payment estimates represent direct owner payments; the original October Boost
registry assumption remains historical only.

The illustrative workload assumes 1% of general Files, Boost media and Publish
bodies use a 4,000,000-byte linked publication. At 96,000-byte parts this means
42 part transactions, one linker and one delivery, not one 4 MB transaction.
The model replaces the existing content-size allowance and counts only the
additional physical transactions. All physical lanes share one capacity cap;
no additional content payment is added for the same file. This scenario does
not enable publishing, quote wallet fees, simulate exact WORK feedback, or
change canonical accounting. It does not assume repeated views or reuse require
republishing; Code and job attachments retain their inherited size averages.

See the [versioned model report](output/proofofwork-computer-growth-model-2026-11-12-products-v2.md)
and [machine-readable inputs and results](output/proofofwork-computer-growth-model-2026-11-12-products-v2.json).
Regenerate with `npm run model:growth:current`; validate with `npm run check:growth`.
The old generated outputs remain historical comparison artifacts.

The combined linked Publish / current-products Growth release uses `scripts/check-linked-growth-live.mjs`: both read-only live gates must pass. Linked preactivation mode and loopback verifier settings are preserved only for the linked checker; Growth receives no verifier token. This gate does not activate writers or establish successful new signing. Exact 1042 retention evidence and all existing linked deployment gates remain required.
