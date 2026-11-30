'use client';

import { useEffect, useRef } from 'react';
import { Check, Mic, Monitor, ShieldCheck, Volume2 } from 'lucide-react';
import type { MediaDeviceService } from '@/domain/media-device/service';
import {
  isMediaReady,
  mediaChecks,
  type DeviceCheckUpdate,
} from '@/domain/media-device/selectors';
import type { ServiceHealth } from '@/domain/shared/status';
import { useDeviceCheck } from '@/hooks/use-device-check';
import { ExecutionModeBadge } from '@/components/feedback/execution-mode-badge';
import { ServiceHealthBadge } from '@/components/feedback/service-health-badge';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { vi } from '@/i18n/vi';

export function DeviceCheckStep({
  onUpdate,
  onContinue,
  onBack,
  mediaService,
  health = 'unknown',
}: {
  onUpdate: (device: DeviceCheckUpdate) => Promise<void>;
  onContinue: () => void;
  onBack: () => void;
  mediaService?: MediaDeviceService;
  health?: ServiceHealth;
}) {
  const check = useDeviceCheck(onUpdate, mediaService);
  const state = check.snapshot;
  const copy = vi.deviceCheck;
  const heading = useRef<HTMLHeadingElement>(null);
  const selectedInput = state.inputs.find(
    (input) => input.id === state.selectedInputId,
  );
  useEffect(() => {
    heading.current?.focus();
  }, []);
  const ready = isMediaReady(state);
  const completed = mediaChecks(state).filter(Boolean).length + Number(ready);
  const microphoneHelp =
    state.microphone === 'blocked'
      ? copy.blockedHelp
      : state.microphone === 'missing'
        ? copy.missingHelp
        : state.microphone === 'error'
          ? copy.microphoneErrorHelp
          : undefined;
  const percentage = Math.round(state.level * 100);
  const outputConfirmation = [
    'playing',
    'awaiting_confirmation',
    'heard',
    'not_heard',
  ].includes(state.output);
  return (
    <section
      id="device-check-panel"
      aria-labelledby="device-check-title"
      className="space-y-6"
    >
      <header className="space-y-3">
        <div className="flex flex-wrap gap-3">
          {state.source === 'simulation' ? (
            <ExecutionModeBadge mode="ui_simulation" />
          ) : (
            <Badge variant="outline">{copy.deviceSource}</Badge>
          )}
          <ServiceHealthBadge health={health} />
        </div>
        <h2
          id="device-check-title"
          ref={heading}
          tabIndex={-1}
          className="text-h1 font-bold"
        >
          {copy.title}
        </h2>
        <p className="text-body-lg">{copy.instruction}</p>
        <p className="max-w-3xl text-small text-muted-foreground">
          {state.source === 'simulation'
            ? copy.simulationNotice
            : copy.localDeviceNotice}
        </p>
      </header>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-5">
          <Card role="region" aria-labelledby="microphone-permission-title">
            <CardHeader className="pb-4">
              <CardTitle
                id="microphone-permission-title"
                className="flex items-center gap-2"
              >
                <Mic className="size-5 text-primary" aria-hidden="true" />
                {copy.microphone}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span role="status" aria-live="polite">
                  <Badge variant="outline">
                    {copy.microphoneStates[state.microphone]}
                  </Badge>
                </span>
                <Button
                  className="w-full sm:w-auto"
                  onClick={() => void check.requestMicrophone()}
                  disabled={
                    state.microphone === 'requesting' ||
                    state.environment.secureContext !== true ||
                    state.environment.browser === 'unsupported'
                  }
                  aria-busy={state.microphone === 'requesting'}
                >
                  {state.microphone === 'unchecked'
                    ? copy.allowMicrophone
                    : copy.retry}
                </Button>
              </div>
              {microphoneHelp && (
                <p className="text-small text-muted-foreground">
                  {microphoneHelp}
                </p>
              )}
              {state.inputChanged && (
                <p role="status" className="text-small text-muted-foreground">
                  {copy.deviceChanged}
                </p>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-4">
              <CardTitle>{copy.input}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {state.inputs.length > 1 ? (
                <div className="space-y-2">
                  <label
                    htmlFor="microphone-input"
                    className="text-small font-medium"
                  >
                    {copy.chooseOther}
                  </label>
                  <select
                    id="microphone-input"
                    autoComplete="off"
                    value={state.selectedInputId ?? ''}
                    onChange={(event) =>
                      void check.selectInput(event.target.value)
                    }
                    className="min-h-11 w-full rounded-sm border bg-card px-3"
                    disabled={state.microphone === 'requesting'}
                  >
                    {state.inputs.map((input) => (
                      <option key={input.id} value={input.id}>
                        {input.label}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <p className="text-small text-muted-foreground">
                  {selectedInput?.label ??
                    (state.microphone === 'unchecked'
                      ? copy.defaultInputNotice
                      : copy.noInput)}
                </p>
              )}
              <div className="space-y-3 border-t pt-4">
                <div className="space-y-1">
                  <h3 className="text-small font-semibold">{copy.level}</h3>
                  <p className="text-small leading-relaxed text-muted-foreground">
                    {copy.levelHelper}
                  </p>
                </div>
                <div
                  role="meter"
                  aria-label={copy.level}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={percentage}
                  aria-valuetext={copy.levelValue(percentage)}
                  className="h-3 overflow-hidden rounded-full border bg-muted"
                >
                  <div
                    className="h-full rounded-full bg-primary transition-[width] duration-150"
                    style={{ width: percentage + '%' }}
                  />
                </div>
                <p className="text-caption text-muted-foreground">
                  {state.inputDetected
                    ? state.source === 'simulation'
                      ? copy.levelDetected
                      : copy.deviceLevelDetected
                    : copy.levelWaiting}
                </p>
              </div>
            </CardContent>
          </Card>
          <Card role="region" aria-labelledby="audio-output-title">
            <CardHeader className="pb-4">
              <CardTitle
                id="audio-output-title"
                className="flex items-center gap-2"
              >
                <Volume2 className="size-5 text-primary" aria-hidden="true" />
                {copy.output}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <span role="status" aria-live="polite">
                <Badge variant="outline">
                  {copy.outputStates[state.output]}
                </Badge>
              </span>
              <p className="text-small leading-relaxed text-muted-foreground">
                {copy.outputHelper}
              </p>
              {['not_heard', 'error'].includes(state.output) && (
                <p className="text-small text-muted-foreground">
                  {copy.outputErrorHelp}
                </p>
              )}
              <Button
                variant="outline"
                className="w-full sm:w-auto"
                onClick={() => void check.playOutput()}
                disabled={state.output === 'playing'}
              >
                <Volume2 aria-hidden="true" />
                {copy.playOutput}
              </Button>
              {outputConfirmation && (
                <div className="flex flex-wrap gap-3">
                  <Button
                    variant="outline"
                    onClick={() => check.confirmOutput(true)}
                  >
                    <Check aria-hidden="true" />
                    {copy.heard}
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={() => check.confirmOutput(false)}
                  >
                    {copy.notHeard}
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
        <div className="flex min-w-0 flex-col gap-5">
          <Card>
            <CardHeader className="pb-4">
              <CardTitle className="flex items-center gap-2">
                <Monitor className="size-5 text-primary" aria-hidden="true" />
                {copy.environment}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <dl className="divide-y text-small">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
                  <dt>{copy.browser}</dt>
                  <dd>
                    <Badge variant="outline">
                      {copy.browserStates[state.environment.browser]}
                    </Badge>
                  </dd>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <dt>{copy.secureContext}</dt>
                  <dd>
                    <Badge variant="outline">
                      {
                        copy.secureStates[
                          state.environment.secureContext === null
                            ? 'unknown'
                            : state.environment.secureContext
                              ? 'available'
                              : 'unavailable'
                        ]
                      }
                    </Badge>
                  </dd>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-3">
                  <dt>{copy.network}</dt>
                  <dd>
                    <Badge variant="outline">
                      {copy.networkStates[state.environment.network]}
                    </Badge>
                  </dd>
                </div>
              </dl>
              {state.environment.browser === 'unsupported' && (
                <p className="text-small text-muted-foreground">
                  {copy.unsupportedHelp}
                </p>
              )}
              {state.environment.browser === 'partial' && (
                <p className="text-small text-muted-foreground">
                  {copy.partialHelp}
                </p>
              )}
              {state.environment.secureContext === false && (
                <p className="text-small text-muted-foreground">
                  {copy.insecureHelp}
                </p>
              )}
              {state.environment.network === 'offline' && (
                <p className="text-small text-muted-foreground">
                  {copy.offlineHelp}
                </p>
              )}
            </CardContent>
          </Card>
          <Card className="flex flex-1 flex-col">
            <CardHeader className="pb-4">
              <CardTitle className="flex items-center gap-2">
                <ShieldCheck
                  className="size-5 text-primary"
                  aria-hidden="true"
                />
                {copy.readyTitle}
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-1 flex-col gap-5">
              <div className="space-y-3">
                <Badge variant="outline">
                  {copy.readinessStates[check.update.readiness]}
                </Badge>
                <progress
                  aria-label={copy.progress}
                  value={completed}
                  max={8}
                  className="block h-3 w-full appearance-none overflow-hidden rounded-full bg-muted [&::-webkit-progress-bar]:bg-muted [&::-webkit-progress-value]:bg-primary [&::-moz-progress-bar]:bg-primary"
                />
                <p className="text-small text-muted-foreground">
                  {copy.progressValue(completed, 8)}
                </p>
              </div>
              <Alert>
                <AlertDescription>{copy.localOnly}</AlertDescription>
              </Alert>
              <div className="mt-auto space-y-3 border-t pt-4">
                <p role="status" className="text-caption text-muted-foreground">
                  {check.saving
                    ? copy.saving
                    : check.saveError
                      ? copy.saveFailed
                      : check.saved
                        ? copy.saved
                        : undefined}
                </p>
                {check.saveError && (
                  <Button
                    variant="outline"
                    onClick={() => void check.retrySave()}
                  >
                    {copy.retry}
                  </Button>
                )}
                <Button
                  className="w-full"
                  disabled={
                    !ready || check.saving || check.saveError || !check.saved
                  }
                  onClick={() => void check.continueToLobby(onContinue)}
                >
                  {copy.continue}
                </Button>
                <Button className="w-full" variant="ghost" onClick={onBack}>
                  {copy.return}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </section>
  );
}
