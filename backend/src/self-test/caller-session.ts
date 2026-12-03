import { randomUUID } from "node:crypto";
import type { ConcurrencyGate } from "../concurrency.js";
import type { GoogleTts } from "../tts.js";
import type { CallerAgent } from "./caller-agent.js";
import { MAX_CALLER_TURNS, type CallerReply } from "./conversation.js";
import type { SelfTestRunEngine } from "./run.js";
import { getScript } from "./scripts.js";

export class CallerOperationError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
  ) {
    super(code);
  }
}

type Intent = {
  commandId: string;
  transcriptWatermark: number;
  scriptIndex?: number;
  autoPlay?: boolean;
};
type Operation = {
  fingerprint: string;
  controller: AbortController;
  waiters: number;
  settled: boolean;
  promise: Promise<CallerReply>;
  reply?: CallerReply;
  playedAt?: number;
  audioStartMs?: number;
  audible?: boolean;
  completion?: { state: CallerReply['state']; endConversation: boolean; transcriptWatermark: number; protectedUserWatermark: number; pendingTranscript: boolean };
  releasePlayback?: () => void;
};
type Options = {
  engine: SelfTestRunEngine;
  caller?: CallerAgent;
  tts?: GoogleTts;
  callerGate: ConcurrencyGate;
  ttsGate: ConcurrencyGate;
  playbackGate: ConcurrencyGate;
  isActive: () => boolean;
};

export class CallerSession {
  private readonly operations = new Map<string, Operation>();
  private readonly turns = new Map<string, Operation>();
  private readonly lifetime = new AbortController();
  private active?: Operation;
  private ended = false;

  constructor(private readonly options: Options) {}

  private assertActive() {
    if (
      this.lifetime.signal.aborted ||
      !this.options.isActive() ||
      !this.options.engine.continuousActive ||
      !this.options.engine.acceptsInput ||
      Date.now() >= (this.options.engine.conversationDeadlineAt ?? Infinity)
    ) {
      throw new CallerOperationError(409, "caller_inactive");
    }
  }

  context() {
    this.assertActive();
    return this.options.engine.callerContext();
  }

  private assertWatermark(watermark: number) {
    const context = this.context();
    if (context.transcriptWatermark !== watermark)
      throw new CallerOperationError(409, "transcript_changed");
    if (context.pendingTranscript)
      throw new CallerOperationError(409, "transcript_pending");
  }

  async generate(intent: Intent, signal: AbortSignal): Promise<CallerReply> {
    this.assertActive();
    if (this.ended) throw new CallerOperationError(409, 'caller_finished');
    signal.throwIfAborted();
    const fingerprint = JSON.stringify([
      intent.transcriptWatermark,
      intent.scriptIndex,
      Boolean(intent.autoPlay),
    ]);
    let operation = this.operations.get(intent.commandId);
    if (operation && operation.fingerprint !== fingerprint)
      throw new CallerOperationError(409, "caller_intent_conflict");
    if (!operation) {
      if (this.active) throw new CallerOperationError(409, "caller_busy");
      this.assertWatermark(intent.transcriptWatermark);
      const releasePlayback = this.options.playbackGate.tryAcquire();
      if (!releasePlayback)
        throw new CallerOperationError(503, "playback_capacity_unavailable");
      operation = {
        fingerprint,
        controller: new AbortController(),
        waiters: 0,
        settled: false,
        releasePlayback,
        promise: undefined!,
      };
      // Reserve the intent before dispatching either provider.
      this.operations.set(intent.commandId, operation);
      this.active = operation;
      operation.promise = this.produce(operation, intent);
      void operation.promise.catch(() => undefined);
    }
    const owned = operation;
    owned.waiters++;
    const aborted = () => {
      if (!owned.settled && owned.waiters === 1) owned.controller.abort();
    };
    signal.addEventListener("abort", aborted, { once: true });
    try {
      return await this.untilCancelled(owned.promise, signal);
    } finally {
      signal.removeEventListener("abort", aborted);
      owned.waiters--;
      if (signal.aborted && !owned.settled && owned.waiters === 0)
        owned.controller.abort();
    }
  }

  private async untilCancelled<T>(
    work: Promise<T>,
    signal: AbortSignal,
  ): Promise<T> {
    signal.throwIfAborted();
    let aborted = () => {};
    const cancelled = new Promise<never>((_, reject) => {
      aborted = () => reject(new CallerOperationError(409, "caller_cancelled"));
      signal.addEventListener("abort", aborted, { once: true });
    });
    try {
      return await Promise.race([work, cancelled]);
    } finally {
      signal.removeEventListener("abort", aborted);
    }
  }

  private async provider<T>(
    gate: ConcurrencyGate,
    code: string,
    signal: AbortSignal,
    work: () => Promise<T>,
  ) {
    signal.throwIfAborted();
    const release = gate.tryAcquire();
    if (!release) throw new CallerOperationError(503, code);
    const pending = Promise.resolve().then(() => {
      signal.throwIfAborted();
      return work();
    });
    // Keep the provider permit until it actually settles, including ignored aborts.
    void pending.then(release, release);
    return this.untilCancelled(pending, signal);
  }

