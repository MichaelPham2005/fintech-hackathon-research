'use client';
import { vi } from '@/i18n/vi';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createEngineTestRun } from '@/app/engine-test/actions';
import { Button } from '@/components/ui/button';
import { mockScenarioCatalogue } from '@/mocks/scenario-catalogue';

const copy = vi.engineTest;

export function EngineTestLauncher() {
  const router = useRouter();
  const [scenarioId, setScenarioId] = useState('police-impersonation');
  const [consent, setConsent] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);
  const inFlight = useRef(false);
  const command = useRef<{ scenarioId: string; id: string } | null>(null);
  return (
    <form
      className="space-y-4 rounded-lg border bg-card p-5"
      onSubmit={async (event) => {
        event.preventDefault();
        if (!consent || inFlight.current) return;
        inFlight.current = true;
        setPending(true);
        setError(false);
        if (command.current?.scenarioId !== scenarioId)
          command.current = { scenarioId, id: crypto.randomUUID() };
        try {
          const result = await createEngineTestRun({
            scenarioId,
            consentAccepted: true,
            mode: 'replay_real_pipeline',
            idempotencyKey: command.current.id,
          });
          if (result.status !== 'success') {
            setError(true);
            return;
          }
          router.push('/engine-test?run=' + encodeURIComponent(result.runId));
          router.refresh();
        } catch {
          setError(true);
        } finally {
          inFlight.current = false;
          setPending(false);
        }
      }}
    >
      <label className="flex max-w-md flex-col gap-2">
        {copy.script}
        <select
          className="rounded-md border bg-background p-2"
          value={scenarioId}
          disabled={pending}
          onChange={(event) => setScenarioId(event.target.value)}
        >
          {mockScenarioCatalogue
            .filter((scenario) => scenario.enabled)
            .map((scenario) => (
              <option key={scenario.id} value={scenario.id}>
                {scenario.titleVi}
              </option>
            ))}
        </select>
      </label>
      <label className="flex items-start gap-2">
        <input
          type="checkbox"
          checked={consent}
          disabled={pending}
          onChange={(event) => setConsent(event.target.checked)}
          className="mt-1"
        />
        <span>{copy.consent}</span>
      </label>
      <p className="text-sm text-muted-foreground">{copy.micNotice}</p>
      <Button type="submit" disabled={!consent || pending}>
        {pending ? copy.launching : copy.launch}
      </Button>
      {error && <p role="alert">{copy.launchFailed}</p>}
    </form>
  );
}
