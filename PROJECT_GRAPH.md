# Project Architecture & File Graph (`Jungle Escape 3D` / `Battle World`)

Use this graph file whenever an update or bugfix is requested. Find the matching feature or keyword below to see every connected folder, file, dependency edge, and symbol/word.

---

## 1. Complete Folder & File Tree (Every File in Workspace)

```text
/ (workspace root)
├── index.html                               # HTML entry, title, viewport meta
├── metadata.json                            # App name, description & permissions
├── package.json                             # Dependencies & scripts (dev/build/lint)
├── vite.config.ts                           # Vite bundler configuration
├── tsconfig.json                            # TypeScript compiler settings
├── server.ts                                # Express backend + Vite middleware + Auth/Save API
├── .env.example                             # Environment variable template
├── .gitignore                               # Git ignore rules
├── bun.lock                                 # Lockfile
├── README.md                                # Project overview
├── PROJECT_GRAPH.md                         # THIS FILE: full project graph & keyword lookup
│
├── public/assets/aistudio/                  # Static image assets (textures, beast icons, banners)
│   ├── da75652d-9ded-447b-bd9e-e579de5a9cd4_fb88f14e.png
│   ├── image_32991b93.png
│   ├── images_4b7f3e4c.jpg
│   └── images_7f69d6c1.jpg
│
├── docs/                                    # Engineering design documents
│   ├── APP_FLOW.md
│   ├── BACKEND_SCHEMA.md
│   ├── IMPLEMENTATION_PLAN.md
│   ├── PRD.md
│   ├── TRD.md
│   └── UI_UX_BRIEF.md
│
├── src/                                     # Primary Web 3D Game (React + TypeScript + Three.js)
│   ├── main.tsx                             # React mount + ErrorBoundaryHealer
│   ├── index.css                            # Tailwind CSS entry + utility animations
│   ├── App.tsx                              # Root controller: keyboard/pointer/touch inputs, HUDs & Modals
│   ├── types/
│   │   └── game.ts                          # All shared TS interfaces & state types
│   │
│   ├── components/                          # Decoupled React UI overlays
│   │   ├── MainMenu.tsx                     # Home screen ("RUN NOW" + "BATTLE WORLD" + Sky/Weather/Shop)
│   │   ├── HUD.tsx                          # Endless Runner ("RUN NOW") HUD + 16-Route bar + 3-Way Junction Choice Bar + Hero switcher
│   │   ├── ExploreHUD.tsx                   # Battle World ("EXPLORING") HUD: HP, Stamina, Wave, Hero switcher, Controls
│   │   ├── GameOverModal.tsx                # Dual-mode Game Over (Runner Beast/Trap OR Battle Defeat)
│   │   ├── PauseModal.tsx                   # Runner Pause overlay + Change Route & Change Character buttons
│   │   ├── RouteSelectModal.tsx             # 16-Route picker (Auto Rotate, Start Here, or Lock Single Route)
│   │   ├── ShopModal.tsx                    # Power-up upgrades store
│   │   ├── CharacterSelectModal.tsx         # 6-Character roster skins, initials badges & perks selector
│   │   ├── SettingsModal.tsx                # Audio volume, mute, swipe sensitivity, reset save
│   │   ├── AuthModal.tsx                    # Email / GitHub login & cloud save sync UI
│   │   ├── DocsViewerModal.tsx              # In-app engineering docs viewer
│   │   └── ErrorBoundaryHealer.tsx          # React error boundary paired with AutoErrorHealer
│   │
│   └── game/
│       ├── audio/
│       │   └── SoundEffects.ts              # Web Audio API procedural SFX (jet boost, train horn, combat) & ambient music
│       ├── auth/
│       │   └── AuthService.ts               # Client API calls to /api/auth/* & save sync
│       ├── data/
│       │   └── SaveManager.ts               # LocalStorage persistence, upgrades & 6-character catalog
│       ├── diagnostics/
│       │   └── AutoErrorHealer.ts           # Runtime recovery & corrupted state self-healing
│       ├── tests/
│       │   └── gameRules.test.ts            # Unit tests for core rules
│       └── engine/                          # Three.js 3D Engine & World Modules
│           ├── GameEngine.ts                # Core WebGL loop, 16-Route Runner (pooled + 3-way junction branching) & Battle World physics
│           ├── BattleWorldManager.ts        # Battle World enemies AI, HP/Stamina, Sword/Block/Death, Waves
│           ├── OpenWorldBuilder.ts          # Sunstone Island terrain (360×360), ocean, bridges, village, colliders
│           ├── OpenWorldRegions.ts          # 4 interconnected outer maps: Redwood/Railway, Tunnel/Alpine, Canyon/Oasis, South Harbor
│           ├── ForkJunctions.ts             # Physical 2-Way (01/02) & 3-Way (01/02/03) asphalt fork highways attached to Battle World
│           ├── ProceduralAssets.ts          # 3D Hero (belt/pouch/canteen), Sword/Slash VFX, Beast, 16-Route segments, Dug Jet & Trains
│           ├── SkyAndWaterSystem.ts         # Day/Sunset/Night sky dome, sun/moon, clouds, wind & rain
│           └── RealisticTextures.ts         # Procedural canvas textures (sand, grass, stone, yellow brick, sunlit dirt, bark, water)
│
└── Assets/Scripts/                          # Reference Unity 6 C# Scripts (separate from Web build)
    ├── RuntimeBootstrap.cs
    ├── Audio/AudioManager.cs
    ├── Camera/CameraFollow.cs
    ├── Collectibles/{Coin.cs, CoinManager.cs}
    ├── Core/{AutoErrorHealer.cs, GameManager.cs, GameState.cs}
    ├── Data/{SaveData.cs, SaveManager.cs}
    ├── Gameplay/{DifficultyManager.cs, ScoreManager.cs}
    ├── Optimization/ObjectPoolManager.cs
    ├── Player/{PlayerCollision.cs, PlayerController.cs, PlayerInputHandler.cs}
    ├── PowerUps/{CoinMagnetPowerUp.cs, PowerUpManager.cs, ShieldPowerUp.cs, SpeedBoostPowerUp.cs}
    ├── UI/{GameHUD.cs, GameOverUI.cs, MainMenuUI.cs, PauseMenuUI.cs, SettingsUI.cs}
    └── World/{ObstacleSpawner.cs, TrackManager.cs, TrackSegment.cs}
```

