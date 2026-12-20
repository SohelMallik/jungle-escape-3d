/**
 * Dynamic Sky, Sun/Moon, Moving 3D Clouds, Stars & Day-Night Lighting System
 * Drives realistic blue daytime skies, golden sunsets, starry moonlit nights,
 * volumetric-style drifting clouds, and smooth atmospheric fog/sunlight transitions.
 */
import * as THREE from 'three';
import { TimeOfDayPreset, WeatherType } from '../../types/game';
import { getCloudTexture, getSoftParticleTexture } from './RealisticTextures';

interface SkyPalette {
  zenith: THREE.Color;
  mid: THREE.Color;
  horizon: THREE.Color;
  ground: THREE.Color;
  fog: THREE.Color;
  sunColor: THREE.Color;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  cloudTint: THREE.Color;
  dirIntensity: number;
  hemiIntensity: number;
  rimIntensity: number;
  exposure: number;
  starOpacity: number;
}

const PALETTE_DAY: SkyPalette = {
  zenith: new THREE.Color('#1363c6'),
  mid: new THREE.Color('#3b9be8'),
  horizon: new THREE.Color('#b6e3ff'),
  ground: new THREE.Color('#5a8f69'),
  fog: new THREE.Color('#a6d8f5'),
  sunColor: new THREE.Color('#fff9e6'),
  hemiSky: new THREE.Color('#cbeaff'),
  hemiGround: new THREE.Color('#476b41'),
  cloudTint: new THREE.Color('#ffffff'),
  dirIntensity: 2.85,
  hemiIntensity: 1.08,
  rimIntensity: 0.72,
  exposure: 1.15,
  starOpacity: 0.0,
};

const PALETTE_SUNSET: SkyPalette = {
  zenith: new THREE.Color('#1a2a57'),
  mid: new THREE.Color('#8c4565'),
  horizon: new THREE.Color('#ff944d'),
  ground: new THREE.Color('#3d3228'),
  fog: new THREE.Color('#d8875a'),
  sunColor: new THREE.Color('#ffb067'),
  hemiSky: new THREE.Color('#f9b98c'),
  hemiGround: new THREE.Color('#3d2c22'),
  cloudTint: new THREE.Color('#ffd3a8'),
  dirIntensity: 2.15,
  hemiIntensity: 0.78,
  rimIntensity: 0.85,
  exposure: 1.1,
  starOpacity: 0.25,
};

const PALETTE_NIGHT: SkyPalette = {
  zenith: new THREE.Color('#04091a'),
  mid: new THREE.Color('#0b1836'),
  horizon: new THREE.Color('#182e54'),
  ground: new THREE.Color('#0b151e'),
  fog: new THREE.Color('#10203a'),
  sunColor: new THREE.Color('#9ec5ff'),
  hemiSky: new THREE.Color('#46679e'),
  hemiGround: new THREE.Color('#142029'),
  cloudTint: new THREE.Color('#4a6185'),
  dirIntensity: 0.95,
  hemiIntensity: 0.58,
  rimIntensity: 0.65,
  exposure: 1.0,
  starOpacity: 0.95,
};

const PALETTE_DAWN: SkyPalette = {
  zenith: new THREE.Color('#1e4a8a'),
  mid: new THREE.Color('#6b8ec2'),
  horizon: new THREE.Color('#f7c08e'),
  ground: new THREE.Color('#3c5742'),
  fog: new THREE.Color('#d9b79c'),
  sunColor: new THREE.Color('#ffe0b5'),
  hemiSky: new THREE.Color('#ffd7b5'),
  hemiGround: new THREE.Color('#344a32'),
  cloudTint: new THREE.Color('#ffe8d1'),
  dirIntensity: 2.0,
  hemiIntensity: 0.84,
  rimIntensity: 0.75,
  exposure: 1.1,
  starOpacity: 0.15,
};

interface CloudCluster {
  group: THREE.Group;
  offsetX: number;
  offsetZ: number;
  altitude: number;
  speed: number;
  driftPhase: number;
}

export class SkyAndWaterSystem {
  public readonly group = new THREE.Group();

