> Resume review: current evidence and acceptance status are in repository-root docs/feasibility/11_resume_readiness.md. Architecture C is provisional; production readiness is not established.

# 10 — Consolidated Final Feasibility Report & Architecture Decision Record

**Date:** 2026-11-29  
**Project:** CallShield VN — MoMo Tech Contest 2026  
**Source of Truth Evaluated Against:** `docs/docs/02_core_use_cases_v2.1.md` (Product Use Cases v2.1)  
**Architecture Evaluated:** `docs/docs/05_mvp_technical_architecture_v1.1.md`

---

## 1. Executive Summary

- **Overall Feasibility Verdict:** **FEASIBLE WITH REVISED STREAMING STT & COMPACT WIRE ARCHITECTURE — CORE LIVE PIPELINE PROVEN AT `p50 = 1.58s` END-TO-END (`6/6` ACCURACY), SUBJECT TO UPGRADING GEMINI FROM FREE TIER TO PAID TIER 1 TO ELIMINATE `429` QUOTA CAPS AND TAIL LATENCY SPIKES.**
- **Passed Requirements (Measured Live on Real Provider APIs & Automated Suites):**
  - **Live Streaming Vietnamese STT Latency (`Phase 3`):** Google Cloud Speech-to-Text v2 (`location=global`, `model=long`, `vi-VN`) streamed 12 real-time `40 ms` PCM16 WAV clips (`156.3s` total) with **finalization delay `p50 = 143.7 ms`, `p95 = 423.0 ms`** (beating the `650 ms` budget!), `93–225` incremental interims per clip (`firstInterim p50 = 854 ms`), **`6.22%` single-speaker WER**, and `0%` WER on negation safety reminders (`AUD_08`).
  - **Live End-to-End Decision Accuracy & Median Speed (`Phase 5`):** Across 6 live streamed Vietnamese audio clips (`LiveSTT=true`, `LiveLLM=true` using `gemini-3.1-flash-lite` `minimal` + Compact Wire Schema v2.0), the pipeline achieved **`6/6` (`100%`) accuracy** (`4/4` `CRITICAL` caught, `0/2` false alarms) with **median End-to-End latency `T3 - T0` `p50 = 1,578.8 ms` (`1.12s – 1.64s` on 4 of 6 clips, well under the `3.0s` target)**.
  - **Mechanical Evidence Grounding (`GAC04`):** **`100%` valid quote/span resolution** across every live Gemini run (`55` smoke calls + `6` E2E runs) and `100%` mechanical rejection of hallucinated quotes (`< 0.1 ms` overhead).
  - **State Safety, Adversarial Injection & Consent Enforcement (`GAC07`, `GAC09`, `GAC10`):** **`11/11` failure/robustness tests PASSED** (`0` false-safe claims) and **`6/6` two-party consent & subscribe-only JWT tests PASSED**.
- **Failed Hypotheses & Critical Bottlenecks Uncovered by Live Testing:**
  1. **Architecture v1.1's `asia-southeast1 / chirp_2` STT Proposal FAILED Streaming Requirements:** Live testing proved `chirp_2` buffers ~`5.8s` chunks (`0–3` interims/clip, `p95 = 1,148 ms` finalization) and truncated `+30%` fast speech (`55.3%` WER, missing an OTP demand!), while `chirp_3` returned `PERMISSION_DENIED` (not GA in `asia-southeast1`). Switching to **`global / long`** solved both problems immediately (`143.7 ms` p50 finalization, `7.89%` fast-speech WER).
  2. **Gemini Developer API Tail Latency & Free-Tier `20 RPD` Cap (`GAC01` / `GAC02` p95):** While median Compact-Schema AI latency on `gemini-3.1-flash-lite` (`minimal`) reached **`1.03s – 1.40s`**, 2 of 6 E2E calls hit Free-Tier provider tail spikes (`3.46s` and `4.66s`, pushing `E2E p95 = 4.75s > 3.0s`), `gemini-3.6-flash` hit a hard **`20 requests/day` Free-Tier `429` ceiling**, and verbose Schema v1.0 (`~450` out tokens) timed out `20–90%` of the time.
  3. **Deterministic Rules-Only (`Arch A`) FAILED (`84.2%` Critical Recall, `5.71%` False-Critical on Frozen Eval):** Proves LLM semantic extraction cannot be replaced by regex rules.
  4. **Overlapping Mono Audio (`AUD_11` `WER = 41.0%`):** Proves separate per-participant WebRTC audio tracks in LiveKit are mandatory.
