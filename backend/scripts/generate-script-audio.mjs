import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { getScript, scriptVersion } from '../dist/self-test/scripts.js';

// Bounded fixture generation. Stop on provider rejection. No runtime TTS dependency.
const destination = new URL('../../frontend/public/engine-test-audio/', import.meta.url);
await mkdir(destination, { recursive: true });
const clips = [];
for (const scenarioId of ['police-impersonation', 'otp-negation']) {
  for (const [index, text] of getScript(scenarioId).entries()) {
    if (text.length > 100) throw new Error('Demo text exceeds 100 characters');
    const name = `${scenarioId}-${index + 1}.wav`;
    let audio;
    const start = performance.now();
    try { audio = await readFile(new URL(name, destination)); } catch {
      const response = await fetch('https://www.vieneu.io/api/tts/demo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Referer: 'https://www.vieneu.io/' },
        body: JSON.stringify({ text, voiceId: 'Nhật Phong', turnstileToken: process.env.VIENEU_DEMO_TOKEN ?? '' }),
        signal: AbortSignal.timeout(45000),
      });
      if (!response.ok) throw new Error(`VieNeu rejected request: HTTP ${response.status}`);
      const result = await response.json();
      if (typeof result.audioBase64 !== 'string') throw new Error('Missing audio');
      audio = Buffer.from(result.audioBase64, 'base64');
    }
    if (audio.toString('ascii', 0, 4) !== 'RIFF' || audio.toString('ascii', 8, 12) !== 'WAVE') throw new Error('Invalid WAV');
    let format, data;
    for (let offset = 12; offset + 8 <= audio.length;) {
      const kind = audio.toString('ascii', offset, offset + 4);
      const size = audio.readUInt32LE(offset + 4);
      if (kind === 'fmt ') format = { channels: audio.readUInt16LE(offset + 10), sampleRate: audio.readUInt32LE(offset + 12), bytesPerSecond: audio.readUInt32LE(offset + 16), bitsPerSample: audio.readUInt16LE(offset + 22) };
      if (kind === 'data') data = audio.subarray(offset + 8, offset + 8 + size);
      offset += 8 + size + size % 2;
    }
    if (!format || !data?.some(value => value !== 0)) throw new Error('Missing non-silent audio');
    await writeFile(new URL(name, destination), audio);
    clips.push({ scenarioId, index, text, characters: text.length, url: '/engine-test-audio/' + name, voiceId: 'Nhật Phong', durationMs: Math.round(data.length / format.bytesPerSecond * 1000), ...format, bytes: audio.length, sha256: createHash('sha256').update(audio).digest('hex'), elapsedMs: Math.round(performance.now() - start) });
    console.log(scenarioId, index + 1, 'verified', clips.at(-1).durationMs, 'ms');
  }
}
await writeFile(new URL('manifest.json', destination), JSON.stringify({ generatedAt: new Date().toISOString(), provider: 'VieNeu web demo', scriptVersion, fictional: true, clips }, null, 2) + '\n');
