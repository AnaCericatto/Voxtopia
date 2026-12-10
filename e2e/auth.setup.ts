import { test as setup } from '@playwright/test';

import { newUser, registerAndVerify } from './support/account';

/**
 * Runs first. Signs up one person, verifies the email and keeps the browser's login in a file,
 * so the build and sharing tests start already signed in.
 */
setup('sign up and keep the login', async ({ page }) => {
    const user = newUser();

    await registerAndVerify(page, user);

    await page.context().storageState({ path: 'e2e/.auth/user.json' });
});