- **Unvalidated Release Gates Remaining:**
  - Full 60-case frozen `eval` Gemini sweep (requires upgrading AI Studio from `20 RPD` Free Tier to **Paid Tier 1** — est. cost `$0.04`).
  - Physical mobile audio-route testing (Earpiece, Speakerphone, Headphones) via `npm run bench:webrtc` + free LiveKit `Build` credentials.
  - Consented human regional recordings (authentic Huế / Central Vietnamese tonal acoustics) and `>= 150` legitimate calls for `<= 2%` binomial false-positive certification.

---

## 2. Provider Decision (Updated After Live API Verification)

| Layer | Selected Provider & Configuration | Live Verification Basis | Privacy & Eligibility Rules | Pricing & Quotas |
|---|---|---|---|---|
| **LLM Fast Extractor** | **Gemini Developer API:** **`gemini-3.1-flash-lite`** (`thinkingLevel: "minimal"`, Compact Wire Schema v2.0 `prompts/feasibility/extractor_v2_compact.ts`) | Beat `gemini-3.5-flash-lite` (`1.82s` vs `2.10s` on v1; **`1.03s–1.40s`** on v2 compact). `gemini-2.5-*` returned `404` (retired for new users); `3.8-flash` rejected `minimal` (`400`). | **Upgrade to Paid Tier 1** so prompts are NOT used for training. **Enforce 18+ user gate** (`ai.google.dev/gemini-api/terms`). Migrate to Vertex AI `asia-southeast1` for youth-inclusive (`SC04`) production. | **$0.25 / 1M in, $1.50 / 1M out** (~`$0.0018 / call-min` with v2 compact schema!). Free tier `20 RPD` blocks scale; Paid Tier 1 unlocks `1,000+ RPM`. |
| **Streaming Vietnamese STT** | **Google Cloud Speech-to-Text v2:** **`location = "global"`**, **`model = "long"`**, `vi-VN`, `40 ms` LINEAR16 frames + `PhraseSet` (`VNeID`, `eTax Mobile`, `MoMo`, `OTP`, `CCCD`, `APK`) | `p50 = 143.7 ms`, `p95 = 423.0 ms` finalization; `6.22%` single-speaker WER (`12` live clips). Outperformed `asia-southeast1 / chirp_2` (`5.8s` first interim, `55%` fast WER). | Keep **Data Logging OFF**. Explicitly disclose **`global` STT endpoint routing** in `SU01` consent notice (since `long` `vi-VN` requires `global`). | **$0.016 / min / track** (`$0.032 / min` for 2 tracks). Rotate stream every `270s` (`< 300s` cap). |
| **Alternative STT (`STT-B`)** | **Gemini Live (`gemini-3.5-transcribe-live`):** **Reject as Primary Real-Time STT** | Achieved `2.97%` WER on 6 live clips, **but** emitted only `1–2` turn-end events and **no word-level timestamps** (`GAC04`). | Same AI Studio 18+ & tier terms. | Audio + text output token billing. |
| **WebRTC SFU** | **LiveKit Cloud (`Build` Free Plan)** | Scoped subscribe-only worker JWT (`canPublish: false`) verified (`6/6` tests). | Disable Egress/recording. | **$0 / month** up to `5,000` participant-mins/mo (~1,666 3-party call mins). |