---

## 2. Module Dependency Graph

```mermaid
graph TD
  Main["src/main.tsx"] --> App["src/App.tsx"]
  Main --> ErrBound["src/components/ErrorBoundaryHealer.tsx"]
  ErrBound --> Healer["src/game/diagnostics/AutoErrorHealer.ts"]

  App --> Engine["src/game/engine/GameEngine.ts"]
  App --> SaveMgr["src/game/data/SaveManager.ts"]
  App --> Audio["src/game/audio/SoundEffects.ts"]
  App --> AuthSvc["src/game/auth/AuthService.ts"]
  App --> Healer
  App --> Types["src/types/game.ts"]

  App --> MainMenu["src/components/MainMenu.tsx"]
  App --> RunnerHUD["src/components/HUD.tsx"]
  App --> BattleHUD["src/components/ExploreHUD.tsx"]
  App --> GameOver["src/components/GameOverModal.tsx"]
  App --> Pause["src/components/PauseModal.tsx"]
  App --> Shop["src/components/ShopModal.tsx"]
  App --> CharSel["src/components/CharacterSelectModal.tsx"]
  App --> Settings["src/components/SettingsModal.tsx"]
  App --> AuthModal["src/components/AuthModal.tsx"]
  App --> DocsModal["src/components/DocsViewerModal.tsx"]

  Engine --> Types
  Engine --> Audio
  Engine --> Sky["src/game/engine/SkyAndWaterSystem.ts"]
  Engine --> OpenWorld["src/game/engine/OpenWorldBuilder.ts"]
  Engine --> Battle["src/game/engine/BattleWorldManager.ts"]
  Engine --> Assets["src/game/engine/ProceduralAssets.ts"]
  Engine --> Textures["src/game/engine/RealisticTextures.ts"]

  Battle --> Types
  Battle --> Audio
  Battle --> OpenWorld
  Battle --> Assets

  OpenWorld --> Regions["src/game/engine/OpenWorldRegions.ts"]
  OpenWorld --> Textures
  OpenWorld --> Assets
  Regions --> Forks["src/game/engine/ForkJunctions.ts"]
  Regions --> Assets
  Forks --> Assets

  Assets --> Types
  Assets --> Textures

  Sky --> Types
  Sky --> Textures

  AuthSvc --> Server["server.ts (/api/*)"]
```

