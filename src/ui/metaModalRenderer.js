import {
  COLORS,
  COLOR_ORDER,
  CHECKIN_REWARDS,
  DAILY_TASKS,
  ACHIEVEMENTS,
  LEVEL_MILESTONES,
  COLLECTION_STAR_THRESHOLDS,
  BOOSTER_PRICES,
  DAILY_PLAY_LIMIT,
  PLAY_REFILL_DIAMOND_COST,
  SHARE_PLAY_REFILL_AMOUNT
} from '../engine/constants.js';
import {
  canClaimCheckinToday,
  getNextCheckinDay,
  getDailyActivityPoints,
  getAchievementProgress,
  getFlowerStarLevel,
  getDiscoveredColorCount,
  buildLeaderboardEntries
} from '../meta/metaSystem.js';
import { renderItemSvg } from './flowerSvg.js';

export function renderCheckinModalHtml(save) {
  const canClaim = canClaimCheckinToday(save);
  const nextDay = getNextCheckinDay(save);
  const currentStreak = save.meta.checkin.streakDay || 0;

  const cardsHtml = CHECKIN_REWARDS.map((r) => {
    const isClaimed = canClaim ? r.day < nextDay : r.day <= currentStreak;
    const isToday = canClaim && r.day === nextDay;
    const cls = [
      'checkin-day-card',
      r.day === 7 ? 'day-seven' : '',
      isClaimed ? 'claimed' : '',
      isToday ? 'today' : ''
    ]
      .filter(Boolean)
      .join(' ');
    return `
      <div class="${cls}">
        <span class="checkin-day-tag">第 ${r.day} 天</span>
        <span class="checkin-day-ico">${isClaimed ? '✅' : r.icon}</span>
        <strong class="checkin-day-lbl">${r.label}</strong>
      </div>
    `;
  }).join('');

  return `
    <div class="modal-header-row">
      <h2 class="modal-title">📅 7日签到领钻石</h2>
      <button class="modal-close" data-close-meta>✕</button>
    </div>
    <p class="modal-subtitle">连续签到领钻石奖励，第 7 天送 360 💎 豪华大礼！</p>
    <div class="checkin-grid">${cardsHtml}</div>
    <div class="modal-actions vertical">
      ${
        canClaim
          ? `
            <button class="btn-ad-gold" data-action="checkin-double">📤 分享好友双倍领取第 ${nextDay} 天钻石</button>
            <div class="modal-actions compact-row">
              <button class="btn-secondary" data-action="checkin-diamond">💎 2钻石双倍领</button>
              <button class="btn-secondary" data-action="checkin-normal">普通领取</button>
            </div>
          `
          : `<button class="btn-secondary" disabled>今日已签到，明天继续来领钻石哦 💎</button>`
      }
    </div>
  `;
}

export function renderTasksModalHtml(save) {
  const daily = save.meta.daily;
  const activityPts = getDailyActivityPoints(save);
  const pct = Math.min(100, Math.round((activityPts / 100) * 100));
  const chestReady = !daily.claimedActivityChest && activityPts >= 75;
  const chestClaimed = daily.claimedActivityChest;

  const sortedTasks = [...DAILY_TASKS].sort((a, b) => {
    const aDone = daily.claimedTasks.includes(a.id) ? 2 : (daily[a.stat] || 0) >= a.target ? 0 : 1;
    const bDone = daily.claimedTasks.includes(b.id) ? 2 : (daily[b.stat] || 0) >= b.target ? 0 : 1;
    return aDone - bDone;
  });

  const rowsHtml = sortedTasks
    .map((t) => {
      const cur = Math.min(t.target, daily[t.stat] || 0);
      const claimed = daily.claimedTasks.includes(t.id);
      const ready = !claimed && cur >= t.target;
      const barPct = Math.min(100, Math.round((cur / t.target) * 100));
      return `
        <div class="meta-row-card ${ready ? 'ready' : ''} ${claimed ? 'claimed' : ''}">
          <span class="meta-row-ico">${t.icon}</span>
          <div class="meta-row-body">
            <div class="meta-row-head">
              <strong>${t.title}</strong>
              <span class="meta-row-progress">${cur}/${t.target}</span>
            </div>
            <p class="meta-row-desc">${t.desc}</p>
            <div class="mini-bar"><div class="mini-bar-fill" style="width:${barPct}%"></div></div>
          </div>
          <button class="meta-claim-btn ${ready ? 'active' : ''}" data-action="claim-task" data-id="${t.id}" ${ready ? '' : 'disabled'}>
            ${claimed ? '已领' : `+${t.rewardCoins}💎`}
          </button>
        </div>
      `;
    })
    .join('');

  return `
    <div class="modal-header-row">
      <h2 class="modal-title">📋 每日任务</h2>
      <button class="modal-close" data-close-meta>✕</button>
    </div>
    <div class="activity-banner">
      <div class="activity-info">
        <span>今日活跃度 <strong>${activityPts}/100</strong></span>
        <div class="mini-bar wide"><div class="mini-bar-fill gold" style="width:${pct}%"></div></div>
      </div>
      <button class="chest-btn ${chestReady ? 'pulse' : ''}" data-action="claim-activity-chest" ${chestReady ? '' : 'disabled'}>
        <span>${chestClaimed ? '✅' : '🎁'}</span>
        <small>${chestClaimed ? '已开箱' : '75活跃箱'}</small>
      </button>
    </div>
    <div class="meta-list">${rowsHtml}</div>
  `;
}

