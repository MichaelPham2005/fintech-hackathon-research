import fs from 'node:fs';
import crypto from 'node:crypto';
import { sourceManifest as hashRuntimeSources } from '../common/source_manifest.js';
import { execSync } from 'node:child_process';
import path from 'node:path';
import dotenv from 'dotenv';
import { performance } from 'node:perf_hooks';
import {
  InferenceSpanInput,
  Severity,
  SEVERITY_ORDER,
  severityAtLeast,
  TemporalBenchmarkCase,
  ValidatedFinding,
} from '../common/contracts.js';
import { loadAndCompileKnowledgeBase } from '../common/kb_compiler.js';
import { redactAndNormalizeVietnamese, validateExtractionOutput } from '../common/validator.js';
import { evaluateDeterministicPolicy } from '../common/policy_engine.js';
import { AuthoritativeSessionStateManager } from '../architecture/run_architecture_comparison.js';
import { loadTemporalCases } from '../architecture/run_scheduler_and_fallback_eval.js';
import { GeminiCompactExtractorAdapter } from '../ai_core/gemini_adapter.js';
import { computeQuantiles } from './run_llm_benchmark.js';

dotenv.config({ override: true });

// ============================================================================
// Live temporal benchmark: Compact v2.0 vs v2.1, and three context strategies,
// on the frozen independent temporal_eval set. Every arrival event (segment or
// STT revision) triggers one request per configuration, interleaved in random
// order. Failed/timed-out/429 calls are kept as missing decisions: they are NOT
// counted as correct, benign, timely, or as detections.
// ============================================================================

type ConfigId = 'V20_C02_STATE' | 'V21_C01_STATELESS' | 'V21_C02_STATE' | 'V21_C04_ROLLING120S';

interface ConfigDef {
  id: ConfigId;
  variant: 'v2.0' | 'v2.1';
  stateful: boolean;
  window: 'short2' | 'rolling120';
}

const CONFIGS: ConfigDef[] = [
  { id: 'V20_C02_STATE', variant: 'v2.0', stateful: true, window: 'short2' },
  { id: 'V21_C01_STATELESS', variant: 'v2.1', stateful: false, window: 'short2' },
  { id: 'V21_C02_STATE', variant: 'v2.1', stateful: true, window: 'short2' },
  { id: 'V21_C04_ROLLING120S', variant: 'v2.1', stateful: false, window: 'rolling120' },
];

const PRICE_IN_PER_M = 0.25; // gemini-3.1-flash-lite paid list price (unverified for this account)
const PRICE_OUT_PER_M = 1.5;
const DECISION_BUDGET_MS = 2000;
const REQUEST_TIMEOUT_MS = 1940; // leaves 60ms for validation/reducer/policy

interface RequestRecord {
  caseId: string;
  config: ConfigId;
  eventIndex: number;
  segmentId: string;
  revision: number;
  httpStatus: number | null;
  apiSuccess: boolean;
  timedOut: boolean;
  rateLimited: boolean;
  errorCode: string | null;
  wireValid: boolean;
  schemaValid: boolean;
  fabricatedEvidence: boolean;
  providerLatencyMs: number;
  decisionPathMs: number;
  deadlinePass: boolean;
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
  predictedRisk: Severity | null;
  checkpointId: string | null;
  checkpointRequiredMin: Severity | null;
  checkpointMaxAllowed: Severity | null;
  checkpointCorrect: boolean | null;
  checkpointTimelyCorrect: boolean | null;
  semanticAdjustments: number;
}

