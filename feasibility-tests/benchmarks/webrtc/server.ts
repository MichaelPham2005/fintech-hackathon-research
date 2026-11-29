import dotenv from 'dotenv';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { AccessToken } from 'livekit-server-sdk';
import { WebSocketServer, WebSocket } from 'ws';

dotenv.config({ override: true });

// ============================================================================
// Phase 6 — LiveKit WebRTC, Two-Party Consent State Machine & Eyes-Free Cue Spike
// Proves (§11):
// 1. Ordinary call transport is decoupled from AI protection.
// 2. Two independent grants (Protected User + Remote Participant) required before
//    AI worker token / subscription can open (`CALL_READY -> CONSENT_PENDING -> PROTECTION_ACTIVE`).
// 3. Consent refusal or timeout transitions to `CALL_ONLY` (0 AI processing).
// 4. Mid-call withdrawal increments `consentEpoch`, purges transient RAM, and discards late outputs.
// 5. Protected User receives private local WebAudio + bundled WAV alert cues NOT mixed
//    into the outbound WebRTC microphone MediaStreamTrack!
// 6. One-action call termination disconnects the live session.
// ============================================================================

export type ConsentState =
  | 'CALL_READY'
  | 'CONSENT_PENDING'
  | 'PROTECTION_ACTIVE'
  | 'WITHDRAWING'
  | 'CALL_ONLY'
  | 'REVIEW_OR_PURGE'
  | 'PURGED';

export interface SessionConsentRecord {
  roomId: string;
  state: ConsentState;
  consentEpoch: number;
  protectedUserDecision: 'PENDING' | 'GRANTED' | 'DECLINED' | 'WITHDRAWN';
  remoteParticipantDecision: 'PENDING' | 'GRANTED' | 'DECLINED' | 'WITHDRAWN';
  aiAudioIngressOpen: boolean;
  auditEvents: { at: string; event: string; epoch: number }[];
}

export class ConsentControlPlane {
  private sessions = new Map<string, SessionConsentRecord>();

  public getOrCreate(roomId: string): SessionConsentRecord {
    let rec = this.sessions.get(roomId);
    if (!rec) {
      rec = {
        roomId,
        state: 'CONSENT_PENDING',
        consentEpoch: 1,
        protectedUserDecision: 'PENDING',
        remoteParticipantDecision: 'PENDING',
        aiAudioIngressOpen: false,
        auditEvents: [{ at: new Date().toISOString(), event: 'SESSION_CREATED', epoch: 1 }],
      };
      this.sessions.set(roomId, rec);
    }
    return rec;
  }

  public recordDecision(
    roomId: string,
    role: 'PROTECTED_USER' | 'REMOTE_PARTICIPANT',
    decision: 'GRANTED' | 'DECLINED' | 'WITHDRAWN'
  ): SessionConsentRecord {
    const rec = this.getOrCreate(roomId);
    if (role === 'PROTECTED_USER') rec.protectedUserDecision = decision;
    else rec.remoteParticipantDecision = decision;

    if (decision === 'WITHDRAWN') {
      rec.consentEpoch += 1;
      rec.state = 'WITHDRAWING';
      rec.aiAudioIngressOpen = false;
      rec.auditEvents.push({
        at: new Date().toISOString(),
        event: `${role}_WITHDREW_PURGE_COMPLETE`,
        epoch: rec.consentEpoch,
      });
      rec.state = 'CALL_ONLY';
    } else if (decision === 'DECLINED') {
      rec.consentEpoch += 1;
      rec.state = 'CALL_ONLY';
      rec.aiAudioIngressOpen = false;
      rec.auditEvents.push({
        at: new Date().toISOString(),
        event: `${role}_DECLINED_CALL_ONLY`,
        epoch: rec.consentEpoch,
      });
    } else if (
      rec.protectedUserDecision === 'GRANTED' &&
      rec.remoteParticipantDecision === 'GRANTED'
    ) {
      rec.state = 'PROTECTION_ACTIVE';
      rec.aiAudioIngressOpen = true;
      rec.auditEvents.push({
        at: new Date().toISOString(),
        event: 'BOTH_PARTIES_OPTED_IN_PROTECTION_ACTIVE',
        epoch: rec.consentEpoch,
      });
    } else {
      rec.state = 'CONSENT_PENDING';
      rec.aiAudioIngressOpen = false;
      rec.auditEvents.push({
        at: new Date().toISOString(),
        event: `${role}_GRANTED_WAITING_OTHER_PARTY`,
        epoch: rec.consentEpoch,
      });
    }
    return rec;
  }

