export type SurpriseIconKey =
  | 'sock'
  | 'note'
  | 'apple'
  | 'candy'
  | 'mug'
  | 'bell'
  | 'ticket'
  | 'badge'
  | 'compass'
  | 'star';

export interface SurprisePrize {
  id: string;
  category: string;
  title: string;
  description: string;
  accentColor: string;
  icon: SurpriseIconKey;
  actionLabel?: string;
  actionKind?: 'summon-train' | 'draw-again' | 'open-wish' | 'save-postcard';
}

export const BAUBLE_MYSTERY_PRIZES: SurprisePrize[] = [
  {
    id: 'santa-sock',
    category: '圣诞限定盲盒',
    title: '圣诞老人的红毛线袜',
    description:
      '袜筒里鼓鼓囊囊的：半块肉桂姜饼、一颗薄荷拐杖糖，还有一张折得歪歪扭扭的小纸条——「今年辛苦啦，明年一定发财！」',
    accentColor: '#e04f5f',
    icon: 'sock',
    actionLabel: '再拍一次抽新礼物',
    actionKind: 'draw-again',
  },
  {
    id: 'owl-note',
    category: '暖冬小纸条',
    title: '猫头鹰镇长的手写便签',
    description:
      '「今日宜：把陈奕迅的《圣诞结》听完、喝一杯滚烫的热可可、并且原谅今年所有不完美的小插曲。」',
    accentColor: '#f6c86e',
    icon: 'note',
    actionLabel: '再拍一次抽新礼物',
    actionKind: 'draw-again',
  },
  {
    id: 'frost-candy',
    category: '奇境糖果',
    title: '荧光蓝星霜魔法糖',
    description:
      '一颗晶莹剔透的冰蓝硬糖，含在嘴里连呼出的白气都会变成视频同款电光蓝星尘泡泡！',
    accentColor: '#56d1ff',
    icon: 'candy',
    actionLabel: '再拍一次抽新礼物',
    actionKind: 'draw-again',
  },
  {
    id: 'snowman-badge',
    category: '潮玩盲盒徽章',
    title: '永不融化的雪人小徽章',
    description:
      '戴着胡萝卜鼻子和歪斜小红帽的隐藏款徽章，别在冬夜小旅人的斗篷上回头率 100%！',
    accentColor: '#90d5ff',
    icon: 'badge',
    actionLabel: '再拍一次抽新礼物',
    actionKind: 'draw-again',
  },
  {
    id: 'cocoa-coupon',
    category: '小镇特权券',
    title: '烘焙屋热可可终身续杯券',
    description:
      '猫头鹰镇长亲笔按了爪印！凭此券可随时在西北烘焙屋免费加三倍棉花糖与双倍肉桂粉。',
    accentColor: '#f3a659',
    icon: 'mug',
    actionLabel: '再拍一次抽新礼物',
    actionKind: 'draw-again',
  },
  {
    id: 'lost-compass',
    category: '奇境小道具',
    title: '圣诞老人的「反方向」指南针',
    description:
      '指针永远不指北方，而是顽固地指向离你最近的一杯热奶茶、一场好梦和下一份好运。',
    accentColor: '#e9c372',
    icon: 'compass',
    actionLabel: '再拍一次抽新礼物',
    actionKind: 'draw-again',
  },
  {
    id: 'train-vip-ticket',
    category: '稀有车票',
    title: '金色圣诞列车 · 头等座车票',
    description:
      '检票员小兔特批编号 NO.1225！拿着这张烫金车票，挥挥手就能让高空红金蒸汽列车鸣笛全速冲刺、洒下一路金星！',
    accentColor: '#f6c86e',
    icon: 'ticket',
    actionLabel: '吹响金笛让列车加速',
    actionKind: 'summon-train',
  },
  {
    id: 'origami-star',
    category: '秘密折纸',
    title: '会发光的圣诞折纸星星',
    description:
      '展开金箔折纸，里面用极小的字写着：「别急，你心里惦记的那个愿望已经在驯鹿派送途中啦！」',
    accentColor: '#f497c0',
    icon: 'star',
    actionLabel: '去圣诞树下许愿',
    actionKind: 'open-wish',
  },
];

