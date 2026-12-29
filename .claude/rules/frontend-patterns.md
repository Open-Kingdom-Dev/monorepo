# Frontend Patterns (React + Redux Toolkit + RTK Query)

## Redux Store Structure

The canonical store shape uses one reducer key per domain, all defined as named constants:

```
store.api           (ApiKey)            — RTK Query cache (backend API)
store.logger        (LoggerKey)         — client-side log entries
store.notifications (NotificationKey)   — UI notification queue
store.datagrid      (DataGridKey)       — AG Grid persisted state
store.catFactsApi   (CatFactsApiKey)    — external API cache
```

Always use the exported `*Key` constants as reducer keys — never hardcode strings.

## Redux Slice Pattern

```typescript
import { createSlice, PayloadAction } from '@reduxjs/toolkit';

interface MyState {
  items: string[];
  loading: boolean;
}

const initialState: MyState = { items: [], loading: false };

export const mySlice = createSlice({
  name: 'my-feature',
  initialState,
  reducers: {
    addItem(state, action: PayloadAction<string>) {
      state.items.push(action.payload);
    },
    setLoading(state, action: PayloadAction<boolean>) {
      state.loading = action.payload;
    },
  },
});

export const { addItem, setLoading } = mySlice.actions;
export const MyKey = mySlice.name;
export const myReducer = mySlice.reducer;

// Selectors
export const selectItems = (state: { [MyKey]: MyState }) => state[MyKey].items;
```

## RTK Query — Extending the Base API

API endpoints are auto-generated from OpenAPI specs via `npm run client:generate-all`. The generated code injects endpoints into `baseApi` using `injectEndpoints`:

```typescript
import { baseApi } from '@open-kingdom/shared-frontend-data-access-api-client';

export const myApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getItems: builder.query<Item[], void>({
      query: () => '/items',
      providesTags: ['Item'],
    }),
    createItem: builder.mutation<Item, CreateItemDto>({
      query: (body) => ({ url: '/items', method: 'POST', body }),
      invalidatesTags: ['Item'],
    }),
  }),
});

export const { useGetItemsQuery, useCreateItemMutation } = myApi;
```

Never create a new `createApi()` instance for the backend — always use `baseApi.injectEndpoints()`.

## Auth State

The session lives in an httpOnly cookie that JavaScript can't read. Account data comes only from the `/auth/me` query; never copy it, or any token, into Redux or `localStorage`.

```typescript
import { useAuthControllerGetMeQuery } from '@open-kingdom/shared-frontend-data-access-api-client';

const { data: user, error } = useAuthControllerGetMeQuery();
const signedOut = !!error && 'status' in error && error.status === 401;
```

`useAuthControllerLoginMutation` sets the cookie and refetches `/auth/me`. Check permissions with `useHasPermission(resource, action)`.

## Logging

```typescript
import { logInfo, logWarn, logError } from '@open-kingdom/shared-frontend-data-access-logger';
import { useDispatch } from 'react-redux';

const dispatch = useDispatch();
dispatch(logInfo('User action performed'));
dispatch(logError('Something failed'));
```

## Notifications

```typescript
import { addNotification } from '@open-kingdom/shared-frontend-data-access-notifications';

dispatch(
  addNotification({
    message: 'User created successfully',
    type: 'success',
    duration: 3000,
  })
);
```

## Theming

There is no theme provider. `ui-theme` exports `cn`, `initializeColorMode`, `useColorMode`, `getColorMode`, `getResolvedColorMode`, `setColorMode` and the `ColorMode` type (`'light' | 'dark' | 'system'`); colors come from CSS variables that the shared `styles.css` maps to Tailwind classes (see Tailwind Setup below). Light/dark mode is a `.dark` class on `<html>`, persisted in `localStorage` under `theme-mode`.

### Applying the Saved Mode at Startup

```tsx
// main.tsx, before createRoot(...).render(...)
import { initializeColorMode } from '@open-kingdom/shared-frontend-ui-theme';

initializeColorMode();
```

It applies the saved mode, follows OS changes in `system` mode and syncs changes across tabs; its return value removes those listeners.

`index.html` also carries an inline `<head>` script that adds `.dark` before first paint, to avoid a light-to-dark flash (see the `ui-theme` README).

### Reading and Toggling the Mode in Components

```tsx
import { useColorMode } from '@open-kingdom/shared-frontend-ui-theme';

function MyComponent() {
  const { mode, resolvedMode, setMode } = useColorMode();
  return <button onClick={() => setMode(resolvedMode === 'light' ? 'dark' : 'light')}>Toggle</button>;
}
```

### Tailwind Color Classes

Always use semantic token classes (`bg-primary`, `text-primary-foreground`, `bg-background`, `text-muted-foreground`, `border-input`, `bg-destructive`, etc.) — never hardcoded hex values. Tokens have no numeric shades (`bg-primary-500` does not exist); use opacity modifiers like `bg-primary/50` instead. Merge conditional classes with `cn()`.

### Tailwind Setup (Tailwind CSS 4)

There is no JavaScript preset or `tailwind.config.js`. Add `tailwindcss()` from `@tailwindcss/vite` to the Vite plugins, then import Tailwind and the shared theme in the app's main CSS (adjust `source()` to the app's source directory):

```css
@import 'tailwindcss' source('./src');
@import '@open-kingdom/shared-frontend-ui-theme/styles.css';
```

The theme stylesheet registers installed `@open-kingdom` packages' `dist` files as sources. Workspace libraries resolved to TypeScript source need an explicit `@source` in the app stylesheet — see `apps/demo-scaffold/styles.css` and the `ui-theme` README.

## DataGrid Component

```tsx
import { DataGrid, GridApi } from '@open-kingdom/shared-frontend-ui-datagrid';
import { useRef } from 'react';
import { ColDef } from 'ag-grid-community';

const colDefs: ColDef[] = [
  { field: 'id', headerName: 'ID' },
  { field: 'email', headerName: 'Email' },
];

function MyTable({ rows }: { rows: User[] }) {
  const gridRef = useRef<GridApi | null>(null);

  return <DataGrid ref={gridRef} columnDefs={colDefs} rowData={rows} enableRowSelection enableStatePersistence storageKey="users-grid" />;
}
```

## Component File Conventions

- Export components from the library's `index.ts`
- Co-locate styles as Tailwind classes inline

## Error Boundary

Use the error boundary from `feature-error-autologger` to wrap critical UI sections:

```tsx
import { ErrorBoundary } from '@open-kingdom/shared-frontend-feature-error-autologger';

<ErrorBoundary fallback={<ErrorFallback />}>
  <CriticalComponent />
</ErrorBoundary>;
```

## Environment Variables (Frontend)

Use `@open-kingdom/shared-poly-util-env-config` for type-safe access:

```typescript
import { createConfigService, createBrowserEnvAdapter } from '@open-kingdom/shared-poly-util-env-config';

const config = createConfigService(['VITE_API_BASE_URL', 'VITE_APP_NAME'] as const, createBrowserEnvAdapter(import.meta));

export const API_BASE_URL = config.get('VITE_API_BASE_URL', 'http://localhost:3000');
```
