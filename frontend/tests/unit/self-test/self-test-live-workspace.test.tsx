import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { SelfTestWorkspace } from '@/components/self-test/self-test-workspace';
import { mockScenarioCatalogue } from '@/mocks/scenario-catalogue';
import { scenarioState } from './fixtures';
import { vi as copy } from '@/i18n/vi';
const mocks = vi.hoisted(() => ({
  replace: vi.fn(),
  options: vi.fn(),
  ready: true,
  canControl: true,
  pending: false,
  runtime: {
    phase: 'idle',
    busy: false,
    start: vi.fn(),
    stop: vi.fn(async () => true),
    cancel: vi.fn(),
    micMuted: false,
    speakerMuted: false,
    toggleMic: vi.fn(),
    toggleSpeaker: vi.fn(),
    continueTurn: vi.fn(),
    elapsedStartedAtMs: null as number | null,
    callerTurn: 0,
  },
  execute: vi.fn(async () => true),
  sendTurn: vi.fn(async () => true),
  restart: vi.fn(),
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mocks.replace }),
}));
vi.mock('@/hooks/use-continuous-call', () => ({
  useContinuousCall: (options: unknown) => {
    mocks.options(options);
    return mocks.runtime;
  },
}));
vi.mock('@/app/self-test/[scenarioId]/actions', () => ({
  restartSelfTestRun: (...args: unknown[]) => mocks.restart(...args),
}));
vi.mock('@/hooks/use-self-test-run', () => ({
  useSelfTestRun: (seed: unknown) => ({
    state: { run: seed },
    execute: mocks.execute,
    sendTurn: mocks.sendTurn,
    ready: mocks.ready,
    canControl: mocks.canControl,
    pending: mocks.pending,
    error: false,
    unavailable: false,
    snapshotAvailable: true,
    retry: vi.fn(),
  }),
}));
beforeEach(() => {
  vi.clearAllMocks();
  mocks.ready = true;
  mocks.canControl = true;
  mocks.pending = false;
  mocks.runtime.phase = 'idle';
  mocks.runtime.busy = false;
  window.history.replaceState({}, '', '/');
});
async function seed() {
  return {
    ...(await scenarioState('police-impersonation', -1)).run,
    mode: 'replay_real_pipeline' as const,
  };
}
async function click(name: string) {
  await act(async () => fireEvent.click(screen.getByRole('button', { name })));
}
it('starts only on explicit intent and hides simulation controls', async () => {
  const view = render(
    <SelfTestWorkspace
      initialRun={{ ...(await seed()), status: 'ready' }}
      scenario={mockScenarioCatalogue[0]}
    />,
  );
  expect(mocks.runtime.start).not.toHaveBeenCalled();
  expect(view.container.querySelector('.ws-live-turn-bar')).toBeInTheDocument();
  expect(view.container.querySelector('.ws-playback')).not.toBeInTheDocument();
  await click('Bắt đầu kiểm tra');
  expect(mocks.runtime.start).toHaveBeenCalledOnce();
  expect(mocks.execute).not.toHaveBeenCalled();
});

