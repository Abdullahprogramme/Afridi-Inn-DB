import { expect, test } from '@playwright/test';

test('home page links to the public menu', async ({ page }) => {
  await page.goto('/');

  await expect(
    page.getByRole('heading', { name: /fresh from the afridi inn kitchen/i })
  ).toBeVisible();
  await page.getByRole('link', { name: 'Menu', exact: true }).click();

  await expect(page).toHaveURL(/\/menu$/);
  await expect(page.getByRole('heading', { name: 'Full Restaurant Menu' })).toBeVisible();
});

test('menu search filters dishes', async ({ page }) => {
  await page.goto('/menu');

  const search = page.getByPlaceholder('Search dishes...');
  await search.fill('Shinwari Mutton Karahi');
  await expect(page.getByText('Shinwari Mutton Karahi').first()).toBeVisible();

  await search.fill('dish-that-does-not-exist');
  await expect(page.getByText('Shinwari Mutton Karahi').first()).toBeHidden();
});

test('menu customization dialog supports keyboard focus and returns focus to its trigger', async ({
  page,
}) => {
  await page.goto('/order');

  const trigger = page.getByRole('button', { name: 'Choose & Customize' }).first();
  await trigger.click();

  const dialog = page.getByRole('dialog');
  const closeButton = dialog.getByRole('button', { name: 'Close dialog' });
  const confirmButton = dialog.getByRole('button', { name: 'Add to Cart' });
  await expect(closeButton).toBeFocused();

  await page.keyboard.press('Shift+Tab');
  await expect(confirmButton).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(closeButton).toBeFocused();
  await page.keyboard.press('Escape');

  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
});

test('feedback rating supports arrow-key selection', async ({ page }) => {
  await page.goto('/feedback/00000000000000000000000000000000');

  const fiveStars = page.getByRole('radio', { name: '5 stars' });
  await fiveStars.focus();
  await page.keyboard.press('ArrowLeft');

  const fourStars = page.getByRole('radio', { name: '4 stars' });
  await expect(fourStars).toBeFocused();
  await expect(fourStars).toHaveAttribute('aria-checked', 'true');
});

test('online order stays within the viewport from phone to desktop widths', async ({ page }) => {
  await page.goto('/order');

  for (const width of [320, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
      .toBe(true);
  }
});

test('reduced-motion preference minimizes interface transitions', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/order');

  const duration = await page
    .getByRole('button', { name: 'Choose & Customize' })
    .first()
    .evaluate((element) => getComputedStyle(element).transitionDuration);
  expect(Number.parseFloat(duration)).toBeLessThanOrEqual(0.00001);
});
