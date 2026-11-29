# 09 — Cost, Quota & Scalability Analysis

**Date:** 2026-11-29  
**Machine-Readable Projections:** `reports/feasibility/summaries/cost_projections.csv` and `consolidated_metrics.json`

---

## 1. Verified 2026 Provider Unit Pricing Used

| Service | Provider & Tier | Verified Unit Rate | Basis / Notes |
|---|---|---|---|
| **Streaming STT (Primary)** | Google Cloud STT v2 (`chirp_2` / `chirp_3`, `asia-southeast1`) | **$0.016 / min / track** | Rounded to nearest 1s. Two separate participant tracks (`PROTECTED_USER` + `REMOTE_PARTICIPANT`) = **$0.032 / protected call minute**. |
| **Streaming STT (Alternative)** | Deepgram Nova-3 (`vi` streaming) | **$0.0077 / min / track** | Billed per second (~$0.0048–$0.0077/min); two tracks = **$0.0154 / protected call minute** ($200 free starter credit). |
| **LLM Fast Path** | Gemini 3.5 Flash-Lite (Paid Tier 1) | **$0.30 / 1M in**, **$2.50 / 1M out** | `Gemini 3.1 Flash-Lite` is even lower ($0.25 / $1.50 per 1M). Prompt caching drops repeated taxonomy/system prefix by up to 90% ($0.03/1M). |
| **LLM Deep Path (Optional)** | Gemini 3.6 / 3.8 Flash (Intro 2026) | **$0.75 / 1M in**, **$3.75 / 1M out** | Scheduled to step to $1.50 / $7.50 in Jan 2027. |
| **WebRTC Media Transport** | LiveKit Cloud (`Build` Free Tier) | **$0.00 / min** (up to 5,000 participant-mins/mo) | Hard cap ($0 overage risk). Paid `Ship` tier is ~$0.004 / participant-min (~$0.012/min for 2 users + 1 subscribe-only worker). |
| **Backend Compute** | Single persistent Docker container (2 vCPU, 2 GB RAM, Singapore) | ~$12–$20 / month flat | Holds WebSocket control plane + ephemeral per-call RAM state (`< 2 MB` per active call). |

---

## 2. Per-Call & Multi-Call Cost Breakdown (Uncached Conservative Upper Bound)

Using our measured `C02` prompt size (**1,660 input tokens** including system instructions + compiled taxonomy + compact state, **~110 output tokens** with `minimal` thinking) at **8 Hybrid-scheduled inferences/minute** for Single-Agent (`Arch C`), plus **2 Deep inferences/minute** (**2,680 input tokens**, **160 output tokens**) for Dual-Path (`Arch D`):

| Scenario | Call Duration | Concurrent Calls | Architecture | STT Cost (2 tracks, GCP v2) | LLM Cost (Uncached) | LiveKit (`Build` Tier) | Total Estimated Cost (USD) |
|---|---:|---:|---|---:|---:|---:|---:|
| **1-Minute Protected Call** | 1 min | 1 | **Single Stateful (`Arch C`)** | $0.03200 | $0.00618 | $0.00 | **$0.03818** (~970 VND) |
| **1-Minute Protected Call** | 1 min | 1 | Dual-Path (`Arch D`) | $0.03200 | $0.01140 | $0.00 | **$0.04340** (~1,100 VND) |
| **5-Minute Protected Call** | 5 min | 1 | **Single Stateful (`Arch C`)** | $0.16000 | $0.03092 | $0.00 | **$0.19092** (~4,850 VND) |
| **5-Minute Protected Call** | 5 min | 1 | Dual-Path (`Arch D`) | $0.16000 | $0.05702 | $0.00 | **$0.21702** (~5,510 VND) |
| **10-Minute Protected Call** | 10 min | 1 | **Single Stateful (`Arch C`)** | $0.32000 | $0.06184 | $0.00 | **$0.38184** (~9,700 VND) |
| **10-Minute Protected Call** | 10 min | 1 | Dual-Path (`Arch D`) | $0.32000 | $0.11404 | $0.00 | **$0.43404** (~11,020 VND) |
| **10 Simultaneous 5-Min Calls** | 5 min | 10 | **Single Stateful (`Arch C`)** | $1.60000 | $0.30920 | $0.00 | **$1.90920** |
| **10 Simultaneous 5-Min Calls** | 5 min | 10 | Dual-Path (`Arch D`) | $1.60000 | $0.57020 | $0.00 | **$2.17020** |

### Critical Cost Discovery: **STT Dominates Unit Economics (83.8% of Cost)**
- In Single-Agent Architecture C, **Google Cloud STT v2 accounts for 83.8% ($0.032/min)** of total variable cost, whereas **Gemini 3.5 Flash-Lite accounts for only 16.2% ($0.0062/min)**—and drops to **~$0.003/min** when implicit/explicit prefix caching hits on the static `SYSTEM_PROMPT + TAXONOMY` header!
- **Cost Optimization Lever:** In a 1-on-1 call where `PROTECTED_USER` is the potential victim, streaming `REMOTE_PARTICIPANT` continuously while gating `PROTECTED_USER` STT via client/server VAD (transcribing only active speech bursts, ~25% duty cycle) cuts STT minutes by **~37%**, reducing total cost from **$0.038/min to ~$0.026/min** (or **~$0.016/min** if Deepgram Nova-3 is used).

---

## 3. Quota & Rate-Limit Feasibility for Public Judge Demonstration

1. **Gemini Developer API Rate Limits:**
   - **Free Tier (`unpaid`):** Typically capped around **10–15 RPM** and **250–1,000 RPD**. A single live call firing 8 RPM leaves almost zero headroom for **2–3 judges testing concurrently** (`16–24 RPM` → immediate `HTTP 429`!). Furthermore, Unpaid Tier allows Google human review/training on submitted prompts.
   - **Paid Tier 1 (Billing linked, $250 monthly cap):** Unlocks **1,000–4,000 RPM** on Flash-Lite models, disables training on prompts, and costs **under $2.00 total** for 50 five-minute judge demo calls!
   - **Verdict:** **Upgrade the dedicated demo project to Gemini Paid Tier 1** before live judging, with hard per-room concurrency caps (`max 5 concurrent protected rooms`) and per-session call duration limits (`10 minutes`).
2. **LiveKit Cloud Free `Build` Plan Sufficiency:**
   - Each protected call connects 3 participants (`Protected User` + `Remote Participant` + `Subscribe-Only AI Worker`) = **3 participant-minutes per call minute**.
   - `5,000 free participant-minutes / 3 = ~1,666 minutes (~27.7 hours)` of live protected calls per month, up to 33 simultaneous 3-member rooms (`100 connections`). **100% sufficient for hackathon development and public judge testing at $0 cost.**
