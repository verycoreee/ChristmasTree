import * as THREE from 'three';
import { SurpriseIconKey } from '../config/surprises';
import {
  ISLAND_RADIUS,
  LANDMARKS,
  PLAZA_INNER_RADIUS,
  PLAZA_OUTER_RADIUS,
  STREET_LAMP_POSITIONS,
} from '../config/worldLayout';
import {
  createBrushedBrassMaterial,
  createCheckeredPlazaTexture,
  createFrostingSnowMaterial,
  createGingerbreadClayMaterial,
  createGlossLacquerMaterial,
  createRadialGlowTexture,
  createSnowflakeBaubleTexture,
} from '../scene/toyMaterials';

interface GiantBaubleRig {
  root: THREE.Group;
  squishPivot: THREE.Group;
  sphereMesh: THREE.Mesh;
  material: THREE.MeshPhysicalMaterial;
  baseTiltZ: number;
  baseTiltX: number;
  squash: number;
  squashVel: number;
  wobble: number;
  wobbleVel: number;
  flash: number;
}

interface OrbitalRingRig {
  pivot: THREE.Group;
  grove: THREE.Group;
  speed: number;
  boostSpeed: number;
  baseTiltX: number;
  baseTiltZ: number;
  phase: number;
  bulbMat: THREE.MeshBasicMaterial;
}

interface HangingAppleRig {
  meshGroup: THREE.Group;
  hitMesh: THREE.Mesh;
  homePos: THREE.Vector3;
  isGolden: boolean;
  state: 'hanging' | 'flying' | 'regrowing';
  timer: number;
  flyVel: THREE.Vector3;
}

interface PoppedGiftRig {
  group: THREE.Group;
  age: number;
  maxAge: number;
  vel: THREE.Vector3;
  isShowcaseProp: boolean;
}

interface StreetLampRig {
  root: THREE.Group;
  coreMat: THREE.MeshBasicMaterial;
  haloSprite: THREE.Sprite;
  phase: number;
  colorIndex: number;
  flash: number;
  waveDelay: number;
}

interface PlazaSnowballRig {
  root: THREE.Group;
  hitMesh: THREE.Mesh;
  homePos: THREE.Vector3;
  state: 'ready' | 'regrowing';
  timer: number;
  phase: number;
}

interface FloatingSkyToyRig {
  root: THREE.Group;
  hitMesh: THREE.Mesh;
  label: string;
  accentHex: string;
  orbitRadius: number;
  orbitSpeed: number;
  baseAngle: number;
  floatY: number;
  groundY: number;
  phase: number;
  offset: THREE.Vector3;
  vel: THREE.Vector3;
  spinBoost: number;
  hoverScale: number;
  noteIndex: number;
}

const LAMP_COLOR_MODES: Array<{
  name: string;
  hex: string;
  rgb: [number, number, number];
  haloHex: string;
}> = [
  { name: '暖金星火', hex: '#ffca72', rgb: [1.42, 1.05, 0.5], haloHex: '#ffca72' },
  { name: '极光星蓝', hex: '#58d4ff', rgb: [0.46, 1.24, 1.56], haloHex: '#63d8ff' },
  { name: '莓果粉光', hex: '#ff78b8', rgb: [1.5, 0.58, 0.96], haloHex: '#ff8cc4' },
];

/**
 * Builds a plump, smooth-shaded stylized scalloped pine bough tier (zero sharp low-poly edges).
 */
function createPlumpPineTierGeometry(
  radius: number,
  height: number,
  lobes: number,
  lobeDepth = 0.11,
): THREE.BufferGeometry {
  const radialSegs = Math.max(32, lobes * 6);
  const heightSegs = 16;
  const geom = new THREE.SphereGeometry(1, radialSegs, heightSegs);
  const pos = geom.attributes.position as THREE.BufferAttribute;

  for (let i = 0; i < pos.count; i++) {
    const ux = pos.getX(i);
    const uy = pos.getY(i);
    const uz = pos.getZ(i);

    const theta = Math.atan2(uz, ux);
    // Normalize vertical param t from 0 (bottom) to 1 (top)
    const t = (uy + 1) * 0.5;

    // Plump bell profile: rounded dome at top, softly flaring cushion waist, tucked smoothly under
    let profile: number;
    if (t < 0.22) {
      const k = t / 0.22;
      profile = Math.sin(k * Math.PI * 0.5) * 0.96;
    } else {
      const k = (t - 0.22) / 0.78;
      profile = Math.pow(1 - k, 0.76) * 0.96 + 0.04 * (1 - k);
    }

    // Soft rounded scalloped lobes strongest around the cushion lip
    const lipWeight = Math.sin(Math.min(1, Math.max(0, (t - 0.08) / 0.72)) * Math.PI);
    const scallop = 1 + Math.cos(theta * lobes) * lobeDepth * lipWeight;
    const droop = -Math.max(0, Math.cos(theta * lobes)) * 0.07 * height * lipWeight;

    const rXZ = Math.hypot(ux, uz);
    const radialScale = rXZ > 1e-5 ? (radius * profile * scallop) / rXZ : 0;

    const nx = ux * radialScale;
    const nz = uz * radialScale;
    const ny = t * height + droop;
    pos.setXYZ(i, nx, ny, nz);
  }

  geom.computeVertexNormals();
  return geom;
}

/**
 * Builds a thick matte frosting snow cap hugging the upper scalloped lip of a pine tier.
 */
function createPineSnowCapGeometry(
  radius: number,
  height: number,
  lobes: number,
  lobeDepth = 0.11,
): THREE.BufferGeometry {
  const radialSegs = Math.max(32, lobes * 6);
  const heightSegs = 12;
  // Upper cap hemisphere spanning phi 0..0.62*PI
  const geom = new THREE.SphereGeometry(1, radialSegs, heightSegs, 0, Math.PI * 2, 0, Math.PI * 0.6);
  const pos = geom.attributes.position as THREE.BufferAttribute;

  for (let i = 0; i < pos.count; i++) {
    const ux = pos.getX(i);
    const uy = pos.getY(i);
    const uz = pos.getZ(i);

    const theta = Math.atan2(uz, ux);
    // Map uy in [-0.309..1] to tier t in [0.42..1.03]
    const norm = (uy + 0.31) / 1.31;
    const t = 0.4 + Math.max(0, Math.min(1, norm)) * 0.63;

    const k = Math.max(0, (t - 0.22) / 0.78);
    const profile = Math.pow(Math.max(0, 1 - k), 0.74) * 0.98 + 0.06;

    const lipWeight = Math.sin(Math.min(1, Math.max(0, (t - 0.1) / 0.72)) * Math.PI);
    const scallop = 1 + Math.cos(theta * lobes) * (lobeDepth + 0.025) * lipWeight;
    const icingDrip = -Math.max(0, Math.cos(theta * lobes)) * 0.09 * height * (1 - norm);

    const rXZ = Math.hypot(ux, uz);
    const targetR = radius * profile * scallop * 1.035;
    const radialScale = rXZ > 1e-5 ? targetR / rXZ : 0;

    pos.setXYZ(i, ux * radialScale, t * height + 0.03 + icingDrip, uz * radialScale);
  }

  geom.computeVertexNormals();
  return geom;
}

export class TownIsland {
  public readonly group = new THREE.Group();
  public readonly walkableGround: THREE.Mesh;
  public readonly baubleHitTargets: THREE.Object3D[] = [];
  public readonly appleHitTargets: THREE.Object3D[] = [];
  public readonly orbitalHitTargets: THREE.Object3D[] = [];
  public readonly lampHitTargets: THREE.Object3D[] = [];
  public readonly snowballHitTargets: THREE.Object3D[] = [];
  public readonly floatingToyHitTargets: THREE.Object3D[] = [];

  private readonly snowMat: THREE.MeshPhysicalMaterial;
  private readonly brassMat: THREE.MeshStandardMaterial;
  private readonly stoneMat: THREE.MeshStandardMaterial;
  private readonly trunkMat: THREE.MeshStandardMaterial;
  private readonly pineLightMat: THREE.MeshStandardMaterial;
  private readonly pineDeepMat: THREE.MeshStandardMaterial;
  private readonly redLacquerMat: THREE.MeshPhysicalMaterial;

  private readonly baubles: GiantBaubleRig[] = [];
  private readonly orbitalRings: OrbitalRingRig[] = [];
  private readonly lamps: StreetLampRig[] = [];
  private readonly apples: HangingAppleRig[] = [];
  private readonly snowballs: PlazaSnowballRig[] = [];
  private readonly floatingToys: FloatingSkyToyRig[] = [];
  private readonly poppedGifts: PoppedGiftRig[] = [];
  private appleTreeCanopy = new THREE.Group();
  private appleTreeShake = 0;
  private magicFloatTarget = 1;
  private magicFloatAmount = 1;
  private hoveredObject: THREE.Object3D | null = null;
  private skyToyNoteCursor = 0;

