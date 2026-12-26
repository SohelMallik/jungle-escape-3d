/**
 * Jungle Escape 3D - Core Three.js Game Engine
 * Manages unified game loop, dynamic Sky/Day-Night/Cloud system,
 * classic Endless Runner mode (multi-biome + Beast pursuit) and
 * Free Explore Open-World mode (terrain, bridges, ocean, physics, collisions & interactions).
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  BeastState,
  CharacterDef,
  ExploreState,
  GameState,
  GraphicsQuality,
  JunctionDirection,
  JunctionOffer,
  JunctionOption,
  PowerUpState,
  PowerUpType,
  RunnerRouteId,
  RunnerRouteInfo,
  RunSummary,
  TimeOfDayPreset,
  WeatherType,
} from '../../types/game';
import { SoundEffects } from '../audio/SoundEffects';
import {
  BeastModelInstance,
  buildBeastModel,
  buildCharacterModel,
  buildCoin,
  buildObstacle,
  buildPowerUp,
  buildTrackSegment,
  CharacterModelInstance,
  CoinInstance,
  laneToWorldX,
  ObstacleInstance,
  ObstacleType,
  PowerUpInstance,
  RUNNER_CYCLE_LENGTH,
  RUNNER_ROUTE_META,
  RUNNER_ROUTE_ORDER,
  SEGMENTS_PER_ROUTE,
  TrackSegmentInstance,
  updateSharedEnvironmentAnimations,
} from './ProceduralAssets';
import {
  getSoftParticleTexture,
  getWaterBumpTexture,
  setTextureMaxAnisotropy,
} from './RealisticTextures';
import { SkyAndWaterSystem } from './SkyAndWaterSystem';
import { buildOpenWorld, OpenWorldInstance, SurfaceType } from './OpenWorldBuilder';
import { BattleWorldManager } from './BattleWorldManager';

export interface GameEngineCallbacks {
  onStatsUpdate: (stats: { distance: number; score: number; coins: number; speed: number }) => void;
  onPowerUpsUpdate: (powerUps: PowerUpState[]) => void;
  onBeastUpdate?: (beast: BeastState) => void;
  onRouteChange?: (routeInfo: RunnerRouteInfo) => void;
  onExploreUpdate?: (explore: ExploreState) => void;
  onExploreCoinReward?: (coins: number) => void;
  onTimeOfDayChange?: (label: string, preset: TimeOfDayPreset, isNight: boolean) => void;
  onWeatherChange?: (label: string, preset: WeatherType, isRaining: boolean) => void;
  onGameOver: (summary: RunSummary) => void;
  onStateChange: (state: GameState) => void;
  onCountdownUpdate?: (num: number) => void;
}

export class GameEngine {
  private container: HTMLElement;
  private callbacks: GameEngineCallbacks;

  // Three.js Core
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private dirLight!: THREE.DirectionalLight;
  private rimLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private torchFillLight!: THREE.PointLight;
  private ambientParticles: THREE.Points | null = null;
  private particleCount = 64;
  private particleUploadAccum = 0;
  private cameraShakeTimer = 0;
  private isSoftwareGl = false;
  private isLowEndDevice = false;
  private isMobileDevice = false;
  private isContextLost = false;
  private qualityTier: 0 | 1 | 2 = 0;
  private currentPixelRatio = 1;
  private resizeObserver: ResizeObserver | null = null;
  private resizeRafId: number | null = null;
  private lastRenderWidth = 0;
  private lastRenderHeight = 0;
  private avgFrameMs = 16.6;
  private lowFpsAccum = 0;
  private autoDisabledShadows = false;
  private scaledDownStage3 = false;
  private graphicsQuality: GraphicsQuality = 'AUTO';
  private isTabHidden = false;
  private pausedRenderAccum = 0;
  private hasRenderedPausedFrame = false;
  private lastGameStateForLoop: GameState = 'LOADING';

  // Unified Atmosphere & Dual World Groups
  private skySystem!: SkyAndWaterSystem;
  private runnerWorldGroup = new THREE.Group();
  private exploreWorldGroup = new THREE.Group();
  private openWorld!: OpenWorldInstance;
  private battleWorld!: BattleWorldManager;
  private readonly anchorVec = new THREE.Vector3();

  // Game Loop
  private animFrameId: number | null = null;
  private loopTimerId: number | null = null;
  private isDisposed: boolean = false;
  private countdownTimeoutIds: number[] = [];
  private clock: THREE.Clock = new THREE.Clock();
  private gameState: GameState = 'LOADING';

  // Player State (Shared across Runner & Open-World Explore)
  private activeCharDef: CharacterDef;
  private playerInstance!: CharacterModelInstance;
  private playerLane: -1 | 0 | 1 = 0;
  private playerX: number = 0;
  private playerY: number = 0;
  private playerZ: number = 0;
  private prevPlayerZ: number = 0;
  private targetX: number = 0;

  // Runner Jump & Slide
  private isJumping: boolean = false;
  private jumpVelocity: number = 0;
  private jumpBufferTimer: number = 0;
  private coyoteTimer: number = 0;
  private readonly gravity: number = 24.0;
  private readonly jumpForce: number = 9.8;

  private isSliding: boolean = false;
  private slideTimer: number = 0;
  private readonly slideDuration: number = 0.75;

  // Speed & Difficulty (Runner)
  private baseSpeed: number = 16.0;
  private currentSpeed: number = 16.0;
  private readonly maxSpeed: number = 32.0;
  private readonly acceleration: number = 0.12;

  // Metrics & React HUD Deduplication
  private runDistance: number = 0;
  private runCoins: number = 0;
  private runScore: number = 0;
  private bestScore: number = 0;
  private bestDistance: number = 0;
  private coinStreak: number = 0;
  private coinStreakTimer: number = 0;
  private nextMilestoneDist: number = 250;
  private lastReportedStats = { distance: -1, score: -1, coins: -1, speed: -1 };
  private statsSyncAccumulator: number = 0;

  // Power-Ups (Runner)
  private activePowerUps: Map<PowerUpType, { remaining: number; max: number }> = new Map();
  private powerUpSyncAccumulator: number = 0;
  private invulnerableTimer: number = 0;

  // Dangerous Jungle Beast Pursuit & Wall-Hit State (Runner)
  private beastInstance!: BeastModelInstance;
  private isBeastChasing: boolean = true;
  private beastChaseTimer: number = 0;
  private readonly beastChaseDuration: number = 7.5;
  private beastOffsetZ: number = -2.1;
  private beastX: number = 0;
  private wallHitCount: number = 0;
  private wallHitResetTimer: number = 0;
  private wallHitCooldown: number = 0;
  private beastBannerMessage: string | null = null;
  private beastBannerTimer: number = 0;
  private beastSyncAccumulator: number = 0;

  // Track & Segments (Runner - Pooled 5-Route Endless Sequence)
  private readonly segmentLength: number = 24.0;
  private readonly totalSegments: number = 6;
  private runnerSegmentPool: TrackSegmentInstance[] = [];
  private lockedRoutePool: Map<RunnerRouteId, TrackSegmentInstance[]> = new Map();
  private segments: TrackSegmentInstance[] = [];
  private coinPool: CoinInstance[] = [];
  private obstaclePool: Map<string, ObstacleInstance[]> = new Map();
  private powerUpPool: Map<PowerUpType, PowerUpInstance[]> = new Map();
  private selectedStartRoute: RunnerRouteId | null = null;
  private lockSelectedRoute: boolean = false;
  private furthestZ: number = 0;
  private nextSpawnSegIndex: number = 0;
  private currentRouteId: RunnerRouteId = 'JUNGLE';
  private spawnRouteId: RunnerRouteId = 'JUNGLE';
  private spawnVariant: number = 0;
  private queuedNextRouteId: RunnerRouteId | null = null;
  private activeJunction: JunctionOffer | null = null;
  private junctionTriggeredRouteKey: string = '';
  private junctionPickCursor: number = 0;
  private junctionCycleCount: number = 0;
  private previousRouteId: RunnerRouteId = 'JUNGLE';
  private isSwimming: boolean = false;
  private swimSplashTimer: number = 0;
  private uTurnAnimTimer: number = 0;
  private routeBannerMessage: string | null = null;
  private routeBannerTimer: number = 0;
  private routeSyncAccumulator: number = 0;
  private camLookY: number = 1.4;

  // Open-World Free Exploration Physics & Camera State
  private exploreInput = {
    forward: false,
    backward: false,
    left: false,
    right: false,
    sprint: false,
    camLeft: false,
    camRight: false,
  };
  private exploreSprintToggle = false;
  private exploreVelX = 0;
  private exploreVelZ = 0;
  private exploreVelY = 0;
  private exploreIsGrounded = true;
  private exploreLandingTimer = 0;
  private runnerLandingTimer = 0;
  private exploreCharYaw = 0;
  private exploreCamYaw = 0; // 0 looks along +Z (South toward Golden Coral Beach & Ocean!)
  private exploreCamPitch = 0.26;
  private exploreCamDist = 6.8;
  private exploreSurfaceType: SurfaceType = 'ROAD';
  private exploreCoinsCollected = 0;
  private exploreFeedback: string | null = null;
  private exploreFeedbackTimer = 0;
  private lastExploreLocation = '';
  private exploreSyncAccumulator = 0;
  private skyHudSyncAccumulator = 0;
  private lastTimeLabel = '';
  private lastWeatherLabel = '';
  private exploreFootstepTimer = 0;
  private isBattleDying = false;
  private battleDeathTimer = 0;
  private battleDeathKiller: string | null = null;

  // Audio & Settings
  private swipeSensitivity: number = 1.0;
  private upgradeLevels: { [key: string]: number } = { magnet: 1, shield: 1, boost: 1, coinMultiplier: 1 };

  constructor(
    container: HTMLElement,
    charDef: CharacterDef,
    callbacks: GameEngineCallbacks,
    saveData: {
      highScore: number;
      bestDistance: number;
      upgrades: { magnet: number; shield: number; boost: number; coinMultiplier: number };
    }
  ) {
    this.container = container;
    this.activeCharDef = charDef;
    this.callbacks = callbacks;
    this.bestScore = saveData.highScore;
    this.bestDistance = saveData.bestDistance;
    this.upgradeLevels = saveData.upgrades;

    this.initThree();
    this.initTrack();
    this.initOpenWorld();
    this.initPlayer();

    if (!this.isSoftwareGl) {
      // Pre-compile active runner segments + OpenWorld once at startup (full pool only on desktop to avoid mobile boot hitches/VRAM spikes)
      this.runnerWorldGroup.visible = true;
      this.exploreWorldGroup.visible = true;
      const shouldPrecompileAll = !this.isLowEndDevice && !this.isMobileDevice;
      if (shouldPrecompileAll) {
        for (const seg of this.runnerSegmentPool) {
          if (!seg.group.parent) {
            this.runnerWorldGroup.add(seg.group);
          }
        }
      }
      this.renderer.compile(this.scene, this.camera);
      if (shouldPrecompileAll) {
        for (const seg of this.runnerSegmentPool) {
          if (!this.segments.includes(seg)) {
            this.runnerWorldGroup.remove(seg.group);
          }
        }
      }
    }

    this.returnToMainMenu();
    this.startLoop();
  }

  private initThree() {
    this.isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.isLowEndDevice = (() => {
      const nav = navigator as Navigator & { deviceMemory?: number };
      const cores = nav.hardwareConcurrency ?? 8;
      const mem = nav.deviceMemory ?? 8;
      return cores <= 4 || mem <= 4;
    })();

    this.isMobileDevice = (() => {
      const coarsePointer = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
      const smallViewport = Math.min(window.innerWidth || 1024, window.innerHeight || 768) <= 768;
      return coarsePointer || smallViewport;
    })();

    this.qualityTier = this.isSoftwareGl ? 2 : this.isLowEndDevice ? 1 : 0;
    this.particleCount = this.qualityTier === 0 ? (this.isMobileDevice ? 40 : 64) : this.qualityTier === 1 ? 28 : 16;

    // Crisp pixel ratio on phones, tablets & laptops without wasteful 3x fill-rate lag
    const dpr = window.devicePixelRatio || 1;
    this.currentPixelRatio = this.isSoftwareGl
      ? 1
      : this.isLowEndDevice
      ? 1
      : this.isMobileDevice
      ? Math.min(dpr, 1.25)
      : Math.min(dpr, 1.5);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && !this.isLowEndDevice && !this.isMobileDevice,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(this.currentPixelRatio);
    const startW = Math.max(1, this.container.clientWidth || 800);
    const startH = Math.max(1, this.container.clientHeight || 600);
    this.lastRenderWidth = startW;
    this.lastRenderHeight = startH;
    this.renderer.setSize(startW, startH, false);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.display = 'block';
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && !this.isLowEndDevice;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.autoDisabledShadows = !this.renderer.shadowMap.enabled;
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLost, false);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.onContextRestored, false);
    this.container.appendChild(this.renderer.domElement);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    setTextureMaxAnisotropy(
      this.isLowEndDevice ? Math.min(2, maxAniso) : this.isMobileDevice ? Math.min(4, maxAniso) : Math.min(8, maxAniso)
    );

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0xa6d8f5, 0.0055);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Dynamic Blue Sky, Moving 3D Clouds, Sun/Moon, Starfield & Day-Night System
    this.skySystem = new SkyAndWaterSystem(this.scene);

    this.runnerWorldGroup.name = 'runner_world_group';
    this.exploreWorldGroup.name = 'explore_world_group';
    this.exploreWorldGroup.visible = false;
    this.scene.add(this.runnerWorldGroup);
    this.scene.add(this.exploreWorldGroup);

    // 1. Dynamic Sun / Moon Directional Light with Crisp Soft Shadows
    this.dirLight = new THREE.DirectionalLight(0xfff9e6, 2.85);
    this.dirLight.position.set(18, 34, 14);
    this.dirLight.castShadow = !this.isSoftwareGl && !this.isLowEndDevice;
    const shadowSize = this.isSoftwareGl || this.isLowEndDevice ? 512 : this.isMobileDevice ? 512 : 1024;
    this.dirLight.shadow.mapSize.width = shadowSize;
    this.dirLight.shadow.mapSize.height = shadowSize;
    this.dirLight.shadow.radius = 2.2;
    this.dirLight.shadow.camera.near = 0.5;
    this.dirLight.shadow.camera.far = 76;
    this.dirLight.shadow.camera.left = -18;
    this.dirLight.shadow.camera.right = 18;
    this.dirLight.shadow.camera.top = 20;
    this.dirLight.shadow.camera.bottom = -18;
    this.dirLight.shadow.bias = -0.0005;
    this.dirLight.shadow.normalBias = 0.03;
    this.scene.add(this.dirLight);
    this.scene.add(this.dirLight.target);

    // 2. Dynamic Sky / Ground Bounce Hemisphere Fill Light
    this.hemiLight = new THREE.HemisphereLight(0xcbeaff, 0x476b41, 1.05);
    this.scene.add(this.hemiLight);

    // 3. Rim Backlight for 3D Silhouette Definition
    this.rimLight = new THREE.DirectionalLight(0x93c5fd, 0.72);
    this.rimLight.position.set(-14, 14, 18);
    this.scene.add(this.rimLight);
    this.scene.add(this.rimLight.target);

    // 4. Warm Dynamic Flickering Torch / Lantern Fill Light
    this.torchFillLight = new THREE.PointLight(0xff8c24, 2.4, 22, 1.3);
    this.torchFillLight.position.set(0, 3.0, 2.0);
    this.scene.add(this.torchFillLight);

    // 5. Floating Atmospheric Sunbeam Dust Motes & Night Fireflies
    this.initAmbientParticles();

    const initW = this.container.clientWidth || 800;
    const initH = this.container.clientHeight || 600;
    const aspect = initW / Math.max(1, initH);
    this.camera = new THREE.PerspectiveCamera(this.computeResponsiveFov(aspect), aspect, 0.2, 360);
    this.camera.position.set(0, 3.8, -5.8);
    this.camera.lookAt(0, 1.4, 6.0);

    window.addEventListener('resize', this.onWindowResize);
    window.addEventListener('orientationchange', this.onWindowResize);
    window.visualViewport?.addEventListener('resize', this.onWindowResize);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.onWindowResize());
      this.resizeObserver.observe(this.container);
    }
  }

  private computeResponsiveFov(aspect: number): number {
    // Slightly widen FOV on narrow portrait phones so all 3 runner lanes stay clearly visible
    if (aspect < 0.85) {
      return Math.min(84, Math.max(65, Math.round(65 * (0.88 / Math.max(0.55, aspect)))));
    }
    return 65;
  }

  private onVisibilityChange = () => {
    this.isTabHidden = document.hidden;
    if (!this.isTabHidden) {
      // Reset delta spike when returning to tab or unlocking phone
      this.clock.getDelta();
      this.hasRenderedPausedFrame = false;
    }
  };

  private initAmbientParticles() {
    const positions = new Float32Array(this.particleCount * 3);
    for (let i = 0; i < this.particleCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 24.0;
      positions[i * 3 + 1] = 0.6 + Math.random() * 6.0;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 44.0;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      map: getSoftParticleTexture(),
      color: 0xfde68a,
      size: 0.24,
      transparent: true,
      opacity: 0.6,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.ambientParticles = new THREE.Points(geo, mat);
    this.ambientParticles.frustumCulled = false;
    this.scene.add(this.ambientParticles);
  }

  private updateAmbientParticles(dt: number, time: number) {
    if (!this.ambientParticles) return;
    const posAttr = this.ambientParticles.geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    const isExploring = this.gameState === 'EXPLORING';
    const minX = this.playerX - (isExploring ? 18 : 6);
    const maxX = this.playerX + (isExploring ? 18 : 6);
    const minZ = this.playerZ - (isExploring ? 18 : 8);
    const maxZ = this.playerZ + (isExploring ? 18 : 46);

    const mat = this.ambientParticles.material as THREE.PointsMaterial;
    mat.opacity = this.skySystem.isNight ? 0.85 : 0.42;

    for (let i = 0; i < this.particleCount; i++) {
      const i3 = i * 3;
      arr[i3] += Math.sin(time * 1.4 + i) * 0.25 * dt;
      arr[i3 + 1] += Math.cos(time * 1.9 + i * 0.7) * 0.18 * dt;
      if (arr[i3 + 1] < this.playerY + 0.35) arr[i3 + 1] = this.playerY + 5.4;
      if (arr[i3 + 1] > this.playerY + 6.5) arr[i3 + 1] = this.playerY + 0.6;
      if (arr[i3] < minX || arr[i3] > maxX) {
        arr[i3] = minX + Math.random() * (maxX - minX);
      }
      if (arr[i3 + 2] < minZ) {
        arr[i3 + 2] = maxZ - Math.random() * 5.0;
        arr[i3] = minX + Math.random() * (maxX - minX);
      } else if (arr[i3 + 2] > maxZ) {
        arr[i3 + 2] = minZ + Math.random() * 5.0;
      }
    }
    this.particleUploadAccum += dt;
    if (this.particleUploadAccum >= 0.05) {
      this.particleUploadAccum = 0;
      posAttr.needsUpdate = true;
    }
  }

  private onContextLost = (e: Event) => {
    e.preventDefault();
    this.isContextLost = true;
  };

  private onContextRestored = () => {
    this.isContextLost = false;
    this.renderer.setPixelRatio(this.currentPixelRatio);
    this.lastRenderWidth = 0;
    this.lastRenderHeight = 0;
    this.applyWindowResize();
    this.hasRenderedPausedFrame = false;
  };

  private applyWindowResize = () => {
    if (this.isDisposed || !this.container || !this.renderer || !this.camera) return;
    const width = Math.max(1, this.container.clientWidth);
    const vpH = window.visualViewport?.height;
    const containerH = this.container.clientHeight;
    const height = Math.max(1, vpH && vpH > 0 ? Math.min(containerH || vpH, Math.round(vpH)) : containerH);
    if (width === this.lastRenderWidth && height === this.lastRenderHeight) {
      return;
    }
    this.lastRenderWidth = width;
    this.lastRenderHeight = height;
    const aspect = width / height;
    this.camera.aspect = aspect;
    this.camera.fov = this.computeResponsiveFov(aspect);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
    this.hasRenderedPausedFrame = false;
  };

  private onWindowResize = () => {
    if (this.resizeRafId !== null) return;
    this.resizeRafId = requestAnimationFrame(() => {
      this.resizeRafId = null;
      this.applyWindowResize();
    });
  };

  private initOpenWorld() {
    this.openWorld = buildOpenWorld(this.isSoftwareGl);
    this.exploreWorldGroup.add(this.openWorld.group);
    this.battleWorld = new BattleWorldManager(this.openWorld);
    this.battleWorld.group.visible = false;
    this.exploreWorldGroup.add(this.battleWorld.group);
  }

  private acquireObstacle(type: ObstacleType, lane: -1 | 0 | 1, zPos: number, routeId: RunnerRouteId): ObstacleInstance {
    const key = `${type}_${routeId}`;
    let bucket = this.obstaclePool.get(key);
    if (!bucket) {
      bucket = [];
      this.obstaclePool.set(key, bucket);
    }
    let obs = bucket.pop();
    if (!obs) {
      obs = buildObstacle(type, lane, zPos, routeId);
      obs.group.userData.poolKey = key;
    } else {
      obs.lane = lane;
      obs.passed = false;
      obs.group.position.set(laneToWorldX(lane), 0, zPos);
      obs.group.rotation.set(0, 0, 0);
    }
    return obs;
  }

  private acquireCoin(lane: -1 | 0 | 1, y: number, z: number): CoinInstance {
    let coin = this.coinPool.pop();
    if (!coin) {
      coin = buildCoin(lane, y, z);
    } else {
      coin.collected = false;
      coin.lane = lane;
      coin.baseY = y;
      coin.z = z;
      coin.group.position.set(laneToWorldX(lane), y, z);
    }
    return coin;
  }

  private acquirePowerUp(type: PowerUpType, lane: -1 | 0 | 1, z: number, baseY: number): PowerUpInstance {
    let bucket = this.powerUpPool.get(type);
    if (!bucket) {
      bucket = [];
      this.powerUpPool.set(type, bucket);
    }
    let pUp = bucket.pop();
    if (!pUp) {
      pUp = buildPowerUp(type, lane, z, baseY);
    } else {
      pUp.collected = false;
      pUp.lane = lane;
      pUp.z = z;
      pUp.baseY = baseY;
      pUp.group.position.set(laneToWorldX(lane), baseY, z);
    }
    return pUp;
  }

  private clearSegmentDynamicItems(seg: TrackSegmentInstance) {
    for (let i = 0; i < seg.obstacles.length; i++) {
      const obs = seg.obstacles[i];
      seg.group.remove(obs.group);
      const key = (obs.group.userData.poolKey as string) || '';
      if (key) {
        let bucket = this.obstaclePool.get(key);
        if (!bucket) {
          bucket = [];
          this.obstaclePool.set(key, bucket);
        }
        bucket.push(obs);
      }
    }
    for (let i = 0; i < seg.coins.length; i++) {
      const c = seg.coins[i];
      seg.group.remove(c.group);
      this.coinPool.push(c);
    }
    if (seg.powerUp) {
      seg.group.remove(seg.powerUp.group);
      let bucket = this.powerUpPool.get(seg.powerUp.type);
      if (!bucket) {
        bucket = [];
        this.powerUpPool.set(seg.powerUp.type, bucket);
      }
      bucket.push(seg.powerUp);
    }
    seg.obstacles.length = 0;
    seg.coins.length = 0;
    seg.powerUp = null;
  }

  public setRoutePreference(routeId: RunnerRouteId | null, lockRoute: boolean) {
    this.selectedStartRoute = routeId;
    this.lockSelectedRoute = Boolean(routeId && lockRoute);
  }

  public switchRouteMidRun(routeId: RunnerRouteId | null, lockRoute: boolean) {
    this.setRoutePreference(routeId, lockRoute);
    if (this.gameState !== 'PLAYING' && this.gameState !== 'PAUSED' && this.gameState !== 'COUNTDOWN') {
      return;
    }

    // Replace upcoming segments ahead of the player so the chosen route appears immediately
    const targetRoute = routeId ?? 'JUNGLE';
    const meta = RUNNER_ROUTE_META[targetRoute];
    this.queuedNextRouteId = null;
    this.activeJunction = null;
    this.spawnRouteId = targetRoute;
    this.spawnVariant = 0;
    const startIdx = this.nextSpawnSegIndex;
    let swapped = 0;

    for (let i = 0; i < this.segments.length; i++) {
      const seg = this.segments[i];
      if (seg.segmentZ > this.playerZ + this.segmentLength * 0.65) {
        const zPos = seg.segmentZ;
        this.clearSegmentDynamicItems(seg);
        this.runnerWorldGroup.remove(seg.group);

        const nextSeg = this.acquireSegmentForSpawn(startIdx + swapped);
        this.clearSegmentDynamicItems(nextSeg);
        nextSeg.segmentZ = zPos;
        nextSeg.group.position.z = zPos;
        this.populateSegment(nextSeg, startIdx + swapped);
        this.runnerWorldGroup.add(nextSeg.group);
        this.segments[i] = nextSeg;
        swapped++;
      }
    }
    this.nextSpawnSegIndex = startIdx + swapped;
    this.routeBannerMessage = this.lockSelectedRoute
      ? `LOCKED: ${meta.routeName.toUpperCase()}`
      : `SWITCHING TO ${meta.routeName.toUpperCase()}`;
    this.routeBannerTimer = 2.6;
    this.syncRouteProgression(0, true);
  }

  private buildJunctionOffer(currentRoute: RunnerRouteId): JunctionOffer {
    const straightId = RUNNER_ROUTE_META[currentRoute].nextRouteId;
    const featuredPool: RunnerRouteId[] = [
      'WATER_ROUTE',
      'TWO_WAY',
      'THREE_WAY',
      'UTURN_ROAD',
      'RIVER_LOG',
      'YELLOW_BRICK',
      'SUNLIT_TRAIL',
      'TRAIN_ROUTE',
      'WATER_BRIDGE',
      'OCEAN',
      'TUNNEL',
      'FOREST',
      'DESERT_CANYON',
      'ICE_GLACIER',
      'VOLCANO_LAVA',
      'MOUNTAIN',
      'JUNGLE',
    ];

    const pickDistinct = (exclude: RunnerRouteId[]): RunnerRouteId => {
      for (let attempt = 0; attempt < featuredPool.length; attempt++) {
        const candidate = featuredPool[this.junctionPickCursor % featuredPool.length];
        this.junctionPickCursor++;
        if (!exclude.includes(candidate)) {
          return candidate;
        }
      }
      return RUNNER_ROUTE_ORDER.find((r) => !exclude.includes(r)) ?? 'WATER_ROUTE';
    };

    const cycleSlot = this.junctionCycleCount % 3;
    this.junctionCycleCount++;
    const maxTime = 5.0;

    // Slot 0: 2-Way Fork (matches uploaded Picture 1: 01 Red LEFT | 02 Green RIGHT) + U-Turn option
    if (cycleSlot === 0) {
      const leftId =
        currentRoute !== 'WATER_ROUTE' && this.junctionCycleCount <= 2
          ? 'WATER_ROUTE'
          : pickDistinct([currentRoute]);
      const rightId = pickDistinct([currentRoute, leftId]);
      const uTurnTarget = this.previousRouteId !== currentRoute ? this.previousRouteId : 'UTURN_ROAD';
      return {
        active: true,
        junctionType: 'TWO_WAY',
        chosenDirection: null,
        timeRemaining: maxTime,
        maxTime,
        options: [
          {
            direction: 'LEFT',
            routeId: leftId,
            routeName: RUNNER_ROUTE_META[leftId].routeName,
            keyHint: '1',
            badge: '01',
            badgeColor: 'RED',
          },
          {
            direction: 'RIGHT',
            routeId: rightId,
            routeName: RUNNER_ROUTE_META[rightId].routeName,
            keyHint: '2',
            badge: '02',
            badgeColor: 'GREEN',
          },
          {
            direction: 'UTURN',
            routeId: uTurnTarget,
            routeName: RUNNER_ROUTE_META[uTurnTarget].routeName,
            keyHint: 'U',
            badge: '↺',
            badgeColor: 'AMBER',
          },
        ],
      };
    }

    // Slot 1: 3-Way Fork (matches uploaded Picture 2: 01 Red LEFT | 02 Orange STRAIGHT | 03 Green RIGHT) + U-Turn option
    if (cycleSlot === 1) {
      const leftId = pickDistinct([currentRoute, straightId]);
      const rightId = pickDistinct([currentRoute, straightId, leftId]);
      const uTurnTarget = 'UTURN_ROAD';
      return {
        active: true,
        junctionType: 'THREE_WAY',
        chosenDirection: null,
        timeRemaining: maxTime,
        maxTime,
        options: [
          {
            direction: 'LEFT',
            routeId: leftId,
            routeName: RUNNER_ROUTE_META[leftId].routeName,
            keyHint: '1',
            badge: '01',
            badgeColor: 'RED',
          },
          {
            direction: 'STRAIGHT',
            routeId: straightId,
            routeName: RUNNER_ROUTE_META[straightId].routeName,
            keyHint: '2',
            badge: '02',
            badgeColor: 'ORANGE',
          },
          {
            direction: 'RIGHT',
            routeId: rightId,
            routeName: RUNNER_ROUTE_META[rightId].routeName,
            keyHint: '3',
            badge: '03',
            badgeColor: 'GREEN',
          },
          {
            direction: 'UTURN',
            routeId: uTurnTarget,
            routeName: RUNNER_ROUTE_META[uTurnTarget].routeName,
            keyHint: 'U',
            badge: '↺',
            badgeColor: 'AMBER',
          },
        ],
      };
    }

    // Slot 2: Featured U-Turn + 2-Way choice so U-Turn & Water Route repeat often
    const uTurnTarget = currentRoute === 'WATER_ROUTE' ? 'TWO_WAY' : 'WATER_ROUTE';
    const leftId = pickDistinct([currentRoute, uTurnTarget]);
    const rightId = pickDistinct([currentRoute, uTurnTarget, leftId]);
    return {
      active: true,
      junctionType: 'UTURN',
      chosenDirection: null,
      timeRemaining: maxTime,
      maxTime,
      options: [
        {
          direction: 'LEFT',
          routeId: leftId,
          routeName: RUNNER_ROUTE_META[leftId].routeName,
          keyHint: '1',
          badge: '01',
          badgeColor: 'RED',
        },
        {
          direction: 'RIGHT',
          routeId: rightId,
          routeName: RUNNER_ROUTE_META[rightId].routeName,
          keyHint: '2',
          badge: '02',
          badgeColor: 'GREEN',
        },
        {
          direction: 'UTURN',
          routeId: uTurnTarget,
          routeName: RUNNER_ROUTE_META[uTurnTarget].routeName,
          keyHint: 'U',
          badge: '↺',
          badgeColor: 'AMBER',
        },
      ],
    };
  }

  public chooseJunctionDirection(dir: JunctionDirection, allowOverride: boolean = true) {
    if (this.gameState !== 'PLAYING' || this.lockSelectedRoute) return;
    if (!this.activeJunction || !this.activeJunction.active) return;
    if (!allowOverride && this.activeJunction.chosenDirection !== null) return;

    const chosen = this.activeJunction.options.find((opt) => opt.direction === dir);
    if (!chosen) return;

    this.activeJunction = {
      ...this.activeJunction,
      chosenDirection: dir,
    };
    this.queuedNextRouteId = chosen.routeId;

    // Physically guide the runner toward the chosen branch side (or trigger smooth 180° U-Turn swoosh!)
    if (dir === 'LEFT') {
      this.playerLane = -1;
      this.targetX = laneToWorldX(-1);
    } else if (dir === 'STRAIGHT') {
      this.playerLane = 0;
      this.targetX = laneToWorldX(0);
    } else if (dir === 'RIGHT') {
      this.playerLane = 1;
      this.targetX = laneToWorldX(1);
    } else if (dir === 'UTURN') {
      this.uTurnAnimTimer = 0.68;
      this.invulnerableTimer = Math.max(this.invulnerableTimer, 1.0);
      this.playerLane = 0;
      this.targetX = 0;
    }

    // Smoothly align upcoming next-route segments (never touching current route under the player, zero position reset)
    const activeRoute = this.currentRouteId;
    let firstNextIdx = -1;
    const sorted = this.segments
      .map((seg, arrIdx) => ({ seg, arrIdx }))
      .sort((a, b) => a.seg.segmentZ - b.seg.segmentZ);

    for (let k = 0; k < sorted.length; k++) {
      const { seg } = sorted[k];
      if (seg.segmentZ > this.playerZ + this.segmentLength * 0.68 && seg.routeId !== activeRoute) {
        firstNextIdx = k;
        break;
      }
    }

    if (firstNextIdx >= 0) {
      let branchRoute = chosen.routeId;
      let branchVariant = 0;
      for (let k = firstNextIdx; k < sorted.length; k++) {
        const entry = sorted[k];
        const oldSeg = entry.seg;
        const zPos = oldSeg.segmentZ;
        this.clearSegmentDynamicItems(oldSeg);
        this.runnerWorldGroup.remove(oldSeg.group);

        const replacement = this.findAvailableSegment(branchRoute, branchVariant);
        this.clearSegmentDynamicItems(replacement);
        replacement.segmentZ = zPos;
        replacement.group.position.z = zPos;
        this.populateSegment(replacement, this.nextSpawnSegIndex + k);
        this.runnerWorldGroup.add(replacement.group);
        this.segments[entry.arrIdx] = replacement;

        branchVariant++;
        if (branchVariant >= SEGMENTS_PER_ROUTE) {
          branchVariant = 0;
          branchRoute = RUNNER_ROUTE_META[branchRoute].nextRouteId;
        }
      }
      this.spawnRouteId = branchRoute;
      this.spawnVariant = branchVariant;
      this.queuedNextRouteId = null;
    }

    this.routeBannerMessage =
      dir === 'UTURN'
        ? `↺ U-TURN TO ${chosen.routeName.toUpperCase()}!`
        : `TAKING ${dir}: ${chosen.routeName.toUpperCase()}`;
    this.routeBannerTimer = 2.2;
    SoundEffects.playPowerUp();
    this.syncRouteProgression(0, true);
  }

  private getOrCreateLockedSegments(routeId: RunnerRouteId): TrackSegmentInstance[] {
    let pool = this.lockedRoutePool.get(routeId);
    if (pool) return pool;

    pool = [];
    // Reuse the existing 2 segments from runnerSegmentPool so we minimize allocations
    for (const seg of this.runnerSegmentPool) {
      if (seg.routeId === routeId) {
        pool.push(seg);
      }
    }
    // Build additional instances only up to totalSegments so Three.js never double-parents a Group
    let variant = 0;
    while (pool.length < this.totalSegments + 1) {
      pool.push(
        buildTrackSegment(900 + pool.length, this.segmentLength, {
          routeId,
          variantIndex: variant % SEGMENTS_PER_ROUTE,
        })
      );
      variant++;
    }
    this.lockedRoutePool.set(routeId, pool);
    return pool;
  }

  private findAvailableSegment(routeId: RunnerRouteId, variantIndex: number): TrackSegmentInstance {
    // 1. Exact (routeId, variantIndex) currently unused in runnerSegmentPool
    for (let i = 0; i < this.runnerSegmentPool.length; i++) {
      const s = this.runnerSegmentPool[i];
      if (s.routeId === routeId && s.variantIndex === variantIndex && !this.segments.includes(s)) {
        return s;
      }
    }

    // 2. Any unused variant of the requested route in runnerSegmentPool
    for (let i = 0; i < this.runnerSegmentPool.length; i++) {
      const s = this.runnerSegmentPool[i];
      if (s.routeId === routeId && !this.segments.includes(s)) {
        return s;
      }
    }

    // 3. In auto-rotate mode, NEVER allocate new track segments mid-run (prevents stutter/GC spikes).
    // Pick the next unused route segment from runnerSegmentPool so all 16 routes keep flowing smoothly.
    if (!this.lockSelectedRoute) {
      let nextRoute = RUNNER_ROUTE_META[routeId].nextRouteId;
      for (let step = 0; step < RUNNER_ROUTE_ORDER.length; step++) {
        for (let i = 0; i < this.runnerSegmentPool.length; i++) {
          const s = this.runnerSegmentPool[i];
          if (s.routeId === nextRoute && !this.segments.includes(s)) {
            return s;
          }
        }
        nextRoute = RUNNER_ROUTE_META[nextRoute].nextRouteId;
      }
      const anyFree = this.runnerSegmentPool.find((s) => !this.segments.includes(s));
      if (anyFree) return anyFree;
      return this.runnerSegmentPool[0];
    }

    const lockedPool = this.getOrCreateLockedSegments(routeId);
    const matchingVariant = lockedPool.find(
      (s) => s.variantIndex === variantIndex && !this.segments.includes(s)
    );
    if (matchingVariant) return matchingVariant;

    const anyFree = lockedPool.find((s) => !this.segments.includes(s));
    return anyFree ?? lockedPool[variantIndex % lockedPool.length];
  }

  private acquireSegmentForSpawn(segIndex: number): TrackSegmentInstance {
    if (this.lockSelectedRoute && this.selectedStartRoute) {
      const lockedPool = this.getOrCreateLockedSegments(this.selectedStartRoute);
      const preferred = lockedPool[segIndex % lockedPool.length];
      if (!this.segments.includes(preferred)) {
        return preferred;
      }
      for (const candidate of lockedPool) {
        if (!this.segments.includes(candidate)) {
          return candidate;
        }
      }
      return preferred;
    }

    if (this.spawnVariant === 0 && this.queuedNextRouteId) {
      this.spawnRouteId = this.queuedNextRouteId;
      this.queuedNextRouteId = null;
    }

    const chosenSeg = this.findAvailableSegment(this.spawnRouteId, this.spawnVariant);
    this.spawnVariant++;
    if (this.spawnVariant >= SEGMENTS_PER_ROUTE) {
      this.spawnVariant = 0;
      this.spawnRouteId = this.queuedNextRouteId ?? RUNNER_ROUTE_META[this.spawnRouteId].nextRouteId;
      this.queuedNextRouteId = null;
    }
    return chosenSeg;
  }

  private initTrack() {
    this.furthestZ = 0;
    this.nextSpawnSegIndex = 0;
    const initialRoute: RunnerRouteId = this.selectedStartRoute ?? 'JUNGLE';
    const initialMeta = RUNNER_ROUTE_META[initialRoute];
    this.currentRouteId = initialRoute;
    this.spawnRouteId = initialRoute;
    this.spawnVariant = 0;
    this.queuedNextRouteId = null;
    this.activeJunction = null;
    this.junctionTriggeredRouteKey = '';
    this.junctionCycleCount = 0;
    this.previousRouteId = initialRoute;
    this.isSwimming = initialRoute === 'WATER_ROUTE';
    this.swimSplashTimer = 0;
    this.uTurnAnimTimer = 0;
    this.routeBannerMessage = this.lockSelectedRoute
      ? `${initialMeta.routeName.toUpperCase()} (LOCKED)`
      : `ENTERING ${initialMeta.routeName.toUpperCase()}`;
    this.routeBannerTimer = 2.4;
    this.camLookY = 1.4;

    if (this.runnerSegmentPool.length === 0) {
      for (let i = 0; i < RUNNER_CYCLE_LENGTH; i++) {
        this.runnerSegmentPool.push(buildTrackSegment(i, this.segmentLength));
      }
    }

    for (const seg of this.segments) {
      this.clearSegmentDynamicItems(seg);
      this.runnerWorldGroup.remove(seg.group);
    }
    this.segments = [];

    for (let i = 0; i < this.totalSegments; i++) {
      const seg = this.acquireSegmentForSpawn(i);
      this.clearSegmentDynamicItems(seg);
      seg.segmentZ = this.furthestZ;
      seg.group.position.z = this.furthestZ;
      this.runnerWorldGroup.add(seg.group);
      this.segments.push(seg);

      if (i >= 2) {
        this.populateSegment(seg, i);
      }

      this.furthestZ += this.segmentLength;
      this.nextSpawnSegIndex = i + 1;
    }

    this.syncRouteProgression(0, true);
  }

  private getTrackGroundYAt(worldZ: number): number {
    for (let i = 0; i < this.segments.length; i++) {
      const seg = this.segments[i];
      const localZ = worldZ - seg.segmentZ;
      if (Math.abs(localZ) <= this.segmentLength * 0.52) {
        return seg.getDeckY(localZ);
      }
    }
    return 0;
  }

  private getTrackPitchAt(worldZ: number): number {
    for (let i = 0; i < this.segments.length; i++) {
      const seg = this.segments[i];
      const localZ = worldZ - seg.segmentZ;
      if (Math.abs(localZ) <= this.segmentLength * 0.52) {
        return seg.getDeckPitch(localZ);
      }
    }
    return 0;
  }

  private syncRouteProgression(dt: number, force: boolean = false) {
    if (this.routeBannerTimer > 0) {
      this.routeBannerTimer -= dt;
      if (this.routeBannerTimer <= 0) {
        this.routeBannerMessage = null;
        force = true;
      }
    }

    let activeSeg: TrackSegmentInstance | null = null;
    for (let i = 0; i < this.segments.length; i++) {
      const seg = this.segments[i];
      if (Math.abs(this.playerZ - seg.segmentZ) <= this.segmentLength * 0.52) {
        activeSeg = seg;
        break;
      }
    }
    if (!activeSeg) return;

    if (this.activeJunction && this.activeJunction.active) {
      if (this.lockSelectedRoute) {
        this.activeJunction = null;
        force = true;
      } else {
        const nextTime = Math.max(0, this.activeJunction.timeRemaining - dt);
        this.activeJunction.timeRemaining = nextTime;
        this.activeJunction.active = nextTime > 0;
        if (nextTime <= 0) {
          force = true;
        }
      }
    }

    if (activeSeg.routeId !== this.currentRouteId) {
      this.previousRouteId = this.currentRouteId;
      this.currentRouteId = activeSeg.routeId;
      const meta = RUNNER_ROUTE_META[this.currentRouteId];
      this.routeBannerMessage =
        this.currentRouteId === 'WATER_ROUTE'
          ? 'SWIMMING WATER ROUTE! SLIDE TO DIVE'
          : this.currentRouteId === 'UTURN_ROAD'
          ? '↺ U-TURN LOOP ROAD AHEAD!'
          : this.currentRouteId === 'TWO_WAY'
          ? '01 LEFT  |  02 RIGHT FORK!'
          : this.currentRouteId === 'THREE_WAY'
          ? '01 LEFT | 02 STRAIGHT | 03 RIGHT!'
          : this.currentRouteId === 'WATER_BRIDGE'
          ? 'CROSSING WATER BRIDGE'
          : this.currentRouteId === 'TRAIN_ROUTE'
          ? 'WATCH FOR TRAINS!'
          : `ENTERING ${meta.routeName.toUpperCase()}`;
      this.routeBannerTimer = 2.6;
      if (this.currentRouteId === 'TRAIN_ROUTE') {
        SoundEffects.playTrainHorn();
      } else if (this.currentRouteId === 'WATER_ROUTE') {
        SoundEffects.playFootstep('WATER');
      }
      force = true;
    }

    // Trigger repeating 2-Way / 3-Way / U-Turn road choice offers in every route
    const routeKey = `${activeSeg.routeId}_${Math.round(activeSeg.segmentZ)}`;
    if (
      !this.lockSelectedRoute &&
      this.gameState === 'PLAYING' &&
      activeSeg.variantIndex === 0 &&
      routeKey !== this.junctionTriggeredRouteKey
    ) {
      this.junctionTriggeredRouteKey = routeKey;
      this.activeJunction = this.buildJunctionOffer(activeSeg.routeId);
      force = true;
    }

    this.routeSyncAccumulator += dt;
    if (force || this.routeSyncAccumulator >= 0.14) {
      this.routeSyncAccumulator = 0;
      const localNorm = THREE.MathUtils.clamp(
        (this.playerZ - activeSeg.segmentZ + this.segmentLength * 0.5) / this.segmentLength,
        0,
        1
      );
      const progress = THREE.MathUtils.clamp(
        (activeSeg.variantIndex + localNorm) / SEGMENTS_PER_ROUTE,
        0,
        1
      );
      const meta = RUNNER_ROUTE_META[activeSeg.routeId];
      let nextSegAhead: TrackSegmentInstance | null = null;
      const aheadMinZ = this.playerZ + this.segmentLength * 0.5;
      for (let i = 0; i < this.segments.length; i++) {
        const s = this.segments[i];
        if (s.segmentZ > aheadMinZ && s.routeId !== activeSeg.routeId) {
          if (!nextSegAhead || s.segmentZ < nextSegAhead.segmentZ) {
            nextSegAhead = s;
          }
        }
      }
      const chosenOpt = this.activeJunction?.chosenDirection
        ? this.activeJunction.options.find((o) => o.direction === this.activeJunction?.chosenDirection)
        : null;
      const nextRouteName = this.lockSelectedRoute
        ? 'Looping Route'
        : chosenOpt?.routeName ??
          (nextSegAhead ? RUNNER_ROUTE_META[nextSegAhead.routeId].routeName : meta.nextRouteName);
      this.callbacks.onRouteChange?.({
        routeId: activeSeg.routeId,
        routeName: meta.routeName,
        nextRouteName,
        progress,
        bannerMessage: this.routeBannerMessage,
        isSwimming: this.isSwimming,
        junction: this.activeJunction ? { ...this.activeJunction } : null,
      });
    }
  }

  private pickRouteObstacleType(routeId: RunnerRouteId, allowGap: boolean): ObstacleType {
    const r = Math.random();
    if (routeId === 'WATER_ROUTE') {
      if (r < 0.34) return 'HURDLE_LOW';
      if (allowGap && r < 0.6) return 'GAP_LANE';
      if (r < 0.82) return 'ARCH_HIGH';
      return 'TOTEM_LANE';
    }
    if (routeId === 'TUNNEL') {
      if (r < 0.38) return 'ARCH_HIGH';
      if (r < 0.68) return 'HURDLE_LOW';
      if (r < 0.85) return 'TOTEM_LANE';
      return 'BOULDER_LANE';
    }
    if (routeId === 'TWO_WAY' || routeId === 'THREE_WAY' || routeId === 'UTURN_ROAD') {
      if (r < 0.36) return 'HURDLE_LOW';
      if (r < 0.68) return 'ARCH_HIGH';
      return 'BOULDER_LANE';
    }
    if (routeId === 'TRAIN_ROUTE') {
      if (r < 0.55) return 'MOVING_TRAIN';
      if (r < 0.8) return 'HURDLE_LOW';
      return 'ARCH_HIGH';
    }
    if (routeId === 'WATER_BRIDGE') {
      if (allowGap && r < 0.36) return 'GAP_LANE';
      if (r < 0.62) return 'HURDLE_LOW';
      if (r < 0.84) return 'ARCH_HIGH';
      return 'TOTEM_LANE';
    }
    if (routeId === 'MOUNTAIN') {
      if (allowGap && r < 0.28) return 'GAP_LANE';
      if (r < 0.56) return 'BOULDER_LANE';
      if (r < 0.8) return 'HURDLE_LOW';
      return 'ARCH_HIGH';
    }
    if (routeId === 'OCEAN') {
      if (allowGap && r < 0.28) return 'GAP_LANE';
      if (r < 0.58) return 'HURDLE_LOW';
      if (r < 0.82) return 'ARCH_HIGH';
      return 'BOULDER_LANE';
    }
    if (routeId === 'FOREST') {
      if (r < 0.34) return 'HURDLE_LOW';
      if (r < 0.64) return 'ARCH_HIGH';
      if (allowGap && r < 0.8) return 'GAP_LANE';
      return Math.random() > 0.5 ? 'BOULDER_LANE' : 'TOTEM_LANE';
    }
    if (routeId === 'DESERT_CANYON') {
      if (r < 0.34) return 'BOULDER_LANE';
      if (r < 0.62) return 'HURDLE_LOW';
      if (allowGap && r < 0.8) return 'GAP_LANE';
      return 'ARCH_HIGH';
    }
    if (routeId === 'ICE_GLACIER') {
      if (allowGap && r < 0.3) return 'GAP_LANE';
      if (r < 0.58) return 'HURDLE_LOW';
      if (r < 0.82) return 'ARCH_HIGH';
      return 'TOTEM_LANE';
    }
    if (routeId === 'VOLCANO_LAVA') {
      if (allowGap && r < 0.34) return 'GAP_LANE';
      if (r < 0.62) return 'HURDLE_LOW';
      if (r < 0.84) return 'BOULDER_LANE';
      return 'ARCH_HIGH';
    }
    if (routeId === 'RIVER_LOG') {
      if (r < 0.38) return 'HURDLE_LOW';
      if (allowGap && r < 0.66) return 'GAP_LANE';
      return 'ARCH_HIGH';
    }
    if (routeId === 'YELLOW_BRICK') {
      if (r < 0.36) return 'HURDLE_LOW';
      if (r < 0.68) return 'ARCH_HIGH';
      return 'BOULDER_LANE';
    }
    if (routeId === 'SUNLIT_TRAIL') {
      if (r < 0.44) return 'HURDLE_LOW';
      if (r < 0.72) return 'ARCH_HIGH';
      return 'BOULDER_LANE';
    }
    // JUNGLE
    if (r < 0.32) return 'HURDLE_LOW';
    if (r < 0.62) return 'ARCH_HIGH';
    if (r < 0.82) return 'TOTEM_LANE';
    return 'BOULDER_LANE';
  }

  private populateSegment(seg: TrackSegmentInstance, segIndex: number) {
    const pattern = Math.random();
    const lanes: Array<-1 | 0 | 1> = [-1, 0, 1];
    let safePickupLane: -1 | 0 | 1 = 0;

    const alignObstacleToSlope = (obsGroup: THREE.Group, type: ObstacleType, localZ: number) => {
      obsGroup.position.y = seg.getDeckY(localZ);
      if (type === 'GAP_LANE' || type === 'HURDLE_LOW' || type === 'ARCH_HIGH' || type === 'JET_PAD') {
        obsGroup.rotation.x = seg.getDeckPitch(localZ);
      }
    };

    // Dedicated TRAIN_ROUTE Pattern: Rolling 3D Express Trains + Guaranteed Safe Track
    if (seg.routeId === 'TRAIN_ROUTE') {
      const safeLane = lanes[Math.floor(Math.random() * lanes.length)];
      safePickupLane = safeLane;
      const busyLanes = lanes.filter((l) => l !== safeLane);
      const trainLane = busyLanes[Math.floor(Math.random() * busyLanes.length)];

      const trainObs = this.acquireObstacle('MOVING_TRAIN', trainLane, 7.5, 'TRAIN_ROUTE');
      alignObstacleToSlope(trainObs.group, 'MOVING_TRAIN', 7.5);
      seg.group.add(trainObs.group);
      seg.obstacles.push(trainObs);

      // Optional secondary barrier or second train offset on the other non-safe track
      if (seg.variantIndex === 1 && busyLanes.length > 1) {
        const otherLane = busyLanes.find((l) => l !== trainLane)!;
        const secObs = this.acquireObstacle('HURDLE_LOW', otherLane, -5.0, 'TRAIN_ROUTE');
        alignObstacleToSlope(secObs.group, 'HURDLE_LOW', -5.0);
        seg.group.add(secObs.group);
        seg.obstacles.push(secObs);
      }

      for (let c = -7; c <= 7; c += 3.5) {
        const coin = this.acquireCoin(safeLane, seg.getDeckY(c) + 0.72, c);
        seg.group.add(coin.group);
        seg.coins.push(coin);
      }
    } else if (seg.routeId === 'TWO_WAY') {
      // Dedicated TWO_WAY Fork Pattern: Left vs Right channels cleanly around center median
      const sideLanes: Array<-1 | 1> = [-1, 1];
      const safeSide = sideLanes[Math.floor(Math.random() * sideLanes.length)];
      const blockedSide = (safeSide * -1) as -1 | 1;
      safePickupLane = safeSide;

      const obsType = this.pickRouteObstacleType('TWO_WAY', false);
      const obs = this.acquireObstacle(obsType, blockedSide, 2.5, 'TWO_WAY');
      alignObstacleToSlope(obs.group, obsType, 2.5);
      seg.group.add(obs.group);
      seg.obstacles.push(obs);

      const safeHurdle = this.acquireObstacle('HURDLE_LOW', safeSide, -4.5, 'TWO_WAY');
      alignObstacleToSlope(safeHurdle.group, 'HURDLE_LOW', -4.5);
      seg.group.add(safeHurdle.group);
      seg.obstacles.push(safeHurdle);

      for (let c = -6; c <= 6; c += 3) {
        const coin = this.acquireCoin(safeSide, seg.getDeckY(c) + 0.72, c);
        seg.group.add(coin.group);
        seg.coins.push(coin);
      }
    } else if (seg.routeId === 'WATER_ROUTE') {
      // Dedicated WATER_ROUTE Pattern: Features Dug Jet (JET_PAD) Launchers + Aerial Coin Arc!
      const jetLane = lanes[Math.floor(Math.random() * lanes.length)];
      const otherLanes = lanes.filter((l) => l !== jetLane);
      safePickupLane = jetLane;

      const jetPad = this.acquireObstacle('JET_PAD', jetLane, -5.0, 'WATER_ROUTE');
      alignObstacleToSlope(jetPad.group, 'JET_PAD', -5.0);
      seg.group.add(jetPad.group);
      seg.obstacles.push(jetPad);

      // Aerial coin arc rewarding the Dug Jet super-jump!
      for (let i = 0; i < 5; i++) {
        const cz = -2.0 + i * 2.8;
        const arcY = seg.getDeckY(cz) + 1.4 + Math.sin((i / 4) * Math.PI) * 3.1;
        const coin = this.acquireCoin(jetLane, arcY, cz);
        seg.group.add(coin.group);
        seg.coins.push(coin);
      }

      // Flanking water obstacles on the other lanes
      const obs1Type: ObstacleType = Math.random() > 0.45 ? 'GAP_LANE' : 'HURDLE_LOW';
      const obs1 = this.acquireObstacle(obs1Type, otherLanes[0], 1.5, 'WATER_ROUTE');
      alignObstacleToSlope(obs1.group, obs1Type, 1.5);
      seg.group.add(obs1.group);
      seg.obstacles.push(obs1);

      const obs2 = this.acquireObstacle('ARCH_HIGH', otherLanes[1], 5.5, 'WATER_ROUTE');
      alignObstacleToSlope(obs2.group, 'ARCH_HIGH', 5.5);
      seg.group.add(obs2.group);
      seg.obstacles.push(obs2);
    } else if (seg.routeId === 'THREE_WAY') {
      // Dedicated THREE_WAY Triple-Corridor Pattern: Distinct challenge per channel
      const openLane = lanes[Math.floor(Math.random() * lanes.length)];
      safePickupLane = openLane;
      const challengeLanes = lanes.filter((l) => l !== openLane);

      const obsA = this.acquireObstacle('ARCH_HIGH', challengeLanes[0], -2.0, 'THREE_WAY');
      alignObstacleToSlope(obsA.group, 'ARCH_HIGH', -2.0);
      seg.group.add(obsA.group);
      seg.obstacles.push(obsA);

      const obsB = this.acquireObstacle('HURDLE_LOW', challengeLanes[1], 4.0, 'THREE_WAY');
      alignObstacleToSlope(obsB.group, 'HURDLE_LOW', 4.0);
      seg.group.add(obsB.group);
      seg.obstacles.push(obsB);

      for (let c = -6; c <= 6; c += 3) {
        const coin = this.acquireCoin(openLane, seg.getDeckY(c) + 0.72, c);
        seg.group.add(coin.group);
        seg.coins.push(coin);
      }
    } else if (seg.routeId === 'RIVER_LOG') {
      // Reference-inspired River Log Route: Dug Jet super-jump + aerial coin trail + crocodile river vibes
      const jetLane = lanes[Math.floor(Math.random() * lanes.length)];
      const otherLanes = lanes.filter((l) => l !== jetLane);
      safePickupLane = jetLane;

      const jetPad = this.acquireObstacle('JET_PAD', jetLane, -5.0, 'RIVER_LOG');
      alignObstacleToSlope(jetPad.group, 'JET_PAD', -5.0);
      seg.group.add(jetPad.group);
      seg.obstacles.push(jetPad);

      for (let i = 0; i < 5; i++) {
        const cz = -2.0 + i * 2.8;
        const arcY = seg.getDeckY(cz) + 1.45 + Math.sin((i / 4) * Math.PI) * 3.0;
        const coin = this.acquireCoin(jetLane, arcY, cz);
        seg.group.add(coin.group);
        seg.coins.push(coin);
      }

      const logHurdle = this.acquireObstacle('HURDLE_LOW', otherLanes[0], 2.0, 'RIVER_LOG');
      alignObstacleToSlope(logHurdle.group, 'HURDLE_LOW', 2.0);
      seg.group.add(logHurdle.group);
      seg.obstacles.push(logHurdle);

      const gapObs = this.acquireObstacle('GAP_LANE', otherLanes[1], 6.0, 'RIVER_LOG');
      alignObstacleToSlope(gapObs.group, 'GAP_LANE', 6.0);
      seg.group.add(gapObs.group);
      seg.obstacles.push(gapObs);
    } else if (seg.routeId === 'SUNLIT_TRAIL' || seg.routeId === 'YELLOW_BRICK') {
      // Reference-inspired Dirt Trail & Yellow Brick Road: Curved coin trail + mossy fallen log hurdles
      const logLane = lanes[Math.floor(Math.random() * lanes.length)];
      const openLanes = lanes.filter((l) => l !== logLane);
      const curveStartLane = openLanes[0];
      safePickupLane = curveStartLane;

      const logObs = this.acquireObstacle('HURDLE_LOW', logLane, 2.5, seg.routeId);
      alignObstacleToSlope(logObs.group, 'HURDLE_LOW', 2.5);
      seg.group.add(logObs.group);
      seg.obstacles.push(logObs);

      const secObs = this.acquireObstacle(
        seg.routeId === 'YELLOW_BRICK' ? 'ARCH_HIGH' : 'BOULDER_LANE',
        openLanes[1],
        -4.5,
        seg.routeId
      );
      alignObstacleToSlope(
        secObs.group,
        seg.routeId === 'YELLOW_BRICK' ? 'ARCH_HIGH' : 'BOULDER_LANE',
        -4.5
      );
      seg.group.add(secObs.group);
      seg.obstacles.push(secObs);

      // Sweeping S-curve coin ribbon guiding the runner cleanly past obstacles
      const startX = laneToWorldX(curveStartLane);
      const endX = laneToWorldX(0);
      for (let i = 0; i < 6; i++) {
        const t = i / 5;
        const cz = -7.5 + i * 3.0;
        const coin = this.acquireCoin(curveStartLane, seg.getDeckY(cz) + 0.78, cz);
        coin.group.position.x = THREE.MathUtils.lerp(startX, endX, Math.sin(t * Math.PI * 0.5));
        seg.group.add(coin.group);
        seg.coins.push(coin);
      }
    } else if (pattern < 0.48) {
      const obsType = this.pickRouteObstacleType(seg.routeId, true);
      const lane = lanes[Math.floor(Math.random() * lanes.length)];
      const obsZ = -3.0;
      const obs = this.acquireObstacle(obsType, lane, obsZ, seg.routeId);
      alignObstacleToSlope(obs.group, obsType, obsZ);
      seg.group.add(obs.group);
      seg.obstacles.push(obs);

      const openLanes = lanes.filter((l) => l !== lane);
      const coinLane = openLanes[0];
      const altLane = openLanes[openLanes.length - 1];
      for (let c = -6; c <= 6; c += 3) {
        const coin = this.acquireCoin(coinLane, seg.getDeckY(c) + 0.72, c);
        seg.group.add(coin.group);
        seg.coins.push(coin);
      }

      // Secondary well-spaced challenge further down segment as speed builds
      let hasSecondary = false;
      if (segIndex >= 4 && Math.random() > 0.35) {
        hasSecondary = true;
        const secType: ObstacleType =
          Math.random() > 0.5 ? 'HURDLE_LOW' : 'ARCH_HIGH';
        const secZ = 7.0;
        const secObs = this.acquireObstacle(secType, altLane, secZ, seg.routeId);
        alignObstacleToSlope(secObs.group, secType, secZ);
        seg.group.add(secObs.group);
        seg.obstacles.push(secObs);
      }
      safePickupLane = hasSecondary ? coinLane : altLane;
    } else if (pattern < 0.8) {
      const obsType = this.pickRouteObstacleType(seg.routeId, true);
      const blockedLane = lanes[Math.floor(Math.random() * lanes.length)];
      const obs = this.acquireObstacle(obsType, blockedLane, 0, seg.routeId);
      alignObstacleToSlope(obs.group, obsType, 0);
      seg.group.add(obs.group);
      seg.obstacles.push(obs);

      const safeLanes = lanes.filter((l) => l !== blockedLane);
      const chosenLane = safeLanes[Math.floor(Math.random() * safeLanes.length)];
      safePickupLane = chosenLane;
      for (let c = -6; c <= 6; c += 3) {
        const coin = this.acquireCoin(chosenLane, seg.getDeckY(c) + 0.72, c);
        seg.group.add(coin.group);
        seg.coins.push(coin);
      }
    } else {
      const safeLane = lanes[Math.floor(Math.random() * lanes.length)];
      safePickupLane = safeLane;
      const blockedLanes = lanes.filter((l) => l !== safeLane);
      blockedLanes.forEach((bLane) => {
        const blockerType: ObstacleType =
          seg.routeId === 'MOUNTAIN'
            ? 'BOULDER_LANE'
            : seg.routeId === 'WATER_BRIDGE'
            ? 'GAP_LANE'
            : 'TOTEM_LANE';
        const obs = this.acquireObstacle(blockerType, bLane, 0, seg.routeId);
        alignObstacleToSlope(obs.group, blockerType, 0);
        seg.group.add(obs.group);
        seg.obstacles.push(obs);
      });

      for (let c = -6; c <= 6; c += 3) {
        const coin = this.acquireCoin(safeLane, seg.getDeckY(c) + 0.72, c);
        seg.group.add(coin.group);
        seg.coins.push(coin);
      }
    }

    if (segIndex % 3 === 2) {
      const pTypes: PowerUpType[] = ['SHIELD', 'MAGNET', 'SPEED_BOOST'];
      const pType = pTypes[Math.floor(Math.random() * pTypes.length)];
      const pZ = 10.2;
      const pBaseY = seg.getDeckY(pZ) + 1.2;
      const pUp = this.acquirePowerUp(pType, safePickupLane, pZ, pBaseY);
      seg.group.add(pUp.group);
      seg.powerUp = pUp;
    }
  }

  private initPlayer() {
    this.playerInstance = buildCharacterModel(this.activeCharDef);
    this.scene.add(this.playerInstance.group);

    this.beastInstance = buildBeastModel();
    this.runnerWorldGroup.add(this.beastInstance.group);

    this.resetPlayerPosition();
  }

  private resetPlayerPosition() {
    this.playerLane = 0;
    this.playerX = 0;
    this.playerY = 0;
    this.playerZ = 0;
    this.prevPlayerZ = 0;
    this.targetX = 0;
    this.isJumping = false;
    this.jumpVelocity = 0;
    this.jumpBufferTimer = 0;
    this.coyoteTimer = 0;
    this.isSliding = false;
    this.slideTimer = 0;
    this.isSwimming = false;
    this.swimSplashTimer = 0;
    this.uTurnAnimTimer = 0;
    this.currentSpeed = this.baseSpeed;
    this.runDistance = 0;
    this.runCoins = 0;
    this.runScore = 0;
    this.coinStreak = 0;
    this.coinStreakTimer = 0;
    this.nextMilestoneDist = 250;
    this.activePowerUps.clear();
    this.invulnerableTimer = 0;

    // Start Beast visibly prowling behind the hero without unfair instant-death on the very first stumble
    this.isBeastChasing = false;
    this.beastChaseTimer = 0;
    this.beastOffsetZ = -4.2;
    this.beastX = 0;
    this.wallHitCount = 0;
    this.wallHitResetTimer = 0;
    this.wallHitCooldown = 0;
    this.beastBannerMessage = null;
    this.beastBannerTimer = 0;

    if (this.playerInstance) {
      this.playerInstance.group.position.set(0, 0, 0);
      this.playerInstance.group.rotation.set(0, 0, 0);
      this.playerInstance.group.visible = true;
      this.playerInstance.setShieldActive(false);
    }

    if (this.beastInstance) {
      this.beastInstance.group.position.set(0, 0, -2.5);
      this.beastInstance.group.rotation.set(0, 0, 0);
      this.beastInstance.group.visible = true;
    }

    if (this.camera) {
      this.camera.position.set(0, 3.8, -5.8);
      this.camera.lookAt(0, 1.4, 6.0);
    }

    this.syncPowerUps();
    this.syncBeastState();
    this.reportStatsIfChanged(true);
  }

  private reportStatsIfChanged(force: boolean = false) {
    const roundedSpeed = Math.round(this.currentSpeed);
    if (
      force ||
      this.runDistance !== this.lastReportedStats.distance ||
      this.runScore !== this.lastReportedStats.score ||
      this.runCoins !== this.lastReportedStats.coins ||
      roundedSpeed !== this.lastReportedStats.speed
    ) {
      this.lastReportedStats = {
        distance: this.runDistance,
        score: this.runScore,
        coins: this.runCoins,
        speed: roundedSpeed,
      };
      this.callbacks.onStatsUpdate(this.lastReportedStats);
    }
  }

  // -------------------------------------------------------------
  // Dynamic Time-of-Day Sky Controls (Shared Across All Modes)
  // -------------------------------------------------------------
  public setTimeOfDayPreset(preset: TimeOfDayPreset) {
    this.skySystem.setTimeOfDayPreset(preset);
    this.callbacks.onTimeOfDayChange?.(
      this.skySystem.timeOfDayLabel,
      this.skySystem.getTimeOfDayPreset(),
      this.skySystem.isNight
    );
    if (this.gameState === 'EXPLORING') {
      this.syncExploreState();
    }
  }

  public cycleTimeOfDayPreset(): TimeOfDayPreset {
    const next = this.skySystem.cyclePreset();
    this.callbacks.onTimeOfDayChange?.(this.skySystem.timeOfDayLabel, next, this.skySystem.isNight);
    if (this.gameState === 'EXPLORING') {
      this.syncExploreState();
    }
    return next;
  }

  public setWeatherPreset(preset: WeatherType) {
    this.skySystem.setWeatherPreset(preset);
    this.callbacks.onWeatherChange?.(
      this.skySystem.weatherLabel,
      this.skySystem.getWeatherPreset(),
      this.skySystem.isRaining
    );
    if (this.gameState === 'EXPLORING') {
      this.syncExploreState();
    }
  }

  public cycleWeatherPreset(): WeatherType {
    const next = this.skySystem.cycleWeatherPreset();
    this.callbacks.onWeatherChange?.(this.skySystem.weatherLabel, next, this.skySystem.isRaining);
    if (this.gameState === 'EXPLORING') {
      this.syncExploreState();
    }
    return next;
  }

  // -------------------------------------------------------------
  // Public Controls: Endless Runner Mode
  // -------------------------------------------------------------
  public moveLeft() {
    if (this.gameState !== 'PLAYING') return;
    if (this.playerLane > -1) {
      this.playerLane = (this.playerLane - 1) as -1 | 0 | 1;
      this.targetX = laneToWorldX(this.playerLane);
    } else {
      this.handleSideWallHit('LEFT');
    }
  }

  public moveRight() {
    if (this.gameState !== 'PLAYING') return;
    if (this.playerLane < 1) {
      this.playerLane = (this.playerLane + 1) as -1 | 0 | 1;
      this.targetX = laneToWorldX(this.playerLane);
    } else {
      this.handleSideWallHit('RIGHT');
    }
  }

  private handleSideWallHit(side: 'LEFT' | 'RIGHT') {
    if (this.wallHitCooldown > 0) return;
    this.wallHitCooldown = 0.28;
    // Soft cushion nudge on outer boundary so frantic mobile swiping never causes an unfair wall-death
    this.playerX = THREE.MathUtils.clamp(
      this.playerX + (side === 'LEFT' ? 0.28 : -0.28),
      -2.85,
      2.85
    );
    this.cameraShakeTimer = 0.08;
    SoundEffects.playFootstep('STONE');
  }

  private setBeastBanner(msg: string, durationSec: number = 3.0) {
    this.beastBannerMessage = msg;
    this.beastBannerTimer = durationSec;
  }

  private syncBeastState() {
    const proximity = Math.max(0, Math.min(1, 1 - (Math.abs(this.beastOffsetZ) - 1.8) / 10.0));
    this.callbacks.onBeastUpdate?.({
      isChasing: this.isBeastChasing,
      proximity: this.isBeastChasing ? Math.max(0.45, proximity) : proximity,
      wallHits: Math.min(2, this.wallHitCount),
      statusMessage: this.beastBannerMessage,
    });
  }

  public jump() {
    if (this.gameState === 'EXPLORING') {
      this.exploreJump();
      return;
    }
    if (this.gameState !== 'PLAYING') return;
    if (!this.isJumping || this.coyoteTimer > 0) {
      this.isJumping = true;
      this.coyoteTimer = 0;
      this.jumpVelocity = this.jumpForce;
      this.jumpBufferTimer = 0;
      this.isSliding = false;
      SoundEffects.playJump();
    } else {
      // Buffer jump input for 0.16s so pressing jump right before landing fires seamlessly
      this.jumpBufferTimer = 0.16;
    }
  }

  public slide() {
    if (this.gameState !== 'PLAYING') return;
    if (this.isJumping) {
      this.jumpVelocity = -14.0;
    }
    this.isSliding = true;
    this.slideTimer = this.slideDuration;
    SoundEffects.playSlide();
  }

  // -------------------------------------------------------------
  // Public Controls: Open-World Free Exploration Mode
  // -------------------------------------------------------------
  public startExploreMode() {
    this.clearCountdownTimer();
    this.runnerWorldGroup.visible = false;
    this.exploreWorldGroup.visible = true;
    this.battleWorld.group.visible = true;
    this.battleWorld.resetForSession();

    this.isBattleDying = false;
    this.battleDeathTimer = 0;
    this.battleDeathKiller = null;
    this.exploreCoinsCollected = 0;
    this.exploreSprintToggle = false;
    this.resetExploreInput();

    // Respawn all Open-World collectible coins cleanly when starting a new Battle World session
    for (let i = 0; i < this.openWorld.coins.length; i++) {
      const coin = this.openWorld.coins[i];
      if (coin.collected) {
        coin.collected = false;
        this.openWorld.group.add(coin.group);
      }
    }

    this.playerX = this.openWorld.spawnPoint.x;
    this.playerY = this.openWorld.spawnPoint.y;
    this.playerZ = this.openWorld.spawnPoint.z;
    this.exploreVelX = 0;
    this.exploreVelZ = 0;
    this.exploreVelY = 0;
    this.exploreIsGrounded = true;
    this.exploreLandingTimer = 0;
    this.exploreCharYaw = 0;
    this.exploreCamYaw = 0;
    this.exploreCamPitch = 0.24;
    this.exploreSurfaceType = 'ROAD';
    this.lastExploreLocation = 'Sunstone Coastal Village';
    this.exploreFeedback = 'Battle World Expanded! Cross bridges, tunnel & railway to explore 5 connected maps!';
    this.exploreFeedbackTimer = 4.6;

    if (this.playerInstance) {
      this.playerInstance.setDead(false);
      this.playerInstance.group.position.set(this.playerX, this.playerY, this.playerZ);
      this.playerInstance.group.rotation.set(0, this.exploreCharYaw, 0);
      this.playerInstance.setShieldActive(false);
      this.playerInstance.setCombatGearVisible(true);
    }

    this.clock.getDelta();
    this.setGameState('EXPLORING');
    SoundEffects.startJungleAmbient();
    this.syncExploreState();
  }

  public setExploreInput(
    key: 'forward' | 'backward' | 'left' | 'right' | 'sprint' | 'camLeft' | 'camRight',
    pressed: boolean
  ) {
    this.exploreInput[key] = pressed;
  }

  public resetExploreInput() {
    this.exploreInput.forward = false;
    this.exploreInput.backward = false;
    this.exploreInput.left = false;
    this.exploreInput.right = false;
    this.exploreInput.sprint = false;
    this.exploreInput.camLeft = false;
    this.exploreInput.camRight = false;
    this.setExploreBlocking(false);
  }

  public toggleExploreSprint() {
    this.exploreSprintToggle = !this.exploreSprintToggle;
    this.syncExploreState();
  }

  public setExploreSprintMode(sprinting: boolean) {
    this.exploreSprintToggle = sprinting;
    if (!sprinting) {
      this.exploreInput.sprint = false;
    }
    this.syncExploreState();
  }

  public exploreJump() {
    if (this.gameState !== 'EXPLORING' || this.isBattleDying) return;
    if (this.exploreIsGrounded) {
      this.exploreIsGrounded = false;
      this.exploreVelY = 8.4;
      SoundEffects.playJump();
    }
  }

  public triggerExploreAttack(isSpecial: boolean = false) {
    if (this.gameState !== 'EXPLORING' || this.isBattleDying || !this.playerInstance) return;
    const res = this.battleWorld.performPlayerAttack(
      this.playerX,
      this.playerY,
      this.playerZ,
      this.exploreCharYaw,
      isSpecial
    );
    if (!res.triggered) {
      this.syncExploreState();
      return;
    }

    this.exploreCharYaw = res.targetYaw;
    if (res.lungeDist > 0) {
      this.exploreVelX += Math.sin(res.targetYaw) * res.lungeDist * 7.5;
      this.exploreVelZ += Math.cos(res.targetYaw) * res.lungeDist * 7.5;
    }
    this.playerInstance.setBlocking(false);
    this.playerInstance.triggerAttackAnim(res.comboStep, isSpecial);

    if (res.coinsEarned > 0) {
      this.exploreCoinsCollected += res.coinsEarned;
      this.playerInstance.triggerCoinCollect();
      this.callbacks.onExploreCoinReward?.(res.coinsEarned);
    }
    if (res.feedbackText) {
      this.exploreFeedback = res.feedbackText;
      this.exploreFeedbackTimer = 3.5;
    }
    this.syncExploreState();
  }

  public setExploreBlocking(blocking: boolean) {
    if (this.gameState !== 'EXPLORING' || this.isBattleDying) {
      this.battleWorld?.setBlocking(false);
      this.playerInstance?.setBlocking(false);
      return;
    }
    this.battleWorld.setBlocking(blocking);
    this.playerInstance?.setBlocking(this.battleWorld.getStats().isBlocking);
    this.syncExploreState();
  }

  public orbitExploreCamera(deltaX: number, deltaY: number) {
    if (this.gameState !== 'EXPLORING' || this.isBattleDying) return;
    const yawDelta = deltaX * 0.006;
    this.exploreCamYaw -= yawDelta;
    this.exploreCamPitch = Math.max(0.08, Math.min(0.82, this.exploreCamPitch + deltaY * 0.0042));

    // Align the character's facing direction with screen movement when turning (idle or running forward)
    if (!this.exploreInput.left && !this.exploreInput.right && !this.exploreInput.backward) {
      this.exploreCharYaw = this.exploreCamYaw;
      if (this.playerInstance) {
        this.playerInstance.group.rotation.y = this.exploreCharYaw;
      }
    }
  }

  public triggerExploreInteract() {
    if (this.gameState !== 'EXPLORING' || this.isBattleDying) return;
    const nearest = this.findNearestInteractable();
    if (!nearest) return;

    nearest.completed = true;
    nearest.onActivate();
    this.battleWorld.healPlayer(35);
    SoundEffects.playPowerUp();
    this.playerInstance?.triggerCoinCollect();

    if (nearest.rewardCoins > 0) {
      this.exploreCoinsCollected += nearest.rewardCoins;
      this.callbacks.onExploreCoinReward?.(nearest.rewardCoins);
    }

    this.exploreFeedback = `${nearest.feedbackText} (+35 HP Restored)`;
    this.exploreFeedbackTimer = 4.8;
    this.syncExploreState();
  }

  private findNearestInteractable() {
    let best = null;
    let bestDist = Infinity;
    for (const item of this.openWorld.interactables) {
      if (item.completed) continue;
      const d = Math.hypot(this.playerX - item.x, this.playerZ - item.z);
      if (d <= item.radius && d < bestDist) {
        best = item;
        bestDist = d;
      }
    }
    return best;
  }

  private syncExploreState() {
    const horizSpeed = Math.hypot(this.exploreVelX, this.exploreVelZ);
    const isSprinting = this.exploreInput.sprint || this.exploreSprintToggle;
    const speedMode: ExploreState['speedMode'] = !this.exploreIsGrounded
      ? 'JUMP'
      : horizSpeed < 0.35
      ? 'IDLE'
      : isSprinting && horizSpeed > 5.8
      ? 'RUN'
      : 'WALK';

    const nearest = this.findNearestInteractable();
    const completedCount = this.openWorld.interactables.filter((i) => i.completed).length;

    this.callbacks.onExploreUpdate?.({
      locationName: this.openWorld.getLocationName(this.playerX, this.playerZ, this.exploreSurfaceType),
      surfaceType: this.exploreSurfaceType,
      speedMode,
      timeOfDayLabel: this.skySystem.timeOfDayLabel,
      timeOfDayPreset: this.skySystem.getTimeOfDayPreset(),
      isNight: this.skySystem.isNight,
      weatherLabel: this.skySystem.weatherLabel,
      weatherPreset: this.skySystem.getWeatherPreset(),
      isRaining: this.skySystem.isRaining,
      nearbyPrompt: nearest ? nearest.promptLabel : null,
      interactFeedback: this.exploreFeedback,
      interactionsCompleted: completedCount,
      totalInteractions: this.openWorld.interactables.length,
      coinsCollected: this.exploreCoinsCollected,
      isSprinting,
      battle: this.battleWorld.getStats(),
    });
  }

  // -------------------------------------------------------------
  // Character, Upgrades & Mode Switching
  // -------------------------------------------------------------
  public setCharacter(charDef: CharacterDef) {
    this.activeCharDef = charDef;
    if (this.playerInstance) {
      const prevPos = this.playerInstance.group.position.clone();
      const prevRot = this.playerInstance.group.rotation.clone();
      this.scene.remove(this.playerInstance.group);
      this.playerInstance.group.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry?.dispose();
          if (Array.isArray(mesh.material)) {
            mesh.material.forEach((m) => m.dispose());
          } else {
            mesh.material?.dispose();
          }
        }
      });
      this.playerInstance = buildCharacterModel(this.activeCharDef);
      this.scene.add(this.playerInstance.group);

      if (this.gameState === 'EXPLORING') {
        this.playerInstance.group.position.copy(prevPos);
        this.playerInstance.group.rotation.copy(prevRot);
        this.playerInstance.setCombatGearVisible(true);
      } else if (this.gameState === 'PAUSED' || this.gameState === 'PLAYING' || this.gameState === 'COUNTDOWN') {
        // Keep active run state completely intact when switching characters mid-run
        this.playerInstance.group.position.copy(prevPos);
        this.playerInstance.group.rotation.copy(prevRot);
        this.playerInstance.setCombatGearVisible(false);
        this.playerInstance.setShieldActive(this.activePowerUps.has('SHIELD'));
      } else {
        this.playerInstance.setCombatGearVisible(false);
        this.resetPlayerPosition();
      }
    }
  }

  public setUpgrades(upgrades: { magnet: number; shield: number; boost: number; coinMultiplier: number }) {
    this.upgradeLevels = upgrades;
  }

  public setBestRecords(highScore: number, bestDistance: number) {
    this.bestScore = highScore;
    this.bestDistance = bestDistance;
  }

  public setSensitivity(val: number) {
    this.swipeSensitivity = val;
  }

  public setGraphicsQuality(mode: GraphicsQuality) {
    this.graphicsQuality = mode;
    if (!this.renderer || !this.dirLight) return;

    const dpr = window.devicePixelRatio || 1;
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    // Reset adaptive governor counters when user picks a quality mode explicitly
    this.lowFpsAccum = 0;
    this.scaledDownStage3 = false;

    if (this.isSoftwareGl) {
      this.currentPixelRatio = 1;
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
      this.dirLight.castShadow = false;
      this.autoDisabledShadows = true;
      return;
    }

    let targetDpr = 1.5;
    let enableShadows = true;
    let shadowSize = 1024;
    let targetAniso = 8;
    let showParticles = true;

    if (mode === 'FULL_HD') {
      targetDpr = Math.min(dpr, this.isMobileDevice ? 1.75 : 2.0);
      enableShadows = true;
      shadowSize = this.isMobileDevice ? 1024 : 2048;
      targetAniso = Math.min(16, maxAniso);
      this.qualityTier = 0;
      this.renderer.toneMappingExposure = 1.18;
      this.dirLight.shadow.radius = 2.6;
      showParticles = true;
    } else if (mode === 'BALANCED') {
      targetDpr = Math.min(dpr, 1.25);
      enableShadows = true;
      shadowSize = 512;
      targetAniso = Math.min(4, maxAniso);
      this.qualityTier = 1;
      this.renderer.toneMappingExposure = 1.14;
      this.dirLight.shadow.radius = 1.8;
      showParticles = true;
    } else if (mode === 'PERFORMANCE') {
      targetDpr = 1.0;
      enableShadows = false;
      shadowSize = 512;
      targetAniso = Math.min(2, maxAniso);
      this.qualityTier = 2;
      this.renderer.toneMappingExposure = 1.12;
      showParticles = false;
    } else {
      // AUTO: crisp hardware-aware balance with adaptive FPS safety net
      targetDpr = this.isLowEndDevice ? 1 : this.isMobileDevice ? Math.min(dpr, 1.25) : Math.min(dpr, 1.5);
      enableShadows = !this.isLowEndDevice;
      shadowSize = this.isMobileDevice ? 512 : 1024;
      targetAniso = this.isLowEndDevice ? Math.min(2, maxAniso) : this.isMobileDevice ? Math.min(4, maxAniso) : Math.min(8, maxAniso);
      this.qualityTier = this.isLowEndDevice ? 1 : 0;
      this.renderer.toneMappingExposure = 1.15;
      this.dirLight.shadow.radius = 2.2;
      showParticles = true;
    }

    this.currentPixelRatio = targetDpr;
    this.renderer.setPixelRatio(targetDpr);
    this.renderer.shadowMap.enabled = enableShadows;
    this.dirLight.castShadow = enableShadows;
    this.autoDisabledShadows = !enableShadows;

    if (this.dirLight.shadow.mapSize.width !== shadowSize || this.dirLight.shadow.mapSize.height !== shadowSize) {
      this.dirLight.shadow.mapSize.set(shadowSize, shadowSize);
      this.dirLight.shadow.map?.dispose();
      this.dirLight.shadow.map = null;
    }
    this.renderer.shadowMap.needsUpdate = true;

    setTextureMaxAnisotropy(targetAniso);
    if (this.ambientParticles) {
      this.ambientParticles.visible = showParticles;
    }
    this.hasRenderedPausedFrame = false;
  }

  public getGameState(): GameState {
    return this.gameState;
  }

  public recoverPlayerToSafeLane(safeLane: -1 | 0 | 1 = 0) {
    if (this.gameState === 'EXPLORING') {
      this.playerX = this.openWorld.spawnPoint.x;
      this.playerY = this.openWorld.spawnPoint.y;
      this.playerZ = this.openWorld.spawnPoint.z;
      this.exploreVelX = 0;
      this.exploreVelY = 0;
      this.exploreVelZ = 0;
      this.exploreIsGrounded = true;
      this.playerInstance?.group.position.set(this.playerX, this.playerY, this.playerZ);
      return;
    }

    this.playerLane = safeLane;
    this.targetX = laneToWorldX(safeLane);
    this.playerX = this.targetX;
    this.playerY = 0;
    if (Number.isNaN(this.playerZ) || !Number.isFinite(this.playerZ)) {
      this.playerZ = 0;
    }
    this.isJumping = false;
    this.jumpVelocity = 0;
    this.isSliding = false;
    this.invulnerableTimer = 2.0;
    if (this.playerInstance) {
      this.playerInstance.group.position.set(this.playerX, this.playerY, this.playerZ);
    }
  }

  private clearCountdownTimer() {
    for (const id of this.countdownTimeoutIds) {
      window.clearTimeout(id);
    }
    this.countdownTimeoutIds = [];
  }

  public startRun() {
    this.clearCountdownTimer();
    this.isBattleDying = false;
    this.battleDeathTimer = 0;
    this.battleDeathKiller = null;
    this.resetExploreInput();
    this.runnerWorldGroup.visible = true;
    this.exploreWorldGroup.visible = false;
    this.battleWorld.group.visible = false;
    this.playerInstance?.setDead(false);
    this.playerInstance?.setCombatGearVisible(false);

    this.resetPlayerPosition();
    this.initTrack();
    this.isBeastChasing = true;
    this.beastChaseTimer = this.beastChaseDuration;
    this.beastOffsetZ = -1.85;
    this.setBeastBanner('DANGEROUS BEAST ATTACK! RUN!', 3.5);
    this.syncBeastState();

    this.callbacks.onCountdownUpdate?.(3);
    this.setGameState('COUNTDOWN');
    SoundEffects.playBeastRoar();
    SoundEffects.startJungleAmbient();

    const t1 = window.setTimeout(() => {
      if (this.gameState === 'COUNTDOWN') {
        this.callbacks.onCountdownUpdate?.(2);
      }
    }, 500);

    const t2 = window.setTimeout(() => {
      if (this.gameState === 'COUNTDOWN') {
        this.callbacks.onCountdownUpdate?.(1);
      }
    }, 1000);

    const t3 = window.setTimeout(() => {
      this.countdownTimeoutIds = [];
      if (this.gameState === 'COUNTDOWN') {
        this.clock.getDelta();
        this.setGameState('PLAYING');
      }
    }, 1500);

    this.countdownTimeoutIds.push(t1, t2, t3);
  }

  public pauseGame() {
    if (this.gameState === 'PLAYING') {
      this.setGameState('PAUSED');
      SoundEffects.stopJungleAmbient();
    }
  }

  public resumeGame() {
    if (this.gameState === 'PAUSED') {
      this.clock.getDelta();
      this.setGameState('PLAYING');
      SoundEffects.startJungleAmbient();
    }
  }

  public restartGame() {
    this.startRun();
  }

  public returnToMainMenu() {
    this.clearCountdownTimer();
    this.isBattleDying = false;
    this.battleDeathTimer = 0;
    this.battleDeathKiller = null;
    this.exploreSprintToggle = false;
    this.resetExploreInput();
    // Showcase the scenic Sunstone Island Open-World vista on Main Menu
    this.runnerWorldGroup.visible = false;
    this.exploreWorldGroup.visible = true;
    this.battleWorld.group.visible = false;
    this.playerInstance?.setDead(false);
    this.playerInstance?.setCombatGearVisible(false);
    this.resetPlayerPosition();
    this.playerX = this.openWorld.spawnPoint.x;
    this.playerY = this.openWorld.spawnPoint.y;
    this.playerZ = this.openWorld.spawnPoint.z;
    if (this.playerInstance) {
      this.playerInstance.group.position.set(this.playerX, this.playerY, this.playerZ);
    }
    this.setGameState('MAIN_MENU');
    SoundEffects.stopJungleAmbient();
  }

  private setGameState(newState: GameState) {
    this.gameState = newState;
    this.callbacks.onStateChange(newState);
  }

  // -------------------------------------------------------------
  // Power-Up Activations (Runner)
  // -------------------------------------------------------------
  private activatePowerUp(type: PowerUpType) {
    SoundEffects.playPowerUp();
    let duration = 10;

    if (type === 'SHIELD') {
      const bonus = this.activeCharDef.shieldBonusSec || 0;
      duration = 12 + (this.upgradeLevels.shield - 1) * 3 + bonus;
      this.playerInstance.setShieldActive(true);
    } else if (type === 'MAGNET') {
      duration = 10 + (this.upgradeLevels.magnet - 1) * 2.5;
    } else if (type === 'SPEED_BOOST') {
      duration = 8 + (this.upgradeLevels.boost - 1) * 2;
    }

    this.activePowerUps.set(type, { remaining: duration, max: duration });
    this.syncPowerUps();
  }

  private syncPowerUps() {
    const list: PowerUpState[] = [];
    this.activePowerUps.forEach((val, type) => {
      list.push({ type, remainingTime: Math.max(0, val.remaining), maxDuration: val.max });
    });
    this.callbacks.onPowerUpsUpdate(list);
  }

  // -------------------------------------------------------------
  // Main Game Animation Loop (Hardware GPU RAF & Software WebGL Sync Pacing)
  // -------------------------------------------------------------
  private startLoop() {
    const afterDraw = (cb: () => void) => {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      if (this.isSoftwareGl && typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        if (sync) {
          gl.flush();
          const poll = () => {
            if (this.isDisposed) {
              gl.deleteSync(sync);
              return;
            }
            const status = gl.clientWaitSync(sync, 0, 0);
            if (status === gl.ALREADY_SIGNALED || status === gl.CONDITION_SATISFIED) {
              gl.deleteSync(sync);
              this.loopTimerId = window.setTimeout(cb, 80);
            } else {
              this.loopTimerId = window.setTimeout(poll, 6);
            }
          };
          poll();
          return;
        }
      }
      this.animFrameId = requestAnimationFrame(cb);
    };

    const tick = () => {
      if (this.isDisposed) return;

      // Skip GPU work while tab is hidden or WebGL context is recovering
      if (this.isTabHidden || this.isContextLost) {
        this.loopTimerId = window.setTimeout(tick, 250);
        return;
      }

      const rawDelta = this.clock.getDelta();
      const dt = Math.min(rawDelta, 0.05);
      const time = this.clock.getElapsedTime();

      if (this.gameState !== this.lastGameStateForLoop) {
        this.lastGameStateForLoop = this.gameState;
        this.hasRenderedPausedFrame = false;
      }

      // On PAUSED or GAME_OVER, keep a static rendered frame without burning CPU/GPU at 60Hz
      if (this.gameState === 'PAUSED' || this.gameState === 'GAME_OVER') {
        if (!this.hasRenderedPausedFrame) {
          this.render();
          this.hasRenderedPausedFrame = true;
        }
        this.pausedRenderAccum += dt;
        this.loopTimerId = window.setTimeout(tick, 120);
        return;
      }

      this.update(dt, time);
      this.render();

      // Multi-stage Adaptive FPS governor (respects explicit FULL_HD choice so users get true 1080p+ Studio 3D)
      if (
        !this.isSoftwareGl &&
        this.graphicsQuality === 'AUTO' &&
        (this.gameState === 'PLAYING' || this.gameState === 'EXPLORING') &&
        rawDelta > 0 &&
        rawDelta < 0.25
      ) {
        const frameMs = rawDelta * 1000;
        this.avgFrameMs = this.avgFrameMs * 0.9 + frameMs * 0.1;
        if (this.avgFrameMs > 23.5) {
          this.lowFpsAccum += rawDelta;
          if (!this.autoDisabledShadows && this.lowFpsAccum >= 0.7) {
            this.autoDisabledShadows = true;
            this.qualityTier = Math.max(this.qualityTier, 1) as 0 | 1 | 2;
            this.dirLight.castShadow = false;
            this.renderer.shadowMap.enabled = false;
            this.lowFpsAccum = 0;
          } else if (this.autoDisabledShadows && this.qualityTier < 2 && this.avgFrameMs > 30 && this.lowFpsAccum >= 1.1) {
            this.qualityTier = 2;
            if (this.currentPixelRatio > 0.85) {
              this.currentPixelRatio = 0.85;
              this.renderer.setPixelRatio(this.currentPixelRatio);
            }
            if (this.ambientParticles) {
              this.ambientParticles.visible = false;
            }
            this.lowFpsAccum = 0;
          } else if (this.qualityTier === 2 && !this.scaledDownStage3 && this.avgFrameMs > 42 && this.lowFpsAccum >= 1.4) {
            this.scaledDownStage3 = true;
            if (this.currentPixelRatio > 0.72) {
              this.currentPixelRatio = 0.72;
              this.renderer.setPixelRatio(this.currentPixelRatio);
            }
            this.lowFpsAccum = 0;
          }
        } else {
          this.lowFpsAccum = Math.max(0, this.lowFpsAccum - rawDelta * 0.5);
        }
      }

      afterDraw(tick);
    };

    tick();
  }

  private getOpenWorldAnimateInfo() {
    return {
      isNight: this.skySystem.isNight,
      sunColor: this.dirLight.color,
      skyZenith: this.skySystem.skyZenithColor,
      skyHorizon: this.skySystem.skyHorizonColor,
      sunDir: this.skySystem.sunDirection,
      windStrength: this.skySystem.windStrength,
      rainIntensity: this.skySystem.rainIntensity,
    };
  }

  private update(dt: number, time: number) {
    // 1. Always update Realistic Dynamic Blue Sky, Moving 3D Clouds, Sun/Moon, Weather & Day-Night Lighting
    const isExploring = this.gameState === 'EXPLORING';
    const isMenuVista = this.gameState === 'MAIN_MENU';
    const isRunnerActive = !isExploring && !isMenuVista;
    const isFullHd = this.graphicsQuality === 'FULL_HD';
    const desiredFar = isRunnerActive
      ? isFullHd
        ? 230
        : this.qualityTier === 2
        ? 140
        : 180
      : isFullHd
      ? 420
      : this.qualityTier === 2
      ? 240
      : 360;
    if (this.camera.far !== desiredFar) {
      this.camera.far = desiredFar;
      this.camera.updateProjectionMatrix();
    }
    this.anchorVec.set(this.playerX, this.playerY, this.playerZ);
    const fogDensity = isRunnerActive ? 0.0082 : 0.0036;
    this.skySystem.update(
      dt,
      time,
      this.anchorVec,
      this.scene,
      this.renderer,
      this.dirLight,
      this.hemiLight,
      this.rimLight,
      fogDensity
    );

    // Notify HUD cleanly when day/night or weather label changes
    this.skyHudSyncAccumulator += dt;
    if (this.skyHudSyncAccumulator >= 0.45) {
      this.skyHudSyncAccumulator = 0;
      if (this.skySystem.timeOfDayLabel !== this.lastTimeLabel) {
        this.lastTimeLabel = this.skySystem.timeOfDayLabel;
        this.callbacks.onTimeOfDayChange?.(
          this.skySystem.timeOfDayLabel,
          this.skySystem.getTimeOfDayPreset(),
          this.skySystem.isNight
        );
      }
      if (this.skySystem.weatherLabel !== this.lastWeatherLabel) {
        this.lastWeatherLabel = this.skySystem.weatherLabel;
        this.callbacks.onWeatherChange?.(
          this.skySystem.weatherLabel,
          this.skySystem.getWeatherPreset(),
          this.skySystem.isRaining
        );
      }
    }

    if (this.ambientParticles?.visible) {
      this.updateAmbientParticles(dt, time);
    }

    // Modulate torchFillLight intensity instead of toggling .visible to prevent shader recompilation hitches
    const needsTorchLight =
      this.skySystem.isNight ||
      (!this.scaledDownStage3 &&
        this.gameState === 'PLAYING' &&
        (this.currentRouteId === 'TUNNEL' ||
          this.currentRouteId === 'JUNGLE' ||
          this.currentRouteId === 'VOLCANO_LAVA'));
    if (needsTorchLight) {
      const nightBoost = this.skySystem.isNight ? 1.55 : this.currentRouteId === 'VOLCANO_LAVA' ? 1.25 : 0.85;
      this.torchFillLight.intensity =
        (2.45 + Math.sin(time * 19.0) * 0.28 + Math.cos(time * 31.0) * 0.14) * nightBoost;
    } else {
      this.torchFillLight.intensity = 0;
    }

    // 2. Main Menu Scenic Open-World Showcase
    if (isMenuVista) {
      this.openWorld.animate(time, dt, this.getOpenWorldAnimateInfo());
      if (this.playerInstance) {
        this.playerInstance.group.position.set(this.playerX, this.playerY, this.playerZ);
        this.playerInstance.group.rotation.y = Math.sin(time * 0.45) * 0.35;
        this.playerInstance.animateLocomotion(time, 'IDLE', 0.4, false, 0);
      }
      // Gentle panoramic camera sweep showcasing Sunstone Village, Ocean, Bridges & Sky
      const panAngle = Math.sin(time * 0.16) * 0.42;
      const camX = this.playerX - Math.sin(panAngle) * 7.8;
      const camZ = this.playerZ - Math.cos(panAngle) * 7.8;
      this.camera.position.set(camX, this.playerY + 4.2, camZ);
      this.camera.lookAt(this.playerX + Math.sin(panAngle) * 3.5, this.playerY + 1.8, this.playerZ + 18.0);
      return;
    }

    // 3. Open-World Free Exploration Update
    if (isExploring) {
      this.updateExploreMode(dt, time);
      return;
    }

    // 4. Animate Runner World Environment (waterfalls, runes, torches, swaying vines & river/ocean shimmer)
    updateSharedEnvironmentAnimations(time, dt);
    const waterBump = getWaterBumpTexture();
    waterBump.offset.x = (waterBump.offset.x + dt * 0.08) % 1.0;
    waterBump.offset.y = (waterBump.offset.y + dt * 0.06) % 1.0;
    const behindCutoff = this.segmentLength * 0.65;
    for (let i = 0; i < this.segments.length; i++) {
      const seg = this.segments[i];
      if (this.playerZ - seg.segmentZ > behindCutoff) continue;
      seg.animate(time);
    }

    if (this.gameState === 'COUNTDOWN') {
      if (this.playerInstance) {
        this.playerInstance.group.rotation.y = 0;
        this.playerInstance.animateRun(time, 0.9, false, false);
      }
      if (this.beastInstance) {
        this.beastInstance.group.position.set(0, 0, -1.85 + Math.sin(time * 12) * 0.15);
        this.beastInstance.group.rotation.y = 0;
        this.beastInstance.animateChase(time, 1.5, true);
      }
      return;
    }

    if (this.gameState !== 'PLAYING') {
      return;
    }

    this.updateRunnerGameplay(dt, time);
  }

  // -------------------------------------------------------------
  // Open-World Free Exploration Physics, Collisions & Camera Update
  // -------------------------------------------------------------
  private updateExploreMode(dt: number, time: number) {
    // 1. Animate Open World (ocean waves, Fresnel reflections, waterfall, wind sway, rain sheen, coins)
    this.openWorld.animate(time, dt, this.getOpenWorldAnimateInfo());

    // 1b. Handle Dramatic 3D Death Sequence before Battle Game Over Modal
    if (this.isBattleDying) {
      this.battleDeathTimer = Math.max(0, this.battleDeathTimer - dt);
      const deathProgress = 1 - this.battleDeathTimer / 1.15;
      const surface = this.openWorld.sampleSurface(this.playerX, this.playerZ, this.playerY);
      this.playerY = THREE.MathUtils.damp(this.playerY, surface.groundY, 16.0, dt);
      this.playerInstance.group.position.set(this.playerX, this.playerY, this.playerZ);
      this.playerInstance.group.rotation.y = this.exploreCharYaw;
      this.playerInstance.animateDeath(deathProgress);

      this.battleWorld.update(dt, time, this.playerX, this.playerY, this.playerZ, this.camera.position, () => {});

      const orbitYaw = this.exploreCamYaw + deathProgress * 0.55;
      const camX = this.playerX - Math.sin(orbitYaw) * 6.5;
      const camZ = this.playerZ - Math.cos(orbitYaw) * 6.5;
      const camY = Math.max(surface.groundY + 2.4, this.playerY + 2.6);
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, camX, 6.0, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, camY, 6.0, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, camZ, 6.0, dt);
      this.camera.lookAt(this.playerX, this.playerY + 0.55, this.playerZ);

      if (this.battleDeathTimer <= 0) {
        this.triggerBattleGameOver();
      }
      return;
    }

    // 2. Keyboard Camera Orbit (Q / C)
    if (this.exploreInput.camLeft) this.exploreCamYaw += 1.9 * dt;
    if (this.exploreInput.camRight) this.exploreCamYaw -= 1.9 * dt;

    // 3. Camera-Relative 360° Walk / Run Input
    const moveForward = (this.exploreInput.forward ? 1 : 0) - (this.exploreInput.backward ? 1 : 0);
    const moveRight = (this.exploreInput.right ? 1 : 0) - (this.exploreInput.left ? 1 : 0);

    const sinY = Math.sin(this.exploreCamYaw);
    const cosY = Math.cos(this.exploreCamYaw);
    // Forward = (sinY, cosY); Screen-Right = (-cosY, sinY)
    let wishX = sinY * moveForward - cosY * moveRight;
    let wishZ = cosY * moveForward + sinY * moveRight;
    const wishLen = Math.hypot(wishX, wishZ);
    if (wishLen > 0.001) {
      wishX /= wishLen;
      wishZ /= wishLen;
    }

    const isSprinting = this.exploreInput.sprint || this.exploreSprintToggle;
    const maxMoveSpeed = (isSprinting ? 10.2 : 5.0) * (this.activeCharDef.speedMultiplier || 1.0);
    const targetVx = wishX * maxMoveSpeed;
    const targetVz = wishZ * maxMoveSpeed;

    const accel = this.exploreIsGrounded ? 11.5 : 4.2;
    this.exploreVelX = THREE.MathUtils.damp(this.exploreVelX, targetVx, accel, dt);
    this.exploreVelZ = THREE.MathUtils.damp(this.exploreVelZ, targetVz, accel, dt);

    // 4. Horizontal Movement with Shoreline, Steep-Ledge & Solid Object Collision Resolution
    const isHorizMoving =
      wishLen > 0.001 || Math.abs(this.exploreVelX) > 0.02 || Math.abs(this.exploreVelZ) > 0.02;
    if (isHorizMoving) {
      const maxStepHeight = 0.85;
      let nextX = this.playerX + this.exploreVelX * dt;
      let nextZ = this.playerZ + this.exploreVelZ * dt;

      const candidateSample = this.openWorld.sampleSurface(nextX, nextZ, this.playerY);
      const blockedByWaterOrCliff =
        candidateSample.isBlockedDeepWater || candidateSample.groundY - this.playerY > maxStepHeight;

      if (blockedByWaterOrCliff) {
        // Smooth wall/shoreline sliding along X or Z independently
        const tryX = this.openWorld.sampleSurface(nextX, this.playerZ, this.playerY);
        const tryZ = this.openWorld.sampleSurface(this.playerX, nextZ, this.playerY);
        if (!tryX.isBlockedDeepWater && tryX.groundY - this.playerY <= maxStepHeight) {
          nextZ = this.playerZ;
          this.exploreVelZ = 0;
        } else if (!tryZ.isBlockedDeepWater && tryZ.groundY - this.playerY <= maxStepHeight) {
          nextX = this.playerX;
          this.exploreVelX = 0;
        } else {
          nextX = this.playerX;
          nextZ = this.playerZ;
          this.exploreVelX = 0;
          this.exploreVelZ = 0;
        }
      }

      // Solid buildings, trees, rocks, lighthouse, and bridge railings collision resolution
      const resolved = this.openWorld.resolveCollision(nextX, nextZ, this.playerY, 0.52);
      if (resolved.hit) {
        const resolvedSurface = this.openWorld.sampleSurface(resolved.x, resolved.z, this.playerY);
        if (!resolvedSurface.isBlockedDeepWater) {
          this.playerX = resolved.x;
          this.playerZ = resolved.z;
        }
      } else {
        this.playerX = resolved.x;
        this.playerZ = resolved.z;
      }
    }

    // 5. Realistic Vertical Gravity, Jumping, Climbing & Ground/Bridge Support
    const surface = this.openWorld.sampleSurface(this.playerX, this.playerZ, this.playerY);
    this.exploreSurfaceType = surface.surfaceType;

    if (this.exploreIsGrounded) {
      // Follow downward slopes smoothly or fall if stepping off a high platform/bridge
      if (this.playerY - surface.groundY > 0.45) {
        this.exploreIsGrounded = false;
        this.exploreVelY = 0;
      } else {
        this.playerY = THREE.MathUtils.damp(this.playerY, surface.groundY, 22.0, dt);
        this.exploreVelY = 0;
      }
    } else {
      this.exploreVelY -= 22.5 * dt;
      this.playerY += this.exploreVelY * dt;
      if (this.playerY <= surface.groundY) {
        this.playerY = surface.groundY;
        const impactSpeed = Math.abs(this.exploreVelY);
        this.exploreVelY = 0;
        this.exploreIsGrounded = true;
        if (impactSpeed > 4.5) {
          this.exploreLandingTimer = 0.24;
          SoundEffects.playLand();
        }
      }
    }

    if (this.exploreLandingTimer > 0) {
      this.exploreLandingTimer = Math.max(0, this.exploreLandingTimer - dt);
    }

    // 6. Smooth Character Facing Turn, Realistic Locomotion & Surface Footstep Audio
    const horizSpeed = Math.hypot(this.exploreVelX, this.exploreVelZ);
    if (horizSpeed > 0.25) {
      const targetYaw = Math.atan2(this.exploreVelX, this.exploreVelZ);
      let deltaYaw = targetYaw - this.exploreCharYaw;
      while (deltaYaw > Math.PI) deltaYaw -= Math.PI * 2;
      while (deltaYaw < -Math.PI) deltaYaw += Math.PI * 2;
      this.exploreCharYaw += deltaYaw * Math.min(1, dt * 12.0);
    }

    const locoMode: 'IDLE' | 'WALK' | 'RUN' =
      horizSpeed < 0.35 ? 'IDLE' : horizSpeed > 6.0 ? 'RUN' : 'WALK';
    const speedRatio = locoMode === 'RUN' ? horizSpeed / 9.2 : horizSpeed / 4.8;
    const landingFactor = this.exploreLandingTimer / 0.24;

    if (this.exploreIsGrounded && locoMode !== 'IDLE') {
      const stepInterval = locoMode === 'RUN' ? 0.28 : 0.44;
      this.exploreFootstepTimer += dt;
      if (this.exploreFootstepTimer >= stepInterval) {
        this.exploreFootstepTimer = 0;
        SoundEffects.playFootstep(this.exploreSurfaceType);
      }
    } else {
      this.exploreFootstepTimer = 0.15;
    }

    this.playerInstance.group.position.set(this.playerX, this.playerY, this.playerZ);
    this.playerInstance.group.rotation.set(0, this.exploreCharYaw, 0);
    const battleStats = this.battleWorld.getStats();
    this.playerInstance.setBlocking(battleStats.isBlocking);
    this.playerInstance.animateLocomotion(
      time,
      locoMode,
      speedRatio,
      !this.exploreIsGrounded,
      landingFactor,
      this.exploreVelY
    );

    // 6b. Update Battle World 3D Enemies, Attacks, Parries & Hit Sparks
    const battleResult = this.battleWorld.update(
      dt,
      time,
      this.playerX,
      this.playerY,
      this.playerZ,
      this.camera.position,
      (_damage, blocked) => {
        this.playerInstance.triggerHitFlash();
        if (!blocked) {
          this.cameraShakeTimer = 0.16;
        }
      }
    );
    if (battleResult.coinsEarned > 0) {
      this.exploreCoinsCollected += battleResult.coinsEarned;
      this.callbacks.onExploreCoinReward?.(battleResult.coinsEarned);
      this.syncExploreState();
    }
    if (battleResult.feedbackText) {
      this.exploreFeedback = battleResult.feedbackText;
      this.exploreFeedbackTimer = 3.5;
      this.syncExploreState();
    }
    if (battleResult.playerDied) {
      this.isBattleDying = true;
      this.battleDeathTimer = 1.15;
      this.battleDeathKiller = battleResult.killerName;
      this.exploreVelX = 0;
      this.exploreVelZ = 0;
      this.exploreVelY = 0;
      this.resetExploreInput();
      this.playerInstance.setDead(true);
      SoundEffects.playBeastRoar();
      SoundEffects.playCrash();
      SoundEffects.stopJungleAmbient();
      this.syncExploreState();
      return;
    }

    // 7. Collect Open-World Gold Coins
    for (let i = 0; i < this.openWorld.coins.length; i++) {
      const coin = this.openWorld.coins[i];
      if (coin.collected) continue;
      const dist = Math.hypot(
        coin.group.position.x - this.playerX,
        coin.group.position.z - this.playerZ
      );
      const dy = Math.abs(coin.group.position.y - (this.playerY + 0.9));
      if (dist < 1.45 && dy < 1.8) {
        coin.collected = true;
        this.openWorld.group.remove(coin.group);
        this.exploreCoinsCollected += 1;
        this.playerInstance.triggerCoinCollect();
        SoundEffects.playCoin();
        this.callbacks.onExploreCoinReward?.(1);
        this.syncExploreState();
      }
    }

    // 8. Smooth Third-Person Orbit Camera with Ground & Water Clearance (Slightly wider on portrait phones)
    const portraitBoost = this.camera.aspect < 0.85 ? (0.85 - Math.max(0.45, this.camera.aspect)) * 4.0 : 0;
    const effectiveCamDist = this.exploreCamDist + portraitBoost;
    const horizDist = Math.cos(this.exploreCamPitch) * effectiveCamDist;
    const vertDist = Math.sin(this.exploreCamPitch) * effectiveCamDist;
    const desiredCamX = this.playerX - Math.sin(this.exploreCamYaw) * horizDist;
    const desiredCamZ = this.playerZ - Math.cos(this.exploreCamYaw) * horizDist;
    const camGround = this.openWorld.sampleSurface(desiredCamX, desiredCamZ, this.playerY + 4).groundY;
    const desiredCamY = Math.max(camGround + 1.05, 1.15, this.playerY + 1.85 + vertDist + portraitBoost * 0.25);

    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, desiredCamX, 10.0, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, desiredCamY, 10.0, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, desiredCamZ, 10.0, dt);
    this.camera.lookAt(this.playerX, this.playerY + 1.45, this.playerZ);

    // Track Rim & Lantern Fill Light gently around Explorer
    this.rimLight.position.set(this.playerX - 12, this.playerY + 12, this.playerZ + 14);
    this.rimLight.target.position.set(this.playerX, this.playerY + 1.2, this.playerZ);
    this.rimLight.target.updateMatrixWorld();
    this.torchFillLight.position.set(this.playerX, this.playerY + 2.8, this.playerZ);

    // 9. Smooth Map / Region Transition Notification + Throttled HUD Sync (10Hz)
    const curLoc = this.openWorld.getLocationName(this.playerX, this.playerZ, this.exploreSurfaceType);
    if (curLoc !== this.lastExploreLocation) {
      this.lastExploreLocation = curLoc;
      this.exploreFeedback = `Entered ${curLoc}`;
      this.exploreFeedbackTimer = 3.0;
      this.syncExploreState();
    }

    if (this.exploreFeedbackTimer > 0) {
      this.exploreFeedbackTimer -= dt;
      if (this.exploreFeedbackTimer <= 0) {
        this.exploreFeedback = null;
        this.syncExploreState();
      }
    }

    this.exploreSyncAccumulator += dt;
    if (this.exploreSyncAccumulator >= 0.12) {
      this.exploreSyncAccumulator = 0;
      this.syncExploreState();
    }
  }

  // -------------------------------------------------------------
  // Classic Endless Runner Gameplay Update (Preserved 100%)
  // -------------------------------------------------------------
  private updateRunnerGameplay(dt: number, time: number) {
    let speedMult = 1.0;
    if (this.activePowerUps.has('SPEED_BOOST')) {
      speedMult = 1.45;
    }
    this.currentSpeed =
      Math.min(
        this.maxSpeed,
        this.baseSpeed * this.activeCharDef.speedMultiplier + this.runDistance * (this.acceleration / 100)
      ) * speedMult;

    const forwardStep = this.currentSpeed * dt;
    this.prevPlayerZ = this.playerZ;
    this.playerZ += forwardStep;
    this.runDistance = Math.floor(this.playerZ);

    this.playerX = THREE.MathUtils.clamp(
      THREE.MathUtils.damp(this.playerX, this.targetX, 16.0, dt),
      -2.85,
      2.85
    );

    if (this.jumpBufferTimer > 0) {
      this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
    }
    if (this.wallHitCooldown > 0) {
      this.wallHitCooldown = Math.max(0, this.wallHitCooldown - dt);
    }

    let groundY = this.getTrackGroundYAt(this.playerZ);

    // Allow smoothly running on top of a MOVING_TRAIN roof if jumping/Dug-Jetting above it!
    for (let i = 0; i < this.segments.length; i++) {
      const seg = this.segments[i];
      for (let j = 0; j < seg.obstacles.length; j++) {
        const obs = seg.obstacles[j];
        if (obs.type !== 'MOVING_TRAIN') continue;
        const trainZ = seg.segmentZ + obs.group.position.z;
        const halfLen = obs.halfLength ?? 3.85;
        if (
          Math.abs(this.playerZ - trainZ) < halfLen &&
          Math.abs(this.playerX - laneToWorldX(obs.lane)) < 1.15
        ) {
          const roofY = obs.group.position.y + 2.68;
          if (this.playerY >= roofY - 0.55) {
            groundY = Math.max(groundY, roofY);
          }
        }
      }
    }

    if (this.coyoteTimer > 0) {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    }

    if (this.isJumping) {
      this.playerY += this.jumpVelocity * dt;
      this.jumpVelocity -= this.gravity * dt;

      if (this.playerY <= groundY) {
        this.playerY = groundY;
        const impactVel = Math.abs(this.jumpVelocity);
        this.isJumping = false;
        this.jumpVelocity = 0;
        if (impactVel > 4.0) {
          this.runnerLandingTimer = 0.22;
          SoundEffects.playLand();
        }
        if (this.jumpBufferTimer > 0) {
          this.jumpBufferTimer = 0;
          this.runnerLandingTimer = 0;
          this.isJumping = true;
          this.jumpVelocity = this.jumpForce;
          this.isSliding = false;
          SoundEffects.playJump();
        }
      }
    } else if (this.playerY - groundY > 0.42) {
      // Natural gravity drop when running off the end of a train roof + generous coyote-time jump
      this.isJumping = true;
      this.jumpVelocity = 0;
      this.coyoteTimer = 0.12;
    } else {
      this.playerY = groundY;
    }

    if (this.runnerLandingTimer > 0) {
      this.runnerLandingTimer = Math.max(0, this.runnerLandingTimer - dt);
    }

    if (this.isSliding) {
      this.slideTimer -= dt;
      if (this.slideTimer <= 0) {
        this.isSliding = false;
      }
    }

    if (this.invulnerableTimer > 0) {
      this.invulnerableTimer = Math.max(0, this.invulnerableTimer - dt);
      if (this.playerInstance) {
        this.playerInstance.group.visible =
          this.activePowerUps.has('SPEED_BOOST') ||
          this.activePowerUps.has('SHIELD') ||
          this.invulnerableTimer <= 0 ||
          Math.sin(time * 36) > -0.35;
      }
    } else if (this.playerInstance && !this.playerInstance.group.visible) {
      this.playerInstance.group.visible = true;
    }

    if (this.coinStreakTimer > 0) {
      this.coinStreakTimer = Math.max(0, this.coinStreakTimer - dt);
      if (this.coinStreakTimer === 0) {
        this.coinStreak = 0;
      }
    }

    // Distance milestone reward every 250m
    if (this.runDistance >= this.nextMilestoneDist) {
      const milestone = this.nextMilestoneDist;
      this.nextMilestoneDist += 250;
      this.runCoins += 10;
      this.routeBannerMessage = `🏆 ${milestone}m MILESTONE! +10 GOLD`;
      this.routeBannerTimer = 2.6;
      SoundEffects.playVictoryWave();
      this.syncRouteProgression(0, true);
    }

    if (this.activePowerUps.size > 0) {
      let expiredAny = false;
      this.activePowerUps.forEach((data, type) => {
        data.remaining -= dt;
        if (data.remaining <= 0) {
          this.activePowerUps.delete(type);
          expiredAny = true;
          if (type === 'SHIELD') {
            this.playerInstance.setShieldActive(false);
          } else if (type === 'SPEED_BOOST') {
            // Grant brief grace invulnerability so players never die unfairly when Boost ends
            this.invulnerableTimer = Math.max(this.invulnerableTimer, 1.0);
          }
        }
      });
      this.powerUpSyncAccumulator += dt;
      if (expiredAny || this.powerUpSyncAccumulator >= 0.1) {
        this.powerUpSyncAccumulator = 0;
        this.syncPowerUps();
      }
    }

    // Water Route swimming state & gentle rhythmic swim splash audio
    this.isSwimming = this.currentRouteId === 'WATER_ROUTE' && !this.isJumping;
    if (this.isSwimming) {
      this.swimSplashTimer -= dt;
      if (this.swimSplashTimer <= 0) {
        this.swimSplashTimer = this.isSliding ? 0.32 : 0.44;
        SoundEffects.playFootstep('WATER');
      }
    } else {
      this.swimSplashTimer = 0;
    }

    // Smooth 180-degree cinematic U-Turn swoosh rotation when picking a U-Turn road
    let uTurnYaw = 0;
    let uTurnCamShift = 0;
    if (this.uTurnAnimTimer > 0) {
      this.uTurnAnimTimer = Math.max(0, this.uTurnAnimTimer - dt);
      const t = 1 - this.uTurnAnimTimer / 0.68;
      uTurnYaw = Math.sin(t * Math.PI) * Math.PI * 0.42;
      uTurnCamShift = Math.sin(t * Math.PI) * 1.45;
    }

    const slopePitch = this.isJumping ? 0 : this.getTrackPitchAt(this.playerZ) * 0.55;
    this.playerInstance.group.position.set(this.playerX, this.playerY, this.playerZ);
    this.playerInstance.group.rotation.x = THREE.MathUtils.damp(this.playerInstance.group.rotation.x, slopePitch, 12.0, dt);
    this.playerInstance.group.rotation.y = uTurnYaw;
    this.playerInstance.group.rotation.z = (this.targetX - this.playerX) * -0.08 + uTurnCamShift * -0.14;
    const speedRatio = this.currentSpeed / this.baseSpeed;
    this.playerInstance.animateRun(
      time,
      speedRatio,
      this.isJumping,
      this.isSliding,
      this.jumpVelocity,
      this.runnerLandingTimer / 0.22,
      this.isSwimming
    );

    this.updateBeastPursuit(dt, time, speedRatio);

    let shakeX = 0;
    let shakeY = 0;
    if (this.cameraShakeTimer > 0) {
      this.cameraShakeTimer = Math.max(0, this.cameraShakeTimer - dt);
      const amp = this.cameraShakeTimer * 0.55;
      shakeX = Math.sin(time * 75) * amp;
      shakeY = Math.cos(time * 68) * amp * 0.7;
    }

    // Slightly pull back and elevate camera on portrait phones so all 3 lanes sit clearly above touch buttons
    const runnerPortraitPull =
      this.camera.aspect < 0.85 ? (0.85 - Math.max(0.45, this.camera.aspect)) * 4.5 : 0;
    const camTargetX = THREE.MathUtils.damp(this.camera.position.x, this.playerX * 0.75 + uTurnCamShift, 8.0, dt);
    const camTargetY = THREE.MathUtils.damp(
      this.camera.position.y,
      groundY + 3.6 + runnerPortraitPull * 0.45 + Math.min(Math.max(0, this.playerY - groundY) * 0.4, 1.2),
      10.0,
      dt
    );
    const camTargetZ = this.playerZ - (5.8 + runnerPortraitPull);
    this.camLookY = THREE.MathUtils.damp(this.camLookY, groundY + 1.4, 10.0, dt);

    this.camera.position.set(camTargetX + shakeX, camTargetY + shakeY, camTargetZ);
    this.camera.lookAt(this.playerX * 0.4, this.camLookY, this.playerZ + 6.0);

    this.rimLight.position.set(this.playerX - 10, this.playerY + 12, this.playerZ + 18);
    this.rimLight.target.position.set(this.playerX, this.playerY + 1.2, this.playerZ);
    this.rimLight.target.updateMatrixWorld();
    this.torchFillLight.position.set(this.playerX, this.playerY + 3.0, this.playerZ + 3.0);

    this.updateTrackRecycling();
    this.syncRouteProgression(dt, false);
    this.updateCoinsAndPickups(dt, time);
    this.updateObstacleCollisions(dt);

    const coinBonus = this.activeCharDef.coinMultiplier * (1 + (this.upgradeLevels.coinMultiplier - 1) * 0.25);
    this.runScore = Math.floor(this.runDistance * 10 + this.runCoins * 50 * coinBonus);

    this.statsSyncAccumulator += dt;
    if (this.statsSyncAccumulator >= 0.1) {
      this.statsSyncAccumulator = 0;
      this.reportStatsIfChanged(false);
    }
  }

  private updateTrackRecycling() {
    for (let i = 0; i < this.segments.length; i++) {
      const seg = this.segments[i];
      if (this.playerZ - seg.segmentZ > this.segmentLength + 10) {
        this.clearSegmentDynamicItems(seg);
        this.runnerWorldGroup.remove(seg.group);

        const segIndex = this.nextSpawnSegIndex++;
        const nextSeg = this.acquireSegmentForSpawn(segIndex);
        this.clearSegmentDynamicItems(nextSeg);
        nextSeg.segmentZ = this.furthestZ;
        nextSeg.group.position.z = this.furthestZ;
        this.furthestZ += this.segmentLength;

        this.populateSegment(nextSeg, segIndex);
        this.runnerWorldGroup.add(nextSeg.group);
        this.segments[i] = nextSeg;
      }
    }
  }

  private updateCoinsAndPickups(dt: number, time: number) {
    const isMagnetActive = this.activePowerUps.has('MAGNET');
    const magnetRadius = 12.0;

    for (const seg of this.segments) {
      for (const coin of seg.coins) {
        if (coin.collected) continue;
        const worldZ = seg.segmentZ + coin.z;
        if (worldZ < this.playerZ - 2.0 || worldZ > this.playerZ + 80.0) continue;
        coin.update(time);

        const distZ = Math.abs(worldZ - this.playerZ);
        const distX = Math.abs(coin.group.position.x - this.playerX);

        if (isMagnetActive && distZ < magnetRadius && distX < 6.0) {
          const dirX = this.playerX - coin.group.position.x;
          const dirY = this.playerY + 0.8 - coin.group.position.y;
          const dirZ = this.playerZ - worldZ;
          coin.group.position.x += dirX * 14.0 * dt;
          coin.group.position.y += dirY * 14.0 * dt;
          coin.z += dirZ * 14.0 * dt;
          coin.group.position.z = coin.z;
        }

        const updatedWorldZ = seg.segmentZ + coin.z;
        const updatedDistY = Math.abs(coin.group.position.y - (this.playerY + 0.7));
        const inSweptZ =
          updatedWorldZ >= this.prevPlayerZ - 1.35 && updatedWorldZ <= this.playerZ + 1.35;
        if (
          inSweptZ &&
          Math.abs(coin.group.position.x - this.playerX) < 1.2 &&
          updatedDistY < 1.8
        ) {
          coin.collected = true;
          seg.group.remove(coin.group);
          this.runCoins += 1;
          this.coinStreak = Math.min(10, this.coinStreak + 1);
          this.coinStreakTimer = 0.95;
          this.playerInstance?.triggerCoinCollect();
          SoundEffects.playCoin(this.coinStreak - 1);
        }
      }

      if (seg.powerUp && !seg.powerUp.collected) {
        seg.powerUp.update(time);
        const worldZ = seg.segmentZ + seg.powerUp.z;
        const inSweptZ =
          worldZ >= this.prevPlayerZ - 1.4 && worldZ <= this.playerZ + 1.4;
        const distX = Math.abs(seg.powerUp.group.position.x - this.playerX);
        const distY = Math.abs(seg.powerUp.group.position.y - (this.playerY + 0.9));

        if (inSweptZ && distX < 1.25 && distY < 2.2) {
          seg.powerUp.collected = true;
          seg.group.remove(seg.powerUp.group);
          this.activatePowerUp(seg.powerUp.type);
        }
      }
    }
  }

  private updateObstacleCollisions(dt: number) {
    // 1. Animate Moving Trains along the rails even when Shield/Boost is active, grounded to real track height
    for (const seg of this.segments) {
      for (const obs of seg.obstacles) {
        if (obs.type === 'MOVING_TRAIN' && obs.speed) {
          const worldTrainZ = seg.segmentZ + obs.group.position.z;
          const distAhead = worldTrainZ - this.playerZ;
          if (distAhead < 105 && distAhead > -20) {
            obs.group.position.z -= obs.speed * dt;
            obs.group.position.y = this.getTrackGroundYAt(seg.segmentZ + obs.group.position.z);
          }
        }
      }
    }

    // 2. Always check Dug Jet (JET_PAD) launch trigger with swept Z range so high speed never tunnels past!
    for (const seg of this.segments) {
      for (const obs of seg.obstacles) {
        if (obs.type !== 'JET_PAD' || obs.passed) continue;
        const worldZ = seg.segmentZ + obs.group.position.z;
        const hitSweptZ =
          worldZ >= this.prevPlayerZ - 1.35 && worldZ <= this.playerZ + 1.35;
        if (hitSweptZ) {
          const obsX = laneToWorldX(obs.lane);
          if (Math.abs(this.playerX - obsX) < 1.25) {
            obs.passed = true;
            this.isJumping = true;
            this.isSliding = false;
            this.jumpVelocity = 18.2;
            this.jumpBufferTimer = 0;
            this.playerInstance?.triggerCoinCollect();
            SoundEffects.playJetBoost();
          }
        }
      }
    }

    // Always reward Water Route deep pool swimming bonuses even when boosted or invulnerable
    if (this.currentRouteId === 'WATER_ROUTE') {
      for (const seg of this.segments) {
        if (seg.routeId !== 'WATER_ROUTE') continue;
        for (const obs of seg.obstacles) {
          if (obs.passed || obs.type !== 'GAP_LANE') continue;
          const worldZ = seg.segmentZ + obs.group.position.z;
          const deltaZ = worldZ - this.playerZ;
          const hitHalfZ = obs.halfLength ?? 1.2;
          if (Math.abs(deltaZ) < hitHalfZ && Math.abs(this.playerX - laneToWorldX(obs.lane)) < 1.15) {
            obs.passed = true;
            this.runCoins += 1;
            this.coinStreak = Math.min(10, this.coinStreak + 1);
            this.coinStreakTimer = 0.95;
            this.playerInstance?.triggerCoinCollect();
            SoundEffects.playFootstep('WATER');
          }
        }
      }
    }

    if (this.activePowerUps.has('SPEED_BOOST') || this.invulnerableTimer > 0) {
      return;
    }

    for (const seg of this.segments) {
      for (const obs of seg.obstacles) {
        if (obs.passed || obs.type === 'JET_PAD') continue;

        const worldZ = seg.segmentZ + obs.group.position.z;
        const deltaZ = worldZ - this.playerZ;
        const hitHalfZ = obs.halfLength ?? 1.05;

        if (deltaZ < -(hitHalfZ + 0.8)) {
          obs.passed = true;
          continue;
        }

        if (Math.abs(deltaZ) < hitHalfZ) {
          const obsX = laneToWorldX(obs.lane);
          const lateralDist = Math.abs(this.playerX - obsX);

          if (lateralDist < 1.05) {
            const deckY = seg.getDeckY(obs.group.position.z);
            const relY = this.playerY - deckY;
            let collisionHit = false;

            if (seg.routeId === 'WATER_ROUTE' && this.isSliding && (obs.type === 'HURDLE_LOW' || obs.type === 'ARCH_HIGH')) {
              // Dive-swimming underwater glides cleanly past water buoys & arches!
              obs.passed = true;
              SoundEffects.playFootstep('WATER');
              continue;
            }

            if (obs.type === 'HURDLE_LOW' || obs.type === 'GAP_LANE') {
              if (relY < 0.65) {
                collisionHit = true;
              }
            } else if (obs.type === 'ARCH_HIGH') {
              if (!this.isSliding || relY > 0.85) {
                collisionHit = true;
              }
            } else if (obs.type === 'MOVING_TRAIN') {
              // Jumping above the train roof is safe!
              if (relY < 2.65) {
                collisionHit = true;
              }
            } else if (relY < 1.85) {
              collisionHit = true;
            }

            if (collisionHit) {
              obs.passed = true;
              this.handlePlayerCollision();
              return;
            }
          }
        }
      }
    }
  }

  private updateBeastPursuit(dt: number, time: number, speedRatio: number) {
    let shouldSync = false;

    if (this.beastBannerTimer > 0) {
      this.beastBannerTimer -= dt;
      if (this.beastBannerTimer <= 0) {
        this.beastBannerMessage = null;
        shouldSync = true;
      }
    }

    if (this.wallHitResetTimer > 0 && !this.isBeastChasing) {
      this.wallHitResetTimer -= dt;
      if (this.wallHitResetTimer <= 0) {
        this.wallHitCount = 0;
        shouldSync = true;
      }
    }

    if (this.isBeastChasing) {
      this.beastChaseTimer -= dt;
      if (this.beastChaseTimer <= 0) {
        this.isBeastChasing = false;
        this.wallHitCount = 0;
        this.setBeastBanner('BEAST OUTRUN! KEEP RUNNING CLEAN!', 2.2);
        shouldSync = true;
      }
    }

    const desiredOffsetZ = this.isBeastChasing ? -2.15 : this.wallHitCount === 1 ? -4.0 : -13.0;
    this.beastOffsetZ = THREE.MathUtils.damp(this.beastOffsetZ, desiredOffsetZ, 4.0, dt);
    this.beastX = THREE.MathUtils.damp(this.beastX, this.playerX, 9.5, dt);

    if (this.beastInstance) {
      const beastWorldZ = this.playerZ + this.beastOffsetZ;
      const beastY = this.getTrackGroundYAt(beastWorldZ);
      const beastPitch = this.getTrackPitchAt(beastWorldZ) * 0.55;
      this.beastInstance.group.visible = this.beastOffsetZ > -11.5;
      this.beastInstance.group.position.set(this.beastX, beastY, beastWorldZ);
      this.beastInstance.group.rotation.x = THREE.MathUtils.damp(this.beastInstance.group.rotation.x, beastPitch, 10.0, dt);
      this.beastInstance.group.rotation.y = (this.playerX - this.beastX) * -0.15;
      this.beastInstance.animateChase(time, speedRatio * 1.15, this.isBeastChasing);
    }

    this.beastSyncAccumulator += dt;
    if (shouldSync || this.beastSyncAccumulator >= 0.15) {
      this.beastSyncAccumulator = 0;
      this.syncBeastState();
    }
  }

  private handlePlayerCollision() {
    if (this.activePowerUps.has('SHIELD')) {
      this.activePowerUps.delete('SHIELD');
      this.playerInstance.setShieldActive(false);
      this.invulnerableTimer = 1.2;
      this.syncPowerUps();
      SoundEffects.playShieldBreak();
      return;
    }

    if (!this.isBeastChasing) {
      this.isBeastChasing = true;
      this.beastChaseTimer = this.beastChaseDuration;
      this.beastOffsetZ = -1.95;
      this.wallHitCount = 2;
      this.invulnerableTimer = 1.4;
      SoundEffects.playWallHit();
      SoundEffects.playBeastRoar();
      this.setBeastBanner('STUMBLED! DANGEROUS BEAST FOLLOWING AGAIN!', 3.5);
      this.syncBeastState();
      return;
    }

    this.triggerBeastCatch();
  }

  private triggerBeastCatch() {
    if (this.beastInstance) {
      this.beastInstance.group.visible = true;
      this.beastInstance.group.position.set(this.playerX, this.playerY, this.playerZ - 0.55);
      this.beastInstance.animateChase(this.clock.getElapsedTime(), 2.0, true);
    }

    if (this.playerInstance) {
      this.playerInstance.group.visible = true;
    }

    SoundEffects.playBeastRoar();
    SoundEffects.playCrash();
    SoundEffects.stopJungleAmbient();
    this.setGameState('GAME_OVER');

    const isNewHighScore = this.runScore > this.bestScore;
    const isNewBestDistance = this.runDistance > this.bestDistance;

    if (isNewHighScore) this.bestScore = this.runScore;
    if (isNewBestDistance) this.bestDistance = this.runDistance;

    const summary: RunSummary = {
      score: this.runScore,
      distance: this.runDistance,
      coins: this.runCoins,
      isNewHighScore,
      isNewBestDistance,
      deathReason: 'BEAST',
      mode: 'RUNNER',
    };

    this.callbacks.onGameOver(summary);
  }

  private triggerBattleGameOver() {
    this.isBattleDying = false;
    SoundEffects.stopJungleAmbient();
    const stats = this.battleWorld.getStats();
    this.setGameState('GAME_OVER');

    const battleScore =
      stats.enemiesDefeated * 150 +
      Math.max(0, stats.wave - 1) * 500 +
      this.exploreCoinsCollected * 25;

    const summary: RunSummary = {
      score: battleScore,
      distance: 0,
      coins: this.exploreCoinsCollected,
      isNewHighScore: false,
      isNewBestDistance: false,
      deathReason: 'BATTLE_DEFEAT',
      mode: 'BATTLE',
      killerName: this.battleDeathKiller || 'Island Raiders',
      enemiesDefeated: stats.enemiesDefeated,
      waveReached: stats.wave,
    };

    this.callbacks.onGameOver(summary);
  }

  private render() {
    this.renderer.render(this.scene, this.camera);
  }

  public dispose() {
    this.isDisposed = true;
    this.clearCountdownTimer();
    if (this.animFrameId !== null) {
      cancelAnimationFrame(this.animFrameId);
      this.animFrameId = null;
    }
    if (this.resizeRafId !== null) {
      cancelAnimationFrame(this.resizeRafId);
      this.resizeRafId = null;
    }
    if (this.loopTimerId !== null) {
      clearTimeout(this.loopTimerId);
      this.loopTimerId = null;
    }
    window.removeEventListener('resize', this.onWindowResize);
    window.removeEventListener('orientationchange', this.onWindowResize);
    window.visualViewport?.removeEventListener('resize', this.onWindowResize);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    if (this.renderer?.domElement) {
      this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLost, false);
      this.renderer.domElement.removeEventListener('webglcontextrestored', this.onContextRestored, false);
    }
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }
    if (this.ambientParticles) {
      this.ambientParticles.geometry?.dispose();
      const mat = this.ambientParticles.material;
      if (Array.isArray(mat)) {
        mat.forEach((m) => m.dispose());
      } else {
        mat?.dispose();
      }
      this.ambientParticles = null;
    }
    this.dirLight?.shadow?.map?.dispose();
    if (this.scene?.environment) {
      this.scene.environment.dispose();
      this.scene.environment = null;
    }
    SoundEffects.stopJungleAmbient();
    this.renderer.dispose();
    if (this.renderer.domElement && this.renderer.domElement.parentNode) {
      this.renderer.domElement.parentNode.removeChild(this.renderer.domElement);
    }
  }
}
