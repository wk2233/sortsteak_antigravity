import { generateSolvableLevel, generateEndlessLevel } from './generator.js';

/**
 * 25-Level Progression Campaign built around the user's exact 5-pillar gameplay spec:
 * - Lv 1–4:   Basic Pot-Bound Ropes & Arbitrary-Position Sub-Stack Dragging
 * - Lv 5–9:   Right-Side Sliding Pot Queue (new pot + hanging flowers slides in on each collect!)
 * - Lv 10–14: Gray '?' Mystery Flowers (reveals ONLY when becoming the last flower on its rope)
 * - Lv 15–19: Wooden Box Sealed Ropes (entire rope enclosed in crate; unlock by completing target pot color)
 * - Lv 20–25: Master Combined Stages (Sliding Queue + Gray Mystery + Wooden Boxes)
 * - Lv 26+:   Endless Solver-Verified Stages
 */

const HANDCRAFTED_LEVELS = {
  1: {
    levelNumber: 1,
    title: '初遇花架',
    mechanic: 'basic',
    tip: '最左侧是浅白空花盆（百搭中转），拖动任意位置的花把对应颜色花盆挂满 5 朵即可收走！',
    slots: [
      { potColor: null, items: [] },
      { potColor: 'red', items: ['red', 'red', 'red', 'yellow', 'yellow'] },
      { potColor: 'yellow', items: ['yellow', 'yellow', 'yellow', 'blue', 'blue'] },
      { potColor: 'blue', items: ['blue', 'blue', 'blue', 'red', 'red'] }
    ],
    potQueue: []
  },
  2: {
    levelNumber: 2,
    title: '中段连拖',
    mechanic: 'basic',
    tip: '试试直接拖动绳子「中间」的花！它会自动带着下面挂着的花一起移动到左侧空盆或同色花下方。',
    slots: [
      { potColor: null, items: [] },
      { potColor: 'red', items: ['red', 'blue', 'yellow', 'red', 'red'] },
      { potColor: 'yellow', items: ['yellow', 'yellow', 'red', 'blue', 'blue'] },
      { potColor: 'blue', items: ['blue', 'blue', 'yellow', 'yellow', 'red'] }
    ],
    potQueue: []
  },
  3: {
    levelNumber: 3,
    title: '四色花廊',
    mechanic: 'basic',
    tip: '四盆彩色花盆齐上阵！记住只有挂在“对应颜色花盆”下面满 5 朵才会自动收走哦。',
    slots: [
      { potColor: null, items: [] },
      { potColor: 'red', items: ['red', 'purple', 'yellow', 'red', 'blue'] },
      { potColor: 'yellow', items: ['yellow', 'yellow', 'blue', 'purple', 'red'] },
      { potColor: 'blue', items: ['blue', 'blue', 'red', 'yellow', 'purple'] },
      { potColor: 'purple', items: ['purple', 'purple', 'red', 'yellow', 'blue'] }
    ],
    potQueue: []
  },
  4: {
    levelNumber: 4,
    title: '空位巧挪',
    mechanic: 'basic',
    tip: '收齐一盆花后花盆和绳子会自动收走，其余花盆居中靠拢，善用左侧空盆逐盆突破！',
    slots: [
      { potColor: null, items: [] },
      { potColor: 'red', items: ['yellow', 'red', 'red', 'blue', 'purple'] },
      { potColor: 'yellow', items: ['blue', 'yellow', 'yellow', 'purple', 'red'] },
      { potColor: 'blue', items: ['purple', 'blue', 'blue', 'red', 'yellow'] },
      { potColor: 'purple', items: ['red', 'purple', 'purple', 'yellow', 'blue'] }
    ],
    potQueue: []
  },
  5: {
    levelNumber: 5,
    title: '新盆滑入',
    mechanic: 'queue',
    tip: '新机制「🪴右侧滑入」：每次挂满收走一个花盆后，右边会平滑滑进来新的花盆带着花！',
    slots: [
      { potColor: null, items: [] },
      { potColor: 'red', items: ['red', 'red', 'yellow', 'red', 'red'] },
      { potColor: 'yellow', items: ['yellow', 'yellow', 'blue', 'yellow', 'red'] },
      { potColor: 'blue', items: ['blue', 'blue', 'purple', 'blue', 'yellow'] }
    ],
    potQueue: [
      { potColor: 'purple', items: ['purple', 'purple', 'purple', 'purple', 'blue'] }
    ]
  }
};

// Verify Lv 5 flower counts:
// red: 4 + 1 + 0 + 0 = 5 ✓
// yellow: 1 + 3 + 1 + 0 = 5 ✓
// blue: 0 + 1 + 3 + 1 = 5 ✓
// purple: 0 + 0 + 1 + 4 = 5 ✓

