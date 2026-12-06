import * as THREE from 'three';
import {
  BOX_OBSTACLES,
  CIRCLE_OBSTACLES,
  LANDMARKS,
  TRAIN_TRACK_WAYPOINTS,
} from '../config/worldLayout';

interface SteamPuff {
  mesh: THREE.Mesh;
  active: boolean;
  age: number;
  maxAge: number;
  velocity: THREE.Vector3;
  startScale: number;
  peakScale: number;
  rotSpeed: THREE.Vector3;
}

interface TwinkleBauble {
  material: THREE.MeshStandardMaterial;
  phase: number;
  baseIntensity: number;
}

const WORLD_UP = new THREE.Vector3(0, 1, 0);
const RAIL_HALF_GAUGE = 0.27;
const BASE_TRAIN_SPEED = 2.35; // world units / sec
const STEAM_POOL_SIZE = 38;

/**
 * Elevated brass-gold railway viaduct loop & 3-car glossy crimson-and-brass
 * miniature Christmas Sky-Train with clay-style steam puffs and scenic chase camera.
 */
export class SkyTrain {
  public readonly group = new THREE.Group();
  public readonly trainHitTargets: THREE.Object3D[] = [];

  private readonly curve: THREE.CatmullRomCurve3;
  private readonly trackLength: number;

  private readonly locomotiveGroup = new THREE.Group();
  private readonly pineCarGroup = new THREE.Group();
  private readonly giftCarGroup = new THREE.Group();
  private readonly chimneyAnchor = new THREE.Object3D();

  private readonly rotatingWheels: THREE.Object3D[] = [];
  private readonly sideRods: { mesh: THREE.Object3D; baseY: number; baseZ: number; side: number }[] = [];
  private readonly twinkleBaubles: TwinkleBauble[] = [];
  private readonly steamPuffs: SteamPuff[] = [];
  private steamCursor = 0;

  private progress = 0.14; // Start prominently on the scenic South-West / South front span
  private wheelPhase = 0;
  private boostTimer = 0;
  private whistleBounce = 0;
  private steamEmitCooldown = 0;

  private readonly smoothedCamPos = new THREE.Vector3();
  private readonly smoothedCamLookAt = new THREE.Vector3();
  private cameraPoseInitialized = false;

  // Reusable scratch vectors to guarantee zero per-frame allocations
  private readonly tmpFront = new THREE.Vector3();
  private readonly tmpRear = new THREE.Vector3();
  private readonly tmpMid = new THREE.Vector3();
  private readonly tmpForward = new THREE.Vector3();
  private readonly tmpRight = new THREE.Vector3();
  private readonly tmpUp = new THREE.Vector3();
  private readonly tmpMat4 = new THREE.Matrix4();
  private readonly tmpChimneyPos = new THREE.Vector3();
  private readonly tmpCamTargetPos = new THREE.Vector3();
  private readonly tmpCamTargetLook = new THREE.Vector3();
  private readonly tmpCenterFocus = new THREE.Vector3(0, 3.45, 0);

  // Shared self-contained materials (Nintendo Link's Awakening x Pixar vinyl-toy contrast)
  private readonly matCrimsonLacquer: THREE.MeshPhysicalMaterial;
  private readonly matDeepCrimson: THREE.MeshPhysicalMaterial;
  private readonly matBrushedBrass: THREE.MeshStandardMaterial;
  private readonly matDarkIron: THREE.MeshStandardMaterial;
  private readonly matWarmStone: THREE.MeshStandardMaterial;
  private readonly matSleeperWood: THREE.MeshStandardMaterial;
  private readonly matFrostSnow: THREE.MeshStandardMaterial;
  private readonly matCabGlow: THREE.MeshStandardMaterial;
  private readonly matPineGreen: THREE.MeshStandardMaterial;
  private readonly matSteamClay: THREE.MeshStandardMaterial;

  constructor() {
    this.group.name = 'SkyTrainSystem';

    const waypoints = TRAIN_TRACK_WAYPOINTS.map(([x, y, z]) => new THREE.Vector3(x, y, z));
    this.curve = new THREE.CatmullRomCurve3(waypoints, true, 'catmullrom', 0.5);
    this.trackLength = this.curve.getLength();

    this.matCrimsonLacquer = new THREE.MeshPhysicalMaterial({
      color: 0xc81e2c,
      roughness: 0.14,
      metalness: 0.08,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
    });

    this.matDeepCrimson = new THREE.MeshPhysicalMaterial({
      color: 0x991622,
      roughness: 0.2,
      metalness: 0.1,
      clearcoat: 0.85,
      clearcoatRoughness: 0.14,
    });

    this.matBrushedBrass = new THREE.MeshStandardMaterial({
      color: 0xe6b655,
      metalness: 0.86,
      roughness: 0.24,
    });

    this.matDarkIron = new THREE.MeshStandardMaterial({
      color: 0x2b2024,
      metalness: 0.55,
      roughness: 0.44,
    });

    this.matWarmStone = new THREE.MeshStandardMaterial({
      color: 0xb99d7c,
      roughness: 0.84,
      metalness: 0.04,
      map: this.createWarmStoneTexture(),
    });

    this.matSleeperWood = new THREE.MeshStandardMaterial({
      color: 0x6f472b,
      roughness: 0.74,
      metalness: 0.1,
    });

    this.matFrostSnow = new THREE.MeshStandardMaterial({
      color: 0xf4f7fc,
      roughness: 0.9,
      metalness: 0.0,
    });

    this.matCabGlow = new THREE.MeshStandardMaterial({
      color: 0xfff0c2,
      emissive: 0xffb84d,
      emissiveIntensity: 2.1,
      roughness: 0.2,
      metalness: 0.0,
    });

    this.matPineGreen = new THREE.MeshStandardMaterial({
      color: 0x1f6c3a,
      roughness: 0.72,
      metalness: 0.02,
    });

    this.matSteamClay = new THREE.MeshStandardMaterial({
      color: 0xf7f9fd,
      roughness: 0.92,
      metalness: 0.0,
      emissive: 0xcfdff5,
      emissiveIntensity: 0.16,
    });

    this.buildViaductTrack();
    this.buildLocomotive();
    this.buildPineTreeCar();
    this.buildGiftWagonCar();
    this.buildSteamPool();

    this.group.add(this.locomotiveGroup);
    this.group.add(this.pineCarGroup);
    this.group.add(this.giftCarGroup);

    // Position cars immediately so initial frame & camera queries are exact
    this.positionAllCars(0);
    this.computeRawTrainCameraPose(this.smoothedCamPos, this.smoothedCamLookAt);
    this.cameraPoseInitialized = true;
  }

  public triggerWhistleBoost(): THREE.Vector3 {
    this.boostTimer = 2.6;
    this.whistleBounce = 1.0;

    // Emit an instant cheerful cluster of plump clay steam clouds
    this.locomotiveGroup.updateWorldMatrix(true, false);
    this.chimneyAnchor.getWorldPosition(this.tmpChimneyPos);

    for (let i = 0; i < 7; i++) {
      this.spawnSteamPuff(this.tmpChimneyPos, 1.15 + i * 0.12, true);
    }

    return this.getLocomotivePosition(new THREE.Vector3());
  }