it('keeps a second tab read-only without marking a healthy remote call as interrupted', async () => {
  mocks.canControl = false;
  render(
    <SelfTestWorkspace
      initialRun={{ ...(await seed()), status: 'playing' }}
      scenario={mockScenarioCatalogue[0]}
    />,
  );
  const notice = screen.getByRole('note', {
    name: copy.selfTestBackend.readOnlyTitle,
  });
  expect(notice).toHaveTextContent(copy.selfTestBackend.readOnlyDescription);
  expect(notice.closest('.ws-phone-frame')).toBeNull();
  expect(
    screen.getByRole('button', { name: copy.selfTestLive.startTest }),
  ).toBeDisabled();
  expect(mocks.options).toHaveBeenLastCalledWith(
    expect.objectContaining({ accessible: false }),
  );
  expect(mocks.runtime.start).not.toHaveBeenCalled();
});
it('explains capacity rejection in the main workspace and permits an explicit retry', async () => {
  mocks.runtime.phase = 'busy';
  render(
    <SelfTestWorkspace
      initialRun={{ ...(await seed()), status: 'ready' }}
      scenario={mockScenarioCatalogue[0]}
    />,
  );
  expect(
    screen.getAllByText(copy.selfTestLive.serverBusy).length,
  ).toBeGreaterThan(0);
  await click(copy.workspace.retry);
  expect(mocks.runtime.start).toHaveBeenCalledOnce();
  expect(mocks.restart).not.toHaveBeenCalled();
});
it('shows connection loading rather than a protection interruption before first connection', async () => {
  mocks.ready = false;
  const view = render(
    <SelfTestWorkspace
      initialRun={{ ...(await seed()), status: 'ready' }}
      scenario={mockScenarioCatalogue[0]}
    />,
  );

  expect(
    view.container.querySelector('[data-protection="loading"]'),
  ).toBeInTheDocument();
  expect(screen.getAllByText(/Đang kết nối/).length).toBeGreaterThan(0);
  expect(
    screen.queryByText(copy.workspace.protection.degraded),
  ).not.toBeInTheDocument();
});
it('shows processing pipeline at top and opens agent evidence by default with toggle support', async () => {
  const view = render(
    <SelfTestWorkspace
      initialRun={await seed()}
      scenario={mockScenarioCatalogue[0]}
    />,
  );
  expect(view.container.querySelector('.ws-stage-rail')).toBeInTheDocument();
  expect(view.container.querySelector('#evidence-title')).toBeInTheDocument();
  expect(
    view.container.querySelector('.ws-header .ws-goal-chips'),
  ).toBeInTheDocument();
  expect(
    screen.queryByText(copy.workspace.uncertainty),
  ).not.toBeInTheDocument();
  expect(
    screen.getByRole('button', { name: copy.workspace.agentDetails }),
  ).toHaveAttribute('aria-expanded', 'true');
  await click(copy.workspace.agentDetails);
  expect(
    screen.getByRole('button', { name: copy.workspace.agentDetails }),
  ).toHaveAttribute('aria-expanded', 'false');
});
it('uses real microphone, speaker and server completion controls', async () => {
  mocks.runtime.phase = 'running';
  mocks.runtime.busy = true;
  render(
    <SelfTestWorkspace
      initialRun={{ ...(await seed()), status: 'playing' }}
      scenario={mockScenarioCatalogue[0]}
    />,
  );
  await click('Tắt micro');
  await click('Tắt âm thanh người gọi');
  expect(mocks.runtime.toggleMic).toHaveBeenCalledOnce();
  expect(mocks.runtime.toggleSpeaker).toHaveBeenCalledOnce();
  await click(copy.workspace.end);
  expect(mocks.runtime.stop).toHaveBeenCalledOnce();
  expect(mocks.execute).not.toHaveBeenCalled();
});
it('routes warning completion through the continuous session', async () => {
  const run = {
    ...(await scenarioState('police-impersonation', 32000)).run,
    mode: 'replay_real_pipeline' as const,
  };
  render(
    <SelfTestWorkspace initialRun={run} scenario={mockScenarioCatalogue[0]} />,
  );
  await act(async () =>
    fireEvent.click(
      screen.getAllByRole('button', { name: copy.warning.open })[0],
    ),
  );
  await click(copy.warning.end);
  expect(mocks.runtime.stop).toHaveBeenCalledOnce();
  expect(mocks.execute).not.toHaveBeenCalled();
});
it('restarts a new owned run and starts the newly mounted session', async () => {
  const run = { ...(await seed()), status: 'completed' as const };
  const fresh = { ...(await seed()), id: crypto.randomUUID() };
  mocks.restart.mockResolvedValueOnce(fresh);
  render(
    <SelfTestWorkspace initialRun={run} scenario={mockScenarioCatalogue[0]} />,
  );
  await click(copy.selfTestLive.replay);
  expect(mocks.restart).toHaveBeenCalledWith(run.id);
  expect(mocks.runtime.start).toHaveBeenCalledOnce();
  expect(mocks.replace).toHaveBeenCalledWith(
    '/self-test/' + fresh.scenarioId + '?run=' + fresh.id,
    { scroll: false },
  );
});
it('discloses connection failure', async () => {
  mocks.runtime.phase = 'error';
  render(
    <SelfTestWorkspace
      initialRun={await seed()}
      scenario={mockScenarioCatalogue[0]}
    />,
  );
  expect(
    screen
      .getAllByRole('alert')
      .some((node) =>
        node.textContent?.includes('Kết nối cuộc gọi bị gián đoạn'),
      ),
  ).toBe(true);
});

