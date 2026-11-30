import type { MediaDeviceService } from '@/domain/media-device/service';
import { BrowserAudioCue } from './browser-audio-cue';
import { BrowserMediaDeviceService } from './browser-media-device-service';

export function createMediaDeviceService(): MediaDeviceService {
  return new BrowserMediaDeviceService(new BrowserAudioCue());
}
