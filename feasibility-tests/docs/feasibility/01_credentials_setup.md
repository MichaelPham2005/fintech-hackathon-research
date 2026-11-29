# 01 — Credential Audit & Step-by-Step Setup Guide

**Audit Date:** 2026-11-29  
**Workspace:** `c:\LEARNING\Momo`  
**Security Rule:** Never paste API keys, tokens, or service account JSON contents into chat or commit them to Git. Configure them locally in `c:\LEARNING\Momo\.env` or OS/ADC storage. `.gitignore` has been configured and verified to exclude `.env`, `*.key`, `*credentials*.json`, and `*service-account*.json`.

---

## 1. Current Local Environment Audit (Non-Destructive)

We inspected environment variable presence (without printing values) and tested authentication endpoints safely:

| Credential / Tool | Observed State on Machine | Verification Result | Impact on Experiments |
|---|---|---|---|
| `GEMINI_API_KEY` | Present in User/Process env (39 chars) | **FAILED (`HTTP 400 API_KEY_INVALID`)** from `generativelanguage.googleapis.com` | Blocks live Gemini LLM benchmarks (Phase 2, Phase 4 B/C/D) and Gemini Live STT-B (Phase 3) until replaced with an active AI Studio key. |
| `gcloud` CLI & ADC (`%APPDATA%\gcloud\application_default_credentials.json`) | Missing (`gcloud` not on PATH; ADC file absent) | Not authenticated | Blocks live Google Cloud Speech-to-Text v2 streaming (`STT-A` in Phase 3 & Phase 5). |
| `GOOGLE_CLOUD_PROJECT` / `GOOGLE_APPLICATION_CREDENTIALS` | Unset (`False`) | Not configured | Required alongside ADC for Google Cloud STT v2 (`projects/{project}/locations/{loc}/recognizers/_`). |
| `LIVEKIT_URL` / `LIVEKIT_API_KEY` / `LIVEKIT_API_SECRET` | Unset (`False`) | Not configured | Blocks live two-device LiveKit Cloud SFU connection in Phase 6 (local consent/audio-routing harness still runs). |
| `DEEPGRAM_API_KEY` (Optional STT-C) | Unset (`False`) | Not configured | Optional fallback only if Google STT fails acceptance criteria. |
| Node.js / npm / Python / FFmpeg | Node `v24.18.0`, npm `11.16.0`, Python `3.9.1`, FFmpeg `8.1.1` | **PASS** | Ready for TypeScript benchmarks and PCM16 WAV streaming generation. |

> **Important Distinction — AI Studio API Key vs. Google Cloud Speech-to-Text Auth:**  
> A **Google AI Studio API key (`GEMINI_API_KEY`)** authenticates requests to the **Gemini Developer API** (`generativelanguage.googleapis.com`, including Gemini Flash-Lite/Flash and Gemini Live API). It **cannot** authenticate **Google Cloud Speech-to-Text v2** (`speech.googleapis.com`), which is a Google Cloud Platform (GCP) enterprise API requiring **OAuth2 / Application Default Credentials (ADC)** and an active billing-enabled GCP project ID (`GOOGLE_CLOUD_PROJECT`). They are **not interchangeable**.

---

## 2. Step-by-Step Setup Instructions for Missing / Invalid Credentials

First, create your local `.env` file from the template:

```powershell
Copy-Item c:\LEARNING\Momo\.env.example c:\LEARNING\Momo\.env
```

---

### Credential 1: Gemini Developer API Key (Google AI Studio) — **Required for Phases 2, 3 (STT-B), 4, 5**

*(Note: Your existing Windows User environment variable `GEMINI_API_KEY` returned `API_KEY_INVALID`—it may have been revoked, deleted, or truncated. Note that if `GEMINI_API_KEY` is set in Windows User Environment Variables, check whether your `.env` loader overrides it—our `check_credentials.ts` uses `dotenv.config({ override: true })` so `.env` takes precedence!)*

