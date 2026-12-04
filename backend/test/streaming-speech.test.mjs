import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { createGoogleStreamingSpeech } from '../dist/streaming-speech.js';

test('Google streaming config, revisions, backpressure and disposal are bounded', () => {
  const stream = new EventEmitter();
  const writes = [];
  let destroyed = 0, closed = 0, writable = true;
  stream.write = value => { writes.push(value); return writable; };
  stream.destroy = () => { destroyed++; };
  const spans = [];
  const factory = createGoogleStreamingSpeech('project', () => ({ stream, close: async () => { closed++; } }));
  const session = factory.open(value => spans.push(value), () => assert.fail('unexpected error'));
  assert.equal(writes[0].streamingConfig.config.model, 'long');
  assert.deepEqual(writes[0].streamingConfig.config.languageCodes, ['vi-VN']);
  stream.emit('data', { results: [{ alternatives: [{ transcript: 'hello' }], stability: 0.86, resultEndOffset: { seconds: 1 } }] });
  stream.emit('data', { results: [{ alternatives: [{ transcript: 'hello world' }], isFinal: true, resultEndOffset: { seconds: 2 } }] });
  assert.equal(spans.length, 2);
  assert.equal(spans[0].spanId, spans[1].spanId);
  assert.equal(spans[1].revision, 2);
  assert.equal(spans[0].stability, 0.86);
  assert.equal(spans[1].isFinal, true);
  assert.equal(spans[1].endMs, 2000);
  assert.equal(session.write(Buffer.alloc(1280)), true);
  writable = false;
  assert.equal(session.write(Buffer.alloc(1280)), false);
  session.close(); session.close();
  assert.equal(destroyed, 1);
  assert.equal(closed, 1);
  assert.equal(session.write(Buffer.alloc(1280)), false);
});

test('provider error is sanitized, closes immediately, and rejects late data', () => {
  const stream = new EventEmitter(); let destroyed = 0, closed = 0, errors = 0;
  stream.write = () => true;
  stream.destroy = () => { destroyed++; };
  const session = createGoogleStreamingSpeech('project', () => ({ stream, close: async () => { closed++; } }))
    .open(() => assert.fail('late data'), (...args) => { assert.equal(args.length, 0); errors++; });
  assert.equal(session.write(Buffer.alloc(2)), false);
  stream.emit('error', Error('private provider details'));
  stream.emit('data', { results: [{ alternatives: [{ transcript: 'late' }], isFinal: true }] });
  assert.equal(errors, 1); assert.equal(destroyed, 1); assert.equal(closed, 1);
});

test('multiple interim chunks are one composite revision and final prefixes retain trailing text', () => {
  const stream = new EventEmitter(); stream.write = () => true; stream.destroy = () => {};
  const spans = [];
  createGoogleStreamingSpeech('project', () => ({ stream, close: async () => {} })).open(span => spans.push(span), () => assert.fail());
  const result = (text, stability, isFinal = false, seconds = 2) => ({
    alternatives: [{ transcript: text }], stability, isFinal, resultEndOffset: { seconds },
  });
  stream.emit('data', { results: [result('Bạn không được chia sẻ mã OTP với bất kỳ', 0.9), result('ai.', 0.01)] });
  assert.equal(spans.length, 1);
  assert.equal(spans[0].text, 'Bạn không được chia sẻ mã OTP với bất kỳ ai.');
  assert.equal(spans[0].stability, 0.01);
  stream.emit('data', { results: [result('Bạn không được chia sẻ mã OTP', 1, true, 1), result('với bất kỳ', 0.9), result('ai.', 0.2)] });
  assert.equal(spans.length, 3);
  assert.equal(spans[1].spanId, spans[0].spanId);
  assert.equal(spans[1].isFinal, true);
  assert.equal(spans[1].revision, 2);
  assert.notEqual(spans[2].spanId, spans[1].spanId);
  assert.equal(spans[2].text, 'với bất kỳ ai.');
  assert.equal(spans[2].startMs, 1000);
  assert.equal(spans[2].endMs, 2000);
  assert.equal(spans[2].revision, 1);
});

test('graceful finish half-closes input, receives final data, and treats readable end as expected', async () => {
  const stream = new EventEmitter(); stream.write = () => true; stream.destroy = () => {};
  let ended = 0; stream.end = () => { ended++; };
  const spans = [];
  const session = createGoogleStreamingSpeech('project', () => ({ stream, close: async () => {} }))
    .open(span => spans.push(span), () => assert.fail('expected end must not degrade'));
  const finishing = session.finish();
  assert.equal(ended, 1);
  assert.equal(session.finish(), finishing);
  assert.equal(session.write(Buffer.alloc(1280)), false);
  stream.emit('data', { results: [{ alternatives: [{ transcript: 'Final sentence.' }], isFinal: true, resultEndOffset: { seconds: 1 } }] });
  stream.emit('end'); await finishing;
  assert.equal(spans[0].isFinal, true);
  assert.equal(spans[0].text, 'Final sentence.');
});

for (const bad of ['oversize', 'invalid_time', 'regressed_time', 'composite_oversize']) {
  test('provider ' + bad + ' fails once without publishing subsequent speech', () => {
    const stream = new EventEmitter(); stream.write = () => true; stream.destroy = () => {};
    const spans = []; let errors = 0;
    createGoogleStreamingSpeech('project', () => ({ stream, close: async () => {} }))
      .open(span => spans.push(span), () => { errors++; });
    const result = (text, seconds = 1, isFinal = false) => ({ alternatives: [{ transcript: text }], resultEndOffset: { seconds }, isFinal });
    if (bad === 'regressed_time') stream.emit('data', { results: [result('previous', 2, true)] });
    const before = spans.length;
    const invalid = bad === 'oversize' ? [result('x'.repeat(2001))]
      : bad === 'invalid_time' ? [result('invalid time', 'invalid')]
      : bad === 'composite_oversize' ? [result('x'.repeat(1100)), result('y'.repeat(1100)), result('later final', 2, true)]
      : [result('regressed', 1)];
    stream.emit('data', { results: [...invalid, result('must not appear', 3, true)] });
    stream.emit('data', { results: [result('late', 4, true)] });
    assert.equal(errors, 1);
    assert.equal(spans.length, before);
  });
}


test('word offsets preserve silence and separate a later spoken reply from the preceding box', () => {
  const stream = new EventEmitter(); stream.write = () => true; stream.destroy = () => {};
  const spans = [];
  createGoogleStreamingSpeech('project', () => ({ stream, close: async () => {} }))
    .open(span => spans.push(span), () => assert.fail('unexpected error'));
  const word = (text, start, end) => ({word: text, startOffset: {seconds: start}, endOffset: {seconds: end}});
  stream.emit('data', {results: [{alternatives: [{transcript: 'first', words: [word('first', 4, 5)]}], resultEndOffset: {seconds: 5}}]});
  stream.emit('data', {results: [{alternatives: [{transcript: 'first second', words: [word('first', 4, 5), word('second', 9, 10)]}], isFinal: true, resultEndOffset: {seconds: 10}}]});
  assert.equal(spans[1].startMs, 4000);
  assert.equal(spans[0].spanId, spans[1].spanId);
  assert.equal(spans[1].revision, 2);
  assert.notEqual(spans[1].spanId, spans[2].spanId);
  assert.equal(spans[2].startMs, 9000);
  assert.equal(spans[2].text, 'second');
});
