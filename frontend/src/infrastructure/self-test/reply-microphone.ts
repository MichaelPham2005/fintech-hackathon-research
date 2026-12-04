const sampleRate = 16000;
const maxSeconds = 20;

/** The backend accepts raw, signed 16-bit mono samples in little-endian order. */
export function encodeMonoPcm(samples: Float32Array): Uint8Array<ArrayBuffer> {
  const result = new Uint8Array(samples.length * 2);
  const view = new DataView(result.buffer);
  for (let index = 0; index < samples.length; index++) {
    const value = Math.max(-1, Math.min(1, samples[index]));
    view.setInt16(
      index * 2,
      Math.round(value * (value < 0 ? 32768 : 32767)),
      true,
    );
  }
  return result;
}

/** Caller owns a single press. Permission denial and unsupported codecs allow a typed retry. */
export async function startReplyMicrophone() {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { channelCount: 1, echoCancellation: true },
    video: false,
  });
  const stopTracks = () => stream.getTracks().forEach((track) => track.stop());
  const chunks: Blob[] = [];
  let cancelled = false;
  try {
    const recorder = new MediaRecorder(stream);
    const stopCapture = () => {
      if (recorder.state !== 'inactive') recorder.stop();
      stopTracks();
    };
    let failed = false;
    const stopped = new Promise<void>((resolve) => {
      recorder.ondataavailable = (event) => {
        if (!cancelled && event.data.size) chunks.push(event.data);
      };
      recorder.onerror = () => {
        failed = true;
        stopTracks();
        resolve();
      };
      recorder.onstop = () => resolve();
    });
    recorder.start();
    const timer = window.setTimeout(stopCapture, maxSeconds * 1000);
    return {
      cancel() {
        cancelled = true;
        window.clearTimeout(timer);
        stopCapture();
        chunks.length = 0;
      },
      async finish() {
        window.clearTimeout(timer);
        stopCapture();
        await stopped;
        if (failed || cancelled || !chunks.length)
          throw new Error('No microphone audio');
        const encoded = await new Blob(chunks, {
          type: recorder.mimeType,
        }).arrayBuffer();
        chunks.length = 0;
        const decoder = new OfflineAudioContext(1, 1, sampleRate);
        const decoded = await decoder.decodeAudioData(encoded);
        const count = Math.min(decoded.length, maxSeconds * sampleRate);
        if (cancelled || !count) throw new Error('No microphone audio');
        const mono = new OfflineAudioContext(1, count, sampleRate);
        const source = mono.createBufferSource();
        source.buffer = decoded;
        source.connect(mono.destination);
        source.start();
        const rendered = await mono.startRendering();
        if (cancelled) throw new Error('Recording cancelled');
        return encodeMonoPcm(rendered.getChannelData(0));
      },
    };
  } catch (error) {
    stopTracks();
    throw error;
  }
}
