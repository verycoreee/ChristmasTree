import { TownMoodId, WishItem } from '../types/gameContracts';

export interface TownMoodConfig {
  id: TownMoodId;
  name: string;
  enName: string;
  swatchColor: string;
  swatchRing: string;
  skyZenith: string;
  skyMid: string;
  skyHorizon: string;
  fogColor: string;
  moonLightColor: string;
  hemiSky: string;
  hemiGround: string;
  warmLampColor: string;
  trailSyncColors: string[];
}

export const TOWN_MOODS: Record<TownMoodId, TownMoodConfig> = {
  'toybox-twilight': {
    id: 'toybox-twilight',
    name: '织梦暖夜',
    enName: 'Toybox Twilight',
    swatchColor: '#f6c86e',
    swatchRing: 'rgba(246, 200, 110, 0.55)',
    skyZenith: '#081028',
    skyMid: '#122148',
    skyHorizon: '#233564',
    fogColor: '#121f42',
    moonLightColor: '#d9e8ff',
    hemiSky: '#a4c0f8',
    hemiGround: '#2f294a',
    warmLampColor: '#ffbe63',
    trailSyncColors: ['#ffe299', '#f5b04a', '#74c8ff'],
  },
  'aurora-frost': {
    id: 'aurora-frost',
    name: '极光初雪',
    enName: 'Aurora Frost',
    swatchColor: '#56d1ff',
    swatchRing: 'rgba(86, 209, 255, 0.55)',
    skyZenith: '#040d21',
    skyMid: '#0b2345',
    skyHorizon: '#183d68',
    fogColor: '#0c2242',
    moonLightColor: '#d4f2ff',
    hemiSky: '#8fd8ff',
    hemiGround: '#1a2f4a',
    warmLampColor: '#ffd485',
    trailSyncColors: ['#7dd3fc', '#38bdf8', '#e0f7ff'],
  },
  'cozy-hearth': {
    id: 'cozy-hearth',
    name: '平安壁炉',
    enName: 'Cozy Hearth',
    swatchColor: '#ea6c72',
    swatchRing: 'rgba(234, 108, 114, 0.55)',
    skyZenith: '#140b22',
    skyMid: '#2a163c',
    skyHorizon: '#48244f',
    fogColor: '#261436',
    moonLightColor: '#ffe4d4',
    hemiSky: '#e8b6cf',
    hemiGround: '#3e2336',
    warmLampColor: '#ffb156',
    trailSyncColors: ['#ffca85', '#f07167', '#fff2df'],
  },
};

export const MOOD_ORDER: TownMoodId[] = [
  'toybox-twilight',
  'aurora-frost',
  'cozy-hearth',
];

export const LEGACY_MOOD_MAP: Record<string, TownMoodId> = {
  'nordic-gold': 'toybox-twilight',
  'champagne-obsidian': 'toybox-twilight',
  'ghibli-twilight': 'toybox-twilight',
  'frozen-aurora': 'aurora-frost',
  'kimi-sapphire': 'aurora-frost',
  'starlight-indigo': 'aurora-frost',
  'velvet-noel': 'cozy-hearth',
  'rose-quartz': 'cozy-hearth',
  'warm-eve': 'cozy-hearth',
};

export const WISH_COLOR_PRESETS = [
  { label: '暖金', color: '#f6c86e' },
  { label: '圣诞红', color: '#dc3b4a' },
  { label: '星辰蓝', color: '#4fc3ff' },
  { label: '奶油银', color: '#f7f2e8' },
  { label: '玫瑰粉', color: '#f28eb6' },
];

export const STARTER_WISHES: WishItem[] = [
  {
    id: 'starter-1',
    text: '愿这个冬夜的微光与初雪，都化作来年温柔的晴朗与重逢。',
    author: '猫头鹰镇长',
    color: '#f6c86e',
    style: 'bauble',
    createdAt: 1,
    isStarter: true,
  },
  {
    id: 'starter-2',
    text: '坐上绕岛行驶的金色小火车，把今年所有的烦恼统统甩在身后！',
    author: '露台小兔',
    color: '#dc3b4a',
    style: 'bauble',
    createdAt: 2,
    isStarter: true,
  },
  {
    id: 'starter-3',
    text: '耳机里循环着陈奕迅的《圣诞结》，愿屏幕前的你今夜也被温柔以待。',
    author: '冬夜小旅人',
    color: '#4fc3ff',
    style: 'crystal',
    createdAt: 3,
    isStarter: true,
  },
  {
    id: 'starter-4',
    text: '平安顺遂，万事胜意，愿你在新的一年里每天都有拆礼物般的惊喜。',
    author: '礼盒熊先生',
    color: '#f7f2e8',
    style: 'star',
    createdAt: 4,
    isStarter: true,
  },
  {
    id: 'starter-5',
    text: 'Merry Christmas! May this miniature world bring a little magic to your winter.',
    author: 'Noël',
    color: '#f28eb6',
    style: 'star',
    createdAt: 5,
    isStarter: true,
  },
];
