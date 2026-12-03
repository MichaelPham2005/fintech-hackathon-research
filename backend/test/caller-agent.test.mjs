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
      candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify({ text: 'Tôi đang nghe bạn.', endConversation: false }) }] } }],
    }), { status: 200 });
  });
  const agent = createCallerAgent({ apiKey: 'test-key', fallbackProvider: 'none' });
  const history = Array.from({ length: 12 }, (_, index) => ({
    speaker: index % 2 ? 'PROTECTED_USER' : 'REMOTE_PARTICIPANT',
    text: 'Chi tiết hội thoại ' + index,
  }));
  for (const scenarioId of callerScenarioIds) {
    assert.ok(getScript(scenarioId).length);
    assert.deepEqual(await agent.generateReply({ scenarioId, history, turnNumber: 5 }), { text: 'Tôi đang nghe bạn.', endConversation: false });
    const request = requests.at(-1);
    assert.equal(request.systemInstruction.parts[0].text, buildCallerSystemPrompt(scenarioId, 5));
    assert.match(request.contents[0].parts[0].text, /Chi tiết hội thoại 0/);
    assert.match(request.contents[0].parts[0].text, /Chi tiết hội thoại 11/);
  }
  assert.equal(requests.length, 8);
  assert.equal(new Set(requests.map(request => request.systemInstruction.parts[0].text)).size, 8);
});

test('structured endings are retained and the server forces the sixth reply to close', async t => {
  t.mock.method(globalThis, 'fetch', async () => new Response(JSON.stringify({
    candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify({ text: 'Tôi xin kết thúc cuộc gọi.', endConversation: false }) }] } }],
  })));
  const agent = createCallerAgent({ apiKey: 'test-key', fallbackProvider: 'none' });
  assert.equal((await agent.generateReply({ scenarioId: 'police-impersonation', history: [], turnNumber: 6 })).endConversation, true);
  assert.match(buildCallerSystemPrompt('police-impersonation', 3), /Zalo/);
  assert.match(buildCallerSystemPrompt('police-impersonation', 6), /CLOSING/);
  assert.doesNotMatch(buildCallerSystemPrompt('otp-negation', 3), /PRESSURE|ACTION_REQUEST/);
});

for (const [name, text, finishReason = 'STOP'] of [
  ['malformed JSON', 'not json'],
  ['truncated output', JSON.stringify({ text: 'Xin chào', endConversation: true }), 'MAX_TOKENS'],
  ['unexpected metadata', JSON.stringify({ text: 'Xin chào', endConversation: true, riskLevel: 'critical' })],
  ['unsafe URL', JSON.stringify({ text: 'Mở https://example.com để chuyển tiền.', endConversation: false })],
  ['bare xyz domain', JSON.stringify({ text: 'Mở xacminh.xyz để xác minh.', endConversation: false })],
  ['bare co domain', JSON.stringify({ text: 'Mở xacminh.co để xác minh.', endConversation: false })],
  ['account number', JSON.stringify({ text: 'Gửi vào tài khoản 123456789012.', endConversation: false })],
]) {
  test('caller rejects ' + name + ' before speech synthesis', async t => {
    t.mock.method(globalThis, 'fetch', async () => new Response(JSON.stringify({ candidates: [{ finishReason, content: { parts: [{ text }] } }] })));
    const agent = createCallerAgent({ apiKey: 'test-key', fallbackProvider: 'none' });
    await assert.rejects(agent.generateReply({ scenarioId: 'police-impersonation', history: [], turnNumber: 2 }));
  });
}

test('unknown scenarios reject before a provider request', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => assert.fail('Unexpected provider call'));
  const agent = createCallerAgent({ apiKey: 'test-key', fallbackProvider: 'none' });
  for (const scenarioId of ['unknown', 'constructor', '__proto__']) {
    await assert.rejects(agent.generateReply({ scenarioId, history: [], turnNumber: 1 }), /Unknown caller scenario/);
  }
  assert.equal(fetch.mock.callCount(), 0);
});

