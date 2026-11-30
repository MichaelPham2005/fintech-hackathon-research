import { notFound } from 'next/navigation';
import { type FeatureId } from '@/domain/shared/navigation';
import { featureFlags } from './env';
export function requireFeature(feature: FeatureId) {
  if (!featureFlags[feature]) notFound();
}
