import { expect, test, type Page } from '@playwright/test';

async function signInAsManager(page: Page) {
  await page.goto('/staff/login');
  await page.getByRole('button', { name: 'Sign In to Staff Portal' }).click();
  await expect(page).toHaveURL(/\/staff$/);
}

test('staff login links back to public pages', async ({ page }) => {
  await page.goto('/staff/login');

  const publicNavigation = page.getByRole('navigation', { name: 'Public pages' });
  await expect(publicNavigation.getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/');
  await expect(publicNavigation.getByRole('link', { name: 'Browse Menu' })).toHaveAttribute(
    'href',
    '/menu'
  );
});

test('new dine-in order stays within the viewport at common widths', async ({ page }) => {
  await signInAsManager(page);
  await page.goto('/staff/orders/new');
  await expect(page.getByRole('heading', { name: 'New Dine-In Order' })).toBeVisible();

  for (const width of [320, 768, 1024, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
      .toBe(true);
  }
});

test('browser back after sign-out does not restore a signed-in staff page', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await signInAsManager(page);
  await page.goto('/staff/orders');

  await page.getByRole('button', { name: 'Sign Out' }).click();
  await expect(page).toHaveURL(/\/staff\/login$/);
  await expect(page.getByRole('heading', { name: 'Staff Portal' })).toBeVisible();

  await page.goBack();
  await expect(page).toHaveURL(/\/staff\/login(?:\?.*)?$/);
  await expect(page.getByRole('heading', { name: 'Staff Portal' })).toBeVisible();
});
