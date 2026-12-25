/**
 * Sunstone Island - 3D Battle World Combat & Enemy AI Manager
 * Operates exclusively inside Explore / Battle World mode so Endless Runner stays 100% untouched.
 */
import * as THREE from 'three';
import { BattleWorldStats } from '../../types/game';
import { SoundEffects } from '../audio/SoundEffects';
import { OpenWorldInstance } from './OpenWorldBuilder';
import { EXPANDED_ENEMY_SPAWNS } from './OpenWorldRegions';
import { BeastModelInstance, buildBeastModel } from './ProceduralAssets';

type EnemyAIState = 'PATROL' | 'CHASE' | 'WINDUP' | 'STRIKE' | 'STAGGER' | 'COOLDOWN' | 'DEAD';

interface EnemySpawnSpec {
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

interface BattleEnemy {
  spec: EnemySpawnSpec;
  model: BeastModelInstance;
  hpBarGroup: THREE.Group;
  hpFillMesh: THREE.Mesh;
  hpFillMat: THREE.MeshBasicMaterial;
  telegraphRing: THREE.Mesh;
  telegraphMat: THREE.MeshBasicMaterial;
  x: number;
  y: number;
  z: number;
  velX: number;
  velZ: number;
  yaw: number;
  hp: number;
  maxHp: number;
  state: EnemyAIState;
  stateTimer: number;
  patrolAngle: number;
  hitFlashTimer: number;
  attackDidHit: boolean;
}

interface HitSpark {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

const ISLAND_ENEMY_SPAWNS: EnemySpawnSpec[] = [
  {
    id: 'beach_marauder',
    name: 'Coral Beach Marauder',
    x: -2.5,
    z: 24.5,
    patrolRadius: 3.5,
    baseHp: 85,
    damage: 12,
    speed: 4.3,
    scale: 0.9,
    rewardCoins: 8,
    isBoss: false,
  },
  {
    id: 'bridge_warden',
    name: 'River Bridge Warden',
    x: 11.2,
    z: 0.5,
    patrolRadius: 2.8,
    baseHp: 105,
    damage: 14,
    speed: 4.4,
    scale: 0.95,
    rewardCoins: 10,
    isBoss: false,
  },
  {
    id: 'harbor_raider',
    name: 'Harbor Coast Raider',
    x: -11.5,
    z: 20.0,
    patrolRadius: 3.2,
    baseHp: 90,
    damage: 12,
    speed: 4.5,
    scale: 0.9,
    rewardCoins: 8,
    isBoss: false,
  },
  {
    id: 'lake_ravager',
    name: 'Lake Meadow Ravager',
    x: -17.5,
    z: 6.5,
    patrolRadius: 3.8,
    baseHp: 100,
    damage: 13,
    speed: 4.6,
    scale: 0.94,
    rewardCoins: 10,
    isBoss: false,
  },
  {
    id: 'forest_stalker',
    name: 'Emerald Forest Stalker',
    x: 32.5,
    z: -4.5,
    patrolRadius: 3.8,
    baseHp: 115,
    damage: 15,
    speed: 4.8,
    scale: 0.98,
    rewardCoins: 12,
    isBoss: false,
  },
  {
    id: 'temple_warlord',
    name: 'Wumpus Temple Warlord',
    x: 0.0,
    z: -14.2,
    patrolRadius: 2.6,
    baseHp: 190,
    damage: 20,
    speed: 4.7,
    scale: 1.24,
    rewardCoins: 25,
    isBoss: true,
  },
  ...EXPANDED_ENEMY_SPAWNS,
];

const sharedHpBgGeo = new THREE.PlaneGeometry(1.42, 0.16);
const sharedHpBgMat = new THREE.MeshBasicMaterial({
  color: 0x090d16,
  transparent: true,
  opacity: 0.82,
  side: THREE.DoubleSide,
});
const sharedHpFillGeo = new THREE.PlaneGeometry(1.32, 0.1);
const sharedTelegraphGeo = new THREE.RingGeometry(1.05, 1.38, 24);
sharedTelegraphGeo.rotateX(-Math.PI / 2);
const sharedSparkGeo = new THREE.OctahedronGeometry(0.11, 0);

export interface BattleUpdateResult {
  coinsEarned: number;
  feedbackText: string | null;
  playerDied: boolean;
  killerName: string | null;
}

export class BattleWorldManager {
  public readonly group = new THREE.Group();
  private openWorld: OpenWorldInstance;
  private enemies: BattleEnemy[] = [];
  private sparks: HitSpark[] = [];
  private readonly sparkMatGold = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
  private readonly sparkMatCyan = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  private readonly sparkMatRed = new THREE.MeshBasicMaterial({ color: 0xef4444 });

