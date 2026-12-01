import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useContinuousCall } from '@/hooks/use-continuous-call';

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
  onAdvance: mocks.advance,
};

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
