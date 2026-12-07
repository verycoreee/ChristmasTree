import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { AudioEnergy } from '../audio/AudioEngine';
import { SurpriseIconKey } from '../config/surprises';
import { TOWN_MOODS } from '../config/themes';
import {
  CAMERA_PRESETS,
  LANDMARKS,
  NPC_DEFINITIONS,
} from '../config/worldLayout';
import { PointerWindState } from '../cursor/MagicCursorTrail';
import { CameraDirector } from '../gameplay/CameraDirector';
import { CollisionWorld } from '../gameplay/CollisionWorld';
import { PlayerHero } from '../gameplay/PlayerHero';
import { QuestSystem, ShardCollectEvent } from '../gameplay/QuestSystem';
import {
  CameraFocusTarget,
  CameraMode,
  DialogPayload,
  HeroMoveInput,
  NpcId,
  ProximityPrompt,
  QuestProgress,
  ShardId,
  TownMoodId,
  WishItem,
} from '../types/gameContracts';
import { CottagesAndTurret } from '../world/CottagesAndTurret';
import { SkyTrain } from '../world/SkyTrain';
import { TownAtmosphere } from '../world/TownAtmosphere';
import { TownIsland } from '../world/TownIsland';
import { TownNPCs } from '../world/TownNPCs';
import { WishOrnamentRecord, WonderTree } from '../world/WonderTree';

export interface HoverHintPayload {
  label: string;
  accent: string;
  x: number;
  y: number;
}

export interface TownGameSceneCallbacks {
  onFirstRender?: () => void;
  onUserInteract?: () => void;
  onModeChange?: (mode: CameraMode) => void;
  onProximityChange?: (prompt: ProximityPrompt | null) => void;
  onHoverHint?: (hint: HoverHintPayload | null) => void;
  onDialogOpen?: (dialog: DialogPayload) => void;
  onWishSelect?: (record: WishOrnamentRecord) => void;
  onShardCollect?: (event: ShardCollectEvent) => void;
  onNpcTalk?: (id: NpcId, isFirstTime: boolean) => void;
  onBellRing?: (spawnedShard: boolean) => void;
  onBaubleBounce?: (spawnedShard: boolean) => void;
  onApplePick?: (info: { isGolden: boolean; remaining: number }) => void;
  onOrbitalSpin?: () => void;
  onTreeWishRequest?: () => void;
  onGiftShopDraw?: () => void;
  onBaseGiftOpen?: () => void;
  onSnowballPop?: () => void;
  onFloatingToyPoke?: (info: { label: string; noteIndex: number }) => void;
  onHeroTap?: () => void;
  onLampToggle?: (info: { modeName: string; coloredCount: number }) => void;
  onBakeryTreat?: () => void;
  onTrainInteract?: (spawnedShard: boolean) => void;
  onStarClick?: () => void;
  onOverviewReset?: () => void;
  onFootstep?: () => void;
  onJump?: () => void;
  isGameplayInputBlocked?: () => boolean;
  getAudioEnergy: () => AudioEnergy;
  getPointerWind: () => PointerWindState;
}

const SQUIRREL_GROVE_FOCUS: CameraFocusTarget = {
  position: [1.4, 4.4, 11.2],
  target: [5.4, 1.4, 5.4],
};

export class TownGameScene {
  private readonly canvas: HTMLCanvasElement;
  private readonly callbacks: TownGameSceneCallbacks;

  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly composer: EffectComposer;
  private readonly bloomPass: UnrealBloomPass;
  private readonly envRT: THREE.WebGLRenderTarget;

  // Lighting & atmospheric fog with smooth mood interpolation
  private readonly fog: THREE.FogExp2;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly moonLight: THREE.DirectionalLight;
  private readonly plazaLight: THREE.PointLight;
  private readonly targetFogColor = new THREE.Color();
  private readonly targetHemiSky = new THREE.Color();
  private readonly targetHemiGround = new THREE.Color();
  private readonly targetMoonColor = new THREE.Color();
  private readonly targetPlazaColor = new THREE.Color();

  // World & gameplay subsystems (Workers 1-3)
  private readonly townIsland: TownIsland;
  private readonly cottages: CottagesAndTurret;
  private readonly wonderTree: WonderTree;
  private readonly skyTrain: SkyTrain;
  private readonly townNpcs: TownNPCs;
  private readonly atmosphere: TownAtmosphere;
  private readonly collisionWorld: CollisionWorld;
  private readonly hero: PlayerHero;
  private readonly questSystem: QuestSystem;
  private readonly cameraDirector: CameraDirector;

  // Input state
  private readonly keysDown = new Set<string>();
  private virtualForward = 0;
  private virtualRight = 0;
  private virtualJumpPulse = false;
  private readonly heroInput: HeroMoveInput = {
    forward: 0,
    right: 0,
    sprint: false,
    jumpPressed: false,
  };

  // Pointer drag / raycast state
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointerNdc = new THREE.Vector2();
  private pointerDownPos = { x: 0, y: 0 };
  private lastDragX = 0;
  private isPointerDownOnCanvas = false;
  private isDraggingPlayCam = false;
  private lastHoverCheckMs = 0;

  // Proximity & timers
  private currentProximity: ProximityPrompt | null = null;
  private trainShardTimer: number | null = null;
  private magicFloatActive = true;
  private lastSurpriseOrigin = new THREE.Vector3(0, 1.35, 2.5);
  private lastHoverActive = false;

  // Reusable scratch vectors (zero per-frame allocations)
  private readonly tmpTrainCamPos = new THREE.Vector3();
  private readonly tmpTrainLookAt = new THREE.Vector3();
  private readonly tmpWorldPos = new THREE.Vector3();

  // Loop lifecycle
  private rafId = 0;
  private lastFrameMs = performance.now();
  private elapsed = 0;
  private firstRendered = false;
  private destroyed = false;

  constructor(
    canvas: HTMLCanvasElement,
    initialMoodId: TownMoodId,
    callbacks: TownGameSceneCallbacks
  ) {
    this.canvas = canvas;
    this.callbacks = callbacks;

    const initialMood = TOWN_MOODS[initialMoodId];
    const width = window.innerWidth;
    const height = window.innerHeight;

    // 1. Renderer configured for Pixar / Switch vinyl-toy warmth & soft shadows
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height, false);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.9;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    // 2. Scene, Fog & Subtle RoomEnvironment IBL (crisp lacquer & brass highlights without washing out night snow!)
    this.scene = new THREE.Scene();
    this.fog = new THREE.FogExp2(initialMood.fogColor, 0.0042);
    this.scene.fog = this.fog;

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 0.14;
    pmrem.dispose();

