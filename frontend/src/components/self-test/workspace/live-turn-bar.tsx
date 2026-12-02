import { ArrowRight, LoaderCircle, Phone } from 'lucide-react';
import type { ContinuousCallPhase } from '@/hooks/use-continuous-call';
import { vi } from '@/i18n/vi';
import { Button } from '@/components/ui/button';
import { TurnCue } from './turn-cue';

export function LiveTurnBar({
  phase,
  connecting = false,
  micMuted = false,
  completed = false,
  callerTurn,
  totalTurns,
  disabled,
  onStart,
  onContinue,
  onFinish,
  onRetry,
  onToggleMic,
}: {
  phase: ContinuousCallPhase;
  connecting?: boolean;
  micMuted?: boolean;
  completed?: boolean;
  callerTurn: number;
  totalTurns: number;
  disabled: boolean;
  onStart: () => void;
  onContinue: () => void;
  onFinish: () => void;
  onRetry: () => void;
  onToggleMic?: () => void;
}) {
  const progress = totalTurns > 0 ? (callerTurn / totalTurns) * 100 : 0;
  const canContinue =
    !completed && ['waiting-user', 'user-speaking'].includes(phase);

  return (
    <section
      className="ws-live-turn-bar"
      aria-label={vi.selfTestLive.liveTestTitle}
      data-phase={phase}
    >
      <div className="ws-live-turn-copy">
        <div className="ws-live-turn-text">
          <strong>{vi.selfTestLive.liveTestTitle}</strong>
          <TurnCue
            phase={phase}
            micMuted={micMuted}
            connecting={connecting}
            completed={completed}
            callerTurn={callerTurn}
            totalTurns={totalTurns}
          />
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
      {!completed && connecting && (
        <Button disabled>
          <LoaderCircle
            size={17}
            className="ws-live-spinner"
            aria-hidden="true"
          />
          {vi.selfTestLive.connectingShort}
        </Button>
      )}
      {!completed && !connecting && phase === 'idle' && (
        <Button onClick={onStart} disabled={disabled}>
          <Phone size={17} aria-hidden="true" />
          {vi.selfTestLive.startTest}
        </Button>
      )}
      {!completed && phase === 'starting' && (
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
        <Button
          variant="outline"
          onClick={onToggleMic}
          disabled={disabled || !onToggleMic}
        >
          {micMuted
            ? vi.selfTestLive.enableReplyMic
            : vi.selfTestLive.pauseReplyMic}
        </Button>
      )}
      {canContinue && (
        <Button variant="outline" onClick={onContinue} disabled={disabled}>
          <ArrowRight size={17} aria-hidden="true" />
          {vi.selfTestLive.nextTurn}
        </Button>
      )}
      {!completed && phase === 'finished' && (
        <Button variant="destructive" onClick={onFinish}>
          {vi.selfTestLive.finishTest}
        </Button>
      )}
      {(completed || phase === 'error' || phase === 'stopped') && (
        <Button variant="outline" onClick={onRetry} disabled={disabled}>
          {completed ? vi.selfTestLive.replay : vi.workspace.retry}
        </Button>
      )}
    </section>
  );
}
