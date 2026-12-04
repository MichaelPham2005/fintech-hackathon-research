'use client';
import { startTransition, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  Check,
  Circle,
  FileCheck2,
  RotateCcw,
  TriangleAlert,
} from 'lucide-react';
import type { ScenarioDefinition } from '@/domain/self-test/scenario';
import type { SelfTestRun } from '@/domain/self-test/run';
import {
  pipelineStages,
  type PipelineVerification,
} from '@/domain/shared/status';
import type { SelfTestState } from '@/domain/self-test/events';
import {
  createSelfTestState,
  selfTestReducer,
} from '@/domain/self-test/reducer';
import {
  selectCapabilityReport,
  selectDegradationHistory,
  selectIsPartialReport,
  selectReportPipeline,
} from '@/domain/self-test/report';
import {
  selectValidatedEvidence,
  isPolicySupported,
  selectDegradedStages,
  selectHistoricalFindings,
} from '@/domain/self-test/selectors';
import { selectExecutionFacts } from '@/domain/self-test/execution-facts';
import { browserRunSnapshots } from '@/infrastructure/self-test/run-snapshots';
import { BackendSelfTestClient } from '@/infrastructure/self-test/backend-client';
import { createSelfTestService } from '@/infrastructure/self-test/composition-root';
import { ExecutionModeBadge } from '@/components/feedback/execution-mode-badge';
import { Breadcrumbs } from '@/components/layout/breadcrumbs';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { Button } from '@/components/ui/button';
import { VerificationGuidance } from './workspace/phone-report';
import { KnowledgePanel } from './workspace/knowledge-panel';
import { InvestigationPanel } from './workspace/investigation-panel';
import {
  TranscriptTimeline,
  EvidencePanel,
} from './workspace/transcript-timeline';
import { vi } from '@/i18n/vi';
import {
  ActionGuidance,
  CrossChannelRoadmap,
} from './workspace/action-guidance';
import './workspace/workspace.css';

