# Backend integration progress

## Current objective

Provide a stable `/engine-test` surface for testing scripts, typed replies, microphone transcription, Gemini findings and local call traces independently of the product Self-Test layout.

## Merged UI integration

The owner merged UI revision `fac0f3f` onto implementation `01707de` and requested live wiring while preserving the incoming phone layout. Two component conflicts were resolved using the incoming UI as the visual baseline. The phone call, warning and report screens and the outer transcript/evidence/AI panels are retained.

`frontend/src/hooks/use-continuous-call.ts` now owns the shared runtime for both the diagnostic page and the main phone. Phone start opens persistent capture and automatic caller playback. Mute controls affect actual microphone tracks and speaker playback. Hang-up flushes and retains the report. Restart creates a new owned session, uses Next-aware routing and preserves the new controller across server acknowledgments. Returning to an older report never opens the microphone.

Regressions cover pending-permission cancellation, disconnection truthfulness, terminal retry, graceful stop ordering and source-counted audio playback. In real mode, only the two backend-supported scripts can launch. Internal rule IDs stay in structured technical output and are removed from the user-facing summary.

The incoming merge remains uncommitted. Its original staged changes are preserved, and both component conflicts are resolved. Final verification passed 282 frontend tests and 65 backend tests, the consumer contract, TypeScript, lint, formatting and both Docker builds. An initial Docker Hub metadata TLS timeout recovered on retry. The final Chromium harness passed desktop and mobile phone flows, actual track mute, automatic caller playback, inline warnings, hang-up, fresh restart URL, report reload and the diagnostic page. Provider responses in this browser harness were injected. No new live provider calls were made for the UI integration.

The configured real-provider Compose services have been restarted with the new UI. Both `/self-test` and `/engine-test` return HTTP 200 and the backend health endpoint is healthy. Live mode is now the application default. CI visual fixtures explicitly select `ui_simulation`.

## Approved follow-up

The continuous Start/Stop implementation is running locally with streaming microphone transcription, automatic fixed-script audio playback, configurable semantic cadence (default four seconds), retained validated conversation memory and owner-private formatted model/validation/policy diagnostics. Final Docker and Chromium checks passed.

All five fixed-script lines were generated through the VieNeu demo and verified as non-silent mono48k16bit WAV. Assets and a text/hash/duration manifest are in `frontend/public/engine-test-audio/`. The offline asset test passes and verifies exact correspondence to the authoritative script. Reproduction command is `node backend/scripts/generate-script-audio.mjs` after building backend. Existing files are reused, and requests stop on provider rejection. Frontend Docker now packages public assets.

Continuous milestone evidence is preserved in `verification/streaming-speech-1796100626660.json`, `verification/streaming-speech-1796101073129.json` and `verification/continuous-engine-1796101293909.json`. Initial real STT exposed prefix/suffix replacement and no final result on immediate close. Composite merging and bounded normal half-close fixed the retest, which returned one complete final reminder transcript. The real continuous backend run completed four Gemini attempts with four valid responses and INFO, INFO, CAUTION, CRITICAL policy outputs. Cadence-inclusive transcript-to-decision ranged approximately 1.20–3.19 seconds. This remains a fictional integration check, with product acceptance unpassed.

Final local checkpoint passed 65 backend tests and 252 frontend tests, the frontend consumer contract, both typechecks, lint and formatting. The full frontend run initially hit the unchanged workspace test's five-second timeout while Docker was compiling. Rerunning with `pnpm --dir frontend exec vitest run --maxWorkers=2` passed all 252 tests without changing timeouts. Backend audit reports zero production vulnerabilities. Browser verification caught a Next.js empty ticket request represented as a stream. Backend and proxy now preserve this existing request form, with explicit regression tests. Independent review identified and verified the fix for a late permission/worklet cancellation race using a dedicated capture abort signal.

The final Docker frontend and compiled backend passed `node frontend/tests/self-test-browser.mjs`, including automatic generated clip playback, one persistent microphone stream, exact PCM frames, interim/final revisions, opted-in formatted diagnostics, Stop final flush/report, reload, capture release and deletion. The ordinary Self-Test path also passed the same harness. Actual streaming and semantic checks are the separate raw provider reports linked above. The configured real-provider Compose services were restarted after the injected-provider browser test.

VieNeu demo feasibility was checked on 2026-12-01. A direct POST returned HTTP 201 with audioBase64 and mimeType. `verification/vieneu-otp-reminder.wav` contains a fictional 44-character safety reminder in the Nhật Phong voice. The verified PCM WAV is mono, 48 kHz, 16-bit and 2.96 seconds. Metadata is in the adjacent JSON file. This confirms one-off fixture generation; production TTS integration and long-term demo API availability are unvalidated. Browser UI inspection succeeded, but browser generation was inconclusive due to loading/verification behavior. Direct HTTP audio generation succeeded.

## Implemented

- Existing consent-gated HTTP commands, private WebSocket results, bounded microphone uploads and Google Speech v2 integration reused.
- Compact v2.1 structured extraction, evidence validation, validated state and deterministic policy reused.
- New owner-only metadata traces with 64-record limit, provider status, model, prompt version, measured duration and nullable usage. Revocation clears traces and rejects late writes.
- Outgoing HTTP snapshots and WebSocket events validated by a generated copy of the canonical frontend Zod contract, with automated drift checks.
- New separate engine test page, session lifecycle, transcript/evidence/policy panels and bounded trace polling.

## Verification recorded during implementation

- Backend regression passed 36 tests.
- Frontend regression passed 238 tests.
- API consumer contract test and both TypeScript checks passed.
- Initial Docker builds passed.
- Browser test reached microphone replies, transcripts, trace table, reload, completion and deletion. Its final assertion initially matched Next.js's route-announcement alert too. The selector was narrowed to the actual revoked-session message.
- Final translation extraction passed focused tests, frontend typecheck, full lint and formatting checks. Both final Docker builds passed.
- The rebuilt frontend passed the complete browser harness, including the new engine-test flow, actual synthetic microphone capture, trace display, reload, completion, deletion and revoked-session lookup.
- The configured local Compose services were restarted with the final images. No additional live provider requests were made for these checks.

## Decisions and limitations

Local traces retain metadata by default. Continuous tests can explicitly opt into bounded owner-private normalized input, raw model output, validation, state and policy diagnostics. Cloud LangSmith export is deferred. New real provider checks are recorded in the approved follow-up section above. Synthetic browser tests exercise capture and transport with injected provider responses. Small integration measurements do not validate final accuracy or latency gates.

## Next action

Open `http://localhost:3000/engine-test`, choose a script and grant consent. Select a cadence, enable diagnostics if desired, and start continuous mode. Use headphones and fictional replies. See `ENGINE_TEST.md` for usage and `verification/README.md` for raw provider results. Accuracy, production latency acceptance and physical device routes still require evaluation. Use the Git history for the recorded implementation commit. The deferred two-person device-check failure documented in the earlier integration work remains outside this continuous single-browser check.
