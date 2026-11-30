import { Badge } from '@/components/ui/badge';
import { vi } from '@/i18n/vi';
import { cn } from '@/lib/cn';

export function ScenarioCapabilities({
  ids,
  className,
}: {
  ids: string[];
  className?: string;
}) {
  return (
    <div className={cn('flex flex-wrap gap-2', className)}>
      {ids.map((id) => (
        <Badge key={id}>
          {Object.hasOwn(vi.lab.capabilities, id)
            ? vi.lab.capabilities[id as keyof typeof vi.lab.capabilities]
            : vi.lab.unknownCapability}
        </Badge>
      ))}
    </div>
  );
}