const CAMPAIGN_SPECS = [
  // Lv 6–9: Right-Side Sliding Pot Queue
  {
    levelNumber: 6,
    title: '接连不断',
    mechanic: 'queue',
    tip: '右侧还有 2 盆新花待滑入，先优先完成容易集齐的花盆让新花入场！',
    initialPotColors: ['red', 'yellow', 'blue'],
    queuePotColors: ['purple', 'pink'],
    neutralRopes: 1
  },
  {
    levelNumber: 7,
    title: '五色花车',
    mechanic: 'queue',
    tip: '巧妙利用任意位置连带拖动，把挡在花盆上层的异色花一口气移到空绳！',
    initialPotColors: ['red', 'yellow', 'blue', 'purple'],
    queuePotColors: ['pink'],
    neutralRopes: 1
  },
  {
    levelNumber: 8,
    title: '连环滑入',
    mechanic: 'queue',
    tip: '右侧共有 2 盆花排队滑入，收走一盆就来一盆新花串！',
    initialPotColors: ['red', 'yellow', 'blue', 'purple'],
    queuePotColors: ['pink', 'orange'],
    neutralRopes: 1
  },
  {
    levelNumber: 9,
    title: '六色流转',
    mechanic: 'queue',
    tip: '右侧 3 盆接力滑入，保持空绳畅通是过关秘诀。',
    initialPotColors: ['red', 'yellow', 'blue'],
    queuePotColors: ['purple', 'pink', 'orange'],
    neutralRopes: 1
  },

  // Lv 10–14: Gray '?' Mystery Flowers
  {
    levelNumber: 10,
    title: '灰色问号花',
    mechanic: 'mystery',
    tip: '新机制「❓灰色问号花」：只有当它变成绳上最后一朵花时，问号才会消失并显示真色！',
    initialPotColors: ['red', 'yellow', 'blue', 'purple'],
    queuePotColors: [],
    neutralRopes: 1,
    mysteryCount: 4
  },
  {
    levelNumber: 11,
    title: '层层剥开',
    mechanic: 'mystery',
    tip: '把灰花下面的整串花一起拖走，立刻揭开上面灰花的真实颜色！',
    initialPotColors: ['red', 'yellow', 'blue', 'purple'],
    queuePotColors: [],
    neutralRopes: 1,
    mysteryCount: 6
  },
  {
    levelNumber: 12,
    title: '盲盒滑入',
    mechanic: 'mystery',
    tip: '灰色问号花遇上右侧滑入花盆，优先揭开未知花色避免走弯路！',
    initialPotColors: ['red', 'yellow', 'blue', 'purple'],
    queuePotColors: ['pink'],
    neutralRopes: 1,
    mysteryCount: 6
  },
  {
    levelNumber: 13,
    title: '深层迷雾',
    mechanic: 'mystery',
    tip: '多朵灰花叠加在绳子上段，逐层移开底端花朵让它们依次现形。',
    initialPotColors: ['red', 'yellow', 'blue', 'purple'],
    queuePotColors: ['pink', 'orange'],
    neutralRopes: 1,
    mysteryCount: 8
  },
  {
    levelNumber: 14,
    title: '雾里看花',
    mechanic: 'mystery',
    tip: '善用空绳作为中转，先集中完成一盆颜色即可盘活全局。',
    initialPotColors: ['red', 'yellow', 'blue', 'purple', 'pink'],
    queuePotColors: ['orange'],
    neutralRopes: 1,
    mysteryCount: 8
  },

  // Lv 15–19: Wooden Box Sealed Ropes
  {
    levelNumber: 15,
    title: '木盒初现',
    mechanic: 'woodbox',
    tip: '新机制「📦木盒子」：整根绳子被木盒封住！集齐一盆木盒上标示的颜色花盆即可解锁！',
    initialPotColors: ['red', 'yellow', 'blue', 'purple'],
    queuePotColors: [],
    neutralRopes: 1,
    boxLocks: ['red']
  },
  {
    levelNumber: 16,
    title: '黄花破盒',
    mechanic: 'woodbox',
    tip: '先集中把 5 朵黄花挂满黄色花盆，木盒就会立刻碎裂解封！',
    initialPotColors: ['red', 'yellow', 'blue', 'purple'],
    queuePotColors: ['pink'],
    neutralRopes: 1,
    boxLocks: ['yellow']
  },
  {
    levelNumber: 17,
    title: '木盒与灰花',
    mechanic: 'woodbox',
    tip: '木盒子 + 灰色问号花双机制联动，优先翻开底端找齐解锁木盒所需的花！',
    initialPotColors: ['red', 'yellow', 'blue', 'purple'],
    queuePotColors: ['pink'],
    neutralRopes: 1,
    mysteryCount: 5,
    boxLocks: ['blue']
  },
  {
    levelNumber: 18,
    title: '双重木盒',
    mechanic: 'woodbox',
    tip: '两根绳索被木盒子封住，按提示颜色逐个集齐花盆解锁！',
    initialPotColors: ['red', 'yellow', 'blue', 'purple', 'pink'],
    queuePotColors: ['orange'],
    neutralRopes: 1,
    boxLocks: ['red', 'blue']
  },
  {
    levelNumber: 19,
    title: '木箱接力',
    mechanic: 'woodbox',
    tip: '解开木盒的同时还会触发右侧新花盆滑入，把握空间节奏！',
    initialPotColors: ['red', 'yellow', 'blue', 'purple'],
    queuePotColors: ['pink', 'orange'],
    neutralRopes: 1,
    mysteryCount: 4,
    boxLocks: ['purple']
  },

  // Lv 20–25: Master Combined Stages
  {
    levelNumber: 20,
    title: '花架总动员',
    mechanic: 'master',
    tip: '右侧滑入 + 灰色问号花 + 木盒子全面集结！',
    initialPotColors: ['red', 'yellow', 'blue', 'purple'],
    queuePotColors: ['pink', 'orange'],
    neutralRopes: 1,
    mysteryCount: 6,
    boxLocks: ['red']
  },
  {
    levelNumber: 21,
    title: '七彩花棚',
    mechanic: 'master',
    tip: '7 种花卉全员登场，右侧 3 盆接力滑入！',
    initialPotColors: ['red', 'yellow', 'blue', 'purple'],
    queuePotColors: ['pink', 'orange', 'mint'],
    neutralRopes: 1,
    mysteryCount: 6,
    boxLocks: ['yellow']
  },
  {
    levelNumber: 22,
    title: '双盒迷局',
    mechanic: 'master',
    tip: '两个木盒搭配灰色问号花，看准解锁颜色优先突破！',
    initialPotColors: ['red', 'yellow', 'blue', 'purple', 'pink'],
    queuePotColors: ['orange', 'mint'],
    neutralRopes: 1,
    mysteryCount: 6,
    boxLocks: ['red', 'yellow']
  },
  {
    levelNumber: 23,
    title: '巧解连环',
    mechanic: 'master',
    tip: '利用中段任意拖动，一口气抽离挡路的杂色花串！',
    initialPotColors: ['red', 'yellow', 'blue', 'purple', 'pink'],
    queuePotColors: ['orange', 'mint'],
    neutralRopes: 1,
    mysteryCount: 8,
    boxLocks: ['blue']
  },
  {
    levelNumber: 24,
    title: '繁花似锦',
    mechanic: 'master',
    tip: '共 7 盆花需要集齐，越往后空绳越多越解压！',
    initialPotColors: ['red', 'yellow', 'blue', 'purple', 'pink'],
    queuePotColors: ['orange', 'mint'],
    neutralRopes: 1,
    mysteryCount: 8,
    boxLocks: ['purple', 'red']
  },
  {
    levelNumber: 25,
    title: '首席花艺大师',
    mechanic: 'master',
    tip: '终极大师关：双木盒 + 深层灰花 + 三连滑入花盆！',
    initialPotColors: ['red', 'yellow', 'blue', 'purple', 'pink'],
    queuePotColors: ['orange', 'mint', 'red'],
    neutralRopes: 1,
    mysteryCount: 9,
    boxLocks: ['yellow', 'blue']
  }
];

