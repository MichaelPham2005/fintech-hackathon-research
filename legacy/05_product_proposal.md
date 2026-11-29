# Kiểm Chi product proposal

Kiểm Chi is a working product name. Naming and trademark availability have not been checked. The proposal follows the evidence and qualifications in [problem discovery](04_problem_discovery.md).

## Vision and positioning

**One-sentence pitch.** Kiểm Chi helps Vietnamese SME finance teams verify supplier payment instructions by comparing messages and invoices with established records, then completing an independent verification and approval workflow.

**Vision.** Every consequential supplier payment has a clear chain from the request and verified beneficiary to the person who approved it. Employees spend less time assembling evidence and retain authority over financial decisions.

**Primary user.** An SME accounts-payable, purchasing or finance employee reviewing supplier invoices.

**Approver and buyer.** The owner or finance lead responsible for outgoing payments and supplier master records.

**Initial segment hypothesis.** Vietnamese wholesale, distribution and multichannel retail SMEs using messages, invoice scans and spreadsheets or lightweight business software. Domestic demand remains unvalidated.

**Challenge fit.** AI Assistant and Anti-Scam/Fraud Prevention, with cybersecurity controls for document and instruction handling. It improves an employee's daily workspace through a bounded financial task.

**Core value.** A review produces exact evidence, an actionable verification task and a durable decision bound to the proposed beneficiary and amount.

Vietnamese payment and finance tools already support many routine tasks, while global payment-security vendors address supplier fraud. The product's candidate advantage is a focused Vietnamese SME experience that can start with uploaded evidence and previously verified records. Superior price, demand and effectiveness remain hypotheses. [SePay](https://sepay.vn/agents), [Casso](https://casso.vn/), [Trustmi](https://www.trustmi.ai/), [nsKnox](https://nsknox.net/)

## Why a user would use it

A user opens Kiểm Chi when a supplier payment needs review, particularly when instructions arrive as a scan or message, contain a new beneficiary, or disagree with existing records. The output supports the actual approval task and stays attached to the case. It reduces repeated document inspection and makes the next verification action explicit. These benefits must be measured in the prototype and pilot.

