# M2 security review (sharing)

Reviewed after issues 1 to 6 (sharing, viewer, copy, likes, profile, photo), then again on login
and permissions, on the data layer, and on configuration. Each line says what was found, what fixed it,
and where a test proves it.

## Findings and fixes

| #   | Finding                                                                                                                                                      | Risk   | Fix                                                                                                                                  | Test                                                  |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------ | ------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------- |
| 1   | `GET /builds/{id}/copy` and `/like` redirected for a private build that exists and gave 404 for one that does not, so a stranger could tell which ids exist. | Medium | Both now check `view` first, so they answer 404 in both cases.                                                                      | `BuildCopyTest`, `BuildLikeTest`                      |
| 2   | Routes that change data without a rate limit: make and delete a build, change the profile, delete the account, remove the photo.                              | Medium | New limiters `build-writes` and `account-writes`.                                                                                    | `RouteInventoryTest`, `RateLimitTest`                 |
| 3   | The sign-up page and form had no limit, so accounts could be made in bulk.                                                                                    | Medium | `throttle:auth-pages`: 30 per minute per address on every login and sign-up page and form.                                           | `HardeningTest`                                       |
| 4   | The content security policy allowed images only from this exact address. Profile photos would be blocked from a bucket or CDN.                                | Low    | The address of the avatar disk is added to `img-src`.                                                                                | `HardeningTest`                                       |
| 5   | No `Cross-Origin-Opener-Policy`.                                                                                                                              | Low    | `same-origin` on every response.                                                                                                     | `HardeningTest`                                       |
| 6   | The session cookie was not marked secure unless `SESSION_SECURE_COOKIE` was set by hand.                                                                     | Low    | On by default when `APP_ENV=production`.                                                                                             | (config)                                              |
| 7   | Nothing checked packages for known problems.                                                                                                                  | Low    | `audit.yml`: `composer audit` and `npm audit` on every pull request and every Monday.                                                | (CI)                                                  |
| 8   | Nothing stopped a new route from going out without login or rate limit.                                                                                       | Low    | `RouteInventoryTest` walks every route of our controllers.                                                                           | `RouteInventoryTest`                                  |
| 9   | A password change or reset did not sign out other devices, so a stolen session survived it.                                                                   | Medium | `authenticateSessions()`, and `Auth::logoutOtherDevices()` when the password is changed.                                             | `SecurityTest`                                        |
| 10  | A new email address needed no password, so a stolen session could take over the account through "forgot password".                                           | Medium | The current password is required when the email changes.                                                                             | `ProfileUpdateTest`                                   |
| 11  | A person with an unverified email could not delete the account or change the password.                                                                        | Low    | Those routes need a login, not a verified email.                                                                                     | `RouteInventoryTest`, `SecurityTest`                  |
| 12  | Deleting an account was not atomic: a failure halfway left the person signed out with part of the data gone.                                                  | Low    | One transaction (the `DeleteAccount` action) for the likes and the user; the photo file is deleted after it.                         | `DeleteAccountTest`, `AvatarTest`                     |
| 13  | A 429 on a page showed the framework page, and the 429 message talked about saving.                                                                           | Low    | Our error page has a 429 text, and the message is generic.                                                                           | `HardeningTest`                                       |
| 14  | Fake sign-ups got a public profile page showing their bio.                                                                                                    | Low    | `/u/{username}` answers 404 until the email is verified (the person still sees their own).                                           | `UserProfileTest`                                     |
| 15  | The seeder created `test@example.com` with the password `password` in every environment, including production.                                               | Low    | The test user is created only when `APP_ENV=local`. In production the README says to run `OfficialPiecesSeeder` only.                | `DatabaseSeederTest`                                  |
| 16  | Two photo uploads at the same moment could each read the old photo path, so one new file stayed on disk with no owner.                                       | Low    | `SetAvatar::replacePath()` reads and replaces the path inside a transaction with a row lock (`lockForUpdate`).                       | `AvatarTest`                                          |
| 17  | The rules about builds (visibility, counters, block limits) lived only in PHP, so a bug or a manual query could store a row the app would refuse.           | Low    | CHECK constraints in the `add_integrity_checks` migration repeat the rules in the database.                                         | `DatabaseConstraintsTest`                             |
| 18  | A deleted build stayed in the database forever, so data the person asked to remove was never really removed.                                                 | Low    | Deleted builds are kept 7 days (`builds.trash_days`), then removed for good by `model:prune`, scheduled daily.                       | `BuildPruneTest`                                      |
| 19  | A shared (unlisted or public) build could be saved with no blocks, leaving an empty page open to everyone.                                                   | Low    | `SaveBuild` refuses it with a message. A private build may still be empty.                                                           | `BuildSharingTest`                                    |
| 20  | Account and build rules (email change, password change, deleting a build) lived in controllers, which made them easy to skip when a new route was added.    | Low    | Moved into actions: `UpdateProfile`, `ChangePassword`, `DeleteBuild`. Controllers only authorize, call one action and respond.       | `ProfileUpdateTest`, `SecurityTest`, `BuildControllerTest` |

## Checked, nothing to change

