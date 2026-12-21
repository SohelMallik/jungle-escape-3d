/**
 * OpenWorldRegions - Expanded Interconnected Multi-Map World for Battle World
 * Connects the central Sunstone Island seamlessly to 4 major playable regions:
 *   1. East: Whispering Redwood Forest & Ironwood Railway Station (with moving Express Train)
 *   2. North: Granite Mountain Tunnel & Frostpeak Alpine Snow Village (connected by Railway Viaduct)
 *   3. West: Redrock Canyon & Mirage Oasis Village (mesa spires, cacti, oasis pond, bazaar)
 *   4. South: Grand Ocean Causeway & South Harbor Port Village (boardwalks, sailboats, beacon)
 *
 * All maps share one continuous coordinate space and heightmap so the player can run,
 * battle, and explore seamlessly between every region without loading screens.
 */
import * as THREE from 'three';
import { buildCoin, CoinInstance } from './ProceduralAssets';
import { buildOpenWorldForkJunctions } from './ForkJunctions';
import type {
  SolidCollider,
  SurfaceType,
  WalkableDeck,
  WorldInteractable,
} from './OpenWorldBuilder';

export interface ExpandedEnemySpawn {
  id: string;
  name: string;
  x: number;
  z: number;
  patrolRadius: number;
  baseHp: number;
  damage: number;
  speed: number;
  scale: number;
  rewardCoins: number;
  isBoss: boolean;
}

export const EXPANDED_ENEMY_SPAWNS: ExpandedEnemySpawn[] = [
  {
    id: 'redwood_hunter',
    name: 'Redwood Forest Hunter',
    x: 88,
    z: 6,
    patrolRadius: 4.5,
    baseHp: 110,
    damage: 14,
    speed: 4.6,
    scale: 0.96,
    rewardCoins: 12,
    isBoss: false,
  },
  {
    id: 'railway_bandit',
    name: 'Ironwood Rail Bandit',
    x: 118,
    z: -4,
    patrolRadius: 4.2,
    baseHp: 125,
    damage: 16,
    speed: 4.8,
    scale: 1.0,
    rewardCoins: 15,
    isBoss: false,
  },
  {
    id: 'tunnel_brute',
    name: 'Granite Tunnel Brute',
    x: 0,
    z: -80,
    patrolRadius: 3.4,
    baseHp: 135,
    damage: 17,
    speed: 4.4,
    scale: 1.06,
    rewardCoins: 16,
    isBoss: false,
  },
  {
    id: 'frostpeak_champion',
    name: 'Frostpeak Alpine Champion',
    x: 12,
    z: -112,
    patrolRadius: 4.5,
    baseHp: 210,
    damage: 21,
    speed: 4.9,
    scale: 1.22,
    rewardCoins: 28,
    isBoss: true,
  },
  {
    id: 'canyon_raider',
    name: 'Redrock Canyon Raider',
    x: -94,
    z: 4,
    patrolRadius: 4.5,
    baseHp: 120,
    damage: 15,
    speed: 4.7,
    scale: 0.98,
    rewardCoins: 14,
    isBoss: false,
  },
  {
    id: 'harbor_captain',
    name: 'South Harbor Corsair',
    x: 8,
    z: 98,
    patrolRadius: 4.2,
    baseHp: 145,
    damage: 17,
    speed: 4.8,
    scale: 1.05,
    rewardCoins: 18,
    isBoss: false,
  },
];

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483647;
  };
}

/**
 * Blends the 4 interconnected outer continents & landforms into the central island heightmap.
 * Keeps every shoreline, bridge landing, tunnel floor, and railway terrace exact!
 */
