> Resume review: see [acceptance and remaining gaps](../docs/feasibility/11_resume_readiness.md). Historical measurements below do not validate the revised v2.1 core. P0 hardening remains incomplete.

# CallShield VN — Technical Feasibility & Benchmark Test Summary

**Branch:** `feat/feasibility-benchmarks`  
**Date:** 2026-11-29  
**Purpose:** Pre-MVP empirical validation of LLM latency, streaming Vietnamese speech recognition, context/workflow architecture, consent isolation, failure robustness, and unit economics for **CallShield VN** (MoMo Tech Contest 2026).

---

## 1. What We Built & Tested

| Phase | Scope Tested | Artifacts & Runners | Execution Mode |
|---|---|---|---|
| **Phase 0** | Provider capabilities, 2026 model discovery (`24` Flash/Transcribe models), AI Studio `18+` & Free/Paid privacy terms, credential & ADC verification | `benchmarks/common/check_credentials.ts`<br>`docs/feasibility/01_credentials_setup.md`<br>`docs/feasibility/02_provider_review.md` | **Live API Verified** (`HTTP 200` on Gemini API + GCP ADC on `callshield-vn`) |
| **Phase 1** | Zero-leakage synthetic Vietnamese datasets across `SC01`–`SC05`: `10` smoke + `40` dev + `60` frozen held-out text dialogues + `12` real 16kHz PCM16 WAV clips (`156.3s` total) + `3` local alert audio cues | `datasets/feasibility/smoke_cases.jsonl`<br>`datasets/dev/dev_cases.jsonl`<br>`datasets/eval/eval_cases.jsonl`<br>`datasets/audio/*.wav` | **Generated & Schema-Validated** (`0` cross-partition shared utterances) |
| **Phase 2** | Gemini model latency & structured extraction (`gemini-3.1-flash-lite`, `gemini-3.5-flash-lite`, `gemini-3.6-flash`, `gemini-3.8-flash`, `gemini-2.5-*`), `minimal` vs `default` thinking, Verbose Schema v1 vs Compact Wire Schema v2, and `C01`–`C05` context sizing | `benchmarks/llm/run_llm_benchmark.ts`<br>`prompts/feasibility/extractor_v1.ts`<br>`prompts/feasibility/extractor_v2_compact.ts`<br>`reports/feasibility/raw/llm_benchmark_smoke.json` | **Live Gemini API (`55` smoke + `6` E2E calls)** + `60`-case token/validator measurement |
| **Phase 3** | Real-time `1.0x` wall-clock frame-paced (`20ms` / `40ms` / `100ms`) Vietnamese streaming STT comparing **GCP STT v2 (`global/long`)**, **GCP STT v2 (`asia-southeast1/chirp_2`)**, **GCP `chirp_3`**, and **Gemini Live (`gemini-3.5-transcribe-live`)** | `benchmarks/stt/run_stt_benchmark.ts`<br>`reports/feasibility/raw/stt_benchmark.json`<br>`docs/feasibility/05_stt_benchmark.md` | **Live Cloud Streaming (`30` total real-time audio streams = ~6.5 min live audio)** |
| **Phase 4** | Workflow comparison: **Arch A** (Rules-Only) vs **Arch B** (Stateless LLM) vs **Arch C** (Single Stateful Hybrid) vs **Arch D** (Parallel Fast+Deep reducer invariants), plus **Fixed 4s** vs **Event** vs **Hybrid Coalesced** schedulers | `benchmarks/architecture/run_architecture_comparison.ts`<br>`reports/feasibility/raw/architecture_comparison.json`<br>`docs/feasibility/06_architecture_comparison.md` | **Executed on `40` Dev + `60` Frozen Eval cases** |
| **Phase 5** | Full monotonic `T0 → T1 → T2 → T3` live audio-to-warning pipeline + **11 mandatory failure, adversarial injection & mid-inference consent-revocation tests** | `benchmarks/e2e/run_e2e_spike.ts`<br>`reports/feasibility/raw/e2e_spike.json`<br>`docs/feasibility/07_e2e_benchmark.md` | **Live Cloud STT + Live Gemini (`6` clips)** + **`11/11` Robustness Suite** |
| **Phase 6** | `SU01` two-party consent control plane, subscribe-only LiveKit worker JWTs (`canPublish: false`), and local WebAudio non-leaking warning test server | `benchmarks/webrtc/server.ts`<br>`reports/feasibility/raw/webrtc_spike.json`<br>`docs/feasibility/08_webrtc_feasibility.md` | **`6/6` Automated Control-Plane & JWT Tests** (Physical phone routes ready for manual check) |

---

## 2. Key Empirical Results & Discoveries

