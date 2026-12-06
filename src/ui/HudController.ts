import { AudioEngine, AudioStatus, BuiltinMelodyId } from '../audio/AudioEngine';
import {
  OrnamentStyle,
  THEMES,
  THEME_ORDER,
  ThemeId,
  WISH_COLOR_PRESETS,
  WishItem,
} from '../config/themes';
import { TrailColorMode } from '../cursor/MagicCursorTrail';

export interface HudCallbacks {
  onThemeChange: (id: ThemeId) => void;
  onToggleDisperse: () => boolean;
  onTrailModeToggle: () => TrailColorMode;
  onCapturePostcard: () => void;
  onShareTree: () => void;
  onSubmitWish: (wish: Omit<WishItem, 'id' | 'createdAt'>) => void;
}

const ICONS = {
  play: `<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg>`,
  pause: `<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>`,
  chevron: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>`,
  camera: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z"/><circle cx="12" cy="13" r="3.5"/></svg>`,
  share: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/></svg>`,
  eye: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="2.8"/></svg>`,
  close: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>`,
  galaxy: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="2"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/></svg>`,
  trail: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M4 18c4-1 7-4 10-10l3-4"/><circle cx="18" cy="5" r="1.5" fill="currentColor"/></svg>`,
  upload: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>`,
  note: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>`,
  orb: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="12" cy="12" r="7"/></svg>`,
  prism: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" aria-hidden="true"><path d="M12 2 20 12 12 22 4 12z"/></svg>`,
  star: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M12 3v18M3 12h18M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg>`,
};

export class HudController {
  private readonly root: HTMLElement;
  private readonly audio: AudioEngine;
  private readonly callbacks: HudCallbacks;

  private countdownEl!: HTMLElement;
  private musicLabelEl!: HTMLElement;
  private eqBars: HTMLElement[] = [];
  private musicPopoverEl!: HTMLElement;
  private musicPlayIconEl!: HTMLElement;
  private whisperHintEl!: HTMLElement;
  private wishCardEl!: HTMLElement;
  private wishCardQuoteEl!: HTMLElement;
  private wishCardAuthorEl!: HTMLElement;
  private wishModalBackdropEl!: HTMLElement;
  private toastEl!: HTMLElement;
  private disperseBtnEl!: HTMLButtonElement;
  private disperseLabelEl!: HTMLElement;
  private trailLabelEl!: HTMLElement;
  private swatchButtons = new Map<ThemeId, HTMLButtonElement>();
  private trackButtons = new Map<string, HTMLButtonElement>();
  private sfxToggleBtn!: HTMLButtonElement;

  private currentTheme: ThemeId;
  private selectedWishStyle: OrnamentStyle = 'bauble';
  private selectedWishColor = WISH_COLOR_PRESETS[0].color;
  private toastTimer: number | null = null;
  private countdownTimer: number | null = null;
  private hintTimer: number | null = null;
  private zenMode = false;

  constructor(
    root: HTMLElement,
    audio: AudioEngine,
    initialTheme: ThemeId,
    callbacks: HudCallbacks
  ) {
    this.root = root;
    this.audio = audio;
    this.currentTheme = initialTheme;
    this.callbacks = callbacks;

    this.render();
    this.bindEvents();
    this.updateCountdown();
    this.countdownTimer = window.setInterval(() => this.updateCountdown(), 30000);
    this.hintTimer = window.setTimeout(() => this.fadeWhisperHint(), 6500);

    this.audio.subscribe((status) => this.syncAudioUi(status));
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

  public syncDisperseState(dispersed: boolean): void {
    this.disperseBtnEl.classList.toggle('is-on', dispersed);
    this.disperseLabelEl.textContent = dispersed ? '凝聚成树' : '散落星河';
  }

  public showWishCard(wish: WishItem): void {
    this.wishCardQuoteEl.textContent = `“${wish.text}”`;
    this.wishCardAuthorEl.textContent = `— ${wish.author || '匿名旅人'}`;
    this.wishCardEl.classList.add('is-visible');
  }

  public showToast(msg: string): void {
    this.toastEl.textContent = msg;
    this.toastEl.classList.add('is-visible');
    if (this.toastTimer !== null) clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      this.toastEl.classList.remove('is-visible');
    }, 2600);
  }

  public setActiveTheme(id: ThemeId): void {
    this.currentTheme = id;
    this.swatchButtons.forEach((btn, key) => {
      const active = key === id;
      btn.classList.toggle('is-active', active);
      btn.style.boxShadow = active ? `0 0 12px ${THEMES[key].swatchRing}` : 'none';
    });
  }

  public openWishModal(): void {
    this.wishModalBackdropEl.classList.add('is-open');
    const textarea = this.wishModalBackdropEl.querySelector('textarea');
    setTimeout(() => textarea?.focus(), 60);
  }

  public destroy(): void {
    if (this.countdownTimer !== null) clearInterval(this.countdownTimer);
    if (this.hintTimer !== null) clearTimeout(this.hintTimer);
    if (this.toastTimer !== null) clearTimeout(this.toastTimer);
  }

  private render(): void {
    this.root.innerHTML = `
      <div class="hud-top-row hud-hideable">
        <header class="brand-header">
          <span class="brand-eyebrow">NOËL · 2026</span>
          <h1 class="brand-title">冬夜星愿</h1>
          <span class="countdown-line" data-el="countdown">18D · 06H · 00M</span>
        </header>

        <div class="utility-cluster">
          <div class="utility-bar obsidian-bar">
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
            <button type="button" class="bar-icon-btn" data-action="save-postcard" title="保存圣诞明信片" aria-label="保存明信片">
              ${ICONS.camera}
            </button>
            <button type="button" class="bar-icon-btn" data-action="share-tree" title="分享链接" aria-label="分享链接">
              ${ICONS.share}
            </button>
            <button type="button" class="bar-icon-btn" data-action="toggle-zen" title="纯净赏树模式 (快捷键 H)" aria-label="纯净模式">
              ${ICONS.eye}
            </button>
          </div>

          <div class="music-popover obsidian-elevated" data-el="music-popover">
            <div class="popover-heading">圣诞声景 · 陈奕迅《圣诞结》</div>
            <div class="track-chip-list">
              <button type="button" class="track-chip" data-track="mp3">
                <span class="track-chip-main">${ICONS.note}<span>陈奕迅 · 圣诞结</span></span>
                <span class="track-chip-tag" data-el="mp3-badge">导入音频</span>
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
              <span>选择本地音频文件（如《圣诞结》）</span>
            </button>
            <p class="audio-tip">
              部署时可将授权音频放至 <code>public/audio/merry-christmas.mp3</code>，页面将自动识别并随声光律动播放。
            </p>
          </div>
        </div>
      </div>

      <div class="hud-bottom-wrap hud-hideable">
        <div class="whisper-hint" data-el="whisper-hint">
          拖动旋转 · 轻扫拨动星光 · 点击光球查看心愿 · 空格散落星河
        </div>

        <nav class="bottom-dock obsidian-bar" aria-label="场景控制台">
          <div class="theme-swatches" data-el="theme-swatches"></div>
          <span class="hairline-sep" aria-hidden="true"></span>
          <button type="button" class="dock-action-btn" data-action="toggle-disperse" data-el="disperse-btn">
            ${ICONS.galaxy}
            <span data-el="disperse-label">散落星河</span>
          </button>
          <span class="hairline-sep" aria-hidden="true"></span>
          <button type="button" class="dock-action-btn" data-action="toggle-trail" title="切换鼠标星尘配色">
            ${ICONS.trail}
            <span data-el="trail-label">星蓝拖尾</span>
          </button>
          <span class="hairline-sep" aria-hidden="true"></span>
          <button type="button" class="primary-wish-cta" data-action="open-wish-modal">
            许下心愿
          </button>
        </nav>
      </div>

      <button type="button" class="zen-restore-btn obsidian-bar" data-action="toggle-zen" title="恢复界面 (H)" aria-label="恢复界面">
        ${ICONS.close}
      </button>

      <aside class="wish-card-overlay obsidian-elevated" data-el="wish-card" aria-live="polite">
        <div class="wish-card-head">
          <span class="wish-card-badge">NOËL WISH</span>
          <button type="button" class="card-close-btn" data-action="close-wish-card" aria-label="关闭">
            ${ICONS.close}
          </button>
        </div>
        <p class="wish-card-quote" data-el="wish-card-quote"></p>
        <div class="wish-card-foot">
          <span data-el="wish-card-author"></span>
          <button type="button" class="wish-card-link" data-action="open-wish-modal">写下我的心愿 →</button>
        </div>
      </aside>

      <div class="modal-backdrop" data-el="wish-modal-backdrop">
        <form class="wish-modal obsidian-elevated" data-el="wish-form">
          <h2 class="modal-title">许下一枚冬夜星愿</h2>
          <p class="modal-sub">写下寄语，它将化作悬浮光饰飞入星光树影之中。</p>

          <div class="form-field">
            <label class="form-label" for="wish-text-input">心愿寄语（最多 80 字）</label>
            <textarea
              id="wish-text-input"
              class="glass-textarea"
              maxlength="80"
              required
              placeholder="比如：愿这个冬夜有人陪你看雪，愿来年万事胜意。"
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
              <button type="button" class="style-option-btn is-active" data-style="bauble">${ICONS.orb}<span>光球</span></button>
              <button type="button" class="style-option-btn" data-style="crystal">${ICONS.prism}<span>棱晶</span></button>
              <button type="button" class="style-option-btn" data-style="star">${ICONS.star}<span>星芒</span></button>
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

      <div class="hud-toast obsidian-elevated" data-el="toast" role="status"></div>
    `;

    this.countdownEl = this.root.querySelector('[data-el="countdown"]')!;
    this.musicLabelEl = this.root.querySelector('[data-el="music-label"]')!;
    this.musicPlayIconEl = this.root.querySelector('[data-el="play-icon"]')!;
    this.musicPopoverEl = this.root.querySelector('[data-el="music-popover"]')!;
    this.whisperHintEl = this.root.querySelector('[data-el="whisper-hint"]')!;
    this.wishCardEl = this.root.querySelector('[data-el="wish-card"]')!;
    this.wishCardQuoteEl = this.root.querySelector('[data-el="wish-card-quote"]')!;
    this.wishCardAuthorEl = this.root.querySelector('[data-el="wish-card-author"]')!;
    this.wishModalBackdropEl = this.root.querySelector('[data-el="wish-modal-backdrop"]')!;
    this.toastEl = this.root.querySelector('[data-el="toast"]')!;
    this.disperseBtnEl = this.root.querySelector('[data-el="disperse-btn"]')!;
    this.disperseLabelEl = this.root.querySelector('[data-el="disperse-label"]')!;
    this.trailLabelEl = this.root.querySelector('[data-el="trail-label"]')!;
    this.sfxToggleBtn = this.root.querySelector('[data-action="toggle-sfx"]')!;
    this.eqBars = Array.from(this.root.querySelectorAll('.eq-bar'));

    const swatchContainer = this.root.querySelector('[data-el="theme-swatches"]')!;
    THEME_ORDER.forEach((id) => {
      const t = THEMES[id];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'swatch-btn';
      btn.style.background = t.swatchColor;
      btn.title = `${t.name} (${t.enName})`;
      btn.setAttribute('aria-label', t.name);
      btn.addEventListener('click', () => {
        this.setActiveTheme(id);
        this.callbacks.onThemeChange(id);
      });
      this.swatchButtons.set(id, btn);
      swatchContainer.appendChild(btn);
    });
    this.setActiveTheme(this.currentTheme);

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
      dot.addEventListener('click', () => {
        this.selectedWishColor = preset.color;
        colorRow.querySelectorAll('.wish-color-dot').forEach((d) => d.classList.remove('is-active'));
        dot.classList.add('is-active');
      });
      colorRow.appendChild(dot);
    });
  }

  private bindEvents(): void {
    this.root.addEventListener('click', (e) => {
      const target = (e.target as HTMLElement).closest<HTMLElement>('[data-action]');
      if (!target) {
        if (
          this.musicPopoverEl.classList.contains('is-open') &&
          !(e.target as HTMLElement).closest('.utility-cluster')
        ) {
          this.musicPopoverEl.classList.remove('is-open');
        }
        return;
      }

      const action = target.dataset.action;
      this.fadeWhisperHint();

      switch (action) {
        case 'toggle-music':
          void this.audio.togglePlay();
          break;
        case 'toggle-music-popover':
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
        case 'share-tree':
          this.callbacks.onShareTree();
          break;
        case 'toggle-zen':
          this.toggleZenMode();
          break;
        case 'toggle-disperse': {
          const next = this.callbacks.onToggleDisperse();
          this.syncDisperseState(next);
          break;
        }
        case 'toggle-trail': {
          const mode = this.callbacks.onTrailModeToggle();
          this.trailLabelEl.textContent = mode === 'azure' ? '星蓝拖尾' : '主题拖尾';
          break;
        }
        case 'open-wish-modal':
          this.wishCardEl.classList.remove('is-visible');
          this.openWishModal();
          break;
        case 'close-wish-modal':
          this.wishModalBackdropEl.classList.remove('is-open');
          break;
        case 'close-wish-card':
          this.wishCardEl.classList.remove('is-visible');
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
        author: authorEl.value.trim() || '冬夜旅人',
        color: this.selectedWishColor,
        style: this.selectedWishStyle,
      });

      textEl.value = '';
      this.wishModalBackdropEl.classList.remove('is-open');
    });

    this.wishModalBackdropEl.addEventListener('click', (e) => {
      if (e.target === this.wishModalBackdropEl) {
        this.wishModalBackdropEl.classList.remove('is-open');
      }
    });

    window.addEventListener('keydown', (e) => {
      const activeTag = document.activeElement?.tagName;
      if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') return;
      if (e.key === 'h' || e.key === 'H') {
        this.toggleZenMode();
      } else if (e.code === 'Space') {
        e.preventDefault();
        const next = this.callbacks.onToggleDisperse();
        this.syncDisperseState(next);
      } else if (e.key === 'Escape') {
        this.wishModalBackdropEl.classList.remove('is-open');
        this.wishCardEl.classList.remove('is-visible');
        this.musicPopoverEl.classList.remove('is-open');
      }
    });
  }

  private toggleZenMode(): void {
    this.zenMode = !this.zenMode;
    this.root.classList.toggle('zen-mode', this.zenMode);
    if (this.zenMode) {
      this.musicPopoverEl.classList.remove('is-open');
    }
  }

  private syncAudioUi(status: AudioStatus): void {
    this.musicPlayIconEl.innerHTML = status.isPlaying ? ICONS.pause : ICONS.play;
    this.musicLabelEl.textContent = status.isPlaying ? status.trackLabel : '圣诞旋律';
    this.sfxToggleBtn.textContent = status.sfxEnabled ? '声效 开' : '声效 关';

    const mp3Badge = this.root.querySelector('[data-el="mp3-badge"]');
    if (mp3Badge) {
      mp3Badge.textContent = status.hasCustomMp3 ? '已就绪' : '导入音频';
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
