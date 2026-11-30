# Self-Test Workspace

The Workspace implements ST-04 from `docs/05_frontend.md` (the requested `docs/frontend-sot.md` does not exist). The supplied reference informs the light phone frame, teal palette, waveform, participant surface and rounded panels. The Workspace follows the specified three-column layout rather than reproducing the reference's disclosure screen or real-AI claim.

## Layout and UI state

- At 1280px and above, the phone column is 360–380px, the transcript/evidence column is flexible, and the AI column is 300–320px.
- At 768–1279px, the phone and transcript stay side by side; AI panels use a lower accordion.
- Below 768px, Radix tabs expose `Cuộc gọi`, `Bằng chứng` and `AI đang xử lý`. One set of panels remains mounted across breakpoints to preserve selection and scroll state.
- A sticky playback controller keeps controls and the execution-mode badge reachable. The decision card sits first in the AI column in normal document flow; it does not stick to the viewport when scrolling. Its decision details expand on demand. On desktop, transcript and evidence share one grouped surface. WARNING and CRITICAL open a Radix sheet, full width on mobile, with evidence access, a close control and a sticky pause/action footer. The latest quote appears first; earlier evidence expands on demand. Dismissal applies to that policy ID; later escalation opens a new sheet.
- Status labels and icons accompany color cues. CSS waveform and stage motion stop under reduced motion. Selected evidence scrolls without animation under that preference.

## Run ownership

`SelfTestWorkspace` receives serializable scenario/run metadata from the existing route. `useSelfTestRun` creates an isolated adapter from the composition root, hydrates a validated copy of the ready mock run, subscribes once, and applies events to `selfTestReducer`. The hook's command lock prevents concurrent playback mutations. Timers remain entirely inside the adapter. Cleanup unsubscribes and stops the run.

All phone, transcript, evidence, processing, observation and policy components read this same `SelfTestRun`. Phone and policy both reuse `ProtectionStatus` and the same active-policy selector. Evidence-dependent findings use `selectUtteranceFindings`; selecting an utterance does not create or validate findings. Transcript progress derives from received utterance timestamps, not a separate clock or component timeline.

The transcript viewport tracks proximity to its bottom. New text scrolls only while the reader is within 80px of the end. Evidence selection scrolls to and focuses the corresponding utterance; selecting it displays referencing evidence and observations, including clearly labelled audit states.

## Controls and limitations

Play, pause, resume, reset, step and stop call `SelfTestService`. The phone's end-call action records end_and_verify and opens the Result report; stop protection is a separate action. Failed commands remain retryable. Unsupported scenario timelines produce a specific unavailable notice and disable play/step; the user can return to the lab. Only `police-impersonation` and `otp-negation` currently have timelines.

This remains an internal `ui_simulation` mode without a generic mode badge. Audio and microphone buttons are disabled with human-readable labels. The waveform is explicitly an activity illustration. Scripted observations and policy outcomes are not real AI results. Browser playback is local; refresh restores a tab-scoped mock snapshot without resuming old events. The UI states that behavior. No backend, mic capture or audio assets are added. The Result route is described in docs/self-test-outcomes.md.

## Verification

Component tests exercise shared run updates, controls, warning/critical sheets, evidence selection/focus, guarded transcript scrolling, reduced-motion scrolling, unavailable playback, hydration isolation and unmount cleanup. Browser tests verify 390/768/1280/1440px layouts, mobile keyboard tabs, tablet accordion, persistent mode badge, playback controls and reduced-motion waveform behavior. Generated screenshots remain under `.cache/visual/`.
