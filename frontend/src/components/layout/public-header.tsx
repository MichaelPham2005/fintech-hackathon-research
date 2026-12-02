'use client';
import type { ComponentProps } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu } from 'lucide-react';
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
  const links =
    pathname === '/'
      ? ([
          { href: '/#cach-hoat-dong', labelKey: 'howItWorks' },
          { href: '/#quyen-rieng-tu', labelKey: 'privacy' },
        ] as const)
      : navigation;
  const linkClass =
    'inline-flex min-h-11 min-w-11 items-center rounded-sm px-4 py-2 text-small font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-brand-navy';
  return (
    <header
      className={cn(
        'z-20 border-b bg-card/95',
        pathname === '/' ? 'sticky top-0 backdrop-blur-sm' : 'relative',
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
        <div className="hidden items-center gap-5 xl:flex">
          <ServiceHealthBadge health={health} />
          {pathname === '/' && (
            <Button asChild variant="outline">
              <a href="#trai-nghiem">{vi.navigation.trialGuide}</a>
            </Button>
          )}
        </div>
        <div className="xl:hidden">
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
              {pathname === '/' && (
                <SheetClose asChild>
                  <Button asChild variant="outline">
                    <a href="#trai-nghiem">{vi.navigation.trialGuide}</a>
                  </Button>
                </SheetClose>
              )}
              <ServiceHealthBadge health={health} />
            </SheetContent>
          </Sheet>
        </div>
      </PageContainer>
    </header>
  );
}
