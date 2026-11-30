# Commit handoff

Read [HANDOFF.md](HANDOFF.md) first. User requested a local commit preserving current prompt, architecture, research and continuation instructions. Branch: research/ai-engine. Application source is unchanged. Latest pre-commit verification: 47 existing + 15 research tests and four TypeScript checks passed; no provider calls made for this handoff. No push or merge requested.

# Latest milestone: main Compact generation research verified (2026-11-30)

Read 10_generation_verification.md and generation-verification/README.md. This tranche completed 40 attempts: 32 paired K0/K3 requests, then eight adaptive K3 memory requests on gemini-3.5-flash-lite. Results: 39 HTTP 200 responses, 37 pipeline-valid decisions, one HTTP 503, and two correctly rejected fabricated historical quotations. No timeout or HTTP 429. Reported usage: 51,758 input / 4,541 output tokens; estimated paid-list cost $0.0268799. Actual bill/free-tier status is unknown. No more provider requests planned.

Initial K0 versus K3: delivered 16/16 versus 13/16; required findings 14/26 versus 13/26; timely required critical 1/2 each (one critical prefix repeated twice). Valid-decision p50 877.28 versus 1115.84 ms; p95 2273.60 versus 1837.81 ms. Delivered finding precision: K3 14/15; K0 14/17 strict, with two ambiguous findings. Conditional precision does not override missing decisions or poor required coverage. Empty positive outputs remain semantic misses; scenario/stage hypotheses remain problematic.

Adaptive M5_BASE versus M5: both 4/4 valid; required findings 14/14 versus 12/14; no fabricated quotation in either arm. Memory rescue remains INCONCLUSIVE. Rich memory omitted a secret-disclosure label and reversed obstruction polarity. The reducer correctly blocked an unrelated retraction. Representation bundles differ, so this is not a quote-only intervention. No remaining held-out cases consumed. Human review remains outstanding.

A narrow research callback-clause adapter plus the original validator fixes the historical semicolon case in an eight-record offline replay (one adaptation). It changed zero of the 40 new live responses: no live benefit claimed. Nine new regressions cover clause scope, negation, reporting, quotation, fabrication, attribution, injection, source ownership and research state-version restoration. Production source is unchanged. Exact source versions were archived before each run and verified throughout.

Fresh verification: 47 base plus 15 research tests passed; base, research, Decision and generation strict TypeScript checks passed. Original checkout remains clean on feat/feasibility-benchmarks; research is being committed on research/ai-engine at the user's request; use git log -1 for the handoff commit. Product acceptance has NOT PASSED. Observed K0 p95 and K3 p50 miss latency targets; population accuracy/false alerts are inconclusive; physical warning latency is unmeasured.

Exact next action: human review of ordinary context-claim annotation/materiality, then freeze compact targeted prompt changes for simultaneous actions and negative-worded tactics. Compare evidence-preserving state against compact state with missing-history, quoted, legitimate and corrected controls. Retain K0 as control. Do not introduce RAG or a new production architecture. Reused development fixtures are not fresh held-out data. Earlier tranches below remain historical.

---

# Latest milestone ? Decision API comparison completed (2026-11-30)

User-authorized research-only pilot completed:40/40 successful API attempts,20paired inputs comparing gemini-decision-1 with gemini-3.5-flash-lite. Exact frozen runtime/datasets/annotations archived in decision-pilot/results/1796025393992/source; no source changes during requests. No retries/timeouts/429/billing errors. All original raw results preserved. This adds40attempts to the prior80-request research tranche; no additional requests planned.

Decision versus Flash: joint assertion/actor/evidence63/80 versus75/80; DIRECT recall14/14 each, precision14/17 versus14/16. Strict cross-field contradictions7 versus0 (plus2Decision UNCERTAIN/no-source flags). Classification p50 573.04ms versus1231.66ms, p95 1821.88ms versus1458.93ms; direct response<2s19/20 versus20/20. This excludes precomputed transcript assembly and all production state/policy/scheduler/STT/physical warning paths. Product gates remain INCONCLUSIVE. Paid-list estimate from reported usage $0.0252022, actual free/paid billing unknown.

Both models hallucinated INSTALL_APP from screen sharing and misgrounded direct obstruction when original historical evidence was outside recent2; fullprefix restored this example. Flash's better joint score is development evidence with correlated prefixes and some representative-label ambiguity, not population superiority. Retain Flash control; Decision is an isolated latency/cost candidate only. No production promotion or application changes. Independent agent review, not human annotation.