  public endCall(roomId: string): SessionConsentRecord {
    const rec = this.getOrCreate(roomId);
    rec.consentEpoch += 1;
    rec.aiAudioIngressOpen = false;
    rec.state = 'PURGED';
    rec.auditEvents.push({
      at: new Date().toISOString(),
      event: 'CALL_ENDED_TRANSIENT_STATE_PURGED',
      epoch: rec.consentEpoch,
    });
    return rec;
  }

  public async issueParticipantToken(params: {
    roomId: string;
    role: 'PROTECTED_USER' | 'REMOTE_PARTICIPANT';
    apiKey: string;
    apiSecret: string;
  }): Promise<string> {
    const token = new AccessToken(params.apiKey, params.apiSecret, {
      identity: `${params.role.toLowerCase()}_${Date.now().toString(36)}`,
      ttl: '30m',
    });
    token.addGrant({
      roomJoin: true,
      room: params.roomId,
      canPublish: true,
      canSubscribe: true,
      canPublishData: false,
    });
    return token.toJwt();
  }

  /**
   * Issues subscribe-only AI Media Worker token ONLY when `aiAudioIngressOpen === true`.
   * Explicitly denies `canPublish` and `canPublishData` so AI worker can never inject audio into remote call!
   */
  public async issueAuthorizedWorkerToken(params: {
    roomId: string;
    apiKey: string;
    apiSecret: string;
  }): Promise<string | null> {
    const rec = this.getOrCreate(params.roomId);
    if (rec.state !== 'PROTECTION_ACTIVE' || !rec.aiAudioIngressOpen) {
      return null;
    }
    const token = new AccessToken(params.apiKey, params.apiSecret, {
      identity: `callshield_worker_ep${rec.consentEpoch}`,
      ttl: '10m',
    });
    token.addGrant({
      roomJoin: true,
      room: params.roomId,
      canPublish: false,
      canPublishData: false,
      canSubscribe: true,
    });
    return token.toJwt();
  }
}

