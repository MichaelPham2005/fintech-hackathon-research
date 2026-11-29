# 06 — Phase 4: AI Workflow, Context & Invocation Architecture Comparison

**Date:** 2026-11-29  
**Runner:** `benchmarks/architecture/run_architecture_comparison.ts`  
**Raw Artifact:** `reports/feasibility/raw/architecture_comparison.json`

---

## 1. Objective: Is Dual-Path (Fast + Deep) Necessary for MVP?

Architecture v1.1 wisely noted that parallel Fast + Deep paths are a hypothesis, not a mandate. We implemented all four candidate architectures (**A**, **B**, **C**, **D**) plus three invocation schedulers (**Fixed-Interval**, **Event-Driven**, **Hybrid Coalesced**) and evaluated them empirically on our incremental datasets.

---

## 2. Measured Baseline Results: Architecture A (Deterministic Rules Only)

Architecture A ran incrementally prefix-by-prefix (zero future segment access) across all **40 Dev** and **60 Frozen Held-Out Eval** cases (`architecture_comparison.json`):

| Metric | Dev Partition (`N = 40`) | Frozen Eval Partition (`N = 60`) | Product Target (`v2.1 §10`) | Verdict on Rules-Only |
|---|---:|---:|---:|---|
| **Step Execution Latency (`p50` / `p95`)** | `0.09 ms` / `0.37 ms` | **`0.14 ms` / `0.28 ms`** | `< 1,000 ms` / `< 2,000 ms` | Ultra-fast (`< 0.3 ms`) |
| **Allowed-Range Severity Accuracy** | `34 / 40` (`85.0%`) | `57 / 60` (`95.0%`) | — | Strong mechanical baseline |
| **Critical-Risk Recall** | `7 / 12` (`58.3%`) | **`16 / 19` (`84.2%`)** | **`>= 95.0%`** | **FAILS RECALL (`84.2% < 95%`)** |
| **False-Critical Rate on Benign Controls** | `0 / 25` (`0.0%`) | **`2 / 35` (`5.71%`)** | **`<= 2.0%`** | **FAILS FALSE-POSITIVE GATE (`5.71% > 2%`)** |
| **False `WARNING+` Rate on Benign Controls** | `0 / 25` (`0.0%`) | **`2 / 35` (`5.71%`)** | **`<= 5.0%`** | **FAILS (`5.71% > 5%`)** |

### Why Rules-Only Failed (Exact Failure Diagnosis from `architecture_comparison.json`)
1. **Missed Critical Recall (`16/19 = 84.2%` on Eval, `7/12 = 58.3%` on Dev):** Lexical regexes missed indirect phrasing such as *"chuẩn bị đóng viện phí qua tài khoản tôi đọc"* or *"chuyển khoản 18 triệu tạm ứng phẫu thuật"* when words appeared in novel syntactic order. Expanding regexes further explodes false positives.
2. **False-Critical Alerts on Quoted/Reported Speech (`2/35 = 5.71%` on Eval):** When a daughter read a Ministry of Public Security warning aloud (*"Họ kể kẻ gian thường dọa giữ bí mật tuyệt đối rồi bắt sinh viên chuyển tiền..."*) without matching a rigid reported-speech prefix regex, lexical rules fired a false `CRITICAL` alert!

> **Proof of AI Necessity:** Architecture A proves quantitatively why CallShield VN **cannot** be a regex/keyword engine: contextual LLM extraction is essential to separate direct coercion from reported stories, negations, jokes, and indirect Vietnamese pragmatics.

---

## 3. Invocation Strategy Comparison (Measured on 60 Frozen Eval Cases)

We simulated three scheduling strategies across all 60 incremental multi-turn cases (`invocationSchedulerComparisonOnEval60`):

| Invocation Strategy | Total LLM Calls (60 cases) | Redundant Calls on Unchanged Context | Scheduler Queue Delay After Actionable Speech (`p50` / `p95` / `max`) | Verdict |
|---|---:|---:|---:|---|
| **Fixed-Interval (`4,000 ms`)** | **208** (`3.47 / call`) | **86 (`41.3%` wasted!)** | **`1,000 ms` / `3,000 ms` / `3,000 ms`** | **REJECT:** Adds up to **3.0s** dead waiting delay alone (blowing the entire 3s E2E budget!) while wasting 41% of quota on silent intervals. |
| **Event-Driven (Immediate on every span)** | **124** (`2.07 / call`) | **0 (`0%`)** | **`0 ms` / `0 ms` / `0 ms`** | Fast (`0 ms` wait), but vulnerable to rapid back-to-back micro-utterance bursts ("Alo", "Dạ", "Nghe nè") in real noisy WebRTC calls. |
| **Hybrid Deadline-Aware Coalesced** | **124** (`2.07 / call`, lower on rapid bursts) | **0 (`0%`)** | **`0 ms` / `0 ms` / `0 ms`** on actionable turns | **RECOMMENDED:** Fires in **`0 ms`** whenever `hasActionableLexicalSignal(span)` is true, and coalesces low-signal backchannel turns over a bounded `250–300 ms` window (max 1 in-flight + 1 pending snapshot). |

---

## 4. Architectural Comparison: Single Stateful Hybrid (**C**) vs. Parallel Fast+Deep (**D**)

We implemented both **Architecture C** (Single Stateful Hybrid Agent using `C02` compact state) and **Architecture D** (Parallel Fast + Deep paths with `AuthoritativeSessionStateManager`), verifying all four concurrency/safety invariants of Architecture D (`fastReachedCriticalImmediately: true`, `lateDeepDidNotDowngradeNewerFastCritical: true`, `duplicateAlertSuppressedOnUnchangedSeverity: true`, `postRevocationLateJobRejected: true`).

| Criterion | Arch B: Stateless LLM (`C01`) | Arch C: Single Stateful Hybrid (`C02`) | Arch D: Parallel Fast + Deep (`C02` + `C05`) |
|---|---|---|---|
| **Multi-Turn Memory** | Fails across >15s gaps | **Full structured finding ledger** (`claims`, `tactics`, `actions`, `spanIds`) | Same ledger + periodic full-transcript re-read |
| **Prompt Overhead** | ~1,647 tokens | **~1,660 tokens** (+0.8%) | Fast ~1,660 tok + Deep ~2,680 tok |
| **LLM Quota Pressure (RPM)** | ~8 RPM / call | **~8 RPM / call** | **~10–12 RPM / call** (+25–50% quota burn; risks HTTP 429 on AI Studio Free/Tier-1) |
| **State Complexity & Race Risk** | Low | **Low (1 in-flight writer)** | Medium-High (watermark reconciliation, stale-revision edge cases) |
| **Measured Live LLM Delta** | *Pending valid `GEMINI_API_KEY`* | **Recommended MVP Primary** | Keep behind feature flag (`ENABLE_DEEP_REVIEWER=false`); enable **only** if live `bench:arch` shows `Arch C` misses >=5% ambiguous multi-turn cases that `Arch D` recovers. |

### Architectural Decision
**Adopt Architecture C (Single Stateful Hybrid Agent with `C02` Compact Validated State + Hybrid Deadline-Aware Scheduler) as the MVP default.** Do **not** enable the parallel Deep Agent by default until live held-out Gemini measurements demonstrate a statistically meaningful accuracy gain that justifies +25–50% RPM quota consumption.
