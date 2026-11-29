# CallShield VN — Provider & Latency Feasibility Suite

Executable technical feasibility benchmarks, synthetic Vietnamese evaluation datasets, real-time PCM16 audio streaming harnesses, deterministic evidence/policy engines, and architectural validation reports for **CallShield VN** (MoMo Tech Contest 2026).

- **Quick Summary of Everything Tested & Measured:** [`TEST_SUMMARY.md`](TEST_SUMMARY.md)
- **Authoritative Product Specification:** [`../docs/02_core_use_cases_v2.1.md`](../docs/02_core_use_cases_v2.1.md)
- **Proposed Architecture Under Test:** [`../docs/05_mvp_technical_architecture_v1.1.md`](../docs/05_mvp_technical_architecture_v1.1.md)
- **Consolidated Final Feasibility Report:** [`docs/feasibility/10_final_architecture_decision.md`](docs/feasibility/10_final_architecture_decision.md)
- **Step-by-Step Credential Setup Guide:** [`docs/feasibility/01_credentials_setup.md`](docs/feasibility/01_credentials_setup.md)

---

## Repository Structure

```text
benchmarks/
  common/         # Canonical Zod contracts, KB v2.1 compiler, PII redactor, quote validator, policy engine
  llm/            # Phase 2: Gemini Flash-Lite / Flash latency, thinkingLevel & C01-C05 context runner
  stt/            # Phase 3: Real-time 1.0x frame-paced streaming STT (GCP STT v2, Gemini Live, Deepgram)
  architecture/   # Phase 4: Arch A/B/C/D comparison, Single-Writer state reducer & scheduler simulator
  e2e/            # Phase 5: Monotonic T0->T3 streaming pipeline + 11-scenario failure/robustness suite
  webrtc/         # Phase 6: SU01 two-party consent server, scoped LiveKit JWTs & eyes-free WebAudio test UI
datasets/
  feasibility/    # 10-case smoke set, dataset generator & anti-leakage manifest
  dev/            # 40-case development partition (8 per SC01-SC05)
  eval/           # 60-case frozen held-out text partition (12 per SC01-SC05)
  audio/          # 12 real 16kHz mono PCM16 Vietnamese WAV clips + 3 local alert cues + manifest
prompts/
  feasibility/    # Compact untrusted-input extraction prompt & strict JSON schema (v1.0)
tests/
  feasibility/    # Automated Vitest verification suite (contracts, KB migration, security, robustness)
reports/
  feasibility/
    raw/          # Machine-readable JSON outputs from every benchmark runner
    summaries/    # Consolidated JSON, CSV cost projections, and markdown summary
docs/
  docs/           # Untouched source-of-truth product, taxonomy, KB, and architecture specs
  feasibility/    # Reports 00 through 10 covering every phase, cost model, and Go/No-Go decision
```

---

## Quick Start & Reproducible Commands

### 1. Install Dependencies
Requires **Node.js >= 20** (`v24.18.0` verified), **Python >= 3.9**, and **FFmpeg** (only if regenerating WAV audio).

```powershell
npm install
```

### 2. Configure Local Credentials (Never Commit `.env`)
Copy `.env.example` to `.env` and follow [`docs/feasibility/01_credentials_setup.md`](docs/feasibility/01_credentials_setup.md):

```powershell
Copy-Item .env.example .env
npm run check:creds
```

### 3. Run Automated Unit, Security & Robustness Tests (Works Offline)
```powershell
npm test
npm run typecheck
```

### 4. Regenerate Synthetic Datasets & 16kHz PCM16 Vietnamese Audio Fixtures (Optional)
```powershell
npm run data:generate
npm run audio:generate
```

### 5. Execute Feasibility Benchmarks

```powershell
# Phase 2 — LLM Smoke Test (10 cases) & Full Frozen Eval + C01..C05 Context Comparison (60 cases)
npm run bench:llm:smoke
npm run bench:llm:full

# Phase 3 — Real-Time 1.0x Frame-Paced Streaming Vietnamese STT Benchmark
npm run bench:stt

# Phase 4 — Workflow Architecture (Arch A/B/C/D) & Invocation Scheduler Comparison
npm run bench:arch

# Phase 5 — Minimal End-to-End Pipeline (T0 -> T1 -> T2 -> T3) & 11 Failure/Robustness Tests
npm run bench:e2e

# Phase 6 — WebRTC Consent Control Plane & Local Eyes-Free Audio Test Server (http://localhost:3400)
npm run bench:webrtc

# Regenerate Consolidated JSON / CSV / Markdown Reports
npm run report:generate
```

---

## Honesty & Privacy Guardrails
- **Synthetic Data Only:** All 110 text dialogues and 12 WAV recordings are synthetic, fictional, defensive fixtures (`synthetic: true`). Real customer conversations must never be sent to unpaid cloud tiers.
- **Zero Fabricated Metrics:** When an external credential is missing or invalid, benchmark runners execute all local deterministic timing/validation tests and explicitly record `BLOCKED_*` for the cloud leg rather than inventing provider latencies or WERs.
