# CallShield VN live backend integration plan

**Goal** — Deploy the Next.js frontend and a Node backend independently. Two participants can make a call, opt into analysis, and see a private, evidence-backed warning on the protected device.

**Baseline** — Application branch `feat/feasibility-benchmarks`, commit `81dfc05`. This is a proposed implementation and acceptance plan.

## What already works, and what needs wiring

| Area | Current implementation | Integration work |
|---|---|---|
| Browser | Create, invite, join and device checks exist. Next server actions use a process-local mock. Both live hooks poll every 2 s. | Keep the screens and command result types. Add real participant access, call controls and a live subscription. |
| Backend | `feasibility-tests/src/webrtc/server.ts` serves a localhost demo. Its HTTP API and its WebSocket `STATUS` and `RISK` messages differ from the frontend contract. | Create a deployable `backend/` with its own entry point, dependency lock, knowledge asset and image. |
| AI | The LiveKit worker, Google STT adapter, consent bridge, deadline scheduler, Compact v2.1 extractor and policy already exist. | Move the reusable runtime once. Expose the validated data needed by the UI and keep the benchmark runners pointed at the same implementation. |
| Evidence | The frontend reducer checks final utterances, quotes, assertions, observation IDs and the decision that cites them. The bridge emits a decision and status. Its STT update also drops the provider's finality flag. | Carry finality and revisions through the adapter. Publish linked records in order. Test the real frontend reducer against backend output. |

## Proposed deployment and data flow

```mermaid
flowchart LR
  P[Protected browser] <-->|WebRTC audio| LK[LiveKit room]
  G[Guest browser] <-->|WebRTC audio| LK
  P & G -->|HTTPS commands| FE[frontend / Next.js server actions]
  FE -->|HTTPS| BE[backend / Node session authority]
  BE -->|Private WSS events| P
  BE -->|Guest-safe WSS updates| G
  BE -->|Two current grants and explicit start| W[Backend LiveKit worker]
  LK -->|Separate microphone tracks| W
  W -->|16 kHz mono PCM, 40 ms frames| STT[Google streaming STT v2 / vi-VN]
  STT -->|Versioned transcript| C[Per-call scheduler and validated memory]
  C -->|Bounded context| GM[Gemini / Compact v2.1]
  GM -->|Candidate findings and evidence| V[Validate and reduce]
  V --> D[Deterministic risk policy]
  D --> BE
```

Use one long-running backend replica for the first deployment. It owns ephemeral rooms, consent epochs, STT streams and sockets. Restarting it invalidates those sessions. The frontend can deploy separately and hold no authoritative room state. WebRTC carries the conversation. WSS removes the UI polling delay and carries ordered updates. STT and Gemini processing use their existing streaming and request adapters. Measure provider time separately from event delivery.

## Implementation sequence

### 1. Freeze the frontend contract and add the backend package

- [ ] Use `frontend/src/domain/live-test/{service,session,join,events}.ts`, `frontend/src/domain/shared/analysis.ts` and the real reducers as the contract. Put versioned HTTP/WS schemas and synthetic examples in `backend/contracts/v1/`. Run the same examples in backend serialization tests and frontend consumer tests. Include error and guest examples.
- [ ] Move the reusable modules from `feasibility-tests/src/ai-core/` and the three worker/bridge/STT modules under `feasibility-tests/src/webrtc/` to `backend/src/`. Update feasibility imports or use thin re-exports so historical runners still work. Keep the local demo and historical reports in feasibility. Package the versioned KB as a backend build asset from a single canonical source and test loading it in an isolated image.
- [ ] Add `backend/package.json`, lockfile, TypeScript build, `src/server.ts`, `.env.example`, `.dockerignore` and Dockerfile. Build and run from `backend/` alone. The first vertical slice is **two browsers creating and joining a real backend room, with a pushed presence change**. It requires no paid AI calls.

### 2. Implement session authority and role-specific HTTP results

Preserve the frontend server-action envelope `{ ok: true, value }` / `{ ok: false, code }` and the existing `LiveTestCommandError` vocabulary. Make responses actor-specific before they leave the backend. The current join server actions narrow a full session locally and will need a guest-specific adapter.

| Proposed v1 HTTP operation | Result at the UI boundary |
|---|---|
| `POST /v1/sessions` with idempotency key | Creator receives `LiveSessionAccess` with a shareable invite. |
| `POST /v1/invites/inspect`, `/validate`, `/redeem` | Implement the existing creator inspect and guest validate views separately. Public validation returns `LiveInviteSummary`. Atomic redemption returns `LiveJoinedAccess`. |
| `GET /v1/sessions/:id` and reconnect | Creator gets `LiveSession`. Guest gets only `LiveJoinedSummary`. |
| `POST /v1/sessions/:id/commands` | Typed invite renewal, device update, consent request/answer/withdraw, call start/end, protection start/stop and leave. Return the caller's view. |
| `POST /v1/sessions/:id/media-token` and `/ws-ticket` | Short-lived room-scoped LiveKit credentials or a short-lived single-use socket ticket bound to the authenticated session and participant. |

- [ ] Bind protected user to creator and remote participant to guest on the server. Separate invitation, participant credential, media credential and socket ticket. Enforce role, session ID, capacity, invite expiry, idempotency, consent expiry and epoch checks on every relevant operation. Expire abandoned rooms and credentials.
- [ ] Test concurrent redemption, same-key retry, expired/revoked invites, cross-room access, and a guest attempting owner commands. Test actual response JSON. The existing guest summary copies `protectionState`; expose only neutral operational states to the guest so that `warning` or `critical` cannot disclose a private decision indirectly.

### 3. Connect call audio and consent to the AI pipeline

