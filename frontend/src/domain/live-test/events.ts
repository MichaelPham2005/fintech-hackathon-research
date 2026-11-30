import type {
  DegradationInfo,
  EvidenceReference,
  Observation,
  PolicyDecision,
  ProcessingStage,
  TranscriptUtterance,
} from '@/domain/shared/analysis';
import type { ServiceHealth } from '@/domain/shared/status';
import type {
  DeviceCheckState,
  LiveCallState,
  LiveParticipant,
  LiveSession,
  ParticipantConsent,
  ProtectionState,
  SessionInvite,
} from './session';

export type LiveSessionEventPayload =
  | { type: 'session.snapshot'; session: LiveSession }
  | { type: 'participant.upserted'; participant: LiveParticipant }
  | { type: 'invite.updated'; invite: SessionInvite }
  | { type: 'device.updated'; device: DeviceCheckState }
  | { type: 'consent.requested'; noticeVersion: string; expiresAt: string }
  | { type: 'consent.updated'; consent: ParticipantConsent }
  | { type: 'call.updated'; callState: Exclude<LiveCallState, 'ended'> }
  | { type: 'call.ended'; participantId: string }
  | { type: 'protection.updated'; protectionState: ProtectionState }
  | { type: 'service.health'; health: ServiceHealth }
  | { type: 'service.degraded'; degradation: DegradationInfo }
  | { type: 'service.restored' }
  | { type: 'stage.updated'; stage: ProcessingStage }
  | { type: 'transcript.upserted'; utterance: TranscriptUtterance }
  | { type: 'evidence.upserted'; evidence: EvidenceReference }
  | { type: 'evidence.retracted'; evidenceId: string }
  | { type: 'observation.upserted'; observation: Observation }
  | { type: 'policy.issued'; decision: PolicyDecision };
export type LiveSessionEvent = LiveSessionEventPayload & {
  sessionId: string;
  eventId: string;
  stateVersion: number;
  consentEpoch: number;
  at: string;
};
