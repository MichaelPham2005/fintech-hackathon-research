import type {
  MediaDeviceService,
  MediaDeviceSnapshot,
  MediaEnvironment,
  MediaInputOption,
  MediaMicrophoneState,
  AudioCuePlayer,
} from '@/domain/media-device/service';
import { vi } from '@/i18n/vi';

export interface MockMediaDeviceOptions {
  environment?: () => MediaEnvironment;
  subscribeEnvironment?: (
    onNetwork: (network: 'online' | 'offline') => void,
    onDeviceChange: () => void,
  ) => () => void;
  permissionOutcomes?: Exclude<
    MediaMicrophoneState,
    'unchecked' | 'requesting'
  >[];
  requestDelayMs?: number;
  sampleIntervalMs?: number;
  outputDelayMs?: number;
  cuePlayer?: AudioCuePlayer;
}
function initialSnapshot(): MediaDeviceSnapshot {
  return {
    source: 'simulation',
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
export class MockMediaDeviceService implements MediaDeviceService {
  private snapshot = initialSnapshot();
  private readonly listeners = new Set<() => void>();
  private readonly waits = new Map<ReturnType<typeof setTimeout>, () => void>();
  private preview?: ReturnType<typeof setInterval>;
  private unsubscribeEnvironment?: () => void;
  private active = false;
  private inputGeneration = 0;
  private outputGeneration = 0;
  private permissionAttempt = 0;
  constructor(private readonly options: MockMediaDeviceOptions = {}) {}
  getSnapshot = () => this.snapshot;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  private update(change: Partial<MediaDeviceSnapshot>) {
    this.snapshot = { ...this.snapshot, ...change };
    for (const listener of this.listeners) listener();
  }
  initialize() {
    this.dispose();
    this.active = true;
    const inputs = vi.deviceCheck.mockInputs.map((label, index) => ({
      id: 'mock-input-' + index,
      label,
    }));
    this.update({
      ...initialSnapshot(),
      environment: this.options.environment?.() ?? {
        browser: 'supported',
        secureContext: true,
        network: 'online',
      },
      inputs,
      selectedInputId: inputs[0]?.id,
    });
    this.unsubscribeEnvironment = this.options.subscribeEnvironment?.(
      (network) =>
        this.update({ environment: { ...this.snapshot.environment, network } }),
      () => this.deviceChanged(),
    );
  }
  private wait(ms: number) {
    return new Promise<void>((resolve) => {
      const timer = setTimeout(() => {
        this.waits.delete(timer);
        resolve();
      }, ms);
      this.waits.set(timer, resolve);
    });
  }
  private stopPreview() {
    if (this.preview) clearInterval(this.preview);
    this.preview = undefined;
  }
  private startPreview() {
    this.stopPreview();
    const levels = [0.14, 0.38, 0.72, 0.48, 0.22, 0.58];
    let index = 0;
    this.preview = setInterval(() => {
      if (this.active)
        this.update({
          level: levels[index++ % levels.length],
          inputDetected: true,
        });
    }, this.options.sampleIntervalMs ?? 200);
  }
  async requestMicrophone() {
    if (!this.active) return;
    const request = ++this.inputGeneration;
    this.stopPreview();
    this.update({
      microphone: 'requesting',
      level: 0,
      inputDetected: false,
      inputChanged: false,
    });
    await this.wait(this.options.requestDelayMs ?? 250);
    if (!this.active || request !== this.inputGeneration) return;
    const outcomes = this.options.permissionOutcomes ?? ['ready'];
    const microphone = !this.snapshot.selectedInputId
      ? 'missing'
      : this.snapshot.environment.secureContext !== true ||
          this.snapshot.environment.browser === 'unsupported'
        ? 'error'
        : (outcomes[Math.min(this.permissionAttempt++, outcomes.length - 1)] ??
          'error');
    this.update({ microphone });
    if (microphone === 'ready') this.startPreview();
  }
  async selectInput(id: string) {
    this.inputGeneration++;
    this.stopPreview();
    if (!this.snapshot.inputs.some((input) => input.id === id)) {
      this.update({
        selectedInputId: undefined,
        microphone: 'missing',
        level: 0,
        inputDetected: false,
      });
      return;
    }
    const ready = this.snapshot.microphone === 'ready';
    this.update({
      selectedInputId: id,
      level: 0,
      inputDetected: false,
      inputChanged: false,
    });
    if (ready) this.startPreview();
  }
  async playOutputCue() {
    if (!this.active) return;
    const request = ++this.outputGeneration;
    this.options.cuePlayer?.stop();
    this.update({ output: 'playing' });
    try {
      await (this.options.cuePlayer?.play() ??
        this.wait(this.options.outputDelayMs ?? 600));
      if (this.active && request === this.outputGeneration)
        this.update({ output: 'awaiting_confirmation' });
    } catch {
      this.options.cuePlayer?.stop();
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
    this.options.cuePlayer?.stop();
    this.update({ output: heard ? 'heard' : 'not_heard' });
  }
  deviceChanged(inputs = this.snapshot.inputs) {
    this.inputGeneration++;
    this.outputGeneration++;
    this.stopPreview();
    this.options.cuePlayer?.stop();
    this.update({
      inputs,
      selectedInputId: inputs[0]?.id,
      microphone: inputs.length ? 'unchecked' : 'missing',
      level: 0,
      inputDetected: false,
      inputChanged: true,
      output: 'unchecked',
    });
  }
  replaceInputs(inputs: MediaInputOption[]) {
    this.deviceChanged(inputs);
  }
  dispose() {
    this.active = false;
    this.inputGeneration++;
    this.outputGeneration++;
    this.stopPreview();
    this.unsubscribeEnvironment?.();
    this.unsubscribeEnvironment = undefined;
    this.options.cuePlayer?.stop();
    for (const [timer, resolve] of this.waits) {
      clearTimeout(timer);
      resolve();
    }
    this.waits.clear();
    this.snapshot = initialSnapshot();
  }
}
