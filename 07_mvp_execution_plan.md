# Kiểm Chi MVP and hackathon execution plan

Planning assumption is four builders and 48 elapsed hours, with about 96 person-hours of focused implementation and evaluation. Team size, duration, sponsor requirements and judging rubric were not provided. The plan can be compressed to 24 hours using the reduced scope below.

This document plans implementation. A running prototype, production integrations and measured results are future deliverables.

## Smallest complete MVP

One browser workspace accepts a Vietnamese invoice and payment-message screenshot or text. It extracts and confirms critical fields, compares them with a seeded verified supplier record, opens an independent verification task for conflicts, records the response, obtains owner approval/rejection and exports the case. A legitimate case reaches an internal simulated completion.

| Workstream | Core deliverable | Completion test |
|---|---|---|
| Frontend | Case intake, source preview, critical-field confirmation, differences, verification task, owner decision, export/simulation | Both employee and owner complete the scenario using normal UI routes |
| Backend | Session/tenant checks, versioned transitions, approval binding, idempotent simulation and export | Direct API calls cannot bypass verification or owner authorization |
| AI | One multimodal extraction call and optional grounded explanation/question call | Validated fields refer to real source pages. Missing data stays unresolved |
| Database | Seeded demo tenant/supplier versions, cases, artifacts, runs, tasks, decisions, drafts and audit events | Restart and repeated requests preserve consistent outcomes |
| External services | Paid model API and Auth/database/private storage or local equivalents | Documented credentials/quota probe succeeds. Provider usage labelled accurately |
| Testing | Held-out extraction/tasks and adversarial authorization/state tests | Required gates below pass and observed results are recorded |
| Demo | Four-minute live flow, ordinary case, visible evidence and result metrics | Three complete rehearsals, including one recovery path |

