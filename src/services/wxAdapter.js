/**
 * WeChat Mini-Game (微信小游戏) Platform & Monetization Adapter
 * - Automatically detects `window.wx` when packaged for WeChat Mini-Game.
 * - Falls back gracefully in H5 browsers with a realistic 3-second simulated Rewarded Video Ad
 *   and share callback so the entire monetization & retention funnel can be tested locally!
 */

const AD_UNIT_IDS = {
  extraRope: 'adunit-sortstreak-extra-rope',
  booster: 'adunit-sortstreak-booster',
  winTriple: 'adunit-sortstreak-win-3x',
  checkinDouble: 'adunit-sortstreak-checkin-2x',
  supplyCoin: 'adunit-sortstreak-supply-coin'
};

class WxPlatformAdapter {
  constructor() {
    this._adOverlayEl = null;
    this._onSimAdRequest = null;
  }

  isWeChat() {
    return typeof window !== 'undefined' && typeof window.wx !== 'undefined';
  }

  /**
   * Register an H5 modal callback to display a simulated Rewarded Video Ad preview.
   */
  setSimulatedAdPresenter(fn) {
    this._onSimAdRequest = fn;
  }

  /**
   * Subtle tactile haptic feedback (WeChat wx.vibrateShort + Web navigator.vibrate).
   */
  vibrate(type = 'light') {
    try {
      if (this.isWeChat() && typeof window.wx.vibrateShort === 'function') {
        window.wx.vibrateShort({ type });
        return;
      }
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        const ms = type === 'heavy' ? 28 : type === 'medium' ? 16 : 8;
        navigator.vibrate(ms);
      }
    } catch {
      // ignore unsupported browsers
    }
  }

  /**
   * Show Rewarded Video Ad (激励视频广告).
   * Resolves `{ completed: boolean, placement, simulated?: boolean }`.
   */
  showRewardedAd(placement, { title = '激励视频福利', rewardLabel = '领取奖励' } = {}) {
    if (this.isWeChat() && typeof window.wx.createRewardedVideoAd === 'function') {
      return new Promise((resolve) => {
        try {
          const adUnitId = AD_UNIT_IDS[placement] || AD_UNIT_IDS.booster;
          const videoAd = window.wx.createRewardedVideoAd({ adUnitId });
          const onClose = (res) => {
            videoAd.offClose(onClose);
            const completed = Boolean(!res || res.isEnded);
            resolve({ completed, placement, simulated: false });
          };
          videoAd.onClose(onClose);
          videoAd.show().catch(() => {
            videoAd
              .load()
              .then(() => videoAd.show())
              .catch(() => resolve({ completed: false, placement, error: 'ad_load_failed' }));
          });
        } catch {
          resolve({ completed: false, placement, error: 'ad_init_failed' });
        }
      });
    }

    // H5 Preview Mode: show polished 3s simulated Rewarded Video modal
    if (typeof this._onSimAdRequest === 'function') {
      return this._onSimAdRequest({ placement, title, rewardLabel });
    }
    return Promise.resolve({ completed: true, placement, simulated: true });
  }

  /**
   * Trigger WeChat friend share card (wx.shareAppMessage) or H5 share simulation.
   */
  shareToFriend({ title, query = '' } = {}) {
    if (this.isWeChat() && typeof window.wx.shareAppMessage === 'function') {
      window.wx.shareAppMessage({
        title: title || '🌸 这款花盆整理小游戏太解压了，快来挑战我的连胜记录！',
        query
      });
      return Promise.resolve({ shared: true, simulated: false });
    }

    // H5 fallback: copy invite text to clipboard if available
    const shareText = title || '🌸 我在玩《Sort Streak 花盆挂绳整理》，超解压！快来挑战我的连胜！';
    if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(shareText).catch(() => {});
    }
    return Promise.resolve({ shared: true, simulated: true, text: shareText });
  }

  /**
   * Sync score to WeChat Open Data Context (微信好友排行榜开放数据域).
   */
  syncCloudScore({ cleared, streak, pots }) {
    if (this.isWeChat() && typeof window.wx.setUserCloudStorage === 'function') {
      window.wx.setUserCloudStorage({
        KVDataList: [
          { key: 'clearedLevels', value: String(cleared) },
          { key: 'bestStreak', value: String(streak) },
          { key: 'totalPots', value: String(pots) }
        ]
      });
    }
  }
}

export const wxAdapter = new WxPlatformAdapter();
