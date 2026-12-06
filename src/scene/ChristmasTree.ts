import * as THREE from 'three';
import {
  OrnamentStyle,
  STARTER_WISHES,
  ThemeConfig,
  WishItem,
} from '../config/themes';

export interface OrnamentRecord {
  pivot: THREE.Group;
  bodyMesh: THREE.Mesh;
  material: THREE.MeshPhysicalMaterial;
  glowSprite: THREE.Sprite | null;
  wish: WishItem | null;
  seedIndex: number;
  basePos: THREE.Vector3;
  scatterPos: THREE.Vector3;
  hoverAmount: number;
  scaleSpring: number;
  bobPhase: number;
  angleX: number;
  angleZ: number;
  velX: number;
  velZ: number;
}

interface FlyingWish {
  record: OrnamentRecord;
  startPos: THREE.Vector3;
  controlPos: THREE.Vector3;
  endPos: THREE.Vector3;
  progress: number;
  duration: number;
  trailTimer: number;
  onLanded?: () => void;
}

interface BurstParticle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  r: number;
  g: number;
  b: number;
  life: number;
  maxLife: number;
}

const PARTICLE_COUNT = 22000;
const REFLECTION_COUNT = 5000;
const INITIAL_ORNAMENTS = 22;
const MAX_BURST_PARTICLES = 360;

export class ChristmasTree {
  public readonly group = new THREE.Group();
  public readonly ornamentHitTargets: THREE.Object3D[] = [];
  public readonly starHitTargets: THREE.Object3D[] = [];
  public readonly ornaments: OrnamentRecord[] = [];

  private particleMat!: THREE.ShaderMaterial;
  private reflectionMat!: THREE.ShaderMaterial;
  private ribbonMat!: THREE.ShaderMaterial;

  private crownStarGroup = new THREE.Group();
  private starCoreMat!: THREE.MeshPhysicalMaterial;
  private starFlareMat!: THREE.ShaderMaterial;
  private starFlareMesh!: THREE.Mesh;
  private starSpinBoost = 0;

  private targetPrimary = new THREE.Color('#fff8ea');
  private targetSecondary = new THREE.Color('#dfad66');
  private targetAccent = new THREE.Color('#6bb3ff');
  private targetRibbon = new THREE.Color('#f3d49b');
  private targetOrbMetal = new THREE.Color('#e9c88c');
  private targetOrbEmissive = new THREE.Color('#b9833a');
  private targetStarColor = new THREE.Color('#fff5dd');

  private morphValue = 1.0; // Materializes from 1 -> 0 on load
  private morphTarget = 0.0;
  private morphVelocity = 0.0;
  private dispersed = false;

  private cascadeTime = -10;
  private anchorSlots: { pos: THREE.Vector3; scatterPos: THREE.Vector3; used: boolean }[] = [];
  private flyingWishes: FlyingWish[] = [];

  private burstPool: BurstParticle[] = [];
  private burstGeo!: THREE.BufferGeometry;
  private burstPositions = new Float32Array(MAX_BURST_PARTICLES * 3);
  private burstColors = new Float32Array(MAX_BURST_PARTICLES * 3);

  private readonly tmpVec = new THREE.Vector3();
  private readonly glowTex: THREE.CanvasTexture;

  constructor(initialTheme: ThemeConfig) {
    this.glowTex = this.createSoftOrbGlowTexture();
    this.applyThemeImmediate(initialTheme);

    this.buildParticleSculpture();
    this.buildSilkRibbons();
    this.buildAnchorSlots();
    this.buildInitialOrnaments(initialTheme);
    this.buildCrownNorthStar();
    this.buildBurstSystem();
  }

  public static radiusAt(t: number): number {
    return (
      2.45 *
      Math.pow(Math.max(0.015, 1 - t), 0.9) *
      (0.87 + 0.13 * Math.sin(t * 7.0 * Math.PI))
    );
  }

  public setTheme(theme: ThemeConfig): void {
    this.targetPrimary.set(theme.particlePrimary);
    this.targetSecondary.set(theme.particleSecondary);
    this.targetAccent.set(theme.particleAccent);
    this.targetRibbon.set(theme.ribbonColor);
    this.targetOrbMetal.set(theme.orbMetalColor);
    this.targetOrbEmissive.set(theme.orbEmissiveColor);
    this.targetStarColor.set(theme.starColor);
  }

  public setDispersed(dispersed: boolean): void {
    this.dispersed = dispersed;
    this.morphTarget = dispersed ? 1.0 : 0.0;
  }

  public isDispersed(): boolean {
    return this.dispersed;
  }

  public getWishOrnament(wishId: string): OrnamentRecord | undefined {
    return this.ornaments.find((o) => o.wish?.id === wishId);
  }

  public nudgeOrnament(record: OrnamentRecord, strength = 1.0): void {
    record.velX += (Math.random() - 0.5) * 3.4 * strength;
    record.velZ += (Math.random() - 0.5) * 3.4 * strength;
  }

