import {
  COLORS,
  THEMES,
  MECHANIC_LABELS,
  DEFAULT_INVENTORY,
  BOOSTER_PRICES,
  STORAGE_KEY,
  MAX_EXTRA_ROPES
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
import { getHintMove } from '../engine/solver.js';
import {
  getLevelConfig,
  getLevelMetadataList
} from '../levels/levelCatalog.js';
import {
  renderItemSvg,
  renderPotSvg,
  renderBoxTargetBadgeSvg
} from './flowerSvg.js';
import {
  spawnBloomBurst,
  spawnWoodSplinters,
  spawnVictoryConfetti
} from './particles.js';
import { audioEngine } from '../audio/audioEngine.js';

export class GameController {
  constructor() {
    this.save = this._loadSave();
    this.state = null;
    this.selected = null; // { slotIdx, pickIdx }
    this.hintMove = null; // { srcIdx, pickIdx, dstIdx }
    this.isAnimating = false;
    this.toastTimer = null;
    this.drag = null;

    this._bindDom();
    this._bindEvents();
    this._applyTheme(this.save.theme);
    audioEngine.setMuted(this.save.muted);
    this._updateSoundIcon();

    this.loadLevel(this.save.currentLevel);
  }

  _loadSave() {
    const defaults = {
      currentLevel: 1,
      maxLevelReached: 1,
      clearedLevels: [],
      streak: 0,
      coins: 150,
      theme: 'garden',
      muted: false,
      inventory: { ...DEFAULT_INVENTORY }
    };
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaults;
      const parsed = JSON.parse(raw);
      return {
        ...defaults,
        ...parsed,
        inventory: { ...DEFAULT_INVENTORY, ...(parsed.inventory || {}) }
      };
    } catch {
      return defaults;
    }
  }

  _persistSave() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.save));
    } catch {
      // ignore storage errors
    }
  }

  _bindDom() {
    this.el = {
      shell: document.getElementById('gameShell'),
      fxLayer: document.getElementById('fxLayer'),
      hudLevel: document.getElementById('hudLevel'),
      hudMechanic: document.getElementById('hudMechanic'),
      hudStreak: document.getElementById('hudStreak'),
      hudCoins: document.getElementById('hudCoins'),
      hudCollected: document.getElementById('hudCollected'),
      hudMoves: document.getElementById('hudMoves'),
      queueChip: document.getElementById('queueChip'),
      queueDots: document.getElementById('queueDots'),
      tipText: document.getElementById('tipText'),
      slotsStage: document.getElementById('slotsStage'),
      toast: document.getElementById('toast'),

      btnLevels: document.getElementById('btnLevels'),
      btnTheme: document.getElementById('btnTheme'),
      btnSound: document.getElementById('btnSound'),
      btnHelp: document.getElementById('btnHelp'),

      btnUndo: document.getElementById('btnUndo'),
      btnHint: document.getElementById('btnHint'),
      btnShuffle: document.getElementById('btnShuffle'),
      btnExtraRope: document.getElementById('btnExtraRope'),
      btnRestart: document.getElementById('btnRestart'),

      badgeHint: document.getElementById('badgeHint'),
      badgeShuffle: document.getElementById('badgeShuffle'),
      badgeExtraRope: document.getElementById('badgeExtraRope'),

      modalWin: document.getElementById('modalWin'),
      winTitle: document.getElementById('winTitle'),
      winSubtitle: document.getElementById('winSubtitle'),
      winMoves: document.getElementById('winMoves'),
      winStreak: document.getElementById('winStreak'),
      winReward: document.getElementById('winReward'),
      btnWinReplay: document.getElementById('btnWinReplay'),
      btnNextLevel: document.getElementById('btnNextLevel'),

      modalStuck: document.getElementById('modalStuck'),
      btnStuckExtra: document.getElementById('btnStuckExtra'),
      btnStuckUndo: document.getElementById('btnStuckUndo'),
      btnStuckShuffle: document.getElementById('btnStuckShuffle'),
      btnStuckRestart: document.getElementById('btnStuckRestart'),

      modalLevels: document.getElementById('modalLevels'),
      levelsGrid: document.getElementById('levelsGrid'),
      btnCloseLevels: document.getElementById('btnCloseLevels'),
      btnJumpEndless: document.getElementById('btnJumpEndless'),

      modalTheme: document.getElementById('modalTheme'),
      themeList: document.getElementById('themeList'),
      btnCloseTheme: document.getElementById('btnCloseTheme'),

      modalHelp: document.getElementById('modalHelp'),
      btnCloseHelp: document.getElementById('btnCloseHelp'),
      btnCloseHelpOk: document.getElementById('btnCloseHelpOk')
    };
  }

  _bindEvents() {
    this.el.btnUndo.addEventListener('click', () => this.handleUndo());
    this.el.btnHint.addEventListener('click', () => this.handleHint());
    this.el.btnShuffle.addEventListener('click', () => this.handleShuffle());
    this.el.btnExtraRope.addEventListener('click', () => this.handleExtraRope());
    this.el.btnRestart.addEventListener('click', () => this.handleRestart());

    this.el.btnSound.addEventListener('click', () => {
      this.save.muted = !this.save.muted;
      audioEngine.setMuted(this.save.muted);
      this._updateSoundIcon();
      this._persistSave();
      this.showToast(this.save.muted ? '🔇 已静音' : '🔊 已开启花园音效');
    });

    this.el.btnLevels.addEventListener('click', () => this.openLevelsModal());
    this.el.btnCloseLevels.addEventListener('click', () => this._hideModals());
    this.el.btnJumpEndless.addEventListener('click', () => {
      const nextEndless = Math.max(26, this.save.maxLevelReached >= 26 ? this.save.maxLevelReached + 1 : 26);
      this._hideModals();
      this.loadLevel(nextEndless);
    });

    this.el.btnTheme.addEventListener('click', () => this.openThemeModal());
    this.el.btnCloseTheme.addEventListener('click', () => this._hideModals());

    this.el.btnHelp.addEventListener('click', () => {
      this._hideModals();
      this.el.modalHelp.classList.remove('hidden');
    });
    this.el.btnCloseHelp.addEventListener('click', () => this._hideModals());
    this.el.btnCloseHelpOk.addEventListener('click', () => this._hideModals());

    this.el.btnWinReplay.addEventListener('click', () => {
      this._hideModals();
      this.loadLevel(this.state.levelNumber);
    });
    this.el.btnNextLevel.addEventListener('click', () => {
      this._hideModals();
      this.loadLevel(this.state.levelNumber + 1);
    });

    this.el.btnStuckExtra.addEventListener('click', () => {
      this._hideModals();
      this.handleExtraRope();
    });
    this.el.btnStuckUndo.addEventListener('click', () => {
      this._hideModals();
      this.handleUndo();
    });
    this.el.btnStuckShuffle.addEventListener('click', () => {
      this._hideModals();
      this.handleShuffle();
    });
    this.el.btnStuckRestart.addEventListener('click', () => {
      this._hideModals();
      this.handleRestart(true);
    });

    [this.el.modalLevels, this.el.modalTheme, this.el.modalHelp].forEach((overlay) => {
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) this._hideModals();
      });
    });

    window.addEventListener('pointermove', (e) => this._onPointerMove(e));
    window.addEventListener('pointerup', (e) => this._onPointerUp(e));
    window.addEventListener('pointercancel', (e) => this._onPointerCancel(e));
  }

  _updateSoundIcon() {
    this.el.btnSound.textContent = this.save.muted ? '🔇' : '🔊';
  }

  _applyTheme(themeId) {
    const valid = THEMES[themeId] ? themeId : 'garden';
    this.save.theme = valid;
    this.el.shell.setAttribute('data-theme', valid);
    this.el.btnTheme.textContent = THEMES[valid].icon;
    this._persistSave();
  }

  _hideModals() {
    this.el.modalWin.classList.add('hidden');
    this.el.modalStuck.classList.add('hidden');
    this.el.modalLevels.classList.add('hidden');
    this.el.modalTheme.classList.add('hidden');
    this.el.modalHelp.classList.add('hidden');
  }

  showToast(msg, duration = 2200) {
    this.el.toast.textContent = msg;
    this.el.toast.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      this.el.toast.classList.remove('show');
    }, duration);
  }

  loadLevel(levelNumber) {
    const cfg = getLevelConfig(levelNumber);
    this.state = createGameState(cfg);
    this.selected = null;
    this.hintMove = null;
    this.isAnimating = false;
    this._cleanupDrag();
    this._hideModals();

    this.save.currentLevel = this.state.levelNumber;
    if (this.state.levelNumber > this.save.maxLevelReached) {
      this.save.maxLevelReached = this.state.levelNumber;
    }
    this._persistSave();

    this.render();
  }

  render(animMeta = {}) {
    if (!this.state) return;
    const s = this.state;
    const theme = this.save.theme;

    // 1. HUD
    this.el.hudLevel.textContent = `Lv.${s.levelNumber}`;
    const mech = MECHANIC_LABELS[s.mechanic] || MECHANIC_LABELS.basic;
    this.el.hudMechanic.textContent = mech.badge;
    this.el.hudMechanic.style.color = mech.color;
    this.el.hudMechanic.style.background = `${mech.color}1C`;
    this.el.hudStreak.textContent = String(this.save.streak);
    this.el.hudCoins.textContent = String(this.save.coins);
    this.el.hudCollected.textContent = `${s.collectedPots.length}/${s.totalPots}`;
    this.el.hudMoves.textContent = String(s.moves);
    this.el.tipText.textContent = s.tip || `${s.title} · 拖动任意花朵，把对应花盆下方的线挂满 5 朵即可收走`;

    // Incoming Queue Preview Pill
    if (s.potQueue.length > 0) {
      this.el.queueChip.classList.remove('hidden');
      this.el.queueDots.innerHTML = s.potQueue
        .map((q) => {
          const c = COLORS[q.potColor] || COLORS.red;
          return `<span class="queue-dot" style="background:${c.primary}" title="待滑入：${c.flowerName}"></span>`;
        })
        .join('');
    } else {
      this.el.queueChip.classList.add('hidden');
    }

    // 2. Unified Pot + Swaying Hanging Rope Columns
    const slotCount = s.slots.length;
    const flowerSize = slotCount >= 7 ? 42 : slotCount >= 6 ? 46 : 50;
    const compactPot = slotCount >= 6;
    this.el.slotsStage.style.setProperty('--flower-size', `${flowerSize}px`);

    const validTargets = this.selected
      ? new Set(getValidTargets(s, this.selected.slotIdx, this.selected.pickIdx))
      : new Set();

    const landedIds = new Set(animMeta.landedIds || []);
    const revealedIds = new Set((animMeta.revealed || []).map((r) => r.itemId));
    const slidInUids = new Set((animMeta.slidIn || []).map((x) => x.slotUid));

    this.el.slotsStage.innerHTML = s.slots
      .map((slot, sIdx) => {
        const isBoxed = Boolean(slot.boxLock);
        const isValidTarget = validTargets.has(sIdx);
        const hasSelectionHere = this.selected && this.selected.slotIdx === sIdx;
        const isHintSrc = this.hintMove && this.hintMove.srcIdx === sIdx;
        const isHintDst = this.hintMove && this.hintMove.dstIdx === sIdx;

        // Organic staggered slow breeze sway per column
        const swayDur = (4.4 + ((sIdx * 1.37) % 1.9)).toFixed(2);
        const swayDelay = (-((sIdx * 1.13) % 4.5)).toFixed(2);

        // Count top matching flowers for pot visual feedback
        let topMatchCount = 0;
        if (slot.potColor && !isBoxed) {
          for (const it of slot.items) {
            if (!it.mystery && it.color === slot.potColor) topMatchCount++;
            else break;
          }
        }

        const colClasses = [
          'slot-col',
          slot.isExtra ? 'extra-rope' : '',
          isBoxed ? 'boxed' : '',
          isValidTarget ? 'valid-target' : '',
          hasSelectionHere ? 'has-selection' : '',
          isHintSrc ? 'hint-src' : '',
          isHintDst ? 'hint-dst' : '',
          slidInUids.has(slot.uid) ? 'just-slid-in' : ''
        ]
          .filter(Boolean)
          .join(' ');

        const potHtml =
          slot.potColor !== null
            ? `
              <div class="pot-head ${compactPot ? 'compact' : ''} ${topMatchCount >= 3 ? 'matching-glow' : ''}">
                ${renderPotSvg(slot.potColor, { matchCount: topMatchCount, theme })}
              </div>
            `
            : `
              <div class="pot-head ${compactPot ? 'compact' : ''}">
                <div class="neutral-hook-pad">${slot.isExtra ? '加绳' : '空绳'}</div>
              </div>
            `;

        // Determine lowest pickable index so mystery flowers & flowers above them look unpickable
        let lastMysteryIdx = -1;
        for (let i = 0; i < slot.items.length; i++) {
          if (slot.items[i].mystery) lastMysteryIdx = i;
        }

        const flowersHtml = slot.items
          .map((item, fIdx) => {
            const pickable = !isBoxed && fIdx > lastMysteryIdx;
            const isSel =
              hasSelectionHere && fIdx >= this.selected.pickIdx;
            const isHintPick =
              isHintSrc && fIdx >= this.hintMove.pickIdx;

            const nodeCls = [
              'flower-node',
              !pickable ? 'unpickable' : '',
              isSel ? 'selected' : '',
              isHintPick ? 'hint-pick' : '',
              landedIds.has(item.id) ? 'just-landed' : '',
              revealedIds.has(item.id) ? 'just-revealed' : ''
            ]
              .filter(Boolean)
              .join(' ');

            return `
              <div class="${nodeCls}" data-slot-idx="${sIdx}" data-flower-idx="${fIdx}" data-item-id="${item.id}">
                ${renderItemSvg(item.color, { mystery: item.mystery, theme, size: flowerSize })}
              </div>
            `;
          })
          .join('');

        let boxHtml = '';
        if (isBoxed) {
          const needColor = COLORS[slot.boxLock.color] || COLORS.red;
          boxHtml = `
            <div class="wooden-box-cover" data-slot-idx="${sIdx}" title="集齐一盆${needColor.flowerName}解锁木盒">
              <span class="box-lock-top">🔒</span>
              ${renderBoxTargetBadgeSvg(slot.boxLock.color, theme)}
              <span class="box-caption">集齐1盆<br/>${needColor.name}解锁</span>
            </div>
          `;
        }

        const hintTagHtml = isHintSrc
          ? '<span class="hint-tag">拖这里</span>'
          : isHintDst
            ? '<span class="hint-tag">放这里</span>'
            : '';

        return `
          <div class="${colClasses}" data-slot-idx="${sIdx}" data-slot-uid="${slot.uid}">
            ${potHtml}
            <div class="rope-sway-wrap" style="--sway-dur:${swayDur}s; --sway-delay:${swayDelay}s;">
              <div class="rope-hook"></div>
              <div class="rope-cord"></div>
              <div class="drop-indicator">✓</div>
              ${hintTagHtml}
              <div class="rope-slots">${flowersHtml}</div>
              ${boxHtml}
              <div class="rope-knot"></div>
              <span class="rope-cap">${slot.items.length}/${s.capacity}</span>
            </div>
          </div>
        `;
      })
      .join('');

    // Bind pointer events per column (detecting exact clicked flower index!)
    this.el.slotsStage.querySelectorAll('.slot-col').forEach((colEl) => {
      const sIdx = Number(colEl.dataset.slotIdx);
      colEl.addEventListener('pointerdown', (e) => this._onSlotPointerDown(e, sIdx));
    });

    // 3. Boosters
    this.el.btnUndo.disabled = s.history.length === 0 || this.isAnimating;
    this.el.btnExtraRope.disabled =
      s.extraRopesUsed >= MAX_EXTRA_ROPES || s.status === 'won';

    this._renderBoosterBadge(this.el.badgeHint, 'hint');
    this._renderBoosterBadge(this.el.badgeShuffle, 'shuffle');
    this._renderBoosterBadge(this.el.badgeExtraRope, 'extraRope');
  }

  _renderBoosterBadge(badgeEl, key) {
    const count = this.save.inventory[key] || 0;
    if (count > 0) {
      badgeEl.textContent = String(count);
      badgeEl.classList.remove('coin-buy');
    } else {
      badgeEl.textContent = `${BOOSTER_PRICES[key]}🪙`;
      badgeEl.classList.add('coin-buy');
    }
  }

  // ==================== ARBITRARY-POSITION DRAG + TAP ====================

  _onSlotPointerDown(e, slotIdx) {
    if (this.isAnimating || this.state.status === 'won') return;
    if (e.button !== undefined && e.button !== 0) return;

    const slot = this.state.slots[slotIdx];
    const flowerEl = e.target.closest('.flower-node');
    const clickedFlowerIdx = flowerEl ? Number(flowerEl.dataset.flowerIdx) : null;

    // If user clicked directly on a flower, use that exact index; otherwise default to bottom flower
    const pickIdx =
      clickedFlowerIdx !== null
        ? clickedFlowerIdx
        : slot.items.length > 0
          ? slot.items.length - 1
          : -1;

    const seg = pickIdx >= 0 ? getMovableSegment(slot, pickIdx) : { movable: false };

    this.drag = {
      srcIdx: slotIdx,
      pickIdx,
      clickedFlowerIdx,
      startX: e.clientX,
      startY: e.clientY,
      canDrag: seg.movable && this.selected === null,
      active: false,
      seg,
      ghostEl: null,
      hoverIdx: null
    };
  }

  _onPointerMove(e) {
    if (!this.drag || !this.drag.canDrag) return;
    const dx = e.clientX - this.drag.startX;
    const dy = e.clientY - this.drag.startY;

    if (!this.drag.active) {
      if (Math.hypot(dx, dy) < 7) return;
      this.drag.active = true;
      this.hintMove = null;
      audioEngine.playSelect();

      // Hide dragged sub-stack on source rope
      const colEl = this.el.slotsStage.querySelector(`[data-slot-idx="${this.drag.srcIdx}"]`);
      if (colEl) {
        colEl.querySelectorAll('.flower-node').forEach((node) => {
          if (Number(node.dataset.flowerIdx) >= this.drag.pickIdx) {
            node.classList.add('dragging-hidden');
          }
        });
      }

      // Build vertical hanging ghost of dragged flower + all flowers below it!
      const ghost = document.createElement('div');
      ghost.className = 'drag-ghost';
      ghost.innerHTML = this.drag.seg.items
        .map((it) => renderItemSvg(it.color, { theme: this.save.theme, size: 46 }))
        .join('');
      document.body.appendChild(ghost);
      this.drag.ghostEl = ghost;
    }

    if (this.drag.ghostEl) {
      this.drag.ghostEl.style.left = `${e.clientX}px`;
      this.drag.ghostEl.style.top = `${e.clientY}px`;
    }

    const hoveredIdx = this._findSlotAtPoint(e.clientX, e.clientY);
    if (hoveredIdx !== this.drag.hoverIdx) {
      this._clearDragHover();
      this.drag.hoverIdx = hoveredIdx;
      if (hoveredIdx !== null && hoveredIdx !== this.drag.srcIdx) {
        const colEl = this.el.slotsStage.querySelector(`[data-slot-idx="${hoveredIdx}"]`);
        if (colEl) {
          const check = canMove(this.state, this.drag.srcIdx, this.drag.pickIdx, hoveredIdx);
          const ind = colEl.querySelector('.drop-indicator');
          if (check.valid) {
            colEl.classList.add('drag-hover-valid');
            if (ind) ind.textContent = '✓';
          } else {
            colEl.classList.add('drag-hover-invalid');
            if (ind) ind.textContent = '✕';
          }
        }
      }
    }
  }

  _onPointerUp(e) {
    if (!this.drag) return;
    const d = this.drag;
    this.drag = null;

    if (d.active) {
      const targetIdx = this._findSlotAtPoint(e.clientX, e.clientY);
      this._cleanupGhost(d);
      this._clearDragHover();

      if (targetIdx !== null && targetIdx !== d.srcIdx) {
        const check = canMove(this.state, d.srcIdx, d.pickIdx, targetIdx);
        if (check.valid) {
          this._executeMoveWithAnimation(d.srcIdx, d.pickIdx, targetIdx, { skipFlight: true });
          return;
        } else {
          audioEngine.playInvalid();
          this._shakeSlot(targetIdx);
          if (check.reason === 'not_enough_space') {
            this.showToast('绳子剩余空位不够放下这串花哦！');
          } else if (check.reason === 'target_locked') {
            this.showToast('📦 该绳被木盒子封住了，先集齐指定花盆解锁！');
          }
        }
      }
      this.render();
      return;
    }

    // Tap interaction!
    this._handleSlotTap(d.srcIdx, d.pickIdx);
  }

  _onPointerCancel() {
    if (!this.drag) return;
    const d = this.drag;
    this.drag = null;
    this._cleanupGhost(d);
    this._clearDragHover();
    this.render();
  }

  _cleanupGhost(d) {
    if (d && d.ghostEl) {
      d.ghostEl.remove();
      d.ghostEl = null;
    }
  }

  _cleanupDrag() {
    if (this.drag) {
      this._cleanupGhost(this.drag);
      this.drag = null;
    }
    this._clearDragHover();
  }

  _clearDragHover() {
    this.el.slotsStage
      .querySelectorAll('.drag-hover-valid, .drag-hover-invalid')
      .forEach((el) => el.classList.remove('drag-hover-valid', 'drag-hover-invalid'));
  }

  _findSlotAtPoint(clientX, clientY) {
    const cols = this.el.slotsStage.querySelectorAll('.slot-col');
    for (const col of cols) {
      const r = col.getBoundingClientRect();
      if (clientX >= r.left - 3 && clientX <= r.right + 3 && clientY >= r.top - 10 && clientY <= r.bottom + 20) {
        return Number(col.dataset.slotIdx);
      }
    }
    return null;
  }

  _handleSlotTap(slotIdx, pickIdx) {
    const slot = this.state.slots[slotIdx];

    if (slot.boxLock) {
      audioEngine.playInvalid();
      this._shakeSlot(slotIdx);
      const c = COLORS[slot.boxLock.color] || COLORS.red;
      this.showToast(`📦 集齐 1 盆「${c.flowerName}」花盆即可撬开木盒子！`);
      return;
    }

    // 1. Nothing selected yet -> select clicked flower + everything beneath it!
    if (this.selected === null) {
      if (pickIdx < 0) {
        this._shakeSlot(slotIdx);
        return;
      }
      const seg = getMovableSegment(slot, pickIdx);
      if (!seg.movable) {
        audioEngine.playInvalid();
        this._shakeSlot(slotIdx);
        if (seg.reason === 'mystery_blocked') {
          this.showToast('❓ 灰色问号花必须成为绳上最后一朵才会显色，先移走下方的花！');
        }
        return;
      }
      this.selected = { slotIdx, pickIdx };
      audioEngine.playSelect();
      this.render();
      return;
    }

    // 2. Clicked on the same rope
    if (this.selected.slotIdx === slotIdx) {
      // If user clicked a DIFFERENT pickable flower on the same rope, switch selection to that depth!
      if (pickIdx >= 0 && pickIdx !== this.selected.pickIdx && getMovableSegment(slot, pickIdx).movable) {
        this.selected = { slotIdx, pickIdx };
        audioEngine.playSelect();
        this.render();
        return;
      }
      // Otherwise deselect
      this.selected = null;
      audioEngine.playCancel();
      this.render();
      return;
    }

    // 3. Attempt move from this.selected -> slotIdx
    const check = canMove(this.state, this.selected.slotIdx, this.selected.pickIdx, slotIdx);
    if (check.valid) {
      const { slotIdx: srcIdx, pickIdx: srcPick } = this.selected;
      this.selected = null;
      this.hintMove = null;
      this._executeMoveWithAnimation(srcIdx, srcPick, slotIdx);
      return;
    }

    // 4. Invalid drop target: if user tapped a pickable flower on another rope and mismatch, smoothly switch selection!
    if (check.reason === 'color_mismatch' && pickIdx >= 0 && getMovableSegment(slot, pickIdx).movable) {
      this.selected = { slotIdx, pickIdx };
      audioEngine.playSelect();
      this.render();
      return;
    }

    audioEngine.playInvalid();
    this._shakeSlot(slotIdx);
    if (check.reason === 'not_enough_space') {
      this.showToast('绳子空位不够！可以只点更靠下的花，或先移到空绳。');
    }
    this.selected = null;
    this.render();
  }

  _shakeSlot(slotIdx) {
    const colEl = this.el.slotsStage.querySelector(`[data-slot-idx="${slotIdx}"]`);
    if (!colEl) return;
    colEl.classList.remove('shake');
    void colEl.offsetWidth;
    colEl.classList.add('shake');
  }

  // ==================== ANIMATED EXECUTION & CASCADES ====================

  async _executeMoveWithAnimation(srcIdx, pickIdx, dstIdx, { skipFlight = false } = {}) {
    if (this.isAnimating) return;

    const shellRect = this.el.shell.getBoundingClientRect();
    const srcCol = this.el.slotsStage.querySelector(`[data-slot-idx="${srcIdx}"]`);
    const dstCol = this.el.slotsStage.querySelector(`[data-slot-idx="${dstIdx}"]`);

    // Capture positions BEFORE state mutation (critical because sliding queue shifts columns!)
    const slotRectsBefore = new Map();
    this.el.slotsStage.querySelectorAll('.slot-col').forEach((el) => {
      slotRectsBefore.set(el.dataset.slotUid, el.getBoundingClientRect());
    });

    const startNode = srcCol
      ? srcCol.querySelector(`[data-flower-idx="${pickIdx}"]`)
      : null;
    const preDstLen = this.state.slots[dstIdx].items.length;

    const result = applyMove(this.state, srcIdx, pickIdx, dstIdx);
    if (!result.ok) return;

    this.isAnimating = true;

    // 1. Curved Flight animation on Tap
    if (!skipFlight && srcCol && dstCol) {
      const startRect = startNode ? startNode.getBoundingClientRect() : srcCol.getBoundingClientRect();
      const dstRect = dstCol.getBoundingClientRect();
      const fromX = startRect.left + startRect.width / 2 - shellRect.left;
      const fromY = startRect.top + startRect.height / 2 - shellRect.top;
      const toX = dstRect.left + dstRect.width / 2 - shellRect.left;
      const toY = dstRect.top + 104 + preDstLen * 50 - shellRect.top;

      await this._flySegment(result.moved.items, fromX, fromY, toX, toY, 210);
    }

    audioEngine.playPlace(result.moved.items.length);

    const landedIds = result.moved.items.map((it) => it.id);
    this.render({
      landedIds,
      revealed: result.revealed,
      slidIn: result.slidIn
    });

    // 2. Gray '?' Mystery Flower Reveal chime
    if (result.revealed.length > 0) {
      audioEngine.playReveal();
    }

    // 3. Pot Collection Celebration + Right-Side Slide-In
    if (result.collected.length > 0) {
      for (const colEvt of result.collected) {
        audioEngine.playBloom();
        const oldRect = slotRectsBefore.get(colEvt.slotUid);
        if (oldRect) {
          const cx = oldRect.left + oldRect.width / 2 - shellRect.left;
          const cy = oldRect.top + 38 - shellRect.top;
          spawnBloomBurst(this.el.fxLayer, cx, cy, colEvt.color, 22);
        }
      }
      if (result.slidIn.length > 0) {
        this.showToast('🪴 花盆已收走，右侧滑入新花盆！');
      }
      await this._sleep(320);
    }

    // 4. Wooden Box Shatter Splinters
    if (result.unlockedBoxes.length > 0) {
      audioEngine.playUnlock();
      for (const b of result.unlockedBoxes) {
        const bRect = slotRectsBefore.get(b.slotUid);
        if (bRect) {
          spawnWoodSplinters(
            this.el.fxLayer,
            bRect.left + bRect.width / 2 - shellRect.left,
            bRect.top + 200 - shellRect.top,
            20
          );
        }
      }
      this.showToast('📦 木盒子已碎裂解锁，露出整串新花！');
    }

    this.isAnimating = false;
    this.render();

    // 5. Win / Stuck
    if (this.state.status === 'won') {
      this._handleLevelWon();
    } else if (this.state.status === 'stuck') {
      setTimeout(() => {
        this.el.modalStuck.classList.remove('hidden');
      }, 280);
    }
  }

  _flySegment(items, fromX, fromY, toX, toY, duration = 210) {
    return new Promise((resolve) => {
      const wrapper = document.createElement('div');
      wrapper.className = 'flying-flower';
      wrapper.style.left = `${fromX}px`;
      wrapper.style.top = `${fromY}px`;
      wrapper.innerHTML = items
        .map((it) => renderItemSvg(it.color, { theme: this.save.theme, size: 46 }))
        .join('');
      this.el.fxLayer.appendChild(wrapper);

      const midX = (fromX + toX) / 2;
      const midY = Math.min(fromY, toY) - 42;

      const anim = wrapper.animate(
        [
          { left: `${fromX}px`, top: `${fromY}px`, transform: 'translate(-50%, -22px) scale(1.1)' },
          { left: `${midX}px`, top: `${midY}px`, transform: 'translate(-50%, -22px) scale(1.15)' },
          { left: `${toX}px`, top: `${toY}px`, transform: 'translate(-50%, -22px) scale(0.98)' }
        ],
        { duration, easing: 'cubic-bezier(0.25, 0.8, 0.25, 1)', fill: 'forwards' }
      );
      anim.onfinish = () => {
        wrapper.remove();
        resolve();
      };
    });
  }

  _handleLevelWon() {
    this.save.streak += 1;
    const reward = 25 + Math.min(this.save.streak * 5, 35);
    this.save.coins += reward;

    if (!this.save.clearedLevels.includes(this.state.levelNumber)) {
      this.save.clearedLevels.push(this.state.levelNumber);
    }
    if (this.state.levelNumber + 1 > this.save.maxLevelReached) {
      this.save.maxLevelReached = this.state.levelNumber + 1;
    }
    this._persistSave();

    audioEngine.playWin();
    spawnVictoryConfetti(this.el.fxLayer);

    this.el.winTitle.textContent = `${this.state.title} · 全部收齐！`;
    this.el.winSubtitle.textContent = `第 ${this.state.levelNumber} 关 ${this.state.totalPots} 盆花全部集齐`;
    this.el.winMoves.textContent = `${this.state.moves} 步`;
    this.el.winStreak.textContent = `🔥 ${this.save.streak}`;
    this.el.winReward.textContent = `+${reward} 🪙`;

    setTimeout(() => {
      this.el.modalWin.classList.remove('hidden');
      this.render();
    }, 420);
  }

  // ==================== BOOSTERS ====================

  _consumeBooster(key) {
    if ((this.save.inventory[key] || 0) > 0) {
      this.save.inventory[key] -= 1;
      this._persistSave();
      return true;
    }
    const price = BOOSTER_PRICES[key] || 50;
    if (this.save.coins >= price) {
      this.save.coins -= price;
      this._persistSave();
      return true;
    }
    this.showToast(`🪙 金币不足（需要 ${price} 金币，过关可获得！）`);
    return false;
  }

  handleUndo() {
    if (this.isAnimating) return;
    const res = applyUndo(this.state);
    if (!res.ok) {
      this.showToast('当前已经是第一步啦');
      return;
    }
    this.selected = null;
    this.hintMove = null;
    audioEngine.playCancel();
    this.render();
  }

  handleHint() {
    if (this.isAnimating || this.state.status === 'won') return;
    if (!this._consumeBooster('hint')) return;

    const hint = getHintMove(this.state, { maxNodes: 5000 });
    if (!hint.found || !hint.move) {
      this.showToast('当前建议试试「加空绳」或「撤销」');
      return;
    }

    this.selected = null;
    this.hintMove = hint.move;
    audioEngine.playBooster();
    this.render();
    this.showToast(
      `💡 把第 ${hint.move.srcIdx + 1} 根绳第 ${hint.move.pickIdx + 1} 朵花拖到第 ${hint.move.dstIdx + 1} 根绳${hint.optimal ? `（约 ${hint.remainingSteps} 步过关）` : ''}`
    );
  }

  handleShuffle() {
    if (this.isAnimating || this.state.status === 'won') return;
    if (!this._consumeBooster('shuffle')) return;

    const res = applyShuffle(this.state);
    if (!res.ok) {
      this.showToast('当前可重排花朵太少，试试其他道具吧');
      return;
    }
    this.selected = null;
    this.hintMove = null;
    audioEngine.playBooster();
    this.render();
    this.showToast('🔀 已重新打散花朵排布！');
  }

  handleExtraRope() {
    if (this.isAnimating || this.state.status === 'won') return;
    if (this.state.extraRopesUsed >= MAX_EXTRA_ROPES) {
      this.showToast('本关最多添加 2 条额外空绳');
      return;
    }
    if (!this._consumeBooster('extraRope')) return;

    const res = applyExtraRope(this.state);
    if (!res.ok) return;

    this.selected = null;
    this.hintMove = null;
    audioEngine.playUnlock();
    this.render();
    this.showToast('➕ 已新增一条翠绿空绳（0/5）！');
  }

  handleRestart(fromStuck = false) {
    if (this.isAnimating) return;
    if (fromStuck && this.save.streak > 0) {
      this.save.streak = 0;
      this._persistSave();
    }
    audioEngine.playCancel();
    this.loadLevel(this.state.levelNumber);
    this.showToast(`↻ 已重置第 ${this.state.levelNumber} 关`);
  }

  // ==================== MODALS ====================

  openLevelsModal() {
    this._hideModals();
    const list = getLevelMetadataList();
    const clearedSet = new Set(this.save.clearedLevels);

    const mechIcons = {
      basic: '🌱',
      queue: '🪴',
      mystery: '❓',
      woodbox: '📦',
      master: '👑'
    };

    this.el.levelsGrid.innerHTML = list
      .map((item) => {
        const isCurrent = item.levelNumber === this.state.levelNumber;
        const isCleared = clearedSet.has(item.levelNumber);
        const cls = ['level-cell', isCurrent ? 'current' : '', isCleared ? 'cleared' : '']
          .filter(Boolean)
          .join(' ');
        return `
          <button class="${cls}" data-lv="${item.levelNumber}" title="${item.title}">
            <span class="lv-num">${item.levelNumber}</span>
            <span class="lv-ico">${isCleared ? '✅' : mechIcons[item.mechanic] || '🌸'}</span>
          </button>
        `;
      })
      .join('');

    this.el.levelsGrid.querySelectorAll('.level-cell').forEach((btn) => {
      btn.addEventListener('click', () => {
        const lv = Number(btn.dataset.lv);
        this._hideModals();
        this.loadLevel(lv);
      });
    });

    this.el.modalLevels.classList.remove('hidden');
  }

  openThemeModal() {
    this._hideModals();
    this.el.themeList.innerHTML = Object.values(THEMES)
      .map((t) => {
        const active = t.id === this.save.theme ? 'active' : '';
        return `
          <button class="theme-item ${active}" data-theme-id="${t.id}">
            <span class="theme-item-ico">${t.icon}</span>
            <div class="theme-item-info">
              <strong>${t.name}${active ? ' · 当前' : ''}</strong>
              <span>${t.description}</span>
            </div>
          </button>
        `;
      })
      .join('');

    this.el.themeList.querySelectorAll('.theme-item').forEach((btn) => {
      btn.addEventListener('click', () => {
        this._applyTheme(btn.dataset.themeId);
        this._hideModals();
        audioEngine.playBooster();
        this.render();
        this.showToast(`已切换主题：${THEMES[this.save.theme].name}`);
      });
    });

    this.el.modalTheme.classList.remove('hidden');
  }

  _sleep(ms) {
    return new Promise((r) => setTimeout(r, ms));
  }
}
