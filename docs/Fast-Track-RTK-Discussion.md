# Fast-Track Toolchain — RTK Discussion Brief

> **Status:** resolved (discussed 2026-11-20). Outcomes are recorded in the [RTK decision log](Fast-Track-RTK-Decisions-Mubarek.md); store composition is D25 in [Fast-Track-Toolchain.md](Fast-Track-Toolchain.md). The questions and leans below are kept as the pre-discussion record; where a decision differs from the lean, the decision log wins.

## Starting rule (D19, agreed as the baseline)

| State kind                 | Where it goes                 | Examples                                            |
| -------------------------- | ----------------------------- | --------------------------------------------------- |
| Server data                | **RTK Query** cache           | users, records, lookups, anything from our API      |
| Cross-cutting client state | **Redux slice**               | auth UI status, notifications, user preferences     |
| Shareable view state       | **URL** (search params)       | filters, sort, pagination, selected tab             |
| Local UI state             | **`useState` / `useReducer`** | open/closed, hover, wizard step, unsaved form input |

Test for a slice: _will more than one distant component read or write it, and does it outlive the component that created it?_ If not, it's local.

## Where ok-monorepo is today

- RTK 2.11, react-redux 9. `react-hook-form` and `zod` are installed. No redux-persist, no MSW.
- Root store (`libs/demo-scaffold/frontend/feature-root-store`): `logger`, `notifications`, `api`, `auth`, `catFactsApi` reducers, plus auth hydration/listener, logger, and RTK error-autologger middleware. `createRootStore()` takes no arguments, so a feature lib can't add its reducer without editing the store lib.
- Auth persists through `storagePersistence(localStorage)` (in `apps/demo-scaffold/app/store.config.ts`).
- `ui-datagrid` exports its own Redux slice (`DataGridKey`), but nothing registers it in the root store. That's also a `ui-*` lib owning Redux, which breaks our boundary rule. `ui-data-table` keeps the same kind of state in `localStorage` instead.
- The logger slice keeps every log entry forever (no cap), and uses `Date.now()` as the id, which can collide.
- Theme mode lives in `localStorage` (`ui-theme`), not Redux.

## Questions to settle

Each has options and a lean. The lean is a starting point, not a verdict.

### 1. How do feature libraries add their reducers?

| Option                                                                    | Pros                                                                  | Cons                                                       |
| ------------------------------------------------------------------------- | --------------------------------------------------------------------- | ---------------------------------------------------------- |
| App owns `configureStore` and imports each slice (today, via a fixed lib) | Explicit, easy to read                                                | Every new feature edits the store. Agents must remember to |
| RTK 2 `combineSlices` + `slice.injectInto` / `withLazyLoadedSlices`       | Features register themselves, slices can lazy-load with routes, typed | Newer API, fewer examples for LLMs to copy                 |

**Decided (D25, 2026-12-15):** explicit registration in the app's `store.ts`, plus a test that fails on unregistered slices. Claude Code writes most of the code: one file shows the whole store, and a missed step fails a test instead of failing silently at runtime. Injection's parallel-agent benefit is small, since §5.4 keeps store-touching items sequential.

_Earlier lean:_ `combineSlices` with injection, so one agent could add a feature without touching the store file.

### 2. Grid/table state (columns, sort, filters)

| Option         | Good for                                              | Cons                                                           |
| -------------- | ----------------------------------------------------- | -------------------------------------------------------------- |
| Redux slice    | Cross-component reads                                 | Lost on reload unless persisted. A `ui-*` lib shouldn't own it |
| URL            | Filters/sort/page: shareable links, back button works | Long URLs, not for column layout                               |
| `localStorage` | Column order/width/visibility (a personal preference) | Per device                                                     |

**Lean:** split it. Filters/sort/page go in the URL, column layout goes in `localStorage`, and Redux holds none of it. Remove the slice from `ui-datagrid`, and decide whether we need two table libs (AG Grid `ui-datagrid` and TanStack `ui-data-table`) or pick one as the default.

### 3. Client logs in Redux

| Option                                               | Pros                                                 | Cons                                                 |
| ---------------------------------------------------- | ---------------------------------------------------- | ---------------------------------------------------- |
| Keep in Redux (today)                                | Visible in devtools, easy to read from a debug panel | Grows forever, fills devtools/time-travel with noise |
| Capped ring buffer in Redux                          | Keeps the upsides                                    | Still in every state snapshot                        |
| Outside the store (module buffer + flush to backend) | Store stays lean                                     | Debug UI needs its own hook                          |

**Lean:** cap it now (e.g. the last 200 entries, with a proper id). Discuss moving logs out of the store later.

### 4. Auth session in the store, given server sessions (D13)

- No token in JavaScript or Redux. The session cookie is httpOnly and never visible to JS.
- ~~The auth slice holds the user, their permissions and the CSRF token, all from `GET /auth/me`.~~ Superseded, see below.
- On load: call `/auth/me` to rehydrate. A 401 goes to login. Drop `localStorage` persistence.
- Cross-tab: logout in one tab logs out the others (`BroadcastChannel`). In or out for v1?

