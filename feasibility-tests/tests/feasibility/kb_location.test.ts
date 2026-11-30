import { it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadAndCompileKnowledgeBase } from '../../src/ai-core/kb_compiler.js';

it('loads the frontend-owned knowledge registry from repository and backend package roots', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'callshield-ui-merge-kb-'));
  const frontend = path.join(root, 'frontend');
  const docs = path.join(frontend, 'docs');
  const registry = path.join(docs, '04_vietnam_scam_knowledge_base.json');
  fs.mkdirSync(docs, { recursive: true });
  fs.copyFileSync(path.resolve('../frontend/docs/04_vietnam_scam_knowledge_base.json'), registry);
  try {
    for (const workingRoot of [root, path.join(root, 'feasibility-tests')]) {
      const kb = loadAndCompileKnowledgeBase('feasibility_seed', workingRoot);
      expect(kb.scenarios.map(s => s.scenarioId)).toContain('SC01');
      expect(kb.scenarios.map(s => s.scenarioId)).toContain('SC04');
      expect(kb.facts.size).toBeGreaterThan(0);
    }
  } finally {
    fs.unlinkSync(registry);
    fs.rmdirSync(docs);
    fs.rmdirSync(frontend);
    fs.rmdirSync(root);
  }
});
