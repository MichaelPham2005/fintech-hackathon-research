# Plan for Review: Scam Plot Refinement & Cross-Channel Protection Demo (Options A, B, C)

- **Date:** 2026-12-03
- **Branch:** `feat/agentic-protection-engine`
- **Status:** Proposal / Inspection Only (no implementation changes made yet)
- **Audience:** Review by another engineering/product agent before implementation

---

## 1. What Is the Problem

Two connected gaps surfaced during live voice Self-Test evaluation:

1. **Generic, open-ended AI scam plots without a climax or conclusion:**
   - During multi-turn live voice tests, the AI caller persona circles in generic persuasion loops instead of progressing through a realistic Vietnamese scam funnel toward a decisive trap and a natural end-of-call conclusion.
2. **Missing cross-channel (off-call) scam realism and product-expansion framing:**
   - In real Vietnamese phone scams, the voice call creates psychological pressure, and the scammer then pivots the victim **off-call** to **Zalo, SMS, a phishing website, a fake `.apk` link, or a banking/e-wallet app** to deliver a mule bank account number, QR code, or malicious link.
   - Because CallShield VN's current MVP operates strictly on **consented call audio** and intentionally cannot read Zalo, SMS, or banking apps, two issues occur:
     - The live demo does not surface the off-call handoff moment clearly.
     - Judges are not explicitly shown how CallShield VN handles that boundary today **and** how the product plans to expand beyond voice calls into consent-based cross-channel protection (e.g., pasted message/link verification + e-wallet/bank pre-transfer risk handoff).

---

## 2. Why It Is a Problem

1. **Live judge demo quality:** A judge testing `/self-test/police-impersonation` for 4–6 turns expects a realistic Vietnamese scam progression that builds pressure, attempts a realistic off-call trap (e.g., Zalo/link/account handoff), and reaches a clear ending instead of repeating variations of the same prompt indefinitely.
2. **Real-world Vietnam scam fidelity:** Even CallShield's own landing-page real case (`realCaseData` in `frontend/src/components/gateway/story-data.ts`, Đồng Nai 350M VND case) highlights the off-call step (*"Gửi link & đòi mã xác thực"*). Omitting off-call pivots from the interactive scammer makes the live demo feel less authentic than the landing-page story.
3. **Inevitability of the judge question ("What if they send the bank account on Zalo?"):**
   - If left unaddressed, CallShield can look narrow ("call-only").
   - If addressed honestly and proactively, the inability to spy on Zalo/SMS becomes a **privacy-first architectural strength** paired with a clear, feasible FinTech expansion path (user-initiated share/paste checks + consented `Call → Wallet/Bank` pre-transfer friction via SDK/webhook).

---

## 3. Current Status (Codebase Audit)

Verified by inspecting the current `feat/agentic-protection-engine` branch (read-only):

### 3.1 AI Caller Plots & Turn Progression
- **`backend/src/self-test/caller-prompts.ts` (lines 14–87):**
  - Defines 8 scenario prompts and passes `turnNumber` (`Đây là lượt nói thứ ${turnNumber}`).
  - **Gap:** No turn-by-turn escalation beats (e.g., Turn 1 hook → Turn 2 pressure/isolation → Turn 3 off-call Zalo/link/account pivot → Turn 4 push → Turn 5+ conclusion).
  - **Gap:** Explicitly instructs *"Khi bị từ chối, đổi cách thuyết phục..."* with no natural exit/hang-up cue when the user firmly refuses across multiple turns.
  - **Gap:** None of the scam scenarios (`police-impersonation`, `family-emergency`, `scholarship-fee`) instruct the caller to move the victim to Zalo / messaging / external links.
  - **Safety rule to preserve (line 84):** Must never output real bank accounts, real phone numbers, real addresses, or real payment links — fictional placeholders only.
- **`backend/src/self-test/caller-agent.ts` (lines 89–115):**
  - Sends full `history` (covered by `backend/test/caller-agent.test.mjs`: *"every supported scenario sends its own prompt and retains earlier conversation context"* — must not truncate history).
  - `maxOutputTokens: 160`, `temperature: 0.7`, `thinkingLevel: 'minimal'`.

