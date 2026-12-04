import { afterEach, expect, it, vi } from 'vitest';
import { startContinuousMicrophone } from '@/infrastructure/self-test/continuous-microphone';

afterEach(() => vi.unstubAllGlobals());
it('releases a late permission grant before creating an audio context after cancellation', async () => {
  const controller = new AbortController();
  const stop = vi.fn(),
    contextCreated = vi.fn(),
    send = vi.fn();
  let grant: (stream: {
    getTracks: () => { stop: () => void }[];
  }) => void = () => undefined;
  vi.stubGlobal('navigator', {
    mediaDevices: {
      getUserMedia: () =>
        new Promise((resolve) => {
          grant = resolve;
        }),
    },
  });
  vi.stubGlobal('AudioContext', contextCreated);
  const pending = startContinuousMicrophone(send, vi.fn(), controller.signal);
  const rejected = expect(pending).rejects.toThrow();
  controller.abort();
  grant({ getTracks: () => [{ stop }] });
  await rejected;
  expect(stop).toHaveBeenCalledOnce();
  expect(contextCreated).not.toHaveBeenCalled();
  expect(send).not.toHaveBeenCalled();
});
it.each(['worklet', 'resume'])(
  'aborting during pending %s immediately releases tracks/context and cannot forward queued frames',
  async (phase) => {
    const controller = new AbortController();
    const stop = vi.fn(),
      close = vi.fn().mockResolvedValue(undefined),
      send = vi.fn(),
      createSource = vi
        .fn()
        .mockReturnValue({ connect: vi.fn(), disconnect: vi.fn() });
    let finish: () => void = () => undefined;
    const paused = new Promise<void>((resolve) => {
      finish = resolve;
    });
    const port = {
      onmessage: null as null | ((event: { data: ArrayBuffer }) => void),
      close: vi.fn(),
    };
    const addModule = vi
      .fn()
      .mockReturnValue(phase === 'worklet' ? paused : Promise.resolve());
    const resume = vi
      .fn()
      .mockReturnValue(phase === 'resume' ? paused : Promise.resolve());
    vi.stubGlobal('navigator', {
      mediaDevices: {
        getUserMedia: vi
          .fn()
          .mockResolvedValue({ getTracks: () => [{ stop }] }),
      },
    });
    vi.stubGlobal(
      'AudioWorkletNode',
      class {
        port = port;
        connect = vi.fn();
        disconnect = vi.fn();
      },
    );
    vi.stubGlobal(
      'AudioContext',
      class {
        audioWorklet = { addModule };
        destination = {};
        resume = resume;
        close = close;
        createMediaStreamSource = createSource;
      },
    );
    const pending = startContinuousMicrophone(send, vi.fn(), controller.signal);
    const rejected = expect(pending).rejects.toThrow();
    await vi.waitFor(() =>
      expect(phase === 'worklet' ? addModule : resume).toHaveBeenCalledOnce(),
    );
    const queuedFrame = port.onmessage;
    controller.abort();
    expect(stop).toHaveBeenCalledOnce();
    expect(close).toHaveBeenCalledOnce();
    queuedFrame?.({ data: new ArrayBuffer(1280) });
    finish();
    await rejected;
    expect(send).not.toHaveBeenCalled();
    if (phase === 'worklet') expect(createSource).not.toHaveBeenCalled();
  },
);
it('opens one microphone, forwards frames, and synchronously releases tracks and nodes on stop', async () => {
  const stop = vi.fn(),
    disconnect = vi.fn(),
    close = vi.fn().mockResolvedValue(undefined);
  const track = { stop, enabled: true };
  const getUserMedia = vi.fn().mockResolvedValue({ getTracks: () => [track] });
  vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } });
  const port = {
    onmessage: null as null | ((e: { data: ArrayBuffer }) => void),
    close: vi.fn(),
  };
  vi.stubGlobal(
    'AudioWorkletNode',
    class {
      port = port;
      connect = vi.fn();
      disconnect = disconnect;
    },
  );
  vi.stubGlobal(
    'AudioContext',
    class {
      audioWorklet = { addModule: vi.fn().mockResolvedValue(undefined) };
      destination = {};
      resume = vi.fn().mockResolvedValue(undefined);
      close = close;
      createMediaStreamSource = () => ({ connect: vi.fn(), disconnect });
    },
  );
  const send = vi.fn();
  const capture = await startContinuousMicrophone(send, vi.fn());
  capture.setMuted?.(true);
  expect(track.enabled).toBe(false);
  capture.setMuted?.(false);
  expect(track.enabled).toBe(true);
  port.onmessage?.({ data: new ArrayBuffer(1280) });
  expect(send).toHaveBeenCalledOnce();
  capture.stop();
  capture.stop();
  expect(stop).toHaveBeenCalledOnce();
  expect(close).toHaveBeenCalledOnce();
  expect(port.close).toHaveBeenCalledOnce();
  expect(disconnect).toHaveBeenCalledTimes(2);
  expect(getUserMedia).toHaveBeenCalledOnce();
});
it('releases a microphone if worklet loading fails', async () => {
  const stop = vi.fn(),
    close = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal('navigator', {
    mediaDevices: {
      getUserMedia: vi.fn().mockResolvedValue({ getTracks: () => [{ stop }] }),
    },
  });
  vi.stubGlobal(
    'AudioContext',
    class {
      audioWorklet = {
        addModule: vi.fn().mockRejectedValue(new Error('load failed')),
      };
      close = close;
    },
  );
  await expect(startContinuousMicrophone(vi.fn(), vi.fn())).rejects.toThrow(
    'load failed',
  );
  expect(stop).toHaveBeenCalledOnce();
  expect(close).toHaveBeenCalledOnce();
});
