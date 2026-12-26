/**
 * Realistic Procedural PBR Texture Suite for Jungle Escape 3D
 * Generates high-resolution sRGB albedo, linear bump, roughness, waterfall, rune,
 * fabric weave, beast fur, and golden-hour sky dome textures with anisotropy support.
 */
import * as THREE from 'three';

let maxAnisotropy = 4;
const trackedTextures: THREE.CanvasTexture[] = [];

export function setTextureMaxAnisotropy(aniso: number) {
  maxAnisotropy = Math.max(1, Math.min(aniso, 16));
  for (let i = 0; i < trackedTextures.length; i++) {
    trackedTextures[i].anisotropy = maxAnisotropy;
    trackedTextures[i].needsUpdate = true;
  }
}

function configureColorTex(tex: THREE.CanvasTexture, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  trackedTextures.push(tex);
  return tex;
}

function configureDataTex(tex: THREE.CanvasTexture, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  trackedTextures.push(tex);
  return tex;
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function createNormalMapFromCanvas(
  heightCanvas: HTMLCanvasElement,
  strength: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const srcCtx = heightCanvas.getContext('2d')!;
  const src = srcCtx.getImageData(0, 0, w, h).data;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = w;
  outCanvas.height = h;
  const outCtx = outCanvas.getContext('2d')!;
  const outImg = outCtx.createImageData(w, h);
  const dst = outImg.data;

  const sample = (x: number, y: number) => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      // Tileable Sobel gradient kernel for crisp 3D surface normals
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;
      const invLen = 1.0 / Math.hypot(dx, dy, dz);

      const idx = (y * w + x) * 4;
      dst[idx] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }
  outCtx.putImageData(outImg, 0, 0);
  return configureDataTex(new THREE.CanvasTexture(outCanvas), repeatX, repeatY);
}

// -------------------------------------------------------------
// 1. Road Ancient Temple Flagstone PBR Set (Albedo + Bump + Roughness + Normal)
// -------------------------------------------------------------
export interface PBRTextureSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  normalMap?: THREE.CanvasTexture;
}

