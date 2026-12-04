import { useEffect, useRef } from 'react';
import { FileText, Quote } from 'lucide-react';
import type { SelfTestRun, TranscriptUtterance } from '@/domain/self-test/run';
import {
  selectActivePolicy,
  selectHistoricalPolicy,
  selectUtteranceFindings,
} from '@/domain/self-test/selectors';
import { vi } from '@/i18n/vi';
import { formatDuration } from '@/lib/format-duration';
import { ObservationCard } from './ai-panels';
import { AssertionBadge, EvidenceQuoteCard } from './evidence-quote-card';
export { AssertionBadge } from './evidence-quote-card';

function highlightEvidence(text: string, quotes: string[]) {
  const ranges = quotes
    .flatMap((quote) => {
      const index = quote ? text.indexOf(quote) : -1;
      return index < 0 ? [] : [[index, index + quote.length]];
    })
    .sort((a, b) => a[0] - b[0]);
  const merged: number[][] = [];
  for (const range of ranges) {
    const last = merged.at(-1);
    if (last && range[0] <= last[1]) last[1] = Math.max(last[1], range[1]);
    else merged.push([...range]);
  }
  let offset = 0;
  const parts = [];
  for (const [start, end] of merged) {
    parts.push(
      text.slice(offset, start),
      <mark key={start}>{text.slice(start, end)}</mark>,
    );
    offset = end;
  }
  return [...parts, text.slice(offset)];
}
export function EvidenceMarker({ count }: { count: number }) {
  return count > 0 ? (
    <span className="ws-cited">
      <Quote size={12} aria-hidden="true" />
      {vi.workspace.cited + vi.workspace.separator + count}
    </span>
  ) : null;
}
export function TranscriptUtteranceRow({
  utterance,
  selected,
  evidenceCount,
  onSelect,
  rowRef,
  quotes = [],
}: {
  utterance: TranscriptUtterance;
  selected: boolean;
  evidenceCount: number;
  quotes?: string[];
  onSelect: () => void;
  rowRef: (node: HTMLButtonElement | null) => void;
}) {
  return (
    <li
      className="ws-utterance"
      data-selected={selected}
      data-speaker={utterance.speakerId}
      data-flagged={quotes.length > 0}
    >
      <button
        ref={rowRef}
        id={'utterance-' + utterance.id}
        type="button"
        className="ws-utterance-button"
        onClick={onSelect}
        aria-pressed={selected}
      >
        <span className="ws-utterance-meta">
          <strong>{utterance.speakerLabelVi}</strong>
          <span>{formatDuration(utterance.startedAtMs)}</span>
        </span>
        <span className="ws-utterance-text">
          {highlightEvidence(utterance.text, quotes)}
        </span>
        <span className="ws-utterance-footer">
          <span>
            {utterance.isFinal ? vi.workspace.final : vi.workspace.interim}
          </span>
          <EvidenceMarker count={evidenceCount} />
        </span>
        {selected && (
          <span className="mt-3 flex flex-wrap gap-2">
            <AssertionBadge assertion={utterance.assertionType} />
            {utterance.retractedAt && (
              <span className="ws-tag">{vi.workspace.corrected}</span>
            )}
          </span>
        )}
        {utterance.confidence !== undefined && utterance.confidence < 0.8 && (
          <span className="mt-2 block text-caption text-status-caution">
            {vi.workspace.lowConfidence}
          </span>
        )}
      </button>
    </li>
  );
}
export function TranscriptTimeline({
  run,
  selectedId,
  onSelect,
  selectionVersion = 0,
}: {
  run: SelfTestRun;
  selectedId?: string;
  onSelect: (id: string) => void;
  selectionVersion?: number;
}) {
  const terminal = ['completed', 'stopped', 'failed'].includes(run.status);
  const policy =
    selectActivePolicy(run) ??
    (terminal ? selectHistoricalPolicy(run) : undefined);
  const riskEvidenceIds = new Set(
    policy && policy.level !== 'info'
      ? run.observations
          .filter(
            (o) =>
              o.status === 'validated' && policy.observationIds.includes(o.id),
          )
          .flatMap((o) => o.evidenceIds)
      : [],
  );
  const riskEvidence = run.evidence.filter(
    (e) =>
      e.status === 'validated' &&
      e.assertionType === 'direct' &&
      riskEvidenceIds.has(e.id),
  );
  const scroll = useRef<HTMLDivElement>(null);
  const nearBottom = useRef(true);
  const rows = useRef(new Map<string, HTMLButtonElement>());
  useEffect(() => {
    const viewport = scroll.current;
    if (viewport && nearBottom.current)
      viewport.scrollTop = viewport.scrollHeight;
  }, [run.transcript]);
  useEffect(() => {
    if (!selectedId) return;
    const row = rows.current.get(selectedId);
    if (!row) return;
    row.scrollIntoView?.({
      block: 'nearest',
      behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
        ? 'instant'
        : 'smooth',
    });
    row.focus({ preventScroll: true });
    nearBottom.current = false;
  }, [selectedId, selectionVersion]);
  return (
    <section
      className="ws-card ws-transcript"
      aria-labelledby="transcript-title"
    >
      <div className="ws-transcript-header">
        <h2 id="transcript-title" className="ws-card-title">
          <FileText size={18} aria-hidden="true" />
          {vi.workspace.transcript}
          <span className="ws-count">{run.transcript.length}</span>
        </h2>
        <p className="text-caption text-muted-foreground">
          {run.mode === 'replay_real_pipeline'
            ? vi.selfTestBackend.transcript
            : vi.workspace.transcriptDescription}
        </p>
      </div>
      <div
        className="ws-transcript-scroll"
        ref={scroll}
        onScroll={() => {
          const node = scroll.current;
          if (node)
            nearBottom.current =
              node.scrollHeight - node.scrollTop - node.clientHeight < 80;
        }}
      >
        {run.transcript.length ? (
          <ol className="space-y-4">
            {[...run.transcript]
              .sort((a, b) => a.startedAtMs - b.startedAtMs)
              .map((item) => (
                <TranscriptUtteranceRow
                  key={item.id}
                  utterance={item}
                  quotes={riskEvidence
                    .filter((e) => e.utteranceId === item.id)
                    .map((e) => e.quote)}
                  selected={selectedId === item.id}
                  evidenceCount={
                    run.evidence.filter(
                      (evidence) => evidence.utteranceId === item.id,
                    ).length
                  }
                  onSelect={() => onSelect(item.id)}
                  rowRef={(node) => {
                    if (node) rows.current.set(item.id, node);
                    else rows.current.delete(item.id);
                  }}
                />
              ))}
          </ol>
        ) : (
          <div className="ws-transcript-placeholder">
            <FileText size={32} aria-hidden="true" />
            <p>{vi.workspace.transcriptEmpty}</p>
          </div>
        )}
      </div>
    </section>
  );
}
export function EvidencePanel({
  run,
  selectedId,
  onSelect,
  onClear,
}: {
  run: SelfTestRun;
  selectedId?: string;
  onSelect: (id: string) => void;
  onClear: () => void;
}) {
  const findings = selectUtteranceFindings(run, selectedId);
  return (
    <section className="ws-card" aria-labelledby="evidence-title">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="evidence-title" className="ws-card-title">
          <Quote size={17} aria-hidden="true" />
          {vi.workspace.evidence}
          <span className="ws-count">{findings.evidence.length}</span>
        </h2>
        {selectedId && (
          <button className="ws-evidence-link" onClick={onClear}>
            {vi.workspace.allEvidence}
          </button>
        )}
      </div>
      {findings.evidence.length ? (
        <div className="ws-evidence-grid">
          {findings.evidence.map((item) => (
            <EvidenceQuoteCard
              key={item.id}
              evidence={item}
              run={run}
              onSelect={onSelect}
            />
          ))}
        </div>
      ) : (
        <p className="ws-empty">{vi.workspace.evidenceEmpty}</p>
      )}
      {selectedId && (
        <div className="mt-5 border-t pt-4">
          <h3 className="mb-3 text-small font-semibold">
            {vi.workspace.findings}
          </h3>
          {findings.observations.length ? (
            findings.observations.map((item) => (
              <ObservationCard
                key={item.id}
                observation={item}
                run={run}
                onEvidence={onSelect}
              />
            ))
          ) : (
            <p className="ws-empty">{vi.workspace.findingsEmpty}</p>
          )}
        </div>
      )}
    </section>
  );
}
