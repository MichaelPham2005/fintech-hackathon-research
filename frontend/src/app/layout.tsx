import type { Metadata, Viewport } from 'next';
import { Be_Vietnam_Pro } from 'next/font/google';
import { PageContainer } from '@/components/layout/page-container';
import { PublicHeader } from '@/components/layout/public-header';
import { ShieldMark } from '@/components/branding/shield-mark';
import { getPublicNavigation } from '@/domain/shared/navigation';
import { getGatewayHealth } from '@/domain/shared/gateway';
import { featureFlags } from '@/infrastructure/config/env';
import { serviceHealth } from '@/infrastructure/config/service-health';
import { vi } from '@/i18n/vi';
import './globals.css';

const beVietnamPro = Be_Vietnam_Pro({
  subsets: ['latin', 'vietnamese'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-be-vietnam-pro',
  display: 'swap',
  fallback: ['Inter', 'system-ui', 'sans-serif'],
});
const SITE_TITLE = 'CallShield VN — Bảo vệ cuộc gọi tài chính bằng AI';
const SITE_DESCRIPTION =
  'Trợ lý AI nhận diện dấu hiệu lừa đảo và thao túng tài chính theo thời gian thực trong cuộc gọi tiếng Việt — trích dẫn bằng chứng nguyên văn, cảnh báo kịp thời và định hướng xác minh độc lập.';

export const viewport: Viewport = {
  themeColor: '#062333',
};

export const metadata: Metadata = {
  metadataBase: new URL('https://app.uyyy.tech'),
  applicationName: vi.app.name,
  title: {
    default: SITE_TITLE,
    template: '%s · CallShield VN',
  },
  description: SITE_DESCRIPTION,
  keywords: [
    'CallShield VN',
    'chống lừa đảo cuộc gọi',
    'AI bảo vệ tài chính',
    'nhận diện lừa đảo tiếng Việt',
    'an toàn giao dịch',
  ],
  openGraph: {
    type: 'website',
    locale: 'vi_VN',
    siteName: vi.app.name,
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
  },
  twitter: {
    card: 'summary',
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
  },
};
export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="vi" className={beVietnamPro.variable}>
      <body className="flex min-h-dvh flex-col">
        <a
          href="#noi-dung-chinh"
          className="sr-only z-50 rounded-sm bg-card p-4 font-semibold focus:not-sr-only focus:fixed focus:top-4 focus:left-4"
        >
          {vi.navigation.skipToContent}
        </a>
        <PublicHeader
          navigation={getPublicNavigation(featureFlags)}
          health={getGatewayHealth(featureFlags, serviceHealth)}
        />
        <main
          id="noi-dung-chinh"
          tabIndex={-1}
          className="flex-1 py-6 md:py-8 lg:py-8"
        >
          <PageContainer>{children}</PageContainer>
        </main>
        <footer className="border-t bg-card/80 py-7">
          <PageContainer className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between xl:gap-6">
            <div className="flex shrink-0 items-center gap-3">
              <ShieldMark className="size-9" />
              <div className="space-y-1">
                <p className="text-small font-semibold tracking-tight text-brand-navy">
                  {vi.app.name}
                </p>
                <p className="text-small text-muted-foreground">
                  {vi.app.slogan.lead}
                  {vi.app.slogan.accent}
                </p>
              </div>
            </div>
            <p className="text-caption leading-relaxed text-muted-foreground xl:whitespace-nowrap">
              {vi.app.disclaimer}
            </p>
          </PageContainer>
        </footer>
      </body>
    </html>
  );
}
