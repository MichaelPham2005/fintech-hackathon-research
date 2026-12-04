import { describe, expect, it } from 'vitest';
import {
  getPublicNavigation,
  type FeatureFlags,
  featureRoutes,
} from '@/domain/shared/navigation';
describe('navigation flags', () => {
  it('omits all disabled product modes', () => {
    expect(
      getPublicNavigation({
        selfTest: false,
        liveTest: false,
        demoStage: false,
      }),
    ).toEqual([{ href: '/', labelKey: 'home' }]);
  });
  it.each(['selfTest', 'liveTest', 'demoStage'] as const)(
    'only exposes enabled %s',
    (feature) => {
      const flags: FeatureFlags = {
        selfTest: false,
        liveTest: false,
        demoStage: false,
      };
      flags[feature] = true;
      expect(getPublicNavigation(flags).map((item) => item.href)).toEqual([
        '/',
        featureRoutes[feature].href,
      ]);
    },
  );
});
