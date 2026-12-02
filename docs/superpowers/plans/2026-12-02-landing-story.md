# CallShield VN landing story implementation plan

Goal: implement the supplied four-act brief while preserving consent, routes, feature flags and health gates.

Design: warm porcelain (#faf9f6), navy (#062333), existing teal (#007f89), critical red (#c42b35), neutral slate (#64748b). Be Vietnam Pro throughout; large, left-aligned editorial headlines and compact numeric telemetry. The signature is a dotted transcript-to-evidence tether. Avoid decorative stock imagery and additional font downloads.

Architecture: keep page and narrative sections server-rendered. Isolate Radix example tabs and pipeline inspection in client components. Reuse existing mode cards and their availability checks. All additional entry points use the same feature/health gate. Public references remain readable regardless of service health.

- [x] Update gateway tests for the new headline, evidence interactions, scoped claims and gated scenario links; observe expected failures.
- [x] Add the hero, static reference ledger, four narrative acts and eight scenario links. Preserve existing mode regions and process illustration.
- [x] Add accessible illustrative transcript/context tabs and pipeline inspection. No provider requests, microphone access or autoplay.
- [x] Apply scoped responsive styling and sticky existing navigation. Preserve global application tokens.
- [x] Update production assertions intentionally; verify interactions, keyboard operation, all four requested widths and reduced motion.
- [x] Run formatting, lint, typecheck, all unit and contract tests, simulation production build and complete Playwright suite. Inspect screenshots and final diff; leave protected files untouched.

Evidence reconciliation: 29 Nov feasibility results are historical, not validation of revised v2.1. Median 1,578.8 ms on six streams, outliers 3.53/4.75 s. Quote matching is transcript presence, not truth. STT 6.22% is the 11 single-speaker subset; 9.12% is all 12 clips. 0.02 ms validator/policy and 0.14 ms rules-only timings are distinct measurements, not a measured lexical-hint interval. Cost estimates $0.0338 and $0.03818 use different assumptions; disclose a range, not a blended cost breakdown. Current scheduler: 180 ms coalesce, 2,000 ms decision budget, 350 ms minimum LLM allowance.
