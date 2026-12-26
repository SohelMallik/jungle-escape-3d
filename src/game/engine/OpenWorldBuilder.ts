/**
 * OpenWorldBuilder - Realistic 3D Open-World Island & Valley Environment
 * Features continuous heightmap terrain (beaches, green hills, mountains, river, lake),
 * animated reflective ocean & shoreline waves, physically walkable bridges & piers,
 * coastal village buildings, swaying forests & grass, solid collision volumes,
 * climbable stone stairs/crates, collectible coins, and interactive landmarks.
 */
import * as THREE from 'three';
import {
  getBarkTextures,
  getBuildingPlasterTexture,
  getGrassTerrainTextures,
  getRoadTextures,
  getRockTextures,
  getRoofTileTexture,
  getSandTextures,
  getWallTextures,
  getWaterBumpTexture,
  getWoodPlankTextures,
} from './RealisticTextures';
import { buildCoin, CoinInstance } from './ProceduralAssets';
import {
  applyExpandedRegionColor,
  applyExpandedRegionHeights,
  buildExpandedRegions,
  getExpandedLocationName,
} from './OpenWorldRegions';

export type SurfaceType = 'ROAD' | 'BRIDGE' | 'BEACH' | 'GRASS' | 'STONE' | 'WATER';

export interface WalkableDeck {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  surfaceType: SurfaceType;
  heightAt: (x: number, z: number) => number;
}

export interface SolidCollider {
  type: 'CYLINDER' | 'BOX';
  x: number;
  z: number;
  radius?: number;
  halfW?: number;
  halfD?: number;
  minY: number;
  maxY: number;
}

export interface WorldInteractable {
  id: string;
  title: string;
  promptLabel: string;
  x: number;
  y: number;
  z: number;
  radius: number;
  completed: boolean;
  rewardCoins: number;
  feedbackText: string;
  onActivate: () => void;
}

export interface SurfaceSample {
  groundY: number;
  surfaceType: SurfaceType;
  isBlockedDeepWater: boolean;
}

export interface OpenWorldAnimateInfo {
  isNight: boolean;
  sunColor: THREE.Color;
  skyZenith: THREE.Color;
  skyHorizon: THREE.Color;
  sunDir: THREE.Vector3;
  windStrength: number;
  rainIntensity: number;
}