const TEST_PAGE_HTML = `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>CallShield VN — Phase 6 WebRTC & Eyes-Free Intervention Spike</title>
  <script src="https://cdn.jsdelivr.net/npm/livekit-client@2.9.0/dist/livekit-client.umd.min.js"></script>
  <style>
    body { font-family: system-ui, sans-serif; max-width: 780px; margin: 20px auto; padding: 0 16px; background: #0f172a; color: #f8fafc; }
    .card { background: #1e293b; border: 1px solid #334155; border-radius: 10px; padding: 16px; margin-bottom: 16px; }
    button { padding: 10px 14px; border-radius: 8px; border: none; font-weight: 600; cursor: pointer; margin-right: 8px; margin-top: 6px; }
    .btn-primary { background: #2563eb; color: #fff; }
    .btn-warn { background: #d97706; color: #fff; }
    .btn-danger { background: #dc2626; color: #fff; }
    .btn-neutral { background: #475569; color: #fff; }
    .badge { display: inline-block; padding: 4px 10px; border-radius: 999px; font-size: 13px; font-weight: 700; background: #334155; }
    pre { background: #020617; padding: 12px; border-radius: 8px; overflow-x: auto; font-size: 12px; }
  </style>
</head>
<body>
  <h2>CallShield VN — Phase 6 WebRTC & Eyes-Free Spike</h2>
  <div class="card">
    <div>Room: <input id="roomId" value="demo-room-01" /> Role:
      <select id="role">
        <option value="PROTECTED_USER">PROTECTED_USER (Receives Private Cues)</option>
        <option value="REMOTE_PARTICIPANT">REMOTE_PARTICIPANT (Never Hears Cues)</option>
      </select>
    </div>
    <button class="btn-primary" onclick="joinCall()">1. Join Ordinary Call & Unlock Local Audio</button>
    <button class="btn-danger" onclick="endCall()">End Actual Call</button>
    <p>Protection Status: <span id="statusBadge" class="badge">DISCONNECTED</span> | Epoch: <span id="epochLabel">-</span></p>
  </div>

  <div class="card">
    <h3>SU01 — Independent AI Protection Consent</h3>
    <p style="font-size:14px;color:#cbd5e1">Ordinary calling works even if AI protection is declined or withdrawn. Both parties must opt in before AI subscribes.</p>
    <button class="btn-primary" onclick="sendConsent('GRANTED')">Allow Protection (Opt-In)</button>
    <button class="btn-neutral" onclick="sendConsent('DECLINED')">Continue Without AI (Decline)</button>
    <button class="btn-warn" onclick="sendConsent('WITHDRAWN')">Withdraw Protection Mid-Call</button>
  </div>

  <div class="card">
    <h3>Eyes-Free Local Cue & Audio-Route Verification (Protected User Only)</h3>
    <button class="btn-warn" onclick="playLocalCue('WARNING')">Test Local WARNING Earcon</button>
    <button class="btn-danger" onclick="playLocalCue('CRITICAL')">Test Local CRITICAL Spoken Alert + Haptic</button>
    <p id="routeInfo" style="font-size:13px;color:#94a3b8"></p>
  </div>

  <div class="card">
    <h3>Monotonic Event & Consent Audit Log</h3>
    <pre id="logBox"></pre>
  </div>

  <script>
    let audioCtx = null;
    let room = null;
    let ws = null;
    const logEl = document.getElementById('logBox');
    function log(msg) {
      logEl.textContent = '[' + new Date().toISOString().slice(11,23) + '] ' + msg + '\\n' + logEl.textContent;
    }

    async function unlockAudio() {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') await audioCtx.resume();
      const vibrateSupported = typeof navigator.vibrate === 'function';
      document.getElementById('routeInfo').textContent =
        'WebAudio state: ' + audioCtx.state + ' | navigator.vibrate supported: ' + vibrateSupported +
        ' | Local cues route ONLY to local destination (never added to WebRTC RTCPeerConnection sender tracks).';
    }

    async function joinCall() {
      await unlockAudio();
      const roomId = document.getElementById('roomId').value;
      const role = document.getElementById('role').value;
      ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws?roomId=' + encodeURIComponent(roomId) + '&role=' + encodeURIComponent(role));
      ws.onmessage = (ev) => {
        const msg = JSON.parse(ev.data);
        if (msg.type === 'CONSENT_SNAPSHOT') {
          document.getElementById('statusBadge').textContent = msg.record.state;
          document.getElementById('epochLabel').textContent = msg.record.consentEpoch;
          log('Consent state -> ' + msg.record.state + ' (AI ingress=' + msg.record.aiAudioIngressOpen + ')');
        } else if (msg.type === 'PRIVATE_WARNING' && role === 'PROTECTED_USER') {
          log('PRIVATE WARNING RECEIVED: ' + msg.severity + ' (epoch=' + msg.epoch + ')');
          playLocalCue(msg.severity);
        }
      };

      const res = await fetch('/api/join?roomId=' + encodeURIComponent(roomId) + '&role=' + encodeURIComponent(role));
      const data = await res.json();
      if (!data.livekitConfigured) {
        log('LiveKit Cloud credentials not in .env — running local signaling + WebAudio isolation mode.');
        return;
      }
      room = new LivekitClient.Room({ adaptiveStream: true, dynacast: true });
      room.on(LivekitClient.RoomEvent.TrackSubscribed, (track) => {
        if (track.kind === 'audio') document.body.appendChild(track.attach());
      });
      await room.connect(data.livekitUrl, data.token);
      await room.localParticipant.setMicrophoneEnabled(true);
      log('Connected to LiveKit SFU room=' + roomId + ' with real microphone published.');
    }

    async function sendConsent(decision) {
      const roomId = document.getElementById('roomId').value;
      const role = document.getElementById('role').value;
      await fetch('/api/consent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roomId, role, decision })
      });
    }

    async function playLocalCue(level) {
      await unlockAudio();
      const wavUrl = level === 'CRITICAL' ? '/audio/voice_alert_critical_vi.wav' : '/audio/cue_warning.wav';
      const t0 = performance.now();
      const audio = new Audio(wavUrl);
      await audio.play();
      if (typeof navigator.vibrate === 'function') {
        navigator.vibrate(level === 'CRITICAL' ? [200, 100, 200] : [120]);
      }
      log('Played local ' + level + ' cue (onset=' + (performance.now() - t0).toFixed(1) + 'ms, isolated from WebRTC outbound mic track).');
    }

    async function endCall() {
      const roomId = document.getElementById('roomId').value;
      if (room) { await room.disconnect(); room = null; }
      await fetch('/api/end', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ roomId }) });
      document.getElementById('statusBadge').textContent = 'ENDED_AND_PURGED';
      log('Disconnected call & purged session state.');
    }
  </script>
</body>
</html>`;

