# Voxtopia

[![tests](https://github.com/AnaCericatto/Voxtopia/actions/workflows/tests.yml/badge.svg)](https://github.com/AnaCericatto/Voxtopia/actions/workflows/tests.yml)

A web app to plan voxel builds in 2D and 3D, share them, and walk others through them step by step.

**Status:** early development. M0 (foundations) is done. M1 is in progress: the build format, validation, the builds API and the 3D editor work.
Saving from the editor, "My builds" and the viewer come next. See the [design document](docs/Design%20Document.md) for the plan and the milestones.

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

The official pieces are data, not demo data. After deploying, run:

    php artisan db:seed --class=OfficialPiecesSeeder --force

It is idempotent, so run it again whenever the palette changes.

The seeder creates the user `test@example.com` with the password `password`.
The database settings are for local development only.

If port 5432 is already used by another PostgreSQL, change the left side of the port mapping in
`docker-compose.yml` (for example `"127.0.0.1:5433:5432"`) and set `DB_PORT=5433` in `.env`.

To delete all local data and start over: `docker compose down -v`, then run the steps above again.

## Project layout

| Where                                                                         | What                                                                                           |
| ----------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `app/Actions`, `app/Http`, `app/Models`, `app/Policies`, `app/Support/Builds` | Backend: save and create builds, controllers, validation (`BuildDataValidator`)                |
| `resources/js/lib/build`                                                      | Editor logic without React: store, undo/redo, painting, picking, validation. Unit tested       |
| `resources/js/components/editor`                                              | Editor screen: panels, shortcuts and the three.js scene                                        |
| `resources/js/pages`                                                          | Inertia pages (one per route)                                                                  |
| `tests/fixtures/build-validation.json`                                        | Test cases shared by the PHP and TypeScript validators                                         |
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

## Try it

Run `docker compose up -d`, `composer setup`, `php artisan db:seed` and `composer dev`. Then register or log in with `test@example.com` / `password`, press **New build**, choose a size and the editor opens. Press **Save** (or Ctrl+S) to keep your work. Your builds are listed under **My builds**.

## Contributing

`main` is protected: work on a short branch and open a pull request. See [CONTRIBUTING.md](.github/CONTRIBUTING.md).
Changes per release are listed in [CHANGELOG.md](.github/CHANGELOG.md).

## License

The code is released under the [MIT License](LICENSE). This covers the source code only. Images and pieces uploaded by users belong to their authors.
