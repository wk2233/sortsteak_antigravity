import {
  COLOR_ORDER,
  THEMES,
  CHECKIN_REWARDS,
  DAILY_TASKS,
  ACHIEVEMENTS,
  LEVEL_MILESTONES,
  COLLECTION_STAR_THRESHOLDS,
  MOCK_LEADERBOARD_PLAYERS
} from '../engine/constants.js';

function getTodayKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function createDefaultMeta(today = getTodayKey()) {
  const flowerCollection = {};
  for (const c of COLOR_ORDER) flowerCollection[c] = 0;

  return {
    playerName: '花艺新星',
    playerAvatar: '🌸',
    stats: {
      totalClears: 0,
      totalPots: 0,
      bestStreak: 0,
      totalRevealed: 0,
      totalBoxesUnlocked: 0,
      totalAdsWatched: 0,
      totalShares: 0
    },
    flowerCollection,
    claimedCollectionStars: {}, // e.g. { red: 1 } -> highest star reward claimed
    checkin: {
      lastClaimDate: null,
      streakDay: 0 // 0..7
    },
    daily: {
      date: today,
      dailyPots: 0,
      dailyClears: 0,
      dailyCombos: 0,
      dailyBoosters: 0,
      dailyAds: 0,
      dailyShares: 0,
      dailySupplyAds: 0,
      claimedTasks: [],
      claimedActivityChest: false
    },
    claimedAchievements: [],
    unlockedAchievements: [],
    claimedMilestones: [], // array of level numbers e.g. [5, 10]
    seenTutorials: {}, // e.g. { lv1_basic: true, mech_queue: true, mech_mystery: true, mech_woodbox: true }
    unlockedThemes: ['garden'],
    themeAdProgress: {}
  };
}

export function normalizeMeta(rawMeta, today = getTodayKey()) {
  const def = createDefaultMeta(today);
  if (!rawMeta || typeof rawMeta !== 'object') return def;

  const merged = {
    ...def,
    ...rawMeta,
    stats: { ...def.stats, ...(rawMeta.stats || {}) },
    flowerCollection: { ...def.flowerCollection, ...(rawMeta.flowerCollection || {}) },
    claimedCollectionStars: { ...(rawMeta.claimedCollectionStars || {}) },
    checkin: { ...def.checkin, ...(rawMeta.checkin || {}) },
    daily:
      rawMeta.daily && rawMeta.daily.date === today
        ? {
            ...def.daily,
            ...rawMeta.daily,
            claimedTasks: Array.isArray(rawMeta.daily.claimedTasks)
              ? [...rawMeta.daily.claimedTasks]
              : []
          }
        : def.daily,
    claimedAchievements: Array.isArray(rawMeta.claimedAchievements)
      ? [...rawMeta.claimedAchievements]
      : [],
    unlockedAchievements: Array.isArray(rawMeta.unlockedAchievements)
      ? [...rawMeta.unlockedAchievements]
      : [],
    claimedMilestones: Array.isArray(rawMeta.claimedMilestones)
      ? [...rawMeta.claimedMilestones]
      : [],
    seenTutorials:
      rawMeta.seenTutorials && typeof rawMeta.seenTutorials === 'object'
        ? { ...rawMeta.seenTutorials }
        : {},
    unlockedThemes: Array.isArray(rawMeta.unlockedThemes)
      ? Array.from(new Set(['garden', ...rawMeta.unlockedThemes]))
      : ['garden'],
    themeAdProgress:
      rawMeta.themeAdProgress && typeof rawMeta.themeAdProgress === 'object'
        ? { ...rawMeta.themeAdProgress }
        : {}
  };

  return merged;
}

export function ensureDailyFresh(save, today = getTodayKey()) {
  if (!save.meta) {
    save.meta = createDefaultMeta(today);
    return;
  }
  if (!save.meta.daily || save.meta.daily.date !== today) {
    save.meta.daily = createDefaultMeta(today).daily;
  }
}

export function getFlowerStarLevel(count) {
  let stars = 0;
  for (const th of COLLECTION_STAR_THRESHOLDS) {
    if (count >= th) stars++;
  }
  return stars;
}

export function getDiscoveredColorCount(meta) {
  return COLOR_ORDER.filter((c) => (meta.flowerCollection[c] || 0) > 0).length;
}

