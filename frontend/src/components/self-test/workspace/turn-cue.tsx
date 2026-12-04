import { Check, LoaderCircle, Mic, MicOff, Phone } from 'lucide-react';
import type { ContinuousCallPhase } from '@/hooks/use-continuous-call';
import { vi } from '@/i18n/vi';
import './turn-cue.css';

type TurnCueProps = {
  phase: ContinuousCallPhase;
  simulatorError?: string | null;
  micMuted?: boolean;
  connecting?: boolean;
  reconnecting?: boolean;
  completed?: boolean;
  /** The top bar owns announcements; the phone repeats this visually. */
  visualOnly?: boolean;
};

export function describeTurnCue({
  phase,
  simulatorError = null,
  micMuted = false,
  connecting = false,
  reconnecting = false,
  completed = false,
}: TurnCueProps) {
  const replying = phase === 'waiting-user' || phase === 'user-speaking';
  if (completed) return vi.selfTestLive.completed;
  if (connecting) return vi.selfTestLive.connecting;
  if (reconnecting) return vi.selfTestLive.reconnecting;
  if (replying && micMuted) return vi.selfTestLive.micMuted;
  switch (phase) {
    case 'idle':
      return vi.selfTestLive.ready;
    case 'starting':
      return vi.selfTestLive.starting;
    case 'waiting-user':
      return vi.selfTestLive.waitingUser;
    case 'user-speaking':
      return vi.selfTestLive.userSpeaking;
    case 'finished':
      return vi.selfTestLive.finished;
    case 'error':
      return vi.selfTestLive.error;
    case 'busy':
      return vi.selfTestLive.serverBusy;
    case 'generating':
      return vi.selfTestLive.generating;
    case 'simulator-error':
      return simulatorError &&
        ['transcript_changed', 'transcript_pending'].includes(simulatorError)
        ? vi.selfTestLive.transcriptPending
        : vi.selfTestLive.simulatorError;
    case 'stopping':
      return vi.selfTestLive.stopping;
    case 'stopped':
      return vi.selfTestLive.stopped;
    default:
      return vi.selfTestLive.callerSpeaking();
  }
}

export function TurnCue(props: TurnCueProps) {
  const { phase, connecting, reconnecting, completed, micMuted, visualOnly } =
    props;
  const replying = phase === 'waiting-user' || phase === 'user-speaking';
  const label = !visualOnly
    ? describeTurnCue(props)
    : replying && micMuted
      ? vi.selfTestLive.phoneMuted
      : phase === 'waiting-user'
        ? vi.selfTestLive.phoneYourTurn
        : phase === 'user-speaking'
          ? vi.selfTestLive.phoneListening
          : phase === 'idle'
            ? vi.selfTestLive.phoneReady
            : describeTurnCue(props);
  const state = completed
    ? 'completed'
    : replying && micMuted
      ? 'muted'
      : phase;
  const Icon =
    completed || phase === 'finished'
      ? Check
      : connecting ||
          reconnecting ||
          phase === 'starting' ||
          phase === 'stopping'
        ? LoaderCircle
        : replying && micMuted
          ? MicOff
          : replying
            ? Mic
            : Phone;
  return (
    <div
      className="ws-turn-cue"
      data-turn-state={state}
      role={visualOnly ? undefined : 'status'}
      aria-live={visualOnly ? undefined : 'polite'}
      aria-hidden={visualOnly || undefined}
    >
      <Icon size={21} aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}
