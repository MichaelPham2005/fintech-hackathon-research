import type {
  LiveSessionEvent,
  LiveSessionEventPayload,
} from '@/domain/live-test/events';
import { liveSessionReducer } from '@/domain/live-test/reducer';
import type { LiveInviteSummary } from '@/domain/live-test/join';
import {
  selectCanStartProtection,
  selectDevicesReady,
  selectExactlyTwoConnected,
} from '@/domain/live-test/selectors';
import {
  LiveTestCommandError,
  type LiveSessionAccess,
  type LiveTestService,
  type ParticipantAccess,
} from '@/domain/live-test/service';
import type {
  ConsentState,
  DeviceCheckState,
  LiveSession,
  SessionInvite,
} from '@/domain/live-test/session';
import { createMockLiveSession, mockParticipant } from './live-test-scenarios';

type Listener = (event: LiveSessionEvent) => void;
interface AuthorityRecord {
  session: LiveSession;
  tokens: Map<string, string>;
  joinRequests: Map<string, ParticipantAccess>;
  listeners: Set<Listener>;
}
export interface MockLiveTestOptions {
  now?: () => string;
  createId?: () => string;
  inviteTtlMs?: number;
  consentTtlMs?: number;
  onSubscriberError?: (error: unknown) => void;
}
/** In-process authority emulator, not an RTC transport or production authorization system. */
export class MockLiveTestService implements LiveTestService {
  private readonly sessions = new Map<string, AuthorityRecord>();
  private readonly creations = new Map<string, ParticipantAccess>();
  private readonly invites = new Map<string, string>();
  private readonly usedCodes = new Set<string>();
  private readonly now: () => string;
  private readonly createId: () => string;
  private readonly inviteTtlMs: number;
  private readonly consentTtlMs: number;
  constructor(private readonly options: MockLiveTestOptions = {}) {
    this.now = options.now ?? (() => new Date().toISOString());
    this.createId = options.createId ?? (() => crypto.randomUUID());
    this.inviteTtlMs = options.inviteTtlMs ?? 300_000;
    this.consentTtlMs = options.consentTtlMs ?? 600_000;
    if (this.inviteTtlMs <= 0 || this.consentTtlMs <= 0)
      throw new Error('Mock expiry durations must be positive');
  }
  private emit(
    record: AuthorityRecord,
    payload: LiveSessionEventPayload,
    newEpoch = false,
  ): void {
    const old = record.session;
    const event: LiveSessionEvent = {
      ...structuredClone(payload),
      sessionId: old.id,
      eventId: this.createId(),
      stateVersion: old.stateVersion + 1,
      consentEpoch: old.consentEpoch + Number(newEpoch),
      at: this.now(),
    };
    const next = liveSessionReducer(old, event);
    if (next === old) throw new LiveTestCommandError('invalid_state');
    record.session = next;
    for (const listener of [...record.listeners]) {
      try {
        listener(structuredClone(event));
      } catch (error) {
        this.options.onSubscriberError?.(error);
      }
    }
  }
  private record(
    access: ParticipantAccess,
    allowEnded = false,
  ): AuthorityRecord {
    const record = this.sessions.get(access.sessionId);
    if (!record) throw new LiveTestCommandError('not_found');
    if (
      !access.accessToken ||
      record.tokens.get(access.participantId) !== access.accessToken
    )
      throw new LiveTestCommandError('unauthorized');
    if (!allowEnded && ['ended', 'failed'].includes(record.session.callState))
      throw new LiveTestCommandError('session_ended');
    if (!['ended', 'failed'].includes(record.session.callState)) {
      const expired = record.session.participants.find(
        (p) =>
          ['granted', 'pending'].includes(p.consent.state) &&
          !!p.consent.expiresAt &&
          p.consent.expiresAt <= this.now(),
      );
      if (expired)
        this.emit(
          record,
          {
            type: 'consent.updated',
            consent: {
              ...expired.consent,
              state: 'expired',
              epoch: record.session.consentEpoch + 1,
              updatedAt: this.now(),
            },
          },
          true,
        );
    }
    return record;
  }
  private response(
    record: AuthorityRecord,
    access: ParticipantAccess,
  ): LiveSessionAccess {
    return {
      session: structuredClone(record.session),
      access: structuredClone(access),
    };
  }
  private newInvite(sessionId: string): SessionInvite {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let attempt = 0; attempt < 20; attempt++) {
      code = Array.from(
        crypto.getRandomValues(new Uint8Array(6)),
        (value) => alphabet[value % alphabet.length],
      ).join('');
      if (!this.usedCodes.has(code)) break;
      code = '';
    }
    if (!code) throw new LiveTestCommandError('invite_generation_failed');
    this.usedCodes.add(code);
    const at = this.now();
    return {
      id: this.createId(),
      sessionId,
      code,
      token: this.createId(),
      state: 'available',
      createdAt: at,
      expiresAt: new Date(Date.parse(at) + this.inviteTtlMs).toISOString(),
    };
  }
  private registerInvite(invite: SessionInvite): void {
    this.invites.set(invite.token, invite.sessionId);
    this.invites.set(invite.code, invite.sessionId);
  }
  async createSession(idempotencyKey: string): Promise<LiveSessionAccess> {
    if (!idempotencyKey) throw new LiveTestCommandError('invalid_state');
    const previous = this.creations.get(idempotencyKey);
    if (previous) return this.response(this.record(previous, true), previous);
    const id = this.createId(),
      participantId = this.createId(),
      at = this.now();
    const access = {
      sessionId: id,
      participantId,
      accessToken: this.createId(),
    };
    const record: AuthorityRecord = {
      session: createMockLiveSession(id, participantId, at),
      tokens: new Map([[participantId, access.accessToken]]),
      joinRequests: new Map(),
      listeners: new Set(),
    };
    const invite = this.newInvite(id);
    this.emit(record, { type: 'invite.updated', invite });
    this.sessions.set(id, record);
    this.registerInvite(invite);
    this.creations.set(idempotencyKey, access);
    return this.response(record, access);
  }
  async regenerateInvite(access: ParticipantAccess): Promise<LiveSession> {
    const record = this.record(access);
    if (
      record.session.participants.find((p) => p.id === access.participantId)
        ?.role !== 'creator'
    )
      throw new LiveTestCommandError('unauthorized');
    if (record.session.participants.length !== 1)
      throw new LiveTestCommandError('room_full');
    const old = record.session.invite;
    if (!old) throw new LiveTestCommandError('invite_generation_failed');
    // Generate first: a failed renewal must leave the existing invitation usable.
    const invite = this.newInvite(record.session.id);
    this.emit(record, {
      type: 'invite.updated',
      invite: { ...old, state: 'revoked' },
    });
    this.invites.delete(old.token);
    this.invites.delete(old.code);
    this.emit(record, { type: 'invite.updated', invite });
    this.registerInvite(invite);
    return structuredClone(record.session);
  }
  async inspectInvite(token: string): Promise<SessionInvite | null> {
    const id = this.invites.get(token),
      record = id ? this.sessions.get(id) : undefined;
    if (!record?.session.invite) return null;
    if (['ended', 'failed'].includes(record.session.callState))
      return { ...structuredClone(record.session.invite), state: 'revoked' };
    if (
      record.session.invite.state === 'available' &&
      record.session.invite.expiresAt <= this.now()
    )
      this.emit(record, {
        type: 'invite.updated',
        invite: { ...record.session.invite, state: 'expired' },
      });
    return structuredClone(record.session.invite);
  }
  async validateInvite(token: string): Promise<LiveInviteSummary> {
    if (typeof token !== 'string' || !token || token.length > 256)
      throw new LiveTestCommandError('invalid_invite');
    const lookup = this.invites.has(token) ? token : token.toUpperCase();
    const id = this.invites.get(lookup);
    const record = id ? this.sessions.get(id) : undefined;
    if (!record) throw new LiveTestCommandError('invalid_invite');
    if (['ended', 'failed'].includes(record.session.callState))
      throw new LiveTestCommandError('session_cancelled');
    const invite = await this.inspectInvite(lookup);
    if (!invite || invite.state === 'revoked')
      throw new LiveTestCommandError('invalid_invite');
    if (invite.state === 'expired')
      throw new LiveTestCommandError('invite_expired');
    if (invite.state === 'redeemed')
      throw new LiveTestCommandError('invite_redeemed');
    if (record.session.participants.length >= 2)
      throw new LiveTestCommandError('room_full');
    return {
      code: invite.code,
      expiresAt: invite.expiresAt,
      mode: record.session.mode,
      participantCount: record.session.participants.length,
    };
  }
  async joinSession(
    token: string,
    idempotencyKey: string,
  ): Promise<LiveSessionAccess> {
    if (typeof token !== 'string')
      throw new LiveTestCommandError('invite_unavailable');
    if (/^[A-HJ-NP-Z2-9]{6}$/i.test(token)) token = token.toUpperCase();
    if (!idempotencyKey) throw new LiveTestCommandError('invalid_state');
    const id = this.invites.get(token),
      record = id ? this.sessions.get(id) : undefined;
    if (!record?.session.invite)
      throw new LiveTestCommandError('invite_unavailable');
    const previous = record.joinRequests.get(idempotencyKey);
    if (previous) return this.response(this.record(previous, true), previous);
    if (['ended', 'failed'].includes(record.session.callState))
      throw new LiveTestCommandError('session_ended');
    if (record.session.participants.length >= 2)
      throw new LiveTestCommandError('room_full');
    const invite = record.session.invite;
    if (invite.state !== 'available' || invite.expiresAt <= this.now())
      throw new LiveTestCommandError('invite_unavailable');
    const participantId = this.createId(),
      access = {
        sessionId: record.session.id,
        participantId,
        accessToken: this.createId(),
      };
    // Commit the slot first so concurrent redemptions cannot add a third participant.
    const participant = mockParticipant(
      participantId,
      'guest',
      this.now(),
      record.session.consentEpoch,
    );
    this.emit(record, { type: 'participant.upserted', participant });
    this.emit(record, {
      type: 'invite.updated',
      invite: { ...invite, state: 'redeemed', redeemedBy: participantId },
    });
    record.tokens.set(participantId, access.accessToken);
    record.joinRequests.set(idempotencyKey, access);
    return this.response(record, access);
  }
  async getSnapshot(access: ParticipantAccess): Promise<LiveSession> {
    const record = this.record(access, true);
    if (record.session.invite)
      await this.inspectInvite(record.session.invite.token);
    return structuredClone(record.session);
  }
  async reconnect(access: ParticipantAccess): Promise<LiveSession> {
    const record = this.record(access, true),
      p = record.session.participants.find(
        (p) => p.id === access.participantId,
      )!;
    if (p.presence === 'temporarily_disconnected') {
      this.emit(record, {
        type: 'participant.upserted',
        participant: { ...p, presence: 'connected', rtc: 'connected' },
      });
      if (
        record.session.callState === 'reconnecting' &&
        selectExactlyTwoConnected(record.session)
      )
        this.emit(record, { type: 'call.updated', callState: 'active' });
    }
    return structuredClone(record.session);
  }
  async updateDevice(
    access: ParticipantAccess,
    device: Omit<DeviceCheckState, 'participantId' | 'updatedAt'>,
  ): Promise<LiveSession> {
    const record = this.record(access);
    this.emit(record, {
      type: 'device.updated',
      device: {
        ...device,
        participantId: access.participantId,
        updatedAt: this.now(),
      },
    });
    return structuredClone(record.session);
  }
  async requestConsent(access: ParticipantAccess): Promise<LiveSession> {
    const record = this.record(access);
    if (!selectExactlyTwoConnected(record.session))
      throw new LiveTestCommandError('not_ready');
    if (
      (record.session.authorization.status === 'pending' &&
        record.session.protectionState === 'awaiting_consent') ||
      (record.session.authorization.status === 'authorized' &&
        [
          'awaiting_consent',
          'starting',
          'active',
          'caution',
          'warning',
          'critical',
        ].includes(record.session.protectionState))
    )
      return structuredClone(record.session);
    this.emit(
      record,
      {
        type: 'consent.requested',
        noticeVersion: 'mock-notice-v1',
        expiresAt: new Date(
          Date.parse(this.now()) + this.consentTtlMs,
        ).toISOString(),
      },
      true,
    );
    return structuredClone(record.session);
  }
  async setConsent(
    access: ParticipantAccess,
    state: Extract<ConsentState, 'granted' | 'declined' | 'withdrawn'>,
  ): Promise<LiveSession> {
    const record = this.record(access),
      p = record.session.participants.find(
        (p) => p.id === access.participantId,
      )!;
    if (
      p.consent.state === state &&
      p.consent.epoch === record.session.consentEpoch
    )
      return structuredClone(record.session);
    const newEpoch = state !== 'granted';
    this.emit(
      record,
      {
        type: 'consent.updated',
        consent: {
          ...p.consent,
          state,
          epoch: record.session.consentEpoch + Number(newEpoch),
          updatedAt: this.now(),
          expiresAt:
            state === 'granted'
              ? new Date(
                  Date.parse(this.now()) + this.consentTtlMs,
                ).toISOString()
              : undefined,
        },
      },
      newEpoch,
    );
    return structuredClone(record.session);
  }
  async startCall(access: ParticipantAccess): Promise<LiveSession> {
    const record = this.record(access);
    if (record.session.callState === 'active')
      return structuredClone(record.session);
    if (
      !selectExactlyTwoConnected(record.session) ||
      !selectDevicesReady(record.session)
    )
      throw new LiveTestCommandError('not_ready');
    this.emit(record, { type: 'call.updated', callState: 'active' });
    return structuredClone(record.session);
  }
  async startProtection(access: ParticipantAccess): Promise<LiveSession> {
    const record = this.record(access);
    if (
      ['active', 'caution', 'warning', 'critical'].includes(
        record.session.protectionState,
      )
    )
      return structuredClone(record.session);
    if (!selectCanStartProtection(record.session, this.now()))
      throw new LiveTestCommandError('consent_required');
    this.emit(record, {
      type: 'protection.updated',
      protectionState: 'active',
    });
    return structuredClone(record.session);
  }
  async stopProtection(access: ParticipantAccess): Promise<LiveSession> {
    const record = this.record(access);
    if (record.session.protectionState !== 'stopped')
      this.emit(
        record,
        { type: 'protection.updated', protectionState: 'stopped' },
        true,
      );
    return structuredClone(record.session);
  }
  async endCall(access: ParticipantAccess): Promise<LiveSession> {
    const record = this.record(access, true);
    if (!['ended', 'failed'].includes(record.session.callState))
      this.emit(
        record,
        { type: 'call.ended', participantId: access.participantId },
        true,
      );
    return structuredClone(record.session);
  }
  async leaveSession(access: ParticipantAccess): Promise<LiveSession> {
    const record = this.record(access, true);
    const participant = record.session.participants.find(
      (p) => p.id === access.participantId,
    )!;
    if (participant.role !== 'guest')
      throw new LiveTestCommandError('unauthorized');
    const newEpoch = participant.presence === 'connected';
    if (
      participant.presence !== 'left' &&
      !['ended', 'failed'].includes(record.session.callState)
    )
      this.emit(
        record,
        {
          type: 'participant.upserted',
          participant: {
            ...participant,
            presence: 'left',
            rtc: 'disconnected',
            consent: {
              ...participant.consent,
              epoch: record.session.consentEpoch + Number(newEpoch),
            },
          },
        },
        newEpoch,
      );
    return structuredClone(record.session);
  }
  subscribe(access: ParticipantAccess, onEvent: Listener): () => void {
    const record = this.record(access, true);
    record.listeners.add(onEvent);
    return () => {
      record.listeners.delete(onEvent);
    };
  }
  /** Explicit development-only authority events; never exposed by the production service port. */
  async simulate(
    access: ParticipantAccess,
    payload: Extract<
      LiveSessionEventPayload,
      {
        type:
          | 'service.degraded'
          | 'service.restored'
          | 'service.health'
          | 'stage.updated'
          | 'transcript.upserted'
          | 'evidence.upserted'
          | 'evidence.retracted'
          | 'observation.upserted'
          | 'policy.issued';
      }
    >,
  ): Promise<LiveSession> {
    const record = this.record(access);
    this.emit(record, payload);
    return structuredClone(record.session);
  }
  async simulateDisconnect(access: ParticipantAccess): Promise<LiveSession> {
    const record = this.record(access),
      p = record.session.participants.find(
        (p) => p.id === access.participantId,
      )!;
    if (p.presence === 'connected')
      this.emit(
        record,
        {
          type: 'participant.upserted',
          participant: {
            ...p,
            presence: 'temporarily_disconnected',
            rtc: 'reconnecting',
            consent: { ...p.consent, epoch: record.session.consentEpoch + 1 },
          },
        },
        true,
      );
    return structuredClone(record.session);
  }
}
