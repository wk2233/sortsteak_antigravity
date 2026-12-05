import {
  COLORS,
  DEFAULT_THEME,
  THEMES,
  THEME_ORDER,
  MECHANIC_LABELS,
  DEFAULT_INVENTORY,
  BOOSTER_PRICES,
  STORAGE_KEY,
  MAX_EXTRA_ROPES,
  DAILY_PLAY_LIMIT,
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
import {
  getLevelConfig,
  getLevelMetadataList
} from '../levels/levelCatalog.js';
import {
  renderItemSvg,
  renderPotSvg,
  renderEmptyPotSvg,
  renderBoxTargetBadgeSvg
} from './flowerSvg.js';
import {
  spawnBloomBurst,
  spawnBloomRing,
  spawnGatherSparkles,
  spawnCollectFloatBadge,
  spawnComboBanner,
  spawnCoinFly,
  spawnWoodSplinters,
  spawnVictoryConfetti
} from './particles.js';
import { audioEngine } from '../audio/audioEngine.js';
import { UI_ICONS } from './icons.js';
import { wxAdapter } from '../services/wxAdapter.js';
import {
  normalizeMeta,
  recordPotCollected,
  recordBoardCascadeStats,
  recordLevelCleared,
  recordBoosterUsed,
  recordAdWatched,
  recordShareCompleted,
  claimCheckin,
  claimDailyTask,
  claimDailyActivityChest,
  claimAchievement,
  claimCollectionStarReward,
  claimLevelMilestone,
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
import {
  renderCheckinModalHtml,
  renderTasksModalHtml,
  renderCollectionModalHtml,
  renderAchievementsModalHtml,
  renderLeaderboardModalHtml,
  renderSupplyModalHtml,
  renderBoosterEmptyModalHtml,
  renderPuzzleModalHtml,
  renderPlayLimitModalHtml,
  renderConfirmExitModalHtml
} from './metaModalRenderer.js';
import { drawBrickPuzzleBoard } from '../wx/wxBrickPuzzle.js';
import {
  TutorialGuideOverlay,
  resolveLevelTutorialStep
} from './tutorialGuide.js';

export class GameController {
  constructor() {
    this.save = this._loadSave();
    this.state = null;
    this.selected = null; // { slotIdx, pickIdx }
    this.hintMove = null; // { srcIdx, pickIdx, dstIdx }
    this.isAnimating = false;
    this.collectingUids = new Set(); // Per-rope lock ONLY for ropes currently blooming & disappearing
    this.pendingCleanupRender = false;
    this.toastTimer = null;
    this.achBannerTimer = null;
    this.drag = null;
    this.activePointerId = null;
    this.slotDomMap = new Map(); // slot.uid -> DOM references & memo keys
    this._flowerSize = 50;
    this.comboCount = 0;
    this.lastCollectAt = 0;
    this.lastWinBaseReward = 0;
    this.winTripleClaimed = false;
    this.lastPuzzleGain = null;
    this.activeMetaView = null;
    this.leaderboardTab = 'national';
    this.tutorialStepIndex = 0;
    this.tutorialForce = false;
    this.lastMove = null;
    this.activeScreen = 'home';

    this._bindDom();
    this._mountUiIcons();
    this.tutorialOverlay = new TutorialGuideOverlay(this.el.shell, this.el.slotsStage, {
      onDismiss: (key) => {
        if (key && key !== 'hint') {
          this.save.meta.seenTutorials[key] = true;
          this._persistSave();
        }
        this.tutorialForce = false;
      }
    });
    this._bindEvents();
    this._applyTheme(this.save.theme);
    audioEngine.setMuted(this.save.muted);
    this._updateSoundIcon();

    this.loadLevel(this.save.currentLevel, { stayOnHome: true });
    this.enterHome({ silent: true });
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
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaults;
      const parsed = JSON.parse(raw);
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
      achBanner: document.getElementById('achBanner'),
      achBannerIco: document.getElementById('achBannerIco'),
      achBannerTitle: document.getElementById('achBannerTitle'),
      achBannerDesc: document.getElementById('achBannerDesc'),

      // Screens & Home Lobby elements
      homeScreen: document.getElementById('homeScreen'),
      gameScreen: document.getElementById('gameScreen'),
      homeStreak: document.getElementById('homeStreak'),
      homeCoins: document.getElementById('homeCoins'),
      homeAvatarIcon: document.getElementById('homeAvatarIcon'),
      homeSceneTitle: document.getElementById('homeSceneTitle'),
      homeProgressMeta: document.getElementById('homeProgressMeta'),
      homeHeroShelf: document.getElementById('homeHeroShelf'),
      homeStartLabel: document.getElementById('homeStartLabel'),
      homeStartSub: document.getElementById('homeStartSub'),
      btnStartGame: document.getElementById('btnStartGame'),
      btnHomeLevels: document.getElementById('btnHomeLevels'),
      btnHomeSupply: document.getElementById('btnHomeSupply'),
      btnHomeTheme: document.getElementById('btnHomeTheme'),
      btnHomeSound: document.getElementById('btnHomeSound'),
      btnHomeSettings: document.getElementById('btnHomeSettings'),
      btnHomeProfile: document.getElementById('btnHomeProfile'),
      dotHomeLevels: document.getElementById('dotHomeLevels'),
      btnBackHome: document.getElementById('btnBackHome'),
      btnWinHome: document.getElementById('btnWinHome'),

      // Upper Collector Mini-Pot Shelf
      collectorMiniPots: document.getElementById('collectorMiniPots'),
      collectorProgressFill: document.getElementById('collectorProgressFill'),

      // Settings & Profile Modals
      modalSettings: document.getElementById('modalSettings'),
      btnCloseSettings: document.getElementById('btnCloseSettings'),
      btnSettingSound: document.getElementById('btnSettingSound'),
      btnSettingVibe: document.getElementById('btnSettingVibe'),
      btnSettingHelp: document.getElementById('btnSettingHelp'),
      btnSettingSkin: document.getElementById('btnSettingSkin'),

      modalProfile: document.getElementById('modalProfile'),
      btnCloseProfile: document.getElementById('btnCloseProfile'),
      profilePreviewAvatar: document.getElementById('profilePreviewAvatar'),
      profileNameInput: document.getElementById('profileNameInput'),
      avatarGrid: document.getElementById('avatarGrid'),
      btnSaveProfile: document.getElementById('btnSaveProfile'),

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
      btnSupply: document.getElementById('btnSupply'),
      btnTheme: document.getElementById('btnTheme'),
      btnSound: document.getElementById('btnSound'),
      btnHelp: document.getElementById('btnHelp'),

      btnCheckin: document.getElementById('btnCheckin'),
      btnTasks: document.getElementById('btnTasks'),
      btnCollection: document.getElementById('btnCollection'),
      btnAchievements: document.getElementById('btnAchievements'),
      btnLeaderboard: document.getElementById('btnLeaderboard'),

      dotLevels: document.getElementById('dotLevels'),
      dotCheckin: document.getElementById('dotCheckin'),
      dotTasks: document.getElementById('dotTasks'),
      dotCollection: document.getElementById('dotCollection'),
      dotAchievements: document.getElementById('dotAchievements'),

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
      btnWinTripleAd: document.getElementById('btnWinTripleAd'),
      btnWinShare: document.getElementById('btnWinShare'),
      btnWinReplay: document.getElementById('btnWinReplay'),
      btnNextLevel: document.getElementById('btnNextLevel'),

      modalStuck: document.getElementById('modalStuck'),
      stuckSubtitle: document.getElementById('stuckSubtitle'),
      btnCloseStuckDock: document.getElementById('btnCloseStuckDock'),
      btnStuckAdExtra: document.getElementById('btnStuckAdExtra'),
      btnStuckExtra: document.getElementById('btnStuckExtra'),
      btnStuckUndo: document.getElementById('btnStuckUndo'),
      btnStuckShuffle: document.getElementById('btnStuckShuffle'),
      btnStuckRestart: document.getElementById('btnStuckRestart'),

      modalLevels: document.getElementById('modalLevels'),
      milestoneStrip: document.getElementById('milestoneStrip'),
      levelsGrid: document.getElementById('levelsGrid'),
      btnCloseLevels: document.getElementById('btnCloseLevels'),
      btnJumpEndless: document.getElementById('btnJumpEndless'),

      modalTheme: document.getElementById('modalTheme'),
      themeList: document.getElementById('themeList'),
      btnCloseTheme: document.getElementById('btnCloseTheme'),

      modalHelp: document.getElementById('modalHelp'),
      btnCloseHelp: document.getElementById('btnCloseHelp'),
      btnCloseHelpOk: document.getElementById('btnCloseHelpOk'),
      btnReplayTutorial: document.getElementById('btnReplayTutorial'),

      modalMeta: document.getElementById('modalMeta'),
      metaModalContent: document.getElementById('metaModalContent'),

      modalSimAd: document.getElementById('modalSimAd'),
      simAdTimer: document.getElementById('simAdTimer'),
      simAdTitle: document.getElementById('simAdTitle'),
      simAdReward: document.getElementById('simAdReward'),
      simAdFill: document.getElementById('simAdFill'),
      btnSimAdSkip: document.getElementById('btnSimAdSkip'),
      btnSimAdClaim: document.getElementById('btnSimAdClaim')
    };
  }

  _bindEvents() {
    // Delegated pointerdown on stage — never re-bound on render!
    this.el.slotsStage.addEventListener('pointerdown', (e) => {
      const colEl = e.target.closest('.slot-col');
      if (!colEl || colEl.dataset.collecting === '1' || colEl.classList.contains('is-collecting')) return;
      const sIdx = Number(colEl.dataset.slotIdx);
      if (Number.isNaN(sIdx)) return;
      this._onSlotPointerDown(e, sIdx);
    });

    this.el.btnUndo.addEventListener('click', () => this.handleUndo());
    this.el.btnHint.addEventListener('click', () => this.handleHint());
    this.el.btnShuffle.addEventListener('click', () => this.handleShuffle());
    this.el.btnExtraRope.addEventListener('click', () => this.handleExtraRope());
    if (this.el.btnRestart) {
      this.el.btnRestart.addEventListener('click', () => this.handleRestart());
    }

    const toggleSound = () => {
      this.save.muted = !this.save.muted;
      audioEngine.setMuted(this.save.muted);
      if (!this.save.muted) audioEngine.playUiTap();
      this._updateSoundIcon();
      this._persistSave();
      this.showToast(this.save.muted ? '已静音' : '已开启花园原声');
    };
    this.el.btnSound.addEventListener('click', toggleSound);
    this.el.btnHomeSound.addEventListener('click', toggleSound);

    // Home <-> Game Navigation
    this.el.btnStartGame.addEventListener('click', () => {
      audioEngine.playUiTap();
      this.enterGame();
    });
    this.el.btnBackHome.addEventListener('click', () => {
      if (this._isDraggingActive() || this.isAnimating) return;
      audioEngine.playUiTap();
      this.openMetaModal('confirmExit');
    });
    this.el.btnWinHome.addEventListener('click', () => {
      audioEngine.playUiTap();
      this._hideModals();
      this.enterHome();
    });
    this.el.btnHomeLevels.addEventListener('click', () => {
      audioEngine.playUiTap();
      this.openPuzzleGallery({ fromWin: false });
    });
    this.el.btnHomeSupply.addEventListener('click', () => {
      audioEngine.playUiTap();
      this.openMetaModal('supply');
    });
    this.el.btnHomeTheme.addEventListener('click', () => {
      audioEngine.playUiTap();
      this.openThemeModal();
    });
    const showcaseCard = document.querySelector('.home-showcase-card');
    if (showcaseCard) {
      showcaseCard.addEventListener('click', () => {
        audioEngine.playUiTap();
        this.openThemeModal();
      });
    }

    // Settings Modal (Screenshot 4)
    if (this.el.btnHomeSettings) {
      this.el.btnHomeSettings.addEventListener('click', () => {
        audioEngine.playUiTap();
        this.openSettingsModal();
      });
    }
    if (this.el.btnCloseSettings) {
      this.el.btnCloseSettings.addEventListener('click', () => {
        audioEngine.playUiTap();
        this._hideModals();
      });
    }
    if (this.el.btnSettingSound) {
      this.el.btnSettingSound.addEventListener('click', () => {
        toggleSound();
        this._syncSettingsToggles();
      });
    }
    if (this.el.btnSettingVibe) {
      this.el.btnSettingVibe.addEventListener('click', () => {
        this.save.vibeOff = !this.save.vibeOff;
        this._persistSave();
        audioEngine.playUiTap();
        this._syncSettingsToggles();
        this.showToast(this.save.vibeOff ? '已关闭震动反馈' : '已开启震动反馈');
      });
    }
    if (this.el.btnSettingHelp) {
      this.el.btnSettingHelp.addEventListener('click', () => {
        audioEngine.playUiTap();
        this._hideModals();
        this.el.modalHelp.classList.remove('hidden');
      });
    }
    if (this.el.btnSettingSkin) {
      this.el.btnSettingSkin.addEventListener('click', () => {
        audioEngine.playUiTap();
        this.openThemeModal();
      });
    }

    // Profile & Avatar Picker Modal (Screenshot 6)
    if (this.el.btnHomeProfile) {
      this.el.btnHomeProfile.addEventListener('click', () => {
        audioEngine.playUiTap();
        this.openProfileModal();
      });
    }
    if (this.el.btnCloseProfile) {
      this.el.btnCloseProfile.addEventListener('click', () => {
        audioEngine.playUiTap();
        this._hideModals();
      });
    }
    if (this.el.btnSaveProfile) {
      this.el.btnSaveProfile.addEventListener('click', () => {
        audioEngine.playUiTap();
        const nameVal = (this.el.profileNameInput.value || '').trim();
        if (nameVal) this.save.meta.playerName = nameVal.slice(0, 14);
        if (this._draftAvatar) this.save.meta.playerAvatar = this._draftAvatar;
        this._persistSave();
        this._renderHomeLobby();
        this._hideModals();
        this.showToast('个人资料已保存');
      });
    }

    // Level Select modal removed; btnLevels is a static level badge now!
    if (this.el.btnCloseLevels) {
      this.el.btnCloseLevels.addEventListener('click', () => {
        audioEngine.playUiTap();
        this._hideModals();
      });
    }

    this.el.btnSupply.addEventListener('click', () => {
      audioEngine.playUiTap();
      this.openMetaModal('supply');
    });
    this.el.btnCheckin.addEventListener('click', () => {
      audioEngine.playUiTap();
      this.openMetaModal('checkin');
    });
    this.el.btnTasks.addEventListener('click', () => {
      audioEngine.playUiTap();
      this.openMetaModal('tasks');
    });
    this.el.btnCollection.addEventListener('click', () => {
      audioEngine.playUiTap();
      this.openMetaModal('collection');
    });
    this.el.btnAchievements.addEventListener('click', () => {
      audioEngine.playUiTap();
      this.openMetaModal('achievements');
    });
    this.el.btnLeaderboard.addEventListener('click', () => {
      audioEngine.playUiTap();
      this.openMetaModal('leaderboard');
    });

    this.el.achBanner.addEventListener('click', () => {
      this.el.achBanner.classList.remove('show');
      this.openMetaModal('achievements');
    });

    // Delegated click handler inside generic meta modal
    this.el.metaModalContent.addEventListener('click', (e) => this._onMetaModalClick(e));

    this.el.btnTheme.addEventListener('click', () => this.openThemeModal());
    this.el.btnCloseTheme.addEventListener('click', () => this._hideModals());

    this.el.btnHelp.addEventListener('click', () => {
      if (this._isDraggingActive()) return;
      this._hideModals();
      this.el.modalHelp.classList.remove('hidden');
    });
    this.el.btnCloseHelp.addEventListener('click', () => this._hideModals());
    this.el.btnCloseHelpOk.addEventListener('click', () => this._hideModals());
    this.el.btnReplayTutorial.addEventListener('click', () => {
      this._hideModals();
      this._replayCurrentTutorial();
    });

    // Victory Modal Actions
    this.el.btnWinTripleAd.addEventListener('click', () => this._handleWinTripleAd());
    this.el.btnWinShare.addEventListener('click', () => this._handleShareReward());
    this.el.btnWinReplay.addEventListener('click', () => {
      this._hideModals();
      this.loadLevel(this.state.levelNumber);
    });
    this.el.btnNextLevel.addEventListener('click', () => {
      audioEngine.playChest();
      this._hideModals();
      this.openPuzzleGallery({ fromWin: true, puzzleGain: this.lastPuzzleGain });
    });

    // Stuck Bottom Dock Actions
    if (this.el.btnCloseStuckDock) {
      this.el.btnCloseStuckDock.addEventListener('click', () => {
        audioEngine.playUiTap();
        this.el.modalStuck.classList.add('hidden');
      });
    }
    this.el.btnStuckAdExtra.addEventListener('click', () => this._handleStuckAdExtra());
    const btnStuckDiamondExtra = document.getElementById('btnStuckDiamondExtra');
    if (btnStuckDiamondExtra) {
      btnStuckDiamondExtra.addEventListener('click', () => {
        const extraCost = BOOSTER_PRICES.extraRope || 5;
        if (this.save.coins < extraCost) {
          audioEngine.playInvalid();
          this.showToast(`💎 钻石不足 ${extraCost} 个，可左侧分享好友免费加空位！`);
          return;
        }
        this.save.coins -= extraCost;
        recordBoosterUsed(this.save);
        this._persistSave();
        this._hideModals();
        this._updateHud();
        this._executeExtraRopeFree();
      });
    }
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
      this.openMetaModal('boosterEmpty', { boosterKey: 'shuffle' });
    });
    if (this.el.btnStuckRestart) {
      this.el.btnStuckRestart.addEventListener('click', () => {
        this._hideModals();
        this.handleRestart(true);
      });
    }

    [
      this.el.modalLevels,
      this.el.modalTheme,
      this.el.modalHelp,
      this.el.modalMeta,
      this.el.modalSettings,
      this.el.modalProfile
    ]
      .filter(Boolean)
      .forEach((overlay) => {
        overlay.addEventListener('click', (e) => {
          if (e.target === overlay) this._hideModals();
        });
      });

    window.addEventListener('pointermove', (e) => this._onPointerMove(e));
    window.addEventListener('pointerup', (e) => this._onPointerUp(e));
    window.addEventListener('pointercancel', (e) => this._onPointerCancel(e));
    window.addEventListener('blur', () => this._abortActivePointer());
    window.addEventListener('resize', () => {
      if (this.state && !this.isAnimating) {
        const activeGuide = this.tutorialOverlay.getActiveGuide();
        this.render();
        if (activeGuide) {
          requestAnimationFrame(() =>
            this.tutorialOverlay.show(activeGuide, {
              flowerSize: this._flowerSize,
              state: this.state
            })
          );
        }
      }
    });
  }

  _registerSimAdPresenter() {
    wxAdapter.setSimulatedAdPresenter(({ title, rewardLabel }) => {
      return new Promise((resolve) => {
        this.el.simAdTitle.textContent = title || '精彩花园福利视频';
        this.el.simAdReward.textContent = rewardLabel || '观看完成即可领取奖励';
        this.el.btnSimAdClaim.disabled = true;
        this.el.btnSimAdClaim.textContent = '等待倒计时...';
        this.el.simAdFill.style.width = '0%';
        this.el.modalSimAd.classList.remove('hidden');

        let elapsed = 0;
        const totalMs = 3000;
        const interval = setInterval(() => {
          elapsed += 100;
          const pct = Math.min(100, (elapsed / totalMs) * 100);
          const left = Math.max(0, Math.ceil((totalMs - elapsed) / 1000));
          this.el.simAdFill.style.width = `${pct}%`;
          if (elapsed >= totalMs) {
            clearInterval(interval);
            this.el.simAdTimer.textContent = '✅ 奖励已达成';
            this.el.btnSimAdClaim.disabled = false;
            this.el.btnSimAdClaim.textContent = `🎁 ${rewardLabel || '立即领奖'}`;
          } else {
            this.el.simAdTimer.textContent = `${left}s 后可领奖`;
          }
        }, 100);

        const cleanup = (completed) => {
          clearInterval(interval);
          this.el.btnSimAdSkip.onclick = null;
          this.el.btnSimAdClaim.onclick = null;
          this.el.modalSimAd.classList.add('hidden');
          resolve({ completed, simulated: true });
        };

        this.el.btnSimAdSkip.onclick = () => cleanup(false);
        this.el.btnSimAdClaim.onclick = () => cleanup(true);
      });
    });
  }

  _isDraggingActive() {
    return Boolean(this.drag && this.drag.active);
  }

  _mountUiIcons() {
    document.querySelectorAll('[data-ui-icon]').forEach((el) => {
      const key = el.dataset.uiIcon;
      if (UI_ICONS[key]) {
        el.innerHTML = UI_ICONS[key];
      }
    });
  }

  enterHome({ silent = false } = {}) {
    this.activeScreen = 'home';
    this.el.shell.setAttribute('data-screen', 'home');
    this.el.homeScreen.classList.remove('hidden');
    this.el.gameScreen.classList.add('hidden');
    this.tutorialOverlay.hide();
    this._cleanupDrag();
    this.selected = null;
    this._renderHomeLobby();
    this._updateRedDots();
    if (!silent) {
      this._persistSave();
    }
  }

  enterGame(levelNumber = null) {
    const targetLv = levelNumber !== null ? levelNumber : this.save.currentLevel || 1;
    const needConsume =
      !this.state ||
      this.state.levelNumber !== targetLv ||
      this.state.status === 'won';

    if (needConsume) {
      const playRes = consumeDailyPlay(this.save);
      if (!playRes.ok) {
        audioEngine.playInvalid();
        this.openMetaModal('playLimit', { pendingLevel: targetLv });
        return;
      }
      this._persistSave();
    }

    this.activeScreen = 'game';
    this.el.shell.setAttribute('data-screen', 'game');
    this.el.homeScreen.classList.add('hidden');
    this.el.gameScreen.classList.remove('hidden');

    if (needConsume) {
      this.loadLevel(targetLv);
    } else {
      this.render();
      requestAnimationFrame(() => this._maybeShowTutorialGuide());
    }
  }

  _renderHomeLobby() {
    const theme = this.save.theme;
    const lv = this.save.currentLevel || 1;
    const cfg = getLevelConfig(lv);
    const mech = MECHANIC_LABELS[cfg.mechanic] || MECHANIC_LABELS.basic;
    const colCounts = (this.save.meta && this.save.meta.collectionCounts) || {};
    const unlockedSpecies = Object.values(colCounts).filter((n) => n > 0).length;

    const themeObj = THEMES[theme] || THEMES[DEFAULT_THEME];
    const clearedCnt = Math.max((this.save.clearedLevels || []).length, (this.save.maxLevelReached || 1) - 1);
    const puzzleGallery = getPuzzleGalleryState(this.save);
    const curPuzzle = puzzleGallery.puzzles[puzzleGallery.activeIndex];
    const skinTitleEl = document.getElementById('homeSkinTitle');
    if (skinTitleEl) skinTitleEl.textContent = themeObj.name;
    if (this.el.homeStreak) this.el.homeStreak.textContent = String(this.save.streak || 0);
    if (this.el.homeCoins) this.el.homeCoins.textContent = String(this.save.coins || 0);
    if (this.el.homeAvatarIcon) {
      this.el.homeAvatarIcon.textContent =
        (this.save.meta && this.save.meta.playerAvatar && this.save.meta.playerAvatar !== '🌸'
          ? this.save.meta.playerAvatar
          : '💎');
    }
    if (this.el.homeSceneTitle) {
      this.el.homeSceneTitle.textContent = `🧩 ${curPuzzle.title} · ${curPuzzle.collectedCount}/9`;
    }
    if (this.el.homeProgressMeta) {
      this.el.homeProgressMeta.textContent = `👑 ${getLevelRankTitle(clearedCnt)} · ${themeObj.collectTag}`;
    }
    if (this.el.homeStartLabel) {
      const remPlays = getRemainingDailyPlays(this.save);
      this.el.homeStartLabel.textContent = `第 ${lv} 关 (${remPlays}/${DAILY_PLAY_LIMIT}次)`;
    }
    if (this.el.homeStartSub) {
      this.el.homeStartSub.textContent = `${cfg.title} · ${mech.label}`;
    }

    const playCharms = {
      jewel: ['red', 'mint'],
      candy: ['red', 'pink'],
      garden: ['red', 'yellow'],
      toy: ['red', 'yellow'],
      veggie: ['red', 'orange'],
      fruit: ['red', 'yellow']
    };
    const [chL, chR] = playCharms[themeObj.id] || ['red', 'mint'];
    const charmLeftEl = document.getElementById('playCharmLeft');
    const charmRightEl = document.getElementById('playCharmRight');
    if (charmLeftEl) charmLeftEl.innerHTML = renderItemSvg(chL, { theme, size: 20 });
    if (charmRightEl) charmRightEl.innerHTML = renderItemSvg(chR, { theme, size: 19 });

    // Live decorative miniature shelf showcasing 3 blooming hanging pots in current theme
    if (this.el.homeHeroShelf) {
      const showcase = [
        { color: 'red', flowers: ['red', 'red', 'yellow'], dur: '4.6s', delay: '-0.8s' },
        { color: 'yellow', flowers: ['yellow', 'yellow', 'blue'], dur: '5.3s', delay: '-2.1s' },
        { color: 'blue', flowers: ['blue', 'blue', 'pink'], dur: '4.9s', delay: '-3.4s' }
      ];
      this.el.homeHeroShelf.innerHTML = showcase
        .map(
          (col) => `
          <div class="mini-col">
            <div class="mini-pot">${renderPotSvg(col.color, { matchCount: 4, theme })}</div>
            <div class="mini-rope-wrap" style="--sway-dur:${col.dur}; --sway-delay:${col.delay};">
              <div class="mini-cord" style="background:${COLORS[col.color].primary}66"></div>
              <div class="mini-flowers">
                ${col.flowers.map((c) => `<span class="mini-fl">${renderItemSvg(c, { theme, size: 30 })}</span>`).join('')}
              </div>
            </div>
          </div>
        `
        )
        .join('');
    }
  }

  _updateSoundIcon() {
    const svg = this.save.muted ? UI_ICONS.soundOff : UI_ICONS.soundOn;
    const gameSlot = this.el.btnSound && this.el.btnSound.querySelector('.ico-slot');
    const homeSlot = this.el.btnHomeSound && this.el.btnHomeSound.querySelector('.ico-slot');
    if (gameSlot) gameSlot.innerHTML = svg;
    if (homeSlot) homeSlot.innerHTML = svg;
  }

  _applyTheme(themeId) {
    const valid = THEMES[themeId] ? themeId : DEFAULT_THEME;
    this.save.theme = valid;
    audioEngine.setTheme(valid);
    this.el.shell.setAttribute('data-theme', valid);
    this._persistSave();
    if (this.el.homeHeroShelf) {
      this._renderHomeLobby();
    }
  }

  _hideModals() {
    this.el.modalWin.classList.add('hidden');
    this.el.modalStuck.classList.add('hidden');
    if (this.el.modalLevels) this.el.modalLevels.classList.add('hidden');
    this.el.modalTheme.classList.add('hidden');
    this.el.modalHelp.classList.add('hidden');
    this.el.modalMeta.classList.add('hidden');
    this.el.modalMeta.classList.remove('puzzle-centered');
    if (this.el.modalSettings) this.el.modalSettings.classList.add('hidden');
    if (this.el.modalProfile) this.el.modalProfile.classList.add('hidden');
    this.activeMetaView = null;
  }

  _syncSettingsToggles() {
    if (this.el.btnSettingSound) {
      this.el.btnSettingSound.classList.toggle('active', !this.save.muted);
      const slot = this.el.btnSettingSound.querySelector('.ico-slot');
      if (slot) slot.innerHTML = this.save.muted ? UI_ICONS.soundOff : UI_ICONS.soundOn;
    }
    if (this.el.btnSettingVibe) {
      this.el.btnSettingVibe.classList.toggle('active', !this.save.vibeOff);
    }
  }

  openSettingsModal() {
    this._hideModals();
    this._syncSettingsToggles();
    if (this.el.modalSettings) this.el.modalSettings.classList.remove('hidden');
  }

  openProfileModal() {
    this._hideModals();
    const avatars = ['🐸', '🐦', '🐧', '🐑', '🐘', '🐱', '🦊', '🐻', '🦥', '🐥', '🐮', '🦌'];
    const current =
      this.save.meta && this.save.meta.playerAvatar && avatars.includes(this.save.meta.playerAvatar)
        ? this.save.meta.playerAvatar
        : '🐸';
    this._draftAvatar = current;
    if (this.el.profilePreviewAvatar) this.el.profilePreviewAvatar.textContent = current;
    if (this.el.profileNameInput) {
      this.el.profileNameInput.value = (this.save.meta && this.save.meta.playerName) || '花艺新星';
    }
    if (this.el.avatarGrid) {
      this.el.avatarGrid.innerHTML = avatars
        .map(
          (emo) => `
          <button type="button" class="avatar-choice-btn ${emo === current ? 'selected' : ''}" data-avatar="${emo}">
            <span>${emo}</span>
            ${emo === current ? '<em class="avatar-check">✓</em>' : ''}
          </button>
        `
        )
        .join('');
      this.el.avatarGrid.querySelectorAll('.avatar-choice-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          audioEngine.playUiTap();
          this._draftAvatar = btn.dataset.avatar;
          if (this.el.profilePreviewAvatar) {
            this.el.profilePreviewAvatar.textContent = this._draftAvatar;
          }
          this.el.avatarGrid.querySelectorAll('.avatar-choice-btn').forEach((b) => {
            const sel = b.dataset.avatar === this._draftAvatar;
            b.classList.toggle('selected', sel);
            const oldChk = b.querySelector('.avatar-check');
            if (oldChk) oldChk.remove();
            if (sel) {
              const chk = document.createElement('em');
              chk.className = 'avatar-check';
              chk.textContent = '✓';
              b.appendChild(chk);
            }
          });
        });
      });
    }
    if (this.el.modalProfile) this.el.modalProfile.classList.remove('hidden');
  }

  showToast(msg, duration = 2200) {
    this.el.toast.textContent = msg;
    this.el.toast.classList.add('show');
    clearTimeout(this.toastTimer);
    const halfDur = Math.max(650, Math.round(duration * 0.5));
    this.toastTimer = setTimeout(() => {
      this.el.toast.classList.remove('show');
    }, halfDur);
  }

  _notifyNewAchievements(list) {
    if (!list || list.length === 0) return;
    const first = list[0];
    this.el.achBannerIco.textContent = first.icon;
    this.el.achBannerTitle.textContent = `成就解锁：${first.title}`;
    this.el.achBannerDesc.textContent = `点击前往成就馆领取 +${first.rewardCoins} 🪙`;
    this.el.achBanner.classList.add('show');
    audioEngine.playClaim();
    wxAdapter.vibrate('medium');
    clearTimeout(this.achBannerTimer);
    this.achBannerTimer = setTimeout(() => {
      this.el.achBanner.classList.remove('show');
    }, 3600);
  }

  _flyCoinsToHud(originEl = null, count = 7) {
    const shellRect = this.el.shell.getBoundingClientRect();
    const targetCoinEl =
      this.activeScreen === 'home' && this.el.btnHomeSupply
        ? this.el.btnHomeSupply
        : this.el.btnSupply;
    const coinRect = targetCoinEl.getBoundingClientRect();
    const toX = coinRect.left + coinRect.width / 2 - shellRect.left;
    const toY = coinRect.top + coinRect.height / 2 - shellRect.top;

    let fromX = shellRect.width / 2;
    let fromY = shellRect.height * 0.45;
    if (originEl) {
      const r = originEl.getBoundingClientRect();
      fromX = r.left + r.width / 2 - shellRect.left;
      fromY = r.top + r.height / 2 - shellRect.top;
    }

    audioEngine.playCoin();
    spawnCoinFly(this.el.fxLayer, fromX, fromY, toX, toY, count);
  }

  loadLevel(levelNumber, { forceTutorial = false, stayOnHome = false } = {}) {
    const cfg = getLevelConfig(levelNumber);
    this.state = createGameState(cfg);
    this.selected = null;
    this.hintMove = null;
    this.isAnimating = false;
    this.collectingUids.clear();
    this.pendingCleanupRender = false;
    this.comboCount = 0;
    this.lastCollectAt = 0;
    this.tutorialStepIndex = 0;
    this.tutorialForce = forceTutorial;
    this.lastMove = null;
    this.tutorialOverlay.hide();
    this._cleanupDrag();
    this._hideModals();

    // Fresh stage for a newly loaded level
    this.slotDomMap.clear();
    this.el.slotsStage.innerHTML = '';

    this.save.currentLevel = this.state.levelNumber;
    if (this.state.levelNumber > this.save.maxLevelReached) {
      this.save.maxLevelReached = this.state.levelNumber;
    }
    this._persistSave();

    this.render();
    this._renderHomeLobby();
    if (!stayOnHome && this.activeScreen === 'game') {
      requestAnimationFrame(() => this._maybeShowTutorialGuide());
    }
  }

  _maybeShowTutorialGuide() {
    if (this.activeScreen !== 'game' || !this.state || this.isAnimating || this.state.status !== 'playing') return;
    const step = resolveLevelTutorialStep(
      this.state,
      this.tutorialStepIndex,
      this.save.meta.seenTutorials || {},
      { force: this.tutorialForce }
    );
    if (step) {
      this.tutorialOverlay.show(step, {
        flowerSize: this._flowerSize,
        state: this.state
      });
    } else {
      this.tutorialOverlay.hide();
    }
  }

  _replayCurrentTutorial() {
    if (!this.state || this.state.status !== 'playing') return;
    this.tutorialStepIndex = 0;
    this.tutorialForce = true;
    const step = resolveLevelTutorialStep(this.state, 0, {}, { force: true });
    if (step) {
      this.tutorialOverlay.show(step, {
        flowerSize: this._flowerSize,
        state: this.state
      });
      return;
    }
    // On any other level, demonstrate the next optimal move with the animated finger
    const hint = getHintMove(this.state, { maxNodes: 4000, avoidReverseOf: this.lastMove });
    if (hint.found && hint.move) {
      this.tutorialOverlay.show(
        {
          key: 'hint',
          isHint: true,
          ...hint.move,
          text: '按手指方向拖动这朵花（会连带下方花朵）到目标位置！'
        },
        { flowerSize: this._flowerSize, state: this.state }
      );
    } else if (hint.deadlocked) {
      this._openStuckModal(true);
    }
  }

  // ==================== INCREMENTAL DOM RECONCILIATION ====================

  _playOneShotClass(el, className, fallbackMs = 650) {
    if (!el) return;
    el.classList.remove(className);
    void el.offsetWidth;
    el.classList.add(className);
    let done = false;
    const cleanup = () => {
      if (done) return;
      done = true;
      el.classList.remove(className);
      el.removeEventListener('animationend', onEnd);
    };
    const onEnd = (ev) => {
      if (ev.target === el) cleanup();
    };
    el.addEventListener('animationend', onEnd);
    setTimeout(cleanup, fallbackMs);
  }

  _createSlotDom(slot, sIdx, capacity) {
    const colEl = document.createElement('div');
    colEl.className = 'slot-col';
    colEl.dataset.slotUid = slot.uid;
    colEl.dataset.slotIdx = String(sIdx);

    const potHeadEl = document.createElement('div');
    potHeadEl.className = 'pot-head';

    // Organic staggered slow breeze sway assigned ONCE per slot UID so it never jumps on re-render!
    const swayDur = (4.4 + ((sIdx * 1.37) % 1.9)).toFixed(2);
    const swayDelay = (-((sIdx * 1.13) % 4.5)).toFixed(2);

    const swayWrapEl = document.createElement('div');
    swayWrapEl.className = 'rope-sway-wrap';
    swayWrapEl.style.setProperty('--sway-dur', `${swayDur}s`);
    swayWrapEl.style.setProperty('--sway-delay', `${swayDelay}s`);

    const hookEl = document.createElement('div');
    hookEl.className = 'rope-hook';

    const cordEl = document.createElement('div');
    cordEl.className = 'rope-cord';

    const guidesEl = document.createElement('div');
    guidesEl.className = 'rope-slot-guides';
    guidesEl.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < capacity; i++) {
      const cell = document.createElement('div');
      cell.className = 'slot-guide-cell';
      const dot = document.createElement('span');
      dot.className = 'slot-guide-dot';
      cell.appendChild(dot);
      guidesEl.appendChild(cell);
    }

    const dropIndEl = document.createElement('div');
    dropIndEl.className = 'drop-indicator';
    dropIndEl.textContent = '✓';

    const hintTagEl = document.createElement('span');
    hintTagEl.className = 'hint-tag';
    hintTagEl.style.display = 'none';

    const ropeSlotsEl = document.createElement('div');
    ropeSlotsEl.className = 'rope-slots';

    const knotEl = document.createElement('div');
    knotEl.className = 'rope-knot';

    const capEl = document.createElement('span');
    capEl.className = 'rope-cap';

    swayWrapEl.append(hookEl, cordEl, guidesEl, dropIndEl, hintTagEl, ropeSlotsEl, knotEl, capEl);
    colEl.append(potHeadEl, swayWrapEl);

    const entry = {
      uid: slot.uid,
      colEl,
      potHeadEl,
      swayWrapEl,
      guidesEl,
      dropIndEl,
      hintTagEl,
      ropeSlotsEl,
      capEl,
      boxEl: null,
      potKey: null,
      ropeColorKey: null,
      boxKey: null,
      itemNodes: new Map()
    };
    this.slotDomMap.set(slot.uid, entry);
    return entry;
  }

  _applyRopeColor(entry, slot) {
    const colorKey = slot.potColor
      ? slot.potColor
      : slot.isExtra
        ? '__extra__'
        : '__neutral__';
    if (entry.ropeColorKey === colorKey) return;
    entry.ropeColorKey = colorKey;

    const style = entry.colEl.style;
    if (slot.potColor && COLORS[slot.potColor]) {
      const c = COLORS[slot.potColor];
      style.setProperty('--slot-rope-light', c.potRim);
      style.setProperty('--slot-rope-main', c.potBody);
      style.setProperty('--slot-rope-dark', c.dark);
      style.setProperty('--slot-rope-accent', c.primary);
    } else {
      // Remove inline overrides so CSS pale-white pearl defaults apply!
      style.removeProperty('--slot-rope-light');
      style.removeProperty('--slot-rope-main');
      style.removeProperty('--slot-rope-dark');
      style.removeProperty('--slot-rope-accent');
    }
  }

  _updateRedDots() {
    const b = getNotificationBadges(this.save);
    this.el.dotCheckin.classList.toggle('hidden', !b.checkin);
    this.el.dotTasks.classList.toggle('hidden', b.tasks === 0);
    this.el.dotCollection.classList.toggle('hidden', b.collection === 0);
    this.el.dotAchievements.classList.toggle('hidden', b.achievements === 0);
    this.el.dotLevels.classList.toggle('hidden', b.milestones === 0);
    if (this.el.dotHomeLevels) {
      this.el.dotHomeLevels.classList.toggle('hidden', b.milestones === 0);
    }
  }

  _updateHud() {
    if (!this.state) return;
    const s = this.state;

    this.el.hudLevel.textContent = `第 ${s.levelNumber} 关`;
    const mech = MECHANIC_LABELS[s.mechanic] || MECHANIC_LABELS.basic;
    this.el.hudMechanic.textContent = mech.label;
    this.el.hudMechanic.style.color = mech.color;
    this.el.hudMechanic.style.background = `${mech.color}16`;
    this.el.hudStreak.textContent = String(this.save.streak);
    this.el.hudCoins.textContent = String(this.save.coins);
    if (this.el.homeCoins) this.el.homeCoins.textContent = String(this.save.coins);
    if (this.el.homeStreak) this.el.homeStreak.textContent = String(this.save.streak);
    this.el.hudCollected.textContent = `${s.collectedPots.length}/${s.totalPots}`;
    this._renderCollectorShelf(s);
    this.el.hudMoves.textContent = String(s.moves);
    this.el.tipText.textContent = s.tip || '';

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

    this._updateRedDots();
  }

  /**
   * Render Screenshot-2-style Upper Mini-Pot Collector Shelf (gray silhouette pots -> bright colored collected pots)
   */
  _renderCollectorShelf(s) {
    if (!this.el.collectorMiniPots) return;
    const total = Math.max(1, s.totalPots);
    const doneCount = s.collectedPots.length;
    const pct = Math.min(100, Math.round((doneCount / total) * 100));
    if (this.el.collectorProgressFill) {
      this.el.collectorProgressFill.style.width = `${pct}%`;
    }

    const theme = this.save.theme;
    const key = `${total}|${s.collectedPots.join(',')}|${theme}`;
    if (this._collectorShelfKey === key) return;
    this._collectorShelfKey = key;

    const slotsHtml = [];
    for (let i = 0; i < total; i++) {
      if (i < doneCount) {
        const col = s.collectedPots[i];
        slotsHtml.push(
          `<span class="mini-collector-pot collected">${renderPotSvg(col, { matchCount: 5, theme })}</span>`
        );
      } else {
        slotsHtml.push(`
          <span class="mini-collector-pot silhouette" aria-hidden="true">
            <svg viewBox="0 0 32 32" width="22" height="22">
              <path d="M6 11 H26 L23.5 27 Q23 29 21 29 H11 Q9 29 8.5 27 Z" fill="#C4CDD4"/>
              <rect x="4" y="7" width="24" height="5" rx="2.5" fill="#D4DCE2"/>
            </svg>
          </span>
        `);
      }
    }
    this.el.collectorMiniPots.innerHTML = slotsHtml.join('');
  }

  _updateBoostersUi() {
    if (!this.state) return;
    const s = this.state;
    const busy = this.isAnimating || this.collectingUids.size > 0;
    this.el.btnUndo.disabled = s.history.length === 0 || busy;
    this.el.btnShuffle.disabled = busy || s.status === 'won';
    this.el.btnRestart.disabled = busy;
    this.el.btnExtraRope.disabled =
      s.extraRopesUsed >= MAX_EXTRA_ROPES || s.status === 'won' || busy;

    this._renderBoosterBadge(this.el.badgeHint, 'hint');
    this._renderBoosterBadge(this.el.badgeShuffle, 'shuffle');
    this._renderBoosterBadge(this.el.badgeExtraRope, 'extraRope');
  }

  render(animMeta = {}) {
    if (!this.state) return;
    const s = this.state;
    const theme = this.save.theme;

    // 1. HUD & Boosters
    this._updateHud();
    this._updateBoostersUi();

    // 2. Stage Sizing (exact 5-slot rope length, adaptive to both column count & viewport height!)
    const slotCount = s.slots.length;
    const baseFlowerSize = slotCount >= 7 ? 42 : slotCount >= 6 ? 46 : 50;
    const stageH = this.el.slotsStage.clientHeight || 430;
    const maxByHeight = Math.floor((stageH - 144 - (s.capacity - 1) * 5) / s.capacity);
    const flowerSize = Math.max(36, Math.min(baseFlowerSize, maxByHeight));
    const stageGap = slotCount >= 6 ? 3 : slotCount === 5 ? 6 : 10;
    const compactPot = slotCount >= 6 || flowerSize <= 44;
    this._flowerSize = flowerSize;
    this.el.slotsStage.style.setProperty('--flower-size', `${flowerSize}px`);
    this.el.slotsStage.style.setProperty('--stage-gap', `${stageGap}px`);
    this.el.slotsStage.style.setProperty('--rope-capacity', String(s.capacity));

    const validTargets = this.selected
      ? new Set(getValidTargets(s, this.selected.slotIdx, this.selected.pickIdx))
      : new Set();

    const landedIds = new Set(animMeta.landedIds || []);
    const revealedIds = new Set((animMeta.revealed || []).map((r) => r.itemId));
    const slidInUids = new Set((animMeta.slidIn || []).map((x) => x.slotUid));
    const leftAddedUid = animMeta.leftAddedUid || null;
    const activeUids = new Set(s.slots.map((slot) => slot.uid));

    // Remove DOM columns that are no longer in state.slots (EXCEPT ropes currently animating collection!)
    for (const [uid, entry] of this.slotDomMap.entries()) {
      if (!activeUids.has(uid) && !this.collectingUids.has(uid)) {
        entry.colEl.remove();
        this.slotDomMap.delete(uid);
      }
    }

    // Reconcile each slot column in place (preserving CSS breeze sway & avoiding SVG flicker)
    s.slots.forEach((slot, sIdx) => {
      let entry = this.slotDomMap.get(slot.uid);
      if (!entry) {
        entry = this._createSlotDom(slot, sIdx, s.capacity);
      }

      const isBoxed = Boolean(slot.boxLock);
      const isValidTarget = validTargets.has(sIdx);
      const hasSelectionHere = this.selected && this.selected.slotIdx === sIdx;
      const isHintSrc = this.hintMove && this.hintMove.srcIdx === sIdx;
      const isHintDst = this.hintMove && this.hintMove.dstIdx === sIdx;

      entry.colEl.dataset.slotIdx = String(sIdx);
      entry.colEl.classList.remove('is-collecting');
      entry.colEl.classList.toggle('has-pot', slot.potColor !== null);
      entry.colEl.classList.toggle('extra-rope', Boolean(slot.isExtra));
      entry.colEl.classList.toggle('boxed', isBoxed);
      entry.colEl.classList.toggle('valid-target', isValidTarget);
      entry.colEl.classList.toggle('has-selection', Boolean(hasSelectionHere));
      entry.colEl.classList.toggle('hint-src', Boolean(isHintSrc));
      entry.colEl.classList.toggle('hint-dst', Boolean(isHintDst));

      // Rope color synced to top flower pot (or pale white for empty pot)
      this._applyRopeColor(entry, slot);

      // Pot head (colored pot OR pale-white empty pot)
      let topMatchCount = 0;
      if (slot.potColor && !isBoxed) {
        for (const it of slot.items) {
          if (!it.mystery && it.color === slot.potColor) topMatchCount++;
          else break;
        }
      }
      entry.potHeadEl.classList.remove('pot-absorbing', 'pot-bloom-away');
      entry.potHeadEl.classList.toggle('compact', compactPot);
      entry.potHeadEl.classList.toggle('matching-glow', topMatchCount >= 3);

      const potKey = `${slot.potColor ?? 'null'}|${topMatchCount >= 3 ? 1 : 0}|${slot.isExtra ? 1 : 0}|${theme}`;
      if (entry.potKey !== potKey) {
        entry.potKey = potKey;
        if (slot.potColor !== null) {
          entry.potHeadEl.innerHTML = renderPotSvg(slot.potColor, {
            matchCount: topMatchCount,
            theme
          });
        } else {
          entry.potHeadEl.innerHTML = renderEmptyPotSvg({
            theme,
            isExtra: slot.isExtra
          });
        }
      }

      // Hint tag
      if (isHintSrc) {
        entry.hintTagEl.textContent = '拖这里';
        entry.hintTagEl.style.display = '';
      } else if (isHintDst) {
        entry.hintTagEl.textContent = '放这里';
        entry.hintTagEl.style.display = '';
      } else {
        entry.hintTagEl.style.display = 'none';
      }

      // Reconcile flowers on this rope by item.id
      let lastMysteryIdx = -1;
      for (let i = 0; i < slot.items.length; i++) {
        if (slot.items[i].mystery) lastMysteryIdx = i;
      }

      const activeItemIds = new Set(slot.items.map((it) => it.id));
      for (const [id, rec] of entry.itemNodes.entries()) {
        if (!activeItemIds.has(id)) {
          rec.nodeEl.remove();
          entry.itemNodes.delete(id);
        }
      }

      slot.items.forEach((item, fIdx) => {
        const pickable = !isBoxed && fIdx > lastMysteryIdx;
        const isSel = Boolean(hasSelectionHere && fIdx >= this.selected.pickIdx);
        const isHintPick = Boolean(isHintSrc && fIdx >= this.hintMove.pickIdx);
        const renderKey = `${item.color}|${item.mystery ? 1 : 0}|${theme}|${flowerSize}`;

        let rec = entry.itemNodes.get(item.id);
        if (!rec) {
          const nodeEl = document.createElement('div');
          nodeEl.className = 'flower-node';
          nodeEl.dataset.itemId = item.id;
          nodeEl.innerHTML = renderItemSvg(item.color, {
            mystery: item.mystery,
            theme,
            size: flowerSize
          });
          rec = { nodeEl, renderKey };
          entry.itemNodes.set(item.id, rec);
        } else if (rec.renderKey !== renderKey) {
          rec.renderKey = renderKey;
          rec.nodeEl.innerHTML = renderItemSvg(item.color, {
            mystery: item.mystery,
            theme,
            size: flowerSize
          });
        }

        const nodeEl = rec.nodeEl;
        nodeEl.dataset.slotIdx = String(sIdx);
        nodeEl.dataset.flowerIdx = String(fIdx);
        nodeEl.classList.toggle('unpickable', !pickable);
        nodeEl.classList.toggle('selected', isSel);
        nodeEl.classList.toggle('hint-pick', isHintPick);
        if (!this._isDraggingActive()) {
          nodeEl.classList.remove('dragging-hidden');
        }

        if (entry.ropeSlotsEl.children[fIdx] !== nodeEl) {
          entry.ropeSlotsEl.insertBefore(nodeEl, entry.ropeSlotsEl.children[fIdx] || null);
        }

        if (landedIds.has(item.id)) {
          this._playOneShotClass(nodeEl, 'just-landed', 400);
        }
        if (revealedIds.has(item.id)) {
          this._playOneShotClass(nodeEl, 'just-revealed', 620);
        }
      });

      // Wooden box cover reconciliation
      const boxKey = isBoxed ? `${slot.boxLock.color}|${theme}` : 'none';
      if (entry.boxKey !== boxKey) {
        entry.boxKey = boxKey;
        if (entry.boxEl) {
          entry.boxEl.remove();
          entry.boxEl = null;
        }
        if (isBoxed) {
          const needColor = COLORS[slot.boxLock.color] || COLORS.red;
          const themeObj = THEMES[theme] || THEMES.garden;
          const colorChar = needColor.name.charAt(0);
          const boxEl = document.createElement('div');
          boxEl.className = 'wooden-box-cover';
          boxEl.dataset.slotIdx = String(sIdx);
          boxEl.title = `集齐1个${colorChar}色${themeObj.containerLabel}解锁木柜`;
          boxEl.innerHTML = `
            <span class="box-lock-top">🔒</span>
            ${renderBoxTargetBadgeSvg(slot.boxLock.color, theme)}
            <span class="box-caption">集齐${colorChar}色<br/>${themeObj.containerLabel}解锁</span>
          `;
          entry.swayWrapEl.insertBefore(boxEl, entry.capEl);
          entry.boxEl = boxEl;
        }
      } else if (entry.boxEl) {
        entry.boxEl.dataset.slotIdx = String(sIdx);
      }

      entry.capEl.textContent = `${slot.items.length}/${s.capacity}`;

      if (this.collectingUids.size === 0) {
        if (this.el.slotsStage.children[sIdx] !== entry.colEl) {
          this.el.slotsStage.insertBefore(entry.colEl, this.el.slotsStage.children[sIdx] || null);
        }
      } else if (!entry.colEl.parentNode) {
        this.el.slotsStage.appendChild(entry.colEl);
      }
    });

    // Smoothly slide new queued pot(s) in from off-screen right edge into the shelf
    if (slidInUids.size > 0) {
      const stageRect = this.el.slotsStage.getBoundingClientRect();
      let slideOrder = 0;
      for (const slot of s.slots) {
        if (!slidInUids.has(slot.uid)) continue;
        const entry = this.slotDomMap.get(slot.uid);
        if (!entry) continue;
        const after = entry.colEl.getBoundingClientRect();
        const enterDx = Math.max(110, stageRect.right - after.left + 24);
        entry.colEl.animate(
          [
            { transform: `translateX(${enterDx}px)`, opacity: 0.15 },
            { transform: 'translateX(-4px)', opacity: 1, offset: 0.78 },
            { transform: 'translateX(0px)', opacity: 1 }
          ],
          {
            duration: 560,
            delay: slideOrder * 70,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)'
          }
        );
        slideOrder += 1;
      }
    }

    // Smoothly slide newly added extra pale-white empty pot in from the far left
    if (leftAddedUid) {
      const entry = this.slotDomMap.get(leftAddedUid);
      if (entry) {
        entry.colEl.animate(
          [
            { transform: 'translateX(-72px) scale(0.88)', opacity: 0 },
            { transform: 'translateX(0px) scale(1)', opacity: 1 }
          ],
          { duration: 440, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
        );
      }
    }

    // Smooth FLIP glide so remaining columns smoothly re-center / shift together
    if (animMeta.flipFrom && animMeta.flipFrom.size > 0) {
      for (const slot of s.slots) {
        if (slidInUids.has(slot.uid) || slot.uid === leftAddedUid) continue;
        const before = animMeta.flipFrom.get(slot.uid);
        const entry = this.slotDomMap.get(slot.uid);
        if (!before || !entry) continue;
        const after = entry.colEl.getBoundingClientRect();
        const dx = before.left - after.left;
        if (Math.abs(dx) > 1.5) {
          entry.colEl.animate(
            [
              { transform: `translateX(${dx}px)` },
              { transform: 'translateX(0px)' }
            ],
            { duration: 500, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
          );
        }
      }
    }
  }

  _renderBoosterBadge(badgeEl, key) {
    const count = this.save.inventory[key] || 0;
    if (count > 0) {
      badgeEl.textContent = String(count);
      badgeEl.classList.remove('coin-buy');
    } else {
      badgeEl.textContent = '📤免费';
      badgeEl.classList.add('coin-buy');
    }
  }

  // ==================== SINGLE-POINTER LOCKED DRAG + TAP ====================

  _onSlotPointerDown(e, slotIdx) {
    if (this.isAnimating || this.state.status === 'won') return;
    if (this.activePointerId !== null || this.drag !== null) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    const slot = this.state.slots[slotIdx];
    if (!slot) return;

    this.activePointerId = e.pointerId;

    const flowerEl = e.target.closest('.flower-node');
    const clickedFlowerIdx = flowerEl ? Number(flowerEl.dataset.flowerIdx) : null;

    const pickIdx =
      clickedFlowerIdx !== null
        ? clickedFlowerIdx
        : slot.items.length > 0
          ? slot.items.length - 1
          : -1;

    const seg = pickIdx >= 0 ? getMovableSegment(slot, pickIdx) : { movable: false };

    // Immediate tactile press scale-up on the tapped flower + everything below it!
    const pressedNodes = [];
    if (seg.movable) {
      const colEl = this.el.slotsStage.querySelector(
        `.slot-col:not(.is-collecting)[data-slot-idx="${slotIdx}"]`
      );
      if (colEl) {
        colEl.querySelectorAll('.flower-node').forEach((node) => {
          if (Number(node.dataset.flowerIdx) >= pickIdx) {
            node.classList.add('pressing');
            pressedNodes.push(node);
          }
        });
      }
    }

    this.drag = {
      pointerId: e.pointerId,
      srcIdx: slotIdx,
      srcUid: slot.uid,
      pickIdx,
      clickedFlowerIdx,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      canDrag: seg.movable && this.selected === null,
      active: false,
      seg,
      pressedNodes,
      hiddenNodes: [],
      ghostEl: null,
      hoverIdx: null
    };
  }

  _onPointerMove(e) {
    if (this.activePointerId === null || e.pointerId !== this.activePointerId) return;
    if (!this.drag || !this.drag.canDrag) return;

    const dx = e.clientX - this.drag.startX;
    const dy = e.clientY - this.drag.startY;

    if (!this.drag.active) {
      if (Math.hypot(dx, dy) < 7) return;
      this.drag.active = true;
      this.tutorialOverlay.setDimmed(true);
      if (this.hintMove) {
        this.hintMove = null;
        this._clearHintVisuals();
      }
      audioEngine.playSelect();
      wxAdapter.vibrate('light');

      const colEl = this.el.slotsStage.querySelector(`[data-slot-idx="${this.drag.srcIdx}"]`);
      if (colEl) {
        colEl.querySelectorAll('.flower-node').forEach((node) => {
          if (Number(node.dataset.flowerIdx) >= this.drag.pickIdx) {
            node.classList.add('dragging-hidden');
            this.drag.hiddenNodes.push(node);
          }
        });
      }

      const ghost = document.createElement('div');
      ghost.className = 'drag-ghost';
      ghost.innerHTML = this.drag.seg.items
        .map((it) => renderItemSvg(it.color, { theme: this.save.theme, size: this._flowerSize }))
        .join('');
      document.body.appendChild(ghost);
      this.drag.ghostEl = ghost;
    }

    if (this.drag.ghostEl) {
      const vx = e.clientX - this.drag.lastX;
      this.drag.lastX = e.clientX;
      const tilt = Math.max(-14, Math.min(14, vx * 0.75));
      this.drag.ghostEl.style.left = `${e.clientX}px`;
      this.drag.ghostEl.style.top = `${e.clientY}px`;
      this.drag.ghostEl.style.setProperty('--drag-tilt', `${tilt.toFixed(1)}deg`);
    }

    const liveSrcIdx = this.state.slots.findIndex((s) => s.uid === this.drag.srcUid);
    if (liveSrcIdx !== -1) this.drag.srcIdx = liveSrcIdx;

    const hoveredIdx = this._findSlotAtPoint(e.clientX, e.clientY);
    if (hoveredIdx !== this.drag.hoverIdx) {
      this._clearDragHover();
      this.drag.hoverIdx = hoveredIdx;
      if (hoveredIdx !== null && hoveredIdx !== this.drag.srcIdx) {
        const colEl = this.el.slotsStage.querySelector(
          `.slot-col:not(.is-collecting)[data-slot-idx="${hoveredIdx}"]`
        );
        if (colEl) {
          const check = canMove(this.state, this.drag.srcIdx, this.drag.pickIdx, hoveredIdx);
          const ind = colEl.querySelector('.drop-indicator');
          if (check.valid) {
            if (check.willCollect) {
              colEl.classList.add('drag-hover-valid', 'drag-hover-collect');
              if (ind) ind.textContent = '✨满!';
            } else {
              colEl.classList.add('drag-hover-valid');
              if (ind) ind.textContent = '✓';
            }
          } else {
            colEl.classList.add('drag-hover-invalid');
            if (ind) ind.textContent = '✕';
          }
        }
      }
    }
  }

  _onPointerUp(e) {
    if (this.activePointerId === null || e.pointerId !== this.activePointerId) return;
    this.activePointerId = null;

    if (!this.drag) return;
    const d = this.drag;
    this.drag = null;

    if (d.active) {
      const liveSrcIdx = this.state.slots.findIndex((s) => s.uid === d.srcUid);
      const effectiveSrcIdx = liveSrcIdx !== -1 ? liveSrcIdx : d.srcIdx;
      const targetIdx = this._findSlotAtPoint(e.clientX, e.clientY);
      this._cleanupGhost(d);
      this._clearDragHover();

      if (targetIdx !== null && targetIdx !== effectiveSrcIdx) {
        const check = canMove(this.state, effectiveSrcIdx, d.pickIdx, targetIdx);
        if (check.valid) {
          this._restoreHiddenNodes(d);
          this._executeMoveWithAnimation(effectiveSrcIdx, d.pickIdx, targetIdx, { skipFlight: true });
          this._flushDeferredCleanupRender();
          return;
        } else {
          this._restoreHiddenNodes(d);
          this.tutorialOverlay.setDimmed(false);
          audioEngine.playInvalid();
          wxAdapter.vibrate('light');
          if (check.reason === 'not_enough_space') {
            this.showToast('绳子剩余空位不够放下这串元素哦！');
          } else if (check.reason === 'target_locked') {
            this.showToast('📦 该绳被木盒子封住了，先集齐指定容器解锁！');
          } else if (check.reason === 'color_mismatch') {
            this.showToast('🎨 颜色不匹配，请放到同色或浅白空位上！');
          }
          this._flushDeferredCleanupRender();
          return;
        }
      }

      this._restoreHiddenNodes(d);
      this.tutorialOverlay.setDimmed(false);
      this._flushDeferredCleanupRender();
      return;
    }

    this._restoreHiddenNodes(d);
    const tapSrcIdx = this.state.slots.findIndex((s) => s.uid === d.srcUid);
    this._handleSlotTap(tapSrcIdx !== -1 ? tapSrcIdx : d.srcIdx, d.pickIdx);
    this._flushDeferredCleanupRender();
  }

  _onPointerCancel(e) {
    if (this.activePointerId === null || e.pointerId !== this.activePointerId) return;
    this._abortActivePointer();
  }

  _abortActivePointer() {
    this.activePointerId = null;
    this.tutorialOverlay.setDimmed(false);
    if (!this.drag) return;
    const d = this.drag;
    this.drag = null;
    this._cleanupGhost(d);
    this._restoreHiddenNodes(d);
    this._clearDragHover();
  }

  _restoreHiddenNodes(d) {
    if (!d) return;
    if (d.pressedNodes) {
      for (const node of d.pressedNodes) {
        node.classList.remove('pressing');
      }
      d.pressedNodes = [];
    }
    if (d.hiddenNodes) {
      for (const node of d.hiddenNodes) {
        node.classList.remove('dragging-hidden');
      }
      d.hiddenNodes = [];
    }
  }

  _clearHintVisuals() {
    this.el.slotsStage.querySelectorAll('.hint-src, .hint-dst').forEach((el) => {
      el.classList.remove('hint-src', 'hint-dst');
      const tag = el.querySelector('.hint-tag');
      if (tag) tag.style.display = 'none';
    });
    this.el.slotsStage.querySelectorAll('.flower-node.hint-pick').forEach((el) => {
      el.classList.remove('hint-pick');
    });
  }

  _cleanupGhost(d) {
    if (d && d.ghostEl) {
      d.ghostEl.remove();
      d.ghostEl = null;
    }
  }

  _cleanupDrag() {
    this.activePointerId = null;
    if (this.drag) {
      this._cleanupGhost(this.drag);
      this._restoreHiddenNodes(this.drag);
      this.drag = null;
    }
    this._clearDragHover();
  }

  _clearDragHover() {
    this.el.slotsStage
      .querySelectorAll('.drag-hover-valid, .drag-hover-invalid, .drag-hover-collect')
      .forEach((el) =>
        el.classList.remove('drag-hover-valid', 'drag-hover-invalid', 'drag-hover-collect')
      );
  }

  /**
   * Magnetic nearest-rope targeting:
   * Finds the rope column closest horizontally to the dragged flower/pointer,
   * so releasing near any rope smoothly snaps onto it without requiring pixel-perfect hitbox aim!
   */
  _findSlotAtPoint(clientX, clientY) {
    const stageRect = this.el.slotsStage.getBoundingClientRect();
    // Require pointer to stay within generous vertical bounds of the playfield
    if (clientY < stageRect.top - 90 || clientY > stageRect.bottom + 110) {
      return null;
    }

    const cols = this.el.slotsStage.querySelectorAll('.slot-col');
    let bestIdx = null;
    let bestDist = Infinity;

    for (const col of cols) {
      if (col.dataset.collecting === '1' || col.classList.contains('is-collecting')) continue;
      const r = col.getBoundingClientRect();
      const centerX = r.left + r.width / 2;
      const dist = Math.abs(clientX - centerX);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = Number(col.dataset.slotIdx);
      }
    }

    // Generous magnetic capture radius (covers entire gap between ropes)
    return bestDist <= 110 ? bestIdx : null;
  }

  _handleSlotTap(slotIdx, pickIdx) {
    const slot = this.state.slots[slotIdx];
    if (!slot) return;

    if (slot.boxLock) {
      audioEngine.playInvalid();
      const c = COLORS[slot.boxLock.color] || COLORS.red;
      this.showToast(`📦 集齐 1 份「${c.name}」即可撬开木盒子！`);
      return;
    }

    if (this.selected === null) {
      if (pickIdx < 0) {
        return;
      }
      const seg = getMovableSegment(slot, pickIdx);
      if (!seg.movable) {
        audioEngine.playInvalid();
        if (seg.reason === 'mystery_blocked') {
          this.showToast('❓ 灰色问号元素必须成为绳上最后一个才会显色，先移走下方的！');
        }
        return;
      }
      this.selected = { slotIdx, pickIdx };
      audioEngine.playSelect();
      wxAdapter.vibrate('light');
      this.render();
      return;
    }

    if (this.selected.slotIdx === slotIdx) {
      if (
        pickIdx >= 0 &&
        pickIdx !== this.selected.pickIdx &&
        getMovableSegment(slot, pickIdx).movable
      ) {
        this.selected = { slotIdx, pickIdx };
        audioEngine.playSelect();
        this.render();
        return;
      }
      this.selected = null;
      audioEngine.playCancel();
      this.render();
      return;
    }

    const check = canMove(this.state, this.selected.slotIdx, this.selected.pickIdx, slotIdx);
    if (check.valid) {
      const { slotIdx: srcIdx, pickIdx: srcPick } = this.selected;
      this.selected = null;
      this.hintMove = null;
      this._executeMoveWithAnimation(srcIdx, srcPick, slotIdx);
      return;
    }

    if (
      check.reason === 'color_mismatch' &&
      pickIdx >= 0 &&
      getMovableSegment(slot, pickIdx).movable
    ) {
      this.selected = { slotIdx, pickIdx };
      audioEngine.playSelect();
      this.render();
      return;
    }

    audioEngine.playInvalid();
    if (check.reason === 'not_enough_space') {
      this.showToast('绳子空位不够！可以只点更靠下的元素，或先移到最左侧浅白空位。');
    } else {
      this.showToast('🎨 无法放到该位置，请放到同色或浅白空位！');
    }
    this.selected = null;
    this.render();
  }

  _shakeSlot(slotIdx) {
    const colEl = this.el.slotsStage.querySelector(`[data-slot-idx="${slotIdx}"]`);
    if (!colEl) return;
    this._playOneShotClass(colEl, 'shake', 380);
  }

  // ==================== ANIMATED EXECUTION & GATHER-INTO-POT CASCADES ====================

  async _executeMoveWithAnimation(srcIdx, pickIdx, dstIdx, { skipFlight = false } = {}) {
    if (this.isAnimating) return;

    const prevGuide = this.tutorialOverlay.getActiveGuide();
    this.tutorialOverlay.hide();

    const shellRect = this.el.shell.getBoundingClientRect();
    const preSrcSlot = this.state.slots[srcIdx];
    const preDstSlot = this.state.slots[dstIdx];
    const preSrcUid = preSrcSlot.uid;
    const preDstUid = preDstSlot.uid;
    const preDstLen = preDstSlot.items.length;
    const preCollectedCount = this.state.collectedPots.length;

    const srcEntry = this.slotDomMap.get(preSrcUid);
    const dstEntry = this.slotDomMap.get(preDstUid);
    const startNode = srcEntry
      ? srcEntry.ropeSlotsEl.querySelector(`[data-flower-idx="${pickIdx}"]`)
      : null;

    const result = applyMove(this.state, srcIdx, pickIdx, dstIdx);
    if (!result.ok) return;

    this.lastMove = { srcIdx, dstIdx };
    this.isAnimating = true;
    this._updateBoostersUi();

    if (!skipFlight && srcEntry && dstEntry) {
      const startRect = startNode
        ? startNode.getBoundingClientRect()
        : srcEntry.colEl.getBoundingClientRect();
      const dstSlotsRect = dstEntry.ropeSlotsEl.getBoundingClientRect();
      const step = this._flowerSize + 5;
      const fromX = startRect.left + startRect.width / 2 - shellRect.left;
      const fromY = startRect.top + startRect.height / 2 - shellRect.top;
      const toX = dstSlotsRect.left + dstSlotsRect.width / 2 - shellRect.left;
      const toY = dstSlotsRect.top + preDstLen * step + this._flowerSize / 2 - shellRect.top;

      const movedIdSet = new Set(result.moved.items.map((it) => it.id));
      for (const id of movedIdSet) {
        const rec = srcEntry.itemNodes.get(id);
        if (rec) rec.nodeEl.classList.add('dragging-hidden');
      }

      await this._flySegment(result.moved.items, fromX, fromY, toX, toY, 210);
    }

    audioEngine.playPlace(result.moved.items.length);
    wxAdapter.vibrate('light');

    // Record cascade reveal & box stats for meta achievements
    const newAchsFromCascade = recordBoardCascadeStats(this.save, {
      revealedCount: result.revealed.length,
      unlockedBoxesCount: result.unlockedBoxes.length
    });
    if (newAchsFromCascade.length > 0) {
      this._persistSave();
      this._notifyNewAchievements(newAchsFromCascade);
    }

    const landedIds = result.moved.items.map((it) => it.id);

    // 2A. Fast Path: No pot collected -> single smooth in-place DOM reconciliation
    if (result.collected.length === 0) {
      this.render({
        landedIds,
        revealed: result.revealed
      });

      if (result.revealed.length > 0) {
        audioEngine.playReveal();
      }

      this.isAnimating = false;
      this._updateBoostersUi();
      this._advanceTutorialAfterMove(prevGuide);
      this._checkPostMoveStatus();
      return;
    }

    // 2B. Non-Blocking Per-Rope Collection Choreography!
    // Only the collecting rope(s) are locked (`collectingUids`); ALL OTHER ropes stay 100% draggable!
    this._stageVisualMoveBeforeCollection(
      srcEntry,
      dstEntry,
      result.moved.items,
      result.revealed
    );

    // Mark collecting ropes immediately so they stay in DOM while animating and block pointer events on themselves only
    for (const colEvt of result.collected) {
      this.collectingUids.add(colEvt.slotUid);
      const colEntry = this.slotDomMap.get(colEvt.slotUid);
      if (colEntry) {
        colEntry.colEl.dataset.collecting = '1';
        colEntry.colEl.classList.add('is-collecting');
        colEntry.colEl.classList.remove('valid-target', 'has-selection', 'hint-src', 'hint-dst');
      }
    }

    // If unlocking wooden box(es), trigger splinter burst immediately so freed flowers are instantly playable!
    if (result.unlockedBoxes.length > 0) {
      audioEngine.playUnlock();
      wxAdapter.vibrate('medium');
      for (const b of result.unlockedBoxes) {
        this._animateBoxShatter(b);
      }
    }

    // Immediately unlock input for ALL other ropes & reconcile their live indices/items/slid-in pots!
    this.isAnimating = false;
    this.render({
      landedIds,
      revealed: result.revealed,
      slidIn: result.slidIn
    });
    this._updateBoostersUi();

    // Run pot gather-and-bloom animation asynchronously in the background without blocking other ropes
    this._runAsyncCollectionSequence(result, preCollectedCount, prevGuide);
  }

  async _runAsyncCollectionSequence(result, preCollectedCount, prevGuide) {
    const levelSnapshot = this.state.levelNumber;
    await this._sleep(140);
    if (!this.state || this.state.levelNumber !== levelSnapshot) return;

    const unlockedSet = new Set();
    let visualCollectedCount = preCollectedCount;
    const unlockedAchQueue = [];

    for (const colEvt of result.collected) {
      if (!this.state || this.state.levelNumber !== levelSnapshot) return;
      visualCollectedCount += 1;

      // Combo calculation (collections within 12 seconds chain into Combo!)
      const now = Date.now();
      if (this.lastCollectAt > 0 && now - this.lastCollectAt <= 12000) {
        this.comboCount += 1;
      } else {
        this.comboCount = 1;
      }
      this.lastCollectAt = now;

      const comboBonusCoins = this.comboCount >= 2 ? (this.comboCount - 1) * 10 : 0;
      if (comboBonusCoins > 0) {
        this.save.coins += comboBonusCoins;
      }

      const newlyUnlocked = recordPotCollected(this.save, colEvt.color, {
        combo: this.comboCount
      });
      unlockedAchQueue.push(...newlyUnlocked);
      this._persistSave();

      await this._animatePotCollection(colEvt, visualCollectedCount, {
        combo: this.comboCount,
        comboBonusCoins
      });

      if (!this.state || this.state.levelNumber !== levelSnapshot) return;

      const matchingBoxes = result.unlockedBoxes.filter(
        (b) => b.color === colEvt.color && !unlockedSet.has(b.slotUid)
      );
      if (matchingBoxes.length > 0) {
        audioEngine.playUnlock();
        wxAdapter.vibrate('medium');
        await Promise.all(
          matchingBoxes.map((b) => {
            unlockedSet.add(b.slotUid);
            return this._animateBoxShatter(b);
          })
        );
        await this._sleep(120);
      }

      // Release this rope's collecting lock
      this.collectingUids.delete(colEvt.slotUid);
    }

    if (!this.state || this.state.levelNumber !== levelSnapshot) return;

    if (unlockedAchQueue.length > 0) {
      this._notifyNewAchievements(unlockedAchQueue);
    }

    if (result.unlockedBoxes.length > 0) {
      this.showToast('木盒子已碎裂解锁，露出整串新花');
    } else if (result.slidIn.length > 0) {
      this.showToast('花盆已收走，右侧滑入新花盆');
    }

    // If user is mid-drag on another rope right now, defer layout FLIP re-centering until pointerup!
    if (this._isDraggingActive()) {
      this.pendingCleanupRender = true;
    } else {
      this._finishCollectionLayoutReconcile();
    }

    if (this.collectingUids.size === 0) {
      this._updateBoostersUi();
      this._advanceTutorialAfterMove(prevGuide);
      this._checkPostMoveStatus();
    }
  }

  _finishCollectionLayoutReconcile() {
    this.pendingCleanupRender = false;
    const flipFrom = new Map();
    for (const [uid, entry] of this.slotDomMap.entries()) {
      if (!this.collectingUids.has(uid)) {
        flipFrom.set(uid, entry.colEl.getBoundingClientRect());
      }
    }
    this.render({ flipFrom });
  }

  _flushDeferredCleanupRender() {
    if (this.pendingCleanupRender && !this._isDraggingActive()) {
      this._finishCollectionLayoutReconcile();
    }
  }

  _advanceTutorialAfterMove(prevGuide) {
    if (!prevGuide || prevGuide.isHint) return;
    if (
      this.state.status === 'playing' &&
      prevGuide.totalSteps > 1 &&
      prevGuide.stepIndex + 1 < prevGuide.totalSteps
    ) {
      this.tutorialStepIndex = prevGuide.stepIndex + 1;
      requestAnimationFrame(() => this._maybeShowTutorialGuide());
      return;
    }
    if (prevGuide.key) {
      this.save.meta.seenTutorials[prevGuide.key] = true;
      this._persistSave();
    }
    this.tutorialForce = false;
  }

  _stageVisualMoveBeforeCollection(srcEntry, dstEntry, movedItems, revealedList) {
    const theme = this.save.theme;
    const flowerSize = this._flowerSize;

    for (const entry of this.slotDomMap.values()) {
      entry.colEl.classList.remove('valid-target', 'has-selection', 'hint-src', 'hint-dst');
      entry.hintTagEl.style.display = 'none';
      for (const rec of entry.itemNodes.values()) {
        rec.nodeEl.classList.remove('selected', 'hint-pick');
      }
    }

    if (srcEntry && dstEntry) {
      for (const it of movedItems) {
        let rec = srcEntry.itemNodes.get(it.id);
        if (rec) {
          srcEntry.itemNodes.delete(it.id);
          rec.nodeEl.classList.remove('dragging-hidden');
        } else {
          const nodeEl = document.createElement('div');
          nodeEl.className = 'flower-node';
          nodeEl.dataset.itemId = it.id;
          nodeEl.innerHTML = renderItemSvg(it.color, {
            mystery: false,
            theme,
            size: flowerSize
          });
          rec = { nodeEl, renderKey: `${it.color}|0|${theme}|${flowerSize}` };
        }
        dstEntry.itemNodes.set(it.id, rec);
        dstEntry.ropeSlotsEl.appendChild(rec.nodeEl);
        this._playOneShotClass(rec.nodeEl, 'just-landed', 360);
      }

      srcEntry.capEl.textContent = `${srcEntry.ropeSlotsEl.children.length}/${this.state.capacity}`;
      dstEntry.capEl.textContent = `${dstEntry.ropeSlotsEl.children.length}/${this.state.capacity}`;
    }

    if (revealedList && revealedList.length > 0) {
      let played = false;
      for (const rev of revealedList) {
        const entry = this.slotDomMap.get(rev.slotUid);
        if (!entry) continue;
        const rec = entry.itemNodes.get(rev.itemId);
        if (!rec) continue;
        rec.renderKey = `${rev.color}|0|${theme}|${flowerSize}`;
        rec.nodeEl.innerHTML = renderItemSvg(rev.color, {
          mystery: false,
          theme,
          size: flowerSize
        });
        this._playOneShotClass(rec.nodeEl, 'just-revealed', 580);
        if (!played) {
          audioEngine.playReveal();
          played = true;
        }
      }
    }
  }

  async _animatePotCollection(colEvt, visualCollectedCount, { combo = 1, comboBonusCoins = 0 } = {}) {
    const entry = this.slotDomMap.get(colEvt.slotUid);
    const shellRect = this.el.shell.getBoundingClientRect();

    if (!entry) {
      audioEngine.playBloom(combo);
      this.el.hudCollected.textContent = `${visualCollectedCount}/${this.state.totalPots}`;
      await this._sleep(360);
      return;
    }

    entry.colEl.classList.add('is-collecting');

    const potRect = entry.potHeadEl.getBoundingClientRect();
    const potCenterX = potRect.left + potRect.width / 2;
    const potCenterY = potRect.top + potRect.height * 0.56;
    const potShellX = potCenterX - shellRect.left;
    const potShellY = potCenterY - shellRect.top;

    const flowerNodes = Array.from(entry.ropeSlotsEl.querySelectorAll('.flower-node')).reverse();
    const animations = [];

    const absorbTimer = setTimeout(() => {
      entry.potHeadEl.classList.add('pot-absorbing');
    }, 150);

    flowerNodes.forEach((nodeEl, order) => {
      const nRect = nodeEl.getBoundingClientRect();
      const nodeCenterX = nRect.left + nRect.width / 2;
      const nodeCenterY = nRect.top + nRect.height / 2;
      const dx = potCenterX - nodeCenterX;
      const dy = potCenterY - nodeCenterY;
      const swirl = (order % 2 === 0 ? 1 : -1) * (18 + order * 6);
      const delay = order * 85;
      const duration = 420;

      // Rising marimba pop synchronized with each flower entering the pot!
      setTimeout(() => {
        audioEngine.playGatherTick(order);
        spawnGatherSparkles(
          this.el.fxLayer,
          nodeCenterX - shellRect.left,
          nodeCenterY - shellRect.top,
          colEvt.color,
          4
        );
      }, delay + 35);

      setTimeout(() => {
        spawnGatherSparkles(this.el.fxLayer, potShellX, potShellY, colEvt.color, 5);
      }, delay + duration - 70);

      const anim = nodeEl.animate(
        [
          { transform: 'translate(0px, 0px) scale(1) rotate(0deg)', opacity: 1 },
          {
            transform: `translate(${dx * 0.15}px, ${Math.min(10, dy * 0.08)}px) scale(1.18) rotate(${swirl * 0.4}deg)`,
            opacity: 1,
            offset: 0.22
          },
          {
            transform: `translate(${dx * 0.72}px, ${dy * 0.68}px) scale(0.86) rotate(${swirl}deg)`,
            opacity: 0.95,
            offset: 0.72
          },
          {
            transform: `translate(${dx}px, ${dy}px) scale(0.24) rotate(${swirl * 1.4}deg)`,
            opacity: 0
          }
        ],
        {
          duration,
          delay,
          easing: 'cubic-bezier(0.32, 0, 0.22, 1)',
          fill: 'forwards'
        }
      );
      animations.push(anim.finished.catch(() => {}));
    });

    await Promise.all(animations);
    clearTimeout(absorbTimer);

    // Phase 2: Pot full bloom burst & graceful lift-away!
    audioEngine.playBloom(combo);
    wxAdapter.vibrate('medium');

    entry.potHeadEl.classList.remove('pot-absorbing');
    entry.potHeadEl.classList.add('pot-bloom-away');

    const c = COLORS[colEvt.color] || COLORS.red;
    const themeObj = THEMES[this.save.theme] || THEMES.garden;
    this.el.hudCollected.textContent = `${visualCollectedCount}/${this.state.totalPots}`;
    spawnBloomRing(this.el.fxLayer, potShellX, potShellY, colEvt.color);
    spawnBloomBurst(this.el.fxLayer, potShellX, potShellY, colEvt.color, 26);
    spawnCollectFloatBadge(
      this.el.fxLayer,
      potShellX,
      potShellY - 12,
      `${themeObj.collectEmoji} ${themeObj.itemLabel}收齐！`,
      colEvt.color
    );

    if (combo >= 2) {
      spawnComboBanner(this.el.fxLayer, potShellX, potShellY - 46, combo, comboBonusCoins);
      if (comboBonusCoins > 0) {
        this._flyCoinsToHud(entry.potHeadEl, 5);
        this.el.hudCoins.textContent = String(this.save.coins);
      }
    }

    await this._sleep(540);
  }

  async _animateBoxShatter(boxEvt) {
    const entry = this.slotDomMap.get(boxEvt.slotUid);
    if (!entry || !entry.boxEl) return;

    const shellRect = this.el.shell.getBoundingClientRect();
    const bRect = entry.boxEl.getBoundingClientRect();
    spawnWoodSplinters(
      this.el.fxLayer,
      bRect.left + bRect.width / 2 - shellRect.left,
      bRect.top + bRect.height / 2 - shellRect.top,
      24
    );

    entry.boxEl.classList.add('box-shattering');
    await this._sleep(360);
    if (entry.boxEl) {
      entry.boxEl.remove();
      entry.boxEl = null;
      entry.boxKey = 'none';
    }
    entry.colEl.classList.remove('boxed');
  }

  _openStuckModal(isLoop = false) {
    const canAddExtra = this.state.extraRopesUsed < MAX_EXTRA_ROPES;
    this.el.btnStuckAdExtra.disabled = !canAddExtra;
    this.el.btnStuckExtra.disabled = !canAddExtra;
    const badgeEl = document.getElementById('stuckAlertBadge');
    if (badgeEl) {
      badgeEl.textContent = isLoop ? '⚠️ 已陷入死循环 · 无法过关' : '⚠️ 无可移动！当前已卡关';
    }
    if (this.el.stuckSubtitle) {
      this.el.stuckSubtitle.textContent = isLoop
        ? '上方盘面已陷入死循环，请检查后使用下方救援'
        : '上方盘面已无可行操作，可检查后点下方救援';
    }
    this.el.modalStuck.classList.remove('hidden');
  }

  _checkPostMoveStatus() {
    if (this.state.status === 'won') {
      this._handleLevelWon();
    } else if (this.state.status === 'stuck') {
      setTimeout(() => this._openStuckModal(false), 280);
    } else if (isDeadlockedLoop(this.state)) {
      setTimeout(() => this._openStuckModal(true), 320);
    }
  }

  _flySegment(items, fromX, fromY, toX, toY, duration = 210) {
    return new Promise((resolve) => {
      const wrapper = document.createElement('div');
      wrapper.className = 'flying-flower';
      wrapper.style.left = `${fromX}px`;
      wrapper.style.top = `${fromY}px`;
      wrapper.innerHTML = items
        .map((it) => renderItemSvg(it.color, { theme: this.save.theme, size: this._flowerSize }))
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
    this.lastPuzzleGain = grantNextPuzzlePiece(this.save);
    this._persistSave();

    wxAdapter.syncCloudScore({
      cleared: Math.max(this.save.clearedLevels.length, (this.save.maxLevelReached || 1) - 1),
      streak: this.save.meta.stats.bestStreak,
      pots: this.save.meta.stats.totalPots
    });

    audioEngine.playWin();
    wxAdapter.vibrate('heavy');
    spawnVictoryConfetti(this.el.fxLayer);
    if (newAchs.length > 0) {
      this._notifyNewAchievements(newAchs);
    }

    const pGain = this.lastPuzzleGain;
    this.showToast(
      `🎉 过关！奖励 +${reward} 💎${pGain && pGain.granted ? ' · 自动放入积木碎片！' : ''}`,
      2600
    );

    // Automatically enter the Brick Jigsaw Puzzle collection screen after receiving rewards!
    setTimeout(() => {
      this._updateHud();
      this.openPuzzleGallery({
        fromWin: true,
        puzzleGain: this.lastPuzzleGain,
        winReward: reward
      });
    }, 480);
  }

  async _handleWinTripleAd() {
    if (this.winTripleClaimed) return;
    const extra = this.lastWinBaseReward * 2;
    const themeObj = THEMES[this.save.theme] || THEMES[DEFAULT_THEME];
    const res = await wxAdapter.shareForReward('winTriple', {
      title: `💎 我刚通关《${themeObj.name}》第 ${this.state.levelNumber} 关（🔥${this.save.streak}连胜），快来挑战我！`,
      rewardLabel: `额外领取 +${extra} 💎`
    });
    if (!res.completed) return;
    this.winTripleClaimed = true;
    this.save.coins += extra;
    recordShareCompleted(this.save);
    this._persistSave();

    this.el.winReward.textContent = `+${this.lastWinBaseReward * 3} 💎 (3x!)`;
    this.el.btnWinTripleAd.disabled = true;
    this.el.btnWinTripleAd.textContent = '✅ 已领取 3 倍钻石！';
    this._flyCoinsToHud(this.el.btnWinTripleAd, 10);
    this._updateHud();
    this.showToast(`🎉 分享成功！额外获得 +${extra} 💎 钻石！`);
  }

  async _handleStuckAdExtra() {
    if (this.state.extraRopesUsed >= MAX_EXTRA_ROPES) {
      this.showToast('本关已达到最大加空盆上限');
      return;
    }
    const res = await wxAdapter.shareForReward('extraRope', {
      title: '🌸 这关差点卡住了，帮我点一下免费加一只浅白空盆破局！',
      rewardLabel: '立刻破局并保住连胜 🔥'
    });
    if (!res.completed) return;
    recordShareCompleted(this.save);
    this._persistSave();
    this._hideModals();
    this._executeExtraRopeFree();
  }

  async _handleShareReward() {
    const shareRes = await wxAdapter.shareToFriend({
      title: `🌸 我已在《花盆挂绳整理》连胜 ${this.save.streak} 关，快来挑战我！`
    });
    if (!shareRes.shared) return;

    const already = this.save.meta.daily.dailyShares || 0;
    recordShareCompleted(this.save);
    if (already < 3) {
      this.save.coins += 30;
      this._flyCoinsToHud(null, 6);
      this.showToast('📤 分享成功！奖励 +30 🪙（已复制邀请文案）');
    } else {
      this.showToast('📤 已分享给好友！（今日分享金币已领满）');
    }
    this._persistSave();
    this._updateHud();
    if (this.activeMetaView) this._renderCurrentMetaView();
  }

  // ==================== BOOSTERS (WITH AD FALLBACK WHEN EMPTY) ====================

  _tryUseBooster(key, executeFn) {
    if ((this.save.inventory[key] || 0) > 0) {
      this.save.inventory[key] -= 1;
      recordBoosterUsed(this.save);
      this._persistSave();
      executeFn();
      return;
    }
    // Inventory is 0 -> show choice modal: Watch Ad Free OR Buy with Coins!
    this.openMetaModal('boosterEmpty', { boosterKey: key });
  }

  handleUndo() {
    if (this.isAnimating || this._isDraggingActive()) return;
    const res = applyUndo(this.state);
    if (!res.ok) {
      this.showToast('当前已经是第一步啦');
      return;
    }
    this.selected = null;
    this.hintMove = null;
    this.lastMove = null;
    this.tutorialOverlay.hide();
    audioEngine.playCancel();
    this.render();
  }

  handleHint() {
    if (this.isAnimating || this._isDraggingActive() || this.state.status === 'won') return;
    // Check solvability BEFORE charging a Hint or showing an ad so deadlocked loops never waste hints!
    const hint = getHintMove(this.state, { maxNodes: 6000, avoidReverseOf: this.lastMove });
    if (!hint.found || !hint.move || hint.deadlocked) {
      this.showToast('⚠️ 当前局面已陷入死循环，建议「↩ 撤销」或「➕ 加浅白空盆」破局！', 2800);
      this._openStuckModal(true);
      return;
    }
    this._tryUseBooster('hint', () => this._showHintOverlay(hint));
  }

  _executeHintFree() {
    const hint = getHintMove(this.state, { maxNodes: 6000, avoidReverseOf: this.lastMove });
    if (!hint.found || !hint.move || hint.deadlocked) {
      this.showToast('⚠️ 当前局面已陷入死循环，建议「↩ 撤销」或「➕ 加浅白空盆」破局！', 2800);
      this._openStuckModal(true);
      return;
    }
    this._showHintOverlay(hint);
  }

  _showHintOverlay(hint) {
    this.selected = null;
    this.hintMove = hint.move;
    audioEngine.playBooster();
    this.render();
    requestAnimationFrame(() => {
      this.tutorialOverlay.show(
        {
          key: 'hint',
          isHint: true,
          srcIdx: hint.move.srcIdx,
          pickIdx: hint.move.pickIdx,
          dstIdx: hint.move.dstIdx,
          text: `跟着手指拖动这朵花到目标位置${hint.optimal ? `（约 ${hint.remainingSteps} 步过关）` : ''}`
        },
        { flowerSize: this._flowerSize, state: this.state }
      );
    });
  }

  handleShuffle() {
    if (this.isAnimating || this._isDraggingActive() || this.state.status === 'won') return;
    this._tryUseBooster('shuffle', () => this._executeShuffleFree());
  }

  _executeShuffleFree() {
    const res = applyShuffle(this.state);
    if (!res.ok) {
      this.showToast('当前可重排花朵太少，试试其他道具吧');
      return;
    }
    this.selected = null;
    this.hintMove = null;
    this.lastMove = null;
    this.tutorialOverlay.hide();
    audioEngine.playBooster();
    this.render();
    this.showToast('🔀 已重新打散花朵排布！');
  }

  handleExtraRope() {
    if (this.isAnimating || this._isDraggingActive() || this.state.status === 'won') return;
    if (this.state.extraRopesUsed >= MAX_EXTRA_ROPES) {
      this.showToast('本关最多添加 2 只额外浅白空盆');
      return;
    }
    this._tryUseBooster('extraRope', () => this._executeExtraRopeFree());
  }

  _executeExtraRopeFree() {
    this.tutorialOverlay.hide();
    const flipFrom = new Map();
    for (const [uid, entry] of this.slotDomMap.entries()) {
      flipFrom.set(uid, entry.colEl.getBoundingClientRect());
    }

    const res = applyExtraRope(this.state);
    if (!res.ok) return;

    this.selected = null;
    this.hintMove = null;
    this.lastMove = null;
    audioEngine.playUnlock();
    wxAdapter.vibrate('medium');
    this.render({ leftAddedUid: res.slotUid, flipFrom });
    this.showToast('🤍 已在最左侧新增一只浅白空花盆（0/5）！');
  }

  handleRestart(fromStuck = false) {
    if (this.isAnimating || this._isDraggingActive()) return;
    if (fromStuck && this.save.streak > 0) {
      this.save.streak = 0;
      this._persistSave();
    }
    audioEngine.playCancel();
    this.loadLevel(this.state.levelNumber, {
      forceTutorial: this.state.levelNumber === 1
    });
    this.showToast(`↻ 已重置第 ${this.state.levelNumber} 关`);
  }

  // ==================== META SYSTEM MODALS ====================

  openMetaModal(view, opts = {}) {
    if (this._isDraggingActive()) return;
    this._hideModals();
    this.activeMetaView = { view, opts };
    this._renderCurrentMetaView();
    this.el.modalMeta.classList.remove('hidden');
  }

  openPuzzleGallery({ fromWin = false, puzzleGain = null, winReward = 0 } = {}) {
    const gallery = getPuzzleGalleryState(this.save);
    const activeIdx = puzzleGain ? puzzleGain.puzzleIndex : gallery.activeIndex;
    this.openMetaModal('puzzle', {
      puzzleIndex: activeIdx,
      fromWin,
      winReward: winReward || this.lastWinBaseReward || 1,
      winTripleClaimed: this.winTripleClaimed,
      highlightCell: puzzleGain && puzzleGain.granted ? puzzleGain.cellIndex : -1,
      justCompleted: Boolean(puzzleGain && puzzleGain.justCompleted),
      completeBonus: puzzleGain ? puzzleGain.completeBonus || 0 : 0,
      nextLevelNum: this.state ? this.state.levelNumber + 1 : this.save.currentLevel || 1
    });
    this.el.modalMeta.classList.add('puzzle-centered');
  }

  _renderCurrentMetaView() {
    if (!this.activeMetaView) return;
    const { view, opts } = this.activeMetaView;
    let html = '';

    if (view === 'checkin') {
      html = renderCheckinModalHtml(this.save);
    } else if (view === 'tasks') {
      html = renderTasksModalHtml(this.save);
    } else if (view === 'collection') {
      html = renderCollectionModalHtml(this.save, this.save.theme);
    } else if (view === 'achievements') {
      html = renderAchievementsModalHtml(this.save);
    } else if (view === 'leaderboard') {
      html = renderLeaderboardModalHtml(this.save, this.leaderboardTab);
    } else if (view === 'supply') {
      html = renderSupplyModalHtml(this.save);
    } else if (view === 'boosterEmpty') {
      html = renderBoosterEmptyModalHtml(this.save, opts.boosterKey);
    } else if (view === 'playLimit') {
      html = renderPlayLimitModalHtml(this.save);
    } else if (view === 'confirmExit') {
      html = renderConfirmExitModalHtml(this.state ? this.state.levelNumber : this.save.currentLevel || 1);
    } else if (view === 'puzzle') {
      const gallery = getPuzzleGalleryState(this.save);
      html = renderPuzzleModalHtml(this.save, opts, gallery.puzzles);
    }

    this.el.metaModalContent.innerHTML = html;
    if (view === 'puzzle') {
      this._drawH5PuzzleCanvas(opts);
    }
    this._updateHud();
    this._updateBoostersUi();
  }

  _drawH5PuzzleCanvas(opts) {
    const cvs = document.getElementById('h5PuzzleCanvas');
    if (!cvs) return;
    const gallery = getPuzzleGalleryState(this.save);
    const idx = Math.max(0, Math.min(gallery.puzzles.length - 1, opts.puzzleIndex ?? gallery.activeIndex));
    const puz = gallery.puzzles[idx];
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const logical = 248;
    cvs.width = logical * dpr;
    cvs.height = logical * dpr;
    cvs.style.width = `${logical}px`;
    cvs.style.height = `${logical}px`;
    const c2d = cvs.getContext('2d');
    const startMs = performance.now();
    const hl = opts.highlightCell ?? -1;

    const frame = (now) => {
      if (!document.body.contains(cvs)) return;
      const p = hl >= 0 ? Math.min(1, (now - startMs) / 680) : 1;
      c2d.setTransform(dpr, 0, 0, dpr, 0, 0);
      c2d.clearRect(0, 0, logical, logical);
      drawBrickPuzzleBoard(c2d, {
        x: 8,
        y: 8,
        size: logical - 16,
        puzzleId: puz.id,
        collectedCells: puz.pieces,
        highlightCell: hl,
        animProgress: p
      });
      if (hl >= 0 && p < 1) {
        requestAnimationFrame(frame);
      }
    };
    requestAnimationFrame(frame);
  }

  async _onMetaModalClick(e) {
    if (e.target.closest('[data-close-meta]')) {
      this._hideModals();
      return;
    }

    const btn = e.target.closest('[data-action]');
    if (!btn || btn.disabled) return;
    const action = btn.dataset.action;

    if (action === 'checkin-normal' || action === 'checkin-double' || action === 'checkin-diamond') {
      let doubled = false;
      if (action === 'checkin-double') {
        const shareRes = await wxAdapter.shareForReward('checkinDouble', {
          title: '🌸 每日花园签到双倍领福利，快来一起玩《花间理绳》！',
          rewardLabel: '双倍领取今日签到奖励'
        });
        if (!shareRes.completed) return;
        doubled = true;
        recordShareCompleted(this.save);
      } else if (action === 'checkin-diamond') {
        if (this.save.coins < 2) {
          audioEngine.playInvalid();
          this.showToast('💎 钻石不足 2 个，可分享好友免费双倍领取！');
          return;
        }
        this.save.coins -= 2;
        doubled = true;
      }
      const res = claimCheckin(this.save, { doubled });
      if (res.ok) {
        this._persistSave();
        audioEngine.playChest();
        wxAdapter.vibrate('medium');
        if (res.coinsAdded > 0) this._flyCoinsToHud(btn, 8);
        this.showToast(`📅 第 ${res.day} 天签到成功${doubled ? '（双倍！）' : ''}！`);
        this._renderCurrentMetaView();
      }
      return;
    }

    if (action === 'claim-task') {
      const res = claimDailyTask(this.save, btn.dataset.id);
      if (res.ok) {
        this._persistSave();
        audioEngine.playClaim();
        this._flyCoinsToHud(btn, 6);
        this.showToast(`📋 任务完成，领取 +${res.coinsAdded} 💎！`);
        this._renderCurrentMetaView();
      }
      return;
    }

    if (action === 'puzzle-tab') {
      if (this.activeMetaView) {
        this.activeMetaView.opts.puzzleIndex = Number(btn.dataset.idx) || 0;
        this.activeMetaView.opts.highlightCell = -1;
        this._renderCurrentMetaView();
      }
      return;
    }

    if (action === 'puzzle-next-level') {
      const lv = Number(btn.dataset.lv) || (this.state ? this.state.levelNumber + 1 : 2);
      this._hideModals();
      this.enterGame(lv);
      return;
    }

    if (action === 'puzzle-go-home') {
      this._hideModals();
      this.enterHome();
      return;
    }

    if (action === 'puzzle-play') {
      this._hideModals();
      this.enterGame(this.save.currentLevel || 1);
      return;
    }

    if (action === 'puzzle-win-triple') {
      await this._handleWinTripleAd();
      if (this.activeMetaView && this.activeMetaView.view === 'puzzle') {
        this.activeMetaView.opts.winTripleClaimed = this.winTripleClaimed;
        this._renderCurrentMetaView();
      }
      return;
    }

    if (action === 'confirm-exit-stay') {
      this._hideModals();
      return;
    }

    if (action === 'confirm-exit-leave') {
      this._hideModals();
      this.enterHome();
      return;
    }

    if (action === 'play-limit-share') {
      const targetLv = (this.activeMetaView && this.activeMetaView.opts.pendingLevel) || this.save.currentLevel || 1;
      const shareRes = await wxAdapter.shareForReward('playRefill', {
        title: `💎 我在闯第 ${targetLv} 关，快来一起玩吧！`,
        rewardLabel: '免费增加 3 次挑战'
      });
      if (!shareRes.completed) return;
      recordShareCompleted(this.save);
      refillDailyPlayWithShare(this.save);
      this._persistSave();
      this._hideModals();
      this.showToast('🎉 分享成功！已补充 +3 次挑战！');
      this.enterGame(targetLv);
      return;
    }

    if (action === 'play-limit-diamond') {
      const targetLv = (this.activeMetaView && this.activeMetaView.opts.pendingLevel) || this.save.currentLevel || 1;
      const r = refillDailyPlayWithDiamonds(this.save);
      if (!r.ok) {
        audioEngine.playInvalid();
        this.showToast('💎 钻石不足，可分享好友免费增加挑战次数！');
        return;
      }
      this._persistSave();
      this._hideModals();
      this.showToast('💎 已补充 1 次挑战！');
      this.enterGame(targetLv);
      return;
    }

    if (action === 'claim-activity-chest') {
      const res = claimDailyActivityChest(this.save);
      if (res.ok) {
        this._persistSave();
        audioEngine.playChest();
        wxAdapter.vibrate('medium');
        this._flyCoinsToHud(btn, 6);
        this.showToast('🎁 活跃宝箱开启！获得 +8 💎 钻石！');
        this._renderCurrentMetaView();
      }
      return;
    }

    if (action === 'claim-collection') {
      const res = claimCollectionStarReward(this.save, btn.dataset.id);
      if (res.ok) {
        this._persistSave();
        audioEngine.playClaim();
        this._flyCoinsToHud(btn, 7);
        this.showToast(`💎 图鉴升星奖励 +${res.coinsAdded} 💎！`);
        this._renderCurrentMetaView();
      }
      return;
    }

    if (action === 'claim-ach') {
      const res = claimAchievement(this.save, btn.dataset.id);
      if (res.ok) {
        this._persistSave();
        audioEngine.playChest();
        this._flyCoinsToHud(btn, 8);
        this.showToast(`🏅 成就「${res.achievement.title}」奖励 +${res.coinsAdded} 💎！`);
        this._renderCurrentMetaView();
      }
      return;
    }

    if (action === 'lb-tab') {
      this.leaderboardTab = btn.dataset.tab || 'national';
      this._renderCurrentMetaView();
      return;
    }

    if (action === 'rename-player') {
      const current = this.save.meta.playerName || '花艺新星';
      const next = window.prompt('请输入你的榜单昵称（最多 10 字）：', current);
      if (next && next.trim()) {
        this.save.meta.playerName = next.trim().slice(0, 10);
        this._persistSave();
        this._renderCurrentMetaView();
        this.showToast(`✏️ 昵称已更新为「${this.save.meta.playerName}」`);
      }
      return;
    }

    if (action === 'share-game') {
      await this._handleShareReward();
      return;
    }

    if (action === 'diamond-supply-pack') {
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
      this._renderCurrentMetaView();
      return;
    }

    if (action === 'ad-supply-coins' || action === 'ad-supply-pack') {
      const isCoins = action === 'ad-supply-coins';
      const shareRes = await wxAdapter.shareForReward('supplyCoin', {
        title: isCoins
          ? '🌸 这款花盆整理小游戏超解压，快来和我一起玩！'
          : '🌸 分享好友免费领花园道具包，快来挑战吧！',
        rewardLabel: isCoins ? '领取 +120 🪙' : '领取 提示×1 + 重排×1'
      });
      if (!shareRes.completed) return;
      recordShareCompleted(this.save, { isSupply: true });
      if (isCoins) {
        this.save.coins += 3;
        this._flyCoinsToHud(btn, 4);
        this.showToast('💎 分享成功！获得 +3 钻石！');
      } else {
        this.save.inventory.hint = (this.save.inventory.hint || 0) + 1;
        this.save.inventory.shuffle = (this.save.inventory.shuffle || 0) + 1;
        audioEngine.playChest();
        this.showToast('🧰 分享成功！获得 提示×1 + 重排×1！');
      }
      this._persistSave();
      this._renderCurrentMetaView();
      return;
    }

    if (action === 'ad-use-booster' || action === 'coin-use-booster') {
      const key = btn.dataset.key;
      if (action === 'ad-use-booster') {
        const shareRes = await wxAdapter.shareForReward('booster', {
          title: '🌸 快来和我一起玩《花间理绳》，整理花盆超治愈！',
          rewardLabel: '立刻免费使用道具'
        });
        if (!shareRes.completed) return;
        recordShareCompleted(this.save);
      } else {
        const price = BOOSTER_PRICES[key] || 50;
        if (this.save.coins < price) {
          this.showToast('💎 钻石不足，可分享好友免费使用！');
          return;
        }
        this.save.coins -= price;
      }
      recordBoosterUsed(this.save);
      this._persistSave();
      this._hideModals();
      this._updateHud();
      if (key === 'hint') this._executeHintFree();
      else if (key === 'shuffle') this._executeShuffleFree();
      else if (key === 'extraRope') this._executeExtraRopeFree();
    }
  }

  // ==================== LEVEL SELECTOR + MILESTONES & THEME ====================

  openLevelsModal() {
    if (this._isDraggingActive()) return;
    this._hideModals();
    const list = getLevelMetadataList();
    const clearedSet = new Set(this.save.clearedLevels);

    // Render 5-level milestone chests strip
    this.el.milestoneStrip.innerHTML = renderMilestoneStripHtml(this.save);
    this.el.milestoneStrip.querySelectorAll('.milestone-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        const lv = Number(chip.dataset.milestoneLv);
        const res = claimLevelMilestone(this.save, lv);
        if (res.ok) {
          this._persistSave();
          audioEngine.playChest();
          wxAdapter.vibrate('medium');
          this._flyCoinsToHud(chip, 9);
          this.showToast(`🎁 开启 Lv.${lv} 宝箱！获得 +${res.coinsAdded} 🪙 与稀有道具！`);
          this.openLevelsModal();
        } else if (res.reason === 'already_claimed') {
          this.showToast(`Lv.${lv} 阶段宝箱已领取过啦`);
        } else {
          this.showToast(`通关第 ${lv} 关即可开启该阶段宝箱！`);
        }
      });
    });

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
        audioEngine.playUiTap();
        const lv = Number(btn.dataset.lv);
        this._hideModals();
        this.enterGame(lv);
      });
    });

    this.el.modalLevels.classList.remove('hidden');
  }

  openThemeModal() {
    if (this._isDraggingActive()) return;
    const themeBody = this.el.modalTheme.querySelector('.blue-modal-body');
    const wasOpen = !this.el.modalTheme.classList.contains('hidden');
    const prevScrollTop = wasOpen && themeBody ? themeBody.scrollTop : 0;
    this._hideModals();

    const coinsEl = document.getElementById('skinShopCoins');
    if (coinsEl) coinsEl.textContent = String(this.save.coins || 0);

    this.el.themeList.innerHTML = THEME_ORDER.map((id) => {
      const t = THEMES[id];
      if (!t) return '';
      const unlocked = isThemeUnlocked(this.save, t.id);
      const equipped = t.id === this.save.theme;
      const adProg = getThemeAdProgress(this.save, t.id);
      const canAfford = (this.save.coins || 0) >= t.priceCoins;

      const previewSamples = {
        garden: ['red', 'yellow', 'blue'],
        candy: ['red', 'pink', 'blue'],
        jewel: ['blue', 'pink', 'yellow'],
        veggie: ['red', 'yellow', 'purple'],
        toy: ['red', 'yellow', 'pink'],
        fruit: ['red', 'purple', 'mint']
      };
      const [pA, pB, pC] = previewSamples[t.id] || ['red', 'yellow', 'blue'];

      const previewHtml = `
        <div class="skin-preview-box" data-preview-theme="${t.id}">
          <div class="skin-preview-pot">${renderPotSvg(pA, { matchCount: 4, theme: t.id })}</div>
          <div class="skin-preview-items">
            ${renderItemSvg(pA, { theme: t.id, size: 22 })}
            ${renderItemSvg(pB, { theme: t.id, size: 22 })}
            ${renderItemSvg(pC, { theme: t.id, size: 22 })}
          </div>
        </div>
      `;

      let actionsHtml = '';
      if (equipped) {
        actionsHtml = `<span class="skin-status-pill equipped">✓ 使用中</span>`;
      } else if (unlocked) {
        actionsHtml = `<button class="btn-skin-use" data-skin-action="equip" data-theme-id="${t.id}">切换使用</button>`;
      } else if (t.unlockMode === 'share') {
        const shareLabel =
          t.adCost > 1
            ? `📤 分享解锁 (${adProg}/${t.adCost})`
            : `📤 分享解锁`;
        actionsHtml = `
          <div class="skin-unlock-row">
            <button class="btn-skin-buy ${canAfford ? '' : 'insufficient'}" data-skin-action="buy" data-theme-id="${t.id}">
              💎 ${t.priceCoins}
            </button>
            <button class="btn-skin-ad" data-skin-action="ad" data-theme-id="${t.id}">
              ${shareLabel}
            </button>
          </div>
        `;
      } else {
        actionsHtml = `
          <div class="skin-unlock-row">
            <button class="btn-skin-buy ${canAfford ? '' : 'insufficient'}" data-skin-action="buy" data-theme-id="${t.id}">
              💎 ${t.priceCoins} 钻石购买
            </button>
          </div>
        `;
      }

      return `
        <div class="skin-card ${equipped ? 'active' : ''} ${unlocked ? 'unlocked' : 'locked'}" data-skin-id="${t.id}">
          <div class="skin-card-bg-decor" aria-hidden="true">${renderItemSvg(pB, { theme: t.id, size: 34 })}</div>
          ${previewHtml}
          <div class="skin-card-body">
            <div class="skin-card-head">
              <strong>${t.name}</strong>
              <span class="skin-collect-tag">${t.collectTag}</span>
            </div>
            <p class="skin-card-desc">${t.description}</p>
            <div class="skin-card-actions">${actionsHtml}</div>
          </div>
        </div>
      `;
    }).join('');

    this.el.themeList.querySelectorAll('[data-skin-action]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const action = btn.dataset.skinAction;
        const themeId = btn.dataset.themeId;
        if (action === 'equip') {
          audioEngine.playUiTap();
          this._applyTheme(themeId);
          this._hideModals();
          this.render();
          const t = THEMES[themeId];
          this.showToast(`已切换「${t.name}」· 开启${t.collectTag}！`);
        } else if (action === 'buy') {
          this._handleBuyThemeWithCoins(themeId);
        } else if (action === 'ad') {
          this._handleUnlockThemeByAd(themeId);
        }
      });
    });

    this.el.modalTheme.classList.remove('hidden');
    if (themeBody) {
      themeBody.scrollTop = prevScrollTop;
    }
  }

  _handleBuyThemeWithCoins(themeId) {
    const res = purchaseThemeWithCoins(this.save, themeId);
    if (!res.ok) {
      audioEngine.playInvalid();
      if (res.reason === 'insufficient_coins') {
        this.showToast(`钻石不足（需要 ${res.needed} 💎），闯关即可获取钻石！`);
      }
      return;
    }
    this._applyTheme(themeId);
    this._persistSave();
    audioEngine.playChest();
    wxAdapter.vibrate('medium');
    this._updateHud();
    this.render();
    this.openThemeModal();
    this.showToast(`🎉 解锁并装备「${res.theme.name}」· 开始${res.theme.collectTag}！`);
  }

  async _handleUnlockThemeByAd(themeId) {
    const t = THEMES[themeId];
    if (!t) return;
    audioEngine.playUiTap();
    const shareRes = await wxAdapter.shareForReward(`unlock_theme_${themeId}`, {
      title: `🌸 帮我点一下免费解锁「${t.name}」皮肤，一起来玩《花间理绳》！`,
      rewardLabel: `解锁「${t.name}」皮肤`
    });
    if (!shareRes.completed) return;

    const newlyAchs = recordShareCompleted(this.save);
    const res = unlockThemeByAdStep(this.save, themeId);
    this._persistSave();

    if (newlyAchs.length > 0) this._notifyNewAchievements(newlyAchs);

    if (res.ok && res.unlocked) {
      this._applyTheme(themeId);
      audioEngine.playChest();
      wxAdapter.vibrate('medium');
      this._updateHud();
      this.render();
      this.openThemeModal();
      this.showToast(`🎉 分享解锁「${t.name}」并已装备！`);
    } else if (res.ok) {
      audioEngine.playClaim();
      this.openThemeModal();
      this.showToast(`进度已更新 (${res.progress}/${res.needed})，再分享 1 次即可解锁「${t.name}」！`);
    }
  }

  _sleep(ms) {
    return new Promise((r) => setTimeout(r, ms));
  }
}
