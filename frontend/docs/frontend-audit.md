# CallShield VN — Frontend Audit and Implementation Baseline

Audit date: 2026-11-30. Branch: `feat/UI_proposal_implementation`. Audited commit: `ca95546` (`docs: add frontend specification`).

**Conclusion:** at the audited checkout, the repository contained research documents but no frontend application. An executable baseline could not be established: installation, typecheck, lint, test and build all stopped because the manifest was missing. No product screens, feature code or application configuration were added or modified during this audit.

The user confirmed `docs/05_frontend.md` as the source of truth for this audit. The originally requested path, `docs/frontend-sot.md`, did not exist. Preserve the existing document name rather than creating two sources of truth.

## 1. Scope and initial state

The entire working tree was inventoried, including hidden files outside `.git`, checked against Git's file list, and the complete frontend specification read. Relevant sections of architecture, use-case and POC documents were read for stack, structure, scope and integration. This was not a re-audit of all research or other branches; the checkout contained no frontend code to assess.

Tree before creating this report, excluding `.git` and `.DS_Store`:

```text
fintech_hackathon_research/
├── .gitignore
├── docs/
│   ├── 01_technical_architecture.md
│   ├── 02_use_cases.md
│   ├── 03_scam_taxonomy.md
│   ├── 04_vietnam_scam_knowledge_base.json
│   └── 05_frontend.md
└── poc/
    └── UC01 AI & Realtime Feasibility POC Specification.md
```

| Area                  | Evidence at audit time                                                     | Direction in the source of truth                                     |
| --------------------- | -------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Framework and version | No framework or version declared                                           | Next.js App Router + React; the specification does not pin versions  |
| Package manager       | No `packageManager`, manifest, lockfile or workspace                       | pnpm; commit the lockfile                                            |
| Dependencies          | No dependencies declared in the repository                                 | See section 3; documentation does not prove installation             |
| Routing               | No `src/app`, `app`, `pages` or routes                                     | App Router; server components by default                             |
| Styling               | No CSS, Tailwind configuration, PostCSS configuration or `components.json` | Tailwind, shadcn/ui + Radix, CSS tokens                              |
| State management      | No store, reducer or hooks                                                 | One reducer orchestrating Self-Test; TanStack Query for server state |
| TypeScript            | No TS/TSX source or `tsconfig.json`                                        | Strict mode                                                          |
| Lint/format           | No ESLint/Prettier configuration or scripts                                | ESLint + Prettier blocking in CI                                     |
| Testing               | No tests, Vitest, Testing Library, Playwright or configuration             | Unit, component, E2E and visual regression                           |
| Build/CI              | No Next configuration, build script or workflow                            | Production build and CI quality gates                                |
| Reusable components   | No implemented components                                                  | The §12 inventory is a future requirement                            |
| Setup instructions    | No README, `.env.example` or runtime pin                                   | Add during the foundation task                                       |

The audit machine had Node `v22.23.2`, npm `10.9.8`, pnpm `11.25.0` and a Corepack executable. These were machine tools, not project-selected or compatibility-verified versions. No Git submodules existed; Git status was clean before the task. `.gitignore` contained only `.DS_Store`.

## 2. Source-of-truth comparison

| Specification section                        | Already aligned                                                                            | Missing or requiring clarification                                                                          |
| -------------------------------------------- | ------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------- |
| §10 Frontend repository structure            | Research documents already live in `docs/`; no legacy application layout needs moving      | The entire app, public assets, manifest, README and CI; source-of-truth filename differs from the example   |
| §11 Recommended frontend stack               | Architecture documentation also recommends Next.js/React/TypeScript, Vitest and Playwright | No actual stack, versions, lockfile or configuration to verify compliance                                   |
| §10.1 Folder rules                           | No violating code found because no code exists                                             | No route/feature/domain/infrastructure/mock boundaries; imports and DTOs cannot yet be assessed             |
| §3 Design system and §12 Component inventory | Tokens, typography, breakpoints, status colors and components are documented               | No CSS tokens, fonts, icons, primitives or gallery; contrast, focus, keyboard and responsiveness unverified |
| §18 Testing strategy                         | Required behaviors and journeys are listed                                                 | No runner, fixtures, assertions, browser setup, baseline screenshots or CI                                  |