let cachedRoadTextures: PBRTextureSet | null = null;
export function getRoadTextures(): PBRTextureSet {
  if (cachedRoadTextures) return cachedRoadTextures;

  const size = 512;
  const albedoCanvas = document.createElement('canvas');
  const bumpCanvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');
  albedoCanvas.width = bumpCanvas.width = roughCanvas.width = size;
  albedoCanvas.height = bumpCanvas.height = roughCanvas.height = size;

  const aCtx = albedoCanvas.getContext('2d')!;
  const bCtx = bumpCanvas.getContext('2d')!;
  const rCtx = roughCanvas.getContext('2d')!;
  const rand = seededRand(104729);

  // Dark mossy mortar joints base
  aCtx.fillStyle = '#1f281f';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#181818';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#f0f0f0'; // Very rough mortar
  rCtx.fillRect(0, 0, size, size);

  // Draw realistic staggered temple sandstone/basalt flagstones
  const rows = 8;
  const cols = 6;
  const rowH = size / rows;
  const colW = size / cols;
  const gap = 5;

  for (let row = 0; row < rows; row++) {
    const offset = row % 2 === 0 ? 0 : colW * 0.5;
    for (let col = -1; col <= cols; col++) {
      const x = col * colW + offset + gap * 0.5;
      const y = row * rowH + gap * 0.5;
      const w = colW - gap;
      const h = rowH - gap;

      // Natural warm weathered stone shade variation
      const baseLum = 92 + Math.floor(rand() * 34);
      const rVal = Math.min(255, baseLum + 16 + Math.floor(rand() * 10));
      const gVal = Math.min(255, baseLum + 10 + Math.floor(rand() * 8));
      const bVal = Math.min(255, baseLum - 6 + Math.floor(rand() * 8));

      // Subtle directional highlight gradient per stone block
      const grad = aCtx.createLinearGradient(x, y, x + w, y + h);
      grad.addColorStop(0, `rgb(${rVal + 14},${gVal + 12},${bVal + 8})`);
      grad.addColorStop(0.55, `rgb(${rVal},${gVal},${bVal})`);
      grad.addColorStop(1, `rgb(${Math.max(0, rVal - 18)},${Math.max(0, gVal - 16)},${Math.max(0, bVal - 14)})`);

      aCtx.fillStyle = grad;
      aCtx.fillRect(x, y, w, h);

      // Beveled stone height in bump map
      const bGrad = bCtx.createLinearGradient(x, y, x, y + h);
      bGrad.addColorStop(0, '#dedede');
      bGrad.addColorStop(0.12, '#c6c6c6');
      bGrad.addColorStop(0.88, '#b8b8b8');
      bGrad.addColorStop(1, '#787878');
      bCtx.fillStyle = bGrad;
      bCtx.fillRect(x, y, w, h);

      // Smooth rain-worn specular variation in roughness map (darker = smoother/wetter)
      const isWetPuddle = rand() > 0.72;
      const roughVal = isWetPuddle ? 90 + Math.floor(rand() * 35) : 165 + Math.floor(rand() * 45);
      rCtx.fillStyle = `rgb(${roughVal},${roughVal},${roughVal})`;
      rCtx.fillRect(x, y, w, h);

      // Fine rock pitting and speckles
      for (let p = 0; p < 24; p++) {
        const px = x + rand() * w;
        const py = y + rand() * h;
        const ps = 1 + rand() * 3.5;
        aCtx.fillStyle = rand() > 0.5 ? 'rgba(255,244,218,0.12)' : 'rgba(22,28,22,0.18)';
        aCtx.fillRect(px, py, ps, ps);
        bCtx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.22)';
        bCtx.fillRect(px, py, ps, ps);
      }

      // Occasional hairline fracture crack
      if (rand() > 0.65) {
        aCtx.strokeStyle = 'rgba(24, 30, 22, 0.45)';
        aCtx.lineWidth = 1.5;
        aCtx.beginPath();
        const cx = x + rand() * w * 0.6;
        const cy = y + rand() * h * 0.4;
        aCtx.moveTo(cx, cy);
        aCtx.lineTo(cx + (rand() - 0.5) * 28, cy + 16 + rand() * 20);
        aCtx.stroke();

        bCtx.strokeStyle = '#222222';
        bCtx.lineWidth = 2;
        bCtx.beginPath();
        bCtx.moveTo(cx, cy);
        bCtx.lineTo(cx + 12, cy + 18);
        bCtx.stroke();
      }
    }
  }

  // Moss creeping along the left and right edges of the road
  for (let m = 0; m < 160; m++) {
    const onLeft = m % 2 === 0;
    const mx = onLeft ? rand() * 54 : size - rand() * 54;
    const my = rand() * size;
    const mr = 4 + rand() * 14;
    aCtx.fillStyle = rand() > 0.4 ? 'rgba(46, 102, 42, 0.55)' : 'rgba(72, 128, 48, 0.45)';
    aCtx.beginPath();
    aCtx.arc(mx, my, mr, 0, Math.PI * 2);
    aCtx.fill();

    rCtx.fillStyle = 'rgba(245, 245, 245, 0.7)';
    rCtx.beginPath();
    rCtx.arc(mx, my, mr, 0, Math.PI * 2);
    rCtx.fill();
  }

  // Subtle carved inlaid gold-bronze lane guide strips at the 1/3 and 2/3 lane dividers
  for (const laneX of [Math.floor(size * 0.35), Math.floor(size * 0.65)]) {
    const stripGrad = aCtx.createLinearGradient(laneX - 6, 0, laneX + 6, 0);
    stripGrad.addColorStop(0, '#5a4626');
    stripGrad.addColorStop(0.5, '#b68d40');
    stripGrad.addColorStop(1, '#4a381d');
    aCtx.fillStyle = stripGrad;
    aCtx.fillRect(laneX - 5, 0, 10, size);

    // Chiseled Aztec dash engravings along lane trim
    aCtx.fillStyle = '#2e2414';
    for (let dy = 0; dy < size; dy += 32) {
      aCtx.fillRect(laneX - 4, dy, 8, 5);
    }

    rCtx.fillStyle = '#555555'; // Metallic sheen on inlaid trim
    rCtx.fillRect(laneX - 5, 0, 10, size);
    bCtx.fillStyle = '#e8e8e8';
    bCtx.fillRect(laneX - 5, 0, 10, size);
  }

  cachedRoadTextures = {
    map: configureColorTex(new THREE.CanvasTexture(albedoCanvas), 1, 3),
    bumpMap: configureDataTex(new THREE.CanvasTexture(bumpCanvas), 1, 3),
    roughnessMap: configureDataTex(new THREE.CanvasTexture(roughCanvas), 1, 3),
    normalMap: createNormalMapFromCanvas(bumpCanvas, 2.2, 1, 3),
  };
  return cachedRoadTextures;
}

// -------------------------------------------------------------
// 2. Temple Stone Wall Carved Relief PBR Set
// -------------------------------------------------------------
let cachedWallTextures: PBRTextureSet | null = null;
export function getWallTextures(): PBRTextureSet {
  if (cachedWallTextures) return cachedWallTextures;

  const size = 512;
  const albedoCanvas = document.createElement('canvas');
  const bumpCanvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');
  albedoCanvas.width = bumpCanvas.width = roughCanvas.width = size;
  albedoCanvas.height = bumpCanvas.height = roughCanvas.height = size;

  const aCtx = albedoCanvas.getContext('2d')!;
  const bCtx = bumpCanvas.getContext('2d')!;
  const rCtx = roughCanvas.getContext('2d')!;
  const rand = seededRand(83921);

  aCtx.fillStyle = '#1b221a';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#151515';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#e8e8e8';
  rCtx.fillRect(0, 0, size, size);

  // Heavy ancient masonry stone courses
  const rows = 6;
  const cols = 4;
  const rowH = size / rows;
  const colW = size / cols;

  for (let row = 0; row < rows; row++) {
    const offset = row % 2 === 0 ? 0 : colW * 0.5;
    for (let col = -1; col <= cols; col++) {
      const x = col * colW + offset + 3;
      const y = row * rowH + 3;
      const w = colW - 6;
      const h = rowH - 6;

      const base = 70 + Math.floor(rand() * 28);
      const grad = aCtx.createLinearGradient(x, y, x, y + h);
      grad.addColorStop(0, `rgb(${base + 18},${base + 14},${base + 2})`);
      grad.addColorStop(1, `rgb(${base - 10},${base - 6},${base - 14})`);
      aCtx.fillStyle = grad;
      aCtx.fillRect(x, y, w, h);

      bCtx.fillStyle = '#bebebe';
      bCtx.fillRect(x, y, w, h);

      // Carved Aztec recessed geometric frieze on middle rows
      if (row === 2 || row === 3) {
        aCtx.strokeStyle = 'rgba(26, 32, 22, 0.72)';
        aCtx.lineWidth = 4;
        aCtx.strokeRect(x + 12, y + 12, w - 24, h - 24);
        aCtx.strokeRect(x + 24, y + 22, w - 48, h - 44);

        bCtx.strokeStyle = '#383838';
        bCtx.lineWidth = 5;
        bCtx.strokeRect(x + 12, y + 12, w - 24, h - 24);
        bCtx.strokeRect(x + 24, y + 22, w - 48, h - 44);
      }

      const rv = 175 + Math.floor(rand() * 55);
      rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rCtx.fillRect(x, y, w, h);
    }
  }

  // Thick lush moss draping down from the top edge of the wall
  for (let i = 0; i < 140; i++) {
    const mx = rand() * size;
    const my = rand() * 140;
    const mr = 8 + rand() * 22;
    aCtx.fillStyle = rand() > 0.35 ? 'rgba(34, 88, 36, 0.65)' : 'rgba(66, 122, 42, 0.55)';
    aCtx.beginPath();
    aCtx.arc(mx, my, mr, 0, Math.PI * 2);
    aCtx.fill();
  }

  cachedWallTextures = {
    map: configureColorTex(new THREE.CanvasTexture(albedoCanvas), 3, 1),
    bumpMap: configureDataTex(new THREE.CanvasTexture(bumpCanvas), 3, 1),
    roughnessMap: configureDataTex(new THREE.CanvasTexture(roughCanvas), 3, 1),
    normalMap: createNormalMapFromCanvas(bumpCanvas, 2.4, 3, 1),
  };
  return cachedWallTextures;
}

