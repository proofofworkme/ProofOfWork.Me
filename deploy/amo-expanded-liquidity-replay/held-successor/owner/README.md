# Candidate-bound owner review

Run the local review from a clean, committed direct successor of eb1c7b45, using a separately verified stock source manifest and independently reviewed component inventory digests. The owner review emits digests for the 26 stage sources, the original Q5 and 742-frame inventory, and the candidate-bound phase and request validators. Supply a dry request only when its plan, receipt and invocation selectors are available.

```sh
python3 -I -B local_review.py verify-local "$evidence" "$manifest" "$selection" "$selection_sha256" \
  --dry-request "$request" --dry-request-sha256 "$request_sha256"
```

The selection is a JSON object with `format` equal to `pow-amo-held-owner-package-review-selection-v4`, `sourceBinding` (the seven observed stock fields), `releaseId`, `advance`, `baselineSha256` (the independently reviewed Node baseline) and `componentInventories` (the producer, custody and restoration inventory digests). The dry request uses the original canonical private v1 syntax, digest, disjoint WAL selectors beginning with ds105b, and distinct closing hot selector. Its tip fits at most 1,024 frames. A successful selection verifies identifiers and the engine scope. Both `physicalEvidenceVerified` and `nativeDependencyEquivalenceVerified` remain false. The phase-plan reviewer separately checks the selected owner message, newly observed invocation and boot, attempt, supervisor, absolute window, and 900-second restoration reserve.

## Remaining native integration

In the retained `review_hot.py`, `load_review` constructs `entry.Native(OLD_MANIFEST)`. Its `MixedNative.lineage` calls `load_measurements` with v3 `disk_plan.validate` for every plan. That validator requires the eb1c7b45 manifest and moving-tool runtime. Its `disk_source.original_module` admits just two original directories and exact Node executable, full script path and plan digest. `disk_source.stock_source` also reopens the original staged preflight and verified manifest. Passing a genuine successor request into the old provider cannot authenticate a successor native job.

The next binding needs the exact protected successor replay and physical runtime inventories, script destinations, current source manifest, and disjoint original/candidate job receipts, including a current closing hot measurement. Dispatch each native receipt to the verifier for its actual producer. Reopen the new source and the retained source independently. The dependency digest includes absolute paths. The retained 736b2c75 and eb1c7b45 manifests have identical engine file entries and different dependency digests. A path change requires independently reopened normalized dependency content through stock `verifyContinuedQualificationSource`; byte-identical fixture digests do not establish native equivalence. Preserve the original 742-frame inventory and Q5 invocation.

`python3 -I -B test_compose.py "$evidence" -v` runs local fixtures. The native-plan comparison changes only the manifest on an otherwise valid synthetic plan at height 978105 and exercises the existing argv resolver. It observes both concrete refusal paths before a host or journal read.
