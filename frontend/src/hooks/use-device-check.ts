'use client';

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import type { MediaDeviceService } from '@/domain/media-device/service';
import {
  deviceCheckStatusKey,
  isMediaReady,
  toDeviceCheckUpdate,
  type DeviceCheckUpdate,
} from '@/domain/media-device/selectors';
import { createMediaDeviceService } from '@/infrastructure/media-device/composition-root';

export function useDeviceCheck(
  onUpdate: (device: DeviceCheckUpdate) => Promise<void>,
  provided?: MediaDeviceService,
) {
  const [service] = useState(() => provided ?? createMediaDeviceService());
  const subscribe = useCallback(
    (listener: () => void) => service.subscribe(listener),
    [service],
  );
  const read = useCallback(() => service.getSnapshot(), [service]);
  const snapshot = useSyncExternalStore(subscribe, read, read);
  const lifecycle = useRef<{ active: boolean } | undefined>(undefined);
  const queue = useRef<Promise<boolean>>(Promise.resolve(true));
  const requestedKey = useRef('');
  const [savedKey, setSavedKey] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);
  useEffect(() => {
    const lifetime = { active: true };
    lifecycle.current = lifetime;
    requestedKey.current = '';
    service.initialize();
    return () => {
      lifetime.active = false;
      service.dispose();
    };
  }, [service]);

  const save = useCallback(
    (device: DeviceCheckUpdate, force = false): Promise<boolean> => {
      const key = deviceCheckStatusKey(device);
      if (!force && requestedKey.current === key) return queue.current;
      requestedKey.current = key;
      const lifetime = lifecycle.current;
      const pending = queue.current.then(async () => {
        if (!lifetime?.active) return false;
        setSaving(true);
        setSaveError(false);
        try {
          await onUpdate(device);
          if (lifetime.active) setSavedKey(key);
          return true;
        } catch {
          if (lifetime.active) setSaveError(true);
          return false;
        } finally {
          if (lifetime.active) setSaving(false);
        }
      });
      queue.current = pending;
      return pending;
    },
    [onUpdate],
  );
  const update = toDeviceCheckUpdate(snapshot);
  useEffect(() => {
    if (snapshot.environment.network !== 'unknown') void save(update);
  }, [snapshot, update, save]);

  async function continueToLobby(onContinue: () => void) {
    if (!isMediaReady(service.getSnapshot())) return;
    const saved = await save(toDeviceCheckUpdate(service.getSnapshot()), true);
    if (saved && isMediaReady(service.getSnapshot())) {
      service.dispose();
      onContinue();
    }
  }
  return {
    snapshot,
    update,
    saving,
    saveError,
    saved: savedKey === deviceCheckStatusKey(update),
    requestMicrophone: () => service.requestMicrophone(),
    selectInput: (id: string) => service.selectInput(id),
    playOutput: () => service.playOutputCue(),
    confirmOutput: (heard: boolean) => service.confirmOutput(heard),
    retrySave: () => save(toDeviceCheckUpdate(service.getSnapshot()), true),
    continueToLobby,
  };
}
