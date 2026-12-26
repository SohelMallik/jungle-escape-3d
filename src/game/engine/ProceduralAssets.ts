/**
 * Procedural 3D Asset Generator for Jungle Escape 3D
 * Realistic PBR materials, articulated 3D human runner & Wumpus/Beast pursuer,
 * and living animated temple walls (waterfalls, runes, flickering torches, swaying vines).
 */
import * as THREE from 'three';
import { CharacterDef, RunnerRouteId } from '../../types/game';
import {
  getAnimatedRuneTexture,
  getBarkTextures,
  getBeastFurTextures,
  getFabricBumpTexture,
  getGrassTerrainTextures,
  getRoadTextures,
  getRockTextures,
  getSandTextures,
  getWallTextures,
  getWaterBumpTexture,
  getWaterfallTexture,
  getWoodPlankTextures,
  getYellowBrickTexture,
  getSunlitDirtTexture,
} from './RealisticTextures';

function createProceduralNoiseCanvas(baseColor: string, noiseColor: string, detail: number = 64): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = detail;
  canvas.height = detail;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, detail, detail);

  ctx.fillStyle = noiseColor;
  for (let i = 0; i < detail * 10; i++) {
    const x = Math.floor(Math.random() * detail);
    const y = Math.floor(Math.random() * detail);
    const size = i % 5 === 0 ? 2 : 1;
    ctx.globalAlpha = (i % 4) * 0.06 + 0.05;
    ctx.fillRect(x, y, size, size);
  }
  ctx.globalAlpha = 1.0;
  return canvas;
}

let cachedStoneTex: THREE.CanvasTexture | null = null;
export function getStoneTexture(): THREE.CanvasTexture {
  if (!cachedStoneTex) {
    cachedStoneTex = getWallTextures().map;
  }
  return cachedStoneTex;
}

let cachedMossTex: THREE.CanvasTexture | null = null;
export function getMossTexture(): THREE.CanvasTexture {
  if (!cachedMossTex) {
    const canvas = createProceduralNoiseCanvas('#2d5c33', '#15321a', 256);
    cachedMossTex = new THREE.CanvasTexture(canvas);
    cachedMossTex.wrapS = THREE.RepeatWrapping;
    cachedMossTex.wrapT = THREE.RepeatWrapping;
    cachedMossTex.repeat.set(2, 6);
    cachedMossTex.colorSpace = THREE.SRGBColorSpace;
  }
  return cachedMossTex;
}

let cachedCoinTex: THREE.CanvasTexture | null = null;
export function getCoinTexture(): THREE.CanvasTexture {
  if (!cachedCoinTex) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;

    const grad = ctx.createRadialGradient(128, 128, 16, 128, 128, 124);
    grad.addColorStop(0, '#fef08a');
    grad.addColorStop(0.55, '#f59e0b');
    grad.addColorStop(1, '#b45309');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(128, 128, 102, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(128, 128, 80, 0, Math.PI * 2);
    ctx.stroke();

    // Engraved Aztec sun crest
    ctx.fillStyle = '#78350f';
    ctx.beginPath();
    ctx.arc(128, 128, 34, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(118, 98, 20, 60);
    ctx.fillRect(98, 118, 60, 20);

    cachedCoinTex = new THREE.CanvasTexture(canvas);
    cachedCoinTex.colorSpace = THREE.SRGBColorSpace;
  }
  return cachedCoinTex;
}

// High-Resolution PBR Texture Sets
const roadTexSet = getRoadTextures();
const wallTexSet = getWallTextures();
const barkTexSet = getBarkTextures();
const runeTex = getAnimatedRuneTexture();
const waterfallTex = getWaterfallTexture();

// Shared PBR Materials for Realistic Road, Animated Walls & Obstacles (Full HD Tangent-Space Normal Maps)
const sharedRoadMat = new THREE.MeshStandardMaterial({
  map: roadTexSet.map,
  normalMap: roadTexSet.normalMap ?? null,
  normalScale: new THREE.Vector2(1.15, 1.15),
  roughnessMap: roadTexSet.roughnessMap,
  roughness: 0.86,
  metalness: 0.16,
  envMapIntensity: 1.25,
});

const sharedCurbMat = new THREE.MeshStandardMaterial({
  map: getMossTexture(),
  normalMap: wallTexSet.normalMap ?? null,
  normalScale: new THREE.Vector2(0.8, 0.8),
  roughness: 0.88,
  metalness: 0.06,
  color: 0x5c7a4e,
  envMapIntensity: 1.0,
});

const sharedWallMat = new THREE.MeshStandardMaterial({
  map: wallTexSet.map,
  normalMap: wallTexSet.normalMap ?? null,
  normalScale: new THREE.Vector2(1.3, 1.3),
  roughnessMap: wallTexSet.roughnessMap,
  roughness: 0.9,
  metalness: 0.1,
  color: 0xa2ac9c,
  envMapIntensity: 1.15,
});

const sharedWallCapMat = new THREE.MeshStandardMaterial({
  map: wallTexSet.map,
  normalMap: wallTexSet.normalMap ?? null,
  normalScale: new THREE.Vector2(0.95, 0.95),
  roughness: 0.8,
  metalness: 0.14,
  color: 0x6c7a67,
  envMapIntensity: 1.15,
});

// Animated Glowing Rune Frieze Material on Temple Walls
const sharedAnimatedRuneMat = new THREE.MeshStandardMaterial({
  map: runeTex,
  emissiveMap: runeTex,
  emissive: new THREE.Color(0x34d399),
  emissiveIntensity: 1.15,
  roughness: 0.4,
  metalness: 0.45,
});

// Animated Cascading Waterfall Sheet Material (MeshStandardMaterial avoids expensive clearcoat pass)
const sharedWaterfallMat = new THREE.MeshStandardMaterial({
  map: waterfallTex,
  color: 0x7dd3fc,
  emissive: 0x0e7490,
  emissiveIntensity: 0.35,
  transparent: true,
  opacity: 0.78,
  roughness: 0.16,
  metalness: 0.08,
  depthWrite: false,
  side: THREE.DoubleSide,
});

const sharedWaterfallMistMat = new THREE.MeshBasicMaterial({
  color: 0xe0f2fe,
  transparent: true,
  opacity: 0.34,
  depthWrite: false,
});

export function updateSharedEnvironmentAnimations(time: number, dt: number) {
  // Smooth continuous waterfall cascade downward
  waterfallTex.offset.y = (waterfallTex.offset.y + dt * 1.65) % 1.0;

  // Traveling ancient temple rune energy pulse along the walls
  runeTex.offset.x = (runeTex.offset.x - dt * 0.22) % 1.0;
  const runeWave = 0.85 + Math.sin(time * 3.4) * 0.45;
  sharedAnimatedRuneMat.emissiveIntensity = runeWave;
  // Subtle warm gold-to-emerald temple energy shimmer
  const hueShift = 0.38 + Math.sin(time * 0.9) * 0.08;
  sharedAnimatedRuneMat.emissive.setHSL(hueShift, 0.78, 0.45);
}

const sharedLogMat = new THREE.MeshStandardMaterial({
  map: barkTexSet.map,
  bumpMap: barkTexSet.bumpMap,
  bumpScale: 0.08,
  color: 0x7c5332,
  roughness: 0.9,
});

const sharedSpikeMat = new THREE.MeshStandardMaterial({
  color: 0x26211e,
  roughness: 0.45,
  metalness: 0.55,
});

const sharedPillarMat = new THREE.MeshStandardMaterial({
  map: wallTexSet.map,
  bumpMap: wallTexSet.bumpMap,
  bumpScale: 0.09,
  roughness: 0.86,
  metalness: 0.1,
  color: 0x8d9785,
});

const sharedVineMat = new THREE.MeshStandardMaterial({
  color: 0x2a6f2e,
  roughness: 0.72,
  metalness: 0.04,
});

const sharedTotemMat = new THREE.MeshStandardMaterial({
  map: wallTexSet.map,
  bumpMap: wallTexSet.bumpMap,
  bumpScale: 0.1,
  roughness: 0.8,
  metalness: 0.15,
  color: 0x768572,
});

const sharedBoulderMat = new THREE.MeshStandardMaterial({
  map: wallTexSet.map,
  bumpMap: wallTexSet.bumpMap,
  bumpScale: 0.12,
  roughness: 0.9,
  color: 0x7a7165,
});

const sharedEyeMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });

const sharedLogGeo = new THREE.CylinderGeometry(0.32, 0.36, 2.3, 12);
sharedLogGeo.rotateZ(Math.PI / 2);
const sharedSpikeGeo = new THREE.ConeGeometry(0.08, 0.35, 6);
const sharedPillarGeo = new THREE.BoxGeometry(0.42, 3.2, 0.42);
const sharedBeamGeo = new THREE.BoxGeometry(2.85, 0.72, 0.72);
const sharedVineGeo = new THREE.CylinderGeometry(0.04, 0.02, 0.65, 5);
const sharedTotemBaseGeo = new THREE.BoxGeometry(1.5, 0.5, 1.2);
const sharedTotemIdolGeo = new THREE.BoxGeometry(1.2, 1.8, 0.9);
const sharedEyeGeo = new THREE.SphereGeometry(0.1, 8, 8);
const sharedBoulderGeo = new THREE.DodecahedronGeometry(0.95, 2);

// -------------------------------------------------------------
// Composite Full-HD 3D Realistic Character Model
// -------------------------------------------------------------
export interface CharacterModelInstance {
  group: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  shieldMesh: THREE.Mesh;
  shadowMesh: THREE.Mesh;
  animateRun: (
    time: number,
    speedRatio: number,
    isJumping: boolean,
    isSliding: boolean,
    verticalVel?: number,
    landingFactor?: number,
    isSwimming?: boolean
  ) => void;
  animateLocomotion: (
    time: number,
    mode: 'IDLE' | 'WALK' | 'RUN',
    speedRatio: number,
    isJumping: boolean,
    landingFactor: number,
    verticalVel?: number
  ) => void;
  setShieldActive: (active: boolean) => void;
  setCombatGearVisible: (visible: boolean) => void;
  setBlocking: (blocking: boolean) => void;
  triggerAttackAnim: (comboStep: number, isSpecial: boolean) => void;
  triggerHitFlash: () => void;
  triggerCoinCollect: () => void;
  setDead: (dead: boolean) => void;
  animateDeath: (progress: number) => void;
}

let cachedRunnerEmblemTex: THREE.Texture | null = null;
function getRunnerEmblemTexture(): THREE.Texture {
  if (!cachedRunnerEmblemTex) {
    const loader = new THREE.TextureLoader();
    cachedRunnerEmblemTex = loader.load('/assets/aistudio/da75652d-9ded-447b-bd9e-e579de5a9cd4_fb88f14e.png');
    cachedRunnerEmblemTex.colorSpace = THREE.SRGBColorSpace;
  }
  return cachedRunnerEmblemTex;
}

let cachedLeafPlateTex: THREE.CanvasTexture | null = null;
function getLeafPlateTexture(): THREE.CanvasTexture {
  if (!cachedLeafPlateTex) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 96;
    const ctx = canvas.getContext('2d')!;

    // Brushed metallic steel background gradient
    const grad = ctx.createLinearGradient(0, 0, 256, 96);
    grad.addColorStop(0, '#cbd5e1');
    grad.addColorStop(0.5, '#f8fafc');
    grad.addColorStop(1, '#94a3b8');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 96);

    // Metallic border
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, 248, 88);

    // 6 corner rivets (3 left, 3 right)
    ctx.fillStyle = '#334155';
    for (const y of [20, 48, 76]) {
      ctx.beginPath();
      ctx.arc(20, y, 5, 0, Math.PI * 2);
      ctx.arc(236, y, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Engraved Leaf Village spiral crest in center
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(128, 50, 22, 0, Math.PI * 1.65);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(128, 50, 11, 0.3, Math.PI * 1.9);
    ctx.stroke();

    // Leaf point & stem
    ctx.beginPath();
    ctx.moveTo(110, 34);
    ctx.lineTo(94, 50);
    ctx.lineTo(114, 62);
    ctx.moveTo(146, 36);
    ctx.lineTo(164, 26);
    ctx.stroke();

    cachedLeafPlateTex = new THREE.CanvasTexture(canvas);
    cachedLeafPlateTex.colorSpace = THREE.SRGBColorSpace;
  }
  return cachedLeafPlateTex;
}