  constructor() {
    this.group.name = 'TownIsland';

    this.snowMat = createFrostingSnowMaterial();
    this.brassMat = createBrushedBrassMaterial();
    this.stoneMat = createGingerbreadClayMaterial('#dfd6c8');
    this.trunkMat = createGingerbreadClayMaterial('#6f442b');
    this.pineLightMat = createGingerbreadClayMaterial('#246e52');
    this.pineDeepMat = createGingerbreadClayMaterial('#1a5540');
    this.redLacquerMat = createGlossLacquerMaterial('#cf2434');

    // 1. Walkable flat snowy circular surface at y = 0 (also raycast target for click-to-walk)
    const groundGeom = new THREE.CircleGeometry(ISLAND_RADIUS - 0.15, 72);
    groundGeom.rotateX(-Math.PI / 2);
    this.walkableGround = new THREE.Mesh(groundGeom, this.snowMat);
    this.walkableGround.name = 'WalkableSnowGround';
    this.walkableGround.position.y = 0;
    this.walkableGround.receiveShadow = true;
    this.group.add(this.walkableGround);

    // 2. Sculpted frosting rim + floating rock/dark-wood diorama island underside
    this.buildFloatingIslandBase();

    // 3. Central festive checkered plaza, stone curb & snowy cobblestone strolling loops
    this.buildPlazaAndPaths();

    // 4. Outer perimeter snow-capped plump stylized pine forest (~27 trees)
    this.buildPerimeterPineForest();

    // 5. Two Orbital Light-Ring Lantern Trees (SW & SE)
    this.buildOrbitalLanternTree(LANDMARKS.orbitalGroveSW.x, LANDMARKS.orbitalGroveSW.z, 0);
    this.buildOrbitalLanternTree(LANDMARKS.orbitalGroveSE.x, LANDMARKS.orbitalGroveSE.z, 1.7);

    // 6. Two Giant Glossy Ruby-Red Snowflake Baubles (SW & SE)
    this.buildGiantSnowflakeBauble(
      LANDMARKS.giantBaubleSW.x,
      LANDMARKS.giantBaubleSW.y,
      LANDMARKS.giantBaubleSW.z,
      LANDMARKS.giantBaubleSW.radius,
      0,
      0.2,
      -0.12,
    );
    this.buildGiantSnowflakeBauble(
      LANDMARKS.giantBaubleSE.x,
      LANDMARKS.giantBaubleSE.y,
      LANDMARKS.giantBaubleSE.z,
      LANDMARKS.giantBaubleSE.radius,
      1,
      -0.22,
      -0.1,
    );

    // 7. Six vintage brushed-brass street lamps with warm amber lanterns & red bows
    this.buildStreetLamps();

    // 8. Plump Christmas Peace Apple Tree ("平安果苹果树") right beside the SW plaza!
    this.buildPeaceAppleTree(LANDMARKS.appleTree.x, LANDMARKS.appleTree.z);

    // 9. Three Playful Interactive Plaza Snowballs ("点击/碰触炸成星雪爱心")
    this.buildPlazaSnowballs();

    // 10. Fourteen Zero-G Floating Interactive Sky-Ornaments orbiting the miniature island!
    this.buildFloatingSkyToys();
  }

  private buildFloatingIslandBase(): void {
    // Plump overhanging snow-icing rim collar blending seamlessly from flat y = 0 at R = 12.6
    // into rolling outer snowbanks (R = 13.5..16.2) and curling down over the floating edge.
    // Ordered bottom-outer -> top-inner so LatheGeometry outward normals point OUTWARD & UPWARD!
    const rimPoints = [
      new THREE.Vector2(15.2, -0.82),
      new THREE.Vector2(16.1, -0.78),
      new THREE.Vector2(16.6, -0.54),
      new THREE.Vector2(16.72, -0.15),
      new THREE.Vector2(16.35, 0.14),
      new THREE.Vector2(15.5, 0.28),
      new THREE.Vector2(14.3, 0.24),
      new THREE.Vector2(13.1, 0.05),
      new THREE.Vector2(12.35, -0.02),
    ];
    const rimGeom = new THREE.LatheGeometry(rimPoints, 96);
    const rimPos = rimGeom.attributes.position as THREE.BufferAttribute;

    for (let i = 0; i < rimPos.count; i++) {
      const x = rimPos.getX(i);
      const y = rimPos.getY(i);
      const z = rimPos.getZ(i);
      const r = Math.hypot(x, z);
      const angle = Math.atan2(z, x);

      if (r > 12.8) {
        const outerFactor = Math.min(1, (r - 12.8) / 3.4);
        // Gentle scalloped icing wave along the overhanging snow edge & soft snowdrifts
        const wave =
          Math.sin(angle * 11) * 0.1 +
          Math.cos(angle * 7 + 1.3) * 0.08 +
          Math.sin(angle * 19 + 0.5) * 0.04;
        if (y < -0.15) {
          // Overhanging snow frosting drips
          rimPos.setY(i, y + wave * 1.45 * outerFactor);
        } else {
          // Soft undulating perimeter snowbanks (kept lower at front south viewing arc)
          const southClearance = z > 10 && Math.abs(x) < 4.5 ? 0.35 : 1.0;
          rimPos.setY(i, y + wave * 0.6 * outerFactor * southClearance);
        }
      }
    }
    rimGeom.computeVertexNormals();

    const snowRimMesh = new THREE.Mesh(rimGeom, this.snowMat);
    snowRimMesh.receiveShadow = true;
    snowRimMesh.castShadow = true;
    this.group.add(snowRimMesh);

    // Sculpted floating island underside: warm dark-wood / slate-earth miniature diorama belly
    const earthPoints = [
      new THREE.Vector2(0.0, -4.65),
      new THREE.Vector2(2.6, -4.45),
      new THREE.Vector2(5.4, -3.9),
      new THREE.Vector2(8.6, -3.15),
      new THREE.Vector2(11.8, -2.35),
      new THREE.Vector2(14.3, -1.52),
      new THREE.Vector2(15.85, -0.82),
      new THREE.Vector2(16.15, -0.35),
      new THREE.Vector2(15.4, -0.18),
    ];
    const bellyGeom = new THREE.LatheGeometry(earthPoints, 64);
    const bellyPos = bellyGeom.attributes.position as THREE.BufferAttribute;

    for (let i = 0; i < bellyPos.count; i++) {
      const x = bellyPos.getX(i);
      const y = bellyPos.getY(i);
      const z = bellyPos.getZ(i);
      const r = Math.hypot(x, z);
      const angle = Math.atan2(z, x);

      if (r > 0.5 && y < -0.45) {
        const taperFactor = Math.min(1, r / 14);
        const rockUndulation =
          Math.sin(angle * 9 + y * 0.9) * 0.28 +
          Math.cos(angle * 5 - y * 0.6) * 0.22;
        const scaleR = (r + rockUndulation * taperFactor) / r;
        bellyPos.setXYZ(i, x * scaleR, y + Math.sin(angle * 6) * 0.08 * taperFactor, z * scaleR);
      }
    }
    bellyGeom.computeVertexNormals();

    const undersideMat = createGingerbreadClayMaterial('#43302a');
    undersideMat.roughness = 0.84;
    const bellyMesh = new THREE.Mesh(bellyGeom, undersideMat);
    bellyMesh.receiveShadow = true;
    this.group.add(bellyMesh);

    // Warm dark-wood diorama trim band right beneath the frosting snow lip
    const trimBandGeom = new THREE.TorusGeometry(15.95, 0.34, 14, 72);
    trimBandGeom.rotateX(Math.PI / 2);
    const trimBandMat = createGingerbreadClayMaterial('#5c3d2e');
    const trimBand = new THREE.Mesh(trimBandGeom, trimBandMat);
    trimBand.position.y = -0.82;
    this.group.add(trimBand);

    // Subtle chunky stylized rock ledges protruding gently from the underside taper
    const rockMat = createGingerbreadClayMaterial('#382a31');
    rockMat.roughness = 0.88;
    const rockGeom = new THREE.DodecahedronGeometry(1, 1);
    const rockCount = 12;
    for (let i = 0; i < rockCount; i++) {
      const a = (i / rockCount) * Math.PI * 2 + 0.25;
      const dist = 9.2 + (i % 3) * 2.1;
      const rock = new THREE.Mesh(rockGeom, rockMat);
      rock.position.set(
        Math.cos(a) * dist,
        -1.55 - (1 - (dist - 9) / 6) * 1.4,
        Math.sin(a) * dist,
      );
      rock.scale.set(1.4 + (i % 3) * 0.45, 0.72 + (i % 2) * 0.25, 1.2 + ((i + 1) % 3) * 0.35);
      rock.rotation.set(0.2 * i, a, 0.15 * (i % 3));
      this.group.add(rock);
    }
  }

