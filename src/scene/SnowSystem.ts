import * as THREE from 'three';
import { PointerWindState } from '../cursor/MagicCursorTrail';

const MOTE_COUNT = 650;

export class SnowSystem {
  public readonly group = new THREE.Group();

  private readonly positions: Float32Array;
  private readonly phases: Float32Array;
  private readonly speeds: Float32Array;
  private readonly sizes: Float32Array;
  private readonly geo: THREE.BufferGeometry;
  private readonly mat: THREE.ShaderMaterial;

  constructor() {
    this.positions = new Float32Array(MOTE_COUNT * 3);
    this.phases = new Float32Array(MOTE_COUNT);
    this.speeds = new Float32Array(MOTE_COUNT);
    this.sizes = new Float32Array(MOTE_COUNT);

    for (let i = 0; i < MOTE_COUNT; i++) {
      const r = 1.0 + Math.sqrt(Math.random()) * 17.0;
      const a = Math.random() * Math.PI * 2;
      this.positions[i * 3] = Math.cos(a) * r;
      this.positions[i * 3 + 1] = 0.2 + Math.random() * 14.5;
      this.positions[i * 3 + 2] = Math.sin(a) * r;

      this.phases[i] = Math.random() * Math.PI * 2;
      this.speeds[i] = 0.28 + Math.random() * 0.55;
      // Mix of crisp distant specks and soft near-camera bokeh motes
      this.sizes[i] = Math.random() < 0.14 ? 3.5 + Math.random() * 3.5 : 1.0 + Math.random() * 1.8;
    }

    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.geo.setAttribute('aPhase', new THREE.BufferAttribute(this.phases, 1));
    this.geo.setAttribute('aSize', new THREE.BufferAttribute(this.sizes, 1));

    this.mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      },
      vertexShader: /* glsl */ `
        attribute float aPhase;
        attribute float aSize;
        uniform float uTime;
        uniform float uPixelRatio;
        varying float vAlpha;
        varying float vSoft;
        void main() {
          float tw = 0.55 + 0.45 * sin(uTime * 1.3 + aPhase);
          vAlpha = tw * (aSize > 3.0 ? 0.26 : 0.52);
          vSoft = aSize > 3.0 ? 1.0 : 0.0;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = aSize * uPixelRatio * (46.0 / -mvPos.z);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: /* glsl */ `
        varying float vAlpha;
        varying float vSoft;
        void main() {
          float d = length(gl_PointCoord - vec2(0.5));
          if (d > 0.5) discard;
          float falloff = vSoft > 0.5
            ? smoothstep(0.5, 0.1, d) * 0.75
            : exp(-d * d * 18.0);
          gl_FragColor = vec4(vec3(0.88, 0.94, 1.0), falloff * vAlpha);
        }
      `,
    });

    this.group.add(new THREE.Points(this.geo, this.mat));
  }

  public update(elapsed: number, dt: number, pointer: PointerWindState): void {
    this.mat.uniforms.uTime.value = elapsed;

    const windX = pointer.active ? THREE.MathUtils.clamp(pointer.vx * 0.035, -1.2, 1.2) : 0;
    const windY = pointer.active ? THREE.MathUtils.clamp(-pointer.vy * 0.02, -0.6, 0.6) : 0;

    for (let i = 0; i < MOTE_COUNT; i++) {
      const idx = i * 3;
      let x = this.positions[idx];
      let y = this.positions[idx + 1];
      let z = this.positions[idx + 2];
      const phase = this.phases[i];
      const speed = this.speeds[i];

      x += (Math.sin(elapsed * 0.6 + phase) * 0.18 + windX) * dt;
      z += Math.cos(elapsed * 0.5 + phase) * 0.18 * dt;
      y -= (speed - windY * 0.3) * dt;

      if (y < 0.08) {
        const r = 1.0 + Math.sqrt(Math.random()) * 17.0;
        const a = Math.random() * Math.PI * 2;
        x = Math.cos(a) * r;
        y = 14.5 + Math.random() * 1.2;
        z = Math.sin(a) * r;
      }

      this.positions[idx] = x;
      this.positions[idx + 1] = y;
      this.positions[idx + 2] = z;
    }

    (this.geo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  }
}
