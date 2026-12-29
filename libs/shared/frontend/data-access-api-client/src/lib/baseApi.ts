import {
  BaseQueryFn,
  createApi,
  FetchArgs,
  fetchBaseQuery,
  FetchBaseQueryError,
} from '@reduxjs/toolkit/query/react';
import { getApiBaseUrl } from './apiConfig';

export const ApiKey = 'api';

// The session cookie authenticates requests. App and API share one origin, so
// fetch's default `same-origin` credentials mode sends it.
const rawBaseQuery = fetchBaseQuery({ baseUrl: '' });

// Resolves the base URL per request (fetchBaseQuery only accepts a static
// string) so `setApiBaseUrl()` takes effect at runtime. Default behavior is
// unchanged: with no runtime override, `getApiBaseUrl()` returns the
// build-time VITE_API_BASE_URL define (or '' for same-origin).
const dynamicBaseQuery: BaseQueryFn<
  string | FetchArgs,
  unknown,
  FetchBaseQueryError
> = (args, api, extraOptions) => {
  const base = getApiBaseUrl().replace(/\/+$/, '');
  if (!base) return rawBaseQuery(args, api, extraOptions);

  const prepend = (url: string) =>
    `${base}${url.startsWith('/') ? '' : '/'}${url}`;
  const adjusted =
    typeof args === 'string'
      ? prepend(args)
      : { ...args, url: prepend(args.url) };
  return rawBaseQuery(adjusted, api, extraOptions);
};

export const baseApi = createApi({
  reducerPath: ApiKey,
  baseQuery: dynamicBaseQuery,
  endpoints: () => ({}),
});

export const apiReducer = baseApi.reducer;
export const apiMiddleware = baseApi.middleware;
