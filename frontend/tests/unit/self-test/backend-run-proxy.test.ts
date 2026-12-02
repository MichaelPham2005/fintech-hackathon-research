// @vitest-environment node
import http from 'node:http';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import { expect, it, vi, beforeEach } from 'vitest';
import { GET, POST } from '@/app/api/self-test/[runId]/[operation]/route';

type ForwardOptions = RequestInit & { duplex?: 'half' };
const { forward } = vi.hoisted(() => ({
  forward:
    vi.fn<
      (
        id: string,
        path: string,
        init: ForwardOptions | (() => ForwardOptions),
      ) => Promise<Response>
    >(),
}));
vi.mock('@/infrastructure/self-test/backend-service', () => ({
  requestOwnedRun: forward,
}));
const context = {
  params: Promise.resolve({ runId: crypto.randomUUID(), operation: 'audio' }),
};
const origin = 'http://localhost:3000';
const headers = {
  origin,
  host: 'localhost:3000',
  'content-type': 'application/octet-stream',
};
function upload(audio: Uint8Array<ArrayBuffer>) {
  return new Request(origin + '/api/self-test/audio', {
    method: 'POST',
    body: audio,
    headers,
  });
}
beforeEach(() => {
  forward.mockReset();
});
it('forwards an empty untyped ticket stream emitted by Next.js without rejecting it as JSON', async () => {
  forward.mockImplementation(async (_id, _path, prepare) => {
    const options = typeof prepare === 'function' ? prepare() : prepare;
    expect((await new Request(origin, options).arrayBuffer()).byteLength).toBe(
      0,
    );
    return Response.json({ ticket: 'test-ticket' });
  });
  const request = new Request(origin, {
    method: 'POST',
    headers: { origin, host: 'localhost:3000' },
    body: new ReadableStream({
      start(controller) {
        controller.close();
      },
    }),
    duplex: 'half',
  } as RequestInit);
  const response = await POST(request, {
    params: Promise.resolve({
      runId: crypto.randomUUID(),
      operation: 'ticket',
    }),
  });
  expect(response.status).toBe(200);
  expect(forward).toHaveBeenCalledOnce();
});
it('forwards bounded continuous options and optional audio-channel ticket JSON', async () => {
  const bodies: unknown[] = [];
  const controllerId = crypto.randomUUID();
  forward.mockImplementation(async (_id, _path, init) => {
    const options = typeof init === 'function' ? init() : init;
    expect(new Headers(options.headers).get('x-self-test-controller')).toBe(
      controllerId,
    );
    bodies.push(await new Request(origin, options).json());
    return Response.json({ ok: true });
  });
  for (const [operation, body] of [
    ['continuous', { type: 'start', intervalMs: 4000, diagnostics: true }],
    ['ticket', { channel: 'audio' }],
  ] as const) {
    const response = await POST(
      new Request(origin, {
        method: 'POST',
        headers: {
          origin,
          host: 'localhost:3000',
          'content-type': 'application/json',
          'x-self-test-controller': controllerId,
        },
        body: JSON.stringify(body),
      }),
      { params: Promise.resolve({ runId: crypto.randomUUID(), operation }) },
    );
    expect(response.status).toBe(200);
    expect(forward.mock.calls.at(-1)?.[1]).toBe('/' + operation);
    expect(bodies.at(-1)).toEqual(body);
  }
});
it('returns only owner-authorized schema-valid trace metadata', async () => {
  const traceContext = {
    params: Promise.resolve({
      runId: crypto.randomUUID(),
      operation: 'traces',
    }),
  };
  forward.mockResolvedValueOnce(new Response(null, { status: 403 }));
  expect((await GET(new Request(origin), traceContext)).status).toBe(403);
  forward.mockResolvedValueOnce(
    Response.json({ traces: [{ rawPrompt: 'private content' }] }),
  );
  expect((await GET(new Request(origin), traceContext)).status).toBe(503);
  forward.mockResolvedValueOnce(Response.json({ traces: [] }));
  const response = await GET(new Request(origin), traceContext);
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ traces: [] });
  expect(response.headers.get('cache-control')).toBe('no-store');
});
it('rejects an absent owner credential without consuming any microphone data', async () => {
  const input = upload(new Uint8Array([1, 2]));
  forward.mockResolvedValue(new Response(null, { status: 403 }));
  expect((await POST(input, context)).status).toBe(403);
  expect(input.bodyUsed).toBe(false);
});
it('forwards an authenticated microphone stream with Node fetch duplex support', async () => {
  const received: Buffer[] = [];
  const server = http.createServer(async (req, res) => {
    for await (const chunk of req) received.push(chunk);
    res.writeHead(202).end();
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address() as AddressInfo;
  try {
    let isStream = false;
    forward.mockImplementation(async (_id, _path, init) => {
      const options = typeof init === 'function' ? init() : init;
      isStream = options.body instanceof ReadableStream;
      return fetch('http://127.0.0.1:' + address.port, options);
    });
    expect(
      (await POST(upload(new Uint8Array([7, 0, 8, 0])), context)).status,
    ).toBe(202);
    expect(Buffer.concat(received)).toEqual(Buffer.from([7, 0, 8, 0]));
    expect(isStream).toBe(true);
  } finally {
    server.closeAllConnections();
    await new Promise<void>((done) => server.close(() => done()));
  }
});
it('rejects a chunked upload that exceeds the PCM limit', async () => {
  const input = upload(new Uint8Array(640001));
  forward.mockImplementation(async (_id, _path, init) => {
    const options = typeof init === 'function' ? init() : init;
    await new Request(origin, options).arrayBuffer();
    return new Response(null, { status: 202 });
  });
  expect((await POST(input, context)).status).toBe(413);
});
