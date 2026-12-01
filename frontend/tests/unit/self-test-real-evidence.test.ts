import { expect, it } from 'vitest';
import { isEvidenceGrounded } from '@/domain/shared/analysis-selectors';
import type {
  AnalysisSnapshot,
  EvidenceReference,
} from '@/domain/shared/analysis';

it('binds each assertion to the exact clause in a mixed-polarity replay turn', () => {
  const text = 'Giữ kín mã OTP. Hãy chuyển tiền.';
  const quote = 'Hãy chuyển tiền.';
  const run: AnalysisSnapshot = {
    id: 'r',
    mode: 'replay_real_pipeline',
    stages: [],
    evidence: [],
    observations: [],
    policyDecisions: [],
    transcript: [
      {
        id: 's',
        runId: 'r',
        speakerId: 'caller',
        speakerLabelVi: 'Người gọi',
        startedAtMs: 0,
        isFinal: true,
        text,
        assertionClauses: [
          {
            start: text.indexOf(quote),
            end: text.length,
            assertionType: 'direct',
          },
        ],
      },
    ],
  };
  const evidence: EvidenceReference = {
    id: 'e',
    utteranceId: 's',
    source: 'current_run',
    assertionType: 'direct',
    quote,
    status: 'validated',
    createdAt: new Date(0).toISOString(),
  };
  expect(isEvidenceGrounded(run, evidence)).toBe(true);
  expect(
    isEvidenceGrounded(run, { ...evidence, quote: 'Giữ kín mã OTP.' }),
  ).toBe(false);
  expect(
    isEvidenceGrounded(run, { ...evidence, assertionType: 'negated' }),
  ).toBe(false);
});
