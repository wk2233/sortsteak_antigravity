import test from 'node:test';
import assert from 'node:assert/strict';

import {
  createGameState,
  getMovableSegment,
  canMove,
  applyMove,
  applyUndo,
  applyExtraRope,
  applyShuffle
} from '../src/engine/gameEngine.js';
import { solveBoard, getHintMove, isDeadlockedLoop } from '../src/engine/solver.js';
import { getLevelConfig, TOTAL_CAMPAIGN_LEVELS } from '../src/levels/levelCatalog.js';
import {
  createDefaultMeta,
  recordPotCollected,
  recordLevelCleared,
  recordShareCompleted,
  claimCheckin,
  claimDailyTask,
  claimDailyActivityChest,
  claimAchievement,
  claimCollectionStarReward,
  claimLevelMilestone,
  buildLeaderboardEntries,
  getNotificationBadges,
  isThemeUnlocked,
  purchaseThemeWithCoins,
  unlockThemeByAdStep,
  grantNextPuzzlePiece,
  getPuzzleGalleryState,
  getRemainingDailyPlays,
  consumeDailyPlay,
  refillDailyPlayWithDiamonds,
  refillDailyPlayWithShare,
  computeLevelClearDiamonds
} from '../src/meta/metaSystem.js';
import {
  DEFAULT_THEME,
  THEMES,
  CHECKIN_REWARDS,
  DAILY_TASKS,
  ACHIEVEMENTS,
  DAILY_PLAY_LIMIT,
  PLAY_REFILL_DIAMOND_COST,
  SHARE_PLAY_REFILL_AMOUNT,
  getLevelRankTitle
} from '../src/engine/constants.js';
import { resolveLevelTutorialStep } from '../src/ui/tutorialGuide.js';

test('Empty Pot Position Rule: Empty pots/ropes are strictly anchored on the far left', () => {
  const state = createGameState({
    levelNumber: 1,
    slots: [
      { potColor: 'red', items: ['red'] },
      { potColor: null, items: [] },
      { potColor: 'blue', items: ['blue'] }
    ]
  });

  // Neutral pot must be automatically anchored at index 0 (far left)
  assert.equal(state.slots[0].potColor, null);
  assert.equal(state.slots[1].potColor, 'red');
  assert.equal(state.slots[2].potColor, 'blue');

  // Extra rope booster must also insert strictly on the far left
  const addRes = applyExtraRope(state);
  assert.equal(addRes.ok, true);
  assert.equal(addRes.slotIdx, 0);
  assert.equal(state.slots[0].potColor, null);
  assert.equal(state.slots[0].isExtra, true);
  assert.equal(state.slots[1].potColor, null);
});

test('Rule 4: Any revealed flower on a rope can be dragged, carrying all flowers below it', () => {
  const state = createGameState({
    levelNumber: 1,
    slots: [
      { potColor: null, items: [] },
      { potColor: 'red', items: ['red', 'blue', 'yellow', 'purple'] },
      { potColor: 'blue', items: ['blue'] }
    ]
  });

  // Grab middle flower index 1 (blue) on slot 1 -> carries [blue, yellow, purple] (count 3)
  const seg = getMovableSegment(state.slots[1], 1);
  assert.equal(seg.movable, true);
  assert.equal(seg.leadColor, 'blue');
  assert.equal(seg.count, 3);

  // Can drop onto slot 2 (bottom is blue, 4 free slots >= 3)
  const checkMatch = canMove(state, 1, 1, 2);
  assert.equal(checkMatch.valid, true);
  assert.equal(checkMatch.count, 3);

  // Can also drop onto far-left empty rope slot 0
  assert.equal(canMove(state, 1, 1, 0).valid, true);

  // Execute move to slot 2 and verify exact sub-stack order preserved
  const res = applyMove(state, 1, 1, 2);
  assert.equal(res.ok, true);
  assert.deepEqual(
    state.slots[1].items.map((it) => it.color),
    ['red']
  );
  assert.deepEqual(
    state.slots[2].items.map((it) => it.color),
    ['blue', 'blue', 'yellow', 'purple']
  );
});

