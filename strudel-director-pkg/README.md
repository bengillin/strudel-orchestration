# strudel-director

Agentic song director for [Strudel](https://strudel.cc) — the browser-based live-coding music environment.

Fire pre-built song sections into a running Strudel REPL with one click, or auto-arrange a full song arc from a text description. Chopped & screwed Memphis phonk vibes out of the box.

![Director UI](https://img.shields.io/badge/UI-dark%20theme-black) ![Node](https://img.shields.io/badge/node-%3E%3D16-green)

## Quick Start

```bash
npx strudel-director
```

That's it. This starts the relay server and opens the Director UI at `http://localhost:4444`.

## Setup (30 seconds)

1. **Run the director:**
   ```bash
   npx strudel-director
   ```

2. **Open [strudel.cc](https://strudel.cc)** in your browser and hit **play**.

3. **Connect them** — open the browser console (`F12` → Console) on the Strudel tab and paste the snippet shown in your terminal. It looks like this:
   ```js
   if(window.__strudelRelayInterval)clearInterval(window.__strudelRelayInterval);window.__strudelRelayInterval=setInterval(async()=>{try{const r=await fetch("http://localhost:4444/poll");const d=await r.json();if(d.code){console.log("▶ relay:",d.code.slice(0,50));window.strudelMirror.setCode(d.code);window.strudelMirror.onEvaluateRequest()}}catch(e){}},500);console.log("🔴 Strudel relay listener active");
   ```

4. **Open `http://localhost:4444`** — the Director UI. Click any section to fire it live.

## What It Does

The Director gives you a **section library** of pre-written Strudel patterns:

| Section | Vibe |
|---------|------|
| Intro — Tape Hiss | Single haunted piano note, reverb, tape wow |
| Verse — 808 Crawl | 808 bass, sparse melody, Memphis minor |
| Drums Enter | 808 kit, screwed shuffle |
| Chords Rise | Memphis chord stabs over drums and bass |
| The Drop | Everything in. Full screw. TR808 + sawtooth + dark chords |
| Breakdown | Drums drop. Bass and haunted melody only |
| Outro — Dissolve | BPM drops. Everything dissolves into reverb |

**Click a section** → code fires instantly into the Strudel REPL → music changes live.

**Song Arc** — write a text description like *"Start dark, build tension, hit a heavy drop, break down, dissolve"* and hit **Arrange Song** to auto-sequence sections with transition tips.

**Edit sections** — click the `edit` button on any section to modify its Strudel code, tags, name, or description.

## How It Works

```
┌─────────────────┐     POST /fire     ┌──────────────┐     poll /poll     ┌─────────────┐
│  Director UI    │ ──────────────────▶ │ Relay Server │ ◀──────────────── │ Strudel Tab │
│  localhost:4444 │                     │ (Node.js)    │ ──── code ──────▶ │ strudel.cc  │
└─────────────────┘                     └──────────────┘                   └─────────────┘
```

The relay is a tiny Node.js server. The Director UI posts code to it. A polling listener in the Strudel tab picks it up and evaluates it via `strudelMirror.setCode()` + `strudelMirror.onEvaluateRequest()`.

## CLI Options

```bash
strudel-director [options]

  -p, --port <n>   Port to run on (default: 4444)
  --no-open        Don't auto-open the browser
  -h, --help       Show help
```

## Install Globally

```bash
npm install -g strudel-director
strudel-director
```

## Customizing Sections

All sections are editable in the UI. Click `edit` on any section to change:

- **Name** and **description**
- **Strudel code** (the actual pattern)
- **Energy level** (1–10, used by the arranger)
- **Tags** (dark, sparse, heavy, etc.)

Changes persist for the session. To make permanent changes, fork the repo and edit the section definitions in `lib/director.html`.

## API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/` | GET | Director UI |
| `/fire` | POST | Queue code: `{ "code": "..." }` |
| `/poll` | GET | Strudel tab polls for queued code |
| `/ping` | GET | Health check |
| `/snippet` | GET | Get the console snippet as text |

## License

MIT
