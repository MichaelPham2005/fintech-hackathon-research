import { CircleCheck, CircleOff, TriangleAlert } from 'lucide-react';
import { type ServiceHealth } from '@/domain/shared/status';
import { Badge } from '@/components/ui/badge';
import { vi } from '@/i18n/vi';
const icons = {
  ready: CircleCheck,
  degraded: TriangleAlert,
  unavailable: CircleOff,
};
const tones = {
  ready: 'text-status-success',
  degraded: 'text-status-degraded',
  unavailable: 'text-status-unavailable',
};
export function ServiceHealthBadge({
  health = 'unknown',
}: {
  health?: ServiceHealth;
}) {
  if (health === 'unknown') return null;

  const Icon = icons[health];
  return (
    <span role="status" aria-live="polite" aria-atomic="true">
      <Badge variant="outline">
        <Icon aria-hidden="true" className={tones[health]} />
        {vi.serviceHealth[health]}
      </Badge>
    </span>
  );
}
