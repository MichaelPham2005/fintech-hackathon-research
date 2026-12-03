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
  X,
  ShieldAlert,
} from 'lucide-react';
import type { ScenarioDefinition } from '@/domain/self-test/scenario';
import type { SelfTestRun, UserAction } from '@/domain/self-test/run';
import {
  selectCanPause,
  selectActivePolicy,
  selectTranscriptProgressMs,
} from '@/domain/self-test/selectors';
import { formatDuration } from '@/lib/format-duration';
import { vi } from '@/i18n/vi';
import { ProtectionStatus } from './protection-status';
import { Button } from '@/components/ui/button';
import {
  PhoneCallReport,
  PhoneWarningReport,
  PhoneWarningActions,
} from './phone-report';
import { TurnCue } from './turn-cue';
import './phone-zero-scroll.css';
import type { ContinuousCallPhase } from '@/hooks/use-continuous-call';
import { CONVERSATION_DURATION_MS } from '@/domain/self-test/conversation';
import { ActionGuidance } from './action-guidance';

function phoneClock() {
  return new Intl.DateTimeFormat('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: 'Asia/Ho_Chi_Minh',
  }).format(new Date());
}

const amplitudes = [
  5, 12, 8, 22, 31, 18, 42, 56, 34, 24, 14, 27, 18, 10, 24, 39, 58, 70, 46, 26,
  19, 29, 17, 22, 30, 14, 8, 24, 38, 45, 33, 21, 14, 9, 18, 12, 6,
];
export function CallWaveform({
  run,
  active,
}: {
  run?: SelfTestRun;
  active?: boolean;
}) {
  return (
    <div
      className="ws-waveform"
      data-active={active ?? (!!run && selectCanPause(run))}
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
  shaking = false,
}: {
  title: string;
  children: ReactNode;
  onBack?: () => void;
  liveIndicator?: boolean;
  shaking?: boolean;
}) {
  const [clock, setClock] = useState('');
  useEffect(() => {
    const update = () => setClock(phoneClock());
    update();
    const timer = setInterval(update, 30_000);
    return () => clearInterval(timer);
  }, []);
  return (
    <div className="ws-phone-frame" data-shaking={shaking}>
      <div className="ws-phone-screen">
        <div className="ws-phone-notch" aria-hidden="true" />
        <div className="ws-phone-system" aria-hidden="true">
          <span>{clock || '--:--'}</span>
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
  loading = false,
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
  loading?: boolean;
  liveControls?: {
    phase: ContinuousCallPhase;
    simulatorError?: string | null;
    busy: boolean;
    micMuted: boolean;
    speakerMuted: boolean;
    toggleMic: () => void;
    toggleSpeaker: () => void;
    continueTurn: () => void;
    elapsedStartedAtMs: number | null;
    status: string;
    degraded: boolean;
  };
}) {
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (!liveControls?.elapsedStartedAtMs) return;
    const update = () => setNow(performance.now());
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [liveControls?.elapsedStartedAtMs]);
  const liveElapsed =
    liveControls?.elapsedStartedAtMs && now > 0
      ? Math.max(0, now - liveControls.elapsedStartedAtMs)
      : 0;
  const [minimizedPolicyId, setMinimizedPolicyId] = useState<string>();
  const policy = selectActivePolicy(run);
  const policyId = policy?.id;
  const policyLevel = policy?.level;
  const [shake, setShake] = useState(false);
  const previousAlert = useRef(policyId);
  useEffect(() => {
    if (
      !policyId ||
      !['warning', 'critical'].includes(policyLevel ?? '') ||
      policyId === previousAlert.current
    ) {
      previousAlert.current = policyId;
      return;
    }
    previousAlert.current = policyId;
    setShake(true);
    const timer = setTimeout(() => setShake(false), 650);
    if (policyLevel === 'critical' && typeof navigator.vibrate === 'function')
      navigator.vibrate(160);
    return () => clearTimeout(timer);
  }, [policyId, policyLevel]);
  const terminal = ['stopped', 'completed', 'failed'].includes(run.status);
  const view = terminal ? 'result' : warningOpen ? 'warning' : 'call';
  const callAction = terminal
    ? onRestart
    : liveControls
      ? onStop
      : run.status === 'ready'
        ? onStart
        : onStop;
  const callActionLabel = terminal
    ? vi.workspace.restartCall
    : !liveControls && run.status === 'ready'
      ? vi.workspace.startCall
      : vi.workspace.end;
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
          : body.current?.parentElement?.querySelector<HTMLElement>(
              '.ws-phone-headsup > button',
            );
      target?.focus({ preventScroll: true });
    }
    previousView.current = view;
  }, [view]);
  return (
    <section
      className="ws-phone-column"
      aria-label={vi.workspace.call}
      data-phone-view={view}
    >
      <PhoneFrame
        shaking={shake}
        liveIndicator={
          !liveControls || (liveControls.busy && !liveControls.degraded)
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
        <div className="ws-phone-content" ref={body} data-view={view}>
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
              hideActions
              compact
            />
          ) : (
            <>
              {liveControls && (
                <TurnCue
                  phase={liveControls.phase}
                  simulatorError={liveControls.simulatorError}
                  micMuted={liveControls.micMuted}
                  visualOnly
                />
              )}

              <div className="ws-caller-avatar">
                <UserRound size={46} strokeWidth={1.5} aria-hidden="true" />
              </div>
              <h2 className="ws-phone-title">{scenario.titleVi}</h2>

              <p className="ws-phone-time" aria-label={vi.workspace.progress}>
                {formatDuration(
                  liveControls ? liveElapsed : selectTranscriptProgressMs(run),
                )}
                <span>
                  {vi.workspace.durationSeparator +
                    formatDuration(
                      liveControls
                        ? (run.conversationDurationMs ??
                            CONVERSATION_DURATION_MS)
                        : (scenario.fixtureDurationMs ?? 0),
                    )}
                </span>
              </p>
              <CallWaveform
                active={liveControls?.phase === 'running'}
                run={
                  liveControls &&
                  (liveControls.phase !== 'running' || liveControls.degraded)
                    ? undefined
                    : run
                }
              />
              <div className="ws-monitoring-pill">
                <ProtectionStatus run={run} pending={loading} />
              </div>
            </>
          )}
        </div>
        {view === 'call' &&
          policy &&
          ['caution', 'warning', 'critical'].includes(policy.level) && (
            <aside
              className="ws-phone-headsup"
              data-level={policy.level}
              aria-label={vi.workspace.policy}
            >
              <div className="ws-headsup-title">
                <ShieldAlert size={16} aria-hidden="true" />
                <strong>{policy.labelVi}</strong>
                <button
                  type="button"
                  aria-label={
                    minimizedPolicyId === policy.id
                      ? vi.selfTestLive.expandAlert
                      : vi.selfTestLive.minimizeAlert
                  }
                  aria-expanded={minimizedPolicyId !== policy.id}
                  onClick={() =>
                    setMinimizedPolicyId(
                      minimizedPolicyId === policy.id ? undefined : policy.id,
                    )
                  }
                >
                  {minimizedPolicyId === policy.id ? (
                    '+'
                  ) : (
                    <X size={16} aria-hidden="true" />
                  )}
                </button>
              </div>
              {minimizedPolicyId !== policy.id && (
                <>
                  <p>{policy.actionVi ?? policy.summaryVi}</p>
                  <ActionGuidance run={run} compact />
                  <Button variant="outline" onClick={onWarning}>
                    {vi.warning.open}
                  </Button>
                </>
              )}
            </aside>
          )}
        {view === 'warning' && (
          <PhoneWarningActions
            run={run}
            onClose={onCloseWarning}
            onAction={onAction}
            pending={pending}
            actionError={actionError}
          />
        )}
        {view !== 'warning' && !(terminal && liveControls) && (
          <div className="ws-call-footer">
            <div className="ws-call-controls">
              <button
                disabled={
                  !liveControls?.busy ||
                  ['starting', 'stopping'].includes(liveControls.phase)
                }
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
              {(!liveControls || liveControls.busy || terminal) && (
                <button
                  className="ws-hangup"
                  onClick={callAction}
                  disabled={
                    disabled &&
                    !(liveControls?.phase === 'starting' && !terminal)
                  }
                  aria-label={callActionLabel}
                >
                  <Phone size={22} aria-hidden="true" />
                </button>
              )}
              <button
                disabled={
                  !liveControls?.busy ||
                  ['starting', 'stopping'].includes(liveControls.phase)
                }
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