// -------------------------------------------------------------
// 3. Animated Glowing Wall Runes Texture (Scrolls & Pulses)
// -------------------------------------------------------------
let cachedRuneTex: THREE.CanvasTexture | null = null;
export function getAnimatedRuneTexture(): THREE.CanvasTexture {
  if (cachedRuneTex) return cachedRuneTex;

  const w = 256;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#07140d';
  ctx.fillRect(0, 0, w, h);

  // Glowing carved ancient temple geometric glyph patterns
  ctx.strokeStyle = '#34d399';
  ctx.shadowColor = '#10b981';
  ctx.shadowBlur = 14;
  ctx.lineWidth = 6;
  ctx.lineCap = 'square';

  // Top & bottom border conduits
  ctx.beginPath();
  ctx.moveTo(0, 22);
  ctx.lineTo(w, 22);
  ctx.moveTo(0, h - 22);
  ctx.lineTo(w, h - 22);
  ctx.stroke();

  // Aztec stepped spiral glyphs
  for (let gx = 32; gx < w; gx += 128) {
    ctx.strokeStyle = '#f59e0b';
    ctx.shadowColor = '#f59e0b';
    ctx.beginPath();
    ctx.rect(gx, 52, 64, 152);
    ctx.moveTo(gx + 16, 72);
    ctx.lineTo(gx + 48, 72);
    ctx.lineTo(gx + 48, 184);
    ctx.lineTo(gx + 16, 184);
    ctx.lineTo(gx + 16, 104);
    ctx.lineTo(gx + 34, 104);
    ctx.lineTo(gx + 34, 150);
    ctx.stroke();

    // Central jade energy diamond
    ctx.fillStyle = '#6ee7b7';
    ctx.beginPath();
    ctx.moveTo(gx + 32, 114);
    ctx.lineTo(gx + 42, 128);
    ctx.lineTo(gx + 32, 142);
    ctx.lineTo(gx + 22, 128);
    ctx.closePath();
    ctx.fill();
  }

  cachedRuneTex = configureColorTex(new THREE.CanvasTexture(canvas), 4, 1);
  return cachedRuneTex;
}

// -------------------------------------------------------------
// 4. Animated Cascading Waterfall Texture
// -------------------------------------------------------------
let cachedWaterfallTex: THREE.CanvasTexture | null = null;
export function getWaterfallTexture(): THREE.CanvasTexture {
  if (cachedWaterfallTex) return cachedWaterfallTex;

  const w = 128;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRand(55109);

  // Deep translucent jungle waterfall blue-teal base
  const bgGrad = ctx.createLinearGradient(0, 0, w, 0);
  bgGrad.addColorStop(0, 'rgba(34, 150, 175, 0.35)');
  bgGrad.addColorStop(0.5, 'rgba(125, 224, 240, 0.85)');
  bgGrad.addColorStop(1, 'rgba(34, 150, 175, 0.35)');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  // Flowing whitewater foam streaks
  for (let i = 0; i < 110; i++) {
    const sx = 8 + rand() * (w - 16);
    const sy = rand() * h;
    const sw = 2 + rand() * 8;
    const sh = 35 + rand() * 110;
    const alpha = 0.25 + rand() * 0.55;
    const streakGrad = ctx.createLinearGradient(sx, sy, sx, sy + sh);
    streakGrad.addColorStop(0, 'rgba(255,255,255,0)');
    streakGrad.addColorStop(0.4, `rgba(232,251,255,${alpha})`);
    streakGrad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = streakGrad;
    ctx.fillRect(sx, sy, sw, sh);
    // Wrap seamlessly across vertical seam
    if (sy + sh > h) {
      ctx.fillRect(sx, sy - h, sw, sh);
    }
  }

  cachedWaterfallTex = configureColorTex(new THREE.CanvasTexture(canvas), 1, 1);
  return cachedWaterfallTex;
}