  public triggerStarFinale(): THREE.Vector3 {
    this.starSpinBoost = 7.0;
    this.cascadeTime = 0;
    const apex = new THREE.Vector3();
    this.crownStarGroup.getWorldPosition(apex);
    this.emitBurst(
      apex,
      95,
      [
        '#' + this.targetPrimary.getHexString(),
        '#' + this.targetSecondary.getHexString(),
        '#' + this.targetAccent.getHexString(),
      ],
      3.8
    );
    return apex;
  }

  public emitBurst(
    origin: THREE.Vector3,
    count: number,
    palette: string[],
    speedScale = 2.4
  ): void {
    for (let i = 0; i < count; i++) {
      if (this.burstPool.length >= MAX_BURST_PARTICLES) {
        this.burstPool.shift();
      }
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(Math.random() * 2 - 1);
      const spd = (0.4 + Math.random() * 0.8) * speedScale;
      const c = new THREE.Color(palette[i % palette.length]);

      this.burstPool.push({
        x: origin.x,
        y: origin.y,
        z: origin.z,
        vx: Math.sin(phi) * Math.cos(theta) * spd,
        vy: Math.cos(phi) * spd * 0.78 + 0.7,
        vz: Math.sin(phi) * Math.sin(theta) * spd,
        r: c.r * 1.35,
        g: c.g * 1.35,
        b: c.b * 1.35,
        life: 0,
        maxLife: 0.72 + Math.random() * 0.65,
      });
    }
  }

  public attachWishInstant(wish: WishItem): OrnamentRecord | null {
    const slot = this.takeAvailableSlot();
    if (!slot) return null;
    return this.createOrnament(
      slot.pos,
      slot.scatterPos,
      wish.color,
      wish.style,
      wish,
      this.ornaments.length
    );
  }

  public launchWishOrnament(wish: WishItem, onLanded?: () => void): void {
    const fallbackAngle = Math.random() * Math.PI * 2;
    const fallbackPos = new THREE.Vector3(
      Math.cos(fallbackAngle) * 1.4,
      2.6 + Math.random() * 2.2,
      Math.sin(fallbackAngle) * 1.4
    );
    const slot = this.takeAvailableSlot() ?? {
      pos: fallbackPos,
      scatterPos: fallbackPos.clone().multiplyScalar(2.4),
      used: true,
    };

    const startPos = new THREE.Vector3((Math.random() - 0.5) * 1.2, 0.45, 3.4);
    const controlPos = new THREE.Vector3(
      (startPos.x + slot.pos.x) * 0.5 + (slot.pos.x >= 0 ? 1.1 : -1.1),
      Math.max(startPos.y, slot.pos.y) + 2.0,
      Math.max(startPos.z, slot.pos.z) + 1.3
    );

    const record = this.createOrnament(
      startPos,
      slot.scatterPos,
      wish.color,
      wish.style,
      wish,
      this.ornaments.length
    );

    this.flyingWishes.push({
      record,
      startPos,
      controlPos,
      endPos: slot.pos.clone(),
      progress: 0,
      duration: 1.15,
      trailTimer: 0,
      onLanded,
    });
  }

