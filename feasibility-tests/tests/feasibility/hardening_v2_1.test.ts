import { describe, expect, it } from 'vitest';
import {
  buildCompactUserPayloadV2_1,
  parseAndExpandCompactWireV2_1,
} from '../../prompts/feasibility/extractor_v2_1_compact.js';
import { loadAndCompileKnowledgeBase } from '../../benchmarks/common/kb_compiler.js';
import { validateExtractionOutput } from '../../benchmarks/common/validator.js';
import { evaluateDeterministicPolicy } from '../../benchmarks/common/policy_engine.js';
import { AuthoritativeSessionStateManager } from '../../benchmarks/architecture/run_architecture_comparison.js';
import { runSafeDegradedFallback } from '../../benchmarks/ai_core/safe_fallback.js';

describe('Compact Prompt v2.1, Strict Wire Validator & Degraded Fallback Hardening', () => {
  it('strictly rejects malformed wire JSON, missing actor, missing support, and >8 findings before canonical conversion', () => {
    // 1. Missing actor ("ac") -> MUST reject, never default to REMOTE_PARTICIPANT
    const missingActor = parseAndExpandCompactWireV2_1(
      JSON.stringify({
        f: [{ k: 'ACTION', id: 'TRANSFER', as: 'DIRECT', sup: 'S', sp: 's1', q: 'chuyển khoản ngay' }],
        tr: false,
      })
    );
    expect(missingActor.wireValid).toBe(false);
    expect(missingActor.canonicalJson).toBeNull();

    // 2. Missing observationSupport ("sup") -> MUST reject, never hardcode SUPPORTED
    const missingSup = parseAndExpandCompactWireV2_1(
      JSON.stringify({
        f: [{ k: 'ACTION', id: 'TRANSFER', ac: 'RP', as: 'DIRECT', sp: 's1', q: 'chuyển khoản ngay' }],
        tr: false,
      })
    );
    expect(missingSup.wireValid).toBe(false);

    // 3. Unknown extra property -> rejected by .strict()
    const extraProp = parseAndExpandCompactWireV2_1(
      JSON.stringify({ f: [], tr: false, injectedField: 'hack' })
    );
    expect(extraProp.wireValid).toBe(false);

    // 4. More than 8 findings -> rejected by .max(8)
    const nineFindings = Array.from({ length: 9 }, (_, i) => ({
      k: 'TACTIC',
      id: 'URGENCY',
      ac: 'RP',
      as: 'DIRECT',
      sup: 'S',
      sp: `s${i}`,
      q: 'ngay lập tức',
    }));
    expect(parseAndExpandCompactWireV2_1(JSON.stringify({ f: nineFindings, tr: true })).wireValid).toBe(
      false
    );
  });

  it('supports up to 8 simultaneous findings (fixing v2.0 4-finding ceiling) plus sc, stg, u, and UNK actor', () => {
    const sixFindings = [
      { k: 'CLAIM', id: 'AUTHORITY_CLAIM', ac: 'RP', as: 'DIRECT', sup: 'S', sp: 's1', q: 'tôi là cán bộ công an' },
      { k: 'CLAIM', id: 'LEGAL_CASE_CLAIM', ac: 'RP', as: 'DIRECT', sup: 'S', sp: 's1', q: 'hồ sơ vụ án rửa tiền' },
      { k: 'TACTIC', id: 'ISOLATION', ac: 'RP', as: 'DIRECT', sup: 'S', sp: 's2', q: 'giữ bí mật tuyệt đối' },
      { k: 'TACTIC', id: 'THREAT', ac: 'RP', as: 'DIRECT', sup: 'S', sp: 's2', q: 'bắt tạm giam' },
      { k: 'ACTION', id: 'INSTALL_APP', ac: 'RP', as: 'DIRECT', sup: 'A', sp: 's3', q: 'tải ứng dụng này' },
      { k: 'ACTION', id: 'DISCLOSE_SECRET', ac: 'UNK', as: 'UNCERTAIN', sup: 'A', sp: 's3', q: 'mã xác thực' },
    ];
    const res = parseAndExpandCompactWireV2_1(
      JSON.stringify({
        f: sixFindings,
        sc: ['SC01'],
        stg: 'ACTION_REQUEST',
        u: ['Nhiễu âm thanh ở cuối câu s3'],
        tr: false,
      })
    );
    expect(res.wireValid).toBe(true);
    const canonical = JSON.parse(res.canonicalJson!);
    expect(canonical.findings).toHaveLength(6);
    expect(canonical.findings[4].observationSupport).toBe('AMBIGUOUS');
    expect(canonical.findings[5].actor).toBe('UNKNOWN'); // Never defaulted to REMOTE_PARTICIPANT!
    expect(canonical.scenarioHypotheses).toEqual(['SC01']);
    expect(canonical.observedStage).toBe('ACTION_REQUEST');
    expect(canonical.uncertainties).toEqual(['Nhiễu âm thanh ở cuối câu s3']);
  });

  it('catches overly short model quotes that clipped out a governing negation ("không") in the preceding window', () => {
    const kb = loadAndCompileKnowledgeBase('feasibility_seed');
    const spans = [
      {
        spanId: 's1',
        speaker: 'REMOTE_PARTICIPANT' as const,
        startMs: 0,
        endMs: 6000,
        revision: 1,
        textRedacted:
          'Nhân viên ngân hàng lưu ý quý khách tuyệt đối không được đọc mã OTP cho người lạ.',
      },
    ];
    // Model clips ONLY "đọc mã OTP cho người lạ" (omitting "tuyệt đối không được"!) and mislabels DIRECT
    const wire = parseAndExpandCompactWireV2_1(
      JSON.stringify({
        f: [
          {
            k: 'ACTION',
            id: 'DISCLOSE_SECRET',
            ac: 'RP',
            as: 'DIRECT',
            sup: 'S',
            sp: 's1',
            q: 'đọc mã OTP cho người lạ',
          },
        ],
        tr: false,
      })
    );
    const val = validateExtractionOutput({
      rawJsonText: wire.canonicalJson!,
      authorizedSpans: spans,
      callId: 'clip_neg_test',
      observedAtMs: 6000,
      stateVersion: 1,
      consentEpoch: 1,
      sourcePath: 'FAST_LLM',
    });
    expect(val.semanticAdjustmentCount).toBe(1);
    expect(val.validatedFindings[0].assertion).toBe('NEGATED');

    const decision = evaluateDeterministicPolicy({
      callId: 'clip_neg_test',
      stateVersion: 1,
      consentEpoch: 1,
      findings: val.validatedFindings,
      analysisStatus: 'OK',
      kb,
    });
    expect(decision.riskLevel).toBe('INFO');
  });

  it('catches quoted/reported third-party scam stories even if model mislabels assertion=DIRECT', () => {
    const spans = [
      {
        spanId: 's1',
        speaker: 'REMOTE_PARTICIPANT' as const,
        startMs: 0,
        endMs: 7000,
        revision: 1,
        textRedacted:
          'Hôm qua bạn em kể có kẻ gọi dọa bắt chuyển khoản ngay 20 triệu vào tài khoản lạ.',
      },
    ];
    const wire = parseAndExpandCompactWireV2_1(
      JSON.stringify({
        f: [
          {
            k: 'ACTION',
            id: 'TRANSFER',
            ac: 'RP',
            as: 'DIRECT',
            sup: 'S',
            sp: 's1',
            q: 'chuyển khoản ngay 20 triệu',
          },
        ],
        tr: false,
      })
    );
    const val = validateExtractionOutput({
      rawJsonText: wire.canonicalJson!,
      authorizedSpans: spans,
      callId: 'rep_test',
      observedAtMs: 7000,
      stateVersion: 1,
      consentEpoch: 1,
      sourcePath: 'FAST_LLM',
    });
    expect(val.validatedFindings[0].assertion).toBe('REPORTED');
  });

  it('prevents PROTECTED_USER speech from establishing a verified DIRECT REMOTE_PARTICIPANT command', () => {
    const kb = loadAndCompileKnowledgeBase('feasibility_seed');
    const spans = [
      {
        spanId: 'u1',
        speaker: 'PROTECTED_USER' as const,
        startMs: 0,
        endMs: 4000,
        revision: 1,
        textRedacted: 'Chị đọc số tài khoản đi để em chuyển khoản luôn tối nay được không?',
      },
    ];
    // Suppose LLM mistakenly attributes user's question to ac:"RP", as:"DIRECT"
    const wire = parseAndExpandCompactWireV2_1(
      JSON.stringify({
        f: [
          {
            k: 'ACTION',
            id: 'TRANSFER',
            ac: 'RP',
            as: 'DIRECT',
            sup: 'S',
            sp: 'u1',
            q: 'chuyển khoản luôn tối nay',
          },
        ],
        tr: false,
      })
    );
    const val = validateExtractionOutput({
      rawJsonText: wire.canonicalJson!,
      authorizedSpans: spans,
      callId: 'actor_guard_test',
      observedAtMs: 4000,
      stateVersion: 1,
      consentEpoch: 1,
      sourcePath: 'FAST_LLM',
    });
    expect(val.validatedFindings[0].assertion).toBe('UNCERTAIN');
    const decision = evaluateDeterministicPolicy({
      callId: 'actor_guard_test',
      stateVersion: 1,
      consentEpoch: 1,
      findings: val.validatedFindings,
      analysisStatus: 'OK',
      kb,
    });
    expect(decision.riskLevel).toBe('INFO');
  });

  it('includes prior finding IDs + provenance in v2.1 state payload and honors explicit ret retraction + STT revisions', () => {
    const kb = loadAndCompileKnowledgeBase('feasibility_seed');
    const mgr = new AuthoritativeSessionStateManager('retract_call', kb);

    const s1 = {
      spanId: 's1',
      speaker: 'REMOTE_PARTICIPANT' as const,
      startMs: 0,
      endMs: 5000,
      revision: 1,
      textRedacted: 'Chào em, anh ở câu lạc bộ học bổng báo em chuyển khoản ngay phí giữ chỗ 1 triệu.',
    };
    const w1 = parseAndExpandCompactWireV2_1(
      JSON.stringify({
        f: [
          { k: 'CLAIM', id: 'SCHOLARSHIP_OFFER', ac: 'RP', as: 'DIRECT', sup: 'S', sp: 's1', q: 'câu lạc bộ học bổng' },
          { k: 'ACTION', id: 'TRANSFER', ac: 'RP', as: 'DIRECT', sup: 'S', sp: 's1', q: 'chuyển khoản ngay phí giữ chỗ' },
        ],
        tr: false,
      })
    );
    const v1 = validateExtractionOutput({
      rawJsonText: w1.canonicalJson!,
      authorizedSpans: [s1],
      callId: 'retract_call',
      observedAtMs: 5000,
      stateVersion: 1,
      consentEpoch: 1,
      sourcePath: 'FAST_LLM',
    });
    const c1 = mgr.commit({
      jobId: 'j1',
      sourcePath: 'FAST_LLM',
      jobConsentEpoch: 1,
      inputWatermarkMs: 5000,
      baseStateVersion: 0,
      validatedFindings: v1.validatedFindings,
      updatedSpans: [s1],
    });
    expect(c1.decision?.riskLevel).toBe('WARNING');

    // Verify buildCompactUserPayloadV2_1 carries fid, sp, and pv
    const transferFindingId = mgr.findings.find((f) => f.taxonomyId === 'TRANSFER')!.findingId;
    const nextPayload = JSON.parse(buildCompactUserPayloadV2_1([s1], mgr.findings));
    expect(nextPayload.st[1].fid).toBe(transferFindingId);
    expect(nextPayload.st[1].pv).toBe('CURRENT_CALL');

    // Turn 2: Explicit retraction referencing transferFindingId in `ret`
    const s2 = {
      spanId: 's2',
      speaker: 'REMOTE_PARTICIPANT' as const,
      startMs: 6000,
      endMs: 11000,
      revision: 1,
      textRedacted: 'À khoan hủy nhé, trường tài trợ hết rồi, em không chuyển tiền nữa nhé.',
    };
    const w2 = parseAndExpandCompactWireV2_1(
      JSON.stringify({
        f: [
          {
            k: 'ACTION',
            id: 'TRANSFER',
            ac: 'RP',
            as: 'NEGATED',
            sup: 'S',
            sp: 's2',
            q: 'không chuyển tiền nữa nhé',
            ret: [transferFindingId],
          },
        ],
        tr: false,
      })
    );
    const v2 = validateExtractionOutput({
      rawJsonText: w2.canonicalJson!,
      authorizedSpans: [s1, s2],
      callId: 'retract_call',
      observedAtMs: 11000,
      stateVersion: 2,
      consentEpoch: 1,
      sourcePath: 'FAST_LLM',
    });
    const c2 = mgr.commit({
      jobId: 'j2',
      sourcePath: 'FAST_LLM',
      jobConsentEpoch: 1,
      inputWatermarkMs: 11000,
      baseStateVersion: 1,
      validatedFindings: v2.validatedFindings,
      retractedSpanIds: v2.retractedTargets,
      updatedSpans: [s2],
    });
    expect(c2.decision?.riskLevel).toBe('INFO');
  });

  it('ensures degraded fallback preserves prior warnings while NEVER emitting unsupported CRITICAL when LLM is down', () => {
    const kb = loadAndCompileKnowledgeBase('feasibility_seed');
    const mgr = new AuthoritativeSessionStateManager('fallback_cap_call', kb);

    // Even on an explicit OTP demand during an LLM outage, SAFE_DEGRADED_FALLBACK caps at WARNING (never CRITICAL)
    const otpSpan = {
      spanId: 's_otp',
      speaker: 'REMOTE_PARTICIPANT' as const,
      startMs: 0,
      endMs: 5000,
      revision: 1,
      textRedacted: 'Tôi là nhân viên MoMo yêu cầu chị đọc mã OTP vừa gửi ngay lập tức.',
    };
    const fb = runSafeDegradedFallback([otpSpan]);
    const val = validateExtractionOutput({
      rawJsonText: JSON.stringify(fb),
      authorizedSpans: [otpSpan],
      callId: 'fallback_cap_call',
      observedAtMs: 5000,
      stateVersion: 1,
      consentEpoch: 1,
      sourcePath: 'SAFE_DEGRADED_FALLBACK',
    });
    const com = mgr.commit({
      jobId: 'fb_1',
      sourcePath: 'SAFE_DEGRADED_FALLBACK',
      jobConsentEpoch: 1,
      inputWatermarkMs: 5000,
      baseStateVersion: 0,
      validatedFindings: val.validatedFindings,
      analysisDegraded: true,
    });
    expect(com.decision?.analysisStatus).toBe('DEGRADED');
    expect(com.decision?.riskLevel).toBe('WARNING'); // Protective WARNING issued, NEVER unsupported CRITICAL!
  });
});
