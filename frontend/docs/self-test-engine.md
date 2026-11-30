# Self-Test domain engine

The requested `docs/frontend-sot.md` file is not present in this repository. This implementation follows sections 7–9, 13 and 14 of `docs/05_frontend.md` and the current task. The engine is now consumed by the Workspace described in `docs/self-test-workspace.md`.

## Ownership and contracts

- `src/domain/self-test/scenario.ts` defines the existing typed scenario catalogue contract.
- `src/domain/self-test/run.ts` defines the normalized run, transcript, evidence, observation, policy, processing-stage and degradation contracts, plus the `SelfTestService` port.
- `src/domain/self-test/events.ts` defines domain events and the reducer envelope. `SelfTestState.run` is the single normalized run consumed by all future panels; its remaining fields track replay safety and failure metadata.
- `src/domain/self-test/reducer.ts` is the pure state transition authority. Selectors derive validated evidence, supported observations, active policy, degradation and control availability.
- `src/infrastructure/self-test/event-validation.ts` validates untrusted envelopes and entities with Zod before they reach the reducer. Developer errors contain no transcript payloads.
- `src/mocks/timelines/` contains timed domain payloads for `police-impersonation` (78 seconds) and `otp-negation` (42 seconds). Synthetic text lives in `src/i18n/vi.ts`. These fixtures contain no component IDs, navigation instructions or real analysis results.

## State transitions

| Action/event       | Transition                                           | Data behavior                                                                                                          |
| ------------------ | ---------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `createRun`        | → `ready / not_started`                              | Creates metadata only; repeated idempotency keys return the same run.                                                  |
| `startRun`         | `ready` → `playing`                                  | Prepares the scenario timeline and schedules events.                                                                   |
| `pauseRun`         | `playing / processing / degraded` → `paused`         | Cancels the timer, preserves position and elapsed fixture time.                                                        |
| `resumeRun`        | `paused` → `playing / degraded`                      | Schedules the remaining delay rather than replaying consumed events.                                                   |
| `stepRun`          | `ready` → `paused`, or pauses an active run          | Consumes exactly one timeline event; completion may become terminal.                                                   |
| `service.degraded` | Active run → `degraded`; paused/ready status remains | Keeps received transcript and evidence. Protection becomes degraded; no active risk decision is exposed.               |
| `service.restored` | `degraded` → `playing`; paused status remains        | Clears explicit service degradation. Failed/degraded stages still need explicit stage recovery.                        |
| `run.completed`    | Active run → `completed`                             | Cancels scheduling and preserves history.                                                                              |
| `stopRun`          | Nonterminal run → `stopped`                          | Cancels scheduling and preserves partial results.                                                                      |
| `run.failed`       | Nonterminal run → `failed / unavailable`             | Preserves received data and failure metadata.                                                                          |
| `resetRun`         | Any status → `ready / not_started`                   | Keeps run ID, clears entities and timestamps, resets stages, increments epoch and rebuilds the timeline on next start. |

Completed, stopped and failed runs reject subsequent incremental events. Restart requires reset. Data and completion events require a started run. Pause affects playback, not the underlying protection finding. The engine does not interpret missing evidence as proof of safety.

## Replay and grounding rules

Each event carries `runId`, `epoch` and an ISO timestamp; `eventId` and `stateVersion` are optional for future transports. The mock supplies both. State versions increase monotonically across the entire run, including resets. Epochs fence off old playback callbacks and entity IDs.

The reducer rejects duplicate event IDs, mismatched run IDs, stale versions and old epochs. Without versions, per-entity timestamps reject stale updates; lifecycle events use the last accepted timestamp. Entity arrays upsert by ID instead of appending duplicate evidence. Same-epoch snapshots preserve retraction tombstones, policy history, omitted stages and explicit service degradation. A new epoch snapshot can replace the state during reconnect.

Validated evidence must quote a nonempty exact substring of a final, unretracted utterance from this run, with the same assertion type. Authorized incident evidence needs a future explicit incident authorization contract and is not accepted as current-run evidence by this engine. Validated observations require validated, grounded evidence. WARNING and CRITICAL require direct assertions for every supporting evidence reference; OTP words in a negated statement cannot trigger them. INFO does not mean the conversation is safe.

Policy decisions are appended to immutable history and supersede the latest decision. Transcript correction or evidence retraction cascades into unsupported observations. A decision that loses support is withdrawn by selectors and protection becomes `withdrawing`; previous decisions remain in history. Retracted evidence cannot be resurrected within the same epoch.

## Adapter lifecycle and backend replacement

`src/infrastructure/self-test/composition-root.ts` selects the adapter. `createSelfTestService()` creates an isolated mock instance without initializing a shared client store. A future feature-local Workspace provider should own this service and use `selfTestReducer` locally. Subscribe once, apply the immediate snapshot and subsequent events, unsubscribe on disposal, and stop playback when leaving the run.

`src/infrastructure/self-test/self-test-service.ts` supplies the existing server launch/read adapter with a bounded, expiring metadata registry shared across server entry bundles. This registry is not a global React application store. Runs expire after 30 minutes; capacity is 256 runs. Expiry and eviction cancel playback and notify active subscribers of failure when the run is nonterminal.

Replace the constructor selected in `composition-root.ts` with a replay/live adapter implementing `SelfTestService`. Map HTTP/WebSocket payloads into these domain models in infrastructure and pass every incoming event through validation. Preserve event IDs, monotonic state versions, epochs, timestamps and run IDs. On reconnect, fetch a snapshot before applying later events. Keep the reducer and panel contracts unchanged. Remove the mock registry option when server persistence owns runs. Execution mode must come from the actual adapter/run response, never from a feature flag.

Timers live exclusively in `MockSelfTestService`, with an injectable scheduler for deterministic tests. Token and epoch guards reject callbacks queued before stop/reset, including subscriber-initiated stop during start/resume. Subscribers receive cloned events through an ordered queue; a consumer throwing or mutating its copy cannot change service state or interrupt other subscribers.

Only the two requested scenarios support playback. Other catalogue entries still support disclosure and metadata creation; attempting to start their missing timeline fails without changing the ready state. No audio files are played, no mic input is captured, and no backend is called. Mode stays `ui_simulation`; feature-specific notices clarify that prepared outcomes are not real AI results.

## Verification

Unit tests cover idempotency, stale events, transcript finalization/correction, evidence grounding/retraction, policy supersession, degradation/failure, reset epochs, OTP negation, deterministic playback, pause timing, step, queued callbacks after stop/reset, subscriber isolation, expiry and adapter isolation. Existing disclosure/launch tests remain part of the unit suite. Production launch browser tests check run creation, refresh recovery and retry behavior.
