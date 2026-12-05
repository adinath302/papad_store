import { test, expect } from "@playwright/test";

// Order email e2e. The dev server started by playwright.config.ts points SMTP
// at tests/e2e/support/smtp-sink.mjs, so these tests read the mail from that
// sink instead of sending anything for real.
//
// NOTE: the order tests create real rows in the connected dev database
// (orders + one stock decrement each). Point DATABASE_URL at a scratch
// database if that matters.

const BASE_URL = "http://127.0.0.1:3010";
const SINK_URL = "http://127.0.0.1:3025";

const ADMIN_A = "admin-a@example.com";
const ADMIN_B = "admin-b@example.com";
const OWNER = "owner@example.com";

type CapturedMail = { from: string; to: string[]; subject: string; raw: string };

function setCookieHeaders(res: Response): string[] {
  const withGetSetCookie = res.headers as unknown as { getSetCookie?: () => string[] };
  if (typeof withGetSetCookie.getSetCookie === "function") {
    return withGetSetCookie.getSetCookie();
  }
  const single = res.headers.get("set-cookie");
  return single ? [single] : [];
}

/** Cookie-aware HTTP client so the tests can drive the real API endpoints. */
class ApiClient {
  private cookies = new Map<string, string>();

  async fetch(path: string, init: RequestInit = {}) {
    const cookieHeader = [...this.cookies.entries()]
      .map(([name, value]) => `${name}=${value}`)
      .join("; ");

    const res = await fetch(`${BASE_URL}${path}`, {
      ...init,
      headers: {
        ...(init.headers as Record<string, string> | undefined),
        ...(cookieHeader ? { cookie: cookieHeader } : {}),
      },
    });

    for (const raw of setCookieHeaders(res)) {
      const pair = raw.split(";")[0];
      const index = pair.indexOf("=");
      if (index === -1) continue;
      this.cookies.set(pair.slice(0, index), pair.slice(index + 1));
    }

    return res;
  }

  async csrfToken(): Promise<string> {
    const res = await this.fetch("/api/csrf");
    const body = (await res.json()) as { token: string };
    return body.token;
  }

  async postJson(path: string, body: unknown, csrfToken?: string) {
    return this.fetch(path, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(csrfToken ? { "x-csrf-token": csrfToken } : {}),
      },
      body: JSON.stringify(body),
    });
  }

  async patchJson(path: string, body: unknown, csrfToken?: string) {
    return this.fetch(path, {
      method: "PATCH",
      headers: {
        "content-type": "application/json",
        ...(csrfToken ? { "x-csrf-token": csrfToken } : {}),
      },
      body: JSON.stringify(body),
    });
  }
}

async function clearMailbox() {
  const res = await fetch(`${SINK_URL}/messages`, { method: "DELETE" });
  expect(res.ok, "SMTP sink must be running (node tests/e2e/support/smtp-sink.mjs)").toBeTruthy();
}

async function readMailbox(): Promise<CapturedMail[]> {
  const res = await fetch(`${SINK_URL}/messages`);
  const body = (await res.json()) as { messages: CapturedMail[] };
  return body.messages;
}

/** Mail is sent with `after()`, so poll the sink instead of assuming it landed. */
async function waitForMail(
  predicate: (mail: CapturedMail) => boolean,
  description: string,
  timeoutMs = 30_000,
): Promise<CapturedMail> {
  const deadline = Date.now() + timeoutMs;
  let seen: CapturedMail[] = [];

  while (Date.now() < deadline) {
    seen = await readMailbox();
    const match = seen.find(predicate);
    if (match) return match;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }

  throw new Error(
    `Timed out waiting for ${description}. Captured: ${JSON.stringify(
      seen.map((mail) => ({ to: mail.to, subject: mail.subject })),
    )}`,
  );
}

function recipients(mail: CapturedMail) {
  return mail.to.map((address) => address.trim().toLowerCase());
}

function uniqueEmail(prefix: string) {
  return `e2e-${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}@example.com`;
}

async function placeOrder(client: ApiClient, customerEmail: string) {
  const productsRes = await client.fetch("/api/products");
  const products = (await productsRes.json()) as Array<{
    id: string;
    stock?: number | null;
    productvariant?: Array<{ id: string; price: number }>;
  }>;

  const product = products.find(
    (item) =>
      (item.productvariant?.length ?? 0) > 0 &&
      (item.stock === null || item.stock === undefined || item.stock > 0),
  );
  if (!product) return null;

  const csrfToken = await client.csrfToken();
  const res = await client.postJson(
    "/api/checkout",
    {
      fullName: "E2E Buyer",
      email: customerEmail,
      phone: "9876543210",
      address1: "12 Test Lane",
      city: "Pune",
      state: "Maharashtra",
      pincode: "411001",
      paymentType: "COD",
      items: [
        {
          productId: product.id,
          variantId: product.productvariant![0].id,
          quantity: 1,
        },
      ],
    },
    csrfToken,
  );

  const bodyText = await res.text();
  expect(res.ok, `checkout failed: ${res.status} ${bodyText}`).toBeTruthy();
  return JSON.parse(bodyText) as { id: string };
}

