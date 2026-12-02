# Self-Test Focus UI Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended when delegation is explicitly selected) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the self-test easy to start, participate in, and understand afterward, while preserving real backend results, privacy and recent audio fixes.

**Architecture:** Reuse the existing Next.js components, continuous-call hook, private backend events and deterministic risk policy. Derive presentation from shared call state; separate active protection from historical call assessment. Keep the application workflow unchanged except for demonstrated turn-taking defects and presentation fixes.

**Tech Stack:** Next.js 16.4.6, React, TypeScript, existing Radix Accordion and Button components, CSS, Zod event validation, Vitest/Testing Library, existing Node backend tests.

---

## 1. Validated design and scope

This plan incorporates the owner's requirements and both agents' reviewed additions. It is a planning deliverable; none of its implementation tasks are marked complete.

Source inspected on 2026-12-02: branch `feat/feasibility-benchmarks`, HEAD `7f636cf` (`Fix cold-start audio frame rate limit and keep retry button in LiveTurnBar`). Before execution, recheck HEAD and diffs because another developer may be working in this repository.

Inspection evidence: `frontend/docs/self-test-ui-inspection.md`. Screenshots of entry, ready, startup, user turn, critical warning and completion are in the conversation, not image artifacts checked into Git. This walkthrough did not establish successful protected-user STT: no protected-user transcript appeared.

### Chosen approach

Use progressive disclosure within the current page. This retains a usable developer demonstration without making ordinary participants read the diagnostic dashboard.

Alternatives considered:

| Approach | Benefit | Cost | Decision |
|---|---|---|---|
| Keep four columns, reduce font sizes | Small code change | Keeps duplicated content and makes reading harder | Reject |
| Phone-only experience | Strong focus | Hides useful live transcript and makes diagnosis harder | Defer |
| Phone + conversation, optional agent details | Clear turn-taking with accessible evidence | Requires layout and state presentation changes | Select |

### Before, during and after

```mermaid
flowchart TD
  A[Case introduction and consent] --> B[Start test]
  B --> C[Caller speaking]
  C --> D[Your turn: microphone state and manual completion]
  D --> E[Listening: speech activity detected]
  E --> C
  D -->|Manual completion| C
  C --> F[Evidence-backed warning: short reason and action]
  F --> G[End and verify]
  D --> G
  G --> H[Historical result: key signals, quotes, action]
  H --> I[Try again or choose another case]
  C -. optional .-> J[Agent details]
  H -. optional .-> J
```

The diagram is an interaction model. A warning does not itself imply microphone capture stopped. Muted, degraded and error states override the relevant status copy without erasing a still-supported warning.

### Non-negotiable behavior

- Two primary desktop areas: phone and live conversation with one compact risk card. Mobile stacks these without horizontal page overflow.
- Sticky compact turn cue remains visible when phone warning details replace the call surface. The same state drives a larger cue inside the phone.
- Keep `Tôi đã nói xong` in the sticky bar during `waiting-user` and `user-speaking`, including when muted. One click advances at most once; no scrolling required.
- Manual completion does not certify recognized speech, discard an in-flight STT final, or create a fabricated user utterance.
- A later failed inference retains a supported warning and shows an interruption notice. Corrections, invalidated evidence and explicit retractions still take effect.
- Completion stops active protection but preserves historical findings. Never use “Đã rút lại” merely because the call ended.
- Real model findings and validated policy outputs supply risk content. UI labels and instructions may be static; risk conclusions may not be fixture-driven.
- Preserve consent/revocation, private events, data deletion, existing provider deadlines and the four-second self-test analysis cadence.
- No model/prompt/provider sweep, new agent framework, production architecture change or automatic paid experiment.

## 2. File ownership

