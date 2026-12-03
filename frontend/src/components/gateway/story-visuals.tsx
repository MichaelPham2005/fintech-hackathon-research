'use client';

import { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { PhoneIncoming, Shield, ShieldAlert } from 'lucide-react';
import {
  latencyData,
  marketVisualData,
  nodeFlowData,
  principlesData,
} from './story-data';
import { AnimatedMetric, RevealBlock } from './story-motion';

export function StoryNodeFlow() {
  const centerX = 480;
  const centerY = 150;

  return (
    <RevealBlock className="node-flow-card">
      <div className="node-flow-header">
        <p className="act-label">{nodeFlowData.title}</p>
        <p className="story-caption">{nodeFlowData.subtitle}</p>
      </div>
      <div className="node-flow-stage" aria-hidden="true">
        <svg
          className="node-flow-svg"
          viewBox="0 0 960 300"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <radialGradient id="hubGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#0f766e" stopOpacity="0.22" />
              <stop offset="65%" stopColor="#14b8a6" stopOpacity="0.06" />
              <stop offset="100%" stopColor="#14b8a6" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx={centerX} cy={centerY} r="135" fill="url(#hubGlow)" />

          {nodeFlowData.inputs.map((item, idx) => {
            const pathId = `in-path-${idx}`;
            const d = `M 210 ${item.y} C 310 ${item.y}, 340 ${centerY}, ${centerX - 66} ${centerY}`;
            return (
              <g key={item.label}>
                <path
                  d={d}
                  stroke="rgba(20,184,166,0.1)"
                  strokeWidth="5"
                  fill="none"
                />
                <path
                  id={pathId}
                  d={d}
                  stroke="#b8cdd6"
                  strokeWidth="1.5"
                  fill="none"
                />
                <circle r="3.5" fill="#0f766e">
                  <animateMotion
                    dur={`${2.6 + idx * 0.25}s`}
                    begin={`${idx * 0.35}s`}
                    repeatCount="indefinite"
                  >
                    <mpath href={`#${pathId}`} />
                  </animateMotion>
                </circle>
                <circle r="2" fill="#14b8a6" opacity="0.55">
                  <animateMotion
                    dur={`${2.6 + idx * 0.25}s`}
                    begin={`${idx * 0.35 + 1.3}s`}
                    repeatCount="indefinite"
                  >
                    <mpath href={`#${pathId}`} />
                  </animateMotion>
                </circle>
              </g>
            );
          })}

          {nodeFlowData.outputs.map((item, idx) => {
            const pathId = `out-path-${idx}`;
            const d = `M ${centerX + 66} ${centerY} C 620 ${centerY}, 650 ${item.y}, 740 ${item.y}`;
            return (
              <g key={item.label}>
                <path
                  d={d}
                  stroke={
                    idx === 0 ? 'rgba(220,38,38,0.1)' : 'rgba(20,184,166,0.1)'
                  }
                  strokeWidth="5"
                  fill="none"
                />
                <path
                  id={pathId}
                  d={d}
                  stroke="#b8cdd6"
                  strokeWidth="1.5"
                  fill="none"
                />
                <circle r="3.5" fill={idx === 0 ? '#dc2626' : '#0f766e'}>
                  <animateMotion
                    dur={`${2.8 + idx * 0.2}s`}
                    begin={`${0.8 + idx * 0.3}s`}
                    repeatCount="indefinite"
                  >
                    <mpath href={`#${pathId}`} />
                  </animateMotion>
                </circle>
                <circle
                  r="2"
                  fill={idx === 0 ? '#f87171' : '#14b8a6'}
                  opacity="0.55"
                >
                  <animateMotion
                    dur={`${2.8 + idx * 0.2}s`}
                    begin={`${0.8 + idx * 0.3 + 1.4}s`}
                    repeatCount="indefinite"
                  >
                    <mpath href={`#${pathId}`} />
                  </animateMotion>
                </circle>
              </g>
            );
          })}
        </svg>

        <div className="node-flow-cols">
          <div className="node-flow-side">
            {nodeFlowData.inputs.map((item) => (
              <div className="node-pill-row" key={item.label}>
                <span className="node-pill">
                  <span className="node-dot" />
                  {item.label}
                </span>
                <span className="node-packet">{item.packet}</span>
              </div>
            ))}
          </div>

          <div className="node-hub">
            <div className="node-diamond node-d-top">
              <span>{nodeFlowData.hubDiamonds[0].label}</span>
            </div>
            <div className="node-diamond node-d-left">
              <span>{nodeFlowData.hubDiamonds[1].label}</span>
            </div>
            <div className="node-diamond node-d-center">
              <Shield size={22} />
            </div>
            <div className="node-diamond node-d-right">
              <span>{nodeFlowData.hubDiamonds[2].label}</span>
            </div>
            <div className="node-diamond node-d-bottom">
              <span>{nodeFlowData.hubDiamonds[3].label}</span>
            </div>
          </div>

          <div className="node-flow-side is-right">
            {nodeFlowData.outputs.map((item, idx) => (
              <div className="node-pill-row is-right" key={item.label}>
                <span
                  className={`node-packet ${idx === 0 ? 'is-critical' : ''}`}
                >
                  {item.packet}
                </span>
                <span className={`node-pill ${idx === 0 ? 'is-critical' : ''}`}>
                  {item.label}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </RevealBlock>
  );
}

export function MarketVisualSplit() {
  return (
    <div className="market-visual-split">
      <div className="scam-scene-card">
        <div className="scam-scene-top">
          <span className="scam-scene-badge">
            <span className="scam-live-dot" aria-hidden="true" />
            {marketVisualData.callBadge}
          </span>
          <PhoneIncoming size={18} aria-hidden="true" />
        </div>
        <p className="scam-scene-caller">{marketVisualData.callerName}</p>
        <blockquote className="scam-scene-quote">
          {marketVisualData.callQuote}
        </blockquote>
        <div className="scam-scene-alert">
          <ShieldAlert size={18} aria-hidden="true" />
          <span>{marketVisualData.callAlert}</span>
        </div>
        <p className="scam-scene-caption">{marketVisualData.callCaption}</p>
      </div>

      <div className="market-stats-stack">
        <div className="stat-quad-grid">
          {marketVisualData.statCards.map((card) => (
            <div className="stat-quad-cell" key={card.label}>
              <strong className={card.highlight ? 'is-accent' : ''}>
                <AnimatedMetric
                  value={card.value}
                  decimals={card.decimals}
                  prefix={card.prefix}
                  suffix={card.suffix}
                  locales={'locales' in card ? card.locales : undefined}
                />
              </strong>
              <p>{card.label}</p>
              <small>{card.source}</small>
            </div>
          ))}
        </div>

        <div className="both-sides-card">
          <div className="both-sides-head">
            <span>{marketVisualData.bothSidesHeader}</span>
            <small>{marketVisualData.bothSidesNote}</small>
          </div>
          <div className="both-sides-cols">
            <div>
              <p className="both-sides-label">
                {marketVisualData.leftSideTitle}
              </p>
              <div className="both-sides-metrics">
                {marketVisualData.leftSideStats.map((s) => (
                  <div key={s.num}>
                    <strong>{s.num}</strong>
                    <span>{s.desc}</span>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <p className="both-sides-label">
                {marketVisualData.rightSideTitle}
              </p>
              <div className="both-sides-metrics">
                {marketVisualData.rightSideStats.map((s) => (
                  <div key={s.num}>
                    <strong>{s.num}</strong>
                    <span>{s.desc}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

type TimelineCard = Extract<
  (typeof principlesData.cards)[number],
  { kind: 'timeline' }
>;

function TimelinePrincipleCard({ card }: { card: TimelineCard }) {
  const [activeStep, setActiveStep] = useState(0);
  const steps = card.steps.length;

  useEffect(() => {
    const timer = setInterval(
      () => setActiveStep((s) => (s + 1) % steps),
      1800,
    );
    return () => clearInterval(timer);
  }, [steps]);

  const nodePositions = ['10%', '35%', '60%', '85%'] as const;
  const isFinal = activeStep === steps - 1;

  return (
    <div className="principle-graphic">
      <p className={`mini-transcript${isFinal ? ' is-safe' : ''}`}>
        {card.transcriptPre}
        <mark className={activeStep >= 1 ? 'is-hl' : ''}>
          {card.transcriptMark}
        </mark>
        {card.transcriptPost}
      </p>
      <div className="mini-timeline">
        {card.steps.map((step, i) => (
          <div className="mini-step" key={step}>
            <span
              className={`mini-dot${i <= activeStep ? ' is-active' : ''}`}
            />
            <span>{step}</span>
          </div>
        ))}
        <span
          className="mini-traveler"
          style={{
            left: nodePositions[activeStep],
            transition: 'left 0.45s cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        />
      </div>
      <div className="mini-timeline-foot">
        {isFinal ? (
          <strong className="mini-badge-safe">{card.badgeSafe}</strong>
        ) : (
          <>
            <span>{card.footLeft}</span>
            <strong>{card.footRight}</strong>
          </>
        )}
      </div>
    </div>
  );
}

export function ThreePrinciplesGrid() {
  return (
    <div className="principles-wrap">
      <p className="act-label">{principlesData.eyebrow}</p>
      <h3 className="principles-heading">{principlesData.heading}</h3>
      <div className="principles-grid">
        {principlesData.cards.map((card) => (
          <article className="principle-card" key={card.index}>
            <div className="principle-top">
              <span className="principle-index">{card.index}</span>
              <h4>{card.title}</h4>
              <p>{card.body}</p>
            </div>

            {card.kind === 'timeline' && <TimelinePrincipleCard card={card} />}

            {card.kind === 'split' && (
              <div className="principle-graphic is-split">
                <div className="mini-pill-col">
                  {card.leftPills.map((pill) => (
                    <span className="mini-pill is-light" key={pill}>
                      {pill}
                    </span>
                  ))}
                </div>
                <div className="mini-divider" aria-hidden="true">
                  <span className="mini-divider-dot" />
                </div>
                <div className="mini-pill-col">
                  {card.rightPills.map((pill) => (
                    <span className="mini-pill is-dark" key={pill}>
                      {pill}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {card.kind === 'sparkline' && (
              <div className="principle-graphic is-sparkline">
                <div className="mini-spark-metric">
                  <strong>
                    <AnimatedMetric
                      value={card.metricNum}
                      suffix={card.metricSuffix}
                    />
                  </strong>
                  <span>{card.metricLabel}</span>
                </div>
                <svg
                  className="mini-spark-svg"
                  viewBox="0 0 180 64"
                  fill="none"
                  aria-hidden="true"
                >
                  <defs>
                    <linearGradient id="sparkFill" x1="0" y1="0" x2="0" y2="1">
                      <stop
                        offset="0%"
                        stopColor="#0f766e"
                        stopOpacity="0.28"
                      />
                      <stop
                        offset="100%"
                        stopColor="#0f766e"
                        stopOpacity="0.02"
                      />
                    </linearGradient>
                  </defs>
                  <path
                    d="M 8 54 Q 52 40, 96 22 T 172 10 L 172 60 L 8 60 Z"
                    fill="url(#sparkFill)"
                  />
                  <motion.path
                    d="M 8 54 Q 52 40, 96 22 T 172 10"
                    stroke="#0f766e"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    initial={
                      typeof IntersectionObserver !== 'undefined'
                        ? { pathLength: 0 }
                        : false
                    }
                    whileInView={
                      typeof IntersectionObserver !== 'undefined'
                        ? { pathLength: 1 }
                        : undefined
                    }
                    viewport={{ once: true, amount: 0.4 }}
                    transition={{ duration: 1.1, ease: [0.2, 0.8, 0.2, 1] }}
                  />
                  <circle cx="172" cy="10" r="4" fill="#0f766e" />
                </svg>
              </div>
            )}
          </article>
        ))}
      </div>
    </div>
  );
}

export function LatencyWaterfall() {
  return (
    <div className="latency-waterfall">
      <p className="act-label">{latencyData.heading}</p>
      {latencyData.phases.map((phase) => (
        <div key={phase.name} className="latency-row">
          <div className="latency-label-row">
            <span>{phase.name}</span>
            <strong>{phase.duration}</strong>
          </div>
          <div className="latency-bar-track">
            {typeof IntersectionObserver !== 'undefined' ? (
              <motion.div
                className="latency-bar"
                initial={{ scaleX: 0 }}
                whileInView={{ scaleX: 1 }}
                viewport={{ once: true, amount: 0.5 }}
                transition={{
                  duration: 0.7,
                  delay: phase.delay,
                  ease: [0.2, 0.8, 0.2, 1],
                }}
              />
            ) : (
              <div className="latency-bar" />
            )}
          </div>
          <p className="latency-desc">{phase.desc}</p>
        </div>
      ))}
      <div className="latency-total">
        <span className="latency-total-label">{latencyData.total.label}</span>
        <strong className="latency-total-value">
          {latencyData.total.value}
        </strong>
        <span className="latency-total-note">{latencyData.total.note}</span>
      </div>
    </div>
  );
}
