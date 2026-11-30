'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  LiveTestCommandError,
  type LiveTestJoinService,
  type ParticipantAccess,
} from '@/domain/live-test/service';
import type {
  LiveInviteSummary,
  LiveJoinedSummary,
  LiveJoinError,
} from '@/domain/live-test/join';
import { supportsLiveJoin } from '@/infrastructure/live-test/join-environment';
import type { DeviceCheckUpdate } from '@/domain/media-device/selectors';

interface SavedJoin {
  key: string;
  access?: ParticipantAccess;
}
function storageKey(token: string) {
  return 'callshield.live.guest.' + token;
}
function readJoin(token: string): SavedJoin | undefined {
  try {
    const value: SavedJoin = JSON.parse(
      sessionStorage.getItem(storageKey(token)) ?? 'null',
    );
    if (!value || typeof value.key !== 'string' || !value.key) return;
    if (
      value.access &&
      ![
        value.access.sessionId,
        value.access.participantId,
        value.access.accessToken,
      ].every((item) => typeof item === 'string' && !!item)
    )
      return;
    return value;
  } catch {
    return;
  }
}
function saveJoin(token: string, saved?: SavedJoin) {
  try {
    if (saved) sessionStorage.setItem(storageKey(token), JSON.stringify(saved));
    else sessionStorage.removeItem(storageKey(token));
  } catch {
    /* Retry remains idempotent in memory when tab storage is unavailable. */
  }
}
export function toLiveJoinError(error: unknown): LiveJoinError {
  if (!(error instanceof LiveTestCommandError)) return 'busy';
  switch (error.code) {
    case 'invite_expired':
    case 'invite_redeemed':
    case 'room_full':
    case 'invalid_invite':
    case 'session_cancelled':
    case 'busy':
    case 'unsupported_environment':
    case 'offline':
      return error.code;
    case 'capacity_unavailable':
      return 'room_full';
    case 'session_ended':
      return 'session_cancelled';
    case 'not_found':
    case 'unauthorized':
    case 'invite_unavailable':
      return 'invalid_invite';
    default:
      return 'busy';
  }
}

export function useLiveTestJoin(
  token: string,
  service: LiveTestJoinService,
  supported = supportsLiveJoin,
) {
  const [summary, setSummary] = useState<
    LiveInviteSummary | LiveJoinedSummary
  >();
  const [joined, setJoined] = useState(false);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<LiveJoinError>();
  const access = useRef<ParticipantAccess | undefined>(undefined);
  const key = useRef<string | undefined>(undefined);
  const lock = useRef(false);
  const generation = useRef(0);
  const currentToken = useRef(token);

  const acceptJoined = useCallback(
    (next: LiveJoinedSummary, credentials: ParticipantAccess) => {
      if (['ended', 'failed'].includes(next.callState)) {
        setError('session_cancelled');
        return;
      }
      if (next.presence === 'left') {
        setError('invite_redeemed');
        return;
      }
      access.current = credentials;
      setSummary(next);
      setJoined(true);
      setError(undefined);
    },
    [],
  );

  const load = useCallback(async () => {
    if (lock.current) return;
    if (currentToken.current !== token) {
      currentToken.current = token;
      key.current = undefined;
      access.current = undefined;
      setSummary(undefined);
      setJoined(false);
    }
    const request = ++generation.current;
    if (!navigator.onLine) {
      setLoading(false);
      setError('offline');
      return;
    }
    if (!supported()) {
      setLoading(false);
      setError('unsupported_environment');
      return;
    }
    setLoading(true);
    setError(undefined);
    const saved = readJoin(token);
    key.current = saved?.key ?? key.current;
    access.current = saved?.access ?? access.current;
    const actor = access.current;
    try {
      if (actor) {
        const next = await service.getSnapshot(actor);
        if (request === generation.current) acceptJoined(next, actor);
      } else {
        try {
          const next = await service.validateInvite(token);
          if (request === generation.current) {
            setSummary(next);
            setJoined(false);
          }
        } catch (error) {
          // Only a previous explicit join attempt may recover a redeemed invitation.
          if (toLiveJoinError(error) !== 'invite_redeemed' || !key.current)
            throw error;
          const recovered = await service.joinSession(token, key.current);
          saveJoin(token, { key: key.current, access: recovered.access });
          if (request === generation.current)
            acceptJoined(recovered.summary, recovered.access);
        }
      }
    } catch (error) {
      if (request === generation.current) setError(toLiveJoinError(error));
    } finally {
      if (request === generation.current) setLoading(false);
    }
  }, [token, service, supported, acceptJoined]);

  useEffect(() => {
    void Promise.resolve().then(load);
    const invalidate = () => {
      generation.current++;
    };
    const online = () => void load();
    const offline = () => {
      invalidate();
      setLoading(false);
      setError('offline');
    };
    window.addEventListener('online', online);
    window.addEventListener('offline', offline);
    return () => {
      invalidate();
      window.removeEventListener('online', online);
      window.removeEventListener('offline', offline);
    };
  }, [load]);

  useEffect(() => {
    if (!summary) return;
    let active = true;
    let reading = false;
    const refresh = async () => {
      if (lock.current || reading || !navigator.onLine) return;
      reading = true;
      const actor = access.current;
      const request = generation.current;
      try {
        if (joined && actor) {
          const next = await service.getSnapshot(actor);
          if (active && request === generation.current)
            acceptJoined(next, actor);
        } else {
          const next = await service.validateInvite(token);
          if (active && request === generation.current) {
            setSummary(next);
            setError(undefined);
          }
        }
      } catch (error) {
        if (active && request === generation.current)
          setError(toLiveJoinError(error));
      } finally {
        reading = false;
      }
    };
    const timer = window.setInterval(() => void refresh(), 2000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [summary, joined, token, service, acceptJoined]);

  async function check() {
    if (lock.current) return;
    if (!navigator.onLine) {
      setError('offline');
      return;
    }
    if (!supported()) {
      setError('unsupported_environment');
      return;
    }
    lock.current = true;
    const request = ++generation.current;
    setPending(true);
    setError(undefined);
    try {
      key.current ??= crypto.randomUUID();
      saveJoin(token, { key: key.current, access: access.current });
      const result = await service.joinSession(token, key.current);
      saveJoin(token, { key: key.current, access: result.access });
      if (request === generation.current)
        acceptJoined(result.summary, result.access);
    } catch (error) {
      if (request === generation.current) setError(toLiveJoinError(error));
    } finally {
      lock.current = false;
      setPending(false);
    }
  }
  async function leave(): Promise<boolean> {
    if (lock.current) return false;
    if (!access.current) return true;
    if (!navigator.onLine) {
      setError('offline');
      return false;
    }
    lock.current = true;
    generation.current++;
    setPending(true);
    try {
      await service.leaveSession(access.current);
      saveJoin(token);
      access.current = undefined;
      setJoined(false);
      return true;
    } catch (error) {
      setError(toLiveJoinError(error));
      return false;
    } finally {
      lock.current = false;
      setPending(false);
    }
  }
  const updateDevice = useCallback(
    async (device: DeviceCheckUpdate) => {
      if (!access.current) throw new LiveTestCommandError('unauthorized');
      const actor = access.current;
      acceptJoined(await service.updateDevice(actor, device), actor);
    },
    [service, acceptJoined],
  );
  return {
    summary,
    joined,
    loading,
    pending,
    error,
    retry: load,
    check,
    leave,
    updateDevice,
  };
}
