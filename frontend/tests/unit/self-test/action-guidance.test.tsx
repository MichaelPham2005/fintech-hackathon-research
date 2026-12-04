import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import {
  selectActionGuidance,
  selectObservationTone,
} from '@/domain/self-test/action-guidance';
import {
  ActionGuidance,
  CrossChannelRoadmap,
} from '@/components/self-test/workspace/action-guidance';
import { scenarioState } from './fixtures';
import { RiskAlertCard } from '@/components/self-test/workspace/ai-panels';

async function fixture() {
  const { run } = await scenarioState();
  run.transcript = [
    {
      id: 'speech',
      runId: run.id,
      speakerId: 'REMOTE_PARTICIPANT',
      speakerLabelVi: 'Người gọi',
      startedAtMs: 0,
      text: 'Hãy mở đường link để xác minh ngay.',
      isFinal: true,
      assertionType: 'direct',
    },
  ];
  run.evidence = [
    {
      id: 'e',
      utteranceId: 'speech',
      assertionType: 'direct',
      quote: run.transcript[0].text,
      source: 'current_run',
      status: 'validated',
      createdAt: '2026-12-03',
    },
  ];
  run.observations = [
    {
      id: 'o',
      code: 'OPEN_LINK',
      labelVi: 'Mở đường link',
      summaryVi: run.evidence[0].quote,
      evidenceIds: ['e'],
      status: 'validated',
      createdAt: '2026-12-03',
      updatedAt: '2026-12-03',
    },
  ];
  run.policyDecisions = [
    {
      id: 'p',
      level: 'warning',
      labelVi: 'Cảnh báo',
      summaryVi: 'Cần xác minh',
      observationIds: ['o'],
      reasonCodes: [],
      policyVersion: 'test',
      issuedAt: '2026-12-03',
    },
  ];
  return run;
}

it('binds action guidance to the supported policy and verbatim caller evidence', async () => {
  const run = await fixture();
  expect(selectActionGuidance(run)?.actions[0]).toMatchObject({
    code: 'OPEN_LINK',
    quote: run.evidence[0].quote,
  });
  render(<ActionGuidance run={run} />);
  expect(screen.getByText(run.evidence[0].quote)).toBeInTheDocument();
  expect(screen.getByText(/không đọc Zalo, SMS/)).toBeInTheDocument();
});

it('does not invent a link request from a Zalo-only invitation', async () => {
  const run = await fixture();
  const quote = 'Anh kết bạn Zalo để tôi hướng dẫn xác minh số dư.';
  run.transcript[0].text = quote;
  run.evidence[0].quote = quote;
  run.observations[0].code = 'AUTHORITY_CLAIM';
  run.observations[0].summaryVi = quote;
  expect(selectActionGuidance(run)).toBeUndefined();
  render(<ActionGuidance run={run} />);
  expect(screen.queryByRole('region')).not.toBeInTheDocument();
});

it.each(['negated', 'reported', 'uncertain', 'quoted', 'corrected'] as const)(
  'does not present %s speech as a direct risky request',
  async (assertion) => {
    const run = await fixture();
    run.policyDecisions[0].level = 'caution';
    run.evidence[0].assertionType = assertion;
    run.transcript[0].assertionType = assertion;
    expect(selectActionGuidance(run)).toBeUndefined();
    expect(selectObservationTone(run, run.observations[0])).not.toBe(
      'critical',
    );
  },
);

it.each([
  'user',
  'retracted',
  'stale',
  'uncertain',
  'unlinked',
  'info',
  'withdrawn',
] as const)('does not turn %s evidence into an action notice', async (kind) => {
  const run = await fixture();
  if (kind === 'user') run.transcript[0].speakerId = 'PROTECTED_USER';
  if (kind === 'retracted') run.evidence[0].status = 'retracted';
  if (kind === 'stale') run.transcript[0].text = 'Nội dung đã thay đổi.';
  if (kind === 'uncertain')
    run.observations[0].uncertaintyVi = 'Chưa rõ ý nghĩa';
  if (kind === 'unlinked') run.policyDecisions[0].observationIds = [];
  if (kind === 'info') run.policyDecisions[0].level = 'info';
  if (kind === 'withdrawn')
    run.policyDecisions.push({
      ...run.policyDecisions[0],
      id: 'new',
      level: 'info',
      observationIds: [],
    });
  expect(selectActionGuidance(run)).toBeUndefined();
});

it('renders a retained report as historical guidance without claiming an actual channel switch', async () => {
  const run = await fixture();
  run.status = 'completed';
  expect(selectActionGuidance(run)?.policy.id).toBe('p');
  render(<ActionGuidance run={run} />);
  expect(
    screen.queryByText(/đã chuyển kênh|đã mở Zalo/i),
  ).not.toBeInTheDocument();
});

it('does not assign a critical observation tone from its code name', async () => {
  const run = await fixture();
  run.observations[0].code = 'TRANSFER';
  expect(selectObservationTone(run, run.observations[0])).toBe('warning');
  run.observations[0].status = 'retracted';
  expect(selectObservationTone(run, run.observations[0])).toBe('neutral');
});

it('labels content checks and wallet handoff as future work', () => {
  render(<CrossChannelRoadmap />);
  expect(screen.getByText(/Chưa có trong MVP/)).toBeInTheDocument();
  expect(
    screen.getByText(/chưa tích hợp ví hoặc ngân hàng/i),
  ).toBeInTheDocument();
});

it('does not list unrelated reported observations as reasons for the current warning', async () => {
  const run = await fixture();
  run.transcript.push({
    ...run.transcript[0],
    id: 'reported-speech',
    assertionType: 'reported',
  });
  run.evidence.push({
    ...run.evidence[0],
    id: 'reported-evidence',
    utteranceId: 'reported-speech',
    assertionType: 'reported',
  });
  run.observations.push({
    ...run.observations[0],
    id: 'unrelated',
    code: 'TRANSFER',
    labelVi: 'Lời kể cũ',
    evidenceIds: ['reported-evidence'],
  });
  render(<RiskAlertCard run={run} />);
  expect(screen.queryByText('Lời kể cũ')).not.toBeInTheDocument();
});
