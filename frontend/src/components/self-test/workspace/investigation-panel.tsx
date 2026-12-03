import type { SelfTestRun } from '@/domain/self-test/run';
import { isInvestigationCurrent } from '@/domain/self-test/investigation';
import { vi } from '@/i18n/vi';
import { KnowledgePanel } from './knowledge-panel';

export function InvestigationPanel({ run }: { run: SelfTestRun }) {
  const records = run.investigations ?? [];
  if (!records.length || run.protectionStoppedAt) return null;
  const latest = records.at(-1)!;
  const complete =
    latest.status === 'complete' && isInvestigationCurrent(run, latest);
  return (
    <section className="ws-card space-y-3" aria-label={vi.investigation.title}>
      <h2 className="ws-card-title">{vi.investigation.title}</h2>
      <p className="text-small text-muted-foreground">
        {vi.investigation.intro}
      </p>
      <p role="status">{vi.investigation.status[latest.status]}</p>
      {latest.errorCode && (
        <p className="text-small">
          {vi.investigation.errors[latest.errorCode]}
        </p>
      )}
      {latest.context && isInvestigationCurrent(run, latest) && (
        <details>
          <summary className="cursor-pointer text-small">
            {vi.investigation.context}
          </summary>
          <p className="text-small">
            {vi.investigation.hypotheses +
              ' · ' +
              latest.context.hypotheses.join(', ')}
          </p>
          <h3 className="mt-2 font-semibold">{vi.investigation.supporting}</h3>
          <ul>
            {latest.context.supportingRefs.map((ref) => (
              <li key={ref.findingId + ref.spanId}>
                <p className="text-caption">
                  {vi.investigation.timelineSpeaker[ref.speaker]}
                </p>
                <q>{ref.quoteVi}</q>
              </li>
            ))}
          </ul>
          <h3 className="mt-2 font-semibold">{vi.investigation.opposing}</h3>
          <ul>
            {latest.context.opposingRefs.map((ref) => (
              <li key={ref.findingId + ref.spanId}>
                <p className="text-caption">
                  {vi.investigation.timelineSpeaker[ref.speaker]}
                </p>
                <q>{ref.quoteVi}</q>
                <p className="text-caption">
                  {vi.investigation.referenceStatus[ref.validity]}
                </p>
              </li>
            ))}
          </ul>
          <h3 className="mt-2 font-semibold">{vi.investigation.unknowns}</h3>
          <ul>
            {latest.context.unknowns.map((unknown) => (
              <li key={unknown} className="text-small">
                {unknown}
              </li>
            ))}
          </ul>
        </details>
      )}
      {complete && <KnowledgePanel knowledge={latest.knowledge} />}
      {latest.status === 'unavailable' && (
        <KnowledgePanel knowledge={latest.knowledge} />
      )}
      <details>
        <summary className="cursor-pointer text-small">
          {vi.investigation.traces}
        </summary>
        <ol className="space-y-4 pt-3">
          {[...records].reverse().map((record) => (
            <li className="space-y-2 border-t pt-3" key={record.id}>
              <p className="font-semibold">
                {vi.investigation.status[record.status]}
              </p>
              <p className="text-small">{record.reasonVi}</p>
              <p className="text-caption text-muted-foreground">
                {vi.investigation.synthesis +
                  ' · ' +
                  record.synthesisCount +
                  '/1'}
              </p>
              {record.timings && (
                <p className="text-caption">
                  {vi.investigation.duration +
                    ' · ' +
                    Math.round(record.timings.totalMs) +
                    ' ms'}
                </p>
              )}
              <ol className="space-y-3">
                {record.toolCalls.map((call) => (
                  <li key={call.id} className="space-y-1 text-small">
                    <strong>{vi.investigation.tools[call.toolId]}</strong>
                    <p>{call.reasonVi}</p>
                    <p>{vi.investigation.toolStatus[call.status]}</p>
                    {call.errorCode && (
                      <p>{vi.investigation.errors[call.errorCode]}</p>
                    )}
                    <details>
                      <summary className="cursor-pointer">
                        {vi.investigation.query}
                      </summary>
                      <pre className="whitespace-pre-wrap break-words text-caption">
                        {JSON.stringify(call.query, null, 2)}
                      </pre>
                    </details>
                    {!!call.resultIds.length && (
                      <p>
                        {vi.investigation.result +
                          ' · ' +
                          call.resultIds.join(', ')}
                      </p>
                    )}
                    {call.latencyMs !== undefined && (
                      <p className="text-caption">
                        {Math.round(call.latencyMs) + ' ms'}
                      </p>
                    )}
                    {!!call.sourceRefs.length && (
                      <details>
                        <summary className="cursor-pointer">
                          {vi.investigation.sources}
                        </summary>
                        <ul className="space-y-2 pt-2">
                          {call.sourceRefs.map((source) => (
                            <li key={source.id}>
                              <a
                                className="ws-evidence-link"
                                href={source.url}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                {source.publisher + ' · ' + source.id}
                              </a>
                              <p className="text-caption">
                                {vi.knowledge.checked +
                                  ' · ' +
                                  source.checkedAt}
                              </p>
                              <code className="break-all text-caption">
                                {source.version}
                              </code>
                            </li>
                          ))}
                        </ul>
                      </details>
                    )}
                  </li>
                ))}
              </ol>
            </li>
          ))}
        </ol>
      </details>
    </section>
  );
}
