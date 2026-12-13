# Local production on macOS

This setup serves only this Mac over HTTPS. MySQL Community Server, Caddy, local disk storage, and the application's production builds run without a hosting account. A fresh database starts empty. Product inventory, customer records and credentials are separate from the Git repository.

## First installation

Run from the V2 checkout on Apple Silicon macOS 14 or later, with Node.js 20.12+ and npm. Install Caddy 2 with Homebrew (`brew install caddy`) or place its macOS binary at `.local/caddy`.

```sh
node deploy/local/configure.cjs
mkdir -p .local/mysql/server
curl -fL https://cdn.mysql.com/archives/mysql-8.4/mysql-8.4.3-macos14-arm64.tar.gz -o .local/mysql/server.tar.gz
tar -xzf .local/mysql/server.tar.gz --strip-components=1 -C .local/mysql/server
node scripts/local-mysql.cjs setup
npm --prefix backend ci
npm --prefix frontend ci
npm --prefix admin ci
(cd backend && npx --no-install prisma generate && npx --no-install prisma db push --skip-generate)
npm --prefix backend run build
npm --prefix frontend run build
npm --prefix admin run build
```

The configurator creates missing private environment files. On a previously configured checkout, review the existing files against `configure.cjs` first. The database helper binds MySQL to `127.0.0.1:3307` and writes the generated application connection to `backend/.env`. Use the schema initialization command above on a fresh database.

## Run and sign in

```sh
node deploy/local/start.cjs
```

Leave the launcher running. After the first startup, trust the project's local CA in your macOS login keychain so your browser accepts its HTTPS certificates. Run from the checkout in a second terminal after reviewing the certificate.

```sh
openssl x509 -in .local/caddy-data/pki/authorities/local/root.crt -noout -subject -fingerprint -sha256
security add-trusted-cert -r trustRoot -k ~/Library/Keychains/login.keychain-db .local/caddy-data/pki/authorities/local/root.crt
```

For a new database, run `node deploy/local/create-admin.cjs` once. Find the generated login in the private file `.local/admin-login.json`.

| Service | Address |
| --- | --- |
| Storefront | https://shop.localhost:8443 |
| Administration | https://admin.localhost:8443 |
| API and database health | https://shop.localhost:8443/api/health |

Control+C stops the web services. Use `node scripts/local-mysql.cjs stop` for a clean database shutdown. Run the launcher again after restarting the Mac. For unattended operation, run the launcher under your process supervisor with the same account and Node executable.

## Business integrations and data

- Uploads use local disk at `.local/media/public`. The API issues a signed PUT URL and Caddy serves the saved file from a separate HTTPS origin. Keep that origin stable for saved media URLs.
- For email, set `SMTP_URL` (for example `smtp://127.0.0.1:25` for your own configured relay), `MAIL_FROM` and `CONTACT_EMAIL` in `backend/.env`. The relay must support delivery to your recipients. SMTP sends the existing message data as plain text. Mailgun remains available through the original environment settings.
- Live payments use the existing Razorpay account and keys. Supplier inventory and currency refresh use their existing API credentials. Provider fees and external connectivity depend on those services. Public payment webhooks and customer-facing reset links require publicly reachable HTTPS addresses. Loopback URLs work only on this Mac.
- Back up MySQL using its dump tools, plus `.local/media/` and private configuration. For a file-level backup of the entire `.local/` directory, stop the web services and MySQL first. Protect credentials and CA keys in the backup.
