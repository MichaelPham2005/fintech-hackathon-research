import { describe, expect, it, vi } from 'vitest';
import { MockLiveTestService } from '@/mocks/mock-live-test-service';
import {
  mockLiveDegradation,
  mockReadyDevice,
} from '@/mocks/live-test-scenarios';
import { liveSessionReducer } from '@/domain/live-test/reducer';
import {
  createLiveTestService,
  reuseLiveTestService,
} from '@/infrastructure/live-test/composition-root';
import { summarizeJoinedSession } from '@/domain/live-test/join';
import { selectReadyParticipantCount } from '@/domain/live-test/selectors';

const at = '2026-11-30T00:00:00.000Z';
async function room() {
  let currentTime = at,
    nextId = 0;
  const service = new MockLiveTestService({
    now: () => currentTime,
    createId: () => 'id-' + ++nextId,
  });
  const creator = await service.createSession('create');
  const guest = await service.joinSession(
    creator.session.invite!.token,
    'join',
  );
  await service.updateDevice(
    creator.access,
    mockReadyDevice(creator.access.participantId, at),
  );
  await service.updateDevice(
    guest.access,
    mockReadyDevice(guest.access.participantId, at),
  );
  return {
    service,
    creator,
    guest,
    advance: (ms: number) => {
      currentTime = new Date(Date.parse(at) + ms).toISOString();
    },
  };
}
async function protectedRoom() {
  const r = await room();
  await r.service.startCall(r.creator.access);
  await r.service.requestConsent(r.creator.access);
  await r.service.setConsent(r.creator.access, 'granted');
  await r.service.setConsent(r.guest.access, 'granted');
  await r.service.startProtection(r.creator.access);
  return r;
}
describe('Mock Live Test authority', () => {
  it('counts ready devices only while their participants remain connected', async () => {
    const { service, creator, guest } = await room();
    expect(
      selectReadyParticipantCount(await service.getSnapshot(creator.access)),
    ).toBe(2);
    await service.leaveSession(guest.access);
    const session = await service.getSnapshot(creator.access);
    expect(selectReadyParticipantCount(session)).toBe(1);
    expect(
      summarizeJoinedSession(session, guest.access.participantId)
        .readyDeviceCount,
    ).toBe(1);
  });
  it('refreshes stale development commands while preserving an existing invitation and session', async () => {
    const service = new MockLiveTestService();
    const creator = await service.createSession('hot-reload');
    const stalePrototype = Object.create(MockLiveTestService.prototype);
    Object.defineProperty(stalePrototype, 'validateInvite', {
      value: undefined,
    });
    Object.defineProperty(stalePrototype, 'leaveSession', { value: undefined });
    Object.setPrototypeOf(service, stalePrototype);
    expect(typeof service.validateInvite).toBe('undefined');
    expect(reuseLiveTestService(service)).toBe(service);
    const code = creator.session.invite!.code;
    expect((await service.validateInvite(code)).participantCount).toBe(1);
    const guest = await service.joinSession(code, 'incognito');
    expect(
      (await service.getSnapshot(creator.access)).participants,
    ).toHaveLength(2);
    expect(
      (await service.leaveSession(guest.access)).participants.find(
        (p) => p.role === 'guest',
      )!.presence,
    ).toBe('left');
  });
  it('validates without redeeming or exposing private session data', async () => {
    const service = new MockLiveTestService();
    const creator = await service.createSession('validation');
    const summary = await service.validateInvite(creator.session.invite!.code);
    expect(() =>
      summarizeJoinedSession(creator.session, creator.access.participantId),
    ).toThrow('unauthorized');
    expect(summary).toEqual({
      code: creator.session.invite!.code,
      expiresAt: creator.session.invite!.expiresAt,
      mode: 'ui_simulation',
      participantCount: 1,
    });
    expect(
      (await service.getSnapshot(creator.access)).participants,
    ).toHaveLength(1);
    expect((await service.inspectInvite(summary.code))!.state).toBe(
      'available',
    );
    await service.joinSession(summary.code, 'guest');
    await expect(service.validateInvite(summary.code)).rejects.toMatchObject({
      code: 'invite_redeemed',
    });
  });
  it('distinguishes invite failures without risk signals or gating joining on AI health', async () => {
    let now = at;
    const service = new MockLiveTestService({ now: () => now });
    const creator = await service.createSession('errors');
    const code = creator.session.invite!.code;
    await expect(service.validateInvite('unknown')).rejects.toMatchObject({
      code: 'invalid_invite',
    });
    await service.simulate(creator.access, {
      type: 'service.health',
      health: 'degraded',
    });
    expect((await service.validateInvite(code)).participantCount).toBe(1);
    await service.simulate(creator.access, {
      type: 'service.health',
      health: 'ready',
    });
    now = '2026-11-30T00:06:00.000Z';
    await expect(service.validateInvite(code)).rejects.toMatchObject({
      code: 'invite_expired',
    });
    await service.endCall(creator.access);
    await expect(service.validateInvite(code)).rejects.toMatchObject({
      code: 'session_cancelled',
    });
    expect((await service.getSnapshot(creator.access)).observations).toEqual(
      [],
    );
  });
  it('lets a guest leave idempotently without ending the creator session or admitting a third identity', async () => {
    const service = new MockLiveTestService();
    const creator = await service.createSession('leave');
    const guest = await service.joinSession(
      creator.session.invite!.code,
      'guest',
    );
    const left = await service.leaveSession(guest.access);
    expect(left.participants.find((p) => p.role === 'guest')!.presence).toBe(
      'left',
    );
    expect(left.participants.find((p) => p.role === 'creator')!.presence).toBe(
      'connected',
    );
    expect(left.callState).toBe('idle');
    expect(left.protectionState).toBe('awaiting_participants');
    expect((await service.leaveSession(guest.access)).stateVersion).toBe(
      left.stateVersion,
    );
    await expect(service.leaveSession(creator.access)).rejects.toMatchObject({
      code: 'unauthorized',
    });
    await expect(
      service.joinSession(creator.session.invite!.code, 'third'),
    ).rejects.toMatchObject({ code: 'room_full' });
  });
  it('lets an already disconnected guest leave without advancing the consent epoch again', async () => {
    const service = new MockLiveTestService();
    const creator = await service.createSession('disconnected-leave');
    const guest = await service.joinSession(
      creator.session.invite!.code,
      'guest',
    );
    const disconnected = await service.simulateDisconnect(guest.access);
    const left = await service.leaveSession(guest.access);
    expect(left.participants.find((p) => p.role === 'guest')!.presence).toBe(
      'left',
    );
    expect(left.consentEpoch).toBe(disconnected.consentEpoch);
    expect(left.callState).toBe('idle');
  });
  it('resolves a six-character code and token to the same one-time invitation', async () => {
    const service = new MockLiveTestService();
    const creator = await service.createSession('code');
    const invite = creator.session.invite!;
    expect(invite.code).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
    expect(await service.inspectInvite(invite.code)).toEqual(
      await service.inspectInvite(invite.token),
    );
    await service.joinSession(invite.code, 'guest');
    await expect(
      service.joinSession(invite.token, 'third'),
    ).rejects.toMatchObject({ code: 'room_full' });
  });
  it('renewal rotates only the invitation and invalidates its old token and code', async () => {
    const service = new MockLiveTestService();
    const creator = await service.createSession('renew');
    const old = creator.session.invite!;
    const next = await service.regenerateInvite(creator.access);
    expect(next.participants).toEqual(creator.session.participants);
    expect(next.id).toBe(creator.session.id);
    expect(next.invite!.code).not.toBe(old.code);
    expect(await service.inspectInvite(old.code)).toBeNull();
    expect(await service.inspectInvite(old.token)).toBeNull();
    await expect(service.joinSession(old.token, 'old')).rejects.toMatchObject({
      code: 'invite_unavailable',
    });
    await service.joinSession(next.invite!.code, 'new');
    await expect(
      service.regenerateInvite(creator.access),
    ).rejects.toMatchObject({ code: 'room_full' });
  });
  it('snapshot reads expire invitations, renewal recovers, and cancellation revokes them', async () => {
    let current = at;
    const service = new MockLiveTestService({ now: () => current });
    const creator = await service.createSession('expiry');
    current = '2026-11-30T00:06:00.000Z';
    expect((await service.getSnapshot(creator.access)).invite!.state).toBe(
      'expired',
    );
    const next = await service.regenerateInvite(creator.access);
    expect(next.invite!.state).toBe('available');
    await service.endCall(creator.access);
    expect((await service.inspectInvite(next.invite!.code))!.state).toBe(
      'revoked',
    );
    await expect(
      service.joinSession(next.invite!.code, 'cancelled'),
    ).rejects.toMatchObject({ code: 'session_ended' });
  });
  it('composition remains explicit simulation without real transport', async () => {
    const result = await createLiveTestService().createSession('create');
    expect(result.session.mode).toBe('ui_simulation');
  });
  it('create and invitation redemption are idempotent with exactly two slots', async () => {
    const service = new MockLiveTestService();
    const first = await service.createSession('same');
    expect((await service.createSession('same')).access).toEqual(first.access);
    const token = first.session.invite!.token;
    const [a, b] = await Promise.allSettled([
      service.joinSession(token, 'a'),
      service.joinSession(token, 'b'),
    ]);
    expect(a.status).toBe('fulfilled');
    expect(b.status).toBe('rejected');
    if (a.status === 'fulfilled')
      expect((await service.joinSession(token, 'a')).access).toEqual(
        a.value.access,
      );
    expect((await service.getSnapshot(first.access)).participants).toHaveLength(
      2,
    );
    expect((await service.inspectInvite(token))?.state).toBe('redeemed');
  });
  it('rejects expired invitations and forged participant access', async () => {
    let time = at;
    const service = new MockLiveTestService({ now: () => time });
    const first = await service.createSession('create');
    time = '2026-11-30T01:00:00.000Z';
    expect(
      (await service.inspectInvite(first.session.invite!.token))?.state,
    ).toBe('expired');
    await expect(
      service.joinSession(first.session.invite!.token, 'join'),
    ).rejects.toMatchObject({ code: 'invite_unavailable' });
    await expect(
      service.getSnapshot({ ...first.access, accessToken: 'forged' }),
    ).rejects.toMatchObject({ code: 'unauthorized' });
  });
  it('call can start without AI consent; each actor can grant only their own consent', async () => {
    const { service, creator, guest } = await room();
    const call = await service.startCall(creator.access);
    expect(call.callState).toBe('active');
    expect(call.protectionState).toBe('awaiting_participants');
    await service.requestConsent(creator.access);
    const one = await service.setConsent(creator.access, 'granted');
    expect(
      one.participants.find((p) => p.id === guest.access.participantId)?.consent
        .state,
    ).toBe('pending');
    await expect(
      service.setConsent(
        { ...creator.access, participantId: guest.access.participantId },
        'granted',
      ),
    ).rejects.toMatchObject({ code: 'unauthorized' });
    await expect(service.startProtection(creator.access)).rejects.toMatchObject(
      { code: 'consent_required' },
    );
    await service.setConsent(guest.access, 'granted');
    expect(
      (await service.startProtection(creator.access)).protectionState,
    ).toBe('active');
  });
  it('decline leaves ordinary call active without creating risk', async () => {
    const { service, creator, guest } = await room();
    await service.startCall(creator.access);
    await service.requestConsent(creator.access);
    await service.setConsent(creator.access, 'granted');
    const declined = await service.setConsent(guest.access, 'declined');
    expect(declined.callState).toBe('active');
    expect(declined.authorization.status).toBe('denied');
    expect(declined.observations).toEqual([]);
    expect(declined.policyDecisions).toEqual([]);
  });
  it('stop invalidates consent, leaves call active and requires new grants to restart', async () => {
    const { service, creator, guest } = await protectedRoom();
    const stopped = await service.stopProtection(guest.access);
    expect(stopped.callState).toBe('active');
    expect(stopped.protectionState).toBe('stopped');
    await expect(service.startProtection(creator.access)).rejects.toMatchObject(
      { code: 'consent_required' },
    );
    await service.requestConsent(creator.access);
    await service.setConsent(creator.access, 'granted');
    await service.setConsent(guest.access, 'granted');
    expect(
      (await service.startProtection(creator.access)).protectionState,
    ).toBe('active');
  });
  it('expires consent on operations without timers or risk observations', async () => {
    const { service, creator, advance } = await protectedRoom();
    advance(601_000);
    const expired = await service.getSnapshot(creator.access);
    expect(expired.authorization.status).toBe('expired');
    expect(expired.callState).toBe('active');
    expect(expired.observations).toEqual([]);
    await expect(service.startProtection(creator.access)).rejects.toMatchObject(
      { code: 'consent_required' },
    );
  });
  it('degraded AI preserves call and disconnect/reconnect restores the latest authority snapshot', async () => {
    const { service, creator, guest } = await protectedRoom();
    const degraded = await service.simulate(creator.access, {
      type: 'service.degraded',
      degradation: {
        ...mockLiveDegradation,
        affectedStages: [...mockLiveDegradation.affectedStages],
      },
    });
    expect(degraded.callState).toBe('active');
    expect(degraded.protectionState).toBe('degraded');
    await service.simulateDisconnect(guest.access);
    const reconnected = await service.reconnect(guest.access);
    expect(reconnected.callState).toBe('active');
    expect(reconnected.authorization.status).toBe('withdrawn');
    expect(reconnected).toEqual(await service.getSnapshot(creator.access));
  });
  it('subscriptions reduce to the latest snapshot and unsubscribe stops delivery', async () => {
    const { service, creator, guest } = await room();
    let state = await service.getSnapshot(creator.access);
    const listener = vi.fn((event) => {
      state = liveSessionReducer(state, event);
    });
    const unsubscribe = service.subscribe(creator.access, listener);
    await service.startCall(creator.access);
    await service.requestConsent(creator.access);
    await service.setConsent(creator.access, 'granted');
    await service.setConsent(guest.access, 'granted');
    expect(state).toEqual(await service.getSnapshot(guest.access));
    unsubscribe();
    listener.mockClear();
    await service.stopProtection(creator.access);
    expect(listener).not.toHaveBeenCalled();
  });
  it('ending disconnects both participants and prevents further commands', async () => {
    const { service, creator, guest } = await protectedRoom();
    const ended = await service.endCall(guest.access);
    expect(ended.callState).toBe('ended');
    expect(ended.participants.every((p) => p.presence === 'left')).toBe(true);
    expect(ended.result?.report).toBe('partial');
    expect(await service.reconnect(creator.access)).toEqual(ended);
    await expect(service.startCall(creator.access)).rejects.toMatchObject({
      code: 'session_ended',
    });
  });
  it('returned snapshots and subscriber mutation cannot mutate authority state', async () => {
    const { service, creator } = await room();
    const snapshot = await service.getSnapshot(creator.access);
    snapshot.participants.length = 0;
    service.subscribe(creator.access, (e) => {
      e.stateVersion = -99;
    });
    await service.startCall(creator.access);
    const current = await service.getSnapshot(creator.access);
    expect(current.participants).toHaveLength(2);
    expect(current.stateVersion).toBeGreaterThan(0);
  });
});

