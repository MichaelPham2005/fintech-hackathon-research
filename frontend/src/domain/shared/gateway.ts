import type { FeatureFlags, FeatureId } from './navigation';
import type { ServiceHealth } from './status';

export type ModeHealth = Record<FeatureId, ServiceHealth>;

export function getGatewayHealth(
  flags: FeatureFlags,
  health: ModeHealth,
): ServiceHealth {
  const enabled = (Object.keys(flags) as FeatureId[]).filter(
    (mode) => flags[mode],
  );
  if (enabled.length === 0) return 'unknown';
  const states = enabled.map((mode) => health[mode]);
  if (states.every((state) => state === 'unavailable')) return 'unavailable';
  if (states.some((state) => state === 'degraded' || state === 'unavailable'))
    return 'degraded';
  if (states.every((state) => state === 'ready')) return 'ready';
  return 'unknown';
}
