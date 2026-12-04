import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useContinuousCall } from '@/hooks/use-continuous-call';
import {
  RunServerBusy,
  RunCallerError,
} from '@/infrastructure/self-test/backend-client';

const mocks = vi.hoisted(() => ({
  continuous: vi.fn(),
  open: vi.fn(),
  startMic: vi.fn(),
  stopMic: vi.fn(),
  setMuted: vi.fn(),
  close: vi.fn(),
  send: vi.fn(),
  advance: vi.fn(),
  callerReply: vi.fn(),
  callerContext: vi.fn(),
  callerPlayback: vi.fn(),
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
vi.mock('@/infrastructure/self-test/continuous-microphone', () => ({
  startContinuousMicrophone: mocks.startMic,
}));
let audio: HTMLAudioElement;
beforeEach(() => {
  mocks.continuous.mockResolvedValue(undefined);
  mocks.open.mockResolvedValue({ send: mocks.send, close: mocks.close });
  mocks.startMic.mockResolvedValue({
    stop: mocks.stopMic,
    setMuted: mocks.setMuted,
  });
  mocks.advance.mockResolvedValue(true);
  mocks.callerContext.mockResolvedValue({
    transcriptWatermark: 0,
    pendingTranscript: false,
  });
  mocks.callerReply.mockImplementation(async (id: string) => ({
    turnId: id,
    state: 'generated',
    text: 'Xin chào',
    audioBase64: 'AA==',
    mimeType: 'audio/wav',
    transcriptWatermark: 0,
  }));
  mocks.callerPlayback.mockImplementation(
    async (_id: string, type: string) => ({
      state: type === 'play' ? 'playing' : 'observed',
      transcriptWatermark: 1,
    }),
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
        ],
      }),
    }),
  );
  vi.stubGlobal(
    'Audio',
    class {
      muted = false;
      src = '';
      onended = null;
      onerror = null;
      play = vi.fn().mockResolvedValue(undefined);
      pause = vi.fn();
      constructor() {
        audio = this as unknown as HTMLAudioElement;
      }
    },
  );
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

it('keeps future caller audio muted and stops the bounded session after three minutes', async () => {
  vi.mocked(fetch).mockResolvedValue({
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
  } as Response);
  vi.useFakeTimers();
  const { result } = renderHook(() => useContinuousCall(options));
  await act(async () => result.current.start());
  expect(result.current.phase).toBe('running');
  act(() => result.current.toggleSpeaker());
  await act(async () => audio.onended?.(new Event('ended')));
  await act(async () => vi.advanceTimersByTimeAsync(4000));
  expect(audio.muted).toBe(true);
  expect(audio.play).toHaveBeenCalledOnce();
  await act(async () => vi.advanceTimersByTimeAsync(175_999));
  expect(mocks.stopMic).not.toHaveBeenCalled();
  expect(mocks.continuous).not.toHaveBeenCalledWith({ type: 'stop' });
  await act(async () => vi.advanceTimersByTimeAsync(1));
  expect(mocks.stopMic).toHaveBeenCalledOnce();
  expect(result.current.phase).toBe('stopped');
});
const options = {
  runId: 'owned',
  scenarioId: 'otp-negation',
  remoteTurns: 0,
  accessible: true,
  connected: true,
  onAdvance: mocks.advance,
};