---

## 3. Consolidated Live & Deterministic Performance Matrix

| Metric | Target (`v2.1 §10`) | Measured Result | Provenance | Verdict |
|---|---|---|---|---|
| **Live STT Finalization Delay (`global/long`)** | `<= 650 ms` budget | **`p50 = 143.7 ms`, `p95 = 423.0 ms`, `max = 423.0 ms`** | `12` live WAV clips (`stt_benchmark.json`) | **PASS** ✅ |
| **Live STT Single-Speaker WER (`global/long`)** | Accurate `vi-VN` | **`6.22%` mean WER** (`0%` on negation/injection/slow; `7.89%` fast) | `11` single-speaker WAV clips (`stt_benchmark.json`) | **PASS** ✅ |
| **Live AI + Policy Latency (`3.1-flash-lite` v2)** | `p50 < 1s`, `p95 < 2s` | **`p50 = 1,351.5 ms`** (`min = 1,029.5 ms`), **`p95 = 4,662.6 ms`** (Free Tier) | `6` live E2E calls (`e2e_spike.json`) | **MARGINAL MISS (`p50`), FAIL (`p95` Free Tier)** ⚠️ |
| **Live End-to-End Warning (`T3 - T0`)** | `p95 < 3,000 ms` | **`p50 = 1,578.8 ms`** (`4/6` in `1.12s–1.64s`), **`p95 = 4,746.7 ms`** | `6` live E2E calls (`BACKEND_TO_LOCAL_WS_CLIENT`) | **`p50` PASS (`1.58s`), `p95` MISS (`4.75s` LLM tail)** ⚠️ |
| **Live E2E Decision Accuracy** | High recall, `0` FP | **`6 / 6` (`100%`)** (`4/4` `CRITICAL` caught, `0/2` benign false alarms) | `e2e_spike.json` | **PASS (Preliminary `N=6`)** ✅ |
| **Mechanical Evidence Validity (`GAC04`)** | `100%` (`0` fabricated) | **`100%`** across `55` live smoke + `6` E2E + `ROB_05` | `llm_benchmark_smoke.json`, `e2e_spike.json` | **PASS** ✅ |
| **Validator + Reducer + Policy + WS Overhead** | `< 350 ms` | **`< 1.5 ms` combined at `p95`** (`0.06 ms` core + `1.25 ms` local WS) | `llm_benchmark_eval.json`, `e2e_spike.json` | **PASS** ✅ |
| **Failure, Injection & Revocation Suite** | `100%` pass, `0` false-safe | **`11 / 11` PASSED (`0` false-safe claims)** | `e2e_spike.json` | **PASS** ✅ |
| **Unit Cost per Protected Minute (`Arch C` v2)** | Sustainable demo | **`~$0.0338 / min`** (`$0.0320` STT + `$0.0018` `3.1-flash-lite` v2) | Verified 2026 pricing + live token counts | **PASS** ✅ |

---

## 4. Recommended Final MVP Architecture & Mermaid Diagrams

### Architectural Decisions Supported by Live Evidence
1. **Single Stateful Hybrid Agent (`Architecture C`) + Compact Wire Schema v2.0:** Use **`gemini-3.1-flash-lite`** (`thinkingLevel: "minimal"`) with short wire keys `{"f":[{"k","id","ac","as","sp","q"}]}` (~`305` input tokens, ~`120` output tokens) and `C02` compact session state. Expand keys server-side before deterministic validation. **Do NOT deploy Dual-Path (`Architecture D`) in MVP**—adding a second model doubles quota pressure when Free/Tier-1 tail latency is already the primary bottleneck, and `3.6-flash` took `3.22s` even at `minimal` thinking.
2. **Deadline-Protected Parallel Fallback on LLM Tail Spikes:** Set a hard **`2,100 ms` `AbortController` timeout** on Fast LLM calls; if Gemini experiences a `>2.1s` cloud tail spike (`AUD_04`/`AUD_05` pattern), commit high-precision deterministic findings (`DISCLOSE_SECRET` + `SERVICE_PROVIDER_CLAIM`, `AUTHORITY_CLAIM` + `ISOLATION`) with `analysisStatus: "DEGRADED"` so urgent OTP warnings still land inside `< 2.5s` end-to-end while never fabricating evidence!
3. **Hybrid Deadline-Aware Scheduler (`0 ms` on signal / `280 ms` coalesce):** Eliminates the `41.3%` wasted calls and `3,000 ms` p95 wait measured on fixed 4s timers.
4. **GCP STT v2 `global / long` + Separate Per-Speaker LiveKit Tracks + `PhraseSet`:** Prevents both `chirp_2`'s `5.8s` buffering lag and `AUD_11`'s `41%` mono-overlap WER degradation.

