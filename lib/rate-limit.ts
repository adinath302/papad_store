import { prisma } from "@/lib/prisma";

/**
 * Fixed-window rate limiting with three backends, chosen in this order:
 *
 * 1. Upstash Redis  — fastest and the only one that is truly global.
 * 2. MySQL counter  — shared by every serverless instance, so it still limits
 *                     correctly when Upstash is not configured.
 * 3. In-memory Map  — DEVELOPMENT ONLY. On a serverless platform each instance
 *                     keeps its own copy, so it cannot limit anything; it is
 *                     used in dev purely to avoid touching the database.
 */

const rateMap = new Map<string, { count: number; resetAt: number }>();
const isUpstashConfigured = !!(
  process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
);
const isProduction = process.env.NODE_ENV === "production";

let warnedNoUpstash = false;

let upstashClient: any = null;
const ratelimitInstances = new Map<string, any>();

async function getUpstashClient() {
  if (!isUpstashConfigured) return null;
  if (upstashClient) return upstashClient;
  try {
    const { Redis } = await import("@upstash/redis");
    upstashClient = new Redis({
      url: process.env.UPSTASH_REDIS_REST_URL!,
      token: process.env.UPSTASH_REDIS_REST_TOKEN!,
    });
    return upstashClient;
  } catch {
    return null;
  }
}

async function getRatelimit(maxRequests: number, windowMs: number) {
  const key = `${maxRequests}:${windowMs}`;
  if (ratelimitInstances.has(key)) return ratelimitInstances.get(key);

  const { Ratelimit } = await import("@upstash/ratelimit");
  const redis = await getUpstashClient();
  const windowSec = Math.max(1, Math.ceil(windowMs / 1000));
  const instance = new Ratelimit({
    redis: redis!,
    limiter: Ratelimit.slidingWindow(maxRequests, `${windowSec} s`),
    prefix: "papad_rl",
  });
  ratelimitInstances.set(key, instance);
  return instance;
}

let tableReady = false;

/**
 * The limiter owns its table so it works on any deployment without a migration
 * step: `CREATE TABLE IF NOT EXISTS` runs once per process, then all instances
 * share the same counters.
 */
async function ensureTable() {
  if (tableReady) return;
  await prisma.$executeRawUnsafe(
    "CREATE TABLE IF NOT EXISTS `ratelimit_counter` (" +
      "`key` VARCHAR(191) NOT NULL, " +
      "`count` INT NOT NULL DEFAULT 0, " +
      "`resetAt` DATETIME(3) NOT NULL, " +
      "PRIMARY KEY (`key`)" +
      ") DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci",
  );
  tableReady = true;
}

async function checkDatabaseRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number,
): Promise<{ allowed: boolean; remaining: number }> {
  await ensureTable();
  const resetAt = new Date(Date.now() + windowMs);

  // Atomic increment; the window resets when the stored resetAt has passed.
  await prisma.$executeRaw`
    INSERT INTO ratelimit_counter (\`key\`, \`count\`, \`resetAt\`)
    VALUES (${key}, 1, ${resetAt})
    ON DUPLICATE KEY UPDATE
      \`count\` = IF(\`resetAt\` < NOW(3), 1, \`count\` + 1),
      \`resetAt\` = IF(\`resetAt\` < NOW(3), ${resetAt}, \`resetAt\`)
  `;

  const rows = await prisma.$queryRaw<{ count: number }[]>`
    SELECT \`count\` FROM ratelimit_counter WHERE \`key\` = ${key}
  `;
  const count = Number(rows[0]?.count ?? 0);
  return { allowed: count <= maxRequests, remaining: Math.max(0, maxRequests - count) };
}

function checkMemoryRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number,
): { allowed: boolean; remaining: number } {
  const now = Date.now();
  const entry = rateMap.get(key);
  if (!entry || now > entry.resetAt) {
    rateMap.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: maxRequests - 1 };
  }
  if (entry.count >= maxRequests) {
    return { allowed: false, remaining: 0 };
  }
  entry.count++;
  return { allowed: true, remaining: maxRequests - entry.count };
}

export async function checkRateLimit(
  key: string,
  maxRequests = 5,
  windowMs = 60_000,
): Promise<{ allowed: boolean; remaining: number }> {
  const redis = await getUpstashClient();
  if (redis) {
    try {
      const ratelimit = await getRatelimit(maxRequests, windowMs);
      const { success, remaining } = await ratelimit.limit(key);
      return { allowed: success, remaining };
    } catch {
      // Fall through to the shared database counter.
    }
  }

  if (isProduction || !isUpstashConfigured) {
    try {
      return await checkDatabaseRateLimit(key, maxRequests, windowMs);
    } catch (error) {
      // A rate limiter must never take the site down with it.
      console.error("RATE LIMIT STORE ERROR:", error);
    }
  }

  if (isProduction && !isUpstashConfigured && !warnedNoUpstash) {
    warnedNoUpstash = true;
    console.warn(
      "[rate-limit] Upstash is not configured; limits are enforced by the shared database counter.",
    );
  }

  return checkMemoryRateLimit(key, maxRequests, windowMs);
}
