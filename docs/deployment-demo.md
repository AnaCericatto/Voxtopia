# Demo deployment (M2.1)

A live copy of Voxtopia on AWS to show people before the real deployment (M7). It is a demo, not production:
one server, one database, and no backups except the ones you make by hand.

```
Visitor --HTTPS--> CloudFront (demo.voxtopia.ca) --HTTP, secret header--> EC2 server
                                                                           |- app (FrankenPHP + Laravel)
                                                                           |- scheduler
                                                                           '- PostgreSQL
Sign-up and reset e-mails: the app --SMTP--> Amazon SES
```

**Cost and time limit.** The AWS Free plan gives credits and ends after 6 months or when the credits run out.
Then the account is suspended and, after 90 days, erased. A `t3.small` costs about $15 a month in credits, plus
disk and the public IPv4 address. Download a backup (section 9) well before the plan ends.

## Rules for secrets

These apply to every step below.

- The real settings live in `~/deploy/.env` **on the server only**. It is never committed (`.env` is in `.gitignore`).
- Generate secrets **on the server** and read them there. Never paste `APP_KEY`, `DB_PASSWORD`,
  `CLOUDFRONT_ORIGIN_SECRET`, the SES SMTP password or the `.pem` key into a chat, an issue or a screenshot.
  If one leaks, rotate it (section 11).
- Keep the `.pem` key and the backups **outside** the project folder. `.gitignore` also blocks them as a second guard.

## 1. Before you start (once)

- Turn on MFA for the root user, and use an IAM user (with MFA) for daily work.
- Create a budget alert in AWS Budgets and turn **off** "include credits as negative cost", or the alert never fires.
- Own a domain. The demo uses `demo.voxtopia.ca`. The domain's DNS is edited at the registrar (GoDaddy).
- Pick a region for the server and SES. The **CloudFront certificate must be in `us-east-1`**, whatever region the rest uses.

## 2. Amazon SES (start now: the approval takes time)

1. SES, **Verified identities**, **Create identity**. Verify the **domain** (`voxtopia.ca`, add the three DKIM CNAME records
   at the registrar) to send from any address at it, or verify a single e-mail address.
2. **Account dashboard**, **Request production access**. Say it is a portfolio project with sign-up and password-reset
   e-mails only, a few dozen users, and that bounces are not retried. The review can take more than a day and can be denied.
3. **SMTP settings**, **Create SMTP credentials**. Save the user name and password: they go in `.env` on the server.
   They are not your AWS access keys.

Until production access is granted (the "sandbox"), SES only sends **to verified addresses**. Verify the e-mail
addresses of the people you want to test with, or wait for approval. `MAIL_HOST` must name the same region as the identity.

## 3. The image

1. Merge the PRs and push the tag, or open **Actions, image, Run workflow**. The workflow builds the image and
   publishes `ghcr.io/anacericatto/voxtopia:latest`. If the push says `denied`, check that the workflow has
   `packages: write` and that the package allows the repository to write.
2. On GitHub open your profile, **Packages, voxtopia, Package settings**, and set the visibility to **Public**
   (the image contains no secrets: they are in `.env`). If you keep it private, on the server run
   `docker login ghcr.io -u anacericatto` with a token that only has `read:packages`.

## 4. The server (EC2)

1. **Launch instance**: name `voxtopia-demo`, **Amazon Linux 2023**, type **t3.small**, a new key pair
   (download the `.pem` and keep it **outside** the project), storage **20 GiB gp3**.
2. **Security group** (the firewall): allow **SSH (22) from My IP** and nothing else for now.
3. **Elastic IPs, Allocate, Associate** with the instance. The public address then survives a stop and start.
4. Back in **Security groups**, add an inbound rule: type **HTTP (80)**, source **a prefix list**,
   `com.amazonaws.global.cloudfront.origin-facing`. Only CloudFront can then reach the web port.
   If AWS complains about the number of rules, put this rule in its own security group.
5. Connect (PowerShell, in the folder of the key):

   ```powershell
   ssh -i voxtopia-demo-key.pem ec2-user@<the Elastic IP>
   ```

