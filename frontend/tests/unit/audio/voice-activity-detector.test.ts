import { describe, expect, it, vi } from 'vitest';
import { VoiceActivityDetector } from '@/infrastructure/self-test/voice-activity-detector';

function frame(amplitude: number): ArrayBuffer {
  const data = new Int16Array(640);
  data.fill(Math.round(amplitude * 32767));
  return data.buffer;
}

describe('VoiceActivityDetector', () => {
  it('starts a user turn after sustained speech and ends it after sustained silence', () => {
    const onChange = vi.fn();
    const detector = new VoiceActivityDetector(onChange);

    detector.process(frame(0.08));
    expect(onChange).not.toHaveBeenCalled();
    detector.process(frame(0.08));
    expect(onChange).toHaveBeenLastCalledWith(true);

    // Current detector closes a turn after 600ms (15 x 40ms PCM frames).
    for (let i = 0; i < 14; i++) detector.process(frame(0));
    expect(onChange).toHaveBeenCalledTimes(1);
    detector.process(frame(0));
    expect(onChange).toHaveBeenLastCalledWith(false);
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it('does not treat low-level background noise as a spoken turn', () => {
    const onChange = vi.fn();
    const detector = new VoiceActivityDetector(onChange);

    for (let i = 0; i < 40; i++) detector.process(frame(0.005));

    expect(onChange).not.toHaveBeenCalled();
  });
});
