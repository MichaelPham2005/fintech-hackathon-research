# Continuous analysis latency implementation plan

**Approved scope:** Implement the latency fixes assessed in the preceding review. Preserve evidence revision fences for real corrections, STT finality, consent and terminal guards. No deployment.

**Architecture:** Separate transport revisions from exact redacted transcript content revisions. Track admitted content revisions so stable/final metadata changes can enqueue previously unstable content once. Dispatch completed interactive caller turns immediately and drain coalesced queued work after completion. Use a 3,500 ms continuous-only budget, retaining the coordinator's 2,000 ms default. Warm Vertex credentials with retry after failure.

- [x] Add regression tests and observe failures for identical final updates during inference, unstable-to-final admission, immediate caller dispatch, pending queue draining, and Vertex credential warmup/retry. Add preservation coverage for late corrections after caller boundaries.
- [x] Implement exact-text deduplication in `backend/src/self-test/run.ts`; leave caller watermark normalization separate from evidence comparison. Preserve validated assertion highlighting on metadata-only updates.
- [x] Guard `flushContinuous` against parallel work and terminal/deadline states; drain pending work on settlement and graceful stop. Immediate dispatch applies to acknowledged interactive caller turns.
- [x] Configure the continuous deadline at session start through `backend/src/ai-core/deadline_scheduler.ts`; keep manual/benchmark defaults unchanged.
- [x] Warm and reuse the authenticated Vertex client in `backend/src/ai-core/gemini_adapter.ts`, swallowing startup failures and retrying on demand. Check cancellation before provider dispatch.
- [x] Keep open interactive STT utterances anchored to their existing logical span until actual STT finality, accepting late corrections rather than inventing a final boundary.
- [x] Run the backend test suite, typecheck, and controlled six-turn verification. Review the final diff and record results.

## Verification

- `cd backend; npm test`: 218 tests passed, zero failures; includes build and 12 new regression tests.
- `cd backend; npm run typecheck`: passed.
- `git diff --check`: passed.
- Six controlled conversation turns with 1,300 ms extraction delay: six requests, six successful policy decisions, six retained evidence items, no degraded decisions despite identical final STT updates during inference.
- A 2,200 ms controlled extraction succeeds under the new continuous budget. Genuine text corrections still invalidate stale results; revocation suppresses queued dispatch; graceful stop waits for the latest correction.
- No post-change production model calls or deployment performed. Production latency improvement remains to be measured after deployment.
