---
generated-by: pa-skills:pa-architect
date: 2026-11-25T17:05Z
team_id: HACKATHON_DEMO
feature_id: KIEMCHI
jira_validated: false
stage_started: 2026-11-25T16:47Z
stage_finished: 2026-11-25T17:05Z
quality_score: { overall: 3.8, dimensions: { coverage: 4.0, soundness: 4.0, nfr: 4.0, standards: 3.0 }, rubric_version: "1.1" }
revision: 1
revision-history:
  - rev: 1
    date: 2026-11-25T17:05Z
    by: pa-skills:pa-architect
    model: gpt-6.1-sol
---

# Kiểm Chi technical architecture

This is a proposed greenfield blueprint. Application code and live integrations are future implementation work. It implements the workflow in [the product proposal](05_product_proposal.md). Research cutoff is 26 November 2026.

The PA Architect skill supplied model-first, relationship and determinism checks. Its registered defaults resolve to Java/SAP CAP and UI5/Fiori, with 23 capabilities in the manifests. The workspace contains no application repository or required SAP stack. Relevant general principles are applied to the selected web stack and the user's requested filename. Demo metadata substitutes for unspecified team/Jira identifiers.

## Decision and plain logic

Receive selected payment evidence, extract a candidate instruction, confirm critical fields, compare with a versioned supplier record, resolve independent verification, record owner approval, and export the reviewed instruction. Complete a clearly marked simulated action for the demo.

Use one web application, one worker process, a relational database, private artifact storage and one multimodal model adapter. Durable database jobs handle long extraction. The financial action uses an internal simulator.

## AI capability design

| Component | Input → output and responsibility | Why needed | Alternative and limitation | Evaluation |
|---|---|---|---|---|
| Multimodal extraction | Text and bounded image/PDF pages → typed amount, currency, invoice, supplier, beneficiary and source references | Vietnamese shorthand and varied scans create manual reconstruction work | OCR/templates/manual entry. Model can misread digits or confuse issuer and beneficiary | Critical-field exact match, missing-field recall, language/layout slices, correction rate |
| Grounded explanation and question drafting | Validated findings, confirmed fields and allowed evidence → explanation and verification question | Turn contradictions into a clear next action | Deterministic templates. Model wording can exaggerate certainty | Claim-to-evidence mapping, unsupported-claim rate, comprehension |
| Optional bounded tool use | Case-scoped request → lookup of supplier record or proposed verification task | Useful when additional case context is needed | MVP can prefetch records and create tasks deterministically | Wrong-case access, unauthorized tool requests and rejected arguments |
| Deterministic comparison/policy | Confirmed fields, supplier version and human evidence → findings and allowed actions | Money/account comparison and authority require consistency | Manual checklist is the baseline. Rules depend on correct structured input | Invariant tests, race/duplicate tests and decision correctness |

Call one extracts evidence. The server computes findings. An optional second call explains those findings and drafts a question. Model confidence is uncalibrated, and critical fields require human confirmation.

Retrieval uses tenant-scoped SQL and supplier IDs. A small versioned rule catalogue supplies policy. Vector retrieval, speech and a multi-agent framework have no necessary role in this MVP. Future semantic retrieval must resolve to authoritative IDs and versions.

## Technology selection

