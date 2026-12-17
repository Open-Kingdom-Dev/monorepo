import { execFileSync } from 'node:child_process';
import {
  cpSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';

const workspace = process.cwd();
process.env.TAILWIND_WORKSPACE = workspace;
const consumer = mkdtempSync(path.join(tmpdir(), 'open-kingdom-tailwind-'));
const packages = [
  'ui-theme',
  'ui-primitives',
  'ui-notifications',
  'feature-notifications',
];
const version = process.env.TAILWIND_CONSUMER_VERSION;
const dependencies = {
  react: '^19.0.0',
  'react-dom': '^19.0.0',
  tailwindcss: '^4.3.0',
  'tailwindcss-animate': '^1.0.7',
};
console.log(`Isolated consumer: ${consumer}`);
cpSync(path.join(workspace, 'tools/validation/tailwind-consumer'), consumer, {
  recursive: true,
});
for (const project of packages) {
  const root = path.join(workspace, 'libs/shared/frontend', project);
  const manifest = JSON.parse(
    readFileSync(path.join(root, 'package.json'), 'utf8')
  );
  if (version) {
    dependencies[manifest.name] = version;
  } else {
    const output = execFileSync(
      'npm',
      ['pack', root, '--pack-destination', consumer, '--json'],
      { cwd: consumer, encoding: 'utf8' }
    );
    dependencies[manifest.name] = `file:${path.join(
      consumer,
      JSON.parse(output)[0].filename
    )}`;
  }
}
writeFileSync(
  path.join(consumer, 'package.json'),
  JSON.stringify(
    {
      name: 'isolated-tailwind-consumer',
      private: true,
      type: 'module',
      dependencies,
      devDependencies: {
        vite: JSON.parse(
          readFileSync(
            path.join(workspace, 'node_modules/vite/package.json'),
            'utf8'
          )
        ).version,
        '@tailwindcss/vite': '^4.3.0',
        '@playwright/test': JSON.parse(
          readFileSync(
            path.join(workspace, 'node_modules/@playwright/test/package.json'),
            'utf8'
          )
        ).version,
      },
    },
    null,
    2
  )
);
function npm(...args) {
  execFileSync('npm', args, { cwd: consumer, stdio: 'inherit' });
}
npm('install', '--no-audit', '--no-fund');
npm('exec', 'vite', 'build');
const css = readdirSync(path.join(consumer, 'dist/assets'))
  .filter((file) => file.endsWith('.css'))
  .map((file) => readFileSync(path.join(consumer, 'dist/assets', file), 'utf8'))
  .join('\n');
// These utilities occur only inside installed packages, never in the host fixture.
for (const selector of [
  '.bg-success',
  '.border-input',
  '.min-w-\\[320px\\]',
  '.shadow-xs',
  '.pointer-events-none',
]) {
  assert.ok(
    css.includes(selector),
    `Missing shared component selector: ${selector}`
  );
}
assert.ok(
  css.includes('@keyframes enter'),
  'Missing animation plugin keyframes'
);
npm('exec', 'playwright', 'test');
const result = `Tailwind consumer passed (${
  version ? `npm ${version}` : 'local npm tarballs'
})`;
if (process.env.KEEP_TAILWIND_CONSUMER === '1') {
  console.log(`${result}. Retained at ${consumer}`);
} else {
  rmSync(consumer, { recursive: true, force: true });
  console.log(`${result}. Set KEEP_TAILWIND_CONSUMER=1 to retain the install.`);
}
