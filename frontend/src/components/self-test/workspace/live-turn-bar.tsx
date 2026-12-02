import { ArrowRight, Check, LoaderCircle, Mic, Phone } from 'lucide-react';
import type { ContinuousCallPhase } from '@/hooks/use-continuous-call';
import { vi } from '@/i18n/vi';
import { Button } from '@/components/ui/button';

export function LiveTurnBar({
  phase,
  connecting = false,
  reconnecting = false,
  callerTurn,
  totalTurns,
  disabled,
  onStart,
  onContinue,
  onFinish,
  onRetry,
}: {
  phase: ContinuousCallPhase;
  connecting?: boolean;
  reconnecting?: boolean;
  callerTurn: number;
  totalTurns: number;
  disabled: boolean;
  onStart: () => void;
  onContinue: () => void;
  onFinish: () => void;
  onRetry: () => void;
}) {
  const status = connecting
    ? vi.selfTestLive.connecting
    : reconnecting
      ? vi.selfTestLive.reconnecting
      : phase === 'busy'
        ? vi.selfTestLive.serverBusy
        : phase === 'idle'
          ? vi.selfTestLive.ready
          : phase === 'starting'
            ? vi.selfTestLive.starting
            : phase === 'waiting-user'
              ? vi.selfTestLive.waitingUser
              : phase === 'user-speaking'
                ? vi.selfTestLive.userSpeaking
                : phase === 'finished'
                  ? vi.selfTestLive.finished
                  : phase === 'error'
                    ? vi.selfTestLive.error
                    : phase === 'stopping'
                      ? vi.selfTestLive.stopping
                      : phase === 'stopped'
                        ? vi.selfTestLive.stopped
                        : vi.selfTestLive.callerSpeaking(
                            callerTurn,
                            totalTurns,
                          );
  const progress = totalTurns > 0 ? (callerTurn / totalTurns) * 100 : 0;
  const canContinue = ['waiting-user', 'user-speaking'].includes(phase);

  return (
    <section
      className="ws-live-turn-bar"
      aria-label={vi.selfTestLive.liveTestTitle}
      aria-live="polite"
      data-phase={phase}
    >
      <div className="ws-live-turn-copy">
        <div className="ws-live-turn-icon" aria-hidden="true">
          {connecting || phase === 'starting' || phase === 'stopping' ? (
            <LoaderCircle size={20} className="ws-live-spinner" />
          ) : phase === 'user-speaking' ? (
            <Mic size={20} />
          ) : phase === 'finished' ? (
            <Check size={20} />
          ) : (
            <Phone size={20} />
          )}
        </div>
        <div className="ws-live-turn-text">
          <strong>{vi.selfTestLive.liveTestTitle}</strong>
          <p>{status}</p>
          <div
            className="ws-live-turn-progress"
            role="progressbar"
            aria-label={vi.selfTestLive.turnProgress}
            aria-valuemin={0}
            aria-valuemax={totalTurns}
            aria-valuenow={callerTurn}
          >
            <span style={{ width: progress + '%' }} />
          </div>
          <span className="ws-live-turn-count">
            {vi.selfTestLive.turnCount(callerTurn, totalTurns)}
          </span>
        </div>
      </div>
      {connecting && (
        <Button disabled>
          <LoaderCircle
            size={17}
            className="ws-live-spinner"
            aria-hidden="true"
          />
          {vi.selfTestLive.connectingShort}
        </Button>
      )}
      {!connecting && phase === 'idle' && (
        <Button onClick={onStart} disabled={disabled}>
          <Phone size={17} aria-hidden="true" />
          {vi.selfTestLive.startTest}
        </Button>
      )}
      {phase === 'starting' && (
        <Button disabled>
          <LoaderCircle
            size={17}
            className="ws-live-spinner"
            aria-hidden="true"
          />
          {vi.selfTestLive.startingShort}
        </Button>
      )}
      {canContinue && (
        <Button variant="outline" onClick={onContinue} disabled={disabled}>
          <ArrowRight size={17} aria-hidden="true" />
          {vi.selfTestLive.nextTurn}
        </Button>
      )}
      {phase === 'finished' && (
        <Button variant="destructive" onClick={onFinish}>
          {vi.selfTestLive.finishTest}
        </Button>
      )}
      {['error', 'stopped', 'busy'].includes(phase) && (
        <Button variant="outline" onClick={onRetry} disabled={disabled}>
          {vi.workspace.retry}
        </Button>
      )}
    </section>
  );
}
