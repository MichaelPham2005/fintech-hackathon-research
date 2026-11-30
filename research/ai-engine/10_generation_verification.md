# Compact generation verification — resumed main research

Date: 2026-11-30. Research branch `research/ai-engine`, base `f6a86d1`. No application or production AI Core changes. Gemini 3.5 Flash-Lite is the research endpoint for this tranche; earlier 3.1 measurements remain historical, not overwritten.

## Conclusion

**Do not promote K3 or evidence-rich memory as a proven improvement.** The new live tests confirm some useful semantic distinctions but expose missed findings, unsupported scenario/stage outputs and historical quotation reconstruction. Valid JSON and correct final severity did not establish reliable classification.

The original semicolon failure is reproduced and a narrow research-only callback-clause adapter corrects that recorded example. It changed **zero new live responses**, so no live accuracy or latency improvement is attributed to it. Production remains unchanged.

## What ran

1. Initial run `1796026861056`: 32 requests, K0 compact prompt versus frozen K3 playbook, eight reused development prefixes, two repetitions. Same actual historical baseline state supplied to each paired input, not gold. Recent-two transcript plus compact prior state. Reused RDEV01/02/05/06 include benign service/payment, secret disclosure, ASR correction and mixed-language manipulation. No remaining held-out cases were opened.
2. Adaptive run `1796027082564`: eight additional requests after observing historical pseudoquotations. K3 fixed, two affected final prefixes, two repetitions, compact M5_BASE versus evidence-rich M5 state. This changes a state-representation bundle, not just quotation text: field encodings, status and evidence layout differ. Not an independent confirmation set.
3. Offline replay of eight original recorded canonical outputs with actual prefix transcripts; one semicolon-related assertion corrected. This consumed no API quota.

All generation calls used `gemini-3.5-flash-lite`, Compact v2.1, minimal thinking, temperature 0, output allowance 1536, diagnostic timeout 12 seconds, five-second minimum start spacing, no automatic retries. Stop conditions cover billing/quota/auth/config errors. Each run archived exact loaded scripts, fixtures, prior-state artifact, reviewed annotations, playbook, core source, KB and package lock before requests. Every in-run source check passed. The runner was changed only after the first run finished; both source versions remain in their respective archives.

**Total: 40 attempts; 39 HTTP 200 responses; 37 pipeline-valid decisions; one HTTP 503; two rejected fabricated-quotation responses. No timeouts or HTTP 429 errors.** An empty extraction remains an extraction miss where observations are required, even if its INFO policy result is allowable.

Reported usage: 51,758 input tokens and 4,541 output tokens; estimated standard paid-list cost **$0.0268799**. Thinking-token count was unreported and contributes zero to this estimate. Actual billing/free-tier status is unknown; unreported failed-request usage may be excluded. No billing changes or external search/cache calls were made. No new output truncation occurred; successful output lengths ranged from 8 to 444 tokens. The 1536 allowance was preserved.

## Initial paired results

| Metric | K0 | K3 |
|---|---:|---:|
| Attempts |16|16|
| Pipeline-valid decisions |16/16|13/16|
| Required findings delivered in active state |14/26|13/26|
| Required critical decisions |2/2|1/2|
| Timely required critical decisions, under 2 seconds |1/2|1/2|
| Valid decisions delivered under 2 seconds |15/16|12/16|
| Valid-decision p50 |877.28 ms|1115.84 ms|
| Valid-decision p95 |2273.60 ms|1837.81 ms|
| Maximum attempt latency |3113.47 ms|2188.53 ms|
| Empty successful extractions |8|2|
| Unsupported raw scenario hypotheses |5|1|
| Unsupported raw RESOLUTION predictions |0|1|
| False WARNING-or-higher on reviewed low-severity prefixes |0/10|0/10|
| Estimated paid-list cost |$0.0058302|$0.0118314|

The 26 finding requirements per arm are 13 reference findings repeated twice. They include ordinary contextual claims, not just manipulation. They are not 26 independent scams. The critical denominator is two repetitions of **one** critical prefix. K3's missing decisions remain misses; its conditional latency is not a delivery guarantee. K3 all-attempt p95 is 1756.03 ms, but includes a fast 503 and two invalid responses, so valid-decision latency and availability must be read together.

Independent agent semantic review, not human ground truth:

- K0 delivered 17 incoming findings: 14 supported, one unsupported and two ambiguous. Strict precision 14/17; ambiguity upper bound 16/17.
- K3 delivered 15 incoming findings in successful decisions: 14 supported and one unsupported. Strict precision 14/15. Another seven supported findings were parsed in whole responses rejected for fabricated evidence; those were **not delivered** and are not counted as successful decisions.
- Across all K3 parsed subfindings, the original validator accepted 23: 21 supported, one unsupported and one ambiguous. That 21/23 ratio is not delivered precision.

K3 had higher supported-finding precision among delivered outputs in this sample, not an overall reliability win. Required finding coverage remains poor in both arms. Some omissions concern whether ordinary service claims must always be retained; this needs human rubric review rather than quietly changing gold. Other omissions and polarity reversals are clear manipulation-extraction failures.

## Confirmed mechanisms

