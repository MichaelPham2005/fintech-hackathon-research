import type {
  ScenarioCatalogueService,
  ScenarioDefinition,
} from '@/domain/self-test/scenario';
import { mockScenarioCatalogue } from '@/mocks/scenario-catalogue';
import { parseScenarioCatalogue } from './scenario-schema';

export class MockScenarioCatalogueService implements ScenarioCatalogueService {
  constructor(
    private readonly catalogue: ScenarioDefinition[] = mockScenarioCatalogue,
  ) {}
  async listScenarios(): Promise<ScenarioDefinition[]> {
    return parseScenarioCatalogue(this.catalogue);
  }
  async getScenario(id: string): Promise<ScenarioDefinition | null> {
    return (
      (await this.listScenarios()).find((scenario) => scenario.id === id) ??
      null
    );
  }
}
