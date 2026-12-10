import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';

/** "My builds" → New build → Create and open. Ends in the editor of the new build. */
export async function createBuild(page: Page, title: string): Promise<void> {
    await page.goto('/builds');
    await page.getByRole('button', { name: 'New build' }).click();
    await page.locator('#title').fill(title);
    await page.getByRole('button', { name: 'Create and open' }).click();

    await expect(page).toHaveURL(/\/builds\/[^/]+\/edit$/);
    await expect(page.locator('#build-title')).toHaveValue(title);
}

/**
 * Puts one block in the middle of the first layer, using the 2D plan (the plan is a plain
 * canvas, so no 3D graphics are needed to test the editor).
 */
export async function placeOneBlock(page: Page): Promise<void> {
    await page.getByRole('button', { name: '2D', exact: true }).click();
    await page.getByRole('button', { name: 'Red', exact: true }).click();

    // Waits for the plan to be drawn, then clicks the middle of the grid.
    await page.getByRole('img', { name: /^Plan of layer 1/ }).click();

    await expect(page.getByText('Placed 1.')).toBeVisible();
    await expect(page.getByText(/^1 \/ [\d,]+ blocks$/)).toBeVisible();
    await expect(page.getByText('Unsaved changes')).toBeVisible();
}

/** Saves with the Save button and waits for the confirmation. */
export async function saveBuild(page: Page): Promise<void> {
    await page.getByRole('button', { name: 'Save', exact: true }).click();

    await expect(page.getByText('Build saved').first()).toBeVisible();
    await expect(page.getByText('All changes saved')).toBeVisible();
}
