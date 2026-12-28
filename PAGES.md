# ProofOfWork Pages

Pages is the local-first HTML page and app authoring workspace for the
ProofOfWork Computer. It reuses confirmed identity resolution, verified HTML
Files, Browser previews, and Mail transaction review.

Pages is approved for production release at
`pages.proofofwork.me`, alongside Computer Pages. Deployment acceptance must
verify the exact committed source, hostname, headers, API coverage and local
preview; source support alone is not a production verification receipt.

## Routes

```text
pages.proofofwork.me        standalone authoring surface
/?pages=1                  local standalone preview
/?folder=pages             Computer workspace
```

Pages runs without a connected wallet for local authoring. Connecting a wallet
provides an account-scoped draft collection and the existing Mail publication
tools. ID registration remains on IDs, and asset management and trading remain
in their existing workspaces.

Pages uses the shared UniSat connection controller and restores an already
authorized account on entry without making the editor Mainnet-only. Connect
checks this origin's current account before requesting approval and retains the
shared timeout and pending-approval recovery behavior. Draft collections remain
scoped to their original network and address, including disconnected drafts.

## Authoring

- Start a new page or an interactive app from the included templates.
- Edit the complete HTML document, including inline CSS and JavaScript.
- Set a page title, select a local draft, and return to saved source.
- Import an HTML file, copy its source, or download an HTML document.
- Load HTML by transaction ID through the existing Browser transaction reader.
- Import a verified HTML file from the connected Computer Files collection.
- Resolve a confirmed ProofOfWork ID and insert its identity markup into the
  source. The owner and receiver remain distinct fields.

New page and app starters follow [DESIGN.md](DESIGN.md) with neutral light/dark
surfaces selected by CSS `prefers-color-scheme`, sentence-case labels, readable
sans-serif system type, and 44px minimum button heights. Their self-contained
HTML needs no external font requests. These are editable defaults for newly
created drafts; saved drafts and imported source keep their exact HTML and
styles. Changing the first-party shell's appearance does not rewrite a document.

Importing a file or first loading a transaction creates a local draft. Loading
the same unchanged transaction source reselects or refreshes its existing draft.
Editing the draft never changes the original file or confirmed transaction. Source
provenance describes the imported record; it does not make later local edits
chain-confirmed. Unavailable or pending identity records cannot become resolved
identity markup.

Existing identity resolution uses the confirmed-record read purpose, preserving
the canonical checkpoint checks without asking for new-name availability.
Missing or pending records remain unavailable for insertion. Registration and
transaction admission retain their independent stricter checks.

Pages uses the first-party API readers already used by Computer, Files, IDs,
and Browser. HTML publication introduces no registration, identity mutation,
registry fee, or new external content carrier. The separately gated DNS link
records below bind an existing root or active one-level child name to an
existing published transaction.

## Preview and app execution

Preview starts in the existing Browser static rendering mode. Scripts and
external requests are disabled for both pending and confirmed HTML. Loading a
chain page or importing HTML never starts JavaScript.

The separate **Run app** action deliberately starts inline JavaScript in an
opaque iframe with only the `allow-scripts` sandbox permission. A trusted
first-party bootstrap in the local runner receives bounded, sanitized source through its
URL fragment; no message listener or signing bridge accepts requests from the
app. The runner's scoped HTTP policy permits its first-party bootstrap and
inline app scripts while blocking
external subresources, connections, framed URLs, workers, and
form submissions. The iframe has no same-origin permission, popups, or top
navigation. A local interactive app can use in-memory page
state. It cannot call a live API or request a wallet signature through the
preview.

The runner never executes the app in its own document. Wallet extensions can
inject a provider into every HTTP(S) frame, sandboxed frames included, and
UniSat attributes a request to the browser tab rather than the frame. The runner
therefore hosts the app in a nested `srcdoc` frame, also limited to
`allow-scripts`. That frame has no HTTP(S) address for such an extension to
match and its own opaque origin, so the app cannot read the provider in the
runner or the parent page. It inherits the runner's content policy and sandbox.
An extension that also opts into `about:` frames could still reach the app;
UniSat's public source does not.

