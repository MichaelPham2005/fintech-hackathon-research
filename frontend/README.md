# CallShield VN

Public Product Gateway, Self-Test Scenario Lab and frontend foundation built with Next.js App Router, React, strict TypeScript and Tailwind CSS. The gateway presents all three experience modes, with Self-Test enabled by default. `/self-test` exposes eight mock scenario definitions and capability filters. Each scenario has disclosure and idempotent run creation; the run ID opens a Workspace boundary. Audio playback, microphone capture, AI analysis and the detailed Self-Test Workspace remain unimplemented.

## Canonical documentation

- [Frontend source of truth](../docs/frontend/05_frontend.md): the user confirmed this path instead of the originally expected `frontend-sot.md`.
- [Pre-implementation audit](../docs/frontend/frontend-audit.md).
- [Foundation implementation record](../docs/frontend/frontend-foundation.md).
- [Scenario Lab contract and state decisions](../docs/frontend/scenario-lab.md).
- [Scenario Disclosure and run launch](../docs/frontend/scenario-disclosure.md).

Write documentation in English. The existing scam taxonomy document is excluded from this translation at the user's request. Elsewhere, Vietnamese is retained only for product names, exact UI copy, transcript examples and language-specific test data. The application UI remains Vietnamese.

A working interface does not prove that the backend or AI is ready.

## Local development

Use the Node version in `.nvmrc` (22.23.2) and the pnpm version in the `packageManager` field of `package.json` (11.25.0). If Corepack is available, enable pnpm with `corepack enable`; otherwise install the specified pnpm version before continuing.

```bash
pnpm install --frozen-lockfile
cp ../.env.example ../.env
pnpm dev
```

