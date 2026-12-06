import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  LightPatternId,
  OrnamentStyle,
  STARTER_WISHES,
  ThemeConfig,
  WishItem,
} from '../config/themes';
import { PointerWindState } from '../cursor/MagicCursorTrail';

export interface OrnamentRecord {
  pivot: THREE.Group;
  bodyMesh: THREE.Mesh;
  material: THREE.MeshPhysicalMaterial;
  wish: WishItem | null;
  seedIndex: number;
  baseEmissive: number;
  hoverAmount: number;
  angleX: number;
  angleZ: number;
  velX: number;
  velZ: number;
}

interface FlyingWish {
  pivot: THREE.Group;
  record: OrnamentRecord;
  startPos: THREE.Vector3;
  controlPos: THREE.Vector3;
  endPos: THREE.Vector3;
  progress: number;
  duration: number;
  trailTimer: number;
  onLanded?: () => void;
}

interface BurstParticle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  r: number;
  g: number;
  b: number;
  life: number;
  maxLife: number;
}

const BOUGH_COUNT = 2200;
const FAIRY_COUNT = 360;
const INITIAL_ORNAMENTS = 62;
const MAX_BURST_PARTICLES = 420;

export class ChristmasTree {
  public readonly group = new THREE.Group();
  public readonly swayGroup = new THREE.Group();
  public readonly ornamentHitTargets: THREE.Object3D[] = [];
  public readonly starHitTargets: THREE.Object3D[] = [];
  public readonly ornaments: OrnamentRecord[] = [];

  private boughMesh!: THREE.InstancedMesh;
  private boughMaterial!: THREE.MeshStandardMaterial;
  private boughBaseColors: THREE.Color[] = [];
  private boughTipColors: THREE.Color[] = [];
  private boughHeights: Float32Array = new Float32Array(BOUGH_COUNT);

  private tinselMaterial!: THREE.MeshStandardMaterial;
  private coreLights: THREE.PointLight[] = [];

  private fairyMesh!: THREE.InstancedMesh;
  private fairyPositions: THREE.Vector3[] = [];
  private fairyPhases: Float32Array = new Float32Array(FAIRY_COUNT);
  private fairyPalette: THREE.Color[] = [];
  private targetFairyPalette: THREE.Color[] = [];
  private lightPattern: LightPatternId = 'breathing';

  private crownStarGroup = new THREE.Group();
  private starMaterial!: THREE.MeshStandardMaterial;
  private starHaloSprite!: THREE.Sprite;
  private starRingA!: THREE.Mesh;
  private starRingB!: THREE.Mesh;
  private starSpinBoost = 0;
  private starCascadeTime = -10;

  private foliageBaseColor = new THREE.Color('#0a291f');
  private foliageTipColor = new THREE.Color('#1f6448');
  private foliageFrostColor = new THREE.Color('#dceefb');
  private targetFoliageBase = new THREE.Color('#0a291f');
  private targetFoliageTip = new THREE.Color('#1f6448');
  private targetFoliageFrost = new THREE.Color('#dceefb');
  private targetTinselColor = new THREE.Color('#e8c477');
  private targetCoreColor = new THREE.Color('#ffb75c');
  private targetStarColor = new THREE.Color('#ffe394');
  private targetStarGlow = new THREE.Color('#ffb74d');
  private targetOrnamentPalette: THREE.Color[] = [];

  private anchorSlots: { pos: THREE.Vector3; used: boolean }[] = [];
  private flyingWishes: FlyingWish[] = [];

  private burstPool: BurstParticle[] = [];
  private burstGeo!: THREE.BufferGeometry;
  private burstPositions = new Float32Array(MAX_BURST_PARTICLES * 3);
  private burstColors = new Float32Array(MAX_BURST_PARTICLES * 3);

  private swayX = 0;
  private swayZ = 0;
  private swayVx = 0;
  private swayVz = 0;

  private readonly tmpColor = new THREE.Color();
  private readonly tmpMatrix = new THREE.Matrix4();
  private readonly tmpVec = new THREE.Vector3();

  constructor(initialTheme: ThemeConfig) {
    this.group.add(this.swayGroup);
    this.applyThemeImmediate(initialTheme);

    this.buildTrunk();
    this.buildBoughs();
    this.buildCoreLights();
    this.buildTinselGarlands();
    this.buildFairyLights();
    this.buildAnchorSlots();
    this.buildInitialOrnaments(initialTheme);
    this.buildCrownStar();
    this.buildBurstSystem();
  }

  public static treeRadiusAt(t: number): number {
    return 2.48 * Math.pow(Math.max(0.02, 1 - t), 0.88) * (0.85 + 0.15 * Math.sin(t * 8.0 * Math.PI));
  }

