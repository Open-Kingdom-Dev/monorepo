import { test, expect } from '@playwright/test';

import { ProfilePage } from './pages/ProfilePage';
import { UserManagementPage } from './pages/UserManagementPage';
import { routeApiToBackend } from './utils';

test.describe('signing in', () => {
  let profile: ProfilePage;
  let meStatuses: number[];

  test.beforeEach(async ({ page }) => {
    meStatuses = [];
    page.on('response', (response) => {
      if (new URL(response.url()).pathname === '/api/auth/me') {
        meStatuses.push(response.status());
      }
    });
    await routeApiToBackend(page);
    profile = new ProfilePage(page);
    await profile.goto();
  });

  test('survives a reload, with no credential readable by scripts', async ({
    page,
    context,
  }) => {
    // Seeded by SeedService when the backend starts
    await profile.login('admin@admin.com', 'admin');
    await expect(profile.getProfileHeading()).toBeVisible();

    await page.reload();
    await expect(profile.getProfileHeading()).toBeVisible();
    await expect(page.getByText('admin@admin.com')).toBeVisible();

    const session = (await context.cookies()).find(
      (cookie) => cookie.name === '__Host-ok_session'
    );
    expect(session).toMatchObject({
      httpOnly: true,
      secure: true,
      sameSite: 'Lax',
    });
    const readable = await page.evaluate(
      () => document.cookie + JSON.stringify({ ...localStorage })
    );
    expect(readable).not.toContain(session?.value);
    expect(readable).not.toContain('ok_session');
  });

  test('shows login when signed out, asking who the user is only once', async ({
    page,
  }) => {
    await expect(profile.getLoginHeading()).toBeVisible();

    // A request loop would show up here.
    // eslint-disable-next-line playwright/no-wait-for-timeout
    await page.waitForTimeout(1500);
    expect(meStatuses).toEqual([401]);
    await expect(page.locator('[data-testid="notification"]')).toHaveCount(0);
  });

  test('asks for login on pages that need a session, then opens them', async ({
    page,
  }) => {
    await page.goto('/crm');
    await expect(profile.getLoginHeading()).toBeVisible();

    const users = new UserManagementPage(page);
    await users.goto();
    await expect(profile.getLoginHeading()).toBeVisible();

    await profile.login('admin@admin.com', 'admin');
    await expect(users.getInviteButton()).toBeVisible();
    await expect(profile.getLoginHeading()).toBeHidden();
  });

  test('stays on login after a wrong password', async ({ page }) => {
    await profile.login('admin@admin.com', 'wrong');

    await expect(
      page.locator('form').getByText('Invalid credentials')
    ).toBeVisible();
    await expect(profile.getLoginHeading()).toBeVisible();
  });
});
