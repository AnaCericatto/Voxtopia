# Changelog

Notable changes per release, following [Keep a Changelog](https://keepachangelog.com/). Versions follow the milestones in `docs/Design Document.md`.

## [Unreleased]

## [1.0.0] - 2026-12-06
### Added
- The 32 official pieces, loaded from the database by `OfficialPiecesSeeder`
- Build data format (version 1) with a PHP validator and a TypeScript validator that run the same shared test cases
- Builds API: create, show, edit, save and delete, with limits read from `config/builds.php`
- 3D editor: place, remove, replace, assign step and pick tools, height and width brushes, layers, rotation, undo and redo, piece panel and keyboard shortcuts
- 2D plan view of the build
- Steps panel: add, rename, write instructions and delete steps, and assign blocks to a step
- Viewer: walk through a build step by step, with the materials list for each step
- Saving detects a build that was saved somewhere else (another tab or device) and refuses to overwrite it
- Usernames are lowercase and some names are reserved; profiles have a bio of up to 280 characters
- Shared test helpers for PHP (`tests/Helpers.php`) and TypeScript (`test-helpers.ts`), and tests for the username and bio rules
- Troubleshooting table in the README (mail, Xdebug, test database, seeding)
- Collapsible tools and pieces panels in the editor. They remember their state in the browser and float over the canvas on small screens, where they start closed

### Changed
- CI runs on PHP 8.4 and 8.5, cancels a run when a newer push arrives, has a 15 minute timeout and caches npm downloads
- Static analysis (Larastan) moved from level 7 to level 9
- TypeScript is stricter: `noUncheckedIndexedAccess`, `verbatimModuleSyntax`, `noImplicitReturns`, `noFallthroughCasesInSwitch` and the unused checks
- Stricter lint rules: `eqeqeq`, `no-console`, `no-explicit-any`, `no-non-null-assertion` and `consistent-type-imports`
- Account pages share small components (`FormField`, `StatusMessage`, `UserAvatar`), and only the user fields the pages use are sent to the browser
- The appearance cookie is checked against `light`, `dark` and `system` before it is used
- `store.test.ts` is split by topic; test limits are read from the config instead of repeated numbers

### Fixed
- The cursor is now visible over empty cells for Remove, Replace and Assign step

### Removed
- Starter-kit leftovers: unused code and hooks, redundant platform packages in `package.json`, the missing `tailwind.config.js` entry and the extra watch ignores in `vite.config.ts`
- Planning labels (such as `Q1` or `D9`) from comments and test names

## [0.0.1] - 2026-11-24
### Added
- Laravel 13, Inertia, React and TypeScript, from the official starter kit
- ULID primary keys
- PostgreSQL 17 and Mailpit through Docker Compose
- CI: formatting, lint, types, Vitest and Pest on Postgres
- Accounts with username and bio, email verification, password reset and two-factor authentication
- Header layout with guest navigation, and a Voxtopia landing page
- My builds page, New build dialog and delete
- Editor page with title, Save (button and Ctrl+S), unsaved marker and a warning when leaving

### Changed
- `/dashboard` now redirects to My builds

### Removed
- Temporary `/dev/scene` editor demo and the placeholder dash