  public setTheme(theme: ThemeConfig): void {
    this.targetFoliageBase.set(theme.foliageBase);
    this.targetFoliageTip.set(theme.foliageTip);
    this.targetFoliageFrost.set(theme.foliageFrost);
    this.targetTinselColor.set(theme.tinselColor);
    this.targetCoreColor.set(theme.coreGlowColor);
    this.targetStarColor.set(theme.starColor);
    this.targetStarGlow.set(theme.starGlow);
    this.targetFairyPalette = theme.fairyColors.map((c) => new THREE.Color(c));
    this.targetOrnamentPalette = theme.ornamentPalette.map((c) => new THREE.Color(c));
  }

  public setLightPattern(pattern: LightPatternId): void {
    this.lightPattern = pattern;
  }

  public getWishOrnament(wishId: string): OrnamentRecord | undefined {
    return this.ornaments.find((o) => o.wish?.id === wishId);
  }

  public nudgeOrnament(record: OrnamentRecord, strength = 1.0): void {
    record.velX += (Math.random() - 0.5) * 3.8 * strength;
    record.velZ += (Math.random() - 0.5) * 3.8 * strength;
  }

  public triggerStarFinale(): THREE.Vector3 {
    this.starSpinBoost = 7.5;
    this.starCascadeTime = 0;
    const apex = new THREE.Vector3();
    this.crownStarGroup.getWorldPosition(apex);
    this.emitBurst(apex, 120, ['#ffe394', '#7dd3fc', '#ffffff', '#ff9e4a'], 4.2);
    return apex;
  }

  public emitBurst(
    origin: THREE.Vector3,
    count: number,
    palette: string[],
    speedScale = 2.6
  ): void {
    for (let i = 0; i < count; i++) {
      if (this.burstPool.length >= MAX_BURST_PARTICLES) {
        this.burstPool.shift();
      }
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(Math.random() * 2 - 1);
      const spd = (0.45 + Math.random() * 0.85) * speedScale;
      const c = new THREE.Color(palette[i % palette.length]);

      this.burstPool.push({
        x: origin.x,
        y: origin.y,
        z: origin.z,
        vx: Math.sin(phi) * Math.cos(theta) * spd,
        vy: Math.cos(phi) * spd * 0.8 + 0.9,
        vz: Math.sin(phi) * Math.sin(theta) * spd,
        r: c.r * 1.4,
        g: c.g * 1.4,
        b: c.b * 1.4,
        life: 0,
        maxLife: 0.75 + Math.random() * 0.65,
      });
    }
  }

  public attachWishInstant(wish: WishItem): OrnamentRecord | null {
    const slot = this.takeAvailableSlot();
    if (!slot) return null;
    const record = this.createOrnament(slot.pos, wish.color, wish.style, wish, this.ornaments.length);
    return record;
  }

  public launchWishOrnament(wish: WishItem, onLanded?: () => void): void {
    const slot = this.takeAvailableSlot() ?? {
      pos: new THREE.Vector3(
        Math.cos(Math.random() * Math.PI * 2) * 1.35,
        2.6 + Math.random() * 2.4,
        Math.sin(Math.random() * Math.PI * 2) * 1.35
      ),
      used: true,
    };

    const startPos = new THREE.Vector3(
      (Math.random() - 0.5) * 1.4,
      0.55,
      3.15
    );
    const controlPos = new THREE.Vector3(
      (startPos.x + slot.pos.x) * 0.5 + (slot.pos.x >= 0 ? 1.2 : -1.2),
      Math.max(startPos.y, slot.pos.y) + 2.1,
      Math.max(startPos.z, slot.pos.z) + 1.4
    );

    const record = this.createOrnament(startPos, wish.color, wish.style, wish, this.ornaments.length);
    record.pivot.scale.setScalar(1.18);

    this.flyingWishes.push({
      pivot: record.pivot,
      record,
      startPos,
      controlPos,
      endPos: slot.pos.clone(),
      progress: 0,
      duration: 1.15,
      trailTimer: 0,
      onLanded,
    });
  }

