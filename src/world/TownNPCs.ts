import * as THREE from 'three';
import { NPC_DEFINITIONS } from '../config/worldLayout';
import { NpcDefinition, NpcId } from '../types/gameContracts';

interface NpcRig {
  def: NpcDefinition;
  root: THREE.Group;
  bodyBounceGroup: THREE.Group;
  headGroup: THREE.Group;
  indicatorSprite: THREE.Sprite;
  indicatorMat: THREE.SpriteMaterial;
  indicatorBaseY: number;
  questDone: boolean;
  indicatorAlpha: number;
  celebrateTimer: number;
  idleSeed: number;
  // Character-specific animated parts
  leftWing?: THREE.Group;
  rightWing?: THREE.Group;
  leftEar?: THREE.Group;
  rightEar?: THREE.Group;
  leftArm?: THREE.Group;
  rightArm?: THREE.Group;
  giftProp?: THREE.Group;
  tailPivot?: THREE.Group;
}

const CELEBRATE_DURATION = 1.85;

/**
 * All 4 Nintendo Link's Awakening x Pixar vinyl-toy Christmas Town NPCs
 * sculpted directly from NPC_DEFINITIONS with hand-painted CanvasTexture faces,
 * articulated celebration animations, and golden "..." indicator bubbles.
 */
export class TownNPCs {
  public readonly group = new THREE.Group();
  public readonly npcHitTargets: THREE.Object3D[] = [];

  private readonly rigs = new Map<NpcId, NpcRig>();
  private readonly sharedBubbleTex: THREE.CanvasTexture;
  private readonly sharedRedKnitTex: THREE.CanvasTexture;
  private readonly sharedGreenKnitTex: THREE.CanvasTexture;
  private readonly sharedPolkaBowTex: THREE.CanvasTexture;
  private magicFloatTarget = 1;
  private magicFloatAmount = 1;

  private readonly tmpVec = new THREE.Vector3();

  constructor() {
    this.group.name = 'TownNPCs';

    this.sharedBubbleTex = this.createSpeechBubbleTexture();
    this.sharedRedKnitTex = this.createKnitScarfTexture('#c92434', '#9e1724');
    this.sharedGreenKnitTex = this.createKnitScarfTexture('#1f6e3f', '#15512d');
    this.sharedPolkaBowTex = this.createPolkaDotBowTexture();

    for (let i = 0; i < NPC_DEFINITIONS.length; i++) {
      const def = NPC_DEFINITIONS[i];
      const rig = this.buildNpcFromDefinition(def, i * 1.7 + 0.5);
      this.rigs.set(def.id, rig);
      this.group.add(rig.root);
    }
  }

  public celebrateNpc(id: NpcId): THREE.Vector3 {
    const rig = this.rigs.get(id);
    if (!rig) return new THREE.Vector3();

    rig.celebrateTimer = CELEBRATE_DURATION;
    return new THREE.Vector3(
      rig.def.position[0],
      rig.def.position[1] + 0.85,
      rig.def.position[2]
    );
  }

  public setNpcQuestDone(id: NpcId, done: boolean): void {
    const rig = this.rigs.get(id);
    if (!rig) return;
    rig.questDone = done;
  }

  public setMagicFloat(active: boolean): void {
    this.magicFloatTarget = active ? 1 : 0;
  }

  public getNpcWorldPosition(id: NpcId, out: THREE.Vector3): THREE.Vector3 {
    const rig = this.rigs.get(id);
    if (!rig) {
      return out.set(0, 0, 0);
    }
    rig.root.updateWorldMatrix(true, false);
    return out.setFromMatrixPosition(rig.root.matrixWorld);
  }

  public update(
    elapsed: number,
    dt: number,
    heroPos: THREE.Vector3,
    cameraPos: THREE.Vector3
  ): void {
    const safeDt = Math.min(0.05, Math.max(0.0001, dt));
    this.magicFloatAmount +=
      (this.magicFloatTarget - this.magicFloatAmount) * (1 - Math.exp(-safeDt * 3.6));

    for (const rig of this.rigs.values()) {
      const npcPos = rig.root.position;
      const dxHero = heroPos.x - npcPos.x;
      const dzHero = heroPos.z - npcPos.z;
      const horizDistHero = Math.hypot(dxHero, dzHero);
      const isHeroNear = horizDistHero < rig.def.interactRadius * 1.45;

      // 1. Celebration bounce with Pixar squash-and-stretch + idle breathing
      let hopY = 0;
      let scaleY = 1;
      let scaleXZ = 1;
      let celebrateEnv = 0;

      if (rig.celebrateTimer > 0) {
        rig.celebrateTimer = Math.max(0, rig.celebrateTimer - safeDt);
        const progress = 1 - rig.celebrateTimer / CELEBRATE_DURATION;
        celebrateEnv = Math.sin(progress * Math.PI);
        const hopWave = Math.abs(Math.sin(progress * Math.PI * 3));
        hopY = hopWave * 0.26 * (0.45 + 0.55 * celebrateEnv);
        scaleY = 1 + (hopWave - 0.35) * 0.16 * celebrateEnv;
        scaleXZ = 1 / Math.sqrt(scaleY);
      } else {
        const breath = Math.sin(elapsed * 2.4 + rig.idleSeed);
        scaleY = 1 + breath * 0.018;
        scaleXZ = 1 - breath * 0.009;
      }

      const zeroGLift =
        this.magicFloatAmount * (0.42 + Math.sin(elapsed * 1.85 + rig.idleSeed) * 0.14);
      rig.bodyBounceGroup.position.y = hopY + zeroGLift;
      rig.bodyBounceGroup.rotation.z =
        this.magicFloatAmount * Math.sin(elapsed * 1.35 + rig.idleSeed) * 0.1;
      rig.bodyBounceGroup.rotation.x =
        this.magicFloatAmount * Math.cos(elapsed * 1.15 + rig.idleSeed) * 0.07;
      rig.bodyBounceGroup.scale.set(scaleXZ, scaleY, scaleXZ);

      // 2. Gentle head tracking toward nearby hero (clamped naturally)
      let targetHeadYaw = Math.sin(elapsed * 1.15 + rig.idleSeed) * 0.1;
      if (isHeroNear && horizDistHero > 0.25) {
        const worldAngleToHero = Math.atan2(dxHero, dzHero);
        const relAngle = this.wrapAngle(worldAngleToHero - rig.def.rotationY);
        targetHeadYaw = THREE.MathUtils.clamp(relAngle, -0.45, 0.45);
      }
      const headLerp = 1 - Math.exp(-safeDt * 5.2);
      rig.headGroup.rotation.y = THREE.MathUtils.lerp(
        rig.headGroup.rotation.y,
        targetHeadYaw,
        headLerp
      );
      rig.headGroup.rotation.z =
        Math.sin(elapsed * (celebrateEnv > 0 ? 11 : 1.9) + rig.idleSeed) *
        (celebrateEnv > 0 ? 0.11 * celebrateEnv : 0.035);

      // 3. Character-specific limb/ear/wing/tail animations
      this.animateCharacterFeatures(rig, elapsed, celebrateEnv, isHeroNear);

      // 4. Golden "..." speech indicator bubble visibility, proximity pop, and camera legibility
      const targetAlpha = rig.questDone ? 0 : isHeroNear ? 1.0 : 0.88;
      rig.indicatorAlpha = THREE.MathUtils.lerp(
        rig.indicatorAlpha,
        targetAlpha,
        1 - Math.exp(-safeDt * 6.5)
      );

      if (rig.indicatorAlpha < 0.02) {
        rig.indicatorSprite.visible = false;
      } else {
        rig.indicatorSprite.visible = true;
        rig.indicatorMat.opacity = rig.indicatorAlpha;

        const camDist = this.tmpVec
          .set(npcPos.x, npcPos.y + rig.indicatorBaseY, npcPos.z)
          .distanceTo(cameraPos);
        const distBoost = THREE.MathUtils.clamp(camDist / 16, 0.88, 1.32);
        const nearPulse = isHeroNear
          ? 1.16 + Math.sin(elapsed * 5.5 + rig.idleSeed) * 0.06
          : 1.0 + Math.sin(elapsed * 2.8 + rig.idleSeed) * 0.035;
        const size = 0.62 * distBoost * nearPulse * (0.7 + 0.3 * rig.indicatorAlpha);

        rig.indicatorSprite.scale.set(size, size, 1);
        rig.indicatorSprite.position.y =
          rig.indicatorBaseY +
          hopY * 0.6 +
          Math.sin(elapsed * 3.1 + rig.idleSeed) * 0.065;
      }
    }
  }

