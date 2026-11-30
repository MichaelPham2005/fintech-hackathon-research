import type { Metadata } from 'next';
import { LiveJoinFlow } from '@/components/live-test/live-join-flow';
import { Breadcrumbs } from '@/components/layout/breadcrumbs';
import { requireFeature } from '@/infrastructure/config/require-feature';
import { vi } from '@/i18n/vi';

export const metadata: Metadata = {
  title: vi.liveJoin.title,
  description: vi.liveJoin.description,
};
export default async function LiveJoinPage({
  params,
}: {
  params: Promise<{ inviteToken: string }>;
}) {
  requireFeature('liveTest');
  const { inviteToken } = await params;
  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <Breadcrumbs
        items={[
          { label: vi.navigation.home, href: '/' },
          { label: vi.navigation.liveTest, href: '/live' },
          { label: vi.liveJoin.breadcrumb },
        ]}
      />
      <LiveJoinFlow inviteToken={inviteToken} />
    </div>
  );
}
