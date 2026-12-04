vi.mock('@/app/self-test/[scenarioId]/actions', () => ({
  restartSelfTestRun: vi.fn(),
}));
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
import {
  AiPanels,
  RiskAlertCard,
} from '@/components/self-test/workspace/ai-panels';
import {
  PhoneWarningReport,
  PhoneCallReport,
} from '@/components/self-test/workspace/phone-report';
import {
  PhoneFrame,
  ProtectedPhoneSurface,
} from '@/components/self-test/workspace/protected-phone-surface';
import {
  CapabilityReport,
  SelfTestResult,
} from '@/components/self-test/self-test-result';
import { SelfTestWorkspace } from '@/components/self-test/self-test-workspace';
import { BrowserRunSnapshotRepository } from '@/infrastructure/self-test/run-snapshots';
import { MockSelfTestService } from '@/mocks/mock-self-test-service';
import { BackendSelfTestClient } from '@/infrastructure/self-test/backend-client';
import { mockScenarioCatalogue } from '@/mocks/scenario-catalogue';
import type { SelfTestRun, UserAction } from '@/domain/self-test/run';
import { scenarioState, decide } from './fixtures';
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
  onAction = async () => true,
}: {
  run: SelfTestRun;
  onAction?: (action: UserAction) => Promise<boolean>;
}) {
  const [open, setOpen] = useState(false);
  return (
    <ProtectedPhoneSurface
      run={run}
      scenario={mockScenarioCatalogue[0]}
      warningOpen={open}
      onWarning={() => setOpen(true)}
      onCloseWarning={() => setOpen(false)}
      onStop={() => undefined}
      onStart={() => undefined}
      onRestart={() => undefined}
      disabled={false}
      actionError={false}
      pending={false}
      onAction={onAction}
    />
  );
}
describe('warning evidence and keyboard boundaries', () => {
  it('uses a compact monitoring pill without a warning-details action for informational speech', async () => {
    const state = await scenarioState('otp-negation', 32000);
    const view = render(<WarningHarness run={state.run} />);
    expect(
      view.container.querySelector('.ws-monitoring-pill'),
    ).toBeInTheDocument();
    expect(
      view.container.querySelector('.ws-phone-headsup'),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: texts.warning.open }),
    ).not.toBeInTheDocument();
  });
  it('minimizes a heads-up warning without retracting the risk or hiding call controls', async () => {
    const state = await scenarioState('police-impersonation', 32000);
    const view = render(<WarningHarness run={state.run} />);
    const collapse = screen.getByRole('button', {
      name: texts.selfTestLive.minimizeAlert,
    });
    expect(collapse).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(collapse);
    expect(
      screen.getByRole('button', { name: texts.selfTestLive.expandAlert }),
    ).toHaveAttribute('aria-expanded', 'false');
    expect(view.container.querySelector('.ws-phone-headsup')).toHaveAttribute(
      'data-level',
      'warning',
    );
    expect(view.container.querySelector('.ws-call-footer')).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole('button', { name: texts.selfTestLive.expandAlert }),
    );
    expect(
      screen.getByRole('button', { name: texts.warning.open }),
    ).toBeInTheDocument();
  });
  it('renders the current Ho Chi Minh time in the phone status bar', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-01T06:30:00.000Z'));
    const view = render(<PhoneFrame title="Cuộc gọi">Nội dung</PhoneFrame>);

    expect(
      view.container.querySelector('.ws-phone-system span')?.textContent,
    ).toBe('13:30');
  });

  it('shakes the phone once when a new warning decision arrives', async () => {
    const safe = await scenarioState('police-impersonation', 15000);
    const warning = await scenarioState('police-impersonation', 32000);
    const view = render(<WarningHarness run={safe.run} />);
    const phone = view.container.querySelector('.ws-phone-frame');

    expect(phone).toHaveAttribute('data-shaking', 'false');
    view.rerender(<WarningHarness run={warning.run} />);
    await waitFor(() => expect(phone).toHaveAttribute('data-shaking', 'true'));
  });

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

  it('shows the short deterministic action on the phone instead of the full policy explanation', async () => {
    const state = await scenarioState('police-impersonation', 77000);
    const latest = state.run.policyDecisions.at(-1)!;
    const action = 'Ngắt cuộc gọi và tự gọi số chính thức để xác minh.';
    const run = {
      ...state.run,
      policyDecisions: [
        ...state.run.policyDecisions.slice(0, -1),
        { ...latest, actionVi: action },
      ],
    };
    render(
      <PhoneWarningReport
        run={run}
        onClose={vi.fn()}
        onAction={vi.fn(async () => true)}
        pending={false}
      />,
    );

    expect(screen.getByText(action)).toBeInTheDocument();
    expect(screen.queryByText(latest.summaryVi)).not.toBeInTheDocument();
  });

  it('keeps warning details inside the phone without a modal and restores focus on return', async () => {
    const state = await scenarioState('police-impersonation', 32000);
    const onAction = vi.fn(async () => true);
    render(<WarningHarness run={state.run} onAction={onAction} />);
    const opener = screen.getByRole('button', { name: texts.warning.open });
    opener.focus();
    fireEvent.click(opener);
    const report = screen.getByRole('region', {
      name: texts.warning.reportTitle,
    });
    expect(report.closest('.ws-phone-screen')).not.toBeNull();
    expect(
      within(report).getByRole('heading', {
        name: texts.workspace.warningTitle,
      }),
    ).toHaveFocus();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    fireEvent.click(
      screen.getByRole('button', { name: texts.warning.returnToCall }),
    );
    expect(
      screen.queryByRole('region', { name: texts.warning.reportTitle }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: texts.warning.open }),
    ).toHaveFocus();
    expect(onAction).not.toHaveBeenCalled();
  });
  it('keeps phone content concise with only two actions and no evidence or guidance controls', async () => {
    const state = await scenarioState('police-impersonation', 32000);
    render(<WarningHarness run={state.run} />);
    const opener = screen.getByRole('button', { name: texts.warning.open });
    opener.focus();
    fireEvent.click(opener);
    const report = screen.getByRole('region', {
      name: texts.warning.reportTitle,
    });
    expect(report.querySelectorAll('.ws-critical-signs li')).toHaveLength(2);
    expect(report.querySelectorAll('.ws-warning-quote')).toHaveLength(0);
    const controls = report
      .closest('.ws-phone-screen')!
      .querySelector('.ws-warning-controls') as HTMLElement;
    expect(within(controls).getAllByRole('button')).toHaveLength(2);
    expect(report.contains(controls)).toBe(false);
    expect(
      within(report).queryByRole('button', { name: texts.warning.continue }),
    ).not.toBeInTheDocument();
    expect(
      within(report).queryByRole('button', { name: texts.warning.guidance }),
    ).not.toBeInTheDocument();
    expect(window.location.hash).toBe('');
  });
  it('keeps detailed evidence and emergency verification guidance outside the phone', async () => {
    const state = await scenarioState('police-impersonation', 77000);
    const onAction = vi.fn(async () => true);
    render(
      <>
        <PhoneWarningReport
          run={state.run}
          onClose={() => undefined}
          pending={false}
          onAction={onAction}
        />
        <AiPanels
          run={state.run}
          scenario={mockScenarioCatalogue.find(
            (item) => item.id === 'family-emergency',
          )}
          onEvidence={() => undefined}
        />
      </>,
    );
    const report = screen.getByRole('region', {
      name: texts.warning.reportTitle,
    });
    expect(
      within(report).queryByText(texts.warning.checklist[2]),
    ).not.toBeInTheDocument();
    expect(report.querySelectorAll('.ws-phone-signs li')).toHaveLength(2);
    const details = document.querySelector<HTMLElement>('.ws-agent-report')!;
    fireEvent.click(details.querySelector('summary')!);
    expect(within(details).getByText(texts.warning.checklist[2])).toBeVisible();
    expect(within(details).getByText(texts.warning.emergency)).toBeVisible();
    expect(
      details.querySelectorAll('.ws-warning-quote').length,
    ).toBeGreaterThan(0);
    expect(onAction).not.toHaveBeenCalled();
  });
  it('shows an explicit unavailable-evidence state instead of an unsupported warning', async () => {
    const state = await scenarioState('police-impersonation', -1);
    render(
      <PhoneWarningReport
        run={state.run}
        onClose={() => undefined}
        pending={false}
        onAction={async () => false}
      />,
    );
    expect(
      screen.getAllByText(texts.warning.evidenceUnavailable).length,
    ).toBeGreaterThan(0);
    expect(
      screen.queryByRole('button', { name: texts.warning.continue }),
    ).not.toBeInTheDocument();
  });
  it('does not close a warning or hide an action failure when a command fails', async () => {
    const state = await scenarioState('police-impersonation', 32000);
    const onClose = vi.fn();
    const onAction = vi.fn(async () => false);
    render(
      <PhoneWarningReport
        run={state.run}
        onClose={onClose}
        onAction={onAction}
        pending={false}
        actionError
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: texts.warning.end }));
    await waitFor(() =>
      expect(onAction).toHaveBeenCalledWith('end_and_verify'),
    );
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent(
      texts.workspace.commandFailed,
    );
  });
  it('does not promote unsupported historical findings into a final phone report', async () => {
    const state = decide(
      await scenarioState('police-impersonation', 32000),
      'end_and_verify',
    );
    const run = {
      ...state.run,
      evidence: state.run.evidence.map((item) => ({
        ...item,
        status: 'retracted' as const,
      })),
    };
    render(<PhoneCallReport run={run} actionError={false} />);
    expect(screen.getByText(texts.result.noConclusion)).toBeInTheDocument();
    expect(document.querySelectorAll('.ws-warning-quote')).toHaveLength(0);
    expect(screen.getByText(texts.warning.phoneCaution)).toBeInTheDocument();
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
  it('keeps an owned backend report read-only in a secondary tab', async () => {
    const unsubscribe = vi.fn();
    vi.spyOn(BackendSelfTestClient.prototype, 'subscribe').mockImplementation(
      (_event, _ready, _ended, onControl) => {
        onControl?.(false);
        return unsubscribe;
      },
    );
    const purge = vi.spyOn(BackendSelfTestClient.prototype, 'stop');
    const state = await scenarioState('police-impersonation', 32000);
    const run = {
      ...state.run,
      mode: 'replay_real_pipeline' as const,
      status: 'completed' as const,
    };
    const view = render(
      <SelfTestResult
        runId={run.id}
        scenario={mockScenarioCatalogue[0]}
        nextScenario={null}
        initialRun={run}
        liveEnabled={false}
      />,
    );
    expect(
      await screen.findByText(texts.selfTestBackend.readOnly),
    ).toBeInTheDocument();
    const remove = screen.getByRole('button', {
      name: texts.selfTestBackend.purge,
    });
    expect(remove).toBeDisabled();
    fireEvent.click(remove);
    expect(purge).not.toHaveBeenCalled();
    view.unmount();
    expect(unsubscribe).toHaveBeenCalledOnce();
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
    const report = screen.getByRole('region', {
      name: texts.result.phoneTitle,
    });
    expect(report.closest('.ws-phone-screen')).not.toBeNull();
    expect(push).not.toHaveBeenCalled();
    expect(within(report).getByText(texts.result.partial)).toBeInTheDocument();
  });
});