// -------------------------------------------------------------
// 5. Realistic Fabric Micro-Weave & Predator Fur/Armor Bump Maps
// -------------------------------------------------------------
let cachedFabricBump: THREE.CanvasTexture | null = null;
export function getFabricBumpTexture(): THREE.CanvasTexture {
  if (cachedFabricBump) return cachedFabricBump;

  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  // Cross-hatch woven cloth fiber pattern
  for (let y = 0; y < size; y += 4) {
    for (let x = 0; x < size; x += 4) {
      const even = ((x + y) / 4) % 2 === 0;
      ctx.fillStyle = even ? '#a8a8a8' : '#5e5e5e';
      ctx.fillRect(x, y, 3, 2);
      ctx.fillStyle = even ? '#6a6a6a' : '#9c9c9c';
      ctx.fillRect(x, y + 2, 2, 2);
    }
  }

  cachedFabricBump = configureDataTex(new THREE.CanvasTexture(canvas), 4, 4);
  return cachedFabricBump;
}

let cachedBeastFurTextures: {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  normalMap?: THREE.CanvasTexture;
} | null = null;
export function getBeastFurTextures(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  normalMap?: THREE.CanvasTexture;
} {
  if (cachedBeastFurTextures) return cachedBeastFurTextures;

  const size = 256;
  const albedo = document.createElement('canvas');
  const bump = document.createElement('canvas');
  albedo.width = bump.width = size;
  albedo.height = bump.height = size;
  const aCtx = albedo.getContext('2d')!;
  const bCtx = bump.getContext('2d')!;
  const rand = seededRand(77413);

  // Deep obsidian/charcoal predator hide base
  aCtx.fillStyle = '#14171f';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#404040';
  bCtx.fillRect(0, 0, size, size);

  // Coarse directional fur / shadow-hide hair strands
  for (let i = 0; i < 950; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 10 + rand() * 18;
    const shade = 22 + Math.floor(rand() * 34);
    aCtx.strokeStyle = `rgb(${shade}, ${shade + 2}, ${shade + 9})`;
    aCtx.lineWidth = 1.4;
    aCtx.beginPath();
    aCtx.moveTo(x, y);
    aCtx.lineTo(x + (rand() - 0.5) * 4, y + len);
    aCtx.stroke();

    const bShade = 120 + Math.floor(rand() * 120);
    bCtx.strokeStyle = `rgb(${bShade},${bShade},${bShade})`;
    bCtx.lineWidth = 1.6;
    bCtx.beginPath();
    bCtx.moveTo(x, y);
    bCtx.lineTo(x + (rand() - 0.5) * 4, y + len);
    bCtx.stroke();
  }

  cachedBeastFurTextures = {
    map: configureColorTex(new THREE.CanvasTexture(albedo), 2, 2),
    bumpMap: configureDataTex(new THREE.CanvasTexture(bump), 2, 2),
    normalMap: createNormalMapFromCanvas(bump, 1.8, 2, 2),
  };
  return cachedBeastFurTextures;
}

// -------------------------------------------------------------
// 6. Bark & Leaf Textures for Realistic Jungle Trees
// -------------------------------------------------------------
let cachedBarkTextures: {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  normalMap?: THREE.CanvasTexture;
} | null = null;
export function getBarkTextures(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  normalMap?: THREE.CanvasTexture;
} {
  if (cachedBarkTextures) return cachedBarkTextures;

  const size = 256;
  const albedo = document.createElement('canvas');
  const bump = document.createElement('canvas');
  albedo.width = bump.width = size;
  albedo.height = bump.height = size;
  const aCtx = albedo.getContext('2d')!;
  const bCtx = bump.getContext('2d')!;
  const rand = seededRand(31219);

  aCtx.fillStyle = '#3b2615';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#606060';
  bCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 240; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 3 + rand() * 8;
    const h = 30 + rand() * 80;
    const v = 35 + Math.floor(rand() * 35);
    aCtx.fillStyle = `rgb(${v + 28}, ${v + 10}, ${v - 8})`;
    aCtx.fillRect(x, y, w, h);
    bCtx.fillStyle = rand() > 0.4 ? '#c4c4c4' : '#262626';
    bCtx.fillRect(x, y, w, h);
  }

  cachedBarkTextures = {
    map: configureColorTex(new THREE.CanvasTexture(albedo), 1, 3),
    bumpMap: configureDataTex(new THREE.CanvasTexture(bump), 1, 3),
    normalMap: createNormalMapFromCanvas(bump, 2.2, 1, 3),
  };
  return cachedBarkTextures;
}

