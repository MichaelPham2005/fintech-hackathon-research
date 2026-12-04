# Live Test Device and Audio Check

The check is an explicit step within /live/create for the creator and /live/join/[inviteToken] for the guest. It uses the existing router and does not expose internal session IDs in another URL. Both participants use DeviceCheckStep; finishing it opens a minimal room-waiting step in the same flow. Consent collection and calls remain subsequent features.

## Provider boundary

MediaDeviceService owns transient permission, input selection, level and output state. UI components use its snapshot and commands through useDeviceCheck, never navigator.mediaDevices. The default BrowserMediaDeviceService checks browser compatibility, secure context and network without requesting permission. Only “Cho phép sử dụng micro” calls getUserMedia; the browser's default input is used automatically. If multiple inputs are available after permission, the user can optionally switch from the current input. Device IDs and labels stay inside the adapter and are never included in session updates.

The browser adapter connects the temporary microphone stream to a local Web Audio analyser for the level meter. It does not record, upload or send audio frames. Tracks and analyser resources are stopped and closed when the user continues, returns, changes devices or leaves the step. BrowserAudioCue independently generates a short three-tone cue locally after “Phát âm thanh thử”; manual heard/not-heard confirmation remains separate from microphone permission.

MockMediaDeviceService remains available for deterministic unit tests and injected scenarios. It can supply ready, blocked, missing and error permission outcomes, simulated input levels, output failures, environment states and device-list changes. Permission requests begin only after an explicit user action. Device changes invalidate input and output checks and require explicit retesting. Online/offline and devicechange listeners, pending work, preview timers, input tracks and audio contexts are cleaned up on disposal.

## Session readiness

Only non-identifying check results are sent to LiveTestService.updateDevice, scoped by the participant's existing credentials. Device IDs, input labels, provider objects and audio frames are not sent or stored in the session. Updates are serialized and deduplicated by status; changing level samples do not produce repeated network writes. The service exposes a safe ready-device count to the guest so both room-waiting screens reflect the same authority.

Continuation requires browser support (including partial support with completed checks), a secure context, granted simulated permission, a selected input, detected input, explicit output confirmation and online status. The current result must be saved successfully before entering the room. Save failures have a retry action. The displayed result explicitly concerns technical readiness and does not assess whether a conversation is safe. Neither completion nor any device error starts AI or generates risk observations.

## Validation

Unit/component tests cover simulated permission transitions, changing meter values, missing/error states, independent output confirmation, cue failures, device/network changes, pending-work cancellation, status-only persistence, save retry and cleanup on continuation/unmount. Dedicated speaker/microphone E2E tests are not included; Playwright does not configure fake media devices or automatic media permission grants. The create/join browser tests still cover entry into the check without starting capture. No audio is sent to the session. No new mobile responsive checks are performed. Screenshots and generated output live under .cache/.
