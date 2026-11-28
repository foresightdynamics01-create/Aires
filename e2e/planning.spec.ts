import { expect, test } from '@playwright/test';

test('household can inspect sample conditions and save a daily habit', async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem('airwise_demo_mode_v1', 'true'),
  );
  await page.goto('/');
  await expect(
    page.getByRole('region', { name: 'Current air quality gauge' }),
  ).toBeVisible();
  const settings = page.getByRole('button', {
    name: 'Edit household preferences',
  });
  await settings.click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(settings).toBeFocused();
  await page
    .getByRole('button', { name: 'Daily Tips', exact: true })
    .first()
    .click();
  const habit = page.getByRole('checkbox').first();
  await habit.click();
  await expect(habit).toBeChecked();
  await page.reload();
  await page
    .getByRole('button', { name: 'Daily Tips', exact: true })
    .first()
    .click();
  await expect(page.getByRole('checkbox').first()).toBeChecked();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test('a household trip updates the impact log', async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem('airwise_demo_mode_v1', 'true'),
  );
  await page.goto('/');
  await page.getByRole('button', { name: 'My Impact', exact: true }).click();
  await page.getByLabel('Approximate distance (km)').fill('5');
  await page.getByRole('button', { name: 'Log trip' }).click();
  await expect(page.getByText(/Travelled 5 km:/)).toBeVisible();
});

test('chat explains an unavailable AI service and allows retry', async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem('airwise_demo_mode_v1', 'true'),
  );
  await page.goto('/');
  await page.getByRole('button', { name: 'AI Assistant', exact: true }).click();
  await page
    .getByLabel('Ask AirWise a question')
    .fill('How can I plan my commute?');
  await page.getByRole('button', { name: 'Send message' }).click();
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
});