// -------------------------------------------------------------
// 7. Golden-Hour Tropical Jungle Sky Dome Texture
// -------------------------------------------------------------
let cachedSkyTex: THREE.CanvasTexture | null = null;
export function getJungleSkyTexture(): THREE.CanvasTexture {
  if (cachedSkyTex) return cachedSkyTex;

  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Rich atmospheric gradient: deep tropical twilight zenith -> teal sky -> golden sun horizon -> lush canopy mist
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, '#0c2334');
  grad.addColorStop(0.28, '#1b4f5c');
  grad.addColorStop(0.46, '#48887b');
  grad.addColorStop(0.54, '#e6a85c');
  grad.addColorStop(0.62, '#c97b42');
  grad.addColorStop(0.7, '#22412c');
  grad.addColorStop(1.0, '#0f2014');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Glowing golden sun ahead on the horizon
  const sunX = w * 0.25;
  const sunY = h * 0.51;
  const sunGlow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 175);
  sunGlow.addColorStop(0, 'rgba(255, 250, 224, 1.0)');
  sunGlow.addColorStop(0.18, 'rgba(255, 220, 145, 0.85)');
  sunGlow.addColorStop(0.5, 'rgba(245, 165, 76, 0.32)');
  sunGlow.addColorStop(1, 'rgba(245, 165, 76, 0.0)');
  ctx.fillStyle = sunGlow;
  ctx.fillRect(0, 0, w, h);

  // Soft sunlit tropical clouds
  const rand = seededRand(90210);
  for (let c = 0; c < 36; c++) {
    const cx = rand() * w;
    const cy = h * (0.18 + rand() * 0.28);
    const rw = 55 + rand() * 110;
    const rh = 10 + rand() * 18;
    const cGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, rw);
    cGrad.addColorStop(0, 'rgba(255, 232, 195, 0.34)');
    cGrad.addColorStop(1, 'rgba(255, 232, 195, 0)');
    ctx.fillStyle = cGrad;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rw, rh, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Distant misty volcanic jungle mountain silhouette ring along horizon
  ctx.fillStyle = '#1b3827';
  ctx.beginPath();
  ctx.moveTo(0, h * 0.66);
  for (let x = 0; x <= w; x += 16) {
    const peak =
      Math.sin(x * 0.014) * 24 +
      Math.sin(x * 0.037 + 1.2) * 14 +
      Math.cos(x * 0.008) * 18;
    ctx.lineTo(x, h * 0.6 - Math.abs(peak));
  }
  ctx.lineTo(w, h * 0.72);
  ctx.lineTo(0, h * 0.72);
  ctx.closePath();
  ctx.fill();

  cachedSkyTex = new THREE.CanvasTexture(canvas);
  cachedSkyTex.colorSpace = THREE.SRGBColorSpace;
  cachedSkyTex.mapping = THREE.EquirectangularReflectionMapping;
  cachedSkyTex.needsUpdate = true;
  return cachedSkyTex;
}

// -------------------------------------------------------------
// 8. Soft Radial Glow Particle Texture (Fireflies, Dust, Sparks)
// -------------------------------------------------------------
let cachedParticleTex: THREE.CanvasTexture | null = null;
export function getSoftParticleTexture(): THREE.CanvasTexture {
  if (cachedParticleTex) return cachedParticleTex;

  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.35, 'rgba(255, 240, 195, 0.75)');
  grad.addColorStop(1, 'rgba(255, 220, 130, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  cachedParticleTex = new THREE.CanvasTexture(canvas);
  cachedParticleTex.colorSpace = THREE.SRGBColorSpace;
  cachedParticleTex.needsUpdate = true;
  return cachedParticleTex;
}

// -------------------------------------------------------------
// 9. Coastal Beach Sand PBR Set (Warm Rippled Sand + Shells)
// -------------------------------------------------------------
let cachedSandTextures: PBRTextureSet | null = null;
export function getSandTextures(): PBRTextureSet {
  if (cachedSandTextures) return cachedSandTextures;

  const size = 512;
  const albedo = document.createElement('canvas');
  const bump = document.createElement('canvas');
  const rough = document.createElement('canvas');
  albedo.width = bump.width = rough.width = size;
  albedo.height = bump.height = rough.height = size;

  const aCtx = albedo.getContext('2d')!;
  const bCtx = bump.getContext('2d')!;
  const rCtx = rough.getContext('2d')!;
  const rand = seededRand(41203);

  aCtx.fillStyle = '#e7cf9e';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#d4d4d4';
  rCtx.fillRect(0, 0, size, size);

  // Subtle wind-sculpted sand ripples
  for (let y = 0; y < size; y += 2) {
    const wave = Math.sin((y / size) * Math.PI * 16) * 0.5 + 0.5;
    const shade = Math.floor(wave * 18);
    aCtx.fillStyle = `rgba(${210 + shade}, ${182 + shade}, ${126 + shade}, 0.32)`;
    aCtx.fillRect(0, y, size, 2);

    const bVal = Math.floor(105 + wave * 65);
    bCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
    bCtx.fillRect(0, y, size, 2);
  }

  // Fine mineral sand grains & crushed shells
  for (let i = 0; i < 4500; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const s = 1 + rand() * 2;
    const pick = rand();
    if (pick > 0.85) {
      aCtx.fillStyle = 'rgba(255, 250, 238, 0.55)'; // quartz sparkle
      rCtx.fillStyle = '#707070';
    } else if (pick > 0.45) {
      aCtx.fillStyle = 'rgba(186, 152, 98, 0.38)';
      rCtx.fillStyle = '#e2e2e2';
    } else {
      aCtx.fillStyle = 'rgba(226, 200, 148, 0.35)';
      rCtx.fillStyle = '#cccccc';
    }
    aCtx.fillRect(x, y, s, s);
    rCtx.fillRect(x, y, s, s);
    bCtx.fillStyle = pick > 0.5 ? 'rgba(255,255,255,0.22)' : 'rgba(0,0,0,0.22)';
    bCtx.fillRect(x, y, s, s);
  }

  cachedSandTextures = {
    map: configureColorTex(new THREE.CanvasTexture(albedo), 10, 10),
    bumpMap: configureDataTex(new THREE.CanvasTexture(bump), 10, 10),
    roughnessMap: configureDataTex(new THREE.CanvasTexture(rough), 10, 10),
    normalMap: createNormalMapFromCanvas(bump, 1.5, 10, 10),
  };
  return cachedSandTextures;
}

