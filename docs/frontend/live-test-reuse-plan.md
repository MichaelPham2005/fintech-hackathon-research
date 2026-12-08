# Live Two-Device Test reuse plan

## Scope and sources

This audit precedes the domain/mock implementation. No Live screens, routes, media permissions, timers or dependencies are added. docs/frontend-sot.md is absent; README identifies docs/05_frontend.md as canonical. The completed Self-Test and all ten images in UI Reference/Live-test were inspected. Live details in the canonical document are an outline; the mandatory task rules govern the normalized mock contracts.

## Reuse matrix

| Existing component or model                                  | Current Self-Test responsibility              | Live Test requirement                     | Reuse unchanged | Extend with props     | Extract to shared feature | Create Live-specific wrapper | Notes or risks                                   |
| ------------------------------------------------------------ | --------------------------------------------- | ----------------------------------------- | --------------- | --------------------- | ------------------------- | ---------------------------- | ------------------------------------------------ |
| PublicHeader / app layout                                    | Public navigation, skip link, footer          | Anonymous entry                           | Yes             | —                     | —                         | —                            | Keep feature gates; no login                     |
| PageContainer                                                | Responsive bounds and padding                 | Same onboarding/call shell                | Yes             | —                     | —                         | —                            | No new container system                          |
| Button, Card, Badge, Alert, Tabs, Sheet, Accordion           | Accessible primitives                         | Forms, lobby and sheets                   | Yes             | —                     | —                         | —                            | Keep Radix and semantic tokens                   |
| PhoneFrame                                                   | Reusable phone shell                          | Protected device presentation             | Yes             | —                     | Later if needed           | Yes                          | Already used by fixture preview                  |
| ProtectedPhoneSurface                                        | Scenario, playback and protection             | Participant, microphone and call controls | —               | Yes                   | Presentation later        | Yes                          | Do not fabricate scenario/playback state         |
| ProtectionStatus                                             | Protection state presentation                 | Independent call/AI states                | —               | Yes                   | Later                     | Yes                          | Degraded never means safe                        |
| CallWaveform                                                 | CSS simulated activity                        | Simulated or measured input level         | —               | Source/level later    | Later                     | Yes                          | Mock never implies measured input                |
| TranscriptTimeline / TranscriptUtteranceRow / EvidenceMarker | Auto-scroll, revisions, highlight             | Same transcript with participant labels   | —               | Analysis-shaped input | Later                     | —                            | Preserve row IDs and guarded scroll              |
| EvidenceQuoteCard / AssertionBadge                           | Grounded quote and source                     | Same evidence and speaker lookup          | —               | Analysis-shaped input | Later                     | —                            | Retraction remains history                       |
| ProcessingStageRail                                          | Ordered stage status                          | Same pipeline and degradation             | —               | Analysis-shaped input | Later                     | —                            | Audio → STT → semantic → validation → policy     |
| ObservationCard                                              | Validated findings                            | Same shared findings                      | —               | Analysis-shaped input | Later                     | —                            | Consent/device errors never become findings      |
| RiskAlertCard / PolicyDecisionCard                           | One shared alert implementation               | Same variants and policy                  | —               | Input/actions         | Later                     | Action wrapper               | PolicyDecisionCard is an alias                   |
| UncertaintyCard                                              | Analysis limitations                          | Same limitations                          | Yes             | Optional context      | Later                     | —                            | No identity verification claims                  |
| WarningDetailSheet                                           | Evidence, actions, focus restoration          | Independent stop-AI/end-call actions      | —               | Callbacks             | Later                     | Yes                          | Preserve assertive CRITICAL and mobile sheet     |
| VerificationGuidance                                         | Approved checklist                            | Same safe guidance                        | Yes             | —                     | Later                     | —                            | No standalone VerificationChecklist exists       |
| CapabilityReport / SelfTestResult                            | Event-proven scenario report                  | Event-proven session report               | —               | Report input          | Common sections later     | Yes                          | No scenario completion assumptions               |
| Inline Technical Proof accordion                             | Backend proof                                 | Same verified proof                       | —               | Proof input           | Later                     | —                            | No standalone TechnicalProofAccordion exists     |
| ServiceHealthBadge                                           | Service status                                | AI health separate from RTC               | Yes             | —                     | —                         | Composition                  | Current service health is a placeholder          |
| ExecutionModeBadge / ExecutionDescriptor                     | Simulation vs verified execution              | Always visible simulation label           | Yes             | —                     | —                         | —                            | Flags do not prove real AI                       |
| Analysis types in SelfTestRun                                | Transcript/evidence/observation/policy/stages | Same normalized collections               | Yes             | —                     | Now                       | —                            | Backward-compatible exports; runId denotes owner |
| Self-Test reducer                                            | Playback/reset/grounding                      | Membership, consent, call and AI          | —               | —                     | Grounding helpers only    | New Live reducer             | Playback lifecycle cannot represent Live         |
| Self-Test selectors                                          | Grounding and playback                        | Grounding and two-person authorization    | —               | —                     | Pure grounding now        | New Live selectors           | Do not duplicate support rules                   |
| MockSelfTestService / timelines                              | Per-run playback authority                    | Two-person authority emulator             | —               | —                     | —                         | New mock service             | Structured events; no timers                     |
| Mock snapshot storage                                        | Tab-local simulated runs                      | Actor-scoped latest snapshot              | —               | —                     | —                         | Service restore              | No real evidence persistence yet                 |

## Reference comparison and responsive behavior

