import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SelfTestWorkspace } from '@/components/self-test/self-test-workspace';
import { PolicyDecisionCard } from '@/components/self-test/workspace/ai-panels';
import { ProtectionStatus } from '@/components/self-test/workspace/protection-status';
import { TranscriptTimeline } from '@/components/self-test/workspace/transcript-timeline';
import { MockSelfTestService } from '@/mocks/mock-self-test-service';
import { mockScenarioCatalogue } from '@/mocks/scenario-catalogue';
import type { SelfTestRun } from '@/domain/self-test/run';

const scenario = mockScenarioCatalogue[0];
const { push } = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));
beforeEach(() => {
  push.mockReset();
  sessionStorage.clear();
  window.history.replaceState({}, '', '/');
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-11-30T00:00:00Z'));
});
afterEach(() => vi.useRealTimers());
async function ready(scenarioId = scenario.id) {
  return new MockSelfTestService().createRun({
    scenarioId,
    mode: 'ui_simulation',
    idempotencyKey: 'workspace',
  });
}
async function click(name: string) {
  const button = screen.getByRole('button', { name });
  button.focus();
  await act(async () => fireEvent.click(button));
}

describe('Self-Test Workspace', () => {
  it('uses one run for phone, transcript, evidence and policy, and drives controls through the service', async () => {
    const view = render(
      <SelfTestWorkspace scenario={scenario} initialRun={await ready()} />,
    );
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Không gian trải nghiệm',
    );
    expect(
      within(
        view.container.querySelector('.ws-playback') as HTMLElement,
      ).queryByText('Mô phỏng giao diện'),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Âm thanh chưa có' }),
    ).toBeDisabled();
    await click('Phát tình huống');
    await act(async () => vi.advanceTimersByTimeAsync(15000));
    expect(
      view.container.querySelectorAll('[data-protection="caution"]'),
    ).toHaveLength(2);
    expect(view.container.querySelectorAll('.ws-utterance')).toHaveLength(1);
    expect(view.container.querySelectorAll('.ws-evidence-card')).toHaveLength(
      1,
    );
    await click('Tạm dừng');
    const transcript =
      view.container.querySelector('.ws-utterance-text')?.textContent;
    await act(async () => vi.advanceTimersByTimeAsync(20000));
    expect(
      view.container.querySelector('.ws-utterance-text')?.textContent,
    ).toBe(transcript);
    await click('Bước tiếp');
    await click('Tiếp tục');
    await click('Dừng bảo vệ');
    expect(
      view.container.querySelectorAll('[data-protection="stopped"]'),
    ).toHaveLength(2);
    await click('Chạy lại');
    expect(view.container.querySelectorAll('.ws-utterance')).toHaveLength(0);
    expect(view.container.querySelectorAll('.ws-evidence-card')).toHaveLength(
      0,
    );
    expect(
      screen.getByRole('button', { name: 'Phát tình huống' }),
    ).toBeEnabled();
  });
  it('selects an evidence quote, focuses its utterance and shows only referenced findings', async () => {
    const view = render(
      <SelfTestWorkspace scenario={scenario} initialRun={await ready()} />,
    );
    await click('Phát tình huống');
    await act(async () => vi.advanceTimersByTimeAsync(15000));
    await act(async () =>
      fireEvent.click(view.container.querySelector('.ws-evidence-card')!),
    );
    expect(view.container.querySelector('.ws-utterance-button')).toHaveFocus();
    expect(screen.getByText('Nhận định liên quan')).toBeInTheDocument();
    expect(
      view.container.querySelectorAll('.ws-evidence-pane .ws-observation'),
    ).toHaveLength(1);
    expect(screen.getAllByText('Yêu cầu trực tiếp')).toHaveLength(2);
  });
  it('opens a warning sheet and updates phone/policy in sync without a real AI claim', async () => {
    const view = render(
      <SelfTestWorkspace scenario={scenario} initialRun={await ready()} />,
    );
    await click('Phát tình huống');
    await act(async () => vi.advanceTimersByTimeAsync(32000));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(
      view.container.querySelectorAll('[data-protection="warning"]'),
    ).toHaveLength(2);
    const dialog = screen.getByRole('dialog');
    expect(dialog.querySelectorAll('.ws-warning-signs li')).toHaveLength(2);
    expect(dialog.querySelectorAll('.ws-warning-quote')).toHaveLength(2);
    await click('Tiếp tục với bảo vệ');
    await act(async () => vi.advanceTimersByTimeAsync(0));
    expect(
      view.container.querySelector('.ws-playback button:nth-child(2)'),
    ).toHaveFocus();
    await act(async () => vi.advanceTimersByTimeAsync(23000));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(
      view.container.querySelectorAll('[data-protection="critical"]'),
    ).toHaveLength(2);
    expect(screen.queryByText('Xử lý qua AI thật')).not.toBeInTheDocument();
  });
  it('shows a precise unsupported-timeline state and prevents repeated launches', async () => {
    const other = mockScenarioCatalogue[1];
    render(
      <SelfTestWorkspace scenario={other} initialRun={await ready(other.id)} />,
    );
    await click('Phát tình huống');
    expect(screen.getByRole('alert')).toHaveTextContent(
      'chưa có tiến trình mô phỏng',
    );
    expect(
      screen.getByRole('button', { name: 'Phát tình huống' }),
    ).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Bước tiếp' })).toBeDisabled();
  });
  it('stops timers and unsubscribes on unmount', async () => {
    const view = render(
      <SelfTestWorkspace scenario={scenario} initialRun={await ready()} />,
    );
    await click('Phát tình huống');
    expect(vi.getTimerCount()).toBeGreaterThan(0);
    view.unmount();
    await act(async () => vi.advanceTimersByTimeAsync(10));
    expect(vi.getTimerCount()).toBe(0);
  });
  it('preserves an active local run when server metadata props refresh', async () => {
    const run = await ready();
    const view = render(
      <SelfTestWorkspace scenario={scenario} initialRun={run} />,
    );
    await click('Phát tình huống');
    await act(async () => vi.advanceTimersByTimeAsync(8000));
    view.rerender(
      <SelfTestWorkspace
        scenario={scenario}
        initialRun={structuredClone(run)}
      />,
    );
    await click('Tạm dừng');
    expect(view.container.querySelectorAll('.ws-utterance')).toHaveLength(1);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tiếp tục' })).toBeEnabled();
  });
  it('hydrates only an isolated copy of server metadata', async () => {
    const run = await ready();
    const adapter = new MockSelfTestService({ initialRun: run });
    await adapter.stepRun(run.id);
    expect(run.stages[0].status).toBe('waiting');
    expect((await adapter.getRun(run.id))?.stages[0].status).toBe('active');
    expect(await new MockSelfTestService().getRun(run.id)).toBeNull();
  });
  it('never presents a degraded or failed run as safe or active', async () => {
    const run: SelfTestRun = {
      ...(await ready()),
      status: 'degraded',
      protectionState: 'active',
      degradation: {
        code: 'TIMEOUT',
        messageVi: 'Gián đoạn',
        affectedStages: ['semantic_analysis'],
        userImpactVi: 'Không có đánh giá mới',
        canRetry: true,
      },
    };
    render(
      <>
        <ProtectionStatus run={run} />
        <PolicyDecisionCard run={run} />
      </>,
    );
    expect(screen.getAllByText('Bảo vệ đang gián đoạn')).toHaveLength(2);
    expect(screen.queryByText('Bảo vệ đang hoạt động')).not.toBeInTheDocument();
  });
  it('auto-scrolls only near the bottom and respects reduced motion for evidence selection', async () => {
    const base = await ready();
    const u = {
      id: 'u',
      runId: base.id,
      speakerId: 'caller',
      speakerLabelVi: 'Người gọi ảo',
      startedAtMs: 0,
      text: 'Lời thoại mẫu',
      isFinal: true,
    };
    const onSelect = vi.fn();
    const view = render(<TranscriptTimeline run={base} onSelect={onSelect} />);
    const scroll = view.container.querySelector('.ws-transcript-scroll')!;
    Object.defineProperties(scroll, {
      scrollHeight: { configurable: true, value: 500 },
      clientHeight: { value: 100 },
      scrollTop: { writable: true, value: 0 },
    });
    fireEvent.scroll(scroll);
    view.rerender(
      <TranscriptTimeline
        run={{ ...base, transcript: [u] }}
        onSelect={onSelect}
      />,
    );
    expect(scroll.scrollTop).toBe(0);
    scroll.scrollTop = 400;
    fireEvent.scroll(scroll);
    Object.defineProperty(scroll, 'scrollHeight', {
      configurable: true,
      value: 700,
    });
    view.rerender(
      <TranscriptTimeline
        run={{ ...base, transcript: [u, { ...u, id: 'u2' }] }}
        onSelect={onSelect}
      />,
    );
    expect(scroll.scrollTop).toBe(700);
    const row = view.container.querySelector('.ws-utterance-button')!;
    const scrollIntoView = vi.fn();
    Object.defineProperty(row, 'scrollIntoView', { value: scrollIntoView });
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => ({ matches: true })),
    );
    view.rerender(
      <TranscriptTimeline
        run={{ ...base, transcript: [u] }}
        selectedId="u"
        onSelect={onSelect}
      />,
    );
    expect(scrollIntoView).toHaveBeenCalledWith({
      block: 'nearest',
      behavior: 'instant',
    });
    vi.unstubAllGlobals();
  });
});
