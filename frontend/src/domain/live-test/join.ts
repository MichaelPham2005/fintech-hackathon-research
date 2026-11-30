import type {
  DeviceCheckState,
  LiveSession,
  ParticipantPresence,
  LiveCallState,
  ProtectionState,
} from './session';
import { LiveTestCommandError, type ParticipantAccess } from './service';
import { selectReadyParticipantCount } from './selectors';

export type LiveJoinError =
  | 'invite_expired'
  | 'invite_redeemed'
  | 'room_full'
  | 'invalid_invite'
  | 'session_cancelled'
  | 'busy'
  | 'unsupported_environment'
  | 'offline';
export interface LiveInviteSummary {
  code: string;
  expiresAt: string;
  mode: LiveSession['mode'];
  participantCount: number;
}
export interface LiveJoinedSummary extends LiveInviteSummary {
  readyDeviceCount: number;
  presence: ParticipantPresence;
  callState: LiveCallState;
  protectionState: ProtectionState;
  device?: Omit<DeviceCheckState, 'participantId' | 'updatedAt'>;
}
export interface LiveJoinedAccess {
  summary: LiveJoinedSummary;
  access: ParticipantAccess;
}

export function summarizeJoinedSession(
  session: LiveSession,
  participantId: string,
): LiveJoinedSummary {
  const participant = session.participants.find((p) => p.id === participantId);
  if (!participant || participant.role !== 'guest' || !session.invite)
    throw new LiveTestCommandError('unauthorized');
  const device = session.deviceChecks[participantId];
  return {
    code: session.invite.code,
    expiresAt: session.invite.expiresAt,
    mode: session.mode,
    participantCount: session.participants.length,
    presence: participant.presence,
    callState: session.callState,
    protectionState: session.protectionState,
    readyDeviceCount: selectReadyParticipantCount(session),
    device: device
      ? {
          readiness: device.readiness,
          microphone: device.microphone,
          permission: device.permission,
          input: device.input,
          output: device.output,
          browser: device.browser,
          secureContext: device.secureContext,
          network: device.network,
          hasSelectedInput: device.hasSelectedInput,
        }
      : undefined,
  };
}
