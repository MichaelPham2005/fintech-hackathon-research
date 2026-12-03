import type { KnowledgePresentation, KnowledgeCard } from './knowledge';

export type InvestigationStatus =
  | 'pending'
  | 'running'
  | 'complete'
  | 'unavailable'
  | 'failed'
  | 'obsolete'
  | 'cancelled'
  | 'skipped';
export type InvestigationToolId = 'curated_knowledge' | 'curated_routes';
export interface EvidenceTimelineRef {
  findingId: string;
  spanId: string;
  revision: number;
  quoteVi: string;
  actor: 'PROTECTED_USER' | 'REMOTE_PARTICIPANT' | 'UNKNOWN';
  speaker: 'PROTECTED_USER' | 'REMOTE_PARTICIPANT' | 'UNKNOWN';
  assertion: 'DIRECT' | 'NEGATED' | 'REPORTED' | 'UNCERTAIN';
  status: 'ACTIVE' | 'CORRECTED' | 'RETRACTED';
  validity: 'current' | 'superseded' | 'missing';
}
export interface InvestigationContext {
  hypotheses: string[];
  supportingRefs: EvidenceTimelineRef[];
  opposingRefs: EvidenceTimelineRef[];
  unknowns: string[];
  identityVerificationStatus: 'UNVERIFIED';
}
export interface InvestigationRecord {
  id: string;
  decisionId: string;
  status: InvestigationStatus;
  reasonVi: string;
  context?: InvestigationContext;
  input: {
    consentEpoch: number;
    stateVersion: number;
    transcriptWatermark: number;
    kbVersion: string;
    policyVersion: string;
    scenarioIds: string[];
    organizationIds: string[];
    revisions: { spanId: string; revision: number }[];
  };
  informationGaps: ('safety_guidance' | 'verification_channel')[];
  toolCalls: {
    id: string;
    toolId: InvestigationToolId;
    reasonVi: string;
    query: { scenarioIds: string[]; organizationIds: string[] };
    status: 'running' | 'complete' | 'unavailable' | 'failed' | 'cancelled';
    resultIds: string[];
    sourceIds: string[];
    sourceRefs: {
      id: string;
      publisher: string;
      url: string;
      version: string;
      checkedAt: string;
    }[];
    startedAt: string;
    completedAt?: string;
    latencyMs?: number;
    errorCode?:
      | 'TOOL_FAILED'
      | 'TOOL_NOT_APPROVED'
      | 'NO_APPROVED_RESULT'
      | 'INVESTIGATION_TIMEOUT'
      | 'OBSOLETE_INPUT'
      | 'CANCELLED';
  }[];
  synthesisCount: number;
  timings?: { totalMs: number; synthesisMs?: number };
  explanation?: {
    method: 'local_grounded';
    points: {
      cardId: string;
      cardVersion: string;
      textVi: string;
      scopeLimitVi: string;
      citations: KnowledgeCard['citations'];
    }[];
    routeIds: string[];
  };
  knowledge: KnowledgePresentation;
  startedAt: string;
  completedAt?: string;
  errorCode?:
    | 'NO_APPROVED_RESULT'
    | 'CITATION_INVALID'
    | 'SCOPE_MISMATCH'
    | 'TOOL_FAILED'
    | 'TOOL_NOT_APPROVED'
    | 'INVESTIGATION_TIMEOUT'
    | 'OBSOLETE_INPUT'
    | 'CANCELLED'
    | 'NO_USEFUL_GAP';
}

export function isInvestigationCurrent(
  run: import('./run').SelfTestRun,
  record: InvestigationRecord,
): boolean {
  const historical = run.status === 'completed';
  return (
    !run.protectionStoppedAt &&
    run.status !== 'stopped' &&
    run.status !== 'failed' &&
    (historical
      ? run.policyDecisions.some((policy) => policy.id === record.decisionId)
      : run.policyDecisions.at(-1)?.id === record.decisionId) &&
    (run.transcriptWatermark === undefined ||
      record.input.transcriptWatermark === run.transcriptWatermark) &&
    (!record.context ||
      [...record.context.supportingRefs, ...record.context.opposingRefs].every(
        (ref) =>
          ref.validity !== 'current' ||
          run.transcript.some(
            (span) =>
              span.id === ref.spanId &&
              (span.revision ?? 1) === ref.revision &&
              span.text.includes(ref.quoteVi),
          ),
      )) &&
    record.input.revisions.every((ref) =>
      run.transcript.some(
        (span) =>
          span.id === ref.spanId &&
          !span.retractedAt &&
          (span.revision ?? 1) === ref.revision,
      ),
    )
  );
}
