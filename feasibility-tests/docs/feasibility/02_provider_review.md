# 02 — Provider Capability & Privacy Release Gate Review

**Review Date:** 2026-11-29  
**Scope:** Phase 0 (§5.1–§5.4) — Official capability, quota, pricing, regional, age-restriction, and data-retention verification before submitting any audio or text to external providers.

---

## 1. Privacy Release Gate Verdict (Mandatory Pre-Flight Check)

> **GATE STATUS FOR SYNTHETIC FEASIBILITY DATA:** **APPROVED WITH STRICT SYNTHETIC GUARDRAILS**  
> **GATE STATUS FOR REAL / PRIVATE CUSTOMER CONVERSATIONS:** **BLOCKED** until (1) Paid Tier / Vertex AI Enterprise terms are active and contractually verified, (2) optional data logging is verified disabled, and (3) product eligibility/age gating (18+) is enforced.

### Mandatory Rules Enforced in Code (`benchmarks/common/`)
1. **Synthetic-Only Input:** Every benchmark fixture carries `synthetic: true` and fictional provenance (`datasets/feasibility/`). Any fixture without `synthetic: true` is rejected by the benchmark runner before network dispatch.
2. **Pre-LLM Redaction:** Even on synthetic transcripts, `normalizer.ts` masks 6-digit OTP patterns, bank account numbers (8–19 digits), and 12-digit CCCD numbers before sending text to any LLM.
3. **Zero Local Content Logging:** Raw transcripts, audio buffers, and API secrets are never written to application logs.
4. **Honest Retention Claims:** Local RAM purge (`WITHDRAWING -> CALL_ONLY` or `PURGED`) deletes CallShield application state immediately, **not** provider-side abuse/safety logs. Never claim "zero provider retention" unless verified under a signed enterprise zero-data-retention agreement.

---

## 2. Verified Provider Capability Matrix (As of 2026-11-29)

