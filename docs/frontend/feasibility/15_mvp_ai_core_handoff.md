# MVP AI Core implementation handoff

2026-11-29. Architecture C retained. **Ready for controlled server integration, not acceptance-approved live protection.** Work remains uncommitted on `feat/feasibility-benchmarks`; inherited work and historical measurements are preserved.

## Implementation

Reusable runtime: `feasibility-tests/src/ai-core/index.ts`. Existing provider, prompt, contract, normalization, validator, reducer, policy, fallback, knowledge and scheduler code moved under this directory. Benchmark paths are compatibility re-exports, not duplicate implementations. Gold/evaluation contracts are in `benchmarks/common/evaluation_contracts.ts`; no benchmark or fixture imports remain in the runtime.

`createAiSession` returns a trusted server control capability and a private protected-user capability. It supports consent grant/withdrawal, transcript/revision ingestion, private risk/status subscriptions, copied evidence retrieval, explicit service unavailability, termination and deletion. It owns temporary analysis state, never call transport. Diagnostics are forcibly disabled at this facade. The application must authenticate capability access and gate audio/STT before transmission.

Progressive assessment uses prior validated evidence immediately, then Gemini semantic results, through the same policy. No new lexical rule was promoted to trusted immediate warning logic. Existing degraded fallback remains labeled separately. Refusal is not a risk signal. Revision barriers protect private delivery, including callback reentrancy. Queue rejection allows retry without weakening revision barriers.

Experimental whole-span evidence IDs preserve full governing context and revision/role identity. The resolver rejects unknown IDs and caller-supplied quotes. This module is not used by the baseline provider/public facade. No token or latency advantage is claimed; live A/B remains deferred.

## Verification

- Baseline: 31 tests and strict TypeScript passed.
- Final: **40/40 tests in nine suites pass**, strict TypeScript and `git diff --check` pass. No lint tool is configured.
- New lifecycle tests exercise two-party consent, private copies, revoke during delivery, termination, service unavailable, revised-evidence races, reentrant status changes and retry after overload.
- Independent code review found three lifecycle/admission issues; all were reproduced and fixed with regression tests.
- Final runtime source hashes: `feasibility-tests/reports/feasibility/raw/mvp_ai_core_source_manifest_20261129.json`.

Run from `feasibility-tests`: `npm test` and `npm run typecheck`. Complete lifecycle test harness: `tests/feasibility/session_integration.test.ts`. Integration wiring example: `examples/ai_core_lifecycle.ts`. See [ownership and lifecycle documentation](../AI_CORE_INTEGRATION.md).

## Targeted live results

All experiments used synthetic content, separate artifacts and pre-run source hashes. Their source-unchanged flags are true. Subsequent local lifecycle fixes and evaluator-contract separation postdate the experiments.

| Experiment | Actual result | Interpretation |
|---|---|---|
| Targeted temporal replay `mvp_targeted_1795946792845.json` | 14 attempts across TEVAL_01 and TEVAL_16, six valid outputs, eight timeouts; both final CRITICAL checkpoints missing | Current 1536 allowance did not produce observed truncation here; provider deadlines still prevent decisions |
| First attempted temporal replay `mvp_targeted_1795946710099.json` | Five INVALID_ARGUMENT attempts; interrupted | Stale inherited environment key differed from valid local .env key. Read-only model checks established precedence issue; runner corrected. These attempts remain preserved, not semantic misses |
| Audio `e2e_spike_v21_1795946758068.json` | Six critical synthetic clips, two CRITICAL outputs; among original four misses: authority CRITICAL, emergency/OTP/continuous timeout fallback | Full new synthetic STT/model/validation/state/fallback traces now exist. Timeout is observable for this new run, not retroactively proven for old runs |
| Audio robustness harness | 11/11 checks pass | Harness behavior only, not physical or statistical acceptance |

The audio replay includes two additional critical controls alongside the original four. Actual STT, payload, raw successful responses, finish reason, findings, rejection reasons, state and fallback origin are captured. Timed-out requests have no recovered raw response. Audio T0 remains full-utterance proxy and T3 is a local client event; physical onset is unmeasured. No full 111-request rerun was performed.

The temporal diagnostic replays event order, revisions, last-two-span context and validated prior state; it does not use gold labels in inference. Failed semantic attempts remain missing decisions. Unlike the application facade it is a diagnostic runner, not a call transport or fallback delivery test.

## Acceptance and blockers

Product targets remain unchanged. AI p50 <1s and p95 <2s are not accepted; provider timeouts persist. Targeted critical detection fails the >=95% target. False-positive population gates, physical critical warning p95 <3s, representative independent accuracy and full product consent boundary remain unvalidated. Local safety/evidence tests are not population guarantees.

LiveKit/physical routes require human configuration and testing. Private-call use requires reviewed provider privacy/billing eligibility. No new API key was needed, quota bypass performed or billing enabled. No external infrastructure was added. A reviewed production KB release and consent audit are host integration responsibilities.

## Exact next integration steps

1. In the Node call service, load the reviewed KB and construct one session per authenticated call.
2. Audit each participant grant; gate each participant's STT stream before buffering/transmission. Supply stable span IDs and increasing revisions to `control.ingestTranscript`.
3. Route only `protectedUser.subscribeRisk` to the owner's authenticated private connection. Connect status and local warning cues; deduplicate repeated decision IDs.
4. On withdrawal/service loss/end, invalidate core state and cancel STT. Keep ordinary transport running. Remove session registry references after termination.
5. Test physical audio routes and provider failure on the real product. Investigate deadline tail latency before broader accuracy evaluation or adding any immediate lexical rule.

Deferred: production UI, LiveKit capture adapter wiring, durable consent metadata, physical cue proof, independent final annotations, evidence-ID live comparison, UC02 and cross-call persistence. None is silently treated as implemented or acceptance-passing by this core handoff.
