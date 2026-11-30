export type FeatureId = 'selfTest' | 'liveTest' | 'demoStage';
export type FeatureFlags = Record<FeatureId, boolean>;
export type NavigationItem = {
  href: string;
  labelKey: 'home' | FeatureId;
};
export const featureRoutes = {
  selfTest: { href: '/self-test', labelKey: 'selfTest' },
  liveTest: { href: '/live', labelKey: 'liveTest' },
  demoStage: { href: '/demo-stage', labelKey: 'demoStage' },
} as const;
const featureIds = ['selfTest', 'liveTest', 'demoStage'] as const;

export function getPublicNavigation(flags: FeatureFlags): NavigationItem[] {
  return [
    { href: '/', labelKey: 'home' },
    ...featureIds
      .filter((feature) => flags[feature])
      .map((feature) => featureRoutes[feature]),
  ];
}
