# Self-Test Workspace

## Live backend integration

With `NEXT_PUBLIC_DEFAULT_EXECUTION_MODE=replay_real_pipeline` (the supplied Docker frontend build), the merged phone UI uses the same continuous call controller as `/engine-test`. The phone button starts generated caller audio and one persistent microphone capture. The backend streams Google STT, accumulates revised transcript evidence, runs Gemini on the four-second cadence, validates findings and applies the deterministic policy. Existing phone call, warning and report views and the three outer panels consume the same authorized WebSocket run.

Hang-up immediately releases capture, flushes the final transcript/analysis and retains the owner report. Calling again requests a new owned terminal-session replacement and starts it only from that explicit action. Refresh and reconnect never open the microphone automatically. Microphone and speaker controls mute actual tracks/playback. Startup can be cancelled while permission is pending. Connection loss and inference failures show degraded or reconnecting status while preserving validated evidence. Only the two implemented scripts launch in live mode. Diagnostic JSON remains on `/engine-test`.

Live mode is the application default. The simulation behavior documented below remains available with `NEXT_PUBLIC_DEFAULT_EXECUTION_MODE=ui_simulation` for UI development. Legacy visual tests and CI set this flag explicitly for their build. Live runtime logic is shared in `src/hooks/use-continuous-call.ts`.

The Workspace implements ST-04 from `docs/05_frontend.md` (the requested `docs/frontend-sot.md` does not exist). The supplied reference informs the light phone frame, teal palette, waveform, participant surface and rounded panels. The Workspace follows the specified three-column layout rather than reproducing the reference's disclosure screen or real-AI claim.

## Layout and UI state

- At 1280px and above, the phone column is 360–380px, the transcript/evidence column is flexible, and the AI column is 300–320px.
- At 768–1279px, the phone and transcript stay side by side; AI panels use a lower accordion.
- Below 768px, Radix tabs expose `Cuộc gọi`, `Bằng chứng` and `AI đang xử lý`. One set of panels remains mounted across breakpoints to preserve selection and scroll state.
- The phone frame has a fixed 800px height. Call controls remain pinned below its scrollable content. The transcript/evidence group matches the phone height, with independently scrolling transcript and evidence panels.
- The phone is the interactive app surface: call, warning summary and end-of-call summary stay inside its fixed-height screen with hidden scrollbars. Reports show a concise assessment, at most two key signs and a short uncertainty notice, not evidence cards or verification checklists. The warning has only end-and-verify and stop-protection actions. Opening or reading the report never pauses playback; the toolbar's back control only changes the view and does not issue continue/resume commands or record user decisions. Dismissal applies to that policy ID; later escalation opens a new report. Focus moves to the report heading and returns to the opening control on return.
- The outer transcript, evidence and AI panels visualize agent processing without being covered or blurred by a warning. Detailed evidence, uncertainty and verification guidance are available in the outer AI section's expandable analysis report. A sticky playback controller remains a demo control. Decision details expand on demand; on desktop, transcript and evidence share one grouped surface.
- Status labels and icons accompany color cues. CSS waveform and stage motion stop under reduced motion. Selected evidence scrolls without animation under that preference.

## Run ownership

`SelfTestWorkspace` receives serializable scenario/run metadata from the existing route. `useSelfTestRun` creates an isolated adapter from the composition root, hydrates a validated copy of the ready mock run, subscribes once, and applies events to `selfTestReducer`. The hook's command lock prevents concurrent playback mutations. Timers remain entirely inside the adapter. Cleanup unsubscribes and stops the run.

All phone, transcript, evidence, processing, observation and policy components read this same `SelfTestRun`. Phone and policy both reuse `ProtectionStatus` and the same active-policy selector. Evidence-dependent findings use `selectUtteranceFindings`; selecting an utterance does not create or validate findings. Transcript progress derives from received utterance timestamps, not a separate clock or component timeline.

The transcript viewport tracks proximity to its bottom. New text scrolls only while the reader is within 80px of the end. Evidence selection scrolls to and focuses the corresponding utterance; selecting it displays referencing evidence and observations, including clearly labelled audit states.

## Controls and limitations

Play, pause, resume, reset, step and stop call `SelfTestService`. The pinned red phone button starts a ready run; during a call (including paused playback), it records end_and_verify and opens a concise report inside the same phone. Completed, stopped and failed runs also show this summary. The report uses only supported historical findings, labels partial results and retains uncertainty. Its red phone button resets and immediately starts the same run under one command lock; it does not stop at the ready screen. The demo controller's reset still returns to ready without starting playback.

The external technical-report link remains available after ending; stop protection is a separate action. Failed commands remain retryable. Unsupported scenario timelines produce a specific unavailable notice and disable play/step; the user can return to the lab. Only `police-impersonation` and `otp-negation` currently have timelines.

This remains an internal `ui_simulation` mode without a generic mode badge. Audio and microphone buttons are disabled with human-readable labels. The waveform is explicitly an activity illustration. Scripted observations and policy outcomes are not real AI results. Browser playback is local; refresh restores a tab-scoped mock snapshot without resuming old events. The UI states that behavior. No backend, mic capture or audio assets are added. The Result route is described in docs/self-test-outcomes.md.

## Verification

Component tests exercise shared run updates, compact phone reports, uninterrupted playback while reading, command-free back navigation, external evidence and verification guidance, guarded transcript scrolling, reduced-motion scrolling, unavailable playback, hydration isolation and unmount cleanup. Browser tests cover phone report containment, outer evidence expansion and actions as well as responsive layout and the external technical report. Generated screenshots remain under `.cache/visual/`.
