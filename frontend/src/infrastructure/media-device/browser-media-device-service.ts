import type {
  AudioCuePlayer,
  MediaDeviceService,
  MediaDeviceSnapshot,
  MediaEnvironment,
  MediaInputOption,
} from '@/domain/media-device/service';
import { vi } from '@/i18n/vi';

const defaultInputId = 'browser-default-input';

function initialSnapshot(): MediaDeviceSnapshot {
  return {
    source: 'device',
    environment: {
      browser: 'unknown',
      secureContext: null,
      network: 'unknown',
    },
    microphone: 'unchecked',
    inputs: [],
    level: 0,
    inputDetected: false,
    output: 'unchecked',
    inputChanged: false,
  };
}

function audioContextConstructor(): typeof AudioContext | undefined {
  return (
    window.AudioContext ??
    (window as typeof window & { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext
  );
}

function readEnvironment(): MediaEnvironment {
  const mediaDevices = navigator.mediaDevices;
  const supportsCapture = typeof mediaDevices?.getUserMedia === 'function';
  const supportsMetering = typeof audioContextConstructor() === 'function';
  return {
    browser:
      !supportsCapture || !supportsMetering
        ? 'unsupported'
        : typeof mediaDevices.enumerateDevices === 'function'
          ? 'supported'
          : 'partial',
    secureContext:
      typeof window.isSecureContext === 'boolean'
        ? window.isSecureContext
        : null,
    network: navigator.onLine ? 'online' : 'offline',
  };
}

function microphoneFailure(error: unknown): 'blocked' | 'missing' | 'error' {
  const name =
    typeof error === 'object' && error !== null && 'name' in error
      ? error.name
      : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'blocked';
  if (name === 'NotFoundError' || name === 'OverconstrainedError')
    return 'missing';
  return 'error';
}

function stopTracks(stream: MediaStream) {
  for (const track of stream.getTracks()) track.stop();
}

export class BrowserMediaDeviceService implements MediaDeviceService {
  private snapshot = initialSnapshot();
  private readonly listeners = new Set<() => void>();
  private active = false;
  private inputGeneration = 0;
  private outputGeneration = 0;
  private stream?: MediaStream;
  private activeTrack?: MediaStreamTrack;
  private trackEndedListener?: () => void;
  private audioContext?: AudioContext;
  private audioSource?: MediaStreamAudioSourceNode;
  private analyser?: AnalyserNode;
  private animationFrame?: number;

  constructor(private readonly cuePlayer: AudioCuePlayer) {}

  getSnapshot = () => this.snapshot;

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  private update(change: Partial<MediaDeviceSnapshot>) {
    this.snapshot = { ...this.snapshot, ...change };
    for (const listener of this.listeners) listener();
  }

  private isCurrent(request: number) {
    return this.active && request === this.inputGeneration;
  }

  private readonly handleOnline = () => {
    this.update({
      environment: { ...this.snapshot.environment, network: 'online' },
    });
  };

  private readonly handleOffline = () => {
    this.update({
      environment: { ...this.snapshot.environment, network: 'offline' },
    });
  };

  private readonly handleDeviceChange = () => {
    void this.refreshAfterDeviceChange();
  };

  initialize() {
    this.dispose();
    this.active = true;
    this.update({ ...initialSnapshot(), environment: readEnvironment() });
    window.addEventListener('online', this.handleOnline);
    window.addEventListener('offline', this.handleOffline);
    navigator.mediaDevices?.addEventListener(
      'devicechange',
      this.handleDeviceChange,
    );
  }

  private async listInputs(): Promise<MediaInputOption[]> {
    const enumerate = navigator.mediaDevices?.enumerateDevices;
    if (typeof enumerate !== 'function') return [];
    const devices = await enumerate.call(navigator.mediaDevices);
    return devices
      .filter((device) => device.kind === 'audioinput')
      .map((device) => ({
        id: device.deviceId,
        label: device.label || vi.deviceCheck.defaultInput,
      }))
      .filter((input) => input.id.length > 0);
  }

  private stopCapture() {
    if (this.animationFrame !== undefined)
      window.cancelAnimationFrame(this.animationFrame);
    this.animationFrame = undefined;
    this.analyser = undefined;
    this.audioSource?.disconnect();
    this.audioSource = undefined;
    if (this.activeTrack && this.trackEndedListener)
      this.activeTrack.removeEventListener('ended', this.trackEndedListener);
    this.activeTrack = undefined;
    this.trackEndedListener = undefined;
    const stream = this.stream;
    this.stream = undefined;
    if (stream) stopTracks(stream);
    const context = this.audioContext;
    this.audioContext = undefined;
    if (context) void context.close().catch(() => undefined);
  }

  private failMicrophone(error: unknown, request: number) {
    if (!this.isCurrent(request)) return;
    this.stopCapture();
    this.update({
      microphone: microphoneFailure(error),
      level: 0,
      inputDetected: false,
    });
  }

  private async activateStream(
    stream: MediaStream,
    request: number,
    requestedInputId?: string,
  ) {
    if (!this.isCurrent(request)) {
      stopTracks(stream);
      return;
    }

    const track = stream.getAudioTracks()[0];
    if (!track) {
      stopTracks(stream);
      this.update({ microphone: 'missing', level: 0, inputDetected: false });
      return;
    }

    this.stream = stream;
    try {
      const inputs = await this.listInputs();
      if (!this.isCurrent(request)) {
        this.stopCapture();
        return;
      }

      const selectedInputId =
        track.getSettings().deviceId ||
        requestedInputId ||
        inputs[0]?.id ||
        defaultInputId;
      if (!inputs.some((input) => input.id === selectedInputId)) {
        inputs.unshift({
          id: selectedInputId,
          label: track.label || vi.deviceCheck.defaultInput,
        });
      }

      const AudioContextClass = audioContextConstructor();
      if (!AudioContextClass) throw new Error('Audio metering is unsupported');
      const context = new AudioContextClass();
      this.audioContext = context;
      await context.resume();
      if (!this.isCurrent(request)) {
        this.stopCapture();
        return;
      }

      const source = context.createMediaStreamSource(stream);
      const analyser = context.createAnalyser();
      analyser.fftSize = 1024;
      source.connect(analyser);
      this.audioSource = source;
      this.analyser = analyser;

      const onEnded = () => {
        if (!this.isCurrent(request)) return;
        this.inputGeneration++;
        this.stopCapture();
        this.update({
          microphone: 'error',
          inputChanged: true,
          level: 0,
          inputDetected: false,
        });
      };
      track.addEventListener('ended', onEnded, { once: true });
      this.activeTrack = track;
      this.trackEndedListener = onEnded;
      this.update({
        microphone: 'ready',
        inputs,
        selectedInputId,
        level: 0,
        inputDetected: false,
        inputChanged: false,
      });
      this.startMeter(request);
    } catch (error) {
      this.failMicrophone(error, request);
    }
  }

  private startMeter(request: number) {
    const analyser = this.analyser;
    if (!analyser) return;
    const samples = new Uint8Array(analyser.fftSize);
    let lastUpdated = 0;
    const sample = (time: number) => {
      if (!this.isCurrent(request) || this.analyser !== analyser) return;
      analyser.getByteTimeDomainData(samples);
      let sum = 0;
      for (const sampleValue of samples) {
        const amplitude = (sampleValue - 128) / 128;
        sum += amplitude * amplitude;
      }
      const rms = Math.sqrt(sum / samples.length);
      if (time - lastUpdated >= 100) {
        this.update({
          level: Math.min(1, rms * 4),
          inputDetected: rms >= 0.015,
        });
        lastUpdated = time;
      }
      this.animationFrame = window.requestAnimationFrame(sample);
    };
    this.animationFrame = window.requestAnimationFrame(sample);
  }

  private async acquireMicrophone(inputId?: string) {
    if (!this.active) return;
    const request = ++this.inputGeneration;
    const selectedInputId = inputId ?? this.snapshot.selectedInputId;
    this.stopCapture();
    this.update({
      microphone: 'requesting',
      selectedInputId,
      level: 0,
      inputDetected: false,
      inputChanged: false,
    });
    try {
      const mediaDevices = navigator.mediaDevices;
      if (typeof mediaDevices?.getUserMedia !== 'function')
        throw new Error('Microphone capture is unsupported');
      const audio: boolean | MediaTrackConstraints =
        selectedInputId && selectedInputId !== defaultInputId
          ? { deviceId: { exact: selectedInputId } }
          : true;
      const stream = await mediaDevices.getUserMedia({
        audio,
        video: false,
      });
      if (!this.isCurrent(request)) {
        stopTracks(stream);
        return;
      }
      await this.activateStream(stream, request, selectedInputId);
    } catch (error) {
      this.failMicrophone(error, request);
    }
  }

  async requestMicrophone() {
    return this.acquireMicrophone(this.snapshot.selectedInputId);
  }

  async selectInput(id: string) {
    if (!this.snapshot.inputs.some((input) => input.id === id)) {
      this.inputGeneration++;
      this.stopCapture();
      this.update({
        selectedInputId: undefined,
        microphone: 'missing',
        level: 0,
        inputDetected: false,
      });
      return;
    }
    return this.acquireMicrophone(id);
  }

  private async refreshAfterDeviceChange() {
    if (!this.active) return;
    const request = ++this.inputGeneration;
    this.outputGeneration++;
    this.stopCapture();
    this.cuePlayer.stop();
    this.update({
      inputs: [],
      selectedInputId: undefined,
      microphone: 'unchecked',
      level: 0,
      inputDetected: false,
      inputChanged: true,
      output: 'unchecked',
    });
    try {
      const inputs = await this.listInputs();
      if (this.isCurrent(request)) this.update({ inputs });
    } catch (error) {
      if (!this.isCurrent(request)) return;
      this.update({
        microphone: microphoneFailure(error),
        inputs: [],
      });
    }
  }

  async playOutputCue() {
    if (!this.active) return;
    const request = ++this.outputGeneration;
    this.cuePlayer.stop();
    this.update({ output: 'playing' });
    try {
      await this.cuePlayer.play();
      if (this.active && request === this.outputGeneration)
        this.update({ output: 'awaiting_confirmation' });
    } catch {
      this.cuePlayer.stop();
      if (this.active && request === this.outputGeneration)
        this.update({ output: 'error' });
    }
  }

  confirmOutput(heard: boolean) {
    if (
      !['playing', 'awaiting_confirmation', 'heard', 'not_heard'].includes(
        this.snapshot.output,
      )
    )
      return;
    this.outputGeneration++;
    this.cuePlayer.stop();
    this.update({ output: heard ? 'heard' : 'not_heard' });
  }

  dispose() {
    this.active = false;
    this.inputGeneration++;
    this.outputGeneration++;
    window.removeEventListener('online', this.handleOnline);
    window.removeEventListener('offline', this.handleOffline);
    navigator.mediaDevices?.removeEventListener(
      'devicechange',
      this.handleDeviceChange,
    );
    this.stopCapture();
    this.cuePlayer.stop();
    this.snapshot = initialSnapshot();
  }
}
