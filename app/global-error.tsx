"use client";

import { useEffect } from "react";
import Link from "next/link";

export default function GlobalError({
  error,
  unstable_retry,
  reset,
}: {
  error: Error & { digest?: string };
  unstable_retry?: () => void;
  reset?: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  const retry = unstable_retry ?? reset;

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#faf8f5",
          color: "#1c1917",
          fontFamily:
            "ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, sans-serif",
        }}
      >
        <div style={{ maxWidth: 420, padding: 24, textAlign: "center" }}>
          <div
            style={{
              fontSize: 64,
              color: "#e7e5e4",
              fontFamily: "Georgia, serif",
              lineHeight: 1,
            }}
          >
            !
          </div>
          <h1
            style={{
              marginTop: 16,
              marginBottom: 8,
              fontSize: 22,
              fontWeight: 600,
              fontFamily: "Georgia, serif",
            }}
          >
            The app failed to load
          </h1>
          <p style={{ color: "#78716c", fontSize: 14, lineHeight: 1.6 }}>
            An unexpected error broke the page. Try again, and if it keeps
            happening please contact us.
          </p>
          {error?.digest && (
            <p
              style={{
                marginTop: 12,
                fontSize: 10,
                letterSpacing: "0.08em",
                color: "#a8a29e",
                fontFamily: "monospace",
              }}
            >
              Ref: {error.digest}
            </p>
          )}
          <div
            style={{
              marginTop: 24,
              display: "flex",
              gap: 12,
              justifyContent: "center",
            }}
          >
            {retry && (
              <button
                type="button"
                onClick={retry}
                style={{
                  padding: "12px 22px",
                  borderRadius: 12,
                  border: "none",
                  background: "#1c1917",
                  color: "#fff",
                  fontSize: 14,
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                Try again
              </button>
            )}
            <Link
              href="/"
              style={{
                padding: "12px 22px",
                borderRadius: 12,
                border: "1px solid #e7e5e4",
                background: "#fff",
                color: "#1c1917",
                fontSize: 14,
                fontWeight: 700,
                textDecoration: "none",
              }}
            >
              Go home
            </Link>
          </div>
        </div>
      </body>
    </html>
  );
}