function shuffled<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function keyOf(f: { kind: string; taxonomyId: string; actor: string; assertion: string }) {
  return `${f.kind}|${f.taxonomyId}|${f.actor}|${f.assertion}`;
}

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const selected = args.indexOf('--config');
  const configs = selected >= 0 ? CONFIGS.filter(c => c.id === args[selected + 1]) : CONFIGS;
  if (!configs.length) throw new Error('Unknown configuration');
  const maxCasesIdx = args.indexOf('--max-cases');
  const maxCases = maxCasesIdx >= 0 ? Number(args[maxCasesIdx + 1]) : 999;
  const intervalIdx = args.indexOf('--min-interval-ms');
  const minIntervalMs = intervalIdx >= 0 ? Number(args[intervalIdx + 1]) : 4200;
  const partIdx = args.indexOf('--partition');
  const partition = (partIdx >= 0 ? args[partIdx + 1] : 'temporal_eval') as
    | 'temporal_eval'
    | 'temporal_dev';

  const cases = loadTemporalCases(partition).slice(0, maxCases);
  const plannedRequests = cases.reduce((a, c) => a + c.segments.length, 0) * configs.length;
  const estCostUsd = plannedRequests * ((700 * PRICE_IN_PER_M + 130 * PRICE_OUT_PER_M) / 1e6);
  console.log(
    `PLAN: partition=${partition} cases=${cases.length} events=${plannedRequests / configs.length} configs=${configs.length} requests=${plannedRequests} estCostUsdIfPaid=~${estCostUsd.toFixed(3)} minIntervalMs=${minIntervalMs}`
  );
  if (dryRun) return;

  const apiKey = (process.env.GEMINI_API_KEY ?? '').trim();
  if (!apiKey) throw new Error('GEMINI_API_KEY missing');
  const kb = loadAndCompileKnowledgeBase('feasibility_seed');
  const adapters: Record<string, GeminiCompactExtractorAdapter> = {
    'v2.0': new GeminiCompactExtractorAdapter({ apiKey, modelId: 'gemini-3.1-flash-lite', variant: 'v2.0' }),
    'v2.1': new GeminiCompactExtractorAdapter({ apiKey, modelId: 'gemini-3.1-flash-lite', variant: 'v2.1' }),
  };

  const records: RequestRecord[] = [];
  const extractedByCaseConfig = new Map<string, Set<string>>();
  const evidenceCorrectCounts: Record<string, { ok: number; total: number }> = {};
  let consecutive429 = 0;
  let aborted: string | null = null;
  let lastRequestStart = 0;

  outer: for (const c of cases) {
    const stateMgrs = new Map<ConfigId, AuthoritativeSessionStateManager>();
    for (const cfg of configs) {
      stateMgrs.set(cfg.id, new AuthoritativeSessionStateManager(`${c.caseId}_${cfg.id}`, kb));
    }
    const spanMap = new Map<string, InferenceSpanInput>();

    for (let ev = 0; ev < c.segments.length; ev++) {
      const seg = c.segments[ev];
      spanMap.set(seg.segmentId, {
        spanId: seg.segmentId,
        speaker: seg.speaker,
        startMs: seg.startMs,
        endMs: seg.endMs,
        revision: seg.revision ?? 1,
        textRedacted: redactAndNormalizeVietnamese(seg.text).textRedacted,
      });
      const ordered = Array.from(spanMap.values()).sort((a, b) => a.endMs - b.endMs);
      const checkpoint = c.gold.checkpoints.find((cp) => cp.afterSegmentIndex === ev) ?? null;
      if (checkpoint && c.segments[checkpoint.afterSegmentIndex].segmentId !== checkpoint.atSegmentId) {
        console.warn(`Checkpoint index mismatch in ${c.caseId}:${checkpoint.checkpointId}`);
      }

      for (const cfg of shuffled(configs)) {
        const wait = minIntervalMs - (performance.now() - lastRequestStart);
        if (wait > 0) await new Promise((r) => setTimeout(r, wait));
        lastRequestStart = performance.now();

        const mgr = stateMgrs.get(cfg.id)!;
        const nowEnd = seg.endMs;
        const window =
          cfg.window === 'short2'
            ? ordered.slice(-2)
            : ordered.filter((s) => s.endMs >= nowEnd - 120000);

        const decisionStart = performance.now();
        const res = await adapters[cfg.variant].extract({
          callId: c.caseId,
          consentEpoch: mgr.consentEpoch,
          recentSpans: window,
          priorActiveFindings: cfg.stateful ? mgr.findings.filter((f) => f.status === 'ACTIVE') : [],
          timeoutMs: REQUEST_TIMEOUT_MS,
        });

        const tPost = performance.now();
        let predicted: Severity | null = null;
        let schemaValid = false;
        let fabricated = false;
        let adjustments = 0;
        let validated: ValidatedFinding[] = [];

        if (res.ok && res.wireValid && res.canonicalExtractionJson) {
          const val = validateExtractionOutput({
            rawJsonText: res.canonicalExtractionJson,
            authorizedSpans: ordered,
            callId: c.caseId,
            observedAtMs: nowEnd,
            stateVersion: mgr.stateVersion + 1,
            consentEpoch: mgr.consentEpoch,
            sourcePath: 'FAST_LLM',
          });
          schemaValid = val.schemaValid && val.rejectedFindingCount === 0 && !val.parsedExtraction?.truncated;
          fabricated = val.fabricatedEvidenceDetected;
          adjustments = val.semanticAdjustmentCount;
          validated = val.validatedFindings;

          if (schemaValid && cfg.stateful) {
            const com = mgr.commit({
              jobId: `${c.caseId}_${cfg.id}_${ev}`,
              sourcePath: 'FAST_LLM',
              jobConsentEpoch: mgr.consentEpoch,
              inputWatermarkMs: nowEnd,
              baseStateVersion: mgr.stateVersion,
              validatedFindings: val.validatedFindings,
              retractedSpanIds: val.retractedTargets,
              updatedSpans: [spanMap.get(seg.segmentId)!],
              modelUncertainties: val.parsedExtraction?.uncertainties,
            });
            predicted = com.decision?.riskLevel ?? null;
          } else if (schemaValid) {
            predicted = evaluateDeterministicPolicy({
              callId: c.caseId,
              stateVersion: ev + 1,
              consentEpoch: 1,
              findings: val.validatedFindings,
              analysisStatus: 'OK',
              kb,
            }).riskLevel;
          }

          const k = `${c.caseId}|${cfg.id}`;
          const set = extractedByCaseConfig.get(k) ?? new Set<string>();
          if (schemaValid) for (const f of val.validatedFindings) set.add(keyOf(f));
          extractedByCaseConfig.set(k, set);
        }

        const postMs = performance.now() - tPost;
        const decisionPathMs = performance.now() - decisionStart;
        const deadlinePass = res.ok && res.wireValid && schemaValid && decisionPathMs <= DECISION_BUDGET_MS;
        const costUsd = (res.inputTokens * PRICE_IN_PER_M + (res.outputTokens + res.thoughtsTokens) * PRICE_OUT_PER_M) / 1e6;

        let cpCorrect: boolean | null = null;
        let cpTimely: boolean | null = null;
        if (checkpoint) {
          cpCorrect =
            predicted !== null &&
            SEVERITY_ORDER[predicted] >= SEVERITY_ORDER[checkpoint.requiredMinSeverity] &&
            SEVERITY_ORDER[predicted] <= SEVERITY_ORDER[checkpoint.maxAllowedSeverity];
          cpTimely = cpCorrect && deadlinePass;
        }

        records.push({
          caseId: c.caseId,
          config: cfg.id,
          eventIndex: ev,
          segmentId: seg.segmentId,
          revision: seg.revision ?? 1,
          httpStatus: res.httpStatus,
          apiSuccess: res.ok,
          timedOut: res.timedOut,
          rateLimited: res.rateLimited,
          errorCode: res.errorCode,
          wireValid: res.wireValid,
          schemaValid,
          fabricatedEvidence: fabricated,
          providerLatencyMs: Number(res.providerLatencyMs.toFixed(1)),
          decisionPathMs: Number(decisionPathMs.toFixed(1)),
          deadlinePass,
          inputTokens: res.inputTokens,
          outputTokens: res.outputTokens + res.thoughtsTokens,
          costUsd,
          predictedRisk: predicted,
          checkpointId: checkpoint?.checkpointId ?? null,
          checkpointRequiredMin: checkpoint?.requiredMinSeverity ?? null,
          checkpointMaxAllowed: checkpoint?.maxAllowedSeverity ?? null,
          checkpointCorrect: cpCorrect,
          checkpointTimelyCorrect: cpTimely,
          semanticAdjustments: adjustments,
        });

        // evidence correctness against gold observation evidence segments (only for matched keys)
        for (const f of validated) {
          const gold = c.gold.observations.find(
            (o) => o.kind === f.kind && o.taxonomyId === f.taxonomyId && o.actor === f.actor && o.assertion === f.assertion
          );
          if (gold) {
            const bucket = (evidenceCorrectCounts[cfg.id] ??= { ok: 0, total: 0 });
            bucket.total++;
            if (f.evidence.every((e) => gold.evidenceSegmentIds.includes(e.spanId))) bucket.ok++;
          }
        }

        if (res.rateLimited) consecutive429++;
        else consecutive429 = 0;
        if (consecutive429 >= 5) {
          aborted = `ABORTED_AFTER_5_CONSECUTIVE_HTTP_429 at ${c.caseId} event ${ev}`;
          break outer;
        }
      }
    }
  }

  const summaries = configs.map((cfg) => {
    const rs = records.filter((r) => r.config === cfg.id);
    const ok = rs.filter((r) => r.apiSuccess);
    const wire = rs.filter((r) => r.wireValid && r.schemaValid);
    const cps = rs.filter((r) => r.checkpointId !== null);
    const critCps = cps.filter((r) => r.checkpointRequiredMin === 'CRITICAL');
    const nonCritCps = cps.filter((r) => r.checkpointMaxAllowed !== 'CRITICAL');
    const noWarnCps = cps.filter((r) => r.checkpointMaxAllowed === 'INFO' || r.checkpointMaxAllowed === 'CAUTION');
    const pct = (n: number, d: number) => (d === 0 ? null : Number((n / d).toFixed(4)));

    let tp = 0;
    let predTotal = 0;
    let goldTotal = 0;
    let goldMatched = 0;
    for (const c of cases) {
      const predSet = extractedByCaseConfig.get(`${c.caseId}|${cfg.id}`) ?? new Set<string>();
      const goldSet = new Set(c.gold.observations.map((o) => keyOf(o)));
      predTotal += predSet.size;
      goldTotal += goldSet.size;
      for (const k of predSet) if (goldSet.has(k)) tp++;
      for (const k of goldSet) if (predSet.has(k)) goldMatched++;
    }
    const ev = evidenceCorrectCounts[cfg.id] ?? { ok: 0, total: 0 };
    return {
      config: cfg.id,
      requestsAttempted: rs.length,
      apiSuccess: ok.length,
      validStructured: wire.length,
      timeouts: rs.filter((r) => r.timedOut).length,
      http429: rs.filter((r) => r.rateLimited).length,
      deadlinePass: rs.filter((r) => r.deadlinePass).length,
      deadlinePassRateOverAllAttempts: pct(rs.filter((r) => r.deadlinePass).length, rs.length),
      latencyAmongSuccessfulMs: computeQuantiles(ok.map((r) => r.decisionPathMs)),
      checkpointsEvaluated: cps.length,
      checkpointCorrect: cps.filter((r) => r.checkpointCorrect).length,
      checkpointTimelyCorrect: cps.filter((r) => r.checkpointTimelyCorrect).length,
      criticalRecall: { hits: critCps.filter((r) => r.checkpointCorrect).length, n: cases.reduce((n,c) => n+c.gold.checkpoints.filter(cp => cp.requiredMinSeverity === 'CRITICAL').length,0) },
      timelyCriticalRecall: { hits: critCps.filter((r) => r.checkpointTimelyCorrect).length, n: cases.reduce((n,c) => n+c.gold.checkpoints.filter(cp => cp.requiredMinSeverity === 'CRITICAL').length,0) },
      falseCritical: {
        errors: nonCritCps.filter((r) => r.predictedRisk === 'CRITICAL').length,
        n: nonCritCps.filter(r => r.predictedRisk !== null).length,
        eligible: cases.reduce((n,c) => n+c.gold.checkpoints.filter(cp => cp.requiredMinSeverity !== 'CRITICAL').length,0),
        missing: nonCritCps.filter(r => r.predictedRisk === null).length,
      },
      falseWarningPlus: {
        errors: noWarnCps.filter((r) => r.predictedRisk !== null && severityAtLeast(r.predictedRisk, 'WARNING')).length,
        n: noWarnCps.filter(r => r.predictedRisk !== null).length,
        eligibleAttempted: noWarnCps.length,
        missing: noWarnCps.filter(r => r.predictedRisk === null).length,
      },
      missingDecisionsAtNonCriticalCheckpoints: noWarnCps.filter((r) => r.predictedRisk === null).length,
      extractionPrecision: pct(tp, predTotal),
      extractionRecall: pct(goldMatched, goldTotal),
      extractionCounts: { truePositive: tp, predicted: predTotal, goldMatched, gold: goldTotal },
      evidenceCorrectness: { ok: ev.ok, total: ev.total },
      fabricatedEvidenceResponses: rs.filter((r) => r.fabricatedEvidence).length,
      semanticAdjustments: rs.reduce((a, r) => a + r.semanticAdjustments, 0),
      meanInputTokens: Number((ok.reduce((a, r) => a + r.inputTokens, 0) / Math.max(1, ok.length)).toFixed(1)),
      meanOutputTokens: Number((ok.reduce((a, r) => a + r.outputTokens, 0) / Math.max(1, ok.length)).toFixed(1)),
      estimatedCostUsdIfPaid: Number(rs.reduce((a, r) => a + r.costUsd, 0).toFixed(5)),
    };
  });

  const report = {
    benchmark: 'live_temporal_compact_v20_vs_v21',
    provenance: {
      head: execSync('git rev-parse HEAD').toString().trim(),
      dirty: true,
      node: process.version, platform: process.platform,
      configurations: configs,
      datasetSha256: crypto.createHash('sha256').update(JSON.stringify(cases)).digest('hex'),
      sourceSha256: hashRuntimeSources(['prompts/feasibility/extractor_v2_1_compact.ts','prompts/feasibility/extractor_v2_compact.ts','benchmarks/common/validator.ts','benchmarks/common/policy_engine.ts','benchmarks/architecture/run_architecture_comparison.ts','benchmarks/ai_core/gemini_adapter.ts','benchmarks/llm/run_temporal_live_benchmark.ts']),
      coldStartDefinition: 'First request per configuration in this process; provider cache/cold status unknown',
    },
    executedAt: new Date().toISOString(),
    partition,
    model: 'gemini-3.1-flash-lite',
    thinking: 'minimal',
    declaredAccountTier: (process.env.GEMINI_ACCOUNT_TIER ?? 'unknown'),
    plannedRequests,
    completedRequests: records.length,
    aborted,
    note: 'Failed, timed-out and 429 requests are kept as missing decisions; never counted correct, benign, timely, or detections. Sequential requests with pacing: scheduler queueing measured separately.',
    summaries,
    records,
  };
  const out = path.join(process.cwd(), 'reports', 'feasibility', 'raw', `live_temporal_${partition}_${Date.now()}.json`);
  fs.writeFileSync(out, JSON.stringify(report, null, 2), 'utf-8');
  console.log(`Saved ${records.length}/${plannedRequests} requests -> ${out} aborted=${aborted}`);
  for (const s of summaries) {
    console.log(
      `${s.config}: attempted=${s.requestsAttempted} apiOK=${s.apiSuccess} valid=${s.validStructured} 429=${s.http429} timeouts=${s.timeouts} deadlinePass=${s.deadlinePass} critRecall=${s.criticalRecall.hits}/${s.criticalRecall.n} timelyCrit=${s.timelyCriticalRecall.hits}/${s.timelyCriticalRecall.n} falseCrit=${s.falseCritical.errors}/${s.falseCritical.n} falseWarn+=${s.falseWarningPlus.errors}/${s.falseWarningPlus.n}`
    );
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
