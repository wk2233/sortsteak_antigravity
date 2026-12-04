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
  recordAdWatched,
  claimCheckin,
  claimDailyTask,
  claimAchievement,
  claimCollectionStarReward,
  claimLevelMilestone,
  buildLeaderboardEntries,
  getNotificationBadges
} from '../src/meta/metaSystem.js';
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

  // 1. Check-in double reward via ad
  const ci = claimCheckin(save, { doubled: true });
  assert.equal(ci.ok, true);
  assert.equal(ci.coinsAdded, 120);
  assert.equal(save.coins, 220);

  // 2. Collect pots & trigger collection star + daily task + achievement
  for (let i = 0; i < 6; i++) recordPotCollected(save, 'red', { combo: i === 1 ? 2 : 1 });
  recordLevelCleared(save);
  recordAdWatched(save);

  const badges = getNotificationBadges(save);
  assert.equal(badges.checkin, false);
  assert.ok(badges.tasks >= 2);
  assert.ok(badges.collection >= 1);
  assert.ok(badges.achievements >= 1);
  assert.ok(badges.milestones >= 1);

  // 3. Claim task, collection star, achievement, milestone
  assert.equal(claimDailyTask(save, 'daily_collect_6').ok, true);
  assert.equal(claimCollectionStarReward(save, 'red').ok, true);
  assert.equal(claimAchievement(save, 'ach_first_win').ok, true);
  assert.equal(claimLevelMilestone(save, 5).ok, true);

  // 4. Leaderboard includes self sorted properly
  const lb = buildLeaderboardEntries(save, 'national');
  assert.ok(lb.some((r) => r.isSelf));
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
  isThemeUnlocked,
  getThemeAdProgress,
  purchaseThemeWithCoins,
  unlockThemeByAdStep
} from '../src/meta/metaSystem.js';

test('Skin Shop: coin purchase, insufficient coins guard, and multi-video ad unlock', () => {
  const save = { coins: 160, meta: _normMetaForSkin(null) };

  // Garden is free by default; candy & toy are locked
  assert.equal(isThemeUnlocked(save, 'garden'), true);
  assert.equal(isThemeUnlocked(save, 'candy'), false);
  assert.equal(isThemeUnlocked(save, 'toy'), false);

  // Buying toy (360 coins) fails with insufficient_coins
  const failBuy = purchaseThemeWithCoins(save, 'toy');
  assert.equal(failBuy.ok, false);
  assert.equal(failBuy.reason, 'insufficient_coins');

  // Buying candy (150 coins) succeeds and deducts coins
  const buyCandy = purchaseThemeWithCoins(save, 'candy');
  assert.equal(buyCandy.ok, true);
  assert.equal(save.coins, 10);
  assert.equal(isThemeUnlocked(save, 'candy'), true);

  // Unlocking toy requires 2 ad videos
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
