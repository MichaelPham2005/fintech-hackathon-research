import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ScenarioDisclosure } from '@/components/self-test/scenario-disclosure';
import { LaunchRunButton } from '@/components/self-test/launch-run-button';
import {
  MockSelfTestService,
  MOCK_RUN_TTL_MS,
} from '@/mocks/mock-self-test-service';
import { mockScenarioCatalogue } from '@/mocks/scenario-catalogue';
import { launchRun } from '@/infrastructure/self-test/launch-run';
import type { LaunchResult } from '@/domain/self-test/run';

const KEY = '11111111-1111-4111-8111-111111111111';
const RUN_ID = '22222222-2222-4222-8222-222222222222';
const { push, createRun } = vi.hoisted(() => ({
  push: vi.fn(),
  createRun: vi.fn(),
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));
vi.mock('@/app/self-test/[scenarioId]/actions', () => ({
  createSelfTestRun: createRun,
}));
beforeEach(() => {
  push.mockReset();
  createRun.mockReset();
});

describe('mock run creation boundary', () => {
  const input = {
    scenarioId: 'police-impersonation',
    mode: 'ui_simulation' as const,
    idempotencyKey: KEY,
    consentAccepted: true,
  };
  it('creates one untouched run for concurrent and repeated requests', async () => {
    const newId = vi.fn(() => RUN_ID);
    const service = new MockSelfTestService({ newId });
    const [first, second] = await Promise.all([
      service.createRun(input),
      service.createRun(input),
    ]);
    expect(first.id).toBe(second.id);
    expect(newId).toHaveBeenCalledTimes(1);
    expect(first.mode).toBe('ui_simulation');
    expect(first.status).toBe('ready');
    expect(first.protectionState).toBe('not_started');
    expect(first.startedAt).toBeUndefined();
    expect([
      first.transcript,
      first.evidence,
      first.observations,
      first.policyDecisions,
    ]).toEqual([[], [], [], []]);
    expect(first.stages.map((stage) => stage.status)).toEqual([
      'waiting',
      'waiting',
      'waiting',
      'waiting',
      'waiting',
    ]);
    first.stages[0].status = 'complete';
    expect((await service.getRun(first.id))!.stages[0].status).toBe('waiting');
    expect((await service.createRun(input)).id).toBe(RUN_ID);
  });
  it('rejects unavailable scenarios, real processing modes and mismatched retry keys', async () => {
    const service = new MockSelfTestService();
    await expect(
      service.createRun({ ...input, scenarioId: 'unknown' }),
    ).rejects.toThrow('unavailable');
    await expect(
      service.createRun({ ...input, mode: 'live_pipeline' }),
    ).rejects.toThrow('only supports');
    const disabled = new MockSelfTestService({
      catalogue: mockScenarioCatalogue.map((scenario) => ({
        ...scenario,
        enabled: false,
      })),
    });
    await expect(disabled.createRun(input)).rejects.toThrow('unavailable');
    await service.createRun(input);
    await expect(
      service.createRun({ ...input, scenarioId: 'otp-negation' }),
    ).rejects.toThrow('does not match');
  });
  it('expires inaccessible runs after the disclosed lifetime without fabricating progress', async () => {
    let now = 0;
    const service = new MockSelfTestService({ now: () => now });
    const run = await service.createRun(input);
    now = MOCK_RUN_TTL_MS - 1;
    expect(await service.getRun(run.id)).not.toBeNull();
    now = MOCK_RUN_TTL_MS;
    expect(await service.getRun(run.id)).toBeNull();
    expect(await service.getRun('unknown')).toBeNull();
  });
  it('returns scenario-specific excerpts and never claims an audio file exists', async () => {
    const service = new MockSelfTestService();
    const preview = await service.getFixturePreview('otp-negation');
    expect(preview!.audioAvailable).toBe(false);
    expect(preview!.source).toBe('synthetic');
    expect(preview!.excerpts[0]).toBe(
      'Bạn không được chia sẻ mã OTP với bất kỳ ai.',
    );
    expect(await service.getFixturePreview('unknown')).toBeNull();
  });
  it('checks feature flags, input and scenario availability before creating a run', async () => {
    const service = new MockSelfTestService();
    const spy = vi.spyOn(service, 'createRun');
    expect(await launchRun(input, service, false)).toEqual({
      status: 'error',
      code: 'unavailable',
    });
    expect(
      await launchRun({ ...input, idempotencyKey: 'bad' }, service, true),
    ).toEqual({ status: 'error', code: 'unavailable' });
    expect(
      await launchRun({ ...input, mode: 'live_pipeline' }, service, true),
    ).toEqual({ status: 'error', code: 'unavailable' });
    expect(
      await launchRun({ ...input, scenarioId: 'unknown' }, service, true),
    ).toEqual({ status: 'error', code: 'unavailable' });
    expect(
      await launchRun({ ...input, consentAccepted: false }, service, true),
    ).toEqual({ status: 'error', code: 'unavailable' });
    const withoutConsent = {
      scenarioId: input.scenarioId,
      mode: input.mode,
      idempotencyKey: input.idempotencyKey,
    };
    expect(await launchRun(withoutConsent, service, true)).toEqual({
      status: 'error',
      code: 'unavailable',
    });
    expect(spy).not.toHaveBeenCalled();
  });
  it('keeps service failures retryable and rejects mismatched responses', async () => {
    const service = new MockSelfTestService();
    const spy = vi.spyOn(service, 'createRun');
    spy.mockRejectedValueOnce(new Error('Private provider details'));
    expect(await launchRun(input, service, true)).toEqual({
      status: 'error',
      code: 'failed',
    });
    const success = await launchRun(input, service, true);
    expect(success.status).toBe('success');
    const stored = await service.createRun(input);
    spy.mockResolvedValueOnce({
      ...stored,
      stages: stored.stages.map((stage) => ({
        ...stage,
        status: 'complete' as const,
      })),
    });
    expect(await launchRun(input, service, true)).toEqual({
      status: 'error',
      code: 'failed',
    });
    spy.mockResolvedValueOnce({ ...stored, scenarioId: 'otp-negation' });
    expect(await launchRun(input, service, true)).toEqual({
      status: 'error',
      code: 'failed',
    });
  });
});

describe('disclosure and launch UI', () => {
  it('discloses the user reply processing and launches a backend replay run', async () => {
    const scenario = {
      ...mockScenarioCatalogue[0],
      executionModes: ['replay_real_pipeline'] as const,
    };
    createRun.mockResolvedValue({ status: 'success', runId: RUN_ID });
    render(
      <ScenarioDisclosure
        scenario={{ ...scenario, executionModes: [...scenario.executionModes] }}
        preview={
          (await new MockSelfTestService().getFixturePreview(scenario.id))!
        }
      />,
    );
    expect(screen.getByText(/Google Speech-to-Text/)).toHaveTextContent(
      'Gemini',
    );
    expect(
      screen.getByRole('heading', { name: 'Thông tin được sử dụng' }),
    ).toBeVisible();
    expect(document.querySelector('details.disclosure-extra')).toBeNull();
    await userEvent.click(screen.getByRole('checkbox'));
    await userEvent.click(
      screen.getByRole('button', { name: 'Bắt đầu chạy tình huống' }),
    );
    expect(createRun.mock.calls[0][0].mode).toBe('replay_real_pipeline');
  });
  it('requires an explicit consent choice and revokes launch access when unchecked', async () => {
    const service = new MockSelfTestService();
    render(
      <ScenarioDisclosure
        scenario={mockScenarioCatalogue[0]}
        preview={(await service.getFixturePreview('police-impersonation'))!}
      />,
    );
    const button = screen.getByRole('button', {
      name: 'Bắt đầu chạy tình huống',
    });
    const consent = screen.getByRole('checkbox');
    fireEvent.click(button);
    expect(createRun).not.toHaveBeenCalled();
    expect(button).toBeDisabled();
    fireEvent.click(consent);
    expect(button).toBeEnabled();
    fireEvent.click(consent);
    expect(button).toBeDisabled();
  });
  it('locks synchronous double clicks until one createRun response navigates with its run ID', async () => {
    let resolve!: (value: LaunchResult) => void;
    createRun.mockReturnValue(
      new Promise<LaunchResult>((done) => {
        resolve = done;
      }),
    );
    render(<LaunchRunButton scenarioId="police-impersonation" enabled />);
    fireEvent.click(screen.getByRole('checkbox'));
    const button = screen.getByRole('button', {
      name: 'Bắt đầu chạy tình huống',
    });
    act(() => {
      fireEvent.click(button);
      fireEvent.click(button);
    });
    expect(createRun).toHaveBeenCalledTimes(1);
    expect(
      screen.getByRole('button', { name: 'Đang chuẩn bị cuộc gọi…' }),
    ).toBeDisabled();
    expect(push).not.toHaveBeenCalled();
    await act(async () => {
      resolve({ status: 'success', runId: RUN_ID });
    });
    expect(push).toHaveBeenCalledWith(
      `/self-test/police-impersonation?run=${RUN_ID}`,
    );
  });
  it('stays on the disclosure after failure and retries with the same idempotency key', async () => {
    createRun
      .mockRejectedValueOnce(new Error('Network disconnected'))
      .mockResolvedValueOnce({ status: 'success', runId: RUN_ID });
    render(<LaunchRunButton scenarioId="police-impersonation" enabled />);
    await userEvent.click(screen.getByRole('checkbox'));
    await userEvent.click(
      screen.getByRole('button', { name: 'Bắt đầu chạy tình huống' }),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Không thể chuẩn bị cuộc gọi. Vui lòng thử lại.',
    );
    expect(push).not.toHaveBeenCalled();
    await userEvent.click(
      screen.getByRole('button', { name: 'Thử kết nối lại' }),
    );
    await waitFor(() => expect(push).toHaveBeenCalled());
    expect(createRun.mock.calls[1][0].idempotencyKey).toBe(
      createRun.mock.calls[0][0].idempotencyKey,
    );
    expect(createRun.mock.calls[0][0].mode).toBe('ui_simulation');
    expect(createRun.mock.calls[0][0].consentAccepted).toBe(true);
  });
  it('keeps a disabled scenario from submitting', () => {
    render(
      <LaunchRunButton scenarioId="police-impersonation" enabled={false} />,
    );
    const button = screen.getByRole('button', {
      name: 'Bắt đầu chạy tình huống',
    });
    fireEvent.click(button);
    expect(button).toBeDisabled();
    expect(createRun).not.toHaveBeenCalled();
  });
  it('does not redirect after the user has left the page', async () => {
    let resolve!: (value: LaunchResult) => void;
    createRun.mockReturnValue(
      new Promise<LaunchResult>((done) => {
        resolve = done;
      }),
    );
    const view = render(
      <LaunchRunButton scenarioId="police-impersonation" enabled />,
    );
    await userEvent.click(screen.getByRole('checkbox'));
    await userEvent.click(
      screen.getByRole('button', { name: 'Bắt đầu chạy tình huống' }),
    );
    view.unmount();
    await act(async () => {
      resolve({ status: 'success', runId: RUN_ID });
    });
    expect(push).not.toHaveBeenCalled();
  });
});
