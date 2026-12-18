# Fast-Track Toolchain — Project Brief

> **Status:** draft v0.3 (2026-12-15: D11, D13 amended; D25 added. 2026-12-18: D19 amended, RTK discussion recorded) — living document. Decisions below are the v1 starting point, not final. Update the Decision Log when something changes; don't silently rewrite history.

## 1. Purpose

A Claude harness (top-level skill + per-item instructions + subagents) that stands up an application's foundations — user management, admin panel, theming, navigation, state, API layer, test scaffolding — so a team skips boilerplate and starts on features on day one.

The harness is **opinionated**. It doesn't offer menus of choices; it applies the house way and documents the escape hatch.

**ok-monorepo is the first source for every building block.** Only when ok-monorepo lacks a piece does the harness reach for a third-party tool or write one — and it records that gap so the piece can move into ok-monorepo for every future app.

## 2. Goals and non-goals (v1)

**Goals**

- One command in Claude Code produces a new, running, full-stack app (NestJS + React) with all v1 toolchain items wired and `npm run check-all` green.
- Each toolchain item set up by its own subagent, so the top-level session stays small.
- Instructions written as plain markdown so other LLMs/tools can follow them by hand (project is open source).
- Gaps found during setup flow back to ok-monorepo as well-formed GitHub issues.

**Non-goals for v1** (see §9 for the post-v1 list)

- Brownfield: adding/reorganising toolchain items in an existing app.
- Frontend-only or backend-only apps.
- Multi-tenancy, SSO/SAML, MFA, realtime, Postgres, CI/deploy, i18n.

### 2.1 Success measures

How we'll know it's working. Targets are proposals. Calibrate them after the pilot, then lock them in the decision log.

| Measure               | What we track                                                              | Proposed v1 target              |
| --------------------- | -------------------------------------------------------------------------- | ------------------------------- |
| Time to green         | Intake → running app, all v1 items wired, `check-all` green                | Under 1 hour, unattended        |
| Manual interventions  | Times a human had to fix or unblock a run                                  | 0 per run on a clean machine    |
| Reuse ratio           | Share of building blocks from ok-monorepo vs. built locally or third-party | Rising run over run             |
| Gap closure           | Upstream `toolchain-gap` issues opened vs. closed per quarter              | Closed ≥ opened                 |
| Repeat gaps           | Same gap hit by two different runs                                         | Trending to 0                   |
| Time to first feature | Green scaffold → first real feature merged                                 | Track a baseline from the pilot |
| Scaffold defects      | Auth/RBAC/nav bugs found in generated apps that trace back to the scaffold | 0 security-relevant             |
| Portability           | A non-Claude LLM following `tools/fast-track/README.md` completes a run    | Works, with manual steps listed |

## 3. Principles

1. **Resolution order for any building block:** (a) existing ok-monorepo library → (b) third-party package, human-approved → (c) write it in the app and file an upstream issue. Never skip (a).
2. **Compose, don't regenerate.** Follow `.claude/rules/code-generation.md` "What NOT to Generate".
3. **Opinionated defaults, documented exceptions.** Every exception is recorded in the generated app's `docs/toolchain-exceptions.md` and becomes an upstream candidate.
4. **e2e over unit.** Playwright covers every happy path the scaffold creates; unit tests only where e2e is a poor fit (§6.7).
5. **Small sessions.** The orchestrator holds the plan and results; subagents hold the file churn.
6. **Every item leaves the app working.** Green `check-all` + one conventional commit per item.

## 4. Decision log (v1)

