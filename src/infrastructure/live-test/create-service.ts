import {
  LiveTestCommandError,
  type LiveTestCreateService,
} from '@/domain/live-test/service';
import {
  createLiveSession,
  renewLiveInvite,
  inspectLiveInvite,
  readLiveSession,
  cancelLiveSession,
  updateLiveDevice,
} from '@/app/live/actions';

export type LiveCreateResult<T> =
  { ok: true; value: T } | { ok: false; code: LiveTestCommandError['code'] };

async function unwrap<T>(result: Promise<LiveCreateResult<T>>): Promise<T> {
  const response = await result;
  if (!response.ok) throw new LiveTestCommandError(response.code);
  return response.value;
}
export const liveTestCreateService: LiveTestCreateService = {
  createSession: (key) => unwrap(createLiveSession(key)),
  regenerateInvite: (access) => unwrap(renewLiveInvite(access)),
  inspectInvite: (code) => unwrap(inspectLiveInvite(code)),
  getSnapshot: (access) => unwrap(readLiveSession(access)),
  endCall: (access) => unwrap(cancelLiveSession(access)),
  updateDevice: (access, device) => unwrap(updateLiveDevice(access, device)),
};
