# CallShield VN — reviewer handoff

**Date:** 2026-11-29
**Branch:** `feat/feasibility-benchmarks`
**Base commit:** `342c4aa`
**Working tree:** uncommitted, including inherited Antigravity changes and subsequent Codex changes. Review the working tree and untracked files, not only committed diffs.

## Executive assessment

The repository has a hardened feasibility implementation of provisional **Architecture C — Single Stateful Hybrid**, with new regression tests and additional live experiments. **Feasibility hardening is not fully complete, and product acceptance has not passed.** Local tests passing must not be interpreted as semantic accuracy, complete consent/privacy compliance, physical warning validation, or production readiness.

The most concerning evidence is detection reliability: the 20-case temporal experiment detected 5/10 required critical checkpoints; the revised six-audio E2E spike emitted CRITICAL on 0/4 critical examples. Both experiments precede some final review fixes. No full final-source held-out evaluation has passed.

Product source of truth remains `docs/02_core_use_cases_v2.1.md`. UC01, UC03 and SU01 are P0; cross-call memory remains deferred. No mandatory Fast + Deep architecture, vector database, Redis, fine-tuning or real MoMo integration was introduced.

## Recovery and preservation

- Recovered the actual feasibility branch and uncommitted prompt, temporal datasets, AI core, runners and tests left by Antigravity.
- Baseline verification: 17 tests passed and TypeScript passed.
- Preserved historical raw measurements. New experiments use separate artifacts; the inherited development report was restored after the first resumed runner wrote its original filename.
- Corrected historical interpretation: the original smoke report used verbose v1.0 and contains 55 raw records, versus 50 grouped attempts plus five initial records. It does not validate Compact v2.
- Architecture A results are deterministic; D concurrency invariants are not live semantic superiority evidence. Scheduler simulations are not provider latency benchmarks.

## Implemented changes to review

| Area | Current implementation |
|---|---|
| Compact v2.1 | Strict required actor/support fields and taxonomy-kind validation before canonical conversion; explicit uncertainty/truncation and correction targets; prior finding IDs, evidence references, support and timing. Prior payload bounded to 64 active findings with an omitted-state flag. |
| Provider adapter | Abort propagation; timeout remains active through response-body processing; provider `MAX_TOKENS` rejection; output allowance raised to 1536 tokens. Model output does not choose final policy severity or authorize actions. |
| Consent coordinator | Starts inactive; requires explicit protected-user and remote-participant consent. Revocation aborts the adapter signal, rejects queued/active callers, clears local session data and prevents late commit/delivery through the coordinator. |
| Scheduling | One in-flight request plus one pending batch; coordinator-enforced remaining-budget deadline even if an adapter never settles; stale snapshot suppression. |
| Bounds | 32 pending unique spans, 128 pending callers, 256 retained transcript spans, 256 metrics, 8192 retired span IDs, 2048 findings. Capacity exhaustion rejects new work; it does not certify safety. |
| Reducer | Persistent revision tracking; stale evidence rejection; cumulative revision invalidation; deduplication considers complete evidence subsets, revision, support and source. Explicit corrections require newer, same-actor, same-kind/taxonomy grounded findings. |
| Evidence guards | Mechanical quote/reference validation plus heuristic polarity/attribution checks. Sentence-scoped polarity handles normalized punctuation to avoid suppressing current requests because of unrelated earlier refusals or anecdotes. **These checks do not prove semantic entailment.** |
| Evaluation | Timestamped new outputs; source/dataset provenance fields; conditional false-alarm denominators distinguish missing decisions; planned critical checkpoint denominator includes unattempted checkpoints after abort. |
| Dataset audit | Structural, timing, severity-range and checkpoint evidence checks; word-Jaccard near-duplicate screening. Removed unsupported independence claims from the manifest. |
| E2E | Live STT path now invokes the v2.1 adapter through the consent/deadline coordinator, rather than silently substituting the original deterministic extractor on provider failure. |

Key code is under `feasibility-tests/`:

- `prompts/feasibility/extractor_v2_1_compact.ts`
- `benchmarks/ai_core/{deadline_scheduler,gemini_adapter,interfaces,safe_fallback}.ts`
- `benchmarks/common/{contracts,validator,policy_engine}.ts`
- `benchmarks/architecture/{run_architecture_comparison,run_scheduler_and_fallback_eval,audit_temporal}.ts`
- `benchmarks/llm/run_temporal_live_benchmark.ts`
- `benchmarks/e2e/run_e2e_spike.ts`

## Executed verification and experiments

### Local verification

Latest recorded verification: **28/28 tests pass**, `tsc --noEmit` passes, and `git diff --check` reports only line-ending warnings. No lint script/tool is configured; lint was not run.

Tests include initial consent, revoked ingestion, queued promise settlement, active-request abort, non-settling adapter deadlines, overload, session isolation, taxonomy-kind mismatch, stale revision resurrection, evidence deduplication and cross-sentence polarity. Some tests use deterministic/mocked adapters and cannot establish live semantic behavior.

Temporal audit: **32 fixtures** (12 development, 20 evaluation), no detected structural/checkpoint errors and no cross-temporal-partition pairs above the audit's 0.55 word-Jaccard threshold. This does not establish independent authorship, semantic uniqueness, complete annotation correctness or population representativeness. Existing inspected evaluation assets should be treated conservatively as regression/evaluation assets rather than a defensible independent final partition.

### Live temporal evaluation

Model `gemini-3.1-flash-lite`, thinking `minimal`; 20 synthetic temporal cases, stateful v2.1, short context, 4200ms pacing, 1940ms provider timeout.