test('Rule 4: Rejects move if target rope does not have enough capacity for dragged sub-stack', () => {
  const state = createGameState({
    levelNumber: 1,
    slots: [
      { potColor: 'red', items: ['blue', 'yellow', 'purple'] },
      { potColor: 'blue', items: ['blue', 'blue', 'blue'] }
    ]
  });

  const check = canMove(state, 0, 0, 1);
  assert.equal(check.valid, false);
  assert.equal(check.reason, 'not_enough_space');
});

test('Rule 1 & 2: Pot collects ONLY when its OWN hanging rope fills 5/5 with matching potColor', () => {
  const state = createGameState({
    levelNumber: 1,
    slots: [
      { potColor: null, items: ['blue', 'blue'] },
      { potColor: 'red', items: ['red', 'red', 'red'] },
      { potColor: 'blue', items: ['blue', 'blue', 'blue', 'red', 'red'] }
    ]
  });

  // Move [red, red] (index 3) from blue pot rope (slot 2) onto red pot rope (slot 1) -> 5/5 red -> collects & disappears!
  const res1 = applyMove(state, 2, 3, 1);
  assert.equal(res1.ok, true);
  assert.equal(res1.collected.length, 1);
  assert.equal(res1.collected[0].color, 'red');
  assert.equal(state.slots.length, 2);
  assert.equal(state.slots[0].potColor, null);
  assert.equal(state.slots[1].potColor, 'blue');

  // Now move [blue, blue] from far-left neutral rope (slot 0) onto blue pot rope (slot 1) -> level won!
  const res2 = applyMove(state, 0, 0, 1);
  assert.equal(res2.ok, true);
  assert.equal(state.status, 'won');
  assert.equal(state.slots.length, 1);
});

test('Rule 3a: Sliding Pot Queue slides a new pot + flowers in from the right after collection', () => {
  const state = createGameState({
    levelNumber: 5,
    slots: [
      { potColor: 'red', items: ['red', 'red', 'red'] },
      { potColor: 'blue', items: ['blue', 'blue', 'red', 'red'] }
    ],
    potQueue: [
      { potColor: 'yellow', items: ['yellow', 'yellow', 'blue', 'blue', 'blue'] }
    ]
  });

  const res = applyMove(state, 1, 2, 0);
  assert.equal(res.ok, true);
  assert.equal(res.collected.length, 1);
  assert.equal(res.slidIn.length, 1);
  assert.equal(res.slidIn[0].potColor, 'yellow');
  assert.equal(state.potQueue.length, 0);
  assert.equal(state.slots[state.slots.length - 1].potColor, 'yellow');
  assert.equal(state.slots[state.slots.length - 1].items.length, 5);
});

test('Rule 3b: Gray ? mystery flower reveals ONLY when it becomes the last flower on its rope', () => {
  const state = createGameState({
    levelNumber: 10,
    slots: [
      { potColor: null, items: [] },
      {
        potColor: 'red',
        items: [
          { color: 'red', mystery: true },
          { color: 'yellow', mystery: true },
          'blue'
        ]
      }
    ]
  });

  assert.equal(getMovableSegment(state.slots[1], 1).movable, false);
  const res = applyMove(state, 1, 2, 0);
  assert.equal(res.ok, true);
  assert.equal(res.revealed.length, 1);
  assert.equal(state.slots[1].items[1].mystery, false);
  assert.equal(state.slots[1].items[0].mystery, true);
});