  public getLocomotivePosition(out: THREE.Vector3): THREE.Vector3 {
    this.locomotiveGroup.updateWorldMatrix(true, false);
    return out.setFromMatrixPosition(this.locomotiveGroup.matrixWorld);
  }

  public getTrainCameraPose(outPos: THREE.Vector3, outLookAt: THREE.Vector3): void {
    if (!this.cameraPoseInitialized) {
      this.computeRawTrainCameraPose(this.smoothedCamPos, this.smoothedCamLookAt);
      this.cameraPoseInitialized = true;
    }
    outPos.copy(this.smoothedCamPos);
    outLookAt.copy(this.smoothedCamLookAt);
  }

  public update(elapsed: number, dt: number): void {
    const safeDt = Math.min(0.05, Math.max(0.0001, dt));

    // Speed boost easing when clicked/whistled
    if (this.boostTimer > 0) {
      this.boostTimer = Math.max(0, this.boostTimer - safeDt);
    }
    if (this.whistleBounce > 0) {
      this.whistleBounce = Math.max(0, this.whistleBounce - safeDt * 1.45);
    }

    const boostRatio = this.boostTimer / 2.6;
    const speedMultiplier = 1.0 + Math.sin(boostRatio * Math.PI) * 0.85;
    const speed = BASE_TRAIN_SPEED * speedMultiplier;
    const distDelta = speed * safeDt;

    this.progress = (this.progress + distDelta / this.trackLength) % 1;
    this.wheelPhase += distDelta / 0.18;

    this.positionAllCars(elapsed);
    this.animateWheelsAndBaubles(elapsed);
    this.updateSteam(safeDt, speedMultiplier);

    // Smoothly track scenic elevated train-ride camera pose
    this.computeRawTrainCameraPose(this.tmpCamTargetPos, this.tmpCamTargetLook);
    const camAlpha = 1 - Math.exp(-safeDt * 4.8);
    this.smoothedCamPos.lerp(this.tmpCamTargetPos, camAlpha);
    this.smoothedCamLookAt.lerp(this.tmpCamTargetLook, camAlpha);
  }

  private buildViaductTrack(): void {
    const trackGroup = new THREE.Group();
    trackGroup.name = 'ViaductTrack';

    // 1. Twin brushed-brass rails + twin brass fascia deck beams
    const railSamples = 128;
    const innerRailPts: THREE.Vector3[] = [];
    const outerRailPts: THREE.Vector3[] = [];
    const innerBeamPts: THREE.Vector3[] = [];
    const outerBeamPts: THREE.Vector3[] = [];
    const centerDeckPts: THREE.Vector3[] = [];

    const samplePt = new THREE.Vector3();
    const sampleTan = new THREE.Vector3();
    const outward = new THREE.Vector3();

    for (let i = 0; i < railSamples; i++) {
      const u = i / railSamples;
      this.curve.getPointAt(u, samplePt);
      this.curve.getTangentAt(u, sampleTan).normalize();
      outward.crossVectors(sampleTan, WORLD_UP).normalize();

      innerRailPts.push(samplePt.clone().addScaledVector(outward, -RAIL_HALF_GAUGE));
      outerRailPts.push(samplePt.clone().addScaledVector(outward, RAIL_HALF_GAUGE));

      innerBeamPts.push(
        samplePt
          .clone()
          .addScaledVector(outward, -(RAIL_HALF_GAUGE + 0.085))
          .add(new THREE.Vector3(0, -0.145, 0))
      );
      outerBeamPts.push(
        samplePt
          .clone()
          .addScaledVector(outward, RAIL_HALF_GAUGE + 0.085)
          .add(new THREE.Vector3(0, -0.145, 0))
      );
      centerDeckPts.push(samplePt.clone().add(new THREE.Vector3(0, -0.155, 0)));
    }

    const innerRailCurve = new THREE.CatmullRomCurve3(innerRailPts, true);
    const outerRailCurve = new THREE.CatmullRomCurve3(outerRailPts, true);
    const innerBeamCurve = new THREE.CatmullRomCurve3(innerBeamPts, true);
    const outerBeamCurve = new THREE.CatmullRomCurve3(outerBeamPts, true);
    const centerDeckCurve = new THREE.CatmullRomCurve3(centerDeckPts, true);

    const innerRailMesh = new THREE.Mesh(
      new THREE.TubeGeometry(innerRailCurve, 210, 0.044, 8, true),
      this.matBrushedBrass
    );
    const outerRailMesh = new THREE.Mesh(
      new THREE.TubeGeometry(outerRailCurve, 210, 0.044, 8, true),
      this.matBrushedBrass
    );
    innerRailMesh.castShadow = true;
    outerRailMesh.castShadow = true;
    innerRailMesh.receiveShadow = true;
    outerRailMesh.receiveShadow = true;
    trackGroup.add(innerRailMesh, outerRailMesh);

    // Brushed-brass guard/girder rails along the viaduct edge
    const innerBeamMesh = new THREE.Mesh(
      new THREE.TubeGeometry(innerBeamCurve, 180, 0.042, 6, true),
      this.matBrushedBrass
    );
    const outerBeamMesh = new THREE.Mesh(
      new THREE.TubeGeometry(outerBeamCurve, 180, 0.042, 6, true),
      this.matBrushedBrass
    );
    innerBeamMesh.castShadow = true;
    outerBeamMesh.castShadow = true;
    trackGroup.add(innerBeamMesh, outerBeamMesh);

    // Subtle warm-stone viaduct spine underneath the sleepers
    const spineMesh = new THREE.Mesh(
      new THREE.TubeGeometry(centerDeckCurve, 160, 0.085, 6, true),
      this.matWarmStone
    );
    spineMesh.scale.set(1, 0.9, 1);
    spineMesh.castShadow = true;
    spineMesh.receiveShadow = true;
    trackGroup.add(spineMesh);

    // 2. Instanced cross-tie sleepers along the closed spline
    const sleeperCount = 152;
    const sleeperGeo = new THREE.BoxGeometry(0.78, 0.062, 0.135);
    const sleeperInstanced = new THREE.InstancedMesh(
      sleeperGeo,
      this.matSleeperWood,
      sleeperCount
    );
    sleeperInstanced.castShadow = true;
    sleeperInstanced.receiveShadow = true;

    const basisMat = new THREE.Matrix4();
    const sleeperPos = new THREE.Vector3();
    const trackUp = new THREE.Vector3();

    for (let i = 0; i < sleeperCount; i++) {
      const u = i / sleeperCount;
      this.curve.getPointAt(u, sleeperPos);
      this.curve.getTangentAt(u, sampleTan).normalize();
      outward.crossVectors(sampleTan, WORLD_UP).normalize();
      trackUp.crossVectors(outward, sampleTan).normalize();

      sleeperPos.y -= 0.068;
      basisMat.makeBasis(outward, trackUp, sampleTan);
      basisMat.setPosition(sleeperPos);
      sleeperInstanced.setMatrixAt(i, basisMat);
    }
    sleeperInstanced.instanceMatrix.needsUpdate = true;
    trackGroup.add(sleeperInstanced);

    // 3. ~18 Arched warm-stone & brass viaduct pillars cleanly skipping the West Treehouse Portal
    const candidateSlots = 20;
    const archHaunchGeo = this.createArchHaunchGeometry();
    const archTrimGeo = this.createArchTrimGeometry();

    for (let i = 0; i < candidateSlots; i++) {
      const u = (i + 0.42) / candidateSlots;
      this.curve.getPointAt(u, samplePt);
      this.curve.getTangentAt(u, sampleTan).normalize();

      if (this.isBlockedForPillar(samplePt.x, samplePt.z)) {
        continue;
      }

      const pillar = this.buildViaductPillar(
        samplePt,
        sampleTan,
        archHaunchGeo,
        archTrimGeo
      );
      trackGroup.add(pillar);
    }

    this.group.add(trackGroup);
  }

