# CallShield VN Frontend — Single Source of Truth

> **Status:** Frontend implementation baseline  
> **Audience:** Frontend developers, UI/UX designers, backend integrators, QA, hackathon presenters  
> **Documentation language:** English<br>
> **Primary UI language:** Vietnamese<br>
> **Last updated:** 2026-11-30  
> **Scope of this document:** Product-facing frontend, starting with **Self-Test**, while reserving clean integration boundaries for **Live Two-Device Test** and **Auto Demo Stage**.

---

## 0. How to use this document

This file is the frontend source of truth for CallShield VN. When code, mock data, Figma, tickets, or backend contracts disagree with this document, the team must either:

1. update the implementation to match this document; or
2. explicitly approve and record a change in the **Decision Log** at the end of this file.

This is not a backend architecture specification. It defines what the frontend must communicate, how it behaves, and where backend integration boundaries exist.

Documentation prose is English. Vietnamese strings below are exact product copy,
UI labels or transcript examples, not the language of the documentation. Preserve
those strings when implementing the Vietnamese interface.

### Product truth that must not be changed silently

- CallShield detects **observable signs of financial manipulation in a supported conversation**.
- CallShield does **not** certify that a caller is a scammer.
- CallShield does **not** verify the caller's identity.
- CallShield does **not** listen to arbitrary cellular, Zalo, Messenger, or third-party calls.
- CallShield does **not** automatically end a call, transfer money, block a transaction, or decide for the user.
- AI creates structured observations and evidence. A deterministic policy layer determines the alert level.
- The user retains final control.
- Demo, replay, mock, and live states must always be visibly distinguished.

---

# 1. Product experience model

CallShield VN exposes three product modes from one public web application.

| Mode | Purpose | Input | AI expectation | Primary user |
|---|---|---|---|---|
| **Self-Test** | Let judges and users test specific capabilities independently | Prepared virtual-caller audio played turn by turn, with user microphone replies in the same scenario | Audio must pass through the real STT and semantic AI pipeline when labelled “AI thật” | Judge using one device |
| **Live Test — Two Devices** | Test new spoken input in a real WebRTC session | Live microphones from two browsers | Real-time STT, semantic analysis, evidence and policy | Judge or user with two devices/two participants |
| **Auto Demo Stage** | Let a visitor watch a coherent story run automatically | Scripted voices and a synchronized scenario timeline | Every panel must be labelled as real pipeline, replay, or UI simulation | Judge who wants an immediate overview |

The 3-minute submission video is a separate deliverable. It does not impose a time limit on the public product.

---

# 2. Current implementation priority

## P0 now: Self-Test

Self-Test is implemented first because it guarantees that a judge can use the product without:

- a second device;
- another participant;
- team assistance;
- locally running services.

The Self-Test experience must still prove that AI is core. It must not be a sequence of precomputed screenshots or a hard-coded verdict disguised as AI.

### Planned interactive Self-Test

The user selects a sample incoming-call scenario. Prepared audio supplies the virtual caller's speech one turn at a time; the user answers through their microphone before the next scripted caller turn plays. Microphone replies belong to this same conversation, rather than a separate microphone-only mode. The virtual caller is scripted, not a generative chatbot.

Request microphone permission after an explicit user action. Analysis must consider the caller audio and the user's replies together and use actual audio analysis services before an output is described as real AI processing. Turn-by-turn playback, microphone capture and AI integration remain future Self-Test work; the current preparation page remains unchanged.

## P1: Live Two-Device Test

Implement after the Self-Test happy path, evidence rendering, consent model, negative controls, and degraded behavior are stable.

## P2: Auto Demo Stage

Implement after core domain components are reusable. Auto Demo Stage reuses the phone surface, transcript, evidence, AI stage rail, policy decision, and result components from Self-Test.

---

# 3. UX and visual direction

## 3.1 Experience principles

1. **Show the call, not a generic dashboard.**
2. **Make AI work observable.** Display stages, observations, evidence validation, policy level, and uncertainty.
3. **Evidence before confidence.** Do not use a large “97% scam” score as the primary explanation.
4. **Never display chain-of-thought.** Show concise findings, cited utterances, source, timestamp, and uncertainty.
5. **Use progressive disclosure.** The alert is simple; evidence and technical details can expand.
6. **Vietnamese-first.** Copy must be natural, direct, and understandable without technical vocabulary.
7. **Friendly but serious.** The “Khiên” guide can help during onboarding and Scenario Lab, but becomes a neutral status icon during WARNING/CRITICAL.
8. **No fake completion.** A service failure becomes a degraded state, not a safe result.
9. **No hidden demo state.** Live, replay through real AI, and UI simulation must have different badges.
10. **Desktop for judge observability, responsive for product credibility.**

## 3.2 Design language

- **Primary system:** shadcn/ui primitives + Tailwind CSS.
- **Style:** modern Vietnamese fintech/security; calm surfaces; strong information hierarchy; limited decoration.
- **Primary colors:** navy and teal.
- **Risk colors:** caution amber, warning orange, critical red.
- **Default surface:** light neutral blue/gray.
- **Typography:** Be Vietnam Pro, then Inter/system-ui fallback.
- **Icons:** Lucide.
- **Brand mark:** custom navy shield with a teal edge, white phone receiver and pale aqua signal arcs. Use the shared SVG mark in the header, footer and empty states; no gradient tile.
- **Mascot:** minimal rounded shield called **Khiên**, no 3D cartoon treatment.

## 3.3 Design tokens

The palette follows the approved Scenario Lab visual reference: deep navy text,
teal actions and pale blue surfaces. Teal is slightly darkened to keep normal
button text at WCAG AA contrast. Theme colors are shared tokens, not component-local values.

```css
:root {
  --brand-navy: #062333;
  --brand-blue: #007F89;
  --brand-teal: #007F89;

  --surface-canvas: #F0F7F8;
  --surface-card: #FFFFFF;
  --surface-muted: #E9F2F5;
  --surface-accent: #D7F1F2;

  --text-primary: #102E43;
  --text-secondary: #405E73;
  --border-default: #D3E3E9;

  --status-info: #3276B1;
  --status-caution: #B77900;
  --status-warning: #D05A00;
  --status-critical: #C42B35;
  --status-success: #167A53;
  --status-degraded: #7A5A10;
  --status-unavailable: #6A6670;

  --radius-control: 8px;
  --radius-card: 12px;
  --radius-overlay: 16px;

  --shadow-card: 0 1px 2px rgba(16, 36, 52, 0.06);
  --shadow-overlay: 0 12px 32px rgba(16, 36, 52, 0.16);
}
```

### Spacing scale

`4, 8, 12, 16, 24, 32, 48, 64px`

### Typography scale

| Token | Size / line-height | Weight |
|---|---:|---:|
| Display | 36 / 44 | 700 |
| H1 | 30 / 38 | 700 |
| H2 | 24 / 32 | 650–700 |
| H3 | 20 / 28 | 650 |
| Body large | 18 / 28 | 400–500 |
| Body | 16 / 24 | 400–500 |
| Small | 14 / 20 | 400–600 |
| Caption | 12 / 16 | 500–600 |

### Responsive breakpoints

- `sm`: 480px
- `md`: 768px
- `lg`: 1024px
- `xl`: 1280px
- `2xl`: 1536px

All primary targets are at least 44×44px. Color is never the only status indicator.

