# Operations runbook

Everything here is a command or a console step. Nothing in this file needs a
code change.

## 1. Standing up a database that a hosted deployment can reach

Production runs on Vercel, so `DATABASE_URL` must point at a **public** host.
`localhost` or `127.0.0.1` resolves to the function itself and can never work.

```bash
npm run env:check          # rejects a loopback or dead-domain configuration
npm run db:check           # connect, then print users / admins / products / orders
```

If `db:check` prints `No ADMIN account exists` or `No products`, the database is
reachable but empty — continue with 2 and 3.

## 2. First-time population (schema + admin + catalogue)

```bash
# Schema (idempotent)
DATABASE_URL="mysql://..." npx prisma migrate deploy

# Admin account from OWNER_EMAIL; prints a temporary password once if it creates
# the account. Safe to re-run: an existing account is never modified.
DATABASE_URL="mysql://..." npm run db:seed

# Optional: a placeholder product so the catalogue is not empty
DATABASE_URL="mysql://..." npm run db:seed -- --demo
```

To move the real catalogue from the local database to the new one, use the
backup/restore pair in section 4 instead of `--demo`.

## 3. Deploy checklist

1. `npm run env:check` — no blocking problems.
2. `npm run typecheck` — clean.
3. Set `DATABASE_URL`, `NEXT_PUBLIC_BASE_URL`, `OWNER_EMAIL`, SMTP, Razorpay and
   Cloudinary values in Vercel for **Production and Preview**, then redeploy.
   Environment changes never apply to an existing deployment.
4. Open `/api/health` — it must return `{"status":"ok","database":"up"}`.
5. Sign in once with the admin account, and place one test order (COD) to confirm
   both notification emails arrive.

## 4. Backups and restores

Requires MySQL client tools (`mysqldump`, `mysql`). On Windows they live in
`C:\Program Files\MySQL\MySQL Server 8.0\bin`; set `MYSQLDUMP_PATH` / `MYSQL_PATH`
if they are elsewhere.

```bash
DATABASE_URL="mysql://...source..." npm run db:backup
# → backups/<database>-<timestamp>.sql   (git-ignored)

DATABASE_URL="mysql://...target..." CONFIRM_RESTORE=yes npm run db:restore -- backups/<file>.sql
```

Do one restore into a scratch database before you need it — an untested backup is
a guess.

## 5. Monitoring and alerting

`.github/workflows/uptime.yml` runs every 15 minutes and fails on:

* `/api/health` not returning 200,
* sign-in returning 503 (database unreachable),
* `/products` rendering without a product count.

A failed run emails repository watchers. Set the `SITE_URL` repository variable
to your canonical URL, and optionally the `ERROR_WEBHOOK_URL` repository secret to
push failures to Slack/Discord.

Server-side, `lib/observability.ts` emits one structured JSON line per failure
(`health.database`, `login.database`, `login.failed`) and posts to
`ERROR_WEBHOOK_URL` when it is set. Identical errors are collapsed to one alert
per minute per instance.

## 6. Health probe details

`/api/health` returns only `{"status","database"}` to anonymous callers. Set
`HEALTH_TOKEN` in the environment, then:

```bash
curl -H "x-health-token: $HEALTH_TOKEN" https://your-site/api/health
```

to also receive the attempted database host and the driver error.

## 7. Content-Security-Policy

`next.config.ts` still enforces a policy with `script-src 'unsafe-inline'`.
`proxy.ts` additionally sends a nonce-based policy as
`Content-Security-Policy-Report-Only`, and violations are logged at
`/api/csp-report` as `csp.violation` lines.

Once a week of reports shows no violations that would have blocked something
real, move the nonce policy from report-only to enforcing in `proxy.ts` and
delete the CSP entry from `next.config.ts`. Do not skip the observation period:
a blocking CSP breaks Razorpay Checkout silently.

## 8. Regions

`vercel.json` pins functions to `bom1` (Mumbai) for the store's customers. That is
only correct if the database lives in the same region — otherwise round-trip
latency dominates every page. Check the database's region in its provider
dashboard and change `regions` to match it, then redeploy.