1. **Official Console URL:** `https://aistudio.google.com/apikey`
2. **Project / Service to Create or Enable:** Sign in with an adult (18+) Google account. Google AI Studio automatically provisions or links a Google Cloud project with the **Generative Language API** (`generativelanguage.googleapis.com`) enabled.
3. **Is Billing Required?**
   - **No** for initial **synthetic-only** feasibility smoke tests (Free Tier is available).
   - **Yes (Pay-as-you-go Tier 1)** if you need higher RPM quotas for full concurrent benchmarks or require prompts **not** to be used for Google model training/human review. Do **not** enable billing unless you approve paid usage; our full benchmark suite (`smoke` + `eval` + `arch`) is estimated at **< $0.15 USD total** on Flash-Lite/Flash.
4. **Exact Buttons / Settings to Select:**
   - Open `https://aistudio.google.com/apikey`.
   - Click **"Create API key"** (top-right blue button).
   - Choose **"Create API key in new project"** (or select your dedicated `callshield-vn-feasibility` project).
   - Click **"Copy"** on the generated key.
5. **How to Authenticate Locally:** Open `c:\LEARNING\Momo\.env` in your local editor (do **not** paste into chat).
6. **Environment Variable Required:**
   ```ini
   GEMINI_API_KEY=AIzaSy...
   GEMINI_ACCOUNT_TIER=unpaid_synthetic_only
   ```
   *(Also consider updating or removing the stale Windows User env var via PowerShell: `[Environment]::SetEnvironmentVariable('GEMINI_API_KEY', $null, 'User')` so other terminals don't pick up the dead key.)*
7. **How to Verify Authentication Works:**
   ```powershell
   npm run check:creds
   ```
   Verify it outputs `GEMINI_API: PASS` and lists live discovered models without printing your key.
8. **Potential Charges & Free-Tier Limitations:**
   - **Free Tier:** $0 cost, tighter RPM/RPD limits (typically ~10–15 RPM depending on model), **prompts/audio may be used by Google for product improvement and human review**—strictly synthetic, fictional data only!
   - **Paid Tier 1:** `gemini-3.1-flash-lite` is $0.25 / 1M input tokens & $1.50 / 1M output tokens; `gemini-3.5-flash-lite` is $0.30 / 1M input & $2.50 / 1M output; `gemini-3.6-flash` / `gemini-3.8-flash` is ~$0.75 / 1M input & $3.75 / 1M output. Prompts are **not** used for model training.

---

### Credential 2: Google Cloud Project + Speech-to-Text v2 + Application Default Credentials (ADC) — **Required for Phase 3 (STT-A) & Phase 5**

We strongly prefer **Application Default Credentials (ADC)** via the `gcloud` CLI over downloading long-lived service account JSON keys.

1. **Official Console URLs:**
   - Project & Billing: `https://console.cloud.google.com/projectcreate`
   - Enable Speech-to-Text API: `https://console.cloud.google.com/apis/library/speech.googleapis.com`
   - Install Google Cloud SDK (`gcloud`): `https://cloud.google.com/sdk/docs/install`
2. **Project / Service to Create or Enable:**
   - Create or select a Google Cloud project (e.g., `callshield-vn-stt`). Note the **Project ID** (not just the display name).
   - Enable **Cloud Speech-to-Text API** (`speech.googleapis.com`).
3. **Is Billing Required?**
   - **Yes.** Google Cloud Speech-to-Text requires an active Cloud Billing account linked to the GCP project (new GCP accounts typically include $300 free trial credits, and Speech-to-Text v1/v2 has a monthly free allowance or $0.016/min rate).
4. **Exact Buttons / Settings to Select:**
   - At `https://console.cloud.google.com/apis/library/speech.googleapis.com`, ensure your project is selected in the top bar, then click **"Enable"**.
   - In Speech-to-Text Console (`https://console.cloud.google.com/speech`), verify **Data Logging** remains **OFF / Disabled** (default) so audio is not logged for Google model training.
5. **How to Authenticate Locally (ADC — Recommended):**
   - Install Google Cloud CLI on Windows (or via winget: `winget install Google.CloudSDK`), restart PowerShell, and run:
     ```powershell
     gcloud init
     gcloud auth application-default login
     gcloud auth application-default set-quota-project YOUR_PROJECT_ID
     ```
   - A browser window opens; sign in and click **"Allow"**. This writes short-lived refreshable user credentials to `%APPDATA%\gcloud\application_default_credentials.json` outside the repository.
6. **Environment Variables Required in `.env`:**
   ```ini
   GOOGLE_CLOUD_PROJECT=your-gcp-project-id
   GOOGLE_CLOUD_STT_LOCATION=asia-southeast1
   GOOGLE_CLOUD_STT_RECOGNIZER=_
   ```
   *(Leave `GOOGLE_APPLICATION_CREDENTIALS` unset so `@google-cloud/speech` automatically uses ADC.)*
7. **How to Verify Authentication Works:**
   ```powershell
   npm run check:creds
   ```
8. **Potential Charges & Limitations:**
   - Standard V2 streaming (`StreamingRecognize`) costs **$0.016 per minute** (rounded to the nearest 1 second). Our 14-clip audio benchmark totals ~3.5 minutes of audio (~**$0.06 USD** per run).
   - Hard streaming limit: **5 minutes (300s) maximum per open stream**—longer calls require endless-stream reconnection.

---

### Credential 3: LiveKit Cloud — **Required ONLY for Phase 6 (Live Two-Participant WebRTC Spike)**

1. **Official Console URL:** `https://cloud.livekit.io/`
2. **Project / Service to Create:** Create a free LiveKit Cloud account and create a project (e.g., `callshield-vn-spike`) on the **Build (Free)** plan.
3. **Is Billing Required?** **No.** LiveKit's **Build** plan is $0/month with **no credit card required** (hard cap, no surprise overages).
4. **Exact Buttons / Settings to Select:**
   - Sign in at `https://cloud.livekit.io/`.
   - Navigate to **Settings → Keys** in the left sidebar.
   - Click **"+ Add New Key"**, enter description `local-feasibility-spike`, and click **"Generate"**.
   - Copy the **WebSocket URL** (`wss://...livekit.cloud`), **API Key**, and **API Secret**.
   - Ensure **Egress / Auto-Recording** is **NOT** enabled on the project.
5. **How to Authenticate Locally:** Add the three values to `c:\LEARNING\Momo\.env`.
6. **Environment Variables Required in `.env`:**
   ```ini
   LIVEKIT_URL=wss://your-project.livekit.cloud
   LIVEKIT_API_KEY=APIxxxxxxxx
   LIVEKIT_API_SECRET=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
   ```
7. **How to Verify Authentication Works:**
   ```powershell
   npm run check:creds
   ```
8. **Potential Charges & Free-Tier Limitations:**
   - Free **Build** plan includes **5,000 WebRTC participant minutes/month**, **50 GB egress bandwidth**, and up to **100 concurrent connections** with a hard cap ($0 overage risk).

---

## 3. Commands to Run After Configuring Credentials

Once you update `c:\LEARNING\Momo\.env`, execute the live benchmarks in sequence:

```powershell
# 1. Verify credentials & discover live account models
npm run check:creds

# 2. Run Phase 2 Gemini smoke test first (~10 cases, <$0.01)
npm run bench:llm:smoke

# 3. Run Phase 2 expanded LLM & C01-C05 context comparison (~$0.08-$0.12)
npm run bench:llm:full

# 4. Run Phase 3 real-time streaming STT benchmark (Google STT v2 + Gemini Live)
npm run bench:stt

# 5. Run Phase 4 workflow architecture comparison (Arch A, B, C, D + triggers)
npm run bench:arch

# 6. Run Phase 5 end-to-end streaming audio -> warning latency & robustness spike
npm run bench:e2e

# 7. Run Phase 6 WebRTC & eyes-free intervention test server (opens http://localhost:3400)
npm run bench:webrtc

# 8. Regenerate all summary tables & consolidated metrics
npm run report:generate
```
