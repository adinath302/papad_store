import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Collects Content-Security-Policy violations from the report-only policy set in
 * proxy.ts. Browsers send one of two shapes (`application/csp-report` and
 * `application/reports+json`); both are handled. Bodies are size-capped and only
 * a few fields are kept so a hostile client cannot flood the logs with noise.
 */
export async function POST(req: Request) {
  try {
    const text = (await req.text()).slice(0, 8_000);
    const parsed = JSON.parse(text || "{}");
    const entry = Array.isArray(parsed) ? parsed[0] : parsed;
    const violation =
      entry?.["csp-report"] ||
      entry?.body ||
      entry?.body?.documentURI ||
      entry?.cspReport ||
      entry;

    const directive =
      violation?.["violated-directive"] || violation?.violatedDirective || "unknown";
    const blocked = violation?.["blocked-uri"] || violation?.blockedURI || "unknown";
    const documentUri =
      violation?.["document-uri"] || violation?.documentURI || "unknown";

    console.warn(
      JSON.stringify({
        level: "warn",
        scope: "csp.violation",
        directive: String(directive).slice(0, 120),
        blocked: String(blocked).slice(0, 200),
        document: String(documentUri).split("?")[0].slice(0, 200),
        at: new Date().toISOString(),
      }),
    );
  } catch {
    // A malformed report is not worth an error response.
  }

  return new NextResponse(null, { status: 204 });
}