Open [localhost:3000](http://localhost:3000). The component gallery is available only in development at [/dev/components](http://localhost:3000/dev/components), is absent from public navigation and returns 404 in production. Its example states are labelled **Mô phỏng giao diện** (UI simulation).

Be Vietnam Pro uses `next/font/google`, is downloaded at build time and is served by the application to users. The first build requires network access to fetch the font; users' browsers do not contact Google Fonts. Loaded weights: 400, 500, 600 and 700, with the Vietnamese subset, `display: swap` and Inter/system-ui fallbacks.

## Standard commands

| Command                                             | Purpose                                                                                  |
| --------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `pnpm dev`                                          | Start the development server                                                             |
| `pnpm typecheck`                                    | Generate Next route types and run strict TypeScript checks                               |
| `pnpm lint`                                         | Run ESLint with zero warnings allowed                                                    |
| `pnpm format:check`                                 | Check Prettier formatting; exclude existing research documents                           |
| `pnpm test`                                         | Run unit/component tests in `tests/unit/` and compare tokens against the source of truth |
| `pnpm build`                                        | Build for production                                                                     |
| `pnpm start`                                        | Serve the production build                                                               |
| `pnpm exec playwright install --with-deps chromium` | Prepare Chromium for E2E; macOS can use `pnpm exec playwright install chromium`          |
| `pnpm test:e2e`                                     | Test the production gateway and development with all mode flags enabled                  |
| `pnpm clean:test`                                   | Remove generated test output/cache in `.cache/` without deleting test source             |

Before E2E, build with Self-Test and Live Test enabled and Auto Demo disabled. Playwright starts two servers on ports 3100 and 3101 and does not reuse existing servers. Production reads flags bundled at build time. The E2E development server enables all three flags to test card CTAs and routes. Unit tests cover all eight flag combinations and per-mode service degradation. Browser tests cover the gateway and foundation, including the primary action within the first 390×844 mobile viewport; they do not validate a complete Self-Test journey.

```bash
pnpm typecheck
pnpm lint
pnpm format:check
pnpm test
NEXT_PUBLIC_ENABLE_SELF_TEST=true NEXT_PUBLIC_ENABLE_LIVE_TEST=true NEXT_PUBLIC_ENABLE_DEMO_STAGE=false pnpm build
pnpm test:e2e
```

CI runs the same gates and uploads Playwright reports when available. Output lives
in `.cache/playwright/results/`; HTML reports are generated only in CI under
`.cache/playwright/report/`. Git, ESLint and Prettier ignore the entire `.cache/` directory.
Local runs print results to the terminal and retain screenshots/traces only on failure.
Live Test browser cases also capture passing layout screenshots under .cache/. Use `pnpm clean:test` to remove test output.
If `pnpm` is not on PATH but Corepack is available, use `corepack pnpm` instead of `pnpm`.

## Environment and feature flags

Zod validates environment variables when Next reads its configuration. Booleans accept only the strings `true` and `false`; other values fail startup/build. Errors report variable names, never values. Do not put secrets in `NEXT_PUBLIC_*` variables or browser-side source.

| Variable                             | Default                 | Meaning                                             |
| ------------------------------------ | ----------------------- | --------------------------------------------------- |
| `NEXT_PUBLIC_APP_ENV`                | `development`           | `development`, `test` or `production`               |
| `NEXT_PUBLIC_API_BASE_URL`           | `http://localhost:4000` | HTTP(S) URL reserved for future adapters            |
| `NEXT_PUBLIC_WS_BASE_URL`            | `ws://localhost:4000`   | WS(S) URL reserved for future adapters              |
| `NEXT_PUBLIC_DEFAULT_EXECUTION_MODE` | `ui_simulation`         | Mode configuration, not proof of processing         |
| `NEXT_PUBLIC_ENABLE_SELF_TEST`       | `true`                  | Navigation and access to `/self-test`               |
| `NEXT_PUBLIC_ENABLE_LIVE_TEST`       | `true`                  | Navigation and access to `/live` and `/live/create` |
| `NEXT_PUBLIC_ENABLE_DEMO_STAGE`      | `false`                 | Navigation and access to `/demo-stage`              |

Disabled flags omit navigable mode links, show `Sắp có` on gateway cards and return 404 on direct access. Self-Test and Live Test default to enabled without a login. Live Test opens the two-device entry and simulated create-session flow. Auto Demo still exposes a preparation placeholder when enabled. Unknown or disabled scenario IDs return 404; enabled scenarios open disclosures with a separate start action. Successful run creation navigates to the query-based Workspace boundary, without starting audio or analysis.

Next bundles public variables at build time. After changing flags, restart development or rebuild/redeploy production; this is not a remote runtime flag system. `NEXT_PUBLIC_APP_ENV` cannot unlock the production gallery: the gallery checks Next's `NODE_ENV`.

## Source boundaries

```text
src/app/                     Route composition and boundaries
src/components/ui/           shadcn/ui-style primitives with Radix
src/components/layout/       PublicHeader, PageContainer
src/components/branding/     ShieldMark (Khiên)
src/components/feedback/     Badges, AppErrorState, EmptyState
src/components/gateway/      ProductGateway, ProductModeCard, static PhonePreview
src/components/dev/          Development gallery
src/domain/shared/           Pure types and presentation rules
src/infrastructure/config/   Zod environment validation and route guards
src/lib/                     Class-name utilities
src/i18n/                    Vietnamese UI copy and accessibility labels
tests/setup.ts               Shared unit/component test setup
tests/unit/                  Unit/component tests and token checks
tests/e2e/                   Foundation browser tests
```

- UI copy and metadata live in `src/i18n/vi.ts`; do not hardcode sentences in JSX.
  ESLint rejects literal JSX text and label attributes in source. Tests can use
  independent expected strings to detect unintended copy changes. Runtime locale
  switching is not required, so no i18n library or locale provider is added.
- Technical comments and developer-facing configuration errors are in English; the UI is Vietnamese.
- Only interactive routes require client components; do not add fetches or timers to presentational components.
- When a backend is available, validate and map DTOs in infrastructure before passing domain models to UI.
- Color/radius/shadow tokens live in `src/app/globals.css`; Tailwind 4 uses CSS-first configuration and needs no `tailwind.config.ts`. The Scenario Lab reference theme uses navy headings, teal CTAs/focus, very pale blue surfaces and aqua badges. Teal is slightly darkened to maintain AA contrast for button text. Risk colors supplement icons/text rather than replacing labels.
- Controls are at least 44×44px, with 2px focus outlines, a skip link, Vietnamese language metadata and reduced motion support. Sheet uses Radix for focus trapping/restoration. Not every Alert is an assertive announcement.
- `ExecutionModeBadge` always displays `Mô phỏng giao diện` (UI simulation) for simulation. `Xử lý qua AI thật` (processed through real AI) is selected only when backend-supplied domain verification confirms all five stages are complete. No adapter supplies that verification in this foundation.
- `ServiceHealthBadge` defaults to unknown; loading the page does not prove service readiness.
  The header and gateway derive overall health from the same per-mode snapshot in
  `src/infrastructure/config/service-health.ts`. No backend health contract is
  connected yet, so production health remains unknown. When that snapshot reports
  degradation, enabled operational modes remain accessible; unavailable modes lose
  their links. Disabled modes do not affect aggregate health.
- The phone preview follows the local-only reference at `../UI Reference/Self-test/Gateway.png` and is built with
  HTML/CSS and Lucide icons. Its call controls are decorative, its transcript is
  copied from the reference, and its static simulation disclosure is always visible.
  The preview is hidden on small screens to keep the primary CTA above the fold.
  Header links target the on-page process illustration and WebRTC boundary; no
  unfinished information routes are introduced.
  Product-facing copy uses plain Vietnamese rather than protocol names.
- The gateway describes the planned interactive Self-Test: a virtual caller plays
  scripted audio turn by turn, and the user replies through the microphone within
  that sample conversation. Playback, capture and real AI integration remain future
  work; Self-Test currently provides the catalogue, disclosure, simulated Workspace,
  warning/evidence detail and event-based result report.
  The illustrative process repeats automatically in a 7.2-second cycle with
  sequential highlights, input waves, scanning, and a brief reset. It has no
  playback controls and becomes completely static under reduced motion.

## Unit test layout

Group unit/component tests by feature rather than putting every file directly in
`tests/unit/`:

```text
tests/unit/
  foundation/    Gateway, navigation, shared UI, environment and design tokens
  self-test/     Scenarios, playback, backend adapters, workspace and reports
  audio/         Continuous calls, microphone capture and voice activity
  engine-test/   Engine test page, traces and diagnostics UI
  live-test/     Two-device live flows, domain and mock authority
  media-device/ Device preflight and media-device services
```

Keep feature-specific fixtures beside their consumers, such as
`tests/unit/self-test/fixtures.ts`. Only cross-feature setup belongs in
`tests/setup.ts`. Vitest already discovers nested test files; no runner changes
are needed. Run a focused group with `pnpm exec vitest run tests/unit/audio`, or
run all groups with `pnpm test`. Tests use injected or mocked providers; this
suite does not establish real provider or physical-device readiness.

## Dependencies and current limitations

Live Test provides the two-device entry, session creation, QR/link/code invitations and interactive device/audio checking. Microphone permission and levels are simulated; output testing uses a local synthesized cue. The gateway labels it as UI simulation. A server process shares the in-memory mock authority for invite inspection across browsers; the second-device Join flow reserves the guest slot on explicit action, while calls and microphone access remain future work. See [the create-session notes](docs/live-test-create-session.md) for lifecycle and dependency details.

Next/React provide the runtime; Radix is limited to Slot, Dialog (Sheet), Tabs, Accordion and Tooltip. Lucide provides a single icon system. Zod validates the environment. `class-variance-authority`, `clsx` and `tailwind-merge` support primitives; there is no second UI kit. Primitives are maintained directly in the repository with `components.json` for shadcn. Toast is not added because no toast behavior is needed yet.

TanStack Query, Zustand, React Hook Form, MSW, animation libraries, AI/RTC provider SDKs and telemetry are not needed yet. Add them only when the corresponding task requires them.

ESLint 9.39.5 has a registry deprecation warning but is still required by the peer ranges of lint plugins in `eslint-config-next`. TypeScript 6.0.3 was selected because the parser does not yet support TypeScript 7. Do not force peer dependencies; upgrade them together when the plugins support it. The lockfile records the tested versions.

The CSP uses Next's documented static configuration, with `unsafe-inline` for scripts/styles and no `unsafe-eval` in production. It is not a strict nonce-based CSP. Reassess it against security requirements when integrating conversation data; this foundation alone does not establish readiness for public judging.

Next generates `AGENTS.md` during development to point to version-specific documentation in `node_modules/next/dist/docs/`. Keep this file local only; `.gitignore` excludes it from Git as requested by the user.
