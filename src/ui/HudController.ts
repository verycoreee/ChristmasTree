import { AudioEngine, AudioStatus, BuiltinMelodyId } from '../audio/AudioEngine';
import { SurpriseIconKey, SurprisePrize } from '../config/surprises';
import {
  MOOD_ORDER,
  TOWN_MOODS,
  WISH_COLOR_PRESETS,
} from '../config/themes';
import { SHARD_DEFINITIONS } from '../config/worldLayout';
import { TrailColorMode } from '../cursor/MagicCursorTrail';
import { HoverHintPayload } from '../scene/TownGameScene';
import {
  CameraMode,
  DialogPayload,
  OrnamentStyle,
  ProximityPrompt,
  QuestProgress,
  ShardId,
  TownMoodId,
  WishItem,
} from '../types/gameContracts';

export interface HudCallbacks {
  onCameraModeChange: (mode: CameraMode) => void;
  onMoodChange: (id: TownMoodId) => void;
  onTrailModeToggle: () => TrailColorMode;
  onMagicFloatToggle: () => boolean;
  onCapturePostcard: () => void;
  onShareTown: () => void;
  onSubmitWish: (wish: Omit<WishItem, 'id' | 'createdAt'>) => void;
  onVirtualMove: (forward: number, right: number) => void;
  onJump: () => void;
  onPrimaryInteract: () => void;
  onFocusShardHint?: (shardId: ShardId) => void;
}

const ICONS = {
  play: `<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg>`,
  pause: `<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>`,
  chevron: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>`,
  camera: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z"/><circle cx="12" cy="13" r="3.5"/></svg>`,
  share: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/></svg>`,
  eye: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="2.8"/></svg>`,
  close: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>`,
  trail: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M4 18c4-1 7-4 10-10l3-4"/><circle cx="18" cy="5" r="1.5" fill="currentColor"/></svg>`,
  upload: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>`,
  note: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>`,
  orb: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="12" cy="12" r="7"/></svg>`,
  prism: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" aria-hidden="true"><path d="M12 2 20 12 12 22 4 12z"/></svg>`,
  star: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 2.8 2.65 5.4 5.95.86-4.3 4.2 1.02 5.94L12 16.4l-5.32 2.8 1.02-5.94-4.3-4.2 5.95-.86z"/></svg>`,
  starSolid: `<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="m12 2.8 2.65 5.4 5.95.86-4.3 4.2 1.02 5.94L12 16.4l-5.32 2.8 1.02-5.94-4.3-4.2 5.95-.86z"/></svg>`,
  checkCircle: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m8.8 12.3 2.2 2.2 4.5-4.8"/></svg>`,
  circleDot: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.2" fill="currentColor"/></svg>`,
  diorama: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M3.8 12h16.4M12 3.5c2.6 2.4 4 5.3 4 8.5s-1.4 6.1-4 8.5c-2.6-2.4-4-5.3-4-8.5s1.4-6.1 4-8.5z"/></svg>`,
  walk: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="5" r="2.2"/><path d="m9.5 20 1.4-5.2-2.1-2.1 1.6-3.5h3.2l1.8 2.8 2.6.8M13.5 14.5l1.8 5.5"/></svg>`,
  train: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="4" width="14" height="12" rx="3"/><path d="M5 10h14M9 16l-2 4M15 16l2 4M8.5 13h.01M15.5 13h.01"/></svg>`,
  sparkle: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M12 3v18M3 12h18M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg>`,
  arrowUp: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5"/><path d="m6 11 6-6 6 6"/></svg>`,
  interact: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v4M12 17v4M4.9 7.5l3.5 2M15.6 14.5l3.5 2M4.9 16.5l3.5-2M15.6 9.5l3.5-2"/><circle cx="12" cy="12" r="2.5"/></svg>`,
  magicFloat: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3.2"/><ellipse cx="12" cy="12" rx="9" ry="3.8" transform="rotate(-24 12 12)"/><path d="M18.5 5.5v2M17.5 6.5h2"/></svg>`,
};

const SURPRISE_ICONS: Record<SurpriseIconKey, string> = {
  sock: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 3h8v4H9z"/><path d="M10 7v6.2l-3.6 2.1a3.2 3.2 0 1 0 3.2 5.5l5.4-3.1a2 2 0 0 0 1-1.7V7"/></svg>`,
  note: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 4h14v12l-4 4H5z"/><path d="M15 16v4M8.5 9h7M8.5 13h4.5"/></svg>`,
  apple: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 7c-3.5-2-7 1-7 5.5 0 4.2 2.8 8 5.5 8 1 0 1.5-.5 1.5-.5s.5.5 1.5.5c2.7 0 5.5-3.8 5.5-8 0-4.5-3.5-7.5-7-5.5z"/><path d="M12 7c.2-2 1.2-3.5 2.8-4"/><path d="M12 6.5c-1.8-1.5-3.4-1.4-4-1"/></svg>`,
  candy: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="5"/><path d="m4.5 7.5 3.8 1.4-1.4 3.8L3 11.3zM19.5 16.5l-3.8-1.4 1.4-3.8 3.9 1.4z"/></svg>`,
  mug: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9h12v7a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V9z"/><path d="M16 10.5h2a2.5 2.5 0 0 1 0 5h-2M8 5.5c0-1 .8-1.5.8-2.5M12 5.5c0-1 .8-1.5.8-2.5"/></svg>`,
  bell: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 16v-5a6 6 0 1 0-12 0v5l-2 2h16z"/><path d="M10 20a2 2 0 0 0 4 0"/></svg>`,
  ticket: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4z"/><path d="M13 6v12" stroke-dasharray="2 2"/></svg>`,
  badge: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="9.5" r="5.5"/><path d="m9 14.5-1.5 6.5 4.5-2.2 4.5 2.2-1.5-6.5"/></svg>`,
  compass: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><polygon points="15.5 8.5 13.4 13.4 8.5 15.5 10.6 10.6 15.5 8.5"/></svg>`,
  star: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 2.8 2.65 5.4 5.95.86-4.3 4.2 1.02 5.94L12 16.4l-5.32 2.8 1.02-5.94-4.3-4.2 5.95-.86z"/></svg>`,
};

