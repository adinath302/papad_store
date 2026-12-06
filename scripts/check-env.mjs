import { loadEnv, parseDatabaseUrl, fail } from "./_env.mjs";

loadEnv();

/**
 * Validate the environment before a deploy. Missing mail or payment keys do not
 * crash the app — they silently disable a feature — so they need an explicit
 * check rather than being discovered by a customer.
 */

const REQUIRED = [
  ["DATABASE_URL", "Database connection string"],
  ["NEXT_PUBLIC_BASE_URL", "Public site URL used in emails and links"],
  ["OWNER_EMAIL", "Owner/admin account email"],
];

const RECOMMENDED = [
  ["SMTP_HOST", "Outgoing mail host"],
  ["SMTP_USER", "Mail account"],
  ["SMTP_PASS", "Mail app password (order + status emails are skipped without it)"],
  ["RAZORPAY_KEY_ID", "Online payments"],
  ["RAZORPAY_KEY_SECRET", "Online payments"],
  ["RAZORPAY_WEBHOOK_SECRET", "Payment webhook verification"],
  ["CLOUDINARY_CLOUD_NAME", "Product image uploads"],
  ["CLOUDINARY_API_KEY", "Product image uploads"],
  ["CLOUDINARY_API_SECRET", "Product image uploads"],
];

const OPTIONAL = [
  ["UPSTASH_REDIS_REST_URL", "Global rate limiting (database counter is used otherwise)"],
  ["UPSTASH_REDIS_REST_TOKEN", "Global rate limiting"],
  ["HEALTH_TOKEN", "Locks down /api/health diagnostics"],
  ["ERROR_WEBHOOK_URL", "Alerting on server errors"],
  ["ADMIN_EMAILS", "Extra order-alert recipients"],
  ["NEXT_PUBLIC_GA_ID", "Analytics"],
];

const results = [];

function check([key, why], level) {
  const value = process.env[key];
  const present = typeof value === "string" && value.trim() !== "";
  results.push({ key, why, level, present, value: present ? value.trim() : "" });
}

REQUIRED.forEach((entry) => check(entry, "required"));
RECOMMENDED.forEach((entry) => check(entry, "recommended"));
OPTIONAL.forEach((entry) => check(entry, "optional"));

let problems = 0;

console.log("\nEnvironment check\n" + "─".repeat(64));

for (const group of ["required", "recommended", "optional"]) {
  console.log(`\n${group.toUpperCase()}`);
  for (const r of results.filter((x) => x.level === group)) {
    const mark = r.present ? "✔" : group === "required" ? "✖" : "–";
    console.log(`  ${mark} ${r.key.padEnd(28)} ${r.present ? "" : r.why}`);
    if (group === "required" && !r.present) problems++;
  }
}

// Value-level checks that throw at runtime or break production silently.
const rzpKey = results.find((r) => r.key === "RAZORPAY_KEY_ID")?.value;
if (rzpKey) {
  if (rzpKey.startsWith("rzp_test_")) {
    console.log(
      "\n  ! RAZORPAY_KEY_ID is a TEST key (rzp_test_…). Razorpay Checkout will show\n" +
        "    \"Test Mode\" and no real money will be charged. For a live store, use a\n" +
        "    LIVE key (rzp_live_…) from Razorpay Dashboard → Settings → API Keys\n" +
        "    (live keys are issued after KYC/activation is complete).",
    );
  } else if (!rzpKey.startsWith("rzp_live_")) {
    console.log(
      "\n  ! RAZORPAY_KEY_ID does not look like a Razorpay key (expected rzp_test_ or rzp_live_).",
    );
  }
}

const dbUrl = results.find((r) => r.key === "DATABASE_URL")?.value;
if (dbUrl) {
  try {
    const target = parseDatabaseUrl(dbUrl);
    if (target.hostIsLoopback && process.env.ALLOW_LOCAL_DB !== "true") {
      console.log(
        `\n  ✖ DATABASE_URL points at ${target.host}, which a hosted deployment cannot reach.` +
          `\n    Use a public database host (set ALLOW_LOCAL_DB=true only for local scripts).`,
      );
      problems++;
    } else {
      console.log(`\n  ✔ DATABASE_URL host: ${target.host}:${target.port}/${target.database}`);
    }
  } catch {
    console.log("\n  ✖ DATABASE_URL could not be parsed as a URL.");
    problems++;
  }
}

const baseUrl = results.find((r) => r.key === "NEXT_PUBLIC_BASE_URL")?.value;
if (baseUrl) {
  const isLocalBase = /localhost|127\.0\.0\.1/.test(baseUrl);
  if (!/^https:\/\//.test(baseUrl) && !isLocalBase) {
    console.log(`\n  ✖ NEXT_PUBLIC_BASE_URL should be https in production (got ${baseUrl}).`);
    problems++;
  } else if (isLocalBase) {
    console.log("\n  ! NEXT_PUBLIC_BASE_URL points at localhost — expected for local work," +
      " but production links need the public domain.");
  }
  if (baseUrl.includes("papadcompany.com")) {
    console.log(
      `\n  ✖ NEXT_PUBLIC_BASE_URL points at ${baseUrl}, which does not resolve (NXDOMAIN).` +
        "\n    Every order email and password-reset link would be broken.",
    );
    problems++;
  }
}

const smtp = ["SMTP_HOST", "SMTP_USER", "SMTP_PASS"].every(
  (k) => results.find((r) => r.key === k)?.present,
);
if (!smtp) {
  console.log("\n  ! SMTP is incomplete: order emails will silently not be sent.");
}

console.log("\n" + "─".repeat(64));
if (problems > 0) {
  fail(`${problems} problem(s) must be fixed before deploying.`);
}
console.log("✔ No blocking problems found.\n");
