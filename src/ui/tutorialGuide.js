import { COLORS } from '../engine/constants.js';
import { canMove, getFirstPickableIndex } from '../engine/gameEngine.js';
import { getHintMove } from '../engine/solver.js';

/**
 * Crisp vector cartoon pointing hand (consistent across Windows / iOS / Android / WeChat).
 * Tip of index finger is positioned near (20, 6) in the 64x64 viewBox.
 */
function renderPointerHandSvg() {
  return `
    <svg viewBox="0 0 64 64" width="52" height="52" class="guide-hand-svg" aria-hidden="true">
      <defs>
        <filter id="handDrop" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="3" stdDeviation="2.5" flood-color="#3B240E" flood-opacity="0.38"/>
        </filter>
      </defs>
      <g filter="url(#handDrop)">
        <!-- Gloved pointing hand -->
        <path d="M21 7 C21 4.2 25.8 4.2 25.8 7 L25.8 25.5 C27.2 24.4 30.8 24.5 31.8 27 C33.5 25.8 37.2 26.2 38 28.8 C39.8 28 43 28.9 43.2 31.8 L43.4 40.5 C43.4 49 37.6 55 29.2 55 C22.4 55 17.4 50.8 14.5 45.2 L10.2 36.8 C8.8 34.1 10.6 31.1 13.4 31.1 C15.2 31.1 16.7 32.1 17.8 33.8 L21 38.4 Z"
              fill="#FFFDF7" stroke="#5A391E" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>
        <!-- Finger crease lines -->
        <path d="M26 25.5 L26 34" stroke="#CBB79D" stroke-width="1.8" stroke-linecap="round"/>
        <path d="M32 27 L32 34.5" stroke="#CBB79D" stroke-width="1.8" stroke-linecap="round"/>
        <path d="M38 29 L38 35.5" stroke="#CBB79D" stroke-width="1.8" stroke-linecap="round"/>
        <!-- Cuff accent -->
        <rect x="20" y="51" width="18" height="6" rx="3" fill="#FFB703" stroke="#5A391E" stroke-width="2"/>
      </g>
    </svg>
  `;
}

/**
 * Resolve which animated finger tutorial step should run for the current level & board state.
 * Covers:
 * - Lv.1 (2-step guided onboarding: yellow -> pale-white empty pot, then red -> red pot 5/5!)
 * - Lv.2 (middle-flower sub-stack drag)
 * - Lv.5 (right-side sliding pot queue intro)
 * - Lv.10 / first mystery level (peel flower beneath gray '?' mystery flower)
 * - Lv.15 / first woodbox level (unlock wooden box crate by collecting its target pot color)
 */
