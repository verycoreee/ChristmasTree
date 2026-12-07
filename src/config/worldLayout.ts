import {
  BoxObstacle,
  CameraFocusTarget,
  CircleObstacle,
  NpcDefinition,
  ShardDefinition,
} from '../types/gameContracts';

/**
 * Single Source of Truth for all Christmas Town world coordinates,
 * collision bounds, elevated railway spline waypoints, NPCs, and Starlight Shards.
 * All parallel world/gameplay modules MUST reference these constants to guarantee zero clipping.
 */
export const ISLAND_RADIUS = 16.5;
export const WALKABLE_MAX_RADIUS = 12.6;
export const PLAZA_INNER_RADIUS = 2.85;
export const PLAZA_OUTER_RADIUS = 7.8;

export const HERO_SPAWN: [number, number, number] = [0, 0, 5.6];

export const LANDMARKS = {
  wonderTree: { x: 0, y: 0, z: 0, radius: 2.65, height: 8.8 },
  owlBakery: { x: -5.0, y: 0, z: -5.0, rotY: 0.68 },
  bunnyTerrace: { x: -7.8, y: 0, z: 0.8, rotY: 1.48 },
  bellTurret: { x: 5.2, y: 0, z: -5.1, rotY: -0.62 },
  giftShop: { x: 7.2, y: 0, z: -1.9, rotY: -1.12 },
  orbitalGroveSW: { x: -6.2, y: 0, z: 6.2 },
  orbitalGroveSE: { x: 6.2, y: 0, z: 6.0 },
  giantBaubleSW: { x: -4.8, y: 0.72, z: 7.0, radius: 0.75 },
  giantBaubleSE: { x: 5.0, y: 0.72, z: 6.8, radius: 0.75 },
  appleTree: { x: -3.85, y: 0, z: 4.35, radius: 0.9 },
  trainPortal: { x: -7.8, y: 2.85, z: 0.8 },
} as const;

/**
 * Elevated brass-gold railway viaduct loop (closed CatmullRomCurve3).
 * Passes smoothly through the West Treehouse Portal (-7.8, 2.85, 0.8) and wraps
 * cleanly outside all cottage roofs and inside the perimeter pine forest (R ~ 9.2..10.4),
 * with headroom >= 2.65m everywhere so the player hero walks cleanly underneath!
 */
export const TRAIN_TRACK_WAYPOINTS: [number, number, number][] = [
  [-7.8, 2.85, 0.8],   // West Treehouse Portal exit
  [-7.6, 2.75, 5.4],   // SW curve above orbital grove
  [-3.8, 2.7, 9.2],    // South-West viaduct arch
  [0.0, 2.7, 10.0],    // Front South showcase span
  [4.2, 2.72, 9.1],    // South-East viaduct arch
  [8.4, 2.82, 5.2],    // East curve near SE grove
  [9.8, 2.95, 0.2],    // Far East span behind gift shop
  [8.5, 3.05, -5.2],   // NE curve behind bell turret
  [4.2, 3.08, -9.0],   // North-East viaduct
  [-0.6, 3.05, -9.7],  // Far North behind giant tree
  [-5.6, 2.98, -8.4],  // NW behind owl bakery
  [-8.8, 2.9, -4.4],   // Approaching West Treehouse Portal
];

export const STREET_LAMP_POSITIONS: [number, number, number][] = [
  [-2.6, 0, 5.6],
  [2.6, 0, 5.6],
  [-5.6, 0, -0.8],
  [5.4, 0, -1.2],
  [-2.6, 0, -5.8],
  [2.6, 0, -5.8],
];

export const CIRCLE_OBSTACLES: CircleObstacle[] = [
  { id: 'wonder-tree-base', x: 0, z: 0, radius: 2.75 },
  { id: 'bell-turret', x: 5.2, z: -5.1, radius: 1.65 },
  { id: 'giant-bauble-sw', x: -4.8, z: 7.0, radius: 0.95 },
  { id: 'giant-bauble-se', x: 5.0, z: 6.8, radius: 0.95 },
  { id: 'orbital-tree-sw', x: -6.2, z: 6.2, radius: 0.75 },
  { id: 'orbital-tree-se', x: 6.2, z: 6.0, radius: 0.75 },
  { id: 'apple-tree', x: -3.85, z: 4.35, radius: 0.95 },
];

export const BOX_OBSTACLES: BoxObstacle[] = [
  { id: 'owl-bakery', x: -5.0, z: -5.0, halfW: 2.05, halfD: 1.75, rotY: 0.68 },
  { id: 'bunny-terrace', x: -7.8, z: 0.8, halfW: 1.9, halfD: 2.05, rotY: 1.48 },
  { id: 'gift-shop', x: 7.2, z: -1.9, halfW: 1.55, halfD: 1.45, rotY: -1.12 },
];

