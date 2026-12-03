import { COLOR_ORDER, ROPE_CAPACITY } from '../engine/constants.js';
import { createGameState } from '../engine/gameEngine.js';
import { solveBoard } from '../engine/solver.js';

export function createSeededRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleInPlace(arr, rng) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Generate a 100% solver-verified LevelConfig supporting:
 * - Pot-bound hanging ropes (`potColor` per slot) + neutral empty buffer ropes (`potColor: null`)
 * - Right-side sliding pot queue (`queuePotColors`)
 * - Gray `?` mystery flowers (strictly placed above bottom so they reveal only when last)
 * - Wooden Box sealed ropes (`boxLocks`: array of unlock pot colors)
 */
export function generateSolvableLevel({
  levelNumber,
  title,
  mechanic = 'basic',
  tip = '',
  initialPotColors,
  queuePotColors = [],
  neutralRopes = 1,
  mysteryCount = 0,
  boxLocks = [], // e.g. ['red'] -> seals one initial pot rope in a wooden box requiring 1 red pot
  seed = levelNumber * 9173 + 2027,
  maxAttempts = 90
}) {
  const rng = createSeededRng(seed);
  const allPotColors = [...initialPotColors, ...queuePotColors];

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    // 1. Build initial slots (colored pots + empty neutral buffer ropes) and queued slots
    const initCount = initialPotColors.length;
    const slotLocks = new Array(initCount).fill(null);

    // Pick which initial pot ropes get sealed in Wooden Boxes
    // Never lock a pot whose color is needed to unlock a wooden box!
    const boxUnlockSet = new Set(boxLocks);
    const lockableIndices = [];
    for (let i = 0; i < initCount; i++) {
      if (!boxUnlockSet.has(initialPotColors[i])) {
        lockableIndices.push(i);
      }
    }
    shuffleInPlace(lockableIndices, rng);

    const lockedSet = new Set();
    for (const unlockColor of boxLocks) {
      if (lockableIndices.length > 0) {
        const chosenIdx = lockableIndices.pop();
        slotLocks[chosenIdx] = { color: unlockColor };
        lockedSet.add(chosenIdx);
      }
    }

    // 2. Ensure all key unlock colors AND at least 1 unlocked initial pot color have ALL 5 flowers
    //    inside the initial UNLOCKED ropes so early completion + unlock + slide-in is guaranteed!
    const guaranteedColors = new Set(boxLocks);
    for (let i = 0; i < initCount; i++) {
      if (!lockedSet.has(i)) {
        guaranteedColors.add(initialPotColors[i]);
        if (guaranteedColors.size >= Math.max(1, boxLocks.length + 1)) break;
      }
    }

    // Build pools
    const unlockedSlots = [];
    for (let i = 0; i < initCount; i++) {
      if (!lockedSet.has(i)) unlockedSlots.push(i);
    }

    // Check capacity of unlocked initial ropes
    const unlockedCap = unlockedSlots.length * ROPE_CAPACITY;
    const guaranteedPool = [];
    const generalPool = [];

    // Count how many copies of each color exist across ALL pots
    const colorPotCounts = {};
    for (const c of allPotColors) {
      colorPotCounts[c] = (colorPotCounts[c] || 0) + 1;
    }

    for (const [color, potCnt] of Object.entries(colorPotCounts)) {
      const totalFlowers = potCnt * ROPE_CAPACITY;
      if (guaranteedColors.has(color) && guaranteedPool.length + ROPE_CAPACITY <= unlockedCap) {
        for (let k = 0; k < ROPE_CAPACITY; k++) guaranteedPool.push(color);
        for (let k = ROPE_CAPACITY; k < totalFlowers; k++) generalPool.push(color);
      } else {
        for (let k = 0; k < totalFlowers; k++) generalPool.push(color);
      }
    }

    shuffleInPlace(generalPool, rng);

    // Fill locked initial ropes & queued ropes from generalPool first
    const lockedItemsByIdx = new Map();
    let fillOk = true;
    for (const lIdx of lockedSet) {
      if (generalPool.length < ROPE_CAPACITY) {
        fillOk = false;
        break;
      }
      const arr = [];
      for (let k = 0; k < ROPE_CAPACITY; k++) arr.push(generalPool.pop());
      lockedItemsByIdx.set(lIdx, arr);
    }
    if (!fillOk) continue;

    const queueSlotsRaw = [];
    for (let q = 0; q < queuePotColors.length; q++) {
      if (generalPool.length < ROPE_CAPACITY) {
        fillOk = false;
        break;
      }
      const arr = [];
      for (let k = 0; k < ROPE_CAPACITY; k++) arr.push(generalPool.pop());
      queueSlotsRaw.push({
        potColor: queuePotColors[q],
        items: arr
      });
    }
    if (!fillOk) continue;

    // Combine guaranteedPool + remaining generalPool for initial UNLOCKED pot ropes
    const initialUnlockedPool = [...guaranteedPool, ...generalPool];
    shuffleInPlace(initialUnlockedPool, rng);

    const slotsRaw = [];
    // Add neutral pale-white empty buffer pots/ropes strictly on the FAR LEFT
    for (let n = 0; n < neutralRopes; n++) {
      slotsRaw.push({
        potColor: null,
        boxLock: null,
        items: []
      });
    }
    for (let i = 0; i < initCount; i++) {
      if (lockedSet.has(i)) {
        slotsRaw.push({
          potColor: initialPotColors[i],
          boxLock: slotLocks[i],
          items: lockedItemsByIdx.get(i)
        });
      } else {
        const arr = [];
        for (let k = 0; k < ROPE_CAPACITY; k++) {
          arr.push(initialUnlockedPool.pop());
        }
        slotsRaw.push({
          potColor: initialPotColors[i],
          boxLock: null,
          items: arr
        });
      }
    }

    // Reject if any initial or queued pot rope starts already 5/5 complete with its potColor
    let hasPreComplete = false;
    for (const s of [...slotsRaw, ...queueSlotsRaw]) {
      if (
        s.potColor !== null &&
        s.items.length === ROPE_CAPACITY &&
        s.items.every((c) => c === s.potColor)
      ) {
        hasPreComplete = true;
        break;
      }
    }
    if (hasPreComplete) continue;

    // 3. Assign Gray `?` Mystery flowers strictly to upper slots (0 .. len - 2)
    //    so they begin hidden and reveal ONLY when becoming the bottom-most flower!
    const slots = slotsRaw.map((s) => ({
      potColor: s.potColor,
      boxLock: s.boxLock,
      items: s.items.map((color) => ({ color, mystery: false }))
    }));

    const potQueue = queueSlotsRaw.map((q) => ({
      potColor: q.potColor,
      boxLock: null,
      items: q.items.map((color) => ({ color, mystery: false }))
    }));

    if (mysteryCount > 0) {
      // Place mysteries cleanly from upper slots down (indices 0..len-2) on initial ropes (and optionally queue)
      const candidates = [];
      for (let sIdx = 0; sIdx < slots.length; sIdx++) {
        const items = slots[sIdx].items;
        if (items.length < 2) continue;
        // Prefer contiguous top-down mystery layers so peeling feels natural!
        for (let i = 0; i < items.length - 1; i++) {
          candidates.push({ target: slots[sIdx].items, idx: i });
        }
      }
      for (let qIdx = 0; qIdx < potQueue.length; qIdx++) {
        const items = potQueue[qIdx].items;
        for (let i = 0; i < Math.min(2, items.length - 1); i++) {
          candidates.push({ target: potQueue[qIdx].items, idx: i });
        }
      }
      shuffleInPlace(candidates, rng);
      const count = Math.min(mysteryCount, candidates.length);
      for (let m = 0; m < count; m++) {
        candidates[m].target[candidates[m].idx].mystery = true;
      }
    }

    const levelConfig = {
      levelNumber,
      title,
      mechanic,
      tip,
      slots,
      potQueue
    };

    const testState = createGameState(levelConfig);
    if (testState.status !== 'playing') continue;

    const solved = solveBoard(testState, { maxNodes: 4500, maxDepth: 90 });
    if (solved.solvable && solved.path.length >= Math.max(3, allPotColors.length)) {
      return {
        ...levelConfig,
        parMoves: solved.path.length
      };
    }
  }

  // Safe fallback with extra neutral buffer rope
  return generateSolvableLevel({
    levelNumber,
    title,
    mechanic,
    tip,
    initialPotColors,
    queuePotColors,
    neutralRopes: neutralRopes + 1,
    mysteryCount: Math.max(0, mysteryCount - 2),
    boxLocks: [],
    seed: seed + 77773,
    maxAttempts: 60
  });
}