    // 3. Camera & Calibrated Post-processing pipeline (high threshold so ONLY HDR bulbs/stars glow softly)
    this.camera = new THREE.PerspectiveCamera(42, width / Math.max(1, height), 0.15, 220);

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(width, height),
      0.14,
      0.26,
      1.65
    );
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    // 4. Warm-Cool Switch Toybox Night Lighting (rich velvety contrast, zero white washout)
    this.hemiLight = new THREE.HemisphereLight(
      initialMood.hemiSky,
      initialMood.hemiGround,
      0.38
    );
    this.scene.add(this.hemiLight);

    this.moonLight = new THREE.DirectionalLight(initialMood.moonLightColor, 0.78);
    this.moonLight.position.set(14.5, 21.5, 13.0);
    this.moonLight.castShadow = true;
    this.moonLight.shadow.mapSize.set(1024, 1024);
    this.moonLight.shadow.camera.near = 2;
    this.moonLight.shadow.camera.far = 56;
    this.moonLight.shadow.camera.left = -18;
    this.moonLight.shadow.camera.right = 18;
    this.moonLight.shadow.camera.top = 18;
    this.moonLight.shadow.camera.bottom = -18;
    this.moonLight.shadow.bias = -0.0005;
    this.moonLight.shadow.normalBias = 0.025;
    this.scene.add(this.moonLight);

    // Subtle cool rim backlight separating vinyl silhouettes & snow-capped pines
    const rimLight = new THREE.DirectionalLight('#7eaef8', 0.22);
    rimLight.position.set(-14, 11, -16);
    this.scene.add(rimLight);

    // Warm central amber plaza fill radiating gently outward from WonderTree square
    this.plazaLight = new THREE.PointLight(initialMood.warmLampColor, 1.05, 18, 1.8);
    this.plazaLight.position.set(0, 3.65, 0.8);
    this.scene.add(this.plazaLight);

    this.targetFogColor.set(initialMood.fogColor);
    this.targetHemiSky.set(initialMood.hemiSky);
    this.targetHemiGround.set(initialMood.hemiGround);
    this.targetMoonColor.set(initialMood.moonLightColor);
    this.targetPlazaColor.set(initialMood.warmLampColor);

    // 5. Instantiate all Christmas Town World & Gameplay Modules
    this.atmosphere = new TownAtmosphere(initialMood);
    this.townIsland = new TownIsland();
    this.cottages = new CottagesAndTurret();
    this.wonderTree = new WonderTree();
    this.skyTrain = new SkyTrain();
    this.townNpcs = new TownNPCs();
    this.collisionWorld = new CollisionWorld();
    this.hero = new PlayerHero();
    this.questSystem = new QuestSystem();
    this.cameraDirector = new CameraDirector(this.camera, this.canvas);

    this.scene.add(
      this.atmosphere.group,
      this.townIsland.group,
      this.cottages.group,
      this.wonderTree.group,
      this.skyTrain.group,
      this.townNpcs.group,
      this.hero.group,
      this.questSystem.group
    );

    // Sync saved quest state onto NPC overhead speech badges
    this.syncNpcQuestBadges();

    // 6. Bind DOM / keyboard / pointer events
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleWindowBlur);
    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
    this.canvas.addEventListener('dblclick', this.handleDoubleClick);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);

    // 7. Start animation loop
    this.lastFrameMs = performance.now();
    this.rafId = requestAnimationFrame(this.animate);
  }

  // =========================================================================
  // Public Scene API
  // =========================================================================

  public setCameraMode(mode: CameraMode): void {
    const prevMode = this.cameraDirector.getMode();
    if (prevMode === mode) {
      if (mode === 'diorama') {
        this.focusPreset(window.innerWidth < 768 ? 'dioramaMobile' : 'dioramaDefault');
      }
      return;
    }

    this.cameraDirector.setMode(mode, this.hero.position, this.hero.yaw);
    this.hero.setTargetWalkPoint(null);
    this.isDraggingPlayCam = false;

    if (mode !== 'play' && this.currentProximity !== null) {
      this.currentProximity = null;
      this.callbacks.onProximityChange?.(null);
    }

    if (mode === 'train') {
      const locoPos = this.skyTrain.triggerWhistleBoost();
      const spawned = this.questSystem.spawnShard(
        'shard-train',
        locoPos.clone().add(new THREE.Vector3(0, 1.0, 0))
      );
      this.callbacks.onTrainInteract?.(spawned);

      // Reward riding the train automatically once settled onto the railway vista
      if (!this.questSystem.isCollected('shard-train')) {
        if (this.trainShardTimer !== null) {
          window.clearTimeout(this.trainShardTimer);
        }
        this.trainShardTimer = window.setTimeout(() => {
          this.trainShardTimer = null;
          if (this.destroyed) return;
          const evt = this.questSystem.collectShardById('shard-train');
          if (evt) {
            this.handleShardCollected(evt);
          }
        }, 720);
      }
    }

    this.callbacks.onModeChange?.(mode);
  }

  public getCameraMode(): CameraMode {
    return this.cameraDirector.getMode();
  }

  public setMood(id: TownMoodId): void {
    const mood = TOWN_MOODS[id];
    this.atmosphere.setMood(mood);
    this.targetFogColor.set(mood.fogColor);
    this.targetHemiSky.set(mood.hemiSky);
    this.targetHemiGround.set(mood.hemiGround);
    this.targetMoonColor.set(mood.moonLightColor);
    this.targetPlazaColor.set(mood.warmLampColor);
  }

  public attachWishInstant(wish: WishItem): void {
    this.wonderTree.attachWishInstant(wish);
  }

  public launchWishOrnament(wish: WishItem, onLanded?: () => void): void {
    // Frame the full heroic tree + moon + sky lanterns cleanly without clipping the crown star!
    this.cameraDirector.focusDioramaTarget(CAMERA_PRESETS.wonderTree);

    // Stage 1 launch sparkles + sequential clockwise plaza street lamp streaming wave
    this.atmosphere.emitSparkles(
      new THREE.Vector3(0, 1.35, 3.65),
      32,
      [wish.color, '#72d6ff', '#ffe894'],
      1.05
    );
    this.townIsland.triggerLampWave();

    this.wonderTree.launchWishOrnament(
      wish,
      () => {
        // Stage 4: Wish ornament lands gently on its branch with 3D hearts & sparkles!
        this.hero.triggerCelebrate();
        this.atmosphere.emitSparkles(
          new THREE.Vector3(0, 4.6, 1.5),
          48,
          [wish.color, '#ffe494', '#72d6ff', '#ffffff'],
          1.25
        );
        this.atmosphere.emitHeartStarBurst(new THREE.Vector3(0, 4.2, 2.2), 10);
        onLanded?.();
      },
      () => {
        // Stage 3 (Crown Star Peak Ignition!): Sky Lanterns + Shooting Stars + Wish Fireworks!
        this.atmosphere.emitSparkles(
          new THREE.Vector3(0, 8.55, 0),
          72,
          [wish.color, '#ffe894', '#ffb84d', '#72d6ff', '#ffffff'],
          1.45
        );
        this.atmosphere.triggerWishAtmosphereShow(wish.color);
        this.townIsland.triggerLampWave();
      }
    );
  }

  public bounceMysteryBauble(): void {
    const idx = Math.random() < 0.5 ? 0 : 1;
    this.interactWithBauble(this.townIsland.baubleHitTargets[idx]);
  }

  public spawn3DSurpriseProp(iconKey: SurpriseIconKey): void {
    this.townIsland.spawn3DSurpriseProp(this.lastSurpriseOrigin, iconKey);
  }

  public toggleMagicFloat(): boolean {
    this.magicFloatActive = !this.magicFloatActive;
    this.townIsland.setMagicFloat(this.magicFloatActive);
    this.wonderTree.setMagicFloat(this.magicFloatActive);
    this.cottages.setMagicFloat(this.magicFloatActive);
    this.townNpcs.setMagicFloat(this.magicFloatActive);
    this.atmosphere.setMagicFloat(this.magicFloatActive);
    this.hero.setMagicFloat(this.magicFloatActive);

    if (this.magicFloatActive) {
      this.atmosphere.emitSparkles(
        new THREE.Vector3(0, 3.2, 0),
        76,
        ['#72d6ff', '#ffe694', '#ff7fb8', '#ffffff'],
        1.6
      );
      this.atmosphere.emitHeartStarBurst(new THREE.Vector3(0, 2.8, 2.4), 12);
    } else {
      this.atmosphere.emitSparkles(
        new THREE.Vector3(0, 1.2, 1.8),
        34,
        ['#ffe694', '#ffffff'],
        0.95
      );
    }

    return this.magicFloatActive;
  }

  public isMagicFloatActive(): boolean {
    return this.magicFloatActive;
  }

  public toggleAutoRotate(): boolean {
    const next = !this.cameraDirector.isAutoRotateEnabled();
    this.cameraDirector.setAutoRotateEnabled(next);
    return next;
  }

  public isAutoRotateEnabled(): boolean {
    return this.cameraDirector.isAutoRotateEnabled();
  }

  public resetOverview(): void {
    this.cameraDirector.resetOverview();
  }

  public summonTrainBoost(): void {
    this.interactWithTrain();
  }

  public focusPreset(key: keyof typeof CAMERA_PRESETS): void {
    const target = CAMERA_PRESETS[key];
    if (!target) return;
    if (this.getCameraMode() !== 'diorama') {
      this.setCameraMode('diorama');
    }
    this.cameraDirector.focusDioramaTarget(target);
  }

  public getQuestProgress(): QuestProgress {
    return this.questSystem.getProgress();
  }

  public setVirtualMove(forward: number, right: number): void {
    this.virtualForward = THREE.MathUtils.clamp(forward, -1, 1);
    this.virtualRight = THREE.MathUtils.clamp(right, -1, 1);
  }

  public triggerJump(): void {
    if (this.getCameraMode() !== 'play') return;
    this.virtualJumpPulse = true;
  }

  public triggerPrimaryInteract(): void {
    if (!this.currentProximity) return;
    this.callbacks.onUserInteract?.();
    const prompt = this.currentProximity;

    switch (prompt.kind) {
      case 'npc':
        this.interactWithNpc(prompt.id as NpcId);
        break;
      case 'bell':
        this.interactWithBell();
        break;
      case 'bauble': {
        const idx = prompt.id === 'bauble-sw' ? 0 : 1;
        this.interactWithBauble(this.townIsland.baubleHitTargets[idx]);
        break;
      }
      case 'apple':
        this.interactWithApple();
        break;
      case 'orbital': {
        const idx = prompt.id === 'orbital-sw' ? 0 : 1;
        this.interactWithOrbital(this.townIsland.orbitalHitTargets[idx]);
        break;
      }
      case 'tree-wish':
        this.interactWithTreeWish();
        break;
      case 'tree-star':
        this.interactWithStar();
        break;
      case 'train':
        this.interactWithTrain();
        break;
      default:
        break;
    }
  }

  public captureFrameDataUrl(): string {
    this.composer.render();
    return this.renderer.domElement.toDataURL('image/png');
  }

  public destroy(): void {
    this.destroyed = true;
    cancelAnimationFrame(this.rafId);
    if (this.trainShardTimer !== null) {
      window.clearTimeout(this.trainShardTimer);
      this.trainShardTimer = null;
    }

    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleWindowBlur);
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
    this.canvas.removeEventListener('dblclick', this.handleDoubleClick);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);

    this.cameraDirector.dispose();
    this.envRT.dispose();
    this.composer.dispose();
    this.renderer.dispose();
  }

  // =========================================================================
  // Core Frame Update
  // =========================================================================

  private readonly animate = (nowMs: number): void => {
    if (this.destroyed) return;
    this.rafId = requestAnimationFrame(this.animate);

    const dt = Math.min(0.05, Math.max(0.001, (nowMs - this.lastFrameMs) / 1000));
    this.lastFrameMs = nowMs;
    this.elapsed += dt;

    const audio = this.callbacks.getAudioEnergy();
    const pointerWind = this.callbacks.getPointerWind();
    const mode = this.cameraDirector.getMode();

    // 1. Smoothly interpolate mood lighting & atmospheric fog
    const moodAlpha = 1 - Math.exp(-dt * 2.8);
    this.fog.color.lerp(this.targetFogColor, moodAlpha);
    this.hemiLight.color.lerp(this.targetHemiSky, moodAlpha);
    this.hemiLight.groundColor.lerp(this.targetHemiGround, moodAlpha);
    this.moonLight.color.lerp(this.targetMoonColor, moodAlpha);
    this.plazaLight.color.lerp(this.targetPlazaColor, moodAlpha);
    this.plazaLight.intensity = 1.05 + Math.sin(this.elapsed * 2.4) * 0.08 + audio.bass * 0.22;

    // 2. Update PlayerHero (active keyboard/virtual controls in Play mode; idle breathing in others)
    const isBlocked = this.callbacks.isGameplayInputBlocked?.() ?? false;
    if (mode === 'play' && !isBlocked) {
      const keyForward =
        (this.keysDown.has('KeyW') || this.keysDown.has('ArrowUp') ? 1 : 0) -
        (this.keysDown.has('KeyS') || this.keysDown.has('ArrowDown') ? 1 : 0);
      const keyRight =
        (this.keysDown.has('KeyD') || this.keysDown.has('ArrowRight') ? 1 : 0) -
        (this.keysDown.has('KeyA') || this.keysDown.has('ArrowLeft') ? 1 : 0);

      this.heroInput.forward = THREE.MathUtils.clamp(keyForward + this.virtualForward, -1, 1);
      this.heroInput.right = THREE.MathUtils.clamp(keyRight + this.virtualRight, -1, 1);
      this.heroInput.sprint =
        this.keysDown.has('ShiftLeft') || this.keysDown.has('ShiftRight');
      this.heroInput.jumpPressed = this.keysDown.has('Space') || this.virtualJumpPulse;
      this.virtualJumpPulse = false;

      if (Math.abs(this.heroInput.forward) > 0.1 || Math.abs(this.heroInput.right) > 0.1) {
        this.callbacks.onUserInteract?.();
      }
    } else {
      this.heroInput.forward = 0;
      this.heroInput.right = 0;
      this.heroInput.sprint = false;
      this.heroInput.jumpPressed = false;
      this.virtualJumpPulse = false;
    }

    this.hero.update(
      this.elapsed,
      dt,
      this.heroInput,
      this.cameraDirector.getPlayCameraYaw(),
      this.collisionWorld,
      mode === 'play' ? () => this.callbacks.onFootstep?.() : undefined,
      mode === 'play' ? () => this.callbacks.onJump?.() : undefined
    );

    // 3. Update world subsystems
    this.skyTrain.update(this.elapsed, dt);
    this.skyTrain.getTrainCameraPose(this.tmpTrainCamPos, this.tmpTrainLookAt);

    this.cameraDirector.update(
      dt,
      this.hero.position,
      this.tmpTrainCamPos,
      this.tmpTrainLookAt
    );

    this.townIsland.update(this.elapsed, dt, audio.overall);
    this.cottages.update(this.elapsed, dt);
    this.wonderTree.update(this.elapsed, dt, audio);
    this.townNpcs.update(this.elapsed, dt, this.hero.position, this.camera.position);
    this.atmosphere.update(this.elapsed, dt, pointerWind, audio.overall);

    // 4. Update collectible Starlight Shards (auto magnetic pickup in Play mode)
    const collectedEvent = this.questSystem.update(
      this.elapsed,
      dt,
      this.hero.position,
      mode === 'play'
    );
    if (collectedEvent) {
      this.handleShardCollected(collectedEvent);
    }

    // 5. Update Play-mode proximity prompt & tactile Zelda hero snowball bump!
    if (mode === 'play') {
      this.updateProximityPrompt();
      const bumpedPos = this.townIsland.checkHeroSnowballBump(this.hero.position);
      if (bumpedPos) {
        this.hero.triggerCelebrate();
        this.atmosphere.emitHeartStarBurst(bumpedPos, 14);
        this.atmosphere.emitSparkles(bumpedPos, 32, ['#ff7ab8', '#68d4ff', '#ffe694'], 1.15);
        this.callbacks.onSnowballPop?.();
      }
    }

    // 6. Render via EffectComposer (ACES + UnrealBloom)
    this.composer.render();

    if (!this.firstRendered) {
      this.firstRendered = true;
      this.callbacks.onFirstRender?.();
    }
  };

  // =========================================================================
  // Proximity & Interaction Logic
  // =========================================================================

  private updateProximityPrompt(): void {
    const hx = this.hero.position.x;
    const hz = this.hero.position.z;

    let bestDist = Infinity;
    let bestPrompt: ProximityPrompt | null = null;

    // 1. Town NPCs (measured against their ground-level interactAnchor!)
    for (const def of NPC_DEFINITIONS) {
      const dist = Math.hypot(hx - def.interactAnchor[0], hz - def.interactAnchor[2]);
      if (dist <= def.interactRadius && dist < bestDist) {
        bestDist = dist;
        bestPrompt = {
          id: def.id,
          kind: 'npc',
          label: `与${def.name}对话`,
          worldPos: new THREE.Vector3(def.position[0], def.position[1] + 0.9, def.position[2]),
        };
      }
    }

    // 2. NE Bell Turret (within 3.2m)
    const bellDist = Math.hypot(hx - LANDMARKS.bellTurret.x, hz - LANDMARKS.bellTurret.z);
    if (bellDist <= 3.2 && bellDist < bestDist) {
      bestDist = bellDist;
      bestPrompt = {
        id: 'bell-turret',
        kind: 'bell',
        label: '敲钟抽幸运签',
        worldPos: new THREE.Vector3(LANDMARKS.bellTurret.x, 4.2, LANDMARKS.bellTurret.z),
      };
    }

    // 2b. Peace Apple Tree ("平安果苹果树", within 2.5m)
    const appleDist = Math.hypot(hx - LANDMARKS.appleTree.x, hz - LANDMARKS.appleTree.z);
    if (appleDist <= 2.5 && appleDist < bestDist) {
      bestDist = appleDist;
      bestPrompt = {
        id: 'apple-tree',
        kind: 'apple',
        label: '摘一颗平安果尝尝',
        worldPos: new THREE.Vector3(LANDMARKS.appleTree.x, 1.9, LANDMARKS.appleTree.z),
      };
    }

    // 3. Giant Snowflake Baubles SW & SE (within 2.4m)
    const swDist = Math.hypot(hx - LANDMARKS.giantBaubleSW.x, hz - LANDMARKS.giantBaubleSW.z);
    if (swDist <= 2.4 && swDist < bestDist) {
      bestDist = swDist;
      bestPrompt = {
        id: 'bauble-sw',
        kind: 'bauble',
        label: '拍雪球抽圣诞礼盒',
        worldPos: new THREE.Vector3(
          LANDMARKS.giantBaubleSW.x,
          LANDMARKS.giantBaubleSW.y + 0.8,
          LANDMARKS.giantBaubleSW.z
        ),
      };
    }

    const seDist = Math.hypot(hx - LANDMARKS.giantBaubleSE.x, hz - LANDMARKS.giantBaubleSE.z);
    if (seDist <= 2.4 && seDist < bestDist) {
      bestDist = seDist;
      bestPrompt = {
        id: 'bauble-se',
        kind: 'bauble',
        label: '拍雪球抽圣诞礼盒',
        worldPos: new THREE.Vector3(
          LANDMARKS.giantBaubleSE.x,
          LANDMARKS.giantBaubleSE.y + 0.8,
          LANDMARKS.giantBaubleSE.z
        ),
      };
    }

    // 3b. Orbital Light-Ring Trees SW & SE (within 2.3m)
    const orbSwDist = Math.hypot(hx - LANDMARKS.orbitalGroveSW.x, hz - LANDMARKS.orbitalGroveSW.z);
    if (orbSwDist <= 2.3 && orbSwDist < bestDist) {
      bestDist = orbSwDist;
      bestPrompt = {
        id: 'orbital-sw',
        kind: 'orbital',
        label: '拨动星环风铃',
        worldPos: new THREE.Vector3(LANDMARKS.orbitalGroveSW.x, 2.0, LANDMARKS.orbitalGroveSW.z),
      };
    }

    const orbSeDist = Math.hypot(hx - LANDMARKS.orbitalGroveSE.x, hz - LANDMARKS.orbitalGroveSE.z);
    if (orbSeDist <= 2.3 && orbSeDist < bestDist) {
      bestDist = orbSeDist;
      bestPrompt = {
        id: 'orbital-se',
        kind: 'orbital',
        label: '拨动星环风铃',
        worldPos: new THREE.Vector3(LANDMARKS.orbitalGroveSE.x, 2.0, LANDMARKS.orbitalGroveSE.z),
      };
    }

    // 4. Central WonderTree Wishing (within 4.0m)
    const treeDist = Math.hypot(hx - LANDMARKS.wonderTree.x, hz - LANDMARKS.wonderTree.z);
    if (treeDist <= 4.0 && treeDist < bestDist) {
      bestPrompt = {
        id: 'wonder-tree',
        kind: 'tree-wish',
        label: '在圣诞树下许愿',
        worldPos: new THREE.Vector3(0, 3.2, 2.2),
      };
    }

    const prevId = this.currentProximity?.id ?? null;
    const nextId = bestPrompt?.id ?? null;
    if (prevId !== nextId) {
      this.currentProximity = bestPrompt;
      this.callbacks.onProximityChange?.(bestPrompt);
    }
  }

  private handleCanvasClick(clientX: number, clientY: number): void {
    this.callbacks.onUserInteract?.();
    this.updatePointerNdc(clientX, clientY);
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);

    // Priority 1: Active floating Starlight Shards (always crisp & forgiving to tap!)
    if (this.questSystem.shardHitTargets.length > 0) {
      const shardHits = this.raycaster.intersectObjects(this.questSystem.shardHitTargets, false);
      if (shardHits.length > 0) {
        const shardId = shardHits[0].object.userData.shardId as ShardId | undefined;
        if (shardId) {
          const evt = this.questSystem.collectShardById(shardId);
          if (evt) {
            this.handleShardCollected(evt);
            return;
          }
        }
      }
    }

    // Priority 2: Primary interactive props, floating sky-toys, hero & NPCs (closest wins)
    const primaryTargets: THREE.Object3D[] = [
      ...this.townIsland.floatingToyHitTargets,
      ...this.townNpcs.npcHitTargets,
      ...this.hero.heroHitTargets,
      ...this.cottages.bellHitTargets,
      ...this.townIsland.baubleHitTargets,
      ...this.townIsland.appleHitTargets,
      ...this.townIsland.orbitalHitTargets,
      ...this.townIsland.snowballHitTargets,
      ...this.townIsland.lampHitTargets,
      ...this.skyTrain.trainHitTargets,
      ...this.wonderTree.starHitTargets,
      ...this.wonderTree.wishHitTargets,
      ...this.wonderTree.baseGiftHitTargets,
      ...this.wonderTree.treeBodyHitTargets,
    ];
    const primaryHits = this.raycaster.intersectObjects(primaryTargets, true);
    if (primaryHits.length > 0) {
      const hitObj = primaryHits[0].object;
      const kind = hitObj.userData.interactiveType as string | undefined;

      if (kind === 'floating-toy') {
        this.interactWithFloatingToy(hitObj);
        return;
      }
      if (kind === 'hero') {
        this.interactWithHero();
        return;
      }
      if (kind === 'npc' && hitObj.userData.npcId) {
        this.interactWithNpc(hitObj.userData.npcId as NpcId);
        return;
      }
      if (kind === 'bell') {
        this.interactWithBell();
        return;
      }
      if (kind === 'bauble') {
        this.interactWithBauble(hitObj);
        return;
      }
      if (kind === 'apple') {
        this.interactWithApple(hitObj);
        return;
      }
      if (kind === 'orbital') {
        this.interactWithOrbital(hitObj);
        return;
      }
      if (kind === 'snowball') {
        this.interactWithSnowball(hitObj);
        return;
      }
      if (kind === 'lamp') {
        this.interactWithLamp(hitObj);
        return;
      }
      if (kind === 'gift-box') {
        this.interactWithBaseGift(hitObj);
        return;
      }
      if (kind === 'train') {
        this.interactWithTrain();
        return;
      }
      if (kind === 'tree-star') {
        this.interactWithStar();
        return;
      }
      if (kind === 'wish-orb' && hitObj.userData.wishRecord) {
        const record = hitObj.userData.wishRecord as WishOrnamentRecord;
        this.interactWithWish(record);
        return;
      }
      if (kind === 'tree-wish') {
        this.interactWithTreeWish();
        return;
      }
    }

    // Priority 3: Cottages in Diorama mode (gentle focus + storybook landmark card)
    if (this.getCameraMode() === 'diorama') {
      const cottageHits = this.raycaster.intersectObjects(this.cottages.cottageHitTargets, true);
      if (cottageHits.length > 0) {
        const cottageId = cottageHits[0].object.userData.cottageId as string | undefined;
        if (cottageId) {
          this.interactWithCottage(cottageId);
          return;
        }
      }
    }

    // Priority 4: Click-to-walk on snowy ground in Play mode
    if (this.getCameraMode() === 'play') {
      const groundHits = this.raycaster.intersectObject(this.townIsland.walkableGround, false);
      if (groundHits.length > 0) {
        const pt = groundHits[0].point;
        this.hero.setTargetWalkPoint(pt);
        this.atmosphere.emitSparkles(
          new THREE.Vector3(pt.x, 0.14, pt.z),
          12,
          ['#fff4d0', '#84d8ff', '#ffffff'],
          0.52
        );
      }
    }
  }

  private handleShardCollected(event: ShardCollectEvent): void {
    this.hero.triggerCelebrate();
    this.atmosphere.emitSparkles(
      event.worldPos,
      54,
      ['#ffe68a', '#ffba49', '#ffffff', '#72d6ff'],
      1.25
    );
    this.syncNpcQuestBadges();

    if (event.isFinaleNow) {
      this.wonderTree.triggerStarFinale();
      this.atmosphere.triggerFinaleFireworks();
    }

    this.callbacks.onShardCollect?.(event);
  }

  private interactWithNpc(id: NpcId): void {
    const def = NPC_DEFINITIONS.find((n) => n.id === id);
    if (!def) return;

    const alreadyCollected = this.questSystem.isCollected(def.shardId);
    const burstPos = this.townNpcs.celebrateNpc(id);
    this.atmosphere.emitSparkles(burstPos, 32, [def.accentColor, '#ffe494', '#ffffff'], 1.0);
    this.atmosphere.emitHeartStarBurst(burstPos, 8);

    // Spawn the NPC's Starlight Shard if it has not been spawned or collected yet
    this.questSystem.spawnShard(def.shardId, burstPos);

    // Gently frame the landmark in Diorama click-tour mode
    if (this.getCameraMode() === 'diorama') {
      if (id === 'owl') this.cameraDirector.focusDioramaTarget(CAMERA_PRESETS.owlBakery);
      else if (id === 'bunny') this.cameraDirector.focusDioramaTarget(CAMERA_PRESETS.bunnyTerrace);
      else if (id === 'bear') this.cameraDirector.focusDioramaTarget(CAMERA_PRESETS.bellTurret);
      else if (id === 'squirrel') this.cameraDirector.focusDioramaTarget(SQUIRREL_GROVE_FOCUS);
    }

    this.callbacks.onNpcTalk?.(id, !alreadyCollected);

    const dialog: DialogPayload = {
      speaker: def.name,
      role: def.role,
      text: alreadyCollected ? def.greetingAfter : def.greetingFirst,
      accentColor: def.accentColor,
    };

    if (id === 'bunny') {
      dialog.actionLabel = '吹响列车金笛加速';
      dialog.onAction = () => this.summonTrainBoost();
    } else if (id === 'owl') {
      dialog.actionLabel = '尝一口现烤圣诞点心';
      dialog.onAction = () => this.callbacks.onBakeryTreat?.();
    } else if (id === 'bear') {
      dialog.actionLabel = '摇盒拆圣诞盲盒';
      dialog.onAction = () => this.callbacks.onGiftShopDraw?.();
    } else if (id === 'squirrel') {
      dialog.actionLabel = '拍雪球抽圣诞礼盒';
      dialog.onAction = () => this.interactWithBauble(this.townIsland.baubleHitTargets[1]);
    }

    this.callbacks.onDialogOpen?.(dialog);
  }

  private interactWithApple(targetObj?: THREE.Object3D): void {
    const picked = this.townIsland.pickApple(targetObj);
    if (!picked) return;
    this.hero.triggerCelebrate();
    this.atmosphere.emitSparkles(
      picked.worldPos,
      34,
      picked.isGolden
        ? ['#ffe88a', '#ffb838', '#ffffff']
        : ['#ff4d5f', '#72e39a', '#ffe88a', '#ffffff'],
      1.15
    );
    this.atmosphere.emitHeartStarBurst(picked.worldPos, picked.isGolden ? 14 : 8);
    this.callbacks.onApplePick?.({
      isGolden: picked.isGolden,
      remaining: picked.remaining,
    });
  }

  private interactWithSnowball(targetObj: THREE.Object3D): void {
    const burstPos = this.townIsland.popSnowball(targetObj);
    if (!burstPos) return;
    this.atmosphere.emitHeartStarBurst(burstPos, 15);
    this.atmosphere.emitSparkles(burstPos, 36, ['#ff6da6', '#67d4ff', '#ffe694', '#ffffff'], 1.2);
    this.callbacks.onSnowballPop?.();
  }

  private interactWithLamp(targetObj: THREE.Object3D): void {
    const res = this.townIsland.cycleLampColor(targetObj);
    if (!res) return;
    this.atmosphere.emitSparkles(res.worldPos, 28, [res.hex, '#ffffff', '#ffe894'], 0.95);
    this.callbacks.onLampToggle?.({
      modeName: res.modeName,
      coloredCount: this.townIsland.getColoredLampCount(),
    });
  }

  private interactWithFloatingToy(targetObj: THREE.Object3D): void {
    const res = this.townIsland.pokeFloatingToy(targetObj);
    if (!res) return;
    this.atmosphere.emitSparkles(res.worldPos, 30, [res.accentHex, '#ffe694', '#ffffff'], 1.15);
    this.atmosphere.emitHeartStarBurst(res.worldPos, 7);
    this.callbacks.onFloatingToyPoke?.({ label: res.label, noteIndex: res.noteIndex });
  }

  private interactWithHero(): void {
    const burstPos = this.hero.triggerFlipCelebrate();
    this.atmosphere.emitHeartStarBurst(burstPos, 12);
    this.atmosphere.emitSparkles(burstPos, 34, ['#ffe694', '#ff7fb8', '#72d6ff', '#ffffff'], 1.15);
    this.callbacks.onHeroTap?.();
  }

  private interactWithBaseGift(targetObj: THREE.Object3D): void {
    const worldPos = this.wonderTree.popBaseGift(targetObj);
    this.lastSurpriseOrigin.copy(worldPos);
    this.atmosphere.emitSparkles(worldPos, 42, ['#ffe484', '#ff5e78', '#68d4ff', '#ffffff'], 1.2);
    this.atmosphere.emitHeartStarBurst(worldPos, 8);
    this.callbacks.onBaseGiftOpen?.();
  }

  private interactWithOrbital(targetObj?: THREE.Object3D): void {
    const burstPos = this.townIsland.spinOrbitalTree(targetObj);
    this.atmosphere.emitSparkles(burstPos, 36, ['#ffe68a', '#64d2ff', '#ffffff'], 1.25);
    this.callbacks.onOrbitalSpin?.();
  }

  private interactWithTreeWish(): void {
    if (this.getCameraMode() === 'diorama') {
      this.cameraDirector.focusDioramaTarget(CAMERA_PRESETS.wonderTree);
    }
    this.callbacks.onTreeWishRequest?.();
  }

  private interactWithBell(): void {
    const bellPos = this.cottages.ringBell();
    this.atmosphere.emitSparkles(bellPos, 46, ['#ffe484', '#ffb84d', '#ffffff'], 1.25);
    const spawned = this.questSystem.spawnShard('shard-bell', bellPos);

    if (this.getCameraMode() === 'diorama') {
      this.cameraDirector.focusDioramaTarget(CAMERA_PRESETS.bellTurret);
    }

    this.callbacks.onBellRing?.(spawned);
  }

  private interactWithBauble(targetObj?: THREE.Object3D): void {
    const target =
      targetObj ?? this.townIsland.baubleHitTargets[1] ?? this.townIsland.baubleHitTargets[0];
    if (!target) return;

    const burstPos = this.townIsland.bounceBauble(target);
    this.lastSurpriseOrigin.copy(burstPos);
    this.atmosphere.emitSparkles(burstPos, 38, ['#ff5c6c', '#ffe282', '#ffffff'], 1.15);
    const spawned = this.questSystem.spawnShard('shard-bauble', burstPos);

    this.callbacks.onBaubleBounce?.(spawned);
  }

  private interactWithTrain(): void {
    const locoPos = this.skyTrain.triggerWhistleBoost();
    const sparkleOrigin = locoPos.clone().add(new THREE.Vector3(0, 1.05, 0));
    this.atmosphere.emitSparkles(sparkleOrigin, 48, ['#ffe38a', '#ff5a6a', '#68d4ff', '#ffffff'], 1.3);
    this.atmosphere.emitHeartStarBurst(sparkleOrigin, 8);
    const spawned = this.questSystem.spawnShard('shard-train', sparkleOrigin);

    this.callbacks.onTrainInteract?.(spawned);
  }

  private interactWithStar(): void {
    const starPos = this.wonderTree.triggerStarFinale();
    this.atmosphere.emitSparkles(starPos, 72, ['#ffe894', '#ffb84d', '#ffffff', '#6fd4ff'], 1.45);
    this.atmosphere.triggerFinaleFireworks();
    this.callbacks.onStarClick?.();
  }

  private interactWithWish(record: WishOrnamentRecord): void {
    this.wonderTree.nudgeWish(record);
    record.mesh.getWorldPosition(this.tmpWorldPos);
    this.atmosphere.emitSparkles(
      this.tmpWorldPos,
      26,
      [record.wish.color, '#ffe494', '#ffffff'],
      0.95
    );
    this.callbacks.onWishSelect?.(record);
  }

  private interactWithCottage(cottageId: string): void {
    if (cottageId === 'owlBakery') {
      this.cottages.boostChimneySmoke();
      this.atmosphere.emitSparkles(
        new THREE.Vector3(LANDMARKS.owlBakery.x - 0.8, 3.6, LANDMARKS.owlBakery.z - 0.2),
        28,
        ['#ffe6a8', '#ffb85c', '#ffffff'],
        1.0
      );
      this.cameraDirector.focusDioramaTarget(CAMERA_PRESETS.owlBakery);
      this.callbacks.onDialogOpen?.({
        speaker: '猫头鹰姜饼烘焙屋',
        role: 'OWL BAKERY',
        text: '暖炉烟囱噗噗冒出加倍白烟，橱窗飘出肉桂与姜饼香气！要立刻尝一份刚出炉的圣诞点心吗？',
        accentColor: '#f5be5b',
        actionLabel: '尝一口现烤圣诞点心',
        onAction: () => this.callbacks.onBakeryTreat?.(),
      });
    } else if (cottageId === 'bunnyTerrace') {
      this.cameraDirector.focusDioramaTarget(CAMERA_PRESETS.bunnyTerrace);
      this.callbacks.onDialogOpen?.({
        speaker: '小兔露台与拱门车站',
        role: 'BUNNY TERRACE',
        text: '金色高架铁路从树屋拱门中缓缓穿过，失重漂浮的小兔正挥手向每一班驶过的列车问好。',
        accentColor: '#f48fb1',
        actionLabel: '吹响列车金笛加速',
        onAction: () => this.summonTrainBoost(),
      });
    } else if (cottageId === 'giftShop') {
      this.cameraDirector.focusDioramaTarget(CAMERA_PRESETS.bellTurret);
      this.callbacks.onDialogOpen?.({
        speaker: '圣诞礼盒小屋',
        role: 'GIFT SHOP',
        text: '屋顶系着大大的红漆蝴蝶结，门前漂浮着一团闪亮的圣诞礼盒，快摇一摇抽一份神秘盲盒吧！',
        accentColor: '#e25b65',
        actionLabel: '摇盒拆圣诞盲盒',
        onAction: () => this.callbacks.onGiftShopDraw?.(),
      });
    }
  }

  private syncNpcQuestBadges(): void {
    for (const def of NPC_DEFINITIONS) {
      this.townNpcs.setNpcQuestDone(def.id, this.questSystem.isCollected(def.shardId));
    }
  }

  private updatePointerNdc(clientX: number, clientY: number): void {
    const rect = this.canvas.getBoundingClientRect();
    this.pointerNdc.x = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    this.pointerNdc.y = -((clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
  }

  // =========================================================================
  // Event Listeners
  // =========================================================================

  private readonly handleResize = (): void => {
    const width = window.innerWidth;
    const height = window.innerHeight;
    this.camera.aspect = width / Math.max(1, height);
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height, false);
    this.composer.setSize(width, height);
    this.bloomPass.setSize(width, height);
  };

  private readonly handleKeyDown = (e: KeyboardEvent): void => {
    const activeTag = document.activeElement?.tagName;
    if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') return;

    this.keysDown.add(e.code);

    if (
      this.getCameraMode() === 'play' &&
      !this.callbacks.isGameplayInputBlocked?.() &&
      e.code === 'Space'
    ) {
      e.preventDefault();
    }

    if (
      (e.key === 'e' || e.key === 'E') &&
      !e.repeat &&
      this.getCameraMode() === 'play' &&
      !this.callbacks.isGameplayInputBlocked?.()
    ) {
      this.triggerPrimaryInteract();
    }
  };

  private readonly handleKeyUp = (e: KeyboardEvent): void => {
    this.keysDown.delete(e.code);
  };

  private readonly handleWindowBlur = (): void => {
    this.keysDown.clear();
    this.virtualForward = 0;
    this.virtualRight = 0;
    this.isPointerDownOnCanvas = false;
    this.isDraggingPlayCam = false;
  };

  private readonly handlePointerDown = (e: PointerEvent): void => {
    if (e.button !== 0) return;
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
    this.lastDragX = e.clientX;
    this.isPointerDownOnCanvas = true;
    this.isDraggingPlayCam = this.getCameraMode() === 'play';
  };

  private readonly handlePointerMove = (e: PointerEvent): void => {
    const mode = this.getCameraMode();

    if (mode === 'play' && this.isDraggingPlayCam) {
      const dx = e.clientX - this.lastDragX;
      this.lastDragX = e.clientX;
      if (Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y) > 4) {
        this.cameraDirector.addPlayYaw(-dx * 0.006);
        this.callbacks.onUserInteract?.();
      }
      return;
    }

    if (mode === 'train') {
      this.updatePointerNdc(e.clientX, e.clientY);
      this.cameraDirector.setTrainLookOffset(this.pointerNdc.x, this.pointerNdc.y);
      return;
    }

    // Throttled hover cursor & contextual floating tooltip feedback (inspired by tactile 3D diorama polish)
    const now = performance.now();
    if (this.isPointerDownOnCanvas || this.callbacks.isGameplayInputBlocked?.()) {
      this.townIsland.setHoveredTarget(null);
      if (this.lastHoverActive) {
        this.lastHoverActive = false;
        this.callbacks.onHoverHint?.(null);
      }
      return;
    }

    if (e.target !== this.canvas) {
      this.townIsland.setHoveredTarget(null);
      if (this.lastHoverActive) {
        this.lastHoverActive = false;
        this.callbacks.onHoverHint?.(null);
      }
      return;
    }

    if (now - this.lastHoverCheckMs > 55) {
      this.lastHoverCheckMs = now;
      this.updatePointerNdc(e.clientX, e.clientY);
      this.raycaster.setFromCamera(this.pointerNdc, this.camera);
      const hoverTargets: THREE.Object3D[] = [
        ...this.questSystem.shardHitTargets,
        ...this.townIsland.floatingToyHitTargets,
        ...this.townNpcs.npcHitTargets,
        ...this.hero.heroHitTargets,
        ...this.cottages.bellHitTargets,
        ...this.townIsland.baubleHitTargets,
        ...this.townIsland.appleHitTargets,
        ...this.townIsland.orbitalHitTargets,
        ...this.townIsland.snowballHitTargets,
        ...this.townIsland.lampHitTargets,
        ...this.skyTrain.trainHitTargets,
        ...this.wonderTree.starHitTargets,
        ...this.wonderTree.wishHitTargets,
        ...this.wonderTree.baseGiftHitTargets,
        ...this.wonderTree.treeBodyHitTargets,
        ...this.cottages.cottageHitTargets,
      ];
      const hits = this.raycaster.intersectObjects(hoverTargets, true);
      if (hits.length > 0) {
        const hitObj = hits[0].object;
        this.townIsland.setHoveredTarget(hitObj);
        const hint = this.describeHoverObject(hitObj);
        this.canvas.style.cursor = 'pointer';
        if (hint) {
          this.lastHoverActive = true;
          this.callbacks.onHoverHint?.({
            ...hint,
            x: e.clientX,
            y: e.clientY,
          });
        }
      } else {
        this.townIsland.setHoveredTarget(null);
        this.canvas.style.cursor = 'grab';
        if (this.lastHoverActive) {
          this.lastHoverActive = false;
          this.callbacks.onHoverHint?.(null);
        }
      }
    }
  };

  private readonly handleDoubleClick = (): void => {
    if (this.callbacks.isGameplayInputBlocked?.()) return;
    this.resetOverview();
    this.callbacks.onOverviewReset?.();
  };

  private describeHoverObject(obj: THREE.Object3D): { label: string; accent: string } | null {
    if (obj.userData.shardId) {
      return { label: '点击 · 收集星愿碎片', accent: '#ffe484' };
    }
    const kind = obj.userData.interactiveType as string | undefined;
    switch (kind) {
      case 'floating-toy': {
        const lbl = (obj.userData.floatingToyLabel as string | undefined) ?? '漂浮彩蛋';
        const acc = (obj.userData.floatingToyAccent as string | undefined) ?? '#72d6ff';
        return { label: `轻戳 · 拨动${lbl}`, accent: acc };
      }
      case 'hero':
        return { label: '轻拍 · 漂浮冬夜小旅人', accent: '#ffe484' };
      case 'npc': {
        const npcId = obj.userData.npcId as NpcId | undefined;
        if (npcId === 'owl') return { label: '轻拍 · 猫头鹰镇长', accent: '#f6c86e' };
        if (npcId === 'bunny') return { label: '招手 · 露台眨眼小兔', accent: '#f48fb1' };
        if (npcId === 'bear') return { label: '点击 · 找礼盒熊拆盲盒', accent: '#e25b65' };
        if (npcId === 'squirrel') return { label: '轻拍 · 广场小松鼠', accent: '#f2a154' };
        return { label: '点击 · 打招呼', accent: '#f6c86e' };
      }
      case 'apple':
        return { label: '点击 · 摘平安果咬一口', accent: '#e84c5c' };
      case 'bauble':
        return { label: '拍一拍 · 弹出神秘礼盒', accent: '#e24655' };
      case 'gift-box':
        return { label: '点击 · 拆开悬浮礼盒', accent: '#f6c86e' };
      case 'snowball':
        return { label: '轻戳 · 炸成星雪爱心', accent: '#ff74a8' };
      case 'lamp':
        return { label: '点击 · 切换星火魔灯', accent: '#67d4ff' };
      case 'bell':
        return { label: '点击 · 敲响钟楼抽幸运签', accent: '#f6c86e' };
      case 'orbital':
        return { label: '点击 · 加速星环洒星光', accent: '#72d6ff' };
      case 'train':
        return { label: '点击 · 鸣笛让小火车冲刺', accent: '#e25b65' };
      case 'tree-star':
        return { label: '点击 · 点亮烟火盛典', accent: '#ffe484' };
      case 'wish-orb':
        return { label: '点击 · 偷看这枚心愿签', accent: '#f6c86e' };
      case 'tree-wish':
        return { label: '点击 · 在圣诞树下许愿', accent: '#f6c86e' };
      case 'cottage': {
        const cid = obj.userData.cottageId as string | undefined;
        if (cid === 'owlBakery') return { label: '点击 · 催旺烘焙屋暖炉烟囱', accent: '#f3a659' };
        if (cid === 'bunnyTerrace') return { label: '点击 · 探访小兔露台车站', accent: '#f48fb1' };
        if (cid === 'giftShop') return { label: '点击 · 摇动圣诞礼盒小屋', accent: '#e25b65' };
        return { label: '点击 · 探索小屋', accent: '#f6c86e' };
      }
      default:
        return null;
    }
  }

  private readonly handlePointerUp = (e: PointerEvent): void => {
    if (!this.isPointerDownOnCanvas) return;
    const dist = Math.hypot(
      e.clientX - this.pointerDownPos.x,
      e.clientY - this.pointerDownPos.y
    );
    this.isPointerDownOnCanvas = false;
    this.isDraggingPlayCam = false;

    if (dist < 6) {
      this.handleCanvasClick(e.clientX, e.clientY);
    }
  };
}
