import './styles/main.css';
import { AudioEngine } from './audio/AudioEngine';
import {
  APPLE_CRUNCH_PRIZES,
  BAKERY_TREATS,
  BAUBLE_MYSTERY_PRIZES,
  BELL_FORTUNES,
  SurprisePrize,
} from './config/surprises';
import { LEGACY_MOOD_MAP, TOWN_MOODS } from './config/themes';
import { CAMERA_PRESETS } from './config/worldLayout';
import { MagicCursorTrail, TrailColorMode } from './cursor/MagicCursorTrail';
import { TownGameScene } from './scene/TownGameScene';
import {
  ShardId,
  TownMoodId,
  WishItem,
} from './types/gameContracts';
import { HudController } from './ui/HudController';
import { exportHolidayPostcard } from './ui/postcard';

const STORAGE_WISHES_KEY = 'christmas_town_wishes_v2';
const LEGACY_WISHES_KEY = 'christmas_tree_wishes_v1';

const SHARD_FOCUS_PRESETS: Record<ShardId, keyof typeof CAMERA_PRESETS> = {
  'shard-plaza': 'dioramaDefault',
  'shard-owl': 'owlBakery',
  'shard-bunny': 'bunnyTerrace',
  'shard-bell': 'bellTurret',
  'shard-bear': 'bellTurret',
  'shard-bauble': 'dioramaDefault',
  'shard-train': 'bunnyTerrace',
};

function loadSavedWishes(): WishItem[] {
  try {
    const raw =
      localStorage.getItem(STORAGE_WISHES_KEY) ??
      localStorage.getItem(LEGACY_WISHES_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as WishItem[]) : [];
  } catch {
    return [];
  }
}

function saveWishes(wishes: WishItem[]): void {
  try {
    localStorage.setItem(STORAGE_WISHES_KEY, JSON.stringify(wishes.slice(-24)));
  } catch {
    // Ignore storage quota errors in restricted browsing modes
  }
}

