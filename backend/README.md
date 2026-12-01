# Run the single-browser CallShield Self-Test

For a separate page focused on microphone, actual transcripts, model findings and local call traces, open `/engine-test`. See [the engine test guide](ENGINE_TEST.md).

Open `/self-test/police-impersonation` for a fictional escalation or `/self-test/otp-negation` for a safety reminder. Give consent, then press the phone's call button. The caller clips play automatically while the microphone streams to Google STT. Gemini receives newly available transcript evidence on the shared four-second cadence. The same browser receives findings, supporting quotes and policy decisions over a private WebSocket.

The merged UI keeps warnings and the final summary inside the phone, with transcript, evidence and AI details in the outer panels. Hang-up releases capture and completes the report. Calling again creates a fresh owned backend session. Microphone and speaker buttons affect actual audio. Use headphones and fictional replies. In real mode, scenarios without backend scripts are disabled. The diagnostic `/engine-test` page retains its manual text controls and configurable continuous controls.

## Local startup

Use Node 22.12+ (22.x) or 24.x. Put the Gemini Developer API key in `backend/.env`, using `.env.example` as a template. The example and Compose deployment select the tested `gemini-3.5-flash-lite` with Compact v2.1. The standalone Node entry point retains the existing 3.1 adapter default when `GEMINI_MODEL` is omitted. Environment variables already set in the shell take priority over env-file values. Actual analyses consume provider quota.

From the repository root, run this in one terminal:

```powershell
if (!(Test-Path backend/.env)) { Copy-Item backend/.env.example backend/.env }
# Set GEMINI_API_KEY in backend/.env before proceeding.
npm --prefix backend ci
npm --prefix backend run dev
```

In a second terminal:

```powershell
$env:NEXT_PUBLIC_DEFAULT_EXECUTION_MODE = 'replay_real_pipeline'
$env:NEXT_PUBLIC_ENABLE_LIVE_TEST = 'false'
$env:NEXT_PUBLIC_API_BASE_URL = 'http://localhost:4000'
$env:NEXT_PUBLIC_WS_BASE_URL = 'ws://localhost:4000'
pnpm --dir frontend install --frozen-lockfile
pnpm --dir frontend dev
```

Open **http://localhost:3000/self-test**. The launch checkbox authorizes the run. The microphone also requires browser permission. One press sends at most 20 seconds of mono, 16 kHz PCM on release. Google Cloud Speech v2 uses global/long and vi-VN. Enable the Speech API in the intended project, configure Application Default Credentials with recognition access, and set `GOOGLE_CLOUD_PROJECT` on the backend to enable voice. For local ADC use `gcloud auth application-default login` and `gcloud auth application-default set-quota-project YOUR_PROJECT_ID`. Typed replies work with a Gemini key alone. [Speech recognition method and permission](https://cloud.google.com/speech-to-text/v2/docs/reference/rest/v2/projects.locations.recognizers/recognize)

## Deploy

Build the services independently from the `frontend/` and `backend/` directories. For a local production build, set the key in the environment or the ignored backend env file, then run from the repository root:

```powershell
docker compose --env-file backend/.env up --build
```

The Compose ports bind to loopback. The browser connects to the frontend at localhost:3000 and to the result socket at localhost:4000. Next sends HTTP commands to the backend using `CALLSHIELD_INTERNAL_API_URL`. On your host, set `NEXT_PUBLIC_API_BASE_URL=https://api.example.com` and `NEXT_PUBLIC_WS_BASE_URL=wss://api.example.com` **before building the frontend**. Set backend `FRONTEND_ORIGIN` to the exact public frontend origin. Configure TLS and WebSocket upgrades on the API ingress. Deploy the Next.js server (server actions and HttpOnly cookies are required), and run one long-lived backend replica. Put credentials in backend runtime secrets. Supply Google ADC through workload identity or a read-only credential mount inside the backend container; host ADC is not automatically available inside Docker.

Runs expire after 30 minutes by default. Backend restarts invalidate runs. Finishing keeps a temporary owner-only report available until expiry; stopping and deleting a run invalidates access and removes private state. Limit public access to the intended testers and configure provider quotas for the deployment. The service accepts anonymous Self-Test creation and uses in-memory limits per process.

To use local Windows ADC for voice through Docker Desktop, set the intended Google project in `backend/.env` and use the optional read-only mount:

```powershell
$env:CALLSHIELD_ADC_FILE = (Resolve-Path "$env:APPDATA/gcloud/application_default_credentials.json").Path
docker compose --env-file backend/.env -f compose.yaml -f compose.local-adc.yaml up --build
```

## Wire contract

