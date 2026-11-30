import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import { LiveIntroduction } from '@/components/live-test/live-introduction';
import { Breadcrumbs } from '@/components/layout/breadcrumbs';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/alert';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from '@/components/ui/card';
import { requireFeature } from '@/infrastructure/config/require-feature';
import { vi } from '@/i18n/vi';

export const metadata: Metadata = {
  title: vi.liveCreate.title,
  description: vi.liveCreate.description,
};

export default async function LiveEntry({
  searchParams,
}: {
  searchParams: Promise<{ invite?: string | string[] }>;
}) {
  requireFeature('liveTest');
  const copy = vi.liveCreate;
  const { invite: input } = await searchParams;
  let error: string | undefined;
  if (input !== undefined) {
    const code = typeof input === 'string' ? input.trim().toUpperCase() : '';
    if (!/^[A-HJ-NP-Z2-9]{6}$/.test(code)) error = copy.invalidCode;
    else {
      redirect('/live/join/' + encodeURIComponent(code));
    }
  }
  return (
    <div className="mx-auto max-w-5xl space-y-7">
      <Breadcrumbs
        items={[
          { label: vi.navigation.home, href: '/' },
          { label: vi.navigation.liveTest },
        ]}
      />
      <LiveIntroduction />
      {error && (
        <Alert
          role="alert"
          className="border-status-warning/40 bg-status-warning/10"
        >
          {error}
        </Alert>
      )}
      <Card className="shadow-elevated">
        <CardHeader>
          <CardTitle>{copy.createTitle}</CardTitle>
          <CardDescription>{copy.anonymous}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <Button asChild className="w-full md:w-auto">
            <Link href="/live/create">
              {copy.create}
              <ArrowRight aria-hidden="true" />
            </Link>
          </Button>
          <form action="/live" method="get" className="space-y-2">
            <label
              htmlFor="live-join-code"
              className="block text-small font-medium"
            >
              {copy.enterCode}
            </label>
            <div className="flex flex-wrap gap-2">
              <input
                id="live-join-code"
                name="invite"
                required
                pattern="[A-Ha-hJ-Nj-nP-Zp-z2-9]{6}"
                minLength={6}
                maxLength={6}
                autoCapitalize="characters"
                autoComplete="off"
                spellCheck={false}
                className="min-h-11 w-36 rounded-sm border bg-muted px-3 font-mono uppercase tracking-widest"
                aria-describedby="live-code-help"
              />
              <Button variant="outline" type="submit">
                {copy.inspect}
              </Button>
            </div>
            <p
              id="live-code-help"
              className="text-caption text-muted-foreground"
            >
              {copy.codeHint}
            </p>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