---

# 4. Public routes

```text
/
/self-test
/self-test/[scenarioId]
/self-test/[scenarioId]/result
/live/create
/live/join/[inviteToken]
/session/[sessionId]/lobby
/session/[sessionId]/call
/session/[sessionId]/result
/demo-stage
/how-it-works
/privacy
/status
```

Routes not ready for public judging must be protected by a feature flag and omitted from primary navigation.

---

# 5. Self-Test end-to-end journey

```text
Public Gateway
  → Scenario Lab
  → Scenario Disclosure
  → Self-Test Workspace
  → Alert / Evidence Detail
  → User Action
  → Result & Capability Report
  → Negative Control or Another Scenario
```

The user may stop, reset, change scenario, or return to Scenario Lab at any point.

---

# 6. Self-Test screen specifications

## Screen ST-01 — Public Product Gateway

**Route:** `/`  
**Purpose:** Explain CallShield in seconds and expose the three product modes.  
**Primary CTA:** `Khám phá tình huống`
**Secondary CTAs:** `Tạo cuộc gọi`, `Xem demo tự động`

### Desktop layout

```text
┌─────────────────────────────────────────────────────────────────────┐
│ CallShield VN     Cách hoạt động  Quyền riêng tư    ● Sẵn sàng     │
├─────────────────────────────────────────────────────────────────────┤
│                                                                     │
│  Nhận ra dấu hiệu thao túng       ┌──────────────────────────────┐  │
│  tài chính ngay trong cuộc gọi    │ Tự thử với tình huống mẫu    │  │
│                                   │ [phone preview]               │  │
│  Short description, 3 trust points │ 1 thiết bị · AI thật          │  │
│                                   │ [Khám phá tình huống]         │  │
│                                   └──────────────────────────────┘  │
│                                   [Live 2 thiết bị] [Auto Demo]     │
├─────────────────────────────────────────────────────────────────────┤
│ Product boundary notice                                             │
└─────────────────────────────────────────────────────────────────────┘
```

### Required copy

**Self-Test card**

- Title: `Trải nghiệm tình huống`
- Description: `Chọn tình huống mẫu, nghe người gọi ảo nói từng câu và trả lời bằng mic.`
- Detail: `1 thiết bị · Hội thoại với người gọi ảo`
- Omit the separate preparation sentence below the featured gateway preview.

**Headline**  
`Nhận ra dấu hiệu thao túng tài chính ngay trong cuộc gọi`

**Supporting copy**  
`CallShield phân tích hội thoại tiếng Việt, chỉ ra câu nói đáng chú ý và giúp bạn xác minh trước khi hành động.`

**Trust points**

- `Không ghi âm mặc định`
- `Chỉ phân tích khi đủ điều kiện đồng thuận`
- `Bạn có thể dừng bảo vệ bất cứ lúc nào`

**Boundary notice**  
`CallShield chỉ phân tích hội thoại trong cuộc gọi trên CallShield. Sản phẩm không nghe các cuộc gọi điện thoại thông thường hoặc cuộc gọi từ ứng dụng khác.`

**Footer**

The brand slogan is separate from the gateway headline:

`Cuộc gọi đến. Bạn làm chủ.`

Show the brand and slogan alongside this notice:

`CallShield hỗ trợ nhận biết dấu hiệu thao túng tài chính, không xác minh danh tính người gọi. Bạn giữ quyền quyết định cuối cùng.`

At desktop widths of 1280px and above, keep the notice on one line without
truncating it. Remove restrictive text-column widths and allow the footer to
stack and the notice to wrap on smaller screens, without horizontal overflow.

### States

- Service ready.
- Some services degraded.
- Self-Test unavailable.
- Live Test unavailable but Self-Test available.
- Whole service unavailable.

### Mobile behavior

- Hero and mode cards stack vertically.
- Self-Test card appears first.
- Product boundary remains visible before the footer.
- Avoid phone mockup if it pushes CTA below the first 700–800px viewport.

### Decorative process preview

- Automatically repeat a coordinated 7.2-second CSS sequence, with a brief rest and reset between cycles. Do not expose play, pause or resume controls.
- Every effect shares that cycle with zero animation delay. Encode each stage's timing inside its keyframes, including waveform bars, scanning, halos and progress, so repeated cycles remain identical.
- Animate input waves, a scanning highlight, stage halos and progress along the connecting track. These are decorative effects, not actual audio or analysis events.
- Keep the simulation label; omit the separate disclosure sentence below the steps.
- With reduced motion enabled, immediately show static steps and track; hide traveling lights, halos and scanning effects.
- Keep motion out of live regions and preserve the Self-Test CTA's keyboard order and mobile visibility.
- Use plain Vietnamese for product copy. Keep protocol and provider terminology in technical documentation.

---

## Screen ST-02 — Scenario Lab

**Route:** `/self-test`  
**Purpose:** Let judges choose what capability to test.  
**Primary CTA per card:** `Khám phá tình huống`

### Header

- Breadcrumb: `Trang chủ / Trải nghiệm tình huống`
- Use the shared breadcrumb trail on nested pages; reserve back links for in-flow actions rather than page-level navigation.
- Title: `Khám phá CallShield`
- Subtitle: `Khám phá các tình huống hội thoại để hiểu cách CallShield nhận ra dấu hiệu rủi ro và gợi ý xác minh.`
- Current platform status.

### Capability filters

- `Tình huống rủi ro`
- `Hiểu ngữ cảnh`
- `Quyền riêng tư`
- `Lỗi và suy giảm`
- `Nâng cao`

### P0 scenario catalogue

| ID | Name (Vietnamese UI copy) | Capability under test | Expected public behavior |
|---|---|---|---|
| `police-impersonation` | Giả danh công an | Multi-turn accumulation: authority → secrecy → urgency → financial request | Escalates as evidence accumulates |
| `family-emergency` | Người thân cấp cứu | Risk warning without blocking legitimate emergency response | Warning includes independent verification advice |
| `scholarship-fee` | Học bổng, du học | Deadline + unverified fee request | Evidence-backed caution/warning |
| `otp-negation` | Nhắc không chia sẻ OTP | Negation recognition | Must not treat the sentence as a direct OTP request |
| `reported-scam` | Kể lại một cuộc lừa đảo | Reported speech | Must not treat historical reported speech as a current request |
| `speaker-correction` | Người nói đính chính | Revision and retraction | Previous finding is updated or retracted visibly |
| `insufficient-evidence` | Chưa đủ bằng chứng | Conservative policy | Does not escalate from one weak signal |
| `ai-degraded` | AI tạm gián đoạn | Failure transparency | Shows degraded state and never claims the call is safe |

### Scenario card anatomy

- Scenario icon.
- Name.
- One-sentence situation.
- `Mục tiêu kiểm tra`.
- Capability tags.
- Input badge: `Âm thanh tổng hợp` or `Bản ghi có đồng thuận`.
- Pipeline badge: `Xử lý qua AI thật` or `Replay` when applicable. Omit a generic badge for `ui_simulation`; retain specific notices that explain prepared data or unavailable processing.
- Approximate fixture duration for reference only.
- CTA `Khám phá tình huống`.

### Khiên guide

One non-blocking guide card at the top or lower-right:

`Bạn có thể bắt đầu với một tình huống rủi ro, hoặc thử cách AI phân biệt phủ định, lời kể lại và câu đính chính.`

