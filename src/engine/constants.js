export const ROPE_CAPACITY = 5;
export const MAX_EXTRA_ROPES = 2;
export const DAILY_PLAY_LIMIT = 20;
export const PLAY_REFILL_DIAMOND_COST = 3;
export const SHARE_PLAY_REFILL_AMOUNT = 3;
export const STARTING_DIAMONDS = 10;

export const COLORS = {
  red: {
    key: 'red',
    name: '红花',
    flowerName: '朱槿红',
    lore: '炽热绽放的花园主角，象征好运连连与步步生花。',
    primary: '#FF4B5C',
    secondary: '#FF8591',
    dark: '#C92338',
    center: '#FFE169',
    potBody: '#E5535E',
    potRim: '#FF7580'
  },
  yellow: {
    key: 'yellow',
    name: '黄花',
    flowerName: '向日葵',
    lore: '永远朝向阳光生长，为整排花架带来明亮活力。',
    primary: '#FFB703',
    secondary: '#FFE066',
    dark: '#D48A00',
    center: '#6B3E26',
    potBody: '#E8A317',
    potRim: '#FFD147'
  },
  blue: {
    key: 'blue',
    name: '蓝花',
    flowerName: '勿忘我',
    lore: '清澈安静的天空蓝，让人在解谜时保持冷静思绪。',
    primary: '#2D9CDB',
    secondary: '#7CCBF7',
    dark: '#166CA3',
    center: '#FFF08A',
    potBody: '#308EC9',
    potRim: '#62B8EE'
  },
  purple: {
    key: 'purple',
    name: '紫花',
    flowerName: '薰衣草',
    lore: '微风拂过便散发淡淡清香，常在右侧队列优雅登场。',
    primary: '#9B5DE5',
    secondary: '#C79BFF',
    dark: '#6D2EC2',
    center: '#FFD670',
    potBody: '#8E54D6',
    potRim: '#B585F2'
  },
  pink: {
    key: 'pink',
    name: '粉花',
    flowerName: '樱花粉',
    lore: '花瓣轻盈如春雪，是中后期关卡里最受欢迎的治愈色。',
    primary: '#FF70A6',
    secondary: '#FFB3D1',
    dark: '#D93D7A',
    center: '#FFF3B0',
    potBody: '#EB6B9E',
    potRim: '#FF9AC1'
  },
  orange: {
    key: 'orange',
    name: '橙花',
    flowerName: '万寿菊',
    lore: '层叠饱满的金橙花瓣，常见于木盒与迷雾重重的高阶关卡。',
    primary: '#FB8500',
    secondary: '#FFB347',
    dark: '#CC5E00',
    center: '#FFF1A8',
    potBody: '#E87815',
    potRim: '#FFA447'
  },
  mint: {
    key: 'mint',
    name: '绿花',
    flowerName: '四叶草',
    lore: '稀有的大师级幸运花朵，只有在七彩综合关才会盛开。',
    primary: '#2EC4B6',
    secondary: '#7DE5DC',
    dark: '#148F84',
    center: '#E8FFF9',
    potBody: '#2BA89C',
    potRim: '#5FD1C6'
  }
};

export const COLOR_ORDER = ['red', 'yellow', 'blue', 'purple', 'pink', 'orange', 'mint'];

export const DEFAULT_THEME = 'jewel';