**Lean:** as above, with cross-tab logout in v1 (it's small).

**Decided ([decision log](Fast-Track-RTK-Decisions-Mubarek.md)):** RTK Query owns `GET /auth/me`. Components read the user, permissions and CSRF token from that query; there's no copy of the account in Redux. A Redux slice may hold transient auth UI status only (e.g. "signing out"). `baseApi`'s `prepareHeaders` reads the CSRF token from the cached `/auth/me` result. Login invalidates the `/auth/me` tag so the new session's token is fetched. A 401 from `/auth/me` on a fresh load means signed out: show login, no reset. When a session that existed ends (logout, a 401 from any other endpoint, or a 401 from `/auth/me` after it had succeeded), dispatch `baseApi.util.resetApiState()` so no account data survives the session; the refetched `/auth/me` then gets the plain signed-out 401, so it doesn't loop. On logout, broadcast it so other tabs do the same. Cross-tab logout is in v1.

### 5. Forms

| Option                                     | Pros                                                                   | Cons                                                |
| ------------------------------------------ | ---------------------------------------------------------------------- | --------------------------------------------------- |
| `useState` per field                       | Nothing to learn                                                       | Validation and dirty-state code repeated everywhere |
| `react-hook-form` + `zod` (both installed) | Validation schema shared with types, few re-renders, LLMs know it well | One more pattern to learn                           |
| Form state in Redux                        | Survives navigation                                                    | Almost never worth it                               |

**Lean:** `react-hook-form` + `zod` as the house form pattern. "Forms library" was on the post-v1 list, but both are already installed and admin forms (invite, role) need it in v1.

### 6. What persists across reload?

**Lean:** theme and table layouts persist (`localStorage`). The session persists through the session cookie. Filters persist through the URL. Nothing else does. No redux-persist.

### 7. RTK Query conventions

- Tag naming (`'User'`, `{ type: 'User', id }`, `'LIST'`) and who invalidates what.
- Optimistic updates (`onQueryStarted`) only for toggles and reorders. Everything else waits for the server.
- Polling vs. refetch-on-focus defaults.
- Do generated endpoints get tags automatically (codegen config), or are they added by hand with `enhanceEndpoints`? (`api-enhancements.ts` exists.)

**Lean:** set tags centrally in `api-enhancements.ts` per generated endpoint group, and keep refetch-on-focus on.

### 8. Realtime (post-v1, but shapes v1)

Pushed updates should write into the RTK Query cache (`onCacheEntryAdded` / `updateQueryData`), whatever the transport (WebSocket, SSE, iframe `postMessage`). The rule is: no parallel store for realtime data. Agree?

### 9. Testing state

- Reducers and selectors: unit tests (per the agreed split).
- RTK Query: covered by e2e against twins. Do we want MSW for component tests, or skip it?

**Lean:** skip MSW in v1. e2e covers the API paths.

### 10. RTK Query vs. openapi-react-query (raised by Mubarek)

Proposal: use openapi-react-query (a thin wrapper over TanStack Query + `openapi-fetch`) so a future framework move is cheaper.

- **Portability is roughly a wash.** openapi-react-query is React-only; openapi-ts has no Vue/Angular/Svelte wrapper. RTK Query's core (`@reduxjs/toolkit/query`) is UI-agnostic too, with an Angular binding (`ngrx-rtk-query`, community). Either way a framework move rewrites the call sites and keeps the generated types.
- **The realistic move is Angular** (post-v1 evaluation, D2), and that would likely apply to new apps, not migrate existing ones.
- **Switching cost:** replace the codegen plugin (built on `@rtk-query/codegen-openapi`), `baseApi`, auth hydration, error autologger, and the planned CSRF header, 401 handling and realtime-into-cache paths.
- **Two libraries anyway:** Redux stays for auth, notifications and logs (D19), so we'd run two caches — the "accidentally use both" risk, built in.
- **Fair points:** TanStack Query is more widely used and its devtools are good; keeping generated API types framework-agnostic is worth doing (RTK codegen already emits plain TS types).

**Lean:** keep RTK Query (D18). Enforce one library with an ESLint `no-restricted-imports` rule (§6.1).

## Outcome checklist

Outcomes and reasoning are in the [RTK decision log](Fast-Track-RTK-Decisions-Mubarek.md).

- [x] D19 confirmed; "auth" narrowed to auth UI status (account data lives in RTK Query)
- [x] Store composition approach chosen (Q1) → D25
- [x] Grid state + one-vs-two table libs decided (Q2): URL / `localStorage` / local state, table-owned Redux slice removed; TanStack Table default, AG Grid kept for richer grids → ok-monorepo issue for removing the slice
- [x] Logger cap (Q3): latest 200 entries, unique IDs, no persistence → ok-monorepo issue
- [x] Auth store shape + cross-tab (Q4): RTK Query owns `/auth/me`; cross-tab logout in v1
- [x] Form pattern (Q5): React Hook Form + Zod
- [x] Persistence list (Q6): session cookie, theme and column layouts in `localStorage`, view state in URLs; no redux-persist
- [x] RTK Query conventions (Q7): handwritten `enhanceEndpoints` in `api-enhancements.ts`; server-confirmed by default; refetch on focus/reconnect, polling opt-in
- [x] Realtime rule (Q8): push events update or invalidate the RTK Query cache
- [x] MSW yes/no (Q9): deferred for v1
- [x] Data-fetching library confirmed (Q10): RTK Query
