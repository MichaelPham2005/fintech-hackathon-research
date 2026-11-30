import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RiskAlertCard } from '@/components/self-test/workspace/ai-panels';
import { WarningDetailSheet } from '@/components/self-test/workspace/warning-detail-sheet';
import { TranscriptTimeline } from '@/components/self-test/workspace/transcript-timeline';
import {
  CapabilityReport,
  SelfTestResult,
} from '@/components/self-test/self-test-result';
import { SelfTestWorkspace } from '@/components/self-test/self-test-workspace';
import { BrowserRunSnapshotRepository } from '@/infrastructure/self-test/run-snapshots';
import { MockSelfTestService } from '@/mocks/mock-self-test-service';
import { mockScenarioCatalogue } from '@/mocks/scenario-catalogue';
import type { SelfTestRun } from '@/domain/self-test/run';
import { scenarioState, decide } from './self-test-fixture';
import { vi as texts } from '@/i18n/vi';

const { push } = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));
beforeEach(() => {
  sessionStorage.clear();
  push.mockReset();
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});
function WarningHarness({
  run,
  onSelect = () => undefined,
}: {
  run: SelfTestRun;
  onSelect?: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<string>();
  return (
    <>
      <button onClick={() => setOpen(true)}>{texts.warning.open}</button>
      <TranscriptTimeline
        run={run}
        selectedId={selected}
        onSelect={setSelected}
      />
      <WarningDetailSheet
        run={run}
        open={open}
        onClose={() => setOpen(false)}
        onEvidence={(id) => {
          onSelect(id);
          setSelected(id);
        }}
        pending={false}
        onAction={async () => true}
      />
    </>
  );
}
describe('warning evidence and keyboard boundaries', () => {
  it.each([
    ['otp-negation', 15000, 'info'],
    ['police-impersonation', 15000, 'caution'],
    ['police-impersonation', 32000, 'warning'],
    ['police-impersonation', 77000, 'critical'],
  ] as const)(
    'renders the %s run at %i as the supported %s variant',
    async (id, until, level) => {
      const state = await scenarioState(id, until);
      const view = render(<RiskAlertCard run={state.run} />);
      expect(view.container.querySelector('.ws-policy')).toHaveAttribute(
        'data-level',
        level,
      );
    },
  );

  it('restores focus to the opening control after Escape', async () => {
    vi.useFakeTimers();
    const state = await scenarioState('police-impersonation', 32000);
    render(<WarningHarness run={state.run} />);
    const opener = screen.getByRole('button', { name: texts.warning.open });
    opener.focus();
    fireEvent.click(opener);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    await act(async () => vi.advanceTimersByTimeAsync(0));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(opener).toHaveFocus();
  });
  it('links a quote to the exact utterance and transfers focus there after sheet close', async () => {
    vi.useFakeTimers();
    const state = await scenarioState('police-impersonation', 32000);
    const onSelect = vi.fn();
    render(<WarningHarness run={state.run} onSelect={onSelect} />);
    const opener = screen.getByRole('button', { name: texts.warning.open });
    opener.focus();
    fireEvent.click(opener);
    const quote = screen
      .getByRole('dialog')
      .querySelector('.ws-warning-quote')!;
    const utteranceId = state.run.evidence.at(-1)!.utteranceId;
    fireEvent.click(quote);
    await act(async () => vi.advanceTimersByTimeAsync(0));
    expect(onSelect).toHaveBeenCalledWith(utteranceId);
    expect(document.getElementById('utterance-' + utteranceId)).toHaveFocus();
    expect(document.getElementById('utterance-' + utteranceId)).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });
  it('announces CRITICAL assertively, provides verification guidance, and does not end automatically', async () => {
    const state = await scenarioState('police-impersonation', 77000);
    const onAction = vi.fn(async () => true);
    render(
      <WarningDetailSheet
        run={state.run}
        open
        onClose={() => undefined}
        onEvidence={() => undefined}
        pending={false}
        onAction={onAction}
        emergency
      />,
    );
    expect(screen.getByRole('alert')).toHaveAttribute('aria-live', 'assertive');
    fireEvent.click(
      screen.getByRole('button', { name: texts.warning.guidance }),
    );
    expect(screen.getByText(texts.warning.checklist[2])).toBeInTheDocument();
    expect(screen.getByText(texts.warning.emergency)).toBeInTheDocument();
    expect(onAction).not.toHaveBeenCalled();
  });
  it('shows an explicit unavailable-evidence state instead of an unsupported warning', async () => {
    const state = await scenarioState('police-impersonation', -1);
    render(
      <WarningDetailSheet
        run={state.run}
        open
        onClose={() => undefined}
        onEvidence={() => undefined}
        pending={false}
        onAction={async () => false}
      />,
    );
    expect(
      screen.getAllByText(texts.warning.evidenceUnavailable).length,
    ).toBeGreaterThan(0);
    expect(
      screen.getByRole('button', { name: texts.warning.continue }),
    ).toBeEnabled();
  });
});
describe('Result report and recovery', () => {
  it.each(['ui_simulation', 'replay_real_pipeline', 'live_pipeline'] as const)(
    'discloses %s without inventing proof or enabling Live Test',
    async (mode) => {
      const state = await scenarioState('police-impersonation', Infinity);
      render(
        <CapabilityReport
          run={{
            ...state.run,
            mode,
            technicalProof:
              mode === 'ui_simulation'
                ? { source: 'backend', usedPrecomputedVerdict: false }
                : undefined,
          }}
          scenario={mockScenarioCatalogue[0]}
          nextScenario={mockScenarioCatalogue[3]}
          liveEnabled={false}
          onRestart={() => undefined}
        />,
      );
      expect(
        screen.getByRole('link', { name: texts.result.contrast }),
      ).toHaveAttribute('href', '/self-test/otp-negation');
      expect(
        screen.getByRole('button', {
          name:
            texts.result.live + texts.workspace.separator + texts.result.soon,
        }),
      ).toBeDisabled();
      fireEvent.click(
        screen.getByRole('button', { name: texts.result.showProof }),
      );
      expect(screen.getByText(mode)).toBeInTheDocument();
      expect(
        screen.queryByText('Không dùng verdict tính sẵn'),
      ).not.toBeInTheDocument();
      expect(screen.queryByText('Xử lý qua AI thật')).not.toBeInTheDocument();
    },
  );
  it('shows measured backend proof only when supplied by a real-mode run', async () => {
    const state = await scenarioState('police-impersonation', Infinity);
    render(
      <CapabilityReport
        run={{
          ...state.run,
          mode: 'replay_real_pipeline',
          technicalProof: {
            source: 'backend',
            speechToTextProviderLabel: 'Speech provider',
            semanticModelLabel: 'semantic-v1',
            knowledgeVersion: 'knowledge-v1',
            measuredEndToEndLatencyMs: 160,
            usedPrecomputedVerdict: false,
          },
        }}
        scenario={mockScenarioCatalogue[0]}
        nextScenario={null}
        liveEnabled={false}
        onRestart={() => undefined}
      />,
    );
    fireEvent.click(
      screen.getByRole('button', { name: texts.result.showProof }),
    );
    expect(screen.getByText('Speech provider')).toBeInTheDocument();
    expect(screen.getByText('160 ms')).toBeInTheDocument();
    expect(screen.getByText('Không dùng verdict tính sẵn')).toBeInTheDocument();
  });
  it('loads a partial snapshot after refresh and resets the same run through the adapter', async () => {
    const state = decide(
      await scenarioState('police-impersonation', 32000),
      'end_and_verify',
    );
    const repository = new BrowserRunSnapshotRepository(sessionStorage);
    repository.save(state);
    const view = render(
      <SelfTestResult
        runId={state.run.id}
        scenario={mockScenarioCatalogue[0]}
        nextScenario={mockScenarioCatalogue[3]}
        initialRun={state.run}
        liveEnabled={false}
      />,
    );
    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent(
      texts.result.title,
    );
    expect(screen.getByText(texts.result.partial)).toBeInTheDocument();
    view.unmount();
    render(
      <SelfTestResult
        runId={state.run.id}
        scenario={mockScenarioCatalogue[0]}
        nextScenario={mockScenarioCatalogue[3]}
        initialRun={state.run}
        liveEnabled={false}
      />,
    );
    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent(
      texts.result.title,
    );
    fireEvent.click(screen.getByRole('button', { name: texts.result.restart }));
    await waitFor(() =>
      expect(push).toHaveBeenCalledWith(
        '/self-test/police-impersonation?run=' + state.run.id,
      ),
    );
    expect(
      repository.load(state.run.id, state.run.scenarioId)?.run.status,
    ).toBe('ready');
    expect(
      repository.load(state.run.id, state.run.scenarioId)?.run.evidence,
    ).toHaveLength(0);
  });
  it('offers a restart path when the snapshot is missing', async () => {
    render(
      <SelfTestResult
        runId={crypto.randomUUID()}
        scenario={mockScenarioCatalogue[0]}
        nextScenario={null}
        initialRun={null}
        liveEnabled={false}
      />,
    );
    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent(
      texts.result.missing,
    );
    expect(
      screen.getByRole('link', { name: texts.result.returnToScenario }),
    ).toHaveAttribute('href', '/self-test/police-impersonation');
  });
  it('keeps an in-session report usable when browser storage is blocked', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('Blocked');
    });
    const run = await new MockSelfTestService().createRun({
      scenarioId: 'police-impersonation',
      mode: 'ui_simulation',
      idempotencyKey: crypto.randomUUID(),
    });
    render(
      <SelfTestWorkspace
        scenario={mockScenarioCatalogue[0]}
        initialRun={run}
      />,
    );
    await act(async () =>
      fireEvent.click(
        within(
          screen.getByRole('region', { name: texts.workspace.controls }),
        ).getByRole('button', { name: texts.workspace.end }),
      ),
    );
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      texts.result.title,
    );
    expect(push).not.toHaveBeenCalled();
    expect(screen.getByText(texts.result.partial)).toBeInTheDocument();
  });
});