const MODE_HINTS: Record<CameraMode, string> = {
  diorama: '点击圣诞树许愿 · 摘平安果尝鲜 · 拍雪球抽圣诞盲盒 · 拖动旋转小镇',
  play: 'WASD / 方向键漫步 · Space 跳跃 · E 互动（许愿、摘苹果、抽礼盒、敲钟）',
  train: '正在乘坐高空圣诞列车 · 移动鼠标自由环顾奇境小镇 · 快捷键 1 返回沙盘',
};

export class HudController {
  private readonly root: HTMLElement;
  private readonly audio: AudioEngine;
  private readonly callbacks: HudCallbacks;

  private countdownEl!: HTMLElement;
  private shardPillEl!: HTMLButtonElement;
  private shardCountEl!: HTMLElement;
  private questPopoverEl!: HTMLElement;
  private questSummaryEl!: HTMLElement;
  private questListEl!: HTMLElement;
  private trainBannerEl!: HTMLElement;

  private musicLabelEl!: HTMLElement;
  private mp3TrackTitleEl!: HTMLElement;
  private eqBars: HTMLElement[] = [];
  private musicPopoverEl!: HTMLElement;
  private musicPlayIconEl!: HTMLElement;

  private whisperHintEl!: HTMLElement;
  private proximityPillEl!: HTMLButtonElement;
  private proximityLabelEl!: HTMLElement;

  private dialogEl!: HTMLElement;
  private dialogIconBadgeEl!: HTMLElement;
  private dialogSpeakerEl!: HTMLElement;
  private dialogRoleEl!: HTMLElement;
  private dialogTextEl!: HTMLElement;
  private dialogActionBtnEl!: HTMLButtonElement;
  private discoveredSurprises = new Set<string>();
  private lastQuestProgress: QuestProgress = { collected: [], total: 7, finaleUnlocked: false };

  private wishCardEl!: HTMLElement;
  private wishCardQuoteEl!: HTMLElement;
  private wishCardAuthorEl!: HTMLElement;
  private wishCardDotEl!: HTMLElement;
  private wishModalBackdropEl!: HTMLElement;
  private toastEl!: HTMLElement;
  private trailLabelEl!: HTMLElement;
  private magicFloatBtnEl!: HTMLButtonElement;
  private hoverPillEl!: HTMLElement;
  private hoverDotEl!: HTMLElement;
  private hoverLabelEl!: HTMLElement;
  private sfxToggleBtn!: HTMLButtonElement;

  private mobileInteractBtnEl!: HTMLButtonElement;
  private joystickBaseEl!: HTMLElement;
  private joystickKnobEl!: HTMLElement;

  private swatchButtons = new Map<TownMoodId, HTMLButtonElement>();
  private modeButtons = new Map<CameraMode, HTMLButtonElement>();
  private trackButtons = new Map<string, HTMLButtonElement>();

  private currentMood: TownMoodId;
  private currentMode: CameraMode = 'diorama';
  private selectedWishStyle: OrnamentStyle = 'bauble';
  private selectedWishColor = WISH_COLOR_PRESETS[0].color;
  private activeDialogAction: (() => void) | null = null;
  private currentProximity: ProximityPrompt | null = null;

  private toastTimer: number | null = null;
  private countdownTimer: number | null = null;
  private hintTimer: number | null = null;
  private shardPulseTimer: number | null = null;
  private zenMode = false;

  // Virtual joystick pointer tracking
  private joyPointerId: number | null = null;
  private joyCenterX = 0;
  private joyCenterY = 0;

  private readonly handleKeyDownBound: (e: KeyboardEvent) => void;

  constructor(
    root: HTMLElement,
    audio: AudioEngine,
    initialMood: TownMoodId,
    initialProgress: QuestProgress,
    callbacks: HudCallbacks
  ) {
    this.root = root;
    this.audio = audio;
    this.currentMood = initialMood;
    this.callbacks = callbacks;

    this.render();
    this.updateQuestProgress(initialProgress, false);
    this.setCameraMode('diorama');

    this.handleKeyDownBound = (e) => this.onKeyDown(e);
    this.bindEvents();

    this.updateCountdown();
    this.countdownTimer = window.setInterval(() => this.updateCountdown(), 30000);
    this.hintTimer = window.setTimeout(() => this.fadeWhisperHint(), 7500);

    this.audio.subscribe((status) => this.syncAudioUi(status));
  }

  public isBlockingGameplay(): boolean {
    return this.wishModalBackdropEl.classList.contains('is-open');
  }

  public isDialogOpen(): boolean {
    return this.dialogEl.classList.contains('is-visible');
  }

  public fadeWhisperHint(): void {
    this.whisperHintEl?.classList.add('is-faded');
  }

  public updateAudioBars(bars: [number, number, number], isPlaying: boolean): void {
    for (let i = 0; i < this.eqBars.length; i++) {
      const h = isPlaying ? Math.round(22 + bars[i] * 78) : 26;
      this.eqBars[i].style.height = `${h}%`;
    }
  }

  public setCameraMode(mode: CameraMode): void {
    this.currentMode = mode;
    this.root.classList.remove('mode-diorama', 'mode-play', 'mode-train');
    this.root.classList.add(`mode-${mode}`);

    this.modeButtons.forEach((btn, key) => {
      const active = key === mode;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });

    this.trainBannerEl.classList.toggle('is-visible', mode === 'train');
    this.whisperHintEl.textContent = MODE_HINTS[mode];
    this.whisperHintEl.classList.remove('is-faded');
    if (this.hintTimer !== null) clearTimeout(this.hintTimer);
    this.hintTimer = window.setTimeout(() => this.fadeWhisperHint(), 6200);

    if (mode !== 'play') {
      this.setProximityPrompt(null);
      this.resetJoystick();
    }
  }

