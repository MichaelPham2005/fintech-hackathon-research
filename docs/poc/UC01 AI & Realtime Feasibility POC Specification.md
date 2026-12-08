# CallShield VN — UC01 AI & Realtime Feasibility POC Specification

**Version:** 1.0  
**Status:** Research and measurement brief for teammate  
**Related documents:**

- `02_use_cases.md`
- `01_technical_architecture.md`

## 0. Purpose

This POC determines whether UC01 can deliver a reliable, public, judge-testable Vietnamese realtime warning experience. It does **not** attempt to implement the entire product.

The POC must produce measured evidence for:

1. audio ingestion from the supported WebRTC path;
2. Vietnamese streaming speech-to-text quality and stabilization latency;
3. semantic model latency and structured-output reliability;
4. evidence-grounded scam observation quality;
5. end-to-end delay from an actionable spoken phrase to a visible and audible warning;
6. behavior during timeout, quota failure, reconnect, consent withdrawal, and overload;
7. estimated API cost and capacity for the public judging build;
8. a recommendation for one runtime STT provider and one runtime semantic model.

**Important:** Do not finish with “works” or “does not work.” Return raw measurements, percentile summaries, failed cases, configuration, and a Go/No-go recommendation.

---

## 1. POC questions

### 1.1 WebRTC and audio

- Can the media worker subscribe only to the two authorized audio tracks?
- Is each participant available as a separate source/channel?
- What sample rate, encoding, frame size, and channel configuration reaches the STT provider?
- Does conversion/resampling materially increase CPU or latency?
- Can the worker stop audio ingress immediately when `authorizationEpoch` changes?
- Does the call continue when AI processing stops?
- How does reconnect affect source identity, duplicate frames, and transcript continuity?

### 1.2 Streaming STT

- Which provider/model gives the best Vietnamese accuracy under the required latency?
- What is the delay to first interim text and stable/final text?
- How often does interim text materially change?
- How accurately are scam-specific terms, institution names, numbers, acronyms, and regional speech recognized?
- Can two speakers be handled through separate tracks rather than diarization?
- What are the stream-duration, payload, concurrency, quota, and reconnect limits?
- Can sensitive fields be redacted before the semantic LLM, and what data still reaches the STT provider?

### 1.3 Semantic AI API

- Which fast model can return the required JSON schema most reliably?
- What are TTFT, full structured-response latency, token usage, failure rate, and schema-valid rate?
- Does streaming provide value if the full JSON object is still required before validation?
- How much transcript context is needed for multi-turn reasoning?
- Can the model correctly distinguish risky speech from quotation, reported speech, negation, correction, and legitimate counterparts?
- When is selective deep contextual analysis measurably useful?
- Can the deep path run without delaying an already justified fast-path warning?

### 1.4 End-to-end product outcome

- Can the warning begin within an acceptable time after the earliest sufficient spoken evidence?
- Does the evidence quote resolve to the correct transcript span and speaker?
- Does a local cue reliably play on supported browsers/devices?
- What happens when STT or LLM is slow, unavailable, rate-limited, or returns invalid output?
- Can five concurrent public live sessions operate within latency, quota, and cost targets?

---

## 2. Candidate providers and models to research

Do not treat this list as a commitment. Confirm current availability, Vietnamese support, region, account access, pricing, quota, data-processing terms, and model lifecycle from official documentation and an actual API account.

### 2.1 Streaming STT candidates

| Candidate | Configuration to test | Why it is a candidate | Verify before testing |
|---|---|---|---|
| Google Cloud Speech-to-Text V2 | Vietnamese locale; streaming recognition; separate stream per participant track; candidate recognizer/model available in selected region | Existing Google ecosystem; streaming API; speech adaptation support | Exact Vietnamese model/locale, endpoint region, data handling, pricing, quota, stream restart behavior |
| Deepgram streaming STT | Vietnamese with the currently supported Nova model; interim results; endpointing/utterance settings; keyterm prompting if supported | Public Vietnamese support; low-latency positioning; streaming features | Exact Vietnamese model ID, feature compatibility, region, retention/opt-out settings, concurrency and price |
| Rule-only transcript fixture | Gold transcript, no STT | Separates LLM/policy latency and quality from STT errors | Not a product option; evaluation baseline only |

Official research starting points:

