import type { ModeHealth } from '@/domain/shared/gateway';

// Replace with a validated backend snapshot when a health contract is available.
// A feature flag or a successful page load cannot establish service readiness.
export const serviceHealth: ModeHealth = {
  selfTest: 'unknown',
  liveTest: 'unknown',
  demoStage: 'unknown',
};
