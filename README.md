# Strudel Director

Song orchestration layer for [Strudel](https://strudel.cc), the browser-based live-coding music environment. Click pre-built sections in a dark UI and the music changes live in Strudel — no typing required.

Default sound: chopped & screwed Memphis phonk. The architecture is genre-agnostic.

## Quick Start

```bash
cd strudel-director-pkg
npx strudel-director
```

Then:
1. Open [strudel.cc](https://strudel.cc) and hit play
2. Open the browser console (`F12`) on the Strudel tab
3. Paste the listener snippet shown in your terminal
4. Click sections in the Director UI at `http://localhost:4444`

## Architecture

Three pieces talk to each other over localhost:

```
Director UI (tab 2)          Relay Server (Node)         Strudel REPL (tab 1)
   click section
        │
   POST /fire {code} ────────▶ queue = code
                                                   setInterval 500ms
                               poll ◀──────────── GET /poll
                               queue = null ──────▶ {code}
                                                       │
                                                   strudelMirror.setCode(code)
                                                   strudelMirror.onEvaluateRequest()
                                                       │
                                                   ♫ music changes
```

### Director UI

A standalone React app served as a single HTML file (React 18 + Babel from CDN, no build step). Contains:

- **Section library** — 7 pre-authored song sections, each with Strudel code, energy level (1-10), mood tags, and a description. Click any section to fire it instantly.
- **Song Arc arranger** — type a text description like "start dark, build, drop, dissolve" and auto-arrange sections into a timeline. Uses local keyword matching (`parseArc()`), no API dependency.
- **Timeline** — visual energy curve of the arranged song. Step through sections with BEGIN/NEXT or click any point to jump.
- **Section editor** — edit Strudel code for any section, test it live, save changes for the session.
- **Director log** — real-time event feed of every action.

Dark monochrome red/orange theme.

### Relay Server

Zero-dependency Node.js HTTP server (~130 lines). Serves the Director UI at `/` and acts as a message bridge between the two browser tabs.

**Endpoints:**

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/` | GET | Serves the Director UI |
| `/fire` | POST | Queue Strudel code: `{ "code": "..." }` |
| `/poll` | GET | Strudel tab polls for queued code |
| `/ping` | GET | Health check |
| `/snippet` | GET | Returns the console listener snippet as text |

**Why a relay?** The Director runs on `localhost:4444`; Strudel runs on `strudel.cc`. Different origins can't communicate directly. The relay is the simplest bridge with zero browser extension requirements.

### Strudel Listener

A JavaScript snippet pasted into the Strudel tab's browser console. Polls `/poll` every 500ms. When code arrives, it calls `strudelMirror.setCode(code)` to load the pattern into the editor, then `strudelMirror.onEvaluateRequest()` to evaluate it. Old patterns stop, new ones start.

**Why this approach?** Browser `eval()` can't handle Strudel's `$:` syntax. Strudel's `window.evaluate()` adds patterns rather than replacing them. The only clean section transition path is overwriting the editor + re-evaluating.

## Default Sections

| # | Section | Energy | Sound |
|---|---------|--------|-------|
| 1 | Intro — Tape Hiss | 1 | Single piano note, heavy reverb and delay, low-pass at 600 Hz |
| 2 | Verse — 808 Crawl | 3 | Sawtooth bass (C minor), sparse piano melody |
| 3 | Drums Enter | 5 | TR808 kit (kick, snare, hats) + bass + piano |
| 4 | Chords Rise | 6 | Dark chord progression (Cm, Abmaj7, Gm, Fm, Gsus4) as square wave stabs |
| 5 | The Drop | 9 | Full arrangement: TR808 drums, euclidean claps, sawtooth bass, square chords, handbells arp |
| 6 | Breakdown | 4 | Drums out, filtered bass, slow piano with long delay, sparse claps |
| 7 | Outro — Dissolve | 1 | BPM drops to 55, single piano note with 99% room, fading bass |

## File Map

```
strudel-orchestration/
├── README.md                         ← you are here
├── PROJECT.md                        ← detailed project document (design decisions, future plans)
├── strudel-director.html             ← standalone Director UI (development copy)
├── strudel-relay.js                  ← standalone relay server (development copy)
├── agentic-strudel-director.jsx      ← original React component with LLM integration (reference)
└── strudel-director-pkg/             ← npm package (publishable as `strudel-director`)
    ├── package.json
    ├── README.md                     ← package-specific quickstart
    ├── bin/
    │   └── strudel-director.js       ← CLI entry point (parses flags, starts server, auto-opens browser)
    └── lib/
        └── director.html             ← frontend served by the CLI
```

### What's what

- **`strudel-director-pkg/`** is the publishable npm package. `npx strudel-director` runs the CLI, which starts the relay and serves the UI in one process. Zero runtime dependencies.
- **`strudel-director.html`** and **`strudel-relay.js`** are standalone development copies — run them separately with `node strudel-relay.js` if you want to iterate on the UI without the package wrapper.
- **`agentic-strudel-director.jsx`** is the original React component that called the Anthropic API for arrangement. Kept as reference for future LLM integration. The shipped version uses a local keyword-matching arranger instead.
- **`PROJECT.md`** has the full design rationale, known limitations, and ideas for future work (Chrome extension, section loading, genre packs, MIDI/OSC input, transitions, etc.).

## CLI Options

```
strudel-director [options]

  -p, --port <n>   Port to run on (default: 4444)
  --no-open        Don't auto-open the browser
  -h, --help       Show help
```

## License

MIT
