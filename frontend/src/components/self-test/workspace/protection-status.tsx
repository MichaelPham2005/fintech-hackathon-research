import { LoaderCircle, Shield, ShieldAlert, ShieldOff } from 'lucide-react';
import type { SelfTestRun } from '@/domain/self-test/run';
import { selectIsDegraded } from '@/domain/self-test/selectors';
import { vi } from '@/i18n/vi';

export function ProtectionStatus({
  run,
  pending = false,
}: {
  run: SelfTestRun;
  pending?: boolean;
}) {
  if (pending) {
    return (
      <div className="ws-protection" data-protection="loading" role="status">
        <LoaderCircle
          size={18}
          className="ws-live-spinner"
          aria-hidden="true"
        />
        <span>{vi.selfTestLive.connecting}</span>
      </div>
    );
  }
  const hasActiveWarning = ['caution', 'warning', 'critical'].includes(
    run.protectionState,
  );
  const status =
    !run.protectionStoppedAt &&
    selectIsDegraded(run) &&
    !hasActiveWarning &&
    !['failed', 'stopped', 'completed'].includes(run.status)
      ? 'degraded'
      : run.protectionState;
  const Icon =
    status === 'active'
      ? Shield
      : ['not_started', 'stopped', 'unavailable'].includes(status)
        ? ShieldOff
        : ShieldAlert;
  return (
    <div
      className="ws-protection"
      data-protection={status}
      role="status"
      aria-live="polite"
    >
      <Icon size={18} aria-hidden="true" />
      <span>{vi.workspace.protection[status]}</span>
    </div>
  );
}
