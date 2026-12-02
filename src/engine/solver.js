import {
  cloneState,
  canMove,
  applyMove,
  getFirstPickableIndex
} from './gameEngine.js';

class MinHeap {
  constructor() {
    this.data = [];
  }
  get size() {
    return this.data.length;
  }
  push(node) {
    this.data.push(node);
    this._bubbleUp(this.data.length - 1);
  }
  pop() {
    if (this.data.length === 0) return null;
    const top = this.data[0];
    const last = this.data.pop();
    if (this.data.length > 0) {
      this.data[0] = last;
      this._sinkDown(0);
    }
    return top;
  }
  _bubbleUp(idx) {
    while (idx > 0) {
      const parent = (idx - 1) >> 1;
      if (this.data[idx].priority < this.data[parent].priority) {
        [this.data[idx], this.data[parent]] = [this.data[parent], this.data[idx]];
        idx = parent;
      } else {
        break;
      }
    }
  }
  _sinkDown(idx) {
    const n = this.data.length;
    while (true) {
      let smallest = idx;
      const left = idx * 2 + 1;
      const right = idx * 2 + 2;
      if (left < n && this.data[left].priority < this.data[smallest].priority) {
        smallest = left;
      }
      if (right < n && this.data[right].priority < this.data[smallest].priority) {
        smallest = right;
      }
      if (smallest !== idx) {
        [this.data[idx], this.data[smallest]] = [this.data[smallest], this.data[idx]];
        idx = smallest;
      } else {
        break;
      }
    }
  }
}

function canonicalKey(state) {
  const slotKeys = state.slots.map((s) => {
    const potTag = s.potColor ? s.potColor[0] : '_';
    const lockTag = s.boxLock ? `B:${s.boxLock.color[0]}` : 'U';
    const itemsTag = s.items
      .map((it) => (it.mystery ? `?${it.color[0]}` : it.color[0]))
      .join('');
    return `${potTag}|${lockTag}|${itemsTag}`;
  });
  slotKeys.sort();
  return `${state.collectedPots.length}#${state.potQueue.length}#${slotKeys.join('/')}`;
}

function evaluateState(state) {
  let score = state.collectedPots.length * 1600;

  // Colors needed to unlock wooden boxes get priority bonus
  const boxUnlockColors = new Set();
  for (const s of state.slots) {
    if (s.boxLock) {
      boxUnlockColors.add(s.boxLock.color);
      score -= 280;
    }
  }

  for (const slot of state.slots) {
    if (slot.boxLock) continue;
    const len = slot.items.length;

    if (len === 0) {
      // Empty neutral rope or empty pot rope ready to receive its target color
      score += slot.potColor === null ? 90 : 75;
      continue;
    }

    // Count how many flowers from the TOP continuously match this pot's own color!
    let topPotPrefix = 0;
    if (slot.potColor !== null) {
      for (let i = 0; i < len; i++) {
        const it = slot.items[i];
        if (!it.mystery && it.color === slot.potColor) {
          topPotPrefix++;
        } else {
          break;
        }
      }
      score += topPotPrefix * topPotPrefix * 38;
      if (topPotPrefix === len && boxUnlockColors.has(slot.potColor)) {
        score += topPotPrefix * 55;
      }
    }

    // Reward adjacent same-color grouping & penalize buried mysteries
    let sameAdj = 0;
    let mysteries = 0;
    for (let i = 0; i < len; i++) {
      const it = slot.items[i];
      if (it.mystery) {
        mysteries++;
      } else if (i > 0 && !slot.items[i - 1].mystery && slot.items[i - 1].color === it.color) {
        sameAdj++;
      }
    }
    score += sameAdj * 24;
    score -= mysteries * 42;
  }

  return score;
}

/**
 * Generate smartly pruned candidate moves `(srcIdx, pickIdx, dstIdx)` for the arbitrary-position sub-stack rule.
 */
