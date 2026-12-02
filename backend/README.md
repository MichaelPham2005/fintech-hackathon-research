# Run the CallShield Self-Test

The judge-facing application flow is `/self-test` and its Self-Test workspace. `/engine-test` is an internal diagnostic page for microphone, actual transcripts, model findings and local call traces; it is not required in the main application flow. See [the engine test guide](ENGINE_TEST.md).

Open `/self-test/police-impersonation` for a fictional escalation or `/self-test/otp-negation` for a safety reminder. Give consent, then press the phone's call button. The caller clips play automatically while the microphone streams to Google STT. Gemini receives newly available transcript evidence on the shared four-second cadence. The same browser receives findings, supporting quotes and policy decisions over a private WebSocket.

The merged UI keeps warnings and the final summary inside the phone, with transcript, evidence and AI details in the outer panels. Hang-up releases capture and completes the report. Calling again creates a fresh owned backend session. Microphone and speaker buttons affect actual audio. Use headphones and fictional replies. In real mode, scenarios without backend scripts are disabled. The diagnostic `/engine-test` page retains its manual text controls and configurable continuous controls.

An event-channel interruption displays a reconnecting state for up to 10 seconds without restarting microphone capture or replaying caller clips. Existing capture continues only while its separate audio channel remains usable. New caller turns wait for the event snapshot to reconnect. If recovery takes longer, capture stops and the UI reports an interruption; reconnecting later does not automatically restart it. Losing audio or run access still releases capture immediately. Hang-up remains available during event reconnection.

Each run has one controlling browser tab. Other owned tabs receive live transcript/report updates but cannot send turns, open audio, stop or delete that run. Each page generates a fresh controller UUID in memory (not a shared cookie or copied session storage). The backend enforces it on every mutation. Ownership survives a live controller socket and a 15-second disconnect grace; it is not reassigned while continuous analysis, an upload or finalization is in progress. After an abandoned controller becomes eligible for replacement, refresh the viewing tab to request control. A completed call requires a fresh run to start again. Separate judges should create separate runs.

Event tickets are independent, single-use and valid for 30 seconds; issuing one does not invalidate another tab's pending event ticket. A run permits up to four event sockets plus one audio publisher and eight outstanding tickets. Excess requests return explicit capacity errors. Caller `advance` commands include the expected zero-based script position, so simultaneous distinct command IDs for the same position cannot skip a line. Retrying an accepted command must reuse its ID and original position.

Continuous start is idempotent for the same interval/diagnostics configuration; conflicting options are rejected. Concurrent/repeated stops share one final flush and retain the same report. Capture stops immediately, while the UI waits for backend finalization; a one-second STT drain failure or timeout is logged and marked degraded rather than silently treated as complete recognition. Late activation/cleanup cannot reset a newer run's capture or clock. In manual mode, **Retry recording** resends the same in-memory PCM and command ID: transient STT failures may retry, but an accepted recording is never transcribed or appended twice. Failed IDs remain bound to the original PCM hash. PCM is wiped on acknowledgement, replacement, cancellation, navigation or loss of control; it is not persisted.

## Local startup

Use Node 22.12+ (22.x) or 24.x. Put the Gemini Developer API key in the repository-root `.env`, using `.env.example` as a template. The example and Compose deployment select the tested `gemini-3.5-flash-lite` with Compact v2.1. The standalone Node entry point retains the existing 3.1 adapter default when `GEMINI_MODEL` is omitted. Environment variables already set in the shell take priority over env-file values. Actual analyses consume provider quota.

For the existing Vertex AI path, set backend `GEMINI_PROVIDER=vertex`, `GOOGLE_CLOUD_PROJECT`, and the intended `GEMINI_VERTEX_MODEL` (defaults to `GEMINI_MODEL`). `GEMINI_VERTEX_LOCATION` defaults to `global`. This implementation authenticates Vertex through Google ADC/workload identity, not a Vertex API key pasted into `GEMINI_API_KEY`. Enable billing, the Vertex AI API and the required model permissions in that project. Set `GEMINI_FALLBACK_PROVIDER=none` to prevent automatic fallback to the Developer API if both providers are configured. Paid access is not unlimited capacity: Vertex and Speech can still return quota/capacity errors, including 429. The admission controls below bound local work, not provider requests/tokens per minute; real-provider multi-judge load testing is still needed.

From the repository root, run this in one terminal:

```powershell
if (!(Test-Path .env)) { Copy-Item .env.example .env }
# Set GEMINI_API_KEY in .env before proceeding.
npm --prefix backend ci
npm --prefix backend run dev
```

In a second terminal (reads the same root `.env` automatically), invoke the pinned pnpm version explicitly. Corepack selects its version before pnpm processes `--dir`, so running an unversioned command from the repository root may select an incompatible global default:

```powershell
corepack pnpm@11.25.0 --dir frontend install --frozen-lockfile
corepack pnpm@11.25.0 --dir frontend dev
```

