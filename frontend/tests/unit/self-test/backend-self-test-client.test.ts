import { expect, it, vi } from 'vitest';
import {
  BackendSelfTestClient,
  RunControllerConflict,
  RunServerBusy,
} from '@/infrastructure/self-test/backend-client';

it('distinguishes STT admission rejection from an ambiguous backend failure', async () => {
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockResolvedValueOnce(
        Response.json({ code: 'stt_capacity_unavailable' }, { status: 503 }),
      )
      .mockResolvedValueOnce(
        Response.json({ error: 'backend_unavailable' }, { status: 503 }),
      ),
  );
  const client = new BackendSelfTestClient('owned');
  try {
    await expect(
      client.continuous({
        type: 'start',
        intervalMs: 4000,
        diagnostics: false,
      }),
    ).rejects.toBeInstanceOf(RunServerBusy);
    await expect(
      client.continuous({
        type: 'start',
        intervalMs: 4000,
        diagnostics: false,
      }),
    ).rejects.not.toBeInstanceOf(RunServerBusy);
  } finally {
    vi.unstubAllGlobals();
  }
});

it('uses a separate audio ticket socket, waits for authentication, and fails closed on backpressure', async () => {
  const http = vi.fn().mockResolvedValue({
    ok: true,
    status: 200,
    json: async () => ({ ticket: 'audio-ticket' }),
  });
  vi.stubGlobal('fetch', http);
  const failed = vi.fn();
  let socket: {
    onopen: () => void;
    onmessage: (event: { data: string }) => void;
    send: ReturnType<typeof vi.fn>;
    close: ReturnType<typeof vi.fn>;
    bufferedAmount: number;
    readyState: number;
  };
  vi.stubGlobal(
    'WebSocket',
    class {
      onopen = () => {};
      onmessage = (_e: { data: string }) => {
        void _e;
      };
      onclose = () => {};
      onerror = () => {};
      send = vi.fn();
      close = vi.fn();
      bufferedAmount = 0;
      readyState = 1;
      constructor() {
        // Expose the fake socket for driving browser events in this contract test.
        // eslint-disable-next-line @typescript-eslint/no-this-alias
        socket = this;
      }
    },
  );
  try {
    const opening = new BackendSelfTestClient('owned').openAudioStream(failed);
    await vi.waitFor(() => expect(http).toHaveBeenCalledOnce());
    await vi.waitFor(() => expect(socket!).toBeDefined());
    expect(JSON.parse(http.mock.calls[0][1].body)).toEqual({
      channel: 'audio',
    });
    socket!.onopen();
    expect(socket!.send).toHaveBeenCalledWith(
      JSON.stringify({ ticket: 'audio-ticket' }),
    );
    socket!.onmessage({
      data: JSON.stringify({ type: 'run.snapshot', runId: 'owned' }),
    });
    const audio = await opening;
    audio.send(new ArrayBuffer(1280));
    expect(socket!.send.mock.calls[1][0].byteLength).toBe(1280);
    socket!.bufferedAmount = 64001;
    expect(() => audio.send(new ArrayBuffer(1280))).toThrow();
    expect(socket!.close).toHaveBeenCalledOnce();
    expect(failed).toHaveBeenCalledOnce();
  } finally {
    vi.unstubAllGlobals();
  }
});

it('ends a disconnected subscription when the private run has expired', async () => {
  vi.useFakeTimers();
  const http = vi.fn().mockResolvedValue(new Response(null, { status: 404 }));
  vi.stubGlobal('fetch', http);
  const expired = vi.fn();
  const unsubscribe = new BackendSelfTestClient('expired').subscribe(
    vi.fn(),
    vi.fn(),
    expired,
  );
  try {
    await vi.advanceTimersByTimeAsync(10_000);
    expect(expired).toHaveBeenCalledOnce();
    expect(http).toHaveBeenCalledOnce();
  } finally {
    unsubscribe();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  }
});

it('shares a tab controller across run clients and reports a read-only subscription', async () => {
  vi.useFakeTimers();
  const http = vi
    .fn()
    .mockResolvedValue(Response.json({ ticket: 'ticket', control: false }));
  vi.stubGlobal('fetch', http);
  vi.stubGlobal(
    'WebSocket',
    class {
      close = vi.fn();
    },
  );
  const control = vi.fn();
  const client = new BackendSelfTestClient('owned');
  const unsubscribe = client.subscribe(vi.fn(), vi.fn(), vi.fn(), control);
  try {
    await vi.advanceTimersByTimeAsync(0);
    expect(control).toHaveBeenCalledWith(false);
    const header = new Headers(http.mock.calls[0][1].headers).get(
      'x-self-test-controller',
    );
    expect(header).toMatch(/^[a-f0-9-]{36}$/);
    http.mockResolvedValue(
      Response.json({ code: 'controller_conflict' }, { status: 409 }),
    );
    await expect(
      new BackendSelfTestClient('owned').continuous({ type: 'stop' }),
    ).rejects.toBeInstanceOf(RunControllerConflict);
    expect(
      new Headers(http.mock.calls[1][1].headers).get('x-self-test-controller'),
    ).toBe(header);
  } finally {
    unsubscribe();
    vi.clearAllTimers();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  }
});