it('stops capture on closing audio and finalizes only after its playback acknowledgement', async () => {
  vi.useFakeTimers();
  vi.stubGlobal(
    'URL',
    class extends URL {
      static createObjectURL = vi.fn(() => 'blob:caller');
      static revokeObjectURL = vi.fn();
    },
  );
  mocks.callerReply.mockImplementation(async () => ({
    text: 'Xin chào',
    audioBase64: 'AA==',
    mimeType: 'audio/wav',
    turnId: 'turn-' + mocks.callerReply.mock.calls.length,
    state: 'generated',
    transcriptWatermark: 0,
    endConversation: mocks.callerReply.mock.calls.length === 6,
  }));
  const { result } = renderHook(() =>
    useContinuousCall({ ...options, interactiveAgent: true }),
  );
  await act(async () => result.current.start());
  for (let turn = 1; turn <= 6; turn++) {
    expect(mocks.callerReply).toHaveBeenCalledTimes(turn);
    await act(async () => audio.onended?.(new Event('ended')));
    if (turn < 6) {
      expect(result.current.phase).toBe('waiting-user');
      act(() => result.current.continueTurn());
      await act(async () => vi.advanceTimersByTimeAsync(250));
    }
  }
  expect(mocks.callerReply).toHaveBeenCalledTimes(6);
  expect(result.current.phase).toBe('stopped');
  expect(mocks.stopMic).toHaveBeenCalledOnce();
  expect(mocks.continuous).toHaveBeenCalledWith({ type: 'stop' });
});

it('releases capture while a closing acknowledgement is pending and automatically retries without replay', async () => {
  vi.stubGlobal(
    'URL',
    class extends URL {
      static createObjectURL = vi.fn(() => 'blob:caller');
      static revokeObjectURL = vi.fn();
    },
  );
  mocks.callerReply.mockResolvedValue({
    text: 'Tạm biệt',
    endConversation: true,
    turnId: 'ending',
    state: 'ready',
    audioBase64: 'AA==',
    mimeType: 'audio/wav',
  });
  const ack = Promise.withResolvers<{ endConversation: boolean }>();
  mocks.callerPlayback.mockImplementation(async (_id, type) =>
    type === 'complete' ? ack.promise : { state: 'playing' },
  );
  const { result } = renderHook(() =>
    useContinuousCall({ ...options, interactiveAgent: true }),
  );
  await act(async () => result.current.start());
  await act(async () => audio.onended?.(new Event('ended')));
  expect(mocks.stopMic).toHaveBeenCalledOnce();
  expect(mocks.continuous.mock.calls.map(([command]) => command.type)).toEqual([
    'start',
  ]);
  await act(async () =>
    ack.reject(new RunCallerError('transport_unavailable')),
  );
  expect(result.current.phase).toBe('stopping');
  mocks.callerPlayback.mockResolvedValue({
    endConversation: true,
    state: 'observed',
  });
  await waitFor(() => expect(result.current.phase).toBe('stopped'));
  expect(audio.play).toHaveBeenCalledOnce();
  expect(mocks.callerReply).toHaveBeenCalledOnce();
});

it('keeps the final acknowledgement alive when the completion snapshot arrives first', async () => {
  vi.stubGlobal(
    'URL',
    class extends URL {
      static createObjectURL = vi.fn(() => 'blob:caller');
      static revokeObjectURL = vi.fn();
    },
  );
  mocks.callerReply.mockResolvedValue({
    text: 'Tạm biệt',
    endConversation: true,
    turnId: 'ending',
    state: 'ready',
    audioBase64: 'AA==',
    mimeType: 'audio/wav',
  });
  const ack = Promise.withResolvers<{
    state: string;
    endConversation: boolean;
  }>();
  mocks.callerPlayback.mockImplementation(async (_id, type) =>
    type === 'complete' ? ack.promise : { state: 'playing' },
  );
  const { result, rerender } = renderHook((props) => useContinuousCall(props), {
    initialProps: { ...options, interactiveAgent: true },
  });
  await act(async () => result.current.start());
  await act(async () => audio.onended?.(new Event('ended')));
  const completionSignal = mocks.callerPlayback.mock.calls.find(
    (call) => call[1] === 'complete',
  )![2] as AbortSignal;
  rerender({ ...options, interactiveAgent: true, accessible: false });
  expect(completionSignal.aborted).toBe(false);
  await act(async () =>
    ack.resolve({ state: 'observed', endConversation: true }),
  );
  expect(result.current.phase).toBe('stopped');
  expect(mocks.stopMic).toHaveBeenCalledOnce();
});

