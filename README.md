# Road Lafda

**Race Kam, Lafda Zyada!** A browser racing game set in real Panvel, Maharashtra.

Current state: a **driving prototype** on a test track (a box car, on purpose) and a **map preview** of real Panvel. The two are not joined yet.

## Requirements

- Node.js 22.12 or newer
- [uv](https://docs.astral.sh/uv/) (only for rebuilding map data; it manages Python 3.12)
- Microsoft Edge (only for browser tests)

## Run

```powershell
npm install
```

```powershell
npm run dev
```

Open http://localhost:5173 to drive, or http://localhost:5173/map.html for the Panvel map.

**Driving:** WASD or arrows; Space handbrake; Shift nitro; S or down at a stop reverses; on `?alive`, Enter starts the Local Sutli time trial, Esc quits it and J toggles meme sounds; `?alive&dev` imports and previews meme audio; hold R to reset onto the road; B repair; C camera; M sound; F1 tuning panel. A gamepad works too.

**Phone controls:** arrows or a slider on the left; drift, nitro, brake and gas on the right. Slide your thumb from gas to nitro or drift. Stop and keep holding brake to reverse. The pause button has repair, sound, steering mode and auto acceleration.

**On a phone (same Wi-Fi):** run `npm run dev -- --host` and open the "Network" address. `?touch` shows the touch controls on a PC, `?tier=low` locks a quality tier, and `?stress` runs the mobile budget scene.

**Map:** drag to pan; scroll or pinch to zoom; click a road to inspect it. With the map focused: arrow keys pan, `+`/`-` zoom, `0` shows the whole map.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run check` | TypeScript type check |
| `npm test` | Unit and physics simulation tests |
| `node tools/measure.mjs` | Frame-rate measurement and screenshots (after a build) |
| `npm run test:e2e` | Production build plus browser tests in Edge |
| `npm run build` | Production build into `dist/` |
| `npm run map:build` | Rebuild map files from the saved snapshot (no network) |
| `npm run map:test` | Pipeline tests |
| `npm run map:fetch` | Download a new OpenStreetMap snapshot (changes the data) |

On this PC, C: is nearly full, so set these first in a new shell:

```powershell
$env:npm_config_cache = 'E:\dev-cache\npm'; $env:UV_CACHE_DIR = 'E:\dev-cache\uv'
```

## Data

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), available under the Open Database License. This covers `pipeline/snapshots/` and `public/world/`.

## Documentation

Start with [docs/PROGRESS.md](docs/PROGRESS.md) and [docs/MASTER_PLAN.md](docs/MASTER_PLAN.md).
