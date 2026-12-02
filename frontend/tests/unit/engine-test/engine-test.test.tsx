import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SelfTestRun } from '@/domain/self-test/run';
import { EngineTestLauncher } from '@/components/engine-test/engine-test-launcher';
import { EngineTestWorkspace } from '@/components/engine-test/engine-test-workspace';
import { useSelfTestRun } from '@/hooks/use-self-test-run';
import { mockScenarioCatalogue } from '@/mocks/scenario-catalogue';

const { push, refresh, launch } = vi.hoisted(() => ({
  push: vi.fn(),
  refresh: vi.fn(),
  launch: vi.fn(),
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push, refresh }) }));
vi.mock('@/app/engine-test/actions', () => ({ createEngineTestRun: launch }));
vi.mock('@/hooks/use-self-test-run', () => ({ useSelfTestRun: vi.fn() }));

const seed: SelfTestRun = {
  id: 'b5593319-e627-4595-8a2a-ab44aa323b55',
  scenarioId: 'otp-negation',
  mode: 'replay_real_pipeline',
  status: 'ready',
  protectionState: 'not_started',
  transcript: [],
  evidence: [],
  observations: [],
  policyDecisions: [],
  stages: [],
  scriptTurnCount: 2,
};
const sendTurn = vi.fn().mockResolvedValue(true);
const purge = vi.fn().mockResolvedValue(undefined);
function hook(run = seed) {
  vi.mocked(useSelfTestRun).mockReturnValue({
    state: { run, epoch: 0, appliedEventIds: [], entityRevisions: {} },
    sendTurn,
    sendAudio: vi.fn(),
    purge,
    execute: vi.fn(),
    pending: false,
    ready: true,
    canControl: true,
    error: false,
    unavailable: false,
    restored: false,
    snapshotAvailable: true,
    hasSnapshot: () => true,
    retry: vi.fn(),
  });
}
beforeEach(() => {
  vi.clearAllMocks();
  hook();
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue({ ok: true, json: async () => ({ traces: [] }) }),
  );
});

describe('engine diagnostic page', () => {
  it.each(mockScenarioCatalogue)(
    'requires consent and launches $id through the production action',
    async (scenario) => {
      launch.mockResolvedValue({ status: 'success', runId: seed.id });
      render(<EngineTestLauncher />);
      const start = screen.getByRole('button', { name: 'Tạo phiên kiểm thử' });
      expect(start).toBeDisabled();
      fireEvent.change(screen.getByLabelText('Kịch bản'), {
        target: { value: scenario.id },
      });
      fireEvent.click(screen.getByRole('checkbox'));
      fireEvent.click(start);
      await waitFor(() =>
        expect(launch).toHaveBeenCalledWith(
          expect.objectContaining({
            scenarioId: scenario.id,
            consentAccepted: true,
            mode: 'replay_real_pipeline',
            idempotencyKey: expect.any(String),
          }),
        ),
      );
      expect(push).toHaveBeenCalledWith('/engine-test?run=' + seed.id);
    },
  );

  it('sends caller and typed reply commands and shows only actual run output', async () => {
    hook({
      ...seed,
      transcript: [
        {
          id: 'utterance-1',
          runId: seed.id,
          speakerId: 'LOCAL_PARTICIPANT',
          speakerLabelVi: 'Bạn',
          startedAtMs: 0,
          text: 'Tôi không cung cấp mã.',
          isFinal: true,
        },
      ],
    });
    render(<EngineTestWorkspace initialRun={seed} />);
    expect(screen.getByText('Tôi không cung cấp mã.')).toBeInTheDocument();
    expect(screen.getByText('Chưa có quyết định.')).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole('button', { name: 'Hiện lời người gọi tiếp theo' }),
    );
    await waitFor(() =>
      expect(sendTurn).toHaveBeenCalledWith(
        expect.objectContaining({ type: 'advance' }),
      ),
    );
    fireEvent.change(screen.getByLabelText('Lời đáp của bạn'), {
      target: { value: 'Tôi sẽ xác minh.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Gửi lời đáp' }));
    await waitFor(() =>
      expect(sendTurn).toHaveBeenCalledWith(
        expect.objectContaining({ type: 'text', text: 'Tôi sẽ xác minh.' }),
      ),
    );
  });

  it('renders provider errors as trace metadata and cancels trace retrieval on unmount', async () => {
    vi.mocked(fetch).mockResolvedValue({
      ok: true,
      json: async () => ({
        traces: [
          {
            id: seed.id,
            at: '2026-12-01T00:00:00Z',
            stage: 'semantic_analysis',
            status: 'error',
            model: 'test-model',
            promptVersion: 'v1',
            latencyMs: 120,
            errorCode: 'PROVIDER_UNAVAILABLE',
            httpStatus: 503,
            wireValid: false,
            inputTokens: 0,
            outputTokens: 0,
          },
        ],
      }),
    } as Response);
    const view = render(<EngineTestWorkspace initialRun={seed} />);
    await waitFor(() =>
      expect(screen.getByText('PROVIDER_UNAVAILABLE')).toBeInTheDocument(),
    );
    expect(screen.getByText('test-model')).toBeInTheDocument();
    const signal = vi.mocked(fetch).mock.calls[0][1]?.signal;
    view.unmount();
    expect(signal?.aborted).toBe(true);
  });

  it('keeps unsupported latest policy visibly withdrawn and disables terminal run commands', () => {
    hook({
      ...seed,
      status: 'completed',
      policyDecisions: [
        {
          id: 'p1',
          level: 'critical',
          labelVi: 'Nguy hiểm',
          summaryVi: 'Không còn bằng chứng',
          reasonCodes: [],
          observationIds: ['missing'],
          policyVersion: 'v1',
          issuedAt: '2026-12-01T00:00:00Z',
        },
      ],
    });
    render(<EngineTestWorkspace initialRun={seed} />);
    expect(
      screen.getByText('Đã rút cảnh báo: bằng chứng không còn hợp lệ.'),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Hiện lời người gọi tiếp theo' }),
    ).not.toBeInTheDocument();
  });
});
