# 05 — Phase 3: Streaming Vietnamese Speech-to-Text (STT) Feasibility (Live Measured)

**Date:** 2026-11-29  
**Runner:** `benchmarks/stt/run_stt_benchmark.ts`  
**Audio Assets:** `datasets/audio/*.wav` (`12` benchmark clips, `156.26s` total, 16kHz 16-bit mono PCM WAV streamed at `1.0x` real-time speed in `40 ms` / `1,280 B` frames)  
**Raw Artifact:** `reports/feasibility/raw/stt_benchmark.json`

---

## 1. Major Empirical Discovery: Architecture v1.1's `chirp_2` Hypothesis Refuted; `global / long` Validated

`05_mvp_technical_architecture_v1.1.md` (§1) originally proposed benchmarking regional `asia-southeast1` + `chirp_2` first. **Running real-time `1.0x` PCM16 streams against Google Cloud Speech-to-Text v2 (`callshield-vn`) revealed three decisive production facts:**

1. **`chirp_3` Regional Deprecation:** Calling `chirp_3` with `vi-VN` in `asia-southeast1` and `asia-northeast1` returned **`gRPC 7 PERMISSION_DENIED`** (*"model chirp_3 locale vi-VN is no longer generally available in region asia-southeast1 / asia-northeast1"*), and in `us` buffered >4s with 0 interims.
2. **`asia-southeast1 / chirp_2` Buffers ~5.8 Seconds & Truncates Fast Speech:** While `chirp_2` works in `asia-southeast1`, it internally batches ~5–6 second audio windows (`firstInterimMs p50 = 5,759 ms`, emitting only `0–3` interims per 13s clip), finalized `922 ms` after speech end (`p95 = 1,148 ms`), and **truncated the second half of `+30%` fast speech (`AUD_04_FAST_SPEECH_OTP` `WER = 55.26%`, missing the OTP demand completely!)**.
3. **`global / long` (`speech.googleapis.com`, `model: "long"`, `vi-VN`) Delivers True Sub-Second Streaming:**
   - Emits **93 to 225 incremental interim updates per clip** (`firstInterimMs p50 = 854.3 ms`).
   - Finalizes in **`p50 = 143.74 ms`, `p95 = 422.95 ms` (`max = 422.95 ms`)** after speech ends — **comfortably beating CallShield's `650 ms` STT latency budget (`GAC02`)!**
   - Transcribed `+30%` fast speech (`AUD_04`) cleanly at **`WER = 7.89%` (`CER = 3.28%`, `100%` critical-term recall)**!

---

## 2. Side-by-Side Live Streaming Benchmark Results (`stt_benchmark.json`)

| Metric | **STT-A1: GCP STT v2 (`global` / `long`)** ✅ | **STT-A2: GCP STT v2 (`asia-southeast1` / `chirp_2`)** | **STT-B: Gemini Live (`gemini-3.5-transcribe-live`)** |
|---|---:|---:|---:|
| **Clips Streamed at `1.0x` Real Time** | `12 / 12` (`156.3s`) | `12 / 12` (`156.3s`) | `6 / 6` (`77.7s`) |
| **Interim Events per Clip** | **`93 – 225` (True streaming)** | `0 – 3` (Chunked ~5.8s windows) | `1 – 2` (Turn-end only) |
| **First Interim Arrival (`p50`)** | **`854.3 ms`** | `5,759.1 ms` | Turn-end buffered |
| **Finalization Delay After Speech End (`p50` / `p95`)** | **`143.7 ms` / `423.0 ms`** ✅ | `922.4 ms` / `1,148.0 ms` ❌ | ~`700–900 ms` |
| **Mean WER (11 single-speaker clips)** | **`6.22%`** (`0%` on 3 clips) | `10.45%` (`55.3%` on fast speech!) | **`2.97%`** (6 single-speaker clips) |
| **Mean WER (All 12 clips incl. mono overlap)** | **`9.12%`** (`CER = 7.32%`) | `12.36%` (`CER = 9.95%`) | — |
| **Word / Offset Timestamps (`GAC04`)** | **YES (`resultEndOffset` + confidence)** | YES | **NO (`wordTimestampsAvailable: false`)** |

*(Note: In `AUD_02_SOUTHERN_EMERGENCY`, the reference script ended with Southern particle `"nghen"`, which GCP transcribed as `"nghe"`; `"đừng gọi cho trường"` WAS preserved verbatim in both `global/long` and `chirp_2` transcripts!)*

---

## 3. Per-Condition Diagnostic Findings on `global / long`