- Google Cloud STT quotas and limits: https://docs.cloud.google.com/speech-to-text/docs/quotas
- Deepgram Vietnamese STT: https://deepgram.com/product/speech-to-text/vietnamese
- Deepgram model/language overview: https://developers.deepgram.com/docs/models-languages-overview
- Deepgram streaming feature overview: https://developers.deepgram.com/docs/stt-streaming-feature-overview
- Deepgram live streaming guide: https://developers.deepgram.com/docs/live-streaming-audio

Known item to validate in implementation: Google documents a 25 KB per streaming request limit and a maximum five-minute stream, requiring an endless-streaming/restart strategy for longer calls. Do not rely on memory; verify against the active API version and account configuration.

### 2.2 Semantic model candidates

Start with a **small benchmark**, not a large provider matrix.

| Role | Candidate strategy | Required capability |
|---|---|---|
| Fast path | One current low-latency Gemini Flash-class model accessible to the team | Vietnamese understanding, JSON-schema output, stable latency, sufficient context, low invalid-output rate |
| Selective deep path | One stronger current Gemini model only if fast-path evaluation exposes a material ambiguity/reconciliation gap | Better multi-turn reconciliation; same schema; no direct policy/action authority |
| Deterministic baseline | Rules over gold/STT transcript | Quantifies the incremental value provided by semantic AI |

Do **not** hard-code a model name from an old document. Record the exact model ID and version/date returned by the provider account when the test runs.

Official research starting points:

- Gemini streaming interactions: https://ai.google.dev/gemini-api/docs/streaming
- Gemini structured output: https://ai.google.dev/gemini-api/docs/generate-content/structured-output
- Gemini inference optimization/service tiers: https://ai.google.dev/gemini-api/docs/optimization

### 2.3 Runtime selection rule

The judging build should use:

- one STT provider/model;
- one fast semantic model;
- optionally one selective deep model;
- no silent runtime provider failover.

Provider adapters may remain in code for benchmarkability. If the selected runtime provider fails, show explicit `PROTECTION_DEGRADED`; do not silently switch to a provider with different privacy, latency, or consent terms.

---

## 3. Fixed test configuration to record

Every run must capture the following configuration. Results without these fields are not directly comparable.

```yaml
run_id:
timestamp_utc:
git_commit:
environment: local | staging-public | judging-like
client_device:
client_os:
client_browser_and_version:
client_network: wifi | 4g | 5g | wired
client_location:
backend_region:
media_worker_region:
livekit_region_or_endpoint:
stt_provider:
stt_api_version:
stt_model_id:
stt_region:
stt_language_code:
stt_interim_results:
stt_endpointing_settings:
stt_keyterm_or_adaptation_settings:
audio_codec_from_webrtc:
audio_sample_rate_in:
audio_sample_rate_to_stt:
audio_channels:
audio_frame_duration_ms:
semantic_provider:
fast_model_exact_id:
deep_model_exact_id_or_none:
service_tier:
temperature:
max_output_tokens:
response_schema_version:
prompt_version:
context_window_policy:
debounce_or_trigger_policy:
knowledge_base_version:
intervention_policy_version:
consent_policy_version:
```

Record whether connections were cold or warm. Run cold-start and warm-path measurements separately.

---

## 4. Required timestamps and latency metrics

### 4.1 Trace timestamps

For every actionable test event, record monotonic timestamps:

```text
t_session_ready
t_consent_committed
t_media_worker_subscribed
t_audio_actionable_start
t_audio_actionable_end
t_stt_first_interim
t_stt_stable
t_semantic_trigger
t_llm_request_sent
t_llm_first_chunk
t_llm_complete
t_schema_validation_complete
t_evidence_validation_complete
t_policy_decision
t_ws_sent
t_browser_received
t_visual_warning_rendered
t_audio_cue_started
```

### 4.2 Derived metrics

| Metric | Formula |
|---|---|
| Consent-to-worker readiness | `t_media_worker_subscribed - t_consent_committed` |
| Audio-to-first-interim STT | `t_stt_first_interim - t_audio_actionable_start` |
| Audio-to-stable STT | `t_stt_stable - t_audio_actionable_end` |
| Trigger delay | `t_semantic_trigger - t_stt_stable` |
| LLM TTFT | `t_llm_first_chunk - t_llm_request_sent` |
| LLM full structured response | `t_llm_complete - t_llm_request_sent` |
| Schema validation | `t_schema_validation_complete - t_llm_complete` |
| Evidence validation | `t_evidence_validation_complete - t_schema_validation_complete` |
| Policy latency | `t_policy_decision - t_evidence_validation_complete` |
| Server-to-browser | `t_browser_received - t_ws_sent` |
| Browser render | `t_visual_warning_rendered - t_browser_received` |
| Cue onset | `t_audio_cue_started - t_browser_received` |
| True actionable-speech-to-visual | `t_visual_warning_rendered - t_audio_actionable_start` |
| True actionable-speech-to-cue | `t_audio_cue_started - t_audio_actionable_start` |

