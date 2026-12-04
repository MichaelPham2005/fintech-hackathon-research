import { isInvestigationCurrent } from './investigation';
import type { SelfTestEvent, SelfTestState } from './events';
import type { SelfTestRun } from './run';
import {
  isEvidenceGrounded,
  isObservationSupported,
  isPolicySupported,
  selectCanPause,
  selectIsDegraded,
  selectLatestPolicy,
} from './selectors';

export function createSelfTestState(
  run: SelfTestRun,
  epoch = 0,
): SelfTestState {
  return {
    run: structuredClone(run),
    epoch,
    appliedEventIds: [],
    entityRevisions: {},
  };
}
function upsert<T extends { id: string }>(items: T[], item: T): T[] {
  return items.some((old) => old.id === item.id)
    ? items.map((old) => (old.id === item.id ? item : old))
    : [...items, item];
}
function reconcile(run: SelfTestRun, at: string): SelfTestRun {
  const evidence = run.evidence.map((item) =>
    item.status === 'validated' && !isEvidenceGrounded(run, item)
      ? { ...item, status: 'retracted' as const }
      : item,
  );
  let next = {
    ...run, evidence,
    investigations: run.protectionStoppedAt || run.status === 'stopped'
      ? [] : run.investigations?.map((record) =>
        ['complete', 'pending', 'running'].includes(record.status) && !isInvestigationCurrent(run, record)
          ? { ...record, status: 'obsolete' as const, errorCode: 'OBSOLETE_INPUT' as const,
              explanation: undefined, knowledge: { status: 'unavailable' as const,
                kbVersion: record.knowledge.kbVersion, cards: [], sources: [], verificationRoutes: [], gaps: [] } }
          : record),
  };
  next = {
    ...next,
    observations: next.observations.map((item) =>
      item.status === 'validated' && !isObservationSupported(next, item)
        ? { ...item, status: 'retracted' as const, updatedAt: at }
        : item,
    ),
  };
  if (['failed', 'stopped', 'completed'].includes(next.status))
    return {
      ...next,
      protectionState: next.status === 'failed' ? 'unavailable' : 'stopped',
    };
  if (next.protectionStoppedAt) return { ...next, protectionState: 'stopped' };
  const policy = selectLatestPolicy(next);
  const activeWarning =
    policy && isPolicySupported(next, policy) && policy.level !== 'info'
      ? policy.level
      : undefined;
  if (selectIsDegraded(next))
    return { ...next, protectionState: activeWarning ?? 'degraded' };
  if (['ready', 'idle'].includes(next.status))
    return { ...next, protectionState: 'not_started' };
  return {
    ...next,
    protectionState: policy
      ? isPolicySupported(next, policy)
        ? policy.level === 'info'
          ? 'active'
          : policy.level
        : 'withdrawing'
      : 'active',
  };
}
function entityKey(event: SelfTestEvent): string | undefined {
  switch (event.type) {
    case 'transcript.upserted':
      return `transcript:${event.utterance.id}`;
    case 'evidence.upserted':
      return `evidence:${event.evidence.id}`;
    case 'evidence.retracted':
      return `evidence:${event.evidenceId}`;
    case 'observation.upserted':
      return `observation:${event.observation.id}`;
    case 'investigation.updated':
      return 'investigation:' + event.investigation.id;
    case 'stage.updated':
      return `stage:${event.stage.id}`;
    default:
      return undefined;
  }
}
function preserveTombstones<T extends { id: string }>(
  incoming: T[],
  old: T[],
  terminal: (item: T) => boolean,
): T[] {
  return old
    .filter(terminal)
    .reduce((items, item) => upsert(items, item), incoming);
}
export function selfTestReducer(
  state: SelfTestState,
  event: SelfTestEvent,
): SelfTestState {
  if (
    event.runId !== state.run.id ||
    event.epoch < state.epoch ||
    (event.epoch === state.epoch &&
      event.eventId &&
      state.appliedEventIds.includes(event.eventId))
  )
    return state;
  if (
    event.stateVersion !== undefined &&
    state.stateVersion !== undefined &&
    event.stateVersion <= state.stateVersion
  )
    return state;
  const reset = event.type === 'run.reset';
  const snapshot = event.type === 'run.snapshot';
  if (!reset && !snapshot && event.epoch !== state.epoch) return state;
  const terminal = ['stopped', 'failed', 'completed'].includes(
    state.run.status,
  );
  if (terminal && !reset && !snapshot) return state;
  if (
    state.run.protectionStoppedAt &&
    (event.type.endsWith('.upserted') ||
      event.type === 'stage.updated' ||
      event.type === 'policy.issued' ||
      event.type === 'investigation.updated' ||
      event.type.startsWith('service.'))
  )
    return state;
  const requiresStartedRun = [
    'stage.updated',
    'transcript.upserted',
    'evidence.upserted',
    'evidence.retracted',
    'observation.upserted',
    'policy.issued',
    'investigation.updated',
    'run.completed',
  ].includes(event.type);
  if (
    requiresStartedRun &&
    !['playing', 'processing', 'paused', 'degraded'].includes(state.run.status)
  )
    return state;
  const key = entityKey(event),
    revision = key ? state.entityRevisions[key] : undefined;
  if (
    !key &&
    !reset &&
    event.stateVersion === undefined &&
    state.lastEventAt &&
    event.at < state.lastEventAt
  )
    return state;
  if (revision && event.stateVersion === undefined && event.at < revision.at)
    return state;
  let run = state.run;
  switch (event.type) {
    case 'run.reset':
      if (
        event.epoch !== state.epoch + 1 ||
        event.run.id !== run.id ||
        event.run.scenarioId !== run.scenarioId ||
        event.run.mode !== run.mode ||
        event.run.status !== 'ready' ||
        event.run.protectionState !== 'not_started' ||
        event.run.transcript.length ||
        event.run.evidence.length ||
        event.run.observations.length ||
        event.run.policyDecisions.length ||
        event.run.investigations?.length ||
        event.run.degradation ||
        event.run.protectionStoppedAt ||
        event.run.userDecisions?.length ||
        event.run.degradationHistory?.length ||
        event.run.startedAt ||
        event.run.endedAt ||
        event.run.stages.some(
          (stage) =>
            stage.status !== 'waiting' || stage.startedAt || stage.completedAt,
        )
      )
        return state;
      run = structuredClone(event.run);
      break;
    case 'run.snapshot': {
      if (
        event.run.id !== run.id ||
        event.run.scenarioId !== run.scenarioId ||
        event.run.mode !== run.mode
      )
        return state;
      if (
        event.epoch === state.epoch &&
        terminal &&
        event.run.status !== run.status
      )
        return state;
      if (
        state.lastEventAt &&
        event.stateVersion === undefined &&
        event.at < state.lastEventAt
      )
        return state;
      const incoming = structuredClone(event.run);
      // An authenticated, versioned backend snapshot is the complete current run;
      // a reconnect may have missed restoration, withdrawal, or evidence retraction.
      if (event.epoch === state.epoch && incoming.mode === 'ui_simulation') {
        incoming.stages = run.stages.reduce(
          (items, old) =>
            items.some((item) => item.id === old.id) ? items : [...items, old],
          incoming.stages,
        );
        incoming.transcript = preserveTombstones(
          incoming.transcript,
          run.transcript,
          (item) => !!item.retractedAt,
        );
        incoming.evidence = preserveTombstones(
          incoming.evidence,
          run.evidence,
          (item) => item.status === 'retracted' || item.status === 'expired',
        );
        incoming.observations = preserveTombstones(
          incoming.observations,
          run.observations,
          (item) => item.status === 'retracted' || item.status === 'superseded',
        );
        const policies = new Map(
          run.policyDecisions.map((item) => [item.id, item]),
        );
        incoming.policyDecisions.forEach((item) => {
          if (!policies.has(item.id)) policies.set(item.id, item);
        });
        incoming.policyDecisions = [...policies.values()].sort((a, b) =>
          a.issuedAt.localeCompare(b.issuedAt),
        );
        incoming.degradation ??= run.degradation;
        incoming.protectionStoppedAt ??= run.protectionStoppedAt;
        if (run.userDecisions || incoming.userDecisions)
          incoming.userDecisions = [
            ...new Map(
              [
                ...(run.userDecisions ?? []),
                ...(incoming.userDecisions ?? []),
              ].map((item) => [item.id, item]),
            ).values(),
          ];
        incoming.degradationHistory ??= run.degradationHistory;
      }
      run = incoming;
      break;
    }
    case 'run.started':
      if (!['ready', 'idle'].includes(run.status)) return state;
      run = {
        ...run,
        status: 'playing',
        startedAt: event.at,
        endedAt: undefined,
        fixtureVersion: event.fixtureVersion,
      };
      break;
    case 'user.decision': {
      if (
        (run.userDecisions ?? []).some((item) => item.id === event.decision.id)
      )
        return state;
      if (
        event.decision.action === 'continue_protected' &&
        (run.protectionStoppedAt ||
          !['playing', 'processing', 'paused', 'degraded'].includes(run.status))
      )
        return state;
      run = {
        ...run,
        userDecisions: [
          ...(run.userDecisions ?? []),
          structuredClone(event.decision),
        ],
      };
      if (event.decision.action === 'stop_protection')
        run = { ...run, protectionStoppedAt: event.at };
      if (event.decision.action === 'end_and_verify')
        run = { ...run, status: 'stopped', endedAt: event.at };
      break;
    }
    case 'run.paused':
      if (!selectCanPause(run)) return state;
      run = { ...run, status: 'paused' };
      break;
    case 'run.resumed':
      if (run.status !== 'paused') return state;
      run = { ...run, status: run.degradation ? 'degraded' : 'playing' };
      break;
    case 'run.completed':
      run = { ...run, status: 'completed', endedAt: event.at };
      break;
    case 'run.stopped':
      run = { ...run, status: 'stopped', endedAt: event.at };
      break;
    case 'run.failed':
      run = { ...run, status: 'failed', endedAt: event.at };
      break;
    case 'stage.updated': {
      const previous = run.stages.find((item) => item.id === event.stage.id);
      const next = { ...previous, ...structuredClone(event.stage) };
      if (next.status === 'active' && previous?.status !== 'active') {
        next.startedAt = event.stage.startedAt ?? event.at;
        next.completedAt = undefined;
        next.measuredLatencyMs = undefined;
      }
      run = {
        ...run,
        stages: upsert(run.stages, next),
      };
      break;
    }
    case 'transcript.upserted': {
      if (event.utterance.runId !== run.id) return state;
      const previous = run.transcript.find(
        (item) => item.id === event.utterance.id,
      );
      if (
        previous?.retractedAt ||
        (previous?.isFinal && !event.utterance.isFinal)
      )
        return state;
      let transcript = upsert(run.transcript, structuredClone(event.utterance));
      if (event.utterance.audioState === 'observed')
        transcript = transcript.sort((a, b) => a.startedAtMs - b.startedAtMs);
      if (
        event.utterance.revisionOfId &&
        event.utterance.revisionOfId !== event.utterance.id
      )
        transcript = transcript.map((item) =>
          item.id === event.utterance.revisionOfId
            ? { ...item, retractedAt: event.at }
            : item,
        );
      run = { ...run, transcript };
      break;
    }
    case 'evidence.upserted': {
      const previous = run.evidence.find(
        (item) => item.id === event.evidence.id,
      );
      if (previous && ['retracted', 'expired'].includes(previous.status))
        return state;
      if (
        event.evidence.status === 'validated' &&
        !isEvidenceGrounded(run, event.evidence)
      )
        return state;
      run = {
        ...run,
        evidence: upsert(run.evidence, structuredClone(event.evidence)),
      };
      break;
    }
    case 'evidence.retracted':
      if (!run.evidence.some((item) => item.id === event.evidenceId))
        return state;
      run = {
        ...run,
        evidence: run.evidence.map((item) =>
          item.id === event.evidenceId
            ? { ...item, status: 'retracted' }
            : item,
        ),
      };
      break;
    case 'observation.upserted': {
      const previous = run.observations.find(
        (item) => item.id === event.observation.id,
      );
      if (previous && ['retracted', 'superseded'].includes(previous.status))
        return state;
      if (
        event.observation.status === 'validated' &&
        !isObservationSupported(run, event.observation)
      )
        return state;
      run = {
        ...run,
        observations: upsert(
          run.observations,
          structuredClone(event.observation),
        ),
      };
      break;
    }
    case 'policy.issued': {
      const latest = selectLatestPolicy(run);
      if (
        run.policyDecisions.some((item) => item.id === event.decision.id) ||
        !isPolicySupported(run, event.decision)
      )
        return state;
      if (
        event.decision.supersedesDecisionId &&
        event.decision.supersedesDecisionId !== latest?.id
      )
        return state;
      if (latest && event.decision.issuedAt < latest.issuedAt) return state;
      run = {
        ...run,
        policyDecisions: [
          ...run.policyDecisions,
          {
            ...structuredClone(event.decision),
            supersedesDecisionId: latest?.id,
          },
        ],
      };
      break;
    }
    case 'investigation.updated': {
      const record = event.investigation;
      const previous = run.investigations?.find((item) => item.id === record.id);
      if (previous && ['obsolete', 'cancelled', 'failed', 'skipped', 'unavailable'].includes(previous.status)) return state;
      if (['complete', 'pending', 'running'].includes(record.status) && !isInvestigationCurrent(run, record)) return state;
      run = { ...run, investigations: upsert(run.investigations ?? [], structuredClone(record)).slice(-12) };
      break;
    }
    case 'service.degraded':
      run = {
        ...run,
        degradation: structuredClone(event.degradation),
        degradationHistory: [
          ...(run.degradationHistory ?? []),
          { at: event.at, info: structuredClone(event.degradation) },
        ],
        status: ['playing', 'processing', 'degraded'].includes(run.status)
          ? 'degraded'
          : run.status,
      };
      break;
    case 'service.restored':
      run = {
        ...run,
        degradation: undefined,
        degradationHistory: run.degradationHistory?.map((item) =>
          item.restoredAt ? item : { ...item, restoredAt: event.at },
        ),
        status: run.status === 'degraded' ? 'playing' : run.status,
      };
      break;
  }
  const newEpoch = event.epoch !== state.epoch;
  if (event.transcriptWatermark !== undefined)
    run = { ...run, transcriptWatermark: event.transcriptWatermark };
  return {
    run: reconcile(run, event.at),
    epoch: event.epoch,
    stateVersion: event.stateVersion ?? state.stateVersion,
    appliedEventIds: [
      ...(reset || newEpoch ? [] : state.appliedEventIds),
      ...(event.eventId ? [event.eventId] : []),
    ],
    entityRevisions: {
      ...(reset || newEpoch ? {} : state.entityRevisions),
      ...(key
        ? { [key]: { at: event.at, stateVersion: event.stateVersion } }
        : {}),
    },
    lastEventAt: event.at,
    failure:
      event.type === 'run.failed'
        ? { code: event.code, messageVi: event.messageVi }
        : reset || newEpoch
          ? undefined
          : state.failure,
  };
}
