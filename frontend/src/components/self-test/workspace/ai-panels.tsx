import {
  Check,
  Circle,
  CircleHelp,
  FileCheck2,
  GitBranch,
  LoaderCircle,
  Scale,
  TriangleAlert,
} from 'lucide-react';
import type { Observation, SelfTestRun } from '@/domain/self-test/run';
import type { ScenarioDefinition } from '@/domain/self-test/scenario';
import { ScenarioCapabilities } from '../scenario-capabilities';
import {
  isObservationSupported,
  selectActivePolicy,
  selectHistoricalPolicy,
  selectIsDegraded,
  selectLatestPolicy,
  selectPolicyFindings,
} from '@/domain/self-test/selectors';
import { vi } from '@/i18n/vi';
import { formatDuration } from '@/lib/format-duration';
import { ProtectionStatus } from './protection-status';
import { Button } from '@/components/ui/button';
import { AssertionBadge } from './evidence-quote-card';
import { VerificationGuidance } from './phone-report';
import { KnowledgePanel } from './knowledge-panel';
import { InvestigationPanel } from './investigation-panel';

export function ProcessingStageRail({ run }: { run: SelfTestRun }) {
  return (
    <section
      className="ws-card ws-stage-card"
      aria-labelledby="processing-title"
      data-stage-count={run.stages.length}
    >
      <h2 id="processing-title" className="ws-card-title">
        <GitBranch size={17} aria-hidden="true" />
        {vi.workspace.processing}
      </h2>
      <ol className="ws-stage-rail" aria-label={vi.workspace.processing}>
        {run.stages.map((stage, index) => {
          const Icon =
            stage.status === 'complete'
              ? Check
              : stage.status === 'active'
                ? LoaderCircle
                : ['failed', 'degraded'].includes(stage.status)
                  ? TriangleAlert
                  : Circle;
          return (
            <li key={stage.id} data-status={stage.status}>
              <span className="ws-stage-icon">
                <Icon size={15} aria-hidden="true" />
              </span>
              <div>
                <p className="font-medium">{stage.labelVi}</p>
                <span className="text-caption text-muted-foreground">
                  {vi.workspace.stages[stage.status]}
                  {stage.measuredLatencyMs !== undefined &&
                    ' · ' + Math.round(stage.measuredLatencyMs) + ' ms'}
                </span>
                {stage.messageVi && (
                  <p className="text-caption">{stage.messageVi}</p>
                )}
              </div>
              <span className="ws-stage-number" aria-hidden="true">
                {String(index + 1).padStart(2, '0')}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export function ObservationCard({
  observation,
  run,
  onEvidence,
}: {
  observation: Observation;
  run: SelfTestRun;
  onEvidence: (id: string) => void;
}) {
  const supported = isObservationSupported(run, observation);
  const evidence = run.evidence.filter((item) =>
    observation.evidenceIds.includes(item.id),
  );
  const isNegated = evidence.some((e) => e.assertionType === 'negated');
  const obsTone = isNegated
    ? 'safe'
    : /transfer|otp|coerc|threat|secrecy|app|remote|password|pin/i.test(
          observation.code,
        )
      ? 'critical'
      : supported
        ? 'caution'
        : 'neutral';
  const obsBadge = isNegated
    ? vi.workspace.assertions.negated
    : obsTone === 'critical'
      ? 'Nguy cơ cao'
      : obsTone === 'caution'
        ? 'Cần kiểm chứng'
        : vi.workspace.entityStatus[observation.status];
  return (
    <article
      className="ws-observation"
      data-supported={supported}
      data-risk={obsTone}
    >
      <div className="ws-observation-top">
        <div className="flex items-center gap-2">
          <FileCheck2
            className="shrink-0 text-primary"
            size={16}
            aria-hidden="true"
          />
          <h3 className="font-semibold">{observation.labelVi}</h3>
        </div>
        <span
          className="ws-risk-pill"
          data-level={
            obsTone === 'critical'
              ? 'critical'
              : obsTone === 'caution'
                ? 'caution'
                : 'info'
          }
        >
          {obsBadge}
        </span>
      </div>
      <blockquote className="ws-observation-quote">
        {observation.summaryVi}
      </blockquote>
      {observation.uncertaintyVi && (
        <p className="mt-2 text-caption">{observation.uncertaintyVi}</p>
      )}
      <div className="mt-2 flex flex-wrap gap-2">
        {evidence.map((item) => {
          const globalIndex = run.evidence.findIndex((e) => e.id === item.id);
          return (
            <button
              className="ws-evidence-link"
              key={item.id}
              onClick={() => onEvidence(item.utteranceId)}
            >
              {vi.workspace.evidence +
                ' #' +
                (globalIndex >= 0 ? globalIndex + 1 : 1) +
                vi.workspace.separator}
              {formatDuration(
                run.transcript.find(
                  (utterance) => utterance.id === item.utteranceId,
                )?.startedAtMs ?? 0,
              )}
            </button>
          );
        })}
      </div>
    </article>
  );
}

export function RiskAlertCard({
  run,
  compact = false,
  concise = false,
  pending = false,
  onEvidence,
  onDetails,
}: {
  run: SelfTestRun;
  compact?: boolean;
  concise?: boolean;
  pending?: boolean;
  onEvidence?: () => void;
  onDetails?: () => void;
}) {
  const historical = ['completed', 'stopped', 'failed'].includes(run.status);
  const policy = historical
    ? selectHistoricalPolicy(run)
    : selectActivePolicy(run);
  const latest = selectLatestPolicy(run);
  const tacticLabels = policy
    ? [
        ...new Set([
          ...policy.reasonCodes
            .map(
              (code) =>
                run.observations.find((item) => item.code === code)?.labelVi,
            )
            .filter((label): label is string => Boolean(label)),
          ...run.observations
            .filter((o) =>
              run.evidence.some(
                (e) =>
                  o.evidenceIds.includes(e.id) && e.assertionType !== 'negated',
              ),
            )
            .map((o) => o.labelVi),
        ]),
      ]
    : [];
  const reasonText =
    ((compact || concise) && policy?.actionVi
      ? policy.summaryVi.replace(policy.actionVi, '').trim()
      : policy?.summaryVi) ??
    (latest ? vi.workspace.withdrawn : vi.workspace.policyEmpty);
  return (
    <section
      className={compact ? 'ws-phone-alert' : 'ws-card ws-policy'}
      data-level={policy?.level ?? 'info'}
      aria-label={vi.workspace.policy}
    >
      {!compact && (
        <div className="ws-policy-header">
          <h2 className="ws-card-title">
            <Scale size={20} aria-hidden="true" />
            {vi.workspace.policy}
          </h2>
          {policy && (
            <span className="ws-risk-pill" data-level={policy.level}>
              {policy.labelVi}
            </span>
          )}
        </div>
      )}
      {historical ? (
        !compact && policy ? null : (
          <strong>{policy?.labelVi ?? vi.result.noConclusion}</strong>
        )
      ) : (
        <ProtectionStatus run={run} pending={pending} />
      )}
      {run.degradation && (
        <p role="status" className="ws-risk-interruption">
          {run.degradation.messageVi} {run.degradation.userImpactVi}
        </p>
      )}
      {!compact && tacticLabels.length > 0 && policy?.level !== 'info' && (
        <div className="ws-policy-tactics">
          {tacticLabels.map((label) => (
            <span
              className="ws-tactic-chip"
              key={label}
              data-level={policy?.level}
            >
              {label}
            </span>
          ))}
        </div>
      )}
      {(compact || concise) && policy && policy.level !== 'info' && (
        <p className="ws-policy-section-label">{vi.workspace.dangerWhy}</p>
      )}
      <p className="ws-policy-reason">{reasonText}</p>
      {(compact || concise) && policy?.actionVi && policy.level !== 'info' && (
        <div className="ws-immediate-action" data-level={policy.level}>
          <strong>{vi.workspace.dangerAction}</strong>
          <p>{policy.actionVi}</p>
        </div>
      )}
      {onEvidence && policy && (
        <Button
          variant="outline"
          className="ws-policy-action"
          onClick={onEvidence}
        >
          {vi.workspace.inspect}
        </Button>
      )}
      {onDetails && policy && (
        <Button
          variant="ghost"
          className="ws-policy-action"
          onClick={onDetails}
        >
          {vi.warning.open}
        </Button>
      )}
      {!compact && !concise && run.policyDecisions.length > 0 && (
        <details className="ws-decision-details">
          <summary>{vi.workspace.decisionDetails}</summary>
          {policy && (
            <dl className="ws-policy-meta">
              <div>
                <dt>{vi.workspace.supporting}</dt>
                <dd>{policy.observationIds.length}</dd>
              </div>
              <div>
                <dt>{vi.workspace.version}</dt>
                <dd>{policy.policyVersion}</dd>
              </div>
              <div>
                <dt>{vi.workspace.reasons}</dt>
                <dd>
                  {policy.reasonCodes
                    .map(
                      (code) =>
                        run.observations.find((item) => item.code === code)
                          ?.labelVi ?? code,
                    )
                    .join(vi.workspace.separator)}
                </dd>
              </div>
              <div>
                <dt>{vi.workspace.final}</dt>
                <dd>
                  <time dateTime={policy.issuedAt}>
                    {new Date(policy.issuedAt).toLocaleTimeString('vi-VN', {
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit',
                      timeZone: 'Asia/Ho_Chi_Minh',
                    })}
                  </time>
                </dd>
              </div>
            </dl>
          )}
          <ol className="ws-policy-history">
            {run.policyDecisions.map((item) => (
              <li key={item.id}>
                <strong>{item.labelVi}</strong>
                {item.id !== policy?.id && <p>{vi.workspace.withdrawn}</p>}
              </li>
            ))}
          </ol>
        </details>
      )}
    </section>
  );
}

export { RiskAlertCard as PolicyDecisionCard };

export function UncertaintyCard({ detailed = false }: { detailed?: boolean }) {
  return (
    <section
      className={'ws-card ws-uncertainty' + (detailed ? ' ws-unverified' : '')}
    >
      <h2 className="ws-card-title">
        <CircleHelp size={18} aria-hidden="true" />
        {detailed ? vi.workspace.unverified : vi.workspace.uncertainty}
      </h2>
      {detailed ? (
        <ul>
          {vi.workspace.unverifiedItems.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      ) : (
        <p className="text-small leading-relaxed text-muted-foreground">
          {vi.workspace.uncertaintyCopy}
        </p>
      )}
    </section>
  );
}

export function WarningDetails({
  run,
  findings = selectPolicyFindings(run),
}: {
  run: SelfTestRun;
  findings?: ReturnType<typeof selectPolicyFindings>;
}) {
  const renderQuote = (item: (typeof findings.evidence)[number]) => {
    const utterance = run.transcript.find(
      (utterance) => utterance.id === item.utteranceId,
    );
    return (
      <details key={item.id} className="ws-phone-evidence ws-warning-quote">
        <summary>
          <span className="ws-evidence-meta">
            {(utterance?.speakerLabelVi ?? vi.disclosure.caller) +
              vi.workspace.separator +
              formatDuration(utterance?.startedAtMs ?? 0)}
          </span>
          <q>{item.quote}</q>
          <span className="ws-evidence-target">{vi.warning.viewUtterance}</span>
        </summary>
        <p className="ws-phone-utterance">
          {utterance?.text ?? vi.warning.evidenceUnavailable}
        </p>
        <AssertionBadge assertion={item.assertionType} />
        {utterance?.confidence !== undefined && utterance.confidence < 0.8 && (
          <p className="ws-evidence-uncertainty">
            {vi.workspace.lowConfidence}
          </p>
        )}
      </details>
    );
  };
  return (
    <div className="ws-warning-details">
      {!findings.evidence.length && (
        <p role="alert" className="ws-degraded">
          {vi.warning.evidenceUnavailable}
        </p>
      )}
      <section className="ws-card">
        <h2 className="ws-card-title">{vi.workspace.observedSigns}</h2>
        <ul className="ws-warning-signs">
          {findings.observations.map((item) => (
            <li key={item.id}>
              <TriangleAlert size={20} aria-hidden="true" />
              <span>
                {item.labelVi}
                {item.uncertaintyVi && (
                  <small className="ws-evidence-uncertainty">
                    {item.uncertaintyVi}
                  </small>
                )}
              </span>
            </li>
          ))}
        </ul>
      </section>
      <section className="ws-card">
        <h2 className="ws-card-title">{vi.workspace.callEvidence}</h2>
        {findings.evidence.slice(-1).map(renderQuote)}
        {findings.evidence.length > 1 && (
          <details className="ws-more-evidence">
            <summary>{vi.workspace.moreEvidence}</summary>
            {findings.evidence.slice(0, -1).map(renderQuote)}
          </details>
        )}
      </section>
      <UncertaintyCard detailed />
    </div>
  );
}

export function AiPanels({
  run,
  onEvidence,
  scenario,
  onWarning,
  pending = false,
  hideRisk = false,
}: {
  hideRisk?: boolean;
  run: SelfTestRun;
  onEvidence: (id: string) => void;
  scenario?: ScenarioDefinition;
  onWarning?: () => void;
  pending?: boolean;
}) {
  return (
    <div className="ws-ai-stack">
      {selectIsDegraded(run) && (
        <div role="alert" className="ws-degraded">
          <TriangleAlert size={18} aria-hidden="true" />
          <div>
            <strong>{vi.workspace.protection.degraded}</strong>
            {run.degradation?.messageVi && <p>{run.degradation.messageVi}</p>}
            {run.degradation?.userImpactVi && (
              <p>{run.degradation.userImpactVi}</p>
            )}
          </div>
        </div>
      )}
      {!hideRisk && (
        <RiskAlertCard
          run={run}
          pending={pending}
          onDetails={onWarning}
          onEvidence={() => {
            const item = selectPolicyFindings(run).evidence.at(-1);
            if (item) onEvidence(item.utteranceId);
          }}
        />
      )}
      <section className="ws-card">
        <h2 className="ws-card-title">
          <FileCheck2 size={17} aria-hidden="true" />
          {vi.workspace.observations}
          <span className="ws-count">{run.observations.length}</span>
        </h2>
        {run.observations.length ? (
          run.observations.map((item) => (
            <ObservationCard
              key={item.id}
              observation={item}
              run={run}
              onEvidence={onEvidence}
            />
          ))
        ) : (
          <p className="ws-empty">{vi.workspace.observationsEmpty}</p>
        )}
      </section>
      <UncertaintyCard />
      <KnowledgePanel policy={selectActivePolicy(run)} />
      <InvestigationPanel run={run} />
      {(selectActivePolicy(run) ||
        run.userDecisions?.at(-1)?.action === 'end_and_verify') && (
        <details className="ws-card ws-agent-report">
          <summary>{vi.warning.analysisDetails}</summary>
          {selectActivePolicy(run) && <WarningDetails run={run} />}
          <VerificationGuidance
            emergency={scenario?.id === 'family-emergency'}
          />
        </details>
      )}
      {scenario && (
        <section className="ws-card">
          <h2 className="ws-card-title">{vi.workspace.capability}</h2>
          <p className="text-small text-muted-foreground">
            {scenario.testGoalVi}
          </p>
          <ScenarioCapabilities ids={scenario.capabilityIds} className="mt-3" />
        </section>
      )}
    </div>
  );
}