An implementation requirement cannot be marked complete merely because no violating code exists. Existing documents are design inputs, not directly usable components, audio fixtures or tests. The knowledge-base JSON is research data; do not pass it directly into UI as a domain model.

Differences and unresolved issues:

1. **Source-of-truth path:** `docs/frontend-sot.md` is missing; use `docs/05_frontend.md` as confirmed by the user. The foundation task must reference the correct path in README.
2. **Standalone or workspace:** §10 describes standalone and requires preserving `apps/web` only if a monorepo already exists, but the example tree contains `apps/web` and `packages`. No monorepo exists. A root-level application is proposed according to the prose; no workspace or shared package is created. This is an explicit proposal, not a structural change.
3. **Product priorities across documents:** older architecture/use-case documents require a live trial for the contest build and mention a three-minute journey; the frontend source of truth prioritizes Self-Test, places Live at P1 and Auto Demo at P2, and does not limit product duration to the video. Apply the frontend source of truth to this plan; do not add a countdown, incident continuity or payment sandbox. Overall release scope still requires separate agreement.
4. **Inconsistent event examples:** the §9.3 timeline uses `observation.validated`, whereas the §13 union uses `observation.upserted`. Use the domain union as the baseline and define mapping when building adapters; do not invent events from the example.
5. **Incomplete event contract:** §13 requires ID deduplication and rejecting stale revisions, but the illustrative union lacks an `eventId`/`stateVersion` envelope, and many events lack `runId`. Finalize the envelope, run isolation and snapshot ordering before backend integration.
6. **Controls and lifecycle:** `CreateRunInput` is undefined; the UI has step-forward but `SelfTestService` lacks a corresponding operation. Stopping analysis, ending a test, pausing audio and pausing backend processing need distinct contracts. Do not assume they are the same operation.
7. **Execution-mode labels:** scenario cards mention `Replay`, while the model also contains `live_pipeline` and `ui_simulation`. Keep simulation mode internal without a generic UI badge; never claim real AI processing merely because audio is replayed or the backend reports healthy.

## 3. Dependency assessment

**Dependencies to add in this task: none. Dependencies to remove: no packages are declared, so none can be identified as redundant.** Do not install a scaffold merely to make checks pass.

The choices below are for a subsequent implementation task, not a list of installed packages or pinned versions:

| Group                              | Dependency/tool                                                                                             | When and why                                                                                                                                              |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Required foundation                | `next`, `react`, `react-dom`, `typescript`, compatible type packages                                        | App Router + strict TS under §11; select compatible versions together                                                                                     |
| Required design                    | Tailwind and version-appropriate build integration; `lucide-react`; required shadcn/ui and Radix primitives | Tokens, one icon system and accessible controls. shadcn/ui component code is copied into the repository; do not install every primitive or another UI kit |
| Required validation                | `zod`                                                                                                       | Validate environment variables and payloads at infrastructure boundaries                                                                                  |
| Required quality gates             | ESLint + compatible Next configuration, Prettier, Vitest, Testing Library, DOM test environment, Playwright | Types/lint, domain/component behavior and public journeys; select supporting tools when configuration is concrete                                         |
| When server state exists           | `@tanstack/react-query`                                                                                     | Catalogue, mutations, cache and retry; do not duplicate run state into another source of truth                                                            |
| When consent/setup forms exist     | React Hook Form and Zod integration                                                                         | Add only for corresponding forms; not needed for an audit                                                                                                 |
| When testing transport             | MSW                                                                                                         | Mock HTTP/WebSocket boundaries where appropriate; direct reducer timeline mocks do not need simulated networking yet                                      |
| When integrating telemetry         | Sentry or an OpenTelemetry-compatible adapter                                                               | Choose one approach based on operational needs; do not collect full audio/transcripts                                                                     |
| Not needed for the first Self-Test | Zustand, Redux, XState                                                                                      | A feature-local reducer is sufficient; avoid multiple run-state sources                                                                                   |
| Deferred                           | Storybook, Framer Motion, Husky/lint-staged, Turborepo                                                      | Optional or lacking a concrete need; use a protected development gallery if Storybook is not selected                                                     |
| Outside P0 Self-Test               | LiveKit client and server/STT/LLM SDKs                                                                      | Live SDK only for P1; server-side provider SDKs and secrets must not enter the browser bundle                                                             |

