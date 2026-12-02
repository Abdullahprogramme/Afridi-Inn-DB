import { expect, test } from '@playwright/test';

test('home page links to the public menu', async ({ page }) => {
  await page.goto('/');

  await expect(
    page.getByRole('heading', { name: /fresh from the afridi inn kitchen/i })
  ).toBeVisible();
  await page.getByRole('link', { name: 'Menu', exact: true }).click();

  await expect(page).toHaveURL(/\/menu$/);
  await expect(
    page.getByRole('heading', { name: 'Full Restaurant Menu' })
  ).toBeVisible();
});

test('menu search filters dishes', async ({ page }) => {
  await page.goto('/menu');

  const search = page.getByPlaceholder('Search dishes...');
  await search.fill('Shinwari Mutton Karahi');
  await expect(page.getByText('Shinwari Mutton Karahi').first()).toBeVisible();

  await search.fill('dish-that-does-not-exist');
  await expect(page.getByText('Shinwari Mutton Karahi').first()).toBeHidden();
});
