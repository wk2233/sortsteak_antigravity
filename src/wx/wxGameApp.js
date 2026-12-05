import {
  COLORS,
  COLOR_ORDER,
  DEFAULT_THEME,
  THEMES,
  THEME_ORDER,
  MECHANIC_LABELS,
  DEFAULT_INVENTORY,
  BOOSTER_PRICES,
  CHECKIN_REWARDS,
  DAILY_TASKS,
  ACHIEVEMENTS,
  COLLECTION_STAR_THRESHOLDS,
  STORAGE_KEY,
  MAX_EXTRA_ROPES,
  DAILY_PLAY_LIMIT,
  PLAY_REFILL_DIAMOND_COST,
  SHARE_PLAY_REFILL_AMOUNT,
  STARTING_DIAMONDS,
  getLevelRankTitle
} from '../engine/constants.js';
import {
  createGameState,
  getMovableSegment,
  canMove,
  getValidTargets,
  applyMove,
  applyUndo,
  applyExtraRope,
  applyShuffle
} from '../engine/gameEngine.js';
import { getHintMove, isDeadlockedLoop } from '../engine/solver.js';
import { getLevelConfig } from '../levels/levelCatalog.js';
import { audioEngine } from '../audio/audioEngine.js';
import { wxAdapter } from '../services/wxAdapter.js';
import {
  normalizeMeta,
  recordPotCollected,
  recordBoardCascadeStats,
  recordLevelCleared,
  recordBoosterUsed,
  recordShareCompleted,
  canClaimCheckinToday,
  getNextCheckinDay,
  claimCheckin,
  getDailyActivityPoints,
  claimDailyTask,
  claimDailyActivityChest,
  getAchievementProgress,
  claimAchievement,
  getFlowerStarLevel,
  getDiscoveredColorCount,
  claimCollectionStarReward,
  buildLeaderboardEntries,
  getNotificationBadges,
  isThemeUnlocked,
  getThemeAdProgress,
  purchaseThemeWithCoins,
  unlockThemeByAdStep,
  getPuzzleGalleryState,
  grantNextPuzzlePiece,
  getRemainingDailyPlays,
  consumeDailyPlay,
  refillDailyPlayWithDiamonds,
  refillDailyPlayWithShare,
  computeLevelClearDiamonds
} from '../meta/metaSystem.js';
import { resolveLevelTutorialStep } from '../ui/tutorialGuide.js';
import {
  setSpriteAtlas,
  drawRoundRect,
  drawWoodenShelf,
  drawHollySprig,
  drawBraidedRope,
  drawContainer,
  drawItem,
  drawWoodenBox,
  drawPointerHand
} from './wxCanvasSprites.js';
import { SPRITE_ATLAS_PATH } from './spriteAtlasMap.js';
import { drawBrickPuzzleBoard } from './wxBrickPuzzle.js';

function easeOutCubic(t) {
  return 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3);
}

function easeInOutQuad(t) {
  const x = Math.max(0, Math.min(1, t));
  return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
}

export class WxGameApp {
  constructor(wxApi = typeof wx !== 'undefined' ? wx : null) {
    this.wx = wxApi;
    this.canvas = this.wx.createCanvas();
    this.ctx = this.canvas.getContext('2d');

    this._initViewport();
    this.save = this._loadSave();
    audioEngine.setMuted(Boolean(this.save.muted));
    audioEngine.setTheme(this.save.theme);

    this.screen = 'home'; // 'home' | 'play'
    this.state = null;
    this.selected = null;
    this.hintMove = null;
    this.activeGuide = null;
    this.tutorialStepIndex = 0;
    this.tutorialForce = false;
    this.lastMove = null;
    this.comboCount = 0;
    this.lastCollectAt = 0;
    this.lastWinBaseReward = 0;
    this.winTripleClaimed = false;
    this.lastPuzzleGain = null;

    // Active modal & non-blocking bottom stuck banner state
    this.modal = null; // null | { type, boosterKey?, scrollY, maxScrollY }
    this.stuckBanner = null; // null | { isLoop } — compact bottom bar, NEVER covers the flowers!
    this.toast = null; // null | { text, untilMs }
    this.achBanner = null; // null | { icon, title, desc, untilMs }
    this._openDataCtx = null;
    this._openDataSize = null;

    // Touch & scroll tracking (strict single-finger lock!)
    this.activeTouchId = null;
    this.drag = null;
    this.modalScroll = null;

    // 60fps animation layers
    this.now = Date.now();
    this.hitRegions = [];
    this.particles = [];
    this.floatTexts = [];
    this.bloomRings = [];
    this.flyingCoins = [];
    this.flightAnim = null;
    this.collectAnims = []; // active gather-into-pot choreographies
    this.colSlideOffsets = new Map(); // slot.uid -> { dx, startMs, durMs }
    this.landAnims = new Map(); // item.id -> startMs
    this.shakeSlot = null; // { idx, startMs }
    this.isAnimating = false;
    this.snowflakes = Array.from({ length: 24 }, () => ({
      x: Math.random() * this.w,
      y: Math.random() * this.h,
      r: 1.4 + Math.random() * 2.2,
      vy: 0.35 + Math.random() * 0.55,
      vx: (Math.random() - 0.5) * 0.25,
      alpha: 0.32 + Math.random() * 0.42
    }));

    // Background garden image + pre-baked retina SVG sprite atlas
    this.bgImg = null;
    this.bgLoaded = false;
    this._loadHomeBg();
    this._loadSpriteAtlas();

    this._bindTouchEvents();
    wxAdapter.enableShareMenu(() => {
      const t = THEMES[this.save.theme] || THEMES[DEFAULT_THEME];
      return `💎 我已在《${t.name}》连胜 ${this.save.streak} 关，快来挑战我！`;
    });

    this.loadLevel(this.save.currentLevel || 1, { stayOnHome: true });
    this._startLoop();
  }

  _initViewport() {
    const winInfo =
      typeof this.wx.getWindowInfo === 'function'
        ? this.wx.getWindowInfo()
        : this.wx.getSystemInfoSync();

    this.w = winInfo.windowWidth || 375;
    this.h = winInfo.windowHeight || 667;
    this.dpr = Math.min(winInfo.pixelRatio || 2, 3);
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    // Respect iOS notch + WeChat top-right capsule button!
    let topSafe = (winInfo.safeArea && winInfo.safeArea.top) || winInfo.statusBarHeight || 24;
    let capsuleBottom = topSafe + 40;
    let capsuleLeft = this.w - 102;
    try {
      if (typeof this.wx.getMenuButtonBoundingClientRect === 'function') {
        const cap = this.wx.getMenuButtonBoundingClientRect();
        if (cap && cap.bottom > 0) {
          topSafe = Math.max(topSafe, cap.top);
          capsuleBottom = cap.bottom;
          capsuleLeft = cap.left;
        }
      }
    } catch {
      // ignore
    }
    this.safeTop = topSafe;
    this.headerBottom = capsuleBottom + 8;
    this.capsuleLeft = capsuleLeft;
    this.safeBottom =
      winInfo.safeArea && winInfo.safeArea.bottom
        ? Math.max(0, this.h - winInfo.safeArea.bottom)
        : 12;
  }

  _loadHomeBg() {
    try {
      if (typeof this.wx.createImage === 'function') {
        const img = this.wx.createImage();
        img.onload = () => {
          this.bgImg = img;
          this.bgLoaded = true;
        };
        img.src = 'assets/home-garden-bg.jpg';
      }
    } catch {
      // fallback gradient
    }
  }

  _loadSpriteAtlas() {
    try {
      if (typeof this.wx.createImage === 'function') {
        const atlas = this.wx.createImage();
        atlas.onload = () => {
          setSpriteAtlas(atlas);
        };
        atlas.src = SPRITE_ATLAS_PATH;
      }
    } catch {
      // fallback vector shapes
    }
  }

  _loadSave() {
    const defaults = {
      currentLevel: 1,
      maxLevelReached: 1,
      clearedLevels: [],
      streak: 0,
      coins: STARTING_DIAMONDS,
      theme: DEFAULT_THEME,
      muted: false,
      inventory: { ...DEFAULT_INVENTORY },
      meta: normalizeMeta(null)
    };
    try {
      const raw = wxAdapter.getStorage(STORAGE_KEY);
      if (!raw) return defaults;
      const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
      const wasPreV3 = !parsed.meta || !parsed.meta.jewelDefaultV3;
      const nextTheme =
        wasPreV3 && (!parsed.theme || parsed.theme === 'garden')
          ? DEFAULT_THEME
          : parsed.theme || DEFAULT_THEME;
      return {
        ...defaults,
        ...parsed,
        theme: nextTheme,
        inventory: { ...DEFAULT_INVENTORY, ...(parsed.inventory || {}) },
        meta: normalizeMeta(parsed.meta)
      };
    } catch {
      return defaults;
    }
  }

  _persistSave() {
    wxAdapter.setStorage(STORAGE_KEY, JSON.stringify(this.save));
  }

  /**
   * Computes exact modal shell geometry:
   * - Home Lobby (`screen === 'home'`) & full Puzzle Gallery: normally centered on screen!
   * - In-Game (`screen === 'play'`): semi-transparent & positioned lower so upper shelf/items stay visible!
   */
  _getModalMetrics(modalType = this.modal ? this.modal.type : '') {
    const isCentered = this.screen === 'home' || modalType === 'puzzle';
    const cardW = Math.min(this.w - 24, 376);
    const maxCardH = isCentered
      ? Math.min(Math.round(this.h * 0.76), 540)
      : Math.min(Math.round(this.h * 0.62), 430);
    const headerH = 50;
    const cardX = (this.w - cardW) / 2;
    const cardY = isCentered
      ? Math.max(this.safeTop + 14, Math.round((this.h - maxCardH) / 2))
      : this.h - this.safeBottom - maxCardH - 12;
    const bodyX = cardX + 14;
    const bodyY = cardY + headerH + 10;
    const bodyW = cardW - 28;
    const bodyH = maxCardH - headerH - 20;
    return { isCentered, cardW, maxCardH, headerH, cardX, cardY, bodyX, bodyY, bodyW, bodyH };
  }

  _openFriendsLeaderboard() {
    const cleared = Math.max((this.save.clearedLevels || []).length, (this.save.maxLevelReached || 1) - 1);
    wxAdapter.syncCloudScore({
      cleared,
      streak: Math.max(this.save.streak || 0, this.save.meta.stats.bestStreak || 0),
      pots: this.save.meta.stats.totalPots || 0
    });
    this.modal = { type: 'leaderboard', scrollY: 0, maxScrollY: 0 };
    const odc = wxAdapter.getOpenDataContext();
    this._openDataCtx = odc;
    if (odc && odc.canvas && typeof odc.postMessage === 'function') {
      const m = this._getModalMetrics('leaderboard');
      const rankW = m.bodyW;
      const rankH = Math.max(150, m.bodyH - 54);
      this._openDataSize = { w: rankW, h: rankH };
      try {
        // CRITICAL WeChat rule: sharedCanvas dimensions MUST be set from the Main Domain!
        odc.canvas.width = Math.round(rankW * this.dpr);
        odc.canvas.height = Math.round(rankH * this.dpr);
        odc.postMessage({
          type: 'showFriendsRank',
          width: rankW,
          height: rankH,
          selfStats: {
            name: this.save.meta.playerName || '我',
            cleared,
            streak: Math.max(this.save.streak || 0, this.save.meta.stats.bestStreak || 0),
            pots: this.save.meta.stats.totalPots || 0
          }
        });
      } catch {
        this._openDataCtx = null;
      }
    }
  }

  _openPuzzleGallery({ fromWin = false, puzzleGain = null, winReward = 0 } = {}) {
    const gallery = getPuzzleGalleryState(this.save);
    const activeIdx = puzzleGain ? puzzleGain.puzzleIndex : gallery.activeIndex;
    this.modal = {
      type: 'puzzle',
      scrollY: 0,
      maxScrollY: 0,
      puzzleIndex: activeIdx,
      fromWin,
      winReward,
      highlightCell: puzzleGain && puzzleGain.granted ? puzzleGain.cellIndex : -1,
      animStartMs: Date.now(),
      justCompleted: Boolean(puzzleGain && puzzleGain.justCompleted),
      completeBonus: puzzleGain ? puzzleGain.completeBonus || 0 : 0,
      nextLevelNum: this.state ? this.state.levelNumber + 1 : this.save.currentLevel || 1
    };
  }

  /**
   * Starts a level while enforcing the 10-play daily limit.
   * When plays run out, opens the `playLimit` modal (Share for +3 plays or spend 3 diamonds).
   */
  _tryStartPlay(levelNumber, { forceTutorial = false } = {}) {
    const res = consumeDailyPlay(this.save);
    if (!res.ok) {
      audioEngine.playInvalid();
      this.modal = {
        type: 'playLimit',
        pendingLevel: levelNumber,
        scrollY: 0,
        maxScrollY: 0
      };
      return false;
    }
    this._persistSave();
    this.loadLevel(levelNumber, { stayOnHome: false, forceTutorial });
    return true;
  }

  showToast(text, duration = 2200) {
    this.toast = { text, untilMs: Date.now() + Math.max(650, Math.round(duration * 0.5)) };
  }

  _notifyNewAchievements(list) {
    if (!list || list.length === 0) return;
    const first = list[0];
    this.achBanner = {
      icon: first.icon,
      title: `成就解锁：${first.title}`,
      desc: `前往成就馆领取 +${first.rewardCoins} 💎`,
      untilMs: Date.now() + 3400
    };
    audioEngine.playClaim();
    wxAdapter.vibrate('medium');
  }

  loadLevel(levelNumber, { stayOnHome = false, forceTutorial = false } = {}) {
    const cfg = getLevelConfig(levelNumber);
    this.state = createGameState(cfg);
    this.selected = null;
    this.hintMove = null;
    this.activeGuide = null;
    this.tutorialStepIndex = 0;
    this.tutorialForce = forceTutorial;
    this.lastMove = null;
    this.comboCount = 0;
    this.lastCollectAt = 0;
    this.collectAnims = [];
    this.flightAnim = null;
    this.colSlideOffsets.clear();
    this.isAnimating = false;
    this.stuckBanner = null;
    this.drag = null;
    this.activeTouchId = null;

    this.save.currentLevel = this.state.levelNumber;
    if (this.state.levelNumber > this.save.maxLevelReached) {
      this.save.maxLevelReached = this.state.levelNumber;
    }
    this._persistSave();

    if (!stayOnHome) {
      this.screen = 'play';
      this.modal = null;
      this._maybeShowTutorialGuide();
    }
  }

  _maybeShowTutorialGuide() {
    if (this.screen !== 'play' || !this.state || this.state.status !== 'playing') {
      this.activeGuide = null;
      return;
    }
    const step = resolveLevelTutorialStep(
      this.state,
      this.tutorialStepIndex,
      this.save.meta.seenTutorials || {},
      { force: this.tutorialForce }
    );
    this.activeGuide = step ? { ...step, startMs: Date.now() } : null;
  }

  // ==================== BOARD GEOMETRY ====================

  _computeBoardLayout(slots = this.state ? this.state.slots : []) {
    const topBarBottom = this.headerBottom + 56;
    const bottomDockTop = this.h - this.safeBottom - 84;
    const availH = Math.max(240, bottomDockTop - topBarBottom);
    const slotCount = Math.max(1, slots.length);
    const cap = this.state ? this.state.capacity : 5;

    const potH = slotCount >= 6 ? 54 : 60;
    const itemGap = 5;
    const baseItemSize = slotCount >= 7 ? 38 : slotCount >= 6 ? 42 : 48;
    const maxItemByH = Math.floor((availH - potH - 76 - (cap - 1) * itemGap) / cap);
    const itemSize = Math.max(32, Math.min(baseItemSize, maxItemByH));

    const colGap = slotCount >= 6 ? 4 : slotCount === 5 ? 6 : 10;
    const maxColW = Math.min(78, Math.floor((this.w - 24 - (slotCount - 1) * colGap) / slotCount));
    const totalW = slotCount * maxColW + (slotCount - 1) * colGap;
    const startX = (this.w - totalW) / 2;

    const shelfY = topBarBottom + potH + 10;
    const ropeTopY = shelfY + 18;
    const firstItemY = ropeTopY + 16;
    const slotsH = cap * itemSize + (cap - 1) * itemGap;

    const cols = slots.map((slot, idx) => {
      const cx = startX + idx * (maxColW + colGap) + maxColW / 2;
      return {
        idx,
        uid: slot.uid,
        cx,
        x: cx - maxColW / 2,
        w: maxColW,
        potBottomY: shelfY + 4,
        ropeTopY,
        firstItemY,
        itemSize,
        itemGap,
        slotsH
      };
    });

    return {
      topBarBottom,
      bottomDockTop,
      shelfX: 12,
      shelfY,
      shelfW: this.w - 24,
      shelfH: 20,
      potH,
      itemSize,
      itemGap,
      slotsH,
      cols
    };
  }

  // ==================== TOUCH EVENTS (STRICT SINGLE-FINGER LOCK) ====================

  _bindTouchEvents() {
    this.wx.onTouchStart((e) => {
      const t = (e.changedTouches && e.changedTouches[0]) || (e.touches && e.touches[0]);
      if (!t) return;
      if (this.activeTouchId !== null) return; // Strict single-finger lock!
      this.activeTouchId = t.identifier !== undefined ? t.identifier : 0;
      this._onTouchDown(t.clientX, t.clientY);
    });

    this.wx.onTouchMove((e) => {
      if (this.activeTouchId === null) return;
      const list = e.changedTouches || e.touches || [];
      const t = Array.from(list).find(
        (pt) => (pt.identifier !== undefined ? pt.identifier : 0) === this.activeTouchId
      );
      if (!t) return;
      this._onTouchMove(t.clientX, t.clientY);
    });

    const onEnd = (e) => {
      if (this.activeTouchId === null) return;
      const list = e.changedTouches || [];
      const t = Array.from(list).find(
        (pt) => (pt.identifier !== undefined ? pt.identifier : 0) === this.activeTouchId
      );
      if (!t && (e.touches && e.touches.length > 0)) return;
      this.activeTouchId = null;
      this._onTouchUp(t ? t.clientX : 0, t ? t.clientY : 0);
    };

    this.wx.onTouchEnd(onEnd);
    this.wx.onTouchCancel(() => {
      this.activeTouchId = null;
      this.drag = null;
      this.modalScroll = null;
    });
  }