let cachedSwirlPatchTex: THREE.CanvasTexture | null = null;
function getSwirlPatchTexture(): THREE.CanvasTexture {
  if (!cachedSwirlPatchTex) {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.arc(64, 64, 60, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(64, 64, 46, 0, Math.PI * 1.8);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(64, 64, 26, 0.4, Math.PI * 2.1);
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(64, 64, 8, 0, Math.PI * 2);
    ctx.fill();

    cachedSwirlPatchTex = new THREE.CanvasTexture(canvas);
    cachedSwirlPatchTex.colorSpace = THREE.SRGBColorSpace;
  }
  return cachedSwirlPatchTex;
}

export function buildCharacterModel(charDef: CharacterDef): CharacterModelInstance {
  const group = new THREE.Group();
  group.name = `character_${charDef.id}`;

  const isShinobiHero = charDef.id === 'lara';

  // Full-HD Realistic Materials with Woven Cloth Sheen, Subsurface-like Skin & Polished Metal
  const fabricBump = getFabricBumpTexture();

  const orangeFabricMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(isShinobiHero ? '#ea580c' : charDef.bodyColor),
    bumpMap: fabricBump,
    bumpScale: 0.018,
    roughness: 0.58,
    metalness: 0.04,
    sheen: 0.42,
    sheenRoughness: 0.65,
    sheenColor: new THREE.Color(isShinobiHero ? '#fdba74' : '#ffffff'),
    envMapIntensity: 1.15,
  });

  const charcoalJacketMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(isShinobiHero ? '#18181b' : charDef.accentColor),
    bumpMap: fabricBump,
    bumpScale: 0.02,
    roughness: 0.6,
    metalness: 0.09,
    sheen: 0.35,
    sheenRoughness: 0.7,
    sheenColor: new THREE.Color('#64748b'),
    envMapIntensity: 1.2,
  });

  // Lifelike Human Skin Material with soft specular sheen and warm bounce
  const skinMat = new THREE.MeshPhysicalMaterial({
    color: 0xf2bf99,
    emissive: 0x5c2414,
    emissiveIntensity: 0.08,
    roughness: 0.44,
    metalness: 0.02,
    clearcoat: 0.18,
    clearcoatRoughness: 0.58,
    envMapIntensity: 1.05,
  });

  const goldenHairMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(isShinobiHero ? '#facc15' : charDef.hatColor),
    emissive: new THREE.Color(isShinobiHero ? '#ca8a04' : '#000000'),
    emissiveIntensity: isShinobiHero ? 0.12 : 0,
    roughness: 0.34,
    metalness: 0.16,
    sheen: 0.45,
    sheenRoughness: 0.48,
    clearcoat: 0.25,
    clearcoatRoughness: 0.42,
    envMapIntensity: 1.25,
  });

  const headbandBlackMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    bumpMap: fabricBump,
    bumpScale: 0.014,
    roughness: 0.6,
    metalness: 0.15,
    envMapIntensity: 1.15,
  });

  const steelPlateMat = new THREE.MeshStandardMaterial({
    map: getLeafPlateTexture(),
    color: 0xffffff,
    roughness: 0.16,
    metalness: 0.94,
    envMapIntensity: 1.65,
  });

  const silverMetalMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.18,
    metalness: 0.95,
    envMapIntensity: 1.65,
  });

  const scrollWoodMat = new THREE.MeshStandardMaterial({
    color: 0x7c2d12,
    roughness: 0.48,
    metalness: 0.12,
    envMapIntensity: 1.15,
  });

  // -------------------------------------------------------------
  // 1. Sculpted Anatomical Torso (Black Upper Jacket + Burnt-Orange Lower Jacket)
  // -------------------------------------------------------------
  const torso = new THREE.Group();
  torso.position.y = 0.96;
  group.add(torso);

  // Lower Burnt-Orange Jacket Body (Smooth tapered cylinder + capsule contour)
  const lowerTorsoMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.22, 0.42, 18),
    orangeFabricMat
  );
  lowerTorsoMesh.scale.set(1.12, 1.0, 0.78);
  lowerTorsoMesh.position.y = -0.1;
  lowerTorsoMesh.castShadow = true;
  torso.add(lowerTorsoMesh);

  // Upper Matte-Black Chest & Shoulders (matching the Shippuden jacket in the 3D picture)
  const upperChestMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.27, 0.245, 0.34, 18),
    charcoalJacketMat
  );
  upperChestMesh.scale.set(1.14, 1.0, 0.8);
  upperChestMesh.position.y = 0.19;
  upperChestMesh.castShadow = true;
  torso.add(upperChestMesh);

  // Sculpted Rounded Shoulder Caps (Left & Right)
  const shoulderCapGeo = new THREE.SphereGeometry(0.145, 14, 14);
  const leftShoulderCap = new THREE.Mesh(shoulderCapGeo, charcoalJacketMat);
  leftShoulderCap.position.set(0.29, 0.28, 0);
  torso.add(leftShoulderCap);

  const rightShoulderCap = new THREE.Mesh(shoulderCapGeo, charcoalJacketMat);
  rightShoulderCap.position.set(-0.29, 0.28, 0);
  torso.add(rightShoulderCap);

  // High Ribbed Black Stand-Up Collar (matching the ribbed neck collar in the 3D render)
  const collarGroup = new THREE.Group();
  collarGroup.position.set(0, 0.39, 0);
  torso.add(collarGroup);

  const collarBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.175, 0.19, 0.15, 18),
    charcoalJacketMat
  );
  collarBase.scale.set(1.05, 1.0, 0.95);
  collarGroup.add(collarBase);

  // Ribbed rings on collar
  const collarRingGeo = new THREE.TorusGeometry(0.178, 0.016, 8, 20);
  collarRingGeo.rotateX(Math.PI / 2);
  for (const ry of [-0.04, 0, 0.04]) {
    const ring = new THREE.Mesh(collarRingGeo, charcoalJacketMat);
    ring.position.y = ry;
    collarGroup.add(ring);
  }

  // Metallic Silver Center Zipper Track & Pull Tab (Front & Back visibility)
  const frontZipper = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.68, 0.02), silverMetalMat);
  frontZipper.position.set(0, 0.05, 0.195);
  torso.add(frontZipper);

  const zipperPull = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.07, 0.03), silverMetalMat);
  zipperPull.position.set(0, 0.31, 0.21);
  torso.add(zipperPull);

  const backSeam = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.66, 0.015), charcoalJacketMat);
  backSeam.position.set(0, 0.05, -0.195);
  torso.add(backSeam);

  // HD Portrait Emblem & Spiral Crest on the Back of the Jacket
  if (isShinobiHero) {
    const portraitMat = new THREE.MeshStandardMaterial({
      map: getRunnerEmblemTexture(),
      roughness: 0.35,
      metalness: 0.1,
    });
    const backCrestRing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.17, 0.17, 0.022, 24),
      silverMetalMat
    );
    backCrestRing.rotation.x = Math.PI / 2;
    backCrestRing.position.set(0, 0.14, -0.195);
    torso.add(backCrestRing);

    const backPortraitDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.155, 0.155, 0.026, 24),
      portraitMat
    );
    backPortraitDisc.rotation.x = Math.PI / 2;
    backPortraitDisc.rotation.y = Math.PI;
    backPortraitDisc.position.set(0, 0.14, -0.198);
    torso.add(backPortraitDisc);
  }

  // Waist Belt / Jacket Hem + Explorer Utility Belt (buckle, leather hip pouch & canteen)
  const waistHem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.235, 0.24, 0.07, 18),
    charcoalJacketMat
  );
  waistHem.scale.set(1.12, 1.0, 0.8);
  waistHem.position.y = -0.3;
  torso.add(waistHem);

  const leatherBeltMat = new THREE.MeshStandardMaterial({
    color: 0x5c3419,
    roughness: 0.72,
    metalness: 0.08,
  });
  const utilityBelt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.246, 0.246, 0.055, 18),
    leatherBeltMat
  );
  utilityBelt.scale.set(1.14, 1.0, 0.82);
  utilityBelt.position.y = -0.335;
  torso.add(utilityBelt);

  const beltBuckle = new THREE.Mesh(
    new THREE.BoxGeometry(0.085, 0.068, 0.032),
    silverMetalMat
  );
  beltBuckle.position.set(0, -0.335, 0.205);
  torso.add(beltBuckle);

  const hipPouch = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.11, 0.12),
    leatherBeltMat
  );
  hipPouch.position.set(0.275, -0.36, -0.02);
  torso.add(hipPouch);

  const canteenMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.052, 0.052, 0.12, 10),
    steelPlateMat
  );
  canteenMesh.position.set(-0.275, -0.37, 0.02);
  torso.add(canteenMesh);

  // -------------------------------------------------------------
  // 2. Sculpted Lifelike 3D Head, Eyes, Whiskers, Forehead Protector & Spiky Golden Hair
  // -------------------------------------------------------------
  const head = new THREE.Group();
  head.position.y = 0.61;
  torso.add(head);

  // Realistic Anatomical Neck
  const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.11, 0.16, 14), skinMat);
  neckMesh.position.y = -0.15;
  head.add(neckMesh);

  // Smooth Sculpted Cranium & Jawline
  const craniumMesh = new THREE.Mesh(new THREE.SphereGeometry(0.205, 24, 24), skinMat);
  craniumMesh.scale.set(0.95, 1.06, 0.98);
  head.add(craniumMesh);

  // Sculpted Chin / Lower Jaw
  const jawMesh = new THREE.Mesh(new THREE.SphereGeometry(0.15, 18, 16), skinMat);
  jawMesh.scale.set(0.92, 0.9, 0.95);
  jawMesh.position.set(0, -0.07, 0.03);
  head.add(jawMesh);

  // Sculpted 3D Nose
  const noseMesh = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.075, 8), skinMat);
  noseMesh.rotation.x = Math.PI * 0.42;
  noseMesh.position.set(0, -0.015, 0.205);
  head.add(noseMesh);

  // Sculpted Ears (Left & Right)
  const earGeo = new THREE.SphereGeometry(0.045, 10, 10);
  earGeo.scale(0.45, 1.15, 0.7);
  const leftEar = new THREE.Mesh(earGeo, skinMat);
  leftEar.position.set(0.195, -0.01, 0.0);
  head.add(leftEar);

  const rightEar = new THREE.Mesh(earGeo, skinMat);
  rightEar.position.set(-0.195, -0.01, 0.0);
  head.add(rightEar);

  // Vivid Sapphire-Blue 3D Eyes with Sclera, Pupils, Catchlights & Determined Blonde Eyebrows
  const scleraMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const blueIrisMat = new THREE.MeshBasicMaterial({ color: 0x0284c7 });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x020617 });
  const whiskerMat = new THREE.MeshBasicMaterial({ color: 0x451a03 });

  for (const side of [-1, 1]) {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(side * 0.072, 0.012, 0.178);
    eyeGroup.rotation.y = side * 0.18;
    head.add(eyeGroup);

    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.034, 12, 12), scleraMat);
    sclera.scale.set(1.2, 0.88, 0.55);
    eyeGroup.add(sclera);

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 12), blueIrisMat);
    iris.scale.set(1.0, 1.0, 0.5);
    iris.position.z = 0.012;
    eyeGroup.add(iris);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.012, 10, 10), pupilMat);
    pupil.scale.set(1.0, 1.0, 0.5);
    pupil.position.z = 0.018;
    eyeGroup.add(pupil);

    const catchlight = new THREE.Mesh(new THREE.SphereGeometry(0.005, 6, 6), scleraMat);
    catchlight.position.set(side * 0.006, 0.006, 0.023);
    eyeGroup.add(catchlight);

    // Determined Angled Blonde Eyebrow
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.014, 0.018), goldenHairMat);
    brow.position.set(side * 0.072, 0.048, 0.188);
    brow.rotation.z = side * -0.24;
    brow.rotation.y = side * 0.18;
    head.add(brow);

    // 3 Iconic Whisker Marks on each cheek (matching the 3D Naruto picture)
    for (let w = 0; w < 3; w++) {
      const whisker = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.006, 0.01), whiskerMat);
      const wy = -0.028 - w * 0.022;
      whisker.position.set(side * 0.115, wy, 0.165 - w * 0.008);
      whisker.rotation.y = side * 0.52;
      whisker.rotation.z = side * (0.08 - w * 0.08);
      head.add(whisker);
    }
  }

  // Determined Mouth Line
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.008, 0.01), whiskerMat);
  mouth.position.set(0, -0.082, 0.182);
  head.add(mouth);

  // Forehead Protector (Hitai-ate) & Spiky 3D Golden Hair
  let leftRibbonTail: THREE.Mesh | null = null;
  let rightRibbonTail: THREE.Mesh | null = null;

  if (isShinobiHero || charDef.id === 'ryu') {
    const bandMat = isShinobiHero ? headbandBlackMat : goldenHairMat;

    // Curved Black Cloth Headband around forehead
    const headbandCylinder = new THREE.Mesh(
      new THREE.CylinderGeometry(0.203, 0.201, 0.082, 24),
      bandMat
    );
    headbandCylinder.scale.set(0.96, 1.0, 1.0);
    headbandCylinder.position.y = 0.078;
    head.add(headbandCylinder);

    // Curved Brushed-Steel Leaf Village Plate (front & back so it's visible from camera too)
    const frontPlateGeo = new THREE.CylinderGeometry(
      0.209,
      0.207,
      0.064,
      20,
      1,
      false,
      -Math.PI * 0.28,
      Math.PI * 0.56
    );
    const frontPlate = new THREE.Mesh(frontPlateGeo, steelPlateMat);
    frontPlate.scale.set(0.96, 1.0, 1.0);
    frontPlate.position.y = 0.078;
    head.add(frontPlate);

    // Headband Knot at Back of Head
    const knotMesh = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), bandMat);
    knotMesh.position.set(0, 0.075, -0.21);
    head.add(knotMesh);

    // Long Flowing Black Cloth Ribbon Tails (streaming dynamically in the wind like the photo)
    const ribbonGeo = new THREE.BoxGeometry(0.052, 0.022, 0.42);
    ribbonGeo.translate(0, 0, -0.21);

    leftRibbonTail = new THREE.Mesh(ribbonGeo, bandMat);
    leftRibbonTail.position.set(0.03, 0.08, -0.2);
    leftRibbonTail.rotation.set(0.18, 0.28, 0.12);
    head.add(leftRibbonTail);

    rightRibbonTail = new THREE.Mesh(ribbonGeo, bandMat);
    rightRibbonTail.position.set(-0.03, 0.065, -0.2);
    rightRibbonTail.rotation.set(-0.08, -0.22, -0.1);
    head.add(rightRibbonTail);

    // Full-HD Sculpted Multi-Layered Spiky Golden-Yellow Hair
    const hairBaseDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.212, 18, 16, 0, Math.PI * 2, 0, Math.PI * 0.58),
      goldenHairMat
    );
    hairBaseDome.position.y = 0.04;
    head.add(hairBaseDome);

    const primarySpikeGeo = new THREE.ConeGeometry(0.078, 0.24, 6);
    const secondarySpikeGeo = new THREE.ConeGeometry(0.058, 0.18, 5);

    // 16 sculpted hair spikes radiating across crown, back, and temples
    const hairSpikes: Array<[number, number, number, number, number, number, boolean]> = [
      // Crown & Top Spikes
      [0.0, 0.31, 0.04, 0.22, 0, 0, true],
      [-0.095, 0.295, 0.03, 0.18, 0, 0.38, true],
      [0.095, 0.295, 0.03, 0.18, 0, -0.38, true],
      [-0.16, 0.24, 0.01, 0.08, 0, 0.68, true],
      [0.16, 0.24, 0.01, 0.08, 0, -0.68, true],
      // Back Spikes (Directly visible to the third-person follow camera!)
      [0.0, 0.29, -0.09, -0.42, 0, 0, true],
      [-0.1, 0.27, -0.09, -0.38, -0.2, 0.36, true],
      [0.1, 0.27, -0.09, -0.38, 0.2, -0.36, true],
      [-0.16, 0.2, -0.08, -0.32, -0.3, 0.65, false],
      [0.16, 0.2, -0.08, -0.32, 0.3, -0.65, false],
      [0.0, 0.21, -0.16, -0.78, 0, 0, true],
      [-0.085, 0.19, -0.15, -0.72, -0.25, 0.3, false],
      [0.085, 0.19, -0.15, -0.72, 0.25, -0.3, false],
      // Front Bangs / Sideburns framing the headband
      [-0.185, 0.04, 0.09, 0.2, 0, 2.65, false],
      [0.185, 0.04, 0.09, 0.2, 0, -2.65, false],
      [0.0, 0.24, 0.13, 0.55, 0, 0, false],
    ];

    for (const [sx, sy, sz, rx, ry, rz, isLarge] of hairSpikes) {
      const spike = new THREE.Mesh(isLarge ? primarySpikeGeo : secondarySpikeGeo, goldenHairMat);
      spike.position.set(sx, sy, sz);
      spike.rotation.set(rx, ry, rz);
      head.add(spike);
    }
  } else {
    const brimGeo = new THREE.CylinderGeometry(0.35, 0.38, 0.04, 16);
    const brim = new THREE.Mesh(brimGeo, goldenHairMat);
    brim.position.y = 0.18;
    head.add(brim);

    const crownGeo = new THREE.CylinderGeometry(0.21, 0.23, 0.16, 16);
    const crown = new THREE.Mesh(crownGeo, goldenHairMat);
    crown.position.y = 0.09;
    brim.add(crown);
  }

  // -------------------------------------------------------------
  // 3. Articulated Arms, Left Shoulder Scroll Patch, Sculpted Hands & Blazing Rasengan Orb
  // -------------------------------------------------------------
  const buildSculptedHand = (side: 1 | -1): THREE.Group => {
    const handGroup = new THREE.Group();
    // Palm
    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 12), skinMat);
    palm.scale.set(0.95, 1.1, 0.65);
    handGroup.add(palm);

    // 5 Sculpted Fingers (spread dynamically like the 3D render)
    const fingerGeo = new THREE.CapsuleGeometry(0.014, 0.048, 6, 8);
    const fingerAngles = [-0.45, -0.18, 0.06, 0.3];
    fingerAngles.forEach((angle, idx) => {
      const finger = new THREE.Mesh(fingerGeo, skinMat);
      finger.position.set(Math.sin(angle) * 0.045, -0.065, Math.cos(angle) * 0.015);
      finger.rotation.z = angle * 0.7;
      finger.rotation.x = 0.25 + idx * 0.04;
      handGroup.add(finger);
    });

    // Thumb
    const thumb = new THREE.Mesh(fingerGeo, skinMat);
    thumb.position.set(side * -0.055, -0.025, 0.025);
    thumb.rotation.z = side * -0.65;
    thumb.rotation.x = 0.35;
    handGroup.add(thumb);

    return handGroup;
  };

  // Left Arm (Two-Segment Articulated Shoulder -> Elbow -> Forearm -> Sculpted Hand)
  const leftArm = new THREE.Group();
  leftArm.position.set(0.32, 0.28, 0);
  torso.add(leftArm);

  const leftUpperArm = new THREE.Mesh(
    new THREE.CylinderGeometry(0.095, 0.084, 0.25, 14),
    charcoalJacketMat
  );
  leftUpperArm.position.y = -0.12;
  leftArm.add(leftUpperArm);

  // Iconic Left Shoulder Spiral Scroll Patch (exactly matching the 3D render!)
  if (isShinobiHero) {
    const patchGroup = new THREE.Group();
    patchGroup.position.set(0.088, -0.1, 0.02);
    patchGroup.rotation.z = -0.1;
    leftArm.add(patchGroup);

    const swirlDiscMat = new THREE.MeshStandardMaterial({
      map: getSwirlPatchTexture(),
      roughness: 0.4,
    });
    const swirlDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.065, 0.065, 0.018, 18),
      swirlDiscMat
    );
    swirlDisc.rotation.z = Math.PI / 2;
    patchGroup.add(swirlDisc);

    const scrollRod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.018, 0.16, 10),
      scrollWoodMat
    );
    scrollRod.position.set(0.005, 0, -0.045);
    scrollRod.rotation.x = Math.PI / 2;
    patchGroup.add(scrollRod);
  }

  // Left Elbow Pivot + Forearm
  const leftElbow = new THREE.Group();
  leftElbow.position.set(0, -0.24, 0);
  leftArm.add(leftElbow);

  const leftElbowJoint = new THREE.Mesh(new THREE.SphereGeometry(0.082, 12, 12), charcoalJacketMat);
  leftElbow.add(leftElbowJoint);

  const leftForearmMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.082, 0.072, 0.24, 14),
    charcoalJacketMat
  );
  leftForearmMesh.position.y = -0.12;
  leftElbow.add(leftForearmMesh);

  const leftCuff = new THREE.Mesh(
    new THREE.CylinderGeometry(0.078, 0.08, 0.065, 14),
    orangeFabricMat
  );
  leftCuff.position.y = -0.21;
  leftElbow.add(leftCuff);

  const leftHand = buildSculptedHand(1);
  leftHand.position.set(0, -0.28, 0.02);
  leftElbow.add(leftHand);

  // Right Arm (Two-Segment Articulated Shoulder -> Elbow -> Forearm -> Hand + Rasengan)
  const rightArm = new THREE.Group();
  rightArm.position.set(-0.32, 0.28, 0);
  torso.add(rightArm);

  const rightUpperArm = new THREE.Mesh(
    new THREE.CylinderGeometry(0.095, 0.084, 0.25, 14),
    charcoalJacketMat
  );
  rightUpperArm.position.y = -0.12;
  rightArm.add(rightUpperArm);

  const rightElbow = new THREE.Group();
  rightElbow.position.set(0, -0.24, 0);
  rightArm.add(rightElbow);

  const rightElbowJoint = new THREE.Mesh(new THREE.SphereGeometry(0.082, 12, 12), charcoalJacketMat);
  rightElbow.add(rightElbowJoint);

  const rightForearmMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.082, 0.072, 0.24, 14),
    charcoalJacketMat
  );
  rightForearmMesh.position.y = -0.12;
  rightElbow.add(rightForearmMesh);

  const rightCuff = new THREE.Mesh(
    new THREE.CylinderGeometry(0.078, 0.08, 0.065, 14),
    orangeFabricMat
  );
  rightCuff.position.y = -0.21;
  rightElbow.add(rightCuff);

  const rightHand = buildSculptedHand(-1);
  rightHand.position.set(0, -0.28, 0.02);
  rightElbow.add(rightHand);

  // Blazing 3D Blue Rasengan Chakra Orb held in Right Hand
  const rasenganGroup = new THREE.Group();
  rasenganGroup.position.set(-0.04, -0.35, 0.14);
  rasenganGroup.visible = isShinobiHero;
  rightElbow.add(rasenganGroup);

  const rasenganCoreMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
  });
  const rasenganCore = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 16), rasenganCoreMat);
  rasenganGroup.add(rasenganCore);

  const rasenganShellMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 1.4,
    transparent: true,
    opacity: 0.68,
    roughness: 0.1,
    depthWrite: false,
  });
  const rasenganShell = new THREE.Mesh(new THREE.SphereGeometry(0.165, 20, 20), rasenganShellMat);
  rasenganGroup.add(rasenganShell);

  const chakraRingMat = new THREE.MeshBasicMaterial({
    color: 0x7dd3fc,
    transparent: true,
    opacity: 0.75,
    depthWrite: false,
  });
  const chakraRingGeo = new THREE.TorusGeometry(0.19, 0.012, 8, 24);
  const chakraRing1 = new THREE.Mesh(chakraRingGeo, chakraRingMat);
  const chakraRing2 = new THREE.Mesh(chakraRingGeo, chakraRingMat);
  chakraRing2.rotation.x = Math.PI / 2.6;
  const chakraRing3 = new THREE.Mesh(chakraRingGeo, chakraRingMat);
  chakraRing3.rotation.y = Math.PI / 2.6;
  rasenganGroup.add(chakraRing1, chakraRing2, chakraRing3);

  // -------------------------------------------------------------
  // 4. Anatomical Two-Segment Legs (Hip -> Thigh -> Knee Joint -> Calf -> Ankle -> Sandal)
  // -------------------------------------------------------------
  const buildSculptedLeg = (isRightLeg: boolean): { hip: THREE.Group; knee: THREE.Group } => {
    const hipGroup = new THREE.Group();

    // Smooth Tapered Burnt-Orange Thigh
    const thighMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.118, 0.098, 0.34, 14),
      orangeFabricMat
    );
    thighMesh.position.y = -0.17;
    hipGroup.add(thighMesh);

    if (isRightLeg && isShinobiHero) {
      // Wide Black Thigh Wrap with Twin Silver Stripes & Kunai Holster
      const blackWrap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.116, 0.107, 0.14, 16),
        headbandBlackMat
      );
      blackWrap.position.y = -0.2;
      hipGroup.add(blackWrap);

      const silverStripeGeo = new THREE.CylinderGeometry(0.118, 0.113, 0.022, 16);
      const stripeTop = new THREE.Mesh(silverStripeGeo, silverMetalMat);
      stripeTop.position.y = -0.17;
      hipGroup.add(stripeTop);

      const stripeBottom = new THREE.Mesh(silverStripeGeo, silverMetalMat);
      stripeBottom.position.y = -0.225;
      hipGroup.add(stripeBottom);

      const holsterPouch = new THREE.Mesh(
        new THREE.BoxGeometry(0.055, 0.15, 0.095),
        headbandBlackMat
      );
      holsterPouch.position.set(-0.116, -0.195, 0.01);
      hipGroup.add(holsterPouch);
    }

    // Articulated Knee Pivot
    const kneeGroup = new THREE.Group();
    kneeGroup.position.set(0, -0.34, 0);
    hipGroup.add(kneeGroup);

    const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 12), orangeFabricMat);
    kneeGroup.add(kneeCap);

    // Lower Calf
    const calfMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.096, 0.078, 0.28, 14),
      orangeFabricMat
    );
    calfMesh.position.y = -0.14;
    kneeGroup.add(calfMesh);

    // White Ankle Bandage Wrap above Sandal
    const ankleWrap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.074, 0.072, 0.06, 12),
      silverMetalMat
    );
    ankleWrap.position.y = -0.25;
    kneeGroup.add(ankleWrap);

    // Shinobi Sandal Boot + Rubber Sole + Realistic Toes
    const sandalBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.165, 0.12, 0.25),
      headbandBlackMat
    );
    sandalBody.position.set(0, -0.3, 0.035);
    kneeGroup.add(sandalBody);

    const sandalSole = new THREE.Mesh(
      new THREE.BoxGeometry(0.175, 0.032, 0.28),
      silverMetalMat
    );
    sandalSole.position.set(0, -0.355, 0.04);
    kneeGroup.add(sandalSole);

    const toesMesh = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 10), skinMat);
    toesMesh.scale.set(1.05, 0.55, 0.9);
    toesMesh.position.set(0, -0.32, 0.145);
    kneeGroup.add(toesMesh);

    return { hip: hipGroup, knee: kneeGroup };
  };

  // Left Leg (+X) and Right Leg (-X)
  const leftLegParts = buildSculptedLeg(false);
  const leftLeg = leftLegParts.hip;
  const leftKnee = leftLegParts.knee;
  leftLeg.position.set(0.155, 0.7, 0);
  group.add(leftLeg);

  const rightLegParts = buildSculptedLeg(true);
  const rightLeg = rightLegParts.hip;
  const rightKnee = rightLegParts.knee;
  rightLeg.position.set(-0.155, 0.7, 0);
  group.add(rightLeg);

  // 5. Soft Grounded Contact Shadow Disc
  const shadowGeo = new THREE.CircleGeometry(0.72, 24);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x050b07,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.position.y = 0.025;
  group.add(shadowMesh);

  // 5b. Expanding Cyan Water Swim Ripple Rings (Visible only while swimming on Water Route)
  const swimRippleGroup = new THREE.Group();
  swimRippleGroup.visible = false;
  const swimRippleMat1 = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const swimRippleMat2 = new THREE.MeshBasicMaterial({
    color: 0x22d3ee,
    transparent: true,
    opacity: 0.52,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const swimRingGeo = new THREE.RingGeometry(0.45, 0.62, 24);
  swimRingGeo.rotateX(-Math.PI / 2);
  const swimRipple1 = new THREE.Mesh(swimRingGeo, swimRippleMat1);
  swimRipple1.position.y = 0.14;
  const swimRipple2 = new THREE.Mesh(swimRingGeo, swimRippleMat2);
  swimRipple2.position.y = 0.13;
  swimRippleGroup.add(swimRipple1, swimRipple2);
  group.add(swimRippleGroup);

  // 6. Shield Energy Bubble
  const shieldGeo = new THREE.SphereGeometry(1.22, 24, 24);
  const shieldMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.65,
    transparent: true,
    opacity: 0,
    roughness: 0.1,
    metalness: 0.15,
    depthWrite: false,
  });
  const shieldMesh = new THREE.Mesh(shieldGeo, shieldMat);
  shieldMesh.position.y = 1.1;
  shieldMesh.visible = false;
  group.add(shieldMesh);

  // 7. Battle World 3D Katana / Explorer Sword + Slash Crescent & Whirlwind VFX (Hidden in Runner Mode)
  const battleWeaponGroup = new THREE.Group();
  battleWeaponGroup.position.set(0.02, -0.3, 0.08);
  battleWeaponGroup.visible = false;
  rightElbow.add(battleWeaponGroup);

  const hiltMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7, metalness: 0.3 });
  const guardMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.25,
    metalness: 0.9,
    emissive: 0x92400e,
    emissiveIntensity: 0.25,
  });
  const bladeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.32,
    roughness: 0.14,
    metalness: 0.95,
  });

  const swordHilt = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.22, 8), hiltMat);
  swordHilt.rotation.x = Math.PI / 2;
  swordHilt.position.set(0, 0, -0.02);
  battleWeaponGroup.add(swordHilt);

  const swordGuard = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.035, 0.05), guardMat);
  swordGuard.position.set(0, 0, 0.1);
  battleWeaponGroup.add(swordGuard);

  const swordBlade = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.08, 0.92), bladeMat);
  swordBlade.position.set(0, 0.01, 0.56);
  battleWeaponGroup.add(swordBlade);

  const slashArcGeo = new THREE.TorusGeometry(1.15, 0.085, 8, 22, Math.PI * 0.85);
  const slashArcMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const slashArcMesh = new THREE.Mesh(slashArcGeo, slashArcMat);
  slashArcMesh.position.set(0, 1.05, 0.35);
  slashArcMesh.visible = false;
  group.add(slashArcMesh);

  const whirlRingGeo = new THREE.RingGeometry(0.95, 1.55, 28);
  whirlRingGeo.rotateX(-Math.PI / 2);
  const whirlRingMat = new THREE.MeshBasicMaterial({
    color: 0xf59e0b,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const whirlRingMesh = new THREE.Mesh(whirlRingGeo, whirlRingMat);
  whirlRingMesh.position.set(0, 0.18, 0);
  whirlRingMesh.visible = false;
  group.add(whirlRingMesh);

  // Coin-Collection Chakra Pulse & Combat Animation State
  let coinCollectFlash = 0;
  let lastLocoTime = 0;
  let attackTimer = 0;
  let attackDuration = 0.32;
  let attackComboStep = 1;
  let attackIsSpecial = false;
  let isBlockingPose = false;
  let hitFlashTimer = 0;

  const triggerCoinCollect = () => {
    coinCollectFlash = 1.0;
  };

  const setCombatGearVisible = (visible: boolean) => {
    battleWeaponGroup.visible = visible;
    if (!visible) {
      slashArcMesh.visible = false;
      whirlRingMesh.visible = false;
      isBlockingPose = false;
      attackTimer = 0;
    }
  };

  const setBlocking = (blocking: boolean) => {
    isBlockingPose = blocking;
  };

  const triggerAttackAnim = (comboStep: number, isSpecial: boolean) => {
    attackComboStep = comboStep;
    attackIsSpecial = isSpecial;
    attackDuration = isSpecial ? 0.44 : 0.3;
    attackTimer = attackDuration;
  };

  const triggerHitFlash = () => {
    hitFlashTimer = 0.22;
  };

  const setDead = (dead: boolean) => {
    if (!dead) {
      group.rotation.x = 0;
      group.rotation.z = 0;
      torso.position.y = 0.96;
      torso.rotation.set(0, 0, 0);
      head.rotation.set(0, 0, 0);
      leftLeg.rotation.set(0, 0, 0);
      rightLeg.rotation.set(0, 0, 0);
      leftKnee.rotation.set(0, 0, 0);
      rightKnee.rotation.set(0, 0, 0);
      leftArm.rotation.set(0, 0, 0);
      rightArm.rotation.set(0, 0, 0);
      leftElbow.rotation.set(0, 0, 0);
      rightElbow.rotation.set(0, 0, 0);
      shadowMesh.scale.set(1, 1, 1);
      shadowMesh.position.y = 0.025;
      return;
    }
    slashArcMesh.visible = false;
    whirlRingMesh.visible = false;
    shieldMesh.visible = false;
    isBlockingPose = false;
    attackTimer = 0;
  };

  const animateDeath = (progress: number) => {
    const p = Math.max(0, Math.min(1, progress));
    const easeOut = 1 - Math.pow(1 - p, 2.5);
    slashArcMesh.visible = false;
    whirlRingMesh.visible = false;
    shieldMesh.visible = false;

    // Dramatic backwards collapse onto the ground
    group.rotation.x = -Math.PI * 0.47 * easeOut;
    group.rotation.z = 0.16 * easeOut;
    torso.position.y = 0.96 - 0.18 * easeOut;
    torso.rotation.x = -0.25 * easeOut;
    head.rotation.x = 0.32 * easeOut;
    leftLeg.rotation.x = 0.15 * easeOut;
    rightLeg.rotation.x = -0.1 * easeOut;
    leftKnee.rotation.x = 0.42 * easeOut;
    rightKnee.rotation.x = 0.28 * easeOut;
    leftArm.rotation.x = -0.45 * easeOut;
    leftArm.rotation.z = 0.65 * easeOut;
    rightArm.rotation.x = -0.35 * easeOut;
    rightArm.rotation.z = -0.75 * easeOut;
    shadowMesh.scale.set(1 + 0.45 * easeOut, 1 + 0.45 * easeOut, 1);
    shadowMesh.position.y = 0.025;
  };

  const applyRealisticJumpPose = (verticalVel: number, speedRatio: number) => {
    // Normalize vertical velocity: >0 rising takeoff, ~0 apex hangtime, <0 landing brace
    const vNorm = Math.max(-1, Math.min(1, verticalVel / 9.5));
    const rise = Math.max(0, vNorm); // 0..1 ascending
    const fall = Math.max(0, -vNorm); // 0..1 descending
    const tuck = 1 - Math.abs(vNorm); // 1 near apex

    torso.position.y = 0.98 + rise * 0.06 - fall * 0.03;
    torso.rotation.x = 0.16 + rise * 0.14 + tuck * 0.08 - fall * 0.14;
    torso.rotation.y = -0.14 * rise + 0.05 * fall;
    torso.rotation.z = -0.04 * tuck;
    head.rotation.x = -0.12 - rise * 0.1 + fall * 0.16;
    head.rotation.y = 0;

    // Lead leg drives high on launch, holds tuck at apex, extends downward to brace landing
    leftLeg.rotation.x = -0.95 * rise - 0.85 * tuck - 0.32 * fall;
    leftKnee.rotation.x = 1.45 * rise + 1.5 * tuck + 0.42 * fall;
    leftLeg.rotation.z = 0.08 + fall * 0.05;

    // Trail leg pushes off straight on takeoff, bends into mid-air tuck, prepares landing
    rightLeg.rotation.x = 0.58 * rise - 0.45 * tuck - 0.18 * fall;
    rightKnee.rotation.x = 0.32 * rise + 1.38 * tuck + 0.36 * fall;
    rightLeg.rotation.z = -0.08 - fall * 0.05;

    // Athletic arms drive upward at takeoff, balance wide at apex/descent
    leftArm.rotation.x = -1.48 * rise - 0.9 * tuck - 0.55 * fall;
    leftElbow.rotation.x = -0.55 * rise - 0.75 * tuck - 0.45 * fall;
    leftArm.rotation.z = 0.14 + tuck * 0.32 + fall * 0.48;

    rightArm.rotation.x = -0.35 * rise - 0.85 * tuck - 0.48 * fall;
    rightElbow.rotation.x = -1.15 * rise - 0.78 * tuck - 0.48 * fall;
    rightArm.rotation.z = -0.16 - tuck * 0.32 - fall * 0.48;

    const shadowScale = Math.max(0.45, Math.min(0.95, 0.72 - tuck * 0.22 + fall * 0.16 - Math.min(0.08, speedRatio * 0.02)));
    shadowMesh.scale.set(shadowScale, shadowScale, shadowScale);
  };

  const animateRun = (
    time: number,
    speedRatio: number,
    isJumping: boolean,
    isSliding: boolean,
    verticalVel: number = 0,
    landingFactor: number = 0,
    isSwimming: boolean = false
  ) => {
    if (coinCollectFlash > 0) {
      coinCollectFlash = Math.max(0, coinCollectFlash - 0.07);
    }

    // Animate spinning Rasengan chakra orb & golden coin-pickup surge
    if (rasenganGroup.visible) {
      chakraRing1.rotation.z = time * 14;
      chakraRing1.rotation.x = time * 9;
      chakraRing2.rotation.y = -time * 16;
      chakraRing3.rotation.z = time * 12;

      const pulseScale = 1.0 + Math.sin(time * 18) * 0.08 + coinCollectFlash * 0.55;
      rasenganGroup.scale.setScalar(pulseScale);
      rasenganShellMat.emissive.setHex(coinCollectFlash > 0.2 ? 0xf59e0b : 0x0284c7);
      rasenganShellMat.emissiveIntensity = 1.4 + coinCollectFlash * 1.8;
    }

    // Animate flowing black headband ribbon tails dynamically with speed & jump arc
    if (leftRibbonTail && rightRibbonTail) {
      const windWave = Math.sin(time * 17 * Math.max(0.6, speedRatio));
      const jumpLift = isJumping ? -Math.max(-0.35, Math.min(0.35, verticalVel * 0.04)) : 0;
      leftRibbonTail.rotation.x = 0.26 + windWave * 0.25 + jumpLift;
      leftRibbonTail.rotation.y = 0.26 + Math.cos(time * 13) * 0.16;
      rightRibbonTail.rotation.x = -0.02 - windWave * 0.25 + jumpLift;
      rightRibbonTail.rotation.y = -0.24 - Math.sin(time * 13) * 0.16;
    }

    // Toggle expanding water ripple rings only while actively swimming
    swimRippleGroup.visible = isSwimming && !isJumping;
    if (swimRippleGroup.visible) {
      const r1 = (time * 1.7) % 1;
      const r2 = (time * 1.7 + 0.5) % 1;
      swimRipple1.scale.setScalar(0.85 + r1 * 1.45);
      swimRippleMat1.opacity = (1 - r1) * 0.72;
      swimRipple2.scale.setScalar(0.85 + r2 * 1.65);
      swimRippleMat2.opacity = (1 - r2) * 0.55;
    }

    if (isSwimming && !isJumping) {
      // Realistic Prone Freestyle / Dive Swimming Biomechanics
      const strokeFreq = time * 8.2 * Math.max(0.65, speedRatio);
      const diveDepth = isSliding ? 0.3 : 0;
      const buoyBob = Math.sin(strokeFreq * 2) * 0.06;

      torso.position.y = 0.58 + buoyBob - diveDepth;
      torso.rotation.x = isSliding ? 1.42 : 1.18;
      torso.rotation.y = Math.sin(strokeFreq) * 0.16;
      torso.rotation.z = Math.sin(strokeFreq) * 0.22;

      head.rotation.x = isSliding ? -0.95 : -0.82;
      head.rotation.y = Math.sin(strokeFreq) * -0.18;

      // Alternating windmill freestyle arm strokes pulling through water
      const lStroke = strokeFreq;
      const rStroke = strokeFreq + Math.PI;
      leftArm.rotation.x = lStroke * -1.0;
      leftArm.rotation.z = 0.32 + Math.max(0, Math.sin(lStroke)) * 0.25;
      leftElbow.rotation.x = -0.35 - Math.max(0, Math.cos(lStroke)) * 0.75;

      rightArm.rotation.x = rStroke * -1.0;
      rightArm.rotation.z = -0.32 - Math.max(0, Math.sin(rStroke)) * 0.25;
      rightElbow.rotation.x = -0.35 - Math.max(0, Math.cos(rStroke)) * 0.75;

      // Rapid trailing flutter kicks in water
      const kick = Math.sin(strokeFreq * 2.4);
      leftLeg.rotation.x = 1.25 + kick * 0.28;
      leftKnee.rotation.x = Math.max(0.08, -kick * 0.35);
      rightLeg.rotation.x = 1.25 - kick * 0.28;
      rightKnee.rotation.x = Math.max(0.08, kick * 0.35);
      leftLeg.rotation.z = 0.05;
      rightLeg.rotation.z = -0.05;

      shadowMesh.scale.set(1.15, 1.35, 1.0);
      return;
    }

    if (isSliding) {
      // Realistic baseball/parkour slide: torso leans back low, lead leg extended, trailing knee tucked
      torso.position.y = 0.46;
      torso.rotation.x = -0.84;
      torso.rotation.y = 0.2;
      torso.rotation.z = -0.06;
      head.rotation.x = 0.58;
      head.rotation.y = -0.14;
      leftLeg.rotation.x = -1.28;
      leftKnee.rotation.x = 0.16;
      rightLeg.rotation.x = -0.62;
      rightKnee.rotation.x = 1.48;
      leftLeg.rotation.z = 0;
      rightLeg.rotation.z = 0;
      leftArm.rotation.x = -0.92;
      leftElbow.rotation.x = -0.88;
      leftArm.rotation.z = 0.24;
      rightArm.rotation.x = 0.58;
      rightElbow.rotation.x = -0.82;
      rightArm.rotation.z = -0.28;
      shadowMesh.scale.set(1.45, 1.45, 1.45);
      return;
    }

    if (isJumping) {
      applyRealisticJumpPose(verticalVel, speedRatio);
      return;
    }

    // Lifelike Human Sprint Biomechanics: asymmetric stride, knee drive, heel kick, counter-twist & landing flex
    const landSquash = Math.max(0, Math.min(1, landingFactor));
    const runFreq = time * 14.0 * Math.max(0.28, speedRatio);
    const stride = Math.sin(runFreq);
    const strideCos = Math.cos(runFreq);
    const doubleWave = Math.abs(stride);

    // Double-peak athletic vertical bounce + deep shock absorption on jump touchdown
    torso.position.y = 0.96 + doubleWave * 0.115 - landSquash * 0.19;
    torso.rotation.x = 0.26 + Math.min(0.18, speedRatio * 0.09) + landSquash * 0.18;
    // Counter-rotating ribcage + natural subtle hip/shoulder lateral roll
    torso.rotation.y = stride * 0.2;
    torso.rotation.z = stride * 0.065;
    // Head stays counter-stabilized looking straight down the route
    head.rotation.x = -0.22 - landSquash * 0.08;
    head.rotation.y = -stride * 0.14;

    // Legs: snappy forward knee lift, full rear push-off extension, athletic heel-kick curl
    const leftForward = Math.max(0, -stride);
    const rightForward = Math.max(0, stride);
    leftLeg.rotation.x = -stride * 1.02 - leftForward * 0.14 - landSquash * 0.28;
    rightLeg.rotation.x = stride * 1.02 - rightForward * 0.14 - landSquash * 0.28;
    leftKnee.rotation.x = Math.max(0.1, (strideCos * 0.5 + 0.5) * 1.48) + landSquash * 0.58;
    rightKnee.rotation.x = Math.max(0.1, (-strideCos * 0.5 + 0.5) * 1.48) + landSquash * 0.58;
    leftLeg.rotation.z = 0.03;
    rightLeg.rotation.z = -0.03;

    // Arms: real opposite-phase sprinter drive with elbows pumping slightly inward across chest
    const coinReachBoost = coinCollectFlash * -0.75;
    leftArm.rotation.x = stride * 0.92 + coinReachBoost;
    leftElbow.rotation.x = -1.28 + coinCollectFlash * 0.7 + leftForward * 0.36;
    leftArm.rotation.z = 0.14 - Math.max(0, stride) * 0.06;

    rightArm.rotation.x = -stride * 0.82 - 0.14;
    rightElbow.rotation.x = -1.32 + rightForward * 0.26;
    rightArm.rotation.z = -0.2 + Math.max(0, -stride) * 0.06;

    const runShadow = 0.92 + (1 - doubleWave) * 0.12 + landSquash * 0.2;
    shadowMesh.scale.set(runShadow, runShadow, 1.0);
  };

  const animateLocomotion = (
    time: number,
    mode: 'IDLE' | 'WALK' | 'RUN',
    speedRatio: number,
    isJumping: boolean,
    landingFactor: number,
    verticalVel: number = 0
  ) => {
    if (coinCollectFlash > 0) {
      coinCollectFlash = Math.max(0, coinCollectFlash - 0.07);
    }

    if (rasenganGroup.visible) {
      chakraRing1.rotation.z = time * 12;
      chakraRing1.rotation.x = time * 8;
      chakraRing2.rotation.y = -time * 14;
      chakraRing3.rotation.z = time * 10;
      const pulseScale = 0.85 + Math.sin(time * 14) * 0.06 + coinCollectFlash * 0.5;
      rasenganGroup.scale.setScalar(pulseScale);
      rasenganShellMat.emissive.setHex(coinCollectFlash > 0.2 ? 0xf59e0b : 0x0284c7);
      rasenganShellMat.emissiveIntensity = 1.2 + coinCollectFlash * 1.6;
    }

    if (leftRibbonTail && rightRibbonTail) {
      const breeze = Math.sin(time * (mode === 'IDLE' ? 4.5 : mode === 'WALK' ? 9.5 : 16.5));
      const amp = mode === 'IDLE' ? 0.1 : mode === 'WALK' ? 0.17 : 0.26;
      const jumpLift = isJumping ? -Math.max(-0.35, Math.min(0.35, verticalVel * 0.04)) : 0;
      leftRibbonTail.rotation.x = 0.14 + breeze * amp + jumpLift;
      leftRibbonTail.rotation.y = 0.24 + Math.cos(time * 6) * 0.11;
      rightRibbonTail.rotation.x = -0.04 - breeze * amp + jumpLift;
      rightRibbonTail.rotation.y = -0.22 - Math.sin(time * 6) * 0.11;
    }

    if (isJumping) {
      applyRealisticJumpPose(verticalVel, speedRatio);
      return;
    }

    const landSquash = Math.max(0, Math.min(1, landingFactor));

    if (mode === 'IDLE') {
      // Natural lifelike breathing, subtle weight shift & alert athletic stance
      const breath = Math.sin(time * 2.4);
      const shift = Math.sin(time * 0.85);
      torso.position.y = 0.96 + breath * 0.018 - landSquash * 0.2;
      torso.rotation.x = 0.03 + landSquash * 0.24;
      torso.rotation.y = shift * 0.05;
      torso.rotation.z = shift * 0.025;
      head.rotation.x = -0.02 + breath * 0.025;
      head.rotation.y = Math.sin(time * 0.72) * 0.14;

      leftLeg.rotation.x = -landSquash * 0.38;
      rightLeg.rotation.x = -landSquash * 0.38;
      leftKnee.rotation.x = 0.08 + landSquash * 0.82;
      rightKnee.rotation.x = 0.08 + landSquash * 0.82;
      leftLeg.rotation.z = 0.04;
      rightLeg.rotation.z = -0.04;

      leftArm.rotation.x = 0.05 + breath * 0.04;
      leftElbow.rotation.x = -0.32 - landSquash * 0.35;
      leftArm.rotation.z = 0.09;
      rightArm.rotation.x = -0.06 - breath * 0.04;
      rightElbow.rotation.x = -0.38 - landSquash * 0.35;
      rightArm.rotation.z = -0.09;
      shadowMesh.scale.set(1.0 + landSquash * 0.2, 1.0 + landSquash * 0.2, 1.0);
      return;
    }

    if (mode === 'WALK') {
      // Smooth natural human walking gait with hip/shoulder counter-roll
      const walkFreq = time * 8.0 * Math.max(0.6, speedRatio);
      const stride = Math.sin(walkFreq);
      const strideCos = Math.cos(walkFreq);

      torso.position.y = 0.96 + Math.abs(stride) * 0.045 - landSquash * 0.16;
      torso.rotation.x = 0.09 + landSquash * 0.18;
      torso.rotation.y = stride * 0.11;
      torso.rotation.z = stride * 0.035;
      head.rotation.x = -0.06;
      head.rotation.y = -stride * 0.07;

      leftLeg.rotation.x = -stride * 0.54;
      rightLeg.rotation.x = stride * 0.54;
      leftKnee.rotation.x = Math.max(0.06, (strideCos * 0.5 + 0.5) * 0.82) + landSquash * 0.45;
      rightKnee.rotation.x = Math.max(0.06, (-strideCos * 0.5 + 0.5) * 0.82) + landSquash * 0.45;
      leftLeg.rotation.z = 0.02;
      rightLeg.rotation.z = -0.02;

      leftArm.rotation.x = stride * 0.48;
      leftElbow.rotation.x = -0.52 + Math.max(0, -stride) * 0.28;
      leftArm.rotation.z = 0.09;
      rightArm.rotation.x = -stride * 0.48;
      rightElbow.rotation.x = -0.56 + Math.max(0, stride) * 0.28;
      rightArm.rotation.z = -0.09;
      shadowMesh.scale.set(1.0 + landSquash * 0.14, 1.0 + landSquash * 0.14, 1.0);
      return;
    }

    // Athletic Sprinting / Running gait with full biomechanics & landing shock absorption
    const runFreq = time * 13.6 * Math.max(0.65, speedRatio);
    const stride = Math.sin(runFreq);
    const strideCos = Math.cos(runFreq);
    const doubleWave = Math.abs(stride);
    const leftForward = Math.max(0, -stride);
    const rightForward = Math.max(0, stride);

    torso.position.y = 0.96 + doubleWave * 0.105 - landSquash * 0.18;
    torso.rotation.x = 0.24 + Math.min(0.14, speedRatio * 0.08) + landSquash * 0.16;
    torso.rotation.y = stride * 0.18;
    torso.rotation.z = stride * 0.06;
    head.rotation.x = -0.18;
    head.rotation.y = -stride * 0.12;

    leftLeg.rotation.x = -stride * 0.96 - leftForward * 0.12 - landSquash * 0.24;
    rightLeg.rotation.x = stride * 0.96 - rightForward * 0.12 - landSquash * 0.24;
    leftKnee.rotation.x = Math.max(0.08, (strideCos * 0.5 + 0.5) * 1.44) + landSquash * 0.48;
    rightKnee.rotation.x = Math.max(0.08, (-strideCos * 0.5 + 0.5) * 1.44) + landSquash * 0.48;
    leftLeg.rotation.z = 0.025;
    rightLeg.rotation.z = -0.025;

    leftArm.rotation.x = stride * 0.88 + coinCollectFlash * -0.6;
    leftElbow.rotation.x = -1.24 + leftForward * 0.34;
    leftArm.rotation.z = 0.12;
    rightArm.rotation.x = -stride * 0.78 - 0.14;
    rightElbow.rotation.x = -1.28 + rightForward * 0.24;
    rightArm.rotation.z = -0.18;
    const runShadow = 0.92 + (1 - doubleWave) * 0.1 + landSquash * 0.18;
    shadowMesh.scale.set(runShadow, runShadow, 1.0);
  };

  const animateCombatLayer = (time: number) => {
    const dt = lastLocoTime > 0 ? Math.max(0, Math.min(0.05, time - lastLocoTime)) : 0.016;
    lastLocoTime = time;

    if (hitFlashTimer > 0) {
      hitFlashTimer = Math.max(0, hitFlashTimer - dt);
      torso.rotation.x -= (hitFlashTimer / 0.22) * 0.28;
    }

    if (attackTimer > 0) {
      attackTimer = Math.max(0, attackTimer - dt);
      const progress = 1.0 - attackTimer / attackDuration;

      // Smooth anticipation -> explosive snap -> controlled follow-through curve
      const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
      const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

      if (attackIsSpecial) {
        // 360° Whirlwind Power Slash: crouch coil (0-0.18), high-speed spin (0.18-0.82), landing settle
        const spinP = Math.max(0, Math.min(1, (progress - 0.14) / 0.72));
        const coil = progress < 0.14 ? easeInOut(progress / 0.14) : 1 - easeOutCubic(Math.min(1, (progress - 0.14) / 0.3));
        const activeArc = Math.sin(spinP * Math.PI);

        torso.position.y = 0.96 - coil * 0.16 + Math.sin(spinP * Math.PI) * 0.12;
        torso.rotation.y = easeInOut(spinP) * Math.PI * 2;
        torso.rotation.x = 0.28 * activeArc + coil * 0.22;
        torso.rotation.z = 0.12 * activeArc;
        head.rotation.x = -0.18;

        leftLeg.rotation.x = -0.45 * activeArc;
        leftKnee.rotation.x = 0.75 * activeArc;
        rightLeg.rotation.x = 0.38 * activeArc;
        rightKnee.rotation.x = 0.55 * activeArc;

        rightArm.rotation.x = -1.45;
        rightArm.rotation.z = -1.32;
        rightElbow.rotation.x = -0.18;
        leftArm.rotation.x = -0.82;
        leftArm.rotation.z = 1.05;
        leftElbow.rotation.x = -0.35;

        bladeMat.emissive.setHex(0xf59e0b);
        bladeMat.emissiveIntensity = 0.95;

        slashArcMesh.visible = true;
        slashArcMesh.rotation.set(Math.PI / 2, spinP * Math.PI * 2.4, 0);
        slashArcMesh.scale.setScalar(1.35 + spinP * 0.75);
        slashArcMat.color.setHex(0xf59e0b);
        slashArcMat.opacity = (1 - spinP) * 0.92;

        whirlRingMesh.visible = true;
        whirlRingMesh.scale.setScalar(0.85 + spinP * 2.9);
        whirlRingMat.opacity = (1 - spinP) * 0.85;
      } else if (attackComboStep === 3) {
        // Combo 3 Finisher: Heavy Double-Arm Overhead Cleave with leap & ground slam
        const windup = progress < 0.28 ? easeInOut(progress / 0.28) : 0;
        const strike = progress >= 0.28 && progress < 0.62 ? easeOutCubic((progress - 0.28) / 0.34) : progress >= 0.62 ? 1 : 0;
        const recover = progress >= 0.62 ? easeInOut((progress - 0.62) / 0.38) : 0;
        const slam = strike * (1 - recover * 0.8);

        torso.position.y = 0.96 + windup * 0.14 - slam * 0.2;
        torso.rotation.x = -0.28 * windup + 0.56 * slam;
        torso.rotation.y = 0.18 * windup - 0.18 * slam;
        torso.rotation.z = 0;
        head.rotation.x = 0.18 * windup - 0.28 * slam;

        // Forward athletic lunge
        leftLeg.rotation.x = -0.78 * slam;
        leftKnee.rotation.x = 1.15 * slam;
        rightLeg.rotation.x = 0.58 * slam;
        rightKnee.rotation.x = 0.32 * slam;

        // Both arms rise high overhead then smash straight down
        rightArm.rotation.x = -2.45 * (1 - strike) + 0.48 * slam;
        rightArm.rotation.z = -0.22 * (1 - slam);
        rightElbow.rotation.x = -0.28;
        leftArm.rotation.x = -2.25 * (1 - strike) + 0.38 * slam;
        leftArm.rotation.z = 0.25 * (1 - slam);
        leftElbow.rotation.x = -0.4;

        bladeMat.emissive.setHex(0xf59e0b);
        bladeMat.emissiveIntensity = 0.85 * (1 - recover * 0.7);

        const arcAlpha = Math.sin(Math.min(1, Math.max(0, (progress - 0.22) / 0.55)) * Math.PI);
        slashArcMesh.visible = arcAlpha > 0.05;
        slashArcMesh.rotation.set(Math.PI * 0.5, Math.PI * 0.5, -0.35 + strike * 1.6);
        slashArcMesh.scale.setScalar(1.2 + arcAlpha * 0.45);
        slashArcMat.color.setHex(0xf59e0b);
        slashArcMat.opacity = arcAlpha * 0.9;

        whirlRingMesh.visible = progress > 0.38;
        const ringP = Math.max(0, (progress - 0.38) / 0.62);
        whirlRingMesh.scale.setScalar(0.7 + ringP * 2.1);
        whirlRingMat.opacity = (1 - ringP) * 0.68;
      } else {
        // Combo 1 (Diagonal Forehand Cut) & Combo 2 (Reverse Rising Cross Cut)
        const dir = attackComboStep === 1 ? 1 : -1;
        // 0..0.22 windup coil, 0.22..0.56 explosive snap slash, 0.56..1.0 controlled follow-through
        const slashT =
          progress < 0.22
            ? -0.24 * easeInOut(progress / 0.22)
            : progress < 0.56
            ? -0.24 + 1.24 * easeOutCubic((progress - 0.22) / 0.34)
            : 1.0 - 0.18 * easeInOut((progress - 0.56) / 0.44);
        const strikeStrength = Math.sin(Math.max(0, Math.min(1, (progress - 0.14) / 0.68)) * Math.PI);

        torso.position.y = 0.96 - strikeStrength * 0.1;
        torso.rotation.y = dir * (0.68 - slashT * 1.48);
        torso.rotation.x = 0.12 + strikeStrength * 0.28;
        torso.rotation.z = dir * -0.09 * strikeStrength;
        head.rotation.y = -torso.rotation.y * 0.65;
        head.rotation.x = -0.14;

        // Real stepping lunge & weight transfer into the cut
        if (dir === 1) {
          leftLeg.rotation.x = -0.62 * strikeStrength;
          leftKnee.rotation.x = 0.85 * strikeStrength;
          rightLeg.rotation.x = 0.42 * strikeStrength;
          rightKnee.rotation.x = 0.25 * strikeStrength;
        } else {
          rightLeg.rotation.x = -0.62 * strikeStrength;
          rightKnee.rotation.x = 0.85 * strikeStrength;
          leftLeg.rotation.x = 0.42 * strikeStrength;
          leftKnee.rotation.x = 0.25 * strikeStrength;
        }

        // Sword arm whips through diagonal plane; off-arm counter-balances behind
        if (dir === 1) {
          rightArm.rotation.x = -1.95 + slashT * 2.2;
          rightArm.rotation.z = -1.05 + slashT * 1.78;
          rightElbow.rotation.x = -0.45 + strikeStrength * 0.25;
        } else {
          rightArm.rotation.x = -0.35 - slashT * 1.65;
          rightArm.rotation.z = 0.92 - slashT * 1.72;
          rightElbow.rotation.x = -0.58 + strikeStrength * 0.3;
        }
        leftArm.rotation.x = 0.42 * strikeStrength;
        leftArm.rotation.z = 0.42 + strikeStrength * 0.22;
        leftElbow.rotation.x = -0.82;

        bladeMat.emissive.setHex(0x38bdf8);
        bladeMat.emissiveIntensity = 0.35 + strikeStrength * 0.55;

        slashArcMesh.visible = strikeStrength > 0.08;
        slashArcMesh.rotation.set(0.38 * dir, 0, dir * (-0.55 + Math.max(0, slashT) * 1.75));
        slashArcMesh.scale.setScalar(0.95 + strikeStrength * 0.38);
        slashArcMat.color.setHex(0x38bdf8);
        slashArcMat.opacity = strikeStrength * 0.88;
        whirlRingMesh.visible = false;
      }
      return;
    }

    // Idle weapon glow
    bladeMat.emissive.setHex(0x38bdf8);
    bladeMat.emissiveIntensity = 0.32;
    slashArcMesh.visible = false;
    whirlRingMesh.visible = false;

    if (isBlockingPose) {
      torso.rotation.y = 0.38;
      torso.rotation.x = 0.16;
      torso.rotation.z = 0;
      leftLeg.rotation.x = -0.25;
      leftKnee.rotation.x = 0.45;
      rightLeg.rotation.x = 0.25;
      rightKnee.rotation.x = 0.32;
      leftArm.rotation.x = -1.18;
      leftArm.rotation.z = -0.46;
      leftElbow.rotation.x = -1.18;
      rightArm.rotation.x = -1.08;
      rightArm.rotation.z = 0.42;
      rightElbow.rotation.x = -0.96;
      shieldMesh.visible = true;
      (shieldMesh.material as THREE.MeshStandardMaterial).opacity = 0.34 + Math.sin(time * 8) * 0.06;
    } else if (battleWeaponGroup.visible && shieldMesh.visible && (shieldMesh.material as THREE.MeshStandardMaterial).opacity < 0.4) {
      shieldMesh.visible = false;
      (shieldMesh.material as THREE.MeshStandardMaterial).opacity = 0;
    }
  };

  const animateLocomotionWithCombat = (
    time: number,
    mode: 'IDLE' | 'WALK' | 'RUN',
    speedRatio: number,
    isJumping: boolean,
    landingFactor: number,
    verticalVel: number = 0
  ) => {
    animateLocomotion(time, mode, speedRatio, isJumping, landingFactor, verticalVel);
    if (battleWeaponGroup.visible) {
      animateCombatLayer(time);
    }
  };

  const setShieldActive = (active: boolean) => {
    shieldMesh.visible = active;
    (shieldMesh.material as THREE.MeshStandardMaterial).opacity = active ? 0.45 : 0;
  };

  return {
    group,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    torso,
    head,
    shieldMesh,
    shadowMesh,
    animateRun,
    animateLocomotion: animateLocomotionWithCombat,
    setShieldActive,
    setCombatGearVisible,
    setBlocking,
    triggerAttackAnim,
    triggerHitFlash,
    triggerCoinCollect,
    setDead,
    animateDeath,
  };
}

// -------------------------------------------------------------
// Procedural Track Segment Builder — 16-Route Multi-Directional Sequence
// Includes River Log (crocodiles & lily pads), Yellow Brick, Sunlit Dirt Trail & 3-Way Junctions
// -------------------------------------------------------------
export const SEGMENTS_PER_ROUTE = 2;
export const RUNNER_ROUTE_ORDER: RunnerRouteId[] = [
  'JUNGLE',
  'WATER_ROUTE',
  'TWO_WAY',
  'RIVER_LOG',
  'THREE_WAY',
  'UTURN_ROAD',
  'YELLOW_BRICK',
  'SUNLIT_TRAIL',
  'TUNNEL',
  'OCEAN',
  'WATER_BRIDGE',
  'TRAIN_ROUTE',
  'MOUNTAIN',
  'FOREST',
  'DESERT_CANYON',
  'ICE_GLACIER',
  'VOLCANO_LAVA',
];
export const RUNNER_CYCLE_LENGTH = RUNNER_ROUTE_ORDER.length * SEGMENTS_PER_ROUTE; // 34 segments

export const RUNNER_ROUTE_META: Record<
  RunnerRouteId,
  { routeName: string; nextRouteId: RunnerRouteId; nextRouteName: string }
> = {
  JUNGLE: { routeName: 'Jungle Route', nextRouteId: 'WATER_ROUTE', nextRouteName: 'Water Route' },
  WATER_ROUTE: { routeName: 'Water Route', nextRouteId: 'TWO_WAY', nextRouteName: 'Two-Way Fork' },
  TWO_WAY: { routeName: 'Two-Way Fork', nextRouteId: 'RIVER_LOG', nextRouteName: 'River Log Route' },
  RIVER_LOG: { routeName: 'River Log Route', nextRouteId: 'THREE_WAY', nextRouteName: 'Three-Way Fork' },
  THREE_WAY: { routeName: 'Three-Way Fork', nextRouteId: 'UTURN_ROAD', nextRouteName: 'U-Turn Road' },
  UTURN_ROAD: { routeName: 'U-Turn Road', nextRouteId: 'YELLOW_BRICK', nextRouteName: 'Yellow Brick Road' },
  YELLOW_BRICK: { routeName: 'Yellow Brick Road', nextRouteId: 'SUNLIT_TRAIL', nextRouteName: 'Sunlit Dirt Trail' },
  SUNLIT_TRAIL: { routeName: 'Sunlit Dirt Trail', nextRouteId: 'TUNNEL', nextRouteName: 'Tunnel Route' },
  TUNNEL: { routeName: 'Tunnel Route', nextRouteId: 'OCEAN', nextRouteName: 'Ocean Route' },
  OCEAN: { routeName: 'Ocean Route', nextRouteId: 'WATER_BRIDGE', nextRouteName: 'Water Bridge' },
  WATER_BRIDGE: { routeName: 'Water Bridge', nextRouteId: 'TRAIN_ROUTE', nextRouteName: 'Train Route' },
  TRAIN_ROUTE: { routeName: 'Train Route', nextRouteId: 'MOUNTAIN', nextRouteName: 'Mountain Route' },
  MOUNTAIN: { routeName: 'Mountain Route', nextRouteId: 'FOREST', nextRouteName: 'Forest Route' },
  FOREST: { routeName: 'Forest Route', nextRouteId: 'DESERT_CANYON', nextRouteName: 'Desert Canyon' },
  DESERT_CANYON: { routeName: 'Desert Canyon', nextRouteId: 'ICE_GLACIER', nextRouteName: 'Ice Glacier' },
  ICE_GLACIER: { routeName: 'Ice Glacier', nextRouteId: 'VOLCANO_LAVA', nextRouteName: 'Volcano Lava' },
  VOLCANO_LAVA: { routeName: 'Volcano Lava', nextRouteId: 'JUNGLE', nextRouteName: 'Jungle Route' },
};

export function getRouteSpecForSegment(segmentIndex: number): {
  routeId: RunnerRouteId;
  variantIndex: number;
  routeName: string;
  nextRouteName: string;
} {
  const cycleIndex = ((segmentIndex % RUNNER_CYCLE_LENGTH) + RUNNER_CYCLE_LENGTH) % RUNNER_CYCLE_LENGTH;
  const routeIdx = Math.floor(cycleIndex / SEGMENTS_PER_ROUTE);
  const variantIndex = cycleIndex % SEGMENTS_PER_ROUTE;
  const routeId = RUNNER_ROUTE_ORDER[routeIdx];
  const meta = RUNNER_ROUTE_META[routeId];
  return {
    routeId,
    variantIndex,
    routeName: meta.routeName,
    nextRouteName: meta.nextRouteName,
  };
}

export interface TrackSegmentInstance {
  group: THREE.Group;
  segmentZ: number;
  length: number;
  routeId: RunnerRouteId;
  variantIndex: number;
  getDeckY: (localZ: number) => number;
  getDeckPitch: (localZ: number) => number;
  coins: CoinInstance[];
  obstacles: ObstacleInstance[];
  powerUp: PowerUpInstance | null;
  animate: (time: number) => void;
}

const sconceBracketGeo = new THREE.BoxGeometry(0.18, 0.12, 0.18);
const sconceGeo = new THREE.CylinderGeometry(0.08, 0.11, 0.62, 8);
const sconceMat = new THREE.MeshStandardMaterial({ color: 0x262626, roughness: 0.45, metalness: 0.85 });
const flameInnerGeo = new THREE.ConeGeometry(0.11, 0.36, 8);
const flameInnerMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
const flameOuterGeo = new THREE.ConeGeometry(0.19, 0.52, 8);
const flameOuterMat = new THREE.MeshBasicMaterial({
  color: 0xf97316,
  transparent: true,
  opacity: 0.86,
});
const flameAuraGeo = new THREE.SphereGeometry(0.46, 10, 10);
const flameAuraMat = new THREE.MeshBasicMaterial({
  color: 0xff7700,
  transparent: true,
  opacity: 0.26,
  depthWrite: false,
});

const trunkGeo = new THREE.CylinderGeometry(0.26, 0.48, 7.6, 10);
const trunkMat = new THREE.MeshStandardMaterial({
  map: barkTexSet.map,
  normalMap: barkTexSet.normalMap ?? null,
  normalScale: new THREE.Vector2(1.25, 1.25),
  roughness: 0.88,
  envMapIntensity: 0.95,
});
const palmLeafGeo = new THREE.ConeGeometry(0.75, 3.2, 5);
palmLeafGeo.scale(1.0, 1.0, 0.22);
palmLeafGeo.translate(0, 1.5, 0);
const leafMat = new THREE.MeshStandardMaterial({
  color: 0x266b2c,
  roughness: 0.62,
  metalness: 0.05,
  side: THREE.DoubleSide,
});
const fernMat = new THREE.MeshStandardMaterial({
  color: 0x358235,
  roughness: 0.68,
  side: THREE.DoubleSide,
});
const hangingVineGeo = new THREE.CylinderGeometry(0.035, 0.015, 2.2, 5);
hangingVineGeo.translate(0, -1.1, 0);
const fernBladeGeo = new THREE.ConeGeometry(0.22, 0.72, 4);
fernBladeGeo.scale(1.0, 1.0, 0.18);
fernBladeGeo.translate(0, 0.36, 0);
const buttressGeo = new THREE.BoxGeometry(0.85, 4.4, 1.15);
const corniceGeo = new THREE.BoxGeometry(1.55, 0.42, 24.0);
const waterfallSpoutGeo = new THREE.BoxGeometry(0.85, 0.55, 1.35);
const waterfallSheetGeo = new THREE.PlaneGeometry(1.3, 3.2);
const waterfallBasinMistGeo = new THREE.SphereGeometry(0.55, 10, 8);

const woodTexSet = getWoodPlankTextures();
const sandTexSet = getSandTextures();
const grassTexSet = getGrassTerrainTextures();
const rockTexSet = getRockTextures();

const sharedBridgeDeckMat = new THREE.MeshStandardMaterial({
  map: woodTexSet.map,
  normalMap: woodTexSet.normalMap ?? null,
  normalScale: new THREE.Vector2(1.15, 1.15),
  roughnessMap: woodTexSet.roughnessMap,
  roughness: 0.78,
  envMapIntensity: 1.15,
});
const sharedSandBeachMat = new THREE.MeshStandardMaterial({
  map: sandTexSet.map,
  normalMap: sandTexSet.normalMap ?? null,
  normalScale: new THREE.Vector2(0.95, 0.95),
  roughness: 0.86,
  envMapIntensity: 1.05,
});
const sharedOceanRoadMat = new THREE.MeshStandardMaterial({
  map: roadTexSet.map,
  normalMap: roadTexSet.normalMap ?? null,
  normalScale: new THREE.Vector2(1.0, 1.0),
  color: 0xe8dcc2,
  roughness: 0.72,
  metalness: 0.12,
  envMapIntensity: 1.25,
});
const sharedForestTrailMat = new THREE.MeshStandardMaterial({
  map: roadTexSet.map,
  normalMap: roadTexSet.normalMap ?? null,
  normalScale: new THREE.Vector2(1.2, 1.2),
  color: 0x94876b,
  roughness: 0.86,
  metalness: 0.06,
  envMapIntensity: 1.05,
});
const sharedGrassTerrainMat = new THREE.MeshStandardMaterial({
  map: grassTexSet.map,
  normalMap: grassTexSet.normalMap ?? null,
  normalScale: new THREE.Vector2(0.9, 0.9),
  roughness: 0.88,
  color: 0x4f8440,
  envMapIntensity: 0.95,
});
const sharedMountainRockMat = new THREE.MeshStandardMaterial({
  map: rockTexSet.map,
  normalMap: rockTexSet.normalMap ?? null,
  normalScale: new THREE.Vector2(1.4, 1.4),
  roughness: 0.88,
  metalness: 0.1,
  color: 0x89837a,
  envMapIntensity: 1.1,
});
const sharedMountainRoadMat = new THREE.MeshStandardMaterial({
  map: rockTexSet.map,
  normalMap: rockTexSet.normalMap ?? null,
  normalScale: new THREE.Vector2(1.1, 1.1),
  roughness: 0.8,
  metalness: 0.14,
  color: 0xa89f93,
  envMapIntensity: 1.15,
});
const sharedRunnerWaterMat = new THREE.MeshPhysicalMaterial({
  color: 0x0c8aa1,
  emissive: 0x064152,
  emissiveIntensity: 0.22,
  bumpMap: getWaterBumpTexture(),
  bumpScale: 0.26,
  roughness: 0.08,
  metalness: 0.24,
  clearcoat: 0.9,
  clearcoatRoughness: 0.06,
  ior: 1.333,
  reflectivity: 0.95,
  envMapIntensity: 1.55,
  transparent: true,
  opacity: 0.88,
});
const sharedCoastFoamMat = new THREE.MeshBasicMaterial({
  color: 0xf0f9ff,
  transparent: true,
  opacity: 0.65,
  depthWrite: false,
});
const sharedMountainGeo = new THREE.ConeGeometry(9.5, 16, 6);
const sharedMountainMat = new THREE.MeshStandardMaterial({ color: 0x4f6853, roughness: 0.92 });
const sharedRopeRailMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.85 });
const sharedBridgeTowerMat = new THREE.MeshStandardMaterial({
  map: woodTexSet.map,
  color: 0x7c4a26,
  roughness: 0.86,
});
const sharedPineNeedleMat = new THREE.MeshStandardMaterial({
  color: 0x1b4d2b,
  roughness: 0.82,
  metalness: 0.04,
});
const sharedBroadleafMat = new THREE.MeshStandardMaterial({
  color: 0x2f7234,
  roughness: 0.72,
  metalness: 0.05,
});
const sharedPineConeLowGeo = new THREE.ConeGeometry(2.1, 3.6, 7);
const sharedPineConeMidGeo = new THREE.ConeGeometry(1.65, 3.1, 7);
const sharedPineConeTopGeo = new THREE.ConeGeometry(1.1, 2.5, 7);
const sharedOakCrownGeo = new THREE.DodecahedronGeometry(2.1, 1);

