# CallShield VN

Real-time Vietnamese scam-call detection, warning, and interactive Self-Test platform built with Next.js, Node.js, LangGraph, Gemini, and Google Cloud Speech.

## Overview

CallShield VN helps users recognize and respond to phone scam tactics (such as police/authority impersonation, emergency pressure, and OTP/account-takeover requests) through:

- **Public Product Gateway (`/`)**: Entry point presenting the experience modes and protection workflow.
- **Interactive Self-Test (`/self-test`)**: Eight Vietnamese scam and control scenarios powered by an interactive Gemini caller voiced via Google TTS, live microphone streaming to Google Cloud Speech-to-Text v2 (`vi-VN`), a 5-node LangGraph protection workflow (`extract` → `validate` → `reduce_state` → `evaluate_policy` → `present_knowledge`), and private WebSocket updates.
- **Bounded Investigation**: Secondary LangGraph workflow that retrieves curated Vietnamese scam knowledge and official verification routes (`docs/04_vietnam_scam_knowledge_base.json`) with strict approval and citation gates.
- **Engine Diagnostics (`/engine-test`) & Live Test (`/live`)**: Diagnostic tooling for audio/transcript traces and two-device live session flows.

## Repository Structure

```text
├── backend/       # Node.js + TypeScript Self-Test server, LangGraph AI core, STT/TTS & tests
├── frontend/      # Next.js App Router, React 19, Tailwind CSS 4 UI, unit & Playwright E2E tests
├── docs/          # Unified documentation, specs, knowledge base, research, reviews & plans
├── compose.yaml   # Docker Compose setup for frontend (port 3000) and backend (port 4000)
└── .env.example   # Environment variable template
```

## Quick Start

### Prerequisites

- **Node.js** `22.12+` (22.x) or `24.x`
- **pnpm** `11.25.0` (via Corepack: `corepack pnpm@11.25.0 ...`)
- A **Gemini Developer API key** (`GEMINI_API_KEY`) or Google Cloud Vertex AI + ADC credentials (`GOOGLE_CLOUD_PROJECT`) for voice/STT

### 1. Configure Environment

```powershell
Copy-Item .env.example .env
# Edit .env and set GEMINI_API_KEY (and GOOGLE_CLOUD_PROJECT if using Google Speech / Vertex AI)
```

### 2. Run Locally (Two Terminals)

**Backend** (from repository root):

```powershell
npm --prefix backend ci
npm --prefix backend run dev
```

**Frontend** (from repository root):

```powershell
corepack pnpm@11.25.0 --dir frontend install --frozen-lockfile
corepack pnpm@11.25.0 --dir frontend dev
```

Open [http://localhost:3000](http://localhost:3000) (or [http://localhost:3000/self-test](http://localhost:3000/self-test)).

### 3. Run with Docker Compose

```powershell
docker compose up --build
```

For local Windows Google ADC credentials with Docker Desktop, see [backend/README.md](backend/README.md#deploy).

## Testing & Verification

- **Backend**:
  ```powershell
  npm --prefix backend test
  ```
- **Frontend**:
  ```powershell
  corepack pnpm@11.25.0 --dir frontend typecheck
  corepack pnpm@11.25.0 --dir frontend lint
  corepack pnpm@11.25.0 --dir frontend test
  ```
- **Cross-package contract tests** (after building `backend/`):
  ```powershell
  corepack pnpm@11.25.0 --dir frontend exec vitest run --config vitest.contract.config.ts
  ```

See [.github/workflows/ci.yml](.github/workflows/ci.yml) for the full CI pipeline.

## Documentation

All project documentation is centralized under [`docs/`](docs/):

| Area | Location | Highlights |
| --- | --- | --- |
| **Canonical Knowledge Base** | [`docs/04_vietnam_scam_knowledge_base.json`](docs/04_vietnam_scam_knowledge_base.json) | Curated Vietnamese scam families, claims, tactics, and verification routes |
| **Frontend & Product Specs** | [`docs/frontend/`](docs/frontend/) | [Technical Architecture](docs/frontend/01_technical_architecture.md), [Use Cases](docs/frontend/02_use_cases.md), [Scam Taxonomy](docs/frontend/03_scam_taxonomy.md), [Frontend Source of Truth](docs/frontend/05_frontend.md), [Feasibility Reports](docs/frontend/feasibility/) |
| **Backend Docs** | [`docs/backend/`](docs/backend/) | [Engine Test Guide](docs/backend/ENGINE_TEST.md), [Progress](docs/backend/PROGRESS.md), [Verification](docs/backend/verification/README.md) |
| **Research & Reviews** | [`docs/research/`](docs/research/), [`docs/reviews/`](docs/reviews/) | [Agent Flow Review & Upgrade](docs/research/agent-flow-review-and-upgrade.md), [Knowledge Source Review](docs/research/knowledge-source-review.md), [Enhanced Protection Handoff](docs/reviews/enhanced-protection-mvp-handoff.md) |
| **POC & Plans** | [`docs/poc/`](docs/poc/), [`docs/superpowers/plans/`](docs/superpowers/plans/) | [UC01 AI & Realtime POC Spec](docs/poc/UC01%20AI%20%26%20Realtime%20Feasibility%20POC%20Specification.md) and implementation plans |
| **Package Guides** | [`backend/README.md`](backend/README.md), [`frontend/README.md`](frontend/README.md) | Detailed runtime, admission limits, environment flags, and deployment setup |
