import * as THREE from 'three';

export class SkyAurora {
  public readonly group = new THREE.Group();

  private readonly skyMaterial: THREE.ShaderMaterial;
  private readonly auroraMaterial: THREE.ShaderMaterial;
  private readonly starMaterial: THREE.ShaderMaterial;

  private readonly targetZenith = new THREE.Color('#040814');
  private readonly targetMid = new THREE.Color('#0b1830');
  private readonly targetHorizon = new THREE.Color('#172848');
  private readonly targetAuroraA = new THREE.Color('#24c4a2');
  private readonly targetAuroraB = new THREE.Color('#58b4ff');
  private readonly targetAuroraC = new THREE.Color('#f5be63');

  private auroraBoost = 0;

  constructor() {
    // 1. Atmospheric gradient sky dome
    const skyGeo = new THREE.SphereGeometry(85, 40, 28);
    this.skyMaterial = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uZenith: { value: this.targetZenith.clone() },
        uMid: { value: this.targetMid.clone() },
        uHorizon: { value: this.targetHorizon.clone() },
        uTreeHalo: { value: new THREE.Color('#ffb75c') },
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
        uniform vec3 uMid;
        uniform vec3 uHorizon;
        uniform vec3 uTreeHalo;
        varying vec3 vWorldPos;
        void main() {
          vec3 dir = normalize(vWorldPos);
          float h = clamp(dir.y, -0.15, 1.0);
          vec3 col = mix(uHorizon, uMid, smoothstep(-0.05, 0.28, h));
          col = mix(col, uZenith, smoothstep(0.24, 0.85, h));

          // Soft ambient horizon glow behind the tree
          float glow = exp(-length(dir.xy - vec2(0.0, 0.06)) * 3.1) * 0.14;
          col += uTreeHalo * glow * smoothstep(-0.1, 0.35, h);

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const skyMesh = new THREE.Mesh(skyGeo, this.skyMaterial);
    this.group.add(skyMesh);

    // 2. Aurora borealis curtains
    this.auroraMaterial = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uPrimary: { value: this.targetAuroraA.clone() },
        uSecondary: { value: this.targetAuroraB.clone() },
        uAccent: { value: this.targetAuroraC.clone() },
        uBoost: { value: 0 },
      },
      vertexShader: /* glsl */ `
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec3 pos = position;
          pos.z += sin(uv.x * 6.2831 + uTime * 0.28) * 2.2;
          pos.y += cos(uv.x * 4.5 - uTime * 0.22) * 1.1;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uPrimary;
        uniform vec3 uSecondary;
        uniform vec3 uAccent;
        uniform float uBoost;
        varying vec2 vUv;

        float wave(float x, float t) {
          return 0.5 + 0.5 * sin(x * 7.0 + t) * cos(x * 3.7 - t * 0.65);
        }

        void main() {
          float edgeFade = smoothstep(0.0, 0.18, vUv.x) * (1.0 - smoothstep(0.82, 1.0, vUv.x));
          float vertical = pow(1.0 - vUv.y, 1.55) * smoothstep(0.0, 0.24, vUv.y);

          float curtain1 = wave(vUv.x * 1.4, uTime * 0.42);
          float curtain2 = wave(vUv.x * 2.3 + 1.3, -uTime * 0.31);
          float streaks = 0.55 + 0.45 * sin(vUv.x * 38.0 + uTime * 0.8 + curtain1 * 3.0);

          float density = edgeFade * vertical * (0.45 + 0.55 * curtain1) * streaks;
          vec3 col = mix(uPrimary, uSecondary, curtain2);
          col = mix(col, uAccent, smoothstep(0.65, 1.0, curtain1) * 0.38);

          float alpha = density * (0.28 + uBoost * 0.36);
          gl_FragColor = vec4(col * (1.0 + uBoost * 0.55), alpha);
        }
      `,
    });

    const aurora1Geo = new THREE.PlaneGeometry(58, 17, 72, 12);
    const aurora1 = new THREE.Mesh(aurora1Geo, this.auroraMaterial);
    aurora1.position.set(-3, 18.5, -29);
    aurora1.rotation.set(0.22, 0.18, -0.05);
    this.group.add(aurora1);

    const aurora2Geo = new THREE.PlaneGeometry(52, 14, 64, 10);
    const aurora2 = new THREE.Mesh(aurora2Geo, this.auroraMaterial);
    aurora2.position.set(8, 21.5, -35);
    aurora2.rotation.set(0.28, -0.24, 0.08);
    this.group.add(aurora2);

    // 3. Twinkling upper-hemisphere starfield
    const starCount = 1100;
    const positions = new Float32Array(starCount * 3);
    const phases = new Float32Array(starCount);
    const sizes = new Float32Array(starCount);
    const colors = new Float32Array(starCount * 3);

    const starPalette = [
      new THREE.Color('#ffffff'),
      new THREE.Color('#dbeafe'),
      new THREE.Color('#fef3c7'),
      new THREE.Color('#bae6fd'),
    ];

    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(0.08 + Math.random() * 0.92); // upper sky
      const r = 64 + Math.random() * 14;

      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi);
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

      phases[i] = Math.random() * Math.PI * 2;
      sizes[i] = 1.2 + Math.random() * 2.4;

      const c = starPalette[i % starPalette.length];
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }

    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    starGeo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    starGeo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    starGeo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));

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
        attribute vec3 aColor;
        uniform float uTime;
        uniform float uPixelRatio;
        varying vec3 vColor;
        varying float vTwinkle;
        void main() {
          vColor = aColor;
          vTwinkle = 0.45 + 0.55 * sin(uTime * 1.9 + aPhase);
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = aSize * uPixelRatio * (180.0 / -mvPos.z) * (0.75 + 0.25 * vTwinkle);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vColor;
        varying float vTwinkle;
        void main() {
          float d = length(gl_PointCoord - vec2(0.5));
          if (d > 0.5) discard;
          float alpha = pow(1.0 - d * 2.0, 2.0) * vTwinkle;
          gl_FragColor = vec4(vColor, alpha);
        }
      `,
    });

    const stars = new THREE.Points(starGeo, this.starMaterial);
    this.group.add(stars);
  }

  public setThemeColors(
    zenith: string,
    mid: string,
    horizon: string,
    auroraA: string,
    auroraB: string,
    auroraC: string,
    coreGlow: string
  ): void {
    this.targetZenith.set(zenith);
    this.targetMid.set(mid);
    this.targetHorizon.set(horizon);
    this.targetAuroraA.set(auroraA);
    this.targetAuroraB.set(auroraB);
    this.targetAuroraC.set(auroraC);
    (this.skyMaterial.uniforms.uTreeHalo.value as THREE.Color).set(coreGlow);
  }

  public pulseAurora(strength = 1): void {
    this.auroraBoost = Math.max(this.auroraBoost, strength);
  }

  public update(elapsed: number, dt: number, audioEnergy: number): void {
    const lerpAlpha = Math.min(1, dt * 2.4);
    (this.skyMaterial.uniforms.uZenith.value as THREE.Color).lerp(this.targetZenith, lerpAlpha);
    (this.skyMaterial.uniforms.uMid.value as THREE.Color).lerp(this.targetMid, lerpAlpha);
    (this.skyMaterial.uniforms.uHorizon.value as THREE.Color).lerp(this.targetHorizon, lerpAlpha);

    (this.auroraMaterial.uniforms.uPrimary.value as THREE.Color).lerp(this.targetAuroraA, lerpAlpha);
    (this.auroraMaterial.uniforms.uSecondary.value as THREE.Color).lerp(this.targetAuroraB, lerpAlpha);
    (this.auroraMaterial.uniforms.uAccent.value as THREE.Color).lerp(this.targetAuroraC, lerpAlpha);

    this.auroraBoost = Math.max(0, this.auroraBoost - dt * 0.42);
    this.auroraMaterial.uniforms.uTime.value = elapsed;
    this.auroraMaterial.uniforms.uBoost.value = this.auroraBoost + audioEnergy * 0.35;

    this.starMaterial.uniforms.uTime.value = elapsed;
  }
}
