import { PrismaClient } from "@prisma/client";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";

const globalForPrisma = global as unknown as {
  prisma: PrismaClient | undefined;
};

// A dead database must fail in seconds, not hang until the platform kills the
// request. The defaults here are deliberately short: a connection that cannot be
// established in 5s is not going to be established by waiting longer, and every
// extra second is billed function time.
const CONNECT_TIMEOUT_MS = process.env.DB_CONNECT_TIMEOUT_MS || "5000";
const ACQUIRE_TIMEOUT_MS = process.env.DB_ACQUIRE_TIMEOUT_MS || "10000";

/**
 * Append the connect/acquire timeouts to the connection string if they are not
 * already set there. String concatenation is used on purpose: round-tripping the
 * URL through `new URL()` would re-encode a password containing reserved
 * characters and break authentication.
 */
function withTimeouts(url: string): string {
  const options: string[] = [];
  if (!/[?&]connectTimeout=/i.test(url)) {
    options.push(`connectTimeout=${CONNECT_TIMEOUT_MS}`);
  }
  if (!/[?&]acquireTimeout=/i.test(url)) {
    options.push(`acquireTimeout=${ACQUIRE_TIMEOUT_MS}`);
  }
  if (options.length === 0) return url;
  const separator = url.includes("?") ? "&" : "?";
  return `${url}${separator}${options.join("&")}`;
}

/**
 * Turn a connection string into whatever the MariaDB adapter accepts. For
 * hosts that do not need TLS (local MySQL, Railway without SSL) we keep the
 * string form so timeouts are appended as query params. For hosts that require
 * TLS (TiDB Cloud, and anything carrying an `sslaccept`/`ssl` param) the
 * adapter ignores those query params, so we build a config object with an
 * explicit `ssl` block instead.
 */
function toAdapterConfig(url: string): string | Record<string, unknown> {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return withTimeouts(url);
  }
  const sslParam =
    parsed.searchParams.get("sslaccept") || parsed.searchParams.get("ssl");
  const wantsSsl =
    !!sslParam &&
    sslParam.toLowerCase() !== "false" &&
    sslParam !== "0";
  if (!wantsSsl) return withTimeouts(url);

  const config: Record<string, unknown> = {
    host: parsed.hostname,
    port: Number(parsed.port || 3306),
    user: decodeURIComponent(parsed.username),
    password: decodeURIComponent(parsed.password),
    database: parsed.pathname.replace(/^\//, "") || undefined,
    connectTimeout: Number(CONNECT_TIMEOUT_MS),
    acquireTimeout: Number(ACQUIRE_TIMEOUT_MS),
    ssl: {
      rejectUnauthorized:
        sslParam.toLowerCase() === "strict" ||
        sslParam.toLowerCase() === "true",
    },
  };
  for (const [key, value] of parsed.searchParams) {
    if (
      ["sslaccept", "ssl", "connectTimeout", "acquireTimeout", "prepareCacheLength"].includes(
        key,
      )
    )
      continue;
    config[key] = value;
  }
  return config;
}

function createPrismaClient() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL is not set");
  }
  return new PrismaClient({
    adapter: new PrismaMariaDb(toAdapterConfig(url)),
    log: ["error"],
    errorFormat: "pretty",
  });
}

function getClient(): PrismaClient {
  if (!globalForPrisma.prisma) {
    globalForPrisma.prisma = createPrismaClient();
  }
  return globalForPrisma.prisma;
}

/**
 * Drop the cached client so the next query opens a fresh connection pool.
 * A pooled connection can go stale (database restart, idle timeout, or the
 * generated client being replaced underneath a long-running dev server);
 * without this, every later request keeps reusing the dead pool.
 */
export async function resetPrismaClient() {
  const client = globalForPrisma.prisma;
  globalForPrisma.prisma = undefined;
  if (!client) return;
  try {
    await client.$disconnect();
  } catch {
    // The pool is already broken; there is nothing left to clean up.
  }
}

export const prisma = new Proxy({} as PrismaClient, {
  get(_target, prop) {
    const client = getClient();
    const value = client[prop as keyof PrismaClient];
    return typeof value === "function" ? value.bind(client) : value;
  },
});
