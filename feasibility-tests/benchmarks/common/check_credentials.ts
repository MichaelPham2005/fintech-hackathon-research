import dotenv from 'dotenv';
import fs from 'node:fs';
import path from 'node:path';
import { AccessToken } from 'livekit-server-sdk';

dotenv.config({ override: true });

export interface CredentialCheckReport {
  checkedAt: string;
  gemini: {
    configured: boolean;
    keyLength: number;
    accountTierDeclaration: string;
    valid: boolean;
    httpStatus: number | null;
    errorCode: string | null;
    discoveredFlashModels: {
      id: string;
      displayName: string;
      supportsThinking: boolean;
      methods: string[];
    }[];
  };
  googleSttV2: {
    projectConfigured: boolean;
    adcFilePresent: boolean;
    explicitCredsPathPresent: boolean;
    location: string;
    readyForLiveStreaming: boolean;
    blockerReason: string | null;
  };
  deepgram: {
    configured: boolean;
  };
  livekit: {
    configured: boolean;
    urlConfigured: boolean;
    jwtSigningSelfTestPassed: boolean;
    readyForCloudSpike: boolean;
  };
}

export async function runCredentialAudit(): Promise<CredentialCheckReport> {
  const geminiKey = (process.env.GEMINI_API_KEY ?? '').trim();
  const isPlaceholder =
    !geminiKey ||
    geminiKey === 'your_google_ai_studio_api_key_here' ||
    geminiKey.startsWith('your_');

  let geminiValid = false;
  let httpStatus: number | null = null;
  let errorCode: string | null = null;
  const discoveredFlashModels: CredentialCheckReport['gemini']['discoveredFlashModels'] = [];

  if (!isPlaceholder) {
    try {
      const resp = await fetch('https://generativelanguage.googleapis.com/v1beta/models', {
        headers: { 'x-goog-api-key': geminiKey },
      });
      httpStatus = resp.status;
      const body: any = await resp.json().catch(() => ({}));
      if (resp.ok && Array.isArray(body.models)) {
        geminiValid = true;
        for (const m of body.models) {
          const id = String(m.name ?? '').replace(/^models\//, '');
          if (/flash|live|transcribe/i.test(id)) {
            discoveredFlashModels.push({
              id,
              displayName: String(m.displayName ?? id),
              supportsThinking: Boolean(m.thinking),
              methods: Array.isArray(m.supportedGenerationMethods)
                ? m.supportedGenerationMethods
                : [],
            });
          }
        }
      } else {
        errorCode =
          body?.error?.details?.[0]?.reason ??
          body?.error?.status ??
          `HTTP_${resp.status}`;
      }
    } catch (err: any) {
      errorCode = `NETWORK_ERROR`;
    }
  } else {
    errorCode = 'MISSING_OR_PLACEHOLDER';
  }

  const gcpProject = (process.env.GOOGLE_CLOUD_PROJECT ?? process.env.GCLOUD_PROJECT ?? '').trim();
  const projectConfigured =
    Boolean(gcpProject) && !gcpProject.startsWith('your_');
  const appData = process.env.APPDATA ?? '';
  const adcDefaultPath = appData
    ? path.join(appData, 'gcloud', 'application_default_credentials.json')
    : '';
  const adcFilePresent = adcDefaultPath ? fs.existsSync(adcDefaultPath) : false;
  const explicitCreds = (process.env.GOOGLE_APPLICATION_CREDENTIALS ?? '').trim();
  const explicitCredsPathPresent = explicitCreds ? fs.existsSync(explicitCreds) : false;
  const sttReady = projectConfigured && (adcFilePresent || explicitCredsPathPresent);

  let sttBlocker: string | null = null;
  if (!projectConfigured && !adcFilePresent && !explicitCredsPathPresent) {
    sttBlocker = 'Missing GOOGLE_CLOUD_PROJECT and Google Cloud Application Default Credentials (ADC).';
  } else if (!projectConfigured) {
    sttBlocker = 'Missing GOOGLE_CLOUD_PROJECT in .env.';
  } else if (!adcFilePresent && !explicitCredsPathPresent) {
    sttBlocker = 'Missing ADC credentials (run `gcloud auth application-default login`).';
  }

  const lkUrl = (process.env.LIVEKIT_URL ?? '').trim();
  const lkKey = (process.env.LIVEKIT_API_KEY ?? '').trim();
  const lkSecret = (process.env.LIVEKIT_API_SECRET ?? '').trim();
  const lkConfigured =
    Boolean(lkUrl && lkKey && lkSecret) &&
    !lkUrl.includes('your-project') &&
    !lkKey.startsWith('your_');

  // Verify local JWT signing mechanics with ephemeral dummy keys without touching network
  let jwtSelfTest = false;
  try {
    const token = new AccessToken('APItestdummykey', 'testdummysecret12345678901234567890', {
      identity: 'worker-self-test',
      ttl: '1m',
    });
    token.addGrant({
      roomJoin: true,
      room: 'self-test',
      canPublish: false,
      canPublishData: false,
      canSubscribe: true,
    });
    const jwt = await token.toJwt();
    jwtSelfTest = typeof jwt === 'string' && jwt.split('.').length === 3;
  } catch {
    jwtSelfTest = false;
  }

  const dgKey = (process.env.DEEPGRAM_API_KEY ?? '').trim();

  return {
    checkedAt: new Date().toISOString(),
    gemini: {
      configured: !isPlaceholder,
      keyLength: isPlaceholder ? 0 : geminiKey.length,
      accountTierDeclaration: process.env.GEMINI_ACCOUNT_TIER ?? 'unpaid_synthetic_only',
      valid: geminiValid,
      httpStatus,
      errorCode,
      discoveredFlashModels,
    },
    googleSttV2: {
      projectConfigured,
      adcFilePresent,
      explicitCredsPathPresent,
      location: process.env.GOOGLE_CLOUD_STT_LOCATION ?? 'asia-southeast1',
      readyForLiveStreaming: sttReady,
      blockerReason: sttBlocker,
    },
    deepgram: {
      configured: Boolean(dgKey) && !dgKey.startsWith('your_'),
    },
    livekit: {
      configured: lkConfigured,
      urlConfigured: Boolean(lkUrl) && !lkUrl.includes('your-project'),
      jwtSigningSelfTestPassed: jwtSelfTest,
      readyForCloudSpike: lkConfigured,
    },
  };
}

if (process.argv[1] && import.meta.url === `file:///${process.argv[1].replace(/\\/g, '/')}`) {
  runCredentialAudit().then((report) => {
    const outDir = path.join(process.cwd(), 'reports', 'feasibility', 'raw');
    fs.mkdirSync(outDir, { recursive: true });
    const outPath = path.join(outDir, 'credential_audit.json');
    fs.writeFileSync(outPath, JSON.stringify(report, null, 2), 'utf-8');
    console.log('=== CallShield VN Credential Audit (No Secrets Printed) ===');
    console.log(`Gemini API Configured: ${report.gemini.configured} | Valid: ${report.gemini.valid} | Status: ${report.gemini.httpStatus ?? 'N/A'} (${report.gemini.errorCode ?? 'OK'})`);
    if (report.gemini.discoveredFlashModels.length > 0) {
      console.log(`Discovered Flash/Live Models (${report.gemini.discoveredFlashModels.length}):`);
      for (const m of report.gemini.discoveredFlashModels.slice(0, 12)) {
        console.log(`  - ${m.id} (thinking=${m.supportsThinking})`);
      }
    }
    console.log(`Google Cloud STT v2 Ready: ${report.googleSttV2.readyForLiveStreaming} (${report.googleSttV2.blockerReason ?? 'Ready'})`);
    console.log(`Deepgram STT-C Configured: ${report.deepgram.configured}`);
    console.log(`LiveKit Cloud Ready: ${report.livekit.readyForCloudSpike} (Local Scoped JWT Signing Self-Test: ${report.livekit.jwtSigningSelfTestPassed})`);
    console.log(`Saved redacted audit to: ${outPath}`);
  });
}
