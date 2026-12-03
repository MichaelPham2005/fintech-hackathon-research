import type { SelfTestEvent } from '@/domain/self-test/events';
import { env } from '@/infrastructure/config/env';
import { parseSelfTestEvent } from './event-validation';
import type {
  CallerReply,
  CallerContext,
  ConversationDeadline,
} from '@/domain/self-test/conversation';

export type TurnCommand =
  | {
      type: 'finish' | 'continue_protected' | 'stop_protection';
      commandId: string;
    }
  | { type: 'advance'; commandId: string; expectedPosition?: number }
  | { type: 'text'; text: string; commandId: string };

class RunAccessEnded extends Error {}
export class RunControllerConflict extends Error {}
export class RunServerBusy extends Error {}
export class RunCallerError extends Error {
  constructor(readonly code: string) {
    super(code);
  }
}
let tabControllerId: string | undefined;

export interface AudioPublisher {
  send(pcm: ArrayBuffer): void;
  close(): void;
}

export class BackendSelfTestClient {
  constructor(private readonly runId: string) {}
  private async post(operation: string, init: RequestInit = {}) {
    tabControllerId ??= crypto.randomUUID();
    const headers = new Headers(init.headers);
    headers.set('X-Self-Test-Controller', tabControllerId);
    const response = await fetch(
      '/api/self-test/' + encodeURIComponent(this.runId) + '/' + operation,
      {
        ...init,
        headers,
        signal: AbortSignal.any([
          ...(init.signal ? [init.signal] : []),
          AbortSignal.timeout(
            operation === 'audio'
              ? 30_000
              : operation === 'caller-reply'
                ? 25_000
                : 15_000,
          ),
        ]),
        method: 'POST',
        cache: 'no-store',
        credentials: 'same-origin',
        redirect: 'error',
      },
    );
    if ([401, 403, 404, 410].includes(response.status))
      throw new RunAccessEnded();
    if (operation === 'caller-reply' && !response.ok) {
      const body = await response.json().catch(() => null);
      throw new RunCallerError(body?.code ?? 'transport_unavailable');
    }
    if (response.status === 503) {
      let body: unknown = null;
      try {
        body = await response.clone().json();
      } catch {
        /* Non-JSON 503 response falls through to generic error. */
      }
      if (
        body &&
        typeof body === 'object' &&
        'code' in body &&
        body.code === 'stt_capacity_unavailable'
      )
        throw new RunServerBusy('Self-Test speech capacity is full');
    }
    if (response.status === 409) {
      let body: unknown = null;
      try {
        body = await response.clone().json();
      } catch {
        /* Non-JSON 409 response falls through to generic error. */
      }
      if (
        body &&
        typeof body === 'object' &&
        'code' in body &&
        ['controller_conflict', 'controller_required'].includes(
          String(body.code),
        )
      )
        throw new RunControllerConflict('Run is controlled by another tab');
    }
    if (!response.ok) throw new Error('Self-Test service unavailable');
    return response;
  }
  turn(command: TurnCommand) {
    return this.post('turns', {
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(command),
    });
  }
  audio(pcm: Uint8Array<ArrayBuffer>, id: string) {
    return this.post('audio', {
      headers: {
        'Content-Type': 'application/octet-stream',
        'Idempotency-Key': id,
      },
      body: pcm,
    });
  }
  stop() {
    return this.post('stop');
  }
  async continuous(
    command:
      | { type: 'start'; intervalMs: number; diagnostics: boolean }
      | { type: 'stop' },
    signal?: AbortSignal,
  ) {
    const response = await this.post('continuous', {
      signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(command),
    });
    return response.json() as Promise<ConversationDeadline>;
  }
  async callerReply(
    commandId: string,
    signal?: AbortSignal,
    transcriptWatermark = 0,
    scriptIndex?: number,
    autoPlay = false,
  ): Promise<CallerReply> {
    const response = await this.post('caller-reply', {
      signal: signal
        ? AbortSignal.any([signal, AbortSignal.timeout(25_000)])
        : AbortSignal.timeout(25_000),
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'generate',
        commandId,
        transcriptWatermark,
        scriptIndex,
        ...(autoPlay ? { autoPlay: true } : {}),
      }),
    });
    return response.json();
  }
  async callerContext(signal?: AbortSignal): Promise<CallerContext> {
    const response = await this.post('caller-reply', {
      signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'context' }),
    });
    return response.json();
  }
  async callerPlayback(
    turnId: string,
    type: 'play' | 'started' | 'complete' | 'cancel',
    signal?: AbortSignal,
    audible?: boolean,
  ) {
    const response = await this.post('caller-reply', {
      signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type,
        turnId,
        ...(type === 'complete' ? { audible } : {}),
      }),
    });
    return response.json();
  }
  async openAudioStream(
    onFailure: () => void,
    signal?: AbortSignal,
  ): Promise<AudioPublisher> {
    const { ticket } = await (
      await this.post('ticket', {
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ channel: 'audio' }),
        signal,
      })
    ).json();
    if (signal?.aborted) throw new Error('Audio stream cancelled');
    if (typeof ticket !== 'string' || !ticket)
      throw new Error('Invalid audio ticket');
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(
        new URL('/v1/self-test/events', env.NEXT_PUBLIC_WS_BASE_URL),
      );
      let closed = false;
      let authenticated = false;
      const timer = setTimeout(() => fail(), 8000);
      const close = () => {
        if (closed) return;
        closed = true;
        clearTimeout(timer);
        signal?.removeEventListener('abort', cancel);
        ws.close();
      };
      const fail = () => {
        if (closed) return;
        const ready = authenticated;
        close();
        if (ready) onFailure();
        else reject(new Error('Audio stream unavailable'));
      };
      const cancel = () => {
        close();
        if (!authenticated) reject(new Error('Audio stream cancelled'));
      };
      signal?.addEventListener('abort', cancel, { once: true });
      ws.onopen = () => {
        if (!closed) ws.send(JSON.stringify({ ticket }));
      };
      ws.onerror = fail;
      ws.onclose = fail;
      ws.onmessage = ({ data }) => {
        if (closed || authenticated) return;
        try {
          const event = JSON.parse(data);
          if (event.type !== 'run.snapshot' || event.runId !== this.runId)
            throw new Error('Invalid audio acknowledgement');
          authenticated = true;
          clearTimeout(timer);
          resolve({
            close,
            send: (pcm) => {
              if (
                closed ||
                ws.readyState !== 1 ||
                ws.bufferedAmount > 64_000 ||
                pcm.byteLength !== 1280
              ) {
                fail();
                throw new Error('Audio stream backpressure or disconnection');
              }
              ws.send(pcm);
            },
          });
        } catch {
          fail();
        }
      };
    });
  }
  subscribe(
    onEvent: (event: SelfTestEvent) => void,
    onReady: (ready: boolean) => void,
    onAccessEnded: () => void,
    onControl: (control: boolean) => void = () => {},
  ) {
    let closed = false;
    let active: WebSocket | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let attempts = 0;
    const retry = () => {
      if (closed) return;
      onReady(false);
      timer = setTimeout(
        connect,
        Math.min(8000, 500 * 2 ** Math.min(attempts++, 4)),
      );
    };
    const connect = async () => {
      try {
        const { ticket, control } = await (await this.post('ticket')).json();
        if (closed) return;
        onControl(control === true);
        if (typeof ticket !== 'string' || !ticket)
          throw new Error('Invalid socket ticket');
        const url = new URL(
          '/v1/self-test/events',
          env.NEXT_PUBLIC_WS_BASE_URL,
        );
        const ws = new WebSocket(url);
        active = ws;
        let version: number | undefined;
        const watchdog = setTimeout(() => ws.close(), 8000);
        ws.onopen = () => {
          if (!closed) ws.send(JSON.stringify({ ticket }));
        };
        ws.onmessage = ({ data }) => {
          if (closed || active !== ws) return;
          try {
            const e = parseSelfTestEvent(JSON.parse(data));
            if (
              e.runId !== this.runId ||
              e.stateVersion === undefined ||
              !e.eventId
            )
              throw new Error('Invalid envelope');
            if (e.type === 'run.snapshot') {
              if (e.run.mode !== 'replay_real_pipeline')
                throw new Error('Invalid run mode');
            } else {
              if (version !== undefined && e.stateVersion <= version) return;
              if (version === undefined || e.stateVersion !== version + 1)
                throw new Error('Snapshot required');
            }
            version = e.stateVersion;
            onEvent(e);
            if (e.type === 'run.snapshot') {
              clearTimeout(watchdog);
              attempts = 0;
              onReady(true);
            }
          } catch {
            ws.close();
          }
        };
        ws.onerror = () => ws.close();
        ws.onclose = () => {
          clearTimeout(watchdog);
          retry();
        };
      } catch (error) {
        if (closed) return;
        if (error instanceof RunAccessEnded) {
          closed = true;
          onReady(false);
          onAccessEnded();
        } else retry();
      }
    };
    void connect();
    return () => {
      closed = true;
      clearTimeout(timer);
      active?.close();
    };
  }
}
