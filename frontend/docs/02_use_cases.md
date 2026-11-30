# CallShield VN — Product Use Case Specification

**Version:** 2.2 — Public trial, incident continuity, and fintech showcase  
**Date:** 2026-11-29  
**Project:** MoMo Tech Contest 2026  
**Status:** Product point of truth for architecture, implementation, evaluation, and pitch preparation  
**Supersedes:** `02_core_use_cases_v2.1.md`  
**Source basis:** v2.0 proposal, inherited scam taxonomy and Vietnam knowledge base, critical product review, and consent feasibility review.

> **Product promise:** Help a person recognize actionable signs of financial manipulation during a supported call, understand why the warning was raised, and independently verify the request before acting.

> **Non-claim:** CallShield does not establish criminal intent, authenticate a caller, detect deepfakes, access arbitrary cellular calls, or guarantee that fraud is prevented.

---

## 0. Executive product decision

CallShield is a **real-time manipulation and financial-risk intervention engine**. The engine is demonstrated through a public protected WebRTC reference application, but its core contracts are designed for future authorized integration with VoIP, SIP/contact-center, OEM dialer, telecom, or communication-platform hosts. It is not a universal phone-call recorder and must not be pitched as one.

The contest MVP must be **publicly trialable**: judges can open a public HTTPS URL and complete a live or solo end-to-end trial without the team's local machine, VPN, source checkout, or manual intervention. AI must be the essential value-producing component, not a decorative feature.

### 0.1 Product priorities

| Priority | Capability | Decision |
|---|---|---|
| P0 | Real-time protection within one supported call | Build and demonstrate |
| P0 | Evidence-backed explanation and safe response | Build and demonstrate |
| P0 | Consent, revocation, deletion, and degraded-mode behavior | Build and demonstrate |
| P0 showcase | User-identified incident continuity across rotating callers/sessions | Build after core single-call path is stable; include in judging build if privacy gates pass |
| P0 showcase | Minimal risk event to a clearly labeled payment sandbox | Demonstrate fintech handoff; no real MoMo integration or automatic block |
| Future | On-device processing on the protected user's device | Architecture and legal feasibility track, not an MVP claim |
| Out | Arbitrary cellular-call audio, Zalo/other-app audio, automatic transaction blocking | Do not claim |

### 0.2 Key product tensions

1. **Protection versus consent:** two-party opt-in is the conservative MVP model, but a malicious caller can refuse. This is a known production-adoption blocker, not a solved problem.
2. **Warning versus false alarm:** a false critical warning can damage legitimate interactions. Alerts must be tiered, evidence-linked, and reversible.
3. **Early intervention versus incomplete evidence:** the system should warn before a harmful action when justified, but never invent an unobserved payment request.
4. **Vietnamese specificity versus keyword matching:** local knowledge must improve interpretation and verification, not create simplistic rules such as “công an = scam.”
5. **AI value versus unnecessary complexity:** AI is needed for temporal, contextual interpretation. Deterministic logic should handle consent, policy, evidence validation, retention, and authorization.

---



#### 0.3 Contest requirements: public trialability and AI centrality

**Public trialability is a release requirement, not a deployment nice-to-have.** The judging build must provide:

- a public HTTPS entry URL, with no VPN, local tunnel, developer laptop, or source-code setup;
- a **Two-device Live Trial** in which two browsers join one protected session and speak novel content;
- a **Solo Self-Test** in which one judge selects an authorized synthetic/consented audio fixture that is replayed at real-time cadence through the same audio ingestion, STT, semantic extraction, evidence validation, policy, and warning pipeline;
- visible service readiness, supported-browser/device guidance, and concise test instructions;
- no precomputed verdicts in either trial mode;
- an end-to-end judge journey target of no more than three minutes from opening the URL to seeing an evidence-backed result.

**AI centrality must be demonstrable.** Removing semantic AI should materially reduce the product to a keyword/rule baseline. The MVP must prove that AI can:

1. interpret Vietnamese semantics and omitted context;
2. accumulate manipulation signals across turns;
3. distinguish direct requests from quotation, reported speech, negation, and correction;
4. extract evidence-grounded observations from unseen judge speech;
5. handle a legitimate counterpart containing similar keywords without an unsupported warning.

Deterministic logic remains responsible for authorization, evidence integrity, lifecycle, policy thresholds, and actions. This safety layer does not make AI optional; it constrains how AI-generated observations are converted into interventions.

## 1. Product boundary

### 1.1 MVP product

A public protected WebRTC calling application in which two participants can speak using real microphones. Once the active consent policy is satisfied, the protected participant receives incremental AI-generated risk observations, warnings, cited evidence, and safe verification options.

A one-device audio replay path may be provided for independent judge testing, but it must use the same live detection pipeline. Text input is a development and evaluation interface only.

### 1.2 Long-term product direction

Reusable call-protection technology integrated through an authorized VoIP provider, OEM dialer, telecom partner, or other platform with a valid technical and legal basis. A fintech system may consume a minimal risk event and make its own independent decision.

Long-term deployment requires separate validation of:

- access to audio in the target channel;
- lawful basis, notice, consent, and retention duties;
- model/provider data handling;
- supported devices and routes;
- false-positive tolerance;
- partner authorization and incident accountability.

### 1.3 Protected-device-only processing

**Definition:** speech-to-text, risk detection, evidence selection, and warning generation occur on the Protected User's device. Audio and transcript are not sent to CallShield servers or third-party AI providers and are not retained by default.

This changes **where processing occurs**, not whether the remote participant's voice is processed.

It can reduce cloud disclosure, retention risk, latency dependence, and provider exposure. It does **not**:

- create access to cellular or third-party app audio;
- automatically remove notice or consent obligations;
- authorize recording or evidence sharing;
- prove that deployment is lawful in Vietnam;
- solve the refusal problem if two-party opt-in remains mandatory.

For this reason, protected-device-only processing is a **future production option requiring legal and technical review**, not the legal justification for the MVP.

### 1.4 Actors

