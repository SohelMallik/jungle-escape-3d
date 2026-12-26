/**
 * Jungle Escape 3D - Core Type Definitions
 */

export type GameState =
  | 'LOADING'
  | 'MAIN_MENU'
  | 'COUNTDOWN'
  | 'PLAYING'
  | 'PAUSED'
  | 'GAME_OVER'
  | 'EXPLORING';

export type TimeOfDayPreset = 'AUTO' | 'DAY' | 'SUNSET' | 'NIGHT';

export type WeatherType = 'AUTO' | 'CLEAR' | 'BREEZY' | 'RAIN';

export type RemixId =
  | 'JUNGLE_BASS'
  | 'SHINOBI_PHONK'
  | 'TEMPLE_EPIC'
  | 'ISLAND_TROPICAL'
  | 'NEON_ARCADE'
  | 'CHILL_AMBIENT';

export interface RemixTrackDef {
  id: RemixId;
  name: string;
  shortName: string;
  bpm: number;
  vibe: string;
  accent: string;
}

export interface BattleWorldStats {
  hp: number;
  maxHp: number;
  stamina: number;
  maxStamina: number;
  enemiesDefeated: number;
  activeEnemies: number;
  wave: number;
  comboCount: number;
  isBlocking: boolean;
  specialCooldown: number;
  targetEnemyName: string | null;
  targetEnemyHp: number;
  targetEnemyMaxHp: number;
  battleStatus: string | null;
}

export interface ExploreState {
  locationName: string;
  surfaceType: 'ROAD' | 'BRIDGE' | 'BEACH' | 'GRASS' | 'STONE' | 'WATER';
  speedMode: 'IDLE' | 'WALK' | 'RUN' | 'JUMP';
  timeOfDayLabel: string;
  timeOfDayPreset: TimeOfDayPreset;
  isNight: boolean;
  weatherLabel: string;
  weatherPreset: WeatherType;
  isRaining: boolean;
  nearbyPrompt: string | null;
  interactFeedback: string | null;
  interactionsCompleted: number;
  totalInteractions: number;
  coinsCollected: number;
  isSprinting: boolean;
  battle: BattleWorldStats;
}

export type Lane = -1 | 0 | 1;

export type PowerUpType = 'SHIELD' | 'MAGNET' | 'SPEED_BOOST';

export interface PowerUpState {
  type: PowerUpType;
  remainingTime: number;
  maxDuration: number;
}

export interface CharacterDef {
  id: string;
  name: string;
  title: string;
  bodyColor: string;
  accentColor: string;
  hatColor: string;
  avatarUrl?: string;
  unlocked: boolean;
  price: number;
  perk: string;
  speedMultiplier: number;
  coinMultiplier: number;
  shieldBonusSec: number;
}

export interface UpgradeConfig {
  id: string;
  name: string;
  description: string;
  icon: string;
  level: number;
  maxLevel: number;
  basePrice: number;
  priceMultiplier: number;
  baseDuration: number;
  durationPerLevel: number;
}

export type GraphicsQuality = 'AUTO' | 'FULL_HD' | 'BALANCED' | 'PERFORMANCE';

export interface SaveData {
  version: number;
  highScore: number;
  bestDistance: number;
  totalCoins: number;
  selectedCharacterId: string;
  unlockedCharacters: string[];
  upgrades: {
    magnet: number;
    shield: number;
    boost: number;
    coinMultiplier: number;
  };
  settings: {
    soundVolume: number;
    musicVolume: number;
    isMuted: boolean;
    swipeSensitivity: number;
    remixId: RemixId;
    graphicsQuality: GraphicsQuality;
  };
}

export interface BeastState {
  isChasing: boolean;
  proximity: number; // 0 (far) to 1 (right behind player)
  wallHits: number;
  statusMessage: string | null;
}

export type RunnerRouteId =
  | 'JUNGLE'
  | 'WATER_ROUTE'
  | 'TUNNEL'
  | 'OCEAN'
  | 'TWO_WAY'
  | 'WATER_BRIDGE'
  | 'TRAIN_ROUTE'
  | 'MOUNTAIN'
  | 'THREE_WAY'
  | 'UTURN_ROAD'
  | 'FOREST'
  | 'DESERT_CANYON'
  | 'ICE_GLACIER'
  | 'VOLCANO_LAVA'
  | 'RIVER_LOG'
  | 'YELLOW_BRICK'
  | 'SUNLIT_TRAIL';

export type JunctionDirection = 'LEFT' | 'STRAIGHT' | 'RIGHT' | 'UTURN';

export interface JunctionOption {
  direction: JunctionDirection;
  routeId: RunnerRouteId;
  routeName: string;
  keyHint: string;
  badge?: string;
  badgeColor?: 'RED' | 'ORANGE' | 'GREEN' | 'AMBER';
}

export interface JunctionOffer {
  active: boolean;
  junctionType: 'TWO_WAY' | 'THREE_WAY' | 'UTURN';
  chosenDirection: JunctionDirection | null;
  timeRemaining: number;
  maxTime: number;
  options: JunctionOption[];
}

export interface RunnerRouteInfo {
  routeId: RunnerRouteId;
  routeName: string;
  nextRouteName: string;
  progress: number;
  bannerMessage: string | null;
  isSwimming?: boolean;
  junction?: JunctionOffer | null;
}

export interface RunSummary {
  score: number;
  distance: number;
  coins: number;
  isNewHighScore: boolean;
  isNewBestDistance: boolean;
  deathReason?: 'TRAP' | 'BEAST' | 'BATTLE_DEFEAT';
  mode?: 'RUNNER' | 'BATTLE';
  killerName?: string | null;
  enemiesDefeated?: number;
  waveReached?: number;
}

export type AuthProviderType = 'email' | 'github';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  provider: AuthProviderType;
  avatarUrl?: string;
  createdAt: string;
  saveData?: SaveData;
}

