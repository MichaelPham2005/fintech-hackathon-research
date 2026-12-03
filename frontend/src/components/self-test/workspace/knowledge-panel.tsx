import type { PolicyDecision } from '@/domain/shared/analysis';
import type { KnowledgePresentation } from '@/domain/self-test/knowledge';
import { vi } from '@/i18n/vi';

export function KnowledgePanel({ policy, knowledge: suppliedKnowledge }: {
  policy?: PolicyDecision; knowledge?: KnowledgePresentation;
}) {
  if (!policy && !suppliedKnowledge) return null;
  const knowledge = suppliedKnowledge ?? policy?.knowledge;
  const sources = new Map(
    knowledge?.sources.map((source) => [source.id, source]),
  );
  return (
    <section className="ws-card space-y-3" aria-label={vi.knowledge.title}>
      <h2 className="ws-card-title">{vi.knowledge.title}</h2>
      {knowledge?.status === 'available' ? (
        <>
          <p className="text-small text-muted-foreground">
            {vi.knowledge.intro}
          </p>
          {knowledge.cards.map((card) => (
            <article key={card.id} className="space-y-2 border-t pt-3">
              <p className="font-semibold">{card.statementVi}</p>
              <p className="text-small text-muted-foreground">
                {card.scopeLimitVi}
              </p>
              <details>
                <summary className="cursor-pointer text-small">
                  {vi.knowledge.sources}
                </summary>
                <ul className="space-y-3 pt-2">
                  {card.sourceIds.map((id) => {
                    const source = sources.get(id);
                    if (!source) return null;
                    return (
                      <li key={id} className="space-y-1 text-small">
                        <p>{source.scopeVi}</p>
                        {card.citations
                          .filter((citation) => citation.sourceId === id)
                          .map((citation) => (
                            <blockquote key={citation.quoteVi}>
                              {citation.quoteVi}
                            </blockquote>
                          ))}
                        <p className="text-muted-foreground">
                          {vi.knowledge.checked +
                            vi.workspace.space +
                            source.checkedAt}
                        </p>
                        <a
                          className="ws-evidence-link"
                          href={source.url}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {source.publisher +
                            vi.workspace.separator +
                            source.titleVi}
                        </a>
                      </li>
                    );
                  })}
                </ul>
                <p className="mt-2 text-caption text-muted-foreground">
                  {vi.knowledge.version +
                    vi.workspace.space +
                    card.version +
                    vi.workspace.separator +
                    vi.knowledge.reviewed +
                    vi.workspace.space +
                    card.reviewedAt}
                </p>
              </details>
            </article>
          ))}
          {knowledge.verificationRoutes.length > 0 && (
            <div className="space-y-2 border-t pt-3">
              <h3 className="font-semibold">{vi.knowledge.routes}</h3>
              <ul className="space-y-2 text-small">
                {knowledge.verificationRoutes.map((route) => (
                  <li key={route.id}>
                    {route.url ? (
                      <a
                        className="ws-evidence-link"
                        href={route.url}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {route.labelVi}
                      </a>
                    ) : (
                      <span>{route.labelVi}</span>
                    )}
                    <p className="text-muted-foreground">
                      {route.scopeLimitVi}
                    </p>
                    {route.organizationVi && <p>{route.organizationVi}</p>}
                    {route.lookupInstructionsVi && <p>{route.lookupInstructionsVi}</p>}
                    {route.freshnessStatus && (
                      <p className="text-caption text-muted-foreground">
                        {vi.knowledge.freshness[route.freshnessStatus]}
                        {route.checkedAt && ' · ' + route.checkedAt}
                      </p>
                    )}
                    <details>
                      <summary className="cursor-pointer">
                        {vi.knowledge.sources}
                      </summary>
                      <ul>
                        {route.sourceIds.map((id) => {
                          const source = sources.get(id);
                          return (
                            source && (
                              <li key={id}>
                                <a
                                  className="ws-evidence-link"
                                  href={source.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                >
                                  {source.publisher +
                                    vi.workspace.separator +
                                    source.titleVi}
                                </a>
                              </li>
                            )
                          );
                        })}
                      </ul>
                      <p className="text-caption text-muted-foreground">
                        {vi.knowledge.version +
                          vi.workspace.space +
                          route.version +
                          vi.workspace.separator +
                          vi.knowledge.reviewed +
                          vi.workspace.space +
                          route.reviewedAt}
                      </p>
                    </details>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {knowledge.gaps.length > 0 && (
            <p className="text-small text-muted-foreground">
              {vi.knowledge.partial}
            </p>
          )}
        </>
      ) : (
        <p className="text-small text-muted-foreground">
          {(knowledge?.status === 'pending_review'
            ? vi.knowledge.pending
            : vi.knowledge.unavailable) +
            vi.workspace.space +
            vi.knowledge.genericAdvice}
        </p>
      )}
      {!!knowledge?.gaps.length && (
        <details className="text-small">
          <summary className="cursor-pointer">{vi.knowledge.gaps}</summary>
          <ul className="space-y-1 pt-2">
            {knowledge.gaps.map((gap) => (
              <li key={gap.kind + gap.id}>
                {gap.id + ' · ' + vi.knowledge.gapStatus[gap.status]}
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
