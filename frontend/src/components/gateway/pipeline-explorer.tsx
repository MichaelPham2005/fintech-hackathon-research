'use client';

import { useState } from 'react';
import { motion } from 'motion/react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { vi } from '@/i18n/vi';
import { pipeline } from './story-data';

export function PipelineExplorer() {
  const [activeStep, setActiveStep] = useState('0');
  return (
    <Tabs
      value={activeStep}
      onValueChange={setActiveStep}
      className="pipeline-explorer"
    >
      <TabsList aria-label={vi.landing.namBuocXuLy} className="pipeline-nodes">
        {pipeline.map((stage, index) => (
          <TabsTrigger value={String(index)} key={stage.title}>
            <span className="pipeline-number">{index + 1}</span>
            <span>{stage.title}</span>
          </TabsTrigger>
        ))}
      </TabsList>
      {pipeline.map((stage, index) => (
        <TabsContent
          key={stage.title}
          value={String(index)}
          className="pipeline-detail"
        >
          <motion.div
            key={activeStep}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.16, ease: [0.2, 0, 0, 1] }}
          >
            <p className="pipeline-metric">{stage.metric}</p>
            <h3>{stage.title}</h3>
            <p>{stage.body}</p>
            <p className="story-caption">{stage.detail}</p>
          </motion.div>
        </TabsContent>
      ))}
    </Tabs>
  );
}