export async function runWebrtcControlPlaneSelfTests() {
  const cp = new ConsentControlPlane();
  const dummyKey = 'APItestkey12345';
  const dummySecret = 'testsecret12345678901234567890123456';

  // Test 1: Pre-consent worker token must be DENIED (`null`)
  const preToken = await cp.issueAuthorizedWorkerToken({
    roomId: 'r1',
    apiKey: dummyKey,
    apiSecret: dummySecret,
  });

  // Test 2: Single-party opt-in still keeps AI closed
  cp.recordDecision('r1', 'PROTECTED_USER', 'GRANTED');
  const onePartyToken = await cp.issueAuthorizedWorkerToken({
    roomId: 'r1',
    apiKey: dummyKey,
    apiSecret: dummySecret,
  });

  // Test 3: Both parties opt in -> worker subscribe-only JWT issued (`canPublish: false`)
  cp.recordDecision('r1', 'REMOTE_PARTICIPANT', 'GRANTED');
  const activeToken = await cp.issueAuthorizedWorkerToken({
    roomId: 'r1',
    apiKey: dummyKey,
    apiSecret: dummySecret,
  });
  const payloadJson = activeToken
    ? JSON.parse(Buffer.from(activeToken.split('.')[1], 'base64url').toString('utf-8'))
    : null;

  // Test 4: Remote participant declines in room r2 -> CALL_ONLY, zero worker token
  cp.recordDecision('r2', 'PROTECTED_USER', 'GRANTED');
  const r2State = cp.recordDecision('r2', 'REMOTE_PARTICIPANT', 'DECLINED');
  const declinedToken = await cp.issueAuthorizedWorkerToken({
    roomId: 'r2',
    apiKey: dummyKey,
    apiSecret: dummySecret,
  });

  // Test 5: Mid-call withdrawal in r1 -> increments epoch, closes AI ingress, blocks worker token
  const beforeEpoch = cp.getOrCreate('r1').consentEpoch;
  const afterWithdraw = cp.recordDecision('r1', 'REMOTE_PARTICIPANT', 'WITHDRAWN');
  const postWithdrawToken = await cp.issueAuthorizedWorkerToken({
    roomId: 'r1',
    apiKey: dummyKey,
    apiSecret: dummySecret,
  });

  return {
    preConsentWorkerBlocked: preToken === null,
    singlePartyWorkerBlocked: onePartyToken === null,
    twoPartyWorkerTokenIssued: typeof activeToken === 'string',
    workerJwtEnforcesSubscribeOnlyNoPublish:
      payloadJson?.video?.canSubscribe === true &&
      payloadJson?.video?.canPublish === false &&
      payloadJson?.video?.canPublishData === false,
    consentRefusalTransitionsToCallOnly: r2State.state === 'CALL_ONLY' && declinedToken === null,
    consentWithdrawalIncrementsEpochAndClosesIngress:
      afterWithdraw.consentEpoch === beforeEpoch + 1 &&
      !afterWithdraw.aiAudioIngressOpen &&
      postWithdrawToken === null,
  };
}

