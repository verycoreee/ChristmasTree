import * as THREE from 'three';
import { STARTER_WISHES } from '../config/themes';
import { LANDMARKS } from '../config/worldLayout';
import { OrnamentStyle, WishItem } from '../types/gameContracts';
import {
  createBrushedBrassMaterial,
  createFrostingSnowMaterial,
  createGingerbreadClayMaterial,
  createGlossLacquerMaterial,
  createRadialGlowTexture,
  createSnowflakeBaubleTexture,
  createWonderSignTexture,
} from '../scene/toyMaterials';

export interface WishOrnamentRecord {
  pivot: THREE.Group;
  mesh: THREE.Mesh;
  wish: WishItem;
  seedIndex: number;
  baseEmissive: number;
  hover: number;
  velX: number;
  velZ: number;
  angleX: number;
  angleZ: number;
}

interface FairyBulbMeta {
  y: number;
  angle: number;
  phase: number;
  speed: number;
  baseR: number;
  baseG: number;
  baseB: number;
}

interface FlyingWishJob {
  wish: WishItem;
  slotIndex: number;
  startPos: THREE.Vector3;
  controlPos: THREE.Vector3;
  endPos: THREE.Vector3;
  group: THREE.Group;
  elapsed: number;
  duration: number;
  trailTimer: number;
  onPeakIgnite?: () => void;
  peakFired: boolean;
  onLanded?: () => void;
}

interface WishCeremonyState {
  active: boolean;
  elapsed: number;
  duration: number;
  wishColor: THREE.Color;
  wishHex: string;
  peakFired: boolean;
  onPeakIgnite?: () => void;
}

interface TreeSparkle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

interface WishSlot {
  pos: THREE.Vector3;
  angle: number;
}

interface BaseGiftRig {
  group: THREE.Group;
  lidGroup: THREE.Group;
  basePos: THREE.Vector3;
  baseRotY: number;
  phase: number;
  popTimer: number;
}

interface FloatingBaubleRig {
  group: THREE.Group;
  baseRadius: number;
  baseY: number;
  baseAngle: number;
  phase: number;
}

/**
 * Creates a plump rounded 5-pointed 3D star geometry via beveled extrusion.
 */
function createPlumpStarGeometry(
  outerRadius: number,
  innerRadius: number,
  depth: number,
  bevelSize: number,
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const points = 5;
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerRadius : innerRadius;
    const a = (i / (points * 2)) * Math.PI * 2 + Math.PI / 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) {
      shape.moveTo(x, y);
    } else {
      shape.lineTo(x, y);
    }
  }
  shape.closePath();

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevelSize,
    bevelSize: bevelSize * 0.85,
    bevelSegments: 4,
    curveSegments: 8,
  });
  geom.center();
  return geom;
}

/**
 * Builds one plush sculpted Wonder Tree pine tier with billowing scalloped lobes
 * and smooth vertical vertex-color shading (cool deep pine underneath, lush emerald above).
 */
function createWonderPineTierGeometry(
  radius: number,
  height: number,
  lobes: number,
  phase: number,
): THREE.BufferGeometry {
  const radialSegs = Math.max(48, lobes * 6);
  const heightSegs = 20;
  const geom = new THREE.SphereGeometry(1, radialSegs, heightSegs);
  const pos = geom.attributes.position as THREE.BufferAttribute;

  const colors = new Float32Array(pos.count * 3);
  const bottomCol = new THREE.Color('#0f3b2e');
  const midCol = new THREE.Color('#195d44');
  const topCol = new THREE.Color('#277858');
  const tmpCol = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const ux = pos.getX(i);
    const uy = pos.getY(i);
    const uz = pos.getZ(i);

    const theta = Math.atan2(uz, ux);
    const t = (uy + 1) * 0.5; // 0 bottom .. 1 top

    let profile: number;
    if (t < 0.24) {
      const k = t / 0.24;
      profile = Math.sin(k * Math.PI * 0.5) * 0.98;
    } else {
      const k = (t - 0.24) / 0.76;
      profile = Math.pow(1 - k, 0.8) * 0.98 + 0.04 * (1 - k);
    }

    const lipWeight = Math.sin(Math.min(1, Math.max(0, (t - 0.05) / 0.74)) * Math.PI);
    const lobeWave = Math.cos(theta * lobes + phase);
    const scallop = 1 + lobeWave * 0.135 * lipWeight;
    const boughDroop = -Math.max(0, lobeWave) * 0.1 * height * lipWeight;

    const rXZ = Math.hypot(ux, uz);
    const targetR = radius * profile * scallop;
    const radialScale = rXZ > 1e-5 ? targetR / rXZ : 0;

    pos.setXYZ(i, ux * radialScale, t * height + boughDroop, uz * radialScale);

    // Organic soft vertical vertex color shading
    if (t < 0.38) {
      tmpCol.copy(bottomCol).lerp(midCol, t / 0.38);
    } else {
      tmpCol.copy(midCol).lerp(topCol, (t - 0.38) / 0.62);
    }
    colors[i * 3] = tmpCol.r;
    colors[i * 3 + 1] = tmpCol.g;
    colors[i * 3 + 2] = tmpCol.b;
  }

  geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geom.computeVertexNormals();
  return geom;
}

/**
 * Builds the creamy matte frosting snow mantle crowning each Wonder Tree tier
 * while keeping the lush deep emerald pine skirts generously visible underneath!
 */
function createWonderSnowAccentGeometry(
  radius: number,
  height: number,
  lobes: number,
  phase: number,
): THREE.BufferGeometry {
  const radialSegs = Math.max(48, lobes * 6);
  const heightSegs = 12;
  // Crisp upper frosting mantle (phi from 0.14*PI to 0.44*PI) leaving lower 62% rich emerald pine green!
  const geom = new THREE.SphereGeometry(
    1,
    radialSegs,
    heightSegs,
    0,
    Math.PI * 2,
    Math.PI * 0.12,
    Math.PI * 0.34,
  );
  const pos = geom.attributes.position as THREE.BufferAttribute;

  for (let i = 0; i < pos.count; i++) {
    const ux = pos.getX(i);
    const uy = pos.getY(i);
    const uz = pos.getZ(i);

    const theta = Math.atan2(uz, ux);
    // Normalize uy within upper cap [0.12..0.93] -> t in [0.54..0.96]
    const norm = Math.max(0, Math.min(1, (uy - 0.12) / 0.82));
    const t = 0.54 + norm * 0.42;

    const k = Math.max(0, (t - 0.24) / 0.76);
    const profile = Math.pow(Math.max(0, 1 - k), 0.78) * 0.99 + 0.04;

    const lipWeight = Math.sin(Math.min(1, Math.max(0, (t - 0.05) / 0.74)) * Math.PI);
    const lobeWave = Math.cos(theta * lobes + phase);
    const scallop = 1 + lobeWave * 0.14 * lipWeight;
    const droop = -Math.max(0, lobeWave) * 0.095 * height * (1 - norm * 0.75);

    const lipPuff = Math.sin(norm * Math.PI) * 0.032;
    const rXZ = Math.hypot(ux, uz);
    const targetR = radius * profile * scallop * (1.022 + lipPuff);
    const radialScale = rXZ > 1e-5 ? targetR / rXZ : 0;

    pos.setXYZ(i, ux * radialScale, t * height + 0.04 + droop, uz * radialScale);
  }

  geom.computeVertexNormals();
  return geom;
}

/**
 * Helper to create a glossy wrapped gift box for the Wonder Tree planter base (with hinged pop-open lid!).
 */