export const THEMES = {
  jewel: {
    id: 'jewel',
    name: '珠光宝石',
    icon: '💎',
    badge: '默认皮肤',
    collectTag: '收集宝石',
    itemLabel: '宝石',
    containerLabel: '首饰盒',
    collectEmoji: '💎',
    unlockMode: 'free',
    priceCoins: 0,
    adCost: 0,
    description: '红宝石钻戒、蓝钻石、翡翠玉镯、金皇冠与紫水晶吊坠'
  },
  candy: {
    id: 'candy',
    name: '糖果小屋',
    icon: '🍭',
    badge: '钻石解锁',
    collectTag: '收集糖果',
    itemLabel: '糖果',
    containerLabel: '糖罐',
    collectEmoji: '🍭',
    unlockMode: 'diamond',
    priceCoins: 15,
    adCost: 0,
    description: '棒棒糖、甜甜圈、水果硬糖与透明甜品罐'
  },
  garden: {
    id: 'garden',
    name: '经典花园',
    icon: '🌸',
    badge: '分享限定',
    collectTag: '收集花卉',
    itemLabel: '花朵',
    containerLabel: '花盆',
    collectEmoji: '💐',
    unlockMode: 'share',
    priceCoins: 20,
    adCost: 1,
    description: '红朱槿、向日葵、樱花等立体鲜花与陶瓷花盆'
  },
  toy: {
    id: 'toy',
    name: '玩具乐园',
    icon: '🧸',
    badge: '分享限定',
    collectTag: '收集玩具',
    itemLabel: '玩具',
    containerLabel: '玩具箱',
    collectEmoji: '🧸',
    unlockMode: 'share',
    priceCoins: 30,
    adCost: 2,
    description: '卡通小汽车、小黄鸭、小熊、机器人与小恐龙'
  },
  veggie: {
    id: 'veggie',
    name: '蔬菜主题',
    icon: '🍅',
    badge: '钻石解锁',
    collectTag: '收集蔬菜',
    itemLabel: '蔬菜',
    containerLabel: '菜篮',
    collectEmoji: '🥬',
    unlockMode: 'diamond',
    priceCoins: 25,
    adCost: 0,
    description: '西红柿、玉米、紫茄子、红薯、胡萝卜与小白菜'
  },
  fruit: {
    id: 'fruit',
    name: '水果主题',
    icon: '🍎',
    badge: '钻石解锁',
    collectTag: '收集水果',
    itemLabel: '水果',
    containerLabel: '果篮',
    collectEmoji: '🍎',
    unlockMode: 'diamond',
    priceCoins: 35,
    adCost: 0,
    description: '红苹果、小菠萝、蓝莓、紫葡萄、水蜜桃与西瓜'
  }
};

export const THEME_ORDER = ['jewel', 'candy', 'garden', 'toy', 'veggie', 'fruit'];

/**
 * Per-level unique title table for WeChat Friends Leaderboard & player plaque.
 * Every single level corresponds to a brand-new rank title!
 */
export const LEVEL_RANK_TITLES = [
  '寻宝萌新',
  '初拾微光',
  '珠光见习',
  '巧手学徒',
  '理绳新秀',
  '璀璨旅人',
  '晶彩收藏家',
  '星芒鉴宝师',
  '琉璃巧匠',
  '翡翠名家',
  '迷雾破局者',
  '幻彩御绳师',
  '琥珀贤者',
  '星钻匠神',
  '秘境寻珠官',
  '破匣宗师',
  '金玉满堂主',
  '紫晶星使',
  '皇冠守护者',
  '流光大祭司',
  '大师殿堂主',
  '天工御宝王',
  '星河织梦师',
  '苍穹鉴宝尊',
  '万象琉璃圣',
  '珠光至尊',
  '无尽星辉Ⅰ',
  '无尽星辉Ⅱ',
  '无尽星辉Ⅲ',
  '无尽星辉Ⅳ',
  '永恒宝石皇'
];

export function getLevelRankTitle(clearedLevel = 0) {
  const lv = Math.max(0, Math.floor(Number(clearedLevel) || 0));
  if (lv < LEVEL_RANK_TITLES.length) {
    return LEVEL_RANK_TITLES[lv];
  }
  return `永恒传奇·${lv}阶`;
}

/**
 * 3x3 Brick Jigsaw Puzzle Gallery: clear 1 level -> unlock 1 brick piece!
 */
export const BRICK_PUZZLES = [
  {
    id: 'castle',
    title: '璀璨宝石城堡',
    subtitle: '第 1~9 关积木拼图',
    gridSize: 3,
    totalPieces: 9,
    completeBonus: 10,
    unlockOrder: [4, 1, 7, 3, 5, 0, 8, 2, 6]
  },
  {
    id: 'candy_house',
    title: '梦幻糖果小屋',
    subtitle: '第 10~18 关积木拼图',
    gridSize: 3,
    totalPieces: 9,
    completeBonus: 10,
    unlockOrder: [4, 0, 8, 2, 6, 1, 7, 3, 5]
  },
  {
    id: 'jade_island',
    title: '翡翠星梦浮岛',
    subtitle: '第 19~27 关积木拼图',
    gridSize: 3,
    totalPieces: 9,
    completeBonus: 10,
    unlockOrder: [4, 3, 5, 1, 7, 0, 2, 6, 8]
  }
];

export const MECHANIC_LABELS = {
  basic: { label: '基础对色', badge: '🌱 基础教学', color: '#2e9e5b' },
  queue: { label: '花盆滑入', badge: '🪴 右侧滑入', color: '#c77d10' },
  mystery: { label: '灰色问号花', badge: '❓ 灰花盲盒', color: '#6b7280' },
  woodbox: { label: '木盒封印', badge: '📦 木盒解锁', color: '#9c5a25' },
  master: { label: '大师综合', badge: '👑 全机制综合', color: '#b5451b' }
};

