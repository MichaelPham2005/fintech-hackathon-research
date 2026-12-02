# Self-Test UI inspection — 2026-12-02

## Scope and evidence

Inspected the running `http://localhost:3000` UI in Chrome: catalogue, police-impersonation disclosure, ready workspace, microphone startup, user-turn waiting/listening, critical warning, and completed report. Screenshots were captured in the review conversation at those phases; they are not saved as repository image files. No application code was changed for this inspection.

This was one desktop walkthrough, including an initially narrow window and then a maximized window. It is not a mobile-device or accessibility certification. Caller lines produced actual displayed findings and a critical decision. No protected-user transcript appeared, so this walkthrough does not establish successful microphone transcription. The microphone was muted during inspection and released on completion.

## Observations

| Phase            | Observed issue                                                                                                                                      | Recommended focus                                                                                                                                                              |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Catalogue        | Eight cards, six unavailable, plus filters and technical descriptions dilute the two usable choices.                                                | Prioritize available cases and move unavailable cases below them.                                                                                                              |
| Entry            | Large preview, scenario metadata, capability tags, limitations and consent require substantial scrolling before starting.                           | Case title, one sentence explaining the experience, consent and one primary start action. Preserve provider disclosure.                                                        |
| Ready            | Empty transcript, empty evidence, empty findings and repeated protection messages occupy most of the workspace.                                     | One clear start action and a short explanation; defer empty technical panels.                                                                                                  |
| During call      | Phone, transcript, evidence column and analysis column repeat quotations and decisions. Header and timeline push phone controls below the viewport. | Phone and conversation as primary surfaces; collapse agent details by default.                                                                                                 |
| User turn        | “Đến lượt bạn” appears as small text in the top bar and phone. “Đang nghe…” also appeared.                                                          | Large, distinct microphone cue in the phone: “Đến lượt bạn — hãy trả lời”. Show separate waiting, hearing speech and mic-muted states. Keep the cue visible without scrolling. |
| Turn progression | Caller progressed through three clips without an intentional spoken reply from the reviewer; no user transcript appeared.                           | Investigate audio-level turn detection versus noise/echo. Do not treat the listening indicator as proof that STT recognized speech.                                            |
| Critical warning | Phone switches to warning details, but outer evidence/findings remain extensive. Reason text is generic: “phát hiện tổ hợp tín hiệu”.               | One short evidence-backed reason and one immediate action, with optional details.                                                                                              |
| Completed        | Phone retains critical report; side panel says “Đã rút lại hoặc không còn áp dụng”. Top bar offers “Thử lại thao tác”.                              | Distinguish historical call findings from active protection. Use a clear completed state and a labeled replay action.                                                          |
| Completed        | Duplicate quote cards and findings repeat the same transfer sentence. Report content competes with disabled call controls.                          | Lead with result, two or three reasons and next action; group duplicate quotations; place full transcript and technical information in expandable sections.                    |

The processing timeline displayed audio/STT as skipped during the caller-script-only decisions. This may describe the particular analyzed input, but currently reads as a whole-call status. It needs clearer scope if retained.

## Proposed information hierarchy

```mermaid
flowchart LR
    A[Choose an available case] --> B[Short introduction and explicit consent]
    B --> C[Start call]
    C --> D[Caller speaking: listen]
    D --> E[Your turn: prominent microphone cue]
    E --> F[Speech detected: listening]
    F --> D
    D --> G[Risk warning: reason and immediate action]
    G --> H[End call]
    E --> H
    H --> I[Summary: result, main evidence, next step]
    I --> J[Optional transcript and agent details]
```

During the call, show only the current turn, the conversation and any actionable warning by default. Agent stages, evidence metadata and complete findings remain available through an explicit details control. After the call, allow more explanation while keeping the default summary short.

## Next implementation priorities

1. Correct completed-state messaging and verify noise/echo cannot silently advance turns.
2. Make the phone and speaking cue fit the viewport; make muted versus listening unambiguous.
3. Collapse repeated technical content during the call.
4. Present one concise result with key evidence and an immediate action after completion.
5. Repeat the screenshot walkthrough at desktop and mobile widths, including a deliberate fictional spoken reply and a provider failure.

## Final verification record — 2026-12-02

Implemented Tasks 1–6 and Task 8 of `docs/superpowers/plans/2026-12-02-self-test-focus-ui.md` and verified on branch `feat/feasibility-benchmarks`:

- **Automated checks:**
  - `npm --prefix backend test`: **66 / 66 passed**
  - `pnpm --dir frontend test`: **40 / 40 files, 302 / 302 tests passed**
  - `pnpm --dir frontend lint` (`eslint . --max-warnings=0`): **0 errors, 0 warnings**
  - `pnpm --dir frontend typecheck` (`next typegen && tsc --noEmit`): **0 errors**
  - `pnpm --dir frontend build`: **succeeded**
  - `git diff --check`: **clean**
  - `"lượt thử"` scan across `frontend/src/`: **0 matches**
- **Visual geometry screenshots inspected (`frontend/docs/assets/self-test-focus/`):**
  - Desktop (`1440×900`): `desktop-consent.png`, `desktop-ready.png`, `desktop-details.png`, `desktop-info-phone.png`, `desktop-caution-phone.png`, `desktop-critical-phone.png`, `desktop-completed.png`
  - Mobile (`390×844`): `mobile-consent.png`, `mobile-ready.png`, `mobile-details.png`, `mobile-info-phone.png`, `mobile-caution-phone.png`, `mobile-critical-phone.png`, `mobile-completed.png`
  - Confirmed: entry consent & Start button fit above the desktop fold; two-area active layout with collapsed `Chi tiết agent` accordion; all three active phone states (`info` pill, `caution` floating pop-up, `critical` pinned bottom action dock) fit with zero internal phone scrolling and zero text overlap; post-call view preserves historical verdict (`Nguy cơ nghiêm trọng`) with `Thử lại` and `Chọn tình huống khác`.
- **Remaining limitations:**
  - Headless browser geometry captures (`frontend/tests/focus-layout-browser.mjs`) use deterministic WebSocket snapshots and do not exercise a physical microphone or live acoustic echo/speaker bleed. Live speech transcription and physical mic/speaker turn-taking must still be verified on a real device with headphones/speakers.