6. Install Docker and Docker Compose, and add a 1 GiB swap file (a safety net for a 2 GiB server):

   ```sh
   sudo dnf install -y docker
   sudo systemctl enable --now docker
   sudo usermod -aG docker ec2-user
   sudo mkdir -p /usr/local/lib/docker/cli-plugins
   sudo curl -SL https://github.com/docker/compose/releases/latest/download/docker-compose-linux-x86_64 \
     -o /usr/local/lib/docker/cli-plugins/docker-compose
   sudo chmod +x /usr/local/lib/docker/cli-plugins/docker-compose

   sudo dd if=/dev/zero of=/swapfile bs=1M count=1024
   sudo chmod 600 /swapfile && sudo mkswap /swapfile && sudo swapon /swapfile
   echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
   ```

   Log out and in again, so the `docker` group applies. Check with `docker compose version`.

## 5. Certificate and CloudFront

Create the certificate **before** the distribution, and the distribution **after** the server exists.

**Certificate**

1. **Certificate Manager** in **us-east-1**, **Request a public certificate** for `demo.voxtopia.ca`, DNS validation.
2. Add the CNAME record it shows at the registrar. Most registrars add the domain to the end of the name by themselves,
   so paste the name **without** `.voxtopia.ca` at the end. Check the record with `nslookup -type=CNAME <name>`.
3. Wait until the status is **Issued** (a few minutes).

**Distribution**

A brand new AWS account may be refused with "Your account must be verified before you can add new CloudFront resources".
Open a case in the Support Center (Account and billing) and wait for the answer; it can take a few days.

- **Origin type: Other.** **Origin domain:** the public DNS name of the server (`ec2-…compute.amazonaws.com`).
  **Protocol: HTTP only**, port 80. (This leg is plain HTTP. See "Accepted risks".)
- **Origin custom header:** name `X-Origin-Verify`, value: the same secret as `CLOUDFRONT_ORIGIN_SECRET` in the server's `.env`.
  Read it on the server (`grep CLOUDFRONT_ORIGIN_SECRET ~/deploy/.env`) and paste it into the form. Do not post it anywhere else.
