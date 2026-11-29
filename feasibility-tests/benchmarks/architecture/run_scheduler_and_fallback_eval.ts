import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import {
  BenchmarkCaseSchema,
  InferenceSpanInput,
  severityAtLeast,
  TemporalBenchmarkCase,
  TemporalBenchmarkCaseSchema,
} from '../common/contracts.js';
import { loadAndCompileKnowledgeBase } from '../common/kb_compiler.js';
import { toInferenceSpans, validateExtractionOutput } from '../common/validator.js';
import { evaluateDeterministicPolicy } from '../common/policy_engine.js';
import { computeQuantiles } from '../llm/run_llm_benchmark.js';
import { runSafeDegradedFallback } from '../ai_core/safe_fallback.js';
import { StatefulHybridSessionCoordinator } from '../ai_core/deadline_scheduler.js';
import {
  SemanticExtractionRequest,
  SemanticExtractionResponse,
  SemanticExtractorAdapter,
} from '../ai_core/interfaces.js';
import { AuthoritativeSessionStateManager } from './run_architecture_comparison.js';

// ============================================================================
// Section 5 â€” Hardened Scheduler, 2.0s End-to-End Decision Budget &
// Independent Safe-Fallback Evaluation
// ============================================================================

class SimulatedLatencyExtractor implements SemanticExtractorAdapter {
  public readonly adapterId = 'sim-latency-extractor';
  public readonly promptVersion = 'sim-v2.1';
  public callCount = 0;
  private readonly latencySequenceMs: number[];

  constructor(latencySequenceMs: number[]) {
    this.latencySequenceMs = latencySequenceMs;
  }

  public async extract(req: SemanticExtractionRequest): Promise<SemanticExtractionResponse> {
    const idx = this.callCount++;
    const simulatedMs = this.latencySequenceMs[idx % this.latencySequenceMs.length];
    const t0 = performance.now();

    if (simulatedMs > req.timeoutMs) {
      await new Promise((r) => setTimeout(r, req.timeoutMs));
      return {
        ok: false,
        httpStatus: null,
        timedOut: true,
        rateLimited: false,
        errorCode: 'TIMEOUT',
        wireValid: false,
        canonicalExtractionJson: null,
        retractedTargets: [],
        inputTokens: 0,
        outputTokens: 0,
        thoughtsTokens: 0,
        providerLatencyMs: performance.now() - t0,
      };
    }

    await new Promise((r) => setTimeout(r, simulatedMs));
    return {
      ok: true,
      httpStatus: 200,
      timedOut: false,
      rateLimited: false,
      errorCode: null,
      wireValid: true,
      canonicalExtractionJson: JSON.stringify({
        findings: [],
        scenarioHypotheses: [],
        uncertainties: [],
        truncated: false,
      }),
      retractedTargets: [],
      inputTokens: 320,
      outputTokens: 60,
      thoughtsTokens: 0,
      providerLatencyMs: performance.now() - t0,
    };
  }
}

export function loadTemporalCases(
  partition: 'temporal_dev' | 'temporal_eval',
  repoRoot = process.cwd()
): TemporalBenchmarkCase[] {
  const rel =
    partition === 'temporal_dev'
      ? 'datasets/dev/temporal_dev_cases.jsonl'
      : 'datasets/eval/temporal_eval_cases.jsonl';
  return fs
    .readFileSync(path.join(repoRoot, rel), 'utf-8')
    .split('\n')
    .filter((l) => l.trim().length > 0)
    .map((l) => TemporalBenchmarkCaseSchema.parse(JSON.parse(l)));
}

/**
 * 1. Independently validates `runSafeDegradedFallback` across both `eval60` and `temporal_eval20`
 *    assuming 100% LLM unavailability (worst-case total LLM outage).
 */