  // Player Combat Stats
  private hp = 100;
  private readonly maxHp = 100;
  private stamina = 100;
  private readonly maxStamina = 100;
  private isBlocking = false;
  private attackCooldown = 0;
  private specialCooldown = 0;
  private comboStep = 0;
  private comboResetTimer = 0;
  private playerInvulnTimer = 0;
  private playerDead = false;
  private lastAttackerName: string | null = null;

  // Progression & Targeting
  private enemiesDefeated = 0;
  private wave = 1;
  private waveRespawnTimer = 0;
  private targetEnemy: BattleEnemy | null = null;
  private targetDisplayTimer = 0;
  private battleStatus: string | null = null;
  private battleStatusTimer = 0;
  private frameCounter = 0;

  constructor(openWorld: OpenWorldInstance) {
    this.openWorld = openWorld;
    this.group.name = 'battle_world_entities';
    this.initSparkPool();
    this.spawnWave(1);
  }

  private initSparkPool() {
    for (let i = 0; i < 24; i++) {
      const mat = i % 3 === 0 ? this.sparkMatGold : i % 3 === 1 ? this.sparkMatCyan : this.sparkMatRed;
      const mesh = new THREE.Mesh(sharedSparkGeo, mat);
      mesh.visible = false;
      this.group.add(mesh);
      this.sparks.push({ mesh, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 0.35 });
    }
  }

  private emitSparks(x: number, y: number, z: number, count: number) {
    let spawned = 0;
    for (let i = 0; i < this.sparks.length && spawned < count; i++) {
      const s = this.sparks[i];
      if (s.life <= 0) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 2.6 + Math.random() * 4.2;
        s.mesh.position.set(x, y, z);
        s.mesh.visible = true;
        s.mesh.scale.setScalar(0.8 + Math.random() * 0.7);
        s.vx = Math.cos(angle) * speed;
        s.vy = 2.2 + Math.random() * 3.8;
        s.vz = Math.sin(angle) * speed;
        s.maxLife = 0.28 + Math.random() * 0.16;
        s.life = s.maxLife;
        spawned++;
      }
    }
  }

  public resetForSession() {
    this.hp = this.maxHp;
    this.stamina = this.maxStamina;
    this.isBlocking = false;
    this.attackCooldown = 0;
    this.specialCooldown = 0;
    this.comboStep = 0;
    this.comboResetTimer = 0;
    this.playerInvulnTimer = 0;
    this.playerDead = false;
    this.lastAttackerName = null;
    this.enemiesDefeated = 0;
    this.wave = 1;
    this.waveRespawnTimer = 0;
    this.targetEnemy = null;
    this.targetDisplayTimer = 0;
    this.battleStatus = 'Battle Ready! Defeat Island Raiders & Wumpus Warlord';
    this.battleStatusTimer = 3.5;
    this.spawnWave(1);
  }

  private clearEnemies() {
    for (const enemy of this.enemies) {
      this.group.remove(enemy.model.group);
      this.group.remove(enemy.hpBarGroup);
      this.group.remove(enemy.telegraphRing);
      enemy.hpFillMat.dispose();
      enemy.telegraphMat.dispose();
    }
    this.enemies = [];
  }

