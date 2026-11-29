# 00 — Execution Plan & Document Audit (CallShield VN Feasibility)

**Date:** 2026-11-29  
**Status:** Active Execution  
**Authoritative Product Spec:** `docs/docs/02_core_use_cases_v2.1.md` (Product Use Cases v2.1 Point of Truth)  
**Proposed Architecture Under Test:** `docs/docs/05_mvp_technical_architecture_v1.1.md`  
**Inherited Taxonomy & Knowledge Seed:** `docs/docs/03_scam_taxonomy.md` & `docs/docs/04_vietnam_scam_knowledge_base.json`

---

## 1. Repository Audit & Source-of-Truth Inconsistencies

Before creating code, we inspected the workspace (`c:\LEARNING\Momo`) and the four specification files in `docs/docs/`. Source-of-truth files are **not modified directly**; instead, we implement a deterministic compile/migration layer (`benchmarks/common/kb_compiler.ts`) and document required alignment deltas below.

### 1.1 Document Inconsistencies Identified

| Area | `03_scam_taxonomy.md` & `04_vietnam_scam_knowledge_base.json` (v1.0) | `02_core_use_cases_v2.1.md` (Point of Truth) | `05_mvp_technical_architecture_v1.1.md` | Resolution in Feasibility Suite & Proposed Spec Update |
|---|---|---|---|---|
| **Path structure** | Nested under `docs/docs/*` | Referenced as root or `docs/*` | Proposes monorepo `apps/*`, `packages/*` | Keep source docs untouched at `docs/docs/*`; place feasibility docs at `docs/feasibility/*` and isolated benchmarks under `benchmarks/*`, `datasets/*`, `prompts/*`, `tests/*`, `reports/*`. |
| **Use Case vs Scenario IDs** | Maps fraud families to `UC01`–`UC05` (`AUTHORITY`=`UC01`, `EMERGENCY`=`UC02`, `TRUST`=`UC03`, `OPPORTUNITY`=`UC04`, `REWARD`=`UC05`) and `source_spec: "02_core_use_cases.md v1.0"` | Redefines `UC01` (Real-time protection), `UC02` (Cross-call context, P1), `UC03` (Understand warning & respond), `SU01` (Consent control). Fraud families are `SC01`–`SC05`. | Notes migration required in §6 (`AUTHORITY->SC01`, etc.) | **CRITICAL:** Compile-time mapper translates KB `AUTHORITY->SC01`, `EMERGENCY->SC02`, `TRUST->SC03`, `OPPORTUNITY->SC04`, `REWARD->SC05`, preserving `UNKNOWN`. Rejects legacy `UC04`/`UC05` or family-as-UC mappings in CI tests (`tests/feasibility/`). |
| **Baseline Risk Enum** | Uses `NONE \| CAUTION \| WARNING \| CRITICAL` | Uses `INFO \| CAUTION \| WARNING \| CRITICAL` (§3.3, §4) — never "safe" | Maps legacy `NONE` to passive `INFO` (§0, §4.3) | Canonicalize output severity to `INFO \| CAUTION \| WARNING \| CRITICAL`. Keep `analysisStatus` (`OK \| DEGRADED \| UNAVAILABLE`) strictly orthogonal so outage never maps to `INFO`. |
| **Standalone Secret Disclosure Policy** | §8 states explicit direct requests for OTP warrant `CRITICAL` | §4 table gives "Coercion plus imminent transfer/credential/control request" as example for `CRITICAL`; "sensitive request" under `WARNING` | Flags as open policy decision (§0, §7) | Freeze explicit deterministic policy matrix (`benchmarks/common/policy_engine.ts` v1.0-feasibility): standalone direct `DISCLOSE_SECRET` (OTP/password) from `REMOTE_PARTICIPANT` with `DIRECT` assertion + unverified claim triggers `CRITICAL`; standalone `TRANSFER` without coercion/secrecy/impersonation triggers `WARNING` (or `INFO`/`CAUTION` if routine commercial/family context without pressure). Documented for PO sign-off. |
| **Knowledge Base Activation Status** | All 9 `knowledge_facts` have `review_status: "REVIEW_BEFORE_PRODUCTION"` and all 9 `verification_routes` have `review_before_release: true`; several sources (`S01`, `S02`, `S06`, `S08`, `S10`) are `INDEXED_EXCERPT` where direct fetch failed | §6 requires `status: active \| stale \| withdrawn` and prohibits stale/unverified links from appearing as active directions | §6.2 states inherited `REVIEW_BEFORE_PRODUCTION` entries are not automatically active | Compiler supports explicit `--kb-mode feasibility_seed` (for testing contextual guidance matching in Phase 2/4/5) vs `--kb-mode strict_release` (which downgrades unreviewed URLs to generic user-selected official channel instructions until human source audit completes). |
| **Model IDs** | N/A | N/A | Proposes `gemini-3.5-flash-lite`, `gemini-3.1-flash-lite`, `gemini-3.6-flash` (noting `3.8` was replaced) | Live provider research shows `gemini-3.5-flash-lite`, `gemini-3.1-flash-lite`, `gemini-3.6-flash`, and `gemini-3.8-flash` exist in 2026 docs; benchmark runner dynamically queries `models.list` on the configured account before selecting candidates. |

