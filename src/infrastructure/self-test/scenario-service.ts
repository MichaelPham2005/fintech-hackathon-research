import type {
  ScenarioCatalogueService,
  ScenarioDefinition,
} from '@/domain/self-test/scenario';
import { selfTestService } from './self-test-service';

// Replace this adapter when the backend catalogue endpoint is implemented.
export const scenarioCatalogueService: ScenarioCatalogueService =
  selfTestService;

export type CatalogueResult =
  | { state: 'ready'; scenarios: ScenarioDefinition[] }
  | { state: 'unavailable'; scenarios: ScenarioDefinition[] };
export async function loadScenarioCatalogue(
  service: ScenarioCatalogueService = scenarioCatalogueService,
): Promise<CatalogueResult> {
  try {
    return { state: 'ready', scenarios: await service.listScenarios() };
  } catch {
    return { state: 'unavailable', scenarios: [] };
  }
}
