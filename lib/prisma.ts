import { PrismaClient } from "@prisma/client";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";

const globalForPrisma = global as unknown as {
  prisma: PrismaClient | undefined;
};

function createPrismaClient() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL is not set");
  }
  return new PrismaClient({
    adapter: new PrismaMariaDb(url),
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
