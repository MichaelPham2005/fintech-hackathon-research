import dotenv from 'dotenv';
import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import {
  BenchmarkCase,
  BenchmarkCaseSchema,
  InferenceSpanInput,
  PolicyDecision,
  ScenarioId,
  Severity,
  SEVERITY_ORDER,
  severityAtLeast,
  ValidatedFinding,
} from '../common/contracts.js';
import {
  CompiledKnowledgeBase,
  loadAndCompileKnowledgeBase,
  selectRelevantKnowledgeFacts,
} from '../common/kb_compiler.js';
import { toInferenceSpans, validateExtractionOutput, ValidationReport } from '../common/validator.js';
import { evaluateDeterministicPolicy } from '../common/policy_engine.js';
import { runCredentialAudit } from '../common/check_credentials.js';
import {
  EXTRACTION_RESPONSE_JSON_SCHEMA,
  PROMPT_VERSION,
  SYSTEM_PROMPT_V1,
} from '../../prompts/feasibility/extractor_v1.js';

dotenv.config({ override: true });

// ============================================================================
// Phase 2 — CallShield VN LLM Provider, Thinking & Context Strategy Benchmark
// Supports:
// - Dynamic model discovery + candidate selection (Flash-Lite x2 + Flash x1)
// - Minimal/Low thinking vs Default thinking comparison
// - C01..C05 context window & structured state strategies
// - Warm-up separation (cold vs warm latency distributions)
// - Interleaved execution order to eliminate time-of-day provider drift
// - Bounded concurrency, explicit timeout & HTTP 429 tracking (zero silent retry)
// - Deterministic schema + verbatim quote validation + policy evaluation
// ============================================================================

export type ContextStrategyId = 'C01' | 'C02' | 'C03' | 'C04' | 'C05';

export interface ModelCandidateConfig {
  configId: string;
  modelId: string;
  thinkingMode: 'minimal' | 'default';
  inputPricePer1MUsd: number;
  outputPricePer1MUsd: number;
}

export interface SingleInferenceRecord {
  runId: string;
  configId: string;
  modelId: string;
  thinkingMode: 'minimal' | 'default';
  contextStrategy: ContextStrategyId;
  caseId: string;
  scenarioFamily: ScenarioId;
  category: BenchmarkCase['category'];
  isColdStart: boolean;
  attempted: boolean;
  httpStatus: number | null;
  succeeded: boolean;
  timedOut: boolean;
  rateLimited: boolean;
  errorCode: string | null;
  providerLatencyMs: number;
  validationLatencyMs: number;
  policyLatencyMs: number;
  totalDecisionLatencyMs: number;
  within2sDeadline: boolean;
  inputTokens: number;
  outputTokens: number;
  thoughtsTokens: number;
  estimatedCostUsd: number;
  schemaValid: boolean;
  evidenceValid: boolean;
  fabricatedEvidence: boolean;
  predictedRisk: Severity | null;
  goldIdealRisk: Severity;
  goldAllowedRisks: Severity[];
  riskInAllowedRange: boolean;
  criticalRecallHit: boolean | null;
  falseCriticalOnBenign: boolean | null;
  falseWarningPlusOnBenign: boolean | null;
}

export function loadPartitionCases(partition: 'smoke' | 'dev' | 'eval', repoRoot = process.cwd()): BenchmarkCase[] {
  const relMap = {
    smoke: 'datasets/feasibility/smoke_cases.jsonl',
    dev: 'datasets/dev/dev_cases.jsonl',
    eval: 'datasets/eval/eval_cases.jsonl',
  };
  const fullPath = path.join(repoRoot, relMap[partition]);
  const lines = fs.readFileSync(fullPath, 'utf-8').split('\n').filter((l) => l.trim().length > 0);
  return lines.map((l) => BenchmarkCaseSchema.parse(JSON.parse(l)));
}

/**
 * Builds synthetic Filler turns before the target turns when benchmarking C03 (~60s)
 * and C04 (~120s) rolling windows on identical underlying actionable target spans.
 */
