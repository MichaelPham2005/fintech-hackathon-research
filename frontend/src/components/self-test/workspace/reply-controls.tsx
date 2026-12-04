'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { vi } from '@/i18n/vi';
import { startReplyMicrophone } from '@/infrastructure/self-test/reply-microphone';

type Recording = Awaited<ReturnType<typeof startReplyMicrophone>>;
export function ReplyControls({
  disabled,
  ready,
  canAdvance,
  onAdvance,
  onText,
  onAudio,
  onFinish,
  onPurge,
}: {
  disabled: boolean;
  ready: boolean;
  canAdvance: boolean;
  onAdvance: () => void;
  onText: (text: string) => Promise<boolean>;
  onAudio: (pcm: Uint8Array<ArrayBuffer>, id: string) => Promise<void>;
  onFinish: () => void;
  onPurge: () => Promise<void>;
}) {
  const [draft, setDraft] = useState('');
  const [phase, setPhase] = useState<
    'idle' | 'permission' | 'recording' | 'sending'
  >('idle');
  const [message, setMessage] = useState('');
  const [purging, setPurging] = useState(false);
  const [canRetryAudio, setCanRetryAudio] = useState(false);
  if ((disabled || !ready) && (phase !== 'idle' || canRetryAudio)) {
    setPhase('idle');
    setCanRetryAudio(false);
  }
  const pendingAudio = useRef<{
    pcm: Uint8Array<ArrayBuffer>;
    id: string;
    sending: boolean;
  } | null>(null);
  const capture = useRef<Recording | null>(null);
  const generation = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const held = useRef(false);
  const discardAudio = useCallback(() => {
    pendingAudio.current?.pcm.fill(0);
    pendingAudio.current = null;
  }, []);
  const cancel = useCallback(() => {
    generation.current++;
    held.current = false;
    clearTimeout(timer.current);
    capture.current?.cancel();
    capture.current = null;
    discardAudio();
  }, [discardAudio]);
  useEffect(() => {
    const abandon = () => {
      cancel();
      setPhase('idle');
      setCanRetryAudio(false);
    };
    window.addEventListener('blur', abandon);
    function visibility() {
      if (document.hidden) abandon();
    }
    document.addEventListener('visibilitychange', visibility);
    return () => {
      window.removeEventListener('blur', abandon);
      document.removeEventListener('visibilitychange', visibility);
      cancel();
    };
  }, [cancel]);
  useEffect(() => {
    if (disabled || !ready) {
      cancel();
    }
  }, [disabled, ready, cancel]);
  async function begin() {
    if (disabled || !ready || held.current || phase === 'sending' || purging)
      return;
    held.current = true;
    discardAudio();
    setCanRetryAudio(false);
    const version = ++generation.current;
    setPhase('permission');
    setMessage('');
    try {
      const mic = await startReplyMicrophone();
      if (version !== generation.current) {
        mic.cancel();
        return;
      }
      capture.current = mic;
      setPhase('recording');
      timer.current = setTimeout(() => void release(), 20_000);
    } catch {
      if (version === generation.current) {
        held.current = false;
        setPhase('idle');
        setMessage(vi.selfTestBackend.micFailed);
      }
    }
  }
  async function release() {
    if (!held.current) return;
    held.current = false;
    const version = ++generation.current;
    clearTimeout(timer.current);
    const mic = capture.current;
    capture.current = null;
    if (!mic) {
      setPhase('idle');
      return;
    }
    setPhase('sending');
    try {
      const pcm = await mic.finish();
      if (version !== generation.current || pcm.byteLength === 0) {
        pcm.fill(0);
        return;
      }
      pendingAudio.current = { pcm, id: crypto.randomUUID(), sending: false };
      await sendRecording(version);
    } catch {
      if (version === generation.current)
        setMessage(vi.selfTestBackend.sttFailed);
    } finally {
      if (version === generation.current) setPhase('idle');
    }
  }
  async function sendRecording(version: number) {
    const recording = pendingAudio.current;
    if (!recording || recording.sending || disabled || !ready) return;
    recording.sending = true;
    setPhase('sending');
    setMessage('');
    try {
      await onAudio(recording.pcm, recording.id);
      if (version === generation.current) {
        discardAudio();
        setCanRetryAudio(false);
      }
    } catch {
      if (version === generation.current) {
        setCanRetryAudio(true);
        setMessage(vi.selfTestBackend.sttFailed);
      }
    } finally {
      recording.sending = false;
      if (version === generation.current) setPhase('idle');
    }
  }
  const busy = disabled || !ready || phase !== 'idle' || purging;
  return (
    <section
      className="ws-card space-y-4"
      aria-label={vi.selfTestBackend.controls}
    >
      {!ready && <p role="status">{vi.selfTestBackend.connecting}</p>}
      <Button onClick={onAdvance} disabled={busy || !canAdvance}>
        {vi.selfTestBackend.advance}
      </Button>
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={async (event) => {
          event.preventDefault();
          if (!busy && draft.trim() && (await onText(draft.trim()))) {
            setDraft('');
            discardAudio();
            setCanRetryAudio(false);
            setMessage('');
          }
        }}
      >
        <label className="flex min-w-52 flex-1 flex-col gap-1">
          {vi.selfTestBackend.reply}
          <input
            className="rounded-md border bg-background p-2"
            value={draft}
            maxLength={1000}
            disabled={busy}
            onChange={(event) => setDraft(event.target.value)}
          />
        </label>
        <Button type="submit" disabled={busy || !draft.trim()}>
          {vi.selfTestBackend.submit}
        </Button>
      </form>
      <p>{vi.selfTestBackend.micNotice}</p>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          className="touch-none select-none"
          disabled={disabled || !ready || phase === 'sending' || purging}
          onPointerDown={(event) => {
            if (event.button !== 0 || !event.isPrimary) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            void begin();
          }}
          onPointerUp={() => void release()}
          onPointerCancel={() => {
            cancel();
            setPhase('idle');
          }}
          onKeyDown={(event) => {
            if (event.key === ' ' || event.key === 'Enter') {
              event.preventDefault();
              if (!event.repeat) void begin();
            }
          }}
          onKeyUp={(event) => {
            if (event.key === ' ' || event.key === 'Enter') {
              event.preventDefault();
              void release();
            }
          }}
        >
          {phase === 'permission'
            ? vi.selfTestBackend.permission
            : phase === 'recording'
              ? vi.selfTestBackend.recording
              : phase === 'sending'
                ? vi.selfTestBackend.sending
                : vi.selfTestBackend.hold}
        </Button>
        {canRetryAudio && (
          <Button
            variant="outline"
            disabled={busy}
            onClick={() => void sendRecording(generation.current)}
          >
            {vi.selfTestBackend.retryAudio}
          </Button>
        )}
        <Button
          variant="outline"
          disabled={busy}
          onClick={() => {
            cancel();
            setCanRetryAudio(false);
            onFinish();
          }}
        >
          {vi.selfTestBackend.finish}
        </Button>
        <Button
          variant="ghost"
          disabled={purging}
          onClick={async () => {
            cancel();
            setCanRetryAudio(false);
            setPhase('idle');
            setPurging(true);
            try {
              await onPurge();
            } catch {
              setMessage(vi.selfTestBackend.purgeFailed);
              setPurging(false);
            }
          }}
        >
          {vi.selfTestBackend.purge}
        </Button>
      </div>
      {message && <p role="status">{message}</p>}
    </section>
  );
}
