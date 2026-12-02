const frameSamples = 640;
const speechThreshold = 0.02;
const speechFramesRequired = 2;
const silenceFramesRequired = 30;

/** Local PCM level gate for turn boundaries; audio content never leaves this tab. */
export class VoiceActivityDetector {
  private speechFrames = 0;
  private silenceFrames = 0;
  private speaking = false;

  constructor(private readonly onChange: (speaking: boolean) => void) {}

  process(frame: ArrayBuffer) {
    if (frame.byteLength !== frameSamples * 2) return;
    const samples = new DataView(frame);
    let squared = 0;
    for (let i = 0; i < frameSamples; i++) {
      const sample = samples.getInt16(i * 2, true) / 32768;
      squared += sample * sample;
    }
    const rms = Math.sqrt(squared / frameSamples);

    if (rms >= speechThreshold) {
      this.speechFrames++;
      if (this.speechFrames >= speechFramesRequired) {
        this.silenceFrames = 0;
        if (!this.speaking) {
          this.speaking = true;
          this.onChange(true);
        }
      }
      return;
    }

    this.speechFrames = 0;
    if (!this.speaking) return;
    this.silenceFrames++;
    if (this.silenceFrames >= silenceFramesRequired) {
      this.speaking = false;
      this.silenceFrames = 0;
      this.onChange(false);
    }
  }

  reset() {
    this.speechFrames = 0;
    this.silenceFrames = 0;
    this.speaking = false;
  }
}