export function resolveLevelTutorialStep(state, stepIndex = 0, seenTutorials = {}, { force = false } = {}) {
  if (!state || state.status !== 'playing') return null;
  const lv = state.levelNumber;

  // 1. Level 1: 2-step guided tutorial
  if (lv === 1 && (force || !seenTutorials.lv1_basic)) {
    if (stepIndex === 0 && canMove(state, 1, 3, 0).valid) {
      return {
        key: 'lv1_basic',
        stepIndex: 0,
        totalSteps: 2,
        srcIdx: 1,
        pickIdx: 3,
        dstIdx: 0,
        text: '按住这朵黄花，连带下面一起拖到左侧浅白空盆！'
      };
    }
    if (stepIndex === 1 && canMove(state, 3, 3, 1).valid) {
      return {
        key: 'lv1_basic',
        stepIndex: 1,
        totalSteps: 2,
        srcIdx: 3,
        pickIdx: 3,
        dstIdx: 1,
        text: '再把这两朵红花拖到红花盆下，满 5 朵自动收入盆中！'
      };
    }
    return null;
  }

  // Only step 0 for single-step mechanic intros
  if (stepIndex > 0) return null;

  // 2. Level 2: Middle-flower sub-stack drag tutorial
  if (lv === 2 && (force || !seenTutorials.lv2_mid_drag)) {
    if (canMove(state, 1, 1, 0).valid) {
      return {
        key: 'lv2_mid_drag',
        stepIndex: 0,
        totalSteps: 1,
        srcIdx: 1,
        pickIdx: 1,
        dstIdx: 0,
        text: '进阶技巧：直接拖绳子「中间」的花，可连带下方整串搬走！'
      };
    }
  }

  // 3. Level 5 / First Queue level: Right-side sliding pot intro
  const hasQueue = state.potQueue && state.potQueue.length > 0;
  if (hasQueue && (lv === 5 || state.mechanic === 'queue') && (force || !seenTutorials.mech_queue)) {
    let move = null;
    if (lv === 5 && canMove(state, 2, 4, 0).valid) {
      move = { srcIdx: 2, pickIdx: 4, dstIdx: 0 };
    } else {
      const hint = getHintMove(state, { maxNodes: 2500 });
      if (hint.found && hint.move) move = hint.move;
    }
    if (move) {
      return {
        key: 'mech_queue',
        stepIndex: 0,
        totalSteps: 1,
        ...move,
        text: '🪴 新机制「右侧滑入」：先整理凑齐一盆花，右侧会滑进新花盆！'
      };
    }
  }

  // 4. Level 10 / First Mystery Flower level: Gray '?' flower peel intro
  const hasMystery = state.slots.some((s) => !s.boxLock && s.items.some((it) => it.mystery));
  if (hasMystery && (lv === 10 || state.mechanic === 'mystery') && (force || !seenTutorials.mech_mystery)) {
    // Find a flower sitting DIRECTLY below a gray '?' mystery flower that has a valid move!
    let chosen = null;
    for (let sIdx = 0; sIdx < state.slots.length; sIdx++) {
      const slot = state.slots[sIdx];
      if (slot.boxLock || !slot.items.some((it) => it.mystery)) continue;
      const pickIdx = getFirstPickableIndex(slot);
      if (pickIdx <= 0 || pickIdx >= slot.items.length) continue;
      for (let dstIdx = 0; dstIdx < state.slots.length; dstIdx++) {
        if (dstIdx === sIdx) continue;
        if (canMove(state, sIdx, pickIdx, dstIdx).valid) {
          chosen = { srcIdx: sIdx, pickIdx, dstIdx, mysteryFlowerIdx: pickIdx - 1 };
          break;
        }
      }
      if (chosen) break;
    }
    if (!chosen) {
      const hint = getHintMove(state, { maxNodes: 2500 });
      if (hint.found && hint.move) chosen = hint.move;
    }
    if (chosen) {
      return {
        key: 'mech_mystery',
        stepIndex: 0,
        totalSteps: 1,
        srcIdx: chosen.srcIdx,
        pickIdx: chosen.pickIdx,
        dstIdx: chosen.dstIdx,
        highlightMystery:
          chosen.mysteryFlowerIdx !== undefined
            ? { slotIdx: chosen.srcIdx, flowerIdx: chosen.mysteryFlowerIdx }
            : null,
        text: '❓ 新机制「灰花盲盒」：移走灰花下方的花，让它变成最后一朵就会显色！'
      };
    }
  }

  // 5. Level 15 / First Wooden Box level: Wooden crate unlock intro
  const boxSlotIdx = state.slots.findIndex((s) => Boolean(s.boxLock));
  if (boxSlotIdx !== -1 && (lv === 15 || state.mechanic === 'woodbox') && (force || !seenTutorials.mech_woodbox)) {
    const needColor = state.slots[boxSlotIdx].boxLock.color;
    const needInfo = COLORS[needColor] || COLORS.red;
    const hint = getHintMove(state, { maxNodes: 3500 });
    if (hint.found && hint.move) {
      return {
        key: 'mech_woodbox',
        stepIndex: 0,
        totalSteps: 1,
        srcIdx: hint.move.srcIdx,
        pickIdx: hint.move.pickIdx,
        dstIdx: hint.move.dstIdx,
        highlightBoxSlotIdx: boxSlotIdx,
        text: `📦 新机制「木盒封印」：按手指指引优先凑齐一盆「${needInfo.flowerName}」解锁木盒！`
      };
    }
  }

  return null;
}

/**
 * Visual overlay renderer for the animated pointing finger + glowing curved drag arc.
 * Non-blocking (`pointer-events: none`) so players can directly drag right over the guide!
 */
