import type { LiveSessionEvent } from './events';
import type {
  LiveInviteSummary,
  LiveJoinedAccess,
  LiveJoinedSummary,
} from './join';
import type {
  ConsentState,
  DeviceCheckState,
  LiveSession,
  SessionInvite,
} from './session';

export interface ParticipantAccess {
  sessionId: string;
  participantId: string;
  accessToken: string;
}
export interface LiveSessionAccess {
  session: LiveSession;
  access: ParticipantAccess;
}
export interface LiveTestService {
  createSession(idempotencyKey: string): Promise<LiveSessionAccess>;
  regenerateInvite(access: ParticipantAccess): Promise<LiveSession>;
  inspectInvite(token: string): Promise<SessionInvite | null>;
  validateInvite(token: string): Promise<LiveInviteSummary>;
  joinSession(
    token: string,
    idempotencyKey: string,
  ): Promise<LiveSessionAccess>;
  getSnapshot(access: ParticipantAccess): Promise<LiveSession>;
  reconnect(access: ParticipantAccess): Promise<LiveSession>;
  updateDevice(
    access: ParticipantAccess,
    device: Omit<DeviceCheckState, 'participantId' | 'updatedAt'>,
  ): Promise<LiveSession>;
  requestConsent(access: ParticipantAccess): Promise<LiveSession>;
  setConsent(
    access: ParticipantAccess,
    state: Extract<ConsentState, 'granted' | 'declined' | 'withdrawn'>,
  ): Promise<LiveSession>;
  startCall(access: ParticipantAccess): Promise<LiveSession>;
  startProtection(access: ParticipantAccess): Promise<LiveSession>;
  stopProtection(access: ParticipantAccess): Promise<LiveSession>;
  endCall(access: ParticipantAccess): Promise<LiveSession>;
  leaveSession(access: ParticipantAccess): Promise<LiveSession>;
  subscribe(
    access: ParticipantAccess,
    onEvent: (event: LiveSessionEvent) => void,
  ): () => void;
}
export class LiveTestCommandError extends Error {
  constructor(
    public readonly code:
      | 'not_found'
      | 'unauthorized'
      | 'invite_unavailable'
      | 'room_full'
      | 'not_ready'
      | 'consent_required'
      | 'session_ended'
      | 'invalid_state'
      | 'creation_failed'
      | 'invite_generation_failed'
      | 'busy'
      | 'offline'
      | 'invite_expired'
      | 'capacity_unavailable'
      | 'invite_redeemed'
      | 'invalid_invite'
      | 'session_cancelled'
      | 'unsupported_environment',
  ) {
    super('Live Test command rejected: ' + code);
    this.name = 'LiveTestCommandError';
  }
}
export type LiveTestCreateService = Pick<
  LiveTestService,
  | 'createSession'
  | 'regenerateInvite'
  | 'inspectInvite'
  | 'getSnapshot'
  | 'endCall'
  | 'updateDevice'
>;

// The second-device adapter exposes only the joining actor's summary, not call data.
export interface LiveTestJoinService {
  validateInvite(token: string): Promise<LiveInviteSummary>;
  joinSession(token: string, key: string): Promise<LiveJoinedAccess>;
  getSnapshot(access: ParticipantAccess): Promise<LiveJoinedSummary>;
  leaveSession(access: ParticipantAccess): Promise<LiveJoinedSummary>;
  updateDevice(
    access: ParticipantAccess,
    device: Omit<DeviceCheckState, 'participantId' | 'updatedAt'>,
  ): Promise<LiveJoinedSummary>;
}
