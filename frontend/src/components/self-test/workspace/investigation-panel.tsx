import type { SelfTestRun } from '@/domain/self-test/run';
import {
  isInvestigationCurrent,
  type InvestigationRecord,
} from '@/domain/self-test/investigation';
import { vi } from '@/i18n/vi';
import { KnowledgePanel } from './knowledge-panel';

function formatScenarioLabel(code: string): string {
  return Object.hasOwn(vi.investigation.scenarioLabels, code)
    ? vi.investigation.scenarioLabels[
        code as keyof typeof vi.investigation.scenarioLabels
      ]
    : vi.investigation.scenarioLabels.UNKNOWN;
}

function formatOrganizationLabel(code: string): string {
  return Object.hasOwn(vi.investigation.organizationLabels, code)
    ? vi.investigation.organizationLabels[
        code as keyof typeof vi.investigation.organizationLabels
      ]
    : code;
}

function formatResultLabels(
  record: InvestigationRecord,
  resultIds: string[],
): string[] {
  const cardById = new Map(
    record.knowledge.cards.map((card) => [card.id, card.statementVi]),
  );
  const routeById = new Map(
    record.knowledge.verificationRoutes.map((route) => [
      route.id,
      route.labelVi,
    ]),
  );
  return resultIds
    .map((id) => routeById.get(id) ?? cardById.get(id))
    .filter((label): label is string => Boolean(label));
}