| Metric | Observed |
|---|---:|
| Attempted requests | 111/111 |
| Successful API responses | 58 |
| Valid structured outputs | 55 |
| Timeouts | 43 |
| HTTP 429 responses | 6 |
| Other unsuccessful attempts | 4 |
| Required critical checkpoint recall | 5/10 |
| Timely critical checkpoint recall | 5/10 |
| False-critical checkpoints | 1/18 decided; 36 eligible, 18 missing |
| False WARNING+ checkpoints | 1/11 decided; 25 eligible, 14 missing |

Checkpoint rates are not independent-call false-alarm estimates. Missing decisions are not correct benign classifications. See the corrected-denominator sidecar rather than relying on the original raw report's conditional-rate summaries.

**Provenance caveat:** this run loaded source before subsequent review fixes. Its embedded end-of-run source hashes reflect later disk edits. Use `temporal_eval_source_freeze_20261129.json` for loaded-source hashes. This run is exploratory and does not validate the final working tree.

The later revised-source development check stopped after five consecutive HTTP 429 responses: **12/15 attempted, two API/structured successes, five timeouts, five rate limits**. No quota workaround, account rotation or billing activation was performed.

### Revised audio E2E experiment

Six synthetic audio clips used live Google STT v2 global/long, live Gemini and local WebSocket delivery. Harness robustness checks: **11/11 passed**. Critical decisions: **0/4**. Emitted levels for critical examples were WARNING, WARNING, CAUTION and WARNING.

T0 uses full-utterance replay completion as a proxy, not annotated earliest sufficient actionable speech. T3 is local client event receipt, not physical audio/haptic onset. These traces cannot establish the product's physical end-to-end latency gate. Some final fixes were made after this run.

## Evidence index

Paths below are relative to `feasibility-tests/reports/feasibility/raw/`:

| Artifact | Purpose |
|---|---|
| `live_temporal_temporal_eval_1795944258955.json` | Full 111-request earlier-source temporal run |
| `temporal_eval_resume_corrected_denominators.json` | Corrected decided/missing/eligible counts |
| `temporal_eval_source_freeze_20261129.json` | Earlier loaded-source hashes and caveat |
| `live_temporal_temporal_dev_1795944151044.json` | Later source check aborted on repeated 429 |
| `live_temporal_temporal_dev_resume_20261129.json` | First resumed 32-request development comparison; limited provenance |
| `e2e_spike_v21_1795943923029.json` | Six live audio traces and harness robustness results |
| `scheduler_and_fallback_v2_1_1795943825321.json` | Simulated scheduler/deadline evaluation; not live semantic evaluation |
| `temporal_audit_1795944130160.json` | Temporal fixture audit and dataset hashes |
| `resume_final_source_snapshot.zip` / `resume_final_source_manifest.json` | Source snapshot and SHA256 manifest; verify against the working tree before use |

Historical `llm_benchmark_smoke.json`, `architecture_comparison.json` and `e2e_spike.json` remain separate.

## Acceptance and unresolved work

| Gate | Assessment |
|---|---|
| AI p50 <1s / p95 <2s | Not established for final source; historical results failed and provider failures remain substantial |
| Critical E2E p95 <3s | Physical gate BLOCKED; proxy backend/client timing cannot prove it |
| Critical recall >=95% | FAIL on observed temporal and audio regression samples |
| False-critical <=2%, false WARNING+ <=5% | Observed conditional checkpoint rates exceed targets; population acceptance INCONCLUSIVE |
| Mechanical validity 100%, fabricated mandatory evidence zero | Covered local regressions pass; complete final-source live gate INCONCLUSIVE |
| Unauthorized processing zero | Covered coordinator regressions pass; complete capture/STT/client integration INCONCLUSIVE |
| Unsupported identity/fraud certification zero | Policy restriction retained; complete adversarial/integration gate INCONCLUSIVE |
| Physical cue and supported routes | BLOCKED: LiveKit configuration and human device observation required |

Remaining work includes final-source live evaluation after quota recovery, semantic failure analysis, reviewed independent annotations, physical device tests and production capture/transport consent integration. Additional semantic guards must be checked for false-positive suppression that hides real manipulation. Provider cancellation is a local/network request mechanism, not a provider-side deletion guarantee.

Gemini credentials and model discovery worked. Account-specific billing/privacy eligibility and precise quotas were not established. Only fictional text and synthetic audio were used. Provider setup and physical-test instructions are in `docs/feasibility/13_provider_and_device_requirements.md` at repository root.

## Reviewer priorities

1. Reproduce the security and state tests, then inspect revocation across capture, buffering, provider transmission, reduction and output—not just the coordinator.
2. Challenge correction semantics, evidence deduplication, revision invalidation and lexical suppression with novel Vietnamese mixed-clause examples.
3. Inspect capacity exhaustion, retired span handling and omitted prior state for missed detections or misleading status.
4. Verify benchmark denominators and source provenance; do not credit missing outputs as benign or use earlier-source results to certify current code.
5. Diagnose failed critical detections before selecting prompt/context settings or changing architecture. Paid access alone is not a tail-latency solution.

Reproduce local checks from `feasibility-tests`:

```powershell
npm test
npm run typecheck
npm run data:audit:temporal
git diff --check
```

Live commands consume provider quota; do not rerun until quota is available. Detailed chronological progress is in repository-root `docs/feasibility/PROGRESS.md`; this summary supersedes its older intermediate status paragraphs.


## Targeted diagnosis update

See [14_detection_root_cause_analysis.md](14_detection_root_cause_analysis.md): 31 tests pass; historical temporal misses were timeout/rate-limit/truncation outcomes. Six reference-text requests separate semantic success from deadline loss. Four historical E2E causes remain unobservable. No claim of improved general accuracy or passed latency gates.