| #   | Topic               | Decision                                                                                                                                                                                                                                                                                                                                                                                       | Revisit                                                                                                             |
| --- | ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| D1  | Output target       | New **standalone repo** (Nx workspace) consuming published `@open-kingdom/*` packages                                                                                                                                                                                                                                                                                                          | —                                                                                                                   |
| D2  | App shape           | Full-stack only (NestJS + React)                                                                                                                                                                                                                                                                                                                                                               | Post-v1: evaluate Angular — its opinionated structure may suit LLM development better                               |
| D3  | Runtime             | Claude Code first; instructions portable to other LLMs                                                                                                                                                                                                                                                                                                                                         | —                                                                                                                   |
| D4  | Harness location    | Lives in ok-monorepo so harness version tracks library versions                                                                                                                                                                                                                                                                                                                                | —                                                                                                                   |
| D5  | Interaction         | Short intake → unattended run → one review checkpoint at end                                                                                                                                                                                                                                                                                                                                   | —                                                                                                                   |
| D6  | Orchestration       | Sequential by default; items proven independent may run in parallel. Intake asks how many agents are allowed (default: as many as possible)                                                                                                                                                                                                                                                    | —                                                                                                                   |
| D7  | Definition of done  | Each item: `npm run check-all` green + one conventional commit                                                                                                                                                                                                                                                                                                                                 | —                                                                                                                   |
| D8  | Scope               | Greenfield only                                                                                                                                                                                                                                                                                                                                                                                | Post-v1: brownfield implementation/reorganisation                                                                   |
| D9  | Gaps                | Build in app, file upstream GitHub issue; human approves any new third-party dependency. Dedupe against open issues first; capped per run (D21)                                                                                                                                                                                                                                                | Tune caps after first runs                                                                                          |
| D10 | Auth methods        | Email/password + Google, invite-only, password reset                                                                                                                                                                                                                                                                                                                                           | Post-v1: SSO/SAML, MFA, magic links, self-registration                                                              |
| D11 | Authorization       | Permission-based on `util-rbac`, `admin`/`user` roles seeded. Single tenant. **Deny by default:** every backend route declares `@Public()`, `@Authenticated()` or `@RequirePermission()`, and a test fails on any route that declares none. Amended 2026-12-15 (was: a route with no permission was open to any logged-in user)                                                                | Post-v1: multi-tenancy                                                                                              |
| D12 | Admin panel         | Users list, invite, assign role, deactivate, activity log                                                                                                                                                                                                                                                                                                                                      | —                                                                                                                   |
| D13 | Session             | **Server sessions:** opaque session ID in an httpOnly, Secure, SameSite=Lax cookie; session state stored server-side. App and API on one origin. CSRF token on every state-changing request. No token in JavaScript, no refresh-and-retry. Amended 2026-12-15 (was: hybrid, access JWT in memory + rotating refresh cookie)                                                                    | Post-v1: client-chosen hosted IdP (Auth0, Keycloak, Entra ID) via backend OIDC that ends in the same session cookie |
| D14 | Component library   | ShadCN-style components in shared `ui-primitives`, themed via CSS variables. An app may vendor a single component only as a documented exception (→ upstream candidate)                                                                                                                                                                                                                        | —                                                                                                                   |
| D15 | Tailwind            | Upgrade ok-monorepo to Tailwind 4 as a separate step before theming                                                                                                                                                                                                                                                                                                                            | —                                                                                                                   |
| D16 | Theme               | Light / dark / system, brand palette from intake                                                                                                                                                                                                                                                                                                                                               | —                                                                                                                   |
| D17 | Navigation          | React Router **data-mode SPA**, sidebar + top bar shell, **one route config** drives routes, menu, guards, breadcrumbs                                                                                                                                                                                                                                                                         | Post-v1: framework mode/SSR for customer-facing apps; top-nav shell variant                                         |
| D18 | API layer           | REST + OpenAPI → RTK Query codegen only. Considered: openapi-react-query (TanStack Query + openapi-fetch); rejected — React-only, so no cheaper framework move, and adds a second cache beside Redux (D19)                                                                                                                                                                                     | Realtime needed soon after v1 (§8)                                                                                  |
| D19 | State management    | Server state → RTK Query, including the current user, permissions and CSRF token (`GET /auth/me`). Redux slices → cross-cutting client state only (auth UI status, preferences, notifications). URL → filters/sort/pagination. Local state → forms, UI toggles. Amended 2026-12-18 (was: auth in Redux); details in the [RTK decision log](Fast-Track-RTK-Decisions-Mubarek.md)                | Store composition settled in D25                                                                                    |
| D20 | Database            | SQLite + Drizzle                                                                                                                                                                                                                                                                                                                                                                               | Postgres option before production use                                                                               |
| D21 | Issue format & caps | GitHub issue template `.github/ISSUE_TEMPLATE/toolchain-gap.md` (six sections). Starting caps: **≤3 new issues and ≤5 comments per run**, configurable                                                                                                                                                                                                                                         | Caps are a guess — adjust from real runs                                                                            |
| D22 | Tests               | e2e (Playwright, twins only) covers every scaffolded happy path. Unit tests only for logic e2e covers poorly. No coverage thresholds yet                                                                                                                                                                                                                                                       | —                                                                                                                   |
| D23 | Cross-cutting in v1 | Structured logging, toasts, error boundary/autologger, env config, WCAG AA baseline (a11y is a quality bar on every item, not its own item)                                                                                                                                                                                                                                                    | —                                                                                                                   |
| D24 | Target apps         | Mostly internal-to-customer business apps; some customer-facing                                                                                                                                                                                                                                                                                                                                | Drives post-v1 priority of SSR/framework mode                                                                       |
| D25 | Store composition   | App owns `store.ts`: `configureStore` lists every reducer and middleware explicitly. No `injectInto` or lazy slices. A unit test fails if any slice with a `*Key` constant (in the app or a feature lib it uses) is missing from the store. Reason: Claude Code writes most of the code; one file shows the whole store, and a missed step fails a test instead of failing silently at runtime | If bundle size ever needs route-level lazy slices                                                                   |

