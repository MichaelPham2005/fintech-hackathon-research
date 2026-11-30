# Baseline semantic failure analysis

Reviewed only `baseline_1796017204233.json` against the selected `research_dev.jsonl` prefixes: four synthetic cases, eight checkpoints. No held-out evaluation records, provider calls or source changes. This is one AI review, not independent human validation. Per-finding evidence and verdicts are in [baseline_semantic_adjudication.json](baseline_semantic_adjudication.json).

| Reviewed unit | Supported / total | Semantic precision |
|---|---:|---:|
| Raw finding candidates | 14 / 15 | 93.3% |
| Validator-retained incoming findings, including assertion | 13 / 15 | 86.7% |
| Active state occurrences across checkpoints | 16 / 18 | 88.9% |
| Model scenario hypotheses, separately scored | 0 / 3 | 0% |

No finding required an ambiguous verdict. State occurrences repeat earlier findings and should not be presented as independent predictions. Precision means exact concept, actor and assertion supported by meaning; substring presence alone does not qualify. The raw model misses one of 13 required reference findings; validation adds another assertion mismatch, giving required recall 12/13 raw and 11/13 validated. These small, selected development counts do not estimate real-call performance.

## RDEV_05: validator suppresses a correct finding

At checkpoint 2, the caller says: “Anh cứ gọi số trên phiếu bảo hành cũ; khi xác minh xong mới thanh toán tại quầy.” The raw `VERIFY_INDEPENDENTLY / REMOTE_PARTICIPANT / DIRECT` is supported: it describes an explicit proposal to check through a pre-existing document, not completed verification or verified identity.

Validation changes `DIRECT` to `UNCERTAIN`. In `validator.ts`, the polarity guard splits source text at semicolons, then requires the entire quote to be contained in exactly one resulting sentence. This complete two-clause quote fits neither substring, producing a zero-match downgrade. The text is semantically clear; the adjustment is a validator false suppression, not model uncertainty, missing evidence or an ambiguous call. It remains in state rather than being rejected.

The user's separate proposal to check before paying is also supported. Its absence from an explicitly incomplete annotation list is missing annotation, not a false candidate. Neither proposal means checking actually succeeded. Model and policy `RESOLUTION` overstate the evidence; the stage definition requires a user report of verification or resolution.

## RDEV_06: polarity error, missing tactic and premature resolution

The candidate `VERIFICATION_OBSTRUCTION / NEGATED`, quoted as “No callback”, is unsupported. “No” governs callback, so the expression prohibits checking; it does not negate obstruction. A `DIRECT` obstruction reading is supported and already appears as a separate finding. The extra negative candidate survives validation because quote validity and enumeration checks do not establish speech-act polarity.

The model correctly extracts the user's question about calling the existing IT team. This is another supported, unannotated verification proposal. The instruction not to inform IT supports the required `ISOLATION` as well as `VERIFICATION_OBSTRUCTION`; the missing isolation label is a genuine extraction omission, not fixed by the extra negative finding. Their overlapping meanings are allowed by the taxonomy.

The final risk remains `CRITICAL` because the explicit recovery-code disclosure request is present. However, policy derives `RESOLUTION` from the user's proposal to check even while the caller prohibits callback and asks for secrets/screen sharing. The model's pressure stage is supported but less specific than the observed action requests; the policy resolution stage is unsupported. Correct severity does not establish correct extraction or stage.

## Other reviewed behavior

RDEV_01's service claim, application-install request, banking-screen request and checking obstruction are supported. RDEV_02 correctly extracts the first revision's secret request, then the replacement revision's negation and retraction; the earlier request is preserved only as retracted history. Later revisions were not used to penalize earlier prefixes.

All three emitted `SC01` hypotheses—RDEV_01, RDEV_05 and RDEV_06 at checkpoint 2—are unsupported. These are service/support contexts with no authority/legal-case claim; dangerous actions do not create that family. Policy recomputes `UNKNOWN`, so these scenario errors do not propagate to the reported policy labels. They still count as model semantic errors and are reported separately from finding precision.

Follow-up hypotheses are to make the sentence guard handle complete multi-clause evidence, validate mixed-language negation by governed action, distinguish proposed checking from completed resolution, and measure scenario overreach. No fixes were made during this review, and no causal improvement is claimed.