Open **http://localhost:3000/self-test**. The launch checkbox authorizes the run. The microphone also requires browser permission. One press sends at most 20 seconds of mono, 16 kHz PCM on release. Google Cloud Speech v2 uses global/long and vi-VN. Enable the Speech API in the intended project, configure Application Default Credentials with recognition access, and set `GOOGLE_CLOUD_PROJECT` on the backend to enable voice. For local ADC use `gcloud auth application-default login` and `gcloud auth application-default set-quota-project YOUR_PROJECT_ID`. Typed replies work with a Gemini key alone. [Speech recognition method and permission](https://cloud.google.com/speech-to-text/v2/docs/reference/rest/v2/projects.locations.recognizers/recognize)

## Deploy

Build the services independently from the `frontend/` and `backend/` directories. For a local production build, set the key in the environment or the ignored root `.env` file, then run from the repository root:

```powershell
docker compose up --build
```

The Compose ports bind to loopback. The browser connects to the frontend at localhost:3000 and to the result socket at localhost:4000. Next sends HTTP commands to the backend using `CALLSHIELD_INTERNAL_API_URL`. On your host, set `NEXT_PUBLIC_API_BASE_URL=https://api.example.com` and `NEXT_PUBLIC_WS_BASE_URL=wss://api.example.com` **before building the frontend**. Set backend `FRONTEND_ORIGIN` to the exact public frontend origin. Configure TLS and WebSocket upgrades on the API ingress. Deploy the Next.js server (server actions and HttpOnly cookies are required), and run one long-lived backend replica. Put credentials in backend runtime secrets. Supply Google ADC through workload identity or a read-only credential mount inside the backend container; host ADC is not automatically available inside Docker.

Runs expire 30 minutes after creation by default. An unstarted run expires after 5 minutes, even if its event socket is connected. Up to 32 nonterminal runs (including unstarted reservations) can coexist. Completed and protection-stopped runs do not consume those active slots: up to 128 owner-only reports are retained separately, subject to the original expiry. When report capacity is reached, the oldest retained report is purged, not an active call. These defaults are controlled by `createSelfTestServer` options `maxRuns`, `maxRetainedRuns`, `readyTtlMs` and `ttlMs`. A separate bounded creation-key history can still reject excessive create/delete churn.

Backend restarts invalidate all runs. Explicitly deleting a run invalidates access and removes private state immediately. Limit public access to the intended testers and configure provider quotas for the deployment. The service accepts anonymous Self-Test creation and uses in-memory limits per process.

### Shared AI and Speech admission

The backend shares these limits across all Self-Test runs, including internal engine tests. Defaults target a small 2-3-judge demo, not a measured capacity guarantee. Set these **backend runtime environment variables** to tune them, or pass the corresponding `concurrency` options to `createSelfTestServer`:

| Environment variable | Option | Default |
| --- | --- | --- |
| `AI_MAX_CONCURRENT` | `aiMaxConcurrent` | 3 |
| `AI_MAX_QUEUED` | `aiMaxQueued` | 6 |
| `STT_MAX_STREAMS` | `sttMaxStreams` | 3 |
| `STT_MAX_UPLOADS` | `sttMaxUploads` | 2 |
| `CALLER_MAX_CONCURRENT` | `callerMaxConcurrent` | 3 |
| `TTS_MAX_CONCURRENT` | `ttsMaxConcurrent` | 3 |
| `PLAYBACK_MAX_CONCURRENT` | `playbackMaxConcurrent` | 3 |

Values must be positive safe integers, except the AI queue may be zero to disable waiting. Invalid configuration prevents startup. Custom containers/Compose deployments must explicitly pass overrides into the backend environment.

Caller generation, TTS and playback use separate global fail-fast pools. Playback admission covers generation, delivery and playback until completion, cancellation or the conversation deadline. Caller and TTS permits remain held until their provider operations settle, including providers that ignore abort. Simulator failures have a dedicated retry state while protector status continues independently.

- **AI:** one bounded FIFO shared by all runs wraps the provider adapter, including its configured fallback. Queueing consumes the original two-second decision budget; dispatch deducts elapsed queue time and requires at least 350 ms remaining for the provider. Full queues and expired waits do not call the provider. They produce explicit `AI_CAPACITY_EXCEEDED` / `AI_QUEUE_TIMEOUT` traces and the existing degraded-protection state, not a fabricated safe verdict. Revocation removes queued work. A timed-out/aborted active provider still occupies its slot until its promise settles, even if it ignores abort; a stuck provider therefore reduces capacity rather than allowing unlimited background work. There are no automatic overload retries.
- **Live STT:** start reserves a stream slot before returning acceptance, so the main Self-Test workspace does not open the microphone when full. Overload returns HTTP 503 with `{ "code": "stt_capacity_unavailable" }`. The UI explains the busy state and permits an explicit retry on the same unstarted run. Duplicate accepted starts do not reserve twice. Stop, revoke, expiry, provider/socket failure and duration limits release reservations; stop holds the slot through STT finalization. A start without audio still has the existing three-minute bound. A provider whose synchronous `close()` throws is logged and conservatively keeps its slot.
- **Uploaded STT:** a separate fail-fast pool bounds recognizer operations, with the same explicit 503 code and no queued PCM. Retry preserves the command/PCM hash; accepted replays do not call the recognizer again. Cancellation does not release a still-running recognizer's slot before its promise settles. The existing per-run upload/body limits continue to apply.

