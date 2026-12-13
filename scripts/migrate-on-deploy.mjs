// Apply pending Prisma migrations during a Vercel build.
// This lets the hosted database get the new schema without copying its
// connection string. Set MIGRATE_ON_DEPLOY=1 in Vercel to turn it on.
import { spawnSync } from "node:child_process";

if (process.env.MIGRATE_ON_DEPLOY !== "1") {
  console.log("migrate-on-deploy: skipped (set MIGRATE_ON_DEPLOY=1 to run)");
  process.exit(0);
}

if (!process.env.DATABASE_URL) {
  console.error("migrate-on-deploy: DATABASE_URL is not set");
  process.exit(1);
}

const result = spawnSync("npx", ["prisma", "migrate", "deploy"], {
  stdio: "inherit",
  shell: process.platform === "win32",
});

process.exit(result.status ?? 1);
