import { expect, test, type Page } from '@playwright/test';

async function signInAsManager(page: Page) {
  await page.goto('/staff/login');
  await page.getByLabel('Username').fill('demo_manager');
  await page.getByRole('textbox', { name: 'Password' }).fill('demo');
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

test('staff sign-in guidance is readable on mobile and pinned in a desktop corner', async ({
  page,
}) => {
  await page.goto('/staff/login');
  const accountCard = page.getByRole('region', { name: 'Staff sign-in information' });
  await expect(accountCard).toBeVisible();
  await expect(accountCard).toContainText('Demo access');
  await expect(accountCard).toContainText('Mock-only demo accounts');
  await expect(accountCard).toContainText('Owner');
  await expect(accountCard).toContainText('Manager');
  await expect(accountCard).toContainText('Cashier');
  await expect(accountCard).toContainText('Chef');
  await expect(accountCard).toContainText('Butcher');
  await expect(accountCard).toContainText('demo_manager');
  await expect(accountCard).toContainText('demo_butcher');
  await expect(accountCard).toContainText('Shared demo password');
  await expect(accountCard).toContainText('demo');
  await expect(page.getByLabel('Username')).toHaveValue('demo_manager');
  await expect(page.getByRole('textbox', { name: 'Password' })).toHaveValue('demo');
  await accountCard.getByRole('button', { name: 'Use Butcher account demo_butcher' }).click();
  await expect(page.getByLabel('Username')).toHaveValue('demo_butcher');
  await expect(page.getByRole('textbox', { name: 'Password' })).toHaveValue('demo');

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(accountCard).toHaveClass(/lg:hidden/);
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
    .toBe(true);

  await page.setViewportSize({ width: 1280, height: 900 });
  await expect(accountCard).toHaveClass(/fixed/);
});

test('butcher can sign in and open the butcher queue', async ({ page }) => {
  await page.goto('/staff/login');
  await page.getByLabel('Username').fill('demo_butcher');
  await page.getByRole('textbox', { name: 'Password' }).fill('demo');
  await page.getByRole('button', { name: 'Sign In to Staff Portal' }).click();
  await expect(page).toHaveURL(/\/staff$/);
  await expect(page.getByRole('heading', { name: 'Butcher Workspace' })).toBeVisible();

  await page.goto('/staff/butcher');
  await expect(page.getByRole('heading', { name: 'Butcher Station Queue' })).toBeVisible();
});

test('butcher and chef notes stay readable in dark and light modes', async ({ page }) => {
  await signInAsManager(page);

  for (const path of ['/staff/butcher', '/staff/kitchen']) {
    await page.goto(path);
    const note = page.getByText(/^Note:/).first();
    await expect(note).toBeVisible();
    await expect(note).toHaveClass(/text-amber-100/);

    await page.getByRole('button', { name: 'Light Mode' }).click();
    await expect(note).toHaveClass(/bg-amber-50/);
    await expect(note).toHaveClass(/text-amber-900/);
  }
});

test('receipt switches to a narrow vertical layout when printing', async ({ page }) => {
  await signInAsManager(page);
  await page.goto('/staff/billing/101');
  await expect(page.getByRole('heading', { name: 'Afridi Inn' })).toBeVisible();

  await page.emulateMedia({ media: 'print' });
  const receipt = page.locator('.receipt-layout');
  const layout = await receipt.evaluate((element) => ({
    display: getComputedStyle(element).display,
    width: element.getBoundingClientRect().width,
  }));
  expect(layout.display).toBe('block');
  expect(layout.width).toBeLessThan(300);
  await expect(receipt.locator('.receipt-print-items')).toBeVisible();
  await expect(receipt.locator('.receipt-screen-items')).toBeHidden();
});

test('online order completes through butcher, kitchen, dispatch, and payment', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/order');
  await page.getByRole('button', { name: 'Choose & Customize' }).first().click();
  await page.getByLabel(/Extra Desi Ghee/).check();
  await page.getByRole('button', { name: 'Increase quantity' }).click();
  await page.getByRole('button', { name: 'Add to Cart' }).click();
  await expect(page.getByText('1 item', { exact: true })).toBeVisible();
  await page.getByLabel('Your Full Name *').fill('Lifecycle Test Guest');
  await page.getByLabel('Phone Number (WhatsApp) *').fill('03001234567');
  await page.getByRole('button', { name: /Place Order/ }).click();
  await expect(page.getByRole('heading', { name: 'Order Confirmed!' })).toBeVisible();
  await expect(page.getByText('PKR 3,800')).toBeVisible();

  const trackingHref = await page
    .getByRole('link', { name: /Track Order Live/ })
    .getAttribute('href');
  expect(trackingHref).toMatch(/^\/track\/[a-f0-9]+$/);
  const billNumber = (
    await page
      .getByText(/^KHI1-/)
      .first()
      .textContent()
  )?.trim();
  expect(billNumber).toMatch(/^KHI1-/);

  await page.getByRole('link', { name: 'Staff Portal' }).click();
  await expect(page).toHaveURL(/\/staff\/login$/);
  await page.getByLabel('Username').fill('demo_manager');
  await page.getByRole('textbox', { name: 'Password' }).fill('demo');
  await page.getByRole('button', { name: 'Sign In to Staff Portal' }).click();
  await expect(page).toHaveURL(/\/staff$/);
  await page.getByRole('link', { name: 'Orders List' }).click();
  await page.getByText('Online Queue (PLACED)').click();
  await page
    .getByRole('row')
    .filter({ hasText: billNumber! })
    .getByRole('button', { name: 'Confirm' })
    .click();
  await page.getByText('Active Kitchen & Floor').click();
  await page.getByText(billNumber!, { exact: true }).first().click();
  await expect(page.getByRole('heading', { name: billNumber! })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText('At Butcher', { exact: true }).first()).toBeVisible();

  await page.getByRole('link', { name: 'Butcher Queue' }).click();
  await expect(page.getByText(billNumber!, { exact: true })).toBeVisible();
  await page
    .locator('div.rounded-lg.p-5.border')
    .filter({ hasText: billNumber! })
    .getByRole('button', { name: 'Mark Butcher Done' })
    .click();

  await page.getByRole('link', { name: 'Kitchen Queue' }).click();
  await expect(page.getByText(billNumber!, { exact: true })).toBeVisible();
  const kitchenCard = page.locator('div.rounded-lg.p-5.border').filter({ hasText: billNumber! });
  await kitchenCard.getByRole('button', { name: 'Start Cooking' }).click();
  await kitchenCard.getByRole('button', { name: 'Mark Ready' }).click();

  await page.getByRole('link', { name: 'Dispatch Queue' }).click();
  await expect(page.getByText(billNumber!, { exact: true })).toBeVisible();
  await page
    .locator('div.rounded-lg.border')
    .filter({ hasText: billNumber! })
    .getByRole('button', { name: 'Hand Over Order' })
    .click();

  await page.getByRole('link', { name: 'Orders List' }).click();
  await page.getByText(billNumber!, { exact: true }).first().click();
  await page.getByRole('link', { name: 'Billing & Payment' }).click();
  await page.getByRole('button', { name: 'Generate Bill' }).click();
  await page.getByRole('button', { name: /Record Payment/ }).click();
  await expect(page.getByText('Payment Recorded (Paid)')).toBeVisible();

  for (
    let backCount = 0;
    backCount < 10 && !/\/order\/confirmed(?:\?.*)?$/.test(page.url());
    backCount += 1
  ) {
    await page.goBack();
  }
  await expect(page).toHaveURL(/\/order\/confirmed(?:\?.*)?$/);
  await page.getByRole('link', { name: /Track Order Live/ }).click();
  await expect(page).toHaveURL(trackingHref!);
  await expect(page.getByRole('heading', { name: billNumber! })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText('Completed', { exact: true }).first()).toBeVisible();
  await expect(page.getByText(/Extra Desi Ghee/)).toBeVisible();
  await page.getByRole('link', { name: 'Rate Your Order' }).click();
  await page.getByRole('radio', { name: '5 stars' }).click();
  await page.getByRole('button', { name: 'Submit Feedback' }).click();
  await expect(page.getByRole('heading', { name: 'Thank You!' })).toBeVisible();
});