it('recovers a lost closing receipt after the terminal snapshot without needing an accessible call', async () => {
  vi.stubGlobal(
    'URL',
    class extends URL {
      static createObjectURL = vi.fn(() => 'blob:caller');
      static revokeObjectURL = vi.fn();
    },
  );
  mocks.callerReply.mockResolvedValue({
    text: 'Tạm biệt',
    endConversation: true,
    turnId: 'ending',
    state: 'ready',
    audioBase64: 'AA==',
    mimeType: 'audio/wav',
  });
  const ack = Promise.withResolvers<{ state: string }>();
  let attempts = 0;
  mocks.callerPlayback.mockImplementation(async (_id, type) =>
    type === 'complete' && attempts++ === 0
      ? ack.promise
      : { state: 'observed' },
  );
  const { result, rerender } = renderHook((props) => useContinuousCall(props), {
    initialProps: { ...options, interactiveAgent: true },
  });
  await act(async () => result.current.start());
  await act(async () => audio.onended?.(new Event('ended')));
  rerender({ ...options, interactiveAgent: true, accessible: false });
  await act(async () =>
    ack.reject(new RunCallerError('transport_unavailable')),
  );
  await waitFor(() => expect(result.current.phase).toBe('stopped'));
  expect(mocks.close).toHaveBeenCalledOnce();
  expect(mocks.stopMic).toHaveBeenCalledOnce();
  expect(audio.play).toHaveBeenCalledOnce();
});

it('rejects admission before opening the mic and retries the same run without stopping it', async () => {
  mocks.continuous.mockRejectedValueOnce(new RunServerBusy());
  const { result } = renderHook(() => useContinuousCall(options));
  await act(async () => result.current.start());
  await waitFor(() => expect(result.current.phase).toBe('busy'));
  expect(result.current.busy).toBe(false);
  expect(mocks.startMic).not.toHaveBeenCalled();
  expect(mocks.advance).not.toHaveBeenCalled();
  expect(mocks.close).toHaveBeenCalledOnce();
  expect(mocks.continuous.mock.calls.map(([cmd]) => cmd.type)).toEqual([
    'start',
  ]);
  await act(async () => result.current.start());
  await waitFor(() => expect(result.current.phase).toBe('running'));
  expect(mocks.startMic).toHaveBeenCalledOnce();
});

it('sends cancellation immediately while admission is unresolved', async () => {
  const admission = Promise.withResolvers<void>();
  mocks.continuous.mockReturnValueOnce(admission.promise);
  const { result } = renderHook(() => useContinuousCall(options));
  await act(async () => result.current.start());
  expect(mocks.continuous).toHaveBeenCalledOnce();
  act(() => result.current.cancel());
  expect(mocks.continuous).toHaveBeenCalledWith({ type: 'stop' });
  await act(async () => admission.reject(new RunServerBusy()));
  await waitFor(() => expect(result.current.phase).toBe('idle'));
  expect(mocks.continuous.mock.calls.map(([cmd]) => cmd.type)).toEqual([
    'start',
    'stop',
  ]);
  expect(mocks.startMic).not.toHaveBeenCalled();
});

it('keeps capture during a short event reconnect without resubmitting an ended caller clip', async () => {
  vi.useFakeTimers();
  const { result, rerender } = renderHook((props) => useContinuousCall(props), {
    initialProps: options,
  });
  await act(async () => result.current.start());
  expect(result.current.phase).toBe('running');
  rerender({ ...options, connected: false });
  await act(async () => audio.onended?.(new Event('ended')));
  expect(
    mocks.callerPlayback.mock.calls.filter((call) => call[1] === 'complete'),
  ).toHaveLength(1);
  act(() => mocks.startMic.mock.calls[0][0](new ArrayBuffer(1280)));
  expect(mocks.send).toHaveBeenCalledOnce();
  await act(async () => vi.advanceTimersByTimeAsync(5000));
  expect(mocks.stopMic).not.toHaveBeenCalled();
  rerender(options);
  await act(async () => {});
  expect(
    mocks.callerPlayback.mock.calls.filter((call) => call[1] === 'complete'),
  ).toHaveLength(1);
  expect(mocks.startMic).toHaveBeenCalledOnce();
  expect(audio.play).toHaveBeenCalledOnce();
  await act(async () => vi.advanceTimersByTimeAsync(6000));
  expect(mocks.stopMic).not.toHaveBeenCalled();
});