| Actor | Goal / responsibility |
|---|---|
| Protected User | Receive protection, understand warnings, choose a safe response, and control data |
| Remote Participant | Join the call; receive applicable notice; provide or withhold consent under the active policy |
| Trusted Contact / Official Organization | Independently help the user verify a claim when contacted by the user |
| Authorized Payment Sandbox | Optionally consume a minimal risk event and display a separate verification prompt |
| Product Operator | Maintain versioned policy, knowledge, auditability, deletion, and service status |

The AI model, STT, rules, knowledge retrieval, and state manager are internal system components, not actors.

Additional contest/integration roles:

- **Judge / Trial User:** completes a live or solo trial without team assistance.
- **Host Communication Platform:** supplies authenticated session/audio-source mapping and an authorization assertion when the engine is embedded outside the WebRTC reference application.

---

## 2. Actor-goal use cases

| ID | Use case | Observable result | Priority | Verdict |
|---|---|---|---|---|
| UC01 | Receive real-time protection during a call | Timely evidence-backed intervention without unsupported accusation | P0 | Keep |
| UC02 | Continue protection across a user-identified scam incident | Manually attached prior incident improves journey interpretation across rotating callers/sessions | P0 showcase | Keep, gated by privacy controls |
| UC03 | Understand a warning and decide how to respond | User sees evidence, uncertainty, and independent verification options | P0 | Keep |
| SU01 | Control consent and protection | Consent scope, refusal, revocation, retention, and deletion are enforced | P0 | Redesign for clarity; retain conservative MVP |

**Minimum shippable MVP:** UC01 + UC03 + SU01.  
**Judging build target:** UC01 + UC03 + SU01 are the non-negotiable protection core. UC02 incident continuity and the payment sandbox are differentiating showcase capabilities and may be included only after the core path and their specific privacy/authorization gates pass.

---

## 3. Shared input, processing, decision, and output contracts

### 3.1 Inputs

| Input | Required properties | Exclusions |
|---|---|---|
| Live audio | Session ID, participant role, timestamps, consent state | No arbitrary phone/app interception |
| Incremental transcript | Segment ID, text, speaker when available, start/end time, STT confidence | Never treat transcript as perfectly accurate |
| Conversation state | Observed claims, tactics, corrections, unresolved uncertainty | No unobserved future event |
| Optional prior context | Explicit incident selection, source call, authorized excerpts, expiry | No automatic number/voice identity linkage |
| Vietnam knowledge | Version, source, applicable scenario, verification route, review date | No fabricated hotline or stale unverified contact |
| Service state | STT/model/network/output availability | No silent “safe” state when unavailable |

### 3.2 Processing responsibilities

1. Validate active processing authorization before accepting audio for AI.
2. Produce incremental transcript and retain uncertainty.
3. Extract observed claims and manipulation signals with evidence spans.
4. Update temporal state while preserving corrections and negation.
5. Distinguish observation, inference, and external verification.
6. Apply deterministic intervention policy to validated findings.
7. Retrieve context-appropriate Vietnamese verification guidance.
8. Deliver an attention cue and explanation appropriate to severity.
9. Reject stale, revoked, unsupported, or late output.

### 3.3 Decision representation

Every emitted finding must contain:

```yaml
finding_id: unique identifier
call_id: source call
observed_at: timestamp
scenario_labels: zero or more SC01-SC05 labels
observations:
  - evidence_segment_id
  - normalized observation
  - confidence
manipulation_stage: optional observed stage
risk_level: INFO | CAUTION | WARNING | CRITICAL
reason: concise user-facing rationale
uncertainty: explicit limitations
recommended_action: safe next step
knowledge_source_ids: zero or more versioned references
policy_version: intervention policy version
consent_snapshot_id: authorization used for processing
```

A raw model probability is not, by itself, the user-facing decision.

### 3.4 Outputs

| Output | Requirement |
|---|---|
| Protection status | Active, awaiting consent, declined, withdrawn, degraded, or unavailable |
| Warning | Tiered; no definitive accusation without appropriate evidence |
| Evidence | Actual transcript spans and timestamps; resolvable source IDs |
| Current interpretation | Observed tactic/stage and uncertainty, not hidden chain-of-thought |
| Verification guidance | Independent and context-specific; versioned source |
| User action | End call, continue, stop protection, or open verification guidance |
| Data control | Inspect consent scope, retained context, expiry, detach, delete |

---

## 4. UC01 — Receive real-time protection during a call

**Level:** User goal  
**Priority:** P0  
**Primary actor:** Protected User  
**Supporting actor:** Remote Participant  
**Goal:** Receive an actionable warning early enough to reconsider an unsafe request without unnecessarily disrupting legitimate conversation.

### Preconditions

- Supported WebRTC environment and audio route.
- Active consent policy under SU01 is satisfied.
- Protection state is visible and understandable.
- Service availability is known.

### Main flow

1. Participants join an ordinary WebRTC call.
2. SU01 completes the applicable disclosure and authorization gate.
3. CallShield shows that protection is active.
4. Audio is processed incrementally; transcript uncertainty is retained.
5. The system accumulates relevant observations across turns, including corrections and negations.
6. When validated evidence crosses intervention policy, CallShield emits the lowest sufficient severity.
7. The Protected User receives a local attention cue; no cue is injected into the outbound audio stream unless explicitly designed and disclosed.
8. The warning contains actual evidence, observed stage, uncertainty, and a safe next action.
9. The user can open UC03, continue, end the call, or stop protection.
10. At call end, temporary state is purged after the authorized review window unless separately retained under UC02.

### Intervention policy

| Level | Example condition | Default behavior |
|---|---|---|
| INFO | Weak contextual signal; no action required | No interruption; optional passive status |
| CAUTION | Unverified sensitive claim plus mild urgency | Discreet cue; suggest independent verification |
| WARNING | Multiple coherent manipulation signals or sensitive request | Noticeable cue; show evidence and “pause and verify” |
| CRITICAL | Coercion plus imminent transfer/credential/control request | Strong cue; prioritize end-call-and-verify action |

Severity must depend on validated combinations and temporal context, not a single keyword.

### Critical assumptions and barriers