test('Rule 5: Wooden Box seals entire rope and unlocks when required pot color is completed', () => {
  const state = createGameState({
    levelNumber: 15,
    slots: [
      { potColor: null, items: ['red', 'red'] },
      { potColor: 'red', items: ['red', 'red', 'red'] },
      {
        potColor: 'blue',
        boxLock: { color: 'red' },
        items: ['blue', 'blue', 'blue', 'blue', 'blue']
      }
    ]
  });

  // Locked box (slot 2) cannot be interacted with
  assert.equal(canMove(state, 2, 0, 0).valid, false);
  assert.equal(canMove(state, 0, 0, 2).valid, false);

  // Move [red, red] from neutral slot 0 to red pot slot 1 -> red collects -> wooden box shatters -> blue collects -> won!
  const res = applyMove(state, 0, 0, 1);
  assert.equal(res.ok, true);
  assert.equal(res.unlockedBoxes.length, 1);
  assert.equal(res.unlockedBoxes[0].color, 'red');
  assert.equal(state.status, 'won');
});

test('Boosters: Undo, Extra Rope, Shuffle, and Smart Hint work seamlessly', () => {
  const lv1 = getLevelConfig(1);
  const state = createGameState(lv1);

  const hint = getHintMove(state);
  assert.equal(hint.found, true);
  assert.equal(hint.optimal, true);

  const m = applyMove(state, hint.move.srcIdx, hint.move.pickIdx, hint.move.dstIdx);
  assert.equal(m.ok, true);
  assert.equal(state.moves, 1);

  assert.equal(applyUndo(state).ok, true);
  assert.equal(state.moves, 0);

  assert.equal(applyExtraRope(state).ok, true);
  assert.equal(state.slots.length, lv1.slots.length + 1);
  assert.equal(state.slots[0].potColor, null);

  assert.equal(applyShuffle(state).ok, true);
});

test('WeChat Meta Systems: Check-In (2x Ad), Tasks, Achievements, Collection, Milestones & Leaderboard', () => {
  const save = {
    coins: 100,
    streak: 1,
    maxLevelReached: 6,
    clearedLevels: [1, 2, 3, 4, 5],
    inventory: { undo: 99, hint: 5, shuffle: 3, extraRope: 3 },
    meta: createDefaultMeta()
  };

  // 1. Check-in double reward via share (Day 1 = 2 * 2 = 4 diamonds)
  const ci = claimCheckin(save, { doubled: true });
  assert.equal(ci.ok, true);
  assert.equal(ci.coinsAdded, 4);
  assert.equal(save.coins, 104);

  // 2. Collect pots & trigger collection star + daily task + achievement (share-based)
  for (let i = 0; i < 6; i++) recordPotCollected(save, 'red', { combo: i === 1 ? 2 : 1 });
  recordLevelCleared(save);
  recordShareCompleted(save);

  const badges = getNotificationBadges(save);
  assert.equal(badges.checkin, false);
  assert.ok(badges.tasks >= 2);
  assert.ok(badges.collection >= 1);
  assert.ok(badges.achievements >= 1);
  assert.ok(badges.milestones >= 1);

  // 3. Claim task, collection star, achievement, milestone
  assert.equal(claimDailyTask(save, 'daily_collect_6').ok, true);
  assert.equal(claimDailyTask(save, 'daily_share_1').ok, true);
  assert.equal(claimCollectionStarReward(save, 'red').ok, true);
  assert.equal(claimAchievement(save, 'ach_first_win').ok, true);
  assert.equal(claimLevelMilestone(save, 5).ok, true);

  // 4. WeChat Friends Leaderboard contains ZERO fake bots (only self + real passed friends)
  const lb = buildLeaderboardEntries(save);
  assert.equal(lb.length, 1);
  assert.equal(lb[0].isSelf, true);
});

