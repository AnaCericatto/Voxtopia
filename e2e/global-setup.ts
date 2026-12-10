import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

import { MAILPIT_URL, e2eEnv } from './env';

/** Runs once before all tests: checks the setup, then gives the test app a fresh database. */
export default async function globalSetup(): Promise<void> {
    // `composer dev` leaves this file behind while it runs. With it, Laravel loads the pages'
    // scripts from the Vite dev server (a different address) instead of from public/build.
    if (existsSync(join('public', 'hot'))) {
        throw new Error(
            'public/hot exists, so the Vite dev server is (or was) running. Stop `composer dev`, ' +
                'delete public/hot, run `npm run build`, then try again.',
        );
    }

    if (!existsSync(join('public', 'build', 'manifest.json'))) {
        throw new Error(
            'public/build is missing. Run `npm run build` first (the `npm run e2e` script does it).',
        );
    }

    // The sign-up test reads the verification email from Mailpit.
    try {
        const response = await fetch(`${MAILPIT_URL}/api/v1/info`);

        if (!response.ok) {
            throw new Error(`status ${response.status}`);
        }
    } catch (error) {
        throw new Error(
            `Mailpit is not answering at ${MAILPIT_URL} (${String(error)}). Run \`docker compose up -d\`.`,
        );
    }

    // DB_DATABASE is forced to voxtopia_e2e by e2eEnv, so this can never touch your own data.
    execFileSync(
        'php',
        ['artisan', 'migrate:fresh', '--seed', '--force', '--no-interaction'],
        { env: { ...process.env, ...e2eEnv }, stdio: 'inherit' },
    );
}
