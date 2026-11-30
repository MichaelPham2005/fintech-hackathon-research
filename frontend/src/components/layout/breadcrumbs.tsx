import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { vi } from '@/i18n/vi';

export type BreadcrumbItem = {
  label: string;
  href?: string;
};

export function Breadcrumbs({ items }: { items: BreadcrumbItem[] }) {
  return (
    <nav aria-label={vi.navigation.breadcrumb}>
      <ol className="flex flex-wrap items-center gap-x-1 text-small text-muted-foreground">
        {items.map((item, index) => {
          const current = index === items.length - 1;
          return (
            <li
              key={item.href ?? `${item.label}-${index}`}
              className="flex items-center gap-1"
            >
              {index > 0 && (
                <ChevronRight className="size-4 shrink-0" aria-hidden="true" />
              )}
              {item.href && !current ? (
                <Link
                  className="inline-flex min-h-11 items-center rounded-sm hover:text-primary"
                  href={item.href}
                >
                  {item.label}
                </Link>
              ) : (
                <span
                  aria-current="page"
                  className="inline-flex min-h-11 items-center font-medium text-foreground"
                >
                  {item.label}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