### A. Streaming Vietnamese STT (`Phase 3` — Live Measured)
- **Major Architecture Revision:** `05_mvp_technical_architecture_v1.1.md` originally proposed `asia-southeast1 / chirp_2` first. Live streaming proved `chirp_2` buffers ~`5.8s` windows (`0–3` interims per clip, `922 ms` p50 finalization) and **truncated `+30%` fast speech (`55.3%` WER, dropping the OTP demand!)**, while `chirp_3` returned `PERMISSION_DENIED` (no longer GA in `asia-southeast1`).
- **Winning Configuration — GCP STT v2 (`location=global`, `model=long`, `vi-VN`, `40ms` frames):**
  - **Finalization Delay:** **`p50 = 143.7 ms`, `p95 = 423.0 ms`** (beats the `650 ms` budget by >220 ms!).
  - **Incremental Streaming:** **`93 – 225` interim updates per clip** (`firstInterim p50 = 854 ms`).
  - **Accuracy:** **`6.22%` mean WER** across 11 single-speaker clips (`0.0%` WER on negation safety warnings, slow speech, and spoken prompt injection; `7.89%` WER on `+30%` fast OTP speech; `7.69%` WER under `10 dB` street noise).
  - **Two Production Mandates Proven:** (1) Mixing overlapping speakers into mono (`AUD_11`) degraded WER to **`41.03%`**, proving **separate per-participant LiveKit tracks** are mandatory; (2) `"VNeID"` / `"eTax Mobile"` split phonetically without hints (`AUD_10`), requiring a **`PhraseSet`** boost list.
  - **Gemini Live (`STT-B`):** Strong `2.97%` WER on 6 clips, **rejected as primary STT** because it emits turn-end chunks with **zero word-level timestamps** (`GAC04`).

### B. LLM Model, Thinking & Wire Schema (`Phase 2` — Live Measured)
- **Retired Legacy Models:** `gemini-2.5-flash` and `gemini-2.5-flash-lite` returned **`HTTP 404`** (*"no longer available to new users"*).
- **Default Thinking Breaks Real-Time Deadlines:** `gemini-3.6-flash` (`default` thinking) timed out **`90%`** of the time (`>4,000 ms`), vs `10%` with `minimal` thinking (`p50 = 3,221 ms`). `gemini-3.8-flash` rejected `minimal` (`HTTP 400`, requires `low`).
- **Winning Fast Model + Compact Wire Schema v2.0:** **`gemini-3.1-flash-lite` (`thinkingLevel: "minimal"`)** outperformed `gemini-3.5-flash-lite` (`1,816 ms` vs `2,097 ms` on verbose v1), and pairing it with **Compact Wire Schema v2.0** (`prompts/feasibility/extractor_v2_compact.ts`, cutting prompt tokens `1,760 → 305` and output tokens `~450 → ~120`) brought warm inference down to **`1,029 ms – 1,400 ms`** with **`100%` mechanical quote validity** and **`0` false positives**.
- **Free-Tier Quota Blocker Proven:** Hit hard **`HTTP 429` (`limit: 20 requests/day` on Free Tier)**—confirming **Paid Tier 1 billing** is mandatory for full 60-case sweeps and live contest judging.

### C. Workflow Architecture & End-to-End Pipeline (`Phase 4 & 5` — Measured)
- **Why AI Is Required (`Arch A` Rules-Only Failed):** On the 60-case frozen `eval` set, deterministic regexes ran in `0.14 ms` p50, **failed Critical Recall (`16/19 = 84.2% < 95%`)**, and **failed False-Critical control (`2/35 = 5.71% > 2%`)** on quoted scam advisories.
- **Why Dual-Path (`Arch D`) Is Unnecessary for MVP:** Compact state `C02` adds only **+13 tokens (+0.8%)** over stateless `C01` while preserving multi-turn claims/tactics, whereas adding a parallel Deep Flash call (`3.2s+`) burns double RPM quota for negligible gain.
- **Live End-to-End (`T0 → T3`) Results (`6` Real-Time Audio Streams):**
  - **`6 / 6` (`100%`) Decision Accuracy** (`4/4` `CRITICAL` caught, `0/2` benign false alarms).
  - **Median End-to-End `T3 - T0` = `1,578.8 ms` (`1.58s` < `3.0s` target!)**, with 4 of 6 clips completing end-to-end in **`1.12s – 1.64s`** (2 clips hit Free-Tier LLM queueing spikes at `3.53s` and `4.75s` → mitigated in MVP via Paid Tier 1 + a `2,100 ms` deterministic-degraded timeout guard).
- **Security, Consent & Failure Suite:** **`10/10` Vitest unit checks**, **`11/11` failure/injection/revocation checks (`0` false-safe claims)**, and **`6/6` two-party consent + subscribe-only LiveKit JWT checks** passed.
- **Unit Cost:** **`~$0.0338 / protected call minute`** (`$0.0320` GCP STT for 2 tracks + `$0.0018` `gemini-3.1-flash-lite` v2 compact + `$0.00` LiveKit `Build` tier).

---

## 3. Final MVP Architecture Blueprint to Implement Next

1. **Transport & Consent (`SU01`):** LiveKit Cloud (`Build` plan) + Next.js client + Node.js control plane enforcing two-party opt-in (`CALL_ONLY` on decline/timeout, atomic `consentEpoch` increment + RAM purge on withdrawal, subscribe-only worker JWT `canPublish: false`).
2. **Streaming STT (`UC01`):** Separate per-speaker `40 ms` 16kHz PCM16 streams → Google Cloud STT v2 (`location=global`, `model=long`, `vi-VN` + `PhraseSet`), rotating streams at `270s`.
3. **AI Core (`UC01`):** Single Stateful Hybrid Agent (`Arch C`), Hybrid `0ms / 280ms` scheduler → `gemini-3.1-flash-lite` (`minimal` thinking, Compact Wire Schema v2.0, `2,100 ms` timeout fallback to degraded deterministic rules).
4. **Validation & Policy (`UC03`):** Deterministic NFC PII redactor (`[REDACTED_OTP/CCCD/ACCOUNT]`), `100%` verbatim substring quote validator, negation polarity guard, and reviewed Vietnamese playbook lookup (`../docs/04_vietnam_scam_knowledge_base.json`).