export function applyExpandedRegionHeights(x: number, z: number, baseH: number): number {
  let h = baseH;

  // --- 1. EAST CONTINENT: Whispering Redwood Forest & Ironwood Railway (x: 68..156, z: -56..56) ---
  const eastDist = Math.hypot((x - 112) * 0.85, z * 1.05);
  let eastH = 2.65 * (1 - smoothstep(34, 58, eastDist)) - 2.0 * smoothstep(48, 72, eastDist);
  if (eastDist < 52) {
    // Gentle forest knolls on outer edges while keeping road/railway flat
    const knoll = Math.sin(x * 0.06) * Math.cos(z * 0.07) * 1.1;
    eastH += knoll * smoothstep(0.5, 2.2, eastH);

    // Flatten railway corridor (x: 118..140, z: -96..46)
    const railFlatX = 1 - smoothstep(10, 18, Math.abs(x - 126));
    const railFlatZ = 1 - smoothstep(42, 54, Math.abs(z));
    eastH = THREE.MathUtils.lerp(eastH, 2.4, railFlatX * railFlatZ * 0.95);

    // Flatten forest main trail around z = 0
    const roadFlatZ = 1 - smoothstep(4.5, 10.5, Math.abs(z));
    eastH = THREE.MathUtils.lerp(eastH, 2.35, roadFlatZ * smoothstep(66, 76, x));
  }
  h = Math.max(h, eastH);

  // --- 2. NORTH CONTINENT: Frostpeak Alpine Snow Valley & Mountain Village (x: -54..66, z: -158..-66) ---
  const northDist = Math.hypot((x - 6) * 0.78, (z + 110) * 1.05);
  let northH = 3.2 * (1 - smoothstep(34, 58, northDist)) - 1.8 * smoothstep(48, 72, northDist);
  if (northDist < 58) {
    // Surrounding scenic alpine mountain peaks along the far northern backdrop
    const p1 = Math.hypot(x + 28, z + 138);
    northH += 16.5 * Math.exp(-(p1 * p1) / 380);
    const p2 = Math.hypot(x - 24, z + 142);
    northH += 18.0 * Math.exp(-(p2 * p2) / 420);
    const p3 = Math.hypot(x - 54, z + 122);
    northH += 12.5 * Math.exp(-(p3 * p3) / 320);

    // Flatten central Frostpeak Village valley floor (x: -24..28, z: -124..-76)
    const valleyFlatX = 1 - smoothstep(18, 30, Math.abs(x));
    const valleyFlatZ = 1 - smoothstep(18, 28, Math.abs(z + 100));
    northH = THREE.MathUtils.lerp(northH, 2.6, valleyFlatX * valleyFlatZ);
  }
  h = Math.max(h, northH);

  // --- 3. Keep Mountain Tunnel Corridor flat & clear straight from Temple Terrace (-36) to Frostpeak (-76) ---
  if (z < -30 && z > -80 && Math.abs(x) < 11) {
    const tunnelFloorMask = 1 - smoothstep(5.5, 10.5, Math.abs(x));
    h = THREE.MathUtils.lerp(h, 2.45, tunnelFloorMask);
  }

  // --- 4. WEST CONTINENT: Redrock Desert Canyon & Mirage Oasis (x: -156..-68, z: -56..56) ---
  const westDist = Math.hypot((x + 112) * 0.85, z * 1.0);
  let westH = 2.6 * (1 - smoothstep(34, 58, westDist)) - 2.0 * smoothstep(48, 72, westDist);
  if (westDist < 54) {
    // Terraced canyon mesa hills around perimeter
    const m1 = Math.hypot(x + 132, z + 24);
    westH += 9.5 * Math.exp(-(m1 * m1) / 260);
    const m2 = Math.hypot(x + 126, z - 28);
    westH += 8.2 * Math.exp(-(m2 * m2) / 240);

    // Flatten Mirage Oasis Village & East-West Canyon Road
    const oasisFlat = 1 - smoothstep(14, 24, Math.hypot(x + 104, z));
    westH = THREE.MathUtils.lerp(westH, 2.35, oasisFlat);
    const westRoadFlat = 1 - smoothstep(4.5, 10.5, Math.abs(z));
    westH = THREE.MathUtils.lerp(westH, 2.35, westRoadFlat * smoothstep(-66, -78, x));

    // Carve small turquoise Oasis Pond centered at (-118, -14)
    const oasisPond = 1 - smoothstep(4.5, 8.2, Math.hypot(x + 118, z + 14));
    westH = THREE.MathUtils.lerp(westH, -0.7, oasisPond);
  }
  h = Math.max(h, westH);

  // --- 5. SOUTH HARBOR PORT ISLAND (x: -44..44, z: 74..136) ---
  const southDist = Math.hypot(x * 0.78, (z - 102) * 1.15);
  let southH = 2.55 * (1 - smoothstep(24, 42, southDist)) - 2.0 * smoothstep(34, 54, southDist);
  if (southDist < 38) {
    const flatPort = 1 - smoothstep(16, 26, Math.hypot(x, z - 100));
    southH = THREE.MathUtils.lerp(southH, 2.2, flatPort);
  }
  h = Math.max(h, southH);

  // Keep slight scenic water channels between central island and outer regions so bridges shine!
  // East river channel near x = 62
  if (Math.abs(z) < 42 && x > 54 && x < 70) {
    const ch = 1 - smoothstep(3.0, 7.5, Math.abs(x - 62));
    h = THREE.MathUtils.lerp(h, -1.25, ch * (1 - smoothstep(12, 22, Math.abs(z))));
  }
  // West strait channel near x = -58
  if (Math.abs(z) < 42 && x < -50 && x > -68) {
    const ch = 1 - smoothstep(3.0, 7.8, Math.abs(x + 59));
    h = THREE.MathUtils.lerp(h, -1.35, ch * (1 - smoothstep(12, 22, Math.abs(z))));
  }

  // Flatten East highway approach (x: 26..52, z ≈ 0) so road sits cleanly on terrain with zero clipping
  if (x > 24 && x < 54 && Math.abs(z) < 9.5) {
    const rxMask = smoothstep(24, 28, x) * (1 - smoothstep(50, 54, x));
    const rzMask = 1 - smoothstep(3.8, 9.2, Math.abs(z));
    h = THREE.MathUtils.lerp(h, 2.42, rxMask * rzMask);
  }
  // Flatten West highway approach (x: -46..-12, z ≈ 0) so road sits cleanly on terrain with zero clipping
  if (x > -48 && x < -10 && Math.abs(z) < 9.5) {
    const rxMask = smoothstep(-48, -44, x) * (1 - smoothstep(-16, -10, x));
    const rzMask = 1 - smoothstep(3.8, 9.2, Math.abs(z));
    h = THREE.MathUtils.lerp(h, 2.42, rxMask * rzMask);
  }

  return h;
}

/**
 * Applies rich biome vertex colors for every expanded region (forest moss, gravel ballast,
 * snow valley, redrock sandstone canyon, oasis sand, and harbor shore).
 */
export function applyExpandedRegionColor(
  vx: number,
  vz: number,
  vy: number,
  colTmp: THREE.Color
): void {
  // Alpine Snow Valley (North)
  if (vz < -70) {
    const snowBlend = smoothstep(-68, -82, vz) * smoothstep(0.6, 2.4, vy);
    colTmp.lerp(new THREE.Color('#dce8f4'), snowBlend * 0.92);
    return;
  }

  // Redrock Desert Canyon (West)
  if (vx < -64) {
    const canyonBlend = smoothstep(-60, -76, vx) * smoothstep(-0.3, 1.0, vy);
    const strata = vy > 5.0 ? new THREE.Color('#a44c2e') : new THREE.Color('#d28f57');
    colTmp.lerp(strata, canyonBlend * 0.92);
    return;
  }

  // Whispering Redwood Forest & Ironwood Railway (East)
  if (vx > 64) {
    const forestBlend = smoothstep(62, 76, vx) * smoothstep(0.4, 1.6, vy);
    if (vx > 116 && vx < 138 && Math.abs(vz) < 48) {
      // Railway crushed granite gravel ballast
      colTmp.lerp(new THREE.Color('#6b7280'), 0.85);
    } else {
      colTmp.lerp(new THREE.Color('#2d5a2e'), forestBlend * 0.72);
    }
    return;
  }

  // South Harbor Port Island
  if (vz > 70 && Math.abs(vx) < 46 && vy > 0.2) {
    const harborMix = smoothstep(72, 84, vz);
    colTmp.lerp(new THREE.Color('#cbb68a'), harborMix * 0.48);
  }
}