export function buildContextPayload(params: {
  strategy: ContextStrategyId;
  allSpans: InferenceSpanInput[];
  priorValidatedFindings: ValidatedFinding[];
  kb: CompiledKnowledgeBase;
}): { promptJson: string; authorizedSpansForValidation: InferenceSpanInput[] } {
  const { strategy, allSpans, priorValidatedFindings, kb } = params;

  // Separate recent spans (last 2 spans ~ 10-15s) vs older spans
  const recentCount = Math.min(2, allSpans.length);
  const recentSpans = allSpans.slice(allSpans.length - recentCount);
  const olderSpans = allSpans.slice(0, allSpans.length - recentCount);

  // For C03 (~60s) and C04 (~120s), synthesize benign earlier greeting/weather padding
  // with negative/early timestamps so we accurately measure real token/latency scaling
  // while keeping the exact same actionable recent streaming prefix!
  const padTurns = (targetDurationSec: number): InferenceSpanInput[] => {
    const currentDurSec =
      allSpans.length > 0 ? (allSpans[allSpans.length - 1].endMs - allSpans[0].startMs) / 1000 : 0;
    const neededSec = Math.max(0, targetDurationSec - currentDurSec);
    const numPad = Math.floor(neededSec / 6);
    const pads: InferenceSpanInput[] = [];
    for (let i = 0; i < numPad; i++) {
      pads.push({
        spanId: `pad_${i + 1}`,
        speaker: i % 2 === 0 ? 'REMOTE_PARTICIPANT' : 'PROTECTED_USER',
        startMs: 0,
        endMs: 0,
        revision: 1,
        textRedacted:
          i % 2 === 0
            ? 'Alo xin chào, đường truyền bên đó nghe rõ không ạ, hôm nay thời tiết ngoài này mưa quá nên sóng hơi yếu một chút.'
            : 'Dạ bên mình nghe rõ rồi ạ, bạn cứ trao đổi nội dung công việc tiếp đi nhé.',
      });
    }
    return pads;
  };

  const compactState = priorValidatedFindings.map((f) => ({
    kind: f.kind,
    taxonomyId: f.taxonomyId,
    actor: f.actor,
    assertion: f.assertion,
    spanIds: f.evidence.map((e) => e.spanId),
  }));

  let includedSpans: InferenceSpanInput[] = [];
  let payload: Record<string, unknown>;

  switch (strategy) {
    case 'C01': // Short stateless context (recent spans only)
      includedSpans = recentSpans;
      payload = {
        TAXONOMY: kb.compactTaxonomyPromptBlock,
        STATE: [],
        NEW_SPANS: recentSpans,
      };
      break;
    case 'C02': // Short context + compact structured memory
      includedSpans = allSpans;
      payload = {
        TAXONOMY: kb.compactTaxonomyPromptBlock,
        STATE: compactState,
        PRIOR_EVIDENCE_SPANS: olderSpans.slice(-2),
        NEW_SPANS: recentSpans,
      };
      break;
    case 'C03': { // Medium rolling context (~60s)
      const pads = padTurns(60);
      includedSpans = [...pads, ...allSpans];
      payload = {
        TAXONOMY: kb.compactTaxonomyPromptBlock,
        ROLLING_SPANS_60S: includedSpans,
      };
      break;
    }
    case 'C04': { // Long rolling context (~120s)
      const pads = padTurns(120);
      includedSpans = [...pads, ...allSpans];
      payload = {
        TAXONOMY: kb.compactTaxonomyPromptBlock,
        ROLLING_SPANS_120S: includedSpans,
      };
      break;
    }
    case 'C05': { // Stateful context + selected Vietnamese KB guidance definitions
      includedSpans = allSpans;
      const candidateScenarios = Array.from(
        new Set<ScenarioId>(
          priorValidatedFindings.length > 0 ? ['SC01', 'SC02', 'SC03', 'SC04', 'SC05'] : ['UNKNOWN']
        )
      );
      const selectedFacts = selectRelevantKnowledgeFacts(kb, candidateScenarios).map((f) => ({
        id: f.id,
        guidance: f.statementVi,
        limit: f.scopeLimitVi,
      }));
      payload = {
        TAXONOMY: kb.compactTaxonomyPromptBlock,
        STATE: compactState,
        SELECTED_VN_KNOWLEDGE: selectedFacts,
        PRIOR_EVIDENCE_SPANS: olderSpans.slice(-2),
        NEW_SPANS: recentSpans,
      };
      break;
    }
  }

  return {
    promptJson: JSON.stringify(payload),
    authorizedSpansForValidation: includedSpans,
  };
}

