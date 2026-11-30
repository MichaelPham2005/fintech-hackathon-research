# Self-Test warning and outcomes

ST-05, ST-06 and ST-07 are implemented from docs/05_frontend.md; frontend-sot.md is absent in this repository.

## Warning and evidence

RiskAlertCard is the existing policy surface, reused for info, caution, warning and critical. PhoneWarningReport replaces the viewport-level warning sheet with a concise phone summary: assessment, at most two key signs, a short uncertainty notice, and end/stop actions. Evidence and verification checklists live outside the phone in the expandable AI analysis report. Opening a report leaves playback running; the phone toolbar returns without a continue/resume command or a new decision. The outer evidence panel retains EvidenceQuoteCard and transcript deep links for inspecting agent processing. CRITICAL has an assertive live region. Icons remain static and no coach dialogue appears in warning mode.

VerificationGuidance presents the approved independent-channel checklist. Emergency scenarios preserve the emergency-specific guidance. Opening guidance does not verify identity or make a user decision.

## Distinct user actions

SelfTestService.applyUserDecision emits a typed user.decision event. The reducer stores its immutable audit entry.

- continue_protected remains supported by the domain service for adapters; the phone UI does not issue it merely to return from a report.
- stop_protection records protectionStoppedAt while retaining the playing/paused session. Subsequent mock analysis events are suppressed; fixture completion and an explicit end remain possible. Re-enabling protection requires reset.
- end_and_verify records the choice, ends the run and cancels playback. The phone shows a concise report in place; an external technical-details link opens /self-test/[scenarioId]/result?run=<id>.

Warning appearance never invokes an end action. Decisions and retracted/superseded findings remain in history. Selectors exclude unsupported or inactive decisions from current warnings.

## Evidence-based reporting

Capability and pipeline summaries are pure selectors over the normalized run. Completed stages alone do not prove all capabilities: multi-turn context requires final utterances, assertion contrast requires direct and negated/reported evidence, evidence linking requires grounded observations, policy requires supported evidence and completed policy processing, and user control requires a recorded decision. Failed/degraded stages cannot complete dependent capabilities. Early ending produces a partial report. Service degradation history survives recovery.

Technical proof is collapsed by default. Missing provider, configuration, knowledge or measured latency values are explicitly unknown. Optional technicalProof data must identify backend provenance and a real execution mode before it can display verified pipeline labels or the approved non-precomputed-verdict statement. UI simulation always discloses prepared output and never shows that statement. Live-call navigation follows the actual feature flag; police-impersonation recommends otp-negation.

## Snapshot lifecycle

BrowserRunSnapshotRepository stores only synthetic ui_simulation snapshots in sessionStorage, scoped to the tab, bounded to twelve records and thirty minutes since the last save. It validates identity, scenario and normalized event data when reading. Real-mode snapshots are not stored in the browser by this adapter.

The Workspace restores received data without replaying old events. An unfinished restored run is paused and requires reset before replay. Result refresh reloads a valid snapshot; absent/expired data shows a restart path. If storage is blocked, ending still renders a report in the current Workspace. If the server metadata record has expired, restart returns to disclosure to create a new run rather than navigating to a stale run ID.

Backend integration replaces the adapter in src/infrastructure/self-test/composition-root.ts, maps decision commands/events and supplies scoped server snapshots plus measured technicalProof fields. No backend or microphone integration is added here.

## Verification

Tests cover decision transitions, suppressed post-stop analysis, report proof and partial/degraded states, snapshot expiration/isolation, all execution modes, focus restoration, evidence linking, verification guidance and browser navigation through warning, report, refresh and reset. Generated artifacts remain under .cache/.
