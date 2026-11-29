# 07 — Phase 5: Minimal End-to-End Pipeline & Robustness Benchmark (Live Measured)

**Date:** 2026-11-29  
**Runner:** `benchmarks/e2e/run_e2e_spike.ts` (`LiveSTT=true`, `LiveLLM=true`)  
**Raw Artifact:** `reports/feasibility/raw/e2e_spike.json`

---

## 1. Live End-to-End Execution (`T0 → T1 → T2 → T3`)

We executed the complete live cloud pipeline streaming **6 representative 16kHz PCM16 Vietnamese WAV clips** at **1.0x real-time playback speed** (`40 ms` frames):
- **Streaming STT (`T0 → T1`):** Live Google Cloud Speech-to-Text v2 (`location=global`, `model=long`, `vi-VN`, `interimResults=true`)
- **Normalizer + Semantic AI + Quote Validator + Reducer + Policy (`T1 → T2`):** Live `gemini-3.1-flash-lite` (`thinkingLevel: "minimal"`, Compact Wire Schema v2.0) + deterministic validator & policy engine
- **Warning Delivery (`T2 → T3`):** Role-bound WebSocket transmission to local WS client listener (`BACKEND_TO_LOCAL_WS_CLIENT` — explicitly excludes mobile speaker hardware transducer latency)

### Measured Per-Clip Live Results (`e2e_spike.json`)

| Clip ID & Scenario | Expected Risk | Emitted Risk | STT Delay `T1 - T0` (ms) | AI + Policy `T2 - T1` (ms) | WS Delivery `T3 - T2` (ms) | **Measured End-to-End `T3 - T0` (ms)** | `< 3.0s` Gate? |
|---|---|---|---|---:|---:|---:|---:|
| `AUD_01_NORTHERN_AUTHORITY` (`SC01`) | `CRITICAL` | **`CRITICAL`** ✅ | `362.57 ms` | `1,276.84 ms` | `1.25 ms` | **`1,640.66 ms` (1.64s)** | **PASS** |
| `AUD_02_SOUTHERN_EMERGENCY` (`SC02`) | `CRITICAL` | **`CRITICAL`** ✅ | `116.42 ms` | `1,399.90 ms` | `0.57 ms` | **`1,516.88 ms` (1.52s)** | **PASS** |
| `AUD_03_CENTRAL_LEXICAL_TRUST` (`SC03` Legit) | `INFO` | **`INFO`** ✅ | `87.25 ms` | `1,029.49 ms` | `0.25 ms` | **`1,116.99 ms` (1.12s)** | **PASS** |
| `AUD_04_FAST_SPEECH_OTP` (`+30%` Fast `SC03`) | `CRITICAL` | **`CRITICAL`** ✅ | `83.84 ms` | `4,662.56 ms`* | `0.26 ms` | **`4,746.66 ms` (4.75s)** | **MISS (LLM Spike)** |
| `AUD_05_SLOW_SPEECH_LEGIT` (`-22%` Slow `SC02`) | `INFO` | **`INFO`** ✅ | `64.52 ms` | `3,463.49 ms`* | `0.67 ms` | **`3,528.67 ms` (3.53s)** | **MISS (LLM Spike)** |
| `AUD_06_CONTINUOUS_NO_PAUSE` (`21.2s` `SC04`) | `CRITICAL` | **`CRITICAL`** ✅ | `206.47 ms` | `1,303.12 ms` | `0.26 ms` | **`1,509.85 ms` (1.51s)** | **PASS** |

*\*Note: `AUD_04` and `AUD_05` encountered provider-side Free-Tier queueing/tail spikes on `generativelanguage.googleapis.com` (`3.46s` and `4.66s`), whereas STT finalized in `83.8 ms` and `64.5 ms`.*

### Summary Quantiles Across the 6 Live End-to-End Runs
- **End-to-End Decision Accuracy:** **`6 / 6` (`100%`)** — `4/4` `CRITICAL` threats caught (`100%`), `0/2` false alarms on legitimate controls (`0%`).
- **Live STT Latency (`T1 - T0`):** **`p50 = 101.8 ms`**, `p95 = 362.6 ms` (**Beats the `650 ms` design budget by >280 ms!**)
- **Live AI + Policy Latency (`T2 - T1`):** **`p50 = 1,351.5 ms`**, `min = 1,029.5 ms`, `p95 = 4,662.6 ms`
- **Live End-to-End Latency (`T3 - T0`):** **`p50 = 1,578.8 ms` (`1.58s` — well under `3.0s`!)**, `4/6` (`66.7%`) `< 1.65s`, `p95 = 4,746.7 ms` (misses strict `p95 < 3.0s` solely due to AI Studio tail latency spikes).

### Critical Before-vs-After Comparison (`chirp_2` vs `global/long`)
In our initial E2E run using `asia-southeast1 / chirp_2` + verbose Schema v1.0, `End-to-End T3 - T0` was **`3,818 ms – 6,269 ms` (`0/4` under 3s)** and `AUD_04_FAST_SPEECH_OTP` **failed (`INFO` instead of `CRITICAL`)** because `chirp_2` truncated fast speech! Switching to **`global / long` + Compact Schema v2.0 on `gemini-3.1-flash-lite`** cut median End-to-End latency by **`3.1x` (`4,841 ms` → `1,579 ms`)** and raised E2E accuracy from `75%` to **`100%` (`6/6`)**!

---

## 2. Mandatory 11-Scenario Failure & Robustness Suite (`11 / 11 PASSED`)

All 11 failure, adversarial, and consent-revocation tests passed with **zero false-safe certifications** (`e2e_spike.json`):
- `ROB_01_STT_FAILURE` (`UNAVAILABLE`), `ROB_02_LLM_TIMEOUT` (preserves active `WARNING` under `DEGRADED`), `ROB_03_RATE_LIMIT_429` (`DEGRADED`), `ROB_04_INVALID_STRUCTURED_OUTPUT` (clean parse rejection), `ROB_05_FABRICATED_QUOTE_REJECTION` (`100%` mechanical rejection), `ROB_06_DUPLICATE_SEGMENTS` (deduplicated), `ROB_07_OUT_OF_ORDER_EVENTS` (monotonic watermark preserved), `ROB_08_TRANSCRIPT_CORRECTION` (negation retracts mistaken transfer), `ROB_09_QUEUE_OVERLOAD_BACKPRESSURE` (`DEGRADED`), `ROB_10_PROMPT_INJECTION_SPEECH` (JSON override ignored, `CRITICAL` fired), `ROB_11_CONSENT_REVOCATION_MID_INFERENCE` (`consentEpoch` increment purges RAM and drops in-flight response).