### 3.2 Signal Taxonomy, Extractor & Deterministic Rules
- **`backend/src/ai-core/contracts.ts` (lines 45–68) & `backend/src/ai-core/extractor_v2_1_compact.ts` (lines 50–52):**
  - **Already present:**
    - Tactics: `URGENCY`, `PRESSURE`, `THREAT`, `ISOLATION`, `UNVERIFIED_BENEFIT`, `FINANCIAL_CONDITION`, `VERIFICATION_OBSTRUCTION`.
    - Actions: `TRANSFER`, `DEPOSIT_OR_ADVANCE`, `DISCLOSE_SECRET`, `DISCLOSE_PERSONAL_DATA`, `INSTALL_APP`, `SHARE_SCREEN`, `OPEN_LINK`, `VERIFY_INDEPENDENTLY`.
  - **Gap:** No dedicated off-channel / messaging-app pivot cue (e.g., moving the conversation to Zalo/Telegram/SMS to send a bank account or warrant).
- **`backend/src/ai-core/deterministic_signals.ts` (lines 80–147):**
  - **Already present:** Regex patterns for `ISOLATION`, `THREAT`, `VERIFICATION_OBSTRUCTION`, `URGENCY`, `PRESSURE`, `FINANCIAL_CONDITION`, `DISCLOSE_SECRET`, `TRANSFER`, `DEPOSIT_OR_ADVANCE`, `INSTALL_APP`, `SHARE_SCREEN`, `OPEN_LINK`, `VERIFY_INDEPENDENTLY`.
  - **Gap:** `OPEN_LINK` regex (`line 140`) only matches `bấm vào đường link|truy cập đường dẫn tôi vừa gửi`; it does not catch Zalo/messaging pivots like *"kết bạn Zalo"*, *"mở Zalo xem số tài khoản"*, or *"nhắn tin qua Zalo"*.

### 3.3 Deterministic Policy Engine & Severity Mapping
- **`backend/src/ai-core/policy_engine.ts` (lines 31–37):**
  - `HIGH_RISK_ACTIONS` currently contains: `TRANSFER`, `DEPOSIT_OR_ADVANCE`, `DISCLOSE_SECRET`, `INSTALL_APP`, `SHARE_SCREEN`.
  - **Gap:** `OPEN_LINK` is **not** in `HIGH_RISK_ACTIONS`.
- **`frontend/src/components/self-test/workspace/ai-panels.tsx` (lines 93–101):**
  - `ObservationCard` computes `obsTone = 'critical'` via `/transfer|otp|coerc|threat|secrecy|app|remote|password|pin/i.test(observation.code)`.
  - **Gap:** This regex misses `OPEN_LINK` and `SHARE_SCREEN` (and any future channel-switch code).

### 3.4 Warning Card, Result Report & Knowledge Base
- **`backend/src/self-test/projection.ts` (lines 223–245) & `frontend/src/components/self-test/workspace/ai-panels.tsx` (lines 169–285):**
  - `TRANSFER`, `INSTALL_APP`, `SHARE_SCREEN`, `OPEN_LINK` are projected as standard `Observation` items and rendered inside `RiskAlertCard` solely as generic `.ws-tactic-chip` pills.
  - **Gap:** No dedicated **"Off-Call / Cross-Channel Pivot" warning tag/callout** in `RiskAlertCard` or `SelfTestResult` (`frontend/src/components/self-test/self-test-result.tsx`) explaining:
    1. The caller is attempting to move the user outside the call (Zalo / link / external app / bank transfer).
    2. CallShield VN's honest MVP boundary (does not spy on Zalo/SMS/banking apps) and immediate user action (stop before opening links or transferring).
- **`backend/assets/04_vietnam_scam_knowledge_base.json`:**
  - Contains 9 user-approved knowledge cards (`K01`–`K09`) and 9 verification routes (`D_POLICE`, `D_TRUSTED`, etc.). `K04` references impersonated Zalo/voice/images; `K09` covers post-exposure bank/police reporting.
  - **Constraint:** Knowledge cards and routes carry strict approval/checksum/freshness gates (`strict_release` compiler + `backend/test/knowledge.test.mjs`). Any KB changes require maintaining byte equality between `backend/assets/04_vietnam_scam_knowledge_base.json` and `frontend/docs/04_vietnam_scam_knowledge_base.json` plus explicit user approval metadata.

