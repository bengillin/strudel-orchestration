#!/usr/bin/env node

// ─── Strudel Director CLI ───────────────────────────────────────
// Usage:  npx strudel-director [--port 4444] [--no-open]
// ─────────────────────────────────────────────────────────────────

const http = require("http");
const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");

// ── Parse CLI args ──────────────────────────────────────────────
const args = process.argv.slice(2);
let PORT = 4444;
let shouldOpen = true;

for (let i = 0; i < args.length; i++) {
  if ((args[i] === "--port" || args[i] === "-p") && args[i + 1]) {
    PORT = parseInt(args[i + 1], 10);
    i++;
  }
  if (args[i] === "--no-open") shouldOpen = false;
  if (args[i] === "--help" || args[i] === "-h") {
    console.log(`
  strudel-director — Agentic song director for Strudel REPL

  Usage:
    npx strudel-director [options]

  Options:
    -p, --port <n>   Port to run on (default: 4444)
    --no-open        Don't auto-open the browser
    -h, --help       Show this help
    `);
    process.exit(0);
  }
}

// ── Relay state ─────────────────────────────────────────────────
let pending = null;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

// ── Bookmarklet snippet (shown at startup) ──────────────────────
const BOOKMARKLET_SNIPPET = `
// Paste this into the Strudel REPL browser console (F12):
if(window.__strudelRelayInterval)clearInterval(window.__strudelRelayInterval);window.__strudelRelayInterval=setInterval(async()=>{try{const r=await fetch("http://localhost:${PORT}/poll");const d=await r.json();if(d.code){console.log("▶ relay:",d.code.slice(0,50));window.strudelMirror.setCode(d.code);window.strudelMirror.onEvaluateRequest()}}catch(e){}},500);console.log("🔴 Strudel relay listener active — polling localhost:${PORT}");
`.trim();

// ── Load HTML from lib/ ─────────────────────────────────────────
const htmlPath = path.join(__dirname, "..", "lib", "director.html");
let directorHtml;
try {
  directorHtml = fs.readFileSync(htmlPath, "utf-8");
  // Patch relay URL if non-default port
  if (PORT !== 4444) {
    directorHtml = directorHtml.replace(/localhost:4444/g, `localhost:${PORT}`);
  }
} catch (e) {
  console.error("Could not read lib/director.html:", e.message);
  process.exit(1);
}

// ── Server ──────────────────────────────────────────────────────
const server = http.createServer((req, res) => {
  if (req.method === "OPTIONS") {
    res.writeHead(204, corsHeaders);
    return res.end();
  }

  // Serve the Director UI
  if (req.method === "GET" && (req.url === "/" || req.url === "/index.html")) {
    res.writeHead(200, { ...corsHeaders, "Content-Type": "text/html; charset=utf-8" });
    res.end(directorHtml);
    return;
  }

  // Serve the bookmarklet snippet as copyable text
  if (req.method === "GET" && req.url === "/snippet") {
    res.writeHead(200, { ...corsHeaders, "Content-Type": "text/plain; charset=utf-8" });
    res.end(BOOKMARKLET_SNIPPET);
    return;
  }

  // POST /fire — queue code for Strudel
  if (req.method === "POST" && req.url === "/fire") {
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      try {
        const { code } = JSON.parse(body);
        if (!code) throw new Error("No code field");
        pending = code;
        const preview = code.split("\n")[0].slice(0, 60);
        console.log("\x1b[32m▶ Queued\x1b[0m  " + preview);
        res.writeHead(200, { ...corsHeaders, "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: true }));
      } catch (e) {
        res.writeHead(400, { ...corsHeaders, "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: e.message }));
      }
    });
    return;
  }

  // GET /poll — Strudel tab fetches queued code
  if (req.method === "GET" && req.url === "/poll") {
    res.writeHead(200, { ...corsHeaders, "Content-Type": "application/json" });
    if (pending) {
      const code = pending;
      pending = null;
      res.end(JSON.stringify({ code }));
    } else {
      res.end(JSON.stringify({ code: null }));
    }
    return;
  }

  // GET /ping — health check
  if (req.method === "GET" && req.url === "/ping") {
    res.writeHead(200, { ...corsHeaders, "Content-Type": "application/json" });
    res.end(JSON.stringify({ status: "alive" }));
    return;
  }

  res.writeHead(404, corsHeaders);
  res.end("Not found");
});

// ── Start ───────────────────────────────────────────────────────
server.listen(PORT, () => {
  const R = "\x1b[31m";
  const G = "\x1b[32m";
  const Y = "\x1b[33m";
  const C = "\x1b[36m";
  const D = "\x1b[2m";
  const X = "\x1b[0m";

  console.log("");
  console.log(`${R}┌────────────────────────────────────────────┐${X}`);
  console.log(`${R}│${X}  ${R}STRUDEL DIRECTOR${X}  ·  http://localhost:${PORT}  ${R}│${X}`);
  console.log(`${R}└────────────────────────────────────────────┘${X}`);
  console.log("");
  console.log(`  ${G}1.${X} Open ${C}https://strudel.cc${X} and hit ${Y}play${X}`);
  console.log(`  ${G}2.${X} Open the browser console ${D}(F12 → Console)${X}`);
  console.log(`  ${G}3.${X} Paste this snippet:`);
  console.log("");
  console.log(`${D}─────────────────────────────────────────────${X}`);
  console.log(`${Y}${BOOKMARKLET_SNIPPET}${X}`);
  console.log(`${D}─────────────────────────────────────────────${X}`);
  console.log("");
  console.log(`  ${G}4.${X} Open ${C}http://localhost:${PORT}${X} — the Director UI`);
  console.log(`  ${G}5.${X} Click sections to fire them into Strudel!`);
  console.log("");

  // Auto-open the director in the default browser
  if (shouldOpen) {
    try {
      const url = `http://localhost:${PORT}`;
      const platform = process.platform;
      if (platform === "darwin") execSync(`open "${url}"`);
      else if (platform === "win32") execSync(`start "" "${url}"`);
      else execSync(`xdg-open "${url}" 2>/dev/null || true`);
    } catch (_) {
      // Silently fail if no browser available
    }
  }
});
