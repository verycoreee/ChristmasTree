import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { THEMES, ThemeConfig, ThemeId, WishItem } from '../config/themes';
import { PointerWindState } from '../cursor/MagicCursorTrail';
import { SkyAurora } from './SkyAurora';
import { WinterStage } from './WinterStage';
import { ChristmasTree, OrnamentRecord } from './ChristmasTree';
import { SnowSystem } from './SnowSystem';

export interface SceneCallbacks {
  onFirstRender?: () => void;
  onOrnamentClick?: (record: OrnamentRecord) => void;
  onStarClick?: () => void;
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
  private readonly pointerPlane = new THREE.Plane();
  private readonly pointerPlaneNormal = new THREE.Vector3();
  private readonly pointerPlaneTarget = new THREE.Vector3(0, 3.6, 0);
  private readonly pointerWorld3D = new THREE.Vector3();
  private pointerInsideCanvas = false;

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
  private readonly handlePointerLeaveBound: () => void;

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
    this.renderer.toneMappingExposure = 1.02;

    this.scene = new THREE.Scene();
    this.targetFogColor.set(this.currentTheme.bgZenith);
    this.fog = new THREE.FogExp2(this.currentTheme.bgZenith, 0.012);
    this.scene.fog = this.fog;

    // Reflections for suspended optical glass & metallic orbs
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = envTex;
    this.scene.environmentIntensity = 0.85;
    pmrem.dispose();

    const aspect = window.innerWidth / Math.max(1, window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(aspect < 0.75 ? 50 : 44, aspect, 0.1, 160);
    this.camera.position.set(0.3, 4.3, 15.6);

    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.target.set(0, 3.65, 0);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.055;
    this.controls.enablePan = false;
    this.controls.minDistance = 5.2;
    this.controls.maxDistance = 19.0;
    this.controls.minPolarAngle = Math.PI * 0.16;
    this.controls.maxPolarAngle = Math.PI * 0.505;
    this.controls.autoRotate = true;
    this.controls.autoRotateSpeed = 0.38;
    this.controls.update();

    this.controls.addEventListener('start', () => {
      this.introActive = false;
      this.lastInteractMs = performance.now();
      this.controls.autoRotate = false;
      this.callbacks.onUserInteract?.();
    });

    // Subtle studio rim lighting for optical orbs
    const hemi = new THREE.HemisphereLight('#c8dcff', '#070a14', 0.45);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#ffffff', 1.15);
    keyLight.position.set(-7, 11, 8);
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#7cc2ff', 0.85);
    rimLight.position.set(8, 6, -8);
    this.scene.add(rimLight);

    // Subsystems
    this.skyAurora = new SkyAurora();
    this.skyAurora.setThemeColors(
      this.currentTheme.bgZenith,
      this.currentTheme.bgHorizon,
      this.currentTheme.auraColor
    );
    this.scene.add(this.skyAurora.group);

    this.stage = new WinterStage();
    this.stage.setThemeColors(
      this.currentTheme.bgZenith,
      this.currentTheme.floorRippleColor,
      this.currentTheme.particleAccent
    );
    this.scene.add(this.stage.group);

    this.tree = new ChristmasTree(this.currentTheme);
    this.scene.add(this.tree.group);

    this.snow = new SnowSystem();
    this.scene.add(this.snow.group);

    // Calibrated optical post-processing
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.36,
      0.42,
      0.9
    );
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    // Events
    this.handleResizeBound = () => this.onResize();
    this.handlePointerDownBound = (e) => this.onPointerDown(e);
    this.handlePointerMoveBound = (e) => this.onPointerMove(e);
    this.handlePointerUpBound = (e) => this.onPointerUp(e);
    this.handlePointerLeaveBound = () => {
      this.pointerInsideCanvas = false;
    };

    window.addEventListener('resize', this.handleResizeBound);
    this.canvas.addEventListener('pointerdown', this.handlePointerDownBound);
    this.canvas.addEventListener('pointermove', this.handlePointerMoveBound);
    this.canvas.addEventListener('pointerup', this.handlePointerUpBound);
    this.canvas.addEventListener('pointerleave', this.handlePointerLeaveBound);