  private spawnWave(waveNum: number) {
    const hpScale = 1 + (waveNum - 1) * 0.18;

    // Reuse existing pooled enemy rigs across waves to prevent GPU memory leaks & frame hitches
    if (this.enemies.length === ISLAND_ENEMY_SPAWNS.length) {
      for (let i = 0; i < ISLAND_ENEMY_SPAWNS.length; i++) {
        const spec = ISLAND_ENEMY_SPAWNS[i];
        const enemy = this.enemies[i];
        const surface = this.openWorld.sampleSurface(spec.x, spec.z, 6);
        const sy = surface.groundY;
        const maxHp = Math.round(spec.baseHp * hpScale);

        enemy.spec = spec;
        enemy.x = spec.x;
        enemy.y = sy;
        enemy.z = spec.z;
        enemy.velX = 0;
        enemy.velZ = 0;
        enemy.yaw = i * 1.1;
        enemy.hp = maxHp;
        enemy.maxHp = maxHp;
        enemy.state = 'PATROL';
        enemy.stateTimer = 0;
        enemy.patrolAngle = i * 1.2;
        enemy.hitFlashTimer = 0;
        enemy.attackDidHit = false;

        enemy.model.group.visible = true;
        enemy.model.group.position.set(spec.x, sy, spec.z);
        enemy.model.group.rotation.set(0, enemy.yaw, 0);
        enemy.model.group.scale.setScalar(spec.scale);

        enemy.hpBarGroup.visible = false;
        enemy.hpBarGroup.position.set(spec.x, sy + 2.85 * spec.scale, spec.z);
        enemy.hpFillMesh.scale.x = 1;
        enemy.hpFillMesh.position.x = 0;

        enemy.telegraphRing.visible = false;
        enemy.telegraphRing.position.set(spec.x, sy + 0.08, spec.z);
        enemy.telegraphMat.opacity = 0;
      }
      return;
    }

    this.clearEnemies();

    for (let i = 0; i < ISLAND_ENEMY_SPAWNS.length; i++) {
      const spec = ISLAND_ENEMY_SPAWNS[i];
      const model = buildBeastModel();
      model.group.scale.setScalar(spec.scale);
      const surface = this.openWorld.sampleSurface(spec.x, spec.z, 6);
      const sy = surface.groundY;
      model.group.position.set(spec.x, sy, spec.z);
      this.group.add(model.group);

      // Overhead Health Bar
      const hpBarGroup = new THREE.Group();
      hpBarGroup.position.set(spec.x, sy + 2.85 * spec.scale, spec.z);
      const bgMesh = new THREE.Mesh(sharedHpBgGeo, sharedHpBgMat);
      hpBarGroup.add(bgMesh);

      const hpFillMat = new THREE.MeshBasicMaterial({
        color: spec.isBoss ? 0xf59e0b : 0xef4444,
        side: THREE.DoubleSide,
      });
      const hpFillMesh = new THREE.Mesh(sharedHpFillGeo, hpFillMat);
      hpFillMesh.position.z = 0.01;
      hpBarGroup.add(hpFillMesh);
      hpBarGroup.visible = false;
      this.group.add(hpBarGroup);

      // Grounded Attack Telegraph Ring
      const telegraphMat = new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const telegraphRing = new THREE.Mesh(sharedTelegraphGeo, telegraphMat);
      telegraphRing.position.set(spec.x, sy + 0.08, spec.z);
      telegraphRing.visible = false;
      this.group.add(telegraphRing);

      const maxHp = Math.round(spec.baseHp * hpScale);
      this.enemies.push({
        spec,
        model,
        hpBarGroup,
        hpFillMesh,
        hpFillMat,
        telegraphRing,
        telegraphMat,
        x: spec.x,
        y: sy,
        z: spec.z,
        velX: 0,
        velZ: 0,
        yaw: i * 1.1,
        hp: maxHp,
        maxHp,
        state: 'PATROL',
        stateTimer: 0,
        patrolAngle: i * 1.2,
        hitFlashTimer: 0,
        attackDidHit: false,
      });
    }
  }

  public setBlocking(blocking: boolean) {
    this.isBlocking = !this.playerDead && blocking && this.stamina > 4;
  }

  public healPlayer(amount: number) {
    if (this.playerDead) return;
    this.hp = Math.min(this.maxHp, this.hp + amount);
    this.stamina = Math.min(this.maxStamina, this.stamina + amount * 0.5);
  }