export class TutorialGuideOverlay {
  constructor(shellEl, slotsStageEl, { onDismiss } = {}) {
    this.shellEl = shellEl;
    this.slotsStageEl = slotsStageEl;
    this.onDismiss = onDismiss;
    this.currentGuide = null;
    this.handAnim = null;
    this.rippleTimer = null;

    this.rootEl = document.createElement('div');
    this.rootEl.className = 'tutorial-guide-layer hidden';
    this.shellEl.appendChild(this.rootEl);
  }

  isActive() {
    return Boolean(this.currentGuide);
  }

  getActiveGuide() {
    return this.currentGuide;
  }

  setDimmed(dimmed) {
    this.rootEl.classList.toggle('dimmed', Boolean(dimmed));
  }

  hide() {
    this.currentGuide = null;
    if (this.handAnim) {
      this.handAnim.cancel();
      this.handAnim = null;
    }
    clearInterval(this.rippleTimer);
    this.rippleTimer = null;
    this._clearColumnHighlights();
    this.rootEl.innerHTML = '';
    this.rootEl.classList.add('hidden');
    this.rootEl.classList.remove('dimmed');
  }

  _clearColumnHighlights() {
    this.slotsStageEl
      .querySelectorAll('.guide-focus, .guide-box-beacon')
      .forEach((el) => el.classList.remove('guide-focus', 'guide-box-beacon'));
    this.slotsStageEl
      .querySelectorAll('.guide-mystery-beacon')
      .forEach((el) => el.classList.remove('guide-mystery-beacon'));
  }