// -------------------------------------------------------------
// 10. Lush Meadow Grass & Forest Floor PBR Set
// -------------------------------------------------------------
let cachedGrassTextures: PBRTextureSet | null = null;
export function getGrassTerrainTextures(): PBRTextureSet {
  if (cachedGrassTextures) return cachedGrassTextures;

  const size = 512;
  const albedo = document.createElement('canvas');
  const bump = document.createElement('canvas');
  const rough = document.createElement('canvas');
  albedo.width = bump.width = rough.width = size;
  albedo.height = bump.height = rough.height = size;

  const aCtx = albedo.getContext('2d')!;
  const bCtx = bump.getContext('2d')!;
  const rCtx = rough.getContext('2d')!;
  const rand = seededRand(61829);

  aCtx.fillStyle = '#3c7333';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#707070';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#d8d8d8';
  rCtx.fillRect(0, 0, size, size);

  // Soft natural biome mottling (sunlit clover & mossy patches)
  for (let i = 0; i < 140; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 18 + rand() * 54;
    aCtx.fillStyle = rand() > 0.45 ? 'rgba(84, 146, 56, 0.25)' : 'rgba(38, 86, 36, 0.28)';
    aCtx.beginPath();
    aCtx.arc(x, y, r, 0, Math.PI * 2);
    aCtx.fill();
  }

  // Dense fine grass blade strokes
  for (let i = 0; i < 4200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const h = 4 + rand() * 10;
    const dx = (rand() - 0.5) * 4;
    const g = 92 + Math.floor(rand() * 75);
    const rCol = 42 + Math.floor(rand() * 44);
    const bCol = 28 + Math.floor(rand() * 26);
    aCtx.strokeStyle = `rgba(${rCol},${g},${bCol},0.72)`;
    aCtx.lineWidth = 1.2;
    aCtx.beginPath();
    aCtx.moveTo(x, y);
    aCtx.lineTo(x + dx, y - h);
    aCtx.stroke();

    const bv = 95 + Math.floor(rand() * 115);
    bCtx.strokeStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.lineWidth = 1.2;
    bCtx.beginPath();
    bCtx.moveTo(x, y);
    bCtx.lineTo(x + dx, y - h);
    bCtx.stroke();
  }

  cachedGrassTextures = {
    map: configureColorTex(new THREE.CanvasTexture(albedo), 14, 14),
    bumpMap: configureDataTex(new THREE.CanvasTexture(bump), 14, 14),
    roughnessMap: configureDataTex(new THREE.CanvasTexture(rough), 14, 14),
    normalMap: createNormalMapFromCanvas(bump, 1.6, 14, 14),
  };
  return cachedGrassTextures;
}

// -------------------------------------------------------------
// 11. Weathered Bridge Timber Planks PBR Set
// -------------------------------------------------------------
let cachedWoodPlankTextures: PBRTextureSet | null = null;
export function getWoodPlankTextures(): PBRTextureSet {
  if (cachedWoodPlankTextures) return cachedWoodPlankTextures;

  const size = 512;
  const albedo = document.createElement('canvas');
  const bump = document.createElement('canvas');
  const rough = document.createElement('canvas');
  albedo.width = bump.width = rough.width = size;
  albedo.height = bump.height = rough.height = size;

  const aCtx = albedo.getContext('2d')!;
  const bCtx = bump.getContext('2d')!;
  const rCtx = rough.getContext('2d')!;
  const rand = seededRand(29411);

  aCtx.fillStyle = '#2d1c10';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#181818';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#e0e0e0';
  rCtx.fillRect(0, 0, size, size);

  const plankCount = 8;
  const plankH = size / plankCount;

  for (let p = 0; p < plankCount; p++) {
    const y = p * plankH + 3;
    const h = plankH - 6;
    const tone = 112 + Math.floor(rand() * 34);
    const grad = aCtx.createLinearGradient(0, y, 0, y + h);
    grad.addColorStop(0, `rgb(${tone + 20}, ${Math.floor(tone * 0.72)}, ${Math.floor(tone * 0.44)})`);
    grad.addColorStop(0.5, `rgb(${tone + 8}, ${Math.floor(tone * 0.64)}, ${Math.floor(tone * 0.37)})`);
    grad.addColorStop(1, `rgb(${tone - 12}, ${Math.floor(tone * 0.54)}, ${Math.floor(tone * 0.3)})`);
    aCtx.fillStyle = grad;
    aCtx.fillRect(0, y, size, h);

    bCtx.fillStyle = '#bcbcbc';
    bCtx.fillRect(0, y, size, h);

    const rv = 155 + Math.floor(rand() * 50);
    rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rCtx.fillRect(0, y, size, h);

    // Fine woodgrain streaks
    for (let g = 0; g < 38; g++) {
      const gy = y + 3 + rand() * (h - 6);
      aCtx.strokeStyle = rand() > 0.5 ? 'rgba(42, 22, 10, 0.25)' : 'rgba(218, 174, 122, 0.16)';
      aCtx.lineWidth = 1 + rand() * 1.6;
      aCtx.beginPath();
      aCtx.moveTo(0, gy);
      aCtx.bezierCurveTo(size * 0.33, gy + (rand() - 0.5) * 6, size * 0.66, gy + (rand() - 0.5) * 6, size, gy);
      aCtx.stroke();

      bCtx.strokeStyle = rand() > 0.5 ? '#888888' : '#dcdcdc';
      bCtx.beginPath();
      bCtx.moveTo(0, gy);
      bCtx.lineTo(size, gy);
      bCtx.stroke();
    }

    // Iron bolt heads near plank edges
    for (const bx of [26, size - 26]) {
      aCtx.fillStyle = '#2d3138';
      aCtx.beginPath();
      aCtx.arc(bx, y + h * 0.5, 5, 0, Math.PI * 2);
      aCtx.fill();
      bCtx.fillStyle = '#f4f4f4';
      bCtx.beginPath();
      bCtx.arc(bx, y + h * 0.5, 5, 0, Math.PI * 2);
      bCtx.fill();
    }
  }

  cachedWoodPlankTextures = {
    map: configureColorTex(new THREE.CanvasTexture(albedo), 1, 4),
    bumpMap: configureDataTex(new THREE.CanvasTexture(bump), 1, 4),
    roughnessMap: configureDataTex(new THREE.CanvasTexture(rough), 1, 4),
    normalMap: createNormalMapFromCanvas(bump, 2.0, 1, 4),
  };
  return cachedWoodPlankTextures;
}

