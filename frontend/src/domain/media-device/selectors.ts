import type { DeviceCheckState } from '@/domain/live-test/session';
import type { MediaDeviceSnapshot } from './service';

export type DeviceCheckUpdate = Omit<
  DeviceCheckState,
  'participantId' | 'updatedAt'
>;
export function mediaChecks(snapshot: MediaDeviceSnapshot): boolean[] {
  return [
    ['supported', 'partial'].includes(snapshot.environment.browser),
    snapshot.environment.secureContext === true,
    snapshot.microphone === 'ready',
    !!snapshot.selectedInputId,
    snapshot.inputDetected,
    snapshot.output === 'heard',
    snapshot.environment.network === 'online',
  ];
}
export function isMediaReady(snapshot: MediaDeviceSnapshot): boolean {
  return mediaChecks(snapshot).every(Boolean);
}
export function toDeviceCheckUpdate(
  snapshot: MediaDeviceSnapshot,
): DeviceCheckUpdate {
  const microphone = {
    unchecked: 'unknown',
    requesting: 'requesting_permission',
    ready: 'ready',
    blocked: 'blocked',
    missing: 'unavailable',
    error: 'error',
  } as const;
  const output = {
    unchecked: 'not_tested',
    playing: 'playing',
    awaiting_confirmation: 'awaiting_confirmation',
    heard: 'confirmed',
    not_heard: 'not_heard',
    error: 'failed',
  } as const;
  const readiness = isMediaReady(snapshot)
    ? 'ready'
    : snapshot.microphone === 'blocked'
      ? 'blocked'
      : snapshot.microphone === 'error' || snapshot.output === 'error'
        ? 'error'
        : snapshot.microphone === 'missing' ||
            snapshot.environment.browser === 'unsupported' ||
            snapshot.environment.secureContext === false ||
            snapshot.environment.network === 'offline'
          ? 'unavailable'
          : snapshot.microphone === 'unchecked' &&
              snapshot.output === 'unchecked'
            ? 'unchecked'
            : 'checking';
  return {
    readiness,
    microphone: microphone[snapshot.microphone],
    permission:
      snapshot.microphone === 'ready'
        ? 'granted'
        : snapshot.microphone === 'blocked'
          ? 'denied'
          : snapshot.microphone === 'requesting'
            ? 'prompt'
            : 'unknown',
    input: {
      source: snapshot.source,
      status: snapshot.inputDetected
        ? 'detected'
        : snapshot.microphone === 'ready'
          ? 'silent'
          : 'unknown',
      normalizedLevel: snapshot.level,
    },
    output: { source: snapshot.source, status: output[snapshot.output] },
    browser: snapshot.environment.browser,
    secureContext: snapshot.environment.secureContext,
    network: snapshot.environment.network,
    hasSelectedInput: !!snapshot.selectedInputId,
  };
}
export function deviceCheckStatusKey(update: DeviceCheckUpdate): string {
  return JSON.stringify({
    ...update,
    input: { ...update.input, normalizedLevel: 0 },
  });
}