export function CapabilityReport({
  run,
  scenario,
  nextScenario,
  liveEnabled,
  onRestart,
  restarting = false,
  restartError = false,
}: {
  run: SelfTestRun;
  scenario: ScenarioDefinition;
  nextScenario: ScenarioDefinition | null;
  liveEnabled: boolean;
  onRestart: () => void;
  restarting?: boolean;
  restartError?: boolean;
}) {
  const [proof, setProof] = useState('');
  const [selectedId, setSelectedId] = useState<string>();
  const proofTrigger = useRef<HTMLButtonElement>(null);
  const capabilities = selectCapabilityReport(run);
  const degradation = selectDegradationHistory(run);
  const partial = selectIsPartialReport(run);
  const lastChoice = run.userDecisions?.at(-1);
  const { policy: supportedDecision, evidence: keyEvidence } =
    selectHistoricalFindings(run);
  const executionFacts = selectExecutionFacts(run);
  const backendProof =
    run.mode !== 'ui_simulation' && run.technicalProof?.source === 'backend'
      ? run.technicalProof
      : undefined;
  const verification: PipelineVerification | undefined = backendProof
    ? {
        source: 'backend',
        stages: Object.fromEntries(
          pipelineStages.map((id) => [
            id,
            run.stages.find((item) => item.id === id)?.status ?? 'waiting',
          ]),
        ) as PipelineVerification['stages'],
      }
    : undefined;
  const stageStatus = (id: string) =>
    vi.workspace.stages[
      run.stages.find((item) => item.id === id)?.status ?? 'waiting'
    ];
  return (
    <div className="result-root">
      <Breadcrumbs
        items={[
          { label: vi.navigation.home, href: '/' },
          { label: vi.navigation.selfTest, href: '/self-test' },
          { label: scenario.titleVi, href: `/self-test/${scenario.id}` },
          { label: vi.result.breadcrumb },
        ]}
      />
      <header className="ws-header">
        <div>
          <p className="result-eyebrow">
            {partial ? vi.result.partial : vi.result.completed}
          </p>
          <h1>{vi.result.title}</h1>
          <p className="ws-subtitle">
            {scenario.titleVi + vi.workspace.separator + vi.result.subtitle}
          </p>
        </div>
        {executionFacts.semanticSucceeded ? (
          <span className="ws-tag">
            {vi.result.aiAnalyzed}
            {executionFacts.speechSucceeded
              ? vi.workspace.separator + vi.result.sttVerified
              : ''}
          </span>
        ) : (
          <ExecutionModeBadge mode={run.mode} verification={verification} />
        )}
      </header>
      {run.mode === 'ui_simulation' && (
        <p className="result-mode-notice">{vi.result.mockNotice}</p>
      )}
      {run.mode !== 'ui_simulation' && (
        <section className="ws-card space-y-2">
          <h2 className="ws-card-title">{vi.workspace.policy}</h2>
          {supportedDecision ? (
            <>
              <strong>{supportedDecision.labelVi}</strong>
              <p>
                {supportedDecision.actionVi
                  ? supportedDecision.summaryVi
                      .replace(supportedDecision.actionVi, '')
                      .trim()
                  : supportedDecision.summaryVi}
              </p>
              {supportedDecision.actionVi && (
                <p className="ws-immediate-action">
                  {supportedDecision.actionVi}
                </p>
              )}
            </>
          ) : (
            <p>{run.degradation?.userImpactVi ?? vi.workspace.policyEmpty}</p>
          )}
        </section>
      )}
      {keyEvidence.length > 0 && (
        <section className="ws-card">
          <h2 className="ws-card-title">{vi.result.keyEvidence}</h2>
          <ul className="space-y-4">
            {keyEvidence.slice(0, 3).map((item) => (
              <li key={JSON.stringify([item.utteranceId, item.quote])}>
                <strong>{item.labels.join(vi.workspace.separator)}</strong>
                <blockquote>{item.quote}</blockquote>
              </li>
            ))}
          </ul>
        </section>
      )}
      <KnowledgePanel policy={supportedDecision} />
      <InvestigationPanel run={run} />
      <ActionGuidance run={run} />
      <CrossChannelRoadmap />
      {(degradation.length > 0 || selectDegradedStages(run).length > 0) && (
        <section className="ws-card result-degraded">
          <h2 className="ws-card-title">
            <TriangleAlert size={20} aria-hidden="true" />
            {vi.result.degradation}
          </h2>
          <ul>
            {selectDegradedStages(run).map((stage) => (
              <li key={stage.id}>
                <strong>
                  {stage.labelVi +
                    vi.workspace.separator +
                    vi.workspace.stages[stage.status]}
                </strong>
                {stage.messageVi && <p>{stage.messageVi}</p>}
              </li>
            ))}
            {degradation.map((item, index) => (
              <li key={item.at + index}>
                <strong>{item.info.messageVi}</strong>
                <p>{item.info.userImpactVi}</p>
                {item.restoredAt && <p>{vi.result.restored}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}
      <Accordion
        type="single"
        collapsible
        value={proof}
        onValueChange={setProof}
        className="ws-card"
      >
        <AccordionItem value="proof" className="border-0">
          <AccordionTrigger ref={proofTrigger}>
            {vi.result.proof}
          </AccordionTrigger>
          <AccordionContent>
            <section className="ws-card result-capabilities">
              <h2 className="ws-card-title">
                <FileCheck2 size={20} aria-hidden="true" />
                {vi.disclosure.capabilities}
              </h2>
              <ul>
                {capabilities.map((item) => {
                  const Icon =
                    item.status === 'completed'
                      ? Check
                      : item.status === 'degraded'
                        ? TriangleAlert
                        : Circle;
                  return (
                    <li key={item.id} data-status={item.status}>
                      <Icon size={20} aria-hidden="true" />
                      <span>{vi.result.capabilities[item.id]}</span>
                      <strong>{vi.result.statuses[item.status]}</strong>
                    </li>
                  );
                })}
              </ul>
            </section>
            <section className="ws-card">
              <h2 className="ws-card-title">{vi.result.pipeline}</h2>
              <ol className="result-pipeline">
                {selectReportPipeline(run).map((item, index) => (
                  <li key={item.id} data-status={item.status}>
                    <span className="result-step">{index + 1}</span>
                    <div>
                      <strong>{vi.result.steps[item.id]}</strong>
                      <p>{vi.result.statuses[item.status]}</p>
                    </div>
                    {index < 3 && <ArrowRight size={16} aria-hidden="true" />}
                  </li>
                ))}
              </ol>
            </section>
            <section className="ws-card">
              <h2 className="ws-card-title">{vi.warning.userChoice}</h2>
              <p>
                {lastChoice
                  ? vi.warning.actions[lastChoice.action]
                  : vi.result.noDecision}
              </p>
            </section>
            {lastChoice?.action === 'end_and_verify' && (
              <div className="ws-card">
                <VerificationGuidance
                  emergency={scenario.id === 'family-emergency'}
                />
              </div>
            )}
            <dl className="result-proof">
              <div>
                <dt>{vi.result.mode}</dt>
                <dd>{run.mode}</dd>
              </div>
              <div>
                <dt>{vi.result.fixture}</dt>
                <dd>
                  {run.scenarioId +
                    vi.workspace.separator +
                    (run.fixtureVersion ?? vi.result.unknown)}
                </dd>
              </div>
              <div>
                <dt>{vi.result.stt}</dt>
                <dd>{stageStatus('speech_to_text')}</dd>
              </div>
              <div>
                <dt>{vi.result.semantic}</dt>
                <dd>
                  {stageStatus('semantic_analysis') +
                    (backendProof?.semanticModelLabel
                      ? vi.workspace.separator + backendProof.semanticModelLabel
                      : '')}
                </dd>
              </div>
              <div>
                <dt>{vi.result.provider}</dt>
                <dd>
                  {backendProof?.speechToTextProviderLabel ?? vi.result.unknown}
                </dd>
              </div>
              <div>
                <dt>{vi.result.knowledge}</dt>
                <dd>{backendProof?.knowledgeVersion ?? vi.result.unknown}</dd>
              </div>
              <div>
                <dt>{vi.result.latency}</dt>
                <dd>
                  {backendProof?.measuredEndToEndLatencyMs !== undefined
                    ? backendProof.measuredEndToEndLatencyMs +
                      vi.result.milliseconds
                    : vi.result.unknown}
                </dd>
              </div>
              <div>
                <dt>{vi.result.policyVersion}</dt>
                <dd>
                  {[
                    ...new Set(
                      run.policyDecisions.map((item) => item.policyVersion),
                    ),
                  ].join(vi.workspace.separator) || vi.result.unknown}
                </dd>
              </div>
              <div>
                <dt>{vi.result.validated}</dt>
                <dd>{selectValidatedEvidence(run).length}</dd>
              </div>
              <div>
                <dt>{vi.result.retracted}</dt>
                <dd>
                  {
                    run.evidence.filter((item) =>
                      ['retracted', 'expired'].includes(item.status),
                    ).length
                  }
                </dd>
              </div>
            </dl>
            {backendProof?.usedPrecomputedVerdict === false && (
              <p className="mt-4">{vi.result.noPrecomputedVerdict}</p>
            )}
            <h3 className="ws-card-title mt-6">{vi.result.audit}</h3>
            <div className="result-audit">
              <TranscriptTimeline
                run={run}
                selectedId={selectedId}
                onSelect={setSelectedId}
              />
              <EvidencePanel
                run={run}
                selectedId={selectedId}
                onSelect={setSelectedId}
                onClear={() => setSelectedId(undefined)}
              />
            </div>
            <ol className="ws-policy-history">
              {run.policyDecisions.map((item, index) => (
                <li key={item.id}>
                  <strong>{item.labelVi}</strong>
                  <p>{item.summaryVi}</p>
                  {(index < run.policyDecisions.length - 1 ||
                    !isPolicySupported(run, item)) && (
                    <span>{vi.workspace.withdrawn}</span>
                  )}
                </li>
              ))}
            </ol>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
      {nextScenario && (
        <section className="ws-card result-next">
          <div>
            <h2>{vi.result.next}</h2>
            <p>{nextScenario.titleVi}</p>
          </div>
          {nextScenario.enabled ? (
            <Button asChild>
              <Link href={'/self-test/' + nextScenario.id}>
                {vi.result.contrast}
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </Button>
          ) : (
            <Button disabled>{vi.result.soon}</Button>
          )}
        </section>
      )}
      {restartError && (
        <p role="alert" className="ws-degraded">
          {vi.result.restartFailed}
        </p>
      )}
      <div className="result-actions">
        <Button variant="outline" asChild>
          <Link href="/self-test">{vi.result.other}</Link>
        </Button>
        {liveEnabled ? (
          <Button variant="outline" asChild>
            <Link href="/live/create">{vi.result.live}</Link>
          </Button>
        ) : (
          <Button variant="outline" disabled>
            {vi.result.live + vi.workspace.separator + vi.result.soon}
          </Button>
        )}
        <Button
          variant="outline"
          onClick={() => {
            setProof('proof');
            proofTrigger.current?.focus();
            proofTrigger.current?.scrollIntoView?.({ block: 'start' });
          }}
        >
          {vi.result.showProof}
        </Button>
        <Button disabled={restarting} onClick={onRestart}>
          <RotateCcw size={16} aria-hidden="true" />
          {vi.result.restart}
        </Button>
      </div>
    </div>
  );
}
export function SelfTestResult({
  runId,
  scenario,
  nextScenario,
  initialRun,
  liveEnabled,
}: {
  runId: string | null;
  scenario: ScenarioDefinition;
  nextScenario: ScenarioDefinition | null;
  initialRun: SelfTestRun | null;
  liveEnabled: boolean;
}) {
  const [record, setRecord] = useState<SelfTestState | null>(null);
  const [loading, setLoading] = useState(true);
  const [restarting, setRestarting] = useState(false);
  const [restartError, setRestartError] = useState(false);
  const [purgeError, setPurgeError] = useState(false);
  const [control, setControl] = useState<boolean | null>(null);
  const lock = useRef(false);
  const router = useRouter();
  useEffect(() => {
    if (initialRun?.mode !== 'replay_real_pipeline') return;
    return new BackendSelfTestClient(initialRun.id).subscribe(
      () => {},
      () => {},
      () => setControl(false),
      setControl,
    );
  }, [initialRun]);
  useEffect(() => {
    const saved =
      runId && !scenario.executionModes.includes('replay_real_pipeline')
        ? browserRunSnapshots().load(runId, scenario.id)
        : null;
    const fallback =
      initialRun && initialRun.status !== 'ready'
        ? createSelfTestState(initialRun)
        : null;
    startTransition(() => {
      setRecord(saved ?? fallback);
      setLoading(false);
    });
  }, [runId, scenario.id, scenario.executionModes, initialRun]);
  async function restart() {
    if (!record || lock.current) return;
    if (record.run.mode !== 'ui_simulation' || !initialRun) {
      router.push('/self-test/' + scenario.id);
      return;
    }
    lock.current = true;
    setRestarting(true);
    setRestartError(false);
    try {
      const service = createSelfTestService({
        initialRun: record.run,
        initialState: record,
      });
      let current = record;
      const unsubscribe = service.subscribe(record.run.id, (event) => {
        current = selfTestReducer(current, event);
        browserRunSnapshots().save(current);
      });
      try {
        await service.resetRun(record.run.id);
      } finally {
        unsubscribe();
      }
      router.push(
        '/self-test/' +
          scenario.id +
          '?run=' +
          encodeURIComponent(record.run.id),
      );
    } catch {
      setRestartError(true);
    } finally {
      lock.current = false;
      setRestarting(false);
    }
  }
  if (loading) return <p role="status">{vi.result.loading}</p>;
  if (!record || record.run.status === 'ready')
    return (
      <section className="ws-card">
        <h1 className="text-h1 font-bold">{vi.result.missing}</h1>
        <p className="my-5 text-muted-foreground">
          {vi.result.missingDescription}
        </p>
        <Button asChild>
          <Link href={'/self-test/' + scenario.id}>
            {vi.result.returnToScenario}
          </Link>
        </Button>
      </section>
    );
  return (
    <>
      <CapabilityReport
        run={record.run}
        scenario={scenario}
        nextScenario={nextScenario}
        liveEnabled={liveEnabled}
        onRestart={() => void restart()}
        restarting={restarting}
        restartError={restartError}
      />
      {record.run.mode === 'replay_real_pipeline' && (
        <div className="result-actions">
          {control === false && (
            <p role="status">{vi.selfTestBackend.readOnly}</p>
          )}
          <Button
            variant="ghost"
            disabled={control !== true}
            onClick={async () => {
              try {
                await new BackendSelfTestClient(record.run.id).stop();
                setRecord(null);
                router.replace('/self-test/' + scenario.id);
                router.refresh();
              } catch {
                setPurgeError(true);
              }
            }}
          >
            {vi.selfTestBackend.purge}
          </Button>
          {purgeError && <p role="alert">{vi.selfTestBackend.purgeFailed}</p>}
        </div>
      )}
    </>
  );
}
