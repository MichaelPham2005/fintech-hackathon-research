'use client';
import type { ComponentProps } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowUpRight, Menu } from 'lucide-react';
import { ShieldMark } from '@/components/branding/shield-mark';
import { ServiceHealthBadge } from '@/components/feedback/service-health-badge';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { type ServiceHealth } from '@/domain/shared/status';
import { type NavigationItem } from '@/domain/shared/navigation';
import { vi } from '@/i18n/vi';
import { cn } from '@/lib/cn';
import { PageContainer } from './page-container';

function NavigationLink(props: ComponentProps<'a'> & { href: string }) {
  // Native fragment navigation avoids racing the router against Sheet focus restoration.
  return props.href.includes('#') ? <a {...props} /> : <Link {...props} />;
}

export function PublicHeader({
  navigation,
  health = 'unknown',
}: {
  navigation: NavigationItem[];
  health?: ServiceHealth;
}) {
  const pathname = usePathname();
  const selfTestRoute = navigation.find((item) => item.labelKey === 'selfTest');
  const demoDirectHref =
    selfTestRoute && health !== 'unavailable' ? selfTestRoute.href : null;
  const links =
    pathname === '/'
      ? ([
          { href: '/#van-de', labelKey: 'problem' },
          { href: '/#doi-chieu', labelKey: 'solution' },
          { href: '/#cach-hoat-dong', labelKey: 'howItWorks' },
          { href: '/#kinh-doanh', labelKey: 'business' },
          { href: '/#lo-trinh', labelKey: 'roadmap' },
        ] as const)
      : navigation;
  const linkClass =
    'inline-flex min-h-11 min-w-11 items-center rounded-sm px-3 py-2 text-small font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-brand-navy';
  return (
    <header
      className={cn(
        'z-20 border-b bg-card/95',
        pathname === '/' ? 'sticky top-0 backdrop-blur-md' : 'relative',
      )}
    >
      <PageContainer className="flex min-h-20 items-center justify-between gap-4 py-3">
        <Link
          href="/"
          aria-label={vi.navigation.brandHome}
          className="flex min-h-11 shrink-0 items-center gap-3 rounded-sm text-body-lg font-bold tracking-tight text-brand-navy"
        >
          <ShieldMark />
          <span>{vi.app.name}</span>
        </Link>
        <nav
          aria-label={vi.navigation.primary}
          className="hidden items-center gap-1 xl:flex"
        >
          {links.map((item) => (
            <NavigationLink
              key={item.href}
              href={item.href}
              aria-current={pathname === item.href ? 'page' : undefined}
              className={cn(
                linkClass,
                pathname === item.href &&
                  'bg-accent font-semibold text-accent-foreground',
              )}
            >
              {vi.navigation[item.labelKey]}
            </NavigationLink>
          ))}
        </nav>
        <div className="hidden items-center gap-3 xl:flex">
          <ServiceHealthBadge health={health} />
          {pathname === '/' &&
            (demoDirectHref ? (
              <Button asChild className="gap-1.5 shadow-control">
                <Link href={demoDirectHref}>
                  {vi.navigation.tryDemoNow}
                  <ArrowUpRight className="size-4" aria-hidden="true" />
                </Link>
              </Button>
            ) : (
              <Button asChild variant="outline">
                <a href="#trai-nghiem">{vi.navigation.trialGuide}</a>
              </Button>
            ))}
        </div>
        <div className="flex shrink-0 items-center gap-2 xl:hidden">
          {pathname === '/' && demoDirectHref && (
            <Button
              asChild
              className="h-10 shrink-0 whitespace-nowrap gap-1 px-3 text-xs sm:px-4 sm:text-small shadow-control"
            >
              <Link href={demoDirectHref}>
                <span className="sm:hidden">{vi.navigation.tryDemoShort}</span>
                <span className="hidden sm:inline">
                  {vi.navigation.tryDemoNow}
                </span>
                <ArrowUpRight
                  className="size-3.5 shrink-0"
                  aria-hidden="true"
                />
              </Link>
            </Button>
          )}
          <Sheet>
            <SheetTrigger asChild>
              <Button
                variant="outline"
                size="icon"
                aria-label={vi.navigation.open}
              >
                <Menu aria-hidden="true" />
              </Button>
            </SheetTrigger>
            <SheetContent>
              <SheetHeader>
                <SheetTitle>{vi.navigation.title}</SheetTitle>
                <SheetDescription>{vi.navigation.description}</SheetDescription>
              </SheetHeader>
              <nav
                aria-label={vi.navigation.mobile}
                className="flex flex-col gap-2"
              >
                {links.map((item) => (
                  <SheetClose key={item.href} asChild>
                    <NavigationLink
                      href={item.href}
                      aria-current={pathname === item.href ? 'page' : undefined}
                      className={cn(
                        linkClass,
                        pathname === item.href &&
                          'bg-accent font-semibold text-accent-foreground',
                      )}
                    >
                      {vi.navigation[item.labelKey]}
                    </NavigationLink>
                  </SheetClose>
                ))}
              </nav>
              {pathname === '/' &&
                (demoDirectHref ? (
                  <SheetClose asChild>
                    <Button asChild className="w-full gap-1.5">
                      <Link href={demoDirectHref}>
                        {vi.navigation.tryDemoNow}
                        <ArrowUpRight className="size-4" aria-hidden="true" />
                      </Link>
                    </Button>
                  </SheetClose>
                ) : (
                  <SheetClose asChild>
                    <Button asChild variant="outline">
                      <a href="#trai-nghiem">{vi.navigation.trialGuide}</a>
                    </Button>
                  </SheetClose>
                ))}
              <ServiceHealthBadge health={health} />
            </SheetContent>
          </Sheet>
        </div>
      </PageContainer>
    </header>
  );
}
