import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';

import { createBuild } from './support/builds';

/** Runs `action` and waits until the server has answered the request it sent. */
async function savedBy(
    page: Page,
    method: 'PATCH' | 'PUT',
    path: '/game' | '/tags',
    action: () => Promise<unknown>,
): Promise<void> {
    const response = page.waitForResponse(
        (candidate) =>
            candidate.url().includes(path) &&
            candidate.request().method() === method,
    );

    await action();

    // The server answers with a redirect back to the editor (303), so "not an error" is the test.
    expect((await response).status()).toBeLessThan(400);
}

async function addTag(
    page: Page,
    dialog: Locator,
    typed: string,
): Promise<void> {
    await dialog.locator('#build-tag').fill(typed);
    await savedBy(page, 'PUT', '/tags', () =>
        dialog.getByRole('button', { name: 'Add', exact: true }).click(),
    );

    // The box is emptied when the page has finished updating, a moment after the server answers.
    await expect(dialog.locator('#build-tag')).toHaveValue('');
}

test('give a build a game and tags, and find them after a reload and in My builds', async ({
    page,
}) => {
    const title = `Castle ${Date.now()}`;

    await createBuild(page, title);

    await page.getByRole('button', { name: 'Details' }).click();
    const dialog = page.getByRole('dialog');

    // A new build is general: no game, no tags.
    await expect(dialog.locator('#build-game')).toHaveValue('');
    await expect(dialog.getByText('Tags (0 / 8)')).toBeVisible();

    await savedBy(page, 'PATCH', '/game', () =>
        dialog.locator('#build-game').selectOption({ label: 'Pokopia' }),
    );

    // What was typed becomes a slug on the server, and what is shown is what it stored.
    await addTag(page, dialog, 'Pixel Art');

    const tags = dialog.getByRole('list', { name: 'Tags of this build' });

    await expect(tags.getByRole('listitem')).toHaveText(['pixel art']);
    await expect(dialog.getByText('Tags (1 / 8)')).toBeVisible();
    // The box is emptied, ready for the next tag.
    await expect(dialog.locator('#build-tag')).toHaveValue('');

    // The same tag typed another way is still one tag.
    await addTag(page, dialog, 'PIXEL ART');
    await expect(tags.getByRole('listitem')).toHaveCount(1);

    await addTag(page, dialog, 'castle');
    await expect(tags.getByRole('listitem')).toHaveCount(2);

    // The game and the tags are saved at once, so there is nothing for Save to do.
    await dialog.getByRole('button', { name: 'Done' }).click();
    await expect(page.getByText('Unsaved changes')).toHaveCount(0);

    await page.reload();

    await page.getByRole('button', { name: 'Details' }).click();
    const reopened = page.getByRole('dialog');

    await expect(
        reopened.locator('#build-game').locator('option:checked'),
    ).toHaveText('Pokopia');
    await expect(
        reopened
            .getByRole('list', { name: 'Tags of this build' })
            .getByRole('listitem'),
    ).toHaveText(['castle', 'pixel art']);

    // My builds shows both on the card.
    await page.goto('/builds');
    const card = page.getByRole('listitem').filter({ hasText: title });

    await expect(card.getByText('Pokopia')).toBeVisible();
    await expect(
        card.getByRole('list', { name: 'Tags' }).getByRole('listitem'),
    ).toHaveText(['castle', 'pixel art']);
});

test('remove a tag, go back to general, and see what the server refuses', async ({
    page,
}) => {
    await createBuild(page, `Tags ${Date.now()}`);

    await page.getByRole('button', { name: 'Details' }).click();
    const dialog = page.getByRole('dialog');

    await addTag(page, dialog, 'tower');
    await addTag(page, dialog, 'wall');

    const tags = dialog.getByRole('list', { name: 'Tags of this build' });

    await expect(tags.getByRole('listitem')).toHaveCount(2);

    await savedBy(page, 'PUT', '/tags', () =>
        dialog.getByRole('button', { name: 'Remove tag tower' }).click(),
    );
    await expect(tags.getByRole('listitem')).toHaveText(['wall']);
    await expect(dialog.getByText('Tags (1 / 8)')).toBeVisible();

    // Back to "General (any game)" sends an empty game.
    await savedBy(page, 'PATCH', '/game', () =>
        dialog.locator('#build-game').selectOption({ label: 'Minecraft' }),
    );
    await savedBy(page, 'PATCH', '/game', () =>
        dialog
            .locator('#build-game')
            .selectOption({ label: 'General (any game)' }),
    );
    await expect(dialog.locator('#build-game')).toHaveValue('');

    // Text with no letters or numbers is refused by the server, and the person is told why.
    await dialog.locator('#build-tag').fill('!!!');
    await dialog.getByRole('button', { name: 'Add', exact: true }).click();

    await expect(
        dialog.getByText('A tag needs letters or numbers.'),
    ).toBeVisible();
    // Nothing was added.
    await expect(tags.getByRole('listitem')).toHaveText(['wall']);
});