it('passes the count of released caller lines, independent of script length', async () => {
  const run = { ...(await seed()), scriptTurnCount: 3 };
  const view = render(
    <SelfTestWorkspace initialRun={run} scenario={mockScenarioCatalogue[0]} />,
  );
  expect(mocks.options).toHaveBeenLastCalledWith(
    expect.objectContaining({ remoteTurns: 0 }),
  );
  view.unmount();
  render(
    <SelfTestWorkspace
      initialRun={{
        ...run,
        transcript: [
          {
            id: 'caller',
            runId: run.id,
            speakerId: 'REMOTE_PARTICIPANT',
            speakerLabelVi: 'Caller',
            startedAtMs: 0,
            text: 'Hello',
            isFinal: true,
          },
        ],
      }}
      scenario={mockScenarioCatalogue[0]}
    />,
  );
  expect(mocks.options).toHaveBeenLastCalledWith(
    expect.objectContaining({ remoteTurns: 1 }),
  );
});
it('cancels capture before sending the privacy revocation action', async () => {
  render(
    <SelfTestWorkspace
      initialRun={{
        ...(await scenarioState('police-impersonation', 32000)).run,
        mode: 'replay_real_pipeline',
      }}
      scenario={mockScenarioCatalogue[0]}
    />,
  );
  await act(async () =>
    fireEvent.click(
      screen.getAllByRole('button', { name: copy.warning.open })[0],
    ),
  );
  await click(copy.warning.stop);
  expect(mocks.runtime.cancel).toHaveBeenCalledOnce();
  expect(mocks.execute).toHaveBeenCalledWith('stop_protection');
  expect(mocks.runtime.cancel.mock.invocationCallOrder[0]).toBeLessThan(
    mocks.execute.mock.invocationCallOrder[0],
  );
});
it('keeps a completed report when a fresh-session restart fails', async () => {
  mocks.restart.mockResolvedValueOnce(null);
  render(
    <SelfTestWorkspace
      initialRun={{ ...(await seed()), status: 'completed' }}
      scenario={mockScenarioCatalogue[0]}
    />,
  );
  await click(copy.selfTestLive.replay);
  expect(
    screen.getByRole('region', { name: copy.result.phoneTitle }),
  ).toBeInTheDocument();
  expect(mocks.runtime.start).not.toHaveBeenCalled();
  expect(screen.getAllByRole('alert').length).toBeGreaterThan(0);
});
it('does not present protection as active after a transport error', async () => {
  mocks.runtime.phase = 'error';
  render(
    <SelfTestWorkspace
      initialRun={{
        ...(await seed()),
        status: 'playing',
        protectionState: 'active',
      }}
      scenario={mockScenarioCatalogue[0]}
    />,
  );
  expect(screen.queryAllByText(copy.workspace.protection.active)).toHaveLength(
    0,
  );
});