  private animateCharacterFeatures(
    rig: NpcRig,
    elapsed: number,
    celebrateEnv: number,
    isHeroNear: boolean
  ): void {
    const activeBoost = celebrateEnv > 0 ? 1 : isHeroNear ? 0.35 : 0;

    switch (rig.def.id) {
      case 'owl': {
        if (rig.leftWing && rig.rightWing) {
          const flapFreq = celebrateEnv > 0 ? 15.0 : 2.6;
          const flapAmp = celebrateEnv > 0 ? 0.52 * celebrateEnv : 0.07 + activeBoost * 0.08;
          const flap = Math.sin(elapsed * flapFreq + rig.idleSeed) * flapAmp;
          rig.leftWing.rotation.z = 0.24 + flap;
          rig.rightWing.rotation.z = -0.24 - flap;
        }
        break;
      }
      case 'bunny': {
        if (rig.leftEar && rig.rightEar) {
          const earFreq = celebrateEnv > 0 ? 14.0 : 2.4;
          const earAmp = celebrateEnv > 0 ? 0.26 * celebrateEnv : 0.05 + activeBoost * 0.06;
          rig.leftEar.rotation.z = -0.14 + Math.sin(elapsed * earFreq + rig.idleSeed) * earAmp;
          rig.rightEar.rotation.z =
            0.14 + Math.sin(elapsed * earFreq + rig.idleSeed + 1.1) * earAmp;
          rig.leftEar.rotation.x = Math.cos(elapsed * earFreq * 0.7) * earAmp * 0.5;
        }
        if (rig.leftArm && rig.rightArm) {
          const wave = Math.sin(elapsed * 12 + rig.idleSeed) * 0.42 * celebrateEnv;
          rig.leftArm.rotation.z = 0.22 + wave;
          rig.rightArm.rotation.z = -0.22 - wave;
        }
        break;
      }
      case 'bear': {
        if (rig.giftProp) {
          const lift =
            Math.abs(Math.sin(elapsed * 9.5 + rig.idleSeed)) * 0.09 * celebrateEnv +
            Math.sin(elapsed * 2.2 + rig.idleSeed) * 0.012;
          rig.giftProp.position.y = 0.36 + lift;
          rig.giftProp.rotation.z =
            Math.sin(elapsed * 11 + rig.idleSeed) * 0.12 * celebrateEnv;
        }
        break;
      }
      case 'squirrel': {
        if (rig.tailPivot) {
          const wagFreq = celebrateEnv > 0 ? 13.5 : 3.2;
          const wagAmp = celebrateEnv > 0 ? 0.32 * celebrateEnv : 0.09 + activeBoost * 0.08;
          rig.tailPivot.rotation.x = Math.sin(elapsed * wagFreq + rig.idleSeed) * wagAmp * 0.7;
          rig.tailPivot.rotation.y = Math.cos(elapsed * wagFreq + rig.idleSeed) * wagAmp;
        }
        if (rig.leftArm && rig.rightArm) {
          const wave = Math.sin(elapsed * 13 + rig.idleSeed) * 0.38 * celebrateEnv;
          rig.leftArm.rotation.x = -0.25 + wave;
          rig.rightArm.rotation.x = -0.25 - wave;
        }
        break;
      }
    }
  }