  private skyUniforms: {
    uZenithColor: { value: THREE.Color };
    uMidColor: { value: THREE.Color };
    uHorizonColor: { value: THREE.Color };
    uGroundColor: { value: THREE.Color };
    uSunDirection: { value: THREE.Vector3 };
    uSunGlowColor: { value: THREE.Color };
    uSunGlowStrength: { value: number };
  };

  private sunGroup = new THREE.Group();
  private sunDiscMat: THREE.MeshBasicMaterial;
  private sunHaloMat: THREE.SpriteMaterial;
  private moonGroup = new THREE.Group();
  private moonDiscMat: THREE.MeshBasicMaterial;
  private starsMat: THREE.PointsMaterial;
  private starsPoints: THREE.Points;

  private cloudsGroup = new THREE.Group();
  private cloudMat: THREE.MeshLambertMaterial;
  private cloudClusters: CloudCluster[] = [];

  // 3D Falling Rain System (Slanted LineSegments around anchor)
  private rainLines!: THREE.LineSegments;
  private rainMat!: THREE.LineBasicMaterial;
  private rainPositions!: Float32Array;
  private readonly rainCount = 340;

  // 0.0 = midnight, 0.25 = sunrise, 0.50 = bright noon, 0.75 = golden sunset, 1.0 = midnight
  private cyclePhase = 0.42; // Start on a gorgeous bright blue morning-day sky!
  private preset: TimeOfDayPreset = 'AUTO';
  private readonly fullDayDurationSec = 140;

  // Weather State ('AUTO' cycles gently: Clear -> Breezy -> Rain -> Clear)
  private weatherPreset: WeatherType = 'AUTO';
  private weatherCycleTimer = 0;

  // Scratch vectors/colors (zero GC in render loop)
  private readonly tmpZenith = new THREE.Color();
  private readonly tmpMid = new THREE.Color();
  private readonly tmpHorizon = new THREE.Color();
  private readonly tmpGround = new THREE.Color();
  private readonly tmpFog = new THREE.Color();
  private readonly tmpSunCol = new THREE.Color();
  private readonly tmpHemiSky = new THREE.Color();
  private readonly tmpHemiGround = new THREE.Color();
  private readonly tmpCloudTint = new THREE.Color();
  private readonly stormCloudTint = new THREE.Color('#64748b');
  private readonly stormFogTint = new THREE.Color('#5a6f82');
  private readonly sunDir = new THREE.Vector3(0.4, 0.85, 0.35).normalize();

  public isNight = false;
  public timeOfDayLabel = 'Sunny Blue Sky';
  public weatherLabel = 'Clear Breeze';
  public windStrength = 1.0;
  public rainIntensity = 0.0;
  public isRaining = false;

  public get skyZenithColor(): THREE.Color {
    return this.tmpZenith;
  }
  public get skyHorizonColor(): THREE.Color {
    return this.tmpHorizon;
  }
  public get activeSunColor(): THREE.Color {
    return this.tmpSunCol;
  }
  public get sunDirection(): THREE.Vector3 {
    return this.sunDir;
  }