No requirement calls for Axios: API adapters can use built-in `fetch` outside presentational components. There is no reason to add chart/dashboard libraries or multiple component systems. Tailwind/Next versions must be verified during the foundation task; do not assume `tailwind.config.ts` or `next lint` is correct for every version.

## 4. Proposed target structure

Preserve `docs/`, `poc/` and Git history. Add a standalone Next.js application at the root during the foundation task. Create directories only when they have actual content; the following tree describes the Self-Test target, not files created during this audit.

```text
fintech_hackathon_research/
├── docs/                         # preserve existing documents
│   ├── 05_frontend.md            # confirmed source of truth
│   ├── frontend-audit.md
│   └── decisions/               # additional decisions when needed
├── poc/                          # preserve research
├── public/audio/fixtures/        # synthetic/consented and versioned
├── public/icons/
├── public/images/
├── src/
│   ├── app/                     # route composition, metadata, boundaries
│   │   ├── (public)/            # Gateway and public pages in later tasks
│   │   ├── self-test/
│   │   │   └── [scenarioId]/result/
│   │   ├── layout.tsx
│   │   └── globals.css          # design tokens
│   ├── components/
│   │   ├── ui/                  # generic primitives
│   │   ├── layout/
│   │   ├── branding/
│   │   └── feedback/
│   ├── features/
│   │   ├── product-gateway/
│   │   ├── scenario-catalogue/
│   │   ├── self-test/           # components, hooks, services, state, index.ts
│   │   ├── transcript/
│   │   ├── evidence/
│   │   ├── risk/
│   │   ├── policy/
│   │   ├── consent/
│   │   └── service-health/
│   ├── domain/                  # scenario, session, transcript, evidence,
│   │                            # observation, policy, shared; pure TS
│   ├── infrastructure/
│   │   ├── api/                 # DTO validation, mappers, replay service
│   │   ├── websocket/           # event envelope, reconnect, snapshot
│   │   ├── audio/
│   │   ├── telemetry/
│   │   └── config/              # env, flags, adapter composition
│   ├── mocks/                   # scenarios, timelines, handlers, mock service
│   ├── lib/
│   ├── i18n/                    # Vietnamese product copy
│   └── test/                    # setup, factories, fixtures
├── tests/e2e/
├── .github/workflows/ci.yml
├── .env.example
├── README.md
├── package.json
├── pnpm-lock.yaml
├── components.json
├── next.config.ts
├── tsconfig.json
├── eslint.config.*
├── prettier.config.*
├── postcss.config.*
├── vitest.config.ts
└── playwright.config.ts
```

Configuration file extensions and Tailwind setup depend on the selected versions. Do not create `pnpm-workspace.yaml`, `packages/*` or `turbo.json` without multiple actual packages. If a later task places the backend in a shared monorepo, move these internal boundaries under `apps/web` according to §10; no existing code constraints require a monorepo.

Pure reducers/selectors belong in `domain/`; `features/self-test/state` only connects state to React and UI selection. Phone surfaces, transcripts, evidence, stages, observations, policies and results all read the same run. DTO mapping belongs in `infrastructure/`, even though the example tree includes feature `mappers`; feature mappers, if needed, only convert domain models into view models. Features communicate through `index.ts`, without deep imports. Do not put fetches, simulation timers or business rules in presentational components. Do not prebuild Live/Auto Demo during the Self-Test increment.

## 5. Proposed standard development commands

