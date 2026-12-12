# Demo deployment (M2.1)

A live copy of Voxtopia on AWS to show people before the real deployment (M7). It is a demo, not production:
one server, one database, no backups except the ones you make by hand.

```
Visitor --HTTPS--> CloudFront (xxxx.cloudfront.net) --HTTP, secret header--> EC2 server
                                                                              |- app (FrankenPHP + Laravel)
                                                                              |- scheduler
                                                                              '- PostgreSQL
Sign-up and reset e-mails: the app --SMTP--> Amazon SES
```

**Cost and time limit.** The AWS Free plan gives credits and ends after 6 months or when the credits run out.
Then the account is suspended and, after 90 days, erased. A `t3.small` costs about $15 a month in credits, plus
disk and the public IPv4 address. Download a backup (see below) well before the plan ends.

## 1. Before you start (once)

- Turn on MFA for the root user, and use an IAM user for daily work.
- Create a budget alert in AWS Budgets and turn **off** "include credits as negative cost", or the alert never fires.
- Pick one region (for example `us-east-1`) and use it for everything below.

## 2. Amazon SES (start now: the approval takes time)

1. SES, **Verified identities**, **Create identity**, type **Email address**: your own address. Click the link in the e-mail.
2. **Account dashboard**, **Request production access**. Say it is a portfolio project with sign-up and password-reset
   e-mails only, a few dozen users, and that you handle bounces by not retrying. The review can take more than a day
   and can be denied.
3. **SMTP settings**, **Create SMTP credentials**. Save the user name and password: they go in `.env`.
   They are not your AWS access keys.

Until production access is granted (the "sandbox"), SES only sends **to verified addresses**. Verify the e-mail
addresses of the people you want to test with, or wait for approval.

## 3. The image

1. Merge the PRs and push the tag, or open **Actions, image, Run workflow**. The workflow builds the image and
   publishes `ghcr.io/anacericatto/voxtopia:latest`.
2. On GitHub open your profile, **Packages, voxtopia, Package settings**, and set the visibility to **Public**
   (the image contains no secrets: they are in `.env`). If you keep it private, on the server run
   `docker login ghcr.io -u anacericatto` with a token that only has `read:packages`.

## 4. The server (EC2)

1. **Launch instance**: name `voxtopia-demo`, **Amazon Linux 2023**, type **t3.small**, a new key pair
   (download the `.pem` and keep it safe), storage **20 GiB gp3**.
2. **Security group** (the firewall): allow **SSH (22) from My IP** and nothing else for now.
3. **Elastic IPs, Allocate, Associate** with the instance. The public address then survives a stop and start.
4. Back in **Security groups**, add an inbound rule: type **HTTP (80)**, source **a prefix list**,
   `com.amazonaws.global.cloudfront.origin-facing`. Only CloudFront can then reach the web port.
   If AWS complains about the number of rules, put this rule in its own security group.
5. Connect (PowerShell, in the folder of the key):

   ```powershell
   ssh -i voxtopia-demo.pem ec2-user@<the Elastic IP>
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

## 5. CloudFront

Create the distribution **after** the server exists.

- **Origin domain:** the public DNS name of the server (`ec2-…compute-1.amazonaws.com`).
  **Protocol: HTTP only**, port 80. (CloudFront cannot check the certificate of a bare EC2 name, so this leg is plain HTTP.
  See "Accepted risks".)
- **Origin custom header:** name `X-Origin-Verify`, value: the secret you will also put in `CLOUDFRONT_ORIGIN_SECRET`
  (`php -r "echo bin2hex(random_bytes(32));"` on your computer).
- **Default behavior:** viewer protocol **Redirect HTTP to HTTPS**; allowed methods **GET, HEAD, OPTIONS, PUT, POST, PATCH, DELETE**
  (saving a build is a PUT; the default only allows GET and HEAD); cache policy **CachingDisabled**;
  origin request policy **AllViewerAndCloudFrontHeaders-2022-06** (it forwards cookies, query strings, the Inertia headers
  and the visitor's address).
- **Second behavior**, path `/build/*`: cache policy **CachingOptimized**. These are the scripts and styles; their names change with each build.
- **Do not enable security protections (WAF)**: it is not free.

When it is created, copy the address (`https://dxxxxxxxx.cloudfront.net`): it goes in `APP_URL`.

## 6. Start the app

On your computer, copy the folder to the server:

```powershell
scp -i voxtopia-demo.pem -r deploy ec2-user@<Elastic IP>:~/voxtopia
```

On the server:

```sh
cd ~/voxtopia
cp .env.example .env
nano .env                       # fill in every value marked CHANGE
docker compose pull
docker compose run --rm --no-deps app php artisan key:generate --show   # paste the result in APP_KEY
docker compose up -d
docker compose ps               # app and postgres should become "healthy"
docker compose exec app php artisan db:seed --class=OfficialPiecesSeeder --force
docker compose exec app php artisan db:seed --class=GameSeeder --force
```

The first start runs the migrations by itself. The seeder creates the official color pieces and is safe to run again.

## 7. Check it works

- Open the CloudFront address: the page loads over HTTPS, with no mixed-content warnings.
- Open the **server's own address** (`http://<Elastic IP>`): it must answer **403**.
- Register an account: the verification e-mail arrives (SES sandbox: only to a verified address), and its link works.
- Build something and press **Save**. Reload: it is still there.
- Upload a profile photo, restart with `docker compose restart`, and check the photo is still there.
- `docker compose logs app --tail 50` shows no errors.

## 8. Update the demo

Tag a new version (or run the workflow by hand), then on the server:

```sh
cd ~/voxtopia && docker compose pull && docker compose up -d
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
2. CloudFront: disable the distribution, wait, delete it.
3. EC2: terminate the instance, then **release the Elastic IP** (an unused one is charged).
4. Delete the security group, and in SES the identity and the SMTP user.

## Accepted risks (demo only)

- **CloudFront to the server is plain HTTP.** Without a domain there is no certificate CloudFront accepts. The leg runs inside AWS;
  the server only answers CloudFront (security group plus the secret header). Fix with a domain and a certificate in M7.
- **No WAF.** It costs money. The rate limits and the request size limit are the protection. Add it for the real launch.
- **One server, one disk, hand-made backups.** If the server dies, the demo is gone. Fine for a demo.
- **No queue worker.** Nothing in the app is queued yet (`QUEUE_CONNECTION=sync`). Add a worker before the first queued job (M2.5).
- **SSH is open to one address.** Remove the rule when you are not working on the server.