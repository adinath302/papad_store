import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { loadEnv, parseDatabaseUrl, fail } from "./_env.mjs";

loadEnv();

function findDumpBinary() {
  // Absolute locations first: on Windows the client tools are rarely on PATH even
  // when MySQL Server is installed.
  const absolute = [
    process.env.MYSQLDUMP_PATH,
    "C:/Program Files/MySQL/MySQL Server 8.4/bin/mysqldump.exe",
    "C:/Program Files/MySQL/MySQL Server 8.0/bin/mysqldump.exe",
    "C:/xampp/mysql/bin/mysqldump.exe",
    "/usr/bin/mysqldump",
    "/usr/local/bin/mysqldump",
  ].filter(Boolean);
  for (const candidate of absolute) {
    if (fs.existsSync(candidate)) return candidate;
  }
  return "mysqldump"; // last resort: rely on PATH
}

async function main() {
  const target = parseDatabaseUrl(process.env.DATABASE_URL);
  const bin = findDumpBinary();
  if (!bin) {
    fail(
      "mysqldump was not found. Install MySQL client tools, or set MYSQLDUMP_PATH to the executable.",
    );
  }

  const dir = path.join(process.cwd(), "backups");
  fs.mkdirSync(dir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const file = path.join(dir, `${target.database}-${stamp}.sql`);

  console.log(`Backing up ${target.host}:${target.port}/${target.database} → ${file}`);

  const args = [
    `--host=${target.host}`,
    `--port=${target.port}`,
    `--user=${target.user}`,
    "--single-transaction",
    "--no-tablespaces",
    "--skip-triggers",
    "--set-gtid-purged=OFF",
    "--default-character-set=utf8mb4",
    `--result-file=${file}`,
    target.database,
  ];

  await new Promise((resolve, reject) => {
    const child = spawn(bin, args, {
      // Passing the password through the environment keeps it out of the process
      // list, where any other local user could read it.
      env: { ...process.env, MYSQL_PWD: target.password },
      stdio: ["ignore", "inherit", "inherit"],
    });
    child.on("error", reject);
    child.on("exit", (code) =>
      code === 0 ? resolve() : reject(new Error(`mysqldump exited with code ${code}`)),
    );
  });

  const size = fs.statSync(file).size;
  if (size === 0) fail("The dump file is empty — nothing was written.");
  console.log(`✔ Wrote ${(size / 1024 / 1024).toFixed(2)} MB`);
  console.log("  Keep this file out of git; backups/ is ignored.");
}

main().catch((error) => fail(error.message));
