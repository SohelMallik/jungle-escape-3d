/**
 * ForkJunctions - Realistic 2-Way & 3-Way Asphalt Fork Highways
 * Matches the user's two attached route diagrams:
 *   1. Two-Way Fork (01 Red Left / 02 Green Right) — attached at Frostpeak Tunnel Exit (0, -76..-96)
 *      - 01 Red Left  -> Alpine-Canyon Skybridge -> Redrock Canyon & Mirage Oasis
 *      - 02 Green Right -> Highland Railway Viaduct -> Ironwood Railway Station
 *   2. Three-Way Fork (01 Red Left / 02 Orange Straight / 03 Green Right) — attached at Redwood Crossroads (73..112, 0)
 *      - 01 Red Left      -> North Viaduct Connector -> Frostpeak Alpine Village
 *      - 02 Orange Center -> Straight -> Ironwood Railway Station & Moving Express Train
 *      - 03 Green Right   -> Redwood Coast Bridge -> Lighthouse Island & South Harbor Port
 *
 * Also exports cached procedural asphalt + circular number badge textures reused by Endless Runner!
 */
import * as THREE from 'three';
import { buildCoin, CoinInstance } from './ProceduralAssets';
import type { SurfaceType, WalkableDeck } from './OpenWorldBuilder';

let cachedAsphaltTex: THREE.CanvasTexture | null = null;
const cachedBadgeTex = new Map<string, THREE.CanvasTexture>();

export function getForkAsphaltTexture(repeatY: number = 1): THREE.CanvasTexture {
  const base = (() => {
    if (cachedAsphaltTex) return cachedAsphaltTex;
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;

    // Dark charcoal asphalt road base matching reference pictures
    ctx.fillStyle = '#1e2228';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle mineral grain texture
    for (let i = 0; i < 4200; i++) {
      const gx = (i * 73) % 256;
      const gy = (i * 197) % 512;
      const shade = 26 + (i % 22);
      ctx.fillStyle = `rgb(${shade},${shade + 2},${shade + 5})`;
      ctx.fillRect(gx, gy, 2, 2);
    }

    // Crisp outer white border stripes (double edge effect like pictures)
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(6, 0, 10, 512);
    ctx.fillRect(240, 0, 10, 512);
    ctx.fillStyle = '#1e2228';
    ctx.fillRect(10, 0, 3, 512);
    ctx.fillRect(243, 0, 3, 512);

    // Crisp white dashed centerline down middle of road
    ctx.fillStyle = '#ffffff';
    for (let y = 16; y < 512; y += 64) {
      ctx.fillRect(123, y, 10, 36);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    cachedAsphaltTex = tex;
    return tex;
  })();

  if (repeatY === 1) return base;
  const clone = base.clone();
  clone.needsUpdate = true;
  clone.repeat.set(1, repeatY);
  clone.wrapS = THREE.RepeatWrapping;
  clone.wrapT = THREE.RepeatWrapping;
  clone.colorSpace = THREE.SRGBColorSpace;
  return clone;
}

export function getRouteBadgeTexture(num: string, bgColor: string): THREE.CanvasTexture {
  const key = `${num}_${bgColor}`;
  const existing = cachedBadgeTex.get(key);
  if (existing) return existing;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);

  // Outer crisp white halo ring
  ctx.beginPath();
  ctx.arc(128, 128, 118, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();

  // Solid colored circular badge (01 Red / 02 Orange or Green / 03 Green)
  ctx.beginPath();
  ctx.arc(128, 128, 104, 0, Math.PI * 2);
  ctx.fillStyle = bgColor;
  ctx.fill();

  // Bold white numeral
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 108px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(num, 128, 134);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  cachedBadgeTex.set(key, tex);
  return tex;
}

export function getDirectionSignTexture(num: string, bgColor: string, label: string): THREE.CanvasTexture {
  const key = `sign_${num}_${bgColor}_${label}`;
  const existing = cachedBadgeTex.get(key);
  if (existing) return existing;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;

  // Dark sleek highway board
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = bgColor;
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 502, 150);

  // Number circle on left
  ctx.beginPath();
  ctx.arc(82, 80, 54, 0, Math.PI * 2);
  ctx.fillStyle = bgColor;
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 6;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 54px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(num, 82, 84);

  // Destination text
  ctx.textAlign = 'left';
  ctx.font = '800 36px system-ui, -apple-system, sans-serif';
  ctx.fillStyle = '#f8fafc';
  ctx.fillText(label, 156, 86);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  cachedBadgeTex.set(key, tex);
  return tex;
}

