# Recovery and handoff ? 2026-11-29

Actual branch feat/feasibility-benchmarks; HEAD 342c4aa, preceding a96a537 and e27b6ff. No staged changes. Four tracked modifications plus untracked AI core, datasets, prompt, runners, tests and reports inherited. All retained. Repository search found no AGENTS.md. Package and lockfile are under feasibility-tests; scripts include test, typecheck, provider/STT/architecture/E2E/WebRTC benchmarks. No lint script exists.

Baseline: 17/17 tests, typecheck exit 0. Resume regressions first failed (kind mismatch accepted; revoked ingestion transmitted), then passed after fixes: 19/19, typecheck exit 0.

| Work | State | Evidence and remaining actions |
|---|---|---|
| Legacy STT | COMPLETE_BUT_UNVERIFIED | Existing raw STT artifacts; regional audio and PhraseSet validation remain. Reuse selected global/long. |
| Compact v2.1 | IN_PROGRESS | extractor_v2_1_compact.ts, hardening_v2_1.test.ts; strict actor/support implemented. Kind-taxonomy mismatch corrected. Lexical polarity guards are not semantic entailment. |
| Temporal fixtures | IN_PROGRESS | 12 dev, 20 eval, manifest; exact dedup is insufficient for independence. Review near duplicates and annotations before freezing. |
| Live comparison | IN_PROGRESS | inherited live_temporal_temporal_dev.json: 32 requests, four configurations, unpaid synthetic account. Not held-out acceptance. |
| Reducer | IN_PROGRESS | run_architecture_comparison.ts; corrected generic negation clearing and unrestricted retraction targets. Broader adversarial coverage required. |
| Scheduler | IN_PROGRESS | deadline_scheduler.ts; synthetic timing report. Revoked ingestion corrected; cancellation, overload, stale revision and pending settlement gaps remain. |
| E2E | COMPLETE_BUT_UNVERIFIED | e2e_spike.json six live traces reach local WS only. Revised coordinator not integrated. |
| Physical routes | BLOCKED | LiveKit absent; human device testing required. |
| MVP integration | NOT_STARTED | Feasibility coordinator starts active; production two-party consent service still required. |

Credential audit: Gemini model listing HTTP 200; gemini-3.1-flash-lite listed. STT project/ADC present. Audit location default asia-southeast1 differs from selected global; override explicitly. Billing, current quotas and privacy eligibility not verified by model discovery. No secrets printed.

Historical corrections: smoke prompt v1.0 contains 55 raw requests versus 50 grouped attempts plus five initial cold starts. Architecture A is deterministic; D is concurrency invariants; scheduler comparison simulated; B/C/D live comparison was blocked when recorded. Credentials working now do not change historical execution provenance. E2E: six labels matched, timely critical 3/4, AI p95 approximately 4.663s and local-client E2E p95 approximately 4.747s fail targets. Physical onset unknown.

Reuse inherited work with corrections. Current changes mean historical live results do not validate the exact revised source. Phase remains incomplete.


## Continuation status

Local consent/deadline/revision/dedup fixes: COMPLETE_AND_VERIFIED for covered regressions (28 passing tests and strict typecheck). Live revised-core audio experiment: COMPLETE_AND_VERIFIED as an executed experiment, with failed critical detection 0/4. Full temporal experiment: COMPLETE_AND_VERIFIED as execution, 111/111 requests, 55 valid, critical 5/10; earlier source and synthetic data do not validate final acceptance. Final-source live evaluation: BLOCKED by repeated HTTP429 stop condition. Physical cue validation: BLOCKED by missing LiveKit and human device access. Population acceptance and external annotation independence: INCONCLUSIVE, remaining requirement rather than completed work. Current source and exact next steps in PROGRESS.md supersede original recovery table.
