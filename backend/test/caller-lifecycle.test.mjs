import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { ConcurrencyGate } from "../dist/concurrency.js";
import { CallerSession } from "../dist/self-test/caller-session.js";

const tick = () => new Promise((resolve) => setImmediate(resolve));
const signal = () => new AbortController().signal;
const intent = (transcriptWatermark = 0) => ({
  commandId: randomUUID(),
  transcriptWatermark,
});
const audio = { audioBase64: "AA==", mimeType: "audio/mpeg" };
function setup(overrides = {}, gates = {}) {
  const state = {
    watermark: 0,
    pending: false,
    active: true,
    observed: [],
    callerCalls: 0,
    ttsCalls: 0,
  };
  const engine = {
    scenario: "police-impersonation",
    continuousActive: true,
    acceptsInput: true,
    conversationDeadlineAt: Date.now() + 180_000,
    callerContext: () => ({
      transcriptWatermark: state.watermark,
      pendingTranscript: state.pending,
      protectedUserWatermark: state.watermark,
    }),
    conversationHistory: () => [
      { speaker: "PROTECTED_USER", text: "Tôi muốn xác minh." },
    ],
    remoteTurnCount: () => state.observed.length,
    recordAgentCallerTurn(text, turnId) {
      state.observed.push({ text, turnId });
      state.watermark++;
    },
  };
  const session = new CallerSession({
    engine,
    isActive: () => state.active,
    callerGate: gates.callerGate ?? new ConcurrencyGate(1),
    ttsGate: gates.ttsGate ?? new ConcurrencyGate(1),
    playbackGate: gates.playbackGate ?? new ConcurrencyGate(1),
    caller: {
      async generateReply(params) {
        state.callerCalls++;
        const line = overrides.caller ? await overrides.caller(params) : "Xin chào";
        return typeof line === 'string' ? { text: line, endConversation: false } : line;
      },
    },
    tts: async (...args) => {
      state.ttsCalls++;
      return overrides.tts ? overrides.tts(...args) : audio;
    },
  });
  return { state, engine, session };
}

test("identical in-flight and completed intents share one caller/TTS operation and turn ID", async () => {
  const provider = Promise.withResolvers();
  const ctx = setup({ caller: () => provider.promise });
  const command = intent();
  const first = ctx.session.generate(command, signal());
  const second = ctx.session.generate(command, signal());
  await tick();
  assert.equal(ctx.state.callerCalls, 1);
  await assert.rejects(ctx.session.generate(intent(), signal()), {
    code: "caller_busy",
  });
  provider.resolve("Xin chào");
  const [a, b] = await Promise.all([first, second]);
  assert.deepEqual(a, b);
  assert.equal(ctx.state.ttsCalls, 1);
  assert.equal(ctx.state.observed.length, 0);
  assert.deepEqual(await ctx.session.generate(command, signal()), a);
  ctx.session.play(a.turnId);
  ctx.session.started(a.turnId);
  ctx.session.complete(a.turnId, true);
  ctx.session.complete(a.turnId, true);
  assert.equal(ctx.state.observed.length, 1);
  assert.equal(ctx.state.observed[0].turnId, a.turnId);
  assert.equal(ctx.state.callerCalls, 1);
  assert.equal(ctx.state.ttsCalls, 1);
  assert.equal(ctx.session.play(a.turnId).state, "observed");
  ctx.session.stop();
});

test('a closing request only ends after audible completed playback and blocks subsequent generation', async () => {
  const ctx = setup({ caller: () => ({ text: 'Tôi kết thúc cuộc gọi.', endConversation: true }) });
  const first = await ctx.session.generate(intent(), signal());
  assert.equal(first.endConversation, true);
  ctx.session.play(first.turnId);
  ctx.session.started(first.turnId);
  assert.equal(ctx.session.complete(first.turnId, false).endConversation, false);
  const second = await ctx.session.generate(intent(), signal());
  ctx.session.play(second.turnId);
  ctx.session.started(second.turnId);
  const result = ctx.session.complete(second.turnId, true);
  assert.equal(result.endConversation, true);
  assert.deepEqual(ctx.session.complete(second.turnId, true), result);
  await assert.rejects(ctx.session.generate(intent(1), signal()), { code: 'caller_finished' });
  assert.equal(ctx.state.observed.length, 1);
  ctx.session.stop();
});

test("reuse of an intent with changed arguments rejects without dispatching a provider", async () => {
  const ctx = setup();
  const command = intent();
  await ctx.session.generate(command, signal());
  await assert.rejects(
    ctx.session.generate({ ...command, transcriptWatermark: 1 }, signal()),
    { code: "caller_intent_conflict" },
  );
  assert.equal(ctx.state.callerCalls, 1);
  ctx.session.stop();
});

test("stale or unfinished transcript rejects before generation", async () => {
  const ctx = setup();
  ctx.state.watermark = 1;
  await assert.rejects(ctx.session.generate(intent(), signal()), {
    code: "transcript_changed",
  });
  ctx.state.pending = true;
  await assert.rejects(ctx.session.generate(intent(1), signal()), {
    code: "transcript_pending",
  });
  assert.equal(ctx.state.callerCalls, 0);
  assert.equal(ctx.state.ttsCalls, 0);
});

for (const phase of ["caller", "tts"]) {
  test(
    "a transcript change during " + phase + " discards the generated turn",
    async () => {
      const provider = Promise.withResolvers();
      const ctx = setup({ [phase]: () => provider.promise });
      const generated = ctx.session.generate(intent(), signal());
      const rejected = assert.rejects(generated, {
        code: "transcript_changed",
      });
      await tick();
      ctx.state.watermark++;
      provider.resolve(phase === "caller" ? "Xin chào" : audio);
      await rejected;
      assert.equal(ctx.state.observed.length, 0);
      if (phase === "caller") assert.equal(ctx.state.ttsCalls, 0);
      ctx.session.stop();
    },
  );
}

