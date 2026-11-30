'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ShieldAlert } from 'lucide-react';
import type { SelfTestRun } from '@/domain/self-test/run';
import type { ScenarioDefinition } from '@/domain/self-test/scenario';
import { selectActivePolicy } from '@/domain/self-test/selectors';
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
import {
  TranscriptTimeline,
  EvidencePanel,
} from './workspace/transcript-timeline';
import { AiPanels } from './workspace/ai-panels';
import './workspace/workspace.css';

export function SelfTestWorkspace({
  scenario,
  initialRun,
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
  } = useSelfTestRun(initialRun);
  const run = state.run;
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
  const [aiOpen, setAiOpen] = useState(false);
  const [dismissedAlert, setDismissedAlert] = useState<string>();
  const [manualPolicy, setManualPolicy] = useState<string>();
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
    if (action === 'reset' || action === 'restart') {
      setSelectedId(undefined);
      setDismissedAlert(undefined);
      setManualPolicy(undefined);
    }
    const success = await execute(action);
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
          <p className="ws-subtitle">{vi.workspace.subtitle}</p>
        </div>
        {['completed', 'stopped', 'failed'].includes(run.status) && (
          <div className="ws-header-mode">
            <Button asChild>
              <Link href={resultUrl}>{vi.result.showProof}</Link>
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
            onStop={() => void handleAction('end_and_verify')}
            onStart={() => void handleAction('play')}
            onWarning={openWarning}
            warningOpen={alertOpen}
            onCloseWarning={closeWarning}
            onAction={handleAction}
            pending={pending}
            actionError={error}
            onRestart={() => void handleAction('restart')}
            disabled={
              pending || !ready || (run.status === 'ready' && unavailable)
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
      <div
        className="sr-only"
        role={policy?.level === 'critical' ? 'alert' : undefined}
        aria-live="assertive"
      >
        {policy?.level === 'critical' ? policy.summaryVi : ''}
      </div>
      <PlaybackController
        run={run}
        onAction={(action) => void handleAction(action)}
        pending={pending}
        unavailable={unavailable || restored}
        disabled={pending || !ready}
      />
    </div>
  );
}