```mermaid
flowchart TD
    A[Browser grants Self-Test consent] --> B[Private run and fixed caller script]
    B --> C[Release next caller line]
    B --> D[Protected user reply]
    D --> E{Typed or spoken}
    E -->|Typed| F[Authorized transcript]
    E -->|Spoken| G[Bounded microphone upload]
    G --> H[Google Speech v2 global long vi-VN]
    H --> F
    C --> F
    F --> I[Deadline scheduler]
    I --> J[Gemini Compact v2.1 with recent transcript and validated state]
    J --> K[Validate findings and supporting evidence]
    K --> L[Single-writer state and deterministic risk policy]
    L --> M[Private WebSocket event]
    M --> N[Warning, explanation and temporary report]
    I -->|Timeout or provider failure| O[Degraded protection status]
    O --> M
    A --> P[Withdraw consent]
    P --> Q[Cancel work and delete run state]
```

| Operation | Request and response |
|---|---|
| `POST /v1/self-test/runs` | Send supported scenario ID, a random UUID idempotency key, and `consentAccepted: true`. Returns the initial run and a private access token. Treat the creation key as a credential too. |
| `POST /v1/self-test/runs/:id/turns` | Send `{type:"advance",commandId}`, `{type:"text",text,commandId}`, or a lifecycle command. HTTP 202 acknowledges the turn; the policy arrives asynchronously. The server owns speaker identity and script order. |
| `POST /v1/self-test/runs/:id/audio` | Send raw little-endian PCM with `Content-Type: application/octet-stream` and a UUID `Idempotency-Key`. STT failures permit typed retry. |
| `POST /v1/self-test/runs/:id/continuous` | Send `{type:"start",intervalMs:4000,diagnostics:false}` to start continuous analysis, or `{type:"stop"}` to finish and flush. Allowed intervals are 3000, 4000, 5000 and 8000 ms. Stop retains the report. |
| `POST /v1/self-test/runs/:id/ticket` | Issue a single-use, 30-second socket ticket. Connect to `/v1/self-test/events` and send `{"ticket":"…"}` as the first frame. The server sends an authoritative snapshot before subsequent events. |
| `POST /v1/self-test/runs/:id/ticket` with `{channel:"audio"}` | Reserve the single audio publisher. Authenticate on the same socket path, wait for the snapshot, then send binary 1280-byte PCM frames while the run is continuous. Event tickets accept an empty request or `{channel:"events"}`. |
| `GET /v1/self-test/runs/:id/traces` | Read up to 64 owner-private model-call traces. Detailed formatted diagnostic JSON requires explicit opt-in when starting continuous mode. |
| `GET /v1/self-test/runs/:id` | Returns an authorized `run.snapshot` event. |
| `POST /v1/self-test/runs/:id/stop` | Cancel processing and purge the run. Returns 204. |
| `GET /healthz` | Process liveness. Provider execution is verified separately. |

All run-specific HTTP endpoints require bearer authorization. The Next server keeps the credential in a per-run HttpOnly cookie; browser JavaScript receives a one-use socket ticket. The wire envelope uses `runId`, `epoch`, `stateVersion`, `eventId`, and `at`. The server sends normalized transcript → evidence → observation → policy using the existing Self-Test event contract. A provider timeout produces a degraded state. The model never sees scenario titles, future lines or expected severity.

## Verification

```powershell
npm --prefix backend test
npm --prefix backend run typecheck
npm --prefix feasibility-tests ci
npm --prefix feasibility-tests test
pnpm --dir frontend test
pnpm --dir frontend exec vitest run --config vitest.contract.config.ts
pnpm --dir frontend typecheck
pnpm --dir frontend lint
pnpm --dir frontend format:check
pnpm --dir frontend build
```

Install both the backend and feasibility dependencies before running the historical tests. Feasibility import paths re-export the implementation in `backend/src/ai-core/`. The deployable KB is a packaged copy of the canonical frontend document; the asset test checks byte equality.

For the provider-independent browser check, start the replay-enabled frontend with port 4000 free. The harness starts its own test backend on that port and exercises Chromium's synthetic microphone. When the frontend runs in a container, set its internal API URL to the host test backend. Run:

```powershell
pnpm --dir frontend exec playwright install chromium
node frontend/tests/self-test-browser.mjs
```

This check exercises real HTTP, WebSockets, audio capture/encoding, the production reducer and the result page with injected semantic and speech providers. Physical microphone routes, public TLS ingress and population-level detection quality need separate verification.

To reproduce the optional live comparison, keep the same frontend running, release port 4000, and use the following command. It caps the trial at five Gemini requests and one STT upload of synthetic audio. Set `SELF_TEST_REPORT` to a new file path to capture the source hashes, timings and outcomes. [Measured results](verification/README.md)

```powershell
node --env-file=backend/.env frontend/tests/self-test-provider-smoke.mjs --live-google
```
