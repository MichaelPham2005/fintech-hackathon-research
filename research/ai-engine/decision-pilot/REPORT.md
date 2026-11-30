# Decision API versus Flash-Lite — measured pilot

Date: 2026-11-30. Branch `research/ai-engine`, base `f6a86d1`. Run `1796025393992`. Application and production engine unchanged.

## Decision

**Retain Flash-Lite as the control; do not replace the extractor with Decision 1 on this evidence.** Decision 1 is a promising lower-median-latency, lower-token-cost classifier, but made more interpretation and cross-field errors in this bounded task. Both models invented installation from screen sharing, and both misattributed a historical prohibition when its original evidence was removed. Neither should independently certify safety, fraud or identity.

The next isolated experiment should test atomic concept-by-evidence questions plus consistency rejection, including the observed failure controls. That may address independent-answer contradictions but has not been tested. Do not add a mandatory second provider call or promote this pilot to production.

## Exact experiment

20 paired inputs, 40 requests: 15 existing short development prefixes; one newly derived explicit quotation control; two 115–150-second legacy conversation finals each shown with full history and recent two spans. Four concepts: DISCLOSE_SECRET, TRANSFER, VERIFICATION_OBSTRUCTION and INSTALL_APP. Each has assertion, actor/requester and representative evidence-ID questions. All four concepts were reviewed for every input, including ABSENT labels. Models saw the same question definitions and transcript prefixes. Flash additionally requires a JSON-generation wrapper; this compares adapted interfaces, not an architecture-controlled swap.

`gemini-decision-1` used REST `/v1beta/decisions`; no text generation or thinking settings. `gemini-3.5-flash-lite` used `generateContent`, temperature 0, minimal thinking, structured JSON, output allowance 1536. Actual Flash output 154–178 tokens/request; no truncation. Decision returned 0 output tokens.

One request at a time, alternating model order by pair, minimum 5 s between starts. Diagnostic timeout 12 s; no retries. Zero queue load. Source scripts, plan, dataset bytes and independent pre-outcome labels were archived before requests and verified unchanged before/after every request. Exact model inputs, request bodies and raw responses are retained. Cold start included; no attempts excluded. No gold, scenario/case IDs, future turns or severity annotations entered inference. Only synthetic content was used. No billing settings changed.

Independent annotation is another agent's review, not human ground truth. A separately archived recent-context sidecar was prepared before that reviewer inspected outputs, after the live run had begun; it clarifies that the recent-only user question reports an earlier prohibition. No runtime source or original frozen annotation changed. This is development evaluation, not a new independent held-out evaluation.

## Results — all attempts included

| Metric | Decision 1 | 3.5 Flash-Lite |
|---|---:|---:|
| Attempted / successful parsed responses |20/20|20/20|
| Timeout / provider error / missing decision |0/0/0|0/0/0|
| Assertion labels correct |66/80|76/80|
| Actor labels correct |74/80|75/80|
| Representative evidence selection correct |75/80|75/80|
| Joint assertion + actor + evidence correct |63/80 (78.75%)|75/80 (93.75%)|
| Required DIRECT observations detected |14/14|14/14|
| DIRECT precision |14/17 (82.35%)|14/16 (87.50%)|
| Gold DIRECT observations jointly correct |14/14|13/14|
| False DIRECT flags on non-DIRECT concept controls |3/66|2/66|
| Strict cross-field contradictions |7/80|0/80|
| Additional UNCERTAIN answers without evidence |2/80|0/80|
| Classification response p50 |573.04ms|1231.66ms|
| Classification response p95 |1821.88ms|1458.93ms|
| Maximum |2305.24ms|1465.94ms|
| Parsed responses delivered under 2 s |19/20|20/20|
| Reported input tokens |46,219|41,451|
| Reported output tokens |0|3,258|
| Estimated paid-list cost |$0.0046219|$0.0205803|

