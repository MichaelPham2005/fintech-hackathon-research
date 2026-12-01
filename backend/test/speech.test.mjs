import assert from 'node:assert/strict';
import test from 'node:test';
import { createGoogleTranscriber } from '../dist/speech.js';

test('sends mono 16k Vietnamese speech and uses the first hypothesis in each final result', async () => {
  const pcm = Buffer.from([0, 1, 1, 2]);
  let sent;
  const transcribe = createGoogleTranscriber('synthetic-project', {
    headers: async () => ({}),
    request: async (url, options) => {
      sent = JSON.parse(options.body);
      assert.match(url, /\/locations\/global\/recognizers\/_:recognize$/);
      return Response.json({results: [{alternatives:[{transcript:'Xin chào.'},{transcript:'Khác.'}]},{alternatives:[{transcript:'Tôi nghe.'}]}]});
    },
  });
  assert.equal(await transcribe(pcm, new AbortController().signal), 'Xin chào. Tôi nghe.');
  assert.deepEqual(sent.config.languageCodes, ['vi-VN']);
  assert.equal(sent.config.explicitDecodingConfig.sampleRateHertz, 16000);
  assert.equal(sent.content, pcm.toString('base64'));
});

test('withdrawal while awaiting ADC prevents audio transmission', async () => {
  const controller = new AbortController();
  let sent = false;
  const transcribe = createGoogleTranscriber('synthetic-project', {
    headers: async () => { controller.abort(); return {}; },
    request: async () => { sent = true; return Response.json({}); },
  });
  await assert.rejects(() => transcribe(Buffer.alloc(32), controller.signal));
  assert.equal(sent, false);
});

test('revocation releases a reply immediately even when the credentials lookup stalls', async () => {
  const controller = new AbortController();
  let release;
  const transcribe = createGoogleTranscriber('synthetic-project', {
    headers: () => new Promise(resolve => { release = resolve; }),
    request: () => assert.fail('cancelled audio must never reach STT'),
  });
  const result = transcribe(Buffer.alloc(32), controller.signal).then(() => 'sent', () => 'cancelled');
  controller.abort();
  try {
    assert.equal(await Promise.race([result, new Promise(resolve => setTimeout(() => resolve('still waiting'), 100))]), 'cancelled');
  } finally { release({}); }
});
