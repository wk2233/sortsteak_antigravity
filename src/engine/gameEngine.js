import { ROPE_CAPACITY, MAX_EXTRA_ROPES } from './constants.js';

let itemUidCounter = 1;
let slotUidCounter = 1;

function nextItemId() {
  return `fl_${itemUidCounter++}`;
}

function nextSlotId() {
  return `slot_${slotUidCounter++}`;
}

function normalizeItem(entry) {
  if (typeof entry === 'string') {
    return { id: nextItemId(), color: entry, mystery: false };
  }
  return {
    id: entry.id || nextItemId(),
    color: entry.color,
    mystery: Boolean(entry.mystery)
  };
}

function normalizeSlot(slotCfg) {
  return {
    uid: slotCfg.uid || nextSlotId(),
    potColor: slotCfg.potColor ?? null, // null = neutral empty buffer rope (no pot target)
    isExtra: Boolean(slotCfg.isExtra),
    boxLock: slotCfg.boxLock ? { color: slotCfg.boxLock.color } : null,
    items: (slotCfg.items || []).map(normalizeItem)
  };
}

export function cloneState(state) {
  return {
    levelNumber: state.levelNumber,
    title: state.title,
    mechanic: state.mechanic,
    tip: state.tip || '',
    capacity: state.capacity,
    moves: state.moves,
    status: state.status,
    extraRopesUsed: state.extraRopesUsed,
    totalPots: state.totalPots,
    collectedPots: [...state.collectedPots],
    slots: state.slots.map((s) => ({
      uid: s.uid,
      potColor: s.potColor,
      isExtra: s.isExtra,
      boxLock: s.boxLock ? { ...s.boxLock } : null,
      items: s.items.map((it) => ({ ...it }))
    })),
    potQueue: state.potQueue.map((q) => ({
      uid: q.uid,
      potColor: q.potColor,
      isExtra: false,
      boxLock: q.boxLock ? { ...q.boxLock } : null,
      items: q.items.map((it) => ({ ...it }))
    })),
    history: []
  };
}

/**
 * Create a live GameState from a LevelConfig.
 *
 * LevelConfig shape:
 * {
 *   levelNumber: number,
 *   title: string,
 *   mechanic: 'basic' | 'queue' | 'mystery' | 'woodbox' | 'master',
 *   tip?: string,
 *   slots: Array<{
 *     potColor: string | null,
 *     items: Array<string | { color: string, mystery?: boolean }>,
 *     boxLock?: null | { color: string }
 *   }>,
 *   potQueue?: Array<{
 *     potColor: string,
 *     items: Array<string | { color: string, mystery?: boolean }>,
 *     boxLock?: null | { color: string }
 *   }>
 * }
 */
/**
 * Keep all neutral empty pots (`potColor === null`) strictly anchored on the far left,
 * preserving relative order among neutral slots and among colored pot slots.
 */
function orderNeutralSlotsLeft(slots) {
  const neutrals = [];
  const pots = [];
  for (const s of slots) {
    if (s.potColor === null) neutrals.push(s);
    else pots.push(s);
  }
  return [...neutrals, ...pots];
}

export function createGameState(levelConfig) {
  const slots = orderNeutralSlotsLeft((levelConfig.slots || []).map(normalizeSlot));
  const potQueue = (levelConfig.potQueue || []).map(normalizeSlot);

  const initialPots = slots.filter((s) => s.potColor !== null).length;
  const queuedPots = potQueue.filter((q) => q.potColor !== null).length;

  const state = {
    levelNumber: levelConfig.levelNumber,
    title: levelConfig.title || `第 ${levelConfig.levelNumber} 关`,
    mechanic: levelConfig.mechanic || 'basic',
    tip: levelConfig.tip || '',
    capacity: ROPE_CAPACITY,
    moves: 0,
    status: 'playing',
    extraRopesUsed: 0,
    totalPots: initialPots + queuedPots,
    collectedPots: [],
    slots,
    potQueue,
    history: []
  };

  revealExposedMysteries(state);
  updateEndStatus(state);
  return state;
}

/**
 * Check whether the flower at `pickIdx` on `slot` can be dragged/picked up.
 * Rule 4: ANY revealed flower on an unlocked rope can be picked up,
 * automatically carrying ALL flowers hanging below it (`pickIdx .. length - 1`).
 * Rule 3: A gray `?` mystery flower cannot be picked until it becomes the last flower and reveals.
 * Also cannot grab a flower above an unrevealed `?` flower so hidden buds must be peeled from below.
 */
