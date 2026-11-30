import { Info } from 'lucide-react';
import {
  type ExecutionDescriptor,
  isPipelineVerified,
} from '@/domain/shared/status';
import { Badge } from '@/components/ui/badge';
import { vi } from '@/i18n/vi';

export function ExecutionModeBadge({
  mode,
  verification,
}: ExecutionDescriptor) {
  if (mode === 'ui_simulation') return null;

  const source =
    mode === 'live_pipeline' ? vi.execution.live : vi.execution.replay;
  const processing = isPipelineVerified(verification)
    ? vi.execution.verified
    : vi.execution.unverified;
  const label = source + vi.execution.separator + processing;

  return (
    <Badge variant="outline">
      <Info aria-hidden="true" />
      {label}
    </Badge>
  );
}
