import Razorpay from "razorpay";

let client: Razorpay | null = null;

// Lazily construct the client so that importing this module never throws
// during build / page-data collection when env vars are absent.
export function getRazorpay(): Razorpay {
  const key_id = process.env.RAZORPAY_KEY_ID;
  const key_secret = process.env.RAZORPAY_KEY_SECRET;

  if (!key_id || !key_secret) {
    throw new Error("Razorpay is not configured");
  }

  if (!client) {
    if (
      process.env.NODE_ENV === "production" &&
      key_id.startsWith("rzp_test_")
    ) {
      console.warn(
        "[razorpay] RAZORPAY_KEY_ID is a TEST key (rzp_test_…) in production: " +
          "Checkout will run in Test Mode and no real money will be charged. " +
          "Switch to a LIVE key (rzp_live_…) to accept real payments.",
      );
    }
    client = new Razorpay({ key_id, key_secret });
  }

  return client;
}

export function getRazorpayKeyId(): string {
  return process.env.RAZORPAY_KEY_ID || "";
}

export function isRazorpayConfigured(): boolean {
  return !!(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
}
