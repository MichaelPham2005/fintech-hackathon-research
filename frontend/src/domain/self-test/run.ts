import type {
  ProtectionState,
  TranscriptUtterance,
  EvidenceReference,
  Observation,
  PolicyDecision,
  ProcessingStage,
  DegradationInfo,
} from '@/domain/shared/analysis';
export type {
  ProtectionState,
  AssertionType,
  StageStatus,
  TranscriptUtterance,
  EvidenceReference,
  Observation,
  PolicyDecision,
  ProcessingStage,
  DegradationInfo,
} from '@/domain/shared/analysis';
import type { InvestigationRecord } from './investigation';
import type { ExecutionMode } from '@/domain/shared/status';
import type { AudioSource, ScenarioCatalogueService } from './scenario';
import type { SelfTestEvent } from './events';

export type SelfTestRunStatus =
  | 'idle'
  | 'preparing'
  | 'ready'
  | 'playing'
  | 'paused'
  | 'processing'
  | 'completed'
  | 'stopped'
  | 'degraded'
  | 'failed';
export interface SelfTestRun {
  id: string;
  scenarioId: string;
  mode: ExecutionMode;
  status: SelfTestRunStatus;
  protectionState: ProtectionState;
  startedAt?: string;
  endedAt?: string;
  fixtureVersion?: string;
  scriptTurnCount?: number;
  transcriptWatermark?: number;
  conversationDeadlineAt?: number;
  conversationDurationMs?: number;
  transcript: TranscriptUtterance[];
  evidence: EvidenceReference[];
  observations: Observation[];
  policyDecisions: PolicyDecision[];
  investigations?: InvestigationRecord[];
  stages: ProcessingStage[];
  degradation?: DegradationInfo;
  degradationHistory?: {
    at: string;
    info: DegradationInfo;
    restoredAt?: string;
  }[];
  protectionStoppedAt?: string;
  userDecisions?: UserDecision[];
  technicalProof?: {
    source: 'backend';
    speechToTextProviderLabel?: string;
    semanticModelLabel?: string;
    knowledgeVersion?: string;
    measuredEndToEndLatencyMs?: number;
    usedPrecomputedVerdict?: boolean;
  };
}
export type UserAction =
  'continue_protected' | 'stop_protection' | 'end_and_verify';
export interface UserDecision {
  id: string;
  action: UserAction;
  at: string;
}
export interface CreateRunInput {
  scenarioId: string;
  mode: ExecutionMode;
  idempotencyKey: string;
}
export interface FixturePreviewDefinition {
  scenarioId: string;
  source: AudioSource;
  durationMs?: number;
  excerpts: string[];
  audioAvailable: boolean;
}
export interface SelfTestService extends ScenarioCatalogueService {
  getFixturePreview(
    scenarioId: string,
  ): Promise<FixturePreviewDefinition | null>;
  createRun(input: CreateRunInput): Promise<SelfTestRun>;
  getRun(runId: string): Promise<SelfTestRun | null>;
  startRun(runId: string): Promise<void>;
  pauseRun(runId: string): Promise<void>;
  resumeRun(runId: string): Promise<void>;
  stepRun(runId: string): Promise<SelfTestRun>;
  resetRun(runId: string): Promise<SelfTestRun>;
  stopRun(runId: string): Promise<void>;
  applyUserDecision(runId: string, action: UserAction): Promise<SelfTestRun>;
  subscribe(runId: string, onEvent: (event: SelfTestEvent) => void): () => void;
}
export type LaunchResult =
  | { status: 'success'; runId: string }
  | { status: 'error'; code: 'unavailable' | 'failed' };

export class SelfTestPlaybackUnavailableError extends Error {
  constructor() {
    super('Scenario timeline is not implemented');
    this.name = 'SelfTestPlaybackUnavailableError';
  }
}