**No project commands were declared or successfully executed at audit time.** This table is a proposed script contract for the foundation task, not executable setup instructions for the audited checkout.

| Command from the repository root                    | Expected script/usage                                                                                  |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `pnpm install`                                      | Initial installation once a manifest exists; generate and commit the lockfile                          |
| `pnpm install --frozen-lockfile`                    | Reproducible installation in CI/checkouts with a lockfile                                              |
| `pnpm dev`                                          | `next dev`                                                                                             |
| `pnpm typecheck`                                    | `tsc --noEmit`; add the appropriate generation step if the Next version requires generated route types |
| `pnpm lint`                                         | `eslint . --max-warnings=0` with correct output ignores                                                |
| `pnpm format:check`                                 | `prettier --check .` with appropriate ignores                                                          |
| `pnpm test`                                         | `vitest run`, including unit/component tests, without watch mode in CI                                 |
| `pnpm exec playwright install --with-deps chromium` | Prepare Chromium for initial E2E; expand browsers according to the agreed matrix                       |
| `pnpm test:e2e`                                     | `playwright test` with explicit webServer configuration                                                |
| `pnpm build`                                        | `next build`                                                                                           |
| `pnpm start`                                        | `next start`, after a successful build                                                                 |

Pin Node/packageManager and the lockfile alongside the manifest. CI requires typecheck, lint, tests and a production build; add E2E when testable journeys exist. Do not bypass type/lint checks or allow missing tests to claim a passing gate. Add output, dependency and environment-secret ignores when the application is actually initialized; those files did not exist at audit time, so no urgent ignore change was needed.

## 6. Executed command results

All commands ran at the checkout root; no other branches were checked out, dependencies downloaded or machine configuration changed. Compound commands are listed by individual step for traceability.

