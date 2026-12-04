import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: '.',
  testMatch: ['consumer.spec.ts', 'demo.spec.ts'],
  use: { baseURL: 'http://localhost:4399' },
  webServer: [
    {
      command:
        'npm exec vite preview -- --host localhost --port 4399 --strictPort',
      url: 'http://localhost:4399',
    },
    {
      command:
        'npm exec vite preview -- "$TAILWIND_WORKSPACE/apps/demo-scaffold" --port 4398 --strictPort --host localhost',
      url: 'http://localhost:4398',
    },
  ],
});
