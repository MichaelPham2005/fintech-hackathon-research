import {
  LiveTestCommandError,
  type LiveTestJoinService,
} from '@/domain/live-test/service';
import type { LiveCreateResult } from './create-service';
import {
  validateLiveInvite,
  joinLiveSession,
  readJoinedSession,
  leaveLiveSession,
  updateJoinedDevice,
} from '@/app/live/join/actions';

async function unwrap<T>(result: Promise<LiveCreateResult<T>>): Promise<T> {
  const response = await result;
  if (!response.ok) throw new LiveTestCommandError(response.code);
  return response.value;
}
export const liveTestJoinService: LiveTestJoinService = {
  validateInvite: (token) => unwrap(validateLiveInvite(token)),
  joinSession: (token, key) => unwrap(joinLiveSession(token, key)),
  getSnapshot: (access) => unwrap(readJoinedSession(access)),
  leaveSession: (access) => unwrap(leaveLiveSession(access)),
  updateDevice: (access, device) => unwrap(updateJoinedDevice(access, device)),
};