// -------------------------------------------------------------
// 12. Animated Ocean & River Water Ripple Bump Texture
// -------------------------------------------------------------
let cachedWaterBumpTex: THREE.CanvasTexture | null = null;
export function getWaterBumpTexture(): THREE.CanvasTexture {
  if (cachedWaterBumpTex) return cachedWaterBumpTex;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const imgData = ctx.createImageData(size, size);
  const data = imgData.data;

  // Seamless periodic multi-frequency ocean wave interference pattern
  const twoPi = Math.PI * 2;
  for (let y = 0; y < size; y++) {
    const v = (y / size) * twoPi;
    for (let x = 0; x < size; x++) {
      const u = (x / size) * twoPi;
      const w1 = Math.sin(u * 3 + v * 2);
      const w2 = Math.cos(u * 5 - v * 4 + 0.8);
      const w3 = Math.sin(u * 2 + v * 7 - 1.2) * 0.6;
      const w4 = Math.cos(u * 9 + v * 6) * 0.35;
      const val = Math.max(0, Math.min(255, Math.floor(128 + (w1 + w2 + w3 + w4) * 42)));
      const idx = (y * size + x) * 4;
      data[idx] = val;
      data[idx + 1] = val;
      data[idx + 2] = val;
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(imgData, 0, 0);

  cachedWaterBumpTex = configureDataTex(new THREE.CanvasTexture(canvas), 18, 18);
  return cachedWaterBumpTex;
}

// -------------------------------------------------------------
// 13. Rugged Mountain Cliff Rock PBR Set
// -------------------------------------------------------------
let cachedRockTextures: PBRTextureSet | null = null;
export function getRockTextures(): PBRTextureSet {
  if (cachedRockTextures) return cachedRockTextures;

  const size = 256;
  const albedo = document.createElement('canvas');
  const bump = document.createElement('canvas');
  const rough = document.createElement('canvas');
  albedo.width = bump.width = rough.width = size;
  albedo.height = bump.height = rough.height = size;

  const aCtx = albedo.getContext('2d')!;
  const bCtx = bump.getContext('2d')!;
  const rCtx = rough.getContext('2d')!;
  const rand = seededRand(72913);

  aCtx.fillStyle = '#5c5f63';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#7c7c7c';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#e0e0e0';
  rCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 360; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 12 + rand() * 44;
    const h = 6 + rand() * 20;
    const lum = 68 + Math.floor(rand() * 58);
    aCtx.fillStyle = `rgb(${lum + 4}, ${lum + 2}, ${lum - 3})`;
    aCtx.fillRect(x, y, w, h);

    const bv = 55 + Math.floor(rand() * 145);
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.fillRect(x, y, w, h);
  }

  cachedRockTextures = {
    map: configureColorTex(new THREE.CanvasTexture(albedo), 3, 3),
    bumpMap: configureDataTex(new THREE.CanvasTexture(bump), 3, 3),
    roughnessMap: configureDataTex(new THREE.CanvasTexture(rough), 3, 3),
    normalMap: createNormalMapFromCanvas(bump, 2.6, 3, 3),
  };
  return cachedRockTextures;
}

// -------------------------------------------------------------
// 14. Coastal Village Building Plaster & Terracotta Roof Tiles
// -------------------------------------------------------------
let cachedPlasterTex: THREE.CanvasTexture | null = null;
export function getBuildingPlasterTexture(): THREE.CanvasTexture {
  if (cachedPlasterTex) return cachedPlasterTex;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRand(51392);

  ctx.fillStyle = '#efe5d1';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 1200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 1 + rand() * 4;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(210, 195, 168, 0.28)' : 'rgba(255, 250, 240, 0.25)';
    ctx.fillRect(x, y, r, r);
  }

  // Timber frame beams
  ctx.fillStyle = '#4a2f1d';
  ctx.fillRect(0, 0, size, 16);
  ctx.fillRect(0, size - 18, size, 18);
  ctx.fillRect(0, 0, 14, size);
  ctx.fillRect(size - 14, 0, 14, size);
  ctx.fillRect(size * 0.5 - 6, 0, 12, size);

  cachedPlasterTex = configureColorTex(new THREE.CanvasTexture(canvas), 1, 1);
  return cachedPlasterTex;
}

