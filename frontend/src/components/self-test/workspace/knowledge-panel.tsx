import type { PolicyDecision } from '@/domain/shared/analysis';
import type { KnowledgePresentation } from '@/domain/self-test/knowledge';
import { vi } from '@/i18n/vi';

export function KnowledgePanel({
  policy,
  knowledge: suppliedKnowledge,
  embedded = false,
}: {
  policy?: PolicyDecision;
  knowledge?: KnowledgePresentation;
  embedded?: boolean;
}) {
  if (!policy && !suppliedKnowledge) return null;
  const knowledge = suppliedKnowledge ?? policy?.knowledge;
  const sources = new Map(
    knowledge?.sources.map((source) => [source.id, source]),
  );
  return (
    <section
      className={embedded ? 'ws-knowledge-embedded' : 'ws-card space-y-3'}
      aria-label={vi.knowledge.title}
    >
      {!embedded && <h2 className="ws-card-title">{vi.knowledge.title}</h2>}
      {knowledge?.status === 'available' ? (
        <>
          {!embedded && (
            <p className="text-small text-muted-foreground">
              {vi.knowledge.intro}
            </p>
          )}
          {knowledge.cards.length > 0 && (
            <div className="ws-knowledge-list">
              {knowledge.cards.map((card) => (
                <article key={card.id} className="ws-knowledge-item">
                  <p className="font-semibold">{card.statementVi}</p>
                  <p className="text-small text-muted-foreground">
                    {card.scopeLimitVi}
                  </p>
                  <details className="ws-inline-disclosure">
                    <summary>{vi.knowledge.sources}</summary>
                    <ul className="ws-source-list">
                      {card.sourceIds.map((id) => {
                        const source = sources.get(id);
                        if (!source) return null;
                        return (
                          <li key={id} className="ws-source-item">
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
                            {card.citations
                              .filter((citation) => citation.sourceId === id)
                              .map((citation) => (
                                <blockquote
                                  key={citation.quoteVi}
                                  className="ws-source-quote"
                                >
                                  {citation.quoteVi}
                                </blockquote>
                              ))}
                            <span className="text-caption text-muted-foreground">
                              {vi.knowledge.checked +
                                vi.workspace.space +
                                source.checkedAt}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  </details>
                </article>
              ))}
            </div>
          )}
          {knowledge.verificationRoutes.length > 0 && (
            <div className="ws-routes-section">
              <h3 className="ws-section-subheading">{vi.knowledge.routes}</h3>
              <ul className="ws-routes-list">
                {knowledge.verificationRoutes.map((route) => (
                  <li key={route.id} className="ws-route-item">
                    <div className="ws-route-head">
                      {route.url ? (
                        <a
                          className="ws-evidence-link font-semibold"
                          href={route.url}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {route.labelVi}
                        </a>
                      ) : (
                        <span className="font-semibold">{route.labelVi}</span>
                      )}
                      {route.freshnessStatus && (
                        <span className="ws-route-badge">
                          {vi.knowledge.freshness[route.freshnessStatus]}
                        </span>
                      )}
                    </div>
                    <p className="text-small text-muted-foreground">
                      {route.lookupInstructionsVi ?? route.scopeLimitVi}
                    </p>
                    {route.sourceIds.length > 0 && (
                      <details className="ws-inline-disclosure">
                        <summary>{vi.knowledge.sources}</summary>
                        <ul className="ws-source-list">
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
                      </details>
                    )}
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
        <details className="ws-inline-disclosure">
          <summary>{vi.knowledge.gaps}</summary>
          <ul className="ws-source-list">
            {knowledge.gaps.map((gap) => (
              <li key={gap.kind + gap.id} className="text-small">
                {vi.knowledge.gapStatus[gap.status]}
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