## 5. Harness design

### 5.1 Shape

```
Top-level skill (orchestrator)
 ├─ intake: app name, domain, brand color, roles, agent budget
 ├─ plan: ordered list of toolchain items + which may run in parallel
 ├─ for each item → spawn subagent with that item's instruction file
 │     subagent: read instructions → reuse ok-monorepo → implement → check-all → commit → report
 ├─ collect reports; file/dedupe upstream issues (within caps)
 └─ final checkpoint: summary of what was set up, exceptions, issues filed
```

### 5.2 Draft layout (inside ok-monorepo — names are placeholders)

```
tools/fast-track/
├── README.md                       # human + other-LLM entry point (portable)
├── .claude-plugin/plugin.json      # Claude Code plugin manifest
├── skills/fast-track/SKILL.md      # orchestrator
├── agents/toolchain-item.md        # generic subagent definition
└── items/                          # one instruction file per toolchain item
    ├── 00-bootstrap.md
    ├── 10-api-layer.md
    ├── 20-state.md
    ├── 30-user-management.md
    ├── 40-theming.md
    ├── 50-navigation.md
    ├── 60-unit-tests.md
    └── 70-e2e.md
```

### 5.3 Item instruction file contract

Every `items/*.md` uses the same sections so any LLM can execute it:

1. **Purpose** — one paragraph.
2. **Inputs** — intake values and outputs from earlier items it depends on.
3. **Uses from ok-monorepo** — exact packages and exports. Required, not suggested.
4. **Steps** — ordered, concrete.
5. **Rules** — MUST / NEVER list (the opinions).
6. **Done when** — checks that must pass, e2e happy paths that must exist.
7. **Gap handling** — known gaps and what to do (build locally + issue).
8. **Depends on / parallel-safe with** — for the orchestrator's scheduling.
9. **Reference code** — which `demo-scaffold` files are **patterns to follow** and which are **showcase-only, never copy** (e.g. `localStorage` token persistence, `catFactsApi`, routes for the external-service stand-ins, the hand-written route list). If a file isn't listed, the agent asks the item's spec rather than copying it from the demo.

### 5.4 Orchestration rules

