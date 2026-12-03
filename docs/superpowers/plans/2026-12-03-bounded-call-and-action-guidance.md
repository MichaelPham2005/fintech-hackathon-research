# Bounded calls and evidence-backed action guidance

**Goal:** Implement the reviewed scope: a finite interactive exercise, grounded external-action guidance and an honest compact expansion roadmap.

**Architecture:** The caller receives a server-selected phase and returns validated dialogue plus an ending request. Only audible, acknowledged playback can end the exercise; normal session finalization drains speech and flushes detection. Simulator phases never enter detector inputs. A shared frontend selector binds action notices to the current supported policy, direct caller evidence and current transcript. Existing policy thresholds and approved knowledge records remain unchanged.

**Execution:** Inline in the existing feature checkout. Preserve the original untracked proposal. Do not deploy, call paid providers, commit or push as part of this implementation.

## 1. Caller and transport

- [x] Add failing provider tests for structured caller output, truncated/malformed/unsafe dialogue rejection, phase selection and closing requests.
- [x] Add failing lifecycle/HTTP tests for sixth-turn closure, early closure, muted/cancelled endings, duplicate completion and final report retention.
- [x] Implement `CallerLine { text, endConversation }`, four phase instructions and a six-turn server bound in `backend/src/self-test/caller-prompts.ts`, `caller-agent.ts` and `caller-session.ts`.
- [x] Extend the canonical `frontend/src/domain/self-test/conversation.ts` reply and regenerate the backend copy with `node backend/scripts/sync-output-schema.mjs`.
- [x] Finalize acknowledged audible closing turns in `backend/src/server.ts`; cache the terminal acknowledgement for retries. Stop microphone capture immediately on closing audio completion in `frontend/src/hooks/use-continuous-call.ts`, acknowledge playback, then await the existing normal stop path.
- [x] Run `npm --prefix backend run build`, then caller, lifecycle and continuous transport tests. Run frontend audio regressions.

## 2. Grounded action guidance

- [x] Add failing selector tests for supported direct caller actions, reported/negated/uncertain/user-originated statements, stale/retracted evidence, policy changes and historical reports.
- [x] Add a shared selector in `frontend/src/domain/self-test/action-guidance.ts` and a presentation component in `frontend/src/components/self-test/workspace/action-guidance.tsx`.
- [x] Render concise guidance inside phone warnings/reports and detailed guidance with quotes outside the phone. Bind observations to the selected policy; never derive severity from code-name regexes.
- [x] Add Vietnamese copy in `frontend/src/i18n/vi.ts`; reuse existing surface styles and spacing.
- [x] Run selector, warning/report, evidence and reducer tests.

## 3. Roadmap and verification

- [x] Add one collapsed roadmap after actual report findings. Update landing defense-stage/roadmap wording to separate existing call analysis, planned user-shared text checks and conditional partner handoff.
- [x] Run full backend and frontend unit suites, contract suites, both typechecks, frontend lint/format and production build.
- [x] Exercise a provider-independent browser path when available, inspect mobile warning/report layout, review the final diff and record limitations. Live model dialogue quality remains a separate provider evaluation.

## 4. Follow-up caller validation repair

- [x] Reproduce the reviewed amount, abbreviation and missing-space false positives with injected provider responses and failing regression cases.
- [x] Separate address screening from currency/identifier handling, retaining six-digit OTP protection and unchanged accepted speech.
- [x] Bundle the official IANA suffix snapshot for offline bare-hostname screening, preserving uppercase and internationalized address checks.
- [x] Cover mixed money/identifier sentences, bare/bracketed IPv6 and normal time notation. Confirm Zalo-only phrasing still cannot invent an action request.
- [x] Verify the full backend suite, focused frontend regressions, contracts, TypeScript, formatting and focused review. Record the results in the handoff.