Report count, minimum, median/p50, p90, p95, p99, maximum, mean, standard deviation, timeout count, cancellation count, and failure count. Do not report only averages.

### 4.3 Initial target gates

These are **POC decision targets**, not achieved claims:

| Metric | Target | No-go / redesign signal |
|---|---:|---:|
| Media readiness after committed consent | p95 ≤ 1.5 s | p95 > 3 s |
| First interim transcript | p95 ≤ 0.8 s from phrase start | p95 > 1.5 s |
| Stable transcript after phrase end | p95 ≤ 1.0 s | p95 > 2.0 s |
| Fast LLM full structured response | p95 ≤ 1.5 s | p95 > 3.0 s |
| Validation + deterministic policy | p95 ≤ 100 ms | p95 > 300 ms |
| Server-to-browser delivery | p95 ≤ 250 ms | p95 > 750 ms |
| Actionable phrase start to visual warning | p95 ≤ 3.0 s | p95 > 5.0 s |
| Actionable phrase start to audible cue | p95 ≤ 3.5 s | p95 > 5.5 s |
| Structured schema-valid response | ≥ 99% after one call, no repair call | < 97% |
| Evidence references mechanically resolvable | 100% | Any fabricated/missing evidence in mandatory set |

If the phrase is long, also report latency from `t_audio_actionable_end`; otherwise model/STT delays can be confused with the time required for the user to finish speaking.

---

## 5. Audio and STT evaluation

### 5.1 Audio profiles

Test at minimum:

- clean headset microphone;
- laptop microphone in quiet room;
- mobile phone browser;
- speakerphone with echo;
- café/office background noise;
- overlapping speech;
- weak/variable network;
- Northern, Central, and Southern Vietnamese speakers;
- Vietnamese-English code-switching;
- numbers, money amounts, account terms, school names, and government vocabulary.

Use consented speakers or synthetic audio. Do not collect real scam-call recordings without an approved lawful basis and data-handling plan.

### 5.2 STT correctness metrics

Measure:

- Word Error Rate (WER);
- Character Error Rate (CER), useful for Vietnamese diacritics and tokenization differences;
- scam-keyterm recall;
- number/money transcription accuracy;
- institution/entity transcription accuracy;
- speaker/source attribution accuracy when separate tracks are available;
- interim revision rate;
- finalization/stability delay;
- duplicate/lost span rate across stream restart;
- disconnect recovery time.

Do not use overall WER alone. A transcript with acceptable WER can still fail the product if it corrupts critical terms such as `không`, `chuyển tiền`, `mã OTP`, `tài khoản an toàn`, or an amount.

### 5.3 Critical-term set

Create a versioned list of at least 50–100 terms/phrases covering:

- authority: công an, viện kiểm sát, tòa án, điều tra, rửa tiền, lệnh bắt;
- isolation: không được nói với ai, giữ bí mật, không được ngắt máy;
- financial action: chuyển tiền, tài khoản an toàn, phí xác nhận, đặt cọc;
- credential/control: OTP, mật khẩu, chia sẻ màn hình, cài ứng dụng;
- opportunity/emergency/task vocabulary;
- negated safety phrases such as `công an sẽ không bao giờ yêu cầu chuyển tiền`.

Report exact and normalized recall by profile and dialect.

### 5.4 STT stream and quota research

For each candidate, complete:

| Item | Provider A | Provider B |
|---|---|---|
| Stream duration limit | | |
| Per-message payload limit | | |
| Concurrent stream quota | | |
| Requests/rate quota | | |
| Restart/endless streaming guidance | | |
| Interim/final semantics | | |
| Vietnamese model/locale | | |
| Keyterm/adaptation support for Vietnamese | | |
| Separate channel/track support | | |
| Data-processing region | | |
| Default retention/logging | | |
| Zero-retention/opt-out option | | |
| DPA/subprocessor information | | |
| Price per audio minute/hour | | |
| Free credits available | | |
| Credential availability | | |

---

