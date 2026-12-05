import fs from "node:fs";
import path from "node:path";

/**
 * Load .env.local and .env into process.env without adding a dependency.
 * Existing environment variables always win, so `DATABASE_URL=... npm run ...`
 * overrides the files.
 */
export function loadEnv(files = [".env.local", ".env"]) {
  const root = process.cwd();
  for (const file of files) {
    const full = path.join(root, file);
    if (!fs.existsSync(full)) continue;
    const text = fs.readFileSync(full, "utf8");
    for (const rawLine of text.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith("#")) continue;
      const eq = line.indexOf("=");
      if (eq === -1) continue;
      const key = line.slice(0, eq).trim();
      let value = line.slice(eq + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      if (process.env[key] === undefined) process.env[key] = value;
    }
  }
}

export function parseDatabaseUrl(url) {
  if (!url) throw new Error("DATABASE_URL is not set");
  const parsed = new URL(url);
  return {
    host: parsed.hostname,
    port: parsed.port || "3306",
    user: decodeURIComponent(parsed.username),
    password: decodeURIComponent(parsed.password),
    database: parsed.pathname.replace(/^\//, ""),
    hostIsLoopback: ["localhost", "127.0.0.1", "::1"].includes(parsed.hostname),
  };
}

export function fail(message) {
  console.error(`\n✖ ${message}\n`);
  process.exit(1);
}