it('keeps hangup enabled while microphone permission is pending', async () => {
  mocks.runtime.phase = 'starting';
  mocks.runtime.busy = true;
  render(
    <SelfTestWorkspace
      initialRun={await seed()}
      scenario={mockScenarioCatalogue[0]}
    />,
  );
  expect(
    screen.getByRole('button', { name: copy.workspace.end }),
  ).toBeEnabled();
  expect(
    screen.getByRole('button', { name: copy.selfTestLive.muteMic }),
  ).toBeDisabled();
  expect(
    screen.getByRole('button', { name: copy.selfTestLive.muteSpeaker }),
  ).toBeDisabled();
  await click(copy.workspace.end);
  expect(mocks.runtime.stop).toHaveBeenCalledOnce();
});
it('keeps primary control disabled for ordinary pending commands', async () => {
  mocks.pending = true;
  mocks.runtime.phase = 'running';
  mocks.runtime.busy = true;
  render(
    <SelfTestWorkspace
      initialRun={await seed()}
      scenario={mockScenarioCatalogue[0]}
    />,
  );
  expect(
    screen.getByRole('button', { name: copy.workspace.end }),
  ).toBeDisabled();
});
it('shows disconnected prior evidence as degraded without revoking access or restarting capture', async () => {
  mocks.ready = false;
  mocks.runtime.phase = 'running';
  mocks.runtime.busy = true;
  const run = {
    ...(await seed()),
    status: 'playing' as const,
    protectionState: 'active' as const,
  };
  const view = render(
    <SelfTestWorkspace initialRun={run} scenario={mockScenarioCatalogue[0]} />,
  );
  expect(screen.queryAllByText(copy.workspace.protection.active)).toHaveLength(
    0,
  );
  expect(mocks.options).toHaveBeenLastCalledWith(
    expect.objectContaining({ accessible: true, connected: false }),
  );
  expect(
    screen.getAllByText(copy.selfTestLive.reconnecting).length,
  ).toBeGreaterThan(0);
  expect(
    screen.getByRole('button', { name: copy.workspace.end }),
  ).toBeEnabled();
  mocks.ready = true;
  view.rerender(
    <SelfTestWorkspace initialRun={run} scenario={mockScenarioCatalogue[0]} />,
  );
  expect(mocks.runtime.start).not.toHaveBeenCalled();
});
it('retries a terminal transport failure with a fresh session', async () => {
  mocks.runtime.phase = 'error';
  mocks.restart.mockResolvedValueOnce(null);
  render(
    <SelfTestWorkspace
      initialRun={{ ...(await seed()), status: 'completed' }}
      scenario={mockScenarioCatalogue[0]}
    />,
  );
  await click(copy.selfTestLive.replay);
  expect(mocks.restart).toHaveBeenCalledOnce();
  expect(mocks.runtime.start).not.toHaveBeenCalled();
});

it('keeps the restarted controller through server navigation and restores prior reports without opening the mic', async () => {
  const oldRun = { ...(await seed()), status: 'completed' as const };
  const fresh = { ...(await seed()), id: crypto.randomUUID() };
  mocks.restart.mockResolvedValueOnce(fresh);
  const view = render(
    <SelfTestWorkspace
      initialRun={oldRun}
      scenario={mockScenarioCatalogue[0]}
    />,
  );
  await click(copy.selfTestLive.replay);
  expect(mocks.runtime.start).toHaveBeenCalledOnce();
  const phone = view.container.querySelector('.ws-phone-screen');
  view.rerender(
    <SelfTestWorkspace
      initialRun={structuredClone(fresh)}
      scenario={mockScenarioCatalogue[0]}
    />,
  );
  expect(view.container.querySelector('.ws-phone-screen')).toBe(phone);
  expect(mocks.runtime.start).toHaveBeenCalledOnce();
  view.rerender(
    <SelfTestWorkspace
      initialRun={oldRun}
      scenario={mockScenarioCatalogue[0]}
    />,
  );
  expect(
    screen.getByRole('region', { name: copy.result.phoneTitle }),
  ).toBeInTheDocument();
  expect(mocks.runtime.start).toHaveBeenCalledOnce();
});
it('abandons a late restart result after navigation unmounts the workspace', async () => {
  const oldRun = { ...(await seed()), status: 'completed' as const };
  const fresh = { ...(await seed()), id: crypto.randomUUID() };
  let resolveRestart!: (run: typeof fresh) => void;
  mocks.restart.mockReturnValueOnce(
    new Promise<typeof fresh>((resolve) => {
      resolveRestart = resolve;
    }),
  );
  const view = render(
    <SelfTestWorkspace
      initialRun={oldRun}
      scenario={mockScenarioCatalogue[0]}
    />,
  );
  fireEvent.click(
    screen.getByRole('button', { name: copy.selfTestLive.replay }),
  );
  expect(mocks.restart).toHaveBeenCalledOnce();
  view.unmount();
  await act(async () => {
    resolveRestart(fresh);
  });
  expect(mocks.replace).not.toHaveBeenCalled();
  expect(mocks.runtime.start).not.toHaveBeenCalled();
});
