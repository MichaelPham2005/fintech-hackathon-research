import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { createGoogleStreamingSpeech } from '../dist/streaming-speech.js';

if (!process.argv.includes('--live-google')) throw new Error('Pass --live-google to authorize one bounded synthetic speech stream');
if (!process.env.GOOGLE_CLOUD_PROJECT) throw new Error('Set GOOGLE_CLOUD_PROJECT and configure ADC');
const clip = new URL('../../frontend/public/engine-test-audio/otp-negation-1.wav', import.meta.url);
const audio = await readFile(clip);
let source;
for (let p = 12; p + 8 <= audio.length;) {
  const size = audio.readUInt32LE(p + 4);
  if (audio.toString('ascii', p, p + 4) === 'data') source = audio.subarray(p + 8, p + 8 + size);
  p += 8 + size + size % 2;
}
if (!source || audio.readUInt32LE(24) !== 48000 || audio.readUInt16LE(22) !== 1 || audio.readUInt16LE(34) !== 16) throw new Error('Expected generated mono48k16bit WAV');
// Box-filter downsample the known 48kHz fixture to 16kHz. Add two seconds of silence.
const frames = Math.ceil((Math.floor(source.length / 6) + 32000) / 640);
const pcm = Buffer.alloc(frames * 1280);
for (let i = 0; i * 6 + 5 < source.length; i++) {
  pcm.writeInt16LE(Math.round((source.readInt16LE(i * 6) + source.readInt16LE(i * 6 + 2) + source.readInt16LE(i * 6 + 4)) / 3), i * 2);
}
const module = await readFile(new URL('../dist/streaming-speech.js', import.meta.url));
const beforeHash = createHash('sha256').update(module).digest('hex');
const spans = [];
let failed = false;
const start = performance.now();
const stream = createGoogleStreamingSpeech(process.env.GOOGLE_CLOUD_PROJECT).open(
  span => spans.push({ ...span, receivedAfterMs: Math.round(performance.now() - start) }),
  () => { failed = true; },
);
try {
  for (let index = 0; index < frames; index++) {
    if (failed || !stream.write(pcm.subarray(index * 1280, (index + 1) * 1280))) { failed = true; break; }
    await delay(Math.max(0, start + (index + 1) * 40 - performance.now()));
  }
  if (stream.finish) await stream.finish();
  else await delay(1200);
} finally { stream.close(); pcm.fill(0); }
const report = {
  at: new Date().toISOString(), provider: 'Google Speech v2', model: 'long', location: 'global', language: 'vi-VN',
  synthetic: true, frameMs: 40, sampleRate: 16000, attemptedStreams: 1, sentAudioMs: frames * 40,
  failure: failed, elapsedMs: Math.round(performance.now() - start), spans,
  sourceSha256: beforeHash,
  sourceUnchanged: beforeHash === createHash('sha256').update(await readFile(new URL('../dist/streaming-speech.js', import.meta.url))).digest('hex'),
  fixtureSha256: createHash('sha256').update(audio).digest('hex'),
};
const destination = new URL(`../verification/streaming-speech-${Date.now()}.json`, import.meta.url);
await writeFile(destination, JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify({ report: destination.pathname, failed, finalResults: spans.filter(s => s.isFinal).length, updates: spans.length, sourceUnchanged: report.sourceUnchanged }));
if (failed || !spans.some(s => s.isFinal)) process.exitCode = 1;
