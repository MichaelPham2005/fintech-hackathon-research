export type BrowserCompatibility =
  'unknown' | 'supported' | 'partial' | 'unsupported';
export type MediaMicrophoneState =
  'unchecked' | 'requesting' | 'ready' | 'blocked' | 'missing' | 'error';
export type MediaOutputState =
  | 'unchecked'
  | 'playing'
  | 'awaiting_confirmation'
  | 'heard'
  | 'not_heard'
  | 'error';
export interface MediaEnvironment {
  browser: BrowserCompatibility;
  secureContext: boolean | null;
  network: 'unknown' | 'online' | 'offline';
}
export interface MediaInputOption {
  id: string;
  label: string;
}
export interface MediaDeviceSnapshot {
  source: 'simulation' | 'device';
  environment: MediaEnvironment;
  microphone: MediaMicrophoneState;
  inputs: MediaInputOption[];
  selectedInputId?: string;
  level: number;
  inputDetected: boolean;
  output: MediaOutputState;
  inputChanged: boolean;
}
export interface MediaDeviceService {
  getSnapshot(): MediaDeviceSnapshot;
  subscribe(listener: () => void): () => void;
  initialize(): void;
  requestMicrophone(): Promise<void>;
  selectInput(id: string): Promise<void>;
  playOutputCue(): Promise<void>;
  confirmOutput(heard: boolean): void;
  dispose(): void;
}
export interface AudioCuePlayer {
  play(): Promise<void>;
  stop(): void;
}