it('a delayed playback start never observes the clip before completion', async () => {
  let playing = () => {};
  const PreviousAudio = Audio;
  vi.stubGlobal(
    'Audio',
    class extends PreviousAudio {
      play = vi.fn(
        () =>
          new Promise<void>((resolve) => {
            playing = resolve;
          }),
      );
    },
  );
  const { result, rerender } = renderHook((props) => useContinuousCall(props), {
    initialProps: options,
  });
  await act(async () => result.current.start());
  expect(mocks.advance).not.toHaveBeenCalled();
  rerender({ ...options, connected: false });
  await act(async () => playing());
  expect(mocks.advance).not.toHaveBeenCalled();
  await act(async () => rerender(options));
  expect(
    mocks.callerPlayback.mock.calls.filter((call) => call[1] === 'complete'),
  ).toHaveLength(0);
  await act(async () => audio.onended?.(new Event('ended')));
  expect(
    mocks.callerPlayback.mock.calls.filter((call) => call[1] === 'complete'),
  ).toHaveLength(1);
  expect(audio.play).toHaveBeenCalledOnce();
  expect(mocks.startMic).toHaveBeenCalledOnce();
});

it('stops capture after ten seconds without event recovery and never restarts it automatically', async () => {
  vi.useFakeTimers();
  const { result, rerender } = renderHook((props) => useContinuousCall(props), {
    initialProps: options,
  });
  await act(async () => result.current.start());
  rerender({ ...options, connected: false });
  await act(async () => vi.advanceTimersByTimeAsync(9999));
  expect(mocks.stopMic).not.toHaveBeenCalled();
  await act(async () => vi.advanceTimersByTimeAsync(1));
  expect(mocks.stopMic).toHaveBeenCalledOnce();
  expect(mocks.close).toHaveBeenCalledOnce();
  expect(mocks.continuous).toHaveBeenCalledWith({ type: 'stop' });
  expect(result.current.phase).toBe('error');
  rerender(options);
  expect(mocks.startMic).toHaveBeenCalledOnce();
});

it('defers a scheduled next clip until reconnect without replaying the previous clip', async () => {
  vi.useFakeTimers();
  vi.mocked(fetch).mockResolvedValue({
    ok: true,
    json: async () => ({
      clips: [0, 1].map((index) => ({
        scenarioId: 'otp-negation',
        index,
        url: `/engine-test-audio/otp-negation-${index + 1}.wav`,
      })),
    }),
  } as Response);
  const { result, rerender } = renderHook((props) => useContinuousCall(props), {
    initialProps: options,
  });
  await act(async () => result.current.start());
  const first = audio;
  await act(async () => audio.onended?.(new Event('ended')));
  act(() => result.current.continueTurn());
  rerender({ ...options, connected: false });
  await act(async () => vi.advanceTimersByTimeAsync(350));
  expect(audio).toBe(first);
  expect(
    mocks.callerPlayback.mock.calls.filter((call) => call[1] === 'complete'),
  ).toHaveLength(1);
  await act(async () => rerender(options));
  expect(audio).not.toBe(first);
  expect(first.play).toHaveBeenCalledOnce();
  expect(audio.play).toHaveBeenCalledOnce();
  expect(mocks.callerReply).toHaveBeenCalledTimes(2);
});

it('does not start while disconnected and still stops immediately if audio fails during reconnect', async () => {
  const { result, rerender } = renderHook((props) => useContinuousCall(props), {
    initialProps: { ...options, connected: false },
  });
  await act(async () => result.current.start());
  expect(mocks.open).not.toHaveBeenCalled();
  rerender(options);
  act(() => result.current.start());
  await waitFor(() => expect(result.current.phase).toBe('running'));
  rerender({ ...options, connected: false });
  await act(async () => mocks.open.mock.calls[0][0]());
  expect(mocks.stopMic).toHaveBeenCalledOnce();
  expect(result.current.phase).toBe('error');
});