- **Default behavior:** viewer protocol **Redirect HTTP to HTTPS**; allowed methods **GET, HEAD, OPTIONS, PUT, POST, PATCH, DELETE**
  (saving a build is a PUT; the default only allows GET and HEAD); cache policy **CachingDisabled**;
  origin request policy **AllViewerAndCloudFrontHeaders-2022-06** (it forwards cookies, query strings, the Inertia headers
  and the visitor's address).
- **Second behavior**, path `/build/*`: cache policy **CachingOptimized**. These are the scripts and styles; their names change with each build.
- **Alternate domain name:** `demo.voxtopia.ca`, with the certificate from above.
- **Do not enable security protections (WAF)**: it is not free.

When it is created, copy its address (`dxxxxxxxx.cloudfront.net`) and, at the registrar, add the record
**CNAME `demo` → `dxxxxxxxx.cloudfront.net`**. `APP_URL` in the server's `.env` is `https://demo.voxtopia.ca`.

## 6. Start the app

On your computer, copy the folder to the server (this is run on your computer, not on the server):

```powershell
scp -i voxtopia-demo-key.pem -r deploy ec2-user@<Elastic IP>:~/deploy
```

On the server:

```sh
cd ~/deploy
chmod 750 ~/deploy
cp .env.example .env && chmod 600 .env
nano .env                       # fill in every value marked CHANGE
```

Generate the secrets on the server and put them in `.env` (read them with `nano`, do not copy them elsewhere):

```sh
docker run --rm ghcr.io/anacericatto/voxtopia:latest php artisan key:generate --show   # APP_KEY
openssl rand -hex 32                                                                    # CLOUDFRONT_ORIGIN_SECRET
openssl rand -hex 16                                                                    # DB_PASSWORD
```

Then:

```sh
docker compose pull
docker compose up -d
docker compose ps               # app and postgres should become "healthy"
docker compose exec app php artisan db:seed --class=OfficialPiecesSeeder --force
docker compose exec app php artisan db:seed --class=GameSeeder --force
mkdir -p backups && chmod 700 backups
```

The first start runs the migrations by itself. The seeder creates the 32 official pieces and is safe to run again.

## 7. Check it works

On the server, before CloudFront exists:

```sh
curl -s -o /dev/null -w "%{http_code}\n" http://localhost/up   # 200: the app is healthy
curl -s -o /dev/null -w "%{http_code}\n" http://localhost/     # 403: the lock works (no secret header)
```

Then, from your computer and your phone:

- Open `https://demo.voxtopia.ca`: the page loads over HTTPS with no mixed-content warnings, and the bare
  `http://<Elastic IP>` does **not** open (it times out or answers 403).
- Register an account: the verification e-mail arrives (SES sandbox: only to a verified address), and its link works.
- Build something and press **Save**. Reload: it is still there.
- Upload a profile photo, run `docker compose restart`, and check the photo is still there.
- `docker compose logs app --tail 50` shows no errors.

## 8. Update the demo

Tag a new version (or run the image workflow by hand), then on the server:

```sh
cd ~/deploy && docker compose pull && docker compose up -d
```

Migrations run by themselves on start.

## 9. Backups

On the server, in `~/deploy`: `./backup.sh` (it keeps the last 7 of each file). On your computer, **outside the project folder**:

```powershell
scp -i voxtopia-demo-key.pem "ec2-user@<Elastic IP>:~/deploy/backups/*" "$HOME\Documents\voxtopia-backups\"
```

Do it before the plan ends and before any risky update. The files hold users' data and password hashes: do not email them or commit them.

**A backup you never restored is a guess. Test it once**, on a scratch database, on the server:

```sh
cd ~/deploy
docker compose exec -T postgres sh -c 'createdb -U "$POSTGRES_USER" restore_test'
gunzip -c backups/voxtopia-<stamp>.sql.gz | docker compose exec -T postgres sh -c 'psql -q -U "$POSTGRES_USER" restore_test'
docker compose exec -T postgres sh -c 'psql -U "$POSTGRES_USER" restore_test -c "select count(*) from pieces"'   # 32
docker compose exec -T postgres sh -c 'dropdb -U "$POSTGRES_USER" restore_test'
```

To really restore into the live database, stop the app first (`docker compose stop app scheduler`), restore into an empty database, then start again.
Profile photos: `tar -xzf photos-<stamp>.tar.gz` into `storage/app` in the app container.

## 10. Shutting down

1. Download a backup.
2. CloudFront: disable the distribution, wait, delete it. Remove the `demo` CNAME at the registrar.
3. EC2: terminate the instance, then **release the Elastic IP** (an unused one is charged).
4. Delete the security group, the certificate, and in SES the identity and the SMTP user.

## 11. Rotating a secret

If a secret was shown anywhere it should not be (a chat, a screenshot, a log), replace it the same day.

- **`CLOUDFRONT_ORIGIN_SECRET`:** make a new one with `openssl rand -hex 32`, put it in `.env`, run
  `docker compose up -d --force-recreate`, then paste the **same** value in the CloudFront origin header. Until both match, the site answers 403.
- **`DB_PASSWORD`:** change it in the database first (`ALTER USER`), then in `.env`, then recreate the containers.
- **SES SMTP password:** create new credentials, update `.env`, recreate, then delete the old SMTP user.
- **`APP_KEY`:** only change it **before** real users exist. Changing it later signs everyone out and breaks encrypted values (such as two-factor secrets).
- **The `.pem` key:** create a new key pair, add its public key to the server, and delete the old one.

## Accepted risks (demo only)

- **CloudFront to the server is plain HTTP.** The leg runs inside AWS; the server only answers CloudFront (security group plus the secret header).
  Fix in M7: a certificate on the server for a name that points to it.
- **No WAF.** It costs money. The rate limits and the request size limit are the protection. Add it for the real launch.
- **One server, one disk, hand-made backups.** If the server dies, the demo is gone. Fine for a demo.
- **No queue worker yet.** Nothing in the app is queued yet (`QUEUE_CONNECTION=sync`). Add a worker before the first queued job (M2.5).
- **SSH is open to one address.** Remove the rule when you are not working on the server.