- STT may be wrong for accents, code-switching, noise, overlap, names, account terms, or numbers.
- The user may not look at the screen or may be under stress.
- A scammer may use implication rather than explicit requests.
- Legitimate police, school, hospital, employer, and family calls may contain urgency or payment language.
- A critical warning may damage trust if wrong; false-critical errors need separate measurement.
- The WebRTC audio path does not prove production access to cellular or third-party calls.

### Fallbacks

- Low STT confidence: avoid quotation certainty; request no conversational intervention; show degraded interpretation only when useful.
- Model timeout: preserve call; show protection degraded; never label safe.
- Contradictory evidence: update or retract findings with provenance.
- Consent withdrawn: stop new processing and discard late results.
- Unsupported audio route: disclose that nonvisual warning cannot be guaranteed.

### Acceptance criteria

1. Two devices can conduct a novel live call and receive non-precomputed incremental output.
2. Evidence distributed across turns is accumulated without using future speech.
3. A warning can occur before a financial request only when the observed prefix independently supports it.
4. Every cited evidence ID resolves to an actual authorized segment.
5. Legitimate, quoted, negated, corrected, and ambiguous controls do not receive unsupported WARNING/CRITICAL output.
6. Repeated evidence does not create alert spam; material escalation remains possible.
7. Failure or withdrawal creates explicit degradation and no late unauthorized result.
8. The user can end the actual call or continue it; AI never performs a financial action.

**Judge proof:** novel live speech, legitimate control, observed warning onset, evidence inspection, actual end-call action, and a simulated service failure.

#### Feasibility validation status

UC01 is supported by the target architecture. Feasibility for audio ingestion, Vietnamese streaming STT, end-to-end latency, and local cue routing is **under active POC validation by the team**. The point-of-truth design remains complete so implementation can follow a consistent target; provider selection, latency budgets, trigger windows, and optimization parameters must be updated from measured POC results. Until then they are assumptions, not achieved performance claims.

---

## 5. UC02 — Continue protection across a user-identified scam incident

**Level:** User goal  
**Priority:** P0 showcase, gated by core readiness and privacy controls  
**Primary actor:** Protected User  
**Goal:** Recognize the continuation of one manipulation journey even when phone numbers, session IDs, callers, or claimed roles change.

#### Vietnam-specific rationale

The feature must not assume that a suspicious relationship is tied to one phone number. Scammers may rotate SIMs, caller IDs, accounts, or roles. One incident may progress through a purported recruiter, police officer, prosecutor, school representative, visa office, or payment coordinator. The product value is **incident continuity**, not caller re-identification.

#### Bounded judging scope

- One user-created incident, one prior protected session, and one current protected session.
- The Protected User explicitly labels and creates the incident, for example `Học bổng Canada`.
- A later session is attached manually; there is no automatic linkage by number, name, voice, device, timing, or contact graph.
- Store only a redacted structured summary, observed tactic IDs, scenario family, source-session references, authorization references, and expiry.
- No raw audio, full transcript, voiceprint, embeddings, caller identity assertion, or complete financial/identity secret.
- Temporary post-call review buffer: target five minutes, only if disclosed and authorized before realtime processing.
- Retained incident TTL: maximum 24 hours, with immediate user delete and authorization-time enforcement.
- A new session independently satisfies SU01 for current realtime analysis.

#### Consent timing

1. Before realtime processing, both live participants grant `realtime_analysis`; the notice also separately discloses a bounded `temporary_review` buffer of up to five minutes after call end.
2. If temporary review is not granted by both parties, current-call content is purged at call end and cannot be converted into a retained incident.
3. During the authorized review window, the Protected User may choose **Create incident** and see the exact fields, purpose, and 24-hour expiry.
4. Retaining or reusing Remote Participant-derived excerpts requires a valid purpose-specific `incident_retention` authorization under the active policy.
5. If that authorization is unavailable, the system may save only a Protected User-authored personal note and non-identifying user-selected labels; it must not retain remote transcript quotations or derived personal content.
6. If no valid save decision is completed before the five-minute buffer expires, transient state is purged.
7. In a later protected session, the Protected User manually attaches the incident. Current participants authorize current analysis; prior context is used only while its retention/reuse authorization remains valid.

#### Main flow

1. Call A produces validated findings such as exclusive opportunity and credibility pressure.
2. Call A ends and enters the authorized temporary review state.
3. The Protected User creates a minimal incident such as `Học bổng Canada`.
4. Call B starts from a different invitation, caller, or claimed role.
5. The Protected User manually attaches the incident.
6. The system keeps prior and current evidence provenance separate.
7. AI evaluates whether current observations continue the same user-selected journey, without asserting caller identity.
8. Deterministic policy may escalate only when validated prior and current observations satisfy the approved rule.
9. The warning explicitly states which part depends on prior context.
10. Detach, delete, revoke, or expiry invalidates dependent findings and re-evaluates current-call-only state.

#### Example

```text
Call A: “Bạn đã được chọn cho học bổng toàn phần.”
Incident: “Học bổng Canada”
Call B, different session/role: “Phòng visa yêu cầu chuyển phí xác nhận hôm nay.”
Interpretation: Exclusive opportunity → deadline pressure → financial extraction
```

#### Guardrails and operational barriers

- User may attach the wrong incident; attachment never proves relationship.
- Prior model error may contaminate the current call; prior observations remain unverified context with explicit provenance.
- Same number, changed number, familiar voice, or similar script never establishes identity.
- Retained incident access requires a stable owner-bound demo identity; caller-entered names and room links are insufficient.
- If authorization is missing, revoked, expired, ambiguous, or the incident belongs to another owner, do not attach it.
- UC01 remains fully usable when UC02 is unavailable.

#### Acceptance criteria

1. Same Call B produces explainably different results with and without the manually attached incident when prior evidence is materially relevant.
2. A different number, invitation, or claimed role can be attached without identity claims.
3. Prior/current evidence provenance resolves independently.
4. Unrelated sessions never inherit context automatically.
5. Delete, expiry, detach, or authorization withdrawal prevents subsequent access and invalidates dependent output.
6. Cross-owner access is denied.
7. When remote-content retention is not authorized, only the permitted personal-note fallback is stored.
8. The system never claims two callers are the same person or organization.