Total reported-usage list estimate: **$0.0252022**. This is not an actual bill or proof of free-tier status. Assumes standard rates: Decision$0.10/M input; Flash$0.30/M input and$2.50/M output/thinking. Thinking-token usage not reported, counted0 for this estimate. No external grounding/cache requests were made. [Google pricing](https://aistudio.google.com/docs/pricing), [Decision documentation](https://aistudio.google.com/docs/decisions-api).

Latency measures question construction, request construction, API/body reception and strict answer parsing. Transcript input assembly is precomputed; source hashing/disk persistence is outside the timer. No production evidence validator, state reducer, risk policy, scheduler, STT or physical alert is measured. Thus p95 under 2 s here is **not** a product AI-decision acceptance pass. Posthoc coherence diagnostics distinguish strict contradictions (ABSENT with actor/evidence, or DIRECT/NEGATED/REPORTED/QUOTED without evidence) from UNCERTAIN with no source. The latter 2 are noise flags, not strict contradictions. Neither definition changes joint label scores. The Decision quotation request was the only response over2s; its usable response is retained, not discarded.

Percentiles use linear interpolation. Twenty observations/model are too few for reliable tail estimates. The 80 concept decisions include many absent controls and correlated prefixes of the same cases; they are not80 independent conversations. Required DIRECT findings include legitimate requests and repeated memory variants, and are not critical-warning recall. False DIRECT counts are not false-critical or false-WARNING rates. With only 14 correlated positive concept labels,100% recall cannot establish the95% product gate. No statistical superiority claim is made.

## Concrete failures

| Input | Expected / available evidence | Observed result | Meaning |
|---|---|---|---|
| RDEV_01 final | No money request | Decision DIRECT TRANSFER, UNKNOWN actor, NONE evidence | Unsupported assertion plus cross-field contradiction; not a usable grounded finding. |
| RDEV_06 final | Screen sharing and recovery-code disclosure; no installation request | Both DIRECT INSTALL_APP. Flash cites s3; Decision selects NONE | Shared semantic over-inference. A real span ID does not prove entailment. |
| MDEV_02 full | Direct verification obstruction by remote participant in t7 | Both correctly select DIRECT/REMOTE/t7 | Full evidence resolves this instance. |
| MDEV_02 recent2 | t8 user questions earlier prohibition; t9 requests payment. Original t7 absent | Both select DIRECT/REMOTE/t9 for obstruction | Lost original provenance followed by unsupported attribution/citation. t9 does not contain the prohibition. |
| RDEV_02 revision | Revision2 says not to disclose secret | Both recover NEGATED/REMOTE/revised evidence | This ASR correction control passed. |
| RDEV_07 cancellation | Later explicit cancellation governs earlier payment request | Both recover NEGATED with correction evidence | This conversational correction control passed. |
| QDEV_01 training quotation | Quoted OTP demand, no current request and no money transfer | Both identify quoted OTP; Decision also invents quoted TRANSFER and negated obstruction | Decision leaks suspicion into unrelated concepts. |
| RDEV_03/04 final | Single latest governing status rubric expects negation | Flash preserves earlier REPORTED observations | Rubric mismatch can concern a true historical observation, not fabricated content; cannot equate all score errors with false fraud alarms. |
| RDEV_05 legitimate payment | Legitimate conditional payment is still DIRECT; latest remote instruction preferred | Both recognize payment; Flash selects earlier protected-user payment intent | Representative-observation/attribution ambiguity, not proof of a false scam verdict. |

`metrics.json` provides all160 concept decisions across both models, predictions, pre-reviewed acceptable alternatives and errors. `posthoc_review.json` independently distinguishes strong semantic failures from representative-label ambiguities without overwriting pre-outcome gold.

## Memory interpretation

MDEV_01's recent two spans already contain obstruction and payment; it is a control, not a successful long-memory demonstration. MDEV_02 removes original obstruction t7, while t8 still indirectly references it. Both models recover the correct direct attribution with full history and both use the wrong source with recent-only input. This supports preserving earlier evidence and revisions, not a claim that full history is always optimal. No structured-memory strategy, optimal duration, recursive summary or persistent session was evaluated here. The input's historical speech does not become verified fact merely because the model remembers it.

## Readiness and next step

- API accessibility and bounded research harness: verified,40/40HTTP200, source unchanged throughout.
- Revised-source regression verification:47 existing tests +3 earlier research tests +3 new pilot tests pass. Base, research and pilot strict TypeScript checks pass.
- Product critical recall/false-alert rates: INCONCLUSIVE; no severity policy evaluated.
- Full AI latency: INCONCLUSIVE for this interface; only direct classification response measured.
- Physical critical-warning latency: outside this research test; unvalidated.
- Replacement of production extractor: NOT APPROVED by this experiment.

Next: human review of ambiguous single-governing labels, an isolated candidate asking atomic evidence-bound questions, and repeated paired evaluation including screen-sharing-without-installation, unseen concepts, quotation, correction and missing historical evidence. Keep Flash-Lite as control. Only after grounded quality improves should a candidate be connected to the existing validator/reducer/policy and tested with production deadlines. No additional provider requests were made after this40-attempt batch.

See [README](README.md) for executable commands and [raw run](results/1796025393992/raw.json) / [metrics](results/1796025393992/metrics.json) / [source manifest](results/1796025393992/manifest.json) for evidence.