export function getMovableSegment(slot, pickIdx) {
  if (!slot || slot.boxLock) {
    return { movable: false, reason: 'locked', items: [], leadColor: null, count: 0 };
  }
  if (pickIdx < 0 || pickIdx >= slot.items.length) {
    return { movable: false, reason: 'invalid_index', items: [], leadColor: null, count: 0 };
  }

  for (let i = pickIdx; i < slot.items.length; i++) {
    if (slot.items[i].mystery) {
      return { movable: false, reason: 'mystery_blocked', items: [], leadColor: null, count: 0 };
    }
  }

  const items = slot.items.slice(pickIdx);
  return {
    movable: true,
    pickIdx,
    leadColor: items[0].color,
    count: items.length,
    items
  };
}

/**
 * Return the lowest index on a slot that is allowed to be picked (after any mystery flower).
 */
export function getFirstPickableIndex(slot) {
  if (!slot || slot.boxLock || slot.items.length === 0) return -1;
  let lastMysteryIdx = -1;
  for (let i = 0; i < slot.items.length; i++) {
    if (slot.items[i].mystery) lastMysteryIdx = i;
  }
  const firstIdx = lastMysteryIdx + 1;
  return firstIdx < slot.items.length ? firstIdx : -1;
}

/**
 * Check if moving segment `src.items[pickIdx..end]` onto `dstIdx` is legal.
 * Rule 4:
 * - Target rope must not be sealed in a wooden box.
 * - Target rope must have enough free slots: `dst.items.length + seg.count <= capacity`.
 * - Target rope is EITHER empty (any color allowed) OR its bottom-most flower matches `seg.leadColor` (and is revealed).
 */
export function canMove(state, srcIdx, pickIdx, dstIdx) {
  if (state.status === 'won') {
    return { valid: false, reason: 'already_won' };
  }
  if (srcIdx === dstIdx) {
    return { valid: false, reason: 'same_rope' };
  }

  const src = state.slots[srcIdx];
  const dst = state.slots[dstIdx];
  if (!src || !dst) {
    return { valid: false, reason: 'invalid_slot' };
  }
  if (src.boxLock) {
    return { valid: false, reason: 'source_locked' };
  }
  if (dst.boxLock) {
    return { valid: false, reason: 'target_locked' };
  }

  const seg = getMovableSegment(src, pickIdx);
  if (!seg.movable) {
    return { valid: false, reason: seg.reason };
  }

  const freeSlots = state.capacity - dst.items.length;
  if (freeSlots < seg.count) {
    return { valid: false, reason: 'not_enough_space' };
  }

  if (dst.items.length > 0) {
    const dstBottom = dst.items[dst.items.length - 1];
    if (dstBottom.mystery) {
      return { valid: false, reason: 'target_mystery' };
    }
    if (dstBottom.color !== seg.leadColor) {
      return { valid: false, reason: 'color_mismatch' };
    }
  }

  const combinedLen = dst.items.length + seg.count;
  const willCollect =
    dst.potColor !== null &&
    combinedLen === state.capacity &&
    dst.items.every((it) => !it.mystery && it.color === dst.potColor) &&
    seg.items.every((it) => !it.mystery && it.color === dst.potColor);

  return {
    valid: true,
    leadColor: seg.leadColor,
    count: seg.count,
    willCollect
  };
}

/**
 * Return all valid destination slot indices for moving `(srcIdx, pickIdx)`.
 */
export function getValidTargets(state, srcIdx, pickIdx) {
  const targets = [];
  for (let i = 0; i < state.slots.length; i++) {
    if (canMove(state, srcIdx, pickIdx, i).valid) {
      targets.push(i);
    }
  }
  return targets;
}

/**
 * Rule 3: A gray `?` mystery flower reveals its true color ONLY when it becomes
 * the last (bottom-most) flower on an unlocked rope.
 */
export function revealExposedMysteries(state) {
  const revealed = [];
  for (let idx = 0; idx < state.slots.length; idx++) {
    const slot = state.slots[idx];
    if (slot.boxLock || slot.items.length === 0) continue;
    const bottom = slot.items[slot.items.length - 1];
    if (bottom.mystery) {
      bottom.mystery = false;
      revealed.push({
        slotIdx: idx,
        slotUid: slot.uid,
        itemId: bottom.id,
        color: bottom.color
      });
    }
  }
  return revealed;
}

