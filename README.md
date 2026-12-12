# Voxtopia

[![tests](https://github.com/AnaCericatto/Voxtopia/actions/workflows/tests.yml/badge.svg)](https://github.com/AnaCericatto/Voxtopia/actions/workflows/tests.yml)

A web app to plan voxel builds in 2D and 3D, share them, and walk others through them step by step.

**Status:** M0, M1 and M2 done (v1.1.0). The demo deployment (M2.1) is set up and waiting for AWS to finish the HTTPS and e-mail steps. Browser tests (M2.2) are done. M3 (discovery) and M2.5 (AI photo, Google sign-in, passkeys) are next. See the [design document](docs/Design%20Document.md) for the plan and the milestones.

**Stack:** Laravel, Inertia, React, TypeScript, Tailwind, three.js (react-three-fiber), Zustand, PostgreSQL, Pest, Vitest.

**Built on** the official Laravel React starter kit. What came from it, what I customized and what I wrote is listed in the [design document](docs/Design%20Document.md#41-what-came-from-the-starter-kit-and-what-is-mine).

## What you can do

- Plan a build in a 3D editor and a 2D plan view, with tools, brushes, layers, undo and redo
- Split a build into steps with instructions, and walk others through it in the viewer with a materials list for each step
- Share a build as private, unlisted (anyone with the link) or public
- Let others copy a build (the copy keeps the credit), and like public builds
- Have a public profile page (`/u/your-name`) with a bio, a photo and your public builds

## Requirements

- PHP 8.4 or newer, and Composer
- Node 22 or newer
- Docker (runs PostgreSQL and Mailpit)

## Run it locally

```bash
docker compose up -d      # start PostgreSQL and Mailpit
composer setup            # install dependencies, create .env, app key, run migrations, link storage, build assets
php artisan db:seed       # the 32 official pieces (the editor needs them) and a test user
composer dev              # start the app and the Vite dev server
```

| What                                                            | Where                                                                                                                   |
| --------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| The app                                                         | http://localhost:8000                                                                                                   |
| Mailpit (fake inbox: verification and reset emails arrive here) | http://localhost:8025                                                                                                   |
| PostgreSQL                                                      | `127.0.0.1:5432`, databases `voxtopia` (development) and `voxtopia_testing` (tests), user `voxtopia`, password `secret` |

Open the app and log in with `test@example.com` / `password` (the seeder creates this user, in the `local` environment only), or register a new account. Press **New build**, choose a size and the editor opens. Press **Save** (or Ctrl+S) to keep your work. Your builds are listed under **My builds**.

The database settings are for local development only.

If port 5432 is already used by another PostgreSQL, change the left side of the port mapping in
`docker-compose.yml` (for example `"127.0.0.1:5433:5432"`) and set `DB_PORT=5433` in `.env`.

To delete all local data and start over: `docker compose down -v`, then run the steps above again.

## Settings in `.env`

`composer setup` copies `.env.example` to `.env`. These are the settings you may want to change:

| Setting               | What it does                                                                                                                                 |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `APP_URL`             | The address people use in the browser. It must match exactly (profile photos and links are built from it)                                    |
| `AVATAR_DISK`         | Where profile photos are stored. `public` (default) writes to `storage/app/public`, which `storage:link` makes visible at `/storage`         |
| `INERTIA_SSR_ENABLED` | `true` renders pages on the server too. Needs the SSR process running (`npm run build:ssr`, then the SSR server). Set `false` to turn it off |
| `MAIL_MAILER`         | `smtp` sends to Mailpit locally. `log` writes emails to `storage/logs/laravel.log`                                                           |

## Deploying

Nothing here is needed to develop locally. Before a real deployment:

- Set `APP_ENV=production`, `APP_DEBUG=false` and an `APP_URL` that matches the address people use.
- Load the official pieces: `php artisan db:seed --class=OfficialPiecesSeeder --force`. It is idempotent, so run it again whenever the palette changes. (The plain `db:seed` also creates a test user, only in `local`.)
- Run `php artisan migrate --force` and `php artisan storage:link`.
- Run the scheduler every minute with a cron entry (`php artisan schedule:run`). It removes builds that were deleted more than 7 days ago.
- Behind a load balancer, configure trusted proxies, or every visitor looks like one address and the rate limits count everybody together.
- Set the request-size limit in the web server too (`client_max_body_size` in nginx and `post_max_size` in `php.ini`).

The full list, with the reasons, is in [docs/security-m2.md](docs/security-m2.md).

## Troubleshooting

| Problem                                                                                        | Fix                                                                                                                                                                        |
| ---------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| "Connection refused" on `127.0.0.1:1025` when the app sends an email (register, verify, reset) | Mailpit is not running. Run `docker compose up -d`, or set `MAIL_MAILER=log` in `.env` to write emails to `storage/logs/laravel.log` instead.                              |
| Tests are very slow                                                                            | Turn Xdebug off, or run with `XDEBUG_MODE=off`.                                                                                                                            |
| Tests cannot connect to the database                                                           | Check that the `voxtopia_testing` database exists. The Docker init script creates it the first time. If the volume is older, run `docker compose down -v` and start again. |
| The editor shows no pieces                                                                     | Run `php artisan db:seed` (the editor needs the official pieces).                                                                                                          |
| Profile photos do not show                                                                     | Run `php artisan storage:link`, and check that `APP_URL` is the address in your browser bar.                                                                               |

## Project layout

| Where                                                                         | What                                                                                                                                                                                                      |
| ----------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `app/Actions`, `app/Http`, `app/Models`, `app/Policies`, `app/Support/Builds` | Backend: one action per use case (each with its own transaction), thin controllers, validation (`BuildDataValidator`), policies                                                                           |
| `resources/js/lib/build`                                                      | Editor logic without React: store, undo/redo, painting, picking, validation. Unit tested                                                                                                                  |
| `resources/js/components/editor`                                              | Editor screen: panels, shortcuts and the three.js scene                                                                                                                                                   |
| `resources/js/pages`                                                          | Inertia pages (one per route)                                                                                                                                                                             |
| `tests/fixtures/build-validation.json`                                        | Test cases shared by the PHP and TypeScript validators                                                                                                                                                    |
| `tests/Helpers.php`, `resources/js/lib/build/__tests__/test-helpers.ts`       | Shared test builders (PHP and TypeScript), so no test file repeats its setup                                                                                                                              |
| `docs`                                                                        | [Design document](docs/Design%20Document.md), the [build data format](docs/build-format.md), [security notes](docs/security-m2.md), [accessibility](docs/accessibility.md) and [testing](docs/testing.md) |

## Checks

```bash
composer test         # code style (Pint), static analysis (Larastan), then the Pest tests
npm run check         # frontend lint and format (Vite+)
npm run types:check   # TypeScript
npm test              # frontend unit tests (Vitest)
composer ci:check     # everything CI runs (lint, types, frontend tests, SSR build, PHP tests)
```

`composer lint` and `npm run check:fix` fix style problems automatically.
CI runs `composer ci:check` on PHP 8.4 and 8.5, against a PostgreSQL service. A separate workflow audits Composer and npm packages for known problems.

## Contributing

`main` is protected: work on a short branch and open a pull request. See [CONTRIBUTING.md](.github/CONTRIBUTING.md).
Changes per release are listed in [CHANGELOG.md](.github/CHANGELOG.md).

## License

The code is released under the [MIT License](LICENSE). This covers the source code only. Images and pieces uploaded by users belong to their authors.
