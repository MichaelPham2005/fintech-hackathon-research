# Bounded call and action guidance handoff

Implemented on 2026-12-03 on the existing `feat/agentic-protection-engine` checkout. The original proposal remains unchanged. No commits, pushes, deployment or live paid-provider requests were made.

## Resulting behavior

- Interactive callers receive an application-selected phase, retain the full conversation history and return strictly validated `text` and `endConversation` fields. Scam scenarios can reach a fictional messaging/link/payment request; benign/control scenarios retain their original goals. Firm refusal or independent verification can end the exercise early. The sixth audible caller turn is terminal regardless of the model's ending flag. The existing three-minute ceiling remains.
- Malformed, truncated, unexpected-field and unsafe address/numeric-identifier responses reject before TTS. Numeric/address screening is a defensive guard, not proof that arbitrary generated dialogue contains no personal information. Live dialogue quality still needs provider evaluation.
- Generated, cancelled and muted caller turns cannot establish an audible ending. A completed audible ending enters the existing normal finalization path: microphone capture is released, STT drains and final semantic evidence is flushed. The server retains an owner/controller-scoped completion receipt. Browser receipt retries use the same turn ID even when the completion snapshot arrives first; exhausted retries clean up through the existing stop path.
- The protection engine receives observed dialogue, never the simulator phase or intended risk outcome. Existing severity rules and approved knowledge content are unchanged.
- A shared selector presents external-action requests only when current, grounded, direct caller evidence belongs to the selected supported policy. It rejects user-originated, negated, reported, uncertain, retracted, stale and unrelated evidence. Notices appear in the phone warning/report, outer warning panel and detailed result. They describe requested actions and explicitly state that CallShield cannot read other apps or observe whether the user acted.
- Observation tone and warning chips follow policy-linked evidence rather than code-name regexes or unrelated observations.
- A collapsed result roadmap and concise landing updates distinguish current call analysis from planned user-shared content checks and conditional wallet/bank handoff. There is no pasted-message endpoint, OS-level inspection or partner integration in this change.

## Fresh verification

| Check | Result |
| --- | --- |
| Backend build and TypeScript | Passed |
| Backend complete suite | 165 passed |
| Frontend complete suite, two workers | 374 passed across 43 files |
| Cross-package contracts | 2 passed |
| Frontend TypeScript and production build | Passed |
| Frontend ESLint, zero warnings | Passed |
| Formatting of all changed frontend files | Passed |
| Generated wire/conversation synchronization | Passed |
| Independent read-only review | Two findings fixed and re-reviewed; no remaining important issues reported |
| Chromium desktop and 390px mobile | Passed with injected providers |

Browser regression: `node frontend/tests/bounded-call-browser.mjs`. It uses a frontend at `http://localhost:3105` configured with HTTP/WS backend URLs on port 4105, then starts its own injected backend. It exercises four audible turns, a grounded warning, automatic completion, released microphone tracks, retained reports after reload and the clearly labelled future roadmap. STT/caller/TTS are fixtures; this is not real speech/model quality or public-ingress acceptance. Screenshots are under `frontend/.cache/playwright/bounded-call/`.

The first sandboxed production build could not fetch Google Fonts. The production build passed with approved network access; no font configuration was changed.

The complete repository formatter reports five pre-existing, untouched files: `src/components/self-test/workspace/knowledge-panel.tsx`, `src/domain/self-test/knowledge.ts`, `src/domain/self-test/reducer.ts`, `src/infrastructure/self-test/event-validation.ts` and `tests/integration/investigation-contract.test.mjs`. Changed-file formatting passes. Verification logs are under `frontend/.cache/bounded-call/`.

## Baseline repairs made during verification

- The deployment knowledge copy had Windows CRLF while the canonical document used LF. Their parsed JSON and LF-normalized text were identical. The packaged bytes were aligned with the canonical file without changing knowledge, approvals or checksums inside it. `.gitattributes` now pins both copies and synchronized contracts to LF.
- The existing VAD test expected 30 silence frames although the detector already used 15 frames (600ms). The assertion now checks the existing boundary; detector behavior was not changed.
- A disconnect during asynchronous caller authorization could start the next clip before event recovery. Connection state is rechecked before generation and playback, retaining the original intent. The stale-start regression now waits for the existing bounded retries before asserting the final error.

## Remaining evaluation

Evaluate real Gemini replies for natural progression, early refusal, consistent fictional details and usable endings in all eight scenarios. No live-provider accuracy, latency or physical-device acceptance claim is added by this work. Rebuild and deploy explicitly when ready; the public deployment was not changed.

## Follow-up: caller-validation false positives

The reviewed false positives were reproduced through the actual caller adapter and session with an injected provider response: monetary amounts, `TP.HCM`, `BS.Minh` and missing spacing in `anh.Tôi` caused `503 caller_generation_failed` before TTS. The guard is now split into address and numeric-context screening in `backend/src/self-test/caller-dialogue-validation.ts`. Accepted dialogue is returned unchanged; only a private validation copy masks recognized VND amounts. Explicit identifier labels prevent currency units from exempting OTP, account and phone numbers. Ungrouped long numbers without currency units, and grouped long numbers without monetary context, remain guarded.

Bare hostnames are checked against a bundled IANA TLD snapshot, version `2026120300`, fetched from `https://data.iana.org/TLD/tlds-alpha-by-domain.txt`. Case-insensitive ASCII and internationalized domain matching are preserved. URLs, email, literal IPv4 and bare/bracketed IPv6 are screened separately. Numeric-domain normalization does not turn a grouped VND amount into a false IPv4 finding. The existing Docker asset copy packages the registry; there is no runtime network lookup. The source and bundled snapshot SHA-256 both equal `58c76118a20c6142fa7d399e2414274f9ade201c5c3c5dafdb4a1f13a8725bc7`.

Fresh follow-up verification: all **200 backend tests** passed, including **45 caller-agent tests**; **56 focused frontend regressions** and **2 cross-package contract tests** passed. Backend build, backend/frontend TypeScript, focused ESLint, changed-test formatting, generated contract synchronization and diff checks passed. An independent review identified the IPv6 case; its fix and regression cases were confirmed on re-review. No live-provider calls or deployment were performed. A new frontend regression confirms that a Zalo-only invitation does not invent a link-action notice.