let cachedRoofTex: THREE.CanvasTexture | null = null;
export function getRoofTileTexture(): THREE.CanvasTexture {
  if (cachedRoofTex) return cachedRoofTex;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRand(61907);

  ctx.fillStyle = '#7c2d12';
  ctx.fillRect(0, 0, size, size);

  const rows = 8;
  const cols = 8;
  const rw = size / cols;
  const rh = size / rows;
  for (let r = 0; r < rows; r++) {
    const off = r % 2 === 0 ? 0 : rw * 0.5;
    for (let c = -1; c <= cols; c++) {
      const shade = 148 + Math.floor(rand() * 38);
      ctx.fillStyle = `rgb(${shade}, ${Math.floor(shade * 0.38)}, ${Math.floor(shade * 0.22)})`;
      ctx.beginPath();
      ctx.arc(c * rw + off + rw * 0.5, r * rh + rh * 0.55, rw * 0.52, 0, Math.PI);
      ctx.fillRect(c * rw + off + 1, r * rh, rw - 2, rh * 0.65);
      ctx.fill();
    }
  }

  cachedRoofTex = configureColorTex(new THREE.CanvasTexture(canvas), 2, 2);
  return cachedRoofTex;
}

// -------------------------------------------------------------
// 15. Soft Volumetric Cloud Puff Texture
// -------------------------------------------------------------
let cachedCloudTex: THREE.CanvasTexture | null = null;
export function getCloudTexture(): THREE.CanvasTexture {
  if (cachedCloudTex) return cachedCloudTex;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 122);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
  grad.addColorStop(0.45, 'rgba(244, 249, 255, 0.72)');
  grad.addColorStop(0.78, 'rgba(224, 238, 252, 0.22)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  cachedCloudTex = new THREE.CanvasTexture(canvas);
  cachedCloudTex.colorSpace = THREE.SRGBColorSpace;
  cachedCloudTex.needsUpdate = true;
  return cachedCloudTex;
}

// -------------------------------------------------------------
// Yellow Brick Road Texture (emerald-bordered golden staggered bricks)
// -------------------------------------------------------------
let cachedYellowBrickTex: THREE.CanvasTexture | null = null;
export function getYellowBrickTexture(): THREE.CanvasTexture {
  if (cachedYellowBrickTex) return cachedYellowBrickTex;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRand(88123);

  ctx.fillStyle = '#5c4b14';
  ctx.fillRect(0, 0, size, size);

  const rows = 8;
  const cols = 4;
  const rh = size / rows;
  const cw = size / cols;
  const gap = 3;

  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (cw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * cw + off + gap * 0.5;
      const y = r * rh + gap * 0.5;
      const w = cw - gap;
      const h = rh - gap;
      const lum = Math.floor(rand() * 30);
      const grad = ctx.createLinearGradient(x, y, x + w, y + h);
      grad.addColorStop(0, `rgb(255, ${222 + Math.floor(lum * 0.7)}, ${48 + lum})`);
      grad.addColorStop(1, `rgb(${215 + Math.floor(lum * 0.6)}, ${170 + lum}, ${20 + Math.floor(lum * 0.5)})`);
      ctx.fillStyle = grad;
      ctx.fillRect(x, y, w, h);
    }
  }

  cachedYellowBrickTex = configureColorTex(new THREE.CanvasTexture(canvas), 2, 4);
  return cachedYellowBrickTex;
}

// -------------------------------------------------------------
// Sunlit Jungle Dirt Trail Texture (worn tracks + warm pebbles)
// -------------------------------------------------------------
let cachedSunlitDirtTex: THREE.CanvasTexture | null = null;
export function getSunlitDirtTexture(): THREE.CanvasTexture {
  if (cachedSunlitDirtTex) return cachedSunlitDirtTex;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRand(54321);

  const grad = ctx.createLinearGradient(0, 0, size, 0);
  grad.addColorStop(0, '#9c834c');
  grad.addColorStop(0.2, '#c8a96e');
  grad.addColorStop(0.5, '#d6ba80');
  grad.addColorStop(0.8, '#c5a468');
  grad.addColorStop(1, '#987e46');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = 'rgba(130, 102, 54, 0.22)';
  ctx.fillRect(size * 0.22, 0, size * 0.09, size);
  ctx.fillRect(size * 0.69, 0, size * 0.09, size);

  for (let i = 0; i < 420; i++) {
    const px = rand() * size;
    const py = rand() * size;
    const pr = 1 + rand() * 2.8;
    ctx.fillStyle = rand() > 0.45 ? 'rgba(245, 224, 170, 0.35)' : 'rgba(110, 84, 42, 0.28)';
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();
  }

  cachedSunlitDirtTex = configureColorTex(new THREE.CanvasTexture(canvas), 1, 3);
  return cachedSunlitDirtTex;
}


