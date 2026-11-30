import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BrowserMediaDeviceService } from '@/infrastructure/media-device/browser-media-device-service';

const originalMediaDevices = Object.getOwnPropertyDescriptor(
  navigator,
  'mediaDevices',
);
const originalAudioContext = Object.getOwnPropertyDescriptor(
  window,
  'AudioContext',
);
const originalRequestAnimationFrame = Object.getOwnPropertyDescriptor(
  window,
  'requestAnimationFrame',
);
const originalCancelAnimationFrame = Object.getOwnPropertyDescriptor(
  window,
  'cancelAnimationFrame',
);

function installBrowserMocks() {
  const tracks: Array<{
    track: MediaStreamTrack;
    stop: ReturnType<typeof vi.fn>;
  }> = [];
  const contexts: Array<{ close: ReturnType<typeof vi.fn> }> = [];
  const createStream = (deviceId: string, label: string) => {
    const stop = vi.fn();
    const track = Object.assign(new EventTarget(), {
      kind: 'audio',
      id: 'track-' + deviceId,
      label,
      enabled: true,
      muted: false,
      readyState: 'live',
      stop,
      getSettings: () => ({ deviceId }),
    }) as unknown as MediaStreamTrack;
    tracks.push({ track, stop });
    return {
      getAudioTracks: () => [track],
      getTracks: () => [track],
    } as MediaStream;
  };
  const getUserMedia = vi
    .fn()
    .mockImplementation(async (constraints: MediaStreamConstraints) => {
      const deviceId =
        typeof constraints.audio === 'object' &&
        constraints.audio.deviceId !== undefined
          ? 'mic-headset'
          : 'mic-default';
      return createStream(
        deviceId,
        deviceId === 'mic-headset' ? 'Tai nghe' : 'Micro tích hợp',
      );
    });
  const enumerateDevices = vi.fn().mockResolvedValue([
    { kind: 'audioinput', deviceId: 'mic-default', label: 'Micro tích hợp' },
    { kind: 'audioinput', deviceId: 'mic-headset', label: 'Tai nghe' },
  ]);
  let frameCallback: FrameRequestCallback | undefined;
  const mediaDevices = new EventTarget();
  Object.defineProperties(mediaDevices, {
    getUserMedia: { value: getUserMedia },
    enumerateDevices: { value: enumerateDevices },
  });
  Object.defineProperty(navigator, 'mediaDevices', {
    configurable: true,
    value: mediaDevices,
  });

  class FakeAudioContext {
    readonly close = vi.fn().mockResolvedValue(undefined);
    readonly resume = vi.fn().mockResolvedValue(undefined);

    constructor() {
      contexts.push(this);
    }

    createMediaStreamSource() {
      return { connect: vi.fn(), disconnect: vi.fn() };
    }

    createAnalyser() {
      return {
        fftSize: 1024,
        getByteTimeDomainData: (samples: Uint8Array) => {
          samples.fill(128);
          samples[0] = 255;
        },
      };
    }
  }
  Object.defineProperty(window, 'AudioContext', {
    configurable: true,
    value: FakeAudioContext,
  });
  Object.defineProperty(window, 'requestAnimationFrame', {
    configurable: true,
    value: vi.fn((callback: FrameRequestCallback) => {
      frameCallback = callback;
      return 1;
    }),
  });
  Object.defineProperty(window, 'cancelAnimationFrame', {
    configurable: true,
    value: vi.fn(),
  });
  const cuePlayer = {
    play: vi.fn().mockResolvedValue(undefined),
    stop: vi.fn(),
  };
  const service = new BrowserMediaDeviceService(cuePlayer);

  return {
    service,
    getUserMedia,
    tracks,
    contexts,
    cuePlayer,
    sample: (time: number) => frameCallback?.(time),
  };
}

beforeEach(() => {
  Object.defineProperty(window, 'AudioContext', {
    configurable: true,
    value: undefined,
  });
});

afterEach(() => {
  if (originalMediaDevices)
    Object.defineProperty(navigator, 'mediaDevices', originalMediaDevices);
  else Reflect.deleteProperty(navigator, 'mediaDevices');
  if (originalAudioContext)
    Object.defineProperty(window, 'AudioContext', originalAudioContext);
  else Reflect.deleteProperty(window, 'AudioContext');
  if (originalRequestAnimationFrame)
    Object.defineProperty(
      window,
      'requestAnimationFrame',
      originalRequestAnimationFrame,
    );
  else Reflect.deleteProperty(window, 'requestAnimationFrame');
  if (originalCancelAnimationFrame)
    Object.defineProperty(
      window,
      'cancelAnimationFrame',
      originalCancelAnimationFrame,
    );
  else Reflect.deleteProperty(window, 'cancelAnimationFrame');
});

describe('BrowserMediaDeviceService', () => {
  it('uses the browser default input only after an explicit request and stops the stream on dispose', async () => {
    const { service, getUserMedia, tracks, contexts, cuePlayer, sample } =
      installBrowserMocks();
    service.initialize();

    expect(getUserMedia).not.toHaveBeenCalled();
    expect(service.getSnapshot().source).toBe('device');

    await service.requestMicrophone();

    expect(getUserMedia).toHaveBeenCalledWith({
      audio: true,
      video: false,
    });
    expect(service.getSnapshot().microphone).toBe('ready');
    expect(service.getSnapshot().selectedInputId).toBe('mic-default');
    expect(service.getSnapshot().inputs).toHaveLength(2);
    sample(100);
    expect(service.getSnapshot().inputDetected).toBe(true);
    expect(service.getSnapshot().level).toBeGreaterThan(0);

    service.dispose();

    expect(tracks[0].stop).toHaveBeenCalledOnce();
    expect(contexts[0].close).toHaveBeenCalledOnce();
    expect(cuePlayer.stop).toHaveBeenCalled();
  });

  it('requests a specifically selected input only when the user changes it', async () => {
    const { service, getUserMedia, tracks } = installBrowserMocks();
    service.initialize();
    await service.requestMicrophone();

    await service.selectInput('mic-headset');

    expect(getUserMedia).toHaveBeenLastCalledWith({
      audio: { deviceId: { exact: 'mic-headset' } },
      video: false,
    });
    expect(tracks[0].stop).toHaveBeenCalledOnce();
    expect(service.getSnapshot().selectedInputId).toBe('mic-headset');
    expect(service.getSnapshot().microphone).toBe('ready');

    service.dispose();
    expect(tracks[1].stop).toHaveBeenCalledOnce();
  });

  it('maps browser permission denial to the blocked state', async () => {
    const { service, getUserMedia } = installBrowserMocks();
    getUserMedia.mockRejectedValue(
      Object.assign(new Error('Permission denied'), {
        name: 'NotAllowedError',
      }),
    );
    service.initialize();

    await service.requestMicrophone();

    expect(service.getSnapshot().microphone).toBe('blocked');
    service.dispose();
  });
});