  _hitTest(x, y) {
    for (let i = this.hitRegions.length - 1; i >= 0; i--) {
      const r = this.hitRegions[i];
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) {
        return r;
      }
    }
    return null;
  }

  _onTouchDown(x, y) {
    // 1. Modal open -> prepare scroll or tap
    if (this.modal) {
      this.modalScroll = {
        startX: x,
        startY: y,
        lastY: y,
        moved: false
      };
      return;
    }

    // 3. Home Lobby
    if (this.screen === 'home') {
      const hit = this._hitTest(x, y);
      if (hit && hit.onTap) hit.onTap();
      return;
    }

    // 4. Gameplay UI buttons (top bar / boosters / guide skip)
    const uiHit = this._hitTest(x, y);
    if (uiHit && uiHit.onTap) {
      uiHit.onTap();
      return;
    }

    // 5. Gameplay Board Interaction
    if (this.isAnimating || !this.state || this.state.status === 'won') return;
    const layout = this._computeBoardLayout();
    const col = this._findColAt(layout, x, y);
    if (!col) return;

    const slot = this.state.slots[col.idx];
    if (!slot) return;

    // Determine exact clicked flower index
    let pickIdx = -1;
    if (slot.items.length > 0) {
      const step = col.itemSize + col.itemGap;
      const relIdx = Math.floor((y - col.firstItemY) / step);
      if (relIdx >= 0 && relIdx < slot.items.length) {
        pickIdx = relIdx;
      } else {
        pickIdx = slot.items.length - 1;
      }
    }

    const seg = pickIdx >= 0 ? getMovableSegment(slot, pickIdx) : { movable: false };
    this.drag = {
      srcIdx: col.idx,
      pickIdx,
      startX: x,
      startY: y,
      curX: x,
      curY: y,
      lastX: x,
      tilt: 0,
      canDrag: seg.movable && this.selected === null,
      active: false,
      seg,
      hoverIdx: null
    };
  }

  _onTouchMove(x, y) {
    if (this.modal && this.modalScroll) {
      const dy = y - this.modalScroll.lastY;
      if (Math.abs(y - this.modalScroll.startY) > 6) {
        this.modalScroll.moved = true;
      }
      if (this.modalScroll.moved) {
        if (
          this.modal.type === 'leaderboard' &&
          this._openDataCtx &&
          typeof this._openDataCtx.postMessage === 'function'
        ) {
          // Forward exact touch scroll delta directly to Open Data Context!
          try {
            this._openDataCtx.postMessage({ type: 'scrollDelta', dy: -dy });
          } catch {
            // ignore
          }
        } else if (this.modal.maxScrollY > 0) {
          this.modal.scrollY = Math.max(
            0,
            Math.min(this.modal.maxScrollY, (this.modal.scrollY || 0) - dy)
          );
        }
      }
      this.modalScroll.lastY = y;
      return;
    }

    if (!this.drag || !this.drag.canDrag) return;
    const dist = Math.hypot(x - this.drag.startX, y - this.drag.startY);
    if (!this.drag.active) {
      if (dist < 7) return;
      this.drag.active = true;
      this.hintMove = null;
      audioEngine.playSelect();
      wxAdapter.vibrate('light');
    }

    const vx = x - this.drag.lastX;
    this.drag.lastX = x;
    this.drag.curX = x;
    this.drag.curY = y;
    this.drag.tilt = Math.max(-0.24, Math.min(0.24, vx * 0.014));

    const layout = this._computeBoardLayout();
    const hovered = this._findColAt(layout, x, y);
    this.drag.hoverIdx = hovered ? hovered.idx : null;
  }

  _onTouchUp(x, y) {
    if (this.modal && this.modalScroll) {
      const wasDrag = this.modalScroll.moved;
      this.modalScroll = null;
      if (!wasDrag) {
        const hit = this._hitTest(x, y);
        if (hit && hit.onTap) hit.onTap();
      }
      return;
    }

    if (!this.drag) return;
    const d = this.drag;
    this.drag = null;

    if (d.active) {
      const layout = this._computeBoardLayout();
      const targetCol = this._findColAt(layout, x, y);
      if (targetCol && targetCol.idx !== d.srcIdx) {
        const check = canMove(this.state, d.srcIdx, d.pickIdx, targetCol.idx);
        if (check.valid) {
          this._executeMove(d.srcIdx, d.pickIdx, targetCol.idx, { skipFlight: true });
          return;
        }
        audioEngine.playInvalid();
        wxAdapter.vibrate('light');
        if (check.reason === 'not_enough_space') {
          this.showToast('绳子剩余空位不够放下这串元素！');
        } else if (check.reason === 'target_locked') {
          this.showToast('📦 该列被木盒封住了，先集齐指定容器解锁！');
        } else if (check.reason === 'color_mismatch') {
          this.showToast('🎨 颜色不匹配，请放到同色或浅白空位上！');
        }
      }
      return;
    }

    // Tap mode
    this._handleSlotTap(d.srcIdx, d.pickIdx);
  }

  _findColAt(layout, x, y) {
    if (y < layout.shelfY - 70 || y > layout.bottomDockTop) return null;
    for (const c of layout.cols) {
      if (x >= c.x - 4 && x <= c.x + c.w + 4) return c;
    }
    return null;
  }

  _handleSlotTap(slotIdx, pickIdx) {
    const slot = this.state.slots[slotIdx];
    if (!slot) return;

    if (slot.boxLock) {
      audioEngine.playInvalid();
      const c = COLORS[slot.boxLock.color] || COLORS.red;
      this.showToast(`📦 集齐 1 份「${c.name}」即可解锁木盒！`);
      return;
    }

    if (this.selected === null) {
      if (pickIdx < 0) return;
      const seg = getMovableSegment(slot, pickIdx);
      if (!seg.movable) {
        audioEngine.playInvalid();
        if (seg.reason === 'mystery_blocked') {
          this.showToast('❓ 灰花必须成为绳上最后一朵才会显色！');
        }
        return;
      }
      this.selected = { slotIdx, pickIdx };
      audioEngine.playSelect();
      wxAdapter.vibrate('light');
      return;
    }

    if (this.selected.slotIdx === slotIdx) {
      if (pickIdx >= 0 && pickIdx !== this.selected.pickIdx && getMovableSegment(slot, pickIdx).movable) {
        this.selected = { slotIdx, pickIdx };
        audioEngine.playSelect();
        return;
      }
      this.selected = null;
      audioEngine.playCancel();
      return;
    }

    const check = canMove(this.state, this.selected.slotIdx, this.selected.pickIdx, slotIdx);
    if (check.valid) {
      const { slotIdx: srcIdx, pickIdx: srcPick } = this.selected;
      this.selected = null;
      this.hintMove = null;
      this._executeMove(srcIdx, srcPick, slotIdx, { skipFlight: false });
      return;
    }

    if (check.reason === 'color_mismatch' && pickIdx >= 0 && getMovableSegment(slot, pickIdx).movable) {
      this.selected = { slotIdx, pickIdx };
      audioEngine.playSelect();
      return;
    }

    audioEngine.playInvalid();
    this.showToast('🎨 无法放到该位置，请放到同色或浅白空位！');
    this.selected = null;
  }

  // ==================== MOVE EXECUTION & JUICY ANIMATIONS ====================

  _executeMove(srcIdx, pickIdx, dstIdx, { skipFlight = false } = {}) {
    if (this.isAnimating) return;

    const prevGuide = this.activeGuide;
    this.activeGuide = null;
    this.stuckBanner = null;

    const preLayout = this._computeBoardLayout();
    const preColsByUid = new Map(preLayout.cols.map((c) => [c.uid, c]));
    const preSrcCol = preLayout.cols[srcIdx];
    const preDstCol = preLayout.cols[dstIdx];
    const preDstLen = this.state.slots[dstIdx].items.length;

    const result = applyMove(this.state, srcIdx, pickIdx, dstIdx);
    if (!result.ok) return;

    this.lastMove = { srcIdx, dstIdx };
    const startMs = Date.now();

    const afterLand = () => {
      audioEngine.playPlace(result.moved.items.length);
      wxAdapter.vibrate('light');
      const now = Date.now();
      for (const it of result.moved.items) {
        this.landAnims.set(it.id, now);
      }

      if (result.revealed.length > 0) {
        audioEngine.playReveal();
      }

      const cascadeAchs = recordBoardCascadeStats(this.save, {
        revealedCount: result.revealed.length,
        unlockedBoxesCount: result.unlockedBoxes.length
      });
      if (cascadeAchs.length > 0) {
        this._persistSave();
        this._notifyNewAchievements(cascadeAchs);
      }

      // Trigger Gather-Into-Pot animations for collected pots!
      if (result.collected.length > 0) {
        const postLayout = this._computeBoardLayout();
        // Smooth FLIP slide for remaining columns + off-screen right slide-in for queued pots
        const slidSet = new Set(result.slidIn.map((x) => x.slotUid));
        for (const postCol of postLayout.cols) {
          if (slidSet.has(postCol.uid)) {
            this.colSlideOffsets.set(postCol.uid, {
              dx: this.w - postCol.x + 30,
              startMs: now + 780,
              durMs: 520
            });
          } else {
            const preCol = preColsByUid.get(postCol.uid);
            if (preCol && Math.abs(preCol.cx - postCol.cx) > 1.5) {
              this.colSlideOffsets.set(postCol.uid, {
                dx: preCol.cx - postCol.cx,
                startMs: now + 780,
                durMs: 480
              });
            }
          }
        }

        result.collected.forEach((colEvt, cOrder) => {
          const preCol = preColsByUid.get(colEvt.slotUid) || preDstCol;
          const tNow = Date.now();
          if (this.lastCollectAt > 0 && tNow - this.lastCollectAt <= 12000) {
            this.comboCount += 1;
          } else {
            this.comboCount = 1;
          }
          this.lastCollectAt = tNow;

          const comboBonus = this.comboCount >= 3 ? 1 : 0;
          if (comboBonus > 0) this.save.coins += comboBonus;

          const achs = recordPotCollected(this.save, colEvt.color, { combo: this.comboCount });
          this._persistSave();
          if (achs.length > 0) this._notifyNewAchievements(achs);

          const baseDelay = cOrder * 220;
          this.collectAnims.push({
            colEvt,
            cx: preCol.cx,
            potBottomY: preCol.potBottomY,
            ropeTopY: preCol.ropeTopY,
            firstItemY: preCol.firstItemY,
            itemSize: preCol.itemSize,
            itemGap: preCol.itemGap,
            combo: this.comboCount,
            comboBonus,
            startMs: now + baseDelay,
            bloomTriggered: false,
            ticksPlayed: 0
          });
        });

        // Wooden box splinter particles
        for (const b of result.unlockedBoxes) {
          const bCol = preColsByUid.get(b.slotUid);
          if (bCol) {
            audioEngine.playUnlock();
            wxAdapter.vibrate('medium');
            this._spawnWoodSplinters(bCol.cx, bCol.firstItemY + bCol.slotsH / 2);
          }
        }
        if (result.unlockedBoxes.length > 0) {
          this.showToast('📦 木盒子碎裂解锁，露出整串新元素！');
        } else if (result.slidIn.length > 0) {
          this.showToast('🪴 已收走，右侧滑入新容器！');
        }
      }

      // Tutorial advancement
      if (prevGuide && !prevGuide.isHint) {
        if (
          this.state.status === 'playing' &&
          prevGuide.totalSteps > 1 &&
          prevGuide.stepIndex + 1 < prevGuide.totalSteps
        ) {
          this.tutorialStepIndex = prevGuide.stepIndex + 1;
          setTimeout(() => this._maybeShowTutorialGuide(), 120);
        } else {
          if (prevGuide.key) {
            this.save.meta.seenTutorials[prevGuide.key] = true;
            this._persistSave();
          }
          this.tutorialForce = false;
        }
      }

      // Check Win / Stuck / Deadlock Loop
      if (this.state.status === 'won') {
        setTimeout(() => this._handleLevelWon(), 950);
      } else if (this.state.status === 'stuck') {
        setTimeout(() => this._openStuckModal(false), 320);
      } else if (isDeadlockedLoop(this.state)) {
        setTimeout(() => this._openStuckModal(true), 360);
      }
    };

    if (!skipFlight && preSrcCol && preDstCol) {
      const step = preSrcCol.itemSize + preSrcCol.itemGap;
      this.isAnimating = true;
      this.flightAnim = {
        items: result.moved.items,
        fromX: preSrcCol.cx,
        fromY: preSrcCol.firstItemY + pickIdx * step + preSrcCol.itemSize / 2,
        toX: preDstCol.cx,
        toY: preDstCol.firstItemY + preDstLen * step + preDstCol.itemSize / 2,
        itemSize: preDstCol.itemSize,
        startMs,
        durMs: 200,
        onDone: () => {
          this.flightAnim = null;
          this.isAnimating = false;
          afterLand();
        }
      };
    } else {
      afterLand();
    }
  }

  _handleLevelWon() {
    this.save.streak += 1;
    const reward = computeLevelClearDiamonds(
      this.state.levelNumber,
      this.state.mechanic,
      this.save.streak
    );
    this.save.coins += reward;
    this.lastWinBaseReward = reward;
    this.winTripleClaimed = false;

    if (!this.save.clearedLevels.includes(this.state.levelNumber)) {
      this.save.clearedLevels.push(this.state.levelNumber);
    }
    this.save.currentLevel = this.state.levelNumber + 1;
    if (this.state.levelNumber + 1 > this.save.maxLevelReached) {
      this.save.maxLevelReached = this.state.levelNumber + 1;
    }

    const newAchs = recordLevelCleared(this.save);
    // Grant 1 new brick puzzle piece for every level cleared!
    this.lastPuzzleGain = grantNextPuzzlePiece(this.save);
    this._persistSave();
    wxAdapter.syncCloudScore({
      cleared: Math.max(this.save.clearedLevels.length, (this.save.maxLevelReached || 1) - 1),
      streak: this.save.meta.stats.bestStreak,
      pots: this.save.meta.stats.totalPots
    });

    audioEngine.playWin();
    wxAdapter.vibrate('heavy');
    this._spawnVictoryConfetti();
    this._spawnFlyingCoins(this.w / 2, this.h / 2, 5);
    if (newAchs.length > 0) this._notifyNewAchievements(newAchs);

    const pGain = this.lastPuzzleGain;
    this.showToast(
      `🎉 过关！奖励 +${reward} 💎${pGain && pGain.granted ? ' · 自动放入积木碎片！' : ''}`,
      2600
    );
    // Automatically enter the Brick Jigsaw Puzzle collection screen after receiving rewards!
    this._openPuzzleGallery({
      fromWin: true,
      puzzleGain: this.lastPuzzleGain,
      winReward: reward
    });
  }

  _openStuckModal(isLoop = false) {
    // Non-blocking compact bottom bar so the player can inspect the entire board freely!
    this.stuckBanner = { isLoop };
  }

  // ==================== PARTICLES ====================

  _spawnPetals(x, y, colorKey, count = 24) {
    const c = COLORS[colorKey] || COLORS.red;
    const now = Date.now();
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const dist = 42 + Math.random() * 76;
      this.particles.push({
        kind: 'petal',
        x,
        y,
        dx: Math.cos(angle) * dist,
        dy: Math.sin(angle) * dist - 22,
        rot: Math.random() * Math.PI * 2,
        size: 5 + Math.random() * 5,
        color: i % 3 === 0 ? c.center : i % 2 === 0 ? c.secondary : c.primary,
        startMs: now,
        durMs: 900 + Math.random() * 220
      });
    }
  }

  _spawnWoodSplinters(x, y) {
    const shades = ['#C68B59', '#9C6338', '#E0B07E', '#7A4722', '#F4D35E'];
    const now = Date.now();
    for (let i = 0; i < 20; i++) {
      const a = Math.random() * Math.PI * 2;
      const d = 34 + Math.random() * 80;
      this.particles.push({
        kind: 'splinter',
        x,
        y,
        dx: Math.cos(a) * d,
        dy: Math.sin(a) * d + 24,
        rot: (Math.random() - 0.5) * 8,
        size: 8 + Math.random() * 6,
        color: shades[i % shades.length],
        startMs: now,
        durMs: 820
      });
    }
  }

  _spawnVictoryConfetti() {
    const palette = Object.values(COLORS).map((c) => c.primary);
    const now = Date.now();
    for (let i = 0; i < 42; i++) {
      this.particles.push({
        kind: 'confetti',
        x: Math.random() * this.w,
        y: -14 - Math.random() * 60,
        dx: (Math.random() - 0.5) * 120,
        dy: this.h + 80,
        rot: Math.random() * 10,
        size: 8 + Math.random() * 5,
        color: palette[i % palette.length],
        startMs: now + Math.random() * 350,
        durMs: 1600 + Math.random() * 700
      });
    }
  }

  _spawnFlyingCoins(fromX, fromY, count = 6) {
    const toX = this.w * 0.55;
    const toY = this.safeTop + 18;
    const now = Date.now();
    audioEngine.playCoin();
    for (let i = 0; i < count; i++) {
      this.flyingCoins.push({
        fromX: fromX + (Math.random() - 0.5) * 34,
        fromY: fromY + (Math.random() - 0.5) * 20,
        toX,
        toY,
        startMs: now + i * 55,
        durMs: 560
      });
    }
  }

  // ==================== BOOSTERS ====================

  _tryUseBooster(key, executeFn) {
    if ((this.save.inventory[key] || 0) > 0) {
      this.save.inventory[key] -= 1;
      recordBoosterUsed(this.save);
      this._persistSave();
      executeFn();
      return;
    }
    this.modal = { type: 'boosterEmpty', boosterKey: key, scrollY: 0, maxScrollY: 0 };
  }

  _handleUndo() {
    if (this.isAnimating) return;
    const res = applyUndo(this.state);
    if (!res.ok) {
      this.showToast('当前已经是第一步啦');
      return;
    }
    this.selected = null;
    this.hintMove = null;
    this.lastMove = null;
    this.activeGuide = null;
    this.stuckBanner = null;
    audioEngine.playCancel();
  }

  _handleHint() {
    if (this.isAnimating || this.state.status === 'won') return;
    const hint = getHintMove(this.state, { maxNodes: 6000, avoidReverseOf: this.lastMove });
    if (!hint.found || !hint.move || hint.deadlocked) {
      this.showToast('⚠️ 当前局面陷入死循环，建议撤销或加浅白空盆破局！');
      this._openStuckModal(true);
      return;
    }
    this._tryUseBooster('hint', () => this._showHintMove(hint));
  }

  _showHintMove(hint) {
    this.selected = null;
    this.hintMove = hint.move;
    audioEngine.playBooster();
    this.activeGuide = {
      key: 'hint',
      isHint: true,
      srcIdx: hint.move.srcIdx,
      pickIdx: hint.move.pickIdx,
      dstIdx: hint.move.dstIdx,
      text: `跟着手指拖动到目标位置${hint.optimal ? `（约 ${hint.remainingSteps} 步过关）` : ''}`,
      startMs: Date.now()
    };
  }

  _handleShuffle() {
    if (this.isAnimating || this.state.status === 'won') return;
    this._tryUseBooster('shuffle', () => this._executeShuffleFree());
  }

  _executeShuffleFree() {
    const res = applyShuffle(this.state);
    if (!res.ok) {
      this.showToast('当前可重排元素太少，试试其他道具');
      return;
    }
    this.selected = null;
    this.hintMove = null;
    this.lastMove = null;
    this.activeGuide = null;
    this.stuckBanner = null;
    audioEngine.playBooster();
    this.showToast('🔀 已打散重排！');
  }

  _handleExtraRope() {
    if (this.isAnimating || this.state.status === 'won') return;
    if (this.state.extraRopesUsed >= MAX_EXTRA_ROPES) {
      this.showToast('本关最多添加 2 只浅白空盆');
      return;
    }
    this._tryUseBooster('extraRope', () => this._executeExtraRopeFree());
  }

  _executeExtraRopeFree() {
    const preCols = new Map(this._computeBoardLayout().cols.map((c) => [c.uid, c]));
    const res = applyExtraRope(this.state);
    if (!res.ok) return;
    const now = Date.now();
    for (const postCol of this._computeBoardLayout().cols) {
      if (postCol.uid === res.slotUid) {
        this.colSlideOffsets.set(postCol.uid, { dx: -72, startMs: now, durMs: 420 });
      } else {
        const pre = preCols.get(postCol.uid);
        if (pre && Math.abs(pre.cx - postCol.cx) > 1.5) {
          this.colSlideOffsets.set(postCol.uid, { dx: pre.cx - postCol.cx, startMs: now, durMs: 420 });
        }
      }
    }
    this.selected = null;
    this.hintMove = null;
    this.lastMove = null;
    this.activeGuide = null;
    this.stuckBanner = null;
    audioEngine.playUnlock();
    wxAdapter.vibrate('medium');
    this.showToast('🤍 已在最左侧新增一只浅白空盆！');
  }

  async _handleShare() {
    const themeObj = THEMES[this.save.theme] || THEMES[DEFAULT_THEME];
    const res = await wxAdapter.shareToFriend({
      title: `💎 我已在《${themeObj.name}》连胜 ${this.save.streak} 关，快来挑战我！`
    });
    if (!res.shared) return;
    const already = this.save.meta.daily.dailyShares || 0;
    recordShareCompleted(this.save);
    if (already < 3) {
      this.save.coins += 2;
      this._spawnFlyingCoins(this.w / 2, this.h / 2, 4);
      this.showToast('📤 分享成功！奖励 +2 💎 钻石');
    } else {
      this.showToast('📤 已分享给好友！');
    }
    this._persistSave();
  }

  // ==================== MAIN RENDER LOOP (60 FPS) ====================

  _startLoop() {
    const tick = () => {
      this.now = Date.now();
      this._updateAnimations();
      this._render();
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  _updateAnimations() {
    if (this.flightAnim && this.now - this.flightAnim.startMs >= this.flightAnim.durMs) {
      const done = this.flightAnim.onDone;
      this.flightAnim = null;
      if (done) done();
    }

    // Update gather-into-pot choreography ticks & bloom burst
    for (let i = this.collectAnims.length - 1; i >= 0; i--) {
      const ca = this.collectAnims[i];
      const elapsed = this.now - ca.startMs;
      if (elapsed < 0) continue;

      const items = ca.colEvt.items || [];
      while (ca.ticksPlayed < items.length && elapsed >= ca.ticksPlayed * 80 + 30) {
        audioEngine.playGatherTick(ca.ticksPlayed);
        ca.ticksPlayed += 1;
      }

      if (!ca.bloomTriggered && elapsed >= 620) {
        ca.bloomTriggered = true;
        audioEngine.playBloom(ca.combo);
        wxAdapter.vibrate('medium');
        const c = COLORS[ca.colEvt.color] || COLORS.red;
        const themeObj = THEMES[this.save.theme] || THEMES.garden;
        this.bloomRings.push({
          x: ca.cx,
          y: ca.potBottomY - 26,
          color: c.primary,
          startMs: this.now,
          durMs: 650
        });
        this._spawnPetals(ca.cx, ca.potBottomY - 26, ca.colEvt.color, 24);
        this.floatTexts.push({
          x: ca.cx,
          y: ca.potBottomY - 40,
          text: `${themeObj.collectEmoji} ${c.name}收齐！`,
          color: c.dark,
          borderColor: c.primary,
          startMs: this.now,
          durMs: 1000
        });
        if (ca.combo >= 2) {
          this.floatTexts.push({
            x: ca.cx,
            y: ca.potBottomY - 72,
            text: `⚡ ${ca.combo}连击！+${ca.comboBonus}💎`,
            color: '#FFF',
            bgColor: '#2563EB',
            borderColor: '#BAE6FD',
            startMs: this.now,
            durMs: 1100
          });
          if (ca.comboBonus > 0) this._spawnFlyingCoins(ca.cx, ca.potBottomY - 30, 5);
        }
      }

      if (elapsed >= 1150) {
        this.collectAnims.splice(i, 1);
      }
    }

    // Prune finished particles, rings, float texts, coins
    this.particles = this.particles.filter((p) => this.now < p.startMs + p.durMs);
    this.bloomRings = this.bloomRings.filter((r) => this.now < r.startMs + r.durMs);
    this.floatTexts = this.floatTexts.filter((f) => this.now < f.startMs + f.durMs);
    this.flyingCoins = this.flyingCoins.filter((c) => this.now < c.startMs + c.durMs);

    for (const [uid, anim] of this.colSlideOffsets.entries()) {
      if (this.now >= anim.startMs + anim.durMs) this.colSlideOffsets.delete(uid);
    }
    for (const [id, st] of this.landAnims.entries()) {
      if (this.now >= st + 360) this.landAnims.delete(id);
    }
    if (this.shakeSlot && this.now >= this.shakeSlot.startMs + 360) this.shakeSlot = null;
    if (this.toast && this.now >= this.toast.untilMs) this.toast = null;
    if (this.achBanner && this.now >= this.achBanner.untilMs) this.achBanner = null;

    // Gentle Christmas snowfall drift
    if (this.snowflakes) {
      for (const sf of this.snowflakes) {
        sf.y += sf.vy;
        sf.x += sf.vx + Math.sin(this.now / 1800 + sf.y * 0.02) * 0.12;
        if (sf.y > this.h + 8) {
          sf.y = -8;
          sf.x = Math.random() * this.w;
        }
        if (sf.x < -8) sf.x = this.w + 8;
        if (sf.x > this.w + 8) sf.x = -8;
      }
    }
  }

  _addHit(x, y, w, h, onTap) {
    this.hitRegions.push({ x, y, w, h, onTap });
  }

  _render() {
    const ctx = this.ctx;
    this.hitRegions = [];
    ctx.clearRect(0, 0, this.w, this.h);

    if (this.screen === 'home') {
      this._renderHomeLobby(ctx);
    } else {
      this._renderPlayScreen(ctx);
    }

    // Soft Christmas snowfall across scene
    if (this.snowflakes) {
      ctx.save();
      for (const sf of this.snowflakes) {
        ctx.beginPath();
        ctx.arc(sf.x, sf.y, sf.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 255, 255, ${sf.alpha.toFixed(2)})`;
        ctx.fill();
      }
      ctx.restore();
    }

    // Global FX layers
    this._renderParticlesAndFx(ctx);

    // Non-blocking compact bottom stuck bar (never covers the shelf or flowers!)
    if (this.screen === 'play' && this.stuckBanner && !this.modal) {
      this._renderStuckBottomBar(ctx);
    }

    // Modals (highest layer)
    if (this.modal) {
      this._renderModal(ctx);
    }

    // Achievement slide-down banner
    if (this.achBanner) {
      this._renderAchBanner(ctx);
    }

    // Toast notification (always on top!)
    if (this.toast) {
      this._renderToast(ctx);
    }
  }

  // ==================== HOME LOBBY SCREEN ====================

  _renderHomeLobby(ctx) {
    const themeObj = THEMES[this.save.theme] || THEMES[DEFAULT_THEME];
    const badges = getNotificationBadges(this.save);
    const clearedCnt = Math.max((this.save.clearedLevels || []).length, (this.save.maxLevelReached || 1) - 1);
    const rankTitle = getLevelRankTitle(clearedCnt);

    // Background
    if (this.bgLoaded && this.bgImg) {
      const imgRatio = this.bgImg.width / this.bgImg.height;
      const scrRatio = this.w / this.h;
      let dw = this.w;
      let dh = this.h;
      let dx = 0;
      let dy = 0;
      if (scrRatio > imgRatio) {
        dh = this.w / imgRatio;
        dy = (this.h - dh) / 2;
      } else {
        dw = this.h * imgRatio;
        dx = (this.w - dw) / 2;
      }
      ctx.drawImage(this.bgImg, dx, dy, dw, dh);
      // Soft sunlight veil for crisp readability
      const veil = ctx.createLinearGradient(0, 0, 0, this.h);
      veil.addColorStop(0, 'rgba(255, 250, 236, 0.35)');
      veil.addColorStop(0.5, 'rgba(255, 250, 236, 0.14)');
      veil.addColorStop(1, 'rgba(240, 248, 232, 0.72)');
      ctx.fillStyle = veil;
      ctx.fillRect(0, 0, this.w, this.h);
    } else {
      const grad = ctx.createLinearGradient(0, 0, 0, this.h);
      grad.addColorStop(0, '#F4F7FF');
      grad.addColorStop(0.55, '#EEF5E4');
      grad.addColorStop(1, '#DCEBD0');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, this.w, this.h);
    }

    // Top HUD aligned cleanly left of WeChat capsule button
    const topY = this.safeTop + 4;
    const pillH = 38;
    const maxRight = Math.min(this.w - 14, this.capsuleLeft - 8);

    // Profile rank title pill with gleaming 3D gold-ribbon Medal badge!
    const profW = Math.min(152, (maxRight - 20) * 0.58);
    this._drawGlassPill(ctx, 14, topY, profW, pillH, `    ${rankTitle}`, '#4A3219', 14.5, {
      bg: 'rgba(255, 248, 228, 0.94)',
      border: 'rgba(245, 194, 72, 0.78)'
    });
    this._drawMedalBadge(ctx, 32, topY + pillH / 2);
    this._addHit(14, topY, profW, pillH, () => {
      audioEngine.playUiTap();
      this._openFriendsLeaderboard();
    });

    // Diamond balance pill (coordinated soft ice-blue tint)
    const coinX = 14 + profW + 8;
    const coinW = Math.max(80, Math.min(110, maxRight - coinX));
    this._drawGlassPill(ctx, coinX, topY, coinW, pillH, `💎 ${this.save.coins} +`, '#1558B0', 13.5, {
      bg: 'rgba(235, 246, 255, 0.94)',
      border: 'rgba(96, 165, 250, 0.65)'
    });
    this._addHit(coinX, topY, coinW, pillH, () => {
      audioEngine.playUiTap();
      this.modal = { type: 'supply', scrollY: 0, maxScrollY: 0 };
    });

    // Bottom 2-Row Retention, Skin Shop & Brick Jigsaw Puzzle Dock (compute early so center block sits lower cleanly)
    const puzzleGallery = getPuzzleGalleryState(this.save);
    const curPuzzle = puzzleGallery.puzzles[puzzleGallery.activeIndex];
    const dockItems = [
      { id: 'skin', icon: '🎨', label: '皮肤商城', dot: false, icoBg: '#F3E8FF', cardBg: 'rgba(251, 247, 255, 0.95)', border: 'rgba(192, 132, 252, 0.45)' },
      { id: 'puzzle', icon: '🧩', label: `积木 ${curPuzzle.collectedCount}/9`, dot: false, icoBg: '#E0F2FE', cardBg: 'rgba(244, 250, 255, 0.95)', border: 'rgba(96, 165, 250, 0.45)' },
      { id: 'checkin', icon: '📅', label: '7日签到', dot: badges.checkin, icoBg: '#FEF3C7', cardBg: 'rgba(255, 252, 242, 0.95)', border: 'rgba(245, 158, 11, 0.42)' },
      { id: 'tasks', icon: '📋', label: '每日任务', dot: badges.tasks > 0, icoBg: '#DCFCE7', cardBg: 'rgba(244, 253, 247, 0.95)', border: 'rgba(74, 222, 128, 0.45)' },
      { id: 'collection', icon: '💎', label: '图鉴收集', dot: badges.collection > 0, icoBg: '#E0F7FA', cardBg: 'rgba(242, 252, 254, 0.95)', border: 'rgba(56, 189, 248, 0.42)' },
      { id: 'achievements', icon: '🏅', label: '成就徽章', dot: badges.achievements > 0, icoBg: '#FFEDD5', cardBg: 'rgba(255, 249, 242, 0.95)', border: 'rgba(251, 146, 60, 0.42)' },
      { id: 'leaderboard', icon: '🏆', label: '好友排行', dot: false, icoBg: '#FFE4E6', cardBg: 'rgba(255, 245, 246, 0.95)', border: 'rgba(251, 113, 133, 0.42)' }
    ];

    const dockBottom = this.h - this.safeBottom - 36;
    const btnH = 56;
    const rowGap = 10;
    const row2Y = dockBottom - btnH;
    const row1Y = row2Y - rowGap - btnH;

    // Main Title Plaque, Showcase Card & Play CTA shifted slightly lower toward the bottom dock
    const cardW = Math.min(this.w - 36, 340);
    const cardH = Math.min(194, Math.max(142, this.h * 0.23));
    const playH = 50;
    const centerBlockH = 60 + cardH + 14 + playH;
    const availSpan = Math.max(centerBlockH, row1Y - this.headerBottom - 12);
    const titleY = this.headerBottom + 34 + Math.min(42, Math.max(12, Math.round((availSpan - centerBlockH) * 0.58)));

    const titleStrokeMap = {
      jewel: '#1E4DB7',
      candy: '#D63384',
      garden: '#3D7A3F',
      toy: '#D97706',
      veggie: '#2E8B57',
      fruit: '#C2410C'
    };
    ctx.save();
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(30, 42, 74, 0.35)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 3;
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = titleStrokeMap[themeObj.id] || '#1E4DB7';
    ctx.lineWidth = 6;
    ctx.font = '900 34px sans-serif';
    ctx.strokeText(themeObj.name, this.w / 2, titleY);
    ctx.fillText(themeObj.name, this.w / 2, titleY);
    ctx.restore();

    // Subtitle theme pill with Christmas Season badge
    const subText = `🎄 圣诞季 · ${themeObj.icon} ${themeObj.collectTag} · 🔥${this.save.streak}连胜`;
    this._drawGlassPill(ctx, this.w / 2 - 126, titleY + 14, 252, 28, subText, '#1E5B3A', 12);

    // Central Live Swaying Shelf Showcase with festive Christmas Holly corners
    const cardX = (this.w - cardW) / 2;
    const cardY = titleY + 58;

    ctx.save();
    drawRoundRect(ctx, cardX, cardY, cardW, cardH, 24);
    ctx.fillStyle = 'rgba(255, 253, 247, 0.86)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(248, 210, 130, 0.92)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    drawHollySprig(ctx, cardX + 20, cardY + 18, 1.1);
    drawHollySprig(ctx, cardX + cardW - 20, cardY + 18, 1.1);
    ctx.restore();

    // Clicking the central skin showcase card opens the Skin Shop!
    this._addHit(cardX, cardY, cardW, cardH, () => {
      audioEngine.playUiTap();
      this.modal = { type: 'skin', scrollY: 0, maxScrollY: 0 };
    });

    const demoShelfY = cardY + 56;
    drawWoodenShelf(ctx, cardX + 16, demoShelfY, cardW - 32, 16);
    const demoColors = [null, 'red', 'blue', 'mint'];
    demoColors.forEach((col, i) => {
      const cx = cardX + (cardW / 5) * (i + 1);
      drawContainer(ctx, cx, demoShelfY + 3, 44, col, { theme: this.save.theme, matchCount: 4 });
      const sway = Math.sin(this.now / 1100 + i * 1.3) * 0.014;
      ctx.save();
      ctx.translate(cx, demoShelfY + 14);
      ctx.rotate(sway);
      drawBraidedRope(ctx, {
        cx: 0,
        topY: 0,
        slotCount: 3,
        itemSize: 28,
        itemGap: 4,
        potColor: col
      });
      if (col) {
        drawItem(ctx, 0, 28, 28, col, { theme: this.save.theme });
        drawItem(ctx, 0, 60, 28, col, { theme: this.save.theme });
      }
      ctx.restore();
    });

    // Shorter Skin-Styled 3D Play CTA Button + Daily 10-Play Counter
    const remPlays = getRemainingDailyPlays(this.save);
    const playW = Math.min(204, this.w - 110);
    const playX = (this.w - playW) / 2;
    const playY = cardY + cardH + 16;
    const playSkinPalettes = {
      jewel: ['#4DB8FF', '#1D6FD8', '#124B99', '#FFFFFF'],
      candy: ['#FF7EB6', '#E63986', '#B01D60', '#FFFFFF'],
      garden: ['#3FC475', '#249350', '#186E3B', '#FFFFFF'],
      toy: ['#FFC43D', '#F28C00', '#B85E00', '#FFFFFF'],
      veggie: ['#5FD16A', '#2E9938', '#1C6E24', '#FFFFFF'],
      fruit: ['#FF944D', '#E85A1B', '#B33A09', '#FFFFFF']
    };
    const [btnTop, btnBot, btnLip, btnTxt] =
      remPlays > 0
        ? playSkinPalettes[themeObj.id] || playSkinPalettes.jewel
        : ['#FBBF24', '#D97706', '#92400E', '#FFFFFF'];

    // Gentle periodic hop animation every ~3.2s on the Start Level button
    const pulseCycle = (this.now % 3200) / 3200;
    const hopPhase = pulseCycle < 0.24 ? Math.sin((pulseCycle / 0.24) * Math.PI) : 0;
    const btnScale = 1 + hopPhase * 0.032;
    const btnHopY = -hopPhase * 2.5;

    ctx.save();
    ctx.translate(playX + playW / 2, playY + playH / 2 + btnHopY);
    ctx.scale(btnScale, btnScale);
    ctx.translate(-(playX + playW / 2), -(playY + playH / 2));

    this._draw3dPillButton(
      ctx,
      playX,
      playY,
      playW,
      playH,
      `▶ 第 ${this.save.currentLevel || 1} 关 (${remPlays}/${DAILY_PLAY_LIMIT})`,
      btnTop,
      btnBot,
      btnLip,
      btnTxt,
      16
    );
    // Mount two smaller, softer/paler distinct active-skin elements diagonally (top-left & bottom-right) on the button!
    const playThemeCharms = {
      jewel: ['red', 'mint'],     // Red Ruby Ring vs Emerald Jade Bangle
      candy: ['red', 'pink'],     // Swirl Lollipop vs Frosted Donut
      garden: ['red', 'yellow'],  // Crimson Hibiscus vs Golden Sunflower
      toy: ['red', 'yellow'],     // Toy Car vs Rubber Duck
      veggie: ['red', 'orange'],  // Red Tomato vs Carrot
      fruit: ['red', 'yellow']    // Red Apple vs Pineapple
    };
    const [charmL, charmR] = playThemeCharms[themeObj.id] || ['red', 'mint'];
    drawItem(ctx, playX + 13, playY + 6, 20, charmL, { theme: themeObj.id, alpha: 0.68, rotation: -0.32 });
    drawItem(ctx, playX + playW - 13, playY + playH - 6, 19, charmR, { theme: themeObj.id, alpha: 0.68, rotation: 0.28 });
    ctx.restore();

    this._addHit(playX, playY, playW, playH, () => {
      audioEngine.playUiTap();
      this._tryStartPlay(this.save.currentLevel || 1);
    });

    const drawRow = (items, y) => {
      const gap = 8;
      const bw = Math.min(84, (this.w - 28 - gap * (items.length - 1)) / items.length);
      const total = items.length * bw + gap * (items.length - 1);
      const sx = (this.w - total) / 2;
      items.forEach((it, idx) => {
        const bx = sx + idx * (bw + gap);
        ctx.save();
        drawRoundRect(ctx, bx, y, bw, btnH, 16);
        ctx.fillStyle = it.cardBg || 'rgba(255, 253, 247, 0.94)';
        ctx.fill();
        ctx.strokeStyle = it.border || 'rgba(182, 148, 110, 0.35)';
        ctx.lineWidth = 1.4;
        ctx.stroke();

        // Soft tinted circular background behind every Home icon
        ctx.beginPath();
        ctx.arc(bx + bw / 2, y + 19, 13.5, 0, Math.PI * 2);
        ctx.fillStyle = it.icoBg || '#F4EBDC';
        ctx.fill();

        ctx.font = '17px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(it.icon, bx + bw / 2, y + 19.5);
        ctx.fillStyle = '#3B2B20';
        ctx.font = 'bold 13px sans-serif';
        ctx.fillText(it.label, bx + bw / 2, y + 42);

        if (it.dot) {
          ctx.beginPath();
          ctx.arc(bx + bw - 7, y + 7, 5, 0, Math.PI * 2);
          ctx.fillStyle = '#FF3B4E';
          ctx.fill();
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 1.6;
          ctx.stroke();
        }
        ctx.restore();

        this._addHit(bx, y, bw, btnH, () => {
          audioEngine.playUiTap();
          if (it.id === 'leaderboard') {
            this._openFriendsLeaderboard();
          } else if (it.id === 'puzzle') {
            this._openPuzzleGallery({ fromWin: false });
          } else {
            this.modal = { type: it.id, scrollY: 0, maxScrollY: 0 };
          }
        });
      });
    };

    drawRow(dockItems.slice(0, 4), row1Y);
    drawRow(dockItems.slice(4), row2Y);
  }

  // ==================== GAMEPLAY SCREEN ====================

  _renderPlayScreen(ctx) {
    const s = this.state;
    const theme = this.save.theme;
    const badges = getNotificationBadges(this.save);

    // Warm soft garden background
    const bgGrad = ctx.createLinearGradient(0, 0, 0, this.h);
    if (theme === 'candy') {
      bgGrad.addColorStop(0, '#FFF5FA');
      bgGrad.addColorStop(0.55, '#FCEEFF');
      bgGrad.addColorStop(1, '#EDE7FF');
    } else if (theme === 'jewel') {
      bgGrad.addColorStop(0, '#F4F7FF');
      bgGrad.addColorStop(0.55, '#EBF0FF');
      bgGrad.addColorStop(1, '#E2E9FC');
    } else {
      bgGrad.addColorStop(0, '#FBF7EC');
      bgGrad.addColorStop(0.55, '#F2F6E8');
      bgGrad.addColorStop(1, '#E3EEDB');
    }
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, this.w, this.h);

    // 1. Top HUD Bar (respecting WeChat capsule!)
    const topY = this.safeTop + 4;
    const pillH = 34;

    // Back Home button -> opens Exit Confirmation modal!
    this._drawGlassPill(ctx, 12, topY, 36, pillH, '←', '#3B2B20', 17);
    this._addHit(12, topY, 36, pillH, () => {
      audioEngine.playUiTap();
      this.modal = { type: 'confirmExit', scrollY: 0, maxScrollY: 0 };
    });

    // Level indicator pill (no Level Select modal!)
    const lvW = 86;
    this._drawGlassPill(ctx, 54, topY, lvW, pillH, `第 ${s.levelNumber} 关`, '#3B2B20', 13);

    // Diamond balance pill
    const coinX = 146;
    const coinW = Math.min(98, Math.max(74, this.capsuleLeft - coinX - 44));
    this._drawGlassPill(ctx, coinX, topY, coinW, pillH, `💎 ${this.save.coins}`, '#1D6FD8', 12.5);
    this._addHit(coinX, topY, coinW, pillH, () => {
      audioEngine.playUiTap();
      this.modal = { type: 'supply', scrollY: 0, maxScrollY: 0 };
    });

    // Sound toggle
    const sndX = coinX + coinW + 6;
    if (sndX + 34 <= this.capsuleLeft - 4) {
      this._drawGlassPill(ctx, sndX, topY, 34, pillH, this.save.muted ? '🔇' : '🔊', '#3B2B20', 14);
      this._addHit(sndX, topY, 34, pillH, () => {
        this.save.muted = !this.save.muted;
        audioEngine.setMuted(this.save.muted);
        this._persistSave();
        this.showToast(this.save.muted ? '🔇 已静音' : '🔊 已开启音效');
      });
    }

    // 2. Progress + Queue + Moves Sub-bar
    const subY = this.headerBottom + 6;
    const mech = MECHANIC_LABELS[s.mechanic] || MECHANIC_LABELS.basic;
    this._drawGlassPill(ctx, 12, subY, 96, 26, `收齐 ${s.collectedPots.length}/${s.totalPots}`, '#2E7D32', 11.5);

    if (s.potQueue.length > 0) {
      const qx = 114;
      const qw = Math.min(138, this.w - 208);
      drawRoundRect(ctx, qx, subY, qw, 26, 13);
      ctx.fillStyle = '#FFF6E0';
      ctx.fill();
      ctx.strokeStyle = 'rgba(214, 152, 36, 0.4)';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = '#8F5B0B';
      ctx.font = 'bold 10.5px sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('待滑入', qx + 8, subY + 13);
      s.potQueue.slice(0, 4).forEach((q, qi) => {
        const qc = COLORS[q.potColor] || COLORS.red;
        ctx.beginPath();
        ctx.arc(qx + 54 + qi * 16, subY + 13, 5.5, 0, Math.PI * 2);
        ctx.fillStyle = qc.primary;
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      });
    } else {
      this._drawGlassPill(ctx, 114, subY, 98, 26, mech.badge, mech.color, 11);
    }

    this._drawGlassPill(ctx, this.w - 86, subY, 74, 26, `步数 ${s.moves}`, '#5A4532', 11.5);

    // 3. Wooden Shelf & Pot-Bound Swaying Ropes
    const layout = this._computeBoardLayout();
    drawWoodenShelf(ctx, layout.shelfX, layout.shelfY, layout.shelfW, layout.shelfH);

    const validTargets = this.selected
      ? new Set(getValidTargets(s, this.selected.slotIdx, this.selected.pickIdx))
      : new Set();

    layout.cols.forEach((col) => {
      const slot = s.slots[col.idx];
      const isBoxed = Boolean(slot.boxLock);

      // Compute smooth FLIP / slide-in offset
      let slideDx = 0;
      const slideAnim = this.colSlideOffsets.get(slot.uid);
      if (slideAnim) {
        const p = (this.now - slideAnim.startMs) / slideAnim.durMs;
        if (p < 0) slideDx = slideAnim.dx;
        else if (p < 1) slideDx = slideAnim.dx * (1 - easeOutCubic(p));
      }

      const cx = col.cx + slideDx;

      // Hover state when dragging
      let hoverKind = null;
      if (this.drag && this.drag.active && this.drag.hoverIdx === col.idx && col.idx !== this.drag.srcIdx) {
        const chk = canMove(s, this.drag.srcIdx, this.drag.pickIdx, col.idx);
        hoverKind = chk.valid ? (chk.willCollect ? 'collect' : 'valid') : 'invalid';
      }

      // Count top matching items for pot bloom hint
      let topMatch = 0;
      if (slot.potColor && !isBoxed) {
        for (const it of slot.items) {
          if (!it.mystery && it.color === slot.potColor) topMatch++;
          else break;
        }
      }

      // Draw Container sitting on the wooden shelf
      const potLift = hoverKind === 'collect' ? -6 : hoverKind === 'valid' ? -3 : 0;
      drawContainer(ctx, cx, col.potBottomY + potLift, layout.potH, slot.potColor, {
        theme,
        matchCount: topMatch,
        isExtra: slot.isExtra
      });

      // Continuous subtle micro-breeze sway — smaller gentle amplitude, never pauses on drag/hover!
      const swayAngle =
        Math.sin((this.now / 1150) * (1.0 + (col.idx % 3) * 0.15) + col.idx * 1.4) * 0.011;

      ctx.save();
      ctx.translate(cx, col.ropeTopY);
      ctx.rotate(swayAngle);

      const ropeHighlight =
        hoverKind === 'collect'
          ? 'collect'
          : hoverKind === 'valid' || validTargets.has(col.idx)
            ? 'valid'
            : this.hintMove && this.hintMove.srcIdx === col.idx
              ? 'hintSrc'
              : this.hintMove && this.hintMove.dstIdx === col.idx
                ? 'hintDst'
                : null;

      drawBraidedRope(ctx, {
        cx: 0,
        topY: 0,
        slotCount: s.capacity,
        itemSize: col.itemSize,
        itemGap: col.itemGap,
        potColor: slot.potColor,
        isExtra: slot.isExtra,
        highlight: ropeHighlight
      });

      // Draw hanging items
      const step = col.itemSize + col.itemGap;
      slot.items.forEach((item, fIdx) => {
        const isDraggedOut =
          this.drag && this.drag.active && this.drag.srcIdx === col.idx && fIdx >= this.drag.pickIdx;
        const isFlyingIn =
          this.flightAnim && this.flightAnim.items.some((fi) => fi.id === item.id);
        if (isFlyingIn) return;

        const isSel =
          this.selected && this.selected.slotIdx === col.idx && fIdx >= this.selected.pickIdx;

        let landScale = 1;
        const lStart = this.landAnims.get(item.id);
        if (lStart) {
          const lp = (this.now - lStart) / 340;
          if (lp < 1) landScale = 1 + Math.sin(lp * Math.PI) * 0.14;
        }

        const iy = 16 + fIdx * step + col.itemSize / 2 + (isSel ? -5 : 0);
        drawItem(ctx, 0, iy, col.itemSize, item.color, {
          mystery: item.mystery,
          theme,
          alpha: isDraggedOut ? 0.18 : 1,
          scale: isSel ? 1.1 : landScale
        });
      });

      // Wooden box cover if locked
      if (isBoxed) {
        const beacon =
          this.activeGuide && this.activeGuide.highlightBoxSlotIdx === col.idx;
        drawWoodenBox(
          ctx,
          0,
          8,
          Math.min(col.w * 0.94, 62),
          col.slotsH + 14,
          slot.boxLock.color,
          { theme, beacon }
        );
      }

      // Drop indicator pill during drag hover
      if (hoverKind) {
        const label = hoverKind === 'collect' ? '✨满!' : hoverKind === 'valid' ? '✓' : '✕';
        const bg =
          hoverKind === 'collect' ? '#F59E0B' : hoverKind === 'valid' ? '#2FA35E' : '#E5485D';
        const pw = hoverKind === 'collect' ? 44 : 26;
        drawRoundRect(ctx, -pw / 2, 10, pw, 24, 12);
        ctx.fillStyle = bg;
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, 0, 22);
      }

      // Capacity badge below knot
      const capY = 16 + col.slotsH + 22;
      const capText = `${slot.items.length}/${s.capacity}`;
      drawRoundRect(ctx, -18, capY - 8, 36, 16, 8);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
      ctx.fill();
      ctx.fillStyle = slot.potColor ? (COLORS[slot.potColor] || COLORS.red).dark : '#8F887D';
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(capText, 0, capY);

      ctx.restore();
    });

    // 4. Render Active Gather-Into-Pot Collection Animations
    this._renderCollectAnimations(ctx, theme);

    // 5. Render Tap Curved Flight Animation
    if (this.flightAnim) {
      const fa = this.flightAnim;
      const p = easeOutCubic((this.now - fa.startMs) / fa.durMs);
      const midX = (fa.fromX + fa.toX) / 2;
      const midY = Math.min(fa.fromY, fa.toY) - 42;
      const fx = (1 - p) * (1 - p) * fa.fromX + 2 * (1 - p) * p * midX + p * p * fa.toX;
      const fy = (1 - p) * (1 - p) * fa.fromY + 2 * (1 - p) * p * midY + p * p * fa.toY;
      fa.items.forEach((it, idx) => {
        drawItem(ctx, fx, fy + idx * (fa.itemSize + 3), fa.itemSize, it.color, {
          theme,
          scale: 1.08
        });
      });
    }

    // 6. Render Active Drag Ghost (with dynamic horizontal tilt!)
    if (this.drag && this.drag.active) {
      ctx.save();
      ctx.translate(this.drag.curX, this.drag.curY - 12);
      ctx.rotate(this.drag.tilt);
      this.drag.seg.items.forEach((it, idx) => {
        drawItem(ctx, 0, idx * (layout.itemSize + 3), layout.itemSize, it.color, {
          theme,
          scale: 1.12
        });
      });
      ctx.restore();
    }

    // 7. Render Animated Pointing Finger Guide (Tutorials + Hints)
    if (this.activeGuide && !(this.drag && this.drag.active) && !this.modal) {
      this._renderFingerGuide(ctx, layout);
    }

    // 8. Bottom Boosters Bar
    this._renderBoostersBar(ctx, layout.bottomDockTop);
  }

  _renderCollectAnimations(ctx, theme) {
    for (const ca of this.collectAnims) {
      const elapsed = this.now - ca.startMs;
      if (elapsed < 0) continue;

      const items = ca.colEvt.items || [];
      const gatherPhase = Math.min(1, elapsed / 620);
      const bloomPhase = Math.max(0, Math.min(1, (elapsed - 620) / 520));

      // Retracting rope during gather phase
      if (gatherPhase < 1) {
        drawBraidedRope(ctx, {
          cx: ca.cx,
          topY: ca.ropeTopY,
          slotCount: 5,
          itemSize: ca.itemSize,
          itemGap: ca.itemGap,
          potColor: ca.colEvt.color,
          retractScale: Math.max(0.05, 1 - easeInOutQuad(gatherPhase))
        });
      }

      // Container pulsing during absorb -> blooming & floating away!
      ctx.save();
      const potY = ca.potBottomY - bloomPhase * 52;
      const potScale =
        bloomPhase > 0
          ? bloomPhase < 0.35
            ? 1 + bloomPhase * 0.7
            : 1.24 * (1 - (bloomPhase - 0.35) * 0.9)
          : 1 + Math.sin(gatherPhase * Math.PI * 4) * 0.08;
      ctx.globalAlpha = bloomPhase > 0 ? Math.max(0, 1 - bloomPhase * 1.15) : 1;
      ctx.translate(ca.cx, potY);
      ctx.scale(potScale, potScale);
      drawContainer(ctx, 0, 0, 60, ca.colEvt.color, { theme, matchCount: 5 });
      ctx.restore();

      // 5 items zipping bottom-to-top into the pot mouth!
      const step = ca.itemSize + ca.itemGap;
      for (let idx = items.length - 1; idx >= 0; idx--) {
        const order = items.length - 1 - idx;
        const itemP = (elapsed - order * 80) / 380;
        if (itemP < 0 || itemP >= 1) continue;
        const e = easeInOutQuad(itemP);
        const startY = ca.firstItemY + idx * step + ca.itemSize / 2;
        const endY = ca.potBottomY - 24;
        const iy = startY + (endY - startY) * e;
        const swirlX = Math.sin(e * Math.PI) * (order % 2 === 0 ? 12 : -12);
        drawItem(ctx, ca.cx + swirlX, iy, ca.itemSize, items[idx].color, {
          theme,
          scale: Math.max(0.25, 1.12 - e * 0.85),
          alpha: Math.max(0, 1 - Math.max(0, e - 0.65) * 3),
          rotation: e * (order % 2 === 0 ? 0.6 : -0.6)
        });
      }
    }
  }

  _renderFingerGuide(ctx, layout) {
    const g = this.activeGuide;
    const srcCol = layout.cols[g.srcIdx];
    const dstCol = layout.cols[g.dstIdx];
    if (!srcCol || !dstCol) return;

    const step = layout.itemSize + layout.itemGap;
    const dstLen = this.state.slots[g.dstIdx] ? this.state.slots[g.dstIdx].items.length : 0;

    const fromX = srcCol.cx;
    const fromY = srcCol.firstItemY + g.pickIdx * step + layout.itemSize / 2;
    const toX = dstCol.cx;
    const toY = dstCol.firstItemY + dstLen * step + layout.itemSize / 2;
    const midX = (fromX + toX) / 2;
    const midY = Math.min(fromY, toY) - Math.max(36, Math.min(68, Math.abs(toX - fromX) * 0.28));

    // Glowing curved dashed arc
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(fromX, fromY);
    ctx.quadraticCurveTo(midX, midY, toX, toY);
    ctx.strokeStyle = 'rgba(255, 206, 68, 0.45)';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.stroke();

    ctx.setLineDash([8, 7]);
    ctx.lineDashOffset = -((this.now / 30) % 30);
    ctx.strokeStyle = '#FF9F1C';
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.restore();

    // Pulsing source & target rings
    const pulse = 0.94 + Math.sin(this.now / 220) * 0.08;
    ctx.save();
    ctx.beginPath();
    ctx.arc(fromX, fromY, (layout.itemSize / 2 + 5) * pulse, 0, Math.PI * 2);
    ctx.strokeStyle = '#FF9F1C';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(toX, toY, (layout.itemSize / 2 + 4) * pulse, 0, Math.PI * 2);
    ctx.setLineDash([5, 4]);
    ctx.fillStyle = 'rgba(47, 163, 94, 0.16)';
    ctx.fill();
    ctx.strokeStyle = '#27AE60';
    ctx.lineWidth = 2.8;
    ctx.stroke();
    ctx.restore();

    // Animated looping pointing hand along the Bezier curve!
    const cycle = ((this.now - (g.startMs || 0)) % 2100) / 2100;
    let hx = fromX;
    let hy = fromY;
    let hScale = 1;
    let hAlpha = 1;

    if (cycle < 0.12) {
      hAlpha = cycle / 0.12;
      hy = fromY - (1 - hAlpha) * 12;
    } else if (cycle < 0.22) {
      const p = (cycle - 0.12) / 0.1;
      hScale = 1 - p * 0.14;
    } else if (cycle < 0.74) {
      const t = easeInOutQuad((cycle - 0.22) / 0.52);
      hx = (1 - t) * (1 - t) * fromX + 2 * (1 - t) * t * midX + t * t * toX;
      hy = (1 - t) * (1 - t) * fromY + 2 * (1 - t) * t * midY + t * t * toY;
      hScale = 0.88;
    } else if (cycle < 0.86) {
      hx = toX;
      hy = toY - ((cycle - 0.74) / 0.12) * 6;
      hScale = 1.02;
    } else {
      hx = toX;
      hy = toY - 8;
      hAlpha = Math.max(0, 1 - (cycle - 0.86) / 0.14);
    }
    drawPointerHand(ctx, hx, hy, hScale, hAlpha);

    // Light semi-transparent callout bar positioned cleanly near the middle
    const barW = Math.min(this.w - 28, 360);
    const barH = 38;
    const barX = (this.w - barW) / 2;
    const barY = Math.max(this.headerBottom + 44, layout.shelfY - 46);
    ctx.save();
    drawRoundRect(ctx, barX, barY, barW, barH, 19);
    ctx.fillStyle = 'rgba(255, 253, 248, 0.82)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(218, 178, 96, 0.65)';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.fillStyle = '#3B2B20';
    ctx.font = 'bold 11.5px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const msg = g.text || '按手指方向拖动元素！';
    ctx.fillText(msg.length > 22 ? `${msg.slice(0, 22)}…` : msg, barX + 14, barY + barH / 2);

    // Skip button
    const skW = 48;
    const skX = barX + barW - skW - 6;
    drawRoundRect(ctx, skX, barY + 7, skW, 24, 12);
    ctx.fillStyle = 'rgba(235, 224, 206, 0.85)';
    ctx.fill();
    ctx.fillStyle = '#6B5542';
    ctx.font = 'bold 10.5px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('知道了', skX + skW / 2, barY + 19);
    ctx.restore();

    this._addHit(skX, barY + 5, skW, 32, () => {
      if (g.key && g.key !== 'hint') {
        this.save.meta.seenTutorials[g.key] = true;
        this._persistSave();
      }
      this.activeGuide = null;
    });
  }

  _renderBoostersBar(ctx, topY) {
    const barH = this.h - topY;
    ctx.fillStyle = 'rgba(246, 238, 224, 0.94)';
    ctx.fillRect(0, topY, this.w, barH);
    ctx.fillStyle = 'rgba(173, 134, 96, 0.25)';
    ctx.fillRect(0, topY, this.w, 1);

    const btns = [
      { key: 'undo', icon: '↩', label: '撤销', badge: '免费', bg: '#7A6756', fn: () => this._handleUndo() },
      {
        key: 'hint',
        icon: '💡',
        label: '提示',
        badge: this.save.inventory.hint > 0 ? String(this.save.inventory.hint) : '📤',
        bg: this.save.inventory.hint > 0 ? '#2FA35E' : '#E09100',
        fn: () => this._handleHint()
      },
      {
        key: 'shuffle',
        icon: '🔀',
        label: '重排',
        badge: this.save.inventory.shuffle > 0 ? String(this.save.inventory.shuffle) : '📤',
        bg: this.save.inventory.shuffle > 0 ? '#2FA35E' : '#E09100',
        fn: () => this._handleShuffle()
      },
      {
        key: 'extraRope',
        icon: '➕',
        label: '加空盆',
        badge: this.save.inventory.extraRope > 0 ? String(this.save.inventory.extraRope) : '📤',
        bg: this.save.inventory.extraRope > 0 ? '#2FA35E' : '#E09100',
        fn: () => this._handleExtraRope()
      }
    ];

    const gap = 8;
    const bw = (this.w - 24 - gap * (btns.length - 1)) / btns.length;
    const bh = 56;
    const by = topY + 12;

    btns.forEach((b, idx) => {
      const bx = 12 + idx * (bw + gap);
      ctx.save();
      drawRoundRect(ctx, bx, by + 3, bw, bh, 15);
      ctx.fillStyle = '#D8BC98';
      ctx.fill();

      drawRoundRect(ctx, bx, by, bw, bh, 15);
      ctx.fillStyle = '#FFFDF9';
      ctx.fill();
      ctx.strokeStyle = 'rgba(173, 134, 96, 0.35)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      ctx.font = '20px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(b.icon, bx + bw / 2, by + 22);
      ctx.fillStyle = '#3B2B20';
      ctx.font = 'bold 11px sans-serif';
      ctx.fillText(b.label, bx + bw / 2, by + 44);

      if (b.badge) {
        const badgeW = b.badge.length > 1 ? 28 : 20;
        drawRoundRect(ctx, bx + bw - badgeW + 3, by - 6, badgeW, 18, 9);
        ctx.fillStyle = b.bg;
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 9.5px sans-serif';
        ctx.fillText(b.badge, bx + bw - badgeW / 2 + 3, by + 3.5);
      }
      ctx.restore();

      this._addHit(bx, by, bw, bh, b.fn);
    });
  }

  // ==================== PARTICLES, RINGS & FLYING COINS ====================

  _renderParticlesAndFx(ctx) {
    for (const r of this.bloomRings) {
      const p = (this.now - r.startMs) / r.durMs;
      if (p < 0 || p > 1) continue;
      ctx.save();
      ctx.globalAlpha = 1 - p;
      ctx.beginPath();
      ctx.arc(r.x, r.y, 14 + easeOutCubic(p) * 58, 0, Math.PI * 2);
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 4 * (1 - p * 0.6);
      ctx.stroke();
      ctx.restore();
    }

    for (const pt of this.particles) {
      const p = (this.now - pt.startMs) / pt.durMs;
      if (p < 0 || p > 1) continue;
      const e = pt.kind === 'confetti' ? p : easeOutCubic(p);
      const px = pt.x + pt.dx * e;
      const py = pt.y + pt.dy * e;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - p);
      ctx.translate(px, py);
      ctx.rotate(pt.rot * p);
      ctx.fillStyle = pt.color;
      if (pt.kind === 'splinter') {
        ctx.fillRect(-pt.size / 2, -2.5, pt.size, 5);
      } else {
        ctx.beginPath();
        ctx.ellipse(0, 0, pt.size * 0.55, pt.size * 0.85, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    for (const f of this.floatTexts) {
      const p = (this.now - f.startMs) / f.durMs;
      if (p < 0 || p > 1) continue;
      const fy = f.y - easeOutCubic(p) * 44;
      const alpha = p < 0.72 ? 1 : Math.max(0, 1 - (p - 0.72) / 0.28);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = 'bold 12.5px sans-serif';
      const tw = ctx.measureText(f.text).width + 20;
      drawRoundRect(ctx, f.x - tw / 2, fy - 13, tw, 26, 13);
      ctx.fillStyle = f.bgColor || 'rgba(255, 253, 245, 0.96)';
      ctx.fill();
      ctx.strokeStyle = f.borderColor || '#FF4B5C';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = f.color || '#3B2B20';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(f.text, f.x, fy);
      ctx.restore();
    }

    for (const c of this.flyingCoins) {
      const p = (this.now - c.startMs) / c.durMs;
      if (p < 0 || p > 1) continue;
      const e = easeInOutQuad(p);
      const midX = (c.fromX + c.toX) / 2;
      const midY = Math.min(c.fromY, c.toY) - 34;
      const cx = (1 - e) * (1 - e) * c.fromX + 2 * (1 - e) * e * midX + e * e * c.toX;
      const cy = (1 - e) * (1 - e) * c.fromY + 2 * (1 - e) * e * midY + e * e * c.toY;
      ctx.save();
      ctx.font = '18px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('💎', cx, cy);
      ctx.restore();
    }
  }

  // ==================== SCROLLABLE CANVAS 2D MODALS ====================

  _renderModal(ctx) {
    const m = this.modal;
    const gm = this._getModalMetrics(m.type);
    const { isCentered, cardW, maxCardH, headerH, cardX, cardY, bodyX, bodyY, bodyW, bodyH } = gm;

    // Home Lobby & Puzzle Gallery: normal centered backdrop; In-Game: lighter semi-transparent lower backdrop!
    ctx.fillStyle = isCentered ? 'rgba(20, 16, 10, 0.44)' : 'rgba(20, 16, 10, 0.24)';
    ctx.fillRect(0, 0, this.w, this.h);
    // Clear underlying hitRegions so clicks don't pass through to board
    this.hitRegions = [];

    // Click outside backdrop closes non-mandatory modals
    if (m.type !== 'win' && !(m.type === 'puzzle' && m.fromWin)) {
      this._addHit(0, 0, this.w, this.h, () => {
        audioEngine.playUiTap();
        this.modal = null;
      });
    }
    // Swallow clicks inside modal card
    this._addHit(cardX, cardY, cardW, maxCardH, () => {});

    // Sky-Blue 3D Modal Shell (crisp centered on Home; semi-transparent lower during Play)
    ctx.save();
    drawRoundRect(ctx, cardX, cardY, cardW, maxCardH, 24);
    ctx.fillStyle = isCentered ? 'rgba(255, 253, 248, 0.97)' : 'rgba(255, 253, 248, 0.88)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.94)';
    ctx.lineWidth = 2.6;
    ctx.stroke();

    // Header with subtle Christmas snowflakes & holly sprig
    ctx.save();
    drawRoundRect(ctx, cardX, cardY, cardW, maxCardH, 24);
    ctx.clip();
    const hGrad = ctx.createLinearGradient(0, cardY, 0, cardY + headerH);
    hGrad.addColorStop(0, isCentered ? '#3BB2FF' : 'rgba(59, 178, 255, 0.92)');
    hGrad.addColorStop(1, isCentered ? '#1A8BE8' : 'rgba(26, 139, 232, 0.92)');
    ctx.fillStyle = hGrad;
    ctx.fillRect(cardX, cardY, cardW, headerH);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.26)';
    for (const [sx, sy, sr] of [
      [cardX + 46, cardY + 14, 2.6],
      [cardX + 76, cardY + 34, 2],
      [cardX + cardW - 64, cardY + 15, 2.4],
      [cardX + cardW - 92, cardY + 36, 1.8]
    ]) {
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }
    drawHollySprig(ctx, cardX + 24, cardY + headerH / 2 + 1, 1.05);
    ctx.restore();

    const titles = {
      skin: '🎨 皮肤主题商城',
      puzzle: '🧩 积木拼图收集',
      checkin: '📅 7日签到领钻石',
      tasks: '📋 每日任务',
      collection: '💎 图鉴收集馆',
      achievements: '🏅 成就徽章',
      leaderboard: '🏆 微信好友排行榜',
      supply: '💎 钻石与道具补给',
      boosterEmpty: '辅助补充',
      playLimit: '🎯 今日挑战次数已用完',
      confirmExit: '🚪 退出当前关卡',
      win: '🎉 恭喜过关！'
    };

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 18px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(titles[m.type] || '提示', cardX + cardW / 2, cardY + headerH / 2);

    // Red Close button (except mandatory post-win modals)
    if (m.type !== 'win' && !(m.type === 'puzzle' && m.fromWin)) {
      const rx = cardX + cardW - 28;
      const ry = cardY + headerH / 2;
      ctx.beginPath();
      ctx.arc(rx, ry, 15, 0, Math.PI * 2);
      ctx.fillStyle = '#F0485A';
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText('✕', rx, ry + 0.5);
      this._addHit(rx - 20, ry - 20, 40, 40, () => {
        audioEngine.playUiTap();
        this.modal = null;
      });
    }

    // Scrollable Body Clip Region
    ctx.save();
    ctx.beginPath();
    ctx.rect(cardX + 4, bodyY, cardW - 8, bodyH);
    ctx.clip();

    const scrollY = m.scrollY || 0;
    const contentH = this._renderModalBody(ctx, m, bodyX, bodyY - scrollY, bodyW, bodyY, bodyY + bodyH);
    m.maxScrollY = Math.max(0, contentH - bodyH + 12);
    if (m.scrollY > m.maxScrollY) m.scrollY = m.maxScrollY;

    ctx.restore();

    // Visible Sky-Blue Scrollbar Thumb when content overflows!
    if (m.maxScrollY > 0) {
      const trackX = cardX + cardW - 9;
      const trackH = bodyH - 8;
      const thumbH = Math.max(36, (bodyH / (bodyH + m.maxScrollY)) * trackH);
      const thumbY = bodyY + 4 + (m.scrollY / m.maxScrollY) * (trackH - thumbH);
      drawRoundRect(ctx, trackX, bodyY + 4, 5, trackH, 3);
      ctx.fillStyle = 'rgba(220, 236, 252, 0.85)';
      ctx.fill();
      drawRoundRect(ctx, trackX, thumbY, 5, thumbH, 3);
      ctx.fillStyle = 'rgba(45, 156, 219, 0.68)';
      ctx.fill();
    }

    ctx.restore();
  }

  _addClippedHit(x, y, w, h, clipTop, clipBottom, onTap) {
    const top = Math.max(y, clipTop);
    const bot = Math.min(y + h, clipBottom);
    if (bot > top) {
      this._addHit(x, top, w, bot - top, onTap);
    }
  }

  _renderModalBody(ctx, m, x, y, w, clipTop, clipBottom) {
    let cy = y;

    if (m.type === 'skin') {
      // Balance bar (Diamonds ONLY)
      ctx.fillStyle = '#6B5846';
      ctx.font = 'bold 11.5px sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('花/玩具分享免费得 · 其余钻石解锁', x + 2, cy + 12);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#1D6FD8';
      ctx.fillText(`💎 ${this.save.coins}`, x + w - 4, cy + 12);
      cy += 30;

      const skinCardStyles = {
        jewel: { bg: '#EDF4FF', border: '#BDD7FF' },
        candy: { bg: '#FFF0F6', border: '#FBCFE8' },
        garden: { bg: '#EEFAF2', border: '#BBF7D0' },
        toy: { bg: '#FFF9E8', border: '#FDE68A' },
        veggie: { bg: '#F1F9EC', border: '#C6EBBA' },
        fruit: { bg: '#FFF3EA', border: '#FED7AA' }
      };

      for (const id of THEME_ORDER) {
        const t = THEMES[id];
        if (!t) continue;
        const unlocked = isThemeUnlocked(this.save, id);
        const equipped = this.save.theme === id;
        const adProg = getThemeAdProgress(this.save, id);
        const ch = 104;
        const st = skinCardStyles[id] || { bg: '#FAF6EE', border: '#E7DAC6' };

        drawRoundRect(ctx, x, cy, w, ch, 16);
        ctx.fillStyle = st.bg;
        ctx.fill();
        ctx.strokeStyle = equipped ? '#2FA35E' : st.border;
        ctx.lineWidth = equipped ? 2.2 : 1.4;
        ctx.stroke();

        // Preview tile using exact retina sprite atlas
        const previewSamples = {
          jewel: ['red', 'blue', 'mint'],
          candy: ['red', 'pink', 'blue'],
          garden: ['red', 'yellow', 'blue'],
          toy: ['red', 'yellow', 'pink'],
          veggie: ['red', 'yellow', 'purple'],
          fruit: ['red', 'purple', 'mint']
        };
        const [pA, pB, pC] = previewSamples[id] || ['red', 'yellow', 'blue'];

        // Subtle watermarked elements from this skin on the right background of the card
        drawItem(ctx, x + w - 24, cy + 28, 30, pB, { theme: id, alpha: 0.16, rotation: 0.2 });
        drawItem(ctx, x + w - 58, cy + 24, 22, pC, { theme: id, alpha: 0.13, rotation: -0.22 });

        drawRoundRect(ctx, x + 10, cy + 12, 74, 80, 14);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
        ctx.fill();
        drawContainer(ctx, x + 47, cy + 56, 36, pA, { theme: id, matchCount: 4 });
        drawItem(ctx, x + 26, cy + 75, 19, pA, { theme: id });
        drawItem(ctx, x + 47, cy + 75, 19, pB, { theme: id });
        drawItem(ctx, x + 68, cy + 75, 19, pC, { theme: id });

        // Title + description
        ctx.textAlign = 'left';
        ctx.fillStyle = '#3B2B20';
        ctx.font = 'bold 14.5px sans-serif';
        ctx.fillText(`${t.name} · ${t.collectTag}`, x + 94, cy + 24);
        ctx.fillStyle = '#7E6A58';
        ctx.font = '11px sans-serif';
        ctx.fillText(t.description.slice(0, 18), x + 94, cy + 44);

        // Action buttons: STRICT unlock mode (share-only for garden/toy, diamond-only for candy/veggie/fruit!)
        const actY = cy + 60;
        const actW = w - 104;
        if (equipped) {
          drawRoundRect(ctx, x + 94, actY, 92, 30, 15);
          ctx.fillStyle = '#D7F3E0';
          ctx.fill();
          ctx.fillStyle = '#1E7E45';
          ctx.font = 'bold 12px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('✓ 使用中', x + 140, actY + 15);
        } else if (unlocked) {
          this._draw3dPillButton(ctx, x + 94, actY, 102, 30, '切换使用', '#3FC475', '#279A56', '#1C733F', '#FFF', 12);
          this._addClippedHit(x + 94, actY, 102, 30, clipTop, clipBottom, () => {
            this.save.theme = id;
            audioEngine.setTheme(id);
            this._persistSave();
            audioEngine.playUiTap();
            this.modal = null;
            this.showToast(`已切换「${t.name}」· 开启${t.collectTag}！`);
          });
        } else if (t.unlockMode === 'share') {
          const buyW = 72;
          const adW = actW - buyW - 8;
          const canBuy = this.save.coins >= (t.priceCoins || 20);
          this._draw3dPillButton(
            ctx,
            x + 94,
            actY,
            buyW,
            30,
            `💎${t.priceCoins}`,
            canBuy ? '#3BB2FF' : '#D5DCE6',
            canBuy ? '#1A8BE8' : '#B4C0CF',
            canBuy ? '#1266B3' : '#8E9BAE',
            canBuy ? '#FFF' : '#536073',
            11.5
          );
          this._addClippedHit(x + 94, actY, buyW, 30, clipTop, clipBottom, () => {
            const res = purchaseThemeWithCoins(this.save, id);
            if (!res.ok) {
              audioEngine.playInvalid();
              this.showToast(`钻石不足（需要 ${res.needed} 💎），可分享好友免费解锁！`);
              return;
            }
            this.save.theme = id;
            audioEngine.setTheme(id);
            this._persistSave();
            audioEngine.playChest();
            this.showToast(`🎉 已用钻石解锁并装备「${t.name}」！`);
          });

          const shareLbl =
            t.adCost > 1
              ? `📤 分享(${adProg}/${t.adCost})`
              : '📤 分享解锁';
          this._draw3dPillButton(ctx, x + 94 + buyW + 8, actY, adW, 30, shareLbl, '#FFC83D', '#E88F00', '#B56B00', '#FFF', 11.5);
          this._addClippedHit(x + 94 + buyW + 8, actY, adW, 30, clipTop, clipBottom, async () => {
            const shareRes = await wxAdapter.shareForReward(`unlock_theme_${id}`, {
              title: `💎 帮我点一下免费解锁「${t.name}」皮肤，一起来玩吧！`,
              rewardLabel: `解锁「${t.name}」`
            });
            if (!shareRes.completed) return;
            recordShareCompleted(this.save);
            const res = unlockThemeByAdStep(this.save, id);
            this._persistSave();
            if (res.ok && res.unlocked) {
              this.save.theme = id;
              audioEngine.setTheme(id);
              this._persistSave();
              audioEngine.playChest();
              this.showToast(`🎉 分享解锁「${t.name}」并已装备！`);
            } else if (res.ok) {
              audioEngine.playClaim();
              this.showToast(`进度 ${res.progress}/${res.needed}，再分享 1 次即可解锁！`);
            }
          });
        } else {
          const canBuy = this.save.coins >= t.priceCoins;
          this._draw3dPillButton(
            ctx,
            x + 94,
            actY,
            actW,
            30,
            `💎 ${t.priceCoins} 钻石购买`,
            canBuy ? '#3BB2FF' : '#D5DCE6',
            canBuy ? '#1A8BE8' : '#B4C0CF',
            canBuy ? '#1266B3' : '#8E9BAE',
            canBuy ? '#FFFFFF' : '#536073',
            12
          );
          this._addClippedHit(x + 94, actY, actW, 30, clipTop, clipBottom, () => {
            const res = purchaseThemeWithCoins(this.save, id);
            if (!res.ok) {
              audioEngine.playInvalid();
              this.showToast(`钻石不足（需要 ${res.needed} 💎），闯关即可获取钻石！`);
              return;
            }
            this.save.theme = id;
            this._persistSave();
            audioEngine.playChest();
            this.showToast(`🎉 已用钻石解锁并装备「${t.name}」！`);
          });
        }
        cy += ch + 10;
      }
      return cy - y;
    }

    if (m.type === 'puzzle') {
      const gallery = getPuzzleGalleryState(this.save);
      const curIdx = Math.max(0, Math.min(gallery.puzzles.length - 1, m.puzzleIndex ?? gallery.activeIndex));
      const puz = gallery.puzzles[curIdx];

      // 3-Picture selector tabs at top
      const tabGap = 6;
      const tabW = (w - tabGap * (gallery.puzzles.length - 1)) / gallery.puzzles.length;
      gallery.puzzles.forEach((p, idx) => {
        const tx = x + idx * (tabW + tabGap);
        const active = idx === curIdx;
        drawRoundRect(ctx, tx, cy, tabW, 30, 12);
        ctx.fillStyle = active ? '#1E88E5' : '#EFE7D8';
        ctx.fill();
        ctx.fillStyle = active ? '#FFFFFF' : '#6A5643';
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${p.completed ? '✅' : '🧩'}${p.title.slice(0, 4)} ${p.collectedCount}/9`, tx + tabW / 2, cy + 15);
        this._addClippedHit(tx, cy, tabW, 30, clipTop, clipBottom, () => {
          audioEngine.playUiTap();
          m.puzzleIndex = idx;
          m.highlightCell = -1;
        });
      });
      cy += 38;

      // Status caption
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = 'bold 12.5px sans-serif';
      if (m.fromWin && m.justCompleted) {
        ctx.fillStyle = '#D97706';
        ctx.fillText(`🏆 恭喜集齐「${puz.title}」！额外奖励 +${m.completeBonus} 💎`, x + w / 2, cy + 10);
      } else if (m.fromWin && m.highlightCell >= 0) {
        ctx.fillStyle = '#1E7E45';
        ctx.fillText(`✨ 过关获得新碎片！「${puz.title}」已集齐 ${puz.collectedCount}/9 块`, x + w / 2, cy + 10);
      } else {
        ctx.fillStyle = '#5A4532';
        ctx.fillText(`「${puz.title}」已收集 ${puz.collectedCount}/9 块（灰色为未解锁碎片）`, x + w / 2, cy + 10);
      }
      cy += 24;

      // 3x3 Brick Jigsaw Board
      const availForBoard = Math.max(176, Math.min(w - 24, clipBottom - clipTop - 134));
      const boardSize = Math.min(246, availForBoard);
      const bx = x + (w - boardSize) / 2;
      const animP = m.highlightCell >= 0 ? Math.min(1, (this.now - (m.animStartMs || this.now)) / 680) : 1;
      drawBrickPuzzleBoard(ctx, {
        x: bx,
        y: cy + 6,
        size: boardSize,
        puzzleId: puz.id,
        collectedCells: puz.pieces,
        highlightCell: m.highlightCell ?? -1,
        animProgress: animP
      });
      cy += boardSize + 20;

      // Bottom action buttons
      if (m.fromWin) {
        const winR = m.winReward || this.lastWinBaseReward || 1;
        if (!this.winTripleClaimed) {
          this._draw3dPillButton(
            ctx,
            x,
            cy,
            w,
            38,
            `📤 分享好友领 3 倍钻石 (+${winR * 3} 💎)`,
            '#FFE066',
            '#F29C00',
            '#C47600',
            '#4D2700',
            13
          );
          this._addClippedHit(x, cy, w, 38, clipTop, clipBottom, async () => {
            const extra = winR * 2;
            const themeObj = THEMES[this.save.theme] || THEMES[DEFAULT_THEME];
            const shareRes = await wxAdapter.shareForReward('winTriple', {
              title: `💎 我刚通关《${themeObj.name}》第 ${this.state ? this.state.levelNumber : 1} 关！`,
              rewardLabel: `额外领取 +${extra} 💎`
            });
            if (!shareRes.completed) return;
            this.winTripleClaimed = true;
            this.save.coins += extra;
            recordShareCompleted(this.save);
            this._persistSave();
            this._spawnFlyingCoins(this.w / 2, this.h / 2, 6);
            this.showToast(`🎉 分享成功！额外到账 +${extra} 💎 钻石！`);
          });
          cy += 46;
        }
        const nextLv = m.nextLevelNum || (this.save.currentLevel || 1) + 1;
        this._draw3dPillButton(ctx, x, cy, w, 44, `▶ 继续挑战第 ${nextLv} 关`, '#3FC475', '#279A56', '#1C733F', '#FFF', 15);
        this._addClippedHit(x, cy, w, 44, clipTop, clipBottom, () => {
          audioEngine.playUiTap();
          this._tryStartPlay(nextLv);
        });
        cy += 52;
        this._draw3dPillButton(ctx, x, cy, w, 36, '🏠 返回主界面', '#F4EBDC', '#E2D1B5', '#C2AC88', '#4A3623', 13);
        this._addClippedHit(x, cy, w, 36, clipTop, clipBottom, () => {
          audioEngine.playUiTap();
          this.modal = null;
          this.screen = 'home';
        });
        cy += 42;
      } else {
        this._draw3dPillButton(
          ctx,
          x,
          cy,
          w,
          44,
          `▶ 去闯第 ${this.save.currentLevel || 1} 关收集碎片`,
          '#3FC475',
          '#279A56',
          '#1C733F',
          '#FFF',
          14.5
        );
        this._addClippedHit(x, cy, w, 44, clipTop, clipBottom, () => {
          audioEngine.playUiTap();
          this._tryStartPlay(this.save.currentLevel || 1);
        });
        cy += 52;
      }

      return cy - y;
    }

    if (m.type === 'checkin') {
      const canClaim = canClaimCheckinToday(this.save);
      const nextDay = getNextCheckinDay(this.save);
      const curStreak = this.save.meta.checkin.streakDay || 0;
      const colW = (w - 16) / 3;
      CHECKIN_REWARDS.forEach((r, idx) => {
        const isSeven = r.day === 7;
        const bx = isSeven ? x : x + (idx % 3) * (colW + 8);
        const by = isSeven ? cy + 168 : cy + Math.floor(idx / 3) * 84;
        const bw = isSeven ? w : colW;
        const bh = isSeven ? 64 : 76;
        const claimed = canClaim ? r.day < nextDay : r.day <= curStreak;
        const today = canClaim && r.day === nextDay;

        drawRoundRect(ctx, bx, by, bw, bh, 14);
        ctx.fillStyle = today ? '#FFF8DB' : claimed ? '#EEF8EE' : '#FAF3E6';
        ctx.fill();
        ctx.strokeStyle = today ? '#F59E0B' : claimed ? '#8BD498' : '#E7D8C0';
        ctx.lineWidth = today ? 2.2 : 1.3;
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#7A6756';
        ctx.font = 'bold 10.5px sans-serif';
        ctx.fillText(`第 ${r.day} 天`, bx + bw / 2, by + 16);
        ctx.font = '20px sans-serif';
        ctx.fillText(claimed ? '✅' : r.icon, bx + bw / 2, by + (isSeven ? 36 : 40));
        ctx.fillStyle = '#3B2B20';
        ctx.font = 'bold 11px sans-serif';
        ctx.fillText(r.label, bx + bw / 2, by + bh - 12);
      });
      cy += 248;

      if (canClaim) {
        this._draw3dPillButton(ctx, x, cy, w, 44, `📤 分享好友双倍领取第 ${nextDay} 天奖励`, '#FFE066', '#F29C00', '#C47600', '#4D2700', 14);
        this._addClippedHit(x, cy, w, 44, clipTop, clipBottom, async () => {
          const shareRes = await wxAdapter.shareForReward('checkinDouble', {
            title: '🌸 每日花园签到双倍领福利，快来一起整理花盆吧！',
            rewardLabel: '双倍领取签到奖励'
          });
          if (!shareRes.completed) return;
          recordShareCompleted(this.save);
          const res = claimCheckin(this.save, { doubled: true });
          if (res.ok) {
            this._persistSave();
            audioEngine.playChest();
            if (res.coinsAdded > 0) this._spawnFlyingCoins(this.w / 2, this.h / 2, 8);
            this.showToast(`📅 分享成功！第 ${res.day} 天双倍签到到账！`);
          }
        });
        cy += 50;
        const halfW = (w - 10) / 2;
        this._draw3dPillButton(ctx, x, cy, halfW, 38, '💎 2钻石双倍领', '#3BB2FF', '#1A8BE8', '#1266B3', '#FFF', 12.5);
        this._addClippedHit(x, cy, halfW, 38, clipTop, clipBottom, () => {
          if (this.save.coins < 2) {
            audioEngine.playInvalid();
            this.showToast('💎 钻石不足 2 个，可分享好友免费双倍领取！');
            return;
          }
          this.save.coins -= 2;
          const res = claimCheckin(this.save, { doubled: true });
          if (res.ok) {
            this._persistSave();
            audioEngine.playChest();
            if (res.coinsAdded > 0) this._spawnFlyingCoins(this.w / 2, this.h / 2, 6);
            this.showToast(`📅 第 ${res.day} 天双倍签到成功！`);
          }
        });
        this._draw3dPillButton(ctx, x + halfW + 10, cy, halfW, 38, '普通领取', '#F5EBDC', '#E6D6BC', '#CBB594', '#4A3623', 13);
        this._addClippedHit(x + halfW + 10, cy, halfW, 38, clipTop, clipBottom, () => {
          const res = claimCheckin(this.save, { doubled: false });
          if (res.ok) {
            this._persistSave();
            audioEngine.playClaim();
            if (res.coinsAdded > 0) this._spawnFlyingCoins(this.w / 2, this.h / 2, 6);
            this.showToast(`📅 第 ${res.day} 天签到成功！`);
          }
        });
        cy += 48;
      } else {
        this._draw3dPillButton(ctx, x, cy, w, 42, '今日已签到，明天继续来领哦 🌷', '#EAE3D7', '#DDD4C5', '#C7BDAE', '#7A6756', 13);
        cy += 50;
      }
      return cy - y;
    }

    if (m.type === 'tasks') {
      const daily = this.save.meta.daily;
      const pts = getDailyActivityPoints(this.save);
      const chestReady = !daily.claimedActivityChest && pts >= 75;

      drawRoundRect(ctx, x, cy, w, 58, 14);
      ctx.fillStyle = '#FFF8E6';
      ctx.fill();
      ctx.strokeStyle = '#F2D08A';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.fillStyle = '#5A3E1B';
      ctx.font = 'bold 12.5px sans-serif';
      ctx.fillText(`今日活跃度 ${pts}/100`, x + 12, cy + 20);
      drawRoundRect(ctx, x + 12, cy + 32, w - 108, 10, 5);
      ctx.fillStyle = '#EBDCC1';
      ctx.fill();
      drawRoundRect(ctx, x + 12, cy + 32, Math.max(8, ((w - 108) * Math.min(100, pts)) / 100), 10, 5);
      ctx.fillStyle = '#F59E0B';
      ctx.fill();

      this._draw3dPillButton(
        ctx,
        x + w - 86,
        cy + 11,
        76,
        36,
        daily.claimedActivityChest ? '✅已开' : '🎁75箱',
        chestReady ? '#FFE066' : '#EDE4D3',
        chestReady ? '#F29C00' : '#DED2BE',
        chestReady ? '#B86E00' : '#BFB09A',
        '#4D2700',
        11.5
      );
      if (chestReady) {
        this._addClippedHit(x + w - 86, cy + 11, 76, 36, clipTop, clipBottom, () => {
          const res = claimDailyActivityChest(this.save);
          if (res.ok) {
            this._persistSave();
            audioEngine.playChest();
            this._spawnFlyingCoins(this.w / 2, this.h / 2, 10);
            this.showToast('🎁 活跃宝箱开启！+150 💎 钻石！');
          }
        });
      }
      cy += 68;

      const rowTints = ['#FFF8EC', '#F0FDF6', '#F0F7FF', '#F6F2FF', '#FFF2F6'];
      DAILY_TASKS.forEach((t, rIdx) => {
        const cur = Math.min(t.target, daily[t.stat] || 0);
        const claimed = daily.claimedTasks.includes(t.id);
        const ready = !claimed && cur >= t.target;
        cy = this._drawMetaRowCard(ctx, x, cy, w, {
          icon: t.icon,
          title: t.title,
          desc: t.desc,
          progressText: `${cur}/${t.target}`,
          pct: cur / t.target,
          btnText: claimed ? '已领' : `+${t.rewardCoins}💎`,
          ready,
          claimed,
          rowBg: rowTints[rIdx % rowTints.length],
          clipTop,
          clipBottom,
          onClaim: () => {
            const res = claimDailyTask(this.save, t.id);
            if (res.ok) {
              this._persistSave();
              audioEngine.playClaim();
              this._spawnFlyingCoins(this.w / 2, this.h / 2, 6);
              this.showToast(`📋 领取任务奖励 +${res.coinsAdded} 💎！`);
            }
          }
        });
      });
      return cy - y;
    }

    if (m.type === 'collection') {
      const fc = this.save.meta.flowerCollection;
      const disc = getDiscoveredColorCount(this.save.meta);
      ctx.fillStyle = '#6B5846';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`已点亮 ${disc}/7 种收集物（升星可领钻石）`, x + w / 2, cy + 12);
      cy += 28;

      const colBgMap = {
        red: '#FFF0F2',
        yellow: '#FFFBEB',
        blue: '#EFF8FF',
        purple: '#F6F0FF',
        pink: '#FFF0F7',
        orange: '#FFF5EB',
        mint: '#EDFCF9'
      };
      for (const colorKey of COLOR_ORDER) {
        const c = COLORS[colorKey];
        const count = fc[colorKey] || 0;
        const stars = getFlowerStarLevel(count);
        const claimed = this.save.meta.claimedCollectionStars[colorKey] || 0;
        const canClaim = stars > claimed;
        let claimCoins = 0;
        for (let s = claimed + 1; s <= stars; s++) claimCoins += s;
        claimCoins = Math.min(10, claimCoins);

        const ch = 72;
        drawRoundRect(ctx, x, cy, w, ch, 14);
        ctx.fillStyle = canClaim ? '#FFF9E6' : colBgMap[colorKey] || '#FAF3E6';
        ctx.fill();
        ctx.strokeStyle = canClaim ? '#F4B942' : '#E5DAC8';
        ctx.lineWidth = 1.4;
        ctx.stroke();

        drawItem(ctx, x + 32, cy + 36, 38, colorKey, { mystery: count === 0, theme: this.save.theme });
        ctx.textAlign = 'left';
        ctx.fillStyle = '#3B2B20';
        ctx.font = 'bold 13px sans-serif';
        ctx.fillText(`${c.flowerName}  ${'★'.repeat(stars)}${'☆'.repeat(5 - stars)}`, x + 60, cy + 24);
        ctx.fillStyle = '#7A6756';
        ctx.font = '11px sans-serif';
        const nextT = COLLECTION_STAR_THRESHOLDS[stars] || 35;
        ctx.fillText(`累计收齐 ${count} 组${stars < 5 ? ` · 下星需 ${nextT} 组` : ' · 已满星'}`, x + 60, cy + 48);

        if (canClaim) {
          this._draw3dPillButton(ctx, x + w - 78, cy + 20, 70, 30, `+${claimCoins}💎`, '#3FC475', '#279A56', '#1C733F', '#FFF', 11);
          this._addClippedHit(x + w - 78, cy + 20, 70, 30, clipTop, clipBottom, () => {
            const res = claimCollectionStarReward(this.save, colorKey);
            if (res.ok) {
              this._persistSave();
              audioEngine.playClaim();
              this._spawnFlyingCoins(this.w / 2, this.h / 2, 7);
              this.showToast(`💎 图鉴升星奖励 +${res.coinsAdded} 💎！`);
            }
          });
        }
        cy += ch + 8;
      }
      return cy - y;
    }

    if (m.type === 'achievements') {
      const claimedSet = new Set(this.save.meta.claimedAchievements);
      const achTints = ['#FFF8EC', '#F0FDF6', '#F0F7FF', '#F6F2FF', '#FFF2F6', '#FFF4EC'];
      ACHIEVEMENTS.forEach((ach, aIdx) => {
        const cur = Math.min(ach.target, getAchievementProgress(this.save, ach));
        const claimed = claimedSet.has(ach.id);
        const ready = !claimed && cur >= ach.target;
        cy = this._drawMetaRowCard(ctx, x, cy, w, {
          icon: ach.icon,
          title: ach.title,
          desc: ach.desc,
          progressText: `${cur}/${ach.target}`,
          pct: cur / ach.target,
          btnText: claimed ? '已领' : `+${ach.rewardCoins}💎`,
          ready,
          claimed,
          rowBg: achTints[aIdx % achTints.length],
          clipTop,
          clipBottom,
          onClaim: () => {
            const res = claimAchievement(this.save, ach.id);
            if (res.ok) {
              this._persistSave();
              audioEngine.playChest();
              this._spawnFlyingCoins(this.w / 2, this.h / 2, 8);
              this.showToast(`🏅 成就奖励 +${res.coinsAdded} 💎！`);
            }
          }
        });
      });
      return cy - y;
    }

    if (m.type === 'leaderboard') {
      const rankAreaH = Math.max(150, clipBottom - clipTop - 54);

      // Composite real WeChat Open Data Context sharedCanvas 1:1 (exact width & height matched!)
      if (this._openDataCtx && this._openDataCtx.canvas) {
        try {
          ctx.drawImage(this._openDataCtx.canvas, x, clipTop, w, rankAreaH);
        } catch {
          // ignore if sharedCanvas is not ready
        }
      } else {
        // Clean real-only fallback with per-level title badge
        const rows = buildLeaderboardEntries(this.save);
        let ry = cy + 4;
        for (const r of rows) {
          const rh = 58;
          drawRoundRect(ctx, x, ry, w, rh, 14);
          ctx.fillStyle = '#FFF8DE';
          ctx.fill();
          ctx.strokeStyle = '#F2BE42';
          ctx.lineWidth = 1.8;
          ctx.stroke();

          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.font = '18px sans-serif';
          ctx.fillText('🥇', x + 22, ry + rh / 2);
          ctx.fillText(r.avatar, x + 52, ry + rh / 2);

          ctx.textAlign = 'left';
          ctx.fillStyle = '#3B2B20';
          ctx.font = 'bold 13px sans-serif';
          ctx.fillText(`${r.name} (我)`, x + 74, ry + 19);
          ctx.fillStyle = '#1D6FD8';
          ctx.font = 'bold 10.5px sans-serif';
          ctx.fillText(`👑 ${r.title} · 🔥${r.streak}连胜`, x + 74, ry + 39);

          ctx.textAlign = 'right';
          ctx.fillStyle = '#248A4E';
          ctx.font = 'bold 13px sans-serif';
          ctx.fillText(`第 ${r.cleared} 关`, x + w - 12, ry + rh / 2);
          ry += rh + 12;
        }
        ctx.textAlign = 'center';
        ctx.fillStyle = '#8B7763';
        ctx.font = '11.5px sans-serif';
        ctx.fillText('每通过 1 关即可解锁全新好友榜称号', x + w / 2, ry + 18);
        ctx.fillText('邀请微信好友加入后将自动同步上榜', x + w / 2, ry + 38);
      }

      const btnY = clipBottom - 44;
      this._draw3dPillButton(ctx, x, btnY, w, 40, '📤 邀请微信好友来冲榜 (+30💎)', '#3FC475', '#279A56', '#1C733F', '#FFF', 13);
      this._addClippedHit(x, btnY, w, 40, clipTop, clipBottom, () => this._handleShare());
      // OpenDataContext handles its own scrolling & scrollbar so Main Domain does not draw a duplicate bar!
      return 0;
    }

    if (m.type === 'supply') {
      const supplyLeft = Math.max(0, 5 - (this.save.meta.daily.dailySupplyAds || 0));
      const sharesLeft = Math.max(0, 3 - (this.save.meta.daily.dailyShares || 0));

      cy = this._drawMetaRowCard(ctx, x, cy, w, {
        icon: '🧰',
        title: '分享领辅助礼包（推荐）',
        desc: `分享好友领 提示×1 + 重排×1（剩余 ${supplyLeft}/5 次）`,
        btnText: supplyLeft > 0 ? '📤免费领' : '已领完',
        ready: supplyLeft > 0,
        adStyle: true,
        clipTop,
        clipBottom,
        onClaim: async () => {
          const themeObj = THEMES[this.save.theme] || THEMES[DEFAULT_THEME];
          const shareRes = await wxAdapter.shareForReward('supplyPack', {
            title: `💎 分享好友免费领《${themeObj.name}》提示与重排辅助，一起来玩！`,
            rewardLabel: '领取 提示×1 + 重排×1'
          });
          if (!shareRes.completed) return;
          recordShareCompleted(this.save, { isSupply: true });
          this.save.inventory.hint = (this.save.inventory.hint || 0) + 1;
          this.save.inventory.shuffle = (this.save.inventory.shuffle || 0) + 1;
          this._persistSave();
          audioEngine.playChest();
          this.showToast('🧰 分享成功！获得 提示×1 + 重排×1！');
        }
      });

      cy = this._drawMetaRowCard(ctx, x, cy, w, {
        icon: '🛒',
        title: '钻石购买辅助礼包',
        desc: `花费 6 💎 立即购买 提示×1 + 重排×1（现有 ${this.save.coins} 💎）`,
        btnText: '💎 6购买',
        ready: this.save.coins >= 6,
        clipTop,
        clipBottom,
        onClaim: () => {
          if (this.save.coins < 6) {
            audioEngine.playInvalid();
            this.showToast('💎 钻石不足 6 个，可上方分享好友免费领取！');
            return;
          }
          this.save.coins -= 6;
          this.save.inventory.hint = (this.save.inventory.hint || 0) + 1;
          this.save.inventory.shuffle = (this.save.inventory.shuffle || 0) + 1;
          this._persistSave();
          audioEngine.playChest();
          this.showToast('💎 购买成功！获得 提示×1 + 重排×1！');
        }
      });

      cy = this._drawMetaRowCard(ctx, x, cy, w, {
        icon: '💎',
        title: '分享好友领钻石',
        desc: `分享微信好友领 +3 钻石（剩余 ${supplyLeft}/5 次）`,
        btnText: supplyLeft > 0 ? '📤领+3' : '已领完',
        ready: supplyLeft > 0,
        adStyle: true,
        clipTop,
        clipBottom,
        onClaim: async () => {
          const themeObj = THEMES[this.save.theme] || THEMES[DEFAULT_THEME];
          const shareRes = await wxAdapter.shareForReward('supplyCoin', {
            title: `💎 这款《${themeObj.name}》整理小游戏超解压，快来和我一起玩！`,
            rewardLabel: '领取 +3 💎'
          });
          if (!shareRes.completed) return;
          recordShareCompleted(this.save, { isSupply: true });
          this.save.coins += 3;
          this._persistSave();
          this._spawnFlyingCoins(this.w / 2, this.h / 2, 4);
          this.showToast('💎 分享成功！+3 钻石已到账！');
        }
      });

      cy = this._drawMetaRowCard(ctx, x, cy, w, {
        icon: '📤',
        title: '邀请好友打榜',
        desc: `邀请微信好友上榜领 +2 钻石（剩余 ${sharesLeft}/3 次）`,
        btnText: sharesLeft > 0 ? '邀请+2' : '已达上限',
        ready: sharesLeft > 0,
        clipTop,
        clipBottom,
        onClaim: () => this._handleShare()
      });

      return cy - y;
    }

    if (m.type === 'playLimit') {
      const targetLv = m.pendingLevel || this.save.currentLevel || 1;
      ctx.fillStyle = '#5A4532';
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`每天免费挑战 ${DAILY_PLAY_LIMIT} 次，今日已用完`, x + w / 2, cy + 20);
      ctx.fillStyle = '#7A6756';
      ctx.font = '12px sans-serif';
      ctx.fillText('分享给微信好友可免费继续畅玩，也可使用钻石补充', x + w / 2, cy + 44);
      cy += 68;

      this._draw3dPillButton(
        ctx,
        x,
        cy,
        w,
        46,
        `📤 分享好友免费玩 (+${SHARE_PLAY_REFILL_AMOUNT} 次·推荐)`,
        '#FFE066',
        '#F29C00',
        '#C47600',
        '#4D2700',
        14
      );
      this._addClippedHit(x, cy, w, 46, clipTop, clipBottom, async () => {
        const themeObj = THEMES[this.save.theme] || THEMES[DEFAULT_THEME];
        const shareRes = await wxAdapter.shareForReward('playRefill', {
          title: `💎 我在《${themeObj.name}》闯到第 ${targetLv} 关了，一起来挑战！`,
          rewardLabel: `免费增加 ${SHARE_PLAY_REFILL_AMOUNT} 次挑战`
        });
        if (!shareRes.completed) return;
        recordShareCompleted(this.save);
        refillDailyPlayWithShare(this.save);
        this._persistSave();
        this.modal = null;
        this.showToast(`🎉 分享成功！已补充 +${SHARE_PLAY_REFILL_AMOUNT} 次挑战！`);
        this._tryStartPlay(targetLv);
      });
      cy += 58;

      this._draw3dPillButton(
        ctx,
        x,
        cy,
        w,
        42,
        `💎 花费 ${PLAY_REFILL_DIAMOND_COST} 钻石补充 1 次（现有 ${this.save.coins}）`,
        '#E8F2FF',
        '#CBE3FF',
        '#8CB8EE',
        '#184A8C',
        13
      );
      this._addClippedHit(x, cy, w, 42, clipTop, clipBottom, () => {
        const r = refillDailyPlayWithDiamonds(this.save);
        if (!r.ok) {
          audioEngine.playInvalid();
          this.showToast('💎 钻石不足，可分享好友免费增加挑战次数！');
          return;
        }
        this._persistSave();
        this.modal = null;
        this.showToast(`💎 已补充 1 次挑战！`);
        this._tryStartPlay(targetLv);
      });
      cy += 52;
      return cy - y;
    }

    if (m.type === 'confirmExit') {
      const lv = this.state ? this.state.levelNumber : this.save.currentLevel || 1;
      ctx.fillStyle = '#5A4532';
      ctx.font = 'bold 15px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`确定要退出第 ${lv} 关返回主界面吗？`, x + w / 2, cy + 26);
      ctx.fillStyle = '#7A6756';
      ctx.font = '12px sans-serif';
      ctx.fillText('退出后当前盘面进度将重置，确认是否退出', x + w / 2, cy + 52);
      cy += 82;

      const halfW = (w - 12) / 2;
      this._draw3dPillButton(ctx, x, cy, halfW, 44, '继续游玩', '#3FC475', '#279A56', '#1C733F', '#FFF', 14.5);
      this._addClippedHit(x, cy, halfW, 44, clipTop, clipBottom, () => {
        audioEngine.playUiTap();
        this.modal = null;
      });

      this._draw3dPillButton(ctx, x + halfW + 12, cy, halfW, 44, '确认退出', '#F87171', '#DC2626', '#991B1B', '#FFF', 14.5);
      this._addClippedHit(x + halfW + 12, cy, halfW, 44, clipTop, clipBottom, () => {
        audioEngine.playUiTap();
        this.modal = null;
        this.activeGuide = null;
        this.stuckBanner = null;
        this.screen = 'home';
      });
      cy += 56;
      return cy - y;
    }

    if (m.type === 'boosterEmpty') {
      const key = m.boosterKey;
      const names = { hint: '💡 智能提示', shuffle: '🔀 打散重排', extraRope: '➕ 浅白空盒' };
      const price = BOOSTER_PRICES[key] || 50;
      ctx.fillStyle = '#5A4532';
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`「${names[key] || '辅助'}」免费次数已用完`, x + w / 2, cy + 20);
      cy += 44;

      this._draw3dPillButton(ctx, x, cy, w, 46, '📤 分享好友免费使用 1 次（推荐）', '#FFE066', '#F29C00', '#C47600', '#4D2700', 14);
      this._addClippedHit(x, cy, w, 46, clipTop, clipBottom, async () => {
        const themeObj = THEMES[this.save.theme] || THEMES[DEFAULT_THEME];
        const shareRes = await wxAdapter.shareForReward('booster', {
          title: `💎 我在《${themeObj.name}》这一关需要灵感，快来一起玩！`,
          rewardLabel: '免费使用 1 次'
        });
        if (!shareRes.completed) return;
        recordShareCompleted(this.save);
        recordBoosterUsed(this.save);
        this._persistSave();
        this.modal = null;
        if (key === 'hint') {
          const hint = getHintMove(this.state, { maxNodes: 6000, avoidReverseOf: this.lastMove });
          if (hint.found && hint.move) this._showHintMove(hint);
        } else if (key === 'shuffle') this._executeShuffleFree();
        else if (key === 'extraRope') this._executeExtraRopeFree();
      });
      cy += 58;

      this._draw3dPillButton(ctx, x, cy, w, 42, `💎 花费 ${price} 钻石使用（现有 ${this.save.coins}）`, '#E8F2FF', '#CBE3FF', '#8CB8EE', '#184A8C', 13);
      this._addClippedHit(x, cy, w, 42, clipTop, clipBottom, () => {
        if (this.save.coins < price) {
          this.showToast('💎 钻石不足，可分享好友免费使用！');
          return;
        }
        this.save.coins -= price;
        recordBoosterUsed(this.save);
        this._persistSave();
        this.modal = null;
        if (key === 'hint') {
          const hint = getHintMove(this.state, { maxNodes: 6000, avoidReverseOf: this.lastMove });
          if (hint.found && hint.move) this._showHintMove(hint);
        } else if (key === 'shuffle') this._executeShuffleFree();
        else if (key === 'extraRope') this._executeExtraRopeFree();
      });
      cy += 52;
      return cy - y;
    }

    if (m.type === 'confirmExit') {
      const lv = this.state ? this.state.levelNumber : this.save.currentLevel || 1;
      ctx.fillStyle = '#5A4532';
      ctx.font = 'bold 15px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`确定要退出第 ${lv} 关返回主界面吗？`, x + w / 2, cy + 26);
      ctx.fillStyle = '#7A6756';
      ctx.font = '12px sans-serif';
      ctx.fillText('退出后当前盘面进度将重置，确认是否退出', x + w / 2, cy + 52);
      cy += 82;

      const halfW = (w - 12) / 2;
      this._draw3dPillButton(ctx, x, cy, halfW, 44, '继续游玩', '#3FC475', '#279A56', '#1C733F', '#FFF', 14.5);
      this._addClippedHit(x, cy, halfW, 44, clipTop, clipBottom, () => {
        audioEngine.playUiTap();
        this.modal = null;
      });

      this._draw3dPillButton(ctx, x + halfW + 12, cy, halfW, 44, '确认退出', '#F87171', '#DC2626', '#991B1B', '#FFF', 14.5);
      this._addClippedHit(x + halfW + 12, cy, halfW, 44, clipTop, clipBottom, () => {
        audioEngine.playUiTap();
        this.modal = null;
        this.activeGuide = null;
        this.stuckBanner = null;
        this.screen = 'home';
      });
      cy += 56;
      return cy - y;
    }

    if (m.type === 'win') {
      const reward = this.lastWinBaseReward;
      const newCleared = Math.max((this.save.clearedLevels || []).length, (this.save.maxLevelReached || 1) - 1);
      const newTitle = getLevelRankTitle(newCleared);
      const pGain = this.lastPuzzleGain;

      ctx.textAlign = 'center';
      ctx.fillStyle = '#5A4532';
      ctx.font = 'bold 13.5px sans-serif';
      ctx.fillText(`第 ${this.state.levelNumber} 关完美收齐 · 步数 ${this.state.moves} · 🔥${this.save.streak}连胜`, x + w / 2, cy + 16);

      // Diamond reward + new rank title + puzzle piece pill
      drawRoundRect(ctx, x, cy + 30, w, 44, 14);
      ctx.fillStyle = '#EFF6FF';
      ctx.fill();
      ctx.strokeStyle = '#93C5FD';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = '#1D4ED8';
      ctx.font = 'bold 13px sans-serif';
      ctx.fillText(
        `💎 过关奖励 +${reward} 钻石  ·  👑 新称号「${newTitle}」`,
        x + w / 2,
        cy + 46
      );
      ctx.fillStyle = '#1E7E45';
      ctx.font = 'bold 11.5px sans-serif';
      ctx.fillText(
        pGain && pGain.granted
          ? `🧩 获得 1 块积木碎片（「${pGain.puzzle.title}」 ${pGain.collectedCount}/9）`
          : '🧩 全部积木拼图已集齐！',
        x + w / 2,
        cy + 64
      );
      cy += 84;

      const tripleLbl = this.winTripleClaimed
        ? '✅ 已领取 3 倍钻石！'
        : `📤 分享好友领 3 倍钻石 (+${reward * 3} 💎)`;
      this._draw3dPillButton(ctx, x, cy, w, 44, tripleLbl, '#FFE066', '#F29C00', '#C47600', '#4D2700', 13.5);
      if (!this.winTripleClaimed) {
        this._addClippedHit(x, cy, w, 44, clipTop, clipBottom, async () => {
          const extra = reward * 2;
          const themeObj = THEMES[this.save.theme] || THEMES[DEFAULT_THEME];
          const shareRes = await wxAdapter.shareForReward('winTriple', {
            title: `💎 我刚通关《${themeObj.name}》第 ${this.state.levelNumber} 关，解锁称号「${newTitle}」！`,
            rewardLabel: `额外领取 +${extra} 💎`
          });
          if (!shareRes.completed) return;
          this.winTripleClaimed = true;
          this.save.coins += extra;
          recordShareCompleted(this.save);
          this._persistSave();
          this._spawnFlyingCoins(this.w / 2, this.h / 2, 10);
          this.showToast(`🎉 分享成功！额外到账 +${extra} 💎 钻石！`);
        });
      }
      cy += 54;

      // Mandatory flow to Brick Jigsaw Puzzle Gallery after every cleared level!
      this._draw3dPillButton(ctx, x, cy, w, 46, '🧩 放入积木拼图碎片 →', '#3FC475', '#279A56', '#1C733F', '#FFF', 15);
      this._addClippedHit(x, cy, w, 46, clipTop, clipBottom, () => {
        audioEngine.playChest();
        this._openPuzzleGallery({ fromWin: true, puzzleGain: this.lastPuzzleGain });
      });
      cy += 56;

      const halfW = (w - 10) / 2;
      this._draw3dPillButton(ctx, x, cy, halfW, 38, '🏆 好友排行', '#F4EBDC', '#E2D1B5', '#C2AC88', '#4A3623', 12.5);
      this._addClippedHit(x, cy, halfW, 38, clipTop, clipBottom, () => {
        audioEngine.playUiTap();
        this._openFriendsLeaderboard();
      });

      this._draw3dPillButton(ctx, x + halfW + 10, cy, halfW, 38, '🏠 返回主页', '#F4EBDC', '#E2D1B5', '#C2AC88', '#4A3623', 12.5);
      this._addClippedHit(x + halfW + 10, cy, halfW, 38, clipTop, clipBottom, () => {
        this.modal = null;
        this.screen = 'home';
      });
      cy += 48;
      return cy - y;
    }

    return 40;
  }

  /**
   * Highly visible, eye-catching bottom rescue alert when no legal moves remain or trapped in a deadlock loop.
   * Positioned at the bottom so the upper shelf & items remain uncovered for inspection,
   * with a bright pulsing red-coral alert badge so players notice immediately!
   */
  _renderStuckBottomBar(ctx) {
    const sb = this.stuckBanner;
    const canAdd = this.state && this.state.extraRopesUsed < MAX_EXTRA_ROPES;
    const barW = Math.min(this.w - 14, 404);
    const barH = canAdd ? 132 : 94;
    const bx = (this.w - barW) / 2;
    const by = this.h - this.safeBottom - barH - 6;
    const pulse = 0.55 + Math.sin(this.now / 180) * 0.45;

    ctx.save();
    // Vivid attention-grabbing pulsing coral-red outer glow
    ctx.shadowColor = `rgba(239, 68, 68, ${(0.28 + pulse * 0.28).toFixed(2)})`;
    ctx.shadowBlur = 18 + pulse * 8;
    ctx.shadowOffsetY = -2;
    drawRoundRect(ctx, bx, by, barW, barH, 20);
    const bgGrad = ctx.createLinearGradient(0, by, 0, by + barH);
    bgGrad.addColorStop(0, 'rgba(255, 245, 242, 0.95)');
    bgGrad.addColorStop(1, 'rgba(255, 251, 240, 0.94)');
    ctx.fillStyle = bgGrad;
    ctx.fill();
    ctx.strokeStyle = `rgba(239, 68, 68, ${(0.68 + pulse * 0.32).toFixed(2)})`;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();

    // High-contrast floating red warning pill sticking slightly above top edge!
    const badgeW = sb.isLoop ? 186 : 196;
    const badgeH = 26;
    const badgeX = bx + 12;
    const badgeY = by - 13;
    ctx.save();
    drawRoundRect(ctx, badgeX, badgeY, badgeW, badgeH, 13);
    ctx.fillStyle = '#EF4444';
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 12.5px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      sb.isLoop ? '⚠️ 已陷入死循环 · 无法过关' : '⚠️ 无可移动！当前已卡关',
      badgeX + badgeW / 2,
      badgeY + badgeH / 2 + 0.5
    );
    ctx.restore();

    // Prominent subtitle inside banner
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#991B1B';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText('上方盘面已无可行操作，可检查后点下方救援', bx + 12, by + 26);

    // Dismiss button so player can even close the strip to inspect freely
    const closeW = 50;
    const closeX = bx + barW - closeW - 8;
    drawRoundRect(ctx, closeX, by + 13, closeW, 24, 12);
    ctx.fillStyle = '#FEE2E2';
    ctx.fill();
    ctx.strokeStyle = '#FCA5A5';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#991B1B';
    ctx.font = 'bold 10.5px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('收起 ✕', closeX + closeW / 2, by + 25);
    this._addHit(closeX - 4, by + 8, closeW + 8, 30, () => {
      audioEngine.playUiTap();
      this.stuckBanner = null;
    });

    let rowY = by + 44;
    if (canAdd) {
      const topGap = 8;
      const topLeftW = Math.round((barW - 20 - topGap) * 0.58);
      const topRightW = barW - 20 - topGap - topLeftW;
      this._draw3dPillButton(
        ctx,
        bx + 10,
        rowY,
        topLeftW,
        36,
        '📤 分享免费加空位',
        '#FFE066',
        '#F29C00',
        '#C47600',
        '#4D2700',
        12.5
      );
      this._addHit(bx + 10, rowY, topLeftW, 36, async () => {
        const themeObj = THEMES[this.save.theme] || THEMES[DEFAULT_THEME];
        const shareRes = await wxAdapter.shareForReward('extraRope', {
          title: `💎 我在《${themeObj.name}》卡关了，帮我点一下免费加空位破局！`,
          rewardLabel: '免费加空位'
        });
        if (!shareRes.completed) return;
        recordShareCompleted(this.save);
        this._persistSave();
        this.stuckBanner = null;
        this._executeExtraRopeFree();
      });

      const extraCost = BOOSTER_PRICES.extraRope || 5;
      this._draw3dPillButton(
        ctx,
        bx + 10 + topLeftW + topGap,
        rowY,
        topRightW,
        36,
        `💎 ${extraCost} 钻石加空位`,
        '#E8F2FF',
        '#CBE3FF',
        '#8CB8EE',
        '#184A8C',
        12
      );
      this._addHit(bx + 10 + topLeftW + topGap, rowY, topRightW, 36, () => {
        if (this.save.coins < extraCost) {
          audioEngine.playInvalid();
          this.showToast(`💎 钻石不足 ${extraCost} 个，可左侧分享好友免费加空位！`);
          return;
        }
        this.save.coins -= extraCost;
        recordBoosterUsed(this.save);
        this._persistSave();
        this.stuckBanner = null;
        this._executeExtraRopeFree();
      });
      rowY += 44;
    }

    const gap = 8;
    const shufflePrice = BOOSTER_PRICES.shuffle || 4;
    const actions = [
      {
        label: '↩ 撤销',
        top: '#3FC475',
        bot: '#279A56',
        lip: '#1C733F',
        txt: '#FFF',
        fn: () => this._handleUndo()
      },
      {
        label: `🔀 重排 (分享/${shufflePrice}💎)`,
        top: '#3BB2FF',
        bot: '#1A8BE8',
        lip: '#1266B3',
        txt: '#FFF',
        fn: () => {
          if (this.isAnimating || this.state.status === 'won') return;
          // Stuck/fail shuffle ALWAYS requires Share or Diamonds!
          audioEngine.playUiTap();
          this.modal = { type: 'boosterEmpty', boosterKey: 'shuffle', scrollY: 0, maxScrollY: 0 };
        }
      }
    ];
    const btnW = (barW - 20 - gap * (actions.length - 1)) / actions.length;
    actions.forEach((a, i) => {
      const ax = bx + 10 + i * (btnW + gap);
      this._draw3dPillButton(ctx, ax, rowY, btnW, 30, a.label, a.top, a.bot, a.lip, a.txt, 12);
      this._addHit(ax, rowY, btnW, 30, a.fn);
    });
  }

  _drawMetaRowCard(ctx, x, cy, w, cfg) {
    const ch = 66;
    drawRoundRect(ctx, x, cy, w, ch, 14);
    ctx.fillStyle = cfg.ready ? '#FFF9E6' : cfg.rowBg || '#FAF3E6';
    ctx.fill();
    ctx.strokeStyle = cfg.ready ? '#F4B942' : '#EADBC5';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '22px sans-serif';
    ctx.fillText(cfg.icon, x + 26, cy + ch / 2);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#3B2B20';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText(cfg.title, x + 50, cy + 20);
    if (cfg.progressText) {
      ctx.textAlign = 'right';
      ctx.fillStyle = '#9A6C2E';
      ctx.font = 'bold 11px sans-serif';
      ctx.fillText(cfg.progressText, x + w - 88, cy + 20);
    }

    ctx.textAlign = 'left';
    ctx.fillStyle = '#7A6756';
    ctx.font = '10.5px sans-serif';
    ctx.fillText(cfg.desc.slice(0, 22), x + 50, cy + 38);

    if (typeof cfg.pct === 'number') {
      const bw = w - 142;
      drawRoundRect(ctx, x + 50, cy + 50, bw, 6, 3);
      ctx.fillStyle = '#E7DAC7';
      ctx.fill();
      drawRoundRect(ctx, x + 50, cy + 50, Math.max(4, bw * Math.min(1, cfg.pct)), 6, 3);
      ctx.fillStyle = '#2FA35E';
      ctx.fill();
    }

    const bx = x + w - 76;
    const by = cy + 17;
    if (cfg.ready) {
      this._draw3dPillButton(
        ctx,
        bx,
        by,
        68,
        32,
        cfg.btnText,
        cfg.adStyle ? '#FFE066' : '#3FC475',
        cfg.adStyle ? '#F29C00' : '#279A56',
        cfg.adStyle ? '#B86E00' : '#1C733F',
        cfg.adStyle ? '#4D2700' : '#FFF',
        11
      );
      this._addClippedHit(bx, by, 68, 32, cfg.clipTop, cfg.clipBottom, cfg.onClaim);
    } else {
      drawRoundRect(ctx, bx, by, 68, 32, 11);
      ctx.fillStyle = '#E6DAC7';
      ctx.fill();
      ctx.fillStyle = '#7D6955';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(cfg.btnText, bx + 34, by + 16);
    }

    return cy + ch + 8;
  }

  _renderAchBanner(ctx) {
    const bw = Math.min(this.w - 32, 330);
    const bx = (this.w - bw) / 2;
    const by = this.safeTop + 6;
    drawRoundRect(ctx, bx, by, bw, 52, 16);
    ctx.fillStyle = '#472E16';
    ctx.fill();
    ctx.strokeStyle = '#F6C453';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '24px sans-serif';
    ctx.fillText(this.achBanner.icon, bx + 28, by + 26);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#FFE17D';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText(this.achBanner.title, bx + 52, by + 18);
    ctx.fillStyle = '#FFF9EB';
    ctx.font = '11px sans-serif';
    ctx.fillText(this.achBanner.desc, bx + 52, by + 36);
  }

  _renderToast(ctx) {
    ctx.save();
    ctx.font = 'bold 13px sans-serif';
    const tw = Math.min(this.w - 32, ctx.measureText(this.toast.text).width + 32);
    const tx = (this.w - tw) / 2;
    const ty = Math.round(this.h * 0.46);
    drawRoundRect(ctx, tx, ty, tw, 36, 18);
    ctx.fillStyle = 'rgba(255, 253, 248, 0.84)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(188, 158, 120, 0.45)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = '#3B2B20';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(this.toast.text, this.w / 2, ty + 18);
    ctx.restore();
  }

  // ==================== SHARED UI HELPERS ====================

  _drawMedalBadge(ctx, cx, cy) {
    ctx.save();
    // V-shaped festive red-blue ribbon at top
    ctx.beginPath();
    ctx.moveTo(cx - 5.5, cy - 11);
    ctx.lineTo(cx - 1.5, cy - 3);
    ctx.lineTo(cx + 1.5, cy - 3);
    ctx.lineTo(cx + 5.5, cy - 11);
    ctx.closePath();
    ctx.fillStyle = '#E11D48';
    ctx.fill();

    // Gleaming 3D gold medal disc
    const grad = ctx.createRadialGradient(cx - 3, cy - 2, 1, cx, cy + 1, 9.5);
    grad.addColorStop(0, '#FFF7B8');
    grad.addColorStop(0.55, '#FACC15');
    grad.addColorStop(1, '#D97706');
    ctx.beginPath();
    ctx.arc(cx, cy + 1.5, 9, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = '#B45309';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Tiny inner star
    ctx.fillStyle = '#FFFBEB';
    ctx.font = 'bold 9.5px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('★', cx, cy + 2);
    ctx.restore();
  }

  _drawGlassPill(ctx, x, y, w, h, text, color = '#3B2B20', fontSize = 13, opts = {}) {
    ctx.save();
    drawRoundRect(ctx, x, y, w, h, h / 2);
    ctx.fillStyle = opts.bg || 'rgba(255, 253, 247, 0.92)';
    ctx.fill();
    ctx.strokeStyle = opts.border || 'rgba(173, 134, 96, 0.28)';
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.font = `bold ${fontSize}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x + w / 2, y + h / 2 + 0.5);
    ctx.restore();
  }

  _draw3dPillButton(ctx, x, y, w, h, text, topCol, botCol, lipCol, textCol, fontSize = 14) {
    ctx.save();
    drawRoundRect(ctx, x, y + 3, w, h, h / 2.4);
    ctx.fillStyle = lipCol;
    ctx.fill();

    const grad = ctx.createLinearGradient(0, y, 0, y + h);
    grad.addColorStop(0, topCol);
    grad.addColorStop(1, botCol);
    drawRoundRect(ctx, x, y, w, h, h / 2.4);
    ctx.fillStyle = grad;
    ctx.fill();

    // Soft top gloss
    drawRoundRect(ctx, x + 6, y + 3, w - 12, h * 0.36, h / 4);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
    ctx.fill();

    ctx.fillStyle = textCol;
    ctx.font = `bold ${fontSize}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x + w / 2, y + h / 2 + 0.5);
    ctx.restore();
  }
}