These are **per-process**, not distributed limits. Keep one backend replica while run ownership and reports remain in memory. They do not reserve Vertex capacity or implement a provider quota circuit breaker. Run a small real-provider rehearsal with 2-3 simultaneous judges before the demo; increasing limits alone cannot establish latency or quota guarantees.

To use local Windows ADC for voice through Docker Desktop, set the intended Google project in `.env` and use the optional read-only mount:

```powershell
$env:CALLSHIELD_ADC_FILE = (Resolve-Path "$env:APPDATA/gcloud/application_default_credentials.json").Path
docker compose -f compose.yaml -f compose.local-adc.yaml up --build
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
| `POST /v1/self-test/runs/:id/turns` | Send `{type:"advance",commandId,expectedPosition}`, `{type:"text",text,commandId}`, or a lifecycle command. HTTP 202 acknowledges the turn; the policy arrives asynchronously. The server owns speaker identity and script order. A stale position is rejected with HTTP 409. |
| `POST /v1/self-test/runs/:id/audio` | Send raw little-endian PCM with `Content-Type: application/octet-stream` and a UUID `Idempotency-Key`. STT failures permit typed retry. |
| `POST /v1/self-test/runs/:id/continuous` | Send `{type:"start",intervalMs:4000,diagnostics:false}` to start continuous analysis, or `{type:"stop"}` to finish and flush. Allowed intervals are 3000, 4000, 5000 and 8000 ms. Stop retains the report. |
| `POST /v1/self-test/runs/:id/caller-reply` | Request `{type:"context"}` for the transcript watermark. Generate with `{type:"generate",commandId,transcriptWatermark}` and optionally `scriptIndex` for prepared audio. Authorize playback with `{type:"play",turnId}`, acknowledge actual playback start with `{type:"started",turnId}`, then acknowledge complete playback with `{type:"complete",turnId,audible}`, or cancel with `{type:"cancel",turnId}`. Repeated intents and completion acknowledgements are idempotent. Changed or unfinished transcripts reject generation/playback with HTTP 409. |
| `POST /v1/self-test/runs/:id/ticket` | Issue a single-use, 30-second socket ticket and return `{ticket,control}`. `control:false` means view-only, not lost run access. Connect to `/v1/self-test/events` and send `{"ticket":"…"}` as the first frame. The server sends an authoritative snapshot before subsequent events. |
| `POST /v1/self-test/runs/:id/ticket` with `{channel:"audio"}` | Reserve the single audio publisher. Authenticate on the same socket path, wait for the snapshot, then send binary 1280-byte PCM frames while the run is continuous. Event tickets accept an empty request or `{channel:"events"}`. |
| `GET /v1/self-test/runs/:id/traces` | Read up to 64 owner-private model-call traces. Detailed formatted diagnostic JSON requires explicit opt-in when starting continuous mode. |
| `GET /v1/self-test/runs/:id` | Returns an authorized `run.snapshot` event. |
| `POST /v1/self-test/runs/:id/stop` | Cancel processing and purge the run. Returns 204. |
| `GET /healthz` | Process liveness. Provider execution is verified separately. |

Continuous start returns the authoritative `deadlineAt`, `serverTime` and `durationMs`. Every scenario uses the same three-minute deadline, including time spent awaiting microphone permission and provider work. Duplicate starts retain that deadline. Generated caller audio stays outside the evidence transcript until the browser acknowledges complete, audible playback. Turn IDs and transcript watermarks are internal integrity metadata.

All run-specific HTTP endpoints require bearer authorization. The Next server keeps the credential in a per-run HttpOnly cookie; browser JavaScript receives a one-use socket ticket. The wire envelope uses `runId`, `epoch`, `stateVersion`, `eventId`, and `at`. The server sends normalized transcript → evidence → observation → policy using the existing Self-Test event contract. A provider timeout produces a degraded state. The model never sees scenario titles, future lines or expected severity.

Mutating endpoints and audio tickets additionally require `X-Self-Test-Controller: <tab UUID>`, forwarded by the Next proxy. Event tickets without this header remain view-only. A missing/mismatched controller returns HTTP 409 with `controller_required`/`controller_conflict`; it does not revoke the owner's read access. The controller ID is a coordination identifier, not a replacement for bearer authorization.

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
node --env-file=.env frontend/tests/self-test-provider-smoke.mjs --live-google
```
