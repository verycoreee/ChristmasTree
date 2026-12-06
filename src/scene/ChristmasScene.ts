import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { LightPatternId, THEMES, ThemeConfig, ThemeId, WishItem } from '../config/themes';
import { PointerWindState } from '../cursor/MagicCursorTrail';
import { SkyAurora } from './SkyAurora';
import { GiftObject, WinterStage } from './WinterStage';
import { ChristmasTree, OrnamentRecord } from './ChristmasTree';
import { SnowSystem } from './SnowSystem';

export interface SceneCallbacks {
  onFirstRender?: () => void;
  onOrnamentClick?: (record: OrnamentRecord) => void;
  onStarClick?: () => void;
  onGiftClick?: (gift: GiftObject) => void;
  onUserInteract?: () => void;
  getAudioEnergy?: () => { bass: number; mid: number; high: number; overall: number };
  getPointerWind?: () => PointerWindState;
}

export class ChristmasScene {
  private readonly canvas: HTMLCanvasElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly controls: OrbitControls;
  private readonly composer: EffectComposer;
  private readonly bloomPass: UnrealBloomPass;

  private readonly skyAurora: SkyAurora;
  private readonly stage: WinterStage;
  private readonly tree: ChristmasTree;
  private readonly snow: SnowSystem;

  private readonly fog: THREE.FogExp2;
  private readonly targetFogColor = new THREE.Color();

  private readonly raycaster = new THREE.Raycaster();
  private readonly pointerNdc = new THREE.Vector2();
  private downX = 0;
  private downY = 0;
  private hoveredOrnament: OrnamentRecord | null = null;

  private callbacks: SceneCallbacks;
  private currentTheme: ThemeConfig;
  private autoRotateWanted = true;
  private lastInteractMs = 0;
  private introProgress = 0;
  private introActive = true;
  private firstFrameFired = false;

  private rafId = 0;
  private lastTime = performance.now();
  private elapsed = 0;
  private destroyed = false;

  private readonly handleResizeBound: () => void;
  private readonly handlePointerDownBound: (e: PointerEvent) => void;
  private readonly handlePointerMoveBound: (e: PointerEvent) => void;
  private readonly handlePointerUpBound: (e: PointerEvent) => void;

  constructor(
    canvas: HTMLCanvasElement,
    initialThemeId: ThemeId,
    callbacks: SceneCallbacks
  ) {
    this.canvas = canvas;
    this.callbacks = callbacks;
    this.currentTheme = THEMES[initialThemeId];

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.targetFogColor.set(this.currentTheme.fogColor);
    this.fog = new THREE.FogExp2(this.currentTheme.fogColor, 0.022);
    this.scene.fog = this.fog;

    // Environment reflections for blown-glass baubles and satin ribbons
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = envTex;
    this.scene.environmentIntensity = 0.55;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(
      window.innerWidth / Math.max(1, window.innerHeight) < 0.75 ? 50 : 44,
      window.innerWidth / Math.max(1, window.innerHeight),
      0.1,
      160
    );
    this.camera.position.set(0.4, 4.4, 15.8);

    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.target.set(0, 3.75, 0);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.055;
    this.controls.enablePan = false;
    this.controls.minDistance = 4.8;
    this.controls.maxDistance = 18.5;
    this.controls.minPolarAngle = Math.PI * 0.16;
    this.controls.maxPolarAngle = Math.PI * 0.505;
    this.controls.autoRotate = true;
    this.controls.autoRotateSpeed = 0.45;
    this.controls.update();

    this.controls.addEventListener('start', () => {
      this.introActive = false;
      this.lastInteractMs = performance.now();
      this.controls.autoRotate = false;
      this.callbacks.onUserInteract?.();
    });

    // Lighting
    const hemi = new THREE.HemisphereLight('#bfd9ff', '#162138', 0.48);
    this.scene.add(hemi);

    const moonLight = new THREE.DirectionalLight('#dbeafe', 1.05);
    moonLight.position.set(-7.5, 13, 9);
    moonLight.castShadow = true;
    moonLight.shadow.mapSize.set(1024, 1024);
    moonLight.shadow.camera.near = 2;
    moonLight.shadow.camera.far = 32;
    const d = 6.5;
    moonLight.shadow.camera.left = -d;
    moonLight.shadow.camera.right = d;
    moonLight.shadow.camera.top = d;
    moonLight.shadow.camera.bottom = -d;
    this.scene.add(moonLight);

    const rimLight = new THREE.DirectionalLight('#ffd18b', 0.72);
    rimLight.position.set(8, 7, -8);
    this.scene.add(rimLight);

    // Subsystems
    this.skyAurora = new SkyAurora();
    this.skyAurora.setThemeColors(
      this.currentTheme.skyZenith,
      this.currentTheme.skyMid,
      this.currentTheme.skyHorizon,
      this.currentTheme.auroraPrimary,
      this.currentTheme.auroraSecondary,
      this.currentTheme.auroraAccent,
      this.currentTheme.coreGlowColor
    );
    this.scene.add(this.skyAurora.group);

    this.stage = new WinterStage();
    this.scene.add(this.stage.group);

    this.tree = new ChristmasTree(this.currentTheme);
    this.scene.add(this.tree.group);

    this.snow = new SnowSystem();
    this.scene.add(this.snow.group);

    // Post-processing
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.5,
      0.48,
      0.94
    );
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    // Events
    this.handleResizeBound = () => this.onResize();
    this.handlePointerDownBound = (e) => this.onPointerDown(e);
    this.handlePointerMoveBound = (e) => this.onPointerMove(e);
    this.handlePointerUpBound = (e) => this.onPointerUp(e);