it('starts one capture, keeps it across callback renders, and applies microphone and speaker mute without replay', async () => {
  const { result, rerender, unmount } = renderHook(
    (props) => useContinuousCall(props),
    { initialProps: options },
  );
  act(() => {
    result.current.toggleMic();
    result.current.toggleSpeaker();
    result.current.start();
  });
  await waitFor(() => expect(result.current.phase).toBe('running'));
  expect(mocks.continuous).toHaveBeenCalledWith(
    {
      type: 'start',
      intervalMs: 4000,
      diagnostics: false,
    },
    expect.any(AbortSignal),
  );
  expect(mocks.setMuted).toHaveBeenLastCalledWith(true);
  expect(audio.muted).toBe(true);
  rerender({ ...options, onAdvance: vi.fn().mockResolvedValue(true) });
  expect(mocks.stopMic).not.toHaveBeenCalled();
  act(() => {
    result.current.toggleMic();
    result.current.toggleSpeaker();
  });
  expect(mocks.setMuted).toHaveBeenLastCalledWith(false);
  expect(audio.muted).toBe(false);
  expect(audio.play).toHaveBeenCalledOnce();
  unmount();
  expect(mocks.stopMic).toHaveBeenCalledOnce();
  expect(mocks.close).toHaveBeenCalledOnce();
  expect(mocks.continuous).toHaveBeenCalledWith({ type: 'stop' });
});

it('releases capture immediately but reports successful stop only after the backend flush', async () => {
  const { result } = renderHook(() => useContinuousCall(options));
  act(() => result.current.start());
  await waitFor(() => expect(result.current.phase).toBe('running'));
  let finish = () => {};
  mocks.continuous.mockImplementation(
    () =>
      new Promise<void>((resolve) => {
        finish = resolve;
      }),
  );
  let pending: Promise<boolean>;
  act(() => {
    pending = result.current.stop();
  });
  expect(mocks.stopMic).toHaveBeenCalledOnce();
  expect(audio.pause).toHaveBeenCalledOnce();
  expect(result.current.phase).toBe('stopping');
  await waitFor(() =>
    expect(mocks.continuous).toHaveBeenCalledWith({ type: 'stop' }),
  );
  await act(async () => {
    finish();
    expect(await pending!).toBe(true);
  });
  expect(result.current.phase).toBe('stopped');
});

it('reports backend stop failure and immediately cancels on accessibility revocation', async () => {
  const { result, rerender } = renderHook((props) => useContinuousCall(props), {
    initialProps: options,
  });
  act(() => result.current.start());
  await waitFor(() => expect(result.current.phase).toBe('running'));
  mocks.continuous.mockRejectedValue(new Error('offline'));
  await act(async () => expect(await result.current.stop()).toBe(false));
  expect(result.current.phase).toBe('error');
  mocks.continuous.mockResolvedValue(undefined);
  act(() => result.current.start());
  await waitFor(() => expect(result.current.phase).toBe('running'));
  rerender({ ...options, accessible: false });
  expect(mocks.stopMic).toHaveBeenCalledTimes(2);
  await act(async () => {});
  expect(result.current.busy).toBe(false);
});

it('finishes a graceful stop when the terminal snapshot arrives before its HTTP response', async () => {
  const { result, rerender } = renderHook((props) => useContinuousCall(props), {
    initialProps: options,
  });
  act(() => result.current.start());
  await waitFor(() => expect(result.current.phase).toBe('running'));
  let finish = () => {};
  mocks.continuous.mockImplementation(
    () =>
      new Promise<void>((resolve) => {
        finish = resolve;
      }),
  );
  let pending: Promise<boolean>;
  act(() => {
    pending = result.current.stop();
  });
  expect(mocks.stopMic).toHaveBeenCalledOnce();
  await waitFor(() =>
    expect(mocks.continuous).toHaveBeenCalledWith({ type: 'stop' }),
  );
  rerender({ ...options, accessible: false });
  expect(result.current.phase).toBe('stopping');
  await act(async () => {
    finish();
    expect(await pending!).toBe(true);
  });
  expect(result.current.phase).toBe('stopped');
  rerender(options);
  expect(mocks.startMic).toHaveBeenCalledOnce();
  expect(result.current.phase).toBe('stopped');
});

