# Held custody and capacity review

`render.py` reproduces local changes against the SHA-256 values in `predecessors.json`. It accepts a reviewed seven-field `sourceBinding`, a distinct release ID derived from its commit, and the six candidate stock member digests. Its CLI emits a source diff on stdout. The system that issues the review must authenticate its provenance and perform the independent stock `inspect-sources` check.

```sh
python3 -I -B render.py "$EVIDENCE" "$CANDIDATE/deploy/amo-expanded-liquidity-replay/qualification-segments.mjs" "$CODEC_SHA256" "$REVIEW_JSON" "$REVIEW_SHA256"
AMO_CUSTODY_EVIDENCE="$EVIDENCE" python3 -I -B test_custody.py -v
```

The review JSON has keys `source`, `release` and `stock_pins`. The stock map contains `preflight.mjs`, `publish.mjs`, `storage.mjs`, `qualification-segments.mjs`, `resource-policy.mjs` and `limits.json`. The current protected stage and receipt root derive from the release. Local fixtures exercise both production refusal of synthetic historical inventory and a separately marked synthetic complete closure.

| Boundary | Verified contract |
| --- | --- |
| Historical spool | Original 736b inventory digest `57146ebcaeaaf503ff0bb739f70960e36512f648230143ac50272b48b8175f0c`, 742 frames through 977971. Original sealed files, source and terminal must reopen. |
| Fresh groups | Up to 1,306 frames through 979277 in 82 groups. The last starts at offset 2038 with 10 frames. Each group has exact height, seal and current-invocation journal coverage. |
| Scratch and reservation | 6 GiB aggregate and 144 MiB per segment. The shared policy permits up to 128 GiB logical native wire per generation; the independent allocated-stage ceiling remains 48 GiB. The 128 MiB file remains a control-device reservation. Transaction headroom charges twice the greater of physical file length and authenticated expanded length, with 384 MiB reserved at dry review for the maximum 192 MiB logical input. Original data/WAL, inode, memory and restoration floors still apply. |
| Physical reader | `held_wire.py` verifies the complete wire against the exact candidate Node codec and receipt SHA-256. Python expands complete original row bytes one at a time and keeps slices lazy. The native historical and current replay checks still compare all fields. |
| Historical measurements | The 875-source bridge checks the original source receipt, matching engine digests and the original native Q5 continuation check for installed dependencies under distinct checkout paths, exact previous checkpoint, declaration, database and full row digests. The protected old native WAL/hot modules retain their original producer identity. The hot verifier uses its own original seed module. |

The fixture does not establish a current native chain tip, stage capacity, PG16 allocation or release authority. Native qualification needs the actual candidate source review and new private runtime inventories. In particular, the original protected mixed dry entry and its disk/replay manifests select the eb1 lineage. They require a separately authenticated current provider that also reopens the retained historical jobs. The ordinary q6 single-JSON detached path remains separate. New measurements and current receipts must use the real measured closing branch and exact successor bytes.

For relocated dependency paths, the protected post-hold validator runs the source-only native Q5 verifier once inside the current qualification deadline. It verifies the independently pinned stock checker, both protected source manifests, original Q5 qualification and journal, and the actual retained dependency content. Its short-lived result is scoped to the current held receipt. Offline selection alone supplies no such proof.

The current geometry is read from the canonical `limits.json` through strict JavaScript and Python readers. Rendered runtime code embeds that reviewed policy and is separately byte-pinned. A larger logical range does not grant disk allocation, relax a physical floor, or make retained historical evidence current.

The December 3 successor retains the earlier 1,152-frame/56 GiB and
1,344-frame/72 GiB measurements as history. Current admission uses 2,048 frames/128 GiB across the complete producer
and verifier chain. Continuation namespaces may split a sixteen-frame group;
the bounded directory census and metadata reservation must account for those
real splits without increasing the 48 GiB allocated-stage allowance.
