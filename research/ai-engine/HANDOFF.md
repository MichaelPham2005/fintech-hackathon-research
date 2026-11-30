# CallShield VN — AI engine continuation handoff

This commit preserves the current research, prompts, architecture recommendations, synthetic fixtures, executable experiments and original raw results. **The engine runs, but product accuracy and latency acceptance have not passed.** No experimental change has been promoted to the application.

## Start here

- Branch: `research/ai-engine`, based on `f6a86d1`.
- Existing research worktree: `C:/Users/LENOVO/.codex/worktrees/530a/fintech-hackathon-research`.
- Application checkout: `C:/LEARNING/fintech-hackathon-research`, branch `feat/feasibility-benchmarks`. Another developer owns application implementation. Do not reset, switch or modify that checkout for this research task.
- Run `git log -1 --oneline` to identify the commit containing this handoff. A local commit does not imply the branch has been pushed.
- Read this file, [latest results](10_generation_verification.md), [recommendation and diagrams](09_recommended_ai_engine.md), then [PROGRESS](PROGRESS.md). Older results remain valid historical evidence with their documented limitations.

## Which prompt do we have?

**Control: K0 / Compact Prompt v2.1.** Its authoritative implementation and strict wire schema are already versioned at [extractor_v2_1_compact.ts](../../feasibility-tests/src/ai-core/extractor_v2_1_compact.ts). Research imports that implementation directly; do not create a second production contract.

Current prompt-module SHA256: `f418d0a1cd30dd0c6a5584a5f1c2e269cdab97a0337f2d4ebcbd2eecdadd29e9`.

It extracts claims, tactics and actions with actor/requester, assertion status, support, source quotation, explicit retraction targets and truncation status. The backend validates and reduces observations before deterministic policy assigns warning severity. The model must not certify fraud, identity or safety.

**Candidate: K3.** [K3_development_playbook.txt](prompts/K3_development_playbook.txt) is appended to K0. It contains reviewed Knowledge Cards and development interpretation guidance. This is manually curated offline context, not a reproduced ACE/GEPA optimization algorithm. It has not established an overall advantage. Other representations and provenance are in [prompt design](04_prompt_design.md), `knowledge/` and `prompts/`.

The latest generation research used **gemini-3.5-flash-lite**, minimal thinking, temperature 0 and 1536 output tokens. The inherited application adapter remains configured around the provisional 3.1 candidate; no production model migration occurred. Do not silently mix model versions in comparisons.

## Which architecture do we use?

Keep **Architecture C — Single Stateful Hybrid**, with one semantic extraction call per scheduled analysis, validated server-side state and deterministic policy. No mandatory second agent, RAG service, vector database or cross-call persistence.

```mermaid
flowchart LR
  Consent[Consent and session epoch] --> Input[Authorized per-participant transcript]
  Input --> Context[Recent speech and bounded prior findings]
  State[Versioned evidence and corrections] --> Context
  Context --> Gemini[One compact Gemini extraction]
  Gemini --> Validate[Schema and evidence validation]
  Validate --> Reduce[Single-writer state reducer]
  Reduce --> State
  Reduce --> Policy[Deterministic risk policy and versioned KB]
  Policy --> Warning[Private evidence-backed warning]
  Revoke[Revocation] --> Invalidate[Invalidate session and reject late work]
```

Existing modules: `feasibility-tests/src/ai-core/` contains contracts, extractor, provider adapter, validator, reducer, policy, KB compiler, consent/scheduling and integration boundaries. The surrounding application uses LiveKit and provisional Google STT v2 global/long, vi-VN, separate participant tracks, PCM16/16kHz/40ms frames. Research did not retest physical warning routes or adopt a new transport architecture.

Compact prior state and evidence-rich M5 are different experimental representations. Neither optimal window length nor memory superiority has been established. Prior model observations are not verified facts. Preserve source revisions, uncertainty, corrections, retractions and authorization.

## What the latest evidence says

Latest main tranche: 32 K0/K3 requests plus eight adaptive memory requests. **40 attempts, 39 HTTP 200 responses, 37 pipeline-valid decisions**, one 503 and two correctly rejected fabricated historical quotations. Estimated standard-list usage cost $0.0268799; actual billing/free-tier status is unknown.