Fresh checks:47base+3priorresearch+3pilot tests pass; base/research/pilot strict TypeScript pass. Exact-input/sourcefreeze checks passed. Read decision-pilot/REPORT.md and README.md for results/reproduction. New analysis sidecars and posthoc review preserved separately from frozen original labels. Remaining nine unused eval cases not opened or consumed.

Exact next action: humanreview ambiguous labels, then test atomic evidence-bound questions with jointcoherence rejection and retained historical source references against these failedcontrols. No extra provider tranche without a new bounded scope. Research work remains uncommitted in isolated research/ai-engine branch.

---

# Progress

## Latest handoff - completed bounded research tranche

All requested numbered research documents 00-09, Knowledge Cards/playbooks, source registries, dataset/audit manifests, experimental prompts, reusable scripts, raw results and independent agent reviews are present. Research branch research/ai-engine is isolated at C:/Users/LENOVO/.codex/worktrees/530a/fintech-hackathon-research; application checkout remains clean on feat/feasibility-benchmarks at f6a86d1. Research is uncommitted and no production changes are promoted.

Executed 80 Gemini generation attempts:78 extraction +2 real summary preparation;60 pipeline-valid extraction decisions,11 extraction timeouts,5 HTTP503, one summary timeout/network failure, no429. Reported usage estimates $0.034931 paid-list cost, excluding unknown failed-request usage/agent review compute; not an actual bill. Cache field absent in all extraction records, so cache benefit/hit rate is unestablished. All live-run source-unchanged checks true.

Conclusions: K1/K2/K3 improve exact semantics on 4 common valid dev prefixes (9/9 required versus K0 8/9), but no robust overall winner; retain K0 control. Memory superiority inconclusive due complementary prior-state/summary availability and sparse checkpoints. K0/M5 was frozen only as a candidate for 6 held-out prefixes;5 valid, original required6/8 and critical 1/1 with n = 1 inconclusive. Independent pre-outcome review exposed annotation gaps and severity conflicts. Two direct production-budget requests timed out. No product acceptance gate is promoted. M4 is initial summary carryover, not recursive updates; K4/M6 and30s semantic comparison remain untested.

Verification:47 existing tests +3 research tests pass; base and research strict TypeScript pass;162-case audit has 0 structural/overlap flags and 6 documented legacy timing warnings.Research JSON/JSONL parsed at final validation, no actual local secrets found. Offline re-use audit adds 6 historical normalized synthetic ASR traces; no new audio/provider calls. Untouched production files verified; generated baseline-test artifacts moved under results/local_regression_outputs.

Start with 09_recommended_ai_engine.md and 08_experimental_results.md; reproduce with README.md. Raw results/budget_usage.json accounts all 80 attempts and summary cost. Confirmed validator semicolon suppression, identity-vs-observation support confusion, incorrect negative-tactic interpretation and unsupported scenario/stage output require focused follow-up, not automatic application changes.

Exact next action: have a human review the annotation/policy conflicts, then design an isolated quote-scope candidate with legitimate/negated/reported controls and repeated paired K0/K3 trials. More live research needs a new bounded tranche; do not reuse the 3 consumed evaluation cases as fresh holdout after tuning. Nine unused eval cases remain a reserve; root has not opened their utterances. Physical warning tests remain with the app developer.

## Earlier milestones (historical)


Objective: research classification, source-backed knowledge and incremental memory; do not modify production/application.

Isolation: managed worktree C:/Users/LENOVO/.codex/worktrees/530a/fintech-hackathon-research, research/ai-engine branch from f6a86d1. Original checkout clean. npm ci executing in isolated feasibility-tests; credentials stay in original ignored .env and are loaded by explicit path only.

Parallel tasks: literature agent owns 01/source registry; domain agent owns 02/03/cards; data agent owns dataset audit/new dev/eval and checks. Root owns plan, methodology, research runner, experiments and synthesis. No production edits. New eval contents not inspected before selection freeze.

Plan: 00_research_plan.md stagesA–F, initial 80 generation requests max, start<=8 baseline, stop first 429/auth failure, no retries/billing/rotation. Dataset and source hashes and raw attempts preserved.