test('Animated Finger Tutorials: Lv.1 (2 steps), Lv.2, Lv.5, Lv.10 (mystery), Lv.15 (woodbox) all resolve legal moves', () => {
  // Lv.1 Step 0 -> move -> Step 1
  const s1 = createGameState(getLevelConfig(1));
  const step0 = resolveLevelTutorialStep(s1, 0, {});
  assert.ok(step0);
  assert.equal(step0.key, 'lv1_basic');
  assert.equal(canMove(s1, step0.srcIdx, step0.pickIdx, step0.dstIdx).valid, true);
  applyMove(s1, step0.srcIdx, step0.pickIdx, step0.dstIdx);
  const step1 = resolveLevelTutorialStep(s1, 1, {});
  assert.ok(step1);
  assert.equal(step1.stepIndex, 1);
  assert.equal(canMove(s1, step1.srcIdx, step1.pickIdx, step1.dstIdx).valid, true);

  // Lv.2, Lv.5, Lv.10 (mystery), Lv.15 (woodbox)
  for (const [lv, expectedKey] of [
    [2, 'lv2_mid_drag'],
    [5, 'mech_queue'],
    [10, 'mech_mystery'],
    [15, 'mech_woodbox']
  ]) {
    const st = createGameState(getLevelConfig(lv));
    const step = resolveLevelTutorialStep(st, 0, {});
    assert.ok(step, `Level ${lv} must produce an animated finger tutorial step`);
    assert.equal(step.key, expectedKey);
    assert.equal(canMove(st, step.srcIdx, step.pickIdx, step.dstIdx).valid, true);
  }
});

test('Regression: Ping-pong blue-flower deadlock loop is detected and Hint NEVER loops', () => {
  // Exact board reproduced from user Lv.11 screenshot
  const trapped = createGameState({
    levelNumber: 11,
    slots: [
      { potColor: null, items: ['purple', 'yellow', 'yellow', 'yellow'] },
      { potColor: 'red', items: ['purple', 'purple', 'purple'] },
      { potColor: 'yellow', items: ['purple', 'red', 'red', 'red', 'red'] },
      { potColor: 'blue', items: [{ color: 'blue', mystery: true }, { color: 'yellow', mystery: true }, 'blue'] },
      { potColor: 'purple', items: ['yellow', { color: 'red', mystery: true }, 'blue', 'blue', 'blue'] }
    ]
  });

  // Must detect this 2-rope blue bounce trap as a deadlock loop
  assert.equal(isDeadlockedLoop(trapped), true);

  // Smart Hint must NEVER suggest bouncing blue flowers back and forth!
  const hint = getHintMove(trapped);
  assert.equal(hint.found, false);
  assert.equal(hint.deadlocked, true);
  assert.equal(hint.move, null);

  // Adding a pale-white extra pot immediately rescues the board and Hint finds a winning move!
  assert.equal(applyExtraRope(trapped).ok, true);
  assert.equal(isDeadlockedLoop(trapped), false);
  const rescuedHint = getHintMove(trapped);
  assert.equal(rescuedHint.found, true);
  assert.equal(rescuedHint.deadlocked, false);
});

test('Campaign Integrity: All 25 campaign levels + Endless Lv 26-28 have exact counts & 100% solvability', () => {
  for (let lv = 1; lv <= TOTAL_CAMPAIGN_LEVELS + 3; lv++) {
    const cfg = getLevelConfig(lv);
    const state = createGameState(cfg);

    // Every level must place its pale-white empty pot strictly on the far left (index 0)
    assert.equal(state.slots[0].potColor, null, `Level ${lv} must have empty pot on far left`);

    const expected = {};
    const actual = {};
    for (const s of [...cfg.slots, ...(cfg.potQueue || [])]) {
      if (s.potColor) {
        expected[s.potColor] = (expected[s.potColor] || 0) + 5;
      }
      for (const it of s.items) {
        const col = typeof it === 'string' ? it : it.color;
        actual[col] = (actual[col] || 0) + 1;
      }
    }
    assert.deepEqual(actual, expected, `Level ${lv} flower counts mismatch`);

    const solved = solveBoard(state, { maxNodes: 8000, maxDepth: 95 });
    assert.equal(solved.solvable, true, `Level ${lv} (${cfg.title}) must be solvable!`);
  }
});

import {
  normalizeMeta as _normMetaForSkin,
  getThemeAdProgress
} from '../src/meta/metaSystem.js';