| Initial comparison | K0 | K3 |
|---|---:|---:|
| Valid decisions |16/16|13/16|
| Required findings delivered |14/26|13/26|
| Valid-decision median |877.28ms|1115.84ms|
| Valid-decision p95 |2273.60ms|1837.81ms|
| Timely required critical |1/2|1/2|

The finding denominator is 13 reviewed requirements repeated twice, not independent conversations. K3's successful outputs had higher supported-finding precision, but missing decisions prevent an overall reliability claim. Empty positive outputs are misses, even if INFO is an allowable severity.

Confirmed issues: omitted simultaneous actions; negative wording interpreted with the wrong tactic polarity; invented quotations reconstructed from label-only history; semantically insufficient evidence that passes substring checks; unsupported scenario/stage conclusions. Correct final severity can conceal extraction failures.

The narrow research adapter in `generation-verification/clause_candidate.ts` corrects one historical callback quote spanning a semicolon. It changed **zero** new live responses and is not a general semantic validator. Keep it isolated. The reducer correctly rejected a proposed unrelated retraction; do not weaken that protection.

Decision 1 was separately tested: lower median latency/cost, but more joint classification/actor/evidence errors and contradictions. It remains experimental; see [Decision pilot report](decision-pilot/REPORT.md). Earlier 80-request knowledge/memory research is in [08_experimental_results.md](08_experimental_results.md). Do not pool these different protocols as one accuracy estimate.

## How to verify without spending quota

Use dependencies in the isolated `feasibility-tests` package. From the research worktree:

```powershell
$env:CALLSHIELD_ENV_FILE='C:/LEARNING/fintech-hackathon-research/feasibility-tests/.env'
node research/ai-engine/scripts/verify_local.mjs
Push-Location feasibility-tests
node --import tsx --test ../research/ai-engine/decision-pilot/pilot.test.ts ../research/ai-engine/generation-verification/*.test.ts
node node_modules/typescript/bin/tsc -p ../research/ai-engine/decision-pilot/tsconfig.json --noEmit
node node_modules/typescript/bin/tsc -p ../research/ai-engine/generation-verification/tsconfig.json --noEmit
Pop-Location
```

The external ignored configuration contains credentials and local test configuration. Do not commit it, print it or ask the user to paste keys into chat. Configure an equivalent ignored file on another machine. These verification commands do not make Gemini generation requests; base tests can emit local diagnostic JSON, which should be preserved as test artifacts.

Last verified: 47 existing tests plus 15 research tests passed; base, research, Decision and generation TypeScript checks passed. Historical evidence and final archive checks are recorded under the relevant result directories.

## Exact next research task

1. Get human review of annotation scope, especially whether ordinary service claims must always be retained. Existing independent annotation is by agents, not humans. Do not silently adjust gold to improve scores.
2. Freeze a compact targeted candidate addressing simultaneous policy-relevant actions, negative-worded tactics, source provenance and requests versus completed actions. Keep K0 as control and policy thresholds unchanged.
3. Reuse known failures as development regressions with legitimate, reported, quoted, negated and corrected counterparts. Include missing historical evidence and invalid correction targets.
4. Run a newly bounded paired experiment only with a declared request/cost cap. Preserve all attempts, failures, raw bodies and exact source snapshots; do not edit source mid-run. Stop on quota/billing/auth errors, never rotate accounts/IPs to bypass limits.
5. Freeze before independent evaluation. Nine unused synthetic evaluation cases remain a reserve; do not inspect or tune on them casually. Three previously tested evaluation cases are consumed assets. No dataset establishes real-world population accuracy.

Keep these gates unchanged: AI p50 <1s, p95 <2s; physical critical-warning p95 <3s; critical recall >=95%; false-critical <=2%; false WARNING+ <=5%; evidence validity 100%; zero fabricated evidence in mandatory tests; consent and robustness pass. **Overall acceptance is not passed.** Physical delivery remains the application developer's workstream. Do not resume full application development or introduce infrastructure to avoid the measured semantic problems.

For live reproduction and complete raw traces, use [generation README](generation-verification/README.md), [research overview](README.md), and the timestamped `results/` directories. Treat historical manifests as snapshots of their run, not hashes of today's evolving documentation.

The research directory's `.gitattributes` disables line-ending conversion to preserve exact recorded artifact/source-snapshot bytes and their hashes across checkouts.
