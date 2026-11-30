# CallShield VN — Foundation Implementation Record

Date: 2026-11-30. Scope: frontend foundation; Self-Test screens and engine are not implemented.

## Post-review cleanup update

- UI copy, metadata and accessibility labels are centralized in `src/i18n/vi.ts`.
  Domain code returns keys/statuses rather than display sentences. ESLint rejects
  literal copy in JSX; technical comments and configuration errors are in English.
- All unit/component tests moved to `tests/unit/`, with setup in `tests/setup.ts`;
  E2E stays in `tests/e2e/`. The file list at the end records the initial implementation,
  not the current structure; see README for the current layout.
- Test source and CI were preserved. Generated output/cache moved to `.cache/`,
  which Git, ESLint and Prettier ignore. HTML reports are generated only in CI;
  screenshots/traces are retained only on failure. `pnpm clean:test` removes output
  without affecting source.
- The theme follows the user-supplied Scenario Lab image, with §3.3 of the source of
  truth updated accordingly: navy text, teal actions and pale blue/aqua surfaces.
  The reference image does not expand scope into implementing Scenario Lab.
  Existing primitives are reused instead of adding another UI kit.
- Official references: [shadcn components](https://ui.shadcn.com/docs/components)
  and [CSS-variable theming](https://ui.shadcn.com/docs/theming).
  Card, Badge, Button, Tabs, Sheet, Accordion and Tooltip fit the current foundation.
  A feature-specific ScenarioCard must be composed from primitives; the UI kit
  does not supply product-specific AI logic or a scenario catalogue.
- Post-cleanup verification: typecheck, lint, formatting and production build passed,
  along with 32 unit/component tests and 10 E2E tests. Direct lint-guard checks
  confirmed that hardcoded JSX text, string expressions and aria-labels are rejected,
  while dictionary copy is accepted. E2E measured actual CTA contrast at a minimum
  of 4.5:1. The gallery was inspected in a browser and the temporary server stopped.

## Source of truth and decisions

- Use [05_frontend.md](05_frontend.md), as previously confirmed by the user, and the [audit report](frontend-audit.md). The frontend-sot.md path still does not exist; no duplicate document is created.
- The standalone Next.js application was initially placed at the repository root. It has since moved to `frontend/` so a backend can live beside it; its source, tests, docs and POC are kept with the frontend.
- Next 16.4.6, React 19.3.1, strict TypeScript 6.0.3, CSS-first Tailwind 4.3.5 and pnpm 11.25.0. Versions and the dependency tree are recorded in package.json and pnpm-lock.yaml.
- Use only the Radix primitives required for shadcn/ui: Slot, Dialog/Sheet, Tabs, Accordion and Tooltip. Button/Badge use variants; Card/Alert/Skeleton are simple semantic components. Toast is not added because no behavior requires it.
- Be Vietnam Pro uses next/font/google with the Vietnamese subset and is self-hosted by the application after build. Network access is needed only to fetch the font at build time, not in users' browsers.
- CSS preserves all source-of-truth color/radius/shadow tokens. It includes typography scales, 480/768/1024/1280/1536px breakpoints, 2px focus outlines and controls of at least 44×44px. Components contain no direct brand/risk color codes.
- PublicHeader shares navigation data between desktop and mobile Sheet. Sheet supports focus trapping, Escape and focus restoration. The shell includes a skip link, main landmark, vi language metadata, reduced motion and text/icon status indicators.
- Self-Test/Live/Auto Demo flags default to false: unavailable routes must be hidden under §4. Enabled flags open preparation placeholders only. No Scenario Lab, Workspace, timeline, call or demonstration is implemented.
- Zod validates public variables when Next reads its configuration; booleans accept only true/false. Invalid values fail startup/build without disclosing values in errors. Navigation and server route guards share flags; disabled routes return 404 on direct access.
- ServiceHealthBadge defaults to unknown. ExecutionModeBadge does not infer real AI from mode/config; backend domain verification must cover all five stages. No backend adapter supplies verification in this version.
- The /dev/components gallery runs only with NODE_ENV=development, is absent from public navigation and returns 404 in production. Gallery examples omit the generic UI-simulation badge.
- Existing documents, including the audit, were not reformatted during the initial implementation. Next generates AGENTS.md during development; it was retained and its bundled version-specific guidance read.

## Initial implementation verification

| Command                                    | Result                                                                                |
| ------------------------------------------ | ------------------------------------------------------------------------------------- |
| pnpm add / pnpm add -D                     | Foundation dependencies installed; versions adjusted after checking peer ranges       |
| pnpm peers check                           | Passed after selecting TypeScript 6 and ESLint 9; no forced or ignored peer conflicts |
| pnpm install --frozen-lockfile             | Passed; lockfile matches the manifest                                                 |
| pnpm typecheck                             | Passed: Next route type generation and strict TypeScript                              |
| pnpm lint                                  | Passed, zero warnings; initial PostCSS configuration warning corrected                |
| pnpm format:check                          | Pass                                                                                  |
| pnpm test                                  | Passed: 32 tests in six files                                                         |
| pnpm build, all three feature flags=false  | Passed: production build with Turbopack and route prerendering                        |
| pnpm exec playwright install chromium      | Passed: Chromium/headless shell and FFmpeg installed                                  |
| Isolated Playwright Tooltip, repeat-each=3 | Passed: 3/3 after separating keyboard checks from the scroll-restoration sequence     |
| pnpm test:e2e                              | Passed: 9/9 browser tests in the final initial-implementation run                     |
| git diff --check                           | Pass                                                                                  |

Unit/component tests cover environment validation, navigation filtering, execution-mode and degraded-service labels, keyboard tabs/accordion, Sheet focus restoration, error-boundary reset without disclosing raw errors, and direct CSS token comparison against the source of truth. An initial escaping error in the token test was corrected; the test now compares actual values rather than skipping assertions.

Browser tests cover production with flags disabled and development with flags enabled; route status 404/200, mobile navigation, focus trapping, skip link, focus outline, target sizes, keyboard Tooltip and overflow at 390×844, 768×1024, 1280×800 and 1440×900. Desktop shell and mobile gallery screenshots were inspected directly. This is not a comprehensive WCAG audit or a Safari/Firefox test matrix.

The post-build E2E run found an unstable Tooltip assertion: focusing an element after Sheet scrolling caused Radix to close the tooltip on a scroll event. Adding scrollIntoView alone did not solve it. Focus/scroll events were observed, the Radix implementation inspected, and Tooltip interaction separated into an independent keyboard test while preserving open, close and focus assertions. No fixed delay or primitive change was added merely to make tests pass.

## Limitations and next steps

- No blockers remain for running the foundation. Product features are still unimplemented and disabled by default.
- Public environment variables and flags are bundled at build time; changes require a development restart or a production rebuild/redeploy. No remote flag service is implemented.
- ESLint 9 has a registry deprecation warning. It matches the peer ranges of React/import/accessibility plugins in the Next configuration; ESLint 10 and TypeScript 7 do not yet have coordinated support. Upgrade the plugin set together when compatible.
- CSP follows Next's static configuration, retaining unsafe-inline for scripts/styles and excluding unsafe-eval in production. No strict nonce CSP is claimed; reassess when integrating conversation data.
- No backend, pipeline, health adapter or new policy rules are implemented. The audit's next step is a separate domain/event-contract and reducer task; this foundation does not expand product scope.
- A CI workflow was added and its corresponding commands passed locally. The workflow has not run on GitHub; no commit, push or PR was created.

## Initial implementation file changes

The only existing file modified during the initial implementation was .gitignore. The frontend-audit.md document predated that task and was preserved. New foundation files from that implementation are listed below.

- [.env.example](../../.env.example)
- [.github/workflows/ci.yml](../../.github/workflows/ci.yml)
- [.nvmrc](../.nvmrc)
- [.prettierignore](../.prettierignore)
- [.prettierrc.json](../.prettierrc.json)
- [AGENTS.md](../../AGENTS.md)
- [README.md](../README.md)
- [components.json](../components.json)
- [docs/frontend-foundation.md](../docs/frontend-foundation.md)
- [eslint.config.mjs](../eslint.config.mjs)
- [next-env.d.ts](../next-env.d.ts)
- [next.config.ts](../next.config.ts)
- [package.json](../package.json)
- [playwright.config.ts](../playwright.config.ts)
- [pnpm-lock.yaml](../pnpm-lock.yaml)
- [postcss.config.mjs](../postcss.config.mjs)
- [src/app/demo-stage/page.tsx](../src/app/demo-stage/page.tsx)
- [src/app/dev/components/page.tsx](../src/app/dev/components/page.tsx)
- [src/app/error.tsx](../src/app/error.tsx)
- [src/app/globals.css](../src/app/globals.css)
- [src/app/layout.tsx](../src/app/layout.tsx)
- [src/app/live/create/page.tsx](../src/app/live/create/page.tsx)
- [src/app/loading.tsx](../src/app/loading.tsx)
- [src/app/not-found.tsx](../src/app/not-found.tsx)
- [src/app/page.tsx](../src/app/page.tsx)
- [src/app/self-test/page.tsx](../src/app/self-test/page.tsx)
- [src/components/branding/shield-mark.tsx](../src/components/branding/shield-mark.tsx)
- [src/components/dev/foundation-gallery.tsx](../src/components/dev/foundation-gallery.tsx)
- [src/components/feedback/app-error-state.test.tsx](../src/components/feedback/app-error-state.test.tsx)
- [src/components/feedback/app-error-state.tsx](../src/components/feedback/app-error-state.tsx)
- [src/components/feedback/empty-state.tsx](../src/components/feedback/empty-state.tsx)
- [src/components/feedback/execution-mode-badge.tsx](../src/components/feedback/execution-mode-badge.tsx)
- [src/components/feedback/service-health-badge.tsx](../src/components/feedback/service-health-badge.tsx)
- [src/components/feedback/status-badges.test.tsx](../src/components/feedback/status-badges.test.tsx)
- [src/components/layout/page-container.tsx](../src/components/layout/page-container.tsx)
- [src/components/layout/public-header.tsx](../src/components/layout/public-header.tsx)
- [src/components/ui/accordion.tsx](../src/components/ui/accordion.tsx)
- [src/components/ui/alert.tsx](../src/components/ui/alert.tsx)
- [src/components/ui/badge.tsx](../src/components/ui/badge.tsx)
- [src/components/ui/button.tsx](../src/components/ui/button.tsx)
- [src/components/ui/card.tsx](../src/components/ui/card.tsx)
- [src/components/ui/primitives.test.tsx](../src/components/ui/primitives.test.tsx)
- [src/components/ui/sheet.tsx](../src/components/ui/sheet.tsx)
- [src/components/ui/skeleton.tsx](../src/components/ui/skeleton.tsx)
- [src/components/ui/tabs.tsx](../src/components/ui/tabs.tsx)
- [src/components/ui/tooltip.tsx](../src/components/ui/tooltip.tsx)
- [src/domain/shared/navigation.test.ts](../src/domain/shared/navigation.test.ts)
- [src/domain/shared/navigation.ts](../src/domain/shared/navigation.ts)
- [src/domain/shared/status.ts](../src/domain/shared/status.ts)
- [src/infrastructure/config/env.test.ts](../src/infrastructure/config/env.test.ts)
- [src/infrastructure/config/env.ts](../src/infrastructure/config/env.ts)
- [src/infrastructure/config/require-feature.ts](../src/infrastructure/config/require-feature.ts)
- [src/lib/cn.ts](../src/lib/cn.ts)
- [src/test/design-tokens.test.ts](../src/test/design-tokens.test.ts)
- [src/test/setup.ts](../src/test/setup.ts)
- [tests/e2e/development.spec.ts](../tests/e2e/development.spec.ts)
- [tests/e2e/production.spec.ts](../tests/e2e/production.spec.ts)
- [tsconfig.json](../tsconfig.json)
- [vitest.config.ts](../vitest.config.ts)