export function getAchievementProgress(save, ach) {
  const m = save.meta;
  switch (ach.stat) {
    case 'discoveredColors':
      return getDiscoveredColorCount(m);
    case 'maxLevelReached':
      return save.maxLevelReached || 1;
    default:
      return m.stats[ach.stat] || 0;
  }
}

/**
 * Scan achievements and return any newly unlocked achievement objects.
 */
export function checkNewAchievements(save) {
  const newlyUnlocked = [];
  for (const ach of ACHIEVEMENTS) {
    if (save.meta.unlockedAchievements.includes(ach.id)) continue;
    const cur = getAchievementProgress(save, ach);
    if (cur >= ach.target) {
      save.meta.unlockedAchievements.push(ach.id);
      newlyUnlocked.push(ach);
    }
  }
  return newlyUnlocked;
}

// ==================== EVENT RECORDERS ====================

export function recordPotCollected(save, colorKey, { combo = 1 } = {}) {
  ensureDailyFresh(save);
  const m = save.meta;
  m.stats.totalPots += 1;
  m.daily.dailyPots += 1;
  if (combo >= 2) {
    m.daily.dailyCombos += 1;
  }
  if (colorKey && colorKey in m.flowerCollection) {
    m.flowerCollection[colorKey] = (m.flowerCollection[colorKey] || 0) + 1;
  }
  return checkNewAchievements(save);
}

export function recordBoardCascadeStats(save, { revealedCount = 0, unlockedBoxesCount = 0 } = {}) {
  ensureDailyFresh(save);
  save.meta.stats.totalRevealed += revealedCount;
  save.meta.stats.totalBoxesUnlocked += unlockedBoxesCount;
  return checkNewAchievements(save);
}

export function recordLevelCleared(save) {
  ensureDailyFresh(save);
  const m = save.meta;
  m.stats.totalClears += 1;
  m.daily.dailyClears += 1;
  if (save.streak > m.stats.bestStreak) {
    m.stats.bestStreak = save.streak;
  }
  return checkNewAchievements(save);
}

export function recordBoosterUsed(save) {
  ensureDailyFresh(save);
  save.meta.daily.dailyBoosters += 1;
}

export function recordAdWatched(save, { isSupply = false } = {}) {
  ensureDailyFresh(save);
  save.meta.stats.totalAdsWatched += 1;
  save.meta.daily.dailyAds += 1;
  if (isSupply) {
    save.meta.daily.dailySupplyAds += 1;
  }
  return checkNewAchievements(save);
}

export function recordShareCompleted(save) {
  ensureDailyFresh(save);
  save.meta.stats.totalShares += 1;
  save.meta.daily.dailyShares += 1;
}

// ==================== CHECK-IN ====================

export function canClaimCheckinToday(save, today = getTodayKey()) {
  ensureDailyFresh(save, today);
  return save.meta.checkin.lastClaimDate !== today;
}

export function getNextCheckinDay(save, today = getTodayKey()) {
  ensureDailyFresh(save, today);
  const cur = save.meta.checkin.streakDay || 0;
  if (save.meta.checkin.lastClaimDate === today) {
    return cur;
  }
  return (cur % CHECKIN_REWARDS.length) + 1;
}

export function claimCheckin(save, { doubled = false, today = getTodayKey() } = {}) {
  if (!canClaimCheckinToday(save, today)) {
    return { ok: false, reason: 'already_claimed' };
  }
  const day = getNextCheckinDay(save, today);
  const reward = CHECKIN_REWARDS[day - 1];
  const mult = doubled ? 2 : 1;

  let coinsAdded = 0;
  const itemsAdded = {};

  if (reward.coins) {
    coinsAdded = reward.coins * mult;
    save.coins += coinsAdded;
  }
  if (reward.item) {
    const qty = (reward.qty || 1) * mult;
    save.inventory[reward.item] = (save.inventory[reward.item] || 0) + qty;
    itemsAdded[reward.item] = qty;
  }
  if (reward.bundle) {
    for (const [k, v] of Object.entries(reward.bundle)) {
      const qty = v * mult;
      save.inventory[k] = (save.inventory[k] || 0) + qty;
      itemsAdded[k] = (itemsAdded[k] || 0) + qty;
    }
  }

  save.meta.checkin.lastClaimDate = today;
  save.meta.checkin.streakDay = day;

  return { ok: true, day, doubled, coinsAdded, itemsAdded, reward };
}

// ==================== DAILY TASKS & ACTIVITY CHEST ====================

