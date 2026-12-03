'use client';
import {
  startTransition,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useContinuousCall } from '@/hooks/use-continuous-call';
import { restartSelfTestRun } from '@/app/self-test/[scenarioId]/actions';
import { Eye, ShieldAlert } from 'lucide-react';
import type { SelfTestRun } from '@/domain/self-test/run';
import type { ScenarioDefinition } from '@/domain/self-test/scenario';
import { selectActivePolicy } from '@/domain/self-test/selectors';
import { useSelfTestRun } from '@/hooks/use-self-test-run';
import { vi } from '@/i18n/vi';
import { Breadcrumbs } from '@/components/layout/breadcrumbs';
import { ScenarioCapabilities } from './scenario-capabilities';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import {
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
} from '@/components/ui/accordion';

import { ProtectedPhoneSurface } from './workspace/protected-phone-surface';
import { PlaybackController } from './workspace/playback-controller';
import { LiveTurnBar } from './workspace/live-turn-bar';
import {
  TranscriptTimeline,
  EvidencePanel,
} from './workspace/transcript-timeline';
import {
  AiPanels,
  ProcessingStageRail,
  RiskAlertCard,
} from './workspace/ai-panels';
import './workspace/workspace.css';
import './workspace/focus-layout.css';

type WorkspaceProps = {
  scenario: ScenarioDefinition;
  initialRun: SelfTestRun;
  nextScenario?: ScenarioDefinition | null;
};
export function SelfTestWorkspace({ scenario, initialRun }: WorkspaceProps) {
  const router = useRouter();
  const [session, setSession] = useState({
    run: initialRun,
    start: false,
    initialId: initialRun.id,
  });
  // Server navigation acknowledges our new run without remounting its capture.
  // A different owned run selected by navigation starts with capture closed.
  if (session.initialId !== initialRun.id) {
    setSession(
      session.run.id === initialRun.id
        ? { ...session, initialId: initialRun.id }
        : { run: initialRun, start: false, initialId: initialRun.id },
    );
  }
  return (
    <WorkspaceSession
      key={session.run.id}
      scenario={scenario}
      initialRun={session.run}
      startOnReady={session.start}
      onNewRun={(run) => {
        setSession({ run, start: true, initialId: session.initialId });
        router.replace(
          '/self-test/' + scenario.id + '?run=' + encodeURIComponent(run.id),
          { scroll: false },
        );
      }}
    />
  );
}
function WorkspaceSession({
  scenario,
  initialRun,
  startOnReady,
  onNewRun,
}: WorkspaceProps & {
  startOnReady: boolean;
  onNewRun: (run: SelfTestRun) => void;
}) {
  const {
    state,
    execute,
    pending,
    ready,
    canControl,
    error,
    retry,
    unavailable,
    restored,
    snapshotAvailable,
    sendTurn,
  } = useSelfTestRun(initialRun);
  const run = state.run;
  const live = run.mode === 'replay_real_pipeline';
  const terminal = ['completed', 'stopped', 'failed'].includes(run.status);
  const remoteTurns = run.transcript.filter(
    (item) => item.speakerId === 'REMOTE_PARTICIPANT',
  ).length;
  const advance = useCallback(
    () => sendTurn({ type: 'advance', commandId: crypto.randomUUID() }),
    [sendTurn],
  );
  const runtime = useContinuousCall({
    runId: run.id,
    scenarioId: scenario.id,
    remoteTurns,
    accessible:
      live &&
      canControl &&
      !unavailable &&
      !terminal &&
      !run.protectionStoppedAt,
    connected: ready,
    onAdvance: advance,
    interactiveAgent: true,
  });
  const interrupted =
    live &&
    canControl &&
    ((!ready && run.status !== 'ready') ||
      (['playing', 'processing', 'degraded', 'paused'].includes(run.status) &&
        ['idle', 'stopped'].includes(runtime.phase)));
  const displayRun: SelfTestRun =
    live &&
    (interrupted || unavailable || runtime.phase === 'error') &&
    !['completed', 'stopped', 'failed'].includes(run.status)
      ? { ...run, status: 'degraded' }
      : run;
  const startCall = runtime.start;
  const restartIntent = useRef(startOnReady);
  const [restartPending, setRestartPending] = useState(false);
  const [localError, setLocalError] = useState(false);
  const restartInFlight = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  useEffect(() => {
    if (restartIntent.current && ready && canControl && !unavailable) {
      restartIntent.current = false;
      startCall();
    }
  }, [ready, canControl, unavailable, startCall]);
  const commandPending =
    pending ||
    restartPending ||
    (live && ['starting', 'stopping'].includes(runtime.phase));
  const actionError =
    error || localError || (live && runtime.phase === 'error');
  const initialConnecting = live && run.status === 'ready' && !ready;
  const liveStatus =
    (runtime.simulatorError
      ? ['transcript_changed', 'transcript_pending'].includes(
          runtime.simulatorError,
        )
        ? vi.selfTestLive.transcriptPending
        : vi.selfTestLive.simulatorError
      : runtime.phase === 'busy'
        ? vi.selfTestLive.serverBusy
        : run.degradation?.messageVi) ??
    (!ready
      ? run.status === 'ready'
        ? vi.selfTestLive.connecting
        : vi.selfTestLive.reconnecting
      : unavailable || runtime.phase === 'error'
        ? vi.selfTestLive.error
        : runtime.phase === 'starting'
          ? vi.selfTestLive.starting
          : runtime.phase === 'stopping'
            ? vi.selfTestLive.stopping
            : runtime.phase === 'running'
              ? vi.selfTestLive.callerSpeaking()
              : runtime.phase === 'generating'
                ? vi.selfTestLive.generating
                : runtime.phase === 'waiting-user'
                  ? vi.selfTestLive.waitingUser
                  : runtime.phase === 'user-speaking'
                    ? vi.selfTestLive.userSpeaking
                    : runtime.phase === 'finished'
                      ? vi.selfTestLive.finished
                      : runtime.phase === 'stopped'
                        ? vi.selfTestLive.stopped
                        : vi.selfTestLive.ready);

  const policy = selectActivePolicy(run);
  const [tabState, setTabState] = useState({
    value: 'call',
    policyId: policy?.id,
  });
  const tab =
    policy &&
    ['warning', 'critical'].includes(policy.level) &&
    tabState.policyId !== policy.id
      ? 'call'
      : tabState.value;
  const setTab = useCallback(
    (value: string) => setTabState({ value, policyId: policy?.id }),
    [policy?.id],
  );
  const [selectedId, setSelectedId] = useState<string>();
  const [selectionVersion, setSelectionVersion] = useState(0);
  const [aiOpen, setAiOpen] = useState(true);
  const [dismissedAlert, setDismissedAlert] = useState<string>();
  const [manualPolicy, setManualPolicy] = useState<string>();
  const alertOpen =
    !!policy &&
    (manualPolicy === policy.id ||
      (policy.level === 'critical' && dismissedAlert !== policy.id));
  const selectUtterance = (id: string) => {
    setTab('evidence');
    setSelectedId(id);
    setSelectionVersion((value) => value + 1);
    const url = new URL(window.location.href);
    url.hash = 'utterance-' + encodeURIComponent(id);
    window.history.replaceState(window.history.state, '', url);
  };
  const openWarning = () => {
    setTab('call');
    setManualPolicy(policy?.id);
  };
  const closeWarning = () => {
    setDismissedAlert(policy?.id);
    setManualPolicy(undefined);
  };
  const resultUrl =
    '/self-test/' + scenario.id + '/result?run=' + encodeURIComponent(run.id);
  async function handleAction(action: Parameters<typeof execute>[0]) {
    if (live && !canControl) return false;
    if (action === 'reset' || action === 'restart') {
      setSelectedId(undefined);
      setDismissedAlert(undefined);
      setManualPolicy(undefined);
    }
    let success: boolean;
    if (live && action === 'play') {
      runtime.start();
      return true;
    }
    if (live && ['restart', 'reset'].includes(action)) {
      if (restartInFlight.current) return false;
      restartInFlight.current = true;
      setRestartPending(true);
      setLocalError(false);
      runtime.cancel();
      try {
        const fresh = await new Promise<SelfTestRun | null>((resolve, reject) =>
          startTransition(async () => {
            try {
              resolve(await restartSelfTestRun(run.id));
            } catch (error) {
              reject(error);
            }
          }),
        );
        if (!mounted.current) return false;
        if (!fresh) {
          setLocalError(true);
          return false;
        }
        onNewRun(fresh);
        return true;
      } catch {
        if (mounted.current) setLocalError(true);
        return false;
      } finally {
        restartInFlight.current = false;
        if (mounted.current) setRestartPending(false);
      }
    }
    if (live && ['end_and_verify', 'stop'].includes(action)) {
      success = await runtime.stop();
      setLocalError(!success);
    } else {
      if (live && action === 'stop_protection') runtime.cancel();
      success = await execute(action);
    }
    if (success && ['end_and_verify', 'reset', 'restart'].includes(action))
      setTab('call');
    return success;
  }
  useEffect(() => {
    const readHash = () => {
      try {
        const id = decodeURIComponent(
          window.location.hash.replace('#utterance-', ''),
        );
        if (run.transcript.some((item) => item.id === id)) {
          setTab('evidence');
          setSelectedId(id);
        }
      } catch {
        /* Ignore malformed deep links. */
      }
    };
    readHash();
    window.addEventListener('hashchange', readHash);
    return () => window.removeEventListener('hashchange', readHash);
  }, [run.transcript, setTab]);
  return (
    <div className={live ? 'ws-root ws-focus' : 'ws-root'}>
      <Breadcrumbs
        items={[
          { label: vi.navigation.home, href: '/' },
          { label: vi.navigation.selfTest, href: '/self-test' },
          { label: scenario.titleVi, href: `/self-test/${scenario.id}` },
          { label: vi.workspace.title },
        ]}
      />
      <header className="ws-header">
        <div>
          <h1 tabIndex={-1}>{vi.workspace.title}</h1>
          <p className="ws-subtitle">{vi.workspace.subtitle}</p>
          <div
            className="ws-goal-chips"
            aria-label={vi.workspace.capability}
            title={scenario.testGoalVi}
          >
            <span className="ws-goal-chips-label">
              {vi.workspace.capability}
            </span>
            <ScenarioCapabilities
              ids={scenario.capabilityIds}
              className="ws-goal-chips-list"
            />
          </div>
        </div>
        {['completed', 'stopped', 'failed'].includes(run.status) && (
          <div className="ws-header-mode">
            <Button asChild>
              <Link href={resultUrl}>{vi.result.showProof}</Link>
            </Button>
          </div>
        )}
      </header>
      {live && ready && !canControl && (
        <aside
          className="ws-view-only"
          role="note"
          aria-label={vi.selfTestBackend.readOnlyTitle}
        >
          <span className="ws-view-only-icon" aria-hidden="true">
            <Eye size={18} />
          </span>
          <div>
            <p className="ws-view-only-title">
              {vi.selfTestBackend.readOnlyTitle}
            </p>
            <p className="ws-view-only-description">
              {vi.selfTestBackend.readOnlyDescription}
            </p>
          </div>
        </aside>
      )}
      {live && (
        <LiveTurnBar
          phase={
            terminal && (runtime.phase === 'error' || !!run.degradation)
              ? 'error'
              : terminal
                ? 'stopped'
                : runtime.phase
          }
          simulatorError={runtime.simulatorError}
          connecting={initialConnecting}
          reconnecting={!ready && !initialConnecting}
          micMuted={runtime.micMuted}
          completed={run.status === 'completed'}
          disabled={
            !canControl ||
            commandPending ||
            (!terminal && (!ready || unavailable))
          }
          onStart={() => startCall()}
          onContinue={runtime.continueTurn}
          onToggleMic={runtime.toggleMic}
          onFinish={() => void handleAction('end_and_verify')}
          onRetry={() =>
            terminal ? void handleAction('restart') : startCall()
          }
        />
      )}
      {live && runtime.simulatorError && !terminal && (
        <p role="alert" className="ws-degraded">
          {liveStatus}
        </p>
      )}
      {live &&
        !terminal &&
        (interrupted || unavailable || runtime.phase === 'error') && (
          <p className="ws-degraded" role="alert">
            {liveStatus}
          </p>
        )}
      <ProcessingStageRail run={displayRun} />
      <Tabs
        value={tab}
        onValueChange={setTab}
        className={live ? 'ws-layout ws-focus-layout' : 'ws-layout'}
      >
        <TabsList className="ws-mobile-tabs" aria-label={vi.workspace.title}>
          <TabsTrigger value="call">{vi.workspace.call}</TabsTrigger>
          <TabsTrigger value="evidence">{vi.workspace.evidence}</TabsTrigger>
          <TabsTrigger value="ai">{vi.workspace.ai}</TabsTrigger>
        </TabsList>
        <TabsContent value="call" forceMount className="ws-pane ws-call-pane">
          <ProtectedPhoneSurface
            run={displayRun}
            scenario={scenario}
            onStop={() => void handleAction('end_and_verify')}
            onStart={() => void handleAction('play')}
            onWarning={openWarning}
            warningOpen={alertOpen}
            onCloseWarning={closeWarning}
            onAction={handleAction}
            pending={commandPending || (live && !canControl)}
            loading={initialConnecting || runtime.phase === 'starting'}
            actionError={actionError}
            liveControls={
              live
                ? {
                    phase: runtime.phase,
                    simulatorError: runtime.simulatorError,
                    busy: runtime.busy,
                    micMuted: runtime.micMuted,
                    speakerMuted: runtime.speakerMuted,
                    toggleMic: runtime.toggleMic,
                    toggleSpeaker: runtime.toggleSpeaker,
                    continueTurn: runtime.continueTurn,
                    elapsedStartedAtMs: runtime.elapsedStartedAtMs,
                    status: liveStatus,
                    degraded:
                      !!run.degradation ||
                      interrupted ||
                      unavailable ||
                      runtime.phase === 'error',
                  }
                : undefined
            }
            onRestart={() => void handleAction('restart')}
            disabled={
              commandPending ||
              (live && !canControl) ||
              (!ready && !runtime.busy) ||
              (run.status === 'ready' && unavailable)
            }
          />
        </TabsContent>
        <TabsContent
          value="evidence"
          forceMount
          className="ws-pane ws-evidence-pane"
        >
          <TranscriptTimeline
            run={run}
            selectionVersion={selectionVersion}
            selectedId={selectedId}
            onSelect={selectUtterance}
          />
          {live ? (
            <RiskAlertCard
              concise
              run={displayRun}
              pending={initialConnecting || runtime.phase === 'starting'}
              onDetails={terminal ? undefined : openWarning}
            />
          ) : (
            <EvidencePanel
              run={run}
              selectedId={selectedId}
              onSelect={selectUtterance}
              onClear={() => setSelectedId(undefined)}
            />
          )}
        </TabsContent>
        <TabsContent
          value="ai"
          forceMount
          className="ws-pane ws-ai-pane"
          data-tablet-open={aiOpen}
        >
          <Accordion
            type="single"
            collapsible
            value={aiOpen ? 'ai' : ''}
            onValueChange={(value) => setAiOpen(value === 'ai')}
          >
            <AccordionItem value="ai" className="border-0">
              <AccordionTrigger
                className={
                  live ? 'ws-agent-details-trigger' : 'ws-tablet-ai-trigger'
                }
              >
                {live ? vi.workspace.agentDetails : vi.workspace.ai}
              </AccordionTrigger>
              <AccordionContent
                forceMount={live ? undefined : true}
                className="ws-ai-content"
              >
                {live && (
                  <EvidencePanel
                    run={run}
                    selectedId={selectedId}
                    onSelect={selectUtterance}
                    onClear={() => setSelectedId(undefined)}
                  />
                )}
                <AiPanels
                  hideRisk={live}
                  run={displayRun}
                  scenario={scenario}
                  onEvidence={selectUtterance}
                  pending={initialConnecting || runtime.phase === 'starting'}
                />
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </TabsContent>
      </Tabs>
      {live && terminal && (
        <div className="ws-completed-actions">
          {run.status !== 'completed' && (
            <Button
              onClick={() => void handleAction('restart')}
              disabled={commandPending}
            >
              {vi.selfTestLive.replay}
            </Button>
          )}
          <Button asChild variant="outline">
            <Link href="/self-test">{vi.selfTestLive.chooseScenario}</Link>
          </Button>
        </div>
      )}
      {actionError && !(live && (runtime.phase === 'error' || terminal)) && (
        <div role="alert" className="ws-degraded">
          <p>
            {unavailable
              ? vi.workspace.unavailable
              : vi.workspace.commandFailed}
          </p>
          <Button
            variant="outline"
            onClick={() => {
              if (
                live &&
                ['completed', 'stopped', 'failed'].includes(run.status)
              )
                void handleAction('restart');
              else if (live && runtime.phase === 'error') runtime.start();
              else void retry();
            }}
            disabled={pending || unavailable}
          >
            {vi.workspace.retry}
          </Button>
          <Link href="/self-test" className="ws-evidence-link">
            {vi.workspace.back}
          </Link>
        </div>
      )}
      {state.failure && (
        <div role="alert" className="ws-degraded">
          <ShieldAlert size={18} aria-hidden="true" />
          <p>{state.failure.messageVi}</p>
        </div>
      )}
      {restored && (
        <p role="status" className="ws-degraded">
          {vi.workspace.restored}
        </p>
      )}
      {!snapshotAvailable && (
        <p role="status" className="ws-degraded">
          {vi.workspace.snapshotUnavailable}
        </p>
      )}
      <div
        className="sr-only"
        role={policy?.level === 'critical' ? 'alert' : undefined}
        aria-live="assertive"
      >
        {policy?.level === 'critical' ? policy.summaryVi : ''}
      </div>
      {!live && (
        <PlaybackController
          run={run}
          onAction={(action) => void handleAction(action)}
          pending={pending}
          unavailable={unavailable || restored}
          disabled={pending || !ready}
        />
      )}
    </div>
  );
}
