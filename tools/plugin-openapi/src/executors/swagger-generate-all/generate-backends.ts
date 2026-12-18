import 'reflect-metadata';
import { join } from 'path';
import { readdirSync, existsSync, readFileSync } from 'fs';
import { DocumentBuilder } from '@nestjs/swagger';
import { createJiti } from 'jiti';
import { generateOpenApi } from './openapi-generator';
import type { OpenApiGeneratorOptions } from './openapi-generator';
import { DEFAULT_OUTPUT_ROOT } from '../output-root';

interface BackendModule {
  AppModule: OpenApiGeneratorOptions['appModule'];
}

interface OpenApiConfig {
  enabled?: boolean;
  outputPath?: string;
}

interface Backend {
  name: string;
  root: string;
  version?: string;
  openApiConfig?: OpenApiConfig;
}

function nameToSlug(name: string): string {
  return (name.startsWith('@') ? name.split('/').pop() ?? name : name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function findBackends(workspaceRoot: string): Backend[] {
  const backends: Backend[] = [];
  const appsDir = join(workspaceRoot, 'apps');

  if (!existsSync(appsDir)) return backends;

  const dirs = readdirSync(appsDir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name);

  for (const dir of dirs) {
    const projectRoot = join(workspaceRoot, 'apps', dir);
    const packageJsonPath = join(projectRoot, 'package.json');

    if (!existsSync(packageJsonPath)) continue;

    try {
      const packageJson = JSON.parse(
        readFileSync(packageJsonPath, 'utf-8')
      ) as {
        name?: string;
        version?: string;
        openapi?: boolean | OpenApiConfig;
      };

      // Check if OpenAPI is enabled (either boolean true or config object with enabled: true)
      const openApiEnabled =
        packageJson.openapi === true ||
        (typeof packageJson.openapi === 'object' &&
          packageJson.openapi.enabled !== false);

      if (openApiEnabled) {
        const openApiConfig =
          typeof packageJson.openapi === 'object'
            ? packageJson.openapi
            : undefined;

        backends.push({
          name: packageJson.name || `@open-kingdom/${dir}`,
          root: projectRoot,
          version: packageJson.version,
          openApiConfig,
        });
      }
    } catch {
      // Skip projects with invalid package.json
      continue;
    }
  }

  return backends;
}

export async function generateAllBackends(
  workspaceRoot: string,
  outputRoot = DEFAULT_OUTPUT_ROOT
) {
  const backends = findBackends(workspaceRoot);
  const loader = createJiti(join(workspaceRoot, 'package.json'));
  let hasErrors = false;

  if (backends.length === 0) {
    console.log('No backends found');
    return;
  }

  console.log(`Found ${backends.length} backend(s)\n`);

  for (const backend of backends) {
    try {
      console.log(` Generating ${backend.name}...`);

      const distPath = join(backend.root, 'dist/app/app.module');
      const srcPath = join(backend.root, 'src/app/app.module.ts');
      const modulePath = existsSync(srcPath) ? srcPath : distPath;

      if (modulePath === distPath) {
        console.warn(
          `Source module not found at ${srcPath}; using dist. Rebuild the backend to reflect changes.`
        );
      }
      console.log(` Loading AppModule from ${modulePath}`);
      const mod = await loader.import<BackendModule>(modulePath);

      if (!mod?.AppModule) {
        throw new Error('AppModule not found');
      }

      // Import swagger config from {backend}/src/config/swagger.config.ts.
      let globalPrefix = 'api';
      let createSwaggerConfig: () => DocumentBuilder;

      try {
        const swaggerConfigPath = join(
          backend.root,
          'src/config/swagger.config'
        );
        const swaggerModule = await loader.import<{
          globalPrefix?: string;
          createSwaggerConfig?: () => DocumentBuilder;
        }>(swaggerConfigPath);

        if (swaggerModule.globalPrefix && swaggerModule.createSwaggerConfig) {
          globalPrefix = swaggerModule.globalPrefix || 'api';
          createSwaggerConfig = swaggerModule.createSwaggerConfig;
        } else {
          throw new Error(
            'Swagger config file found but missing required exports (globalPrefix, createSwaggerConfig)'
          );
        }
      } catch {
        // Fallback: create a basic config if swagger.config.ts doesn't exist or is invalid
        console.warn(
          `⚠ Warning: Could not load swagger config from ${join(
            backend.root,
            'src/config/swagger.config.ts'
          )}, using default config`
        );
        globalPrefix = 'api';
        createSwaggerConfig = () =>
          new DocumentBuilder()
            .setTitle(`${backend.name} API`)
            .setVersion(backend.version || '1.0');
      }

      // Convert backend name to slug for directory naming
      const backendSlug = nameToSlug(
        backend.name || backend.root.split('/').pop() || 'backend'
      );

      // Write each schema alongside its generated client.
      const apiClientLibDir = join(workspaceRoot, outputRoot, backendSlug);
      const outputPath = join(apiClientLibDir, 'openapi.json');

      await generateOpenApi({
        appModule: mod.AppModule,
        globalPrefix,
        documentBuilder: createSwaggerConfig,
        outputPath,
      });
    } catch (error) {
      hasErrors = true;
      console.error(`✗ Error generating ${backend.name}:`);
      console.error(error instanceof Error ? error.message : String(error));
      console.log('');
    }
  }
  if (hasErrors)
    throw new Error('OpenAPI generation failed for one or more backends');
}
