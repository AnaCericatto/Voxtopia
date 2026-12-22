# Changelog

Notable changes per release, following [Keep a Changelog](https://keepachangelog.com/). Versions follow the milestones in `docs/Design Document.md`.

## [Unreleased]

### Added
- Added querie worker. So a slow job do not block a page.
- The photo plan format: a shared fixture, a PHP validator that rejects instead of clipping, and an expander that turns a plan into build data
- The provider contract for the photo import (PhotoToPlanProvider), config/ai.php, and a fake provider that needs no key and costs nothing

## [1.2.0] - 2026-12-17

### Added
- Welcome page: colored cubes fall like rain from the top and stack along the bottom, across the whole width of the window at any size (the pile grows with the window). They fall once. Clicking a cube makes it and the cubes above it jump. With "reduce motion" on, the pile is just there
- Demo deployment (M2.1): `deploy/` with the Compose file, `.env.example` and `backup.sh`, an `image` workflow that publishes `ghcr.io/anacericatto/voxtopia`, and `docs/deployment-demo.md`
- Browser tests with Playwright (M2.2), also run in CI
- A neo-brutalist logo and icons
- Search: BuildSearch finds public builds by title words, author, game and tags, with three orders and partial indexes
- Explore page with search by title, author, game and tags, three sort orders and pagination; tags and games link to it.

### Changed
- The layout accepts `wide`, so a page can use the whole width of the window (the welcome page does)
- `.gitignore` also keeps keys (`*.pem`), backups and database dumps out of git

### Fixed
- Guests see Log in and Register in the header on small screens (they were only in the menu)
- `package-lock.json` was corrupted and made the image build fail; it is regenerated
- The `image` workflow can publish the package (`packages: write`)

## [1.1.0] - 2026-12-09
M2: sharing, copying, likes, profiles and profile photos, plus two security and quality reviews.

### Added
- Sharing: a build is `private`, `unlisted` (anyone with the link) or `public`, chosen in the Share dialog of the editor. "My builds" shows a badge with the visibility
- The viewer is open to guests for unlisted and public builds. A private build answers 404, so nobody learns it exists. Viewer pages are kept out of search engines
- Copying: the owner can allow copies. A signed-in person makes their own editable copy, which keeps the credit (`forked_from_id`). Owners can duplicate their own builds. Guests get "Log in to copy"
- Likes on public builds: like and unlike, a counter and "Log in to like" for guests. Repeating a request is harmless
- Public profile page at `/u/{username}` with the name, bio, member-since date and public builds
- Profile photo: upload with a crop, re-encoded to WebP, and remove. The disk is set with `AVATAR_DISK`
- Deleted builds go to a trash and are removed for good after 7 days (`builds.trash_days`) by a daily `model:prune`
- Security headers on every response (content security policy, `X-Frame-Options`, `nosniff`, `Cross-Origin-Opener-Policy`, `Referrer-Policy`, HSTS in production)
- Rate limits on every route that changes data, on sign-up and login pages, on viewing builds and profiles, and on the password change
- A size cap on saving a build (`request_bytes`) that answers 413 and keeps the editor's work
- A "Slow down" error page for 429
- Database CHECK constraints for the rules the app already enforced (`add_integrity_checks` migration)
- `RouteInventoryTest`: a new route cannot go out without login or a rate limit
- A dependency audit workflow (`composer audit` and `npm audit`)
- Docs: `docs/security-m2.md`, `docs/accessibility.md`, `docs/testing.md`, a new `CONTRIBUTING.md` and pull request template
- Setting `INERTIA_SSR_ENABLED` to turn server rendering on or off

### Changed
- Changing the email asks for the current password and marks the new address as unverified. Changing or resetting the password signs out the other devices
- Deleting an account is one transaction (`DeleteAccount`), signs the person out first, and also works for an unverified email. The same goes for changing the password
- Business rules moved out of controllers into actions: `UpdateProfile`, `ChangePassword`, `DeleteAccount`, `DeleteBuild`, `ChangeSharing`, `CopyBuild`, `SetLike`
- Saving a shared build with no blocks is refused with a message
- The seeder creates the test user only in the `local` environment. In production run `OfficialPiecesSeeder`
- After a save, the next save starts from the new version, so two saves in a row cannot report a false conflict
- Clicking Log out with unsaved changes asks "Leave without saving?"
- Error text and success text use darker colors, and the focus ring is darker, so they meet WCAG AA contrast
- Form errors are linked to their inputs and announced by screen readers; the "show password" button can be reached with the keyboard
- Animations stop for people who asked their system for less motion
- The dark theme stays parked: the page never asks for a dark color scheme until `DARK_THEME_READY` is turned on. The appearance code is unchanged
- The saved appearance is read safely (blocked or edited browser storage no longer crashes the page)
- CI: actions are pinned to commit hashes, checkout does not keep credentials, `composer ci:check` also builds the SSR bundle, and PHPUnit fails on warnings and risky tests
- `composer setup` runs `storage:link`
- Four frontend tests moved into `lib/__tests__`; the `runRule()` test helper moved to `tests/Helpers.php`
- The project metadata names Voxtopia (`composer.json`), and the design document says what came from the starter kit and what is original work

### Fixed
- The copy and like links no longer show whether a private build exists
- A person who has not verified their email no longer has a public profile page
- The session cookie is secure by default in production
- A failed account deletion no longer leaves part of the data gone

### Security
- Updated the passkey packages (`web-auth/webauthn-lib`, `web-auth/cose-lib`, `spomky-labs/cbor-php`, `spomky-labs/pki-framework`) to clear known advisories
- See `docs/security-m2.md` for all 20 findings, what fixed each one, and what was accepted on purpose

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