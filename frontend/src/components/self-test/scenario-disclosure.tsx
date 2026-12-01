import { ArrowRight, Brain, Mic, Quote, TriangleAlert } from 'lucide-react';
import type { FixturePreviewDefinition } from '@/domain/self-test/run';
import type { ScenarioDefinition } from '@/domain/self-test/scenario';
import { ExecutionModeBadge } from '@/components/feedback/execution-mode-badge';
import { Breadcrumbs } from '@/components/layout/breadcrumbs';
import { Card } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { vi } from '@/i18n/vi';
import { formatDuration } from '@/lib/format-duration';
import { FixturePreview } from './fixture-preview';
import { ScenarioCapabilities } from './scenario-capabilities';
import { AudioSourceBadge } from './audio-source-badge';
import { LaunchRunButton } from './launch-run-button';
import './workspace/workspace.css';

export function ScenarioDisclosure({
  scenario,
  preview,
}: {
  scenario: ScenarioDefinition;
  preview: FixturePreviewDefinition;
}) {
  const real = scenario.executionModes.includes('replay_real_pipeline');
  const mode = real ? 'replay_real_pipeline' : 'ui_simulation';
  return (
    <div className="disclosure-root">
      <Breadcrumbs
        items={[
          { label: vi.navigation.home, href: '/' },
          { label: vi.navigation.selfTest, href: '/self-test' },
          { label: scenario.titleVi },
        ]}
      />
      <header className="disclosure-header">
        <h1>{vi.disclosure.title}</h1>
        <p>{vi.disclosure.subtitle}</p>
      </header>
      <div className="disclosure-layout">
        <FixturePreview preview={preview} scenario={scenario} />
        <div className="disclosure-connector" aria-hidden="true">
          <span>
            <Mic />
            <small>{vi.disclosure.pipeline.speech_to_text}</small>
          </span>
          <ArrowRight />
          <span>
            <Brain />
            <small>{vi.disclosure.pipeline.semantic_analysis}</small>
          </span>
          <ArrowRight />
          <span>
            <Quote />
            <small>{vi.disclosure.pipeline.evidence_validation}</small>
          </span>
        </div>
        <Card className="disclosure-summary">
          <ExecutionModeBadge mode={mode} />
          <p className="disclosure-intro">
            {real ? vi.selfTestBackend.intro : vi.disclosure.conciseNotice}
          </p>
          <dl className="disclosure-facts">
            <div>
              <dt>{vi.disclosure.selectedScenario}</dt>
              <dd>{scenario.titleVi}</dd>
            </div>
            <div>
              <dt>{vi.lab.testGoal}</dt>
              <dd>{scenario.testGoalVi}</dd>
            </div>
            <div>
              <dt>{vi.disclosure.capabilities}</dt>
              <dd>
                <ScenarioCapabilities ids={scenario.capabilityIds} />
              </dd>
            </div>
            <div>
              <dt>{vi.disclosure.dataTitle}</dt>
              <dd>
                <div className="flex flex-wrap items-center gap-3">
                  {real ? (
                    <span>{vi.selfTestBackend.script}</span>
                  ) : (
                    <>
                      <AudioSourceBadge source={preview.source} />
                      <span>{formatDuration(preview.durationMs ?? 0)}</span>
                    </>
                  )}
                </div>
              </dd>
            </div>
          </dl>
          <LaunchRunButton
            scenarioId={scenario.id}
            mode={mode}
            enabled={scenario.enabled && scenario.executionModes.includes(mode)}
          >
            <Alert className="disclosure-warning">
              <TriangleAlert aria-hidden="true" />
              <div>
                <h2>{vi.disclosure.limitationTitle}</h2>
                <AlertDescription>
                  {real
                    ? vi.selfTestBackend.limitation
                    : vi.disclosure.limitationShort}
                </AlertDescription>
              </div>
            </Alert>
          </LaunchRunButton>
        </Card>
      </div>
    </div>
  );
}
