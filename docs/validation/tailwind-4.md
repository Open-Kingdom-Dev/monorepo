# Tailwind 4 migration — #223 / #218

## Consumer migration

Use Tailwind CSS 4.3+ and the shared theme's CSS entry point. Tailwind 3 and the old JavaScript preset export are no longer supported. Existing HSL token names and semantic component variants remain available. See [the consumer setup guide](../../libs/shared/frontend/ui-theme/README.md).

The demo uses `@tailwindcss/vite`, explicit frontend workspace sources, and the same theme CSS export as external consumers. Published CSS registers scoped frontend package JavaScript artifacts with recursive `@source` patterns. The existing `tailwindcss-animate` plugin runs through CSS `@plugin`; tailwind-merge 3 remains compatible. Shadow, gradient, shrink, and focus-outline classes were migrated to Tailwind 4 equivalents.

Theme preference now supports light, dark, and system (the default). Initialization and the anti-flash script agree on the effective mode. Explicit choices persist across reloads; system mode follows OS changes. Storage events update other tabs, and blocked writes retain an in-memory preference.

## Reproduce

Run from the workspace root with Node 24+ and npm dependencies installed. Chromium must be installed for the workspace's Playwright version (`npm exec playwright install chromium` if needed).

```bash
npm exec nx run-many -- -t build lint typecheck -p @open-kingdom/demo-scaffold @open-kingdom/shared-frontend-ui-theme @open-kingdom/shared-frontend-ui-primitives @open-kingdom/shared-frontend-ui-notifications @open-kingdom/shared-feature-notifications
npm exec nx run-many -- -t test -p @open-kingdom/shared-frontend-ui-theme @open-kingdom/shared-frontend-ui-primitives @open-kingdom/shared-frontend-ui-notifications @open-kingdom/shared-feature-notifications
npm exec nx run @open-kingdom/demo-scaffold:test -- --runInBand --testPathPatterns=home.spec.tsx --coverage=false
npm exec nx run @open-kingdom/source:verify-tailwind-consumer
```

The consumer target builds the packages and demo, packs four packages with `npm pack`, installs those tarballs into a fresh OS temp directory outside the workspace, and runs a production Vite build. It checks generated selectors that occur only in installed package code, then runs Chromium tests against both the isolated consumer and demo production builds. It retains the temp directory (including its lockfile and test results) and prints its path. Ports 4398 and 4399 must be available.

The fixture's CSS scans only its `src` directory plus the shared theme's package sources, preventing workspace files and test assertions from accidentally supplying component classes. Assertions cover button/input styles, toast dimensions and semantic backgrounds, feature container utilities, dialog animation/open/close, class-based dark variants, actual body colors, reload persistence, and live OS changes. The demo test also creates and dismisses a real notification.

## Results — 2026-12-04

- Nx production builds: passed for the demo and four shared packages, including dependency builds.
- Nx lint/typecheck: passed for the demo and four shared packages, including dependencies.
- Shared component tests: 11 passed; theme behavior tests: 4 passed; focused demo Home tests: 7 passed.
- Isolated consumer and production demo browser verification: 3 Chromium tests passed, including generated-selector checks.
- Validated with Tailwind CSS / Vite plugin 4.3.5, Vite 8.3.5, and Playwright 1.57.0. The passing isolated install and lockfile are retained at `/var/folders/6k/wg_kj0jx0yq8r4plc12vsfzw0000gn/T/open-kingdom-tailwind-KhkjsM` on the validation machine.
- In-app browser discovery returned no available browser; browser verification uses the automated Chromium tests above.

Validation initially caught source patterns that omitted published package classes even though workspace builds passed. The final patterns include recursive JavaScript file globs. This is the regression that connects the implementation to #218.

## Release completion still required

Local tarball validation exercises the npm package artifacts, but does not prove that a release has reached npm. After publishing the coordinated package version, repeat the same isolated install/build/browser check using registry packages:

```bash
TAILWIND_CONSUMER_VERSION=<published-version> npm exec nx run @open-kingdom/source:verify-tailwind-consumer
```

Record the published version and passing result here before closing #223 or #218. No packages were published as part of this local migration.
