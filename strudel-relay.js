// ─── STRUDEL RELAY + UI SERVER ─────────────────────────────────────
// POST /fire   { code }     → queues code for Strudel to pick up
// GET  /poll                → Strudel tab polls this for queued code
// GET  /ping                → health check
// GET  /                    → serves the director UI
//
// Usage:  node strudel-relay.js
//         then open http://localhost:4444 in your browser
// ───────────────────────────────────────────────────────────────────

const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = 4444;
let pending = null;

const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

const server = http.createServer((req, res) => {
  if (req.method === "OPTIONS") {
    res.writeHead(204, headers);
    return res.end();
  }

  // ── Serve the UI ──────────────────────────────
  if (req.method === "GET" && (req.url === "/" || req.url === "/index.html")) {
    const htmlPath = path.join(__dirname, "strudel-director.html");
    try {
      const html = fs.readFileSync(htmlPath, "utf-8");
      res.writeHead(200, { ...headers, "Content-Type": "text/html; charset=utf-8" });
      res.end(html);
    } catch (e) {
      res.writeHead(500, headers);
      res.end("Could not read strudel-director.html: " + e.message);
    }
    return;
  }

  // ── POST /fire ─────────────────────────────────
  if (req.method === "POST" && req.url === "/fire") {
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      try {
        const { code } = JSON.parse(body);
        if (!code) throw new Error("No code field");
        pending = code;
        const preview = code.split("\n")[0].slice(0, 60);
        console.log("\x1b[32m\u25b6 Queued\x1b[0m  " + preview);
        res.writeHead(200, { ...headers, "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: true }));
      } catch (e) {
        res.writeHead(400, { ...headers, "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: e.message }));
      }
    });
    return;
  }

  // ── GET /poll ──────────────────────────────────
  if (req.method === "GET" && req.url === "/poll") {
    res.writeHead(200, { ...headers, "Content-Type": "application/json" });
    if (pending) {
      const code = pending;
      pending = null;
      res.end(JSON.stringify({ code }));
    } else {
      res.end(JSON.stringify({ code: null }));
    }
    return;
  }

  // ── GET /ping ──────────────────────────────────
  if (req.method === "GET" && req.url === "/ping") {
    res.writeHead(200, { ...headers, "Content-Type": "application/json" });
    res.end(JSON.stringify({ status: "alive" }));
    return;
  }

  res.writeHead(404, headers);
  res.end("Not found");
});

server.listen(PORT, () => {
  console.log("");
  console.log("\x1b[31m\u250c\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2510\x1b[0m");
  console.log("\x1b[31m\u2502\x1b[0m  STRUDEL RELAY \u00b7 http://localhost:" + PORT + "  \x1b[31m\u2502\x1b[0m");
  console.log("\x1b[31m\u2514\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2518\x1b[0m");
  console.log("");
  console.log("  Director UI:  http://localhost:" + PORT);
  console.log("  Relay:        http://localhost:" + PORT + "/fire");
  console.log("  Poll:         http://localhost:" + PORT + "/poll");
  console.log("");
  console.log("Waiting for commands...");
  console.log("");
});
