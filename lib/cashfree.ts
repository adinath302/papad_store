// Cashfree Payments gateway client.
//
// Cashfree uses a client-id / client-secret pair (App ID / Secret Key) instead
// of Razorpay's key_id/key_secret. Mode is "sandbox" for test credentials and
// "production" for live credentials; the API host and SDK mode follow it.

export function getCashfreeAppId(): string {
  return process.env.CASHFREE_APP_ID || "";
}

export function getCashfreeSecretKey(): string {
  return process.env.CASHFREE_SECRET_KEY || "";
}

export function isCashfreeConfigured(): boolean {
  return !!(process.env.CASHFREE_APP_ID && process.env.CASHFREE_SECRET_KEY);
}

export function getCashfreeMode(): "sandbox" | "production" {
  const explicit = (process.env.CASHFREE_MODE || "").toLowerCase().trim();
  if (explicit === "sandbox" || explicit === "production") return explicit;
  return process.env.NODE_ENV === "production" ? "production" : "sandbox";
}

export function getCashfreeBaseUrl(): string {
  if (getCashfreeMode() === "production") {
    return "https://api.cashfree.com/pg";
  }
  // Sandbox only: allow pointing at a local stand-in API so the payment flow
  // can be exercised without touching Cashfree. Ignored in production mode so a
  // stray env var can never redirect live payments.
  const override = (process.env.CASHFREE_BASE_URL || "").trim();
  return override ? override.replace(/\/+$/, "") : "https://sandbox.cashfree.com/pg";
}

export async function cashfreeRequest<T = any>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const appId = getCashfreeAppId();
  const secret = getCashfreeSecretKey();
  if (!appId || !secret) {
    throw new Error("Cashfree is not configured");
  }

  const res = await fetch(`${getCashfreeBaseUrl()}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      "x-api-version": "2025-01-01",
      "x-client-id": appId,
      "x-client-secret": secret,
      ...(init.headers || {}),
    },
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg =
      (data && (data.message || data.error_description || data.error)) ||
      `Cashfree request failed (${res.status})`;
    throw new Error(String(msg));
  }
  return data as T;
}
