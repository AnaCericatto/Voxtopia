# Voxtopia

[![tests](https://github.com/AnaCericatto/Voxtopia/actions/workflows/tests.yml/badge.svg)](https://github.com/AnaCericatto/Voxtopia/actions/workflows/tests.yml)

A web app to plan voxel builds in 2D and 3D, share them, and walk others through them step by step.

**Status:** M0 and M1 done (v1.0.0), M2 (sharing) next. See the [design document](docs/Design%20Document.md) for the plan and the milestones.

**Stack:** Laravel, Inertia, React, TypeScript, Tailwind, three.js (react-three-fiber), Zustand, PostgreSQL, Pest, Vitest.

## Requirements

- PHP 8.4 or newer, and Composer
- Node 22 or newer
- Docker (runs PostgreSQL and Mailpit)

## Run it locally

```bash
docker compose up -d      # start PostgreSQL and Mailpit
composer setup            # install dependencies, create .env, app key, run migrations, build assets
php artisan db:seed       # the 32 official pieces (the editor needs them) and a test user
composer dev              # start the app and the Vite dev server
```

| What                                                            | Where                                                                                                                   |
| --------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| The app                                                         | http://localhost:8000                                                                                                   |
| Mailpit (fake inbox: verification and reset emails arrive here) | http://localhost:8025                                                                                                   |
| PostgreSQL                                                      | `127.0.0.1:5432`, databases `voxtopia` (development) and `voxtopia_testing` (tests), user `voxtopia`, password `secret` |

Open the app and log in with `test@example.com` / `password` (the seeder creates this user), or register a new account. Press **New build**, choose a size and the editor opens. Press **Save** (or Ctrl+S) to keep your work. Your builds are listed under **My builds**.

The official pieces are data, not demo data. After deploying, run:

    php artisan db:seed --class=OfficialPiecesSeeder --force

It is idempotent, so run it again whenever the palette changes.

The database settings are for local development only.

If port 5432 is already used by another PostgreSQL, change the left side of the port mapping in
`docker-compose.yml` (for example `"127.0.0.1:5433:5432"`) and set `DB_PORT=5433` in `.env`.

To delete all local data and start over: `docker compose down -v`, then run the steps above again.

## Troubleshooting

| Problem                                                                                        | Fix                                                                                                                                                                        |
| ---------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| "Connection refused" on `127.0.0.1:1025` when the app sends an email (register, verify, reset) | Mailpit is not running. Run `docker compose up -d`, or set `MAIL_MAILER=log` in `.env` to write emails to `storage/logs/laravel.log` instead.                              |
| Tests are very slow                                                                            | Turn Xdebug off, or run with `XDEBUG_MODE=off`.                                                                                                                            |
| Tests cannot connect to the database                                                           | Check that the `voxtopia_testing` database exists. The Docker init script creates it the first time. If the volume is older, run `docker compose down -v` and start again. |
| The editor shows no pieces                                                                     | Run `php artisan db:seed` (the editor needs the official pieces).                                                                                                          |

## Project layout

| Where                                                                         | What                                                                                           |
| ----------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `app/Actions`, `app/Http`, `app/Models`, `app/Policies`, `app/Support/Builds` | Backend: save and create builds, controllers, validation (`BuildDataValidator`)                |
| `resources/js/lib/build`                                                      | Editor logic without React: store, undo/redo, painting, picking, validation. Unit tested       |
| `resources/js/components/editor`                                              | Editor screen: panels, shortcuts and the three.js scene                                        |
| `resources/js/pages`                                                          | Inertia pages (one per route)                                                                  |
| `tests/fixtures/build-validation.json`                                        | Test cases shared by the PHP and TypeScript validators                                         |
| `tests/Helpers.php`, `resources/js/lib/build/test-helpers.ts`                 | Shared test builders (PHP and TypeScript), so no test file repeats its setup                   |
| `docs`                                                                        | [Design document](docs/Design%20Document.md) and the [build data format](docs/build-format.md) |

## Checks

```bash
composer test         # code style (Pint), static analysis (Larastan), then the Pest tests
npm run check         # frontend lint and format (Vite+)
npm run types:check   # TypeScript
npm test              # frontend unit tests (Vitest)
composer ci:check     # everything CI runs
```

`composer lint` and `npm run check:fix` fix style problems automatically.
CI runs `composer ci:check` on PHP 8.4 and 8.5, against a PostgreSQL service.

## Contributing

`main` is protected: work on a short branch and open a pull request. See [CONTRIBUTING.md](.github/CONTRIBUTING.md).
Changes per release are listed in [CHANGELOG.md](.github/CHANGELOG.md).

## License

The code is released under the [MIT License](LICENSE). This covers the source code only. Images and pieces uploaded by users belong to their authors.
