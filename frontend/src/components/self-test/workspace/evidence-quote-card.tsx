import type {
  AssertionType,
  EvidenceReference,
  SelfTestRun,
} from '@/domain/self-test/run';
import { isEvidenceGrounded } from '@/domain/self-test/selectors';
import { formatDuration } from '@/lib/format-duration';
import { vi } from '@/i18n/vi';
import { cn } from '@/lib/cn';

export function AssertionBadge({ assertion }: { assertion?: AssertionType }) {
  return assertion ? (
    <span className="ws-tag" data-assertion={assertion}>
      {vi.workspace.assertions[assertion]}
    </span>
  ) : null;
}
export function EvidenceQuoteCard({
  evidence,
  run,
  onSelect,
  className,
}: {
  evidence: EvidenceReference;
  run: SelfTestRun;
  onSelect: (id: string) => void;
  className?: string;
}) {
  const utterance = run.transcript.find(
    (item) => item.id === evidence.utteranceId,
  );
  const grounded = isEvidenceGrounded(run, evidence);
  const status =
    evidence.status === 'validated' && !grounded
      ? 'candidate'
      : evidence.status;
  const linkedObservations = run.observations.filter((item) =>
    item.evidenceIds.includes(evidence.id),
  );
  const notes = linkedObservations.flatMap((item) =>
    item.uncertaintyVi ? [item.uncertaintyVi] : [],
  );
  const riskTone =
    evidence.assertionType === 'negated'
      ? 'safe'
      : linkedObservations.some((o) =>
            /transfer|otp|coerc|threat|secrecy|app|remote|password|pin/i.test(
              o.code,
            ),
          )
        ? 'critical'
        : linkedObservations.length > 0
          ? 'caution'
          : 'neutral';
  const riskLabel =
    riskTone === 'safe'
      ? vi.workspace.assertions.negated
      : riskTone === 'critical'
        ? 'Nguy cơ cao'
        : riskTone === 'caution'
          ? 'Cần kiểm chứng'
          : vi.workspace.entityStatus[status];
  return (
    <button
      type="button"
      className={cn('ws-evidence-card', className)}
      data-status={status}
      data-risk={riskTone}
      onClick={() => onSelect(evidence.utteranceId)}
      disabled={!utterance}
      aria-label={
        vi.warning.viewUtterance +
        vi.workspace.separator +
        (utterance?.speakerLabelVi ?? vi.disclosure.caller) +
        vi.workspace.separator +
        formatDuration(utterance?.startedAtMs ?? 0) +
        vi.workspace.separator +
        evidence.quote
      }
    >
      <span className="ws-evidence-top">
        <span className="ws-evidence-meta">
          {(utterance?.speakerLabelVi ?? vi.disclosure.caller) +
            vi.workspace.separator +
            formatDuration(utterance?.startedAtMs ?? 0)}
        </span>
        <span
          className="ws-risk-pill"
          data-level={
            riskTone === 'critical'
              ? 'critical'
              : riskTone === 'caution'
                ? 'caution'
                : 'info'
          }
        >
          {riskLabel}
        </span>
      </span>
      <q className="ws-evidence-quote">
        <mark className="ws-evidence-mark" data-risk={riskTone}>
          {evidence.quote}
        </mark>
      </q>
      <span className="ws-evidence-footer">
        <span className="ws-warning-tags">
          {linkedObservations.map((obs) => (
            <span
              className="ws-tactic-chip"
              key={obs.id}
              data-level={
                riskTone === 'critical'
                  ? 'critical'
                  : riskTone === 'caution'
                    ? 'caution'
                    : 'info'
              }
            >
              {obs.labelVi}
            </span>
          ))}
          <AssertionBadge assertion={evidence.assertionType} />
        </span>
        {utterance && (
          <span className="ws-evidence-target">
            {vi.warning.viewUtterance + vi.workspace.arrow}
          </span>
        )}
      </span>
      {utterance?.confidence !== undefined && utterance.confidence < 0.8 && (
        <span className="ws-evidence-uncertainty">
          {vi.workspace.lowConfidence +
            vi.workspace.space +
            new Intl.NumberFormat('vi-VN', {
              style: 'percent',
              maximumFractionDigits: 0,
            }).format(utterance.confidence)}
        </span>
      )}
      {evidence.assertionType === 'uncertain' && (
        <span className="ws-evidence-uncertainty">
          {vi.workspace.assertions.uncertain}
        </span>
      )}
      {[...new Set(notes)].map((note) => (
        <span className="ws-evidence-uncertainty" key={note}>
          {note}
        </span>
      ))}
      {!utterance && <span role="alert">{vi.warning.evidenceUnavailable}</span>}
    </button>
  );
}
