import * as THREE from 'three';
import { LANDMARKS } from '../config/worldLayout';
import {
  createBrickTexture,
  createBrushedBrassMaterial,
  createClockFaceTexture,
  createFrostingSnowMaterial,
  createGingerbreadClayMaterial,
  createGingerbreadTrimTexture,
  createGlossLacquerMaterial,
  createRadialGlowTexture,
  createStripedAwningTexture,
  createWarmWindowMaterial,
} from '../scene/toyMaterials';

interface SmokePuff {
  mesh: THREE.Mesh;
  origin: THREE.Vector3;
  phase: number;
  speed: number;
  driftX: number;
  driftZ: number;
  maxHeight: number;
  baseScale: number;
}

interface BellSparkle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

interface FloatingShopGift {
  group: THREE.Group;
  basePos: THREE.Vector3;
  baseRotY: number;
  phase: number;
}

/**
 * Helper to create a glossy wrapped miniature gift box with criss-cross ribbons and top bow.
 */
function createWrappedGiftBox(
  w: number,
  h: number,
  d: number,
  boxColor: string,
  ribbonColor: string,
): THREE.Group {
  const gift = new THREE.Group();
  const boxMat = createGlossLacquerMaterial(boxColor);
  const ribMat = createGlossLacquerMaterial(ribbonColor);

  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), boxMat);
  body.position.y = h * 0.5;
  body.castShadow = true;
  body.receiveShadow = true;
  gift.add(body);

  // Subtle overhanging gift lid
  const lid = new THREE.Mesh(new THREE.BoxGeometry(w * 1.06, h * 0.18, d * 1.06), boxMat);
  lid.position.y = h * 0.93;
  lid.castShadow = true;
  gift.add(lid);

  const ribW = Math.min(w, d) * 0.18;
  const ribA = new THREE.Mesh(new THREE.BoxGeometry(w * 1.075, h * 1.03, ribW), ribMat);
  ribA.position.y = h * 0.52;
  gift.add(ribA);

  const ribB = new THREE.Mesh(new THREE.BoxGeometry(ribW, h * 1.03, d * 1.075), ribMat);
  ribB.position.y = h * 0.52;
  gift.add(ribB);

  // Plump ribbon bow loops on top
  const bowY = h * 1.05;
  const knot = new THREE.Mesh(new THREE.SphereGeometry(ribW * 0.72, 10, 8), ribMat);
  knot.position.y = bowY;
  gift.add(knot);

  for (const side of [-1, 1]) {
    const loop = new THREE.Mesh(
      new THREE.TorusGeometry(ribW * 1.05, ribW * 0.34, 8, 14),
      ribMat,
    );
    loop.position.set(side * ribW * 1.15, bowY + ribW * 0.32, 0);
    loop.rotation.y = side * 0.3;
    loop.scale.set(1.15, 0.78, 0.75);
    gift.add(loop);
  }

  return gift;
}

/**
 * Helper to create a plump pitched roof with a thick scalloped dripping frosting snow blanket.
 */
function createSnowyPitchedRoof(
  width: number,
  depth: number,
  ridgeHeight: number,
  roofMat: THREE.Material,
  snowMat: THREE.Material,
  overhangX = 0.28,
  overhangZ = 0.24,
): THREE.Group {
  const roof = new THREE.Group();
  const halfW = width * 0.5 + overhangX;
  const slopeLen = Math.hypot(halfW, ridgeHeight);
  const slopeAngle = Math.atan2(ridgeHeight, halfW);
  const fullD = depth + overhangZ * 2;

  for (const side of [-1, 1]) {
    const panelGroup = new THREE.Group();
    panelGroup.position.set(side * halfW * 0.5, ridgeHeight * 0.5, 0);
    panelGroup.rotation.z = -side * slopeAngle;

    const slab = new THREE.Mesh(new THREE.BoxGeometry(slopeLen + 0.16, 0.16, fullD), roofMat);
    slab.castShadow = true;
    slab.receiveShadow = true;
    panelGroup.add(slab);

    // Thick creamy frosting snow blanket hugging the upper surface
    const snowSlab = new THREE.Mesh(
      new THREE.BoxGeometry(slopeLen + 0.22, 0.15, fullD + 0.12),
      snowMat,
    );
    snowSlab.position.y = 0.125;
    snowSlab.castShadow = true;
    snowSlab.receiveShadow = true;
    panelGroup.add(snowSlab);

    roof.add(panelGroup);

    // Scalloped dripping icing snow pillows along the eave edge
    const dripCount = Math.max(5, Math.round(fullD / 0.42));
    for (let i = 0; i < dripCount; i++) {
      const t = i / (dripCount - 1) - 0.5;
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), snowMat);
      const rScale = 0.85 + ((i * 7) % 3) * 0.18;
      puff.scale.set(1.05, rScale * 1.1, 1.15);
      puff.position.set(side * (halfW + 0.04), -0.02 - (rScale - 0.85) * 0.12, t * (fullD - 0.12));
      puff.castShadow = true;
      roof.add(puff);
    }
  }

  // Plump rounded snow ridge beam sealing the roof peak smoothly
  const ridgeCap = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.18, Math.max(0.2, fullD - 0.24), 8, 14),
    snowMat,
  );
  ridgeCap.rotation.x = Math.PI / 2;
  ridgeCap.position.y = ridgeHeight + 0.05;
  ridgeCap.scale.set(1.25, 1.0, 0.82);
  ridgeCap.castShadow = true;
  ridgeCap.receiveShadow = true;
  roof.add(ridgeCap);

  return roof;
}

/**
 * Helper to create a curved red-and-white striped fabric awning with scalloped fringe.
 */
function createStripedAwning(
  width: number,
  depth: number,
  drop: number,
  awningMat: THREE.Material,
  snowMat: THREE.Material,
): THREE.Group {
  const awning = new THREE.Group();
  const slopeLen = Math.hypot(depth, drop);
  const angle = Math.atan2(drop, depth);

  const canopy = new THREE.Mesh(new THREE.BoxGeometry(width, 0.07, slopeLen), awningMat);
  canopy.position.set(0, -drop * 0.5, depth * 0.5);
  canopy.rotation.x = angle;
  canopy.castShadow = true;
  canopy.receiveShadow = true;
  awning.add(canopy);

  // Scalloped vertical valance along front lip
  const scallops = Math.max(5, Math.round(width / 0.24));
  const step = width / scallops;
  for (let i = 0; i < scallops; i++) {
    const tab = new THREE.Mesh(
      new THREE.CylinderGeometry(step * 0.48, step * 0.48, 0.05, 10),
      awningMat,
    );
    tab.rotation.x = Math.PI / 2;
    tab.position.set(-width * 0.5 + (i + 0.5) * step, -drop - 0.04, depth);
    awning.add(tab);
  }

  // Cute light dusting of snow along the upper ridge of the awning
  const snowStrip = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.065, Math.max(0.1, width - 0.16), 6, 10),
    snowMat,
  );
  snowStrip.rotation.z = Math.PI / 2;
  snowStrip.position.set(0, 0.04, 0.08);
  awning.add(snowStrip);

  return awning;
}

/**
 * Helper to recursively tag all child meshes for raycasting interactivity.
 */
function tagInteractiveHierarchy(
  root: THREE.Object3D,
  interactiveType: 'cottage' | 'bell',
  cottageId?: string,
): void {
  root.traverse((obj) => {
    obj.userData.interactiveType = interactiveType;
    if (cottageId) {
      obj.userData.cottageId = cottageId;
    }
  });
}

export class CottagesAndTurret {
  public readonly group = new THREE.Group();
  public readonly bellHitTargets: THREE.Object3D[] = [];
  public readonly cottageHitTargets: THREE.Object3D[] = [];

