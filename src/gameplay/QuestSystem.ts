import * as THREE from 'three';
import { SHARD_DEFINITIONS } from '../config/worldLayout';
import { QuestProgress, ShardDefinition, ShardId } from '../types/gameContracts';

const STORAGE_KEY = 'christmas_town_shards_v1';
const MAGNET_TRIGGER_RADIUS = 1.25;
const MAGNET_COLLECT_RADIUS = 0.36;
const MAGNET_PULL_SPEED = 11.5;
const LAUNCH_DURATION = 0.78;
const LAUNCH_ARC_HEIGHT = 1.35;
const COLLECT_BURST_DURATION = 0.52;

export interface ShardCollectEvent {
  shard: ShardDefinition;
  worldPos: THREE.Vector3;
  progress: QuestProgress;
  isFinaleNow: boolean;
}

interface ShardRuntime {
  readonly def: ShardDefinition;
  readonly restPos: THREE.Vector3;
  readonly root: THREE.Group;
  readonly visualGroup: THREE.Group;
  readonly crystalMesh: THREE.Mesh;
  readonly innerCrystalMesh: THREE.Mesh;
  readonly orbitRing: THREE.Mesh;
  readonly orbitSparkles: THREE.Group;
  readonly haloSprite: THREE.Sprite;
  readonly groundGlowMesh: THREE.Mesh;
  readonly hitTarget: THREE.Mesh;
  readonly phaseOffset: number;

  spawned: boolean;
  collected: boolean;

  // Parabolic launch animation
  isLaunching: boolean;
  launchElapsed: number;
  launchStart: THREE.Vector3;

  // Magnetic pull toward hero in Play mode
  isAttracting: boolean;
  attractElapsed: number;

  // Collection golden burst effect
  burstTimer: number;
  burstOrigin: THREE.Vector3;
  readonly burstGroup: THREE.Group;
  readonly burstRing: THREE.Mesh;
  readonly burstRingMat: THREE.MeshBasicMaterial;
  readonly burstHalo: THREE.Sprite;
  readonly burstHaloMat: THREE.SpriteMaterial;
  readonly burstMotes: { mesh: THREE.Mesh; dir: THREE.Vector3 }[];
}

function createGlowHaloTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const grad = ctx.createRadialGradient(
      size * 0.5,
      size * 0.5,
      2,
      size * 0.5,
      size * 0.5,
      size * 0.5,
    );
    grad.addColorStop(0.0, 'rgba(255, 252, 224, 0.98)');
    grad.addColorStop(0.28, 'rgba(255, 214, 102, 0.68)');
    grad.addColorStop(0.62, 'rgba(255, 174, 48, 0.22)');
    grad.addColorStop(1.0, 'rgba(255, 160, 32, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

/**
 * Manages the 7 collectible Starlight Shards scattered across Christmas Town:
 * sculpted glowing golden crystal octahedrons with orbiting sparkle rings,
 * parabolic pop-out spawning, Play-mode magnetic pickup, direct click collection,
 * celebratory golden burst VFX, and localStorage persistence.
 */
export class QuestSystem {
  public readonly group = new THREE.Group();
  public readonly shardHitTargets: THREE.Object3D[] = [];

  private readonly entries = new Map<ShardId, ShardRuntime>();
  private readonly orderedIds: ShardId[] = [];
  private readonly collectedSet = new Set<ShardId>();
  private readonly tempHeroTarget = new THREE.Vector3();
  private readonly tempDelta = new THREE.Vector3();

  private readonly haloTexture: THREE.CanvasTexture;
  private readonly crystalMaterial: THREE.MeshPhysicalMaterial;
  private readonly innerCrystalMaterial: THREE.MeshStandardMaterial;
  private readonly ringMaterial: THREE.MeshStandardMaterial;
  private readonly sparkleMaterial: THREE.MeshBasicMaterial;

  constructor() {
    this.group.name = 'StarlightQuestSystem';

    this.haloTexture = createGlowHaloTexture();

    this.crystalMaterial = new THREE.MeshPhysicalMaterial({
      color: '#ffdf6b',
      emissive: '#ffaa24',
      emissiveIntensity: 1.5,
      roughness: 0.14,
      metalness: 0.12,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      flatShading: true,
    });

    this.innerCrystalMaterial = new THREE.MeshStandardMaterial({
      color: '#fff8d9',
      emissive: '#ffe484',
      emissiveIntensity: 2.2,
      roughness: 0.2,
      metalness: 0.05,
    });

    this.ringMaterial = new THREE.MeshStandardMaterial({
      color: '#ffe082',
      emissive: '#ffbe42',
      emissiveIntensity: 1.35,
      roughness: 0.22,
      metalness: 0.72,
    });

    this.sparkleMaterial = new THREE.MeshBasicMaterial({
      color: '#fff6cc',
    });

    this.loadPersistedProgress();
    this.buildShardMeshes();
    this.syncHitTargets();
  }

  public getProgress(): QuestProgress {
    const collected = this.orderedIds.filter((id) => this.collectedSet.has(id));
    const total = this.orderedIds.length;
    return {
      collected,
      total,
      finaleUnlocked: collected.length >= total,
    };
  }

  public isCollected(id: ShardId): boolean {
    return this.collectedSet.has(id);
  }

  public isSpawned(id: ShardId): boolean {
    const entry = this.entries.get(id);
    return entry ? entry.spawned && !entry.collected : false;
  }

  public spawnShard(id: ShardId, launchFrom?: THREE.Vector3): boolean {
    const entry = this.entries.get(id);
    if (!entry || entry.collected || entry.spawned) {
      return false;
    }

    entry.spawned = true;
    entry.isAttracting = false;
    entry.attractElapsed = 0;
    entry.root.visible = true;
    entry.visualGroup.visible = true;
    entry.groundGlowMesh.visible = true;

    entry.isLaunching = true;
    entry.launchElapsed = 0;
    if (launchFrom) {
      entry.launchStart.copy(launchFrom);
    } else {
      entry.launchStart.set(entry.restPos.x, entry.restPos.y + 0.55, entry.restPos.z);
    }

    entry.root.position.copy(entry.launchStart);
    entry.visualGroup.scale.setScalar(0.12);

    this.syncHitTargets();
    return true;
  }

  public collectShardById(id: ShardId): ShardCollectEvent | null {
    const entry = this.entries.get(id);
    if (!entry || entry.collected) {
      return null;
    }

    const wasFinaleUnlocked = this.collectedSet.size >= this.orderedIds.length;
    const collectPos = entry.spawned
      ? entry.root.position.clone()
      : entry.restPos.clone();

    entry.collected = true;
    entry.spawned = false;
    entry.isLaunching = false;
    entry.isAttracting = false;
    entry.root.visible = false;
    entry.visualGroup.visible = false;
    entry.groundGlowMesh.visible = false;

    this.collectedSet.add(id);
    this.savePersistedProgress();
    this.syncHitTargets();

    // Launch golden starburst dissolve effect at collection site
    this.triggerBurst(entry, collectPos);

    const progress = this.getProgress();
    const isFinaleNow = !wasFinaleUnlocked && progress.finaleUnlocked;

    return {
      shard: entry.def,
      worldPos: collectPos,
      progress,
      isFinaleNow,
    };
  }

  public resetProgress(): void {
    this.collectedSet.clear();
    this.clearPersistedProgress();

    for (const entry of this.entries.values()) {
      entry.collected = false;
      entry.spawned = entry.def.initiallySpawned;
      entry.isLaunching = false;
      entry.launchElapsed = 0;
      entry.isAttracting = false;
      entry.attractElapsed = 0;
      entry.burstTimer = 0;

      entry.root.position.copy(entry.restPos);
      entry.root.visible = entry.spawned;
      entry.visualGroup.visible = entry.spawned;
      entry.visualGroup.scale.setScalar(1);
      entry.groundGlowMesh.visible = entry.spawned;
      entry.burstGroup.visible = false;
    }

    this.syncHitTargets();
  }

  public update(
    elapsed: number,
    dt: number,
    heroPos: THREE.Vector3,
    isPlayMode: boolean,
  ): ShardCollectEvent | null {
    const safeDt = Math.min(Math.max(dt, 0.0001), 0.08);
    let collectedEvent: ShardCollectEvent | null = null;

    this.tempHeroTarget.set(heroPos.x, heroPos.y + 0.68, heroPos.z);

    for (const entry of this.entries.values()) {
      // Update any active collection burst VFX regardless of collected state
      if (entry.burstTimer > 0) {
        this.updateBurst(entry, safeDt);
      }

      if (!entry.spawned || entry.collected) {
        continue;
      }

      // 1. Parabolic pop-out arc when newly spawned
      if (entry.isLaunching) {
        entry.launchElapsed += safeDt;
        const t = Math.min(1, entry.launchElapsed / LAUNCH_DURATION);
        const arc = Math.sin(t * Math.PI) * LAUNCH_ARC_HEIGHT;

        entry.root.position.lerpVectors(entry.launchStart, entry.restPos, t);
        entry.root.position.y += arc;

        const popScale = Math.max(0.12, easeOutBack(Math.min(1, t * 1.15)));
        entry.visualGroup.scale.setScalar(popScale);

        // Faster joyous launch spin
        entry.crystalMesh.rotation.y += safeDt * 7.5;
        entry.innerCrystalMesh.rotation.y -= safeDt * 5.0;
        entry.orbitRing.rotation.z += safeDt * 3.5;

        if (t >= 1) {
          entry.isLaunching = false;
          entry.root.position.copy(entry.restPos);
          entry.visualGroup.scale.setScalar(1);
        }
      }

      // 2. Play-mode proximity magnetic attraction & pickup
      const canMagnetize =
        isPlayMode && (!entry.isLaunching || entry.launchElapsed >= LAUNCH_DURATION * 0.72);

      if (canMagnetize && !entry.isAttracting) {
        const dx = heroPos.x - entry.root.position.x;
        const dz = heroPos.z - entry.root.position.z;
        const distXZ = Math.hypot(dx, dz);

        if (distXZ <= MAGNET_TRIGGER_RADIUS) {
          entry.isLaunching = false;
          entry.isAttracting = true;
          entry.attractElapsed = 0;
        }
      }

      if (entry.isAttracting) {
        entry.attractElapsed += safeDt;
        this.tempDelta.subVectors(this.tempHeroTarget, entry.root.position);
        const dist = this.tempDelta.length();
        const pullStep = (MAGNET_PULL_SPEED + entry.attractElapsed * 18) * safeDt;

        if (
          collectedEvent === null &&
          (dist <= MAGNET_COLLECT_RADIUS || pullStep >= dist || entry.attractElapsed > 0.45)
        ) {
          collectedEvent = this.collectShardById(entry.def.id);
          continue;
        }

        if (dist > 1e-4) {
          this.tempDelta.multiplyScalar(Math.min(1, pullStep / dist));
          entry.root.position.add(this.tempDelta);
        }

        // Excited pull spin & slight energetic pulse
        const shrink = THREE.MathUtils.clamp(dist / MAGNET_TRIGGER_RADIUS, 0.45, 1.15);
        entry.visualGroup.scale.setScalar(shrink);
        entry.crystalMesh.rotation.y += safeDt * 12.0;
        entry.orbitRing.rotation.z += safeDt * 6.5;
        entry.groundGlowMesh.visible = false;
        continue;
      }

      // 3. Resting idle float, gentle golden shimmer & orbiting sparkle ring
      const phase = elapsed * 2.1 + entry.phaseOffset;
      if (!entry.isLaunching) {
        entry.root.position.set(
          entry.restPos.x,
          entry.restPos.y + Math.sin(phase) * 0.13,
          entry.restPos.z,
        );
      }

      entry.crystalMesh.rotation.y = elapsed * 1.45 + entry.phaseOffset;
      entry.crystalMesh.rotation.z = Math.sin(phase * 0.7) * 0.08;
      entry.innerCrystalMesh.rotation.y = -elapsed * 2.1 + entry.phaseOffset;

      entry.orbitRing.rotation.z = elapsed * 1.15 + entry.phaseOffset;
      entry.orbitSparkles.rotation.y = elapsed * 2.4 + entry.phaseOffset;

      const haloPulse = 1.38 + Math.sin(elapsed * 3.4 + entry.phaseOffset) * 0.16;
      entry.haloSprite.scale.set(haloPulse, haloPulse, 1);

      // Keep soft golden ground pool pinned on snow surface below floating shard
      entry.groundGlowMesh.position.set(
        entry.root.position.x,
        0.024,
        entry.root.position.z,
      );
      const groundScale = 0.85 + Math.sin(phase) * 0.08;
      entry.groundGlowMesh.scale.set(groundScale, groundScale, 1);
    }

    return collectedEvent;
  }

  private buildShardMeshes(): void {
    const outerCrystalGeo = new THREE.OctahedronGeometry(0.24, 0);
    outerCrystalGeo.scale(0.82, 1.56, 0.82);

    const innerCrystalGeo = new THREE.OctahedronGeometry(0.13, 0);
    innerCrystalGeo.scale(0.76, 1.48, 0.76);

    const orbitRingGeo = new THREE.TorusGeometry(0.36, 0.015, 8, 32);
    const sparkleMoteGeo = new THREE.OctahedronGeometry(0.036, 0);
    const hitSphereGeo = new THREE.SphereGeometry(0.62, 12, 10);
    const hitMat = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const groundGlowGeo = new THREE.PlaneGeometry(1.1, 1.1);
    groundGlowGeo.rotateX(-Math.PI / 2);
    const burstRingGeo = new THREE.TorusGeometry(0.35, 0.032, 8, 28);
    const burstMoteGeo = new THREE.OctahedronGeometry(0.055, 0);

    SHARD_DEFINITIONS.forEach((def, index) => {
      this.orderedIds.push(def.id);
      const isAlreadyCollected = this.collectedSet.has(def.id);
      const initiallyVisible = def.initiallySpawned && !isAlreadyCollected;

      const root = new THREE.Group();
      root.name = `StarlightShard_${def.id}`;
      root.position.set(def.position[0], def.position[1], def.position[2]);
      root.visible = initiallyVisible;
      root.userData = { kind: 'shard', shardId: def.id, id: def.id };
      this.group.add(root);

      const visualGroup = new THREE.Group();
      visualGroup.visible = initiallyVisible;
      root.add(visualGroup);

      // Faceted glowing golden octahedron crystal
      const crystalMesh = new THREE.Mesh(outerCrystalGeo, this.crystalMaterial);
      crystalMesh.castShadow = true;
      crystalMesh.userData = { kind: 'shard', shardId: def.id, id: def.id };
      visualGroup.add(crystalMesh);

      // Luminous inner golden-white crystal core
      const innerCrystalMesh = new THREE.Mesh(innerCrystalGeo, this.innerCrystalMaterial);
      visualGroup.add(innerCrystalMesh);

      // Tilted orbiting golden sparkle ring
      const orbitRingHolder = new THREE.Group();
      orbitRingHolder.rotation.x = Math.PI * 0.36;
      orbitRingHolder.rotation.z = Math.PI * 0.14;
      visualGroup.add(orbitRingHolder);

      const orbitRing = new THREE.Mesh(orbitRingGeo, this.ringMaterial);
      orbitRingHolder.add(orbitRing);

      // 3 tiny diamond sparkle motes orbiting the crystal
      const orbitSparkles = new THREE.Group();
      visualGroup.add(orbitSparkles);
      for (let i = 0; i < 3; i += 1) {
        const a = (i / 3) * Math.PI * 2;
        const mote = new THREE.Mesh(sparkleMoteGeo, this.sparkleMaterial);
        mote.position.set(
          Math.cos(a) * 0.4,
          (i - 1) * 0.16,
          Math.sin(a) * 0.4,
        );
        orbitSparkles.add(mote);
      }

      // Floating soft golden circular halo sprite
      const haloMat = new THREE.SpriteMaterial({
        map: this.haloTexture,
        color: '#ffd46b',
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const haloSprite = new THREE.Sprite(haloMat);
      haloSprite.scale.set(1.42, 1.42, 1);
      visualGroup.add(haloSprite);

      // Generous invisible click/raycast hit target
      const hitTarget = new THREE.Mesh(hitSphereGeo, hitMat);
      hitTarget.name = `ShardHitTarget_${def.id}`;
      hitTarget.userData = { kind: 'shard', shardId: def.id, id: def.id };
      root.add(hitTarget);

      // Soft warm reflection pool on the snow below the shard
      const groundGlowMat = new THREE.MeshBasicMaterial({
        map: this.haloTexture,
        color: '#ffbe4d',
        transparent: true,
        opacity: 0.36,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const groundGlowMesh = new THREE.Mesh(groundGlowGeo, groundGlowMat);
      groundGlowMesh.position.set(def.position[0], 0.024, def.position[2]);
      groundGlowMesh.visible = initiallyVisible;
      this.group.add(groundGlowMesh);

      // Collection burst VFX group (hidden until shard is collected)
      const burstGroup = new THREE.Group();
      burstGroup.visible = false;
      this.group.add(burstGroup);

      const burstRingMat = new THREE.MeshBasicMaterial({
        color: '#ffe580',
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const burstRing = new THREE.Mesh(burstRingGeo, burstRingMat);
      burstRing.rotation.x = Math.PI / 2;
      burstGroup.add(burstRing);

      const burstHaloMat = new THREE.SpriteMaterial({
        map: this.haloTexture,
        color: '#fff0a6',
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const burstHalo = new THREE.Sprite(burstHaloMat);
      burstGroup.add(burstHalo);

      const burstMotes: { mesh: THREE.Mesh; dir: THREE.Vector3 }[] = [];
      for (let i = 0; i < 8; i += 1) {
        const theta = (i / 8) * Math.PI * 2;
        const elev = i % 2 === 0 ? 0.55 : -0.15;
        const dir = new THREE.Vector3(Math.cos(theta), elev, Math.sin(theta)).normalize();
        const mesh = new THREE.Mesh(burstMoteGeo, this.sparkleMaterial);
        burstGroup.add(mesh);
        burstMotes.push({ mesh, dir });
      }

      this.entries.set(def.id, {
        def,
        restPos: new THREE.Vector3(def.position[0], def.position[1], def.position[2]),
        root,
        visualGroup,
        crystalMesh,
        innerCrystalMesh,
        orbitRing,
        orbitSparkles,
        haloSprite,
        groundGlowMesh,
        hitTarget,
        phaseOffset: index * 1.17,
        spawned: initiallyVisible,
        collected: isAlreadyCollected,
        isLaunching: false,
        launchElapsed: 0,
        launchStart: new THREE.Vector3(),
        isAttracting: false,
        attractElapsed: 0,
        burstTimer: 0,
        burstOrigin: new THREE.Vector3(),
        burstGroup,
        burstRing,
        burstRingMat,
        burstHalo,
        burstHaloMat,
        burstMotes,
      });
    });
  }

  private triggerBurst(entry: ShardRuntime, origin: THREE.Vector3): void {
    entry.burstOrigin.copy(origin);
    entry.burstTimer = COLLECT_BURST_DURATION;
    entry.burstGroup.position.copy(origin);
    entry.burstGroup.visible = true;
    entry.burstRing.scale.setScalar(0.35);
    entry.burstRingMat.opacity = 0.95;
    entry.burstHalo.scale.set(1.2, 1.2, 1);
    entry.burstHaloMat.opacity = 0.95;
    for (const mote of entry.burstMotes) {
      mote.mesh.position.set(0, 0, 0);
      mote.mesh.scale.setScalar(1);
    }
  }

  private updateBurst(entry: ShardRuntime, dt: number): void {
    entry.burstTimer = Math.max(0, entry.burstTimer - dt);
    const t = 1 - entry.burstTimer / COLLECT_BURST_DURATION;
    const inv = 1 - t;

    entry.burstRing.scale.setScalar(0.35 + t * 2.8);
    entry.burstRingMat.opacity = inv * inv * 0.9;

    const haloSize = 1.2 + t * 2.4;
    entry.burstHalo.scale.set(haloSize, haloSize, 1);
    entry.burstHaloMat.opacity = inv * 0.95;

    for (const mote of entry.burstMotes) {
      const travel = t * 1.45;
      mote.mesh.position.set(
        mote.dir.x * travel,
        mote.dir.y * travel + Math.sin(t * Math.PI) * 0.35,
        mote.dir.z * travel,
      );
      mote.mesh.rotation.y += dt * 8;
      mote.mesh.scale.setScalar(Math.max(0.01, inv));
    }

    if (entry.burstTimer <= 0) {
      entry.burstGroup.visible = false;
    }
  }

  private syncHitTargets(): void {
    this.shardHitTargets.length = 0;
    for (const entry of this.entries.values()) {
      if (entry.spawned && !entry.collected) {
        this.shardHitTargets.push(entry.hitTarget);
      }
    }
  }

  private loadPersistedProgress(): void {
    const validIds = new Set<ShardId>(SHARD_DEFINITIONS.map((d) => d.id));
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return;
      }
      const parsed: unknown = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        return;
      }
      for (const item of parsed) {
        if (typeof item === 'string' && validIds.has(item as ShardId)) {
          this.collectedSet.add(item as ShardId);
        }
      }
    } catch {
      // Ignore storage errors in sandboxed/private browsing contexts
    }
  }

  private savePersistedProgress(): void {
    try {
      const ids = this.orderedIds.filter((id) => this.collectedSet.has(id));
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
    } catch {
      // Ignore storage write failures
    }
  }

  private clearPersistedProgress(): void {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage remove failures
    }
  }
}