- **Who can see what.** Every build route goes through `BuildPolicy`. A private build answers 404, so nobody learns it exists.
- **Authorization before validation.** Update and share check the policy in the Form Request, so a stranger's payload is never read.
- **Mass assignment.** `User` fills only `name, username, email, bio, password`. `avatar_path` is not fillable, and a test sends it by hand.
- **SQL.** Queries use the query builder with bindings. The only raw SQL is in migrations.
- **Cross-site scripting.** React escapes text. `dangerouslySetInnerHTML` appears once, for the two-factor QR code, which the server draws and is not user text. The bio is shown as text.
- **Cross-site request forgery.** Everything that changes data is POST, PUT, PATCH or DELETE behind the `web` middleware. The two "start" routes only redirect.
- **Uploads.** Type from the content, size in pixels from the header, always re-encoded, own random name, deleted with the account.
- **Email never leaves.** The profile and the viewer author send only name and username.
- **Guests.** Only `builds.show` and `users.show`, both limited and `noindex`.
- **Passwords.** The current password is needed to change the password or delete the account. The security page asks for password confirmation. Login is limited to 5 a minute per email and address.
- **Rate limits really work.** `RateLimitTest` and the per-feature tests trip the limits on saving, making and deleting builds, copying, liking, sharing, the profile, the photo, the password and the sign-up pages, not only check that a limit is present.
- **Save size.** `RequestSizeTest` checks that an oversized save answers 413, saves nothing and shows the editor a message.
- **Dependencies.** `composer audit --locked` and `npm audit` are clean after the passkey packages were updated (`web-auth/webauthn-lib`, `web-auth/cose-lib`, `spomky-labs/cbor-php`, `spomky-labs/pki-framework`).

## Accepted

- A username that exists and one that does not can be told apart. Usernames are public: they show on every build.
- The forgot-password form says whether an email exists. Sign-up does the same ("email taken"), so hiding it in one place gains nothing.
- Likes can be inflated with many real accounts. Mitigated by verified email and the limits above. Moderation comes in M7.
- A person who changes their email is unverified until they confirm it, and their profile page answers 404 to others meanwhile.
- **`script-src 'unsafe-inline'` stays in the content security policy.** The small script in `app.blade.php` that applies the theme before the page paints is inline. Without `'unsafe-inline'` it would be blocked and the page would flash. Risk: if an attacker ever got HTML into a page, an inline script would run. React escapes all text, so there is no such path today. Plan: a nonce (`Vite::useCspNonce()`) in M7 (see the design document, section 13).

## For the first deployment

- Set `APP_DEBUG=false`, `APP_ENV=production` and an `APP_URL` that matches the address people use.
- **Proxies.** The demo runs behind Caddy (`deploy/compose.yaml`), which ends HTTPS. `TRUSTED_PROXIES` (read in `bootstrap/app.php`) names Caddy's address range, so only its `X-Forwarded-*` headers are believed. That is safe only because the app's port is not published: nothing else can reach it, so nobody can forge those headers. It is empty on a computer and in the tests, which trusts nobody. The CloudFront setup is kept for later: `TrustCloudFront` (`app/Http/Middleware/TrustCloudFront.php`) refuses requests without the secret header, makes the request HTTPS under the host from `APP_URL`, and reads the visitor's address from `CloudFront-Viewer-Address`. It ignores `X-Forwarded-For` because a visitor can forge it. A different host needs its own answer here before the per-address limits mean anything.
- **Request size.** `LimitRequestSize` runs after PHP has read the body, so it protects the validator, not memory. Set the real limit in the web server (`client_max_body_size` in nginx) and in `php.ini` (`post_max_size`), a little above `builds.limits.request_bytes`.
- **Photos.** Serve `/storage` with `X-Content-Type-Options: nosniff`, and never run PHP from that folder. If the photos move to a bucket, set `AVATAR_DISK` and check the content security policy still allows the address. Run `php artisan storage:link` on every new server (`composer setup` does it).
- **Scheduler.** Add a cron entry that runs `php artisan schedule:run` every minute. Without it, deleted builds are never removed for good (finding 18).
- **Server rendering.** Either run the SSR process, or set `INERTIA_SSR_ENABLED=false`. With it on and no process running, pages are slower while the app waits for a timeout.
- **Database connection.** Set `DB_SSLMODE` (for example `require`) when the database is not on the same machine, so the connection is encrypted.
- **Logs.** Use `LOG_STACK=daily` so log files rotate and do not fill the disk.
- **HSTS.** The header includes `includeSubDomains`. Only deploy it when every subdomain of the site works over HTTPS, because browsers remember it.
- Run `composer audit` and `npm audit` by hand once before the first release.

## For M4 (custom pieces)

- **Copies with private pieces.** A copy inherits the fallback look of pieces the new owner may not see (rule R2). Add a test that a copy never carries a private piece's name, id or image address.
- **Deleting an account** is blocked while other people's builds reference the person's pieces (`build_pieces` foreign key). Decide whether to archive the pieces (they keep rendering) or refuse the deletion with a message, and test the choice.
- **Palette with a null piece.** `deserialize` in the editor assumes every palette entry is an object. The server never sends a null today. Make it reject one with a clear error, with a test.
- **History memory.** Undo history is capped at 100 commands, not by changed cells. Measured worst case about 30 MB (100 commands of 20,000 cells). Add a cap on cells if bigger grids are allowed.