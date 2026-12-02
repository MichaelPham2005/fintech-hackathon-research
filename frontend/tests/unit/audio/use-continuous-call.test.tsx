import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useContinuousCall } from '@/hooks/use-continuous-call';
import { RunServerBusy } from '@/infrastructure/self-test/backend-client';

const mocks = vi.hoisted(() => ({
  continuous: vi.fn(),
  open: vi.fn(),
  startMic: vi.fn(),
  stopMic: vi.fn(),
  setMuted: vi.fn(),
  close: vi.fn(),
  send: vi.fn(),
  advance: vi.fn(),
}));
vi.mock('@/infrastructure/self-test/backend-client', () => ({
  RunServerBusy: class extends Error {},
  BackendSelfTestClient: class {
    continuous = mocks.continuous;
    openAudioStream = mocks.open;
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
  await act(async () => vi.advanceTimersByTimeAsync(180_000));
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

it('does not terminate an unstarted run when admission rejects during cancellation', async () => {
  const admission = Promise.withResolvers<void>();
  mocks.continuous.mockReturnValueOnce(admission.promise);
  const { result } = renderHook(() => useContinuousCall(options));
  await act(async () => result.current.start());
  expect(mocks.continuous).toHaveBeenCalledOnce();
  act(() => result.current.cancel());
  await act(async () => admission.reject(new RunServerBusy()));
  await waitFor(() => expect(result.current.phase).toBe('idle'));
  expect(mocks.continuous.mock.calls.map(([cmd]) => cmd.type)).toEqual([
    'start',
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
  expect(mocks.advance).toHaveBeenCalledOnce();
  act(() => mocks.startMic.mock.calls[0][0](new ArrayBuffer(1280)));
  expect(mocks.send).toHaveBeenCalledOnce();
  await act(async () => vi.advanceTimersByTimeAsync(5000));
  expect(mocks.stopMic).not.toHaveBeenCalled();
  rerender(options);
  await act(async () => {});
  expect(mocks.advance).toHaveBeenCalledOnce();
  expect(mocks.startMic).toHaveBeenCalledOnce();
  expect(audio.play).toHaveBeenCalledOnce();
  await act(async () => vi.advanceTimersByTimeAsync(6000));
  expect(mocks.stopMic).not.toHaveBeenCalled();
});

it('defers a late playback-start acknowledgement until events reconnect and records it only once', async () => {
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
  expect(mocks.advance).toHaveBeenCalledOnce();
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
  expect(mocks.advance).toHaveBeenCalledOnce();
  await act(async () => rerender(options));
  expect(audio).not.toBe(first);
  expect(first.play).toHaveBeenCalledOnce();
  expect(audio.play).toHaveBeenCalledOnce();
  expect(mocks.advance).toHaveBeenCalledTimes(2);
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
  expect(mocks.continuous).toHaveBeenCalledWith({
    type: 'start',
    intervalMs: 4000,
    diagnostics: false,
  });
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

it('waits for activation before reconciling a rapid stop and never starts a late microphone', async () => {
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
  await act(async () => {
    activate();
    expect(await stopped!).toBe(true);
  });
  expect(mocks.continuous.mock.calls.map(([cmd]) => cmd.type)).toEqual([
    'start',
    'stop',
  ]);
  expect(mocks.startMic).not.toHaveBeenCalled();
  expect(mocks.close).toHaveBeenCalledOnce();
  expect(result.current.phase).toBe('stopped');
});
