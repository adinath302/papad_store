// Apply Prisma migrations to a database that is NOT the local one.
//
// Usage:
//   1. Put the hosted connection string in .env.production.local:
//        DATABASE_URL="mysql://user:pass@host:3306/dbname"
//   2. npm run db:migrate:prod
//
// The local .env.local is ignored here on purpose: this script must never
// migrate the local development database by mistake.
import fs from "node:fs";
import { spawnSync } from "node:child_process";

const FILE = ".env.production.local";

if (!fs.existsSync(FILE)) {
  console.error(`\n✖ ${FILE} not found.\n`);
  console.error(`  Create it next to .env.local and put one line in it:\n`);
  console.error(`  DATABASE_URL="mysql://USER:PASSWORD@HOST:3306/DATABASE"\n`);
  process.exit(1);
}

const text = fs.readFileSync(FILE, "utf8");
const match = text.match(/^\s*DATABASE_URL\s*=\s*(.*)$/m);
const url = match ? match[1].trim().replace(/^["']|["']$/g, "") : "";

if (!url) {
  console.error(`\n✖ DATABASE_URL is missing in ${FILE}.\n`);
  process.exit(1);
}

let host = "unknown";
let db = "unknown";
try {
  const withoutQuery = url.replace(/\?.*$/, "");
  const afterAt = withoutQuery.split("@").slice(1).join("@");
  host = afterAt.split("/")[0] || "unknown";
  db = afterAt.split("/")[1] || "unknown";
} catch {
  /* keep defaults */
}

if (/localhost|127\.0\.0\.1|\[::1\]/.test(host)) {
  console.error(`\n✖ That URL points at ${host} — this is a local database, not the hosted one.\n`);
  process.exit(1);
}

console.log(`\nApplying migrations to ${db} on ${host}\n`);

const env = { ...process.env, DATABASE_URL: url };
delete env.DOTENV_CONFIG_PATH;

const run = (args) =>
  spawnSync("npx", args, { stdio: "inherit", env, shell: true }).status;

console.log("— migration status before —");
run(["prisma", "migrate", "status"]);

console.log("\n— migrate deploy —");
const code = run(["prisma", "migrate", "deploy"]);

console.log("\n— migration status after —");
run(["prisma", "migrate", "status"]);

process.exit(code === 0 ? 0 : 1);
