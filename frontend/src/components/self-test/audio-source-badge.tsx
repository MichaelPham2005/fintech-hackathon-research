import { AudioLines, Mic, VolumeX } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import type { AudioSource } from '@/domain/self-test/scenario';
import { vi } from '@/i18n/vi';

const icons = {
  synthetic: AudioLines,
  consented_recording: Mic,
  none: VolumeX,
};
export function AudioSourceBadge({ source }: { source: AudioSource }) {
  const Icon = icons[source];
  return (
    <Badge variant="outline">
      <Icon aria-hidden="true" />
      {vi.lab.audioSource[source]}
    </Badge>
  );
}
