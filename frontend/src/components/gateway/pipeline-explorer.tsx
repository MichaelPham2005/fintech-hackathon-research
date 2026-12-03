'use client';

import { useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Cpu,
  Database,
  Mic,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { vi } from '@/i18n/vi';
import { pipeline, pipelineNodeMeta } from './story-data';

const stepIcons = [Mic, SlidersHorizontal, Cpu, ShieldCheck, Database];
const copy = vi.landing.redesign;

export function PipelineExplorer() {
  const [activeStep, setActiveStep] = useState('2');
  const [hasInteracted, setHasInteracted] = useState(false);

  return (
    <div
      className="arch-light-canvas"
      role="region"
      aria-label={copy.archDiagramAria}
    >
      <div className="arch-zones-legend" aria-hidden="true">
        <span className="arch-zone-pill is-intake">{copy.archZoneIntake}</span>
        <span className="arch-zone-pill is-core">{copy.archZoneCore}</span>
        <span className="arch-zone-pill is-async">{copy.archZoneAsync}</span>
      </div>

      <Tabs
        value={activeStep}
        onValueChange={(val) => {
          setHasInteracted(true);
          setActiveStep(val);
        }}
        className="arch-tabs-root"
      >
        <TabsList
          aria-label={vi.landing.namBuocXuLy}
          className="arch-flow-list"
        >
          {pipeline.map((stage, index) => {
            const meta = pipelineNodeMeta[index];
            const Icon = stepIcons[index];
            return (
              <TabsTrigger
                value={String(index)}
                key={stage.title}
                className={`arch-flow-node is-${meta.zone}`}
              >
                <div className="arch-flow-node-top">
                  <span className="arch-step-badge">{index + 1}</span>
                  <span className="arch-step-tag">{meta.shortTag}</span>
                  <Icon
                    className="arch-step-icon"
                    size={15}
                    aria-hidden="true"
                  />
                </div>
                <strong className="arch-step-title">{stage.title}</strong>
                <span className="arch-step-metric">{stage.metric}</span>
                {index < pipeline.length - 1 && (
                  <span
                    className={`arch-flow-connector is-${meta.zone}`}
                    aria-hidden="true"
                  >
                    <ArrowRight size={13} />
                  </span>
                )}
              </TabsTrigger>
            );
          })}
        </TabsList>

        {pipeline.map((stage, index) => {
          const meta = pipelineNodeMeta[index];
          return (
            <TabsContent
              key={stage.title}
              value={String(index)}
              className="arch-detail-panel"
            >
              <motion.div
                key={activeStep}
                initial={hasInteracted ? { opacity: 0, y: 4 } : false}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.16, ease: [0.2, 0, 0, 1] }}
                className="arch-detail-grid"
              >
                <div className="arch-detail-metric-box">
                  <span className={`arch-zone-pill is-${meta.zone}`}>
                    {meta.zoneLabel}
                  </span>
                  <p className="arch-detail-metric">{stage.metric}</p>
                </div>
                <div className="arch-detail-copy">
                  <h3>{stage.title}</h3>
                  <p>{stage.body}</p>
                  <p className="story-caption">{stage.detail}</p>
                </div>
              </motion.div>
            </TabsContent>
          );
        })}
      </Tabs>

      <div className="arch-failsafe-strip">
        <ShieldAlert size={16} aria-hidden="true" />
        <p>
          <strong>{copy.archFailsafeLabel}</strong> {copy.archFailsafeBody}
        </p>
      </div>
    </div>
  );
}
