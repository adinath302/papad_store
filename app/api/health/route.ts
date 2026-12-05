import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { reportError } from "@/lib/observability";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Host, port and database of the configured DATABASE_URL — never the user or
 * password. When sign-in fails in production this is the single most useful
 * fact: which host the function actually tried to reach.
 */
function describeTarget(): string {
  const url = process.env.DATABASE_URL || "";
  if (!url) return "DATABASE_URL is not set";
  try {
    const parsed = new URL(url);
    return `${parsed.hostname}:${parsed.port || "3306"}${parsed.pathname}`;
  } catch {
    return "DATABASE_URL could not be parsed";
  }
}

// Error text can echo the connection string back, so strip anything that looks
// like credentials before returning it.
function redact(text: string): string {
  return text
    .replace(/\/\/[^@\s/]+@/g, "//***:***@")
    .replace(/password=\S+/gi, "password=***")
    .slice(0, 400);
}

function describeError(error: unknown): {
  name: string;
  code?: string;
  message: string;
} {
  const err = error as { name?: string; code?: string; message?: string };
  return {
    name: err?.name || "Error",
    code: err?.code,
    message: redact(err?.message || String(error)),
  };
}

/**
 * Deployment health probe. Sign-in failures in production are nearly always the
 * database being unreachable from the server, so this answers the one question
 * that matters.
 *
 * The database host and driver error are only returned to a caller that presents
 * HEALTH_TOKEN (header `x-health-token` or `?token=`), because they reveal the
 * provider, port and database name of the production database. Anonymous callers
 * get a plain up/down verdict.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const token = process.env.HEALTH_TOKEN;
  const presented =
    req.headers.get("x-health-token") || url.searchParams.get("token") || "";
  const detailed = !!token && presented === token;

  const target = describeTarget();

  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json(
      detailed
        ? { status: "ok", database: "up", target }
        : { status: "ok", database: "up" },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (error) {
    reportError("health.database", error, { target });
    return NextResponse.json(
      detailed
        ? {
            status: "degraded",
            database: "down",
            target,
            error: describeError(error),
          }
        : { status: "degraded", database: "down" },
      { status: 503, headers: { "cache-control": "no-store" } },
    );
  }
}
