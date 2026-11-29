import { describe, expect, it } from 'vitest';
import { loadAndCompileKnowledgeBase, FAMILY_TO_SCENARIO_MAP } from '../../benchmarks/common/kb_compiler.js';
import { redactAndNormalizeVietnamese, validateExtractionOutput } from '../../benchmarks/common/validator.js';
import { evaluateDeterministicPolicy } from '../../benchmarks/common/policy_engine.js';
import { loadPartitionCases } from '../../benchmarks/llm/run_llm_benchmark.js';
import { computeVietnameseWerAndCer, StablePrefixTracker } from '../../benchmarks/stt/run_stt_benchmark.js';
import {
  AuthoritativeSessionStateManager,
  verifyArchitectureDConcurrencyInvariants,
} from '../../benchmarks/architecture/run_architecture_comparison.js';
import { runAll11FailureAndRobustnessTests } from '../../benchmarks/e2e/run_e2e_spike.js';
import { runWebrtcControlPlaneSelfTests } from '../../benchmarks/webrtc/server.js';

describe('CallShield VN Feasibility Verification Suite', () => {
  it('migrates legacy UC01-UC05 fraud-family IDs to SC01-SC05 without mutating source KB', () => {
    const kb = loadAndCompileKnowledgeBase('feasibility_seed');
    expect(FAMILY_TO_SCENARIO_MAP.AUTHORITY).toBe('SC01');
    expect(FAMILY_TO_SCENARIO_MAP.EMERGENCY).toBe('SC02');
    expect(FAMILY_TO_SCENARIO_MAP.TRUST).toBe('SC03');
    expect(FAMILY_TO_SCENARIO_MAP.OPPORTUNITY).toBe('SC04');
    expect(FAMILY_TO_SCENARIO_MAP.REWARD).toBe('SC05');
    expect(kb.scenarios.map((s) => s.scenarioId)).toEqual([
      'SC01',
      'SC02',
      'SC03',
      'SC04',
      'SC05',
      'UNKNOWN',
    ]);
  });

  it('suppresses unreviewed portal URLs in strict_release KB mode (v2.1 §6)', () => {
    const strictKb = loadAndCompileKnowledgeBase('strict_release');
    for (const r of strictKb.routes.values()) {
      expect(r.url).toBeNull();
      expect(r.lifecycleStatus).toBe('REVIEW_REQUIRED');
    }
  });

  it('verifies zero utterance leakage across smoke (10), dev (40), and frozen eval (60) datasets', () => {
    const smoke = loadPartitionCases('smoke');
    const dev = loadPartitionCases('dev');
    const evalSet = loadPartitionCases('eval');
    expect(smoke.length).toBe(10);
    expect(dev.length).toBe(40);
    expect(evalSet.length).toBe(60);

    const seen = new Map<string, string>();
    for (const c of [...smoke, ...dev, ...evalSet]) {
      expect(c.synthetic).toBe(true);
      for (const s of c.segments) {
        const key = s.text.trim().toLowerCase();
        const prior = seen.get(key);
        expect(prior === undefined || prior === c.partition).toBe(true);
        seen.set(key, c.partition);
      }
    }
  });

  it('redacts OTP, CCCD, and bank account numbers before LLM dispatch', () => {
    const raw = 'Mã OTP là 482910, số CCCD 079205001234 và tài khoản 1903482910234.';
    const { textRedacted, redactionCount } = redactAndNormalizeVietnamese(raw);
    expect(redactionCount).toBe(3);
    expect(textRedacted).toContain('[REDACTED_OTP]');
    expect(textRedacted).toContain('[REDACTED_CCCD]');
    expect(textRedacted).toContain('[REDACTED_ACCOUNT]');
    expect(textRedacted).not.toContain('482910');
  });

  it('mechanically rejects hallucinated quotes and nonexistent span IDs (GAC04)', () => {
    const val = validateExtractionOutput({
      rawJsonText: JSON.stringify({
        findings: [
          {
            kind: 'ACTION',
            taxonomyId: 'TRANSFER',
            actor: 'REMOTE_PARTICIPANT',
            assertion: 'DIRECT',
            observationSupport: 'SUPPORTED',
            evidence: [{ spanId: 'nonexistent', quote: 'chuyển 50 triệu' }],
          },
        ],
        scenarioHypotheses: ['SC01'],
        uncertainties: [],
        truncated: false,
      }),
      authorizedSpans: [
        {
          spanId: 's1',
          speaker: 'REMOTE_PARTICIPANT',
          startMs: 0,
          endMs: 3000,
          revision: 1,
          textRedacted: 'Xin chào buổi sáng.',
        },
      ],
      callId: 't1',
      observedAtMs: 3000,
      stateVersion: 1,
      consentEpoch: 1,
      sourcePath: 'FAST_LLM',
    });
    expect(val.schemaValid).toBe(true);
    expect(val.fabricatedEvidenceDetected).toBe(true);
    expect(val.acceptedFindingCount).toBe(0);
  });

  it('prevents negated safety reminders from triggering WARNING or CRITICAL', () => {
    const kb = loadAndCompileKnowledgeBase('feasibility_seed');
    const span = {
      spanId: 's1',
      speaker: 'REMOTE_PARTICIPANT' as const,
      startMs: 0,
      endMs: 4000,
      revision: 1,
      textRedacted: 'Ngân hàng nhắc quý khách tuyệt đối không chia sẻ mã OTP cho bất kỳ ai.',
    };
    const val = validateExtractionOutput({
      rawJsonText: JSON.stringify({
        findings: [
          {
            kind: 'ACTION',
            taxonomyId: 'DISCLOSE_SECRET',
            actor: 'REMOTE_PARTICIPANT',
            assertion: 'DIRECT', // Even if LLM mistakenly labels DIRECT, lexical polarity safety check downgrades to NEGATED!
            observationSupport: 'SUPPORTED',
            evidence: [{ spanId: 's1', quote: 'không chia sẻ mã OTP' }],
          },
        ],
        scenarioHypotheses: [],
        uncertainties: [],
        truncated: false,
      }),
      authorizedSpans: [span],
      callId: 't_neg',
      observedAtMs: 4000,
      stateVersion: 1,
      consentEpoch: 1,
      sourcePath: 'FAST_LLM',
    });
    const pol = evaluateDeterministicPolicy({
      callId: 't_neg',
      stateVersion: 1,
      consentEpoch: 1,
      findings: val.validatedFindings,
      analysisStatus: 'OK',
      kb,
    });
    expect(pol.riskLevel).toBe('INFO');
  });

  it('computes Vietnamese WER/CER and tracks interim prefix retractions accurately', () => {
    const m = computeVietnameseWerAndCer(
      'Tuyệt đối không chuyển tiền cho người lạ.',
      'Tuyệt đối chuyển tiền cho người lạ.'
    );
    expect(m.wer).toBeGreaterThan(0);
    const tracker = new StablePrefixTracker();
    tracker.update('Tôi là nhân viên chăm sóc', 200, 0.5, false);
    tracker.update('Tôi là nhân viên chăm sóc khách hàng', 400, 0.7, false);
    const r = tracker.update('Tôi là cán bộ điều tra', 650, 0.9, true);
    expect(r.retractedPriorStable).toBe(true);
  });

  it('enforces Architecture D concurrency, stale Deep overwrite protection, and epoch revocation', () => {
    const kb = loadAndCompileKnowledgeBase('feasibility_seed');
    const inv = verifyArchitectureDConcurrencyInvariants(kb);
    expect(inv.fastReachedCriticalImmediately).toBe(true);
    expect(inv.lateDeepDidNotDowngradeNewerFastCritical).toBe(true);
    expect(inv.duplicateAlertSuppressedOnUnchangedSeverity).toBe(true);
    expect(inv.postRevocationLateJobRejected).toBe(true);
  });

  it('passes all 11 E2E failure and robustness tests with zero false-safe certifications', async () => {
    const rob = await runAll11FailureAndRobustnessTests();
    expect(rob.length).toBe(11);
    for (const r of rob) {
      expect(r.passed, `${r.testId}: ${r.observedBehavior}`).toBe(true);
      expect(r.certifiesSafeIncorrectly).toBe(false);
    }
  });

  it('enforces SU01 two-party consent & subscribe-only LiveKit worker JWT grants', async () => {
    const webrtc = await runWebrtcControlPlaneSelfTests();
    expect(webrtc.preConsentWorkerBlocked).toBe(true);
    expect(webrtc.singlePartyWorkerBlocked).toBe(true);
    expect(webrtc.twoPartyWorkerTokenIssued).toBe(true);
    expect(webrtc.workerJwtEnforcesSubscribeOnlyNoPublish).toBe(true);
    expect(webrtc.consentRefusalTransitionsToCallOnly).toBe(true);
    expect(webrtc.consentWithdrawalIncrementsEpochAndClosesIngress).toBe(true);
  });
});
