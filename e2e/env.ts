// The settings the test app runs with. They are passed to every PHP process the tests start
// (the web server and the database reset). Variables from the environment win over the
// .env files, so even if .env.e2e were missing, the database could never be your real one.

export const PORT = 8001;
export const BASE_URL = `http://127.0.0.1:${PORT}`;
export const MAILPIT_URL = process.env.MAILPIT_URL ?? 'http://127.0.0.1:8025';

export const e2eEnv: Record<string, string> = {
    APP_ENV: 'e2e',
    APP_URL: BASE_URL,
    DB_DATABASE: 'voxtopia_e2e',
    CACHE_STORE: 'array',
    QUEUE_CONNECTION: 'sync',
    // The built-in PHP server handles one request at a time unless told otherwise
    // (not supported on Windows, where it is simply left out).
    ...(process.platform === 'win32' ? {} : { PHP_CLI_SERVER_WORKERS: '4' }),
};
