'use client';

import Link from 'next/link';
import { useState } from 'react';
import type { LiveJoinError } from '@/domain/live-test/join';
import { EmptyState } from '@/components/feedback/empty-state';
import { Button } from '@/components/ui/button';
import { vi } from '@/i18n/vi';

export function LiveJoinErrorState({
  error,
  onRetry,
}: {
  error: LiveJoinError;
  onRetry: () => void;
}) {
  const copy = vi.liveJoin;
  const text = copy.errors[error];
  const [feedback, setFeedback] = useState('');
  const url = typeof window === 'undefined' ? '' : window.location.href;
  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url);
      setFeedback(copy.copied);
    } catch {
      setFeedback(copy.manualCopy);
    }
  }
  const primary =
    error === 'busy' || error === 'offline' ? (
      <Button onClick={onRetry}>{text.action}</Button>
    ) : error === 'unsupported_environment' ? (
      <Button onClick={copyLink}>{text.action}</Button>
    ) : (
      <Button asChild>
        <Link
          href={
            error === 'room_full' || error === 'session_cancelled'
              ? '/live/create'
              : '/live#live-join-code'
          }
        >
          {text.action}
        </Link>
      </Button>
    );
  return (
    <div className="mx-auto max-w-5xl" role="alert">
      <EmptyState
        title={text.title}
        description={text.description}
        action={
          <div className="space-y-4">
            <div className="flex flex-wrap gap-3">
              {primary}
              <Button asChild variant="ghost">
                <Link href="/live">{copy.exit}</Link>
              </Button>
            </div>
            {error === 'unsupported_environment' && (
              <div className="space-y-2">
                <label
                  htmlFor="unsupported-invite-url"
                  className="block text-small font-medium"
                >
                  {copy.linkLabel}
                </label>
                <input
                  id="unsupported-invite-url"
                  readOnly
                  value={url}
                  onFocus={(event) => event.currentTarget.select()}
                  className="min-h-11 w-full min-w-0 rounded-sm border bg-muted px-3 text-small"
                />
                <p className="text-small text-muted-foreground">
                  {copy.manualCopy}
                </p>
              </div>
            )}
            <p
              role="status"
              aria-live="polite"
              className="text-small text-muted-foreground"
            >
              {feedback}
            </p>
          </div>
        }
      />
    </div>
  );
}
