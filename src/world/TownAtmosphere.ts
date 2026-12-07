import * as THREE from 'three';
import { TOWN_MOODS, TownMoodConfig } from '../config/themes';
import { PointerWindState } from '../cursor/MagicCursorTrail';

interface SparkleParticle {
  active: boolean;
  age: number;
  maxAge: number;
  px: number;
  py: number;
  pz: number;
  vx: number;
  vy: number;
  vz: number;
  r: number;
  g: number;
  b: number;
  baseSize: number;
  twinkleSeed: number;
}

interface ScheduledFirework {
  delay: number;
  origin: THREE.Vector3;
  palette: string[];
  count: number;
  speedScale: number;
}

interface FloatingEmoteSprite {
  sprite: THREE.Sprite;
  vel: THREE.Vector3;
  age: number;
  maxAge: number;
  baseScale: number;
  swayPhase: number;
}

interface WishSkyLantern {
  group: THREE.Group;
  haloMat: THREE.SpriteMaterial;
  coreMat: THREE.MeshBasicMaterial;
  age: number;
  maxAge: number;
  riseSpeed: number;
  driftX: number;
  driftZ: number;
  swayPhase: number;
}

interface ShootingStar {
  group: THREE.Group;
  trailMat: THREE.MeshBasicMaterial;
  headMat: THREE.MeshBasicMaterial;
  startPos: THREE.Vector3;
  endPos: THREE.Vector3;
  delay: number;
  age: number;
  duration: number;
}

const STAR_COUNT = 920;
const SNOW_COUNT = 520;
const SPARKLE_POOL_SIZE = 960;

const SNOW_BOUNDS_XZ = 23.0;
const SNOW_MIN_Y = -2.2;
const SNOW_MAX_Y = 21.5;

const MOON_POSITION = new THREE.Vector3(19.0, 5.7, -19.8);
const DEFAULT_SPARKLE_PALETTE = ['#ffe494', '#f6b84c', '#7ad4ff', '#fff9eb'];

/**
 * Deep midnight starry sky dome, stylized golden crescent moon,
 * cursor-reactive gentle toybox snowfall, and pooled 3D GPU sparkle & firework bursts.
 */
export class TownAtmosphere {
  public readonly group = new THREE.Group();

  // Sky dome shader & smooth mood transition targets
  private readonly skyUniforms: {
    uZenith: { value: THREE.Color };
    uMid: { value: THREE.Color };
    uHorizon: { value: THREE.Color };
    uAccent: { value: THREE.Color };
    uTime: { value: number };
    uAudioGlow: { value: number };
  };
  private readonly targetZenith = new THREE.Color();
  private readonly targetMid = new THREE.Color();
  private readonly targetHorizon = new THREE.Color();
  private readonly targetAccent = new THREE.Color();
  private readonly targetSnowTint = new THREE.Color(0xf6f9ff);
  private readonly targetStarBoost = { value: 1.0 };

  // Stars
  private readonly starUniforms: {
    uTime: { value: number };
    uAudioGlow: { value: number };
    uTint: { value: THREE.Color };
    uGlowScale: { value: number };
  };

  // Golden Crescent Moon
  private readonly moonGroup = new THREE.Group();
  private readonly moonMat: THREE.MeshStandardMaterial;
  private readonly moonHaloMat: THREE.SpriteMaterial;
  private readonly targetMoonEmissive = new THREE.Color(0xffe194);

  // Gentle Toybox Snowfall
  private readonly snowPositions: Float32Array;
  private readonly snowVelX: Float32Array;
  private readonly snowVelY: Float32Array;
  private readonly snowVelZ: Float32Array;
  private readonly snowFallSpeed: Float32Array;
  private readonly snowDriftPhase: Float32Array;
  private readonly snowPosAttr: THREE.BufferAttribute;
  private readonly snowUniforms: {
    uTint: { value: THREE.Color };
    uPixelRatio: { value: number };
    uGlow: { value: number };
  };

  // Pooled 3D Sparkles & Fireworks
  private readonly sparkles: SparkleParticle[] = [];
  private sparkleCursor = 0;
  private readonly sparklePositions: Float32Array;
  private readonly sparkleColors: Float32Array;
  private readonly sparkleSizes: Float32Array;
  private readonly sparkleAlphas: Float32Array;
  private readonly sparklePosAttr: THREE.BufferAttribute;
  private readonly sparkleColorAttr: THREE.BufferAttribute;
  private readonly sparkleSizeAttr: THREE.BufferAttribute;
  private readonly sparkleAlphaAttr: THREE.BufferAttribute;
  private readonly sparkleUniforms: {
    uPixelRatio: { value: number };
  };

  private readonly scheduledFireworks: ScheduledFirework[] = [];
  private readonly floatingEmotes: FloatingEmoteSprite[] = [];
  private readonly skyLanterns: WishSkyLantern[] = [];
  private readonly shootingStars: ShootingStar[] = [];
  private readonly heartTex: THREE.CanvasTexture;
  private readonly starEmoteTex: THREE.CanvasTexture;
  private readonly lanternGlowTex: THREE.CanvasTexture;
  private magicFloatTarget = 1;
  private magicFloatAmount = 1;
  private readonly tmpColor = new THREE.Color();

