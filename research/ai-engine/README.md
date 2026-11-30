# AI engine research - start here

**New agent: start with [HANDOFF.md](HANDOFF.md)** for the current prompt, architecture, verified results and exact next task.

Latest main research: [Compact generation verification](10_generation_verification.md) ? 32 paired requests plus eight adaptive memory requests; no production promotion. Reproduce via [generation README](generation-verification/README.md).

Latest follow-up: [Decision 1 vs Flash-Lite measured pilot](decision-pilot/REPORT.md) ?40additional attempts, no production changes. Earlier80-request tranche below remains historical evidence.

Isolated worktree: C:/Users/LENOVO/.codex/worktrees/530a/fintech-hackathon-research
Branch: research/ai-engine; base f6a86d1. Application checkout and production source are unchanged. Research is uncommitted and not promoted to the app.

Read the [recommendation](09_recommended_ai_engine.md), [experimental results](08_experimental_results.md), [methodology](07_evaluation_methodology.md), [literature](01_literature_review.md), [domain research](02_domain_data_research.md), [knowledge compilation](03_knowledge_compilation.md), and [progress](PROGRESS.md). All ten numbered documents, ten Knowledge Cards, six playbooks, eight new development cases, twelve new synthetic evaluation cases, independent agent reviews, raw results and provenance are included.

## Reproduce local checks

```powershell
Set-Location C:\Users\LENOVO\.codex\worktrees\530a\fintech-hackathon-research
$env:CALLSHIELD_ENV_FILE='C:\LEARNING\fintech-hackathon-research\feasibility-tests\.env'
# Dependencies belong to the existing isolated feasibility package:
Set-Location feasibility-tests
npm ci
Set-Location ..
node research/ai-engine/scripts/verify_local.mjs
python research/ai-engine/scripts/audit_data.py
python research/ai-engine/scripts/analyze_results.py
```

The verifier loads credentials only to satisfy existing local server configuration tests; it does not initiate Gemini generation or STT. Base tests can emit timestamped offline diagnostic files under feasibility-tests/reports; preserve/move those as local artifacts rather than treat them as new live data.

## Bounded live commands (consume quota; do not repeat automatically)

```powershell
Set-Location feasibility-tests
node --import tsx ../research/ai-engine/scripts/run_experiment.ts --case-ids RDEV_01,RDEV_02,RDEV_05,RDEV_06 --configs K0:M5_BASE --request-cap 8 --label baseline --mode semantic
# Paired knowledge comparison uses the actual baseline result file as shared state:
node --import tsx ../research/ai-engine/scripts/run_experiment.ts --case-ids RDEV_01,RDEV_02,RDEV_05,RDEV_06 --configs K1:M5_BASE,K2:M5_BASE,K3:M5_BASE,K5:M5_BASE --shared-state ../research/ai-engine/results/baseline_1796017204233.json --request-cap 32 --label knowledge --mode semantic
# Memory comparison additionally requires the measured summary artifact; its preparation calls count separately:
node --import tsx ../research/ai-engine/scripts/run_experiment.ts --dataset memory_dev_v2 --case-limit 2 --configs K0:M0,K0:M1,K0:M2_15,K0:M3,K0:M4,K0:M5 --shared-state ../research/ai-engine/results/memory_shared_baseline.json --summary-state ../research/ai-engine/results/model_summaries.json --request-cap 24 --label memory --mode semantic
```

Model gemini-3.1-flash-lite, minimal thinking, temperature 0, output 1536; diagnostic timeout 12 s versus direct production budget 1940 ms. Source is hashed before and after each request. Stopfirst 429/auth; no automatic retries, key rotation, billing activation or fine-tuning.80 generation requests have already been used for this research tranche, including 2 summary calls. No provider credentials are stored in this directory. See results/budget_usage.json for usage and caveats.

A rerun emits new artifacts; never overwrite history. Knowledge/playbook/schema/policy/source must stay frozen while a run is active. An evaluation run requires --allow-eval plus exact matching configs/mode/source/eval dataset/subset in configs/selection_freeze.json. The three tested eval cases are now consumed research evaluation assets. Nine unused cases remain a reserve; independent agent review covered their annotations but root did not open their text. Never tune to results and still call the same evaluation held-out.

M4 is only initial summary carryover, not recursive summarization. M6 and explicit caching are not tested. Physical warning latency is owned by the application team. Most importantly: no RAG/CAG/memory superiority or production acceptance was established by this small synthetic study.

Provenance limit: [final source bundle](results/final_source_bundle.zip) archives the final frozen runtime, research scripts, cards and fixture bytes. Earlier stages record hashes and exact model inputs, but earlier harness revisions were not retained as immutable source blobs before edits. Exact-input replay is supported; byte-identical old-harness restoration is not guaranteed.
