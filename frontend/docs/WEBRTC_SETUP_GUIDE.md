# LiveKit connected demo — current instructions

The new local demo is running at **http://localhost:3410**. Restart it from `feasibility-tests` using `npm run dev:call`.

1. Open that address and click **Create a test call**.
2. Copy the remote invite into a second browser profile or incognito window on the same PC. Keep the invite private: it grants that participant capability.
3. Click **Join call and enable microphone** in both windows and allow microphone access. Use headphones to avoid acoustic feedback.
4. Click **Allow AI protection** separately in both windows. Only then does the backend worker subscribe to those microphone tracks and open separate STT streams. Risk details and cues go only to the protected-user window.
5. Use fictional Vietnamese role-play. Never use private calls or real credentials; detection and latency targets have not passed.
6. Click **Withdraw AI** in either window. AI stops and local evidence/cues clear; ordinary call audio continues. Renewed protection requires a new call. **Leave call** disconnects the local participant.

The demo binds only to 127.0.0.1. A phone cannot use the PC's localhost address. HTTPS/phone access requires a separate setup; this is not a public production server. Refreshing loses the private invite fragment, so create a new call if necessary.

Implemented: role-bound server-issued invites, private WebSocket events, native LiveKit worker with manual post-consent subscription, separate 16kHz mono 40ms audio streams, owner-only local cues, media/control disconnect invalidation, immediate local withdrawal silence and bounded socket handling.

Verification: native LiveKit connection passed; isolated test room removed without audio/STT/Gemini use. **47 tests, TypeScript and diff checks pass.** HTTP page returned 200 and browser JavaScript syntax passed. Graphical browser automation was unavailable, so microphone permissions, actual live speech/detection and physical cue routes require user testing. Dependency audit reports 11 vulnerabilities, including two critical; dependency remediation remains separate from the validated local test results.

Source: `feasibility-tests/src/webrtc/server.ts`, `livekit_worker.ts`, `demo.html`, `demo.js`. The earlier setup notes below are historical; statements that the worker is unimplemented or directing use of the old port 3400 spike are superseded by this section.

---

# Earlier setup notes

## What is implemented

The server-side bridge is `feasibility-tests/src/webrtc/protection_bridge.ts`. It binds authenticated participant identities to roles, requires both consents before opening STT, accepts separate 1280-byte PCM16 mono 16kHz frames (40ms), feeds versioned transcripts to the shared AI Core, and sends risk events only to the protected user's identity. Withdrawal closes both STT streams and invalidates AI; it does not disconnect the ordinary call.

`src/webrtc/google_stt.ts` supplies the Google STT v2 global/long, vi-VN streaming adapter. It handles stable interim/final revisions and per-call monotonic timestamps. Backpressure/error ends protection rather than buffering unbounded audio. It does not automatically rotate streams beyond provider duration limits; that remains a product limitation to handle before long-call release.

Tests verify zero provider opening before both grants, owner-only risk delivery, stopped streams/late-callback rejection on withdrawal, and no processing after decline. These are mocked integration tests, not a physical call validation.

## Your setup steps

1. Open [LiveKit Cloud](https://cloud.livekit.io/), create/select the intended project and obtain its URL, API key and API secret.
2. Edit the existing `C:\LEARNING\fintech-hackathon-research\feasibility-tests\.env` locally. Preserve existing Gemini and Google Cloud settings. Set:

   ```dotenv
   LIVEKIT_URL=wss://YOUR_PROJECT.livekit.cloud
   LIVEKIT_API_KEY=YOUR_KEY
   LIVEKIT_API_SECRET=YOUR_SECRET
   GOOGLE_CLOUD_STT_LOCATION=global
   ```

   Never paste secrets into chat or put them in browser code. Do not replace the existing `.env` with the example template.

3. In PowerShell:

   ```powershell
   Set-Location C:\LEARNING\fintech-hackathon-research\feasibility-tests
   npm run check:creds
   npm test
   npm run typecheck
   npm run bench:webrtc
   ```

4. Open `http://localhost:3400` in two browser profiles. Select different roles. Join the call, test ordinary audio, then grant consent separately. Decline/withdraw and verify the call continues. The existing page is still a consent/cue spike; **it is not yet wired to the new backend media bridge**. Its test-cue buttons produce manual cues, not model detections.

5. For phone testing use an HTTPS origin reachable from the phone. Do not assume a phone's `localhost` points at your PC. Do not publicly expose the development spike as an authenticated production app.

After configuring the local values, tell the coding agent that LiveKit is configured; do not send the values. The next implementation step is the authenticated LiveKit media worker and private websocket delivery connection described below. This requires the Node RTC SDK/native runtime to be validated on the target deployment OS.

## Backend integration contract

Create one bridge per call with a shared compiled KB, Gemini adapter and `googleSttFactory(projectId)`. Supply `sendStatus(identity,status)` and `sendRisk(identity,event)` functions that target authenticated participant sockets. Map role from the server's call membership, never from an untrusted request parameter.

```typescript
const bridge = createCallProtection({
  callId, knowledge,
  extractor: new GeminiCompactExtractorAdapter({ apiKey }),
  stt: googleSttFactory(projectId),
  sendStatus: sendToAuthenticatedParticipant,
  sendRisk: sendPrivateRiskToAuthenticatedParticipant,
});
const owner = bridge.attach(ownerIdentity, 'PROTECTED_USER');
const caller = bridge.attach(callerIdentity, 'REMOTE_PARTICIPANT');
// Only after authenticating each participant's separate consent:
owner.consent(true);
caller.consent(true);
// Only after both grants: subscribe the worker to approved participant tracks.
// Resample each separate track to 16kHz mono, pack 640 int16 samples per frame.
caller.audio(pcm40msFrame); // identity/role already bound, no speaker claim in frame
// Withdrawal: stop/unsubscribe the AI media worker immediately as well.
owner.withdraw();
// End: remove host room references, stop media worker, purge temporary analysis.
bridge.terminate();
```

LiveKit normally auto-subscribes; use manual subscription so AI receives no tracks before consent. See [track subscription](https://docs.livekit.io/intro/basics/rooms-participants-tracks/tracks/) and [Node AudioStream](https://docs.livekit.io/reference/client-sdk-node/classes/AudioStream.html). Ordinary human-to-human tracks remain independent of AI subscription. The host must stop AI track reads on revocation, not only drop frames afterward.

On the protected user's browser, play bundled warning audio/WebAudio and optional haptics from the private risk handler after a user gesture unlock. Never publish cue audio into the call. On revocation clear queued cues and evidence. Actual earpiece/speaker/headphone routing needs human observation; record route, T0/T1/T2/T3a/T3b and clock uncertainty.

## Current limits

The bridge and STT adapter are implemented and typechecked; actual LiveKit track subscription and browser private-event wiring are not yet implemented here. No live private call was captured or sent to providers. Provider privacy eligibility and statistical detection/latency acceptance remain unresolved; use fictional role-play only until approved. Full AI Core ownership details: [AI_CORE_INTEGRATION.md](AI_CORE_INTEGRATION.md).
