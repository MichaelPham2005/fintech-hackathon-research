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
  callerReply: vi.fn(),
  callerContext: vi.fn(async () => ({
    transcriptWatermark: 0,
    pendingTranscript: false,
  })),
  callerPlayback: vi.fn(async (_id: string, type: string) => ({
    state: type === 'play' ? 'playing' : 'observed',
    transcriptWatermark: 1,
  })),
}));
vi.mock('@/infrastructure/self-test/continuous-microphone', () => ({
  startContinuousMicrophone: mocks.startMic,
}));
vi.mock('@/infrastructure/self-test/backend-client', () => ({
  RunServerBusy: class extends Error {},
  RunCallerError: class extends Error {
    constructor(readonly code: string) {
      super(code);
    }
  },
  BackendSelfTestClient: class {
    continuous = mocks.continuous;
    openAudioStream = mocks.open;
    callerReply = mocks.callerReply;
    callerContext = mocks.callerContext;
    callerPlayback = mocks.callerPlayback;
  },
}));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});
it('defaults to interactive AI for a scenario without prepared audio clips', async () => {
  mocks.startMic.mockResolvedValue({ stop: mocks.stopMic });
  mocks.open.mockResolvedValue({ send: mocks.send, close: mocks.close });
  mocks.continuous.mockResolvedValue(undefined);
  mocks.callerReply.mockResolvedValue({
    text: 'Xin chào',
    audioBase64: 'AA==',
    mimeType: 'audio/wav',
    turnId: 'caller-turn',
    state: 'generated',
    transcriptWatermark: 0,
  });
  vi.stubGlobal(
    'URL',
    class extends URL {
      static createObjectURL = vi.fn(() => 'blob:caller');
      static revokeObjectURL = vi.fn();
    },
  );
  const play = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal(
    'Audio',
    class {
      onended = null;
      onerror = null;
      play = play;
      pause = vi.fn();
    },
  );
  render(
    <ContinuousControls
      runId="owned"
      scenarioId="family-emergency"
      remoteTurns={0}
      disabled={false}
      accessible
      connected
      onAdvance={mocks.turn}
      onBusyChange={vi.fn()}
      registerCancel={vi.fn()}
    />,
  );
  expect(screen.getByLabelText('Chế độ người gọi')).toHaveValue('interactive');
  fireEvent.click(screen.getByRole('button', { name: 'Bắt đầu liên tục' }));
  await waitFor(() => expect(play).toHaveBeenCalledOnce());
  expect(mocks.callerReply).toHaveBeenCalledOnce();
  expect(mocks.turn).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Dừng và giữ báo cáo' }));
  await waitFor(() =>
    expect(mocks.continuous).toHaveBeenCalledWith({ type: 'stop' }),
  );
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
  fireEvent.change(screen.getByLabelText('Chế độ người gọi'), {
    target: { value: 'scripted' },
  });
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
  mocks.callerReply.mockImplementation(async (id: string) => ({
    turnId: id,
    state: 'generated',
    text: 'Xin chào',
    transcriptWatermark: 0,
  }));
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
  fireEvent.change(screen.getByLabelText('Chế độ người gọi'), {
    target: { value: 'scripted' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Bắt đầu liên tục' }));
  await waitFor(() => expect(mocks.startMic).toHaveBeenCalledOnce());
  await waitFor(() => expect(audio!.play).toHaveBeenCalledOnce());
  expect(mocks.continuous).toHaveBeenCalledWith(
    {
      type: 'start',
      intervalMs: 4000,
      diagnostics: false,
    },
    expect.any(AbortSignal),
  );
  expect(
    mocks.callerPlayback.mock.calls.some((call) => call[1] === 'complete'),
  ).toBe(false);
  await act(async () => {
    audio!.onended?.();
  });
  expect(mocks.turn).not.toHaveBeenCalled();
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
  mocks.callerReply.mockImplementation(async (id: string) => ({
    turnId: id,
    state: 'generated',
    text: 'Xin chào',
    transcriptWatermark: 0,
  }));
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

  fireEvent.change(screen.getByLabelText('Chế độ người gọi'), {
    target: { value: 'scripted' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Bắt đầu liên tục' }));
  await waitFor(() => expect(audios).toHaveLength(1));
  await act(async () => audios[0].onended?.());
  await waitFor(() =>
    expect(
      mocks.callerPlayback.mock.calls.some((call) => call[1] === 'complete'),
    ).toBe(true),
  );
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