---

## 3. Dual-Mode Isolation Graph (`RUN NOW` vs `BATTLE WORLD`)

```mermaid
flowchart LR
  Menu["MAIN_MENU (MainMenu.tsx)"] -->|Click RUN NOW| Countdown["COUNTDOWN (3-2-1)"]
  Countdown --> Playing["PLAYING (HUD.tsx + GameEngine.updateRunnerGameplay)"]
  Playing <-->|Esc / P| Paused["PAUSED (PauseModal.tsx)"]
  Playing -->|Beast Catch / Obstacle| OverRunner["GAME_OVER (GameOverModal mode=RUNNER)"]
  OverRunner -->|RUN AGAIN| Countdown

  Menu -->|Click BATTLE WORLD| Explore["EXPLORING (ExploreHUD.tsx + GameEngine.updateExploreMode)"]
  Explore -->|Enemy Attacks -> HP = 0| Dying["isBattleDying (1.15s 3D collapse)"]
  Dying --> OverBattle["GAME_OVER (GameOverModal mode=BATTLE)"]
  OverBattle -->|BATTLE AGAIN| Explore
  OverRunner & OverBattle -->|MAIN MENU| Menu
```

---

## 4. Keyword & File Update Lookup Map ("Where to Edit")

| Update Topic / User Keyword | Primary Files to Inspect & Edit | Key Symbols / Words Inside Files |
|---|---|---|
| **Battle World Combat, Enemies, HP, Death, Game Over** | `src/game/engine/BattleWorldManager.ts`<br>`src/game/engine/GameEngine.ts`<br>`src/components/ExploreHUD.tsx`<br>`src/components/GameOverModal.tsx`<br>`src/App.tsx`<br>`src/types/game.ts` | `BattleWorldManager`, `ISLAND_ENEMY_SPAWNS`, `hp`, `maxHp`, `playerDead`, `playerDied`, `isBattleDying`, `triggerBattleGameOver`, `performPlayerAttack`, `setBlocking`, `BattleWorldStats`, `BATTLE_DEFEAT` |
| **3D Player Model, Sword, Slash VFX, Death & Run Animations** | `src/game/engine/ProceduralAssets.ts`<br>`src/game/engine/GameEngine.ts` | `buildCharacterModel`, `CharacterModelInstance`, `animateRun`, `animateLocomotion`, `animateCombatLayer`, `setCombatGearVisible`, `triggerAttackAnim`, `setDead`, `animateDeath`, `buildBeastModel` |
| **Sunstone Island, 5-Region Battle World & 2-Way / 3-Way Fork Highways** | `src/game/engine/OpenWorldBuilder.ts`<br>`src/game/engine/OpenWorldRegions.ts`<br>`src/game/engine/ForkJunctions.ts`<br>`src/game/engine/GameEngine.ts`<br>`src/game/engine/RealisticTextures.ts` | `buildOpenWorld`, `buildExpandedRegions`, `buildOpenWorldForkJunctions`, `getForkAsphaltTexture`, `getRouteBadgeTexture`, `applyExpandedRegionHeights`, `applyExpandedRegionColor`, `getExpandedLocationName`, `EXPANDED_ENEMY_SPAWNS`, `sampleSurface`, `resolveCollision`, `WalkableDeck`, `SolidCollider`, `WorldInteractable`, `SurfaceType` |
| **Endless Runner (`RUN NOW`), 16 Routes, 3-Way Junctions, Route Selector, Dug Jet, Trains** | `src/game/engine/GameEngine.ts`<br>`src/game/engine/ProceduralAssets.ts`<br>`src/components/RouteSelectModal.tsx`<br>`src/components/HUD.tsx`<br>`src/types/game.ts` | `RUNNER_ROUTE_ORDER`, `RUNNER_ROUTE_META`, `RIVER_LOG`, `YELLOW_BRICK`, `SUNLIT_TRAIL`, `DESERT_CANYON`, `ICE_GLACIER`, `VOLCANO_LAVA`, `JunctionOffer`, `JunctionDirection`, `chooseJunctionDirection`, `buildJunctionOptions`, `setRoutePreference`, `switchRouteMidRun`, `lockedRoutePool`, `RouteSelectModal`, `JET_PAD`, `MOVING_TRAIN`, `acquireObstacle`, `acquireCoin` |
| **Sky, Day/Night Cycle, Clouds, Sunlight, Weather, Rain, Wind** | `src/game/engine/SkyAndWaterSystem.ts`<br>`src/game/engine/GameEngine.ts`<br>`src/components/MainMenu.tsx`<br>`src/components/ExploreHUD.tsx` | `SkyAndWaterSystem`, `TimeOfDayPreset`, `WeatherType`, `cycleTimeOfDayPreset`, `cycleWeatherPreset`, `rainIntensity`, `windStrength`, `isNight` |
| **Textures & Realistic Materials** | `src/game/engine/RealisticTextures.ts` | `getRoadTextures`, `getGrassTerrainTextures`, `getSandTextures`, `getWaterBumpTexture`, `getBarkTextures`, `getWallTextures`, `getRockTextures`, `getWoodPlankTextures`, `getYellowBrickTexture`, `getSunlitDirtTexture`, `getCloudTexture` |
| **Audio, SFX, Jet Boost, Train Horn, Footsteps, Sword Slash, Music** | `src/game/audio/SoundEffects.ts` | `SoundEffects`, `playJump`, `playJetBoost`, `playTrainHorn`, `playSlide`, `playFootstep`, `playSwordSlash`, `playEnemyHit`, `playBlockParry`, `playVictoryWave`, `playBeastRoar`, `playCrash`, `startJungleAmbient` |
| **Controls (Keyboard, Mouse, Touch D-Pad)** | `src/App.tsx`<br>`src/components/ExploreHUD.tsx`<br>`src/components/HUD.tsx` | `handleKeyDown`, `handleKeyUp`, `handlePointerDown`, `handlePointerMove`, `handlePointerUp`, `handleTouchStart`, `handleTouchEnd`, `setExploreInput`, `triggerExploreAttack` |
| **Coins, Shop, Upgrades, 6 Characters, In-Game Hero Switcher, Save Data** | `src/game/data/SaveManager.ts`<br>`src/components/ShopModal.tsx`<br>`src/components/CharacterSelectModal.tsx`<br>`src/components/HUD.tsx`<br>`src/components/PauseModal.tsx`<br>`src/components/ExploreHUD.tsx`<br>`src/components/SettingsModal.tsx` | `SaveManager`, `INITIAL_CHARACTERS`, `DEFAULT_UNLOCKED_IDS`, `UPGRADE_CONFIGS`, `setCharacter`, `onOpenCharacters`, `addCoins`, `recordRun`, `purchaseUpgrade`, `selectCharacter`, `unlockCharacter` |
| **Login, Cloud Save, Server Routes** | `server.ts`<br>`src/game/auth/AuthService.ts`<br>`src/components/AuthModal.tsx` | `AuthService`, `/api/auth`, `syncSaveData`, `mergeCloudSave` |
| **Crash Recovery & Error Self-Healing** | `src/game/diagnostics/AutoErrorHealer.ts`<br>`src/components/ErrorBoundaryHealer.tsx` | `AutoErrorHealer`, `ErrorBoundaryHealer`, `recoverPlayerToSafeLane` |
| **Unity 6 C# Reference Scripts** | `Assets/Scripts/**` | `PlayerController.cs`, `TrackManager.cs`, `GameManager.cs`, `SaveManager.cs`, `RuntimeBootstrap.cs` |