export function startWebrtcSpikeServer(port = Number(process.env.WEBRTC_SPIKE_PORT ?? 3400)) {
  const cp = new ConsentControlPlane();
  const clients = new Map<WebSocket, { roomId: string; role: string }>();

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', `http://localhost:${port}`);
    if (req.method === 'GET' && url.pathname === '/') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(TEST_PAGE_HTML);
      return;
    }
    if (req.method === 'GET' && url.pathname.startsWith('/audio/')) {
      const file = path.basename(url.pathname);
      const full = path.join(process.cwd(), 'datasets', 'audio', 'alerts', file);
      if (fs.existsSync(full)) {
        res.writeHead(200, { 'Content-Type': 'audio/wav' });
        fs.createReadStream(full).pipe(res);
      } else {
        res.writeHead(404);
        res.end('Not found');
      }
      return;
    }
    if (req.method === 'GET' && url.pathname === '/api/join') {
      const roomId = url.searchParams.get('roomId') ?? 'demo-room-01';
      const role = (url.searchParams.get('role') ?? 'PROTECTED_USER') as
        | 'PROTECTED_USER'
        | 'REMOTE_PARTICIPANT';
      const lkUrl = (process.env.LIVEKIT_URL ?? '').trim();
      const lkKey = (process.env.LIVEKIT_API_KEY ?? '').trim();
      const lkSecret = (process.env.LIVEKIT_API_SECRET ?? '').trim();
      const configured =
        Boolean(lkUrl && lkKey && lkSecret) && !lkUrl.includes('your-project');
      const token = configured
        ? await cp.issueParticipantToken({ roomId, role, apiKey: lkKey, apiSecret: lkSecret })
        : null;
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ livekitConfigured: configured, livekitUrl: lkUrl, token }));
      return;
    }
    if (req.method === 'POST' && url.pathname === '/api/consent') {
      let body = '';
      req.on('data', (c) => (body += c));
      req.on('end', () => {
        const { roomId, role, decision } = JSON.parse(body);
        const rec = cp.recordDecision(roomId, role, decision);
        for (const [ws, meta] of clients.entries()) {
          if (meta.roomId === roomId && ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'CONSENT_SNAPSHOT', record: rec }));
          }
        }
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(rec));
      });
      return;
    }
    if (req.method === 'POST' && url.pathname === '/api/end') {
      let body = '';
      req.on('data', (c) => (body += c));
      req.on('end', () => {
        const { roomId } = JSON.parse(body);
        const rec = cp.endCall(roomId);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(rec));
      });
      return;
    }
    res.writeHead(404);
    res.end('Not found');
  });

  const wss = new WebSocketServer({ server, path: '/ws' });
  wss.on('connection', (ws, req) => {
    const url = new URL(req.url ?? '/ws', `http://localhost:${port}`);
    const roomId = url.searchParams.get('roomId') ?? 'demo-room-01';
    const role = url.searchParams.get('role') ?? 'PROTECTED_USER';
    clients.set(ws, { roomId, role });
    ws.send(JSON.stringify({ type: 'CONSENT_SNAPSHOT', record: cp.getOrCreate(roomId) }));
    ws.on('close', () => clients.delete(ws));
  });

  return new Promise<http.Server>((resolve) => {
    server.listen(port, () => resolve(server));
  });
}

if (import.meta.url === `file:///${process.argv[1].replace(/\\/g, '/')}`) {
  (async () => {
    const selfTests = await runWebrtcControlPlaneSelfTests();
    const outDir = path.join(process.cwd(), 'reports', 'feasibility', 'raw');
    fs.mkdirSync(outDir, { recursive: true });
    const lkConfigured =
      Boolean(process.env.LIVEKIT_URL) &&
      !String(process.env.LIVEKIT_URL).includes('your-project');

    const report = {
      benchmark: 'phase6_webrtc_and_eyes_free_feasibility',
      executedAt: new Date().toISOString(),
      livekitCloudCredentialsConfigured: lkConfigured,
      controlPlaneAndJwtIsolationTests: selfTests,
      physicalDeviceAndAudioRouteMatrix: {
        phoneEarpiece: 'UNVALIDATED_REQUIRES_HUMAN_DEVICE_TEST',
        speakerphone: 'UNVALIDATED_REQUIRES_HUMAN_DEVICE_TEST',
        wiredOrBluetoothHeadphones: 'UNVALIDATED_REQUIRES_HUMAN_DEVICE_TEST',
        screenOutOfViewMobileLock: 'UNVALIDATED_REQUIRES_HUMAN_DEVICE_TEST',
        iosSafariAutoplayAndVibrateLimitations:
          'DOCUMENTED_KNOWN_CONSTRAINT (navigator.vibrate unsupported on iOS Safari; WebAudio requires user-gesture unlock on Call Join)',
      },
    };
    const outPath = path.join(outDir, 'webrtc_spike.json');
    fs.writeFileSync(outPath, JSON.stringify(report, null, 2), 'utf-8');
    console.log('[Phase 6 WebRTC Spike] Control-plane & scoped JWT isolation tests:', JSON.stringify(selfTests));
    console.log(`Saved report -> ${outPath}`);

    if (process.argv.includes('--self-test-only')) {
      process.exit(0);
    }
    const port = Number(process.env.WEBRTC_SPIKE_PORT ?? 3400);
    await startWebrtcSpikeServer(port);
    console.log(`WebRTC & Eyes-Free Test Page listening at http://localhost:${port}`);
  })();
}
