import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LiveJoinFlow } from '@/components/live-test/live-join-flow';
import { MockLiveTestService } from '@/mocks/mock-live-test-service';
import {
  LiveTestCommandError,
  type LiveTestJoinService,
} from '@/domain/live-test/service';
import {
  summarizeJoinedSession,
  type LiveJoinError,
} from '@/domain/live-test/join';
import { supportsLiveJoin } from '@/infrastructure/live-test/join-environment';
import { MockMediaDeviceService } from '@/mocks/mock-media-device-service';
import { vi as copy } from '@/i18n/vi';

vi.mock('@/infrastructure/live-test/join-service', () => ({
  liveTestJoinService: {},
}));
vi.mock('@/infrastructure/media-device/composition-root', () => ({
  createMediaDeviceService: () => new MockMediaDeviceService(),
}));
const { push } = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));
const supported = () => true;
const errors: LiveJoinError[] = [
  'invite_expired',
  'invite_redeemed',
  'room_full',
  'invalid_invite',
  'session_cancelled',
  'busy',
  'unsupported_environment',
  'offline',
];

async function fixture(now?: () => string) {
  const authority = new MockLiveTestService({ now });
  const creator = await authority.createSession('creator');
  const token = creator.session.invite!.code;
  const service: LiveTestJoinService = {
    validateInvite: (token) => authority.validateInvite(token),
    joinSession: async (token, key) => {
      const joined = await authority.joinSession(token, key);
      return {
        access: joined.access,
        summary: summarizeJoinedSession(
          joined.session,
          joined.access.participantId,
        ),
      };
    },
    getSnapshot: async (access) =>
      summarizeJoinedSession(
        await authority.getSnapshot(access),
        access.participantId,
      ),
    leaveSession: async (access) =>
      summarizeJoinedSession(
        await authority.leaveSession(access),
        access.participantId,
      ),
    updateDevice: async (access, device) =>
      summarizeJoinedSession(
        await authority.updateDevice(access, device),
        access.participantId,
      ),
  };
  return { authority, creator, token, service };
}
beforeEach(() => {
  sessionStorage.clear();
  push.mockClear();
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  sessionStorage.clear();
});

