import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DeviceCheckStep } from '@/components/live-test/device-check-step';
import { MockMediaDeviceService } from '@/mocks/mock-media-device-service';
import { vi as copy } from '@/i18n/vi';
import type { DeviceCheckUpdate } from '@/domain/media-device/selectors';

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});
async function advance(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

describe('Device and Audio Check', () => {
  it('responds to mock input, requires independent output confirmation and cleans up before the lobby', async () => {
    const service = new MockMediaDeviceService();
    const onUpdate = vi.fn().mockResolvedValue(undefined);
    const onContinue = vi.fn();
    const view = render(
      <DeviceCheckStep
        mediaService={service}
        onUpdate={onUpdate}
        onContinue={onContinue}
        onBack={vi.fn()}
      />,
    );
    await advance(0);
    expect(screen.getByText(copy.deviceCheck.instruction)).toBeVisible();
    expect(screen.getByText(copy.deviceCheck.localOnly)).toBeVisible();
    const button = screen.getByRole('button', {
      name: copy.deviceCheck.continue,
    });
    expect(button).toBeDisabled();
    const meter = screen.getByRole('meter', { name: copy.deviceCheck.level });
    expect(meter).toHaveAttribute('aria-valuenow', '0');
    fireEvent.click(
      screen.getByRole('button', { name: copy.deviceCheck.allowMicrophone }),
    );
    expect(
      screen.getByText(copy.deviceCheck.microphoneStates.requesting),
    ).toBeVisible();
    await advance(450);
    expect(Number(meter.getAttribute('aria-valuenow'))).toBeGreaterThan(0);
    const level = meter.getAttribute('aria-valuenow');
    await advance(200);
    expect(meter.getAttribute('aria-valuenow')).not.toBe(level);
    expect(button).toBeDisabled();
    fireEvent.change(
      screen.getByRole('combobox', { name: copy.deviceCheck.chooseOther }),
      { target: { value: 'mock-input-1' } },
    );
    await advance(200);
    fireEvent.click(
      screen.getByRole('button', { name: copy.deviceCheck.playOutput }),
    );
    expect(
      screen.getByText(copy.deviceCheck.outputStates.playing),
    ).toBeVisible();
    await advance(600);
    fireEvent.click(
      screen.getByRole('button', { name: copy.deviceCheck.heard }),
    );
    await advance(0);
    expect(button).toBeEnabled();
    const updates: DeviceCheckUpdate[] = onUpdate.mock.calls.map(
      ([value]) => value,
    );
    expect(updates.at(-1)!.readiness).toBe('ready');
    expect(JSON.stringify(updates)).not.toContain('mock-input');
    const before = onUpdate.mock.calls.length;
    await advance(600);
    expect(onUpdate.mock.calls.length).toBe(before);
    fireEvent.click(button);
    await advance(0);
    expect(onContinue).toHaveBeenCalledTimes(1);
    expect(service.getSnapshot().inputs).toEqual([]);
    view.unmount();
    // JSDOM restores focus after the selected control is removed on its next rendering frame.
    await act(async () => {
      await vi.advanceTimersToNextTimerAsync();
    });
    expect(vi.getTimerCount()).toBe(0);
  });

  it('explains blocked permission, permits output testing and retries after permission changes', async () => {
    const service = new MockMediaDeviceService({
      permissionOutcomes: ['blocked', 'ready'],
    });
    render(
      <DeviceCheckStep
        mediaService={service}
        onUpdate={vi.fn().mockResolvedValue(undefined)}
        onContinue={vi.fn()}
        onBack={vi.fn()}
      />,
    );
    fireEvent.click(
      screen.getByRole('button', { name: copy.deviceCheck.allowMicrophone }),
    );
    await advance(250);
    expect(screen.getByText(copy.deviceCheck.blockedHelp)).toBeVisible();
    expect(
      screen.getByText(copy.deviceCheck.microphoneStates.blocked),
    ).toBeVisible();
    fireEvent.click(
      screen.getByRole('button', { name: copy.deviceCheck.playOutput }),
    );
    await advance(600);
    fireEvent.click(
      screen.getByRole('button', { name: copy.deviceCheck.notHeard }),
    );
    expect(screen.getByText(copy.deviceCheck.outputErrorHelp)).toBeVisible();
    const permission = screen.getByRole('region', {
      name: copy.deviceCheck.microphone,
    });
    fireEvent.click(
      within(permission).getByRole('button', { name: copy.deviceCheck.retry }),
    );
    await advance(450);
    expect(
      screen.getByText(copy.deviceCheck.microphoneStates.ready),
    ).toBeVisible();
    expect(
      screen.getByRole('button', { name: copy.deviceCheck.continue }),
    ).toBeDisabled();
  });

  it('blocks continuation on persistence failure and lets the user retry saving', async () => {
    const service = new MockMediaDeviceService();
    let fail = true;
    const onUpdate = vi.fn().mockImplementation(async () => {
      if (fail) throw new Error('Service unavailable');
    });
    render(
      <DeviceCheckStep
        mediaService={service}
        onUpdate={onUpdate}
        onContinue={vi.fn()}
        onBack={vi.fn()}
      />,
    );
    await advance(0);
    expect(screen.getByText(copy.deviceCheck.saveFailed)).toBeVisible();
    fireEvent.click(
      screen.getByRole('button', { name: copy.deviceCheck.allowMicrophone }),
    );
    await advance(450);
    fireEvent.click(
      screen.getByRole('button', { name: copy.deviceCheck.playOutput }),
    );
    await advance(600);
    fireEvent.click(
      screen.getByRole('button', { name: copy.deviceCheck.heard }),
    );
    await advance(0);
    const continuation = screen.getByRole('button', {
      name: copy.deviceCheck.continue,
    });
    expect(continuation).toBeDisabled();
    fail = false;
    const result = screen
      .getByText(copy.deviceCheck.readyTitle)
      .closest('[data-slot="card"]')!;
    fireEvent.click(
      within(result as HTMLElement).getByRole('button', {
        name: copy.deviceCheck.retry,
      }),
    );
    await advance(0);
    expect(continuation).toBeEnabled();
  });

  it('disposes preview and cue resources on unmount and shows unsupported environments', async () => {
    const cue = { play: vi.fn().mockResolvedValue(undefined), stop: vi.fn() };
    const service = new MockMediaDeviceService({ cuePlayer: cue });
    const view = render(
      <DeviceCheckStep
        mediaService={service}
        onUpdate={vi.fn().mockResolvedValue(undefined)}
        onContinue={vi.fn()}
        onBack={vi.fn()}
      />,
    );
    fireEvent.click(
      screen.getByRole('button', { name: copy.deviceCheck.allowMicrophone }),
    );
    await advance(450);
    view.unmount();
    expect(service.getSnapshot().level).toBe(0);
    expect(cue.stop).toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
    const unsupported = new MockMediaDeviceService({
      environment: () => ({
        browser: 'unsupported',
        secureContext: false,
        network: 'offline',
      }),
    });
    render(
      <DeviceCheckStep
        mediaService={unsupported}
        onUpdate={vi.fn().mockResolvedValue(undefined)}
        onContinue={vi.fn()}
        onBack={vi.fn()}
      />,
    );
    await advance(0);
    expect(screen.getByText(copy.deviceCheck.unsupportedHelp)).toBeVisible();
    expect(screen.getByText(copy.deviceCheck.insecureHelp)).toBeVisible();
    expect(screen.getByText(copy.deviceCheck.offlineHelp)).toBeVisible();
    expect(
      screen.getByRole('button', { name: copy.deviceCheck.allowMicrophone }),
    ).toBeDisabled();
  });
});