/**
 * Check if a slot's hanging rope is completely filled with 5 revealed flowers
 * matching the Flower Pot directly above it.
 */
export function isSlotComplete(state, slot) {
  if (!slot || slot.boxLock || slot.potColor === null) return false;
  if (slot.items.length !== state.capacity) return false;
  return slot.items.every((it) => !it.mystery && it.color === slot.potColor);
}

/**
 * Resolve cascades after a move:
 * 1. Reveal any gray `?` mystery flowers now at the bottom end of unlocked ropes.
 * 2. Collect any pot whose rope has 5/5 flowers matching `slot.potColor`.
 * 3. Unlock any Wooden Box (`boxLock.color === collectedColor`).
 * 4. If `potQueue.length > 0`, remove the collected slot and slide the next pot+rope in from the right!
 *    Otherwise, collect the pot away and leave its rope as an open neutral buffer rope (`potColor: null, items: []`).
 */
export function resolveBoardEffects(state) {
  const events = {
    revealed: [],
    collected: [],
    unlockedBoxes: [],
    slidIn: []
  };

  let changed = true;
  while (changed) {
    changed = false;

    const newlyRevealed = revealExposedMysteries(state);
    if (newlyRevealed.length > 0) {
      events.revealed.push(...newlyRevealed);
      changed = true;
    }

    for (let idx = 0; idx < state.slots.length; idx++) {
      const slot = state.slots[idx];
      if (!isSlotComplete(state, slot)) continue;

      const collectedColor = slot.potColor;
      const collectedItems = slot.items.map((it) => ({ ...it }));
      const collectedUid = slot.uid;

      state.collectedPots.push(collectedColor);
      events.collected.push({
        slotIdx: idx,
        slotUid: collectedUid,
        color: collectedColor,
        items: collectedItems
      });

      // Rule 5: Unlock all wooden boxes waiting for this pot color (both on board & queued)
      for (let otherIdx = 0; otherIdx < state.slots.length; otherIdx++) {
        const other = state.slots[otherIdx];
        if (other.boxLock && other.boxLock.color === collectedColor) {
          events.unlockedBoxes.push({
            slotIdx: otherIdx,
            slotUid: other.uid,
            color: collectedColor
          });
          other.boxLock = null;
        }
      }
      for (const q of state.potQueue) {
        if (q.boxLock && q.boxLock.color === collectedColor) {
          q.boxLock = null;
        }
      }

      // Rule 1 & Rule 3: Always remove collected pot + its rope; if queue has waiting pots, slide a new pot+rope in from the right!
      state.slots.splice(idx, 1);

      if (state.potQueue.length > 0) {
        const nextSlot = state.potQueue.shift();
        const insertIdx = state.slots.length;
        state.slots.splice(insertIdx, 0, nextSlot);

        events.slidIn.push({
          slotIdx: insertIdx,
          slotUid: nextSlot.uid,
          potColor: nextSlot.potColor
        });
      }

      changed = true;
      break; // Restart loop since slot indices may have shifted
    }
  }

  return events;
}

/**
 * Check if any legal move exists across all slots and pick positions.
 */
export function hasAnyLegalMove(state) {
  for (let srcIdx = 0; srcIdx < state.slots.length; srcIdx++) {
    const src = state.slots[srcIdx];
    const firstIdx = getFirstPickableIndex(src);
    if (firstIdx === -1) continue;

    for (let pickIdx = firstIdx; pickIdx < src.items.length; pickIdx++) {
      for (let dstIdx = 0; dstIdx < state.slots.length; dstIdx++) {
        if (srcIdx !== dstIdx && canMove(state, srcIdx, pickIdx, dstIdx).valid) {
          return true;
        }
      }
    }
  }
  return false;
}

export function updateEndStatus(state) {
  const remainingOnBoard = state.slots.some((s) => s.potColor !== null);
  const remainingInQueue = state.potQueue.some((q) => q.potColor !== null);

  if (!remainingOnBoard && !remainingInQueue) {
    state.status = 'won';
    return 'won';
  }
  if (!hasAnyLegalMove(state)) {
    state.status = 'stuck';
    return 'stuck';
  }
  state.status = 'playing';
  return 'playing';
}

/**
 * Execute moving `slots[srcIdx].items[pickIdx..end]` to `slots[dstIdx]`.
 */