| File | Responsibility / intended change |
|---|---|
| `frontend/src/components/self-test/scenario-disclosure.tsx` | Compact introduction, consent and primary action |
| `frontend/src/components/self-test/self-test-workspace.tsx` | Phase composition, two-area layout, optional agent details |
| `frontend/src/components/self-test/workspace/live-turn-bar.tsx` | Sticky cue and manual completion/retry controls |
| `frontend/src/components/self-test/workspace/protected-phone-surface.tsx` | Phone turn cue, real controls, viewport sizing |
| `frontend/src/components/self-test/workspace/phone-report.tsx` | Warning and historical report content |
| `frontend/src/components/self-test/workspace/ai-panels.tsx` | Compact risk card; detailed analysis inside accordion |
| `frontend/src/components/self-test/workspace/transcript-timeline.tsx` | Primary conversation, source-linked highlights |
| `frontend/src/components/self-test/workspace/workspace.css` | Responsive layout, sticky cue, warning scroll clearance |
| `frontend/src/components/self-test/self-test-result.tsx` | Scannable final report and execution facts |
| `frontend/src/components/feedback/execution-mode-badge.tsx` | Preserve existing full-pipeline verification semantics |
| `frontend/src/domain/self-test/selectors.ts` | Explicit historical-result selection; active warning behavior |
| `frontend/src/hooks/use-continuous-call.ts` | One-shot manual advance and demonstrated turn/noise fixes only |
| `frontend/src/infrastructure/self-test/voice-activity-detector.ts` | Local audio-level gate; adjust only with reproducible evidence |
| `frontend/src/i18n/vi.ts` | All new Vietnamese copy and accessibility labels |
| `frontend/tests/unit/*.test.ts[x]` | Behavioral regressions listed per task |
| `frontend/docs/self-test-ui-inspection.md` | Extend with final observations and actual screenshot evidence locations |

Prefer existing files and components. Add `workspace/turn-cue.tsx` only to share the actual cue rendering; add `domain/self-test/execution-facts.ts` only for shared tested execution classification. Do not create parallel runtime contracts.

## Task 1: Freeze baseline and preserve inherited fixes

**Files:** inspect the files above plus `backend/src/server.ts`, `backend/src/self-test/run.ts`, `backend/src/streaming-speech.ts`, `frontend/AGENTS.md` and applicable Next.js documentation.

- [ ] Record `git status --short --branch`, `git log -5 --oneline`, `git diff --stat` and existing staged changes. Do not stage or modify `CallShield_VN_AI_Handoff_b0ce0f9/`.
- [ ] Re-read the reviewed design and runtime hook. Confirm these exact invariants in the current source:
  - Startup audio-rate allowance is `50 + floor(elapsed / 40)` with the existing total-duration bound.
  - `onAdvance` runs after successful playback start, not on playback end.
  - Sealed STT prefixes/boxes survive revisions without duplicating old speech.
  - The live bar retains retry after error/stopped states.
  - Current VAD is RMS-based with 30 silent 40ms frames (1.2 seconds); it is not a semantic speech classifier.
- [ ] Run baseline checks from the repository root:

```powershell
npm --prefix backend test
pnpm --dir frontend test
pnpm --dir frontend lint
pnpm --dir frontend typecheck
```

Expected: capture actual counts and exit codes. A failure blocks only dependent edits; diagnose it rather than silently updating snapshots. No prior test count is assumed current.

- [ ] Isolate implementation using the using-git-worktrees skill if another agent is editing the current checkout. Preserve existing work and environment files; never copy credentials into tracked artifacts. Do not commit generated `next-env.d.ts` changes.

## Task 2: Correct active versus historical assessment

**Modify:** `selectors.ts`, `ai-panels.tsx`, `phone-report.tsx`, `self-test-result.tsx`, `vi.ts`.
**Tests:** `self-test-warning-result.test.tsx`, `self-test-live-workspace.test.tsx`, `self-test-workspace.test.tsx`.

- [ ] Extend existing behavioral fixtures to cover: warning followed by timeout; completed warning; completed partial analysis; revised evidence that invalidates a warning; INFO followed by degradation. Reuse `scenarioState` and `decide` from `frontend/tests/unit/self-test-fixture.ts`.
- [ ] Add an independent historical selector with this intended contract, keeping active protection gating unchanged:

```ts
export function selectHistoricalPolicy(run: SelfTestRun) {
  const latest = selectLatestPolicy(run);
  return latest && isPolicySupported(run, latest) ? latest : undefined;
}
```

Do not search backward and resurrect an older severe decision after a valid correction. If partial analysis exists, pair the retained historical decision with a visible incomplete-analysis notice. An INFO result during degradation cannot be presented as safety certification.

- [ ] Run the relevant existing test files before editing presentation; confirm assertions expose the withdrawn/completed mismatch. Then use historical selection only in completed/report surfaces. Keep active warning plus interruption notice together during a later failed turn.
- [ ] Replace completed retry/error wording with actual completion wording and explicit replay control. Genuine failures still offer retry. Preserve the existing error recovery callback.
- [ ] Rerun:

```powershell
pnpm --dir frontend exec vitest run tests/unit/self-test-warning-result.test.tsx tests/unit/self-test-live-workspace.test.tsx tests/unit/self-test-workspace.test.tsx
```

Expected: supported historical verdict retained; active protection stopped; invalidated findings not resurrected.
- [ ] Review and commit only this cohesive state-presentation fix with message `fix: separate completed assessment from active protection` if implementation commits are authorized.

## Task 3: Reliable shared turn cue and manual completion

**Modify:** `live-turn-bar.tsx`, `protected-phone-surface.tsx`, `self-test-workspace.tsx`, `use-continuous-call.ts`, `vi.ts`, `workspace.css`.
**Optional create:** `workspace/turn-cue.tsx` to render shared cue content.
**Tests:** `continuous-controls.test.tsx`, `self-test-live-workspace.test.tsx`, `voice-activity-detector.test.ts`.

- [ ] Extend the existing mocked microphone/audio harness. Test caller playback cannot advance from incoming PCM; waiting-user and user-speaking allow one manual completion; repeated clicks do not schedule duplicate audio; muted microphone still allows manual completion; consent withdrawal cancels a pending advance.
- [ ] Define a single presentation mapping used by both cue placements:

| Runtime state | Visible cue | Manual action |
|---|---|---|
| idle / starting | Ready / opening microphone | Start / disabled connecting |
| running | Người gọi đang nói… | No manual reply completion |
| waiting-user + unmuted | Đến lượt bạn nói · Micro đang mở | Tôi đã nói xong |
| user-speaking + unmuted | Đang nghe bạn nói… | Tôi đã nói xong |
| waiting-user or user-speaking + muted | Micro đang tắt · Bật micro để trả lời | Tôi đã nói xong remains available |
| stopping | Đang kết thúc… | Disable repeat actions |
| error | Connection/capture interruption | Retry |
| finished | Script completed, ready to finish | Finish |
| completed session | Lượt thử đã hoàn tất | Thử lại / Chọn tình huống khác |

Muted copy takes precedence over an old user-speaking indication. Reset the local activity gate on mute/unmute so muting cannot masquerade as a completed spoken answer. Do not reset or discard provider transcript revisions.

- [ ] Keep the manual control outside the phone body. Guard duplicate progression synchronously using the existing session flags; disable the UI as soon as progression begins. Manual advancement while backend caller registration is pending must be remembered and executed once when ready.
- [ ] Reproduce speaker bleed with the fixed synthetic caller clips and a consenting tester, once with headphones and once through laptop speakers. Record phase transitions and clip starts, not raw ambient conversation. Existing VAD reset on caller end must remain.
- [ ] Apply a noise/echo change only after reproduction identifies a mechanism. Never mute/drop user PCM throughout caller playback, require a successful Gemini call to advance, or claim RMS activity proves speech recognition. If local gating cannot distinguish echo, retain the manual fallback and report the limitation rather than guarantee elimination of noise.
- [ ] Run the three affected test files. Verify waiting/listening transitions remain event-based and the 1.2-second current pause threshold is not accidentally changed by UI work.
- [ ] Use `role="status"` for one polite announcement source. Both cues may be visible, but mark the duplicate visual text to avoid duplicate announcements. Respect reduced motion and use icon/text in addition to color.

## Task 4: Compact disclosure and focused active layout

**Modify:** `scenario-disclosure.tsx`, `self-test-workspace.tsx`, `ai-panels.tsx`, `workspace.css`, `vi.ts`.
**Tests:** `scenario-disclosure.test.tsx`, `self-test-workspace.test.tsx`, `self-test-live-workspace.test.tsx`.

- [ ] Preserve consent semantics and provider disclosure. Replace the large metadata table with one short introduction; move learning objectives, preview and limitations into optional details. The start button must remain a real button disabled until explicit consent.
- [ ] Arrange the active page as phone plus conversation/risk. Move existing `AiPanels`, `EvidencePanel` and `ProcessingStageRail` into a keyboard-accessible `Chi tiết agent` accordion using the current Radix components. Avoid mounting duplicate copies of panels/element IDs.
- [ ] Use this layout foundation in existing CSS, adjusting current conflicting width/grid rules rather than appending an uncontrolled override stack:

```css
.ws-focus-layout {
  display: grid;
  grid-template-columns: minmax(280px, 360px) minmax(0, 1fr);
  gap: 24px;
  align-items: start;
}
.ws-live-turn-bar { position: sticky; top: 12px; z-index: 20; }
@media (max-width: 767px) {
  .ws-focus-layout { grid-template-columns: minmax(0, 1fr); }
}
```

Check actual site-header positioning and use its real occupied height for sticky offset if it is fixed/sticky. The bar must not cover keyboard focus or consume most of a small viewport.

- [ ] Keep one compact risk card outside the phone and preserve the phone's warning intervention. At INFO, use calm monitoring copy; do not label every neutral observation as danger. At warning, show one short reason and one action from supported backend state. Do not truncate by arbitrary character count or invent a scenario-specific conclusion.
- [ ] Update behavioral assertions: primary conversation visible; details initially collapsed; opening accordion reveals findings and stages; evidence navigation opens the relevant details before focusing the target. Do not preserve redundant hidden DOM solely to satisfy old tests.
- [ ] Run the three affected files and lint. Check empty ready state has no four competing empty panels.

## Task 5: Phone sizing and warning scroll clearance

**Modify:** `protected-phone-surface.tsx`, `phone-report.tsx`, `workspace.css`.
**Tests:** `self-test-warning-result.test.tsx` plus browser inspection.

- [ ] Inspect the current phone-body/footer scroll relationship. Keep one scroll owner for warning text and place actions in normal flex flow below it where possible:

```css
.ws-phone-screen { display: flex; flex-direction: column; min-height: 0; }
.ws-phone-body { flex: 1 1 auto; min-height: 0; overflow-y: auto; }
.ws-warning-controls { flex: 0 0 auto; }
```

Apply rules to the actual rendered classes. If actions must overlay the body, reserve their measured height plus safe-area inset; fixed guessed padding is insufficient for wrapped buttons and enlarged text.

- [ ] Remove the redundant footer label that overlaps the call button. Preserve accessible names, black outline, real elapsed timer, mic/speaker behavior and focus restoration when warning opens/closes.
- [ ] At 1440×900 ensure the active phone, top speaking cue and primary controls fit without page scrolling. At 390×844 ensure the main action is accessible and warning content can scroll completely above it. At 200% zoom allow natural page scrolling rather than shrinking text.
- [ ] Inspect long reason/action text, not only the three short fixed caller lines. Confirm last paragraph and action buttons never overlap. Use screenshots, because jsdom does not verify geometry.

## Task 6: Short final report and truthful processing facts

**Modify:** `phone-report.tsx`, `self-test-result.tsx`, `transcript-timeline.tsx`, `vi.ts`.
**Optional create:** `domain/self-test/execution-facts.ts`.
**Tests:** `self-test-warning-result.test.tsx`, `status-badges.test.tsx`.

- [ ] Render completion in this order: historical verdict and incomplete-analysis notice if applicable; immediate action; two or three key validated signals with supporting quotations; replay and catalogue actions; expandable full transcript and technical proof. Do not discard additional findings from state.
- [ ] Group repeated quote display by utterance ID plus exact quote while keeping all linked observation IDs. A single quotation can support multiple distinct findings; do not deduplicate the underlying canonical findings.
- [ ] Derive separate execution facts. Minimum successful semantic-analysis predicate:

```ts
const semanticSucceeded =
  run.mode !== 'ui_simulation' &&
  run.technicalProof?.source === 'backend' &&
  !!run.technicalProof.semanticModelLabel &&
  run.technicalProof.usedPrecomputedVerdict === false &&
  run.stages.some(s => s.id === 'semantic_analysis' && s.status === 'complete');
```

Confirm the current backend actually supplies these fields and stage semantics. If it cannot distinguish a current success from an earlier success plus a later failure, show the successful-analysis fact with an explicit partial/interrupted qualifier. Never use model-label presence alone as proof. Keep `isPipelineVerified` intact: a scripted-text run with skipped STT is not a fully verified audio pipeline.

- [ ] Test real text-only analysis, real speech analysis, precomputed simulation, model-configured-but-failed, and successful earlier analysis followed by degradation. Display no “AI completed” claim for a missing/failed result.
- [ ] Label replay `Thử lại`; link `Chọn tình huống khác` to `/self-test`. Replay creates a fresh authorized run using the existing restart action; it must not reactivate the old session.
- [ ] Run both affected test files. Verify the Result page and embedded report agree on the supported historical verdict.