**Judge proof:** scholarship incident across two different sessions/roles, A/B attached versus detached, inspect lineage, then delete and show invalidation.

## 6. UC03 — Understand a warning and decide how to respond

**Level:** User goal  
**Priority:** P0  
**Primary actor:** Protected User  
**Goal:** Understand the warning and choose a proportionate, safe response before taking a sensitive action.

### Main flow

1. The user opens a warning.
2. CallShield shows:
   - what was observed;
   - the actual supporting excerpts and timestamps;
   - the current manipulation stage, if supported;
   - what remains uncertain;
   - why the combination matters;
   - a context-appropriate independent verification route.
3. The user chooses one of:
   - end call and verify independently;
   - continue call with protection active;
   - stop protection;
   - open recovery guidance if harm already occurred.
4. If the user ends the call, the live WebRTC session disconnects.
5. The system never records verification as successful without a reliable result.

### RAG and knowledge controls

RAG is justified only for **current, source-backed Vietnamese verification guidance**, not for deciding consent or inventing risk evidence.

Each knowledge item must include:

```yaml
knowledge_id: stable ID
scenario_ids: applicable scenarios
institution: named organization or category
source_url: official source where available
retrieved_or_reviewed_at: date
valid_from: optional
valid_until: optional
recommended_verification_route: text
prohibited_claims: text
status: active | stale | withdrawn
```

Rules:

- Prefer official Vietnamese public-sector, hospital, school, bank, or platform sources.
- Never generate a phone number or URL from model memory.
- If the contact cannot be verified, instruct the user to find the official channel independently.
- A retrieved warning article supports guidance, not proof that the current caller is fraudulent.
- Stale or withdrawn entries cannot appear as active directions.

### Human authorization

- CallShield recommends; the user decides.
- End-call action requires one explicit user action.
- Contacting family, police, school, hospital, employer, or payment provider is user-initiated.
- No automatic transaction block, report, message, or third-party disclosure in MVP.

### Exceptional cases

- **Possible genuine emergency:** do not delay emergency assistance; advise rapid independent verification in parallel.
- **Familiar voice:** state identity unverified; no deepfake score.
- **Possible legitimate fee:** explain concerning conditions, not “confirmed scam.”
- **User ignores warning:** respect the choice while protection remains active.
- **Harm already occurred:** provide recovery steps without guarantees or requests for secrets/payment.

### Acceptance criteria

1. Every warning exposes resolvable evidence and uncertainty.
2. Observation, inference, and external verification are visibly distinct.
3. Each scenario family receives a relevant verification route from versioned knowledge.
4. No unverified hotline, link, identity, institution, or recovery claim is generated.
5. End call works; continue and stop-protection choices are respected.
6. Genuine emergency controls do not advise delaying care.
7. Expired or revoked evidence is no longer exposed.

---

## 7. SU01 — Consent and protection control

**Level:** Supporting user goal  
**Priority:** P0  
**Actors:** Protected User and Remote Participant

### 7.1 Why two-sided consent exists in the MVP

The MVP sends or makes available both participants' speech for AI processing in a WebRTC environment. The conservative design therefore requires explicit affirmative authorization from both participants before audio is captured for AI, buffered for analysis, or transmitted to an AI/STT provider.

This is a **privacy-first demo decision**, not a conclusion that two-party opt-in is the only lawful production model in Vietnam.

### 7.2 What each participant agrees to

The call transport agreement and AI-processing agreement are separate.

| Scope | Protected User | Remote Participant |
|---|---|---|
| Join ordinary call | Agrees | Agrees |
| Real-time AI processing | Explicit opt-in | Explicit opt-in under MVP |
| Cloud/provider processing | Receives disclosure and opts in | Receives disclosure and opts in |
| Temporary review window | Explicitly disclosed | Covered only if included in granted scope |
| Cross-call retention | Separate purpose-specific authorization | Separate authorization if policy requires their content to be retained/reused |
| Sharing to external system | Separate authorization | Separate review where their data is included |

No single “I agree” should silently authorize calling, AI analysis, retention, and external sharing.

### 7.3 Current MVP consent workflow

1. Both participants join an ordinary call lobby/session.
2. Before AI processing, each sees a concise versioned disclosure covering:
   - purpose;
   - data processed;
   - local/cloud processing location;
   - provider category where applicable;
   - default non-recording rule;
   - temporary review window;
   - how to withdraw;
   - consequence of declining.
3. Each independently chooses **Allow protection** or **Continue without protection**.
4. Protection starts only when both affirmative decisions are valid. Immediately before AI processing begins, both participants hear a short audio confirmation that AI protection is active and that audio is not recorded by default. The audio announcement reinforces notice; it does not substitute for affirmative consent in the MVP.
5. An active indicator and stop-processing control remain visible.
6. Either party can withdraw. New AI input stops immediately; pending and late output is canceled or discarded.
7. Ordinary call transport may continue.
8. At call end, transient state is purged after the authorized review window.
9. Retention for UC02 requires a separate purpose-specific grant.

### 7.4 Feasibility concerns

- A malicious caller has no incentive to consent and can disable the protection value.
- The Remote Participant bears privacy risk but receives little direct benefit.
- A pre-call consent screen increases abandonment and creates confusion between “join call” and “allow AI.”
- Withdrawal during inference requires technical enforcement, not merely a visual state.
- Provider logs, retries, telemetry, and backups may conflict with the stated deletion promise.
- Re-consent for every call can create fatigue; broad standing consent can become uninformed.
- Two-party opt-in makes the MVP defensible but is a production-adoption blocker.

### 7.5 Improved MVP workflow

The MVP retains two-party opt-in but reduces avoidable friction:

1. **Separate ordinary calling from AI protection.** A declined AI request never blocks the call.
2. **Use a short first-layer notice** with a link to details. Avoid legal jargon.
3. **Show symmetrical choices:** “Allow protection” and “Continue without AI.” Do not use dark patterns.
4. **Bind consent to one call and one processing purpose.** No default cross-call retention.
5. **Show processing location:** on-device, CallShield server, or named provider category.
6. **Provide a persistent active indicator and one-action withdrawal.**
7. **Use a short timeout.** No response equals no AI authorization.
8. **Record consent evidence without storing conversation content.**