  constructor(initialMood: TownMoodConfig = TOWN_MOODS['toybox-twilight']) {
    this.group.name = 'TownAtmosphere';

    const dpr = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1;

    // 1. Sky Dome
    this.skyUniforms = {
      uZenith: { value: new THREE.Color(initialMood.skyZenith) },
      uMid: { value: new THREE.Color(initialMood.skyMid) },
      uHorizon: { value: new THREE.Color(initialMood.skyHorizon) },
      uAccent: { value: new THREE.Color(initialMood.hemiSky) },
      uTime: { value: 0 },
      uAudioGlow: { value: 0 },
    };
    this.buildSkyDome();

    // 2. Twinkling Starfield (~920 stars)
    this.starUniforms = {
      uTime: { value: 0 },
      uAudioGlow: { value: 0 },
      uTint: { value: new THREE.Color(0xffffff) },
      uGlowScale: { value: 1.0 },
    };
    this.buildStarfield(dpr);

    // 3. Stylized Golden Crescent Moon
    this.moonMat = new THREE.MeshStandardMaterial({
      color: 0xfff6dc,
      emissive: 0xffe194,
      emissiveIntensity: 1.55,
      roughness: 0.34,
      metalness: 0.04,
    });
    this.moonHaloMat = new THREE.SpriteMaterial({
      map: this.createMoonHaloTexture(),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity: 0.78,
      color: new THREE.Color(0xffe7a8),
    });
    this.buildCrescentMoon();

    // 4. Gentle Toybox Snowfall (~1,100 flakes)
    this.snowPositions = new Float32Array(SNOW_COUNT * 3);
    this.snowVelX = new Float32Array(SNOW_COUNT);
    this.snowVelY = new Float32Array(SNOW_COUNT);
    this.snowVelZ = new Float32Array(SNOW_COUNT);
    this.snowFallSpeed = new Float32Array(SNOW_COUNT);
    this.snowDriftPhase = new Float32Array(SNOW_COUNT);
    this.snowPosAttr = new THREE.BufferAttribute(this.snowPositions, 3);
    this.snowUniforms = {
      uTint: { value: new THREE.Color(0xf5f8ff) },
      uPixelRatio: { value: dpr },
      uGlow: { value: 1.0 },
    };
    this.buildSnowfall();

    // 5. Pooled 3D Sparkles & Firework Bursts
    this.sparklePositions = new Float32Array(SPARKLE_POOL_SIZE * 3);
    this.sparkleColors = new Float32Array(SPARKLE_POOL_SIZE * 3);
    this.sparkleSizes = new Float32Array(SPARKLE_POOL_SIZE);
    this.sparkleAlphas = new Float32Array(SPARKLE_POOL_SIZE);
    this.sparklePosAttr = new THREE.BufferAttribute(this.sparklePositions, 3);
    this.sparkleColorAttr = new THREE.BufferAttribute(this.sparkleColors, 3);
    this.sparkleSizeAttr = new THREE.BufferAttribute(this.sparkleSizes, 1);
    this.sparkleAlphaAttr = new THREE.BufferAttribute(this.sparkleAlphas, 1);
    this.sparkleUniforms = {
      uPixelRatio: { value: dpr },
    };
    this.heartTex = this.createHeartEmoteTexture();
    this.starEmoteTex = this.createStarEmoteTexture();
    this.lanternGlowTex = this.createLanternGlowTexture();
    this.buildSparkleSystem();

    // Sync initial mood targets cleanly
    this.setMood(initialMood);
    this.skyUniforms.uZenith.value.copy(this.targetZenith);
    this.skyUniforms.uMid.value.copy(this.targetMid);
    this.skyUniforms.uHorizon.value.copy(this.targetHorizon);
    this.skyUniforms.uAccent.value.copy(this.targetAccent);
    this.snowUniforms.uTint.value.copy(this.targetSnowTint);
  }

  public setMood(mood: TownMoodConfig): void {
    this.targetZenith.set(mood.skyZenith);
    this.targetMid.set(mood.skyMid);
    this.targetHorizon.set(mood.skyHorizon);
    this.targetAccent.set(mood.hemiSky);

    if (mood.id === 'aurora-frost') {
      this.targetSnowTint.set('#e2f5ff');
      this.targetMoonEmissive.set('#e6f4ff');
      this.targetStarBoost.value = 1.24;
    } else if (mood.id === 'cozy-hearth') {
      this.targetSnowTint.set('#fff3ea');
      this.targetMoonEmissive.set('#ffd699');
      this.targetStarBoost.value = 1.06;
    } else {
      this.targetSnowTint.set('#f5f8ff');
      this.targetMoonEmissive.set('#ffe296');
      this.targetStarBoost.value = 1.12;
    }
  }

  public emitSparkles(
    origin: THREE.Vector3,
    count: number,
    palette: string[],
    speedScale = 1.0
  ): void {
    const colors = palette.length > 0 ? palette : DEFAULT_SPARKLE_PALETTE;
    const clampedCount = Math.min(count, SPARKLE_POOL_SIZE);

    for (let i = 0; i < clampedCount; i++) {
      const p = this.sparkles[this.sparkleCursor];
      this.sparkleCursor = (this.sparkleCursor + 1) % SPARKLE_POOL_SIZE;

      // Spherical distribution with playful upward fountain arc
      const theta = Math.random() * Math.PI * 2;
      const cosPhi = Math.random() * 2 - 1;
      const sinPhi = Math.sqrt(Math.max(0, 1 - cosPhi * cosPhi));
      const speed = (1.8 + Math.random() * 4.4) * speedScale;

      p.active = true;
      p.age = 0;
      p.maxAge = 0.72 + Math.random() * 0.95;

      p.px = origin.x + (Math.random() - 0.5) * 0.16;
      p.py = origin.y + (Math.random() - 0.5) * 0.16;
      p.pz = origin.z + (Math.random() - 0.5) * 0.16;

      p.vx = Math.cos(theta) * sinPhi * speed;
      p.vy = cosPhi * speed + 1.35 * speedScale;
      p.vz = Math.sin(theta) * sinPhi * speed;

      this.tmpColor.set(colors[i % colors.length]);
      // Slight HDR luminance lift so bloom catches sparkle bursts beautifully
      p.r = this.tmpColor.r * 1.25;
      p.g = this.tmpColor.g * 1.25;
      p.b = this.tmpColor.b * 1.25;

      p.baseSize = (18 + Math.random() * 24) * (0.8 + speedScale * 0.25);
      p.twinkleSeed = Math.random() * Math.PI * 2;
    }
  }