---

## 2. Dependency-Aware Execution Sequence

1. **Phase 0 — Provider Research, Privacy Gate & Credential Audit**
   - Verify current Gemini Developer API, Gemini Live API, Google Cloud Speech-to-Text v2 (`vi-VN` Chirp 2 / Chirp 3), Deepgram Nova-3 (`vi`), and LiveKit Cloud capabilities, quotas, pricing, age limits, and retention terms (`02_provider_review.md`).
   - Non-destructively audit local credentials (`npm run check:creds`) and document exact step-by-step setup (`01_credentials_setup.md`).
2. **Phase 1 — Benchmark Dataset & Vietnamese Audio Asset Construction**
   - Generate schema-validated, leakage-free synthetic datasets (`smoke`: 10 cases, `dev`: 40 cases, `eval`: 60 frozen held-out cases) covering `SC01`–`SC05` + cross-cutting adversarial/linguistic conditions (negation, reported speech, quoted scam warnings, self-corrections, kinship ambiguity, prompt injection).
   - Synthesize 16kHz mono PCM16 WAV Vietnamese audio fixtures (`datasets/audio/`) across Northern (`vi-VN-HoaiMyNeural`) and Southern (`vi-VN-NamMinhNeural` — verified voice inventory) speech, fast/slow tempo, continuous speech, synthetic background noise, overlapping two-speaker tracks, financial terms, code-switching, negation, and mid-sentence correction. Document exact voice/accent limitations honestly.
3. **Phase 2 — LLM Provider, Context Strategy & Thinking Benchmark**
   - Build TypeScript runner (`benchmarks/llm/run_llm_benchmark.ts`) with dynamic model discovery, interleaved execution, cold/warm separation, bounded concurrency, explicit timeout/429 accounting, deterministic quote/span validator, and C01–C05 context strategies.
   - Execute deterministic validator/policy verification immediately; execute live Gemini smoke + full benchmarks as soon as a valid `GEMINI_API_KEY` is present.
4. **Phase 3 — Streaming Vietnamese STT Feasibility**
   - Implement real-time frame-paced (20ms/40ms/100ms PCM16 at 1.0x wall-clock speed) streaming benchmark (`benchmarks/stt/run_stt_benchmark.ts`) with adapters for **STT-A** (Google Cloud STT v2 `StreamingRecognize`), **STT-B** (Gemini Live API `inputAudioTranscription`), and **STT-C** (Deepgram Nova-3 WebSocket fallback), plus local deterministic replay harness tests for endpointing, interim stabilization, WER/CER, and negation preservation.
5. **Phase 4 — AI Workflow & Context Architecture Comparison**
   - Implement Architectures **A** (Deterministic rules only), **B** (Stateless LLM), **C** (Single stateful hybrid agent), and **D** (Parallel Fast + Deep paths with single-writer state reducer, watermarks, consent epochs, correction handling, and duplicate suppression) across Fixed-Interval, Event-Driven, and Hybrid invocation triggers (`benchmarks/architecture/`).
   - Execute full deterministic baseline (Arch A) and state-safety concurrency/race suite immediately; run live LLM architectures (B, C, D) once `GEMINI_API_KEY` is active.
6. **Phase 5 — Minimal End-to-End Pipeline & Robustness Spike**
   - Implement monotonic `T0 → T1 → T2 → T3` pipeline (`benchmarks/e2e/run_e2e_spike.ts`) and run all 11 mandatory failure/robustness tests (STT failure, LLM timeout, HTTP 429, invalid JSON, duplicate segments, out-of-order spans, transcript retraction/correction, continuous speech, queue backpressure, prompt injection, mid-inference consent revocation).
7. **Phase 6 — WebRTC & Eyes-Free Intervention Spike**
   - Implement minimal LiveKit + consent control plane + local WebAudio warning page (`benchmarks/webrtc/`) to verify two-participant independent calling, consent-gated per-track subscription, revocation purge, local non-leaking audio cues, and call termination.
8. **Cost Analysis & Consolidated Final Report**
   - Compute per-minute, 5-min, 10-min, and concurrent-call unit economics (`09_cost_analysis.md`) and produce honest, evidence-backed Go/No-Go decisions (`10_final_architecture_decision.md`) distinguishing measured results from credential-blocked live runs.
