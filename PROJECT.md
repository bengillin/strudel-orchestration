# Strudel Director — Project Document

## What We Built

Strudel Director is a song orchestration tool that sits alongside the [Strudel](https://strudel.cc) live-coding REPL and gives you high-level control over a performance. Instead of typing code by hand in the Strudel editor, you click pre-built sections in a dark, purpose-built UI — and the music changes live.

The system has three moving parts that talk to each other over localhost:

**Director UI** — a standalone React app served as a single HTML file. It contains a library of seven pre-authored song sections (Intro through Outro), a text-based "Song Arc" arranger, a timeline with energy visualization, section editing, and a real-time log. The entire UI is styled in a dark monochrome red/orange theme meant to evoke chopped & screwed Memphis phonk aesthetics. It runs in one browser tab.

**Relay Server** — a zero-dependency Node.js HTTP server (about 130 lines). It serves the Director UI at its root URL and acts as a message bridge. When you click a section in the Director, the UI sends the Strudel code as a POST to `/fire`. The relay holds it in a one-slot queue.

**Strudel Listener** — a small JavaScript snippet that runs inside the Strudel REPL tab. It polls the relay's `/poll` endpoint every 500ms. When it finds code, it calls `window.strudelMirror.setCode(code)` to load the pattern into the editor, then `window.strudelMirror.onEvaluateRequest()` to trigger evaluation. The music changes. The whole round-trip from click to sound is under a second.

The data flow looks like this:

```
Director UI (tab 2)          Relay (Node.js)           Strudel REPL (tab 1)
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


## Why We Built It This Way

Several architecture decisions were forced by the constraints of how Strudel works in the browser.

**Why a relay server instead of direct communication?** Two browser tabs can't talk to each other without a shared backend, a service worker, or BroadcastChannel on the same origin. The Director runs on localhost:4444; Strudel runs on strudel.cc. Different origins. A local relay server was the simplest bridge with zero browser extension requirements.

**Why `strudelMirror.setCode()` + `onEvaluateRequest()` instead of `eval()`?** This was discovered through trial and error. Browser `eval()` can execute JavaScript but can't handle Strudel's `$:` pattern syntax — it's not standard JS. Strudel exposes a global `window.evaluate()` that can parse Strudel code, but it runs patterns in addition to whatever the editor is already playing rather than replacing them. The only way to get clean section transitions is to overwrite the editor contents with `setCode()` and then trigger re-evaluation with `onEvaluateRequest()`, which stops old patterns and starts the new ones.

**Why a single HTML file with CDN React + Babel?** The original plan was a Vite React project, but the dev server ran inside a VM that wasn't reachable from the user's browser. A standalone HTML file with React 18 and Babel loaded from CDN avoids any build step. The relay server serves it directly, so `npx strudel-director` gives you a working UI with no compilation.

**Why a built-in arranger instead of an LLM API?** The first version called the Anthropic API to generate arrangements from arc text. This was replaced with a local keyword-matching arranger (`parseArc()`) that detects energy keywords in the arc description (like "build," "drop," "dissolve") and maps them to an energy curve, then matches each target energy to the closest section in the library. It's deterministic, instant, and has no API dependency. The API integration still exists in the original JSX file as a reference for future use.


## What's In the Package

The npm package (`strudel-director`) contains four files totaling about 36 KB:

`bin/strudel-director.js` is the CLI entry point. It parses flags (`--port`, `--no-open`, `--help`), loads the HTML from `lib/`, starts the HTTP server, prints setup instructions with the console snippet, and auto-opens the browser. It handles CORS, serves the UI, and implements the `/fire`, `/poll`, `/ping`, and `/snippet` endpoints.

`lib/director.html` is the entire frontend — React components, state management, section data, the arranger, styling, and the Strudel bridge. Everything in one file, no build step.

`package.json` declares the bin entry, metadata, and `files` whitelist. Zero runtime dependencies.

`README.md` has quickstart instructions, architecture diagram, section table, CLI options, and API endpoint docs.

The seven default sections and their energy levels:

| # | Section | Energy | Sound |
|---|---------|--------|-------|
| 1 | Intro — Tape Hiss | 1 | Single piano note, heavy reverb and delay, low-pass at 600Hz |
| 2 | Verse — 808 Crawl | 3 | Sawtooth bass (C minor), sparse piano melody |
| 3 | Drums Enter | 5 | TR808 kit (kick, snare, hats) + bass + piano |
| 4 | Chords Rise | 6 | Dark chord progression (Cm, Abmaj7, Gm, Fm, Gsus4) as square wave stabs |
| 5 | The Drop | 9 | Full arrangement: TR808 drums, euclidean claps, sawtooth bass, square chords, handbells arp |
| 6 | Breakdown | 4 | Drums out, filtered bass, slow piano with long delay, sparse claps |
| 7 | Outro — Dissolve | 1 | BPM drops to 55, single piano note with 99% room, fading bass |


## What Needs Improvement

### The console snippet problem

The biggest friction point is step 3 of setup: the user has to open the Strudel tab's browser console and paste a JavaScript snippet to start the relay listener. This is a dealbreaker for non-technical users and annoying even for technical ones. Every time the Strudel tab refreshes, the listener dies and has to be re-pasted.

Possible fixes, in order of increasing elegance:

A **Chrome extension** could inject the listener automatically on strudel.cc pages. This is the cleanest user experience — install once, forget about it — but requires maintaining and distributing an extension.

A **Strudel userscript** via Tampermonkey/Greasemonkey would auto-inject on page load without a full extension. Lower distribution friction, but still requires a userscript manager.

A **service worker** registered by the Director could intercept and proxy, but cross-origin limitations make this impractical without Strudel's cooperation.

A **WebSocket upgrade** from polling to a persistent connection would be more efficient than 500ms polling and could enable bidirectional communication (Strudel reporting state back to the Director), but doesn't solve the injection problem on its own.

Best near-term path: ship a tiny Chrome extension alongside the npm package.

### Monolithic HTML file

Everything lives in one 24KB HTML file. The section data (all the Strudel code), the React UI, the arranger logic, the relay bridge, and the styles are all tangled together. This makes it hard to:

- Add new sections without editing deeply nested JSX
- Swap the arranger algorithm
- Theme or rebrand the UI
- Test individual components

The fix is straightforward: split into a proper module structure and add a minimal build step (esbuild, not webpack). Something like:

```
src/
  sections/        ← JSON or JS files, one per section or one manifest
  arranger/        ← parseArc and future LLM arranger as swappable strategies
  bridge/          ← sendToStrudel, pingStrudel, stopStrudel
  components/      ← SectionCard, Timeline, ArcInput, Log, EditModal
  App.jsx
  index.html
```

The `sections/` directory is the most important split — it turns the section library into something users can extend by dropping in files rather than editing source.

### Sections should be loadable

Right now sections are hardcoded in `DEFAULT_CHUNKS`. They should be:

- Loadable from a `sections.json` file or a `sections/` directory
- Importable/exportable (share a section as a JSON file)
- Creatable from the UI (a "New Section" button that opens a blank editor)
- Saveable to disk (persist edits across sessions — currently edits are in-memory only)

The relay server could add `GET /sections` and `POST /sections` endpoints, reading from and writing to a local `~/.strudel-director/sections/` directory.

### The arranger is basic

The `parseArc()` function matches keywords against regex patterns and builds a fixed energy curve. It works, but it's predictable and can't handle nuance. "Start with a Memphis crawl, build through three verses with increasing grit, then slam into a DJ Screw-style drop" will get the same curve as "start dark, build, drop."

Two paths forward:

**Better heuristics** — parse sentence structure, detect ordering words ("first," "then," "finally"), count adjectives for intensity, use a simple NLP tokenizer to weight phrases. Still local, still fast.

**Optional LLM integration** — the original design called the Anthropic API. This could be re-added as an opt-in mode (`--ai` flag or a toggle in the UI). The LLM could generate transition-specific notes, suggest code modifications for smoother transitions, or even write new Strudel patterns on the fly. The local arranger stays as the default; the LLM is a power-user feature.

### No transition logic

When you fire a new section, Strudel hard-cuts to the new pattern. There's no crossfade, filter sweep, tempo ramp, or any of the transitions the arranger labels suggest ("delay bloom," "filter sweep," "tempo drag"). The labels are cosmetic.

Real transitions would need code that runs between sections — for example, gradually lowering an LPF cutoff over 2 bars before switching, or ramping BPM from 65 to 55 over 4 beats before the Outro. This could be implemented as transition functions that generate intermediate Strudel code and fire it on a timer before the target section arrives.

### No state feedback from Strudel

The Director is fire-and-forget. It sends code but never hears back. It doesn't know if Strudel is actually playing, what patterns are active, or if an evaluation errored. The relay listener could be extended to POST status back:

```js
// In the Strudel tab listener:
fetch("http://localhost:4444/status", {
  method: "POST",
  body: JSON.stringify({
    playing: true,
    cps: window.getCps?.(),
    activePatterns: /* count */,
    error: null
  })
});
```

The Director could then show real playback state, BPM, error messages, and even a waveform or pattern visualization.


## Ideas to Extend It Further

### Genre packs

The default sections are Memphis phonk. But the architecture is genre-agnostic — Strudel can make anything. Genre packs could be distributable section sets:

```bash
npx strudel-director --pack ambient-techno
npx strudel-director --pack jungle
npx strudel-director --pack lo-fi-hip-hop
```

Each pack is a JSON file or directory of sections with their own energy curves, moods, and code. Community-contributed packs could live in a GitHub repo or npm scope (`@strudel-packs/ambient-techno`).

### Live collaboration

The relay server is already HTTP. Expose it to the network (or tunnel it with ngrok/Cloudflare Tunnel) and multiple people could control the same Strudel instance. One person arranges, another fires sections, a third edits code live. The Director would need user cursors, a shared log, and conflict resolution for simultaneous edits — but the transport layer is already there.

### MIDI / OSC input

Map MIDI controller buttons to sections. A Novation Launchpad could trigger sections physically. OSC input would let other music software (Ableton, Max/MSP, TouchDesigner) drive the Director programmatically. The relay server would add a UDP listener for OSC messages alongside the HTTP endpoints.

### Recording and playback

Log every section fire with its timestamp. Export the performance as a timeline file. Replay it later. Render it to audio by driving Strudel through the timeline in non-realtime. This turns the Director from a live performance tool into a composition tool.

### Visual feedback / VJ mode

Strudel already has `.color()` on patterns. The Director could tap into this to drive visuals — a canvas overlay, WebGL shaders, or integration with Hydra (the live-coding visual tool that runs alongside Strudel). Each section could have a visual preset that fires alongside its audio code.

### Strudel extension / plugin

Instead of the console snippet, integrate directly with Strudel as a plugin or extension. Strudel's codebase is open source (AGPL, hosted on Codeberg). A PR that adds a "Director mode" or external control API would eliminate the relay entirely — the Director UI could live inside Strudel's sidebar.

### AI section generation

Instead of just arranging existing sections, use an LLM to write new Strudel patterns from text descriptions. "Write me a section that sounds like Three 6 Mafia over a Houston screw beat" could generate a complete `$:` pattern block. The LLM would need Strudel syntax in its context (the Strudel docs are comprehensive and could be included as a system prompt). Generated sections slot into the library alongside hand-written ones.


## Current File Map

```
strudel-orchestration/
├── strudel-director.html          ← standalone HTML (development copy)
├── strudel-relay.js               ← standalone relay (development copy)
├── agentic-strudel-director.jsx   ← original React component (reference)
├── PROJECT.md                     ← this document
└── strudel-director-pkg/          ← npm package (publishable)
    ├── package.json
    ├── README.md
    ├── bin/
    │   └── strudel-director.js    ← CLI entry point
    └── lib/
        └── director.html          ← frontend (served by the CLI)
```
