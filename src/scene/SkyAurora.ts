import * as THREE from 'three';

export class SkyAurora {
  public readonly group = new THREE.Group();

  private readonly skyMaterial: THREE.ShaderMaterial;
  private readonly mistMaterial: THREE.ShaderMaterial;
  private readonly starMaterial: THREE.ShaderMaterial;

  private readonly targetZenith = new THREE.Color('#020307');
  private readonly targetHorizon = new THREE.Color('#060a14');
  private readonly targetAura = new THREE.Color('#233b66');
  private mistPulse = 0;

  constructor() {
    // 1. Deep obsidian vignette sky dome
    const skyGeo = new THREE.SphereGeometry(90, 40, 28);
    this.skyMaterial = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uZenith: { value: this.targetZenith.clone() },
        uHorizon: { value: this.targetHorizon.clone() },
        uAura: { value: this.targetAura.clone() },
      },
      vertexShader: /* glsl */ `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uZenith;
        uniform vec3 uHorizon;
        uniform vec3 uAura;
        varying vec3 vWorldPos;
        void main() {
          vec3 dir = normalize(vWorldPos);
          float h = clamp(dir.y, -0.2, 1.0);
          vec3 col = mix(uHorizon, uZenith, smoothstep(-0.04, 0.52, h));

          // Understated cinematic figure-ground aura behind the tree
          float centerGlow = exp(-length(dir.xy - vec2(0.0, 0.08)) * 3.6) * 0.11;
          col += uAura * centerGlow * smoothstep(-0.1, 0.4, h);

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.group.add(new THREE.Mesh(skyGeo, this.skyMaterial));

    // 2. Whisper-quiet silk-light atmospheric veil behind apex
    this.mistMaterial = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uAura: { value: this.targetAura.clone() },
        uPulse: { value: 0 },
      },
      vertexShader: /* glsl */ `
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec3 pos = position;
          pos.z += sin(uv.x * 5.0 + uTime * 0.22) * 1.4;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uAura;
        uniform float uPulse;
        varying vec2 vUv;
        void main() {
          float edge = smoothstep(0.0, 0.25, vUv.x) * (1.0 - smoothstep(0.75, 1.0, vUv.x));
          float vert = smoothstep(0.0, 0.35, vUv.y) * pow(1.0 - vUv.y, 1.6);
          float silk = 0.55 + 0.45 * sin(vUv.x * 9.0 + uTime * 0.25) * cos(vUv.x * 4.2 - uTime * 0.18);
          float alpha = edge * vert * silk * (0.075 + uPulse * 0.14);
          gl_FragColor = vec4(uAura * (1.6 + uPulse * 0.9), alpha);
        }
      `,
    });
    const mistMesh = new THREE.Mesh(new THREE.PlaneGeometry(52, 18, 48, 8), this.mistMaterial);
    mistMesh.position.set(0, 14.5, -30);
    mistMesh.rotation.x = 0.14;
    this.group.add(mistMesh);

    // 3. Razor-crisp pinpoint starfield
    const starCount = 720;
    const positions = new Float32Array(starCount * 3);
    const phases = new Float32Array(starCount);
    const sizes = new Float32Array(starCount);
    const opacities = new Float32Array(starCount);

    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(0.06 + Math.random() * 0.94);
      const r = 68 + Math.random() * 14;

      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi);
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

      phases[i] = Math.random() * Math.PI * 2;
      sizes[i] = 0.8 + Math.random() * 1.1;
      opacities[i] = 0.2 + Math.random() * 0.45;
    }

    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    starGeo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    starGeo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    starGeo.setAttribute('aOpacity', new THREE.BufferAttribute(opacities, 1));

    this.starMaterial = new THREE.ShaderMaterial({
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
        attribute float aOpacity;
        uniform float uTime;
        uniform float uPixelRatio;
        varying float vAlpha;
        void main() {
          float tw = 0.55 + 0.45 * sin(uTime * 1.4 + aPhase);
          vAlpha = aOpacity * tw;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = aSize * uPixelRatio * (140.0 / -mvPos.z);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: /* glsl */ `
        varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord - vec2(0.5));
          if (d > 0.5) discard;
          float core = exp(-d * d * 24.0);
          gl_FragColor = vec4(vec3(0.92, 0.96, 1.0), core * vAlpha);
        }
      `,
    });

    this.group.add(new THREE.Points(starGeo, this.starMaterial));
  }

  public setThemeColors(zenith: string, horizon: string, aura: string): void {
    this.targetZenith.set(zenith);
    this.targetHorizon.set(horizon);
    this.targetAura.set(aura);
  }

  public pulseAtmosphere(strength = 1): void {
    this.mistPulse = Math.max(this.mistPulse, strength);
  }

  public update(elapsed: number, dt: number, audioEnergy: number): void {
    const a = Math.min(1, dt * 2.5);
    (this.skyMaterial.uniforms.uZenith.value as THREE.Color).lerp(this.targetZenith, a);
    (this.skyMaterial.uniforms.uHorizon.value as THREE.Color).lerp(this.targetHorizon, a);
    (this.skyMaterial.uniforms.uAura.value as THREE.Color).lerp(this.targetAura, a);
    (this.mistMaterial.uniforms.uAura.value as THREE.Color).lerp(this.targetAura, a);

    this.mistPulse = Math.max(0, this.mistPulse - dt * 0.55);
    this.mistMaterial.uniforms.uTime.value = elapsed;
    this.mistMaterial.uniforms.uPulse.value = this.mistPulse + audioEnergy * 0.28;
    this.starMaterial.uniforms.uTime.value = elapsed;
  }
}