// New Route Shared PBR Materials & Geometries (Water Route, Tunnel, Two-Way, Three-Way, Train Route)
const sharedTunnelConcreteMat = new THREE.MeshStandardMaterial({
  map: wallTexSet.map,
  normalMap: wallTexSet.normalMap ?? null,
  normalScale: new THREE.Vector2(1.1, 1.1),
  color: 0x4b596e,
  roughness: 0.84,
  metalness: 0.16,
  envMapIntensity: 1.2,
});
const sharedTunnelArchMat = new THREE.MeshStandardMaterial({
  color: 0x1e293b,
  roughness: 0.52,
  metalness: 0.58,
  side: THREE.DoubleSide,
});
const sharedTunnelLightMat = new THREE.MeshBasicMaterial({
  color: 0xfef3c7,
});
const sharedHazardMat = new THREE.MeshStandardMaterial({
  color: 0xf59e0b,
  emissive: 0xb45309,
  emissiveIntensity: 0.35,
  roughness: 0.45,
  metalness: 0.35,
});
const sharedSignalRedMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
const sharedEmeraldGlowMat = new THREE.MeshBasicMaterial({ color: 0x34d399 });
const sharedCyanGlowMat = new THREE.MeshBasicMaterial({
  color: 0x38bdf8,
  transparent: true,
  opacity: 0.82,
  depthWrite: false,
  side: THREE.DoubleSide,
});
const sharedSteelRailMat = new THREE.MeshStandardMaterial({
  color: 0xcbd5e1,
  roughness: 0.24,
  metalness: 0.92,
});
const sharedBallastMat = new THREE.MeshStandardMaterial({
  map: rockTexSet.map,
  bumpMap: rockTexSet.bumpMap,
  bumpScale: 0.12,
  color: 0x57534e,
  roughness: 0.95,
  metalness: 0.06,
});
const sharedSleeperMat = new THREE.MeshStandardMaterial({
  map: woodTexSet.map,
  color: 0x5c3a21,
  roughness: 0.92,
});
const sharedBuoyRedMat = new THREE.MeshStandardMaterial({
  color: 0xef4444,
  roughness: 0.4,
  metalness: 0.25,
});
const sharedBuoyWhiteMat = new THREE.MeshStandardMaterial({
  color: 0xf8fafc,
  roughness: 0.45,
  metalness: 0.1,
});
const sharedWaterCausewayMat = new THREE.MeshStandardMaterial({
  map: roadTexSet.map,
  bumpMap: roadTexSet.bumpMap,
  bumpScale: 0.05,
  color: 0x7dd3fc,
  roughness: 0.28,
  metalness: 0.22,
});
const sharedJetPipeMat = new THREE.MeshStandardMaterial({
  color: 0x0f172a,
  roughness: 0.32,
  metalness: 0.85,
});
const sharedTrainBodyMat = new THREE.MeshStandardMaterial({
  color: 0x1d4ed8,
  roughness: 0.24,
  metalness: 0.68,
});
const sharedTrainStripeMat = new THREE.MeshStandardMaterial({
  color: 0xfacc15,
  roughness: 0.3,
  metalness: 0.4,
  emissive: 0x713f12,
  emissiveIntensity: 0.25,
});
const sharedTrainRoofMat = new THREE.MeshStandardMaterial({
  color: 0x334155,
  roughness: 0.48,
  metalness: 0.7,
});
const sharedTrainGlassMat = new THREE.MeshStandardMaterial({
  color: 0x0f172a,
  emissive: 0x0284c7,
  emissiveIntensity: 0.22,
  roughness: 0.08,
  metalness: 0.9,
});
const sharedHeadlightMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
const sharedTunnelShellGeo = new THREE.CylinderGeometry(5.65, 5.65, 24.1, 18, 1, true, 0, Math.PI);
sharedTunnelShellGeo.rotateZ(Math.PI / 2);
sharedTunnelShellGeo.rotateY(Math.PI / 2);
const sharedTunnelRibGeo = new THREE.TorusGeometry(5.38, 0.34, 8, 22, Math.PI);
const sharedDividerPostGeo = new THREE.BoxGeometry(0.46, 0.95, 24.0);
const sharedSignalLampGeo = new THREE.SphereGeometry(0.18, 10, 10);
const sharedChevronGeo = new THREE.ConeGeometry(0.32, 0.55, 3);
sharedChevronGeo.rotateX(Math.PI / 2);