  /**
   * Executes a smooth melee combo strike or special whirlwind slash.
   * Returns auto-aim yaw & lunge impulse so combat feels responsive and easy.
   */
  public performPlayerAttack(
    playerX: number,
    playerY: number,
    playerZ: number,
    currentYaw: number,
    isSpecial: boolean
  ): {
    triggered: boolean;
    comboStep: number;
    targetYaw: number;
    lungeDist: number;
    coinsEarned: number;
    feedbackText: string | null;
  } {
    if (this.playerDead) {
      return { triggered: false, comboStep: 1, targetYaw: currentYaw, lungeDist: 0, coinsEarned: 0, feedbackText: null };
    }
    if (isSpecial) {
      if (this.specialCooldown > 0 || this.stamina < 28) {
        this.setStatus(
          this.specialCooldown > 0
            ? `Power Slash recharging (${this.specialCooldown.toFixed(1)}s)`
            : 'Need more stamina for Power Slash!',
          1.4
        );
        return { triggered: false, comboStep: 1, targetYaw: currentYaw, lungeDist: 0, coinsEarned: 0, feedbackText: null };
      }
      this.specialCooldown = 3.2;
      this.attackCooldown = 0.42;
      this.stamina = Math.max(0, this.stamina - 28);
      this.isBlocking = false;
    } else {
      if (this.attackCooldown > 0) {
        return { triggered: false, comboStep: this.comboStep || 1, targetYaw: currentYaw, lungeDist: 0, coinsEarned: 0, feedbackText: null };
      }
      this.attackCooldown = 0.28;
      this.comboStep = this.comboResetTimer > 0 ? (this.comboStep % 3) + 1 : 1;
      this.comboResetTimer = 1.1;
      this.isBlocking = false;
    }

    // Gentle Auto-Aim toward nearest living enemy within 5.2m for effortless combat
    let nearest: BattleEnemy | null = null;
    let nearestDist = 5.2;
    for (const enemy of this.enemies) {
      if (enemy.state === 'DEAD') continue;
      const d = Math.hypot(enemy.x - playerX, enemy.z - playerZ);
      if (d < nearestDist) {
        nearestDist = d;
        nearest = enemy;
      }
    }

    const targetYaw = nearest ? Math.atan2(nearest.x - playerX, nearest.z - playerZ) : currentYaw;
    const lungeDist = nearest && nearestDist > 1.7 ? Math.min(1.1, nearestDist - 1.45) : 0.45;
    const atkX = playerX + Math.sin(targetYaw) * lungeDist;
    const atkZ = playerZ + Math.cos(targetYaw) * lungeDist;

    SoundEffects.playSwordSlash(this.comboStep, isSpecial);

    const strikeRange = isSpecial ? 4.4 : 3.25;
    const baseDamage = isSpecial ? 60 : this.comboStep === 3 ? 38 : 26;
    let hitAny = false;
    let coinsEarned = 0;
    let defeatedName: string | null = null;

    for (const enemy of this.enemies) {
      if (enemy.state === 'DEAD') continue;
      const dx = enemy.x - atkX;
      const dz = enemy.z - atkZ;
      const dist = Math.hypot(dx, dz);
      const dy = Math.abs(enemy.y - playerY);
      if (dist <= strikeRange && dy < 2.6) {
        // Directional check for standard slash (generous 210 deg arc)
        if (!isSpecial && dist > 1.2) {
          const toEnemyX = dx / Math.max(0.001, dist);
          const toEnemyZ = dz / Math.max(0.001, dist);
          const fwdX = Math.sin(targetYaw);
          const fwdZ = Math.cos(targetYaw);
          const dot = toEnemyX * fwdX + toEnemyZ * fwdZ;
          if (dot < -0.25) continue;
        }

        hitAny = true;
        enemy.hp = Math.max(0, enemy.hp - baseDamage);
        enemy.hitFlashTimer = 0.2;
        this.targetEnemy = enemy;
        this.targetDisplayTimer = 5.0;

        const knockDist = Math.max(0.001, Math.hypot(enemy.x - playerX, enemy.z - playerZ));
        const knockForce = isSpecial ? 9.5 : this.comboStep === 3 ? 7.2 : 4.8;
        enemy.velX = ((enemy.x - playerX) / knockDist) * knockForce;
        enemy.velZ = ((enemy.z - playerZ) / knockDist) * knockForce;

        this.emitSparks(enemy.x, enemy.y + 1.25, enemy.z, isSpecial ? 10 : 6);

        if (enemy.hp <= 0) {
          enemy.state = 'DEAD';
          enemy.stateTimer = 0.9;
          enemy.telegraphRing.visible = false;
          enemy.hpBarGroup.visible = false;
          this.enemiesDefeated += 1;
          coinsEarned += enemy.spec.rewardCoins;
          defeatedName = enemy.spec.name;
          const koHeal = enemy.spec.isBoss ? 20 : 8;
          this.healPlayer(koHeal);
          this.stamina = Math.min(this.maxStamina, this.stamina + 12);
          this.emitSparks(enemy.x, enemy.y + 1.4, enemy.z, 12);
          SoundEffects.playBeastRoar();
          SoundEffects.playCoin(enemy.spec.isBoss ? 5 : 2);
        } else {
          enemy.state = 'STAGGER';
          enemy.stateTimer = isSpecial ? 0.45 : 0.28;
          enemy.telegraphRing.visible = false;
        }
      }
    }

    if (hitAny) {
      SoundEffects.playEnemyHit(isSpecial || this.comboStep === 3);
    }

    const feedbackText = defeatedName
      ? `Defeated ${defeatedName}! (+${coinsEarned} Gold, +HP)`
      : null;
    if (feedbackText) {
      this.setStatus(feedbackText, 3.0);
    }

    return {
      triggered: true,
      comboStep: this.comboStep,
      targetYaw,
      lungeDist,
      coinsEarned,
      feedbackText,
    };
  }