  public update(
    elapsed: number,
    dt: number,
    audio: { bass: number; mid: number; high: number; overall: number },
    pointer3D: THREE.Vector3,
    pointerActive: boolean,
    cameraPos: THREE.Vector3
  ): void {
    this.lerpThemeColors(dt);

    // Critically-damped spring morph (tree <-> galaxy)
    const springK = 18.0;
    const damp = 8.4;
    const force = (this.morphTarget - this.morphValue) * springK - this.morphVelocity * damp;
    this.morphVelocity += force * dt;
    this.morphValue = THREE.MathUtils.clamp(this.morphValue + this.morphVelocity * dt, 0, 1);

    // Cascade light wave
    let cascadeY = -10;
    let cascadeStrength = 0;
    if (this.cascadeTime >= 0) {
      this.cascadeTime += dt;
      cascadeY = 7.35 - (this.cascadeTime / 2.1) * 7.4;
      cascadeStrength = Math.max(0, 1 - this.cascadeTime / 2.2);
      if (this.cascadeTime > 2.3) {
        this.cascadeTime = -10;
      }
    }

    // Update GPU particle uniforms
    const u = this.particleMat.uniforms;
    u.uTime.value = elapsed;
    u.uMorph.value = this.morphValue;
    (u.uPointer3D.value as THREE.Vector3).copy(pointer3D);
    u.uPointerActive.value += ((pointerActive ? 1.0 : 0.0) - u.uPointerActive.value) * Math.min(1, dt * 8.0);
    u.uCascadeY.value = cascadeY;
    u.uCascadeStrength.value = cascadeStrength;
    u.uAudioBass.value = audio.bass;
    u.uAudioHigh.value = audio.high;

    // Mirror reflection particles
    const ru = this.reflectionMat.uniforms;
    ru.uTime.value = elapsed;
    ru.uMorph.value = this.morphValue;
    ru.uAudioBass.value = audio.bass;

    // Silk ribbons
    this.ribbonMat.uniforms.uTime.value = elapsed;
    this.ribbonMat.uniforms.uMorph.value = this.morphValue;
    this.ribbonMat.uniforms.uAudioOverall.value = audio.overall;

    // Ornaments levitation, hover scale, & morph sync
    for (const orn of this.ornaments) {
      const stiffness = 20;
      const damping = Math.pow(0.14, dt);
      orn.velX += -stiffness * orn.angleX * dt;
      orn.velZ += -stiffness * orn.angleZ * dt;
      orn.velX *= damping;
      orn.velZ *= damping;
      orn.angleX += orn.velX * dt;
      orn.angleZ += orn.velZ * dt;
      orn.pivot.rotation.x = orn.angleX;
      orn.pivot.rotation.z = orn.angleZ;

      const isFlying = this.flyingWishes.some((fw) => fw.record === orn);
      if (!isFlying) {
        this.tmpVec.lerpVectors(orn.basePos, orn.scatterPos, this.morphValue);
        this.tmpVec.y += Math.sin(elapsed * 1.4 + orn.bobPhase) * 0.045;
        orn.pivot.position.copy(this.tmpVec);
      }

      const targetScale = 1.0 + orn.hoverAmount * 0.24;
      orn.scaleSpring += (targetScale - orn.scaleSpring) * Math.min(1, dt * 12);
      orn.pivot.scale.setScalar(orn.scaleSpring);

      const baseEmissive = orn.wish ? 0.42 : 0.14;
      orn.material.emissiveIntensity +=
        (baseEmissive + orn.hoverAmount * 0.65 - orn.material.emissiveIntensity) *
        Math.min(1, dt * 10);

      if (orn.glowSprite) {
        const pulse = 0.62 + 0.16 * Math.sin(elapsed * 2.2 + orn.bobPhase) + orn.hoverAmount * 0.3;
        orn.glowSprite.material.opacity = pulse;
      }

      orn.hoverAmount = Math.max(0, orn.hoverAmount - dt * 3.5);
    }

    this.updateFlyingWishes(dt);

    // Optical Crown North Star (billboard flare + rotating crystal core)
    this.starSpinBoost = Math.max(0, this.starSpinBoost - dt * 2.6);
    this.crownStarGroup.position.y = THREE.MathUtils.lerp(7.32, 8.6, this.morphValue);
    const starCore = this.crownStarGroup.children[0];
    if (starCore) {
      starCore.rotation.y += dt * (0.55 + this.starSpinBoost);
      starCore.rotation.z = Math.sin(elapsed * 0.8) * 0.08;
    }
    this.starFlareMesh.lookAt(cameraPos);
    this.starFlareMat.uniforms.uTime.value = elapsed;
    this.starFlareMat.uniforms.uBoost.value = this.starSpinBoost * 0.16 + audio.overall * 0.45;

    this.updateBurstPool(dt);
  }

  private applyThemeImmediate(theme: ThemeConfig): void {
    this.targetPrimary.set(theme.particlePrimary);
    this.targetSecondary.set(theme.particleSecondary);
    this.targetAccent.set(theme.particleAccent);
    this.targetRibbon.set(theme.ribbonColor);
    this.targetOrbMetal.set(theme.orbMetalColor);
    this.targetOrbEmissive.set(theme.orbEmissiveColor);
    this.targetStarColor.set(theme.starColor);
  }

  private lerpThemeColors(dt: number): void {
    const a = Math.min(1, dt * 2.6);
    const u = this.particleMat.uniforms;
    (u.uPrimary.value as THREE.Color).lerp(this.targetPrimary, a);
    (u.uSecondary.value as THREE.Color).lerp(this.targetSecondary, a);
    (u.uAccent.value as THREE.Color).lerp(this.targetAccent, a);

    const ru = this.reflectionMat.uniforms;
    (ru.uPrimary.value as THREE.Color).lerp(this.targetPrimary, a);
    (ru.uSecondary.value as THREE.Color).lerp(this.targetSecondary, a);

    (this.ribbonMat.uniforms.uColor.value as THREE.Color).lerp(this.targetRibbon, a);

    this.starCoreMat.color.lerp(this.targetStarColor, a);
    this.starCoreMat.emissive.lerp(this.targetSecondary, a);
    (this.starFlareMat.uniforms.uColor.value as THREE.Color).lerp(this.targetStarColor, a);
    (this.starFlareMat.uniforms.uAccent.value as THREE.Color).lerp(this.targetAccent, a);

    for (const orn of this.ornaments) {
      if (!orn.wish) {
        orn.material.color.lerp(this.targetOrbMetal, a);
        orn.material.emissive.lerp(this.targetOrbEmissive, a);
      }
    }
  }