describe('Mock Live authorization recovery', () => {
  it('pending consent times out without timers, warnings or ending the call', async () => {
    const { service, creator, advance } = await room();
    await service.startCall(creator.access);
    await service.requestConsent(creator.access);
    advance(601_000);
    const snapshot = await service.getSnapshot(creator.access);
    expect(snapshot.authorization.status).toBe('expired');
    expect(snapshot.callState).toBe('active');
    expect(snapshot.policyDecisions).toEqual([]);
    expect(snapshot.observations).toEqual([]);
  });
  it('service recovery alone does not reactivate AI; new consent is required', async () => {
    const { service, creator, guest } = await protectedRoom();
    await service.simulate(creator.access, {
      type: 'service.degraded',
      degradation: {
        ...mockLiveDegradation,
        affectedStages: [...mockLiveDegradation.affectedStages],
      },
    });
    const recovered = await service.simulate(creator.access, {
      type: 'service.restored',
    });
    expect(recovered.health).toBe('ready');
    expect(recovered.protectionState).toBe('unavailable');
    await expect(service.startProtection(creator.access)).rejects.toMatchObject(
      { code: 'consent_required' },
    );
    await service.requestConsent(creator.access);
    await service.setConsent(creator.access, 'granted');
    await service.setConsent(guest.access, 'granted');
    expect(
      (await service.startProtection(creator.access)).protectionState,
    ).toBe('active');
  });
});
