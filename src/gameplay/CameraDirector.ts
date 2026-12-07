import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { CAMERA_PRESETS } from '../config/worldLayout';
import { CameraFocusTarget, CameraMode } from '../types/gameContracts';

const DIORAMA_MIN_DISTANCE = 7.0;
const DIORAMA_MAX_DISTANCE = 27.0;
const DIORAMA_MIN_POLAR = Math.PI * 0.14;
const DIORAMA_MAX_POLAR = Math.PI * 0.475;
const DIORAMA_IDLE_AUTOROTATE_DELAY = 2.8;

const PLAY_DEFAULT_DISTANCE = 6.4;
const PLAY_MIN_DISTANCE = 4.5;
const PLAY_MAX_DISTANCE = 9.5;
const PLAY_HEIGHT_RATIO = 4.0 / 6.4;
const PLAY_LOOK_AHEAD = 1.05;
const PLAY_LOOK_HEIGHT = 1.15;

const TRAIN_ENTRY_DURATION = 0.85;

function wrapAngle(angle: number): number {
  let wrapped = angle;
  while (wrapped > Math.PI) wrapped -= Math.PI * 2;
  while (wrapped < -Math.PI) wrapped += Math.PI * 2;
  return wrapped;
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/**
 * Multi-mode cinematic Camera Director for Christmas Town.
 * Seamlessly transitions with zero hard snaps between:
 *  - 'diorama': Damped OrbitControls miniature snow-globe showcase + interruptible focus glides
 *  - 'play':    Switch Link's Awakening / Mini-Zelda angled third-person hero follow cam
 *  - 'train':   Elevated brass railway ride camera with subtle pointer look-around
 */
export class CameraDirector {
  public readonly controls: OrbitControls;

  private readonly camera: THREE.PerspectiveCamera;
  private readonly domElement: HTMLElement;

  private mode: CameraMode = 'diorama';
  private readonly currentLookAt = new THREE.Vector3();

  // Diorama state
  private dioramaFocusPos: THREE.Vector3 | null = null;
  private dioramaFocusTarget: THREE.Vector3 | null = null;
  private dioramaIdleTime = 0;
  private isUserDraggingOrbit = false;
  private autoRotateEnabled = true;

  // Play mode state
  private targetPlayYaw = Math.PI;
  private currentPlayYaw = Math.PI;
  private targetPlayDistance = PLAY_DEFAULT_DISTANCE;
  private currentPlayDistance = PLAY_DEFAULT_DISTANCE;

  // Train mode state
  private trainLookTargetX = 0;
  private trainLookTargetY = 0;
  private trainLookCurrentX = 0;
  private trainLookCurrentY = 0;
  private trainTransitionElapsed = TRAIN_ENTRY_DURATION;
  private readonly trainStartPos = new THREE.Vector3();
  private readonly trainStartLookAt = new THREE.Vector3();

  // Scratch vectors (zero per-frame allocations)
  private readonly tempDesiredPos = new THREE.Vector3();
  private readonly tempDesiredLook = new THREE.Vector3();
  private readonly tempDir = new THREE.Vector3();
  private readonly tempRight = new THREE.Vector3();
  private readonly tempUp = new THREE.Vector3();
  private readonly worldUp = new THREE.Vector3(0, 1, 0);
  private readonly tempSpherical = new THREE.Spherical();
  private readonly tempOffset = new THREE.Vector3();

  constructor(camera: THREE.PerspectiveCamera, domElement: HTMLElement) {
    this.camera = camera;
    this.domElement = domElement;

    this.controls = new OrbitControls(camera, domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.enablePan = false;
    this.controls.minDistance = DIORAMA_MIN_DISTANCE;
    this.controls.maxDistance = DIORAMA_MAX_DISTANCE;
    this.controls.minPolarAngle = DIORAMA_MIN_POLAR;
    this.controls.maxPolarAngle = DIORAMA_MAX_POLAR;
    this.controls.autoRotate = true;
    this.controls.autoRotateSpeed = 0.42;

    const initialPreset = this.getDefaultDioramaPreset();
    this.camera.position.set(...initialPreset.position);
    this.controls.target.set(...initialPreset.target);
    this.currentLookAt.copy(this.controls.target);
    this.controls.update();

    this.controls.addEventListener('start', this.handleOrbitStart);
    this.controls.addEventListener('end', this.handleOrbitEnd);
    this.domElement.addEventListener('wheel', this.handleWheelZoom, { passive: false });
  }

  public getMode(): CameraMode {
    return this.mode;
  }

  public setAutoRotateEnabled(enabled: boolean): void {
    this.autoRotateEnabled = enabled;
    if (!enabled) {
      this.controls.autoRotate = false;
    } else if (!this.isUserDraggingOrbit && this.dioramaFocusPos === null) {
      this.controls.autoRotate = true;
      this.dioramaIdleTime = DIORAMA_IDLE_AUTOROTATE_DELAY;
    }
  }

  public isAutoRotateEnabled(): boolean {
    return this.autoRotateEnabled;
  }

  public resetOverview(): void {
    this.focusDioramaTarget(this.getDefaultDioramaPreset());
  }

  public setMode(mode: CameraMode, heroPos: THREE.Vector3, heroYaw: number): void {
    if (mode === this.mode) {
      return;
    }

    this.mode = mode;

    if (mode === 'diorama') {
      this.controls.enabled = true;
      this.controls.autoRotate = false;
      this.dioramaIdleTime = 0;
      this.controls.target.copy(this.currentLookAt);
      this.focusDioramaTarget(this.getDefaultDioramaPreset());
      return;
    }

    // Disable OrbitControls cleanly when leaving diorama
    this.controls.enabled = false;
    this.controls.autoRotate = false;
    this.dioramaFocusPos = null;
    this.dioramaFocusTarget = null;

    if (mode === 'play') {
      // Derive starting play yaw from current camera horizontal angle to avoid whip-around
      const dx = heroPos.x - this.camera.position.x;
      const dz = heroPos.z - this.camera.position.z;
      if (dx * dx + dz * dz > 0.25) {
        this.currentPlayYaw = Math.atan2(dx, dz);
      } else {
        this.currentPlayYaw = heroYaw;
      }
      this.targetPlayYaw = heroYaw;
      return;
    }

    if (mode === 'train') {
      this.trainTransitionElapsed = 0;
      this.trainStartPos.copy(this.camera.position);
      this.trainStartLookAt.copy(this.currentLookAt);
      this.trainLookTargetX = 0;
      this.trainLookTargetY = 0;
    }
  }

  public focusDioramaTarget(focus: CameraFocusTarget): void {
    const target = new THREE.Vector3(...focus.target);
    const desiredPos = new THREE.Vector3(...focus.position);

    // Respect OrbitControls spherical bounds so finishing a glide never pops
    this.tempOffset.subVectors(desiredPos, target);
    this.tempSpherical.setFromVector3(this.tempOffset);
    this.tempSpherical.radius = THREE.MathUtils.clamp(
      this.tempSpherical.radius,
      DIORAMA_MIN_DISTANCE,
      DIORAMA_MAX_DISTANCE,
    );
    this.tempSpherical.phi = THREE.MathUtils.clamp(
      this.tempSpherical.phi,
      DIORAMA_MIN_POLAR,
      DIORAMA_MAX_POLAR,
    );
    this.tempOffset.setFromSpherical(this.tempSpherical);
    desiredPos.copy(target).add(this.tempOffset);

    this.dioramaFocusTarget = target;
    this.dioramaFocusPos = desiredPos;
    this.controls.autoRotate = false;
    this.dioramaIdleTime = 0;
  }

  public addPlayYaw(deltaRad: number): void {
    this.targetPlayYaw = wrapAngle(this.targetPlayYaw + deltaRad);
  }

  public getPlayCameraYaw(): number {
    if (this.mode === 'diorama') {
      const dx = this.controls.target.x - this.camera.position.x;
      const dz = this.controls.target.z - this.camera.position.z;
      if (dx * dx + dz * dz > 1e-4) {
        return Math.atan2(dx, dz);
      }
    }
    return this.currentPlayYaw;
  }

  public setTrainLookOffset(ndcX: number, ndcY: number): void {
    this.trainLookTargetX = THREE.MathUtils.clamp(ndcX, -1, 1);
    this.trainLookTargetY = THREE.MathUtils.clamp(ndcY, -1, 1);
  }

  public update(
    dt: number,
    heroPos: THREE.Vector3,
    trainCamPos: THREE.Vector3,
    trainLookAt: THREE.Vector3,
  ): void {
    const safeDt = Math.min(Math.max(dt, 0.0001), 0.08);

    if (this.mode === 'diorama') {
      this.updateDiorama(safeDt);
      return;
    }

    if (this.mode === 'play') {
      this.updatePlay(safeDt, heroPos);
      return;
    }

    this.updateTrain(safeDt, trainCamPos, trainLookAt);
  }

  public dispose(): void {
    this.controls.removeEventListener('start', this.handleOrbitStart);
    this.controls.removeEventListener('end', this.handleOrbitEnd);
    this.domElement.removeEventListener('wheel', this.handleWheelZoom);
    this.controls.dispose();
  }

  private updateDiorama(dt: number): void {
    if (this.dioramaFocusPos !== null && this.dioramaFocusTarget !== null) {
      const alpha = 1 - Math.exp(-5.0 * dt);
      this.camera.position.lerp(this.dioramaFocusPos, alpha);
      this.controls.target.lerp(this.dioramaFocusTarget, alpha);

      const posDist = this.camera.position.distanceTo(this.dioramaFocusPos);
      const targetDist = this.controls.target.distanceTo(this.dioramaFocusTarget);
      if (posDist < 0.06 && targetDist < 0.06) {
        this.camera.position.copy(this.dioramaFocusPos);
        this.controls.target.copy(this.dioramaFocusTarget);
        this.dioramaFocusPos = null;
        this.dioramaFocusTarget = null;
        this.dioramaIdleTime = 0;
      }
    } else if (!this.isUserDraggingOrbit) {
      if (this.autoRotateEnabled) {
        this.dioramaIdleTime += dt;
        if (this.dioramaIdleTime >= DIORAMA_IDLE_AUTOROTATE_DELAY) {
          this.controls.autoRotate = true;
        }
      } else {
        this.controls.autoRotate = false;
      }
    }

    this.controls.update();
    this.currentLookAt.copy(this.controls.target);
  }

  private updatePlay(dt: number, heroPos: THREE.Vector3): void {
    // Smooth angular yaw orbit and scroll-wheel distance zoom
    const yawDelta = wrapAngle(this.targetPlayYaw - this.currentPlayYaw);
    this.currentPlayYaw = wrapAngle(
      this.currentPlayYaw + yawDelta * (1 - Math.exp(-10 * dt)),
    );
    this.currentPlayDistance +=
      (this.targetPlayDistance - this.currentPlayDistance) * (1 - Math.exp(-9 * dt));

    const sinY = Math.sin(this.currentPlayYaw);
    const cosY = Math.cos(this.currentPlayYaw);
    const height = this.currentPlayDistance * PLAY_HEIGHT_RATIO;

    // Camera sits behind hero along -forward at angled Link's Awakening height
    this.tempDesiredPos.set(
      heroPos.x - sinY * this.currentPlayDistance,
      heroPos.y * 0.35 + height,
      heroPos.z - cosY * this.currentPlayDistance,
    );

    // Look smoothly slightly ahead of hero at chest/head level (y = 1.15)
    this.tempDesiredLook.set(
      heroPos.x + sinY * PLAY_LOOK_AHEAD,
      heroPos.y * 0.25 + PLAY_LOOK_HEIGHT,
      heroPos.z + cosY * PLAY_LOOK_AHEAD,
    );

    const smoothAlpha = 1 - Math.exp(-7 * dt);
    this.camera.position.lerp(this.tempDesiredPos, smoothAlpha);
    this.currentLookAt.lerp(this.tempDesiredLook, smoothAlpha);
    this.camera.lookAt(this.currentLookAt);
  }

  private updateTrain(
    dt: number,
    trainCamPos: THREE.Vector3,
    trainLookAt: THREE.Vector3,
  ): void {
    // Smooth pointer look-around offset
    const lookAlpha = 1 - Math.exp(-8 * dt);
    this.trainLookCurrentX += (this.trainLookTargetX - this.trainLookCurrentX) * lookAlpha;
    this.trainLookCurrentY += (this.trainLookTargetY - this.trainLookCurrentY) * lookAlpha;

    // Build orthonormal tangent basis from train view direction
    this.tempDir.subVectors(trainLookAt, trainCamPos);
    const lookDist = Math.max(1.0, this.tempDir.length());
    this.tempDir.divideScalar(lookDist);

    this.tempRight.crossVectors(this.tempDir, this.worldUp);
    if (this.tempRight.lengthSq() < 1e-4) {
      this.tempRight.set(1, 0, 0);
    } else {
      this.tempRight.normalize();
    }
    this.tempUp.crossVectors(this.tempRight, this.tempDir).normalize();

    // Apply gentle look-around proportional to look distance
    const yawSpan = lookDist * 0.42;
    const pitchSpan = lookDist * 0.2;
    this.tempDesiredLook
      .copy(trainLookAt)
      .addScaledVector(this.tempRight, this.trainLookCurrentX * yawSpan)
      .addScaledVector(this.tempUp, this.trainLookCurrentY * pitchSpan);

    if (this.trainTransitionElapsed < TRAIN_ENTRY_DURATION) {
      this.trainTransitionElapsed = Math.min(
        TRAIN_ENTRY_DURATION,
        this.trainTransitionElapsed + dt,
      );
      const blend = easeInOutCubic(this.trainTransitionElapsed / TRAIN_ENTRY_DURATION);
      this.camera.position.lerpVectors(this.trainStartPos, trainCamPos, blend);
      this.currentLookAt.lerpVectors(this.trainStartLookAt, this.tempDesiredLook, blend);
    } else {
      // Tight silky lock onto the moving train cab with zero jitter
      const lockAlpha = 1 - Math.exp(-24 * dt);
      this.camera.position.lerp(trainCamPos, lockAlpha);
      this.currentLookAt.lerp(this.tempDesiredLook, lockAlpha);
    }

    this.camera.lookAt(this.currentLookAt);
  }

  private getDefaultDioramaPreset(): CameraFocusTarget {
    const width = this.domElement.clientWidth || window.innerWidth;
    return width < 768 ? CAMERA_PRESETS.dioramaMobile : CAMERA_PRESETS.dioramaDefault;
  }

  private readonly handleOrbitStart = (): void => {
    this.isUserDraggingOrbit = true;
    this.dioramaFocusPos = null;
    this.dioramaFocusTarget = null;
    this.controls.autoRotate = false;
    this.dioramaIdleTime = 0;
  };

  private readonly handleOrbitEnd = (): void => {
    this.isUserDraggingOrbit = false;
    this.dioramaIdleTime = 0;
  };

  private readonly handleWheelZoom = (event: WheelEvent): void => {
    if (this.mode !== 'play') {
      return;
    }
    if (event.cancelable) {
      event.preventDefault();
    }
    this.targetPlayDistance = THREE.MathUtils.clamp(
      this.targetPlayDistance + event.deltaY * 0.0032,
      PLAY_MIN_DISTANCE,
      PLAY_MAX_DISTANCE,
    );
  };
}
