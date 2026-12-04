/* Audio render-thread framing: never wait for HTTP, inference or script playback. */
class ContinuousPCMProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.position = 0;
    this.total = 0;
    this.count = 0;
    this.frame = new ArrayBuffer(1280);
    this.view = new DataView(this.frame);
    this.offset = 0;
  }
  process(inputs) {
    const channels = inputs[0];
    if (!channels?.length) return true;
    for (let i = 0; i < channels[0].length; i++) {
      let value = 0;
      for (const channel of channels) value += channel[i] / channels.length;
      this.total += Number.isFinite(value) ? value : 0;
      this.count++;
      this.position += 16000;
      if (this.position >= sampleRate) {
        this.position -= sampleRate;
        const normalized = Math.max(-1, Math.min(1, this.total / this.count));
        this.view.setInt16(
          this.offset,
          Math.round(normalized * (normalized < 0 ? 32768 : 32767)),
          true,
        );
        this.total = 0;
        this.count = 0;
        this.offset += 2;
        if (this.offset === 1280) {
          this.port.postMessage(this.frame, [this.frame]);
          this.frame = new ArrayBuffer(1280);
          this.view = new DataView(this.frame);
          this.offset = 0;
        }
      }
    }
    return true;
  }
}
registerProcessor('continuous-pcm', ContinuousPCMProcessor);
