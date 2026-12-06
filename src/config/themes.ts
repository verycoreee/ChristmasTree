export type ThemeId = 'nordic-gold' | 'frozen-aurora' | 'velvet-noel' | 'candy-pastel';

export type LightPatternId = 'breathing' | 'spiral' | 'aurora' | 'sparkle';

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
  swatchGlow: string;
  skyZenith: string;
  skyMid: string;
  skyHorizon: string;
  fogColor: string;
  auroraPrimary: string;
  auroraSecondary: string;
  auroraAccent: string;
  foliageBase: string;
  foliageTip: string;
  foliageFrost: string;
  fairyColors: string[];
  ornamentPalette: string[];
  starColor: string;
  starGlow: string;
  tinselColor: string;
  coreGlowColor: string;
}

export const LIGHT_PATTERNS: { id: LightPatternId; label: string }[] = [
  { id: 'breathing', label: '星光呼吸' },
  { id: 'spiral', label: '螺旋流光' },
  { id: 'aurora', label: '极光波纹' },
  { id: 'sparkle', label: '雪夜欢舞' },
];

export const THEMES: Record<ThemeId, ThemeConfig> = {
  'nordic-gold': {
    id: 'nordic-gold',
    name: '暖金童话',
    enName: 'Nordic Gold',
    swatchColor: '#f6c86e',
    swatchGlow: 'rgba(246, 200, 110, 0.55)',
    skyZenith: '#040814',
    skyMid: '#0b1830',
    skyHorizon: '#172848',
    fogColor: '#0c1932',
    auroraPrimary: '#24c4a2',
    auroraSecondary: '#58b4ff',
    auroraAccent: '#f5be63',
    foliageBase: '#0a291f',
    foliageTip: '#1f6448',
    foliageFrost: '#dceefb',
    fairyColors: ['#ffda7b', '#fff4d4', '#ff9e4a', '#ffd166'],
    ornamentPalette: ['#c92a3d', '#f1c263', '#275dad', '#f5ede0', '#9f2035', '#e49d46'],
    starColor: '#ffe394',
    starGlow: '#ffb74d',
    tinselColor: '#e8c477',
    coreGlowColor: '#ffb75c',
  },
  'frozen-aurora': {
    id: 'frozen-aurora',
    name: '极光冰蓝',
    enName: 'Frozen Aurora',
    swatchColor: '#56d1ff',
    swatchGlow: 'rgba(86, 209, 255, 0.55)',
    skyZenith: '#020917',
    skyMid: '#071b36',
    skyHorizon: '#103159',
    fogColor: '#091f3d',
    auroraPrimary: '#22f2c8',
    auroraSecondary: '#3b82f6',
    auroraAccent: '#a5f3fc',
    foliageBase: '#0b2530',
    foliageTip: '#1f5e6e',
    foliageFrost: '#ebf8ff',
    fairyColors: ['#7dd3fc', '#e0f7ff', '#34f5c5', '#93c5fd'],
    ornamentPalette: ['#2563eb', '#e2f1ff', '#7dd3fc', '#c7d2fe', '#0ea5e9', '#f8fafc'],
    starColor: '#dff7ff',
    starGlow: '#67e8f9',
    tinselColor: '#cbe6f7',
    coreGlowColor: '#5cc8ff',
  },
  'velvet-noel': {
    id: 'velvet-noel',
    name: '绯红壁炉',
    enName: 'Velvet Noel',
    swatchColor: '#e04f5f',
    swatchGlow: 'rgba(224, 79, 95, 0.55)',
    skyZenith: '#0a050d',
    skyMid: '#1b0d1f',
    skyHorizon: '#2f1529',
    fogColor: '#1b0d1e',
    auroraPrimary: '#f97316',
    auroraSecondary: '#e11d48',
    auroraAccent: '#fbbf24',
    foliageBase: '#11251b',
    foliageTip: '#24523b',
    foliageFrost: '#f8e6e0',
    fairyColors: ['#ffba5a', '#ff6b6b', '#ffe8c2', '#f59e0b'],
    ornamentPalette: ['#b91c1c', '#e6b85c', '#f3e5d8', '#7f1d1d', '#fb923c', '#d97706'],
    starColor: '#ffe082',
    starGlow: '#ff8a50',
    tinselColor: '#dfb165',
    coreGlowColor: '#ff7f4d',
  },
  'candy-pastel': {
    id: 'candy-pastel',
    name: '梦幻星糖',
    enName: 'Candy Pastel',
    swatchColor: '#f2a7d8',
    swatchGlow: 'rgba(242, 167, 216, 0.55)',
    skyZenith: '#0b0820',
    skyMid: '#18143b',
    skyHorizon: '#2a2257',
    fogColor: '#18143a',
    auroraPrimary: '#f472b6',
    auroraSecondary: '#818cf8',
    auroraAccent: '#6ee7b7',
    foliageBase: '#132a36',
    foliageTip: '#2a5f6f',
    foliageFrost: '#fce7f3',
    fairyColors: ['#f9a8d4', '#fde68a', '#a5f3fc', '#ddd6fe'],
    ornamentPalette: ['#f472b6', '#c084fc', '#6ee7b7', '#fde047', '#fbcfe8', '#93c5fd'],
    starColor: '#fff0d6',
    starGlow: '#f9a8d4',
    tinselColor: '#f3d5eb',
    coreGlowColor: '#f48fb1',
  },
};

