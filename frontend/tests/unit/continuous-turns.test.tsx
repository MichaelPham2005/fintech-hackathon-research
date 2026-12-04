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
  callerReply: vi.fn(
    async (id: string, _signal?: AbortSignal, watermark = 0) => ({
      turnId: id,
      state: 'generated',
      text: 'Xin chào',
      transcriptWatermark: watermark,
    }),
  ),
  callerContext: vi.fn(
    async (): Promise<{
      transcriptWatermark: number;
      protectedUserWatermark?: number;
      pendingTranscript: boolean;
    }> => ({
      transcriptWatermark: 0,
      pendingTranscript: false,
    }),
  ),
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

it('automatically retries with a fresh intent and watermark on transcript_changed without stalling', async () => {
  const { RunCallerError } =
    await import('@/infrastructure/self-test/backend-client');
  let contextCalls = 0;
  mocks.callerContext.mockImplementation(async () => {
    contextCalls++;
    if (contextCalls === 1) {
      return {
        transcriptWatermark: 0,
        protectedUserWatermark: 0,
        pendingTranscript: false,
      };
    }
    if (contextCalls === 2) {
      return {
        transcriptWatermark: 2,
        protectedUserWatermark: 2,
        pendingTranscript: false,
      };
    }
    return {
      transcriptWatermark: 3,
      protectedUserWatermark: 2,
      pendingTranscript: false,
    };
  });
  let replyCalls = 0;
  mocks.callerReply.mockImplementation(
    async (id: string, _signal?: AbortSignal, watermark = 0) => {
      replyCalls++;
      if (replyCalls === 2) {
        throw new RunCallerError('transcript_changed');
      }
      return {
        turnId: id,
        state: 'generated',
        text: 'Xin chào',
        transcriptWatermark: watermark,
      };
    },
  );

  const ctx = setup();
  act(() => ctx.result.current.start());
  await waitFor(() => expect(ctx.audios).toHaveLength(1));
  await act(async () => ctx.audios[0].onended?.());
  await waitFor(() => expect(ctx.result.current.phase).toBe('waiting-user'));

  act(() => {
    ctx.frames(true, 2);
    ctx.frames(false, 30);
  });

  await waitFor(() => expect(ctx.audios).toHaveLength(2), { timeout: 3000 });
  expect(ctx.result.current.phase).toBe('running');
  expect(ctx.result.current.simulatorError).toBeNull();
  expect(mocks.callerReply).toHaveBeenCalledTimes(3);
  const firstTurn2Call = mocks.callerReply.mock.calls[1];
  const retryTurn2Call = mocks.callerReply.mock.calls[2];
  expect(retryTurn2Call[0]).not.toBe(firstTurn2Call[0]);
  expect(firstTurn2Call[2]).toBe(2);
  expect(retryTurn2Call[2]).toBe(3);
});

it('surfaces simulator-error after bounded retries on repeated transcript_changed', async () => {
  const { RunCallerError } =
    await import('@/infrastructure/self-test/backend-client');
  mocks.callerContext.mockResolvedValue({
    transcriptWatermark: 1,
    protectedUserWatermark: 1,
    pendingTranscript: false,
  });
  let replyCalls = 0;
  mocks.callerReply.mockImplementation(async (id: string) => {
    replyCalls++;
    if (replyCalls >= 2) {
      throw new RunCallerError('transcript_changed');
    }
    return {
      turnId: id,
      state: 'generated',
      text: 'Xin chào',
      transcriptWatermark: 1,
    };
  });

  const ctx = setup();
  act(() => ctx.result.current.start());
  await waitFor(() => expect(ctx.audios).toHaveLength(1));
  await act(async () => ctx.audios[0].onended?.());
  await waitFor(() => expect(ctx.result.current.phase).toBe('waiting-user'));

  act(() => ctx.result.current.continueTurn());

  await waitFor(
    () => expect(ctx.result.current.phase).toBe('simulator-error'),
    {
      timeout: 3000,
    },
  );
  expect(ctx.result.current.simulatorError).toBe('transcript_changed');
  expect(mocks.callerReply).toHaveBeenCalledTimes(4);
});