Rules:

- Maximum one proactive hint per screen.
- Dismissible.
- Reopen via `Hướng dẫn`.
- No free-form chatbot.

### States

- Loading catalogue.
- Empty due to feature flags.
- Scenario temporarily unavailable.
- Backend real pipeline unavailable: disable the `AI thật` badge and show the actual available mode.

---

## Screen ST-03 — Scenario Disclosure

**Route:** `/self-test/[scenarioId]` before playback begins  
**Purpose:** Clarify what is about to run, how data is processed, and what is real versus simulated.

### Layout

Desktop two-column layout:

- Left: phone-sized fixture preview, participant labels, waveform preview, duration.
- Right: scenario summary, pipeline path, disclosure, capability list, warning banner, CTA.

### Required content

- Scenario name.
- Goal of the test.
- Source of audio.
- Expected data categories processed.
- Whether STT is real.
- Whether semantic AI is real.
- Whether the policy engine is real.
- Whether the output was precomputed.
- Retention statement for the judging build.
- Product limitation statement.

### Pipeline summary

```text
Audio fixture → STT → Semantic AI → Evidence validation → Policy engine → UI
```

### Required badge vocabulary

- `Dữ liệu mẫu · Xử lý qua AI thật`
- `Cuộc gọi trực tiếp`

Never use `AI thật` if the frontend is replaying a hard-coded result.

### Actions

- Primary: `Bắt đầu chạy tình huống`
- Secondary: `Về danh sách tình huống`
- Optional: `Xem dữ liệu sẽ được xử lý`

---

### Current disclosure and launch implementation

The disclosure uses a shared phone preview and one summary panel. The optional processing/retention section is omitted. An unchecked consent acknowledgment is required by both the client and the launch Server Action; it confirms trying synthetic data without recording, not consent from real call participants. Creating a run still produces untouched ready metadata. Success opens the reducer-driven Workspace; failures remain retryable. The server registry is bounded and retains run access for thirty minutes. Only police-impersonation and otp-negation currently support local mock timelines. Audio playback, microphone capture and real AI remain unavailable.


## Screen ST-04 — Self-Test Workspace

**Route:** `/self-test/[scenarioId]?run=...`  
**Purpose:** Make the entire call, transcript, AI process, evidence, policy, and user decision visible without reading source code.

### Desktop layout, 1280px+

```text
┌───────────────────────────────────────────────────────────────────────────┐
│ Header: CallShield | Scenario | Mode badge | Service status | Help       │
├───────────────┬────────────────────────────────┬──────────────────────────┤
│ PHONE SURFACE │ LIVE TRANSCRIPT + EVIDENCE     │ AI & POLICY              │
│ 360–400px     │ flexible                       │ 300–340px                │
│               │                                │                          │
│ protection    │ transcript bubbles             │ processing stage rail    │
│ waveform      │ evidence markers               │ AI observations          │
│ passive cue   │ escalation timeline            │ policy decision          │
│ alert card    │ selected evidence detail       │ what AI cannot know      │
│ call controls │                                │ capability under test    │
├───────────────┴────────────────────────────────┴──────────────────────────┤
│ Scenario controls: Reset | Play/Pause | Next | Playback status           │
└───────────────────────────────────────────────────────────────────────────┘
```

### Tablet, 768–1279px

- Phone surface and transcript shown side by side.
- AI panel becomes a right sheet or lower accordion.
- Selected critical alerts replace the call content inside the phone, without covering agent panels.

### Mobile, under 768px

- Phone surface is the primary screen.
- Transcript and AI process available as tabs or full-height sheets:
  - `Cuộc gọi`
  - `Bằng chứng`
  - `AI đang xử lý`
- WARNING/CRITICAL opens an internally scrolling report inside the phone screen.
- Controls remain reachable without hover.

### Phone surface

Must contain:

- Participant label, never a fake verified identity.
- Call duration or fixture progress.
- `ProtectionStatus`:
  - `Đang chuẩn bị`
  - `Bảo vệ đang hoạt động`
  - `Cần thận trọng`
  - `Cảnh báo`
  - `Nguy cơ nghiêm trọng`
  - `Bảo vệ đang gián đoạn`
  - `Đã dừng phân tích`
- Waveform or audio activity visual.
- Passive observation strip.
- Alert preview.
- Controls:
  - audio on/off;
  - pause/resume fixture;
  - open evidence;
  - stop protection;
  - end self-test.

The phone is not decoration. Every state shown on the phone must be driven by the same state model as the other panels.

### Transcript panel

Each utterance includes:

- Speaker label.
- Timestamp.
- Text.
- Final/interim state.
- STT confidence only when relevant.
- Assertion badge when selected:
  - `Yêu cầu trực tiếp`
  - `Phủ định`
  - `Lời kể lại`
  - `Trích dẫn`
  - `Không chắc chắn`
  - `Đã đính chính`
- Evidence marker when cited by an observation.

Selecting an evidence card scrolls to and highlights the corresponding utterance. Selecting an utterance lists all findings that reference it.

### AI stage rail

Use observable process labels:

1. `Nhận âm thanh`
2. `Chuyển thành văn bản`
3. `Phân tích ngữ cảnh`
4. `Kiểm tra bằng chứng`
5. `Áp dụng chính sách cảnh báo`

Each stage supports:

- waiting;
- active;
- complete;
- degraded;
- failed;
- skipped.

Do not use “AI đang suy nghĩ”.

### AI observation card

An observation represents a structured claim supported by evidence, for example:

- `Tự xưng có thẩm quyền`
- `Yêu cầu giữ bí mật`
- `Gây áp lực thời gian`
- `Yêu cầu hành động tài chính`

Each observation contains:

- Human-readable label.
- Status: candidate, validated, superseded, retracted.
- Evidence count.
- Latest evidence time.
- Optional uncertainty note.
- Link to evidence.

### Policy decision card

The policy decision is visually and semantically separate from AI observations.

Fields:

- Level: INFO, CAUTION, WARNING, CRITICAL.
- Vietnamese label.
- Applied rule/reason codes.
- Required number or combination of validated observations.
- Policy version.
- Decision timestamp.
- Superseded-by reference when updated.

### "What AI does not know" card

Always visible or one click away:

- `Danh tính thật của người gọi`
- `Tổ chức người gọi đại diện có hợp pháp hay không`
- `Yêu cầu tài chính có được cơ quan chính thức xác nhận hay không`

### Bottom playback controller

- Scenario selector or scenario name.
- Reset.
- Play/pause.
- Step forward.
- Current fixture timestamp.
- Pipeline mode badge.
- Audio on/off.
- `Thoát bài thử`.

In Self-Test, “step forward” advances to the next controlled fixture segment. It must not fabricate a backend response that did not occur. In live-pipeline mode, the UI waits for actual processing events.

---

## Screen ST-05 — Warning and Evidence Detail

**Presentation:** A concise summary inside the phone screen on every breakpoint; no viewport-level modal or backdrop. Keep at most two key signs and a short uncertainty notice here; detailed evidence and verification guidance belong in the outer analysis section. Viewing the report does not pause the call. The toolbar returns to the call without issuing continue/resume commands.
**Purpose:** Explain a warning using evidence, uncertainty, and safe next actions.

### Required structure

1. Severity and concise message.
2. What the system observed.
3. Evidence.
4. Why attention is needed.
5. What has not been verified.
6. Safe next actions.
7. User controls.

