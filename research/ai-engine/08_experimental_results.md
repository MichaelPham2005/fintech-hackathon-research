# Experimental results - bounded research pilot

All results are synthetic reference-text research, not private calls or physical warning tests. Production source at base f6a86d1 was imported read-only. Raw artifacts retain every request and source hashes.

## Budget and availability

80 Gemini generation attempts:78 extraction and 2 summary preparation. 62 extraction API responses, 60 pipeline-valid decisions, 11 extraction timeouts and 5 HTTP503 responses; one additional summary timeout/network failure. No HTTP429. All recorded source-unchanged checks are true. Reported usage 65481 input and 12374 output/thinking tokens gives estimated paid-list usage $0.034931. This excludes unknown usage for canceled/failed requests and is not an actual bill. Agent-review compute is not included. No cached-token count was reported: cachedContentTokenCount was absent from all 78 extraction records; cache hits/benefits are unestablished; no explicit cache was created. Successful extraction outputs used 90-414 tokens despite 1536 ceiling; no new truncation was observed.

## Knowledge pilot

| Arm | Pipeline-valid /8 | Delivered required /13 | Successful p50 ms | Successful p95 ms | Input / output tokens |
|---|---:|---:|---:|---:|---|
| K0:M5_BASE | 8/8 | 11/13 | 1418.85 | 3907.7 | 5450 / 1428 |
| K1:M5_BASE | 6/8 | 10/13 | 1665.79 | 8892.13 | 10366 / 1133 |
| K2:M5_BASE | 7/8 | 11/13 | 1680.51 | 9295.61 | 14914 / 1215 |
| K3:M5_BASE | 6/8 | 11/13 | 1710.46 | 2745.4 | 10502 / 1104 |
| K5:M5_BASE | 6/8 | 10/13 | 1479.68 | 2238.31 | 4323 / 996 |

Latency quantiles are conditional on valid decisions; failures remain in delivery/required-recall denominators. n = 8 perarm, no repetition or randomized provider control, so no significance or population claim.

Independent agent semantic adjudication on the four common valid checkpoints: K0 supported 9/10 predicted and 8/9 required; K1/K2/K3 supported 9/9 and 9/9 required; K5 supported 8/9 and 8/9 required. This is a genuine conditional semantic improvement in the observed subset. It does not establish an overall win: K3 unavailable outputs leave 11/13 delivered required, same as K0. Provider errors cannot be blamed on semantic inability or declared caused by a longer prompt.

Baseline raw precision 14/15 and validated incoming precision 13/15 reflect a semicolon guard downgrade, a false negated obstruction and a missed isolation observation. Supported extra user-verification proposals were omitted from original partial annotations. All 3 baseline SC01 hypotheses were unsupported; policy remained UNKNOWN. See [baseline semantic adjudication](results/baseline_semantic_adjudication.json) and [knowledge semantic adjudication](results/knowledge_semantic_adjudication.json) for per-finding evidence.

K1/K2 also confuse uncertainty about actual caller identity with support for an explicitly spoken service-provider claim (UNKNOWN support, dropped). K3 fixes the mixed-language obstruction/isolation distinction on the observed returned case, but still has an unsupported scenario hypothesis and no returned final legitimate-control output to demonstrate its proposed quote improvement. Provisional knowledge default remains K0; keep K3 as a candidate, not a deployment promotion.

## Memory input ablations

| Memory | Valid /4 | Delivered required /15 | Critical prefixes | Successful p50 / p95 ms |
|---|---:|---:|---|---|
| K0:M0 | 4/4 | 6/15 | 2/2 | 1138.87 / 5656.17 |
| K0:M1 | 1/4 | 3/15 | 1/2 | 3067.08 / 3067.08 |
| K0:M2_15 | 4/4 | 7/15 | 2/2 | 1320.52 / 2387.14 |
| K0:M3 | 2/4 | 5/15 | 2/2 | 1335.74 / 1388.39 |
| K0:M4 | 3/4 | 5/15 | 1/2 | 1925.53 / 2803.23 |
| K0:M5 | 3/4 | 7/15 | 1/2 | 1286.59 / 2183.05 |

These are two legacy development conversations 115/150 s with sparse early/final checkpoints and shared actual baseline state. They are NOT continuous streaming or independent accuracy evaluation. Initial/source-sampling limitations remain explicit. The first MDEV_02 baseline started atcp 4 and skipped its claim in recent 2; preserved as a sampling diagnostic. Version 2 starts atarrival 0, requiring 2 additional baseline requests; its early inference timed out. Thus later structured state lacks that claim. M1 availability was also poor; these data do not prove long context is semantically inferior.