| Dimension | Gemini Developer API (AI Studio) | Gemini Live API (AI Studio) | Google Cloud Speech-to-Text v2 | Deepgram Nova-3 (Fallback STT-C) | LiveKit Cloud (WebRTC Transport) |
|---|---|---|---|---|---|
| **Primary Role** | Phase 2/4/5 Semantic Extractor | Phase 3 Experimental STT-B | Phase 3/5 Primary Streaming STT-A | Phase 3 Contingency STT-C | Phase 6 Real-Time Call SFU |
| **Current Official Model IDs** | `gemini-3.5-flash-lite`, `gemini-3.1-flash-lite`, `gemini-3.6-flash`, `gemini-3.8-flash` *(verify per-account via `models.list`)* | `gemini-3.5-transcribe-live`, `gemini-3.8-live` | `chirp_3`, `chirp_2`, `long`, `short` | `nova-3` (`language=vi` or `multi`) | Managed WebRTC SFU (Build / Ship) |
| **Vietnamese (`vi-VN`) Support** | Native multilingual understanding & structured extraction | Supported via `inputAudioTranscription`, less mature documentation on regional accents | Full `vi-VN` support in V2 (`chirp_2`, `chirp_3`) | Full `vi` monolingual & multilingual streaming support | Codec-agnostic Opus audio transport |
| **Streaming Audio & Interim Behavior** | N/A (HTTP `generateContent` / `generateContentStream` on text spans) | Bidirectional WebSocket; emits `interim_input_transcription` & finalized `input_transcription` | Bidirectional gRPC `StreamingRecognize`; emits `isFinal: false` with `stability` (`0.0–1.0`) and `isFinal: true` | WebSocket `wss://api.deepgram.com/v1/listen`; `interim_results=true`, `is_final`, `speech_final`, configurable `endpointing` (e.g., 300ms) | Real-time RTP/Opus frames (20ms); per-track `AudioStream` in `@livekit/rtc-node` |
| **Timestamps & Evidence Provenance** | Cites caller-supplied `spanId` + exact substring quote | **CRITICAL LIMITATION:** Word-level timestamps are **NOT** supported on Live API (utterance/chunk arrival only) | Word-level & result-end offsets (`resultEndOffset`) + per-alternative `confidence` on `isFinal: true` | Word-level `start`, `end`, and `confidence` on every interim and final segment | Monotonic RTP timestamps & authenticated participant track IDs |
| **Structured JSON & Thinking Config** | Native `responseMimeType: "application/json"` + `responseSchema`. Gemini 3.x uses `thinkingConfig: { thinkingLevel: "minimal" \| "low" \| "medium" \| "high" }` (2.5 used `thinkingBudget`) | Designed for conversational turn-taking; combining live audio transcription + strict schema extraction in one session couples transport to generation | Deterministic protobuf schema (`StreamingRecognizeResponse`) | Deterministic JSON schema over WebSocket | N/A |
| **Supported Audio Formats** | Inline/File audio (batch/non-realtime) | Raw 16-bit PCM mono, 16kHz little-endian (`audio/pcm;rate=16000`) | `LINEAR16` (PCM16 16kHz mono recommended), `MULAW`, `OPUS`/`WEBM_OPUS` | `linear16` (PCM16 16kHz), `opus`, `mulaw`, `flac` | WebRTC Opus (48kHz native, resampled to 16kHz PCM for STT) |
| **Authentication** | `GEMINI_API_KEY` header (`x-goog-api-key`) | `GEMINI_API_KEY` (or ephemeral token for client-to-server) | Google Cloud OAuth2 / **ADC** + `GOOGLE_CLOUD_PROJECT` | `Authorization: Token DEEPGRAM_API_KEY` | `LIVEKIT_API_KEY` + `LIVEKIT_API_SECRET` signed JWTs |
| **Pricing (Verified 2026)** | **3.1 Flash-Lite:** $0.25/1M in, $1.50/1M out<br>**3.5 Flash-Lite:** $0.30/1M in, $2.50/1M out<br>**3.8 Flash:** $0.75/1M in, $3.75/1M out *(intro thru Dec 2026)* | Audio input tokens ($0.50–$1.00+/1M) + text transcription output tokens billed at text output rates | **$0.016 / minute** (standard V2 up to 500k min/mo; rounded to nearest 1s) | **$0.0048–$0.0077 / minute** billed per second ($200 free credit for new accounts) | **Build (Free):** $0/mo for 5,000 participant-mins/mo (hard cap), max 100 concurrent connections |
| **Quotas & Session Limits** | Free tier: strict RPM/RPD (~5–15 RPM). Paid Tier 1 ($250 cap): high RPM/TPM (check AI Studio Rate Limit dashboard) | **15-minute max audio session** without compression/resumption config | **5-minute (300s) hard limit** per `StreamingRecognize` stream; requires endless-streaming bridge | Continuous WebSocket (keepalive messages when silent) | 5,000 WebRTC participant-min/mo on free Build plan |
| **Data Retention & Model Training** | **Unpaid:** Prompts/responses **may be used for model training & human review**.<br>**Paid:** Not used for training; abuse/safety logs retained (~55 days). | Same Paid vs. Unpaid split; `SessionResumptionConfig` stores state up to 24h if enabled (must omit for data minimization). | Does **not** log audio for training by default unless **Data Logging** is explicitly opted in. Supports regional endpoints (`asia-southeast1`). | Pay-as-you-go logs requests unless MIP opt-out / Enterprise BAA/DPA configured. | Does not record media unless Egress is explicitly invoked; connection telemetry metadata retained. |
| **Usage & Age Restrictions** | **18+ ONLY:** Gemini API Terms strictly prohibit API Clients directed toward or likely accessed by **individuals under 18**. | Same **18+ restriction** under Gemini API Terms. | Governed by Google Cloud Terms & Cloud Data Processing Addendum (CDPA); no blanket under-18 consumer ban like AI Studio, subject to local law (VN PDPD Decree 13/2023). | Standard commercial API terms. | Standard commercial WebRTC terms. |

---

## 3. Critical Architectural & Product Findings from Phase 0 Research

1. **Age Restriction Conflict with SC04 (Students) on Gemini Developer API:**
   - Gemini API Terms (`https://ai.google.dev/gemini-api/terms`) prohibit using Google AI Studio / Gemini Developer API in applications directed at or likely accessed by **under-18 users**.
   - Because `SC04` targets students and `SC02`/`SC03` may involve families with minors, **any public judge demo using Gemini Developer API must explicitly restrict demo access to adults (18+)**, and a youth-accessible production deployment would need **Vertex AI under Google Cloud Enterprise terms** (or an alternative compliant provider) plus Vietnamese Decree 13/2023 minor-consent compliance.
