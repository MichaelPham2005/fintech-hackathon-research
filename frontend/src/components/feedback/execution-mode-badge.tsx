import { Info } from 'lucide-react';
import type { ExecutionDescriptor } from '@/domain/shared/status';
import { Badge } from '@/components/ui/badge';
import { vi } from '@/i18n/vi';

export function ExecutionModeBadge({ mode }: ExecutionDescriptor) {
  if (mode !== 'live_pipeline') return null;

  return (
    <Badge variant="outline">
      <Info aria-hidden="true" />
      {vi.execution.live}
    </Badge>
  );
}
