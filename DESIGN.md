# ProofOfWork.Me Design

This is the canonical design policy for first-party ProofOfWork.Me interfaces.
Read it before changing UI, navigation, typography, branding, icons, layouts,
interaction, or product copy. The user established OpenAI/ChatGPT as the design
reference on 2026-10-11 and approved this shared policy and its refinements.

The policy covers the public landing page, every standalone product, Computer's
Focus and Desktop shells, and every embedded workspace. A new product joins this
system instead of inventing a separate visual language. Protocol specifications,
confirmed chain evidence, and explicit user instructions take precedence over
visual preferences. This document does not change fees, registry rules, wallet
authority, signing, transaction review, or release approval requirements.

## Reference and ownership

[OpenAI's public brand guidance](https://openai.com/brand/), reviewed on
2026-10-11, describes consistent proportions, clear space, geometric and
humanistic typography, and OpenAI Sans with five weights and tabular figures.
Those are published reference principles. The complete brand portal requires
sign-in; this policy does not claim access to its private specifications.

Restrained neutral surfaces, readable hierarchy, calm controls, and navigation
that leaves room for the current task are the OpenAI/ChatGPT reference patterns
we adopt. Our implementation choices below are ProofOfWork.Me's own tokens and
rules, not purported official OpenAI pixel values or a promise of identical
layouts. ProofOfWork.Me retains its own name, rounded W mark, assets, and
self-hosted fonts. Do not substitute the OpenAI blossom, wordmark, or proprietary
font, or imply an official affiliation or partnership.

## Shared foundation

`src/interface.css` owns the shared visual foundation above legacy and feature
styles. Use its semantic variables and shared components before adding a local
override. Keep a justified feature-specific layout within the same typography,
spacing, state, and interaction rules.

| Role | ProofOfWork.Me rule |
| --- | --- |
| Appearance | Light, Dark, or System through the shared Appearance menu; System follows the device. |
| Light surfaces | Neutral background `#f7f7f5`, primary surface `#ffffff`, primary text `#242424`. |
| Dark surfaces | Neutral background `#212121`, primary surface `#2a2a2a`, primary text `#f1f1ef`. |
| Actions and navigation | Monochrome emphasis; use semantic tokens for borders, focus, hover, and selected state. |
| Status | Retain distinct success, warning, error, and information colors, accompanied by meaningful text or symbols. |
| UI and reading type | Self-hosted Inter Variable for interface, headings, and first-party article body text, including Publish. |
| Exact evidence type | Self-hosted IBM Plex Mono for txids, addresses, code, and protocol evidence; use tabular figures for comparable quantities. |
| Type roles | 12px for metadata, secondary labels, and compact secondary shell navigation or utility controls; 14px for ordinary form/action controls and UI text; 16px for base reading text and compact-screen form input. Long-form reading and headings may scale above these roles. |
| Spacing | Use the shared 8px, 12px, and 16px rhythm for related controls, card padding, and section gaps; larger gaps express hierarchy. |
| Corners | Shared small/medium/large radii are 8px, 12px, and 16px. Reserve circles or pills for an actual avatar, compact status, or segmented-control role. |
| Targets | Interactive controls retain at least 44 by 44 CSS pixels of usable target area. |

Keep normal text readable in both themes. Do not use smaller type, faint text,
heavy uppercase labels, decorative gradients, textures, or repeated nested cards
to fit a crowded layout. Simplify hierarchy, reflow, or disclose secondary detail.
Use sentence case for interface labels while preserving product names, acronyms,
symbols, user content, and exact protocol identifiers.

Text fields need visible space between their content and boundary. Ordinary
bordered text inputs and textareas use at least 12px of horizontal inset and 8px
of vertical inset.
When an icon, input, and action share a field wrapper, that wrapper owns the
border and focus treatment; the inner input stays borderless. Do not apply a
generic control border without reviewing the component's existing padding.
Checkboxes, radios, sliders, and file controls retain their native geometry.

Appearance is browser display state, shared across the product hosts by the
existing preference mechanism. It is independent of a wallet and outside the
organization-backup allowlist. Appearance and Computer layout changes must keep
the current workspace mounted and preserve drafts, selections, navigation, and
wallet connections. Storage failure must leave the controls usable.

## Identity and navigation

`src/assets/proof-mark.svg` is the canonical rounded W. `BrandMark` and generated
favicon, touch, and social assets derive from it. Preserve proportions, clear
space, and legibility at small sizes. `src/app/appIcons.ts` is the shared line-icon
catalog for public menus, landing cards, and Computer rail, dock, and launcher.
Keep icons consistent in stroke, size, and alignment; give icon-only controls an
accessible name.

Regenerate identity assets through `scripts/generate-brand-assets.mjs`. Current
assets are under `public/brand/20261011/`. A future identity revision uses a new
physical asset directory. Preserve old public asset bytes so previously loaded
HTML and retained releases keep their dependencies.

Standalone headers and shared footers use these groups in order:

| Menu | Products in order |
| --- | --- |
| Utility | Computer, Desktop, Browser, Pages, Code, Jobs, Permission |
| Identity & social | ID, DNS, Boost, Publish |
| Finance | Wallet, Pay, AMO, Liquidity, Credit, WORK, Infinity, Inception |
| Insights | Log, Growth, Search |

Standalone headers use the compact Applications menu at 1180 CSS pixels and
below, including browser zoom. Brand subtitles stay on one line within the
header; they must not spill into status or content rows.

The brand opens Home. ID remains the menu label for the existing IDs product.
Keep canonical routes and local-preview routing intact. All first-class products
must remain discoverable; [README.md](README.md) records their destinations.

Computer uses its Apps launcher and workspace/layout controls as its header
navigation. Do not also put the standalone grouped menus in that header. The
rail or dock/launcher provides workspace access, and the grouped footer retains
public product links. Keep the full brand title readable and the desktop header
on one coherent row where space permits. On phones, a deliberate second row for
layout and local-data controls is preferable to clipped labels or smaller
targets. Mail folders, workspace navigation, local-data controls, and transaction
actions retain their separate purposes.
Dock icons and labels use consistent alignment and deliberate line height.
Keep labels, including All apps, on one line; size items for their readable text
instead of letting one wrapped label stretch the entire dock.

Individual Boost posts open as permalink reader pages (`detail=<txid>`), not
modal dialogs, on standalone Boost and in Computer. Back and Forward navigate
post history; returning to the mounted feed preserves its draft and scroll.
Reply, quote and paid-action forms remain explicit dialogs.

The desktop Boost timeline composer scrolls with the posts. Keep it inside the
feed, outside sticky timeline navigation, on standalone Boost and in Computer.
Scrolling away and back preserves the current draft.

On Boost surfaces at or below 600px container width, keep the timeline feed-first:
no inline composer; a 56px, accessibly named + opens the existing form above the
bottom navigation and safe area. Period and Sort remain in Tools with a compact
active-filter summary. The mobile form fills the visible viewport, contains focus
and scrolling, and returns to the same feed position on close or Back. Dismissal
preserves the full in-memory draft, including files, signal amounts, fees, and
quote context; successful publication retains its existing reset behavior.
Desktop Boost and Publish's separate writer retain their presentation. This is
local draft continuity while the workspace stays mounted, not a promise of
persistence across reloads or cross-page navigation.

## Content, evidence, and interaction

Give each public document a descriptive browser title and a clear primary
heading. When the main content owns that heading, render the shared header's
brand as ordinary text with unchanged styling. Verified user-authored reader
titles remain exact. The footer's native About disclosure contains a concise
public product explanation and ordinary links to the product directory; these
links are present before menu interaction. Its expanded content remains bounded
and scrollable on short screens. Home also shows its explanation directly.
Search metadata and JavaScript-free introductions use the same public product
catalog, never local drafts, wallet state, invented statistics or hidden text
written only for crawlers.

Publish's server-rendered article provides a verified readable view before
JavaScript loads. Include the complete text when it fits the bounded reading
page; label longer views as partial with their source range, total length and
an ordinary link to the complete verified text download. Never present a
partial view as the complete article. Preserve exact source text and original
authorship, with one primary title, discovery links and inspectable proof details. Keep the
initial document visible through client loading; remove it when the verified
client reader takes over, navigation changes the article, or verification fails.
The JavaScript-free directory uses the same quiet typography and accessible
link targets. Loading external media remains an interactive reader concern.

Keep the current task and primary action clear. Secondary details may collapse,
but their controls and the underlying evidence remain reachable. Use consistent
hover, selected, disabled, loading, and keyboard-focus states. Overlay behavior
includes contained focus where appropriate, Escape dismissal, focus return to
the opener, and accessible expanded/selected state. Honor reduced motion.

Exact balances, fees, Q16 WORK amounts, prices, counts, addresses, txids, and
source bytes remain inspectable and copyable. Contain long values within their
component using deliberate reveal, copy, or local scrolling. Never hide document
overflow to conceal clipped evidence. Compact display labels must not change
canonical values or accessible exact-value descriptions.

Computer notifications use the shared header bell and an accessible contained
inbox. Address/network scope, registration-bound ID history and current
owner/receiver choices stay visible. A compound transaction has one unread marker with every constituent
action's status and exact evidence inspectable. Filters state when they cover
loaded rows; incomplete counts remain qualified. Notification navigation must
preserve the departing draft and existing signing/navigation guards.

Disconnected, loading, empty, pending, unavailable, stale, and confirmed states
are distinct product states. An unverified read is not a confirmed zero. Public Log counts use authenticated public scope; supplemental ledger-only items must not silently inflate its overview or badge. Listing
Spendable uses the same readiness/error state as transfer: loading or unavailable
capacity must not render a numeric zero, while verified zero remains visible. A calm
interface must still explain errors, uncertainty, incomplete coverage, and
recovery actions. Preserve wallet/network scope and draft recovery when changing
layout or presentation. No visual cleanup may silently sign, send, retry, clear
data, or broaden authority.

Continue to wallet dismisses the exact transaction review immediately, once,
across standalone products and Computer. The owning task continues wallet
loading, fresh checks, signing and recovery with its existing busy controls and
draft preservation. A dismissed review does not establish signing or broadcast
success. Cancellation requests no signature; failed signing requires a fresh
review before another attempt.

Mobile wallet handoff is labeled Open in UniSat when no provider is present.
Explain that connection continues inside the wallet browser and local drafts,
contacts and recovery records do not follow. Keep an explicit install/update
fallback and a cancellable, focus-contained handoff disclosure. App launch must
never appear as connection success. Desktop provider/install behavior is retained.

Apply this system to first-party chrome and first-party reading views. Preserve
user-authored content, verified article text and hash commitments, supplied
media, source code, and sandboxed HTML/app output. Do not impose our typography
inside user-controlled documents or provider players. YouTube cards use our
surrounding controls; activated playback retains YouTube's own controls and its
Open on YouTube fallback. Constrain the player to the available card width and
contain thumbnails without cropping. Below the provider's 200px minimum width,
offer the external link instead of a clipped iframe. Center short mobile status
messages and their indicators; multiline statuses align the indicator to the
first text line while retaining accessible expansion. External media availability is separate from chain
verification and does not establish a successful local transaction.

A tweet snapshot card shows the poster's committed copy of a tweet in our own
typography. Label it as the poster's copy, not checked against X, and link to
the tweet. Load nothing from X: no script, iframe, avatar or logo. A withheld
snapshot is stated as hidden, never shown as an empty post. The composer's
snapshot option shows the exact copy, its size and an estimated miner fee
before signing; every committed field stays visible and editable, and the
option is absent when the node cannot keep snapshots.

New first-party Browser and Pages starter templates use neutral light/dark CSS
through `prefers-color-scheme`, sentence-case labels, and self-contained sans-serif
system type. These defaults apply only when generating new document source.
Existing drafts and imported or published HTML retain their authored styles and
exact source; the shell's appearance preference never rewrites document content.

## Credit and bond charts

WORK, credit markets, POWB and INCB share one chart frame across standalone
products and Computer. Keep the chart prominent; detailed accounting remains
available in a labeled disclosure. Use neutral lines, subtle grids,
sentence-case labels, tabular values, and container-sized axes with readable
text instead of shrinking a fixed desktop canvas.

Expose Auto, Linear and Log explicitly and name the effective scale. Log
requires positive values; zero, negative and unavailable observations must not
be replaced with invented positive values. Exact source decimals and integers
remain inspectable through keyboard, touch and pointer selection and a data
table. Pixel coordinates and display estimates never become protocol arithmetic.
Missing values break connected lines, and canonical cumulative observations
retain their supplied order even where block timestamps move backward.

Keep confirmed sales, sealed asks, unsealed intents and the mint reference
visually distinct with labeled shapes or line styles. An ask marker does not
establish current buyability. State the supplied history's coverage and sampling
limits; a bounded response is not complete history. Historical proofs converted
with the current quote are labeled “USD at current rate,” with quote time when
available. Unavailable USD stays unavailable. Appearance, scale and observation
changes never sign, submit, or change ledger state.

## Acceptance before shipping

For each affected feature, inspect its standalone surface and its Computer
workspace when both exist. For shared changes, cover the landing page, both
Computer layouts, and representative reading, form, data-table, and media
surfaces; use the complete surface inventory to avoid omitting a product.

- Verify Light and Dark explicitly, plus System selection, persistence, and a
  device appearance change. Include unavailable preference storage where the
  preference code changes.
- Inspect wide desktop, intermediate widths, narrow phones including 320px,
  and short viewports at or below 480px high. Menus, dialogs, long values, and
  primary actions remain reachable without document-level horizontal overflow.
- Measure text insets and grouped-field boundaries with empty and filled inputs.
  Verify dock label wrapping and item height. Browser fullscreen must give the
  rendered page all remaining viewport height below its controls, including
  narrow and short screens; entering fullscreen alone is not a passing check.
- Verify keyboard traversal, visible focus, accessible names, Escape and focus
  return, touch targets, and reduced-motion behavior on the affected controls.
- Inspect disconnected/loading/empty/error/unavailable and populated states,
  including long names and exact-value evidence. Verify draft, wallet, route,
  selection, and local recovery preservation when changing shared navigation.
- Review the actual rendered result; update visual snapshots only after the
  difference is understood. Run checks appropriate to the changed behavior and
  relevant shared interface, protocol, and live-data contracts.

Follow [REPOSITORY_HYGIENE.md](REPOSITORY_HYGIENE.md) and the approved release
workflow in [AGENTS.md](AGENTS.md). Reconcile this document when a user-approved
change introduces a durable design rule. Do not announce release completion
until affected local/production surfaces and the mandatory release-sync gate
verify the same released source.
