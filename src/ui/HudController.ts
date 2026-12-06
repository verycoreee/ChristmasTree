import { AudioEngine, AudioStatus, BuiltinMelodyId } from '../audio/AudioEngine';
import {
  LIGHT_PATTERNS,
  LightPatternId,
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
  onLightPatternCycle: () => LightPatternId;
  onTrailModeToggle: () => TrailColorMode;
  onSnowGust: () => void;
  onCapturePostcard: () => void;
  onShareTree: () => void;
  onSubmitWish: (wish: Omit<WishItem, 'id' | 'createdAt'>) => void;
}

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
  private wishCardBadgeEl!: HTMLElement;
  private wishCardQuoteEl!: HTMLElement;
  private wishCardAuthorEl!: HTMLElement;
  private wishModalBackdropEl!: HTMLElement;
  private toastEl!: HTMLElement;
  private patternBtnLabelEl!: HTMLElement;
  private trailBtnLabelEl!: HTMLElement;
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
    this.hintTimer = window.setTimeout(() => this.fadeWhisperHint(), 7500);

    this.audio.subscribe((status) => this.syncAudioUi(status));
  }

  public fadeWhisperHint(): void {
    this.whisperHintEl?.classList.add('is-faded');
  }

  public updateAudioBars(bars: [number, number, number], isPlaying: boolean): void {
    for (let i = 0; i < this.eqBars.length; i++) {
      const h = isPlaying ? Math.round(20 + bars[i] * 80) : 24;
      this.eqBars[i].style.height = `${h}%`;
    }
  }

  public showWishCard(wish: WishItem): void {
    this.wishCardBadgeEl.textContent = '✦ 星愿挂饰';
    this.wishCardQuoteEl.textContent = `“${wish.text}”`;
    this.wishCardAuthorEl.textContent = `— ${wish.author || '匿名旅人'}`;
    this.wishCardEl.classList.add('is-visible');
  }

  public showGiftCard(blessing: string): void {
    this.wishCardBadgeEl.textContent = '🎁 节日礼盒祝福';
    this.wishCardQuoteEl.textContent = blessing;
    this.wishCardAuthorEl.textContent = '来自冬夜星愿树';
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
      btn.style.boxShadow = active ? `0 0 14px ${THEMES[key].swatchGlow}` : 'none';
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
          <span class="brand-eyebrow">MERRY CHRISTMAS · 2026</span>
          <h1 class="brand-title">冬夜星愿树</h1>
          <div class="countdown-pill glass-surface">
            <span class="countdown-dot" aria-hidden="true"></span>
            <span data-el="countdown">计算圣诞倒计时…</span>
          </div>
        </header>

        <div class="utility-cluster">
          <div class="music-pill glass-surface">
            <button type="button" class="music-toggle-btn" data-action="toggle-music" title="播放 / 暂停圣诞音乐">
              <span class="eq-bars" aria-hidden="true">
                <span class="eq-bar"></span>
                <span class="eq-bar"></span>
                <span class="eq-bar"></span>
              </span>
              <span data-el="play-icon">▶</span>
              <span class="music-label" data-el="music-label">播放音乐</span>
            </button>
            <button type="button" class="music-more-btn" data-action="toggle-music-popover" title="音乐与《圣诞结》设置" aria-label="音乐设置">
              ▾
            </button>
          </div>

          <button type="button" class="glass-btn icon-pill-btn glass-surface" data-action="snow-gust" title="唤起冬夜风雪" aria-label="唤起风雪">❄</button>
          <button type="button" class="glass-btn icon-pill-btn glass-surface" data-action="save-postcard" title="保存圣诞明信片" aria-label="保存明信片">📷</button>
          <button type="button" class="glass-btn icon-pill-btn glass-surface" data-action="share-tree" title="分享这棵圣诞树" aria-label="分享链接">🔗</button>
          <button type="button" class="glass-btn icon-pill-btn glass-surface" data-action="toggle-zen" title="纯净赏树模式 (快捷键 H)" aria-label="纯净模式">👁</button>

          <div class="music-popover glass-elevated" data-el="music-popover">
            <div class="popover-heading">圣诞旋律 · 陈奕迅《圣诞结》/ 八音盒</div>
            <div class="track-chip-list">
              <button type="button" class="track-chip" data-track="mp3">
                <span>🎵 陈奕迅 · 圣诞结 (MP3)</span>
                <span data-el="mp3-badge">待导入</span>
              </button>
              <button type="button" class="track-chip" data-track="winter-ballad">
                <span>🎹 冬夜慢板 · 圣诞序曲</span>
                <span>内置</span>
              </button>
              <button type="button" class="track-chip" data-track="silent-night">
                <span>🕯️ 平安夜 · Silent Night</span>
                <span>内置</span>
              </button>
              <button type="button" class="track-chip" data-track="merry-christmas">
                <span>🔔 圣诞颂歌 · Merry Christmas</span>
                <span>内置</span>
              </button>
            </div>
            <div class="audio-controls-row">
              <span>音量</span>
              <input class="volume-slider" type="range" min="0" max="100" value="72" data-el="volume-slider" aria-label="音量" />
              <button type="button" class="btn-secondary" style="height:28px;padding:0 10px;font-size:0.74rem;" data-action="toggle-sfx">音效：开</button>
            </div>
            <input type="file" accept="audio/*" hidden data-el="audio-file-input" />
            <button type="button" class="upload-audio-btn" data-action="pick-audio-file">
              📂 导入本地音频（如陈奕迅《圣诞结》）
            </button>
            <p class="audio-tip">
              提示：上线部署时将音频命名为 <code>public/audio/merry-christmas.mp3</code> 即可自动加载播放；当前无文件时将柔和演奏冬夜八音盒。
            </p>
          </div>
        </div>
      </div>

      <div class="hud-bottom-wrap hud-hideable">
        <div class="whisper-hint" data-el="whisper-hint">
          拖动旋转视角 · 滑动释放星尘 · 点击彩球与顶星触发奇迹
        </div>

        <nav class="bottom-dock glass-surface" aria-label="圣诞树控制台">
          <div class="theme-swatches" data-el="theme-swatches"></div>
          <span class="dock-divider" aria-hidden="true"></span>
          <button type="button" class="dock-chip-btn" data-action="cycle-pattern">
            ✨ <span data-el="pattern-label">${LIGHT_PATTERNS[0].label}</span>
          </button>
          <button type="button" class="dock-chip-btn" data-action="toggle-trail" title="切换鼠标星尘配色">
            💫 <span data-el="trail-label">极光蓝拖尾</span>
          </button>
          <span class="dock-divider" aria-hidden="true"></span>
          <button type="button" class="primary-wish-cta" data-action="open-wish-modal">
            ✦ 挂上心愿
          </button>
        </nav>
      </div>

      <button type="button" class="glass-btn zen-restore-btn glass-surface" data-action="toggle-zen" title="恢复界面 (H)" aria-label="恢复界面">✕</button>

      <aside class="wish-card-overlay glass-elevated" data-el="wish-card" aria-live="polite">
        <div class="wish-card-head">
          <span class="wish-card-badge" data-el="wish-card-badge">✦ 星愿挂饰</span>
          <button type="button" class="card-close-btn" data-action="close-wish-card" aria-label="关闭">✕</button>
        </div>
        <p class="wish-card-quote" data-el="wish-card-quote"></p>
        <div class="wish-card-foot">
          <span data-el="wish-card-author"></span>
          <button type="button" class="wish-card-link" data-action="open-wish-modal">写下我的心愿 →</button>
        </div>
      </aside>

      <div class="modal-backdrop" data-el="wish-modal-backdrop">
        <form class="wish-modal glass-elevated" data-el="wish-form">
          <h2 class="modal-title">挂上一颗冬夜星愿</h2>
          <p class="modal-sub">写下想说的话，它将化作闪耀挂饰飞上圣诞树枝头。</p>

          <div class="form-field">
            <label class="form-label" for="wish-text-input">心愿寄语（最多 80 字）</label>
            <textarea
              id="wish-text-input"
              class="glass-textarea"
              maxlength="80"
              required
              placeholder="比如：愿这个冬天有人陪你看雪，愿来年万事胜意…"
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
            <span class="form-label">挂饰造型</span>
            <div class="style-picker-row">
              <button type="button" class="style-option-btn is-active" data-style="bauble">🔮 玻璃彩球</button>
              <button type="button" class="style-option-btn" data-style="crystal">💎 星芒水晶</button>
              <button type="button" class="style-option-btn" data-style="star">⭐ 金星挂饰</button>
            </div>
          </div>

          <div class="form-field">
            <span class="form-label">挂饰光彩</span>
            <div class="color-dot-row" data-el="wish-color-row"></div>
          </div>

          <div class="modal-actions">
            <button type="button" class="btn-secondary" data-action="close-wish-modal">取消</button>
            <button type="submit" class="primary-wish-cta">✦ 点亮并挂上树</button>
          </div>
        </form>
      </div>

      <div class="hud-toast glass-elevated" data-el="toast" role="status"></div>
    `;

    this.countdownEl = this.root.querySelector('[data-el="countdown"]')!;
    this.musicLabelEl = this.root.querySelector('[data-el="music-label"]')!;
    this.musicPlayIconEl = this.root.querySelector('[data-el="play-icon"]')!;
    this.musicPopoverEl = this.root.querySelector('[data-el="music-popover"]')!;
    this.whisperHintEl = this.root.querySelector('[data-el="whisper-hint"]')!;
    this.wishCardEl = this.root.querySelector('[data-el="wish-card"]')!;
    this.wishCardBadgeEl = this.root.querySelector('[data-el="wish-card-badge"]')!;
    this.wishCardQuoteEl = this.root.querySelector('[data-el="wish-card-quote"]')!;
    this.wishCardAuthorEl = this.root.querySelector('[data-el="wish-card-author"]')!;
    this.wishModalBackdropEl = this.root.querySelector('[data-el="wish-modal-backdrop"]')!;
    this.toastEl = this.root.querySelector('[data-el="toast"]')!;
    this.patternBtnLabelEl = this.root.querySelector('[data-el="pattern-label"]')!;
    this.trailBtnLabelEl = this.root.querySelector('[data-el="trail-label"]')!;
    this.sfxToggleBtn = this.root.querySelector('[data-action="toggle-sfx"]')!;
    this.eqBars = Array.from(this.root.querySelectorAll('.eq-bar'));

    // Theme swatches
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

    // Track buttons cache
    this.root.querySelectorAll<HTMLButtonElement>('[data-track]').forEach((btn) => {
      const id = btn.dataset.track!;
      this.trackButtons.set(id, btn);
    });

    // Wish colors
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
        case 'snow-gust':
          this.callbacks.onSnowGust();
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
        case 'cycle-pattern': {
          const nextId = this.callbacks.onLightPatternCycle();
          const found = LIGHT_PATTERNS.find((p) => p.id === nextId);
          if (found) this.patternBtnLabelEl.textContent = found.label;
          break;
        }
        case 'toggle-trail': {
          const mode = this.callbacks.onTrailModeToggle();
          this.trailBtnLabelEl.textContent = mode === 'azure' ? '极光蓝拖尾' : '主题色拖尾';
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

    // Track switching inside popover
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

    // Local MP3 upload
    const fileInput = this.root.querySelector<HTMLInputElement>('[data-el="audio-file-input"]');
    fileInput?.addEventListener('change', () => {
      const file = fileInput.files?.[0];
      if (!file) return;
      void this.audio.loadLocalFile(file);
      this.showToast(`正在播放：${file.name}`);
      fileInput.value = '';
    });

    // Volume slider
    const volumeSlider = this.root.querySelector<HTMLInputElement>('[data-el="volume-slider"]');
    volumeSlider?.addEventListener('input', () => {
      this.audio.setVolume(Number(volumeSlider.value) / 100);
    });

    // Wish style picker
    this.root.querySelectorAll<HTMLButtonElement>('[data-style]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.selectedWishStyle = btn.dataset.style as OrnamentStyle;
        this.root.querySelectorAll('[data-style]').forEach((b) => b.classList.remove('is-active'));
        btn.classList.add('is-active');
      });
    });

    // Wish form submit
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

    // Backdrop click to close modal
    this.wishModalBackdropEl.addEventListener('click', (e) => {
      if (e.target === this.wishModalBackdropEl) {
        this.wishModalBackdropEl.classList.remove('is-open');
      }
    });

    // Keyboard shortcuts
    window.addEventListener('keydown', (e) => {
      const activeTag = document.activeElement?.tagName;
      if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') return;
      if (e.key === 'h' || e.key === 'H') {
        this.toggleZenMode();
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
    this.musicPlayIconEl.textContent = status.isPlaying ? '⏸' : '▶';
    this.musicLabelEl.textContent = status.isPlaying ? status.trackLabel : '圣诞音乐';
    this.sfxToggleBtn.textContent = `音效：${status.sfxEnabled ? '开' : '关'}`;

    const mp3Badge = this.root.querySelector('[data-el="mp3-badge"]');
    if (mp3Badge) {
      mp3Badge.textContent = status.hasCustomMp3 ? '已就绪' : '点击导入';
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
      this.countdownEl.textContent = '圣诞快乐 · Merry Christmas!';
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

    if (days > 0) {
      this.countdownEl.textContent = `距圣诞夜还有 ${days} 天 ${hours} 小时`;
    } else {
      this.countdownEl.textContent = `距圣诞夜还有 ${hours} 小时 ${mins} 分钟`;
    }
  }
}
