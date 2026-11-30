import type { ExecutionMode } from '@/domain/shared/status';

export type ScenarioCategory =
  'risk' | 'context' | 'privacy' | 'resilience' | 'advanced';
export type AudioSource = 'synthetic' | 'consented_recording' | 'none';

export interface ScenarioDefinition {
  id: string;
  slug: string;
  titleVi: string;
  summaryVi: string;
  testGoalVi: string;
  category: ScenarioCategory;
  capabilityIds: string[];
  fixtureDurationMs?: number;
  audioSource: AudioSource;
  executionModes: ExecutionMode[];
  recommendedNextScenarioId?: string;
  enabled: boolean;
}

export interface ScenarioCatalogueService {
  listScenarios(): Promise<ScenarioDefinition[]>;
  getScenario(id: string): Promise<ScenarioDefinition | null>;
}

export const scenarioCategories: ScenarioCategory[] = [
  'risk',
  'context',
  'privacy',
  'resilience',
  'advanced',
];