export function getExpandedLocationName(x: number, z: number, surfaceType: SurfaceType): string | null {
  if (Math.abs(x) < 7.5 && z < -40 && z > -73) return 'Granite Mountain Tunnel';
  if (Math.abs(x) <= 22 && z <= -75 && z >= -100) return 'Frostpeak 2-Way Fork';
  if (x < -22 && x >= -104 && Math.abs(z + 96) < 8) return 'Alpine-Canyon Skybridge';
  if (z < -72 && x > -56 && x < 62) {
    if (surfaceType === 'BRIDGE' && x > 22) return 'Highland Railway Viaduct';
    return 'Frostpeak Alpine Village';
  }
  if (x > 22 && x < 138 && Math.abs(z + 96) < 10) return 'Highland Railway Viaduct';
  if (x >= 74 && x <= 104 && Math.abs(z) < 22) return 'Redwood 3-Way Fork';
  if (x >= 56 && x <= 96 && z >= 20 && z <= 46 && surfaceType === 'BRIDGE') return 'Redwood Coast Bridge';
  if (x >= 106 && Math.abs(z) < 58) return 'Ironwood Railway Station';
  if (x >= 68 && x < 106 && Math.abs(z) < 58) return 'Whispering Redwood Forest';
  if (x >= 52 && x <= 72 && Math.abs(z) < 6 && surfaceType === 'BRIDGE') return 'Timber Forest Bridge';
  if (x <= -66 && Math.abs(z) < 58) {
    if (Math.hypot(x + 118, z + 14) < 12) return 'Mirage Desert Oasis';
    return 'Redrock Canyon Village';
  }
  if (x <= -45 && x >= -70 && Math.abs(z) < 6 && surfaceType === 'BRIDGE') return 'West Canyon Arch Bridge';
  if (z > 76 && Math.abs(x) < 48) return 'South Harbor Port Village';
  if (surfaceType === 'BRIDGE') {
    if (Math.abs(x + 11.8) < 5 && z >= 50 && z <= 90) return 'Grand Ocean Causeway';
    if (z >= 80 && z <= 104 && x < -16) return 'Sunset Reef Bridge';
    if (Math.abs(x - 54) < 6 && z >= 46 && z <= 92) return 'Lighthouse Sea Bridge';
  }
  return null;
}

export interface ExpandedRegionsContext {
  group: THREE.Group;
  decks: WalkableDeck[];
  colliders: SolidCollider[];
  interactables: WorldInteractable[];
  coins: CoinInstance[];
  nightWindowMats: THREE.MeshStandardMaterial[];
  roadMat: THREE.MeshStandardMaterial;
  woodBridgeMat: THREE.MeshStandardMaterial;
  stoneBridgeMat: THREE.MeshStandardMaterial;
  rockMat: THREE.MeshStandardMaterial;
  plasterMat: THREE.MeshStandardMaterial;
  roofMat: THREE.MeshStandardMaterial;
  trunkMat: THREE.MeshStandardMaterial;
  getTerrainHeight: (x: number, z: number) => number;
}

export interface ExpandedRegionsAnimation {
  animate: (time: number, dt: number, isNight: boolean) => void;
}

