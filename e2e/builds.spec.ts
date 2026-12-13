import { expect, test } from '@playwright/test';

import { createBuild, placeOneBlock, saveBuild } from './support/builds';

test('build something, save it and find it again after a reload', async ({
    page,
}) => {
    const title = `Tower ${Date.now()}`;

    await createBuild(page, title);
    await placeOneBlock(page);
    await saveBuild(page);

    await page.reload();

    // The editor opens the saved build: one block, nothing unsaved.
    await expect(page.locator('#build-title')).toHaveValue(title);
    await expect(page.getByText(/^1 \/ [\d,]+ blocks$/)).toBeVisible();
    await expect(page.getByText('All changes saved')).toBeVisible();

    // And it is in "My builds", private.
    await page.goto('/builds');
    const row = page.getByRole('listitem').filter({ hasText: title });

    await expect(row).toBeVisible();
    await expect(row.getByText('Private')).toBeVisible();
});

test('delete a build', async ({ page }) => {
    const title = `Temporary ${Date.now()}`;

    await createBuild(page, title);
    await page.goto('/builds');

    const row = page.getByRole('listitem').filter({ hasText: title });

    await row.getByRole('button', { name: 'Delete' }).click();
    await page
        .getByRole('dialog')
        .getByRole('button', { name: 'Delete', exact: true })
        .click();

    await expect(row).toHaveCount(0);

    await page.reload();
    await expect(
        page.getByRole('heading', { name: 'My builds' }),
    ).toBeVisible();
    await expect(row).toHaveCount(0);
});
