import type { AudioCuePlayer } from '@/domain/media-device/service';

export class BrowserAudioCue implements AudioCuePlayer {
  private context?: AudioContext;
  private oscillator?: OscillatorNode;
  private gain?: GainNode;
  private finish?: () => void;
  async play() {
    this.stop();
    const AudioContextClass =
      window.AudioContext ??
      (window as typeof window & { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioContextClass) throw new Error('Audio output is unsupported');
    const context = new AudioContextClass();
    this.context = context;
    await context.resume();
    if (this.context !== context) return;
    await new Promise<void>((resolve) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      this.oscillator = oscillator;
      this.gain = gain;
      this.finish = resolve;
      const at = context.currentTime;
      oscillator.frequency.setValueAtTime(440, at);
      oscillator.frequency.setValueAtTime(660, at + 0.2);
      oscillator.frequency.setValueAtTime(880, at + 0.4);
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(0.1, at + 0.015);
      gain.gain.setValueAtTime(0.1, at + 0.55);
      gain.gain.linearRampToValueAtTime(0, at + 0.6);
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.onended = () => this.stop();
      oscillator.start(at);
      oscillator.stop(at + 0.6);
    });
  }
  stop() {
    const context = this.context;
    this.context = undefined;
    if (this.oscillator) {
      this.oscillator.onended = null;
      try {
        this.oscillator.stop();
      } catch {
        /* A finished cue cannot be stopped twice. */
      }
      this.oscillator.disconnect();
    }
    this.gain?.disconnect();
    this.oscillator = undefined;
    this.gain = undefined;
    if (context) void context.close().catch(() => undefined);
    this.finish?.();
    this.finish = undefined;
  }
}