References favor clear onboarding, two device cards, independent readiness/consent and phone/transcript/AI hierarchy. Reuse the current >=1280px 360px/flexible/300px layout, tablet phone+transcript with AI accordion and mobile call/evidence/AI tabs. Existing auto-scroll is guarded, sheets restore focus, and reduced motion is supported. The policy card deliberately is not sticky, per the prior user request. These are source-inspection findings; no screenshots were captured.

Do not copy real names, numeric risk scores, invented providers, “Cuộc gọi trực tiếp” or “Xử lý qua AI thật” into mock experiences. Keep pipeline order, separate stop-AI/end-call, and require each participant's own current consent. Re-enable is an authority decision, not a UI toggle.

## Planned routes (not created)

- /live/create — existing gated placeholder; later creation/readiness.
- /live/join/[inviteToken] — invitation inspection/redemption.
- /session/[sessionId]/lobby — two participants, checks and consent.
- /session/[sessionId]/call — protected workspace.
- /session/[sessionId]/result — actual session/partial report.

## Model and file plan

Add src/domain/shared/analysis.ts and analysis-selectors.ts; preserve Self-Test imports with re-exports. Add src/domain/live-test/{session,events,reducer,selectors,service}.ts, src/mocks/live-test-scenarios.ts, src/mocks/mock-live-test-service.ts and src/infrastructure/live-test/composition-root.ts. Add focused tests under tests/unit. Leave UI, routes, flags and dependencies unchanged.

LiveSession preserves the supplied flat analysis collections and adds versions, consent epoch, independent participant/device/RTC state, authorization, health and result. Use explicit state unions. Stable anonymous participant IDs differ from invite tokens. Shared runId identifies the owning run/session, without a fabricated Self-Test scenario ID.

## Mock and integration boundaries

MockLiveTestService is an isolated injected-clock authority emulator, with promise commands and synchronous structured events; no scheduler. Opaque actor access scopes device/consent commands. One-time invitations redeem atomically with idempotent retry. At most two stable participant identities exist. Call start does not require AI consent; AI start requires active call, two connected/ready participants and two current unexpired grants. Decline/timeout is never a risk observation.

Events carry session ID, event ID, stateVersion, consentEpoch and timestamp. Reject duplicates, stale versions and old-epoch analysis. Invalidation clears current analysis. Stop protection preserves call; end disconnects participants. Reconnect restores the latest authority snapshot. Fixtures cover every requested join, consent, disconnect, degradation, stop and end state without component instructions.

A future device adapter owns MediaDevices/Web Audio, input sampling and cue playback. A provider-neutral RTC adapter owns signaling/tracks/mute/disconnect. A backend adapter implements LiveTestService and validates/maps DTOs and authoritative events. RTC does not authorize consent or membership. Health is separate from connectivity. No silent fallback to mock. No real evidence storage until retention/access policy is agreed.

Backend API/WebSocket contracts are absent: an integration blocker, not a domain/mock blocker. The mock is not cross-device transport or production security. Invite expiry and consent duration are injected mock policy values pending backend agreement.

## Phases and future dependencies

1. Audit and document reuse decisions.
2. Domain, reducer, selectors and deterministic mock authority (current task).
3. Create/join/readiness/lobby using existing primitives.
4. Shared analysis presentation and Live warning/result wrappers.
5. Device/RTC/backend adapters, snapshots and reconnect/health.
6. Two-device browser, accessibility and responsive verification.

Later evaluate a QR renderer and an RTC SDK (LiveKit only if backend chooses it). Zod is already installed for DTO validation. Native MediaDevices, Web Audio and WebSocket require no dependency. Install nothing now.

## Verification

Baseline before Live changes: typecheck pass, lint pass, 14 test files / 134 tests pass, production build pass with Self-Test enabled and Live/Auto Demo disabled. No routes or screenshots are added.

## Implemented foundation

The planned domain/mock files are implemented. The Live reducer delegates analysis mutations to analysis-events.ts and state reconciliation to state-invariants.ts; these are pure domain helpers, not UI components. Common ProtectionState and analysis types now live in shared/analysis.ts with compatible Self-Test re-exports. Shared grounding selectors are extracted without changing their behavior. All existing visual components remain unchanged.

Each service instance owns its session registry, actor credentials and subscriptions. Injected clocks and IDs make fixture expiry and event ordering deterministic. The service does not introduce timers, browser storage or a global app store. Expired consent is reconciled on service operations; a future authoritative backend must publish expiry independently. Reconnection restores current membership and snapshot, but invalidated consent must be obtained again before protection restarts. Health recovery alone cannot reactivate AI.

Current analysis is cleared on consent-epoch invalidation; event-proven counts and stage summaries are archived by epoch for result reporting. These summaries are historical proof, never active policy support. Call failure/end disconnects participants. A session ending before pipeline completion reports partial; degraded stages are excluded from completion. Simulation is encoded in every mock snapshot and result, using the existing execution badge when UI is wired later.

New tests cover all nine mock scenarios, two-slot/idempotency rules, independent consent, decline/expiry, stop vs end, degraded/reconnecting states, clone isolation, subscriptions, grounded evidence/retraction, stale versions/epochs, snapshot restore and partial/full reports. Self-Test regression tests remain intact.

Final verification: typecheck pass; lint pass; 16 unit/component test files with 172 tests pass; production build pass with Self-Test enabled and Live/Auto Demo disabled. The route inventory is unchanged. No Playwright or image capture was run for this domain-only change.
