// Minimal SMTP sink for the order-email e2e tests.
//
// It accepts plain SMTP on 127.0.0.1:2525 (no TLS, no AUTH) and keeps every
// received message in memory. A tiny HTTP API on 127.0.0.1:3025 exposes them:
//
//   GET    /health    -> { ok: true }
//   GET    /messages  -> { messages: [{ from, to, subject, raw }] }
//   DELETE /messages  -> clears the captured mail
//
// Nothing is ever relayed, so the e2e run cannot send real email.
import net from "node:net";
import http from "node:http";

const SMTP_PORT = Number(process.env.SMTP_SINK_PORT || 2525);
const HTTP_PORT = Number(process.env.SMTP_SINK_HTTP_PORT || 3025);

/** @type {{from: string, to: string[], subject: string, raw: string}[]} */
let messages = [];

function extractAddress(line) {
  const match = line.match(/<([^>]*)>/);
  return (match ? match[1] : line.split(":").slice(1).join(":")).trim();
}

function decodeEncodedWords(value) {
  // RFC 2047: linear whitespace between adjacent encoded-words is not part of
  // the decoded text, so drop it before decoding.
  const collapsed = value.replace(/\?=\s+(?==\?)/g, "?=");
  return collapsed.replace(/=\?([^?]+)\?([BbQq])\?([^?]*)\?=/g, (_all, charset, encoding, text) => {
    try {
      if (encoding.toUpperCase() === "B") {
        return Buffer.from(text, "base64").toString("utf8");
      }
      return Buffer.from(
        text.replace(/_/g, " ").replace(/=([0-9A-Fa-f]{2})/g, (_m, hex) =>
          String.fromCharCode(parseInt(hex, 16)),
        ),
        "latin1",
      ).toString("utf8");
    } catch {
      return text;
    }
  });
}

function parseMessage(raw) {
  const separator = raw.indexOf("\r\n\r\n");
  const headerBlock = separator === -1 ? raw : raw.slice(0, separator);
  const body = separator === -1 ? "" : raw.slice(separator + 4);

  /** @type {Record<string, string>} */
  const headers = {};
  let current = "";
  for (const line of headerBlock.split("\r\n")) {
    if (/^[ \t]/.test(line) && current) {
      headers[current] += " " + line.trim();
      continue;
    }
    const index = line.indexOf(":");
    if (index === -1) continue;
    current = line.slice(0, index).toLowerCase().trim();
    headers[current] = line.slice(index + 1).trim();
  }

  return {
    headers,
    body,
    subject: decodeEncodedWords(headers.subject || ""),
  };
}

const smtpServer = net.createServer((socket) => {
  let buffer = "";
  /** @type {"cmd" | "data"} */
  let state = "cmd";
  let envelope = { from: "", to: [], data: "" };

  socket.setEncoding("utf8");
  socket.write("220 papad-e2e-sink ESMTP\r\n");

  const finishData = () => {
    const parsed = parseMessage(envelope.data);
    messages.push({
      from: envelope.from,
      to: envelope.to,
      subject: parsed.subject,
      raw: envelope.data,
    });
    envelope = { from: "", to: [], data: "" };
    socket.write("250 2.0.0 OK: queued\r\n");
  };

  socket.on("data", (chunk) => {
    buffer += chunk;
    let newline;
    while ((newline = buffer.indexOf("\r\n")) !== -1) {
      const line = buffer.slice(0, newline);
      buffer = buffer.slice(newline + 2);

      if (state === "data") {
        if (line === ".") {
          state = "cmd";
          finishData();
        } else {
          // Undo SMTP dot-stuffing.
          envelope.data += (line.startsWith("..") ? line.slice(1) : line) + "\r\n";
        }
        continue;
      }

      const upper = line.toUpperCase();
      if (upper.startsWith("EHLO") || upper.startsWith("HELO")) {
        // Deliberately no AUTH and no STARTTLS: nodemailer then sends plaintext
        // without trying to authenticate.
        socket.write("250-papad-e2e-sink\r\n250-8BITMIME\r\n250 SIZE 52428800\r\n");
      } else if (upper.startsWith("MAIL FROM")) {
        envelope.from = extractAddress(line);
        socket.write("250 2.1.0 OK\r\n");
      } else if (upper.startsWith("RCPT TO")) {
        envelope.to.push(extractAddress(line));
        socket.write("250 2.1.5 OK\r\n");
      } else if (upper.startsWith("DATA")) {
        state = "data";
        socket.write("354 End data with <CR><LF>.<CR><LF>\r\n");
      } else if (upper.startsWith("RSET")) {
        envelope = { from: "", to: [], data: "" };
        state = "cmd";
        socket.write("250 2.0.0 OK\r\n");
      } else if (upper.startsWith("QUIT")) {
        socket.write("221 2.0.0 Bye\r\n");
        socket.end();
      } else {
        socket.write("250 2.0.0 OK\r\n");
      }
    }
  });

  socket.on("error", () => {
    socket.destroy();
  });
});

const httpServer = http.createServer((req, res) => {
  const send = (status, payload) => {
    res.writeHead(status, { "content-type": "application/json" });
    res.end(JSON.stringify(payload));
  };

  if (req.method === "GET" && req.url === "/health") {
    return send(200, { ok: true });
  }
  if (req.method === "GET" && req.url === "/messages") {
    return send(200, { messages });
  }
  if (req.method === "DELETE" && req.url === "/messages") {
    messages = [];
    return send(200, { ok: true });
  }
  return send(404, { ok: false });
});

smtpServer.listen(SMTP_PORT, "127.0.0.1", () => {
  console.log(`[smtp-sink] SMTP ready on 127.0.0.1:${SMTP_PORT}`);
});
httpServer.listen(HTTP_PORT, "127.0.0.1", () => {
  console.log(`[smtp-sink] HTTP ready on 127.0.0.1:${HTTP_PORT}`);
});