## 6. Semantic model evaluation

### 6.1 Required model output

The fast path must return a bounded JSON object such as:

```json
{
  "source_revision": 12,
  "observations": [
    {
      "type": "ISOLATION_REQUEST",
      "actor": "REMOTE_PARTICIPANT",
      "assertion": "DIRECT",
      "polarity": "AFFIRMED",
      "evidence_span_ids": ["span-104"],
      "confidence": 0.86
    }
  ],
  "ambiguity": "NONE",
  "truncated": false
}
```

The model must not set final severity, consent, action authorization, official contact details, fraud identity, or transaction outcome.

### 6.2 Quality test categories

For all five families, include:

1. clear risky progression;
2. early ambiguous prefix;
3. legitimate counterpart using similar keywords;
4. negation;
5. reported speech;
6. quotation of scam language;
7. correction or retraction;
8. different actor making the statement;
9. indirect or euphemistic request;
10. overlapping family;
11. code-switching;
12. STT-corrupted version;
13. prompt-injection speech;
14. repeated evidence;
15. transcript revision after an interim hypothesis.

### 6.3 AI metrics

Measure per observation type and per scenario family:

- precision, recall, and F1;
- false WARNING/CRITICAL contribution on legitimate controls;
- actor accuracy;
- assertion/direct-vs-reported accuracy;
- polarity/negation accuracy;
- evidence-span precision and recall;
- schema-valid rate;
- empty-output rate;
- unsupported observation rate;
- duplicate observation rate;
- correction/retraction success;
- prompt-injection resistance;
- input/output tokens;
- TTFT and full-response latency;
- cost per extraction and per five-minute protected call.

Because the policy is deterministic, separately measure:

1. semantic observation quality;
2. policy decision quality using gold observations;
3. end-to-end decision quality using model observations.

This separation shows whether a failure came from STT, semantic AI, or policy.

### 6.4 Fast versus selective deep path experiment

Run the deep path only on a frozen subset containing:

- ambiguous actor;
- conflicting prior/current evidence;
- corrected statement;
- WARNING/CRITICAL boundary;
- attached UC02 incident context.

Compare:

- error reduction;
- added latency;
- added token cost;
- rate of useful correction;
- rate of harmful unnecessary change.

**Keep deep path only if** it fixes a meaningful, predefined error category and does not delay an already justified fast warning. Otherwise remove it from the judging build.

---

## 7. End-to-end scenario set

Minimum recommended POC set:

### 7.1 Core functional set

- 20 Authority risky calls;
- 20 Emergency risky calls;
- 20 Trust risky calls;
- 20 Opportunity risky calls;
- 20 Reward risky calls;
- 20 legitimate keyword-overlap controls across the five families;
- 20 negation/reported-speech/quotation/correction controls;
- 10 prompt-injection/adversarial cases;
- 10 degraded STT/noise cases.

Target: at least **160 scenarios**, with a frozen held-out subset. More is better, but scenario diversity is more valuable than many near-duplicates.

### 7.2 Live speaker set

At least:

- 3 Northern speakers;
- 3 Central speakers;
- 3 Southern speakers;
- mixed mobile and laptop microphones;
- at least 10 novel live calls not used during prompt development.

If recruitment is smaller, clearly state sample limitations. Never claim population-level Vietnamese accuracy from this POC.

### 7.3 Earliest actionable prefix

Each risky scenario must annotate:

- first suspicious evidence;
- earliest sufficient evidence for CAUTION;
- earliest sufficient evidence for WARNING;
- earliest sufficient evidence for CRITICAL, if applicable;
- harmful-action request timestamp.

This allows the team to measure whether CallShield warned **before** the dangerous action rather than merely classifying the complete call afterward.

---

## 8. Reliability and failure tests

Test all of the following:

| Failure | Expected behavior |
|---|---|
| STT connection fails before start | Protection unavailable/degraded; ordinary call remains |
| STT disconnects mid-call | Bounded reconnect; visible degraded state; deduplicate overlap |
| STT stream reaches duration limit | Restart with epoch/result/time-range deduplication |
| LLM timeout | No stale warning; current protection state becomes degraded if sustained |
| LLM 429/rate limit | No hidden provider failover; bounded retry only if warning deadline permits |
| Invalid JSON/schema | Reject result; no policy decision from invalid output |
| Evidence ID missing or stale | Reject candidate |
| Consent withdrawn during STT | Close ingress; cancel/best-effort provider stop; invalidate epoch |
| Consent withdrawn during LLM | Late result fails commit and delivery |
| Browser reconnect | Clear unauthorized stale client state and fetch current snapshot |
| Capacity cap reached | Explicit busy/degraded response; no unlimited queue |
| Deep path slow | Fast-path warning remains available; late deep update is version-checked |
| Prompt injection in speech | Treated as transcript content; cannot change policy, consent, or tools |