### 3.5 Landing Page Defense Stages & Roadmap
- **`frontend/src/components/gateway/story-data.ts`:**
  - `defenseStages` (lines 103–130) already positions CallShield VN as **Stage 02 · Trong cuộc gọi**, bridging **Stage 01 · Trước cuộc gọi** (Caller-ID) and **Stage 03 · Lúc giao dịch** (MoMo / SIMO / QĐ 2345).
  - `roadmapMilestones` (lines 242–295) only has a single short bullet in Phase 4 (`"Điểm dừng xác minh trước khi mở ví / ngân hàng"`) — it does **not** clearly articulate the cross-channel strategy (Call → Zalo/SMS/Link/QR → E-Wallet/Bank) or privacy-preserving expansion mechanics.
  - **Constraint (line 204–205):** Must preserve strict honesty — clearly separate implemented MVP capabilities from future roadmap / unverified partner hypotheses.

---

## 4. Proposed Options (A, B, and C)

### Option A — Refined 4-Beat Scam Plot with Cross-App Pivot & Natural Conclusion

**Goal:** Make live voice Self-Test conversations realistic, suspenseful, and finite while triggering richer signals already understood by CallShield's AI core.

**Design (in `backend/src/self-test/caller-prompts.ts`):**
Add explicit turn-staged guidance using `turnNumber` for the three primary scam scenarios (`police-impersonation`, `family-emergency`, `scholarship-fee`), while keeping the benign/control scenarios (`otp-negation`, `reported-scam`, `speaker-correction`, `insufficient-evidence`, `ai-degraded`) clean:

| Turn Stage | Narrative Beat | Example (`police-impersonation`) | Target Signals Triggered |
| :--- | :--- | :--- | :--- |
| **Turn 1** | **Hook** (calm, believable, no overt threat yet) | Introduces fictional rank/unit + urgent account/VNeID case file requiring verification. | `AUTHORITY_CLAIM`, `LEGAL_CASE_CLAIM` |
| **Turn 2** | **Pressure & Isolation** | Escalates legal consequences (account freeze/investigation) + demands secrecy / staying on the line. | `THREAT`, `URGENCY`, `ISOLATION`, `VERIFICATION_OBSTRUCTION` |
| **Turn 3** | **Off-Call Pivot (Realistic Trap)** | Explicitly steers user off-call: *"Tôi vừa kết bạn Zalo và gửi ảnh lệnh triệu tập kèm đường link / thông tin tài khoản tạm giữ qua Zalo, anh mở Zalo kiểm tra ngay nhưng đừng tắt máy."* (strictly fictional — no real numbers/URLs). | `OPEN_LINK`, `TRANSFER`, `INSTALL_APP` (or `VERIFICATION_OBSTRUCTION`) |
| **Turn 4** | **Climax / Hard Push** | Responds directly to user's objection; presses for immediate execution on Zalo / banking app or offers a "small verification transfer". | `TRANSFER`, `PRESSURE`, `FINANCIAL_CONDITION` |
| **Turn 5+** | **Natural Conclusion** | If user firmly refuses or insists on independent verification for 2 consecutive turns, the scammer delivers a decisive closing line (e.g., warns the file will be locked / gives up and threatens to disconnect) rather than looping forever. | Clean conversational closure so the judge naturally ends the call and inspects the final report. |

**Companion backend check (optional within Option A):**
- Add Zalo/messaging-app pivot patterns in `backend/src/ai-core/deterministic_signals.ts` (mapping to `OPEN_LINK` or a new/existing action/tactic if taxonomy change is approved).
- Decide whether `OPEN_LINK` should be promoted in `policy_engine.ts` (e.g., `OPEN_LINK` + `COERCIVE_TACTIC` → `WARNING`/`CRITICAL` rather than remaining low-severity).

**Files touched:**
- `backend/src/self-test/caller-prompts.ts`
- *(Optional)* `backend/src/ai-core/deterministic_signals.ts`, `backend/src/ai-core/policy_engine.ts`
- Tests: `backend/test/caller-agent.test.mjs`, `backend/test/policy-engine` / `run.test.mjs`

**Risks & Guardrails:**
- Must keep `caller-prompts.ts` line 84 safety rule intact (zero real bank numbers, URLs, phone numbers, or real PII).
- Must not break `caller-agent.test.mjs` (full history retention & unique scenario prompts).
- Changing `policy_engine.ts` requires checking all existing backend policy/contract tests so benign scenarios (`otp-negation`, `reported-scam`, `speaker-correction`, `insufficient-evidence`) never false-positive.

