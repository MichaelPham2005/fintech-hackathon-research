import { Pause, Play, RotateCcw, SkipForward, Square } from 'lucide-react';
import type { SelfTestRun } from '@/domain/self-test/run';
import { selectCanPause, selectCanResume } from '@/domain/self-test/selectors';
import type { PlaybackAction } from '@/hooks/use-self-test-run';
import { Button } from '@/components/ui/button';
import { ExecutionModeBadge } from '@/components/feedback/execution-mode-badge';
import { vi } from '@/i18n/vi';

export function PlaybackController({
  run,
  disabled,
  pending,
  unavailable = false,
  onAction,
}: {
  run: SelfTestRun;
  disabled: boolean;
  pending: boolean;
  unavailable?: boolean;
  onAction: (action: PlaybackAction) => void;
}) {
  const pausable = selectCanPause(run),
    resumable = selectCanResume(run);
  const playable = run.status === 'ready' || pausable || resumable;
  const active = pausable || resumable;
  return (
    <section
      className="ws-playback"
      aria-label={vi.workspace.controls}
      aria-busy={pending}
    >
      <div className="ws-playback-state">
        <span
          className="ws-playback-dot"
          data-active={pausable}
          aria-hidden="true"
        />
        <div>
          <strong>
            {pending ? vi.workspace.busy : vi.workspace.status[run.status]}
          </strong>
          <p>{vi.workspace.refreshNotice}</p>
        </div>
        <ExecutionModeBadge mode={run.mode} />
      </div>
      <div className="ws-playback-buttons">
        <Button
          variant="outline"
          onClick={() => onAction('reset')}
          disabled={disabled}
        >
          <RotateCcw size={16} aria-hidden="true" />
          {vi.workspace.reset}
        </Button>
        <Button
          onClick={() =>
            onAction(pausable ? 'pause' : resumable ? 'resume' : 'play')
          }
          disabled={disabled || unavailable || !playable}
        >
          {pausable ? (
            <Pause size={17} aria-hidden="true" />
          ) : (
            <Play size={17} aria-hidden="true" />
          )}
          {pausable
            ? vi.workspace.pause
            : resumable
              ? vi.workspace.resume
              : vi.workspace.play}
        </Button>
        <Button
          variant="outline"
          onClick={() => onAction('step')}
          disabled={disabled || unavailable || !playable}
        >
          <SkipForward size={17} aria-hidden="true" />
          {vi.workspace.step}
        </Button>
        <Button
          variant="ghost"
          onClick={() => onAction('stop_protection')}
          disabled={disabled || !active || !!run.protectionStoppedAt}
        >
          <Square size={15} aria-hidden="true" />
          {vi.warning.stop}
        </Button>
        <Button
          variant="ghost"
          disabled={
            disabled || ['completed', 'stopped', 'failed'].includes(run.status)
          }
          onClick={() => onAction('end_and_verify')}
        >
          {vi.workspace.end}
        </Button>
      </div>
    </section>
  );
}