  private setStatus(msg: string, sec: number) {
    this.battleStatus = msg;
    this.battleStatusTimer = sec;
  }

  public update(
    dt: number,
    time: number,
    playerX: number,
    playerY: number,
    playerZ: number,
    camPos: THREE.Vector3,
    onPlayerHurt: (damage: number, blocked: boolean) => void
  ): BattleUpdateResult {
    let coinsEarned = 0;
    let feedbackText: string | null = null;
    let playerDied = false;
    this.frameCounter = (this.frameCounter + 1) & 0x3ff;

    if (this.attackCooldown > 0) this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    if (this.specialCooldown > 0) this.specialCooldown = Math.max(0, this.specialCooldown - dt);
    if (this.comboResetTimer > 0) {
      this.comboResetTimer = Math.max(0, this.comboResetTimer - dt);
      if (this.comboResetTimer === 0) this.comboStep = 0;
    }
    if (this.playerInvulnTimer > 0) this.playerInvulnTimer = Math.max(0, this.playerInvulnTimer - dt);
    if (this.targetDisplayTimer > 0) {
      this.targetDisplayTimer = Math.max(0, this.targetDisplayTimer - dt);
      if (this.targetDisplayTimer === 0) this.targetEnemy = null;
    }
    if (this.battleStatusTimer > 0) {
      this.battleStatusTimer = Math.max(0, this.battleStatusTimer - dt);
      if (this.battleStatusTimer === 0) this.battleStatus = null;
    }

    const anyEnemyEngaged =
      !this.playerDead &&
      this.enemies.some((e) => e.state !== 'DEAD' && e.state !== 'PATROL');

    // Stamina drain while holding block, smooth regen otherwise
    if (this.isBlocking) {
      this.stamina = Math.max(0, this.stamina - 14 * dt);
      if (this.stamina <= 0) this.isBlocking = false;
    } else if (!this.playerDead) {
      this.stamina = Math.min(this.maxStamina, this.stamina + 22 * dt);
      // Gentle out-of-combat HP recovery only when no enemy is chasing/attacking
      if (!anyEnemyEngaged && this.targetDisplayTimer <= 0 && this.hp < this.maxHp) {
        this.hp = Math.min(this.maxHp, this.hp + 3.5 * dt);
      }
    }

    // Update Hit Spark Particles
    for (let i = 0; i < this.sparks.length; i++) {
      const s = this.sparks[i];
      if (s.life > 0) {
        s.life -= dt;
        if (s.life <= 0) {
          s.mesh.visible = false;
        } else {
          s.vy -= 14 * dt;
          s.mesh.position.x += s.vx * dt;
          s.mesh.position.y += s.vy * dt;
          s.mesh.position.z += s.vz * dt;
          s.mesh.rotation.x += 9 * dt;
          s.mesh.rotation.y += 11 * dt;
          s.mesh.scale.setScalar(Math.max(0.1, s.life / s.maxLife));
        }
      }
    }

    let livingCount = 0;
    let activeAttackers = 0;
    for (let i = 0; i < this.enemies.length; i++) {
      const st = this.enemies[i].state;
      if (st === 'WINDUP' || st === 'STRIKE') activeAttackers++;
    }

    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (e.state === 'DEAD') {
        if (e.stateTimer > 0) {
          e.stateTimer = Math.max(0, e.stateTimer - dt);
          const fall = 1 - e.stateTimer / 0.9;
          e.model.group.rotation.x = fall * (Math.PI * 0.48);
          e.model.group.scale.setScalar(Math.max(0.01, e.spec.scale * (1 - fall * 0.75)));
          if (e.stateTimer <= 0) {
            e.model.group.visible = false;
          }
        }
        continue;
      }

      livingCount++;
      const dx = playerX - e.x;
      const dz = playerZ - e.z;
      const distToPlayer = Math.hypot(dx, dz);
      const aggroRange = e.spec.isBoss ? 12.2 : 10.2;

      // Apply knockback damping
      e.velX = THREE.MathUtils.damp(e.velX, 0, 9.0, dt);
      e.velZ = THREE.MathUtils.damp(e.velZ, 0, 9.0, dt);

      let moveSpeed = 0;
      let wishX = 0;
      let wishZ = 0;
      let isLunging = false;

      if (e.state === 'STAGGER') {
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) {
          e.state = 'CHASE';
        }
      } else if (e.state === 'WINDUP') {
        e.stateTimer -= dt;
        e.yaw = Math.atan2(dx, dz);
        e.telegraphRing.visible = true;
        const pulse = 1.0 + Math.sin(time * 24) * 0.14;
        e.telegraphRing.scale.setScalar(pulse);
        e.telegraphMat.opacity = 0.75;
        e.telegraphMat.color.setHex(e.stateTimer < 0.24 ? 0xef4444 : 0xf59e0b);
        isLunging = true;

        if (e.stateTimer <= 0) {
          e.state = 'STRIKE';
          e.stateTimer = 0.28;
          e.attackDidHit = false;
          e.velX = Math.sin(e.yaw) * 6.0;
          e.velZ = Math.cos(e.yaw) * 6.0;
          e.telegraphRing.visible = false;
        }
      } else if (e.state === 'STRIKE') {
        e.stateTimer -= dt;
        isLunging = true;
        const strikeReach = e.spec.isBoss ? 2.75 : 2.3;
        if (!e.attackDidHit && !this.playerDead && distToPlayer <= strikeReach && Math.abs(playerY - e.y) < 1.9) {
          e.attackDidHit = true;
          if (this.playerInvulnTimer <= 0) {
            this.playerInvulnTimer = 0.85;
            this.lastAttackerName = e.spec.name;
            if (this.isBlocking) {
              const chipDmg = Math.max(2, Math.round(e.spec.damage * 0.2));
              this.hp = Math.max(0, this.hp - chipDmg);
              this.stamina = Math.max(0, this.stamina - 15);
              this.emitSparks(playerX, playerY + 1.15, playerZ, 7);
              SoundEffects.playBlockParry();
              onPlayerHurt(chipDmg, true);
              this.setStatus(`Shield Blocked! (-${chipDmg} HP)`, 1.5);
            } else {
              this.hp = Math.max(0, this.hp - e.spec.damage);
              this.emitSparks(playerX, playerY + 1.1, playerZ, 8);
              SoundEffects.playWallHit();
              onPlayerHurt(e.spec.damage, false);
              this.setStatus(`${e.spec.name} hit you! (-${e.spec.damage} HP)`, 1.8);
            }
            this.targetEnemy = e;
            this.targetDisplayTimer = 5.0;
          }
        }
        if (e.stateTimer <= 0) {
          e.state = 'COOLDOWN';
          e.stateTimer = 1.35;
          activeAttackers = Math.max(0, activeAttackers - 1);
        }
      } else if (e.state === 'COOLDOWN') {
        e.stateTimer -= dt;
        e.yaw = Math.atan2(dx, dz);
        if (e.stateTimer <= 0) {
          e.state = !this.playerDead && distToPlayer < aggroRange ? 'CHASE' : 'PATROL';
        }
      } else if (!this.playerDead && distToPlayer < aggroRange) {
        e.state = 'CHASE';
        e.yaw = Math.atan2(dx, dz);
        const attackTriggerDist = e.spec.isBoss ? 2.5 : 2.1;
        if (distToPlayer <= attackTriggerDist && activeAttackers < 1) {
          e.state = 'WINDUP';
          e.stateTimer = 0.72;
          activeAttackers++;
        } else if (distToPlayer < 4.2 && activeAttackers >= 1) {
          // Circle smoothly while another enemy is attacking instead of piling onto the player
          const invD = 1 / Math.max(0.001, distToPlayer);
          const strafeSign = i % 2 === 0 ? 1 : -1;
          wishX = (-dz * invD) * strafeSign;
          wishZ = (dx * invD) * strafeSign;
          moveSpeed = e.spec.speed * 0.45;
        } else {
          wishX = dx / Math.max(0.001, distToPlayer);
          wishZ = dz / Math.max(0.001, distToPlayer);
          moveSpeed = e.spec.speed;
        }
      } else {
        e.state = 'PATROL';
        e.telegraphRing.visible = false;
        // Distance LOD: skip per-frame patrol physics/animation for faraway enemies (>55m)
        if (distToPlayer > 55 && ((i + this.frameCounter) & 3) !== 0) {
          if (e.hpBarGroup.visible) e.hpBarGroup.visible = false;
          continue;
        }
        e.patrolAngle += dt * 0.55;
        const targetPx = e.spec.x + Math.cos(e.patrolAngle) * e.spec.patrolRadius;
        const targetPz = e.spec.z + Math.sin(e.patrolAngle) * e.spec.patrolRadius;
        const pdx = targetPx - e.x;
        const pdz = targetPz - e.z;
        const pDist = Math.hypot(pdx, pdz);
        if (pDist > 0.2) {
          wishX = pdx / pDist;
          wishZ = pdz / pDist;
          e.yaw = Math.atan2(wishX, wishZ);
          moveSpeed = e.spec.speed * 0.42;
        }
      }