export function getDailyActivityPoints(save) {
  ensureDailyFresh(save);
  let pts = 0;
  for (const t of DAILY_TASKS) {
    if (save.meta.daily.claimedTasks.includes(t.id)) {
      pts += t.activity;
    }
  }
  return pts;
}

export function claimDailyTask(save, taskId) {
  ensureDailyFresh(save);
  const task = DAILY_TASKS.find((t) => t.id === taskId);
  if (!task) return { ok: false, reason: 'not_found' };
  if (save.meta.daily.claimedTasks.includes(taskId)) {
    return { ok: false, reason: 'already_claimed' };
  }
  const progress = save.meta.daily[task.stat] || 0;
  if (progress < task.target) {
    return { ok: false, reason: 'not_complete' };
  }
  save.meta.daily.claimedTasks.push(taskId);
  save.coins += task.rewardCoins;
  return { ok: true, coinsAdded: task.rewardCoins, task };
}

export function claimDailyActivityChest(save) {
  ensureDailyFresh(save);
  if (save.meta.daily.claimedActivityChest) {
    return { ok: false, reason: 'already_claimed' };
  }
  const pts = getDailyActivityPoints(save);
  if (pts < 75) {
    return { ok: false, reason: 'not_enough_activity' };
  }
  save.meta.daily.claimedActivityChest = true;
  save.coins += 120;
  save.inventory.extraRope = (save.inventory.extraRope || 0) + 1;
  return { ok: true, coinsAdded: 120, extraRopeAdded: 1 };
}

// ==================== ACHIEVEMENTS ====================

export function claimAchievement(save, achId) {
  const ach = ACHIEVEMENTS.find((a) => a.id === achId);
  if (!ach) return { ok: false, reason: 'not_found' };
  if (save.meta.claimedAchievements.includes(achId)) {
    return { ok: false, reason: 'already_claimed' };
  }
  if (getAchievementProgress(save, ach) < ach.target) {
    return { ok: false, reason: 'not_complete' };
  }
  if (!save.meta.unlockedAchievements.includes(achId)) {
    save.meta.unlockedAchievements.push(achId);
  }
  save.meta.claimedAchievements.push(achId);
  save.coins += ach.rewardCoins;
  return { ok: true, coinsAdded: ach.rewardCoins, achievement: ach };
}

// ==================== COLLECTION ALBUM ====================

export function claimCollectionStarReward(save, colorKey) {
  const count = save.meta.flowerCollection[colorKey] || 0;
  const currentStars = getFlowerStarLevel(count);
  const claimedStars = save.meta.claimedCollectionStars[colorKey] || 0;
  if (currentStars <= claimedStars) {
    return { ok: false, reason: 'nothing_to_claim' };
  }
  let coinsAdded = 0;
  for (let s = claimedStars + 1; s <= currentStars; s++) {
    coinsAdded += s * 25; // 1★:25, 2★:50, 3★:75, 4★:100, 5★:125
  }
  save.meta.claimedCollectionStars[colorKey] = currentStars;
  save.coins += coinsAdded;
  return { ok: true, coinsAdded, newStars: currentStars };
}

// ==================== LEVEL MILESTONE CHESTS ====================

export function claimLevelMilestone(save, milestoneLevel) {
  const ms = LEVEL_MILESTONES.find((m) => m.level === milestoneLevel);
  if (!ms) return { ok: false, reason: 'not_found' };
  if (save.meta.claimedMilestones.includes(milestoneLevel)) {
    return { ok: false, reason: 'already_claimed' };
  }
  const clearedCount = (save.clearedLevels || []).length;
  const reached = (save.maxLevelReached || 1) > milestoneLevel || clearedCount >= milestoneLevel;
  if (!reached) {
    return { ok: false, reason: 'not_reached' };
  }
  save.meta.claimedMilestones.push(milestoneLevel);
  save.coins += ms.coins;
  if (ms.item) {
    save.inventory[ms.item] = (save.inventory[ms.item] || 0) + (ms.qty || 1);
  }
  return { ok: true, coinsAdded: ms.coins, milestone: ms };
}

// ==================== LEADERBOARD ====================

