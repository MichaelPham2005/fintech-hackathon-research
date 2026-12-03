import type { ExecutionMode, PipelineStage } from './status';
import type { KnowledgePresentation } from '@/domain/self-test/knowledge';

export type AssertionType =
  'direct' | 'negated' | 'reported' | 'quoted' | 'corrected' | 'uncertain';
export type StageStatus =
  'waiting' | 'active' | 'complete' | 'degraded' | 'failed' | 'skipped';
export interface TranscriptUtterance {
  turnId?: string;
  audioState?: 'observed';
  revision?: number;
  id: string;
  runId: string;
  speakerId: string;
  speakerLabelVi: string;
  startedAtMs: number;
  endedAtMs?: number;
  text: string;
  isFinal: boolean;
  confidence?: number;
  assertionType?: AssertionType;
  assertionClauses?: {
    start: number;
    end: number;
    assertionType: AssertionType;
  }[];
  revisionOfId?: string;
  retractedAt?: string;
}
export interface EvidenceReference {
  id: string;
  utteranceId: string;
  quote: string;
  assertionType: AssertionType;
  source: 'current_run' | 'authorized_incident';
  confidence?: number;
  status: 'candidate' | 'validated' | 'retracted' | 'expired';
  createdAt: string;
}
export interface Observation {
  id: string;
  code: string;
  labelVi: string;
  summaryVi: string;
  evidenceIds: string[];
  status: 'candidate' | 'validated' | 'superseded' | 'retracted';
  uncertaintyVi?: string;
  createdAt: string;
  updatedAt: string;
}
export interface PolicyDecision {
  id: string;
  level: 'info' | 'caution' | 'warning' | 'critical';
  labelVi: string;
  summaryVi: string;
  actionVi?: string;
  reasonCodes: string[];
  observationIds: string[];
  policyVersion: string;
  issuedAt: string;
  supersedesDecisionId?: string;
  knowledge?: KnowledgePresentation;
}
export interface ProcessingStage {
  id: PipelineStage;
  labelVi: string;
  status: StageStatus;
  startedAt?: string;
  completedAt?: string;
  measuredLatencyMs?: number;
  messageVi?: string;
}
export interface DegradationInfo {
  code: string;
  messageVi: string;
  affectedStages: PipelineStage[];
  userImpactVi: string;
  canRetry: boolean;
}
export type ProtectionState =
  | 'not_started'
  | 'awaiting_authorization'
  | 'active'
  | 'caution'
  | 'warning'
  | 'critical'
  | 'withdrawing'
  | 'stopped'
  | 'degraded'
  | 'unavailable';
export interface AnalysisSnapshot {
  id: string;
  mode: ExecutionMode;
  transcript: TranscriptUtterance[];
  evidence: EvidenceReference[];
  observations: Observation[];
  policyDecisions: PolicyDecision[];
  stages: ProcessingStage[];
  degradation?: DegradationInfo;
}
