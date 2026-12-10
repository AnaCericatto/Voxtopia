import { expect, test } from '@playwright/test';

import {
    logIn,
    logOut,
    newUser,
    register,
    verifyEmail,
} from './support/account';

// This file starts signed out. Every other spec starts signed in.
test.use({ storageState: { cookies: [], origins: [] } });

test('sign up, verify the email, log out and log in again', async ({
    page,
}) => {
    const user = newUser();

    await register(page, user);

    // Until the email is verified, the app stays on the verification page.
    await page.goto('/builds');
    await expect(page).toHaveURL(/\/email\/verify/);

    await verifyEmail(page, user);

    await logOut(page);
    await logIn(page, user);
});

test('a wrong password does not log in', async ({ page }) => {
    const user = newUser();

    await page.goto('/login');
    await page.locator('#email').fill(user.email);
    await page.locator('#password').fill('not-the-password');
    await page.getByTestId('login-button').click();

    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByText(/do not match|credentials/i)).toBeVisible();
});