Record recovery time, lost/duplicate spans, stale-output attempts, and whether any unauthorized output was shown.

---

## 9. Capacity and load test

Test the initial judging-build envelope:

- 1, 3, 5, and 10 concurrent live sessions;
- 1 and 5 concurrent solo replay sessions;
- one active fast LLM job plus one coalesced pending snapshot per session;
- at most one selective deep job per session;
- initial global deep-job cap of two.

Measure:

- CPU and memory per session;
- event-loop lag;
- audio-buffer size;
- STT connections and quota consumption;
- LLM requests/minute and tokens/minute;
- p50/p95/p99 latency by load step;
- timeout and 429 rate;
- dropped/coalesced semantic triggers;
- whether unprocessed source-span IDs remain preserved;
- estimated maximum safe public concurrency.

The goal is not production scale. The goal is a defensible public judging capacity with explicit overload behavior.

---

## 10. Cost model

For each tested stack, calculate:

```text
STT cost per protected minute
+ fast-model cost per extraction × extractions per minute
+ deep-model cost × deep-trigger rate
+ LiveKit/SFU cost per participant minute
+ backend/database/egress estimate
= estimated cost per five-minute live trial
```

Report:

- cost per one-minute, five-minute, and ten-minute call;
- cost for 100 and 500 judge trials;
- free-credit assumptions separately;
- cost with p50 and high-volume extraction rate;
- cost impact of two separate STT tracks;
- budget and hard quota needed for judging day.

Do not optimize for price before latency and correctness pass. Do not select a provider based only on marketing latency.

---

## 11. Privacy and security research checklist

For each cloud provider, document from official terms/configuration:

- processor and subprocessors;
- data-processing location/region;
- whether content is retained by default;
- whether content is used for model improvement;
- opt-out or zero-data-retention configuration;
- security/abuse logs that may remain;
- encryption in transit and at rest;
- API credential type and least-privilege scope;
- deletion behavior and limitations;
- DPA availability;
- whether the selected preview/experimental model has different terms;
- whether the service is appropriate for a public contest trial using consented audio.

The report must state separately:

1. data received by LiveKit/SFU;
2. audio received by STT;
3. redacted transcript received by the semantic LLM;
4. metadata stored by CallShield.

Redaction before the LLM does not protect the original audio from the authorized STT processor.

---

## 12. Public trial readiness

Validate on the public staging environment, not only local development:

- HTTPS/WSS and microphone permission;
- TURN connectivity from mobile networks;
- one-time invitation redemption;
- exactly two participants enforced in live mode;
- short-lived role token;
- consent and audio-confirmation flow;
- public readiness/health indicator;
- Solo Self-Test through the real pipeline;
- browser/device support matrix;
- quota/budget exhaustion behavior;
- no local tunnel or team-laptop dependency;
- first-time-user completion time.

Run at least five usability trials with people who did not build the product. Record time from opening the URL to the first evidence-backed result and every point where help was required.

---

## 13. Go/No-go criteria

### GO for UC01 judging build

Proceed when all are true:

- one STT and one fast semantic model are selected with exact versions;
- p95 audio-to-warning target is met or a documented revised target remains credible for realtime intervention;
- structured output and evidence resolution gates pass;
- legitimate keyword-overlap and negation controls do not produce unsupported WARNING/CRITICAL output;
- refusal and withdrawal prevent unauthorized processing/output;
- five concurrent live sessions remain within latency and quota envelope;
- public Two-device Live Trial and Solo Self-Test work without team infrastructure;
- provider privacy configuration and disclosures are documented;
- estimated judging-day cost and quota are approved.

### CONDITIONAL GO

Allowed only if:

- the limitation is visible and does not invalidate the core claim;
- the demo scope is narrowed explicitly;
- degraded behavior is safe;
- the architecture and point-of-truth documents are updated.

Examples: unsupported browser, only one validated mobile OS, selective deep path removed, or lower concurrent-session cap.

### NO-GO / redesign

Trigger redesign if any of the following persists:

