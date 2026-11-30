import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ExecutionModeBadge } from '@/components/feedback/execution-mode-badge';
import { vi } from '@/i18n/vi';

export function DeviceCheckLobby({
  readyDeviceCount,
  onRecheck,
}: {
  readyDeviceCount: number;
  onRecheck: () => void;
}) {
  return (
    <Card aria-labelledby="device-lobby-title">
      <CardHeader>
        <CardTitle id="device-lobby-title">
          {vi.deviceCheck.lobbyTitle}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <ExecutionModeBadge mode="ui_simulation" />
        <p>{vi.deviceCheck.lobbyDescription}</p>
        <p className="text-small text-muted-foreground">
          {readyDeviceCount === 2
            ? vi.deviceCheck.lobbyBothReady
            : vi.deviceCheck.lobbyWaiting}
        </p>
        <Button variant="outline" onClick={onRecheck}>
          {vi.deviceCheck.lobbyRecheck}
        </Button>
      </CardContent>
    </Card>
  );
}
