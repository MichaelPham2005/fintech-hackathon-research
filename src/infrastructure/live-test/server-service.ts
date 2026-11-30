import 'server-only';
import { reuseLiveTestService } from './composition-root';
import type { LiveTestService } from '@/domain/live-test/service';

// A single process owns mock invitations across tabs; restarting it clears all sessions.
const authority = globalThis as typeof globalThis & {
  callShieldLiveMock?: LiveTestService;
};
export const liveTestService = (authority.callShieldLiveMock =
  reuseLiveTestService(authority.callShieldLiveMock));