export function renderCollectionModalHtml(save, theme = 'garden') {
  const fc = save.meta.flowerCollection;
  const discovered = getDiscoveredColorCount(save.meta);
  let totalStars = 0;
  for (const c of COLOR_ORDER) totalStars += getFlowerStarLevel(fc[c] || 0);

  const cardsHtml = COLOR_ORDER.map((colorKey) => {
    const c = COLORS[colorKey];
    const count = fc[colorKey] || 0;
    const stars = getFlowerStarLevel(count);
    const claimed = save.meta.claimedCollectionStars[colorKey] || 0;
    const canClaim = stars > claimed;
    const nextTarget = COLLECTION_STAR_THRESHOLDS[stars] || COLLECTION_STAR_THRESHOLDS[COLLECTION_STAR_THRESHOLDS.length - 1];
    const starsStr = '★'.repeat(stars) + '☆'.repeat(5 - stars);

    let claimCoins = 0;
    for (let s = claimed + 1; s <= stars; s++) claimCoins += s * 25;

    return `
      <div class="collection-card ${count === 0 ? 'locked' : ''} ${canClaim ? 'ready' : ''}" style="background:${c.primary}14; border-color:${c.primary}38">
        <div class="collection-flower-preview" style="background:${c.primary}18; border-color:${c.primary}44">
          ${renderItemSvg(colorKey, { mystery: count === 0, theme, size: 44 })}
        </div>
        <div class="collection-info">
          <div class="collection-head">
            <strong>${c.flowerName}</strong>
            <span class="star-text">${starsStr}</span>
          </div>
          <p class="collection-lore">${count > 0 ? c.lore : '收齐一盆该色花朵即可解锁图鉴！'}</p>
          <div class="collection-foot">
            <span>累计收齐 <b>${count}</b> 盆${stars < 5 ? ` · 下星需 ${nextTarget} 盆` : ' · 已满星'}</span>
            ${
              canClaim
                ? `<button class="meta-claim-btn active sm" data-action="claim-collection" data-id="${colorKey}">领 +${claimCoins}💎</button>`
                : ''
            }
          </div>
        </div>
      </div>
    `;
  }).join('');

  return `
    <div class="modal-header-row">
      <h2 class="modal-title">💎 珍品图鉴馆</h2>
      <button class="modal-close" data-close-meta>✕</button>
    </div>
    <p class="modal-subtitle">已点亮 <strong>${discovered}/7</strong> 种珍品 · 收集星级 <strong>${totalStars}/35 ★</strong>（每次升星均可领钻石）</p>
    <div class="meta-list">${cardsHtml}</div>
  `;
}