### Recommended warning copy

**Heading**  
`Cần dừng lại để kiểm tra`

**Summary**  
`Cuộc gọi có nhiều dấu hiệu thao túng tài chính. CallShield chưa xác minh được danh tính người gọi.`

### Evidence item anatomy

```text
Người tham gia · 01:24
“Không được kể việc này cho người nhà…”
[Yêu cầu giữ bí mật] [Yêu cầu trực tiếp] [Phiên hiện tại]
STT: Có thể chưa chính xác     [Xem trong hội thoại]
```

### User actions

- Primary: `Kết thúc và xác minh`
- Secondary: `Dừng bảo vệ`
- The toolbar back control returns to the ongoing call; no separate continue-protection button is needed.
- Verification guidance is available in the outer analysis section.

### Critical behavior

- WARNING/CRITICAL overrides and closes nonessential coach marks.
- No confetti.
- No mascot dialogue.
- No “chắc chắn lừa đảo”.
- No blocking modal that removes the user’s ability to continue.
- The system never automatically ends a live call.

---

## Screen ST-06 — Verification Guidance

**Presentation:** Expandable guidance in the outer analysis section and the optional technical report, not another phone screen.
**Purpose:** Convert a warning into a useful action without claiming verification.

### Core checklist

- `Kết thúc cuộc gọi nếu bạn đang bị gây áp lực.`
- `Tự tìm kênh liên hệ chính thức của tổ chức.`
- `Không sử dụng số điện thoại hoặc đường dẫn do người gọi cung cấp để xác minh.`
- `Gọi lại số bạn đã biết hoặc số công khai trên nguồn chính thức.`
- `Không cung cấp OTP, mã PIN, mật khẩu hoặc quyền điều khiển thiết bị.`

For an emergency scenario, do not instruct the user to ignore the emergency. Use:  
`Nếu có khả năng xảy ra tình huống khẩn cấp thật, hãy liên hệ người thân hoặc dịch vụ khẩn cấp qua kênh độc lập trong khi vẫn giữ nguyên nguyên tắc không chuyển tiền theo chỉ dẫn chưa xác minh.`

---

## Screen ST-07 — Result & Capability Report

**Route:** `/self-test/[scenarioId]/result`  
**Purpose:** Prove what the user tested and what parts of the pipeline actually ran.

Ending a call first shows a concise `Báo cáo cuộc gọi` inside the phone, retaining the outer agent visualization. The route above is an optional technical report reached through `Xem chi tiết kỹ thuật`; it is not the primary phone experience.

### Primary result block

Title: `Bạn vừa kiểm tra các khả năng`

Example checks:

- `Hiểu ngữ cảnh qua nhiều lượt hội thoại`
- `Phân biệt yêu cầu trực tiếp với phủ định hoặc lời kể lại`
- `Liên kết nhận định với bằng chứng cụ thể`
- `Áp dụng chính sách cảnh báo từ evidence đã kiểm tra`
- `Giữ quyền quyết định cuối cùng cho người dùng`

### Pipeline completion illustration

```text
Conversation → Evidence → Policy → User decision
```

### Technical proof, collapsed by default

- Execution mode.
- Fixture ID and version.
- STT status/provider label when allowed.
- Semantic model/config label.
- Policy version.
- Knowledge version.
- Count of validated/retracted evidence.
- Measured end-to-end latency.
- Explicit `Không dùng verdict tính sẵn` only when true.
- Whether any fallback or degraded path occurred.

### Actions

- `Thử tình huống đối chứng`
- `Thử tình huống khác`
- `Tạo cuộc gọi trực tiếp`
- `Xem chi tiết kỹ thuật`
- `Chạy lại`

### Scenario-specific follow-up

After `police-impersonation`, recommend `otp-negation` to prove that the system is not keyword-only.

---

# 7. Self-Test state model

## 7.1 Run state

```ts
export type SelfTestRunStatus =
  | 'idle'
  | 'preparing'
  | 'ready'
  | 'playing'
  | 'paused'
  | 'processing'
  | 'completed'
  | 'stopped'
  | 'degraded'
  | 'failed';
```

## 7.2 Protection state

```ts
export type ProtectionState =
  | 'not_started'
  | 'awaiting_authorization'
  | 'active'
  | 'caution'
  | 'warning'
  | 'critical'
  | 'withdrawing'
  | 'stopped'
  | 'degraded'
  | 'unavailable';
```

## 7.3 Alert levels

```ts
export type RiskLevel = 'info' | 'caution' | 'warning' | 'critical';
```

Suggested Vietnamese labels:

| Code | Label |
|---|---|
| INFO | Thông tin |
| CAUTION | Cần thận trọng |
| WARNING | Cảnh báo |
| CRITICAL | Nguy cơ nghiêm trọng |

## 7.4 Assertion type

```ts
export type AssertionType =
  | 'direct'
  | 'negated'
  | 'reported'
  | 'quoted'
  | 'corrected'
  | 'uncertain';
```

## 7.5 Processing stage

```ts
export type ProcessingStageId =
  | 'audio_ingestion'
  | 'speech_to_text'
  | 'semantic_analysis'
  | 'evidence_validation'
  | 'policy_evaluation';

export type StageStatus =
  | 'waiting'
  | 'active'
  | 'complete'
  | 'degraded'
  | 'failed'
  | 'skipped';
```

---

# 8. Frontend data contracts

These TypeScript models are the frontend-owned normalized view. Backend payloads should be mapped into these models inside the infrastructure layer instead of leaking transport shapes into UI components.

```ts
export interface ScenarioDefinition {
  id: string;
  slug: string;
  titleVi: string;
  summaryVi: string;
  testGoalVi: string;
  category: 'risk' | 'context' | 'privacy' | 'resilience' | 'advanced';
  capabilityIds: string[];
  fixtureDurationMs?: number;
  audioSource: 'synthetic' | 'consented_recording' | 'none';
  executionModes: ExecutionMode[];
  recommendedNextScenarioId?: string;
  enabled: boolean;
}

export interface CreateRunInput {
  scenarioId: string;
  mode: ExecutionMode;
  idempotencyKey: string;
}

export interface FixturePreviewDefinition {
  scenarioId: string;
  source: 'synthetic' | 'consented_recording' | 'none';
  durationMs?: number;
  excerpts: string[];
  audioAvailable: boolean;
}

export type ExecutionMode =
  | 'live_pipeline'
  | 'replay_real_pipeline'
  | 'ui_simulation';

export interface TranscriptUtterance {
  id: string;
  runId: string;
  speakerId: string;
  speakerLabelVi: string;
  startedAtMs: number;
  endedAtMs?: number;
  text: string;
  isFinal: boolean;
  confidence?: number;
  assertionType?: AssertionType;
  revisionOfId?: string;
  retractedAt?: string;
}

export interface EvidenceReference {
  id: string;
  utteranceId: string;
  quote: string;
  assertionType: AssertionType;
  source: 'current_run' | 'authorized_incident';
  confidence?: number;
  status: 'candidate' | 'validated' | 'retracted' | 'expired';
  createdAt: string;
}

export interface Observation {
  id: string;
  code: string;
  labelVi: string;
  summaryVi: string;
  evidenceIds: string[];
  status: 'candidate' | 'validated' | 'superseded' | 'retracted';
  uncertaintyVi?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PolicyDecision {
  id: string;
  level: RiskLevel;
  labelVi: string;
  summaryVi: string;
  reasonCodes: string[];
  observationIds: string[];
  policyVersion: string;
  issuedAt: string;
  supersedesDecisionId?: string;
}

export interface ProcessingStage {
  id: ProcessingStageId;
  labelVi: string;
  status: StageStatus;
  startedAt?: string;
  completedAt?: string;
  measuredLatencyMs?: number;
  messageVi?: string;
}

export interface SelfTestRun {
  id: string;
  scenarioId: string;
  mode: ExecutionMode;
  status: SelfTestRunStatus;
  protectionState: ProtectionState;
  startedAt?: string;
  endedAt?: string;
  fixtureVersion?: string;
  transcript: TranscriptUtterance[];
  evidence: EvidenceReference[];
  observations: Observation[];
  policyDecisions: PolicyDecision[];
  stages: ProcessingStage[];
  degradation?: DegradationInfo;
}

export interface DegradationInfo {
  code: string;
  messageVi: string;
  affectedStages: ProcessingStageId[];
  userImpactVi: string;
  canRetry: boolean;
}
```