export function InvestigationPanel({ run }: { run: SelfTestRun }) {
  const records = run.investigations ?? [];
  if (!records.length || run.protectionStoppedAt) return null;
  const latest = records.at(-1)!;
  const current = isInvestigationCurrent(run, latest);
  const complete = latest.status === 'complete' && current;
  const hypothesisLabels = [
    ...new Set(
      (latest.context?.hypotheses ?? latest.input.scenarioIds).map(
        formatScenarioLabel,
      ),
    ),
  ];

  return (
    <section
      className="ws-card ws-investigation space-y-3"
      aria-label={vi.investigation.title}
    >
      <div className="ws-investigation-head">
        <h2 className="ws-card-title">{vi.investigation.title}</h2>
        <div className="ws-investigation-status-row">
          <span role="status" className="ws-investigation-pill">
            {vi.investigation.status[latest.status]}
          </span>
          {latest.timings && (
            <span className="ws-investigation-timing">
              {Math.round(latest.timings.totalMs) + ' ms'}
            </span>
          )}
        </div>
      </div>
      <p className="text-small text-muted-foreground">
        {vi.investigation.intro}
      </p>
      {hypothesisLabels.length > 0 && current && (
        <div className="ws-investigation-hypotheses">
          <span className="ws-goal-chips-label">
            {vi.investigation.hypotheses}
          </span>
          {hypothesisLabels.map((label) => (
            <span key={label} className="ws-investigation-chip">
              {label}
            </span>
          ))}
        </div>
      )}
      {latest.errorCode && (
        <p className="text-small">
          {vi.investigation.errors[latest.errorCode]}
        </p>
      )}
      {complete && <KnowledgePanel knowledge={latest.knowledge} embedded />}
      {latest.status === 'unavailable' && (
        <KnowledgePanel knowledge={latest.knowledge} embedded />
      )}
      {latest.context && current && (
        <details className="ws-inline-disclosure">
          <summary>{vi.investigation.context}</summary>
          <div className="ws-context-body">
            {latest.context.supportingRefs.length > 0 && (
              <div>
                <h3 className="ws-section-subheading">
                  {vi.investigation.supporting}
                </h3>
                <ul className="ws-context-list">
                  {latest.context.supportingRefs.map((ref) => (
                    <li key={ref.findingId + ref.spanId}>
                      <span className="text-caption text-muted-foreground">
                        {vi.investigation.timelineSpeaker[ref.speaker]}
                      </span>
                      <q className="ws-context-quote">{ref.quoteVi}</q>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {latest.context.opposingRefs.length > 0 && (
              <div>
                <h3 className="ws-section-subheading">
                  {vi.investigation.opposing}
                </h3>
                <ul className="ws-context-list">
                  {latest.context.opposingRefs.map((ref) => (
                    <li key={ref.findingId + ref.spanId}>
                      <span className="text-caption text-muted-foreground">
                        {vi.investigation.timelineSpeaker[ref.speaker]}
                      </span>
                      <q className="ws-context-quote">{ref.quoteVi}</q>
                      <span className="text-caption text-muted-foreground">
                        {vi.investigation.referenceStatus[ref.validity]}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {latest.context.unknowns.length > 0 && (
              <div>
                <h3 className="ws-section-subheading">
                  {vi.investigation.unknowns}
                </h3>
                <ul className="ws-context-list">
                  {latest.context.unknowns.map((unknown) => (
                    <li key={unknown} className="text-small">
                      {unknown}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </details>
      )}
      <details className="ws-inline-disclosure">
        <summary>{vi.investigation.traces}</summary>
        <ol className="ws-trace-list">
          {[...records].reverse().map((record) => {
            const sourceTitleById = new Map(
              record.knowledge.sources.map((s) => [s.id, s.titleVi]),
            );
            return (
              <li className="ws-trace-record" key={record.id}>
                <div className="ws-trace-record-head">
                  <strong>{vi.investigation.status[record.status]}</strong>
                  {record.timings && (
                    <span className="text-caption text-muted-foreground">
                      {Math.round(record.timings.totalMs) + ' ms'}
                    </span>
                  )}
                </div>
                <ol className="ws-trace-calls">
                  {record.toolCalls.map((call) => {
                    const scenarioText = [
                      ...new Set(
                        call.query.scenarioIds.map(formatScenarioLabel),
                      ),
                    ].join(', ');
                    const orgText = call.query.organizationIds
                      .map(formatOrganizationLabel)
                      .join(', ');
                    const matchedLabels = formatResultLabels(
                      record,
                      call.resultIds,
                    );
                    return (
                      <li key={call.id} className="ws-trace-call">
                        <div className="ws-trace-call-head">
                          <strong>{vi.investigation.tools[call.toolId]}</strong>
                          <span className="text-caption text-muted-foreground">
                            {vi.investigation.toolStatus[call.status]}
                            {call.latencyMs !== undefined &&
                              ' · ' + Math.round(call.latencyMs) + ' ms'}
                          </span>
                        </div>
                        {call.errorCode && (
                          <p className="text-small">
                            {vi.investigation.errors[call.errorCode]}
                          </p>
                        )}
                        {scenarioText && (
                          <p className="text-caption text-muted-foreground">
                            {vi.investigation.query + ': ' + scenarioText}
                            {orgText
                              ? ' · ' +
                                vi.investigation.organizations +
                                ': ' +
                                orgText
                              : ''}
                          </p>
                        )}
                        {call.resultIds.length > 0 && (
                          <p className="text-caption text-muted-foreground">
                            {vi.investigation.result +
                              ': ' +
                              (matchedLabels.length > 0
                                ? matchedLabels.join(', ')
                                : vi.investigation.resultCount(
                                    call.resultIds.length,
                                  ))}
                          </p>
                        )}
                        {call.sourceRefs.length > 0 && (
                          <details className="ws-inline-disclosure">
                            <summary>{vi.investigation.sources}</summary>
                            <ul className="ws-source-list">
                              {call.sourceRefs.map((source) => {
                                const title = sourceTitleById.get(source.id);
                                return (
                                  <li
                                    key={source.id}
                                    className="ws-source-item"
                                  >
                                    <a
                                      className="ws-evidence-link"
                                      href={source.url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                    >
                                      {title
                                        ? source.publisher + ' · ' + title
                                        : source.publisher}
                                    </a>
                                    <span className="text-caption text-muted-foreground">
                                      {vi.knowledge.checked +
                                        ' · ' +
                                        source.checkedAt}
                                    </span>
                                  </li>
                                );
                              })}
                            </ul>
                          </details>
                        )}
                      </li>
                    );
                  })}
                </ol>
              </li>
            );
          })}
        </ol>
      </details>
    </section>
  );
}