  private buildParticleSculpture(): void {
    const positions = new Float32Array(PARTICLE_COUNT * 3);
    const scatterPos = new Float32Array(PARTICLE_COUNT * 3);
    const scales = new Float32Array(PARTICLE_COUNT);
    const phases = new Float32Array(PARTICLE_COUNT);
    const colorMix = new Float32Array(PARTICLE_COUNT);
    const layers = new Float32Array(PARTICLE_COUNT);

    // Mirror reflection subset (first REFLECTION_COUNT helix/canopy particles)
    const reflPos = new Float32Array(REFLECTION_COUNT * 3);
    const reflScatter = new Float32Array(REFLECTION_COUNT * 3);
    const reflScale = new Float32Array(REFLECTION_COUNT);
    const reflPhase = new Float32Array(REFLECTION_COUNT);
    const reflMix = new Float32Array(REFLECTION_COUNT);

    const goldenAngle = Math.PI * (3 - Math.sqrt(5));

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      let layer = 0;
      if (i >= 18800) layer = 2;
      else if (i >= 10000) layer = 1;

      // Surface-area balanced t distribution so upper cone stays crisp & uncrowded
      const rand = Math.random();
      const t = layer === 0 ? 1 - Math.pow(1 - rand, 0.66) : 1 - Math.sqrt(1 - rand * 0.992);
      const y = 0.08 + t * 7.04;
      const baseR = ChristmasTree.radiusAt(t);

      let px = 0;
      let pz = 0;
      let mixVal = 0.35;
      let sc = 1.0;

      if (layer === 0) {
        // Double-helix sculptural light streams
        const strand = i % 2;
        const theta = t * Math.PI * 2 * 6.5 + strand * Math.PI + (Math.random() - 0.5) * 0.26;
        const r = baseR * (0.93 + (Math.random() - 0.5) * 0.14);
        px = Math.cos(theta) * r;
        pz = Math.sin(theta) * r;
        mixVal = Math.random() < 0.35 ? 0.08 : 0.45 + Math.random() * 0.25;
        sc = 1.25 + Math.random() * 1.5;
      } else if (layer === 1) {
        // Translucent crystalline canopy veil
        const radialBias = Math.pow(Math.random(), 0.45);
        const r = baseR * (0.28 + radialBias * 0.74);
        const theta = i * goldenAngle + (Math.random() - 0.5) * 0.4;
        px = Math.cos(theta) * r;
        pz = Math.sin(theta) * r;
        mixVal = radialBias > 0.86 ? 0.82 : 0.25 + Math.random() * 0.45;
        sc = 0.85 + Math.random() * 1.15;
      } else {
        // Out-of-focus cinema bokeh halo around silhouette
        const r = baseR * (1.04 + Math.random() * 0.48);
        const theta = Math.random() * Math.PI * 2;
        px = Math.cos(theta) * r;
        pz = Math.sin(theta) * r;
        mixVal = Math.random() < 0.55 ? 0.88 : 0.5;
        sc = 2.6 + Math.random() * 2.8;
      }

      positions[i * 3] = px;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = pz;

      // Swirling galaxy scatter coordinate
      const gTheta = Math.random() * Math.PI * 2;
      const gPhi = Math.acos(Math.random() * 2 - 1);
      const gRadius = 4.2 + Math.random() * 8.4;
      scatterPos[i * 3] = Math.sin(gPhi) * Math.cos(gTheta) * gRadius;
      scatterPos[i * 3 + 1] = 3.8 + Math.cos(gPhi) * gRadius * 0.65;
      scatterPos[i * 3 + 2] = Math.sin(gPhi) * Math.sin(gTheta) * gRadius;

      scales[i] = sc;
      phases[i] = Math.random() * Math.PI * 2;
      colorMix[i] = mixVal;
      layers[i] = layer;

      if (i < REFLECTION_COUNT) {
        reflPos[i * 3] = px;
        reflPos[i * 3 + 1] = -y * 0.55 - 0.04;
        reflPos[i * 3 + 2] = pz;

        reflScatter[i * 3] = scatterPos[i * 3];
        reflScatter[i * 3 + 1] = -Math.abs(scatterPos[i * 3 + 1]) * 0.35 - 0.1;
        reflScatter[i * 3 + 2] = scatterPos[i * 3 + 2];

        reflScale[i] = sc * 1.1;
        reflPhase[i] = phases[i];
        reflMix[i] = mixVal;
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aScatterPos', new THREE.BufferAttribute(scatterPos, 3));
    geo.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geo.setAttribute('aColorMix', new THREE.BufferAttribute(colorMix, 1));
    geo.setAttribute('aLayer', new THREE.BufferAttribute(layers, 1));

    this.particleMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uMorph: { value: this.morphValue },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
        uPrimary: { value: this.targetPrimary.clone() },
        uSecondary: { value: this.targetSecondary.clone() },
        uAccent: { value: this.targetAccent.clone() },
        uPointer3D: { value: new THREE.Vector3() },
        uPointerActive: { value: 0 },
        uCascadeY: { value: -10 },
        uCascadeStrength: { value: 0 },
        uAudioBass: { value: 0 },
        uAudioHigh: { value: 0 },
      },
      vertexShader: /* glsl */ `
        attribute vec3 aScatterPos;
        attribute float aScale;
        attribute float aPhase;
        attribute float aColorMix;
        attribute float aLayer;

        uniform float uTime;
        uniform float uMorph;
        uniform float uPixelRatio;
        uniform vec3 uPointer3D;
        uniform float uPointerActive;
        uniform float uCascadeY;
        uniform float uCascadeStrength;
        uniform float uAudioBass;
        uniform float uAudioHigh;

        varying float vColorMix;
        varying float vAlpha;
        varying float vLayer;
        varying float vBoost;

        void main() {
          // Helical swirl transition during morph
          vec3 pos = mix(position, aScatterPos, uMorph);
          float swirlAngle = sin(uMorph * 3.14159) * (1.8 - pos.y * 0.14);
          float cs = cos(swirlAngle);
          float sn = sin(swirlAngle);
          pos.xz = mat2(cs, -sn, sn, cs) * pos.xz;

          // Gentle organic breathing & audio pulse
          float breath = 1.0 + sin(uTime * 1.45 + aPhase) * 0.014 + uAudioBass * 0.045;
          pos.xz *= breath;
          pos.y += sin(uTime * 1.1 + aPhase * 1.7) * 0.025;

          // 3D magnetic cursor ripple
          float pointerGlow = 0.0;
          if (uPointerActive > 0.01) {
            vec3 toParticle = pos - uPointer3D;
            float dist = length(toParticle);
            float influence = smoothstep(1.85, 0.0, dist) * uPointerActive;
            if (influence > 0.001) {
              vec3 dir = normalize(toParticle + vec3(0.0001));
              vec3 tangent = normalize(cross(vec3(0.0, 1.0, 0.0), dir) + vec3(0.001));
              pos += (dir * 0.42 + tangent * 0.36) * influence;
              pointerGlow = influence;
            }
          }

          // Top-to-bottom cascade wave
          float cascadeGlow = 0.0;
          if (uCascadeStrength > 0.001) {
            float dWave = abs(position.y - uCascadeY);
            cascadeGlow = exp(-dWave * dWave * 2.2) * uCascadeStrength * 1.4;
          }

          float twinkle = 0.62 + 0.38 * sin(uTime * 2.4 + aPhase * 3.1);
          float apexCalm = 0.52 + 0.48 * smoothstep(7.15, 4.2, position.y);
          vColorMix = aColorMix;
          vLayer = aLayer;
          vBoost = pointerGlow * 1.1 + cascadeGlow + uAudioHigh * 0.45;
          vAlpha = (aLayer > 1.5 ? 0.32 : 0.72) * twinkle * apexCalm * (1.0 - uMorph * 0.25);

          vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
          float sizeBoost = 1.0 + pointerGlow * 0.55 + cascadeGlow * 0.4;
          gl_PointSize = aScale * sizeBoost * uPixelRatio * (34.0 / max(1.0, -mvPos.z));
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uPrimary;
        uniform vec3 uSecondary;
        uniform vec3 uAccent;

        varying float vColorMix;
        varying float vAlpha;
        varying float vLayer;
        varying float vBoost;

        void main() {
          float d = length(gl_PointCoord - vec2(0.5));
          if (d > 0.5) discard;

          float glow;
          if (vLayer > 1.5) {
            // Soft cinema out-of-focus bokeh circle
            glow = smoothstep(0.5, 0.14, d) * 0.65;
          } else {
            // Crisp pinpoint star core + Gaussian optical halo
            glow = exp(-d * d * 18.0) * 0.82 + exp(-d * d * 4.5) * 0.32;
          }

          vec3 col = mix(uPrimary, uSecondary, smoothstep(0.0, 0.65, vColorMix));
          col = mix(col, uAccent, smoothstep(0.65, 1.0, vColorMix));
          col *= (1.0 + vBoost * 0.85);

          gl_FragColor = vec4(col, glow * vAlpha);
        }
      `,
    });

    const points = new THREE.Points(geo, this.particleMat);
    points.frustumCulled = false;
    this.group.add(points);

    // Mirrored particle reflection below y=0
    const reflGeo = new THREE.BufferGeometry();
    reflGeo.setAttribute('position', new THREE.BufferAttribute(reflPos, 3));
    reflGeo.setAttribute('aScatterPos', new THREE.BufferAttribute(reflScatter, 3));
    reflGeo.setAttribute('aScale', new THREE.BufferAttribute(reflScale, 1));
    reflGeo.setAttribute('aPhase', new THREE.BufferAttribute(reflPhase, 1));
    reflGeo.setAttribute('aColorMix', new THREE.BufferAttribute(reflMix, 1));

    this.reflectionMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uMorph: { value: this.morphValue },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
        uPrimary: { value: this.targetPrimary.clone() },
        uSecondary: { value: this.targetSecondary.clone() },
        uAudioBass: { value: 0 },
      },
      vertexShader: /* glsl */ `
        attribute vec3 aScatterPos;
        attribute float aScale;
        attribute float aPhase;
        attribute float aColorMix;
        uniform float uTime;
        uniform float uMorph;
        uniform float uPixelRatio;
        uniform float uAudioBass;
        varying float vColorMix;
        varying float vAlpha;
        void main() {
          vec3 pos = mix(position, aScatterPos, uMorph);
          float depthFade = exp(pos.y * 0.95);
          float ripple = sin(length(pos.xz) * 4.5 - uTime * 1.4) * 0.03;
          pos.x += ripple;
          vColorMix = aColorMix;
          vAlpha = 0.22 * depthFade * (1.0 - uMorph * 0.8) * (0.85 + uAudioBass * 0.4);
          vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
          gl_PointSize = aScale * uPixelRatio * (34.0 / max(1.0, -mvPos.z));
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uPrimary;
        uniform vec3 uSecondary;
        varying float vColorMix;
        varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord - vec2(0.5));
          if (d > 0.5) discard;
          float glow = exp(-d * d * 10.0) * 0.7;
          vec3 col = mix(uPrimary, uSecondary, vColorMix);
          gl_FragColor = vec4(col, glow * vAlpha);
        }
      `,
    });

    const reflPoints = new THREE.Points(reflGeo, this.reflectionMat);
    reflPoints.frustumCulled = false;
    this.group.add(reflPoints);
  }

  private buildSilkRibbons(): void {
    this.ribbonMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uMorph: { value: this.morphValue },
        uColor: { value: this.targetRibbon.clone() },
        uAudioOverall: { value: 0 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vNormalView;
        varying vec3 vViewDir;
        void main() {
          vUv = uv;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vNormalView = normalize(normalMatrix * normal);
          vViewDir = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uMorph;
        uniform vec3 uColor;
        uniform float uAudioOverall;
        varying vec2 vUv;
        varying vec3 vNormalView;
        varying vec3 vViewDir;

        void main() {
          float fresnel = pow(1.0 - abs(dot(vNormalView, vViewDir)), 1.4);
          float pulse = 0.55 + 0.45 * sin(vUv.x * 16.0 - uTime * 2.2);
          float edgeFade = smoothstep(0.0, 0.08, vUv.x) * (1.0 - smoothstep(0.92, 1.0, vUv.x));
          float crossFade = sin(vUv.y * 3.14159);
          float alpha = (0.16 + fresnel * 0.28 + uAudioOverall * 0.12) * pulse * edgeFade * crossFade * (1.0 - uMorph);
          gl_FragColor = vec4(uColor * (1.1 + pulse * 0.45), alpha);
        }
      `,
    });

    const ribbonCount = 2;
    for (let s = 0; s < ribbonCount; s++) {
      const segments = 180;
      const phaseOffset = s * Math.PI;
      const vertices: number[] = [];
      const uvs: number[] = [];
      const indices: number[] = [];

      for (let i = 0; i <= segments; i++) {
        const t = i / segments;
        const y = 0.25 + t * 6.72;
        const r = ChristmasTree.radiusAt(t) * 1.01;
        const theta = t * Math.PI * 2 * 3.5 + phaseOffset;
        const halfW = THREE.MathUtils.lerp(0.055, 0.008, t);

        const cx = Math.cos(theta) * r;
        const cz = Math.sin(theta) * r;
        const nx = Math.cos(theta);
        const nz = Math.sin(theta);

        vertices.push(cx - nx * 0.01, y - halfW, cz - nz * 0.01);
        vertices.push(cx + nx * 0.01, y + halfW, cz + nz * 0.01);
        uvs.push(t, 0, t, 1);

        if (i < segments) {
          const base = i * 2;
          indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
        }
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geo.setIndex(indices);
      geo.computeVertexNormals();

      const ribbon = new THREE.Mesh(geo, this.ribbonMat);
      this.group.add(ribbon);
    }
  }

  private buildAnchorSlots(): void {
    const total = INITIAL_ORNAMENTS + 24;
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < total; i++) {
      const t = 0.1 + (i / total) * 0.78;
      const y = 0.9 + t * 5.45;
      const r = ChristmasTree.radiusAt(t) * 0.92;
      const theta = i * goldenAngle + 0.6;
      const pos = new THREE.Vector3(Math.cos(theta) * r, y, Math.sin(theta) * r);
      const scatterPos = pos.clone().multiplyScalar(2.1);
      scatterPos.y += 0.6;
      this.anchorSlots.push({ pos, scatterPos, used: false });
    }
  }

  private takeAvailableSlot(): { pos: THREE.Vector3; scatterPos: THREE.Vector3; used: boolean } | undefined {
    const free = this.anchorSlots.filter((s) => !s.used);
    if (free.length === 0) return undefined;
    const mid = free.filter((s) => s.pos.y >= 2.0 && s.pos.y <= 5.2);
    const pool = mid.length > 0 ? mid : free;
    const picked = pool[Math.floor(Math.random() * pool.length)];
    picked.used = true;
    return picked;
  }

  private buildInitialOrnaments(theme: ThemeConfig): void {
    const spacing = Math.floor(INITIAL_ORNAMENTS / STARTER_WISHES.length);
    const starterMap = new Map<number, WishItem>();
    STARTER_WISHES.forEach((w, idx) => starterMap.set(idx * spacing + 1, w));

    for (let i = 0; i < INITIAL_ORNAMENTS; i++) {
      const slot = this.anchorSlots[i];
      if (!slot) continue;
      slot.used = true;

      const wish = starterMap.get(i) ?? null;
      const color = wish ? wish.color : theme.orbMetalColor;
      const style: OrnamentStyle = wish
        ? wish.style
        : i % 3 === 0
          ? 'crystal'
          : 'bauble';

      this.createOrnament(slot.pos, slot.scatterPos, color, style, wish, i);
    }
  }

  private createOrnament(
    anchorPos: THREE.Vector3,
    scatterPos: THREE.Vector3,
    colorHex: string,
    style: OrnamentStyle,
    wish: WishItem | null,
    seedIndex: number
  ): OrnamentRecord {
    const pivot = new THREE.Group();
    pivot.position.copy(anchorPos);

    let geo: THREE.BufferGeometry;
    if (style === 'crystal') {
      geo = new THREE.OctahedronGeometry(0.105, 0);
      geo.scale(0.84, 1.42, 0.84);
    } else if (style === 'star') {
      geo = this.createMiniStarGeometry(0.12, 0.052, 0.032);
    } else {
      geo = new THREE.SphereGeometry(wish ? 0.125 : 0.105, 28, 22);
    }

    const col = new THREE.Color(colorHex);
    const mat = new THREE.MeshPhysicalMaterial({
      color: col,
      emissive: wish ? col.clone() : this.targetOrbEmissive.clone(),
      emissiveIntensity: wish ? 0.42 : 0.14,
      metalness: 0.9,
      roughness: 0.06,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      iridescence: 0.75,
      iridescenceIOR: 1.35,
    });

    const bodyMesh = new THREE.Mesh(geo, mat);
    pivot.add(bodyMesh);

    let glowSprite: THREE.Sprite | null = null;
    if (wish) {
      const sm = new THREE.SpriteMaterial({
        map: this.glowTex,
        color: col.clone(),
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      glowSprite = new THREE.Sprite(sm);
      glowSprite.scale.set(0.7, 0.7, 1);
      pivot.add(glowSprite);
    }

    const record: OrnamentRecord = {
      pivot,
      bodyMesh,
      material: mat,
      glowSprite,
      wish,
      seedIndex,
      basePos: anchorPos.clone(),
      scatterPos: scatterPos.clone(),
      hoverAmount: 0,
      scaleSpring: 1.0,
      bobPhase: Math.random() * Math.PI * 2,
      angleX: 0,
      angleZ: 0,
      velX: 0,
      velZ: 0,
    };

    bodyMesh.userData.interactiveType = 'ornament';
    bodyMesh.userData.ornamentRef = record;

    this.ornamentHitTargets.push(bodyMesh);
    this.ornaments.push(record);
    this.group.add(pivot);
    return record;
  }

  private createMiniStarGeometry(outerR: number, innerR: number, depth: number): THREE.BufferGeometry {
    const shape = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    }
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.01,
      bevelSegments: 2,
    });
    geo.center();
    return geo;
  }

  private buildCrownNorthStar(): void {
    this.crownStarGroup.position.set(0, 7.32, 0);

    this.starCoreMat = new THREE.MeshPhysicalMaterial({
      color: this.targetStarColor.clone(),
      emissive: this.targetSecondary.clone(),
      emissiveIntensity: 1.35,
      metalness: 0.92,
      roughness: 0.06,
      clearcoat: 1.0,
      iridescence: 0.8,
    });

    const diamond = new THREE.Mesh(new THREE.OctahedronGeometry(0.145, 0), this.starCoreMat);
    diamond.scale.set(0.85, 1.35, 0.85);
    diamond.userData.interactiveType = 'star';
    this.crownStarGroup.add(diamond);
    this.starHitTargets.push(diamond);

    // Anamorphic optical starflare plane (sharp cinema diffraction spikes + circular halo)
    this.starFlareMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uBoost: { value: 0 },
        uColor: { value: this.targetStarColor.clone() },
        uAccent: { value: this.targetAccent.clone() },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uBoost;
        uniform vec3 uColor;
        uniform vec3 uAccent;
        varying vec2 vUv;

        void main() {
          vec2 p = (vUv - 0.5) * 2.0;
          float r = length(p);
          if (r > 1.0) discard;

          float pulse = 0.92 + 0.08 * sin(uTime * 2.2);

          // Intense optical core + circular lens halo
          float core = exp(-r * r * 36.0) * 1.4;
          float halo = exp(-r * r * 5.2) * 0.36;

          // Anamorphic horizontal + vertical diffraction needles
          float hNeedle = exp(-abs(p.y) * 34.0) * exp(-abs(p.x) * 2.8) * 1.15;
          float vNeedle = exp(-abs(p.x) * 38.0) * exp(-abs(p.y) * 3.4) * 0.85;

          // Subtle 45-degree optical spikes
          vec2 d1 = vec2(p.x + p.y, p.x - p.y) * 0.7071;
          float diagA = exp(-abs(d1.y) * 44.0) * exp(-abs(d1.x) * 6.5) * 0.42;
          float diagB = exp(-abs(d1.x) * 44.0) * exp(-abs(d1.y) * 6.5) * 0.42;

          float energy = (core + halo + hNeedle + vNeedle + diagA + diagB) * (pulse + uBoost);
          float edgeFade = smoothstep(1.0, 0.55, r);

          vec3 col = mix(uColor, uAccent, smoothstep(0.15, 0.8, r) * 0.35);
          gl_FragColor = vec4(col * energy, clamp(energy * edgeFade, 0.0, 1.0));
        }
      `,
    });

    this.starFlareMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 2.5), this.starFlareMat);
    this.starFlareMesh.userData.interactiveType = 'star';
    this.crownStarGroup.add(this.starFlareMesh);
    this.starHitTargets.push(this.starFlareMesh);

    this.group.add(this.crownStarGroup);
  }

  private createSoftOrbGlowTexture(): THREE.CanvasTexture {
    const size = 64;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d')!;
    const half = size / 2;
    const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
    grad.addColorStop(0, 'rgba(255,255,255,0.95)');
    grad.addColorStop(0.32, 'rgba(255,255,255,0.35)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private updateFlyingWishes(dt: number): void {
    for (let i = this.flyingWishes.length - 1; i >= 0; i--) {
      const fw = this.flyingWishes[i];
      fw.progress = Math.min(1, fw.progress + dt / fw.duration);
      const t = 1 - Math.pow(1 - fw.progress, 3);

      const inv = 1 - t;
      const p = this.tmpVec.set(0, 0, 0);
      p.addScaledVector(fw.startPos, inv * inv);
      p.addScaledVector(fw.controlPos, 2 * inv * t);
      p.addScaledVector(fw.endPos, t * t);
      fw.record.pivot.position.copy(p);

      fw.trailTimer += dt;
      if (fw.trailTimer > 0.03) {
        fw.trailTimer = 0;
        const wp = fw.record.pivot.getWorldPosition(new THREE.Vector3());
        this.emitBurst(wp, 3, [fw.record.wish?.color || '#e6be78', '#ffffff'], 0.75);
      }

      if (fw.progress >= 1) {
        fw.record.basePos.copy(fw.endPos);
        fw.record.pivot.position.copy(fw.endPos);
        this.nudgeOrnament(fw.record, 1.5);
        const wp = fw.record.pivot.getWorldPosition(new THREE.Vector3());
        this.emitBurst(wp, 28, [fw.record.wish?.color || '#e6be78', '#ffffff', '#67d4ff'], 2.2);
        fw.onLanded?.();
        this.flyingWishes.splice(i, 1);
      }
    }
  }

  private buildBurstSystem(): void {
    this.burstGeo = new THREE.BufferGeometry();
    this.burstGeo.setAttribute('position', new THREE.BufferAttribute(this.burstPositions, 3));
    this.burstGeo.setAttribute('color', new THREE.BufferAttribute(this.burstColors, 3));
    this.burstGeo.setDrawRange(0, 0);

    const mat = new THREE.PointsMaterial({
      size: 0.12,
      map: this.glowTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const points = new THREE.Points(this.burstGeo, mat);
    points.frustumCulled = false;
    this.group.add(points);
  }

  private updateBurstPool(dt: number): void {
    let alive = 0;
    for (let i = 0; i < this.burstPool.length; i++) {
      const p = this.burstPool[i];
      p.life += dt;
      if (p.life >= p.maxLife) continue;

      p.vy -= 2.4 * dt;
      p.vx *= Math.pow(0.28, dt);
      p.vz *= Math.pow(0.28, dt);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;

      const fade = 1 - p.life / p.maxLife;
      this.burstPositions[alive * 3] = p.x;
      this.burstPositions[alive * 3 + 1] = p.y;
      this.burstPositions[alive * 3 + 2] = p.z;
      this.burstColors[alive * 3] = p.r * fade;
      this.burstColors[alive * 3 + 1] = p.g * fade;
      this.burstColors[alive * 3 + 2] = p.b * fade;
      this.burstPool[alive++] = p;
    }

    this.burstPool.length = alive;
    this.burstGeo.setDrawRange(0, alive);
    (this.burstGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.burstGeo.attributes.color as THREE.BufferAttribute).needsUpdate = true;
  }
}
