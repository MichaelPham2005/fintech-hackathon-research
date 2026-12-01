import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateRunEvent } from '../dist/self-test/output.js';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

test('packaged output validation stays synchronized with the canonical wire contract', () => {
  execFileSync(process.execPath, [fileURLToPath(new URL('../scripts/sync-output-schema.mjs', import.meta.url)), '--check']);
});

test('outgoing events reject malformed severity and mismatched transcript ownership', () => {
  const envelope = { runId: 'run', epoch: 0, stateVersion: 1, eventId: 'event', at: new Date().toISOString() };
  assert.throws(() => validateRunEvent({ ...envelope, type: 'policy.issued', decision: { level: 'safe' } }));
  assert.throws(() => validateRunEvent({ ...envelope, type: 'transcript.upserted', utterance: {
    id: 'span', runId: 'another-run', speakerId: 'PROTECTED_USER', speakerLabelVi: 'User', text: 'Hello', startedAtMs: 0, isFinal: true,
  } }));
  assert.throws(() => validateRunEvent({ ...envelope, type: 'stage.updated', stage: { id: 'semantic_analysis', labelVi: 'AI', status: 'complete', measuredLatencyMs: -1 } }));
  assert.doesNotThrow(() => validateRunEvent({ ...envelope, type: 'run.completed' }));
});
