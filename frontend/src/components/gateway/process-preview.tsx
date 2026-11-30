import { AudioLines, FileCheck2, ScanText } from 'lucide-react';
import { vi } from '@/i18n/vi';

const icons = [AudioLines, ScanText, FileCheck2];

export function ProcessPreview() {
  return (
    <div id="cach-hoat-dong" className="order-2 scroll-mt-8 md:order-1">
      <ol className="process-flow" aria-label={vi.gateway.processLabel}>
        {vi.gateway.process.map((step, index) => {
          const Icon = icons[index];
          return (
            <li
              key={step}
              className="relative z-10 flex flex-col items-center gap-3 px-1 text-center"
            >
              {index === 0 && (
                <span className="process-flow-track" aria-hidden="true">
                  <span className="process-flow-progress" />
                  <span className="process-flow-dot motion-reduce:hidden" />
                </span>
              )}
              <span
                className={`process-flow-node process-flow-node-${index} flex size-12 items-center justify-center rounded-full bg-accent text-primary lg:size-14`}
              >
                <span aria-hidden="true" className="process-flow-halo" />
                <Icon className="process-flow-icon size-6" aria-hidden="true" />
                <span
                  aria-hidden="true"
                  className={`process-flow-detail process-flow-detail-${index}`}
                >
                  <span />
                  <span />
                  <span />
                </span>
              </span>
              <span className="text-caption font-medium leading-relaxed">
                {step}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
