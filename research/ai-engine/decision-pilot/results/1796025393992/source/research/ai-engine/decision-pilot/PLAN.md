# Decision 1 versus Flash-Lite: bounded classification pilot

User approved a small isolated paired comparison. No application changes, risk-threshold changes, or held-out data consumption.

## Frozen design

- At most 40 provider attempts, no retries; stop on 400/401/402/403/429. Synthetic development inputs only.
- Models: gemini-decision-1 via v1beta/decisions; gemini-3.5-flash-lite via generateContent, minimal thinking if supported, 1536 output tokens.
- Same bounded question map and transcript input for both. Four concepts: DISCLOSE_SECRET, TRANSFER, VERIFICATION_OBSTRUCTION, INSTALL_APP. Per concept: assertion, requester/originating speaker, representative evidence ID. No model severity or criminal-identity classification.
- Options include ABSENT/UNCERTAIN and NONE/UNKNOWN. A selected span is mechanically resolvable, not automatically semantically entailed. Questions run independently and cannot refer to another answer.
- Full authorized fictional prefixes, latest source revisions only. Memory ablation uses recent two spans versus full history at two legacy long-context finals. This is input context availability, not a persistent-session benchmark.
- Development: all 16 short-fixture checkpoints except RDEV_08 initial replaced by a derived explicit quotation control; plus two full-history and two recent-two long finals = 20 paired inputs, 40 calls.
- Order alternates by pair; one request at a time; 5 s between starts. Semantic diagnostic timeout 12 s. Count successful full response paths <2 s separately; not a production deadline or loaded scheduler test.
- Independent agent reviews labels before outcomes. Gold and fixture metadata never enter requests. No further prompt tuning after first request. Store exact bodies, responses, source snapshot and hashes pre/post.
- Metrics: assertion/actor/evidence exact correctness over exhaustive 4-concept labels, current DIRECT extraction precision/recall, positive false flags on controls, joint finding+actor+evidence, availability, timely delivery, p50/p95/max, tokens and paid-list estimate. Missing decisions remain misses. Confidence not interpreted as population-calibrated.
- Cost estimate below $0.25 for this bounded text pilot; actual billing status unknown. Failed request usage may be unreported. No billing changes.
- Independent preflight review passed. Measured path is question construction, request construction, API/body reception and parsing; transcript input assembly is precomputed. No state reduction, production validation/policy, queue or physical warning is measured. Thus it is classification response latency, not complete AI Core latency. Report cross-field consistency and joint accuracy because questions are scored independently. Flash requires an extra JSON-output wrapper: compare adapted interfaces, not a controlled same-architecture model swap.

## Execution checklist

- [ ] Write failing tests for revision selection, metadata leakage, malformed answers, and missing-decision denominators.
- [ ] Implement typed research-only question builder, strict answer parser, source archive and raw runner.
- [ ] Review annotations and freeze source/input manifest before provider calls.
- [ ] Run bounded paired experiment and independently inspect failures.
- [ ] Run typechecks/regressions, report measured tradeoffs and update progress.

Primary API reference: https://aistudio.google.com/docs/decisions-api
Pricing: https://aistudio.google.com/docs/pricing
