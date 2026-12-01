'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ShieldAlert } from 'lucide-react';
import type { SelfTestRun } from '@/domain/self-test/run';
import type { ScenarioDefinition } from '@/domain/self-test/scenario';
import {
  selectActivePolicy,
  selectCanContinueProtection,
} from '@/domain/self-test/selectors';
import { useSelfTestRun } from '@/hooks/use-self-test-run';
import { vi } from '@/i18n/vi';
import { Breadcrumbs } from '@/components/layout/breadcrumbs';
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
import { ReplyControls } from './workspace/reply-controls';
import { RunUnavailable } from './run-unavailable';
import {
  TranscriptTimeline,
  EvidencePanel,
} from './workspace/transcript-timeline';
import { AiPanels } from './workspace/ai-panels';
import { WarningDetailSheet } from './workspace/warning-detail-sheet';
import { CapabilityReport } from './self-test-result';
import { featureFlags } from '@/infrastructure/config/env';
import './workspace/workspace.css';

export function SelfTestWorkspace({
  scenario,
  initialRun,
  nextScenario = null,
}: {
  scenario: ScenarioDefinition;
  initialRun: SelfTestRun;
  nextScenario?: ScenarioDefinition | null;
}) {
  const {
    state,
    execute,
    pending,
    ready,
    error,
    retry,
    unavailable,
    restored,
    snapshotAvailable,
    hasSnapshot,
    sendTurn,
    sendAudio,
    purge,
  } = useSelfTestRun(initialRun);
  const run = state.run;
  const [tab, setTab] = useState('call');
  const [selectedId, setSelectedId] = useState<string>();
  const [selectionVersion, setSelectionVersion] = useState(0);
  const [aiOpen, setAiOpen] = useState(false);
  const [dismissedAlert, setDismissedAlert] = useState<string>();
  const [manualPolicy, setManualPolicy] = useState<string>();
  const [inlineResult, setInlineResult] = useState(false);
  const router = useRouter();
  const policy = selectActivePolicy(run);
  const alertOpen =
    !!policy &&
    (manualPolicy === policy.id ||
      (['warning', 'critical'].includes(policy.level) &&
        dismissedAlert !== policy.id));
  const selectUtterance = (id: string) => {
    setTab('evidence');
    setSelectedId(id);
    setSelectionVersion((value) => value + 1);
    const url = new URL(window.location.href);
    url.hash = 'utterance-' + encodeURIComponent(id);
    window.history.replaceState(window.history.state, '', url);
  };
  const inspect = () => {
    setTab('evidence');
    setSelectedId(undefined);
  };
  const resultUrl =
    '/self-test/' + scenario.id + '/result?run=' + encodeURIComponent(run.id);
  async function handleAction(action: Parameters<typeof execute>[0]) {
    if (action === 'reset') {
      setSelectedId(undefined);
      setDismissedAlert(undefined);
      setManualPolicy(undefined);
    }
    const success = await execute(action);
    if (success && action === 'end_and_verify') {
      if (hasSnapshot()) router.push(resultUrl);
      else setInlineResult(true);
    }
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
  }, [run.transcript]);
  if (unavailable && run.mode === 'replay_real_pipeline')
    return (
      <RunUnavailable
        scenarioId={scenario.id}
        scenarioTitle={scenario.titleVi}
      />
    );
  if (inlineResult)
    return (
      <CapabilityReport
        run={run}
        scenario={scenario}
        nextScenario={nextScenario}
        liveEnabled={featureFlags.liveTest}
        restarting={pending}
        restartError={error}
        onRestart={() => {
          void handleAction('reset').then((success) => {
            if (success) setInlineResult(false);
          });
        }}
      />
    );
  return (
    <div className="ws-root">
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
          <p className="ws-subtitle">
            {run.mode === 'replay_real_pipeline'
              ? vi.selfTestBackend.workspace
              : vi.workspace.subtitle}
          </p>
        </div>
        {['completed', 'stopped', 'failed'].includes(run.status) && (
          <div className="ws-header-mode">
            <Button asChild>
              <Link href={resultUrl}>{vi.workspace.viewResult}</Link>
            </Button>
          </div>
        )}
      </header>
      <Tabs value={tab} onValueChange={setTab} className="ws-layout">
        <TabsList className="ws-mobile-tabs" aria-label={vi.workspace.title}>
          <TabsTrigger value="call">{vi.workspace.call}</TabsTrigger>
          <TabsTrigger value="evidence">{vi.workspace.evidence}</TabsTrigger>
          <TabsTrigger value="ai">{vi.workspace.ai}</TabsTrigger>
        </TabsList>
        <TabsContent value="call" forceMount className="ws-pane ws-call-pane">
          <ProtectedPhoneSurface
            run={run}
            scenario={scenario}
            onEvidence={inspect}
            onStop={() => void handleAction('end_and_verify')}
            onWarning={() => setManualPolicy(policy?.id)}
            disabled={pending || !ready}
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
          <EvidencePanel
            run={run}
            selectedId={selectedId}
            onSelect={selectUtterance}
            onClear={() => setSelectedId(undefined)}
          />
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
              <AccordionTrigger className="ws-tablet-ai-trigger">
                {vi.workspace.ai}
              </AccordionTrigger>
              <AccordionContent forceMount className="ws-ai-content">
                <AiPanels
                  run={run}
                  scenario={scenario}
                  onEvidence={selectUtterance}
                  onWarning={() => setManualPolicy(policy?.id)}
                />
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </TabsContent>
      </Tabs>
      {error && (
        <div role="alert" className="ws-degraded">
          <p>
            {unavailable
              ? vi.workspace.unavailable
              : vi.workspace.commandFailed}
          </p>
          <Button
            variant="outline"
            onClick={() => void retry()}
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
      {run.userDecisions?.at(-1) && (
        <p className="ws-user-choice">
          {vi.warning.userChoice +
            vi.workspace.separator +
            vi.warning.actions[run.userDecisions.at(-1)!.action]}
        </p>
      )}
      {!alertOpen && (
        <div
          className="sr-only"
          role={policy?.level === 'critical' ? 'alert' : undefined}
          aria-live="assertive"
        >
          {policy?.level === 'critical' ? policy.summaryVi : ''}
        </div>
      )}
      {run.mode === 'replay_real_pipeline' ? (
        !['completed', 'stopped', 'failed'].includes(run.status) &&
        !run.protectionStoppedAt && (
          <ReplyControls
            key={String(ready)}
            disabled={pending}
            ready={ready}
            canAdvance={
              run.transcript.filter((u) => u.speakerId === 'REMOTE_PARTICIPANT')
                .length < (run.scriptTurnCount ?? 0)
            }
            onAdvance={() =>
              void sendTurn({ type: 'advance', commandId: crypto.randomUUID() })
            }
            onText={(text) =>
              sendTurn({ type: 'text', text, commandId: crypto.randomUUID() })
            }
            onAudio={sendAudio}
            onFinish={() => void handleAction('end_and_verify')}
            onPurge={async () => {
              await purge();
              router.replace('/self-test/' + scenario.id);
              router.refresh();
            }}
          />
        )
      ) : (
        <PlaybackController
          run={run}
          onAction={(action) => void handleAction(action)}
          pending={pending}
          unavailable={unavailable || restored}
          disabled={pending || !ready}
        />
      )}
      <WarningDetailSheet
        run={run}
        open={alertOpen}
        onClose={() => {
          setDismissedAlert(policy?.id);
          setManualPolicy(undefined);
        }}
        onEvidence={selectUtterance}
        onAction={handleAction}
        pending={pending}
        canContinue={!restored && selectCanContinueProtection(run)}
        actionError={error}
        emergency={scenario.id === 'family-emergency'}
      />
    </div>
  );
}
