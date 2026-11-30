import type {
  AnalysisSnapshot,
  DegradationInfo,
  ProcessingStage,
} from '@/domain/shared/analysis';
import type { ServiceHealth } from '@/domain/shared/status';
import type { ProtectionState as SharedProtectionState } from '@/domain/shared/analysis';

export type ParticipantPresence =
  'invited' | 'joining' | 'connected' | 'temporarily_disconnected' | 'left';
export type MicrophoneState =
  | 'unknown'
  | 'requesting_permission'
  | 'ready'
  | 'muted'
  | 'blocked'
  | 'unavailable'
  | 'error';
export type MicrophonePermission =
  'unknown' | 'prompt' | 'granted' | 'denied' | 'unsupported';
export type RtcConnectionState =
  | 'idle'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'disconnected'
  | 'failed';
export type LiveCallState =
  'idle' | 'joining' | 'ready' | 'active' | 'reconnecting' | 'ended' | 'failed';
export type ProtectionState =
  | SharedProtectionState
  | 'awaiting_participants'
  | 'awaiting_consent'
  | 'starting';
export type ConsentState =
  | 'not_requested'
  | 'pending'
  | 'granted'
  | 'declined'
  | 'expired'
  | 'withdrawn';
export interface AudioInputLevel {
  source: 'simulation' | 'device';
  status: 'unknown' | 'silent' | 'detected' | 'unavailable';
  normalizedLevel: number;
  sampledAt?: string;
}
export interface AudioOutputState {
  status:
    | 'not_tested'
    | 'playing'
    | 'awaiting_confirmation'
    | 'confirmed'
    | 'not_heard'
    | 'failed'
    | 'unavailable';
  source: 'simulation' | 'device';
  testedAt?: string;
}
export interface DeviceCheckState {
  browser?: 'unknown' | 'supported' | 'partial' | 'unsupported';
  secureContext?: boolean | null;
  network?: 'unknown' | 'online' | 'offline';
  hasSelectedInput?: boolean;
  participantId: string;
  readiness:
    'unchecked' | 'checking' | 'ready' | 'blocked' | 'unavailable' | 'error';
  microphone: MicrophoneState;
  permission: MicrophonePermission;
  input: AudioInputLevel;
  output: AudioOutputState;
  updatedAt: string;
}
export interface ParticipantConsent {
  participantId: string;
  state: ConsentState;
  epoch: number;
  noticeVersion: string;
  updatedAt: string;
  expiresAt?: string;
}
export interface LiveParticipant {
  id: string;
  role: 'creator' | 'guest';
  presence: ParticipantPresence;
  rtc: RtcConnectionState;
  consent: ParticipantConsent;
  joinedAt?: string;
  leftAt?: string;
}
export interface SessionInvite {
  id: string;
  sessionId: string;
  code: string;
  token: string;
  state: 'available' | 'redeemed' | 'expired' | 'revoked';
  createdAt: string;
  expiresAt: string;
  redeemedBy?: string;
}
export interface ProtectionAuthorization {
  status:
    | 'not_requested'
    | 'pending'
    | 'authorized'
    | 'denied'
    | 'expired'
    | 'withdrawn';
  epoch: number;
  requiredParticipantIds: string[];
  noticeVersion: string;
  updatedAt: string;
}
export interface LiveSessionResult {
  sessionId: string;
  mode: 'ui_simulation' | 'live_pipeline';
  outcome: 'ended' | 'failed';
  report: 'partial' | 'complete';
  completedStages: ProcessingStage['id'][];
  degradedStages: ProcessingStage['id'][];
  transcriptCount: number;
  validatedEvidenceCount: number;
  supportedPolicyIds: string[];
  protectionWasStarted: boolean;
  degradationHistory: DegradationInfo[];
  endedAt: string;
}
export interface LiveSession extends AnalysisSnapshot {
  mode: 'ui_simulation' | 'live_pipeline';
  callState: LiveCallState;
  protectionState: ProtectionState;
  participants: LiveParticipant[];
  invite?: SessionInvite;
  authorization: ProtectionAuthorization;
  deviceChecks: Record<string, DeviceCheckState>;
  stateVersion: number;
  consentEpoch: number;
  appliedEventIds: string[];
  health: ServiceHealth;
  createdAt: string;
  startedAt?: string;
  endedAt?: string;
  protectionStartedAt?: string;
  degradationHistory: DegradationInfo[];
  analysisHistory: { epoch: number; result: LiveSessionResult }[];
  result?: LiveSessionResult;
}
