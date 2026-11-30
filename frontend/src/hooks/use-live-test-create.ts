'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  LiveTestCommandError,
  type LiveTestCreateService,
  type ParticipantAccess,
} from '@/domain/live-test/service';
import type { LiveSession } from '@/domain/live-test/session';
import type { DeviceCheckUpdate } from '@/domain/media-device/selectors';

export type LiveCreateError =
  | 'creation_failed'
  | 'invite_generation_failed'
  | 'busy'
  | 'offline'
  | 'invite_expired'
  | 'capacity_unavailable'
  | 'invite_unavailable'
  | 'session_ended';

const accessStorageKey = 'callshield.live.creator';
function saveAccess(access?: ParticipantAccess): void {
  try {
    if (access)
      sessionStorage.setItem(accessStorageKey, JSON.stringify(access));
    else sessionStorage.removeItem(accessStorageKey);
  } catch {
    /* Storage is optional; the service remains authoritative. */
  }
}

export function liveCreateError(
  error: unknown,
  fallback: LiveCreateError,
): LiveCreateError {
  if (!(error instanceof LiveTestCommandError)) return fallback;
  switch (error.code) {
    case 'room_full':
    case 'capacity_unavailable':
      return 'capacity_unavailable';
    case 'busy':
    case 'offline':
    case 'invite_expired':
    case 'invite_unavailable':
    case 'session_ended':
    case 'creation_failed':
    case 'invite_generation_failed':
      return error.code;
    default:
      return fallback;
  }
}

export function useLiveTestCreate(service: LiveTestCreateService) {
  const [session, setSession] = useState<LiveSession>();
  const [access, setAccess] = useState<ParticipantAccess>();
  const [error, setError] = useState<LiveCreateError>();
  const [offline, setOffline] = useState(false);
  const [pending, setPending] = useState(false);
  const lock = useRef(false);
  const key = useRef<string | undefined>(undefined);
  const accept = useCallback((next: LiveSession) => {
    setSession((old) =>
      !old || (old.id === next.id && next.stateVersion >= old.stateVersion)
        ? next
        : old,
    );
  }, []);

  useEffect(() => {
    let active = true;
    let saved: ParticipantAccess;
    try {
      const raw = sessionStorage.getItem(accessStorageKey);
      if (!raw) return;
      saved = JSON.parse(raw);
      if (
        !saved ||
        ![saved.sessionId, saved.participantId, saved.accessToken].every(
          (value) => typeof value === 'string' && value.length > 0,
        )
      ) {
        saveAccess();
        return;
      }
    } catch {
      saveAccess();
      return;
    }
    const restore = async () => {
      setPending(true);
      try {
        const next = await service.getSnapshot(saved);
        if (active) {
          if (['ended', 'failed'].includes(next.callState)) saveAccess();
          else {
            setAccess(saved);
            accept(next);
          }
        }
      } catch {
        if (active) {
          saveAccess();
          setError('session_ended');
        }
      } finally {
        if (active) setPending(false);
      }
    };
    void restore();
    return () => {
      active = false;
    };
  }, [service, accept]);

  useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
    update();
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);

  useEffect(() => {
    if (!access) return;
    let active = true;
    let reading = false;
    const refresh = async () => {
      if (!navigator.onLine || lock.current || reading) return;
      reading = true;
      try {
        const next = await service.getSnapshot(access);
        if (active) accept(next);
      } catch (error) {
        if (active) setError(liveCreateError(error, 'busy'));
      } finally {
        reading = false;
      }
    };
    const timer = window.setInterval(() => void refresh(), 2000);
    window.addEventListener('online', refresh);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener('online', refresh);
    };
  }, [access, service, accept]);

  async function command(
    action: 'create' | 'renew' | 'cancel',
  ): Promise<boolean> {
    if (lock.current) return false;
    if (!navigator.onLine) {
      setOffline(true);
      return false;
    }
    lock.current = true;
    setPending(true);
    setError(undefined);
    try {
      if (action === 'create') {
        key.current ??= crypto.randomUUID();
        const result = await service.createSession(key.current);
        setAccess(result.access);
        saveAccess(result.access);
        setSession(result.session);
      } else if (access) {
        accept(
          await (action === 'renew'
            ? service.regenerateInvite(access)
            : service.endCall(access)),
        );
        if (action === 'cancel') {
          setAccess(undefined);
          saveAccess();
          key.current = undefined;
        }
      }
      return true;
    } catch (error) {
      setError(
        liveCreateError(
          error,
          action === 'renew' ? 'invite_generation_failed' : 'creation_failed',
        ),
      );
      return false;
    } finally {
      lock.current = false;
      setPending(false);
    }
  }
  const updateDevice = useCallback(
    async (device: DeviceCheckUpdate) => {
      if (!access) throw new LiveTestCommandError('unauthorized');
      accept(await service.updateDevice(access, device));
    },
    [access, service, accept],
  );
  return {
    session,
    access,
    error: offline ? ('offline' as const) : error,
    pending,
    create: () => command('create'),
    renew: () => command('renew'),
    cancel: () => command('cancel'),
    updateDevice,
  };
}