export function renderAchievementsModalHtml(save) {
  const claimedSet = new Set(save.meta.claimedAchievements);
  let unlockedCount = 0;

  const enriched = ACHIEVEMENTS.map((ach) => {
    const cur = getAchievementProgress(save, ach);
    const done = cur >= ach.target;
    if (done) unlockedCount++;
    const claimed = claimedSet.has(ach.id);
    return { ach, cur: Math.min(cur, ach.target), done, claimed };
  }).sort((a, b) => {
    const rank = (x) => (x.done && !x.claimed ? 0 : !x.done ? 1 : 2);
    return rank(a) - rank(b);
  });

  const rowsHtml = enriched
    .map(({ ach, cur, done, claimed }) => {
      const ready = done && !claimed;
      const barPct = Math.min(100, Math.round((cur / ach.target) * 100));
      return `
        <div class="meta-row-card ${ready ? 'ready' : ''} ${claimed ? 'claimed' : ''}">
          <span class="meta-row-ico">${ach.icon}</span>
          <div class="meta-row-body">
            <div class="meta-row-head">
              <strong>${ach.title}</strong>
              <span class="meta-row-progress">${cur}/${ach.target}</span>
            </div>
            <p class="meta-row-desc">${ach.desc}</p>
            <div class="mini-bar"><div class="mini-bar-fill" style="width:${barPct}%"></div></div>
          </div>
          <button class="meta-claim-btn ${ready ? 'active' : ''}" data-action="claim-ach" data-id="${ach.id}" ${ready ? '' : 'disabled'}>
            ${claimed ? '已领' : `+${ach.rewardCoins}💎`}
          </button>
        </div>
      `;
    })
    .join('');

  return `
    <div class="modal-header-row">
      <h2 class="modal-title">🏅 成就徽章</h2>
      <button class="modal-close" data-close-meta>✕</button>
    </div>
    <p class="modal-subtitle">已达成 <strong>${unlockedCount}/${ACHIEVEMENTS.length}</strong> 项花艺大师成就</p>
    <div class="meta-list">${rowsHtml}</div>
  `;
}

export function renderLeaderboardModalHtml(save) {
  const rows = buildLeaderboardEntries(save);
  const selfRow = rows.find((r) => r.isSelf);

  const rowsHtml = rows
    .map((r) => {
      const rankBadge =
        r.rank === 1 ? '🥇' : r.rank === 2 ? '🥈' : r.rank === 3 ? '🥉' : `#${r.rank}`;
      return `
        <div class="lb-row ${r.isSelf ? 'self' : ''}">
          <span class="lb-rank">${rankBadge}</span>
          <span class="lb-avatar">${r.avatar}</span>
          <div class="lb-name-col">
            <strong>${r.name}${r.isSelf ? ' (我)' : ''}</strong>
            <small>👑 ${r.title || '寻宝萌新'} · 🔥 ${r.streak}连胜</small>
          </div>
          <span class="lb-score">第 ${r.cleared} 关</span>
        </div>
      `;
    })
    .join('');

  return `
    <div class="modal-header-row">
      <h2 class="modal-title">🏆 微信好友排行榜</h2>
      <button class="modal-close" data-close-meta>✕</button>
    </div>
    <div class="lb-self-bar">
      <span>我的称号：<strong>👑 ${selfRow ? selfRow.title : '寻宝萌新'}</strong></span>
      <button class="lb-rename-btn" data-action="rename-player">✏️ 改名</button>
    </div>
    <div class="meta-list lb-list">
      ${rowsHtml}
      <div class="lb-empty-note">
        每通过 1 关即可解锁全新专属称号！<br/>
        在微信小游戏中邀请好友加入后，将自动同步好友真实头像、称号与排名。
      </div>
    </div>
    <div class="modal-actions">
      <button class="btn-primary" data-action="share-game">📤 邀请微信好友来冲榜 (+2💎)</button>
    </div>
  `;
}

