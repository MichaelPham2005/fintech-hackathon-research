export interface ContinuousMicrophone {
  stop(): void;
  setMuted?(muted: boolean): void;
}

export async function startContinuousMicrophone(
  onFrame: (pcm: ArrayBuffer) => void,
  onError: () => void,
  signal?: AbortSignal,
): Promise<ContinuousMicrophone> {
  signal?.throwIfAborted();
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      channelCount: 1,
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
    },
  });
  let context: AudioContext | undefined;
  let source: MediaStreamAudioSourceNode | undefined;
  let worklet: AudioWorkletNode | undefined;
  let stopped = false;
  const stop = () => {
    if (stopped) return;
    stopped = true;
    signal?.removeEventListener('abort', stop);
    stream.getTracks().forEach((track) => track.stop());
    if (worklet) {
      worklet.port.onmessage = null;
      worklet.port.close();
      worklet.disconnect();
    }
    source?.disconnect();
    void context?.close().catch(() => {
      console.warn('[self-test] Failed to close microphone AudioContext');
    });
  };
  try {
    // Permission cannot be cancelled by getUserMedia itself. A late grant must
    // release its tracks before an AudioContext or render-thread task is created.
    signal?.throwIfAborted();
    signal?.addEventListener('abort', stop, { once: true });
    context = new AudioContext();
    await context.audioWorklet.addModule('/engine-test-audio/pcm-worklet.js');
    signal?.throwIfAborted();
    source = context.createMediaStreamSource(stream);
    worklet = new AudioWorkletNode(context, 'continuous-pcm');
    worklet.port.onmessage = ({ data }: MessageEvent<ArrayBuffer>) => {
      if (stopped) return;
      try {
        if (!(data instanceof ArrayBuffer) || data.byteLength !== 1280)
          throw new Error('Invalid PCM frame');
        onFrame(data);
      } catch {
        stop();
        onError();
      }
    };
    worklet.onprocessorerror = () => {
      if (stopped) return;
      stop();
      onError();
    };
    source.connect(worklet);
    // The worklet writes silence to its output; this keeps the render graph active
    // without monitoring the microphone through the user's speakers.
    worklet.connect(context.destination);
    await context.resume();
    signal?.throwIfAborted();
    return {
      stop,
      setMuted(muted) {
        if (!stopped)
          stream.getTracks().forEach((track) => {
            track.enabled = !muted;
          });
      },
    };
  } catch (error) {
    stop();
    throw error;
  }
}
