import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Deployment health probe. Sign-in failures in production are nearly always the
 * database being unreachable from the server, so this answers the one question
 * that matters without exposing any connection details.
 */
export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json(
      { status: "ok", database: "up" },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (error) {
    console.error("HEALTH DB ERROR:", error);
    return NextResponse.json(
      { status: "degraded", database: "down" },
      { status: 503, headers: { "cache-control": "no-store" } },
    );
  }
}
