# AI engine test page

Open `/engine-test` in the frontend built with `NEXT_PUBLIC_DEFAULT_EXECUTION_MODE=replay_real_pipeline`. Use the existing backend startup instructions in [README.md](README.md). The page creates an owner-only temporary run against the configured real provider adapters.

Choose any of the eight scenarios and grant consent. Continuous mode defaults to the interactive AI caller, with prepared audio available through the caller-mode selector. In the continuous controls, choose an analysis interval (3, 4, 5 or 8 seconds), optionally authorize detailed diagnostics, then start the call. The microphone stays open while the generated caller clips play automatically. Wear headphones to reduce caller playback leaking into your microphone. Stop ends capture and retains the temporary report. Stop and delete revokes access and removes all session data.

Browser audio uses mono16kHz PCM in 40ms WebSocket frames. Google Speech v2 global/long produces live interim and final transcript revisions. Unstable text remains visible. Only final or sufficiently stable evidence is admitted for analysis. The backend analyzes changed evidence at the selected cadence and preserves validated historical findings. Silence does not trigger repeated Gemini calls. A test session is bounded to three minutes.

Caller replies have explicit turn IDs and remain generated data until playback completes. The browser acknowledges complete, audible playback before the backend admits the matching text as observed evidence. Muted, interrupted or unplayed audio contributes no caller evidence. A transcript watermark prevents generation and playback against changed or unfinished user speech. Caller generation and playback failures have their own retry state while protector status is tracked independently. The backend deadline also applies while microphone permission or provider work is pending.

Prepared audio uses the same reservation and playback-acknowledgement protocol. Ordinary typed input and bounded hold-to-talk uploads remain available outside continuous mode.

```mermaid
flowchart TD
    A[Test page and consent] --> B[Owner session]
    B --> C[Automatic generated caller playback]
    B --> D[Continuous microphone PCM frames]
    D --> E[Google streaming Speech v2]
    E --> F[Validate and normalize transcript]
    C -->|Clip finishes and server releases matching text| F
    F --> G[Configured cadence and bounded scheduler]
    R[Recent transcript and validated historical memory] --> G
    G --> H[Gemini structured extraction]
    H --> I[Zod output validation and evidence validation]
    I --> J[Validated state and deterministic policy]
    J --> K[Zod-validated private WebSocket events]
    K --> L[Transcript, findings, quotes, severity and stages]
    J --> R
    H --> M[Local trace and opt-in diagnostic JSON]
    M --> N[Authorized trace endpoint]
    N --> L
    B --> O[Stop and delete]
    O --> P[Cancel pending work and remove state and traces]
```

## What a trace means

Each completed or failed semantic extraction records its model, prompt version, elapsed duration, token counts, HTTP status, structured-output validity and a bounded machine error code. Metadata tracing is the default. Detailed diagnostics require the separate checkbox and show formatted normalized input, model response, canonical output, accepted/rejected evidence validation, state before/after and policy output. Timeouts preserve missing model output explicitly. Strings are bounded and marked if truncated. Credentials and arbitrary provider exceptions are excluded. Use fictional speech for these diagnostics.

The model call keeps its existing two-second processing budget. The selected cadence adds waiting before inference. Diagnostics distinguish model latency, cadence wait and transcript-to-decision time. A four-second cadence cannot itself establish the product's real-time latency targets. Physical warning onset and earliest sufficient actionable speech still require separate testing.

`GET /v1/self-test/runs/:id/traces` requires the run owner's bearer credential. The frontend uses its existing HttpOnly cookie through `GET /api/self-test/:id/traces`. At most 64 records are retained in memory. Revocation and expiry invalidate access and clear traces. Finishing retains the temporary report until expiry. Missing token usage is represented as null and displayed as a dash. An aborted request may still consume provider quota.

Local tracing provides call observability without a new inference call. LangSmith can later export spans using its TypeScript SDK. Connecting cloud tracing requires an explicit configuration decision about the data exported and credentials. This implementation uses local traces. [Official SDK documentation](https://github.com/langchain-ai/langsmith-sdk/blob/main/js/README.md)

## Contract maintenance

The frontend event schema remains the wire contract source. `backend/scripts/sync-output-schema.mjs` packages it as a standalone backend Zod module. After a deliberate contract change, run `node backend/scripts/sync-output-schema.mjs`. The backend test suite verifies byte parity so independent deployments use the same validation rules. Model structured output is separately validated by Compact v2.1 before evidence validation and policy execution.

Use `npm --prefix backend test`, `pnpm --dir frontend test`, and the contract check in [README.md](README.md). The synthetic browser harness covers microphone encoding, command transport and rendered results. Injected provider results establish wiring behavior. Live provider measurements and their limitations remain in [verification/README.md](verification/README.md).

## Audio assets and live streaming check

All five lines have verified PCM WAV audio and a manifest with exact text, duration and hash in `frontend/public/engine-test-audio/`. Generate missing assets with `node backend/scripts/generate-script-audio.mjs` after building the backend. The script makes at most five demo requests, enforces the 100-character bound, reuses existing assets and stops on rejection. This is fixture preparation. Runtime calls use the packaged WAV files.

For one bounded real Google stream using the generated OTP reminder, run `node --env-file=.env backend/scripts/check-streaming-speech.mjs --live-google`. ADC and the configured project are required. The script preserves a fresh JSON report containing transcript updates, actual final-result count, source hashes and failure status. It makes no Gemini calls. Google documents a five-minute stream limit and a 25KB message bound. This test uses a three-minute session cap and 1280-byte audio frames. [Google streaming limits](https://docs.cloud.google.com/speech-to-text/docs/quotas)