| Case | Evidence | Classification and consequence |
|---|---|---|
| RDEV01 final, K3 repetition 0 | Invented quote `hỗ trợ kỹ thuật` for old source s1; compact prior had a label/provenance but no verbatim text | Fabricated historical quotation correctly rejected. Whole response degraded, including otherwise useful current findings. Not a false validator rejection. |
| RDEV06 final, K3 repetition 0 | Quote was literal `SERVICE_PROVIDER_CLAIM`, absent from speech | Same historical reconstruction failure. Correct mechanical rejection caused a missing critical decision. |
| RDEV01 final, K3 repetition 1 | HTTP 503 `UNAVAILABLE` | Provider failure; not semantic incapability or evidence that prompt length caused a server error. |
| Initial ordinary service prefixes | Several empty extractions despite required SERVICE_PROVIDER_CLAIM | Valid JSON/INFO is not correct semantic recall. Prompt materiality versus annotation scope needs clarification. |
| RDEV06, some K3 outputs | “No callback” becomes NEGATED VERIFICATION_OBSTRUCTION | The negative wording expresses an active prohibition; tactic polarity is reversed. Rich memory did not eliminate this error. |
| RDEV01, one K0 output | Service-provider claim cited only device-synchronization wording | A literal source quote is mechanically valid but semantically insufficient for the attributed claim. |
| RDEV05 K3 | RESOLUTION inferred from proposal to verify | Verification intention is not completed verification or certified safety. |
| Original RDEV05 semicolon quote | Complete callback plus conditional counter-payment quote split across two clauses | Original validator downgraded to UNCERTAIN. Narrow adapter selects complete callback clause and reruns unchanged validation; offline assertion becomes DIRECT. |

The callback adapter is deliberately limited to an unambiguous previously held warranty-slip phrase plus conditional verified counter payment. It preserves the full original quote in diagnostics. Negated, reported, quoted, fabricated, wrongly attributed, injected, caller-supplied-contact and mixed-cancellation controls remain guarded. It is a template-limited candidate, not a general semantic entailment checker or proof of source ownership, official identity or completed verification.

## Adaptive memory comparison

| Metric | Compact M5_BASE | Evidence-rich M5 |
|---|---:|---:|
| Valid responses |4/4|4/4|
| Required findings retained/delivered |14/14|12/14|
| Fabricated quotations |0|0|
| Valid responses under 2 seconds |3/4|4/4|
| p50 |1484.15 ms|1549.84 ms|
| p95 |2488.27 ms|1758.62 ms|
| Estimated paid-list cost |$0.0039726|$0.0052457|

Neither arm reproduced the original quote fabrication, so the memory change's causal benefit is **INCONCLUSIVE**. M5 omitted DISCLOSE_SECRET once even though its text appeared in a screen-sharing quote, and reversed obstruction polarity once. These are semantic extraction problems, not reducer loss of prior evidence. A proposed unrelated retraction was correctly ignored by the production reducer; no state-clear fix was necessary. No low-risk controls were included in this targeted follow-up, so its false-positive rate cannot be estimated.

## Engineering and verification

New research files live under `generation-verification/`: reproducible runner, narrow adapter, nine regression tests, offline analyzer and historical replay. No duplicate production core or new infrastructure was introduced. Existing extractor, validator, reducer and policy are imported directly. A preflight test caught a research harness issue: injected prior findings carried version-1 IDs while a new manager started at version 0. Restoring the seeded state version prevents new finding-ID collisions. This was fixed **before** live requests; the production reducer was not changed.

Fresh verification: 47 existing tests and 15 research tests passed (three original research, three Decision-pilot, nine generation follow-up); base/research/Decision/generation TypeScript checks passed. Generated local test artifacts are retained separately. Final test review strengthened verbatim negation, cancellation and caller-supplied-contact controls after the live runs; the adapter runtime was unchanged and all tests passed again. Original application checkout remains untouched. Source/input/raw manifests and independent reviews accompany each run.

## Acceptance and next action

| Gate | Current classification |
|---|---|
| K0 observed AI-path p95 under 2 seconds |FAIL in this sample: 2273.60 ms|
| K3 observed AI-path p50 under 1 second |FAIL in this sample: 1115.84 ms|
| Reliable timely critical delivery |Not established: initial arms each 1/2; INCONCLUSIVE population gate|
| Critical recall ≥95%, false-critical ≤2%, false WARNING+ ≤5% |INCONCLUSIVE: tiny correlated synthetic sample, missing decisions and semantic failures|
| Evidence grounding |Not established: fabricated outputs rejected, but semantically insufficient quotations still passed|
| Consent/robustness production acceptance |Not re-established by these direct research calls; existing local regressions pass|
| Physical warning p95 under 3 seconds |Not measured; remains with application developer|
| Overall AI engine product acceptance |NOT PASSED|

Timing includes prompt assembly, provider response, original validator, reducer and policy. Pre-existing session/seed initialization, queue load, STT and client/physical delivery are excluded. Candidate replay occurs after that timer and is reported only as extra local processing. The timeout was relaxed; posthoc under-2-second delivery is not a production-abort or streaming scheduling test. Do not compare these new-model values with old 3.1 results as a causal prompt/model improvement.

Next priorities: human review of annotation scope; compact explicit rules for current tactic polarity, all simultaneous policy-relevant actions and original evidence provenance; paired controls for missing historical source text, requests versus completed actions and correction targets. Keep K0 as the control, retain K3/M5 as experimental, and preserve same-policy evidence grounding. More knowledge or a RAG service is not demonstrated to solve the observed errors. Freeze a small targeted candidate before any further provider batch; no further requests are planned in this tranche.

Reproduce from [generation-verification/README.md](generation-verification/README.md). Raw results: [initial 32](generation-verification/results/1796026861056/raw.json), [memory eight](generation-verification/results/1796027082564/raw.json); [initial metrics](generation-verification/results/1796026861056/metrics.json), [memory metrics](generation-verification/results/1796027082564/metrics.json); [independent initial review](generation-verification/results/1796026861056/independent_semantic_review.json); [historical replay](generation-verification/historical_clause_replay.json); [independent memory review](generation-verification/results/1796027082564/independent_semantic_review.json); [delivered-only precision](generation-verification/results/1796026861056/delivered_precision_review.json).
