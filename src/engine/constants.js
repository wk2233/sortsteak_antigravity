export const ROPE_CAPACITY = 5;
export const MAX_EXTRA_ROPES = 2;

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

export const THEMES = {
  garden: {
    id: 'garden',
    name: '经典花园',
    icon: '🌸',
    badge: '默认免费',
    collectTag: '收集花卉',
    itemLabel: '花朵',
    containerLabel: '花盆',
    collectEmoji: '💐',
    priceCoins: 0,
    adCost: 0,
    description: '红朱槿、向日葵、樱花等立体鲜花与陶瓷花盆'
  },
  candy: {
    id: 'candy',
    name: '糖果小屋',
    icon: '🍭',
    badge: '人气甜品',
    collectTag: '收集糖果',
    itemLabel: '糖果',
    containerLabel: '糖罐',
    collectEmoji: '🍭',
    priceCoins: 150,
    adCost: 1,
    description: '棒棒糖、甜甜圈、水果硬糖与透明甜品罐'
  },
  jewel: {
    id: 'jewel',
    name: '珍珠宝石',
    icon: '💎',
    badge: '典藏尊享',
    collectTag: '收集宝石',
    itemLabel: '宝石',
    containerLabel: '首饰盒',
    collectEmoji: '💎',
    priceCoins: 240,
    adCost: 1,
    description: '红蓝钻石、贝壳珍珠、祖母绿与皇家首饰盒'
  },
  veggie: {
    id: 'veggie',
    name: '蔬菜主题',
    icon: '🍅',
    badge: '田园丰收',
    collectTag: '收集蔬菜',
    itemLabel: '蔬菜',
    containerLabel: '菜篮',
    collectEmoji: '🥬',
    priceCoins: 280,
    adCost: 1,
    description: '西红柿、玉米、紫茄子、红薯、胡萝卜与小白菜'
  },
  toy: {
    id: 'toy',
    name: '玩具乐园',
    icon: '🧸',
    badge: '童趣限定',
    collectTag: '收集玩具',
    itemLabel: '玩具',
    containerLabel: '玩具箱',
    collectEmoji: '🧸',
    priceCoins: 360,
    adCost: 2,
    description: '卡通小汽车、小黄鸭、小熊、机器人与小恐龙'
  },
  fruit: {
    id: 'fruit',
    name: '水果主题',
    icon: '🍎',
    badge: '鲜果满园',
    collectTag: '收集水果',
    itemLabel: '水果',
    containerLabel: '果篮',
    collectEmoji: '🍎',
    priceCoins: 320,
    adCost: 1,
    description: '红苹果、小菠萝、蓝莓、紫葡萄、水蜜桃与西瓜'
  }
};

export const THEME_ORDER = ['garden', 'candy', 'jewel', 'veggie', 'toy', 'fruit'];

export const MECHANIC_LABELS = {
  basic: { label: '基础对色', badge: '🌱 基础教学', color: '#2e9e5b' },
  queue: { label: '花盆滑入', badge: '🪴 右侧滑入', color: '#c77d10' },
  mystery: { label: '灰色问号花', badge: '❓ 灰花盲盒', color: '#6b7280' },
  woodbox: { label: '木盒封印', badge: '📦 木盒解锁', color: '#9c5a25' },
  master: { label: '大师综合', badge: '👑 全机制综合', color: '#b5451b' }
};

export const DEFAULT_INVENTORY = {
  undo: 99,
  hint: 5,
  shuffle: 3,
  extraRope: 3
};

export const BOOSTER_PRICES = {
  hint: 40,
  shuffle: 60,
  extraRope: 80
};

export const CHECKIN_REWARDS = [
  { day: 1, label: '60 金币', coins: 60, icon: '🪙' },
  { day: 2, label: '提示 ×2', item: 'hint', qty: 2, icon: '💡' },
  { day: 3, label: '100 金币', coins: 100, icon: '🪙' },
  { day: 4, label: '重排 ×2', item: 'shuffle', qty: 2, icon: '🔀' },
  { day: 5, label: '150 金币', coins: 150, icon: '💰' },
  { day: 6, label: '加空绳 ×2', item: 'extraRope', qty: 2, icon: '➕' },
  { day: 7, label: '300 金币+全道具', coins: 300, bundle: { hint: 1, shuffle: 1, extraRope: 1 }, icon: '👑' }
];

