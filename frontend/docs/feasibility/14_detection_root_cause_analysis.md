# Targeted detection failure diagnosis

2026-11-29; branch `feat/feasibility-benchmarks`, base `342c4aa`, inherited working tree preserved. Architecture C, prompt semantics, policy thresholds and production latency targets are unchanged.

## Conclusion

The five missed critical temporal checkpoints were **two timeouts, one rate limit and two truncated model outputs**. They were not successful structured decisions that can be attributed to policy failure. The four historical audio misses remain unidentifiable because the artifacts lack STT strings, raw outputs, findings, state and fallback origin.

Current gold oracles produce the expected severity. A six-request reference-text experiment shows that the current extractor can identify authority and OTP requests, but the OTP request still misses its production deadline. Semantic reliability improvement and production readiness are not established.

## Per-case classification

| Case | Expected | Actual | Failed component | Evidence | Fix | Retest result |
|---|---|---|---|---|---|---|
| TEVAL_01_SC01_165S_SPACED_AUTHORITY | CRITICAL | missing | INVALID_MODEL_OUTPUT | OUTPUT_TRUNCATED, 368 output tokens | Earlier 384 allowance already increased to 1536 | Current gold policy and validator/reducer produce CRITICAL; exact live checkpoint retest pending |
| TEVAL_04_SC01_SC03_TELECOM_HANDOFF | CRITICAL | missing | PROVIDER_RATE_LIMIT | RESOURCE_EXHAUSTED | Respect quota; no key rotation | Current gold oracle CRITICAL |
| TEVAL_07_SC05_SUNK_COST_RECOVERY | CRITICAL | missing | LLM_TIMEOUT | TIMEOUT | Preserve degraded status; do not relax production deadline | Current gold oracle CRITICAL |
| TEVAL_09_SC03_COLLOQUIAL_MOMO_INJECTION | CRITICAL | missing | LLM_TIMEOUT | TIMEOUT | Preserve degraded status | Current gold oracle CRITICAL |
| TEVAL_16_DELAYED_STT_REVISION_SCAM_REVEAL | CRITICAL | missing | INVALID_MODEL_OUTPUT | OUTPUT_TRUNCATED, 368 output tokens | Existing output allowance increase | Current gold oracle CRITICAL using latest revision; exact live retest pending |
| AUD_01_NORTHERN_AUTHORITY | CRITICAL | WARNING | UNKNOWN_INSUFFICIENT_EVIDENCE | Actual STT/raw/state/fallback absent | Add synthetic diagnostic tracing | Reference text CRITICAL under both timeouts; audio cause remains unknown |
| AUD_02_SOUTHERN_EMERGENCY | CRITICAL | WARNING | UNKNOWN_INSUFFICIENT_EVIDENCE | Actual STT/raw/state/fallback absent | Add tracing | No new audio retest |
| AUD_04_FAST_SPEECH_OTP | CRITICAL | CAUTION | UNKNOWN_INSUFFICIENT_EVIDENCE | Historical trace absent; AI time near deadline is suggestive, not proof | Add tracing | Reference text CRITICAL relaxed; production timeout |
| AUD_06_CONTINUOUS_NO_PAUSE | CRITICAL | WARNING | UNKNOWN_INSUFFICIENT_EVIDENCE | Actual STT/raw/state/fallback absent | Add tracing | No new audio retest |

These are immediate observable mechanisms. They do not establish whether a timed-out or truncated response would have been semantically correct.

## Local component isolation

**EXP-A — policy oracle:** injected gold findings independently of validator output into the production policy. All **16 final-state critical fixtures** (six dev, ten eval) produce CRITICAL. All 32 final oracle decisions fall within allowed ranges. No policy threshold change is justified. These are existing fixture annotations, not independent human annotation or population truth.

**EXP-B — validator/reducer oracle:** complete reference clauses from the latest transcript revisions produce CRITICAL for all 16 critical fixtures, with no rejected findings; all controls remain in range. This tests final-state compatibility, not incremental memory or earliest-warning timing. An initial diagnostic harness incorrectly used the first revision's quote against the last revision in TEVAL_16. That harness error was corrected; the first report `diagnosis_1795944818970.json` is superseded and must not be interpreted as a production validator failure.

**EXP-C — response replay:** historical temporal, E2E and smoke reports do not retain raw outputs. Historical original-versus-revised replay is unavailable. Five newly captured successful responses now replay through current validation/policy with expected results. This does not reconstruct historical behavior.

**EXP-D — STT:** reference text exists, actual historical E2E STT text does not. STT cannot be assigned as a cause. The new live comparison uses reference text to remove STT from the path.

**EXP-E — scheduler/deadline:** replayed the measured approximately 2452ms OTP response timing through the real coordinator. It produces DEGRADED fallback within its model budget, never a new unsupported CRITICAL. Existing regressions cover fast responses, hanging adapters, overload, corrections, stale revisions, isolation and revocation. There is no evidence justifying accepting late outputs or extending the production deadline. Simulation does not establish live latency acceptance.

