# Memory architecture experiment design

Four distinct time concepts: audio frame size 40 ms; analysis availability/trigger cadence; selected transcript history in seconds; model input context capacity in tokens. A new 3–8 s chunk does not erase server-side state. Neither does a persistent provider conversation ensure correction/attribution correctness.

M0=new arrival only; M1=full authorized prefix; M2=rolling 15/30 s with current revisions always included; M3=structured historical evidence plus new arrival; M4=progressive model-generated summary (requires separately counted summary requests); M5=recent verbatim plus structured evidence. M5_BASE reproduces current recent 2+label/provenance state. M6=provider-managed history, untested until endpoint/model/retention fit is demonstrated.

Minimum retained observation: findingID, taxonomy, requester/actor, source speaker, assertion, support/uncertainty, status, source spanID/revision and time, original governing evidence. The model's prior observation is not a verified identity or ground truth. Evidence remains session-local; correction removes only dependent claims. Core consent and revocation behavior remain untouched.

The current compact baseline carries findingIDs and source refs but not original evidence wording in prior state. Research M3/M5 add bounded original evidence clauses. This can recover scope, negation and ambiguity, but can also propagate wrong prior findings. Controlled comparisons start with the same actual baseline findings; oracle memory is never labeled as observed memory performance.

Pure narrative summaries can omit actors, uncertainty, source revisions or negation. A progressive summarization experiment must log every summary request and check information loss; a handcrafted ledger cannot be claimed as an LLM summary. Until measured, M4 is not promoted over evidence memory. Likewise M6 changes storage/control boundaries and is not a free replacement for validated state.

Local schedule availability simulation in results/schedule_availability.json quantifies only fixed 3/5/8 s boundary waiting versus event-driven 0 trigger delay. It uses supplied span-end readiness and no fabricated word timestamps. It excludes STT/provider/queue and cannot establish timely recall or physical E2 E.

Short new development cases are targeted language probes. Long-context memory evaluation reuses existing temporal development cases with explicit lineage and no independence claim. Old evaluation fixtures are regression assets after inspection. Held-out text is not supplied to any memory builder before its actual prefix.
