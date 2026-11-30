'use server';

import {
  LiveTestCommandError,
  type ParticipantAccess,
} from '@/domain/live-test/service';
import { liveTestService } from '@/infrastructure/live-test/server-service';
import { requireFeature } from '@/infrastructure/config/require-feature';
import type { LiveCreateResult } from '@/infrastructure/live-test/create-service';
import type { DeviceCheckUpdate } from '@/domain/media-device/selectors';

async function execute<T>(
  command: () => Promise<T>,
): Promise<LiveCreateResult<T>> {
  requireFeature('liveTest');
  try {
    return { ok: true, value: await command() };
  } catch (error) {
    return {
      ok: false,
      code:
        error instanceof LiveTestCommandError ? error.code : 'creation_failed',
    };
  }
}
export async function createLiveSession(key: string) {
  return execute(() => liveTestService.createSession(key));
}
export async function renewLiveInvite(access: ParticipantAccess) {
  return execute(() => liveTestService.regenerateInvite(access));
}
export async function inspectLiveInvite(code: string) {
  return execute(() => liveTestService.inspectInvite(code));
}
export async function readLiveSession(access: ParticipantAccess) {
  return execute(() => liveTestService.getSnapshot(access));
}
export async function cancelLiveSession(access: ParticipantAccess) {
  return execute(() => liveTestService.endCall(access));
}
export async function updateLiveDevice(
  access: ParticipantAccess,
  device: DeviceCheckUpdate,
) {
  return execute(() => liveTestService.updateDevice(access, device));
}
