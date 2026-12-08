# Expanded WORK liquidity: forward activation

On 2026-12-04 the owner chose to activate the 250,000-proof face with a new,
delayed declaration instead of replaying from block 977230. The runtime is
released with no declaration configured, the declaration is published with
`firstEligibleBlockOffset` of at least 2, and its pins are configured before
the first eligible block. The live indexer then writes the declaration-bound
transitions itself. No replay, held successor or cutover is involved.

Transaction `57eb5493…241f33` (offset 1, wrapped carrier) is not used by this
route. Its first eligible block is sealed without it; the settings controller
refuses its txid.

The declaration for this route is transaction `7437212c…86daa47b`, published
by the owner on 2026-12-04 with `firstEligibleBlockOffset=36`. Its pins are
derived after confirmation with the builder in section 3.

Every command below runs on the node VPS as root with isolated Python, from a
checkout of the exact released commit. Placeholders do not authorize anything;
each step needs the owner's approval.

## 1. Runtime release, declaration unset

Sixteen runtime modules, fixed in `scoped-node.py`: four new files and twelve
existing ones. `declarations/work-amo-expanded-liquidity.txt` and
`server/sql/proof-indexer-v1.sql` are not read by the API or worker and are
outside this controller. Three existing files carry accepted production
overlays (`server/proof-api.mjs`, `server/db/proof-index-reader.mjs`,
`scripts/backfill-proof-indexer.mjs`) and are composed by three-way merge
against base `2084747c3f8c2a9928b0698254641b312edf1d1d`. Two of them need a
reviewed merge for adjacent import lines; replacing an overlay with repository
bytes is forbidden.

```sh
python3 -I -B deploy/amo-forward-activation/release.py capture /tmp/<new-capture>.json
python3 -I -B deploy/amo-forward-activation/release.py plan <checkout> <commit> 2084747c3f8c2a9928b0698254641b312edf1d1d /tmp/<capture>.json /tmp/<new-plan-dir> [--reviewed-merges /tmp/<merges>.json]
python3 -I -B deploy/amo-forward-activation/release.py overlay /tmp/<plan-dir>/plan.json /tmp/<new-receipt>.json
```

The plan syntax-checks every composed file and then links the whole composed
runtime with `link-check.mjs`, without evaluating it. A missing module or named
export between the release and an accepted overlay stops the plan. Review
`review.json` and the composed files before the overlay. The overlay holds
Search, drains gateway, worker and API, installs the sixteen files and restores
the same activation; any failure restores the previous bytes. New helper files
are retained after a rollback.

After the overlay the API must report the tier closed with reason
`work-amo-expanded-liquidity-declaration-unavailable`, and the 25,000-proof
book must be unchanged (`node scripts/check-amo-liquidity-live.mjs` with no
expected txid).

## 2. Schema check

Only after step 1: the previous runtime treats the widened check as an unready
schema.

```sh
python3 -I -B deploy/amo-forward-activation/schema-node.py check  /opt/node-<version>/bin/node
python3 -I -B deploy/amo-forward-activation/schema-node.py apply  /opt/node-<version>/bin/node
```

`apply` runs the exact reviewed block from `server/sql/proof-indexer-v1.sql`
and confirms the installed runtime's own predicate accepts the result;
otherwise it restores the original. `revert` restores the 25,000-only check and
is refused once a 250,000-proof row exists. A runtime rollback after `apply`
needs `revert` first.

## 3. Declaration

```sh
npm run build:work-amo-expanded-liquidity-declaration -- draft --offset <blocks>
```

The draft gives the Mail fields for the authority wallet owner: recipient (the
declaration registry address), 546 sats, and the memo. Mail prepends
`pwm1:m:`, so the memo is the record without that prefix. The owner signs and
broadcasts locally; agents never handle keys. A transaction that does not meet
the rules activates nothing and can simply be sent again.

After one confirmation:

```sh
npm run build:work-amo-expanded-liquidity-declaration -- pins --offset <blocks> --txid <txid> --block-height <h> --block-hash <hash> --block-index <i> --transaction <tx.json>
```

`tx.json` holds `vin[0].prevout.scriptpubkey` and every `vout` with
`scriptpubkey` and `value`. The pins are derived from the outputs and checked
with the server's own verifier.

## 4. Pins, then the write gate

`settings-node.py` owns one drop-in on the API unit and reads a request on
stdin: `set-declaration` (writes disabled), `enable-writes`, `disable-writes`,
`clear`. It refuses any other source that defines the two settings, verifies
the restarted process holds exactly the expected values, and restores the
previous settings when a restart fails.

Set the pins well before block `declaration height + offset`. Immediately
afterwards the API status must show the verified declaration
(`workAmoV8.expandedLiquidity.declaration.txid`): that field is produced by the
same boundary read the indexer uses at the first eligible block.

**A boundary read that fails at the first eligible block is silent and
permanent.** That block is sealed without the declaration and this route cannot
repair it. If the status does not show the declaration with blocks to spare,
`clear` the pins and publish a new declaration.

From the first eligible block onward the status must show `replayReady` and
`schemaReady`. Only then `enable-writes`, verify
`POW_AMO_EXPECTED_DECLARATION_TXID=<txid> node scripts/check-amo-liquidity-live.mjs`,
and publish the UI through `deploy/publish/`.

## 5. Verifier helper update

Found on 2026-12-05 after the pins for `7437212c…86daa47b` were set: Bitcoin
Core's `getrawtransaction` does not state a block height, and the declaration
verifier required one, so the boundary read returned nothing in production. The
verifier now takes the height from the canonical block it already checks and
still refuses a stated height that differs.

`helper-update-node.py` installs that one file,
`server/work-amo-expanded-liquidity.mjs`, from the exact committed checkout. The
file has no production overlay. The request on stdin pins the installed and the
committed bytes; the controller drains gateway, worker and API, replaces the
file atomically with unchanged owner and mode, restarts, and restores the
previous bytes on any failure. The previous bytes are kept beside the receipt.
The scoped sixteen-file controller in section 1 is for a first install and
refuses when its new helpers already exist.

`server/proof-api.mjs` and `scripts/backfill-proof-indexer.mjs` carry
production overlays, so the same tool never replaces them with checkout bytes.
A request that names one of them must also give `baseCommit` and
`targetCommit`, two commits of the checkout with the base an ancestor of the
target and the target in the checkout's history. The tool merges the committed
change between them three ways into the installed bytes and publishes only when
the merge has no conflict and the result equals `afterSha256`. Every other
fence, the drained restart and the automatic restore are unchanged. Naming
either file without the two commits stays refused.

After the update the API status must show the declaration txid, as in section
4. If the first eligible block has already passed, `clear` the pins and publish
a new declaration.

## Tests

`npm run check:amo-forward-activation` uses fixtures and mocked services only.
