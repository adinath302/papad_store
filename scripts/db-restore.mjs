import fs from "node:fs";
import { spawn } from "node:child_process";
import { loadEnv, parseDatabaseUrl, fail } from "./_env.mjs";

loadEnv();

const file = process.argv[2];

function findClientBinary() {
  const absolute = [
    process.env.MYSQL_PATH,
    "C:/Program Files/MySQL/MySQL Server 8.4/bin/mysql.exe",
    "C:/Program Files/MySQL/MySQL Server 8.0/bin/mysql.exe",
    "C:/xampp/mysql/bin/mysql.exe",
    "/usr/bin/mysql",
    "/usr/local/bin/mysql",
  ].filter(Boolean);
  for (const candidate of absolute) {
    if (fs.existsSync(candidate)) return candidate;
  }
  return "mysql";
}

async function main() {
  if (!file) fail("Usage: node scripts/db-restore.mjs <path-to-dump.sql>");
  if (!fs.existsSync(file)) fail(`No such file: ${file}`);
  if (process.env.CONFIRM_RESTORE !== "yes") {
    fail(
      "Refusing to write to the database. Re-run with CONFIRM_RESTORE=yes to proceed.\n" +
        "This will overwrite matching rows in the target database.",
    );
  }

  const target = parseDatabaseUrl(process.env.DATABASE_URL);
  const bin = findClientBinary();
  if (!bin) fail("mysql client not found. Set MYSQL_PATH to the executable.");

  console.log(`Restoring ${file} → ${target.host}:${target.port}/${target.database}`);

  await new Promise((resolve, reject) => {
    const child = spawn(
      bin,
      [
        `--host=${target.host}`,
        `--port=${target.port}`,
        `--user=${target.user}`,
        "--default-character-set=utf8mb4",
        target.database,
      ],
      {
        env: { ...process.env, MYSQL_PWD: target.password },
        stdio: [fs.openSync(file, "r"), "inherit", "inherit"],
      },
    );
    child.on("error", reject);
    child.on("exit", (code) =>
      code === 0 ? resolve() : reject(new Error(`mysql exited with code ${code}`)),
    );
  });

  console.log("✔ Restore finished. Verify with: npm run db:check");
}

main().catch((error) => fail(error.message));
