'use client';
import { vi } from '@/i18n/vi';

import { useCallback, useRef, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import type { SelfTestRun } from '@/domain/self-test/run';
import { isPolicySupported } from '@/domain/self-test/selectors';
import { useSelfTestRun } from '@/hooks/use-self-test-run';
import { ReplyControls } from '@/components/self-test/workspace/reply-controls';
import { Button } from '@/components/ui/button';
import { useEngineTraces } from './use-engine-traces';
import { ContinuousControls } from './continuous-controls';
import { EngineDiagnostics } from './engine-diagnostics';

const copy = vi.engineTest;

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="min-w-0 space-y-3 rounded-lg border bg-card p-5">
      <h2 className="text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}
export function EngineTestWorkspace({
  initialRun,
}: {
  initialRun: SelfTestRun;
}) {
  const {
    state,
    sendTurn,
    sendAudio,
    purge,
    ready,
    canControl,
    pending,
    error,
    unavailable,
    retry,
  } = useSelfTestRun(initialRun);
  const router = useRouter();
  const [deleted, setDeleted] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState(false);
  const [continuousBusy, setContinuousBusy] = useState(false);
  const cancelContinuous = useRef<() => void>(() => undefined);
  const registerCancel = useCallback((cancel: () => void) => {
    cancelContinuous.current = cancel;
  }, []);
  const run = state.run;
  const terminal = ['completed', 'failed', 'stopped'].includes(run.status);
  const { traces, error: traceError } = useEngineTraces(
    run.id,
    !terminal,
    !deleted && !unavailable && run.status !== 'stopped',
  );
  const policy = run.policyDecisions.at(-1);
  async function deleteRun() {
    cancelContinuous.current();
    setDeleting(true);
    setDeleteError(false);
    try {
      await purge();
      setDeleted(true);
      router.push('/engine-test');
      router.refresh();
    } catch {
      setDeleteError(true);
      throw new Error('Delete failed');
    } finally {
      setDeleting(false);
    }
  }
  if (deleted) return <p role="status">{copy.deleted}</p>;
  return (
    <div className="space-y-5">
      <Panel title={copy.session}>
        <p className="break-all font-mono text-sm">{run.id}</p>
        <p>
          {copy.scriptLabel}
          {run.scenarioId}
          {copy.statusLabel}
          {run.status}
          {copy.connectionLabel}
          {copy.space}
          {ready ? copy.connected : copy.connecting}
        </p>
        <p className="text-sm text-muted-foreground">{copy.modeNotice}</p>
        {unavailable && <p role="alert">{copy.accessEnded}</p>}
        {ready && !canControl && (
          <p role="status">{vi.selfTestBackend.readOnly}</p>
        )}
        {(error || state.failure) && (
          <div role="alert">
            <p>{state.failure?.messageVi ?? copy.commandFailed}</p>
            <Button
              variant="outline"
              disabled={!canControl || pending || unavailable}
              onClick={() => void retry()}
            >
              {copy.retry}
            </Button>
          </div>
        )}
        {run.degradation && (
          <p role="alert">
            {run.degradation.messageVi} {run.degradation.userImpactVi}
          </p>
        )}
        {canControl && (
          <ContinuousControls
            runId={run.id}
            scenarioId={run.scenarioId}
            remoteTurns={
              run.transcript.filter(
                (item) => item.speakerId === 'REMOTE_PARTICIPANT',
              ).length
            }
            disabled={!ready || pending || deleting || terminal}
            accessible={!deleted && !unavailable && !terminal}
            connected={ready}
            onAdvance={() =>
              sendTurn({ type: 'advance', commandId: crypto.randomUUID() })
            }
            onBusyChange={setContinuousBusy}
            registerCancel={registerCancel}
          />
        )}
        {continuousBusy && (
          <Button
            variant="outline"
            disabled={deleting}
            onClick={() => void deleteRun().catch(() => undefined)}
          >
            {copy.purge}
          </Button>
        )}
        {canControl && !terminal && !unavailable && !run.protectionStoppedAt ? (
          <ReplyControls
            key={String(ready)}
            disabled={pending || deleting || continuousBusy}
            ready={ready}
            canAdvance={
              run.transcript.filter((u) => u.speakerId === 'REMOTE_PARTICIPANT')
                .length < (run.scriptTurnCount ?? 0)
            }
            onAdvance={() =>
              void sendTurn({ type: 'advance', commandId: crypto.randomUUID() })
            }
            onText={(text) =>
              sendTurn({ type: 'text', text, commandId: crypto.randomUUID() })
            }
            onAudio={sendAudio}
            onFinish={() =>
              void sendTurn({ type: 'finish', commandId: crypto.randomUUID() })
            }
            onPurge={deleteRun}
          />
        ) : (
          <div className="flex flex-wrap gap-3">
            <Button
              onClick={() => {
                router.push('/engine-test');
                router.refresh();
              }}
            >
              {copy.newRun}
            </Button>
            <Button
              variant="outline"
              disabled={!canControl || deleting || unavailable}
              onClick={() => void deleteRun().catch(() => undefined)}
            >
              {copy.purge}
            </Button>
          </div>
        )}
        {deleteError && <p role="alert">{copy.purgeFailed}</p>}
      </Panel>
      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title={copy.transcript}>
          {!run.transcript.length && <p>{copy.noTranscript}</p>}
          <ol className="space-y-3">
            {run.transcript.map((item) => (
              <li key={item.id} className="break-words border-b pb-2">
                <p className="text-sm text-muted-foreground">
                  {item.speakerLabelVi}
                  {copy.separator}
                  {item.startedAtMs}
                  {copy.msSeparator}
                  {copy.space}
                  {item.isFinal ? copy.final : copy.partial}
                  {item.retractedAt ? copy.retracted : copy.space}
                </p>
                <p>{item.text}</p>
                <p className="text-xs text-muted-foreground">
                  {item.assertionType ?? copy.unclassified}
                  {copy.separator}
                  {item.id}
                </p>
              </li>
            ))}
          </ol>
        </Panel>
        <Panel title={terminal ? copy.finalSeverity : copy.currentSeverity}>
          {!policy ? (
            <p>{copy.noDecision}</p>
          ) : (
            <>
              {isPolicySupported(run, policy) ? (
                <>
                  <p className="text-xl font-semibold">
                    {policy.level}
                    {copy.separator}
                    {policy.labelVi}
                  </p>
                  <p>{policy.summaryVi}</p>
                </>
              ) : (
                <>
                  <p role="status">{copy.withdrawn}</p>
                  <details>
                    <summary>{copy.historicalDecision}</summary>
                    <p>
                      {policy.level}
                      {copy.separator}
                      {policy.labelVi}
                    </p>
                    <p>{policy.summaryVi}</p>
                  </details>
                </>
              )}
              <p className="text-sm">
                {copy.policyLabel}
                {policy.policyVersion}
                {copy.separator}
                {policy.issuedAt}
              </p>
              <p className="break-words text-sm">
                {copy.reasonsLabel}
                {policy.reasonCodes.join(', ') || copy.empty}
              </p>
            </>
          )}
          <p className="text-sm text-muted-foreground">
            {copy.protectionLabel}
            {run.protectionState}
          </p>
        </Panel>
        <Panel title={copy.evidence}>
          {!run.evidence.length && <p>{copy.noEvidence}</p>}
          <ul className="space-y-3">
            {run.evidence.map((item) => (
              <li key={item.id} className="break-words border-b pb-2">
                <blockquote>
                  {copy.quoteOpen}
                  {item.quote}
                  {copy.quoteClose}
                </blockquote>
                <p className="text-sm">
                  {item.status}
                  {copy.separator}
                  {item.assertionType}
                  {copy.separator}
                  {item.source}
                </p>
                <p className="text-xs text-muted-foreground">
                  {item.id}
                  {copy.arrow}
                  {item.utteranceId}
                </p>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel title={copy.observations}>
          {!run.observations.length && <p>{copy.noObservations}</p>}
          <ul className="space-y-3">
            {run.observations.map((item) => (
              <li key={item.id} className="break-words border-b pb-2">
                <p className="font-medium">{item.labelVi}</p>
                <p>{item.summaryVi}</p>
                <p className="text-sm">
                  {item.code}
                  {copy.separator}
                  {item.status}
                </p>
                {item.uncertaintyVi && <p>{item.uncertaintyVi}</p>}
                <p className="text-xs text-muted-foreground">
                  {copy.evidenceLabel}
                  {item.evidenceIds.join(', ') || copy.empty}
                </p>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
      <Panel title={copy.stages}>
        {!run.stages.length && <p>{copy.noStages}</p>}
        <ul className="space-y-2">
          {run.stages.map((stage) => (
            <li key={stage.id}>
              <span className="font-medium">{stage.labelVi}</span>
              {copy.separator}
              {copy.space}
              {stage.status}
              {copy.separator}
              {copy.space}
              {stage.measuredLatencyMs === undefined
                ? copy.empty
                : stage.measuredLatencyMs + copy.milliseconds}
              {stage.messageVi && <p className="text-sm">{stage.messageVi}</p>}
            </li>
          ))}
        </ul>
      </Panel>
      <Panel title={copy.traces}>
        <p className="text-sm text-muted-foreground">{copy.tracesNotice}</p>
        {traceError && <p role="status">{copy.tracesFailed}</p>}
        {!traces.length && <p>{copy.noTraces}</p>}
        {!!traces.length && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">{copy.traceCaption}</caption>
              <thead>
                <tr>
                  {[
                    copy.timeColumn,
                    copy.statusColumn,
                    copy.modelColumn,
                    copy.promptColumn,
                    copy.latencyColumn,
                    copy.tokenColumn,
                    copy.httpColumn,
                    copy.wireColumn,
                    copy.errorColumn,
                  ].map((label) => (
                    <th key={label} scope="col" className="p-2">
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {traces.map((trace) => (
                  <tr key={trace.id} className="border-t">
                    <td className="p-2">
                      {trace.at}
                      <br />
                      {trace.stage}
                    </td>
                    <td className="p-2">{trace.status}</td>
                    <td className="p-2">{trace.model ?? copy.empty}</td>
                    <td className="p-2">{trace.promptVersion ?? copy.empty}</td>
                    <td className="p-2">
                      {trace.latencyMs}
                      {copy.milliseconds}
                    </td>
                    <td className="p-2">
                      {trace.inputTokens ?? copy.empty}
                      {copy.tokenSeparator}
                      {trace.outputTokens ?? copy.empty}
                    </td>
                    <td className="p-2">{trace.httpStatus ?? copy.empty}</td>
                    <td className="p-2">
                      {trace.wireValid === undefined
                        ? copy.empty
                        : String(trace.wireValid)}
                    </td>
                    <td className="p-2">{trace.errorCode ?? copy.empty}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {traces
          .filter((trace) => trace.diagnostics)
          .map((trace) => (
            <details key={trace.id} className="space-y-3 rounded border p-3">
              <summary>
                {copy.diagnosticDetails}
                {copy.separator}
                {copy.space}
                {trace.at}
                {copy.separator}
                {copy.space}
                {trace.status}
                {copy.separator}
                {copy.space}
                {trace.errorCode ?? copy.empty}
              </summary>
              <EngineDiagnostics diagnostics={trace.diagnostics!} />
            </details>
          ))}
      </Panel>
    </div>
  );
}
