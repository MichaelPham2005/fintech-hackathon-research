# CallShield VN AI Core integration

Implementation entry point: `feasibility-tests/src/ai-core/index.ts`. Existing feasibility package owns dependencies and TypeScript tooling; no new package/service was introduced. The core is Node TypeScript, independent of Next.js, LiveKit and UI code. Benchmark compatibility modules re-export this same implementation. Gold fixtures and runners are not application inputs.

## Lifecycle and ownership

`createAiSession({callId, knowledge, extractor, scheduling})` allocates one temporary session and returns two **server-side capabilities**:

| Capability | Owner | Operations |
|---|---|---|
| `control` | Trusted application session manager | grant each participant's consent, withdraw consent, mark unavailable, ingest transcript/revision, terminate, delete temporary state |
| `protectedUser` | Protected user's authenticated private delivery handler | subscribe to risk/status, read current evidence, unsubscribe |

These are function-bearing server objects, not browser authentication tokens. Never serialize or expose them as generic remote APIs. The application must authenticate participant/track ownership, map roles, audit consent and enforce owner authorization before invoking methods. Do not hand the protected-user capability or its messages to the remote participant. Remote notice/consent should use a separate content-free app channel.

Initialize once per call. No buffering/inference before both grants. Decline or service failure must leave ordinary call transport running. The core does not own microphones, media tracks or call teardown. Enforce the same consent gate before opening STT streams or forwarding audio; transcript gating alone cannot retroactively authorize transcription.

Ingest `InferenceSpanInput` with a stable span ID, authenticated participant role, ordered timestamps, increasing revision and normalized text. Ingestion normalizes/redacts again. Stale/duplicate revisions and capacity exhaustion reject the promise. Catch these errors in the app; do not terminate the call or label it fraudulent. LIMITED/failed analysis is never safe certification.

Risk events contain stage and a policy decision with evidence, uncertainty, knowledge guidance and policy version. Subscribers receive independent copies. Coalesce UI notices using `decisionId`/reason codes; repeated validated-state assessments are not new semantic confirmations. Evidence retrieval returns copies only while protection is authorized.

Revocation immediately invalidates this session, aborts provider work, purges state and suppresses later private results. It is terminal: renewed consent requires a new core session. Termination/deletion clears subscriptions and evidence. The host owns session registry removal, STT cancellation, consent metadata lifecycle and remote client invalidation. Provider-side deletion is not promised.

## Progressive assessment and Limited Protection Mode

Both stages use the same deterministic policy. Immediate assessment uses **only previously validated active findings**, excluding evidence superseded by the incoming revision. No new lexical rule has been promoted to trusted immediate CRITICAL: the rules-only baseline failed accuracy targets. This conservative choice avoids granting the entire baseline trust without per-rule evidence.

The second stage extracts new semantics with Gemini and validates/reduces them. Timeout, invalid output or rate limits produce limited protection with degraded status. Conservative fallback may contribute ambiguous findings and cannot independently establish CRITICAL. Previously validated warnings can remain. A fallback event is labeled `LIMITED_PROTECTION`, never counted as Gemini success. The core reports AWAITING_CONSENT, ACTIVE, LIMITED, UNAVAILABLE, WITHDRAWN or TERMINATED; the policy decision separately reports OK/DEGRADED/UNAVAILABLE. No hidden retry queue or cross-call persistence exists.

## Wiring

See `feasibility-tests/examples/ai_core_lifecycle.ts`. It creates the server capabilities without starting a model request. Supply an authorized private websocket delivery function, grant consent separately for each authenticated participant, then call `ingestTranscript` for each consent-gated STT event. Subscribe status before activation; call `withdrawConsent` and cancel media processing on either participant's withdrawal. Dispose on call end.

Load the knowledge registry once and inject it. `loadAndCompileKnowledgeBase('feasibility_seed')` is a development loader with a working-directory convention; production should select a reviewed registry explicitly and use its release checks. The core accepts a compiled KB and replaceable semantic adapter. Do not put credentials in frontend code. Configure provider data handling before real private-call use.

```mermaid
flowchart LR
  Tracks[Separate participant tracks] --> Gate[App authenticates ownership and two grants]
  Gate --> STT[STT v2 global long vi-VN]
  STT --> Control[Session control: normalized versioned spans]
  Control --> Prior[Immediate validated-state policy]
  Control --> Scheduler[Bounded deadline coordinator]
  Scheduler --> Gemini[Gemini 3.1 Flash-Lite compact v2.1]
  Gemini --> Validate[Schema and evidence validation]
  Validate --> State[Single-writer temporary state]
  State --> Policy[Deterministic policy and versioned KB]
  Prior --> Private[Protected-user capability only]
  Policy --> Private
  Scheduler --> Limited[Timeout or failure: Limited Protection]
  Limited --> Private
  Revoke[Either participant withdraws] --> Purge[Abort and invalidate session]
  Purge --> Gate
  Purge --> State
  Purge --> Private
```

Audio adapter target remains PCM16 mono 16kHz, 40ms frames and separate streams. The AI Core deliberately owns no LiveKit SDK objects. Host code must enforce authorization before capture/buffering, STT transmission and private output delivery.

## Evidence-ID experiment

`evidence_units.experimental.ts` is not used by the default provider or exported public facade. It assigns stable content/revision/role-bound IDs to complete transcript spans and resolves selected IDs to backend-owned quotes/timestamps. No arbitrary word slicing drops governing context. Unknown/stale IDs and client-supplied evidence text are rejected. ID membership proves provenance, not entailment. Baseline Compact v2.1 and its 1536 output allowance remain unchanged. No token/latency superiority is claimed; a live A/B comparison is still required before adoption.

## Integration readiness versus acceptance

Local lifecycle/regression tests support controlled server integration. They do not establish model accuracy, full consent privacy compliance or physical cue delivery. Targets remain AI p50 <1s / p95 <2s, physical critical E2E p95 <3s, critical recall >=95%, false critical <=2% and false WARNING+ <=5%. Current live experiments still show timeout-driven misses. Physical timing and representative independent accuracy remain unvalidated.

Backlog: attach authenticated per-track STT with pre-transmission consent checks; audit grants; wire protected-user private delivery and local cue; deduplicate UI alerts; test physical routes and autoplay; configure reviewed provider/KB release policy; independently annotate evaluation cases; validate any immediate lexical rule individually before enabling it. UC02 remains deferred.
