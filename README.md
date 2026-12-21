# Jungle Escape 3D

**Jungle Escape 3D** is a dual-mode 3D browser game built with **React**, **TypeScript**, **Three.js**, **Tailwind CSS**, and an **Express** backend. Play an action-packed **16-Route Endless Runner** with 3-way branching junctions and a chasing beast, or switch into **Battle World** for open-world island exploration, wave-based sword combat, and dynamic sky & weather.

---

## Game Modes

### 1. Endless Runner (`RUN NOW`)
Sprint across a procedural 3-lane track spanning **16 distinct biomes/routes**, dodge hazards, ride **Dug Jet** pads over moving trains, collect gold relics, and outrun the chasing beast. Choose your path mid-run at **3-Way Junctions**, or use the **Route Selector** to start on any route, auto-rotate through the cycle, or lock a single route.

**16 Routes:**
1. Jungle Route
2. River Log Route
3. Yellow Brick Road
4. Sunlit Dirt Trail
5. Water Route
6. Tunnel Route
7. Ocean Route
8. Two-Way Route
9. Water Bridge
10. Train Route
11. Mountain Route
12. Three-Way Route
13. Forest Route
14. Desert Canyon
15. Ice Glacier
16. Volcano Lava

### 2. Battle World (`EXPLORING`)
Explore **Sunstone Coastal Village** and 4 interconnected outer regions (Redwood/Railway, Tunnel/Alpine, Canyon/Oasis, and South Harbor) connected by physical 2-way and 3-way fork highways. Fight escalating waves of enemies with light/heavy sword attacks, blocking, stamina management, and interactive world locations.

---

## Key Features

- **Dynamic Sky & Weather System:** Auto-cycling or manual **Day / Sunset / Night** lighting (`T`) and **Clear / Breezy / Rain** weather (`R`) with sun/moon sky dome, clouds, wind, and rain effects.
- **Power-Ups & Hazards:** Low hurdles, high archways, lane blockers, moving trains, jet pads, **Golden Shield**, **Coin Magnet**, and **Jaguar Speed Boost**.
- **6-Character Roster:**
  | Character | Unlock | Perk |
  |---|---|---|
  | **Uzumaki Shinobi** | Unlocked | +15% Coin Value & Rasengan Chakra Sprint |
  | **Aria Storm** | Unlocked | +10% Sprint Speed & Hydro Agility (+1.5s Shield) |
  | **Kairo Blaze** | Unlocked | +20% Coin Value on Every Route |
  | **Maya Vale** | Unlocked | +3s Protective Shield Duration |
  | **Leo Thorne** | 150 Coins | +4s Protective Shield Duration |
  | **Ryu Hayate** | 300 Coins | +15% Forward Sprint Speed & Swift Dash |
- **Upgrade Shop (Levels 1–5):** Spend collected gold on **Relic Magnet Duration**, **Ancient Aegis Shield**, **Jaguar Speed Boost**, and **Midas Coin Multiplier**.
- **Procedural Audio:** Web Audio API synthesizer for footsteps, jumps, slides, jet boosts, train horns, sword slashes, parries, beast roars, and ambient jungle music (no external audio files).
- **Accounts & Cloud Save Sync:** Optional email/password auth and GitHub OAuth via Express API routes (`/api/auth/*`) that merge progress with local `localStorage` saves.
- **Automatic Runtime Error Recovery:** React error boundary (`ErrorBoundaryHealer`) paired with `AutoErrorHealer` and an optional server-side Gemini remediation endpoint (`/api/error-healer/analyze`) with deterministic local fallback.
- **Built-in Docs Viewer:** Inspect the engineering docs in `docs/` directly from the app UI.

---

## Controls

### Global Shortcuts
| Action | Keys |
|---|---|
| Cycle Time of Day (`AUTO` / `DAY` / `SUNSET` / `NIGHT`) | `T` |
| Cycle Weather (`AUTO` / `CLEAR` / `BREEZY` / `RAIN`) | `R` |
| Close Active Modal | `Escape` |

### Endless Runner (`RUN NOW`)
| Action | Desktop | Mobile / Touch |
|---|---|---|
| Move Left / Right | `A`/`D` or `Left`/`Right Arrow` | Swipe Left / Right |
| Jump (also starts run on Main Menu) | `W`, `Up Arrow`, or `Space` | Swipe Up |
| Slide / Fast-Drop | `S` or `Down Arrow` | Swipe Down |
| Choose 3-Way Junction Path | `1` (Left), `2` (Straight), `3` (Right) | On-screen Junction Bar |
| Pause / Resume | `P` or `Escape` | Pause Button |

### Battle World (`EXPLORING`)
| Action | Controls |
|---|---|
| Move | `W` `A` `S` `D` or Arrow Keys |
| Sprint | Hold `Shift` |
| Jump | `Space` |
| Rotate Camera | `Q` / `C` or Mouse Drag |
| Interact | `E` |
| Light Attack | `F`, `J`, or Left Click |
| Heavy / Special Attack | `K` or `X` |
| Block | Hold `B` or Right Click |
| Return to Main Menu | `Escape` |

