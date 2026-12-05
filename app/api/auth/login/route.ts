import { prisma, resetPrismaClient } from "@/lib/prisma";
import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { checkRateLimit } from "@/lib/rate-limit";
import { applyCsrfCookie } from "@/lib/csrf";
import { normalizeEmail, setAuthCookies } from "@/lib/auth-cookies";
import { isOwner } from "@/lib/permissions";
import { reportError } from "@/lib/observability";

export const dynamic = "force-dynamic";

// "The connection is gone", not "the query is wrong".
const CONNECTION_ERROR =
  /ECONNREFUSED|ECONNRESET|ETIMEDOUT|ENOTFOUND|EAI_AGAIN|EPIPE|Connection lost|server closed the connection|Can't connect|connect ECONN|pool.*timeout|Timed out fetching a new connection|Prisma Client could not|did not initialize yet/i;

// The narrower group where rebuilding the pool can help: the server was reachable
// and the connection went stale (idle timeout, database restart). A host that
// refuses connections or cannot be resolved will not recover by retrying, and
// retrying only doubles how long the user waits for the error.
const STALE_POOL_ERROR =
  /ECONNRESET|EPIPE|Connection lost|server closed the connection|Timed out fetching a new connection|Prisma Client could not|did not initialize yet/i;

function isConnectionError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return CONNECTION_ERROR.test(message);
}

function isStalePoolError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return STALE_POOL_ERROR.test(message);
}

/**
 * Look the account up, reconnecting once if the pooled connection has gone
 * stale. Without the retry a dead pool keeps failing every sign-in until the
 * server is restarted, which reads to the user as "sign-in is temporarily
 * unavailable" that never clears.
 */
async function findUserByEmail(email: string) {
  try {
    return await prisma.user.findUnique({ where: { email } });
  } catch (error) {
    if (!isStalePoolError(error)) throw error;
    console.warn("LOGIN RETRY: rebuilding stale database connection");
    await resetPrismaClient();
    return prisma.user.findUnique({ where: { email } });
  }
}

/**
 * Host, port and database of the configured DATABASE_URL — never the user or
 * password. A failed sign-in in production is almost always the function not
 * being able to reach this host, and this line says which host it tried.
 */
function describeDatabaseTarget(): string {
  const url = process.env.DATABASE_URL || "";
  if (!url) return "DATABASE_URL is not set";
  try {
    const parsed = new URL(url);
    return `${parsed.hostname}:${parsed.port || "3306"}${parsed.pathname}`;
  } catch {
    return "DATABASE_URL could not be parsed";
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    const email = normalizeEmail(body?.email);
    const password = typeof body?.password === "string" ? body.password : "";

    if (!email || !password) {
      return NextResponse.json(
        { error: "Email and password are required" },
        { status: 400 },
      );
    }

    const ip =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    const { allowed } = await checkRateLimit(`login:${ip}`, 10, 60_000);
    if (!allowed) {
      return NextResponse.json(
        { error: "Too many attempts. Try again later." },
        { status: 429 },
      );
    }

    const user = await findUserByEmail(email);

    if (!user?.password) {
      return NextResponse.json(
        { error: "Invalid credentials" },
        { status: 401 },
      );
    }

    // A malformed hash on an old row must read as a bad password, not crash
    // the request into a generic "Login failed".
    let isValid = false;
    try {
      isValid = await bcrypt.compare(password, user.password);
    } catch (error) {
      console.error("LOGIN HASH ERROR:", error);
      isValid = false;
    }

    if (!isValid) {
      return NextResponse.json(
        { error: "Invalid credentials" },
        { status: 401 },
      );
    }

    let role = user.role;
    if (isOwner(user.email) && role !== "ADMIN") {
      const updated = await prisma.user.update({
        where: { id: user.id },
        data: { role: "ADMIN" },
        select: { role: true },
      });
      role = updated.role;
    }

    const res = NextResponse.json({
      message: "Login successful",
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role,
        isAdmin: role === "ADMIN",
      },
    });

    setAuthCookies(res, { id: user.id, role });
    applyCsrfCookie(res);

    return res;
  } catch (error) {
    // Tell a database/configuration outage apart from an unexpected failure so
    // the user is never left with a dead-end "Login failed".
    const message = error instanceof Error ? error.message : String(error);
    const databaseUnavailable =
      /DATABASE_URL|access denied/i.test(message) || isConnectionError(error);

    reportError(databaseUnavailable ? "login.database" : "login.failed", error, {
      target: describeDatabaseTarget(),
    });

    return NextResponse.json(
      {
        error: databaseUnavailable
          ? "Sign-in is temporarily unavailable because the account database could not be reached. Please try again in a moment."
          : "Sign-in failed. Please try again.",
      },
      { status: databaseUnavailable ? 503 : 500 },
    );
  }
}
