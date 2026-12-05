import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * A nonce-based Content-Security-Policy is the fix for `script-src
 * 'unsafe-inline'`, but switching it on in one step would break any inline
 * script the enforcement policy currently tolerates (Razorpay checkout in
 * particular). It is therefore emitted as a REPORT-ONLY policy: browsers enforce
 * nothing, violations are collected at /api/csp-report, and the enforcing policy
 * can be replaced once that report is clean.
 */
function buildReportOnlyCsp(nonce: string): string {
  return [
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' https: 'unsafe-inline'`,
    "object-src 'none'",
    "base-uri 'self'",
    "frame-ancestors 'none'",
    "report-uri /api/csp-report",
    "report-to csp-endpoint",
  ].join("; ");
}

export function proxy(req: NextRequest) {
  const nonce = crypto.randomUUID().replace(/-/g, "");
  const reportOnly = buildReportOnlyCsp(nonce);

  if (req.nextUrl.pathname.startsWith("/admin")) {
    const userId = req.cookies.get("userId")?.value;
    const role = req.cookies.get("role")?.value;
    if (!userId || role !== "ADMIN") {
      const loginUrl = new URL("/login", req.url);
      loginUrl.searchParams.set("redirect", req.nextUrl.pathname);
      const redirect = NextResponse.redirect(loginUrl);
      redirect.headers.set("Content-Security-Policy-Report-Only", reportOnly);
      return redirect;
    }
  }

  const res = NextResponse.next();
  res.headers.set("Content-Security-Policy-Report-Only", reportOnly);
  // Next.js picks this up and stamps its own scripts with the nonce, which is
  // what makes it possible to drop 'unsafe-inline' later without a rewrite.
  res.headers.set("x-nonce", nonce);
  return res;
}

export const config = {
  matcher: [
    // Everything except static assets, images and files with an extension.
    "/((?!_next/static|_next/image|favicon.ico|.*\\.[a-zA-Z0-9]+$).*)",
  ],
};
