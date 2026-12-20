# Demo deployment (M2.1)

A live copy of Voxtopia on AWS to show people before the real deployment (M7). It is a demo, not production:
one server, one database, no backups except the ones you make by hand.

```
Visitor --HTTPS--> voxtopia.ca (GoDaddy DNS) --> EC2 server
                                                  |- caddy (HTTPS certificate, passes requests on)
                                                  |- app (FrankenPHP + Laravel, plain HTTP, not public)
                                                  |- scheduler
                                                  |- worker (runs queued jobs)
                                                  '- PostgreSQL
Sign-up and reset e-mails: the app --SMTP--> an e-mail provider (Brevo)
```

Amazon CloudFront and Amazon SES were the first plan, but this AWS account could not use them (CloudFront needs
the account to be verified, and SES refused production access). The code for CloudFront stays in the project
(`TrustCloudFront`, off while `CLOUDFRONT_ORIGIN_SECRET` is empty) in case the account is verified later.

**Cost and time limit.** The AWS Free plan gives credits and ends after 6 months or when the credits run out.
Then the account is suspended and, after 90 days, erased. A `t3.small` costs about $15 a month in credits, plus
disk and the public IPv4 address. Download a backup (see below) well before the plan ends.

## 1. Before you start (once)

- Turn on MFA for the root user, and use an IAM user for daily work.
- Create a budget alert in AWS Budgets and turn **off** "include credits as negative cost", or the alert never fires.
- Pick one region (for example `us-east-1`) and use it for everything below.

## 2. E-mail (an SMTP provider)

The app sends the sign-up and password-reset e-mails over SMTP, so any provider works: only `.env` changes, no code.
Amazon SES refused this account, so use one with a free tier (for example Brevo or Resend; check their current limits).

1. Create an account with the provider and **add your domain** (`voxtopia.ca`) as a sender.
2. The provider shows some DNS records (SPF, DKIM, sometimes DMARC). Add them in GoDaddy (see section 5, "DNS records").
   Without them, e-mails go to spam or are refused.
3. Create the SMTP credentials (or an API key used as the SMTP password, if the provider works that way) and note the
   SMTP host and port. They go in `.env` (`MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD`).
   `MAIL_FROM_ADDRESS` is an address on your domain, for example `no-reply@voxtopia.ca`.

The password is a secret: it lives only in `deploy/.env` on the server, never in git or in a chat.

## 3. The image

1. Merge the PRs and push the tag, or open **Actions, image, Run workflow**. The workflow builds the image and
   publishes `ghcr.io/anacericatto/voxtopia:latest`.
2. On GitHub open your profile, **Packages, voxtopia, Package settings**, and set the visibility to **Public**
   (the image contains no secrets: they are in `.env`). If you keep it private, on the server run
   `docker login ghcr.io -u anacericatto` with a token that only has `read:packages`.

## 4. The server (EC2)

1. **Launch instance**: name `voxtopia-demo`, **Amazon Linux 2023**, type **t3.small**, a new key pair
   (download the `.pem` and keep it safe), storage **20 GiB gp3**.
2. **Security group** (the firewall): allow **SSH (22) from My IP**, **HTTP (80)** and **HTTPS (443)** from anywhere
   (`0.0.0.0/0`). Port 80 is needed for the certificate check and for redirecting to HTTPS. No other port is open:
   the app (8080) and the database (5432) are not published.
3. **Elastic IPs, Allocate, Associate** with the instance. The public address then survives a stop and start.
4. Connect (PowerShell, in the folder of the key):

   ```powershell
   ssh -i voxtopia-demo.pem ec2-user@<the Elastic IP>
   ```

5. Install Docker and Docker Compose, and add a 1 GiB swap file (a safety net for a 2 GiB server):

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

## 5. The domain (GoDaddy DNS)

Do this **before** the first start, so Caddy can get its certificate at once.

DNS records of `voxtopia.ca` (GoDaddy, **My Products, DNS**):

| Type  | Name  | Value          | TTL    |
| ----- | ----- | -------------- | ------ |
| A     | `@`   | the Elastic IP | 600 s  |
| CNAME | `www` | `@`            | 1 hour |

- Delete the A record that GoDaddy adds by itself ("WebsiteBuilder Site" or "Parked"), and any **domain forwarding**.
  Two A records for `@` would send half the visitors to GoDaddy.
- Add the e-mail records your provider asked for (section 2) here too. They are separate records and do not touch the website.
- Check from your computer, until it answers with the Elastic IP: `nslookup voxtopia.ca`.

