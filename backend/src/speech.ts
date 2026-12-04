import { GoogleAuth } from 'google-auth-library';
import { z } from 'zod';

const responseSchema = z.object({
  results: z.array(z.object({
    alternatives: z.array(z.object({ transcript: z.string() })).optional(),
  })).optional(),
});

/** One bounded upload is a single synchronous STT operation; results are final. */
export function createGoogleTranscriber(project: string, transport?: {
  headers: (url: string) => Promise<Record<string, string>>;
  request: typeof fetch;
}) {
  const url = 'https://speech.googleapis.com/v2/projects/' + encodeURIComponent(project) +
    '/locations/global/recognizers/_:recognize';
  const auth = new GoogleAuth({ scopes: ['https://www.googleapis.com/auth/cloud-platform'] });
  return async (pcm: Buffer, consent: AbortSignal): Promise<string> => {
    const signal = AbortSignal.any([consent, AbortSignal.timeout(15_000)]);
    signal.throwIfAborted();
    if (!pcm.length || pcm.length > 640_000 || pcm.length % 2) throw new Error('invalid_audio');
    // ADC refresh can outlive a run. Release the audio request on revoke even
    // when the authentication library cannot cancel its own token refresh.
    let abortLookup!: () => void;
    const cancelled = new Promise<never>((_, reject) => {
      abortLookup = () => reject(signal.reason);
      signal.addEventListener('abort', abortLookup, { once: true });
    });
    let headers: Headers;
    try {
      headers = new Headers(await Promise.race([
        cancelled, transport ? transport.headers(url) : auth.getRequestHeaders(url),
      ]));
    } finally {
      signal.removeEventListener('abort', abortLookup);
    }
    headers.set('Content-Type', 'application/json');
    signal.throwIfAborted();
    const response = await (transport?.request ?? fetch)(url, {
      method: 'POST', signal, headers,
      body: JSON.stringify({
        config: {
          explicitDecodingConfig: { encoding: 'LINEAR16', sampleRateHertz: 16000, audioChannelCount: 1 },
          languageCodes: ['vi-VN'], model: 'long', features: { enableAutomaticPunctuation: true },
        },
        content: pcm.toString('base64'),
      }),
    });
    if (!response.ok) throw new Error('stt_unavailable');
    const data = responseSchema.parse(await response.json());
    signal.throwIfAborted();
    return (data.results ?? []).map(r => r.alternatives?.[0]?.transcript?.trim()).filter(Boolean).join(' ');
  };
}
