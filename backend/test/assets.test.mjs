import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import { loadAndCompileKnowledgeBase } from '../dist/ai-core/kb_compiler.js';

test('the deployable backend can load its reviewed registry without a frontend checkout', () => {
  const kb = loadAndCompileKnowledgeBase('strict_release', '/nonexistent-checkout');
  assert.ok(kb.claims.length > 0);
  assert.equal(kb.mode, 'strict_release');
});

const original = new URL('../../frontend/docs/04_vietnam_scam_knowledge_base.json', import.meta.url);
test('the packaged registry matches the canonical documentation asset byte for byte', {
  skip: !existsSync(original),
}, async () => {
  assert.deepEqual(await readFile(new URL('../assets/04_vietnam_scam_knowledge_base.json', import.meta.url)), await readFile(original));
});