export const THEME_ORDER: ThemeId[] = [
  'nordic-gold',
  'frozen-aurora',
  'velvet-noel',
  'candy-pastel',
];

export const WISH_COLOR_PRESETS = [
  { label: '流金', color: '#f6c86e' },
  { label: '绯红', color: '#dc3545' },
  { label: '极光蓝', color: '#38bdf8' },
  { label: '初雪银', color: '#eef6ff' },
  { label: '蔷薇粉', color: '#f472b6' },
];

export const STARTER_WISHES: WishItem[] = [
  {
    id: 'starter-1',
    text: '愿这个冬夜的风雪，都化作来年温柔的晴朗与重逢。',
    author: '冬夜守望者',
    color: '#f6c86e',
    style: 'bauble',
    createdAt: 1,
    isStarter: true,
  },
  {
    id: 'starter-2',
    text: '平安喜乐，万事胜意。有人在灯火阑珊处一直牵挂着你。',
    author: '小雪',
    color: '#dc3545',
    style: 'bauble',
    createdAt: 2,
    isStarter: true,
  },
  {
    id: 'starter-3',
    text: '耳机里循环着《圣诞结》，屏幕前的你也要记得早点休息呀。',
    author: 'Eason 歌迷',
    color: '#38bdf8',
    style: 'crystal',
    createdAt: 3,
    isStarter: true,
  },
  {
    id: 'starter-4',
    text: '愿所爱之人岁岁常欢愉，所有奔赴都有回响。',
    author: '北极星',
    color: '#eef6ff',
    style: 'star',
    createdAt: 4,
    isStarter: true,
  },
  {
    id: 'starter-5',
    text: '把今年所有的遗憾留在十二月，明年一起闪闪发光吧！',
    author: '林间麋鹿',
    color: '#f472b6',
    style: 'bauble',
    createdAt: 5,
    isStarter: true,
  },
  {
    id: 'starter-6',
    text: 'Merry Christmas! May warmth and starlight find you tonight.',
    author: 'Noël',
    color: '#f6c86e',
    style: 'star',
    createdAt: 6,
    isStarter: true,
  },
];

export const GIFT_BLESSINGS: string[] = [
  '拆开一份暖意：愿你今夜好梦，明日醒来窗外恰逢初雪。',
  '拆开一份幸运：把攒了一整年的温柔与惊喜，统统送给此刻的你！',
  '拆开一份勇气：新的一年，愿你所求皆如愿，所行皆坦途。',
  '拆开一份陪伴：即使冬夜微凉，总有一盏圣诞树灯火为你常亮。',
  '拆开一份星愿：Merry Christmas！记得给重要的人发去一句问候。',
  '拆开一份浪漫：愿你拥有听不腻的歌，和永远值得期待的明天。',
  '拆开一份欢喜：愿热可可常暖、毛衣常软，生活的角落处处有甜。',
  '拆开一份安康：愿家人平安顺遂，岁岁年年共赏冬日星光。',
  '拆开一份奇迹：抬头看看树顶的北极星，点击它还有惊喜烟花哦！',
];