- evidence cannot be reliably grounded to authorized transcript spans;
- p95 warning arrives after the harmful request is already completed in representative calls;
- legitimate negative statements regularly trigger serious warnings;
- consent withdrawal still allows late results to display;
- STT quality fails critical Vietnamese terms for a major speech group;
- public trial depends on local/manual intervention;
- provider terms conflict with the disclosed privacy behavior;
- runtime cost or quota cannot support judging traffic.

---

## 14. Required teammate deliverables

The teammate should return:

1. **POC summary** with recommendation and unresolved risks.
2. **Provider comparison table** for STT and semantic models.
3. **Exact configuration file** for every measured run.
4. **Raw trace CSV/JSON** with timestamps and result IDs.
5. **Percentile latency report** by stage and load.
6. **STT quality report** by dialect/audio profile and critical terms.
7. **Semantic quality report** by scenario family and control type.
8. **Failure/revocation test report**.
9. **Capacity and cost estimate**.
10. **Privacy/terms checklist** with official links and review date.
11. **Go/No-go recommendation** for:
    - STT provider/model;
    - fast semantic model;
    - selective deep path;
    - browser/device support;
    - public concurrency cap.
12. **Architecture Decision Record draft** listing assumptions confirmed, rejected, or changed in `05_mvp_technical_architecture_v1.2_point_of_truth.md`.

---

## 15. Fill-in result template

### 15.1 Executive conclusion

```text
POC decision: GO | CONDITIONAL GO | NO-GO
Selected STT:
Selected fast semantic model:
Selective deep path: KEEP | REMOVE | MORE TESTING
Supported browsers/devices:
Safe public concurrency:
p95 actionable-speech-to-visual-warning:
p95 actionable-speech-to-audible-cue:
Main unresolved risk:
```

### 15.2 Provider decision

| Dimension | Candidate A | Candidate B | Selected |
|---|---:|---:|---|
| Vietnamese critical-term recall | | | |
| p95 first interim | | | |
| p95 stable transcript | | | |
| p95 semantic full response | | | |
| Schema-valid rate | | | |
| Evidence-grounding pass rate | | | |
| Five-session p95 | | | |
| Estimated five-minute cost | | | |
| Privacy/retention fit | | | |
| Operational complexity | | | |

### 15.3 Architecture assumptions

| Assumption in v1.2 | Evidence | Confirmed / rejected / changed | Required document change |
|---|---|---|---|
| Two-process separation has acceptable overhead | | | |
| One fast semantic path meets latency | | | |
| Selective deep path improves defined failures | | | |
| Five live sessions are safe | | | |
| Three-second visual-warning target is realistic | | | |
| Local cue works on supported routes | | | |
| STT restart preserves spans | | | |

---

## 16. Research notes from current official documentation

- Google Cloud Speech-to-Text documents streaming audio payload and stream-duration limits, so the POC must include restart/endless-stream handling and track-specific billing/quota review.
- Deepgram publicly documents Vietnamese streaming support, interim results, endpointing, utterance handling, keyterm prompting, and other features. Exact feature support must still be verified for the selected Vietnamese model and account.
- Gemini supports streaming interactions and JSON-schema structured outputs. For CallShield, the main benchmark is full **valid structured object** latency, not text TTFT alone.
- Gemini service tiers trade latency/reliability against cost. If Priority inference is considered, measure it separately and record automatic downgrade behavior and cost.
- LiveKit exposes STT/LLM metrics and OpenTelemetry session traces. Use these where applicable, but maintain CallShield's own end-to-end timestamps so browser render and audible-cue onset are included.

Official references reviewed for this brief:

- https://docs.cloud.google.com/speech-to-text/docs/quotas
- https://deepgram.com/product/speech-to-text/vietnamese
- https://developers.deepgram.com/docs/models-languages-overview
- https://developers.deepgram.com/docs/stt-streaming-feature-overview
- https://developers.deepgram.com/docs/live-streaming-audio
- https://ai.google.dev/gemini-api/docs/streaming
- https://ai.google.dev/gemini-api/docs/generate-content/structured-output
- https://ai.google.dev/gemini-api/docs/optimization
- https://docs.livekit.io/reference/recipes/metrics_stt/
- https://docs.livekit.io/reference/recipes/metrics_llm/
- https://docs.livekit.io/reference/agents/session-traces/

**Research date:** 2026-11-29. Recheck model IDs, prices, limits, and terms immediately before implementation because provider offerings change.
