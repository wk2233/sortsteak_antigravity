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
import { solveBoard, getHintMove } from '../src/engine/solver.js';
import { getLevelConfig, TOTAL_CAMPAIGN_LEVELS } from '../src/levels/levelCatalog.js';

test('Rule 4: Any revealed flower on a rope can be dragged, carrying all flowers below it', () => {
  const state = createGameState({
    levelNumber: 1,
    slots: [
      { potColor: 'red', items: ['red', 'blue', 'yellow', 'purple'] },
      { potColor: 'blue', items: ['blue'] },
      { potColor: null, items: [] }
    ]
  });

  // Grab middle flower index 1 (blue) -> carries [blue, yellow, purple] (count 3)
  const seg = getMovableSegment(state.slots[0], 1);
  assert.equal(seg.movable, true);
  assert.equal(seg.leadColor, 'blue');
  assert.equal(seg.count, 3);

  // Can drop onto slot 1 (bottom is blue, 4 free slots >= 3)
  const checkMatch = canMove(state, 0, 1, 1);
  assert.equal(checkMatch.valid, true);
  assert.equal(checkMatch.count, 3);

  // Can also drop onto empty rope slot 2
  assert.equal(canMove(state, 0, 1, 2).valid, true);

  // Execute move to slot 1 and verify exact sub-stack order preserved
  const res = applyMove(state, 0, 1, 1);
  assert.equal(res.ok, true);
  assert.deepEqual(
    state.slots[0].items.map((it) => it.color),
    ['red']
  );
  assert.deepEqual(
    state.slots[1].items.map((it) => it.color),
    ['blue', 'blue', 'yellow', 'purple']
  );
});

test('Rule 4: Rejects move if target rope does not have enough capacity for dragged sub-stack', () => {
  const state = createGameState({
    levelNumber: 1,
    slots: [
      { potColor: 'red', items: ['blue', 'yellow', 'purple'] },
      { potColor: 'blue', items: ['blue', 'blue', 'blue'] } // only 2 free slots, cannot hold 3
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
      { potColor: 'red', items: ['red', 'red', 'red'] },
      { potColor: 'blue', items: ['blue', 'blue', 'blue', 'red', 'red'] },
      { potColor: null, items: ['blue', 'blue'] }
    ]
  });

  // Move [red, red] (index 3) from blue pot rope onto red pot rope -> 5/5 red on red pot -> collects!
  const res1 = applyMove(state, 1, 3, 0);
  assert.equal(res1.ok, true);
  assert.equal(res1.collected.length, 1);
  assert.equal(res1.collected[0].color, 'red');
  assert.equal(state.slots[0].potColor, null); // Collected pot leaves neutral empty rope
  assert.equal(state.slots[0].items.length, 0);

  // Now move [blue, blue] from neutral rope onto blue pot rope -> 5/5 blue -> level won!
  const res2 = applyMove(state, 2, 0, 1);
  assert.equal(res2.ok, true);
  assert.equal(state.status, 'won');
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
      {
        potColor: 'red',
        items: [
          { color: 'red', mystery: true },
          { color: 'yellow', mystery: true },
          'blue'
        ]
      },
      { potColor: null, items: [] }
    ]
  });

  // Cannot pick mystery flower directly
  assert.equal(getMovableSegment(state.slots[0], 1).movable, false);
  // Move 'blue' (index 2) off -> index 1 ('yellow') becomes last and reveals, index 0 ('red') stays mystery!
  const res = applyMove(state, 0, 2, 1);
  assert.equal(res.ok, true);
  assert.equal(res.revealed.length, 1);
  assert.equal(state.slots[0].items[1].mystery, false);
  assert.equal(state.slots[0].items[0].mystery, true);
});

test('Rule 5: Wooden Box seals entire rope and unlocks when required pot color is completed', () => {
  const state = createGameState({
    levelNumber: 15,
    slots: [
      { potColor: 'red', items: ['red', 'red', 'red'] },
      { potColor: null, items: ['red', 'red'] },
      {
        potColor: 'blue',
        boxLock: { color: 'red' },
        items: ['blue', 'blue', 'blue', 'blue', 'blue']
      }
    ]
  });

  // Locked box cannot be interacted with
  assert.equal(canMove(state, 2, 0, 1).valid, false);
  assert.equal(canMove(state, 1, 0, 2).valid, false);

  // Complete red pot -> wooden box shatters open -> blue rope immediately completes -> level won!
  const res = applyMove(state, 1, 0, 0);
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

  assert.equal(applyShuffle(state).ok, true);
});

test('Campaign Integrity: All 25 campaign levels + Endless Lv 26-28 have exact counts & 100% solvability', () => {
  for (let lv = 1; lv <= TOTAL_CAMPAIGN_LEVELS + 3; lv++) {
    const cfg = getLevelConfig(lv);
    const state = createGameState(cfg);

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
