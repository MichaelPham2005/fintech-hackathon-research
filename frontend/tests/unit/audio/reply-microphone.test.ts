import { describe, expect, it, vi } from 'vitest';
import {
  encodeMonoPcm,
  startReplyMicrophone,
} from '@/infrastructure/self-test/reply-microphone';

describe('Self-Test spoken reply', () => {
  it('packs mono samples as signed little-endian PCM and clips to the Google input range', () => {
    expect([...encodeMonoPcm(new Float32Array([-2, 0, 0.5, 1]))]).toEqual([
      0, 128, 0, 0, 0, 64, 255, 127,
    ]);
  });

  it('releases the microphone if recording setup fails after permission is granted', async () => {
    const stop = vi.fn();
    vi.stubGlobal(
      'MediaRecorder',
      class {
        constructor() {
          throw new Error('unavailable');
        }
      },
    );
    vi.stubGlobal('navigator', {
      mediaDevices: {
        getUserMedia: async () => ({ getTracks: () => [{ stop }] }),
      },
    });
    try {
      await expect(startReplyMicrophone()).rejects.toThrow();
      expect(stop).toHaveBeenCalledOnce();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