## Task 7: Final verification and handoff

**Modify:** inspection document; add final acceptance record under `frontend/docs/` only if it would otherwise overload that document.

- [ ] Run from the repository root, preserving full outputs locally without credentials:

```powershell
npm --prefix backend test
pnpm --dir frontend test
pnpm --dir frontend lint
pnpm --dir frontend typecheck
pnpm --dir frontend build
git diff --check
git diff --stat
git status --short
```

Expected: zero failures/errors for the final source. Record actual test counts; passing mock tests do not certify real STT or physical microphone behavior.

- [ ] Use computer-use tooling against the running frontend/backend. Do not stop an unrelated server or assume it loads edited source: establish current build provenance. Never use `feasibility-tests/` to launch this application. Existing Playwright config targets separate ports 3100/3101 and simulation defaults; passing that suite alone does not validate localhost:3000 real-call behavior.
- [ ] Capture these states at desktop 1440×900 and mobile 390×844: disclosure, ready, caller speaking, waiting-user, user-speaking with a deliberate fictional reply, muted, warning details, degraded warning and completion. Record which states were provider-measured versus deterministic fixtures. If physical speech input is unavailable, mark the spoken test blocked and do not invent transcripts.
- [ ] With keyboard only, reach consent, start, manual completion, agent accordion, warning actions and replay. Check reduced motion, visible focus and no duplicate status announcements.
- [ ] Verify at both widths: no hidden primary action, no phone-button text overlap, no horizontal page overflow, both cues agree, optional details remain discoverable, quote navigation works after opening details.
- [ ] Verify final source diff preserves startup rate allowance, playback-start advancement, sealed STT behavior, retry, warning-on-degradation, consent and cancellation. Review changes for unsupported danger highlights and duplicated report contracts.
- [ ] Update the inspection record with actual results, screenshot locations and remaining limitations. Do not claim echo elimination, latency acceptance or speech recognition from visual inspection alone.
- [ ] Stage exact reviewed files only. If commits/push are authorized at execution time, use cohesive commits; never include environment files, credentials, unrelated handoff assets or generated build files.

## Acceptance checklist

- [ ] At 1440×900, introduction/consent/start fit above the fold at normal zoom.
- [ ] Active view has two primary areas and optional accessible agent details.
- [ ] Sticky cue and phone cue agree; warning overlay does not hide the only turn indicator.
- [ ] Manual completion works once while muted, listening or awaiting backend caller registration.
- [ ] Caller audio/PCM during playback does not advance the user turn; noise/echo limits are measured and disclosed.
- [ ] Overlap revisions preserve sealed transcript boxes and ordering.
- [ ] Phone actions never obscure the last warning text, including wrapped text.
- [ ] Inside the simulated phone, all three active states (**Begin protect**, **Warning protect**, **Need to stop**) show their protection status, warning alert, and primary action buttons immediately with **zero vertical scrolling inside the phone** while preserving the real call UI.
- [ ] User-facing `"lượt thử"` / `"Lượt thử"` wording is completely removed across the Self-Test UI and replaced with natural call/session phrasing (updated tests pass).
- [ ] Supported warning remains visible alongside later interruption; corrections still clear invalid findings.
- [ ] Completion shows a historical supported verdict and stops active protection without saying it was retracted.
- [ ] Report includes concise signals/quotes/action and both post-call CTAs.
- [ ] Semantic-analysis and STT badges reflect independently supported execution facts.
- [ ] Final regressions/lint/types/build pass and desktop/mobile screenshots are inspected.

---

## Task 8: Zero-scroll simulated Phone states (Begin protect, Warning protect, Need to stop) & remove `"lượt thử"` copy

### Owner-flagged issues & reference screenshots

All three screenshots below were captured from the live simulated phone during an active call and show the same root layout flaw: inside the fixed phone viewport (`--ws-phone-height`, giving `.ws-phone-content` ~340–420px of visible height), stacking large cards vertically forces the user to **scroll inside the phone** to see protection status, warnings, or critical stop buttons.

#### 1. Begin protect (`info` / `Bảo vệ đang hoạt động`)
![Begin protect state requiring vertical scroll inside phone](./assets/phone-1-begin-protect.jpg)
- **Problem:** Avatar, caller title, notice, elapsed timer, waveform, observation pill (`Tự nhận cơ quan/cán bộ`), and a tall `Bảo vệ đang hoạt động` card (~190px) stack to >530px inside `.ws-phone-content`. Seeing the protection card requires scrolling the caller header completely off the top of the phone.