  public update(
    elapsed: number,
    dt: number,
    audioEnergy: { bass: number; mid: number; high: number; overall: number },
    pointer: PointerWindState
  ): void {
    this.lerpThemeColors(dt);

    // Tree collective wind + pointer sway
    const targetWindX =
      Math.sin(elapsed * 0.65) * 0.012 +
      (pointer.active ? THREE.MathUtils.clamp(pointer.vx * 0.0008, -0.04, 0.04) : 0);
    const targetWindZ =
      Math.cos(elapsed * 0.52) * 0.01 +
      (pointer.active ? THREE.MathUtils.clamp(pointer.vy * 0.0005, -0.025, 0.025) : 0);

    this.swayVx += (targetWindX - this.swayX) * 14 * dt;
    this.swayVz += (targetWindZ - this.swayZ) * 14 * dt;
    this.swayVx *= Math.pow(0.08, dt);
    this.swayVz *= Math.pow(0.08, dt);
    this.swayX += this.swayVx * dt;
    this.swayZ += this.swayVz * dt;
    this.swayGroup.rotation.z = -this.swayX;
    this.swayGroup.rotation.x = this.swayZ;

    // Core lights subtle warmth & audio breath
    for (let i = 0; i < this.coreLights.length; i++) {
      const l = this.coreLights[i];
      l.color.copy(this.targetCoreColor);
      const baseInt = i === 0 ? 1.65 : 2.15;
      l.intensity = baseInt + Math.sin(elapsed * 1.8 + i * 1.4) * 0.28 + audioEnergy.bass * 1.3;
    }

    // Fairy lights choreography
    this.updateFairyLights(elapsed, dt, audioEnergy);

    // Ornaments pendulum physics + hover shimmer
    for (const orn of this.ornaments) {
      const stiffness = 24;
      const damping = Math.pow(0.14, dt);
      orn.velX += -stiffness * orn.angleX * dt;
      orn.velZ += -stiffness * orn.angleZ * dt;
      orn.velX *= damping;
      orn.velZ *= damping;
      orn.angleX += orn.velX * dt;
      orn.angleZ += orn.velZ * dt;
      orn.pivot.rotation.x = orn.angleX;
      orn.pivot.rotation.z = orn.angleZ;

      const targetEmissive = orn.baseEmissive + orn.hoverAmount * 0.55;
      orn.material.emissiveIntensity += (targetEmissive - orn.material.emissiveIntensity) * Math.min(1, dt * 10);
      orn.hoverAmount = Math.max(0, orn.hoverAmount - dt * 3.0);
    }

    // Flying wish arcs
    this.updateFlyingWishes(dt);

    // Crown star rotation & halo
    this.starSpinBoost = Math.max(0, this.starSpinBoost - dt * 2.8);
    this.crownStarGroup.rotation.y += dt * (0.45 + this.starSpinBoost);
    this.starRingA.rotation.z += dt * (0.55 + this.starSpinBoost * 0.4);
    this.starRingB.rotation.z -= dt * (0.4 + this.starSpinBoost * 0.3);
    const haloScale = 2.35 + Math.sin(elapsed * 2.5) * 0.16 + audioEnergy.overall * 0.45 + this.starSpinBoost * 0.12;
    this.starHaloSprite.scale.set(haloScale, haloScale, 1);

    // 3D particle bursts
    this.updateBurstPool(dt);
  }

  private applyThemeImmediate(theme: ThemeConfig): void {
    this.foliageBaseColor.set(theme.foliageBase);
    this.foliageTipColor.set(theme.foliageTip);
    this.foliageFrostColor.set(theme.foliageFrost);
    this.targetFoliageBase.copy(this.foliageBaseColor);
    this.targetFoliageTip.copy(this.foliageTipColor);
    this.targetFoliageFrost.copy(this.foliageFrostColor);
    this.targetTinselColor.set(theme.tinselColor);
    this.targetCoreColor.set(theme.coreGlowColor);
    this.targetStarColor.set(theme.starColor);
    this.targetStarGlow.set(theme.starGlow);
    this.fairyPalette = theme.fairyColors.map((c) => new THREE.Color(c));
    this.targetFairyPalette = theme.fairyColors.map((c) => new THREE.Color(c));
    this.targetOrnamentPalette = theme.ornamentPalette.map((c) => new THREE.Color(c));
  }

  private lerpThemeColors(dt: number): void {
    const a = Math.min(1, dt * 2.6);
    this.foliageBaseColor.lerp(this.targetFoliageBase, a);
    this.foliageTipColor.lerp(this.targetFoliageTip, a);
    this.foliageFrostColor.lerp(this.targetFoliageFrost, a);

    // Tint bough instances smoothly only when colors are drifting
    if (
      Math.abs(this.foliageBaseColor.r - this.targetFoliageBase.r) +
        Math.abs(this.foliageTipColor.g - this.targetFoliageTip.g) +
        Math.abs(this.foliageFrostColor.b - this.targetFoliageFrost.b) >
      0.002
    ) {
      this.recolorBoughs();
    }

    this.tinselMaterial.color.lerp(this.targetTinselColor, a);
    this.starMaterial.color.lerp(this.targetStarColor, a);
    this.starMaterial.emissive.lerp(this.targetStarGlow, a);
    this.starHaloSprite.material.color.lerp(this.targetStarGlow, a);

    for (let i = 0; i < this.fairyPalette.length; i++) {
      const target = this.targetFairyPalette[i % this.targetFairyPalette.length];
      this.fairyPalette[i].lerp(target, a);
    }

    // Recolor non-wish ornaments subtly to harmonize with the theme
    for (const orn of this.ornaments) {
      if (!orn.wish && this.targetOrnamentPalette.length > 0) {
        const target = this.targetOrnamentPalette[orn.seedIndex % this.targetOrnamentPalette.length];
        orn.material.color.lerp(target, a * 0.85);
      }
    }
  }

