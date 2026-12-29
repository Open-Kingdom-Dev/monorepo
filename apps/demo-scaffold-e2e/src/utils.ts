import { Page } from '@playwright/test';

// Set by playwright.config.ts, which starts the backend on a leased port.
export const backendURL = process.env['PORT_LEASE_E2E_BACKEND_URL'] ?? '';

export function byTestId(testId: string) {
  return `[data-testid="${testId}"]`;
}

// The preview server has no /api proxy, so send the page's API calls to the
// real backend.
export async function routeApiToBackend(page: Page) {
  await page.route('**/api/**', async (route) => {
    const { pathname, search } = new URL(route.request().url());
    const response = await route.fetch({
      url: `${backendURL}${pathname}${search}`,
    });
    await route.fulfill({ response });
  });
}