it('cleans up backend activation that finishes after navigation cancellation', async () => {
  let activate = () => {};
  mocks.continuous.mockImplementationOnce(
    () =>
      new Promise<void>((resolve) => {
        activate = resolve;
      }),
  );
  const { result, unmount } = renderHook(() => useContinuousCall(options));
  act(() => result.current.start());
  await waitFor(() => expect(mocks.continuous).toHaveBeenCalledOnce());
  unmount();
  await act(async () => activate());
  expect(mocks.continuous).toHaveBeenCalledWith({ type: 'stop' });
  expect(mocks.startMic).not.toHaveBeenCalled();
});

it('closes a publisher that opens after cancellation', async () => {
  let opened = () => {};
  mocks.open.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        opened = () => resolve({ close: mocks.close, send: mocks.send });
      }),
  );
  const { result, unmount } = renderHook(() => useContinuousCall(options));
  act(() => result.current.start());
  await waitFor(() => expect(mocks.open).toHaveBeenCalledOnce());
  unmount();
  await act(async () => opened());
  expect(mocks.close).toHaveBeenCalledOnce();
  expect(mocks.continuous).not.toHaveBeenCalled();
});

it('coalesces repeated stops until the same backend flush completes', async () => {
  const { result } = renderHook(() => useContinuousCall(options));
  await act(async () => result.current.start());
  let finish = () => {};
  mocks.continuous.mockImplementationOnce(
    () =>
      new Promise<void>((resolve) => {
        finish = resolve;
      }),
  );
  let first: Promise<boolean>, second: Promise<boolean>;
  act(() => {
    first = result.current.stop();
    second = result.current.stop();
  });
  await act(async () => {});
  expect(
    mocks.continuous.mock.calls.filter(([cmd]) => cmd.type === 'stop'),
  ).toHaveLength(1);
  await act(async () => {
    finish();
    expect(await first!).toBe(true);
    expect(await second!).toBe(true);
  });
  expect(mocks.stopMic).toHaveBeenCalledOnce();
});

it('does not clear the new run clock when an old run stop settles late', async () => {
  const { result, rerender } = renderHook((props) => useContinuousCall(props), {
    initialProps: options,
  });
  await act(async () => result.current.start());
  let finish = () => {};
  mocks.continuous.mockImplementationOnce(
    () =>
      new Promise<void>((resolve) => {
        finish = resolve;
      }),
  );
  act(() => {
    void result.current.stop();
  });
  await act(async () => {});
  rerender({ ...options, runId: 'new-owned-run' });
  await act(async () => result.current.start());
  const clock = result.current.elapsedStartedAtMs;
  expect(clock).not.toBeNull();
  await act(async () => finish());
  expect(result.current.phase).toBe('running');
  expect(result.current.elapsedStartedAtMs).toBe(clock);
  expect(mocks.stopMic).toHaveBeenCalledOnce();
});

it('stops before activation settles and never starts a late microphone', async () => {
  let activate = () => {};
  mocks.continuous.mockImplementationOnce(
    () =>
      new Promise<void>((resolve) => {
        activate = resolve;
      }),
  );
  const { result } = renderHook(() => useContinuousCall(options));
  await act(async () => result.current.start());
  expect(result.current.phase).toBe('starting');
  let stopped: Promise<boolean>;
  act(() => {
    stopped = result.current.stop();
  });
  expect(result.current.phase).toBe('stopping');
  expect((mocks.continuous.mock.calls[0][1] as AbortSignal).aborted).toBe(true);
  await act(async () => {
    expect(await stopped!).toBe(true);
  });
  expect(result.current.phase).toBe('stopped');
  await act(async () => activate());
  expect(mocks.continuous.mock.calls.map(([cmd]) => cmd.type)).toEqual([
    'start',
    'stop',
  ]);
  expect(mocks.startMic).not.toHaveBeenCalled();
  expect(mocks.close).toHaveBeenCalledOnce();
  expect(result.current.phase).toBe('stopped');
});