  public triggerFinaleFireworks(): void {
    const finaleBursts: ScheduledFirework[] = [
      {
        delay: 0.0,
        origin: new THREE.Vector3(0.0, 10.6, -0.4),
        palette: ['#ffe694', '#ffb84d', '#fff8e2', '#ffd166'],
        count: 96,
        speedScale: 1.48,
      },
      {
        delay: 0.34,
        origin: new THREE.Vector3(-5.2, 9.5, -2.4),
        palette: ['#72d6ff', '#38a8ff', '#e4f7ff', '#ffe694'],
        count: 88,
        speedScale: 1.36,
      },
      {
        delay: 0.72,
        origin: new THREE.Vector3(5.3, 9.7, -2.1),
        palette: ['#ff6678', '#e63946', '#ffe08a', '#fff2df'],
        count: 88,
        speedScale: 1.38,
      },
      {
        delay: 1.14,
        origin: new THREE.Vector3(-3.3, 11.4, 2.2),
        palette: ['#ffe48c', '#ff7aa2', '#fff7e8', '#7dd3fc'],
        count: 92,
        speedScale: 1.44,
      },
      {
        delay: 1.58,
        origin: new THREE.Vector3(3.6, 11.1, 2.3),
        palette: ['#67d5ff', '#ffe28a', '#ffffff', '#ff6b7a'],
        count: 92,
        speedScale: 1.46,
      },
      {
        delay: 2.04,
        origin: new THREE.Vector3(0.1, 11.9, -1.2),
        palette: ['#ffe89c', '#ff5e73', '#60cfff', '#ffffff'],
        count: 112,
        speedScale: 1.62,
      },
    ];

    for (const burst of finaleBursts) {
      this.scheduledFireworks.push(burst);
    }
  }

  public update(
    elapsed: number,
    dt: number,
    pointerWind: PointerWindState,
    audioOverall: number
  ): void {
    const safeDt = Math.min(0.05, Math.max(0.0001, dt));
    const audioClamped = THREE.MathUtils.clamp(audioOverall, 0, 1.5);
    const moodLerp = 1 - Math.exp(-safeDt * 2.6);

    // 1. Smoothly interpolate mood colors across sky, stars, moon, and snow
    this.skyUniforms.uZenith.value.lerp(this.targetZenith, moodLerp);
    this.skyUniforms.uMid.value.lerp(this.targetMid, moodLerp);
    this.skyUniforms.uHorizon.value.lerp(this.targetHorizon, moodLerp);
    this.skyUniforms.uAccent.value.lerp(this.targetAccent, moodLerp);
    this.skyUniforms.uTime.value = elapsed;
    this.skyUniforms.uAudioGlow.value = THREE.MathUtils.lerp(
      this.skyUniforms.uAudioGlow.value,
      audioClamped,
      1 - Math.exp(-safeDt * 6)
    );

    this.starUniforms.uTime.value = elapsed;
    this.starUniforms.uAudioGlow.value = this.skyUniforms.uAudioGlow.value;
    this.starUniforms.uGlowScale.value = THREE.MathUtils.lerp(
      this.starUniforms.uGlowScale.value,
      this.targetStarBoost.value,
      moodLerp
    );
    this.starUniforms.uTint.value.lerp(this.targetSnowTint, moodLerp);

    // 2. Gentle dreamy golden moon float & glow breathing
    this.moonMat.emissive.lerp(this.targetMoonEmissive, moodLerp);
    this.moonHaloMat.color.lerp(this.targetMoonEmissive, moodLerp);
    this.moonMat.emissiveIntensity =
      1.48 + Math.sin(elapsed * 0.9) * 0.1 + audioClamped * 0.22;
    this.moonHaloMat.opacity =
      0.72 + Math.sin(elapsed * 0.9) * 0.08 + audioClamped * 0.12;
    this.moonGroup.position.y = MOON_POSITION.y + Math.sin(elapsed * 0.55) * 0.24;

    // 3. Snowfall tint + gentle cursor wind wake physics
    this.snowUniforms.uTint.value.lerp(this.targetSnowTint, moodLerp);
    this.snowUniforms.uGlow.value = 0.95 + audioClamped * 0.25;
    this.updateSnowfall(elapsed, safeDt, pointerWind, audioClamped);

    // 4. Staggered Grand Finale fireworks queue
    this.updateScheduledFireworks(safeDt);

    // 5. Pooled 3D Sparkles physics & GPU buffer sync
    this.updateSparkles(elapsed, safeDt);

    // 6. Smooth magic float blend, 3D hearts/stars, rising Wish Sky-Lanterns & Shooting Stars
    this.magicFloatAmount +=
      (this.magicFloatTarget - this.magicFloatAmount) * (1 - Math.exp(-safeDt * 3.2));
    this.updateFloatingEmotes(elapsed, safeDt);
    this.updateWishLanternsAndMeteors(elapsed, safeDt);
  }

  /**
   * Launches a dreamy atmospheric wish celebration across the starry sky:
   *  - 5 warm glowing Wish Sky-Lanterns drifting gently upward toward the moon
   *  - 3 graceful Shooting Stars streaking across the upper night dome
   *  - 3 soft romantic wish-tinted fireworks flanking the Christmas tree
   */
  public triggerWishAtmosphereShow(wishColorHex: string): void {
    const wishCol = new THREE.Color(wishColorHex);
    const lanternCol = new THREE.Color('#ffcf78').lerp(wishCol, 0.28);

    // 1. Spawn 5 glowing warm Wish Sky-Lanterns rising gracefully from around the tree
    for (let i = 0; i < 5; i++) {
      const lanternGroup = new THREE.Group();
      const angle = (i / 5) * Math.PI * 2 + 0.4 + Math.random() * 0.35;
      const radius = 2.6 + Math.random() * 2.1;
      lanternGroup.position.set(
        Math.cos(angle) * radius,
        2.6 + Math.random() * 1.6,
        Math.sin(angle) * radius
      );

      const coreMat = new THREE.MeshBasicMaterial({
        color: lanternCol.clone().multiplyScalar(1.35),
        transparent: true,
        opacity: 0,
        toneMapped: false,
      });
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.13, 0.34, 10), coreMat);
      lanternGroup.add(body);

