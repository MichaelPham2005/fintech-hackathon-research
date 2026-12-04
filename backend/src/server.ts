import http, { type IncomingMessage, type ServerResponse } from 'node:http';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { performance } from 'node:perf_hooks';
import { WebSocket, WebSocketServer } from 'ws';
import { z } from 'zod';
import type { SemanticExtractorAdapter } from './ai-core/interfaces.js';
import type { CompiledKnowledgeBase } from './ai-core/kb_compiler.js';
import { SelfTestRunEngine } from './self-test/run.js';
import { validateRunEvent } from './self-test/output.js';
import type { StreamingSpeech } from './streaming-speech.js';
import type { CallerAgent } from './self-test/caller-agent.js';
import { callerScenarioIds } from './self-test/caller-prompts.js';
import { CallerSession, CallerOperationError } from './self-test/caller-session.js';
import { CONVERSATION_DURATION_MS } from './self-test/conversation.js';
import type { GoogleTts } from './tts.js';
import { ConcurrencyGate, concurrencyLimitsSchema, limitSemanticExtractor, type ConcurrencyLimits } from './concurrency.js';

type Options = {
  knowledge: CompiledKnowledgeBase;
  extractor: SemanticExtractorAdapter;
  modelId?: string;
  transcribe?: (pcm: Buffer, signal: AbortSignal) => Promise<string>;
  streamingSpeech?: StreamingSpeech;
  callerAgent?: CallerAgent;
  synthesizeSpeech?: GoogleTts;
  allowedOrigin: string;
  ttlMs?: number;
  maxRuns?: number;
  maxRetainedRuns?: number;
  readyTtlMs?: number;
  concurrency?: ConcurrencyLimits;
};
const id = z.string().uuid();
const createRequest = z.object({
  scenarioId: z.enum(callerScenarioIds),
  consentAccepted: z.literal(true),
  idempotencyKey: id,
}).strict();
const commandRequest = z.union([
  z.object({ type: z.literal('text'), commandId: id, text: z.string().trim().min(1).max(2000) }).strict(),
  z.object({ type: z.literal('advance'), commandId: id, expectedPosition: z.number().int().min(0).max(64) }).strict(),
  z.object({ type: z.enum(['finish', 'stop_protection', 'continue_protected']), commandId: id }).strict(),
]);
const root = '/v1/self-test/runs';
const continuousRequest = z.union([
  z.object({ type: z.literal('start'), intervalMs: z.union([z.literal(3000), z.literal(4000), z.literal(5000), z.literal(8000)]), diagnostics: z.boolean() }).strict(),
  z.object({ type: z.literal('stop') }).strict(),
]);
const ticketRequest = z.object({ channel: z.enum(['events', 'audio']).default('events') }).strict();
const watermark = z.number().int().nonnegative();
const callerReplyRequest = z.union([
  z.object({ type: z.literal('context') }).strict(),
  z.object({ type: z.literal('generate').optional(), commandId: id, transcriptWatermark: watermark, scriptIndex: z.number().int().nonnegative().optional(), autoPlay: z.boolean().optional() }).strict(),
  z.object({ type: z.literal('play'), turnId: id }).strict(),
  z.object({ type: z.literal('started'), turnId: id }).strict(),
  z.object({ type: z.literal('complete'), turnId: id, audible: z.boolean() }).strict(),
  z.object({ type: z.literal('cancel'), turnId: id }).strict(),
]);
const maxAudioBytes = 20 * 16_000 * 2;

