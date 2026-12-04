import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { getScript, scriptVersion } from '../dist/self-test/scripts.js';

test('generated caller audio maps exactly to the released fictional script', async () => {
  const directory = new URL('../../frontend/public/engine-test-audio/', import.meta.url);
  const manifest = JSON.parse(await readFile(new URL('manifest.json', directory), 'utf8'));
  assert.equal(manifest.scriptVersion, scriptVersion);
  assert.equal(manifest.clips.length, 5);
  for (const scenario of ['police-impersonation', 'otp-negation']) {
    const clips = manifest.clips.filter(clip => clip.scenarioId === scenario);
    assert.deepEqual(clips.map(clip => clip.text), getScript(scenario));
    for (const clip of clips) {
      assert.ok(clip.characters <= 100 && clip.durationMs > 0);
      const audio = await readFile(new URL(clip.url.split('/').at(-1), directory));
      assert.equal(audio.toString('ascii', 0, 4), 'RIFF');
      assert.equal(audio.toString('ascii', 8, 12), 'WAVE');
      assert.equal(audio.length, clip.bytes);
      assert.equal(createHash('sha256').update(audio).digest('hex'), clip.sha256);
    }
  }
});