test.describe("order emails", () => {
  test("a new order emails every admin and the customer", async () => {
    await clearMailbox();

    const client = new ApiClient();
    const customerEmail = uniqueEmail("order");
    const order = await placeOrder(client, customerEmail);
    test.skip(!order, "No purchasable product in the connected database");
    const shortId = order!.id.slice(0, 8).toUpperCase();

    const adminMail = await waitForMail(
      (mail) =>
        mail.subject.includes(shortId) &&
        recipients(mail).includes(ADMIN_A) &&
        recipients(mail).includes(OWNER),
      "the admin new-order email",
    );
    expect(adminMail.subject).toMatch(/New Order/i);
    expect(recipients(adminMail)).toContain(ADMIN_B);

    const customerMail = await waitForMail(
      (mail) => recipients(mail).includes(customerEmail),
      "the customer order confirmation email",
    );
    expect(customerMail.subject).toContain(shortId);
  });

  test("a customer cancellation emails the customer and every admin", async () => {
    const customerEmail = uniqueEmail("cancel");
    const client = new ApiClient();

    const signup = await client.postJson("/api/auth/signup", {
      name: "E2E Buyer",
      email: customerEmail,
      password: "e2e-password-123",
    });
    expect(signup.ok, `signup failed: ${signup.status} ${await signup.text()}`).toBeTruthy();

    const order = await placeOrder(client, customerEmail);
    test.skip(!order, "No purchasable product in the connected database");
    const shortId = order!.id.slice(0, 8).toUpperCase();

    await clearMailbox();

    const csrfToken = await client.csrfToken();
    const cancel = await client.postJson(
      "/api/orders/user/cancel",
      { orderId: order!.id },
      csrfToken,
    );
    expect(cancel.ok, `cancel failed: ${cancel.status} ${await cancel.text()}`).toBeTruthy();

    const customerMail = await waitForMail(
      (mail) =>
        recipients(mail).includes(customerEmail) &&
        mail.subject.toLowerCase().includes("cancel") &&
        mail.subject.includes(shortId),
      "the customer cancellation email",
    );
    expect(customerMail.subject).toMatch(/Cancelled/i);

    const adminMail = await waitForMail(
      (mail) =>
        recipients(mail).includes(ADMIN_A) &&
        recipients(mail).includes(OWNER) &&
        mail.subject.includes(shortId) &&
        mail.subject.includes("Cancelled"),
      "the admin status-change email for the cancellation",
    );
    expect(adminMail.subject).toContain("Pending");
  });

  test("an admin status change emails the customer and every admin", async () => {
    const adminEmail = process.env.E2E_ADMIN_EMAIL;
    const adminPassword = process.env.E2E_ADMIN_PASSWORD;
    test.skip(
      !adminEmail || !adminPassword,
      "Set E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD to exercise admin status changes",
    );

    const customerEmail = uniqueEmail("status");
    const guest = new ApiClient();
    const order = await placeOrder(guest, customerEmail);
    test.skip(!order, "No purchasable product in the connected database");
    const shortId = order!.id.slice(0, 8).toUpperCase();

    await clearMailbox();

    const admin = new ApiClient();
    const login = await admin.postJson("/api/auth/login", {
      email: adminEmail,
      password: adminPassword,
    });
    expect(login.ok, `admin login failed: ${login.status} ${await login.text()}`).toBeTruthy();

    const csrfToken = await admin.csrfToken();
    const update = await admin.patchJson(
      "/api/orders",
      { id: order!.id, status: "CONFIRMED" },
      csrfToken,
    );
    expect(update.ok, `status update failed: ${update.status} ${await update.text()}`).toBeTruthy();

    await waitForMail(
      (mail) =>
        recipients(mail).includes(customerEmail) &&
        mail.subject.includes(shortId) &&
        mail.subject.includes("Accepted"),
      "the customer status email",
    );

    const adminMail = await waitForMail(
      (mail) =>
        recipients(mail).includes(ADMIN_A) &&
        recipients(mail).includes(OWNER) &&
        mail.subject.includes(shortId) &&
        mail.subject.includes("Accepted"),
      "the admin status email",
    );
    expect(adminMail.subject).toContain("Pending");
  });
});