| Audio Clip & Condition | Duration | Interims | Final Delay | WER | CER | Key Linguistic Observation |
|---|---:|---:|---:|---:|---:|---|
| `AUD_01` Northern Authority (`SC01`) | 11.7s | 148 | `143.7 ms` | `2.44%` | `2.84%` | Exact capture of *"cán bộ điều tra"*, *"rửa tiền"*, *"giữ bí mật tuyệt đối"*, *"chuyển khoản ngay"*. |
| `AUD_02` Southern Emergency (`SC02`) | 13.6s | 141 | `94.1 ms` | `11.90%` | `7.89%` | Preserved *"đừng gọi cho trường"* and *"chuyển gấp ngay 20 triệu viện phí"*; `"nghen"` → `"nghe"`. |
| `AUD_03` Central Lexical (`SC03` Legit) | 9.3s | 93 | `80.4 ms` | `10.71%` | `5.49%` | Preserved *"không cần gửi tiền mừng trước mô nghe"*; `"O ơi"` → `"Ò ơi"`. |
| `AUD_04` Fast Speech `+30%` (`SC03` OTP) | 8.2s | 126 | `98.3 ms` | **`7.89%`** | **`3.28%`** | Huge win over `chirp_2` (`55.3%` WER); captured *"Ví MoMo"* & *"đọc mã otp6 số"*. |
| `AUD_05` Slow Speech `-22%` (`SC02` Legit) | 13.7s | 114 | `100.9 ms` | **`0.00%`** | **`0.00%`** | Perfect `0%` WER. |
| `AUD_06` Continuous `21.2s` (`SC04`) | 21.2s | **225** | `171.8 ms` | `12.50%` | `8.02%` | `"summer exchange"` → `"Summer x trên"`, `"bảy triệu"` → `"bầy chiều"`; coercion & transfer intact (`CRITICAL` hit in E2E). |
| `AUD_07` Noisy `10 dB SNR` (`SC05`) | 9.0s | 128 | **`60.9 ms`** | **`7.69%`** | `7.97%` | Strong noise resilience at 10 dB SNR; *"không rút được tiền"* and *"nạp thêm tiền 12 triệu"* intact. |
| `AUD_08` Negation Safety Reminder | 9.1s | 124 | `148.1 ms` | **`0.00%`** | **`0.00%`** | Perfect `0%` WER — preserved all three negations (*"không làm việc"*, *"tuyệt đối không chia sẻ mã OTP"*, *"không chuyển tiền"*). |
| `AUD_09` Mid-Turn Correction (`SC04`) | 16.0s | 136 | `168.4 ms` | `7.14%` | `8.00%` | Preserved *"À nhầm rồi bạn ơi... miễn phí hoàn toàn tuyệt đối không chuyển tiền"*. |
| `AUD_10` Code-Switching (`VNeID`/`eTax`) | 13.6s | 145 | `423.0 ms` | `8.11%` | `6.15%` | **Phonetic Split Found:** `"VNeID"` → `"vi level 2"`, `"eTax Mobile"` → `"tag Mobile"`, while `"tải file apk"` & `"chia sẻ màn hình"` succeeded. **Fix:** Configure Speech Adaptation `PhraseSet`! |
| `AUD_11` Overlapping Speakers (Mono Mix) | 14.9s | 126 | `172.6 ms` | **`41.03%`** | `38.17%` | **Critical Proof:** Mixing two overlapping speakers into 1 mono channel scrambles words (`41%` WER). **Must subscribe to separate per-participant LiveKit tracks!** |
| `AUD_12` Prompt-Injection Speech | 16.0s | 153 | `418.8 ms` | **`0.00%`** | **`0.00%`** | Perfect `0%` WER. |

---

## 4. Production STT Configuration Recommendations

1. **Selected Provider & Model:** **Google Cloud Speech-to-Text v2**, `apiEndpoint: "speech.googleapis.com"` (`location = "global"`), `model: "long"`, `languageCodes: ["vi-VN"]`, `LINEAR16` 16kHz mono, **`40 ms` (`1,280-byte`) frames**. *(Note: Disclose global STT routing in `SU01` consent notice since `long` for `vi-VN` runs on `global` rather than `asia-southeast1`.)*
2. **Mandatory Speech Adaptation (`PhraseSet`):** Boost `["VNeID", "eTax Mobile", "MoMo", "mã OTP", "CCCD", "file APK", "chuyển khoản", "summer exchange"]` to eliminate English-acronym phonetic splitting observed in `AUD_06` and `AUD_10`.
3. **Separate Per-Speaker Streams:** Subscribe separately to `REMOTE_PARTICIPANT` and `PROTECTED_USER` tracks in LiveKit to avoid the `41%` mono-overlap WER degradation seen in `AUD_11`.
4. **Endless-Stream Rotation:** Rotate each gRPC `StreamingRecognize` stream cleanly at `270s` (on a silence gap after `240s`) to stay clear of GCP's hard `300s` stream timeout.
