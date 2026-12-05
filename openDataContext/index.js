/**
 * Official WeChat Mini-Game Open Data Context (微信好友排行榜开放数据域)
 * - Canvas pixel size (`sharedCanvas.width/height`) is set by the Main Domain BEFORE posting `showFriendsRank`.
 * - Handles real `scrollDelta` touches against the true WeChat friend count and draws an accurate scrollbar.
 */

const sharedCanvas = wx.getSharedCanvas();
const ctx = sharedCanvas.getContext('2d');

let logicalW = 320;
let logicalH = 300;
let scrollY = 0;
let friendsData = [];
let loadState = 'idle'; // 'idle' | 'loading' | 'ready' | 'error'
let selfStats = { name: '我', cleared: 0, streak: 0, pots: 0 };
const avatarCache = {};

// Per-level unique title table (synced with src/engine/constants.js)
const LEVEL_RANK_TITLES = [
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

function getLevelRankTitle(clearedLevel) {
  const lv = Math.max(0, Math.floor(Number(clearedLevel) || 0));
  if (lv < LEVEL_RANK_TITLES.length) return LEVEL_RANK_TITLES[lv];
  return `永恒传奇·${lv}阶`;
}

function roundRect(c, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + rad, y);
  c.arcTo(x + w, y, x + w, y + h, rad);
  c.arcTo(x + w, y + h, x, y + h, rad);
  c.arcTo(x, y + h, x, y, rad);
  c.arcTo(x, y, x + w, y, rad);
  c.closePath();
}

function parseKV(kvList, key) {
  if (!Array.isArray(kvList)) return 0;
  for (let i = 0; i < kvList.length; i++) {
    if (kvList[i] && kvList[i].key === key) {
      return Number(kvList[i].value) || 0;
    }
  }
  return 0;
}

function getAvatarImg(url) {
  if (!url) return null;
  if (avatarCache[url]) return avatarCache[url];
  const img = wx.createImage();
  const entry = { img, loaded: false };
  avatarCache[url] = entry;
  img.onload = () => {
    entry.loaded = true;
    render();
  };
  img.src = url;
  return entry;
}

function fetchFriends() {
  loadState = 'loading';
  render();

  if (typeof wx.getFriendCloudStorage !== 'function') {
    friendsData = [];
    loadState = 'ready';
    render();
    return;
  }

  wx.getFriendCloudStorage({
    keyList: ['clearedLevels', 'bestStreak', 'totalPots'],
    success: (res) => {
      const list = Array.isArray(res && res.data) ? res.data : [];
      const mapped = list.map((u) => ({
        openid: u.openid || '',
        nickname: u.nickname || '微信好友',
        avatarUrl: u.avatarUrl || '',
        cleared: parseKV(u.KVDataList, 'clearedLevels'),
        streak: parseKV(u.KVDataList, 'bestStreak'),
        pots: parseKV(u.KVDataList, 'totalPots')
      }));

      mapped.sort((a, b) => {
        if (b.cleared !== a.cleared) return b.cleared - a.cleared;
        if (b.pots !== a.pots) return b.pots - a.pots;
        return b.streak - a.streak;
      });

      friendsData = mapped;
      loadState = 'ready';
      render();
    },
    fail: () => {
      friendsData = [];
      loadState = 'error';
      render();
    }
  });
}

function getRows() {
  if (friendsData.length > 0) return friendsData;
  return [
    {
      isSelfFallback: true,
      nickname: selfStats.name || '我',
      avatarUrl: '',
      cleared: selfStats.cleared || 0,
      streak: selfStats.streak || 0,
      pots: selfStats.pots || 0
    }
  ];
}