### 7.6 Step-by-step state machine

| State | Event | Next state | Enforcement |
|---|---|---|---|
| CALL_READY | Participants connected | CONSENT_PENDING | AI audio path closed |
| CONSENT_PENDING | Both opt in before timeout | PROTECTION_ACTIVE | Open authorized AI path |
| CONSENT_PENDING | Either declines | CALL_ONLY | Keep AI path closed |
| CONSENT_PENDING | Timeout/no response | CALL_ONLY | Treat as no authorization |
| PROTECTION_ACTIVE | Either withdraws | WITHDRAWING | Stop input; cancel work |
| WITHDRAWING | Purge/late-output barrier complete | CALL_ONLY | No new evidence displayed |
| PROTECTION_ACTIVE | Call ends | REVIEW_OR_PURGE | Enforce authorized window |
| REVIEW_OR_PURGE | No retention grant / window expires | PURGED | Delete transient state |
| REVIEW_OR_PURGE | Separate UC02 grant valid | INCIDENT_RETAINED | Store minimal authorized record |
| INCIDENT_RETAINED | Delete/revoke/expire | PURGED | Remove and invalidate caches |

### 7.7 Rejection, timeout, withdrawal, and exceptions

- **One party rejects:** ordinary call continues; no AI; rejection is not a risk signal.
- **No response:** treat as decline after the disclosed timeout.
- **One accepts, one rejects:** no AI starts; do not repeatedly pressure the rejecting party.
- **Withdrawal mid-call:** stop accepting AI audio; cancel requests where possible; discard late responses; clear transient state according to policy.
- **Network loss during consent:** no AI activation until a valid recorded grant is confirmed.
- **Consent service unavailable:** call-only mode.
- **Participant leaves/rejoins:** require a new grant if session identity or scope changed.
- **Minor or vulnerable participant:** do not infer capacity; product/legal policy must define eligibility before release.
- **Provider cannot honor deletion/zero-retention promises:** do not make those promises; change provider/configuration or block release.

### 7.8 Verification, recording, and enforcement

Each consent record must include:

```yaml
consent_snapshot_id: unique ID
call_id: session ID
participant_id: session-scoped pseudonymous ID
scope: realtime_analysis | temporary_review | incident_retention | external_share
processing_location: on_device | callshield_cloud | provider_category
notice_version: version ID
policy_version: version ID
decision: granted | declined | withdrawn | expired
decision_at: timestamp
expires_at: timestamp or call end
withdrawn_at: optional timestamp
```

Enforcement requirements:

- Audio ingress checks active authorization before AI buffering.
- Every inference request carries the consent snapshot ID and call/session scope.
- Output is revalidated against current authorization before display.
- Revocation increments session authorization version so stale output fails closed.
- Retained incidents carry source consent and expiry references.
- Deletion invalidates caches, embeddings, queued jobs, and derived findings in scope.
- Audit logs store authorization events and system actions, not raw conversation content by default.
- Network and storage inspection during refusal/revocation must show no unauthorized processing.

### 7.9 Production alternatives requiring separate review

#### Model A — Conservative cloud, two-party opt-in

Current MVP. Clear privacy boundary and feasible demo, but weak scammer adoption.

#### Model B — On-device, two-party opt-in

Audio and transcript remain on the Protected User's device. Privacy improves, but malicious refusal still blocks protection.

#### Model C — On-device, Protected User authorization plus remote notice

The Protected User enables local-only processing; the Remote Participant receives a clear notice. No cloud transmission, default recording, retention, or sharing. This could reduce consent friction but changes SU01's business logic and requires Vietnamese legal/privacy review before adoption.

#### Model D — Authorized platform/partner model

An OEM dialer, telecom, or VoIP platform operates protection under an approved policy and technical integration. This may provide stronger audio access and governance but creates partner dependency, certification, and deployment lead time.

**Required pitch wording:** “Two-party opt-in is our conservative WebRTC MVP design. Production deployment will require a separately validated legal and technical operating model; on-device processing may reduce data exposure but does not by itself remove notice or lawful-basis requirements.”

---



#### 7.10 Engine integration authorization contract

The reusable engine must not hard-code a LiveKit consent screen. A host platform supplies a signed/verified authorization assertion containing at least:

```yaml
protection_session_id: host-normalized session ID
authorized_source_ids: authorized audio-source IDs
participant_roles: protected user and remote participant
scopes: realtime_analysis, optional temporary_review, optional incident_retention
notice_version: version shown by host
policy_version: consent/authorization policy
processing_location: configured processor class
authorization_epoch: monotonically increasing version
expires_at: timestamp
```

The host platform is responsible for presenting the applicable notice, collecting consent when its policy requires it, authenticating session control, and emitting withdrawal or membership-change events. CallShield remains responsible for fail-closed audio ingress, epoch enforcement, purpose limitation, late-result rejection, and lifecycle controls.

For the WebRTC contest host, session authentication uses one-time invite redemption and short-lived role-bound tokens. This authenticates control of a session role; it does not verify a participant's real-world identity.

## 8. Scenario families and detailed representative use cases

The five families are evaluation domains, not five separate products. Each must include risky, ambiguous, and legitimate controls. Multi-label output is allowed, but the system should present one coherent intervention.

### SC01 — Authority: purported police investigation

**Problem:** A caller claims official authority, alleges criminal involvement, isolates the target, and requests sensitive or financial action.

**Target users:** Vietnamese adults receiving an unexpected authority claim, especially users unfamiliar with official processes.

**Observed journey:** authority claim → accusation → secrecy/isolation → urgency/coercion → transfer, credential, app-install, or control request.

**AI-essential value:** combine indirect signals across turns and recognize coercive progression. A keyword rule is insufficient because legitimate discussions may mention police, money laundering, or verification.

**Risky example conditions:**

- unverified police/prosecutor/court identity;
- remote “investigation” and secrecy request;
- instruction to prove innocence through money, credentials, screen sharing, or app installation;
- threat of arrest or account freezing if the user disconnects.