  /**
   * Render animated finger pointing directly from `(srcIdx, pickIdx)` flower
   * to the exact landing slot position on `dstIdx`!
   */
  show(guideSpec, { flowerSize = 50, state } = {}) {
    this.hide();
    if (!guideSpec || !state) return;

    this.currentGuide = { ...guideSpec, flowerSize };

    const srcCol = this.slotsStageEl.querySelector(`[data-slot-idx="${guideSpec.srcIdx}"]`);
    const dstCol = this.slotsStageEl.querySelector(`[data-slot-idx="${guideSpec.dstIdx}"]`);
    if (!srcCol || !dstCol) {
      this.currentGuide = null;
      return;
    }

    // Pause breeze sway on the 2 involved columns so coordinates stay pixel-locked!
    srcCol.classList.add('guide-focus');
    dstCol.classList.add('guide-focus');

    if (guideSpec.highlightBoxSlotIdx !== undefined && guideSpec.highlightBoxSlotIdx !== null) {
      const boxCol = this.slotsStageEl.querySelector(
        `[data-slot-idx="${guideSpec.highlightBoxSlotIdx}"]`
      );
      if (boxCol) boxCol.classList.add('guide-box-beacon');
    }

    if (guideSpec.highlightMystery) {
      const mNode = this.slotsStageEl.querySelector(
        `[data-slot-idx="${guideSpec.highlightMystery.slotIdx}"] .flower-node[data-flower-idx="${guideSpec.highlightMystery.flowerIdx}"]`
      );
      if (mNode) mNode.classList.add('guide-mystery-beacon');
    }

    const shellRect = this.shellEl.getBoundingClientRect();
    const srcFlowerEl = srcCol.querySelector(`.flower-node[data-flower-idx="${guideSpec.pickIdx}"]`);
    const dstSlotsEl = dstCol.querySelector('.rope-slots');
    if (!srcFlowerEl || !dstSlotsEl) {
      this.hide();
      return;
    }

    const srcRect = srcFlowerEl.getBoundingClientRect();
    const dstSlotsRect = dstSlotsEl.getBoundingClientRect();
    const dstSlotState = state.slots[guideSpec.dstIdx];
    const dstLandingIdx = dstSlotState ? dstSlotState.items.length : 0;
    const step = flowerSize + 5;

    const fromX = srcRect.left + srcRect.width / 2 - shellRect.left;
    const fromY = srcRect.top + srcRect.height / 2 - shellRect.top;
    const toX = dstSlotsRect.left + dstSlotsRect.width / 2 - shellRect.left;
    const toY = dstSlotsRect.top + dstLandingIdx * step + flowerSize / 2 - shellRect.top;

    const midX = (fromX + toX) / 2;
    const midY = Math.min(fromY, toY) - Math.max(36, Math.min(72, Math.abs(toX - fromX) * 0.28));

    const badgeText = guideSpec.isHint
      ? '💡 智能指引'
      : guideSpec.totalSteps > 1
        ? `👆 新手引导 ${guideSpec.stepIndex + 1}/${guideSpec.totalSteps}`
        : '👆 玩法引导';

    this.rootEl.classList.remove('hidden');
    this.rootEl.innerHTML = `
      <svg class="guide-svg-canvas" width="${shellRect.width}" height="${shellRect.height}" viewBox="0 0 ${shellRect.width} ${shellRect.height}">
        <defs>
          <marker id="guideArrowHead" viewBox="0 0 12 12" refX="8" refY="6" markerWidth="7" markerHeight="7" orient="auto">
            <path d="M1 1.5 L10 6 L1 10.5 Z" fill="#FFB703" stroke="#7A4400" stroke-width="1"/>
          </marker>
        </defs>
        <path class="guide-arc-glow" d="M ${fromX} ${fromY} Q ${midX} ${midY} ${toX} ${toY}" />
        <path class="guide-arc-dash" d="M ${fromX} ${fromY} Q ${midX} ${midY} ${toX} ${toY}" marker-end="url(#guideArrowHead)" />
      </svg>

      <div class="guide-ring src" style="left:${fromX}px; top:${fromY}px; width:${flowerSize + 10}px; height:${flowerSize + 10}px;"></div>
      <div class="guide-ring dst" style="left:${toX}px; top:${toY}px; width:${flowerSize + 6}px; height:${flowerSize + 6}px;"></div>

      <div class="guide-hand" id="guideHandEl">${renderPointerHandSvg()}</div>

      <div class="guide-callout">
        <span class="guide-badge">${badgeText}</span>
        <span class="guide-text">${guideSpec.text || '按手指方向拖动这朵花到目标位置'}</span>
        <button class="guide-skip-btn" type="button" data-skip-guide>知道了</button>
      </div>
    `;

    const skipBtn = this.rootEl.querySelector('[data-skip-guide]');
    if (skipBtn) {
      skipBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const key = this.currentGuide ? this.currentGuide.key : null;
        this.hide();
        if (typeof this.onDismiss === 'function') this.onDismiss(key);
      });
    }

    // Smooth curved-path looping animation for the pointing hand
    const handEl = this.rootEl.querySelector('#guideHandEl');
    if (handEl) {
      // Sample quadratic Bezier curve so hand glides along the exact arc from source flower to target flower slot!
      const qx = (t) => (1 - t) * (1 - t) * fromX + 2 * (1 - t) * t * midX + t * t * toX;
      const qy = (t) => (1 - t) * (1 - t) * fromY + 2 * (1 - t) * t * midY + t * t * toY;

      // Offset hand so index fingertip (22, 6 in 64x64 -> ~18, 5 in 52x52) touches the exact flower center!
      const ox = -18;
      const oy = -5;

      const keyframes = [
        { transform: `translate(${fromX + ox}px, ${fromY + oy - 12}px) scale(1.06)`, opacity: 0, offset: 0 },
        { transform: `translate(${fromX + ox}px, ${fromY + oy}px) scale(1)`, opacity: 1, offset: 0.1 },
        { transform: `translate(${fromX + ox}px, ${fromY + oy + 2}px) scale(0.86)`, opacity: 1, offset: 0.2 },
        { transform: `translate(${qx(0.25) + ox}px, ${qy(0.25) + oy}px) scale(0.88)`, opacity: 1, offset: 0.34 },
        { transform: `translate(${qx(0.5) + ox}px, ${qy(0.5) + oy}px) scale(0.9)`, opacity: 1, offset: 0.48 },
        { transform: `translate(${qx(0.75) + ox}px, ${qy(0.75) + oy}px) scale(0.88)`, opacity: 1, offset: 0.62 },
        { transform: `translate(${toX + ox}px, ${toY + oy}px) scale(0.88)`, opacity: 1, offset: 0.74 },
        { transform: `translate(${toX + ox}px, ${toY + oy - 6}px) scale(1.04)`, opacity: 1, offset: 0.85 },
        { transform: `translate(${toX + ox}px, ${toY + oy - 10}px) scale(1.06)`, opacity: 0, offset: 1 }
      ];

      this.handAnim = handEl.animate(keyframes, {
        duration: 2150,
        iterations: Infinity,
        easing: 'ease-in-out'
      });
    }
  }
}