export interface OpenWorldInstance {
  group: THREE.Group;
  spawnPoint: THREE.Vector3;
  coins: CoinInstance[];
  interactables: WorldInteractable[];
  sampleSurface: (x: number, z: number, currentY: number) => SurfaceSample;
  resolveCollision: (x: number, z: number, y: number, playerRadius: number) => { x: number; z: number; hit: boolean };
  getLocationName: (x: number, z: number, surfaceType: SurfaceType) => string;
  animate: (time: number, dt: number, info: OpenWorldAnimateInfo) => void;
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Analytical island terrain height function (y = 0.0 is sea level).
 * Guarantees 100% agreement between rendered terrain geometry and character physics!
 */
export function getTerrainHeight(x: number, z: number): number {
  // 1. Main Island radial landmass footprint
  // Stretched slightly east-west; smooth sandy beach on the south (+Z)
  const islandDist = Math.hypot(x * 0.92, (z + 6) * 1.02);
  let h = 2.6 * (1 - smoothstep(42, 74, islandDist)) - 2.2 * smoothstep(52, 86, islandDist);

  // 2. Lighthouse Sanctuary Island across the South-East Lagoon Cove (center: 54, 34)
  const covIslandDist = Math.hypot(x - 54, z - 34);
  const covIslandH = 3.1 * (1 - smoothstep(10, 21, covIslandDist));
  h = Math.max(h, covIslandH - 1.4);
  if (covIslandDist < 17) {
    h = Math.max(h, 2.2 * (1 - smoothstep(8, 16.5, covIslandDist)));
  }

  // 3. Gentle rolling coastal hills & natural micro-undulation
  const rolling =
    Math.sin(x * 0.045) * Math.cos(z * 0.045) * 1.35 +
    Math.sin(x * 0.11 + z * 0.09) * 0.35;
  const landMask = smoothstep(-0.2, 1.8, h);
  h += rolling * landMask;

  // 4. Majestic Northern & North-Western Mountain Range (peaks rising up to ~17m)
  const mtnNorthWest = Math.hypot(x + 34, z + 42);
  h += 15.5 * Math.exp(-(mtnNorthWest * mtnNorthWest) / 460);

  const mtnNorth = Math.hypot(x - 8, z + 52);
  h += 13.5 * Math.exp(-(mtnNorth * mtnNorth) / 380);

  const mtnNorthEast = Math.hypot(x - 42, z + 38);
  h += 11.2 * Math.exp(-(mtnNorthEast * mtnNorthEast) / 410);

  // Walkable foothill ridge west of village
  const westHill = Math.hypot(x + 28, z + 12);
  h += 4.2 * Math.exp(-(westHill * westHill) / 280);

  // 5. Carve Winding River Channel (flows from North Mountains through x≈19, z=0 down to South-East Sea)
  const riverCenterX = 19.0 + Math.sin(z * 0.065) * 5.2;
  const distToRiver = Math.abs(x - riverCenterX);
  if (z > -38 && z < 45) {
    const riverCarve = 1.0 - smoothstep(3.2, 8.2, distToRiver);
    h = THREE.MathUtils.lerp(h, -1.35, riverCarve);
  }

  // 6. Carve Coastal Lagoon Cove separating Beach from Lighthouse Island (centered x=29.5, z=34)
  const coveDist = Math.hypot((x - 29.5) * 0.95, (z - 34) * 1.15);
  const coveCarve = 1.0 - smoothstep(5.4, 11.0, coveDist);
  h = THREE.MathUtils.lerp(h, -1.55, coveCarve);

  // 7. Carve Tranquil Inland Lake in the West Meadow (center: -32, 12)
  const lakeDist = Math.hypot((x + 32) * 0.9, (z - 12) * 1.15);
  const lakeCarve = 1.0 - smoothstep(7.5, 13.5, lakeDist);
  h = THREE.MathUtils.lerp(h, -1.25, lakeCarve);

  // 8. Flatten Central Village Plaza & Roads gently so buildings and pathways sit cleanly
  const villageDist = Math.hypot(x, z);
  const villageFlat = 1.0 - smoothstep(9.0, 18.0, villageDist);
  h = THREE.MathUtils.lerp(h, 2.25, villageFlat);

  // Flatten Temple Terrace clearing to the North (0, -22)
  const templeDist = Math.hypot(x, z + 22);
  const templeFlat = 1.0 - smoothstep(7.5, 13.5, templeDist);
  h = THREE.MathUtils.lerp(h, 2.4, templeFlat);

  // Gentle smooth Southern Sandy Beach slope from z=20 down into the ocean at z=46
  if (x > -24 && x < 16 && z > 16 && z < 56) {
    const beachFactorX = 1.0 - smoothstep(13, 21, Math.abs(x + 4));
    const beachSlopeY = 2.2 - smoothstep(16, 48, z) * 3.1;
    h = THREE.MathUtils.lerp(h, beachSlopeY, beachFactorX * 0.82);
  }

  // Blend 4 interconnected outer regions seamlessly into the world heightmap
  h = applyExpandedRegionHeights(x, z, h);

  return h;
}

export function buildOpenWorld(isSoftwareGl: boolean): OpenWorldInstance {
  const group = new THREE.Group();
  group.name = 'open_world_island';

  const decks: WalkableDeck[] = [];
  const colliders: SolidCollider[] = [];
  const interactables: WorldInteractable[] = [];
  const coins: CoinInstance[] = [];
  const swayingWindObjects: Array<{ obj: THREE.Object3D; phase: number; amp: number; baseRotZ: number }> = [];
  const nightWindowMats: THREE.MeshStandardMaterial[] = [];
  const animatedFires: Array<{ inner: THREE.Mesh; outer: THREE.Mesh; light?: THREE.PointLight; active: () => boolean; phase: number }> = [];

  const rand = seededRand(202612);

  // Shared PBR Textures & Materials
  const grassTex = getGrassTerrainTextures();
  const sandTex = getSandTextures();
  const roadTex = getRoadTextures();
  const wallTex = getWallTextures();
  const woodTex = getWoodPlankTextures();
  const barkTex = getBarkTextures();
  const rockTex = getRockTextures();
  const waterBump = getWaterBumpTexture();
  const plasterTex = getBuildingPlasterTexture();
  const roofTex = getRoofTileTexture();

  // -------------------------------------------------------------
  // 1. High-Detail Vertex-Colored Open-World Island Terrain Mesh
  // -------------------------------------------------------------
  const terrainSize = 360;
  const terrainSegs = isSoftwareGl ? 76 : 112;
  const terrainGeo = new THREE.PlaneGeometry(terrainSize, terrainSize, terrainSegs, terrainSegs);
  terrainGeo.rotateX(-Math.PI / 2);

  const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(posAttr.count * 3);

  const colDeepBed = new THREE.Color('#2d4a47');
  const colWetSand = new THREE.Color('#c9ab74');
  const colBeachSand = new THREE.Color('#eed8a4');
  const colLushGrass = new THREE.Color('#4d8c3e');
  const colForestMoss = new THREE.Color('#2f642c');
  const colMtnRock = new THREE.Color('#6b7075');
  const colAlpineSnow = new THREE.Color('#dce6f0');
  const colTmp = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vz = posAttr.getZ(i);
    const vy = getTerrainHeight(vx, vz);
    posAttr.setY(i, vy);

    // Estimate local slope for realistic rock cliffs vs grassy meadows
    const hx = getTerrainHeight(vx + 1.1, vz);
    const hz = getTerrainHeight(vx, vz + 1.1);
    const slope = Math.hypot(hx - vy, hz - vy);

    if (vy < -0.25) {
      colTmp.copy(colDeepBed).lerp(colWetSand, smoothstep(-1.4, -0.15, vy));
    } else if (vy < 0.85 || (vz > 24 && vy < 1.85 && vx > -28 && vx < 24)) {
      colTmp.copy(colWetSand).lerp(colBeachSand, smoothstep(-0.1, 0.85, vy));
    } else if (vy > 11.5) {
      colTmp.copy(colMtnRock).lerp(colAlpineSnow, smoothstep(11.5, 15.8, vy));
    } else if (slope > 0.68 || vy > 7.6) {
      colTmp.copy(colLushGrass).lerp(colMtnRock, smoothstep(0.45, 0.95, slope + (vy - 6.8) * 0.12));
    } else {
      // Blend sunlit meadow grass with deeper forest floor to the east
      const forestMix = smoothstep(22, 42, vx) * (1 - smoothstep(18, 32, vz));
      colTmp.copy(colLushGrass).lerp(colForestMoss, forestMix * 0.72);
      // Warm sandy transition near beach edges
      const beachEdge = 1 - smoothstep(0.65, 1.75, vy);
      colTmp.lerp(colBeachSand, beachEdge * 0.75);
    }

    // Blend vertex colors for all expanded interconnected regions (snow, canyon, redwood, harbor, ballast)
    applyExpandedRegionColor(vx, vz, vy, colTmp);

    colors[i * 3] = colTmp.r;
    colors[i * 3 + 1] = colTmp.g;
    colors[i * 3 + 2] = colTmp.b;
  }

  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: grassTex.map,
    bumpMap: grassTex.bumpMap,
    bumpScale: 0.14,
    roughnessMap: grassTex.roughnessMap,
    roughness: 0.92,
    metalness: 0.02,
  });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  // Extra crisp coastal sand beach patch with dedicated wind-rippled sand PBR material
  const beachPatchGeo = new THREE.PlaneGeometry(42, 26, 28, 20);
  beachPatchGeo.rotateX(-Math.PI / 2);
  const bpPos = beachPatchGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < bpPos.count; i++) {
    const bx = bpPos.getX(i) - 3;
    const bz = bpPos.getZ(i) + 33;
    bpPos.setY(i, getTerrainHeight(bx, bz) + 0.075);
  }
  beachPatchGeo.computeVertexNormals();
  const beachMat = new THREE.MeshStandardMaterial({
    map: sandTex.map,
    normalMap: sandTex.normalMap ?? null,
    normalScale: new THREE.Vector2(1.1, 1.1),
    roughnessMap: sandTex.roughnessMap,
    roughness: 0.86,
    metalness: 0.04,
    envMapIntensity: 1.05,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const beachPatch = new THREE.Mesh(beachPatchGeo, beachMat);
  beachPatch.position.set(-3, 0, 33);
  beachPatch.receiveShadow = true;
  group.add(beachPatch);

  // -------------------------------------------------------------
  // 2. Animated Realistic Ocean, River & Lake Water + Shoreline Surf Waves
  // -------------------------------------------------------------
  const waterGeo = new THREE.PlaneGeometry(620, 620, isSoftwareGl ? 24 : 44, isSoftwareGl ? 24 : 44);
  waterGeo.rotateX(-Math.PI / 2);

  const waterUniforms = {
    uWaterTime: { value: 0 },
    uSwellAmp: { value: 1.0 },
    uSkyZenith: { value: new THREE.Color('#1363c6') },
    uSkyHorizon: { value: new THREE.Color('#b6e3ff') },
    uSunDir: { value: new THREE.Vector3(0.4, 0.8, 0.4).normalize() },
    uSunColor: { value: new THREE.Color('#fff9e6') },
  };

  // MeshPhysicalMaterial keeps Fresnel sky reflection, sun glitter, clearcoat sheen & animated swell waves
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#0c7b93'),
    emissive: new THREE.Color('#04293a'),
    emissiveIntensity: 0.25,
    bumpMap: waterBump,
    bumpScale: 0.3,
    roughness: 0.08,
    metalness: 0.24,
    clearcoat: 0.88,
    clearcoatRoughness: 0.06,
    ior: 1.333,
    reflectivity: 0.95,
    envMapIntensity: 1.5,
    transparent: true,
    opacity: 0.88,
  });

  waterMat.onBeforeCompile = (shader) => {
    shader.uniforms.uWaterTime = waterUniforms.uWaterTime;
    shader.uniforms.uSwellAmp = waterUniforms.uSwellAmp;
    shader.uniforms.uSkyZenith = waterUniforms.uSkyZenith;
    shader.uniforms.uSkyHorizon = waterUniforms.uSkyHorizon;
    shader.uniforms.uSunDir = waterUniforms.uSunDir;
    shader.uniforms.uSunColor = waterUniforms.uSunColor;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uWaterTime;
        uniform float uSwellAmp;
        varying vec3 vWaterWorldPos;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float swellWave = (sin(transformed.x * 0.14 + uWaterTime * 1.65) * 0.12 + cos(transformed.z * 0.18 - uWaterTime * 1.35) * 0.1) * uSwellAmp;
        transformed.y += swellWave;`
      )
      .replace(
        '#include <project_vertex>',
        `vec4 waterWorldPos = modelMatrix * vec4(transformed, 1.0);
        vWaterWorldPos = waterWorldPos.xyz;
        #include <project_vertex>`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uWaterTime;
        uniform vec3 uSkyZenith;
        uniform vec3 uSkyHorizon;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        varying vec3 vWaterWorldPos;`
      )
      .replace(
        '#include <dithering_fragment>',
        `vec3 toWaterCam = normalize(cameraPosition - vWaterWorldPos);
        float wWave1 = sin(vWaterWorldPos.x * 0.65 + uWaterTime * 2.1) * cos(vWaterWorldPos.z * 0.58 - uWaterTime * 1.7);
        float wWave2 = cos(vWaterWorldPos.x * 1.35 - vWaterWorldPos.z * 1.15 + uWaterTime * 3.1);
        vec3 wPerturbNorm = normalize(vec3(wWave1 * 0.09 + wWave2 * 0.04, 1.0, wWave2 * 0.08 - wWave1 * 0.05));
        float waterFresnel = pow(1.0 - max(dot(wPerturbNorm, toWaterCam), 0.0), 3.2);
        vec3 wReflDir = reflect(-toWaterCam, wPerturbNorm);
        vec3 wSkyRefl = mix(uSkyHorizon, uSkyZenith, smoothstep(0.0, 0.72, max(wReflDir.y, 0.0)));
        vec3 wHalfVec = normalize(normalize(uSunDir) + toWaterCam);
        float wGlitter = pow(max(dot(wPerturbNorm, wHalfVec), 0.0), 96.0) * 1.45;
        gl_FragColor.rgb = mix(gl_FragColor.rgb, wSkyRefl, waterFresnel * 0.74);
        gl_FragColor.rgb += uSunColor * wGlitter;
        #include <dithering_fragment>`
      );
  };

  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.y = 0.0;
  waterMesh.receiveShadow = false;
  group.add(waterMesh);

  // Animated Coastal Shoreline Foam Waves lapping onto the Southern Sandy Beach
  const foamStrips: Array<{ mesh: THREE.Mesh; baseZ: number; phase: number }> = [];
  const foamMat = new THREE.MeshBasicMaterial({
    color: 0xe6f8ff,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  for (let f = 0; f < 3; f++) {
    const foamGeo = new THREE.PlaneGeometry(36, 1.5, 16, 1);
    foamGeo.rotateX(-Math.PI / 2);
    const fPos = foamGeo.attributes.position as THREE.BufferAttribute;
    for (let k = 0; k < fPos.count; k++) {
      const fx = fPos.getX(k);
      fPos.setZ(k, fPos.getZ(k) + Math.sin(fx * 0.22 + f) * 1.1);
    }
    const foamMesh = new THREE.Mesh(foamGeo, foamMat);
    const baseZ = 39.2 + f * 2.2;
    foamMesh.position.set(-3, 0.22, baseZ);
    group.add(foamMesh);
    foamStrips.push({ mesh: foamMesh, baseZ, phase: f * 2.1 });
  }

  // -------------------------------------------------------------
  // 3. Cobblestone Village Plaza, Roads & Walking Tracks
  // -------------------------------------------------------------
  const roadMat = new THREE.MeshStandardMaterial({
    map: roadTex.map,
    normalMap: roadTex.normalMap ?? null,
    normalScale: new THREE.Vector2(1.2, 1.2),
    roughnessMap: roadTex.roughnessMap,
    roughness: 0.82,
    metalness: 0.1,
    envMapIntensity: 1.2,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  const buildConformPath = (
    points: Array<[number, number]>,
    width: number,
    registerRoadDeck: boolean = true
  ) => {
    for (let i = 0; i < points.length - 1; i++) {
      const [x1, z1] = points[i];
      const [x2, z2] = points[i + 1];
      const dx = x2 - x1;
      const dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      const steps = Math.max(2, Math.ceil(len / 2.2));
      const angle = Math.atan2(dx, dz);

      for (let s = 0; s < steps; s++) {
        const t = (s + 0.5) / steps;
        const cx = x1 + dx * t;
        const cz = z1 + dz * t;
        const cy = getTerrainHeight(cx, cz);
        if (cy < 0.25) continue;

        const segLen = len / steps + 0.35;
        const slab = new THREE.Mesh(new THREE.BoxGeometry(width, 0.14, segLen), roadMat);
        slab.position.set(cx, cy + 0.05, cz);
        slab.rotation.y = angle;
        // Tilt gently along terrain slope
        const nextY = getTerrainHeight(cx + (dx / len) * 0.8, cz + (dz / len) * 0.8);
        const prevY = getTerrainHeight(cx - (dx / len) * 0.8, cz - (dz / len) * 0.8);
        slab.rotation.x = -Math.atan2(nextY - prevY, 1.6);
        slab.receiveShadow = true;
        group.add(slab);
      }

      if (registerRoadDeck) {
        const minX = Math.min(x1, x2) - width * 0.55;
        const maxX = Math.max(x1, x2) + width * 0.55;
        const minZ = Math.min(z1, z2) - width * 0.55;
        const maxZ = Math.max(z1, z2) + width * 0.55;
        decks.push({
          id: `road_${i}_${x1}_${z1}`,
          minX,
          maxX,
          minZ,
          maxZ,
          surfaceType: 'ROAD',
          heightAt: (rx, rz) => getTerrainHeight(rx, rz) + 0.08,
        });
      }
    }
  };

  // Central Village Roundabout Plaza
  const plazaDisc = new THREE.Mesh(new THREE.CylinderGeometry(8.2, 8.8, 0.22, 28), roadMat);
  plazaDisc.position.set(0, 2.24, 0);
  plazaDisc.receiveShadow = true;
  group.add(plazaDisc);
  decks.push({
    id: 'village_plaza',
    minX: -8.2,
    maxX: 8.2,
    minZ: -8.2,
    maxZ: 8.2,
    surfaceType: 'ROAD',
    heightAt: () => 2.35,
  });

  // Main Roads radiating from Central Plaza
  buildConformPath([[0, 6], [0, 16], [-1, 25]], 3.6); // South Road to Golden Beach
  buildConformPath([[6, 0], [11.5, 0]], 3.6); // East Road approach to Stone Bridge
  buildConformPath([[26.5, 0], [36, -4], [45, -13]], 3.2); // Forest Walking Track past River Bridge
  buildConformPath([[0, -7], [0, -16]], 3.6); // North Road to Ancient Temple Stairs
  buildConformPath([[-7, 0], [-16, 4], [-21, 10]], 3.0); // West Path to Inland Lake
  buildConformPath([[-6, -6], [-16, -15], [-24, -24]], 2.8); // Highland Mountain Trail
  buildConformPath([[6, 30], [17.5, 34]], 3.0); // Coastal Track to Suspension Bridge

  // -------------------------------------------------------------
  // 4. Physically Walkable Bridges & Ocean Harbor Pier!
  // -------------------------------------------------------------
  const stoneBridgeMat = new THREE.MeshStandardMaterial({
    map: wallTex.map,
    normalMap: wallTex.normalMap ?? null,
    normalScale: new THREE.Vector2(1.25, 1.25),
    roughness: 0.82,
    envMapIntensity: 1.15,
  });
  const woodBridgeMat = new THREE.MeshStandardMaterial({
    map: woodTex.map,
    normalMap: woodTex.normalMap ?? null,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughnessMap: woodTex.roughnessMap,
    roughness: 0.78,
    envMapIntensity: 1.15,
  });
  const ropeMat = new THREE.MeshStandardMaterial({ color: 0xa16207, roughness: 0.9 });
  const ironLanternMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.32,
    metalness: 0.88,
    envMapIntensity: 1.5,
  });
  const lanternGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.3,
    roughness: 0.2,
  });
  nightWindowMats.push(lanternGlowMat);

  // BRIDGE A: Grand Arched Stone River Bridge (x: 10.5 .. 27.5, z: -2.4 .. 2.4)
  const stoneBridgeMinX = 10.5;
  const stoneBridgeMaxX = 27.5;
  const stoneBridgeLen = stoneBridgeMaxX - stoneBridgeMinX;
  const stoneBridgeHeightAt = (x: number) => {
    const t = Math.max(0, Math.min(1, (x - stoneBridgeMinX) / stoneBridgeLen));
    return 2.15 + Math.sin(t * Math.PI) * 1.65;
  };

  const bridgeDeckSegs = 14;
  for (let i = 0; i < bridgeDeckSegs; i++) {
    const t0 = i / bridgeDeckSegs;
    const t1 = (i + 1) / bridgeDeckSegs;
    const cx = stoneBridgeMinX + (t0 + t1) * 0.5 * stoneBridgeLen;
    const y0 = stoneBridgeHeightAt(stoneBridgeMinX + t0 * stoneBridgeLen);
    const y1 = stoneBridgeHeightAt(stoneBridgeMinX + t1 * stoneBridgeLen);
    const cy = (y0 + y1) * 0.5;
    const segW = stoneBridgeLen / bridgeDeckSegs + 0.18;
    const pitch = Math.atan2(y1 - y0, stoneBridgeLen / bridgeDeckSegs);

    const deckSlab = new THREE.Mesh(new THREE.BoxGeometry(segW, 0.45, 4.8), roadMat);
    deckSlab.position.set(cx, cy - 0.22, 0);
    deckSlab.rotation.z = pitch;
    deckSlab.castShadow = true;
    deckSlab.receiveShadow = true;
    group.add(deckSlab);

    // Side stone parapets
    for (const side of [-1, 1]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(segW, 0.95, 0.42), stoneBridgeMat);
      wall.position.set(cx, cy + 0.45, side * 2.42);
      wall.rotation.z = pitch;
      wall.castShadow = true;
      wall.receiveShadow = true;
      group.add(wall);
    }
  }
  // Bridge stone arch support piers anchored into riverbed
  for (const px of [12.5, 19.0, 25.5]) {
    const pierH = stoneBridgeHeightAt(px) + 1.8;
    const pier = new THREE.Mesh(new THREE.BoxGeometry(1.4, pierH, 5.2), stoneBridgeMat);
    pier.position.set(px, pierH * 0.5 - 2.0, 0);
    pier.castShadow = true;
    group.add(pier);
  }
  // Bridge Lantern Posts at corners
  for (const lx of [11.2, 19.0, 26.8]) {
    for (const side of [-1, 1]) {
      const ly = stoneBridgeHeightAt(lx);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 1.9, 8), ironLanternMat);
      post.position.set(lx, ly + 1.1, side * 2.42);
      group.add(post);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 8), lanternGlowMat);
      bulb.position.set(lx, ly + 2.05, side * 2.42);
      group.add(bulb);
    }
  }
  decks.push({
    id: 'stone_river_bridge',
    minX: stoneBridgeMinX,
    maxX: stoneBridgeMaxX,
    minZ: -2.35,
    maxZ: 2.35,
    surfaceType: 'BRIDGE',
    heightAt: (x) => stoneBridgeHeightAt(x),
  });
  // Smooth stone approach ramps at both ends of Stone River Bridge
  const buildStoneRamp = (id: string, xStart: number, xEnd: number, yStart: number, yEnd: number) => {
    const cx = (xStart + xEnd) * 0.5;
    const len = Math.abs(xEnd - xStart);
    const cy = (yStart + yEnd) * 0.5;
    const rampMesh = new THREE.Mesh(new THREE.BoxGeometry(len + 0.4, 0.38, 4.6), roadMat);
    rampMesh.position.set(cx, cy - 0.16, 0);
    rampMesh.rotation.z = Math.atan2(yEnd - yStart, xEnd - xStart);
    rampMesh.receiveShadow = true;
    rampMesh.castShadow = true;
    group.add(rampMesh);
    decks.push({
      id,
      minX: Math.min(xStart, xEnd),
      maxX: Math.max(xStart, xEnd),
      minZ: -2.35,
      maxZ: 2.35,
      surfaceType: 'ROAD',
      heightAt: (x) => {
        const t = Math.max(0, Math.min(1, (x - xStart) / (xEnd - xStart)));
        return THREE.MathUtils.lerp(yStart, yEnd, t);
      },
    });
  };
  buildStoneRamp('stone_bridge_west_ramp', 7.8, stoneBridgeMinX + 0.2, getTerrainHeight(7.8, 0) + 0.08, 2.15);
  buildStoneRamp('stone_bridge_east_ramp', stoneBridgeMaxX - 0.2, 30.2, 2.15, getTerrainHeight(30.2, 0) + 0.08);

  // Solid side railings so player doesn't accidentally walk off the stone bridge sides
  colliders.push(
    { type: 'BOX', x: 19, z: -2.6, halfW: stoneBridgeLen * 0.5, halfD: 0.35, minY: 1.5, maxY: 6.0 },
    { type: 'BOX', x: 19, z: 2.6, halfW: stoneBridgeLen * 0.5, halfD: 0.35, minY: 1.5, maxY: 6.0 }
  );

  // BRIDGE B: Coastal Wooden Suspension Bridge to Lighthouse Island (x: 17 .. 42, z: 31.8 .. 36.2)
  const suspMinX = 17.0;
  const suspMaxX = 42.0;
  const suspLen = suspMaxX - suspMinX;
  const suspZ = 34.0;
  const suspHeightAt = (x: number) => {
    const t = Math.max(0, Math.min(1, (x - suspMinX) / suspLen));
    return 1.85 + Math.sin(t * Math.PI) * 1.15;
  };

  const plankCount = 22;
  for (let i = 0; i < plankCount; i++) {
    const t = (i + 0.5) / plankCount;
    const px = suspMinX + t * suspLen;
    const py = suspHeightAt(px);
    const plank = new THREE.Mesh(new THREE.BoxGeometry(suspLen / plankCount - 0.08, 0.16, 4.2), woodBridgeMat);
    plank.position.set(px, py - 0.08, suspZ);
    plank.receiveShadow = true;
    group.add(plank);

    if (i % 3 === 0 || i === plankCount - 1) {
      for (const side of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 1.45, 7), woodBridgeMat);
        post.position.set(px, py + 0.65, suspZ + side * 2.05);
        group.add(post);
      }
    }
  }
  // Suspension tower pillars & cables at ends
  for (const tx of [suspMinX + 0.5, suspMaxX - 0.5]) {
    for (const side of [-1, 1]) {
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 6.2, 10), woodBridgeMat);
      tower.position.set(tx, 2.2, suspZ + side * 2.15);
      tower.castShadow = true;
      group.add(tower);
    }
  }
  // Rope Handrails spanning the suspension bridge
  for (const side of [-1, 1]) {
    const curvePts: THREE.Vector3[] = [];
    for (let k = 0; k <= 12; k++) {
      const t = k / 12;
      const rx = suspMinX + t * suspLen;
      const ry = suspHeightAt(rx) + 1.15 + Math.pow(Math.abs(t - 0.5) * 2, 2) * 1.4;
      curvePts.push(new THREE.Vector3(rx, ry, suspZ + side * 2.05));
    }
    const ropeGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(curvePts), 20, 0.06, 6, false);
    group.add(new THREE.Mesh(ropeGeo, ropeMat));
  }
  decks.push({
    id: 'coastal_suspension_bridge',
    minX: suspMinX,
    maxX: suspMaxX,
    minZ: suspZ - 2.05,
    maxZ: suspZ + 2.05,
    surfaceType: 'BRIDGE',
    heightAt: (x) => suspHeightAt(x),
  });
  // Smooth timber approach ramps at both ends of Suspension Bridge so player climbs on seamlessly
  const buildWoodBridgeRamp = (id: string, xStart: number, xEnd: number, yStart: number, yEnd: number) => {
    const cx = (xStart + xEnd) * 0.5;
    const len = Math.abs(xEnd - xStart);
    const cy = (yStart + yEnd) * 0.5;
    const ramp = new THREE.Mesh(new THREE.BoxGeometry(len + 0.3, 0.22, 4.2), woodBridgeMat);
    ramp.position.set(cx, cy - 0.08, suspZ);
    ramp.rotation.z = Math.atan2(yEnd - yStart, xEnd - xStart);
    ramp.castShadow = true;
    ramp.receiveShadow = true;
    group.add(ramp);
    decks.push({
      id,
      minX: Math.min(xStart, xEnd),
      maxX: Math.max(xStart, xEnd),
      minZ: suspZ - 2.1,
      maxZ: suspZ + 2.1,
      surfaceType: 'BRIDGE',
      heightAt: (x) => {
        const t = Math.max(0, Math.min(1, (x - xStart) / (xEnd - xStart)));
        return THREE.MathUtils.lerp(yStart, yEnd, t);
      },
    });
  };
  buildWoodBridgeRamp('susp_west_ramp', 12.6, suspMinX + 0.2, Math.max(0.4, getTerrainHeight(12.6, suspZ)), 1.85);
  buildWoodBridgeRamp('susp_east_ramp', suspMaxX - 0.2, 46.0, 1.85, Math.max(0.5, getTerrainHeight(46.0, suspZ)));

  colliders.push(
    { type: 'BOX', x: (suspMinX + suspMaxX) * 0.5, z: suspZ - 2.25, halfW: suspLen * 0.5, halfD: 0.25, minY: 1.0, maxY: 5.5 },
    { type: 'BOX', x: (suspMinX + suspMaxX) * 0.5, z: suspZ + 2.25, halfW: suspLen * 0.5, halfD: 0.25, minY: 1.0, maxY: 5.5 }
  );

  // HARBOR WOODEN OCEAN PIER extending from the Beach out over the Animated Waves! (x: -14..-9.6, z: 33..57)
  const pierDeck = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.24, 24.0), woodBridgeMat);
  pierDeck.position.set(-11.8, 1.38, 45.0);
  pierDeck.castShadow = true;
  pierDeck.receiveShadow = true;
  group.add(pierDeck);

  // Pier ramp from beach sand smoothly up to pier deck (z: 29..33)
  const pierRamp = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.22, 4.4), woodBridgeMat);
  pierRamp.position.set(-11.8, 1.0, 31.0);
  pierRamp.rotation.x = -0.17;
  pierRamp.receiveShadow = true;
  group.add(pierRamp);

  for (let pz = 34; pz <= 56; pz += 4.4) {
    for (const side of [-1, 1]) {
      const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 4.4, 8), woodBridgeMat);
      piling.position.set(-11.8 + side * 1.9, -0.3, pz);
      group.add(piling);
    }
  }
  decks.push(
    {
      id: 'harbor_pier_ramp',
      minX: -14.0,
      maxX: -9.6,
      minZ: 28.5,
      maxZ: 33.2,
      surfaceType: 'BRIDGE',
      heightAt: (_x, z) => {
        const t = smoothstep(28.5, 33.2, z);
        return THREE.MathUtils.lerp(getTerrainHeight(-11.8, 28.5), 1.5, t);
      },
    },
    {
      id: 'harbor_pier',
      minX: -14.0,
      maxX: -9.6,
      minZ: 33.0,
      maxZ: 57.0,
      surfaceType: 'BRIDGE',
      heightAt: () => 1.5,
    }
  );

  // INLAND LAKE WOODEN DOCK & MOORED ROWBOAT (x: -20.5 .. -29.0, z: 10.4 .. 13.6)
  const lakeDockDeck = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.22, 3.2), woodBridgeMat);
  lakeDockDeck.position.set(-24.75, 1.15, 12.0);
  lakeDockDeck.castShadow = true;
  lakeDockDeck.receiveShadow = true;
  group.add(lakeDockDeck);
  for (const dx of [-22.5, -25.5, -28.5]) {
    for (const side of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 3.0, 8), woodBridgeMat);
      leg.position.set(dx, -0.2, 12.0 + side * 1.35);
      group.add(leg);
    }
  }
  decks.push({
    id: 'inland_lake_dock',
    minX: -29.0,
    maxX: -20.5,
    minZ: 10.4,
    maxZ: 13.6,
    surfaceType: 'BRIDGE',
    heightAt: () => 1.26,
  });

  // Moored Floating Wooden Rowboat on Inland Lake
  const boatGroup = new THREE.Group();
  boatGroup.position.set(-32.0, 0.18, 15.2);
  boatGroup.rotation.y = 0.45;
  const hull = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.55, 3.8), woodBridgeMat);
  hull.castShadow = true;
  boatGroup.add(hull);
  const bench = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.12, 0.45), woodBridgeMat);
  bench.position.y = 0.26;
  boatGroup.add(bench);
  group.add(boatGroup);

  // CASCADING MOUNTAIN WATERFALL pouring into Northern River Headwaters (x: 19, z: -36 .. -27)
  const waterfallTex = waterBump.clone();
  waterfallTex.needsUpdate = true;
  waterfallTex.wrapS = THREE.RepeatWrapping;
  waterfallTex.wrapT = THREE.RepeatWrapping;
  waterfallTex.repeat.set(2, 4);
  const waterfallMat = new THREE.MeshBasicMaterial({
    color: 0xbef5ff,
    map: waterfallTex,
    transparent: true,
    opacity: 0.82,
    side: THREE.DoubleSide,
  });
  const waterfallSheet = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 12.5, 4, 8), waterfallMat);
  waterfallSheet.position.set(19.0, 4.2, -33.5);
  waterfallSheet.rotation.x = 0.36;
  group.add(waterfallSheet);
  const splashFoam = new THREE.Mesh(
    new THREE.RingGeometry(1.2, 3.8, 20),
    new THREE.MeshBasicMaterial({ color: 0xe6faff, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
  );
  splashFoam.rotation.x = -Math.PI / 2;
  splashFoam.position.set(19.0, 0.12, -29.2);
  group.add(splashFoam);

  // -------------------------------------------------------------
  // 5. Coastal Village Buildings, Lighthouse & Climbable Ancient Temple Shrine
  // -------------------------------------------------------------
  const plasterMat = new THREE.MeshStandardMaterial({
    map: plasterTex,
    roughness: 0.85,
    metalness: 0.02,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    map: roofTex,
    roughness: 0.78,
    metalness: 0.05,
  });
  const houseWindowMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.1,
    roughness: 0.25,
    metalness: 0.4,
  });
  nightWindowMats.push(houseWindowMat);

  const buildVillageHouse = (hx: number, hz: number, rotY: number, scale = 1.0) => {
    const baseY = getTerrainHeight(hx, hz);
    const house = new THREE.Group();
    house.position.set(hx, baseY, hz);
    house.rotation.y = rotY;
    house.scale.setScalar(scale);

    const foundation = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.1, 4.8), stoneBridgeMat);
    foundation.position.y = 0.25;
    foundation.receiveShadow = true;
    foundation.castShadow = true;
    house.add(foundation);

    const body = new THREE.Mesh(new THREE.BoxGeometry(5.2, 3.2, 4.4), plasterMat);
    body.position.y = 2.3;
    body.castShadow = true;
    body.receiveShadow = true;
    house.add(body);

    // Pitched terracotta tile roof
    const roof = new THREE.Mesh(new THREE.ConeGeometry(4.3, 2.3, 4), roofMat);
    roof.position.y = 4.95;
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = true;
    house.add(roof);

    // Timber Door & Glowing Windows
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.0, 0.14), woodBridgeMat);
    door.position.set(0, 1.75, 2.22);
    house.add(door);

    for (const wx of [-1.55, 1.55]) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 0.14), houseWindowMat);
      win.position.set(wx, 2.55, 2.22);
      house.add(win);
    }

    group.add(house);
    colliders.push({
      type: 'BOX',
      x: hx,
      z: hz,
      halfW: 2.9 * scale,
      halfD: 2.6 * scale,
      minY: baseY - 1,
      maxY: baseY + 6.5 * scale,
    });
  };

  buildVillageHouse(-11.5, -7.5, 0.45, 1.05);
  buildVillageHouse(10.5, -10.5, -0.55, 0.98);
  buildVillageHouse(-12.5, 11.0, 1.15, 0.95);
  buildVillageHouse(8.5, 13.5, -2.4, 1.0);

  // Coastal Lighthouse Tower on Sanctuary Island (58, 30)
  const lhX = 58;
  const lhZ = 29;
  const lhBaseY = getTerrainHeight(lhX, lhZ);
  const lighthouse = new THREE.Group();
  lighthouse.position.set(lhX, lhBaseY, lhZ);
  const lhTower = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2.5, 14.5, 16), plasterMat);
  lhTower.position.y = 7.1;
  lhTower.castShadow = true;
  lhTower.receiveShadow = true;
  lighthouse.add(lhTower);
  const lhBand = new THREE.Mesh(new THREE.CylinderGeometry(1.92, 2.18, 3.2, 16), roofMat);
  lhBand.position.y = 7.4;
  lighthouse.add(lhBand);
  const lhGlass = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.45, 1.9, 14), lanternGlowMat);
  lhGlass.position.y = 15.1;
  lighthouse.add(lhGlass);
  const lhCap = new THREE.Mesh(new THREE.ConeGeometry(1.9, 2.1, 14), roofMat);
  lhCap.position.y = 17.0;
  lighthouse.add(lhCap);
  group.add(lighthouse);
  colliders.push({ type: 'CYLINDER', x: lhX, z: lhZ, radius: 2.7, minY: lhBaseY - 1, maxY: lhBaseY + 18 });

  // Climbable Stepped Ancient Temple Pyramid Platform at (0, -22)
  const templeBaseY = getTerrainHeight(0, -22);
  const tierSizes = [11.5, 9.0, 6.6, 4.4];
  const tierStepH = 0.58;
  tierSizes.forEach((sz, idx) => {
    const ty = templeBaseY + idx * tierStepH;
    const tierMesh = new THREE.Mesh(new THREE.BoxGeometry(sz, tierStepH, sz), stoneBridgeMat);
    tierMesh.position.set(0, ty + tierStepH * 0.5, -22);
    tierMesh.castShadow = true;
    tierMesh.receiveShadow = true;
    group.add(tierMesh);

    decks.push({
      id: `temple_tier_${idx}`,
      minX: -sz * 0.5,
      maxX: sz * 0.5,
      minZ: -22 - sz * 0.5,
      maxZ: -22 + sz * 0.5,
      surfaceType: 'STONE',
      heightAt: () => ty + tierStepH,
    });
  });

  // Climbable Beach Wooden Crates & Stepping Rocks (players can jump & climb onto them!)
  const cratePositions: Array<[number, number, number]> = [
    [-7.5, 29.0, 0.95],
    [-6.2, 29.5, 1.45],
    [10.0, 26.5, 0.85],
    [32.0, -3.5, 0.95],
  ];
  cratePositions.forEach(([cx, cz, ch], idx) => {
    const cy = getTerrainHeight(cx, cz);
    const crate = new THREE.Mesh(new THREE.BoxGeometry(1.5, ch, 1.5), woodBridgeMat);
    crate.position.set(cx, cy + ch * 0.5, cz);
    crate.receiveShadow = true;
    group.add(crate);
    decks.push({
      id: `climb_crate_${idx}`,
      minX: cx - 0.85,
      maxX: cx + 0.85,
      minZ: cz - 0.85,
      maxZ: cz + 0.85,
      surfaceType: 'BRIDGE',
      heightAt: () => cy + ch,
    });
  });

  // Climbable Coastal Cliff Wooden Watchtower with Stepped Stairs (x: 34, z: 17)
  const wtX = 34.0;
  const wtZ = 17.0;
  const wtBaseY = getTerrainHeight(wtX, wtZ);
  const wtGroup = new THREE.Group();
  wtGroup.position.set(wtX, wtBaseY, wtZ);
  const wtDeckH = 2.6;
  for (const sx of [-1.8, 1.8]) {
    for (const sz of [-1.8, 1.8]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 3.8, 8), woodBridgeMat);
      leg.position.set(sx, 1.8, sz);
      leg.castShadow = true;
      wtGroup.add(leg);
    }
  }
  const wtTopFloor = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.28, 4.4), woodBridgeMat);
  wtTopFloor.position.set(0, wtDeckH - 0.14, 0);
  wtTopFloor.castShadow = true;
  wtTopFloor.receiveShadow = true;
  wtGroup.add(wtTopFloor);
  group.add(wtGroup);
  decks.push({
    id: 'watchtower_platform',
    minX: wtX - 2.2,
    maxX: wtX + 2.2,
    minZ: wtZ - 2.2,
    maxZ: wtZ + 2.2,
    surfaceType: 'BRIDGE',
    heightAt: () => wtBaseY + wtDeckH,
  });
  // Stepped walkable timber staircase ascending the Watchtower from the south side
  for (let st = 0; st < 5; st++) {
    const stepH = ((st + 1) / 5) * wtDeckH;
    const stepZ = wtZ + 5.2 - st * 0.72;
    const stepMesh = new THREE.Mesh(new THREE.BoxGeometry(2.2, stepH, 0.72), woodBridgeMat);
    stepMesh.position.set(wtX, wtBaseY + stepH * 0.5, stepZ);
    stepMesh.receiveShadow = true;
    group.add(stepMesh);
    decks.push({
      id: `watchtower_step_${st}`,
      minX: wtX - 1.15,
      maxX: wtX + 1.15,
      minZ: stepZ - 0.42,
      maxZ: stepZ + 0.42,
      surfaceType: 'BRIDGE',
      heightAt: () => wtBaseY + stepH,
    });
  }

  // Jumpable Low Obstacles (Fallen Logs, Split-Rail Fences, Stone Hurdles — height ~0.55m so Space vaults cleanly over!)
  const hurdleSpecs: Array<{ x: number; z: number; rotY: number; kind: 'LOG' | 'FENCE' }> = [
    { x: 0, z: 14.5, rotY: 0, kind: 'LOG' },
    { x: 35.5, z: -4.2, rotY: 0.3, kind: 'LOG' },
    { x: -15.5, z: 4.5, rotY: 1.2, kind: 'FENCE' },
    { x: -2.0, z: 27.5, rotY: 0.1, kind: 'LOG' },
    { x: 9.0, z: 32.0, rotY: 1.4, kind: 'FENCE' },
  ];
  hurdleSpecs.forEach(({ x, z, rotY, kind }) => {
    const hy = getTerrainHeight(x, z);
    if (hy < 0.2) return;
    const hurdle = new THREE.Group();
    hurdle.position.set(x, hy, z);
    hurdle.rotation.y = rotY;
    if (kind === 'LOG') {
      const logMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 2.8, 10), woodBridgeMat);
      logMesh.rotation.z = Math.PI / 2;
      logMesh.position.y = 0.28;
      hurdle.add(logMesh);
    } else {
      for (const sx of [-1.2, 1.2]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.65, 0.18), woodBridgeMat);
        post.position.set(sx, 0.32, 0);
        hurdle.add(post);
      }
      const rail = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.16, 0.14), woodBridgeMat);
      rail.position.y = 0.48;
      hurdle.add(rail);
    }
    group.add(hurdle);
    // Low vertical maxY (hy + 0.56) means grounded players collide, but jumping lifts playerY > maxY - 0.15 to clear!
    colliders.push({
      type: 'BOX',
      x,
      z,
      halfW: Math.abs(Math.cos(rotY)) * 1.4 + Math.abs(Math.sin(rotY)) * 0.35,
      halfD: Math.abs(Math.sin(rotY)) * 1.4 + Math.abs(Math.cos(rotY)) * 0.35,
      minY: hy - 0.2,
      maxY: hy + 0.56,
    });
  });

  // -------------------------------------------------------------
  // 6. Green Forests (Pine, Broadleaf, Beach Palms), Rocks & Instanced Wind-Swaying Grass
  // -------------------------------------------------------------
  const trunkMat = new THREE.MeshStandardMaterial({
    map: barkTex.map,
    bumpMap: barkTex.bumpMap,
    bumpScale: 0.08,
    roughness: 0.92,
  });
  const pineMat = new THREE.MeshStandardMaterial({ color: 0x1e5c2b, roughness: 0.78 });
  const broadleafMat = new THREE.MeshStandardMaterial({ color: 0x357a2e, roughness: 0.74 });
  const palmFrondMat = new THREE.MeshStandardMaterial({
    color: 0x2e8234,
    roughness: 0.62,
    side: THREE.DoubleSide,
  });
  const rockMat = new THREE.MeshStandardMaterial({
    map: rockTex.map,
    normalMap: rockTex.normalMap ?? null,
    normalScale: new THREE.Vector2(1.45, 1.45),
    roughnessMap: rockTex.roughnessMap,
    roughness: 0.86,
    metalness: 0.08,
    envMapIntensity: 1.1,
  });

  const sharedPineCone1 = new THREE.ConeGeometry(2.1, 3.8, 7);
  const sharedPineCone2 = new THREE.ConeGeometry(1.65, 3.3, 7);
  const sharedPineCone3 = new THREE.ConeGeometry(1.15, 2.6, 7);
  const sharedLeafSphere = new THREE.DodecahedronGeometry(1.85, 1);
  const sharedPalmLeaf = new THREE.ConeGeometry(0.62, 3.1, 5);
  sharedPalmLeaf.scale(1.0, 1.0, 0.2);
  sharedPalmLeaf.translate(0, 1.5, 0);
  const sharedBoulderGeo = new THREE.DodecahedronGeometry(1.0, 1);

  const isClearOfPathsAndStructures = (tx: number, tz: number): boolean => {
    if (Math.hypot(tx, tz) < 11.5) return false; // Central plaza
    if (Math.abs(tx) < 4.5 && tz > -30 && tz < 30) return false; // N-S main road & temple
    if (Math.abs(tz) < 4.5 && tx > -22 && tx < 36) return false; // E-W bridge road
    if (tz > 29 && tz < 39 && tx > 12 && tx < 45) return false; // Suspension bridge path
    if (tx > -16 && tx < -8 && tz > 25 && tz < 58) return false; // Harbor pier
    if (Math.hypot(tx - 58, tz - 29) < 7) return false; // Lighthouse
    if (Math.hypot(tx - 54, tz - 34) < 5) return false; // Island chest
    if (Math.hypot(tx - 44, tz + 14) < 6) return false; // Forest shrine
    if (Math.hypot(tx - 34, tz - 19) < 6.5) return false; // Cliff watchtower & stairs
    if (Math.hypot(tx + 24, tz - 12) < 6.0) return false; // Inland lake dock
    if (Math.hypot(tx - 19, tz + 32) < 7.5) return false; // Mountain waterfall
    for (const c of colliders) {
      if (Math.hypot(tx - c.x, tz - c.z) < 5.2) return false;
    }
    return true;
  };

  // Place 48 Forest Trees (Pines on hills/north, Broadleaf in east grove)
  let treesPlaced = 0;
  for (let attempt = 0; attempt < 260 && treesPlaced < 48; attempt++) {
    const angle = rand() * Math.PI * 2;
    const dist = 15 + rand() * 48;
    const tx = Math.cos(angle) * dist;
    const tz = Math.sin(angle) * dist - 6;
    const ty = getTerrainHeight(tx, tz);
    if (ty < 1.35 || ty > 10.5) continue;
    if (!isClearOfPathsAndStructures(tx, tz)) continue;

    const treeGroup = new THREE.Group();
    treeGroup.position.set(tx, ty - 0.15, tz);
    const scale = 0.85 + rand() * 0.55;
    treeGroup.scale.setScalar(scale);

    const isPine = tz < -5 || ty > 4.2 || rand() > 0.45;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.38, 3.6, 8), trunkMat);
    trunk.position.y = 1.8;
    treeGroup.add(trunk);

    const canopy = new THREE.Group();
    canopy.position.y = 3.2;
    if (isPine) {
      const c1 = new THREE.Mesh(sharedPineCone1, pineMat);
      c1.position.y = 1.0;
      const c2 = new THREE.Mesh(sharedPineCone2, pineMat);
      c2.position.y = 2.8;
      const c3 = new THREE.Mesh(sharedPineCone3, pineMat);
      c3.position.y = 4.3;
      canopy.add(c1, c2, c3);
    } else {
      for (let b = 0; b < 3; b++) {
        const blob = new THREE.Mesh(sharedLeafSphere, broadleafMat);
        blob.position.set(
          Math.cos(b * 2.1) * 0.85,
          1.1 + (b === 0 ? 0.9 : 0.2),
          Math.sin(b * 2.1) * 0.85
        );
        blob.scale.setScalar(0.85 + (b === 0 ? 0.25 : 0));
        canopy.add(blob);
      }
    }
    treeGroup.add(canopy);
    group.add(treeGroup);

    swayingWindObjects.push({ obj: canopy, phase: tx * 0.3 + tz * 0.2, amp: 0.055, baseRotZ: 0 });
    colliders.push({ type: 'CYLINDER', x: tx, z: tz, radius: 0.55 * scale, minY: ty - 1, maxY: ty + 6 * scale });
    treesPlaced++;
  }

  // Place 16 Coastal Beach Palm Trees along the Golden Beach & Sanctuary Island
  const palmSpots: Array<[number, number]> = [
    [-19, 28], [-16, 33], [-6, 28], [6, 26], [11, 31], [13, 36], [-21, 22], [15, 22],
    [45, 27], [48, 39], [61, 38], [52, 23], [63, 32], [-2, 33], [3, 32], [-18, 16],
  ];
  palmSpots.forEach(([px, pz], idx) => {
    const py = getTerrainHeight(px, pz);
    if (py < 0.25) return;
    const palm = new THREE.Group();
    palm.position.set(px, py - 0.1, pz);
    const lean = (idx % 2 === 0 ? 1 : -1) * 0.18;
    const pTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.32, 6.2, 8), trunkMat);
    pTrunk.position.y = 3.0;
    pTrunk.rotation.z = lean;
    palm.add(pTrunk);

    const pCanopy = new THREE.Group();
    pCanopy.position.set(-Math.sin(lean) * 5.8, 5.9, 0);
    for (let f = 0; f < 7; f++) {
      const frond = new THREE.Mesh(sharedPalmLeaf, palmFrondMat);
      frond.rotation.y = (f / 7) * Math.PI * 2 + idx * 0.4;
      frond.rotation.x = 1.05 + (f % 2) * 0.18;
      pCanopy.add(frond);
    }
    palm.add(pCanopy);
    group.add(palm);

    swayingWindObjects.push({ obj: pCanopy, phase: idx * 1.1, amp: 0.09, baseRotZ: 0 });
    colliders.push({ type: 'CYLINDER', x: px, z: pz, radius: 0.48, minY: py - 1, maxY: py + 6 });
  });

  // Natural Mountain & Coastal Rocks / Boulders
  for (let r = 0; r < 34; r++) {
    const angle = rand() * Math.PI * 2;
    const dist = 16 + rand() * 52;
    const rx = Math.cos(angle) * dist;
    const rz = Math.sin(angle) * dist - 4;
    const ry = getTerrainHeight(rx, rz);
    if (ry < 0.05 || !isClearOfPathsAndStructures(rx, rz)) continue;

    const rScale = 0.75 + rand() * 1.6;
    const rock = new THREE.Mesh(sharedBoulderGeo, rockMat);
    rock.position.set(rx, ry + rScale * 0.35, rz);
    rock.scale.set(rScale * 1.15, rScale * 0.85, rScale);
    rock.rotation.set(rand() * 3, rand() * 3, rand() * 3);
    rock.receiveShadow = true;
    group.add(rock);

    colliders.push({ type: 'CYLINDER', x: rx, z: rz, radius: rScale * 0.95, minY: ry - 0.5, maxY: ry + rScale * 1.3 });
  }

  // Instanced Wind-Swaying Wild Grass Tufts across Green Meadows
  const grassBladeGeo = new THREE.ConeGeometry(0.16, 0.78, 4);
  grassBladeGeo.translate(0, 0.39, 0);
  const grassTuftMat = new THREE.MeshStandardMaterial({ color: 0x4ca33b, roughness: 0.75 });
  const grassCount = isSoftwareGl ? 96 : 180;
  const grassInst = new THREE.InstancedMesh(grassBladeGeo, grassTuftMat, grassCount);
  const grassTransforms: Array<{ x: number; y: number; z: number; rotY: number; scale: number; phase: number }> = [];
  const dummy = new THREE.Object3D();
  let grassUpdateAccum = 0.05;

  let placedGrass = 0;
  for (let i = 0; i < grassCount * 3 && placedGrass < grassCount; i++) {
    const gx = (rand() - 0.5) * 115;
    const gz = (rand() - 0.5) * 105 - 5;
    const gy = getTerrainHeight(gx, gz);
    if (gy < 1.2 || gy > 7.5 || Math.hypot(gx, gz) < 9.5) continue;
    if (Math.abs(gx) < 3.0 && gz > -26 && gz < 26) continue;
    if (Math.abs(gz) < 3.0 && gx > -15 && gx < 35) continue;

    const sc = 0.65 + rand() * 0.9;
    const rotY = rand() * Math.PI * 2;
    grassTransforms.push({ x: gx, y: gy - 0.05, z: gz, rotY, scale: sc, phase: gx * 0.25 + gz * 0.25 });
    dummy.position.set(gx, gy - 0.05, gz);
    dummy.rotation.set(0, rotY, 0);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    grassInst.setMatrixAt(placedGrass, dummy.matrix);
    placedGrass++;
  }
  grassInst.count = placedGrass;
  grassInst.instanceMatrix.needsUpdate = true;
  group.add(grassInst);

  // -------------------------------------------------------------
  // 7. Interactive World Objects (Treasure Chests, Ancient Braziers, Signposts, Shrines)
  // -------------------------------------------------------------
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.25, metalness: 0.85 });
  const chestWoodMat = new THREE.MeshStandardMaterial({ color: 0x6b3a1e, roughness: 0.72 });
  const flameInnerMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  const flameOuterMat = new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.88 });

  const addTreasureChest = (id: string, title: string, x: number, z: number, rewardCoins: number) => {
    const y = getTerrainHeight(x, z);
    const chestGroup = new THREE.Group();
    chestGroup.position.set(x, y, z);

    const base = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.68, 0.82), chestWoodMat);
    base.position.y = 0.34;
    base.castShadow = true;
    chestGroup.add(base);

    const trim = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.14, 0.86), goldMat);
    trim.position.y = 0.56;
    chestGroup.add(trim);

    const lidPivot = new THREE.Group();
    lidPivot.position.set(0, 0.68, -0.4);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.32, 0.84), chestWoodMat);
    lid.position.set(0, 0.16, 0.4);
    lid.castShadow = true;
    lidPivot.add(lid);
    chestGroup.add(lidPivot);

    const goldPile = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), goldMat);
    goldPile.scale.set(1.2, 0.55, 0.85);
    goldPile.position.y = 0.56;
    chestGroup.add(goldPile);

    group.add(chestGroup);
    const item: WorldInteractable = {
      id,
      title,
      promptLabel: `Open ${title} (+${rewardCoins} Gold)`,
      x,
      y,
      z,
      radius: 3.1,
      completed: false,
      rewardCoins,
      feedbackText: `Opened ${title}! +${rewardCoins} Gold added to Vault!`,
      onActivate: () => {
        lidPivot.rotation.x = -1.15;
        goldPile.position.y = 0.76;
      },
    };
    interactables.push(item);
  };

  const addBrazier = (id: string, title: string, x: number, yOverride: number | null, z: number, rewardCoins: number) => {
    const y = yOverride !== null ? yOverride : getTerrainHeight(x, z);
    const brazierGroup = new THREE.Group();
    brazierGroup.position.set(x, y, z);

    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.38, 0.95, 10), stoneBridgeMat);
    bowl.position.y = 0.48;
    bowl.castShadow = true;
    brazierGroup.add(bowl);

    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.72, 8), flameInnerMat);
    inner.position.y = 1.25;
    inner.visible = false;
    brazierGroup.add(inner);

    const outer = new THREE.Mesh(new THREE.ConeGeometry(0.4, 1.05, 8), flameOuterMat);
    outer.position.y = 1.32;
    outer.visible = false;
    brazierGroup.add(outer);

    let lit = false;
    group.add(brazierGroup);
    animatedFires.push({ inner, outer, active: () => lit, phase: x * 0.7 + z });

    interactables.push({
      id,
      title,
      promptLabel: `Ignite ${title} (+${rewardCoins} Gold)`,
      x,
      y,
      z,
      radius: 3.4,
      completed: false,
      rewardCoins,
      feedbackText: `${title} ignited! Warm beacon lights the island (+${rewardCoins} Gold)`,
      onActivate: () => {
        lit = true;
        inner.visible = true;
        outer.visible = true;
      },
    });
  };

  // Interactive Landmarks across every region of the island
  addTreasureChest('beach_chest', 'Coral Beach Chest', 5.0, 36.5, 25);
  addTreasureChest('island_chest', 'Lighthouse Sanctuary Chest', 53.5, 34.5, 40);
  addBrazier('bridge_brazier', 'River Bridge Brazier', 19.0, stoneBridgeHeightAt(19.0), -1.7, 15);
  addBrazier('pier_beacon', 'Ocean Harbor Beacon', -11.8, 1.5, 55.2, 20);
  addBrazier('temple_shrine', 'Ancient Temple Summit Relic', 0, templeBaseY + tierSizes.length * tierStepH, -22, 35);
  addBrazier('forest_shrine', 'Emerald Forest Shrine', 44.5, null, -13.5, 25);
  addBrazier('watchtower_beacon', 'Coastal Watchtower Beacon', wtX, wtBaseY + wtDeckH, wtZ, 30);

  // Village Crossroads Wooden Signpost (Interactive Guide)
  const signX = 4.2;
  const signZ = 5.2;
  const signY = getTerrainHeight(signX, signZ);
  const signGroup = new THREE.Group();
  signGroup.position.set(signX, signY, signZ);
  const signPost = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 2.3, 8), woodBridgeMat);
  signPost.position.y = 1.15;
  signGroup.add(signPost);
  const board1 = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.35, 0.1), woodBridgeMat);
  board1.position.set(0.35, 2.0, 0);
  board1.rotation.y = 0.25;
  signGroup.add(board1);
  const board2 = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.35, 0.1), woodBridgeMat);
  board2.position.set(-0.3, 1.55, 0);
  board2.rotation.y = -0.35;
  signGroup.add(board2);
  group.add(signGroup);
  interactables.push({
    id: 'village_signpost',
    title: 'Island Crossroads Signpost',
    promptLabel: 'Read Island Directions',
    x: signX,
    y: signY,
    z: signZ,
    radius: 3.2,
    completed: false,
    rewardCoins: 10,
    feedbackText: 'North: Temple & Mountains • East: River Arch Bridge & Forest • South: Coral Beach, Pier & Island Bridge!',
    onActivate: () => {},
  });

  // -------------------------------------------------------------
  // 8. Scattered Collectible Open-World Gold Coins along Bridges, Beach & Trails
  // -------------------------------------------------------------
  const coinCoords: Array<[number, number, number | null]> = [
    // Across Stone River Bridge
    [13.5, 0, stoneBridgeHeightAt(13.5)],
    [16.5, 0, stoneBridgeHeightAt(16.5)],
    [19.0, 0, stoneBridgeHeightAt(19.0)],
    [21.5, 0, stoneBridgeHeightAt(21.5)],
    [24.5, 0, stoneBridgeHeightAt(24.5)],
    // Along South Road & Sandy Beach
    [0, 12, null],
    [0, 18, null],
    [-1, 24, null],
    [-2, 31, null],
    [2, 35, null],
    // Along Harbor Ocean Pier
    [-11.8, 36, 1.5],
    [-11.8, 42, 1.5],
    [-11.8, 48, 1.5],
    [-11.8, 53, 1.5],
    // Across Coastal Wooden Suspension Bridge to Lighthouse Island
    [21, suspZ, suspHeightAt(21)],
    [26, suspZ, suspHeightAt(26)],
    [30, suspZ, suspHeightAt(30)],
    [35, suspZ, suspHeightAt(35)],
    [39, suspZ, suspHeightAt(39)],
    // Forest Trail & Temple Approach
    [33, -3, null],
    [39, -8, null],
    [0, -11, null],
    [0, -15, null],
    [-12, -11, null],
    [-19, -19, null],
    [-17, 6, null],
  ];

  coinCoords.forEach(([cx, cz, overrideY]) => {
    const cy = (overrideY !== null ? overrideY : getTerrainHeight(cx, cz)) + 0.85;
    const coin = buildCoin(0, cy, cz);
    coin.group.position.set(cx, cy, cz);
    group.add(coin.group);
    coins.push(coin);
  });

  // Build 4 seamlessly interconnected outer maps (Redwood Forest + Railway, Tunnel + Alpine Village, Redrock Canyon, South Harbor Port)
  const expandedRegions = buildExpandedRegions({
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
  });

  // -------------------------------------------------------------
  // Physics Queries & Per-Frame Animation
  // -------------------------------------------------------------
  const sampleSurface = (x: number, z: number, currentY: number): SurfaceSample => {
    const terrainY = getTerrainHeight(x, z);
    let bestY = terrainY;
    let surfaceType: SurfaceType =
      terrainY < 0.05
        ? 'WATER'
        : terrainY < 1.1 || (z > 24 && terrainY < 1.9 && x > -26 && x < 24)
        ? 'BEACH'
        : terrainY > 7.8
        ? 'STONE'
        : 'GRASS';

    let onElevatedDeck = false;

    for (let i = 0; i < decks.length; i++) {
      const d = decks[i];
      if (x >= d.minX && x <= d.maxX && z >= d.minZ && z <= d.maxZ) {
        const deckY = d.heightAt(x, z);
        // Allow stepping onto or walking across decks if player is at or near/above deck height
        if (currentY + 1.05 >= deckY && deckY >= bestY - 0.15) {
          bestY = deckY;
          surfaceType = d.surfaceType;
          onElevatedDeck = true;
        }
      }
    }

    const isBlockedDeepWater = !onElevatedDeck && terrainY < -0.45;
    if (!onElevatedDeck && terrainY < 0.02 && !isBlockedDeepWater) {
      surfaceType = 'WATER';
    }

    return {
      groundY: Math.max(-0.42, bestY),
      surfaceType,
      isBlockedDeepWater,
    };
  };

  const resolveCollision = (
    x: number,
    z: number,
    y: number,
    playerRadius: number
  ): { x: number; z: number; hit: boolean } => {
    let rx = x;
    let rz = z;
    let hit = false;

    // Keep player inside expanded interconnected multi-map exploration bounds
    const maxDist = 162;
    const distFromCenter = Math.hypot(rx, rz);
    if (distFromCenter > maxDist) {
      rx = (rx / distFromCenter) * maxDist;
      rz = (rz / distFromCenter) * maxDist;
      hit = true;
    }

    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      // Vertical overlap check (player stands from y to y + 1.8)
      if (y > c.maxY - 0.15 || y + 1.75 < c.minY) continue;

      if (c.type === 'CYLINDER' && c.radius !== undefined) {
        const dx = rx - c.x;
        const dz = rz - c.z;
        const distSq = dx * dx + dz * dz;
        const minDist = c.radius + playerRadius;
        if (distSq < minDist * minDist && distSq > 1e-6) {
          const dist = Math.sqrt(distSq);
          const push = minDist - dist;
          rx += (dx / dist) * push;
          rz += (dz / dist) * push;
          hit = true;
        }
      } else if (c.type === 'BOX' && c.halfW !== undefined && c.halfD !== undefined) {
        const clampedX = Math.max(c.x - c.halfW, Math.min(rx, c.x + c.halfW));
        const clampedZ = Math.max(c.z - c.halfD, Math.min(rz, c.z + c.halfD));
        const dx = rx - clampedX;
        const dz = rz - clampedZ;
        const distSq = dx * dx + dz * dz;

        if (distSq < playerRadius * playerRadius) {
          hit = true;
          if (distSq > 1e-6) {
            const dist = Math.sqrt(distSq);
            const push = playerRadius - dist;
            rx += (dx / dist) * push;
            rz += (dz / dist) * push;
          } else {
            // Inside box center fallback: push along shallowest axis
            const penX = c.halfW + playerRadius - Math.abs(rx - c.x);
            const penZ = c.halfD + playerRadius - Math.abs(rz - c.z);
            if (penX < penZ) {
              rx += rx >= c.x ? penX : -penX;
            } else {
              rz += rz >= c.z ? penZ : -penZ;
            }
          }
        }
      }
    }

    return { x: rx, z: rz, hit };
  };

  const getLocationName = (x: number, z: number, surfaceType: SurfaceType): string => {
    const expandedName = getExpandedLocationName(x, z, surfaceType);
    if (expandedName) return expandedName;
    if (Math.hypot(x - 34, z - 18.5) < 5.5) return 'Coastal Overlook Watchtower';
    if (surfaceType === 'BRIDGE') {
      if (x < -19 && z > 8 && z < 16) return 'Emerald Lake Wooden Pier';
      if (z > 20 && x > 12) return 'Coastal Suspension Bridge';
      if (z > 26 && x < -6) return 'Ocean Harbor Pier';
      return 'Arched Stone River Bridge';
    }
    if (Math.hypot(x - 54, z - 34) < 20) return 'Lighthouse Sanctuary Island';
    if (Math.hypot(x, z + 22) < 11) return 'Ancient Temple Summit';
    if (Math.hypot(x - 19, z + 30) < 10) return 'Crystal Mountain Waterfall';
    if (Math.hypot(x + 32, z - 12) < 18) return 'Emerald Inland Lake';
    if (z > 22 && x < 24) return 'Golden Coral Beach';
    if (x > 26 && z < 16) return 'Whispering Green Forest';
    if (z < -26) return 'Highland Mountain Range';
    if (Math.hypot(x, z) < 18) return 'Sunstone Coastal Village';
    return 'Emerald Valley Trails';
  };

  const dayWaterCol = new THREE.Color('#0c7b93');
  const nightWaterCol = new THREE.Color('#082038');
  const tmpWaterCol = new THREE.Color();

  const animate = (time: number, dt: number, info: OpenWorldAnimateInfo) => {
    const { isNight, sunColor, skyZenith, skyHorizon, sunDir, windStrength, rainIntensity } = info;

    // 1. Update Fresnel Sky/Sun/Moon Reflection Water Shader Uniforms & Animated Waves
    waterUniforms.uWaterTime.value = time;
    waterUniforms.uSkyZenith.value.copy(skyZenith);
    waterUniforms.uSkyHorizon.value.copy(skyHorizon);
    waterUniforms.uSunDir.value.set(
      isNight ? -sunDir.x : sunDir.x,
      Math.max(0.14, isNight ? -sunDir.y : sunDir.y),
      isNight ? -sunDir.z : sunDir.z
    ).normalize();
    waterUniforms.uSunColor.value.copy(sunColor);

    waterBump.offset.x = (waterBump.offset.x + dt * (0.08 + windStrength * 0.025)) % 1.0;
    waterBump.offset.y = (waterBump.offset.y + dt * (0.05 + windStrength * 0.015)) % 1.0;

    // Scroll Cascading Mountain Waterfall
    waterfallTex.offset.y = (waterfallTex.offset.y - dt * 1.4) % 1.0;
    splashFoam.scale.setScalar(0.95 + Math.sin(time * 5.0) * 0.1);

    // Gentle Floating Motion on Lake Rowboat
    boatGroup.position.y = 0.18 + Math.sin(time * 1.8) * 0.06;
    boatGroup.rotation.z = Math.sin(time * 1.4) * 0.05 * windStrength;

    waterUniforms.uSwellAmp.value = 1.0 + (windStrength - 1.0) * 0.35;

    // Tint ocean naturally to match day/sunset/night sky & rain overcast
    tmpWaterCol.copy(isNight ? nightWaterCol : dayWaterCol).lerp(sunColor, isNight ? 0.12 : 0.16);
    waterMat.color.copy(tmpWaterCol);

    // Wet surface sheen during Tropical Rain (roads, stone bridges, wood docks, rocks glisten)
    roadMat.roughness = THREE.MathUtils.lerp(0.84, 0.28, rainIntensity);
    stoneBridgeMat.roughness = THREE.MathUtils.lerp(0.85, 0.34, rainIntensity);
    rockMat.roughness = THREE.MathUtils.lerp(0.9, 0.4, rainIntensity);
    woodBridgeMat.roughness = THREE.MathUtils.lerp(0.82, 0.36, rainIntensity);

    // 2. Animated Shoreline Surf Foam Waves lapping onto the sandy beach
    for (let i = 0; i < foamStrips.length; i++) {
      const f = foamStrips[i];
      const tide = Math.sin(time * 1.45 + f.phase);
      f.mesh.position.z = f.baseZ + tide * 1.35;
      f.mesh.position.y = 0.2 + Math.sin(time * 1.45 + f.phase) * 0.04;
      f.mesh.scale.x = 1.0 + Math.cos(time * 1.1 + f.phase) * 0.04;
    }
    foamMat.opacity = isNight ? 0.25 : 0.48 + Math.sin(time * 2.0) * 0.12;

    // 3. Natural Wind Effects on Trees, Palms & Wild Grass Tufts (throttled to cut scene-graph & GPU matrix churn)
    const windSpeedScale = 0.85 + windStrength * 0.48;
    grassUpdateAccum += dt;
    if (grassUpdateAccum >= 0.085) {
      grassUpdateAccum = 0;
      for (let i = 0; i < swayingWindObjects.length; i++) {
        const w = swayingWindObjects[i];
        const gust = 1.0 + Math.sin(time * 0.7 + w.phase * 0.4) * 0.28 * windStrength;
        w.obj.rotation.z = w.baseRotZ + Math.sin(time * 1.85 * windSpeedScale + w.phase) * w.amp * windStrength * gust;
        w.obj.rotation.x = Math.cos(time * 1.35 * windSpeedScale + w.phase) * (w.amp * 0.65) * windStrength;
      }
      for (let i = 0; i < grassTransforms.length; i++) {
        const g = grassTransforms[i];
        dummy.position.set(g.x, g.y, g.z);
        dummy.rotation.set(
          Math.cos(time * 2.1 * windSpeedScale + g.phase) * 0.12 * windStrength,
          g.rotY,
          Math.sin(time * 2.6 * windSpeedScale + g.phase) * 0.16 * windStrength
        );
        dummy.scale.setScalar(g.scale);
        dummy.updateMatrix();
        grassInst.setMatrixAt(i, dummy.matrix);
      }
      grassInst.instanceMatrix.needsUpdate = true;
    }

    // 4. Warm Village Windows & Bridge Lanterns Glow Automatically at Night or Rainy Overcast!
    const targetGlow = isNight ? 1.55 : rainIntensity > 0.35 ? 0.75 : 0.12;
    for (let i = 0; i < nightWindowMats.length; i++) {
      nightWindowMats[i].emissiveIntensity = THREE.MathUtils.damp(
        nightWindowMats[i].emissiveIntensity,
        targetGlow,
        2.5,
        dt
      );
    }

    // 5. Flickering Flames on Lit Braziers
    for (let i = 0; i < animatedFires.length; i++) {
      const f = animatedFires[i];
      if (!f.active()) continue;
      const flick = Math.sin(time * 16 + f.phase) * 0.22 + Math.cos(time * 24 + f.phase) * 0.12;
      f.inner.scale.set(1 + flick * 0.3, 1 + flick * 0.8, 1 + flick * 0.3);
      f.outer.scale.set(1 + flick * 0.4, 1 + flick * 1.0, 1 + flick * 0.4);
    }

    // 6. Spin Open-World Collectible Coins
    for (let i = 0; i < coins.length; i++) {
      if (!coins[i].collected) {
        coins[i].update(time);
      }
    }

    // 7. Animate Expanded Regions (moving Ironwood Express Train & bobbing harbor sailboats)
    expandedRegions.animate(time, dt, isNight);
  };

  return {
    group,
    spawnPoint: new THREE.Vector3(0, 2.38, 3.0),
    coins,
    interactables,
    sampleSurface,
    resolveCollision,
    getLocationName,
    animate,
  };
}
