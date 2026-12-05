/**
 * Minimal, dependency-free error reporting.
 *
 * Vercel keeps server logs for a short window and only shows them to someone who
 * logs in and looks. That is how a database outage went unnoticed here, so every
 * serious failure is emitted as one structured line (easy to grep in Vercel's log
 * viewer) and, when ERROR_WEBHOOK_URL is set, pushed to a chat channel where it
 * will actually be seen.
 *
 * ERROR_WEBHOOK_URL accepts any endpoint that takes a JSON POST. Slack and
 * Discord incoming webhooks read the `text` field; a custom endpoint receives the
 * full structured payload as well.
 */

export type ErrorContext = Record<string, string | number | boolean | null | undefined>;

function webhookUrl(): string | undefined {
  const url = process.env.ERROR_WEBHOOK_URL;
  return url && /^https:\/\//.test(url) ? url : undefined;
}

const recentFingerprints = new Map<string, number>();
const DEDUPE_WINDOW_MS = 60_000;

/**
 * A broken database makes every request fail, and a thousand identical alerts are
 * as useless as none. The same (scope, message) pair is reported at most once a
 * minute per instance.
 */
function shouldReport(fingerprint: string): boolean {
  const now = Date.now();
  const last = recentFingerprints.get(fingerprint);
  if (last && now - last < DEDUPE_WINDOW_MS) return false;
  recentFingerprints.set(fingerprint, now);
  if (recentFingerprints.size > 200) recentFingerprints.clear();
  return true;
}

export function reportError(
  scope: string,
  error: unknown,
  context: ErrorContext = {},
): void {
  const err = error as { name?: string; message?: string; code?: string; stack?: string };
  const message = err?.message || String(error);
  const fingerprint = `${scope}:${message.slice(0, 120)}`;

  // Always log: the log line is the record of truth even if alerting is off.
  console.error(
    JSON.stringify({
      level: "error",
      scope,
      name: err?.name,
      code: err?.code,
      message,
      context,
      at: new Date().toISOString(),
    }),
  );

  const url = webhookUrl();
  if (!url || !shouldReport(fingerprint)) return;

  const text =
    `🚨 *${scope}*\n` +
    `${message.slice(0, 500)}\n` +
    (Object.entries(context)
      .filter(([, v]) => v !== undefined && v !== null)
      .map(([k, v]) => `• ${k}: ${v}`)
      .join("\n") || "");

  // Fire and forget with a timeout: reporting must never slow a request down or
  // throw into the caller.
  try {
    void fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        text,
        scope,
        error: { name: err?.name, code: err?.code, message },
        context,
        timestamp: new Date().toISOString(),
      }),
      signal: AbortSignal.timeout(3000),
    }).catch(() => {});
  } catch {
    // Nothing to do; the console line above already recorded the failure.
  }
}