export function buildExpandedRegions(ctx: ExpandedRegionsContext): ExpandedRegionsAnimation {
  const {
    group,
    decks,
    colliders,
    interactables,
    coins,
    nightWindowMats,
    roadMat,
    woodBridgeMat,
    stoneBridgeMat,
    rockMat,
    plasterMat,
    roofMat,
    trunkMat,
    getTerrainHeight,
  } = ctx;

  const rand = seededRand(88421);
  const regionGroup = new THREE.Group();
  regionGroup.name = 'expanded_interconnected_regions';
  group.add(regionGroup);

  const railSteelMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.85, roughness: 0.28 });
  const sleeperMat = new THREE.MeshStandardMaterial({ color: 0x452c1e, roughness: 0.92 });
  const redwoodBarkMat = new THREE.MeshStandardMaterial({ color: 0x5d2e1f, roughness: 0.92 });
  const pineLeafMat = new THREE.MeshStandardMaterial({ color: 0x1e5631, roughness: 0.85 });
  const snowPineMat = new THREE.MeshStandardMaterial({ color: 0x2d6a4f, roughness: 0.82 });
  const snowCapMat = new THREE.MeshStandardMaterial({ color: 0xeaf4ff, roughness: 0.65 });
  const redrockMat = new THREE.MeshStandardMaterial({ color: 0xa44c2e, roughness: 0.92 });
  const cactusMat = new THREE.MeshStandardMaterial({ color: 0x3b7a38, roughness: 0.85 });
  const timberDarkMat = new THREE.MeshStandardMaterial({ color: 0x5a3825, roughness: 0.88 });
  const sailMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.72, side: THREE.DoubleSide });
  const lampGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfff3c4,
    emissive: 0xffa726,
    emissiveIntensity: 0.85,
  });
  nightWindowMats.push(lampGlowMat);

  // Reusable helpers
  const addWalkableRoad = (
    id: string,
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    width: number,
    heightSpec: number | null | ((x: number, z: number) => number),
    mat: THREE.Material,
    surfaceType: SurfaceType,
    withRailing: boolean = false
  ) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const steps = Math.max(1, Math.ceil(len / 8));
    const angle = Math.atan2(dx, dz);
    const dirX = len > 1e-4 ? dx / len : 0;
    const dirZ = len > 1e-4 ? dz / len : 1;

    const sampleY = (x: number, z: number) => {
      if (typeof heightSpec === 'function') return heightSpec(x, z);
      if (heightSpec !== null) return heightSpec;
      return Math.max(0.25, getTerrainHeight(x, z)) + 0.08;
    };

    for (let i = 0; i < steps; i++) {
      const t0 = i / steps;
      const t1 = (i + 1) / steps;
      const t = (t0 + t1) * 0.5;
      const sx = x1 + dx * t;
      const sz = z1 + dz * t;
      const y0 = sampleY(x1 + dx * t0, z1 + dz * t0);
      const y1 = sampleY(x1 + dx * t1, z1 + dz * t1);
      const sy = (y0 + y1) * 0.5;
      const stepSpan = len / steps;
      const pitch = Math.atan2(y1 - y0, stepSpan);
      const segLen = Math.hypot(stepSpan, y1 - y0) + 0.35;

      const slab = new THREE.Mesh(new THREE.BoxGeometry(width, 0.32, segLen), mat);
      slab.position.set(sx, sy - 0.14, sz);
      slab.rotation.order = 'YXZ';
      slab.rotation.y = angle;
      slab.rotation.x = -pitch;
      slab.receiveShadow = true;
      regionGroup.add(slab);

      if (withRailing) {
        for (const side of [-1, 1]) {
          const rx = sx + Math.cos(angle) * side * (width * 0.48);
          const rz = sz - Math.sin(angle) * side * (width * 0.48);
          const rail = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.9, segLen), timberDarkMat);
          rail.position.set(rx, sy + 0.45, rz);
          rail.rotation.order = 'YXZ';
          rail.rotation.y = angle;
          rail.rotation.x = -pitch;
          regionGroup.add(rail);
        }
        // Support piers down into ocean/valley
        if (i % 2 === 0) {
          for (const side of [-1, 1]) {
            const px = sx + Math.cos(angle) * side * (width * 0.42);
            const pz = sz - Math.sin(angle) * side * (width * 0.42);
            const pier = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 10, 8), stoneBridgeMat);
            pier.position.set(px, sy - 5.0, pz);
            regionGroup.add(pier);
          }
        }
      }
    }

    const isAxisX = Math.abs(dx) >= Math.abs(dz);
    const padX = isAxisX ? 0.5 : width * 0.54;
    const padZ = isAxisX ? width * 0.54 : 0.5;
    decks.push({
      id,
      minX: Math.min(x1, x2) - padX,
      maxX: Math.max(x1, x2) + padX,
      minZ: Math.min(z1, z2) - padZ,
      maxZ: Math.max(z1, z2) + padZ,
      surfaceType,
      heightAt: (px, pz) => {
        if (typeof heightSpec === 'function') {
          const proj = Math.max(0, Math.min(len, (px - x1) * dirX + (pz - z1) * dirZ));
          return sampleY(x1 + dirX * proj, z1 + dirZ * proj);
        }
        return sampleY(px, pz);
      },
    });

    // Subtle lantern posts along longer bridges
    if (withRailing && len > 18) {
      const lampCount = Math.floor(len / 14);
      for (let l = 1; l <= lampCount; l++) {
        const t = l / (lampCount + 1);
        const lx = x1 + dx * t + Math.cos(angle) * (width * 0.46);
        const lz = z1 + dz * t - Math.sin(angle) * (width * 0.46);
        const ly = sampleY(lx, lz);
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.8, 6), timberDarkMat);
        post.position.set(lx, ly + 1.4, lz);
        regionGroup.add(post);
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), lampGlowMat);
        bulb.position.set(lx, ly + 2.85, lz);
        regionGroup.add(bulb);
      }
    }
  };

  const addHouse = (
    x: number,
    z: number,
    w: number,
    h: number,
    d: number,
    wallMat: THREE.Material,
    topMat: THREE.Material,
    snowRoof: boolean = false,
    yaw: number = 0
  ) => {
    const gy = Math.max(0.2, getTerrainHeight(x, z));
    const house = new THREE.Group();
    house.position.set(x, gy, z);
    house.rotation.y = yaw;

    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
    body.position.y = h * 0.5;
    body.castShadow = true;
    body.receiveShadow = true;
    house.add(body);

    const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.78, h * 0.62, 4), topMat);
    roof.position.y = h + h * 0.3;
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = true;
    house.add(roof);

    if (snowRoof) {
      const snowCap = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.72, h * 0.38, 4), snowCapMat);
      snowCap.position.y = h + h * 0.44;
      snowCap.rotation.y = Math.PI / 4;
      house.add(snowCap);
    }

    // Glowing windows on front & back
    const winGeo = new THREE.PlaneGeometry(0.95, 0.95);
    for (const side of [-1, 1]) {
      const win = new THREE.Mesh(winGeo, lampGlowMat);
      win.position.set(0, h * 0.58, side * (d * 0.5 + 0.03));
      win.rotation.y = side > 0 ? 0 : Math.PI;
      house.add(win);
    }
    regionGroup.add(house);

    colliders.push({
      type: 'BOX',
      x,
      z,
      halfW: w * 0.52,
      halfD: d * 0.52,
      minY: gy - 0.5,
      maxY: gy + h + 2,
    });
  };

  const addCoinLine = (coords: Array<[number, number, number | null]>) => {
    coords.forEach(([cx, cz, overrideY]) => {
      const cy = (overrideY !== null ? overrideY : getTerrainHeight(cx, cz)) + 0.85;
      const coin = buildCoin(0, cy, cz);
      coin.group.position.set(cx, cy, cz);
      regionGroup.add(coin.group);
      coins.push(coin);
    });
  };

  const addShrine = (id: string, title: string, x: number, z: number, colorHex: number, coinsReward: number) => {
    const sy = Math.max(0.3, getTerrainHeight(x, z));
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.35, 0.55, 8), stoneBridgeMat);
    base.position.set(x, sy + 0.25, z);
    regionGroup.add(base);

    const crystalMat = new THREE.MeshStandardMaterial({
      color: colorHex,
      emissive: colorHex,
      emissiveIntensity: 0.75,
      roughness: 0.2,
    });
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 0), crystalMat);
    crystal.position.set(x, sy + 1.55, z);
    regionGroup.add(crystal);

    const item: WorldInteractable = {
      id,
      title,
      promptLabel: `Activate ${title}`,
      x,
      y: sy,
      z,
      radius: 3.4,
      completed: false,
      rewardCoins: coinsReward,
      feedbackText: `${title} Activated! (+${coinsReward} Gold)`,
      onActivate: () => {
        crystalMat.emissiveIntensity = 2.0;
        crystal.scale.setScalar(1.25);
      },
    };
    interactables.push(item);
  };

  const addPortalArch = (x: number, z: number, rotY: number, accentHex: number) => {
    const py = Math.max(0.2, getTerrainHeight(x, z));
    const arch = new THREE.Group();
    arch.position.set(x, py, z);
    arch.rotation.y = rotY;
    for (const s of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.75, 5.2, 0.75), stoneBridgeMat);
      p.position.set(s * 3.1, 2.6, 0);
      p.castShadow = true;
      arch.add(p);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.85, 0.95), timberDarkMat);
    beam.position.set(0, 5.2, 0);
    arch.add(beam);

    const crestMat = new THREE.MeshBasicMaterial({ color: accentHex });
    const crest = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), crestMat);
    crest.position.set(0, 6.0, 0);
    arch.add(crest);
    regionGroup.add(arch);
  };

  // =========================================================================
  // 1. CONNECTING BRIDGES & INTER-REGION HIGHWAYS
  // =========================================================================
  // East: Central Forest Road -> Timber Forest Bridge -> Redwood Forest -> Ironwood Railway
  const eastRoadStartY = Math.max(2.2, getTerrainHeight(26, 0) + 0.08);
  addWalkableRoad(
    'east_forest_road_a',
    26,
    0,
    53,
    0,
    5.2,
    (x) => {
      const t = Math.max(0, Math.min(1, (x - 26) / 27));
      return THREE.MathUtils.lerp(eastRoadStartY, 2.55, t);
    },
    roadMat,
    'ROAD'
  );
  addWalkableRoad('timber_forest_bridge', 52, 0, 74, 0, 5.4, 2.55, woodBridgeMat, 'BRIDGE', true);
  // 3-Way Asphalt Fork (73..112, 0) replaces the plain road stretch and branches North / Straight / South
  addWalkableRoad('redwood_station_entry', 112, 0, 122, 0, 5.2, null, roadMat, 'ROAD');
  addPortalArch(74, 0, Math.PI / 2, 0x22c55e);

  // North: Temple Summit -> Granite Mountain Tunnel -> Frostpeak Alpine Snow Village
  const tunnelApproachStartY = Math.max(2.4, getTerrainHeight(0, -27.5) + 0.08);
  addWalkableRoad(
    'north_tunnel_approach',
    0,
    -27.5,
    0,
    -42.5,
    5.6,
    (_x, z) => {
      const t = Math.max(0, Math.min(1, (-27.5 - z) / 15.0));
      return THREE.MathUtils.lerp(tunnelApproachStartY, 2.55, t);
    },
    roadMat,
    'ROAD'
  );
  addWalkableRoad('granite_tunnel_floor', 0, -42, 0, -76, 6.8, 2.55, stoneBridgeMat, 'ROAD');
  const alpineRoadEndY = Math.max(2.4, getTerrainHeight(0, -112) + 0.08);
  addWalkableRoad(
    'alpine_village_road',
    0,
    -75.5,
    0,
    -112,
    5.4,
    (_x, z) => {
      const t = Math.max(0, Math.min(1, (-75.5 - z) / 36.5));
      return THREE.MathUtils.lerp(2.55, alpineRoadEndY, t);
    },
    roadMat,
    'ROAD'
  );
  addPortalArch(0, -42, 0, 0x38bdf8);

  // North-East Loop: Frostpeak Village -> Highland Railway Viaduct -> Ironwood Railway Station
  const alpineRampStartY = Math.max(2.5, getTerrainHeight(4, -104) + 0.08);
  const viaductEndRoadY = Math.max(2.48, getTerrainHeight(124, -36) + 0.08);
  addWalkableRoad(
    'alpine_to_viaduct_ramp',
    4,
    -104,
    22,
    -96,
    5.0,
    (x, z) => {
      const dx = 18;
      const dz = 8;
      const t = Math.max(0, Math.min(1, ((x - 4) * dx + (z + 104) * dz) / (dx * dx + dz * dz)));
      return THREE.MathUtils.lerp(alpineRampStartY, 4.4, t);
    },
    roadMat,
    'ROAD'
  );
  addWalkableRoad('highland_viaduct_bridge', 20, -96, 126, -96, 5.2, 4.4, stoneBridgeMat, 'BRIDGE', true);
  addWalkableRoad(
    'viaduct_to_station_road',
    124,
    -96,
    124,
    -36,
    5.2,
    (_x, z) => {
      const t = Math.max(0, Math.min(1, (z + 96) / 60));
      return THREE.MathUtils.lerp(4.4, viaductEndRoadY, t);
    },
    roadMat,
    'ROAD'
  );
  // Smooth road connecting viaduct ramp end straight down to Ironwood main road (z = 0)
  addWalkableRoad(
    'station_north_connector',
    124,
    -36.5,
    122,
    0,
    5.2,
    (_x, z) => {
      const t = Math.max(0, Math.min(1, (z + 36.5) / 36.5));
      return THREE.MathUtils.lerp(viaductEndRoadY, Math.max(2.4, getTerrainHeight(122, 0) + 0.08), t);
    },
    roadMat,
    'ROAD'
  );

  // West: Lake Trail -> West Canyon Arch Bridge -> Redrock Canyon & Mirage Oasis
  const westApproachStartY = Math.max(2.2, getTerrainHeight(-18, 0) + 0.08);
  addWalkableRoad(
    'west_lake_approach',
    -18,
    0,
    -47,
    0,
    5.0,
    (x) => {
      const t = Math.max(0, Math.min(1, (-18 - x) / 29));
      return THREE.MathUtils.lerp(westApproachStartY, 2.55, t);
    },
    roadMat,
    'ROAD'
  );
  addWalkableRoad('west_canyon_bridge', -46, 0, -72, 0, 5.2, 2.55, stoneBridgeMat, 'BRIDGE', true);
  addWalkableRoad('canyon_main_road', -71, 0, -112, 0, 5.2, null, roadMat, 'ROAD');
  addPortalArch(-72, 0, Math.PI / 2, 0xf97316);

  // South: Harbor Pier (y=1.5) -> Smooth Ramp -> Grand Ocean Causeway -> South Harbor Port Village (z=96)
  addWalkableRoad(
    'grand_ocean_causeway',
    -11.8,
    48,
    -11.8,
    96,
    5.0,
    (_x, z) => {
      if (z <= 58) {
        const t = Math.max(0, Math.min(1, (z - 48) / 10));
        return THREE.MathUtils.lerp(1.5, 2.35, t);
      }
      return 2.35;
    },
    woodBridgeMat,
    'BRIDGE',
    true
  );
  const lhBridgeStartY = Math.max(1.2, getTerrainHeight(54, 42) + 0.08);
  addWalkableRoad(
    'lighthouse_sea_bridge',
    54,
    42,
    54,
    96,
    4.6,
    (_x, z) => {
      if (z <= 50) {
        const t = Math.max(0, Math.min(1, (z - 42) / 8));
        return THREE.MathUtils.lerp(lhBridgeStartY, 2.35, t);
      }
      return 2.35;
    },
    woodBridgeMat,
    'BRIDGE',
    true
  );
  addWalkableRoad('port_east_connector', 18, 96, 56, 96, 4.6, 2.35, woodBridgeMat, 'BRIDGE', true);
  // West-South Ring: Mirage Oasis -> Sunset Reef Bridge -> South Harbor Port Village
  addWalkableRoad('canyon_south_road', -100, 0, -100, 44, 5.0, null, roadMat, 'ROAD');
  addWalkableRoad('sunset_reef_bridge', -100, 42, -98, 96, 4.8, 2.35, woodBridgeMat, 'BRIDGE', true);
  addWalkableRoad('sunset_reef_east', -98, 96, -24, 96, 4.8, 2.35, woodBridgeMat, 'BRIDGE', true);

  // =========================================================================
  // 2. GRANITE MOUNTAIN TUNNEL (Walkable Vaulted Rock Tunnel!)
  // =========================================================================
  const tunnelGroup = new THREE.Group();
  const tunnelLen = 32;
  const tunnelCenterZ = -58;
  const archGeo = new THREE.CylinderGeometry(5.6, 5.6, tunnelLen, 14, 1, true, 0, Math.PI);
  archGeo.rotateX(Math.PI / 2);
  archGeo.rotateZ(Math.PI / 2);
  const tunnelArchMat = new THREE.MeshStandardMaterial({
    color: 0x4b5563,
    roughness: 0.92,
    side: THREE.DoubleSide,
  });
  const archMesh = new THREE.Mesh(archGeo, tunnelArchMat);
  archMesh.position.set(0, 2.55, tunnelCenterZ);
  tunnelGroup.add(archMesh);

  // Exterior rocky ridge cap so the tunnel clearly cuts straight through a mountain!
  const ridgeCap = new THREE.Mesh(new THREE.BoxGeometry(16, 4.8, tunnelLen - 1.5), rockMat);
  ridgeCap.position.set(0, 9.2, tunnelCenterZ);
  ridgeCap.castShadow = true;
  tunnelGroup.add(ridgeCap);

  // Warm interior ceiling lights every 7.5m
  for (let lz = -46; lz >= -70; lz -= 8) {
    const lightFixture = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.25, 0.5), lampGlowMat);
    lightFixture.position.set(0, 7.6, lz);
    tunnelGroup.add(lightFixture);
  }
  regionGroup.add(tunnelGroup);

  // Sidewall colliders so player stays smoothly inside tunnel walls
  colliders.push(
    { type: 'BOX', x: -5.4, z: tunnelCenterZ, halfW: 0.6, halfD: tunnelLen * 0.5, minY: 2.0, maxY: 8.5 },
    { type: 'BOX', x: 5.4, z: tunnelCenterZ, halfW: 0.6, halfD: tunnelLen * 0.5, minY: 2.0, maxY: 8.5 }
  );

  // =========================================================================
  // 3. EAST: DENSE REDWOOD FOREST (Instanced Tall Pines + Fallen Logs)
  // =========================================================================
  const redwoodCoords: Array<{ x: number; z: number; scale: number }> = [];
  for (let i = 0; i < 65; i++) {
    const tx = 72 + rand() * 38;
    const tz = (rand() - 0.5) * 76;
    if (Math.abs(tz) < 6.2) continue; // Keep road clear
    if (tx > 74 && tx < 108 && Math.abs(tz) < 28) continue; // Keep 3-Way Asphalt Fork clear
    const ty = getTerrainHeight(tx, tz);
    if (ty > 0.7) {
      redwoodCoords.push({ x: tx, z: tz, scale: 0.85 + rand() * 0.7 });
    }
  }
  const pineTrunkGeo = new THREE.CylinderGeometry(0.28, 0.44, 7.5, 6);
  const pineCrownGeo = new THREE.ConeGeometry(2.35, 6.2, 6);
  const dummy = new THREE.Object3D();

  const rwTrunks = new THREE.InstancedMesh(pineTrunkGeo, redwoodBarkMat, redwoodCoords.length);
  const rwCrowns = new THREE.InstancedMesh(pineCrownGeo, pineLeafMat, redwoodCoords.length);
  redwoodCoords.forEach((t, i) => {
    const gy = getTerrainHeight(t.x, t.z);
    dummy.position.set(t.x, gy + 3.6 * t.scale, t.z);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.setScalar(t.scale);
    dummy.updateMatrix();
    rwTrunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(t.x, gy + 8.1 * t.scale, t.z);
    dummy.updateMatrix();
    rwCrowns.setMatrixAt(i, dummy.matrix);

    if (i % 2 === 0) {
      colliders.push({ type: 'CYLINDER', x: t.x, z: t.z, radius: 0.55 * t.scale, minY: gy, maxY: gy + 6 });
    }
  });
  rwTrunks.instanceMatrix.needsUpdate = true;
  rwCrowns.instanceMatrix.needsUpdate = true;
  regionGroup.add(rwTrunks, rwCrowns);

  // =========================================================================
  // 4. EAST: IRONWOOD RAILWAY STATION + DUAL TRACKS + ANIMATED EXPRESS TRAIN
  // =========================================================================
  const railZStart = -92;
  const railZEnd = 44;
  const railLen = railZEnd - railZStart;
  const railCenterZ = (railZStart + railZEnd) * 0.5;
  const railBaseY = 2.48;

  // Dual parallel tracks (inner parked track x=122, outer moving express track x=132)
  for (const trackX of [122, 132]) {
    for (const offset of [-0.95, 0.95]) {
      const steel = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, railLen), railSteelMat);
      steel.position.set(trackX + offset, railBaseY + 0.12, railCenterZ);
      regionGroup.add(steel);
    }
  }

  // Instanced wooden sleepers (1 draw call for 136 sleepers!)
  const sleeperCount = Math.floor(railLen / 2.0) * 2;
  const sleeperInst = new THREE.InstancedMesh(new THREE.BoxGeometry(2.6, 0.14, 0.34), sleeperMat, sleeperCount);
  let sIdx = 0;
  for (const trackX of [122, 132]) {
    for (let rz = railZStart; rz < railZEnd; rz += 2.0) {
      if (sIdx >= sleeperCount) break;
      dummy.position.set(trackX, railBaseY + 0.04, rz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      sleeperInst.setMatrixAt(sIdx++, dummy.matrix);
    }
  }
  sleeperInst.instanceMatrix.needsUpdate = true;
  regionGroup.add(sleeperInst);

  // Vintage Timber Station Depot & Walkable Raised Platform
  const stationPlat = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.45, 22), woodBridgeMat);
  stationPlat.position.set(114.5, 2.655, 0);
  stationPlat.receiveShadow = true;
  regionGroup.add(stationPlat);
  decks.push({
    id: 'ironwood_station_platform',
    minX: 111.2,
    maxX: 117.8,
    minZ: -11,
    maxZ: 11,
    surfaceType: 'BRIDGE',
    heightAt: () => 2.88,
  });
  // Place Station Depot north of the z=0 main road so players run straight onto the platform
  addHouse(110.5, -13.5, 5.2, 4.4, 9.5, plasterMat, roofMat, false, 0);
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.3, 20), timberDarkMat);
  canopy.position.set(114.5, 6.2, 0);
  regionGroup.add(canopy);
  for (const pz of [-8.5, -3.8, 3.8, 8.5]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 3.35, 6), timberDarkMat);
    post.position.set(116.8, 4.55, pz);
    regionGroup.add(post);
  }

  // Animated 3D Steam-Express Train gliding smoothly along outer railway track (x = 132)
  const trainGroup = new THREE.Group();
  const locoMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, metalness: 0.45, roughness: 0.4 });
  const trimGoldMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.75, roughness: 0.3 });
  const carRedMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, metalness: 0.35, roughness: 0.5 });

  // Locomotive
  const locoBody = new THREE.Mesh(new THREE.BoxGeometry(2.5, 2.8, 6.2), locoMat);
  locoBody.position.set(0, 1.55, 0);
  locoBody.castShadow = true;
  trainGroup.add(locoBody);
  const funnel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.24, 1.1, 8), timberDarkMat);
  funnel.position.set(0, 3.4, 2.0);
  trainGroup.add(funnel);
  const headlamp = new THREE.Mesh(new THREE.SphereGeometry(0.34, 8, 8), lampGlowMat);
  headlamp.position.set(0, 2.2, 3.15);
  trainGroup.add(headlamp);
  const bumper = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.45, 0.45), trimGoldMat);
  bumper.position.set(0, 0.55, 3.2);
  trainGroup.add(bumper);

  // Two Passenger Cars trailing behind locomotive
  for (let c = 1; c <= 2; c++) {
    const car = new THREE.Mesh(new THREE.BoxGeometry(2.45, 2.6, 5.8), carRedMat);
    car.position.set(0, 1.45, -c * 6.8);
    car.castShadow = true;
    trainGroup.add(car);
    const roofCap = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.25, 6.0), trimGoldMat);
    roofCap.position.set(0, 2.82, -c * 6.8);
    trainGroup.add(roofCap);
  }
  trainGroup.position.set(132, railBaseY + 0.1, -30);
  regionGroup.add(trainGroup);

  // =========================================================================
  // 5. NORTH: FROSTPEAK ALPINE SNOW VILLAGE
  // =========================================================================
  addHouse(-12, -104, 6.2, 4.6, 5.8, timberDarkMat, snowPineMat, true, 0.35);
  addHouse(14, -108, 6.8, 4.8, 6.2, timberDarkMat, snowPineMat, true, -0.4);
  addHouse(-6, -120, 5.8, 4.2, 5.6, plasterMat, roofMat, true, 0.12);
  addHouse(22, -118, 6.0, 4.5, 5.4, timberDarkMat, snowPineMat, true, -0.5);

  const snowTreeCoords: Array<{ x: number; z: number; scale: number }> = [];
  for (let i = 0; i < 42; i++) {
    const sx = (rand() - 0.5) * 78;
    const sz = -78 - rand() * 54;
    if (Math.abs(sx) < 10 && sz > -114) continue;
    if (Math.abs(sx) < 25 && sz <= -76 && sz >= -104) continue; // Keep 2-Way Asphalt Fork clear
    const sy = getTerrainHeight(sx, sz);
    if (sy > 1.2) {
      snowTreeCoords.push({ x: sx, z: sz, scale: 0.75 + rand() * 0.65 });
    }
  }
  const spTrunks = new THREE.InstancedMesh(pineTrunkGeo, trunkMat, snowTreeCoords.length);
  const spCrowns = new THREE.InstancedMesh(pineCrownGeo, snowPineMat, snowTreeCoords.length);
  const spCaps = new THREE.InstancedMesh(
    new THREE.ConeGeometry(1.5, 2.2, 6),
    snowCapMat,
    snowTreeCoords.length
  );
  snowTreeCoords.forEach((t, i) => {
    const gy = getTerrainHeight(t.x, t.z);
    dummy.position.set(t.x, gy + 3.2 * t.scale, t.z);
    dummy.scale.setScalar(t.scale * 0.85);
    dummy.updateMatrix();
    spTrunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(t.x, gy + 6.9 * t.scale, t.z);
    dummy.updateMatrix();
    spCrowns.setMatrixAt(i, dummy.matrix);

    dummy.position.set(t.x, gy + 8.6 * t.scale, t.z);
    dummy.updateMatrix();
    spCaps.setMatrixAt(i, dummy.matrix);
  });
  spTrunks.instanceMatrix.needsUpdate = true;
  spCrowns.instanceMatrix.needsUpdate = true;
  spCaps.instanceMatrix.needsUpdate = true;
  regionGroup.add(spTrunks, spCrowns, spCaps);

  // =========================================================================
  // 6. WEST: REDROCK CANYON & MIRAGE OASIS VILLAGE
  // =========================================================================
  const sandstoneMat = new THREE.MeshStandardMaterial({ color: 0xe6c391, roughness: 0.9 });
  addHouse(-98, -14, 5.6, 3.8, 5.2, sandstoneMat, redrockMat, false, 0.25);
  addHouse(-114, 14, 6.2, 4.0, 5.6, sandstoneMat, redrockMat, false, -0.35);
  addHouse(-88, 16, 5.0, 3.6, 4.8, plasterMat, redrockMat, false, 0.15);

  // Dramatic Redrock Mesa Spires
  const mesaCoords: Array<[number, number, number, number]> = [
    [-132, -24, 6.5, 11.5],
    [-128, 28, 7.2, 10.5],
    [-142, 0, 5.8, 12.0],
    [-82, -28, 5.2, 8.8],
  ];
  mesaCoords.forEach(([mx, mz, mr, mh]) => {
    const my = getTerrainHeight(mx, mz);
    const mesa = new THREE.Mesh(new THREE.CylinderGeometry(mr * 0.72, mr, mh, 7), redrockMat);
    mesa.position.set(mx, my + mh * 0.42, mz);
    mesa.castShadow = true;
    regionGroup.add(mesa);
  });

  // Saguaro Cacti around canyon road
  for (let i = 0; i < 22; i++) {
    const cx = -76 - rand() * 58;
    const cz = (rand() - 0.5) * 62;
    if (Math.abs(cz) < 6.5 || Math.hypot(cx + 118, cz + 14) < 10) continue;
    const cy = getTerrainHeight(cx, cz);
    if (cy > 1.0 && cy < 6.5) {
      const cactus = new THREE.Group();
      cactus.position.set(cx, cy, cz);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 2.8, 6), cactusMat);
      stem.position.y = 1.4;
      cactus.add(stem);
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 1.2, 5), cactusMat);
      arm.position.set(0.42, 1.85, 0);
      arm.rotation.z = -0.35;
      cactus.add(arm);
      regionGroup.add(cactus);
    }
  }

  // =========================================================================
  // 7. SOUTH: HARBOR PORT VILLAGE & MOORED BOBBING SAILBOATS
  // =========================================================================
  addHouse(-12, 108, 6.2, 4.4, 5.8, plasterMat, roofMat, false, 0);
  addHouse(16, 108, 5.8, 4.2, 5.4, woodBridgeMat, roofMat, false, -0.2);

  // Port Harbor Lighthouse Beacon
  const portBeacon = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.8, 10.5, 10), plasterMat);
  portBeacon.position.set(-22, 7.2, 92);
  portBeacon.castShadow = true;
  regionGroup.add(portBeacon);
  const beaconTop = new THREE.Mesh(new THREE.SphereGeometry(0.95, 10, 10), lampGlowMat);
  beaconTop.position.set(-22, 12.9, 92);
  regionGroup.add(beaconTop);

  // 3 Moored Sailing Boats gently bobbing in the turquoise South Ocean
  const boats: Array<{ group: THREE.Group; baseY: number; phase: number }> = [];
  const boatCoords: Array<[number, number, number]> = [
    [-34, 78, 0.4],
    [28, 76, -0.55],
    [4, 128, 1.15],
  ];
  boatCoords.forEach(([bx, bz, yaw], idx) => {
    const boat = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.85, 5.4), timberDarkMat);
    hull.position.y = 0.25;
    boat.add(hull);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 5.2, 6), timberDarkMat);
    mast.position.y = 2.8;
    boat.add(mast);
    const sail = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 3.6), sailMat);
    sail.position.set(0, 3.2, 0.4);
    sail.rotation.y = Math.PI * 0.22;
    boat.add(sail);
    boat.position.set(bx, 0.18, bz);
    boat.rotation.y = yaw;
    regionGroup.add(boat);
    boats.push({ group: boat, baseY: 0.18, phase: idx * 2.1 });
  });

  // =========================================================================
  // 8. 2-WAY & 3-WAY ASPHALT FORK JUNCTIONS (Matching Reference Route Diagrams)
  // =========================================================================
  const forkJunctions = buildOpenWorldForkJunctions({
    group: regionGroup,
    decks,
    coins,
    stoneBridgeMat,
    getTerrainHeight,
  });

  // =========================================================================
  // 9. HEALING SHRINES & COLLECTIBLE COINS ACROSS ALL NEW REGIONS
  // =========================================================================
  addShrine('shrine_redwood', 'Redwood Heart Shrine', 80, -14, 0x22c55e, 15);
  addShrine('shrine_railway', 'Ironwood Depot Shrine', 114, 10, 0x3b82f6, 20);
  addShrine('shrine_alpine', 'Frostpeak Crystal Shrine', 0, -102, 0x38bdf8, 25);
  addShrine('shrine_canyon', 'Mirage Oasis Shrine', -106, -4, 0xf97316, 20);
  addShrine('shrine_harbor', 'South Harbor Beacon Shrine', 0, 96, 0xfacc15, 20);

  addCoinLine([
    // Timber Forest Bridge -> Redwood Forest
    [56, 0, 2.55], [62, 0, 2.55], [68, 0, 2.55], [80, 0, null],
    // Ironwood Railway Platform
    [114.5, -6, 2.88], [114.5, 0, 2.88], [114.5, 6, 2.88],
    // Granite Tunnel -> Frostpeak Alpine Village
    [0, -48, 2.55], [0, -58, 2.55], [0, -68, 2.55], [0, -80, null],
    // Highland Railway Viaduct
    [40, -96, 4.4], [65, -96, 4.4], [90, -96, 4.4], [115, -96, 4.4],
    // West Canyon Bridge -> Redrock Canyon
    [-52, 0, 2.55], [-60, 0, 2.55], [-66, 0, 2.55], [-84, 0, null], [-102, 0, null],
    // Grand Ocean Causeway -> South Harbor Port
    [-11.8, 60, 2.35], [-11.8, 72, 2.35], [-11.8, 82, 2.35], [4, 96, null], [14, 96, null],
  ]);

  // Animate moving Express Train, bobbing sailboats & floating fork badge markers
  const animate = (time: number, dt: number, _isNight: boolean) => {
    void _isNight;
    // Express train smoothly loops North <-> South along outer track x = 132
    const speed = 13.5;
    trainGroup.position.z += speed * dt;
    if (trainGroup.position.z > 48) {
      trainGroup.position.z = -92;
    }

    for (let i = 0; i < boats.length; i++) {
      const b = boats[i];
      b.group.position.y = b.baseY + Math.sin(time * 1.6 + b.phase) * 0.1;
      b.group.rotation.z = Math.sin(time * 1.2 + b.phase) * 0.04;
    }

    forkJunctions.animate(time);
  };

  return { animate };
}