export function renderSupplyModalHtml(save) {
  const supplyLeft = Math.max(0, 5 - (save.meta.daily.dailySupplyAds || 0));
  const sharesLeft = Math.max(0, 3 - (save.meta.daily.dailyShares || 0));

  return `
    <div class="modal-header-row">
      <h2 class="modal-title">💎 钻石与道具补给</h2>
      <button class="modal-close" data-close-meta>✕</button>
    </div>
    <p class="modal-subtitle">当前拥有 <strong>💎 ${save.coins}</strong> 钻石 · 分享好友免费领道具与钻石</p>
    <div class="meta-list">
      <div class="meta-row-card ready">
        <span class="meta-row-ico">🧰</span>
        <div class="meta-row-body">
          <strong>分享领辅助礼包（推荐）</strong>
          <p class="meta-row-desc">分享微信好友领「提示×1 + 重排×1」（今日剩余 ${supplyLeft}/5 次）</p>
        </div>
        <button class="meta-claim-btn active ad" data-action="ad-supply-pack" ${supplyLeft > 0 ? '' : 'disabled'}>
          ${supplyLeft > 0 ? '📤 免费领' : '已领完'}
        </button>
      </div>

      <div class="meta-row-card ${save.coins >= 6 ? 'ready' : ''}">
        <span class="meta-row-ico">🛒</span>
        <div class="meta-row-body">
          <strong>钻石购买辅助礼包</strong>
          <p class="meta-row-desc">花费 6 💎 立即购买「提示×1 + 重排×1」（现有 ${save.coins} 💎）</p>
        </div>
        <button class="meta-claim-btn ${save.coins >= 6 ? 'active' : ''}" data-action="diamond-supply-pack" ${save.coins >= 6 ? '' : 'disabled'}>
          💎 6购买
        </button>
      </div>

      <div class="meta-row-card ready">
        <span class="meta-row-ico">💎</span>
        <div class="meta-row-body">
          <strong>分享好友领钻石</strong>
          <p class="meta-row-desc">分享微信好友立即领取 +3 钻石（今日剩余 ${supplyLeft}/5 次）</p>
        </div>
        <button class="meta-claim-btn active ad" data-action="ad-supply-coins" ${supplyLeft > 0 ? '' : 'disabled'}>
          ${supplyLeft > 0 ? '📤 领+3' : '已领完'}
        </button>
      </div>

      <div class="meta-row-card">
        <span class="meta-row-ico">📤</span>
        <div class="meta-row-body">
          <strong>邀请好友打榜</strong>
          <p class="meta-row-desc">转发给微信好友立即领 +2 钻石（今日剩余 ${sharesLeft}/3 次）</p>
        </div>
        <button class="meta-claim-btn ${sharesLeft > 0 ? 'active' : ''}" data-action="share-game" ${sharesLeft > 0 ? '' : 'disabled'}>
          ${sharesLeft > 0 ? '分享+2' : '已达上限'}
        </button>
      </div>
    </div>
  `;
}

export function renderConfirmExitModalHtml(levelNumber = 1) {
  return `
    <div class="modal-header-row">
      <h2 class="modal-title">🚪 退出当前关卡</h2>
      <button class="modal-close" data-close-meta>✕</button>
    </div>
    <p class="modal-subtitle">确定要退出第 <strong>${levelNumber}</strong> 关返回主界面吗？<br/>退出后当前盘面进度将重置。</p>
    <div class="modal-actions compact-row">
      <button class="pill-3d-btn green" data-action="confirm-exit-stay">继续游玩</button>
      <button class="pill-3d-btn orange" data-action="confirm-exit-leave">确认退出</button>
    </div>
  `;
}

export function renderPlayLimitModalHtml(save) {
  const canAfford = (save.coins || 0) >= PLAY_REFILL_DIAMOND_COST;
  return `
    <div class="modal-header-row">
      <h2 class="modal-title">🎯 今日挑战次数已用完</h2>
      <button class="modal-close" data-close-meta>✕</button>
    </div>
    <p class="modal-subtitle">每天免费挑战 <strong>${DAILY_PLAY_LIMIT}</strong> 次，分享好友可免费继续畅玩，也可花费钻石补充</p>
    <div class="modal-actions vertical">
      <button class="btn-ad-gold" data-action="play-limit-share">
        📤 分享好友免费玩 (+${SHARE_PLAY_REFILL_AMOUNT} 次·推荐)
      </button>
      <button class="btn-secondary" data-action="play-limit-diamond" ${canAfford ? '' : 'disabled'}>
        💎 花费 ${PLAY_REFILL_DIAMOND_COST} 钻石补充 1 次（现有 ${save.coins} 💎）
      </button>
    </div>
  `;
}

