# Testing notes

## How the suites run
- PHP: Pest on PostgreSQL (`composer test`). All helpers live in `tests/Helpers.php`, so two files can never define the same function. PHPUnit fails on warnings and risky tests (`failOnWarning`, `failOnRisky` in `phpunit.xml`).
- Frontend: Vite+ (`npm test`). New tests go in a `__tests__` folder next to the code.
- CI (`composer ci:check`): lint, types, frontend tests, the SSR build, then the PHP suite on PHP 8.4 and 8.5. A second workflow audits packages.

## What is covered on purpose
- Every route is on a list or protected (`RouteInventoryTest`), so a new route cannot go out without login or a rate limit.
- Rate limits are really tripped, not just present: `RateLimitTest` (saving, making and deleting builds, the profile and account deletion, the password change, and counting each person on their own) and the per-feature tests (viewing, copying, liking, sharing, the photo, sign-up and login).
- The request-size cap on saving (`RequestSizeTest`): an oversized save gets 413, saves nothing and gives the editor a message.
- Visibility: a private build answers 404 to everyone but the owner, on every route.
- The build validator has a PHP and a TypeScript twin that share `tests/fixtures/build-validation.json`.
- Database rules: the CHECK constraints (`DatabaseConstraintsTest`), the cleanup of deleted builds (`BuildPruneTest`) and the seeder (`DatabaseSeederTest`).
- Pure frontend rules: editor store and undo, picking, painting, save rules (`versionAfterSave`, `saveFailure`, `leavesEditor`), panels and appearance.

## Browser tests (Playwright)

-They sign up a person, build and save, and share a build, in a real browser against a throwaway copy of the app (port 8001, database `voxtopia_e2e`, mail in Mailpit).
-One-time setup: `npx playwright install chromium`, `docker compose up -d`, `docker compose exec postgres createdb -U voxtopia voxtopia_e2e`.
-Run: stop `composer dev` first (it blocks the tests), then `npm run e2e`. Use `npm run e2e:ui` to watch and debug. A failed run opens a report with a screenshot and a trace.

## Rules for writing tests
- A test that expects a failure checks that nothing changed (the row, the file, the session), not only the status code.
- One failing database statement per test: Postgres aborts the transaction after an error, so a second statement in the same test would fail for the wrong reason.
- `actingAs()` stays for the rest of the test, so make guest requests first.
- Call the seeder directly (`(new DatabaseSeeder)->setContainer(app())->run()`), not `$this->seed()`, which asks questions in a production environment.
- Use `Storage::fake('public')` in `beforeEach` for anything that touches photos.

## Not done yet (plan)
- **Coverage report.** Add a CI job with `pcov` (free) running `php artisan test --coverage`. Do not enforce a minimum at first; look at the numbers for a few weeks.
- **React component tests.** Needs `jsdom` and `@testing-library/react`. First targets: `FormField` (error linked to the input), `useUnsavedWarning` (confirm on leave and on logout), `PasswordInput` (keyboard toggle).