const levelCache = new Map();

export const TOTAL_CAMPAIGN_LEVELS = 25;

export function getLevelMetadataList() {
  const list = [];
  for (let lv = 1; lv <= TOTAL_CAMPAIGN_LEVELS; lv++) {
    if (HANDCRAFTED_LEVELS[lv]) {
      const h = HANDCRAFTED_LEVELS[lv];
      list.push({ levelNumber: lv, title: h.title, mechanic: h.mechanic });
    } else {
      const spec = CAMPAIGN_SPECS.find((s) => s.levelNumber === lv);
      list.push({
        levelNumber: lv,
        title: spec ? spec.title : `第 ${lv} 关`,
        mechanic: spec ? spec.mechanic : 'master'
      });
    }
  }
  return list;
}

export function getLevelConfig(levelNumber) {
  const lv = Math.max(1, Math.floor(Number(levelNumber) || 1));
  if (levelCache.has(lv)) {
    return levelCache.get(lv);
  }

  let cfg;
  if (HANDCRAFTED_LEVELS[lv]) {
    cfg = HANDCRAFTED_LEVELS[lv];
  } else {
    const spec = CAMPAIGN_SPECS.find((s) => s.levelNumber === lv);
    if (spec) {
      cfg = generateSolvableLevel(spec);
    } else {
      cfg = generateEndlessLevel(lv);
    }
  }

  levelCache.set(lv, cfg);
  return cfg;
}