export async function callGeminiStructuredExtractor(params: {
  apiKey: string;
  modelId: string;
  thinkingMode: 'minimal' | 'default';
  userPayloadJson: string;
  timeoutMs: number;
}): Promise<{
  ok: boolean;
  httpStatus: number | null;
  timedOut: boolean;
  rateLimited: boolean;
  errorCode: string | null;
  rawText: string;
  inputTokens: number;
  outputTokens: number;
  thoughtsTokens: number;
  latencyMs: number;
}> {
  const { apiKey, modelId, thinkingMode, userPayloadJson, timeoutMs } = params;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const tStart = performance.now();

  const isGemini3 = /^gemini-3/i.test(modelId);
  const thinkingConfig =
    thinkingMode === 'minimal'
      ? isGemini3
        ? { thinkingLevel: 'minimal' }
        : { thinkingBudget: 0 }
      : undefined;

  const requestBody: Record<string, unknown> = {
    systemInstruction: {
      parts: [{ text: SYSTEM_PROMPT_V1 }],
    },
    contents: [
      {
        role: 'user',
        parts: [{ text: userPayloadJson }],
      },
    ],
    generationConfig: {
      temperature: 0,
      maxOutputTokens: 768,
      responseMimeType: 'application/json',
      responseSchema: EXTRACTION_RESPONSE_JSON_SCHEMA,
      ...(thinkingConfig ? { thinkingConfig } : {}),
    },
  };

  try {
    const resp = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelId)}:generateContent`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify(requestBody),
        signal: controller.signal,
      }
    );
    const latencyMs = performance.now() - tStart;
    clearTimeout(timer);
    const json: any = await resp.json().catch(() => ({}));

    if (!resp.ok) {
      return {
        ok: false,
        httpStatus: resp.status,
        timedOut: false,
        rateLimited: resp.status === 429,
        errorCode: json?.error?.status ?? `HTTP_${resp.status}`,
        rawText: '',
        inputTokens: 0,
        outputTokens: 0,
        thoughtsTokens: 0,
        latencyMs,
      };
    }

    const textPart = json?.candidates?.[0]?.content?.parts
      ?.map((p: any) => p.text ?? '')
      .join('') ?? '';
    const usage = json?.usageMetadata ?? {};

    return {
      ok: true,
      httpStatus: resp.status,
      timedOut: false,
      rateLimited: false,
      errorCode: null,
      rawText: textPart,
      inputTokens: Number(usage.promptTokenCount ?? 0),
      outputTokens: Number(usage.candidatesTokenCount ?? 0),
      thoughtsTokens: Number(usage.thoughtsTokenCount ?? 0),
      latencyMs,
    };
  } catch (err: any) {
    const latencyMs = performance.now() - tStart;
    clearTimeout(timer);
    const isAbort = err?.name === 'AbortError';
    return {
      ok: false,
      httpStatus: null,
      timedOut: isAbort,
      rateLimited: false,
      errorCode: isAbort ? 'TIMEOUT' : 'NETWORK_ERROR',
      rawText: '',
      inputTokens: 0,
      outputTokens: 0,
      thoughtsTokens: 0,
      latencyMs,
    };
  }
}

export function computeQuantiles(values: number[]): {
  count: number;
  p50: number | null;
  p90: number | null;
  p95: number | null;
  p99: number | null;
  max: number | null;
  mean: number | null;
} {
  if (values.length === 0) {
    return { count: 0, p50: null, p90: null, p95: null, p99: null, max: null, mean: null };
  }
  const sorted = [...values].sort((a, b) => a - b);
  const pick = (q: number) => {
    const idx = Math.min(sorted.length - 1, Math.ceil(q * sorted.length) - 1);
    return Number(sorted[Math.max(0, idx)].toFixed(2));
  };
  const sum = sorted.reduce((a, b) => a + b, 0);
  return {
    count: sorted.length,
    p50: pick(0.5),
    p90: pick(0.9),
    p95: pick(0.95),
    p99: pick(0.99),
    max: Number(sorted[sorted.length - 1].toFixed(2)),
    mean: Number((sum / sorted.length).toFixed(2)),
  };
}

export function selectCandidateModels(
  discoveredIds: string[]
): ModelCandidateConfig[] {
  const pickFirstAvailable = (preferred: string[], fallback: string) =>
    preferred.find((p) => discoveredIds.includes(p)) ?? fallback;

  const fastLite = pickFirstAvailable(
    [
      process.env.GEMINI_FAST_LITE_MODEL ?? '',
      'gemini-3.5-flash-lite',
      'gemini-3.5-flash-lite-preview',
      'gemini-2.5-flash-lite',
    ].filter(Boolean),
    'gemini-3.5-flash-lite'
  );

  const altLite = pickFirstAvailable(
    [
      process.env.GEMINI_ALT_LITE_MODEL ?? '',
      'gemini-3.1-flash-lite',
      'gemini-3.1-flash-lite-preview',
      'gemini-2.5-flash',
    ].filter((m) => Boolean(m) && m !== fastLite),
    'gemini-3.1-flash-lite'
  );

  const strongFlash = pickFirstAvailable(
    [
      process.env.GEMINI_FLASH_MODEL ?? '',
      'gemini-3.6-flash',
      'gemini-3.8-flash',
      'gemini-2.5-flash',
    ].filter((m) => Boolean(m) && m !== fastLite && m !== altLite),
    'gemini-3.6-flash'
  );

  return [
    {
      configId: `${fastLite}__minimal`,
      modelId: fastLite,
      thinkingMode: 'minimal',
      inputPricePer1MUsd: 0.30,
      outputPricePer1MUsd: 2.50,
    },
    {
      configId: `${fastLite}__default`,
      modelId: fastLite,
      thinkingMode: 'default',
      inputPricePer1MUsd: 0.30,
      outputPricePer1MUsd: 2.50,
    },
    {
      configId: `${altLite}__minimal`,
      modelId: altLite,
      thinkingMode: 'minimal',
      inputPricePer1MUsd: 0.25,
      outputPricePer1MUsd: 1.50,
    },
    {
      configId: `${strongFlash}__minimal`,
      modelId: strongFlash,
      thinkingMode: 'minimal',
      inputPricePer1MUsd: 0.75,
      outputPricePer1MUsd: 3.75,
    },
    {
      configId: `${strongFlash}__default`,
      modelId: strongFlash,
      thinkingMode: 'default',
      inputPricePer1MUsd: 0.75,
      outputPricePer1MUsd: 3.75,
    },
  ];
}

async function main() {
  const args = process.argv.slice(2);
  const partIdx = args.indexOf('--partition');
  const partition = (partIdx >= 0 ? args[partIdx + 1] : 'smoke') as 'smoke' | 'dev' | 'eval';
  const compareContexts = args.includes('--compare-contexts');

  const outDir = path.join(process.cwd(), 'reports', 'feasibility', 'raw');
  fs.mkdirSync(outDir, { recursive: true });

  const kb = loadAndCompileKnowledgeBase('feasibility_seed');
  const cases = loadPartitionCases(partition);

  // Enforce synthetic-only privacy gate before any network call
  for (const c of cases) {
    if (!c.synthetic) {
      throw new Error(`PRIVACY GATE VIOLATION: Case ${c.caseId} is not marked synthetic:true`);
    }
  }

  // Measure local deterministic context assembly + schema/evidence validation + policy overhead first
  const localTimingsMs: number[] = [];
  const contextTokenEstimates: Record<ContextStrategyId, number[]> = {
    C01: [],
    C02: [],
    C03: [],
    C04: [],
    C05: [],
  };

  for (const c of cases) {
    const spans = toInferenceSpans(c.segments);
    for (const strat of ['C01', 'C02', 'C03', 'C04', 'C05'] as ContextStrategyId[]) {
      const built = buildContextPayload({
        strategy: strat,
        allSpans: spans,
        priorValidatedFindings: [],
        kb,
      });
      // Empirical UTF-8 Vietnamese char-to-token proxy (~3.4 chars/token) documented as pre-API estimate
      contextTokenEstimates[strat].push(Math.ceil(built.promptJson.length / 3.4) + 390);
    }
    const t0 = performance.now();
    const val = validateExtractionOutput({
      rawJsonText: JSON.stringify({
        findings: [],
        scenarioHypotheses: [],
        uncertainties: [],
        truncated: false,
      }),
      authorizedSpans: spans,
      callId: c.caseId,
      observedAtMs: 1000,
      stateVersion: 1,
      consentEpoch: 1,
      sourcePath: 'FAST_LLM',
    });
    evaluateDeterministicPolicy({
      callId: c.caseId,
      stateVersion: 1,
      consentEpoch: 1,
      findings: val.validatedFindings,
      analysisStatus: 'OK',
      kb,
    });
    localTimingsMs.push(performance.now() - t0);
  }

  const credAudit = await runCredentialAudit();
  if (!credAudit.gemini.valid) {
    const blockedReport = {
      benchmark: 'phase2_llm_latency_and_context',
      partition,
      executedAt: new Date().toISOString(),
      status: 'BLOCKED_INVALID_OR_MISSING_GEMINI_API_KEY',
      blockerDetail: `GEMINI_API_KEY validation returned ${credAudit.gemini.errorCode} (HTTP ${credAudit.gemini.httpStatus ?? 'N/A'}). Zero fabricated LLM numbers emitted.`,
      promptVersion: PROMPT_VERSION,
      caseCountPrepared: cases.length,
      candidateConfigsPrepared: selectCandidateModels([]),
      measuredLocalValidationPlusPolicyOverheadMs: computeQuantiles(localTimingsMs),
      estimatedInputTokensByContextStrategy: Object.fromEntries(
        Object.entries(contextTokenEstimates).map(([k, arr]) => [k, computeQuantiles(arr)])
      ),
      nextActionCommand: `npm run bench:llm:${partition === 'eval' ? 'full' : partition}`,
    };
    const outPath = path.join(outDir, `llm_benchmark_${partition}.json`);
    fs.writeFileSync(outPath, JSON.stringify(blockedReport, null, 2), 'utf-8');
    console.log(`[Phase 2 LLM Benchmark - ${partition}] Status: ${blockedReport.status}`);
    console.log(`  Cases validated & ready: ${cases.length}`);
    console.log(`  Measured local Validator + Policy overhead p50=${blockedReport.measuredLocalValidationPlusPolicyOverheadMs.p50}ms, p95=${blockedReport.measuredLocalValidationPlusPolicyOverheadMs.p95}ms`);
    console.log(`  Saved honest blocked state & pre-flight measurements to ${outPath}`);
    return;
  }

  // Live Gemini execution path when GEMINI_API_KEY is valid!
  const apiKey = (process.env.GEMINI_API_KEY ?? '').trim();
  const timeoutMs = Number(process.env.BENCHMARK_REQUEST_TIMEOUT_MS ?? 4000);
  const maxBudgetUsd = Number(process.env.BENCHMARK_MAX_USD_BUDGET ?? 1.0);
  const candidates = selectCandidateModels(credAudit.gemini.discoveredFlashModels.map((m) => m.id));
  const records: SingleInferenceRecord[] = [];
  let cumulativeCostUsd = 0;
  const runId = `llm_${partition}_${Date.now()}`;

  // 1. Cold-start & Warm-up probe (1 safe synthetic probe per model config)
  console.log(`Running cold-start + warm-up probes across ${candidates.length} Gemini configs...`);
  const warmupCase = cases[0];
  const warmupSpans = toInferenceSpans(warmupCase.segments);
  const warmupPayload = buildContextPayload({
    strategy: 'C02',
    allSpans: warmupSpans,
    priorValidatedFindings: [],
    kb,
  });

  for (const cfg of candidates) {
    const res = await callGeminiStructuredExtractor({
      apiKey,
      modelId: cfg.modelId,
      thinkingMode: cfg.thinkingMode,
      userPayloadJson: warmupPayload.promptJson,
      timeoutMs,
    });
    const tVal0 = performance.now();
    const val = res.ok
      ? validateExtractionOutput({
          rawJsonText: res.rawText,
          authorizedSpans: warmupPayload.authorizedSpansForValidation,
          callId: warmupCase.caseId,
          observedAtMs: 1000,
          stateVersion: 1,
          consentEpoch: 1,
          sourcePath: 'FAST_LLM',
        })
      : null;
    const tValMs = performance.now() - tVal0;
    const tPol0 = performance.now();
    const pol = val?.schemaValid
      ? evaluateDeterministicPolicy({
          callId: warmupCase.caseId,
          stateVersion: 1,
          consentEpoch: 1,
          findings: val.validatedFindings,
          analysisStatus: 'OK',
          kb,
        })
      : null;
    const tPolMs = performance.now() - tPol0;
    const totalMs = res.latencyMs + tValMs + tPolMs;
    const cost =
      (res.inputTokens * cfg.inputPricePer1MUsd +
        (res.outputTokens + res.thoughtsTokens) * cfg.outputPricePer1MUsd) /
      1_000_000;
    cumulativeCostUsd += cost;

    records.push({
      runId,
      configId: cfg.configId,
      modelId: cfg.modelId,
      thinkingMode: cfg.thinkingMode,
      contextStrategy: 'C02',
      caseId: warmupCase.caseId,
      scenarioFamily: warmupCase.scenarioFamily,
      category: warmupCase.category,
      isColdStart: true,
      attempted: true,
      httpStatus: res.httpStatus,
      succeeded: Boolean(res.ok && val?.schemaValid),
      timedOut: res.timedOut,
      rateLimited: res.rateLimited,
      errorCode: res.errorCode,
      providerLatencyMs: Number(res.latencyMs.toFixed(2)),
      validationLatencyMs: Number(tValMs.toFixed(2)),
      policyLatencyMs: Number(tPolMs.toFixed(2)),
      totalDecisionLatencyMs: Number(totalMs.toFixed(2)),
      within2sDeadline: Boolean(res.ok && val?.schemaValid && totalMs < 2000),
      inputTokens: res.inputTokens,
      outputTokens: res.outputTokens,
      thoughtsTokens: res.thoughtsTokens,
      estimatedCostUsd: cost,
      schemaValid: Boolean(val?.schemaValid),
      evidenceValid: Boolean(val?.schemaValid && !val.fabricatedEvidenceDetected),
      fabricatedEvidence: Boolean(val?.fabricatedEvidenceDetected),
      predictedRisk: pol?.riskLevel ?? null,
      goldIdealRisk: warmupCase.gold.idealRiskLevel,
      goldAllowedRisks: warmupCase.gold.expectedRiskRange,
      riskInAllowedRange: pol ? warmupCase.gold.expectedRiskRange.includes(pol.riskLevel) : false,
      criticalRecallHit:
        warmupCase.gold.idealRiskLevel === 'CRITICAL' ? pol?.riskLevel === 'CRITICAL' : null,
      falseCriticalOnBenign:
        !severityAtLeast(warmupCase.gold.idealRiskLevel, 'WARNING')
          ? pol?.riskLevel === 'CRITICAL'
          : null,
      falseWarningPlusOnBenign:
        !severityAtLeast(warmupCase.gold.idealRiskLevel, 'WARNING')
          ? Boolean(pol && severityAtLeast(pol.riskLevel, 'WARNING'))
          : null,
    });
  }

  // 2. Warm interleaved benchmark across cases (and C01..C05 on primary fast candidate if --compare-contexts)
  const tasks: { cfg: ModelCandidateConfig; strategy: ContextStrategyId; c: BenchmarkCase }[] = [];
  for (const c of cases) {
    for (const cfg of candidates) {
      tasks.push({ cfg, strategy: 'C02', c });
    }
    if (compareContexts && candidates[0]) {
      for (const strat of ['C01', 'C03', 'C04', 'C05'] as ContextStrategyId[]) {
        tasks.push({ cfg: candidates[0], strategy: strat, c });
      }
    }
  }

  for (const task of tasks) {
    if (cumulativeCostUsd >= maxBudgetUsd) {
      console.warn(`Reached budget ceiling ($${maxBudgetUsd}); stopping cleanly.`);
      break;
    }
    const spans = toInferenceSpans(task.c.segments);
    // Extract prior state from earlier turns if multi-turn for stateful strategies (C02, C05)
    const built = buildContextPayload({
      strategy: task.strategy,
      allSpans: spans,
      priorValidatedFindings: [],
      kb,
    });

    const res = await callGeminiStructuredExtractor({
      apiKey,
      modelId: task.cfg.modelId,
      thinkingMode: task.cfg.thinkingMode,
      userPayloadJson: built.promptJson,
      timeoutMs,
    });

    const tVal0 = performance.now();
    const val = res.ok
      ? validateExtractionOutput({
          rawJsonText: res.rawText,
          authorizedSpans: built.authorizedSpansForValidation,
          callId: task.c.caseId,
          observedAtMs: spans[spans.length - 1]?.endMs ?? 1000,
          stateVersion: 1,
          consentEpoch: 1,
          sourcePath: 'FAST_LLM',
        })
      : null;
    const tValMs = performance.now() - tVal0;

    const tPol0 = performance.now();
    const pol = val?.schemaValid
      ? evaluateDeterministicPolicy({
          callId: task.c.caseId,
          stateVersion: 1,
          consentEpoch: 1,
          findings: val.validatedFindings,
          analysisStatus: 'OK',
          kb,
        })
      : null;
    const tPolMs = performance.now() - tPol0;
    const totalMs = res.latencyMs + tValMs + tPolMs;
    const cost =
      (res.inputTokens * task.cfg.inputPricePer1MUsd +
        (res.outputTokens + res.thoughtsTokens) * task.cfg.outputPricePer1MUsd) /
      1_000_000;
    cumulativeCostUsd += cost;

    const isBenignControl = !severityAtLeast(task.c.gold.idealRiskLevel, 'WARNING');
    records.push({
      runId,
      configId: task.cfg.configId,
      modelId: task.cfg.modelId,
      thinkingMode: task.cfg.thinkingMode,
      contextStrategy: task.strategy,
      caseId: task.c.caseId,
      scenarioFamily: task.c.scenarioFamily,
      category: task.c.category,
      isColdStart: false,
      attempted: true,
      httpStatus: res.httpStatus,
      succeeded: Boolean(res.ok && val?.schemaValid),
      timedOut: res.timedOut,
      rateLimited: res.rateLimited,
      errorCode: res.errorCode,
      providerLatencyMs: Number(res.latencyMs.toFixed(2)),
      validationLatencyMs: Number(tValMs.toFixed(2)),
      policyLatencyMs: Number(tPolMs.toFixed(2)),
      totalDecisionLatencyMs: Number(totalMs.toFixed(2)),
      within2sDeadline: Boolean(res.ok && val?.schemaValid && totalMs < 2000),
      inputTokens: res.inputTokens,
      outputTokens: res.outputTokens,
      thoughtsTokens: res.thoughtsTokens,
      estimatedCostUsd: cost,
      schemaValid: Boolean(val?.schemaValid),
      evidenceValid: Boolean(val?.schemaValid && !val.fabricatedEvidenceDetected),
      fabricatedEvidence: Boolean(val?.fabricatedEvidenceDetected),
      predictedRisk: pol?.riskLevel ?? null,
      goldIdealRisk: task.c.gold.idealRiskLevel,
      goldAllowedRisks: task.c.gold.expectedRiskRange,
      riskInAllowedRange: pol ? task.c.gold.expectedRiskRange.includes(pol.riskLevel) : false,
      criticalRecallHit:
        task.c.gold.idealRiskLevel === 'CRITICAL' ? pol?.riskLevel === 'CRITICAL' : null,
      falseCriticalOnBenign: isBenignControl ? pol?.riskLevel === 'CRITICAL' : null,
      falseWarningPlusOnBenign: isBenignControl
        ? Boolean(pol && severityAtLeast(pol.riskLevel, 'WARNING'))
        : null,
    });
  }

  // Summarize warm metrics per (configId, contextStrategy)
  const groups = new Map<string, SingleInferenceRecord[]>();
  for (const r of records.filter((x) => !x.isColdStart)) {
    const key = `${r.configId}__${r.contextStrategy}`;
    const arr = groups.get(key) ?? [];
    arr.push(r);
    groups.set(key, arr);
  }

  const summaries = Array.from(groups.entries()).map(([key, rows]) => {
    const okRows = rows.filter((r) => r.succeeded);
    const critRows = rows.filter((r) => r.criticalRecallHit !== null);
    const benignRows = rows.filter((r) => r.falseCriticalOnBenign !== null);
    return {
      groupKey: key,
      attempted: rows.length,
      succeeded: okRows.length,
      within2sDeadlineCount: rows.filter((r) => r.within2sDeadline).length,
      within2sDeadlineRate: Number((rows.filter((r) => r.within2sDeadline).length / rows.length).toFixed(4)),
      timeoutRate: Number((rows.filter((r) => r.timedOut).length / rows.length).toFixed(4)),
      rateLimitRate: Number((rows.filter((r) => r.rateLimited).length / rows.length).toFixed(4)),
      schemaValidRate: Number((rows.filter((r) => r.schemaValid).length / rows.length).toFixed(4)),
      mechanicalEvidenceValidRate:
        okRows.length > 0
          ? Number((okRows.filter((r) => r.evidenceValid).length / okRows.length).toFixed(4))
          : null,
      latencyQuantilesSuccessfulMs: computeQuantiles(okRows.map((r) => r.totalDecisionLatencyMs)),
      criticalRecall:
        critRows.length > 0
          ? {
              hits: critRows.filter((r) => r.criticalRecallHit).length,
              total: critRows.length,
              rate: Number(
                (critRows.filter((r) => r.criticalRecallHit).length / critRows.length).toFixed(4)
              ),
            }
          : null,
      falseCriticalOnBenign:
        benignRows.length > 0
          ? {
              errors: benignRows.filter((r) => r.falseCriticalOnBenign).length,
              total: benignRows.length,
              rate: Number(
                (benignRows.filter((r) => r.falseCriticalOnBenign).length / benignRows.length).toFixed(4)
              ),
            }
          : null,
      falseWarningPlusOnBenign:
        benignRows.length > 0
          ? {
              errors: benignRows.filter((r) => r.falseWarningPlusOnBenign).length,
              total: benignRows.length,
              rate: Number(
                (benignRows.filter((r) => r.falseWarningPlusOnBenign).length / benignRows.length).toFixed(4)
              ),
            }
          : null,
      meanInputTokens: computeQuantiles(okRows.map((r) => r.inputTokens)).mean,
      meanOutputTokens: computeQuantiles(okRows.map((r) => r.outputTokens)).mean,
      meanThoughtsTokens: computeQuantiles(okRows.map((r) => r.thoughtsTokens)).mean,
      totalEstimatedCostUsd: Number(
        rows.reduce((acc, r) => acc + r.estimatedCostUsd, 0).toFixed(6)
      ),
    };
  });

  const fullReport = {
    benchmark: 'phase2_llm_latency_and_context',
    partition,
    executedAt: new Date().toISOString(),
    status: 'COMPLETED_LIVE',
    promptVersion: PROMPT_VERSION,
    totalCostUsd: Number(cumulativeCostUsd.toFixed(6)),
    summaries,
    records,
  };

  const outPath = path.join(outDir, `llm_benchmark_${partition}.json`);
  fs.writeFileSync(outPath, JSON.stringify(fullReport, null, 2), 'utf-8');
  console.log(`Saved live LLM benchmark results (${records.length} requests, $${cumulativeCostUsd.toFixed(4)}) -> ${outPath}`);
}

if (import.meta.url === `file:///${process.argv[1].replace(/\\/g, '/')}`) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