function parseSharedParams(): {
  moodId: TownMoodId;
  sharedWish: WishItem | null;
} {
  const params = new URLSearchParams(window.location.search);
  const rawMood = params.get('mood') ?? params.get('theme');
  let moodId: TownMoodId = 'toybox-twilight';

  if (rawMood && rawMood in TOWN_MOODS) {
    moodId = rawMood as TownMoodId;
  } else if (rawMood && rawMood in LEGACY_MOOD_MAP) {
    moodId = LEGACY_MOOD_MAP[rawMood];
  }

  const wishText = params.get('wish')?.trim();
  const wishFrom = params.get('from')?.trim();

  if (wishText) {
    return {
      moodId,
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

  return { moodId, sharedWish: null };
}

function setupDefaultMusicAutoplay(audio: AudioEngine): void {
  const attachFirstGestureUnlock = (): void => {
    const cleanup = (): void => {
      window.removeEventListener('pointerdown', onFirstPointer, true);
      window.removeEventListener('keydown', onFirstKey, true);
    };

    const onFirstPointer = (e: PointerEvent): void => {
      const target = e.target as HTMLElement | null;
      // Let explicit music play/track buttons handle playback themselves to avoid double-toggle
      if (target?.closest('[data-action="toggle-music"], [data-track]')) {
        cleanup();
        return;
      }
      cleanup();
      if (!audio.hasUserPaused() && !audio.getStatus().isPlaying) {
        void audio.play();
      }
    };

    const onFirstKey = (): void => {
      cleanup();
      if (!audio.hasUserPaused() && !audio.getStatus().isPlaying) {
        void audio.play();
      }
    };

    window.addEventListener('pointerdown', onFirstPointer, { capture: true, passive: true });
    window.addEventListener('keydown', onFirstKey, { capture: true, passive: true });
  };

  void audio.tryAutoplay().then((started) => {
    if (!started && !audio.hasUserPaused()) {
      attachFirstGestureUnlock();
    }
  });
}

function bootstrap(): void {
  const webglCanvas = document.getElementById('webgl-canvas') as HTMLCanvasElement | null;
  const trailCanvas = document.getElementById('cursor-trail-canvas') as HTMLCanvasElement | null;
  const hudRoot = document.getElementById('hud-root');
  const loadingVeil = document.getElementById('loading-veil');

  if (!webglCanvas || !trailCanvas || !hudRoot) {
    throw new Error('Missing required DOM mount elements');
  }

  const { moodId: initialMood, sharedWish } = parseSharedParams();
  let currentMood: TownMoodId = initialMood;
  let trailMode: TrailColorMode = 'azure';
  let latestHighlightWish: WishItem | null = sharedWish;

  const savedWishes = loadSavedWishes();
  const cursorTrail = new MagicCursorTrail(trailCanvas);
  const audio = new AudioEngine();
  setupDefaultMusicAutoplay(audio);

  let hud: HudController | null = null;
  let lastBaublePrizeIdx = -1;
  let lastApplePrizeIdx = -1;
  let lastBellFortuneIdx = -1;
  let lastBakeryTreatIdx = -1;
  let baubleRevealTimer: number | null = null;

  const pickNextNoRepeat = <T,>(items: T[], lastIdx: number): { item: T; idx: number } => {
    if (items.length <= 1) return { item: items[0], idx: 0 };
    let idx = Math.floor(Math.random() * items.length);
    if (idx === lastIdx) {
      idx = (idx + 1) % items.length;
    }
    return { item: items[idx], idx };
  };

  let scene!: TownGameScene;

  const triggerPostcardDownload = (toastMsg = '圣诞奇境明信片已生成下载'): void => {
    const progress = scene.getQuestProgress();
    const dataUrl = scene.captureFrameDataUrl();
    void exportHolidayPostcard(dataUrl, {
      moodName: TOWN_MOODS[currentMood].name,
      wishText: latestHighlightWish?.text,
      wishAuthor: latestHighlightWish?.author,
      collectedShards: progress.collected.length,
      totalShards: progress.total,
      finaleUnlocked: progress.finaleUnlocked,
    });
    hud?.showToast(toastMsg);
  };

  const showSurprisePrize = (prize: SurprisePrize): void => {
    let onAction: (() => void) | undefined;
    if (prize.actionKind === 'draw-again') {
      onAction = () => scene.bounceMysteryBauble();
    } else if (prize.actionKind === 'summon-train') {
      onAction = () => scene.summonTrainBoost();
    } else if (prize.actionKind === 'open-wish') {
      onAction = () => hud?.openWishModal();
    } else if (prize.actionKind === 'save-postcard') {
      onAction = () => triggerPostcardDownload('黄金平安果纪念明信片已生成下载');
    }
    hud?.showSurpriseCard(prize, onAction);
  };

  const drawMysteryGift = (delayMs: number): void => {
    if (baubleRevealTimer !== null) {
      window.clearTimeout(baubleRevealTimer);
    }
    baubleRevealTimer = window.setTimeout(() => {
      baubleRevealTimer = null;
      audio.playGiftUnwrap();
      const picked = pickNextNoRepeat(BAUBLE_MYSTERY_PRIZES, lastBaublePrizeIdx);
      lastBaublePrizeIdx = picked.idx;
      // Materialize the matching sculpted 3D surprise toy right in the 3D scene!
      scene.spawn3DSurpriseProp(picked.item.icon);
      showSurprisePrize(picked.item);
    }, delayMs);
  };

  let lampComboCelebrated = false;

  scene = new TownGameScene(webglCanvas, currentMood, {
    onFirstRender: () => {
      loadingVeil?.classList.add('is-hidden');
    },
    onUserInteract: () => {
      hud?.fadeWhisperHint();
    },
    onHoverHint: (hint) => {
      hud?.setHoverHint(hint);
    },
    onDialogOpen: (dialog) => {
      hud?.setHoverHint(null);
      hud?.showDialog(dialog);
    },
    onWishSelect: (record) => {
      audio.playOrnamentChime(record.seedIndex);
      latestHighlightWish = record.wish;
      hud?.showWishCard(record.wish);
    },
    onShardCollect: (event) => {
      hud?.updateQuestProgress(event.progress, true);
      if (event.isFinaleNow) {
        audio.playFinaleFanfare();
        hud?.showDialog({
          speaker: '奇境之星 · 终章点亮',
          role: 'A JOURNEY TO WONDER',
          accentColor: '#f6c86e',
          text: '恭喜你集齐了全部 7 颗星愿碎片！奇境圣诞小镇的漫天烟火与金色星瀑正为你绽放，不妨拍一张「7/7 奇境旅人」纪念明信片珍藏此刻吧！',
          actionLabel: '保存纪念明信片',
          onAction: () => triggerPostcardDownload('奇境旅人纪念明信片已生成下载'),
        });
      } else {
        audio.playShardCollect(event.progress.collected.length);
        hud?.showToast(
          `获得「${event.shard.title}」 (${event.progress.collected.length}/${event.progress.total})`
        );
      }
    },
    onNpcTalk: (id) => {
      audio.playNpcTalk(id);
    },
    onBellRing: (spawnedShard) => {
      audio.playBellToll();
      if (spawnedShard) {
        hud?.showToast('铛——金色大钟敲响！一颗星愿碎片落在了钟楼前');
      } else {
        const picked = pickNextNoRepeat(BELL_FORTUNES, lastBellFortuneIdx);
        lastBellFortuneIdx = picked.idx;
        showSurprisePrize(picked.item);
      }
    },
    onBaubleBounce: (spawnedShard) => {
      audio.playBaubleBoing();
      if (spawnedShard) {
        hud?.showToast('咚——巨型雪花红球弹出了闪亮的星愿碎片与神秘礼盒！');
      } else {
        hud?.showToast('咚——雪花红球弹出了一份神秘圣诞礼盒！');
      }
      drawMysteryGift(260);
    },
    onApplePick: (info) => {
      audio.playAppleCrunch();
      const goldenPrize = APPLE_CRUNCH_PRIZES.find((p) => p.id === 'apple-golden');
      const regularPrizes = APPLE_CRUNCH_PRIZES.filter((p) => p.id !== 'apple-golden');
      if (info.isGolden && goldenPrize) {
        showSurprisePrize(goldenPrize);
      } else {
        const picked = pickNextNoRepeat(regularPrizes, lastApplePrizeIdx);
        lastApplePrizeIdx = picked.idx;
        showSurprisePrize(picked.item);
      }
      if (info.remaining === 0) {
        hud?.showToast('苹果树上的平安果被吃光啦，过几秒会重新结出新果哦');
      }
    },
    onOrbitalSpin: () => {
      audio.playOrbitalChime();
      hud?.showToast('叮铃——星环灯树加速旋转，洒下一阵璀璨星光！');
    },
    onTreeWishRequest: () => {
      audio.playOrbitalChime();
      hud?.openWishModal();
    },
    onGiftShopDraw: () => {
      audio.playBaubleBoing();
      drawMysteryGift(160);
    },
    onBaseGiftOpen: () => {
      audio.playBaubleBoing();
      hud?.showToast('啪嗒——悬浮圣诞礼盒弹开盖子，跳出了一份神秘盲盒！');
      drawMysteryGift(200);
    },
    onSnowballPop: () => {
      audio.playHeartPop();
      hud?.showToast('噗啾——广场雪球炸成满天星雪与漂浮爱心！');
    },
    onFloatingToyPoke: (info) => {
      audio.playSkyToyNote(info.noteIndex);
      hud?.showToast(`叮铃——拨动了「${info.label}」，在星空中翻了个跟头！`);
    },
    onHeroTap: () => {
      audio.playJump();
      audio.playOrbitalChime();
      hud?.showDialog({
        speaker: '冬夜小旅人',
        role: 'MINI TRAVELER',
        accentColor: '#f6c86e',
        text: '哇哈哈，失重飘在红白棋盘广场上空看雪好舒服呀！要不要一起在中心圣诞树下许个愿，或者拍拍周围飘着的礼盒抽盲盒？',
        actionLabel: '去圣诞树下许愿',
        onAction: () => hud?.openWishModal(),
      });
    },
    onLampToggle: (info) => {
      audio.playLampClick();
      if (info.coloredCount >= 3 && !lampComboCelebrated) {
        lampComboCelebrated = true;
        audio.playOrbitalChime();
        hud?.showToast(`叮——已点亮 ${info.coloredCount} 盏霓虹魔灯，小镇进入奇幻圣诞夜！`);
      } else {
        hud?.showToast(`叮——街灯切换为「${info.modeName}」魔法光晕`);
      }
    },
    onBakeryTreat: () => {
      audio.playGiftUnwrap();
      const picked = pickNextNoRepeat(BAKERY_TREATS, lastBakeryTreatIdx);
      lastBakeryTreatIdx = picked.idx;
      showSurprisePrize(picked.item);
    },
    onTrainInteract: (spawnedShard) => {
      audio.playTrainWhistle();
      hud?.showToast(
        spawnedShard
          ? '呜呜——高空圣诞列车全速冲刺，飘落一颗星愿碎片到广场！'
          : '呜呜——高空圣诞列车鸣笛加速，洒下一路红金星火！'
      );
    },
    onStarClick: () => {
      audio.playStarFinale();
      hud?.showToast('奇境之星已点亮，金色烟火与星瀑倾泻而下');
    },
    onOverviewReset: () => {
      hud?.showToast('已平滑复位至微缩沙盘全景视角');
    },
    isGameplayInputBlocked: () => hud?.isBlockingGameplay() ?? false,
    getAudioEnergy: () => {
      const energy = audio.getEnergy();
      hud?.updateAudioBars(energy.bars, audio.getStatus().isPlaying);
      return energy;
    },
    getPointerWind: () => cursorTrail.getPointerState(),
  });

  savedWishes.forEach((w) => scene.attachWishInstant(w));
  if (sharedWish) {
    scene.attachWishInstant(sharedWish);
  }

  hud = new HudController(hudRoot, audio, currentMood, scene.getQuestProgress(), {
    onMoodChange: (id) => {
      currentMood = id;
      scene.setMood(id);
      if (trailMode === 'theme') {
        cursorTrail.setColorMode('theme', TOWN_MOODS[id].trailSyncColors);
      }
      hud?.showToast(`已切换夜色氛围：${TOWN_MOODS[id].name}`);
    },
    onTrailModeToggle: (): TrailColorMode => {
      trailMode = trailMode === 'azure' ? 'theme' : 'azure';
      cursorTrail.setColorMode(trailMode, TOWN_MOODS[currentMood].trailSyncColors);
      return trailMode;
    },
    onMagicFloatToggle: (): boolean => {
      const active = scene.toggleMagicFloat();
      audio.playMagicFloatToggle(active);
      hud?.showToast(
        active
          ? '奇境失重已开启 · 小镇礼盒、彩蛋、居民与星雪全部浮空！'
          : '奇境重力已恢复 · 所有物件轻轻落回雪地'
      );
      return active;
    },
    onAutoRotateToggle: (): boolean => {
      const active = scene.toggleAutoRotate();
      hud?.showToast(active ? '微缩沙盘已开启缓慢自动旋转' : '微缩沙盘已暂停自动旋转');
      return active;
    },
    onResetOverview: () => {
      scene.resetOverview();
      hud?.showToast('已平滑复位至微缩沙盘全景视角');
    },
    onCapturePostcard: () => {
      triggerPostcardDownload('圣诞奇境明信片已生成下载');
    },
    onShareTown: () => {
      const url = new URL(window.location.href);
      url.searchParams.set('mood', currentMood);
      url.searchParams.delete('theme');
      if (latestHighlightWish) {
        url.searchParams.set('wish', latestHighlightWish.text);
        url.searchParams.set('from', latestHighlightWish.author);
      }
      const shareStr = url.toString();
      if (navigator.clipboard?.writeText) {
        void navigator.clipboard
          .writeText(shareStr)
          .then(() => hud?.showToast('小镇分享链接已复制到剪贴板'))
          .catch(() => hud?.showToast('请复制浏览器地址栏链接进行分享'));
      } else {
        hud?.showToast('请复制浏览器地址栏链接进行分享');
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
      hud?.showWishCeremonyBanner(newWish);
      scene.launchWishOrnament(newWish, () => {
        hud?.showToast('心愿已流光点亮，化作星饰悬于奇境圣诞树枝头');
      });
    },
    onFocusShardHint: (shardId) => {
      const preset = SHARD_FOCUS_PRESETS[shardId];
      if (preset) {
        scene.focusPreset(preset);
      }
    },
  });

  if (sharedWish) {
    window.setTimeout(() => {
      hud?.showWishCard(sharedWish);
    }, 1500);
  }
}

bootstrap();