export function applyMove(state, srcIdx, pickIdx, dstIdx, { recordHistory = true } = {}) {
  const check = canMove(state, srcIdx, pickIdx, dstIdx);
  if (!check.valid) {
    return { ok: false, reason: check.reason };
  }

  if (recordHistory) {
    state.history.push(cloneState(state));
  }

  const src = state.slots[srcIdx];
  const dst = state.slots[dstIdx];
  const movedItems = src.items.splice(pickIdx);
  dst.items.push(...movedItems);
  state.moves += 1;

  const cascade = resolveBoardEffects(state);
  const status = updateEndStatus(state);

  return {
    ok: true,
    moved: {
      srcIdx,
      pickIdx,
      dstIdx,
      leadColor: check.leadColor,
      items: movedItems.map((it) => ({ ...it }))
    },
    ...cascade,
    status
  };
}

/**
 * Undo the last move / booster action.
 */
export function applyUndo(state) {
  if (!state.history || state.history.length === 0) {
    return { ok: false, reason: 'empty_history' };
  }
  const prev = state.history.pop();
  state.slots = prev.slots;
  state.potQueue = prev.potQueue;
  state.moves = prev.moves;
  state.status = prev.status;
  state.extraRopesUsed = prev.extraRopesUsed;
  state.collectedPots = prev.collectedPots;
  state.totalPots = prev.totalPots;
  return { ok: true };
}

/**
 * Add an extra pale-white empty pot + rope (0/5) strictly on the FAR LEFT of the shelf.
 */
export function applyExtraRope(state) {
  if (state.status === 'won') {
    return { ok: false, reason: 'already_won' };
  }
  if (state.extraRopesUsed >= MAX_EXTRA_ROPES) {
    return { ok: false, reason: 'max_extra_reached' };
  }

  state.history.push(cloneState(state));
  state.extraRopesUsed += 1;
  const newSlot = {
    uid: nextSlotId(),
    potColor: null,
    isExtra: true,
    boxLock: null,
    items: []
  };
  // Keep all empty pots/ropes strictly on the far left!
  state.slots.unshift(newSlot);
  updateEndStatus(state);
  return { ok: true, slotIdx: 0, slotUid: newSlot.uid };
}

/**
 * Shuffle flowers across all currently unlocked visible ropes.
 */
export function applyShuffle(state, rng = Math.random) {
  if (state.status === 'won') {
    return { ok: false, reason: 'already_won' };
  }

  const unlockedIndices = [];
  const pool = [];
  const originalLengths = [];

  for (let i = 0; i < state.slots.length; i++) {
    const s = state.slots[i];
    if (!s.boxLock) {
      unlockedIndices.push(i);
      originalLengths.push(s.items.length);
      for (const it of s.items) {
        pool.push({ ...it });
      }
    }
  }

  if (pool.length <= 1 || unlockedIndices.length <= 1) {
    return { ok: false, reason: 'nothing_to_shuffle' };
  }

  for (let attempt = 0; attempt < 40; attempt++) {
    const shuffled = pool.map((it) => ({ ...it }));
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }

    const buckets = unlockedIndices.map(() => []);
    let cursor = 0;
    for (let b = 0; b < buckets.length; b++) {
      for (let k = 0; k < originalLengths[b]; k++) {
        buckets[b].push(shuffled[cursor++]);
      }
    }

    // Avoid accidental instant pot completion on shuffle
    let instantComplete = false;
    for (let b = 0; b < unlockedIndices.length; b++) {
      const slot = state.slots[unlockedIndices[b]];
      if (
        slot.potColor !== null &&
        buckets[b].length === state.capacity &&
        buckets[b].every((it) => it.color === slot.potColor)
      ) {
        instantComplete = true;
        break;
      }
    }
    if (instantComplete) continue;

    const probe = cloneState(state);
    for (let b = 0; b < unlockedIndices.length; b++) {
      probe.slots[unlockedIndices[b]].items = buckets[b].map((it) => ({ ...it }));
    }
    revealExposedMysteries(probe);
    if (!hasAnyLegalMove(probe)) continue;

    state.history.push(cloneState(state));
    for (let b = 0; b < unlockedIndices.length; b++) {
      state.slots[unlockedIndices[b]].items = buckets[b];
    }
    const cascade = resolveBoardEffects(state);
    const status = updateEndStatus(state);
    return { ok: true, ...cascade, status };
  }

  return { ok: false, reason: 'shuffle_failed' };
}