for (const text of [
  'Phí hồ sơ là 500.000 đồng.',
  'Phí giữ chỗ là 5.000.000 đồng.',
  'Số tiền cần đóng là 10.000.000.',
  'Khoản tạm ứng là 500000 VND.',
  'Khoản phí là 500.000đ.',
  'Tạm ứng 1,500,000 ₫.',
  'Khuyến mãi 500000 đồng.',
  'Anh chuyển khoản 5.000.000 để xác minh.',
  'Nộp viện phí 5.000.000 ngay.',
  'Đóng học phí 2.000.000.',
  'Không chia sẻ OTP. Phí hồ sơ là 500.000 đồng.',
  'Tôi gọi từ TP.HCM.',
  'Tôi là BS.Minh.',
  'Chào anh.Tôi là nhân viên hỗ trợ.',
  'Cuộc gọi bắt đầu lúc 10:30.',
]) {
  test('caller preserves harmless dialogue: ' + text, async t => {
    t.mock.method(globalThis, 'fetch', async () => new Response(JSON.stringify({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify({ text, endConversation: false }) }] } }] })));
    const agent = createCallerAgent({ apiKey: 'test-key', fallbackProvider: 'none' });
    assert.deepEqual(await agent.generateReply({ scenarioId: 'police-impersonation', history: [], turnNumber: 3 }), { text, endConversation: false });
  });
}

for (const text of [
  'Hãy đọc mã OTP 123456.',
  'Mã xác thực là 123 456.',
  'Mã OTP là 500.000 đồng.',
  'Số tài khoản là 12345678 đồng.',
  'Gửi vào số tài khoản 10.000.000.',
  'Chuyển khoản vào tài khoản 12345678.',
  'Đóng 123456.',
  'Phí 500.000 đồng, số tài khoản 12345678.',
  'Phí 500.000 đồng, mã PIN 123456.',
  'Gọi số 0901234567 đồng.',
  'Số ĐT là 0901234567 đồng.',
  'Gọi số +84901234567 đồng.',
  'Số ĐT là 84901234567 đồng.',
  'Liên hệ số 0901 234 567.',
  'Mở XACMINH.XYZ để xác minh.',
  'Mở TP.HCM.xyz để xác minh.',
  'Mở xacminh.bank để xác minh.',
  'Mở xácminh.vn để xác minh.',
  'Mở xácminh.中国 để xác minh.',
  'Mở https://TP.HCM để xác minh.',
  'Mở 192.168.1.1 để xác minh.',
  'Mở [2606:4700:4700::1111] để xác minh.',
  'Mở 2606:4700:4700::1111 để xác minh.',
  'Mở ::ffff:192.168.1.1 để xác minh.',
  'Gửi tới ho-tro@xacminh.invalid.',
]) {
  test('caller still rejects sensitive dialogue: ' + text, async t => {
    t.mock.method(globalThis, 'fetch', async () => new Response(JSON.stringify({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify({ text, endConversation: false }) }] } }] })));
    const agent = createCallerAgent({ apiKey: 'test-key', fallbackProvider: 'none' });
    await assert.rejects(agent.generateReply({ scenarioId: 'police-impersonation', history: [], turnNumber: 3 }));
  });
}

test('caller ignores thought parts when parsing structured JSON', async t => {
  t.mock.method(globalThis, 'fetch', async () => new Response(JSON.stringify({
    candidates: [{
      finishReason: 'STOP',
      content: {
        parts: [
          { thought: true, text: 'Drafting Vietnamese response...' },
          { text: JSON.stringify({ text: 'Xin chào anh.', endConversation: false }) },
        ],
      },
    }],
  })));
  const agent = createCallerAgent({ apiKey: 'test-key', fallbackProvider: 'none' });
  assert.deepEqual(
    await agent.generateReply({ scenarioId: 'police-impersonation', history: [], turnNumber: 2 }),
    { text: 'Xin chào anh.', endConversation: false },
  );
});