---

# 9. Mock-first strategy and backend integration

## 9.1 Principle

Build UI against typed ports and adapters. Do not scatter `setTimeout`, fixture JSON imports, or API calls across components.

## 9.2 Required adapters

```ts
export interface SelfTestService {
  listScenarios(): Promise<ScenarioDefinition[]>;
  getScenario(id: string): Promise<ScenarioDefinition>;
  getFixturePreview(scenarioId: string): Promise<FixturePreviewDefinition | null>;
  createRun(input: CreateRunInput): Promise<SelfTestRun>;
  getRun(runId: string): Promise<SelfTestRun | null>;
  startRun(runId: string): Promise<void>;
  pauseRun(runId: string): Promise<void>;
  resumeRun(runId: string): Promise<void>;
  stopRun(runId: string): Promise<void>;
  resetRun(runId: string): Promise<SelfTestRun>;
  subscribe(runId: string, onEvent: (event: SelfTestEvent) => void): () => void;
}
```

Implementations:

- `MockSelfTestService`: deterministic frontend development only.
- `ReplaySelfTestService`: fixture audio sent through real backend pipeline.
- `LiveSelfTestService`: production API/WebSocket adapter.

## 9.3 Mock rules

- Mock results must be deterministic and scenario-specific.
- Keep simulation mode in typed execution metadata. Do not display a generic simulation badge; retain specific capability and data-source notices where they explain limitations.
- Mock code lives under `src/mocks`, never inside production domain components.
- Production builds may include mock mode only behind an explicit environment flag.
- Mock mode must not be the default on the judging URL.
- Events should be recorded as structured fixture timelines rather than component-specific steps.

Example mock timeline:

```ts
export const policeImpersonationTimeline: MockTimelineEvent[] = [
  { atMs: 0, type: 'run.started' },
  { atMs: 500, type: 'stage.updated', stage: 'audio_ingestion', status: 'active' },
  { atMs: 1500, type: 'transcript.upserted', utterance: {/* ... */} },
  { atMs: 2600, type: 'observation.validated', observation: {/* ... */} },
  { atMs: 3200, type: 'policy.issued', decision: {/* caution */} },
];
```

## 9.4 Backend transition

When the backend is ready:

1. Keep all UI components unchanged.
2. Replace the adapter selected in the composition root.
3. Map backend events into frontend domain events.
4. Preserve run IDs, event IDs, state versions, and timestamps.
5. Handle reconnect by fetching a server snapshot, then resuming events.
6. Reject stale or duplicated events in the client event reducer.

---

# 10. Frontend repository structure

This checkout keeps the Next.js application in `frontend/` and reserves sibling `backend/` for the backend. Preserve the internal app boundaries there; if the repository later adopts a workspace, `apps/web` is an optional alternative.

The tree below illustrates that optional workspace target, not the current checkout layout.

```text
callshield-vn/
├── apps/
│   └── web/
│       ├── public/
│       │   ├── audio/
│       │   │   └── fixtures/
│       │   ├── icons/
│       │   └── images/
│       ├── src/
│       │   ├── app/
│       │   │   ├── (public)/
│       │   │   │   ├── page.tsx
│       │   │   │   ├── how-it-works/page.tsx
│       │   │   │   ├── privacy/page.tsx
│       │   │   │   └── status/page.tsx
│       │   │   ├── self-test/
│       │   │   │   ├── page.tsx
│       │   │   │   └── [scenarioId]/
│       │   │   │       ├── page.tsx
│       │   │   │       └── result/page.tsx
│       │   │   ├── live/
│       │   │   │   ├── create/page.tsx
│       │   │   │   └── join/[inviteToken]/page.tsx
│       │   │   ├── session/[sessionId]/
│       │   │   │   ├── lobby/page.tsx
│       │   │   │   ├── call/page.tsx
│       │   │   │   └── result/page.tsx
│       │   │   ├── demo-stage/page.tsx
│       │   │   ├── layout.tsx
│       │   │   ├── error.tsx
│       │   │   ├── not-found.tsx
│       │   │   └── globals.css
│       │   ├── components/
│       │   │   ├── ui/                 # shadcn primitives only
│       │   │   ├── layout/             # header, shell, page container
│       │   │   ├── branding/           # logo, Khiên mark
│       │   │   └── feedback/           # app errors, empty states
│       │   ├── features/
│       │   │   ├── product-gateway/
│       │   │   ├── scenario-catalogue/
│       │   │   ├── self-test/
│       │   │   │   ├── components/
│       │   │   │   │   ├── SelfTestWorkspace.tsx
│       │   │   │   │   ├── ProtectedPhoneSurface.tsx
│       │   │   │   │   ├── PlaybackController.tsx
│       │   │   │   │   └── CapabilityReport.tsx
│       │   │   │   ├── hooks/
│       │   │   │   ├── services/
│       │   │   │   ├── state/
│       │   │   │   ├── mappers/
│       │   │   │   └── index.ts
│       │   │   ├── transcript/
│       │   │   ├── evidence/
│       │   │   ├── risk/
│       │   │   ├── policy/
│       │   │   ├── consent/
│       │   │   ├── live-call/
│       │   │   ├── demo-stage/
│       │   │   └── service-health/
│       │   ├── domain/
│       │   │   ├── scenario/
│       │   │   ├── session/
│       │   │   ├── transcript/
│       │   │   ├── evidence/
│       │   │   ├── observation/
│       │   │   ├── policy/
│       │   │   └── shared/
│       │   ├── infrastructure/
│       │   │   ├── api/
│       │   │   ├── websocket/
│       │   │   ├── audio/
│       │   │   ├── telemetry/
│       │   │   └── config/
│       │   ├── mocks/
│       │   │   ├── scenarios/
│       │   │   ├── timelines/
│       │   │   ├── handlers/
│       │   │   └── MockSelfTestService.ts
│       │   ├── lib/
│       │   │   ├── cn.ts
│       │   │   ├── format.ts
│       │   │   ├── result.ts
│       │   │   └── validation.ts
│       │   ├── i18n/
│       │   │   ├── vi.ts
│       │   │   └── keys.ts
│       │   └── test/
│       │       ├── factories/
│       │       ├── fixtures/
│       │       └── setup.ts
│       ├── .env.example
│       ├── components.json
│       ├── next.config.ts
│       ├── package.json
│       ├── playwright.config.ts
│       ├── tailwind.config.ts
│       ├── tsconfig.json
│       └── vitest.config.ts
├── packages/
│   ├── contracts/                      # shared backend/frontend schemas
│   ├── eslint-config/
│   ├── typescript-config/
│   └── design-tokens/                  # optional if more than one app consumes tokens
├── .github/workflows/
│   ├── ci.yml
│   └── preview.yml
├── docs/
│   ├── frontend-sot.md
│   ├── decisions/
│   └── demo-runbook.md
├── package.json
├── pnpm-workspace.yaml
├── README.md
└── turbo.json                           # only if using Turborepo
```

