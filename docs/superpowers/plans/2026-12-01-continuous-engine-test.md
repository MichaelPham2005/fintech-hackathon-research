# Continuous engine test

Approved by owner. Generate all five existing fixed-script clips first, then implement continuous capture, streaming STT, configurable semantic cadence and formatted private diagnostics.

## Implementation boundaries

1. Generated assets are under frontend/public/engine-test-audio with exact source text, hashes and audio properties. All text is fictional, under the demo's 100-character bound. No runtime TTS service dependency.
2. Extend the current owner-authenticated backend sessions with POST /continuous start/stop commands. Start accepts intervalMs 3000/4000/5000/8000 and diagnostics opt-in. Buffer latest transcript revisions and analyze newly changed evidence at the cadence. Retain existing validated memory. Keep two-second per-decision budget, bounded queues, expiry/revocation and stale snapshot rejection.
3. Stream browser mono16k PCM as 40ms binary frames on the existing ticket-authenticated WebSocket. Google v2 global/long supplies normalized interim/final revisions. Bound duration to three minutes. Close provider streams immediately on revoke, expiry and socket loss. Respect backpressure, no unbounded buffers or silent drops.
4. Test page provides Start/Stop, interval, explicit diagnostic consent and headset guidance. Automatically play the generated caller clips and advance backend text only when each clip ends. No future script reaches the model. Keep microphone open while server cadence handles inference. Show actual transcript and private formatted JSON for each call, validation, policy and failures.
5. Run component regressions, typechecks, lint/format, real HTTP/WS contract and browser microphone tests with injected providers. Build/restart Docker. Execute bounded real-provider checks only where needed, never present mocks as semantic evidence.

Audio framing, STT segmentation, analysis cadence and retained model context are independent. Continuity does not mean forgetting previous evidence. Preserve ordinary Self-Test behavior and historical artifacts. Update backend PROGRESS.md after milestones.