function createTreeBaseGift(
  w: number,
  h: number,
  d: number,
  boxColor: string,
  ribbonColor: string,
  giftIndex: number,
): { gift: THREE.Group; lidGroup: THREE.Group } {
  const gift = new THREE.Group();
  const boxMat = createGlossLacquerMaterial(boxColor);
  const ribMat = createGlossLacquerMaterial(ribbonColor);

  const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), boxMat);
  box.position.y = h * 0.5;
  box.castShadow = true;
  box.receiveShadow = true;
  gift.add(box);

  const rw = Math.min(w, d) * 0.18;
  const r1 = new THREE.Mesh(new THREE.BoxGeometry(w * 1.07, h * 0.92, rw), ribMat);
  r1.position.y = h * 0.48;
  gift.add(r1);

  const r2 = new THREE.Mesh(new THREE.BoxGeometry(rw, h * 0.92, d * 1.07), ribMat);
  r2.position.y = h * 0.48;
  gift.add(r2);

  // Separate lid + top ribbon bow group so clicking pops the lid playfully into the air!
  const lidGroup = new THREE.Group();
  lidGroup.position.y = h * 0.92;

  const lid = new THREE.Mesh(new THREE.BoxGeometry(w * 1.08, h * 0.19, d * 1.08), boxMat);
  lid.castShadow = true;
  lidGroup.add(lid);

  const lidRibA = new THREE.Mesh(new THREE.BoxGeometry(w * 1.09, h * 0.21, rw), ribMat);
  lidGroup.add(lidRibA);

  const lidRibB = new THREE.Mesh(new THREE.BoxGeometry(rw, h * 0.21, d * 1.09), ribMat);
  lidGroup.add(lidRibB);

  const knot = new THREE.Mesh(new THREE.SphereGeometry(rw * 0.72, 8, 8), ribMat);
  knot.position.y = h * 0.13;
  lidGroup.add(knot);

  for (const side of [-1, 1]) {
    const loop = new THREE.Mesh(new THREE.TorusGeometry(rw * 0.95, rw * 0.3, 8, 12), ribMat);
    loop.position.set(side * rw * 1.1, h * 0.17, 0);
    loop.rotation.y = side * 0.3;
    loop.scale.set(1.15, 0.75, 0.75);
    lidGroup.add(loop);
  }

  gift.add(lidGroup);

  gift.traverse((child) => {
    child.userData.interactiveType = 'gift-box';
    child.userData.giftIndex = giftIndex;
  });

  return { gift, lidGroup };
}

export class WonderTree {
  public readonly group = new THREE.Group();
  public readonly starHitTargets: THREE.Object3D[] = [];
  public readonly wishHitTargets: THREE.Object3D[] = [];
  public readonly treeBodyHitTargets: THREE.Object3D[] = [];
  public readonly baseGiftHitTargets: THREE.Object3D[] = [];

  private readonly snowMat: THREE.MeshPhysicalMaterial;
  private readonly brassMat: THREE.MeshStandardMaterial;
  private readonly stoneMat: THREE.MeshStandardMaterial;
  private readonly trunkMat: THREE.MeshStandardMaterial;

  private readonly fairyInstanced: THREE.InstancedMesh;
  private readonly fairyMeta: FairyBulbMeta[] = [];
  private readonly tmpColor = new THREE.Color();

  private readonly plaqueMat: THREE.MeshStandardMaterial;
  private readonly starGroup = new THREE.Group();
  private readonly starHaloSprite: THREE.Sprite;
  private readonly starOrbitRing = new THREE.Group();
  private readonly starCoreMat: THREE.MeshBasicMaterial;
  private readonly starOuterMat: THREE.MeshStandardMaterial;

  private readonly wishSlots: WishSlot[] = [];
  private readonly occupiedSlots = new Set<number>();
  private readonly wishRecords: WishOrnamentRecord[] = [];
  private readonly baseGifts: BaseGiftRig[] = [];
  private readonly decorativeBaubles: FloatingBaubleRig[] = [];
  private readonly flyingJobs: FlyingWishJob[] = [];
  private readonly sparkles: TreeSparkle[] = [];

  private magicFloatTarget = 1;
  private magicFloatAmount = 1;

  private readonly baubleGeom: THREE.SphereGeometry;
  private readonly crystalGeom: THREE.OctahedronGeometry;
  private readonly starOrbGeom: THREE.ExtrudeGeometry;
  private readonly sparkleGeom: THREE.OctahedronGeometry;

  private finaleTimer = 0;
  private readonly finaleDuration = 4.4;

  // Atmospheric Streaming Wish Ceremony VFX (plaza magic ripple + crown shockwave + ethereal sky beam)
  private readonly plazaRippleRing: THREE.Mesh;
  private readonly plazaRippleMat: THREE.MeshBasicMaterial;
  private readonly crownShockRing: THREE.Mesh;
  private readonly crownShockMat: THREE.MeshBasicMaterial;
  private readonly skyLightPillar: THREE.Mesh;
  private readonly skyPillarUniforms: {
    uColor: { value: THREE.Color };
    uOpacity: { value: number };
    uTime: { value: number };
  };
  private readonly wishCeremony: WishCeremonyState = {
    active: false,
    elapsed: 0,
    duration: 4.8,
    wishColor: new THREE.Color('#f6c86e'),
    wishHex: '#f6c86e',
    peakFired: false,
  };

