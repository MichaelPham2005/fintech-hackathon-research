import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { useContinuousCall } from '@/hooks/use-continuous-call';
import { LiveTurnBar } from '@/components/self-test/workspace/live-turn-bar';
import { vi as copy } from '@/i18n/vi';

const mocks = vi.hoisted(() => ({
  mic: vi.fn(),
  send: vi.fn(),
  close: vi.fn(),
  continuous: vi.fn(),
  callerReply: vi.fn(async (id: string) => ({
    turnId: id,
    state: 'generated',
    text: 'Xin chào',
    transcriptWatermark: 0,
  })),
  callerContext: vi.fn(async () => ({
    transcriptWatermark: 0,
    pendingTranscript: false,
  })),
  callerPlayback: vi.fn(),
}));
vi.mock('@/infrastructure/self-test/continuous-microphone', () => ({
  startContinuousMicrophone: mocks.mic,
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
    callerReply = mocks.callerReply;
    callerContext = mocks.callerContext;
    callerPlayback = mocks.callerPlayback;
    openAudioStream = vi.fn(async () => ({
      send: mocks.send,
      close: mocks.close,
    }));
  },
}));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

function setup(onAdvance = vi.fn(async () => true)) {
  const audios: {
    onended: (() => void) | null;
    play: ReturnType<typeof vi.fn>;
    pause: ReturnType<typeof vi.fn>;
  }[] = [];
  vi.stubGlobal(
    'Audio',
    class {
      onended = null;
      onerror = null;
      src = '';
      muted = false;
      play = vi.fn(async () => undefined);
      pause = vi.fn();
      constructor() {
        audios.push(this);
      }
    },
  );
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({
      ok: true,
      json: async () => ({
        clips: [0, 1].map((index) => ({
          scenarioId: 'otp-negation',
          index,
          url: `/engine-test-audio/otp-negation-${index + 1}.wav`,
        })),
      }),
    })),
  );
  mocks.mic.mockResolvedValue({ stop: vi.fn(), setMuted: vi.fn() });
  mocks.continuous.mockResolvedValue(undefined);
  mocks.callerPlayback.mockImplementation(async (_id: string, type: string) => {
    if (type === 'complete') await onAdvance();
    return {
      state: type === 'play' ? 'playing' : 'observed',
      transcriptWatermark: 1,
    };
  });
  const hook = renderHook(
    ({ accessible }) =>
      useContinuousCall({
        runId: 'owned',
        scenarioId: 'otp-negation',
        remoteTurns: 0,
        accessible,
        connected: true,
        onAdvance,
      }),
    { initialProps: { accessible: true } },
  );
  const speech = new Int16Array(640);
  speech.fill(20_000);
  const frames = (talking: boolean, count: number) => {
    const callback = mocks.mic.mock.calls[0][0] as (pcm: ArrayBuffer) => void;
    for (let n = 0; n < count; n++)
      callback(talking ? speech.buffer : new ArrayBuffer(1280));
  };
  return { ...hook, audios, frames, onAdvance };
}

it('forwards overlapping PCM without advancing and mute does not finish an answer', async () => {
  const ctx = setup();
  act(() => ctx.result.current.start());
  await waitFor(() => expect(ctx.audios).toHaveLength(1));
  act(() => {
    ctx.frames(true, 3);
    ctx.frames(false, 30);
  });
  expect(ctx.result.current.phase).toBe('running');
  expect(mocks.send).toHaveBeenCalledTimes(33);
  act(() => ctx.audios[0].onended?.());
  act(() => ctx.frames(true, 2));
  expect(ctx.result.current.phase).toBe('user-speaking');
  act(() => ctx.result.current.toggleMic());
  expect(ctx.result.current.phase).toBe('waiting-user');
  act(() => {
    ctx.frames(true, 2);
    ctx.frames(false, 30);
  });
  expect(ctx.audios).toHaveLength(1);
  act(() => {
    ctx.result.current.continueTurn();
    ctx.result.current.continueTurn();
  });
  await waitFor(() => expect(ctx.audios).toHaveLength(2));
  expect(ctx.onAdvance).toHaveBeenCalledTimes(1);
});

it('remembers one manual completion while caller registration is pending and revocation cancels it', async () => {
  let resolve: (value: boolean) => void = () => undefined;
  const ctx = setup(
    vi.fn(
      () =>
        new Promise<boolean>((done) => {
          resolve = done;
        }),
    ),
  );
  act(() => ctx.result.current.start());
  await waitFor(() => expect(ctx.audios).toHaveLength(1));
  await act(async () => ctx.audios[0].onended?.());
  await waitFor(() => expect(ctx.onAdvance).toHaveBeenCalledOnce());
  act(() => {
    ctx.result.current.continueTurn();
    ctx.result.current.continueTurn();
  });
  expect(ctx.audios).toHaveLength(1);
  ctx.rerender({ accessible: false });
  await act(async () => resolve(true));
  expect(ctx.result.current.phase).toBe('idle');
  expect(ctx.audios).toHaveLength(1);
});

it('executes a queued manual completion only once when caller registration succeeds', async () => {
  let resolve: (value: boolean) => void = () => undefined;
  const registration = vi.fn(
    () =>
      new Promise<boolean>((done) => {
        resolve = done;
      }),
  );
  const ctx = setup(registration);
  act(() => ctx.result.current.start());
  await waitFor(() => expect(ctx.audios).toHaveLength(1));
  await act(async () => ctx.audios[0].onended?.());
  await waitFor(() => expect(registration).toHaveBeenCalledOnce());
  act(() => {
    ctx.result.current.continueTurn();
    ctx.result.current.continueTurn();
  });
  expect(ctx.audios).toHaveLength(1);
  await act(async () => resolve(true));
  await waitFor(() => expect(ctx.audios).toHaveLength(2));
  expect(registration).toHaveBeenCalledTimes(1);
});

it('shows muted cue with manual completion and a completed replay action', () => {
  const next = vi.fn(),
    retry = vi.fn();
  const props = {
    phase: 'waiting-user' as const,
    micMuted: true,
    callerTurn: 1,
    totalTurns: 3,
    disabled: false,
    onContinue: next,
    onStart: vi.fn(),
    onFinish: vi.fn(),
    onRetry: retry,
    onToggleMic: vi.fn(),
  };
  const { rerender } = render(<LiveTurnBar {...props} />);
  expect(screen.getByRole('status')).toHaveTextContent(
    copy.selfTestLive.micMuted,
  );
  fireEvent.click(
    screen.getByRole('button', { name: copy.selfTestLive.nextTurn }),
  );
  expect(next).toHaveBeenCalledOnce();
  fireEvent.click(
    screen.getByRole('button', { name: copy.selfTestLive.enableReplyMic }),
  );
  expect(props.onToggleMic).toHaveBeenCalledOnce();
  rerender(<LiveTurnBar {...props} completed />);
  expect(
    screen.queryByRole('button', { name: copy.selfTestLive.nextTurn }),
  ).not.toBeInTheDocument();
  fireEvent.click(
    screen.getByRole('button', { name: copy.selfTestLive.replay }),
  );
  expect(retry).toHaveBeenCalledOnce();
});