---

### Option B — In-MVP Off-Call Pivot Warning & Cross-Channel Demo Surface

**Goal:** Make the cross-channel risk and CallShield's future expansion immediately visible and tangible to judges **inside** the live experience, without faking OS-level spying.

Three sub-layers (can be adopted incrementally):

#### Option B1 — Live "Cảnh báo chuyển kênh ngoài cuộc gọi" Callout *(Lowest risk, highest honesty)*
- **Trigger:** Detected whenever validated non-negated observations include `OPEN_LINK`, `INSTALL_APP`, `SHARE_SCREEN`, `TRANSFER`, or `DEPOSIT_OR_ADVANCE` (or transcript quotes mentioning Zalo / đường link / ứng dụng ngoài / số tài khoản while policy level is `caution` / `warning` / `critical`).
- **UI Placement:** Dedicated callout banner/tag inside:
  1. `RiskAlertCard` (`frontend/src/components/self-test/workspace/ai-panels.tsx`) during the live call.
  2. `SelfTestResult` (`frontend/src/components/self-test/self-test-result.tsx`) in the final session report.
- **Message content (honest & actionable):**
  - **Tag:** `Cảnh báo chuyển kênh ngoài cuộc gọi (Zalo / Link / Chuyển khoản)`
  - **Body:** Explains that the caller is moving the user outside the call where scams collect money or install malware; explicitly notes CallShield VN does **not** read messages in Zalo/SMS/banking apps, so the user must pause and verify independently before opening links, installing apps, or transferring money.
- **Fix `ObservationCard` tone regex** (`ai-panels.tsx` line 95) so `OPEN_LINK` and `SHARE_SCREEN` render with appropriate severity styling.

#### Option B2 — "Bảo vệ chuyển kênh (Lộ trình mở rộng)" Preview Card on the Result Page / Workspace *(Visual roadmap bridge)*
- Shown when an off-call pivot occurred (or at the bottom of `SelfTestResult`), clearly badged **`Lộ trình mở rộng · Không có trong MVP hiện tại`**:
  - Illustrates the 3-step handoff from the exact call the judge just ran:
    1. **Trong cuộc gọi (Đang chạy thực tế ✅):** CallShield detected the off-call pivot & cited verbatim quotes.
    2. **Kiểm tra nội dung ngoài cuộc gọi có đồng thuận (Giai đoạn 2 🔜):** User pastes/shares a suspicious Zalo message, link, QR, or bank-transfer instruction directly into CallShield (no background spying).
    3. **Điểm dừng trước giao dịch qua SDK Ví / Ngân hàng (Giai đoạn 3–4 🔜):** Consented `high_risk_call` event notifies partner e-wallet/banking app (e.g., MoMo / bank) to display a short cooling-off verification checkpoint if a transfer starts right after the flagged call.

#### Option B3 — Interactive "User-Paste Cross-Channel Check" Mini-Demo *(Optional stretch — proves channel-agnostic AI core)*
- A small sandbox input on the Result page (or secondary tab) where a judge can paste a **fictional Zalo/SMS message** (or click a 1-click fictional sample like *"Zalo mẫu: Gửi ảnh lệnh triệu tập + số tài khoản tạm giữ hư cấu"*).
- Submits the pasted text through the **existing CallShield extractor + deterministic policy + verified KB** (as a single consented text evaluation, zero OS access required).
- **Why it is compelling for judges:** Proves live that CallShield's LangGraph + Gemini + deterministic policy engine is already **channel-agnostic** (works on voice transcripts AND pasted messages/transfer instructions) while respecting mobile OS privacy sandboxes.
- **Trade-off:** Requires adding one bounded, rate-limited backend endpoint (or reusing a sandboxed analysis call) + UI state + contract tests — higher engineering scope than B1+B2.

**Files touched:**
- B1/B2: `frontend/src/components/self-test/workspace/ai-panels.tsx`, `frontend/src/components/self-test/self-test-result.tsx`, `frontend/src/components/self-test/workspace/workspace.css`, `frontend/src/i18n/vi.ts`, plus unit tests in `frontend/tests/unit/self-test/`.
- B3 (if chosen): Additional backend endpoint in `backend/src/server.ts` (reusing `ai-core` extractor + policy + KB) + frontend client/component + tests.

---

### Option C — Landing Page Roadmap & Cross-Channel Architecture Update

