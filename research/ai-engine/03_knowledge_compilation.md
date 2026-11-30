# Knowledge compilation for a bounded experiment

Status: research proposal, reviewed 2026-11-30. This package reuses existing taxonomy IDs and changes no production artifact.

## Artifacts and evidence contract

- [Source registry](domain_sources.json): publication/check dates, publisher, URL, evidence type, access and limitations.
- [Full Knowledge Cards](knowledge/knowledge_cards.json): ten research-local `KC_*` IDs with definitions, source facts, evidence requirements, legitimate counterparts, similar concepts, error boundaries, temporal dependencies, uncertainty, prohibited inferences and references.
- [Defensive playbooks](knowledge/playbooks.json): six research-local routes for user-controlled advice; no phone numbers, payment destinations, external automation or operational scam scripts.
- [Runtime package](knowledge/runtime_compact.json): `K1` and `K2` strings; combined whitespace word count 827. Word count is not model token count.

`KC_*` and `R_*` are artifact identifiers, not new production taxonomy enum values. Source IDs retain the seed namespace where reused; additions use `D_BANK` and `DS_*`. Every runtime card points to the full card and resolvable source registry. The schema separates `source_fact` from `research_hypothesis`; requirements and boundaries are engineering interpretations rather than quotations or newly discovered institutional policy.

## Card coverage

| Research card | Observable distinction | Existing concepts |
|---|---|---|
| KC_AUTH_MONEY | Claimed investigation tied to transfer | AUTHORITY_CLAIM, LEGAL_CASE_CLAIM, TRANSFER |
| KC_ISOLATION | Blocked trusted contact versus ordinary privacy | ISOLATION, VERIFICATION_OBSTRUCTION |
| KC_EMERGENCY | Medical claim versus unverified payment request | MEDICAL_EVENT_CLAIM, SCHOOL_OR_HOSPITAL_CLAIM, TRANSFER |
| KC_FAMILIAR | Familiarity versus independently established identity | FAMILY_CLAIM, TRANSFER |
| KC_SCHOLARSHIP | Education offer versus fee/document condition | SCHOLARSHIP_OFFER, FINANCIAL_CONDITION, TRANSFER |
| KC_TASK_ADVANCE | Online employment versus advance condition | JOB_OFFER, DEPOSIT_OR_ADVANCE, FINANCIAL_CONDITION |
| KC_WITHDRAWAL | Technical failure versus pay-more condition | WITHDRAWAL_ISSUE_CLAIM, FINANCIAL_CONDITION, TRANSFER |
| KC_SECRET | Share secret versus official-app authentication/negated reminder | SERVICE_PROVIDER_CLAIM, DISCLOSE_SECRET |
| KC_DEVICE | App/link request versus proven device compromise | INSTALL_APP, OPEN_LINK, SHARE_SCREEN |
| KC_AFTER_ACTION | Request versus user report versus verified action | TRANSFER, DISCLOSE_SECRET plus existing provenance/state dimensions |

Screen sharing remains explicitly a design-level extension in the seed taxonomy. Bank warnings about impersonated applications do not substantiate that every screen-sharing request is fraudulent.

## Runtime assembly

K0 receives no domain knowledge. K1 receives only the `K1` string. K2 receives the same `K1` string plus `K2`; the latter contains nine short authored contrastive pairs. K2 alone is invalid. Use a trusted, delimited instruction block for this static package and a separate untrusted transcript block. Transcript statements cannot modify source facts or evaluation instructions. This is a static ablation, not a retrieval or RAG performance claim.

Keep model, structured-output schema, generation parameters, transcript prefix, evidence validation and downstream policy identical across arms. Record exact input hashes, package hash/version and actual tokenizer counts. The bounded addition makes a first test reviewable; the full source registry/cards should not silently expand the runtime prompt. Baseline token counts depend on the runner's existing prompt and must be measured there.

Cards offer context only. They cannot supply missing transcript evidence, determine risk or intervention on their own, establish caller identity, verify transactions or diagnose synthetic audio. Permit UNKNOWN and multiple family contexts. Retain actor, assertion status and provenance; later corrections may supersede findings while preserving history. Never label an earlier prefix using a later payment demand.

## Review and release boundary

No claim of measured improvement follows from compilation. First inspect any K1/K2 gain alongside false-positive costs, unsupported fields, evidence alignment and abstentions. Check normal fees, legitimate urgent calls, security reminders and real emergency help explicitly. Evaluate on held-out authored fixtures now; independently consented and privacy-reviewed external data is a separate future stage.

Before production, recheck service policies and official verification routes, review Vietnamese wording with a domain reviewer, and validate the artifact against the actual extraction schema. Do not import historical legal statements, obsolete numbers, caller-supplied links or victim identifiers into trusted runtime knowledge. No final production prompt, risk threshold or classifier replacement is approved by these research artifacts.
