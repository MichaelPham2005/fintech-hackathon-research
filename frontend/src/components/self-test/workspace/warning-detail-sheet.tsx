'use client';
import { useRef, useState } from 'react';
import { ShieldAlert } from 'lucide-react';
import type { SelfTestRun, UserAction } from '@/domain/self-test/run';
import {
  selectActivePolicy,
  selectCanContinueProtection,
} from '@/domain/self-test/selectors';
import { vi } from '@/i18n/vi';
import { ExecutionModeBadge } from '@/components/feedback/execution-mode-badge';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetDescription,
} from '@/components/ui/sheet';
import { WarningDetails } from './ai-panels';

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
export function WarningDetailSheet({
  run,
  open,
  onClose,
  onEvidence,
  onAction,
  pending,
  canContinue = true,
  emergency = false,
  actionError = false,
}: {
  run: SelfTestRun;
  open: boolean;
  onClose: () => void;
  onEvidence: (id: string) => void;
  onAction: (action: UserAction) => Promise<boolean>;
  pending: boolean;
  canContinue?: boolean;
  emergency?: boolean;
  actionError?: boolean;
}) {
  const policy = selectActivePolicy(run);
  const opener = useRef<HTMLElement | null>(null);
  const evidenceTarget = useRef<string | null>(null);
  const [guidanceFor, setGuidanceFor] = useState<string>();
  const guidance = guidanceFor === (policy?.id ?? 'unavailable');
  return (
    <Sheet
      open={open}
      onOpenChange={(value) => {
        if (!value) onClose();
      }}
    >
      <SheetContent
        className="ws-alert-sheet"
        data-level={policy?.level}
        onOpenAutoFocus={() => {
          setGuidanceFor(undefined);
          opener.current =
            document.activeElement instanceof HTMLElement &&
            document.activeElement !== document.body
              ? document.activeElement
              : null;
          evidenceTarget.current = null;
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          const row = evidenceTarget.current
            ? document.getElementById('utterance-' + evidenceTarget.current)
            : null;
          const target =
            row ??
            (opener.current?.isConnected && !opener.current.matches(':disabled')
              ? opener.current
              : document.querySelector<HTMLElement>('.ws-header h1'));
          target?.focus({ preventScroll: true });
        }}
      >
        <div className="ws-warning-heading">
          <span className="ws-warning-level">
            <ShieldAlert size={16} aria-hidden="true" />
            {policy?.labelVi ?? vi.workspace.protection.withdrawing}
          </span>
          <SheetTitle>
            {guidance ? vi.warning.guidanceTitle : vi.workspace.warningTitle}
          </SheetTitle>
          <SheetDescription>
            {policy ? policy.summaryVi : vi.warning.evidenceUnavailable}
          </SheetDescription>
          <ExecutionModeBadge mode={run.mode} />
          <div
            className="sr-only"
            role={policy?.level === 'critical' ? 'alert' : undefined}
            aria-live="assertive"
          >
            {policy?.level === 'critical' ? policy.summaryVi : ''}
          </div>
        </div>
        {guidance ? (
          <>
            <VerificationGuidance emergency={emergency} />
            <Button variant="outline" onClick={() => setGuidanceFor(undefined)}>
              {vi.warning.back}
            </Button>
          </>
        ) : (
          <WarningDetails
            run={run}
            onEvidence={(id) => {
              evidenceTarget.current = id;
              onEvidence(id);
              onClose();
            }}
          />
        )}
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
          <div className="ws-warning-secondary">
            <Button
              variant="outline"
              disabled={
                pending || !canContinue || !selectCanContinueProtection(run)
              }
              onClick={async () => {
                if (await onAction('continue_protected')) onClose();
              }}
            >
              {vi.warning.continue}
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
          {!guidance && (
            <Button
              variant="ghost"
              onClick={() => setGuidanceFor(policy?.id ?? 'unavailable')}
            >
              {vi.warning.guidance}
            </Button>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
