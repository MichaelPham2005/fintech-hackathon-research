import { Mic, Monitor, Volume2 } from 'lucide-react';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { vi } from '@/i18n/vi';
import type { DeviceCheckState } from '@/domain/live-test/session';

export function DeviceReadinessSummary({
  device,
  expanded,
}: {
  device?: Pick<DeviceCheckState, 'microphone' | 'output' | 'browser'>;
  expanded: boolean;
}) {
  const copy = vi.liveCreate;
  const rows = [
    {
      label: copy.microphone,
      Icon: Mic,
      ready: device?.microphone === 'ready',
    },
    {
      label: copy.speaker,
      Icon: Volume2,
      ready: device?.output.status === 'confirmed',
    },
    {
      label: copy.browser,
      Icon: Monitor,
      ready: ['supported', 'partial'].includes(device?.browser ?? 'unknown'),
    },
  ];
  return (
    <Card>
      <CardHeader>
        <CardTitle>{copy.deviceTitle}</CardTitle>
        <CardDescription>{copy.deviceDescription}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <ul className="divide-y">
          {rows.map(({ label, Icon, ready }) => (
            <li
              key={label}
              className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0"
            >
              <span className="flex items-center gap-2 text-small">
                <Icon
                  className="size-4 text-muted-foreground"
                  aria-hidden="true"
                />
                {label}
              </span>
              <Badge variant="outline">
                {ready ? copy.checked : copy.unchecked}
              </Badge>
            </li>
          ))}
        </ul>
        {expanded && (
          <div
            role="status"
            className="space-y-2 rounded-md bg-muted p-4 text-small text-muted-foreground"
          >
            <p>{copy.deviceSimulation}</p>
            <p>{copy.browserHint}</p>
          </div>
        )}
        <div className="flex justify-center">
          <Badge variant="outline">{copy.noAi}</Badge>
        </div>
      </CardContent>
    </Card>
  );
}
