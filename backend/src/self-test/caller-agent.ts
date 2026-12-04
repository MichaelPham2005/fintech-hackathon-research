import { GoogleAuth } from 'google-auth-library';
import type { GeminiProviderKind } from '../ai-core/gemini_adapter.js';
import { buildCallerSystemPrompt } from './caller-prompts.js';
import { MAX_CALLER_TURNS } from './conversation.js';
import { z } from 'zod';
import { isAllowedCallerDialogue } from './caller-dialogue-validation.js';

const callerLineSchema = z.object({
  text: z.string().trim().min(1).max(400).refine(
    isAllowedCallerDialogue,
    'Caller dialogue must not contain actionable addresses or numeric identifiers',
  ),
  endConversation: z.boolean(),
}).strict();
export type CallerLine = z.infer<typeof callerLineSchema>;

export type CallerAgentTurn = {
  speaker: 'REMOTE_PARTICIPANT' | 'PROTECTED_USER';
  text: string;
};

export type CallerAgent = {
  generateReply(params: {
    scenarioId: string;
    history: CallerAgentTurn[];
    turnNumber: number;
    signal?: AbortSignal;
  }): Promise<CallerLine>;
};

export function createCallerAgent(params: {
  apiKey?: string;
  modelId?: string;
  provider?: GeminiProviderKind;
  vertexProject?: string;
  vertexLocation?: string;
  vertexModelId?: string;
  fallbackProvider?: GeminiProviderKind | 'none';
}): CallerAgent {
  const apiKey = params.apiKey?.trim() || undefined;
  const modelId = params.modelId ?? 'gemini-3.5-flash-lite';
  const provider: GeminiProviderKind = params.provider ?? 'gemini';
  const vertexProject = params.vertexProject?.trim() || undefined;
  const vertexLocation = params.vertexLocation?.trim() || 'global';
  const vertexModelId = params.vertexModelId?.trim() || modelId;

  const isConfigured = (k: GeminiProviderKind) => (k === 'gemini' ? !!apiKey : !!vertexProject);
  let fallbackProvider: GeminiProviderKind | undefined;
  if (params.fallbackProvider !== 'none') {
    if (params.fallbackProvider && params.fallbackProvider !== provider) {
      fallbackProvider = isConfigured(params.fallbackProvider) ? params.fallbackProvider : undefined;
    } else {
      const other: GeminiProviderKind = provider === 'gemini' ? 'vertex' : 'gemini';
      fallbackProvider = isConfigured(other) ? other : undefined;
    }
  }

  let vertexAuth: GoogleAuth | undefined;
  if (provider === 'vertex' && vertexProject) {
    vertexAuth = new GoogleAuth({
      scopes: ['https://www.googleapis.com/auth/cloud-platform'],
    });
    void vertexAuth.getAccessToken().catch(() => {});
  }

  async function callModel(
    kind: GeminiProviderKind,
    bodyStr: string,
    signal: AbortSignal,
  ): Promise<Response> {
    signal.throwIfAborted();
    if (kind === 'vertex') {
      if (!vertexProject) throw new Error('Vertex AI GOOGLE_CLOUD_PROJECT missing');
      vertexAuth ??= new GoogleAuth({
        scopes: ['https://www.googleapis.com/auth/cloud-platform'],
      });
      const client = await vertexAuth.getClient();
      const tokenRes = await client.getAccessToken();
      const token = typeof tokenRes === 'string' ? tokenRes : tokenRes?.token;
      signal.throwIfAborted();
      if (!token) throw new Error('Vertex AI access token unavailable');
      const host =
        vertexLocation === 'global'
          ? 'aiplatform.googleapis.com'
          : `${vertexLocation}-aiplatform.googleapis.com`;
      const url = `https://${host}/v1/projects/${encodeURIComponent(vertexProject)}/locations/${encodeURIComponent(vertexLocation)}/publishers/google/models/${encodeURIComponent(vertexModelId)}:generateContent`;
      return fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: bodyStr,
        signal,
      });
    }
    if (!apiKey) throw new Error('GEMINI_API_KEY missing');
    return fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelId)}:generateContent`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: bodyStr,
        signal,
      },
    );
  }

  return {
    async generateReply({ scenarioId, history, turnNumber, signal }) {
      const mergedSignal = signal
        ? AbortSignal.any([signal, AbortSignal.timeout(10_000)])
        : AbortSignal.timeout(10_000);
      if (!Number.isSafeInteger(turnNumber) || turnNumber < 1 || turnNumber > MAX_CALLER_TURNS)
        throw new Error('Invalid caller turn');
      const dialogue =
        history.length > 0
          ? history
              .map((h) => `${h.speaker === 'REMOTE_PARTICIPANT' ? 'Người gọi' : 'Người nghe'}: ${h.text}`)
              .join('\n')
          : 'Người nghe vừa bắt máy.';
      const bodyStr = JSON.stringify({
        systemInstruction: {
          parts: [{ text: buildCallerSystemPrompt(scenarioId, turnNumber) }],
        },
        contents: [
          {
            role: 'user',
            parts: [{ text: `Lịch sử cuộc gọi:\n${dialogue}\n\nHãy nói câu tiếp theo của Người gọi:` }],
          },
        ],
        generationConfig: {
          temperature: 0.7,
          maxOutputTokens: 256,
          responseMimeType: 'application/json',
          responseSchema: {
            type: 'OBJECT',
            properties: { text: { type: 'STRING' }, endConversation: { type: 'BOOLEAN' } },
            required: ['text', 'endConversation'],
          },
          thinkingConfig: { thinkingLevel: 'minimal' },
        },
      });

      let resp: Response | undefined;
      try {
        resp = await callModel(provider, bodyStr, mergedSignal);
      } catch {
        resp = undefined;
      }
      if ((!resp || !resp.ok) && fallbackProvider && !mergedSignal.aborted) {
        resp = await callModel(fallbackProvider, bodyStr, mergedSignal);
      }
      if (!resp || !resp.ok) {
        throw new Error(`caller_agent_unavailable_${resp?.status ?? 'network'}`);
      }
      const json: any = await resp.json();
      mergedSignal.throwIfAborted();
      const finishReason = json?.candidates?.[0]?.finishReason;
      if (finishReason !== 'STOP') {
        throw new Error(`caller_agent_incomplete_${String(finishReason ?? 'unknown')}`);
      }
      const raw =
        json?.candidates?.[0]?.content?.parts
          ?.filter((p: any) => !p?.thought)
          .map((p: any) => p.text ?? '')
          .join('')
          .trim() ?? '';
      if (!raw) throw new Error('caller_agent_empty');
      let parsed: unknown;
      try {
        parsed = JSON.parse(raw);
      } catch {
        throw new Error('caller_agent_invalid_json');
      }
      const lineResult = callerLineSchema.safeParse(parsed);
      if (!lineResult.success) {
        throw new Error('caller_agent_dialogue_rejected');
      }
      const line = lineResult.data;
      return { ...line, endConversation: line.endConversation || turnNumber === MAX_CALLER_TURNS };
    },
  };
}