  private readonly snowMat: THREE.MeshPhysicalMaterial;
  private readonly brassMat: THREE.MeshStandardMaterial;
  private readonly redLacquerMat: THREE.MeshPhysicalMaterial;
  private readonly timberDarkMat: THREE.MeshStandardMaterial;
  private readonly creamStoneMat: THREE.MeshStandardMaterial;
  private readonly brickMat: THREE.MeshStandardMaterial;
  private readonly gingerbreadMat: THREE.MeshStandardMaterial;
  private readonly awningMat: THREE.MeshStandardMaterial;
  private readonly windowArchedMat: THREE.MeshStandardMaterial;
  private readonly windowRoundMat: THREE.MeshStandardMaterial;
  private readonly windowShopMat: THREE.MeshStandardMaterial;

  private readonly smokePuffs: SmokePuff[] = [];
  private readonly bellSparkles: BellSparkle[] = [];
  private readonly floatingShopGifts: FloatingShopGift[] = [];
  private magicFloatTarget = 1;
  private magicFloatAmount = 1;
  private smokeBoostTimer = 0;

  private bellPivot: THREE.Group | null = null;
  private clapperPivot: THREE.Group | null = null;
  private bellBelfryGlow: THREE.Sprite | null = null;
  private bellSparkleOrigin = new THREE.Vector3();

  private bellAngle = 0;
  private bellAngVel = 0;
  private clapperAngle = 0;
  private clapperVel = 0;
  private bellFlash = 0;

  constructor() {
    this.group.name = 'CottagesAndTurret';

    this.snowMat = createFrostingSnowMaterial();
    this.brassMat = createBrushedBrassMaterial();
    this.redLacquerMat = createGlossLacquerMaterial('#cb2334');
    this.timberDarkMat = createGingerbreadClayMaterial('#5b3421');
    this.creamStoneMat = createGingerbreadClayMaterial('#ece2d2');
    this.brickMat = createGingerbreadClayMaterial('#ffffff', createBrickTexture());
    this.gingerbreadMat = createGingerbreadClayMaterial('#ffffff', createGingerbreadTrimTexture());
    this.awningMat = createGingerbreadClayMaterial('#ffffff', createStripedAwningTexture());
    this.windowArchedMat = createWarmWindowMaterial('arched');
    this.windowRoundMat = createWarmWindowMaterial('round');
    this.windowShopMat = createWarmWindowMaterial('shop');

    this.buildOwlBakery();
    this.buildBunnyTerraceAndTrainPortal();
    this.buildBellTurret();
    this.buildBearGiftShop();
  }

  private addSmokeStream(
    parent: THREE.Group,
    localOrigin: THREE.Vector3,
    count: number,
    maxHeight: number,
  ): void {
    const smokeMat = createFrostingSnowMaterial();
    smokeMat.color.set('#f5f7fc');
    smokeMat.roughness = 0.92;
    const sphereGeom = new THREE.SphereGeometry(0.24, 12, 10);

    for (let i = 0; i < count; i++) {
      const puffMesh = new THREE.Mesh(sphereGeom, smokeMat);
      puffMesh.position.copy(localOrigin);
      parent.add(puffMesh);
      this.smokePuffs.push({
        mesh: puffMesh,
        origin: localOrigin.clone(),
        phase: i / count,
        speed: 0.22 + (i % 3) * 0.025,
        driftX: 0.36 + (i % 2) * 0.14,
        driftZ: -0.22 + ((i + 1) % 3) * 0.1,
        maxHeight,
        baseScale: 0.78 + (i % 3) * 0.16,
      });
    }
  }

  /**
   * 1. Owl Bakery Cottage at LANDMARKS.owlBakery (-5.0, 0, -5.0, rotY: 0.68)
   * Note: Owl Mayor NPC stands on roof peak at world (-5.0, 3.62, -5.0) => local (0, 3.62, 0).
   */
  private buildOwlBakery(): void {
    const cottage = new THREE.Group();
    cottage.name = 'OwlBakeryCottage';
    cottage.position.set(LANDMARKS.owlBakery.x, LANDMARKS.owlBakery.y, LANDMARKS.owlBakery.z);
    cottage.rotation.y = LANDMARKS.owlBakery.rotY;

    // Stone foundation plinth + soft snow skirt
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(3.42, 0.32, 2.82), this.creamStoneMat);
    plinth.position.y = 0.16;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    cottage.add(plinth);

    const snowSkirt = new THREE.Mesh(
      new THREE.TorusGeometry(1.88, 0.24, 10, 28),
      this.snowMat,
    );
    snowSkirt.rotation.x = Math.PI / 2;
    snowSkirt.scale.set(1.06, 0.88, 0.45);
    snowSkirt.position.y = 0.05;
    snowSkirt.receiveShadow = true;
    cottage.add(snowSkirt);

    // Lower terracotta brick waist + upper gingerbread biscuit body
    const lowerBrick = new THREE.Mesh(new THREE.BoxGeometry(3.24, 0.96, 2.64), this.brickMat);
    lowerBrick.position.y = 0.74;
    lowerBrick.castShadow = true;
    lowerBrick.receiveShadow = true;
    cottage.add(lowerBrick);

    const upperWall = new THREE.Mesh(new THREE.BoxGeometry(3.18, 1.06, 2.58), this.gingerbreadMat);
    upperWall.position.y = 1.66;
    upperWall.castShadow = true;
    upperWall.receiveShadow = true;
    cottage.add(upperWall);

    // Rounded chunky dark-timber corner posts for vinyl-toy softness
    const postGeom = new THREE.CylinderGeometry(0.14, 0.16, 2.15, 10);
    for (const sx of [-1.58, 1.58]) {
      for (const sz of [-1.28, 1.28]) {
        const post = new THREE.Mesh(postGeom, this.timberDarkMat);
        post.position.set(sx, 1.12, sz);
        post.castShadow = true;
        cottage.add(post);
      }
    }

    // Creamy vanilla icing horizontal waist molding
    const waistTrim = new THREE.Mesh(new THREE.BoxGeometry(3.34, 0.1, 2.74), this.snowMat);
    waistTrim.position.y = 1.2;
    cottage.add(waistTrim);

    // Front & rear gable triangular walls rising from y = 2.16 to y = 3.46
    const gableShape = new THREE.Shape();
    gableShape.moveTo(-1.58, 0);
    gableShape.lineTo(1.58, 0);
    gableShape.lineTo(0, 1.32);
    gableShape.closePath();

    const gableGeom = new THREE.ExtrudeGeometry(gableShape, {
      depth: 2.56,
      bevelEnabled: false,
    });
    gableGeom.translate(0, 2.15, -1.28);
    const gableMesh = new THREE.Mesh(gableGeom, this.gingerbreadMat);
    gableMesh.castShadow = true;
    gableMesh.receiveShadow = true;
    cottage.add(gableMesh);

    // Thick pitched roof with dripping frosting snow blanket
    // Base y = 2.12 + ridgeHeight 1.30 + snow ridge cap 0.19 => top right at y ~ 3.61 (Owl Mayor perch!)
    const roofTileMat = createGingerbreadClayMaterial('#8d332f');
    const roof = createSnowyPitchedRoof(3.2, 2.6, 1.3, roofTileMat, this.snowMat, 0.34, 0.3);
    roof.position.y = 2.12;
    cottage.add(roof);

