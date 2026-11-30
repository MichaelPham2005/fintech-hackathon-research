'use server';

import {
  LiveTestCommandError,
  type ParticipantAccess,
} from '@/domain/live-test/service';
import { summarizeJoinedSession } from '@/domain/live-test/join';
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
      code: error instanceof LiveTestCommandError ? error.code : 'busy',
    };
  }
}
export async function validateLiveInvite(token: string) {
  return execute(() => liveTestService.validateInvite(token));
}
export async function joinLiveSession(token: string, key: string) {
  return execute(async () => {
    const joined = await liveTestService
      .joinSession(token, key)
      .catch(async (error: unknown) => {
        if (
          error instanceof LiveTestCommandError &&
          error.code === 'invite_unavailable'
        )
          await liveTestService.validateInvite(token);
        throw error;
      });
    return {
      access: joined.access,
      summary: summarizeJoinedSession(
        joined.session,
        joined.access.participantId,
      ),
    };
  });
}
export async function readJoinedSession(access: ParticipantAccess) {
  return execute(async () =>
    summarizeJoinedSession(
      await liveTestService.getSnapshot(access),
      access.participantId,
    ),
  );
}
export async function leaveLiveSession(access: ParticipantAccess) {
  return execute(async () =>
    summarizeJoinedSession(
      await liveTestService.leaveSession(access),
      access.participantId,
    ),
  );
}
export async function updateJoinedDevice(
  access: ParticipantAccess,
  device: DeviceCheckUpdate,
) {
  return execute(async () =>
    summarizeJoinedSession(
      await liveTestService.updateDevice(access, device),
      access.participantId,
    ),
  );
}