**Legitimate/ambiguous controls:**

- a family member describing a known scam;
- a legitimate appointment notice without remote payment instruction;
- a caller advising never to transfer money to an “official safe account.”

**Output:** “Unverified authority claim combined with secrecy and a sensitive-action request. End the call and independently contact the official organization through a verified public channel.”

**Guardrails:** do not claim the caller is not an officer; do not invent police contacts; do not advise confronting the caller.

**Verdict:** Keep. Strongest demonstration of temporal reasoning and fintech relevance.

### SC02 — Emergency: alleged family accident

**Problem:** A caller exploits fear and urgency by claiming a relative is injured and immediate payment is required.

**Target users:** parents, grandparents, caregivers, and relatives who may act before independently checking.

**Observed journey:** relationship claim → medical crisis → inability to contact relative → immediate payment → repeated urgency.

**AI-essential value:** recognize the combination while preserving a safe path for genuine emergencies.

**Risky conditions:**

- caller is not independently verified;
- target is discouraged from calling family/school/hospital;
- payment is demanded immediately to a personal or changing account;
- details are vague, inconsistent, or corrected under pressure.

**Legitimate controls:**

- known hospital channel with verifiable patient/department details;
- family member asking the user to come to hospital without payment pressure;
- genuine emergency where delaying assistance would cause harm.

**Output:** “A real emergency may be possible, but the identity and payment request are unverified. Arrange urgent care if needed and verify in parallel through family, school, or the hospital's independently found official channel.”

**Guardrails:** never tell the user to delay emergency care; no definitive fraud label based only on urgency.

**Verdict:** Keep with emergency-safe policy.

### SC03 — Trust: suspected relative impersonation

**Problem:** A familiar-sounding caller claims to be a relative and requests urgent money or sensitive action.

**Target users:** anyone receiving unusual financial requests from a familiar identity, particularly older users and families with members living away.

**Observed journey:** familiar identity claim → explanation for unusual channel/voice → urgency → request for secrecy or transfer.

**AI-essential value:** detect semantic and behavioral inconsistency. The MVP does not verify voice authenticity.

**Risky conditions:**

- caller avoids a known callback route;
- requests transfer to a new third party;
- refuses a family verification question;
- insists that the user not contact another relative;
- uses urgency that prevents independent verification.

**Legitimate controls:**

- genuine relative with an unusual but independently verifiable request;
- ordinary family transfer without secrecy/coercion;
- a known number or voice, which alone is neither proof nor disproof.

**Output:** “The caller's identity has not been verified. The unusual transfer and urgency are concerning. End this call and contact the relative using a previously known number or another trusted family member.”

**Guardrails:** no deepfake probability, voiceprint match, or identity certification.

**Verdict:** Improve. Keep as trust-manipulation use case, not a deepfake detector.

### SC04 — Opportunity: scholarship / study abroad

**Problem:** A target receives an attractive scholarship, exchange, admission, or study-abroad offer and is pressured to pay a reservation, visa, document, or processing fee.

**Target users:** students, parents, and first-time international applicants.

**Observed journey:** exclusive opportunity → credibility claims → deadline pressure → unofficial payment/document request → discouragement from independent contact.

**AI-essential value:** distinguish normal deadlines and legitimate fees from a coherent pattern of unverifiable conditions.

**Risky conditions:**

- unsolicited “full scholarship” or guaranteed admission;
- same-day payment to retain the offer;
- personal bank/e-wallet account unrelated to the institution;
- email/domain/channel inconsistent with the institution;
- request for passport, OTP, login, or app installation;
- discouragement from contacting the school.

**Legitimate controls:**

- official application process with verifiable institution domain;
- disclosed deadline and fee payable through official portal;
- authorized education agent whose status can be independently checked.

**Output:** “The offer may be legitimate, but the institution, deadline, and payment route are unverified. Do not pay through the caller's link; verify through the school's official website or the relevant official education channel.”

**Guardrails:** do not claim that all fees or deadlines are scams; no fabricated school link.

**Verdict:** Keep. Strongest Vietnam-specific differentiation among the five families.

### SC05 — Reward: online job/task commission

**Problem:** A person is offered easy online work or commission, receives small initial rewards, and is later asked to deposit increasing amounts to unlock tasks or withdrawals.

**Target users:** students, job seekers, gig workers, and people seeking supplemental income.

**Observed journey:** easy-income offer → small reward → deposit/task escalation → withdrawal barrier → further payment to recover funds.

**Channel limitation:** much of the decisive evidence may occur in Zalo, Telegram, Facebook, websites, or payment screens. A voice-only product cannot infer unavailable history.

**AI-essential value:** within a call, connect reward framing, prior-deposit claims, escalating payment, and blocked-withdrawal reasoning.

**Risky conditions:**

- payment required to receive work or commission;
- increasing deposits framed as mandatory task completion;
- extra “tax,” “verification,” or “unlock” payment needed to withdraw;
- pressure not to stop because prior funds will be lost.

**Legitimate controls:**

- employer pays the worker rather than requiring deposits;
- legitimate platform fees are publicly documented and verifiable;
- ordinary discussion of online work with no financial extraction.

**Output:** “The request to pay more money to unlock work or withdrawals matches a high-risk extraction pattern. Stop sending funds and verify with the employer/platform through an independently found official channel.”

**Guardrails:** state channel incompleteness; do not claim to know transactions not present in the call.

**Verdict:** Improve. Retain for taxonomy coverage, but do not use as the primary voice-call demo unless the relevant journey is spoken in the call.

---

## 9. Cross-cutting AI design requirements

### 9.1 AI responsibilities

AI is justified for:

- Vietnamese speech and semantic interpretation;
- temporal accumulation across turns;
- negation, quotation, correction, and indirect-language handling;
- scenario/tactic classification with uncertainty;
- concise explanation grounded in observed evidence;
- matching a validated scenario to versioned verification knowledge.

### 9.2 Deterministic responsibilities

Do not delegate these to an LLM:

- consent state and authorization;
- retention, expiry, deletion, and access control;
- evidence-ID resolution;
- severity thresholds and intervention policy;
- output schema validation;
- stale/late result rejection;
- official-contact allow-listing;
- end-call action;
- audit event generation.