      // Soft separation so enemies stay clearly readable and don't stack into one dark blob
      let sepX = 0;
      let sepZ = 0;
      if (e.state !== 'PATROL') {
        for (let j = 0; j < this.enemies.length; j++) {
          if (j === i) continue;
          const other = this.enemies[j];
          if (other.state === 'DEAD') continue;
          const sx = e.x - other.x;
          const sz = e.z - other.z;
          const sDistSq = sx * sx + sz * sz;
          const minSep = (e.spec.scale + other.spec.scale) * 1.15;
          if (sDistSq > 0.0001 && sDistSq < minSep * minSep) {
            const sDist = Math.sqrt(sDistSq);
            const push = (minSep - sDist) * 2.2;
            sepX += (sx / sDist) * push;
            sepZ += (sz / sDist) * push;
          }
        }
      }

      const candX = e.x + (wishX * moveSpeed + e.velX + sepX) * dt;
      const candZ = e.z + (wishZ * moveSpeed + e.velZ + sepZ) * dt;
      const surface = this.openWorld.sampleSurface(candX, candZ, e.y + 0.5);
      if (!surface.isBlockedDeepWater && surface.groundY - e.y <= 1.0) {
        const col = this.openWorld.resolveCollision(candX, candZ, surface.groundY, 0.55 * e.spec.scale);
        if (col.hit) {
          const postColSurface = this.openWorld.sampleSurface(col.x, col.z, e.y + 0.5);
          if (!postColSurface.isBlockedDeepWater) {
            e.x = col.x;
            e.z = col.z;
            e.y = THREE.MathUtils.damp(e.y, postColSurface.groundY, 16.0, dt);
          }
        } else {
          e.x = col.x;
          e.z = col.z;
          e.y = THREE.MathUtils.damp(e.y, surface.groundY, 16.0, dt);
        }
      }

