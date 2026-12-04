# Enhanced protection MVP validation handoff

Validated on 2026-12-03 with injected providers, curated registry fixtures and local HTTP/WebSocket tests.

## Implemented flow

The existing fast LangGraph path issues deterministic risk decisions first. A separate run-local graph identifies useful guidance/channel gaps, chooses curated_knowledge and curated_routes, retrieves approved records and produces one local_grounded synthesis. The workspace and final report receive investigation events, sources, scope limits, read-only supporting/opposing evidence context, unknowns and actual tool traces.

The run permits one active physical investigation job, two tool calls and one synthesis per job. The default investigation budget is 1,500 ms. Exact duplicates are suppressed, one latest pending request replaces superseded work, and revision/consent/analysis/registry changes reject obsolete results. Cancellation holds physical capacity until settlement. Stop and deletion purge private records.

## Validation

- Backend build and strict type-check passed. All 153 backend tests passed.
- Frontend production build and strict type-check passed. All 66 focused frontend regression tests passed. Focused ESLint checks passed.
- Both cross-package contract tests passed. The enhanced test holds a tool open while another critical warning reaches the frontend, then verifies that only the current grounded result is accepted.
- Approved, unreviewed, missing, stale, withdrawn and expired sources are covered, together with citation tampering, organization scope, confirming-source changes, deduplication, timeouts, cancellation, bounded retention, deletion after completion and obsolete inputs before dispatch or queued execution.

Run backend checks with npm run build, npm run typecheck and node --test test/*.test.mjs from backend/. From frontend/, run npm run build, npm run typecheck and the Vitest contract configuration vitest.contract.config.ts. The focused frontend suite includes investigation.test.tsx, knowledge-panel.test.tsx, self-test-real-evidence.test.ts, self-test-warning-result.test.tsx, self-test-reducer.test.ts, backend-self-test-client.test.ts and self-test-report.test.ts.

## Approval handoff

All nine knowledge cards and nine routes now record the repository user's explicit approval on 2026-12-03. S07/S09/S15 source evidence and the Ministry portal check were refreshed. The ICD HTTP 403 remains recorded, with an approved self-lookup fallback. K06's scholarship-cost caveat is a user-approved limitation. Tests separately construct unreviewed, stale and withdrawn fixtures.

The implementation pass used local tools and tests. Paid APIs, commits and pushes were excluded by the requested execution constraints.