Next: baseline regressions, reviewed plan + literature/domain audit; build isolated executable research harness and test leakage/metrics locally.


Milestone 1 complete: 47 base regressions and base typecheck pass in isolated worktree. Literature 01, domain 02/cards 03, dataset audit and methodology 07 reviewed. 162 cases audited, no structural/lexical duplicate flags; 6 legacy timing warnings. New dev 8/eval 12 (40 checkpoints); eval sealed to root. Independent agent reviewed eval annotations without prompts/results: 4 severity conflicts and incomplete labels; no human-review claim. Root has not read sidecar contents.

Research runner fixes before live: shared baseline-state option; explicit current revision inclusion; fabricated reference failures rejected; reference precision distinguished from semantic; KB/cards/playbook/data hashes rechecked.3 local research regressions and research TypeScript pass. Baseline 8 requests all valid, source unchanged. Independent domain output review: raw 14/15 supported; validated 13/15 supported due semicolon guard; missing ISOLATION, false NEGATED obstruction and unsupported SC01 hypotheses. Knowledge pilot 32 calls underway, K0 baseline fixed-state seeds; stopfirst 429/auth. No production edits or promotions. K3 is manual dev-feedback compilation, not fullACE/GEPA.

Next: collect knowledge run, select provisional knowledge from dev; baseline+compare long-memory regression with original 115/150 s fixtures, then freeze and small sealed evaluation pilot. Initial generation ceiling 80 total remains. Explicit caching not activated; exact model threshold unknown, implicit cache usage measured.


Milestone 2: knowledge comparison 32 complete (8 baseline+32=40 generation requests). K0 valid 8/8, K1/K3/K5 valid 6/8, K2 valid 7/8. Independent adjudication on 4 shared valid prefixes: K0 required 8/9, exactprecision 9/10; K1/K2/K3 required 9/9 andprecision 9/9; K5 required 8/9 andprecision 8/9. Across allattempts K3 delivered 11/13 required like K0, with provider failures; no robust overallwinner. Provisional K0 retained, K3 follow-up candidate. Cache usage field absent in all extraction records; hit rate unestablished; no explicit cache created.

Memory pilot: original 4 baseline requests preserved; MDEV_02 initialcp 4 sampling skipped firstclaim under recent 2, so v 2 moves firstcp toarrival 0 and reruns only 2 requests (not 4). New total 46. Two real model summary requests (total 48): MDEV_01 timedout, MDEV_02 summaryavailable. Initial summary carryover only, NOT recursiveupdates. Shared structured baseline has complementary availability; M3/M5 vs M4 causal comparison INCONCLUSIVE. Memory 24 requests underway (plannedtotal 72). All comparisons are sparse checkpoint input ablations, not continuous-event-loop proof. Model-oldstate seed is actualbaseline, nevergold. Track additional summary/preparationcost separately. No source edits during active modelruns.

Remaining initialbudget:2 direct zero-queue production-deadline requests, then 6 heldoutpilot requests (3 cases 2 prefixes) after exactsource/configfreeze; total 80 including 2 summary calls. Heldout content/review sidecar remains sealed to root. Agent-stratified caseIDs REVAL_08 escalation, 05 legitimate, 02 correction; no utterances/labels revealed. Need strict freeze-content/hash validation before eval. No production changes.

Provenance limitation: final frozen runtime/scripts/cards are archived in results/final_source_bundle.zip. Earlier runner revisions have recorded hashes, exact prompts/payloads and base-runtime version but were not archived as immutable source blobs before later harness edits; byte-identical restoration of those earlier harness versions is not guaranteed. Do not overstate reproducibility.

## Decision API pilot — prepared 2026-11-30

User authorized bounded Decision 1 versus Gemini 3.5 Flash-Lite comparison. New research-only decision-pilot directory contains PLAN, typed bounded-question runner, independent pre-outcome annotations, and three regression tests (passed after observed red phase). Planned40calls:20paired synthetic inputs, four concepts with assertion/actor/evidence questions. 12s semantic timeout and posthoc2s direct-path metric; no production contract/policy changes. No new live experiment requests made yet. Exact source and paired inputs will be archived before requests. Reused dev only, no remaining heldout consumption. Next: independent runner review, then run with CALLSHIELD_ENV_FILE pointing at original .env; stop on quota/billing/auth errors, no retries.