    this.lastTime = performance.now();
    this.animate(this.lastTime);
  }

  public setTheme(themeId: ThemeId): void {
    const theme = THEMES[themeId];
    this.currentTheme = theme;
    this.targetFogColor.set(theme.bgZenith);
    this.tree.setTheme(theme);
    this.skyAurora.setThemeColors(theme.bgZenith, theme.bgHorizon, theme.auraColor);
    this.stage.setThemeColors(theme.bgZenith, theme.floorRippleColor, theme.particleAccent);
  }

  public setDispersed(dispersed: boolean): void {
    this.tree.setDispersed(dispersed);
    this.stage.triggerRipple(0, 0);
  }

  public isDispersed(): boolean {
    return this.tree.isDispersed();
  }

  public triggerStarFinale(): void {
    this.tree.triggerStarFinale();
    this.skyAurora.pulseAtmosphere(1.0);
    this.stage.triggerRipple(0, 0);
  }

  public attachWishInstant(wish: WishItem): OrnamentRecord | null {
    return this.tree.attachWishInstant(wish);
  }

  public launchWishOrnament(wish: WishItem, onLanded?: () => void): void {
    this.tree.launchWishOrnament(wish, () => {
      this.stage.triggerRipple(0, 0);
      onLanded?.();
    });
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
    this.canvas.removeEventListener('pointerleave', this.handlePointerLeaveBound);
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
    this.pointerInsideCanvas = true;
    this.pointerNdc.x = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
    this.pointerNdc.y = -((e.clientY / Math.max(1, window.innerHeight)) * 2 - 1);

    const hit = this.raycastInteractive();
    if (hit) {
      this.canvas.style.cursor = 'pointer';
      if (hit.object.userData.interactiveType === 'ornament') {
        const rec = hit.object.userData.ornamentRef as OrnamentRecord;
        rec.hoverAmount = 1;
        if (this.hoveredOrnament !== rec) {
          this.hoveredOrnament = rec;
          this.tree.nudgeOrnament(rec, 0.5);
        }
      }
    } else {
      this.canvas.style.cursor = 'grab';
      this.hoveredOrnament = null;
    }
  }

  private onPointerUp(e: PointerEvent): void {
    const dist = Math.hypot(e.clientX - this.downX, e.clientY - this.downY);
    if (dist > 6) return;

    this.pointerNdc.x = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
    this.pointerNdc.y = -((e.clientY / Math.max(1, window.innerHeight)) * 2 - 1);
    const hit = this.raycastInteractive();
    if (!hit) return;

    this.callbacks.onUserInteract?.();
    const kind = hit.object.userData.interactiveType as string | undefined;

    if (kind === 'star') {
      this.triggerStarFinale();
      this.callbacks.onStarClick?.();
    } else if (kind === 'ornament') {
      const rec = hit.object.userData.ornamentRef as OrnamentRecord;
      this.tree.nudgeOrnament(rec, 1.5);
      const wp = rec.bodyMesh.getWorldPosition(new THREE.Vector3());
      this.tree.emitBurst(wp, 24, [
        '#' + rec.material.color.getHexString(),
        '#ffffff',
        this.currentTheme.particleAccent,
      ]);
      this.stage.triggerRipple(wp.x, wp.z);
      this.callbacks.onOrnamentClick?.(rec);
    }
  }

  private raycastInteractive(): THREE.Intersection | null {
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const targets = [...this.tree.starHitTargets, ...this.tree.ornamentHitTargets];
    const hits = this.raycaster.intersectObjects(targets, false);
    return hits.length > 0 ? hits[0] : null;
  }

  private updatePointerWorld3D(): void {
    if (!this.pointerInsideCanvas) return;
    this.camera.getWorldDirection(this.pointerPlaneNormal).negate();
    this.pointerPlane.setFromNormalAndCoplanarPoint(
      this.pointerPlaneNormal,
      this.pointerPlaneTarget
    );
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    this.raycaster.ray.intersectPlane(this.pointerPlane, this.pointerWorld3D);
  }

  private animate = (now: number): void => {
    if (this.destroyed) return;
    this.rafId = requestAnimationFrame(this.animate);

    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.elapsed += dt;

    if (this.introActive) {
      this.introProgress = Math.min(1, this.introProgress + dt / 1.55);
      const ease = 1 - Math.pow(1 - this.introProgress, 3);
      const isNarrow = window.innerWidth < 640;
      const targetZ = isNarrow ? 14.6 : 12.6;
      const targetY = isNarrow ? 4.2 : 4.2;
      this.camera.position.z = THREE.MathUtils.lerp(15.6, targetZ, ease);
      this.camera.position.y = THREE.MathUtils.lerp(4.3, targetY, ease);
      if (this.introProgress >= 1) {
        this.introActive = false;
      }
    }

    if (
      this.autoRotateWanted &&
      !this.controls.autoRotate &&
      now - this.lastInteractMs > 5500
    ) {
      this.controls.autoRotate = true;
    }

    this.controls.update();
    this.updatePointerWorld3D();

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
    this.stage.update(this.elapsed, dt, audio.overall);
    this.tree.update(
      this.elapsed,
      dt,
      audio,
      this.pointerWorld3D,
      this.pointerInsideCanvas,
      this.camera.position
    );
    this.snow.update(this.elapsed, dt, pointerWind);

    this.composer.render();

    if (!this.firstFrameFired) {
      this.firstFrameFired = true;
      this.callbacks.onFirstRender?.();
    }
  };
}