export function renderPuzzleModalHtml(save, { puzzleIndex = 0, fromWin = false, justCompleted = false, completeBonus = 0, nextLevelNum = 2, winReward = 1, winTripleClaimed = false } = {}, puzzles = []) {
  const curIdx = Math.max(0, Math.min(puzzles.length - 1, puzzleIndex));
  const puz = puzzles[curIdx];
  const tabsHtml = puzzles
    .map(
      (p, idx) => `
        <button class="lb-tab ${idx === curIdx ? 'active' : ''}" data-action="puzzle-tab" data-idx="${idx}">
          ${p.completed ? '✅' : '🧩'}${p.title.slice(0, 4)} ${p.collectedCount}/9
        </button>
      `
    )
    .join('');

  const statusText = fromWin && justCompleted
    ? `🏆 过关+${winReward}💎 · 集齐「${puz.title}」再奖 +${completeBonus} 💎`
    : fromWin
      ? `🎉 过关奖励 +${winReward} 💎 · 已集齐 ${puz.collectedCount}/9 块积木`
      : `「${puz.title}」已集齐 ${puz.collectedCount}/9 块（灰色为未解锁碎片）`;

  return `
    <div class="modal-header-row">
      <h2 class="modal-title">🧩 积木拼图收集</h2>
      ${fromWin ? '' : '<button class="modal-close" data-close-meta>✕</button>'}
    </div>
    <div class="lb-tabs">${tabsHtml}</div>
    <p class="modal-subtitle">${statusText}</p>
    <div class="puzzle-canvas-wrap">
      <canvas id="h5PuzzleCanvas" width="248" height="248"></canvas>
    </div>
    <div class="modal-actions vertical">
      ${
        fromWin
          ? `
            ${!winTripleClaimed ? `<button class="btn-ad-gold" data-action="puzzle-win-triple" data-reward="${winReward}">📤 分享好友领 3 倍钻石 (+${winReward * 3} 💎)</button>` : ''}
            <button class="pill-3d-btn green" data-action="puzzle-next-level" data-lv="${nextLevelNum}">▶ 继续挑战第 ${nextLevelNum} 关</button>
            <button class="btn-secondary" data-action="puzzle-go-home">🏠 返回主界面</button>
          `
          : `<button class="pill-3d-btn green" data-action="puzzle-play">▶ 去闯第 ${save.currentLevel || 1} 关收集碎片</button>`
      }
    </div>
  `;
}

export function renderBoosterEmptyModalHtml(save, boosterKey) {
  const names = { hint: '💡 智能提示', shuffle: '🔀 打散重排', extraRope: '➕ 增加浅白空盒' };
  const price = BOOSTER_PRICES[boosterKey] || 50;
  const canAfford = save.coins >= price;

  return `
    <div class="modal-header-row">
      <h2 class="modal-title">${names[boosterKey] || '辅助补充'}</h2>
      <button class="modal-close" data-close-meta>✕</button>
    </div>
    <p class="modal-subtitle">当前免费次数已用完，可分享微信好友免费使用或花费钻石</p>
    <div class="modal-actions vertical">
      <button class="btn-ad-gold" data-action="ad-use-booster" data-key="${boosterKey}">
        📤 分享好友免费使用 1 次（推荐）
      </button>
      <button class="btn-secondary" data-action="coin-use-booster" data-key="${boosterKey}" ${canAfford ? '' : 'disabled'}>
        💎 花费 ${price} 钻石使用（当前 ${save.coins} 💎）
      </button>
    </div>
  `;
}

export function renderMilestoneStripHtml(save) {
  const clearedCount = (save.clearedLevels || []).length;
  return LEVEL_MILESTONES.map((ms) => {
    const claimed = save.meta.claimedMilestones.includes(ms.level);
    const unlocked = (save.maxLevelReached || 1) > ms.level || clearedCount >= ms.level;
    const ready = unlocked && !claimed;
    return `
      <button class="milestone-chip ${ready ? 'ready' : ''} ${claimed ? 'claimed' : ''}"
              data-milestone-lv="${ms.level}"
              title="${ms.title}：+${ms.coins}💎">
        <span class="ms-ico">${claimed ? '✅' : ms.icon}</span>
        <span class="ms-lv">Lv.${ms.level}</span>
      </button>
    `;
  }).join('');
}
