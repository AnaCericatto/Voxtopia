import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';

import { createBuild, placeOneBlock, saveBuild } from './support/builds';

/** The id in the editor's address (/builds/{id}/edit). */
function buildIdOf(page: Page): string {
    const match = page.url().match(/\/builds\/([^/]+)\/edit/);

    if (match?.[1] === undefined) {
        throw new Error(`Not on an editor page: ${page.url()}`);
    }

    return match[1];
}

/** Picks who can see the build and waits until the server has saved the choice. */
async function chooseVisibility(
    page: Page,
    dialog: Locator,
    name: RegExp,
): Promise<void> {
    const saved = page.waitForResponse(
        (response) =>
            response.url().includes('/sharing') &&
            response.request().method() === 'PATCH',
    );

    await dialog.getByRole('radio', { name }).click();

    // The server answers with a redirect back to the editor (303), so "not an error" is the test.
    expect((await saved).status()).toBeLessThan(400);
}

test('share a public build, open it as a guest, then make it private again', async ({
    page,
    browser,
    baseURL,
}) => {
    const title = `Shared house ${Date.now()}`;

    await createBuild(page, title);
    await placeOneBlock(page);
    await saveBuild(page);

    const viewerPath = `/builds/${buildIdOf(page)}`;

    // A guest is a browser with no login at all.
    const guest = await browser.newContext({
        baseURL,
        storageState: { cookies: [], origins: [] },
    });
    const guestPage = await guest.newPage();

    // A new build is private: nobody else can see it, and the page does not say it exists.
    const hidden = await guestPage.goto(viewerPath);

    expect(hidden?.status()).toBe(404);

    // Make it public. The link in the dialog is the address of the viewer.
    await page.getByRole('button', { name: 'Share' }).click();
    const dialog = page.getByRole('dialog');

    await chooseVisibility(page, dialog, /^Public/);
    await expect(dialog.locator('#share-link')).toHaveValue(
        `${baseURL}${viewerPath}`,
    );

    // Now the guest sees the build without signing in, and can only look.
    const visible = await guestPage.goto(viewerPath);

    expect(visible?.status()).toBe(200);
    await expect(guestPage.getByRole('heading', { name: title })).toBeVisible();
    await expect(
        guestPage.getByRole('link', { name: /Log in to like/ }),
    ).toBeVisible();
    await expect(
        guestPage.getByRole('link', { name: 'Edit', exact: true }),
    ).toHaveCount(0);

    // Back to private: the guest is locked out again.
    await chooseVisibility(page, dialog, /^Private/);

    const lockedOut = await guestPage.goto(viewerPath);

    expect(lockedOut?.status()).toBe(404);

    await guest.close();
});