    window.addEventListener('resize', this.handleResizeBound);
    this.canvas.addEventListener('pointerdown', this.handlePointerDownBound);
    this.canvas.addEventListener('pointermove', this.handlePointerMoveBound);
    this.canvas.addEventListener('pointerup', this.handlePointerUpBound);

    this.lastTime = performance.now();
    this.animate(this.lastTime);
  }

  public setTheme(themeId: ThemeId): void {
    const theme = THEMES[themeId];
    this.currentTheme = theme;
    this.targetFogColor.set(theme.fogColor);
    this.tree.setTheme(theme);
    this.skyAurora.setThemeColors(
      theme.skyZenith,
      theme.skyMid,
      theme.skyHorizon,
      theme.auroraPrimary,
      theme.auroraSecondary,
      theme.auroraAccent,
      theme.coreGlowColor
    );
  }

  public setLightPattern(pattern: LightPatternId): void {
    this.tree.setLightPattern(pattern);
  }

  public setAutoRotate(enabled: boolean): void {
    this.autoRotateWanted = enabled;
    this.controls.autoRotate = enabled;
  }

  public triggerSnowGust(): void {
    this.snow.triggerGust();
  }

  public triggerStarFinale(): void {
    this.tree.triggerStarFinale();
    this.skyAurora.pulseAurora(1.1);
  }

  public attachWishInstant(wish: WishItem): OrnamentRecord | null {
    return this.tree.attachWishInstant(wish);
  }

  public launchWishOrnament(wish: WishItem, onLanded?: () => void): void {
    this.tree.launchWishOrnament(wish, onLanded);
  }

  public getWishOrnament(wishId: string): OrnamentRecord | undefined {
    return this.tree.getWishOrnament(wishId);
  }

  public captureFrameDataUrl(): string {
    this.composer.render();
    return this.renderer.domElement.toDataURL('image/png');
  }

  public destroy(): void {
    this.destroyed = true;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResizeBound);
    this.canvas.removeEventListener('pointerdown', this.handlePointerDownBound);
    this.canvas.removeEventListener('pointermove', this.handlePointerMoveBound);
    this.canvas.removeEventListener('pointerup', this.handlePointerUpBound);
    this.controls.dispose();
    this.composer.dispose();
    this.renderer.dispose();
  }

  private onResize(): void {
    const w = window.innerWidth;
    const h = Math.max(1, window.innerHeight);
    const aspect = w / h;
    this.camera.fov = aspect < 0.75 ? 50 : 44;
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
    this.bloomPass.setSize(w, h);
  }

  private onPointerDown(e: PointerEvent): void {
    this.downX = e.clientX;
    this.downY = e.clientY;
  }

  private onPointerMove(e: PointerEvent): void {
    const hit = this.raycastInteractive(e.clientX, e.clientY);
    if (hit) {
      this.canvas.style.cursor = 'pointer';
      if (hit.object.userData.interactiveType === 'ornament') {
        const rec = hit.object.userData.ornamentRef as OrnamentRecord;
        rec.hoverAmount = 1;
        if (this.hoveredOrnament !== rec) {
          this.hoveredOrnament = rec;
          this.tree.nudgeOrnament(rec, 0.55);
        }
      }
    } else {
      this.canvas.style.cursor = 'grab';
      this.hoveredOrnament = null;
    }
  }

  private onPointerUp(e: PointerEvent): void {
    const dist = Math.hypot(e.clientX - this.downX, e.clientY - this.downY);
    if (dist > 6) return; // orbit drag, not click

    const hit = this.raycastInteractive(e.clientX, e.clientY);
    if (!hit) return;

    this.callbacks.onUserInteract?.();
    const kind = hit.object.userData.interactiveType as string | undefined;

    if (kind === 'star') {
      this.triggerStarFinale();
      this.callbacks.onStarClick?.();
    } else if (kind === 'ornament') {
      const rec = hit.object.userData.ornamentRef as OrnamentRecord;
      this.tree.nudgeOrnament(rec, 1.8);
      const wp = rec.bodyMesh.getWorldPosition(new THREE.Vector3());
      this.tree.emitBurst(wp, 26, [
        '#' + rec.material.color.getHexString(),
        '#ffffff',
        '#ffe394',
      ]);
      this.callbacks.onOrnamentClick?.(rec);
    } else if (kind === 'gift') {
      const gift = hit.object.userData.giftRef as GiftObject;
      const burstPos = this.stage.bounceGift(gift);
      this.tree.emitBurst(burstPos, 28, ['#f6c86e', '#ffffff', '#ff6b6b']);
      this.callbacks.onGiftClick?.(gift);
    }
  }

  private raycastInteractive(clientX: number, clientY: number): THREE.Intersection | null {
    this.pointerNdc.x = (clientX / Math.max(1, window.innerWidth)) * 2 - 1;
    this.pointerNdc.y = -((clientY / Math.max(1, window.innerHeight)) * 2 - 1);
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);

    const targets = [
      ...this.tree.starHitTargets,
      ...this.tree.ornamentHitTargets,
      ...this.stage.giftHitTargets,
    ];
    const hits = this.raycaster.intersectObjects(targets, false);
    return hits.length > 0 ? hits[0] : null;
  }

  private animate = (now: number): void => {
    if (this.destroyed) return;
    this.rafId = requestAnimationFrame(this.animate);

    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.elapsed += dt;

    // Gentle non-blocking intro glide
    if (this.introActive) {
      this.introProgress = Math.min(1, this.introProgress + dt / 1.55);
      const ease = 1 - Math.pow(1 - this.introProgress, 3);
      const isNarrow = window.innerWidth < 640;
      const targetZ = isNarrow ? 14.6 : 12.6;
      const targetY = isNarrow ? 4.3 : 4.35;
      this.camera.position.z = THREE.MathUtils.lerp(15.8, targetZ, ease);
      this.camera.position.y = THREE.MathUtils.lerp(4.4, targetY, ease);
      if (this.introProgress >= 1) {
        this.introActive = false;
      }
    }

    // Resume auto-rotate smoothly after 5.5s idle
    if (
      this.autoRotateWanted &&
      !this.controls.autoRotate &&
      now - this.lastInteractMs > 5500
    ) {
      this.controls.autoRotate = true;
    }

    this.controls.update();

    const audio = this.callbacks.getAudioEnergy?.() ?? {
      bass: 0,
      mid: 0,
      high: 0,
      overall: 0,
    };
    const pointerWind = this.callbacks.getPointerWind?.() ?? {
      ndcX: 0,
      ndcY: 0,
      vx: 0,
      vy: 0,
      active: false,
    };

    this.fog.color.lerp(this.targetFogColor, Math.min(1, dt * 2.5));
    this.skyAurora.update(this.elapsed, dt, audio.overall);
    this.stage.update(this.elapsed, dt);
    this.tree.update(this.elapsed, dt, audio, pointerWind);
    this.snow.update(this.elapsed, dt, pointerWind);

    this.composer.render();

    if (!this.firstFrameFired) {
      this.firstFrameFired = true;
      this.callbacks.onFirstRender?.();
    }
  };
}