## 10.1 Folder rules

- `app/` contains route composition, metadata, loading and error boundaries. Avoid business logic.
- `components/ui/` contains only generic design-system primitives.
- `features/` owns user-facing capabilities and orchestrates domain components.
- `domain/` contains pure types, rules, selectors and reducers with no React or network imports.
- `infrastructure/` contains external APIs, WebSocket, audio and telemetry adapters.
- `mocks/` contains explicit mock implementations and fixture timelines.
- No cross-feature deep imports. Export public APIs through each feature's `index.ts`.
- No direct `fetch` inside presentational components.
- No raw backend DTOs inside UI components.
- No business rules encoded in CSS classes or JSX conditions spread across pages.

---

# 11. Recommended frontend stack

| Concern | Choice | Rule |
|---|---|---|
| Framework | Next.js App Router + React + TypeScript strict | Server components by default; client components only for interaction/audio/live state |
| Package manager | pnpm | Commit lockfile |
| Styling | Tailwind CSS | Tokens in CSS variables; avoid arbitrary colors in feature code |
| UI primitives | shadcn/ui + Radix | Copy primitives into repository and review accessibility |
| Icons | Lucide React | One icon family only |
| Server state | TanStack Query | Queries, mutations, retry policy and cache invalidation |
| Client session state | Zustand or a feature-local reducer | Prefer reducer for event-driven Self-Test run; avoid a global catch-all store |
| Runtime validation | Zod | Validate environment and backend payloads |
| Forms | React Hook Form + Zod | Consent/setup forms only |
| Unit tests | Vitest + Testing Library | Domain reducers and component behavior |
| E2E | Playwright | Public judge journeys |
| Mock API | MSW | HTTP/WebSocket mock boundaries where practical |
| Formatting/lint | ESLint + Prettier | CI blocking |
| Git hooks | Husky + lint-staged, optional | Keep hooks fast |
| Observability | Sentry or OpenTelemetry-compatible adapter | Never send call audio or full transcript as telemetry |

Do not introduce Redux, XState, Framer Motion, Storybook, and another component library simultaneously unless a concrete requirement justifies each dependency. A reducer-driven event model is sufficient for the first Self-Test build.

---

# 12. Component inventory

## 12.1 Generic UI primitives

- Button
- IconButton
- Badge
- Card
- Alert
- Dialog
- Sheet
- Tabs
- Accordion
- Tooltip
- Popover
- Checkbox
- RadioGroup
- Progress
- Skeleton
- Toast
- DropdownMenu
- Separator

## 12.2 Domain components

- `ProductModeCard`
- `ScenarioCard`
- `CapabilityBadge`
- `ExecutionModeBadge`
- `ShieldGuide`
- `ProtectedPhoneSurface`
- `ProtectionStatus`
- `CallWaveform`
- `PlaybackController`
- `TranscriptTimeline`
- `TranscriptUtteranceRow`
- `AssertionBadge`
- `EvidenceMarker`
- `EvidenceQuoteCard`
- `ObservationCard`
- `ProcessingStageRail`
- `PolicyDecisionCard`
- `UncertaintyCard`
- `RiskAlertCard`
- `PhoneWarningReport`
- `PhoneCallReport`
- `VerificationChecklist`
- `CapabilityReport`
- `TechnicalProofAccordion`
- `ServiceHealthBadge`
- `DegradedServiceBanner`

Each component needs a Storybook story only if Storybook is adopted. Otherwise create a protected development gallery route excluded from production navigation.

---

# 13. Event reducer

Self-Test is event-driven. Use one reducer as the state transition authority in the frontend.

```ts
export type SelfTestEvent =
  | { type: 'run.snapshot'; run: SelfTestRun }
  | { type: 'run.started'; runId: string; at: string }
  | { type: 'run.paused'; at: string }
  | { type: 'run.resumed'; at: string }
  | { type: 'run.completed'; at: string }
  | { type: 'run.stopped'; at: string }
  | { type: 'stage.updated'; stage: ProcessingStage }
  | { type: 'transcript.upserted'; utterance: TranscriptUtterance }
  | { type: 'evidence.upserted'; evidence: EvidenceReference }
  | { type: 'evidence.retracted'; evidenceId: string; at: string }
  | { type: 'observation.upserted'; observation: Observation }
  | { type: 'policy.issued'; decision: PolicyDecision }
  | { type: 'service.degraded'; degradation: DegradationInfo }
  | { type: 'service.restored'; at: string }
  | { type: 'run.failed'; code: string; messageVi: string };
```

Reducer requirements:

- Idempotent event handling.
- Deduplicate by event ID when backend events include IDs.
- Reject stale revisions using `stateVersion` when available.
- A retracted evidence item remains visible in audit history but cannot support an active decision.
- A new policy decision supersedes, rather than mutates, the previous decision.
- A degraded/failed pipeline never becomes “safe” by omission.

---

# 14. Error, loading, empty and exceptional states

| State | UI behavior |
|---|---|
| Scenario list loading | Card skeletons, preserve page title and filters |
| Scenario unavailable | Disable CTA and show precise reason |
| Audio fixture fails | Stop run, offer retry and another scenario |
| STT delayed | Keep audio state, mark transcript delayed, do not invent text |
| Low-confidence STT | Show `Có thể đã nghe nhầm`; do not present quote as certain |
| Semantic AI timeout | Show degraded banner; keep transcript visible |
| Policy service unavailable | State that observations exist but no alert decision is available |
| Event stream disconnected | Reconnecting state, fetch snapshot, prevent duplicate playback |
| Run failed | Preserve already received evidence; show failure point |
| Empty evidence | Explain that no validated evidence is currently available |
| Retraction | Mark previous observation/decision as updated or withdrawn |
| User stops protection | Stop AI events; change status to `Đã dừng phân tích` |
| User ends Self-Test | Stop fixture and provide partial result report |

---

# 15. Accessibility requirements

- Target WCAG 2.2 AA.
- Visible focus ring of at least 2px.
- Minimum 44×44px pointer targets.
- `aria-live="polite"` for processing status.
- `aria-live="assertive"` only for CRITICAL and immediate service loss.
- Honor `prefers-reduced-motion`.
- Do not auto-scroll transcript when the user has manually moved away from the latest utterance.
- Provide textual alternatives to waveform and animated stage indicators.
- Do not encode severity only by color.
- Phone warning reports focus their heading on entry and restore focus on return. They are non-modal and must not trap focus away from the outer agent visualization.
- Audio controls need accessible labels and current state.
- Vietnamese diacritics must render correctly at all supported weights.

---

# 16. Security, privacy and telemetry frontend rules

