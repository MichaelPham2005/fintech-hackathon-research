import {
  BatteryFull,
  Ellipsis,
  MicOff,
  Phone,
  Signal,
  UserRound,
  Wifi,
} from 'lucide-react';
import { vi } from '@/i18n/vi';

export function PhonePreview() {
  return (
    <figure
      aria-label={vi.gateway.preview.label}
      className="phone-preview hidden md:block"
    >
      <div aria-hidden="true" className="phone-frame">
        <div className="phone-screen">
          <div className="flex items-center justify-between px-3 pt-3 text-caption font-semibold text-brand-navy">
            <span>{vi.gateway.preview.clock}</span>
            <span className="phone-island" />
            <span className="flex gap-1">
              <Signal className="size-3" />
              <Wifi className="size-3" />
              <BatteryFull className="size-3" />
            </span>
          </div>
          <div className="mt-5 flex flex-col items-center">
            <span className="flex size-12 items-center justify-center rounded-full bg-brand-navy/80 text-primary-foreground">
              <UserRound className="size-7" />
            </span>
            <p className="mt-1 text-small font-medium">
              {vi.gateway.preview.call}
            </p>
            <p className="mt-1 font-mono text-caption text-muted-foreground">
              {vi.gateway.preview.duration}
            </p>
          </div>
          <div className="mt-4 space-y-2 px-3">
            {vi.gateway.preview.messages.map((message, index) => (
              <p
                key={message}
                className={
                  index === 1
                    ? 'rounded-xl bg-status-caution/15 p-2.5 text-caption leading-relaxed'
                    : 'rounded-xl bg-muted p-2.5 text-caption leading-relaxed'
                }
              >
                {message}
              </p>
            ))}
          </div>
          <div className="mt-auto flex items-center justify-between px-5 pb-4 pt-4">
            <span className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <MicOff className="size-4" />
            </span>
            <span className="flex size-12 items-center justify-center rounded-full bg-status-critical text-primary-foreground">
              <Phone className="size-5 rotate-[135deg]" />
            </span>
            <span className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <Ellipsis className="size-5" />
            </span>
          </div>
          <span className="mx-auto mb-2 h-1 w-20 rounded-full bg-brand-navy/70" />
        </div>
      </div>
    </figure>
  );
}