class ApiError extends Error {
  constructor(readonly status: number, readonly code: string) { super(code); }
}
type AudioReceipt = { hash: string; error?: ApiError };
type OwnedRun = {
  id: string;
  creationKey: string;
  scenarioId: string;
  access: string;
  expires: number;
  readyExpires: number;
  engine: SelfTestRunEngine;
  caller: CallerSession;
  sockets: Set<WebSocket>;
  tickets: Map<string, { expires: number; channel: 'events' | 'audio'; controllerId?: string }>;
  controller?: { id: string; expires: number; sockets: Set<WebSocket> };
  audioSocket?: WebSocket;
  streaming?: { session: ReturnType<StreamingSpeech['open']>; epoch: number; started: number; frames: number };
  releaseSpeech?: () => void;
  continuousTimer?: ReturnType<typeof setTimeout>;
  audioEnding?: boolean;
  continuousConfig?: string;
  continuousStop?: Promise<void>;
  closingReceipt?: { turnId: string; audible: boolean; result: ReturnType<CallerSession['complete']> };
  upload?: AbortController;
  audioReceipts: Map<string, AudioReceipt>;
};
function secret() {
  return randomBytes(32).toString('base64url');
}
function json(res: ServerResponse, code: number, value: unknown) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(value));
}
function mediaType(req: IncomingMessage) {
  return (req.headers['content-type'] ?? '').split(';')[0].trim().toLowerCase();
}
async function readBody(req: IncomingMessage, limit: number, audio?: {
  signal: AbortSignal;
  assertActive: () => void;
}) {
  if (Number(req.headers['content-length'] ?? 0) > limit) throw new ApiError(413, 'too_large');
  const chunks: Buffer[] = [];
  let length = 0;
  function wipeChunks() {
    for (const chunk of chunks) chunk.fill(0);
    chunks.length = 0;
  }
  function abortRead() {
    wipeChunks();
    req.destroy();
  }
  audio?.signal.addEventListener('abort', abortRead, { once: true });
  try {
    audio?.assertActive();
    for await (const chunk of req) {
      try {
        audio?.assertActive();
        length += chunk.length;
        if (length > limit) throw new ApiError(413, 'too_large');
        chunks.push(chunk);
      } catch (error) {
        if (audio) chunk.fill(0);
        throw error;
      }
    }
    audio?.assertActive();
    return Buffer.concat(chunks, length);
  } finally {
    if (audio) {
      audio.signal.removeEventListener('abort', abortRead);
      wipeChunks();
    }
  }
}
async function readJson<T>(req: IncomingMessage, schema: z.ZodType<T>): Promise<T> {
  if (mediaType(req) !== 'application/json') throw new ApiError(415, 'invalid_content_type');
  const body = await readBody(req, 16_384);
  let value: unknown;
  try { value = JSON.parse(body.toString('utf8')); } catch { throw new ApiError(400, 'invalid_json'); }
  const parsed = schema.safeParse(value);
  if (!parsed.success) throw new ApiError(400, 'invalid_input');
  return parsed.data;
}
function snapshot(run: OwnedRun) {
  const event = validateRunEvent({
    type: 'run.snapshot', runId: run.id, epoch: run.engine.epoch,
    stateVersion: run.engine.stateVersion, at: new Date().toISOString(),
    eventId: randomUUID(), run: run.engine.snapshot(),
  });
  if (event.type !== 'run.snapshot') throw new Error('Invalid Self-Test snapshot');
  return event;
}
function send(socket: WebSocket, value: unknown) {
  if (socket.readyState !== WebSocket.OPEN) return;
  if (socket.bufferedAmount > 256 * 1024) { socket.terminate(); return; }
  try { socket.send(JSON.stringify(validateRunEvent(value))); }
  catch { socket.close(1011, 'Invalid event'); }
}
export function createSelfTestServer(options: Options) {
  const limits = concurrencyLimitsSchema.parse(options.concurrency ?? {});
  const extractor = limitSemanticExtractor(options.extractor, new ConcurrencyGate(limits.aiMaxConcurrent, limits.aiMaxQueued));
  const speechStreams = new ConcurrencyGate(limits.sttMaxStreams);
  const speechUploads = new ConcurrencyGate(limits.sttMaxUploads);
  const callerGate = new ConcurrencyGate(limits.callerMaxConcurrent);
  const ttsGate = new ConcurrencyGate(limits.ttsMaxConcurrent);
  const playbackGate = new ConcurrencyGate(limits.playbackMaxConcurrent);
  const runs = new Map<string, OwnedRun>();
  const creates = new Map<string, OwnedRun>();
  const retainedRuns = new Map<string, OwnedRun>();
  // Keep only a creation nonce until its original expiry after deletion. A delayed
  // create retry must not resurrect an explicitly stopped run with its old consent.
  const retiredKeys = new Map<string, number>();
  const maxRuns = options.maxRuns ?? 32;
  const ttl = options.ttlMs ?? 30 * 60_000;
  const maxRetainedRuns = options.maxRetainedRuns ?? 128;
  const readyTtl = Math.min(ttl, options.readyTtlMs ?? 5 * 60_000);
  if (!Number.isSafeInteger(maxRetainedRuns) || maxRetainedRuns < 1 ||
      !Number.isFinite(readyTtl) || readyTtl <= 0) throw new Error('Invalid run retention limits');
  const wsServer = new WebSocketServer({ noServer: true, maxPayload: 2048, perMessageDeflate: false });

  function controller(run: OwnedRun, req: IncomingMessage, required: boolean) {
    const parsed = id.safeParse(req.headers['x-self-test-controller']);
    if (!parsed.success) {
      if (required) throw new ApiError(409, 'controller_required');
      return false;
    }
    if (run.controller && run.controller.sockets.size === 0 &&
        run.controller.expires <= Date.now() && !run.upload &&
        !run.engine.continuousActive && !run.audioEnding) run.controller = undefined;
    if (!run.controller)
      run.controller = { id: parsed.data, expires: Date.now() + 15_000, sockets: new Set() };
    if (run.controller.id !== parsed.data) {
      if (required) throw new ApiError(409, 'controller_conflict');
      return false;
    }
    run.controller.expires = Date.now() + 15_000;
    return true;
  }

  function closeAudio(run: OwnedRun) {
    run.audioEnding = false;
    clearTimeout(run.continuousTimer);
    run.continuousTimer = undefined;
    const streaming = run.streaming;
    run.streaming = undefined;
    const release = run.releaseSpeech;
    run.releaseSpeech = undefined;
    const socket = run.audioSocket;
    run.audioSocket = undefined;
    try { streaming?.session.close(); release?.(); }
    catch { console.warn('[self-test] Failed to close streaming speech session'); }
    finally { socket?.close(1000, 'Audio ended'); }
  }
  function stopContinuous(run: OwnedRun, drain = true): Promise<void> {
    if (run.continuousStop) return run.continuousStop;
    run.caller.stop();
    run.audioEnding = true;
    const session = run.streaming?.session;
    run.continuousStop = (async () => {
      let finishDeadline: ReturnType<typeof setTimeout> | undefined;
      try {
        if (drain && session?.finish) await Promise.race([
          session.finish(),
          new Promise<never>((_, reject) => {
            finishDeadline = setTimeout(() => reject(new Error('STT finish timed out')), 1000).unref();
          }),
        ]);
      } catch {
        console.warn('[self-test] Streaming speech finalization failed or timed out');
        if (current(run)) run.engine.voiceFailed();
      } finally { clearTimeout(finishDeadline); }
      closeAudio(run);
      if (!current(run)) throw new ApiError(401, 'unauthorized');
      if (run.engine.continuousActive) await run.engine.stopContinuous();
      else if (run.engine.acceptsInput) run.engine.stop();
    })().catch((err) => {
      run.continuousStop = undefined;
      run.audioEnding = false;
      throw err;
    });
    return run.continuousStop;
  }
  function failAudio(run: OwnedRun, reason = 'unknown') {
    console.warn('[self-test] failAudio:', reason);
    const finishing = run.audioEnding;
    closeAudio(run);
    if (current(run) && run.engine.continuousActive) {
      run.engine.voiceFailed();
      if (!finishing) void stopContinuous(run, false).catch(() => {
        console.warn('[self-test] Failed to stop run after audio failure');
      });
    }
  }
  function finishAtDeadline(run: OwnedRun) {
    closeAudio(run);
    void stopContinuous(run, false).catch(() => {
      console.warn('[self-test] Failed to stop run at duration limit');
    });
  }

  function remove(run: OwnedRun) {
    runs.delete(run.id);
    retainedRuns.delete(run.id);
    creates.delete(run.creationKey);
    if (run.expires > Date.now()) retiredKeys.set(run.creationKey, run.expires);
    run.upload?.abort();
    run.caller.stop();
    closeAudio(run);
    run.tickets.clear();
    run.controller = undefined;
    run.audioReceipts.clear();
    run.engine.stop();
    const cleared = snapshot(run);
    for (const ws of run.sockets) {
      send(ws, cleared);
      ws.close(1000, 'Run ended');
    }
  }
  function current(run: OwnedRun) {
    if (runs.get(run.id) !== run) return false;
    const now = Date.now();
    if (run.expires > now && (run.engine.hasStarted || run.readyExpires > now ||
        retainedRuns.has(run.id))) return true;
    remove(run);
    return false;
  }
  function create(input: z.infer<typeof createRequest>) {
    for (const [key, expiry] of retiredKeys) if (expiry <= Date.now()) retiredKeys.delete(key);
    if (retiredKeys.has(input.idempotencyKey)) throw new ApiError(410, 'run_ended');
    const existing = creates.get(input.idempotencyKey);
    if (existing && current(existing)) {
      if (input.scenarioId !== existing.scenarioId) throw new ApiError(409, 'idempotency_conflict');
      return existing;
    }
    if (retiredKeys.has(input.idempotencyKey)) throw new ApiError(410, 'run_ended');
    for (const run of runs.values()) current(run);
    const activeRuns = runs.size - retainedRuns.size;
    if (activeRuns >= maxRuns || activeRuns + retiredKeys.size >= maxRuns * 16)
      throw new ApiError(429, 'capacity_unavailable');
    const runId = randomUUID();
    const sockets = new Set<WebSocket>();
    const runExtractor =
      input.scenarioId === 'ai-degraded'
        ? {
            adapterId: extractor.adapterId,
            promptVersion: extractor.promptVersion,
            extract: async () => {
              throw new Error('Simulated AI provider interruption for ai-degraded scenario');
            },
          }
        : extractor;
    const engine = new SelfTestRunEngine({
      id: runId, scenarioId: input.scenarioId, selfTestConsent: true,
      knowledge: options.knowledge, extractor: runExtractor, modelId: options.modelId,
      emit(event) {
        const owner = runs.get(runId);
        if (owner?.streaming && (owner.streaming.epoch !== engine.epoch || !engine.continuousActive)) closeAudio(owner);
        if (owner && current(owner)) {
          if (!engine.acceptsInput && !retainedRuns.has(runId)) {
            retainedRuns.set(runId, owner);
            while (retainedRuns.size > maxRetainedRuns)
              remove(retainedRuns.values().next().value!);
          }
          for (const socket of sockets) send(socket, event);
        }
      },
    });
    const caller = new CallerSession({
      engine, caller: options.callerAgent, tts: options.synthesizeSpeech,
      callerGate, ttsGate, playbackGate,
      isActive: () => {
        const owner = runs.get(runId);
        return !!owner && current(owner) && !owner.audioEnding && !owner.continuousStop;
      },
    });
    const run: OwnedRun = {
      id: runId, creationKey: input.idempotencyKey, scenarioId: input.scenarioId,
      access: secret(), expires: Date.now() + ttl, readyExpires: Date.now() + readyTtl,
      sockets, engine, caller, audioReceipts: new Map(), tickets: new Map(),
    };
    creates.set(input.idempotencyKey, run);
    runs.set(runId, run);
    return run;
  }
  async function audio(req: IncomingMessage, run: OwnedRun) {
    const commandId = id.safeParse(req.headers['idempotency-key']);
    if (!commandId.success) throw new ApiError(400, 'invalid_command_id');
    if (mediaType(req) !== 'application/octet-stream') throw new ApiError(415, 'invalid_content_type');
    if (!run.engine.acceptsInput) throw new ApiError(409, 'run_inactive');
    if (run.engine.continuousActive) throw new ApiError(409, 'audio_busy');
    if (run.upload) throw new ApiError(409, 'audio_busy');
    const controller = new AbortController();
    run.upload = controller;
    const epoch = run.engine.epoch;
    function assertActive() {
      if (!current(run) || epoch !== run.engine.epoch || !run.engine.acceptsInput || controller.signal.aborted)
        throw new ApiError(409, 'run_inactive');
      assertController();
    }
    const assertController = () => {
      if (run.controller?.id !== req.headers['x-self-test-controller'])
        throw new ApiError(409, 'controller_conflict');
    };
    let pcm: Buffer | undefined;
    const wipePcm = () => { pcm?.fill(0); };
    controller.signal.addEventListener('abort', wipePcm, { once: true });
    const expiryTimer = setTimeout(() => controller.abort(), Math.max(0, run.expires - Date.now())).unref();
    try {
      pcm = await readBody(req, maxAudioBytes, { signal: controller.signal, assertActive });
      assertActive();
      if (pcm.length < 2 || pcm.length % 2 !== 0) throw new ApiError(400, 'invalid_audio');
      const hash = createHash('sha256').update(pcm).digest('hex');
      const receipt = run.audioReceipts.get(commandId.data);
      if (receipt) {
        if (receipt.hash !== hash) throw new ApiError(409, 'idempotency_conflict');
        if (receipt.error?.status !== 503) {
          if (receipt.error) throw receipt.error;
          return;
        }
      }
      if (!receipt && run.audioReceipts.size >= 64) throw new ApiError(429, 'audio_limit');
      const result: AudioReceipt = receipt ?? { hash };
      result.error = undefined;
      run.audioReceipts.set(commandId.data, result);
      const release = speechUploads.tryAcquire();
      if (!release) {
        result.error = new ApiError(503, 'stt_capacity_unavailable');
        throw result.error;
      }
      const begin = performance.now();
      try {
        if (!options.transcribe) throw new Error('STT is not configured');
        const text = (await options.transcribe(pcm, controller.signal)).trim();
        assertActive();
        if (!text) throw new ApiError(422, 'speech_not_detected');
        try {
          run.engine.voice(text, commandId.data, { durationMs: pcm.length / 32, sttMs: performance.now() - begin });
        } catch { throw new ApiError(409, 'turn_rejected'); }
      } catch (e) {
        assertActive();
        if (!(e instanceof ApiError)) run.engine.voiceFailed();
        result.error = e instanceof ApiError ? e : new ApiError(503, 'stt_unavailable');
        throw result.error;
      } finally {
        release();
      }
    } finally {
      clearTimeout(expiryTimer);
      controller.signal.removeEventListener('abort', wipePcm);
      wipePcm();
      if (run.upload === controller) run.upload = undefined;
    }
  }
  async function handle(req: IncomingMessage, res: ServerResponse) {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Vary', 'Origin');
    if (req.headers.origin !== undefined) {
      if (req.headers.origin !== options.allowedOrigin) throw new ApiError(403, 'origin_rejected');
      res.setHeader('Access-Control-Allow-Origin', options.allowedOrigin);
    }
    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Authorization, Content-Type, Idempotency-Key, X-Self-Test-Controller',
      }).end();
      return;
    }
    if (req.url === '/healthz' && req.method === 'GET') { json(res, 200, { ok: true }); return; }
    if (req.url === root && req.method === 'POST') {
      const owner = create(await readJson(req, createRequest));
      json(res, 201, { run: snapshot(owner).run, accessToken: owner.access });
      return;
    }
    const path = /^\/v1\/self-test\/runs\/([\w-]+)(?:\/(turns|ticket|audio|stop|traces|continuous|caller-reply))?$/.exec(req.url ?? '');
    if (!path) throw new ApiError(404, 'not_found');
    const run = runs.get(path[1]);
    if (!run || !current(run) || req.headers.authorization !== 'Bearer ' + run.access)
      throw new ApiError(401, 'unauthorized');
    if (req.method === 'GET' && !path[2]) { json(res, 200, snapshot(run)); return; }
    if (req.method === 'GET' && path[2] === 'traces') { json(res, 200, run.engine.traces()); return; }
    if (req.method !== 'POST') throw new ApiError(405, 'method_not_allowed');
    if (path[2] !== 'ticket') controller(run, req, true);
    switch (path[2]) {
      case 'stop':
        remove(run);
        res.writeHead(204).end();
        return;
      case 'ticket': {
        let channel: 'events' | 'audio';
        if (mediaType(req) === '') {
          if ((await readBody(req, 1024)).length !== 0) throw new ApiError(415, 'invalid_content_type');
          channel = 'events';
        } else ({ channel } = await readJson(req, ticketRequest));
        if (!current(run)) throw new ApiError(401, 'unauthorized');
        const control = controller(run, req, channel === 'audio');
        if (channel === 'audio' && (!run.engine.acceptsInput || run.continuousStop))
          throw new ApiError(409, 'run_inactive');
        if (channel === 'audio' && run.audioSocket) throw new ApiError(409, 'audio_busy');
        for (const [key, value] of run.tickets)
          if (value.expires <= Date.now() || (channel === 'audio' && value.channel === 'audio')) run.tickets.delete(key);
        if (run.tickets.size >= 8) throw new ApiError(429, 'ticket_capacity');
        const ticket = secret();
        run.tickets.set(ticket, {
          channel, expires: Math.min(run.expires, Date.now() + 30_000),
          controllerId: control ? run.controller!.id : undefined,
        });
        json(res, 200, { ticket, control });
        return;
      }
      case 'continuous': {
        const cmd = await readJson(req, continuousRequest);
        if (!current(run)) throw new ApiError(401, 'unauthorized');
        controller(run, req, true);
        if (cmd.type === 'start') {
          if (!options.streamingSpeech) throw new ApiError(503, 'stt_unavailable');
          if (run.continuousStop || !run.engine.acceptsInput) throw new ApiError(409, 'run_inactive');
          const config = JSON.stringify([cmd.intervalMs, cmd.diagnostics]);
          if (run.engine.continuousActive) {
            if (run.continuousConfig !== config) throw new ApiError(409, 'continuous_conflict');
            json(res, 202, { accepted: true, deadlineAt: run.engine.conversationDeadlineAt, serverTime: Date.now(), durationMs: CONVERSATION_DURATION_MS });
            return;
          }
          if (run.upload) throw new ApiError(409, 'audio_busy');
          const release = speechStreams.tryAcquire();
          if (!release) throw new ApiError(503, 'stt_capacity_unavailable');
          run.releaseSpeech = release;
          const deadlineAt = Math.min(Date.now() + CONVERSATION_DURATION_MS, run.expires);
          try { run.engine.startContinuous({ ...cmd, deadlineAt }); }
          catch {
            run.releaseSpeech = undefined;
            release();
            throw new ApiError(409, 'turn_rejected');
          }
          run.continuousConfig = config;
          run.continuousTimer = setTimeout(() => finishAtDeadline(run), Math.max(0, deadlineAt - Date.now())).unref();
        } else {
          await stopContinuous(run);
        }
        json(res, 202, { accepted: true, deadlineAt: run.engine.conversationDeadlineAt, serverTime: Date.now(), durationMs: CONVERSATION_DURATION_MS });
        return;
      }
      case 'turns': {
        const cmd = await readJson(req, commandRequest);
        if (!current(run)) throw new ApiError(401, 'unauthorized');
        controller(run, req, true);
        if (run.audioEnding || run.continuousStop) throw new ApiError(409, 'run_stopping');
        if (run.upload && (cmd.type === 'advance' || cmd.type === 'text')) throw new ApiError(409, 'audio_busy');
        try { run.engine.command(cmd); } catch { throw new ApiError(409, 'turn_rejected'); }
        if (cmd.type === 'finish' || cmd.type === 'stop_protection') run.caller.stop();
        if (cmd.type === 'finish' || cmd.type === 'stop_protection') run.upload?.abort();
        if (cmd.type === 'finish' || cmd.type === 'stop_protection') closeAudio(run);
        if (cmd.type === 'stop_protection') run.audioReceipts.clear();
        json(res, 202, { accepted: true });
        return;
      }
      case 'audio':
        await audio(req, run);
        json(res, 202, { accepted: true });
        return;
      case 'caller-reply': {
        const cmd = await readJson(req, callerReplyRequest);
        if (!current(run)) throw new ApiError(401, 'unauthorized');
        if (cmd.type === 'complete' && run.closingReceipt?.turnId === cmd.turnId) {
          if (cmd.audible !== run.closingReceipt.audible) throw new ApiError(409, 'caller_intent_conflict');
          await stopContinuous(run);
          json(res, 200, run.closingReceipt.result);
          return;
        }
        if (!run.engine.acceptsInput) throw new ApiError(401, 'unauthorized');
        if (cmd.type === 'context') { json(res, 200, run.caller.context()); return; }
        if (cmd.type === 'play') { json(res, 200, run.caller.play(cmd.turnId)); return; }
        if (cmd.type === 'started') { json(res, 200, run.caller.started(cmd.turnId)); return; }
        if (cmd.type === 'complete') {
          const result = run.caller.complete(cmd.turnId, cmd.audible);
          if (result.endConversation) {
            run.closingReceipt = { turnId: cmd.turnId, audible: cmd.audible, result };
            await stopContinuous(run);
          }
          json(res, 200, result);
          return;
        }
        if (cmd.type === 'cancel') { run.caller.cancel(cmd.turnId); json(res, 200, { accepted: true }); return; }
        const controller = new AbortController();
        const abortOnClose = () => { if (!res.writableEnded) controller.abort(); };
        res.on('close', abortOnClose);
        try { json(res, 200, await run.caller.generate(cmd, controller.signal)); }
        finally { res.off('close', abortOnClose); }
        return;
      }
      default:
        throw new ApiError(404, 'not_found');
    }
  }
  const server = http.createServer({ requestTimeout: 30_000, headersTimeout: 10_000 }, (req, res) => {
    void handle(req, res).catch((e: unknown) => {
      if (res.destroyed || res.headersSent) return;
      const err = e instanceof ApiError || e instanceof CallerOperationError ? e : new ApiError(500, 'internal_error');
      json(res, err.status, { code: err.code });
    });
  });
  server.on('upgrade', (req, socket, head) => {
    if (req.url !== '/v1/self-test/events' || req.headers.origin !== options.allowedOrigin ||
        wsServer.clients.size >= (maxRuns + maxRetainedRuns) * 5 + 4) { socket.destroy(); return; }
    wsServer.handleUpgrade(req, socket, head, ws => {
      let owner: OwnedRun | undefined;
      const timeout = setTimeout(() => ws.terminate(), 5000).unref();
      ws.on('error', () => ws.terminate());
      ws.on('close', (code) => {
        clearTimeout(timeout);
        owner?.sockets.delete(ws);
        if (owner?.controller?.sockets.delete(ws) && owner.controller.sockets.size === 0)
          owner.controller.expires = Date.now() + 15_000;
        if (owner?.audioSocket === ws && !owner.audioEnding) failAudio(owner, `ws_close_${code}`);
      });
      ws.on('message', (raw, binary) => {
        if (owner) {
          if (owner.audioSocket === ws && Date.now() >= (owner.engine.conversationDeadlineAt ?? Infinity)) {
            finishAtDeadline(owner);
            return;
          }
          if (owner.audioSocket === ws && owner.audioEnding) { ws.close(1008); return; }
          if (owner.audioSocket !== ws || !binary || (Array.isArray(raw) ? raw.reduce((n, chunk) => n + chunk.length, 0) : raw.byteLength) !== 1280 ||
            !current(owner) || !owner.engine.continuousActive || ws.bufferedAmount > 256 * 1024) {
            if (owner.audioSocket === ws) failAudio(owner, 'invalid_frame_or_state');
            ws.close(1008); return;
          }
          const run = owner;
          if (!run.releaseSpeech) { failAudio(run, 'stt_reservation_missing'); return; }
          if (!run.streaming) {
            const epoch = run.engine.epoch;
            try {
              run.engine.beginAudioTimeline();
              const session = options.streamingSpeech!.open(span => {
                if (run.audioSocket !== ws || !current(run) || run.engine.epoch !== epoch || !run.engine.continuousActive) {
                  return;
                }
                if (!run.audioEnding && Date.now() >= (run.engine.conversationDeadlineAt ?? Infinity)) {
                  finishAtDeadline(run);
                  return;
                }
                try { run.engine.streamTranscript(span); } catch (err) { failAudio(run, `streamTranscript:${err instanceof Error ? err.message : String(err)}`); }
              }, () => { if (run.audioSocket === ws) failAudio(run, 'stt_provider_error'); });
              if (run.audioSocket !== ws || !current(run) || run.engine.epoch !== epoch || !run.engine.continuousActive) {
                session.close(); return;
              }
              run.streaming = { session, epoch, started: performance.now(), frames: 0 };
            } catch (err) { failAudio(run, `stt_open:${err instanceof Error ? err.message : String(err)}`); return; }
          }
          try {
            // ws has already bounded this message; forward one frame without a queue.
            const frame = Buffer.isBuffer(raw) ? raw : Buffer.from(raw as ArrayBuffer);
            run.streaming.frames++;
            if (run.streaming.frames > CONVERSATION_DURATION_MS / 40 || run.streaming.frames > 50 + Math.floor((performance.now() - run.streaming.started) / 40)) {
              failAudio(run, `frame_rate_limit:${run.streaming.frames}`); return;
            }
            if (!run.streaming.session.write(frame)) failAudio(run, 'stt_write_backpressure');
          } catch (err) { failAudio(run, `frame_write:${err instanceof Error ? err.message : String(err)}`); }
          return;
        }
        if (binary) { ws.close(1008); return; }
        let ticket: unknown;
        try { ticket = JSON.parse(raw.toString()).ticket; } catch { ws.close(1008); return; }
        if (typeof ticket !== 'string' || ticket.length !== 43) { ws.close(1008); return; }
        const run = Array.from(runs.values()).find(item => item.tickets.has(ticket as string));
        const claim = run?.tickets.get(ticket);
        const eventSockets = run ? run.sockets.size - (run.audioSocket ? 1 : 0) : 0;
        if (!run || !claim || claim.expires <= Date.now() || !current(run) ||
          (claim.controllerId && claim.controllerId !== run.controller?.id) ||
          (claim.channel === 'events' && eventSockets >= 4) ||
          (claim.channel === 'audio' && (run.audioSocket || !claim.controllerId || run.controller?.id !== claim.controllerId))) {
          ws.close(1008);
          return;
        }
        owner = run;
        run.tickets.delete(ticket);
        if (claim.channel === 'audio') run.audioSocket = ws;
        clearTimeout(timeout);
        run.sockets.add(ws);
        if (claim.controllerId === run.controller?.id) run.controller?.sockets.add(ws);
        try { send(ws, snapshot(run)); }
        catch { ws.close(1011, 'Invalid event'); }
      });
    });
  });
  const sweeping = setInterval(() => {
    for (const run of runs.values()) current(run);
    for (const [key, expiry] of retiredKeys) if (expiry <= Date.now()) retiredKeys.delete(key);
  }, Math.min(readyTtl, 5000)).unref();
  async function close() {
    clearInterval(sweeping);
    for (const run of runs.values()) remove(run);
    retiredKeys.clear();
    for (const ws of wsServer.clients) ws.terminate();
    wsServer.close();
    if (!server.listening) return;
    await new Promise<void>(resolve => {
      server.close(() => resolve());
      server.closeAllConnections();
    });
  }
  return { server, close };
}
