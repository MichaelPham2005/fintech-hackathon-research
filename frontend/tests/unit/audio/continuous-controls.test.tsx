import {
  fireEvent,
  render,
  screen,
  waitFor,
  act,
} from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { ContinuousControls } from '@/components/engine-test/continuous-controls';

const mocks = vi.hoisted(() => ({
  startMic: vi.fn(),
  continuous: vi.fn(),
  open: vi.fn(),
  stopMic: vi.fn(),
  close: vi.fn(),
  send: vi.fn(),
  turn: vi.fn(),
}));
vi.mock('@/infrastructure/self-test/continuous-microphone', () => ({
  startContinuousMicrophone: mocks.startMic,
}));
vi.mock('@/infrastructure/self-test/backend-client', () => ({
  BackendSelfTestClient: class {
    continuous = mocks.continuous;
    openAudioStream = mocks.open;
  },
}));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});
it('stops while permission is pending and releases a microphone granted later', async () => {
  let grant: (capture: { stop: () => void }) => void = () => undefined;
  mocks.startMic.mockReturnValue(
    new Promise((resolve) => {
      grant = resolve;
    }),
  );
  mocks.open.mockResolvedValue({ send: mocks.send, close: mocks.close });
  mocks.continuous.mockResolvedValue(undefined);
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        clips: [
          {
            scenarioId: 'otp-negation',
            index: 0,
            url: '/engine-test-audio/otp-negation-1.wav',
          },
        ],
      }),
    }),
  );
  render(
    <ContinuousControls
      runId="owned"
      scenarioId="otp-negation"
      remoteTurns={0}
      disabled={false}
      accessible
      connected
      onAdvance={mocks.turn}
      onBusyChange={vi.fn()}
      registerCancel={vi.fn()}
    />,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Bắt đầu liên tục' }));
  await waitFor(() => expect(mocks.startMic).toHaveBeenCalledOnce());
  fireEvent.click(screen.getByRole('button', { name: 'Dừng và giữ báo cáo' }));
  await waitFor(() =>
    expect(mocks.continuous).toHaveBeenCalledWith({ type: 'stop' }),
  );
  await waitFor(() =>
    expect(
      screen.getByText('Đã dừng thu âm. Báo cáo được giữ trong phiên.'),
    ).toBeInTheDocument(),
  );
  await act(async () => grant({ stop: mocks.stopMic }));
  expect(mocks.stopMic).toHaveBeenCalledOnce();
});
it('starts one persistent mic, records the caller turn on playback start, and stops capture before flushing backend', async () => {
  const order: string[] = [];
  mocks.startMic.mockResolvedValue({
    stop: mocks.stopMic.mockImplementation(() => order.push('mic-stop')),
  });
  mocks.open.mockResolvedValue({ send: mocks.send, close: mocks.close });
  mocks.continuous.mockImplementation(async (c: { type: string }) => {
    order.push(c.type);
  });
  mocks.turn.mockResolvedValue(true);
  let audio: {
    onended: null | (() => void);
    play: ReturnType<typeof vi.fn>;
    pause: ReturnType<typeof vi.fn>;
  };
  vi.stubGlobal(
    'Audio',
    class {
      onended = null;
      onerror = null;
      src = '';
      play = vi.fn().mockResolvedValue(undefined);
      pause = vi.fn();
      constructor() {
        // Expose the playback element so the test controls the actual ended boundary.
        // eslint-disable-next-line @typescript-eslint/no-this-alias
        audio = this;
      }
    },
  );
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        clips: [
          {
            scenarioId: 'otp-negation',
            index: 0,
            url: '/engine-test-audio/otp-negation-1.wav',
          },
          {
            scenarioId: 'otp-negation',
            index: 1,
            url: '/engine-test-audio/otp-negation-2.wav',
          },
        ],
      }),
    }),
  );
  render(
    <ContinuousControls
      runId="owned"
      scenarioId="otp-negation"
      remoteTurns={0}
      disabled={false}
      accessible
      connected
      onAdvance={mocks.turn}
      onBusyChange={vi.fn()}
      registerCancel={vi.fn()}
    />,
  );
  expect(screen.getByLabelText(/Tôi đồng ý lưu chẩn đoán/)).not.toBeChecked();
  fireEvent.click(screen.getByRole('button', { name: 'Bắt đầu liên tục' }));
  await waitFor(() => expect(mocks.startMic).toHaveBeenCalledOnce());
  await waitFor(() => expect(audio!.play).toHaveBeenCalledOnce());
  expect(mocks.continuous).toHaveBeenCalledWith({
    type: 'start',
    intervalMs: 4000,
    diagnostics: false,
  });
  await waitFor(() => expect(mocks.turn).toHaveBeenCalledOnce());
  await act(async () => {
    audio!.onended?.();
  });
  expect(mocks.turn).toHaveBeenCalledOnce();
  fireEvent.click(screen.getByRole('button', { name: 'Dừng và giữ báo cáo' }));
  expect(mocks.stopMic).toHaveBeenCalledOnce();
  expect(audio!.pause).toHaveBeenCalledOnce();
  expect(mocks.startMic.mock.calls[0][2].aborted).toBe(true);
  mocks.startMic.mock.calls[0][0](new ArrayBuffer(1280));
  expect(mocks.send).not.toHaveBeenCalled();
  await waitFor(() =>
    expect(mocks.continuous).toHaveBeenCalledWith({ type: 'stop' }),
  );
  expect(order.indexOf('mic-stop')).toBeLessThan(order.indexOf('stop'));
  expect(mocks.startMic).toHaveBeenCalledOnce();
  expect(mocks.close).toHaveBeenCalledOnce();
});
it('waits for a spoken user turn and its end before playing the next caller clip', async () => {
  mocks.startMic.mockResolvedValue({ stop: mocks.stopMic });
  mocks.open.mockResolvedValue({ send: mocks.send, close: mocks.close });
  mocks.continuous.mockResolvedValue(undefined);
  mocks.turn.mockResolvedValue(true);
  const audios: {
    onended: null | (() => void);
    play: ReturnType<typeof vi.fn>;
    pause: ReturnType<typeof vi.fn>;
  }[] = [];
  vi.stubGlobal(
    'Audio',
    class {
      onended = null;
      onerror = null;
      src = '';
      play = vi.fn().mockResolvedValue(undefined);
      pause = vi.fn();
      constructor() {
        audios.push(this);
      }
    },
  );
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        clips: [
          {
            scenarioId: 'otp-negation',
            index: 0,
            url: '/engine-test-audio/otp-negation-1.wav',
          },
          {
            scenarioId: 'otp-negation',
            index: 1,
            url: '/engine-test-audio/otp-negation-2.wav',
          },
        ],
      }),
    }),
  );
  render(
    <ContinuousControls
      runId="owned"
      scenarioId="otp-negation"
      remoteTurns={0}
      disabled={false}
      accessible
      connected
      onAdvance={mocks.turn}
      onBusyChange={vi.fn()}
      registerCancel={vi.fn()}
    />,
  );

  fireEvent.click(screen.getByRole('button', { name: 'Bắt đầu liên tục' }));
  await waitFor(() => expect(audios).toHaveLength(1));
  await act(async () => audios[0].onended?.());
  await waitFor(() => expect(mocks.turn).toHaveBeenCalledOnce());
  expect(audios).toHaveLength(1);
  expect(screen.getByText(/Đến lượt bạn/)).toBeInTheDocument();

  const onFrame = mocks.startMic.mock.calls[0][0] as (pcm: ArrayBuffer) => void;
  const speech = new Int16Array(640);
  speech.fill(20_000);
  await act(async () => {
    onFrame(speech.buffer);
    onFrame(speech.buffer);
    for (let i = 0; i < 30; i++) onFrame(new Int16Array(640).buffer);
  });
  await waitFor(() => expect(audios).toHaveLength(2));
  expect(audios[1].play).toHaveBeenCalledOnce();
});
