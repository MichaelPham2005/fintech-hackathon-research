# Scenario Lab

The implementation follows ST-02 and the eight P0 definitions in `05_frontend.md`. The requested `frontend-sot.md` does not exist. The reference image informs the pale surfaces, capability pills, scenario icons and contextual Khiên guide. The grid deliberately uses one, two and three columns to meet the task's responsive requirement.

## Contract and adapter boundary

`src/domain/self-test/scenario.ts` exports `ScenarioDefinition`, matching the documented normalized model: `id`, `slug`, `titleVi`, `summaryVi`, `testGoalVi`, `category`, `capabilityIds`, optional `fixtureDurationMs`, `audioSource`, `executionModes`, optional `recommendedNextScenarioId`, and `enabled`. Category, audio-source and execution-mode values match the source of truth.

The catalogue port exposes `listScenarios()` and `getScenario(id)`; a missing ID returns `null`. The server page calls the service rather than importing mock data or timeline fixtures. A future HTTP adapter should map the agreed backend response into these models and normalize backend 404s to `null`. The HTTP envelope and endpoint are not invented here. Zod validates the normalized data, rejects unsafe route IDs and duplicate identifiers, and returns independent objects rather than exposing mutable mock arrays.

The initial metadata lives in `src/mocks/scenario-catalogue.ts`. Vietnamese text is sourced from typed keys in `src/i18n/vi.ts`. All eight entries explicitly use `ui_simulation` and planned synthetic caller audio; durations come from the reference and are labeled as estimates. No audio assets, transcripts, verdicts, pipeline events or provider calls are supplied. `audioSource` identifies the planned caller input, while future user microphone replies belong to the interactive run model.

## State and interaction decisions

- Filters use local React state, defaulting to all eight scenarios. Category buttons expose `aria-pressed`, retain every capability tag, and derive counts from the catalogue. Filters are not encoded in URLs or persisted to storage.
- The server loading boundary supplies labeled skeletons. An empty catalogue or category displays an empty state with a reset action. Failed catalogue reads display a generic unavailable message and a refresh action without leaking provider details.
- Service health remains unknown until the backend health contract exists. A degraded snapshot preserves access to enabled introductions; unavailable service health disables card CTAs while keeping metadata readable.
- Disabled scenarios have no navigable CTA. The introduction route validates the ID through the same service and returns 404 for missing or disabled definitions. The existing Self-Test feature guard protects both routes.
- The route allowlist is generated from enabled catalogue IDs at build time, with unknown parameters disabled. This avoids a streamed 200 response containing a not-found screen. Query-aware disclosure and run lookup now render on the server per request. Changes to the allowed IDs require rebuilding; reassess that strategy when the backend supplies runtime catalogue availability.
- Khiên is a persistent inline guide with no chat input or dismiss/reopen controls.
- Each card identifies its test goal, audio source and execution mode. Real execution modes without completed backend verification remain unverified; the mock adapter never emits verified AI output.

## Scope

`/self-test/[scenarioId]` now provides scenario disclosure and run creation. See [Scenario Disclosure and Launch](scenario-disclosure.md) for the service boundary. `?run=<id>` opens the Workspace boundary for an existing run; detailed Workspace, audio playback, microphone capture, evidence and AI analysis remain future work.

## Verification

Unit/component tests cover catalogue validation and isolation, source labels, all eight CTA targets, filters, persistent guide visibility, empty/loading/unavailable/degraded states, disabled scenarios, and prevention of real-AI claims. Browser tests cover one/two/three-column layouts, mobile overflow, retained card metadata, persistent guide visibility, all introduction URLs, unknown-ID 404s and the absence of Workspace controls.