The runner is `public/pages-runner-v2.html`. Its published bytes never change under
the same name, so any edit needs a new file name and matching Caddy rules; see
[Mandatory release synchronization](OP_RETURN_INFRASTRUCTURE.md#mandatory-release-synchronization).
The earlier `pages-runner.html` stays served for tabs opened before the rename. It
runs the app in its own document, so it does not have this protection.

Inline script can attempt to navigate its own frame. Pages and Browser install a parent
`frame-src 'self'` policy, also enforced by production serving headers, to
contain external document navigation. The runner's content policy alone is not
a complete navigation boundary. The production release must verify both
policies and the runner's HTTP sandbox. Local development must use equivalent
runner headers when testing this boundary.

Stopping the app returns to the static preview. Source edits, imports, draft
changes, and account or network changes stop execution. Run state is not saved
or restored with a draft. The public Browser continues to render published
HTML statically by default. The standalone/Computer Browser's separate Run
app action can execute published inline JavaScript in this same memory-only
runner. Publishing or resolving a name never grants execution or signing
authority. Browser tabs, navigation, history, reload and network changes stop
execution; returning to a page requires new verification and an explicit run.

## Browser page links and images

Authors can use `<a href="pow://<txid>">` to link to another HTML transaction or
`<a href="pow://alice.pow">` to link to a confirmed root or active one-level child
name. Standalone Browser and Computer Browser show supported destinations in
their **Page links** controls outside the rendered document. Transaction links
stay on the selected network and use the existing HTML transaction reader.
Mainnet name links resolve again through the confirmed DNS page-link reader.
Ordinary HTTPS links show their destination and open a separate browser tab on
user action. Browser lists up to 24 distinct destinations per page.

Use `<img src="pow://<linker-txid>?sha256=<file-sha256>" alt="…">` in a confirmed
Mainnet page to reference a confirmed Mainnet file published with
[Chain Content](CHAIN_CONTENT.md). Readers select **Load referenced images**
in **Page links**, or in **Page images** when the page has only image
references. Browser starts the linked-file reads on that action. It checks the
exact linker and declared SHA-256 against first-party proof metadata, then
verifies returned bytes and size. Browser can display PNG, JPEG, GIF, WebP,
and AVIF. It checks up to six distinct referenced images and fills up to 12
image placements per page. Each file can be up to 256 KiB. Invalid, pending,
unavailable, detached, oversized, or mismatched files leave the image
unavailable.

Browser resolves images outside the static sandbox and passes only verified
image data to the inert frame. A new page or network requires a fresh choice to
load referenced images. The original HTML remains available for evidence,
copying, downloading, and editing in Pages. Inline scripts, stylesheets and
external media cannot be loaded through this reference mechanism. The existing
Run app sandbox still has no parent API, network, storage, or wallet authority.
Opening references creates no transaction, fee, or additional Growth value.

## Publication through Mail

**Review publication** stages the exact draft HTML in the existing Mail
composer, either as a `pwm1:m` HTML body or a normal `text/html` file using
`pwm1:a` attachment chunks. Pages does not sign or broadcast this action.
Connect a wallet before staging; its address is the initial recipient. The user
can choose the destinations, proof payments, and miner fee in Mail.

Standalone Pages opens this composer on its own origin. Computer Pages opens
the existing Computer composer. Both share the existing Mail preparation,
transaction review, local wallet signing, broadcast tracking, and recovery
rules. An existing unsent Mail draft must be resolved before Pages can stage a
publication; Pages must not overwrite it. Canceling publication preserves the
local Pages source.

Mail enforces its existing aggregate 100,000-byte OP_RETURN script limit and
60,000-byte raw attachment limit. A large draft can remain local and be
downloaded even when it cannot fit a single publication. Confirmed published
HTML is readable from its transaction ID through Browser and appears in
Files/Desktop under their existing confirmed mail/file rules. Pending visibility
is not durable publication.

Pages and Browser share the existing HTML authoring activity attribution.
The publication's Mail/Files proofs and any valid WORK attachment are counted
through their existing lanes once. Local edits, downloads, previews, and app
runs add no chain event or duplicate Growth/WORK network value.

## .pow page links

Pages includes a **DNS page linking** card. A connected Mainnet root
owner can enter `alice`, `alice.pow`, or an active one-level child such as
`app.alice.pow`, and the transaction ID of confirmed HTML,
then review a set or clear action with the shared miner-fee control. The target
must pass Browser's existing transaction/attachment checks and be confirmed.
Linking never publishes an unsaved draft. Only an unchanged source imported as
confirmed supplies its txid automatically; editing that source removes this
automatic suggestion. A manually entered published txid is verified again.

A root link's additive `pwdns1:page1` record names the current ownership event and
either sets a lowercase page txid or clears the existing link. Every input
must belong to the current confirmed root owner. At least 546 proofs return to
that owner before the record, plus the miner fee; this is a self-payment, not
a registry fee. Registration, payment-address resolution, and AMO fees retain
their existing rules. A transfer or purchase invalidates the previous page
link even when ownership returns to the same address. See
[`PROOFOFWORK_DNS.md`](PROOFOFWORK_DNS.md) for the exact wire and replay rules.

Browser accepts `alice.pow`, reads a confirmed active link bound to complete
root and page-link history at one verified checkpoint, and opens the referenced
HTML transaction using its normal static renderer. Unavailable coverage,
cleared or invalidated links, pending records, and pending target pages never
become a working name route. Names do not redirect to arbitrary external URLs,
and resolving a name grants no scripts or wallet access. Browser's separate
Run app action can execute the opened page's inline scripts in its isolated
runner; static mode remains the initial state.

Set and clear actions use the existing exact transaction review, local wallet
signature, broadcast tracking, and browser-local action receipts. Canceling
review requests no signature. Restoring a receipt restores task fields and
checks current ownership, epoch, target, and funding again; the receipt itself
does not authorize resolution. A broadcast remains pending until confirmation.

The approved mainnet opening is **970426**, pinned by
`DNS_PAGE_LINK_ACTIVATION_HEIGHT = 970426`. The canonical predecessor at
970425 is `00000000000000000001a22c08622961c9fc0a1b063510bf5fc9141577b77537`,
verified against Core and the canonical index at shipping preflight. Production
writes still require complete independent page-link raw discovery and one
verified checkpoint; unavailable coverage fails closed. A zero boundary remains
an explicit disabled mode for fixtures or future configuration. Page-link self-payments add no new
Growth/WORK contribution and do not count the target's publication a second time.

Advanced DNS on standalone DNS and Computer uses these same confirmed chain
records for root and child links. A Pages link automatically appears there on
refresh, with status, pending actions, history and Open in Browser. Set/replacement
and clear from either surface use the same review, funding and local signing
preflights; there is no second browser-local link registry.

Active child links use the additive `pwdns1:subpage1` protocol. They bind both the
current root ownership epoch and the child's original accepted create tuple;
both must be confirmed in earlier blocks. Child resolver updates retain a link,
while revoke/recreate and every root transfer/purchase invalidate the prior
binding. The approved opening is **970499**, following Core predecessor 970498 /
`00000000000000000001683a72df9a22322b2117aab9a1b264c5284045702d51`.
Complete accepted root/child history and independent raw child page-link coverage
at the same checkpoint remain mandatory. New child links also require a verified
current-owner signature committing every output, including the exact carrier;
`NONE`/`SINGLE` signatures alone cannot authorize them. Local child preparation
requests `ALL` and verifies every final signature uses `ALL` or Taproot `DEFAULT`
before broadcasting. Historical root and child payment-resolution rules remain
unchanged. Pending records never route. The
546-proof owner self-payment and miner fee keep existing accounting once.
The exact canonical wire, lifecycle and discovery rules remain in
[`PROOFOFWORK_DNS.md`](PROOFOFWORK_DNS.md).

## Local drafts

Draft collections live in browser `localStorage`, scoped by network and exact
connected address. Disconnected authoring has its own scope:

```text
proofofwork.pages.drafts.v1.<network>.<encoded-address-or-disconnected>
```

The version-one collection holds up to 20 drafts and contains `version`,
`activeId`, and `drafts`.
Each draft records its ID, title, exact HTML source, update time, and optional
import provenance. Saving source is local convenience, not an on-chain record.
Pages drafts are separate from Mail drafts and are outside the current
organization-backup allowlist. Download HTML to carry a source document to
another browser or device. Wallet keys and seed phrases are never stored.

## Computer continuity

In Computer, switching apps retains the authoring view, publication format and
import/identity/DNS form fields in network/address-scoped
memory. The existing draft collection retains the active draft and exact source.
Unsaveable edited source blocks departure; returning never resumes Run app or
transaction-review permission. See
[Computer task continuity](MAIL_ORGANIZATION.md#computer-task-continuity).

Embedded Code's **Continue in Pages** supplies an exact network, repository,
confirmed version, unmodified path, hash and size reference. Pages rechecks the
confirmed tree and source bytes before import. These Code fields remain a source
reference in the task; they do not create a published HTML txid or DNS link.
Browser's **Edit in Pages** similarly rechecks the supplied txid and source hash,
then uses the existing transaction-import provenance and local-draft rules.

Code's **Add existing page** can pin a confirmed Page as a repository file by
TXID, using a new reference commit without uploading the HTML again. Both HTML
message bodies and verified attachments are supported within Code's 60,000-byte
limit. The repository path and exact source selector/hash/size are committed;
the original Page and its DNS links remain independent. Source imported back
through Code is verified from that original transaction. See
[Code Page references](CODE.md#existing-page-references).

**Open Code**, **Open source in Browser** and **Open name in Browser** stay inside
Computer with a return path. Browser content is verified on entry, and a
network-mismatched handoff requires the matching Computer network to be selected
explicitly. The standalone authoring surface retains its existing link behavior.

## Local verification and release preparation

The local model and protocol boundary checks are reproducible with:

```bash
node --test src/features/pages/pagesModel.test.mjs
npm run check:dns-pages
npm run check:dns-subdomain-pages
npm run check:ui
npm run check:surface-read-state
npm run build
```

The browser fixtures in `tests/browser/pages.spec.mjs` and
`tests/browser/browser-dns-pages.spec.mjs` cover authoring, isolated execution,
review cancellation, owner/coverage refusals, and name resolution with strict
production content security policies. They use synthetic chain responses;
they never establish production activation or request real signatures.

`tests/browser/app-wallet-isolation.spec.mjs` loads a local extension that
injects into every frame, as UniSat's public source does, and checks that a
running app cannot see it. It uses Playwright's bundled Chromium because branded
Chrome ignores `--load-extension`. A mocked wallet in the parent page cannot
detect this boundary failing.

Run the ordinary development server and inspect standalone Pages first:

```bash
npm run dev
```

```text
http://localhost:5173/?pages=1
http://localhost:5173/?folder=pages
```

The focused production build switch is:

```bash
VITE_PAGES_ONLY=1 VITE_POW_API_BASE=https://pages.proofofwork.me npm run build
```

The original Pages rollout approved on 2026-10-08 uses the V4 UI contract,
extending 20 managed surfaces to 21 while preserving prior rollback history.
That acceptance remains historical evidence. The Browser/Advanced DNS release
candidate requires the V5 UI contract covering all 22 managed surfaces,
including Permission, with every prior product and rollback record retained.
Before publication, verify same-origin first-party API access and serving security headers, and
audit the exact standalone bundle before Computer integration. Preserve the
current release and rollback evidence. Local route/build support is not proof
that the public domain is serving Pages.

The Browser/Advanced DNS extension uses
[deploy/browser-dns/README.md](deploy/browser-dns/README.md) for its exact scoped
API/runtime overlay and preservation of accepted node changes.

Release completion includes the mandatory four-way source check: production UI,
GitHub `main`, primary local `main` and its rebuilt preview must match the release
commit. See [deploy/pages/README.md](deploy/pages/README.md) and the synchronization
rule in [OP_RETURN_INFRASTRUCTURE.md](OP_RETURN_INFRASTRUCTURE.md#mandatory-release-synchronization).