export interface ForkJunctionContext {
  group: THREE.Group;
  decks: WalkableDeck[];
  coins: CoinInstance[];
  stoneBridgeMat: THREE.Material;
  getTerrainHeight: (x: number, z: number) => number;
}

export function buildOpenWorldForkJunctions(ctx: ForkJunctionContext): {
  animate: (time: number) => void;
} {
  const { group, decks, coins, stoneBridgeMat, getTerrainHeight } = ctx;
  const forkGroup = new THREE.Group();
  forkGroup.name = 'fork_highway_junctions';
  group.add(forkGroup);

  const asphaltMat = new THREE.MeshStandardMaterial({
    map: getForkAsphaltTexture(1),
    roughness: 0.78,
    metalness: 0.08,
  });
  const asphaltLongMat = new THREE.MeshStandardMaterial({
    map: getForkAsphaltTexture(4),
    roughness: 0.78,
    metalness: 0.08,
  });
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.75, roughness: 0.35 });
  const arrowWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });
  const pulsingMarkers: Array<{ mesh: THREE.Object3D; baseY: number; phase: number }> = [];

  // Shared helper: builds a smooth curved OR straight walkable asphalt road segment with piers & arrow tip
  const addAsphaltSegment = (
    id: string,
    x1: number,
    z1: number,
    cx: number,
    cz: number,
    x2: number,
    z2: number,
    y1: number,
    y2: number,
    width: number,
    segments: number,
    surfaceType: SurfaceType,
    withPiers: boolean = false,
    withArrowTip: boolean = false
  ) => {
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(x1, y1, z1),
      new THREE.Vector3(cx, (y1 + y2) * 0.5, cz),
      new THREE.Vector3(x2, y2, z2)
    );

    const pts = curve.getPoints(segments);
    for (let i = 0; i < segments; i++) {
      const p0 = pts[i];
      const p1 = pts[i + 1];
      const dx = p1.x - p0.x;
      const dy = p1.y - p0.y;
      const dz = p1.z - p0.z;
      const horizLen = Math.hypot(dx, dz);
      const segLen = Math.hypot(horizLen, dy) + 0.45;
      const midX = (p0.x + p1.x) * 0.5;
      const midY = (p0.y + p1.y) * 0.5;
      const midZ = (p0.z + p1.z) * 0.5;
      const yaw = Math.atan2(dx, dz);
      const pitch = Math.atan2(dy, Math.max(0.001, horizLen));

      const slab = new THREE.Mesh(
        new THREE.BoxGeometry(width, 0.34, segLen),
        segLen > 12 ? asphaltLongMat : asphaltMat
      );
      slab.position.set(midX, midY - 0.15, midZ);
      slab.rotation.order = 'YXZ';
      slab.rotation.y = yaw;
      slab.rotation.x = -pitch;
      slab.receiveShadow = true;
      forkGroup.add(slab);

      if (withPiers && i % 2 === 0) {
        const terrainY = getTerrainHeight(midX, midZ);
        if (midY - terrainY > 0.7) {
          const pierH = Math.max(2.5, midY - terrainY + 2.0);
          const pier = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.46, pierH, 8), stoneBridgeMat);
          pier.position.set(midX, midY - pierH * 0.5 - 0.15, midZ);
          forkGroup.add(pier);
        }
      }

      // Register compact walkable deck per curved chunk so physics hugs every bend smoothly
      const dirX = horizLen > 1e-4 ? dx / horizLen : 0;
      const dirZ = horizLen > 1e-4 ? dz / horizLen : 1;
      const isAxisX = Math.abs(dx) >= Math.abs(dz);
      const padX = isAxisX ? 0.55 : width * 0.56;
      const padZ = isAxisX ? width * 0.56 : 0.55;
      decks.push({
        id: `${id}_${i}`,
        minX: Math.min(p0.x, p1.x) - padX,
        maxX: Math.max(p0.x, p1.x) + padX,
        minZ: Math.min(p0.z, p1.z) - padZ,
        maxZ: Math.max(p0.z, p1.z) + padZ,
        surfaceType,
        heightAt: (px, pz) => {
          const t = Math.max(0, Math.min(1, ((px - p0.x) * dirX + (pz - p0.z) * dirZ) / Math.max(0.01, horizLen)));
          return THREE.MathUtils.lerp(p0.y, p1.y, t);
        },
      });
    }

    // Pointed triangular highway arrow head at exit end matching both pictures
    if (withArrowTip) {
      const endP = pts[pts.length - 1];
      const prevP = pts[pts.length - 2];
      const yaw = Math.atan2(endP.x - prevP.x, endP.z - prevP.z);
      const coneGeo = new THREE.ConeGeometry(width * 0.58, width * 0.85, 3);
      coneGeo.scale(1.0, 1.0, 0.14);
      coneGeo.rotateX(Math.PI / 2);
      const tip = new THREE.Mesh(coneGeo, arrowWhiteMat);
      tip.position.set(endP.x, endP.y + 0.04, endP.z);
      tip.rotation.y = yaw;
      forkGroup.add(tip);
    }
  };

  // Adds a crisp circular numbered badge signpost (01 Red / 02 Orange or Green / 03 Green)
  const addBadgeSign = (
    x: number,
    y: number,
    z: number,
    yaw: number,
    num: string,
    bgColor: string,
    label: string
  ) => {
    const signGroup = new THREE.Group();
    signGroup.position.set(x, y, z);
    signGroup.rotation.y = yaw;

    // Roadside steel pole
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 4.1, 8), poleMat);
    pole.position.y = 2.05;
    signGroup.add(pole);

    // Double-sided signboard showing circular badge + destination label
    const boardMat = new THREE.MeshBasicMaterial({
      map: getDirectionSignTexture(num, bgColor, label),
      side: THREE.DoubleSide,
    });
    const board = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.32), boardMat);
    board.position.set(0, 3.65, 0);
    signGroup.add(board);

    // Circular glowing top badge orb matching the user pictures
    const badgeMat = new THREE.MeshBasicMaterial({
      map: getRouteBadgeTexture(num, bgColor),
      transparent: true,
      side: THREE.DoubleSide,
    });
    const badgeDisc = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 1.45), badgeMat);
    badgeDisc.position.set(0, 5.15, 0);
    signGroup.add(badgeDisc);

    forkGroup.add(signGroup);
    pulsingMarkers.push({ mesh: badgeDisc, baseY: 5.15, phase: x * 0.15 + z * 0.1 });
  };

  // Paints flat circular numbered emblem directly onto road surface near split
  const addRoadBadgeDecal = (x: number, y: number, z: number, yaw: number, num: string, bgColor: string) => {
    const decalMat = new THREE.MeshBasicMaterial({
      map: getRouteBadgeTexture(num, bgColor),
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
    });
    const disc = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 2.1), decalMat);
    disc.rotation.order = 'YXZ';
    disc.rotation.x = -Math.PI / 2;
    disc.rotation.y = yaw;
    disc.position.set(x, y + 0.08, z);
    forkGroup.add(disc);
  };

  const addCurveCoins = (points: Array<[number, number, number]>) => {
    points.forEach(([cx, cy, cz]) => {
      const coin = buildCoin(0, cy + 0.85, cz);
      coin.group.position.set(cx, cy + 0.85, cz);
      forkGroup.add(coin.group);
      coins.push(coin);
    });
  };

  // =========================================================================
  // 1. TWO-WAY FORK ROUTE (Picture 1: 01 Red LEFT  |  02 Green RIGHT)
  //    Located right outside the Granite Mountain Tunnel at (0, -76 .. -96)
  // =========================================================================
  // Trunk entering from Granite Tunnel (0, -75.5) to split point (0, -85)
  addAsphaltSegment('fork2_trunk', 0, -75.5, 0, -80.5, 0, -85, 2.55, 2.66, 6.2, 4, 'ROAD');

  // Branch 01 (RED, LEFT -> West toward Frostpeak & Redrock Canyon Skybridge)
  addAsphaltSegment(
    'fork2_left_curve',
    -1.2,
    -84.5,
    -2.5,
    -96,
    -20,
    -96,
    2.66,
    3.1,
    4.6,
    7,
    'ROAD',
    false,
    true
  );
  // Long scenic Alpine-Canyon Skybridge linking Branch 01 seamlessly to Redrock Canyon (-100, -10)
  addAsphaltSegment(
    'alpine_canyon_skybridge',
    -20,
    -96,
    -64,
    -96,
    -100,
    -96,
    3.1,
    3.2,
    4.6,
    10,
    'BRIDGE',
    true,
    false
  );
  addAsphaltSegment(
    'alpine_canyon_west_descent',
    -100,
    -96,
    -100,
    -52,
    -100,
    -4,
    3.2,
    2.45,
    4.8,
    11,
    'BRIDGE',
    true,
    false
  );

  // Branch 02 (GREEN, RIGHT -> East directly onto Highland Railway Viaduct & Ironwood Station)
  addAsphaltSegment(
    'fork2_right_curve',
    1.2,
    -84.5,
    2.5,
    -96,
    21,
    -96,
    2.66,
    4.4,
    4.6,
    7,
    'ROAD',
    true,
    true
  );

  // Paint 01 Red / 02 Green emblems on the asphalt split & erect readable signs
  addRoadBadgeDecal(-6.5, 2.75, -93.0, 0, '01', '#e11d2a');
  addRoadBadgeDecal(6.5, 3.25, -93.0, 0, '02', '#16a34a');
  addBadgeSign(-16, 2.8, -90.5, 0.25, '01', '#e11d2a', 'CANYON SKYBRIDGE');
  addBadgeSign(16, 3.2, -90.5, -0.25, '02', '#16a34a', 'RAILWAY VIADUCT');

  addCurveCoins([
    [-4, 2.75, -91.5],
    [-12, 2.95, -96],
    [-42, 3.15, -96],
    [-74, 3.18, -96],
    [-100, 2.9, -62],
    [4, 3.1, -91.5],
    [13, 3.85, -96],
  ]);

  // =========================================================================
  // 2. THREE-WAY FORK ROUTE (Picture 2: 01 Red LEFT | 02 Orange STRAIGHT | 03 Green RIGHT)
  //    Located entering Whispering Redwood Forest past Timber Forest Bridge (73..112, 0)
  // =========================================================================
  // Trunk coming off Timber Forest Bridge (73, 0) to split point (84, 0)
  addAsphaltSegment('fork3_trunk', 73, 0, 78.5, 0, 84, 0, 2.52, 2.58, 6.4, 4, 'ROAD');

  // Branch 01 (RED, LEFT when heading East -> North toward Highland Viaduct / Frostpeak)
  addAsphaltSegment(
    'fork3_left_north',
    84,
    -1.2,
    96,
    -2.5,
    96,
    -22,
    2.58,
    2.62,
    4.6,
    7,
    'ROAD',
    false,
    true
  );
  addAsphaltSegment(
    'redwood_north_connector',
    96,
    -22,
    112,
    -30,
    124,
    -36.5,
    2.62,
    2.56,
    4.6,
    7,
    'ROAD',
    false,
    false
  );

  // Branch 02 (ORANGE, STRAIGHT East -> Ironwood Railway Station Platform)
  addAsphaltSegment(
    'fork3_center_straight',
    84,
    0,
    98,
    0,
    112.5,
    0,
    2.58,
    2.82,
    4.8,
    6,
    'ROAD',
    false,
    true
  );

  // Branch 03 (GREEN, RIGHT when heading East -> South toward Lighthouse Island & South Harbor)
  addAsphaltSegment(
    'fork3_right_south',
    84,
    1.2,
    96,
    2.5,
    96,
    22,
    2.58,
    2.55,
    4.6,
    7,
    'ROAD',
    false,
    true
  );
  addAsphaltSegment(
    'redwood_harbor_bridge',
    96,
    22,
    78,
    34,
    54,
    42.5,
    2.55,
    2.0,
    4.6,
    9,
    'BRIDGE',
    true,
    false
  );

  // Paint 01 Red / 02 Orange / 03 Green emblems directly on the road + roadside signposts
  addRoadBadgeDecal(92.5, 2.6, -7.2, -Math.PI / 2, '01', '#e11d2a');
  addRoadBadgeDecal(94.0, 2.68, 0, -Math.PI / 2, '02', '#f97316');
  addRoadBadgeDecal(92.5, 2.57, 7.2, -Math.PI / 2, '03', '#16a34a');

  addBadgeSign(90.5, 2.45, -15.5, -Math.PI / 2 + 0.35, '01', '#e11d2a', 'FROSTPEAK NORTH');
  addBadgeSign(101.0, 2.5, -4.8, -Math.PI / 2, '02', '#f97316', 'RAILWAY STATION');
  addBadgeSign(90.5, 2.45, 15.5, -Math.PI / 2 - 0.35, '03', '#16a34a', 'HARBOR & BEACON');

  addCurveCoins([
    [93, 2.6, -12],
    [108, 2.6, -28],
    [98, 2.72, 0],
    [106, 2.78, 0],
    [93, 2.56, 12],
    [76, 2.3, 33],
  ]);

  const animate = (time: number) => {
    for (let i = 0; i < pulsingMarkers.length; i++) {
      const m = pulsingMarkers[i];
      m.mesh.position.y = m.baseY + Math.sin(time * 2.4 + m.phase) * 0.14;
    }
  };

  return { animate };
}