export const APPLE_CRUNCH_PRIZES: SurprisePrize[] = [
  {
    id: 'apple-classic',
    category: '平安夜吃平安果',
    title: '脆甜多汁的红富士平安果',
    description:
      '咔嚓、咔嚓！一口下去果香四溢——【平安喜乐 +100%】，今年冬天手脚暖烘烘、百病不侵！',
    accentColor: '#e24655',
    icon: 'apple',
  },
  {
    id: 'apple-sweet',
    category: '平安夜吃平安果',
    title: '挂着初雪露珠的冰糖心平安果',
    description:
      '咔嚓咔嚓！清甜得像咬了一口冬夜的星光！露台小兔说吃完平安果去圣诞树下许愿会格外灵验哦。',
    accentColor: '#ea5c6a',
    icon: 'apple',
    actionLabel: '去圣诞树下许愿',
    actionKind: 'open-wish',
  },
  {
    id: 'apple-warm',
    category: '平安夜吃平安果',
    title: '带着肉桂甜香的红苹果',
    description:
      '咔嚓！居然吃出了烘焙屋飘来的暖暖肉桂香——获得隐藏祝福：「岁岁常欢愉，万事皆胜意！」',
    accentColor: '#f07167',
    icon: 'apple',
  },
  {
    id: 'apple-golden',
    category: 'SSR 隐藏果实',
    title: '传说中的「黄金平安果」',
    description:
      '咔嚓一声金光四溅！你摘到了整棵苹果树唯一一颗黄金平安果——圣诞老人宣布：你明年好运爆棚、所求皆如愿！',
    accentColor: '#f6c86e',
    icon: 'apple',
    actionLabel: '拍张明信片留念',
    actionKind: 'save-postcard',
  },
];

export const BELL_FORTUNES: SurprisePrize[] = [
  {
    id: 'fortune-great',
    category: '钟楼圣诞幸运签',
    title: '上上签 · 奇境鸿运',
    description:
      '铛——金色钟声震落满天星雪！今日好运指数 99%，非常适合在中心圣诞树下许一个大胆一点的心愿。',
    accentColor: '#f6c86e',
    icon: 'bell',
    actionLabel: '去圣诞树下许愿',
    actionKind: 'open-wish',
  },
  {
    id: 'fortune-warm',
    category: '钟楼圣诞幸运签',
    title: '大吉签 · 温柔重逢',
    description:
      '铛——悠扬的圣诞钟声飘过雪夜：所有真诚的思念都会有回响，记得给想念的人发一句「Merry Christmas」。',
    accentColor: '#ffd480',
    icon: 'bell',
  },
  {
    id: 'fortune-spark',
    category: '钟楼圣诞幸运签',
    title: '星芒签 · 灵感迸发',
    description:
      '铛——今日幸运色是「荧光星蓝」，幸运食物是树旁刚摘的红平安果，愿你灵感源源不断！',
    accentColor: '#67d4ff',
    icon: 'bell',
  },
];

export const BAKERY_TREATS: SurprisePrize[] = [
  {
    id: 'treat-gingerbread',
    category: '猫头鹰烘焙屋刚出炉',
    title: '戴领结的微笑姜饼人',
    description:
      '屋顶烟囱冒出香喷喷的白烟！刚烤好的姜饼人脆甜暖胃，猫头鹰镇长还偷偷多刷了一层蜂蜜糖霜。',
    accentColor: '#f3a659',
    icon: 'mug',
  },
  {
    id: 'treat-cocoa',
    category: '猫头鹰烘焙屋刚出炉',
    title: '三倍棉花糖暖冬热可可',
    description:
      '捧在手里瞬间驱散了所有冬夜寒意！棉花糖在杯口慢慢融化，就像雪花落在暖黄路灯下。',
    accentColor: '#e89b63',
    icon: 'mug',
  },
  {
    id: 'treat-pie',
    category: '猫头鹰烘焙屋刚出炉',
    title: '热乎乎的平安果肉桂派',
    description:
      '用小镇苹果树现摘的平安果烤成！外皮酥脆掉渣，每一口都是圣诞夜最治愈的香气。',
    accentColor: '#f6c86e',
    icon: 'apple',
  },
];