test("a generated turn cannot begin playback against a changed transcript", async () => {
  const ctx = setup();
  const reply = await ctx.session.generate(intent(), signal());
  ctx.state.watermark++;
  assert.throws(() => ctx.session.play(reply.turnId), {
    code: "transcript_changed",
  });
  assert.equal(ctx.state.observed.length, 0);
  ctx.session.cancel(reply.turnId);
});

test("unplayed, muted and cancelled turns never become observed evidence", async () => {
  const ctx = setup();
  const unplayed = await ctx.session.generate(intent(), signal());
  assert.throws(() => ctx.session.complete(unplayed.turnId, true), {
    code: "caller_not_playing",
  });
  ctx.session.cancel(unplayed.turnId);
  const muted = await ctx.session.generate(intent(), signal());
  ctx.session.play(muted.turnId);
  ctx.session.started(muted.turnId);
  assert.equal(ctx.session.complete(muted.turnId, false).state, "played");
  assert.throws(() => ctx.session.complete(muted.turnId, true), {
    code: "caller_intent_conflict",
  });
  const stopped = await ctx.session.generate(intent(), signal());
  ctx.session.play(stopped.turnId);
  ctx.session.started(stopped.turnId);
  ctx.session.stop();
  assert.throws(() => ctx.session.complete(stopped.turnId, true), {
    code: "caller_inactive",
  });
  assert.equal(ctx.state.observed.length, 0);
});

for (const phase of ["caller", "tts"]) {
  test(
    "stopping during " +
      phase +
      " rejects promptly and holds its provider permit until settlement",
    async () => {
      const provider = Promise.withResolvers();
      const gates = {
        callerGate: new ConcurrencyGate(1),
        ttsGate: new ConcurrencyGate(1),
      };
      const ctx = setup({ [phase]: () => provider.promise }, gates);
      const generated = ctx.session.generate(intent(), signal());
      const rejected = assert.rejects(generated, { code: "caller_cancelled" });
      await tick();
      ctx.session.stop();
      await rejected;
      assert.equal(
        gates[phase === "caller" ? "callerGate" : "ttsGate"].tryAcquire(),
        undefined,
      );
      provider.resolve(phase === "caller" ? "Xin chào" : audio);
      await tick();
      const release =
        gates[phase === "caller" ? "callerGate" : "ttsGate"].tryAcquire();
      assert.equal(typeof release, "function");
      release();
      assert.equal(ctx.state.observed.length, 0);
      if (phase === "caller") assert.equal(ctx.state.ttsCalls, 0);
    },
  );
}

test("one disconnected duplicate waiter cannot cancel a still-owned provider operation", async () => {
  const provider = Promise.withResolvers();
  const ctx = setup({ caller: () => provider.promise });
  const command = intent();
  const controller = new AbortController();
  const first = ctx.session.generate(command, controller.signal);
  const rejected = assert.rejects(first, { code: "caller_cancelled" });
  const second = ctx.session.generate(command, signal());
  await tick();
  controller.abort();
  await rejected;
  provider.resolve("Xin chào");
  assert.equal((await second).state, "generated");
  assert.equal(ctx.state.callerCalls, 1);
  ctx.session.stop();
});

for (const [phase, code] of [
  ["caller", "caller_capacity_unavailable"],
  ["tts", "tts_capacity_unavailable"],
  ["playback", "playback_capacity_unavailable"],
]) {
  test(
    "global " + phase + " admission bounds independent sessions",
    async () => {
      const gates = {
        callerGate: new ConcurrencyGate(1),
        ttsGate: new ConcurrencyGate(1),
        playbackGate: new ConcurrencyGate(2),
      };
      if (phase === "playback") gates.playbackGate = new ConcurrencyGate(1);
      const provider = Promise.withResolvers();
      const first = setup(
        phase === "playback" ? {} : { [phase]: () => provider.promise },
        gates,
      );
      const pending = first.session.generate(intent(), signal());
      await tick();
      const other = setup({}, gates);
      await assert.rejects(other.session.generate(intent(), signal()), {
        code,
      });
      if (phase === "caller" || phase === "playback")
        assert.equal(other.state.callerCalls, 0);
      provider.resolve(phase === "caller" ? "Xin chào" : audio);
      await pending;
      first.session.stop();
      other.session.stop();
    },
  );
}

test("the conversation deadline rejects generation and playback even before the cleanup timer runs", async () => {
  const ctx = setup();
  const reply = await ctx.session.generate(intent(), signal());
  ctx.engine.conversationDeadlineAt = Date.now() - 1;
  await assert.rejects(ctx.session.generate(intent(), signal()), {
    code: "caller_inactive",
  });
  assert.throws(() => ctx.session.play(reply.turnId), {
    code: "caller_inactive",
  });
  assert.equal(ctx.state.observed.length, 0);
  ctx.session.stop();
});

test("a transcript change after authorization rejects delayed playback start", async () => {
  const ctx = setup();
  const reply = await ctx.session.generate(intent(), signal());
  assert.equal(ctx.session.play(reply.turnId).state, "ready");
  assert.throws(() => ctx.session.complete(reply.turnId, true), {
    code: "caller_not_playing",
  });
  ctx.state.watermark++;
  assert.throws(() => ctx.session.started(reply.turnId), {
    code: "transcript_changed",
  });
  assert.equal(ctx.state.observed.length, 0);
  ctx.session.stop();
});