function render() {
  const cw = sharedCanvas.width || logicalW;
  const ch = sharedCanvas.height || logicalH;
  const sx = cw / Math.max(1, logicalW);
  const sy = ch / Math.max(1, logicalH);

  ctx.setTransform(sx, 0, 0, sy, 0, 0);
  ctx.clearRect(0, 0, logicalW, logicalH);

  if (loadState === 'loading') {
    ctx.fillStyle = '#7A6756';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('正在加载微信好友排行…', logicalW / 2, logicalH / 2);
    return;
  }

  const rows = getRows();
  const rowH = 60;
  const gap = 8;
  const hasFooterHint = friendsData.length <= 1;
  const totalContentH = 4 + rows.length * (rowH + gap) + (hasFooterHint ? 42 : 4);
  const maxScroll = Math.max(0, totalContentH - logicalH);
  scrollY = Math.max(0, Math.min(maxScroll, scrollY));

  const padLeft = 2;
  const padRight = maxScroll > 0 ? 11 : 2;
  const cardW = logicalW - padLeft - padRight;

  let cy = 4 - scrollY;

  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    if (cy + rowH >= -4 && cy <= logicalH + 4) {
      const rank = i + 1;
      const titleText = getLevelRankTitle(r.cleared);
      roundRect(ctx, padLeft, cy, cardW, rowH, 14);
      ctx.fillStyle = rank === 1 ? 'rgba(255, 248, 222, 0.96)' : 'rgba(250, 244, 234, 0.94)';
      ctx.fill();
      ctx.strokeStyle = rank === 1 ? '#F2BE42' : '#EAE0CE';
      ctx.lineWidth = rank === 1 ? 1.8 : 1.1;
      ctx.stroke();

      // Rank badge
      const medal = rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : `#${rank}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#8A6947';
      ctx.font = rank <= 3 ? '17px sans-serif' : 'bold 12.5px sans-serif';
      ctx.fillText(medal, padLeft + 21, cy + rowH / 2);

      // True circular 1:1 friend avatar
      const avX = padLeft + 52;
      const avY = cy + rowH / 2;
      const avR = 18;
      ctx.save();
      ctx.beginPath();
      ctx.arc(avX, avY, avR, 0, Math.PI * 2);
      ctx.fillStyle = '#EFE6D8';
      ctx.fill();
      ctx.clip();
      const av = getAvatarImg(r.avatarUrl);
      if (av && av.loaded) {
        ctx.drawImage(av.img, avX - avR, avY - avR, avR * 2, avR * 2);
      } else {
        ctx.fillStyle = '#1D6FD8';
        ctx.font = '16px sans-serif';
        ctx.fillText('💎', avX, avY + 1);
      }
      ctx.restore();

      ctx.beginPath();
      ctx.arc(avX, avY, avR, 0, Math.PI * 2);
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // Name (truncated neatly so never collides with right score)
      ctx.textAlign = 'left';
      ctx.fillStyle = '#3B2B20';
      ctx.font = 'bold 13px sans-serif';
      const maxNameW = Math.max(70, cardW - 156);
      let displayName = r.nickname || '微信好友';
      while (displayName.length > 1 && ctx.measureText(displayName).width > maxNameW) {
        displayName = displayName.slice(0, -1);
      }
      if (displayName !== (r.nickname || '微信好友')) displayName += '…';
      ctx.fillText(displayName, padLeft + 78, cy + 20);

      // Per-level unique title badge pill + streak!
      const pillX = padLeft + 78;
      const pillY = cy + 32;
      ctx.font = 'bold 10px sans-serif';
      const pillTxt = `👑 ${titleText}`;
      const pillW = Math.min(maxNameW, ctx.measureText(pillTxt).width + 12);
      roundRect(ctx, pillX, pillY, pillW, 18, 9);
      ctx.fillStyle = rank === 1 ? '#FEF08A' : '#E0EEFF';
      ctx.fill();
      ctx.fillStyle = rank === 1 ? '#92400E' : '#1D4ED8';
      ctx.textAlign = 'left';
      ctx.fillText(pillTxt, pillX + 6, pillY + 9.5);

      // Right-aligned cleared level + streak
      ctx.textAlign = 'right';
      ctx.fillStyle = '#248A4E';
      ctx.font = 'bold 13px sans-serif';
      ctx.fillText(`第 ${r.cleared} 关`, padLeft + cardW - 10, cy + 22);
      ctx.fillStyle = '#8B735B';
      ctx.font = '10px sans-serif';
      ctx.fillText(`🔥 ${r.streak}连胜`, padLeft + cardW - 10, cy + 41);
    }
    cy += rowH + gap;
  }

  if (hasFooterHint) {
    ctx.fillStyle = '#8B7763';
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const note =
      loadState === 'error'
        ? '使用正式 AppID 发布后将自动拉取微信好友排行'
        : '快点下方邀请微信好友一起冲榜吧！';
    ctx.fillText(note, logicalW / 2, Math.min(logicalH - 16, cy + 18));
  }

  // Accurate proportional scrollbar thumb when list overflows!
  if (maxScroll > 0) {
    const trackX = logicalW - 6;
    const trackH = logicalH - 8;
    const thumbH = Math.max(30, (logicalH / totalContentH) * trackH);
    const thumbY = 4 + (scrollY / maxScroll) * (trackH - thumbH);
    roundRect(ctx, trackX, 4, 4.5, trackH, 3);
    ctx.fillStyle = 'rgba(218, 234, 250, 0.8)';
    ctx.fill();
    roundRect(ctx, trackX, thumbY, 4.5, thumbH, 3);
    ctx.fillStyle = 'rgba(45, 156, 219, 0.72)';
    ctx.fill();
  }
}

wx.onMessage((msg) => {
  if (!msg || typeof msg !== 'object') return;
  if (msg.type === 'showFriendsRank') {
    logicalW = msg.width || 320;
    logicalH = msg.height || 300;
    scrollY = 0;
    if (msg.selfStats) selfStats = msg.selfStats;
    fetchFriends();
  } else if (msg.type === 'scrollDelta') {
    scrollY += Number(msg.dy) || 0;
    render();
  }
});
