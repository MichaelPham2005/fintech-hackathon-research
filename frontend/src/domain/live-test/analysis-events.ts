import {
  isEvidenceGrounded,
  isObservationSupported,
  isPolicySupported,
} from '@/domain/shared/analysis-selectors';
import type { LiveSessionEvent } from './events';
import type { LiveSession } from './session';
import { upsert } from './state-invariants';

export function applyLiveAnalysisEvent(
  session: LiveSession,
  event: LiveSessionEvent,
): LiveSession | undefined {
  switch (event.type) {
    case 'stage.updated':
      session = { ...session, stages: upsert(session.stages, event.stage) };
      break;
    case 'transcript.upserted': {
      const u = event.utterance,
        old = session.transcript.find((item) => item.id === u.id);
      if (
        u.runId !== session.id ||
        !session.participants.some((p) => p.id === u.speakerId) ||
        old?.retractedAt ||
        (old?.isFinal && !u.isFinal)
      )
        return undefined;
      session = {
        ...session,
        transcript: upsert(session.transcript, u).map((item) =>
          u.revisionOfId && item.id === u.revisionOfId && item.id !== u.id
            ? { ...item, retractedAt: event.at }
            : item,
        ),
      };
      break;
    }
    case 'evidence.upserted':
      if (
        session.evidence.some(
          (e) =>
            e.id === event.evidence.id &&
            ['retracted', 'expired'].includes(e.status),
        ) ||
        (event.evidence.status === 'validated' &&
          !isEvidenceGrounded(session, event.evidence))
      )
        return undefined;
      session = {
        ...session,
        evidence: upsert(session.evidence, event.evidence),
      };
      break;
    case 'evidence.retracted':
      if (!session.evidence.some((e) => e.id === event.evidenceId))
        return undefined;
      session = {
        ...session,
        evidence: session.evidence.map((e) =>
          e.id === event.evidenceId ? { ...e, status: 'retracted' } : e,
        ),
      };
      break;
    case 'observation.upserted':
      if (
        session.observations.some(
          (o) =>
            o.id === event.observation.id &&
            ['retracted', 'superseded'].includes(o.status),
        ) ||
        (event.observation.status === 'validated' &&
          !isObservationSupported(session, event.observation))
      )
        return undefined;
      session = {
        ...session,
        observations: upsert(session.observations, event.observation),
      };
      break;
    case 'policy.issued': {
      const latest = session.policyDecisions.at(-1);
      if (
        session.policyDecisions.some((p) => p.id === event.decision.id) ||
        !isPolicySupported(session, event.decision) ||
        (event.decision.supersedesDecisionId &&
          event.decision.supersedesDecisionId !== latest?.id) ||
        (latest && event.decision.issuedAt < latest.issuedAt)
      )
        return undefined;
      session = {
        ...session,
        policyDecisions: [
          ...session.policyDecisions,
          {
            ...structuredClone(event.decision),
            supersedesDecisionId: latest?.id,
          },
        ],
      };
      break;
    }
  }
  return session;
}