  public setActiveMood(id: TownMoodId): void {
    this.currentMood = id;
    this.swatchButtons.forEach((btn, key) => {
      const active = key === id;
      btn.classList.toggle('is-active', active);
      btn.style.boxShadow = active ? `0 0 12px ${TOWN_MOODS[key].swatchRing}` : 'none';
    });
  }

  public updateQuestProgress(progress: QuestProgress, animatePulse = false): void {
    this.lastQuestProgress = progress;
    const count = progress.collected.length;
    this.shardCountEl.textContent = `${count} / ${progress.total}`;
    this.shardPillEl.classList.toggle('is-complete', progress.finaleUnlocked);

    if (animatePulse) {
      this.shardPillEl.classList.remove('is-pulsing');
      void this.shardPillEl.offsetWidth;
      this.shardPillEl.classList.add('is-pulsing');
      if (this.shardPulseTimer !== null) clearTimeout(this.shardPulseTimer);
      this.shardPulseTimer = window.setTimeout(() => {
        this.shardPillEl.classList.remove('is-pulsing');
      }, 900);
    }

    const eggNote =
      this.discoveredSurprises.size > 0
        ? ` · 已收集 ${this.discoveredSurprises.size} 个彩蛋礼物`
        : '';
    this.questSummaryEl.textContent = progress.finaleUnlocked
      ? `奇境旅人 · 7/7 碎片已点亮${eggNote}`
      : `已点亮 ${count} / ${progress.total} 颗碎片${eggNote}`;

    const collectedSet = new Set<ShardId>(progress.collected);
    this.questListEl.innerHTML = SHARD_DEFINITIONS.map((def) => {
      const done = collectedSet.has(def.id);
      return `
        <button type="button" class="quest-item${done ? ' is-done' : ''}" data-shard-hint="${def.id}">
          <span class="quest-item-icon">${done ? ICONS.checkCircle : ICONS.circleDot}</span>
          <span class="quest-item-copy">
            <span class="quest-item-title">${def.title}</span>
            <span class="quest-item-hint">${def.hint}</span>
          </span>
        </button>
      `;
    }).join('');
  }

  public showSurpriseCard(prize: SurprisePrize, onAction?: () => void): void {
    this.discoveredSurprises.add(prize.id);
    this.updateQuestProgress(this.lastQuestProgress, false);

    this.dialogIconBadgeEl.innerHTML = SURPRISE_ICONS[prize.icon];
    this.dialogIconBadgeEl.style.setProperty('--surprise-accent', prize.accentColor);
    this.dialogIconBadgeEl.hidden = false;
    this.dialogEl.classList.remove('is-surprise-pop');
    void this.dialogEl.offsetWidth;
    this.dialogEl.classList.add('is-surprise-pop');

    this.showDialog({
      speaker: prize.title,
      role: prize.category,
      text: prize.description,
      accentColor: prize.accentColor,
      actionLabel: prize.actionLabel,
      onAction,
    }, true);
  }

  public setProximityPrompt(prompt: ProximityPrompt | null): void {
    this.currentProximity = prompt;
    if (prompt) {
      this.proximityLabelEl.textContent = prompt.label;
    }
    this.syncProximityVisibility();
  }

  public setHoverHint(hint: HoverHintPayload | null): void {
    if (!hint || this.isBlockingGameplay() || this.zenMode) {
      this.hoverPillEl.classList.remove('is-visible');
      return;
    }
    this.hoverLabelEl.textContent = hint.label;
    this.hoverDotEl.style.background = hint.accent;
    this.hoverDotEl.style.boxShadow = `0 0 8px ${hint.accent}`;

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const flipX = hint.x > vw - 220;
    const flipY = hint.y > vh - 120;
    const px = Math.round(hint.x + (flipX ? -16 : 16));
    const py = Math.round(hint.y + (flipY ? -38 : 18));

    this.hoverPillEl.style.transform = flipX
      ? `translate3d(calc(${px}px - 100%), ${py}px, 0)`
      : `translate3d(${px}px, ${py}px, 0)`;
    this.hoverPillEl.classList.add('is-visible');
  }

  public setMagicFloatVisual(active: boolean): void {
    this.magicFloatBtnEl.classList.toggle('is-magic-active', active);
    this.magicFloatBtnEl.setAttribute('aria-pressed', String(active));
  }

  public showDialog(payload: DialogPayload, keepSurpriseBadge = false): void {
    this.wishCardEl.classList.remove('is-visible');
    this.questPopoverEl.classList.remove('is-open');
    this.musicPopoverEl.classList.remove('is-open');

    if (!keepSurpriseBadge) {
      this.dialogIconBadgeEl.hidden = true;
      this.dialogEl.classList.remove('is-surprise-pop');
    }

    this.dialogSpeakerEl.textContent = payload.speaker;
    this.dialogSpeakerEl.style.setProperty('--speaker-accent', payload.accentColor);
    this.dialogRoleEl.textContent = payload.role;
    this.dialogTextEl.textContent = payload.text;

    if (payload.actionLabel && payload.onAction) {
      this.activeDialogAction = payload.onAction;
      this.dialogActionBtnEl.textContent = payload.actionLabel;
      this.dialogActionBtnEl.hidden = false;
    } else {
      this.activeDialogAction = null;
      this.dialogActionBtnEl.hidden = true;
    }

    this.dialogEl.classList.add('is-visible');
    this.root.classList.add('has-dialog-open');
    this.syncProximityVisibility();
  }

  public hideDialog(): void {
    this.dialogEl.classList.remove('is-visible');
    this.root.classList.remove('has-dialog-open');
    this.activeDialogAction = null;
    this.syncProximityVisibility();
  }

  public showWishCard(wish: WishItem): void {
    this.hideDialog();
    this.wishCardQuoteEl.textContent = `“${wish.text}”`;
    this.wishCardAuthorEl.textContent = `— ${wish.author || '冬夜小旅人'}`;
    this.wishCardDotEl.style.background = wish.color;
    this.wishCardEl.classList.add('is-visible');
    this.syncProximityVisibility();
  }