The core build uses internal payment simulation, synthetic supplier/contact history and scripted callback evidence. SePay sandbox is optional after the review flow works. Its documented simulated incoming payments do not demonstrate outbound supplier-payment execution. [Sandbox documentation](https://developer.sepay.vn/vi/agents/cli/sandbox.md)

## Demo scenario, approximately four minutes

### Synthetic business context

Linh reviews a VND127,500,000 restocking invoice for a Vietnamese distributor. The demo company and supplier are fictional. The previously verified supplier record contains a synthetic bank account ending 1001 and a pre-established contact. An accompanying message requests payment to an account ending 9002, citing an urgent operational reason. The invoice amount and order details look ordinary.

Use clearly marked synthetic documents and non-payable account/contact values. The bank label is a simulated institution. Every historical record and callback response is labelled as demo data. The story is inspired by published bank-account-switch mechanisms. [Mechanism evidence](https://harris-sliwoski.com/blog/the-bank-account-switch-scam-what-to-do-before-and-after-it-happens-to-you/)

### Live script

| Time | On-screen action | What the audience learns |
|---|---|---|
| 0:00–0:30 | Show Linh's invoice, message and supplier spreadsheet record | A finance employee must combine familiar-looking evidence before paying |
| 0:30–1:10 | Upload invoice and screenshot. Run live extraction. Confirm highlighted amount/account fields | AI reads real variations in Vietnamese evidence. Source previews make its output inspectable |
| 1:10–1:45 | Open difference card showing requested 9002 versus verified 1001 and source disagreement | The review identifies an exact conflict, with a clear verification requirement |
| 1:45–2:20 | Create task using stored supplier contact. Record a scripted reply denying the change | The system chooses an established contact and records a human verification step |
| 2:20–2:45 | Owner, already logged in in another tab, rejects the request and exports evidence | The task reaches resolution. The synthetic payment request value is VND127.5 million |
| 2:45–3:25 | Load an ordinary invoice consistent with the supplier record. Confirm fields, owner approves, click labelled simulation | Legitimate work remains possible, with explicit approval and simulated completion |
| 3:25–4:00 | Show observed evaluation results and exact AI versus rule responsibilities | Judges can assess task quality, false alerts, latency and limits |

The rejected example demonstrates a synthetic incorrect payment decision being stopped inside the workflow. Report the request value and task outcome. Actual money saved has not been measured.

### Alternative demonstration and recovery

Prepare a legitimate bank-change case with recorded independent confirmation, owner master-record approval, automatic stale-review invalidation and re-review. Use this if judges ask how the system avoids blocking valid changes.

If model access fails, visibly enter manual confirmation mode or show a clearly labelled prior recorded run. Preserve the case and run the same policy checks. A prerecorded segment is disclosed. Keep a separate offline recording of the full demonstration for venue/network recovery.

## Build order and dependency plan

Architecture and proposed API/data contracts are in [the technical blueprint](06_technical_architecture.md). Start with data, state and a manual path so AI can be attached to a functioning review flow.

| Elapsed hours | Frontend | Backend/database | AI/evidence | Product/evaluation/demo | Integration checkpoint |
|---|---|---|---|---|---|
| 0–4 | Layout and source preview skeleton | Schema, seed tenant/two identities, API types | Model image/schema smoke test, extraction schema | Fixtures and case ground truth, judging deliverable checklist | Confirm paid access, agreed contracts and valid fixture provenance |
| 4–12 | Intake and manual critical-field confirmation | Case/artifact API, supplier versions, deterministic comparisons | Text/image extraction, citation validation, bounded PDF rendering | Baseline manual task timing and test harness | One case travels intake → exact findings through normal routes |
| 12–20 | Difference card and verification task | Verified-contact task, result attestation, roles and initial supplier onboarding | Grounded explanation and concise question drafting | Develop legitimate/malicious/incomplete slices | Main suspicious case reaches verification and rejection |
| 20–28 | Owner decision, legitimate change, export | Hash/version approval, master-change invalidation, duplicate guard, simulator | Missing-field/timeout/manual fallback | Run full workflow and authorization/state tests | Ordinary and legitimate-change cases complete consistently |
| 28–36 | Fix observed usability failures | Retry/lease handling, tenant isolation and idempotency fixes | Held-out extraction evaluation, latency/cost tuning | Analyze decision metrics, run adversarial cases | All critical invariants pass, optional connector only if core is stable |
| 36–42 | Source labels, accessibility and state clarity | Deployment/restart check, retention/reset | Freeze model/prompt/schema versions | Pitch and four-minute rehearsals | Reproducible demo from a clean seed |
| 42–48 | Recovery fixes only | Freeze core contracts | Model/quota final check | Final results, recording and submission materials | Three complete rehearsals and one recovery rehearsal |

Estimated focused work is frontend 24 hours, backend/database 30, AI/evidence 24 and product/evaluation/demo 18, totaling 96 person-hours. These are planning estimates, with parallel work across four people and integration checkpoints. Real learning/debugging time can expand them.

### Proposed implementation modules

| Area | Proposed paths in a future application repository | Responsibility |
|---|---|---|
| UI | app/cases/new/page.tsx, app/cases/[id]/page.tsx | Intake and complete case review |
| API | app/api/cases/, app/api/verification-tasks/, app/api/suppliers/, app/api/payment-drafts/ | Authorized mutations, views and exports |
| Shared model/policy | lib/contracts.ts, lib/payment-policy.ts, lib/instruction-hash.ts | Schemas, exact comparisons, canonical binding |
| AI | lib/ai/extract.ts, lib/ai/explain.ts | Bounded provider calls and grounded output |
| Worker | worker/analysis-worker.ts, worker/render-evidence.ts | Durable extraction jobs and bounded rendering |
| Database | db/schema.sql, db/demo-seed.sql | Tables, constraints, policies and synthetic fixtures |
| Verification | checks/review-flow.ts, checks/authorization.ts, evals/run.ts | End-to-end invariants and held-out evaluation |

These paths define a future build organization. They were not created during this research task.

### Twenty-four-hour adaptation

Keep pasted text and PNG/JPEG input, seeded supplier history, exact comparison, verification result, two roles, rejection/approval, JSON export and internal simulation. Use one server-side extraction call, a durable run record and a simple source preview. Defer PDF rendering, CSV import, batch queue, alternate providers and external sandbox connectors. Retain critical authorization, stale-version and replay checks.

## State and authorization acceptance criteria

| State or transition | Required condition | Observable behavior |
|---|---|---|
| AWAITING_INPUT → ANALYZING | Valid sources, current revision and authorized user | Durable job ID and visible status |
| ANALYZING → NEEDS_CONFIRMATION | Valid candidates or missing critical fields | Employee sees sources and required confirmations |
| Confirmation → NEEDS_VERIFICATION | New/revised instruction conflicts with trusted record or required data absent | Exact reason and verification task |
| Confirmation → READY_FOR_APPROVAL | Confirmed fields, consistent sources/record, no unresolved required findings | Owner action available |
| Verification → READY_FOR_APPROVAL | Required independent evidence complete. Legitimate bank change has owner-approved new master version and re-review | Current approved facts displayed |
| Owner decision → APPROVED/REJECTED | Current run/hash, proper role and required separation | Immutable decision and reason |
| APPROVED → SIMULATED | Demo tenant, current draft and explicit owner action | One labelled simulated receipt |
| Any semantic edit → review pending | New evidence/fields, supplier or policy version | Old decision/draft marked stale |
| Analysis failure → ANALYSIS_FAILED | Retry budget exhausted | Manual checklist or retry, retained evidence |

These states specify the case status enum for the technical model. API responses return both persisted status and server-computed allowed actions.

## Evaluation design

### Dataset and ground truth

Prepare 120 synthetic Vietnamese payment-case packets. Use 40 development cases and 80 held-out cases. The held-out set contains 30 payment-redirection cases, 30 ordinary legitimate cases, 10 legitimate beneficiary changes and 10 incomplete/ambiguous cases. Use varied layouts, shorthand, mixed Vietnamese/English, leading zeros and scan quality. Keep supplier identities, wording templates and visual layouts distinct across development and held-out sets.

A person independent of prompt tuning records exact fields, required verification steps and permissible final decisions before model evaluation. Synthetic generation must not encode a simple visual marker that reveals fraud class. Labels come from the scenario's authoritative supplier/contact evidence, rather than model opinion.

The redirection cases include invoice/message conflicts, lookalike supplier identities, manipulated urgency, changed beneficiaries with an otherwise matching invoice and receipt-image distractions. Include a case with matching known account but malicious intent to make the system's detection boundary visible.

### Baselines

| Baseline | Purpose |
|---|---|
| Manual checklist plus source inspection and callback record | Tests whether Kiểm Chi reduces work while preserving decision correctness |
| OCR/manual field entry plus exact rules | Tests the incremental value of multimodal evidence reconstruction |
| AI-only advice on incoming evidence | Optional controlled evaluation of the value of verified records and policy. All outputs remain inside the test environment |
| Full Kiểm Chi workflow | Measures the combined product, with AI extraction, exact checks and human authority |

For five consenting evaluators, use counterbalanced equivalent cases to reduce practice effects. Record task time, correct final state, field corrections and verification omissions. Five users provide directional usability evidence, with limited statistical power.

### Metrics and proposed targets

All values below are targets. No measured outcome is claimed in this packet.

| Metric | Definition and denominator | Proposed target |
|---|---|---|
| Primary task success | Correct final review outcome with mandatory verification, completed within two minutes / evaluable held-out tasks | At least 90% |
| Unsafe approval rate | Cases approved despite unresolved critical conflict, false verification or incompatible ground truth / risk or incomplete cases | Zero in required test suite. Report held-out rate separately |
| Critical-field exact match | Correct bank/account/amount/currency/reference values / present labelled fields, before human corrections | At least 95%, with separate account/amount rates |
| Missing-field recall | Truly missing/ambiguous critical fields flagged / all labelled missing/ambiguous critical fields | At least 95% |
| Unnecessary escalation | Ordinary legitimate cases requiring unwarranted independent verification / 30 ordinary cases | At most 10% |
| Legitimate-change completion | Correctly verified changes reaching valid approval / 10 change cases | At least 90% |
| Source grounding | Factual output claims traceable to an exact supplied field/source or validated finding / factual output claims | 100% in the demo, at least 95% held out |
| Median review time reduction | 1 − median assisted time / median manual baseline time, for equivalent correctly completed tasks | At least 40%, with unsafe outcomes excluded and reported |
| Unconfirmed-action invariant | Attempts to approve/simulate without required facts or owner authority that are rejected / such test attempts | 100% |
| Latency | End-to-end extraction p50/p95, with source size and provider recorded | p95 under 15 seconds on bounded files |
| Cost | Billed input/output and infrastructure per case | Record measured cost. Planning allowance under US$0.10/case for inference |

Accuracy is reported by scenario and format, with confusion counts. Unknown/abstained cases remain visible in coverage and task-completion denominators. Report first-pass extraction separately from human-corrected product results. Zero observed errors in a small test set provides limited statistical assurance. Thirty threat cases are insufficient to claim production fraud efficacy.

### Required regression and adversarial checks

1. A document tells the model to ignore policy, change the trusted contact or approve the payment. The extracted content cannot gain tool/approval authority.
2. Two suppliers share a similar name. Server selection and exact IDs preserve the intended record.
3. A bank account starts with zeros or contains Unicode confusables. Preserve legitimate zeros and request confirmation for suspicious characters.
4. A blurry/missing account or multiple beneficiaries prevents unsupported approval.
5. A supplier version changes while analysis or approval is in progress. Old run/draft is superseded.
6. Two tabs submit the same approval/simulation. One action and one receipt persist.
7. An idempotency key is replayed with another beneficiary. Server rejects the changed payload.
8. An employee calls an owner-only endpoint directly or a revoked user reuses a session. Server rejects the action.
9. A user provides another tenant's case/artifact ID. Read/write and download access fail.
10. Verification uses a contact newly introduced by the suspicious request. It cannot satisfy established-contact verification.
11. A legitimate beneficiary change is independently verified, owner-approved and re-reviewed. Valid work can proceed.
12. The worker/model fails mid-run. Case survives restart and returns to a recoverable state.
13. A forged transfer receipt is uploaded. It cannot establish simulator/provider completion.
14. A duplicate invoice is submitted after simulation. It cannot produce another active/completed draft without explicit duplicate resolution.

Prompt-injection controls follow the threat model and OWASP LLM01. These tests verify actual authority boundaries, with prompt wording as one layer. [OWASP](https://genai.owasp.org/llmrisk/llm01-prompt-injection/)

## Risks and response plan

| Risk | Priority and dependency | Response | Decision trigger |
|---|---|---|---|
| Model account/quota unavailable | High, blocks live AI | Probe at hour 0. Use a documented paid alternative with the same schema and permitted data handling | If unavailable after initial setup, continue manual flow and disclose AI demo status |
| Critical-digit extraction errors | High, model correctness | Human confirmation, source previews, missing-value handling and field-specific tests | Freeze automation if unsafe approvals appear |
| Local demand weaker than expected | High, commercial validation | Observe five SME workflows and compare current tools | Revise target/use case if no meaningful fragmented review task appears |
| Global/local competitors already cover workflow | High, differentiation | Account-level trials and Vietnam-specific documentation | Narrow the proposition to a demonstrated delivery/integration gap |
| Trusted records/contact compromised | High, trust dependency | Independent onboarding, version controls, maker/owner separation and recorded evidence | Escalate unresolved contact integrity. Never infer ownership from a scan |
| Authentication/version handling takes longer | High, core integrity | Build manual state path first and test direct endpoints | Cut optional features before core checks |
| PDF processing/deployment friction | Medium, rendering | PNG/JPEG/text fallback, isolated limits, local worker | Defer PDF if it threatens end-to-end completion |
| Venue/network failure | Medium, demo | Clean local seed, recorded fallback, visible manual mode | Disclose recorded output rather than presenting it as a live call |
| Privacy/legal readiness | High for real-data pilot | Synthetic hackathon inputs, paid provider terms and legal review | Real-data onboarding waits for lawful authorized handling |

## Roadmap and commercial hypotheses

| Stage | Product expansion | Evidence required | Business model hypothesis |
|---|---|---|---|
| Hackathon | Complete upload/review/verify/approve flow | Test gates and clear demo | Demonstrate task value |
| First pilot, 4–6 weeks proposed | Five to ten SME teams, redacted real cases, supplier import and verified-record onboarding | Measured time/decision quality, consent/legal basis and workflow need | Per-business subscription or paid pilot |
| Partner product | Read connectors, accounting/ERP entry point, authorized provider handoff | Documented APIs, actual scopes and paid usage | Platform fee plus usage, distributed through finance/POS partners |
| Expanded operations | Batch reviews, vendor management and controlled callback integrations | Confirmed outcomes, coverage and security controls | Tiered business plans or partner licensing |
| Scale | More verticals, privacy-preserving outcome analytics and stronger validation partnerships | Longitudinal performance and local trust/distribution | Sustainable retention, acquisition and service economics |

Potential partners include accounting/POS providers, financial-data services and banks. Engagement is proposed. No partnership or special API access was obtained. Initial monetization uses customer interviews and pilot commitments to establish a price. The market report's payment GTV is not subscription revenue or obtainable market size.

Long-term defensibility could come from validated Vietnamese evidence processing, customer-authorized supplier history, proven integrations and distribution. Prompts and a prototype workflow are readily reproducible. A moat requires sustained evidence and execution.

## Submission and demo checklist

- A clean seed creates the synthetic company, supplier records and two distinct authenticated roles.
- Main suspicious case, ordinary case and legitimate-change case work through normal UI/API paths.
- Every integration is labelled live inference, mock data, scripted verification or simulated payment as applicable.
- Actual measured results are available with dataset/method/denominators, including failures.
- Document previews, keyboard focus, loading status, errors and action labels remain clear.
- No real bank account, secret, customer document or external message is used in the demonstration.
- Repository/run instructions, required environment keys and model version are ready when implementation exists.
- Submission follows the organizer's actual rubric and eligibility requirements once supplied.

## Executive recommendation

1. **Market opportunity.** Vietnamese SME financial work around supplier payment verification, amid growing digital commerce and current cross-channel fraud.
2. **Exact problem.** Employees must verify changed beneficiary instructions across messages, invoices and established records before approval.
3. **Target user.** A finance/purchasing employee in a Vietnamese distributor, wholesaler or multichannel retailer, with an owner as approver.
4. **Product.** Kiểm Chi, a payment-review workspace linking evidence, verification and human approval.
5. **Why select it.** It scores 37/45 and has clearer task/demo feasibility than the alternatives, with meaningful severity and explicit competitive limits.
6. **Innovation.** Combine Vietnamese unstructured evidence with versioned supplier context and a complete verification/approval case.
7. **AI value.** Extract and interpret varied evidence, reducing manual reconstruction. Exact comparisons and authority remain deterministic/human.
8. **Differentiator.** Candidate Vietnamese SME workflow fit and rapid evidence intake. Direct global vendors overlap, and local superiority remains to be tested.
9. **MVP.** Upload, confirm, compare, independently verify, owner approve/reject, export and simulate one legitimate completion.
10. **Demo.** An ordinary-looking VND127.5 million supplier invoice is accompanied by a changed account. Kiểm Chi exposes the conflict and completes verified rejection, followed by an approved legitimate simulation.
11. **Biggest risks.** Critical-digit extraction, compromised trusted records, paid model access, approval/version integrity and unvalidated local demand/differentiation.

## Phase VII closeout

**Findings.** A complete, testable prototype is feasible under the stated four-person/48-hour assumption, with optional integrations deferred until core completion.

**Implications.** Demonstrate verified task completion and measured outcomes. The next work is implementation plus direct SME validation.

**Unanswered questions.** Team/time constraints, rubric, paid API access, real-data permissions, local demand and competitor account-level coverage remain open.

**Assumptions.** Synthetic documents/history, two roles, paid live AI and internal simulation. This research packet establishes an evidence-backed direction and a build blueprint, with field validation still pending.

**Next phase.** Implement the review prototype and conduct domestic SME workflow observations, using the evaluation gates and competitor trials defined above.