function getCandidateMoves(state) {
  const moves = [];

  for (let srcIdx = 0; srcIdx < state.slots.length; srcIdx++) {
    const src = state.slots[srcIdx];
    const firstPick = getFirstPickableIndex(src);
    if (firstPick === -1) continue;

    // Count clean prefix matching src.potColor from top so we don't needlessly break already-sorted pot flowers
    let srcCleanPotPrefix = 0;
    if (src.potColor !== null) {
      while (
        srcCleanPotPrefix < src.items.length &&
        !src.items[srcCleanPotPrefix].mystery &&
        src.items[srcCleanPotPrefix].color === src.potColor
      ) {
        srcCleanPotPrefix++;
      }
    }

    for (let pickIdx = firstPick; pickIdx < src.items.length; pickIdx++) {
      // Avoid breaking up the middle of a same-color run when the entire run fits, UNLESS needed
      const leadColor = src.items[pickIdx].color;
      const isPurePotStack =
        src.potColor !== null && srcCleanPotPrefix === src.items.length;

      let usedEmptyNeutralDst = false;

      for (let dstIdx = 0; dstIdx < state.slots.length; dstIdx++) {
        if (srcIdx === dstIdx) continue;
        const check = canMove(state, srcIdx, pickIdx, dstIdx);
        if (!check.valid) continue;

        const dst = state.slots[dstIdx];
        const dstEmpty = dst.items.length === 0;

        // Don't move flowers OFF a pure matching pot onto a non-matching empty rope
        if (isPurePotStack && dstEmpty && dst.potColor !== src.potColor) {
          continue;
        }

        // Don't move an entire neutral rope onto another empty neutral rope
        if (pickIdx === 0 && src.potColor === null && dstEmpty && dst.potColor === null) {
          continue;
        }

        // Symmetric empty neutral ropes: only try one
        if (dstEmpty && dst.potColor === null) {
          if (usedEmptyNeutralDst) continue;
          usedEmptyNeutralDst = true;
        }

        // If pickIdx > firstPick and the flower directly above pickIdx has the SAME color,
        // skip moving a sub-slice when moving from (pickIdx - 1) would also fit dst (avoid redundant partial splits)
        if (
          pickIdx > firstPick &&
          src.items[pickIdx - 1].color === leadColor &&
          canMove(state, srcIdx, pickIdx - 1, dstIdx).valid
        ) {
          continue;
        }

        moves.push({
          srcIdx,
          pickIdx,
          dstIdx,
          willCollect: check.willCollect
        });
      }
    }
  }

  return moves;
}

/**
 * Best-First Search solver supporting arbitrary-index sub-stack moves, pot collection,
 * right-side sliding pot queue, gray mystery flowers, and wooden box locks.
 */
export function solveBoard(initialState, { maxNodes = 6500, maxDepth = 95 } = {}) {
  if (initialState.status === 'won') {
    return { solvable: true, path: [], expanded: 0 };
  }

  const start = cloneState(initialState);
  const visited = new Set([canonicalKey(start)]);
  const heap = new MinHeap();
  const startScore = evaluateState(start);

  heap.push({
    state: start,
    path: [],
    priority: -startScore
  });

  let expanded = 0;
  let bestPartialNode = null;
  let bestPartialScore = startScore;

  while (heap.size > 0 && expanded < maxNodes) {
    const current = heap.pop();
    expanded++;

    if (current.path.length >= maxDepth) continue;

    const candidates = getCandidateMoves(current.state);
    for (const move of candidates) {
      const next = cloneState(current.state);
      const res = applyMove(next, move.srcIdx, move.pickIdx, move.dstIdx, {
        recordHistory: false
      });
      if (!res.ok) continue;

      const step = {
        srcIdx: move.srcIdx,
        pickIdx: move.pickIdx,
        dstIdx: move.dstIdx
      };
      const nextPath = [...current.path, step];

      if (next.status === 'won') {
        return {
          solvable: true,
          path: nextPath,
          expanded
        };
      }

      if (next.status === 'stuck') continue;

      const key = canonicalKey(next);
      if (visited.has(key)) continue;
      visited.add(key);

      const h = evaluateState(next);
      if (h > bestPartialScore) {
        bestPartialScore = h;
        bestPartialNode = { path: nextPath, score: h };
      }

      heap.push({
        state: next,
        path: nextPath,
        priority: -(h - nextPath.length * 16)
      });
    }
  }

  return {
    solvable: false,
    path: [],
    bestMove: bestPartialNode ? bestPartialNode.path[0] : null,
    expanded
  };
}

/**
 * Smart Hint booster: returns `{ found, optimal, move: { srcIdx, pickIdx, dstIdx }, remainingSteps }`.
 */
export function getHintMove(state, { maxNodes = 4500 } = {}) {
  const result = solveBoard(state, { maxNodes });
  if (result.solvable && result.path.length > 0) {
    return {
      found: true,
      optimal: true,
      move: result.path[0],
      remainingSteps: result.path.length
    };
  }
  if (result.bestMove) {
    return {
      found: true,
      optimal: false,
      move: result.bestMove,
      remainingSteps: null
    };
  }
  const fallback = getCandidateMoves(state);
  if (fallback.length > 0) {
    return {
      found: true,
      optimal: false,
      move: {
        srcIdx: fallback[0].srcIdx,
        pickIdx: fallback[0].pickIdx,
        dstIdx: fallback[0].dstIdx
      },
      remainingSteps: null
    };
  }
  return { found: false, optimal: false, move: null, remainingSteps: null };
}
