# CallShield AI engine research plan v1

Research worktree: C:/Users/LENOVO/.codex/worktrees/530a/fintech-hackathon-research; branch research/ai-engine; base f6a86d1. Application checkout C:/LEARNING/fintech-hackathon-research remains untouched. No production source changes or integration promotion authorized by this plan.

## Questions and hypotheses

1. Do reviewed signal definitions and contrastive boundaries improve multi-label extraction without unsupported accusations? Compare K0 compactv 2.1, K1 reviewed cards, K2 cards+contrastive examples, K3 development-feedback playbook. K4 caching is eligible only when supported and naturally large enough; K5 local lookup is a baseline, not a new architecture requirement.
2. Which evidence survives 3–8 s updates? Compare M0 new chunk, M1 full prefix, M2 rolling 15/30 s, M3 structured findings with citations, M4 recursive summary, M5 recent verbatim+structured findings. M6 provider-managed history requires verified support/privacy; do not switch endpoints merely for novelty.
3. Can useful findings arrive under production constraints? Semantic mode 12 s is diagnostic only; constrained mode 1940 ms reserves 60 ms for postprocessing but actual full path is timed.

## Staged execution

A. Recover existing evidence; run 47 regressions/typecheck; audit datasets; freeze source, model, prompt, schema and request parameters. Baseline K0/M5 on new development prefixes with full raw instrumentation.
B. Paired K1/K2/K5 comparisons with the same inputs and baseline-derived bounded state. Compile K3 only from development failures, record what changed, then compare. No gold labels, scenario IDs, expected severities or future turns in runtime payload.
C. Hold selected knowledge fixed; compare memory approaches on early/final/correction prefixes. Use baseline-produced prior findings, never oracle memory, for controlled comparisons; label any oracle diagnostic separately.
D. A few combined sequential configurations where interactions matter, rather than a Cartesian product.
E. Freeze selection before opening independently authored new evaluation contents. Agent-authored synthetic evaluation is not independent human review or population accuracy.
F. Reapply deadlines and prefix schedules. Local 3/5/8 s batching simulation separates sufficient-evidence time, availability and trigger delay. No physical cue pass claimed.

## Bounds and stopping

Initial generation ceiling 80 requests total across development, targeted memory and a small held-out pilot. Begin with <=8 baseline requests. Stop on first HTTP429 or authentication error; checkpoint every attempt. No automatic retry, key/project rotation, billing activation or fine-tuning. At most 4 configurations per stage initially. Additional experiments require a justified next-stage decision and explicit recorded request budget. Estimate cost using reported provider tokens; prices are verified separately and estimates are not actual bills.

Cache tests use countTokens/usage metadata, not padded prompts. No cache creation billed without approved account conditions. No additional mandatory inference for validation or summaries. A locally maintained evidence digest is distinct from an LLM recursive summary and will be labeled accordingly; true M4 needs separately budgeted summary calls.

## Evidence and review

Read Product Use Casesv 2.1 as source of truth. Reviewer checks plan, literature/domain audit and matrix before live generation. Preserve old fixtures/results. New research_dev can be tuned; research_eval remains sealed until source/config selection freeze. Use exact and near-duplicate screens plus explicit synthetic/annotation limitations. No private victim calls.

Metrics: attempt/API/schema/mechanical/semantic success; macro-label precision/recall/F1; required-observation recall; evidence-ID compatibility; severity and timely recall; conditional false alarms with missing counts; correction/context retention; input/output/cache tokens, full decision latency and estimated cost. Prior conclusions are hypotheses where unvalidated. Missing output is never a benign success. Report micro and per-case denominators and sample limitations.

Acceptance remains AIp 50<1 s, p95<2 s; physical criticalE2 Ep 95<3 s (product team); critical recall>=95%; falsecritical<=2%; falseWARNING+<=5%; mechanically grounded evidence 100%; mandatory fabricated evidence 0. Small synthetic pilot cannot certify population gates.