2. **Gemini Live API (`STT-B`) Structural Evidence Gap:**
   - Official documentation confirms Gemini Live API **does not emit word-level timestamps** on streaming `input_audio_transcription` (only arrival-time chunk text) and caps unresumed audio sessions at 15 minutes.
   - While we include an executable `STT-B` benchmark adapter to measure its latency and Vietnamese accuracy empirically, CallShield's `GAC04` contract requires deterministic timestamped span mapping. If `STT-B` is used, timestamps can only be approximated by wall-clock audio-frame ingress watermarks rather than acoustic word alignments.
3. **Google Cloud STT v2 (`STT-A`) Regional & 5-Minute Stream Design:**
   - Supports `asia-southeast1` (Singapore — closest GCP region to Vietnam, typically ~25–40ms RTT from HCMC/Hanoi) with `chirp_2` / `chirp_3` for `vi-VN`, preserving data residency in Southeast Asia and avoiding cross-Pacific RTT penalties.
   - Because `StreamingRecognize` terminates at **300 seconds**, our production adapter must rotate streams cleanly at ~270 seconds (or on silence boundaries after 240s) with overlap deduplication.
4. **Thinking Token Latency Trap on Gemini 3.x:**
   - Many Gemini 3.x Flash models default to `"medium"` or `"high"` thinking levels, where internal reasoning tokens add 400–2,000+ ms before the first JSON token is emitted and count against `maxOutputTokens`.
   - Phase 2 explicitly benchmarks `thinkingLevel: "minimal"` / `"low"` (and `thinkingBudget: 0` fallback for 2.5 models) vs. default reasoning to verify whether minimal thinking unlocks `<1s` p50 latency without hurting negation/reported-speech accuracy.

---

## 4. Official Sources Consulted (Reviewed 2026-11-29)

- **Gemini API Models Catalog:** `https://ai.google.dev/gemini-api/docs/models` (Reviewed 2026-11-29)
- **Gemini API Pricing:** `https://ai.google.dev/gemini-api/docs/pricing` (Reviewed 2026-11-29)
- **Gemini API Additional Terms of Service (Paid vs. Unpaid & Under-18 Restriction):** `https://ai.google.dev/gemini-api/terms` (Reviewed 2026-11-29)
- **Gemini API Thinking Configuration (`thinkingLevel` / `thinkingBudget`):** `https://ai.google.dev/gemini-api/docs/thinking` (Reviewed 2026-11-29)
- **Gemini Live API Capabilities & Audio Transcription:** `https://ai.google.dev/gemini-api/docs/live` (Reviewed 2026-11-29)
- **Gemini API Rate Limits & Tiers:** `https://ai.google.dev/gemini-api/docs/rate-limits` (Reviewed 2026-11-29)
- **Google Cloud Speech-to-Text V2 Supported Languages (`vi-VN`, Chirp 2/3, `asia-southeast1`):** `https://cloud.google.com/speech-to-text/docs/speech-to-text-supported-languages` (Reviewed 2026-11-29)
- **Google Cloud Speech-to-Text Streaming Recognition & Stability:** `https://cloud.google.com/speech-to-text/docs/streaming-recognize` (Reviewed 2026-11-29)
- **Google Cloud Speech-to-Text Quotas & 5-Minute Limit:** `https://cloud.google.com/speech-to-text/docs/quotas` (Reviewed 2026-11-29)
- **Google Cloud Speech-to-Text Pricing:** `https://cloud.google.com/speech-to-text/pricing` (Reviewed 2026-11-29)
- **Google Cloud Speech-to-Text Data Logging Terms:** `https://cloud.google.com/speech-to-text/docs/v1/data-logging` (Reviewed 2026-11-29)
- **Deepgram Nova-3 Streaming, Vietnamese & Endpointing:** `https://developers.deepgram.com/docs/understand-endpointing-interim-results` (Reviewed 2026-11-29)
- **LiveKit Cloud Plans, Quotas & Scoped Token Grants:** `https://livekit.io/pricing` and `https://docs.livekit.io/home/get-started/authentication/` (Reviewed 2026-11-29)