    // Cozy flat-topped snow cushion perch right at (0, 3.60, 0) for Owl Mayor
    const owlPerchSnow = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.44, 0.12, 14),
      this.snowMat,
    );
    owlPerchSnow.position.set(0, 3.56, 0);
    owlPerchSnow.receiveShadow = true;
    cottage.add(owlPerchSnow);

    // Red brick chimney offset to (-1.08, -0.58) so Owl Mayor has unobstructed roof crest
    const chimneyGroup = new THREE.Group();
    chimneyGroup.position.set(-1.08, 2.3, -0.58);

    const chimneyStack = new THREE.Mesh(new THREE.BoxGeometry(0.54, 1.65, 0.54), this.brickMat);
    chimneyStack.position.y = 0.82;
    chimneyStack.castShadow = true;
    chimneyGroup.add(chimneyStack);

    const chimneyCap = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.18, 0.66), this.brickMat);
    chimneyCap.position.y = 1.66;
    chimneyCap.castShadow = true;
    chimneyGroup.add(chimneyCap);

    const chimneySnow = new THREE.Mesh(
      new THREE.TorusGeometry(0.27, 0.095, 8, 16),
      this.snowMat,
    );
    chimneySnow.rotation.x = Math.PI / 2;
    chimneySnow.position.y = 1.76;
    chimneyGroup.add(chimneySnow);

    cottage.add(chimneyGroup);
    this.addSmokeStream(cottage, new THREE.Vector3(-1.08, 4.18, -0.58), 7, 2.55);

    // Front (+Z) cozy rounded arched door
    const doorGroup = new THREE.Group();
    doorGroup.position.set(-0.66, 0.16, 1.33);

    const doorFrame = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.42, 0.52, 8, 14),
      this.timberDarkMat,
    );
    doorFrame.position.y = 0.62;
    doorFrame.scale.set(1, 1, 0.28);
    doorGroup.add(doorFrame);

    const doorPanel = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.35, 0.48, 8, 14),
      createGingerbreadClayMaterial('#8c4928'),
    );
    doorPanel.position.set(0, 0.6, 0.05);
    doorPanel.scale.set(1, 1, 0.22);
    doorGroup.add(doorPanel);

    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), this.brassMat);
    knob.position.set(0.22, 0.58, 0.14);
    doorGroup.add(knob);

    // Festive holly wreath on the bakery door
    const wreath = new THREE.Mesh(
      new THREE.TorusGeometry(0.16, 0.048, 8, 16),
      createGingerbreadClayMaterial('#1f6e49'),
    );
    wreath.position.set(0, 0.88, 0.14);
    doorGroup.add(wreath);

    const wreathBow = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), this.redLacquerMat);
    wreathBow.position.set(0, 0.73, 0.17);
    doorGroup.add(wreathBow);

    // Stone threshold step
    const doorStep = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.14, 0.42), this.creamStoneMat);
    doorStep.position.set(0, -0.09, 0.24);
    doorStep.receiveShadow = true;
    doorGroup.add(doorStep);
    cottage.add(doorGroup);

    // Front (+Z) glowing warm bakery display window + flower box
    const shopWin = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.88, 0.12), this.windowShopMat);
    shopWin.position.set(0.58, 1.06, 1.32);
    cottage.add(shopWin);

    const winBox = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.2, 0.26), this.timberDarkMat);
    winBox.position.set(0.58, 0.56, 1.44);
    cottage.add(winBox);

    const winBoxSnow = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.1, 1.05, 6, 10),
      this.snowMat,
    );
    winBoxSnow.rotation.z = Math.PI / 2;
    winBoxSnow.position.set(0.58, 0.68, 1.45);
    cottage.add(winBoxSnow);

    // Red-and-white striped curved bakery awning over front door & shop display window
    const awning = createStripedAwning(2.96, 0.62, 0.34, this.awningMat, this.snowMat);
    awning.position.set(0, 1.98, 1.31);
    cottage.add(awning);

    // Glowing round cross-paned attic window in front gable (CircleGeometry for exact upright UV)
    const atticBack = new THREE.Mesh(
      new THREE.CylinderGeometry(0.37, 0.37, 0.08, 20),
      this.timberDarkMat,
    );
    atticBack.rotation.x = Math.PI / 2;
    atticBack.position.set(0, 2.72, 1.31);
    cottage.add(atticBack);

    const atticWin = new THREE.Mesh(new THREE.CircleGeometry(0.35, 24), this.windowRoundMat);
    atticWin.position.set(0, 2.72, 1.355);
    cottage.add(atticWin);

    const atticBezel = new THREE.Mesh(
      new THREE.TorusGeometry(0.37, 0.055, 8, 20),
      this.snowMat,
    );
    atticBezel.position.set(0, 2.72, 1.36);
    cottage.add(atticBezel);

    // Glowing amber arched windows on both ±X side walls
    for (const side of [-1, 1]) {
      const sideWin = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 0.92, 0.74),
        this.windowArchedMat,
      );
      sideWin.position.set(side * 1.62, 1.24, 0.05);
      cottage.add(sideWin);

      const sill = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.1, 0.88), this.snowMat);
      sill.position.set(side * 1.66, 0.76, 0.05);
      cottage.add(sill);
    }

    // Tiny hanging bakery sign on wrought-brass bracket (front-right corner)
    const signBracket = new THREE.Group();
    signBracket.position.set(1.58, 1.72, 1.34);

    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.56, 8), this.brassMat);
    bar.rotation.z = Math.PI / 2;
    bar.position.x = 0.24;
    signBracket.add(bar);

    const signBoard = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 0.06, 16),
      createGingerbreadClayMaterial('#4c2617'),
    );
    signBoard.rotation.x = Math.PI / 2;
    signBoard.position.set(0.34, -0.26, 0);
    signBracket.add(signBoard);

    const signRim = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.028, 8, 18), this.brassMat);
    signRim.position.set(0.34, -0.26, 0);
    signBracket.add(signRim);

    // Cute sculpted golden pretzel emblem on the bakery sign
    const pretzel = new THREE.Mesh(
      new THREE.TorusKnotGeometry(0.095, 0.024, 24, 6, 2, 3),
      this.brassMat,
    );
    pretzel.position.set(0.34, -0.26, 0.04);
    pretzel.scale.set(1, 1, 0.45);
    signBracket.add(pretzel);
    cottage.add(signBracket);

    tagInteractiveHierarchy(cottage, 'cottage', 'owlBakery');
    this.cottageHitTargets.push(cottage);
    this.group.add(cottage);
  }

  /**
   * 2. Bunny Terrace & Treehouse Railway Portal
   * Placed at LANDMARKS.bunnyTerrace (-7.8, 0, 0.8, rotY: 1.48).
   * - Bunny NPC stands at world (-6.15, 2.28, 0.95) => local (0.0, 2.28, +1.66) on the front balcony!
   * - Elevated Railway passes through world (-7.8, 2.85, 0.8) => local (0, 2.85, 0) along the local X axis!
   */
  private buildBunnyTerraceAndTrainPortal(): void {
    const treehouse = new THREE.Group();
    treehouse.name = 'BunnyTerraceTreehouse';
    treehouse.position.set(
      LANDMARKS.bunnyTerrace.x,
      LANDMARKS.bunnyTerrace.y,
      LANDMARKS.bunnyTerrace.z,
    );
    treehouse.rotation.y = LANDMARKS.bunnyTerrace.rotY;

    const barkMat = createGingerbreadClayMaterial('#643c26');

    // Ground floor cozy wooden & gingerbread base (y = 0..2.36)
    const groundPlinth = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.28, 2.9), this.creamStoneMat);
    groundPlinth.position.set(0, 0.14, -0.05);
    groundPlinth.receiveShadow = true;
    groundPlinth.castShadow = true;
    treehouse.add(groundPlinth);

    const groundBody = new THREE.Mesh(new THREE.BoxGeometry(3.22, 2.14, 2.7), this.gingerbreadMat);
    groundBody.position.set(0, 1.31, -0.05);
    groundBody.castShadow = true;
    groundBody.receiveShadow = true;
    treehouse.add(groundBody);

    // Sculpted storybook tree-trunk buttress hugging the back-west wall (-Z)
    const trunkColumn = new THREE.Mesh(
      new THREE.CylinderGeometry(0.62, 0.94, 5.1, 14),
      barkMat,
    );
    trunkColumn.position.set(-0.35, 2.55, -1.55);
    trunkColumn.castShadow = true;
    trunkColumn.receiveShadow = true;
    treehouse.add(trunkColumn);

    for (let r = 0; r < 4; r++) {
      const a = (r / 4) * Math.PI + Math.PI * 0.9;
      const root = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.85, 6, 10), barkMat);
      root.position.set(-0.35 + Math.cos(a) * 0.68, 0.24, -1.55 + Math.sin(a) * 0.55);
      root.rotation.set(0.45, a, 0.72);
      root.castShadow = true;
      treehouse.add(root);
    }

    // Ground-floor front (+Z) cozy arched door + glowing amber flanking windows
    const door = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.36, 0.54, 8, 12),
      this.timberDarkMat,
    );
    door.position.set(0, 0.72, 1.32);
    door.scale.set(1, 1, 0.24);
    treehouse.add(door);

    const doorKnob = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), this.brassMat);
    doorKnob.position.set(0.2, 0.72, 1.42);
    treehouse.add(doorKnob);

    for (const sx of [-0.95, 0.95]) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.84, 0.12), this.windowArchedMat);
      win.position.set(sx, 1.12, 1.31);
      treehouse.add(win);

      const sill = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.1, 0.22), this.snowMat);
      sill.position.set(sx, 0.67, 1.36);
      treehouse.add(sill);
    }

    // Side ground-floor glowing windows beneath the train portals
    for (const sx of [-1.62, 1.62]) {
      const sWin = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.8, 0.74), this.windowArchedMat);
      sWin.position.set(sx, 1.12, -0.05);
      treehouse.add(sWin);
    }

    // === PROTRUDING ROUNDED SNOWY BALCONY TERRACE ===
    // Bunny NPC stands at local (0.0, 2.28, +1.66) => terrace snow deck top at y = 2.26!
    const terraceGroup = new THREE.Group();
    terraceGroup.position.set(0, 2.04, 1.24);

    // Rounded wood terrace deck slab (y: 2.04..2.20)
    const deckWood = new THREE.Mesh(
      new THREE.CylinderGeometry(1.14, 1.06, 0.18, 28, 1, false, -Math.PI * 0.5, Math.PI),
      barkMat,
    );
    deckWood.position.set(0, 0.09, 0);
    deckWood.scale.set(1.06, 1, 0.9);
    deckWood.castShadow = true;
    deckWood.receiveShadow = true;
    terraceGroup.add(deckWood);

    // Soft matte frosting snow deck layer right on top (top surface at y = 2.04 + 0.22 = 2.26!)
    const deckSnow = new THREE.Mesh(
      new THREE.CylinderGeometry(1.16, 1.14, 0.08, 28, 1, false, -Math.PI * 0.5, Math.PI),
      this.snowMat,
    );
    deckSnow.position.set(0, 0.18, 0);
    deckSnow.scale.set(1.06, 1, 0.9);
    deckSnow.receiveShadow = true;
    terraceGroup.add(deckSnow);

    // Wooden support corbel struts underneath the balcony
    for (const sx of [-0.72, 0, 0.72]) {
      const corbel = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.52, 0.72), this.timberDarkMat);
      corbel.position.set(sx, -0.22, 0.28);
      corbel.rotation.x = 0.52;
      corbel.castShadow = true;
      terraceGroup.add(corbel);
    }

    // Curved timber balcony balusters + snow-frosted handrail (y = 2.26..2.62)
    const railCount = 9;
    const railRadiusX = 1.12;
    const railRadiusZ = 0.94;
    for (let i = 0; i < railCount; i++) {
      const a = -Math.PI * 0.48 + (i / (railCount - 1)) * Math.PI * 0.96;
      const px = Math.sin(a) * railRadiusX;
      const pz = Math.cos(a) * railRadiusZ;
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.048, 0.058, 0.36, 8),
        this.timberDarkMat,
      );
      post.position.set(px, 0.38, pz);
      post.castShadow = true;
      terraceGroup.add(post);
    }

    // Curved semicircular wooden handrail + snow icing frosting along top rail
    const railCurvePts: THREE.Vector3[] = [];
    for (let i = 0; i <= 18; i++) {
      const a = -Math.PI * 0.5 + (i / 18) * Math.PI;
      railCurvePts.push(new THREE.Vector3(Math.sin(a) * railRadiusX, 0.56, Math.cos(a) * railRadiusZ));
    }
    const railCurve = new THREE.CatmullRomCurve3(railCurvePts);
    const handRail = new THREE.Mesh(
      new THREE.TubeGeometry(railCurve, 24, 0.055, 8, false),
      this.timberDarkMat,
    );
    handRail.castShadow = true;
    terraceGroup.add(handRail);

    const snowRailPts = railCurvePts.map((p) => new THREE.Vector3(p.x, p.y + 0.045, p.z));
    const snowRailCurve = new THREE.CatmullRomCurve3(snowRailPts);
    const snowRail = new THREE.Mesh(
      new THREE.TubeGeometry(snowRailCurve, 24, 0.048, 8, false),
      this.snowMat,
    );
    terraceGroup.add(snowRail);

    // Two tiny glowing warm lantern globes on the balcony corner posts
    const warmBulbMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(1.45, 1.12, 0.56),
      toneMapped: false,
    });
    for (const side of [-1, 1]) {
      const postLamp = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), warmBulbMat);
      postLamp.position.set(side * 1.12, 0.67, 0.08);
      terraceGroup.add(postLamp);
    }

    treehouse.add(terraceGroup);

    // === HOLLOW GLOWING WARM GOLDEN ARCHED RAILWAY TUNNEL PORTAL ===
    // Passes cleanly through local (0, 2.85, 0) along local X axis (-1.66..+1.66)!
    const tunnelOuter = new THREE.Shape();
    tunnelOuter.moveTo(-1.42, 2.34);
    tunnelOuter.lineTo(1.34, 2.34);
    tunnelOuter.lineTo(1.34, 4.54);
    tunnelOuter.lineTo(-1.42, 4.54);
    tunnelOuter.closePath();

    // Generous arched portal bore hole (z in [-0.92..+0.88], y in [2.46..4.34])
    const archHole = new THREE.Path();
    archHole.moveTo(-0.92, 2.46);
    archHole.lineTo(0.88, 2.46);
    archHole.lineTo(0.88, 3.44);
    archHole.absarc(-0.02, 3.44, 0.9, 0, Math.PI, false);
    archHole.lineTo(-0.92, 2.46);
    tunnelOuter.holes.push(archHole);

    const tunnelWallGeom = new THREE.ExtrudeGeometry(tunnelOuter, {
      depth: 3.32,
      bevelEnabled: false,
      curveSegments: 24,
    });
    // ExtrudeGeometry extrudes along +Z; rotateY(+PI/2) maps shape-X -> -Z and extrude-Z -> +X!
    // Careful: let's map shape-X directly to local Z by rotating Y by -PI/2!
    // Check: rotateY(-PI/2) maps (sx, sy, sz) -> (-sz, sy, sx).
    // If we translate sz by -1.66 first, -sz spans [-1.66..+1.66] along X, and sx maps directly to Z!
    tunnelWallGeom.translate(0, 0, -1.66);
    tunnelWallGeom.rotateY(-Math.PI / 2);

    const tunnelWallMesh = new THREE.Mesh(tunnelWallGeom, this.brickMat);
    tunnelWallMesh.castShadow = true;
    tunnelWallMesh.receiveShadow = true;
    treehouse.add(tunnelWallMesh);

    // Warm golden glowing curved interior vault lining inside the hollow railway tunnel
    const innerVaultMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#ffda88'),
      emissive: new THREE.Color('#ffb545'),
      emissiveIntensity: 0.95,
      roughness: 0.35,
      side: THREE.BackSide,
    });
    const innerVault = new THREE.Mesh(
      new THREE.CylinderGeometry(0.88, 0.88, 3.28, 24, 1, true, 0, Math.PI),
      innerVaultMat,
    );
    innerVault.rotation.z = Math.PI / 2;
    innerVault.position.set(0, 3.44, -0.02);
    treehouse.add(innerVault);

    // Glowing lower inner side walls inside tunnel
    const sideWallGlowMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#ffd37a'),
      emissive: new THREE.Color('#ffaa38'),
      emissiveIntensity: 0.82,
      roughness: 0.4,
    });
    for (const sz of [-0.9, 0.86]) {
      const innerStrip = new THREE.Mesh(new THREE.BoxGeometry(3.26, 0.96, 0.04), sideWallGlowMat);
      innerStrip.position.set(0, 2.95, sz);
      treehouse.add(innerStrip);
    }

    // Two bright ceiling tunnel lanterns hanging cleanly above the train headroom
    for (const lx of [-0.85, 0.85]) {
      const ceilingLamp = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), warmBulbMat);
      ceilingLamp.position.set(lx, 4.22, -0.02);
      treehouse.add(ceilingLamp);
    }

    // Ornate brushed-brass & stone portal arch trims framing BOTH tunnel mouths (x = ±1.68)
    const archCurvePts: THREE.Vector3[] = [];
    for (let i = 0; i <= 20; i++) {
      const a = (i / 20) * Math.PI;
      archCurvePts.push(new THREE.Vector3(0, 3.44 + Math.sin(a) * 0.93, -0.02 + Math.cos(a) * 0.93));
    }
    const portalArchCurve = new THREE.CatmullRomCurve3(archCurvePts);
    const portalArchGeom = new THREE.TubeGeometry(portalArchCurve, 24, 0.11, 10, false);

    const glowTex = createRadialGlowTexture('#fff5d0', '#ffb84d');
    for (const sx of [-1.67, 1.67]) {
      const brassArch = new THREE.Mesh(portalArchGeom, this.brassMat);
      brassArch.position.x = sx;
      brassArch.castShadow = true;
      treehouse.add(brassArch);

      // Vertical stone portal jamb pilasters
      for (const sz of [-0.95, 0.91]) {
        const jamb = new THREE.Mesh(
          new THREE.CylinderGeometry(0.11, 0.13, 1.02, 10),
          this.creamStoneMat,
        );
        jamb.position.set(sx, 2.95, sz);
        treehouse.add(jamb);
      }

      // Glowing keystone emblem at top of each railway portal arch
      const keystone = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), warmBulbMat);
      keystone.position.set(sx + Math.sign(sx) * 0.06, 4.4, -0.02);
      keystone.scale.set(0.55, 1.15, 1.0);
      treehouse.add(keystone);

      // Soft warm portal light halo inviting the train out of the tunnel
      const portalGlow = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowTex,
          color: '#ffca70',
          transparent: true,
          opacity: 0.46,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      portalGlow.position.set(sx + Math.sign(sx) * 0.15, 3.45, -0.02);
      portalGlow.scale.set(2.3, 2.1, 1);
      treehouse.add(portalGlow);
    }

    // Cozy front terrace wall detail above Bunny (glowing attic window facing the plaza)
    const terraceBackDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.33, 0.33, 0.08, 18),
      this.timberDarkMat,
    );
    terraceBackDisc.rotation.x = Math.PI / 2;
    terraceBackDisc.position.set(0, 3.55, 1.35);
    treehouse.add(terraceBackDisc);

    const terraceBackWin = new THREE.Mesh(new THREE.CircleGeometry(0.31, 20), this.windowRoundMat);
    terraceBackWin.position.set(0, 3.55, 1.395);
    treehouse.add(terraceBackWin);

    const terraceWinRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.33, 0.05, 8, 18),
      this.brassMat,
    );
    terraceWinRing.position.set(0, 3.55, 1.4);
    treehouse.add(terraceWinRing);

    // === WHIMSICAL STEEP TREEHOUSE ROOF ABOVE TUNNEL ===
    const roofGable = new THREE.Shape();
    roofGable.moveTo(-1.38, 0);
    roofGable.lineTo(1.38, 0);
    roofGable.lineTo(0, 1.42);
    roofGable.closePath();

    const roofGableGeom = new THREE.ExtrudeGeometry(roofGable, {
      depth: 3.3,
      bevelEnabled: false,
    });
    roofGableGeom.translate(0, 4.52, -1.65);
    roofGableGeom.rotateY(-Math.PI / 2);
    const roofGableMesh = new THREE.Mesh(roofGableGeom, this.gingerbreadMat);
    roofGableMesh.position.z = -0.04;
    roofGableMesh.castShadow = true;
    treehouse.add(roofGableMesh);

    const roofMat = createGingerbreadClayMaterial('#2a5d47');
    const topRoof = createSnowyPitchedRoof(2.8, 3.32, 1.44, roofMat, this.snowMat, 0.36, 0.28);
    topRoof.rotation.y = Math.PI / 2;
    topRoof.position.set(0, 4.48, -0.04);
    treehouse.add(topRoof);

    // Charming glowing snow-capped treehouse chimney
    const tinyChimney = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.95, 0.42), this.brickMat);
    tinyChimney.position.set(0.82, 5.75, -0.45);
    tinyChimney.castShadow = true;
    treehouse.add(tinyChimney);

    const tinyChimneySnow = new THREE.Mesh(
      new THREE.TorusGeometry(0.22, 0.075, 8, 14),
      this.snowMat,
    );
    tinyChimneySnow.rotation.x = Math.PI / 2;
    tinyChimneySnow.position.set(0.82, 6.22, -0.45);
    treehouse.add(tinyChimneySnow);

    this.addSmokeStream(treehouse, new THREE.Vector3(0.82, 6.32, -0.45), 5, 1.95);

    tagInteractiveHierarchy(treehouse, 'cottage', 'bunnyTerrace');
    this.cottageHitTargets.push(treehouse);
    this.group.add(treehouse);
  }

  /**
   * 3. NE Fairytale Bell Turret at LANDMARKS.bellTurret (5.2, 0, -5.1, rotY: -0.62)
   * Height ~6.65m, open belfry arch at y ~4.2 with swinging brushed-brass bell & candy-red conical spire!
   */
  private buildBellTurret(): void {
    const turret = new THREE.Group();
    turret.name = 'BellTurret';
    turret.position.set(LANDMARKS.bellTurret.x, LANDMARKS.bellTurret.y, LANDMARKS.bellTurret.z);
    turret.rotation.y = LANDMARKS.bellTurret.rotY;

    // Snow collar & rounded cream-stone base plinth
    const baseSnow = new THREE.Mesh(
      new THREE.TorusGeometry(1.48, 0.22, 10, 28),
      this.snowMat,
    );
    baseSnow.rotation.x = Math.PI / 2;
    baseSnow.scale.set(1, 1, 0.45);
    baseSnow.position.y = 0.05;
    baseSnow.receiveShadow = true;
    turret.add(baseSnow);

    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(1.36, 1.48, 0.52, 24),
      this.creamStoneMat,
    );
    plinth.position.y = 0.26;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    turret.add(plinth);

    // Main tapered cream-stone fairytale tower shaft (y = 0.50..3.50)
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(1.14, 1.28, 3.04, 24),
      this.creamStoneMat,
    );
    shaft.position.y = 2.02;
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    turret.add(shaft);

    // Subtle decorative terracotta stone belt rings around shaft
    for (const ringY of [0.54, 1.85, 3.44]) {
      const r = ringY < 1 ? 1.32 : ringY < 2.5 ? 1.24 : 1.22;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.068, 10, 28), this.brickMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = ringY;
      turret.add(ring);
    }

    // Front (+Z) rounded wooden tower door
    const towerDoor = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.38, 0.55, 8, 12),
      this.timberDarkMat,
    );
    towerDoor.position.set(0, 0.72, 1.2);
    towerDoor.scale.set(1, 1, 0.28);
    turret.add(towerDoor);

    const doorArchSnow = new THREE.Mesh(
      new THREE.TorusGeometry(0.41, 0.065, 8, 16, Math.PI),
      this.snowMat,
    );
    doorArchSnow.position.set(0, 1.0, 1.24);
    turret.add(doorArchSnow);

    // Glowing arched watchtower windows on the shaft sides
    for (const angle of [Math.PI * 0.48, -Math.PI * 0.48, Math.PI]) {
      const winGroup = new THREE.Group();
      winGroup.rotation.y = angle;
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.78, 0.14), this.windowArchedMat);
      win.position.set(0, 2.38, 1.18);
      winGroup.add(win);
      turret.add(winGroup);
    }

    // Charming illuminated miniature clock face on front (+Z) at y = 2.68
    const clockTex = createClockFaceTexture();
    const clockMat = new THREE.MeshStandardMaterial({
      map: clockTex,
      emissive: new THREE.Color('#ffda88'),
      emissiveMap: clockTex,
      emissiveIntensity: 0.75,
      roughness: 0.3,
    });
    const clockHousing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.43, 0.43, 0.08, 24),
      this.brassMat,
    );
    clockHousing.rotation.x = Math.PI / 2;
    clockHousing.position.set(0, 2.68, 1.18);
    turret.add(clockHousing);

    const clockDial = new THREE.Mesh(new THREE.CircleGeometry(0.41, 24), clockMat);
    clockDial.position.set(0, 2.68, 1.225);
    turret.add(clockDial);

    const clockRim = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.055, 10, 24), this.brassMat);
    clockRim.position.set(0, 2.68, 1.23);
    turret.add(clockRim);

    // Flared snow-frosted belfry balcony ledge (y = 3.50..3.76)
    const belfryFloor = new THREE.Mesh(
      new THREE.CylinderGeometry(1.38, 1.18, 0.28, 24),
      this.creamStoneMat,
    );
    belfryFloor.position.y = 3.64;
    belfryFloor.castShadow = true;
    belfryFloor.receiveShadow = true;
    turret.add(belfryFloor);

    const belfrySnowLip = new THREE.Mesh(
      new THREE.TorusGeometry(1.36, 0.1, 10, 28),
      this.snowMat,
    );
    belfrySnowLip.rotation.x = Math.PI / 2;
    belfrySnowLip.position.y = 3.78;
    turret.add(belfrySnowLip);

    // === OPEN BELFRY ARCH STAGE (y = 3.78..5.05) ===
    const colCount = 6;
    const colRadius = 1.08;
    for (let i = 0; i < colCount; i++) {
      const a = (i / colCount) * Math.PI * 2 + Math.PI / 6;
      const col = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.13, 1.26, 10),
        this.creamStoneMat,
      );
      col.position.set(Math.cos(a) * colRadius, 4.41, Math.sin(a) * colRadius);
      col.castShadow = true;
      turret.add(col);
    }

    // Upper belfry arch cornice ring + oak hanging beam
    const upperRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.12, 0.12, 10, 28),
      this.creamStoneMat,
    );
    upperRing.rotation.x = Math.PI / 2;
    upperRing.position.y = 5.02;
    turret.add(upperRing);

    const yokeBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085, 0.085, 2.15, 10),
      this.timberDarkMat,
    );
    yokeBeam.rotation.z = Math.PI / 2;
    yokeBeam.position.y = 4.66;
    turret.add(yokeBeam);

    // Warm glowing interior belfry halo catching reflections on the brass bell
    const belfryGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: createRadialGlowTexture('#fff8d4', '#ffba52'),
        color: '#ffd078',
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    belfryGlow.position.set(0, 4.35, 0);
    belfryGlow.scale.set(1.85, 1.85, 1);
    turret.add(belfryGlow);
    this.bellBelfryGlow = belfryGlow;

    // === SWINGING BRUSHED-BRASS BELL (pivot at y = 4.66, center at y ~ 4.22) ===
    const bellPivot = new THREE.Group();
    bellPivot.position.set(0, 4.66, 0);
    this.bellPivot = bellPivot;

    // Sculpted European bell profile via LatheGeometry
    // Ordered inner lip -> bottom flare -> up outer wall -> crown so normals face outward!
    const bellPts = [
      new THREE.Vector2(0.34, -0.58),
      new THREE.Vector2(0.39, -0.71),
      new THREE.Vector2(0.45, -0.71),
      new THREE.Vector2(0.44, -0.66),
      new THREE.Vector2(0.32, -0.52),
      new THREE.Vector2(0.25, -0.34),
      new THREE.Vector2(0.22, -0.14),
      new THREE.Vector2(0.16, -0.02),
      new THREE.Vector2(0.0, 0.0),
    ];
    const bellGeom = new THREE.LatheGeometry(bellPts, 28);
    const bellMesh = new THREE.Mesh(bellGeom, this.brassMat);
    bellMesh.castShadow = true;
    bellMesh.userData.interactiveType = 'bell';
    bellPivot.add(bellMesh);

    // Decorative wooden headstock yoke block at top of bell
    const headstock = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.16, 0.2), this.timberDarkMat);
    headstock.position.y = 0.02;
    bellPivot.add(headstock);

    // Dangling brushed-brass clapper swinging on its own inner pivot
    const clapperPivot = new THREE.Group();
    clapperPivot.position.y = -0.1;
    const clapperRod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.028, 0.62, 8),
      this.brassMat,
    );
    clapperRod.position.y = -0.31;
    clapperPivot.add(clapperRod);

    const clapperBall = new THREE.Mesh(new THREE.SphereGeometry(0.105, 12, 10), this.brassMat);
    clapperBall.position.y = -0.64;
    clapperBall.userData.interactiveType = 'bell';
    clapperPivot.add(clapperBall);
    bellPivot.add(clapperPivot);
    this.clapperPivot = clapperPivot;

    // Generous transparent raycast proxy sphere around the bell for effortless clicking
    const hitProxy = new THREE.Mesh(
      new THREE.SphereGeometry(0.95, 12, 10),
      new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    );
    hitProxy.position.set(0, -0.38, 0);
    hitProxy.userData.interactiveType = 'bell';
    bellPivot.add(hitProxy);

    turret.add(bellPivot);
    this.bellHitTargets.push(hitProxy, bellMesh, clapperBall);

    // === CANDY-RED TILED & SNOW-CAPPED CONICAL SPIRE (y = 5.02..6.68) ===
    const spireBaseY = 5.02;
    const spireCone = new THREE.Mesh(
      new THREE.ConeGeometry(1.44, 1.66, 28, 4),
      this.redLacquerMat,
    );
    spireCone.position.y = spireBaseY + 0.83;
    spireCone.castShadow = true;
    spireCone.receiveShadow = true;
    turret.add(spireCone);

    // Subtle stepped scalloped glossy shingle rings wrapping the red spire
    for (let s = 0; s < 3; s++) {
      const sy = spireBaseY + 0.34 + s * 0.42;
      const sr = 1.44 * (1 - (sy - spireBaseY) / 1.66) + 0.04;
      const shingleBand = new THREE.Mesh(
        new THREE.TorusGeometry(sr, 0.045, 8, 24),
        this.redLacquerMat,
      );
      shingleBand.rotation.x = Math.PI / 2;
      shingleBand.position.y = sy;
      turret.add(shingleBand);
    }

    // Thick frosted snow eaves collar & snowy frosting cap on the red conical spire
    const spireSnowRim = new THREE.Mesh(
      new THREE.TorusGeometry(1.42, 0.14, 10, 28),
      this.snowMat,
    );
    spireSnowRim.rotation.x = Math.PI / 2;
    spireSnowRim.position.y = spireBaseY + 0.04;
    turret.add(spireSnowRim);

    const spireSnowTip = new THREE.Mesh(
      new THREE.ConeGeometry(0.66, 0.76, 20),
      this.snowMat,
    );
    spireSnowTip.position.y = spireBaseY + 1.32;
    spireSnowTip.castShadow = true;
    turret.add(spireSnowTip);

    // Gleaming brushed-brass spire finial orb + star weathervane
    const finialStem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.05, 0.44, 8),
      this.brassMat,
    );
    finialStem.position.y = spireBaseY + 1.78;
    turret.add(finialStem);

    const finialOrb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), this.brassMat);
    finialOrb.position.y = spireBaseY + 1.72;
    turret.add(finialOrb);

    const finialStar = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), this.brassMat);
    finialStar.position.y = spireBaseY + 2.02;
    finialStar.scale.set(0.85, 1.35, 0.85);
    turret.add(finialStar);

    // Compute world-space sparkle emission center at the bell
    this.bellSparkleOrigin.set(LANDMARKS.bellTurret.x, 4.24, LANDMARKS.bellTurret.z);

    this.group.add(turret);
  }

  /**
   * 4. Bear Gift Shop at LANDMARKS.giftShop (7.2, 0, -1.9, rotY: -1.12)
   * Note: Bear NPC stands at world (5.7, 0, -2.5) => local (-1.19, 0, +1.09), kept completely clear!
   */
  private buildBearGiftShop(): void {
    const shop = new THREE.Group();
    shop.name = 'BearGiftShop';
    shop.position.set(LANDMARKS.giftShop.x, LANDMARKS.giftShop.y, LANDMARKS.giftShop.z);
    shop.rotation.y = LANDMARKS.giftShop.rotY;

    const warmWoodMat = createGingerbreadClayMaterial('#8c5331');

    // Plump snow base collar & wooden stall floor platform
    const snowBase = new THREE.Mesh(new THREE.TorusGeometry(1.42, 0.18, 10, 24), this.snowMat);
    snowBase.rotation.x = Math.PI / 2;
    snowBase.scale.set(1.06, 0.86, 0.45);
    snowBase.position.y = 0.04;
    shop.add(snowBase);

    const stallFloor = new THREE.Mesh(new THREE.BoxGeometry(2.36, 0.16, 1.94), this.creamStoneMat);
    stallFloor.position.y = 0.08;
    stallFloor.receiveShadow = true;
    shop.add(stallFloor);

    // Warm wooden holiday booth lower counter walls (y = 0.16..0.98)
    const lowerBooth = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.86, 1.76), this.gingerbreadMat);
    lowerBooth.position.y = 0.59;
    lowerBooth.castShadow = true;
    lowerBooth.receiveShadow = true;
    shop.add(lowerBooth);

    // Upper glowing shop display back wall & side walls (y = 1.00..2.22)
    const upperBox = new THREE.Mesh(new THREE.BoxGeometry(2.14, 1.24, 1.62), warmWoodMat);
    upperBox.position.set(0, 1.62, -0.06);
    upperBox.castShadow = true;
    shop.add(upperBox);

    // Wide glowing warm amber display window facing the plaza (+Z)
    const displayWin = new THREE.Mesh(
      new THREE.BoxGeometry(1.88, 1.04, 0.1),
      this.windowShopMat,
    );
    displayWin.position.set(0, 1.56, 0.74);
    shop.add(displayWin);

    // Side glowing arched shop windows
    for (const sx of [-1.08, 1.08]) {
      const sideWin = new THREE.Mesh(
        new THREE.BoxGeometry(0.1, 0.78, 0.86),
        this.windowArchedMat,
      );
      sideWin.position.set(sx, 1.54, -0.06);
      shop.add(sideWin);
    }

    // Rounded wooden corner stall posts
    const postGeom = new THREE.CylinderGeometry(0.095, 0.11, 2.24, 10);
    for (const sx of [-1.08, 1.08]) {
      for (const sz of [-0.84, 0.84]) {
        const post = new THREE.Mesh(postGeom, this.timberDarkMat);
        post.position.set(sx, 1.18, sz);
        post.castShadow = true;
        shop.add(post);
      }
    }

    // Protruding warm wooden serving counter shelf with tiny wrapped gifts & brass desk bell
    const counter = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.12, 0.44), this.timberDarkMat);
    counter.position.set(0, 1.0, 0.96);
    counter.castShadow = true;
    shop.add(counter);

    const counterGift1 = createWrappedGiftBox(0.24, 0.22, 0.24, '#d12638', '#f0c55d');
    counterGift1.position.set(-0.62, 1.06, 0.96);
    counterGift1.rotation.y = 0.25;
    shop.add(counterGift1);

    const counterGift2 = createWrappedGiftBox(0.2, 0.28, 0.2, '#227a56', '#d82e3f');
    counterGift2.position.set(0.68, 1.06, 0.94);
    counterGift2.rotation.y = -0.3;
    shop.add(counterGift2);

    const deskBell = new THREE.Mesh(
      new THREE.SphereGeometry(0.075, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
      this.brassMat,
    );
    deskBell.position.set(0.12, 1.06, 1.02);
    shop.add(deskBell);

    // Festive red-and-white striped scalloped canopy awning over front counter
    const canopy = createStripedAwning(2.44, 0.68, 0.34, this.awningMat, this.snowMat);
    canopy.position.set(0, 2.26, 0.76);
    shop.add(canopy);

    // Cozy pitched snow-blanketed gift stall roof
    const gableShape = new THREE.Shape();
    gableShape.moveTo(-1.12, 0);
    gableShape.lineTo(1.12, 0);
    gableShape.lineTo(0, 0.98);
    gableShape.closePath();

    const gableGeom = new THREE.ExtrudeGeometry(gableShape, {
      depth: 1.76,
      bevelEnabled: false,
    });
    gableGeom.translate(0, 2.24, -0.88);
    const gableMesh = new THREE.Mesh(gableGeom, warmWoodMat);
    gableMesh.castShadow = true;
    shop.add(gableMesh);

    const roof = createSnowyPitchedRoof(
      2.24,
      1.78,
      0.98,
      this.redLacquerMat,
      this.snowMat,
      0.26,
      0.24,
    );
    roof.position.y = 2.22;
    shop.add(roof);

    // GIANT GLOSSY CANDY-RED RIBBON BOW crowning the snowy roof!
    const roofBow = new THREE.Group();
    roofBow.position.set(0, 3.38, 0);

    const bowKnot = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 12), this.redLacquerMat);
    bowKnot.scale.set(1.1, 0.88, 1.1);
    bowKnot.castShadow = true;
    roofBow.add(bowKnot);

    for (const side of [-1, 1]) {
      const bowLoop = new THREE.Mesh(
        new THREE.TorusGeometry(0.36, 0.12, 12, 20),
        this.redLacquerMat,
      );
      bowLoop.position.set(side * 0.42, 0.14, 0);
      bowLoop.rotation.set(0.18, side * 0.32, side * 0.28);
      bowLoop.scale.set(1.25, 0.78, 0.72);
      bowLoop.castShadow = true;
      roofBow.add(bowLoop);

      // Draped red ribbon strap running down each side of the snowy roof
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 1.48), this.redLacquerMat);
      strap.position.set(side * 0.62, -0.45, 0);
      strap.rotation.z = -side * 0.62;
      strap.rotation.y = Math.PI / 2;
      roofBow.add(strap);
    }
    shop.add(roofBow);

    // Glossy clearcoat wrapped Christmas presents stacked neatly beside the +X side of the shop
    // (safely opposite Bear NPC at local (-1.19, 0, +1.09))
    const giftSpecs: Array<{
      x: number;
      y: number;
      z: number;
      w: number;
      h: number;
      d: number;
      box: string;
      rib: string;
      rot: number;
    }> = [
      { x: 1.42, y: 0, z: 0.44, w: 0.52, h: 0.46, d: 0.52, box: '#cc2034', rib: '#f2c75c', rot: 0.22 },
      { x: 1.44, y: 0.46, z: 0.42, w: 0.34, h: 0.32, d: 0.34, box: '#f6ede0', rib: '#cc2034', rot: -0.35 },
      { x: 1.48, y: 0, z: -0.18, w: 0.48, h: 0.58, d: 0.44, box: '#1f7450', rib: '#e5b85c', rot: -0.18 },
      { x: 1.15, y: 0, z: 0.96, w: 0.38, h: 0.34, d: 0.38, box: '#2a5ca8', rib: '#f5e4c2', rot: 0.42 },
      { x: 1.56, y: 0, z: 0.92, w: 0.32, h: 0.42, d: 0.32, box: '#d99838', rib: '#cc2034', rot: -0.48 },
    ];

    giftSpecs.forEach((g, gi) => {
      const box = createWrappedGiftBox(g.w, g.h, g.d, g.box, g.rib);
      const basePos = new THREE.Vector3(g.x, g.y, g.z);
      box.position.copy(basePos);
      box.rotation.y = g.rot;
      shop.add(box);
      this.floatingShopGifts.push({
        group: box,
        basePos,
        baseRotY: g.rot,
        phase: gi * 1.25 + 0.6,
      });
    });

    tagInteractiveHierarchy(shop, 'cottage', 'giftShop');
    this.cottageHitTargets.push(shop);
    this.group.add(shop);
  }

  /**
   * Swings the brushed-brass bell inside the NE Bell Turret with lively damped oscillation,
   * emits golden fountain sparkles from the belfry, and returns the bell world position.
   */
  public ringBell(): THREE.Vector3 {
    const dir = this.bellAngle >= 0 ? -1 : 1;
    this.bellAngVel += dir * 6.8;
    this.clapperVel -= dir * 9.5;
    this.bellFlash = 1.0;

    // Emit golden HDR sparkles bursting out of the open belfry arches
    const sparkleGeom = new THREE.OctahedronGeometry(0.085, 0);
    for (let i = 0; i < 20; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(2.2, 1.75, 0.72),
        transparent: true,
        opacity: 1,
        toneMapped: false,
      });
      const mesh = new THREE.Mesh(sparkleGeom, mat);
      const angle = (i / 20) * Math.PI * 2 + Math.random() * 0.25;
      const speed = 1.4 + Math.random() * 1.9;
      mesh.position.set(
        this.bellSparkleOrigin.x + Math.cos(angle) * 0.45,
        this.bellSparkleOrigin.y + (Math.random() - 0.3) * 0.3,
        this.bellSparkleOrigin.z + Math.sin(angle) * 0.45,
      );
      this.group.add(mesh);

      this.bellSparkles.push({
        mesh,
        vel: new THREE.Vector3(
          Math.cos(angle) * speed,
          1.2 + Math.random() * 1.6,
          Math.sin(angle) * speed,
        ),
        life: 0,
        maxLife: 0.95 + Math.random() * 0.55,
      });
    }

    const worldPos = new THREE.Vector3();
    if (this.bellPivot) {
      this.bellPivot.getWorldPosition(worldPos);
      worldPos.y -= 0.42;
    } else {
      worldPos.copy(this.bellSparkleOrigin);
    }
    return worldPos;
  }

  public setMagicFloat(active: boolean): void {
    this.magicFloatTarget = active ? 1 : 0;
  }

  public boostChimneySmoke(): void {
    this.smokeBoostTimer = 2.4;
  }

  public update(elapsed: number, dt: number): void {
    const safeDt = Math.min(dt, 0.05);
    this.magicFloatAmount +=
      (this.magicFloatTarget - this.magicFloatAmount) * (1 - Math.exp(-safeDt * 3.6));
    this.smokeBoostTimer = Math.max(0, this.smokeBoostTimer - safeDt);

    // 0. Zero-G gentle bobbing for Gift Shop outdoor present stack
    for (const fg of this.floatingShopGifts) {
      const lift =
        this.magicFloatAmount * (0.68 + Math.sin(elapsed * 1.6 + fg.phase) * 0.24 + (fg.phase % 0.5));
      fg.group.position.set(
        fg.basePos.x + this.magicFloatAmount * Math.sin(elapsed * 0.9 + fg.phase) * 0.12,
        fg.basePos.y + lift,
        fg.basePos.z + this.magicFloatAmount * Math.cos(elapsed * 0.85 + fg.phase) * 0.12,
      );
      fg.group.rotation.y = fg.baseRotY + this.magicFloatAmount * Math.sin(elapsed * 0.8 + fg.phase) * 0.9;
      fg.group.rotation.z = this.magicFloatAmount * Math.cos(elapsed * 1.15 + fg.phase) * 0.2;
      fg.group.rotation.x = this.magicFloatAmount * Math.sin(elapsed * 1.05 + fg.phase) * 0.16;
    }

    // 1. Damped pendulum physics for the NE Bell Turret brass bell & clapper
    const bellK = 28;
    const bellDamp = 1.75;
    // Gentle breeze micro-sway so the bell always feels alive
    const breeze = Math.sin(elapsed * 1.35) * 0.025;
    this.bellAngVel += (-bellK * this.bellAngle - bellDamp * this.bellAngVel) * safeDt;
    this.bellAngle = Math.max(-0.82, Math.min(0.82, this.bellAngle + this.bellAngVel * safeDt));

    const clapperK = 42;
    const clapperDamp = 2.6;
    const targetLag = -this.bellAngle * 0.55;
    this.clapperVel += (-clapperK * (this.clapperAngle - targetLag) - clapperDamp * this.clapperVel) * safeDt;
    this.clapperAngle = Math.max(
      -0.48,
      Math.min(0.48, this.clapperAngle + this.clapperVel * safeDt),
    );

    if (this.bellPivot) {
      this.bellPivot.rotation.z = this.bellAngle + breeze;
    }
    if (this.clapperPivot) {
      this.clapperPivot.rotation.z = this.clapperAngle;
    }

    this.bellFlash = Math.max(0, this.bellFlash - safeDt * 1.6);
    if (this.bellBelfryGlow) {
      const pulse = 1.0 + Math.sin(elapsed * 2.8) * 0.08 + this.bellFlash * 1.1;
      this.bellBelfryGlow.scale.set(1.75 * pulse, 1.75 * pulse, 1);
      this.bellBelfryGlow.material.opacity = Math.min(0.98, 0.58 + this.bellFlash * 0.42);
    }

    // 2. Cute rising clay-like round white chimney smoke puffs (+ joyful chimney puff boost!)
    const smokeBoostFactor = this.smokeBoostTimer > 0 ? 1 + (this.smokeBoostTimer / 2.4) * 0.55 : 1;
    for (const puff of this.smokePuffs) {
      const t = (elapsed * puff.speed * (1 + this.magicFloatAmount * 0.18) + puff.phase) % 1;
      const easeRise = Math.pow(t, 0.92);
      const y = puff.origin.y + easeRise * puff.maxHeight * (1 + this.magicFloatAmount * 0.24);
      const swayX = Math.sin(elapsed * 1.8 + puff.phase * 12) * 0.09 * t;
      const swayZ = Math.cos(elapsed * 1.5 + puff.phase * 10) * 0.08 * t;

      puff.mesh.position.set(
        puff.origin.x + puff.driftX * t * t + swayX,
        y,
        puff.origin.z + puff.driftZ * t * t + swayZ,
      );

      // Cute plump Pixar puff scale envelope: pop out of chimney -> plump cloud -> vanish cleanly
      let s: number;
      if (t < 0.18) {
        s = (t / 0.18) * 0.85;
      } else if (t < 0.72) {
        s = 0.85 + ((t - 0.18) / 0.54) * 0.65;
      } else {
        s = 1.5 * Math.max(0, 1 - (t - 0.72) / 0.28);
      }
      puff.mesh.scale.setScalar(Math.max(0.001, s * puff.baseScale * smokeBoostFactor));
    }

    // 3. Update & clean up active golden bell sparkles
    for (let i = this.bellSparkles.length - 1; i >= 0; i--) {
      const sp = this.bellSparkles[i];
      sp.life += safeDt;
      if (sp.life >= sp.maxLife) {
        this.group.remove(sp.mesh);
        (sp.mesh.material as THREE.Material).dispose();
        this.bellSparkles.splice(i, 1);
        continue;
      }

      const norm = sp.life / sp.maxLife;
      sp.vel.y -= 2.6 * safeDt;
      sp.mesh.position.addScaledVector(sp.vel, safeDt);
      sp.mesh.rotation.x += safeDt * 5.2;
      sp.mesh.rotation.y += safeDt * 6.4;

      const scale = Math.sin(norm * Math.PI) * 1.15;
      sp.mesh.scale.setScalar(Math.max(0.01, scale));
      (sp.mesh.material as THREE.MeshBasicMaterial).opacity = 1 - norm;
    }
  }
}
