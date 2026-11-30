# Evaluation methodology v1

The production extractor, strict wire schema, validator, reducer and policy are imported read-only from base f6a86d1. Raw model response, finish reason, payload, accepted/rejected findings, before/after state, policy reasons, usage and full monotonic decision time are persisted after every attempted request. Source/knowledge/dataset hashes are frozen before requests and compared afterward. Credentials are loaded from explicit ignored external .env; never logged.

Baseline runs use sequential K0/M5_BASE validated state. Controlled comparisons use --shared-state pointing to that baseline; all compared configurations receive the same prior state for a given prefix. M0/M1/M2 deliberately have no persisted policy findings; M3/M5 use structured policy state. Report model-new-extraction and retained-state coverage separately: retaining a prior finding is not new successful extraction.

Each input is a whitelist of authorized prefix span text, role, IDs/revisions/times and bounded validated past state. Never pass fixture category/scenario, gold severity, checkpoints, expected intervention or future text. A late revision is always included as the current update even if its original speech timestamp is outside a rolling window.

Knowledge stages keep memory/LLM/schema/policy fixed. Paired inputs alternate configuration order to reduce ordering bias, but provider load/cache/randomness remains uncontrolled. Single trials do not prove statistical superiority. Combined sequential comparisons are separately labeled.

Precision/F1 caveat: new labels are required observations, not exhaustive semantics. Required-reference recall and reference precision can be computed, but unannotated predictions are not automatically false positives. Independently adjudicated semantic precision/macroF1 remains INCONCLUSIVE unless sidecar review covers outputs. Optional accepted observations count as precision true positives. Mechanical substring/evidence-ID consistency is distinct from semantic entailment.

Missing/invalid/degraded decisions count as missed required detections. Valid-delivery deadlinePass is separate from timelySeverityCorrect. False-alarm rates report eligible/decided/missing separately, never treat missing as benign. Critical recall denominator includes all planned critical prefixes even on early abort. Population targets remain unvalidated by small synthetic samples.

M0=new arrival only; M1=complete supplied prefix; M2_15/M2_30=rolling speech windows with current revision preserved; M3=new arrival+evidence-rich structured state; M5=recent 2+evidence-rich structured state; M5_BASE=production recent 2+label/provenance state. M4 recursive LLM summary and M6 persistent provider history are defined but not activated by the first pilot: they require separately accounted calls/storage/privacy and new validation. A deterministic digest cannot be reported as M4.

Sampling 3/5/8 s is simulated only at observed span availability boundaries, with no fabricated word timestamps. Event-driven inference is not equivalent to waiting 3/5/8 s. Physical warning onset belongs to the app team.

Held-out protocol: new evaluation text remains sealed to root during prompt selection. A separate agent may review annotations without seeing model outputs; this is not human or population review. Freeze config/prompt/source and dataset hashes before allowing --dataset research_eval --allow-eval. One held-out pilot consumes that partition for future tuning; do not claim it remains pristine if inspected afterward.