  private isBlockedForPillar(x: number, z: number): boolean {
    // Keep the West Treehouse Portal doorway & Bunny Terrace completely open
    const portalDx = x - LANDMARKS.trainPortal.x;
    const portalDz = z - LANDMARKS.trainPortal.z;
    if (Math.hypot(portalDx, portalDz) < 3.15) {
      return true;
    }

    // Never collide with circular landmarks (baubles, orbital trees, turret)
    for (const obs of CIRCLE_OBSTACLES) {
      if (Math.hypot(x - obs.x, z - obs.z) < obs.radius + 0.55) {
        return true;
      }
    }

    // Never collide with cottage footprints
    for (const box of BOX_OBSTACLES) {
      const dx = x - box.x;
      const dz = z - box.z;
      const cosR = Math.cos(-box.rotY);
      const sinR = Math.sin(-box.rotY);
      const lx = dx * cosR - dz * sinR;
      const lz = dx * sinR + dz * cosR;
      if (Math.abs(lx) < box.halfW + 0.55 && Math.abs(lz) < box.halfD + 0.55) {
        return true;
      }
    }

    return false;
  }

  private createArchHaunchGeometry(): THREE.ExtrudeGeometry {
    // Graceful curved stone viaduct spandrel bracket extending 1.05m along track tangent
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(1.06, 0);
    shape.lineTo(1.06, -0.09);
    shape.quadraticCurveTo(0.32, -0.14, 0.18, -0.68);
    shape.lineTo(0, -0.68);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.44,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.025,
      bevelSegments: 2,
      curveSegments: 14,
    });
    // Center width across X, orient arch span along +Z
    geo.translate(0, 0, -0.22);
    geo.rotateY(-Math.PI / 2);
    return geo;
  }

  private createArchTrimGeometry(): THREE.TubeGeometry {
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(0, -0.68, 0.19),
      new THREE.Vector3(0, -0.15, 0.34),
      new THREE.Vector3(0, -0.09, 1.04)
    );
    return new THREE.TubeGeometry(curve, 14, 0.028, 6, false);
  }

  private buildViaductPillar(
    trackPt: THREE.Vector3,
    trackTan: THREE.Vector3,
    archHaunchGeo: THREE.ExtrudeGeometry,
    archTrimGeo: THREE.TubeGeometry
  ): THREE.Group {
    const pillar = new THREE.Group();
    pillar.position.set(trackPt.x, 0, trackPt.z);

    const yaw = Math.atan2(trackTan.x, trackTan.z);
    pillar.rotation.y = yaw;

    const topY = trackPt.y - 0.16;

    // Ground stone plinth
    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(0.27, 0.34, 0.24, 12),
      this.matWarmStone
    );
    plinth.position.y = 0.12;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    pillar.add(plinth);

    // Matte frosting snow collar hugging plinth base
    const snowCollar = new THREE.Mesh(
      new THREE.TorusGeometry(0.305, 0.06, 8, 14),
      this.matFrostSnow
    );
    snowCollar.rotation.x = Math.PI / 2;
    snowCollar.position.y = 0.05;
    snowCollar.receiveShadow = true;
    pillar.add(snowCollar);

    // Main warm-stone tapered column
    const shaftHeight = Math.max(1.2, topY - 0.28);
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.19, 0.23, shaftHeight, 12),
      this.matWarmStone
    );
    shaft.position.y = 0.22 + shaftHeight * 0.5;
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    pillar.add(shaft);

    // Brushed-brass decorative bands
    const midBand = new THREE.Mesh(
      new THREE.TorusGeometry(0.215, 0.028, 8, 16),
      this.matBrushedBrass
    );
    midBand.rotation.x = Math.PI / 2;
    midBand.position.y = topY * 0.52;
    pillar.add(midBand);

    const capitalRing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.26, 0.21, 0.12, 12),
      this.matBrushedBrass
    );
    capitalRing.position.y = topY - 0.12;
    capitalRing.castShadow = true;
    pillar.add(capitalRing);

    // Top stone abacus supporting the track sleepers
    const abacus = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.13, 0.46),
      this.matWarmStone
    );
    abacus.position.y = topY - 0.02;
    abacus.castShadow = true;
    abacus.receiveShadow = true;
    pillar.add(abacus);

    // Add sculpted arch haunches on forward (+1) and backward (-1) sides unless reaching into portal
    for (const dir of [1, -1] as const) {
      const tipX = trackPt.x + trackTan.x * dir * 1.05;
      const tipZ = trackPt.z + trackTan.z * dir * 1.05;
      const portalDist = Math.hypot(
        tipX - LANDMARKS.trainPortal.x,
        tipZ - LANDMARKS.trainPortal.z
      );
      if (portalDist < 2.25) continue;

      const arch = new THREE.Mesh(archHaunchGeo, this.matWarmStone);
      arch.position.y = topY;
      if (dir < 0) arch.rotation.y = Math.PI;
      arch.castShadow = true;
      arch.receiveShadow = true;
      pillar.add(arch);

      // Gleaming brass inner arch molding on both inner & outer faces
      for (const sideX of [-0.23, 0.23]) {
        const trim = new THREE.Mesh(archTrimGeo, this.matBrushedBrass);
        trim.position.set(sideX, topY, 0);
        if (dir < 0) trim.rotation.y = Math.PI;
        pillar.add(trim);
      }
    }

    return pillar;
  }

  private buildLocomotive(): void {
    this.locomotiveGroup.name = 'SkyTrainLocomotive';

    // Undercarriage chassis frame
    const chassis = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.14, 1.38),
      this.matDarkIron
    );
    chassis.position.set(0, 0.24, 0.04);
    chassis.castShadow = true;
    this.locomotiveGroup.add(chassis);

    // Glossy red running boards / side skirts
    const skirt = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.08, 1.42),
      this.matCrimsonLacquer
    );
    skirt.position.set(0, 0.33, 0.04);
    skirt.castShadow = true;
    this.locomotiveGroup.add(skirt);

    // Front brass buffer beam & playful miniature cowcatcher
    const bufferBeam = new THREE.Mesh(
      new THREE.BoxGeometry(0.64, 0.13, 0.1),
      this.matCrimsonLacquer
    );
    bufferBeam.position.set(0, 0.26, 0.74);
    bufferBeam.castShadow = true;
    this.locomotiveGroup.add(bufferBeam);

    for (const bx of [-0.21, 0.21]) {
      const buffer = new THREE.Mesh(
        new THREE.CylinderGeometry(0.042, 0.036, 0.09, 10),
        this.matBrushedBrass
      );
      buffer.rotation.x = Math.PI / 2;
      buffer.position.set(bx, 0.26, 0.81);
      this.locomotiveGroup.add(buffer);
    }

    // Sculpted brass cowcatcher wedge
    const cowcatcher = new THREE.Mesh(
      new THREE.ConeGeometry(0.32, 0.34, 4),
      this.matBrushedBrass
    );
    cowcatcher.rotation.x = Math.PI / 2;
    cowcatcher.rotation.z = Math.PI / 4;
    cowcatcher.scale.set(1.0, 1.0, 0.56);
    cowcatcher.position.set(0, 0.16, 0.86);
    cowcatcher.castShadow = true;
    this.locomotiveGroup.add(cowcatcher);

    // Glossy Candy-Red Lacquer cylindrical boiler
    const boiler = new THREE.Mesh(
      new THREE.CylinderGeometry(0.255, 0.255, 0.82, 22),
      this.matCrimsonLacquer
    );
    boiler.rotation.x = Math.PI / 2;
    boiler.position.set(0, 0.6, 0.27);
    boiler.castShadow = true;
    boiler.receiveShadow = true;
    this.locomotiveGroup.add(boiler);

    // Rounded smokebox nose cap + brass bezel
    const noseRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.252, 0.026, 10, 24),
      this.matBrushedBrass
    );
    noseRing.position.set(0, 0.6, 0.68);
    this.locomotiveGroup.add(noseRing);

    const smokeboxFace = new THREE.Mesh(
      new THREE.SphereGeometry(0.252, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
      this.matDarkIron
    );
    smokeboxFace.rotation.x = Math.PI / 2;
    smokeboxFace.scale.set(1, 0.36, 1);
    smokeboxFace.position.set(0, 0.6, 0.67);
    this.locomotiveGroup.add(smokeboxFace);

    const noseBoss = new THREE.Mesh(
      new THREE.SphereGeometry(0.065, 12, 10),
      this.matBrushedBrass
    );
    noseBoss.position.set(0, 0.58, 0.75);
    this.locomotiveGroup.add(noseBoss);

    // 3 Brushed-Brass boiler bands
    for (const bandZ of [0.02, 0.26, 0.5]) {
      const band = new THREE.Mesh(
        new THREE.TorusGeometry(0.26, 0.018, 8, 24),
        this.matBrushedBrass
      );
      band.position.set(0, 0.6, bandZ);
      this.locomotiveGroup.add(band);
    }

    // Brass steam dome & cute twin whistle pipes
    const steamDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.115, 16, 12),
      this.matBrushedBrass
    );
    steamDome.scale.set(1, 1.18, 1);
    steamDome.position.set(0, 0.85, 0.14);
    steamDome.castShadow = true;
    this.locomotiveGroup.add(steamDome);

    const domeCollar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.125, 0.138, 0.06, 16),
      this.matBrushedBrass
    );
    domeCollar.position.set(0, 0.82, 0.14);
    this.locomotiveGroup.add(domeCollar);

    const whistlePipe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.022, 0.14, 10),
      this.matBrushedBrass
    );
    whistlePipe.position.set(0.08, 0.9, -0.02);
    this.locomotiveGroup.add(whistlePipe);

    // Flared Brass & Crimson Chimney Stack
    const chimneyBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085, 0.11, 0.22, 14),
      this.matDeepCrimson
    );
    chimneyBase.position.set(0, 0.9, 0.52);
    chimneyBase.castShadow = true;
    this.locomotiveGroup.add(chimneyBase);

    const chimneyFlare = new THREE.Mesh(
      new THREE.CylinderGeometry(0.145, 0.082, 0.16, 16),
      this.matBrushedBrass
    );
    chimneyFlare.position.set(0, 1.07, 0.52);
    chimneyFlare.castShadow = true;
    this.locomotiveGroup.add(chimneyFlare);

    const chimneyRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.14, 0.024, 10, 18),
      this.matBrushedBrass
    );
    chimneyRim.rotation.x = Math.PI / 2;
    chimneyRim.position.set(0, 1.15, 0.52);
    this.locomotiveGroup.add(chimneyRim);

    // Exact anchor for clay steam puff emissions
    this.chimneyAnchor.position.set(0, 1.2, 0.52);
    this.locomotiveGroup.add(this.chimneyAnchor);

    // Warm Headlamp + Soft Volumetric Beam Cone + PointLight
    const lampHousing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.072, 0.062, 0.11, 14),
      this.matBrushedBrass
    );
    lampHousing.rotation.x = Math.PI / 2;
    lampHousing.position.set(0, 0.77, 0.71);
    this.locomotiveGroup.add(lampHousing);

    const lampLens = new THREE.Mesh(
      new THREE.SphereGeometry(0.064, 12, 10),
      this.matCabGlow
    );
    lampLens.scale.set(1, 1, 0.45);
    lampLens.position.set(0, 0.77, 0.76);
    this.locomotiveGroup.add(lampLens);

    const beamConeMat = new THREE.MeshBasicMaterial({
      color: 0xffdf96,
      transparent: true,
      opacity: 0.08,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const beamCone = new THREE.Mesh(
      new THREE.ConeGeometry(0.42, 1.75, 16, 1, true),
      beamConeMat
    );
    beamCone.rotation.x = -Math.PI / 2;
    beamCone.position.set(0, 0.72, 1.62);
    this.locomotiveGroup.add(beamCone);

    const headlampLight = new THREE.PointLight(0xffcb78, 1.15, 5.0, 2.0);
    headlampLight.position.set(0, 0.76, 1.05);
    this.locomotiveGroup.add(headlampLight);

    // Cozy Engineer Cab with Warm Glowing Windows
    const cabBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.64, 0.74, 0.58),
      this.matCrimsonLacquer
    );
    cabBody.position.set(0, 0.72, -0.37);
    cabBody.castShadow = true;
    cabBody.receiveShadow = true;
    this.locomotiveGroup.add(cabBody);

    // Warm glowing side & front cabin windows with brass frames
    for (const side of [-1, 1] as const) {
      const sideFrame = new THREE.Mesh(
        new THREE.BoxGeometry(0.04, 0.34, 0.34),
        this.matBrushedBrass
      );
      sideFrame.position.set(side * 0.315, 0.8, -0.37);
      this.locomotiveGroup.add(sideFrame);

      const sideGlow = new THREE.Mesh(
        new THREE.BoxGeometry(0.052, 0.27, 0.27),
        this.matCabGlow
      );
      sideGlow.position.set(side * 0.318, 0.8, -0.37);
      this.locomotiveGroup.add(sideGlow);
    }

    const frontWinFrame = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.22, 0.04),
      this.matBrushedBrass
    );
    frontWinFrame.position.set(0, 0.91, -0.075);
    this.locomotiveGroup.add(frontWinFrame);

    const frontWinGlow = new THREE.Mesh(
      new THREE.BoxGeometry(0.35, 0.16, 0.052),
      this.matCabGlow
    );
    frontWinGlow.position.set(0, 0.91, -0.072);
    this.locomotiveGroup.add(frontWinGlow);

    // Gently arched crimson & brass cab roof
    const cabRoof = new THREE.Mesh(
      new THREE.CylinderGeometry(0.46, 0.46, 0.72, 16, 1, false, -0.78, 1.56),
      this.matDeepCrimson
    );
    cabRoof.rotation.x = -Math.PI / 2;
    cabRoof.scale.set(1.06, 1.0, 0.42);
    cabRoof.position.set(0, 0.96, -0.37);
    cabRoof.castShadow = true;
    this.locomotiveGroup.add(cabRoof);

    const roofRim = new THREE.Mesh(
      new THREE.BoxGeometry(0.74, 0.055, 0.72),
      this.matBrushedBrass
    );
    roofRim.position.set(0, 1.09, -0.37);
    roofRim.castShadow = true;
    this.locomotiveGroup.add(roofRim);

    // 6 Rotating Brass-Spoked Wheels (2 large drive pairs + 1 front pilot pair)
    this.addWheelPair(this.locomotiveGroup, -0.44, 0.185);
    this.addWheelPair(this.locomotiveGroup, 0.02, 0.185);
    this.addWheelPair(this.locomotiveGroup, 0.48, 0.135);

    // Oscillating brass side coupling rods linking the drive wheels
    for (const side of [-1, 1] as const) {
      const rod = new THREE.Mesh(
        new THREE.BoxGeometry(0.026, 0.04, 0.54),
        this.matBrushedBrass
      );
      rod.position.set(side * (RAIL_HALF_GAUGE + 0.068), 0.185, -0.21);
      this.locomotiveGroup.add(rod);
      this.sideRods.push({ mesh: rod, baseY: 0.185, baseZ: -0.21, side });
    }

    // Rear coupler bar
    const coupler = new THREE.Mesh(
      new THREE.CylinderGeometry(0.026, 0.026, 0.24, 8),
      this.matBrushedBrass
    );
    coupler.rotation.x = Math.PI / 2;
    coupler.position.set(0, 0.24, -0.76);
    this.locomotiveGroup.add(coupler);

    this.tagAndRegisterCar(this.locomotiveGroup, 0.84, 1.25, 1.72, 0.62, 0.05);
  }

  private buildPineTreeCar(): void {
    this.pineCarGroup.name = 'SkyTrainPineCar';

    // Flatbed chassis & glossy crimson wagon body
    this.buildWagonBase(this.pineCarGroup, 0.22);

    // 2 Miniature Plump Twinkling Christmas Trees topped with tiny gold stars
    const frontTree = this.createMiniatureChristmasTree(0.84, 0.4);
    frontTree.position.set(0, 0.36, 0.26);
    this.pineCarGroup.add(frontTree);

    const rearTree = this.createMiniatureChristmasTree(0.68, 2.1);
    rearTree.position.set(-0.04, 0.36, -0.26);
    this.pineCarGroup.add(rearTree);

    // Two cozy tiny gift accents tucked beside the pine trees
    const tinyGiftA = this.createGiftBox(0.18, 0.16, 0.18, 0xd43140, 0xf2c96b);
    tinyGiftA.position.set(0.18, 0.44, -0.02);
    tinyGiftA.rotation.y = 0.35;
    this.pineCarGroup.add(tinyGiftA);

    const tinyGiftB = this.createGiftBox(0.15, 0.14, 0.15, 0x2b7a53, 0xf2c96b);
    tinyGiftB.position.set(-0.18, 0.43, 0.02);
    tinyGiftB.rotation.y = -0.45;
    this.pineCarGroup.add(tinyGiftB);

    this.tagAndRegisterCar(this.pineCarGroup, 0.78, 1.22, 1.38, 0.64, 0);
  }

  private buildGiftWagonCar(): void {
    this.giftCarGroup.name = 'SkyTrainGiftCar';

    // Glossy crimson holiday gift wagon base with higher decorative side walls
    this.buildWagonBase(this.giftCarGroup, 0.28);

    // Pile of colorful ribbon-wrapped holiday gift boxes
    const giftSpecs: {
      pos: [number, number, number];
      size: [number, number, number];
      rot: [number, number, number];
      boxColor: number;
      ribbonColor: number;
    }[] = [
      {
        pos: [-0.12, 0.48, 0.26],
        size: [0.28, 0.26, 0.26],
        rot: [0, 0.18, 0],
        boxColor: 0xd92638,
        ribbonColor: 0xf4c96b,
      },
      {
        pos: [0.16, 0.46, 0.22],
        size: [0.22, 0.22, 0.24],
        rot: [0, -0.22, 0],
        boxColor: 0x237349,
        ribbonColor: 0xf4c96b,
      },
      {
        pos: [0.02, 0.5, -0.06],
        size: [0.34, 0.3, 0.28],
        rot: [0, 0.08, 0],
        boxColor: 0x285ea8,
        ribbonColor: 0xf5f2ea,
      },
      {
        pos: [-0.14, 0.46, -0.34],
        size: [0.24, 0.22, 0.24],
        rot: [0, -0.32, 0],
        boxColor: 0xf3ead8,
        ribbonColor: 0xcf2938,
      },
      {
        pos: [0.15, 0.47, -0.32],
        size: [0.22, 0.25, 0.22],
        rot: [0, 0.28, 0],
        boxColor: 0xe6a83c,
        ribbonColor: 0xc81e2c,
      },
      {
        pos: [-0.04, 0.72, 0.14],
        size: [0.22, 0.2, 0.22],
        rot: [0.08, 0.52, -0.06],
        boxColor: 0xe36b92,
        ribbonColor: 0xfff3d4,
      },
      {
        pos: [0.06, 0.74, -0.14],
        size: [0.2, 0.19, 0.2],
        rot: [-0.06, -0.42, 0.08],
        boxColor: 0xd92638,
        ribbonColor: 0xf4c96b,
      },
    ];

    for (const spec of giftSpecs) {
      const gift = this.createGiftBox(
        spec.size[0],
        spec.size[1],
        spec.size[2],
        spec.boxColor,
        spec.ribbonColor
      );
      gift.position.set(spec.pos[0], spec.pos[1], spec.pos[2]);
      gift.rotation.set(spec.rot[0], spec.rot[1], spec.rot[2]);
      this.giftCarGroup.add(gift);
    }

    // Cozy brass tail lantern at the back
    const tailHousing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.045, 0.1, 10),
      this.matBrushedBrass
    );
    tailHousing.position.set(0, 0.48, -0.62);
    this.giftCarGroup.add(tailHousing);

    const tailLens = new THREE.Mesh(
      new THREE.SphereGeometry(0.036, 10, 8),
      this.matCabGlow
    );
    tailLens.position.set(0, 0.48, -0.66);
    this.giftCarGroup.add(tailLens);

    this.tagAndRegisterCar(this.giftCarGroup, 0.78, 1.05, 1.38, 0.55, 0);
  }

  private buildWagonBase(target: THREE.Group, wallHeight: number): void {
    // Dark iron underframe
    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(0.54, 0.12, 1.18),
      this.matDarkIron
    );
    frame.position.set(0, 0.22, 0);
    frame.castShadow = true;
    target.add(frame);

    // Glossy crimson deck floor
    const floor = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.08, 1.2),
      this.matCrimsonLacquer
    );
    floor.position.set(0, 0.32, 0);
    floor.castShadow = true;
    floor.receiveShadow = true;
    target.add(floor);

    // Side & end crimson walls with gleaming brushed-brass top rails
    const wallY = 0.36 + wallHeight * 0.5;
    for (const sx of [-0.29, 0.29]) {
      const sideWall = new THREE.Mesh(
        new THREE.BoxGeometry(0.055, wallHeight, 1.16),
        this.matCrimsonLacquer
      );
      sideWall.position.set(sx, wallY, 0);
      sideWall.castShadow = true;
      target.add(sideWall);

      const brassRail = new THREE.Mesh(
        new THREE.BoxGeometry(0.075, 0.04, 1.2),
        this.matBrushedBrass
      );
      brassRail.position.set(sx, 0.36 + wallHeight, 0);
      target.add(brassRail);

      const lowerTrim = new THREE.Mesh(
        new THREE.BoxGeometry(0.07, 0.032, 1.18),
        this.matBrushedBrass
      );
      lowerTrim.position.set(sx, 0.37, 0);
      target.add(lowerTrim);
    }

    for (const sz of [-0.57, 0.57]) {
      const endWall = new THREE.Mesh(
        new THREE.BoxGeometry(0.62, wallHeight, 0.055),
        this.matCrimsonLacquer
      );
      endWall.position.set(0, wallY, sz);
      endWall.castShadow = true;
      target.add(endWall);

      const endRail = new THREE.Mesh(
        new THREE.BoxGeometry(0.65, 0.04, 0.075),
        this.matBrushedBrass
      );
      endRail.position.set(0, 0.36 + wallHeight, sz);
      target.add(endRail);
    }

    // 4 Rotating Brass-Spoked Wheels
    this.addWheelPair(target, 0.36, 0.145);
    this.addWheelPair(target, -0.36, 0.145);

    // Front & rear brass couplers
    for (const cz of [0.68, -0.68]) {
      const coupler = new THREE.Mesh(
        new THREE.CylinderGeometry(0.024, 0.024, 0.22, 8),
        this.matBrushedBrass
      );
      coupler.rotation.x = Math.PI / 2;
      coupler.position.set(0, 0.22, cz);
      target.add(coupler);
    }
  }

  private addWheelPair(target: THREE.Group, zPos: number, radius: number): void {
    // Axle rod
    const axle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.024, 0.024, RAIL_HALF_GAUGE * 2 + 0.08, 8),
      this.matDarkIron
    );
    axle.rotation.z = Math.PI / 2;
    axle.position.set(0, radius, zPos);
    target.add(axle);

    for (const side of [-1, 1] as const) {
      const wheelGroup = new THREE.Group();
      wheelGroup.position.set(side * RAIL_HALF_GAUGE, radius, zPos);

      // Outer brushed-brass tire rim
      const rim = new THREE.Mesh(
        new THREE.TorusGeometry(radius - 0.022, 0.024, 8, 18),
        this.matBrushedBrass
      );
      rim.rotation.y = Math.PI / 2;
      rim.castShadow = true;
      wheelGroup.add(rim);

      // Glossy crimson wheel center disc
      const innerRing = new THREE.Mesh(
        new THREE.TorusGeometry(radius * 0.74, 0.016, 6, 16),
        this.matCrimsonLacquer
      );
      innerRing.rotation.y = Math.PI / 2;
      wheelGroup.add(innerRing);

      // 6 Brass spokes
      for (let s = 0; s < 3; s++) {
        const spoke = new THREE.Mesh(
          new THREE.CylinderGeometry(0.012, 0.012, radius * 1.82, 6),
          this.matBrushedBrass
        );
        spoke.rotation.x = (s * Math.PI) / 3;
        wheelGroup.add(spoke);
      }

      // Brass center hubcap
      const hub = new THREE.Mesh(
        new THREE.CylinderGeometry(0.042, 0.042, 0.056, 10),
        this.matBrushedBrass
      );
      hub.rotation.z = Math.PI / 2;
      wheelGroup.add(hub);

      target.add(wheelGroup);
      this.rotatingWheels.push(wheelGroup);
    }
  }

  private createMiniatureChristmasTree(height: number, phaseSeed: number): THREE.Group {
    const tree = new THREE.Group();

    // Cozy miniature wooden tree pot
    const pot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.085, 0.12, 12),
      this.matSleeperWood
    );
    pot.position.y = 0.06;
    tree.add(pot);

    // 3 plump rounded pine foliage tiers with delicate snow-frost collars
    const tiers = [
      { y: 0.24, r: 0.26 * (height / 0.84), h: 0.3 * (height / 0.84) },
      { y: 0.45 * (height / 0.84), r: 0.2 * (height / 0.84), h: 0.27 * (height / 0.84) },
      { y: 0.64 * (height / 0.84), r: 0.14 * (height / 0.84), h: 0.24 * (height / 0.84) },
    ];

    const baubleColors = [0xffd86b, 0xff5a6a, 0x6dd5ff, 0xffeeb3];

    tiers.forEach((tier, idx) => {
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(tier.r, tier.h, 14),
        this.matPineGreen
      );
      cone.position.y = tier.y;
      cone.castShadow = true;
      tree.add(cone);

      const snowRim = new THREE.Mesh(
        new THREE.TorusGeometry(tier.r * 0.84, 0.028, 7, 14),
        this.matFrostSnow
      );
      snowRim.rotation.x = Math.PI / 2;
      snowRim.position.y = tier.y - tier.h * 0.42;
      tree.add(snowRim);

      // Tiny twinkling fairy baubles around each tier
      const count = 4 - idx;
      for (let b = 0; b < count; b++) {
        const angle = (b / count) * Math.PI * 2 + idx * 0.8 + phaseSeed;
        const c = baubleColors[(b + idx) % baubleColors.length];
        const bMat = new THREE.MeshStandardMaterial({
          color: c,
          emissive: c,
          emissiveIntensity: 1.4,
          roughness: 0.22,
          metalness: 0.2,
        });
        const bauble = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), bMat);
        bauble.position.set(
          Math.cos(angle) * (tier.r * 0.86),
          tier.y - tier.h * 0.24,
          Math.sin(angle) * (tier.r * 0.86)
        );
        tree.add(bauble);
        this.twinkleBaubles.push({
          material: bMat,
          phase: phaseSeed + idx * 1.7 + b * 1.1,
          baseIntensity: 1.35,
        });
      }
    });

    // Tiny glowing gold 5-pointed star topper (crossed pair for 360-degree diorama silhouette)
    const starMat = new THREE.MeshStandardMaterial({
      color: 0xffe484,
      emissive: 0xffc645,
      emissiveIntensity: 2.2,
      roughness: 0.2,
      metalness: 0.4,
    });
    const starGeo = this.createTinyStarGeometry(0.082);
    const starMeshA = new THREE.Mesh(starGeo, starMat);
    starMeshA.position.y = height + 0.02;
    const starMeshB = new THREE.Mesh(starGeo, starMat);
    starMeshB.position.y = height + 0.02;
    starMeshB.rotation.y = Math.PI / 2;
    tree.add(starMeshA, starMeshB);
    this.twinkleBaubles.push({
      material: starMat,
      phase: phaseSeed * 1.3,
      baseIntensity: 2.1,
    });

    return tree;
  }

  private createTinyStarGeometry(outerR: number): THREE.ExtrudeGeometry {
    const innerR = outerR * 0.46;
    const shape = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) shape.moveTo(px, py);
      else shape.lineTo(px, py);
    }
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.024,
      bevelEnabled: true,
      bevelThickness: 0.01,
      bevelSize: 0.008,
      bevelSegments: 2,
    });
    geo.center();
    return geo;
  }

  private createGiftBox(
    w: number,
    h: number,
    d: number,
    boxHex: number,
    ribbonHex: number
  ): THREE.Group {
    const gift = new THREE.Group();

    const boxMat = new THREE.MeshPhysicalMaterial({
      color: boxHex,
      roughness: 0.18,
      metalness: 0.06,
      clearcoat: 0.9,
      clearcoatRoughness: 0.1,
    });
    const ribbonMat = new THREE.MeshStandardMaterial({
      color: ribbonHex,
      roughness: 0.28,
      metalness: 0.65,
    });

    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), boxMat);
    body.castShadow = true;
    gift.add(body);

    const ribbonX = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.016, h + 0.016, Math.min(w, d) * 0.24),
      ribbonMat
    );
    const ribbonZ = new THREE.Mesh(
      new THREE.BoxGeometry(Math.min(w, d) * 0.24, h + 0.016, d + 0.016),
      ribbonMat
    );
    gift.add(ribbonX, ribbonZ);

    // Cute sculpted twin-loop bow on top
    const bowR = Math.min(w, d) * 0.22;
    for (const side of [-1, 1] as const) {
      const loop = new THREE.Mesh(
        new THREE.TorusGeometry(bowR, bowR * 0.34, 7, 12),
        ribbonMat
      );
      loop.position.set(side * bowR * 0.9, h * 0.5 + bowR * 0.55, 0);
      loop.rotation.z = side * -0.4;
      gift.add(loop);
    }

    const knot = new THREE.Mesh(new THREE.SphereGeometry(bowR * 0.45, 8, 8), ribbonMat);
    knot.position.set(0, h * 0.5 + bowR * 0.3, 0);
    gift.add(knot);

    return gift;
  }

  private tagAndRegisterCar(
    carGroup: THREE.Group,
    hitW: number,
    hitH: number,
    hitL: number,
    hitY: number,
    hitZ: number
  ): void {
    carGroup.traverse((child) => {
      child.userData.interactiveType = 'train';
    });

    // Forgiving invisible raycast proxy so clicking the moving train always feels snappy
    const hitProxy = new THREE.Mesh(
      new THREE.BoxGeometry(hitW, hitH, hitL),
      new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0,
        depthWrite: false,
        colorWrite: false,
      })
    );
    hitProxy.position.set(0, hitY, hitZ);
    hitProxy.userData.interactiveType = 'train';
    carGroup.add(hitProxy);
    this.trainHitTargets.push(hitProxy);
  }

  private buildSteamPool(): void {
    const puffGeo = new THREE.SphereGeometry(1, 12, 10);

    for (let i = 0; i < STEAM_POOL_SIZE; i++) {
      const mesh = new THREE.Mesh(puffGeo, this.matSteamClay);
      mesh.visible = false;
      mesh.scale.setScalar(0.001);
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      this.group.add(mesh);

      this.steamPuffs.push({
        mesh,
        active: false,
        age: 0,
        maxAge: 1.5,
        velocity: new THREE.Vector3(),
        startScale: 0.08,
        peakScale: 0.22,
        rotSpeed: new THREE.Vector3(),
      });
    }
  }

  private spawnSteamPuff(
    origin: THREE.Vector3,
    sizeMultiplier = 1.0,
    isBurst = false
  ): void {
    const puff = this.steamPuffs[this.steamCursor];
    this.steamCursor = (this.steamCursor + 1) % STEAM_POOL_SIZE;

    // Slight gentle backward wake along locomotive facing
    this.curve.getTangentAt(this.progress, this.tmpForward).normalize();

    puff.active = true;
    puff.age = 0;
    puff.maxAge = (isBurst ? 1.35 : 1.5) + Math.random() * 0.4;
    puff.startScale = (0.048 + Math.random() * 0.022) * sizeMultiplier;
    puff.peakScale = (0.125 + Math.random() * 0.055) * sizeMultiplier;

    puff.mesh.position.set(
      origin.x + (Math.random() - 0.5) * 0.08,
      origin.y + (Math.random() - 0.5) * 0.06,
      origin.z + (Math.random() - 0.5) * 0.08
    );

    const spread = isBurst ? 0.65 : 0.22;
    puff.velocity.set(
      -this.tmpForward.x * (0.45 + Math.random() * 0.3) + (Math.random() - 0.5) * spread,
      (isBurst ? 1.45 : 0.95) + Math.random() * 0.45,
      -this.tmpForward.z * (0.45 + Math.random() * 0.3) + (Math.random() - 0.5) * spread
    );

    puff.rotSpeed.set(
      (Math.random() - 0.5) * 1.4,
      (Math.random() - 0.5) * 1.4,
      (Math.random() - 0.5) * 1.4
    );

    puff.mesh.visible = true;
    puff.mesh.scale.setScalar(puff.startScale);
  }

  private updateSteam(dt: number, speedMultiplier: number): void {
    this.steamEmitCooldown -= dt;
    const emitInterval = speedMultiplier > 1.25 ? 0.095 : 0.19;

    if (this.steamEmitCooldown <= 0) {
      this.steamEmitCooldown = emitInterval;
      this.locomotiveGroup.updateWorldMatrix(true, false);
      this.chimneyAnchor.getWorldPosition(this.tmpChimneyPos);
      this.spawnSteamPuff(this.tmpChimneyPos, speedMultiplier > 1.25 ? 1.18 : 1.0, false);
    }

    const drag = Math.exp(-dt * 0.95);
    for (const puff of this.steamPuffs) {
      if (!puff.active) continue;

      puff.age += dt;
      if (puff.age >= puff.maxAge) {
        puff.active = false;
        puff.mesh.visible = false;
        continue;
      }

      const t = puff.age / puff.maxAge;
      puff.velocity.x *= drag;
      puff.velocity.z *= drag;
      puff.velocity.y = Math.max(0.28, puff.velocity.y * Math.exp(-dt * 0.65));

      puff.mesh.position.addScaledVector(puff.velocity, dt);
      puff.mesh.rotation.x += puff.rotSpeed.x * dt;
      puff.mesh.rotation.y += puff.rotSpeed.y * dt;

      // Clay-cloud swell & graceful shrink envelope
      let scale: number;
      if (t < 0.28) {
        const k = t / 0.28;
        const ease = 1 - Math.pow(1 - k, 2);
        scale = THREE.MathUtils.lerp(puff.startScale, puff.peakScale, ease);
      } else if (t < 0.56) {
        scale = puff.peakScale;
      } else {
        const k = (t - 0.56) / 0.44;
        scale = puff.peakScale * Math.pow(1 - k, 1.35);
      }

      puff.mesh.scale.setScalar(Math.max(0.001, scale));
    }
  }

  private positionAllCars(elapsed: number): void {
    const chugBob = Math.sin(this.wheelPhase * 2) * 0.011;
    const whistleHop =
      this.whistleBounce > 0
        ? Math.abs(Math.sin(this.whistleBounce * Math.PI * 2.5)) * 0.14 * this.whistleBounce
        : 0;

    this.placeCarOnSpline(this.locomotiveGroup, this.progress, 0.46, chugBob + whistleHop, elapsed);
    this.placeCarOnSpline(
      this.pineCarGroup,
      this.wrapU(this.progress - 1.58 / this.trackLength),
      0.36,
      Math.sin(this.wheelPhase * 2 - 1.2) * 0.008,
      elapsed + 0.7
    );
    this.placeCarOnSpline(
      this.giftCarGroup,
      this.wrapU(this.progress - 3.04 / this.trackLength),
      0.36,
      Math.sin(this.wheelPhase * 2 - 2.4) * 0.008,
      elapsed + 1.4
    );
  }

  private placeCarOnSpline(
    car: THREE.Group,
    uCenter: number,
    halfWheelbase: number,
    verticalBounce: number,
    swayPhase: number
  ): void {
    const du = halfWheelbase / this.trackLength;
    this.curve.getPointAt(this.wrapU(uCenter + du), this.tmpFront);
    this.curve.getPointAt(this.wrapU(uCenter - du), this.tmpRear);

    this.tmpMid.addVectors(this.tmpFront, this.tmpRear).multiplyScalar(0.5);
    this.tmpForward.subVectors(this.tmpFront, this.tmpRear).normalize();

    // Right-handed basis where +Z = forward, +Y = up, +X = cross(Y, Z)
    this.tmpRight.crossVectors(WORLD_UP, this.tmpForward).normalize();
    this.tmpUp.crossVectors(this.tmpForward, this.tmpRight).normalize();

    // Playful subtle toy-train body rock
    const rockRoll = Math.sin(swayPhase * 4.4) * 0.018;
    this.tmpMat4.makeBasis(this.tmpRight, this.tmpUp, this.tmpForward);

    car.position.set(this.tmpMid.x, this.tmpMid.y + 0.04 + verticalBounce, this.tmpMid.z);
    car.quaternion.setFromRotationMatrix(this.tmpMat4);
    car.rotateZ(rockRoll);
  }

  private animateWheelsAndBaubles(elapsed: number): void {
    for (const wheel of this.rotatingWheels) {
      wheel.rotation.x = this.wheelPhase;
    }

    for (const rod of this.sideRods) {
      const phase = this.wheelPhase + (rod.side > 0 ? 0 : Math.PI * 0.5);
      rod.mesh.position.y = rod.baseY + Math.sin(phase) * 0.055;
      rod.mesh.position.z = rod.baseZ + Math.cos(phase) * 0.055;
    }

    for (const b of this.twinkleBaubles) {
      const pulse = 0.65 + 0.35 * Math.sin(elapsed * 3.8 + b.phase);
      b.material.emissiveIntensity = b.baseIntensity * pulse;
    }
  }

  private computeRawTrainCameraPose(
    outPos: THREE.Vector3,
    outLookAt: THREE.Vector3
  ): void {
    // Sample locomotive anchor + look-ahead point smoothly along track
    const uBehind = this.wrapU(this.progress - 2.35 / this.trackLength);
    const uAhead = this.wrapU(this.progress + 4.8 / this.trackLength);

    this.curve.getPointAt(this.progress, this.tmpMid);
    this.curve.getPointAt(uBehind, this.tmpRear);
    this.curve.getPointAt(uAhead, this.tmpFront);
    this.curve.getTangentAt(this.progress, this.tmpForward).normalize();

    // Inward vector toward town center (cross(UP, tangent) points inward on CCW track)
    this.tmpRight.crossVectors(WORLD_UP, this.tmpForward).normalize();

    // Elevated above the locomotive & West Treehouse roof arch, offset slightly inward for zero clipping
    outPos
      .copy(this.tmpRear)
      .addScaledVector(this.tmpRight, 0.85)
      .addScaledVector(WORLD_UP, 2.55);

    // Scenic composition: blend forward along the golden tracks & gently inward toward the giant Wonder Tree
    this.tmpFront.y += 0.45;
    outLookAt.copy(this.tmpFront).lerp(this.tmpCenterFocus, 0.38);
  }

  private wrapU(u: number): number {
    const r = u % 1;
    return r < 0 ? r + 1 : r;
  }

  private createWarmStoneTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#b99c7b';
    ctx.fillRect(0, 0, 256, 256);

    // Subtle rounded toy-brick stone courses matching the storybook diorama viaduct
    const rows = 8;
    const rowH = 256 / rows;
    for (let r = 0; r < rows; r++) {
      const cols = 4;
      const colW = 256 / cols;
      const offset = (r % 2) * (colW * 0.5);
      for (let c = -1; c <= cols; c++) {
        const bx = c * colW + offset;
        const by = r * rowH;
        const shade = ((r * 7 + c * 13) % 5) - 2;
        const lum = 180 + shade * 6;
        ctx.fillStyle = `rgb(${lum + 8}, ${lum - 18}, ${lum - 46})`;
        ctx.beginPath();
        ctx.roundRect(bx + 3, by + 3, colW - 6, rowH - 6, 7);
        ctx.fill();

        ctx.strokeStyle = 'rgba(72, 48, 30, 0.38)';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1.5, 1.5);
    return tex;
  }
}