export const DAILY_TASKS = [
  { id: 'daily_collect_6', title: '花园园丁', desc: '今日累计收齐 6 盆花', stat: 'dailyPots', target: 6, rewardCoins: 50, activity: 25, icon: '🪴' },
  { id: 'daily_clear_2', title: '连战连捷', desc: '今日完成 2 个关卡', stat: 'dailyClears', target: 2, rewardCoins: 70, activity: 30, icon: '🌸' },
  { id: 'daily_combo_2', title: '手速大师', desc: '单局达成 1 次 2 连击收盆', stat: 'dailyCombos', target: 1, rewardCoins: 60, activity: 20, icon: '⚡' },
  { id: 'daily_booster_1', title: '巧用妙招', desc: '今日使用任意道具 1 次', stat: 'dailyBoosters', target: 1, rewardCoins: 45, activity: 15, icon: '💡' },
  { id: 'daily_ad_1', title: '花园补给', desc: '观看 1 次激励视频领福利', stat: 'dailyAds', target: 1, rewardCoins: 80, activity: 25, icon: '🎬' }
];

export const ACHIEVEMENTS = [
  { id: 'ach_first_win', title: '初露锋芒', desc: '首次通关任意关卡', stat: 'totalClears', target: 1, rewardCoins: 60, icon: '🌱' },
  { id: 'ach_pots_15', title: '花香满园', desc: '累计收齐 15 盆鲜花', stat: 'totalPots', target: 15, rewardCoins: 100, icon: '💐' },
  { id: 'ach_pots_60', title: '首席花艺师', desc: '累计收齐 60 盆鲜花', stat: 'totalPots', target: 60, rewardCoins: 240, icon: '👑' },
  { id: 'ach_streak_3', title: '三连火热', desc: '最高连胜达到 3 关', stat: 'bestStreak', target: 3, rewardCoins: 90, icon: '🔥' },
  { id: 'ach_streak_8', title: '不败传奇', desc: '最高连胜达到 8 关', stat: 'bestStreak', target: 8, rewardCoins: 220, icon: '🏆' },
  { id: 'ach_mystery_10', title: '拨云见花', desc: '累计翻开 10 朵灰色问号花', stat: 'totalRevealed', target: 10, rewardCoins: 110, icon: '❓' },
  { id: 'ach_box_5', title: '破盒专家', desc: '累计碎裂解锁 5 个木盒子', stat: 'totalBoxesUnlocked', target: 5, rewardCoins: 130, icon: '📦' },
  { id: 'ach_collect_all', title: '七彩全图鉴', desc: '点亮全部 7 种花卉图鉴', stat: 'discoveredColors', target: 7, rewardCoins: 260, icon: '🌈' },
  { id: 'ach_lv15', title: '闯关先锋', desc: '抵达第 15 关解锁木盒章节', stat: 'maxLevelReached', target: 15, rewardCoins: 160, icon: '🗺️' },
  { id: 'ach_endless', title: '无尽探索者', desc: '通关全部 25 关进入无尽模式', stat: 'maxLevelReached', target: 26, rewardCoins: 400, icon: '✨' }
];

export const LEVEL_MILESTONES = [
  { level: 5, title: '滑入章节宝箱', coins: 100, item: 'hint', qty: 1, icon: '🎁' },
  { level: 10, title: '迷雾章节宝箱', coins: 140, item: 'shuffle', qty: 1, icon: '🎁' },
  { level: 15, title: '木盒章节宝箱', coins: 180, item: 'extraRope', qty: 1, icon: '🧰' },
  { level: 20, title: '大师章节宝箱', coins: 240, item: 'extraRope', qty: 2, icon: '💎' },
  { level: 25, title: '通关荣耀大宝箱', coins: 400, item: 'hint', qty: 3, icon: '👑' }
];

export const COLLECTION_STAR_THRESHOLDS = [1, 4, 10, 20, 35];

export const MOCK_LEADERBOARD_PLAYERS = [
  { id: 'bot_1', name: '云朵花匠', avatar: '🌷', cleared: 34, streak: 14, pots: 182, region: '上海' },
  { id: 'bot_2', name: '向日葵不低头', avatar: '🌻', cleared: 28, streak: 11, pots: 148, region: '杭州' },
  { id: 'bot_3', name: '清晨露珠', avatar: '🌺', cleared: 22, streak: 9, pots: 116, region: '深圳' },
  { id: 'bot_4', name: '摸鱼整理大师', avatar: '🪴', cleared: 17, streak: 7, pots: 88, region: '北京' },
  { id: 'bot_5', name: '薰衣草庄园主', avatar: '💜', cleared: 12, streak: 5, pots: 61, region: '成都' },
  { id: 'bot_6', name: '樱花小饼干', avatar: '🌸', cleared: 8, streak: 4, pots: 39, region: '广州' },
  { id: 'bot_7', name: '爱养花的阿橘', avatar: '🐱', cleared: 5, streak: 3, pots: 23, region: '武汉' },
  { id: 'bot_8', name: '绿植新手村', avatar: '🍀', cleared: 2, streak: 2, pots: 9, region: '南京' }
];

export const STORAGE_KEY = 'sort_streak_v2_save';
