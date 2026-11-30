# CallShield VN backend integration — Self-Test first

**First deliverable:** In one browser, advance a fixed Vietnamese scenario by one turn, submit a text reply, and see a newly computed, evidence-backed result in the existing Self-Test workspace. Once that works, speaking a reply should exercise the same pipeline through Vietnamese speech-to-text (STT).

This revision supersedes the two-browser first milestone in commit `73cdaa5`. The initial deployment consists of the Next.js `frontend/` and a separately deployable Node `backend/`. Live calls between people are a later product decision. An AI role-player is an optional future replacement for the scripted input source.

## What the current UI does

The current Self-Test replays scripted **inputs and outputs**. `frontend/src/infrastructure/self-test/composition-root.ts` selects `MockSelfTestService`. The two playable timelines, `police-impersonation` and `otp-negation`, schedule utterances, observations and policy decisions. The Self-Test launch button, launch validator and workspace route accept simulation today. The microphone device check is a separate feature. Wiring actual spoken replies and running inference are both implementation work.

Reuse the workspace, evidence display, decision controls and report. Its contract is `SelfTestRun` and `SelfTestEvent`, defined in `frontend/src/domain/self-test/{run,events}.ts`. A single risk-level string is insufficient for this UI. A warning links a policy decision to observations, evidence and the words actually spoken.

## One browser, two sources of text

```mermaid
flowchart TD
    S[Fixed scenario: release current caller line] --> T[Ordered transcript for this run]
    U[User types a reply] --> T
    M[User speaks after opting in] --> A[HTTPS audio upload for this reply]
    A --> G[Google Vietnamese STT]
    G --> T
    T --> X[Compact v2.1 Gemini extraction with validated prior findings]
    X --> V[Validate evidence and apply revisions]
    V --> P[Deterministic risk policy]
    P --> E[Backend emits linked Self-Test events]
    E -->|Private WebSocket push| B[Same browser: warning, evidence and result]
```

The scenario controller supplies the caller's fixed words directly. Each delivered line can trigger analysis, even if the user stays silent. Typed or transcribed replies add the protected user's perspective. A refusal such as “Tôi không đọc mã đâu” belongs to the user; it must not become a request by the caller. Keep speaker, turn ID, revision and timestamps with every span. Only the conversation prefix already presented to the user and validated prior context may reach Gemini. Keep scenario titles, expected labels, future lines and mock policy events out of the inference payload.

## Phase 1A — Text in, result out

1. **Separate input from expected output.** Extract caller utterances into a versioned text-only fixture. Start with the existing police scenario and OTP safety-reminder control. The server owns script order and speaker attribution. A browser command advances one script turn or submits a user's text. Retry of a command ID must neither advance twice nor double-charge inference.
2. **Run the existing engine behind a backend entry point.** Package the extractor, evidence validator, state reducer, scheduler, deterministic policy and versioned KB from `feasibility-tests/src/ai-core/`. Use one implementation for application and regression tests. Keep per-run state bounded and in memory. The current coordinator counts two human grants. Add an explicit Self-Test authorization path for one consenting user and an application-owned synthetic source. Preserve the existing two-person consent tests and disallow client selection of a synthetic role for uploaded human speech.
3. **Use HTTPS for inputs and WSS for results.** Proposed endpoints are `POST /v1/self-test/runs` (start an authorized run), `POST /v1/self-test/runs/:id/turns` (advance script or submit text), `GET /v1/self-test/runs/:id` (authorized snapshot), and `POST /v1/self-test/runs/:id/stop`. Return the initial run and an owner-bound credential at creation. A turn response acknowledges acceptance; analysis completes asynchronously. Subscribe via a short-lived, single-use ticket to `/v1/self-test/events`. Attach the subscription before releasing the first line. On reconnect, reconcile against the server version and snapshot. A run ID alone grants no access.
4. **Project the actual decision into Self-Test events.** Publish `transcript.upserted`, `evidence.upserted`, `observation.upserted` and `policy.issued` in dependency order, plus real lifecycle and degradation events. Use `runId`, `epoch`, `eventId`, `stateVersion` and `at`. Preserve exact quotes and observation links. The backend policy owns severity; Gemini supplies candidate findings. Surface timeouts as degraded analysis. For text input, mark audio and STT as skipped.
5. **Wire both launch and result views.** Select the backend service through the Self-Test composition root. Update the scenario catalogue, disclosure, launch button/validator, workspace route and result loader for the real execution path. Use the existing simulation lane for UI-only playback. Identify the real text replay as `replay_real_pipeline`; disclose the source of each turn. For backend runs, handle the hook's unmount and result navigation explicitly so opening the report cannot stop a run accidentally or require a simulation snapshot. Keep user replies out of browser persistence and application logs.
6. **Prove the slice in one browser.** With stubbed providers, send wire events through `parseSelfTestEvent` and `selfTestReducer` and assert the actual warning, displayed quote and result view. Test a direct request, a negated reminder, a user refusal, an unavailable decision, duplicate input, late events after stop and access from another run. Then use one bounded live Gemini comparison on fictional inputs. Record the input prefix, true provider outcome and displayed result separately. A mock replay alone cannot pass the live check.

## Phase 1B — Replace typed replies with spoken replies

- Add an explicit push-to-talk control and microphone disclosure. Capture only while the user chooses to speak. As a first transport, send one short, size- and duration-limited utterance over authenticated HTTPS on release. Convert to the agreed Google input format and verify it using actual browser audio. Keep the result WebSocket dedicated to server updates. An upload-on-release design adds the wait until release; measure it before deciding whether incremental upload is needed.
- Reuse the Google STT v2 Vietnamese configuration and normalization code where compatible with the upload format. Feed a successful transcript into the **same** turn ingestion path as typed text. Preserve STT finality, source and timestamps. Silent audio, denied microphone access or an STT error should allow a typed reply without inventing user speech. Display the fixed caller line as text initially; playing a prerecorded line can be added independently.
- Gate capture, provider transmission and result delivery on current consent. Stop closes capture, invalidates outstanding work and clears private temporary data. Ensure an earlier epoch's late transcript cannot restart the run. Verify with one browser and synthetic microphone audio first, then an explicitly consented spoken staging test. Label real microphone input in the UI.
- Measure speech end → upload received → usable transcript → validated policy → browser receipt. Also measure text accepted → policy and policy → browser receipt. WSS shortens delivery after a result exists; the full path determines when a warning appears.

## Deployment and completion

| Deliverable | Check |
|---|---|
| Independent builds | Build Next.js from `frontend/` and the Node service from `backend/` with a pinned lockfile and packaged KB. Start both without a mounted feasibility workspace. |
| First deployment | Use one long-running backend instance with HTTPS/WSS ingress, upgrade support, allowed frontend origin, health endpoints and expiring in-memory runs. Keep Gemini credentials and Google project/ADC server-side. Scripted text should work without LiveKit or microphone permissions. |
| Regression | Run backend tests/build/typecheck, the existing feasibility suite and the frontend unit/typecheck/lint/build checks. Exercise a production-build browser flow through the deployed proxy, including reconnect and stop. |
| Acceptance | A fixed line and an actual reply produce a fresh result in the same Self-Test UI, with verifiable evidence or an explicit degraded outcome. Check text first, then speech. Preserve the existing product quality and latency targets; one successful scenario establishes wiring only. |

**Implementation order:** text-to-result in the existing Self-Test → single-user microphone STT → measure end-to-end behavior. Revisit interactive role-play or a two-person live call only after this workflow is useful.