it('keeps protection capture active after a caller failure and retries the same transport intent', async () => {
  mocks.callerReply.mockRejectedValueOnce(new Error('Connection lost'));
  const { result } = renderHook(() => useContinuousCall(options));
  await act(async () => result.current.start());
  expect(result.current.phase).toBe('simulator-error');
  expect(mocks.stopMic).not.toHaveBeenCalled();
  expect(mocks.continuous).not.toHaveBeenCalledWith({ type: 'stop' });
  act(() => mocks.startMic.mock.calls[0][0](new ArrayBuffer(1280)));
  expect(mocks.send).toHaveBeenCalledOnce();
  const intent = mocks.callerReply.mock.calls[0][0];
  await act(async () => result.current.start());
  expect(mocks.callerReply.mock.calls[1][0]).toBe(intent);
  expect(result.current.phase).toBe('running');
  expect(
    mocks.callerPlayback.mock.calls.some((call) => call[1] === 'complete'),
  ).toBe(false);
});

it('retries a rejected playback with cached caller audio and never observes the failed attempt', async () => {
  const PreviousAudio = Audio;
  let attempts = 0;
  vi.stubGlobal(
    'Audio',
    class extends PreviousAudio {
      play = vi.fn(async () => {
        if (++attempts === 1) throw new Error('Playback blocked');
      });
    },
  );
  const { result } = renderHook(() => useContinuousCall(options));
  await act(async () => result.current.start());
  expect(result.current.phase).toBe('simulator-error');
  expect(
    mocks.callerPlayback.mock.calls.some((call) => call[1] === 'complete'),
  ).toBe(false);
  const intent = mocks.callerReply.mock.calls[0][0];
  await act(async () => result.current.start());
  expect(mocks.callerReply.mock.calls[1][0]).toBe(intent);
  await act(async () => audio.onended?.(new Event('ended')));
  expect(
    mocks.callerPlayback.mock.calls.filter((call) => call[1] === 'complete'),
  ).toHaveLength(1);
  expect(mocks.stopMic).not.toHaveBeenCalled();
});

it('does not mark caller audio observed when the speaker was muted for any part of playback', async () => {
  const { result } = renderHook(() => useContinuousCall(options));
  await act(async () => result.current.start());
  act(() => result.current.toggleSpeaker());
  act(() => result.current.toggleSpeaker());
  await act(async () => audio.onended?.(new Event('ended')));
  const completed = mocks.callerPlayback.mock.calls.find(
    (call) => call[1] === 'complete',
  );
  expect(completed?.[3]).toBe(false);
});

it('stopping before playback completes suppresses late completion and aborts the caller request', async () => {
  let resolveReply: (reply: unknown) => void = () => undefined;
  mocks.callerReply.mockImplementation(
    () =>
      new Promise((resolve) => {
        resolveReply = resolve;
      }),
  );
  const { result } = renderHook(() => useContinuousCall(options));
  await act(async () => result.current.start());
  const signal = mocks.callerReply.mock.calls[0][1] as AbortSignal;
  await act(async () => result.current.stop());
  expect(signal.aborted).toBe(true);
  await act(async () => resolveReply({ turnId: 'late', state: 'generated' }));
  expect(mocks.callerPlayback).not.toHaveBeenCalled();
  expect(mocks.stopMic).toHaveBeenCalledOnce();
});