- Never put STT, LLM or RTC provider secrets in browser code.
- Do not log full transcript, raw audio, OTP, account number, phone number, or user-entered sensitive data to analytics.
- Sanitize UI-rendered external strings.
- Use Content Security Policy on the public build.
- Avoid localStorage for sensitive session data. Use short-lived in-memory state or secure server sessions.
- Do not cache private session responses in shared/CDN cache.
- Expired evidence must not remain accessible through client-side back navigation alone.
- Mock fixtures must not contain real victim PII.
- Mark synthetic data visibly.

Suggested safe telemetry:

- route viewed;
- scenario selected;
- run started/completed/failed;
- stage latency buckets;
- warning opened;
- evidence opened;
- user selected continue/stop/end;
- execution mode;
- error code without transcript content.

---

# 17. Environment configuration

```bash
# Public
NEXT_PUBLIC_APP_ENV=development
NEXT_PUBLIC_API_BASE_URL=http://localhost:4000
NEXT_PUBLIC_WS_BASE_URL=ws://localhost:4000
NEXT_PUBLIC_DEFAULT_EXECUTION_MODE=ui_simulation
NEXT_PUBLIC_ENABLE_SELF_TEST=true
NEXT_PUBLIC_ENABLE_LIVE_TEST=false
NEXT_PUBLIC_ENABLE_DEMO_STAGE=false

# Server only
CALLSHIELD_INTERNAL_API_KEY=
SENTRY_AUTH_TOKEN=
```

Rules:

- Validate environment with Zod at startup.
- `.env.example` contains names, not secrets.
- Public judging deployment defaults to `replay_real_pipeline` only when the backend is healthy.
- Feature flags affect route visibility and CTA availability, not just styling.

---

# 18. Testing strategy

## Unit tests

Prioritize:

- Event reducer.
- Policy decision supersession rendering.
- Evidence retraction.
- Assertion badges.
- Execution mode labels.
- Degraded state selectors.
- Scenario-to-follow-up recommendation.

## Component tests

- Warning detail includes evidence and uncertainty.
- Clicking evidence highlights the transcript utterance.
- Closing warning restores focus.
- CRITICAL announces through assertive live region.
- Mock mode is visibly labelled.
- Technical proof does not claim a real pipeline in UI simulation.

## Playwright P0 journeys

1. Open public URL → enter Scenario Lab → run police impersonation → open evidence → finish → see Capability Report.
2. Run OTP negation → verify no unsupported WARNING/CRITICAL.
3. Run reported speech → verify it is labelled `Lời kể lại`.
4. Run speaker correction → verify old evidence is retracted or superseded.
5. Run degraded scenario → verify UI never says safe.
6. Test mobile viewport for phone surface, warning report containment and in-phone user actions.
7. Refresh during run → restore safely from snapshot or provide a clear restart path.

## Visual regression

Capture at:

- 390×844
- 768×1024
- 1280×800
- 1440×900

Priority screens: Gateway, Scenario Lab, Workspace at each risk level, Phone Warning Report, Phone Call Report and Technical Report.

---

# 19. Epics and Jira-level tasks

The following tickets are intentionally trackable but not implementation-micromanaged.

## EPIC FE-01 — Frontend foundation and quality gates

**Outcome:** Production-clean Next.js repository with design tokens, CI and environment validation.

Tasks:

- FE-01.1 Initialize Next.js, TypeScript strict, pnpm and workspace structure.
- FE-01.2 Configure Tailwind, shadcn/ui, Be Vietnam Pro and Lucide.
- FE-01.3 Implement design tokens and responsive page container.
- FE-01.4 Configure ESLint, Prettier, Vitest and Playwright.
- FE-01.5 Add CI for typecheck, lint, unit test and production build.
- FE-01.6 Add environment validation and feature flags.
- FE-01.7 Add application error, not-found and loading boundaries.

**Acceptance gate:** Clean install and `pnpm build` pass from repository README instructions.

---

## EPIC FE-02 — Public Product Gateway

**Outcome:** A judge understands the product and can select one of three modes.

Tasks:

- FE-02.1 Implement public header and service status badge.
- FE-02.2 Build hero and product boundary notice.
- FE-02.3 Build three product mode cards.
- FE-02.4 Add responsive/mobile layout.
- FE-02.5 Add unavailable and degraded mode behavior.

**Acceptance gate:** Self-Test is reachable in one primary action from `/`.

---

## EPIC FE-03 — Scenario Lab

**Outcome:** Judges can select capabilities rather than follow one forced script.

Tasks:

- FE-03.1 Define typed scenario catalogue contract.
- FE-03.2 Implement category filters and scenario cards.
- FE-03.3 Add execution mode and audio source badges.
- FE-03.4 Keep the Khiên guide visible without dismiss/reopen controls.
- FE-03.5 Implement loading, unavailable and empty states.
- FE-03.6 Seed eight P0 scenarios.

**Acceptance gate:** All scenario cards state exactly what capability is being tested and whether output is live, replay or simulated.

---

## EPIC FE-04 — Scenario disclosure and launch

**Outcome:** The user knows what data and pipeline will be used before playback.

Tasks:

- FE-04.1 Build the fixture preview panel.
- FE-04.2 Build pipeline disclosure and limitation content.
- FE-04.3 Add run creation and launch action.
- FE-04.4 Add real-pipeline unavailable fallback.

**Acceptance gate:** A hard-coded/mock result can never be labelled `Xử lý qua AI thật`.

---

## EPIC FE-05 — Self-Test event engine

**Outcome:** One reducer drives all synchronized UI surfaces.

Tasks:

- FE-05.1 Define normalized run and event domain types.
- FE-05.2 Implement idempotent event reducer and selectors.
- FE-05.3 Implement MockSelfTestService timeline adapter.
- FE-05.4 Implement run controls: start, pause, resume, step, reset, stop.
- FE-05.5 Add snapshot restoration and event deduplication.

**Acceptance gate:** Phone, transcript, AI stages and policy panel always render from the same run state.

---

## EPIC FE-06 — Self-Test Workspace UI

**Outcome:** Judges can observe the call and AI process without reading code.

Tasks:

- FE-06.1 Build desktop three-column workspace.
- FE-06.2 Build responsive tablet/mobile modes.
- FE-06.3 Build ProtectedPhoneSurface and call status controls.
- FE-06.4 Build TranscriptTimeline and utterance states.
- FE-06.5 Build ProcessingStageRail.
- FE-06.6 Build Observation and Policy Decision cards.
- FE-06.7 Build the "What AI does not know" panel.
- FE-06.8 Build playback controller.

**Acceptance gate:** At 1280px, call, transcript/evidence and AI/policy are simultaneously understandable.

---

## EPIC FE-07 — Evidence, warning and user decision

**Outcome:** Every warning is inspectable and actionable.

Tasks:

- FE-07.1 Build evidence cards and transcript linking.
- FE-07.2 Build risk-level alert variants.
- FE-07.3 Build PhoneWarningReport inside the phone surface for desktop/mobile, without a viewport-level sheet.
- FE-07.4 Build uncertainty and unverified-information sections.
- FE-07.5 Build continue, stop protection, end and verify actions.
- FE-07.6 Build evidence retraction/supersession state.

**Acceptance gate:** A warning cannot render without either evidence or an explicit “no validated evidence available” error state.

---

## EPIC FE-08 — Result and Capability Report