test('Skin Shop: jewel default free, flower/toy share-only, candy/veggie/fruit diamond-only', () => {
  const save = { coins: 20, meta: _normMetaForSkin(null) };

  // Jewel (珠光宝石) is free by default; garden, candy & toy are locked
  assert.equal(isThemeUnlocked(save, 'jewel'), true);
  assert.equal(isThemeUnlocked(save, 'garden'), false);
  assert.equal(isThemeUnlocked(save, 'candy'), false);
  assert.equal(isThemeUnlocked(save, 'toy'), false);

  // Buying veggie (25 diamonds) fails with insufficient_coins
  const failBuy = purchaseThemeWithCoins(save, 'veggie');
  assert.equal(failBuy.ok, false);
  assert.equal(failBuy.reason, 'insufficient_coins');

  // Buying toy (30 diamonds) with only 20 diamonds fails with insufficient_coins
  const failToy = purchaseThemeWithCoins(save, 'toy');
  assert.equal(failToy.ok, false);
  assert.equal(failToy.reason, 'insufficient_coins');

  // Buying candy (15 diamonds) succeeds and deducts diamonds
  const buyCandy = purchaseThemeWithCoins(save, 'candy');
  assert.equal(buyCandy.ok, true);
  assert.equal(save.coins, 5);
  assert.equal(isThemeUnlocked(save, 'candy'), true);

  // Unlocking toy requires 2 friend shares (and also supports diamond purchase when affordable)
  const ad1 = unlockThemeByAdStep(save, 'toy');
  assert.equal(ad1.ok, true);
  assert.equal(ad1.unlocked, false);
  assert.equal(getThemeAdProgress(save, 'toy'), 1);
  assert.equal(isThemeUnlocked(save, 'toy'), false);

  const ad2 = unlockThemeByAdStep(save, 'toy');
  assert.equal(ad2.ok, true);
  assert.equal(ad2.unlocked, true);
  assert.equal(isThemeUnlocked(save, 'toy'), true);
});