| Option | Verified capability at cutoff | Decision and access qualification | Documentation |
|---|---|---|---|
| OpenAI GPT-6.1 Terra, gpt-6.1-terra | Model page documents text/image input, structured outputs and function calling through Responses API. Standard text rates shown are US$1/input MTok and US$5/output MTok | Primary candidate. Paid server-side API, bounded reasoning/output, recorded model ID. Account access and Vietnamese quality need an authenticated smoke test | [Model](https://developers.openai.com/api/docs/models/gpt-6.1-terra), [structured outputs](https://developers.openai.com/api/docs/guides/structured-outputs), [vision](https://developers.openai.com/api/docs/guides/images-vision) |
| OpenAI GPT-6.2 Sol | Current catalogue documents multilingual text/image and tools | Evaluate if Terra misses critical fields. Relative task quality unmeasured | [Catalogue](https://developers.openai.com/api/docs/models) |
| Gemini 3.8 Flash, gemini-3.8-flash | Current catalogue labels it stable. Multimodal, structured-output and tool documentation available | Paid alternative if sponsor access or evaluation favors it. Same output validator | [Catalogue](https://ai.google.dev/gemini-api/docs/models), [model](https://aistudio.google.com/docs/models/gemini-3.8-flash), [structured output](https://ai.google.dev/gemini-api/docs/structured-output), [functions](https://ai.google.dev/gemini-api/docs/function-calling) |
| Gemini 4 Hydrogen | Current catalogue lists text, image, audio, video and PDF | Current-generation evaluation option. Provider capability claims require task tests | [Catalogue](https://ai.google.dev/gemini-api/docs/models) |
| Claude Sonnet 5.5 | Current documentation describes models, vision and capability discovery | Alternative provider conditional on paid access and benchmark. Provider changes require matching privacy notice | [Claude docs](https://platform.claude.com/docs/en/about-claude/models/overview) |
| Next.js/React and TypeScript | Proposed application stack | One codebase for UI, server routes and shared types. Team fluency can justify React/FastAPI instead | [Next.js](https://nextjs.org/docs) |
| PostgreSQL, Supabase Auth/private storage | Auth and RLS documented. SQL locks/constraints support consistent state | Managed services reduce setup. Business writes remain server-controlled | [Auth](https://supabase.com/docs/guides/auth), [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security), [locks](https://www.postgresql.org/docs/current/explicit-locking.html) |
| pgvector or Qdrant | Candidate vector retrieval | Exact supplier lookup suffices. Reconsider for a later searchable document library | [pgvector](https://github.com/pgvector/pgvector), [Qdrant](https://qdrant.tech/documentation/) |
| Local container / Vercel | Proposed hosting choices | Local web/worker first. Hosted web plus a durable worker needs deployment/timeout checks | [Vercel functions](https://vercel.com/docs/functions) |

Public capabilities were checked. No authenticated model call was made during research. Freeze model and SDK versions after a successful image/schema probe. Re-run evaluation on model changes. The current Gemini catalogue limits legacy 2.5 access and describes December 2026 routing changes, making award-era model selection inappropriate for a new build. [Lifecycle notes](https://ai.google.dev/gemini-api/docs/models)

At Terra's observed standard rates, 20,000 billed input tokens and 3,000 billed output tokens cost approximately US$0.035 per case. A planning allowance of 300 cases is US$10.50 in inference. This excludes image-token variation, additional reasoning, retries, cache writes, storage, tax and hosting. Track actual usage and cap output/spend. [Price source](https://developers.openai.com/api/docs/models/gpt-6.1-terra)

## Integration truth table

| Integration | MVP status | Verified evidence | Requirement before use |
|---|---|---|---|
| Model API | Proposed real inference | Public API/model docs | Paid key, quota and successful image/schema call |
| Supabase Auth/Postgres/storage | Proposed real service or local equivalent | Public docs | Credentials, tested RLS/private storage |
| Supplier/history records | Mock fixtures | Our synthetic schema | Label fixtures as demo data |
| Internal payment action | Simulated transaction | Our contract below | Demo tenant, explicit owner action, current approved draft, idempotency |
| Supplier callback | Human action and attestation | Established safeguard | Previously established contact. Scripted demo response labelled |
| SePay sandbox | Optional real sandbox | Docs describe test accounts and simulated incoming events | Login/account, sandbox token and authenticated webhook. This establishes inbound events, with outbound payment access unverified |
| SePay BankHub/live data | Future read connector | Public bank-linking/API docs | Contract/account permissions, bank support and consent |
| Zalopay merchant API | Future acceptance connector | Public merchant API docs | Merchant onboarding, app credentials and callback authentication |
| MoMo merchant API | Future connector | Developer page returned 403 | Obtain current docs and access |
| SIMO/nTrust intelligence | Future connector | System/product descriptions | API access, permissions and coverage unverified |
| Visa Agentic Ready | Future partner program | Vietnam issuer participation | Issuer engagement. Public announcement does not establish self-service access |
| ERP/Zalo accounts | Future connectors | Specific access not verified | Vendor docs, scopes, partner permissions and consent |

[SePay sandbox](https://developer.sepay.vn/vi/agents/cli/sandbox.md), [BankHub](https://developer.sepay.vn/vi/bankhub/tong-quan.md), [webhook authentication](https://developer.sepay.vn/vi/sepay-webhooks/xac-thuc.md), [Zalopay](https://docs.zalopay.vn/), [Visa](https://www.visa.com.vn/en_VN/about-visa/newsroom/press-releases/visa-launches-agentic-ready-program-in-asia-pacific-with-5-vietnam-based-issuers-to-advance-agentic-commerce.html)

## Architecture

~~~mermaid
flowchart LR
    E[Finance employee] -->|Select evidence and confirm fields| UI[Web review workspace]
    O[Owner] -->|Authorize exact reviewed draft| UI
    UI -->|User authentication| AUTH[Supabase Auth]
    UI -->|Authenticated case requests| API[Server API]
    API -->|Tenant-scoped transactions| DB[(PostgreSQL)]
    API -->|Artifacts and previews| OBJ[(Private object storage)]
    DB -->|Claim durable jobs| W[Analysis worker]
    W -->|Read bounded artifacts| OBJ
    W -->|Images and text with strict schema| AI[Configured multimodal API]
    AI -->|Candidate fields and source references| W
    W -->|Confirmed facts and supplier version| RULES[Deterministic checks]
    RULES -->|Findings and allowed actions| DB
    API -->|Established-contact task| TASK[Human verification workflow]
    TASK -->|Response and attestation| DB
    API -->|Explicit authorized demo action| SIM[Internal simulator]
    SIM -->|Idempotent simulated receipt| DB
    DB -->|Case state and audit evidence| API
~~~

The API and worker share modules. A separate worker process allows model requests/PDF rendering to survive web-request timeouts.

| Component | Responsibility | Authority boundary |
|---|---|---|
| Web workspace | Upload, preview, confirm, inspect, verify, approve/reject | User input. Server supplies status and allowed actions |
| API | Identity, tenant membership, artifacts, policy-controlled mutations and drafts | Authorizes writes, checks client/model data |
| Worker | Job claiming, extraction, validation and findings | Assigned case only. Approval/payment authority excluded |
| Model adapter | Bounded requests and structured parsing | Advisory/extraction, with no financial credentials |
| Policy module | Exact checks and permitted transitions | Versioned deterministic rules |
| Database | Versions, jobs, tasks, decisions, drafts and logs | Transactions and tenant isolation |
| Artifact storage | Sources, previews and exports | Private keys and short-lived authorized URLs |
| Simulator | Authorized demo completion | Current approved draft only |

## Data model

Application records use UUID IDs, tenant_id, UTC times and actor IDs. Tenant-owned references use composite foreign keys including tenant_id. JSON fields below have server schemas.

| Table | Required fields beyond common fields | Integrity/lifecycle |
|---|---|---|
| tenants | name, demo_mode, retention settings | Organization. Simulation requires demo_mode=true |
| memberships | user_id, role EMPLOYEE/OWNER, active | Unique tenant/user. Trusted role assignment |
| suppliers | display_name, current_version_id | Stable supplier identity. Pointer references its own version |
| supplier_versions | supplier_id, version_number, bank_code, encrypted account_number, holder_label, trusted_contact, contact_provenance, verified_by, verification_id, approved_by | Immutable verified version. Unique supplier/version. Initial onboarding has human verification and owner approval |
| cases | supplier_id, input_revision, row_version, status, current_analysis_id, confirmed_instruction | Input revision changes on evidence/critical-field edits. Row version changes on every mutation |
| artifacts | case_id, source_kind, object_key, sha256, MIME, page_count, input_revision_added, uploaded_by | Immutable source. New bytes create new artifact/revision |
| analysis_runs | case_id, input_revision, supplier_version_id, ordered artifact manifest, model_id, prompt/schema/policy versions, candidate/effective fields, findings, status, attempt, lease_until, usage | Unique case/revision/supplier-version/policy. QUEUED/RUNNING/COMPLETE/FAILED/SUPERSEDED |
| verification_tasks | case_id, optional supplier_id/analysis_id, instruction_hash, trusted-contact snapshot/provenance, method, status, verifier, response/evidence, completed_at | OPEN/COMPLETED/REJECTED. Exact instruction and contact binding. Initial onboarding uses independently obtained contact |
| decisions | case_id, optional analysis_id/verification_id, type, input_revision, supplier_version_id, instruction_hash, actor_id, reason | Immutable REVIEW_APPROVAL/CASE_REJECTION/MASTER_CHANGE/INITIAL_ONBOARDING. Owner differs from maker/change verifier |
| payment_drafts | case_id, decision_id, analysis_id, supplier_version_id, effective fields, instruction_hash, invoice_key, status, idempotency_key, simulated receipt | READY/SIMULATED/FAILED/STALE. Unique decision/key. At most one active/completed draft per supplier/invoice |
| audit_events | case_id, optional entity IDs, event_type, actor_id, request_id, before/after hashes, sequence | Append-only runtime writes. Unique tenant/case sequence |

Supplier records become verified after independent human verification and owner approval. An invoice cannot set verified status. An attestation records the human process, with remaining impersonation and insider risk.

### Relationships and proof

| Relationship | Cardinality/storage | Creation, update, deletion | Navigation/proof |
|---|---|---|---|
| Tenant to memberships/records | 1:N tenant FK | Authorized creation. Controlled retention purge | Tenant-filtered SELECT, FK/RLS |
| Supplier to versions/cases | 1:N supplier FK | Append versions. Retain historical links | Supplier-filtered SELECT, composite FK |
| Case to artifacts/runs/tasks/decisions/drafts/events | 1:N case FK | State transitions create children. Sources/decisions immutable | case_id query, ordered by time/id or sequence/id |
| Run to supplier version/artifacts | N:1 version FK, explicit artifact IDs in manifest | Freeze at run creation | Version JOIN, case/tenant artifact validation and hashes |
| Verification to run/instruction/contact | N:1 run FK where applicable, hash/contact snapshot | New task for changed instruction | Exact IDs, hash equality, contact provenance |
| Decision to run/task | N:1 optional FKs | Policy-controlled immutable decision | Explicit JOIN and role checks |
| Draft to decision/run | 1:1 decision, N:1 run | Create from approval, mark stale on semantic change | Unique FK and hash/version equality |

Relationships use explicit IDs. Manifest membership is application-enforced and needs tests. Replace it with a join table if later queries require relational artifact membership.

### Deterministic query contracts

These are proposed parameterized SQL queries, executed with RLS.

~~~sql
SELECT sv.*
FROM analysis_runs ar
JOIN supplier_versions sv
  ON sv.tenant_id = ar.tenant_id AND sv.id = ar.supplier_version_id
WHERE ar.tenant_id = $1 AND ar.id = $2;

SELECT id, case_id, status, created_at
FROM verification_tasks
WHERE tenant_id = $1 AND status = 'OPEN'
ORDER BY created_at, id;

SELECT d.id, d.actor_id, d.analysis_id, d.verification_id, d.instruction_hash
FROM payment_drafts p
JOIN decisions d ON d.tenant_id = p.tenant_id AND d.id = p.decision_id
WHERE p.tenant_id = $1 AND p.id = $2;

SELECT sequence, event_type, actor_id, request_id, created_at
FROM audit_events
WHERE tenant_id = $1 AND case_id = $2
ORDER BY sequence, id;
~~~

These answer which supplier version supported a review, which tasks are open, who approved a draft and what happened in a case. Account ownership, contact compromise and fraud prevalence require external evidence.

## Canonical fields and policy

amount_minor is a positive integer encoded as a JSON string. MVP currency is VND, with one unit representing one đồng. Accounts remain strings, preserving leading zeros. Normalize only agreed formatting characters. Reject hidden/control characters. Ambiguous digits, bank names and separators require confirmation. Compare bank/account exactly. Names provide context and cannot authenticate the destination.

instruction_hash is SHA-256 over canonical JSON containing tenant, case, supplier version, input revision, artifact hashes, bank/account, amount/currency, invoice reference and policy version. Shared server code fixes key order and Unicode normalization. The hash binds reviewed facts, with truth established through evidence and verification.

| Condition | Finding and next action |
|---|---|
| Critical field missing, ambiguous or unconfirmed | CRITICAL_FIELD_UNCONFIRMED, request confirmation |
| Message/invoice disagreement | SOURCE_CONFLICT, verify or correct |
| Bank/account differs from established record | BENEFICIARY_CHANGED, independent verification and owner master-change approval |
| Missing verified supplier/contact | SUPPLIER_UNVERIFIED, initial onboarding |
| Invoice matches active/completed draft | DUPLICATE_INVOICE, resolve before draft |
| Evidence/fields/supplier/policy version changes | REVIEW_STALE, re-review and invalidate earlier approval |
| Urgency/secrecy in text | Advisory cited context. These cues alone cannot determine authenticity |
| Required facts and verification current | Owner may approve exact instruction |

## API contracts

Endpoints require a verified session except any future provider webhook. Server validates tenant membership. Mutations use an idempotency key and If-Match with row_version for existing case edits. IDs in examples describe our proposed API.

| Endpoint | Input | Output/behavior |
|---|---|---|
| POST /api/cases | Tenant selection, optional supplier ID | Case ID/version, AWAITING_INPUT |
| POST /api/cases/{id}/artifacts | PNG/JPEG/PDF or pasted text. Proposed total 10 MB, six PDF pages | Artifact/hash/preview, new input revision. 413 size, 415 type |
| POST /api/cases/{id}/analysis | Expected revision, optional previous candidate run | 202 durable analysis ID, same key returns same job |
| GET /api/cases/{id} | Case ID | State, run, findings, source previews, tasks, allowed actions |
| POST /api/cases/{id}/instruction-confirmations | Run ID, confirmed/corrected fields, source references | New revision, stale prior approvals, deterministic re-review |
| POST /api/cases/{id}/verification-tasks | Current run ID | Task with server-selected established contact |
| POST /api/verification-tasks/{id}/result | Method, response, evidence, attestation | Completed/rejected task, exact instruction/role check |
| POST /api/suppliers/{id}/versions | Current version, verification ID, owner decision | Append version, update pointer and stale affected reviews |
| POST /api/cases/{id}/decisions | Run ID, APPROVE/REJECT, reason | Decision/draft where permitted, 409 stale/unresolved |
| POST /api/payment-drafts/{id}/simulate | Draft ID/hash and explicit owner confirmation | Demo receipt or 409, current approval required |
| GET /api/cases/{id}/export | Case ID | Evidence/decision JSON and masked summary |

### Extraction output

~~~json
{
  "case_id": "a7359885-8be0-5d48-a0a0-5c92277d229f",
  "input_revision": 1,
  "candidate_instruction": {
    "amount_minor": "127500000",
    "currency": "VND",
    "invoice_reference": "INV-DEMO-1048",
    "beneficiary": {
      "bank_code": null,
      "account_number": "0000009002",
      "holder_label": "DEMO PAYEE"
    }
  },
  "evidence": [
    {
      "field": "beneficiary.account_number",
      "artifact_id": "62429a5d-d19a-5853-898e-f66e197f5eea",
      "page": 1,
      "quote": "Tai khoan moi: 0000009002"
    }
  ],
  "uncertain_fields": ["beneficiary.bank_code"]
}
~~~

Use a strict schema, null for missing values, and no additional properties. Source IDs/pages must belong to the case. Text/PDF quotes must match available source text. Image values require visual confirmation because a model-generated quote is weak grounding. The example contains synthetic non-payable details.

Optional tools are get_supplier_record for the case's authorized supplier and prepare_verification_task for a current run. Backend prefetch and deterministic task creation are the default. Model tool authority covers neither financial action nor arbitrary URLs, SQL, record changes or approval. [Tool-calling docs](https://developers.openai.com/api/docs/guides/function-calling)

## Sequence diagram

~~~mermaid
sequenceDiagram
    participant Employee
    participant UI
    participant API
    participant DB as PostgreSQL
    participant Worker
    participant AI as Multimodal API
    participant Owner
    participant Simulator
    Employee->>UI: Upload request and invoice
    UI->>API: Create case and artifacts
    API->>DB: Store hashes and queue run
    API-->>UI: Case and analysis IDs
    Worker->>DB: Claim job and read versioned context
    Worker->>AI: Bounded evidence and extraction schema
    AI-->>Worker: Candidate fields and references
    Worker->>DB: Commit if revisions match
    API-->>UI: Fields requiring confirmation
    Employee->>UI: Confirm or correct fields
    UI->>API: Persist new revision
    API->>DB: Exact checks and verification task
    API-->>UI: Changed account and established contact
    Employee->>API: Record independent response and evidence
    API->>DB: Complete task and attestation
    alt Contact denies change
        Owner->>API: Reject case
        API->>DB: Rejection and audit evidence
        API-->>UI: Rejected case
    else Legitimate change confirmed
        Owner->>API: Approve supplier-record change
        API->>DB: Append version and invalidate old review
        Worker->>DB: Re-review against new version
        Owner->>API: Approve exact instruction
        API->>DB: Bound decision and draft
        Owner->>API: Confirm demo simulation
        API->>Simulator: Current draft and idempotency key
        Simulator->>DB: Simulated receipt once
        API-->>UI: Marked demo completion
    end
~~~

| Data | Origin and transformation | Destination/failure |
|---|---|---|
| Bytes/previews | Upload → MIME check, hash, isolated bounded rendering | Private artifact. Reject malformed/oversize input |
| Candidates | Evidence → model schema → normalization/reference checks | Run. Invalid/missing fields need confirmation |
| Confirmed instruction | Employee plus source references → canonical fields | Revision/new run. Prior approval stale |
| Beneficiary/contact record | Verified version → tenant lookup | Run/task snapshot. Missing record needs onboarding |
| Findings | Confirmed facts + history → versioned rules | Run/allowed actions. Partial failure keeps review pending |
| Verification response | Human contact → attestation/evidence | Task. Missing/denied change remains unresolved |
| Decision | Authenticated owner + current policy/run/task → locked transaction | Immutable decision/draft. Conflict returns 409 |
| Simulated receipt | Explicit owner + current draft → idempotent simulator | Draft/event. Retry returns stored receipt |

## Authentication and tenant isolation

API verifies Supabase identity, loads active membership and checks expiry/issuer/audience as applicable. Client tenant and role require server validation. [Supabase Auth](https://supabase.com/docs/guides/auth)

PostgreSQL uses an application runtime role without table ownership, superuser privileges or BYPASSRLS. Each transaction sets the verified user ID with transaction-local set_config, checks membership, then sets the permitted tenant context. RLS requires matching tenant and active membership. Pools clear context on commit/rollback. Private storage URLs are short-lived and authorized against case membership. [PostgreSQL RLS](https://www.postgresql.org/docs/current/ddl-rowsecurity.html), [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security)

Employees prepare/verify cases. Owners approve payments and master changes. A maker/change verifier cannot approve their own changed beneficiary. Server tests include direct endpoint bypass and revoked membership. Production owner approval requires MFA. MVP has two authenticated demo identities.

The simulator has no financial credentials. A future transfer adapter requires amount/destination-bound authorization, current approval, limits, provider authentication, step-up verification, idempotency and status reconciliation through documented APIs.

## Concurrency and failure handling

Use consistent locks in supplier → case → draft order for semantic changes and consequential actions. Network calls happen outside transactions. If-Match rejects stale edits. Unique idempotency keys plus payload hashes prevent duplicate mutations and key reuse with different content.

Workers claim queued jobs atomically using row locks and leases. Retry expired/transient jobs up to two additional attempts. Runs capture input, artifact and supplier/policy versions. Completion compares them under a transaction. Stale runs become SUPERSEDED. [PostgreSQL locks](https://www.postgresql.org/docs/current/explicit-locking.html)

Corrections create a new revision and invalidate decisions/drafts. Cached extraction can be reused for identical source hashes, with a new deterministic review. Supplier changes append versions, stale pending reviews and are rechecked at approval/simulation.

Approval inserts the decision, draft and audit event atomically after role, task, hash and version checks. The internal simulator persists its receipt transactionally and returns the same receipt after a lost response. Future external actions require an outbox, provider idempotency and an UNKNOWN state until reconciliation establishes the outcome.

| Failure | Detection | Recovery |
|---|---|---|
| Model timeout/429/5xx | Error category/attempt count | Bounded backoff with jitter, then manual checklist |
| Invalid output | Strict schema/reference validation | One repair within retry budget, then manual confirmation |
| Renderer failure/resource excess | Isolated timeout/limits | Reject source, request image/clearer evidence |
| Worker restart | Expired lease | Reclaim same job key, revision-check final commit |
| Concurrent supplier edit | Version/hash under lock | Supersede review and return 409 |
| Lost action response | Idempotency/payload record | Return previous result |
| Expired/deleted artifact | Object/manifest check | Retain permitted metadata, mark source unavailable |
| Optional webhook replay | Verified signature and event ID | Deduplicate, reconcile provider status |

## AI trust, security and privacy

| Risk | Control | Residual limitation/evaluation |
|---|---|---|
| Unauthorized transaction | Owner authority, exact approval binding, demo-only internal action | Future connector reauthorization. Direct bypass tests |
| Sensitive documents | Purpose-specific notice, minimum pages/fields, private storage, encryption, masking, controlled logs | Raw evidence may contain personal data. Pilot legal/provider review |
| Prompt injection | Inputs treated as data, strict schema, limited tools, server-selected IDs | Delimiters alone are insufficient. Hostile text/image evaluations |
| Hallucinated account/claim | Missing values remain null, references validated, critical fields confirmed | Visually plausible errors remain possible. Digit/layout slices |
| Forged evidence | Compare established records and independently verify contact | Compromised trusted contacts and insiders remain possible |
| False positive | Exact reason, correction path, legitimate-change process | Extra effort. Measure unnecessary escalations |
| False negative | Resolve missing/conflicting facts and preserve scope of review | Matching records can hide malicious legitimate accounts. Measure unsafe approvals |
| Audit tampering | Append-only runtime permission, hashes and sequences | Privileged admin can alter database. Production immutable audit storage |
| Withdrawal/deletion | Configurable retention/removal, restrict further processing | Preserve only legally justified audit metadata |

OWASP LLM01 supports treating untrusted content separately from instruction authority and applying least privilege. Adversarial tests remain required. [OWASP](https://genai.owasp.org/llmrisk/llm01-prompt-injection/)

OpenAI's current API data page states that customer data is not used for training unless the customer opts in. Default abuse logs may retain content up to 30 days with exceptions. Approved retention controls have eligibility conditions. Set Responses store=false and avoid unnecessary hosted conversation/file state, while accounting for other provider retention. [Data controls](https://developers.openai.com/api/docs/guides/your-data)

Google's terms distinguish paid/unpaid services and prohibit sensitive/confidential/personal information in unpaid services under the stated conditions. A real-data pilot uses paid terms and authorized processing. Development uses synthetic evidence. [Gemini terms](https://ai.google.dev/gemini-api/terms)

Vietnam's PDPL and Decree 356 apply from January 2026. Determine controller/processor roles, lawful basis, access/deletion and relevant impact-assessment/cross-border duties for a pilot. The architecture does not establish legal compliance. [DFDL 2026](https://www.dfdl.com/insights/legal-and-tax-updates/vietnam-personal-data-protection-2026-what-foreign-organizations-need-to-know/)

Proposed demo retention is 24 hours for synthetic uploads, with manual reset. Pilot retention follows approved legal/business needs. General telemetry omits raw bank accounts, identity documents, full prompts and secrets. Evidence access has separate controls.

## Performance and self-critique

Proposed targets are extraction p95 under 15 seconds for bounded files, visible queued state within one second, deterministic checks under 250 ms on small histories and correct review completion within two minutes. Measurements are pending.

| Review | Design resolution | Verification pending |
|---|---|---|
| AI necessity | Evidence reconstruction measured against OCR/manual entry | Extraction/task baseline |
| Stale approvals | Version/hash rechecks and lock order | Race integration tests |
| Attacker-supplied contact | Stored independently established contact | Injection/new-contact tests |
| Self-approval | Distinct owner and maker/verifier | Direct API role tests, collusion remains residual |
| Audit queries | IDs/FKs, manifests and versions | Migration/query tests |
| Payment receipt truth | Simulator/provider event ID, with image as evidence only | Forged receipt and replay tests |
| Model access | Current docs checked | Paid image/schema probe and quota |
| Bank access | Internal simulation; connector conditions listed | Validate before integrating |
| Cloud privacy | Data export and retention described | Network/storage and legal review |

Exact SQL lookup keeps supplier identity deterministic. The worker handles rendering/model latency. Deterministic task creation keeps the next step predictable. A model adapter supports a tested substitution without a broad orchestration framework.

## Phase VI closeout

**Findings.** Current APIs document the necessary image/schema capabilities. Public SePay sandbox and merchant APIs have explicit access requirements. Internal simulation can demonstrate the review value.

**Implications.** Start with two roles, verified supplier versions and one extraction pipeline. Complete the review flow before optional connectors.

**Unanswered questions.** Authenticated model availability, SDK versions, team fluency, provider access and domestic processing duties require implementation/pilot checks.

**Assumptions.** Paid API, local web/worker, managed database/Auth/storage, synthetic evidence and owner approval.

**Next phase.** Define a 48-hour schedule, a 3–5 minute demo and falsifiable evaluation gates.
