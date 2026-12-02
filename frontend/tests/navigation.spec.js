import { test, expect } from '@playwright/test';

for (const viewport of [{ width: 1366, height: 768 }, { width: 390, height: 844 }]) {
  test(`opening merchant details brings the heading into view and closing returns focus at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await page.getByLabel('Profitability status').selectOption('loss-making');
    const merchant = page.getByRole('button', { name: 'Amber Thread', exact: true });
    await merchant.click();
    const heading = page.getByRole('heading', { name: 'Amber Thread', exact: true });
    await expect(heading).toBeFocused();
    await expect(heading).toBeInViewport();
    await expect(merchant).toHaveAttribute('aria-expanded', 'true');
    await page.getByRole('button', { name: 'Close details' }).click();
    await expect(merchant).toBeFocused();
    await expect(merchant).toBeInViewport();
    await expect(merchant).toHaveAttribute('aria-expanded', 'false');
    await expect(heading).toHaveCount(0);
  });
}