  private buildPlazaAndPaths(): void {
    // Central red-and-cream festive checkered plaza (R = 2.48..7.62)
    const plazaInner = Math.min(2.55, PLAZA_INNER_RADIUS - 0.3);
    const plazaOuter = Math.min(7.62, PLAZA_OUTER_RADIUS - 0.18);

    const plazaTex = createCheckeredPlazaTexture();
    plazaTex.repeat.set(6, 6);

    const plazaMat = new THREE.MeshStandardMaterial({
      map: plazaTex,
      roughness: 0.62,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });

    const plazaGeom = new THREE.RingGeometry(plazaInner, plazaOuter, 72, 1);
    plazaGeom.rotateX(-Math.PI / 2);
    const plazaMesh = new THREE.Mesh(plazaGeom, plazaMat);
    plazaMesh.position.y = 0.015;
    plazaMesh.receiveShadow = true;
    this.group.add(plazaMesh);

    // Subtle brushed-brass accent trim ring bordering the inner planter edge
    const innerGoldTrim = new THREE.Mesh(
      new THREE.TorusGeometry(plazaInner + 0.02, 0.045, 10, 64),
      this.brassMat,
    );
    innerGoldTrim.rotation.x = Math.PI / 2;
    innerGoldTrim.position.y = 0.03;
    this.group.add(innerGoldTrim);

    // Rounded cream-stone curb blocks ringing the outer edge of the checkered plaza
    const curbCount = 54;
    const curbGeom = new THREE.BoxGeometry(0.82, 0.075, 0.28);
    const curbInst = new THREE.InstancedMesh(curbGeom, this.stoneMat, curbCount);
    curbInst.receiveShadow = true;
    curbInst.castShadow = true;

    const dummy = new THREE.Object3D();
    const curbRadius = plazaOuter + 0.12;
    const tint = new THREE.Color();
    for (let i = 0; i < curbCount; i++) {
      const a = (i / curbCount) * Math.PI * 2;
      dummy.position.set(Math.cos(a) * curbRadius, 0.032, Math.sin(a) * curbRadius);
      dummy.rotation.set(0, -a + Math.PI / 2, 0);
      const scaleH = 0.85 + ((i * 7) % 5) * 0.07;
      dummy.scale.set(1, scaleH, 1);
      dummy.updateMatrix();
      curbInst.setMatrixAt(i, dummy.matrix);
      tint.set(i % 3 === 0 ? '#e8e0d2' : i % 3 === 1 ? '#d8cfc2' : '#e2dbd0');
      curbInst.setColorAt(i, tint);
    }
    curbInst.instanceMatrix.needsUpdate = true;
    if (curbInst.instanceColor) curbInst.instanceColor.needsUpdate = true;
    this.group.add(curbInst);

    // Snowy cobblestone outer strolling loop + cottage entryway stepping stones
    const stonePositions: Array<{ x: number; z: number; sx: number; sz: number; rot: number }> = [];

    // Outer snowy cobblestone promenade loop around R = 8.45..9.35 (avoiding building footprints)
    const loopCount = 52;
    for (let i = 0; i < loopCount; i++) {
      const a = (i / loopCount) * Math.PI * 2;
      const r = 8.75 + Math.sin(i * 2.1) * 0.34;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;

      // Skip stones that would sit directly inside cottage walls
      const distBunny = Math.hypot(x - LANDMARKS.bunnyTerrace.x, z - LANDMARKS.bunnyTerrace.z);
      const distOwl = Math.hypot(x - LANDMARKS.owlBakery.x, z - LANDMARKS.owlBakery.z);
      const distBell = Math.hypot(x - LANDMARKS.bellTurret.x, z - LANDMARKS.bellTurret.z);
      const distGift = Math.hypot(x - LANDMARKS.giftShop.x, z - LANDMARKS.giftShop.z);
      if (distBunny < 2.2 || distOwl < 2.3 || distBell < 1.9 || distGift < 1.8) {
        continue;
      }

      stonePositions.push({
        x,
        z,
        sx: 0.42 + ((i * 13) % 5) * 0.05,
        sz: 0.32 + ((i * 17) % 4) * 0.045,
        rot: a + ((i % 3) - 1) * 0.2,
      });
    }

    // South welcoming snow promenade stepping stones leading from plaza out toward south edge
    for (let s = 0; s < 6; s++) {
      const z = 8.05 + s * 0.62;
      const xOff = (s % 2 === 0 ? -0.34 : 0.34);
      stonePositions.push({ x: xOff, z, sx: 0.46, sz: 0.34, rot: xOff * 0.4 });
      stonePositions.push({ x: -xOff * 0.85, z: z + 0.25, sx: 0.34, sz: 0.28, rot: -xOff * 0.3 });
    }

    const cobbleGeom = new THREE.CylinderGeometry(0.92, 1.0, 0.05, 10);
    const cobbleMat = createGingerbreadClayMaterial('#d9d2c8');
    cobbleMat.polygonOffset = true;
    cobbleMat.polygonOffsetFactor = -1;
    const cobbleInst = new THREE.InstancedMesh(cobbleGeom, cobbleMat, stonePositions.length);
    cobbleInst.receiveShadow = true;

    stonePositions.forEach((p, idx) => {
      dummy.position.set(p.x, 0.018, p.z);
      dummy.rotation.set(0, p.rot, 0);
      dummy.scale.set(p.sx, 1, p.sz);
      dummy.updateMatrix();
      cobbleInst.setMatrixAt(idx, dummy.matrix);
      tint.set(idx % 3 === 0 ? '#e3ddd4' : idx % 3 === 1 ? '#cfc7bc' : '#d8d5dd');
      cobbleInst.setColorAt(idx, tint);
    });
    cobbleInst.instanceMatrix.needsUpdate = true;
    if (cobbleInst.instanceColor) cobbleInst.instanceColor.needsUpdate = true;
    this.group.add(cobbleInst);
  }