- **Agent budget:** intake asks how many concurrent agents are allowed; default = as many as possible.
- **Parallelism:** only items whose `parallel-safe with` lists each other, each in its own git worktree, merged in plan order. Sequential is the fallback whenever unsure. Most items touch the same files (`AppModule`, store, routes, layout), so expect the spine to be sequential; candidates to verify: theming ∥ API layer, unit-test ∥ e2e authoring.
- **Failure:** a subagent that can't get `check-all` green stops and reports; orchestrator does not continue past a broken item.
- **Reports:** each subagent returns: files changed, ok-monorepo pieces used, exceptions taken, gaps found (as draft issue text), commit SHA.

### 5.5 Upstream issue flow

1. Subagent drafts gap in the six-section format.
2. Orchestrator searches open ok-monorepo issues; if a match exists → comment on it (counts toward comment cap) instead of opening a new one.
3. Over the cap → write remaining drafts to the app's `docs/toolchain-gaps.md` for a human to file.
4. Every automated issue/comment carries the attribution footer from the template.

## 6. Toolchain items (v1)

Each section: what exists in ok-monorepo today, v1 scope, prerequisites, and the happy paths e2e must cover.

### 6.0 Bootstrap

- **Exists:** Nx conventions (`.claude/rules/nx-conventions.md`), `demo-scaffold` + `demo-scaffold-backend` + `demo-scaffold-e2e` as reference apps, `util-port-lease`, `util-env-config`, `util-logging`.
- **v1:** new Nx workspace, frontend app (React 19 + Vite), backend app (NestJS 11), e2e app, root npm scripts mirroring ok-monorepo (`dev`, `check-all`, `db:*`, `swagger:*`, `client:*`), `.claude/` rules carried over, logging + env config wired.
- **Publish check (done 2026-11-12):** every shared library the harness needs is on npm at `0.0.2-21`. Remaining prereqs:
  - **Codegen publication (updated 2026-11-26):** `@open-kingdom/plugin-openapi` (`tools/plugin-openapi`) is prepared for public release in the `platform` group (executors only, no generators today). Its build, runtime dependencies, and standalone execution are fixed. An isolated Nx consumer installed the packed artifact and passed schema generation, RTK Query hooks, generated-code typechecking, custom client paths, source-only backend loading, and failure reporting. **npm publication remains pending.** See [plugin usage and validation](../tools/plugin-openapi/README.md).
  - `feature-notifications` is published as `@open-kingdom/shared-feature-notifications` (no `-frontend-`). Either rename it with a deprecation path, or have item files use the real name.
  - The root store (`demo-scaffold-frontend-feature-root-store`) is app-specific and unpublished (and it's missing `"private": true`). The harness generates the store in the app instead (see the RTK brief, Q1).
  - Not yet checked: whether the published tarballs contain built output, and whether their internal dependency ranges resolve from npm. Verify with a throwaway install.

### 6.1 API layer

- **Exists:** `data-access-api-client` (`baseApi`, auth slice), OpenAPI → RTK Query codegen plugin, `feature-error-autologger`.
- **v1:** `baseApi` wired; codegen scripts working end-to-end in the new repo; global `ValidationPipe`; error autologger middleware; `baseApi` sends the CSRF token (read from the cached `/auth/me` result) in a header on every non-GET request; a 401 from `/auth/me` on a fresh load just means signed out (show login, no cache reset); only a session that existed ending (logout, a 401 from any other endpoint, or a 401 from `/auth/me` after it had succeeded) resets the RTK Query cache (`baseApi.util.resetApiState()`). After a reset, `/auth/me` refetches and gets the plain signed-out 401, so there is no request loop; the user goes to login, with no refresh-and-retry (D13).
- **Rule:** never a second `createApi()` for the backend; generated hooks only.
- **Rule:** `baseApi` calls same-origin relative URLs (`/api/...`). Never `credentials: 'include'` to another origin, and no CORS credentials on the backend.
- **Rule:** one data-fetching library. ESLint `no-restricted-imports` bans `@tanstack/react-query`, `openapi-react-query` and `openapi-fetch` in generated apps (D18).
- **Realtime constraint:** don't block it — authenticate a socket/SSE connection with the same session cookie (same origin) and check the session on connect, and keep server-pushed updates flowing into the RTK Query cache (`onCacheEntryAdded`) rather than a parallel store.

### 6.2 State management

- **Exists:** root-store composition pattern (`demo-scaffold` `store.config.ts`), `*Key` constant convention, logger + notifications slices.
- **v1:** root store with api, logger, notifications (plus an auth UI-status slice only if needed), registered explicitly in the app's `store.ts` (D25), plus the unregistered-slice test; written guidance (D19 and the [RTK decision log](Fast-Track-RTK-Decisions-Mubarek.md)) in the generated app's `.claude/rules/` so feature work follows it.
- **Rule:** an item that adds a slice registers it in `store.ts` in the same commit. The unregistered-slice test enforces it.
- **Rule:** no copy of the current user or permissions in Redux; read them from the `/auth/me` query.

### 6.3 User management & admin panel

- **Exists:** `feature-authentication` (JWT, `@Public()`, `JwtAuthGuard`), `data-access-users`, `feature-user-management` (backend + frontend, invitations), `util-rbac`, `data-access-activity-log`, Google auth emulator (twin).
- **v1:** login/logout, Google login, invite → accept, password reset, `admin`/`user` roles with permissions, admin panel (D12), seed first admin.
- **Today (checked 2026-11-12):** login survives a refresh only because the JWT is stored in `localStorage` (`storagePersistence(localStorage)`) and loaded back without checking it. When the access token expires (1h in the demo app, 60s library default), the user is effectively logged out. There's no refresh endpoint and no cookie, and `baseApi` doesn't handle a 401. No e2e test reloads the page. Any XSS can read the token.
- **Also today (checked 2026-12-15):** `PermissionGuard` lets any logged-in user reach a route that has no `@RequirePermission` (allow by default). ok-monorepo has no user deactivation, no logout endpoint and no password reset.
- **Rule:** the demo app's `localStorage` token persistence is for showcasing libraries only. It is **never** used in a toolchain-generated app. Generated apps use server sessions (D13) and nothing else. Item files must say so explicitly, so agents don't copy `apps/demo-scaffold/app/store.config.ts`.
- **Rule:** deny by default (D11). Every controller or handler declares `@Public()`, `@Authenticated()` or `@RequirePermission()`. Frontend guards are UX only.
- **Prereqs in ok-monorepo:** server sessions (D13) and the missing account pieces.
  - Sessions: `sessions` table (hashed session ID, user ID, created, last seen, expiry). Login creates one and sets the cookie; issue a new ID on login. Role changes need no rotation: the guard re-reads the user each request, so a new role applies on that user's next request. Idle timeout plus absolute lifetime. The auth guard loads the session and the user on every request and rejects inactive users.
  - CSRF: token bound to the session, returned by `GET /auth/me`, required in a header on POST/PUT/PATCH/DELETE.
  - Pre-session CSRF: login, accept-invite, password-reset request and password-reset confirm are POSTs made before a session exists, so they can't carry a token. These routes, and only these, are exempt from the token check; instead they require an `Origin` header equal to the app's own origin (simple, since app and API share one origin) and reject a missing or foreign `Origin`. Google login is protected by the OAuth `state` parameter.
  - Same origin: Vite dev proxy for `/api`; in production the SPA and API share one origin (Nest static serving or a reverse proxy).
  - Google login (D10): the backend OAuth callback creates the session. SameSite=Lax lets the redirect back carry the cookie.
  - `util-rbac`: global guard rejects routes with no access declaration; add `@Authenticated()`; a test walks every route (Nest `DiscoveryService`) and fails on any undeclared one.
  - Deactivation: `deactivatedAt` on users; deactivated users can't log in and their sessions are deleted.
  - Logout: `POST /auth/logout` deletes the session and clears the cookie. The frontend resets the RTK Query cache (`baseApi.util.resetApiState()`) and broadcasts logout (`BroadcastChannel`) so other tabs reset theirs and show the signed-out screen.
  - Password reset: single-use hashed token, short expiry, sent with `feature-email`; a reset deletes the user's other sessions.
  - Frontend: drop `localStorage` persistence. RTK Query owns `/auth/me` (user, permissions, CSRF token); components read it from the query, not a Redux copy. Login invalidates the `/auth/me` tag. On a 401, a 401 from `/auth/me` on a fresh load just means signed out (show login, no cache reset); only a session that existed ending (logout, a 401 from any other endpoint, or a 401 from `/auth/me` after it had succeeded) resets the RTK Query cache (`baseApi.util.resetApiState()`). After a reset, `/auth/me` refetches and gets the plain signed-out 401, so there is no request loop (§6.1). No account data from an ended session stays readable.
- **e2e:** login/logout; login → reload → still logged in; invite → accept → first login; admin assigns role; deactivated user is blocked, including a session already open; request without the CSRF token is rejected; cross-origin login POST is rejected; opening the app signed out calls `/auth/me` a bounded number of times and shows login; user A logs out, user B logs in without a reload, none of A's data shows; logout in one tab signs out the others; logout → back button shows login; non-admin redirected from admin pages; password reset.

### 6.4 Theming

- **Exists:** `ui-theme` (`tokens.css` CSS variables, Tailwind preset, `cn()`, color mode), `ui-primitives` (ShadCN-style: Radix + `cva`).
- **v1:** light/dark/system; brand palette from intake mapped to CSS variables; all UI from `ui-primitives`.
- **Prereq:** Tailwind 4 upgrade (D15); add "system" mode if `color-mode.ts` lacks it.
- **Rule:** semantic tokens only, no hex; vendoring a component = documented exception (D14).
- **e2e:** toggle theme, reload, theme persists; system mode follows OS preference.

### 6.5 Navigation

- **Exists:** `react-router` 7 with `createBrowserRouter`; `demo-scaffold` `app-layout.tsx`/`app-nav.tsx` (hand-written routes + separate nav).
- **v1:** one route config (`{ path, label, icon, permission, children }`) generating routes, sidebar menu, permission guards, breadcrumbs; sidebar + top bar shell (user menu, theme toggle).
- **Prereq / likely gap:** route-config + app-shell library in ok-monorepo (e.g. `shared-frontend-feature-app-shell`) — today this lives only in the demo app.
- **Rule:** frontend guards are UX only; the backend `util-rbac` check is the real one.
- **e2e:** every menu item reachable for its role; hidden items absent; direct URL to forbidden route redirects; breadcrumbs match path.

### 6.6 Unit test scaffolding

- **Exists:** Jest (backend), Vitest + RTL (frontend), test examples across libs.
- **v1:** config + setup ready; sample tests only for logic e2e covers poorly: RBAC resolver/guards, reducers/selectors, pure utilities.
- **Rule:** feature agents add unit tests only for that kind of logic.

### 6.7 e2e scaffolding

- **Exists:** `demo-scaffold-e2e` (Playwright, `byTestId`), integration test doubles / twins, port leasing.
- **v1:** Playwright project running against twins only (no real external services); all happy paths listed in §6.3–6.5; fixtures for logged-in admin/user.
- **Rule:** every later feature adds e2e for its own happy paths. e2e is preferred over unit.

## 7. Research tasks (for the next developer)

1. **Requirements listing.** Compile feature + technical requirements for the starter kit, split by internal vs customer-facing apps (D24). Start from §4 and §9; output a checklist each toolchain item can be traced against.
2. **Starter-kit research.** We've already found no kit fits wholesale. Goal is **borrowing ideas and pieces**: for each candidate (e.g. shadcn-admin, Refine, react-admin, bulletproof-react, brocoders nestjs-boilerplate, create-t3-app, plus ones already reviewed), note which parts are worth adapting into ok-monorepo and **the license** (permissive = may adapt with attribution; copyleft = ideas only).
3. **Angular evaluation** (post-v1): would Angular's opinionated structure produce better LLM-generated apps?

## 8. Open discussions

| Topic          | Question                                                                                                                                                                                                                                                  |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Auth / session | Server sessions settled (D13, 2026-12-15). Still open: plugging in a client-chosen hosted IdP (Auth0, Keycloak, Entra ID, …)                                                                                                                              |
| Realtime       | Client-dependent. One project used SSE but removed it for privacy concerns, replacing it with iframes using access-restricted parent/child messaging. Need a pattern menu (WebSocket gateway, SSE, postMessage/iframe) with privacy criteria for choosing |
| Issue caps     | Are 3 issues / 5 comments per run right?                                                                                                                                                                                                                  |
| Parallel items | Which items are actually independent (§5.4)?                                                                                                                                                                                                              |

## 9. Post-v1 roadmap (known)

Brownfield mode · multi-tenancy · SSO/SAML, MFA, magic links, self-registration · hosted IdP support · realtime · Postgres · CI pipeline · Docker/deploy (GCP?) · i18n · feature flags · analytics · framework mode/SSR + top-nav shell for customer-facing apps · frontend-only/backend-only modes · Angular evaluation · **align `demo-scaffold` with the toolchain**: move the reference app onto the same solutions a generated app uses (server sessions, route config/app shell, store composition), so it becomes a faithful reference and the showcase-only lists in item files shrink.

## 10. Getting started (suggested order)

1. Do research task 1 (requirements) — lightweight; it validates §4.
2. Land the ok-monorepo prerequisites: publish the codegen plugin and resolve the remaining publish items (6.0), Tailwind 4 (D15), server sessions with deny-by-default authorization, deactivation, logout and password reset (D13, D11, §6.3), app-shell/route-config library (6.5). Each is a normal ok-monorepo PR.
3. Write `items/00-bootstrap.md` and the orchestrator skill; get bootstrap alone producing a green repo.
4. Add items one at a time in §6 order, running the harness end-to-end after each.
5. The RTK discussion is done ([brief](Fast-Track-RTK-Discussion.md), [decision log](Fast-Track-RTK-Decisions-Mubarek.md)); write 6.2 from it. Hold the auth discussion before post-v1 auth work.
6. **After the developer review:** file the ok-monorepo prerequisites from step 2 as GitHub issues using `.github/ISSUE_TEMPLATE/toolchain-gap.md`. Hold until the review conversation has happened, since scope may change.
7. **Once `tools/fast-track/` exists:** add a pointer to this brief (and the harness entry point) in `.claude/CLAUDE.md`, so every Claude session in ok-monorepo finds it.

### Starter prompts

**Orchestrator skill**

> Read `docs/Fast-Track-Toolchain.md` and `.claude/rules/*`. Create the Claude Code plugin skeleton at `tools/fast-track/` per §5.2 and the orchestrator `SKILL.md` per §5.1 and §5.4: intake (app name, domain, brand color, roles, agent budget defaulting to max), plan, one subagent per item file, stop on red `check-all`, upstream issue flow per §5.5. Also write `tools/fast-track/README.md` so a non-Claude LLM can follow the same process by hand. Don't write item files yet beyond `00-bootstrap.md`.

**One item file**

> Read `docs/Fast-Track-Toolchain.md` §5.3 and §6.<n>. Survey the ok-monorepo libraries listed under "Exists" and read their public exports. Write `tools/fast-track/items/<file>.md` following the §5.3 contract exactly. Name real packages and exports, list MUST/NEVER rules, list the e2e happy paths from §6.<n> under "Done when". Note any gap you find as a draft issue using `.github/ISSUE_TEMPLATE/toolchain-gap.md`.
