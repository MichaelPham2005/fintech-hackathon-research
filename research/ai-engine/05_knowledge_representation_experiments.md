# Knowledge representation experiment design

Arms: K0 baseline; K1 reviewed static cards; K2 cards+contrastive examples; K3 manual offline development-feedback playbook; K4 cached playbook (eligibility not established for exact model minimum); K5 deterministic local selection of at most 3 relevant cards. No vector infrastructure, training or live knowledge navigation is required by this pilot.

Hold model gemini-3.1-flash-lite/minimal, 1536 output ceiling, Compact v2.1 schema, validator, policy and memory M5_BASE fixed. The comparison uses identical prefix inputs and baseline-derived state (--shared-state), preventing divergent earlier model outputs from confounding knowledge effects. Results still have single-trial provider noise, order and implicit-cache uncertainty; do not claim statistical superiority.

The K1/K2 runtime compilation is 827 whitespace words combined; actual provider token counts are reported from usage, not inferred from word count. K5 intentionally uses local deterministic matching, not an embedding retriever, and may miss colloquial/new wording. KB source changes require reviewed re-compilation. These maintenance/selection limits are part of the trade-off.

K4: the inspected model page supports caching, but the official minimum-token table does not establish the exact 3.1 Flash-Lite threshold. No padding is allowed. The cachedContentTokenCount field is inspected in every response; it was absent throughout this pilot, so cache hit rate is unestablished. Explicit cache creation/TTL storage is not enabled in this initial pilot because eligibility and account conditions are unverified. This is a blocked/unmeasured configuration, not evidence that CAG fails or succeeds. Repeated static input has no guaranteed effect on output generation latency.

Selection prioritizes missing/unsupported observations, corrections, actual evidence and false-positive controls over a final-severity-only score. A weak knowledge arm is not rescued by counting unavailable decisions as benign. Actual results and recommendations are in 08 and 09.