The established account-switch safeguard is to contact a previously known supplier representative before changing payment details. Kiểm Chi makes that safeguard easy to execute and record. The product cannot establish account ownership from an invoice or AI interpretation alone. [Safeguard evidence](https://harris-sliwoski.com/blog/the-bank-account-switch-scam-what-to-do-before-and-after-it-happens-to-you/)

## Main use cases

| Use case | Trigger | Result |
|---|---|---|
| Review an ordinary supplier invoice | Amount and beneficiary appear consistent | Documented review ready for owner approval |
| Verify a beneficiary change | Invoice or message introduces a different account | Review paused with an exact discrepancy and independent verification task |
| Resolve contradictory evidence | Message, invoice and supplier record disagree | Employee corrects extraction or verifies the real instruction before approval |
| Onboard an unfamiliar supplier | No trustworthy prior bank/contact record exists | Initial supplier-verification workflow and recorded owner approval |
| Reject suspected diversion | A previously established contact denies the changed instructions | Rejected case and evidence export for internal follow-up |

## End-to-end user journey

### One payment case from receipt to decision

| Step | User input/action | AI contribution | System action | Human authority and output |
|---|---|---|---|---|
| 1. Create a case | Select supplier and upload invoice plus message screenshot or pasted text | No model call yet | Validate file type, size, tenant and consent. Record provenance | Employee chooses what evidence to share |
| 2. Extract the instruction | Inspect source preview | Extract proposed amount, currency, bank/account, invoice reference, requested change and source evidence | Store structured candidate fields and source locations | Employee confirms or corrects critical fields |
| 3. Compare with established records | Review extracted fields against supplier record | Explain contextual contradictions or pressure in the message using cited source evidence | Exact comparison checks beneficiary, amount consistency, duplicate invoice and record versions | Review card shows concrete differences and missing information |
| 4. Open verification task | A bank change or uncertainty requires resolution | Draft a concise question about the exact change | Create task using a contact already present in supplier records. New-contact onboarding follows separate review | Employee sees the contact's provenance and initiates contact outside the MVP |
| 5. Record verification | Enter response and attach evidence, or correct a mistaken extraction | Summarize the response as advisory text | Save verifier, time, method, contact version and verified facts. Rerun deterministic checks | A human attests to the verification, with evidence |
| 6. Obtain owner decision | Owner reviews the full case | Brief explanation grounded in existing evidence | Enforce server-side policy, role permissions and current versions | Owner rejects, requests more evidence, or approves the reviewed instruction |
| 7. Complete the workflow | Export payment instruction or run a clearly marked demo simulation | No model authority over financial execution | Create an immutable reviewed draft bound to amount, beneficiary and case. Demo provider simulates authorized completion | Real-world transfer remains a separately authorized banking action. Prototype shows simulated receipt |
| 8. Retain outcome | Read/export the case | Optional factual summary | Maintain evidence, approval, version and action logs within retention settings | Case has an auditable completed state |

### Decision vocabulary

| Vietnamese display text | Meaning and next action |
|---|---|
| Đang phân tích | Processing is ongoing. Show progress and retry/cancel controls |
| Cần kiểm tra thông tin | Critical extraction is incomplete or conflicting. Confirm source values |
| Cần xác minh thay đổi tài khoản | Proposed beneficiary differs from the established record. Use the stored contact |
| Chưa đủ căn cứ | Trustworthy information is missing. Obtain independent evidence |
| Chờ người duyệt | Verification requirements are satisfied and the owner can review |
| Đã duyệt thông tin thanh toán | A named person approved the exact reviewed instruction |
| Đã từ chối | Owner rejected the case, with a recorded reason |
| Mô phỏng hoàn tất | Demo provider recorded the authorized simulated action |

Avoid a universal “safe” claim. Matching records proves consistency with those records, subject to their integrity and currency.

### Fallbacks and errors

| Situation | User experience and system behavior |
|---|---|
| Blurry account number or multiple possible beneficiaries | Highlight source, request a clearer file or manual entry, require confirmation and keep approval pending |
| AI timeout or quota exhaustion | Retain case and offer bounded retry or the same manual checklist |
| No prior supplier record | Start initial verification. Information from the incoming request remains unverified |
| Supplier unreachable | Keep task open and payment draft pending |
| Legitimate beneficiary change | Human records independent confirmation, owner approves a new master-record version, and the case is re-reviewed |
| Extraction correction | Preserve original candidate and correction provenance. New analysis invalidates earlier approval |
| Duplicate invoice or repeated request | Show linked cases. Resolve before producing another approved draft |
| Record changes after review | Invalidate stale review/approval and display the changed facts |
| Missing threat-feed integration | Show feed status as unavailable. Continue record-based checks with an explicit coverage description |
| Suspicious instructions inside an uploaded document | Treat text as evidence. Record any detected instruction attempt and prevent it from controlling tools or policy |

## Feature priorities

### Must Have

| Feature | Pain addressed | How it works | AI contribution | Expected user value |
|---|---|---|---|---|
| One case with document/message intake | Evidence is scattered and tedious to inspect | Upload image/PDF or paste text, with source preview and bounded storage | Extracts facts across varied Vietnamese layouts and language | Less manual entry and coherent review context |
| Evidence-linked payment comparison | A plausible document can hide changed details | Compare exact extracted fields with versioned supplier records. Display source quote or page/region | Identifies context and produces a grounded explanation | User can inspect why the review paused |
| Independent verification task | Verification can follow an attacker-supplied contact | Create task from established contact, draft question, record human response | Drafts a specific question and concise case summary | A clear action replaces vague suspicion |
| Role-based owner approval and record versioning | Approval can lose its link to the reviewed instruction | Server binds approver to exact amount, currency, beneficiary and versions | Provides advisory summary only | Clear responsibility and consistent decisions |
| Completed draft, demo simulation and audit export | A warning can leave the user without resolution | Export reviewed instruction, simulate completion and preserve the decision trail | Summarizes logged facts when required | Demonstrates end-to-end task completion |

These five features include source validation, privacy controls, authentication and recoverable state. They form one workflow.

### Should Have

| Feature | Pain addressed and mechanism | AI contribution and value |
|---|---|---|
| Supplier CSV import | Existing records sit in spreadsheets. Import with human verification of bank/contact fields | Suggest column mapping, retain deterministic validation |
| Batch review queue | Employees handle several invoices. Sort cases by required action and due date | Summarize each case with evidence, keep priority rules transparent |
| Email attachment/share entry point | Opening another application adds effort | Extract from user-selected evidence within the same review workflow |
| Read-only financial connector | Prior records or payment history reside elsewhere | Retrieve permitted facts with explicit provider access, improve context |

### Could Have

| Feature | Future purpose | Dependency and AI value |
|---|---|---|
| Verified bank ownership service | Establish beneficiary ownership through authoritative information | Documented partner access and coverage. AI cannot replace this evidence |
| Approved supplier callback integration | Reduce verification effort | Identity and contact assurance, recording consent, provider contract. AI supports multilingual conversation |
| ERP/POS integration | Bind reviewed instruction to the accounting/payment process | Authorized write API, tenant roles and audit integrity |
| Organization-level fraud pattern analysis | Identify recurring suspicious account/contact changes | Sufficient labelled data, privacy permissions and measurable incremental accuracy |

## Competitive differentiation

### Product behavior

Kiểm Chi uses a payment case as its persistent unit of work. It reads user-selected evidence, retrieves a specific verified supplier record, points to exact conflicting fields, creates an appropriate verification task, and records a human decision. Context, actions and provenance are intrinsic to the workflow.

An empty conversation has no authority over bank-record versions, role separation or approval state. The application enforces those constraints independently of its language model. The user can verify the explanation against source evidence and see the case reach resolution.

### Comparison with alternatives

| Alternative | What it provides | Candidate added value | Strength of differentiation |
|---|---|---|---|
| MoMo/Zalopay/bank security | Payment, identity/device controls and some transaction/recipient risk | Supplier-specific context before the authorization step | Plausible local workflow gap. Requires product trials |
| SePay/Casso financial workflows | Receipt confirmation, reconciliation, finance queries and business automation | Independent supplier-change review linked to source evidence and owner approval | Adjacent extension. Partner distribution is plausible |
| Trustmi/nsKnox | Cross-system payment protection, vendor validation and sophisticated controls | Vietnamese SME intake, lightweight setup and clear local evidence workflow | Hypothesis. Broad capabilities overlap and local availability/cost are unverified |
| Manual checklist and callback | Established reliable safeguard when followed | Less evidence assembly, preserved versions and consistent case completion | Must win on measured effort with equal decision quality |

Competitor capabilities are sourced in [the competitor report](02_competitor_analysis.md). No unsupported feature-absence or pricing claims form the product advantage.

### Context and possible defensibility

Customer-owned context includes verified supplier bank/contact records, invoice history, prior reviews and confirmed change outcomes. Model prompts and basic comparisons are readily reproducible. A longer-term advantage would come from proven Vietnamese document evaluation, local integrations, trusted distribution and a permissioned corpus of confirmed outcomes. Each requires sustained execution and data rights. The MVP has no established proprietary moat.

### Why AI contributes

The intake must handle Vietnamese shorthand, mixed-language messages, scan layouts and an instruction's relationship to an invoice. Multimodal extraction and contextual interpretation reduce manual reconstruction across these formats. Conventional rules then compare account/amount/reference facts and enforce approval requirements.

A rules-only system with fully structured trustworthy input can perform much of the comparison. The MVP therefore evaluates AI against OCR plus manual entry and exact rules. AI earns its place through better evidence intake and lower review effort while preserving decision quality.

## Phase V closeout

**Findings.** One payment case links evidence, comparison, independent verification, owner decision and a completed draft. Five MVP capabilities demonstrate that flow.

**Implications.** Architecture should prioritize source provenance, version-bound state and limited tool authority. Model choice follows the extraction/evaluation need.

**Unanswered questions.** Real supplier data quality, willingness to upload documents and current competitor account-level coverage remain open.

**Assumptions.** Upload-first web interface, two human roles, synthetic demo supplier history and simulation. These choices are reversible for a pilot.

**Next phase.** Specify data, APIs, AI responsibilities, authorization and failure handling for this workflow.
