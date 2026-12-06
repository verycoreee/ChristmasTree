import * as THREE from 'three';
import { PointerWindState } from '../cursor/MagicCursorTrail';

const SNOW_COUNT = 1600;
const DUST_COUNT = 260;

export class SnowSystem {
  public readonly group = new THREE.Group();

  private readonly snowPositions: Float32Array;
  private readonly snowPhases: Float32Array;
  private readonly snowSpeeds: Float32Array;
  private readonly snowGeo: THREE.BufferGeometry;

  private readonly dustPositions: Float32Array;
  private readonly dustPhases: Float32Array;
  private readonly dustGeo: THREE.BufferGeometry;

  private gustTimer = 0;

  constructor() {
    const flakeTex = this.createSoftFlakeTexture();

    // 1. Falling snowflakes
    this.snowPositions = new Float32Array(SNOW_COUNT * 3);
    this.snowPhases = new Float32Array(SNOW_COUNT);
    this.snowSpeeds = new Float32Array(SNOW_COUNT);

    for (let i = 0; i < SNOW_COUNT; i++) {
      const r = Math.sqrt(Math.random()) * 17.5;
      const a = Math.random() * Math.PI * 2;
      this.snowPositions[i * 3] = Math.cos(a) * r;
      this.snowPositions[i * 3 + 1] = Math.random() * 17.0;
      this.snowPositions[i * 3 + 2] = Math.sin(a) * r;
      this.snowPhases[i] = Math.random() * Math.PI * 2;
      this.snowSpeeds[i] = 0.72 + Math.random() * 1.15;
    }

    this.snowGeo = new THREE.BufferGeometry();
    this.snowGeo.setAttribute('position', new THREE.BufferAttribute(this.snowPositions, 3));

    const snowMat = new THREE.PointsMaterial({
      size: 0.14,
      map: flakeTex,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      color: new THREE.Color('#eef7ff'),
    });
    const snowPoints = new THREE.Points(this.snowGeo, snowMat);
    this.group.add(snowPoints);

    // 2. Rising golden stardust motes around the tree
    this.dustPositions = new Float32Array(DUST_COUNT * 3);
    this.dustPhases = new Float32Array(DUST_COUNT);

    for (let i = 0; i < DUST_COUNT; i++) {
      const r = 0.6 + Math.random() * 3.8;
      const a = Math.random() * Math.PI * 2;
      this.dustPositions[i * 3] = Math.cos(a) * r;
      this.dustPositions[i * 3 + 1] = 0.4 + Math.random() * 7.4;
      this.dustPositions[i * 3 + 2] = Math.sin(a) * r;
      this.dustPhases[i] = Math.random() * Math.PI * 2;
    }

    this.dustGeo = new THREE.BufferGeometry();
    this.dustGeo.setAttribute('position', new THREE.BufferAttribute(this.dustPositions, 3));

    const dustMat = new THREE.PointsMaterial({
      size: 0.11,
      map: flakeTex,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      color: new THREE.Color('#ffdf8e'),
    });
    const dustPoints = new THREE.Points(this.dustGeo, dustMat);
    this.group.add(dustPoints);
  }

  public triggerGust(): void {
    this.gustTimer = 3.6;
  }

  public update(elapsed: number, dt: number, pointer: PointerWindState): void {
    const gustStrength = this.gustTimer > 0 ? Math.sin((this.gustTimer / 3.6) * Math.PI) : 0;
    this.gustTimer = Math.max(0, this.gustTimer - dt);

    const windX = pointer.active ? THREE.MathUtils.clamp(pointer.vx * 0.045, -1.6, 1.6) : 0;
    const windY = pointer.active ? THREE.MathUtils.clamp(-pointer.vy * 0.03, -0.8, 0.8) : 0;

    for (let i = 0; i < SNOW_COUNT; i++) {
      const idx = i * 3;
      let x = this.snowPositions[idx];
      let y = this.snowPositions[idx + 1];
      let z = this.snowPositions[idx + 2];
      const phase = this.snowPhases[i];
      const speed = this.snowSpeeds[i];

      const sway = Math.sin(elapsed * 1.1 + phase) * 0.28 * dt;
      const swirlAngle = gustStrength * dt * 1.85;
      if (swirlAngle > 0.0001) {
        const cos = Math.cos(swirlAngle);
        const sin = Math.sin(swirlAngle);
        const nx = x * cos - z * sin;
        const nz = x * sin + z * cos;
        x = nx;
        z = nz;
      }

      x += sway + (windX + gustStrength * 0.9) * dt;
      z += Math.cos(elapsed * 0.95 + phase) * 0.25 * dt;
      y -= (speed * (1 + gustStrength * 0.5) - windY * 0.4) * dt;

      if (y < 0.05) {
        const r = Math.sqrt(Math.random()) * 17.5;
        const a = Math.random() * Math.PI * 2;
        x = Math.cos(a) * r;
        y = 16.5 + Math.random() * 1.5;
        z = Math.sin(a) * r;
      }

      if (x > 18) x = -18;
      if (x < -18) x = 18;
      if (z > 18) z = -18;
      if (z < -18) z = 18;

      this.snowPositions[idx] = x;
      this.snowPositions[idx + 1] = y;
      this.snowPositions[idx + 2] = z;
    }
    (this.snowGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;

    for (let i = 0; i < DUST_COUNT; i++) {
      const idx = i * 3;
      const phase = this.dustPhases[i];
      this.dustPositions[idx] += Math.sin(elapsed * 0.8 + phase) * 0.14 * dt;
      this.dustPositions[idx + 1] += (0.28 + gustStrength * 0.35) * dt;
      this.dustPositions[idx + 2] += Math.cos(elapsed * 0.7 + phase) * 0.14 * dt;

      if (this.dustPositions[idx + 1] > 8.1) {
        const r = 0.6 + Math.random() * 3.5;
        const a = Math.random() * Math.PI * 2;
        this.dustPositions[idx] = Math.cos(a) * r;
        this.dustPositions[idx + 1] = 0.35;
        this.dustPositions[idx + 2] = Math.sin(a) * r;
      }
    }
    (this.dustGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  }

  private createSoftFlakeTexture(): THREE.CanvasTexture {
    const size = 64;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const half = size / 2;
    const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.35, 'rgba(235,246,255,0.75)');
    grad.addColorStop(0.7, 'rgba(200,230,255,0.2)');
    grad.addColorStop(1, 'rgba(200,230,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }
}
