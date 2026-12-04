'use client';

import { useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Check,
  Copy,
  Link2,
  Monitor,
  RefreshCw,
  Smartphone,
  Users,
} from 'lucide-react';
import type { LiveTestCreateService } from '@/domain/live-test/service';
import { liveTestCreateService } from '@/infrastructure/live-test/create-service';
import { useLiveTestCreate } from '@/hooks/use-live-test-create';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert } from '@/components/ui/alert';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from '@/components/ui/card';
import { vi } from '@/i18n/vi';
import { Breadcrumbs } from '@/components/layout/breadcrumbs';
import { LiveIntroduction } from './live-introduction';
import { DeviceReadinessSummary } from './device-readiness-summary';
import { DeviceCheckStep } from './device-check-step';
import { DeviceCheckLobby } from './device-check-lobby';
import { selectReadyParticipantCount } from '@/domain/live-test/selectors';

export function LiveCreateFlow({
  service = liveTestCreateService,
}: {
  service?: LiveTestCreateService;
}) {
  const flow = useLiveTestCreate(service);
  const origin = typeof window === 'undefined' ? '' : window.location.origin;
  const [feedback, setFeedback] = useState('');
  const [expanded, setExpanded] = useState(false);
  const [lobby, setLobby] = useState(false);
  const inviteHeading = useRef<HTMLHeadingElement>(null);
  const copyVersion = useRef(0);
  const copy = vi.liveCreate;
  const session = flow.session;
  const ended = !!session && ['ended', 'failed'].includes(session.callState);
  const invite = !ended ? session?.invite : undefined;
  const url =
    invite && origin
      ? new URL('/live/join/' + encodeURIComponent(invite.code), origin).href
      : '';
  const usable = invite?.state === 'available';
  const creator = session?.participants.find((p) => p.role === 'creator');
  const guest = session?.participants.find((p) => p.role === 'guest');
  const displayedError =
    flow.error ?? (invite?.state === 'expired' ? 'invite_expired' : undefined);

  async function create() {
    setFeedback('');
    setExpanded(false);
    setLobby(false);
    if (await flow.create())
      requestAnimationFrame(() => inviteHeading.current?.focus());
  }
  async function renew() {
    copyVersion.current++;
    setFeedback('');
    if (await flow.renew()) setFeedback(copy.renewed);
  }
  async function cancel() {
    copyVersion.current++;
    setFeedback('');
    if (await flow.cancel()) {
      setFeedback(copy.cancelled);
      setExpanded(false);
    } else setFeedback(copy.cancelFailed);
  }
  async function copyLink() {
    const version = ++copyVersion.current;
    try {
      await navigator.clipboard.writeText(url);
      if (version === copyVersion.current) setFeedback(copy.copied);
    } catch {
      if (version === copyVersion.current) setFeedback(copy.copyFailed);
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <Breadcrumbs
        items={[
          { label: vi.navigation.home, href: '/' },
          { label: vi.navigation.liveTest, href: '/live' },
          { label: copy.create },
        ]}
      />
      <LiveIntroduction creating />
      {displayedError && (
        <Alert
          role="alert"
          className="border-status-warning/40 bg-status-warning/10"
        >
          {copy.errors[displayedError]}
        </Alert>
      )}
      <p
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="text-small text-primary"
      >
        {feedback}
      </p>
      {!invite && (
        <Card className="shadow-elevated">
          <CardHeader>
            <CardTitle>{copy.invitation}</CardTitle>
            <CardDescription>{copy.anonymous}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              onClick={create}
              disabled={flow.pending}
              aria-busy={flow.pending}
            >
              <Link2 aria-hidden="true" />
              {flow.pending ? copy.creating : copy.create}
            </Button>
          </CardContent>
        </Card>
      )}
      {invite && session && (
        <>
          <div
            className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]"
            aria-busy={flow.pending}
          >
            <Card className="min-w-0 shadow-elevated">
              <CardHeader>
                <CardTitle ref={inviteHeading} tabIndex={-1}>
                  {copy.invitation}
                </CardTitle>
                <CardDescription>{copy.inviteHint}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid items-center gap-5 sm:grid-cols-[auto_minmax(0,1fr)]">
                  {usable && url && (
                    <figure className="space-y-2 text-center">
                      <QRCodeSVG
                        value={url}
                        size={176}
                        marginSize={4}
                        level="M"
                        role="img"
                        aria-label={copy.qr}
                        title={copy.qr}
                        className="mx-auto max-w-full rounded-md border"
                      />
                      <figcaption className="text-caption text-muted-foreground">
                        {copy.qrHint}
                      </figcaption>
                    </figure>
                  )}
                  <div className="min-w-0 space-y-3">
                    <p
                      id="session-code-label"
                      className="text-small text-muted-foreground"
                    >
                      {copy.code}
                    </p>
                    <p
                      aria-labelledby="session-code-label"
                      className="font-mono text-display font-bold tracking-[0.12em] text-brand-navy"
                    >
                      {invite.code}
                    </p>
                    <p className="text-caption text-muted-foreground">
                      {copy.codeHint}
                    </p>
                    <Badge variant="outline">
                      {invite.state === 'available'
                        ? copy.available
                        : invite.state === 'redeemed'
                          ? copy.redeemed
                          : invite.state === 'expired'
                            ? copy.errors.invite_expired
                            : copy.revoked}
                    </Badge>
                  </div>
                </div>
                <div className="space-y-2">
                  <label
                    htmlFor="live-invite-url"
                    className="text-small font-medium"
                  >
                    {copy.link}
                  </label>
                  <input
                    id="live-invite-url"
                    readOnly
                    value={usable ? url : ''}
                    onFocus={(event) => event.currentTarget.select()}
                    className="min-h-11 w-full min-w-0 rounded-sm border bg-muted px-3 text-small"
                  />
                  <Button
                    variant="outline"
                    onClick={copyLink}
                    disabled={!usable || flow.pending || !url}
                    className="w-full sm:w-auto"
                  >
                    {feedback === copy.copied ? (
                      <Check aria-hidden="true" />
                    ) : (
                      <Copy aria-hidden="true" />
                    )}
                    {feedback === copy.copied ? copy.copied : copy.copy}
                  </Button>
                </div>
                <p className="flex flex-wrap gap-2 text-small text-muted-foreground">
                  <span>{copy.expires}</span>
                  <time dateTime={invite.expiresAt}>
                    {new Intl.DateTimeFormat('vi-VN', {
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit',
                      day: '2-digit',
                      month: '2-digit',
                    }).format(new Date(invite.expiresAt))}
                  </time>
                </p>
                <div className="flex flex-wrap gap-3 border-t pt-5">
                  <Button
                    variant="outline"
                    onClick={renew}
                    disabled={flow.pending || session.participants.length >= 2}
                  >
                    <RefreshCw aria-hidden="true" />
                    {copy.renew}
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={cancel}
                    disabled={flow.pending}
                    className="text-destructive"
                  >
                    {copy.cancel}
                  </Button>
                </div>
              </CardContent>
            </Card>
            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Users className="size-5 text-primary" aria-hidden="true" />
                    {copy.participants}
                  </CardTitle>
                  <CardDescription>{copy.capacity}</CardDescription>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-3">
                    {[
                      {
                        label: copy.you,
                        detail: copy.thisDevice,
                        participant: creator,
                        Icon: Monitor,
                      },
                      {
                        label: guest ? copy.guest : copy.waiting,
                        detail: copy.secondDevice,
                        participant: guest,
                        Icon: Smartphone,
                      },
                    ].map(({ label, detail, participant, Icon }) => (
                      <li
                        key={detail}
                        className="flex items-start gap-3 rounded-md border p-4"
                      >
                        <Icon
                          className="size-9 shrink-0 rounded-sm bg-accent p-2 text-primary"
                          aria-hidden="true"
                        />
                        <div className="min-w-0 space-y-1">
                          <p className="text-small font-semibold">{label}</p>
                          <p className="text-caption text-muted-foreground">
                            {detail}
                          </p>
                          {participant && (
                            <Badge variant="outline">
                              {participant.presence === 'connected'
                                ? copy.joined
                                : copy.left}
                            </Badge>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
              <div id="live-device-summary">
                <DeviceReadinessSummary
                  device={
                    creator ? session.deviceChecks[creator.id] : undefined
                  }
                  expanded={false}
                />
              </div>
              <Button
                className="w-full"
                onClick={() => {
                  setExpanded(true);
                  setLobby(false);
                }}
                aria-expanded={expanded}
                aria-controls="device-check-panel"
              >
                <Monitor aria-hidden="true" />
                {copy.deviceCheck}
              </Button>
            </div>
          </div>
          {expanded &&
            flow.access &&
            (lobby ? (
              <DeviceCheckLobby
                readyDeviceCount={selectReadyParticipantCount(session)}
                onRecheck={() => setLobby(false)}
              />
            ) : (
              <DeviceCheckStep
                key={flow.access.participantId}
                onUpdate={flow.updateDevice}
                onContinue={() => setLobby(true)}
                onBack={() => setExpanded(false)}
                health={session.health}
              />
            ))}
        </>
      )}
    </div>
  );
}
