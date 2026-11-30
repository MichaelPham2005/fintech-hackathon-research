import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LiveCreateFlow } from '@/components/live-test/live-create-flow';
import { MockLiveTestService } from '@/mocks/mock-live-test-service';
import { LiveTestCommandError } from '@/domain/live-test/service';
import { vi as copy } from '@/i18n/vi';
import { MockMediaDeviceService } from '@/mocks/mock-media-device-service';

vi.mock('@/infrastructure/live-test/create-service', () => ({
  liveTestCreateService: {},
}));
vi.mock('@/infrastructure/media-device/composition-root', () => ({
  createMediaDeviceService: () => new MockMediaDeviceService(),
}));
vi.mock('qrcode.react', () => ({
  QRCodeSVG: ({ value, ...props }: { value: string }) => (
    <svg {...props} data-invite={value} />
  ),
}));

afterEach(() => {
  sessionStorage.clear();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('Live Test creation', () => {
  it('creates once, shares the same invitation by QR/link/code, copies and renews it', async () => {
    const user = userEvent.setup();
    const service = new MockLiveTestService();
    const create = vi.spyOn(service, 'createSession');
    const write = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: write },
    });
    render(<LiveCreateFlow service={service} />);
    expect(screen.queryByText('Mô phỏng giao diện')).not.toBeInTheDocument();
    expect(screen.getByText(copy.liveCreate.consent)).toBeVisible();
    const button = screen.getByRole('button', {
      name: copy.liveCreate.create,
    });
    fireEvent.click(button);
    fireEvent.click(button);
    const input = await screen.findByRole('textbox', {
      name: copy.liveCreate.link,
    });
    expect(create).toHaveBeenCalledTimes(1);
    const url = (input as HTMLInputElement).value;
    expect(new URL(url).origin).toBe(window.location.origin);
    expect(
      screen.getByRole('img', { name: copy.liveCreate.qr }),
    ).toHaveAttribute('data-invite', url);
    const code = new URL(url).pathname.split('/').at(-1)!;
    expect(code).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
    expect((await service.inspectInvite(code))?.code).toBe(code);
    expect(screen.getByText(copy.liveCreate.waiting)).toBeVisible();
    await user.click(
      screen.getByRole('button', { name: copy.liveCreate.copy }),
    );
    expect(write).toHaveBeenCalledWith(url);
    expect(screen.getByRole('status')).toHaveTextContent(
      copy.liveCreate.copied,
    );
    await user.click(
      screen.getByRole('button', { name: copy.liveCreate.renew }),
    );
    await waitFor(() => expect(input).not.toHaveValue(url));
    expect(await service.inspectInvite(code)).toBeNull();
    expect(screen.getByRole('status')).toHaveTextContent(
      copy.liveCreate.renewed,
    );
    await user.click(
      screen.getByRole('button', { name: copy.liveCreate.deviceCheck }),
    );
    expect(screen.getByText(copy.deviceCheck.instruction)).toBeVisible();
    expect(
      screen.getByRole('meter', { name: copy.deviceCheck.level }),
    ).toHaveAttribute('aria-valuenow', '0');
    expect(
      screen.getByRole('button', { name: copy.deviceCheck.continue }),
    ).toBeDisabled();
    const nextCode = new URL((input as HTMLInputElement).value).pathname
      .split('/')
      .at(-1)!;
    await user.click(
      screen.getByRole('button', { name: copy.liveCreate.cancel }),
    );
    expect(
      screen.queryByRole('textbox', { name: copy.liveCreate.link }),
    ).not.toBeInTheDocument();
    expect((await service.inspectInvite(nextCode))?.state).toBe('revoked');
  });

  it.each([
    'creation_failed',
    'invite_generation_failed',
    'busy',
    'offline',
    'capacity_unavailable',
  ] as const)('announces %s and allows creation retry', async (code) => {
    const user = userEvent.setup();
    const service = new MockLiveTestService();
    vi.spyOn(service, 'createSession').mockRejectedValueOnce(
      new LiveTestCommandError(code),
    );
    render(<LiveCreateFlow service={service} />);
    await user.click(
      screen.getByRole('button', { name: copy.liveCreate.create }),
    );
    expect(screen.getByRole('alert')).toHaveTextContent(
      copy.liveCreate.errors[code],
    );
    await user.click(
      screen.getByRole('button', { name: copy.liveCreate.create }),
    );
    expect(
      await screen.findByRole('textbox', { name: copy.liveCreate.link }),
    ).toBeVisible();
  });

  it('retains the usable invitation when renewal fails and explains clipboard failure', async () => {
    const user = userEvent.setup();
    const service = new MockLiveTestService();
    vi.spyOn(service, 'regenerateInvite').mockRejectedValueOnce(
      new LiveTestCommandError('invite_generation_failed'),
    );
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: vi.fn().mockRejectedValue(new Error('Denied')) },
    });
    render(<LiveCreateFlow service={service} />);
    await user.click(
      screen.getByRole('button', { name: copy.liveCreate.create }),
    );
    const input = await screen.findByRole('textbox', {
      name: copy.liveCreate.link,
    });
    const url = (input as HTMLInputElement).value;
    await user.click(
      screen.getByRole('button', { name: copy.liveCreate.renew }),
    );
    expect(screen.getByRole('alert')).toHaveTextContent(
      copy.liveCreate.errors.invite_generation_failed,
    );
    expect(input).toHaveValue(url);
    await user.click(
      screen.getByRole('button', { name: copy.liveCreate.copy }),
    );
    expect(screen.getByRole('status')).toHaveTextContent(
      copy.liveCreate.copyFailed,
    );
  });

  it('reads participant and expiry changes from the service rather than fabricating UI state', async () => {
    vi.useFakeTimers();
    let now = '2026-11-30T00:00:00.000Z';
    const service = new MockLiveTestService({ now: () => now });
    render(<LiveCreateFlow service={service} />);
    await act(async () => {
      fireEvent.click(
        screen.getByRole('button', {
          name: copy.liveCreate.create,
        }),
      );
    });
    const input = screen.getByRole('textbox', {
      name: copy.liveCreate.link,
    }) as HTMLInputElement;
    const code = new URL(input.value).pathname.split('/').at(-1)!;
    now = '2026-11-30T00:06:00.000Z';
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000);
    });
    expect(screen.getByRole('alert')).toHaveTextContent(
      copy.liveCreate.errors.invite_expired,
    );
    expect(
      screen.getByRole('button', { name: copy.liveCreate.copy }),
    ).toBeDisabled();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    await act(async () => {
      fireEvent.click(
        screen.getByRole('button', { name: copy.liveCreate.renew }),
      );
    });
    const renewed = new URL(input.value).pathname.split('/').at(-1)!;
    expect(renewed).not.toBe(code);
    await service.joinSession(renewed, 'second-device');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000);
    });
    expect(screen.queryByText(copy.liveCreate.waiting)).not.toBeInTheDocument();
    expect(screen.getByText(copy.liveCreate.guest)).toBeVisible();
    expect(
      screen.getByRole('button', { name: copy.liveCreate.renew }),
    ).toBeDisabled();
  });
});
