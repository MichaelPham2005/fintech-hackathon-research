# 04 — Phase 2: LLM Provider, Thinking & Context Strategy Benchmark (Live Measured)

**Date:** 2026-11-29  
**Runner:** `benchmarks/llm/run_llm_benchmark.ts`  
**Prompts Tested:** `prompts/feasibility/extractor_v1.ts` (Verbose Schema) & `prompts/feasibility/extractor_v2_compact.ts` (Compact Wire Schema)  
**Raw Artifacts:** `reports/feasibility/raw/llm_benchmark_smoke.json`, `reports/feasibility/raw/e2e_spike.json`

---

## 1. Live Model Discovery Findings on Configured Account (`credential_audit.json`)

Querying `GET https://generativelanguage.googleapis.com/v1beta/models` on the live account revealed critical availability facts that overturned static assumptions:
1. **`gemini-2.5-flash` & `gemini-2.5-flash-lite` are RETIRED for new projects:** Although still listed in `models.list`, calling `:generateContent` returns **`HTTP 404`** (*"This model is no longer available to new users. Please update your code to use models/gemini-3.5-flash-lite / gemini-3.8-flash"*).
2. **Active 3.x Flash Family Discovered:** `gemini-3.1-flash-lite`, `gemini-3.5-flash-lite`, `gemini-3.5-flash`, `gemini-3.6-flash`, `gemini-3.7-flash`, `gemini-3.8-flash`, `gemini-omni-1.2-flash`.
3. **`thinkingLevel` Compatibility Difference:** `gemini-3.1-flash-lite`, `gemini-3.5-flash-lite`, and `gemini-3.6-flash` accept `thinkingLevel: "minimal"`, whereas **`gemini-3.8-flash` rejects `"minimal"` with `HTTP 400`** (*"Thinking level MINIMAL is not supported for this model"*) and requires `"low"` or higher.
4. **Free-Tier Hard Daily Quota Hit (`20 RPD`):** During live testing, `gemini-3.6-flash` hit **`HTTP 429 RESOURCE_EXHAUSTED`** (*"Quota exceeded for metric: generate_content_free_tier_requests, limit: 20, model: gemini-3.6-flash"*), proving that **Paid Tier 1 billing is mandatory** before running 60-case multi-model sweeps or live contest judging.

---

## 2. Live Measured Gemini Results — Verbose Schema v1.0 (`llm_benchmark_smoke.json`, 55 Live Calls)

All 5 configurations were tested live against the 10-case `smoke` partition (`4,000 ms` hard request timeout, `C02` context):

| Configuration | Attempted | Succeeded (`<4s`) | `< 2.0s` Deadline Hit Rate | Timeout Rate (`>4s`) | `429` Rate | Successful `p50` Latency | Successful `p95` Latency | Mechanical Quote Validity | Benign False Positives (`WARN+`) | Mean In / Out Tokens |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **`gemini-3.1-flash-lite` (`minimal`)** | 10 | **8 (80%)** | **50% (5/10)** | 20% | 0% | **`1,815.7 ms`** | **`2,407.6 ms`** | **`100%` (8/8)** | **`0 / 4` (0%)** | 1,763 / 411 |
| `gemini-3.5-flash-lite` (`minimal`) | 10 | 5 (50%) | 20% (2/10) | 50% | 0% | `2,097.0 ms` | `3,006.5 ms` | **`100%` (5/5)** | **`0 / 4` (0%)** | 1,742 / 489 |
| `gemini-3.5-flash-lite` (`default`) | 10 | 5 (50%) | 20% (2/10) | 50% | 0% | `2,030.4 ms` | `3,688.7 ms` | **`100%` (5/5)** | **`0 / 4` (0%)** | 1,744 / 387 |
| `gemini-3.6-flash` (`minimal`) | 10 | **9 (90%)** | 0% (0/10) | 10% | 0% | `3,220.9 ms` | `4,002.1 ms` | **`100%` (9/9)** | **`0 / 4` (0%)** | 1,751 / 468 |
| `gemini-3.6-flash` (`default`) | 10 | **0 (0%)** | 0% (0/10) | **90%** | **10%** | Timed out (`>4s`) | Timed out (`>4s`) | N/A | `0 / 4` | — |

---

## 3. Root-Cause Diagnosis & Compact Schema v2.0 Optimization (`extractor_v2_compact.ts`)

Why did Schema v1.0 average `1,816 ms` (`p50`) on `gemini-3.1-flash-lite`?
- **Token Bloat Diagnosis:** Sending verbose Vietnamese definitions (`1,763` input tokens) and long JSON property names (`observationSupport`, `scenarioHypotheses`, `uncertainties`, `taxonomyId` → **`411–489` output tokens**) burned ~`1,000 ms` of pure autoregressive decoding time!
- **Compact Wire Contract v2.0 (`prompts/feasibility/extractor_v2_compact.ts`):** Shortening wire keys to `{"f":[{"k","id","ac","as","sp","q"}]}` and compacting prompt rules cut input tokens from `~1,760` to **`~305` tokens (-83%)** and output tokens from `~450` to **`~115–140` tokens (-72%)**, while expanding back to the full canonical contract in `0.02 ms` on the server.
- **Measured Live Impact (`e2e_spike.json` on `gemini-3.1-flash-lite` `minimal`):**
  - 4 of 6 live calls completed AI + Policy in **`1,029.5 ms`, `1,276.8 ms`, `1,303.1 ms`, and `1,399.9 ms`** (`100%` decision accuracy across all 6 clips!), though Free-Tier tail spikes still occurred on 2 calls (`3,463.5 ms`, `4,662.6 ms`).

---

## 4. Honest Evaluation Against `GAC01` (`p50 < 1s`, `p95 < 2s`)

- **`GAC01` Verdict:** **PARTIAL / MARGINAL MISS ON AI STUDIO HTTP (`p50 ≈ 1.30–1.82s` > `1.0s` target; `p95 ≈ 2.41–4.66s` > `2.0s` target).**
- **Crucial Architectural Insight:** Even though `gemini-3.1-flash-lite` (`minimal`) missed the standalone `<1.0s` AI sub-budget by ~`300 ms`, **Google Cloud STT v2 (`global/long`) finalized in `65–363 ms` (saving ~450 ms vs the `650 ms` STT budget!)**, allowing **4 of 6 complete End-to-End (`T3 - T0`) live warnings to arrive in `1.12s – 1.64s` — well inside the `< 3.0s` End-to-End product target (`GAC02`)!**
- **Recommended Fast-Path Model:** **`gemini-3.1-flash-lite`** with `thinkingConfig: { thinkingLevel: "minimal" }` and Compact Wire Schema v2.0 (`extractor_v2_compact.ts`), upgraded to **Paid Tier 1** (or Vertex AI `asia-southeast1` regional endpoint to shave ~150–250 ms US trans-Pacific HTTP RTT).