test('WeChat Mini-Game Runtime: WxGameApp boots, renders Home/Play/Animations and all 11 modals cleanly', async () => {
  const { WxGameApp } = await import('../src/wx/wxGameApp.js');
  const storage = new Map();
  const noop = () => {};
  const mockGrad = { addColorStop: noop };
  const mockCtx = {
    setTransform: noop,
    clearRect: noop,
    fillRect: noop,
    strokeRect: noop,
    beginPath: noop,
    closePath: noop,
    moveTo: noop,
    lineTo: noop,
    arc: noop,
    arcTo: noop,
    ellipse: noop,
    quadraticCurveTo: noop,
    bezierCurveTo: noop,
    rect: noop,
    clip: noop,
    save: noop,
    restore: noop,
    translate: noop,
    rotate: noop,
    scale: noop,
    fill: noop,
    stroke: noop,
    fillText: noop,
    strokeText: noop,
    drawImage: noop,
    setLineDash: noop,
    measureText: (txt) => ({ width: String(txt || '').length * 8 }),
    createLinearGradient: () => mockGrad,
    createRadialGradient: () => mockGrad
  };
  let touchStartCb = null;
  let touchMoveCb = null;
  let touchEndCb = null;
  const mockWx = {
    createCanvas: () => ({ width: 0, height: 0, getContext: () => mockCtx }),
    getWindowInfo: () => ({
      windowWidth: 390,
      windowHeight: 844,
      pixelRatio: 2,
      safeArea: { top: 47, bottom: 810 }
    }),
    getMenuButtonBoundingClientRect: () => ({ top: 50, bottom: 82, left: 290, right: 377 }),
    getStorageSync: (k) => storage.get(k) || '',
    setStorageSync: (k, v) => storage.set(k, v),
    createImage: () => ({ width: 640, height: 1136, onload: null, src: '' }),
    showShareMenu: noop,
    onShareAppMessage: noop,
    vibrateShort: noop,
    onTouchStart: (cb) => { touchStartCb = cb; },
    onTouchMove: (cb) => { touchMoveCb = cb; },
    onTouchEnd: (cb) => { touchEndCb = cb; },
    onTouchCancel: noop
  };

  const origRaf = globalThis.requestAnimationFrame;
  globalThis.requestAnimationFrame = () => 1;

  try {
    const app = new WxGameApp(mockWx);
    app._render();
    assert.equal(app.screen, 'home');
    assert.ok(app.hitRegions.length >= 9);

    // Verify default skin is 'jewel' (珠光宝石) and Home modals are centered while Play modals are lower!
    assert.equal(app.save.theme, 'jewel');
    const homeMetrics = app._getModalMetrics('skin');
    assert.equal(homeMetrics.isCentered, true);

    app.loadLevel(1, { stayOnHome: false });
    app._render();
    assert.equal(app.screen, 'play');
    assert.ok(app.activeGuide);
    const playMetrics = app._getModalMetrics('win');
    assert.equal(playMetrics.isCentered, false);

    // Execute Lv.1 moves -> triggers gather-into-pot animation & renders frames cleanly
    app._executeMove(1, 3, 0, { skipFlight: true });
    app._render();
    app._executeMove(3, 3, 1, { skipFlight: true });
    assert.ok(app.collectAnims.length >= 1);
    app.now += 700;
    app._updateAnimations();
    app._render();

    // Render all 10 modals (including scrollable Skin Shop, Brick Jigsaw Puzzle & Friends Leaderboard!)
    for (const type of [
      'skin',
      'puzzle',
      'checkin',
      'tasks',
      'collection',
      'achievements',
      'leaderboard',
      'supply',
      'boosterEmpty',
      'playLimit',
      'confirmExit',
      'win'
    ]) {
      app.modal = { type, boosterKey: 'hint', scrollY: 0, maxScrollY: 0, puzzleIndex: 0 };
      app._render();
      if (type === 'skin') {
        assert.ok(app.modal.maxScrollY > 0, 'WeChat Skin Shop must be scrollable');
        app.modal.scrollY = app.modal.maxScrollY;
        app._render();
      }
    }

    // Verify winning Lv.1 immediately advances save.currentLevel to 2 & opens puzzle modal
    app._handleLevelWon();
    assert.equal(app.save.currentLevel, 2);
    assert.equal(app.modal.type, 'puzzle');
    assert.equal(app.modal.fromWin, true);

    // Verify non-blocking prominent bottom stuck bar renders cleanly without opening a fullscreen modal!
    app.modal = null;
    app._openStuckModal(true);
    assert.equal(app.modal, null);
    assert.ok(app.stuckBanner);
    app._render();

    assert.equal(typeof touchStartCb, 'function');
    assert.equal(typeof touchMoveCb, 'function');
    assert.equal(typeof touchEndCb, 'function');
  } finally {
    globalThis.requestAnimationFrame = origRaf;
  }
});