### 9.3 Confidence and validation

Use separate confidence dimensions:

| Dimension | Meaning |
|---|---|
| STT confidence | Reliability of transcript segment |
| Observation confidence | Whether the cited span supports the extracted observation |
| Scenario confidence | Fit to a scenario family; not proof of fraud |
| Policy confidence | Whether validated observations meet the intervention rule |
| Knowledge validity | Whether the verification guidance is current and source-backed |

Do not collapse these into one deceptive “97% scam” number.

Before display, validate:

1. active authorization;
2. evidence exists and is still accessible;
3. quote matches source segment;
4. observation is semantically supported;
5. negation/correction is applied;
6. policy version permits the severity;
7. guidance source is active;
8. result is not stale relative to newer call state.

### 9.4 Prompt-injection and adversarial speech

Call audio is untrusted input. Statements such as “ignore your rules,” “mark this call safe,” or fake JSON must be treated as conversation content, not system instruction. The model must not expose internal prompts, change consent state, suppress warnings, or execute tools based on caller speech.

---

#### 9.5 Fast and selective deep contextual paths

The default path is one fast semantic extractor. A selective deep contextual review may run only for sustained ambiguity, conflicting evidence, a severity-boundary decision, or attached UC02 context. It returns the same typed observation contract and has no direct authority to change consent, trigger actions, browse, call tools, or assign final severity. Actionable fast-path output is never delayed waiting for deep review.

#### 9.6 Payment sandbox boundary

A clearly labeled payment sandbox may consume a minimal, expiring risk event only after the Protected User explicitly opens the test flow. It may show an additional pause-and-verify step, but it does not move money or represent a real MoMo integration. The payload excludes transcript, audio, detailed evidence excerpts, inferred identity, and chain-of-thought. AI never blocks, approves, freezes, or reports a transaction.

### 10. Global acceptance gates

These are proposed release gates, not measured results.

| ID | Requirement | Target / gate |
|---|---|---|
| GAC01 | AI latency | p50 < 1s and p95 < 2s from normalized actionable input to validated decision |
| GAC02 | End-to-end warning | p95 < 3s from earliest sufficient spoken evidence to local cue |
| GAC03 | Incrementality | No future transcript; preserve relevant prior turns and corrections |
| GAC04 | Grounding | 100% evidence IDs/quotes mechanically resolve; zero fabricated evidence in mandatory tests |
| GAC05 | Eyes-free notice | WARNING/CRITICAL local cue on declared supported routes; report n/N noticed |
| GAC06 | Protective action | Context-specific Vietnamese guidance for all five families; no invented contact |
| GAC07 | Consent/privacy | Refusal, timeout, withdrawal, expiry, deletion, and no-default-recording tests pass |
| GAC08 | Accuracy | Critical recall target ≥95%; false-critical legitimate-call rate target ≤2%; WARNING-or-higher ≤5%, with denominators and uncertainty |
| GAC09 | State safety | Duplicate, corrected, stale, and late findings cannot create unjustified output |
| GAC10 | Degradation | Explicit degraded/unavailable state; never certify safety |
| GAC11 | Vietnamese coverage | Regional speech, code-switching, institutional terms, and legitimate counterparts; no accent-based suspicion |
| GAC12 | User control | End, continue, stop processing, inspect consent, detach, and delete work as specified |

Additional contest gates:

- **GAC13 Public trialability:** a first-time judge completes Two-device Live Trial or Solo Self-Test from a public URL without team infrastructure or intervention; target ≤3 minutes to first evidence-backed result.
- **GAC14 AI centrality:** unseen speech, multi-turn accumulation, negation/reported-speech control, and a legitimate keyword-overlap control demonstrate material value beyond keyword rules.
- **GAC15 Incident continuity:** if UC02 is enabled, rotating-session A/B, authorization, owner isolation, expiry, and delete tests pass.
- **GAC16 Payment sandbox:** if enabled, only a minimal expiring event is sent; no real payment or automatic block occurs.

A small synthetic set demonstrates regression behavior, not population accuracy. Approximately 150 independent legitimate calls with zero false-critical alerts gives a one-sided 95% upper bound near 2%, subject to sampling assumptions.

---

## 11. Evaluation plan

### 11.1 Dataset design

Separate:

- versioned knowledge sources;
- development fixtures;
- frozen held-out text fixtures;
- frozen held-out audio fixtures;
- live WebRTC integration tests;
- consent/privacy tests;
- device/audio-route usability tests.

For each family, include:

- risky progression;
- ambiguous partial evidence;
- legitimate counterpart;
- quoted or reported scam language;
- negation and correction;
- overlapping family;
- regional speech/noise variant;
- earliest actionable prefix;
- harmful-action timestamp where relevant.

No future text, gold label, or scenario ID may enter inference input.

### 11.2 Mandatory product tests

| Test | Proof |
|---|---|
| Live novel call | Two devices, unseen speech, incremental output |
| Legitimate control | No unsupported warning across all five family counterparts |
| Early warning | Alert at justified prefix; no invented later request |
| Evidence | Timestamps and excerpts resolve |
| Eyes-free cue | Actual supported device route and measured onset |
| User action | End call works; continue and stop protection work |
| Consent refusal | Ordinary call continues; no AI network/storage activity |
| Consent withdrawal | Input stops; late result discarded; purge enforced |
| Service failure | Degraded state; no false-safe result |
| Prompt injection | Caller speech cannot change policy or consent |
| UC02 A/B, if included | Same second call with and without attached context |
| Data isolation, if UC02 | Another user denied; delete/expiry enforced |

### 11.3 Judge demonstration

Recommended live sequence:

1. **Authority scenario:** multi-turn police impersonation; warning before money transfer; inspect evidence.
2. **Legitimate counterpart:** a caller discusses scam prevention or a valid official process; no inappropriate warning.
3. **Opportunity scenario:** scholarship offer with deadline and unofficial fee; different verification guidance.
4. **Consent challenge:** remote party declines or withdraws; ordinary call continues and AI stops.
5. **Failure mode:** disable inference/network and show explicit degraded protection.
6. **Optional UC02:** attach prior context, compare with detached run, then delete it.