it('uses the server deadline while microphone permission is pending and does not restart it after permission', async () => {
  vi.useFakeTimers();
  let grant: (value: unknown) => void = () => undefined;
  mocks.continuous.mockResolvedValueOnce({
    deadlineAt: 180_000,
    serverTime: 30_000,
    durationMs: 180_000,
  });
  mocks.startMic.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        grant = resolve;
      }),
  );
  const { result } = renderHook(() => useContinuousCall(options));
  await act(async () => result.current.start());
  await act(async () => vi.advanceTimersByTimeAsync(10_000));
  await act(async () =>
    grant({ stop: mocks.stopMic, setMuted: mocks.setMuted }),
  );
  expect(result.current.phase).toBe('running');
  await act(async () => vi.advanceTimersByTimeAsync(139_999));
  expect(mocks.stopMic).not.toHaveBeenCalled();
  await act(async () => vi.advanceTimersByTimeAsync(1));
  expect(mocks.stopMic).toHaveBeenCalledOnce();
  expect(result.current.phase).toBe('stopped');
});

it('waits for final transcript revisions before asking the caller for the next reply', async () => {
  vi.useFakeTimers();
  vi.mocked(fetch).mockResolvedValue({
    ok: true,
    json: async () => ({
      clips: [0, 1].map((index) => ({
        scenarioId: 'otp-negation',
        index,
        url: `/engine-test-audio/otp-negation-${index + 1}.wav`,
      })),
    }),
  } as Response);
  mocks.callerContext.mockResolvedValue({
    transcriptWatermark: 0,
    protectedUserWatermark: 0,
    pendingTranscript: false,
  });
  const { result } = renderHook(() => useContinuousCall(options));
  await act(async () => result.current.start());
  await act(async () => audio.onended?.(new Event('ended')));
  mocks.callerContext.mockResolvedValue({
    transcriptWatermark: 2,
    protectedUserWatermark: 2,
    pendingTranscript: true,
  });
  act(() => result.current.continueTurn());
  await act(async () => vi.advanceTimersByTimeAsync(500));
  expect(mocks.callerReply).toHaveBeenCalledOnce();
  mocks.callerContext.mockResolvedValue({
    transcriptWatermark: 3,
    protectedUserWatermark: 3,
    pendingTranscript: false,
  });
  await act(async () => vi.advanceTimersByTimeAsync(100));
  expect(mocks.callerReply).toHaveBeenCalledTimes(2);
  expect(mocks.callerReply.mock.calls[1][2]).toBe(3);
});

it('retries a lost completion acknowledgement without replaying audio or generating another turn', async () => {
  mocks.callerPlayback.mockImplementation(async (_id: string, type: string) => {
    if (type === 'complete') throw new Error('Completion response lost');
    return { state: 'playing' };
  });
  const { result } = renderHook(() => useContinuousCall(options));
  await act(async () => result.current.start());
  await act(async () => audio.onended?.(new Event('ended')));
  expect(result.current.phase).toBe('simulator-error');
  const completedId = mocks.callerPlayback.mock.calls.find(
    (call) => call[1] === 'complete',
  )?.[0];
  mocks.callerPlayback.mockResolvedValue({
    state: 'observed',
    transcriptWatermark: 1,
  });
  await act(async () => result.current.start());
  expect(result.current.phase).toBe('waiting-user');
  expect(mocks.callerReply).toHaveBeenCalledOnce();
  expect(mocks.callerPlayback.mock.calls.at(-1)?.[0]).toBe(completedId);
  expect(mocks.callerPlayback.mock.calls.at(-1)?.[1]).toBe('complete');
  expect(mocks.stopMic).not.toHaveBeenCalled();
});

it('isolates a stale playback-start rejection and never acknowledges the audio as observed', async () => {
  mocks.callerPlayback.mockImplementation(async (_id: string, type: string) => {
    if (type === 'started') throw new RunCallerError('transcript_changed');
    return { state: 'ready' };
  });
  const { result } = renderHook(() => useContinuousCall(options));
  await act(async () => result.current.start());
  await waitFor(() => expect(result.current.phase).toBe('simulator-error'));
  expect(result.current.simulatorError).toBe('transcript_changed');
  expect(
    mocks.callerPlayback.mock.calls.some((call) => call[1] === 'complete'),
  ).toBe(false);
  expect(mocks.stopMic).not.toHaveBeenCalled();
  expect(audio.pause).toHaveBeenCalled();
});
