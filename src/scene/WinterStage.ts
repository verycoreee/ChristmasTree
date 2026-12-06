import * as THREE from 'three';

export class WinterStage {
  public readonly group = new THREE.Group();

  private readonly floorMaterial: THREE.ShaderMaterial;
  private readonly targetBase = new THREE.Color('#020307');
  private readonly targetRipple = new THREE.Color('#c99b56');
  private readonly targetAccent = new THREE.Color('#6bb3ff');

  private shockAge = 10;

  constructor() {
    const floorGeo = new THREE.CircleGeometry(42, 96);
    floorGeo.rotateX(-Math.PI / 2);

    this.floorMaterial = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uBaseColor: { value: this.targetBase.clone() },
        uRippleColor: { value: this.targetRipple.clone() },
        uAccentColor: { value: this.targetAccent.clone() },
        uAudioEnergy: { value: 0 },
        uShockAge: { value: 10 },
        uShockOrigin: { value: new THREE.Vector2(0, 0) },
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
        uniform float uTime;
        uniform vec3 uBaseColor;
        uniform vec3 uRippleColor;
        uniform vec3 uAccentColor;
        uniform float uAudioEnergy;
        uniform float uShockAge;
        uniform vec2 uShockOrigin;
        varying vec3 vWorldPos;

        void main() {
          float r = length(vWorldPos.xz);

          // Center light pool reflected on obsidian water/glass
          float pool = exp(-r * r * 0.16) * (0.22 + uAudioEnergy * 0.18);
          float innerGlow = exp(-r * r * 0.85) * 0.16;

          // Whisper-thin concentric water ripples drifting outward
          float wave1 = sin(r * 4.2 - uTime * 0.85);
          float ringLine = smoothstep(0.92, 0.995, wave1) * exp(-r * 0.24) * 0.14;

          float wave2 = sin(r * 2.1 - uTime * 0.42 + 1.2);
          float ringLine2 = smoothstep(0.95, 0.998, wave2) * exp(-r * 0.18) * 0.08;

          // Interactive expanding shockwave ring
          float shock = 0.0;
          if (uShockAge < 2.6) {
            float dShock = length(vWorldPos.xz - uShockOrigin);
            float front = uShockAge * 5.2;
            float band = exp(-pow((dShock - front) * 2.2, 2.0));
            shock = band * (1.0 - uShockAge / 2.6) * 0.45;
          }

          vec3 col = uBaseColor;
          col += uRippleColor * (pool + ringLine + shock);
          col += uAccentColor * (innerGlow * 0.45 + ringLine2 + shock * 0.4);

          float edgeFade = 1.0 - smoothstep(14.0, 40.0, r);
          gl_FragColor = vec4(col, edgeFade * 0.92);
        }
      `,
    });

    const floorMesh = new THREE.Mesh(floorGeo, this.floorMaterial);
    floorMesh.position.y = -0.02;
    this.group.add(floorMesh);
  }

  public setThemeColors(baseHex: string, rippleHex: string, accentHex: string): void {
    this.targetBase.set(baseHex);
    this.targetRipple.set(rippleHex);
    this.targetAccent.set(accentHex);
  }

  public triggerRipple(originX = 0, originZ = 0): void {
    this.shockAge = 0;
    (this.floorMaterial.uniforms.uShockOrigin.value as THREE.Vector2).set(originX, originZ);
  }

  public update(elapsed: number, dt: number, audioEnergy: number): void {
    const a = Math.min(1, dt * 2.6);
    (this.floorMaterial.uniforms.uBaseColor.value as THREE.Color).lerp(this.targetBase, a);
    (this.floorMaterial.uniforms.uRippleColor.value as THREE.Color).lerp(this.targetRipple, a);
    (this.floorMaterial.uniforms.uAccentColor.value as THREE.Color).lerp(this.targetAccent, a);

    this.shockAge = Math.min(10, this.shockAge + dt);
    this.floorMaterial.uniforms.uTime.value = elapsed;
    this.floorMaterial.uniforms.uAudioEnergy.value = audioEnergy;
    this.floorMaterial.uniforms.uShockAge.value = this.shockAge;
  }
}