No structured-versus-summary common availability subset exists: MDEV_01 has structured state but no generated summary; MDEV_02 has a summary but no baseline structured state. Memory architectural superiority is INCONCLUSIVE. M4 is initial narrative-summary carryover only (previousSummary=null), not recursive summarization. Its 2 summary calls, one failed, and reported summary tokens/latencies must be added to extraction-only costs. Shared baseline preparation is experimental overhead, not a deployment cost comparison.

On MDEV_01 finalprefix, M5 retained 5/6 required findings versus 3/6 for M0; this supports investigating evidence-rich memory but does not isolate a causal winner. On MDEV_02, missing upstream state prevents recovery of earlier claims. State memory needs a gap/backfill strategy, not blind trust in prior extraction.

3/5/8 s fixed-batch availability results are in [schedule availability simulation](results/schedule_availability.json). Only span-end trigger waiting is simulated; no word alignment, STT timing, provider timing or physical cue inference. M2_30 is defined but not live-tested; M6 provider-managed history and K4 explicit caching remain untested.

## Deadline mode and held-out pilot

Two direct production-budget K0/M5 requests used the same controlled memory inputs as their relaxed counterparts; both timed out with a 1940 ms request timeout (observed full paths 1945.93 and 1956.30 ms). This zero-queue direct path does not test loaded scheduler latency and does not pass product targets. In relaxed mode the corresponding final critical prefix returned a correct severity after approximately 2183 ms, demonstrating semantic-vs-deadline separation.

Selection was frozen before opening 3 new evaluation cases: K0/M5 as a provisional candidate, not a proven winner; exact code/config/data hashes in [selection freeze](configs/selection_freeze.json). 6 requests across escalation, legitimate-service and correction/revision cases. 5 valid decisions, 1 timeout; original-reference required coverage 6/8; critical 1/1, timely critical 1/1. Conditional successful p50~1571 ms, p95~8767 ms. n = 1 critical is inconclusive for 95% acceptance. Nine other evaluation cases remain unused for inference and their utterances have not been opened by root.

Original evaluation annotations are incomplete. A separate pre-outcome agent review identified 4 severity conflicts across 24 available checkpoints before the run. One tested initial personal-data request has frozen minimum CAUTION while current policy yields INFO; this is a gold/policy rubric conflict, not justification to invent extra tactics. No thresholds or prompts were tuned to it.

Post-outcome selected-case review: raw exact-reference precision 6/9 and required recall 6/8 against original partial labels; against prior independent review, raw delta precision 8/9, delta recall 8/10; cumulative state precision 9/10 and recall 9/11. Delta and state denominators differ and must not be pooled. A THREAT observation was missed; a payment subtype is debatable; valid urgency/user-verification observations were missing original gold. Raw SC01 and stage claims remain unsupported/underdescribed. No validator suppression occurred on these 9 emitted findings. MacroF1 remains INCONCLUSIVE because the complete held-out ontology gold is not exhaustive. See [held-out semantic adjudication](results/heldout_semantic_adjudication.json). Agent review is not independent human annotation.

## Acceptance and uncertainty

No product gate is promoted. AI latency targets fail or remain unvalidated; 2/2 production-budget decisions missing. Critical recall and false alarms need representative independent calls, not n = 1 synthetic success. Mechanical fabricated-reference count 0 in these runs and mandatory local regressions pass, but substring validity is not entailment. Physical warning latency belongs to the app developer and was not tested. Cache benefit, recursive-summary fidelity, multi-update long-memory quality and generalization remain uncertain.

The next research tranche should fix the confirmed validator/source-scope issue in an isolated candidate, clarify support versus identity, review labels exhaustively and repeat paired common-subset trials before broader evaluation. No production source changes have been made.

Per-label/tactic candidate precision bounds and partial required recall are provided in [per-label semantics](results/per_label_semantics.json) and CSV. Ambiguous reviews are not forced true/false; macro-F1 remains unestablished with non-exhaustive gold.

Provenance limit: [final source bundle](results/final_source_bundle.zip) archives the final frozen runtime, research scripts, cards and fixture bytes. Earlier stages record hashes and exact model inputs, but earlier harness revisions were not retained as immutable source blobs before edits. Exact-input replay is supported; byte-identical old-harness restoration is not guaranteed.
