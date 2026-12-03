import { expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { PolicyDecision } from '@/domain/shared/analysis';
import type { KnowledgePresentation } from '@/domain/self-test/knowledge';
import { KnowledgePanel } from '@/components/self-test/workspace/knowledge-panel';
import { AiPanels } from '@/components/self-test/workspace/ai-panels';
import { CapabilityReport } from '@/components/self-test/self-test-result';
import { parseSelfTestEvent } from '@/infrastructure/self-test/event-validation';
import { selectCurrentRiskLevel } from '@/domain/self-test/selectors';
import { mockScenarioCatalogue } from '@/mocks/scenario-catalogue';
import { scenarioState } from './fixtures';
import { vi } from '@/i18n/vi';

const policy: PolicyDecision = {
  id: 'policy',
  level: 'critical',
  labelVi: 'Rủi ro',
  summaryVi: 'Yêu cầu cần xác minh.',
  reasonCodes: ['existing-rule'],
  observationIds: [],
  policyVersion: 'v1',
  issuedAt: '2026-12-03T00:00:00Z',
};
const knowledge: KnowledgePresentation = {
  status: 'available',
  kbVersion: 'fixture-v1',
  gaps: [],
  sources: [
    {
      id: 'source',
      titleVi: 'Tài liệu kiểm thử',
      publisher: 'Đơn vị kiểm thử',
      url: 'https://example.org/source',
      scopeVi: 'Phạm vi của nguồn kiểm thử.',
      checkedAt: '2026-12-03',
      version: 'sha256:fixture',
    },
  ],
  cards: [
    {
      id: 'fact',
      kind: 'external_knowledge',
      statementVi:
        'Hướng dẫn nguồn ngoài đã được duyệt trong dữ liệu kiểm thử.',
      scopeLimitVi: 'Chỉ áp dụng trong phạm vi đã nêu.',
      version: '1.0.0',
      lifecycleStatus: 'ACTIVE',
      reviewedAt: '2026-12-03',
      reviewedBy: 'Fixture reviewer',
      sourceIds: ['source'],
      citations: [
        {
          sourceId: 'source',
          sourceVersion: 'sha256:fixture',
          quoteVi: 'Trích dẫn từ tài liệu kiểm thử.',
        },
      ],
    },
  ],
  verificationRoutes: [
    {
      id: 'route',
      kind: 'USER_SELECTED_CONTACT',
      labelVi: 'Người thân qua số đã lưu',
      url: null,
      scopeLimitVi: 'Bạn tự chọn liên hệ.',
      lifecycleStatus: 'ACTIVE',
      version: '1.0.0',
      reviewedAt: '2026-12-03',
      reviewedBy: 'Fixture reviewer',
      sourceIds: ['source'],
    },
  ],
};

it('presents external knowledge with scope, source citations and a user-selected verification route', async () => {
  render(<KnowledgePanel policy={{ ...policy, knowledge }} />);
  const panel = within(
    screen.getByRole('region', { name: vi.knowledge.title }),
  );
  expect(panel.getByText(knowledge.cards[0].statementVi)).toBeVisible();
  expect(panel.getByText(knowledge.cards[0].scopeLimitVi)).toBeVisible();
  await userEvent.click(panel.getAllByText(vi.knowledge.sources)[0]);
  const links = panel.getAllByRole('link');
  expect(links[0]).toHaveAttribute('href', 'https://example.org/source');
  expect(panel.getByText('Trích dẫn từ tài liệu kiểm thử.')).toBeVisible();
  expect(panel.getByText('Người thân qua số đã lưu')).toBeVisible();
  expect(
    panel.queryByRole('link', { name: 'Người thân qua số đã lưu' }),
  ).not.toBeInTheDocument();
});

it('keeps pending knowledge explicit and supplies no unchecked statements or links', () => {
  render(
    <KnowledgePanel
      policy={{
        ...policy,
        knowledge: {
          ...knowledge,
          status: 'pending_review',
          cards: [],
          sources: [],
          verificationRoutes: [],
          gaps: [{ kind: 'fact', id: 'fact', status: 'review_required' }],
        },
      }}
    />,
  );
  expect(
    screen.getByText(
      vi.knowledge.pending + vi.workspace.space + vi.knowledge.genericAdvice,
    ),
  ).toBeVisible();
  expect(
    screen.queryByText(knowledge.cards[0].statementVi),
  ).not.toBeInTheDocument();
  expect(screen.queryByRole('link')).not.toBeInTheDocument();
});

it('handles older policy records with an explicit missing-knowledge status', () => {
  render(<KnowledgePanel policy={policy} />);
  expect(
    screen.getByText(
      vi.knowledge.unavailable +
        vi.workspace.space +
        vi.knowledge.genericAdvice,
    ),
  ).toBeVisible();
  expect(screen.queryByRole('link')).not.toBeInTheDocument();
});

it('malformed external knowledge cannot change the existing risk decision', () => {
  const parsed = parseSelfTestEvent({
    type: 'policy.issued',
    runId: 'run',
    epoch: 0,
    at: policy.issuedAt,
    decision: {
      ...policy,
      knowledge: {
        ...knowledge,
        sources: [{ ...knowledge.sources[0], url: 'javascript:alert(1)' }],
      },
    },
  });
  expect(parsed.type).toBe('policy.issued');
  if (parsed.type !== 'policy.issued')
    throw new Error('Unexpected fixture event');
  expect(parsed.decision.level).toBe(policy.level);
  expect(parsed.decision.reasonCodes).toEqual(policy.reasonCodes);
  render(<KnowledgePanel policy={parsed.decision} />);
  expect(screen.queryByRole('link')).not.toBeInTheDocument();
  expect(
    screen.queryByText(knowledge.cards[0].statementVi),
  ).not.toBeInTheDocument();
});

it('external knowledge cannot be supplied as call evidence', () => {
  expect(() =>
    parseSelfTestEvent({
      type: 'evidence.upserted',
      runId: 'run',
      epoch: 0,
      at: policy.issuedAt,
      evidence: {
        id: 'evidence',
        utteranceId: 'source',
        quote: 'Nguồn ngoài',
        assertionType: 'direct',
        source: 'external_knowledge',
        status: 'validated',
        createdAt: policy.issuedAt,
      },
    }),
  ).toThrow('Invalid Self-Test event');
});

it('shows the same knowledge in the live analysis panel and completed report without altering call evidence', async () => {
  const { run } = await scenarioState();
  const originalEvidence = structuredClone(run.evidence);
  const risk = selectCurrentRiskLevel(run);
  run.policyDecisions.at(-1)!.knowledge = knowledge;
  expect(selectCurrentRiskLevel(run)).toBe(risk);
  const { unmount } = render(
    <AiPanels run={run} onEvidence={() => undefined} />,
  );
  expect(screen.getByText(knowledge.cards[0].statementVi)).toBeVisible();
  unmount();
  render(
    <CapabilityReport
      run={{ ...run, status: 'completed' }}
      scenario={mockScenarioCatalogue[0]}
      nextScenario={null}
      liveEnabled={false}
      onRestart={() => undefined}
    />,
  );
  expect(screen.getByText(knowledge.cards[0].statementVi)).toBeVisible();
  expect(run.evidence).toEqual(originalEvidence);
});