  constructor() {
    this.group.name = 'WonderTree';
    this.group.position.set(LANDMARKS.wonderTree.x, LANDMARKS.wonderTree.y, LANDMARKS.wonderTree.z);

    this.snowMat = createFrostingSnowMaterial();
    this.brassMat = createBrushedBrassMaterial();
    this.stoneMat = createGingerbreadClayMaterial('#ece4d6');
    this.trunkMat = createGingerbreadClayMaterial('#643b24');

    this.baubleGeom = new THREE.SphereGeometry(0.195, 22, 18);
    this.crystalGeom = new THREE.OctahedronGeometry(0.19, 0);
    this.crystalGeom.scale(0.84, 1.42, 0.84);
    this.starOrbGeom = createPlumpStarGeometry(0.22, 0.1, 0.075, 0.032);
    this.sparkleGeom = new THREE.OctahedronGeometry(0.065, 0);

    // 1. Cream-stone snow planter curb + wrapped Christmas presents
    this.buildPlanterAndGifts();

    // 2. 7 Plush sculpted stylized pine tiers with creamy snow frosting accent ridges
    this.buildSculptedPineTiers();

    // 3. Curved illuminated "A Journey to Wonder" storybook plaque on the front face
    this.plaqueMat = this.buildWonderPlaque();

    // 4. Spiral brushed-brass bead garlands
    this.buildSpiralGarlands();

    // 5. ~216 HDR glowing warm fairy bulbs (InstancedMesh, toneMapped: false)
    this.fairyInstanced = this.buildFairyLights();

    // 6. ~36 Glossy lacquer decorative baubles (including snowflake red lacquer accents)
    this.buildDecorativeBaubles();

    // 7. Glowing sculpted 3D golden star crown at y = 8.55 with rotating radial halo
    const starParts = this.buildGoldenStarCrown();
    this.starHaloSprite = starParts.haloSprite;
    this.starCoreMat = starParts.coreMat;
    this.starOuterMat = starParts.outerMat;

    // 7b. Reusable Atmospheric Wish Ceremony VFX Meshes (hidden until wish launch)
    this.plazaRippleMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#ffe28a'),
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.plazaRippleRing = new THREE.Mesh(
      new THREE.RingGeometry(0.86, 1.0, 64),
      this.plazaRippleMat,
    );
    this.plazaRippleRing.rotation.x = -Math.PI / 2;
    this.plazaRippleRing.position.y = 0.08;
    this.plazaRippleRing.visible = false;
    this.group.add(this.plazaRippleRing);

    this.crownShockMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#ffe69c'),
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.crownShockRing = new THREE.Mesh(
      new THREE.RingGeometry(0.78, 1.0, 64),
      this.crownShockMat,
    );
    this.crownShockRing.rotation.x = -Math.PI / 2;
    this.crownShockRing.position.y = 8.55;
    this.crownShockRing.visible = false;
    this.group.add(this.crownShockRing);

    this.skyPillarUniforms = {
      uColor: { value: new THREE.Color('#ffe194') },
      uOpacity: { value: 0 },
      uTime: { value: 0 },
    };
    const pillarMat = new THREE.ShaderMaterial({
      uniforms: this.skyPillarUniforms,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        uniform float uOpacity;
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          // Soft ethereal aurora curtain fading seamlessly at bottom & sky top (never harsh or blinding!)
          float vFade = smoothstep(0.0, 0.16, vUv.y) * smoothstep(1.0, 0.12, vUv.y);
          float shimmer = 0.72 + 0.28 * sin(vUv.x * 18.85 + uTime * 2.6) * sin(vUv.y * 8.0 - uTime * 3.8);
          float alpha = vFade * shimmer * uOpacity;
          if (alpha < 0.002) discard;
          gl_FragColor = vec4(uColor, alpha);
        }
      `,
    });
    this.skyLightPillar = new THREE.Mesh(
      new THREE.CylinderGeometry(1.45, 0.42, 11.0, 32, 1, true),
      pillarMat,
    );
    this.skyLightPillar.position.y = 13.4;
    this.skyLightPillar.visible = false;
    this.group.add(this.skyLightPillar);

    // 8. Pre-compute curated wish ornament hanging slots & populate STARTER_WISHES
    this.initWishSlots();
    for (const wish of STARTER_WISHES) {
      this.attachWishInstant(wish);
    }
  }

  /**
   * Returns approximate outer bough radius of the Wonder Tree at world height y (0.85..8.05).
   */
  private sampleTreeRadius(y: number): number {
    const t = Math.max(0, Math.min(1, (y - 0.85) / 7.25));
    return 2.34 * (1 - t * 0.89) + 0.12 * Math.sin(t * Math.PI);
  }

  /**
   * Checks whether a given (y, angle) falls right over the front "A Journey to Wonder" plaque.
   */
  private isOverFrontPlaque(y: number, angle: number): boolean {
    if (y < 1.82 || y > 2.95) return false;
    // Front (+Z) corresponds to angle = 0 (where x = sin(a)*r, z = cos(a)*r)
    const wrapped = Math.atan2(Math.sin(angle), Math.cos(angle));
    return Math.abs(wrapped) < 0.54;
  }

  private buildPlanterAndGifts(): void {
    // Circular cream-stone curb wall (R = 2.45)
    const curbOuter = new THREE.Mesh(
      new THREE.CylinderGeometry(2.46, 2.54, 0.42, 48, 1, false),
      this.stoneMat,
    );
    curbOuter.position.y = 0.21;
    curbOuter.castShadow = true;
    curbOuter.receiveShadow = true;
    this.group.add(curbOuter);

    // Subtle brushed-brass decorative trim band wrapping the planter curb
    const brassBand = new THREE.Mesh(
      new THREE.TorusGeometry(2.49, 0.036, 10, 56),
      this.brassMat,
    );
    brassBand.rotation.x = Math.PI / 2;
    brassBand.position.y = 0.24;
    this.group.add(brassBand);

    // Thick pillowed frosting snow lip crowning the circular planter rim
    const snowRim = new THREE.Mesh(
      new THREE.TorusGeometry(2.38, 0.16, 12, 48),
      this.snowMat,
    );
    snowRim.rotation.x = Math.PI / 2;
    snowRim.scale.set(1, 1, 0.65);
    snowRim.position.y = 0.44;
    snowRim.receiveShadow = true;
    this.group.add(snowRim);

    // Plump snow mound inside the planter cradling the tree trunk
    const innerSnow = new THREE.Mesh(
      new THREE.SphereGeometry(2.32, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.5),
      this.snowMat,
    );
    innerSnow.scale.set(1, 0.28, 1);
    innerSnow.position.y = 0.34;
    innerSnow.receiveShadow = true;
    this.group.add(innerSnow);

    // Sturdy gingerbread-brown wooden tree trunk
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.46, 0.64, 1.48, 16),
      this.trunkMat,
    );
    trunk.position.y = 0.92;
    trunk.castShadow = true;
    this.group.add(trunk);

    // 14 Glossy lacquer wrapped Christmas presents ringed around the planter base
    const palette: Array<[string, string]> = [
      ['#cc1f34', '#f2c65a'],
      ['#1d724e', '#d62c3d'],
      ['#f4ecde', '#cc1f34'],
      ['#2959a6', '#f2c65a'],
      ['#dfa13d', '#cc1f34'],
      ['#c93f6b', '#f6efe2'],
    ];

    const giftCount = 14;
    for (let i = 0; i < giftCount; i++) {
      // Leave a wide scenic opening across the front (+Z) so floating gifts never cover the "A Journey to Wonder" plaque!
      const frac = i / (giftCount - 1);
      const angle = 0.48 + frac * (Math.PI * 2 - 0.96);
      const r = i % 2 === 0 ? 2.42 : 2.18;
      const yBase = i % 2 === 0 ? 0.0 : 0.44;
      const [boxCol, ribCol] = palette[i % palette.length];

      const w = 0.34 + ((i * 7) % 4) * 0.06;
      const h = 0.3 + ((i * 11) % 4) * 0.07;
      const d = 0.32 + ((i * 5) % 3) * 0.06;

      const { gift, lidGroup } = createTreeBaseGift(w, h, d, boxCol, ribCol, i);
      const basePos = new THREE.Vector3(Math.sin(angle) * r, yBase, Math.cos(angle) * r);
      const baseRotY = angle + ((i % 3) - 1) * 0.35;
      gift.position.copy(basePos);
      gift.rotation.y = baseRotY;
      this.group.add(gift);

      this.baseGiftHitTargets.push(gift);
      this.baseGifts.push({
        group: gift,
        lidGroup,
        basePos,
        baseRotY,
        phase: i * 0.85,
        popTimer: 0,
      });
    }
  }

  private buildSculptedPineTiers(): void {
    const pineMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#ffffff'),
      vertexColors: true,
      roughness: 0.66,
      metalness: 0.04,
    });

    const tiers: Array<{ baseY: number; radius: number; height: number; lobes: number }> = [
      { baseY: 0.85, radius: 2.35, height: 1.66, lobes: 12 },
      { baseY: 1.88, radius: 2.02, height: 1.54, lobes: 11 },
      { baseY: 2.9, radius: 1.7, height: 1.42, lobes: 10 },
      { baseY: 3.9, radius: 1.38, height: 1.28, lobes: 9 },
      { baseY: 4.88, radius: 1.06, height: 1.16, lobes: 8 },
      { baseY: 5.84, radius: 0.74, height: 1.06, lobes: 7 },
      { baseY: 6.76, radius: 0.44, height: 1.34, lobes: 6 },
    ];

    tiers.forEach((tier, idx) => {
      const phase = idx * 0.58;
      const boughGeom = createWonderPineTierGeometry(tier.radius, tier.height, tier.lobes, phase);
      const boughMesh = new THREE.Mesh(boughGeom, pineMat);
      boughMesh.position.y = tier.baseY;
      boughMesh.castShadow = true;
      boughMesh.receiveShadow = true;
      boughMesh.userData.interactiveType = 'tree-wish';
      this.treeBodyHitTargets.push(boughMesh);
      this.group.add(boughMesh);

      const snowGeom = createWonderSnowAccentGeometry(tier.radius, tier.height, tier.lobes, phase);
      const snowMesh = new THREE.Mesh(snowGeom, this.snowMat);
      snowMesh.position.y = tier.baseY;
      snowMesh.castShadow = true;
      snowMesh.receiveShadow = true;
      snowMesh.userData.interactiveType = 'tree-wish';
      this.treeBodyHitTargets.push(snowMesh);
      this.group.add(snowMesh);
    });

    // Little snowy tuft cap crowning the topmost pine tip beneath the star finial
    const tipCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
      this.snowMat,
    );
    tipCap.position.y = 7.92;
    tipCap.scale.set(1.05, 0.85, 1.05);
    this.group.add(tipCap);
  }

  /**
   * Builds the curved illuminated "A Journey to Wonder" plaque mounted cleanly in front of the boughs (y = 2.42, r = 2.52).
   */
  private buildWonderPlaque(): THREE.MeshStandardMaterial {
    const plaqueGroup = new THREE.Group();
    plaqueGroup.name = 'WonderSignPlaque';

    const arcRadius = 2.52;
    const plaqueHeight = 0.76;
    const arcSpan = 0.86; // ~49 degrees cleanly clearing every scalloped pine bough tip!

    // Solid dark-chocolate curved plaque backing
    const backMat = createGingerbreadClayMaterial('#2b150e');
    const backGeom = new THREE.CylinderGeometry(
      arcRadius - 0.03,
      arcRadius - 0.03,
      plaqueHeight * 0.95,
      32,
      1,
      true,
      -arcSpan * 0.5,
      arcSpan,
    );
    backMat.side = THREE.DoubleSide;
    const backMesh = new THREE.Mesh(backGeom, backMat);
    backMesh.position.y = 2.35;
    plaqueGroup.add(backMesh);

    // Front illuminated cursive plaque face
    const signTex = createWonderSignTexture();
    const faceMat = new THREE.MeshStandardMaterial({
      map: signTex,
      emissive: new THREE.Color('#f7c76a'),
      emissiveMap: signTex,
      emissiveIntensity: 0.48,
      roughness: 0.28,
      metalness: 0.14,
      transparent: true,
      alphaTest: 0.06,
    });
    const faceGeom = new THREE.CylinderGeometry(
      arcRadius,
      arcRadius,
      plaqueHeight,
      32,
      1,
      true,
      -arcSpan * 0.5,
      arcSpan,
    );
    const faceMesh = new THREE.Mesh(faceGeom, faceMat);
    faceMesh.position.y = 2.35;
    faceMesh.userData.interactiveType = 'tree-wish';
    this.treeBodyHitTargets.push(faceMesh);
    plaqueGroup.add(faceMesh);

    // Sculpted curved brushed-brass frame rails along top and bottom of plaque
    for (const dy of [-plaqueHeight * 0.45, plaqueHeight * 0.45]) {
      const railPts: THREE.Vector3[] = [];
      for (let i = 0; i <= 20; i++) {
        const a = -arcSpan * 0.48 + (i / 20) * arcSpan * 0.96;
        railPts.push(new THREE.Vector3(Math.sin(a) * (arcRadius + 0.02), 2.35 + dy, Math.cos(a) * (arcRadius + 0.02)));
      }
      const rail = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(railPts), 24, 0.032, 8, false),
        this.brassMat,
      );
      plaqueGroup.add(rail);
    }

    // Festive glossy red holly bow & tiny evergreen accent perched on top center of the plaque
    const redMat = createGlossLacquerMaterial('#d12234');
    const bowCenter = new THREE.Group();
    bowCenter.position.set(0, 2.35 + plaqueHeight * 0.47, arcRadius + 0.05);

    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), redMat);
    bowCenter.add(knot);
    for (const side of [-1, 1]) {
      const loop = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.032, 8, 14), redMat);
      loop.position.set(side * 0.105, 0.02, 0);
      loop.rotation.y = side * 0.25;
      loop.scale.set(1.2, 0.78, 0.75);
      bowCenter.add(loop);
    }
    plaqueGroup.add(bowCenter);

    this.group.add(plaqueGroup);
    return faceMat;
  }

  private buildSpiralGarlands(): void {
    const beadGeom = new THREE.SphereGeometry(0.048, 8, 8);
    const beadPositions: THREE.Vector3[] = [];

    for (let strand = 0; strand < 2; strand++) {
      const pts: THREE.Vector3[] = [];
      const steps = 110;
      const turns = 4.2;
      const startAngle = strand * Math.PI + 0.35;

      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const y = 7.62 - t * 6.45;
        const angle = startAngle + t * Math.PI * 2 * turns;
        const baseR = this.sampleTreeRadius(y) * 0.96 + 0.06;
        // Graceful festive swag catenary dip between bough loops
        const swagDip = Math.abs(Math.sin(t * turns * 6 * Math.PI)) * 0.14;
        const py = y - swagDip;
        const px = Math.sin(angle) * baseR;
        const pz = Math.cos(angle) * baseR;
        const vec = new THREE.Vector3(px, py, pz);
        pts.push(vec);

        if (i % 1 === 0 && !this.isOverFrontPlaque(py, angle)) {
          beadPositions.push(vec);
        }
      }

      const curve = new THREE.CatmullRomCurve3(pts);
      const wire = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 140, 0.016, 6, false),
        this.brassMat,
      );
      this.group.add(wire);
    }

    // Gleaming brushed-brass bead pearls instanced along both spiral garlands
    const beadsInst = new THREE.InstancedMesh(beadGeom, this.brassMat, beadPositions.length);
    const dummy = new THREE.Object3D();
    beadPositions.forEach((p, idx) => {
      dummy.position.copy(p);
      dummy.scale.setScalar(idx % 3 === 0 ? 1.22 : 0.88);
      dummy.updateMatrix();
      beadsInst.setMatrixAt(idx, dummy.matrix);
    });
    beadsInst.instanceMatrix.needsUpdate = true;
    this.group.add(beadsInst);
  }

  /**
   * Builds ~216 HDR glowing warm fairy bulbs (InstancedMesh, toneMapped: false).
   */
  private buildFairyLights(): THREE.InstancedMesh {
    const bulbGeom = new THREE.SphereGeometry(0.056, 8, 8);
    const bulbMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#ffffff'),
      toneMapped: false,
    });

    const placements: Array<{ pos: THREE.Vector3; meta: FairyBulbMeta }> = [];
    const targetCount = 216;
    const goldenAngle = 2.399963229728653;

    // Warm storybook fairy light palette (calibrated so bulbs sparkle cleanly without white-out glare)
    const palette: Array<[number, number, number]> = [
      [1.45, 1.08, 0.45], // Warm amber gold
      [1.52, 1.32, 0.82], // Champagne ivory
      [1.48, 0.92, 0.36], // Cozy honey glow
      [1.38, 1.15, 0.58], // Soft candle gold
      [1.45, 0.55, 0.48], // Occasional festive ruby twinkle
    ];

    for (let i = 0; i < targetCount; i++) {
      // Slightly denser near lower wider boughs for balanced miniature glow
      const u = (i + 0.5) / targetCount;
      const y = 1.05 + Math.pow(u, 0.76) * 6.82;
      const angle = i * goldenAngle + 0.8;

      if (this.isOverFrontPlaque(y, angle)) {
        continue;
      }

      const r = this.sampleTreeRadius(y) * (0.94 + ((i * 7) % 5) * 0.025) + 0.05;
      const pos = new THREE.Vector3(Math.sin(angle) * r, y, Math.cos(angle) * r);
      const [baseR, baseG, baseB] = palette[i % palette.length];

      placements.push({
        pos,
        meta: {
          y,
          angle,
          phase: i * 0.73,
          speed: 1.8 + (i % 7) * 0.34,
          baseR,
          baseG,
          baseB,
        },
      });
    }

    const inst = new THREE.InstancedMesh(bulbGeom, bulbMat, placements.length);
    const dummy = new THREE.Object3D();

    placements.forEach((entry, idx) => {
      dummy.position.copy(entry.pos);
      dummy.scale.setScalar(0.85 + (idx % 4) * 0.14);
      dummy.updateMatrix();
      inst.setMatrixAt(idx, dummy.matrix);
      this.tmpColor.setRGB(entry.meta.baseR, entry.meta.baseG, entry.meta.baseB);
      inst.setColorAt(idx, this.tmpColor);
      this.fairyMeta.push(entry.meta);
    });

    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    this.group.add(inst);
    return inst;
  }

  /**
   * Builds ~36 glossy lacquer decorative baubles nestled on the Wonder Tree boughs.
   */
  private buildDecorativeBaubles(): void {
    const baubleMats: THREE.Material[] = [
      createGlossLacquerMaterial('#ffffff', createSnowflakeBaubleTexture()),
      createGlossLacquerMaterial('#cf1f33'),
      this.brassMat,
      createGlossLacquerMaterial('#f5ede0'),
      createGlossLacquerMaterial('#257e5e'),
      createGlossLacquerMaterial('#d98d36'),
    ];

    const sphereGeom = new THREE.SphereGeometry(0.145, 18, 14);
    const capGeom = new THREE.CylinderGeometry(0.036, 0.048, 0.055, 10);

    const goldenAngle = 2.399963229728653;
    let placed = 0;
    let idx = 0;

    while (placed < 36 && idx < 64) {
      const u = (idx + 0.5) / 42;
      const y = 1.25 + Math.pow(Math.min(0.98, u), 0.82) * 5.85;
      const angle = idx * goldenAngle + 1.4;
      idx++;

      if (this.isOverFrontPlaque(y, angle)) {
        continue;
      }

      const r = this.sampleTreeRadius(y) * 0.94 + 0.04;
      const ornament = new THREE.Group();
      ornament.position.set(Math.sin(angle) * r, y, Math.cos(angle) * r);
      ornament.rotation.y = angle;

      const scale = 0.86 + (placed % 4) * 0.12;
      const sphere = new THREE.Mesh(sphereGeom, baubleMats[placed % baubleMats.length]);
      sphere.scale.setScalar(scale);
      sphere.castShadow = true;
      ornament.add(sphere);

      const cap = new THREE.Mesh(capGeom, this.brassMat);
      cap.position.y = 0.145 * scale;
      ornament.add(cap);

      this.group.add(ornament);
      this.decorativeBaubles.push({
        group: ornament,
        baseRadius: r,
        baseY: y,
        baseAngle: angle,
        phase: placed * 0.72,
      });
      placed++;
    }
  }

  /**
   * Builds the glowing sculpted 3D golden star crown at y = 8.55 with rotating radial halo sprite.
   */
  private buildGoldenStarCrown(): {
    haloSprite: THREE.Sprite;
    coreMat: THREE.MeshBasicMaterial;
    outerMat: THREE.MeshStandardMaterial;
  } {
    // Slender brushed-brass spire finial emerging from tier 6 up to the star crown
    const spireStem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.085, 0.72, 12),
      this.brassMat,
    );
    spireStem.position.y = 8.15;
    this.group.add(spireStem);

    const spireCollar = new THREE.Mesh(
      new THREE.TorusGeometry(0.13, 0.036, 10, 20),
      this.brassMat,
    );
    spireCollar.rotation.x = Math.PI / 2;
    spireCollar.position.y = 8.12;
    this.group.add(spireCollar);

    // Main star crown group centered at y = 8.55
    this.starGroup.name = 'WonderStarCrown';
    this.starGroup.position.set(0, 8.55, 0);

    const outerMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#ffd970'),
      emissive: new THREE.Color('#ffbd45'),
      emissiveIntensity: 1.05,
      metalness: 0.72,
      roughness: 0.18,
    });
    const outerStarGeom = createPlumpStarGeometry(0.56, 0.25, 0.14, 0.065);
    const outerStarMesh = new THREE.Mesh(outerStarGeom, outerMat);
    outerStarMesh.userData.interactiveType = 'tree-star';
    outerStarMesh.castShadow = true;
    this.starGroup.add(outerStarMesh);

    // Bright HDR inner jewel star core
    const coreMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(1.65, 1.35, 0.68),
      toneMapped: false,
    });
    const innerStarGeom = createPlumpStarGeometry(0.32, 0.15, 0.18, 0.04);
    const innerStarMesh = new THREE.Mesh(innerStarGeom, coreMat);
    innerStarMesh.userData.interactiveType = 'tree-star';
    this.starGroup.add(innerStarMesh);

    // Delicate orbiting golden ring of 8 miniature starlight beads
    const orbitBeadGeom = new THREE.SphereGeometry(0.042, 8, 8);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const bead = new THREE.Mesh(orbitBeadGeom, coreMat);
      bead.position.set(Math.cos(a) * 0.76, Math.sin(a * 2) * 0.08, Math.sin(a) * 0.76);
      this.starOrbitRing.add(bead);
    }
    this.starOrbitRing.rotation.x = 0.35;
    this.starGroup.add(this.starOrbitRing);

    // Soft rotating radial golden halo sprite
    const haloTex = createRadialGlowTexture('#fffce8', '#ffbb42');
    const haloSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: haloTex,
        color: '#ffe08a',
        transparent: true,
        opacity: 0.46,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    haloSprite.scale.set(1.75, 1.75, 1);
    this.starGroup.add(haloSprite);

    // Generous transparent click target sphere around the star crown
    const hitSphere = new THREE.Mesh(
      new THREE.SphereGeometry(0.82, 12, 10),
      new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    );
    hitSphere.userData.interactiveType = 'tree-star';
    this.starGroup.add(hitSphere);

    this.starHitTargets.push(hitSphere, outerStarMesh, innerStarMesh);
    this.group.add(this.starGroup);

    return { haloSprite, coreMat, outerMat };
  }

  /**
   * Pre-computes curated hanging slots for Wish Ornaments.
   * The first 5 starter slots face nicely toward the front-south diorama view while keeping
   * the "A Journey to Wonder" plaque 100% unobstructed!
   */
  private initWishSlots(): void {
    const heroStarterAngles: Array<{ y: number; angle: number }> = [
      { y: 3.55, angle: 0.28 },
      { y: 4.45, angle: -0.58 },
      { y: 3.45, angle: -0.92 },
      { y: 5.35, angle: 0.56 },
      { y: 4.25, angle: 1.08 },
    ];

    for (const s of heroStarterAngles) {
      const r = this.sampleTreeRadius(s.y) + 0.14;
      this.wishSlots.push({
        pos: new THREE.Vector3(Math.sin(s.angle) * r, s.y, Math.cos(s.angle) * r),
        angle: s.angle,
      });
    }

    // Additional well-spaced spiral slots all around the Wonder Tree
    const goldenAngle = 2.399963229728653;
    for (let i = 0; i < 38; i++) {
      const y = 1.65 + ((i * 0.6180339887) % 1) * 5.35;
      const angle = i * goldenAngle + 0.95;
      if (this.isOverFrontPlaque(y, angle)) {
        continue;
      }
      const r = this.sampleTreeRadius(y) + 0.14;
      const candidate = new THREE.Vector3(Math.sin(angle) * r, y, Math.cos(angle) * r);
      const tooClose = this.wishSlots.some((slot) => slot.pos.distanceTo(candidate) < 0.68);
      if (!tooClose) {
        this.wishSlots.push({ pos: candidate, angle });
      }
    }
  }

  private allocateWishSlot(): number {
    for (let i = 0; i < this.wishSlots.length; i++) {
      if (!this.occupiedSlots.has(i)) {
        this.occupiedSlots.add(i);
        return i;
      }
    }
    // Dynamically extend slot table if user hangs lots of wishes
    const idx = this.wishSlots.length;
    const y = 1.6 + ((idx * 0.37) % 1) * 5.2;
    const angle = idx * 2.399963229728653 + 0.4;
    const r = this.sampleTreeRadius(y) + 0.16;
    this.wishSlots.push({
      pos: new THREE.Vector3(Math.sin(angle) * r, y, Math.cos(angle) * r),
      angle,
    });
    this.occupiedSlots.add(idx);
    return idx;
  }

  private createWishOrnamentVisual(
    style: OrnamentStyle,
    colorHex: string,
  ): { group: THREE.Group; mesh: THREE.Mesh; baseEmissive: number } {
    const holder = new THREE.Group();

    let geom: THREE.BufferGeometry;
    let baseEmissive: number;

    if (style === 'crystal') {
      geom = this.crystalGeom;
      baseEmissive = 0.72;
    } else if (style === 'star') {
      geom = this.starOrbGeom;
      baseEmissive = 0.78;
    } else {
      geom = this.baubleGeom;
      baseEmissive = 0.52;
    }

    const mat = createGlossLacquerMaterial(colorHex);
    mat.emissive = new THREE.Color(colorHex);
    mat.emissiveIntensity = baseEmissive;

    const mesh = new THREE.Mesh(geom, mat);
    mesh.position.y = -0.22;
    mesh.castShadow = true;
    holder.add(mesh);

    // Delicate brushed-brass hanging stem & fluted ornament crown cap
    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.012, 0.14, 6),
      this.brassMat,
    );
    stem.position.y = -0.04;
    holder.add(stem);

    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.062, 0.065, 10),
      this.brassMat,
    );
    cap.position.y = -0.055;
    holder.add(cap);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.01, 6, 12), this.brassMat);
    ring.position.y = 0.01;
    holder.add(ring);

    return { group: holder, mesh, baseEmissive };
  }

  private spawnLocalSparkles(origin: THREE.Vector3, colorHex: string, count: number): void {
    const col = new THREE.Color(colorHex).multiplyScalar(1.9);
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: col,
        transparent: true,
        opacity: 1,
        toneMapped: false,
      });
      const mesh = new THREE.Mesh(this.sparkleGeom, mat);
      mesh.position.copy(origin);
      this.group.add(mesh);

      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.7;
      const speed = 0.8 + Math.random() * 1.4;
      this.sparkles.push({
        mesh,
        vel: new THREE.Vector3(
          Math.sin(phi) * Math.cos(theta) * speed,
          0.6 + Math.cos(phi) * speed,
          Math.sin(phi) * Math.sin(theta) * speed,
        ),
        life: 0,
        maxLife: 0.65 + Math.random() * 0.45,
      });
    }
  }

  private attachWishToSlot(wish: WishItem, slotIndex: number): WishOrnamentRecord {
    const slot = this.wishSlots[slotIndex];
    const pivot = new THREE.Group();
    pivot.position.copy(slot.pos);
    pivot.rotation.y = slot.angle;

    const { group: visualGroup, mesh, baseEmissive } = this.createWishOrnamentVisual(
      wish.style,
      wish.color,
    );
    pivot.add(visualGroup);

    const record: WishOrnamentRecord = {
      pivot,
      mesh,
      wish,
      seedIndex: slotIndex,
      baseEmissive,
      hover: 0,
      velX: 0,
      velZ: 0,
      angleX: 0,
      angleZ: 0,
    };

    mesh.userData.interactiveType = 'wish-orb';
    mesh.userData.wishRecord = record;
    pivot.userData.interactiveType = 'wish-orb';
    pivot.userData.wishRecord = record;

    this.group.add(pivot);
    this.wishRecords.push(record);
    this.wishHitTargets.push(mesh);
    return record;
  }

  /**
   * Immediately hangs a wish ornament on the Wonder Tree (deduplicated by wish.id).
   */
  public attachWishInstant(wish: WishItem): WishOrnamentRecord | null {
    const existing = this.wishRecords.find((r) => r.wish.id === wish.id);
    if (existing) {
      return existing;
    }
    const slotIndex = this.allocateWishSlot();
    return this.attachWishToSlot(wish, slotIndex);
  }

  /**
   * Launches a multi-stage atmospheric Wish Ceremony:
   *  1) Brief hush-dim across all 216 fairy lights + expanding golden plaza magic circle
   *  2) Streaming bottom-to-top cascading light-up + twin ascending starlight helix ribbons
   *  3) Crown Star peak ignition + horizontal halo shockwave + soft aurora sky pillar
   *  4) Wish ornament glides smoothly into its permanent tree branch slot!
   */
  public launchWishOrnament(
    wish: WishItem,
    onLanded?: () => void,
    onPeakIgnite?: () => void,
  ): void {
    const existing = this.wishRecords.find((r) => r.wish.id === wish.id);
    if (existing) {
      this.nudgeWish(existing);
      onLanded?.();
      return;
    }

    const slotIndex = this.allocateWishSlot();
    const slot = this.wishSlots[slotIndex];
    const startPos = new THREE.Vector3(0, 1.35, 3.65);
    const endPos = slot.pos.clone();
    const midXZ = startPos.clone().lerp(endPos, 0.5);
    const controlPos = new THREE.Vector3(
      midXZ.x * 1.35 + (slot.pos.x >= 0 ? 1.15 : -1.15),
      Math.max(startPos.y, endPos.y) + 2.4,
      midXZ.z * 1.15 + 1.2,
    );

    const { group } = this.createWishOrnamentVisual(wish.style, wish.color);
    group.position.copy(startPos);
    group.scale.setScalar(0.35);
    this.group.add(group);

    this.flyingJobs.push({
      wish,
      slotIndex,
      startPos,
      controlPos,
      endPos,
      group,
      elapsed: 0,
      duration: 3.35,
      trailTimer: 0,
      onPeakIgnite,
      peakFired: false,
      onLanded,
    });

    // Begin atmospheric 4.8-second streaming tree light-up symphony!
    this.wishCeremony.active = true;
    this.wishCeremony.elapsed = 0;
    this.wishCeremony.duration = 4.8;
    this.wishCeremony.wishColor.set(wish.color);
    this.wishCeremony.wishHex = wish.color;
    this.wishCeremony.peakFired = false;
    this.wishCeremony.onPeakIgnite = onPeakIgnite;

    // Gentle celebratory wish sway on existing ornaments
    for (const rec of this.wishRecords) {
      rec.velX += (Math.random() - 0.5) * 2.2;
      rec.velZ += (Math.random() - 0.5) * 2.2;
    }
  }

  /**
   * Triggers a cascading golden light finale wave from the star crown down through every fairy bulb
   * and returns the star crown's world-space position.
   */
  public triggerStarFinale(): THREE.Vector3 {
    this.finaleTimer = this.finaleDuration;

    // Celebratory playful sway & glow across all wish ornaments
    for (const rec of this.wishRecords) {
      rec.velX += (Math.random() - 0.5) * 4.5;
      rec.velZ += (Math.random() - 0.5) * 4.5;
      rec.hover = 1.0;
    }

    this.spawnLocalSparkles(new THREE.Vector3(0, 8.55, 0), '#ffe082', 26);

    const worldPos = new THREE.Vector3();
    this.starGroup.getWorldPosition(worldPos);
    return worldPos;
  }

  /**
   * Gives a hanging wish ornament a lively pendulum swing impulse and brief radiance boost.
   */
  public nudgeWish(rec: WishOrnamentRecord): void {
    const dirX = rec.angleX >= 0 ? -1 : 1;
    const dirZ = rec.angleZ >= 0 ? -1 : 1;
    rec.velX += dirX * (5.2 + Math.random() * 2.2);
    rec.velZ += dirZ * (4.6 + Math.random() * 2.2);
    rec.hover = 1.0;
  }

  public update(
    elapsed: number,
    dt: number,
    audio: { bass: number; high: number; overall: number },
  ): void {
    const safeDt = Math.min(dt, 0.05);
    const bass = Math.max(0, Math.min(1.5, audio.bass));
    const high = Math.max(0, Math.min(1.5, audio.high));
    const overall = Math.max(0, Math.min(1.5, audio.overall));

    // Advance star finale wave timer & Atmospheric Streaming Wish Ceremony state
    const finaleActive = this.finaleTimer > 0;
    let finaleProgress = 0;
    if (finaleActive) {
      this.finaleTimer = Math.max(0, this.finaleTimer - safeDt);
      finaleProgress = 1 - this.finaleTimer / this.finaleDuration;
    }

    let ceremonyDim = 1.0;
    let ceremonyStreamFront = -1; // 0..1 ascending streaming light-up wave height
    let ceremonyPeakGlow = 0;
    let ceremonyAfterglow = 0;

    if (this.wishCeremony.active) {
      this.wishCeremony.elapsed += safeDt;
      const ce = this.wishCeremony.elapsed;
      const wc = this.wishCeremony.wishColor;

      // Stage 1 (0..0.48s): Dramatic hushed candle-dim + expanding golden plaza magic circle
      if (ce < 0.48) {
        const k = ce / 0.48;
        ceremonyDim = THREE.MathUtils.lerp(1.0, 0.16, Math.sin(k * Math.PI * 0.5));
      } else if (ce < 2.48) {
        // Stage 2 (0.48..2.48s): Streaming bottom-to-top cascading light-up!
        ceremonyDim = 0.16;
        const st = (ce - 0.48) / 2.0;
        ceremonyStreamFront = st < 0.5 ? 2 * st * st : 1 - Math.pow(-2 * st + 2, 2) * 0.5;
      } else {
        // Stage 3 & 4 (2.48..4.8s): Crown Star peak ignition + warm serene harmonic breath
        if (!this.wishCeremony.peakFired) {
          this.wishCeremony.peakFired = true;
          this.spawnLocalSparkles(new THREE.Vector3(0, 8.55, 0), '#ffe48c', 28);
          this.spawnLocalSparkles(new THREE.Vector3(0, 8.55, 0), this.wishCeremony.wishHex, 18);
          this.wishCeremony.onPeakIgnite?.();
        }
        const pt = Math.min(1, (ce - 2.48) / 2.32);
        ceremonyStreamFront = 1.25;
        ceremonyPeakGlow = Math.exp(-pt * 3.8);
        ceremonyAfterglow = Math.max(0, 1 - pt);
      }

      // Animate expanding golden-wish floor magic circle on plaza (0..2.1s)
      if (ce < 2.15) {
        const rt = ce / 2.15;
        const easeR = 1 - Math.pow(1 - rt, 2.5);
        this.plazaRippleRing.visible = true;
        this.plazaRippleRing.scale.setScalar(2.45 + easeR * 7.2);
        this.plazaRippleMat.color.copy(wc).lerp(new THREE.Color('#ffe596'), 0.55);
        this.plazaRippleMat.opacity = Math.sin(rt * Math.PI) * 0.58;
      } else {
        this.plazaRippleRing.visible = false;
      }

      // Animate Crown Star horizontal shockwave ring + soft aurora sky pillar (2.45..4.65s)
      if (ce >= 2.45 && ce < 4.65) {
        const ct = (ce - 2.45) / 2.2;
        const easeC = 1 - Math.pow(1 - ct, 2.4);
        this.crownShockRing.visible = true;
        this.crownShockRing.scale.setScalar(0.55 + easeC * 6.8);
        this.crownShockMat.color.copy(wc).lerp(new THREE.Color('#ffe89a'), 0.52);
        this.crownShockMat.opacity = Math.pow(1 - ct, 1.45) * 0.72;

        this.skyLightPillar.visible = true;
        this.skyPillarUniforms.uTime.value = elapsed;
        this.skyPillarUniforms.uColor.value.copy(wc).lerp(new THREE.Color('#ffe49e'), 0.58);
        this.skyPillarUniforms.uOpacity.value = Math.sin(ct * Math.PI) * 0.28;
      } else {
        this.crownShockRing.visible = false;
        this.skyLightPillar.visible = false;
      }

      if (ce >= this.wishCeremony.duration) {
        this.wishCeremony.active = false;
        this.plazaRippleRing.visible = false;
        this.crownShockRing.visible = false;
        this.skyLightPillar.visible = false;
      }
    }

    // 1. Animate ~216 HDR fairy bulbs with twinkling + audio response + TRUE STREAMING LIGHT-UP!
    const wc = this.wishCeremony.wishColor;
    for (let i = 0; i < this.fairyMeta.length; i++) {
      const m = this.fairyMeta[i];
      const twinkle = 0.78 + 0.28 * Math.sin(elapsed * m.speed + m.phase);
      const highShimmer = high * 0.55 * (0.5 + 0.5 * Math.sin(elapsed * 11 + m.phase * 2.1));
      const bassSwell = bass * 0.42;

      let mult = twinkle + highShimmer + bassSwell;
      let r = m.baseR * mult;
      let g = m.baseG * mult;
      let b = m.baseB * mult;

      if (this.wishCeremony.active) {
        // Height normalized 0 (bottom) .. 1 (crown) with gentle spiral angular lead!
        const angleNorm = ((m.angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) / (Math.PI * 2);
        const normH = THREE.MathUtils.clamp((m.y - 1.0) / 6.9, 0, 1);
        const spiralH = THREE.MathUtils.clamp(normH + (angleNorm - 0.5) * 0.055, 0, 1);

        if (ceremonyStreamFront < 0) {
          // Stage 1: Hushed warm candle-dim before ignition
          r *= ceremonyDim;
          g *= ceremonyDim;
          b *= ceremonyDim;
        } else if (ceremonyStreamFront <= 1.05) {
          // Stage 2: Streaming bottom-to-top sequential ignition wave!
          if (spiralH > ceremonyStreamFront + 0.04) {
            r *= 0.16;
            g *= 0.16;
            b *= 0.16;
          } else {
            const distBehind = Math.max(0, ceremonyStreamFront - spiralH);
            const crest = Math.exp(-distBehind * distBehind * 48.0);
            const litScale = 1.24 + crest * 0.85;
            r = m.baseR * litScale + (wc.r * 0.95 + 0.65) * crest;
            g = m.baseG * litScale + (wc.g * 0.95 + 0.52) * crest;
            b = m.baseB * litScale + (wc.b * 0.95 + 0.26) * crest;
          }
        } else {
          // Stage 3 & 4: Full-tree warm celebratory breath with wish-color harmonic shimmer!
          const breathWave = 0.5 + 0.5 * Math.sin(elapsed * 5.2 - normH * 5.5);
          const glowLift = 1 + ceremonyAfterglow * (0.34 + breathWave * 0.24) + ceremonyPeakGlow * 0.45;
          r = r * glowLift + wc.r * ceremonyAfterglow * 0.42;
          g = g * glowLift + wc.g * ceremonyAfterglow * 0.42;
          b = b * glowLift + wc.b * ceremonyAfterglow * 0.42;
        }
      } else if (finaleActive) {
        // Cascading golden wave sweeping top -> bottom -> top
        const normH = (m.y - 1.0) / 7.0;
        const waveCenter =
          finaleProgress < 0.55
            ? 1 - (finaleProgress / 0.55) * 1.15
            : ((finaleProgress - 0.55) / 0.45) * 1.15;
        const dist = Math.abs(normH - waveCenter);
        const goldWave = Math.exp(-dist * dist * 16) * 2.1;
        r += goldWave * 1.35;
        g += goldWave * 1.05;
        b += goldWave * 0.45;
      }

      this.tmpColor.setRGB(r, g, b);
      this.fairyInstanced.setColorAt(i, this.tmpColor);
    }
    if (this.fairyInstanced.instanceColor) {
      this.fairyInstanced.instanceColor.needsUpdate = true;
    }

    // 2. Animate curved "A Journey to Wonder" plaque warm pulse
    const plaquePulse =
      0.46 +
      Math.sin(elapsed * 2.1) * 0.05 +
      bass * 0.14 +
      (finaleActive ? 0.22 : 0) +
      ceremonyAfterglow * 0.28;
    this.plaqueMat.emissiveIntensity = plaquePulse;

    // 3. Animate golden 3D Star Crown, halo sprite & orbiting beads
    const starSpinBoost =
      (finaleActive ? Math.sin(finaleProgress * Math.PI) * 5.2 : 0) +
      ceremonyPeakGlow * 7.5 +
      ceremonyAfterglow * 2.2;
    this.starGroup.rotation.y += safeDt * (0.58 + overall * 0.45 + starSpinBoost);
    this.starOrbitRing.rotation.y -= safeDt * (1.2 + high * 0.9 + ceremonyAfterglow * 2.4);
    this.starOrbitRing.rotation.z = Math.sin(elapsed * 1.4) * 0.25;

    const starBeatScale =
      1 +
      Math.sin(elapsed * 2.8) * 0.035 +
      bass * 0.08 +
      (finaleActive ? Math.sin(finaleProgress * Math.PI) * 0.28 : 0) +
      ceremonyPeakGlow * 0.36;
    this.starGroup.scale.setScalar(starBeatScale);

    const haloPulse =
      1.65 +
      Math.sin(elapsed * 3.1) * 0.14 +
      overall * 0.28 +
      (finaleActive ? 0.72 : 0) +
      ceremonyPeakGlow * 1.05;
    this.starHaloSprite.scale.set(haloPulse, haloPulse, 1);
    this.starHaloSprite.material.rotation = elapsed * 0.24;
    this.starHaloSprite.material.opacity = Math.min(
      0.85,
      0.42 + bass * 0.12 + (finaleActive ? 0.22 : 0) + ceremonyPeakGlow * 0.36,
    );

    const crownRadiant = 1 + bass * 0.25 + (finaleActive ? 0.55 : 0) + ceremonyPeakGlow * 0.65;
    this.starCoreMat.color.setRGB(1.65 * crownRadiant, 1.35 * crownRadiant, 0.68 * crownRadiant);
    this.starOuterMat.emissiveIntensity =
      0.72 + bass * 0.3 + (finaleActive ? 0.65 : 0) + ceremonyPeakGlow * 0.7;

    // 4. Animate hanging Wish Ornaments (damped pendulum physics + gentle breeze + emissive shimmer)
    const pendK = 24;
    const pendDamp = 2.4;
    for (const rec of this.wishRecords) {
      const breezeX = Math.sin(elapsed * 1.5 + rec.seedIndex * 1.7) * 0.04;
      const breezeZ = Math.cos(elapsed * 1.25 + rec.seedIndex * 1.3) * 0.035;

      rec.velX += (-pendK * rec.angleX - pendDamp * rec.velX) * safeDt;
      rec.velZ += (-pendK * rec.angleZ - pendDamp * rec.velZ) * safeDt;
      rec.angleX = Math.max(-0.65, Math.min(0.65, rec.angleX + rec.velX * safeDt));
      rec.angleZ = Math.max(-0.65, Math.min(0.65, rec.angleZ + rec.velZ * safeDt));

      rec.pivot.rotation.x = rec.angleX + breezeX;
      rec.pivot.rotation.z = rec.angleZ + breezeZ;
      rec.mesh.rotation.y += safeDt * (0.45 + rec.hover * 2.2);

      rec.hover = Math.max(0, rec.hover - safeDt * 1.4);
      const mat = rec.mesh.material as THREE.MeshPhysicalMaterial;
      mat.emissiveIntensity =
        rec.baseEmissive +
        rec.hover * 1.15 +
        Math.sin(elapsed * 2.4 + rec.seedIndex) * 0.1 +
        overall * 0.25 +
        (finaleActive ? 0.6 : 0) +
        ceremonyAfterglow * 0.55;
    }

    // 5. Atmospheric Multi-Stage Spiral Wish Flight (gather -> twin-helix stream to Crown Star -> glide to branch!)
    for (let i = this.flyingJobs.length - 1; i >= 0; i--) {
      const job = this.flyingJobs[i];
      job.elapsed += safeDt;
      const je = job.elapsed;

      if (je < 0.48) {
        // Stage 1: Luminous orb gathers energy smoothly in front of tree base
        const k = je / 0.48;
        const ease = 1 - Math.pow(1 - k, 3);
        job.group.position.set(0, 1.1 + ease * 0.35, 3.65 - ease * 0.6);
        job.group.scale.setScalar(0.35 + ease * 1.15);
        job.group.rotation.y += safeDt * 4.5;
      } else if (je < 2.48) {
        // Stage 2: Twin-helix ascending ribbon riding right on the streaming light-up wave up to y = 8.55!
        const st = (je - 0.48) / 2.0;
        const ease = st < 0.5 ? 2 * st * st : 1 - Math.pow(-2 * st + 2, 2) * 0.5;
        const y = THREE.MathUtils.lerp(1.25, 8.55, ease);
        const r = this.sampleTreeRadius(Math.min(7.8, y)) * 1.18 + 0.42 * (1 - ease * 0.65);
        const angle = ease * Math.PI * 4.0; // 2 full sweeping turns around the tree

        job.group.position.set(Math.sin(angle) * r, y, Math.cos(angle) * r);
        job.group.rotation.y += safeDt * 9.5;
        job.group.scale.setScalar(1.45 - ease * 0.22 + Math.sin(st * Math.PI) * 0.25);

        // Emit twin-strand golden & wish-color luminous helix trail!
        job.trailTimer += safeDt;
        if (job.trailTimer >= 0.022) {
          job.trailTimer = 0;
          this.spawnLocalSparkles(job.group.position, job.wish.color, 3);
          // Opposite-side mirror twin-ribbon sparkle!
          const mirrorPos = new THREE.Vector3(
            Math.sin(angle + Math.PI) * r,
            Math.max(1.1, y - 0.22),
            Math.cos(angle + Math.PI) * r,
          );
          this.spawnLocalSparkles(mirrorPos, '#ffe494', 2);
          if (Math.random() < 0.5) {
            this.spawnLocalSparkles(job.group.position, '#72d6ff', 1);
          }
        }
      } else {
        // Stage 3: Gracefully arcs from the ignited Crown Star down onto its permanent branch slot!
        const lt = Math.min(1, (je - 2.48) / Math.max(0.4, job.duration - 2.48));
        const ease = 1 - Math.pow(1 - lt, 3);
        const apexPos = new THREE.Vector3(0, 8.55, 0.35);
        const midX = job.endPos.x * 1.35;
        const midZ = job.endPos.z * 1.35;
        const midY = (8.55 + job.endPos.y) * 0.5 + 0.9;

        const inv = 1 - ease;
        job.group.position.set(
          inv * inv * apexPos.x + 2 * inv * ease * midX + ease * ease * job.endPos.x,
          inv * inv * apexPos.y + 2 * inv * ease * midY + ease * ease * job.endPos.y,
          inv * inv * apexPos.z + 2 * inv * ease * midZ + ease * ease * job.endPos.z,
        );
        job.group.rotation.y += safeDt * 6.0;
        job.group.scale.setScalar(1.25 - ease * 0.25);

        job.trailTimer += safeDt;
        if (job.trailTimer >= 0.032) {
          job.trailTimer = 0;
          this.spawnLocalSparkles(job.group.position, job.wish.color, 2);
        }

        if (lt >= 1) {
          this.group.remove(job.group);
          const rec = this.attachWishToSlot(job.wish, job.slotIndex);
          this.nudgeWish(rec);
          this.spawnLocalSparkles(job.endPos, job.wish.color, 22);
          this.spawnLocalSparkles(job.endPos, '#ffe494', 12);
          job.onLanded?.();
          this.flyingJobs.splice(i, 1);
        }
      }
    }

    // 6. Update floating sparkles
    for (let i = this.sparkles.length - 1; i >= 0; i--) {
      const sp = this.sparkles[i];
      sp.life += safeDt;
      if (sp.life >= sp.maxLife) {
        this.group.remove(sp.mesh);
        (sp.mesh.material as THREE.Material).dispose();
        this.sparkles.splice(i, 1);
        continue;
      }
      const norm = sp.life / sp.maxLife;
      sp.vel.y -= (this.magicFloatAmount > 0.5 ? -0.9 : 1.8) * safeDt;
      sp.mesh.position.addScaledVector(sp.vel, safeDt);
      sp.mesh.rotation.x += safeDt * 6;
      sp.mesh.rotation.y += safeDt * 5;
      sp.mesh.scale.setScalar(Math.max(0.01, Math.sin(norm * Math.PI) * 1.1));
      (sp.mesh.material as THREE.MeshBasicMaterial).opacity = 1 - norm;
    }

    // 7. Animate clickable base gift boxes & floating decorative baubles in zero-G!
    const floatAlpha = 1 - Math.exp(-safeDt * 3.8);
    this.magicFloatAmount += (this.magicFloatTarget - this.magicFloatAmount) * floatAlpha;

    for (const db of this.decorativeBaubles) {
      const radialDrift =
        this.magicFloatAmount * (0.28 + Math.sin(elapsed * 1.4 + db.phase) * 0.14);
      const orbitDrift = this.magicFloatAmount * Math.sin(elapsed * 0.65 + db.phase) * 0.18;
      const yDrift = this.magicFloatAmount * Math.cos(elapsed * 1.6 + db.phase) * 0.16;
      const a = db.baseAngle + orbitDrift;
      const r = db.baseRadius + radialDrift;
      db.group.position.set(Math.sin(a) * r, db.baseY + yDrift, Math.cos(a) * r);
      db.group.rotation.y = a + this.magicFloatAmount * elapsed * 0.55;
      db.group.rotation.z = this.magicFloatAmount * Math.sin(elapsed * 1.5 + db.phase) * 0.22;
    }

    for (const g of this.baseGifts) {
      let popLift = 0;
      let lidLift = 0;
      let lidTilt = 0;
      let spinBoost = 0;
      if (g.popTimer > 0) {
        g.popTimer = Math.max(0, g.popTimer - safeDt);
        const p = 1 - g.popTimer / 1.15;
        popLift = Math.sin(p * Math.PI) * 0.48;
        lidLift = Math.sin(Math.min(1, p * 1.25) * Math.PI) * 0.42;
        lidTilt = Math.sin(Math.min(1, p * 1.25) * Math.PI) * 0.72;
        spinBoost = Math.sin(p * Math.PI) * 0.85;
      }

      const floatH =
        this.magicFloatAmount * (0.72 + Math.sin(elapsed * 1.7 + g.phase) * 0.28 + (g.phase % 0.65));
      g.group.position.set(
        g.basePos.x + this.magicFloatAmount * Math.sin(elapsed * 0.9 + g.phase) * 0.14,
        g.basePos.y + floatH + popLift,
        g.basePos.z + this.magicFloatAmount * Math.cos(elapsed * 0.85 + g.phase) * 0.14,
      );
      g.group.rotation.y =
        g.baseRotY + spinBoost + this.magicFloatAmount * Math.sin(elapsed * 0.8 + g.phase) * 0.85;
      g.group.rotation.x = this.magicFloatAmount * Math.sin(elapsed * 1.2 + g.phase) * 0.22;
      g.group.rotation.z = this.magicFloatAmount * Math.cos(elapsed * 1.1 + g.phase) * 0.2;

      const baseLidY = g.lidGroup.userData.restY ?? g.lidGroup.position.y;
      if (g.lidGroup.userData.restY === undefined) {
        g.lidGroup.userData.restY = baseLidY;
      }
      g.lidGroup.position.y = baseLidY + lidLift;
      g.lidGroup.rotation.z = lidTilt;
      g.lidGroup.rotation.x = -lidTilt * 0.45;
    }
  }

  public setMagicFloat(active: boolean): void {
    this.magicFloatTarget = active ? 1 : 0;
  }

  public popBaseGift(target?: THREE.Object3D): THREE.Vector3 {
    const idx =
      typeof target?.userData.giftIndex === 'number'
        ? target.userData.giftIndex
        : Math.floor(Math.random() * this.baseGifts.length);
    const rig = this.baseGifts[idx] ?? this.baseGifts[0];
    const worldPos = new THREE.Vector3(0, 0.8, 2.3);
    if (rig) {
      rig.popTimer = 1.15;
      rig.group.getWorldPosition(worldPos);
      worldPos.y += 0.55;
      this.spawnLocalSparkles(
        rig.group.position.clone().add(new THREE.Vector3(0, 0.45, 0)),
        '#ffe082',
        14,
      );
    }
    return worldPos;
  }
}
