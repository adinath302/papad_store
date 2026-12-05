import { defineConfig, devices } from "@playwright/test";

const PORT = 3010;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const SINK_HTTP = "http://127.0.0.1:3025";

// The e2e run sends order mail into a local SMTP sink (tests/e2e/support/
// smtp-sink.mjs) instead of a real inbox. These values are handed to the dev
// server only; the app's .env.local is left untouched.
const EMAIL_ENV = {
  SMTP_HOST: "127.0.0.1",
  SMTP_PORT: "2525",
  SMTP_SECURE: "false",
  SMTP_USER: "e2e@example.com",
  SMTP_PASS: "e2e-password",
  SMTP_FROM: "Shivshambho <e2e@example.com>",
  OWNER_EMAIL: "owner@example.com",
  ADMIN_EMAILS: "admin-a@example.com,admin-b@example.com",
  NEXT_PUBLIC_BASE_URL: BASE_URL,
};

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 120_000,
  expect: { timeout: 15_000 },
  reporter: [["list"]],
  use: {
    baseURL: BASE_URL,
    trace: "off",
    screenshot: "off",
    video: "off",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      command: "node tests/e2e/support/smtp-sink.mjs",
      url: `${SINK_HTTP}/health`,
      reuseExistingServer: true,
      timeout: 30_000,
    },
    {
      command: `npx next dev -H 127.0.0.1 -p ${PORT}`,
      url: BASE_URL,
      // Never reuse a server started outside this config: it would be missing
      // the sink SMTP settings and the run could email real inboxes.
      reuseExistingServer: false,
      timeout: 240_000,
      env: EMAIL_ENV,
    },
  ],
});
