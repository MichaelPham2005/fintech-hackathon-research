import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCallerAgent } from '../dist/self-test/caller-agent.js';
import { callerScenarioIds, buildCallerSystemPrompt } from '../dist/self-test/caller-prompts.js';
import { getScript } from '../dist/self-test/scripts.js';

test('every supported scenario sends its own prompt and retains earlier conversation context', async t => {
  const requests = [];
  t.mock.method(globalThis, 'fetch', async (_url, init) => {
    requests.push(JSON.parse(init.body));
    return new Response(JSON.stringify({
      candidates: [{ content: { parts: [{ text: 'Tôi đang nghe bạn.' }] } }],
    }), { status: 200 });
  });
  const agent = createCallerAgent({ apiKey: 'test-key', fallbackProvider: 'none' });
  const history = Array.from({ length: 12 }, (_, index) => ({
    speaker: index % 2 ? 'PROTECTED_USER' : 'REMOTE_PARTICIPANT',
    text: 'Chi tiết hội thoại ' + index,
  }));
  for (const scenarioId of callerScenarioIds) {
    assert.ok(getScript(scenarioId).length);
    assert.equal(await agent.generateReply({ scenarioId, history, turnNumber: 7 }), 'Tôi đang nghe bạn.');
    const request = requests.at(-1);
    assert.equal(request.systemInstruction.parts[0].text, buildCallerSystemPrompt(scenarioId, 7));
    assert.match(request.contents[0].parts[0].text, /Chi tiết hội thoại 0/);
    assert.match(request.contents[0].parts[0].text, /Chi tiết hội thoại 11/);
  }
  assert.equal(requests.length, 8);
  assert.equal(new Set(requests.map(request => request.systemInstruction.parts[0].text)).size, 8);
});

test('unknown scenarios reject before a provider request', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => assert.fail('Unexpected provider call'));
  const agent = createCallerAgent({ apiKey: 'test-key', fallbackProvider: 'none' });
  for (const scenarioId of ['unknown', 'constructor', '__proto__']) {
    await assert.rejects(agent.generateReply({ scenarioId, history: [], turnNumber: 1 }), /Unknown caller scenario/);
  }
  assert.equal(fetch.mock.callCount(), 0);
});