  private buildNpcFromDefinition(def: NpcDefinition, idleSeed: number): NpcRig {
    const root = new THREE.Group();
    root.name = `NPC_${def.id}`;
    root.position.set(def.position[0], def.position[1], def.position[2]);
    root.rotation.y = def.rotationY;

    const bodyBounceGroup = new THREE.Group();
    root.add(bodyBounceGroup);

    let rig: NpcRig;
    switch (def.id) {
      case 'owl':
        rig = this.buildOwlMayor(def, root, bodyBounceGroup, idleSeed);
        break;
      case 'bunny':
        rig = this.buildTerraceBunny(def, root, bodyBounceGroup, idleSeed);
        break;
      case 'bear':
        rig = this.buildGiftBear(def, root, bodyBounceGroup, idleSeed);
        break;
      case 'squirrel':
        rig = this.buildGroveSquirrel(def, root, bodyBounceGroup, idleSeed);
        break;
    }

    // Tag all visible meshes cleanly for raycasting & metadata lookup
    root.traverse((obj) => {
      obj.userData.interactiveType = 'npc';
      obj.userData.npcId = def.id;
    });

    // Forgiving snug invisible raycast hit proxy
    const hitHeight = rig.indicatorBaseY + 0.15;
    const hitProxy = new THREE.Mesh(
      new THREE.CylinderGeometry(0.46, 0.46, hitHeight, 10),
      new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0,
        depthWrite: false,
        colorWrite: false,
      })
    );
    hitProxy.position.y = hitHeight * 0.5;
    hitProxy.userData.interactiveType = 'npc';
    hitProxy.userData.npcId = def.id;
    root.add(hitProxy);
    this.npcHitTargets.push(hitProxy);

    return rig;
  }

  private createIndicatorSprite(baseY: number): {
    sprite: THREE.Sprite;
    material: THREE.SpriteMaterial;
  } {
    const material = new THREE.SpriteMaterial({
      map: this.sharedBubbleTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.9,
    });
    const sprite = new THREE.Sprite(material);
    sprite.position.set(0, baseY, 0);
    sprite.scale.set(0.62, 0.62, 1);
    return { sprite, material };
  }

  // =========================================================================
  // 1. OWL MAYOR (猫头鹰镇长) — Carved honey wood, cream belly, smiling eyes,
  //    crimson bowtie, brown top hat with red band, articulated spread wings!
  // =========================================================================
  private buildOwlMayor(
    def: NpcDefinition,
    root: THREE.Group,
    bodyGroup: THREE.Group,
    idleSeed: number
  ): NpcRig {
    const owlTex = this.createOwlBodyTexture();

    const matOwlBody = new THREE.MeshPhysicalMaterial({
      map: owlTex,
      roughness: 0.5,
      metalness: 0.02,
      clearcoat: 0.2,
      clearcoatRoughness: 0.36,
    });
    const matWood = new THREE.MeshPhysicalMaterial({
      color: 0xb87a3d,
      roughness: 0.52,
      metalness: 0.02,
      clearcoat: 0.18,
      clearcoatRoughness: 0.38,
    });
    const matWoodLight = new THREE.MeshPhysicalMaterial({
      color: 0xd99b52,
      roughness: 0.48,
      clearcoat: 0.2,
    });
    const matBeakGold = new THREE.MeshPhysicalMaterial({
      color: 0xf0a629,
      roughness: 0.28,
      clearcoat: 0.7,
    });
    const matCrimsonBow = new THREE.MeshPhysicalMaterial({
      color: 0xb31e32,
      roughness: 0.22,
      clearcoat: 0.85,
      clearcoatRoughness: 0.14,
    });
    const matHatBrown = new THREE.MeshStandardMaterial({
      color: 0x4a2f22,
      roughness: 0.56,
      metalness: 0.06,
    });

    // Two adorable 3-toed golden feet resting at y = 0
    for (const side of [-1, 1] as const) {
      const footGroup = new THREE.Group();
      footGroup.position.set(side * 0.12, 0.04, 0.05);
      for (const toeAngle of [-0.36, 0, 0.36]) {
        const toe = new THREE.Mesh(
          new THREE.CapsuleGeometry(0.028, 0.065, 6, 8),
          matBeakGold
        );
        toe.rotation.x = Math.PI / 2;
        toe.rotation.z = toeAngle;
        toe.position.set(Math.sin(toeAngle) * 0.04, 0, Math.cos(toeAngle) * 0.035);
        footGroup.add(toe);
      }
      bodyGroup.add(footGroup);
    }

    // Plump carved-wood egg body (UV center rotated to +Z!)
    const torso = new THREE.Mesh(new THREE.SphereGeometry(0.32, 28, 22), matOwlBody);
    torso.scale.set(0.96, 1.08, 0.9);
    torso.rotation.y = -Math.PI / 2;
    torso.position.set(0, 0.38, 0);
    torso.castShadow = true;
    torso.receiveShadow = true;
    bodyGroup.add(torso);

    // Head group (sits smoothly atop owl torso, carries face disc, beak, brows & top hat)
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.62, 0.01);
    bodyGroup.add(headGroup);

    const headTex = this.createOwlFaceTexture();
    const matOwlHead = new THREE.MeshPhysicalMaterial({
      map: headTex,
      roughness: 0.48,
      clearcoat: 0.22,
      clearcoatRoughness: 0.34,
    });
    const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.26, 26, 20), matOwlHead);
    headMesh.scale.set(1.06, 0.92, 0.94);
    headMesh.rotation.y = -Math.PI / 2;
    headMesh.castShadow = true;
    headGroup.add(headMesh);

    // Swept feather brow tufts above the eyes
    for (const side of [-1, 1] as const) {
      const brow = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.22, 10), matWoodLight);
      brow.position.set(side * 0.16, 0.19, 0.08);
      brow.rotation.z = side * -1.12;
      brow.rotation.x = 0.18;
      brow.scale.set(1, 1, 0.55);
      headGroup.add(brow);
    }

    // Cute sculpted golden beak
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.11, 10), matBeakGold);
    beak.rotation.x = Math.PI * 0.62;
    beak.position.set(0, -0.02, 0.255);
    headGroup.add(beak);

    // Plump crimson sculpted bowtie beneath beak
    const bowtie = new THREE.Group();
    bowtie.position.set(0, -0.17, 0.24);
    for (const side of [-1, 1] as const) {
      const bowWing = new THREE.Mesh(
        new THREE.SphereGeometry(0.072, 12, 10),
        matCrimsonBow
      );
      bowWing.scale.set(1.18, 0.78, 0.52);
      bowWing.position.set(side * 0.078, 0, 0);
      bowWing.rotation.z = side * 0.16;
      bowtie.add(bowWing);
    }
    const bowKnot = new THREE.Mesh(
      new THREE.SphereGeometry(0.044, 10, 8),
      matCrimsonBow
    );
    bowKnot.scale.set(0.95, 0.85, 0.65);
    bowtie.add(bowKnot);
    headGroup.add(bowtie);

    // Cute brown top hat with bright crimson hatband
    const hatGroup = new THREE.Group();
    hatGroup.position.set(0, 0.22, -0.01);
    hatGroup.rotation.z = -0.05;
    const hatBrim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.165, 0.172, 0.032, 18),
      matHatBrown
    );
    hatBrim.castShadow = true;
    hatGroup.add(hatBrim);

    const hatCrown = new THREE.Mesh(
      new THREE.CylinderGeometry(0.112, 0.095, 0.17, 16),
      matHatBrown
    );
    hatCrown.position.y = 0.095;
    hatCrown.castShadow = true;
    hatGroup.add(hatCrown);

    const hatBand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.104, 0.101, 0.042, 16),
      matCrimsonBow
    );
    hatBand.position.y = 0.036;
    hatGroup.add(hatBand);
    headGroup.add(hatGroup);

    // Articulated spread carved-wood wings
    const leftWing = this.createOwlWing(1, matWood, matWoodLight);
    leftWing.position.set(0.25, 0.44, -0.02);
    bodyGroup.add(leftWing);

    const rightWing = this.createOwlWing(-1, matWood, matWoodLight);
    rightWing.position.set(-0.25, 0.44, -0.02);
    bodyGroup.add(rightWing);

    const indicatorBaseY = 1.38;
    const { sprite, material } = this.createIndicatorSprite(indicatorBaseY);
    root.add(sprite);

    return {
      def,
      root,
      bodyBounceGroup: bodyGroup,
      headGroup,
      indicatorSprite: sprite,
      indicatorMat: material,
      indicatorBaseY,
      questDone: false,
      indicatorAlpha: 0.9,
      celebrateTimer: 0,
      idleSeed,
      leftWing,
      rightWing,
    };
  }

  private createOwlWing(
    side: 1 | -1,
    matOuter: THREE.Material,
    matInner: THREE.Material
  ): THREE.Group {
    const wing = new THREE.Group();
    const featherSpecs = [
      { angle: 0.65, len: 0.22, r: 0.058, y: 0.11 },
      { angle: 0.34, len: 0.25, r: 0.056, y: 0.04 },
      { angle: 0.02, len: 0.21, r: 0.052, y: -0.03 },
      { angle: -0.28, len: 0.17, r: 0.046, y: -0.09 },
    ];

    featherSpecs.forEach((f, idx) => {
      const plume = new THREE.Mesh(
        new THREE.CapsuleGeometry(f.r, f.len, 6, 10),
        idx % 2 === 0 ? matOuter : matInner
      );
      plume.scale.set(1, 1, 0.46);
      plume.rotation.z = side * -(Math.PI / 2 - f.angle);
      plume.position.set(side * (0.11 + f.len * 0.36), f.y, -idx * 0.01);
      plume.castShadow = true;
      wing.add(plume);
    });

    return wing;
  }

  // =========================================================================
  // 2. TERRACE WINKING BUNNY (露台眨眼小兔) — Dove-grey vinyl toy, tall pink-
  //    lined ears, winking face, crimson polka-dot bow, knitted red scarf!
  // =========================================================================
  private buildTerraceBunny(
    def: NpcDefinition,
    root: THREE.Group,
    bodyGroup: THREE.Group,
    idleSeed: number
  ): NpcRig {
    const matGreyVinyl = new THREE.MeshPhysicalMaterial({
      color: 0x9ea3ad,
      roughness: 0.46,
      metalness: 0.02,
      clearcoat: 0.26,
      clearcoatRoughness: 0.36,
    });
    const matCreamBelly = new THREE.MeshPhysicalMaterial({
      color: 0xeaecee,
      roughness: 0.54,
      clearcoat: 0.16,
    });
    const matPinkInner = new THREE.MeshPhysicalMaterial({
      color: 0xe6a5b6,
      roughness: 0.5,
      clearcoat: 0.18,
    });
    const matScarf = new THREE.MeshStandardMaterial({
      map: this.sharedRedKnitTex,
      roughness: 0.84,
      metalness: 0.0,
    });
    const matPolkaBow = new THREE.MeshPhysicalMaterial({
      map: this.sharedPolkaBowTex,
      roughness: 0.24,
      clearcoat: 0.85,
      clearcoatRoughness: 0.12,
    });
    const matNose = new THREE.MeshPhysicalMaterial({
      color: 0x4c3739,
      roughness: 0.25,
      clearcoat: 0.65,
    });

    // Cute stubby rounded bunny feet resting on y = 0
    for (const side of [-1, 1] as const) {
      const foot = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.068, 0.075, 6, 12),
        matGreyVinyl
      );
      foot.position.set(side * 0.095, 0.08, 0.02);
      foot.castShadow = true;
      bodyGroup.add(foot);
    }

    // Plump compact body + soft cream oval belly
    const torso = new THREE.Mesh(
      new THREE.SphereGeometry(0.205, 22, 18),
      matGreyVinyl
    );
    torso.scale.set(0.95, 1.12, 0.88);
    torso.position.set(0, 0.28, 0);
    torso.castShadow = true;
    torso.receiveShadow = true;
    bodyGroup.add(torso);

    const belly = new THREE.Mesh(
      new THREE.SphereGeometry(0.145, 16, 14),
      matCreamBelly
    );
    belly.scale.set(0.88, 1.04, 0.55);
    belly.position.set(0, 0.26, 0.135);
    bodyGroup.add(belly);

    // Cute fluffy little cotton tail on back
    const cottonTail = new THREE.Mesh(
      new THREE.SphereGeometry(0.072, 12, 10),
      matCreamBelly
    );
    cottonTail.position.set(0, 0.21, -0.19);
    bodyGroup.add(cottonTail);

    // Stubby articulated arms
    const leftArm = new THREE.Group();
    leftArm.position.set(0.18, 0.35, 0.02);
    const lArmMesh = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.048, 0.11, 6, 10),
      matGreyVinyl
    );
    lArmMesh.position.set(0.02, -0.06, 0.02);
    leftArm.add(lArmMesh);
    bodyGroup.add(leftArm);

    const rightArm = new THREE.Group();
    rightArm.position.set(-0.18, 0.35, 0.02);
    const rArmMesh = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.048, 0.11, 6, 10),
      matGreyVinyl
    );
    rArmMesh.position.set(-0.02, -0.06, 0.02);
    rightArm.add(rArmMesh);
    bodyGroup.add(rightArm);

    // Cozy knitted red scarf around neck + hanging scarf tail
    const scarfCollar = new THREE.Mesh(
      new THREE.TorusGeometry(0.175, 0.056, 12, 24),
      matScarf
    );
    scarfCollar.rotation.x = Math.PI / 2;
    scarfCollar.position.set(0, 0.43, 0.01);
    scarfCollar.castShadow = true;
    bodyGroup.add(scarfCollar);

    const scarfTail = new THREE.Mesh(
      new THREE.BoxGeometry(0.105, 0.21, 0.055),
      matScarf
    );
    scarfTail.position.set(0.1, 0.31, 0.175);
    scarfTail.rotation.z = 0.14;
    scarfTail.rotation.x = -0.16;
    scarfTail.castShadow = true;
    bodyGroup.add(scarfTail);

    // Big adorable vinyl-toy head with hand-painted winking face
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.62, 0.01);
    bodyGroup.add(headGroup);

    const bunnyFaceTex = this.createBunnyFaceTexture();
    const matBunnyHead = new THREE.MeshPhysicalMaterial({
      map: bunnyFaceTex,
      roughness: 0.44,
      clearcoat: 0.28,
      clearcoatRoughness: 0.32,
    });
    const headMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.245, 28, 22),
      matBunnyHead
    );
    headMesh.scale.set(1.08, 0.94, 0.96);
    headMesh.rotation.y = -Math.PI / 2;
    headMesh.castShadow = true;
    headGroup.add(headMesh);

    // Subtle plump pale snout mound + tiny nose button
    const snout = new THREE.Mesh(
      new THREE.SphereGeometry(0.088, 16, 12),
      matCreamBelly
    );
    snout.scale.set(1.25, 0.85, 0.7);
    snout.position.set(0, -0.052, 0.215);
    headGroup.add(snout);

    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 8), matNose);
    nose.scale.set(1.2, 0.82, 0.8);
    nose.position.set(0, -0.032, 0.275);
    headGroup.add(nose);

    // Tall rounded pink-lined animated bunny ears (gently angled outward)
    const leftEar = this.createBunnyEar(matGreyVinyl, matPinkInner);
    leftEar.position.set(0.115, 0.2, -0.01);
    leftEar.rotation.z = -0.14;
    headGroup.add(leftEar);

    const rightEar = this.createBunnyEar(matGreyVinyl, matPinkInner);
    rightEar.position.set(-0.115, 0.2, -0.01);
    rightEar.rotation.z = 0.14;
    headGroup.add(rightEar);

    // Crimson polka-dot bow perched at base of her right ear (viewer's left, matching concept art!)
    const bowGroup = new THREE.Group();
    bowGroup.position.set(-0.04, 0.06, 0.085);
    bowGroup.rotation.z = 0.38;
    for (const s of [-1, 1] as const) {
      const bowLoop = new THREE.Mesh(
        new THREE.SphereGeometry(0.068, 12, 10),
        matPolkaBow
      );
      bowLoop.scale.set(1.18, 0.84, 0.56);
      bowLoop.position.set(s * 0.072, 0, 0);
      bowLoop.rotation.z = s * 0.2;
      bowGroup.add(bowLoop);
    }
    const bowCenter = new THREE.Mesh(
      new THREE.SphereGeometry(0.038, 10, 8),
      matPolkaBow
    );
    bowGroup.add(bowCenter);
    rightEar.add(bowGroup);

    const indicatorBaseY = 1.56;
    const { sprite, material } = this.createIndicatorSprite(indicatorBaseY);
    root.add(sprite);

    return {
      def,
      root,
      bodyBounceGroup: bodyGroup,
      headGroup,
      indicatorSprite: sprite,
      indicatorMat: material,
      indicatorBaseY,
      questDone: false,
      indicatorAlpha: 0.9,
      celebrateTimer: 0,
      idleSeed,
      leftEar,
      rightEar,
      leftArm,
      rightArm,
    };
  }

  private createBunnyEar(
    outerMat: THREE.Material,
    innerMat: THREE.Material
  ): THREE.Group {
    const ear = new THREE.Group();
    const outer = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.072, 0.22, 8, 14),
      outerMat
    );
    outer.scale.set(1.0, 1.0, 0.56);
    outer.position.y = 0.16;
    outer.castShadow = true;
    ear.add(outer);

    const inner = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.044, 0.16, 6, 10),
      innerMat
    );
    inner.scale.set(1.0, 1.0, 0.42);
    inner.position.set(0, 0.155, 0.028);
    ear.add(inner);

    return ear;
  }

  // =========================================================================
  // 3. GIFT BEAR (礼盒熊先生) — Plump warm-brown smiling toy bear, fluffy
  //    Santa hat with pom-pom, hugging glossy crimson-and-gold gift box!
  // =========================================================================
  private buildGiftBear(
    def: NpcDefinition,
    root: THREE.Group,
    bodyGroup: THREE.Group,
    idleSeed: number
  ): NpcRig {
    const matBearBrown = new THREE.MeshPhysicalMaterial({
      color: 0x8b512a,
      roughness: 0.46,
      metalness: 0.02,
      clearcoat: 0.24,
      clearcoatRoughness: 0.34,
    });
    const matTanPatch = new THREE.MeshPhysicalMaterial({
      color: 0xd49b63,
      roughness: 0.52,
      clearcoat: 0.16,
    });
    const matDarkNose = new THREE.MeshPhysicalMaterial({
      color: 0x331d14,
      roughness: 0.2,
      clearcoat: 0.8,
    });
    const matSantaRed = new THREE.MeshStandardMaterial({
      color: 0xc92232,
      roughness: 0.74,
      metalness: 0.02,
    });
    const matSantaFur = new THREE.MeshStandardMaterial({
      color: 0xf7f8fc,
      roughness: 0.92,
      metalness: 0.0,
    });

    // Sturdy rounded teddy feet resting on y = 0
    for (const side of [-1, 1] as const) {
      const foot = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.095, 0.08, 8, 12),
        matBearBrown
      );
      foot.position.set(side * 0.135, 0.095, 0.02);
      foot.castShadow = true;
      bodyGroup.add(foot);
    }

    // Chubby huggable bear torso + tan belly patch
    const torso = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 24, 18),
      matBearBrown
    );
    torso.scale.set(1.04, 1.05, 0.94);
    torso.position.set(0, 0.34, 0);
    torso.castShadow = true;
    torso.receiveShadow = true;
    bodyGroup.add(torso);

    const belly = new THREE.Mesh(
      new THREE.SphereGeometry(0.2, 16, 14),
      matTanPatch
    );
    belly.scale.set(0.92, 0.98, 0.58);
    belly.position.set(0, 0.31, 0.16);
    bodyGroup.add(belly);

    // Glossy crimson-and-gold gift box hugged warmly in front!
    const giftProp = this.createBearGiftBox();
    giftProp.position.set(0, 0.36, 0.28);
    bodyGroup.add(giftProp);

    // Chubby rounded arms curving around both sides of the gift box
    for (const side of [-1, 1] as const) {
      const arm = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.082, 0.16, 8, 12),
        matBearBrown
      );
      arm.position.set(side * 0.24, 0.37, 0.17);
      arm.rotation.z = side * 0.42;
      arm.rotation.x = 0.72;
      arm.castShadow = true;
      bodyGroup.add(arm);
    }

    // Friendly round bear head with hand-painted happy curved eyes
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.72, 0.01);
    bodyGroup.add(headGroup);

    const bearFaceTex = this.createBearFaceTexture();
    const matBearHead = new THREE.MeshPhysicalMaterial({
      map: bearFaceTex,
      roughness: 0.44,
      clearcoat: 0.24,
      clearcoatRoughness: 0.34,
    });
    const headMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.27, 28, 22),
      matBearHead
    );
    headMesh.scale.set(1.08, 0.96, 0.98);
    headMesh.rotation.y = -Math.PI / 2;
    headMesh.castShadow = true;
    headGroup.add(headMesh);

    // Plump tan muzzle snout + glossy dark nose
    const muzzle = new THREE.Mesh(
      new THREE.SphereGeometry(0.115, 16, 14),
      matTanPatch
    );
    muzzle.scale.set(1.18, 0.9, 0.78);
    muzzle.position.set(0, -0.045, 0.23);
    headGroup.add(muzzle);

    const nose = new THREE.Mesh(
      new THREE.SphereGeometry(0.044, 12, 10),
      matDarkNose
    );
    nose.scale.set(1.25, 0.85, 0.78);
    nose.position.set(0, -0.005, 0.312);
    headGroup.add(nose);

    // Twin rounded teddy ears
    for (const side of [-1, 1] as const) {
      const ear = new THREE.Mesh(
        new THREE.SphereGeometry(0.088, 14, 12),
        matBearBrown
      );
      ear.scale.set(1, 1, 0.58);
      ear.position.set(side * 0.23, 0.21, -0.02);
      ear.castShadow = true;
      headGroup.add(ear);

      const innerEar = new THREE.Mesh(
        new THREE.SphereGeometry(0.052, 12, 10),
        matTanPatch
      );
      innerEar.scale.set(1, 1, 0.45);
      innerEar.position.set(side * 0.23, 0.21, 0.02);
      headGroup.add(innerEar);
    }

    // Fluffy Red-and-White Santa Hat tilted playfully to one side!
    const hatGroup = new THREE.Group();
    hatGroup.position.set(0.03, 0.22, 0.0);
    hatGroup.rotation.z = -0.18;

    // Plush white fur brim ring (torus + miniature fluff puffs)
    const furBrim = new THREE.Mesh(
      new THREE.TorusGeometry(0.195, 0.058, 10, 22),
      matSantaFur
    );
    furBrim.rotation.x = Math.PI / 2;
    furBrim.castShadow = true;
    hatGroup.add(furBrim);

    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.058, 8, 8), matSantaFur);
      puff.position.set(Math.cos(a) * 0.195, (i % 2) * 0.014, Math.sin(a) * 0.195);
      hatGroup.add(puff);
    }

    // Curved flopped Santa hat body using variable-radius smooth sweep
    const hatCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.02, 0),
      new THREE.Vector3(0.03, 0.16, -0.01),
      new THREE.Vector3(0.16, 0.23, -0.02),
      new THREE.Vector3(0.28, 0.13, -0.01),
    ]);
    const hatGeo = this.createVariableTubeGeometry(
      hatCurve,
      (t) => THREE.MathUtils.lerp(0.19, 0.032, Math.pow(t, 0.85)),
      20,
      16
    );
    const hatBody = new THREE.Mesh(hatGeo, matSantaRed);
    hatBody.castShadow = true;
    hatGroup.add(hatBody);

    // Big fluffy white pom-pom at hat tip
    const pomPom = new THREE.Mesh(new THREE.SphereGeometry(0.072, 14, 12), matSantaFur);
    pomPom.position.set(0.295, 0.11, -0.01);
    pomPom.castShadow = true;
    hatGroup.add(pomPom);

    headGroup.add(hatGroup);

    const indicatorBaseY = 1.66;
    const { sprite, material } = this.createIndicatorSprite(indicatorBaseY);
    root.add(sprite);

    return {
      def,
      root,
      bodyBounceGroup: bodyGroup,
      headGroup,
      indicatorSprite: sprite,
      indicatorMat: material,
      indicatorBaseY,
      questDone: false,
      indicatorAlpha: 0.9,
      celebrateTimer: 0,
      idleSeed,
      giftProp,
    };
  }

  private createBearGiftBox(): THREE.Group {
    const gift = new THREE.Group();
    const boxMat = new THREE.MeshPhysicalMaterial({
      color: 0xc91e2c,
      roughness: 0.14,
      metalness: 0.08,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
    });
    const ribbonMat = new THREE.MeshStandardMaterial({
      color: 0xf2c45a,
      roughness: 0.22,
      metalness: 0.82,
    });

    const box = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.31, 0.25), boxMat);
    box.castShadow = true;
    gift.add(box);

    const ribbonV = new THREE.Mesh(
      new THREE.BoxGeometry(0.068, 0.326, 0.268),
      ribbonMat
    );
    const ribbonH = new THREE.Mesh(
      new THREE.BoxGeometry(0.326, 0.068, 0.268),
      ribbonMat
    );
    gift.add(ribbonV, ribbonH);

    // Gleaming sculpted golden bow loops on top
    for (const side of [-1, 1] as const) {
      const loop = new THREE.Mesh(
        new THREE.TorusGeometry(0.056, 0.02, 8, 14),
        ribbonMat
      );
      loop.position.set(side * 0.056, 0.19, 0);
      loop.rotation.z = side * -0.45;
      gift.add(loop);
    }
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), ribbonMat);
    knot.position.set(0, 0.175, 0);
    gift.add(knot);

    return gift;
  }

  // =========================================================================
  // 4. GROVE SCOUT SQUIRREL (星环小松鼠) — Cinnamon-orange vinyl toy, oversized
  //    curled fluffy tail, glossy bright eyes, emerald-green neck scarf!
  // =========================================================================
  private buildGroveSquirrel(
    def: NpcDefinition,
    root: THREE.Group,
    bodyGroup: THREE.Group,
    idleSeed: number
  ): NpcRig {
    const matCinnamon = new THREE.MeshPhysicalMaterial({
      color: 0xc96b2c,
      roughness: 0.46,
      metalness: 0.02,
      clearcoat: 0.24,
      clearcoatRoughness: 0.34,
    });
    const matCream = new THREE.MeshPhysicalMaterial({
      color: 0xecc490,
      roughness: 0.52,
      clearcoat: 0.16,
    });
    const matEmeraldScarf = new THREE.MeshStandardMaterial({
      map: this.sharedGreenKnitTex,
      roughness: 0.84,
      metalness: 0.0,
    });
    const matNose = new THREE.MeshPhysicalMaterial({
      color: 0x3b2216,
      roughness: 0.2,
      clearcoat: 0.75,
    });

    // Cute compact feet resting cleanly at y = 0
    for (const side of [-1, 1] as const) {
      const foot = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.052, 0.075, 6, 10),
        matCinnamon
      );
      foot.rotation.x = Math.PI / 2;
      foot.position.set(side * 0.095, 0.052, 0.055);
      foot.castShadow = true;
      bodyGroup.add(foot);
    }

    // Plump compact pear torso + cream belly
    const torso = new THREE.Mesh(
      new THREE.SphereGeometry(0.185, 22, 18),
      matCinnamon
    );
    torso.scale.set(0.98, 1.08, 0.94);
    torso.position.set(0, 0.24, 0);
    torso.castShadow = true;
    torso.receiveShadow = true;
    bodyGroup.add(torso);

    const belly = new THREE.Mesh(
      new THREE.SphereGeometry(0.135, 16, 12),
      matCream
    );
    belly.scale.set(0.86, 1.0, 0.58);
    belly.position.set(0, 0.22, 0.12);
    bodyGroup.add(belly);

    // Cute little paws tucked at chest
    const leftArm = new THREE.Group();
    leftArm.position.set(0.145, 0.29, 0.08);
    const lPaw = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.042, 0.085, 6, 10),
      matCinnamon
    );
    lPaw.rotation.z = 0.55;
    lPaw.rotation.x = 0.45;
    leftArm.add(lPaw);
    bodyGroup.add(leftArm);

    const rightArm = new THREE.Group();
    rightArm.position.set(-0.145, 0.29, 0.08);
    const rPaw = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.042, 0.085, 6, 10),
      matCinnamon
    );
    rPaw.rotation.z = -0.55;
    rPaw.rotation.x = 0.45;
    rightArm.add(rPaw);
    bodyGroup.add(rightArm);

    // Cozy emerald-green neck scarf + hanging front tab
    const scarf = new THREE.Mesh(
      new THREE.TorusGeometry(0.155, 0.048, 10, 22),
      matEmeraldScarf
    );
    scarf.rotation.x = Math.PI / 2;
    scarf.position.set(0, 0.37, 0.01);
    scarf.castShadow = true;
    bodyGroup.add(scarf);

    const scarfTab = new THREE.Mesh(
      new THREE.BoxGeometry(0.088, 0.15, 0.046),
      matEmeraldScarf
    );
    scarfTab.position.set(-0.045, 0.27, 0.155);
    scarfTab.rotation.z = -0.14;
    scarfTab.castShadow = true;
    bodyGroup.add(scarfTab);

    // Chubby-cheeked squirrel head with bright glossy eyes & bucktooth smile
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.54, 0.02);
    bodyGroup.add(headGroup);

    const squirrelFaceTex = this.createSquirrelFaceTexture();
    const matSquirrelHead = new THREE.MeshPhysicalMaterial({
      map: squirrelFaceTex,
      roughness: 0.42,
      clearcoat: 0.28,
      clearcoatRoughness: 0.3,
    });
    const headMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.215, 28, 22),
      matSquirrelHead
    );
    headMesh.scale.set(1.1, 0.94, 0.96);
    headMesh.rotation.y = -Math.PI / 2;
    headMesh.castShadow = true;
    headGroup.add(headMesh);

    // Cute tiny dark nose button
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 8), matNose);
    nose.scale.set(1.2, 0.85, 0.85);
    nose.position.set(0, -0.025, 0.215);
    headGroup.add(nose);

    // Perky pointed-rounded squirrel ears
    for (const side of [-1, 1] as const) {
      const ear = new THREE.Mesh(
        new THREE.ConeGeometry(0.068, 0.165, 12),
        matCinnamon
      );
      ear.scale.set(1.0, 1.0, 0.56);
      ear.position.set(side * 0.145, 0.2, -0.01);
      ear.rotation.z = side * -0.18;
      ear.castShadow = true;
      headGroup.add(ear);

      const innerEar = new THREE.Mesh(
        new THREE.ConeGeometry(0.042, 0.11, 10),
        matCream
      );
      innerEar.scale.set(1.0, 1.0, 0.44);
      innerEar.position.set(side * 0.145, 0.195, 0.02);
      innerEar.rotation.z = side * -0.18;
      headGroup.add(innerEar);
    }

    // Iconic oversized curled fluffy squirrel tail!
    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0.16, -0.13);
    bodyGroup.add(tailPivot);

    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.0, 0.0),
      new THREE.Vector3(0, 0.12, -0.19),
      new THREE.Vector3(0.02, 0.38, -0.26),
      new THREE.Vector3(0.04, 0.62, -0.14),
      new THREE.Vector3(0.03, 0.56, 0.01),
      new THREE.Vector3(0.02, 0.44, -0.06),
    ]);
    const tailGeo = this.createVariableTubeGeometry(
      tailCurve,
      (t) => {
        // Plump lush swell through middle of tail, curling softly at the tip
        const swell = Math.sin(Math.pow(t, 0.72) * Math.PI);
        return 0.062 + swell * 0.135;
      },
      30,
      16
    );
    const tailMesh = new THREE.Mesh(tailGeo, matCinnamon);
    tailMesh.castShadow = true;
    tailPivot.add(tailMesh);

    // Cream fluffy inner swirl accent hugging the curled tip
    const tailTipAccent = new THREE.Mesh(
      new THREE.SphereGeometry(0.088, 12, 10),
      matCream
    );
    tailTipAccent.position.set(0.02, 0.49, -0.04);
    tailTipAccent.scale.set(0.85, 0.95, 0.85);
    tailPivot.add(tailTipAccent);

    const indicatorBaseY = 1.24;
    const { sprite, material } = this.createIndicatorSprite(indicatorBaseY);
    root.add(sprite);

    return {
      def,
      root,
      bodyBounceGroup: bodyGroup,
      headGroup,
      indicatorSprite: sprite,
      indicatorMat: material,
      indicatorBaseY,
      questDone: false,
      indicatorAlpha: 0.9,
      celebrateTimer: 0,
      idleSeed,
      leftArm,
      rightArm,
      tailPivot,
    };
  }

  // =========================================================================
  // Smooth variable-radius curved mesh sweep (for Squirrel Tail & Santa Hat)
  // =========================================================================
  private createVariableTubeGeometry(
    curve: THREE.CatmullRomCurve3,
    radiusFn: (t: number) => number,
    tubularSegments: number,
    radialSegments: number
  ): THREE.BufferGeometry {
    const frames = curve.computeFrenetFrames(tubularSegments, false);
    const positions: number[] = [];
    const normals: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    const p = new THREE.Vector3();
    const normal = new THREE.Vector3();
    const vertex = new THREE.Vector3();

    for (let i = 0; i <= tubularSegments; i++) {
      const u = i / tubularSegments;
      curve.getPointAt(u, p);
      const r = radiusFn(u);
      const N = frames.normals[i];
      const B = frames.binormals[i];

      for (let j = 0; j <= radialSegments; j++) {
        const v = (j / radialSegments) * Math.PI * 2;
        const sinV = Math.sin(v);
        const cosV = -Math.cos(v);

        normal.set(
          cosV * N.x + sinV * B.x,
          cosV * N.y + sinV * B.y,
          cosV * N.z + sinV * B.z
        );
        normal.normalize();

        vertex.set(p.x + r * normal.x, p.y + r * normal.y, p.z + r * normal.z);
        positions.push(vertex.x, vertex.y, vertex.z);
        normals.push(normal.x, normal.y, normal.z);
        uvs.push(u, j / radialSegments);
      }
    }

    // Close front & back end caps softly
    const stride = radialSegments + 1;
    for (let i = 0; i < tubularSegments; i++) {
      for (let j = 0; j < radialSegments; j++) {
        const a = i * stride + j;
        const b = (i + 1) * stride + j;
        const c = (i + 1) * stride + (j + 1);
        const d = i * stride + (j + 1);
        indices.push(a, b, d, b, c, d);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setIndex(indices);
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.computeVertexNormals();
    return geo;
  }

  // =========================================================================
  // Procedural Hand-Painted CanvasTextures (Zero emojis, vinyl-toy clarity)
  // =========================================================================
  private createOwlBodyTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d')!;

    // Warm carved honey-caramel wood base
    ctx.fillStyle = '#b97b3e';
    ctx.fillRect(0, 0, 512, 512);

    // Subtle carved woodgrain vertical striations
    ctx.strokeStyle = 'rgba(104, 58, 22, 0.18)';
    ctx.lineWidth = 3;
    for (let x = 0; x < 512; x += 12) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.quadraticCurveTo(x + Math.sin(x * 0.1) * 5, 256, x, 512);
      ctx.stroke();
    }

    // Cream oval belly centered on front (+Z = u=0.5 -> x=256), equirectangular-compensated
    ctx.save();
    ctx.translate(256, 286);
    ctx.scale(0.55, 1.0);
    const grad = ctx.createRadialGradient(0, -10, 16, 0, 0, 132);
    grad.addColorStop(0, '#f6deb0');
    grad.addColorStop(0.84, '#e8c488');
    grad.addColorStop(1, '#c98e4e');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(0, 0, 118, 132, 0, 0, Math.PI * 2);
    ctx.fill();

    // Scalloped carved wood belly feathers
    ctx.strokeStyle = '#99602b';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    const rows = [
      { y: -52, xs: [-38, 38] },
      { y: 0, xs: [-66, 0, 66] },
      { y: 52, xs: [-38, 38] },
    ];
    for (const row of rows) {
      for (const fx of row.xs) {
        ctx.beginPath();
        ctx.arc(fx, row.y, 26, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.stroke();
      }
    }
    ctx.restore();

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private createOwlFaceTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d')!;

    ctx.fillStyle = '#b97b3e';
    ctx.fillRect(0, 0, 512, 512);

    // Draw face features in aspect-compensated space (scaleX=0.5 cancels equirectangular 2:1 stretch!)
    ctx.save();
    ctx.translate(256, 256);
    ctx.scale(0.52, 1.0);

    // Twin pale-cream circular owl facial discs kissing gently at center
    for (const cx of [-64, 64]) {
      ctx.fillStyle = '#f5dfb2';
      ctx.beginPath();
      ctx.arc(cx, 0, 74, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#8b5424';
      ctx.lineWidth = 7;
      ctx.stroke();
    }

    // Hand-painted smiling curved happy eyes (^ ^)
    ctx.strokeStyle = '#2d1a0f';
    ctx.lineWidth = 13;
    ctx.lineCap = 'round';
    for (const ex of [-64, 64]) {
      ctx.beginPath();
      ctx.arc(ex, 8, 28, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }

    // Subtle rosy blush on lower cheeks
    for (const bx of [-98, 98]) {
      const blush = ctx.createRadialGradient(bx, 48, 3, bx, 48, 28);
      blush.addColorStop(0, 'rgba(235, 130, 110, 0.48)');
      blush.addColorStop(1, 'rgba(235, 130, 110, 0)');
      ctx.fillStyle = blush;
      ctx.beginPath();
      ctx.arc(bx, 48, 28, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private createBunnyFaceTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d')!;

    // Soft dove-grey vinyl base
    ctx.fillStyle = '#9ea3ad';
    ctx.fillRect(0, 0, 512, 512);

    ctx.save();
    ctx.translate(256, 256);
    ctx.scale(0.52, 1.0);

    // Left eye (viewer's left): glossy dark oval with crisp white highlight
    ctx.fillStyle = '#241c1d';
    ctx.beginPath();
    ctx.ellipse(-72, 2, 20, 30, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(-78, -9, 7, 9.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Right eye (viewer's right): adorable happy winking arc!
    ctx.strokeStyle = '#241c1d';
    ctx.lineWidth = 12;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(72, 12, 25, Math.PI * 1.14, Math.PI * 1.86);
    ctx.stroke();

    // Airbrushed rosy pink cheeks
    for (const bx of [-106, 106]) {
      const blush = ctx.createRadialGradient(bx, 44, 3, bx, 44, 30);
      blush.addColorStop(0, 'rgba(244, 143, 166, 0.68)');
      blush.addColorStop(1, 'rgba(244, 143, 166, 0)');
      ctx.fillStyle = blush;
      ctx.beginPath();
      ctx.arc(bx, 44, 30, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private createBearFaceTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d')!;

    ctx.fillStyle = '#8b512a';
    ctx.fillRect(0, 0, 512, 512);

    ctx.save();
    ctx.translate(256, 256);
    ctx.scale(0.52, 1.0);

    // Warm happy smiling curved eyes (^ ^) matching the character sheet
    ctx.strokeStyle = '#23130b';
    ctx.lineWidth = 13;
    ctx.lineCap = 'round';
    for (const ex of [-74, 74]) {
      ctx.beginPath();
      ctx.arc(ex, -8, 24, Math.PI * 1.14, Math.PI * 1.86);
      ctx.stroke();
    }

    // Soft warm coral-peach cheek glow
    for (const bx of [-108, 108]) {
      const blush = ctx.createRadialGradient(bx, 28, 3, bx, 28, 30);
      blush.addColorStop(0, 'rgba(235, 124, 96, 0.48)');
      blush.addColorStop(1, 'rgba(235, 124, 96, 0)');
      ctx.fillStyle = blush;
      ctx.beginPath();
      ctx.arc(bx, 28, 30, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private createSquirrelFaceTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d')!;

    // Warm autumn cinnamon base
    ctx.fillStyle = '#c96b2c';
    ctx.fillRect(0, 0, 512, 512);

    ctx.save();
    ctx.translate(256, 256);
    ctx.scale(0.52, 1.0);

    // Cream two-tone lower cheeks & facial mask (matching character sheet!)
    ctx.fillStyle = '#f0c994';
    ctx.beginPath();
    ctx.ellipse(0, 62, 134, 68, 0, 0, Math.PI * 2);
    ctx.fill();
    for (const cx of [-68, 68]) {
      ctx.beginPath();
      ctx.ellipse(cx, 20, 66, 66, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Bright glossy vinyl eyes with crisp catchlights
    for (const ex of [-68, 68]) {
      ctx.fillStyle = '#1f120b';
      ctx.beginPath();
      ctx.ellipse(ex, 8, 22, 31, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(ex - 6, -4, 7.5, 10, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Sweet squirrel smile + adorable tiny white bucktooth
    ctx.strokeStyle = '#4a2614';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(-18, 44, 18, 0.1 * Math.PI, 0.88 * Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(18, 44, 18, 0.12 * Math.PI, 0.9 * Math.PI);
    ctx.stroke();

    ctx.fillStyle = '#fffdf8';
    ctx.beginPath();
    ctx.roundRect(-10, 56, 20, 18, 5);
    ctx.fill();

    // Rosy peach cheeks
    for (const bx of [-106, 106]) {
      const blush = ctx.createRadialGradient(bx, 44, 3, bx, 44, 28);
      blush.addColorStop(0, 'rgba(238, 124, 96, 0.58)');
      blush.addColorStop(1, 'rgba(238, 124, 96, 0)');
      ctx.fillStyle = blush;
      ctx.beginPath();
      ctx.arc(bx, 44, 28, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private createKnitScarfTexture(mainHex: string, grooveHex: string): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d')!;

    ctx.fillStyle = mainHex;
    ctx.fillRect(0, 0, 128, 128);

    ctx.strokeStyle = grooveHex;
    ctx.lineWidth = 4;
    for (let x = 0; x < 128; x += 12) {
      for (let y = 0; y < 128; y += 16) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 6, y + 8);
        ctx.lineTo(x, y + 16);
        ctx.stroke();
      }
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 1);
    return tex;
  }

  private createPolkaDotBowTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d')!;

    ctx.fillStyle = '#c42235';
    ctx.fillRect(0, 0, 128, 128);

    ctx.fillStyle = '#fff8ee';
    for (let y = 14; y < 128; y += 28) {
      const offset = Math.floor(y / 28) % 2 === 0 ? 0 : 14;
      for (let x = 14 + offset; x < 128; x += 28) {
        ctx.beginPath();
        ctx.arc(x, y, 5.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  private createSpeechBubbleTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d')!;

    ctx.clearRect(0, 0, 256, 256);

    // Soft warm golden glow behind bubble
    const halo = ctx.createRadialGradient(128, 118, 22, 128, 118, 112);
    halo.addColorStop(0, 'rgba(255, 226, 130, 0.55)');
    halo.addColorStop(0.65, 'rgba(255, 198, 78, 0.16)');
    halo.addColorStop(1, 'rgba(255, 198, 78, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, 256, 256);

    // Plump Nintendo Switch-style golden pill bubble with pointer tail
    const fillGrad = ctx.createLinearGradient(128, 42, 128, 194);
    fillGrad.addColorStop(0, '#fff0b2');
    fillGrad.addColorStop(0.45, '#fbd068');
    fillGrad.addColorStop(1, '#e89e33');

    ctx.save();
    ctx.fillStyle = fillGrad;
    ctx.strokeStyle = '#824b18';
    ctx.lineWidth = 7;
    ctx.lineJoin = 'round';

    ctx.beginPath();
    ctx.moveTo(76, 54);
    ctx.lineTo(180, 54);
    ctx.quadraticCurveTo(228, 54, 228, 112);
    ctx.quadraticCurveTo(228, 170, 180, 170);
    ctx.lineTo(150, 170);
    ctx.quadraticCurveTo(136, 194, 128, 206);
    ctx.quadraticCurveTo(120, 194, 106, 170);
    ctx.lineTo(76, 170);
    ctx.quadraticCurveTo(28, 170, 28, 112);
    ctx.quadraticCurveTo(28, 54, 76, 54);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Subtle creamy top gloss arc
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.beginPath();
    ctx.roundRect(54, 65, 148, 22, 11);
    ctx.fill();

    // Crisp warm-espresso "..." dots (zero system emojis!)
    ctx.fillStyle = '#5e3112';
    for (const dx of [88, 128, 168]) {
      ctx.beginPath();
      ctx.arc(dx, 114, 13.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private wrapAngle(angle: number): number {
    let a = angle;
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }
}