  constructor(scene: THREE.Scene) {
    this.group.name = 'sky_atmosphere_system';

    // 1. Dynamic Procedural Atmospheric Sky Dome (GLSL gradient + sun halo scatter)
    this.skyUniforms = {
      uZenithColor: { value: PALETTE_DAY.zenith.clone() },
      uMidColor: { value: PALETTE_DAY.mid.clone() },
      uHorizonColor: { value: PALETTE_DAY.horizon.clone() },
      uGroundColor: { value: PALETTE_DAY.ground.clone() },
      uSunDirection: { value: this.sunDir.clone() },
      uSunGlowColor: { value: new THREE.Color('#fff4cc') },
      uSunGlowStrength: { value: 0.75 },
    };

    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: this.skyUniforms,
      vertexShader: /* glsl */ `
        varying vec3 vWorldDir;
        void main() {
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uZenithColor;
        uniform vec3 uMidColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uGroundColor;
        uniform vec3 uSunDirection;
        uniform vec3 uSunGlowColor;
        uniform float uSunGlowStrength;
        varying vec3 vWorldDir;

        void main() {
          vec3 dir = normalize(vWorldDir);
          float h = dir.y;

          vec3 col;
          if (h >= 0.0) {
            float t1 = smoothstep(0.0, 0.28, h);
            float t2 = smoothstep(0.22, 0.88, h);
            vec3 lower = mix(uHorizonColor, uMidColor, t1);
            col = mix(lower, uZenithColor, t2);
          } else {
            float tg = smoothstep(0.0, -0.35, h);
            col = mix(uHorizonColor, uGroundColor, tg);
          }

          // Atmospheric Mie/Rayleigh sun scatter glow around the solar disc
          float sunDot = max(dot(dir, normalize(uSunDirection)), 0.0);
          float scatterWide = pow(sunDot, 5.0) * 0.34 * uSunGlowStrength;
          float scatterTight = pow(sunDot, 42.0) * 0.65 * uSunGlowStrength;
          col += uSunGlowColor * (scatterWide + scatterTight);

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(235, 32, 20), skyMat);
    skyDome.frustumCulled = false;
    this.group.add(skyDome);

    // 2. 3D Radiant Sun Disc + Atmospheric Corona Sprite
    this.sunDiscMat = new THREE.MeshBasicMaterial({
      color: 0xfffbe6,
      fog: false,
      depthWrite: false,
    });
    const sunDisc = new THREE.Mesh(new THREE.SphereGeometry(9.5, 18, 18), this.sunDiscMat);
    this.sunGroup.add(sunDisc);

    this.sunHaloMat = new THREE.SpriteMaterial({
      map: getSoftParticleTexture(),
      color: 0xffe4a0,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    const sunHalo = new THREE.Sprite(this.sunHaloMat);
    sunHalo.scale.set(52, 52, 1);
    this.sunGroup.add(sunHalo);
    this.group.add(this.sunGroup);

    // 3. 3D Moon Disc + Silver Glow
    this.moonDiscMat = new THREE.MeshBasicMaterial({
      color: 0xe6f0ff,
      fog: false,
      depthWrite: false,
    });
    const moonDisc = new THREE.Mesh(new THREE.SphereGeometry(6.8, 16, 16), this.moonDiscMat);
    this.moonGroup.add(moonDisc);

    const moonHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: getSoftParticleTexture(),
        color: 0x93c5fd,
        transparent: true,
        opacity: 0.45,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      })
    );
    moonHalo.scale.set(30, 30, 1);
    this.moonGroup.add(moonHalo);
    this.group.add(this.moonGroup);

    // 4. Twinkling Night Starfield on Upper Sky Hemisphere
    const starCount = 420;
    const starPositions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(0.12 + Math.random() * 0.88);
      const r = 220;
      starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPositions[i * 3 + 1] = r * Math.cos(phi);
      starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    this.starsMat = new THREE.PointsMaterial({
      map: getSoftParticleTexture(),
      color: 0xe2eeff,
      size: 2.4,
      transparent: true,
      opacity: 0,
      fog: false,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.starsPoints = new THREE.Points(starGeo, this.starsMat);
    this.starsPoints.frustumCulled = false;
    this.group.add(this.starsPoints);

    // 5. Moving 3D Volumetric-Style Cumulus Cloud Layer
    this.cloudMat = new THREE.MeshLambertMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.9,
      fog: true,
    });
    const puffGeo = new THREE.SphereGeometry(1.0, 10, 8);
    const cloudSpriteMat = new THREE.SpriteMaterial({
      map: getCloudTexture(),
      color: 0xffffff,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    });

    const cloudCount = 22;
    for (let i = 0; i < cloudCount; i++) {
      const cluster = new THREE.Group();
      const puffCount = 4 + (i % 4);
      for (let p = 0; p < puffCount; p++) {
        const puff = new THREE.Mesh(puffGeo, this.cloudMat);
        const px = (p - puffCount * 0.5) * 3.4 + Math.sin(i * 1.9 + p) * 1.3;
        const py = Math.cos(p * 1.1) * 1.1 + (p === Math.floor(puffCount / 2) ? 1.2 : 0);
        const pz = Math.cos(i * 2.3 + p * 1.7) * 2.2;
        const sx = 3.2 + ((i + p) % 3) * 1.5;
        const sy = 1.9 + ((i * 2 + p) % 3) * 0.75;
        const sz = 2.8 + ((i + p * 2) % 3) * 1.2;
        puff.position.set(px, py, pz);
        puff.scale.set(sx, sy, sz);
        cluster.add(puff);
      }

      // Soft atmospheric cloud under-mist sprite
      const softHalo = new THREE.Sprite(cloudSpriteMat);
      softHalo.scale.set(22, 10, 1);
      softHalo.position.set(0, -0.4, 0);
      cluster.add(softHalo);

      const angle = (i / cloudCount) * Math.PI * 2;
      const radius = 38 + (i % 5) * 26;
      const offsetX = Math.cos(angle) * radius;
      const offsetZ = Math.sin(angle) * radius;
      const altitude = 34 + (i % 4) * 7.5;
      const speed = 2.2 + (i % 4) * 0.9;

      cluster.position.set(offsetX, altitude, offsetZ);
      this.cloudsGroup.add(cluster);
      this.cloudClusters.push({
        group: cluster,
        offsetX,
        offsetZ,
        altitude,
        speed,
        driftPhase: i * 0.9,
      });
    }
    this.group.add(this.cloudsGroup);

    // 6. Slanted 3D Tropical Rain Streaks (rendered around camera/player anchor when raining)
    this.rainPositions = new Float32Array(this.rainCount * 6);
    for (let i = 0; i < this.rainCount; i++) {
      const rx = (Math.random() - 0.5) * 44;
      const ry = Math.random() * 24;
      const rz = (Math.random() - 0.5) * 44;
      const idx = i * 6;
      this.rainPositions[idx] = rx;
      this.rainPositions[idx + 1] = ry;
      this.rainPositions[idx + 2] = rz;
      this.rainPositions[idx + 3] = rx - 0.14;
      this.rainPositions[idx + 4] = ry - 0.95;
      this.rainPositions[idx + 5] = rz - 0.08;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    this.rainMat = new THREE.LineBasicMaterial({
      color: 0xcbe8ff,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });
    this.rainLines = new THREE.LineSegments(rainGeo, this.rainMat);
    this.rainLines.frustumCulled = false;
    this.rainLines.visible = false;
    this.group.add(this.rainLines);

    scene.add(this.group);
  }

  public setTimeOfDayPreset(preset: TimeOfDayPreset) {
    this.preset = preset;
    if (preset === 'DAY') {
      this.cyclePhase = 0.45;
    } else if (preset === 'SUNSET') {
      this.cyclePhase = 0.74;
    } else if (preset === 'NIGHT') {
      this.cyclePhase = 0.96;
    }
  }

  public getTimeOfDayPreset(): TimeOfDayPreset {
    return this.preset;
  }

  public cyclePreset(): TimeOfDayPreset {
    const order: TimeOfDayPreset[] = ['AUTO', 'DAY', 'SUNSET', 'NIGHT'];
    const idx = order.indexOf(this.preset);
    const next = order[(idx + 1) % order.length];
    this.setTimeOfDayPreset(next);
    return next;
  }

  public setWeatherPreset(preset: WeatherType) {
    this.weatherPreset = preset;
    if (preset === 'RAIN') {
      this.weatherLabel = 'Tropical Rain';
    } else if (preset === 'BREEZY') {
      this.weatherLabel = 'Windy Gusts';
    } else if (preset === 'CLEAR') {
      this.weatherLabel = 'Clear Sky';
    }
  }

  public getWeatherPreset(): WeatherType {
    return this.weatherPreset;
  }

  public cycleWeatherPreset(): WeatherType {
    const order: WeatherType[] = ['AUTO', 'CLEAR', 'BREEZY', 'RAIN'];
    const idx = order.indexOf(this.weatherPreset);
    const next = order[(idx + 1) % order.length];
    this.setWeatherPreset(next);
    return next;
  }

  private blendPalette(a: SkyPalette, b: SkyPalette, t: number) {
    const clamped = Math.max(0, Math.min(1, t));
    this.tmpZenith.copy(a.zenith).lerp(b.zenith, clamped);
    this.tmpMid.copy(a.mid).lerp(b.mid, clamped);
    this.tmpHorizon.copy(a.horizon).lerp(b.horizon, clamped);
    this.tmpGround.copy(a.ground).lerp(b.ground, clamped);
    this.tmpFog.copy(a.fog).lerp(b.fog, clamped);
    this.tmpSunCol.copy(a.sunColor).lerp(b.sunColor, clamped);
    this.tmpHemiSky.copy(a.hemiSky).lerp(b.hemiSky, clamped);
    this.tmpHemiGround.copy(a.hemiGround).lerp(b.hemiGround, clamped);
    this.tmpCloudTint.copy(a.cloudTint).lerp(b.cloudTint, clamped);

    return {
      dirIntensity: THREE.MathUtils.lerp(a.dirIntensity, b.dirIntensity, clamped),
      hemiIntensity: THREE.MathUtils.lerp(a.hemiIntensity, b.hemiIntensity, clamped),
      rimIntensity: THREE.MathUtils.lerp(a.rimIntensity, b.rimIntensity, clamped),
      exposure: THREE.MathUtils.lerp(a.exposure, b.exposure, clamped),
      starOpacity: THREE.MathUtils.lerp(a.starOpacity, b.starOpacity, clamped),
    };
  }

  public update(
    dt: number,
    time: number,
    anchorPos: THREE.Vector3,
    scene: THREE.Scene,
    renderer: THREE.WebGLRenderer,
    dirLight: THREE.DirectionalLight,
    hemiLight: THREE.HemisphereLight,
    rimLight: THREE.DirectionalLight,
    fogDensity: number
  ) {
    // 1. Advance smooth Day/Night clock when in AUTO mode
    if (this.preset === 'AUTO') {
      this.cyclePhase = (this.cyclePhase + dt / this.fullDayDurationSec) % 1.0;
    } else if (this.preset === 'DAY') {
      this.cyclePhase = THREE.MathUtils.damp(this.cyclePhase, 0.46, 3.0, dt);
    } else if (this.preset === 'SUNSET') {
      this.cyclePhase = THREE.MathUtils.damp(this.cyclePhase, 0.74, 3.0, dt);
    } else if (this.preset === 'NIGHT') {
      this.cyclePhase = THREE.MathUtils.damp(this.cyclePhase, 0.96, 3.0, dt);
    }

    // Center sky dome and celestial objects around the player/camera anchor
    this.group.position.set(anchorPos.x, 0, anchorPos.z);

    // 2. Solar & Lunar Orbital Position
    // phase 0.25 = sunrise (horizon), 0.50 = noon (zenith), 0.75 = sunset, 0/1 = midnight
    const sunAngle = (this.cyclePhase - 0.25) * Math.PI * 2;
    const sunElev = Math.sin(sunAngle);
    const sunHoriz = Math.cos(sunAngle);
    this.sunDir.set(sunHoriz * 0.78, sunElev, 0.52).normalize();

    const sunDist = 195;
    this.sunGroup.position.copy(this.sunDir).multiplyScalar(sunDist);
    this.sunGroup.visible = sunElev > -0.14;

    const moonDirX = -this.sunDir.x;
    const moonDirY = -this.sunDir.y;
    const moonDirZ = -this.sunDir.z;
    this.moonGroup.position.set(moonDirX * sunDist, moonDirY * sunDist, moonDirZ * sunDist);
    this.moonGroup.visible = moonDirY > -0.14;

    // 3. Interpolate Sky Palette smoothly across 24-hour phases
    let scalars;
    const p = this.cyclePhase;
    if (p < 0.2) {
      // Deep Night -> Early Dawn
      scalars = this.blendPalette(PALETTE_NIGHT, PALETTE_DAWN, Math.max(0, (p - 0.14) / 0.06));
      this.timeOfDayLabel = p < 0.16 ? 'Starry Night' : 'Early Dawn';
    } else if (p < 0.34) {
      // Dawn -> Bright Blue Day
      scalars = this.blendPalette(PALETTE_DAWN, PALETTE_DAY, (p - 0.2) / 0.14);
      this.timeOfDayLabel = p < 0.27 ? 'Sunrise' : 'Bright Morning';
    } else if (p < 0.66) {
      // Full Clear Blue Sky Day
      scalars = this.blendPalette(PALETTE_DAY, PALETTE_DAY, 1);
      this.timeOfDayLabel = p < 0.54 ? 'Sunny Blue Sky' : 'Clear Afternoon';
    } else if (p < 0.79) {
      // Afternoon -> Golden Sunset
      scalars = this.blendPalette(PALETTE_DAY, PALETTE_SUNSET, (p - 0.66) / 0.13);
      this.timeOfDayLabel = p < 0.72 ? 'Golden Hour' : 'Sunset';
    } else if (p < 0.88) {
      // Sunset -> Starry Night
      scalars = this.blendPalette(PALETTE_SUNSET, PALETTE_NIGHT, (p - 0.79) / 0.09);
      this.timeOfDayLabel = 'Dusk Twilight';
    } else {
      // Deep Moonlit Night
      scalars = this.blendPalette(PALETTE_NIGHT, PALETTE_NIGHT, 1);
      this.timeOfDayLabel = 'Moonlit Night';
    }

    this.isNight = sunElev < 0.02;

    // 4. Update Weather Dynamics (Wind Strength, Tropical Rain & Atmospheric Mist)
    let targetWind = 1.0;
    let targetRain = 0.0;

    if (this.weatherPreset === 'AUTO') {
      this.weatherCycleTimer = (this.weatherCycleTimer + dt) % 90;
      if (this.weatherCycleTimer < 46) {
        targetWind = 1.0;
        targetRain = 0.0;
        this.weatherLabel = 'Clear Breeze';
      } else if (this.weatherCycleTimer < 66) {
        targetWind = 2.15;
        targetRain = 0.0;
        this.weatherLabel = 'Windy Gusts';
      } else {
        targetWind = 2.65;
        targetRain = 1.0;
        this.weatherLabel = 'Tropical Rain';
      }
    } else if (this.weatherPreset === 'CLEAR') {
      targetWind = 1.0;
      targetRain = 0.0;
      this.weatherLabel = 'Clear Sky';
    } else if (this.weatherPreset === 'BREEZY') {
      targetWind = 2.25;
      targetRain = 0.0;
      this.weatherLabel = 'Windy Gusts';
    } else if (this.weatherPreset === 'RAIN') {
      targetWind = 2.75;
      targetRain = 1.0;
      this.weatherLabel = 'Tropical Rain';
    }

    this.windStrength = THREE.MathUtils.damp(this.windStrength, targetWind, 1.4, dt);
    this.rainIntensity = THREE.MathUtils.damp(this.rainIntensity, targetRain, 1.8, dt);
    this.isRaining = this.rainIntensity > 0.25;

    // Darken storm clouds & soften sunlight realistically during rain
    if (this.rainIntensity > 0.01) {
      this.tmpCloudTint.lerp(this.stormCloudTint, this.rainIntensity * 0.58);
      this.tmpFog.lerp(this.stormFogTint, this.rainIntensity * 0.48);
      this.tmpZenith.lerp(this.stormFogTint, this.rainIntensity * 0.35);
      this.tmpHorizon.lerp(this.stormFogTint, this.rainIntensity * 0.3);
    }

    // 5. Update Sky Shader Uniforms
    this.skyUniforms.uZenithColor.value.copy(this.tmpZenith);
    this.skyUniforms.uMidColor.value.copy(this.tmpMid);
    this.skyUniforms.uHorizonColor.value.copy(this.tmpHorizon);
    this.skyUniforms.uGroundColor.value.copy(this.tmpGround);
    this.skyUniforms.uSunDirection.value.copy(this.sunDir);
    this.skyUniforms.uSunGlowColor.value.copy(this.tmpSunCol);
    this.skyUniforms.uSunGlowStrength.value =
      Math.max(0.05, Math.min(1.0, sunElev * 1.4 + 0.35)) * (1.0 - this.rainIntensity * 0.6);

    this.sunDiscMat.color.copy(this.tmpSunCol);
    this.sunHaloMat.color.copy(this.tmpSunCol);
    this.sunHaloMat.opacity =
      Math.max(0.15, Math.min(0.85, sunElev + 0.45)) * (1.0 - this.rainIntensity * 0.65);

    // Twinkling stars at night (dimmed by rain cloud cover)
    this.starsMat.opacity =
      scalars.starOpacity * (0.82 + Math.sin(time * 2.1) * 0.18) * (1.0 - this.rainIntensity * 0.85);
    this.starsPoints.rotation.y = time * 0.004;

    // 6. Update Scene Fog, Exposure & 3-Point Sunlight / Moonlight
    if (scene.fog instanceof THREE.FogExp2) {
      scene.fog.color.copy(this.tmpFog);
      scene.fog.density = fogDensity * (1.0 + this.rainIntensity * 0.55);
    }
    renderer.toneMappingExposure = scalars.exposure * (1.0 - this.rainIntensity * 0.1);

    // Key directional light follows Sun during day, Moon during night (always elevated enough for crisp shadows)
    const activeLightDirX = this.isNight ? moonDirX : this.sunDir.x;
    const activeLightDirY = Math.max(0.28, this.isNight ? moonDirY : this.sunDir.y);
    const activeLightDirZ = this.isNight ? moonDirZ : this.sunDir.z;

    dirLight.color.copy(this.tmpSunCol);
    dirLight.intensity = scalars.dirIntensity * (1.0 - this.rainIntensity * 0.38);
    dirLight.position.set(
      anchorPos.x + activeLightDirX * 38,
      anchorPos.y + activeLightDirY * 42,
      anchorPos.z + activeLightDirZ * 38
    );
    dirLight.target.position.set(anchorPos.x, anchorPos.y, anchorPos.z);
    dirLight.target.updateMatrixWorld();

    hemiLight.color.copy(this.tmpHemiSky);
    hemiLight.groundColor.copy(this.tmpHemiGround);
    hemiLight.intensity = scalars.hemiIntensity * (1.0 - this.rainIntensity * 0.18);

    rimLight.intensity = scalars.rimIntensity;
    rimLight.color.copy(this.isNight ? this.tmpSunCol : this.tmpHemiSky);

    // 7. Move 3D Clouds with Realistic Wind Drift & Tint by Time of Day / Storm
    this.cloudMat.color.copy(this.tmpCloudTint);
    const wrapRange = 175;
    for (let i = 0; i < this.cloudClusters.length; i++) {
      const c = this.cloudClusters[i];
      c.offsetX += c.speed * (0.75 + this.windStrength * 0.55) * dt;
      if (c.offsetX > wrapRange) {
        c.offsetX = -wrapRange;
      }
      c.group.position.set(
        c.offsetX,
        c.altitude + Math.sin(time * 0.4 + c.driftPhase) * 0.8,
        c.offsetZ + Math.cos(time * 0.25 + c.driftPhase) * 2.5
      );
    }

    // 8. Animate 3D Rain Streaks around Anchor when Raining
    this.rainLines.visible = this.rainIntensity > 0.03;
    if (this.rainLines.visible) {
      this.rainMat.opacity = this.rainIntensity * 0.52;
      const fallSpeed = 28.0 + this.windStrength * 4.0;
      const slantX = -3.8 * this.windStrength;
      const posAttr = this.rainLines.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < this.rainCount; i++) {
        const idx = i * 6;
        let rx = this.rainPositions[idx] + slantX * dt;
        let ry = this.rainPositions[idx + 1] - fallSpeed * dt;
        let rz = this.rainPositions[idx + 2] - 1.4 * dt;

        if (ry < 0) {
          ry = 22 + Math.random() * 4;
          rx = (Math.random() - 0.5) * 44;
          rz = (Math.random() - 0.5) * 44;
        }
        if (rx < -22) rx += 44;
        if (rz < -22) rz += 44;

        this.rainPositions[idx] = rx;
        this.rainPositions[idx + 1] = ry;
        this.rainPositions[idx + 2] = rz;
        this.rainPositions[idx + 3] = rx - 0.14 * this.windStrength;
        this.rainPositions[idx + 4] = ry - 0.95;
        this.rainPositions[idx + 5] = rz - 0.08;
      }
      posAttr.needsUpdate = true;
    }
  }
}