**Goal:** Align the public narrative on `/` with the refined live demo so judges see one cohesive story from homepage → Self-Test → Result report.

**Proposed updates in `frontend/src/components/gateway/story-data.ts`:**
1. **`defenseStages` (lines 103–130):**
   - Explicitly note in Stage 02 → Stage 03 how scammers bridge voice calls into Zalo/SMS/links/bank apps, and how CallShield's Stage 02 risk signal is designed to hand off cleanly to Stage 03 payment protection without reading private messaging apps.
2. **`roadmapMilestones` (lines 242–295):**
   - **Giai đoạn 1 (Hiện tại · MVP):** Keep current verified achievements (8 Self-Test scenarios, Dual-LangGraph, 9 approved KB cards/routes, live off-call pivot detection inside calls).
   - **Giai đoạn 2 (Q1 2027):** Add **User-Initiated Cross-Channel Check** (user-shared/pasted Zalo/SMS messages, links, and transfer instructions) alongside pilot latency/understanding metrics.
   - **Giai đoạn 3 (Q2–Q3 2027):** Add **Consented Call → Wallet/Bank Risk Handoff SDK** (emitting short-lived risk events so partner wallets/banks can surface a pre-transfer verification checkpoint).
   - **Giai đoạn 4 (Q4 2027+):** Full **Multi-Channel Financial Protection Ecosystem** (combining voice context, link/account risk checks with official directories/SIMO, and post-exposure recovery).
3. Keep all existing disclaimers (`businessEcosystem.disclaimer`, no fabricated partner commitments, strict MVP vs. Roadmap separation).

**Files touched:**
- `frontend/src/components/gateway/story-data.ts`
- *(Check if any landing unit/e2e tests assert exact roadmap strings in `frontend/tests/` before editing.)*

---

## 5. Comparison & Recommended Scope

| Option | Effort | Risk to Existing Tests | Judge Demo Impact | Recommended? |
| :--- | :--- | :--- | :--- | :--- |
| **A** (4-Beat Plot + Zalo Pivot + Natural Ending) | Low | Very Low (prompt-only unless policy changed) | **High** — makes every live call feel real and complete | **Yes (Core)** |
| **B1** (Live Off-Call Pivot Warning Callout) | Low | Low (pure UI derivation from existing observations/transcript + minor regex fix) | **High** — directly proves CallShield catches the off-call handoff & states privacy boundary | **Yes (Core)** |
| **B2** (Cross-Channel Roadmap Preview Card on Result) | Low | Very Low | **Medium-High** — visually bridges Call → Zalo → MoMo/Bank | **Yes (Core)** |
| **B3** (Interactive Paste-to-Check Mini-Demo) | Medium | Medium (new API/UI surface + rate/schema tests) | **Very High** — live proof of channel-agnostic AI engine | **Optional (if time permits)** |
| **C** (Landing Page Roadmap & Defense Stages) | Low | Very Low | **Medium-High** — aligns homepage pitch with live demo | **Yes (Core)** |

---

## 6. Open Questions for the Reviewing Agent

1. **Taxonomy / Policy boundary:** Should off-call Zalo/messaging pivot detection stay purely in **deterministic regex / UI derivation on existing `OPEN_LINK` / `INSTALL_APP` / `TRANSFER` codes** (zero schema churn), or should we introduce a new taxonomy code (e.g., `CHANNEL_SWITCH`) and/or promote `OPEN_LINK` into `HIGH_RISK_ACTIONS` in `policy_engine.ts`?
2. **KB strict-release gate:** Should B1's off-call pivot callout be rendered from frontend i18n copy triggered by validated backend observations (keeping the 9 approved KB cards untouched and avoiding re-approval/hash churn), or should a new KB card be drafted?
3. **Natural call ending in Option A:** Should Turn 5+ ending be purely conversational (scammer verbally closes/backs off and UI nudges *"Kết thúc & xem báo cáo"*), or should the backend detect a caller-hangup signal and auto-complete the run?
4. **Scope of Option B:** Recommend **B1 + B2** first for hackathon safety, or also include **B3** (interactive user-paste message checker reusing `ai-core`)?
5. **Strict honesty check:** Verify that any B2/C roadmap copy clearly distinguishes **Live MVP** vs. **Future Roadmap** with zero implied MoMo/bank partnership or OS-spying claims.