**Outcome:** The user sees which capabilities were actually exercised.

Tasks:

- FE-08.1 Build capability summary.
- FE-08.2 Build pipeline completion visualization.
- FE-08.3 Build Technical Proof accordion.
- FE-08.4 Add recommended negative-control scenario.
- FE-08.5 Add replay, retry, another scenario and live-test CTAs.

**Acceptance gate:** Report distinguishes real pipeline, replay and simulation and records any degraded stage.

---

## EPIC FE-09 — Backend integration

**Outcome:** Replace mocks without rewriting the UI.

Tasks:

- FE-09.1 Implement API client and Zod DTO validation.
- FE-09.2 Implement ReplaySelfTestService.
- FE-09.3 Implement WebSocket event adapter.
- FE-09.4 Add reconnect, snapshot and stale event handling.
- FE-09.5 Add provider/service health integration.
- FE-09.6 Add feature-flag-driven fallback behavior.

**Acceptance gate:** A fixture audio run reaches STT, semantic AI, evidence validation and policy before results render.

---

## EPIC FE-10 — Resilience, accessibility and demo readiness

**Outcome:** The public product remains credible under failure and is usable across devices.

Tasks:

- FE-10.1 Implement all loading, empty, degraded and failure states.
- FE-10.2 Complete keyboard and screen-reader pass.
- FE-10.3 Add reduced-motion support.
- FE-10.4 Add privacy-safe telemetry.
- FE-10.5 Add public status surface.
- FE-10.6 Add P0 Playwright journeys and visual regression.
- FE-10.7 Document public deployment and reset/retry runbook.

**Acceptance gate:** AI/provider failure never results in a “safe” state and the judge can recover without team assistance.

---

## EPIC FE-11 — Live Two-Device Test, later

- Create/join room.
- QR and invite link.
- Device/microphone test.
  - On desktop, use balanced microphone/audio and environment/readiness columns with aligned outer edges. Stack cards on smaller screens, separate status badges from actions with explicit gaps, and group readiness navigation at the bottom of its card.
- Symmetric two-party consent.
- LiveKit call surface.
- Real-time transcript/evidence integration.
- Stop AI while keeping call active.
- End call and result report.

---

## EPIC FE-12 — Auto Demo Stage, later

- Stage shell with synchronized panels.
- Voice playback for both sides.
- Story caption.
- Play/pause/next/reset controls.
- Scenario selector.
- Reuse call, transcript, AI stage, evidence and policy components.
- Link from automatic walkthrough to Self-Test and Live Test.
- Explicit mode labelling.

---

# 20. Suggested implementation sequence

## Milestone 1 — UI shell with honest mocks

- FE-01, FE-02, FE-03, FE-04.
- Implement the visual structure shown in the approved sketches.
- Use `MockSelfTestService`; retain scenario-specific notices that make prepared data and unavailable real processing clear.

## Milestone 2 — Complete synchronized Self-Test

- FE-05, FE-06, FE-07, FE-08.
- Finish the full police-impersonation scenario plus OTP negation.
- Add correction and degraded scenario after the first two are polished.

## Milestone 3 — Real replay pipeline

- FE-09.
- Replace mock adapter with replay through backend STT/AI/policy.
- Keep mock only for local UI development and explicit fallback demonstrations.

## Milestone 4 — Quality and public deployment

- FE-10.
- Deploy stable HTTPS public URL.
- Validate on real desktop and mobile browsers.
- Add service health and recovery flows.

## Milestone 5 — Expand product modes

- FE-11 Live Two-Device Test.
- FE-12 Auto Demo Stage.

---

# 21. Definition of Done — Self-Test public judging build

- [ ] Public HTTPS URL works without VPN or team assistance.
- [ ] No login is required for basic Self-Test.
- [ ] Scenario Lab exposes positive, negative, correction and degraded scenarios.
- [ ] Execution mode is visible at all times.
- [ ] Phone, transcript, evidence, AI process and policy remain synchronized.
- [ ] Evidence opens the exact source utterance.
- [ ] Negation and reported speech are visibly represented.
- [ ] Previous findings can be superseded or retracted.
- [ ] WARNING/CRITICAL includes uncertainty and safe actions.
- [ ] AI failure becomes degraded, never safe.
- [ ] Result Report states what actually ran.
- [ ] Mocked output is never labelled as live AI.
- [ ] Mobile and desktop flows are both usable.
- [ ] P0 Playwright tests pass in CI.
- [ ] Repository contains clean setup/readme instructions and no secrets.

---

# 22. Non-goals for the first Self-Test increment

- Generic analytics dashboard.
- Operator console.
- Arbitrary chat assistant.
- Deepfake detection.
- Access to cellular or third-party calls.
- Automatic fraud accusation.
- Automatic transaction blocking.
- Real financial transfer.
- Production-grade incident continuity unless separately approved.
- Decorative 3D mascot animation.
- Large library of unfinished scenarios.

A small set of fully working scenarios is better than a long list of cards with hard-coded outcomes.

---

# 23. Copy glossary

Use these terms consistently:

| English concept | Vietnamese product copy |
|---|---|
| Self-Test | Trải nghiệm tình huống / Khám phá CallShield |
| Live Test | Cuộc gọi trực tiếp |
| Auto Demo Stage | Demo tự động / Sân khấu trải nghiệm |
| Evidence | Bằng chứng |
| Observation | Dấu hiệu được quan sát |
| Policy decision | Quyết định theo chính sách |
| Degraded | Bảo vệ đang gián đoạn |
| Unavailable | Tạm thời không khả dụng |
| Direct request | Yêu cầu trực tiếp |
| Negated | Phủ định |
| Reported speech | Lời kể lại |
| Corrected | Đã đính chính |
| Uncertainty | Điều chưa chắc chắn |
| End and verify | Kết thúc và xác minh |
| Continue with protection | Tiếp tục với bảo vệ |
| Stop protection | Dừng bảo vệ |

Avoid:

- `Đã xác định là lừa đảo`
- `Người gọi chắc chắn là tội phạm`
- `An toàn tuyệt đối`
- `AI hiểu mọi thứ`
- `AI đang suy nghĩ`

---

# 24. Decision log

| Date | Decision | Status |
|---|---|---|
| 2026-11-30 | Product exposes Self-Test, Live Two-Device Test and Auto Demo Stage | Approved |
| 2026-11-30 | Self-Test is implemented first with mock-first typed adapters | Approved |
| 2026-11-30 | Desktop Self-Test uses phone + transcript/evidence + AI/policy three-column layout | Approved |
| 2026-11-30 | “Khiên” is a guide/status identity, not a chatbot or risk authority | Approved |
| 2026-11-30 | Video duration does not constrain the public product experience | Approved |
| 2026-11-30 | Mock, replay-real-pipeline and live modes must be visibly distinct | Approved |

---

# 25. Open decisions before backend integration

- Final STT provider and payload contract.
- Final semantic model/provider and model label disclosure.
- Event ordering and `stateVersion` contract.
- Public fixture storage and audio delivery method.
- Retention duration for Self-Test transcripts/evidence.
- Whether pause/resume stops backend processing or only playback.
- Final policy reason codes and severity thresholds.
- Public deployment capacity and rate limits.
- Supported browser/device matrix.
- Exact legal/privacy notice wording.

Until resolved, frontend code must keep these behind typed contracts and configuration rather than hard-coded assumptions.