// Shared PBR Materials & Geometries for Desert Canyon, Ice Glacier & Volcano Lava Routes
const sharedDesertRoadMat = new THREE.MeshStandardMaterial({
  map: roadTexSet.map,
  bumpMap: roadTexSet.bumpMap,
  bumpScale: 0.06,
  color: 0xd97736,
  roughness: 0.9,
  metalness: 0.04,
});
const sharedCanyonRockMat = new THREE.MeshStandardMaterial({
  map: rockTexSet.map,
  bumpMap: rockTexSet.bumpMap,
  bumpScale: 0.14,
  color: 0xb4532a,
  roughness: 0.92,
  metalness: 0.05,
});
const sharedCactusMat = new THREE.MeshStandardMaterial({
  color: 0x3f7d3a,
  roughness: 0.85,
});
const sharedDesertButteGeo = new THREE.CylinderGeometry(3.2, 5.2, 8.5, 6);
const sharedCactusTrunkGeo = new THREE.CylinderGeometry(0.24, 0.28, 2.5, 6);
const sharedCactusArmGeo = new THREE.CylinderGeometry(0.14, 0.16, 0.95, 6);

const sharedIceDeckMat = new THREE.MeshStandardMaterial({
  map: roadTexSet.map,
  color: 0xbae6fd,
  roughness: 0.16,
  metalness: 0.22,
});
const sharedSnowFloorMat = new THREE.MeshStandardMaterial({
  color: 0xe0f2fe,
  roughness: 0.82,
  metalness: 0.05,
});
const sharedGlacierMat = new THREE.MeshStandardMaterial({
  color: 0x38bdf8,
  emissive: 0x0c4a6e,
  emissiveIntensity: 0.22,
  roughness: 0.18,
  metalness: 0.26,
});
const sharedIceSpireGeo = new THREE.ConeGeometry(2.1, 7.6, 5);
const sharedIceCrystalGeo = new THREE.OctahedronGeometry(0.55, 0);

const sharedObsidianDeckMat = new THREE.MeshStandardMaterial({
  map: rockTexSet.map,
  bumpMap: rockTexSet.bumpMap,
  bumpScale: 0.1,
  color: 0x262626,
  roughness: 0.72,
  metalness: 0.28,
});
const sharedLavaSeaMat = new THREE.MeshBasicMaterial({
  color: 0xff5a1f,
});
const sharedLavaCrackMat = new THREE.MeshBasicMaterial({
  color: 0xfbbf24,
});
const sharedVolcanoSpireGeo = new THREE.ConeGeometry(3.6, 10.5, 5);

// Shared Materials & Geometries for Reference-Inspired Routes (River Log, Yellow Brick, Sunlit Trail)
const sharedYellowBrickMat = new THREE.MeshStandardMaterial({
  map: getYellowBrickTexture(),
  roughness: 0.62,
  metalness: 0.08,
});
const sharedSunlitDirtMat = new THREE.MeshStandardMaterial({
  map: getSunlitDirtTexture(),
  roughness: 0.92,
  metalness: 0.02,
});
const sharedMossLogDeckMat = new THREE.MeshStandardMaterial({
  map: woodTexSet.map,
  color: 0x6f7f38,
  roughness: 0.88,
});
const sharedRiverWaterMat = new THREE.MeshStandardMaterial({
  color: 0x22b8cf,
  bumpMap: getWaterBumpTexture(),
  bumpScale: 0.2,
  roughness: 0.16,
  metalness: 0.22,
});
const sharedLilyPadMat = new THREE.MeshStandardMaterial({
  color: 0x4ade80,
  roughness: 0.65,
});
const sharedLotusPinkMat = new THREE.MeshBasicMaterial({ color: 0xf472b6 });
const sharedPurpleFlowerMat = new THREE.MeshStandardMaterial({
  color: 0x7c3aed,
  emissive: 0x3b0764,
  emissiveIntensity: 0.25,
  roughness: 0.65,
});
const sharedRedFlowerMat = new THREE.MeshBasicMaterial({ color: 0xf43f5e });
const sharedCrocBodyMat = new THREE.MeshStandardMaterial({
  color: 0x4d6b38,
  roughness: 0.78,
  metalness: 0.06,
});
const sharedLilyPadGeo = new THREE.CylinderGeometry(1.15, 1.15, 0.06, 10);
const sharedLotusGeo = new THREE.ConeGeometry(0.32, 0.4, 6);
const sharedFlowerGeo = new THREE.OctahedronGeometry(0.24, 0);
const sharedCrocBodyGeo = new THREE.BoxGeometry(0.85, 0.42, 3.4);
const sharedCrocSnoutGeo = new THREE.BoxGeometry(0.56, 0.26, 1.35);
const sharedJunctionGoldMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });

let cachedForkMats: {
  twoWayAsphaltMat: THREE.MeshStandardMaterial;
  threeWayAsphaltMat: THREE.MeshStandardMaterial;
  uTurnAsphaltMat: THREE.MeshStandardMaterial;
  badge01Red: THREE.MeshBasicMaterial;
  badge02Green: THREE.MeshBasicMaterial;
  badge02Orange: THREE.MeshBasicMaterial;
  badge03Green: THREE.MeshBasicMaterial;
  badgeUTurn: THREE.MeshBasicMaterial;
} | null = null;