describe('second-device invitation', () => {
  it('validates without joining, then claims once after the explicit device-check action', async () => {
    const user = userEvent.setup();
    const { authority, creator, token, service } = await fixture();
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const validate = service.validateInvite.bind(service);
    vi.spyOn(service, 'validateInvite').mockImplementation(async (token) => {
      await gate;
      return validate(token);
    });
    const join = vi.spyOn(service, 'joinSession');
    const media = vi.fn();
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia: media },
    });
    render(
      <LiveJoinFlow
        inviteToken={token}
        service={service}
        supported={supported}
      />,
    );
    expect(screen.getByRole('status')).toHaveTextContent(
      copy.liveJoin.loadingTitle,
    );
    expect(join).not.toHaveBeenCalled();
    await act(async () => release());
    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent(
      copy.liveJoin.title,
    );
    expect(screen.getByText(copy.liveJoin.role)).toBeVisible();
    expect(screen.getByText(copy.liveJoin.consent)).toBeVisible();
    expect(screen.getByText(copy.liveJoin.participantCounts[1])).toBeVisible();
    expect(
      (await authority.getSnapshot(creator.access)).participants,
    ).toHaveLength(1);
    const button = screen.getByRole('button', { name: copy.liveJoin.check });
    fireEvent.click(button);
    fireEvent.click(button);
    expect(await screen.findByText(copy.liveJoin.preparation)).toBeVisible();
    expect(join).toHaveBeenCalledTimes(1);
    expect(screen.getByText(copy.liveJoin.participantCounts[2])).toBeVisible();
    expect(media).not.toHaveBeenCalled();
    const session = await authority.getSnapshot(creator.access);
    expect(session.participants).toHaveLength(2);
    expect(
      session.participants.every((p) => p.consent.state === 'not_requested'),
    ).toBe(true);
    expect(
      Object.values(session.deviceChecks).every(
        (device) => device.permission !== 'granted',
      ),
    ).toBe(true);
    expect(session.protectionStartedAt).toBeUndefined();
    expect(screen.queryByText(session.id)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: copy.liveJoin.leave }));
    expect(push).toHaveBeenCalledWith('/live');
    expect((await authority.getSnapshot(creator.access)).callState).toBe(
      'idle',
    );
  });

  it.each(errors)('shows a complete recovery path for %s', async (error) => {
    const user = userEvent.setup();
    const { token, service } = await fixture();
    vi.spyOn(service, 'validateInvite').mockRejectedValueOnce(
      new LiveTestCommandError(error),
    );
    const write = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: write },
    });
    render(
      <LiveJoinFlow
        inviteToken={token}
        service={service}
        supported={supported}
      />,
    );
    const notice = await screen.findByRole('alert');
    const text = copy.liveJoin.errors[error];
    expect(within(notice).getByRole('heading', { level: 1 })).toHaveTextContent(
      text.title,
    );
    expect(notice).toHaveTextContent(text.description);
    expect(
      within(notice).getByRole('link', { name: copy.liveJoin.exit }),
    ).toHaveAttribute('href', '/live');
    if (error === 'busy' || error === 'offline') {
      await user.click(
        within(notice).getByRole('button', { name: text.action }),
      );
      expect(await screen.findByText(copy.liveJoin.inviteReady)).toBeVisible();
    } else if (error === 'unsupported_environment') {
      await user.click(
        within(notice).getByRole('button', { name: text.action }),
      );
      expect(write).toHaveBeenCalledWith(window.location.href);
      expect(screen.getByRole('status')).toHaveTextContent(
        copy.liveJoin.copied,
      );
    } else {
      expect(
        within(notice).getByRole('link', { name: text.action }),
      ).toHaveAttribute(
        'href',
        error === 'room_full' || error === 'session_cancelled'
          ? '/live/create'
          : '/live#live-join-code',
      );
    }
  });

  it('restores the same participant after refresh instead of redeeming a third slot', async () => {
    const user = userEvent.setup();
    const { token, service, authority, creator } = await fixture();
    const join = vi.spyOn(service, 'joinSession');
    const view = render(
      <LiveJoinFlow
        inviteToken={token}
        service={service}
        supported={supported}
      />,
    );
    await user.click(
      await screen.findByRole('button', { name: copy.liveJoin.check }),
    );
    await screen.findByText(copy.liveJoin.preparation);
    view.unmount();
    render(
      <LiveJoinFlow
        inviteToken={token}
        service={service}
        supported={supported}
      />,
    );
    expect(await screen.findByText(copy.liveJoin.preparation)).toBeVisible();
    expect(join).toHaveBeenCalledTimes(1);
    expect(
      (await authority.getSnapshot(creator.access)).participants,
    ).toHaveLength(2);
  });

  it('recovers a lost join response using the saved idempotency key', async () => {
    const user = userEvent.setup();
    const { token, service, authority, creator } = await fixture();
    const original = service.joinSession.bind(service);
    const join = vi
      .spyOn(service, 'joinSession')
      .mockImplementationOnce(async (token, key) => {
        await original(token, key);
        throw new Error('Transport interrupted');
      });
    const view = render(
      <LiveJoinFlow
        inviteToken={token}
        service={service}
        supported={supported}
      />,
    );
    await user.click(
      await screen.findByRole('button', { name: copy.liveJoin.check }),
    );
    await screen.findByRole('alert');
    view.unmount();
    render(
      <LiveJoinFlow
        inviteToken={token}
        service={service}
        supported={supported}
      />,
    );
    expect(await screen.findByText(copy.liveJoin.preparation)).toBeVisible();
    expect(join.mock.calls[0][1]).toBe(join.mock.calls[1][1]);
    expect(
      (await authority.getSnapshot(creator.access)).participants,
    ).toHaveLength(2);
  });

  it('refreshes expiry from the service and reports a capacity race at claim time', async () => {
    vi.useFakeTimers();
    let now = '2026-11-30T00:00:00.000Z';
    const { token, service } = await fixture(() => now);
    render(
      <LiveJoinFlow
        inviteToken={token}
        service={service}
        supported={supported}
      />,
    );
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(screen.getByText(copy.liveJoin.inviteReady)).toBeVisible();
    now = '2026-11-30T00:06:00.000Z';
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000);
    });
    expect(screen.getByRole('alert')).toHaveTextContent(
      copy.liveJoin.errors.invite_expired.title,
    );
  });

  it('handles a room becoming full between validation and the device-check action', async () => {
    const user = userEvent.setup();
    const { token, service } = await fixture();
    vi.spyOn(service, 'joinSession').mockRejectedValueOnce(
      new LiveTestCommandError('room_full'),
    );
    render(
      <LiveJoinFlow
        inviteToken={token}
        service={service}
        supported={supported}
      />,
    );
    await user.click(
      await screen.findByRole('button', { name: copy.liveJoin.check }),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(
      copy.liveJoin.errors.room_full.title,
    );
  });

  it('checks browser capabilities without requesting permission and offers manual link recovery', async () => {
    const user = userEvent.setup();
    const { token, service } = await fixture();
    const media = vi.fn();
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia: media },
    });
    expect(supportsLiveJoin()).toBe(true);
    expect(media).not.toHaveBeenCalled();
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: undefined,
    });
    render(
      <LiveJoinFlow
        inviteToken={token}
        service={service}
        supported={() => false}
      />,
    );
    const notice = await screen.findByRole('alert');
    expect(notice).toHaveTextContent(
      copy.liveJoin.errors.unsupported_environment.title,
    );
    await user.click(
      screen.getByRole('button', {
        name: copy.liveJoin.errors.unsupported_environment.action,
      }),
    );
    expect(
      screen.getByRole('textbox', { name: copy.liveJoin.linkLabel }),
    ).toHaveValue(window.location.href);
    expect(screen.getByRole('status')).toHaveTextContent(
      copy.liveJoin.manualCopy,
    );
    expect(media).not.toHaveBeenCalled();
  });
});
