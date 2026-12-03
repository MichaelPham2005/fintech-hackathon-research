import { TriangleAlert } from 'lucide-react';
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
import './disclosure-focus.css';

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
    <div className="disclosure-root disclosure-focus">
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
      <div className="disclosure-focus-content">
        <Card className="disclosure-summary">
          <h2 className="disclosure-scenario-title">{scenario.titleVi}</h2>
          <p className="disclosure-scenario-summary">{scenario.summaryVi}</p>
          <p className="disclosure-intro">
            {real ? vi.selfTestBackend.intro : vi.disclosure.conciseNotice}
          </p>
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
        <Card
          className="disclosure-extra"
          aria-labelledby="disclosure-data-title"
        >
          <h2 id="disclosure-data-title" className="disclosure-extra-title">
            {vi.disclosure.dataTitle}
          </h2>
          <div className="disclosure-extra-content">
            <div className="disclosure-extra-facts">
              <ExecutionModeBadge mode={mode} />
              <dl className="disclosure-facts">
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
                    {real ? (
                      <span>{vi.selfTestBackend.script}</span>
                    ) : (
                      <div className="flex flex-wrap items-center gap-3">
                        <AudioSourceBadge source={preview.source} />
                        <span>{formatDuration(preview.durationMs ?? 0)}</span>
                      </div>
                    )}
                  </dd>
                </div>
              </dl>
            </div>
            <FixturePreview preview={preview} scenario={scenario} />
          </div>
        </Card>
      </div>
    </div>
  );
}
