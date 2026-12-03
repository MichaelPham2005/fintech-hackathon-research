'use client';
import { useEffect, useRef } from 'react';
import { ShieldAlert, FileCheck2 } from 'lucide-react';
import type {
  Observation,
  SelfTestRun,
  UserAction,
} from '@/domain/self-test/run';
import {
  selectActivePolicy,
  selectHistoricalPolicy,
  selectValidatedObservations,
  selectPolicyFindings,
} from '@/domain/self-test/selectors';
import { selectIsPartialReport } from '@/domain/self-test/report';
import { vi } from '@/i18n/vi';
import { Button } from '@/components/ui/button';
import { ActionGuidance } from './action-guidance';

export function VerificationGuidance({
  emergency = false,
}: {
  emergency?: boolean;
}) {
  return (
    <section className="ws-verification">
      <h2>{vi.warning.guidanceTitle}</h2>
      <p>{vi.warning.guidanceIntro}</p>
      <ol>
        {vi.warning.checklist.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ol>
      {emergency && (
        <p className="ws-verification-emergency">{vi.warning.emergency}</p>
      )}
    </section>
  );
}
function PhoneKeySigns({ observations }: { observations: Observation[] }) {
  return (
    <>
      {observations.length > 0 && (
        <section className="ws-phone-signs">
          <h3>{vi.warning.keySigns}</h3>
          <ul>
            {observations.slice(-2).map((item) => (
              <li key={item.id}>{item.labelVi}</li>
            ))}
          </ul>
        </section>
      )}
      <p className="ws-phone-caution">{vi.warning.phoneCaution}</p>
      <p className="ws-phone-details-hint">{vi.warning.detailsOutside}</p>
    </>
  );
}
export function PhoneWarningReport({
  run,
  onClose,
  onAction,
  pending,
  actionError = false,
  hideActions = false,
  compact = false,
}: {
  run: SelfTestRun;
  onClose: () => void;
  onAction: (action: UserAction) => Promise<boolean>;
  pending: boolean;
  actionError?: boolean;
  hideActions?: boolean;
  compact?: boolean;
}) {
  const policy = selectActivePolicy(run);
  const { observations } = selectPolicyFindings(run);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    heading.current?.closest('.ws-phone-content')?.scrollTo?.({ top: 0 });
  }, [policy?.id]);
  return (
    <section
      className="ws-phone-report"
      data-level={policy?.level}
      aria-label={vi.warning.reportTitle}
    >
      <div className="ws-warning-heading">
        <span className="ws-warning-level">
          <ShieldAlert size={16} aria-hidden="true" />
          {policy?.labelVi ?? vi.workspace.protection.withdrawing}
        </span>
        <h2 tabIndex={-1} ref={heading}>
          {policy && ['info', 'caution'].includes(policy.level)
            ? policy.labelVi
            : vi.workspace.warningTitle}
        </h2>
        <div className="ws-warning-action-box">
          <strong>{vi.workspace.dangerAction}</strong>
          <p>
            {policy
              ? (policy.actionVi ?? policy.summaryVi)
              : vi.warning.evidenceUnavailable}
          </p>
        </div>
      </div>
      {compact ? (
        observations.length > 0 && (
          <section className="ws-phone-signs">
            <h3>{vi.warning.keySigns}</h3>
            <ul className="ws-critical-signs">
              {observations.slice(-2).map((item) => (
                <li key={item.id}>{item.labelVi}</li>
              ))}
            </ul>
          </section>
        )
      ) : (
        <PhoneKeySigns observations={observations} />
      )}
      {!hideActions && (
        <PhoneWarningActions
          run={run}
          onClose={onClose}
          onAction={onAction}
          pending={pending}
          actionError={actionError}
        />
      )}
      <ActionGuidance run={run} compact />
    </section>
  );
}

export function PhoneWarningActions({
  run,
  onClose,
  onAction,
  pending,
  actionError = false,
}: {
  run: SelfTestRun;
  onClose: () => void;
  onAction: (action: UserAction) => Promise<boolean>;
  pending: boolean;
  actionError?: boolean;
}) {
  return (
    <div className="ws-warning-controls">
      {actionError && <p role="alert">{vi.workspace.commandFailed}</p>}
      <Button
        variant="destructive"
        disabled={pending}
        onClick={async () => {
          if (await onAction('end_and_verify')) onClose();
        }}
      >
        {vi.warning.end}
      </Button>
      <Button
        variant="ghost"
        disabled={pending || !!run.protectionStoppedAt}
        onClick={async () => {
          if (await onAction('stop_protection')) onClose();
        }}
      >
        {vi.warning.stop}
      </Button>
    </div>
  );
}

export function PhoneCallReport({
  run,
  actionError,
}: {
  run: SelfTestRun;
  actionError: boolean;
}) {
  const policy = selectHistoricalPolicy(run);
  const observations = selectValidatedObservations(run).filter((item) =>
    policy?.observationIds.includes(item.id),
  );
  const lastChoice = run.userDecisions?.at(-1);
  return (
    <section
      className="ws-phone-report"
      data-level={policy?.level}
      aria-label={vi.result.phoneTitle}
    >
      <div className="ws-warning-heading">
        <span className="ws-phone-report-icon">
          <FileCheck2 size={26} aria-hidden="true" />
        </span>
        <h2 tabIndex={-1}>{vi.result.phoneTitle}</h2>
        <p>
          {selectIsPartialReport(run) ? vi.result.partial : vi.result.completed}
        </p>
      </div>
      <section className="ws-card ws-phone-summary" data-level={policy?.level}>
        <h3>{policy?.labelVi ?? vi.result.noConclusion}</h3>
        {policy && <strong>{vi.workspace.dangerWhy}</strong>}
        <p>
          {policy
            ? policy.actionVi
              ? policy.summaryVi.replace(policy.actionVi, '').trim()
              : policy.summaryVi
            : vi.workspace.evidenceEmpty}
        </p>
        {policy?.actionVi && (
          <>
            <strong>{vi.workspace.dangerAction}</strong>
            <p className="ws-immediate-action">{policy.actionVi}</p>
          </>
        )}
      </section>
      {(run.degradation || run.status === 'failed') && (
        <p role="alert" className="ws-degraded">
          {run.degradation
            ? run.degradation.messageVi +
              vi.workspace.space +
              run.degradation.userImpactVi
            : vi.workspace.protection.unavailable}
        </p>
      )}
      <PhoneKeySigns observations={observations} />
      <ActionGuidance run={run} compact />
      {lastChoice && (
        <p className="ws-phone-choice">
          {vi.warning.userChoice +
            vi.workspace.separator +
            vi.warning.actions[lastChoice.action]}
        </p>
      )}
      {actionError && <p role="alert">{vi.workspace.commandFailed}</p>}
    </section>
  );
}
