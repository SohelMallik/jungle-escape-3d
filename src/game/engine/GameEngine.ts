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
  laneToWorldX,
  ObstacleType,
  RUNNER_CYCLE_LENGTH,
  RUNNER_ROUTE_META,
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
  private particleCount = 120;
  private cameraShakeTimer = 0;
  private isSoftwareGl = false;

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
  private targetX: number = 0;

  // Runner Jump & Slide
  private isJumping: boolean = false;
  private jumpVelocity: number = 0;
  private readonly gravity: number = 24.0;
  private readonly jumpForce: number = 8.5;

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
  private beastBannerMessage: string | null = null;
  private beastBannerTimer: number = 0;
  private beastSyncAccumulator: number = 0;

  // Track & Segments (Runner - Pooled 5-Route Endless Sequence)
  private readonly segmentLength: number = 24.0;
  private readonly totalSegments: number = 6;
  private runnerSegmentPool: TrackSegmentInstance[] = [];
  private segments: TrackSegmentInstance[] = [];
  private furthestZ: number = 0;
  private nextSpawnSegIndex: number = 0;
  private currentRouteId: RunnerRouteId = 'JUNGLE';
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
  private exploreCharYaw = 0;
  private exploreCamYaw = 0; // 0 looks along +Z (South toward Golden Coral Beach & Ocean!)
  private exploreCamPitch = 0.26;
  private exploreCamDist = 6.8;
  private exploreSurfaceType: SurfaceType = 'ROAD';
  private exploreCoinsCollected = 0;
  private exploreFeedback: string | null = null;
  private exploreFeedbackTimer = 0;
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
      // Pre-compile all 15 pooled runner route segments + OpenWorld shaders once at startup so transitions never hitch mid-run
      this.runnerWorldGroup.visible = true;
      this.exploreWorldGroup.visible = true;
      for (const seg of this.runnerSegmentPool) {
        if (!seg.group.parent) {
          this.runnerWorldGroup.add(seg.group);
        }
      }
      this.renderer.compile(this.scene, this.camera);
      for (const seg of this.runnerSegmentPool) {
        if (!this.segments.includes(seg)) {
          this.runnerWorldGroup.remove(seg.group);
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

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(this.container.clientWidth || 800, this.container.clientHeight || 600);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.5));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.container.appendChild(this.renderer.domElement);

    setTextureMaxAnisotropy(this.renderer.capabilities.getMaxAnisotropy());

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

    // 1. Dynamic Sun / Moon Directional Light with Crisp Fast Shadows
    this.dirLight = new THREE.DirectionalLight(0xfff9e6, 2.85);
    this.dirLight.position.set(18, 34, 14);
    this.dirLight.castShadow = !this.isSoftwareGl;
    this.dirLight.shadow.mapSize.width = this.isSoftwareGl ? 512 : 1024;
    this.dirLight.shadow.mapSize.height = this.isSoftwareGl ? 512 : 1024;
    this.dirLight.shadow.camera.near = 0.5;
    this.dirLight.shadow.camera.far = 96;
    this.dirLight.shadow.camera.left = -22;
    this.dirLight.shadow.camera.right = 22;
    this.dirLight.shadow.camera.top = 24;
    this.dirLight.shadow.camera.bottom = -20;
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

    const aspect = (this.container.clientWidth || 800) / (this.container.clientHeight || 600);
    this.camera = new THREE.PerspectiveCamera(65, aspect, 0.2, 320);
    this.camera.position.set(0, 3.8, -5.8);
    this.camera.lookAt(0, 1.4, 6.0);

    window.addEventListener('resize', this.onWindowResize);
  }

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
    posAttr.needsUpdate = true;
  }

  private onWindowResize = () => {
    if (!this.container || !this.renderer || !this.camera) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  };

  private initOpenWorld() {
    this.openWorld = buildOpenWorld(this.isSoftwareGl);
    this.exploreWorldGroup.add(this.openWorld.group);
    this.battleWorld = new BattleWorldManager(this.openWorld);
    this.battleWorld.group.visible = false;
    this.exploreWorldGroup.add(this.battleWorld.group);
  }

  private clearSegmentDynamicItems(seg: TrackSegmentInstance) {
    for (const obs of seg.obstacles) {
      seg.group.remove(obs.group);
    }
    for (const c of seg.coins) {
      seg.group.remove(c.group);
    }
    if (seg.powerUp) {
      seg.group.remove(seg.powerUp.group);
    }
    seg.obstacles = [];
    seg.coins = [];
    seg.powerUp = null;
  }

  private initTrack() {
    this.furthestZ = 0;
    this.nextSpawnSegIndex = 0;
    this.currentRouteId = 'JUNGLE';
    this.routeBannerMessage = 'ENTERING JUNGLE ROUTE';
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
      const seg = this.runnerSegmentPool[i % RUNNER_CYCLE_LENGTH];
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

    if (activeSeg.routeId !== this.currentRouteId) {
      this.currentRouteId = activeSeg.routeId;
      const meta = RUNNER_ROUTE_META[this.currentRouteId];
      this.routeBannerMessage =
        this.currentRouteId === 'WATER_BRIDGE'
          ? 'CROSSING WATER BRIDGE'
          : `ENTERING ${meta.routeName.toUpperCase()}`;
      this.routeBannerTimer = 2.6;
      force = true;
    }

    this.routeSyncAccumulator += dt;
    if (force || this.routeSyncAccumulator >= 0.25) {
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
      this.callbacks.onRouteChange?.({
        routeId: activeSeg.routeId,
        routeName: meta.routeName,
        nextRouteName: meta.nextRouteName,
        progress,
        bannerMessage: this.routeBannerMessage,
      });
    }
  }

  private pickRouteObstacleType(routeId: RunnerRouteId, allowGap: boolean): ObstacleType {
    const r = Math.random();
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
      if (type === 'GAP_LANE' || type === 'HURDLE_LOW' || type === 'ARCH_HIGH') {
        obsGroup.rotation.x = seg.getDeckPitch(localZ);
      }
    };

    if (pattern < 0.48) {
      const obsType = this.pickRouteObstacleType(seg.routeId, true);
      const lane = lanes[Math.floor(Math.random() * lanes.length)];
      const obsZ = -3.0;
      const obs = buildObstacle(obsType, lane, obsZ, seg.routeId);
      alignObstacleToSlope(obs.group, obsType, obsZ);
      seg.group.add(obs.group);
      seg.obstacles.push(obs);

      const openLanes = lanes.filter((l) => l !== lane);
      const coinLane = openLanes[0];
      const altLane = openLanes[openLanes.length - 1];
      for (let c = -6; c <= 6; c += 3) {
        const coin = buildCoin(coinLane, seg.getDeckY(c) + 0.72, c);
        seg.group.add(coin.group);
        seg.coins.push(coin);
      }

      // Secondary well-spaced challenge further down segment as speed builds
      let hasSecondary = false;
      if (segIndex >= 5 && Math.random() > 0.35) {
        hasSecondary = true;
        const secType: ObstacleType =
          Math.random() > 0.5 ? 'HURDLE_LOW' : 'ARCH_HIGH';
        const secZ = 7.0;
        const secObs = buildObstacle(secType, altLane, secZ, seg.routeId);
        alignObstacleToSlope(secObs.group, secType, secZ);
        seg.group.add(secObs.group);
        seg.obstacles.push(secObs);
      }
      safePickupLane = hasSecondary ? coinLane : altLane;
    } else if (pattern < 0.8) {
      const obsType = this.pickRouteObstacleType(seg.routeId, true);
      const blockedLane = lanes[Math.floor(Math.random() * lanes.length)];
      const obs = buildObstacle(obsType, blockedLane, 0, seg.routeId);
      alignObstacleToSlope(obs.group, obsType, 0);
      seg.group.add(obs.group);
      seg.obstacles.push(obs);

      const safeLanes = lanes.filter((l) => l !== blockedLane);
      const chosenLane = safeLanes[Math.floor(Math.random() * safeLanes.length)];
      safePickupLane = chosenLane;
      for (let c = -6; c <= 6; c += 3) {
        const coin = buildCoin(chosenLane, seg.getDeckY(c) + 0.72, c);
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
        const obs = buildObstacle(blockerType, bLane, 0, seg.routeId);
        alignObstacleToSlope(obs.group, blockerType, 0);
        seg.group.add(obs.group);
        seg.obstacles.push(obs);
      });

      for (let c = -6; c <= 6; c += 3) {
        const coin = buildCoin(safeLane, seg.getDeckY(c) + 0.72, c);
        seg.group.add(coin.group);
        seg.coins.push(coin);
      }
    }

    if (segIndex % 4 === 2) {
      const pTypes: PowerUpType[] = ['SHIELD', 'MAGNET', 'SPEED_BOOST'];
      const pType = pTypes[Math.floor(Math.random() * pTypes.length)];
      const pZ = 10.2;
      const pBaseY = seg.getDeckY(pZ) + 1.2;
      const pUp = buildPowerUp(pType, safePickupLane, pZ, pBaseY);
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
    this.targetX = 0;
    this.isJumping = false;
    this.jumpVelocity = 0;
    this.isSliding = false;
    this.slideTimer = 0;
    this.currentSpeed = this.baseSpeed;
    this.runDistance = 0;
    this.runCoins = 0;
    this.runScore = 0;
    this.activePowerUps.clear();
    this.invulnerableTimer = 0;

    // Reset Beast to menacing close-attack start position
    this.isBeastChasing = true;
    this.beastChaseTimer = this.beastChaseDuration;
    this.beastOffsetZ = -2.1;
    this.beastX = 0;
    this.wallHitCount = 0;
    this.wallHitResetTimer = 0;
    this.beastBannerMessage = null;
    this.beastBannerTimer = 0;

    if (this.playerInstance) {
      this.playerInstance.group.position.set(0, 0, 0);
      this.playerInstance.group.rotation.set(0, 0, 0);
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
    this.playerX += side === 'LEFT' ? 0.78 : -0.78;
    this.cameraShakeTimer = 0.28;
    SoundEffects.playWallHit();

    this.wallHitCount += 1;
    this.wallHitResetTimer = 6.5;

    if (this.wallHitCount === 1) {
      if (this.isBeastChasing) {
        this.beastChaseTimer = this.beastChaseDuration;
        this.beastOffsetZ = Math.max(this.beastOffsetZ, -1.9);
        this.setBeastBanner('WALL HIT (1/2) — BEAST RIGHT BEHIND YOU!', 2.6);
      } else {
        this.beastOffsetZ = -4.2;
        this.setBeastBanner('WALL HIT (1/2) — HIT AGAIN & BEAST FOLLOWS!', 3.0);
      }
      this.syncBeastState();
    } else if (this.wallHitCount === 2) {
      this.isBeastChasing = true;
      this.beastChaseTimer = this.beastChaseDuration;
      this.beastOffsetZ = -1.95;
      SoundEffects.playBeastRoar();
      this.setBeastBanner('2x WALL HIT! DANGEROUS BEAST FOLLOWING AGAIN!', 3.5);
      this.syncBeastState();
    } else if (this.wallHitCount >= 3 && this.isBeastChasing) {
      this.triggerBeastCatch();
    }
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
    if (!this.isJumping) {
      this.isJumping = true;
      this.jumpVelocity = this.jumpForce;
      this.isSliding = false;
      SoundEffects.playJump();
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
    this.resetExploreInput();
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
    this.exploreFeedback = 'Battle World Active! Strike with Click / [F], Power Slash [K], Shield Block [B / Right-Click]!';
    this.exploreFeedbackTimer = 5.0;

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
    if (this.gameState !== 'EXPLORING') return;
    this.exploreCamYaw -= deltaX * 0.0055;
    this.exploreCamPitch = Math.max(0.08, Math.min(0.82, this.exploreCamPitch + deltaY * 0.0042));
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
              this.loopTimerId = window.setTimeout(cb, 32);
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
      const rawDelta = this.clock.getDelta();
      const dt = Math.min(rawDelta, 0.05);
      const time = this.clock.getElapsedTime();

      this.update(dt, time);
      this.render();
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
    this.anchorVec.set(this.playerX, this.playerY, this.playerZ);
    const fogDensity = isExploring || isMenuVista ? 0.004 : 0.0068;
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

    this.updateAmbientParticles(dt, time);

    // Torch/lantern fill light shines brighter at sunset & night!
    const nightBoost = this.skySystem.isNight ? 1.55 : 0.72;
    this.torchFillLight.intensity =
      (2.45 + Math.sin(time * 19.0) * 0.28 + Math.cos(time * 31.0) * 0.14) * nightBoost;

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
    for (let i = 0; i < this.segments.length; i++) {
      this.segments[i].animate(time);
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
    // Double-check resolved position doesn't push into deep water
    const resolvedSurface = this.openWorld.sampleSurface(resolved.x, resolved.z, this.playerY);
    if (!resolvedSurface.isBlockedDeepWater) {
      this.playerX = resolved.x;
      this.playerZ = resolved.z;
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
    this.playerInstance.animateLocomotion(time, locoMode, speedRatio, !this.exploreIsGrounded, landingFactor);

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

    // 8. Smooth Third-Person Orbit Camera with Ground & Water Clearance
    const horizDist = Math.cos(this.exploreCamPitch) * this.exploreCamDist;
    const vertDist = Math.sin(this.exploreCamPitch) * this.exploreCamDist;
    const desiredCamX = this.playerX - Math.sin(this.exploreCamYaw) * horizDist;
    const desiredCamZ = this.playerZ - Math.cos(this.exploreCamYaw) * horizDist;
    const camGround = this.openWorld.sampleSurface(desiredCamX, desiredCamZ, this.playerY + 4).groundY;
    const desiredCamY = Math.max(camGround + 1.05, 1.15, this.playerY + 1.85 + vertDist);

    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, desiredCamX, 10.0, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, desiredCamY, 10.0, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, desiredCamZ, 10.0, dt);
    this.camera.lookAt(this.playerX, this.playerY + 1.45, this.playerZ);

    // Track Rim & Lantern Fill Light gently around Explorer
    this.rimLight.position.set(this.playerX - 12, this.playerY + 12, this.playerZ + 14);
    this.rimLight.target.position.set(this.playerX, this.playerY + 1.2, this.playerZ);
    this.rimLight.target.updateMatrixWorld();
    this.torchFillLight.position.set(this.playerX, this.playerY + 2.8, this.playerZ);

    // 9. Feedback Timer & Throttled HUD Sync (10Hz)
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
    this.playerZ += forwardStep;
    this.runDistance = Math.floor(this.playerZ);

    this.playerX = THREE.MathUtils.damp(this.playerX, this.targetX, 16.0, dt);

    const groundY = this.getTrackGroundYAt(this.playerZ);

    if (this.isJumping) {
      this.playerY += this.jumpVelocity * dt;
      this.jumpVelocity -= this.gravity * dt;

      if (this.playerY <= groundY) {
        this.playerY = groundY;
        this.isJumping = false;
        this.jumpVelocity = 0;
      }
    } else {
      this.playerY = groundY;
    }

    if (this.isSliding) {
      this.slideTimer -= dt;
      if (this.slideTimer <= 0) {
        this.isSliding = false;
      }
    }

    if (this.invulnerableTimer > 0) {
      this.invulnerableTimer -= dt;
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
          }
        }
      });
      this.powerUpSyncAccumulator += dt;
      if (expiredAny || this.powerUpSyncAccumulator >= 0.1) {
        this.powerUpSyncAccumulator = 0;
        this.syncPowerUps();
      }
    }

    const slopePitch = this.isJumping ? 0 : this.getTrackPitchAt(this.playerZ) * 0.55;
    this.playerInstance.group.position.set(this.playerX, this.playerY, this.playerZ);
    this.playerInstance.group.rotation.x = THREE.MathUtils.damp(this.playerInstance.group.rotation.x, slopePitch, 12.0, dt);
    this.playerInstance.group.rotation.y = 0;
    this.playerInstance.group.rotation.z = (this.targetX - this.playerX) * -0.08;
    const speedRatio = this.currentSpeed / this.baseSpeed;
    this.playerInstance.animateRun(time, speedRatio, this.isJumping, this.isSliding);

    this.updateBeastPursuit(dt, time, speedRatio);

    let shakeX = 0;
    let shakeY = 0;
    if (this.cameraShakeTimer > 0) {
      this.cameraShakeTimer = Math.max(0, this.cameraShakeTimer - dt);
      const amp = this.cameraShakeTimer * 0.55;
      shakeX = Math.sin(time * 75) * amp;
      shakeY = Math.cos(time * 68) * amp * 0.7;
    }

    const camTargetX = THREE.MathUtils.damp(this.camera.position.x, this.playerX * 0.75, 8.0, dt);
    const camTargetY = THREE.MathUtils.damp(
      this.camera.position.y,
      groundY + 3.6 + Math.min(Math.max(0, this.playerY - groundY) * 0.4, 1.2),
      10.0,
      dt
    );
    const camTargetZ = this.playerZ - 5.8;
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
    this.updateObstacleCollisions();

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
        const nextSeg = this.runnerSegmentPool[segIndex % RUNNER_CYCLE_LENGTH];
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
        coin.update(time);

        const worldZ = seg.segmentZ + coin.z;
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
        if (
          Math.abs(updatedWorldZ - this.playerZ) < 1.35 &&
          Math.abs(coin.group.position.x - this.playerX) < 1.15 &&
          updatedDistY < 1.75
        ) {
          coin.collected = true;
          seg.group.remove(coin.group);
          this.runCoins += 1;
          this.playerInstance?.triggerCoinCollect();
          SoundEffects.playCoin();
        }
      }

      if (seg.powerUp && !seg.powerUp.collected) {
        seg.powerUp.update(time);
        const worldZ = seg.segmentZ + seg.powerUp.z;
        const distZ = Math.abs(worldZ - this.playerZ);
        const distX = Math.abs(seg.powerUp.group.position.x - this.playerX);
        const distY = Math.abs(seg.powerUp.group.position.y - (this.playerY + 0.9));

        if (distZ < 1.4 && distX < 1.2 && distY < 2.2) {
          seg.powerUp.collected = true;
          seg.group.remove(seg.powerUp.group);
          this.activatePowerUp(seg.powerUp.type);
        }
      }
    }
  }

  private updateObstacleCollisions() {
    if (this.activePowerUps.has('SPEED_BOOST') || this.invulnerableTimer > 0) {
      return;
    }

    for (const seg of this.segments) {
      for (const obs of seg.obstacles) {
        if (obs.passed) continue;

        const worldZ = seg.segmentZ + obs.group.position.z;
        const deltaZ = worldZ - this.playerZ;

        if (deltaZ < -1.5) {
          obs.passed = true;
          continue;
        }

        if (Math.abs(deltaZ) < 1.05) {
          const obsX = laneToWorldX(obs.lane);
          const lateralDist = Math.abs(this.playerX - obsX);

          if (lateralDist < 1.05) {
            const deckY = seg.getDeckY(obs.group.position.z);
            const relY = this.playerY - deckY;
            let collisionHit = false;

            if (obs.type === 'HURDLE_LOW' || obs.type === 'GAP_LANE') {
              if (relY < 0.65) {
                collisionHit = true;
              }
            } else if (obs.type === 'ARCH_HIGH') {
              if (!this.isSliding || relY > 0.85) {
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
    if (this.loopTimerId !== null) {
      clearTimeout(this.loopTimerId);
      this.loopTimerId = null;
    }
    window.removeEventListener('resize', this.onWindowResize);
    SoundEffects.stopJungleAmbient();
    this.renderer.dispose();
    if (this.renderer.domElement && this.renderer.domElement.parentNode) {
      this.renderer.domElement.parentNode.removeChild(this.renderer.domElement);
    }
  }
}