  private async produce(
    operation: Operation,
    intent: Intent,
  ): Promise<CallerReply> {
    const deadline =
      this.options.engine.conversationDeadlineAt ?? Date.now() + 25_000;
    const signal = AbortSignal.any([
      this.lifetime.signal,
      operation.controller.signal,
      AbortSignal.timeout(Math.max(0, Math.min(25_000, deadline - Date.now()))),
    ]);
    try {
      const { engine, caller, tts, callerGate, ttsGate } = this.options;
      let text: string;
      let endConversation = false;
      let audio: { audioBase64: string; mimeType: string } | undefined;
      if (intent.scriptIndex !== undefined) {
        text = getScript(engine.scenario)[intent.scriptIndex];
        if (!text)
          throw new CallerOperationError(400, "invalid_script_position");
      } else {
        if (!caller || !tts)
          throw new CallerOperationError(503, "caller_agent_unavailable");
        const turnNumber = engine.remoteTurnCount() + 1;
        if (turnNumber > MAX_CALLER_TURNS) throw new CallerOperationError(409, 'caller_finished');
        const line = await this.provider(
          callerGate,
          "caller_capacity_unavailable",
          signal,
          () =>
            caller.generateReply({
              scenarioId: engine.scenario,
              history: engine.conversationHistory(),
              turnNumber,
              signal,
            }),
        );
        text = line.text;
        endConversation = line.endConversation || turnNumber === MAX_CALLER_TURNS;
        this.assertWatermark(intent.transcriptWatermark);
        audio = await this.provider(
          ttsGate,
          "tts_capacity_unavailable",
          signal,
          () =>
            tts(text, {
              voiceName: [
                "otp-negation",
                "reported-scam",
                "speaker-correction",
              ].includes(engine.scenario)
                ? "vi-VN-Wavenet-A"
                : "vi-VN-Wavenet-D",
              signal,
            }),
        );
      }
      signal.throwIfAborted();
      this.assertWatermark(intent.transcriptWatermark);
      operation.reply = {
        turnId: randomUUID(),
        transcriptWatermark: intent.transcriptWatermark,
        state: intent.autoPlay ? "ready" : "generated",
        text,
        endConversation,
        ...audio,
      };
      this.turns.set(operation.reply.turnId, operation);
      return structuredClone(operation.reply);
    } catch (error) {
      this.release(operation);
      if (error instanceof CallerOperationError) throw error;
      if (signal.aborted)
        throw new CallerOperationError(409, "caller_cancelled");
      const reason =
        error instanceof Error
          ? error.message.slice(0, 80)
          : "unknown";
      console.warn(
        "[self-test] caller_generation_failed (scenario=%s, reason=%s)",
        this.options.engine.scenario,
        reason,
      );
      throw new CallerOperationError(503, "caller_generation_failed");
    } finally {
      operation.settled = true;
    }
  }

  play(turnId: string) {
    const operation = this.getTurn(turnId);
    const reply = operation.reply!;
    if (["generated", "ready", "playing"].includes(reply.state))
      this.assertWatermark(reply.transcriptWatermark);
    if (reply.state === "generated") reply.state = "ready";
    if (reply.state === "cancelled")
      throw new CallerOperationError(409, "caller_cancelled");
    return structuredClone(reply);
  }

  started(turnId: string) {
    const operation = this.getTurn(turnId);
    const reply = operation.reply!;
    if (reply.state === "ready") {
      this.assertWatermark(reply.transcriptWatermark);
      reply.state = "playing";
      operation.playedAt = Date.now();
      operation.audioStartMs = this.options.engine.audioPositionMs;
    }
    if (reply.state !== "playing")
      throw new CallerOperationError(409, "caller_not_playing");
    return structuredClone(reply);
  }

  complete(turnId: string, audible: boolean) {
    const operation = this.getTurn(turnId);
    const reply = operation.reply!;
    if (operation.audible !== undefined) {
      if (operation.audible !== audible)
        throw new CallerOperationError(409, "caller_intent_conflict");
      return structuredClone(operation.completion!);
    }
    if (reply.state !== "playing")
      throw new CallerOperationError(409, "caller_not_playing");
    reply.state = "played";
    if (audible) {
      this.options.engine.recordAgentCallerTurn(
        reply.text,
        turnId,
        Date.now() - operation.playedAt!,
        operation.audioStartMs,
      );
      reply.state = "observed";
    }
    operation.audible = audible;
    this.ended = audible && reply.endConversation === true;
    operation.completion = { state: reply.state, endConversation: this.ended, ...this.options.engine.callerContext() };
    this.release(operation);
    return structuredClone(operation.completion);
  }

  cancel(turnId: string) {
    const operation = this.getTurn(turnId);
    if (!["observed", "played"].includes(operation.reply!.state))
      operation.reply!.state = "cancelled";
    operation.controller.abort();
    this.release(operation);
  }

  private getTurn(turnId: string) {
    this.assertActive();
    const operation = this.turns.get(turnId);
    if (!operation)
      throw new CallerOperationError(404, "caller_turn_not_found");
    return operation;
  }

  private release(operation: Operation) {
    operation.releasePlayback?.();
    operation.releasePlayback = undefined;
    if (this.active === operation) this.active = undefined;
  }

  stop() {
    this.lifetime.abort();
    for (const operation of this.operations.values()) {
      operation.controller.abort();
      if (
        operation.reply &&
        !["observed", "played"].includes(operation.reply.state)
      )
        operation.reply.state = "cancelled";
      this.release(operation);
    }
    this.operations.clear();
    this.turns.clear();
  }
}
