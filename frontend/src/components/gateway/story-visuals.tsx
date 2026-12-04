'use client';

import Image from 'next/image';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock3,
  Radio,
  ShieldCheck,
  Sparkles,
  Users,
  Wallet,
} from 'lucide-react';
import { vi } from '@/i18n/vi';
import {
  businessEcosystem,
  defenseStages,
  marketMetrics,
  realCaseData,
  references,
  roadmapMilestones,
} from './story-data';

const copy = vi.landing.redesign;

function InlineRef({ id }: { id: (typeof references)[number]['id'] }) {
  const source = references.find((item) => item.id === id)!;
  return (
    <a
      href={source.href}
      target="_blank"
      rel="noreferrer"
      className="source-link"
      aria-label={`${id}: ${source.title}`}
    >
      {`${copy.openBracket}${id}${copy.closeBracket}`}
    </a>
  );
}

export function RealCaseVisual() {
  return (
    <div className="case-visual-card">
      <div className="case-media-col">
        <div className="case-image-frame">
          <Image
            src="/images/landing/case-dong-nai.jpg"
            alt={copy.caseImageAlt}
            width={960}
            height={540}
            priority
            className="case-illustration"
          />
          <div className="case-media-badges">
            <span className="case-badge">
              <AlertTriangle size={13} aria-hidden="true" />
              {realCaseData.badge}
            </span>
            <span className="case-loss-pill">{copy.caseLossPill}</span>
          </div>
        </div>
        <h3 className="case-headline">{realCaseData.headline}</h3>
        <p className="case-source">{realCaseData.sourceNote}</p>
      </div>

      <ol className="case-vertical-steps" aria-label={copy.caseStepsAria}>
        {realCaseData.steps.map((item) => (
          <li key={item.step} className={`case-step is-${item.state}`}>
            <div className="case-step-head">
              <span className="case-step-num">{item.step}</span>
              <h4>{item.phase}</h4>
            </div>
            <p>{item.detail}</p>
            {'callout' in item && item.callout && (
              <div className="case-intervention-tag">
                <ShieldCheck size={14} aria-hidden="true" />
                <span>{item.callout}</span>
              </div>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}

export function MarketMetricsGrid() {
  return (
    <div
      className="market-metrics-grid"
      role="list"
      aria-label={copy.marketCardsAria}
    >
      {marketMetrics.map((metric) => (
        <article
          key={metric.id}
          role="listitem"
          className={`market-metric-card is-${metric.tone}`}
        >
          <div className="market-metric-top">
            <strong>{metric.figure}</strong>
            <span className="market-metric-source">
              {metric.sourceLabel} <InlineRef id={metric.refId} />
            </span>
          </div>
          <h3>{metric.label}</h3>
          {metric.barPct !== null && (
            <div className="market-bar-track" aria-hidden="true">
              <span
                className={`market-bar-fill is-${metric.tone}`}
                style={{ width: `${metric.barPct}%` }}
              />
            </div>
          )}
          <p className="story-caption">{metric.scope}</p>
        </article>
      ))}
    </div>
  );
}

export function DefenseGapDiagram() {
  return (
    <div
      className="defense-gap-grid"
      role="list"
      aria-label={copy.defenseStagesAria}
    >
      {defenseStages.map((item, idx) => (
        <div
          key={item.stage}
          role="listitem"
          className={`defense-stage-card${item.highlight ? ' is-ours' : ''}`}
        >
          <div className="defense-stage-head">
            <span className="defense-stage-label">{item.stage}</span>
            {item.highlight && (
              <span className="defense-our-badge">
                <ShieldCheck size={14} aria-hidden="true" />
                {copy.defenseOurBadge}
              </span>
            )}
          </div>
          <h3>{item.title}</h3>
          <p className="defense-players">{item.players}</p>
          <div className="defense-rows">
            <p className="defense-strength">
              <strong>{copy.defenseStrengthLabel}</strong> {item.strength}
            </p>
            <p className="defense-limit">
              <strong>{copy.defenseLimitLabel}</strong> {item.gap}
            </p>
          </div>
          {idx < defenseStages.length - 1 && (
            <span className="defense-connector" aria-hidden="true">
              <ArrowRight size={16} />
            </span>
          )}
        </div>
      ))}
    </div>
  );
}

const roleIcons = [Users, Radio, Building2];

export function BusinessEcosystemDiagram() {
  return (
    <div className="biz-ecosystem">
      <div
        className="biz-roles-grid"
        role="list"
        aria-label={copy.bizRolesAria}
      >
        {businessEcosystem.roles.map((item, idx) => {
          const Icon = roleIcons[idx];
          return (
            <div key={item.role} role="listitem" className="biz-role-card">
              <div className="biz-role-top">
                <span className="biz-role-icon" aria-hidden="true">
                  <Icon size={17} />
                </span>
                <span className="biz-role-badge">{item.badge}</span>
              </div>
              <h3>{item.role}</h3>
              <p className="biz-role-who">{item.who}</p>
              <p className="biz-role-value">{item.value}</p>
              {idx < businessEcosystem.roles.length - 1 && (
                <span className="biz-role-arrow" aria-hidden="true">
                  <ArrowRight size={14} />
                </span>
              )}
            </div>
          );
        })}
      </div>

      <div className="biz-revenue-grid">
        {businessEcosystem.revenueModels.map((model) => (
          <div
            key={model.title}
            className={`biz-revenue-card${model.primary ? ' is-primary' : ''}`}
          >
            <div className="biz-revenue-head">
              <Wallet size={16} aria-hidden="true" />
              <h4>{model.title}</h4>
            </div>
            <p className="biz-revenue-pricing">{model.pricing}</p>
            <p className="biz-revenue-note">{model.note}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function RoadmapTimeline() {
  return (
    <ol className="roadmap-grid" aria-label={copy.roadmapAria}>
      {roadmapMilestones.map((milestone) => (
        <li
          key={milestone.phase}
          className={`roadmap-card is-${milestone.status}`}
        >
          <div className="roadmap-head">
            <span className="roadmap-time">
              {milestone.status === 'done' ? (
                <CheckCircle2 size={14} aria-hidden="true" />
              ) : milestone.status === 'next' ? (
                <Sparkles size={14} aria-hidden="true" />
              ) : (
                <Clock3 size={14} aria-hidden="true" />
              )}
              {milestone.time}
            </span>
            <span className={`roadmap-status is-${milestone.status}`}>
              {milestone.statusLabel}
            </span>
          </div>
          <h3>{milestone.title}</h3>
          <ul className="roadmap-items">
            {milestone.items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <p className="roadmap-gate">{milestone.gate}</p>
        </li>
      ))}
    </ol>
  );
}