test('dine-in order completes through butcher, kitchen, dispatch, and payment', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await signInAsManager(page);
  await page.goto('/staff/orders/new');
  await page.getByRole('button', { name: /T-4.*Available/ }).click();
  await page.getByRole('button', { name: 'Add Dish' }).first().click();
  await page.getByRole('button', { name: 'Add to Cart' }).click();
  await page.getByRole('button', { name: 'Send to Kitchen' }).click();

  const billNumber = await page
    .getByRole('heading')
    .filter({ hasText: /^KHI1-/ })
    .textContent();
  expect(billNumber).toMatch(/^KHI1-/);
  await expect(page.getByText('At Butcher', { exact: true }).first()).toBeVisible();

  await page.getByRole('link', { name: 'Butcher Queue' }).click();
  const butcherCard = page.locator('div.rounded-lg.p-5.border').filter({ hasText: billNumber! });
  await butcherCard.getByRole('button', { name: 'Mark Butcher Done' }).click();

  await page.getByRole('link', { name: 'Kitchen Queue' }).click();
  const kitchenCard = page.locator('div.rounded-lg.p-5.border').filter({ hasText: billNumber! });
  await kitchenCard.getByRole('button', { name: 'Start Cooking' }).click();
  await kitchenCard.getByRole('button', { name: 'Mark Ready' }).click();

  await page.getByRole('link', { name: 'Dispatch Queue' }).click();
  await page
    .locator('div.rounded-lg.border')
    .filter({ hasText: billNumber! })
    .getByRole('button', { name: 'Hand Over Order' })
    .click();

  await page.getByRole('link', { name: 'Orders List' }).click();
  await page.getByText(billNumber!, { exact: true }).first().click();
  await page.getByRole('link', { name: 'Billing & Payment' }).click();
  await page.getByRole('button', { name: 'Generate Bill' }).click();
  await page.getByRole('button', { name: /Record Payment/ }).click();
  await expect(page.getByText('Payment Recorded (Paid)')).toBeVisible();
  await page.getByRole('link', { name: 'Table Management' }).click();
  const tableCard = page.locator('div.rounded-lg.p-5.border').filter({ hasText: 'Table 4' });
  await expect(tableCard.getByText('Available', { exact: true })).toBeVisible();
});

test('new dine-in order stays within the viewport at common widths', async ({ page }) => {
  await signInAsManager(page);
  await page.goto('/staff/orders/new');
  await expect(page.getByRole('heading', { name: 'New Dine-In Order' })).toBeVisible();

  for (const width of [320, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const overflow = await page.evaluate(() => ({
      documentWidth: document.documentElement.scrollWidth,
      elements: Array.from(document.querySelectorAll<HTMLElement>('*'))
        .map((element) => ({
          tag: element.tagName,
          className: typeof element.className === 'string' ? element.className : '',
          right: Math.round(element.getBoundingClientRect().right),
          parents: [element.parentElement, element.parentElement?.parentElement]
            .filter((parent): parent is HTMLElement => !!parent)
            .map((parent) => ({
              className: parent.className,
              right: Math.round(parent.getBoundingClientRect().right),
            })),
        }))
        .filter((element) => element.right > window.innerWidth + 1)
        .slice(0, 5),
    }));
    expect(
      overflow.documentWidth,
      `horizontal overflow at ${width}px: ${JSON.stringify(overflow.elements)}`
    ).toBeLessThanOrEqual(width);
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