      // Hit recoil shake
      let scaleMod = e.spec.scale;
      if (e.hitFlashTimer > 0) {
        e.hitFlashTimer = Math.max(0, e.hitFlashTimer - dt);
        scaleMod *= 1 + (e.hitFlashTimer / 0.2) * 0.08;
      }

      e.model.group.position.set(e.x, e.y, e.z);
      e.model.group.rotation.set(0, e.yaw, 0);
      e.model.group.scale.setScalar(scaleMod);

      if (distToPlayer < 68 || e.state !== 'PATROL') {
        const animSpeed =
          e.state === 'PATROL'
            ? 0.45
            : e.state === 'CHASE'
            ? 0.95
            : e.state === 'STRIKE'
            ? 1.4
            : 0.25;
        e.model.animateChase(time + i * 0.7, animSpeed, isLunging);
      }

      e.telegraphRing.position.set(e.x, e.y + 0.08, e.z);

      // Update Overhead Health Bar when damaged or within 15m
      const showHp = distToPlayer < 15.0 || (e.hp < e.maxHp && distToPlayer < 45.0);
      e.hpBarGroup.visible = showHp;
      if (showHp) {
        const hpRatio = Math.max(0.001, e.hp / e.maxHp);
        e.hpBarGroup.position.set(e.x, e.y + 2.85 * e.spec.scale, e.z);
        e.hpBarGroup.lookAt(camPos.x, e.y + 2.85 * e.spec.scale, camPos.z);
        e.hpFillMesh.scale.x = hpRatio;
        e.hpFillMesh.position.x = -0.66 * (1 - hpRatio);
      }
    }

