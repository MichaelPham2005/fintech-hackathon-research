import { GoogleAuth } from 'google-auth-library';

export type GoogleTts = (
  text: string,
  options?: { voiceName?: string; signal?: AbortSignal },
) => Promise<{ audioBase64: string; mimeType: 'audio/mpeg' }>;

/** Synthesizes short Vietnamese spoken replies using Google Cloud Text-to-Speech. */
export function createGoogleTts(project: string): GoogleTts {
  if (!project.trim()) throw new Error('GOOGLE_CLOUD_PROJECT missing');
  const auth = new GoogleAuth({
    scopes: ['https://www.googleapis.com/auth/cloud-platform'],
  });
  void auth.getAccessToken().catch(() => {});
  return async (text, options) => {
    const signal = options?.signal
      ? AbortSignal.any([options.signal, AbortSignal.timeout(12_000)])
      : AbortSignal.timeout(12_000);
    signal.throwIfAborted();
    const client = await auth.getClient();
    const tokenRes = await client.getAccessToken();
    const token = typeof tokenRes === 'string' ? tokenRes : tokenRes?.token;
    signal.throwIfAborted();
    if (!token) throw new Error('tts_auth_unavailable');

    const response = await fetch('https://texttospeech.googleapis.com/v1/text:synthesize', {
      method: 'POST',
      signal,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        'x-goog-user-project': project,
      },
      body: JSON.stringify({
        input: { text },
        voice: {
          languageCode: 'vi-VN',
          name: options?.voiceName ?? 'vi-VN-Wavenet-D',
        },
        audioConfig: {
          audioEncoding: 'MP3',
          speakingRate: 1.04,
        },
      }),
    });
    if (!response.ok) {
      throw new Error(`tts_unavailable_${response.status}`);
    }
    const json = (await response.json()) as { audioContent?: string };
    signal.throwIfAborted();
    if (!json.audioContent) throw new Error('tts_empty_audio');
    return { audioBase64: json.audioContent, mimeType: 'audio/mpeg' };
  };
}
