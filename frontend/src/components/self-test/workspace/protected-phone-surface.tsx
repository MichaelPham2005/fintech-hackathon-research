'use client';
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  BatteryFull,
  ChevronLeft,
  Mic,
  MicOff,
  Phone,
  Signal,
  UserRound,
  Volume2,
  VolumeX,
  Wifi,
  Quote,
} from 'lucide-react';
import type { ScenarioDefinition } from '@/domain/self-test/scenario';
import type { SelfTestRun, UserAction } from '@/domain/self-test/run';
import {
  selectCanPause,
  selectTranscriptProgressMs,
  selectValidatedObservations,
} from '@/domain/self-test/selectors';
import { formatDuration } from '@/lib/format-duration';
import { vi } from '@/i18n/vi';
import { PolicyDecisionCard } from './ai-panels';
import { PhoneCallReport, PhoneWarningReport } from './phone-report';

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
  onBack,
  liveIndicator = true,
}: {
  title: string;
  children: ReactNode;
  onBack?: () => void;
  liveIndicator?: boolean;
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
          {onBack ? (
            <button
              type="button"
              onClick={onBack}
              aria-label={vi.warning.returnToCall}
            >
              <ChevronLeft size={19} aria-hidden="true" />
            </button>
          ) : (
            <ChevronLeft size={19} aria-hidden="true" />
          )}
          <span>{title}</span>
          <span
            className="ws-phone-live"
            aria-hidden="true"
            style={
              liveIndicator
                ? undefined
                : { background: 'var(--muted-foreground)', opacity: 0.4 }
            }
          />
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
  onStop,
  onStart,
  disabled,
  onWarning,
  warningOpen,
  onCloseWarning,
  onAction,
  pending,
  actionError,
  onRestart,
  liveControls,
}: {
  run: SelfTestRun;
  scenario: ScenarioDefinition;
  onStop: () => void;
  onStart: () => void;
  disabled: boolean;
  onWarning: () => void;
  warningOpen: boolean;
  onCloseWarning: () => void;
  onAction: (action: UserAction) => Promise<boolean>;
  pending: boolean;
  actionError: boolean;
  onRestart: () => void;
  liveControls?: {
    phase: string;
    busy: boolean;
    micMuted: boolean;
    speakerMuted: boolean;
    toggleMic: () => void;
    toggleSpeaker: () => void;
    status: string;
    degraded: boolean;
  };
}) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (liveControls?.phase !== 'running') return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [liveControls?.phase]);
  const liveElapsed = run.startedAt
    ? Math.max(0, now - Date.parse(run.startedAt))
    : 0;
  const observation = selectValidatedObservations(run).at(-1);
  const terminal = ['stopped', 'completed', 'failed'].includes(run.status);
  const view = terminal ? 'result' : warningOpen ? 'warning' : 'call';
  const body = useRef<HTMLDivElement>(null);
  const previousView = useRef(view);
  const opener = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    if (previousView.current === view) return;
    if (view !== 'call') {
      if (previousView.current === 'call')
        opener.current =
          document.activeElement instanceof HTMLElement &&
          document.activeElement !== document.body
            ? document.activeElement
            : null;
      body.current?.scrollTo?.({ top: 0 });
      body.current
        ?.querySelector<HTMLElement>('h2')
        ?.focus({ preventScroll: true });
    } else {
      const target =
        opener.current?.isConnected && !opener.current.matches(':disabled')
          ? opener.current
          : body.current?.querySelector<HTMLElement>('.ws-phone-alert button');
      target?.focus({ preventScroll: true });
    }
    previousView.current = view;
  }, [view]);
  return (
    <section className="ws-phone-column" aria-label={vi.workspace.call}>
      <PhoneFrame
        liveIndicator={
          !liveControls ||
          (liveControls.phase === 'running' && !liveControls.degraded)
        }
        title={
          view === 'result'
            ? vi.result.phoneTitle
            : view === 'warning'
              ? vi.warning.reportTitle
              : vi.workspace.call
        }
        onBack={view === 'warning' ? onCloseWarning : undefined}
      >
        <div className="ws-phone-content" ref={body}>
          {view === 'result' ? (
            <PhoneCallReport run={run} actionError={actionError} />
          ) : view === 'warning' ? (
            <PhoneWarningReport
              key={run.policyDecisions.at(-1)?.id}
              run={run}
              onClose={onCloseWarning}
              onAction={onAction}
              pending={pending}
              actionError={actionError}
            />
          ) : (
            <>
              <div className="ws-caller-avatar">
                <UserRound size={46} strokeWidth={1.5} aria-hidden="true" />
              </div>
              <h2 className="ws-phone-title">{scenario.titleVi}</h2>
              <p className="ws-caller-notice">{vi.workspace.callerNotice}</p>
              <p className="ws-phone-time" aria-label={vi.workspace.progress}>
                {formatDuration(
                  liveControls ? liveElapsed : selectTranscriptProgressMs(run),
                )}
                <span>
                  {vi.workspace.durationSeparator +
                    formatDuration(
                      liveControls ? 180000 : (scenario.fixtureDurationMs ?? 0),
                    )}
                </span>
              </p>
              <CallWaveform
                run={
                  liveControls &&
                  (liveControls.phase !== 'running' || liveControls.degraded)
                    ? undefined
                    : run
                }
              />
              {liveControls && (
                <p
                  className="ws-passive-cue"
                  role={liveControls.degraded ? 'alert' : 'status'}
                >
                  {liveControls.status}
                </p>
              )}
              {observation && (
                <p className="ws-passive-cue">
                  <Quote size={16} aria-hidden="true" />
                  {observation.labelVi}
                </p>
              )}
              <PolicyDecisionCard run={run} compact onDetails={onWarning} />
            </>
          )}
        </div>
        {view !== 'warning' && (
          <div className="ws-call-footer">
            <div className="ws-call-controls">
              <button
                disabled={!liveControls || liveControls.phase !== 'running'}
                onClick={liveControls?.toggleSpeaker}
                aria-pressed={liveControls?.speakerMuted}
                aria-label={
                  liveControls
                    ? liveControls.speakerMuted
                      ? vi.selfTestLive.unmuteSpeaker
                      : vi.selfTestLive.muteSpeaker
                    : vi.workspace.audioUnavailable
                }
              >
                {liveControls && !liveControls.speakerMuted ? (
                  <Volume2 size={19} aria-hidden="true" />
                ) : (
                  <VolumeX size={19} aria-hidden="true" />
                )}
              </button>
              <button
                className="ws-hangup"
                onClick={
                  terminal
                    ? onRestart
                    : (
                          liveControls
                            ? !liveControls.busy
                            : run.status === 'ready'
                        )
                      ? onStart
                      : onStop
                }
                disabled={
                  disabled && !(liveControls?.phase === 'starting' && !terminal)
                }
                aria-label={
                  terminal
                    ? vi.workspace.restartCall
                    : (
                          liveControls
                            ? !liveControls.busy
                            : run.status === 'ready'
                        )
                      ? vi.workspace.startCall
                      : vi.workspace.end
                }
              >
                <Phone size={22} aria-hidden="true" />
              </button>
              <button
                disabled={!liveControls || liveControls.phase !== 'running'}
                onClick={liveControls?.toggleMic}
                aria-pressed={liveControls?.micMuted}
                aria-label={
                  liveControls
                    ? liveControls.micMuted
                      ? vi.selfTestLive.unmuteMic
                      : vi.selfTestLive.muteMic
                    : vi.workspace.micUnavailable
                }
              >
                {liveControls && !liveControls.micMuted ? (
                  <Mic size={19} aria-hidden="true" />
                ) : (
                  <MicOff size={19} aria-hidden="true" />
                )}
              </button>
            </div>
            <p className="text-center text-caption text-muted-foreground">
              {terminal
                ? vi.workspace.restartCall
                : liveControls
                  ? vi.selfTestLive.notice
                  : vi.workspace.audioUnavailable +
                    vi.workspace.separator +
                    vi.workspace.micUnavailable}
            </p>
          </div>
        )}
      </PhoneFrame>
    </section>
  );
}
