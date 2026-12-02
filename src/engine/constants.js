export const ROPE_CAPACITY = 5;
export const MAX_EXTRA_ROPES = 2;

export const COLORS = {
  red: {
    key: 'red',
    name: '红花',
    flowerName: '朱槿红',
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
    name: '经典花盆',
    icon: '🌸',
    description: '木质花架、彩色花盆、垂挂鲜花与木盒封印'
  },
  candy: {
    id: 'candy',
    name: '晶莹糖珠',
    icon: '🍬',
    description: '高光水果糖珠与对应色玻璃糖罐'
  },
  yarn: {
    id: 'yarn',
    name: '暖心毛线',
    icon: '🧶',
    description: '手织毛线球与彩色编织收纳篮'
  }
};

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

export const STORAGE_KEY = 'sort_streak_v2_save';