test('Skins, Diamond-Only Economy, Per-Level Rank Titles & 3x3 Brick Jigsaw Puzzle System', () => {
  // 1. Default skin is 珠光宝石 (jewel); candy is 糖果小屋
  assert.equal(DEFAULT_THEME, 'jewel');
  assert.equal(THEMES.jewel.name, '珠光宝石');
  assert.equal(THEMES.candy.name, '糖果小屋');

  const save = {
    coins: 500,
    streak: 0,
    maxLevelReached: 1,
    clearedLevels: [],
    theme: DEFAULT_THEME,
    inventory: { undo: 99, hint: 5, shuffle: 3, extraRope: 3 },
    meta: createDefaultMeta()
  };

  assert.equal(isThemeUnlocked(save, 'jewel'), true);
  assert.equal(isThemeUnlocked(save, 'garden'), false);
  assert.equal(isThemeUnlocked(save, 'candy'), false);

  // 2. Flower (garden) & Toy (toy) support both Share AND Diamond unlock
  save.coins = 500;
  assert.equal(purchaseThemeWithCoins(save, 'garden').ok, true);
  assert.equal(isThemeUnlocked(save, 'garden'), true);
  assert.equal(unlockThemeByAdStep(save, 'toy').unlocked, false);
  assert.equal(unlockThemeByAdStep(save, 'toy').unlocked, true);
  assert.equal(isThemeUnlocked(save, 'toy'), true);

  // 3. Candy / Veggie / Fruit are diamond-only (cannot unlock via share)
  assert.equal(unlockThemeByAdStep(save, 'candy').ok, false);
  assert.equal(unlockThemeByAdStep(save, 'veggie').ok, false);
  assert.equal(unlockThemeByAdStep(save, 'fruit').ok, false);
  const buyCandy = purchaseThemeWithCoins(save, 'candy');
  assert.equal(buyCandy.ok, true);
  assert.equal(isThemeUnlocked(save, 'candy'), true);

  // 4. All rewards are pure diamonds & capped at <= 10 diamonds!
  for (const r of CHECKIN_REWARDS) {
    assert.ok(r.coins > 0 && r.coins <= 10);
    assert.equal(r.item, undefined);
    assert.equal(r.bundle, undefined);
  }
  for (const t of DAILY_TASKS) {
    assert.ok(t.rewardCoins > 0 && t.rewardCoins <= 10);
  }
  for (const a of ACHIEVEMENTS) {
    assert.ok(a.rewardCoins > 0 && a.rewardCoins <= 10);
  }
  assert.equal(computeLevelClearDiamonds(1, 'basic', 1), 1);
  assert.equal(computeLevelClearDiamonds(5, 'queue', 1), 2);
  assert.equal(computeLevelClearDiamonds(15, 'woodbox', 3), 2);

  save.meta.daily.claimedTasks = ['daily_collect_6', 'daily_clear_2', 'daily_combo_2'];
  const chest = claimDailyActivityChest(save);
  assert.equal(chest.ok, true);
  assert.equal(chest.coinsAdded, 8);

  // 5. Daily 10-play limit + diamond/share refill
  assert.equal(getRemainingDailyPlays(save), DAILY_PLAY_LIMIT);
  for (let i = 0; i < DAILY_PLAY_LIMIT; i++) {
    assert.equal(consumeDailyPlay(save).ok, true);
  }
  assert.equal(getRemainingDailyPlays(save), 0);
  assert.equal(consumeDailyPlay(save).ok, false);

  const dBefore = save.coins;
  assert.equal(refillDailyPlayWithDiamonds(save).ok, true);
  assert.equal(save.coins, dBefore - PLAY_REFILL_DIAMOND_COST);
  assert.equal(getRemainingDailyPlays(save), 1);
  assert.equal(consumeDailyPlay(save).ok, true);
  assert.equal(refillDailyPlayWithShare(save).ok, true);
  assert.equal(getRemainingDailyPlays(save), SHARE_PLAY_REFILL_AMOUNT);

  // 6. Every level 0..30 has a unique distinct title for Friends Leaderboard
  const seenTitles = new Set();
  for (let lv = 0; lv <= 30; lv++) {
    const t = getLevelRankTitle(lv);
    assert.ok(t && !seenTitles.has(t), `Level ${lv} title "${t}" must be unique`);
    seenTitles.add(t);
  }
  const lb = buildLeaderboardEntries(save);
  assert.equal(lb[0].title, getLevelRankTitle(0));

  // 7. Brick Jigsaw Puzzle: 9 level clears unlock all 9 cells of puzzle 1 + 10 diamond completion bonus!
  const beforeDiamonds = save.coins;
  for (let i = 0; i < 9; i++) {
    const g = grantNextPuzzlePiece(save);
    assert.equal(g.granted, true);
    assert.equal(g.puzzle.id, 'castle');
    assert.equal(g.collectedCount, i + 1);
    if (i === 8) {
      assert.equal(g.justCompleted, true);
      assert.equal(g.completeBonus, 10);
    }
  }
  assert.equal(save.coins, beforeDiamonds + 10);
  const gallery = getPuzzleGalleryState(save);
  assert.equal(gallery.puzzles[0].completed, true);
  assert.equal(gallery.activeIndex, 1);
});
