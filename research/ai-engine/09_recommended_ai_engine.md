# Recommended AI engine - evidence-backed research handoff

Follow-up evidence: [resumed Compact generation verification](10_generation_verification.md). The recommendations below describe the original 80-request tranche; the new 40-request 3.5 pilot does not establish a K3/M5 win or product acceptance. Retain K0 as the control.

## Decision

Keep Architecture C and the current Compact v2.1 extraction/policy separation as the application control. Do not deploy a new RAG service, provider session, compression model or automatic context optimizer from this pilot. The work demonstrates specific semantic improvements from reviewed distinctions, but not a statistically reliable overall engine improvement. Knowledge K0 remains the provisional default; K3 is a follow-up candidate. Evidence-rich hybrid M5 is a defensible research candidate, not an empirically established memory winner.

Application source was imported read-only from f6a86d1. Work is isolated on research/ai-engine in the managed worktree C:/Users/LENOVO/.codex/worktrees/530a/fintech-hackathon-research. No integration promotion or production edit occurred.

## What knowledge to include

Include compact definitions and discriminative boundaries: observed claim versus verified identity; current request versus advice/report/quotation; requester versus speaker/performer; obstructing verification versus ordinary confidentiality; sensitive action plus coercive context versus ordinary institutional payment; hypothetical request versus completed action; same-proposition correction versus unrelated evidence. Keep full source-backed cards and official verification guidance outside the extractor prompt; compile only reviewed useful distinctions for runtime.

Ten cards and six defensive playbooks are versioned under knowledge/, with official police, bank/payment, hospital/education sources and limitations. They support defensive recognition, not certainty that a particular caller is criminal. Newly generated conversations remain synthetic. No private victim calls or unverified licensed dialogue corpus were collected.

The useful K3 improvement was semantic, not just severity: on four common valid development prefixes K1/K2/K3 recover 9/9 required findings and 9/9 supported predictions, versus baseline 8/9 and 9/10. All-attempt K3 coverage 11/13 matches baseline due unavailable outputs. Its unsupported scenario hypothesis and missing legitimate-control result prevent deployment claims. This is manual offline curation inspired by ACE/GEPA, not a reproduced evolutionary optimizer or online self-learning agent.

## Representation, RAG and caching

A compact compiled prefix fits the present ontology. No evidence demonstrates that conventional retrieval is necessary. K5 local lookup is a useful cheap control but did not outperform baseline; do not interpret one timely critical hit as proof of a latency benefit. Retrieval may become useful if reviewed knowledge grows beyond a measured prompt budget, but cannot supply missing evidence about what was said in this call.

CAG benefit is NOT established. No cached-token count was reported; cachedContentTokenCount was absent in every extraction record, so cache hit rate/benefit is unestablished. Exact 3.1 Flash-Lite minimum cache tokens and account eligibility were not established by inspected official tables; explicit caching was not activated. Do not enlarge prompts to qualify or assume a cache reduces generation latency. The literature's local KV-cache measurements do not transfer directly to this hosted API. Keep public static knowledge separate from mutable/private call evidence.

## Memory recommendation and incremental chunks

Use a recent verbatim window plus bounded, provenance-preserving evidence memory as the next candidate. Retain findingID, requester/actor, source speaker, concept, assertion, support/uncertainty, source ID/time/revision, original governing clause, and active/corrected/retracted status. Current compact labels alone lose context; narrative summaries can also lose details and need extra generation work. Neither previous model conclusions nor summaries are verified facts.

Do not choose an optimal duration from these results. 15 s rolling context was live-tested; 30 s is defined for follow-up, not validated as superior. 115/150 s regression inputs expose information outside recent windows. Full prefix remains a diagnostic control. Test a modest recent 15-30 s plus relevant historical clauses, with a separate bounded backfill of authorized but unprocessed spans after an inference failure. The exact token/time budget requires further paired trials; do not silently treat missed earlier speech as successfully summarized state.

MDEV_01 finalprefix M5 retained 5/6 required versus M0 3/6, but upstream failures and sparse checkpoint sampling prevent a causal overall winner. MDEV_02 initial timeout left its structured state empty. Summary availability was complementary, so structured-versus-summary quality is INCONCLUSIVE. M4 only tested an initial model summary carried forward; recursive updates were not tested. Account for its 2 additional summary requests and preparation latency. M6 persistent provider history remains untested and requires endpoint/retention/consent validation.

Audio framing 40 ms, new transcript arrivals 3-8 s, inference triggers, selected history and model token capacity are separate. Use event-driven analysis when sufficient evidence becomes available; fixed 8 s batching can spend the warning budget before inference starts. Local boundary simulation quantifies waiting only; it is not real streaming performance. Corrections replace dependent observations using exact revisions/targets. Cross-call storage remains out of scope.

## Confirmed problems requiring review before integration

1. The current sentence-scoped validator can downgrade a supported verification instruction toUNCERTAIN when a complete quote spans a semicolon. Root baseline raw 14/15 supported becomes 13/15 after validation. Fixing the quote-scope logic is preferable to forcing the model to clip governing context. This is an isolated research finding; production was not patched.
2. Definitions must distinguish uncertainty about actual caller identity from certainty that an attributed claim was spoken. K1/K2 incorrectly usedUNKNOWN support for a directly evidenced service claim.
3. Negative wording can actively express a tactic: a prohibition on callback is not a negated verification-obstruction observation. K3 improves this observed distinction, but needs broader legitimate/ambiguous controls.
4. Raw scenario/stage hypotheses remain less trustworthy than evidence tuples. Three baselineSC01 hypotheses were unsupported; later K3 also invented an unrelated family. Policy-derivedUNKNOWN prevents propagation, but the derivedRESOLUTION stage can overstate a proposal to verify as actual resolution. Audit scenario/stage separately; do not count final severity as proof of semantic quality.
5. Independent annotation review found missing labels and severity-policy conflicts before evaluation. Do not change thresholds or invent extra tactics to force gold alignment. Review the rubric with the product owner.