### Diagram 1 — High-Level Recommended MVP Architecture

```mermaid
flowchart LR
    subgraph Clients["Browser Clients (Next.js HTTPS)"]
        PU["Protected User Device"]
        RP["Remote Participant Device"]
        CUE["Local Audio & Evidence UI (Isolated from Outbound Mic)"]
        PU --- CUE
    end

    subgraph SFU["LiveKit Cloud (Build Tier)"]
        RTC["WebRTC Media Router (Ordinary Call Independent of AI)"]
    end

    PU <-->|"Opus Audio Track"| RTC
    RP <-->|"Opus Audio Track"| RTC

    subgraph Backend["Persistent Node.js Monolith"]
        CP["SU01 Consent Control Plane & Epoch Gate"]
        MW["Subscribe-Only Media Worker (canPublish: false)"]
        NORM["16kHz 40ms Frame Adapter + NFC Redactor"]
        SCHED["Hybrid Deadline Scheduler (0ms / 280ms)"]
        VAL["Wire Expander + Quote & Polarity Validator"]
        STATE["Single-Writer RAM Session State Reducer"]
        POL["Deterministic Risk Policy & Reviewed KB Resolver"]
        WS["Role-Bound Private WSS Router"]
    end

    subgraph CloudAI["Verified Cloud Processors"]
        STT["Google Cloud STT v2 (location=global, model=long, vi-VN + PhraseSet)"]
        LLM["Gemini 3.1 Flash-Lite (minimal thinking, Compact Wire v2, 2.1s Timeout)"]
    end

    PU -->|"Scoped Opt-In / Revoke"| CP
    RP -->|"Scoped Opt-In / Revoke"| CP
    CP -.->|"Authorized Epoch Only"| MW
    RTC -->|"Separate Speaker Tracks"| MW
    MW -->|"40ms PCM16"| STT
    STT -->|"93-225 Interims + Final (~144ms)"| NORM
    NORM --> SCHED
    SCHED -->|"~305 In Tokens"| LLM
    LLM -->|"~120 Out Tokens"| VAL
    VAL --> STATE --> POL --> WS
    WS -->|"Private Warning Event"| CUE
```

### Diagram 2 — Real-Time Streaming & Stabilization Workflow

```mermaid
flowchart TD
    A["LiveKit Separate Participant Audio Tracks"] --> B["Resample to 16kHz Mono PCM16 (40ms / 1280B Frames)"]
    B --> C{"Active Consent Epoch Valid?"}
    C -->|"No"| X["Drop Frame Immediately"]
    C -->|"Yes"| D["GCP STT v2 global/long + PhraseSet (Rotate Stream at 270s)"]
    D --> E{"isFinal == true OR (stability >= 0.85 & Continuous > 1.2s)?"}
    E -->|"No (Unstable Partial)"| F["Soft Transcript Preview Only (Zero Risk Trigger)"]
    E -->|"Yes (Usable Span rev r)"| G["NFC Normalize + Mask OTP / CCCD / Account Numbers"]
    G --> H{"Actionable Lexical Hint Present?"}
    H -->|"Yes"| I["Immediate Dispatch (0ms Wait)"]
    H -->|"No"| J["Coalesce 280ms (Max 1 In-Flight + 1 Pending)"]
    J --> I
```

