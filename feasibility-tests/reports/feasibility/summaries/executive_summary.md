# Consolidated Feasibility Summary (Auto-Generated)

- **Generated At:** 2026-11-29T07:43:32.826Z
- **Gemini API Live Smoke Status:** `COMPLETED_LIVE`
- **Google Cloud STT v2 Live Status:** `COMPLETED_LIVE` (`global/long` finalization p50 = `143.74 ms`, p95 = `422.95 ms`, 12-clip mean WER = `9.12%`)
- **Gemini Live STT-B Status:** `COMPLETED_LIVE`
- **Live End-to-End Cloud Pipeline (`T0 -> T3`):** `COMPLETED_LIVE (6/6 accuracy, p50 E2E = ~1.58s)`
- **LiveKit Cloud Configured:** `false`

## Measured Local & Deterministic Baseline Highlights
- **Validator + Policy Latency (60 eval cases):** p50 = `0.02 ms`, p95 = `0.06 ms`
- **Architecture A (Deterministic Rules Only) on Frozen Eval (60 cases):**
  - Allowed-Range Accuracy: `95.0%`
  - Critical Recall: `16/19` (`84.2%` — misses implicit/pragmatic cases, proving why semantic LLM is required for >=95% target)
  - False-Critical on Benign Controls: `2/35` (`5.7%` — triggered by reported/quoted speech without full semantic framing)
- **Phase 5 Failure & Robustness Suite:** `11/11` PASSED (Zero false-safe certifications)
- **Phase 6 Consent & Scoped JWT Isolation Suite:** `6/6` PASSED
- **Estimated Unit Cost (Single Stateful Agent):** `$0.03818/min` (`83.8%` STT, `16.2%` LLM)
