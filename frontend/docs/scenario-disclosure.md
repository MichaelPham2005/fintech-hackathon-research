# Scenario Disclosure and Run Launch

ST-03 in docs/05_frontend.md and the latest UI references guide this screen. The requested frontend-sot.md file does not exist.

## Presentation

The page uses a shared PhoneFrame and waveform for the static fixture preview. One summary card contains the scenario, test goal, capability tags, input source and duration. An amber notice identifies the current audio/mic limitations. The optional processing/retention section has been removed to keep the confirmation page concise.

The generic simulation badge is omitted. Scripts, observations and alerts are prepared data; specific notices clarify that the interface does not provide real AI results. The synthetic preview does not play audio or capture microphone input.

## Consent and launch

Consent starts unchecked. The checkbox acknowledges trying synthetic data without recording. It does not assert that real participants have already consented. The notice explains that actual conversations require agreement from the parties and that the user may stop at any time.

The client must send consentAccepted: true before launch. The Server Action validates that acknowledgment as well as feature flags, scenario availability, execution mode and the UUID idempotency key. Consent acknowledgment belongs to the public launch boundary; the existing CreateRunInput domain contract remains unchanged. Real participant authorization remains a backend responsibility before real audio is supported.

The in-flight lock prevents duplicate submissions. Retry preserves the same idempotency key. A successful createRun response must contain an untouched ready run with five unique waiting stages; only then does the page navigate to /self-test/[scenarioId]?run=<id>. Failed requests remain on disclosure. Unmount prevents a late redirect.

## Storage and Workspace

The server's bounded process-local registry stores up to 256 runs for thirty minutes. It stores synthetic metadata, not audio or real conversations. The route validates run IDs and scenario ownership and then renders SelfTestWorkspace. Browser playback uses an isolated adapter and reducer; refresh restores a validated tab-scoped mock snapshot, with reset required before replay. Missing or expired runs use RunUnavailable. Unknown/disabled scenarios retain HTTP 404 guards.

See docs/self-test-engine.md and docs/self-test-workspace.md for domain transitions and Workspace behavior.

## Verification

Tests retain consent gating/revocation, server-side consent rejection, idempotency, error/retry handling, returned-run validation and unmount behavior. Obsolete assertions for the old disclosure layout were removed. Browser tests cover consent, responsive reflow, launch/refresh and transport retry.