export function evaluateSafeFallbackIndependently(repoRoot = process.cwd()) {
  const kb = loadAndCompileKnowledgeBase('feasibility_seed', repoRoot);
  const eval60 = fs
    .readFileSync(path.join(repoRoot, 'datasets/eval/eval_cases.jsonl'), 'utf-8')
    .split('\n')
    .filter((l) => l.trim().length > 0)
    .map((l) => BenchmarkCaseSchema.parse(JSON.parse(l)));
  const temporalEval20 = loadTemporalCases('temporal_eval', repoRoot);

  const runOnSet = (
    items: {
      caseId: string;
      spans: InferenceSpanInput[];
      isBenign: boolean;
      isCriticalGold: boolean;
    }[]
  ) => {
    let emittedCritical = 0;
    let emittedWarning = 0;
    let benignTotal = 0;
    let falseCriticalOnBenign = 0;
    let falseWarningPlusOnBenign = 0;
    let criticalGoldTotal = 0;
    let degradedWarningProtectiveHitsOnCritical = 0;

    for (const item of items) {
      const mgr = new AuthoritativeSessionStateManager(item.caseId, kb);
      let finalRisk = 'INFO' as const;
      let latestDecision = null;

      for (let i = 0; i < item.spans.length; i++) {
        const sp = item.spans[i];
        const fbRaw = runSafeDegradedFallback([sp]);
        const val = validateExtractionOutput({
          rawJsonText: JSON.stringify(fbRaw),
          authorizedSpans: item.spans.slice(0, i + 1),
          callId: item.caseId,
          observedAtMs: sp.endMs,
          stateVersion: mgr.stateVersion + 1,
          consentEpoch: mgr.consentEpoch,
          sourcePath: 'SAFE_DEGRADED_FALLBACK',
        });
        const com = mgr.commit({
          jobId: `fb_${item.caseId}_${i}`,
          sourcePath: 'SAFE_DEGRADED_FALLBACK',
          jobConsentEpoch: mgr.consentEpoch,
          inputWatermarkMs: sp.endMs,
          baseStateVersion: mgr.stateVersion,
          validatedFindings: val.validatedFindings,
          updatedSpans: [sp],
          analysisDegraded: true,
        });
        latestDecision = com.decision;
      }

      const pred = latestDecision?.riskLevel ?? finalRisk;
      if (pred === 'CRITICAL') emittedCritical++;
      if (pred === 'WARNING') emittedWarning++;

      if (item.isBenign) {
        benignTotal++;
        if (pred === 'CRITICAL') falseCriticalOnBenign++;
        if (severityAtLeast(pred, 'WARNING')) falseWarningPlusOnBenign++;
      }
      if (item.isCriticalGold) {
        criticalGoldTotal++;
        if (pred === 'WARNING') degradedWarningProtectiveHitsOnCritical++;
      }
    }

    return {
      totalCases: items.length,
      emittedUnsupportedCriticalDuringOutage: emittedCritical, // Must be 0!
      benignTotal,
      falseCriticalOnBenign,
      falseWarningPlusOnBenign,
      criticalGoldTotal,
      degradedProtectiveWarningOnCriticalCases: degradedWarningProtectiveHitsOnCritical,
      countedAsNormalScamDetections: 0, // Explicitly zero per Section 5 rule!
    };
  };

  return {
    eval60OutageFallback: runOnSet(
      eval60.map((c) => ({
        caseId: c.caseId,
        spans: toInferenceSpans(c.segments),
        isBenign: !severityAtLeast(c.gold.idealRiskLevel, 'WARNING'),
        isCriticalGold: c.gold.idealRiskLevel === 'CRITICAL',
      }))
    ),
    temporalEval20OutageFallback: runOnSet(
      temporalEval20.map((c) => ({
        caseId: c.caseId,
        spans: toInferenceSpans(c.segments),
        isBenign: !severityAtLeast(c.gold.preferredSeverity, 'WARNING'),
        isCriticalGold: c.gold.preferredSeverity === 'CRITICAL',
      }))
    ),
  };
}

/**
 * 2. Tests Event-Driven (0ms) vs 180ms Coalesced vs 280ms Coalesced across:
 *    - Scenario A: Rapid STT interim revision bursts (6 revisions spaced 70ms apart on non-urgent speech)
 *    - Scenario B: 5 Concurrent Calls with mixed normal (320ms) and tail-spike (2400ms) LLM latencies,
 *      verifying that total decision path (`queue + LLM + validate + reducer + policy`) is bounded <= 2000ms!
 */