- [ ] Wire the browser LiveKit client into the lobby/call flow. Request microphone access on explicit user interaction, publish the participant's microphone for the call, and play the other participant's audio. Derive participant identity from the issued room credential. Confirm presence using trusted LiveKit events; device readiness alone does not establish an active call.
- [ ] Require two connected, ready participants, an active call, two unexpired grants in the current epoch, and an explicit protection start before the worker subscribes. The demo bridge activates upon the second grant, so bind/start a fresh bridge for each authorized epoch. Withdrawal, expiry, stop, disconnect and end invalidate that epoch, cancel provider work, purge private state and suppress late callbacks. Declining or stopping AI permits ordinary call audio to continue.
- [ ] Reuse per-track Google v2 global/long Vietnamese STT and the existing bounded Gemini scheduler. Preserve true interim/final status, timestamps, revisions and speaker identity. Feed normalized, redacted spans to the current extractor and deterministic policy. Pin the deployment's Gemini model in backend configuration, starting with the existing adapter default `gemini-3.1-flash-lite`. Treat provider failure as degraded or unavailable protection.

### 4. Deliver backend events the frontend can actually render

- [ ] In `backend/src/webrtc/protection_bridge.ts` and the AI session boundary, expose an authorized stream of normalized spans, validated finding changes, decision-support links and stage transitions. Build a frontend projection from committed state. An aggregate risk event alone cannot reconstruct finding-level evidence or decide which observation supported a given rule.
- [ ] Serve `/v1/events` over WSS. Authenticate with the ticket in the first frame, enforce origin, auth timeout, bounded buffers and heartbeat. Send no private data before authentication. On connection loss invalidate protection as required; reconnect from an authorized fresh snapshot. Scope versions to the delivered view or use a separate sequence cursor so hidden events cannot cause guest resync loops or reveal warning activity.
- [ ] For the protected client, emit `sessionId`, `eventId`, `stateVersion`, `consentEpoch`, `at` and a typed payload. Deliver transcript → evidence → observation → policy in dependency order, with the supported observation IDs and the original policy version. Emit corrections/retractions before superseding decisions. Deliver stage completion only from observed work. Use a separate allowlisted guest stream for neutral session and consent updates.
- [ ] Exercise mixed-polarity utterances and revisions explicitly. The current UI requires one assertion per utterance and final evidence for validation. Use clause-level provenance where a single utterance contains distinct assertions or extend the shared grounding contract with a tested revision/clause reference. Never relabel interim text as final. Measure any warning delay from waiting for final evidence.
- [ ] In `frontend/src/infrastructure/live-test/`, select real adapters in live mode; retain mock adapters in simulation. Replace the two-second interval in `use-live-test-create.ts` and `use-live-test-join.ts` with subscriptions and authenticated resync. Add the minimal lobby/call surfaces for independent consent, call/protection controls, private warning and evidence. Use the existing result model for the end state. Update hardcoded simulation badges and keep the Self-Test lane separate.

### 5. Package, deploy to staging and verify

- [ ] Deploy `frontend/` as a Next.js server with server actions. Set its API and WS base URLs, live-test flag and execution mode at build time. Include the actual LiveKit signaling origin in `frontend/next.config.ts` CSP. Use HTTPS on both phones. Point clients directly to the backend WSS ingress.
- [ ] Deploy `backend/` as a Linux Node container with the native LiveKit RTC dependency. Bind to `0.0.0.0:$PORT`; configure allowed frontend origins, TLS termination, WebSocket upgrades and idle timeouts at ingress. Keep LiveKit signing secrets, Gemini key and Google ADC/project on the backend. Provide separate liveness/readiness endpoints, bounded session capacity and graceful shutdown. Distinguish transport availability from AI-provider availability.
- [ ] Provide a local two-service Compose configuration and deployment README with build/start commands, required environment names, staging smoke commands and restart behavior. Validate the production images without mounted source, frontend docs, local credentials or dev dependencies. Keep provider-backed testing explicit and bounded to synthetic role-play.

## Release checks

| Check | Evidence required before calling it done |
|---|---|
| Regression and packaging | `npm --prefix feasibility-tests test` and `npm --prefix feasibility-tests run typecheck`; new backend `npm ci`, test, typecheck and build from its own folder; `pnpm --dir frontend test`, typecheck, lint, format check and build. Start both production artifacts. |
| Contract and privacy | Pass backend-produced events through the real frontend reducer. Assert a supported warning appears with its exact quote. Capture guest HTTP and WSS payloads through warning, revision, revoke and reconnect; assert absence of quotes, findings, risk levels and owner credentials. |
| Provider-independent browser E2E | Two isolated browser contexts create/join, complete device checks, connect a call, grant consent, receive a synthetic grounded warning, withdraw and continue speaking. Assert zero pre-consent and post-revocation provider writes and zero late warning deliveries. Exercise timeout, out-of-order updates, disconnect and snapshot recovery. |
| Staging smoke | Two devices through deployed HTTPS/WSS ingress, real LiveKit media, Google STT and one bounded Gemini run on fictional speech. Verify a benign comparison, a provider-failure path, private playback on the protected device and successful room cleanup. Record attempted calls and failures. |
| Timing | Trace actionable speech end → usable normalized STT → validated decision → browser receipt → physical cue onset. Report socket delivery separately from full AI and physical E2E. Keep AI p50 <1 s, p95 <2 s and physical critical-warning p95 <3 s as targets. A two-device smoke supports integration, not statistical acceptance. |

**First implementation milestone:** deploy the two services with working create/join, role-specific snapshots and authenticated WSS presence updates. Prove this with two browser contexts before spending STT or Gemini quota.
