import * as THREE from 'three';
import { HERO_SPAWN } from '../config/worldLayout';
import { HeroMoveInput } from '../types/gameContracts';
import { CollisionWorld } from './CollisionWorld';

const HERO_RADIUS = 0.36;
const WALK_SPEED = 3.6;
const SPRINT_SPEED = 5.55;
const AUTO_WALK_SPEED = 3.8;
const ACCEL_RATE = 14.0;
const DECEL_RATE = 12.0;
const TURN_RATE = 13.0;
const JUMP_VELOCITY = 6.2;
const GRAVITY = 18.5;
const FOOTPRINT_POOL_SIZE = 36;
const FOOTPRINT_LIFETIME = 6.0;
const FOOTPRINT_Y = 0.015;
const LANTERN_BASE_INTENSITY = 0.85;

interface FootprintSlot {
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
  age: number;
  active: boolean;
}

function wrapAngle(angle: number): number {
  let wrapped = angle;
  while (wrapped > Math.PI) wrapped -= Math.PI * 2;
  while (wrapped < -Math.PI) wrapped += Math.PI * 2;
  return wrapped;
}

function createFaceTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Warm vinyl-toy peach base
    const baseGrad = ctx.createRadialGradient(
      size * 0.5,
      size * 0.48,
      size * 0.05,
      size * 0.5,
      size * 0.5,
      size * 0.55,
    );
    baseGrad.addColorStop(0, '#fce0ca');
    baseGrad.addColorStop(0.65, '#f6cfb4');
    baseGrad.addColorStop(1, '#e8b698');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, size, size);

    // Airbrushed rosy cheeks (symmetric around u = 0.5, sitting cleanly below eyes)
    const drawBlush = (cx: number, cy: number): void => {
      const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, 36);
      grad.addColorStop(0, 'rgba(241, 124, 124, 0.62)');
      grad.addColorStop(0.55, 'rgba(244, 146, 138, 0.26)');
      grad.addColorStop(1, 'rgba(244, 146, 138, 0.0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, 36, 0, Math.PI * 2);
      ctx.fill();
    };
    drawBlush(size * 0.422, size * 0.565);
    drawBlush(size * 0.578, size * 0.565);

    // Soft chestnut brows (projected cleanly above 3D glossy eyes)
    ctx.strokeStyle = '#7d4425';
    ctx.lineWidth = 6.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(size * 0.448, size * 0.412, 13, Math.PI * 1.18, Math.PI * 1.82);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(size * 0.552, size * 0.412, 13, Math.PI * 1.18, Math.PI * 1.82);
    ctx.stroke();

    // Sweet toy smile (sitting cleanly below sculpted button nose)
    ctx.strokeStyle = '#9c4e43';
    ctx.lineWidth = 5.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(size * 0.5, size * 0.592, 14, Math.PI * 0.18, Math.PI * 0.82);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createScarfTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const stripes = ['#c6343e', '#2c774d', '#ecd088', '#c6343e', '#266843', '#f4e0a8'];
    const stripeW = size / stripes.length;
    for (let i = 0; i < stripes.length; i += 1) {
      ctx.fillStyle = stripes[i];
      ctx.fillRect(i * stripeW, 0, stripeW + 1, size);
    }

    // Cozy knitted rib stitch grain
    for (let y = 0; y < size; y += 8) {
      ctx.fillStyle = y % 16 === 0 ? 'rgba(255,255,255,0.11)' : 'rgba(30,15,10,0.12)';
      ctx.fillRect(0, y, size, 3);
    }
    for (let x = 0; x < size; x += 6) {
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.fillRect(x, 0, 2, size);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  tex.needsUpdate = true;
  return tex;
}

function createFootprintTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.translate(size * 0.5, size * 0.5);
    ctx.scale(0.68, 1.0);

    // Subtle bright snow lip around depression
    const rimGrad = ctx.createRadialGradient(0, 0, 24, 0, 0, 56);
    rimGrad.addColorStop(0, 'rgba(130, 152, 192, 0.0)');
    rimGrad.addColorStop(0.68, 'rgba(220, 234, 255, 0.16)');
    rimGrad.addColorStop(1, 'rgba(220, 234, 255, 0.0)');
    ctx.fillStyle = rimGrad;
    ctx.beginPath();
    ctx.arc(0, 0, 56, 0, Math.PI * 2);
    ctx.fill();

    // Soft cool twilight-blue snow boot indentation
    const coreGrad = ctx.createRadialGradient(0, -4, 4, 0, 0, 44);
    coreGrad.addColorStop(0, 'rgba(92, 114, 158, 0.72)');
    coreGrad.addColorStop(0.6, 'rgba(116, 138, 180, 0.42)');
    coreGrad.addColorStop(1, 'rgba(116, 138, 180, 0.0)');
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.arc(0, 0, 44, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createLanternGlowTexture(): THREE.CanvasTexture {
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
    grad.addColorStop(0, 'rgba(255, 248, 212, 0.95)');
    grad.addColorStop(0.35, 'rgba(255, 198, 92, 0.52)');
    grad.addColorStop(0.7, 'rgba(255, 162, 54, 0.14)');
    grad.addColorStop(1, 'rgba(255, 145, 36, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Playable chibi hero 「冬夜小旅人」 (~1.15m Switch Link's Awakening x Pixar vinyl-toy style)
 * featuring juicy acceleration, jump squash-and-stretch, swaying glowing brass lantern,
 * celebratory double-hop, click-to-walk helper, and a pooled fading snow footprint trail.
 */
export class PlayerHero {
  public readonly group = new THREE.Group();
  public readonly heroHitTargets: THREE.Object3D[] = [];
  public readonly position = new THREE.Vector3(...HERO_SPAWN);
  public yaw = 0; // Face warmly outward toward diorama camera!
  public isMoving = false;
  public isGrounded = true;

  private readonly characterRoot = new THREE.Group();
  private readonly squashRig = new THREE.Group();
  private readonly bodyTiltRig = new THREE.Group();
  private readonly headGroup = new THREE.Group();
  private readonly leftBootPivot = new THREE.Group();
  private readonly rightBootPivot = new THREE.Group();
  private readonly leftArmPivot = new THREE.Group();
  private readonly rightArmPivot = new THREE.Group();
  private readonly scarfTailPivot = new THREE.Group();
  private readonly lanternPivot = new THREE.Group();
  private readonly lanternLight: THREE.PointLight;
  private readonly lanternGlassMat: THREE.MeshStandardMaterial;
  private readonly lanternGlowSprite: THREE.Sprite;

  private readonly footprintGroup = new THREE.Group();
  private readonly footprints: FootprintSlot[] = [];
  private footprintCursor = 0;

  private vx = 0;
  private vz = 0;
  private vy = 0;
  private yawVelocity = 0;
  private stridePhase = 0;
  private lastStepIndex = 0;
  private nextFootLeft = true;

  private squashY = 1.0;
  private squashVelY = 0;

  private prevJumpPressed = false;
  private jumpBufferTimer = 0;
  private celebrateTimer = 0;
  private flipCelebrateTimer = 0;

  private targetWalkPoint: THREE.Vector3 | null = null;
  private isVisibleState = true;
  private lowGravity = true;
  private magicFloatTarget = 1;
  private magicFloatAmount = 1;

  constructor() {
    this.group.name = 'PlayerHeroContainer';
    this.characterRoot.name = 'PlayerHeroRoot';
    this.footprintGroup.name = 'HeroSnowFootprints';

    this.group.add(this.footprintGroup);
    this.group.add(this.characterRoot);
    this.characterRoot.add(this.squashRig);
    this.squashRig.add(this.bodyTiltRig);

    const { lanternLight, lanternGlassMat, lanternGlowSprite } = this.buildCharacterModel();
    this.lanternLight = lanternLight;
    this.lanternGlassMat = lanternGlassMat;
    this.lanternGlowSprite = lanternGlowSprite;

    this.buildFootprintPool();

    // Generous invisible tap target so players can poke/greet the floating hero in the diorama!
    const hitCapsule = new THREE.Mesh(
      new THREE.CylinderGeometry(0.46, 0.46, 1.35, 10),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
    );
    hitCapsule.position.y = 0.68;
    hitCapsule.userData.interactiveType = 'hero';
    this.squashRig.add(hitCapsule);
    this.heroHitTargets.push(hitCapsule);

    this.characterRoot.position.copy(this.position);
    this.characterRoot.rotation.y = this.yaw;
  }

  public setVisible(visible: boolean): void {
    this.isVisibleState = visible;
    this.characterRoot.visible = visible;
    this.footprintGroup.visible = visible;
    this.lanternLight.visible = visible;
  }

  public setTargetWalkPoint(point: THREE.Vector3 | null): void {
    if (point === null) {
      this.targetWalkPoint = null;
      return;
    }
    this.targetWalkPoint = new THREE.Vector3(point.x, 0, point.z);
  }

  public triggerCelebrate(): void {
    this.celebrateTimer = 0.92;
    this.squashVelY += 3.2;
  }

  public triggerFlipCelebrate(): THREE.Vector3 {
    this.flipCelebrateTimer = 1.15;
    this.celebrateTimer = 1.15;
    this.squashVelY += 3.6;
    const out = new THREE.Vector3();
    this.characterRoot.getWorldPosition(out);
    out.y += 0.95;
    return out;
  }

  public setMagicFloat(active: boolean): void {
    this.magicFloatTarget = active ? 1 : 0;
    this.lowGravity = active;
  }

  public setLowGravity(active: boolean): void {
    this.lowGravity = active;
    this.magicFloatTarget = active ? 1 : 0;
  }

  public update(
    elapsed: number,
    dt: number,
    input: HeroMoveInput,
    cameraYaw: number,
    collision: CollisionWorld,
    onFootstep?: () => void,
    onJump?: () => void,
  ): void {
    const safeDt = Math.min(Math.max(dt, 0.0001), 0.06);

    // 1. Determine desired movement direction (WASD cancels click-to-walk immediately)
    const manualMagSq = input.forward * input.forward + input.right * input.right;
    let moveDirX = 0;
    let moveDirZ = 0;
    let targetSpeed = 0;

    if (manualMagSq > 0.0025) {
      this.targetWalkPoint = null;

      // Camera forward on XZ: (sin(cameraYaw), cos(cameraYaw))
      // Camera right on XZ (forward x up): (-cos(cameraYaw), sin(cameraYaw))
      const sinC = Math.sin(cameraYaw);
      const cosC = Math.cos(cameraYaw);
      const rawX = sinC * input.forward - cosC * input.right;
      const rawZ = cosC * input.forward + sinC * input.right;
      const rawLen = Math.hypot(rawX, rawZ);

      if (rawLen > 1e-4) {
        const clampedInput = Math.min(1, Math.sqrt(manualMagSq));
        moveDirX = rawX / rawLen;
        moveDirZ = rawZ / rawLen;
        targetSpeed = (input.sprint ? SPRINT_SPEED : WALK_SPEED) * clampedInput;
      }
    } else if (this.targetWalkPoint !== null) {
      const dx = this.targetWalkPoint.x - this.position.x;
      const dz = this.targetWalkPoint.z - this.position.z;
      const dist = Math.hypot(dx, dz);

      if (dist <= 0.28) {
        this.targetWalkPoint = null;
      } else {
        moveDirX = dx / dist;
        moveDirZ = dz / dist;
        const slowFactor = Math.min(1, dist / 0.85);
        targetSpeed = AUTO_WALK_SPEED * Math.max(0.35, slowFactor);
      }
    }

    // 2. Smooth horizontal velocity acceleration / deceleration
    const desiredVx = moveDirX * targetSpeed;
    const desiredVz = moveDirZ * targetSpeed;
    const rate = targetSpeed > 0.01 ? ACCEL_RATE : DECEL_RATE;
    const velAlpha = 1 - Math.exp(-rate * safeDt);
    this.vx += (desiredVx - this.vx) * velAlpha;
    this.vz += (desiredVz - this.vz) * velAlpha;

    const horizSpeed = Math.hypot(this.vx, this.vz);
    if (horizSpeed < 0.02 && targetSpeed === 0) {
      this.vx = 0;
      this.vz = 0;
    }

    const prevX = this.position.x;
    const prevZ = this.position.z;

    this.position.x += this.vx * safeDt;
    this.position.z += this.vz * safeDt;

    // 3. Resolve world obstacles & island boundary smoothly
    collision.resolvePosition(this.position, HERO_RADIUS);

    // Measure actual post-collision speed so running into a wall slows stride naturally
    const actualDx = this.position.x - prevX;
    const actualDz = this.position.z - prevZ;
    const actualSpeed = Math.hypot(actualDx, actualDz) / safeDt;

    // If auto-walk gets blocked cleanly by an obstacle, stop trying to push indefinitely
    if (this.targetWalkPoint !== null && actualSpeed < 0.15 && targetSpeed > 0.5) {
      this.targetWalkPoint = null;
    }

    this.isMoving = actualSpeed > 0.18;

    // 4. Shortest-angle smooth yaw rotation toward travel direction
    const prevYaw = this.yaw;
    if (targetSpeed > 0.08) {
      const targetYaw = Math.atan2(moveDirX, moveDirZ);
      const deltaYaw = wrapAngle(targetYaw - this.yaw);
      this.yaw = wrapAngle(this.yaw + deltaYaw * (1 - Math.exp(-TURN_RATE * safeDt)));
    }
    this.yawVelocity = wrapAngle(this.yaw - prevYaw) / safeDt;

    // 5. Responsive jump with brief jump buffer + squash & stretch spring
    const justPressedJump = input.jumpPressed && !this.prevJumpPressed;
    this.prevJumpPressed = input.jumpPressed;

    if (justPressedJump) {
      this.jumpBufferTimer = 0.11;
    } else if (this.jumpBufferTimer > 0) {
      this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - safeDt);
    }

    if (this.jumpBufferTimer > 0 && this.isGrounded) {
      this.vy = this.lowGravity ? JUMP_VELOCITY * 0.92 : JUMP_VELOCITY;
      this.isGrounded = false;
      this.jumpBufferTimer = 0;
      this.squashY = 1.24;
      this.squashVelY = 1.4;
      onJump?.();
    }

    if (!this.isGrounded) {
      const effectiveGravity = this.lowGravity ? GRAVITY * 0.34 : GRAVITY;
      this.vy -= effectiveGravity * safeDt;
      this.position.y += this.vy * safeDt;

      // Airborne subtle vertical stretch based on vertical speed
      const airTargetSquash = 1 + Math.min(0.16, Math.abs(this.vy) * 0.022);
      this.squashY += (airTargetSquash - this.squashY) * (1 - Math.exp(-12 * safeDt));

      if (this.position.y <= 0) {
        this.position.y = 0;
        this.vy = 0;
        this.isGrounded = true;
        // Soft juicy landing squash impulse
        this.squashY = 0.78;
        this.squashVelY = -1.6;
        if (this.isVisibleState) {
          this.placeFootprint(true);
          this.placeFootprint(false);
        }
        onFootstep?.();
      }
    } else {
      this.position.y = 0;
    }

    // Update damped harmonic spring for squash-and-stretch
    if (this.isGrounded) {
      const springForce = (1.0 - this.squashY) * 180.0;
      const dampForce = -this.squashVelY * 16.0;
      this.squashVelY += (springForce + dampForce) * safeDt;
      this.squashY += this.squashVelY * safeDt;
      this.squashY = THREE.MathUtils.clamp(this.squashY, 0.72, 1.32);
    }

    // 6. Celebration double-hop overlay (when picking up a Starlight Shard)
    let celebrateLift = 0;
    let celebrateSpin = 0;
    let celebrateArmLift = 0;
    if (this.celebrateTimer > 0) {
      this.celebrateTimer = Math.max(0, this.celebrateTimer - safeDt);
      const t = 1 - this.celebrateTimer / 0.92; // 0..1
      // Two crisp joyful hops
      const hopPhase = t < 0.5 ? t * 2 : (t - 0.5) * 2;
      const hopAmp = t < 0.5 ? 0.42 : 0.28;
      celebrateLift = Math.sin(hopPhase * Math.PI) * hopAmp;
      celebrateSpin = Math.sin(t * Math.PI * 2) * 0.28;
      celebrateArmLift = Math.sin(t * Math.PI) * 0.55;
    }

    // 7. Walk cycle, footsteps & snow footprints
    const speedNorm = Math.min(1.4, actualSpeed / WALK_SPEED);
    if (this.isGrounded && this.isMoving) {
      this.stridePhase += actualSpeed * 3.15 * safeDt;
      const stepIndex = Math.floor(this.stridePhase / Math.PI);
      if (stepIndex > this.lastStepIndex) {
        this.lastStepIndex = stepIndex;
        if (this.isVisibleState) {
          this.placeFootprint(this.nextFootLeft);
        }
        this.nextFootLeft = !this.nextFootLeft;
        onFootstep?.();
      }
    } else if (this.isGrounded) {
      // Settle stride smoothly toward neutral stance
      const nearestRest = Math.round(this.stridePhase / Math.PI) * Math.PI;
      this.stridePhase += (nearestRest - this.stridePhase) * (1 - Math.exp(-10 * safeDt));
      this.lastStepIndex = Math.floor(this.stridePhase / Math.PI);
    }

    // 8. Apply transforms & secondary motion (+ dreamy zero-G mid-air floating!)
    this.magicFloatAmount +=
      (this.magicFloatTarget - this.magicFloatAmount) * (1 - Math.exp(-3.6 * safeDt));
    let flipAngle = 0;
    let flipBoostY = 0;
    if (this.flipCelebrateTimer > 0) {
      this.flipCelebrateTimer = Math.max(0, this.flipCelebrateTimer - safeDt);
      const ft = 1 - this.flipCelebrateTimer / 1.15;
      flipAngle = ft * Math.PI * 2;
      flipBoostY = Math.sin(ft * Math.PI) * 0.55;
    }

    const zeroGHoverY =
      this.magicFloatAmount * (0.72 + Math.sin(elapsed * 1.9 + 0.6) * 0.18);
    const volumeScaleXZ = 1 / Math.sqrt(Math.max(0.5, this.squashY));
    const idleBreathe = this.isGrounded && !this.isMoving ? Math.sin(elapsed * 2.5) * 0.014 : 0;

    this.characterRoot.position.set(
      this.position.x + this.magicFloatAmount * Math.sin(elapsed * 0.9) * 0.12,
      this.position.y + celebrateLift + zeroGHoverY + flipBoostY,
      this.position.z + this.magicFloatAmount * Math.cos(elapsed * 0.85) * 0.12,
    );
    this.characterRoot.rotation.y = this.yaw + celebrateSpin + flipAngle;

    this.squashRig.scale.set(
      volumeScaleXZ * (1 - idleBreathe * 0.45),
      this.squashY * (1 + idleBreathe),
      volumeScaleXZ * (1 - idleBreathe * 0.45),
    );

    // Cute rhythmic body wobble & weightless zero-G gentle sway
    const strideSin = Math.sin(this.stridePhase);
    const strideAbs = Math.abs(strideSin);
    const walkWeight = this.isGrounded ? Math.min(1, speedNorm) : 0.2;

    this.bodyTiltRig.position.y = strideAbs * 0.055 * walkWeight;
    this.bodyTiltRig.rotation.z =
      strideSin * 0.075 * walkWeight + this.magicFloatAmount * Math.sin(elapsed * 1.45) * 0.12;
    this.bodyTiltRig.rotation.x =
      Math.min(0.14, speedNorm * 0.095) * (this.isGrounded ? 1 : 0.4) +
      this.magicFloatAmount * Math.cos(elapsed * 1.2) * 0.08;

    // Alternating chibi boot swing (adorable gentle mid-air kicking when floating in zero-G!)
    const bootSwingAmp = 0.58 * Math.min(1.25, speedNorm);
    if (this.magicFloatAmount > 0.25 && !this.isMoving) {
      const floatKick = Math.sin(elapsed * 3.1) * 0.28 * this.magicFloatAmount;
      this.leftBootPivot.rotation.x = 0.22 * this.magicFloatAmount + floatKick;
      this.rightBootPivot.rotation.x = 0.22 * this.magicFloatAmount - floatKick;
      this.leftBootPivot.position.y = 0.17;
      this.rightBootPivot.position.y = 0.17;
    } else if (this.isGrounded) {
      this.leftBootPivot.rotation.x = strideSin * bootSwingAmp;
      this.rightBootPivot.rotation.x = -strideSin * bootSwingAmp;
      this.leftBootPivot.position.y = 0.17 + Math.max(0, -strideSin) * 0.032 * walkWeight;
      this.rightBootPivot.position.y = 0.17 + Math.max(0, strideSin) * 0.032 * walkWeight;
    } else {
      // Cute tucked jumping feet pose
      this.leftBootPivot.rotation.x = THREE.MathUtils.lerp(this.leftBootPivot.rotation.x, 0.45, 10 * safeDt);
      this.rightBootPivot.rotation.x = THREE.MathUtils.lerp(this.rightBootPivot.rotation.x, -0.35, 10 * safeDt);
      this.leftBootPivot.position.y = 0.17;
      this.rightBootPivot.position.y = 0.17;
    }

    // Left arm swings opposite to left boot; right arm holds lantern out cleanly above snow
    this.leftArmPivot.rotation.x = -strideSin * 0.52 * walkWeight - celebrateArmLift * 0.9;
    this.leftArmPivot.rotation.z = 0.18 + celebrateArmLift * 0.35;

    const rightArmPitch = -0.62 + strideSin * 0.14 * walkWeight - celebrateArmLift * 0.55;
    const rightArmRoll = -0.34 - celebrateArmLift * 0.22;
    this.rightArmPivot.rotation.x = rightArmPitch;
    this.rightArmPivot.rotation.z = rightArmRoll;

    // Gentle head bob & curious idle glance
    this.headGroup.rotation.y =
      Math.sin(elapsed * 1.15) * (this.isMoving ? 0.03 : 0.075) +
      THREE.MathUtils.clamp(this.yawVelocity * 0.04, -0.22, 0.22);
    this.headGroup.rotation.z = -strideSin * 0.04 * walkWeight;

    // Scarf tail breeze + running flutter
    const breeze = Math.sin(elapsed * 3.1) * 0.08 + Math.sin(elapsed * 5.7) * 0.035;
    this.scarfTailPivot.rotation.x = 0.14 + breeze + speedNorm * 0.34;
    this.scarfTailPivot.rotation.z =
      Math.cos(elapsed * 2.4) * 0.07 +
      THREE.MathUtils.clamp(-this.yawVelocity * 0.08, -0.35, 0.35);

    // Lantern hangs vertically under gravity + gentle pendulum swing with stride & turning
    const targetLanternX =
      -rightArmPitch - strideSin * 0.22 * walkWeight - Math.min(0.24, speedNorm * 0.12);
    const targetLanternZ =
      -rightArmRoll +
      Math.sin(elapsed * 2.2) * 0.045 +
      THREE.MathUtils.clamp(this.yawVelocity * 0.07, -0.35, 0.35);
    const lanternAlpha = 1 - Math.exp(-9 * safeDt);
    this.lanternPivot.rotation.x += (targetLanternX - this.lanternPivot.rotation.x) * lanternAlpha;
    this.lanternPivot.rotation.z += (targetLanternZ - this.lanternPivot.rotation.z) * lanternAlpha;

    const flicker =
      Math.sin(elapsed * 8.4) * 0.09 +
      Math.sin(elapsed * 14.2 + 1.1) * 0.05 +
      Math.cos(elapsed * 4.1) * 0.04;
    this.lanternLight.intensity = LANTERN_BASE_INTENSITY + flicker * 0.55;
    this.lanternGlassMat.emissiveIntensity = 1.18 + flicker * 0.28;
    const haloScale = 0.28 + flicker * 0.04;
    this.lanternGlowSprite.scale.set(haloScale, haloScale, 1);

    // 9. Update fading snow footprints
    this.updateFootprints(safeDt);
  }

  private buildCharacterModel(): {
    lanternLight: THREE.PointLight;
    lanternGlassMat: THREE.MeshStandardMaterial;
    lanternGlowSprite: THREE.Sprite;
  } {
    // Shared Pixar/Switch vinyl-toy materials
    const emeraldMat = new THREE.MeshPhysicalMaterial({
      color: '#246d48',
      roughness: 0.5,
      metalness: 0.02,
      clearcoat: 0.16,
      clearcoatRoughness: 0.45,
    });
    const crimsonMat = new THREE.MeshPhysicalMaterial({
      color: '#c42d3a',
      roughness: 0.46,
      metalness: 0.02,
      clearcoat: 0.22,
      clearcoatRoughness: 0.38,
    });
    const furMat = new THREE.MeshStandardMaterial({
      color: '#f4e7ce',
      roughness: 0.9,
      metalness: 0.0,
    });
    const bootMat = new THREE.MeshPhysicalMaterial({
      color: '#633821',
      roughness: 0.42,
      metalness: 0.04,
      clearcoat: 0.28,
      clearcoatRoughness: 0.35,
    });
    const soleMat = new THREE.MeshStandardMaterial({
      color: '#391f13',
      roughness: 0.78,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: '#e5b14a',
      roughness: 0.24,
      metalness: 0.86,
    });
    const hairMat = new THREE.MeshPhysicalMaterial({
      color: '#a85a2b',
      roughness: 0.44,
      clearcoat: 0.2,
    });
    const faceMat = new THREE.MeshPhysicalMaterial({
      map: createFaceTexture(),
      roughness: 0.36,
      metalness: 0.0,
      clearcoat: 0.26,
      clearcoatRoughness: 0.35,
    });
    const eyeMat = new THREE.MeshPhysicalMaterial({
      color: '#1b1110',
      roughness: 0.08,
      metalness: 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
    });
    const catchlightMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    const scarfMat = new THREE.MeshStandardMaterial({
      map: createScarfTexture(),
      roughness: 0.82,
      metalness: 0.0,
    });

    // --- 1. Snow Boots (alternating pivots) ---
    const buildBoot = (pivot: THREE.Group, offsetX: number): void => {
      pivot.position.set(offsetX, 0.17, 0);
      this.bodyTiltRig.add(pivot);

      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.055, 0.11, 14), bootMat);
      leg.position.set(0, -0.055, 0);
      leg.castShadow = true;
      pivot.add(leg);

      // Cute plump rounded boot toe
      const foot = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.058, 8, 14), bootMat);
      foot.rotation.x = Math.PI / 2;
      foot.scale.set(1.02, 1.0, 0.82);
      foot.position.set(0, -0.115, 0.032);
      foot.castShadow = true;
      pivot.add(foot);

      const sole = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.056, 6, 12), soleMat);
      sole.rotation.x = Math.PI / 2;
      sole.scale.set(1.04, 1.02, 0.34);
      sole.position.set(0, -0.15, 0.032);
      pivot.add(sole);

      // Cream fur boot cuff
      const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.022, 10, 16), furMat);
      cuff.rotation.x = Math.PI / 2;
      cuff.position.set(0, -0.035, 0);
      pivot.add(cuff);
    };

    buildBoot(this.leftBootPivot, 0.088);
    buildBoot(this.rightBootPivot, -0.088);

    // --- 2. Flared Emerald Coat & Crimson Shoulder Capelet ---
    const coatProfile: THREE.Vector2[] = [
      new THREE.Vector2(0.01, 0.175),
      new THREE.Vector2(0.245, 0.175),
      new THREE.Vector2(0.268, 0.21),
      new THREE.Vector2(0.242, 0.32),
      new THREE.Vector2(0.205, 0.44),
      new THREE.Vector2(0.165, 0.56),
      new THREE.Vector2(0.09, 0.59),
    ];
    const coatMesh = new THREE.Mesh(new THREE.LatheGeometry(coatProfile, 28), emeraldMat);
    coatMesh.castShadow = true;
    coatMesh.receiveShadow = true;
    this.bodyTiltRig.add(coatMesh);

    // Fluffy cream-white fur hem around coat bottom
    const hemBase = new THREE.Mesh(new THREE.TorusGeometry(0.254, 0.038, 12, 28), furMat);
    hemBase.rotation.x = Math.PI / 2;
    hemBase.position.y = 0.185;
    hemBase.castShadow = true;
    this.bodyTiltRig.add(hemBase);

    const hemPuffGeo = new THREE.SphereGeometry(0.044, 10, 10);
    const hemPuffCount = 16;
    for (let i = 0; i < hemPuffCount; i += 1) {
      const a = (i / hemPuffCount) * Math.PI * 2;
      const puff = new THREE.Mesh(hemPuffGeo, furMat);
      puff.position.set(
        Math.cos(a) * 0.258,
        0.184 + (i % 2 === 0 ? 0.006 : -0.004),
        Math.sin(a) * 0.258,
      );
      puff.scale.set(1.08, 0.88, 1.08);
      this.bodyTiltRig.add(puff);
    }

    // Two glossy brass coat buttons on the front (+Z)
    const buttonGeo = new THREE.SphereGeometry(0.022, 12, 10);
    for (const btnY of [0.29, 0.38]) {
      const button = new THREE.Mesh(buttonGeo, brassMat);
      button.position.set(0, btnY, 0.232 - (btnY - 0.29) * 0.28);
      button.scale.set(1, 1, 0.55);
      this.bodyTiltRig.add(button);
    }

    // Crimson shoulder capelet with cream edge piping
    const capeProfile: THREE.Vector2[] = [
      new THREE.Vector2(0.246, 0.435),
      new THREE.Vector2(0.236, 0.48),
      new THREE.Vector2(0.195, 0.545),
      new THREE.Vector2(0.145, 0.585),
    ];
    const capeMesh = new THREE.Mesh(new THREE.LatheGeometry(capeProfile, 26), crimsonMat);
    capeMesh.castShadow = true;
    this.bodyTiltRig.add(capeMesh);

    const capeTrim = new THREE.Mesh(new THREE.TorusGeometry(0.244, 0.019, 10, 28), furMat);
    capeTrim.rotation.x = Math.PI / 2;
    capeTrim.position.y = 0.436;
    this.bodyTiltRig.add(capeTrim);

    // --- 3. Knitted Striped Scarf + Swaying Tail ---
    const scarfCollar = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.052, 14, 28), scarfMat);
    scarfCollar.rotation.x = Math.PI / 2;
    scarfCollar.scale.set(1.06, 1.04, 0.92);
    scarfCollar.position.set(0, 0.585, 0.01);
    scarfCollar.castShadow = true;
    this.bodyTiltRig.add(scarfCollar);

    // Scarf trailing tail hanging off the front-left (+X, +Z)
    this.scarfTailPivot.position.set(0.088, 0.565, 0.168);
    this.bodyTiltRig.add(this.scarfTailPivot);

    const tailMesh = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.19, 0.036), scarfMat);
    tailMesh.position.set(0, -0.095, 0.015);
    tailMesh.castShadow = true;
    this.scarfTailPivot.add(tailMesh);

    const tasselGeo = new THREE.CapsuleGeometry(0.0085, 0.03, 4, 8);
    const tasselColors = [crimsonMat, brassMat, emeraldMat, crimsonMat];
    for (let i = 0; i < 4; i += 1) {
      const tassel = new THREE.Mesh(tasselGeo, tasselColors[i]);
      tassel.position.set(-0.03 + i * 0.02, -0.205, 0.015);
      this.scarfTailPivot.add(tassel);
    }

    // --- 4. Oversized Chibi Head, Rosy Vinyl Face & Cozy Fur-Trimmed Hood ---
    this.headGroup.position.set(0, 0.84, 0.0);
    this.bodyTiltRig.add(this.headGroup);

    // Inner painted vinyl face sphere (rotated -PI/2 so UV u=0.5 faces local +Z)
    const faceMesh = new THREE.Mesh(new THREE.SphereGeometry(0.222, 28, 22), faceMat);
    faceMesh.rotation.y = -Math.PI / 2;
    faceMesh.scale.set(1.02, 0.96, 0.94);
    faceMesh.castShadow = true;
    this.headGroup.add(faceMesh);

    // Sculpted 3D glossy dark toy eyes + bright specular catchlights
    const eyeGeo = new THREE.SphereGeometry(0.032, 14, 14);
    const sparkleGeo = new THREE.SphereGeometry(0.0095, 8, 8);
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(eyeGeo, eyeMat);
      eye.scale.set(0.82, 1.24, 0.58);
      eye.position.set(side * 0.072, 0.01, 0.198);
      this.headGroup.add(eye);

      const sparkle = new THREE.Mesh(sparkleGeo, catchlightMat);
      sparkle.position.set(side * 0.072 + 0.009, 0.025, 0.215);
      this.headGroup.add(sparkle);
    }

    // Tiny cute sculpted button nose
    const noseMat = new THREE.MeshPhysicalMaterial({
      color: '#f0b69d',
      roughness: 0.4,
      clearcoat: 0.22,
    });
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.021, 12, 10), noseMat);
    nose.scale.set(1.1, 0.85, 0.8);
    nose.position.set(0, -0.032, 0.214);
    this.headGroup.add(nose);

    // Swept warm chestnut hair bangs peeking under the top fur ruff
    const bangLeft = new THREE.Mesh(new THREE.CapsuleGeometry(0.044, 0.095, 8, 12), hairMat);
    bangLeft.position.set(0.055, 0.135, 0.168);
    bangLeft.rotation.set(0.28, -0.25, 1.18);
    this.headGroup.add(bangLeft);

    const bangCenter = new THREE.Mesh(new THREE.CapsuleGeometry(0.04, 0.085, 8, 12), hairMat);
    bangCenter.position.set(-0.025, 0.145, 0.175);
    bangCenter.rotation.set(0.22, 0.15, -1.15);
    this.headGroup.add(bangCenter);

    const bangRight = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.075, 8, 12), hairMat);
    bangRight.position.set(-0.105, 0.115, 0.152);
    bangRight.rotation.set(0.32, 0.45, -0.78);
    this.headGroup.add(bangRight);

    // Emerald-green cozy winter hood shell enveloping head
    const hoodDome = new THREE.Mesh(new THREE.SphereGeometry(0.288, 28, 22), emeraldMat);
    hoodDome.position.set(0, 0.024, -0.042);
    hoodDome.scale.set(1.03, 1.05, 1.04);
    hoodDome.castShadow = true;
    this.headGroup.add(hoodDome);

    // Cute softly rounded tapered hood back tip
    const hoodTail = new THREE.Mesh(new THREE.SphereGeometry(0.15, 18, 14), emeraldMat);
    hoodTail.position.set(0, 0.03, -0.24);
    hoodTail.scale.set(0.92, 0.85, 1.12);
    hoodTail.castShadow = true;
    this.headGroup.add(hoodTail);

    // Subtle crimson outer lining trim behind the cream fur ruff (matching character sheet!)
    const hoodCrimsonRim = new THREE.Mesh(new THREE.TorusGeometry(0.258, 0.034, 12, 32), crimsonMat);
    hoodCrimsonRim.position.set(0, 0.015, 0.088);
    hoodCrimsonRim.scale.set(1.02, 1.06, 0.85);
    this.headGroup.add(hoodCrimsonRim);

    // Plush cream-white fur hood ruff framing the face
    const ruffCore = new THREE.Mesh(new THREE.TorusGeometry(0.236, 0.048, 14, 32), furMat);
    ruffCore.position.set(0, 0.01, 0.115);
    ruffCore.scale.set(1.01, 1.04, 0.92);
    ruffCore.castShadow = true;
    this.headGroup.add(ruffCore);

    const ruffPuffGeo = new THREE.SphereGeometry(0.056, 10, 10);
    const ruffPuffCount = 18;
    for (let i = 0; i < ruffPuffCount; i += 1) {
      const a = (i / ruffPuffCount) * Math.PI * 2;
      const puff = new THREE.Mesh(ruffPuffGeo, furMat);
      const radiusVariation = i % 2 === 0 ? 0.242 : 0.234;
      puff.position.set(
        Math.cos(a) * radiusVariation * 1.02,
        0.012 + Math.sin(a) * radiusVariation * 1.05,
        0.118 + Math.cos(a * 2) * 0.008,
      );
      puff.scale.set(1.04, 1.04, 0.9);
      this.headGroup.add(puff);
    }

    // --- 5. Left Arm (swinging free) & Right Arm (carrying glowing brass lantern) ---
    const buildArm = (pivot: THREE.Group, side: 1 | -1): void => {
      pivot.position.set(side * 0.19, 0.5, 0.02);
      this.bodyTiltRig.add(pivot);

      const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.145, 8, 14), emeraldMat);
      sleeve.position.set(side * 0.035, -0.09, 0.02);
      sleeve.rotation.z = side * 0.28;
      sleeve.castShadow = true;
      pivot.add(sleeve);

      const wristFur = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.024, 10, 16), furMat);
      wristFur.rotation.x = Math.PI / 2;
      wristFur.rotation.y = side * 0.28;
      wristFur.position.set(side * 0.068, -0.175, 0.038);
      pivot.add(wristFur);

      const mitten = new THREE.Mesh(new THREE.SphereGeometry(0.055, 14, 12), crimsonMat);
      mitten.scale.set(0.95, 1.05, 1.08);
      mitten.position.set(side * 0.082, -0.22, 0.052);
      mitten.castShadow = true;
      pivot.add(mitten);

      const thumb = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 8), crimsonMat);
      thumb.position.set(side * 0.044, -0.205, 0.082);
      pivot.add(thumb);
    };

    buildArm(this.leftArmPivot, 1);
    buildArm(this.rightArmPivot, -1);

    // --- 6. Hand-held Brushed Brass Lantern (attached to right mitten) ---
    // Positioned at hero's right hand (-X) so in third-person behind-back Play mode
    // it glows prominently on the viewer's right side just like the gameplay mockup!
    this.rightArmPivot.rotation.set(-0.62, 0, -0.34);
    this.lanternPivot.position.set(-0.086, -0.224, 0.068);
    this.lanternPivot.rotation.set(0.62, 0, 0.34);
    this.rightArmPivot.add(this.lanternPivot);

    // Brass carrying ring
    const handleRing = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.0075, 8, 18), brassMat);
    handleRing.position.set(0, -0.018, 0);
    this.lanternPivot.add(handleRing);

    // Stepped lantern dome cap & finial
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.014, 10, 8), brassMat);
    finial.position.set(0, -0.052, 0);
    this.lanternPivot.add(finial);

    const capDome = new THREE.Mesh(new THREE.ConeGeometry(0.072, 0.052, 8), brassMat);
    capDome.position.set(0, -0.084, 0);
    capDome.castShadow = true;
    this.lanternPivot.add(capDome);

    const capRim = new THREE.Mesh(new THREE.CylinderGeometry(0.076, 0.08, 0.016, 8), brassMat);
    capRim.position.set(0, -0.114, 0);
    this.lanternPivot.add(capRim);

    // Glowing frosted amber glass chamber
    const lanternGlassMat = new THREE.MeshStandardMaterial({
      color: '#ffe8a8',
      emissive: '#ffbd4a',
      emissiveIntensity: 1.18,
      roughness: 0.22,
      metalness: 0.05,
    });
    const glassCore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.052, 0.122, 8),
      lanternGlassMat,
    );
    glassCore.position.set(0, -0.178, 0);
    this.lanternPivot.add(glassCore);

    // Bright incandescent flame heart inside lantern
    const flameCore = new THREE.Mesh(
      new THREE.SphereGeometry(0.024, 10, 10),
      new THREE.MeshBasicMaterial({ color: '#fffbe6' }),
    );
    flameCore.scale.set(0.85, 1.32, 0.85);
    flameCore.position.set(0, -0.184, 0);
    this.lanternPivot.add(flameCore);

    // 4 slender brass corner bars
    const strutGeo = new THREE.CylinderGeometry(0.006, 0.006, 0.13, 6);
    for (let i = 0; i < 4; i += 1) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const strut = new THREE.Mesh(strutGeo, brassMat);
      strut.position.set(Math.cos(a) * 0.064, -0.178, Math.sin(a) * 0.064);
      this.lanternPivot.add(strut);
    }

    // Sturdy flared brass base
    const baseRim = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.082, 0.026, 8), brassMat);
    baseRim.position.set(0, -0.246, 0);
    baseRim.castShadow = true;
    this.lanternPivot.add(baseRim);

    // Warm golden aura sprite around lantern glass
    const spriteMat = new THREE.SpriteMaterial({
      map: createLanternGlowTexture(),
      color: '#ffd078',
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const lanternGlowSprite = new THREE.Sprite(spriteMat);
    lanternGlowSprite.position.set(0, -0.178, 0);
    lanternGlowSprite.scale.set(0.28, 0.28, 1);
    this.lanternPivot.add(lanternGlowSprite);

    // Real warm point light illuminating hero's coat & nearby snow!
    const lanternLight = new THREE.PointLight('#ffbe5e', LANTERN_BASE_INTENSITY, 5.5, 2);
    lanternLight.position.set(0, -0.178, 0);
    this.lanternPivot.add(lanternLight);

    return { lanternLight, lanternGlassMat, lanternGlowSprite };
  }

  private buildFootprintPool(): void {
    const tex = createFootprintTexture();
    const geo = new THREE.PlaneGeometry(0.18, 0.25);
    geo.rotateX(-Math.PI / 2);

    for (let i = 0; i < FOOTPRINT_POOL_SIZE; i += 1) {
      const material = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      });
      const mesh = new THREE.Mesh(geo, material);
      mesh.visible = false;
      mesh.renderOrder = 2;
      this.footprintGroup.add(mesh);

      this.footprints.push({
        mesh,
        material,
        age: FOOTPRINT_LIFETIME,
        active: false,
      });
    }
  }

  private placeFootprint(isLeftFoot: boolean): void {
    const slot = this.footprints[this.footprintCursor];
    this.footprintCursor = (this.footprintCursor + 1) % FOOTPRINT_POOL_SIZE;

    // Offset footprint cleanly beneath alternating left/right snow boots
    const sideOffset = isLeftFoot ? 0.1 : -0.1;
    const cosY = Math.cos(this.yaw);
    const sinY = Math.sin(this.yaw);

    // Local (+sideOffset, 0, 0) rotated by yaw around +Y:
    // worldX = sideOffset * cos(yaw), worldZ = -sideOffset * sin(yaw)
    const fx = this.position.x + sideOffset * cosY;
    const fz = this.position.z - sideOffset * sinY;

    slot.mesh.position.set(fx, FOOTPRINT_Y, fz);
    slot.mesh.rotation.y = this.yaw + (isLeftFoot ? 0.08 : -0.08);
    slot.mesh.visible = true;
    slot.age = 0;
    slot.active = true;
    slot.material.opacity = 0.7;
  }

  private updateFootprints(dt: number): void {
    for (let i = 0; i < this.footprints.length; i += 1) {
      const slot = this.footprints[i];
      if (!slot.active) {
        continue;
      }

      slot.age += dt;
      if (slot.age >= FOOTPRINT_LIFETIME) {
        slot.active = false;
        slot.mesh.visible = false;
        slot.material.opacity = 0;
        continue;
      }

      // Hold crisp for first 2.2s, then ease smoothly away until 6.0s
      if (slot.age < 2.2) {
        slot.material.opacity = 0.7;
      } else {
        const fadeT = (slot.age - 2.2) / (FOOTPRINT_LIFETIME - 2.2);
        const easeOut = 1 - fadeT * fadeT;
        slot.material.opacity = 0.7 * Math.max(0, easeOut);
      }
    }
  }
}
