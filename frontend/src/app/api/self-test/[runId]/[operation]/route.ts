import { requestOwnedRun } from '@/infrastructure/self-test/backend-service';
import { cookies } from 'next/headers';
import { engineTraceListSchema } from '@/infrastructure/self-test/trace-schema';

export async function GET(
  request: Request,
  context: RouteContext<'/api/self-test/[runId]/[operation]'>,
) {
  const { runId, operation } = await context.params;
  if (operation !== 'traces') return new Response(null, { status: 404 });
  try {
    const upstream = await requestOwnedRun(runId, '/traces', () => ({
      signal: request.signal,
    }));
    if (!upstream.ok) return new Response(null, { status: upstream.status });
    const data = engineTraceListSchema.parse(await upstream.json());
    return Response.json(data, { headers: { 'cache-control': 'no-store' } });
  } catch {
    return Response.json({ error: 'trace_unavailable' }, { status: 503 });
  }
}

// Only forward bounded authenticated run commands. Keep the owner credential HTTP-only.
export async function POST(
  request: Request,
  context: RouteContext<'/api/self-test/[runId]/[operation]'>,
) {
  const { runId, operation } = await context.params;
  const origin = request.headers.get('origin');
  const requestHost = request.headers.get('host');
  if (!origin || !URL.canParse(origin) || new URL(origin).host !== requestHost)
    return new Response(null, { status: 403 });
  if (
    operation !== 'turns' &&
    operation !== 'ticket' &&
    operation !== 'audio' &&
    operation !== 'continuous' &&
    operation !== 'caller-reply' &&
    operation !== 'stop'
  )
    return new Response(null, { status: 404 });
  const headers = new Headers();
  const limit = operation === 'audio' ? 640000 : 8192;
  const size = Number(request.headers.get('content-length'));
  if (size > limit) return new Response(null, { status: 413 });
  const type = request.headers.get('content-type')?.split(';')[0];
  if (
    (operation === 'audio' && type !== 'application/octet-stream') ||
    ((operation === 'turns' ||
      operation === 'continuous' ||
      operation === 'caller-reply') &&
      type !== 'application/json') ||
    (operation === 'ticket' &&
      type !== undefined &&
      type !== 'application/json')
  )
    return new Response(null, { status: 415 });
  let tooLarge = false;
  try {
    if (type) headers.set('content-type', type);
    const key = request.headers.get('idempotency-key');
    if (key) headers.set('idempotency-key', key);
    const controllerId = request.headers.get('x-self-test-controller');
    if (controllerId) headers.set('x-self-test-controller', controllerId);
    const upstream = await requestOwnedRun(
      runId,
      ('/' + operation) as
        | '/turns'
        | '/ticket'
        | '/audio'
        | '/stop'
        | '/continuous'
        | '/caller-reply',
      () => {
        const signal = AbortSignal.any([
          request.signal,
          AbortSignal.timeout(
            operation === 'audio' || operation === 'caller-reply'
              ? 25_000
              : 12_000,
          ),
        ]);
        // The backend authenticates the bearer and checks the live consent epoch
        // before consuming this stream. Avoid accumulating a second PCM buffer.
        let received = 0;
        const body = request.body?.pipeThrough(
          new TransformStream<Uint8Array, Uint8Array>({
            transform(chunk, controller) {
              received += chunk.byteLength;
              if (received > limit) {
                tooLarge = true;
                throw new Error('Upload exceeds size limit');
              }
              controller.enqueue(chunk);
            },
          }),
          { signal },
        );
        return { method: 'POST', headers, body, duplex: 'half', signal };
      },
    );
    if (operation === 'stop' && upstream.ok)
      (await cookies()).delete('callshield-run-' + runId);
    return new Response(upstream.body, {
      status: upstream.status,
      headers: {
        'cache-control': 'no-store',
        'content-type': 'application/json',
      },
    });
  } catch {
    if (tooLarge) return new Response(null, { status: 413 });
    return Response.json({ error: 'backend_unavailable' }, { status: 503 });
  }
}