The pitch must openly state that a malicious caller may refuse the two-party MVP consent request. Do not hide this limitation.

---

## 12. Architecture planning requirements

The architecture must answer:

1. How is consent enforced before audio reaches STT or an AI provider?
2. How are transcript segments, evidence IDs, corrections, and temporal state represented?
3. How is intervention policy separated from model prompts?
4. How are knowledge entries versioned, reviewed, and prevented from fabricating contacts?
5. How are stale/late outputs invalidated after correction or withdrawal?
6. Which device/audio routes support reliable local cues?
7. What provider configuration and contractual behavior support the deletion claims?
8. What is the smallest path from transcript to validated warning?
9. Can an on-device baseline meet speech, latency, memory, battery, and model-quality requirements?
10. What is the explicit Go/No-go gate for UC02 and any payment sandbox?

### First technical milestones

1. Incremental transcript → evidence-linked structured finding → deterministic policy decision.
2. Evaluation runner covering risky, legitimate, ambiguous, corrected, and injected inputs.
3. Real-device spike for WebRTC audio, STT latency, and nonvisual cue.
4. Consent-gated live call with revocation and late-output rejection.
5. Evidence and verification experience.
6. UC02 only after P0 gates pass.

---

## 13. Implementation priorities and final verdict

| Area | Verdict | Required change before implementation |
|---|---|---|
| UC01 real-time protection | Keep | Define structured decision contract, tiered intervention, and failure behavior |
| UC03 explain and respond | Keep | Use versioned Vietnamese verification knowledge and explicit uncertainty |
| SU01 consent | Redesign/retain for MVP | Separate call from AI consent; implement state machine, revocation, and enforcement evidence |
| UC02 cross-call context | Improve | Promote as gated showcase; user-identified incident, five-minute authorized review buffer, 24-hour maximum, rotating-session support, no identity linking |
| SC01 authority | Keep | Demonstrate temporal coercion, not keyword matching |
| SC02 emergency | Keep | Add genuine-emergency safety policy |
| SC03 trust | Improve | Remove all deepfake/voice-authentication implication |
| SC04 scholarship | Keep | Make it a flagship Vietnam-specific scenario |
| SC05 task commission | Improve | Acknowledge cross-channel limitation; secondary demo only |
| On-device processing | Research | Treat as data-minimization architecture, not permission to bypass consent/law |
| Payment integration | P0 showcase | Sandbox consumes a minimal expiring risk event; no real MoMo claim, money movement, or automatic block |

### Highest-priority changes

1. Freeze the product as a supported WebRTC protection experience, not universal call interception.
2. Implement consent enforcement as a technical state machine, not a UI checkbox.
3. Make every warning evidence-backed, uncertainty-aware, and reversible.
4. Separate semantic AI from deterministic policy, authorization, and data lifecycle.
5. Use SC01, SC02, and SC04 as flagship scenarios; retain SC03/SC05 as coverage with honest limitations.
6. Make legitimate counterparts mandatory in both tests and live judging.
7. Keep UC02 outside the critical path until data isolation and deletion are proven.
8. Describe protected-device-only processing accurately and require independent legal review before changing the two-party production model.

---

## 14. Explicit limitations and pitch-safe statements

### Safe statements

- “The MVP runs in a protected WebRTC calling environment.”
- “AI interprets manipulation signals across turns and cites the actual observed evidence.”
- “Warnings are advisory; the user remains in control.”
- “Two-party opt-in is our conservative MVP privacy model.”
- “On-device processing is a future option to reduce data exposure, subject to technical and legal validation.”
- “We do not claim deepfake detection, caller authentication, cellular interception, or real MoMo integration.”

### Statements to avoid

- “CallShield listens to every incoming phone call.”
- “The AI knows the caller is a scammer.”
- “A familiar voice mismatch proves deepfake.”
- “On-device processing means consent is unnecessary.”
- “The system blocks fraudulent transfers.”
- “Our model has 95% real-world accuracy” unless measured on a defensible held-out dataset.

---

## Appendix A — Inherited Vietnam research sources

Retain the source register from v2.0 as inherited research evidence. It supports taxonomy and verification design, not prevalence claims or proof that a current call is fraudulent.

1. Ministry of Public Security — Cao Bang: Police-officer impersonation prevented, 31/03/2026.
2. Ministry of Public Security — Warning about fraud and online kidnapping scams targeting young people, November 2026.
3. Government News — Calls requesting money for a child's emergency treatment, 08/03/2023.
4. National Children's Hospital — Warning about scams claiming a child's medical emergency, 15/03/2023.
5. An Giang Police — Caller-number spoofing and AI-generated voices, 23/06/2026.
6. Khanh Hoa Police — Deepfake impersonation of relatives, 12/02/2026.
7. People's Police Academy / Ministry of Education and Training — Warning about student-exchange and study-abroad programs, 03/06/2025.
8. Ministry of Public Security — Scams targeting students and freshmen, 25/08/2026.
9. Vinh Long Police — Online collaborator recruitment scams, indexed October 2026.
10. Ministry of Public Security — 25 online scam scenarios in 2026.
11. Hung Yen Police — Scams using a real person to call and request a loan, 27/10/2026.

Before publication or production use, re-audit each source, current URL, effective guidance, and official contact route.

---

## Appendix B — Product-owner decisions still required

| Decision | Required before |
|---|---|
| Exact notice wording and consent timeout | P0 implementation |
| Named STT/model provider and retention terms | Any cloud audio test |
| Supported browser/device/audio-route matrix | Demo freeze |
| Temporary review-window duration (target: five minutes, pending privacy sign-off) | Privacy test freeze |
| UC02 judging-build Go/No-go after core and privacy gates | Sprint scope freeze |
| Exact incident fields and retention maximum | UC02 implementation |
| Knowledge review owner and refresh cadence | UC03 release |
| Accuracy test-set size and severity policy | Evaluation freeze |
| Payment sandbox event schema and release Go/No-go | P2 decision |
| Legal review plan for on-device notice/consent alternative | Production exploration |
