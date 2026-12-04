# Feasibility decision and acceptance ? resumed review

Architecture C remains the provisional MVP path for simplicity. No evidence establishes dual-path semantic superiority or inferiority. Next.js/TypeScript/Node, LiveKit, per-participant PCM16 16kHz streams, Google STT v2 global/long, Gemini Flash-Lite, server-side validated state and deterministic policy remain recommended. No Redis, vectors, mandatory second model call or cross-call storage is justified.

The coordinator now starts inactive and requires explicit consent for each participant. It aborts requests and rejects active/pending callers on revocation. A production adapter must establish both consents before constructing/feeding it and enforce authorization at capture, buffering, transmission, commit and delivery. Current revocation blocks subsequent ingestion and commits, purges local spans/findings and settles queued promises. Cancellation is propagated through AbortSignal; no provider-side deletion or remote cessation guarantee is made.

| Product gate | Status | Evidence |
|---|---|---|
| AI p50 <1s, p95 <2s | FAIL | Historical six-case AI p95 4.663s; new development comparison cannot establish final gate |
| Critical E2E p95 <3s | FAIL | Historical client-event p95 4.747s; physical route unmeasured |
| Critical recall >=95% | INCONCLUSIVE | Six-case spike and synthetic fixtures insufficient; timely critical 3/4 |
| False critical <=2% | INCONCLUSIVE | No representative independent legitimate-call sample |
| False WARNING+ <=5% | INCONCLUSIVE | Synthetic outage fallback has 1/9 temporal benign warning; separate from AI success |
| Mechanical validity 100%, fabricated evidence zero | INCONCLUSIVE | Mandatory local fabricated-quote checks pass; revised full live gate pending |
| Unauthorized processing zero | INCONCLUSIVE | Initial consent, cancellation and stale-result regression tests pass; production capture/transport path not exercised |
| Unsupported identity/fraud certification zero | INCONCLUSIVE | Policy constraint retained; full integration and adversarial evaluation pending |
| Mandatory consent/robustness suite | INCONCLUSIVE | Local regressions pass; no complete revised integration run |
| Physical audio/haptic onset | BLOCKED | LiveKit credentials and human device test required |

Historical source reports remain measurements of their original code. This review supersedes optimistic readiness conclusions in TEST_SUMMARY.md and the earlier final architecture decision. Paid access is not a tail-latency guarantee or zero retention. Development results cannot certify final held-out accuracy.

```mermaid
flowchart LR
  A[LiveKit participant audio] --> B[Two-party authorization gate]
  B --> C[Separate STT v2 global long streams]
  C --> D[Normalize and version spans]
  D --> E[Per-session deadline coordinator]
  E --> F[Compact Gemini extraction with bounded relevant state]
  F --> G[Strict schema and mechanical evidence validation]
  G --> H[Single-writer validated state]
  H --> I[Deterministic policy and versioned JSON knowledge]
  I --> J[Private client warning event]
  J --> K[Local audio or haptic cue]
  L[Revocation increments epoch] --> B
  L --> H
  L --> J
  F --> M[Timeout or invalid result: degraded analysis]
  M --> H
```

This is the recommended integration flow. The revised coordinator has not yet replaced the old E2E spike; cancellation and all boundary gates must be wired before treating the diagram as deployed behavior.

```mermaid
sequenceDiagram
  participant Speech
  participant STT
  participant Scheduler
  participant Model
  participant Policy
  participant Client
  Speech->>STT: T0 sufficient actionable speech ends
  STT->>Scheduler: T1 usable normalized evidence
  Scheduler->>Model: Remaining budget minus queue and postprocess reserve
  Model->>Policy: Schema/evidence validated findings
  Policy->>Client: T2 decision then T3a event receipt
  Client->>Client: T3b actual cue onset (human/device test)
  Note over Scheduler,Policy: Deadline expiry rejects late result; retain validated warning and mark degraded
  Note over Speech,Client: Measure T3b minus T0 directly; never add component p95 values
```

Backlog in priority order: enforce integrate the coordinator with the production capture/transport consent boundary; remove broad lexical polarity suppression after mixed-clause adversarial tests; cap and prioritize LLM state; review 12 dev/20 eval annotations and create independently authored final partition; freeze source/policy hashes; run bounded live evaluation; wire coordinator into E2E; test physical routes.

Physical procedure: from feasibility-tests run npm run bench:webrtc after configuring LiveKit using the existing .env template and docs/feasibility/08_webrtc_feasibility.md. Use two consenting test participants with fictional speech, separate phone and laptop. Record T0/T1/T2/T3a monotonic timestamps; measure T3b externally on earpiece, speaker and headphones. Record clock synchronization error. Revoke during pending inference and verify no later warning. Do not mark route PASS without observing cue onset.


Continuation evidence (2026-11-29): 28/28 local tests and strict TypeScript pass. Queue caps are 32 pending unique spans and 128 pending waiters; transcript window 256 spans, retired ID cap 8192, metrics cap 256, findings cap 2048, LLM prior state cap 64 with explicit omitted flag. Session-capacity exhaustion rejects new work rather than forgetting active warnings. Prompt output allowance 1536 tokens; provider MAX_TOKENS is rejected. Independent review bugs corrected: stale revision resurrection, evidence subset dedup, support/source dedup, cumulative superseded revisions and sentence-scoped polarity including normalized punctuation. Lexical guards remain heuristic.

Revised six-case live E2E: 0/4 CRITICAL decisions, so critical recall is FAIL on this regression sample; do not interpret bounded timing or 11/11 harness checks as product readiness. Physical latency gate BLOCKED; real-world accuracy INCONCLUSIVE. The latest small live source check aborted on five consecutive HTTP 429 responses, preserving 12/15 attempted requests and planned critical checkpoint denominator. Full live work is quota constrained. No account rotation or billing activation performed.