| Command/check                                                                                                                                 | Result                                                                                                                                                       |
| --------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `pwd`                                                                                                                                         | Exit 0; correct directory: `/Users/I779981/Uni_Projects/fintech_hackathon_research`                                                                          |
| `rg --files` with AGENTS/README/package/workspace/lock/config/frontend-sot globs, excluding output/dependencies                               | Exit 1; no matching files; a search result, not a compilation failure                                                                                        |
| `ls -la`                                                                                                                                      | Exit 0; only `.git`, `.gitignore`, `docs`, `poc` and Finder metadata                                                                                         |
| `rg --files --hidden -g '!.git' -g '!node_modules' -g '!.DS_Store' -g '!.next'`                                                               | Exit 0; seven files: `.gitignore` and six document/data files                                                                                                |
| `git status --short`                                                                                                                          | Exit 0; clean before the audit                                                                                                                               |
| `git ls-files`                                                                                                                                | Exit 0; seven tracked files, no frontend code                                                                                                                |
| `git log -1 --oneline`                                                                                                                        | Exit 0; `ca95546 docs: add frontend specification`                                                                                                           |
| `ls -la docs poc` and `cat .gitignore`                                                                                                        | Exit 0; documents and `.DS_Store` rule confirmed                                                                                                             |
| `cat docs/05_frontend.md`                                                                                                                     | Exit 0; specification read; display-limited sections reread with `sed` below                                                                                 |
| `git branch -a`                                                                                                                               | Exit 0; current branch `feat/UI_proposal_implementation`, with `main` and remote refs                                                                        |
| `git submodule status`                                                                                                                        | Exit 0; no submodules                                                                                                                                        |
| `git ls-tree -r --name-only HEAD`                                                                                                             | Exit 0; the same seven files, no application in the commit                                                                                                   |
| `ls -la ..`                                                                                                                                   | Exit 0; working directory confirmed under `Uni_Projects`; neighboring projects not audited                                                                   |
| Loop checking `AGENTS.md` at the repository root, `Uni_Projects` and user directory; README, package, workspace and requested source of truth | Exit 0; no files at any checked paths                                                                                                                        |
| `rg -n` for headings and code fences in `docs/05_frontend.md`                                                                                 | Exit 0; located sections 0–25 for additional reading                                                                                                         |
| `sed -n '522,911p' docs/05_frontend.md`                                                                                                       | Exit 0; warning/result, state, models and services/mock rules read                                                                                           |
| `sed -n '912,1160p' docs/05_frontend.md`                                                                                                      | Exit 0; structure, folder rules, stack, components and reducer read                                                                                          |
| `rg -n -i` for Next.js, React, Tailwind, Zustand, frontend, Vitest, Playwright, pnpm and LiveKit in architecture/use-case/POC documents       | Exit 0; results were design descriptions and documentation references only                                                                                   |
| `command -v node npm pnpm corepack`                                                                                                           | Exit 0; all four executables found                                                                                                                           |
| `node --version`                                                                                                                              | Exit 0; `v22.23.2`                                                                                                                                           |
| `npm --version`                                                                                                                               | Exit 0; `10.9.8`                                                                                                                                             |
| `pnpm --version`                                                                                                                              | Exit 0; `11.25.0`                                                                                                                                            |
| `pnpm install --frozen-lockfile`                                                                                                              | **Exit 1**, `ERR_PNPM_NO_PKG_MANIFEST`; installation blocked by missing `package.json`                                                                       |
| `pnpm run typecheck`                                                                                                                          | **Exit 1**, `ERR_PNPM_NO_IMPORTER_MANIFEST_FOUND`; compiler not run                                                                                          |
| `pnpm run lint`                                                                                                                               | **Exit 1**, the same missing-manifest error; ESLint not run                                                                                                  |
| `pnpm run test`                                                                                                                               | **Exit 1**, the same missing-manifest error; no tests run                                                                                                    |
| `pnpm run build`                                                                                                                              | **Exit 1**, the same missing-manifest error; Next build not run                                                                                              |
| `sed -n '1,85p'` and `sed -n '550,580p'` on `docs/01_technical_architecture.md`                                                               | Exit 0; stack, public trial, proposed structure and backend boundary checked                                                                                 |
| `sed -n '1,65p' docs/02_use_cases.md`                                                                                                         | Exit 0; priority/scope differences between documents confirmed                                                                                               |
| `sed -n '1,65p' 'poc/UC01 AI & Realtime Feasibility POC Specification.md'`                                                                    | Exit 0; a measurement specification, not an executed implementation/backend                                                                                  |
| `git status --short --untracked-files=all` before writing the report                                                                          | Exit 0; clean; pnpm runs generated no project files                                                                                                          |
| `git diff --check` after writing the report                                                                                                   | Exit 0; no whitespace errors in the tracked diff                                                                                                             |
| `git diff --no-index --check /dev/null docs/frontend-audit.md`                                                                                | Exit 1 because a new file differs from `/dev/null`; no whitespace diagnostics. The compound command stopped here; status and report rereading ran separately |
| `git status --short --untracked-files=all` after writing the report                                                                           | Exit 0; only `?? docs/frontend-audit.md`                                                                                                                     |
| `wc -l docs/frontend-audit.md` and `sed -n '180,245p' docs/frontend-audit.md`                                                                 | Exit 0; 245-line draft, command log and plan reread; two Markdown table rows subsequently corrected and check results added                                  |

The missing application is not a minor configuration issue. Initializing Next.js, the manifest, tests and CI is a separate foundation task. These command failures cannot be fixed with a small configuration change within this audit's scope.

## 7. Blockers and technical risks

