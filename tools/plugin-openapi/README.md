# @open-kingdom/plugin-openapi

Nx executors for generating NestJS OpenAPI documents and RTK Query clients.
The package is part of the `platform` release group, with public npm access.

## Consumer configuration

Install the plugin as a development dependency in the consuming Nx workspace.
The Nest application supplies `@nestjs/common`, `@nestjs/core`, and
`@nestjs/swagger` version 11, plus `reflect-metadata` (`^0.1.13` or `^0.2.0`),
as peer dependencies so the plugin uses the application's Nest installation.
It must also provide its HTTP adapter (for example,
`@nestjs/platform-express`); the frontend provides Redux Toolkit, React, and
React Redux.

Add targets to the backend project's Nx configuration:

```json
{
  "targets": {
    "swagger": {
      "executor": "@open-kingdom/plugin-openapi:swagger-generate-all",
      "dependsOn": ["^build"]
    },
    "client": {
      "executor": "@open-kingdom/plugin-openapi:generate-all-client",
      "dependsOn": ["swagger"]
    }
  }
}
```

Backends are discovered under `apps/*/package.json` when `openapi` is `true`
or an object whose `enabled` field is not `false`. Each backend must export
`AppModule` from `src/app/app.module.ts` or `dist/app/app.module.js`. Source is
preferred so regeneration reflects edits to the app's own code without a build.
If source is absent, the executor uses dist and warns that it must be rebuilt
to reflect changes. Workspace libraries the app imports are not loaded from
source: they resolve to their built output, so a controller edited in a library
only appears after that library is rebuilt. The `"dependsOn": ["^build"]` above
handles this when the target sits on the backend project; if you put the target
elsewhere, build the backend's libraries before regenerating.
It logs the module path it loads and reports load errors without trying another
module, so a broken source edit cannot silently use stale dist. Generation
starts the Nest application without listening on a port, so its required
environment and services must be available. It closes the app afterward and
fails the target if any backend cannot be generated.

Optional `src/config/swagger.config.ts` exports `globalPrefix` and
`createSwaggerConfig`, returning a Nest `DocumentBuilder`. Otherwise the prefix
is `api` and a basic document title/version is used.

Schemas go into
`libs/shared/frontend/data-access-api-client/src/lib/<backend-slug>/openapi.json`.
The client executor scans that directory and generates `api.ts` alongside each
schema, plus an `index.ts`. Supply a `baseApi.ts` at the parent directory that
exports your single RTK Query `baseApi`; generated clients inject into it.
Use an app-owned module that re-exports the shared package's `baseApi` when
consuming the published API client library.

Both executors accept an optional `outputRoot`, relative to the workspace root.
It defaults to `libs/shared/frontend/data-access-api-client/src/lib`. Set the
same value on both targets to put schemas and clients in your app's layout,
and supply `baseApi.ts` in that directory. For example:

```json
{
  "targets": {
    "swagger": {
      "executor": "@open-kingdom/plugin-openapi:swagger-generate-all",
      "options": { "outputRoot": "src/api" },
      "dependsOn": ["^build"]
    },
    "client": {
      "executor": "@open-kingdom/plugin-openapi:generate-all-client",
      "options": { "outputRoot": "src/api" },
      "dependsOn": ["swagger"]
    }
  }
}
```

This writes schemas to `src/api/<backend-slug>/openapi.json` and clients to
`src/api/<backend-slug>/api.ts`, using `src/api/baseApi.ts`.

## Validation in this repository

```bash
npm run check:openapi
npm run test:openapi-package
OPENAPI_SMOKE_FRESH_INSTALL=1 npm run test:openapi-package
```

The package smoke test builds and packs the plugin, installs the tarball in a
temporary consumer outside this workspace using locked dependency versions,
and runs both executors through Nx.
It checks generated hooks and types, shared custom output paths, peer resolution,
and failure reporting. Fresh-install mode resolves dependencies without a copied
lockfile, using an independently pinned Nest version and `reflect-metadata` 0.2.
It needs npm registry access and leaves the temporary consumer path in its
output for inspection. The test never publishes a package.
