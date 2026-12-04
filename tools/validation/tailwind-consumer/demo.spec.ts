import { test, expect } from '@playwright/test';

test('demo renders shared styles, notifications, and saved/system themes', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('http://localhost:4398');
  const success = page.getByTestId('show-success-btn');
  await expect(success).toHaveCSS('display', 'flex');
  await expect(success).toHaveCSS('height', '36px');
  await success.click();
  const toast = page
    .getByRole('alert')
    .filter({ hasText: 'Operation completed successfully!' });
  await expect(toast).toBeVisible();
  await expect(toast).toHaveCSS('min-width', '320px');
  await toast.getByRole('button', { name: 'Dismiss notification' }).click();
  await expect(toast).toBeHidden();
  await page.getByRole('button', { name: 'Toggle Dark Mode' }).click();
  await page.reload();
  await expect(page.locator('html')).toHaveClass('dark');
  await page.getByRole('button', { name: 'System Theme' }).click();
  await expect(page.locator('html')).not.toHaveClass('dark');
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(page.locator('html')).toHaveClass('dark');
  await page.getByRole('button', { name: 'Toggle Light Mode' }).click();
  await page.reload();
  await expect(page.locator('html')).not.toHaveClass('dark');
});