  private buildPlumpPineTree(tierCount: number, scale: number, useDeepMat: boolean): THREE.Group {
    const tree = new THREE.Group();

    const trunkH = 0.85 * scale;
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14 * scale, 0.22 * scale, trunkH, 10),
      this.trunkMat,
    );
    trunk.position.y = trunkH * 0.5;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    tree.add(trunk);

    // Cozy snow cushion around the base of the trunk
    const baseSnow = new THREE.Mesh(
      new THREE.SphereGeometry(0.45 * scale, 14, 10),
      this.snowMat,
    );
    baseSnow.scale.set(1.2, 0.35, 1.2);
    baseSnow.position.y = 0.04;
    baseSnow.receiveShadow = true;
    tree.add(baseSnow);

    const foliageMat = useDeepMat ? this.pineDeepMat : this.pineLightMat;
    let cursorY = 0.52 * scale;

    for (let t = 0; t < tierCount; t++) {
      const frac = t / Math.max(1, tierCount - 1);
      const radius = (1.02 - frac * 0.58) * scale;
      const height = (0.98 - frac * 0.24) * scale;
      const lobes = Math.max(5, 8 - t);

      const boughGeom = createPlumpPineTierGeometry(radius, height, lobes, 0.1);
      const boughMesh = new THREE.Mesh(boughGeom, foliageMat);
      boughMesh.position.y = cursorY;
      boughMesh.rotation.y = t * 0.65;
      boughMesh.castShadow = true;
      boughMesh.receiveShadow = true;
      tree.add(boughMesh);

      const capGeom = createPineSnowCapGeometry(radius, height, lobes, 0.1);
      const capMesh = new THREE.Mesh(capGeom, this.snowMat);
      capMesh.position.y = cursorY;
      capMesh.rotation.y = t * 0.65;
      capMesh.castShadow = true;
      capMesh.receiveShadow = true;
      tree.add(capMesh);

      cursorY += height * 0.56;
    }

    // Little rounded snow pom-pom at the very crown of the pine
    const crownPom = new THREE.Mesh(
      new THREE.SphereGeometry(0.19 * scale, 12, 10),
      this.snowMat,
    );
    crownPom.position.y = cursorY + 0.16 * scale;
    crownPom.scale.set(1.0, 0.85, 1.0);
    crownPom.castShadow = true;
    tree.add(crownPom);

    return tree;
  }

  private buildPerimeterPineForest(): void {
    // 27 plump snow-capped pine trees arranged along R = 11.7..15.1
    // Kept cleanly outside the elevated train track (max R ~ 10.1) and framing the south vista
    const treeSpecs: Array<{ angleDeg: number; radius: number; scale: number; tiers: number }> = [
      // North & North-East lush backdrop
      { angleDeg: -102, radius: 12.2, scale: 1.24, tiers: 4 },
      { angleDeg: -88, radius: 13.7, scale: 1.4, tiers: 4 },
      { angleDeg: -74, radius: 12.1, scale: 1.12, tiers: 3 },
      { angleDeg: -60, radius: 14.3, scale: 1.36, tiers: 4 },
      { angleDeg: -45, radius: 12.5, scale: 1.18, tiers: 4 },
      { angleDeg: -32, radius: 14.2, scale: 1.28, tiers: 4 },
      { angleDeg: -18, radius: 12.4, scale: 1.08, tiers: 3 },
      // East arc
      { angleDeg: -4, radius: 14.0, scale: 1.3, tiers: 4 },
      { angleDeg: 10, radius: 12.3, scale: 1.06, tiers: 3 },
      { angleDeg: 24, radius: 14.4, scale: 1.25, tiers: 4 },
      { angleDeg: 38, radius: 12.6, scale: 1.12, tiers: 3 },
      // South-East framing (lower near front camera vista)
      { angleDeg: 52, radius: 13.9, scale: 1.05, tiers: 3 },
      { angleDeg: 64, radius: 12.4, scale: 0.86, tiers: 3 },
      { angleDeg: 74, radius: 14.3, scale: 0.88, tiers: 3 },
      // Open scenic south framing gap around angleDeg 80..100 for diorama camera
      // South-West framing
      { angleDeg: 106, radius: 14.2, scale: 0.9, tiers: 3 },
      { angleDeg: 117, radius: 12.5, scale: 0.88, tiers: 3 },
      { angleDeg: 129, radius: 14.0, scale: 1.08, tiers: 3 },
      // West arc (behind Bunny Terrace & train approach)
      { angleDeg: 143, radius: 12.5, scale: 1.14, tiers: 3 },
      { angleDeg: 156, radius: 14.4, scale: 1.32, tiers: 4 },
      { angleDeg: 170, radius: 12.4, scale: 1.16, tiers: 4 },
      { angleDeg: 184, radius: 14.3, scale: 1.36, tiers: 4 },
      { angleDeg: 198, radius: 12.2, scale: 1.18, tiers: 3 },
      // North-West lush backdrop (behind Owl Bakery)
      { angleDeg: 212, radius: 14.1, scale: 1.38, tiers: 4 },
      { angleDeg: 226, radius: 12.4, scale: 1.22, tiers: 4 },
      { angleDeg: 240, radius: 14.5, scale: 1.42, tiers: 4 },
      { angleDeg: 251, radius: 12.8, scale: 1.15, tiers: 3 },
      { angleDeg: -115, radius: 14.6, scale: 1.32, tiers: 4 },
    ];

    treeSpecs.forEach((spec, idx) => {
      const rad = (spec.angleDeg * Math.PI) / 180;
      const x = Math.cos(rad) * spec.radius;
      const z = Math.sin(rad) * spec.radius;

      // Match gentle outer snowbank elevation around R = 12.8..15.2
      const bankLift = Math.max(0, Math.min(0.24, (spec.radius - 12.6) * 0.095));
      const pine = this.buildPlumpPineTree(spec.tiers, spec.scale, idx % 2 === 0);
      pine.position.set(x, bankLift, z);
      pine.rotation.y = (idx * 1.37) % (Math.PI * 2);
      this.group.add(pine);
    });

    // Scatter a few cute snow-frosted round diorama boulders & snow mounds near the pine edge
    const driftGeom = new THREE.SphereGeometry(1, 14, 10);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + 0.18;
      const r = 13.2 + (i % 3) * 0.85;
      const drift = new THREE.Mesh(driftGeom, this.snowMat);
      drift.position.set(Math.cos(a) * r, 0.14, Math.sin(a) * r);
      drift.scale.set(0.85 + (i % 3) * 0.28, 0.32 + (i % 2) * 0.1, 0.72 + ((i + 1) % 3) * 0.22);
      drift.rotation.y = a;
      drift.receiveShadow = true;
      this.group.add(drift);
    }
  }

  private buildOrbitalLanternTree(x: number, z: number, phaseOffset: number): void {
    const grove = new THREE.Group();
    grove.position.set(x, 0, z);

    // Sculpted glowing-accent evergreen core
    const evergreen = this.buildPlumpPineTree(4, 0.92, false);
    grove.add(evergreen);

    // Charming cream-stone decorative miniature ring base
    const stoneRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.68, 0.12, 10, 24),
      this.stoneMat,
    );
    stoneRing.rotation.x = Math.PI / 2;
    stoneRing.position.y = 0.08;
    stoneRing.receiveShadow = true;
    grove.add(stoneRing);

    // Small gleaming brass star finial crowning the orbital tree
    const crownStar = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.18, 0),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(1.45, 1.15, 0.56), toneMapped: false }),
    );
    crownStar.position.y = 3.05;
    crownStar.scale.set(0.9, 1.25, 0.9);
    grove.add(crownStar);

    // Invisible generous hit proxy so clicking an Orbital Light-Ring Tree spins its rings!
    const orbitalHit = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 1.1, 3.1, 10),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
    );
    orbitalHit.position.y = 1.6;
    orbitalHit.userData.interactiveType = 'orbital';
    orbitalHit.userData.orbitalGrove = grove;
    grove.add(orbitalHit);
    this.orbitalHitTargets.push(orbitalHit);

    // Three tilted glowing golden orbital light rings gracefully orbiting the tree
    const ringConfigs = [
      { y: 1.25, radius: 1.05, tiltX: 0.34, tiltZ: 0.22, speed: 0.52, bulbs: 14 },
      { y: 1.88, radius: 0.88, tiltX: -0.38, tiltZ: 0.28, speed: -0.68, bulbs: 12 },
      { y: 2.48, radius: 0.66, tiltX: 0.28, tiltZ: -0.36, speed: 0.85, bulbs: 10 },
    ];

    const bulbGeom = new THREE.SphereGeometry(0.048, 8, 8);

    ringConfigs.forEach((cfg, idx) => {
      const pivot = new THREE.Group();
      pivot.position.y = cfg.y;
      pivot.rotation.set(cfg.tiltX, phaseOffset + idx * 1.1, cfg.tiltZ);

      // Thin brushed-brass orbital hoop
      const hoop = new THREE.Mesh(
        new THREE.TorusGeometry(cfg.radius, 0.018, 8, 48),
        this.brassMat,
      );
      hoop.rotation.x = Math.PI / 2;
      pivot.add(hoop);

      // Warm glowing golden lantern pearls along the orbital ring
      const bulbMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(1.42, 1.12, 0.56),
        toneMapped: false,
      });

      const bulbsInst = new THREE.InstancedMesh(bulbGeom, bulbMat, cfg.bulbs);
      const dummy = new THREE.Object3D();
      for (let b = 0; b < cfg.bulbs; b++) {
        const a = (b / cfg.bulbs) * Math.PI * 2;
        dummy.position.set(Math.cos(a) * cfg.radius, 0, Math.sin(a) * cfg.radius);
        dummy.scale.setScalar(b % 2 === 0 ? 1.15 : 0.85);
        dummy.updateMatrix();
        bulbsInst.setMatrixAt(b, dummy.matrix);
      }
      bulbsInst.instanceMatrix.needsUpdate = true;
      pivot.add(bulbsInst);

      grove.add(pivot);

      this.orbitalRings.push({
        pivot,
        grove,
        speed: cfg.speed,
        boostSpeed: 0,
        baseTiltX: cfg.tiltX,
        baseTiltZ: cfg.tiltZ,
        phase: phaseOffset + idx * 1.65,
        bulbMat,
      });
    });

    this.group.add(grove);
  }

  private buildPeaceAppleTree(x: number, z: number): void {
    const tree = new THREE.Group();
    tree.name = 'PeaceAppleTree';
    tree.position.set(x, 0, z);

    // Cozy frosting snow mound planter rim
    const curb = new THREE.Mesh(
      new THREE.TorusGeometry(0.76, 0.14, 10, 26),
      this.stoneMat,
    );
    curb.rotation.x = Math.PI / 2;
    curb.position.y = 0.08;
    curb.receiveShadow = true;
    tree.add(curb);

    const snowMound = new THREE.Mesh(
      new THREE.SphereGeometry(0.7, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
      this.snowMat,
    );
    snowMound.scale.set(1.0, 0.34, 1.0);
    snowMound.position.y = 0.04;
    snowMound.receiveShadow = true;
    tree.add(snowMound);

    // Plump warm cinnamon-wood trunk
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.28, 1.45, 12),
      this.trunkMat,
    );
    trunk.position.y = 0.72;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    tree.add(trunk);

    // Lush puffy Nintendo-toy rounded canopy cluster
    this.appleTreeCanopy.position.set(0, 1.55, 0);
    tree.add(this.appleTreeCanopy);

    const leafMatA = createGingerbreadClayMaterial('#2a7c53');
    const leafMatB = createGingerbreadClayMaterial('#368f5e');

    const puffSpecs: Array<{ pos: [number, number, number]; r: number; light: boolean }> = [
      { pos: [0, 0.72, 0], r: 0.92, light: false },
      { pos: [-0.62, 0.35, 0.34], r: 0.66, light: true },
      { pos: [0.64, 0.38, 0.28], r: 0.64, light: true },
      { pos: [0.05, 0.42, 0.68], r: 0.62, light: true },
      { pos: [-0.46, 0.44, -0.52], r: 0.65, light: false },
      { pos: [0.48, 0.46, -0.48], r: 0.66, light: false },
      { pos: [0, 1.24, 0.04], r: 0.64, light: true },
    ];

    for (const p of puffSpecs) {
      const puff = new THREE.Mesh(
        new THREE.SphereGeometry(p.r, 18, 14),
        p.light ? leafMatB : leafMatA,
      );
      puff.position.set(p.pos[0], p.pos[1], p.pos[2]);
      puff.castShadow = true;
      puff.receiveShadow = true;
      puff.userData.interactiveType = 'apple';
      this.appleTreeCanopy.add(puff);
      this.appleHitTargets.push(puff);
    }

    // Creamy frosting snow cap atop the apple tree crown
    const snowCrown = new THREE.Mesh(
      new THREE.SphereGeometry(0.62, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
      this.snowMat,
    );
    snowCrown.position.set(0, 1.38, 0.04);
    snowCrown.scale.set(1.06, 0.62, 1.06);
    this.appleTreeCanopy.add(snowCrown);

    // 6 glossy hanging Peace Apples (5 ruby-red + 1 rare Golden Peace Apple!)
    const appleRedMat = createGlossLacquerMaterial('#d92336');
    appleRedMat.emissive = new THREE.Color('#5a0b15');
    appleRedMat.emissiveIntensity = 0.22;

    const appleGoldMat = createGlossLacquerMaterial('#f5c147');
    appleGoldMat.metalness = 0.35;
    appleGoldMat.emissive = new THREE.Color('#b67814');
    appleGoldMat.emissiveIntensity = 0.36;

    const appleLeafMat = createGingerbreadClayMaterial('#43a85f');

    const appleSlots: Array<{ pos: [number, number, number]; golden: boolean }> = [
      { pos: [0.24, 0.24, 1.18], golden: false },
      { pos: [-0.98, 0.22, 0.78], golden: false },
      { pos: [1.06, 0.3, 0.68], golden: true },
      { pos: [-0.58, 0.86, 0.84], golden: false },
      { pos: [0.66, 0.9, -0.68], golden: false },
      { pos: [-0.88, 0.44, -0.72], golden: false },
    ];

    appleSlots.forEach((slot, idx) => {
      const appleGroup = new THREE.Group();
      const homePos = new THREE.Vector3(slot.pos[0], slot.pos[1], slot.pos[2]);
      appleGroup.position.copy(homePos);

      const body = new THREE.Mesh(
        new THREE.SphereGeometry(0.185, 18, 14),
        slot.golden ? appleGoldMat : appleRedMat,
      );
      body.scale.set(1.06, 0.96, 1.06);
      body.castShadow = true;
      body.userData.interactiveType = 'apple';
      body.userData.appleIndex = idx;
      appleGroup.add(body);

      const stem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.014, 0.018, 0.11, 6),
        this.trunkMat,
      );
      stem.position.set(0, 0.17, 0);
      stem.rotation.z = 0.18;
      appleGroup.add(stem);

      const leaf = new THREE.Mesh(
        new THREE.SphereGeometry(0.068, 8, 6),
        appleLeafMat,
      );
      leaf.scale.set(1.4, 0.4, 0.75);
      leaf.position.set(0.075, 0.18, 0.02);
      leaf.rotation.z = -0.35;
      appleGroup.add(leaf);

      this.appleTreeCanopy.add(appleGroup);
      this.appleHitTargets.push(body);

      this.apples.push({
        meshGroup: appleGroup,
        hitMesh: body,
        homePos,
        isGolden: slot.golden,
        state: 'hanging',
        timer: 0,
        flyVel: new THREE.Vector3(),
      });
    });

    this.group.add(tree);
  }

  private buildGiantSnowflakeBauble(
    x: number,
    y: number,
    z: number,
    radius: number,
    index: number,
    tiltZ: number,
    tiltX: number,
  ): void {
    const root = new THREE.Group();
    root.name = `GiantSnowflakeBauble_${index}`;
    root.position.set(x, 0, z);
    root.userData.interactiveType = 'bauble';
    root.userData.baubleIndex = index;

    // Cozy frosting snow drift cradle around the bauble base
    const snowCushion = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 0.72, radius * 0.25, 12, 28),
      this.snowMat,
    );
    snowCushion.rotation.x = Math.PI / 2;
    snowCushion.position.y = 0.08;
    snowCushion.scale.set(1.12, 1.12, 0.52);
    snowCushion.receiveShadow = true;
    root.add(snowCushion);

    // Squish-and-stretch pivot anchored at ground contact point (y = 0.04)
    const squishPivot = new THREE.Group();
    squishPivot.position.y = 0.04;
    squishPivot.rotation.set(tiltX, index === 0 ? 0.55 : -0.65, tiltZ);
    squishPivot.userData.interactiveType = 'bauble';
    squishPivot.userData.baubleIndex = index;
    root.add(squishPivot);

    // Glossy clearcoat ruby-red snowflake lacquer sphere
    const snowflakeTex = createSnowflakeBaubleTexture();
    const baubleMat = createGlossLacquerMaterial('#ffffff', snowflakeTex);
    baubleMat.emissive = new THREE.Color('#4a0812');
    baubleMat.emissiveIntensity = 0.14;

    const sphereMesh = new THREE.Mesh(
      new THREE.SphereGeometry(radius, 40, 32),
      baubleMat,
    );
    sphereMesh.position.y = y - 0.04;
    sphereMesh.castShadow = true;
    sphereMesh.receiveShadow = true;
    sphereMesh.userData.interactiveType = 'bauble';
    sphereMesh.userData.baubleIndex = index;
    squishPivot.add(sphereMesh);

    // Sculpted metallic brushed-brass ornament crown cap + fluted collar + hanging ring
    const capGroup = new THREE.Group();
    capGroup.position.y = y - 0.04 + radius * 0.94;

    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.26, radius * 0.34, radius * 0.22, 16),
      this.brassMat,
    );
    collar.castShadow = true;
    capGroup.add(collar);

    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 0.28, radius * 0.045, 10, 20),
      this.brassMat,
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.y = -radius * 0.09;
    capGroup.add(rim);

    const loop = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 0.16, radius * 0.036, 10, 20),
      this.brassMat,
    );
    loop.position.y = radius * 0.22;
    loop.castShadow = true;
    capGroup.add(loop);

    squishPivot.add(capGroup);

    this.group.add(root);
    this.baubleHitTargets.push(sphereMesh);

    this.baubles.push({
      root,
      squishPivot,
      sphereMesh,
      material: baubleMat,
      baseTiltZ: tiltZ,
      baseTiltX: tiltX,
      squash: 0,
      squashVel: 0,
      wobble: 0,
      wobbleVel: 0,
      flash: 0,
    });
  }

  private buildStreetLamps(): void {
    const darkBronzeMat = createGingerbreadClayMaterial('#2f2726');
    darkBronzeMat.metalness = 0.55;
    darkBronzeMat.roughness = 0.38;

    const hollyGreenMat = createGingerbreadClayMaterial('#1f6948');
    const glowTex = createRadialGlowTexture('#fff8d8', '#ffb347');

    STREET_LAMP_POSITIONS.forEach(([x, y, z], idx) => {
      const lamp = new THREE.Group();
      lamp.position.set(x, y, z);
      // Face slight angle toward central plaza
      lamp.rotation.y = Math.atan2(-x, -z);

      // Snow-ringed fluted pedestal base
      const snowBase = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 12, 8),
        this.snowMat,
      );
      snowBase.scale.set(1.15, 0.3, 1.15);
      snowBase.position.y = 0.02;
      lamp.add(snowBase);

      const pedestal = new THREE.Mesh(
        new THREE.CylinderGeometry(0.085, 0.17, 0.42, 10),
        darkBronzeMat,
      );
      pedestal.position.y = 0.21;
      pedestal.castShadow = true;
      lamp.add(pedestal);

      const brassRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.105, 0.028, 8, 16),
        this.brassMat,
      );
      brassRing.rotation.x = Math.PI / 2;
      brassRing.position.y = 0.42;
      lamp.add(brassRing);

      // Slender tapered vintage brass/bronze pole
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.042, 0.068, 1.62, 10),
        darkBronzeMat,
      );
      pole.position.y = 1.22;
      pole.castShadow = true;
      lamp.add(pole);

      // Decorative crossbar + glossy candy-red ribbon bow
      const crossBar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.018, 0.018, 0.46, 8),
        this.brassMat,
      );
      crossBar.rotation.z = Math.PI / 2;
      crossBar.position.y = 1.82;
      lamp.add(crossBar);

      // Cute festive red ribbon bow + holly sprig at the crossbar junction
      const bowGroup = new THREE.Group();
      bowGroup.position.set(0, 1.8, 0.06);

      const knot = new THREE.Mesh(
        new THREE.SphereGeometry(0.055, 10, 8),
        this.redLacquerMat,
      );
      bowGroup.add(knot);

      for (const side of [-1, 1]) {
        const loop = new THREE.Mesh(
          new THREE.TorusGeometry(0.075, 0.026, 8, 14),
          this.redLacquerMat,
        );
        loop.position.set(side * 0.085, 0.015, 0);
        loop.rotation.y = side * 0.3;
        loop.scale.set(1.15, 0.78, 0.8);
        bowGroup.add(loop);

        const tail = new THREE.Mesh(
          new THREE.BoxGeometry(0.042, 0.16, 0.018),
          this.redLacquerMat,
        );
        tail.position.set(side * 0.045, -0.1, 0);
        tail.rotation.z = side * 0.24;
        bowGroup.add(tail);

        const leaf = new THREE.Mesh(
          new THREE.SphereGeometry(0.052, 8, 6),
          hollyGreenMat,
        );
        leaf.scale.set(1.3, 0.55, 0.4);
        leaf.position.set(side * 0.075, 0.065, -0.02);
        leaf.rotation.z = side * 0.4;
        bowGroup.add(leaf);
      }
      lamp.add(bowGroup);

      // Vintage brass lantern cage head
      const lanternGroup = new THREE.Group();
      lanternGroup.position.y = 2.18;

      const lowerCradle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.07, 0.1, 8),
        this.brassMat,
      );
      lowerCradle.position.y = -0.16;
      lanternGroup.add(lowerCradle);

      // Warm glowing HDR amber lantern glass core
      const coreMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(2.05, 1.5, 0.72),
        toneMapped: false,
      });
      const glassCore = new THREE.Mesh(
        new THREE.CylinderGeometry(0.135, 0.105, 0.28, 6),
        coreMat,
      );
      lanternGroup.add(glassCore);

      // 4 thin brass corner ribs around lantern glass
      for (let r = 0; r < 4; r++) {
        const ra = (r / 4) * Math.PI * 2 + Math.PI / 4;
        const rib = new THREE.Mesh(
          new THREE.CylinderGeometry(0.011, 0.011, 0.3, 6),
          this.brassMat,
        );
        rib.position.set(Math.cos(ra) * 0.135, 0, Math.sin(ra) * 0.135);
        lanternGroup.add(rib);
      }

      // Stepped brass lantern roof + little snow frosting puff + brass spire finial
      const cap = new THREE.Mesh(
        new THREE.ConeGeometry(0.22, 0.18, 6),
        this.brassMat,
      );
      cap.position.y = 0.21;
      lanternGroup.add(cap);

      const snowHat = new THREE.Mesh(
        new THREE.SphereGeometry(0.17, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
        this.snowMat,
      );
      snowHat.scale.set(1.15, 0.58, 1.15);
      snowHat.position.y = 0.18;
      lanternGroup.add(snowHat);

      const finial = new THREE.Mesh(
        new THREE.SphereGeometry(0.038, 8, 8),
        this.brassMat,
      );
      finial.position.y = 0.32;
      lanternGroup.add(finial);

      // Soft additive warm glow halo sprite
      const spriteMat = new THREE.SpriteMaterial({
        map: glowTex,
        color: '#ffca72',
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const haloSprite = new THREE.Sprite(spriteMat);
      haloSprite.scale.set(1.15, 1.15, 1);
      lanternGroup.add(haloSprite);

      lamp.add(lanternGroup);

      // Generous invisible click sphere around the brass lantern head so players can easily toggle lamp magic!
      const lampHit = new THREE.Mesh(
        new THREE.SphereGeometry(0.46, 10, 8),
        new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
      );
      lampHit.position.y = 2.05;
      lampHit.userData.interactiveType = 'lamp';
      lampHit.userData.lampIndex = idx;
      lamp.add(lampHit);
      this.lampHitTargets.push(lampHit);

      this.group.add(lamp);

      this.lamps.push({
        root: lamp,
        coreMat,
        haloSprite,
        phase: idx * 1.17 + 0.4,
        colorIndex: 0,
        flash: 0,
        waveDelay: -1,
      });
    });
  }

  private buildPlazaSnowballs(): void {
    const spots: Array<[number, number, number]> = [
      [-2.55, 0.28, 5.75],
      [2.65, 0.28, 5.7],
      [4.75, 0.28, -0.75],
    ];
    const pinkHeartMat = createGlossLacquerMaterial('#ff5e8c');
    const starMat = createGlossLacquerMaterial('#f6c86e');

    spots.forEach((pos, idx) => {
      const root = new THREE.Group();
      const homePos = new THREE.Vector3(pos[0], pos[1], pos[2]);
      root.position.copy(homePos);

      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.28, 18, 14), this.snowMat);
      ball.castShadow = true;
      ball.receiveShadow = true;
      ball.userData.interactiveType = 'snowball';
      ball.userData.snowballIndex = idx;
      root.add(ball);

      // Playful glossy pink ribbon band + golden star topping so players immediately notice it's a toy!
      const band = new THREE.Mesh(
        new THREE.TorusGeometry(0.265, 0.036, 8, 20),
        pinkHeartMat,
      );
      band.rotation.x = Math.PI / 2;
      band.rotation.y = 0.35 * idx;
      root.add(band);

      const topGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), starMat);
      topGem.position.y = 0.32;
      root.add(topGem);

      // Generous invisible tap target
      const hitMesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.42, 10, 8),
        new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
      );
      hitMesh.userData.interactiveType = 'snowball';
      hitMesh.userData.snowballIndex = idx;
      root.add(hitMesh);

      this.group.add(root);
      this.snowballHitTargets.push(hitMesh);
      this.snowballs.push({
        root,
        hitMesh,
        homePos,
        state: 'ready',
        timer: 0,
        phase: idx * 2.1,
      });
    });
  }

  private buildFloatingSkyToys(): void {
    const toyTypes: Array<{
      kind: 'candy' | 'gift' | 'lantern' | 'crystal' | 'bell';
      label: string;
      accentHex: string;
      orbitR: number;
      floatY: number;
      angle: number;
      speed: number;
    }> = [
      { kind: 'gift', label: '悬浮小红礼盒', accentHex: '#e85263', orbitR: 4.5, floatY: 4.9, angle: 0.35, speed: 0.14 },
      { kind: 'candy', label: '漂浮拐杖糖', accentHex: '#ff6e85', orbitR: 5.4, floatY: 6.1, angle: 1.05, speed: -0.12 },
      { kind: 'lantern', label: '星夜漂浮小灯笼', accentHex: '#ffd278', orbitR: 6.2, floatY: 5.3, angle: 1.72, speed: 0.11 },
      { kind: 'crystal', label: '电光蓝星霜晶', accentHex: '#62d4ff', orbitR: 4.9, floatY: 7.2, angle: 2.38, speed: 0.16 },
      { kind: 'bell', label: '失重金色小铃铛', accentHex: '#f6c86e', orbitR: 7.1, floatY: 4.6, angle: 3.05, speed: -0.1 },
      { kind: 'gift', label: '悬浮翡翠小礼盒', accentHex: '#43be84', orbitR: 5.9, floatY: 6.5, angle: 3.74, speed: 0.13 },
      { kind: 'lantern', label: '暖金许愿小灯笼', accentHex: '#ffca6b', orbitR: 4.3, floatY: 6.8, angle: 4.42, speed: -0.15 },
      { kind: 'candy', label: '甜心薄荷拐杖糖', accentHex: '#ff7aa8', orbitR: 7.4, floatY: 5.6, angle: 5.1, speed: 0.11 },
      { kind: 'crystal', label: '星愿冰晶棱镜', accentHex: '#7ad8ff', orbitR: 5.2, floatY: 3.9, angle: 5.75, speed: -0.13 },
      { kind: 'bell', label: '奇境银光小铃铛', accentHex: '#ffe48e', orbitR: 6.6, floatY: 6.9, angle: 0.82, speed: 0.12 },
      { kind: 'gift', label: '悬浮蓝金礼盒', accentHex: '#5ca8ff', orbitR: 8.1, floatY: 4.4, angle: 2.12, speed: -0.09 },
      { kind: 'lantern', label: '漂浮雪夜星灯', accentHex: '#ffd884', orbitR: 8.3, floatY: 6.1, angle: 4.08, speed: 0.1 },
      { kind: 'crystal', label: '初雪蓝星晶', accentHex: '#56d1ff', orbitR: 3.9, floatY: 7.7, angle: 5.42, speed: 0.18 },
      { kind: 'candy', label: '圣诞拐杖糖', accentHex: '#e85263', orbitR: 6.8, floatY: 3.7, angle: 2.74, speed: 0.13 },
    ];

    const creamMat = createFrostingSnowMaterial();
    const cyanMat = createGlossLacquerMaterial('#4cc9ff');
    const greenMat = createGlossLacquerMaterial('#238559');
    const blueMat = createGlossLacquerMaterial('#2d68c4');
    const lanternGlowMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(1.48, 1.15, 0.56),
      toneMapped: false,
    });

    toyTypes.forEach((spec, idx) => {
      const root = new THREE.Group();
      const visual = new THREE.Group();
      root.add(visual);

      if (spec.kind === 'gift') {
        const boxMat = idx % 3 === 0 ? this.redLacquerMat : idx % 3 === 1 ? greenMat : blueMat;
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 0.32), boxMat);
        body.castShadow = true;
        visual.add(body);
        const r1 = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.3, 0.065), this.brassMat);
        const r2 = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.3, 0.34), this.brassMat);
        visual.add(r1, r2);
        const bow = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.026, 8, 12), this.brassMat);
        bow.position.y = 0.18;
        visual.add(bow);
      } else if (spec.kind === 'candy') {
        // Adorable curved candy cane
        const shaft = new THREE.Mesh(
          new THREE.CylinderGeometry(0.042, 0.042, 0.42, 10),
          this.redLacquerMat,
        );
        shaft.position.y = -0.05;
        visual.add(shaft);
        const stripe = new THREE.Mesh(
          new THREE.TorusGeometry(0.044, 0.015, 6, 12),
          creamMat,
        );
        stripe.rotation.x = Math.PI / 2;
        stripe.position.y = -0.08;
        visual.add(stripe);
        const stripe2 = stripe.clone();
        stripe2.position.y = 0.06;
        visual.add(stripe2);
        const hook = new THREE.Mesh(
          new THREE.TorusGeometry(0.11, 0.042, 8, 14, Math.PI),
          this.redLacquerMat,
        );
        hook.position.set(0.11, 0.16, 0);
        visual.add(hook);
      } else if (spec.kind === 'lantern') {
        const core = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.11, 0.26, 8), lanternGlowMat);
        visual.add(core);
        const capTop = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.12, 8), this.brassMat);
        capTop.position.y = 0.18;
        const capBot = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.09, 0.07, 8), this.brassMat);
        capBot.position.y = -0.15;
        visual.add(capTop, capBot);
      } else if (spec.kind === 'crystal') {
        const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), cyanMat);
        gem.scale.set(0.86, 1.32, 0.86);
        visual.add(gem);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.02, 8, 18), this.brassMat);
        ring.rotation.x = Math.PI / 3;
        visual.add(ring);
      } else {
        // Golden jingle bell
        const bell = new THREE.Mesh(new THREE.SphereGeometry(0.18, 14, 12), this.brassMat);
        visual.add(bell);
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.025, 8, 16), this.redLacquerMat);
        rim.rotation.x = Math.PI / 2;
        visual.add(rim);
        const loop = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.018, 8, 12), this.brassMat);
        loop.position.y = 0.2;
        visual.add(loop);
      }

      const hitMesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.42, 8, 8),
        new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
      );
      hitMesh.userData.interactiveType = 'floating-toy';
      hitMesh.userData.floatingToyIndex = idx;
      hitMesh.userData.floatingToyLabel = spec.label;
      hitMesh.userData.floatingToyAccent = spec.accentHex;
      root.add(hitMesh);

      root.position.set(
        Math.cos(spec.angle) * spec.orbitR,
        spec.floatY,
        Math.sin(spec.angle) * spec.orbitR,
      );
      this.group.add(root);
      this.floatingToyHitTargets.push(hitMesh);

      this.floatingToys.push({
        root,
        hitMesh,
        label: spec.label,
        accentHex: spec.accentHex,
        orbitRadius: spec.orbitR,
        orbitSpeed: spec.speed,
        baseAngle: spec.angle,
        floatY: spec.floatY,
        groundY: 0.48 + (idx % 3) * 0.25,
        phase: idx * 1.37,
        offset: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        spinBoost: 0,
        hoverScale: 1,
        noteIndex: idx,
      });
    });
  }

  /**
   * Triggers a juicy squishy Pixar bounce on the targeted giant snowflake bauble
   * and returns the world-space sparkle burst position.
   */
  public bounceBauble(target: THREE.Object3D): THREE.Vector3 {
    let rig = this.baubles.find((b) => {
      let curr: THREE.Object3D | null = target;
      while (curr) {
        if (curr === b.sphereMesh || curr === b.squishPivot || curr === b.root) {
          return true;
        }
        curr = curr.parent;
      }
      return false;
    });

    if (!rig) {
      rig = this.baubles[0];
    }

    const burstPos = new THREE.Vector3();
    if (!rig) {
      return burstPos.set(LANDMARKS.giantBaubleSE.x, 1.2, LANDMARKS.giantBaubleSE.z);
    }

    rig.squashVel = -7.8;
    rig.wobbleVel = (rig.wobble >= 0 ? -1 : 1) * 6.5;
    rig.flash = 1.0;

    rig.sphereMesh.getWorldPosition(burstPos);
    burstPos.y += 0.52;
    this.spawnPoppedSurpriseGift(burstPos);
    return burstPos;
  }

  /**
   * Picks a plump Peace Apple from the apple tree with a playful upward pop + canopy shake!
   * Apples regrow automatically after ~11 seconds so you can keep crunching.
   */
  public pickApple(
    target?: THREE.Object3D,
  ): { worldPos: THREE.Vector3; isGolden: boolean; remaining: number } | null {
    const hanging = this.apples.filter((a) => a.state === 'hanging');
    if (hanging.length === 0) {
      // Gently shake tree and force-regrow one fresh apple immediately if all eaten!
      const oldest = this.apples[0];
      if (!oldest) return null;
      oldest.state = 'hanging';
      oldest.meshGroup.position.copy(oldest.homePos);
      oldest.meshGroup.scale.setScalar(1);
      oldest.meshGroup.visible = true;
      hanging.push(oldest);
    }

    let chosen = target
      ? hanging.find((a) => a.hitMesh === target || a.meshGroup === target)
      : undefined;
    if (!chosen) {
      chosen = hanging[Math.floor(Math.random() * hanging.length)];
    }

    const worldPos = new THREE.Vector3();
    chosen.meshGroup.getWorldPosition(worldPos);

    chosen.state = 'flying';
    chosen.timer = 0;
    chosen.flyVel.set(
      (Math.random() - 0.5) * 1.4,
      3.1 + Math.random() * 0.7,
      (Math.random() - 0.5) * 1.4,
    );
    this.appleTreeShake = 1.0;

    return {
      worldPos,
      isGolden: chosen.isGolden,
      remaining: hanging.length - 1,
    };
  }

  /**
   * Reverses & accelerates the targeted Orbital Light-Ring Tree into a joyful chime swirl!
   */
  public spinOrbitalTree(target?: THREE.Object3D): THREE.Vector3 {
    const targetGrove = target?.userData.orbitalGrove as THREE.Group | undefined;
    const worldPos = new THREE.Vector3(LANDMARKS.orbitalGroveSE.x, 2.0, LANDMARKS.orbitalGroveSE.z);
    for (const ring of this.orbitalRings) {
      if (!targetGrove || ring.grove === targetGrove) {
        ring.boostSpeed = 6.8;
        ring.grove.getWorldPosition(worldPos);
        worldPos.y += 2.1;
      }
    }
    return worldPos;
  }

  public setMagicFloat(active: boolean): void {
    this.magicFloatTarget = active ? 1 : 0;
  }

  public setHoveredTarget(obj: THREE.Object3D | null): void {
    this.hoveredObject = obj;
  }

  public getColoredLampCount(): number {
    return this.lamps.filter((l) => l.colorIndex !== 0).length;
  }

  /**
   * Sweeps a romantic sequential streaming flash wave clockwise around all 6 plaza street lamps
   * and gently accelerates both Orbital Starlight Trees during a Wish Ceremony!
   */
  public triggerLampWave(): void {
    const order = [0, 2, 4, 5, 3, 1];
    order.forEach((lampIdx, step) => {
      const lamp = this.lamps[lampIdx];
      if (lamp) {
        lamp.waveDelay = step * 0.22;
      }
    });
    for (const ring of this.orbitalRings) {
      ring.boostSpeed = Math.max(ring.boostSpeed, 4.6);
    }
  }

  public pokeFloatingToy(
    target: THREE.Object3D,
  ): { worldPos: THREE.Vector3; label: string; accentHex: string; noteIndex: number } | null {
    const idx =
      typeof target.userData.floatingToyIndex === 'number' ? target.userData.floatingToyIndex : -1;
    const toy = this.floatingToys[idx];
    if (!toy) return null;

    const worldPos = new THREE.Vector3();
    toy.root.getWorldPosition(worldPos);

    // Give it a super juicy zero-G flick impulse + tumble spin!
    const outDir = new THREE.Vector3(worldPos.x, 0, worldPos.z).normalize();
    toy.vel.set(
      outDir.x * 2.4 + (Math.random() - 0.5) * 2.2,
      2.1 + Math.random() * 1.1,
      outDir.z * 2.4 + (Math.random() - 0.5) * 2.2,
    );
    toy.spinBoost = 11.5;

    const noteIndex = this.skyToyNoteCursor++;
    return {
      worldPos,
      label: toy.label,
      accentHex: toy.accentHex,
      noteIndex,
    };
  }

  public cycleLampColor(
    target: THREE.Object3D,
  ): { worldPos: THREE.Vector3; modeName: string; hex: string } | null {
    const idx = typeof target.userData.lampIndex === 'number' ? target.userData.lampIndex : -1;
    const lamp = this.lamps[idx];
    if (!lamp) return null;

    lamp.colorIndex = (lamp.colorIndex + 1) % LAMP_COLOR_MODES.length;
    lamp.flash = 1.0;
    const mode = LAMP_COLOR_MODES[lamp.colorIndex];
    lamp.haloSprite.material.color.set(mode.haloHex);

    const worldPos = new THREE.Vector3();
    lamp.root.getWorldPosition(worldPos);
    worldPos.y += 2.18;
    return { worldPos, modeName: mode.name, hex: mode.hex };
  }

  public popSnowball(targetOrIndex: THREE.Object3D | number): THREE.Vector3 | null {
    const idx =
      typeof targetOrIndex === 'number'
        ? targetOrIndex
        : typeof targetOrIndex.userData.snowballIndex === 'number'
          ? targetOrIndex.userData.snowballIndex
          : -1;
    const sb = this.snowballs[idx];
    if (!sb || sb.state !== 'ready') return null;

    const worldPos = new THREE.Vector3();
    sb.root.getWorldPosition(worldPos);
    worldPos.y += 0.25;

    sb.state = 'regrowing';
    sb.timer = 0;
    sb.root.visible = false;
    return worldPos;
  }

  public checkHeroSnowballBump(heroPos: THREE.Vector3): THREE.Vector3 | null {
    for (let i = 0; i < this.snowballs.length; i++) {
      const sb = this.snowballs[i];
      if (sb.state !== 'ready') continue;
      const dist = Math.hypot(heroPos.x - sb.homePos.x, heroPos.z - sb.homePos.z);
      if (dist < 0.72 && heroPos.y < 0.85) {
        return this.popSnowball(i);
      }
    }
    return null;
  }

  /**
   * Launches a cute sculpted 3D miniature toy figurine matching the surprise prize right in the 3D scene!
   */
  public spawn3DSurpriseProp(origin: THREE.Vector3, iconKey?: SurpriseIconKey): void {
    const prop = new THREE.Group();
    prop.position.copy(origin);
    const redMat = createGlossLacquerMaterial('#d92438');
    const goldMat = createGlossLacquerMaterial('#f6c86e');
    const creamMat = createFrostingSnowMaterial();
    const cyanMat = createGlossLacquerMaterial('#4cc9ff');

    if (iconKey === 'sock') {
      // Cute red knitted Christmas stocking with fluffy white cuff
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.1, 0.34, 12), redMat);
      leg.position.y = 0.08;
      prop.add(leg);
      const foot = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.16, 6, 10), redMat);
      foot.rotation.z = Math.PI / 2;
      foot.position.set(0.09, -0.09, 0);
      prop.add(foot);
      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.13, 0.11, 12), creamMat);
      cuff.position.y = 0.25;
      prop.add(cuff);
    } else if (iconKey === 'mug') {
      // Cozy hot cocoa mug topped with white marshmallow puffs
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.26, 14), redMat);
      prop.add(cup);
      const handle = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.025, 8, 12), creamMat);
      handle.position.set(0.15, 0, 0);
      prop.add(handle);
      for (const offset of [-0.05, 0.04, 0]) {
        const marsh = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 8), creamMat);
        marsh.position.set(offset, 0.14, offset * 0.6);
        prop.add(marsh);
      }
    } else if (iconKey === 'candy') {
      // Glowing electric-blue magic candy crystal
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), cyanMat);
      gem.scale.set(0.95, 1.32, 0.95);
      prop.add(gem);
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.022, 8, 20), goldMat);
      halo.rotation.x = Math.PI / 3;
      prop.add(halo);
    } else if (iconKey === 'badge') {
      // Tiny plump snowman figurine
      const bot = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), creamMat);
      bot.position.y = -0.06;
      prop.add(bot);
      const top = new THREE.Mesh(new THREE.SphereGeometry(0.105, 12, 10), creamMat);
      top.position.y = 0.13;
      prop.add(top);
      const hat = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.18, 12), redMat);
      hat.position.y = 0.26;
      prop.add(hat);
    } else if (iconKey === 'ticket' || iconKey === 'note') {
      // Floating golden holiday ticket / handwritten card with wax seal
      const card = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.24, 0.04), goldMat);
      prop.add(card);
      const seal = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), redMat);
      seal.position.set(0, 0, 0.03);
      prop.add(seal);
    } else if (iconKey === 'star' || iconKey === 'compass') {
      // Shimmering 3D starlight octahedron inside brass gimbal ring
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), goldMat);
      prop.add(core);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.025, 8, 20), cyanMat);
      prop.add(ring);
    } else {
      // Glossy festive mini present box
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 0.32), redMat);
      prop.add(body);
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.3, 0.07), goldMat);
      prop.add(rib);
      const bow = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.028, 8, 12), goldMat);
      bow.position.y = 0.18;
      prop.add(bow);
    }

    // Subtle rising golden showcase halo around the 3D surprise toy
    const ringGlow = new THREE.Mesh(
      new THREE.TorusGeometry(0.32, 0.018, 8, 24),
      new THREE.MeshBasicMaterial({ color: '#ffe596', transparent: true, opacity: 0.78 }),
    );
    ringGlow.rotation.x = Math.PI / 2;
    ringGlow.position.y = -0.18;
    prop.add(ringGlow);

    this.group.add(prop);
    this.poppedGifts.push({
      group: prop,
      age: 0,
      maxAge: 2.15,
      vel: new THREE.Vector3((Math.random() - 0.5) * 0.45, 2.35, (Math.random() - 0.5) * 0.45),
      isShowcaseProp: true,
    });
  }

  private spawnPoppedSurpriseGift(origin: THREE.Vector3): void {
    const gift = new THREE.Group();
    gift.position.copy(origin);
    const colors = ['#d92b3a', '#247552', '#2b63b8', '#e6a53d'];
    const boxColor = colors[Math.floor(Math.random() * colors.length)];
    const boxMat = createGlossLacquerMaterial(boxColor);
    const ribMat = createGlossLacquerMaterial('#f7cf70');

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.32, 0.36), boxMat);
    gift.add(body);
    const ribA = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.34, 0.08), ribMat);
    gift.add(ribA);
    const ribB = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.34, 0.38), ribMat);
    gift.add(ribB);
    const bow = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.03, 8, 12), ribMat);
    bow.position.y = 0.2;
    gift.add(bow);

    this.group.add(gift);
    this.poppedGifts.push({
      group: gift,
      age: 0,
      maxAge: 1.05,
      vel: new THREE.Vector3((Math.random() - 0.5) * 1.4, 4.4, (Math.random() - 0.5) * 1.4),
      isShowcaseProp: false,
    });
  }

  public update(elapsed: number, dt: number, audioOverall: number): void {
    const safeDt = Math.min(dt, 0.05);
    const audioBoost = Math.max(0, Math.min(1.5, audioOverall));
    this.magicFloatAmount +=
      (this.magicFloatTarget - this.magicFloatAmount) * (1 - Math.exp(-safeDt * 3.6));

    // 1. Animate Orbital Light-Ring Lantern Trees
    for (const ring of this.orbitalRings) {
      ring.boostSpeed = Math.max(0, ring.boostSpeed - safeDt * 3.8);
      const effectiveSpeed =
        (ring.speed >= 0 ? 1 : -1) * (Math.abs(ring.speed) + ring.boostSpeed + this.magicFloatAmount * 0.9);
      ring.pivot.rotation.y += safeDt * (effectiveSpeed * (1 + audioBoost * 0.55));
      ring.pivot.rotation.x =
        ring.baseTiltX + Math.sin(elapsed * 1.3 + ring.phase) * (0.06 + audioBoost * 0.05);
      ring.pivot.rotation.z =
        ring.baseTiltZ + Math.cos(elapsed * 1.1 + ring.phase) * (0.06 + audioBoost * 0.05);

      const pulse = 1.0 + Math.sin(elapsed * 3.1 + ring.phase) * 0.14 + audioBoost * 0.32 + ring.boostSpeed * 0.08;
      ring.bulbMat.color.setRGB(1.42 * pulse, 1.12 * pulse, 0.56 * pulse);
    }

    // 2. Animate Giant Snowflake Bauble squishy spring physics (+ magic zero-G float!)
    for (let bi = 0; bi < this.baubles.length; bi++) {
      const bauble = this.baubles[bi];
      const springK = 78;
      const damping = 6.2;
      bauble.squashVel += (-springK * bauble.squash - damping * bauble.squashVel) * safeDt;
      bauble.squash += bauble.squashVel * safeDt;

      const wobbleK = 44;
      const wobbleDamp = 4.8;
      bauble.wobbleVel += (-wobbleK * bauble.wobble - wobbleDamp * bauble.wobbleVel) * safeDt;
      bauble.wobble += bauble.wobbleVel * safeDt;

      bauble.flash = Math.max(0, bauble.flash - safeDt * 2.2);

      const idleBreath = Math.sin(elapsed * 2.2 + bauble.baseTiltZ * 4) * (0.008 + audioBoost * 0.02);
      const scaleY = Math.max(0.62, Math.min(1.42, 1 + bauble.squash + idleBreath));
      const scaleXZ = 1 / Math.sqrt(scaleY);

      bauble.squishPivot.position.y =
        0.04 + this.magicFloatAmount * (0.92 + Math.sin(elapsed * 1.5 + bi * 2.2) * 0.24);
      bauble.squishPivot.scale.set(scaleXZ, scaleY, scaleXZ);
      bauble.squishPivot.rotation.z =
        bauble.baseTiltZ + bauble.wobble * 0.12 + this.magicFloatAmount * Math.sin(elapsed * 1.1 + bi) * 0.18;
      bauble.squishPivot.rotation.x =
        bauble.baseTiltX + bauble.wobble * 0.06 + this.magicFloatAmount * Math.cos(elapsed * 0.9 + bi) * 0.15;
      bauble.material.emissiveIntensity = 0.12 + bauble.flash * 0.55 + audioBoost * 0.08;
    }

    // 3. Animate Vintage Brass Street Lamps gentle warm flicker, clickable color magic & ceremony wave
    for (const lamp of this.lamps) {
      if (lamp.waveDelay >= 0) {
        lamp.waveDelay -= safeDt;
        if (lamp.waveDelay <= 0) {
          lamp.waveDelay = -1;
          lamp.flash = 1.35;
        }
      }
      lamp.flash = Math.max(0, lamp.flash - safeDt * 1.85);
      const mode = LAMP_COLOR_MODES[lamp.colorIndex] ?? LAMP_COLOR_MODES[0];
      const flicker =
        1.0 +
        Math.sin(elapsed * 3.4 + lamp.phase) * 0.04 +
        Math.sin(elapsed * 7.8 + lamp.phase * 1.9) * 0.02 +
        audioBoost * 0.12 +
        lamp.flash * 0.42;
      lamp.coreMat.color.setRGB(
        mode.rgb[0] * flicker,
        mode.rgb[1] * flicker,
        mode.rgb[2] * flicker,
      );
      const haloSize = 0.82 + flicker * 0.08 + lamp.flash * 0.46;
      lamp.haloSprite.scale.set(haloSize, haloSize, 1);
      lamp.haloSprite.material.opacity = Math.min(0.72, 0.34 + flicker * 0.05 + lamp.flash * 0.24);
    }

    // 4. Animate Peace Apple Tree canopy shake + picked/regrowing apples (+ gentle float!)
    if (this.appleTreeShake > 0.001) {
      this.appleTreeShake = Math.max(0, this.appleTreeShake - safeDt * 2.1);
      this.appleTreeCanopy.rotation.z = Math.sin(elapsed * 24) * 0.09 * this.appleTreeShake;
      this.appleTreeCanopy.rotation.x = Math.cos(elapsed * 19) * 0.06 * this.appleTreeShake;
    } else {
      this.appleTreeCanopy.rotation.set(0, 0, 0);
    }

    for (const a of this.apples) {
      if (a.state === 'hanging') {
        const floatLift =
          this.magicFloatAmount * (0.32 + Math.sin(elapsed * 2.1 + a.homePos.x * 4) * 0.12);
        a.meshGroup.position.set(
          a.homePos.x,
          a.homePos.y + Math.sin(elapsed * 2.4 + a.homePos.x * 3) * 0.02 + floatLift,
          a.homePos.z,
        );
        if (a.isGolden || this.magicFloatAmount > 0.1) {
          a.meshGroup.rotation.y += safeDt * (a.isGolden ? 1.4 : 1.1 * this.magicFloatAmount);
        }
      } else if (a.state === 'flying') {
        a.timer += safeDt;
        a.flyVel.y -= 7.2 * safeDt;
        a.meshGroup.position.addScaledVector(a.flyVel, safeDt);
        a.meshGroup.rotation.y += safeDt * 10;
        a.meshGroup.rotation.x += safeDt * 7;
        const t = Math.min(1, a.timer / 0.72);
        const sc = Math.max(0.01, (1 - t) * (1 + Math.sin(t * Math.PI) * 0.45));
        a.meshGroup.scale.setScalar(sc);
        if (a.timer >= 0.72) {
          a.state = 'regrowing';
          a.timer = 0;
          a.meshGroup.visible = false;
        }
      } else if (a.state === 'regrowing') {
        a.timer += safeDt;
        if (a.timer >= 11.0) {
          a.meshGroup.position.copy(a.homePos);
          a.meshGroup.rotation.set(0, 0, 0);
          a.meshGroup.visible = true;
          const growT = Math.min(1, (a.timer - 11.0) / 0.55);
          const elastic = growT >= 1 ? 1 : 1 - Math.pow(1 - growT, 3) + Math.sin(growT * Math.PI) * 0.25;
          a.meshGroup.scale.setScalar(elastic);
          if (growT >= 1) {
            a.state = 'hanging';
            a.meshGroup.scale.setScalar(1);
          }
        }
      }
    }

    // 5. Animate Interactive Plaza Heart-Snowballs (playful hover/spin + magic float + elastic regrowth)
    for (const sb of this.snowballs) {
      if (sb.state === 'ready') {
        const isHovered = this.hoveredObject === sb.hitMesh || this.hoveredObject?.parent === sb.root;
        const targetHover = isHovered ? 1.16 : 1.0;
        const floatLift =
          this.magicFloatAmount * (0.95 + Math.sin(elapsed * 1.9 + sb.phase) * 0.25);
        sb.root.position.set(
          sb.homePos.x + this.magicFloatAmount * Math.sin(elapsed * 1.1 + sb.phase) * 0.2,
          sb.homePos.y + Math.sin(elapsed * 2.5 + sb.phase) * 0.018 + floatLift,
          sb.homePos.z + this.magicFloatAmount * Math.cos(elapsed * 1.0 + sb.phase) * 0.2,
        );
        sb.root.rotation.y += safeDt * (0.65 + this.magicFloatAmount * 1.4 + (isHovered ? 1.8 : 0));
        const curSc = sb.root.scale.x + (targetHover - sb.root.scale.x) * (1 - Math.exp(-safeDt * 12));
        sb.root.scale.setScalar(curSc);
      } else {
        sb.timer += safeDt;
        if (sb.timer >= 4.6) {
          sb.root.visible = true;
          const g = Math.min(1, (sb.timer - 4.6) / 0.45);
          const sc = g >= 1 ? 1 : 1 - Math.pow(1 - g, 3) + Math.sin(g * Math.PI) * 0.28;
          sb.root.scale.setScalar(sc);
          if (g >= 1) {
            sb.state = 'ready';
            sb.root.scale.setScalar(1);
          }
        }
      }
    }

    // 5b. Animate 14 Zero-G Floating Interactive Sky-Ornaments (soft orbit + spring flick physics + hover puff!)
    for (const toy of this.floatingToys) {
      const springK = 14.5;
      const springDamp = 3.2;
      toy.vel.x += (-springK * toy.offset.x - springDamp * toy.vel.x) * safeDt;
      toy.vel.y += (-springK * toy.offset.y - springDamp * toy.vel.y) * safeDt;
      toy.vel.z += (-springK * toy.offset.z - springDamp * toy.vel.z) * safeDt;
      toy.offset.addScaledVector(toy.vel, safeDt);
      toy.spinBoost = Math.max(0, toy.spinBoost - safeDt * 6.5);

      const angle = toy.baseAngle + elapsed * toy.orbitSpeed * (0.25 + 0.75 * this.magicFloatAmount);
      const bobY = Math.sin(elapsed * 1.65 + toy.phase) * (0.28 * this.magicFloatAmount + 0.04);
      const targetY = THREE.MathUtils.lerp(toy.groundY, toy.floatY, this.magicFloatAmount) + bobY;

      toy.root.position.set(
        Math.cos(angle) * toy.orbitRadius + toy.offset.x,
        targetY + toy.offset.y,
        Math.sin(angle) * toy.orbitRadius + toy.offset.z,
      );
      toy.root.rotation.y += safeDt * (0.55 + toy.spinBoost);
      toy.root.rotation.x = Math.sin(elapsed * 1.1 + toy.phase) * 0.24 * this.magicFloatAmount + toy.spinBoost * 0.08;
      toy.root.rotation.z = Math.cos(elapsed * 0.95 + toy.phase) * 0.2 * this.magicFloatAmount;

      const isHovered = this.hoveredObject === toy.hitMesh;
      const desiredScale = (isHovered ? 1.24 : 1.0) + Math.min(0.22, toy.spinBoost * 0.02);
      toy.hoverScale += (desiredScale - toy.hoverScale) * (1 - Math.exp(-safeDt * 12));
      toy.root.scale.setScalar(toy.hoverScale);
    }

    // 6. Animate 3D Pop-Out Surprise Gift Boxes & Sculpted 3D Toy Figurines
    for (let i = this.poppedGifts.length - 1; i >= 0; i--) {
      const pg = this.poppedGifts[i];
      pg.age += safeDt;
      const t = pg.age / pg.maxAge;
      if (pg.isShowcaseProp) {
        // Dreamy floating rise & showcase spin like unboxing a vinyl blind-box toy!
        pg.vel.multiplyScalar(Math.exp(-safeDt * 2.4));
        pg.vel.y += 0.22 * safeDt;
        pg.group.position.addScaledVector(pg.vel, safeDt);
        pg.group.rotation.y += safeDt * 3.4;
        pg.group.rotation.z = Math.sin(pg.age * 4.5) * 0.14;
        const popIn = Math.min(1, pg.age / 0.22);
        const fadeOut = t > 0.78 ? Math.max(0.01, (1 - t) / 0.22) : 1;
        pg.group.scale.setScalar((0.35 + 0.95 * popIn) * fadeOut);
      } else {
        pg.vel.y -= 9.5 * safeDt;
        pg.group.position.addScaledVector(pg.vel, safeDt);
        pg.group.rotation.y += safeDt * 8.5;
        pg.group.rotation.x += safeDt * 4.5;
        const sc = t < 0.7 ? 1 + Math.sin(t * Math.PI) * 0.28 : Math.max(0.01, (1 - t) / 0.3);
        pg.group.scale.setScalar(sc);
      }
      if (pg.age >= pg.maxAge) {
        this.group.remove(pg.group);
        this.poppedGifts.splice(i, 1);
      }
    }
  }
}
