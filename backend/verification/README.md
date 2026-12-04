# Single-browser integration check

## Merged UI wiring

The UI proposal at `fac0f3f` is integrated with the continuous backend from `01707de`. The main phone and `/engine-test` share one audio/session controller. Incoming phone call/warning/report layouts, responsive panes and CSS are preserved. Phone controls start and end actual streaming sessions, mute actual tracks/playback and create a fresh owned session on restart. The address bar and report lookup follow the new session through Next.js navigation.

Final local checks passed 282 frontend tests, 65 backend tests, one wire consumer contract test, TypeScript, lint, formatting and Docker builds. Chromium exercised the merged desktop phone and 390px mobile layout, automatic audio, real synthetic microphone capture, track mute/unmute, inline critical warning, stop/flush, new-session restart, correct URL, report reload and the diagnostic page. This run used injected semantic/STT providers. The unchanged provider integration remains supported by the historical real measurements below. No new semantic accuracy or physical device acceptance result is claimed.

## Continuous test measurements on 2026-12-01

All five fictional fixed-script lines have VieNeu WAV audio with exact text, duration and hashes in `frontend/public/engine-test-audio/manifest.json`. Generated lines are 42–64 characters long and clips are 2.21–4.20 seconds. Runtime playback uses these packaged files.

Two bounded real Google streaming checks were executed. The first received 38 interim updates but no final result before immediate close. Inspection exposed replacement of a stable prefix by an unstable suffix. The adapter now combines interim chunks and supports a bounded half-close on ordinary completion. Revocation continues to cancel immediately. The retest received 23 updates and one final transcript matching the OTP reminder. Both raw reports preserve source hashes. [Initial stream](streaming-speech-1796100626660.json), [corrected stream](streaming-speech-1796101073129.json)

A separate real backend experiment streamed generated synthetic speech through Google STT and analyzed incrementally released police-script text with Gemini 3.5 Flash-Lite at a four-second cadence. It completed four provider attempts, all four HTTP 200 with valid structured outputs. Emitted policy levels were INFO, INFO, CAUTION and CRITICAL. Detailed traces contain actual model output, canonical extraction, validation, state and policy. Provider processing was approximately 0.93–1.35 seconds. Transcript-to-decision time including cadence wait was approximately 1.20–3.19 seconds. This is one fictional development conversation, insufficient for accuracy or percentile acceptance. It did not measure physical warning onset. [Raw continuous results and source manifest](continuous-engine-1796101293909.json)

The real continuous experiment used the server directly with authenticated HTTP/WebSockets. Chromium verification exercises the frontend separately with injected providers. A later compatibility fix to empty ticket requests affects the frontend command path. The preserved provider report identifies its exact earlier source snapshot and remains unchanged.

The final implementation passed 65 backend tests, 252 frontend tests, the wire consumer contract, typechecks, lint, formatting and both Docker builds. An initial frontend test run timed out in an unchanged workspace test during parallel Docker compilation. The complete rerun with two workers passed all 252 tests using the original five-second timeout. The final Chromium harness passed automatic generated audio, one persistent microphone/stream, 40ms PCM, interim/final updates, opted-in formatted JSON, normal completion, deletion and reload. Separate regression tests cover late-permission cleanup. These browser provider responses were injected. The running Compose services were subsequently restarted with the configured real adapters.

The production Next.js frontend ran in Docker Desktop. Headless Chromium opened the same Self-Test pages as a user. The backend ran locally using the compiled server, the production two-second AI budget, and synthetic scenario inputs. The first smoke request used the shell credential and the existing 3.1 fallback configuration. It returned HTTP 400 (`INVALID_ARGUMENT`) and the browser displayed degraded protection. This response does not establish a specific cause. [First attempt](synthetic-google-20261130T165741Z.json)

The second run explicitly selected the repository's local provider configuration and Gemini 3.5 Flash-Lite. Four of five Gemini attempts returned valid decisions; one timed out. One Google STT request transcribed a synthetic recording played through Chromium's microphone input. [Full results, model configuration and source hashes](synthetic-google-20261130T165828Z.json)

| Scenario and input | Browser outcome | Action to WebSocket receipt |
|---|---|---:|
| OTP safety reminder, scripted turn 1 | Degraded; decision missing | 2.00 s |
| OTP scenario, synthetic spoken reply | INFO, active protection | 4.64 s |
| Police scenario, authority claim | INFO, active protection | 0.91 s |
| Police scenario, secrecy request | CAUTION | 1.10 s |
| Police scenario, transfer request | CRITICAL | 1.21 s |

Voice timing begins at button release and includes upload, Google STT (3.08 s), semantic analysis and return to the browser. Text timing begins at the browser test action. The smoke test checked the rendered badge after receiving each event. Across both configurations there were six Gemini attempts, four valid decisions, one provider rejection and one timeout. This small sample verifies integration; latency percentiles, population accuracy, physical warning onset and public ingress remain unvalidated.

## Final local verification

The final source passed 19 backend tests, 231 frontend unit tests, one backend-to-frontend contract test, both TypeScript checks, frontend lint and formatting, and both Docker image builds. The historical feasibility suite passed 48 tests after moving the shared AI Core. Late fixes cover authorization before upload buffering, cancellation during a stalled upload or credential lookup, and preventing timeout fallback findings from entering later semantic state.

The existing frontend browser suite passed 38 of 39 tests. The two-participant device-check test at `frontend/tests/e2e/live-device-check.spec.ts:118` fails because the continuation button stays disabled. An isolated production build from the unchanged plan commit `154c770` reproduced the same failure. This belongs to the deferred live-call workflow.

The live provider trials above preceded the final upload authorization and cancellation changes. Provider-independent browser verification exercises the final implementation separately. Preserve this distinction when interpreting the source hashes in the raw reports.

Final Chromium verification passed with the rebuilt frontend container and compiled backend, using injected providers. It rendered a critical warning with its exact quote, preserved the authorized report on reload, kept the negated reminder informational, accepted typed and microphone replies, reconnected, and purged revoked runs. The final Compose services were then started with the configured real providers. Backend health and the Self-Test page returned successful responses. No additional paid requests were used for this final check.