export function generateEndlessLevel(levelNumber) {
  const cycle = (levelNumber - 26) % 4;
  const visibleColors = COLOR_ORDER.slice(0, 4);
  const extraColors = COLOR_ORDER.slice(4, 7);

  if (cycle === 0) {
    return generateSolvableLevel({
      levelNumber,
      title: `无尽花廊 #${levelNumber}`,
      mechanic: 'queue',
      tip: '每收走一盆满花，右侧就会滑入新的花盆带着花朵！',
      initialPotColors: visibleColors,
      queuePotColors: [extraColors[0], extraColors[1]],
      neutralRopes: 1,
      mysteryCount: 4
    });
  }
  if (cycle === 1) {
    return generateSolvableLevel({
      levelNumber,
      title: `迷雾花串 #${levelNumber}`,
      mechanic: 'mystery',
      tip: '灰色问号花只有变成绳上最后一朵时才会显色！',
      initialPotColors: visibleColors,
      queuePotColors: [extraColors[0], extraColors[1]],
      neutralRopes: 1,
      mysteryCount: 7
    });
  }
  if (cycle === 2) {
    return generateSolvableLevel({
      levelNumber,
      title: `木盒秘境 #${levelNumber}`,
      mechanic: 'woodbox',
      tip: '优先集齐木盒标示颜色的花盆，撬开木盒释放新花串！',
      initialPotColors: visibleColors,
      queuePotColors: [extraColors[0], extraColors[1]],
      neutralRopes: 1,
      mysteryCount: 4,
      boxLocks: [visibleColors[0]]
    });
  }
  return generateSolvableLevel({
    levelNumber,
    title: `大师花架 #${levelNumber}`,
    mechanic: 'master',
    tip: '右侧滑入 + 灰色问号花 + 木盒封印全机制挑战！',
    initialPotColors: ['red', 'yellow', 'blue', 'purple', 'pink'],
    queuePotColors: ['orange', 'mint'],
    neutralRopes: 1,
    mysteryCount: 6,
    boxLocks: ['red']
  });
}