function getCachedForkMaterials() {
  if (cachedForkMats) return cachedForkMats;

  const makeAsphalt = (width: number, lanes: number) => {
    const c = document.createElement('canvas');
    c.width = width;
    c.height = 512;
    const g = c.getContext('2d')!;
    g.fillStyle = '#1b1f26';
    g.fillRect(0, 0, width, 512);
    // Double white outer borders matching uploaded road diagrams
    g.fillStyle = '#f8fafc';
    g.fillRect(6, 0, 12, 512);
    g.fillRect(width - 18, 0, 12, 512);
    g.fillStyle = '#1b1f26';
    g.fillRect(10, 0, 4, 512);
    g.fillRect(width - 14, 0, 4, 512);
    // Dashed centerlines
    g.fillStyle = '#ffffff';
    for (let yy = 16; yy < 512; yy += 64) {
      if (lanes === 2) {
        g.fillRect(width / 2 - 5, yy, 10, 36);
      } else {
        g.fillRect(Math.floor(width / 3) - 4, yy, 9, 36);
        g.fillRect(Math.floor((width * 2) / 3) - 4, yy, 9, 36);
      }
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1, 2);
    t.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.78, metalness: 0.08 });
  };

  const makeUTurnAsphalt = () => {
    const c = document.createElement('canvas');
    c.width = 384;
    c.height = 512;
    const g = c.getContext('2d')!;
    g.fillStyle = '#1b1f26';
    g.fillRect(0, 0, 384, 512);
    // Double white outer borders
    g.fillStyle = '#f8fafc';
    g.fillRect(8, 0, 14, 512);
    g.fillRect(362, 0, 14, 512);
    g.fillStyle = '#1b1f26';
    g.fillRect(13, 0, 4, 512);
    g.fillRect(367, 0, 4, 512);
    // Dashed yellow divider down middle
    g.fillStyle = '#facc15';
    for (let yy = 24; yy < 512; yy += 64) {
      g.fillRect(187, yy, 10, 36);
    }
    // Bold painted curved 180-degree U-turn arrow
    g.strokeStyle = '#fbbf24';
    g.lineWidth = 24;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(270, 410);
    g.lineTo(270, 210);
    g.arc(192, 210, 78, 0, Math.PI, true);
    g.lineTo(114, 340);
    g.stroke();
    // Arrowhead pointing back
    g.fillStyle = '#fbbf24';
    g.beginPath();
    g.moveTo(114, 390);
    g.lineTo(66, 322);
    g.lineTo(162, 322);
    g.closePath();
    g.fill();

    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.78, metalness: 0.08 });
  };

  const makeBadge = (label: string, bg: string, fontSize = 52) => {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const g = c.getContext('2d')!;
    g.beginPath();
    g.arc(64, 64, 58, 0, Math.PI * 2);
    g.fillStyle = '#ffffff';
    g.fill();
    g.beginPath();
    g.arc(64, 64, 50, 0, Math.PI * 2);
    g.fillStyle = bg;
    g.fill();
    g.fillStyle = '#ffffff';
    g.font = `900 ${fontSize}px system-ui, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(label, 64, 67);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshBasicMaterial({ map: t, transparent: true, side: THREE.DoubleSide });
  };

  cachedForkMats = {
    twoWayAsphaltMat: makeAsphalt(256, 2),
    threeWayAsphaltMat: makeAsphalt(384, 3),
    uTurnAsphaltMat: makeUTurnAsphalt(),
    badge01Red: makeBadge('01', '#e11d2a'),
    badge02Green: makeBadge('02', '#16a34a'),
    badge02Orange: makeBadge('02', '#f97316'),
    badge03Green: makeBadge('03', '#16a34a'),
    badgeUTurn: makeBadge('↺', '#d97706', 64),
  };
  return cachedForkMats;
}

export function buildTrackSegment(
  segmentIndex: number,
  length: number = 24.0,
  routeOverride?: { routeId: RunnerRouteId; variantIndex: number }
): TrackSegmentInstance {
  const group = new THREE.Group();
  const spec = getRouteSpecForSegment(segmentIndex);
  const routeId = routeOverride?.routeId ?? spec.routeId;
  const variantIndex = routeOverride?.variantIndex ?? spec.variantIndex;
  group.name = `segment_${routeId}_${variantIndex}_${segmentIndex}`;

  const animatedFlames: Array<{ inner: THREE.Mesh; outer: THREE.Mesh; aura: THREE.Mesh; phase: number }> = [];
  const swayingVines: Array<{ mesh: THREE.Object3D; phase: number; baseRotZ: number }> = [];
  const swayingCanopies: Array<{ group: THREE.Group; phase: number }> = [];
  const animatedMists: Array<{ mesh: THREE.Mesh; phase: number }> = [];
  const animatedWaves: Array<{ mesh: THREE.Object3D; baseX: number; phase: number }> = [];
  const animatedBlinks: Array<{ mesh: THREE.Mesh; phase: number }> = [];

  // Continuous seamless height profile across each 3-segment route (0 at entry & exit boundaries!)
  const getDeckY = (localZ: number): number => {
    const localNorm = Math.max(0, Math.min(1, (localZ + length * 0.5) / length));
    const routeT = (variantIndex + localNorm) / SEGMENTS_PER_ROUTE;
    if (routeId === 'WATER_BRIDGE') {
      return Math.sin(routeT * Math.PI) * 1.15;
    }
    if (routeId === 'MOUNTAIN') {
      return Math.sin(routeT * Math.PI) * 1.45 + Math.sin(routeT * Math.PI * 3.0) * 0.48;
    }
    return 0;
  };

  const getDeckPitch = (localZ: number): number => {
    const dzSample = 0.5;
    const yBefore = getDeckY(localZ - dzSample);
    const yAfter = getDeckY(localZ + dzSample);
    return -Math.atan2(yAfter - yBefore, dzSample * 2);
  };

  // Helper: build conformed multi-slab roadway/curbs/rails along sloped or arched routes
  const buildSlopedDeck = (roadMat: THREE.Material, curbMat: THREE.Material, isBridge: boolean) => {
    const slices = 8;
    const dz = length / slices;
    for (let s = 0; s < slices; s++) {
      const z0 = -length * 0.5 + s * dz;
      const z1 = z0 + dz;
      const zc = (z0 + z1) * 0.5;
      const y0 = getDeckY(z0);
      const y1 = getDeckY(z1);
      const yc = (y0 + y1) * 0.5;
      const dy = y1 - y0;
      const slopePitch = -Math.atan2(dy, dz);
      const sliceLen = Math.hypot(dz, dy) + 0.08;

      const sliceGroup = new THREE.Group();
      sliceGroup.position.set(0, yc, zc);
      sliceGroup.rotation.x = slopePitch;
      group.add(sliceGroup);

      const roadSlice = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.42, sliceLen), roadMat);
      roadSlice.position.y = -0.21;
      roadSlice.receiveShadow = true;
      sliceGroup.add(roadSlice);

      for (const side of [-1, 1]) {
        const curbSlice = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.34, sliceLen), curbMat);
        curbSlice.position.set(side * 4.42, 0.08, 0);
        curbSlice.receiveShadow = true;
        sliceGroup.add(curbSlice);

        if (isBridge) {
          const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, sliceLen), sharedRopeRailMat);
          topRail.position.set(side * 4.55, 1.5, 0);
          sliceGroup.add(topRail);

          const midRail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, sliceLen), sharedRopeRailMat);
          midRail.position.set(side * 4.55, 0.88, 0);
          sliceGroup.add(midRail);
        }
      }
    }
  };

  // Helper: add a roadside warm torch or wooden lantern
  const addLanternOrTorch = (xPos: number, baseY: number, zPos: number, side: number, phaseOffset: number, isPost: boolean) => {
    if (isPost) {
      const postMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.1, 0.14, 2.35, 8),
        sharedBridgeTowerMat
      );
      postMesh.position.set(xPos, baseY + 1.15, zPos);
      group.add(postMesh);

      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.1, 0.1), sconceMat);
      arm.position.set(xPos - side * 0.25, baseY + 2.25, zPos);
      group.add(arm);
    } else {
      const bracket = new THREE.Mesh(sconceBracketGeo, sconceMat);
      bracket.position.set(side * 4.62, baseY + 2.35, zPos);
      group.add(bracket);

      const sconce = new THREE.Mesh(sconceGeo, sconceMat);
      sconce.position.set(xPos, baseY + 2.48, zPos);
      sconce.rotation.z = side === -1 ? -0.34 : 0.34;
      group.add(sconce);
    }

    const flameX = isPost ? xPos - side * 0.42 : xPos - side * 0.14;
    const flameY = isPost ? baseY + 2.15 : baseY + 2.86;

    const innerFlame = new THREE.Mesh(flameInnerGeo, flameInnerMat);
    innerFlame.position.set(flameX, flameY, zPos);
    group.add(innerFlame);

    const outerFlame = new THREE.Mesh(flameOuterGeo, flameOuterMat);
    outerFlame.position.set(flameX, flameY + 0.05, zPos);
    group.add(outerFlame);

    const aura = new THREE.Mesh(flameAuraGeo, flameAuraMat);
    aura.position.set(flameX, flameY + 0.04, zPos);
    group.add(aura);

    animatedFlames.push({
      inner: innerFlame,
      outer: outerFlame,
      aura,
      phase: phaseOffset,
    });
  };

  // =========================================================================
  // ROUTE 1: JUNGLE ROUTE (Lush Temple Walls, Vines, Waterfalls & Palms)
  // =========================================================================
  if (routeId === 'JUNGLE') {
    const road = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.42, length), sharedRoadMat);
    road.position.y = -0.21;
    road.receiveShadow = true;
    group.add(road);

    const cliffFloor = new THREE.Mesh(new THREE.BoxGeometry(30.0, 0.3, length), sharedCurbMat);
    cliffFloor.position.set(0, -0.55, 0);
    group.add(cliffFloor);

    // Transition hint on Jungle exit segment: golden coastal sand approaching
    if (variantIndex === SEGMENTS_PER_ROUTE - 1) {
      const coastalHint = new THREE.Mesh(new THREE.BoxGeometry(16.0, 0.28, length * 0.55), sharedSandBeachMat);
      coastalHint.position.set(-14.0, -0.46, length * 0.22);
      group.add(coastalHint);
    }

    const curbGeo = new THREE.BoxGeometry(0.85, 0.34, length);
    const curbTrimGeo = new THREE.BoxGeometry(0.32, 0.16, length);
    const wallHeight = variantIndex === SEGMENTS_PER_ROUTE - 1 ? 3.2 : 4.3;
    const wallGeo = new THREE.BoxGeometry(1.3, wallHeight, length);
    const runeStripGeo = new THREE.BoxGeometry(0.14, 0.72, length - 0.1);

    for (const side of [-1, 1]) {
      const curb = new THREE.Mesh(curbGeo, sharedCurbMat);
      curb.position.set(side * 4.42, 0.08, 0);
      curb.receiveShadow = true;
      group.add(curb);

      const curbTrim = new THREE.Mesh(curbTrimGeo, sharedWallCapMat);
      curbTrim.position.set(side * 4.02, 0.12, 0);
      curbTrim.receiveShadow = true;
      group.add(curbTrim);

      const wall = new THREE.Mesh(wallGeo, sharedWallMat);
      wall.position.set(side * 5.25, wallHeight * 0.5 - 0.2, 0);
      wall.receiveShadow = true;
      group.add(wall);

      const cornice = new THREE.Mesh(corniceGeo, sharedWallCapMat);
      cornice.position.set(side * 5.2, wallHeight - 0.12, 0);
      group.add(cornice);

      const runeBand = new THREE.Mesh(runeStripGeo, sharedAnimatedRuneMat);
      runeBand.position.set(side * 4.56, 1.55, 0);
      group.add(runeBand);

      for (const bz of [-length * 0.48, 0, length * 0.48]) {
        const buttress = new THREE.Mesh(buttressGeo, sharedWallCapMat);
        buttress.position.set(side * 4.78, wallHeight * 0.48, bz);
        group.add(buttress);
      }

      for (const fz of [-length * 0.36, -length * 0.12, length * 0.18, length * 0.4]) {
        const fernCluster = new THREE.Group();
        fernCluster.position.set(side * 4.25, 0.22, fz);
        for (let b = 0; b < 4; b++) {
          const blade = new THREE.Mesh(fernBladeGeo, fernMat);
          blade.rotation.y = (b / 4) * Math.PI * 2 + side * 0.3;
          blade.rotation.x = 0.55 + (b % 2) * 0.18;
          fernCluster.add(blade);
        }
        group.add(fernCluster);
        swayingVines.push({ mesh: fernCluster, phase: fz * 0.4 + side, baseRotZ: 0 });
      }

      for (const vz of [-length * 0.35, -length * 0.08, length * 0.22]) {
        const vine = new THREE.Mesh(hangingVineGeo, sharedVineMat);
        vine.position.set(side * 4.46, wallHeight - 0.25, vz);
        const baseRotZ = side * 0.08;
        vine.rotation.z = baseRotZ;
        group.add(vine);
        swayingVines.push({ mesh: vine, phase: vz * 0.5 + segmentIndex * 1.3 + side, baseRotZ });
      }
    }

    // Animated Cascading Waterfall on middle jungle segment
    if (variantIndex === 1) {
      const wfSide = segmentIndex % 2 === 1 ? -1 : 1;
      const spout = new THREE.Mesh(waterfallSpoutGeo, sharedWallCapMat);
      spout.position.set(wfSide * 4.45, 3.25, 0);
      group.add(spout);

      const wfSheet = new THREE.Mesh(waterfallSheetGeo, sharedWaterfallMat);
      wfSheet.position.set(wfSide * 4.22, 1.65, 0);
      wfSheet.rotation.y = wfSide === -1 ? Math.PI / 2 : -Math.PI / 2;
      group.add(wfSheet);

      for (let m = -1; m <= 1; m++) {
        const mist = new THREE.Mesh(waterfallBasinMistGeo, sharedWaterfallMistMat);
        mist.position.set(wfSide * 4.18, 0.28, m * 0.42);
        mist.scale.set(0.85, 0.5, 0.85);
        group.add(mist);
        animatedMists.push({ mesh: mist, phase: m * 1.4 + segmentIndex });
      }
    }

    // Torches & Tropical Palm Canopies
    [-length * 0.3, length * 0.3].forEach((zPos, zIdx) => {
      [-1, 1].forEach((side, sIdx) => {
        addLanternOrTorch(side * 4.52, 0, zPos, side, segmentIndex * 2.1 + zIdx * 1.7 + sIdx * 3.1, false);
      });
    });

    [-length * 0.38, 0.0, length * 0.38].forEach((zPos, idx) => {
      [-1, 1].forEach((side) => {
        const xPos = side * (6.7 + (idx % 2) * 0.6);
        const trunk = new THREE.Mesh(trunkGeo, trunkMat);
        trunk.position.set(xPos, 3.4, zPos);
        trunk.rotation.z = side * 0.22;
        group.add(trunk);

        const canopy = new THREE.Group();
        canopy.position.set(xPos - side * 0.9, 7.0, zPos);
        for (let f = 0; f < 6; f++) {
          const frond = new THREE.Mesh(palmLeafGeo, leafMat);
          frond.rotation.y = (f / 6) * Math.PI * 2 + idx * 0.5;
          frond.rotation.x = 1.05 + (f % 2) * 0.18;
          canopy.add(frond);
        }
        group.add(canopy);
        swayingCanopies.push({ group: canopy, phase: zPos * 0.25 + side * 1.5 + segmentIndex });
      });
    });

    // =========================================================================
    // ROUTE 2: OCEAN ROUTE (Coastal Sandy Beach, Surf Waves, Ocean Scenery)
    // =========================================================================
  } else if (routeId === 'OCEAN') {
    const road = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.42, length), sharedOceanRoadMat);
    road.position.y = -0.21;
    road.receiveShadow = true;
    group.add(road);

    // Wide Golden Sandy Beach flanking both sides
    const sandLeft = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.32, length), sharedSandBeachMat);
    sandLeft.position.set(-7.6, -0.4, 0);
    sandLeft.receiveShadow = true;
    group.add(sandLeft);

    const sandRight = new THREE.Mesh(new THREE.BoxGeometry(22.0, 0.36, length), sharedSandBeachMat);
    sandRight.position.set(14.0, -0.38, 0);
    sandRight.receiveShadow = true;
    group.add(sandRight);

    // Expansive Sparkling Blue Ocean on Right/Horizon (-X is screen right, +X is screen left)
    const oceanRightSide = new THREE.Mesh(new THREE.PlaneGeometry(60.0, length), sharedRunnerWaterMat);
    oceanRightSide.rotation.x = -Math.PI / 2;
    oceanRightSide.position.set(-34.0, -0.52, 0);
    group.add(oceanRightSide);

    // Ocean Tide Cove approaching on Left side as well for full coastal immersion!
    const oceanLeftEdge = new THREE.Mesh(new THREE.PlaneGeometry(45.0, length), sharedRunnerWaterMat);
    oceanLeftEdge.rotation.x = -Math.PI / 2;
    oceanLeftEdge.position.set(36.0, -0.54, 0);
    group.add(oceanLeftEdge);

    // Animated Shoreline Surf Foam Waves lapping onto the golden sand
    for (const wz of [-length * 0.32, 0, length * 0.32]) {
      const foam = new THREE.Mesh(new THREE.PlaneGeometry(3.8, length * 0.34), sharedCoastFoamMat);
      foam.rotation.x = -Math.PI / 2;
      foam.position.set(-11.4, -0.2, wz);
      group.add(foam);
      animatedWaves.push({ mesh: foam, baseX: -11.4, phase: wz * 0.3 + variantIndex * 1.1 });
    }

    // Timber Coastal Curbs + Low Sunlit Limestone Sea Wall so sky & waves remain wide open
    const curbGeo = new THREE.BoxGeometry(0.85, 0.32, length);
    const lowWallGeo = new THREE.BoxGeometry(0.8, 0.95, length);
    for (const side of [-1, 1]) {
      const curb = new THREE.Mesh(curbGeo, sharedBridgeDeckMat);
      curb.position.set(side * 4.42, 0.06, 0);
      curb.receiveShadow = true;
      group.add(curb);

      const seaWall = new THREE.Mesh(lowWallGeo, sharedOceanRoadMat);
      seaWall.position.set(side * 4.88, 0.42, 0);
      seaWall.receiveShadow = true;
      group.add(seaWall);
    }

    // Warm Nautical Lantern Posts & Leaning Coconut Palms on Coastal Dunes
    [-length * 0.28, length * 0.28].forEach((zPos, zIdx) => {
      [-1, 1].forEach((side, sIdx) => {
        addLanternOrTorch(side * 4.85, 0.3, zPos, side, segmentIndex * 1.9 + zIdx + sIdx * 2.2, true);
      });
    });

    [-length * 0.35, length * 0.25].forEach((zPos, idx) => {
      const xPos = 8.4 + idx * 1.6;
      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.position.set(xPos, 3.2, zPos);
      trunk.rotation.z = 0.26;
      group.add(trunk);

      const canopy = new THREE.Group();
      canopy.position.set(xPos - 1.0, 6.8, zPos);
      for (let f = 0; f < 6; f++) {
        const frond = new THREE.Mesh(palmLeafGeo, leafMat);
        frond.rotation.y = (f / 6) * Math.PI * 2 + idx * 0.7;
        frond.rotation.x = 1.08 + (f % 2) * 0.16;
        canopy.add(frond);
      }
      group.add(canopy);
      swayingCanopies.push({ group: canopy, phase: zPos * 0.25 + segmentIndex });
    });

    // Coastal Dune Boulders & Sea Rocks
    const coastRock = new THREE.Mesh(sharedBoulderGeo, sharedMountainRockMat);
    coastRock.scale.set(1.6, 0.9, 1.4);
    coastRock.position.set(7.4, 0.35, -length * 0.08);
    group.add(coastRock);

    // Transition markers on last Ocean segment leading straight onto the next route
    if (variantIndex === SEGMENTS_PER_ROUTE - 1) {
      for (const side of [-1, 1]) {
        const pierCap = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.8, 1.1), sharedBridgeTowerMat);
        pierCap.position.set(side * 4.6, 0.7, length * 0.44);
        group.add(pierCap);
      }
    }

    // =========================================================================
    // ROUTE 3: WATER BRIDGE (Arched Bridge Over Open Water + Towers + Lanterns)
    // =========================================================================
  } else if (routeId === 'WATER_BRIDGE') {
    buildSlopedDeck(sharedBridgeDeckMat, sharedBridgeTowerMat, true);

    // Expansive Open Ocean / Sea Water Beneath the Bridge
    const bridgeWater = new THREE.Mesh(new THREE.PlaneGeometry(110.0, length), sharedRunnerWaterMat);
    bridgeWater.rotation.x = -Math.PI / 2;
    bridgeWater.position.set(0, -2.35, 0);
    group.add(bridgeWater);

    // Animated Open-Water Wave Crests Beneath & Flanking Bridge
    for (const wz of [-length * 0.3, length * 0.25]) {
      for (const wx of [-12.0, 12.0]) {
        const crest = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 1.8), sharedCoastFoamMat);
        crest.rotation.x = -Math.PI / 2;
        crest.position.set(wx, -2.28, wz);
        group.add(crest);
        animatedWaves.push({ mesh: crest, baseX: wx, phase: wz + wx * 0.2 });
      }
    }

    // Heavy Timber Bridge Piers + Arched Handrail Posts Following Deck Height
    const postGeo = new THREE.CylinderGeometry(0.18, 0.22, 2.2, 8);
    const pierGeo = new THREE.CylinderGeometry(0.45, 0.55, 3.8, 10);
    for (const pz of [-length * 0.38, -length * 0.12, length * 0.14, length * 0.38]) {
      const deckH = getDeckY(pz);
      for (const side of [-1, 1]) {
        const post = new THREE.Mesh(postGeo, sharedBridgeDeckMat);
        post.position.set(side * 4.55, deckH + 0.9, pz);
        group.add(post);

        const pier = new THREE.Mesh(pierGeo, sharedBridgeTowerMat);
        pier.position.set(side * 4.3, deckH - 1.95, pz);
        group.add(pier);
      }
    }

    // Tall Bridge Suspension Towers & Lanterns (Entry on 0, Center on 1, Exit on 2)
    const towerZ = variantIndex === 0 ? -length * 0.32 : variantIndex === 1 ? 0 : length * 0.32;
    const towerBaseY = getDeckY(towerZ);
    for (const side of [-1, 1]) {
      const towerCol = new THREE.Mesh(new THREE.BoxGeometry(0.62, 6.2, 0.62), sharedBridgeTowerMat);
      towerCol.position.set(side * 4.75, towerBaseY + 2.8, towerZ);
      group.add(towerCol);

      addLanternOrTorch(side * 4.75, towerBaseY + 0.6, towerZ, side, variantIndex * 1.7 + side, true);
    }
    const topCrossbeam = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.52, 0.56), sharedBridgeTowerMat);
    topCrossbeam.position.set(0, towerBaseY + 5.7, towerZ);
    group.add(topCrossbeam);

    // Distant Mountain Silhouettes Ahead Across the Bay
    for (const side of [-1, 1]) {
      const mtn = new THREE.Mesh(sharedMountainGeo, sharedMountainMat);
      mtn.position.set(side * 26.5, 4.8, variantIndex * 2.0);
      mtn.scale.set(1.25, 0.95 + variantIndex * 0.25, 1.35);
      group.add(mtn);
    }

    // =========================================================================
    // ROUTE 4: MOUNTAIN ROUTE (Sloped Rocky Terrain, Hills, Cliffs & Alpine Pines)
    // =========================================================================
  } else if (routeId === 'MOUNTAIN') {
    buildSlopedDeck(sharedMountainRoadMat, sharedMountainRockMat, false);

    // Rocky Mountain Valley Floor
    const valleyFloor = new THREE.Mesh(new THREE.BoxGeometry(40.0, 0.5, length), sharedMountainRockMat);
    valleyFloor.position.set(0, -1.25, 0);
    group.add(valleyFloor);

    // Towering Flanking Mountain Cliff Walls, Jagged Peaks & Alpine Pines
    const cliffZPositions = [-length * 0.34, 0, length * 0.34];
    cliffZPositions.forEach((cz, cIdx) => {
      const deckH = getDeckY(cz);
      for (const side of [-1, 1]) {
        // Rocky canyon cliff wall conforming roughly to local hill elevation
        const cliffHeight = 4.4 + ((cIdx + variantIndex) % 3) * 0.9;
        const cliff = new THREE.Mesh(
          new THREE.BoxGeometry(2.6, cliffHeight, length * 0.38),
          sharedMountainRockMat
        );
        cliff.position.set(side * 5.95, deckH + cliffHeight * 0.42 - 0.5, cz);
        cliff.rotation.z = side * -0.09;
        cliff.receiveShadow = true;
        group.add(cliff);

        // Tall Jagged Mountain Ridge Peaks Rising Behind Cliffs
        const peak = new THREE.Mesh(sharedMountainGeo, sharedMountainRockMat);
        peak.position.set(side * (16.5 + (cIdx % 2) * 3.5), deckH + 5.2, cz);
        peak.scale.set(1.15, 0.95 + ((cIdx + side + 2) % 3) * 0.28, 1.15);
        group.add(peak);

        // Roadside Mountain Boulders
        const ledgeRock = new THREE.Mesh(sharedBoulderGeo, sharedMountainRockMat);
        ledgeRock.scale.set(1.25, 0.85, 1.1);
        ledgeRock.position.set(side * 4.95, deckH + 0.55, cz + 1.8);
        group.add(ledgeRock);

        // Windswept Alpine Pine Trees Perched on Mountain Shoulders
        const pineGroup = new THREE.Group();
        pineGroup.position.set(side * (7.2 + (cIdx % 2) * 0.8), deckH + 1.8, cz);
        const pTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 2.4, 7), trunkMat);
        pTrunk.position.y = 0.8;
        pineGroup.add(pTrunk);

        const c1 = new THREE.Mesh(sharedPineConeLowGeo, sharedPineNeedleMat);
        c1.position.y = 2.4;
        pineGroup.add(c1);
        const c2 = new THREE.Mesh(sharedPineConeMidGeo, sharedPineNeedleMat);
        c2.position.y = 4.0;
        pineGroup.add(c2);
        const c3 = new THREE.Mesh(sharedPineConeTopGeo, sharedPineNeedleMat);
        c3.position.y = 5.4;
        pineGroup.add(c3);
        group.add(pineGroup);
        swayingCanopies.push({ group: pineGroup, phase: cz * 0.2 + side + variantIndex });
      }
    });

    // Trailside Torch Cairns Conforming to Hill Height
    [-length * 0.28, length * 0.28].forEach((zPos, zIdx) => {
      const yH = getDeckY(zPos);
      [-1, 1].forEach((side, sIdx) => {
        addLanternOrTorch(side * 4.65, yH, zPos, side, segmentIndex * 2.3 + zIdx + sIdx, true);
      });
    });

    // Transition green grass edge appearing on Mountain Exit heading into next route
    if (variantIndex === SEGMENTS_PER_ROUTE - 1) {
      const forestApron = new THREE.Mesh(new THREE.BoxGeometry(28.0, 0.35, length * 0.5), sharedGrassTerrainMat);
      forestApron.position.set(0, -0.38, length * 0.25);
      group.add(forestApron);
    }

    // =========================================================================
    // ROUTE 5: FOREST ROUTE (Dense Woodland Pines & Oaks, Bushes, Mossy Logs)
    // =========================================================================
  } else if (routeId === 'FOREST') {
    const road = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.42, length), sharedForestTrailMat);
    road.position.y = -0.21;
    road.receiveShadow = true;
    group.add(road);

    // Rich Green Woodland Grass Floor Flanking Both Sides
    const forestFloor = new THREE.Mesh(new THREE.BoxGeometry(44.0, 0.34, length), sharedGrassTerrainMat);
    forestFloor.position.set(0, -0.4, 0);
    forestFloor.receiveShadow = true;
    group.add(forestFloor);

    const curbGeo = new THREE.BoxGeometry(0.9, 0.36, length);
    for (const side of [-1, 1]) {
      const curb = new THREE.Mesh(curbGeo, sharedCurbMat);
      curb.position.set(side * 4.42, 0.1, 0);
      curb.receiveShadow = true;
      group.add(curb);

      // Forest Undergrowth Ferns & Shrubs
      for (const fz of [-length * 0.38, -length * 0.14, length * 0.12, length * 0.38]) {
        const fernCluster = new THREE.Group();
        fernCluster.position.set(side * 4.45, 0.24, fz);
        for (let b = 0; b < 5; b++) {
          const blade = new THREE.Mesh(fernBladeGeo, fernMat);
          blade.rotation.y = (b / 5) * Math.PI * 2 + side * 0.4;
          blade.rotation.x = 0.5 + (b % 2) * 0.22;
          fernCluster.add(blade);
        }
        group.add(fernCluster);
        swayingVines.push({ mesh: fernCluster, phase: fz * 0.35 + side, baseRotZ: 0 });
      }
    }

    // Dense Two-Row Towering Pine & Broadleaf Oak Forest Corridor
    [-length * 0.36, -length * 0.08, length * 0.2, length * 0.42].forEach((zPos, idx) => {
      [-1, 1].forEach((side) => {
        const isPine = (idx + (side > 0 ? 1 : 0)) % 2 === 0;
        const xPos = side * (6.1 + (idx % 2) * 1.45);
        const treeGroup = new THREE.Group();
        treeGroup.position.set(xPos, 0, zPos);

        const tHeight = isPine ? 5.2 : 4.8;
        const treeTrunk = new THREE.Mesh(
          new THREE.CylinderGeometry(0.24, 0.38, tHeight, 8),
          trunkMat
        );
        treeTrunk.position.y = tHeight * 0.5 - 0.2;
        treeGroup.add(treeTrunk);

        if (isPine) {
          const c1 = new THREE.Mesh(sharedPineConeLowGeo, sharedPineNeedleMat);
          c1.position.y = 3.2;
          treeGroup.add(c1);
          const c2 = new THREE.Mesh(sharedPineConeMidGeo, sharedPineNeedleMat);
          c2.position.y = 4.9;
          treeGroup.add(c2);
          const c3 = new THREE.Mesh(sharedPineConeTopGeo, sharedPineNeedleMat);
          c3.position.y = 6.4;
          treeGroup.add(c3);
        } else {
          const crownMain = new THREE.Mesh(sharedOakCrownGeo, sharedBroadleafMat);
          crownMain.position.set(-side * 0.4, 5.6, 0);
          crownMain.scale.set(1.2, 0.95, 1.15);
          treeGroup.add(crownMain);

          const crownTop = new THREE.Mesh(sharedOakCrownGeo, leafMat);
          crownTop.position.set(-side * 0.1, 6.9, 0.2);
          crownTop.scale.set(0.85, 0.8, 0.85);
          treeGroup.add(crownTop);
        }

        group.add(treeGroup);
        swayingCanopies.push({ group: treeGroup, phase: zPos * 0.25 + side * 1.4 + segmentIndex });
      });
    });

    // Roadside Fallen Mossy Logs & Forest Boulders
    const sideMossRock = new THREE.Mesh(sharedBoulderGeo, sharedCurbMat);
    sideMossRock.position.set(-5.2, 0.45, -length * 0.15);
    sideMossRock.scale.set(1.2, 0.8, 1.1);
    group.add(sideMossRock);

    const sideFallenLog = new THREE.Mesh(sharedLogGeo, sharedLogMat);
    sideFallenLog.position.set(5.4, 0.25, length * 0.18);
    sideFallenLog.rotation.y = Math.PI * 0.35;
    group.add(sideFallenLog);

    // Warm Wooden Trail Lanterns
    [-length * 0.25, length * 0.25].forEach((zPos, zIdx) => {
      [-1, 1].forEach((side, sIdx) => {
        addLanternOrTorch(side * 4.65, 0, zPos, side, segmentIndex * 2.4 + zIdx + sIdx, true);
      });
    });

    // Forest Exit (last segment) transitions back into Jungle Temple pillars & vines!
    if (variantIndex === SEGMENTS_PER_ROUTE - 1) {
      for (const side of [-1, 1]) {
        const ruinPillar = new THREE.Mesh(buttressGeo, sharedWallMat);
        ruinPillar.position.set(side * 4.9, 2.0, length * 0.4);
        group.add(ruinPillar);
      }
    }

    // =========================================================================
    // ROUTE 6: WATER ROUTE (Flooded Aqua Canal, Pontoons, Buoys & Dug Jet Channel)
    // =========================================================================
  } else if (routeId === 'WATER_ROUTE') {
    // Deep flowing canal sea flanking & running right beneath the translucent aqua causeway
    const canalWater = new THREE.Mesh(new THREE.PlaneGeometry(110.0, length), sharedRunnerWaterMat);
    canalWater.rotation.x = -Math.PI / 2;
    canalWater.position.set(0, -0.34, 0);
    group.add(canalWater);

    // Three-lane flooded swim channel deck beneath shimmering translucent aqua water
    const baseDeck = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.36, length), sharedWaterCausewayMat);
    baseDeck.position.set(0, -0.32, 0);
    baseDeck.receiveShadow = true;
    group.add(baseDeck);

    // Translucent swim water sheet flowing right across the hero's path
    const swimSurface = new THREE.Mesh(new THREE.PlaneGeometry(8.15, length), sharedRunnerWaterMat);
    swimSurface.rotation.x = -Math.PI / 2;
    swimSurface.position.set(0, 0.08, 0);
    group.add(swimSurface);

    // Shimmering foam swim lane dividers so the player clearly sees all 3 water channels
    for (const laneEdgeX of [-1.25, 1.25]) {
      const rippleRibbon = new THREE.Mesh(new THREE.PlaneGeometry(0.28, length), sharedCyanGlowMat);
      rippleRibbon.rotation.x = -Math.PI / 2;
      rippleRibbon.position.set(laneEdgeX, 0.1, 0);
      group.add(rippleRibbon);
    }

    // Animated Whitewater Foam Waves & Floating Red/White Channel Buoys
    for (const wz of [-length * 0.34, 0, length * 0.34]) {
      for (const side of [-1, 1]) {
        const foam = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 5.2), sharedCoastFoamMat);
        foam.rotation.x = -Math.PI / 2;
        foam.position.set(side * 6.8, -0.26, wz);
        group.add(foam);
        animatedWaves.push({ mesh: foam, baseX: side * 6.8, phase: wz * 0.4 + side });

        const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 1.85, 8), sharedBridgeTowerMat);
        piling.position.set(side * 4.55, 0.45, wz);
        group.add(piling);
      }
    }

    for (const bz of [-length * 0.22, length * 0.22]) {
      for (const side of [-1, 1]) {
        const buoyGroup = new THREE.Group();
        buoyGroup.position.set(side * 8.4, -0.1, bz);
        const buoyBase = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 0.7, 10), sharedBuoyRedMat);
        buoyBase.position.y = 0.25;
        buoyGroup.add(buoyBase);
        const buoyStripe = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.22, 10), sharedBuoyWhiteMat);
        buoyStripe.position.y = 0.58;
        buoyGroup.add(buoyStripe);
        const buoyTop = new THREE.Mesh(sharedSignalLampGeo, sharedCyanGlowMat);
        buoyTop.position.y = 0.92;
        buoyGroup.add(buoyTop);
        group.add(buoyGroup);
        animatedMists.push({ mesh: buoyTop, phase: bz + side });
      }
    }

    // Timber Dock Side Curbs & Rope Guardrails
    const curbGeo = new THREE.BoxGeometry(0.75, 0.28, length);
    for (const side of [-1, 1]) {
      const curb = new THREE.Mesh(curbGeo, sharedBridgeDeckMat);
      curb.position.set(side * 4.35, 0.06, 0);
      curb.receiveShadow = true;
      group.add(curb);

      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, length), sharedRopeRailMat);
      rail.position.set(side * 4.55, 1.05, 0);
      group.add(rail);

      addLanternOrTorch(side * 4.6, 0.1, 0, side, segmentIndex * 1.4 + side, true);
    }

    // Distant Coastal Water Arches Overhead framing the Water Route
    if (variantIndex === 0) {
      const entryArch = new THREE.Mesh(new THREE.TorusGeometry(5.1, 0.3, 8, 22, Math.PI), sharedBridgeTowerMat);
      entryArch.position.set(0, 0.2, -length * 0.44);
      group.add(entryArch);
    }

    // =========================================================================
    // ROUTE 7: TUNNEL ROUTE (Vaulted Stone/Steel Tunnel + Strip Lights + Hazard Portals)
    // =========================================================================
  } else if (routeId === 'TUNNEL') {
    const road = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.42, length), sharedTunnelConcreteMat);
    road.position.y = -0.21;
    road.receiveShadow = true;
    group.add(road);

    // Recessed drainage curbs + side concrete walkways
    for (const side of [-1, 1]) {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.48, length), sharedWallCapMat);
      curb.position.set(side * 4.82, 0.14, 0);
      curb.receiveShadow = true;
      group.add(curb);

      const safetyLine = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, length), sharedHazardMat);
      safetyLine.position.set(side * 4.18, 0.03, 0);
      group.add(safetyLine);

      // Wall utility conduits / pipes
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, length, 8), sharedJetPipeMat);
      pipe.rotation.x = Math.PI / 2;
      pipe.position.set(side * 4.75, 2.3, 0);
      group.add(pipe);
    }

    // Vaulted Half-Cylinder Tunnel Ceiling Shell
    const shell = new THREE.Mesh(sharedTunnelShellGeo, sharedTunnelArchMat);
    shell.position.set(0, 0.1, 0);
    group.add(shell);

    // Heavy Structural Steel Arch Ribs + Overhead Warm Strip Lights
    for (const rz of [-length * 0.36, 0, length * 0.36]) {
      const rib = new THREE.Mesh(sharedTunnelRibGeo, sharedTunnelConcreteMat);
      rib.position.set(0, 0.12, rz);
      group.add(rib);

      const ceilingLight = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.14, 3.2), sharedTunnelLightMat);
      ceilingLight.position.set(0, 5.15, rz);
      group.add(ceilingLight);

      for (const side of [-1, 1]) {
        const wallLamp = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 1.4), sharedTunnelLightMat);
        wallLamp.position.set(side * 4.55, 3.1, rz);
        group.add(wallLamp);
      }
    }

    // Hazard Chevron Portal Frame on Entry & Exit
    if (variantIndex === 0 || variantIndex === SEGMENTS_PER_ROUTE - 1) {
      const pz = variantIndex === 0 ? -length * 0.46 : length * 0.46;
      const portalBeam = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.7, 0.65), sharedHazardMat);
      portalBeam.position.set(0, 5.1, pz);
      group.add(portalBeam);
    }

    // =========================================================================
    // ROUTE 8: TWO-WAY ROUTE (Picture 1: 01 Red LEFT [+X]  |  02 Green RIGHT [-X])
    // =========================================================================
  } else if (routeId === 'TWO_WAY') {
    const { twoWayAsphaltMat, badge01Red: redBadgeMat, badge02Green: greenBadgeMat } = getCachedForkMaterials();

    const road = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.42, length), twoWayAsphaltMat);
    road.position.y = -0.21;
    road.receiveShadow = true;
    group.add(road);

    const floor = new THREE.Mesh(new THREE.BoxGeometry(36.0, 0.34, length), sharedGrassTerrainMat);
    floor.position.set(0, -0.46, 0);
    group.add(floor);

    // Outer curbs, side rails, painted road badges & branching curved arrow wings
    for (const side of [-1, 1]) {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.36, length), sharedCurbMat);
      curb.position.set(side * 4.55, 0.1, 0);
      curb.receiveShadow = true;
      group.add(curb);

      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.25, length), sharedWallMat);
      rail.position.set(side * 5.0, 0.6, 0);
      group.add(rail);

      // Painted circular 01 Red (Screen LEFT = +X) / 02 Green (Screen RIGHT = -X) emblem right-side-up on the asphalt
      const roadDecal = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 2.0), side > 0 ? redBadgeMat : greenBadgeMat);
      roadDecal.rotation.x = -Math.PI / 2;
      roadDecal.rotation.z = Math.PI;
      roadDecal.position.set(side * 2.45, 0.04, length * 0.2);
      group.add(roadDecal);

      // Curved visual branch wing curving outward from each lane matching Picture 1
      const wing = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.24, 7.0), twoWayAsphaltMat);
      wing.position.set(side * 6.3, -0.1, variantIndex === 0 ? -length * 0.18 : length * 0.22);
      wing.rotation.y = side * 0.68;
      group.add(wing);

      addLanternOrTorch(side * 4.75, 0.4, 0, side, segmentIndex + side, true);
    }

    // Crisp raised white-striped Center Median Divider splitting Left (01) vs Right (02)
    const medianLen = variantIndex === 0 ? length * 0.56 : length * 0.88;
    const medianZ = variantIndex === 0 ? length * 0.2 : 0;
    const median = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.65, medianLen), sharedWallCapMat);
    median.position.set(0, 0.3, medianZ);
    median.receiveShadow = true;
    group.add(median);

    const medianStripe = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.12, medianLen - 0.1), sharedHazardMat);
    medianStripe.position.set(0, 0.62, medianZ);
    group.add(medianStripe);

    // Overhead Fork Split Gantry facing the player (rotation.y = Math.PI so 01/02 are never mirrored)
    if (variantIndex === 0) {
      for (const side of [-1, 1]) {
        const col = new THREE.Mesh(new THREE.BoxGeometry(0.45, 5.2, 0.45), sharedTunnelConcreteMat);
        col.position.set(side * 4.85, 2.5, -length * 0.22);
        group.add(col);
      }
      const gantryBeam = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.62, 0.55), sharedTunnelConcreteMat);
      gantryBeam.position.set(0, 4.95, -length * 0.22);
      group.add(gantryBeam);

      for (const dir of [-1, 1]) {
        const badge = new THREE.Mesh(new THREE.PlaneGeometry(1.85, 1.85), dir > 0 ? redBadgeMat : greenBadgeMat);
        badge.position.set(dir * 2.5, 5.25, -length * 0.22 - 0.35);
        badge.rotation.y = Math.PI;
        group.add(badge);
      }
    }

    // =========================================================================
    // ROUTE 9: THREE-WAY ROUTE (Picture 2: 01 Red LEFT [+X] | 02 Orange STRAIGHT | 03 Green RIGHT [-X])
    // =========================================================================
  } else if (routeId === 'THREE_WAY') {
    const {
      threeWayAsphaltMat,
      badge01Red: b1Mat,
      badge02Orange: b2Mat,
      badge03Green: b3Mat,
    } = getCachedForkMaterials();

    const road = new THREE.Mesh(new THREE.BoxGeometry(9.0, 0.42, length), threeWayAsphaltMat);
    road.position.y = -0.21;
    road.receiveShadow = true;
    group.add(road);

    const plazaFloor = new THREE.Mesh(new THREE.BoxGeometry(38.0, 0.32, length), sharedGrassTerrainMat);
    plazaFloor.position.set(0, -0.46, 0);
    group.add(plazaFloor);

    // Low channel separator curbs between Left (01) / Straight (02) / Right (03)
    for (const divX of [-1.45, 1.45]) {
      const divider = new THREE.Mesh(sharedDividerPostGeo, sharedHazardMat);
      divider.scale.set(0.45, 0.3, 0.96);
      divider.position.set(divX, 0.12, 0);
      divider.receiveShadow = true;
      group.add(divider);
    }

    // Painted circular 01 Red (LEFT = +X) / 02 Orange (STRAIGHT = 0) / 03 Green (RIGHT = -X) road emblems
    const laneSpecs: Array<[number, THREE.MeshBasicMaterial]> = [
      [2.8, b1Mat],
      [0, b2Mat],
      [-2.8, b3Mat],
    ];
    for (const [laneX, bMat] of laneSpecs) {
      const roadDecal = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.8), bMat);
      roadDecal.rotation.x = -Math.PI / 2;
      roadDecal.rotation.z = Math.PI;
      roadDecal.position.set(laneX, 0.04, length * 0.22);
      group.add(roadDecal);
    }

    // Outer curbs, side branching arrow wings, and colonnade pillars
    for (const side of [-1, 1]) {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.42, length), sharedWallCapMat);
      curb.position.set(side * 4.65, 0.12, 0);
      group.add(curb);

      const wing = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.24, 7.0), threeWayAsphaltMat);
      wing.position.set(side * 6.5, -0.1, variantIndex === 0 ? -length * 0.22 : length * 0.22);
      wing.rotation.y = side * 0.68;
      group.add(wing);

      for (const pz of [-length * 0.35, 0, length * 0.35]) {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.7, 5.2, 0.7), sharedPillarMat);
        pillar.position.set(side * 4.85, 2.4, pz);
        group.add(pillar);
      }

      addLanternOrTorch(side * 4.55, 0.2, length * 0.18, side, segmentIndex * 2.1 + side, true);
    }

    // Overhead Triple-Branch Gantry facing the player (un-mirrored 01 Red / 02 Orange / 03 Green)
    if (variantIndex === 0) {
      const headerBeam = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.75, 0.8), sharedWallCapMat);
      headerBeam.position.set(0, 5.0, -length * 0.35);
      group.add(headerBeam);

      for (const [laneX, bMat] of laneSpecs) {
        const badge = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.8), bMat);
        badge.position.set(laneX, 5.25, -length * 0.35 - 0.48);
        badge.rotation.y = Math.PI;
        group.add(badge);
      }
    }

    // =========================================================================
    // ROUTE 10: TRAIN ROUTE (3 Parallel Railway Tracks, Sleepers, Catenary & Signals)
    // =========================================================================
  } else if (routeId === 'TRAIN_ROUTE') {
    // Crushed gravel ballast rail bed
    const ballast = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.42, length), sharedBallastMat);
    ballast.position.set(0, -0.21, 0);
    ballast.receiveShadow = true;
    group.add(ballast);

    const railSurround = new THREE.Mesh(new THREE.BoxGeometry(40.0, 0.34, length), sharedGrassTerrainMat);
    railSurround.position.set(0, -0.46, 0);
    group.add(railSurround);

    // 3 Parallel Railway Tracks at laneToWorldX(-1 | 0 | 1) -> (+2.5, 0, -2.5)
    // Use a single InstancedMesh for all 48 sleepers (1 draw call instead of 48!)
    const sleeperGeo = new THREE.BoxGeometry(1.9, 0.08, 0.26);
    const railGeo = new THREE.BoxGeometry(0.1, 0.12, length);
    const sleeperPositionsZ: number[] = [];
    for (let sz = -length * 0.45; sz <= length * 0.45; sz += 1.5) {
      sleeperPositionsZ.push(sz);
    }
    const sleeperInst = new THREE.InstancedMesh(
      sleeperGeo,
      sharedSleeperMat,
      3 * sleeperPositionsZ.length
    );
    const sleeperDummy = new THREE.Object3D();
    let sleeperIdx = 0;
    for (const trackX of [-2.5, 0, 2.5]) {
      for (const rx of [-0.66, 0.66]) {
        const steelRail = new THREE.Mesh(railGeo, sharedSteelRailMat);
        steelRail.position.set(trackX + rx, 0.06, 0);
        group.add(steelRail);
      }
      for (const sz of sleeperPositionsZ) {
        sleeperDummy.position.set(trackX, 0.02, sz);
        sleeperDummy.updateMatrix();
        sleeperInst.setMatrixAt(sleeperIdx++, sleeperDummy.matrix);
      }
    }
    sleeperInst.instanceMatrix.needsUpdate = true;
    group.add(sleeperInst);

    // Safety yellow curbs & overhead railway catenary steel gantries
    for (const side of [-1, 1]) {
      const safetyCurb = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.32, length), sharedHazardMat);
      safetyCurb.position.set(side * 4.65, 0.08, 0);
      group.add(safetyCurb);

      const fence = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.35, length), sharedTunnelConcreteMat);
      fence.position.set(side * 5.2, 0.62, 0);
      group.add(fence);
    }

    for (const gz of [-length * 0.32, length * 0.32]) {
      for (const side of [-1, 1]) {
        const mast = new THREE.Mesh(new THREE.BoxGeometry(0.32, 6.2, 0.32), sharedTunnelConcreteMat);
        mast.position.set(side * 5.05, 3.0, gz);
        group.add(mast);

        // Blinking Red Railway Crossing Signal Lamp
        const signalLamp = new THREE.Mesh(sharedSignalLampGeo, sharedSignalRedMat);
        signalLamp.position.set(side * 4.55, 2.55, gz);
        group.add(signalLamp);
        animatedBlinks.push({ mesh: signalLamp, phase: gz + side * 2.0 });
      }
      const crossArm = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.24, 0.24), sharedTunnelConcreteMat);
      crossArm.position.set(0, 5.95, gz);
      group.add(crossArm);
    }

    // =========================================================================
    // ROUTE 11: DESERT CANYON (Terracotta Road, Red-Rock Buttes, Cacti, Sand)
    // =========================================================================
  } else if (routeId === 'DESERT_CANYON') {
    const road = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.42, length), sharedDesertRoadMat);
    road.position.y = -0.21;
    road.receiveShadow = true;
    group.add(road);

    const sandFloor = new THREE.Mesh(new THREE.BoxGeometry(46.0, 0.34, length), sharedSandBeachMat);
    sandFloor.position.set(0, -0.44, 0);
    sandFloor.receiveShadow = true;
    group.add(sandFloor);

    const curbGeo = new THREE.BoxGeometry(0.95, 0.42, length);
    for (const side of [-1, 1]) {
      const curb = new THREE.Mesh(curbGeo, sharedCanyonRockMat);
      curb.position.set(side * 4.5, 0.12, 0);
      curb.receiveShadow = true;
      group.add(curb);

      // Towering Red-Rock Canyon Buttes
      for (const bz of [-length * 0.28, length * 0.26]) {
        const butte = new THREE.Mesh(sharedDesertButteGeo, sharedCanyonRockMat);
        butte.position.set(side * (9.8 + (bz > 0 ? 1.4 : 0)), 3.2, bz);
        butte.scale.set(1.15, bz > 0 ? 1.15 : 0.9, 1.05);
        group.add(butte);
      }

      // Desert Saguaro Cacti flanking the track
      const cactus = new THREE.Group();
      cactus.position.set(side * 5.65, 0, side > 0 ? -length * 0.18 : length * 0.14);
      const trunk = new THREE.Mesh(sharedCactusTrunkGeo, sharedCactusMat);
      trunk.position.y = 1.25;
      cactus.add(trunk);
      const armL = new THREE.Mesh(sharedCactusArmGeo, sharedCactusMat);
      armL.position.set(-0.42, 1.55, 0);
      armL.rotation.z = Math.PI * 0.38;
      cactus.add(armL);
      const armR = new THREE.Mesh(sharedCactusArmGeo, sharedCactusMat);
      armR.position.set(0.42, 1.25, 0);
      armR.rotation.z = -Math.PI * 0.38;
      cactus.add(armR);
      group.add(cactus);

      addLanternOrTorch(side * 4.65, 0.15, 0, side, segmentIndex + side, true);
    }

    if (variantIndex === 0) {
      const canyonArch = new THREE.Mesh(sharedTunnelRibGeo, sharedCanyonRockMat);
      canyonArch.position.set(0, 0.2, -length * 0.42);
      canyonArch.scale.set(1.05, 0.95, 1.8);
      group.add(canyonArch);
    }

    // =========================================================================
    // ROUTE 12: ICE GLACIER (Crystal Ice Deck, Glacier Spires, Snow Floor)
    // =========================================================================
  } else if (routeId === 'ICE_GLACIER') {
    const road = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.42, length), sharedIceDeckMat);
    road.position.y = -0.21;
    road.receiveShadow = true;
    group.add(road);

    const snowFloor = new THREE.Mesh(new THREE.BoxGeometry(48.0, 0.34, length), sharedSnowFloorMat);
    snowFloor.position.set(0, -0.44, 0);
    snowFloor.receiveShadow = true;
    group.add(snowFloor);

    const curbGeo = new THREE.BoxGeometry(0.85, 0.38, length);
    for (const side of [-1, 1]) {
      const curb = new THREE.Mesh(curbGeo, sharedGlacierMat);
      curb.position.set(side * 4.45, 0.12, 0);
      group.add(curb);

      // Jagged Blue Glacier Spires
      for (const iz of [-length * 0.34, 0, length * 0.34]) {
        const spire = new THREE.Mesh(sharedIceSpireGeo, sharedGlacierMat);
        spire.position.set(side * (7.2 + (iz === 0 ? 1.8 : 0)), 3.2, iz);
        spire.rotation.z = side * -0.14;
        spire.scale.set(1.0, iz === 0 ? 1.25 : 0.92, 1.0);
        group.add(spire);
      }

      // Pulsing Cyan Aurora Crystals along the edge
      const crystal = new THREE.Mesh(sharedIceCrystalGeo, sharedCyanGlowMat);
      crystal.position.set(side * 4.75, 1.15, side > 0 ? length * 0.2 : -length * 0.2);
      group.add(crystal);
      animatedMists.push({ mesh: crystal, phase: segmentIndex + side });
    }

    if (variantIndex === 0) {
      const iceArch = new THREE.Mesh(sharedTunnelRibGeo, sharedGlacierMat);
      iceArch.position.set(0, 0.2, -length * 0.42);
      group.add(iceArch);
    }

    // =========================================================================
    // ROUTE 13: VOLCANO LAVA (Obsidian Bridge Over Molten Lava & Basalt Spires)
    // =========================================================================
  } else if (routeId === 'VOLCANO_LAVA') {
    const lavaSea = new THREE.Mesh(new THREE.PlaneGeometry(110.0, length), sharedLavaSeaMat);
    lavaSea.rotation.x = -Math.PI / 2;
    lavaSea.position.set(0, -0.52, 0);
    group.add(lavaSea);

    const road = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.44, length), sharedObsidianDeckMat);
    road.position.y = -0.22;
    road.receiveShadow = true;
    group.add(road);

    const curbGeo = new THREE.BoxGeometry(0.82, 0.42, length);
    const glowStripGeo = new THREE.BoxGeometry(0.18, 0.08, length);
    for (const side of [-1, 1]) {
      const curb = new THREE.Mesh(curbGeo, sharedObsidianDeckMat);
      curb.position.set(side * 4.45, 0.12, 0);
      group.add(curb);

      const magmaLine = new THREE.Mesh(glowStripGeo, sharedLavaCrackMat);
      magmaLine.position.set(side * 4.02, 0.05, 0);
      group.add(magmaLine);

      // Jagged Obsidian Volcanic Spires Rising From the Lava River
      for (const vz of [-length * 0.3, length * 0.24]) {
        const spire = new THREE.Mesh(sharedVolcanoSpireGeo, sharedObsidianDeckMat);
        spire.position.set(side * (10.5 + (vz > 0 ? 1.5 : 0)), 4.1, vz);
        spire.scale.set(1.1, vz > 0 ? 1.2 : 0.9, 1.0);
        group.add(spire);
      }

      // Floating Glowing Magma Vents in the Lava River
      const vent = new THREE.Mesh(sharedIceCrystalGeo, sharedLavaCrackMat);
      vent.position.set(side * 6.8, -0.35, side > 0 ? -length * 0.16 : length * 0.16);
      vent.scale.set(1.6, 0.4, 2.2);
      group.add(vent);
      animatedMists.push({ mesh: vent, phase: segmentIndex * 1.4 + side });

      addLanternOrTorch(side * 4.55, 0.15, 0, side, segmentIndex + side, false);
    }

    if (variantIndex === 0) {
      const volcanoArch = new THREE.Mesh(sharedTunnelRibGeo, sharedObsidianDeckMat);
      volcanoArch.position.set(0, 0.15, -length * 0.44);
      group.add(volcanoArch);
    }

    // =========================================================================
    // ROUTE 14: RIVER LOG ROUTE (Turquoise River, Mossy Log Track, Lily Pads & Crocodiles)
    // =========================================================================
  } else if (routeId === 'RIVER_LOG') {
    const river = new THREE.Mesh(new THREE.PlaneGeometry(110.0, length), sharedRiverWaterMat);
    river.rotation.x = -Math.PI / 2;
    river.position.set(0, -0.36, 0);
    group.add(river);

    // Wide mossy wooden log causeway running continuously down the river
    const logDeck = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.44, length), sharedMossLogDeckMat);
    logDeck.position.set(0, -0.22, 0);
    logDeck.receiveShadow = true;
    group.add(logDeck);

    // Subtle aqua shoreline foam ribbons glowing alongside the log
    for (const side of [-1, 1]) {
      const edgeGlow = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.08, length), sharedCyanGlowMat);
      edgeGlow.position.set(side * 4.22, -0.02, 0);
      group.add(edgeGlow);

      // Green Lily Pads + Pink Lotus Blossoms floating on the river
      for (const lz of [-length * 0.34, 0, length * 0.32]) {
        const padX = side * (6.2 + (lz === 0 ? 1.6 : 0));
        const pad = new THREE.Mesh(sharedLilyPadGeo, sharedLilyPadMat);
        pad.position.set(padX, -0.3, lz);
        group.add(pad);

        if (lz !== 0) {
          const lotus = new THREE.Mesh(sharedLotusGeo, sharedLotusPinkMat);
          lotus.position.set(padX, -0.1, lz);
          group.add(lotus);
        }
      }

      // Flanking Crocodile / Alligator lurking near the log edge
      const croc = new THREE.Group();
      const crocZ = side > 0 ? -length * 0.16 : length * 0.18;
      croc.position.set(side * 5.25, -0.18, crocZ);
      const body = new THREE.Mesh(sharedCrocBodyGeo, sharedCrocBodyMat);
      croc.add(body);
      const snout = new THREE.Mesh(sharedCrocSnoutGeo, sharedCrocBodyMat);
      snout.position.set(0, -0.04, 2.15);
      croc.add(snout);
      const eyeL = new THREE.Mesh(sharedEyeGeo, sharedEyeMat);
      eyeL.position.set(-0.22, 0.24, 1.3);
      const eyeR = new THREE.Mesh(sharedEyeGeo, sharedEyeMat);
      eyeR.position.set(0.22, 0.24, 1.3);
      croc.add(eyeL, eyeR);
      group.add(croc);
      animatedWaves.push({ mesh: croc, baseX: side * 5.25, phase: segmentIndex + side });

      // Lush Tropical Jungle Trees on the distant river bank
      const tree = new THREE.Group();
      tree.position.set(side * 12.2, -0.2, side > 0 ? length * 0.2 : -length * 0.2);
      const tTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.45, 5.2, 6), trunkMat);
      tTrunk.position.y = 2.4;
      tree.add(tTrunk);
      const crown = new THREE.Mesh(sharedOakCrownGeo, sharedBroadleafMat);
      crown.position.set(-side * 0.5, 5.4, 0);
      crown.scale.set(1.5, 1.0, 1.4);
      tree.add(crown);
      group.add(tree);
    }

    // =========================================================================
    // ROUTE 15: YELLOW BRICK ROAD (Golden Staggered Bricks, Emerald Grass, Purple Irises)
    // =========================================================================
  } else if (routeId === 'YELLOW_BRICK') {
    const road = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.42, length), sharedYellowBrickMat);
    road.position.y = -0.21;
    road.receiveShadow = true;
    group.add(road);

    const grassFloor = new THREE.Mesh(new THREE.BoxGeometry(46.0, 0.34, length), sharedGrassTerrainMat);
    grassFloor.position.set(0, -0.4, 0);
    grassFloor.receiveShadow = true;
    group.add(grassFloor);

    for (const side of [-1, 1]) {
      // Clusters of vibrant purple irises / wildflowers bordering the golden brick road
      for (const fz of [-length * 0.38, -length * 0.12, length * 0.14, length * 0.36]) {
        const irisGroup = new THREE.Group();
        irisGroup.position.set(side * (4.65 + (fz > 0 ? 0.45 : 0)), 0.1, fz);
        const blade = new THREE.Mesh(fernBladeGeo, fernMat);
        blade.rotation.z = side * -0.25;
        irisGroup.add(blade);
        const blossom = new THREE.Mesh(sharedFlowerGeo, sharedPurpleFlowerMat);
        blossom.position.set(0, 0.72, 0);
        irisGroup.add(blossom);
        group.add(irisGroup);
      }

      // Lush gnarled woodland trees framing the emerald road
      for (const tz of [-length * 0.28, length * 0.25]) {
        const tree = new THREE.Group();
        tree.position.set(side * 7.8, 0, tz);
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.46, 5.2, 7), trunkMat);
        trunk.position.y = 2.4;
        tree.add(trunk);
        const crown = new THREE.Mesh(sharedOakCrownGeo, sharedBroadleafMat);
        crown.position.set(-side * 0.6, 5.6, 0);
        crown.scale.set(1.45, 1.05, 1.35);
        tree.add(crown);
        group.add(tree);
      }
    }

    // =========================================================================
    // ROUTE 16: SUNLIT DIRT TRAIL (Warm Jungle Dirt, Lush Banks, Ferns, Mossy Logs)
    // =========================================================================
  } else if (routeId === 'SUNLIT_TRAIL') {
    const road = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.42, length), sharedSunlitDirtMat);
    road.position.y = -0.21;
    road.receiveShadow = true;
    group.add(road);

    const grassFloor = new THREE.Mesh(new THREE.BoxGeometry(46.0, 0.36, length), sharedGrassTerrainMat);
    grassFloor.position.set(0, -0.36, 0);
    grassFloor.receiveShadow = true;
    group.add(grassFloor);

    for (const side of [-1, 1]) {
      // Soft rolling grassy hillside banks hugging the sunlit dirt trail
      const bank = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.15, length), sharedGrassTerrainMat);
      bank.position.set(side * 6.4, 0.12, 0);
      bank.rotation.z = side * -0.18;
      group.add(bank);

      // Tropical ferns & red jungle flowers along the banks
      for (const fz of [-length * 0.36, -length * 0.08, length * 0.2, length * 0.4]) {
        const fern = new THREE.Mesh(fernBladeGeo, fernMat);
        fern.position.set(side * 4.55, 0.28, fz);
        fern.rotation.x = 0.45;
        fern.rotation.y = side * 0.7;
        group.add(fern);

        if (fz > 0) {
          const bloom = new THREE.Mesh(sharedFlowerGeo, sharedRedFlowerMat);
          bloom.position.set(side * 4.95, 0.38, fz + 0.45);
          group.add(bloom);
        }
      }

      // Mossy temple stone ruin peeking out from the jungle bank
      const ruin = new THREE.Mesh(sharedBoulderGeo, sharedWallMat);
      ruin.position.set(side * 8.4, 1.2, side > 0 ? -length * 0.2 : length * 0.18);
      ruin.scale.set(1.5, 1.8, 1.4);
      group.add(ruin);
    }
    // =========================================================================
    // ROUTE 17: U-TURN ROAD (Sweeping 180° Curved Asphalt Loop & U-Turn Signage)
    // =========================================================================
  } else if (routeId === 'UTURN_ROAD') {
    const { uTurnAsphaltMat, badgeUTurn } = getCachedForkMaterials();

    const road = new THREE.Mesh(new THREE.BoxGeometry(9.0, 0.42, length), uTurnAsphaltMat);
    road.position.y = -0.21;
    road.receiveShadow = true;
    group.add(road);

    const floor = new THREE.Mesh(new THREE.BoxGeometry(38.0, 0.34, length), sharedGrassTerrainMat);
    floor.position.set(0, -0.46, 0);
    group.add(floor);

    // Sweeping outer curved U-turn loop asphalt deck + glowing yellow/black chevron guardrails
    const loopDeck = new THREE.Mesh(
      new THREE.RingGeometry(4.4, 8.6, 28, 1, 0, Math.PI),
      uTurnAsphaltMat
    );
    loopDeck.rotation.x = -Math.PI / 2;
    loopDeck.rotation.z = Math.PI;
    loopDeck.position.set(0, -0.02, length * 0.08);
    group.add(loopDeck);

    const barrierArc = new THREE.Mesh(
      new THREE.TorusGeometry(8.6, 0.28, 8, 28, Math.PI),
      sharedHazardMat
    );
    barrierArc.rotation.x = Math.PI / 2;
    barrierArc.position.set(0, 0.55, length * 0.08);
    group.add(barrierArc);

    // Side curbs, hazard posts & warm lights guiding the loop
    for (const side of [-1, 1]) {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.38, length), sharedHazardMat);
      curb.position.set(side * 4.65, 0.12, 0);
      group.add(curb);

      addLanternOrTorch(side * 4.75, 0.35, -length * 0.25, side, segmentIndex + side, true);
      addLanternOrTorch(side * 4.75, 0.35, length * 0.25, side, segmentIndex * 2 + side, true);
    }

    // Overhead U-Turn Signpost Gantry facing the player (un-mirrored amber ↺ badge)
    if (variantIndex === 0) {
      for (const side of [-1, 1]) {
        const col = new THREE.Mesh(new THREE.BoxGeometry(0.45, 5.2, 0.45), sharedTunnelConcreteMat);
        col.position.set(side * 4.85, 2.5, -length * 0.2);
        group.add(col);
      }
      const beam = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.68, 0.55), sharedHazardMat);
      beam.position.set(0, 4.95, -length * 0.2);
      group.add(beam);

      const uBadge = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 2.1), badgeUTurn);
      uBadge.position.set(0, 5.25, -length * 0.2 - 0.36);
      uBadge.rotation.y = Math.PI;
      group.add(uBadge);
    }
  }

  // In-world 3-Way Junction Directional Arch Signpost at the end of every route
  if (variantIndex === SEGMENTS_PER_ROUTE - 1 && routeId !== 'TUNNEL') {
    const jz = length * 0.42;
    const jy = getDeckY(jz);
    const beam = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.44, 0.45), sharedTunnelConcreteMat);
    beam.position.set(0, jy + 4.95, jz);
    group.add(beam);

    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.32, 5.1, 0.32), sharedTunnelConcreteMat);
      post.position.set(side * 4.85, jy + 2.45, jz);
      group.add(post);
    }

    // Glowing Left (+X, 01 Red) / Straight (0, 02 Gold) / Right (-X, 03 Green) Directional Arrows
    const arrowLeft = new THREE.Mesh(sharedChevronGeo, sharedEmeraldGlowMat);
    arrowLeft.position.set(2.5, jy + 4.95, jz - 0.3);
    arrowLeft.rotation.z = -Math.PI / 2;
    const arrowStraight = new THREE.Mesh(sharedChevronGeo, sharedJunctionGoldMat);
    arrowStraight.position.set(0, jy + 4.95, jz - 0.3);
    const arrowRight = new THREE.Mesh(sharedChevronGeo, sharedCyanGlowMat);
    arrowRight.position.set(-2.5, jy + 4.95, jz - 0.3);
    arrowRight.rotation.z = Math.PI / 2;
    group.add(arrowLeft, arrowStraight, arrowRight);
  }

  const animate = (time: number) => {
    for (let i = 0; i < animatedFlames.length; i++) {
      const f = animatedFlames[i];
      const flicker = Math.sin(time * 17.0 + f.phase) * 0.18 + Math.cos(time * 29.0 + f.phase * 1.3) * 0.1;
      const sway = Math.sin(time * 11.0 + f.phase) * 0.12;
      f.inner.scale.set(1.0 + flicker * 0.35, 1.0 + flicker * 0.9, 1.0 + flicker * 0.35);
      f.outer.scale.set(1.0 + flicker * 0.45, 1.0 + flicker * 1.05, 1.0 + flicker * 0.45);
      f.outer.rotation.z = sway;
      f.inner.rotation.z = sway * 0.7;
      f.aura.scale.setScalar(0.95 + flicker * 0.55);
    }

    for (let i = 0; i < swayingVines.length; i++) {
      const v = swayingVines[i];
      v.mesh.rotation.z = v.baseRotZ + Math.sin(time * 2.2 + v.phase) * 0.11;
      v.mesh.rotation.x = Math.cos(time * 1.7 + v.phase) * 0.07;
    }

    for (let i = 0; i < swayingCanopies.length; i++) {
      const c = swayingCanopies[i];
      c.group.rotation.z = Math.sin(time * 1.45 + c.phase) * 0.045;
      c.group.rotation.x = Math.cos(time * 1.05 + c.phase) * 0.03;
    }

    for (let i = 0; i < animatedMists.length; i++) {
      const m = animatedMists[i];
      const pulse = 0.8 + Math.sin(time * 6.5 + m.phase) * 0.25;
      m.mesh.scale.set(pulse, 0.45 + Math.cos(time * 5.2 + m.phase) * 0.15, pulse);
    }

    for (let i = 0; i < animatedWaves.length; i++) {
      const w = animatedWaves[i];
      w.mesh.position.x = w.baseX + Math.sin(time * 2.1 + w.phase) * 0.95;
      w.mesh.scale.set(1.0 + Math.sin(time * 2.8 + w.phase) * 0.16, 1.0, 1.0);
    }

    for (let i = 0; i < animatedBlinks.length; i++) {
      const b = animatedBlinks[i];
      b.mesh.visible = Math.sin(time * 7.5 + b.phase) > 0;
    }
  };

  return {
    group,
    segmentZ: 0,
    length,
    routeId,
    variantIndex,
    getDeckY,
    getDeckPitch,
    coins: [],
    obstacles: [],
    powerUp: null,
    animate,
  };
}

// -------------------------------------------------------------
// Obstacle Instances & Procedural Generators
// -------------------------------------------------------------
export type ObstacleType =
  | 'HURDLE_LOW'
  | 'ARCH_HIGH'
  | 'TOTEM_LANE'
  | 'BOULDER_LANE'
  | 'GAP_LANE'
  | 'JET_PAD'
  | 'MOVING_TRAIN';

export interface ObstacleInstance {
  type: ObstacleType;
  group: THREE.Group;
  lane: -1 | 0 | 1;
  passed: boolean;
  speed?: number;
  halfLength?: number;
}

export function laneToWorldX(lane: -1 | 0 | 1): number {
  // Camera looks along +Z with +Y up, so screen-left is +X and screen-right is -X
  return -lane * 2.5;
}

const sharedGapPitGeo = new THREE.BoxGeometry(2.15, 0.12, 2.2);
const sharedGapPitMat = new THREE.MeshStandardMaterial({
  color: 0x061926,
  roughness: 0.25,
  metalness: 0.4,
  polygonOffset: true,
  polygonOffsetFactor: -2,
  polygonOffsetUnits: -2,
});
const sharedGapBorderGeo = new THREE.BoxGeometry(2.28, 0.16, 0.28);
const sharedGapBorderMat = new THREE.MeshStandardMaterial({
  color: 0xf59e0b,
  emissive: 0x92400e,
  emissiveIntensity: 0.45,
  roughness: 0.55,
  polygonOffset: true,
  polygonOffsetFactor: -2,
  polygonOffsetUnits: -2,
});
const sharedGapPostGeo = new THREE.CylinderGeometry(0.06, 0.08, 0.62, 6);

// Shared geometries for JET_PAD (Dug Jet) & MOVING_TRAIN to prevent GPU buffer leaks
const sharedJetOuterRimGeo = new THREE.CylinderGeometry(1.08, 1.18, 0.14, 14);
const sharedJetInnerPitGeo = new THREE.CylinderGeometry(0.84, 0.72, 0.18, 12);
const sharedJetGlowRingGeo = new THREE.TorusGeometry(0.86, 0.08, 6, 16);
const sharedJetPlumeGeo = new THREE.ConeGeometry(0.62, 1.65, 10, 1, true);
const sharedJetRingUpGeo = new THREE.TorusGeometry(0.48, 0.05, 6, 14);

const sharedTrainChassisGeo = new THREE.BoxGeometry(1.92, 0.36, 7.6);
const sharedTrainBodyGeo = new THREE.BoxGeometry(1.88, 2.05, 7.2);
const sharedTrainNoseGeo = new THREE.BoxGeometry(1.78, 1.48, 0.72);
const sharedTrainStripeGeo = new THREE.BoxGeometry(1.92, 0.24, 7.35);
const sharedTrainWindshieldGeo = new THREE.BoxGeometry(1.56, 0.62, 0.12);
const sharedTrainRoofGeo = new THREE.BoxGeometry(1.76, 0.26, 7.05);
const sharedTrainAcPodGeo = new THREE.BoxGeometry(1.1, 0.22, 1.2);
const sharedTrainHeadlightGeo = new THREE.SphereGeometry(0.16, 8, 8);
const sharedTrainWheelGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.18, 8);
sharedTrainWheelGeo.rotateZ(Math.PI / 2);
const sharedTrainSideWinGeo = new THREE.BoxGeometry(0.06, 0.55, 0.95);

export function buildObstacle(
  type: ObstacleType,
  lane: -1 | 0 | 1,
  zPos: number,
  routeId: RunnerRouteId = 'JUNGLE'
): ObstacleInstance {
  const group = new THREE.Group();
  group.name = `obs_${type}_${lane}`;
  const x = laneToWorldX(lane);
  group.position.set(x, 0, zPos);

  const isOceanOrBridge = routeId === 'OCEAN' || routeId === 'WATER_BRIDGE';
  const isMountain = routeId === 'MOUNTAIN';
  const isDesert = routeId === 'DESERT_CANYON';
  const isIce = routeId === 'ICE_GLACIER';
  const isVolcano = routeId === 'VOLCANO_LAVA';

  if (type === 'HURDLE_LOW') {
    const log = new THREE.Mesh(
      sharedLogGeo,
      isIce
        ? sharedGlacierMat
        : isVolcano
        ? sharedObsidianDeckMat
        : isDesert
        ? sharedCanyonRockMat
        : isMountain
        ? sharedMountainRockMat
        : isOceanOrBridge
        ? sharedBridgeDeckMat
        : sharedLogMat
    );
    log.position.y = 0.35;
    log.castShadow = true;
    group.add(log);

    for (let i = -0.8; i <= 0.8; i += 0.4) {
      const spike = new THREE.Mesh(
        sharedSpikeGeo,
        isVolcano ? sharedLavaCrackMat : isOceanOrBridge ? sharedGapBorderMat : sharedSpikeMat
      );
      spike.position.set(i, 0.7, 0);
      group.add(spike);
    }
  } else if (type === 'ARCH_HIGH') {
    const pillarMat = isIce
      ? sharedGlacierMat
      : isVolcano
      ? sharedObsidianDeckMat
      : isDesert
      ? sharedCanyonRockMat
      : isOceanOrBridge
      ? sharedBridgeTowerMat
      : isMountain
      ? sharedMountainRockMat
      : routeId === 'FOREST'
      ? sharedLogMat
      : sharedPillarMat;
    const p1 = new THREE.Mesh(sharedPillarGeo, pillarMat);
    p1.position.set(-1.15, 1.6, 0);
    group.add(p1);

    const p2 = new THREE.Mesh(sharedPillarGeo, pillarMat);
    p2.position.set(1.15, 1.6, 0);
    group.add(p2);

    const beam = new THREE.Mesh(sharedBeamGeo, pillarMat);
    beam.position.set(0, 1.95, 0);
    beam.castShadow = true;
    group.add(beam);

    for (let i = -0.8; i <= 0.8; i += 0.4) {
      const vine = new THREE.Mesh(sharedVineGeo, isOceanOrBridge ? sharedRopeRailMat : sharedVineMat);
      vine.position.set(i, 1.3, 0);
      group.add(vine);
    }
  } else if (type === 'GAP_LANE') {
    const pit = new THREE.Mesh(sharedGapPitGeo, isOceanOrBridge ? sharedRunnerWaterMat : sharedGapPitMat);
    pit.position.set(0, 0.01, 0);
    group.add(pit);

    const frontEdge = new THREE.Mesh(sharedGapBorderGeo, sharedGapBorderMat);
    frontEdge.position.set(0, 0.08, -1.08);
    group.add(frontEdge);

    const backEdge = new THREE.Mesh(sharedGapBorderGeo, sharedGapBorderMat);
    backEdge.position.set(0, 0.08, 1.08);
    group.add(backEdge);

    for (const px of [-1.05, 1.05]) {
      const marker = new THREE.Mesh(sharedGapPostGeo, sharedGapBorderMat);
      marker.position.set(px, 0.31, -1.05);
      group.add(marker);
    }
  } else if (type === 'TOTEM_LANE') {
    const totemMat = isOceanOrBridge
      ? sharedBridgeTowerMat
      : isMountain
      ? sharedMountainRockMat
      : sharedTotemMat;
    const base = new THREE.Mesh(sharedTotemBaseGeo, totemMat);
    base.position.y = 0.25;
    group.add(base);

    const idol = new THREE.Mesh(sharedTotemIdolGeo, totemMat);
    idol.position.y = 1.3;
    idol.castShadow = true;
    group.add(idol);

    const leftEye = new THREE.Mesh(sharedEyeGeo, sharedEyeMat);
    leftEye.position.set(-0.3, 1.6, 0.46);
    group.add(leftEye);

    const rightEye = new THREE.Mesh(sharedEyeGeo, sharedEyeMat);
    rightEye.position.set(0.3, 1.6, 0.46);
    group.add(rightEye);
  } else if (type === 'JET_PAD') {
    // Dug Jet / Hydro-Jet Geyser Jump Pad recessed into the deck (shared geometries)
    const outerRim = new THREE.Mesh(sharedJetOuterRimGeo, sharedJetPipeMat);
    outerRim.position.y = 0.05;
    group.add(outerRim);

    const innerPit = new THREE.Mesh(sharedJetInnerPitGeo, sharedRunnerWaterMat);
    innerPit.position.y = 0.04;
    group.add(innerPit);

    const glowRing = new THREE.Mesh(sharedJetGlowRingGeo, sharedCyanGlowMat);
    glowRing.rotation.x = Math.PI / 2;
    glowRing.position.y = 0.14;
    group.add(glowRing);

    const jetPlume = new THREE.Mesh(sharedJetPlumeGeo, sharedCyanGlowMat);
    jetPlume.rotation.x = Math.PI;
    jetPlume.position.y = 0.92;
    group.add(jetPlume);

    const jetRingUp = new THREE.Mesh(sharedJetRingUpGeo, sharedCoastFoamMat);
    jetRingUp.rotation.x = Math.PI / 2;
    jetRingUp.position.y = 0.55;
    group.add(jetRingUp);
  } else if (type === 'MOVING_TRAIN') {
    // Composite Multi-Part 3D Express Train (shared geometries, single body casts shadow)
    const chassis = new THREE.Mesh(sharedTrainChassisGeo, sharedTunnelConcreteMat);
    chassis.position.y = 0.44;
    group.add(chassis);

    const body = new THREE.Mesh(sharedTrainBodyGeo, sharedTrainBodyMat);
    body.position.set(0, 1.58, 0.12);
    body.castShadow = true;
    group.add(body);

    const nose = new THREE.Mesh(sharedTrainNoseGeo, sharedTrainBodyMat);
    nose.position.set(0, 1.32, -3.55);
    nose.rotation.x = 0.18;
    group.add(nose);

    const stripe = new THREE.Mesh(sharedTrainStripeGeo, sharedTrainStripeMat);
    stripe.position.set(0, 1.15, 0.08);
    group.add(stripe);

    const windshield = new THREE.Mesh(sharedTrainWindshieldGeo, sharedTrainGlassMat);
    windshield.position.set(0, 2.02, -3.49);
    group.add(windshield);

    const roof = new THREE.Mesh(sharedTrainRoofGeo, sharedTrainRoofMat);
    roof.position.set(0, 2.72, 0.15);
    group.add(roof);

    for (const acZ of [-1.6, 1.6]) {
      const acPod = new THREE.Mesh(sharedTrainAcPodGeo, sharedSteelRailMat);
      acPod.position.set(0, 2.94, acZ);
      group.add(acPod);
    }

    for (const hx of [-0.56, 0.56]) {
      const lamp = new THREE.Mesh(sharedTrainHeadlightGeo, sharedHeadlightMat);
      lamp.position.set(hx, 0.92, -3.86);
      group.add(lamp);
    }

    for (const wz of [-2.6, -1.5, 1.5, 2.6]) {
      for (const wx of [-0.88, 0.88]) {
        const wheel = new THREE.Mesh(sharedTrainWheelGeo, sharedSteelRailMat);
        wheel.position.set(wx, 0.3, wz);
        group.add(wheel);
      }
    }

    for (const wz of [-1.9, -0.4, 1.1, 2.5]) {
      for (const wx of [-0.96, 0.96]) {
        const win = new THREE.Mesh(sharedTrainSideWinGeo, sharedTrainGlassMat);
        win.position.set(wx, 1.88, wz);
        group.add(win);
      }
    }
  } else {
    const boulder = new THREE.Mesh(sharedBoulderGeo, isMountain ? sharedMountainRockMat : sharedBoulderMat);
    boulder.position.y = 0.85;
    boulder.scale.set(1.2, 0.9, 1.1);
    boulder.castShadow = true;
    group.add(boulder);
  }

  return {
    type,
    group,
    lane,
    passed: false,
    speed: type === 'MOVING_TRAIN' ? 7.5 : 0,
    halfLength: type === 'MOVING_TRAIN' ? 3.85 : 1.05,
  };
}

// -------------------------------------------------------------
// Collectible Aztec Gold Coins
// -------------------------------------------------------------
export interface CoinInstance {
  group: THREE.Group;
  collected: boolean;
  baseY: number;
  lane: -1 | 0 | 1;
  z: number;
  update: (time: number) => void;
}

const coinGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.08, 14);
coinGeo.rotateX(Math.PI / 2);
const coinMaterial = new THREE.MeshStandardMaterial({
  map: getCoinTexture(),
  color: 0xffd700,
  roughness: 0.18,
  metalness: 0.94,
  envMapIntensity: 1.65,
});

export function buildCoin(lane: -1 | 0 | 1, y: number, z: number): CoinInstance {
  const group = new THREE.Group();
  const x = laneToWorldX(lane);
  group.position.set(x, y, z);

  const mesh = new THREE.Mesh(coinGeo, coinMaterial);
  group.add(mesh);

  const instance: CoinInstance = {
    group,
    collected: false,
    baseY: y,
    lane,
    z,
    update: (time: number) => {
      mesh.rotation.y = time * 4.5;
      mesh.position.y = Math.sin(time * 3 + instance.z) * 0.08;
    },
  };

  return instance;
}

// -------------------------------------------------------------
// Power-Up Relics (Shield, Magnet, Boost)
// -------------------------------------------------------------
export interface PowerUpInstance {
  type: 'SHIELD' | 'MAGNET' | 'SPEED_BOOST';
  group: THREE.Group;
  collected: boolean;
  lane: -1 | 0 | 1;
  z: number;
  baseY: number;
  update: (time: number) => void;
}

const shieldRelicGeo = new THREE.OctahedronGeometry(0.45, 0);
const shieldRelicMat = new THREE.MeshPhysicalMaterial({
  color: 0xfacc15,
  roughness: 0.16,
  metalness: 0.92,
  clearcoat: 0.7,
  emissive: 0xca8a04,
  emissiveIntensity: 0.48,
  envMapIntensity: 1.65,
});

const magnetRelicGeo = new THREE.TorusGeometry(0.38, 0.12, 8, 16, Math.PI);
const magnetRelicMat = new THREE.MeshPhysicalMaterial({
  color: 0x06b6d4,
  roughness: 0.16,
  metalness: 0.86,
  clearcoat: 0.75,
  emissive: 0x0891b2,
  emissiveIntensity: 0.48,
  envMapIntensity: 1.6,
});

const boostRelicGeo = new THREE.ConeGeometry(0.35, 0.8, 4);
const boostRelicMat = new THREE.MeshPhysicalMaterial({
  color: 0x10b981,
  roughness: 0.2,
  metalness: 0.72,
  clearcoat: 0.8,
  emissive: 0x059669,
  emissiveIntensity: 0.55,
  envMapIntensity: 1.55,
});

const relicRingGeo = new THREE.RingGeometry(0.55, 0.65, 16);

const shieldRingMat = new THREE.MeshBasicMaterial({
  color: 0xfacc15,
  side: THREE.DoubleSide,
  transparent: true,
  opacity: 0.6,
});

const magnetRingMat = new THREE.MeshBasicMaterial({
  color: 0x06b6d4,
  side: THREE.DoubleSide,
  transparent: true,
  opacity: 0.6,
});

const boostRingMat = new THREE.MeshBasicMaterial({
  color: 0x10b981,
  side: THREE.DoubleSide,
  transparent: true,
  opacity: 0.6,
});

export function buildPowerUp(
  type: 'SHIELD' | 'MAGNET' | 'SPEED_BOOST',
  lane: -1 | 0 | 1,
  z: number,
  baseY: number = 1.2
): PowerUpInstance {
  const group = new THREE.Group();
  const x = laneToWorldX(lane);
  group.position.set(x, baseY, z);

  let iconMesh: THREE.Mesh;
  let ringMat: THREE.MeshBasicMaterial;

  if (type === 'SHIELD') {
    iconMesh = new THREE.Mesh(shieldRelicGeo, shieldRelicMat);
    ringMat = shieldRingMat;
  } else if (type === 'MAGNET') {
    iconMesh = new THREE.Mesh(magnetRelicGeo, magnetRelicMat);
    iconMesh.rotation.z = Math.PI;
    ringMat = magnetRingMat;
  } else {
    iconMesh = new THREE.Mesh(boostRelicGeo, boostRelicMat);
    iconMesh.rotation.x = Math.PI / 2;
    ringMat = boostRingMat;
  }

  group.add(iconMesh);

  const ring = new THREE.Mesh(relicRingGeo, ringMat);
  ring.rotation.x = Math.PI / 2;
  group.add(ring);

  const instance: PowerUpInstance = {
    type,
    group,
    collected: false,
    lane,
    z,
    baseY,
    update: (time: number) => {
      group.rotation.y = time * 3.0;
      group.position.y = instance.baseY + Math.sin(time * 3.5) * 0.15;
      ring.rotation.z = time * 2;
    },
  };

  return instance;
}

// -------------------------------------------------------------
// Composite Realistic 3D Wumpus / Shadow Beast Pursuer
// -------------------------------------------------------------
export interface BeastModelInstance {
  group: THREE.Group;
  torso: THREE.Group;
  headGroup: THREE.Group;
  jaw: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  animateChase: (time: number, speedRatio: number, isLunging: boolean) => void;
}

let cachedBeastCloakTex: THREE.Texture | null = null;
function getBeastCloakTexture(): THREE.Texture {
  if (!cachedBeastCloakTex) {
    const loader = new THREE.TextureLoader();
    cachedBeastCloakTex = loader.load('/assets/aistudio/images_7f69d6c1.jpg');
    cachedBeastCloakTex.colorSpace = THREE.SRGBColorSpace;
  }
  return cachedBeastCloakTex;
}

export function buildBeastModel(): BeastModelInstance {
  const group = new THREE.Group();
  group.name = 'shadow_wumpus_beast';

  const furTexSet = getBeastFurTextures();
  const fabricBump = getFabricBumpTexture();

  // Realistic Furred Hide & Obsidian Predator Armor PBR Materials (Full HD Normal + Sheen)
  const predatorFurMat = new THREE.MeshPhysicalMaterial({
    map: furTexSet.map,
    normalMap: furTexSet.normalMap ?? null,
    normalScale: new THREE.Vector2(1.2, 1.2),
    color: 0x262934,
    roughness: 0.84,
    metalness: 0.06,
    sheen: 0.45,
    sheenRoughness: 0.72,
    sheenColor: new THREE.Color('#475569'),
    envMapIntensity: 1.15,
  });

  const obsidianClothMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f1218,
    bumpMap: fabricBump,
    bumpScale: 0.028,
    roughness: 0.72,
    metalness: 0.16,
    sheen: 0.38,
    sheenRoughness: 0.65,
    envMapIntensity: 1.2,
  });

  const darkArmorMat = new THREE.MeshStandardMaterial({
    color: 0x1e2430,
    normalMap: furTexSet.normalMap ?? null,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.34,
    metalness: 0.72,
    envMapIntensity: 1.45,
  });

  const cloakPortraitMat = new THREE.MeshPhysicalMaterial({
    map: getBeastCloakTexture(),
    bumpMap: fabricBump,
    bumpScale: 0.024,
    color: 0xc2c9d4,
    roughness: 0.64,
    metalness: 0.18,
    sheen: 0.35,
    side: THREE.DoubleSide,
    envMapIntensity: 1.15,
  });

  const silverSteelMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.14,
    metalness: 0.96,
    envMapIntensity: 1.7,
  });

  const boneHornMat = new THREE.MeshPhysicalMaterial({
    color: 0xd6cab6,
    roughness: 0.4,
    metalness: 0.08,
    clearcoat: 0.25,
    clearcoatRoughness: 0.5,
    envMapIntensity: 1.15,
  });

  const hiltWrapMat = new THREE.MeshStandardMaterial({
    color: 0x27272a,
    roughness: 0.82,
    metalness: 0.25,
  });

  const glowingEyeMat = new THREE.MeshBasicMaterial({
    color: 0xfef2f2,
  });

  const glowingEyeAuraMat = new THREE.MeshBasicMaterial({
    color: 0xef4444,
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
  });

  const gumMouthMat = new THREE.MeshStandardMaterial({
    color: 0x450a0a,
    roughness: 0.35,
  });

  // -------------------------------------------------------------
  // 1. Sculpted Muscular Beast-Wumpus Torso, Hunched Spine & Billowing Cloak
  // -------------------------------------------------------------
  const torso = new THREE.Group();
  torso.position.set(0, 1.38, 0);
  torso.rotation.x = 0.28;
  group.add(torso);

  // Broad Muscular Upper Ribcage & Pectorals
  const upperTorso = new THREE.Mesh(
    new THREE.SphereGeometry(0.56, 20, 18),
    predatorFurMat
  );
  upperTorso.scale.set(1.18, 0.96, 0.84);
  upperTorso.position.set(0, 0.22, 0.04);
  upperTorso.castShadow = true;
  torso.add(upperTorso);

  // Tapered Muscular Abdomen
  const lowerTorso = new THREE.Mesh(
    new THREE.CylinderGeometry(0.46, 0.36, 0.68, 16),
    darkArmorMat
  );
  lowerTorso.scale.set(1.08, 1.0, 0.8);
  lowerTorso.position.set(0, -0.22, -0.02);
  lowerTorso.castShadow = true;
  torso.add(lowerTorso);

  // Hunched Spine Ridge Plates along Upper Back (highly visible from camera behind!)
  const spineSpikeGeo = new THREE.ConeGeometry(0.085, 0.24, 6);
  for (let s = 0; s < 4; s++) {
    const ridge = new THREE.Mesh(spineSpikeGeo, boneHornMat);
    ridge.position.set(0, 0.45 - s * 0.2, -0.44 + s * 0.03);
    ridge.rotation.x = -1.15;
    torso.add(ridge);
  }

  // Sculpted Armored Pauldron Mantle over Broad Shoulders
  const pauldronGeo = new THREE.SphereGeometry(0.36, 16, 14, 0, Math.PI * 2, 0, Math.PI * 0.62);
  for (const side of [-1, 1]) {
    const pauldron = new THREE.Mesh(pauldronGeo, darkArmorMat);
    pauldron.position.set(side * 0.62, 0.42, 0.02);
    pauldron.rotation.z = side * -0.42;
    pauldron.scale.set(1.1, 0.9, 1.05);
    torso.add(pauldron);

    // Shoulder bone horn spur
    const spur = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.26, 6), boneHornMat);
    spur.position.set(side * 0.82, 0.56, -0.04);
    spur.rotation.z = side * -0.85;
    torso.add(spur);
  }

  // Heavy Leather Chest Cross-Straps, Belt & Silver Clasp
  const belt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.43, 0.16, 18),
    obsidianClothMat
  );
  belt.scale.set(1.1, 1.0, 0.84);
  belt.position.set(0, -0.48, -0.02);
  torso.add(belt);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 0.06), silverSteelMat);
  buckle.position.set(0, -0.48, 0.35);
  torso.add(buckle);

  const throatClasp = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.05, 16), silverSteelMat);
  throatClasp.rotation.x = Math.PI / 2;
  throatClasp.position.set(0, 0.44, 0.46);
  torso.add(throatClasp);

  // Diagonal Back-Strapped Katana Scabbard & Silver Hilt
  const backSwordGroup = new THREE.Group();
  backSwordGroup.position.set(0.26, 0.38, -0.42);
  backSwordGroup.rotation.z = -0.44;
  torso.add(backSwordGroup);

  const scabbard = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.038, 1.32, 10), obsidianClothMat);
  scabbard.position.y = -0.15;
  backSwordGroup.add(scabbard);

  const tsuba = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.04, 14), silverSteelMat);
  tsuba.position.y = 0.52;
  backSwordGroup.add(tsuba);

  const backHilt = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.048, 0.42, 10), hiltWrapMat);
  backHilt.position.y = 0.74;
  backSwordGroup.add(backHilt);

  const pommel = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.055, 10), silverSteelMat);
  pommel.position.y = 0.96;
  backSwordGroup.add(pommel);

  // Multi-Strip Animated Billowing Tattered Cloak (with Beast Portrait Panel)
  const cloakStrips: Array<{ pivot: THREE.Group; phase: number; baseRotX: number }> = [];
  const mainCapePivot = new THREE.Group();
  mainCapePivot.position.set(0, 0.48, -0.42);
  torso.add(mainCapePivot);

  const mainCapeMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 1.38, 2, 2), cloakPortraitMat);
  mainCapeMesh.position.set(0, -0.68, -0.02);
  mainCapeMesh.castShadow = true;
  mainCapePivot.add(mainCapeMesh);
  cloakStrips.push({ pivot: mainCapePivot, phase: 0, baseRotX: 0.24 });

  const sideStripGeo = new THREE.PlaneGeometry(0.36, 1.25);
  for (const side of [-1, 1]) {
    const stripPivot = new THREE.Group();
    stripPivot.position.set(side * 0.52, 0.44, -0.36);
    stripPivot.rotation.y = side * -0.25;
    torso.add(stripPivot);

    const stripMesh = new THREE.Mesh(sideStripGeo, obsidianClothMat);
    stripMesh.material.side = THREE.DoubleSide;
    stripMesh.position.set(0, -0.62, 0);
    stripPivot.add(stripMesh);
    cloakStrips.push({ pivot: stripPivot, phase: side * 1.4, baseRotX: 0.3 });
  }

  // -------------------------------------------------------------
  // 2. Sculpted Wumpus-Beast Head, Curved Horns, Pointed Cowl & Snarling Fanged Jaw
  // -------------------------------------------------------------
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.68, 0.22);
  torso.add(headGroup);

  // Muscular Beast Neck
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.26, 14), predatorFurMat);
  neck.position.set(0, -0.14, -0.06);
  headGroup.add(neck);

  // Sculpted Predatory Cranium & Brow Ridge
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.28, 20, 18), predatorFurMat);
  skull.scale.set(1.02, 0.96, 1.12);
  headGroup.add(skull);

  // Beast Snout / Upper Muzzle
  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.26), predatorFurMat);
  snout.position.set(0, -0.05, 0.22);
  headGroup.add(snout);

  // Deep Pointed Dark Assassin Hood Cowl Draped Over the Beast Head
  const cowlDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.335, 18, 16, 0, Math.PI * 2, 0, Math.PI * 0.68),
    obsidianClothMat
  );
  cowlDome.position.set(0, 0.04, -0.02);
  cowlDome.rotation.x = -0.18;
  headGroup.add(cowlDome);

  const cowlPeak = new THREE.Mesh(new THREE.ConeGeometry(0.33, 0.56, 10), obsidianClothMat);
  cowlPeak.position.set(0, 0.32, -0.12);
  cowlPeak.rotation.x = -0.45;
  headGroup.add(cowlPeak);

  // Curved Demon/Wumpus Bone Horns Sweeping Out Through the Hood!
  const hornBaseGeo = new THREE.ConeGeometry(0.068, 0.36, 8);
  const hornTipGeo = new THREE.ConeGeometry(0.042, 0.28, 8);
  for (const side of [-1, 1]) {
    const hornGroup = new THREE.Group();
    hornGroup.position.set(side * 0.22, 0.18, 0.02);
    hornGroup.rotation.z = side * -0.75;
    hornGroup.rotation.x = -0.25;
    headGroup.add(hornGroup);

    const hornBase = new THREE.Mesh(hornBaseGeo, boneHornMat);
    hornBase.position.y = 0.16;
    hornGroup.add(hornBase);

    const hornTip = new THREE.Mesh(hornTipGeo, boneHornMat);
    hornTip.position.set(side * -0.05, 0.38, 0.08);
    hornTip.rotation.z = side * 0.45;
    hornTip.rotation.x = 0.45;
    hornGroup.add(hornTip);
  }

  // Piercing Glowing Predatory Eyes with Red Menace Halo
  for (const side of [-1, 1]) {
    const eyeMesh = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 10), glowingEyeMat);
    eyeMesh.scale.set(1.35, 0.62, 0.55);
    eyeMesh.position.set(side * 0.115, 0.05, 0.27);
    eyeMesh.rotation.z = side * -0.24;
    headGroup.add(eyeMesh);

    const eyeHalo = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 10), glowingEyeAuraMat);
    eyeHalo.scale.set(1.3, 0.75, 0.5);
    eyeHalo.position.set(side * 0.115, 0.05, 0.26);
    headGroup.add(eyeHalo);
  }

  // Upper Ivory Fangs
  const fangGeo = new THREE.ConeGeometry(0.022, 0.095, 6);
  for (const fx of [-0.1, -0.035, 0.035, 0.1]) {
    const upperFang = new THREE.Mesh(fangGeo, boneHornMat);
    upperFang.position.set(fx, -0.145, 0.31);
    upperFang.rotation.x = Math.PI;
    headGroup.add(upperFang);
  }

  // Articulated Snarling Lower Jaw with Lower Ivory Fangs
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.12, 0.08);
  headGroup.add(jaw);

  const jawBone = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.12, 0.28), predatorFurMat);
  jawBone.position.set(0, -0.06, 0.12);
  jaw.add(jawBone);

  const innerMouth = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.22), gumMouthMat);
  innerMouth.position.set(0, -0.01, 0.11);
  jaw.add(innerMouth);

  for (const fx of [-0.09, 0.09]) {
    const lowerFang = new THREE.Mesh(fangGeo, boneHornMat);
    lowerFang.position.set(fx, 0.02, 0.22);
    jaw.add(lowerFang);
  }

  // -------------------------------------------------------------
  // 3. Two-Segment Articulated Predator Arms with Razor Claws & Assassin Blades
  // -------------------------------------------------------------
  const buildBeastArm = (isRightWeaponArm: boolean): { shoulder: THREE.Group; elbow: THREE.Group } => {
    const side = isRightWeaponArm ? 1 : -1;
    const shoulder = new THREE.Group();

    const bicep = new THREE.Mesh(
      new THREE.CylinderGeometry(0.155, 0.135, 0.46, 14),
      predatorFurMat
    );
    bicep.position.y = -0.22;
    shoulder.add(bicep);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.45, 0);
    shoulder.add(elbow);

    const elbowCap = new THREE.Mesh(new THREE.SphereGeometry(0.135, 12, 12), darkArmorMat);
    elbow.add(elbowCap);

    const forearm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.13, 0.11, 0.46, 14),
      darkArmorMat
    );
    forearm.position.y = -0.23;
    elbow.add(forearm);

    // Sculpted Clawed Beast Fist
    const fist = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 12), predatorFurMat);
    fist.position.set(0, -0.48, 0.03);
    elbow.add(fist);

    const clawGeo = new THREE.ConeGeometry(0.022, 0.16, 6);
    for (let c = -1; c <= 1; c++) {
      const claw = new THREE.Mesh(clawGeo, boneHornMat);
      claw.position.set(c * 0.055, -0.56, 0.09);
      claw.rotation.x = 2.35;
      elbow.add(claw);
    }

    if (isRightWeaponArm) {
      // Drawn Brushed-Steel Katana in Right Hand
      const handKatanaGroup = new THREE.Group();
      handKatanaGroup.position.set(0, -0.48, 0.14);
      handKatanaGroup.rotation.x = Math.PI / 2.15;
      elbow.add(handKatanaGroup);

      const handHilt = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.34, 8), hiltWrapMat);
      handKatanaGroup.add(handHilt);

      const handGuard = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.03, 14), silverSteelMat);
      handGuard.position.y = 0.17;
      handKatanaGroup.add(handGuard);

      const katanaBlade = new THREE.Mesh(new THREE.BoxGeometry(0.026, 1.38, 0.088), silverSteelMat);
      katanaBlade.position.y = 0.86;
      handKatanaGroup.add(katanaBlade);
    } else {
      // Forearm Razor Assassin Blade on Left Gauntlet
      const gauntletBlade = new THREE.Mesh(new THREE.BoxGeometry(0.03, 1.22, 0.1), silverSteelMat);
      gauntletBlade.position.set(side * 0.11, -0.52, 0.34);
      gauntletBlade.rotation.x = Math.PI / 2.3;
      elbow.add(gauntletBlade);
    }

    return { shoulder, elbow };
  };

  const rightArmParts = buildBeastArm(true);
  const rightArm = rightArmParts.shoulder;
  const rightElbow = rightArmParts.elbow;
  rightArm.position.set(0.72, 0.34, 0.08);
  torso.add(rightArm);

  const leftArmParts = buildBeastArm(false);
  const leftArm = leftArmParts.shoulder;
  const leftElbow = leftArmParts.elbow;
  leftArm.position.set(-0.72, 0.34, 0.08);
  torso.add(leftArm);

  // -------------------------------------------------------------
  // 4. Two-Segment Digitigrade Predator Legs with Knee Guards & Clawed Boots
  // -------------------------------------------------------------
  const buildBeastLeg = (): { hip: THREE.Group; knee: THREE.Group } => {
    const hip = new THREE.Group();

    const thigh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.19, 0.15, 0.5, 14),
      predatorFurMat
    );
    thigh.position.y = -0.24;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.48, 0);
    hip.add(knee);

    const kneeArmor = new THREE.Mesh(new THREE.SphereGeometry(0.155, 12, 12), darkArmorMat);
    knee.add(kneeArmor);

    const shin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.145, 0.115, 0.46, 14),
      obsidianClothMat
    );
    shin.position.y = -0.23;
    knee.add(shin);

    // Heavy Armored Clawed Foot
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.15, 0.4), darkArmorMat);
    foot.position.set(0, -0.44, 0.08);
    knee.add(foot);

    const toeClawGeo = new THREE.ConeGeometry(0.03, 0.14, 6);
    for (const cx of [-0.08, 0, 0.08]) {
      const toeClaw = new THREE.Mesh(toeClawGeo, boneHornMat);
      toeClaw.position.set(cx, -0.47, 0.3);
      toeClaw.rotation.x = Math.PI * 0.48;
      knee.add(toeClaw);
    }

    return { hip, knee };
  };

  const leftLegParts = buildBeastLeg();
  const leftLeg = leftLegParts.hip;
  const leftKnee = leftLegParts.knee;
  leftLeg.position.set(0.33, 0.94, -0.05);
  group.add(leftLeg);

  const rightLegParts = buildBeastLeg();
  const rightLeg = rightLegParts.hip;
  const rightKnee = rightLegParts.knee;
  rightLeg.position.set(-0.33, 0.94, -0.05);
  group.add(rightLeg);

  // 5. Layered Dark Shadow Mist & Crimson Pursuit Aura Beneath Feet
  const shadowAuraGeo = new THREE.CircleGeometry(1.45, 24);
  shadowAuraGeo.rotateX(-Math.PI / 2);
  const shadowAuraMat = new THREE.MeshBasicMaterial({
    color: 0x090a0f,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
  });
  const shadowAura = new THREE.Mesh(shadowAuraGeo, shadowAuraMat);
  shadowAura.position.y = 0.025;
  group.add(shadowAura);

  const redRingGeo = new THREE.RingGeometry(0.85, 1.38, 24);
  redRingGeo.rotateX(-Math.PI / 2);
  const redRingMat = new THREE.MeshBasicMaterial({
    color: 0xdc2626,
    transparent: true,
    opacity: 0.38,
    depthWrite: false,
  });
  const redRing = new THREE.Mesh(redRingGeo, redRingMat);
  redRing.position.y = 0.035;
  group.add(redRing);

  const animateChase = (time: number, speedRatio: number, isLunging: boolean) => {
    const freq = time * 13.5 * Math.max(0.55, speedRatio);
    const stride = Math.sin(freq);
    const strideCos = Math.cos(freq);

    // Heavy predatory bounding stride
    torso.position.y = 1.36 + Math.abs(stride) * 0.16;
    torso.rotation.x = isLunging ? 0.46 : 0.28 + stride * 0.07;
    torso.rotation.z = strideCos * 0.065;
    torso.rotation.y = stride * 0.12;

    // Head tracks forward & snarling jaw snaps open when lunging or breathing heavily
    headGroup.rotation.y = -stride * 0.09;
    headGroup.rotation.x = -0.22;
    jaw.rotation.x = isLunging
      ? 0.32 + Math.abs(Math.sin(time * 18)) * 0.35
      : 0.08 + Math.abs(Math.sin(time * 6)) * 0.14;

    // Billowing tattered cloak strips streaming in the wind
    for (let i = 0; i < cloakStrips.length; i++) {
      const c = cloakStrips[i];
      c.pivot.rotation.x =
        c.baseRotX + Math.min(0.45, speedRatio * 0.25) + Math.sin(time * 13 + c.phase) * 0.18;
      c.pivot.rotation.z = Math.cos(time * 9 + c.phase) * 0.09;
    }

    // Articulated Predator Arms & Slashing Blades
    if (isLunging) {
      rightArm.rotation.x = -1.15 + Math.sin(time * 20) * 0.65;
      rightElbow.rotation.x = -0.75 + Math.cos(time * 20) * 0.35;
      rightArm.rotation.z = -0.22;

      leftArm.rotation.x = -1.15 + Math.cos(time * 20) * 0.65;
      leftElbow.rotation.x = -0.75 - Math.sin(time * 20) * 0.35;
      leftArm.rotation.z = 0.22;
    } else {
      rightArm.rotation.x = -0.45 + stride * 0.8;
      rightElbow.rotation.x = -0.85 + Math.max(0, -stride) * 0.3;
      rightArm.rotation.z = -0.16;

      leftArm.rotation.x = -0.45 - stride * 0.8;
      leftElbow.rotation.x = -0.85 + Math.max(0, stride) * 0.3;
      leftArm.rotation.z = 0.16;
    }

    // Articulated Digitigrade Legs with natural knee bend
    leftLeg.rotation.x = -stride * 0.82;
    rightLeg.rotation.x = stride * 0.82;
    leftKnee.rotation.x = Math.max(0.15, (strideCos * 0.5 + 0.5) * 1.15);
    rightKnee.rotation.x = Math.max(0.15, (-strideCos * 0.5 + 0.5) * 1.15);

    // Pulsing crimson menace ring
    redRing.rotation.z = time * 2.4;
    const auraPulse = isLunging ? 1.12 + Math.sin(time * 14) * 0.12 : 0.95 + Math.sin(time * 5) * 0.08;
    redRing.scale.setScalar(auraPulse);
    redRingMat.opacity = isLunging ? 0.52 : 0.28;
  };

  return {
    group,
    torso,
    headGroup,
    jaw,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    animateChase,
  };
}