## Quantified limits

80 generation attempts total (78 extraction+2 summary); 60 pipeline-valid extraction decisions, 11 extraction timeouts, 5 HTTP503, one summary timeout/network failure, no 429. Reported usage estimates about$0.034931 paid-list cost; missing failed-call usage and agent-review compute are not included, so this is not an actual bill. No output was observed truncated in this pilot; successful output 90-414 tokens does not justify lowering 1536 ceiling.

Held-out pilot after exactsource/configfreeze:3 new synthetic cases, 6 prefix requests, 5 valid, required original-reference coverage 6/8, critical 1/1 and timely critical 1/1; successful p50~1571 ms andp 95~8767 ms. One legitimate prefix missing is not a correct benign classification. Independent pre-outcome annotation review and post-outcome adjudication are by a separate agent, not humans. MacroF1 is inconclusive with incomplete gold. Nine evaluation cases remain unused for inference and their utterances were not opened by root.

Two matched direct 1940 ms production-budget requests both timed out. This was zero-queue inference/validation/reduction/policy, not loaded scheduling or physical delivery. AIp 50<1 s/p95<2 s and reliable critical recall have NOT passed; real false-alarm rates and physical criticalE2 Ep 95<3 s are unvalidated. All recommendations are controlled research guidance, not production readiness certification.

## Architecture diagrams

### 1. Offline knowledge compilation

```mermaid
flowchart LR
  Sources[Official advisories and primary papers] --> Audit[Source date license and limitation audit]
  Audit --> Cards[Versioned full Knowledge Cards]
  Cards --> Review[Independent domain and annotation review]
  Review --> Compile[Compact definitions and contrastive boundaries]
  Dev[Development failures only] --> Compile
  Compile --> Freeze[Freeze candidate and source hashes]
```

### 2. Knowledge representation

```mermaid
flowchart LR
  K0[Compact v2.1 control] --> Extractor[Single semantic extractor]
  Cards[Source-backed cards] -. research candidates K1 K2 K3 .-> Extractor
  Lookup[Small deterministic lookup K5] -. comparison only .-> Extractor
  KB[Versioned official verification guidance] --> Policy[Deterministic policy and explanation]
  Extractor --> Policy
  Cache[Cache eligibility and actual hit telemetry] -. no benefit established .-> Extractor
```

### 3. Incremental memory candidate

```mermaid
flowchart TD
  Arrival[Authorized transcript arrival] --> Revision[Normalize and preserve latest revision]
  Revision --> Recent[Bounded recent verbatim speech]
  Revision --> Pending[Unprocessed evidence watermark]
  State[Validated but uncertain observation ledger] --> Context[Context assembler]
  Recent --> Context
  Pending -. proposed backfill after gaps .-> Context
  Context --> Model[Extractor]
  Model --> Validation[Evidence and semantic review constraints]
  Validation --> Reducer[Single-writer correction and retraction]
  Reducer --> State
  Revoke[Revocation or expiry] --> Purge[Purge evidence and reject late results]
  Purge --> State
```

### 4. Final reasoning workflow

```mermaid
flowchart LR
  Speech[Untrusted current speech and bounded past evidence] --> Prompt[Compact definitions plus explicit uncertainty]
  Prompt --> LLM[One Gemini extraction call]
  LLM --> Schema[Strict schema and source validation]
  Schema --> State[Versioned corrected state]
  State --> Risk[Deterministic severity policy]
  Risk --> Event[Private evidence-backed intervention event]
  LLM --> Failure[Timeout or provider failure remains missing or degraded]
```

### 5. Experimental evaluation

```mermaid
flowchart TD
  Data[Versioned synthetic dev and sealed eval] --> Prefix[Whitelist prefix inputs without gold or future turns]
  Frozen[Frozen knowledge memory model schema and source] --> Prefix
  Prefix --> Semantic[Relaxed semantic mode]
  Prefix --> Deadline[Production-budget mode]
  Semantic --> Raw[Raw response and provenance archive]
  Deadline --> Raw
  Raw --> Review[Independent semantic adjudication]
  Raw --> Metrics[Availability grounding latency tokens and cost]
  Review --> Metrics
  Metrics --> Recommendation[Qualified research recommendation]
```

## Concise developer handoff

No application patch is promoted. Keep current runtime and policy as control. Review the validator suppression and stage/identity issues using the saved traces and tests, then request approval for a focused integration change. Compare any proposed prompt/guard fix on exhaustive independently reviewed prefix labels and legitimate counterparts before a fresh held-out evaluation. Keep diagnostics off by default and consent-gate every boundary. Do not add mandatory retrieval/summarizer/DeepAgent calls from this pilot.

Research-only adapters and harness are reusable; results are under results/, selected sources/config under [selection freeze](configs/selection_freeze.json), and reproduction commands in README.md. Source and data are preserved. Future priority: exhaustive annotation, repeated paired K0/K3 trials, continuous incremental replay with unprocessed-evidence recovery, and representative consented/safely sourced Vietnamese data. Physical validation remains the application developer's task.