export const DEFAULT_INVENTORY = {
  undo: 99,
  hint: 2,
  shuffle: 1,
  extraRope: 1
};

export const BOOSTER_PRICES = {
  hint: 3,
  shuffle: 4,
  extraRope: 5
};

export const CHECKIN_REWARDS = [
  { day: 1, label: '2 钻石', coins: 2, icon: '💎' },
  { day: 2, label: '3 钻石', coins: 3, icon: '💎' },
  { day: 3, label: '4 钻石', coins: 4, icon: '💎' },
  { day: 4, label: '5 钻石', coins: 5, icon: '💎' },
  { day: 5, label: '6 钻石', coins: 6, icon: '💎' },
  { day: 6, label: '8 钻石', coins: 8, icon: '💎' },
  { day: 7, label: '10 钻石', coins: 10, icon: '👑' }
];

export const DAILY_TASKS = [
  { id: 'daily_collect_6', title: '宝石匠人', desc: '今日累计收齐 6 组收集物', stat: 'dailyPots', target: 6, rewardCoins: 2, activity: 25, icon: '💎' },
  { id: 'daily_clear_2', title: '连战连捷', desc: '今日完成 2 个关卡', stat: 'dailyClears', target: 2, rewardCoins: 3, activity: 30, icon: '✨' },
  { id: 'daily_combo_2', title: '手速大师', desc: '单局达成 1 次 2 连击收齐', stat: 'dailyCombos', target: 1, rewardCoins: 2, activity: 20, icon: '⚡' },
  { id: 'daily_booster_1', title: '巧用妙招', desc: '今日使用任意辅助 1 次', stat: 'dailyBoosters', target: 1, rewardCoins: 1, activity: 15, icon: '💡' },
  { id: 'daily_share_1', title: '好友同乐', desc: '今日分享给微信好友 1 次', stat: 'dailyShares', target: 1, rewardCoins: 3, activity: 25, icon: '📤' }
];

export const ACHIEVEMENTS = [
  { id: 'ach_first_win', title: '初露锋芒', desc: '首次通关任意关卡', stat: 'totalClears', target: 1, rewardCoins: 3, icon: '🌱' },
  { id: 'ach_pots_15', title: '珠光满匣', desc: '累计收齐 15 组收集物', stat: 'totalPots', target: 15, rewardCoins: 4, icon: '💎' },
  { id: 'ach_pots_60', title: '首席收藏师', desc: '累计收齐 60 组收集物', stat: 'totalPots', target: 60, rewardCoins: 8, icon: '👑' },
  { id: 'ach_streak_3', title: '三连火热', desc: '最高连胜达到 3 关', stat: 'bestStreak', target: 3, rewardCoins: 4, icon: '🔥' },
  { id: 'ach_streak_8', title: '不败传奇', desc: '最高连胜达到 8 关', stat: 'bestStreak', target: 8, rewardCoins: 8, icon: '🏆' },
  { id: 'ach_mystery_10', title: '拨云见宝', desc: '累计翻开 10 个灰色问号物', stat: 'totalRevealed', target: 10, rewardCoins: 5, icon: '❓' },
  { id: 'ach_box_5', title: '破盒专家', desc: '累计碎裂解锁 5 个木盒子', stat: 'totalBoxesUnlocked', target: 5, rewardCoins: 5, icon: '📦' },
  { id: 'ach_collect_all', title: '七彩全图鉴', desc: '点亮全部 7 种颜色图鉴', stat: 'discoveredColors', target: 7, rewardCoins: 8, icon: '🌈' },
  { id: 'ach_lv15', title: '闯关先锋', desc: '抵达第 15 关解锁木盒章节', stat: 'maxLevelReached', target: 15, rewardCoins: 6, icon: '✨' },
  { id: 'ach_endless', title: '无尽探索者', desc: '通关全部 25 关进入无尽模式', stat: 'maxLevelReached', target: 26, rewardCoins: 10, icon: '👑' }
];

export const LEVEL_MILESTONES = [
  { level: 5, title: '滑入章节宝箱', coins: 4, icon: '💎' },
  { level: 10, title: '迷雾章节宝箱', coins: 5, icon: '💎' },
  { level: 15, title: '木盒章节宝箱', coins: 6, icon: '💎' },
  { level: 20, title: '大师章节宝箱', coins: 8, icon: '💎' },
  { level: 25, title: '通关荣耀大宝箱', coins: 10, icon: '👑' }
];

export const COLLECTION_STAR_THRESHOLDS = [1, 4, 10, 20, 35];

export const STORAGE_KEY = 'sort_streak_v2_save';
