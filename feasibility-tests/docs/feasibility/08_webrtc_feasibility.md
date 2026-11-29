# 08 — Phase 6: WebRTC, Consent Control Plane & Eyes-Free Intervention Feasibility

**Date:** 2026-11-29  
**Spike Server & Test Page:** `benchmarks/webrtc/server.ts` (`npm run bench:webrtc` → `http://localhost:3400`)  
**Raw Artifact:** `reports/feasibility/raw/webrtc_spike.json`

---

## 1. Automated Control-Plane & Scoped JWT Verification (`6 / 6 PASSED`)

Even before connecting two physical phones over LiveKit Cloud, `benchmarks/webrtc/server.ts` implements and verifies the complete `SU01` two-party consent state machine and cryptographic LiveKit `AccessToken` grant boundaries (`webrtc_spike.json`):

| Requirement (§11) | Automated Verification Result | Technical Proof |
|---|---|---|
| Pre-consent AI processing blocked | **PASS (`preConsentWorkerBlocked: true`)** | `issueAuthorizedWorkerToken()` returns `null` in `CALL_READY` and `CONSENT_PENDING`. |
| Single-party opt-in insufficient | **PASS (`singlePartyWorkerBlocked: true`)** | Worker token remains `null` when only `PROTECTED_USER` grants consent. |
| Two-party opt-in activates subscribe-only worker | **PASS (`twoPartyWorkerTokenIssued: true`)** | Issued only when both `PROTECTED_USER` and `REMOTE_PARTICIPANT` equal `GRANTED`. |
| Warning audio cannot be published into remote call by worker | **PASS (`workerJwtEnforcesSubscribeOnlyNoPublish: true`)** | Decoded JWT payload enforces `video: { roomJoin: true, canSubscribe: true, canPublish: false, canPublishData: false }`. |
| Consent refusal preserves ordinary calling (`CALL_ONLY`) | **PASS (`consentRefusalTransitionsToCallOnly: true`)** | Participant tokens remain valid while `aiAudioIngressOpen` stays `false`. |
| Mid-call consent withdrawal stops AI & invalidates late output | **PASS (`consentWithdrawalIncrementsEpochAndClosesIngress: true`)** | Atomically increments `consentEpoch`, flips `aiAudioIngressOpen=false`, and blocks worker token renewal. |

---

## 2. Local Audio Isolation & Browser/OS Platform Constraints

In `benchmarks/webrtc/server.ts`, warning earcons (`cue_warning.wav`) and spoken Vietnamese alerts (`voice_alert_critical_vi.wav`) are played via local `HTMLAudioElement` / `AudioContext` on the `PROTECTED_USER` browser client **only**:
- **Zero Digital Track Leakage:** The local cue player outputs directly to the OS audio sink (`audioCtx.destination`) and is **never** attached to `RTCPeerConnection.addTrack()` or mixed into the `getUserMedia` microphone stream.
- **Known Physical & Browser Constraints Documented Honestly:**
  1. **Acoustic Crosstalk on Speakerphone:** While digital WebRTC track leakage is zero, if the Protected User uses **Speakerphone** at high volume without Echo Cancellation (AEC) suppressing local playback, the phone microphone may acoustically pick up faint chime bleed. **Headphones (wired/Bluetooth) or Earpiece** eliminate or minimize acoustic bleed.
  2. **Mobile Browser Autoplay Gate:** iOS Safari and Android Chrome block unsolicited audio playback from WebSocket events unless an `AudioContext` / media element was unlocked during a direct user tap. Our spike unlocks `AudioContext` inside the **"Join Ordinary Call"** click handler.
  3. **Unsupported Haptics on iOS Safari:** `navigator.vibrate()` works on Android Chrome but is **not supported on iOS WebKit/Safari**. Visual + local audio cues must carry the eyes-free burden on iOS.

---

## 3. Human Physical Device & Audio-Route Test Protocol (Currently `UNVALIDATED`)

Per §11 ("Do not claim a device or audio route passed if it has not been physically tested"), all physical device routes are recorded as `UNVALIDATED_REQUIRES_HUMAN_DEVICE_TEST` until you run the 5-minute manual check below:

### Setup Steps
1. Configure `LIVEKIT_URL`, `LIVEKIT_API_KEY`, and `LIVEKIT_API_SECRET` in `c:\LEARNING\Momo\.env` (free LiveKit Cloud Build tier, $0).
2. Start the spike server:
   ```powershell
   npm run bench:webrtc
   ```
3. Expose port `3400` over HTTPS for mobile microphone access (e.g., via `ngrok http 3400` or LAN port-forwarding on localhost).
4. Open the URL on **Device A (Phone — Role: `PROTECTED_USER`)** and **Device B (Laptop/Second Phone — Role: `REMOTE_PARTICIPANT`)**.

### Checklist to Execute Across Earpiece, Speakerphone, and Headphones
1. Tap **Join Ordinary Call** on both devices → verify clear two-way voice before any AI consent.
2. On Device B, tap **Continue Without AI (Decline)** → verify status becomes `CALL_ONLY` and two-way voice continues uninterrupted.
3. Rejoin and tap **Allow Protection** on both devices → verify status becomes `PROTECTION_ACTIVE`.
4. Hold Device A to ear (screen out of view) and trigger **Test Local CRITICAL Spoken Alert** → verify:
   - Protected User clearly hears the Vietnamese spoken warning on **Earpiece**, **Speakerphone**, and **Headphones**.
   - Remote Participant on Device B hears **nothing** on Earpiece/Headphones (check acoustic bleed on Speakerphone).
5. Tap **Withdraw Protection Mid-Call** on Device B → verify status flips to `CALL_ONLY` and epoch increments.
6. Tap **End Actual Call** on Device A → verify WebRTC session disconnects immediately.