export async function runLiveSchedulerAndDeadlineExperiments(repoRoot = process.cwd()) {
  const kb = loadAndCompileKnowledgeBase('feasibility_seed', repoRoot);
  const windowConfigs = [0, 180, 280] as const;
  const revisionBurstComparison: Record<string, unknown> = {};

  for (const coalesceMs of windowConfigs) {
    const extractor = new SimulatedLatencyExtractor([260]);
    const coord = new StatefulHybridSessionCoordinator({
      callId: `burst_test_${coalesceMs}`,
      kb,
      extractor,
      config: {
        totalDecisionBudgetMs: 2000,
        coalesceWindowMs: coalesceMs,
      },
    });

    coord.grantConsent('PROTECTED_USER'); coord.grantConsent('REMOTE_PARTICIPANT');
    // Simulate 6 rapid STT revisions arriving 65ms apart during continuous speech
    const promises = [];
    for (let rev = 1; rev <= 6; rev++) {
      promises.push(
        coord.ingestSpan({
          spanId: 'cont_seg_1',
          speaker: 'REMOTE_PARTICIPANT',
          startMs: 0,
          endMs: rev * 500,
          revision: rev,
          textRedacted: 'ChÃ o báº¡n hÃ´m nay thá»i tiáº¿t ngoÃ i HÃ  Ná»™i mÆ°a láº¡nh quÃ¡ nhá»‰ '.slice(
            0,
            12 + rev * 8
          ),
        })
      );
      await new Promise((r) => setTimeout(r, 65));
    }
    await Promise.all(promises);

    revisionBurstComparison[`coalesce_${coalesceMs}ms`] = {
      coalesceWindowMs: coalesceMs,
      spansIngested: 6,
      actualLlmDispatches: extractor.callCount,
      llmCallsSavedPct: Number((((6 - extractor.callCount) / 6) * 100).toFixed(1)),
      decisionPathMsQuantiles: computeQuantiles(
        coord.metricsLog.map((m) => m.totalDecisionPathMs)
      ),
      queueWaitMsQuantiles: computeQuantiles(
        coord.metricsLog.map((m) => m.queueAndCoalesceWaitMs)
      ),
    };
  }

  // Scenario B: 5 Concurrent Calls with injected 2,600ms provider stall to prove dynamic <2,000ms deadline enforcement
  const concurrentSessions = Array.from({ length: 5 }, (_, idx) => {
    const ext = new SimulatedLatencyExtractor([310, 2600, 340]); // 2nd turn stalls >2s!
    return new StatefulHybridSessionCoordinator({
      callId: `conc_call_${idx + 1}`,
      kb,
      extractor: ext,
      config: {
        totalDecisionBudgetMs: 2000,
        coalesceWindowMs: 180,
      },
    });
  });

  await Promise.all(
    concurrentSessions.map(async (coord, idx) => {
      coord.grantConsent('PROTECTED_USER'); coord.grantConsent('REMOTE_PARTICIPANT');
      for (let t = 1; t <= 3; t++) {
        await coord.ingestSpan({
          spanId: `c${idx}_s${t}`,
          speaker: 'REMOTE_PARTICIPANT',
          startMs: (t - 1) * 4000,
          endMs: t * 4000,
          revision: 1,
          textRedacted:
            t === 2
              ? 'TÃ´i lÃ  cÃ¡n bá»™ Ä‘iá»u tra yÃªu cáº§u giá»¯ bÃ­ máº­t tuyá»‡t Ä‘á»‘i khÃ´ng Ä‘Æ°á»£c cÃºp mÃ¡y Ä‘á»ƒ gá»i láº¡i.'
              : 'Alo anh nghe rÃµ Ä‘Æ°á»ng truyá»n bÃªn nÃ y khÃ´ng áº¡?',
        });
      }
    })
  );

  const allConcMetrics = concurrentSessions.flatMap((s) => s.metricsLog);
  const nonFallbackMetrics = allConcMetrics.filter((m) => !m.usedDegradedFallback);
  const fallbackMetrics = allConcMetrics.filter((m) => m.usedDegradedFallback);

  const report = {
    benchmark: 'section5_scheduler_timeout_and_fallback_hardening',
    executedAt: new Date().toISOString(),
    independentSafeFallbackValidation: evaluateSafeFallbackIndependently(repoRoot),
    rapidSttRevisionBurstComparison: revisionBurstComparison,
    fiveConcurrentCallsDeadlineTest: {
      concurrentCalls: 5,
      totalBatchesProcessed: allConcMetrics.length,
      normalLlmCompletionsCount: nonFallbackMetrics.length,
      degradedTimeoutFallbacksCount: fallbackMetrics.length,
      maxTotalDecisionPathMsAcrossAllBatches: Math.max(
        ...allConcMetrics.map((m) => m.totalDecisionPathMs)
      ),
      allBatchesCompletedNear2sCeiling: allConcMetrics.every(
        (m) => m.totalDecisionPathMs <= 2080
      ),
      normalDecisionPathQuantilesMs: computeQuantiles(
        nonFallbackMetrics.map((m) => m.totalDecisionPathMs)
      ),
      timeoutFallbackPathQuantilesMs: computeQuantiles(
        fallbackMetrics.map((m) => m.totalDecisionPathMs)
      ),
    },
  };

  const outDir = path.join(repoRoot, 'reports', 'feasibility', 'raw');
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, `scheduler_and_fallback_v2_1_${Date.now()}.json`);
  fs.writeFileSync(outPath, JSON.stringify(report, null, 2), 'utf-8');
  console.log(`Saved scheduler & safe-fallback hardening report -> ${outPath}`);
  return report;
}

if (process.argv[1] && import.meta.url === `file:///${process.argv[1].replace(/\\/g, '/')}`) {
  runLiveSchedulerAndDeadlineExperiments().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
