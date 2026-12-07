import crypto from "node:crypto";
import { loadEnv, fail } from "./_env.mjs";

/**
 * Verify Cashfree sandbox credentials and exercise the parts of the payment
 * flow that do not need a browser: create a ₹1 order, read it back, and print a
 * correctly signed PAYMENT_SUCCESS webhook you can POST at the local app.
 *
 * Nothing here touches production: the script refuses to run unless the mode is
 * sandbox, and it only ever talks to sandbox.cashfree.com.
 *
 * Usage:
 *   npm run cashfree:check
 *   WEBHOOK_URL=http://localhost:3000/api/payment/webhook npm run cashfree:check
 */

loadEnv();

const BASE = "https://sandbox.cashfree.com/pg";
const API_VERSION = "2025-01-01";

const appId = (process.env.CASHFREE_APP_ID || "").trim();
const secret = (process.env.CASHFREE_SECRET_KEY || "").trim();
const mode = (process.env.CASHFREE_MODE || "").trim().toLowerCase();

if (!appId || !secret) {
  fail(
    "CASHFREE_APP_ID and CASHFREE_SECRET_KEY must be set in .env.local.\n" +
      "  Get them from the Cashfree dashboard: Developers → API Keys → Test keys\n" +
      "  (https://merchant.cashfree.com/merchant/developers/merchants/devkits).",
  );
}
if (mode === "production") {
  fail(
    "CASHFREE_MODE=production — refusing to create a test order.\n" +
      "  Set CASHFREE_MODE=\"sandbox\" to run sandbox checks.",
  );
}

function headers() {
  return {
    "Content-Type": "application/json",
    Accept: "application/json",
    "x-api-version": API_VERSION,
    "x-client-id": appId,
    "x-client-secret": secret,
  };
}

async function call(path, init = {}) {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: { ...headers(), ...(init.headers || {}) },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg =
      data?.message || data?.error_description || data?.error || res.status;
    throw new Error(`${res.status} ${msg}`);
  }
  return data;
}

const orderId = `check_${Date.now()}`;

console.log(`\nCashfree sandbox check  (mode: ${mode || "inferred"}, app id: ${appId.slice(0, 6)}…)\n`);

const created = await call("/orders", {
  method: "POST",
  body: JSON.stringify({
    order_id: orderId,
    order_amount: 1,
    order_currency: "INR",
    customer_details: {
      customer_id: "sandbox_check",
      customer_name: "Sandbox Check",
      customer_email: "sandbox@example.com",
      customer_phone: "9999999999",
    },
  }),
});

console.log(`✔ Credentials accepted — created order ${created.order_id}`);
console.log(`  payment_session_id: ${created.payment_session_id}`);

const fetched = await call(`/orders/${encodeURIComponent(orderId)}`);
console.log(`✔ Order read back — status: ${fetched.order_status}\n`);

const event = {
  type: "PAYMENT_SUCCESS_WEBHOOK",
  data: {
    order: { order_id: orderId, order_amount: 1 },
    payment: { cf_payment_id: Math.floor(Date.now() / 1000), payment_status: "SUCCESS" },
  },
};
const raw = JSON.stringify(event);
const timestamp = String(Math.floor(Date.now() / 1000));
const signature = crypto
  .createHmac("sha256", secret)
  .update(timestamp + raw)
  .digest("base64");

const webhookUrl =
  process.env.WEBHOOK_URL || "http://localhost:3000/api/payment/webhook";

console.log("Signed PAYMENT_SUCCESS webhook for the local app (expects 200):\n");
console.log(
  `  curl -i -X POST ${webhookUrl} \\\n` +
    `    -H "Content-Type: application/json" \\\n` +
    `    -H "x-webhook-timestamp: ${timestamp}" \\\n` +
    `    -H "x-webhook-signature: ${signature}" \\\n` +
    `    --data '${raw}'\n`,
);
console.log(
  "The webhook only confirms an order that already exists in the database with\n" +
    "this cashfreeOrderId, so run a real checkout through the site to test that path.\n" +
    "To complete a payment, open /checkout in sandbox mode and use the Cashfree test\n" +
    "UPI id 'success@cashfree' or card 4111 1111 1111 1111, any future expiry, CVV 123.\n",
);