### Diagram 3 — AI Extraction, Timeout Fallback & Single-Writer State Management

```mermaid
flowchart LR
    IN["Redacted Span + Compact State"] --> EXT["Gemini 3.1 Flash-Lite (minimal thinking, 2100ms Budget)"]
    EXT -->|"HTTP 200 <= 2.1s"| EXP["Expand Wire Keys & Validate Verbatim Substring Quote"]
    EXT -->|"Timeout > 2.1s or 429"| FALL["Set analysisStatus=DEGRADED + Run High-Precision Deterministic Extractor"]
    EXP --> POLG["Deterministic Negation / Safety-Advice Polarity Guard"]
    FALL --> POLG
    POLG --> RED["Single-Writer State Reducer (Verify consentEpoch & Watermark)"]
    RED --> CORR["Apply Explicit Retractions / Self-Corrections"]
    CORR --> POL["Deterministic Policy Rules + Vietnam KB Playbook"]
    POL --> EMIT["Suppress Duplicates; Emit Escalated RiskEvent"]
```

### Diagram 4 — Measured Live Runtime Sequence (`T0 → T3`)

```mermaid
sequenceDiagram
    participant Caller as Remote Caller Audio
    participant STT as GCP STT v2 (global/long)
    participant Core as Normalizer & Scheduler
    participant LLM as Gemini 3.1 Flash-Lite (Compact v2)
    participant Policy as Validator + Reducer + Policy
    participant Device as Protected User Client (WebAudio)

    Note over Caller: T0: Spoken evidence finishes (1.0x real-time stream)
    Caller->>STT: Final 40ms PCM16 frames
    STT-->>Core: Finalized Vietnamese transcript
    Note over Core: T1: Measured p50 = +144ms (p95 = +423ms)
    Core->>LLM: Compact JSON (~305 in tokens)
    LLM-->>Policy: Compact Findings (~120 out tokens)
    Policy->>Policy: Quote check + State + Policy (< 1ms measured)
    Note over Policy: T2: Measured p50 = +1,352ms after T1
    Policy-->>Device: Private WSS RiskEvent
    Device->>Device: Pre-unlocked local WAV cue
    Note over Device: T3: Measured Live Median T3-T0 = 1,579ms (< 3,000ms target!)
```

### Diagram 5 — SU01 Two-Party Consent, Timeout & Mid-Inference Revocation Flow

```mermaid
stateDiagram-v2
    [*] --> CALL_READY: Ordinary WebRTC room connected
    CALL_READY --> CONSENT_PENDING: Show symmetrical disclosure (incl. global STT routing)
    CONSENT_PENDING --> CALL_ONLY: Either declines OR 30s timeout (Zero AI traffic)
    CONSENT_PENDING --> PROTECTION_ACTIVE: Both grant explicit opt-in (epoch = N)
    PROTECTION_ACTIVE --> WITHDRAWING: Either clicks Withdraw Protection
    WITHDRAWING --> CALL_ONLY: Increment epoch = N+1, unsubscribe worker, purge RAM, reject in-flight epoch N results
    PROTECTION_ACTIVE --> PURGED: Call ends (Default 0s post-call retention)
    CALL_ONLY --> PURGED: Call ends
    PURGED --> [*]
```

---

## 5. Explicit Go / No-Go Decisions

