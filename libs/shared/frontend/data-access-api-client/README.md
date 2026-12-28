# @open-kingdom/shared-frontend-data-access-api-client

RTK Query base API instance and generated endpoint hooks. Requests authenticate with the backend's httpOnly session cookie; this package never sees a credential.

---

## Exports

### Base API

| Export          | Type         | Description                                          |
| --------------- | ------------ | ---------------------------------------------------- |
| `baseApi`       | `Api<...>`   | RTK Query `createApi` instance, `reducerPath: 'api'` |
| `ApiKey`        | `'api'`      | The reducer path string constant                     |
| `apiReducer`    | `Reducer`    | `baseApi.reducer` — add to store under `ApiKey`      |
| `apiMiddleware` | `Middleware` | `baseApi.middleware` — add to store middleware chain |

---

## Base API Behavior

- The base URL is resolved **per request**: a runtime override set via `setApiBaseUrl()` wins,
  else the build-time `process.env.VITE_API_BASE_URL` define, else `''` (same-origin relative)
- The browser sends the session cookie with same-origin requests. The app and API must share one origin
- `endpoints` is empty (`endpoints: () => ({})`) — extended via `baseApi.injectEndpoints()` in generated code
- Generated endpoint hooks are auto-injected at import time via `import './lib/demo-scaffold-backend/api'` in `src/index.ts`

### Dynamic base URL (embedded hosts)

Hosts that mount the backend at a path only known at runtime (e.g. `/api/app/{instance-id}`)
call `setApiBaseUrl()` before (or after — it takes effect on the next request) creating the
store:

```ts
import { setApiBaseUrl } from '@open-kingdom/shared-frontend-data-access-api-client';

setApiBaseUrl('/api/app/my-instance'); // origin/mount path only — endpoints already embed '/api/...'
```

- Pass `undefined` to restore the build-time default; `getApiBaseUrl()` returns the value in effect
- The value must NOT include the `/api` suffix — every generated endpoint URL already starts with it
- Trailing slashes are tolerated; string and object (`FetchArgs`) queries are both handled

---

## Setup

### Store Registration

```typescript
import { configureStore } from '@reduxjs/toolkit';
import { ApiKey, apiReducer, apiMiddleware } from '@open-kingdom/shared-frontend-data-access-api-client';

export const store = configureStore({
  reducer: { [ApiKey]: apiReducer },
  middleware: (getDefault) => getDefault().concat(apiMiddleware),
});
```

---

## Usage Examples

### Read the current user

`GET /auth/me` is the only source of account data. Don't copy it into Redux or `localStorage`.

```tsx
import { useAuthControllerGetMeQuery } from '@open-kingdom/shared-frontend-data-access-api-client';

function Account() {
  const { data: user, isLoading, error } = useAuthControllerGetMeQuery();

  if (isLoading) return <Spinner />;
  // Check the error first: RTK Query keeps the last data after a failed refetch
  if (error && 'status' in error && error.status === 401) return <LoginForm />;
  if (error || !user) return <p>Something went wrong</p>;
  return <p>{user.email}</p>;
}
```

A 401 here means signed out. It isn't an error to report, so exclude it from error middleware (see `createRootStore` in the demo).

### Sign in

```typescript
const [login] = useAuthControllerLoginMutation();

// Sets the session cookie and refetches /auth/me
await login({ loginDto: { email, password } }).unwrap();
```

### Migrating from token auth

These exports are gone, with no replacement needed: `authSlice`, `AuthKey`, `AuthState`, `authReducer`, `setToken`, `logout`, `selectToken`, `configureAuth`, `createAuthListenerMiddleware`, `createAuthHydrationMiddleware`, `storagePersistence`, `AuthPersistence`, `AuthAdapter`, `setAuthAdapter`, `getAuthAdapter` and `createCustomHeaderAdapter`.

- `selectIsAuthenticated` → `useAuthControllerGetMeQuery()`, as above.
- `useAuthControllerGetProfileQuery` still works, but `useAuthControllerGetMeQuery` needs no permission.
- Apps that used `storagePersistence(localStorage)` leave an unused `token` key (or the custom key) behind. Remove it at startup, as the demo's `store.config.ts` does.

### Injecting endpoints (generated pattern)

```typescript
import { baseApi } from '@open-kingdom/shared-frontend-data-access-api-client';

// This pattern is used by the OpenAPI code generator plugin:
const extendedApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getUsers: builder.query<User[], void>({
      query: () => '/users',
    }),
    createUser: builder.mutation<User, CreateUserDto>({
      query: (body) => ({ url: '/users', method: 'POST', body }),
    }),
  }),
});

export const { useGetUsersQuery, useCreateUserMutation } = extendedApi;
```

---

## Testing

```bash
nx test shared-frontend-data-access-api-client
```
