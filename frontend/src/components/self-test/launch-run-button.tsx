'use client';
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, LoaderCircle, ShieldCheck } from 'lucide-react';
import { createSelfTestRun } from '@/app/self-test/[scenarioId]/actions';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { vi } from '@/i18n/vi';

export function LaunchRunButton({
  scenarioId,
  enabled,
  children,
  mode = 'ui_simulation',
}: {
  scenarioId: string;
  enabled: boolean;
  children?: ReactNode;
  mode?: 'ui_simulation' | 'replay_real_pipeline';
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [error, setError] = useState<'failed' | 'unavailable' | null>(null);
  const inFlight = useRef(false);
  const requestKey = useRef<string | null>(null);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  async function launch() {
    if (inFlight.current || !enabled || !consentAccepted) return;
    inFlight.current = true;
    setPending(true);
    setError(null);
    try {
      requestKey.current ??= crypto.randomUUID();
      const result = await createSelfTestRun({
        scenarioId,
        mode,
        idempotencyKey: requestKey.current,
        consentAccepted,
      });
      if (!mounted.current) return;
      if (result.status === 'error') {
        setError(result.code);
        inFlight.current = false;
        setPending(false);
        return;
      }
      const query = new URLSearchParams({ run: result.runId });
      router.push(`/self-test/${scenarioId}?${query.toString()}`);
    } catch {
      if (mounted.current) {
        setError('failed');
        inFlight.current = false;
        setPending(false);
      }
    }
  }
  return (
    <div aria-busy={pending} className="space-y-4">
      <section className="disclosure-consent">
        <ShieldCheck size={34} aria-hidden="true" />
        <div>
          <h2>
            {mode === 'replay_real_pipeline'
              ? vi.selfTestBackend.consentTitle
              : vi.disclosure.consentTitle}
          </h2>
          <p>
            {mode === 'replay_real_pipeline'
              ? vi.selfTestBackend.consentNotice
              : vi.disclosure.consentDescription}
          </p>
          <label className="disclosure-checkbox">
            <input
              type="checkbox"
              checked={consentAccepted}
              disabled={pending || !enabled}
              onChange={(event) => setConsentAccepted(event.target.checked)}
            />
            <span>
              {mode === 'replay_real_pipeline'
                ? vi.selfTestBackend.consentLabel
                : vi.disclosure.consentLabel}
            </span>
          </label>
        </div>
      </section>
      {children}
      {error && (
        <Alert role="alert">
          <AlertDescription>
            {error === 'unavailable'
              ? vi.disclosure.launchUnavailable
              : vi.disclosure.launchFailed}
          </AlertDescription>
        </Alert>
      )}
      <div className="disclosure-actions">
        <Button asChild variant="ghost">
          <Link href="/self-test">
            <ArrowLeft aria-hidden="true" />
            {vi.disclosure.back}
          </Link>
        </Button>
        <Button
          onClick={launch}
          disabled={!enabled || pending || !consentAccepted}
          aria-disabled={!enabled || pending || !consentAccepted}
          className="min-h-12 w-full justify-between sm:w-auto"
        >
          {pending
            ? vi.disclosure.starting
            : error
              ? vi.disclosure.retry
              : vi.disclosure.start}
          {pending ? (
            <LoaderCircle
              className="motion-safe:animate-spin"
              aria-hidden="true"
            />
          ) : (
            <ArrowRight aria-hidden="true" />
          )}
        </Button>
      </div>
    </div>
  );
}
