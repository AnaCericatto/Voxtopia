import { defineConfig, devices } from '@playwright/test';

import { BASE_URL, PORT, e2eEnv } from './e2e/env';

const isCI = process.env.CI !== undefined;

export default defineConfig({
    testDir: './e2e',
    // One test app and one database: the tests run one after the other.
    workers: 1,
    fullyParallel: false,
    forbidOnly: isCI,
    retries: isCI ? 1 : 0,
    timeout: 60_000,
    expect: { timeout: 10_000 },
    reporter: isCI
        ? [['list'], ['html', { open: 'never' }]]
        : [['list'], ['html', { open: 'on-failure' }]],

    // Empties the test database and adds the official pieces. See e2e/global-setup.ts.
    globalSetup: './e2e/global-setup.ts',

    use: {
        baseURL: BASE_URL,
        // The app marks its test hooks as data-test="..." (not Playwright's default data-testid).
        testIdAttribute: 'data-test',
        trace: 'retain-on-failure',
        screenshot: 'only-on-failure',
        launchOptions: {
            // The viewer draws with WebGL. A computer without a graphics card (like a CI machine)
            // needs the software renderer.
            args: [
                '--use-angle=swiftshader',
                '--enable-unsafe-swiftshader',
                '--ignore-gpu-blocklist',
            ],
        },
    },

    projects: [
        // Signs up one user and saves the browser's login to e2e/.auth/user.json.
        { name: 'setup', testMatch: /auth\.setup\.ts/ },
        {
            name: 'chromium',
            use: {
                ...devices['Desktop Chrome'],
                storageState: 'e2e/.auth/user.json',
            },
            dependencies: ['setup'],
            testMatch: /.*\.spec\.ts/,
        },
    ],

    // The test app: PHP's own server on port 8001, with the e2e settings. It serves the files in
    // public/build, so run `npm run build` first (the "e2e" script does).
    webServer: {
        command: `php artisan serve --host=127.0.0.1 --port=${PORT} --no-reload`,
        url: `${BASE_URL}/up`,
        reuseExistingServer: !isCI,
        timeout: 60_000,
        gracefulShutdown: { signal: 'SIGTERM', timeout: 5_000 },
        env: e2eEnv,
        stdout: 'ignore',
        stderr: 'pipe',
    },
});
