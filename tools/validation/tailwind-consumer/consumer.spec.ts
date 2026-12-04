import { test, expect } from '@playwright/test';

test('published component styles and animation survive production compilation', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/');
  await expect(page.getByTestId('success')).toHaveCSS('display', 'inline-flex');
  await expect(page.getByTestId('success')).toHaveCSS('height', '40px');
  await expect(page.getByTestId('success')).not.toHaveCSS(
    'background-color',
    'rgba(0, 0, 0, 0)'
  );
  await expect(page.getByRole('textbox', { name: 'Name' })).toHaveCSS(
    'border-top-width',
    '1px'
  );
  for (const toast of await page.getByRole('alert').all()) {
    await expect(toast).toHaveCSS('min-width', '320px');
    await expect(toast).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  }
  await page.getByRole('button', { name: 'Open dialog', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCSS('position', 'fixed');
  await expect(page.getByRole('dialog')).toHaveCSS('animation-name', 'enter');
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
});

test('explicit themes persist and system follows OS changes', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/');
  await expect(page.getByTestId('mode')).toHaveText('system/light');
  await expect(page.locator('html')).not.toHaveClass('dark');
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(page.getByTestId('mode')).toHaveText('system/dark');
  await expect(page.getByTestId('mode')).toHaveCSS('opacity', '0.9');
  await expect(page.locator('html')).toHaveClass('dark');
  await expect(page.locator('body')).toHaveCSS(
    'background-color',
    'rgb(2, 8, 23)'
  );
  await page.getByRole('button', { name: 'light', exact: true }).click();
  await page.reload();
  await expect(page.getByTestId('mode')).toHaveText('light/light');
  await expect(page.getByTestId('mode')).toHaveCSS('opacity', '1');
  await expect(page.locator('html')).not.toHaveClass('dark');
  await page.getByRole('button', { name: 'dark', exact: true }).click();
  await page.emulateMedia({ colorScheme: 'light' });
  await page.reload();
  await expect(page.getByTestId('mode')).toHaveText('dark/dark');
  await expect(page.locator('html')).toHaveClass('dark');
  await expect(page.locator('body')).toHaveCSS(
    'background-color',
    'rgb(2, 8, 23)'
  );
  await page.getByRole('button', { name: 'system', exact: true }).click();
  await page.reload();
  await expect(page.getByTestId('mode')).toHaveText('system/light');
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(page.getByTestId('mode')).toHaveText('system/dark');
  await expect(page.getByTestId('mode')).toHaveCSS('opacity', '0.9');
});
