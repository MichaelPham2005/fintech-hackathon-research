'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Mic, Smartphone, Users } from 'lucide-react';
import { ExecutionModeBadge } from '@/components/feedback/execution-mode-badge';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import type { LiveTestJoinService } from '@/domain/live-test/service';
import { useLiveTestJoin } from '@/hooks/use-live-test-join';
import { liveTestJoinService } from '@/infrastructure/live-test/join-service';
import { supportsLiveJoin } from '@/infrastructure/live-test/join-environment';
import { vi } from '@/i18n/vi';
import { LiveJoinLoading } from './live-join-loading';
import { LiveJoinErrorState } from './live-join-error';
import { DeviceCheckStep } from './device-check-step';
import { DeviceCheckLobby } from './device-check-lobby';

export function LiveJoinFlow({
  inviteToken,
  service = liveTestJoinService,
  supported = supportsLiveJoin,
}: {
  inviteToken: string;
  service?: LiveTestJoinService;
  supported?: () => boolean;
}) {
  const flow = useLiveTestJoin(inviteToken, service, supported);
  const [lobby, setLobby] = useState(false);
  const [checking, setChecking] = useState(true);
  const router = useRouter();
  const copy = vi.liveJoin;
  if (flow.loading) return <LiveJoinLoading />;
  if (flow.error)
    return (
      <LiveJoinErrorState
        error={flow.error}
        onRetry={() => void flow.retry()}
      />
    );
  if (!flow.summary) return <LiveJoinLoading />;
  const summary = flow.summary;
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header className="space-y-4">
        <div className="flex flex-wrap gap-3">
          <Badge>
            <Smartphone aria-hidden="true" />
            {copy.role}
          </Badge>
          <ExecutionModeBadge mode={summary.mode} />
        </div>
        <h1 className="text-h1 font-bold md:text-display">{copy.title}</h1>
        <p className="text-muted-foreground">{copy.description}</p>
      </header>
      <Card className="shadow-elevated">
        <CardHeader>
          <CardTitle>{copy.summary}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-small text-muted-foreground">{copy.code}</p>
              <p className="font-mono text-h1 font-bold tracking-widest">
                {summary.code}
              </p>
            </div>
            <Badge variant="outline">
              {flow.joined ? copy.joined : copy.inviteReady}
            </Badge>
          </div>
          <div className="space-y-2 rounded-md bg-muted p-4 text-small">
            <p className="flex items-center gap-2 font-medium">
              <Users
                className="size-4 shrink-0 text-primary"
                aria-hidden="true"
              />
              {copy.capacity}
            </p>
            <p className="text-muted-foreground">
              {copy.participantCounts[summary.participantCount === 1 ? 1 : 2]}
            </p>
          </div>
          <p className="flex items-start gap-3">
            <Mic
              className="mt-1 size-5 shrink-0 text-primary"
              aria-hidden="true"
            />
            {copy.next}
          </p>
          <p className="text-small leading-relaxed text-muted-foreground">
            {copy.consent}
          </p>
          <div className="flex flex-col gap-3 sm:flex-row">
            {flow.joined ? (
              <Button
                onClick={() => {
                  setChecking(true);
                  setLobby(false);
                }}
                className="w-full sm:w-auto"
              >
                {copy.check}
              </Button>
            ) : (
              <Button
                onClick={() => void flow.check()}
                disabled={flow.pending}
                aria-busy={flow.pending}
                className="w-full sm:w-auto"
              >
                {flow.pending ? copy.checking : copy.check}
              </Button>
            )}
            {flow.joined ? (
              <Button
                variant="outline"
                disabled={flow.pending}
                onClick={async () => {
                  if (await flow.leave()) router.push('/live');
                }}
              >
                {flow.pending ? copy.leaving : copy.leave}
              </Button>
            ) : (
              <Button asChild variant="outline">
                <Link href="/live">{copy.leave}</Link>
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
      {flow.joined && checking && (
        <section
          id="live-join-device"
          tabIndex={-1}
          className="scroll-mt-6 space-y-4"
        >
          <p role="status" className="text-small text-muted-foreground">
            {copy.preparation}
          </p>
          {lobby ? (
            <DeviceCheckLobby
              readyDeviceCount={
                'readyDeviceCount' in summary ? summary.readyDeviceCount : 0
              }
              onRecheck={() => setLobby(false)}
            />
          ) : (
            <DeviceCheckStep
              onUpdate={flow.updateDevice}
              onContinue={() => setLobby(true)}
              onBack={() => setChecking(false)}
            />
          )}
        </section>
      )}
    </div>
  );
}