export const NPC_DEFINITIONS: NpcDefinition[] = [
  {
    id: 'owl',
    name: '猫头鹰镇长',
    role: 'OWL MAYOR',
    accentColor: '#f5be5b',
    position: [-5.0, 3.62, -5.0],
    rotationY: 0.68,
    interactAnchor: [-3.4, 0, -3.4],
    interactRadius: 2.8,
    shardId: 'shard-owl',
    greetingFirst:
      '咕咕！欢迎来到奇境圣诞小镇！屋顶烤炉刚出炉了姜饼，这颗「暖灯星愿碎片」送给你，去帮我们点亮整座小镇吧！',
    greetingAfter:
      '咕咕～听说敲响东北角的铜钟、点击高空小火车鸣笛，还能发现更多藏起来的星愿碎片哦！',
  },
  {
    id: 'bunny',
    name: '露台眨眼小兔',
    role: 'BUNNY TERRACE',
    accentColor: '#f48fb1',
    position: [-6.15, 2.28, 0.95],
    rotationY: 1.48,
    interactAnchor: [-5.1, 0, 1.0],
    interactRadius: 2.7,
    shardId: 'shard-bunny',
    greetingFirst:
      '呀，你找到我啦！刚从树屋拱门驶出的金色小火车掉下了一颗亮晶晶的「露台星愿碎片」，快接住！',
    greetingAfter:
      '在失重的微缩沙盘里看着红金小火车绕岛飞驰，是我每天最喜欢的时刻呢～快点一下小火车听它鸣笛吧！',
  },
  {
    id: 'bear',
    name: '礼盒熊先生',
    role: 'GIFT KEEPER',
    accentColor: '#e25b65',
    position: [5.7, 0.0, -2.5],
    rotationY: -1.15,
    interactAnchor: [4.5, 0, -2.0],
    interactRadius: 2.5,
    shardId: 'shard-bear',
    greetingFirst:
      '圣诞快乐，小旅人！我在礼盒堆里藏了一颗最闪亮的「礼盒星愿碎片」，祝你拆开一整年的好心情！',
    greetingAfter:
      '旁边高高的钟楼塔顶挂着一口金色大钟，点一下钟楼就能敲响圣诞钟声、顺便抽一支幸运签哦！',
  },
  {
    id: 'squirrel',
    name: '星环小松鼠',
    role: 'GROVE SCOUT',
    accentColor: '#f39c4f',
    position: [5.4, 0.0, 4.9],
    rotationY: -2.4,
    interactAnchor: [4.4, 0, 4.2],
    interactRadius: 2.4,
    shardId: 'shard-bauble',
    greetingFirst:
      '吱吱！高架桥边那颗巨型雪花红球里藏着秘密——我帮你弹出了这颗「雪球星愿碎片」，快收好！',
    greetingAfter:
      '吱吱～你也可以直接拍打漂浮的巨型红球和树下礼盒，里面藏着好多意想不到的圣诞盲盒哦！',
  },
];

export const SHARD_DEFINITIONS: ShardDefinition[] = [
  {
    id: 'shard-plaza',
    title: '初雪广场碎片',
    hint: '就在红白棋盘广场南侧，直接点击闪亮晶体即可收集',
    position: [1.6, 0.78, 5.1],
    initiallySpawned: true,
  },
  {
    id: 'shard-owl',
    title: '暖灯烘焙碎片',
    hint: '点击西北方烘焙屋顶的猫头鹰镇长获得',
    position: [-3.4, 0.85, -3.2],
    initiallySpawned: false,
  },
  {
    id: 'shard-bunny',
    title: '露台星光碎片',
    hint: '点击西侧拱门露台上的眨眼小兔打招呼获得',
    position: [-5.0, 0.85, 1.3],
    initiallySpawned: false,
  },
  {
    id: 'shard-bell',
    title: '钟楼回响碎片',
    hint: '点击东北方尖顶钟楼，敲响金色大钟掉落',
    position: [3.8, 0.85, -3.8],
    initiallySpawned: false,
  },
  {
    id: 'shard-bear',
    title: '圣诞礼盒碎片',
    hint: '点击礼盒铺前的圣诞帽熊先生获得',
    position: [4.3, 0.85, -1.7],
    initiallySpawned: false,
  },
  {
    id: 'shard-bauble',
    title: '巨型雪球碎片',
    hint: '点击东南角小松鼠或拍打漂浮巨型雪花红球获得',
    position: [4.0, 0.85, 5.5],
    initiallySpawned: false,
  },
  {
    id: 'shard-train',
    title: '金色列车碎片',
    hint: '点击绕岛行驶的高空圣诞小火车鸣笛掉落',
    position: [-1.8, 0.85, 6.2],
    initiallySpawned: false,
  },
];

export const CAMERA_PRESETS: Record<string, CameraFocusTarget> = {
  dioramaDefault: {
    position: [-1.3, 7.2, 18.8],
    target: [0.0, 3.8, 0.0],
  },
  dioramaMobile: {
    position: [-1.2, 8.2, 22.8],
    target: [0.0, 3.6, 0.0],
  },
  wonderTree: {
    position: [-1.0, 7.0, 17.8],
    target: [0.0, 4.15, 0.0],
  },
  owlBakery: {
    position: [-1.2, 4.6, 0.5],
    target: [-5.0, 2.8, -5.0],
  },
  bunnyTerrace: {
    position: [-1.6, 4.2, 5.2],
    target: [-7.2, 2.4, 0.8],
  },
  bellTurret: {
    position: [1.4, 4.8, 1.4],
    target: [5.4, 3.0, -4.6],
  },
};
