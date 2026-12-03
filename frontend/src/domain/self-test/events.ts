import type { InvestigationRecord } from './investigation';
import type {
  DegradationInfo,
  EvidenceReference,
  Observation,
  PolicyDecision,
  ProcessingStage,
  SelfTestRun,
  TranscriptUtterance,
  UserDecision,
} from './run';

export interface EventMetadata {
  runId: string;
  epoch: number;
  at: string;
  eventId?: string;
  stateVersion?: number;
  transcriptWatermark?: number;
}
export type SelfTestEvent = EventMetadata &
  (
    | { type: 'run.snapshot'; run: SelfTestRun }
    | { type: 'run.reset'; run: SelfTestRun }
    | { type: 'run.started'; fixtureVersion?: string }
    | { type: 'run.paused' }
    | { type: 'run.resumed' }
    | { type: 'run.completed' }
    | { type: 'run.stopped' }
    | { type: 'user.decision'; decision: UserDecision }
    | { type: 'stage.updated'; stage: ProcessingStage }
    | { type: 'transcript.upserted'; utterance: TranscriptUtterance }
    | { type: 'evidence.upserted'; evidence: EvidenceReference }
    | { type: 'evidence.retracted'; evidenceId: string }
    | { type: 'observation.upserted'; observation: Observation }
    | { type: 'policy.issued'; decision: PolicyDecision }
    | { type: 'service.degraded'; degradation: DegradationInfo }
    | { type: 'service.restored' }
    | { type: 'investigation.updated'; investigation: InvestigationRecord }
    | { type: 'run.failed'; code: string; messageVi: string }
  );
export type EventPayload = SelfTestEvent extends infer E
  ? E extends SelfTestEvent
    ? Omit<E, keyof EventMetadata>
    : never
  : never;
export interface SelfTestState {
  run: SelfTestRun;
  epoch: number;
  stateVersion?: number;
  appliedEventIds: string[];
  entityRevisions: Record<string, { at: string; stateVersion?: number }>;
  lastEventAt?: string;
  failure?: { code: string; messageVi: string };
}