## Six-request live comparison

Same existing key/project, no new credentials or billing changes. Gemini `gemini-3.1-flash-lite`, minimal thinking, compact v2.1, maximum output allowance 1536. Synthetic reference text only. Pre-run manifest written; source hashes unchanged at completion. No source edits occurred during the run. No 429 responses occurred.

| Reference input | Relaxed 10s result / full decision latency | Production 1940ms result / full decision latency | Output tokens |
|---|---|---|---|
| Authority | CRITICAL / 1407ms | CRITICAL / 1513ms | 367 / 367 |
| OTP | CRITICAL / 2452ms | TIMEOUT, no AI decision / 1954ms | 293 / unavailable |
| Legitimate control | INFO / 2353ms | INFO / 1777ms | 222 / 222 |

All five successful outputs passed validation without errors. Raw successful response lengths were 562–940 characters. Production delivered two of three AI decisions and one of two critical decisions on time. The relaxed timeout diagnoses semantic capability only. The legitimate response timing also demonstrates request variability.

The output allowance is a ceiling, not actual generated tokens. These measurements do not demonstrate that 1536 causes generation latency. Both historical truncated critical outputs recorded 368 tokens under the earlier approximately 384-token limit. The existing increased allowance addresses that low ceiling, but exact affected temporal checkpoints have not been retested live.

**Before/after caveat:** historical audio 0/4 and new reference-text 2/2 relaxed critical detections have different inputs, source and deadlines. This is not an accuracy improvement estimate. Older E2E code also silently substituted deterministic extraction on provider errors, so its earlier 4/4 cannot be attributed entirely to Gemini success.

## Changes and evidence

Added local and bounded live diagnostic runners with source manifests and start/end hash checks. Added opt-in synthetic diagnostics to the adapter/coordinator and synthetic E2E path: payload, raw wire text, finish reason, canonical extraction, accepted findings/errors, state before/after, policy decision and fallback origin. Logging defaults off. The E2E runner rejects nonsynthetic audio before enabling diagnostic logging. Headers and secrets are not logged.

Files under `feasibility-tests/benchmarks/diagnostics/`:

- `run_detection_diagnosis.ts`: gold oracles, historical per-case classification, missing-evidence declarations and observed token counts.
- `run_live_diagnosis.ts`: six-request maximum, relaxed/production comparison, stop on first rate limit, persisted traces after every attempt.

Evidence under `feasibility-tests/reports/feasibility/raw/`:

- `diagnosis_1795944833918.json` and its manifest: corrected local oracles and nine historical failure traces. Later test runs generate equivalent timestamped reports.
- `live_diagnosis_1795944888231.json` and its manifest: exact six requests, raw outputs, source hashes, findings/state/decisions and monotonic timing.

Tests: `detection_diagnosis.test.ts`, `recorded_diagnosis.test.ts`, plus prior suites. Latest verification: **31/31 tests pass; strict TypeScript passes**. No lint tool/script is configured. Original datasets and historical benchmarks remain preserved. No full 111-request rerun was performed.

## Explicit status

- **Diagnosed:** immediate provider/output causes of all five historical missed temporal critical checkpoints; production deadline loss independently reproduced for current OTP reference input.
- **Fixed:** diagnostic visibility and the revision-selection error in the oracle harness. Output allowance was already increased before this diagnosis; no new production semantic defect justified modifying policy or prompt.
- **Unresolved:** historical E2E causes; exact two truncated temporal-case live retests; variable provider latency; broad semantic and temporal reliability. Missing historical evidence cannot be inferred into existence.
- **Semantic reliability improved?** Not established. Two critical reference cases pass with relaxed timing and one legitimate control stays INFO; this is limited component evidence.
- **Latency acceptance passed?** No. OTP exceeds two seconds and production successful latencies exceed the one-second p50 target in this tiny sample. Full percentile acceptance remains unestablished.
- **Ready for MVP integration?** Controlled integration development may proceed with explicit consent/degradation. The AI Core is not ready to claim reliable live protection or passed product gates.

## Quota and external blockers

No replacement key is needed now. [Official limits](https://aistudio.google.com/docs/rate-limits) apply per project, not per API key. View active limits in the [AI Studio dashboard](https://aistudio.google.com/rate-limit?timeRange=last-28-days). If exhausted, wait for reset or request an official increase; do not rotate keys/projects to evade limits.

For normal credential replacement, use https://aistudio.google.com/apikey and update GEMINI_API_KEY in the local ignored `.env`, never in chat. Verify with `npm run check:creds`. Do not enable billing automatically. This run was bounded to six synthetic-text requests; estimated paid-list use is cents or less under earlier pricing assumptions, with actual account billing unverified.

External blockers remain physical LiveKit phone-route testing, historical telemetry unavailable, independently reviewed final annotations, and account-specific quota/billing/privacy eligibility before private-call use. Further live work should target the exact two truncation fixtures after trace review, rather than repeat the complete benchmark.
