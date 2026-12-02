import { existsSync } from 'node:fs';
import { isAbsolute, resolve } from 'node:path';
import { GeminiCompactExtractorAdapter, loadAndCompileKnowledgeBase } from './ai-core/index.js';
import { createSelfTestServer } from './server.js';
import { createGoogleTranscriber } from './speech.js';
import { createGoogleStreamingSpeech } from './streaming-speech.js';
import { createCallerAgent } from './self-test/caller-agent.js';
import { createGoogleTts } from './tts.js';

const credsPath = process.env.GOOGLE_APPLICATION_CREDENTIALS?.trim();
if (!credsPath) {
  delete process.env.GOOGLE_APPLICATION_CREDENTIALS;
} else if (!isAbsolute(credsPath) && !existsSync(credsPath)) {
  const fromRoot = resolve(process.cwd(), '..', credsPath);
  if (existsSync(fromRoot)) process.env.GOOGLE_APPLICATION_CREDENTIALS = fromRoot;
}

const rawProvider = (process.env.GEMINI_PROVIDER?.trim().toLowerCase() || 'gemini');
if (rawProvider !== 'gemini' && rawProvider !== 'vertex') {
  throw new Error('GEMINI_PROVIDER must be "gemini" or "vertex".');
}
const rawFallback = process.env.GEMINI_FALLBACK_PROVIDER?.trim().toLowerCase();
if (rawFallback && rawFallback !== 'gemini' && rawFallback !== 'vertex' && rawFallback !== 'none') {
  throw new Error('GEMINI_FALLBACK_PROVIDER must be "gemini", "vertex", or "none".');
}
const apiKey = process.env.GEMINI_API_KEY?.trim() || undefined;
const project = process.env.GOOGLE_CLOUD_PROJECT?.trim() || undefined;
if (rawProvider === 'gemini' && !apiKey) {
  throw new Error('Set GEMINI_API_KEY on the backend (or set GEMINI_PROVIDER=vertex with GOOGLE_CLOUD_PROJECT).');
}
if (rawProvider === 'vertex' && !project) {
  throw new Error('Set GOOGLE_CLOUD_PROJECT on the backend when GEMINI_PROVIDER=vertex.');
}
const allowedOrigin = new URL(process.env.FRONTEND_ORIGIN || 'http://localhost:3000').origin;
const port = Number(process.env.PORT || 4000);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid PORT');
const modelId = process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite';
const vertexLocation = process.env.GEMINI_VERTEX_LOCATION?.trim() || 'global';
const vertexModelId = process.env.GEMINI_VERTEX_MODEL?.trim() || modelId;
const fallbackProvider = (rawFallback || undefined) as 'gemini' | 'vertex' | 'none' | undefined;
function concurrencyEnv(name: string): number | undefined {
  const value = process.env[name];
  if (value === undefined) return undefined;
  if (!/^\d+$/.test(value.trim())) throw new Error(name + ' must be an integer');
  return Number(value);
}
const backend = createSelfTestServer({
  allowedOrigin, modelId,
  concurrency: {
    aiMaxConcurrent: concurrencyEnv('AI_MAX_CONCURRENT'),
    aiMaxQueued: concurrencyEnv('AI_MAX_QUEUED'),
    sttMaxStreams: concurrencyEnv('STT_MAX_STREAMS'),
    sttMaxUploads: concurrencyEnv('STT_MAX_UPLOADS'),
    callerMaxConcurrent: concurrencyEnv('CALLER_MAX_CONCURRENT'),
    ttsMaxConcurrent: concurrencyEnv('TTS_MAX_CONCURRENT'),
    playbackMaxConcurrent: concurrencyEnv('PLAYBACK_MAX_CONCURRENT'),
  },
  knowledge: loadAndCompileKnowledgeBase('strict_release'),
  extractor: new GeminiCompactExtractorAdapter({
    apiKey,
    modelId,
    provider: rawProvider,
    vertexProject: project,
    vertexLocation,
    vertexModelId,
    fallbackProvider,
  }),
  transcribe: project ? createGoogleTranscriber(project) : undefined,
  streamingSpeech: project ? createGoogleStreamingSpeech(project) : undefined,
  callerAgent: createCallerAgent({
    apiKey,
    modelId,
    provider: rawProvider,
    vertexProject: project,
    vertexLocation,
    vertexModelId,
    fallbackProvider,
  }),
  synthesizeSpeech: project ? createGoogleTts(project) : undefined,
});
backend.server.listen(port, '0.0.0.0', () =>
  console.info('Self-Test backend listening on port %d (provider=%s, fallback=%s)', port, rawProvider, fallbackProvider ?? 'auto'),
);
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => { void backend.close().catch(() => { process.exitCode = 1; }); });
}