  private buildTrunk(): void {
    const trunkGeo = new THREE.CylinderGeometry(0.16, 0.36, 2.3, 16);
    const trunkMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#3b2416'),
      roughness: 0.92,
      metalness: 0.02,
    });
    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.y = 1.15;
    trunk.castShadow = true;
    this.swayGroup.add(trunk);
  }

  private createFrondGeometry(): THREE.BufferGeometry {
    const parts: THREE.BufferGeometry[] = [];

    // Main central spruce branch spine + 5 radiating needle tufts
    const specs: { pos: [number, number, number]; rot: [number, number, number]; scale: [number, number, number]; shade: number }[] = [
      { pos: [0, 0.0, 0.24], rot: [Math.PI * 0.46, 0, 0], scale: [0.22, 0.56, 0.14], shade: 0.45 },
      { pos: [-0.14, 0.03, 0.28], rot: [Math.PI * 0.42, 0, 0.55], scale: [0.16, 0.42, 0.11], shade: 0.7 },
      { pos: [0.14, 0.03, 0.28], rot: [Math.PI * 0.42, 0, -0.55], scale: [0.16, 0.42, 0.11], shade: 0.7 },
      { pos: [-0.08, 0.06, 0.42], rot: [Math.PI * 0.38, 0, 0.32], scale: [0.14, 0.34, 0.1], shade: 0.92 },
      { pos: [0.08, 0.06, 0.42], rot: [Math.PI * 0.38, 0, -0.32], scale: [0.14, 0.34, 0.1], shade: 0.92 },
      { pos: [0, 0.08, 0.48], rot: [Math.PI * 0.35, 0, 0], scale: [0.13, 0.3, 0.09], shade: 1.0 },
    ];

    for (const s of specs) {
      const cone = new THREE.ConeGeometry(1, 1, 5, 1);
      cone.scale(s.scale[0], s.scale[1], s.scale[2]);
      cone.rotateX(s.rot[0]);
      cone.rotateZ(s.rot[2]);
      cone.translate(s.pos[0], s.pos[1], s.pos[2]);

      const count = cone.attributes.position.count;
      const colors = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        // Subtle gradient inside each needle tuft for lush depth
        const y = cone.attributes.position.getY(i);
        const lum = THREE.MathUtils.clamp(0.55 + s.shade * 0.45 + y * 0.35, 0.35, 1.0);
        colors[i * 3] = lum;
        colors[i * 3 + 1] = lum;
        colors[i * 3 + 2] = lum;
      }
      cone.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      parts.push(cone);
    }

    const merged = mergeGeometries(parts, false);
    if (!merged) {
      return new THREE.ConeGeometry(0.25, 0.7, 5);
    }
    return merged;
  }

  private buildBoughs(): void {
    const frondGeo = this.createFrondGeometry();
    this.boughMaterial = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.82,
      metalness: 0.04,
    });

    this.boughMesh = new THREE.InstancedMesh(frondGeo, this.boughMaterial, BOUGH_COUNT);
    this.boughMesh.castShadow = true;
    this.boughMesh.receiveShadow = true;

    const dummy = new THREE.Object3D();
    const goldenAngle = Math.PI * (3 - Math.sqrt(5)); // 137.508 deg

    for (let i = 0; i < BOUGH_COUNT; i++) {
      const t = i / (BOUGH_COUNT - 1);
      const y = 0.72 + t * 6.23;
      this.boughHeights[i] = t;

      const outerR = ChristmasTree.treeRadiusAt(t);
      const isInner = i % 5 === 0;
      const radialFactor = isInner ? 0.36 + Math.random() * 0.35 : 0.68 + Math.random() * 0.32;
      const r = outerR * radialFactor;

      const angle = i * goldenAngle + (Math.random() - 0.5) * 0.35;
      const px = Math.cos(angle) * (r * 0.32);
      const pz = Math.sin(angle) * (r * 0.32);

      dummy.position.set(px, y, pz);
      dummy.rotation.set(0, -angle + Math.PI * 0.5, 0);

      // Lower boughs droop gently; crown boughs point slightly upward
      const pitch = THREE.MathUtils.lerp(0.26, -0.32, Math.pow(t, 0.85)) + (Math.random() - 0.5) * 0.14;
      dummy.rotateX(pitch);
      dummy.rotateZ((Math.random() - 0.5) * 0.22);

      const lengthScale = THREE.MathUtils.lerp(2.2, 0.48, Math.pow(t, 0.82)) * (0.85 + Math.random() * 0.3);
      const widthScale = lengthScale * (isInner ? 0.85 : 1.0);
      dummy.scale.set(widthScale, widthScale * 0.9, lengthScale * (r / Math.max(0.25, outerR) + 0.45));
      dummy.updateMatrix();
      this.boughMesh.setMatrixAt(i, dummy.matrix);

      // Store per-bough base vs frost mix weights
      const frostMix = isInner ? 0.02 : Math.random() < 0.32 ? 0.28 + Math.random() * 0.35 : 0.08;
      const cBase = new THREE.Color().lerpColors(this.foliageBaseColor, this.foliageTipColor, isInner ? 0.25 : 0.55 + t * 0.35);
      const cTip = cBase.clone().lerp(this.foliageFrostColor, frostMix);
      this.boughBaseColors.push(new THREE.Color(isInner ? 0.25 : 0.55 + t * 0.35, frostMix, 0));
      this.boughTipColors.push(cTip);
      this.boughMesh.setColorAt(i, cTip);
    }

    this.boughMesh.instanceMatrix.needsUpdate = true;
    if (this.boughMesh.instanceColor) this.boughMesh.instanceColor.needsUpdate = true;
    this.swayGroup.add(this.boughMesh);
  }

  private recolorBoughs(): void {
    for (let i = 0; i < BOUGH_COUNT; i++) {
      const weights = this.boughBaseColors[i];
      this.tmpColor.lerpColors(this.foliageBaseColor, this.foliageTipColor, weights.r);
      this.tmpColor.lerp(this.foliageFrostColor, weights.g);
      this.boughMesh.setColorAt(i, this.tmpColor);
    }
    if (this.boughMesh.instanceColor) {
      this.boughMesh.instanceColor.needsUpdate = true;
    }
  }

  private buildCoreLights(): void {
    const heights = [1.8, 3.6, 5.4];
    for (const h of heights) {
      const pl = new THREE.PointLight(this.targetCoreColor, 2.5, 8.5, 2.0);
      pl.position.set(0, h, 0);
      this.swayGroup.add(pl);
      this.coreLights.push(pl);
    }
  }

  private buildTinselGarlands(): void {
    this.tinselMaterial = new THREE.MeshStandardMaterial({
      color: this.targetTinselColor.clone(),
      metalness: 0.9,
      roughness: 0.22,
    });

    const strandCount = 3;
    for (let s = 0; s < strandCount; s++) {
      const pts: THREE.Vector3[] = [];
      const steps = 96;
      const phaseOffset = (s * Math.PI * 2) / strandCount;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const yBase = 0.95 + t * 5.75;
        const scallop = Math.sin(t * Math.PI * 18) * 0.085 * (1 - t * 0.4);
        const y = yBase - Math.abs(scallop);
        const r = ChristmasTree.treeRadiusAt(t) * 0.96 + 0.04;
        const theta = t * Math.PI * 2 * 4.5 + phaseOffset;
        pts.push(new THREE.Vector3(Math.cos(theta) * r, y, Math.sin(theta) * r));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const tubeGeo = new THREE.TubeGeometry(curve, 140, 0.022, 6, false);
      const mesh = new THREE.Mesh(tubeGeo, this.tinselMaterial);
      this.swayGroup.add(mesh);
    }
  }

  private buildFairyLights(): void {
    const bulbGeo = new THREE.SphereGeometry(0.044, 10, 10);
    const bulbMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#ffffff'),
      toneMapped: false,
    });
    this.fairyMesh = new THREE.InstancedMesh(bulbGeo, bulbMat, FAIRY_COUNT);

    const strands = 3;
    const perStrand = FAIRY_COUNT / strands;

    let idx = 0;
    for (let s = 0; s < strands; s++) {
      const strandOffset = (s * Math.PI * 2) / strands + 0.45;
      for (let j = 0; j < perStrand; j++) {
        const t = j / (perStrand - 1);
        const y = 0.88 + t * 5.95;
        const r = ChristmasTree.treeRadiusAt(t) * (0.93 + Math.random() * 0.09);
        const theta = t * Math.PI * 2 * 5.4 + strandOffset + (Math.random() - 0.5) * 0.12;
        const pos = new THREE.Vector3(Math.cos(theta) * r, y, Math.sin(theta) * r);

        this.fairyPositions.push(pos);
        this.fairyPhases[idx] = Math.random() * Math.PI * 2;
        this.tmpMatrix.makeTranslation(pos.x, pos.y, pos.z);
        this.fairyMesh.setMatrixAt(idx, this.tmpMatrix);
        this.fairyMesh.setColorAt(idx, this.fairyPalette[idx % this.fairyPalette.length]);
        idx++;
      }
    }

    this.fairyMesh.instanceMatrix.needsUpdate = true;
    if (this.fairyMesh.instanceColor) this.fairyMesh.instanceColor.needsUpdate = true;
    this.swayGroup.add(this.fairyMesh);
  }

  private updateFairyLights(
    elapsed: number,
    dt: number,
    audioEnergy: { bass: number; mid: number; high: number; overall: number }
  ): void {
    let cascadeWaveY = -10;
    if (this.starCascadeTime >= 0) {
      this.starCascadeTime += dt;
      cascadeWaveY = 7.3 - (this.starCascadeTime / 2.2) * 7.2;
      if (this.starCascadeTime > 2.4) {
        this.starCascadeTime = -10;
      }
    }

    for (let i = 0; i < FAIRY_COUNT; i++) {
      const pos = this.fairyPositions[i];
      const phase = this.fairyPhases[i];
      const baseColor = this.fairyPalette[i % this.fairyPalette.length];
      const normY = (pos.y - 0.88) / 5.95;
      const angle = Math.atan2(pos.z, pos.x);

      let intensity = 1.6;
      if (this.lightPattern === 'breathing') {
        intensity = 1.35 + 1.05 * (0.5 + 0.5 * Math.sin(elapsed * 2.1 + phase));
      } else if (this.lightPattern === 'spiral') {
        const wave = 0.5 + 0.5 * Math.sin(normY * 14.0 + angle * 2.0 - elapsed * 4.5);
        intensity = 0.9 + wave * 1.9;
      } else if (this.lightPattern === 'aurora') {
        const band = 0.5 + 0.5 * Math.sin(normY * 8.0 - elapsed * 2.6 + Math.cos(angle + elapsed));
        intensity = 1.05 + band * 1.65;
      } else if (this.lightPattern === 'sparkle') {
        const flash = Math.pow(Math.max(0, Math.sin(elapsed * 6.5 + phase * 3.1)), 5);
        intensity = 0.95 + flash * 2.3;
      }

      // Audio energy lift
      intensity *= 1.0 + audioEnergy.bass * 0.4 + audioEnergy.high * 0.55;

      // Starburst cascade boost
      if (cascadeWaveY > -5) {
        const dist = Math.abs(pos.y - cascadeWaveY);
        if (dist < 0.95) {
          const boost = (1 - dist / 0.95) * 2.2;
          intensity += boost;
        }
      }

      this.tmpColor.copy(baseColor).multiplyScalar(intensity);
      this.fairyMesh.setColorAt(i, this.tmpColor);
    }

    if (this.fairyMesh.instanceColor) {
      this.fairyMesh.instanceColor.needsUpdate = true;
    }
  }

  private buildAnchorSlots(): void {
    const totalSlots = INITIAL_ORNAMENTS + 36;
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < totalSlots; i++) {
      const t = 0.06 + (i / totalSlots) * 0.84;
      const y = 0.95 + t * 5.65;
      const r = ChristmasTree.treeRadiusAt(t) * 0.94 + 0.07;
      const theta = i * goldenAngle + 1.1;
      this.anchorSlots.push({
        pos: new THREE.Vector3(Math.cos(theta) * r, y, Math.sin(theta) * r),
        used: false,
      });
    }
  }

  private takeAvailableSlot(): { pos: THREE.Vector3; used: boolean } | undefined {
    const free = this.anchorSlots.filter((s) => !s.used);
    if (free.length === 0) return undefined;
    // Prefer middle/front-visible heights when launching user wishes
    const midFree = free.filter((s) => s.pos.y >= 2.0 && s.pos.y <= 5.4);
    const pool = midFree.length > 0 ? midFree : free;
    const picked = pool[Math.floor(Math.random() * pool.length)];
    picked.used = true;
    return picked;
  }

  private buildInitialOrnaments(theme: ThemeConfig): void {
    // 1. Place the 6 starter wishes on evenly spaced glowing wish ornaments
    const starterSpacing = Math.floor(INITIAL_ORNAMENTS / STARTER_WISHES.length);
    const starterMap = new Map<number, WishItem>();
    STARTER_WISHES.forEach((wish, i) => {
      starterMap.set(i * starterSpacing + 3, wish);
    });

    for (let i = 0; i < INITIAL_ORNAMENTS; i++) {
      const slot = this.anchorSlots[i];
      if (!slot) continue;
      slot.used = true;

      const starterWish = starterMap.get(i) ?? null;
      const color = starterWish
        ? starterWish.color
        : theme.ornamentPalette[i % theme.ornamentPalette.length];
      const style: OrnamentStyle = starterWish
        ? starterWish.style
        : i % 5 === 0
          ? 'crystal'
          : i % 7 === 0
            ? 'star'
            : 'bauble';

      this.createOrnament(slot.pos, color, style, starterWish, i);
    }
  }

  private createOrnament(
    anchorPos: THREE.Vector3,
    colorHex: string,
    style: OrnamentStyle,
    wish: WishItem | null,
    seedIndex: number
  ): OrnamentRecord {
    const pivot = new THREE.Group();
    pivot.position.copy(anchorPos);

    const isWish = wish !== null;
    const baseEmissive = isWish ? 0.55 : 0.08;

    const capMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#f4d284'),
      metalness: 0.92,
      roughness: 0.2,
    });
    const hook = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.006, 8, 16), capMat);
    hook.position.y = -0.02;
    pivot.add(hook);

    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.032, 0.034, 12), capMat);
    cap.position.y = -0.05;
    pivot.add(cap);

    let geo: THREE.BufferGeometry;
    let bodyY = -0.17;
    if (style === 'crystal') {
      geo = new THREE.OctahedronGeometry(0.11, 0);
      geo.scale(0.85, 1.48, 0.85);
      bodyY = -0.21;
    } else if (style === 'star') {
      geo = this.createMiniStarGeometry(0.125, 0.055, 0.035);
      bodyY = -0.18;
    } else {
      const radius = isWish ? 0.145 : 0.115 + (seedIndex % 3) * 0.014;
      geo = new THREE.SphereGeometry(radius, 22, 18);
      bodyY = -0.06 - radius;
    }

    const col = new THREE.Color(colorHex);
    const mat = new THREE.MeshPhysicalMaterial({
      color: col,
      emissive: col.clone(),
      emissiveIntensity: baseEmissive,
      metalness: style === 'crystal' ? 0.35 : 0.68,
      roughness: style === 'crystal' ? 0.08 : 0.14,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      reflectivity: 1.0,
    });

    const bodyMesh = new THREE.Mesh(geo, mat);
    bodyMesh.position.y = bodyY;
    bodyMesh.castShadow = true;
    pivot.add(bodyMesh);

    const record: OrnamentRecord = {
      pivot,
      bodyMesh,
      material: mat,
      wish,
      seedIndex,
      baseEmissive,
      hoverAmount: 0,
      angleX: 0,
      angleZ: 0,
      velX: 0,
      velZ: 0,
    };

    bodyMesh.userData.interactiveType = 'ornament';
    bodyMesh.userData.ornamentRef = record;
    cap.userData.interactiveType = 'ornament';
    cap.userData.ornamentRef = record;

    this.ornamentHitTargets.push(bodyMesh);
    this.ornaments.push(record);
    this.swayGroup.add(pivot);
    return record;
  }

  private createMiniStarGeometry(outerR: number, innerR: number, depth: number): THREE.BufferGeometry {
    const shape = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    }
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.012,
      bevelSegments: 2,
    });
    geo.center();
    return geo;
  }

  private buildCrownStar(): void {
    this.crownStarGroup.position.set(0, 7.28, 0);

    this.starMaterial = new THREE.MeshStandardMaterial({
      color: this.targetStarColor.clone(),
      emissive: this.targetStarGlow.clone(),
      emissiveIntensity: 1.45,
      metalness: 0.85,
      roughness: 0.16,
    });

    // 4 major rays + 4 diagonal minor rays sculpted from faceted cones
    const majorRay = new THREE.ConeGeometry(0.11, 0.56, 4);
    const minorRay = new THREE.ConeGeometry(0.075, 0.36, 4);

    const rayAngles = [0, Math.PI / 2, Math.PI, (Math.PI * 3) / 2];
    for (const ang of rayAngles) {
      const m = new THREE.Mesh(majorRay, this.starMaterial);
      m.rotation.z = ang;
      m.position.set(-Math.sin(ang) * 0.24, Math.cos(ang) * 0.24, 0);
      m.userData.interactiveType = 'star';
      this.crownStarGroup.add(m);
      this.starHitTargets.push(m);
    }

    for (let i = 0; i < 4; i++) {
      const ang = Math.PI / 4 + (i * Math.PI) / 2;
      const m = new THREE.Mesh(minorRay, this.starMaterial);
      m.rotation.z = ang;
      m.position.set(-Math.sin(ang) * 0.16, Math.cos(ang) * 0.16, 0);
      m.userData.interactiveType = 'star';
      this.crownStarGroup.add(m);
      this.starHitTargets.push(m);
    }

    // Front & back diamond spikes for true 3D depth
    const zRayF = new THREE.Mesh(minorRay, this.starMaterial);
    zRayF.rotation.x = Math.PI / 2;
    zRayF.position.z = 0.14;
    zRayF.userData.interactiveType = 'star';
    this.crownStarGroup.add(zRayF);
    this.starHitTargets.push(zRayF);

    const zRayB = new THREE.Mesh(minorRay, this.starMaterial);
    zRayB.rotation.x = -Math.PI / 2;
    zRayB.position.z = -0.14;
    zRayB.userData.interactiveType = 'star';
    this.crownStarGroup.add(zRayB);
    this.starHitTargets.push(zRayB);

    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 1), this.starMaterial);
    core.userData.interactiveType = 'star';
    this.crownStarGroup.add(core);
    this.starHitTargets.push(core);

    // Ethereal starlight rings
    const ringMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#fff2c4'),
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.starRingA = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.009, 8, 48), ringMat);
    this.starRingA.rotation.x = 0.42;
    this.crownStarGroup.add(this.starRingA);

    this.starRingB = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.006, 8, 48), ringMat);
    this.starRingB.rotation.x = -0.58;
    this.starRingB.rotation.y = 0.45;
    this.crownStarGroup.add(this.starRingB);

    // Volumetric glow sprite
    const haloTex = this.createStarHaloTexture();
    const haloMat = new THREE.SpriteMaterial({
      map: haloTex,
      color: this.targetStarGlow.clone(),
      transparent: true,
      opacity: 0.82,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.starHaloSprite = new THREE.Sprite(haloMat);
    this.starHaloSprite.scale.set(2.4, 2.4, 1);
    this.crownStarGroup.add(this.starHaloSprite);

    this.swayGroup.add(this.crownStarGroup);
  }

  private createStarHaloTexture(): THREE.CanvasTexture {
    const size = 128;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d')!;
    const half = size / 2;
    const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.2, 'rgba(255,235,175,0.68)');
    grad.addColorStop(0.55, 'rgba(255,190,90,0.2)');
    grad.addColorStop(1, 'rgba(255,190,90,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private updateFlyingWishes(dt: number): void {
    for (let i = this.flyingWishes.length - 1; i >= 0; i--) {
      const fw = this.flyingWishes[i];
      fw.progress = Math.min(1, fw.progress + dt / fw.duration);
      const t = 1 - Math.pow(1 - fw.progress, 3); // easeOutCubic

      const inv = 1 - t;
      const p = this.tmpVec.set(0, 0, 0);
      p.addScaledVector(fw.startPos, inv * inv);
      p.addScaledVector(fw.controlPos, 2 * inv * t);
      p.addScaledVector(fw.endPos, t * t);
      fw.pivot.position.copy(p);

      fw.trailTimer += dt;
      if (fw.trailTimer > 0.03) {
        fw.trailTimer = 0;
        const worldPos = fw.pivot.getWorldPosition(new THREE.Vector3());
        this.emitBurst(worldPos, 4, [fw.record.wish?.color || '#f6c86e', '#7dd3fc', '#ffffff'], 0.85);
      }

      if (fw.progress >= 1) {
        fw.pivot.position.copy(fw.endPos);
        fw.pivot.scale.setScalar(1);
        this.nudgeOrnament(fw.record, 1.8);
        const worldPos = fw.pivot.getWorldPosition(new THREE.Vector3());
        this.emitBurst(worldPos, 32, [fw.record.wish?.color || '#f6c86e', '#ffffff', '#7dd3fc'], 2.4);
        fw.onLanded?.();
        this.flyingWishes.splice(i, 1);
      }
    }
  }

  private buildBurstSystem(): void {
    this.burstGeo = new THREE.BufferGeometry();
    this.burstGeo.setAttribute('position', new THREE.BufferAttribute(this.burstPositions, 3));
    this.burstGeo.setAttribute('color', new THREE.BufferAttribute(this.burstColors, 3));
    this.burstGeo.setDrawRange(0, 0);

    const mat = new THREE.PointsMaterial({
      size: 0.14,
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const points = new THREE.Points(this.burstGeo, mat);
    points.frustumCulled = false;
    this.group.add(points);
  }

  private updateBurstPool(dt: number): void {
    let alive = 0;
    for (let i = 0; i < this.burstPool.length; i++) {
      const p = this.burstPool[i];
      p.life += dt;
      if (p.life >= p.maxLife) continue;

      p.vy -= 2.9 * dt;
      p.vx *= Math.pow(0.28, dt);
      p.vz *= Math.pow(0.28, dt);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;

      const fade = 1 - p.life / p.maxLife;
      this.burstPositions[alive * 3] = p.x;
      this.burstPositions[alive * 3 + 1] = p.y;
      this.burstPositions[alive * 3 + 2] = p.z;
      this.burstColors[alive * 3] = p.r * fade;
      this.burstColors[alive * 3 + 1] = p.g * fade;
      this.burstColors[alive * 3 + 2] = p.b * fade;
      this.burstPool[alive++] = p;
    }

    this.burstPool.length = alive;
    this.burstGeo.setDrawRange(0, alive);
    (this.burstGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.burstGeo.attributes.color as THREE.BufferAttribute).needsUpdate = true;
  }
}