- **Executable-baseline blocker:** the entire application and manifest are missing; no quality gates pass. No framework version exists for compatibility or build assessment.
- **Real-integration blocker:** no executable backend, deployed endpoint or payload contract exists in the checkout; provider, ordering/version, retention, pause/resume, policy thresholds and browser matrix remain open in §25. This does not prove that no backend exists elsewhere, but no integration evidence exists here.
- **Run consistency:** reconnect, reset, retraction, stale events and snapshots can desynchronize panels if multiple stores exist or the event envelope is missing. Test the reducer before UI.
- **AI transparency:** healthy service or mode configuration does not prove audio passed through all five stages. `Xử lý qua AI thật` (processed through real AI) requires actual processing evidence; simulation mode remains internal, and specific notices clarify prepared data or missing processing. Degradation does not imply safety.
- **Policy and user control:** UI displays policy decisions, evidence and uncertainty; it does not invent thresholds, accuse callers, block transactions or end calls.
- **Design and accessibility:** predefined tokens do not prove WCAG contrast. Test keyboard interaction, 44×44 targets, focus ≥2px, reduced motion, live regions and focus restoration. `sm=480px` differs from common Tailwind defaults and must be configured correctly.
- **Audio and reports:** autoplay, mute/pause, teardown on stop/reset and refresh require real-browser testing; result reports must read the same run, including partial or degraded runs.
- **Data and release:** fixture audio, versions, usage rights and retention do not yet exist as executable assets. Do not expose research data/PII in bundles, logs or sensitive localStorage; provider secrets stay server-side.

## 8. Nine-step Self-Test plan for subsequent tasks

1. **Executable foundation (FE-01):** finalize versions, standalone layout, manifest/lockfile, README, strict TypeScript, Next boundaries, environment/flags, minimal tokens/fonts/primitives and CI. Gate: clean installation, typecheck, lint, actual tests and production build pass.
2. **Domain and event contract (FE-05):** normalize run, execution mode, transcript, evidence, observation, policy and envelope; resolve section 2 gaps. Build one reducer/selectors with tests for idempotence, run isolation, stale revisions, supersession, retraction and degradation.
3. **Controlled simulation adapter (FE-05):** `SelfTestService` and a mock service under `src/mocks`, deterministic timelines, lifecycle cleanup and contracted controls. Start with police-impersonation + otp-negation; mock mode has an explicit flag and never claims real AI.
4. **Entry and disclosure (FE-02–04):** implement Gateway, Scenario Lab and disclosure in a separate screen task; the catalogue identifies audio source, goal and actual mode. Test unavailable/loading/empty states; hide CTAs for unavailable modes.
5. **Synchronized workspace (FE-06):** phone, transcript/evidence, stages, observations, policy and controls read the same run; domain components contain no transport/timer/business rules. Test desktop/tablet/mobile and correct utterance selection from evidence.
6. **Warnings and user control (FE-07):** warning sheet, uncertainty, verification checklist, retraction/supersession and contracted continue/stop/end controls. Test keyboard/focus, CRITICAL live regions and unforced decisions; add reported-scam, speaker-correction, insufficient-evidence and ai-degraded.
7. **Result report (FE-08):** render from the same run snapshot, exposing actual stages, versions, evidence and degradation; support partial results and follow-up negative controls. Complete family-emergency and scholarship-fee for all eight P0 scenarios.
8. **Replay through a real backend (FE-09):** validate DTOs with Zod, map in infrastructure, connect API/WebSocket/audio, reconnect snapshots and health. Enable real-AI labels only when STT, semantic analysis, evidence validation and policy are confirmed to have processed the audio; never replace failures with simulated verdicts.
9. **Quality and release (FE-10):** complete all seven Playwright journeys in §18, refresh/recovery/negative-control tests, accessibility and privacy. Visual regression at 390×844, 768×1024, 1280×800 and 1440×900; verify HTTPS, quotas and the runbook. Declare readiness only when quality gates and real-pipeline evidence pass. Live Two-Device and Auto Demo are later tasks.

## 9. Changes, assumptions and remaining work

- The audit created only `docs/frontend-audit.md`. It did not modify/rename the source of truth or existing files, or add dependencies, screens or application configuration.
- User-confirmed assumption: `docs/05_frontend.md` is the audit's source of truth. The standalone proposal is based only on the audited checkout and §10, not a decision to migrate backend architecture.
- Remaining work at audit time: foundation task FE-01 for an executable application, followed by contract decisions in the plan's order.
- This report records the inventory and command failures. **The executable baseline did not pass; this audit does not claim passing typecheck, lint, tests or production build.**