#### 2. Warning protect (`caution` / `warning` — `Cần thận trọng`)
![Warning protect card pushed below fold and clipped on scroll](./assets/phone-2-warning-protect.jpg)
- **Problem:** The amber `Cần thận trọng` card (heading + `Vì sao cần thận trọng?` + `Bạn nên làm gì ngay?` + `Xem chi tiết cảnh báo`) sits below the waveform in normal scroll flow. If the user does not scroll inside the phone, they miss the warning completely; scrolling clips the caller UI off the top.

#### 3. Need to stop (`critical` — `Chi tiết cảnh báo`)
![Critical warning screen pushing action buttons completely below fold](./assets/phone-3-need-to-stop.jpg)
- **Problem:** Changing `.ws-warning-controls` to `position: static` inside `.ws-phone-content` fixed button overlap, but pushed **`Kết thúc và xác minh`** and **`Dừng bảo vệ`** completely below the fold. The user sees only text and zero action buttons unless they scroll down.

#### 4. Remove `"lượt thử"` terminology
- The phrase `"lượt thử"` / `"Lượt thử"` appears in ~24 user-facing strings in `frontend/src/i18n/vi.ts` (headers, consent box, breadcrumbs, report titles, purge/end buttons, error messages) and feels artificial/test-harness-like instead of a real call-protection experience.

---

### Proposed solution (verified against current `protected-phone-surface.tsx`, `phone-report.tsx`, `focus-layout.css`, `vi.ts`)

**Modify:** `frontend/src/components/self-test/workspace/protected-phone-surface.tsx`, `frontend/src/components/self-test/workspace/phone-report.tsx`, `frontend/src/components/self-test/workspace/ai-panels.tsx`, `frontend/src/components/self-test/workspace/focus-layout.css`, `frontend/src/components/self-test/workspace/workspace.css`, `frontend/src/i18n/vi.ts`, and affected unit tests.

- [ ] **State 1 — Begin protect (`info` / monitoring) fits 100% without scrolling:**
  - Keep the real call UI (compact avatar, caller name, timer, waveform, speaker/hangup/mic footer) visible as one unclipped screen.
  - Replace the tall inline `<PolicyDecisionCard compact>` box during `info` / `active` state with a **single compact status pill** inside the call screen (e.g., `🛡 Bảo vệ đang hoạt động`, optionally with a 1-line neutral signal chip if present — no multi-paragraph card and no `Xem chi tiết cảnh báo` button when there is no warning yet).
  - Verify total height of the call screen content (`TurnCue` + compact avatar/title/timer + waveform + status pill) stays strictly `<=` `.ws-phone-content` height at `1440×900` so **zero scrolling occurs**.

- [ ] **State 2 — Warning protect (`caution` / `warning`) appears as an in-phone floating pop-up / heads-up overlay over the real call UI:**
  - Preserve the real call screen (caller info, waveform, and pinned bottom `.ws-call-footer` with speaker/hangup/mic controls remain visible).
  - When `policy.level` escalates to `'caution'` or `'warning'`, render a **non-scrolling floating heads-up banner / compact pop-up sheet** anchored inside `.ws-phone-screen` (above `.ws-call-footer` or just below `.ws-phone-toolbar`, like a native iOS/Android CallShield heads-up alert, **never** buried below the fold inside `.ws-phone-content`).
  - Keep the pop-up concise so it fits immediately without scrolling:
    - Risk level badge (`Cần thận trọng` / `Cảnh báo rủi ro`) + dismiss/minimize toggle (`×`) if the user wants to peek at the waveform
    - One short immediate action line (`policy.actionVi` or concise summary)
    - Compact action button: **`Xem chi tiết`** (opens `Chi tiết cảnh báo` with immediate actions)
  - Maintain keyboard accessibility (`aria-live="assertive"` or polite status without duplicating `LiveTurnBar` announcements) and `prefers-reduced-motion` support.