  public showToast(msg: string): void {
    this.toastEl.textContent = msg;
    this.toastEl.classList.add('is-visible');
    if (this.toastTimer !== null) clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      this.toastEl.classList.remove('is-visible');
    }, 2800);
  }

  public openWishModal(): void {
    this.hideDialog();
    this.wishCardEl.classList.remove('is-visible');
    this.questPopoverEl.classList.remove('is-open');
    this.musicPopoverEl.classList.remove('is-open');
    this.wishModalBackdropEl.classList.add('is-open');
    this.syncProximityVisibility();
    const textarea = this.wishModalBackdropEl.querySelector('textarea');
    window.setTimeout(() => textarea?.focus(), 60);
  }

  public destroy(): void {
    if (this.countdownTimer !== null) clearInterval(this.countdownTimer);
    if (this.hintTimer !== null) clearTimeout(this.hintTimer);
    if (this.toastTimer !== null) clearTimeout(this.toastTimer);
    if (this.shardPulseTimer !== null) clearTimeout(this.shardPulseTimer);
    window.removeEventListener('keydown', this.handleKeyDownBound);
  }

  // =========================================================================
  // Template & DOM Construction
  // =========================================================================

  private render(): void {
    this.root.innerHTML = `
      <div class="tilt-shift-edge tilt-shift-top" aria-hidden="true"></div>
      <div class="tilt-shift-edge tilt-shift-bottom" aria-hidden="true"></div>

      <div class="hud-top-row hud-hideable">
        <div class="top-left-cluster">
          <header class="brand-header">
            <span class="brand-eyebrow">A JOURNEY TO WONDER · 2026</span>
            <h1 class="brand-title">圣诞奇境小镇</h1>
            <div class="brand-meta-row">
              <button type="button" class="shard-pill glass-surface" data-action="toggle-quest-popover" data-el="shard-pill" title="查看 7 颗星愿碎片探索指南">
                <span class="shard-pill-star">${ICONS.starSolid}</span>
                <span class="shard-pill-count" data-el="shard-count">0 / 7</span>
                <span class="shard-pill-label">星愿碎片</span>
              </button>
              <span class="countdown-line" data-el="countdown">18D · 06H · 00M</span>
            </div>
          </header>

          <div class="quest-popover glass-elevated" data-el="quest-popover">
            <div class="popover-head-row">
              <div class="popover-heading">探索指南 · STARLIGHT SHARDS</div>
              <button type="button" class="card-close-btn" data-action="close-quest-popover" aria-label="关闭探索指南">
                ${ICONS.close}
              </button>
            </div>
            <div class="quest-summary" data-el="quest-summary">已点亮 0 / 7 颗星愿碎片</div>
            <div class="quest-list" data-el="quest-list"></div>
          </div>
        </div>

        <div class="train-banner glass-surface" data-el="train-banner" aria-live="polite">
          <span class="train-banner-icon">${ICONS.train}</span>
          <span class="train-banner-text">正在乘坐高空圣诞列车 · 移动鼠标环顾</span>
          <button type="button" class="train-exit-btn" data-action="exit-train">返回沙盘</button>
        </div>

        <div class="utility-cluster">
          <div class="utility-bar glass-surface">
            <button type="button" class="music-toggle-btn" data-action="toggle-music" title="播放或暂停背景音乐">
              <span class="eq-bars" aria-hidden="true">
                <span class="eq-bar"></span>
                <span class="eq-bar"></span>
                <span class="eq-bar"></span>
              </span>
              <span data-el="play-icon">${ICONS.play}</span>
              <span class="music-label" data-el="music-label">圣诞旋律</span>
            </button>
            <button type="button" class="bar-icon-btn" data-action="toggle-music-popover" title="音乐与《圣诞结》设置" aria-label="音乐设置">
              ${ICONS.chevron}
            </button>
            <span class="hairline-sep" aria-hidden="true"></span>
            <button type="button" class="bar-icon-btn" data-action="save-postcard" title="保存圣诞小镇明信片" aria-label="保存明信片">
              ${ICONS.camera}
            </button>
            <button type="button" class="bar-icon-btn" data-action="share-town" title="复制小镇分享链接" aria-label="分享链接">
              ${ICONS.share}
            </button>
            <button type="button" class="bar-icon-btn" data-action="toggle-zen" title="纯净赏景模式 (快捷键 H)" aria-label="纯净模式">
              ${ICONS.eye}
            </button>
          </div>

          <div class="music-popover glass-elevated" data-el="music-popover">
            <div class="popover-heading">圣诞声景 · 陈奕迅《圣诞结》</div>
            <div class="track-chip-list">
              <button type="button" class="track-chip" data-track="mp3">
                <span class="track-chip-main">${ICONS.note}<span data-el="mp3-track-title">陈奕迅 · 圣诞结</span></span>
                <span class="track-chip-tag" data-el="mp3-badge">检测中</span>
              </button>
              <button type="button" class="track-chip" data-track="winter-piano">
                <span class="track-chip-main">${ICONS.note}<span>冬夜钢琴 · 序曲</span></span>
                <span class="track-chip-tag">内置</span>
              </button>
              <button type="button" class="track-chip" data-track="silent-night">
                <span class="track-chip-main">${ICONS.note}<span>平安夜 · Silent Night</span></span>
                <span class="track-chip-tag">内置</span>
              </button>
              <button type="button" class="track-chip" data-track="merry-christmas">
                <span class="track-chip-main">${ICONS.note}<span>圣诞颂歌 · Waltz</span></span>
                <span class="track-chip-tag">内置</span>
              </button>
            </div>
            <div class="audio-controls-row">
              <span>音量</span>
              <input class="volume-slider" type="range" min="0" max="100" value="72" data-el="volume-slider" aria-label="音量" />
              <button type="button" class="sfx-pill-btn" data-action="toggle-sfx">声效 开</button>
            </div>
            <input type="file" accept="audio/*" hidden data-el="audio-file-input" />
            <button type="button" class="upload-audio-btn" data-action="pick-audio-file">
              ${ICONS.upload}
              <span>选择本地音频文件（FLAC / MP3）</span>
            </button>
            <p class="audio-tip">
              默认自动读取项目 <code>music/</code> 目录下的歌曲（如《圣诞结》FLAC/MP3）并随声光律动播放，也支持随时导入本地音频。
            </p>
          </div>
        </div>
      </div>

      <div class="mobile-play-controls hud-hideable" aria-label="触控移动操作">
        <div class="virtual-joystick glass-surface" data-el="joystick-base">
          <div class="joystick-ring" aria-hidden="true"></div>
          <div class="joystick-knob" data-el="joystick-knob"></div>
        </div>
        <div class="mobile-action-pad">
          <button type="button" class="mobile-circle-btn glass-surface" data-action="mobile-interact" data-el="mobile-interact-btn" aria-label="互动">
            ${ICONS.interact}
            <span>互动</span>
          </button>
          <button type="button" class="mobile-circle-btn glass-surface" data-action="mobile-jump" aria-label="跳跃">
            ${ICONS.arrowUp}
            <span>跳</span>
          </button>
        </div>
      </div>

      <button type="button" class="proximity-pill glass-elevated hud-hideable" data-action="trigger-proximity" data-el="proximity-pill" aria-live="polite">
        <span class="keycap-badge">E</span>
        <span data-el="proximity-label">互动</span>
      </button>

      <aside class="rpg-dialog glass-elevated hud-hideable" data-el="rpg-dialog" aria-live="polite">
        <div class="rpg-dialog-head">
          <div class="rpg-speaker-wrap">
            <span class="dialog-icon-badge" data-el="dialog-icon-badge" hidden></span>
            <span class="rpg-speaker-pill" data-el="dialog-speaker">猫头鹰镇长</span>
            <span class="rpg-role-tag" data-el="dialog-role">OWL MAYOR</span>
          </div>
          <button type="button" class="card-close-btn" data-action="close-dialog" aria-label="关闭对话">
            ${ICONS.close}
          </button>
        </div>
        <p class="rpg-dialog-text" data-el="dialog-text"></p>
        <div class="rpg-dialog-foot">
          <span class="rpg-dialog-hint">按 Space 或 Esc 关闭</span>
          <div class="rpg-dialog-actions">
            <button type="button" class="dialog-action-cta" data-action="dialog-primary-action" data-el="dialog-action-btn" hidden></button>
            <button type="button" class="dialog-dismiss-btn" data-action="close-dialog">知道了</button>
          </div>
        </div>
      </aside>

      <aside class="wish-card-overlay glass-elevated hud-hideable" data-el="wish-card" aria-live="polite">
        <div class="wish-card-head">
          <span class="wish-card-badge">
            <span class="wish-card-dot" data-el="wish-card-dot"></span>
            <span>NOËL WISH</span>
          </span>
          <button type="button" class="card-close-btn" data-action="close-wish-card" aria-label="关闭">
            ${ICONS.close}
          </button>
        </div>
        <p class="wish-card-quote" data-el="wish-card-quote"></p>
        <div class="wish-card-foot">
          <span data-el="wish-card-author"></span>
          <button type="button" class="wish-card-link" data-action="open-wish-modal">挂上我的心愿 →</button>
        </div>
      </aside>

      <div class="hud-bottom-wrap hud-hideable">
        <div class="whisper-hint" data-el="whisper-hint"></div>

        <nav class="bottom-dock glass-surface" aria-label="奇境小镇控制台">
          <div class="mode-segment" role="group" aria-label="游览视角模式">
            <button type="button" class="mode-seg-btn is-active" data-mode="diorama" title="微缩沙盘视角 (快捷键 1)">
              ${ICONS.diorama}
              <span>微缩沙盘</span>
            </button>
            <button type="button" class="mode-seg-btn" data-mode="play" title="第三人称小镇漫步 (快捷键 2)">
              ${ICONS.walk}
              <span>小镇漫步</span>
            </button>
            <button type="button" class="mode-seg-btn" data-mode="train" title="高空圣诞小火车视角 (快捷键 3)">
              ${ICONS.train}
              <span>坐小火车</span>
            </button>
          </div>
          <span class="hairline-sep" aria-hidden="true"></span>
          <div class="dock-secondary-row">
            <div class="theme-swatches" data-el="mood-swatches" role="group" aria-label="夜色氛围"></div>
            <span class="hairline-sep" aria-hidden="true"></span>
            <button type="button" class="dock-action-btn" data-action="toggle-trail" title="切换鼠标星尘拖尾配色">
              ${ICONS.trail}
              <span data-el="trail-label">星蓝拖尾</span>
            </button>
            <button type="button" class="dock-action-btn" data-action="toggle-magic-float" data-el="magic-float-btn" aria-pressed="false" title="开启奇境失重魔法：礼盒雪球浮空、漫步低重力跳跃 (快捷键 G)">
              ${ICONS.magicFloat}
              <span>奇境失重</span>
            </button>
          </div>
        </nav>
      </div>

      <div class="hover-action-pill glass-elevated" data-el="hover-pill" aria-hidden="true">
        <span class="hover-action-dot" data-el="hover-dot"></span>
        <span data-el="hover-label">点击互动</span>
      </div>

      <button type="button" class="zen-restore-btn glass-surface" data-action="toggle-zen" title="恢复界面 (快捷键 H)" aria-label="恢复界面">
        ${ICONS.close}
      </button>

      <div class="modal-backdrop" data-el="wish-modal-backdrop">
        <form class="wish-modal glass-elevated" data-el="wish-form">
          <h2 class="modal-title">在奇境圣诞树挂上心愿</h2>
          <p class="modal-sub">写下冬夜寄语，它将化作闪亮光饰划过夜空、悬于圣诞树枝头。</p>

          <div class="form-field">
            <label class="form-label" for="wish-text-input">心愿寄语（最多 80 字）</label>
            <textarea
              id="wish-text-input"
              class="glass-textarea"
              maxlength="80"
              required
              placeholder="比如：愿今年初雪落下时，心里牵挂的人都平安喜乐。"
            ></textarea>
          </div>

          <div class="form-field">
            <label class="form-label" for="wish-author-input">署名（选填）</label>
            <input
              id="wish-author-input"
              class="glass-input"
              maxlength="18"
              placeholder="你的名字或昵称"
            />
          </div>

          <div class="form-field">
            <span class="form-label">光饰造型</span>
            <div class="style-picker-row">
              <button type="button" class="style-option-btn is-active" data-style="bauble">${ICONS.orb}<span>红漆光球</span></button>
              <button type="button" class="style-option-btn" data-style="crystal">${ICONS.prism}<span>冰晶棱镜</span></button>
              <button type="button" class="style-option-btn" data-style="star">${ICONS.star}<span>星愿芒星</span></button>
            </div>
          </div>

          <div class="form-field">
            <span class="form-label">光饰色泽</span>
            <div class="color-dot-row" data-el="wish-color-row"></div>
          </div>

          <div class="modal-actions">
            <button type="button" class="btn-secondary" data-action="close-wish-modal">取消</button>
            <button type="submit" class="primary-wish-cta">点亮并挂上树</button>
          </div>
        </form>
      </div>

      <div class="hud-toast glass-elevated" data-el="toast" role="status"></div>
    `;

    this.countdownEl = this.root.querySelector('[data-el="countdown"]')!;
    this.shardPillEl = this.root.querySelector('[data-el="shard-pill"]')!;
    this.shardCountEl = this.root.querySelector('[data-el="shard-count"]')!;
    this.questPopoverEl = this.root.querySelector('[data-el="quest-popover"]')!;
    this.questSummaryEl = this.root.querySelector('[data-el="quest-summary"]')!;
    this.questListEl = this.root.querySelector('[data-el="quest-list"]')!;
    this.trainBannerEl = this.root.querySelector('[data-el="train-banner"]')!;

    this.musicLabelEl = this.root.querySelector('[data-el="music-label"]')!;
    this.mp3TrackTitleEl = this.root.querySelector('[data-el="mp3-track-title"]')!;
    this.musicPlayIconEl = this.root.querySelector('[data-el="play-icon"]')!;
    this.musicPopoverEl = this.root.querySelector('[data-el="music-popover"]')!;

    this.whisperHintEl = this.root.querySelector('[data-el="whisper-hint"]')!;
    this.proximityPillEl = this.root.querySelector('[data-el="proximity-pill"]')!;
    this.proximityLabelEl = this.root.querySelector('[data-el="proximity-label"]')!;

    this.dialogEl = this.root.querySelector('[data-el="rpg-dialog"]')!;
    this.dialogIconBadgeEl = this.root.querySelector('[data-el="dialog-icon-badge"]')!;
    this.dialogSpeakerEl = this.root.querySelector('[data-el="dialog-speaker"]')!;
    this.dialogRoleEl = this.root.querySelector('[data-el="dialog-role"]')!;
    this.dialogTextEl = this.root.querySelector('[data-el="dialog-text"]')!;
    this.dialogActionBtnEl = this.root.querySelector('[data-el="dialog-action-btn"]')!;

    this.wishCardEl = this.root.querySelector('[data-el="wish-card"]')!;
    this.wishCardQuoteEl = this.root.querySelector('[data-el="wish-card-quote"]')!;
    this.wishCardAuthorEl = this.root.querySelector('[data-el="wish-card-author"]')!;
    this.wishCardDotEl = this.root.querySelector('[data-el="wish-card-dot"]')!;
    this.wishModalBackdropEl = this.root.querySelector('[data-el="wish-modal-backdrop"]')!;
    this.toastEl = this.root.querySelector('[data-el="toast"]')!;
    this.trailLabelEl = this.root.querySelector('[data-el="trail-label"]')!;
    this.magicFloatBtnEl = this.root.querySelector('[data-el="magic-float-btn"]')!;
    this.hoverPillEl = this.root.querySelector('[data-el="hover-pill"]')!;
    this.hoverDotEl = this.root.querySelector('[data-el="hover-dot"]')!;
    this.hoverLabelEl = this.root.querySelector('[data-el="hover-label"]')!;
    this.sfxToggleBtn = this.root.querySelector('[data-action="toggle-sfx"]')!;
    this.eqBars = Array.from(this.root.querySelectorAll('.eq-bar'));

    this.mobileInteractBtnEl = this.root.querySelector('[data-el="mobile-interact-btn"]')!;
    this.joystickBaseEl = this.root.querySelector('[data-el="joystick-base"]')!;
    this.joystickKnobEl = this.root.querySelector('[data-el="joystick-knob"]')!;

    this.root.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach((btn) => {
      const mode = btn.dataset.mode as CameraMode;
      this.modeButtons.set(mode, btn);
      btn.addEventListener('click', () => {
        this.fadeWhisperHint();
        this.callbacks.onCameraModeChange(mode);
      });
    });

    const swatchContainer = this.root.querySelector('[data-el="mood-swatches"]')!;
    MOOD_ORDER.forEach((id) => {
      const m = TOWN_MOODS[id];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'swatch-btn';
      btn.style.background = m.swatchColor;
      btn.title = `${m.name} (${m.enName})`;
      btn.setAttribute('aria-label', m.name);
      btn.addEventListener('click', () => {
        this.setActiveMood(id);
        this.callbacks.onMoodChange(id);
      });
      this.swatchButtons.set(id, btn);
      swatchContainer.appendChild(btn);
    });
    this.setActiveMood(this.currentMood);

    this.root.querySelectorAll<HTMLButtonElement>('[data-track]').forEach((btn) => {
      const id = btn.dataset.track!;
      this.trackButtons.set(id, btn);
    });

    const colorRow = this.root.querySelector('[data-el="wish-color-row"]')!;
    WISH_COLOR_PRESETS.forEach((preset, idx) => {
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.className = `wish-color-dot${idx === 0 ? ' is-active' : ''}`;
      dot.style.background = preset.color;
      dot.title = preset.label;
      dot.setAttribute('aria-label', preset.label);
      dot.addEventListener('click', () => {
        this.selectedWishColor = preset.color;
        colorRow.querySelectorAll('.wish-color-dot').forEach((d) => d.classList.remove('is-active'));
        dot.classList.add('is-active');
      });
      colorRow.appendChild(dot);
    });
  }

  // =========================================================================
  // Event Wiring & Touch Virtual Joystick
  // =========================================================================

  private bindEvents(): void {
    this.root.addEventListener('click', (e) => {
      const targetEl = e.target as HTMLElement;

      // Handle clicking a shard hint in the Quest Popover
      const shardHintBtn = targetEl.closest<HTMLElement>('[data-shard-hint]');
      if (shardHintBtn) {
        const shardId = shardHintBtn.dataset.shardHint as ShardId;
        this.questPopoverEl.classList.remove('is-open');
        this.callbacks.onFocusShardHint?.(shardId);
        return;
      }

      const actionBtn = targetEl.closest<HTMLElement>('[data-action]');
      if (!actionBtn) {
        if (
          this.musicPopoverEl.classList.contains('is-open') &&
          !targetEl.closest('.utility-cluster')
        ) {
          this.musicPopoverEl.classList.remove('is-open');
        }
        if (
          this.questPopoverEl.classList.contains('is-open') &&
          !targetEl.closest('.top-left-cluster')
        ) {
          this.questPopoverEl.classList.remove('is-open');
        }
        return;
      }

      const action = actionBtn.dataset.action;
      this.fadeWhisperHint();

      switch (action) {
        case 'toggle-quest-popover':
          this.musicPopoverEl.classList.remove('is-open');
          this.questPopoverEl.classList.toggle('is-open');
          break;
        case 'close-quest-popover':
          this.questPopoverEl.classList.remove('is-open');
          break;
        case 'exit-train':
          this.callbacks.onCameraModeChange('diorama');
          break;
        case 'toggle-music':
          void this.audio.togglePlay();
          break;
        case 'toggle-music-popover':
          this.questPopoverEl.classList.remove('is-open');
          this.musicPopoverEl.classList.toggle('is-open');
          break;
        case 'pick-audio-file': {
          const input = this.root.querySelector<HTMLInputElement>('[data-el="audio-file-input"]');
          input?.click();
          break;
        }
        case 'toggle-sfx':
          this.audio.setSfxEnabled(!this.audio.getStatus().sfxEnabled);
          break;
        case 'save-postcard':
          this.callbacks.onCapturePostcard();
          break;
        case 'share-town':
          this.callbacks.onShareTown();
          break;
        case 'toggle-zen':
          this.toggleZenMode();
          break;
        case 'toggle-trail': {
          const mode = this.callbacks.onTrailModeToggle();
          this.trailLabelEl.textContent = mode === 'azure' ? '星蓝拖尾' : '随夜色';
          break;
        }
        case 'toggle-magic-float': {
          const active = this.callbacks.onMagicFloatToggle();
          this.setMagicFloatVisual(active);
          break;
        }
        case 'open-wish-modal':
          this.openWishModal();
          break;
        case 'close-wish-modal':
          this.wishModalBackdropEl.classList.remove('is-open');
          this.syncProximityVisibility();
          break;
        case 'close-wish-card':
          this.wishCardEl.classList.remove('is-visible');
          this.syncProximityVisibility();
          break;
        case 'close-dialog':
          this.hideDialog();
          break;
        case 'dialog-primary-action': {
          const fn = this.activeDialogAction;
          this.hideDialog();
          fn?.();
          break;
        }
        case 'trigger-proximity':
        case 'mobile-interact':
          this.callbacks.onPrimaryInteract();
          break;
        case 'mobile-jump':
          this.callbacks.onJump();
          break;
      }
    });

    this.trackButtons.forEach((btn, trackId) => {
      btn.addEventListener('click', async () => {
        if (trackId === 'mp3') {
          const ok = await this.audio.switchToMp3IfAvailable();
          if (!ok) {
            const input = this.root.querySelector<HTMLInputElement>('[data-el="audio-file-input"]');
            input?.click();
          }
        } else {
          await this.audio.selectBuiltinMelody(trackId as BuiltinMelodyId);
          if (!this.audio.getStatus().isPlaying) {
            await this.audio.play();
          }
        }
      });
    });

    const fileInput = this.root.querySelector<HTMLInputElement>('[data-el="audio-file-input"]');
    fileInput?.addEventListener('change', () => {
      const file = fileInput.files?.[0];
      if (!file) return;
      void this.audio.loadLocalFile(file);
      this.showToast(`正在播放：${file.name.replace(/\.[^.]+$/, '')}`);
      fileInput.value = '';
    });

    const volumeSlider = this.root.querySelector<HTMLInputElement>('[data-el="volume-slider"]');
    volumeSlider?.addEventListener('input', () => {
      this.audio.setVolume(Number(volumeSlider.value) / 100);
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-style]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.selectedWishStyle = btn.dataset.style as OrnamentStyle;
        this.root.querySelectorAll('[data-style]').forEach((b) => b.classList.remove('is-active'));
        btn.classList.add('is-active');
      });
    });

    const form = this.root.querySelector<HTMLFormElement>('[data-el="wish-form"]');
    form?.addEventListener('submit', (e) => {
      e.preventDefault();
      const textEl = form.querySelector<HTMLTextAreaElement>('#wish-text-input')!;
      const authorEl = form.querySelector<HTMLInputElement>('#wish-author-input')!;
      const text = textEl.value.trim();
      if (!text) return;

      this.callbacks.onSubmitWish({
        text,
        author: authorEl.value.trim() || '冬夜小旅人',
        color: this.selectedWishColor,
        style: this.selectedWishStyle,
      });

      textEl.value = '';
      this.wishModalBackdropEl.classList.remove('is-open');
      this.syncProximityVisibility();
    });

    this.wishModalBackdropEl.addEventListener('click', (e) => {
      if (e.target === this.wishModalBackdropEl) {
        this.wishModalBackdropEl.classList.remove('is-open');
        this.syncProximityVisibility();
      }
    });

    // Virtual Mobile Drag Joystick
    this.joystickBaseEl.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.joyPointerId = e.pointerId;
      this.joystickBaseEl.setPointerCapture(e.pointerId);
      const rect = this.joystickBaseEl.getBoundingClientRect();
      this.joyCenterX = rect.left + rect.width * 0.5;
      this.joyCenterY = rect.top + rect.height * 0.5;
      this.updateJoystickFromPointer(e.clientX, e.clientY);
    });

    this.joystickBaseEl.addEventListener('pointermove', (e) => {
      if (this.joyPointerId !== e.pointerId) return;
      e.preventDefault();
      this.updateJoystickFromPointer(e.clientX, e.clientY);
    });

    const endJoy = (e: PointerEvent): void => {
      if (this.joyPointerId !== e.pointerId) return;
      this.resetJoystick();
    };
    this.joystickBaseEl.addEventListener('pointerup', endJoy);
    this.joystickBaseEl.addEventListener('pointercancel', endJoy);

    window.addEventListener('keydown', this.handleKeyDownBound);
  }

  private updateJoystickFromPointer(clientX: number, clientY: number): void {
    const maxRadius = 32;
    let dx = clientX - this.joyCenterX;
    let dy = clientY - this.joyCenterY;
    const dist = Math.hypot(dx, dy);
    if (dist > maxRadius) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }

    this.joystickKnobEl.style.transform = `translate(${dx}px, ${dy}px)`;
    const right = dx / maxRadius;
    const forward = -dy / maxRadius;
    this.callbacks.onVirtualMove(forward, right);
  }

  private resetJoystick(): void {
    this.joyPointerId = null;
    this.joystickKnobEl.style.transform = 'translate(0px, 0px)';
    this.callbacks.onVirtualMove(0, 0);
  }

  private onKeyDown(e: KeyboardEvent): void {
    const activeTag = document.activeElement?.tagName;
    if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') {
      if (e.key === 'Escape') {
        this.wishModalBackdropEl.classList.remove('is-open');
        this.syncProximityVisibility();
      }
      return;
    }

    if (e.key === 'h' || e.key === 'H') {
      this.toggleZenMode();
    } else if (e.key === 'g' || e.key === 'G') {
      const active = this.callbacks.onMagicFloatToggle();
      this.setMagicFloatVisual(active);
    } else if (e.key === '1') {
      this.callbacks.onCameraModeChange('diorama');
    } else if (e.key === '2') {
      this.callbacks.onCameraModeChange('play');
    } else if (e.key === '3') {
      this.callbacks.onCameraModeChange('train');
    } else if (e.key === 'Escape') {
      this.wishModalBackdropEl.classList.remove('is-open');
      this.wishCardEl.classList.remove('is-visible');
      this.musicPopoverEl.classList.remove('is-open');
      this.questPopoverEl.classList.remove('is-open');
      this.hideDialog();
    } else if (e.code === 'Space' && this.isDialogOpen()) {
      e.preventDefault();
      this.hideDialog();
    }
  }

  private toggleZenMode(): void {
    this.zenMode = !this.zenMode;
    this.root.classList.toggle('zen-mode', this.zenMode);
    if (this.zenMode) {
      this.hoverPillEl.classList.remove('is-visible');
      this.musicPopoverEl.classList.remove('is-open');
      this.questPopoverEl.classList.remove('is-open');
    }
  }

  private syncProximityVisibility(): void {
    const obstructed =
      this.isDialogOpen() ||
      this.wishCardEl.classList.contains('is-visible') ||
      this.wishModalBackdropEl.classList.contains('is-open');
    const show = this.currentMode === 'play' && this.currentProximity !== null && !obstructed;
    this.proximityPillEl.classList.toggle('is-visible', show);
    this.mobileInteractBtnEl.classList.toggle('is-highlighted', show);
  }

  private syncAudioUi(status: AudioStatus): void {
    this.musicPlayIconEl.innerHTML = status.isPlaying ? ICONS.pause : ICONS.play;
    this.musicLabelEl.textContent = status.isPlaying
      ? status.trackLabel
      : status.hasCustomMp3
        ? status.trackLabel
        : '圣诞旋律';
    this.sfxToggleBtn.textContent = status.sfxEnabled ? '声效 开' : '声效 关';

    if (status.hasCustomMp3 && status.sourceType === 'mp3') {
      this.mp3TrackTitleEl.textContent = status.trackLabel;
    }

    const mp3Badge = this.root.querySelector('[data-el="mp3-badge"]');
    if (mp3Badge) {
      mp3Badge.textContent = status.hasCustomMp3 ? '默认歌曲' : '导入音频';
    }

    const activeTrackKey = status.sourceType === 'mp3' ? 'mp3' : status.builtinId;
    this.trackButtons.forEach((btn, key) => {
      btn.classList.toggle('is-active', key === activeTrackKey);
    });
  }

  private updateCountdown(): void {
    const now = new Date();
    let year = now.getFullYear();
    const xmasStart = new Date(year, 11, 25, 0, 0, 0);
    const xmasEnd = new Date(year, 11, 26, 23, 59, 59);

    if (now >= xmasStart && now <= xmasEnd) {
      this.countdownEl.textContent = 'MERRY CHRISTMAS · 2026';
      return;
    }

    if (now > xmasEnd) {
      year += 1;
    }

    const target = new Date(year, 11, 25, 0, 0, 0);
    const diffMs = target.getTime() - now.getTime();
    const days = Math.floor(diffMs / 86400000);
    const hours = Math.floor((diffMs % 86400000) / 3600000);
    const mins = Math.floor((diffMs % 3600000) / 60000);

    const pad = (n: number) => String(n).padStart(2, '0');
    this.countdownEl.textContent = `${pad(days)}D · ${pad(hours)}H · ${pad(mins)}M`;
  }
}