On-screen touch controls are also available in the Battle World HUD.

---

## Getting Started

### Prerequisites
- **Node.js 22+** and **npm**

### Install & Run
```bash
npm install
npm run dev
```
The server starts on `http://0.0.0.0:3000` using `tsx server.ts` with Express API routes and Vite middleware.

### Available Scripts
| Script | Command | Description |
|---|---|---|
| `npm run dev` | `tsx server.ts` | Start full-stack dev server on port 3000 |
| `npm run build` | `vite build` | Build production frontend bundle to `dist/` |
| `npm run start` | `node server.ts` | Run the server in production mode |
| `npm run preview` | `vite preview` | Preview the built frontend locally |
| `npm run lint` | `tsc --noEmit` | Run TypeScript type checking |
| `npm run clean` | `rm -rf dist server.js` | Remove build artifacts |

### Environment Variables
Copy `.env.example` to `.env` if you want to enable optional server integrations:

| Variable | Purpose |
|---|---|
| `GEMINI_API_KEY` | Optional; enables AI diagnosis in `/api/error-healer/analyze` (falls back locally if unset) |
| `APP_URL` | Optional; base URL used for OAuth callbacks |
| `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` | Optional; enables GitHub OAuth sign-in popup flow |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Placeholder keys in `.env.example` (no Google OAuth route is currently wired in `server.ts`) |
| `SESSION_SECRET` | HMAC secret for signing session tokens (defaults to a built-in dev fallback if unset) |

> **Storage Note:** User accounts created via `/api/auth/*` are currently persisted to `data/users.json` (with a `/tmp/jungle-escape-data` fallback on read-only filesystems). For durable multi-session cloud accounts in production hosting, connect a persistent database. Guest gameplay saves automatically to browser `localStorage`.

---

## Project Structure

```text
├── index.html                        # HTML entry point & SEO metadata
├── metadata.json                     # App manifest & capabilities
├── package.json                      # Dependencies & npm scripts
├── server.ts                         # Express backend (health, auth, save sync, Gemini healer) + Vite middleware
├── vite.config.ts                    # Vite bundler configuration
├── tsconfig.json                     # TypeScript configuration
├── .env.example                      # Optional environment variable template
├── PROJECT_GRAPH.md                  # Architecture diagram & keyword-to-file lookup map
├── public/assets/aistudio/           # Static image assets & textures
├── docs/                             # Engineering docs (PRD, TRD, APP_FLOW, UI_UX_BRIEF, BACKEND_SCHEMA, IMPLEMENTATION_PLAN)
├── src/
│   ├── main.tsx                      # React root + ErrorBoundaryHealer
│   ├── App.tsx                       # Canvas mount, input handling, state wiring & modals
│   ├── index.css                     # Tailwind CSS v4 entry
│   ├── types/game.ts                 # Shared TypeScript interfaces & types
│   ├── components/                   # UI overlays & modals (MainMenu, HUD, ExploreHUD, RouteSelectModal, ShopModal, CharacterSelectModal, PauseModal, GameOverModal, SettingsModal, AuthModal, DocsViewerModal, ErrorBoundaryHealer)
│   └── game/
│       ├── engine/                   # Three.js engine (GameEngine, BattleWorldManager, OpenWorldBuilder, OpenWorldRegions, ForkJunctions, ProceduralAssets, SkyAndWaterSystem, RealisticTextures)
│       ├── audio/SoundEffects.ts     # Web Audio API procedural SFX & ambient music
│       ├── auth/AuthService.ts       # Auth & cloud save API client
│       ├── data/SaveManager.ts       # localStorage saves, characters & upgrade catalog
│       ├── diagnostics/AutoErrorHealer.ts # Runtime error interception & self-healing
│       └── tests/gameRules.test.ts   # Gameplay rules & physics unit tests
└── Assets/Scripts/                   # Legacy Unity 6 C# reference scripts (not part of the web build)
```

---

## Testing & Verification

Run TypeScript validation and production build:
```bash
npm run lint
npm run build
```

Run the bundled gameplay rule unit tests (`src/game/tests/gameRules.test.ts`):
```bash
npx tsx -e "import { runGameplayRulesTests } from './src/game/tests/gameRules.test.ts'; const r = runGameplayRulesTests(); console.log(r); if (r.failed > 0) process.exit(1);"
```

---

## Unity 6 C# Reference Scripts

The `Assets/Scripts/` directory contains standalone C# reference scripts (Core, Player, World, Collectibles, Gameplay, PowerUps, Camera, UI, Data, Audio, Optimization) for porting the core endless runner mechanics into a Unity 6 project. They are kept separate from the web application build.
