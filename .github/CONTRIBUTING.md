# Contributing

## Workflow
- `main` is protected. Work on a short branch (`feat/...`, `fix/...`, `chore/...`, `docs/...`) and open a pull request.
- Commit messages follow [Conventional Commits](https://www.conventionalcommits.org/): `feat(editor): add undo`.
- CI must be green before merging.

## Before you push

```bash
composer test         # Pint, Larastan, Pest
npm run check         # lint and format (Vite+)
npm run types:check   # TypeScript
npm test              # Vitest
```

`composer lint` and `npm run check:fix` fix style problems automatically.

## How the code is organised
- **Controllers are thin:** they authorize, call one action and answer. Anything that writes to the database is an action in `app/Actions`, and the action owns its transaction. A controller has no `DB::transaction`.
- **Validation** is in a Form Request. **Who may do what** is in a policy, and a private build answers 404, not 403.
- **Every route that changes something** needs `auth` and a rate limit. `tests/Feature/RouteInventoryTest.php` fails if one doesn't.
- **Tests:** frontend tests go in an `__tests__` folder next to the code. PHP helpers go in `tests/Helpers.php` only, never inside a test file.
- **Dark mode** must keep working: use the theme colours, not fixed ones.

## Releases
Each milestone ends with an annotated tag (`v0.1.0`, ...) and an entry in `CHANGELOG.md`.