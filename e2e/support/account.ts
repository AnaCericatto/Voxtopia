import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';

import { verificationLink, waitForEmail } from './mailpit';

export type TestUser = {
    name: string;
    username: string;
    email: string;
    password: string;
};

/** A new person each time, so tests never meet leftovers from an earlier run. */
export function newUser(): TestUser {
    const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

    return {
        name: 'E2E Tester',
        username: `e2e_${id}`,
        email: `e2e_${id}@example.test`,
        password: 'a-long-test-password-1!',
    };
}

/** Fills in the sign-up form and submits it. Ends on the "verify your email" page. */
export async function register(page: Page, user: TestUser): Promise<void> {
    await page.goto('/register');
    await page.locator('#name').fill(user.name);
    await page.locator('#username').fill(user.username);
    await page.locator('#email').fill(user.email);
    await page.locator('#password').fill(user.password);
    await page.locator('#password_confirmation').fill(user.password);
    await page.getByTestId('register-user-button').click();

    await expect(page).toHaveURL(/\/email\/verify/);
}

/** Reads the verification email from Mailpit and opens its link, like a real person. */
export async function verifyEmail(page: Page, user: TestUser): Promise<void> {
    const text = await waitForEmail(user.email);

    await page.goto(verificationLink(text));

    await expect(page).toHaveURL(/\/builds/);
    await expect(
        page.getByRole('heading', { name: 'My builds' }),
    ).toBeVisible();
}

/** Sign up and verify: ends signed in, on "My builds". */
export async function registerAndVerify(
    page: Page,
    user: TestUser,
): Promise<void> {
    await register(page, user);
    await verifyEmail(page, user);
}

export async function logIn(page: Page, user: TestUser): Promise<void> {
    await page.goto('/login');
    await page.locator('#email').fill(user.email);
    await page.locator('#password').fill(user.password);
    await page.getByTestId('login-button').click();

    await expect(page).toHaveURL(/\/builds/);
}

export async function logOut(page: Page): Promise<void> {
    await page.getByRole('button', { name: 'Account menu' }).click();
    await page.getByTestId('logout-button').click();

    await expect(page).toHaveURL(/\/$/);
}