Let's Encrypt (the certificate authority Caddy uses) checks that the name points at your server. If it fails it
limits how often you can retry, so wait for the check above to work before you start the app.

## 6. Start the app

On your computer, copy the folder to the server:

```powershell
scp -i voxtopia-demo.pem -r deploy ec2-user@<Elastic IP>:~/voxtopia
```

On the server:

```sh
cd ~/voxtopia
cp .env.example .env
nano .env                       # fill in every value marked CHANGE (APP_URL is already https://voxtopia.ca)
docker compose pull
docker compose run --rm --no-deps app php artisan key:generate --show   # paste the result in APP_KEY
docker compose up -d
docker compose ps               # app and postgres should become "healthy", caddy "running"
docker compose exec app php artisan db:seed --class=OfficialPiecesSeeder --force
docker compose exec app php artisan db:seed --class=GameSeeder --force
docker compose exec app php artisan tinker --execute="Artisan::queue('inspire');"
docker compose logs worker --tail 20      # a line for QueuedCommand, then DONE
```

The first start runs the migrations by itself. The seeder creates the official color pieces and is safe to run again.
The first visit can take a few seconds: Caddy asks Let's Encrypt for the certificate (`docker compose logs caddy`).

**If the server already ran the CloudFront setup:** copy the new `compose.yaml` and `Caddyfile`, and in `.env` set
`APP_URL=https://voxtopia.ca`, add `TRUSTED_PROXIES=172.28.0.0/24`, empty `CLOUDFRONT_ORIGIN_SECRET`, and fill in the new
`MAIL_*` values. In the security group remove the CloudFront rule and add HTTP and HTTPS. Then `docker compose pull && docker compose up -d`.
copy the new compose.yaml, change QUEUE_CONNECTION=sync to database in .env, and run docker compose up -d.

## 7. Check it works

- Open `https://voxtopia.ca`: the page loads over HTTPS (padlock), with no mixed-content warnings.
- Open `http://voxtopia.ca` and `https://www.voxtopia.ca`: both end on `https://voxtopia.ca`.
- Open `http://<Elastic IP>:8080`: it must **not** answer (the app's port is not public).
- Register an account: the verification e-mail arrives (check spam the first time), and its link works.
- Log in, then look at the cookie in the browser tools: it is `Secure`.
- Build something and press **Save**. Reload: it is still there.
- Upload a profile photo, restart with `docker compose restart`, and check the photo is still there.
- `docker compose logs app --tail 50` shows no errors.

## 8. Update the demo

Tag a new version (or run the workflow by hand), then on the server:

```sh
cd ~/deploy
./backup.sh
docker compose pull
docker compose up -d
docker compose ps
docker compose exec app php artisan db:seed --class=OfficialPiecesSeeder --force
docker compose exec app php artisan db:seed --class=GameSeeder --force
docker compose logs app --tail 50
```

Migrations run by themselves on start.

## 9. Backups

On the server: `./backup.sh`. On your computer:

```powershell
scp -i voxtopia-demo.pem "ec2-user@<Elastic IP>:~/voxtopia/backups/*" .\backups\
```

Do it before the plan ends and before any risky update. To restore a database dump:
`gunzip -c voxtopia-….sql.gz | docker compose exec -T postgres sh -c 'psql -U "$POSTGRES_USER" "$POSTGRES_DB"'`.

## 10. Shutting down

1. Download a backup.
2. EC2: terminate the instance, then **release the Elastic IP** (an unused one is charged).
3. Delete the security group.
4. In GoDaddy, point `voxtopia.ca` somewhere else (or remove the A record), and delete the SMTP credentials at the e-mail provider.

## Accepted risks (demo only)

- **No CDN and no WAF.** Every visit reaches the one server. The rate limits and the request size limit are the protection.
  Add a CDN or WAF for the real launch.
- **The app trusts Caddy's headers.** That is safe only while the app's port is not published (`expose`, not `ports`, in `compose.yaml`) and `TRUSTED_PROXIES` stays the Docker range. Publishing the port would let anyone forge their IP address.
- **One server, one disk, hand-made backups.** If the server dies, the demo is gone. Fine for a demo.
- **Queue worker.** The queue is the database, with one worker. Jobs run one at a time, a burst waits, and Redis or SQS belongs to the real launch.
- **SSH is open to one address.** Remove the rule when you are not working on the server.