    // Trigger Player Death -> Game Over once Health Credits reach 0
    if (!this.playerDead && this.hp <= 0) {
      this.hp = 0;
      this.playerDead = true;
      this.isBlocking = false;
      playerDied = true;
      for (const e of this.enemies) {
        e.telegraphRing.visible = false;
        if (e.state === 'WINDUP' || e.state === 'STRIKE' || e.state === 'CHASE') {
          e.state = 'PATROL';
        }
      }
      feedbackText = 'HEALTH DEPLETED! YOU WERE DEFEATED!';
      this.setStatus(feedbackText, 3.0);
    }

    // Check Wave Cleared!
    if (!this.playerDead && livingCount === 0) {
      if (this.waveRespawnTimer <= 0) {
        this.waveRespawnTimer = 2.8;
        coinsEarned += 20;
        this.healPlayer(40);
        SoundEffects.playVictoryWave();
        feedbackText = `Wave ${this.wave} Cleared! +20 Gold & +40 HP!`;
        this.setStatus(`Wave ${this.wave} Cleared! Next Wave Incoming...`, 2.8);
      } else {
        this.waveRespawnTimer -= dt;
        if (this.waveRespawnTimer <= 0) {
          this.wave += 1;
          this.spawnWave(this.wave);
          this.setStatus(`Wave ${this.wave} Started!`, 2.6);
        }
      }
    }

    return { coinsEarned, feedbackText, playerDied, killerName: this.lastAttackerName };
  }

  public getStats(): BattleWorldStats {
    const activeCount = this.enemies.filter((e) => e.state !== 'DEAD').length;
    return {
      hp: Math.round(this.hp),
      maxHp: this.maxHp,
      stamina: Math.round(this.stamina),
      maxStamina: this.maxStamina,
      enemiesDefeated: this.enemiesDefeated,
      activeEnemies: activeCount,
      wave: this.wave,
      comboCount: this.comboStep,
      isBlocking: this.isBlocking,
      specialCooldown: Number(this.specialCooldown.toFixed(1)),
      targetEnemyName: this.targetEnemy && this.targetEnemy.state !== 'DEAD' ? this.targetEnemy.spec.name : null,
      targetEnemyHp: this.targetEnemy ? this.targetEnemy.hp : 0,
      targetEnemyMaxHp: this.targetEnemy ? this.targetEnemy.maxHp : 1,
      battleStatus: this.battleStatus,
    };
  }
}
