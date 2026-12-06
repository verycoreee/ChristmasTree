import './styles/main.css';
import { AudioEngine } from './audio/AudioEngine';
import {
  LIGHT_PATTERNS,
  LightPatternId,
  THEMES,
  ThemeId,
  WishItem,
} from './config/themes';
import { MagicCursorTrail, TrailColorMode } from './cursor/MagicCursorTrail';
import { ChristmasScene } from './scene/ChristmasScene';
import { HudController } from './ui/HudController';
import { exportHolidayPostcard } from './ui/postcard';

const STORAGE_WISHES_KEY = 'christmas_tree_wishes_v1';

function loadSavedWishes(): WishItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_WISHES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveWishes(wishes: WishItem[]): void {
  try {
    localStorage.setItem(STORAGE_WISHES_KEY, JSON.stringify(wishes.slice(-24)));
  } catch {
    // ignore storage quota failures
  }
}

function parseSharedParams(): {
  themeId: ThemeId;
  sharedWish: WishItem | null;
} {
  const params = new URLSearchParams(window.location.search);
  const rawTheme = params.get('theme') as ThemeId | null;
  const themeId: ThemeId = rawTheme && rawTheme in THEMES ? rawTheme : 'nordic-gold';
  const wishText = params.get('wish')?.trim();
  const wishFrom = params.get('from')?.trim();

  if (wishText) {
    return {
      themeId,
      sharedWish: {
        id: 'shared-wish',
        text: wishText.slice(0, 80),
        author: (wishFrom || '远方的朋友').slice(0, 18),
        color: '#f6c86e',
        style: 'star',
        createdAt: Date.now(),
      },
    };
  }
  return { themeId, sharedWish: null };
}

function bootstrap(): void {
  const webglCanvas = document.getElementById('webgl-canvas') as HTMLCanvasElement | null;
  const trailCanvas = document.getElementById('cursor-trail-canvas') as HTMLCanvasElement | null;
  const hudRoot = document.getElementById('hud-root');
  const loadingVeil = document.getElementById('loading-veil');

  if (!webglCanvas || !trailCanvas || !hudRoot) {
    throw new Error('Missing required DOM mount elements');
  }

  const { themeId: initialTheme, sharedWish } = parseSharedParams();
  let currentTheme: ThemeId = initialTheme;
  let patternIdx = 0;
  let trailMode: TrailColorMode = 'azure';
  let latestHighlightWish: WishItem | null = sharedWish;

  const savedWishes = loadSavedWishes();

  const cursorTrail = new MagicCursorTrail(trailCanvas);
  const audio = new AudioEngine();

  let hud: HudController;

  const scene = new ChristmasScene(webglCanvas, currentTheme, {
    onFirstRender: () => {
      loadingVeil?.classList.add('is-hidden');
    },
    onUserInteract: () => {
      hud?.fadeWhisperHint();
    },
    onStarClick: () => {
      audio.playStarFinale();
      hud.showToast('✦ 北极星已点亮，冬夜星瀑为你绽放！');
    },
    onOrnamentClick: (record) => {
      audio.playOrnamentChime(record.seedIndex);
      if (record.wish) {
        latestHighlightWish = record.wish;
        hud.showWishCard(record.wish);
      }
    },
    onGiftClick: (gift) => {
      audio.playGiftPop();
      hud.showGiftCard(gift.blessing);
    },
    getAudioEnergy: () => {
      const energy = audio.getEnergy();
      hud?.updateAudioBars(energy.bars, audio.getStatus().isPlaying);
      return energy;
    },
    getPointerWind: () => cursorTrail.getPointerState(),
  });

  // Restore saved local wishes + shared friend wish onto the tree
  savedWishes.forEach((w) => scene.attachWishInstant(w));
  if (sharedWish) {
    scene.attachWishInstant(sharedWish);
  }

  hud = new HudController(hudRoot, audio, currentTheme, {
    onThemeChange: (id) => {
      currentTheme = id;
      scene.setTheme(id);
      if (trailMode === 'theme') {
        cursorTrail.setColorMode('theme', THEMES[id].fairyColors);
      }
      hud.showToast(`已切换主题：${THEMES[id].name}`);
    },
    onLightPatternCycle: (): LightPatternId => {
      patternIdx = (patternIdx + 1) % LIGHT_PATTERNS.length;
      const next = LIGHT_PATTERNS[patternIdx];
      scene.setLightPattern(next.id);
      hud.showToast(`灯效编排：${next.label}`);
      return next.id;
    },
    onTrailModeToggle: (): TrailColorMode => {
      trailMode = trailMode === 'azure' ? 'theme' : 'azure';
      cursorTrail.setColorMode(trailMode, THEMES[currentTheme].fairyColors);
      return trailMode;
    },
    onSnowGust: () => {
      audio.playSnowGust();
      scene.triggerSnowGust();
      hud.showToast('❄ 阵阵雪风吹过冬夜林间');
    },
    onCapturePostcard: () => {
      const dataUrl = scene.captureFrameDataUrl();
      void exportHolidayPostcard(dataUrl, {
        themeName: THEMES[currentTheme].name,
        wishText: latestHighlightWish?.text,
        wishAuthor: latestHighlightWish?.author,
      });
      hud.showToast('📷 圣诞明信片已生成下载');
    },
    onShareTree: () => {
      const url = new URL(window.location.href);
      url.searchParams.set('theme', currentTheme);
      if (latestHighlightWish) {
        url.searchParams.set('wish', latestHighlightWish.text);
        url.searchParams.set('from', latestHighlightWish.author);
      }
      const shareStr = url.toString();
      if (navigator.clipboard?.writeText) {
        void navigator.clipboard
          .writeText(shareStr)
          .then(() => hud.showToast('🔗 分享链接已复制，快发给朋友吧！'))
          .catch(() => hud.showToast('🔗 请复制地址栏链接分享给朋友'));
      } else {
        hud.showToast('🔗 请复制地址栏链接分享给朋友');
      }
    },
    onSubmitWish: (draft) => {
      const newWish: WishItem = {
        ...draft,
        id: `wish-${Date.now()}`,
        createdAt: Date.now(),
      };
      savedWishes.push(newWish);
      saveWishes(savedWishes);
      latestHighlightWish = newWish;

      audio.playWishLaunch();
      scene.launchWishOrnament(newWish, () => {
        hud.showToast('✦ 你的心愿已成功点亮并挂上圣诞树！');
      });
    },
  });

  if (sharedWish) {
    window.setTimeout(() => {
      hud.showWishCard(sharedWish);
    }, 1100);
  }
}

bootstrap();
