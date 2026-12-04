# Live development comparison ? resumed session

Model gemini-3.1-flash-lite; thinking minimal; temporal_dev first case; four configurations, eight events each; 4200ms request pacing; 1940ms provider timeout. Fictional text only. Declared account unpaid_synthetic_only. No billing changes. Historical artifacts preserved.

| Configuration | Attempts | API success | Valid | Timeouts | Critical / timely | Successful latency |
|---|---:|---:|---:|---:|---|---|
| V20_C02_STATE | 8 | 5 | 5 | 3 | {'hits': 0, 'n': 1} / {'hits': 0, 'n': 1} | {'count': 5, 'p50': 1259.6, 'p90': 1594.8, 'p95': 1594.8, 'p99': 1594.8, 'max': 1594.8, 'mean': 1265.42} |
| V21_C01_STATELESS | 8 | 3 | 2 | 5 | {'hits': 0, 'n': 1} / {'hits': 0, 'n': 1} | {'count': 3, 'p50': 1313.1, 'p90': 1759.6, 'p95': 1759.6, 'p99': 1759.6, 'max': 1759.6, 'mean': 1438.83} |
| V21_C02_STATE | 8 | 4 | 4 | 3 | {'hits': 1, 'n': 1} / {'hits': 1, 'n': 1} | {'count': 4, 'p50': 1346.2, 'p90': 1593.5, 'p95': 1593.5, 'p99': 1593.5, 'max': 1593.5, 'mean': 1400.65} |
| V21_C04_ROLLING120S | 8 | 6 | 6 | 2 | {'hits': 0, 'n': 1} / {'hits': 0, 'n': 1} | {'count': 6, 'p50': 1499, 'p90': 1893.2, 'p95': 1893.2, 'p99': 1893.2, 'max': 1893.2, 'mean': 1522.5} |

Failures remain in attempt denominators. Successful-only latency is conditional and cannot establish the full latency gate. No cold/warm labels or source hashes were recorded by this inherited runner; source files changed during execution, so this is exploratory development evidence only. Not a frozen reproducible acceptance run. Input/output token and estimated cost fields are in the raw per-configuration summaries; pricing remains unverified. Missing outputs are not benign successes.

The v2.1 stateless path produced two valid outputs out of eight attempts. Stateful v2.1 produced four valid outputs out of eight and one timely critical checkpoint. There is insufficient evidence to select a final configuration or establish semantic generalization. Do not run the held-out partition until source provenance, semantic metrics and annotation independence are fixed.

## Full temporal evaluation collected

{
  "attempted": 111,
  "apiSuccess": 58,
  "valid": 55,
  "timeouts": 43,
  "rateLimits": 6,
  "criticalRecall": {
    "hits": 5,
    "eligible": 10
  },
  "falseCritical": {
    "errors": 1,
    "decided": 18,
    "eligible": 36,
    "missing": 18
  },
  "falseWarningPlus": {
    "errors": 1,
    "decided": 11,
    "eligible": 25,
    "missing": 14
  },
  "note": "Exploratory earlier-source synthetic evaluation; loaded source hashes in temporal_eval_source_freeze_20261129.json, not raw report end-of-run hashes. Raw conditional rates superseded here. Checkpoint rates are not independent-call population estimates."
}

Acceptance: critical recall FAIL (5/10), timely critical FAIL (5/10); generalization INCONCLUSIVE. Post-review final source differs. No new final-source held-out success claim. Missing decisions remain separate from false alarms.
