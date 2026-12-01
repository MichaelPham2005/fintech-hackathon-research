import { existsSync } from 'node:fs';
import { isAbsolute, resolve } from 'node:path';
import { GeminiCompactExtractorAdapter, loadAndCompileKnowledgeBase } from './ai-core/index.js';
import { createSelfTestServer } from './server.js';
import { createGoogleTranscriber } from './speech.js';
import { createGoogleStreamingSpeech } from './streaming-speech.js';

const credsPath = process.env.GOOGLE_APPLICATION_CREDENTIALS?.trim();
if (!credsPath) {
  delete process.env.GOOGLE_APPLICATION_CREDENTIALS;
} else if (!isAbsolute(credsPath) && !existsSync(credsPath)) {
  const fromRoot = resolve(process.cwd(), '..', credsPath);
  if (existsSync(fromRoot)) process.env.GOOGLE_APPLICATION_CREDENTIALS = fromRoot;
}

const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey?.trim()) throw new Error('Set GEMINI_API_KEY on the backend.');
const allowedOrigin = new URL(process.env.FRONTEND_ORIGIN || 'http://localhost:3000').origin;
const port = Number(process.env.PORT || 4000);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid PORT');
const modelId = process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite';
const project = process.env.GOOGLE_CLOUD_PROJECT?.trim();
const backend = createSelfTestServer({
  allowedOrigin, modelId,
  knowledge: loadAndCompileKnowledgeBase('strict_release'),
  extractor: new GeminiCompactExtractorAdapter({ apiKey, modelId }),
  transcribe: project ? createGoogleTranscriber(project) : undefined,
  streamingSpeech: project ? createGoogleStreamingSpeech(project) : undefined,
});
backend.server.listen(port, '0.0.0.0', () => console.info('Self-Test backend listening on port %d', port));
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => { void backend.close().catch(() => { process.exitCode = 1; }); });
}
