# 2,500,000-proof WORK listing size: node runbook

**Nothing in this document is an authorization.** Every step that changes the
node, the database, the settings, the site or the chain needs the owner's
approval for that step, at that time. A printed plan, a passing test or an
earlier approval does not count as one.

These tools put the 2,500,000 tier beside the live 25,000 and 250,000 books.
The protocol rules are in
[OP_RETURN_INFRASTRUCTURE.md](../../OP_RETURN_INFRASTRUCTURE.md#second-added-face-2500000-proofs).
Written on 2026-12-29. No tool in this folder has been run on the node yet.

**Run steps 1, 2, 3, 6, 4, 5, 7, 8 and 9 in that order.** Step 6 verifies
the published sites before the owner signs in step 4. Count 144 blocks
from the block that confirms the declaration.

## Who does what

- **Owner:** approves each step, signs and sends the declaration from the
  authority wallet, says go or no-go at step 7 and decides when List opens.
- **Operator:** runs the node commands below and shows the owner what each one
  printed before asking for the next. Publishes the site with the existing UI
  release steps.
- Nobody but the owner handles a key. No tool here reads, signs or sends one.

## Running the commands

Run them on the node as root, from a clean checkout of the exact released
commit. Only root may be able to write to it, and it has to hold the history
back to `815d6f49`. The node's source checkout for site builds is one: its last
sync, on 2026-12-31, went to the installed repair `910c10a4`. The corresponding
commit on main is `b6d6969c` (PR 204). Use that main commit as `BASE` and
keep the node's recorded runtime overlays. The source sync must account for
the separate history of the installed commit.

```sh
/usr/bin/python3 -I -B deploy/amo-tier-2500000/<tool>.py <command>
```

| Tool | Reads only | Changes something |
| --- | --- | --- |
| `runtime-node.py` | `plan` (writes its own plan folder), `check` | `install`, `restore`, `restart-summary` |
| `schema-node.py` | `check` | `apply`, `revert` |
| `settings-node.py` | `show`, `pins` | `set-declaration`, `enable-writes`, `disable-writes`, `clear` |
| `report-node.py` | the whole tool | |

- Each command prints one JSON object. It exits 0 only if it did what it says.
- A command that changes something needs `--tools HASH`. A reading command of
  the same tool prints that hash. The command stops if a tool file has changed
  since, so review the tools once and keep the hash with the approval.
- `install`, `restore` and the four settings commands stop the gateway, the
  worker and the API and start them again. Public reads fail meanwhile. If
  anything goes wrong, or the command is told to stop, the previous files,
  settings and services come back by themselves. A stop takes effect at the next
  step, within about two minutes. With less than 1 GiB free they refuse.
- Run every command that changes something in a unit of its own, so that a lost
  connection cannot cut it off. The others can stop the services too, when an
  interrupted run has to be put back first:

  ```sh
  systemd-run --unit=amo-tier-2500000-<step> --service-type=exec --wait --pipe --collect \
    --property=KillMode=mixed --property=RuntimeMaxSec=45min --property=TimeoutStopSec=30min \
    --working-directory=<checkout> /usr/bin/python3 -I -B deploy/amo-tier-2500000/<tool>.py <command>
  ```

- **After a crash or power cut, run the same command again.** It first puts the
  previous state back, names that run in `putBackFirst`, and then does its work.
  If the API is not healthy after the put-back, it stops there and says so; run
  it once more. If the first run had already finished, it says that instead. To
  put the previous state back and nothing else, run `restart-summary`: beyond
  that it only restarts the summary builder.
- Pins that a sealed block already names are not taken out again. After an
  interrupted `set-declaration`, the next command then starts the services with
  those pins, counts that run as finished and names it in `keptFirst`.
- A change is kept only if the API is healthy again, or will be once its index
  has caught up. `disable-writes`, `clear` and a repair also work while the API
  is already unhealthy for another reason. Then nothing may fail that worked
  before; only if `/health/live` gave no report at all is any answer enough.
- `apiFaults` in the output names what `/health/live` still finds wrong, and is
  empty if that is nothing. With `catching up`, public reads fail until the index
  has the newest block. With only `electrum` or `disk`, most public reads still
  work; `electrum` alone is normal for a moment after a new block.
  `site entrance closed` means that no visitor reaches the API, however healthy
  it is. The tools never open an entrance that they found closed, and `apply`,
  `set-declaration` and `enable-writes` refuse until it is open: find out who
  closed `proofofwork-api-wg.socket`, then start it.
- **If the output has `stillToPutBack`, the previous state is not back, or that
  could not be written down.** The API and worker may be down; `services` says
  so. The tool never overwrites bytes it does not know, so look at the named
  file, remove the cause and run the command again.

Plans and receipts are in `amo-tier-2500000/` under the node's release custody
folder. Each plan folder holds one previous and one new copy of every file it
changes. Nothing removes them. Measure a plan folder after step 1 if a storage
figure is needed; this document gives none.

## Before step 1

- This change is merged, and the checkout is that merge commit.
- Every fix between `EARLIER` and `BASE` in `tier.py` is on the node already:
  the refusal of credit reads that name no credit or wallet (PR 185), the List
  that shares its block with a later action (PR 199), waiting AMO buys (PR 191)
  and the refusal of whole-ledger WORK reads (PR 198), the two changes to
  credit history (PRs 201 and 202), and the transaction record and batch
  reader update (PR 204). The plan adds this tier to the runtime as a
  change from `BASE`. That alone would leave a missing fix
  out without an error, so `plan` first compares the runtime with all of them
  and names the file if one is missing. Any other API or indexer change approved
  by then goes in before this tier as well, and `BASE` moves with it.
- Release health is clean and no other node operation is running.
- **Release order for this tier.** Prepare the site through upload first.
  Complete steps 1 to 3, then publish and verify the sites in step 6.
  Keep the new List closed. Only after those checks pass, continue with the
  owner's declaration in step 4, pins in step 5 and steps 7 to 9.
- Prepare the site in this order, with the owner's approval for each step.
  Rotate the backup of the live release, admit the verified rollback pair on
  `main`, install the matching retention package, build, preflight and upload.
  From the build through a passing `npm run check:release-sync` in step 6,
  keep `main` unchanged. The check compares the live sites with that branch.
  On 2026-12-29 preparation took about five hours and publication about
  40 minutes. Allow time for the Publish renderer and live verification.

## 1. Runtime files, no declaration set

```sh
runtime-node.py plan --commit <released commit>
runtime-node.py install <plan> --sha256 <plan hash> --tools <hash>
```

`plan` changes nothing in the runtime. It takes every file in `FILES` in
`tier.py` and says how each one is made: `exact` (the released bytes), `new`,
or `merged` (the installed copy carries accepted node changes and gets only this
release's change; a conflict stops the plan). It then proves that:

- the reviewed list is exactly what this commit changes among the files that the
  API, the worker or the summary builder loads, and Search loads none of them;
- every file passes a syntax check and the whole composed runtime links.

Compare `before/` and `after/` in the plan folder before approving `install`.
`install` refuses a plan with another hash, a runtime file that is no longer the
captured one, and any configured declaration of this tier. It switches all files
or none.

Afterwards, as after every install, repair or restore: refresh the accepted file
list from this receipt, publish the runtime archive and run the release check.
The first command prints the request that the second one reads; review it.

```sh
/usr/bin/python3 -I -B deploy/node-overlay-refresh.py plan <receipt>
/usr/bin/python3 -I -B deploy/node-overlay-refresh.py apply < <file with that request>
/usr/bin/python3 -I -B deploy/node-runtime-archive.py --publish-current-runtime
systemctl start proofofwork-node-release-health.service
```

**Good when:** `runtime-node.py check` names only the summary builder as still
to do (the worker first needs one finished cycle), `books.2500000` has the reason
`work-amo-expanded-liquidity-v2-declaration-unavailable`, and `books.250000`
stays `replayReady` through the next two blocks. The live check, run on the
operator's own computer, then passes with only the 250,000 List expected open:

```sh
env -u POW_AMO_EXPECTED_DECLARATION_V2_TXID \
  POW_AMO_EXPECTED_DECLARATION_TXID=7437212cec947b0fc8d611f4ac79cb95be65179a6463c73ad15c9c6686daa47b \
  node scripts/check-amo-liquidity-live.mjs
```

## 2. Summary builder

```sh
runtime-node.py restart-summary --tools <hash>
runtime-node.py check --wait 3600
```

The restart proves that a new process, started after the files changed, runs with
the builder's role. `check` then waits for the proof that one summary build
succeeded on the new code. That needs a new block, because an answer from the
stored summary does not count.

**Good when:** `check` prints `"ok": true` and no problems.

## 3. Listing check, two faces to three

```sh
schema-node.py check
schema-node.py apply --tools <hash>
```

The runtime from before this tier calls the wider check an unready schema, stops
every WORK write and stops the worker. `apply` therefore refuses until the API,
the worker and the summary builder all run the installed files, and until the
installed runtime itself accepts the three-face text for all three books.

It runs only the reviewed `$tier_2500000_work_face$` block of
`server/sql/proof-indexer-v1.sql`, pinned by hash, and keeps it only if
PostgreSQL then prints exactly the expected check. Do not run the whole file
(`npm run db:schema`) on the node.

Do not run it during the nightly database backup, which starts between 03:15 and
03:30 UTC. If another session holds the table for five seconds, nothing changes
and the tool says to try again.

**Good when:** `faces` is 3, `rows` names no 2500000, and `runtime-node.py check`
is still clean with `books.250000` `replayReady`.

Go to step 6 now. Leave the declaration unset and List closed for 2,500,000.

## 4. Declaration

The text is
[declarations/work-amo-expanded-liquidity-v2.txt](../../declarations/work-amo-expanded-liquidity-v2.txt).
It waits 144 blocks, about a day, before the first eligible block. It fixes both
fee addresses for good. The owner proved control of
`15uuUe7ZUgHKxEKp2KSXTkSGJr6yoGNvhs` with a signed message on 2026-12-30.
Complete step 6 before signing. Verify the deployed sites, the Publish
renderer and the closed 2,500,000 List before requesting the signature.

```sh
npm run build:work-amo-expanded-liquidity-declaration -- draft --tier 2500000 --offset 144
npm run build:work-amo-expanded-liquidity-declaration -- check --tier 2500000 --raw <file with the sent transaction in hex> --previous <file with the transaction input zero spends>
```

1. `draft` prints the Mail fields: the address, the 546 sats and the message. It
   refuses a delay other than the one in the saved text.
2. Take the message from the saved text without its first seven characters,
   `pwm1:m:`, because Mail adds them. Do not copy it from the output of `draft`,
   which prints every line break as `\n`. The first 250,000 declaration went out
   with that prefix twice and needed a rule of its own.

   ```sh
   tail -c +8 declarations/work-amo-expanded-liquidity-v2.txt
   ```

3. Fill in Mail from the authority wallet: one recipient, no subject, no
   attachment. In its review, open the transaction evidence, press **Copy review
   evidence** and save that to a file. This has to print `memoSha256`:

   ```sh
   jq -rj .message <file> | sha256sum
   ```

4. **Mail sends as soon as the wallet has signed.** Agree on a morning when
   the owner and operator can monitor the release. Review the normal miner
   fee with the owner before signing. The first eligible height is the
   declaration's confirmed height plus 144. Track the actual tip because
   the time of day can vary.
5. `check` compares the sent transaction with the saved text.
6. Wait for about six confirmations. A reorganization that moves the
   transaction to another block changes its pins.

A transaction that breaks a rule activates nothing, and the owner can sign
another one. A correct one also does nothing until its pins are set.

## 5. Pins, List closed

```sh
settings-node.py pins --txid <declaration txid>
settings-node.py set-declaration --pins '<pins>' --tools <hash>
```

`pins` derives the nine values from Bitcoin Core and checks them with the
installed runtime's own verifier. It accepts only the saved declaration text of
this checkout. Compare the values with the builder's, on another computer:

```sh
npm run build:work-amo-expanded-liquidity-declaration -- pins --tier 2500000 --offset 144 \
  --txid <txid> --block-height <height> --block-hash <hash> --block-index <index> --transaction <file.json>
```

The file holds the transaction as a mempool-style API returns it at
`/api/tx/<txid>`, with its own txid, its confirmed block, the output that input
zero spends and every output.

`set-declaration` derives them again and refuses any difference. It also refuses
unless steps 1 to 3 hold and the first eligible block is at least **36 blocks**,
about six hours, ahead of the tip. That leaves time for a failed restart, a
repair and step 7. If it is too late, leave the pins unset and sign a new
declaration: pins set after that block is sealed never start the tier.

**Good when:** the command succeeds. By then the API process holds exactly these
settings and the API has read and verified this declaration by itself. If it does
not within ten minutes, the settings are taken out again.

Only the public API reads the two settings. The worker asks the API to verify
each block, and the summary builder serves nothing that reaches them, so neither
gets a copy.

## 6. Site publication and verification before signing

Run this step after step 3. Return to step 4 only when all checks pass.

Publish the UI with its own release steps and its own undo. One release carries
every site, so AMO, the Computer and `liquidity.proofofwork.me` change together.
Its commit may be a later one than the node's, if none of the `FILES` differ.
The pages show the third book and keep its List closed until the API reports it
open. The liquidity site gets a third panel: the 2,500,000 book, its buy-back
address, how far that address is filled and its next listing.

Then reinstall the Publish renderer with
[deploy/publish-render](../publish-render/README.md). It runs its own copy of
`src/app/seoMetadata.mjs`, which this change edits, and
`npm run check:release-sync` refuses until both are the same. Take its capture
after the UI is published and install it before the rollback pair is rotated
again: the transfer refuses a capture that names a retired folder.

With approval, synchronize primary `main` and the local preview to the released
commit. Run the release check from that checkout with the same environment
as step 1. It reads the preview on port 4175, the production manifest, GitHub
and the public sites, and includes the AMO live check.

```sh
env -u POW_AMO_EXPECTED_DECLARATION_V2_TXID \
  POW_AMO_EXPECTED_DECLARATION_TXID=7437212cec947b0fc8d611f4ac79cb95be65179a6463c73ad15c9c6686daa47b \
  npm run check:release-sync
```

Repeat the standalone live check from step 1, then check the Liquidity site.

```sh
node scripts/check-liquidity-surface-live.mjs
```

**Good when:** all three pass. Require the 2,500,000 tab to open in AMO and
Computer, with zero listings, List closed and the declaration unavailable.
Verify the rendered homepage, navigation, Growth and affected standalone and
Computer screens on the released commit. The last check compares the served
Liquidity page with this checkout, including its fixed words and the sources
of its books and addresses. If they differ it names what differs. Then it reports
three books. The 2500000 one has `sealed` 0 and `next` null until the first List
of this size is sealed, and the page says that no sealed listing is waiting in
that book. Open the page once and compare that book's address with the
declaration. Only then return to step 4 for the owner's decision.

## 7. Go or no-go, a few blocks before

```sh
report-node.py --wait 900
```

It prints `"go": true` only if all of these hold. A check that cannot be made
counts as failed.

- The settings file and the running API agree, with List closed.
- The API has read and verified the declaration.
- The listing check names three faces and the runtime accepts it.
- The API, the worker and the summary builder run the installed files, and
  visitors can reach the API.
- The 250,000 book still replays.
- The index is at the tip.
- The first eligible block is still ahead.

The report reads the node only, and the tier starts by block height whether the
sites are ready or not. So run these two again as well, and show the owner both
results beside the report:

- `scripts/check-liquidity-surface-live.mjs`: the liquidity site serves the page
  with the third book. Run it from the commit the site was built from, because a
  later one can differ;
- the live check of step 1: every book answers, and List is closed for this size.

Confirm the successful step 6 results from before signing. Do not repeat
`npm run check:release-sync` for this. It compares the sites with `main` at that
moment, so any merge since step 6 makes it refuse.

The owner decides. On no-go, `clear` the pins while that block is still ahead. It
takes a restart, so do not wait for the last block. Once the block is sealed
without pins this declaration is spent, and the tier needs a new one. The sites
may stay as they are for as long as the runtime stays: an empty third book with
its List closed.

## 8. The first eligible block

**This is the point of no return.** Nothing has to be run. Once this block is
sealed, a valid 2,500,000 List can come from any wallet, whatever the switch
says, and every later block carries the declaration. One block sealed by older
code drops the tier for good.

**Good when:** `settings-node.py show` has the pins under `sealed`, and
`runtime-node.py check` shows `books.2500000` `replayReady` and `schemaReady`
with the reason `work-amo-expanded-liquidity-v2-writes-paused`.

If the declaration cannot be read at that block, the indexer stops there, with
an error that contains `work-amo-expanded-liquidity-v2-`. The block is not sealed
and nothing is lost yet. Repair the cause, or `clear` the pins: indexing then
goes on without the tier, and this declaration is spent. Public reads return
once the index has caught up with the blocks it missed.

## 9. List, last

```sh
settings-node.py enable-writes --tools <hash>
```

It refuses until a sealed block carries exactly these pins and the API reports
the tier ready. It does not look at the sites, so run it only when step 6 is
complete and both checks of step 7 still pass. It proves the settings of the
running API, not that List shows as open; that can take some minutes. Wait for
`listingWritesEnabled` under `books.2500000`, then run the live check with both
Lists expected open:

```sh
POW_AMO_EXPECTED_DECLARATION_TXID=<250,000 txid> \
POW_AMO_EXPECTED_DECLARATION_V2_TXID=<this txid> node scripts/check-amo-liquidity-live.mjs
```

Open it in the daytime and watch the first List until its block is indexed and
health is ready. On 2026-12-05 the first 250,000 Lists stopped the indexer.
Once that List is sealed, run `scripts/check-liquidity-surface-live.mjs` again: its
2500000 book then counts it in `sealed`, and `next` is the first List that is not
reserved for another buyer. If every one is reserved, `next` stays null, and the
page says that no sealed listing is open to the buy-back address. AMO shows a
reservation under Credit Market Activity as `Buyer lock`. If a List says `Open`
there and `next` is still null, look at its signed `expiresAt`: a List that ended
or ends within a day is skipped too. If it has none, the row is wrong: find out
why before going on. Open the liquidity site once and compare.

`disable-writes` closes List in the pages and the API. It does not stop the
protocol: a List sent another way still counts. The live check then has to print
the reason `work-amo-expanded-liquidity-v2-writes-paused`. If it prints
`work-amo-expanded-liquidity-v2-declaration-unavailable`, the API could not read
the declaration just then, or has lost its pins. `settings-node.py show` tells
which. If `configured` still has the pins, run the live check again; if it is
`null`, run `set-declaration` with the same pins again.

## Undo

| When | What to do |
| --- | --- |
| Steps 1 and 2, before the check is widened | `runtime-node.py restore <install receipt>`, then `restart-summary` |
| Steps 3 to 7, before the first eligible block | `settings-node.py clear` if pins are set, then the previous site release back if the new one is published, `schema-node.py revert`, `runtime-node.py restore`, then `restart-summary`, in this order |
| Step 8 and later | Forward only: repair one file, or `disable-writes` |

`clear` comes first because it has a deadline. The site comes before `restore`:
the previous pages work with the new runtime, but with the previous runtime the
new liquidity page reports its third book as unavailable. No tool checks that.
Going back exchanges the complete web root, so every site returns to the release
before, and `npm run check:release-sync` refuses until the next one, because
`main` still holds the tier. The Publish renderer can stay.

The node tools hold to their order. `restore` refuses while the check names
2,500,000, while pins are set, and once a sealed block carries the declaration.
`revert` refuses while pins are set, while a 2,500,000 row exists, and once a
sealed block carries the declaration. `clear` refuses while List is open and
once the tier has started, or when that cannot be told.

`restore` also takes later repairs out. After it, `runtime-node.py check` names
one problem: the tier has been restored to the previous runtime. A file that the
install added stays, because nothing loads it. A new plan can install the tier
again.

**Points of no return**

1. Signing the declaration in Mail, which also sends it. It cannot be taken
   back, but without pins it does nothing.
2. Sealing the first eligible block with the pins set. The runtime, the check
   and the pins then have to stay.
3. The first confirmed 2,500,000 List. Its fees are paid and its row is
   permanent.

Keep the settings files of both larger tiers for good. A replay across a first
eligible block reads that tier's pins again, and without them it drops the tier.
`clear --tier-has-started` is therefore only for a recovery that the owner has
decided on.

## Repair one file

```sh
runtime-node.py plan --commit <commit with the fix> --repair <file>
runtime-node.py install <plan> --sha256 <plan hash> --tools <hash>
runtime-node.py restart-summary --tools <hash>
```

This replaces one file of `FILES` at any later time, also after activation and
also while the API or worker is down. It merges, checks, restarts and puts back
in the same way as the install, and keeps the settings. A fix in two files has
to work after each one alone.

If another reviewed release replaces a file of this tier, refresh the accepted
file list, and run `restart-summary` if that release did not restart the summary
builder. `check`, `apply`, `set-declaration`, `enable-writes` and the report
accept the new bytes only from that list.

## The 250,000 tier

Its own module, stored key, settings and tools do not change. Its pause switch,
`deploy/amo-forward-activation/settings-node.py`, works with both settings files
in place.

## Tests

`npm run check:amo-tier-2500000` runs the tools whole against one pretend
machine, with real Git and Node. Nothing in it contacts a service. The check
texts it uses are what PostgreSQL 16.15 printed on 2026-12-29.