- [ ] **State 3 — Need to stop (`critical` / `Chi tiết cảnh báo`) pins action buttons permanently at the bottom of `.ws-phone-screen`:**
  - Move `.ws-warning-controls` (**`Kết thúc và xác minh`** + **`Dừng bảo vệ`**) **out of the scrolling `.ws-phone-content`** and render it as a dedicated **`flex: 0 0 auto` footer sibling inside `.ws-phone-screen`** (mirroring how `.ws-call-footer` works for the call screen).
  - Structure inside `.ws-phone-screen` when `view === 'warning'`:
    ```
    .ws-phone-screen (display: flex; flex-direction: column; height: 100%)
      ├── .ws-phone-status + .ws-phone-toolbar (flex: 0 0 auto)
      ├── .ws-phone-content (flex: 1 1 auto; min-height: 0; overflow-y: auto)  <-- ONLY text/signs scroll here
      ├── .ws-warning-controls (flex: 0 0 auto; border-top; padding: 10px 0)   <-- ALWAYS visible, zero scroll, zero overlap!
      └── .ws-home-indicator (flex: 0 0 auto)
    ```
  - Tighten spacing inside `PhoneWarningReport` (compact heading size, tighter gaps, concise `Điểm cần lưu ý` bullets, move the verbose `Bằng chứng và phân tích chi tiết nằm ở các mục bên ngoài điện thoại` hint into compact muted caption or omit when space is tight) so the core warning, 2 key signs, AND both action buttons all fit immediately on screen with **zero scrolling and zero text clipping**.

- [ ] **Remove `"lượt thử"` / `"Lượt thử"` across `frontend/src/i18n/vi.ts` (and update any test assertions matching old strings):**
  - Audit and replace every `"lượt thử"` / `"Lượt thử"` string in `frontend/src/i18n/vi.ts` with natural Vietnamese phrasing (`cuộc gọi`, `phiên`, `phân tích`, or omit when redundant), including:
    - `selfTestLive.completed` (`'Lượt thử đã hoàn tất'` → `'Cuộc gọi đã kết thúc'`)
    - `selfTestBackend.consentTitle` (`'Cho phép phân tích lượt thử'` → `'Cho phép phân tích cuộc gọi'`)
    - `selfTestBackend.consentLabel` (`'...trong lượt thử này.'` → `'Tôi đồng ý gửi lời thoại để phân tích trong cuộc gọi này.'`)
    - `selfTestBackend.purge` / `purgeFailed` (`'Dừng và xóa lượt thử'` → `'Dừng và xóa dữ liệu'`)
    - `workspace.restored` / `storageUnavailable` / `viewResult` / `end` / `runStatus.completed` / `runStatus.failed`
    - `result.breadcrumb` (`'Kết quả lượt thử'` → `'Báo cáo cuộc gọi'`), `result.subtitle`, `result.missing`, `result.completed`, `result.audit`, `result.restartFailed`
    - `disclosure.consentDescription` / `consentLabel` / `limitationShort`
    - `launch.starting` / `launchFailed` / `retry` / `runUnavailable` / `runUnavailableBody`
    - `errors.expired` / `errors.failed`
  - Verify with `Select-String -Path frontend\src -Pattern 'lượt thử' -CaseSensitive:$false` returning **0 matches** in user-facing source code (`frontend/src/`).

- [ ] **Verify all 3 phone states & zero-scroll invariant with screenshots:**
  - Capture desktop (`1440×900`) and mobile (`390×844`) screenshots of:
    1. **Begin protect (`info`)** — full call screen + protection pill visible, `scrollHeight <= clientHeight` inside `.ws-phone-content`.
    2. **Warning protect (`caution`/`warning`)** — floating in-phone pop-up visible immediately over real call UI, call buttons still reachable.
    3. **Need to stop (`critical` / `Chi tiết cảnh báo`)** — both `Kết thúc và xác minh` and `Dừng bảo vệ` immediately visible at the bottom with zero scroll and zero overlap against the text above.
  - Run `pnpm --dir frontend test`, `pnpm --dir frontend lint`, `pnpm --dir frontend typecheck`, and `pnpm --dir frontend build`.

## Plan self-review

Requirements map: compact consent/layout → Task 4; sticky and phone cues/manual fallback/noise → Task 3; warning retention and historical verdict → Task 2; overlap and viewport geometry → Task 5; concise report/dedup/badges/CTAs → Task 6; existing fixes/baseline → Task 1; screenshots/accessibility/reproducibility → Task 7.

Execution should stop for a concrete source conflict, unsafe data transmission or missing external capability, not for routine component choices. Document deviations with evidence. This plan does not authorize changing production risk thresholds or claiming product acceptance.
