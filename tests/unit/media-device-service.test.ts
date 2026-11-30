import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MockMediaDeviceService } from '@/mocks/mock-media-device-service';
import {
  isMediaReady,
  toDeviceCheckUpdate,
} from '@/domain/media-device/selectors';
import { selectDeviceReady } from '@/domain/live-test/selectors';
import { BrowserAudioCue } from '@/infrastructure/media-device/browser-audio-cue';

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('MediaDeviceService mock', () => {
  it('waits for explicit permission and drives a changing level without storing device IDs in the session result', async () => {
    const service = new MockMediaDeviceService();
    service.initialize();
    await vi.advanceTimersByTimeAsync(1000);
    expect(service.getSnapshot().microphone).toBe('unchecked');
    expect(service.getSnapshot().level).toBe(0);
    const request = service.requestMicrophone();
    expect(service.getSnapshot().microphone).toBe('requesting');
    await vi.advanceTimersByTimeAsync(250);
    await request;
    expect(service.getSnapshot().microphone).toBe('ready');
    await vi.advanceTimersByTimeAsync(200);
    const first = service.getSnapshot().level;
    await vi.advanceTimersByTimeAsync(200);
    expect(service.getSnapshot().level).not.toBe(first);
    const update = toDeviceCheckUpdate(service.getSnapshot());
    expect(JSON.stringify(update)).not.toContain('mock-input');
    expect(update.hasSelectedInput).toBe(true);
    service.dispose();
    expect(service.getSnapshot().inputs).toEqual([]);
    expect(service.getSnapshot().selectedInputId).toBeUndefined();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('allows output confirmation while microphone permission is blocked, then recovers on retry', async () => {
    const service = new MockMediaDeviceService({
      permissionOutcomes: ['blocked', 'ready'],
    });
    service.initialize();
    const denied = service.requestMicrophone();
    await vi.advanceTimersByTimeAsync(250);
    await denied;
    expect(service.getSnapshot().microphone).toBe('blocked');
    const output = service.playOutputCue();
    expect(service.getSnapshot().output).toBe('playing');
    await vi.advanceTimersByTimeAsync(600);
    await output;
    service.confirmOutput(true);
    expect(service.getSnapshot().output).toBe('heard');
    expect(isMediaReady(service.getSnapshot())).toBe(false);
    const retry = service.requestMicrophone();
    await vi.advanceTimersByTimeAsync(450);
    await retry;
    expect(isMediaReady(service.getSnapshot())).toBe(true);
    const device = {
      ...toDeviceCheckUpdate(service.getSnapshot()),
      participantId: 'guest',
      updatedAt: new Date().toISOString(),
    };
    expect(selectDeviceReady(device)).toBe(true);
    service.confirmOutput(false);
    expect(isMediaReady(service.getSnapshot())).toBe(false);
    expect(service.getSnapshot().microphone).toBe('ready');
    service.dispose();
  });

  it.each(['missing', 'error'] as const)(
    'simulates %s microphone errors without fabricating readiness',
    async (outcome) => {
      const service = new MockMediaDeviceService({
        permissionOutcomes: [outcome],
      });
      service.initialize();
      const request = service.requestMicrophone();
      await vi.advanceTimersByTimeAsync(250);
      await request;
      expect(service.getSnapshot().microphone).toBe(outcome);
      expect(isMediaReady(service.getSnapshot())).toBe(false);
      service.dispose();
    },
  );

  it('keeps output errors independent and stops a failed cue', async () => {
    const cue = {
      play: vi.fn().mockRejectedValue(new Error('Output failed')),
      stop: vi.fn(),
    };
    const service = new MockMediaDeviceService({ cuePlayer: cue });
    service.initialize();
    await service.playOutputCue();
    expect(service.getSnapshot().output).toBe('error');
    expect(service.getSnapshot().microphone).toBe('unchecked');
    expect(cue.stop).toHaveBeenCalled();
    service.dispose();
  });

  it('invalidates checks on devicechange, handles network events and unsubscribes when disposed', async () => {
    let network!: (value: 'online' | 'offline') => void;
    let change!: () => void;
    const unsubscribe = vi.fn();
    const service = new MockMediaDeviceService({
      subscribeEnvironment: (onNetwork, onChange) => {
        network = onNetwork;
        change = onChange;
        return unsubscribe;
      },
    });
    service.initialize();
    const request = service.requestMicrophone();
    await vi.advanceTimersByTimeAsync(450);
    await request;
    expect(service.getSnapshot().level).toBeGreaterThan(0);
    const output = service.playOutputCue();
    await vi.advanceTimersByTimeAsync(600);
    await output;
    service.confirmOutput(true);
    expect(isMediaReady(service.getSnapshot())).toBe(true);
    network('offline');
    expect(isMediaReady(service.getSnapshot())).toBe(false);
    network('online');
    change();
    expect(service.getSnapshot().microphone).toBe('unchecked');
    expect(service.getSnapshot().output).toBe('unchecked');
    expect(service.getSnapshot().level).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
    service.replaceInputs([]);
    expect(service.getSnapshot().microphone).toBe('missing');
    service.dispose();
    expect(unsubscribe).toHaveBeenCalledTimes(1);
  });

  it('cancels pending permission and cue work when leaving', async () => {
    const service = new MockMediaDeviceService();
    service.initialize();
    const request = service.requestMicrophone();
    const output = service.playOutputCue();
    service.dispose();
    await Promise.all([request, output]);
    expect(service.getSnapshot().microphone).toBe('unchecked');
    expect(service.getSnapshot().output).toBe('unchecked');
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('local synthesized output cue', () => {
  it('creates audio nodes only on play and releases them on stop', async () => {
    const oscillator = {
      frequency: { setValueAtTime: vi.fn() },
      connect: vi.fn(),
      disconnect: vi.fn(),
      start: vi.fn(),
      stop: vi.fn(),
      onended: null,
    };
    const gain = {
      gain: { setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn() },
      connect: vi.fn(),
      disconnect: vi.fn(),
    };
    const close = vi.fn().mockResolvedValue(undefined);
    const constructed = vi.fn();
    class FakeAudioContext {
      currentTime = 0;
      destination = {};
      constructor() {
        constructed();
      }
      resume = vi.fn().mockResolvedValue(undefined);
      close = close;
      createOscillator = () => oscillator;
      createGain = () => gain;
    }
    vi.stubGlobal('AudioContext', FakeAudioContext);
    const cue = new BrowserAudioCue();
    expect(constructed).not.toHaveBeenCalled();
    const playing = cue.play();
    await Promise.resolve();
    expect(oscillator.start).toHaveBeenCalled();
    cue.stop();
    await playing;
    expect(close).toHaveBeenCalledTimes(1);
    expect(oscillator.disconnect).toHaveBeenCalled();
    expect(gain.disconnect).toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});
