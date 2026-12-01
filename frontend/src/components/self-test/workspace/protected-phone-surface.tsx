import type { ReactNode } from 'react';
import {
  BatteryFull,
  ChevronLeft,
  MicOff,
  PhoneOff,
  Signal,
  UserRound,
  VolumeX,
  Wifi,
  Quote,
} from 'lucide-react';
import type { ScenarioDefinition } from '@/domain/self-test/scenario';
import type { SelfTestRun } from '@/domain/self-test/run';
import {
  selectCanPause,
  selectTranscriptProgressMs,
  selectValidatedObservations,
} from '@/domain/self-test/selectors';
import { formatDuration } from '@/lib/format-duration';
import { vi } from '@/i18n/vi';
import { PolicyDecisionCard } from './ai-panels';

const amplitudes = [
  5, 12, 8, 22, 31, 18, 42, 56, 34, 24, 14, 27, 18, 10, 24, 39, 58, 70, 46, 26,
  19, 29, 17, 22, 30, 14, 8, 24, 38, 45, 33, 21, 14, 9, 18, 12, 6,
];
export function CallWaveform({ run }: { run?: SelfTestRun }) {
  return (
    <div
      className="ws-waveform"
      data-active={!!run && selectCanPause(run)}
      role="img"
      aria-label={vi.workspace.activity}
    >
      {amplitudes.map((height, index) => (
        <span
          key={index}
          style={{ height, animationDelay: (index % 7) * -0.15 + 's' }}
        />
      ))}
    </div>
  );
}
export function PhoneFrame({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="ws-phone-frame">
      <div className="ws-phone-screen">
        <div className="ws-phone-notch" aria-hidden="true" />
        <div className="ws-phone-system" aria-hidden="true">
          <span>{vi.workspace.phoneTime}</span>
          <span className="flex gap-1">
            <Signal size={13} />
            <Wifi size={13} />
            <BatteryFull size={17} />
          </span>
        </div>
        <div className="ws-phone-toolbar">
          <ChevronLeft size={19} aria-hidden="true" />
          <span>{title}</span>
          <span className="ws-phone-live" aria-hidden="true" />
        </div>
        {children}
        <div className="ws-home-indicator" aria-hidden="true" />
      </div>
    </div>
  );
}
export function ProtectedPhoneSurface({
  run,
  scenario,
  onEvidence,
  onStop,
  disabled,
  onWarning,
}: {
  run: SelfTestRun;
  scenario: ScenarioDefinition;
  onEvidence: () => void;
  onStop: () => void;
  disabled: boolean;
  onWarning?: () => void;
}) {
  const observation = selectValidatedObservations(run).at(-1);
  const terminal = ['stopped', 'completed', 'failed'].includes(run.status);
  return (
    <section className="ws-phone-column" aria-label={vi.workspace.call}>
      <PhoneFrame title={vi.workspace.call}>
        <div className="ws-caller-avatar">
          <UserRound size={46} strokeWidth={1.5} aria-hidden="true" />
        </div>
        <h2 className="ws-phone-title">{scenario.titleVi}</h2>
        <p className="ws-caller-notice">{vi.workspace.callerNotice}</p>
        <p className="ws-phone-time" aria-label={vi.workspace.progress}>
          {formatDuration(selectTranscriptProgressMs(run))}
          {run.mode === 'ui_simulation' && (
            <span>
              {vi.workspace.durationSeparator +
                formatDuration(scenario.fixtureDurationMs ?? 0)}
            </span>
          )}
        </p>
        <CallWaveform run={run} />
        {observation && (
          <p className="ws-passive-cue">
            <Quote size={16} aria-hidden="true" />
            {observation.labelVi}
          </p>
        )}
        <PolicyDecisionCard
          run={run}
          compact
          onEvidence={onEvidence}
          onDetails={onWarning}
        />
        <div className="ws-call-controls">
          <button disabled aria-label={vi.workspace.audioUnavailable}>
            <VolumeX size={19} aria-hidden="true" />
          </button>
          <button
            className="ws-hangup"
            onClick={onStop}
            disabled={disabled || terminal}
            aria-label={vi.workspace.end}
          >
            <PhoneOff size={22} aria-hidden="true" />
          </button>
          {run.mode === 'ui_simulation' && (
            <button disabled aria-label={vi.workspace.micUnavailable}>
              <MicOff size={19} aria-hidden="true" />
            </button>
          )}
        </div>
        <p className="mb-4 text-center text-caption text-muted-foreground">
          {run.mode === 'replay_real_pipeline'
            ? run.transcript
                .filter((u) => u.speakerId === 'REMOTE_PARTICIPANT')
                .at(-1)?.text
            : vi.workspace.audioUnavailable +
              vi.workspace.separator +
              vi.workspace.micUnavailable}
        </p>
      </PhoneFrame>
    </section>
  );
}