export function buildLeaderboardEntries(save, tab = 'national') {
  const playerRow = {
    id: 'self',
    isSelf: true,
    name: save.meta.playerName || '花艺新星',
    avatar: save.meta.playerAvatar || '🌸',
    cleared: Math.max((save.clearedLevels || []).length, (save.maxLevelReached || 1) - 1),
    streak: Math.max(save.streak || 0, save.meta.stats.bestStreak || 0),
    pots: save.meta.stats.totalPots || 0,
    region: '我'
  };

  let pool = MOCK_LEADERBOARD_PLAYERS.map((b) => ({ ...b, isSelf: false }));
  if (tab === 'friends') {
    pool = pool.slice(2, 8);
  }
  pool.push(playerRow);

  const sortKey = tab === 'streak' ? 'streak' : 'cleared';
  pool.sort((a, b) => {
    if (b[sortKey] !== a[sortKey]) return b[sortKey] - a[sortKey];
    return b.pots - a.pots;
  });

  return pool.map((row, idx) => ({ ...row, rank: idx + 1 }));
}

// ==================== RED-DOT NOTIFICATION BADGES ====================

export function getNotificationBadges(save, today = getTodayKey()) {
  ensureDailyFresh(save, today);
  const m = save.meta;

  const checkin = canClaimCheckinToday(save, today);

  let tasks = 0;
  for (const t of DAILY_TASKS) {
    if (!m.daily.claimedTasks.includes(t.id) && (m.daily[t.stat] || 0) >= t.target) {
      tasks++;
    }
  }
  if (!m.daily.claimedActivityChest && getDailyActivityPoints(save) >= 75) {
    tasks++;
  }

  let achievements = 0;
  for (const ach of ACHIEVEMENTS) {
    if (!m.claimedAchievements.includes(ach.id) && getAchievementProgress(save, ach) >= ach.target) {
      achievements++;
    }
  }

  let collection = 0;
  for (const c of COLOR_ORDER) {
    const stars = getFlowerStarLevel(m.flowerCollection[c] || 0);
    const claimed = m.claimedCollectionStars[c] || 0;
    if (stars > claimed) collection++;
  }

  let milestones = 0;
  const clearedCount = (save.clearedLevels || []).length;
  for (const ms of LEVEL_MILESTONES) {
    if (
      !m.claimedMilestones.includes(ms.level) &&
      ((save.maxLevelReached || 1) > ms.level || clearedCount >= ms.level)
    ) {
      milestones++;
    }
  }

  return { checkin, tasks, achievements, collection, milestones };
}


// ==================== THEME SKIN SHOP SYSTEM ====================

export function isThemeUnlocked(save, themeId) {
  const theme = THEMES[themeId];
  if (!theme) return false;
  if (theme.priceCoins === 0 && theme.adCost === 0) return true;
  const list = save.meta && Array.isArray(save.meta.unlockedThemes) ? save.meta.unlockedThemes : ['garden'];
  return list.includes(themeId);
}

export function getThemeAdProgress(save, themeId) {
  const map = (save.meta && save.meta.themeAdProgress) || {};
  return map[themeId] || 0;
}

export function purchaseThemeWithCoins(save, themeId) {
  const theme = THEMES[themeId];
  if (!theme) return { ok: false, reason: 'invalid_theme' };
  if (isThemeUnlocked(save, themeId)) {
    return { ok: false, reason: 'already_unlocked' };
  }
  const price = theme.priceCoins || 0;
  if ((save.coins || 0) < price) {
    return { ok: false, reason: 'insufficient_coins', needed: price };
  }
  save.coins -= price;
  if (!save.meta.unlockedThemes.includes(themeId)) {
    save.meta.unlockedThemes.push(themeId);
  }
  return { ok: true, theme, spent: price };
}

export function unlockThemeByAdStep(save, themeId) {
  const theme = THEMES[themeId];
  if (!theme) return { ok: false, reason: 'invalid_theme' };
  if (isThemeUnlocked(save, themeId)) {
    return { ok: true, unlocked: true, theme };
  }
  const needed = Math.max(1, theme.adCost || 1);
  if (!save.meta.themeAdProgress) save.meta.themeAdProgress = {};
  const nextCount = (save.meta.themeAdProgress[themeId] || 0) + 1;
  save.meta.themeAdProgress[themeId] = nextCount;

  if (nextCount >= needed) {
    if (!save.meta.unlockedThemes.includes(themeId)) {
      save.meta.unlockedThemes.push(themeId);
    }
    return { ok: true, unlocked: true, progress: nextCount, needed, theme };
  }
  return { ok: true, unlocked: false, progress: nextCount, needed, theme };
}