it('does not auto-retry on capacity or overload errors', async () => {
  const { RunCallerError } =
    await import('@/infrastructure/self-test/backend-client');
  mocks.callerContext.mockResolvedValue({
    transcriptWatermark: 1,
    protectedUserWatermark: 1,
    pendingTranscript: false,
  });
  let replyCalls = 0;
  mocks.callerReply.mockImplementation(async (id: string) => {
    replyCalls++;
    if (replyCalls === 2) {
      throw new RunCallerError('caller_capacity_unavailable');
    }
    return {
      turnId: id,
      state: 'generated',
      text: 'Xin chào',
      transcriptWatermark: 1,
    };
  });

  const ctx = setup();
  act(() => ctx.result.current.start());
  await waitFor(() => expect(ctx.audios).toHaveLength(1));
  await act(async () => ctx.audios[0].onended?.());
  await waitFor(() => expect(ctx.result.current.phase).toBe('waiting-user'));

  act(() => ctx.result.current.continueTurn());

  await waitFor(
    () => expect(ctx.result.current.phase).toBe('simulator-error'),
    {
      timeout: 2000,
    },
  );
  expect(ctx.result.current.simulatorError).toBe('caller_capacity_unavailable');
  expect(mocks.callerReply).toHaveBeenCalledTimes(2);
});

it('syncs protectedUserWatermark on turn completion so Turn 2 waits for fresh user speech', async () => {
  let contextCalls = 0;
  mocks.callerContext.mockImplementation(async () => {
    contextCalls++;
    if (contextCalls === 1) {
      return {
        transcriptWatermark: 0,
        protectedUserWatermark: 0,
        pendingTranscript: false,
      };
    }
    if (contextCalls === 2) {
      // Echo from Turn 1 left protectedUserWatermark at 5; Turn 2 speech hasn't arrived yet.
      return {
        transcriptWatermark: 6,
        protectedUserWatermark: 5,
        pendingTranscript: false,
      };
    }
    return {
      transcriptWatermark: 7,
      protectedUserWatermark: 7,
      pendingTranscript: false,
    };
  });

  const ctx = setup();
  mocks.callerPlayback.mockImplementation(
    async (_turnId: string, type: string) =>
      type === 'complete'
        ? {
            state: 'observed',
            endConversation: false,
            transcriptWatermark: 6,
            protectedUserWatermark: 5,
            pendingTranscript: false,
          }
        : { state: type === 'play' ? 'ready' : 'playing' },
  );
  act(() => ctx.result.current.start());
  await waitFor(() => expect(ctx.audios).toHaveLength(1));
  await act(async () => ctx.audios[0].onended?.());
  await waitFor(() => expect(ctx.result.current.phase).toBe('waiting-user'));

  // Simulate user speaking (loud frames) then stopping (silence frames)
  act(() => {
    ctx.frames(true, 4);
    ctx.frames(false, 16);
  });

  await waitFor(() => expect(ctx.audios).toHaveLength(2), { timeout: 3000 });
  expect(mocks.callerReply.mock.calls[1][2]).toBe(7);
});

it('describes stale-transcript simulator errors distinctly in TurnCue', async () => {
  const { describeTurnCue } =
    await import('@/components/self-test/workspace/turn-cue');
  const { vi: viCopy } = await import('@/i18n/vi');
  expect(
    describeTurnCue({
      phase: 'simulator-error',
      simulatorError: 'transcript_changed',
    }),
  ).toBe(viCopy.selfTestLive.transcriptPending);
  expect(
    describeTurnCue({
      phase: 'simulator-error',
      simulatorError: 'caller_generation_failed',
    }),
  ).toBe(viCopy.selfTestLive.simulatorError);
});
