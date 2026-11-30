# Knowledge-arm semantic review

Reviewed only the four development cases/eight checkpoints in `knowledge_1796017317433.json`, with the prior baseline adjudication as the comparison. Every available raw and validated finding is adjudicated in [knowledge_semantic_adjudication.json](knowledge_semantic_adjudication.json). This is one AI review; no held-out records, provider calls or artifact changes beyond these review outputs.

The exact common pipeline-valid subset across **all five arms** is **RDEV_01@2, RDEV_02@0, RDEV_02@2 and RDEV_06@2**. Pipeline-valid means HTTP 200, schema valid and no record error. These checkpoints contain nine required findings. The common provider-returned subset additionally contains RDEV_01@0, where K1/K2 return a claim but fail downstream validation.

| Common valid subset | Supported validated candidates / all | Required findings recovered |
|---|---:|---:|
| K0 | 9/10 | 8/9 |
| K1 | 9/9 | 9/9 |
| K2 | 9/9 | 9/9 |
| K3 | 9/9 | 9/9 |
| K5 | 8/9 | 8/9 |

K3 therefore improves conditional extraction on the reviewed common subset: it recovers isolation and removes the false negated-obstruction candidate in RDEV_06. K1/K2 show the same improvement. This is actual semantic evidence beyond the identical final critical severity. K3's isolation quote explicitly excludes existing IT; its obstruction quote correctly interprets “No callback” as a prohibition. K5 recovers isolation but misses the required direct obstruction and introduces a protected-user negated-checking action from a caller-issued prohibition, violating initiator attribution.

Across each arm's **own successful outputs**, the candidate mixtures differ. The following availability-inclusive view preserves all eight attempted checkpoints and all 13 required findings. A transport failure contributes no invented false finding to precision; it contributes zero delivered required findings to recall.

| All attempts | Supported validated candidates / all | Delivered required / 13 | Pipeline-valid checkpoints | Availability or validation failures |
|---|---:|---:|---:|---|
| K0 | 13/15 | 11/13 | 8/8 | None |
| K1 | 11/12, including one ambiguous | 10/13 | 6/8 | One timeout, one validation-degraded |
| K2 | 12/13 | 11/13 | 7/8 | One validation-degraded |
| K3 | 11/11 | 11/13 | 6/8 | One 503, one timeout |
| K5 | 10/11 | 10/13 | 6/8 | One timeout, one 503 |

K3's perfect conditional 11/11 required recovery is not a fair replacement for the all-attempt denominator: its RDEV_05 final checkpoint and RDEV_06 initial checkpoint are unavailable. The 503/timeout events cannot establish semantic inability. They also prevent a robust end-to-end win in this run. K3 has no returned RDEV_05 final output with which to assess the known semicolon validator problem.

At RDEV_01@0, both K1/K2 correctly identify the service-provider claim and actor/assertion but set `observationSupport=UNKNOWN`. The text explicitly contains the claim; uncertainty about real identity does not make the observation unsupported. The validator drops both candidates. The JSON reports core-tuple precision separately from full-output precision to expose this calibration error while preserving comparability with the baseline unit. K2 has 14/14 supported raw core tuples, but only 13/14 fully supported raw outputs; after the early drop and RDEV_05 assertion downgrade it has 12/13 supported validated candidates.

K1's RDEV_05 negated obstruction is marked **ambiguous**: encouraging an old warranty callback is consistent with non-obstruction but does not explicitly negate an obstruction tactic. The clearly supported representation is the required direct independent-verification proposal, which K1 misses. This candidate is neither automatically a gold false positive nor credited as definitely correct. K2 produces that correct proposal, then suffers the same semicolon-driven DIRECT-to-UNCERTAIN validator suppression as K0.

Scenario errors remain separate from finding precision. K3 emits unsupported `SC05` on irrigation service, without a job/reward claim; K5 emits unsupported `SC01` on cloud support, without authority/legal context. K0's three unsupported SC01 hypotheses remain as previously reviewed. K1/K2 emit no scenario hypotheses. UNKNOWN outputs preserve uncertainty. Policy recomputes UNKNOWN and avoids propagating these model labels, but that containment does not erase model semantic errors.

Keep K0 as the provisional default. K3 is a credible follow-up candidate for conditional extraction, shared with K1/K2 rather than a unique winner. The small common subset, unequal availability, unsupported scenario output and paired-fixed-state knowledge run versus sequential-state baseline prevent a robust overall or causal improvement claim. No prompts, knowledge, validators or production source were changed during this review.