| Track / Feature | Verdict | Evidence-Backed Justification |
|---|---|---|
| **1. Streaming STT Integration (`GCP STT v2 global/long`)** | **`PASS` (GO)** | Live 12-clip real-time streaming achieved **`p50 = 143.7 ms`, `p95 = 423.0 ms`** finalization (`< 650 ms` budget), `93–225` interims/clip, and `6.22%` single-speaker WER (`100%` negation preservation on safety warnings). Must configure `PhraseSet` and separate speaker tracks; reject `chirp_2` (`5.8s` buffering) and `Gemini Live` (no word timestamps). |
| **2. AI Core Implementation (`Single Stateful Hybrid + Gemini 3.1 Flash-Lite Compact v2`)** | **`CONDITIONAL PASS` (GO with Paid Tier 1 + 2.1s Timeout Guard)** | Live E2E achieved **`6/6` (`100%`) accuracy**, `100%` mechanical quote grounding, and **`p50 = 1.58s` E2E latency**, while `11/11` robustness tests passed. However, AI Studio Free Tier hit `20 RPD` (`429`) and occasional `3.5–4.7s` tail spikes—so **Paid Tier 1 billing + a `2,100 ms` deterministic-degraded timeout fallback** are required to enforce `p95 < 3.0s`. |
| **3. Live WebRTC & Eyes-Free Integration (`LiveKit` + `SU01`)** | **`INCONCLUSIVE` (Control Plane `PASS`; Device Routes Need Human Check)** | `SU01` two-party state machine and `canPublish: false` worker JWT isolation **PASSED (`6/6`)**, and the local test server (`npm run bench:webrtc`) is ready. Needs free LiveKit Cloud keys + 5-minute physical human test across Earpiece, Speakerphone, and Headphones. |
| **4. Parallel Dual-Path Architecture (`Fast + Deep` Agents)** | **`FAIL / NO-GO FOR MVP`** | Live testing showed heavier Flash models (`gemini-3.6-flash`) take **`3,221 ms` p50** even at `minimal` thinking (`>4s` at default) and rapidly exhaust RPM/RPD quotas, whereas Single Stateful `Arch C` (`C02`) already tracks multi-turn context in `<1.4s` median. |
| **5. Cross-Call Context (`UC02` — P1 Extension)** | **`DEFER` (NO-GO Until P0 Complete)** | Keep strictly out of critical path until P0 Paid-Tier 60-case eval and LiveKit physical audio-route checks are signed off. |

---

## 6. Outstanding Risks & Pre-Production Checklist

1. **Upgrade Gemini Project to Paid Tier 1 & Run Frozen 60-Case Eval (`npm run bench:llm:full`):** Removes the `20 RPD` Free-Tier ceiling, disables Google training on prompts, and establishes whether Paid Tier 1 eliminates the `3.5–4.7s` Free-Tier queueing spikes.
2. **Regional Routing Disclosure (`global` STT) & `18+` Eligibility Gate:** Update `SU01` consent copy to disclose global Google Cloud STT processing (since `vi-VN` `long` runs on `global` rather than `asia-southeast1`), and gate the AI Studio-backed demo to `18+` adult testers (or move to Vertex AI `asia-southeast1` for production).
3. **Add GCP Speech Adaptation `PhraseSet`:** Boost `VNeID`, `eTax Mobile`, `MoMo`, `OTP`, `CCCD`, and `file APK` in `StreamingRecognitionConfig.adaptation` to fix the acronym splitting observed in `AUD_10`.
4. **Physical Mobile Audio-Route & Human Regional Accent Validation:** Run the 5-minute two-device check in `08_webrtc_feasibility.md` across Earpiece/Speakerphone/Headphones, and collect consented human Northern/Central/Southern recordings plus `>= 150` legitimate calls before claiming population-level `GAC08` / `GAC11` release sign-off.


## Resumed evidence update

See repository-root docs/feasibility/11_resume_readiness.md and PROGRESS.md. Architecture C remains provisional. Revised coordinator enforces two consents, abort propagation, bounded queues and stale snapshot rejection. Final policy gates have not passed: revised six-audio regression produced zero critical outputs out of four critical examples. Physical testing remains blocked. Do not present the architecture as empirically production-ready or dual-path superiority as established.
