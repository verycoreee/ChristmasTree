export type ThemeId =
  | 'champagne-obsidian'
  | 'kimi-sapphire'
  | 'silver-frost'
  | 'rose-quartz';

export type OrnamentStyle = 'bauble' | 'crystal' | 'star';

export interface WishItem {
  id: string;
  text: string;
  author: string;
  color: string;
  style: OrnamentStyle;
  createdAt: number;
  isStarter?: boolean;
}

export interface ThemeConfig {
  id: ThemeId;
  name: string;
  enName: string;
  swatchColor: string;
  swatchRing: string;
  bgZenith: string;
  bgHorizon: string;
  auraColor: string;
  particlePrimary: string;
  particleSecondary: string;
  particleAccent: string;
  ribbonColor: string;
  orbMetalColor: string;
  orbEmissiveColor: string;
  starColor: string;
  floorRippleColor: string;
  trailSyncColors: string[];
}

export const THEMES: Record<ThemeId, ThemeConfig> = {
  'champagne-obsidian': {
    id: 'champagne-obsidian',
    name: '流金夜幕',
    enName: 'Champagne Obsidian',
    swatchColor: '#dfad66',
    swatchRing: 'rgba(223, 173, 102, 0.55)',
    bgZenith: '#020307',
    bgHorizon: '#060a14',
    auraColor: '#233b66',
    particlePrimary: '#fff8ea',
    particleSecondary: '#dfad66',
    particleAccent: '#6bb3ff',
    ribbonColor: '#f3d49b',
    orbMetalColor: '#e9c88c',
    orbEmissiveColor: '#b9833a',
    starColor: '#fff5dd',
    floorRippleColor: '#c99b56',
    trailSyncColors: ['#f3d49b', '#dfad66', '#6bb3ff'],
  },
  'kimi-sapphire': {
    id: 'kimi-sapphire',
    name: '极光深蓝',
    enName: 'Kimi Sapphire',
    swatchColor: '#3b82f6',
    swatchRing: 'rgba(59, 130, 246, 0.55)',
    bgZenith: '#02040a',
    bgHorizon: '#050c1a',
    auraColor: '#1a4188',
    particlePrimary: '#f0f8ff',
    particleSecondary: '#2f7dff',
    particleAccent: '#67d4ff',
    ribbonColor: '#8cd3ff',
    orbMetalColor: '#a8d5ff',
    orbEmissiveColor: '#2563eb',
    starColor: '#e8f5ff',
    floorRippleColor: '#3b82f6',
    trailSyncColors: ['#67d4ff', '#2f7dff', '#f0f8ff'],
  },
  'silver-frost': {
    id: 'silver-frost',
    name: '冷银初雪',
    enName: 'Silver Frost',
    swatchColor: '#d4dfed',
    swatchRing: 'rgba(212, 223, 237, 0.55)',
    bgZenith: '#030407',
    bgHorizon: '#080b12',
    auraColor: '#28334a',
    particlePrimary: '#f4f7fb',
    particleSecondary: '#b8c7dc',
    particleAccent: '#a5b4fc',
    ribbonColor: '#e2eaf5',
    orbMetalColor: '#dde6f2',
    orbEmissiveColor: '#6d7f9c',
    starColor: '#ffffff',
    floorRippleColor: '#9fb2cc',
    trailSyncColors: ['#f4f7fb', '#b8c7dc', '#a5b4fc'],
  },
  'rose-quartz': {
    id: 'rose-quartz',
    name: '暮光微醺',
    enName: 'Rose Quartz',
    swatchColor: '#e8a39c',
    swatchRing: 'rgba(232, 163, 156, 0.55)',
    bgZenith: '#060309',
    bgHorizon: '#100714',
    auraColor: '#4c2142',
    particlePrimary: '#fff0ea',
    particleSecondary: '#e8a39c',
    particleAccent: '#f4b8d0',
    ribbonColor: '#f6d2ca',
    orbMetalColor: '#f2c1b8',
    orbEmissiveColor: '#a45764',
    starColor: '#fff2ec',
    floorRippleColor: '#d48d8c',
    trailSyncColors: ['#fff0ea', '#e8a39c', '#f4b8d0'],
  },
};

export const THEME_ORDER: ThemeId[] = [
  'champagne-obsidian',
  'kimi-sapphire',
  'silver-frost',
  'rose-quartz',
];

export const LEGACY_THEME_MAP: Record<string, ThemeId> = {
  'nordic-gold': 'champagne-obsidian',
  'frozen-aurora': 'kimi-sapphire',
  'velvet-noel': 'rose-quartz',
  'candy-pastel': 'silver-frost',
};

export const WISH_COLOR_PRESETS = [
  { label: '流金', color: '#e6be78' },
  { label: '冰蓝', color: '#5cb8ff' },
  { label: '铂银', color: '#e8eef8' },
  { label: '玫瑰金', color: '#e6a09a' },
  { label: '星紫', color: '#b4a7ff' },
];

export const STARTER_WISHES: WishItem[] = [
  {
    id: 'starter-1',
    text: '愿这个冬夜的微光与风雪，都化作来年温柔的晴朗与重逢。',
    author: '冬夜守望者',
    color: '#e6be78',
    style: 'bauble',
    createdAt: 1,
    isStarter: true,
  },
  {
    id: 'starter-2',
    text: '平安顺遂，万事胜意。有人在灯火阑珊处一直牵挂着你。',
    author: '知雪',
    color: '#e6a09a',
    style: 'bauble',
    createdAt: 2,
    isStarter: true,
  },
  {
    id: 'starter-3',
    text: '耳机里循环着陈奕迅的《圣诞结》，屏幕前的你也要早点休息。',
    author: '夜行旅人',
    color: '#5cb8ff',
    style: 'crystal',
    createdAt: 3,
    isStarter: true,
  },
  {
    id: 'starter-4',
    text: '愿所爱之人岁岁常欢愉，所有奔赴都有回响。',
    author: '北极星',
    color: '#e8eef8',
    style: 'star',
    createdAt: 4,
    isStarter: true,
  },
  {
    id: 'starter-5',
    text: '把今年的遗憾留在十二月，明年一起奔赴更辽阔的星海。',
    author: '林间客',
    color: '#b4a7ff',
    style: 'crystal',
    createdAt: 5,
    isStarter: true,
  },
  {
    id: 'starter-6',
    text: 'Merry Christmas. May quiet light and warmth find you tonight.',
    author: 'Noël',
    color: '#e6be78',
    style: 'star',
    createdAt: 6,
    isStarter: true,
  },
];
