import { NextResponse, type NextRequest } from 'next/server';
import { featureFlags } from '@/infrastructure/config/env';
import { scenarioCatalogueService } from '@/infrastructure/self-test/scenario-service';

export async function proxy(request: NextRequest) {
  const scenarioId = request.nextUrl.pathname.split('/')[2];
  try {
    // Validate stateless catalogue metadata before streaming; run lookup stays in the renderer.
    const scenario = featureFlags.selfTest
      ? await scenarioCatalogueService.getScenario(scenarioId)
      : null;
    if (!scenario?.enabled)
      return NextResponse.rewrite(new URL('/404', request.url), {
        status: 404,
      });
  } catch {
    // Provider failures are handled by the page's error boundary, not disguised as missing scenarios.
    return NextResponse.next();
  }
  return NextResponse.next();
}
export const config = { matcher: '/self-test/:scenarioId/:path*' };