      const rimMat = new THREE.MeshBasicMaterial({ color: '#b87a32' });
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.018, 6, 14), rimMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = -0.17;
      lanternGroup.add(rim);

      const haloMat = new THREE.SpriteMaterial({
        map: this.lanternGlowTex,
        color: lanternCol,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const halo = new THREE.Sprite(haloMat);
      halo.scale.set(1.35, 1.35, 1);
      lanternGroup.add(halo);

      this.group.add(lanternGroup);
      this.skyLanterns.push({
        group: lanternGroup,
        haloMat,
        coreMat,
        age: 0,
        maxAge: 6.8 + Math.random() * 1.8,
        riseSpeed: 0.78 + Math.random() * 0.32,
        driftX: (Math.random() - 0.35) * 0.32,
        driftZ: -0.25 - Math.random() * 0.25,
        swayPhase: Math.random() * Math.PI * 2,
      });
    }

    // 2. Spawn 3 graceful Shooting Stars streaking across the upper night sky dome!
    const meteorArcs: Array<{ start: [number, number, number]; end: [number, number, number]; delay: number }> = [
      { start: [-26, 22, -26], end: [12, 12, -28], delay: 0.05 },
      { start: [24, 24, -24], end: [-10, 14, -29], delay: 0.78 },
      { start: [-18, 25, -27], end: [20, 15, -24], delay: 1.52 },
    ];

    for (const arc of meteorArcs) {
      const mGroup = new THREE.Group();
      const headMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color('#fff9e6'),
        transparent: true,
        opacity: 0,
        toneMapped: false,
      });
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), headMat);
      mGroup.add(head);

      const trailMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color('#ffe596').lerp(wishCol, 0.35),
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
      const trail = new THREE.Mesh(new THREE.ConeGeometry(0.12, 4.6, 8, 1, true), trailMat);
      trail.rotation.x = Math.PI / 2;
      trail.position.z = -2.3;
      mGroup.add(trail);

      mGroup.visible = false;
      this.group.add(mGroup);

      this.shootingStars.push({
        group: mGroup,
        trailMat,
        headMat,
        startPos: new THREE.Vector3(...arc.start),
        endPos: new THREE.Vector3(...arc.end),
        delay: arc.delay,
        age: 0,
        duration: 1.05,
      });
    }

    // 3. Soft romantic flanking wish-colored fireworks high in the night sky!
    this.scheduledFireworks.push(
      {
        delay: 0.12,
        origin: new THREE.Vector3(-4.4, 10.6, -2.6),
        palette: [wishColorHex, '#ffe494', '#fff8e8'],
        count: 68,
        speedScale: 1.24,
      },
      {
        delay: 0.56,
        origin: new THREE.Vector3(4.6, 10.8, -2.2),
        palette: ['#ffe69c', wishColorHex, '#72d6ff'],
        count: 72,
        speedScale: 1.28,
      },
      {
        delay: 1.08,
        origin: new THREE.Vector3(0.0, 11.4, -1.6),
        palette: [wishColorHex, '#ffe89c', '#ffffff', '#ff85b3'],
        count: 82,
        speedScale: 1.38,
      }
    );
  }

  private createLanternGlowTexture(): THREE.CanvasTexture {
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
      grad.addColorStop(0, 'rgba(255, 248, 214, 0.92)');
      grad.addColorStop(0.38, 'rgba(255, 204, 104, 0.45)');
      grad.addColorStop(0.75, 'rgba(255, 168, 66, 0.12)');
      grad.addColorStop(1, 'rgba(255, 148, 42, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  private updateWishLanternsAndMeteors(elapsed: number, dt: number): void {
    for (let i = this.skyLanterns.length - 1; i >= 0; i--) {
      const l = this.skyLanterns[i];
      l.age += dt;
      if (l.age >= l.maxAge) {
        this.group.remove(l.group);
        l.coreMat.dispose();
        l.haloMat.dispose();
        this.skyLanterns.splice(i, 1);
        continue;
      }
      const t = l.age / l.maxAge;
      const fadeIn = Math.min(1, l.age / 0.65);
      const fadeOut = t > 0.72 ? Math.max(0, (1 - t) / 0.28) : 1;
      const alpha = fadeIn * fadeOut;

      l.group.position.x += (l.driftX + Math.sin(elapsed * 1.4 + l.swayPhase) * 0.18) * dt;
      l.group.position.y += l.riseSpeed * dt;
      l.group.position.z += (l.driftZ + Math.cos(elapsed * 1.2 + l.swayPhase) * 0.14) * dt;
      l.group.rotation.z = Math.sin(elapsed * 1.8 + l.swayPhase) * 0.1;
      l.group.rotation.y += dt * 0.55;

      const flicker = 0.88 + 0.12 * Math.sin(elapsed * 7.5 + l.swayPhase);
      l.coreMat.opacity = alpha * 0.94;
      l.haloMat.opacity = alpha * 0.62 * flicker;
    }

    for (let i = this.shootingStars.length - 1; i >= 0; i--) {
      const m = this.shootingStars[i];
      if (m.delay > 0) {
        m.delay -= dt;
        continue;
      }
      m.group.visible = true;
      m.age += dt;
      if (m.age >= m.duration) {
        this.group.remove(m.group);
        m.headMat.dispose();
        m.trailMat.dispose();
        this.shootingStars.splice(i, 1);
        continue;
      }
      const t = m.age / m.duration;
      const ease = 1 - Math.pow(1 - t, 1.6);
      m.group.position.lerpVectors(m.startPos, m.endPos, ease);
      m.group.lookAt(m.endPos);

      const env = Math.sin(t * Math.PI);
      m.headMat.opacity = env * 0.95;
      m.trailMat.opacity = env * 0.68;
    }
  }

  public setMagicFloat(active: boolean): void {
    this.magicFloatTarget = active ? 1 : 0;
  }

  public emitHeartStarBurst(origin: THREE.Vector3, count = 12): void {
    const clamped = Math.min(20, Math.max(4, count));
    for (let i = 0; i < clamped; i++) {
      const isHeart = i % 3 !== 2;
      const mat = new THREE.SpriteMaterial({
        map: isHeart ? this.heartTex : this.starEmoteTex,
        transparent: true,
        opacity: 1,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      const angle = (i / clamped) * Math.PI * 2 + Math.random() * 0.4;
      const spread = 0.25 + Math.random() * 0.35;
      sprite.position.set(
        origin.x + Math.cos(angle) * spread * 0.4,
        origin.y + 0.1 + Math.random() * 0.25,
        origin.z + Math.sin(angle) * spread * 0.4
      );
      const baseScale = isHeart ? 0.36 + Math.random() * 0.18 : 0.3 + Math.random() * 0.16;
      sprite.scale.set(0.05, 0.05, 1);
      this.group.add(sprite);

      this.floatingEmotes.push({
        sprite,
        vel: new THREE.Vector3(
          Math.cos(angle) * (0.75 + Math.random() * 1.1),
          1.45 + Math.random() * 1.35,
          Math.sin(angle) * (0.75 + Math.random() * 1.1)
        ),
        age: 0,
        maxAge: 1.25 + Math.random() * 0.65,
        baseScale,
        swayPhase: Math.random() * Math.PI * 2,
      });
    }
  }

  private createHeartEmoteTexture(): THREE.CanvasTexture {
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.save();
      ctx.translate(size / 2, size / 2 + 6);
      const grad = ctx.createRadialGradient(-10, -16, 4, 0, 0, 50);
      grad.addColorStop(0, '#ffbdd8');
      grad.addColorStop(0.45, '#ff598d');
      grad.addColorStop(1, '#d9215b');
      ctx.fillStyle = grad;
      ctx.shadowColor = 'rgba(255, 92, 148, 0.75)';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.moveTo(0, 34);
      ctx.bezierCurveTo(-48, 4, -52, -34, -22, -38);
      ctx.bezierCurveTo(-6, -40, 0, -24, 0, -18);
      ctx.bezierCurveTo(0, -24, 6, -40, 22, -38);
      ctx.bezierCurveTo(52, -34, 48, 4, 0, 34);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
      ctx.beginPath();
      ctx.ellipse(-16, -20, 8, 5, -0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  private createStarEmoteTexture(): THREE.CanvasTexture {
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.save();
      ctx.translate(size / 2, size / 2);
      const grad = ctx.createRadialGradient(0, 0, 4, 0, 0, 46);
      grad.addColorStop(0, '#fffdf0');
      grad.addColorStop(0.5, '#ffd76a');
      grad.addColorStop(1, '#ff9c38');
      ctx.fillStyle = grad;
      ctx.shadowColor = 'rgba(255, 212, 96, 0.85)';
      ctx.shadowBlur = 14;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? 44 : 19;
        const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  private updateFloatingEmotes(elapsed: number, dt: number): void {
    for (let i = this.floatingEmotes.length - 1; i >= 0; i--) {
      const e = this.floatingEmotes[i];
      e.age += dt;
      if (e.age >= e.maxAge) {
        this.group.remove(e.sprite);
        e.sprite.material.dispose();
        this.floatingEmotes.splice(i, 1);
        continue;
      }
      const t = e.age / e.maxAge;
      e.vel.x *= Math.exp(-dt * 2.1);
      e.vel.z *= Math.exp(-dt * 2.1);
      e.vel.y = Math.max(0.45, e.vel.y * Math.exp(-dt * 1.1));
      e.sprite.position.x += (e.vel.x + Math.sin(elapsed * 5.2 + e.swayPhase) * 0.25) * dt;
      e.sprite.position.y += e.vel.y * dt;
      e.sprite.position.z += e.vel.z * dt;

      const pop = t < 0.18 ? 0.35 + (t / 0.18) * 0.85 : 1.0 + Math.sin(t * Math.PI) * 0.15;
      const sc = e.baseScale * pop * (1 - t * 0.25);
      e.sprite.scale.set(sc, sc, 1);
      e.sprite.material.opacity = t < 0.65 ? 1 : Math.max(0, (1 - t) / 0.35);
    }
  }

  private buildSkyDome(): void {
    const skyGeo = new THREE.SphereGeometry(96, 36, 24);
    const skyMat = new THREE.ShaderMaterial({
      uniforms: this.skyUniforms,
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: /* glsl */ `
        varying vec3 vWorldDir;
        void main() {
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uZenith;
        uniform vec3 uMid;
        uniform vec3 uHorizon;
        uniform vec3 uAccent;
        uniform float uTime;
        uniform float uAudioGlow;
        varying vec3 vWorldDir;

        void main() {
          vec3 dir = normalize(vWorldDir);
          float h = dir.y;

          // Rich twilight gradient centered slightly below horizon for elevated diorama view
          float horizonBand = smoothstep(-0.55, -0.05, h);
          float upperMix = smoothstep(-0.08, 0.34, h);
          float zenithMix = smoothstep(0.28, 0.85, h);

          vec3 lowerCol = mix(uZenith * 0.85, uHorizon, horizonBand);
          vec3 col = mix(lowerCol, uMid, upperMix);
          col = mix(col, uZenith, zenithMix);

          // Soft dreamy nocturnal shimmer ribbon in the upper sky
          float waveA = sin(dir.x * 4.2 + uTime * 0.24 + dir.z * 2.1);
          float waveB = cos(dir.x * 2.7 - uTime * 0.18 - dir.z * 3.4);
          float auroraBand = smoothstep(-0.04, 0.26, h) * (1.0 - smoothstep(0.32, 0.72, h));
          float shimmer = (0.5 + 0.5 * waveA * waveB) * auroraBand;
          col += uAccent * shimmer * (0.09 + uAudioGlow * 0.08);

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    const skyDome = new THREE.Mesh(skyGeo, skyMat);
    skyDome.name = 'StarrySkyDome';
    skyDome.renderOrder = -10;
    this.group.add(skyDome);
  }

  private buildStarfield(dpr: number): void {
    const positions = new Float32Array(STAR_COUNT * 3);
    const colors = new Float32Array(STAR_COUNT * 3);
    const sizes = new Float32Array(STAR_COUNT);
    const phases = new Float32Array(STAR_COUNT);
    const speeds = new Float32Array(STAR_COUNT);
    const sparkleFlags = new Float32Array(STAR_COUNT);

    const moonDir = MOON_POSITION.clone().normalize();
    const candidate = new THREE.Vector3();
    const starPalette = [
      new THREE.Color('#ffffff'),
      new THREE.Color('#fff2cc'),
      new THREE.Color('#cde6ff'),
      new THREE.Color('#ffe4a8'),
    ];

    let placed = 0;
    let attempts = 0;
    while (placed < STAR_COUNT && attempts < STAR_COUNT * 4) {
      attempts++;
      const theta = Math.random() * Math.PI * 2;
      // Cover upper sky plus lower backdrop behind floating island
      const y = -0.46 + Math.pow(Math.random(), 0.85) * 1.44;
      const horizR = Math.sqrt(Math.max(0.001, 1 - y * y));

      candidate.set(Math.cos(theta) * horizR, y, Math.sin(theta) * horizR).normalize();

      // Keep crescent moon interior crystal clear
      if (candidate.dot(moonDir) > 0.982) {
        continue;
      }

      const radius = 68 + Math.random() * 18;
      positions[placed * 3] = candidate.x * radius;
      positions[placed * 3 + 1] = candidate.y * radius;
      positions[placed * 3 + 2] = candidate.z * radius;

      const c = starPalette[placed % starPalette.length];
      colors[placed * 3] = c.r;
      colors[placed * 3 + 1] = c.g;
      colors[placed * 3 + 2] = c.b;

      const isHeroStar = Math.random() < 0.22;
      sizes[placed] = (isHeroStar ? 5.2 + Math.random() * 4.4 : 1.8 + Math.random() * 2.6) * dpr;
      phases[placed] = Math.random() * Math.PI * 2;
      speeds[placed] = 1.1 + Math.random() * 2.6;
      sparkleFlags[placed] = isHeroStar ? 1.0 : 0.0;
      placed++;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geo.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));
    geo.setAttribute('aCross', new THREE.BufferAttribute(sparkleFlags, 1));

    const mat = new THREE.ShaderMaterial({
      uniforms: this.starUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        attribute vec3 aColor;
        attribute float aSize;
        attribute float aPhase;
        attribute float aSpeed;
        attribute float aCross;

        uniform float uTime;
        uniform float uAudioGlow;
        uniform float uGlowScale;

        varying vec3 vColor;
        varying float vTwinkle;
        varying float vCross;

        void main() {
          vColor = aColor;
          vCross = aCross;
          float wave = 0.58 + 0.42 * sin(uTime * aSpeed + aPhase);
          vTwinkle = wave * uGlowScale * (1.0 + uAudioGlow * 0.26);

          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = aSize * (0.82 + 0.36 * wave);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uTint;
        varying vec3 vColor;
        varying float vTwinkle;
        varying float vCross;

        void main() {
          vec2 uv = gl_PointCoord - 0.5;
          float d = length(uv);
          if (d > 0.5) discard;

          float core = exp(-d * d * 28.0);
          float halo = exp(-d * 5.2) * 0.42;

          // Subtle 4-point storybook star cross on hero stars
          float crossGlow = 0.0;
          if (vCross > 0.5) {
            float ax = exp(-abs(uv.y) * 26.0) * exp(-abs(uv.x) * 5.5);
            float ay = exp(-abs(uv.x) * 26.0) * exp(-abs(uv.y) * 5.5);
            crossGlow = (ax + ay) * 0.65;
          }

          float alpha = clamp((core + halo + crossGlow) * vTwinkle, 0.0, 1.0);
          vec3 finalColor = mix(vColor, uTint, 0.22);
          gl_FragColor = vec4(finalColor * (1.05 + core * 0.6), alpha);
        }
      `,
    });

    const stars = new THREE.Points(geo, mat);
    stars.name = 'TwinklingStars';
    stars.frustumCulled = false;
    this.group.add(stars);
  }

  private buildCrescentMoon(): void {
    this.moonGroup.name = 'GoldenCrescentMoon';
    this.moonGroup.position.copy(MOON_POSITION);
    this.moonGroup.lookAt(0, 7.5, 17.6);

    const crescentGeo = this.createCrescentGeometry(2.35, 1.98, -0.82, 0.54);
    const moonMesh = new THREE.Mesh(crescentGeo, this.moonMat);
    this.moonGroup.add(moonMesh);

    const haloSprite = new THREE.Sprite(this.moonHaloMat);
    haloSprite.scale.set(10.8, 10.8, 1);
    haloSprite.position.set(0.25, -0.15, -0.5);
    this.moonGroup.add(haloSprite);

    this.group.add(this.moonGroup);
  }

  private createCrescentGeometry(
    outerR: number,
    innerR: number,
    cutCx: number,
    cutCy: number
  ): THREE.ExtrudeGeometry {
    // Exact analytic circle-circle intersection for clean zero-artifact crescent shape
    const d = Math.hypot(cutCx, cutCy);
    const a = (outerR * outerR - innerR * innerR + d * d) / (2 * d);
    const h = Math.sqrt(Math.max(0.0001, outerR * outerR - a * a));

    const ux = cutCx / d;
    const uy = cutCy / d;
    const mx = a * ux;
    const my = a * uy;

    const p1x = mx - h * uy;
    const p1y = my + h * ux;
    const p2x = mx + h * uy;
    const p2y = my - h * ux;

    const startOuter = Math.atan2(p1y, p1x);
    let endOuter = Math.atan2(p2y, p2x);
    while (endOuter <= startOuter) endOuter += Math.PI * 2;

    const startInner = Math.atan2(p2y - cutCy, p2x - cutCx);
    let endInner = Math.atan2(p1y - cutCy, p1x - cutCx);
    while (endInner >= startInner) endInner -= Math.PI * 2;

    const shape = new THREE.Shape();
    const outerSteps = 44;
    const innerSteps = 36;
    const tipInset = 0.028;

    for (let i = 0; i <= outerSteps; i++) {
      const t = i / outerSteps;
      const ang = THREE.MathUtils.lerp(startOuter + tipInset, endOuter - tipInset, t);
      const px = Math.cos(ang) * outerR;
      const py = Math.sin(ang) * outerR;
      if (i === 0) shape.moveTo(px, py);
      else shape.lineTo(px, py);
    }

    for (let i = 0; i <= innerSteps; i++) {
      const t = i / innerSteps;
      const ang = THREE.MathUtils.lerp(startInner - tipInset, endInner + tipInset, t);
      const px = cutCx + Math.cos(ang) * innerR;
      const py = cutCy + Math.sin(ang) * innerR;
      shape.lineTo(px, py);
    }
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.32,
      bevelEnabled: true,
      bevelThickness: 0.24,
      bevelSize: 0.16,
      bevelSegments: 6,
      curveSegments: 32,
    });
    geo.translate(0, 0, -0.16);
    return geo;
  }

  private createMoonHaloTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d')!;

    const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 124);
    grad.addColorStop(0, 'rgba(255, 244, 200, 0.85)');
    grad.addColorStop(0.28, 'rgba(255, 224, 146, 0.36)');
    grad.addColorStop(0.62, 'rgba(180, 206, 255, 0.08)');
    grad.addColorStop(1, 'rgba(120, 160, 255, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private buildSnowfall(): void {
    const sizes = new Float32Array(SNOW_COUNT);
    const alphas = new Float32Array(SNOW_COUNT);

    for (let i = 0; i < SNOW_COUNT; i++) {
      this.snowPositions[i * 3] = (Math.random() - 0.5) * SNOW_BOUNDS_XZ * 2;
      this.snowPositions[i * 3 + 1] =
        SNOW_MIN_Y + Math.random() * (SNOW_MAX_Y - SNOW_MIN_Y);
      this.snowPositions[i * 3 + 2] = (Math.random() - 0.5) * SNOW_BOUNDS_XZ * 2;

      this.snowFallSpeed[i] = 0.55 + Math.random() * 0.85;
      this.snowDriftPhase[i] = Math.random() * Math.PI * 2;
      sizes[i] = 2.6 + Math.random() * 3.4;
      alphas[i] = 0.38 + Math.random() * 0.34;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', this.snowPosAttr);
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));

    const mat = new THREE.ShaderMaterial({
      uniforms: this.snowUniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: /* glsl */ `
        attribute float aSize;
        attribute float aAlpha;
        uniform float uPixelRatio;
        varying float vAlpha;

        void main() {
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          float dist = max(2.5, -mvPosition.z);
          // Fade out flakes that drift right in front of the lens so vision is always crystal clear
          float nearFade = smoothstep(2.4, 5.2, dist);
          vAlpha = aAlpha * nearFade;
          gl_PointSize = clamp((aSize * uPixelRatio * 4.2) / dist, 1.6, 8.2);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uTint;
        uniform float uGlow;
        varying float vAlpha;

        void main() {
          float d = length(gl_PointCoord - 0.5);
          if (d > 0.5) discard;
          // Crisp delicate winter snowdot (never blinding white)
          float disc = smoothstep(0.5, 0.16, d);
          gl_FragColor = vec4(uTint * min(uGlow, 0.92), disc * vAlpha);
        }
      `,
    });

    const snowPoints = new THREE.Points(geo, mat);
    snowPoints.name = 'ToyboxSnowfall';
    snowPoints.frustumCulled = false;
    this.group.add(snowPoints);
  }

  private updateSnowfall(
    elapsed: number,
    dt: number,
    pointerWind: PointerWindState,
    audioOverall: number
  ): void {
    const wakeCenterX = pointerWind.ndcX * 14.5;
    const wakeCenterY = (pointerWind.ndcY * 0.5 + 0.5) * 13.0 + 1.0;
    const wakeCenterZ = 4.0 - pointerWind.ndcY * 7.5;
    const windImpulseX = THREE.MathUtils.clamp(pointerWind.vx * 0.14, -4.5, 4.5);
    const windImpulseY = THREE.MathUtils.clamp(-pointerWind.vy * 0.1, -2.2, 2.8);
    const windActive =
      pointerWind.active && (Math.abs(pointerWind.vx) > 0.2 || Math.abs(pointerWind.vy) > 0.2);

    const damping = Math.exp(-dt * 2.3);
    const audioFloat = audioOverall * 0.16;

    for (let i = 0; i < SNOW_COUNT; i++) {
      const idx = i * 3;
      let px = this.snowPositions[idx];
      let py = this.snowPositions[idx + 1];
      let pz = this.snowPositions[idx + 2];

      let vx = this.snowVelX[i] * damping;
      let vy = this.snowVelY[i] * damping;
      let vz = this.snowVelZ[i] * damping;

      // Gentle cursor wind wake swirling nearby snowflakes
      if (windActive) {
        const dx = px - wakeCenterX;
        const dy = py - wakeCenterY;
        const dz = pz - wakeCenterZ;
        const distSq = dx * dx + dy * dy + dz * dz;
        if (distSq < 92) {
          const influence = (1 - distSq / 92) * dt * 6.5;
          vx += windImpulseX * influence;
          vy += windImpulseY * influence + Math.abs(windImpulseX) * influence * 0.15;
          vz += -windImpulseX * 0.25 * influence;
        }
      }

      const phase = this.snowDriftPhase[i];
      const swayX = Math.sin(elapsed * 0.72 + phase) * 0.34;
      const swayZ = Math.cos(elapsed * 0.58 + phase * 1.3) * 0.28;

      px += (swayX + vx) * dt;
      const fallDir = 1 - this.magicFloatAmount * 1.65;
      py += (-this.snowFallSpeed[i] * fallDir + audioFloat + vy) * dt;
      pz += (swayZ + vz) * dt;

      // Seamless boundary wrap (handles both normal downward snowfall & zero-G reverse rising flakes!)
      if (py < SNOW_MIN_Y) {
        py = SNOW_MAX_Y - Math.random() * 1.5;
        px = (Math.random() - 0.5) * SNOW_BOUNDS_XZ * 2;
        pz = (Math.random() - 0.5) * SNOW_BOUNDS_XZ * 2;
        vx = 0;
        vy = 0;
        vz = 0;
      } else if (py > SNOW_MAX_Y + 2) {
        py = this.magicFloatAmount > 0.5 ? SNOW_MIN_Y + Math.random() * 1.5 : SNOW_MAX_Y;
      }

      if (px > SNOW_BOUNDS_XZ) px -= SNOW_BOUNDS_XZ * 2;
      else if (px < -SNOW_BOUNDS_XZ) px += SNOW_BOUNDS_XZ * 2;

      if (pz > SNOW_BOUNDS_XZ) pz -= SNOW_BOUNDS_XZ * 2;
      else if (pz < -SNOW_BOUNDS_XZ) pz += SNOW_BOUNDS_XZ * 2;

      this.snowPositions[idx] = px;
      this.snowPositions[idx + 1] = py;
      this.snowPositions[idx + 2] = pz;
      this.snowVelX[i] = vx;
      this.snowVelY[i] = vy;
      this.snowVelZ[i] = vz;
    }

    this.snowPosAttr.needsUpdate = true;
  }

  private buildSparkleSystem(): void {
    for (let i = 0; i < SPARKLE_POOL_SIZE; i++) {
      this.sparkles.push({
        active: false,
        age: 0,
        maxAge: 1,
        px: 0,
        py: -100,
        pz: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        r: 1,
        g: 1,
        b: 1,
        baseSize: 16,
        twinkleSeed: 0,
      });
      this.sparklePositions[i * 3 + 1] = -100;
      this.sparkleAlphas[i] = 0;
      this.sparkleSizes[i] = 0;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', this.sparklePosAttr);
    geo.setAttribute('aColor', this.sparkleColorAttr);
    geo.setAttribute('aSize', this.sparkleSizeAttr);
    geo.setAttribute('aAlpha', this.sparkleAlphaAttr);

    const mat = new THREE.ShaderMaterial({
      uniforms: this.sparkleUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        attribute vec3 aColor;
        attribute float aSize;
        attribute float aAlpha;
        uniform float uPixelRatio;

        varying vec3 vColor;
        varying float vAlpha;

        void main() {
          vColor = aColor;
          vAlpha = aAlpha;
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          float dist = max(2.5, -mvPosition.z);
          gl_PointSize = clamp((aSize * uPixelRatio * 14.0) / dist, 0.0, 56.0);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vColor;
        varying float vAlpha;

        void main() {
          if (vAlpha <= 0.005) discard;
          vec2 uv = gl_PointCoord - 0.5;
          float d = length(uv);
          if (d > 0.5) discard;

          // Radiant HDR core + crisp 4-point star sparkle glint
          float core = exp(-d * d * 24.0);
          float glow = exp(-d * 5.2) * 0.45;
          float glintX = exp(-abs(uv.y) * 24.0) * exp(-abs(uv.x) * 4.8);
          float glintY = exp(-abs(uv.x) * 24.0) * exp(-abs(uv.y) * 4.8);
          float shape = clamp(core + glow + (glintX + glintY) * 0.72, 0.0, 1.35);

          gl_FragColor = vec4(vColor * (1.1 + core * 0.85), shape * vAlpha);
        }
      `,
    });

    const sparklePoints = new THREE.Points(geo, mat);
    sparklePoints.name = 'SparkleFireworkPool';
    sparklePoints.frustumCulled = false;
    this.group.add(sparklePoints);
  }

  private updateScheduledFireworks(dt: number): void {
    if (this.scheduledFireworks.length === 0) return;

    let writeIdx = 0;
    for (let i = 0; i < this.scheduledFireworks.length; i++) {
      const item = this.scheduledFireworks[i];
      item.delay -= dt;
      if (item.delay <= 0) {
        // Outer shimmering rosette + dazzling warm inner flash
        this.emitSparkles(item.origin, item.count, item.palette, item.speedScale);
        this.emitSparkles(item.origin, 22, ['#ffffff', '#fff2c2'], item.speedScale * 0.45);
      } else {
        this.scheduledFireworks[writeIdx++] = item;
      }
    }
    this.scheduledFireworks.length = writeIdx;
  }

  private updateSparkles(elapsed: number, dt: number): void {
    const drag = Math.exp(-dt * 1.85);
    const gravity = -4.25;
    let anyDirty = false;

    for (let i = 0; i < SPARKLE_POOL_SIZE; i++) {
      const p = this.sparkles[i];
      if (!p.active) continue;

      anyDirty = true;
      p.age += dt;
      if (p.age >= p.maxAge) {
        p.active = false;
        this.sparkleAlphas[i] = 0;
        this.sparkleSizes[i] = 0;
        continue;
      }

      p.vx *= drag;
      p.vy = p.vy * drag + gravity * dt;
      p.vz *= drag;

      p.px += p.vx * dt;
      p.py += p.vy * dt;
      p.pz += p.vz * dt;

      const t = p.age / p.maxAge;
      const popIn = t < 0.12 ? t / 0.12 : 1.0;
      const fadeOut = Math.pow(1 - t, 1.45);
      const glitter = 0.72 + 0.28 * Math.sin(elapsed * 18.0 + p.twinkleSeed);

      const idx = i * 3;
      this.sparklePositions[idx] = p.px;
      this.sparklePositions[idx + 1] = p.py;
      this.sparklePositions[idx + 2] = p.pz;

      this.sparkleColors[idx] = p.r;
      this.sparkleColors[idx + 1] = p.g;
      this.sparkleColors[idx + 2] = p.b;

      this.sparkleSizes[i] = p.baseSize * (0.45 + 0.55 * popIn) * (1 - t * 0.52);
      this.sparkleAlphas[i] = popIn * fadeOut * glitter;
    }

    if (anyDirty) {
      this.sparklePosAttr.needsUpdate = true;
      this.sparkleColorAttr.needsUpdate = true;
      this.sparkleSizeAttr.needsUpdate = true;
      this.sparkleAlphaAttr.needsUpdate = true;
    }
  }
}
