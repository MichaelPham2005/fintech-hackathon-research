import { expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { InvestigationRecord } from '@/domain/self-test/investigation';
import { selfTestReducer } from '@/domain/self-test/reducer';
import { parseSelfTestEvent } from '@/infrastructure/self-test/event-validation';
import { InvestigationPanel } from '@/components/self-test/workspace/investigation-panel';
import {
  AiPanels,
  RiskAlertCard,
} from '@/components/self-test/workspace/ai-panels';
import { CapabilityReport } from '@/components/self-test/self-test-result';
import { mockScenarioCatalogue } from '@/mocks/scenario-catalogue';
import { selectCurrentRiskLevel } from '@/domain/self-test/selectors';
import { scenarioState } from './fixtures';
import { vi } from '@/i18n/vi';

async function fixture() {
  const state = await scenarioState();
  state.run.transcriptWatermark = 10;
  const source = {
    id: 'source',
    publisher: 'Nguồn kiểm thử',
    titleVi: 'Tài liệu kiểm thử',
    url: 'https://example.org/source',
    version: 'sha256:fixture',
    checkedAt: '2026-12-03',
    scopeVi: 'Phạm vi kiểm thử.',
  };
  const citation = {
    sourceId: source.id,
    sourceVersion: source.version,
    quoteVi: 'Trích dẫn đã đối chiếu trong dữ liệu kiểm thử.',
  };
  const card = {
    id: 'card',
    kind: 'external_knowledge' as const,
    version: '1',
    lifecycleStatus: 'ACTIVE' as const,
    statementVi: 'Hướng dẫn đã duyệt trong dữ liệu kiểm thử.',
    scopeLimitVi: 'Chỉ áp dụng trong phạm vi kiểm thử.',
    reviewedAt: '2026-12-03',
    reviewedBy: 'Synthetic fixture',
    sourceIds: [source.id],
    citations: [citation],
  };
  const record: InvestigationRecord = {
    id: 'job',
    decisionId: state.run.policyDecisions.at(-1)!.id,
    status: 'complete',
    reasonVi: 'Đối chiếu hướng dẫn phù hợp.',
    input: {
      consentEpoch: 1,
      stateVersion: 1,
      transcriptWatermark: 10,
      kbVersion: 'fixture',
      policyVersion: 'fixture',
      scenarioIds: ['SC01'],
      organizationIds: [],
      revisions: state.run.transcript.map((span) => ({
        spanId: span.id,
        revision: span.revision ?? 1,
      })),
    },
    informationGaps: ['safety_guidance'],
    synthesisCount: 1,
    toolCalls: [
      {
        id: 'tool-call',
        toolId: 'curated_knowledge',
        reasonVi: 'Thiếu hướng dẫn có nguồn.',
        query: { scenarioIds: ['SC01'], organizationIds: [] },
        status: 'complete',
        resultIds: [card.id],
        sourceIds: [source.id],
        sourceRefs: [
          {
            id: source.id,
            publisher: source.publisher,
            url: source.url,
            version: source.version,
            checkedAt: source.checkedAt,
          },
        ],
        startedAt: '2026-12-03T00:00:00Z',
        completedAt: '2026-12-03T00:00:00.010Z',
        latencyMs: 10,
      },
    ],
    explanation: {
      method: 'local_grounded',
      points: [
        {
          cardId: card.id,
          cardVersion: card.version,
          textVi: card.statementVi,
          scopeLimitVi: card.scopeLimitVi,
          citations: card.citations,
        },
      ],
      routeIds: [],
    },
    knowledge: {
      status: 'available',
      kbVersion: 'fixture',
      cards: [card],
      sources: [source],
      verificationRoutes: [],
      gaps: [],
    },
    startedAt: '2026-12-03T00:00:00Z',
    completedAt: '2026-12-03T00:00:00.020Z',
  };
  return { state, record };
}
function event(
  state: Awaited<ReturnType<typeof scenarioState>>,
  record: InvestigationRecord,
  offset = 1,
) {
  return parseSelfTestEvent({
    type: 'investigation.updated',
    investigation: record,
    runId: state.run.id,
    epoch: state.epoch,
    stateVersion: (state.stateVersion ?? 0) + offset,
    at: '2026-12-03T00:00:01Z',
    transcriptWatermark: state.run.transcriptWatermark,
  });
}

it('shows grounded guidance and actual tool/source traces outside the concise phone warning', async () => {
  const { state, record } = await fixture();
  const run = selfTestReducer(state, event(state, record)).run;
  render(
    <>
      <div data-testid="phone">
        <RiskAlertCard run={run} compact concise />
      </div>
      <InvestigationPanel run={run} />
    </>,
  );
  const phone = within(screen.getByTestId('phone'));
  expect(phone.queryByText(vi.investigation.title)).not.toBeInTheDocument();
  expect(
    phone.queryByText(record.explanation!.points[0].textVi),
  ).not.toBeInTheDocument();
  const panel = within(
    screen.getByRole('region', { name: vi.investigation.title }),
  );
  expect(panel.getByText(record.explanation!.points[0].textVi)).toBeVisible();
  expect(
    panel.getByText(record.explanation!.points[0].scopeLimitVi),
  ).toBeVisible();
  await userEvent.click(panel.getByText(vi.investigation.traces));
  expect(
    panel.getByText(vi.investigation.tools.curated_knowledge),
  ).toBeVisible();
  expect(panel.getByText(/10 ms/)).toBeVisible();
  expect(
    panel.getByText(
      vi.investigation.query + ': ' + vi.investigation.scenarioLabels.SC01,
    ),
  ).toBeVisible();
  expect(panel.queryByText(/"SC01"/)).not.toBeInTheDocument();
  expect(panel.queryByText(/sha256:/)).not.toBeInTheDocument();
  await userEvent.click(panel.getByText(vi.investigation.sources));
  expect(
    panel.getAllByRole('link', {
      name: /Nguồn kiểm thử · Tài liệu kiểm thử/,
    })[0],
  ).toHaveAttribute('href', 'https://example.org/source');
});

it('investigation failures preserve the existing warning, observations and call evidence', async () => {
  const { state, record } = await fixture();
  const failed: InvestigationRecord = {
    ...record,
    status: 'failed',
    errorCode: 'TOOL_FAILED',
    explanation: undefined,
    synthesisCount: 0,
    knowledge: {
      ...record.knowledge,
      status: 'unavailable',
      cards: [],
      sources: [],
      verificationRoutes: [],
    },
  };
  const next = selfTestReducer(state, event(state, failed));
  expect(selectCurrentRiskLevel(next.run)).toBe(
    selectCurrentRiskLevel(state.run),
  );
  expect(next.run.policyDecisions).toEqual(state.run.policyDecisions);
  expect(next.run.observations).toEqual(state.run.observations);
  expect(next.run.evidence).toEqual(state.run.evidence);
  render(<InvestigationPanel run={next.run} />);
  expect(screen.getByText(vi.investigation.errors.TOOL_FAILED)).toBeVisible();
});

it('revision changes withdraw explanations and late results cannot restore them', async () => {
  const { state, record } = await fixture();
  const accepted = selfTestReducer(state, event(state, record));
  const span = state.run.transcript[0];
  const changed = selfTestReducer(accepted, {
    type: 'transcript.upserted',
    runId: state.run.id,
    epoch: state.epoch,
    at: '2026-12-03T00:00:02Z',
    stateVersion: accepted.stateVersion! + 1,
    transcriptWatermark: 11,
    utterance: {
      ...span,
      revision: (span.revision ?? 1) + 1,
      text: 'Nội dung đã thay đổi.',
      isFinal: true,
    },
  });
  expect(changed.run.investigations![0].status).toBe('obsolete');
  expect(changed.run.investigations![0].explanation).toBeUndefined();
  const late = selfTestReducer(changed, event(changed, record));
  expect(late).toBe(changed);
  render(<InvestigationPanel run={late.run} />);
  expect(
    screen.queryByText(record.explanation!.points[0].textVi),
  ).not.toBeInTheDocument();
});

it('wire validation rejects ungrounded claims, changed source versions and exceeded budgets', async () => {
  const { state, record } = await fixture();
  const invented = structuredClone(record);
  invented.explanation!.points[0].textVi =
    'Danh tính người gọi đã được xác minh.';
  expect(() => event(state, invented)).toThrow();
  const changedSource = structuredClone(record);
  changedSource.knowledge.sources[0].version = 'changed';
  expect(() => event(state, changedSource)).toThrow();
  expect(() => event(state, { ...record, synthesisCount: 2 })).toThrow();
  expect(() =>
    event(state, {
      ...record,
      toolCalls: [
        record.toolCalls[0],
        record.toolCalls[0],
        record.toolCalls[0],
      ],
    }),
  ).toThrow();
});

it('workspace and completed report both include the real investigation panel', async () => {
  const { state, record } = await fixture();
  const run = selfTestReducer(state, event(state, record)).run;
  const scenario = mockScenarioCatalogue.find(
    (item) => item.id === run.scenarioId,
  )!;
  const view = render(
    <AiPanels run={run} onEvidence={() => {}} scenario={scenario} />,
  );
  expect(
    screen.getByRole('region', { name: vi.investigation.title }),
  ).toBeInTheDocument();
  view.rerender(
    <CapabilityReport
      run={{ ...run, status: 'completed' }}
      scenario={scenario}
      nextScenario={null}
      liveEnabled
      onRestart={() => {}}
    />,
  );
  expect(
    screen.getByRole('region', { name: vi.investigation.title }),
  ).toBeInTheDocument();
  expect(screen.getByText(record.explanation!.points[0].textVi)).toBeVisible();
});

it('missing source status is explicit and revocation clears all investigation content', async () => {
  const { state, record } = await fixture();
  const missing: InvestigationRecord = {
    ...record,
    status: 'unavailable',
    errorCode: 'NO_APPROVED_RESULT',
    synthesisCount: 0,
    explanation: undefined,
    knowledge: {
      status: 'unavailable',
      kbVersion: 'fixture',
      cards: [],
      sources: [],
      verificationRoutes: [],
      gaps: [{ id: 'missing-source', kind: 'source', status: 'missing' }],
    },
  };
  const next = selfTestReducer(state, event(state, missing));
  const view = render(<InvestigationPanel run={next.run} />);
  await userEvent.click(screen.getByText(vi.knowledge.gaps));
  expect(screen.getByText(vi.knowledge.gapStatus.missing)).toBeVisible();
  expect(screen.queryByText(/missing-source/)).not.toBeInTheDocument();
  const stopped = selfTestReducer(next, {
    type: 'run.snapshot',
    runId: next.run.id,
    epoch: 1,
    stateVersion: next.stateVersion! + 1,
    at: '2026-12-03T00:00:02Z',
    run: {
      ...next.run,
      status: 'stopped',
      protectionState: 'stopped',
      transcript: [],
      evidence: [],
      observations: [],
      policyDecisions: [],
      investigations: [],
      protectionStoppedAt: '2026-12-03T00:00:02Z',
    },
  });
  expect(stopped.run.investigations).toEqual([]);
  view.rerender(<InvestigationPanel run={stopped.run} />);
  expect(
    screen.queryByRole('region', { name: vi.investigation.title }),
  ).not.toBeInTheDocument();
});

it('shows policy hypotheses, opposing references and unknowns as a read-only call context', async () => {
  const { state, record } = await fixture();
  const span = state.run.transcript[0];
  record.context = {
    hypotheses: record.input.scenarioIds,
    supportingRefs: [],
    opposingRefs: [
      {
        findingId: 'corrected',
        spanId: span.id,
        revision: span.revision ?? 1,
        quoteVi: span.text,
        actor: 'REMOTE_PARTICIPANT',
        speaker: 'REMOTE_PARTICIPANT',
        assertion: 'NEGATED',
        status: 'RETRACTED',
        validity: 'current',
      },
    ],
    unknowns: ['Danh tính người gọi chưa được xác minh.'],
    identityVerificationStatus: 'UNVERIFIED',
  };
  const next = selfTestReducer(state, event(state, record));
  expect(next.run.policyDecisions).toEqual(state.run.policyDecisions);
  render(<InvestigationPanel run={next.run} />);
  await userEvent.click(screen.getByText(vi.investigation.context));
  const panel = within(
    screen.getByRole('region', { name: vi.investigation.title }),
  );
  expect(panel.getByText(vi.investigation.opposing)).toBeVisible();
  expect(panel.getByText(span.text)).toBeVisible();
  expect(
    panel.getByText('Danh tính người gọi chưa được xác minh.'),
  ).toBeVisible();
});
